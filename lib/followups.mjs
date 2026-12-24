import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const VERSION = 1;
const MAX_ITEMS = 80;

function makeId() {
  return 'fu-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
}

function normalizeFollowup(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const personId = String(raw.personId ?? '').trim();
  const topic = String(raw.topic ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!personId || topic.length < 3) return null;
  // 模型自动提取时会带一句 detail（对方原话要点）；以前没存，落盘就没了。
  const detail = String(raw.detail ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const kind = raw.kind === 'group' ? 'group' : 'private';
  const createdAt = Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0
    ? Number(raw.createdAt)
    : now;
  const dueAt = Number.isFinite(Number(raw.dueAt)) && Number(raw.dueAt) > 0
    ? Number(raw.dueAt)
    : createdAt + 12 * 3600_000;
  const expiresAt = Number.isFinite(Number(raw.expiresAt)) && Number(raw.expiresAt) > 0
    ? Number(raw.expiresAt)
    : dueAt + 48 * 3600_000;
  const status = ['open', 'asked', 'resolved', 'expired'].includes(raw.status) ? raw.status : 'open';
  return {
    id: String(raw.id ?? '').trim() || makeId(),
    personId,
    kind,
    topic,
    detail,
    createdAt,
    dueAt,
    expiresAt,
    status,
    attempts: Math.max(0, Math.round(Number(raw.attempts) || 0)),
  };
}

/**
 * 未闭环话题 / 「回头再问」队列。
 * 存对方提到但还没出结果的事（如「明天面试」「晚点修 bug」），
 * 到点后供主动消息调度器优先捞起，是最自然的开场白来源。
 */
export class FollowupStore {
  constructor({ dataDir, logger = console } = {}) {
    this.root = join(dataDir, 'followups');
    this.file = join(this.root, 'followups.json');
    this.logger = logger;
    this.items = [];
    this.loaded = false;
    this.writeChain = Promise.resolve();
  }

  async init() {
    if (this.loaded) return this;
    await mkdir(this.root, { recursive: true });
    try {
      const raw = JSON.parse(await readFile(this.file, 'utf8'));
      if (raw?.version === VERSION && Array.isArray(raw.items)) {
        this.items = raw.items.map((x) => normalizeFollowup(x)).filter(Boolean);
      }
    } catch { /* 文件不存在或损坏时从空开始 */ }
    this.loaded = true;
    return this;
  }

  #save() {
    const next = this.writeChain.then(async () => {
      await mkdir(this.root, { recursive: true });
      const tmp = this.file + '.tmp';
      await writeFile(tmp, JSON.stringify({ version: VERSION, items: this.items }, null, 2) + '\n', 'utf8');
      await rename(tmp, this.file);
    });
    this.writeChain = next.catch((error) => this.logger.warn?.('未闭环话题写入失败：' + error.message));
    return next;
  }

  prune(now = Date.now()) {
    let changed = false;
    for (const item of this.items) {
      if (item.status === 'open' && now > item.expiresAt) {
        item.status = 'expired';
        changed = true;
      }
    }
    if (this.items.length > MAX_ITEMS) {
      let excess = this.items.length - MAX_ITEMS;
      const kept = [];
      for (const item of this.items) {
        if (excess > 0 && item.status !== 'open') {
          excess -= 1;
          continue;
        }
        kept.push(item);
      }
      this.items = excess > 0 ? kept.slice(-MAX_ITEMS) : kept;
      changed = true;
    }
    return changed;
  }

  list({ status = 'all', personId = '', now = Date.now() } = {}) {
    if (this.prune(now)) void this.#save().catch(() => {});
    return this.items
      .filter((i) => (status === 'all' || i.status === status))
      .filter((i) => (!personId || i.personId === String(personId)))
      .slice()
      .sort((a, b) => a.dueAt - b.dueAt);
  }

  listDue(target = {}, now = Date.now()) {
    const peerId = String(target.peerId ?? target.personId ?? '').trim();
    const kind = target.kind === 'group' ? 'group' : 'private';
    return this.list({ status: 'open', now })
      .filter((i) => (!peerId || i.personId === peerId) && i.kind === kind && i.dueAt <= now);
  }

  async add(raw, now = Date.now()) {
    await this.init();
    const item = normalizeFollowup(raw, now);
    if (!item) return null;
    // 同人同类型同话题去重
    const dup = this.items.find(
      (i) => i.status === 'open' && i.personId === item.personId && i.kind === item.kind && i.topic === item.topic,
    );
    if (dup) {
      dup.dueAt = item.dueAt;
      dup.expiresAt = item.expiresAt;
      if (item.detail) dup.detail = item.detail;
      dup.attempts = 0;
      await this.#save();
      return dup;
    }
    this.items.push(item);
    this.prune(now);
    await this.#save();
    return item;
  }

  async markStatus(id, status) {
    await this.init();
    const target = this.items.find((i) => i.id === id);
    if (!target || !['open', 'asked', 'resolved', 'expired'].includes(status)) return null;
    target.status = status;
    await this.#save();
    return target;
  }

  /**
   * 记一次「拿这个话题去主动开口却失败了」。
   * 前两次把到期时间往后推 30、60 分钟；第 3 次标成 expired，不再尝试。
   */
  async recordFailure(id, now = Date.now()) {
    await this.init();
    const target = this.items.find((i) => i.id === id);
    if (!target) return null;
    const attempts = Math.max(0, Number(target.attempts) || 0) + 1;
    target.attempts = attempts;
    if (attempts >= 3) {
      target.status = 'expired';
    } else {
      target.dueAt = now + 30 * attempts * 60_000;
      if (target.expiresAt < target.dueAt) target.expiresAt = target.dueAt + 3600_000;
    }
    await this.#save();
    return target;
  }

  async remove(id) {
    await this.init();
    const before = this.items.length;
    this.items = this.items.filter((i) => i.id !== id);
    if (this.items.length === before) return false;
    await this.#save();
    return true;
  }

  async flush() { await this.writeChain; }
}

export function renderFollowupHint(item) {
  if (!item?.topic) return '';
  const detail = String(item.detail ?? '').trim();
  const extra = detail && detail !== item.topic ? `（背景：${detail}）` : '';
  return `你之前记着想回头问对方这件事：「${item.topic}」${extra}。自然地顺口问一句进展就好，别像查户口或念备忘录。`;
}

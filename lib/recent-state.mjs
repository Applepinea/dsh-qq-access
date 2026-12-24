import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const VERSION = 1;

export const RECENT_STATE_KINDS = ['media', 'worry', 'obsession', 'custom'];

export const RECENT_STATE_LABELS = {
  media: '在推的游戏 / 在看的番',
  worry: '最近烦的事',
  obsession: '最近迷上的东西',
  custom: '其他动态',
};

const DEFAULT_TTL_DAYS = {
  media: 21,
  worry: 7,
  obsession: 14,
  custom: 10,
};

function makeId() {
  return 'rs-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
}

function normalizeKind(kind) {
  const k = String(kind ?? 'custom').trim().toLowerCase();
  if (RECENT_STATE_KINDS.includes(k)) return k;
  if (/game|anime|番|剧|书|小说|漫画|游戏|电影/.test(k)) return 'media';
  if (/worry|烦|累|考试|实验|报告|作业|压力|ddl/.test(k)) return 'worry';
  if (/like|obsess|迷|喜欢|馋|零食|食堂|奶茶|歌/.test(k)) return 'obsession';
  return 'custom';
}

function normalizeItem(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const title = String(raw.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const detail = String(raw.detail ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!title && !detail) return null;
  const kind = normalizeKind(raw.kind);
  const startedAt = Number.isFinite(Number(raw.startedAt)) && Number(raw.startedAt) > 0
    ? Number(raw.startedAt)
    : now;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
    ? Number(raw.updatedAt)
    : startedAt;
  const ttlDays = Math.min(90, Math.max(1, Math.round(Number(raw.ttlDays) || DEFAULT_TTL_DAYS[kind] || 14)));
  const status = ['active', 'done', 'faded'].includes(raw.status) ? raw.status : 'active';
  return {
    id: String(raw.id ?? '').trim() || makeId(),
    kind,
    title: title || detail.slice(0, 24),
    detail,
    progress: String(raw.progress ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
    startedAt,
    updatedAt,
    ttlDays,
    status,
  };
}

/**
 * Parse a casual Chinese/English line into structured recent-state drafts.
 * e.g. "这周赶期末报告很烦，晚上在推空洞骑士，最近迷上三楼麻辣烫"
 */
export function parseQuickRecentInput(text, now = Date.now()) {
  const parts = String(text ?? '')
    .split(/[\n；;，,。]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  const results = [];
  for (const part of parts.slice(0, 8)) {
    let kind = 'custom';
    let title = part;
    let detail = '';

    if (/(烦|累|焦虑|崩溃|写不完|赶工|期末|考试|实验|报告|作业|ddl|修不好|失眠)/i.test(part)) {
      kind = 'worry';
      title = part.replace(/^(最近|这周|今天)?(有点|挺|好|太)?(烦|焦虑)/, '').trim() || part;
    } else if (/(在推|在玩|在看|在追|打到|通关|补番|重温|开了|二刷)/.test(part)) {
      kind = 'media';
      title = part.replace(/^(最近|晚上|周末)?(在推|在玩|在看|在追|补番|重温)/, '').trim() || part;
    } else if (/(迷上|沉迷|爱上|天天吃|天天喝|单曲循环|种草|上头)/.test(part)) {
      kind = 'obsession';
      title = part.replace(/^(最近|这周)?(迷上|沉迷|爱上|上头|种草)(了)?/, '').trim() || part;
    }

    if (title.length > 28) {
      detail = part;
      title = title.slice(0, 28);
    }
    const item = normalizeItem({ kind, title, detail, progress: '进行中', startedAt: now, updatedAt: now }, now);
    if (item) results.push(item);
  }
  return results;
}

/**
 * 中期生活状态（跨数天到数周的“正在进行中”主线）。
 * 和周更日程（VirtualLife）及短期念头（ThoughtStore）互补：
 *   - 念头：48 小时内的碎片内心戏
 *   - 日程：今天几点干嘛、吃什么、穿什么
 *   - 近期小状态：这几周在推的游戏/番、最近烦的事、最近迷上的东西
 */
export class RecentStateStore {
  constructor({ dataDir, logger = console, maxPerKind = 2 } = {}) {
    this.root = join(dataDir, 'life');
    this.file = join(this.root, 'recent-state.json');
    this.logger = logger;
    this.maxPerKind = Math.min(5, Math.max(1, Number(maxPerKind) || 2));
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
        this.items = raw.items.map((x) => normalizeItem(x)).filter(Boolean);
      }
    } catch { /* 文件不存在或损坏时从空开始 */ }
    this.loaded = true;
    return this;
  }

  #save() {
    this.writeChain = this.writeChain.then(async () => {
      await mkdir(this.root, { recursive: true });
      const tmp = this.file + '.tmp';
      const payload = JSON.stringify({ version: VERSION, items: this.items }, null, 2) + '\n';
      await writeFile(tmp, payload, 'utf8');
      await rename(tmp, this.file);
    }).catch((error) => this.logger.warn?.('近期动态写入失败：' + error.message));
    return this.writeChain;
  }

  prune(now = Date.now()) {
    let changed = false;
    for (const item of this.items) {
      if (item.status !== 'active') continue;
      const ageDays = (now - item.updatedAt) / 86_400_000;
      if (ageDays > item.ttlDays) {
        item.status = 'faded';
        changed = true;
      }
    }
    // 保留最近 40 条历史避免文件无限膨胀（优先淘汰非 active 条目）
    if (this.items.length > 40) {
      let excess = this.items.length - 40;
      const kept = [];
      for (const item of this.items) {
        if (excess > 0 && item.status !== 'active') {
          excess -= 1;
          continue;
        }
        kept.push(item);
      }
      this.items = excess > 0 ? kept.slice(-40) : kept;
      changed = true;
    }
    return changed;
  }

  list({ status = 'all', now = Date.now() } = {}) {
    if (this.prune(now)) void this.#save();
    const list = status === 'all'
      ? this.items
      : this.items.filter((i) => i.status === status);
    return list.slice().sort((a, b) => b.updatedAt - a.updatedAt);
  }

  listActive(now = Date.now()) {
    return this.list({ status: 'active', now });
  }

  async add(raw, now = Date.now()) {
    await this.init();
    const item = normalizeItem(raw, now);
    if (!item) return null;
    this.prune(now);
    // 同类型超过 maxPerKind 时，将最旧的 active 条目标记为 faded
    if (item.status === 'active') {
      const sameKindActive = this.items
        .filter((i) => i.status === 'active' && i.kind === item.kind)
        .sort((a, b) => a.updatedAt - b.updatedAt);
      while (sameKindActive.length >= this.maxPerKind) {
        const oldest = sameKindActive.shift();
        if (oldest) oldest.status = 'faded';
      }
    }
    this.items.push(item);
    this.prune(now);
    await this.#save();
    return item;
  }

  async addQuick(text, now = Date.now()) {
    const drafts = parseQuickRecentInput(text, now);
    const added = [];
    for (const draft of drafts) {
      const item = await this.add(draft, now);
      if (item) added.push(item);
    }
    return added;
  }

  async update(id, patch = {}, now = Date.now()) {
    await this.init();
    const target = this.items.find((i) => i.id === id);
    if (!target) return null;
    if (patch.kind !== undefined) target.kind = normalizeKind(patch.kind);
    if (patch.title !== undefined) target.title = String(patch.title).replace(/\s+/g, ' ').trim().slice(0, 80) || target.title;
    if (patch.detail !== undefined) target.detail = String(patch.detail).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (patch.progress !== undefined) target.progress = String(patch.progress).replace(/\s+/g, ' ').trim().slice(0, 60);
    if (patch.ttlDays !== undefined) target.ttlDays = Math.min(90, Math.max(1, Math.round(Number(patch.ttlDays) || target.ttlDays)));
    if (['active', 'done', 'faded'].includes(patch.status)) target.status = patch.status;
    target.updatedAt = now;
    if (target.status === 'active') {
      const others = this.items
        .filter((i) => i.id !== target.id && i.status === 'active' && i.kind === target.kind)
        .sort((a, b) => a.updatedAt - b.updatedAt);
      while (others.length >= this.maxPerKind) {
        const oldest = others.shift();
        if (oldest) oldest.status = 'faded';
      }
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

  /**
   * 供每周虚拟人生生成时增量推进：支持新增/更新/完结。
   */
  async applyUpdates(updates = [], now = Date.now()) {
    if (!Array.isArray(updates) || !updates.length) return 0;
    await this.init();
    let changed = 0;
    for (const u of updates.slice(0, 6)) {
      if (!u || typeof u !== 'object') continue;
      if (u.id && this.items.some((i) => i.id === u.id)) {
        await this.update(u.id, u, now);
        changed += 1;
      } else if (u.title || u.detail) {
        await this.add(u, now);
        changed += 1;
      }
    }
    return changed;
  }

  async flush() { await this.writeChain; }
}

/**
 * 渲染成可直接拼进系统提示 / 主动消息 prompt 的文本块。
 */
export function renderRecentStateBlock({ items = [], now = Date.now() } = {}) {
  const active = (Array.isArray(items) ? items : []).filter((i) => i && i.status === 'active');
  if (!active.length) return '';
  const lines = [
    '## 近期小状态（会随时间更新）',
    '以下是你这段时间真实挂在心上的事，聊天时可以自然带到，但不要每次都背诵：',
  ];
  for (const item of active.slice(0, 6)) {
    const label = RECENT_STATE_LABELS[item.kind] ?? RECENT_STATE_LABELS.custom;
    const ageDays = Math.max(0, Math.floor((now - Number(item.updatedAt || now)) / 86_400_000));
    const tail = [
      item.progress ? `进度：${item.progress}` : '',
      item.detail && item.detail !== item.title ? item.detail : '',
      ageDays > 0 ? `${ageDays}天前更新` : '',
    ].filter(Boolean).join('；');
    lines.push(`- ${label}：${item.title}${tail ? `（${tail}）` : ''}`);
  }
  return lines.join('\n');
}

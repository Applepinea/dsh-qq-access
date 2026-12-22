import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const VERSION = 1;
const MAX_PINGS = 40;

function makeId() {
  return 'ping-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
}

/**
 * 解析模型在主动消息里返回的 [SKIP] 或 [SKIP:原因] 指令。
 * 命中时代表模型认为此刻不适合打扰，不发送也不占当日配额。
 */
export function parseProactiveSkip(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  const m = s.match(/^\[SKIP(?:\s*[:：]\s*([^\]]{0,100}))?\]$/i);
  if (!m) return null;
  return { skip: true, reason: String(m[1] ?? '').trim() || '此刻不想打扰' };
}

/**
 * 主动消息预约队列 + 跳过退避状态持久化。
 * 与 VirtualLife 的固定时间窗互补，支持「预约下次唤醒」「允许沉默退避」「Steam/未闭环话题触发」。
 */
export class ProactiveScheduler {
  constructor({ dataDir, logger = console } = {}) {
    this.root = join(dataDir, 'proactive');
    this.file = join(this.root, 'schedule.json');
    this.logger = logger;
    this.pendingPings = [];
    this.backoffUntil = {};
    this.skipCount = {};
    this.lastSkipReason = '';
    this.lastSkipAt = 0;
    this.loaded = false;
    this.writeChain = Promise.resolve();
  }

  async init() {
    if (this.loaded) return this;
    await mkdir(this.root, { recursive: true });
    try {
      const raw = JSON.parse(await readFile(this.file, 'utf8'));
      if (raw?.version === VERSION) {
        this.pendingPings = Array.isArray(raw.pendingPings) ? raw.pendingPings : [];
        this.backoffUntil = raw.backoffUntil && typeof raw.backoffUntil === 'object' ? raw.backoffUntil : {};
        this.skipCount = raw.skipCount && typeof raw.skipCount === 'object' ? raw.skipCount : {};
        this.lastSkipReason = String(raw.lastSkipReason ?? '');
        this.lastSkipAt = Number(raw.lastSkipAt) || 0;
      }
    } catch { /* 文件不存在或损坏时从空开始 */ }
    this.loaded = true;
    return this;
  }

  #save() {
    this.writeChain = this.writeChain.then(async () => {
      await mkdir(this.root, { recursive: true });
      const tmp = this.file + '.tmp';
      const payload = JSON.stringify({
        version: VERSION,
        pendingPings: this.pendingPings.slice(-MAX_PINGS),
        backoffUntil: this.backoffUntil,
        skipCount: this.skipCount,
        lastSkipReason: this.lastSkipReason,
        lastSkipAt: this.lastSkipAt,
      }, null, 2) + '\n';
      await writeFile(tmp, payload, 'utf8');
      await rename(tmp, this.file);
    }).catch((error) => this.logger.warn?.('主动消息调度状态写入失败：' + error.message));
    return this.writeChain;
  }

  isBackedOff(targetKey, now = Date.now()) {
    const until = Number(this.backoffUntil[targetKey] ?? 0);
    return until > now;
  }

  backoffLeftMinutes(targetKey, now = Date.now()) {
    const until = Number(this.backoffUntil[targetKey] ?? 0);
    if (until <= now) return 0;
    return Math.ceil((until - now) / 60_000);
  }

  async recordSkip(targetKey, reason = '', now = Date.now()) {
    await this.init();
    const prev = Math.max(0, Number(this.skipCount[targetKey] ?? 0));
    const count = Math.min(5, prev + 1);
    this.skipCount[targetKey] = count;
    // 指数退避：60m -> 120m -> 240m（封顶 360m）
    const delayMin = Math.min(360, 60 * Math.pow(2, count - 1));
    this.backoffUntil[targetKey] = now + delayMin * 60_000;
    this.lastSkipReason = String(reason || '此刻不想打扰').slice(0, 120);
    this.lastSkipAt = now;
    await this.#save();
    return { count, delayMin, until: this.backoffUntil[targetKey] };
  }

  async recordSent(targetKey) {
    await this.init();
    if (this.skipCount[targetKey] || this.backoffUntil[targetKey]) {
      delete this.skipCount[targetKey];
      delete this.backoffUntil[targetKey];
      await this.#save();
    }
  }

  async schedule({ targetKey, afterMinutes = 60, dueAt = 0, reason = '', source = 'model' } = {}, now = Date.now()) {
    await this.init();
    const key = String(targetKey ?? '').trim();
    if (!key) return null;
    const at = Number.isFinite(Number(dueAt)) && Number(dueAt) > 0
      ? Number(dueAt)
      : now + Math.min(24 * 60, Math.max(5, Number(afterMinutes) || 60)) * 60_000;
    const entry = {
      id: makeId(),
      targetKey: key,
      dueAt: at,
      reason: String(reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) || '想找你聊两句',
      source: String(source || 'model').slice(0, 20),
      createdAt: now,
    };
    // 同目标同来源最多保留 1 条未到期预约，避免堆满队列
    this.pendingPings = this.pendingPings.filter((p) => !(p.targetKey === key && p.source === entry.source));
    this.pendingPings.push(entry);
    await this.#save();
    return entry;
  }

  duePing(now = Date.now()) {
    const ready = this.pendingPings
      .filter((p) => Number(p.dueAt) <= now)
      .sort((a, b) => Number(a.dueAt) - Number(b.dueAt));
    for (const ping of ready) {
      if (!this.isBackedOff(ping.targetKey, now)) return ping;
    }
    return null;
  }

  nextPing(now = Date.now()) {
    const upcoming = this.pendingPings
      .filter((p) => Number(p.dueAt) > now - 3600_000)
      .sort((a, b) => Number(a.dueAt) - Number(b.dueAt));
    return upcoming[0] ?? null;
  }

  async consume(id) {
    await this.init();
    const before = this.pendingPings.length;
    this.pendingPings = this.pendingPings.filter((p) => p.id !== id);
    if (this.pendingPings.length !== before) await this.#save();
  }

  async remove(id) {
    await this.consume(id);
  }

  async flush() { await this.writeChain; }
}

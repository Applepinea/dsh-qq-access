import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const VERSION = 1;
const MAX_PINGS = 40;
// 一条预约最多失败几次就丢弃，以及每次失败后的冷却基数（分钟）。
const MAX_PING_ATTEMPTS = 3;
const PING_RETRY_MINUTES = 10;

export const PROACTIVE_DENSITY_PRESETS = {
  restrained: { label: '克制', maxPerDay: 2, minGapMinutes: 180, silenceHours: 48 },
  balanced: { label: '均衡', maxPerDay: 5, minGapMinutes: 90, silenceHours: 24 },
  active: { label: '热情', maxPerDay: 8, minGapMinutes: 45, silenceHours: 10 },
};

/**
 * 解析绝对时间字符串（HH:MM 或 YYYY-MM-DD HH:MM / ISO）为时间戳。
 * HH:MM 若今天已过（不足 1 分钟），自动顺延到明天。
 */
export function parseScheduleTime(at, now = Date.now()) {
  const s = String(at ?? '').trim();
  if (!s) return 0;
  const hhmm = s.match(/^([01]?\d|2[0-3])\s*[:：]\s*([0-5]\d)$/);
  if (hhmm) {
    const d = new Date(now);
    d.setHours(Number(hhmm[1]), Number(hhmm[2]), 0, 0);
    if (d.getTime() <= now + 60_000) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  const normalized = s.replace(' ', 'T');
  const ts = Date.parse(normalized);
  return Number.isFinite(ts) && ts > now ? ts : 0;
}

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
    this.silenceDeferUntil = {};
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
        this.pendingPings = Array.isArray(raw.pendingPings)
          ? raw.pendingPings
            .filter((p) => p && typeof p === 'object' && p.id && p.targetKey)
            .map((p) => ({
              ...p,
              attempts: Math.max(0, Math.round(Number(p.attempts) || 0)),
              retryAt: Number(p.retryAt) || 0,
              lastError: String(p.lastError ?? '').slice(0, 120),
            }))
          : [];
        this.backoffUntil = raw.backoffUntil && typeof raw.backoffUntil === 'object' ? raw.backoffUntil : {};
        this.silenceDeferUntil = raw.silenceDeferUntil && typeof raw.silenceDeferUntil === 'object' ? raw.silenceDeferUntil : {};
        this.skipCount = raw.skipCount && typeof raw.skipCount === 'object' ? raw.skipCount : {};
        this.lastSkipReason = String(raw.lastSkipReason ?? '');
        this.lastSkipAt = Number(raw.lastSkipAt) || 0;
      }
    } catch { /* 文件不存在或损坏时从空开始 */ }
    this.loaded = true;
    return this;
  }

  #save() {
    this.pendingPings = this.pendingPings.slice(-MAX_PINGS);
    const next = this.writeChain.then(async () => {
      await mkdir(this.root, { recursive: true });
      const tmp = this.file + '.tmp';
      const payload = JSON.stringify({
        version: VERSION,
        pendingPings: this.pendingPings,
        backoffUntil: this.backoffUntil,
        silenceDeferUntil: this.silenceDeferUntil,
        skipCount: this.skipCount,
        lastSkipReason: this.lastSkipReason,
        lastSkipAt: this.lastSkipAt,
      }, null, 2) + '\n';
      await writeFile(tmp, payload, 'utf8');
      await rename(tmp, this.file);
    });
    this.writeChain = next.catch((error) => this.logger.warn?.('主动消息调度状态写入失败：' + error.message));
    return next;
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
    if (this.skipCount[targetKey] || this.backoffUntil[targetKey] || this.silenceDeferUntil[targetKey]) {
      delete this.skipCount[targetKey];
      delete this.backoffUntil[targetKey];
      delete this.silenceDeferUntil[targetKey];
      await this.#save();
    }
  }

  async schedule({ targetKey, afterMinutes = 60, dueAt = 0, reason = '', source = 'model', explicit = false } = {}, now = Date.now()) {
    await this.init();
    const key = String(targetKey ?? '').trim();
    if (!key) return null;
    const at = Number.isFinite(Number(dueAt)) && Number(dueAt) > 0
      ? Number(dueAt)
      : now + Math.min(72 * 60, Math.max(1, Number(afterMinutes) || 60)) * 60_000;
    const src = String(source || 'model').slice(0, 20);
    const replaced = this.pendingPings.filter((p) => p.targetKey === key && p.source === src);
    const entry = {
      id: makeId(),
      targetKey: key,
      dueAt: at,
      reason: String(reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) || '想找你聊两句',
      source: src,
      explicit: explicit === true,
      createdAt: now,
    };
    // 同目标同来源最多保留 1 条未到期预约，新设自动覆盖旧的
    this.pendingPings = this.pendingPings.filter((p) => !(p.targetKey === key && p.source === src));
    this.pendingPings.push(entry);
    await this.#save();
    return { ...entry, replacedCount: replaced.length };
  }

  hasPending(targetKey, now = Date.now()) {
    const key = String(targetKey ?? '').trim();
    return this.pendingPings.some((p) => p.targetKey === key && Number(p.dueAt) > now);
  }

  async cancelBySource(targetKey, sources = []) {
    await this.init();
    const key = String(targetKey ?? '').trim();
    const list = Array.isArray(sources) ? sources : [sources];
    const allowed = new Set(list.map((s) => String(s ?? '').trim()).filter(Boolean));
    if (list.length > 0 && allowed.size === 0) return 0;
    const before = this.pendingPings.length;
    this.pendingPings = this.pendingPings.filter((p) => !(p.targetKey === key && (allowed.size === 0 || allowed.has(p.source))));
    const removed = before - this.pendingPings.length;
    if (removed > 0) await this.#save();
    return removed;
  }

  /**
   * 取一条到期、可以处理的预约。
   *
   * skip 用来排除本轮已经判定不合格的条目（调用方会顺手 consume 掉它们）；
   * retryAt 是失败后的冷却时间 —— 以前失败的预约原样留在队首，
   * 每 60 秒被捞出来重跑一次模型，还把后面所有到期的预约、回头再问都堵住。
   */
  duePing(now = Date.now(), { skip = null } = {}) {
    const ready = this.pendingPings
      .filter((p) => Number(p.dueAt) <= now)
      .filter((p) => !(Number(p.retryAt) > now))
      .filter((p) => !(skip && skip.has(p.id)))
      .sort((a, b) => Number(a.dueAt) - Number(b.dueAt));
    for (const ping of ready) {
      if (!this.isBackedOff(ping.targetKey, now)) return ping;
    }
    return null;
  }

  /**
   * 记一次处理失败（模型没写出内容、重写后仍重复、发送报错）。
   * 第 1、2 次失败分别冷却 10、20 分钟后再试；第 3 次直接丢弃，
   * 避免一条坏预约无限占用模型调用。返回 { dropped, attempts, retryAt }。
   */
  async recordFailure(id, reason = '', now = Date.now()) {
    await this.init();
    const ping = this.pendingPings.find((p) => p.id === id);
    if (!ping) return { dropped: true, attempts: 0, retryAt: 0 };
    const attempts = Math.max(0, Number(ping.attempts) || 0) + 1;
    if (attempts >= MAX_PING_ATTEMPTS) {
      this.pendingPings = this.pendingPings.filter((p) => p.id !== id);
      await this.#save();
      return { dropped: true, attempts, retryAt: 0 };
    }
    ping.attempts = attempts;
    ping.retryAt = now + PING_RETRY_MINUTES * attempts * 60_000;
    ping.lastError = String(reason ?? '').slice(0, 120);
    await this.#save();
    return { dropped: false, attempts, retryAt: ping.retryAt };
  }

  isSilenceDeferred(targetKey, now = Date.now()) {
    const until = Number(this.silenceDeferUntil[targetKey] ?? 0);
    return until > now;
  }

  /**
   * 让某个目标的「静默保底」暂缓一段时间。
   * 单独存在 silenceDeferUntil 里，不污染 backoffUntil，也不影响后续正常的预约/提醒/回头再问。
   */
  async defer(targetKey, minutes = 60, now = Date.now()) {
    await this.init();
    const key = String(targetKey ?? '').trim();
    if (!key) return 0;
    const until = now + Math.max(1, Number(minutes) || 60) * 60_000;
    if (Number(this.silenceDeferUntil[key] ?? 0) < until) this.silenceDeferUntil[key] = until;
    await this.#save();
    return this.silenceDeferUntil[key];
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

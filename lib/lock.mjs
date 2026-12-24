import { link, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { join } from 'node:path';

export const LOCK_VERSION = 2;
export const DEFAULT_HEARTBEAT_MS = 15_000;
export const DEFAULT_STALE_MS = 90_000;
const FRESH_EMPTY_MS = 5_000;

export class LockHeldError extends Error {
  constructor(message, { path, owner = null, ageMs = null, reason = 'held' } = {}) {
    super(message);
    this.name = 'LockHeldError';
    this.code = 'LOCK_HELD';
    this.path = path;
    this.owner = owner;
    this.ageMs = ageMs;
    this.reason = reason;
    this.retryable = true;
  }
}

export function lockOwnerAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // Windows can report EPERM for a process owned by another user. A live
    // process is safer than stealing a lock that belongs to somebody else.
    return error?.code === 'EPERM';
  }
}

function ownerTimestamp(owner, mtimeMs) {
  // updatedAt 才是心跳时间。文件 mtime 只作为旧格式的兜底，否则一次手工写入
  // 或复制锁文件就会把「心跳过期」误判成「刚刚更新」。
  const updated = Date.parse(String(owner?.updatedAt ?? ''));
  if (Number.isFinite(updated)) return updated;
  const created = Date.parse(String(owner?.createdAt ?? ''));
  if (Number.isFinite(created)) return created;
  return Number.isFinite(Number(mtimeMs)) ? Number(mtimeMs) : 0;
}

async function readLock(path) {
  try {
    const [text, info] = await Promise.all([readFile(path, 'utf8'), stat(path)]);
    let owner = null;
    try { owner = JSON.parse(text); } catch { /* malformed: treat as stale */ }
    return { owner, text, mtimeMs: info.mtimeMs };
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

async function retryTransient(fn, attempts = 3) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const retryable = error?.code === 'EPERM' || error?.code === 'EBUSY';
      if (!retryable || attempt === attempts - 1) throw error;
      await new Promise((r) => setTimeout(r, 30 * (attempt + 1)));
    }
  }
}

export function lockOwnerFresh(owner, {
  ageMs,
  staleMs = DEFAULT_STALE_MS,
  isProcessAlive = lockOwnerAlive,
} = {}) {
  const pid = Number(owner?.pid);
  if (!Number.isInteger(pid) || pid <= 0) return false;
  if (!Number.isFinite(Number(ageMs)) || Number(ageMs) > staleMs) return false;
  return isProcessAlive(pid);
}

function makeLockHandle(path, owner, options) {
  const heartbeatMs = Math.max(1000, Number(options.heartbeatMs) || DEFAULT_HEARTBEAT_MS);
  const now = typeof options.now === 'function' ? options.now : () => Date.now();
  let released = false;
  let compromised = false;
  let heartbeatBusy = false;

  const markCompromised = (error) => {
    if (compromised || released) return;
    compromised = true;
    clearInterval(timer);
    try { options.onCompromised?.(error); } catch { /* diagnostics only */ }
  };

  let inflightHeartbeat = null;
  const heartbeat = async () => {
    if (released || compromised || heartbeatBusy) return false;
    heartbeatBusy = true;
    const temp = path + '.' + owner.token + '.heartbeat';
    try {
      const current = await readLock(path);
      if (!current || current.owner?.token !== owner.token) {
        markCompromised(new Error('数据目录锁已被其他进程接管'));
        return false;
      }
      owner.updatedAt = new Date(now()).toISOString();
      // Write to a private temp file, re-check the token, then atomically
      // replace. This keeps a heartbeat from leaving a half-written JSON file.
      await writeFile(temp, JSON.stringify(owner), { mode: 0o600 });
      const again = await readLock(path);
      if (!again || again.owner?.token !== owner.token) {
        await rm(temp, { force: true }).catch(() => {});
        markCompromised(new Error('数据目录锁已被其他进程接管'));
        return false;
      }
      if (released) {
        await rm(temp, { force: true }).catch(() => {});
        return false;
      }
      await retryTransient(() => rename(temp, path));
      return true;
    } catch (error) {
      await rm(temp, { force: true }).catch(() => {});
      throw error;
    } finally {
      heartbeatBusy = false;
    }
  };

  const timer = setInterval(() => {
    const p = heartbeat();
    inflightHeartbeat = p;
    p.finally(() => { if (inflightHeartbeat === p) inflightHeartbeat = null; }).catch(error => {
      // A transient disk error must not make two runtimes believe they both own
      // the directory. The next heartbeat checks the token again.
      options.onHeartbeatError?.(error);
    });
  }, heartbeatMs);
  timer.unref?.();

  const release = async () => {
    if (released) return;
    released = true;
    clearInterval(timer);
    if (inflightHeartbeat) {
      await inflightHeartbeat.catch(() => {});
    }
    try {
      const current = await readLock(path);
      if (current?.owner?.token === owner.token) {
        await retryTransient(() => rm(path, { force: true }));
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        released = false;
        throw error;
      }
    }
  };
  release.owner = owner;
  release.heartbeat = heartbeat;
  release.isCompromised = () => compromised;
  return release;
}

export async function acquireLock(dataDir, {
  heartbeatMs = DEFAULT_HEARTBEAT_MS,
  staleMs = DEFAULT_STALE_MS,
  retries = 3,
  now = () => Date.now(),
  isProcessAlive = lockOwnerAlive,
  onCompromised,
  onHeartbeatError,
} = {}) {
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  const path = join(dataDir, 'runtime.lock');

  for (let attempt = 0; attempt <= Math.max(0, Number(retries) || 0); attempt++) {
    const createdAt = new Date(now()).toISOString();
    const owner = {
      version: LOCK_VERSION,
      pid: process.pid,
      token: randomUUID(),
      hostname: hostname(),
      execPath: process.execPath,
      argv: process.argv.slice(0, 3),
      createdAt,
      updatedAt: createdAt,
    };
    const tempPath = `${path}.init-${owner.token}`;
    try {
      await writeFile(tempPath, JSON.stringify(owner), { mode: 0o600 });
      await link(tempPath, path);
      return makeLockHandle(path, owner, { heartbeatMs, now, onCompromised, onHeartbeatError });
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    } finally {
      await rm(tempPath, { force: true }).catch(() => {});
    }

    const current = await readLock(path);
    if (!current) continue;

    // An empty lock file written moments ago may belong to a racing legacy
    // creator; treat it as fresh for a short grace window.
    if (!current.text.trim() && Number.isFinite(current.mtimeMs) && (now() - current.mtimeMs) < FRESH_EMPTY_MS) {
      throw new LockHeldError(
        `数据目录锁正在初始化：${path}。`,
        { path, owner: null, ageMs: Math.max(0, now() - current.mtimeMs), reason: 'initializing' },
      );
    }

    const ageMs = Math.max(0, now() - ownerTimestamp(current.owner, current.mtimeMs));
    if (lockOwnerFresh(current.owner, { ageMs, staleMs, isProcessAlive })) {
      const existingOwner = current.owner;
      throw new LockHeldError(
        `数据目录已被使用：进程 ${existingOwner.pid} 仍持有锁 ${path}。`,
        { path, owner: existingOwner, ageMs, reason: 'fresh' },
      );
    }

    // Re-verify the stale snapshot right before moving it aside to reduce TOCTOU.
    const checkAgain = await readLock(path);
    if (!checkAgain) continue;
    if (checkAgain.text !== current.text || checkAgain.mtimeMs !== current.mtimeMs) continue;

    // Move the stale file aside before creating a new one. Two contenders can
    // race here; the loser retries.
    const stalePath = `${path}.stale-${randomUUID()}`;
    try {
      await retryTransient(() => rename(path, stalePath));
    } catch (renameError) {
      if (renameError?.code === 'ENOENT' || renameError?.code === 'EPERM' || renameError?.code === 'EBUSY') {
        continue;
      }
      throw renameError;
    }
    await rm(stalePath, { force: true }).catch(() => {});
  }

  throw new LockHeldError(
    `无法获取数据目录锁：${path}。其他实例可能正在启动。`,
    { path, reason: 'contended' },
  );
}
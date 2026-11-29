import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { LockHeldError, acquireLock } from '../lib/lock.mjs';
import { normalizeConfig } from '../lib/config.mjs';
import { QQRuntime } from '../lib/runtime.mjs';

const FAST = { heartbeatMs: 60_000, staleMs: 60_000 };

async function tempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-qq-lock-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function exists(path) {
  try { await stat(path); return true; } catch (error) { return error.code !== 'ENOENT'; }
}

test('runtime.prepareDataDir：先拿锁，stop 后释放', async (t) => {
  const dir = await tempDir(t);
  const cfg = normalizeConfig({
    selfId: '10001',
    onebot: { token: 'a'.repeat(24) },
    events: { secret: 'b'.repeat(24) },
    dataDir: dir,
  });
  cfg.dataDir = dir;
  const rt = new QQRuntime(cfg, {
    ctx: {
      get: () => undefined,
      agents: { create: async () => ({ agent: {} }) },
      tools: { guard: () => () => {} },
    },
    createUserMessage: () => ({ content: [] }),
    logger: { warn: () => {}, info: () => {} },
  });
  // 模拟上次运行留下的 v1 旧锁：PID 仍被当前进程占用，但 createdAt 很旧。
  await writeFile(join(dir, 'runtime.lock'), JSON.stringify({
    pid: process.pid,
    token: 'v1-stale',
    createdAt: new Date(Date.now() - 86_400_000).toISOString(),
  }));
  await rt.prepareDataDir();
  assert.equal(await exists(join(dir, 'runtime.lock')), true);
  assert.equal(rt.lockOwner.pid, process.pid);
  assert.notEqual(rt.lockOwner.token, 'v1-stale', '旧锁要被接管');
  await rt.stop();
  assert.equal(await exists(join(dir, 'runtime.lock')), false);
  const status = await rt.runTool(() => rt.status(), { allowOffline: true, allowClosed: true });
  assert.equal(status.connected, false, 'closed 后 qq_status 仍应能读出状态');
});

test('lock：第一次获取成功，release 后文件消失', async (t) => {
  const dir = await tempDir(t);
  const release = await acquireLock(dir, FAST);
  assert.equal(release.owner.pid, process.pid);
  assert.equal(release.owner.version, 2);
  assert.equal(await exists(join(dir, 'runtime.lock')), true);
  await release();
  assert.equal(await exists(join(dir, 'runtime.lock')), false);
  await release();
});

test('lock：并发争抢只有一个成功', async (t) => {
  const dir = await tempDir(t);
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, () => acquireLock(dir, FAST)),
  );
  const won = results.filter(r => r.status === 'fulfilled');
  const lost = results.filter(r => r.status === 'rejected');
  assert.equal(won.length, 1, '只能有一个进程拿到锁');
  assert.equal(lost.length, 7);
  assert.ok(lost.every(r => r.reason instanceof LockHeldError));
  await won[0].value();
});

test('lock：死 PID 的旧锁会被自动接管', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  await writeFile(path, JSON.stringify({
    pid: 99999999,
    token: 'old',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  const release = await acquireLock(dir, { ...FAST, isProcessAlive: () => false });
  assert.equal(release.owner.pid, process.pid);
  await release();
});

test('lock：PID 活着但心跳过期会被接管（防 PID 复用）', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  await writeFile(path, JSON.stringify({
    pid: process.pid,
    token: 'old',
    createdAt: new Date(Date.now() - 120_000).toISOString(),
    updatedAt: new Date(Date.now() - 120_000).toISOString(),
  }));
  const release = await acquireLock(dir, { heartbeatMs: 60_000, staleMs: 60_000 });
  assert.equal(release.owner.token === 'old', false);
  await release();
});

test('lock：PID 活着且心跳新鲜时拒绝第二个实例', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  await writeFile(path, JSON.stringify({
    pid: process.pid,
    token: 'held-by-test',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  await assert.rejects(
    () => acquireLock(dir, FAST),
    (error) => error instanceof LockHeldError
      && error.code === 'LOCK_HELD'
      && error.owner.pid === process.pid,
  );
});

test('lock：兼容旧版 v1 锁（没有 updatedAt，按 createdAt 判旧）', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  await writeFile(path, JSON.stringify({
    pid: process.pid,
    token: 'v1-old',
    createdAt: new Date(Date.now() - 86_400_000).toISOString(),
  }));
  const release = await acquireLock(dir, { heartbeatMs: 60_000, staleMs: 60_000 });
  assert.equal(release.owner.version, 2);
  await release();
});

test('lock：损坏的锁文件按 stale 处理', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  await writeFile(path, '{not-json');
  const release = await acquireLock(dir, FAST);
  assert.equal(release.owner.version, 2);
  await release();
});

test('lock：心跳会更新 updatedAt', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  const release = await acquireLock(dir, { heartbeatMs: 60_000, staleMs: 60_000, now: () => Date.now() });
  const before = JSON.parse(await readFile(path, 'utf8')).updatedAt;
  await new Promise(resolve => setTimeout(resolve, 15));
  assert.equal(await release.heartbeat(), true);
  const after = JSON.parse(await readFile(path, 'utf8')).updatedAt;
  assert.notEqual(after, before, '心跳应该刷新 updatedAt');
  await release();
});

test('lock：非 owner 的 release 不会删别人的锁', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  const release = await acquireLock(dir, FAST);
  await writeFile(path, JSON.stringify({
    version: 2, pid: 12345, token: 'someone-else',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  }));
  await release();
  assert.equal(await exists(path), true, '不能删掉其他实例的锁');
  await rm(path, { force: true });
});

test('lock：检测到 token 被换掉时触发 onCompromised', async (t) => {
  const dir = await tempDir(t);
  const path = join(dir, 'runtime.lock');
  let compromised = 0;
  const release = await acquireLock(dir, {
    ...FAST,
    onCompromised: () => { compromised++; },
  });
  await writeFile(path, JSON.stringify({
    version: 2, pid: 12345, token: 'stolen',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  }));
  assert.equal(await release.heartbeat(), false);
  assert.equal(compromised, 1);
  assert.equal(release.isCompromised(), true);
  await release();
  await rm(path, { force: true });
});
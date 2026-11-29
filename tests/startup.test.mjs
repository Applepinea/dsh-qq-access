import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { LockHeldError } from '../lib/lock.mjs';
import { describeStartupError, recordManagedStartupFailure, shouldStopManager, shouldStopRuntime } from '../lib/startup.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');

function fakes() {
  const runtime = {
    connected: true,
    bootError: '',
    bootErrorCode: '',
    bootStage: '',
    lockOwner: null,
    stopped: 0,
    shutdown: { signal: { aborted: false } },
    async stop() { this.stopped++; },
  };
  const manager = { stopped: 0, async stop() { this.stopped++; } };
  return { runtime, manager };
}

test('startup：锁冲突只记录错误，不停止 NapCat', async () => {
  const { runtime, manager } = fakes();
  const error = new LockHeldError('数据目录已被使用：进程 9516 仍持有锁', {
    path: 'runtime.lock',
    owner: { pid: 9516 },
    ageMs: 10,
  });
  const info = await recordManagedStartupFailure({
    stage: 'lock', error, runtime, manager, logger: { warn: () => {} }, noteLog: () => {},
  });
  assert.equal(info.code, 'LOCK_HELD');
  assert.equal(runtime.bootErrorCode, 'LOCK_HELD');
  assert.equal(runtime.bootStage, 'lock');
  assert.equal(runtime.lockOwner.pid, 9516);
  assert.equal(manager.stopped, 0, 'manager 还没启动，不能凭空 stop');
  assert.equal(runtime.stopped, 1, '锁冲突要释放 runtime 已拿到的资源');
});

test('startup：runtime.start 失败时保留已经启动的 NapCat', async () => {
  const { runtime, manager } = fakes();
  const info = await recordManagedStartupFailure({
    stage: 'runtime',
    error: new Error('runtime init failed'),
    runtime,
    manager,
    logger: { warn: () => {} },
    noteLog: () => {},
  });
  assert.equal(info.code, 'RUNTIME_INIT');
  assert.equal(runtime.bootStage, 'runtime');
  assert.equal(manager.stopped, 0, '已经启动的 NapCat 必须保留');
  assert.equal(runtime.stopped, 0, 'runtime.start 自己会 stop，外层不能重复杀 NapCat');
  assert.equal(info.keptNapcat, true);
});

test('startup：登录超时保留 NapCat，方便继续扫码和打开 WebUI', async () => {
  const { runtime, manager } = fakes();
  await recordManagedStartupFailure({
    stage: 'login',
    error: new Error('等待 QQ 扫码登录超时'),
    runtime,
    manager,
    logger: { warn: () => {} },
    noteLog: () => {},
  });
  assert.equal(runtime.bootErrorCode, 'LOGIN_TIMEOUT');
  assert.equal(manager.stopped, 0);
  assert.equal(runtime.stopped, 0);
});

test('startup：manager.start 失败时才清理 manager', async () => {
  const { runtime, manager } = fakes();
  await recordManagedStartupFailure({
    stage: 'manager-start',
    error: new Error('spawn failed'),
    runtime,
    manager,
    logger: { warn: () => {} },
    noteLog: () => {},
  });
  assert.equal(runtime.bootErrorCode, 'NAPCAT_START');
  assert.equal(manager.stopped, 1);
  assert.equal(runtime.stopped, 1);
});

test('startup：阶段判断和错误码', () => {
  assert.equal(shouldStopManager('lock'), false);
  assert.equal(shouldStopRuntime('lock'), true);
  assert.equal(shouldStopManager('manager-start'), true);
  assert.equal(shouldStopRuntime('manager-start'), true);
  assert.equal(shouldStopManager('login'), false);
  assert.equal(shouldStopManager('runtime'), false);
  assert.equal(shouldStopManager('monitor'), false);
  assert.equal(describeStartupError(new Error('x'), 'runtime').code, 'RUNTIME_INIT');
  assert.equal(describeStartupError(new Error('x'), 'monitor').code, 'MONITOR');
});

test('startup：runtime 已 stop 时 qq_status 仍能读取诊断状态', () => {
  const rt = read('lib/runtime.mjs');
  const tools = read('lib/tools.mjs');
  assert.match(rt, /allowClosed \|\| !this\.closed/, 'runTool 要允许 qq_status 在 closed 时执行');
  assert.match(tools, /allowClosed: name === 'qq_status'/, '只有 qq_status 放开 closed 限制');
});

test('startup：index 使用 prepareDataDir，且失败不再无条件 manager.stop', () => {
  const idx = read('index.mjs');
  assert.match(idx, /await runtime\.prepareDataDir\(\)/, '启动前要先拿数据目录锁');
  assert.match(idx, /recordManagedStartupFailure\(\{ stage, error, runtime, manager, logger, noteLog \}\)/, '失败交给统一处理器');
  const catchAt = idx.indexOf('} catch (error) {');
  const catchEnd = idx.indexOf('})().catch(error =>', catchAt);
  const catchBlock = idx.slice(catchAt, catchEnd);
  assert.ok(!catchBlock.includes('await manager.stop()'), 'catch 里不能无条件杀 NapCat');
});
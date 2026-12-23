// 1.7.1：自主主动消息的两处修复的行为测试（不是断言源码字符串）。
//   - 合成窗口（预约 / 回头再问 / 静默保底）失败时不能原样留着，每 60 秒重跑一次模型；
//   - 预约必须过主动消息名单、私聊/群聊开关和黑名单。
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { normalizeConfig } from '../lib/config.mjs';
import { QQRuntime } from '../lib/runtime.mjs';
import { ProactiveScheduler } from '../lib/proactive-scheduler.mjs';
import { FollowupStore } from '../lib/followups.mjs';

const quiet = { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} };

function fakeLife() {
  return {
    ready: true,
    init: async () => {},
    describe: () => '在宿舍刷手机',
    sentCount: () => 0,
    lastSentAt: () => 0,
    lastSentByTarget: () => ({}),
    markFired: async () => {},
    dueWindows: () => [],
    plannedWindows: () => [],
  };
}

async function proactiveRuntime({ life = {}, access = {} } = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'qqa-pfix-'));
  const cfg = normalizeConfig({
    selfId: '10001',
    onebot: { token: 'a'.repeat(24) },
    events: { secret: 'b'.repeat(24) },
    dataDir,
    access: { privateMode: 'all', groupMode: 'all', ...access },
    life: {
      enabled: true,
      proactive: true,
      proactiveWindowEnabled: false,
      proactiveAutoEnabled: true,
      proactivePrivate: true,
      proactiveGroup: false,
      proactiveTargets: [{ kind: 'private', peerId: '20002', enabled: true }],
      ...life,
    },
  });
  cfg.dataDir = dataDir;
  let creates = 0;
  const rt = new QQRuntime(cfg, {
    // 模型调用一律失败：用来走「发送失败」这条路。
    ctx: { get: () => undefined, agents: { create: async () => { creates += 1; throw new Error('fake model down'); } }, tools: {} },
    createUserMessage: (x) => x,
    logger: quiet,
  });
  await rt.store.init();
  await rt.ledger.init();
  await rt.proactiveScheduler.init();
  await rt.followups.init();
  rt.life = fakeLife();
  rt.connected = true;
  return { rt, dataDir, creates: () => creates };
}

test('ProactiveScheduler.recordFailure：冷却后重试，第 3 次丢弃；冷却中的预约不挡后面的', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qqa-sched-'));
  try {
    const s = new ProactiveScheduler({ dataDir: dir, logger: quiet });
    await s.init();
    const now = Date.now();
    const a = await s.schedule({ targetKey: 'private:20002', afterMinutes: 1, source: 'model_plan' }, now - 10 * 60_000);
    const b = await s.schedule({ targetKey: 'private:20003', afterMinutes: 2, source: 'model_plan' }, now - 10 * 60_000);
    assert.equal(s.duePing(now).id, a.id);
    const r1 = await s.recordFailure(a.id, 'x', now);
    assert.equal(r1.dropped, false);
    assert.ok(r1.retryAt > now);
    assert.equal(s.duePing(now).id, b.id, '冷却中的 a 不能挡在队首');
    assert.equal(s.duePing(r1.retryAt + 1).id, a.id, '冷却结束后 a 重新可取');
    await s.recordFailure(a.id, 'x', now);
    const r3 = await s.recordFailure(a.id, 'x', now);
    assert.equal(r3.dropped, true, '第 3 次失败丢弃');
    assert.ok(!s.pendingPings.some((p) => p.id === a.id));
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('FollowupStore.recordFailure：往后推，第 3 次作废', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qqa-fu-'));
  try {
    const f = new FollowupStore({ dataDir: dir, logger: quiet });
    await f.init();
    const now = Date.now();
    const item = await f.add({ personId: '20002', kind: 'private', topic: '明天的面试', dueAt: now - 1000 }, now - 5000);
    await f.recordFailure(item.id, now);
    assert.equal(f.listDue({ peerId: '20002', kind: 'private' }, now).length, 0, '推迟后此刻不再到期');
    await f.recordFailure(item.id, now);
    await f.recordFailure(item.id, now);
    assert.equal(f.items.find((i) => i.id === item.id).status, 'expired');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('问题 2：预约发送失败后进入冷却，下一轮不再立刻重跑模型', async () => {
  const { rt, dataDir, creates } = await proactiveRuntime();
  try {
    const ping = await rt.proactiveScheduler.schedule({ targetKey: 'private:20002', afterMinutes: 1, source: 'model_plan' }, Date.now() - 5 * 60_000);
    const r1 = await rt.tickProactive();
    assert.equal(r1.ok, false);
    assert.equal(r1.reason, 'error');
    const callsAfterFirst = creates();
    assert.ok(callsAfterFirst >= 1, '第一轮确实调了模型');
    const stored = rt.proactiveScheduler.pendingPings.find((p) => p.id === ping.id);
    assert.equal(stored.attempts, 1, '记了一次失败');
    const r2 = await rt.tickProactive();
    assert.equal(creates(), callsAfterFirst, '冷却期间不能再调模型');
    assert.notEqual(r2.reason, 'error');
  } finally { await rt.stop(); await rm(dataDir, { recursive: true, force: true }); }
});

test('问题 2：回头再问发送失败后往后推，不会每轮重跑', async () => {
  const { rt, dataDir, creates } = await proactiveRuntime();
  try {
    await rt.followups.add({ personId: '20002', kind: 'private', topic: '明天的面试', dueAt: Date.now() - 1000 });
    const r1 = await rt.tickProactive();
    assert.equal(r1.reason, 'error');
    const calls = creates();
    await rt.tickProactive();
    assert.equal(creates(), calls, '推迟后下一轮不能再调模型');
  } finally { await rt.stop(); await rm(dataDir, { recursive: true, force: true }); }
});

test('问题 3：名单外的预约直接丢弃，不调模型、不发送', async () => {
  const { rt, dataDir, creates } = await proactiveRuntime();
  try {
    await rt.proactiveScheduler.schedule({ targetKey: 'private:29999', afterMinutes: 1, source: 'model_plan' }, Date.now() - 5 * 60_000);
    const r = await rt.tickProactive();
    assert.equal(creates(), 0, '名单外目标不能调模型');
    assert.notEqual(r.ok, true);
    assert.equal(rt.proactiveScheduler.pendingPings.length, 0, '不合格预约被清掉');
  } finally { await rt.stop(); await rm(dataDir, { recursive: true, force: true }); }
});

test('问题 3：群聊开关关着时，名单里的群不会被回头追问，也不会按预约发', async () => {
  const { rt, dataDir, creates } = await proactiveRuntime({
    life: { proactiveGroup: false, proactiveTargets: [{ kind: 'group', peerId: '30003', enabled: true }] },
  });
  try {
    await rt.followups.add({ personId: '30003', kind: 'group', topic: '群里说的比赛结果', dueAt: Date.now() - 1000 });
    await rt.proactiveScheduler.schedule({ targetKey: 'group:30003', afterMinutes: 1, source: 'model_plan' }, Date.now() - 5 * 60_000);
    await rt.tickProactive();
    assert.equal(creates(), 0);
    assert.equal(rt.proactiveScheduler.pendingPings.length, 1, '仅临时关闭群聊开关时应保留预约');
  } finally { await rt.stop(); await rm(dataDir, { recursive: true, force: true }); }
});

test('问题 3：被拉黑的会话即使在名单里也不发', async () => {
  const { rt, dataDir, creates } = await proactiveRuntime({ access: { blockedUsers: ['20002'] } });
  try {
    await rt.proactiveScheduler.schedule({ targetKey: 'private:20002', afterMinutes: 1, source: 'reminder', explicit: true }, Date.now() - 5 * 60_000);
    await rt.tickProactive();
    assert.equal(creates(), 0);
    assert.equal(rt.proactiveTargetAllowed({ kind: 'private', peerId: '20002' }), false);
  } finally { await rt.stop(); await rm(dataDir, { recursive: true, force: true }); }
});

test('问题 3：proactiveTargetAllowed 的边界', async () => {
  const { rt, dataDir } = await proactiveRuntime();
  try {
    assert.equal(rt.proactiveTargetAllowed({ kind: 'private', peerId: '20002' }), true);
    assert.equal(rt.proactiveTargetAllowed({ kind: 'private', peerId: '20003' }), false, '不在名单');
    assert.equal(rt.proactiveTargetAllowed({ kind: 'private', peerId: 'abc' }), false, '格式不对');
    rt.config.life.proactiveTargets = [{ kind: 'private', peerId: '20002', enabled: false }];
    assert.equal(rt.proactiveTargetAllowed({ kind: 'private', peerId: '20002' }), false, '勾选了但停用');
    rt.config.life.proactiveTargets = [{ kind: 'private', peerId: '20002', enabled: true }];
    rt.config.life.proactivePrivate = false;
    assert.equal(rt.proactiveTargetAllowed({ kind: 'private', peerId: '20002' }), false, '私聊开关关了');
  } finally { await rt.stop(); await rm(dataDir, { recursive: true, force: true }); }
});

test('问题 3：自动提取不给名单外会话写预约（源码约束）', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../lib/runtime.mjs', import.meta.url), 'utf8');
  assert.match(src, /const wantNextPing = [^;]*#proactiveEligible\(/, 'wantNextPing 必须过统一资格判断');
  const tools = readFileSync(new URL('../lib/tools.mjs', import.meta.url), 'utf8');
  assert.match(tools, /proactiveTargetAllowed\(\{ kind, peerId \}\)/, 'qq_schedule_proactive 设预约时要过资格判断');
});

test('defer 不污染 backoffUntil，重启后保留 attempts / retryAt / silenceDeferUntil', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qqa-sched-persist-'));
  try {
    const s1 = new ProactiveScheduler({ dataDir: dir, logger: quiet });
    await s1.init();
    const now = Date.now();
    const ping = await s1.schedule({ targetKey: 'private:20002', afterMinutes: 1, source: 'reminder', explicit: true }, now - 5 * 60_000);
    await s1.recordFailure(ping.id, 'network timeout', now);
    await s1.defer('private:20002', 60, now);
    assert.equal(s1.isSilenceDeferred('private:20002', now), true);
    assert.equal(s1.isBackedOff('private:20002', now), false, 'defer 不能污染 backoffUntil');
    await s1.flush();

    const s2 = new ProactiveScheduler({ dataDir: dir, logger: quiet });
    await s2.init();
    const reloaded = s2.pendingPings.find((p) => p.id === ping.id);
    assert.equal(reloaded.attempts, 1);
    assert.ok(reloaded.retryAt > now);
    assert.equal(reloaded.lastError, 'network timeout');
    assert.equal(s2.isSilenceDeferred('private:20002', now), true);
    assert.equal(s2.isBackedOff('private:20002', now), false);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

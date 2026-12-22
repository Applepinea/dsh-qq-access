import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  RecentStateStore,
  parseQuickRecentInput,
  renderRecentStateBlock,
} from '../lib/recent-state.mjs';
import { FollowupStore, renderFollowupHint } from '../lib/followups.mjs';
import { ProactiveScheduler, parseProactiveSkip } from '../lib/proactive-scheduler.mjs';
import { normalizeConfig } from '../lib/config.mjs';
import { buildPrompt, normalizeGenerated } from '../lib/virtual-life-generate.mjs';

test('RecentStateStore: quick parse, maxPerKind fading, TTL prune, render block', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-rs-'));
  try {
    const now = Date.now();
    const drafts = parseQuickRecentInput('最近在推空洞骑士，快期末了很烦，最近迷上三楼麻辣烫', now);
    assert.equal(drafts.length, 3);
    assert.equal(drafts[0].kind, 'media');
    assert.equal(drafts[1].kind, 'worry');
    assert.equal(drafts[2].kind, 'obsession');

    const store = new RecentStateStore({ dataDir: dir, maxPerKind: 2 });
    await store.init();
    await store.add({ kind: 'media', title: '游戏A', ttlDays: 10 }, now - 2 * 86_400_000);
    await store.add({ kind: 'media', title: '游戏B', ttlDays: 10 }, now - 1 * 86_400_000);
    await store.add({ kind: 'media', title: '游戏C', ttlDays: 10 }, now);
    const active = store.listActive(now);
    assert.equal(active.length, 2);
    assert.deepEqual(active.map((i) => i.title), ['游戏C', '游戏B']);

    const block = renderRecentStateBlock({ items: active, now });
    assert.match(block, /## 近期小状态/);
    assert.match(block, /游戏C/);

    // TTL 过期应自动变为 faded
    const expiredActive = store.listActive(now + 15 * 86_400_000);
    assert.equal(expiredActive.length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('FollowupStore: add, dedup, due query, status update', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-fu-'));
  try {
    const now = Date.now();
    const store = new FollowupStore({ dataDir: dir });
    await store.init();
    const first = await store.add({ personId: '123456', topic: '明天的面试', dueAt: now - 1000 }, now);
    await store.add({ personId: '123456', topic: '明天的面试', dueAt: now - 500 }, now);
    assert.equal(store.list({ status: 'open', now }).length, 1);

    const dues = store.listDue({ kind: 'private', peerId: '123456' }, now);
    assert.equal(dues.length, 1);
    assert.match(renderFollowupHint(dues[0]), /明天的面试/);

    await store.markStatus(first.id, 'asked');
    assert.equal(store.listDue({ kind: 'private', peerId: '123456' }, now).length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('ProactiveScheduler: skip parsing, exponential backoff, schedule/consume', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-ps-'));
  try {
    assert.equal(parseProactiveSkip('晚上好'), null);
    assert.deepEqual(parseProactiveSkip('[SKIP]'), { skip: true, reason: '此刻不想打扰' });
    assert.deepEqual(parseProactiveSkip('[SKIP:刚聊完晚安]'), { skip: true, reason: '刚聊完晚安' });

    const now = Date.now();
    const sched = new ProactiveScheduler({ dataDir: dir });
    await sched.init();
    const ping = await sched.schedule({ targetKey: 'private:123456', dueAt: now - 1000, reason: '问问打完没' }, now);
    assert.equal(sched.duePing(now)?.id, ping.id);

    const b1 = await sched.recordSkip('private:123456', '刚聊完', now);
    assert.equal(b1.delayMin, 60);
    assert.equal(sched.isBackedOff('private:123456', now + 10_000), true);
    assert.equal(sched.duePing(now + 10_000), null);

    const b2 = await sched.recordSkip('private:123456', '太晚了', now);
    assert.equal(b2.delayMin, 120);

    await sched.recordSent('private:123456');
    assert.equal(sched.isBackedOff('private:123456', now), false);
    await sched.consume(ping.id);
    assert.equal(sched.duePing(now), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('normalizeConfig: only window/auto proactiveMode, followupsEnabled, no removed AI/period flags', () => {
  const base = {
    selfId: '100001',
    onebot: { apiUrl: 'http://127.0.0.1:3000', token: 'abcdefghijklmnop' },
    events: { port: 6701, secret: 'abcdefghijklmnop' },
  };
  const cfg = normalizeConfig(base, '/tmp/test-config.json');
  assert.equal(cfg.life.proactiveMode, 'window');
  assert.equal(cfg.life.followupsEnabled, true);
  assert.equal(cfg.life.proactivePaused, false);
  assert.equal(cfg.life.recentState.enabled, true);
  assert.equal(cfg.life.recentState.inject, true);
  assert.equal(cfg.life.recentState.maxPerKind, 2);
  assert.equal('avoidAiPhrases' in cfg.reply, false);
  assert.equal('stripTrailingPeriod' in cfg.reply, false);

  assert.equal(cfg.life.proactiveWindowEnabled, true);
  assert.equal(cfg.life.proactiveAutoEnabled, false);

  const hybridFallback = normalizeConfig({ ...base, life: { proactiveMode: 'hybrid' } }, '/tmp/test-config.json');
  assert.equal(hybridFallback.life.proactiveMode, 'window');
  assert.equal(hybridFallback.life.proactiveWindowEnabled, true);
  assert.equal(hybridFallback.life.proactiveAutoEnabled, false);

  const autoCfg = normalizeConfig({ ...base, life: { proactiveMode: 'auto', followupsEnabled: false } }, '/tmp/test-config.json');
  assert.equal(autoCfg.life.proactiveMode, 'auto');
  assert.equal(autoCfg.life.proactiveWindowEnabled, false);
  assert.equal(autoCfg.life.proactiveAutoEnabled, true);
  assert.equal(autoCfg.life.followupsEnabled, false);

  const bothCfg = normalizeConfig({ ...base, life: { proactiveWindowEnabled: true, proactiveAutoEnabled: true } }, '/tmp/test-config.json');
  assert.equal(bothCfg.life.proactiveMode, 'both');
  assert.equal(bothCfg.life.proactiveWindowEnabled, true);
  assert.equal(bothCfg.life.proactiveAutoEnabled, true);

  const offCfg = normalizeConfig({ ...base, life: { proactiveWindowEnabled: false, proactiveAutoEnabled: false } }, '/tmp/test-config.json');
  assert.equal(offCfg.life.proactiveMode, 'off');
});

test('virtual-life-generate supports recentState prompt, auto-fill instructions, and recentUpdates output', async () => {
  const vlgSrc = await readFile(new URL('../lib/virtual-life-generate.mjs', import.meta.url), 'utf8');
  assert.match(vlgSrc, /applyUpdates/);
  assert.match(vlgSrc, /recentUpdates/);

  const prompt = buildPrompt({
    persona: '测试人设',
    previous: null,
    recentState: [{ id: 'rs-1', kind: 'media', title: '空洞骑士', progress: '二阶段' }],
  });
  assert.match(prompt, /空洞骑士/);
  assert.match(prompt, /recentUpdates/);

  const parsed = normalizeGenerated({
    week: Array.from({ length: 7 }, (_, i) => ({
      weekday: i, theme: '主题' + i, mood: '平静',
      timeline: [{ from: '09:00', to: '12:00', state: 'available', activity: '闲着' }],
      proactiveWindows: [],
    })),
    outfits: [{ name: 'T恤', style: '休闲', top: '白T', bottom: '牛仔裤', shoes: '板鞋' }],
    meals: [{ slot: 'lunch', name: '盖饭' }],
    recentUpdates: [{ id: 'rs-1', progress: '通关了', status: 'done' }],
  });
  assert.equal(parsed.recentUpdates.length, 1);
  assert.equal(parsed.recentUpdates[0].status, 'done');
});

test('runtime skips recentChatSummary in sharedAgent mode and calls recordTurnDynamics', async () => {
  const rtSrc = await readFile(new URL('../lib/runtime.mjs', import.meta.url), 'utf8');
  assert.match(rtSrc, /useSharedSession\s*=\s*this\.config\.reply\?\.sharedAgent === true/);
  assert.match(rtSrc, /if \(!useSharedSession\)/);
  assert.match(rtSrc, /async recordTurnDynamics\(/);
  assert.match(rtSrc, /this\.recordTurnDynamics\(/);
  assert.doesNotMatch(rtSrc, /avoidAiPhrases|stripTrailingPeriod|findAiPhrases/);
});

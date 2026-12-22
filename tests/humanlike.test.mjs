import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  RecentStateStore,
  parseQuickRecentInput,
  renderRecentStateBlock,
} from '../lib/recent-state.mjs';
import { FollowupStore, renderFollowupHint } from '../lib/followups.mjs';
import { ProactiveScheduler, parseProactiveSkip } from '../lib/proactive-scheduler.mjs';
import { findAiPhrases, stripTrailingPeriod } from '../lib/util.mjs';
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

test('util helpers: findAiPhrases and stripTrailingPeriod preserve code/URLs/lists', () => {
  assert.ok(findAiPhrases('我理解你的感受，希望这对你有帮助').length >= 2);
  assert.equal(findAiPhrases('行那你先去忙吧').length, 0);

  assert.equal(stripTrailingPeriod('今天挺累的。'), '今天挺累的');
  assert.equal(stripTrailingPeriod('看这里 https://example.com/a。'), '看这里 https://example.com/a。');
  assert.equal(stripTrailingPeriod('```js\nconst a = 1;\n```\n结束。'), '```js\nconst a = 1;\n```\n结束。');
  assert.equal(stripTrailingPeriod('- 第一条。'), '- 第一条。');
});

test('normalizeConfig keeps backward-compatible defaults for new fields', () => {
  const cfg = normalizeConfig({
    selfId: '100001',
    onebot: { apiUrl: 'http://127.0.0.1:3000', token: 'abcdefghijklmnop' },
    events: { port: 6701, secret: 'abcdefghijklmnop' },
  }, '/tmp/test-config.json');
  assert.equal(cfg.life.proactiveMode, 'window');
  assert.equal(cfg.life.proactivePaused, false);
  assert.equal(cfg.life.recentState.enabled, true);
  assert.equal(cfg.life.recentState.inject, true);
  assert.equal(cfg.life.recentState.maxPerKind, 2);
  assert.equal(cfg.reply.avoidAiPhrases, true);
  assert.equal(cfg.reply.stripTrailingPeriod, false);
});

test('virtual-life-generate supports recentState prompt and recentUpdates output', () => {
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

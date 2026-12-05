import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import test from 'node:test';

import { bootstrapConfig, normalizeConfig } from '../lib/config.mjs';
import { bodyCue, createEngine, panelSnapshot } from '../lib/endocrine/engine.mjs';
import { EndocrineStore } from '../lib/endocrine/store.mjs';
import { VirtualLife, isoDate, weekStartKey } from '../lib/virtual-life.mjs';
import { buildPrompt, lifeSimilarity } from '../lib/virtual-life-generate.mjs';
import { makeTools } from '../lib/tools.mjs';
import { QQRuntime, isDuplicateOutbound, rememberOutbound } from '../lib/runtime.mjs';
import { buildCapabilityGuide } from '../lib/capabilities.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');

async function tempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-qq-endocrine-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('内分泌：主人私聊只输出主观感受，不泄露激素名/疾病名/精神标签', () => {
  const engine = createEngine({ autoFlare: false });
  engine.setCycleDay(2);
  engine.triggerDisease('dsh-migraine');
  const state = engine.state();
  const cue = bodyCue(state, { audience: 'owner-private' });
  assert.match(cue, /身体状态/);
  assert.match(cue, /小腹|累|耐心/);
  assert.ok(!/皮质醇|褪黑素|雌二醇|月经期|偏头痛|抑郁样|焦虑 70|先给结论/.test(cue), '不能把临床/数值/助手化标签塞进提示词');
  assert.match(cue, /不是对对方的诊断/);
  assert.match(cue, /人格、关系阶段、安全规则冲突/);
});

test('内分泌：群聊只给粗粒度精力，不暴露周期和疾病', () => {
  const engine = createEngine({ autoFlare: false });
  engine.setCycleDay(2);
  engine.triggerDisease('dsh-migraine');
  const cue = bodyCue(engine.state(), { audience: 'group' });
  assert.match(cue, /精力偏低|状态正常/);
  assert.ok(!/月经|小腹|偏头痛|皮质醇|褪黑素|雌二醇/.test(cue), '群聊不能出现身体细节');
  assert.match(cue, /不主动提身体细节/);
});

test('内分泌：伤害性/临床词不会出现在提示词里', () => {
  const engine = createEngine({ autoFlare: false });
  const state = engine.state();
  const cue = bodyCue(state, { audience: 'owner-private' });
  assert.ok(!/建议你|你可以试试|诊断你|你得了/.test(cue));
});

test('内分泌：状态持久化，重启后周期和疾病还在', async (t) => {
  const dir = await tempDir(t);
  const logger = { warn: () => {}, info: () => {} };
  const first = new EndocrineStore({ dataDir: dir, config: { autoFlare: false, cycleLength: 28 }, logger });
  await first.init();
  await first.action({ action: 'cycleSet', day: 12 });
  await first.action({ action: 'trigger', disease: 'dsh-migraine' });
  await first.close();

  const second = new EndocrineStore({ dataDir: dir, config: { autoFlare: false, cycleLength: 28 }, logger });
  await second.init();
  const state = await second.state();
  assert.equal(state.cycle.day, 12);
  const migraine = state.diseases.find((d) => d.slug === 'dsh-migraine');
  assert.ok(migraine && migraine.severity > 0, '疾病严重度要落盘');
  await second.close();
});

test('内分泌：现有情感可以驱动 mood，但只在调用方主动传入时', async (t) => {
  const dir = await tempDir(t);
  const store = new EndocrineStore({ dataDir: dir, config: { autoFlare: false, moodFromEmotion: true }, logger: { warn: () => {} } });
  await store.init();
  assert.equal(await store.syncMoodFromEmotion({ emotions: { joy: 80 }, totalTurns: 1 }), true);
  const state = await store.state();
  assert.equal(state.mood.id, 'happy');
  assert.ok(state.mood.intensity >= 20);
  await store.close();
});

test('内分泌：面板快照包含 14 个激素和周期', async (t) => {
  const dir = await tempDir(t);
  const store = new EndocrineStore({ dataDir: dir, config: { autoFlare: false }, logger: { warn: () => {} } });
  await store.init();
  const state = await store.state();
  const snap = panelSnapshot(state);
  assert.equal(snap.hormones.length, 15);
  assert.ok(snap.cycle && snap.cycle.day >= 1);
  assert.ok(Array.isArray(snap.diseases));
  await store.close();
});

test('内分泌：手动 mood 没有 label 时也能用内置标签', async (t) => {
  const dir = await tempDir(t);
  const store = new EndocrineStore({ dataDir: dir, config: { autoFlare: false }, logger: { warn: () => {} } });
  await store.init();
  const out = await store.action({ action: 'mood', mood: 'anxious', intensity: 60 });
  assert.equal(out.ok, true);
  const state = await store.state();
  assert.equal(state.mood.id, 'anxious');
  assert.equal(state.mood.label, '焦虑');
  await store.close();
});

test('内分泌：未知 action 返回错误而不是抛异常', async (t) => {
  const dir = await tempDir(t);
  const store = new EndocrineStore({ dataDir: dir, config: { autoFlare: false }, logger: { warn: () => {} } });
  await store.init();
  const out = await store.action({ action: 'not-exist' });
  assert.equal(out.ok, false);
  assert.match(out.error, /unknown action/);
  await store.close();
});

test('内分泌配置有默认值且会被 normalize 保留', async (t) => {
  const dir = await tempDir(t);
  const base = bootstrapConfig({ selfId: '10001', ownerIds: ['10002'] });
  const cfg = normalizeConfig(base, join(dir, 'config.json'));
  assert.equal(cfg.endocrine.enabled, false);
  assert.equal(cfg.endocrine.inject, true);
  assert.equal(cfg.endocrine.injectScope, 'owner-private');
  assert.equal(cfg.endocrine.cycleLength, 28);
  assert.equal(cfg.life.autoRefresh, true);
});test('内分泌：QQ 提示词、工具、面板接线', () => {
  const rt = read('lib/runtime.mjs');
  const tools = read('lib/tools.mjs');
  const ui = read('lib/ui.mjs');
  const client = read('lib/client.js');
  const caps = read('lib/capabilities.mjs');
  assert.match(rt, /name: 'qq-access-endocrine'/, '要有独立的 QQ 提示词段');
  assert.match(rt, /order: 490/, '要排在 persona(500) 之前');
  assert.match(rt, /endocrinePromptBlock\(\{ audience/, '要按受众决定注入');
  assert.match(tools, /tool\('qq_endocrine'/, '要注册聚合工具');
  assert.match(ui, /\$\{PREFIX\}\/endocrine\/action/, '要有面板操作路由');
  assert.match(client, /card-endocrine/, '要有面板卡片入口');
  assert.match(client, /enabled: Boolean\(form\.endoEnabled\)/, '保存时要带上 endocrine 段');
  assert.match(client, /autoRefresh: Boolean\(form\.lifeAutoRefresh\)/, '保存时要带上 life.autoRefresh');
  assert.doesNotMatch(client, /\.map\(\(h\)\s*=>\s*h\("/, '不要把 createElement 的 h 当激素变量遮蔽');
  assert.match(caps, /qq_endocrine/, '能力指南要列出工具');
});

test('内分泌：工具只在启用时注册', async (t) => {
  const dir = await tempDir(t);
  const base = normalizeConfig(bootstrapConfig({ selfId: '10001', ownerIds: ['10002'] }), join(dir, 'config.json'));
  const runtime = {
    config: base,
    access: { guard: () => undefined, requireManager: () => {} },
    shutdown: { signal: new AbortController().signal },
    runTool: async (fn) => fn(),
  };
  assert.equal(makeTools(runtime).some((d) => d.name === 'qq_endocrine'), false);
  runtime.config = { ...base, endocrine: { ...base.endocrine, enabled: true } };
  assert.equal(makeTools(runtime).some((d) => d.name === 'qq_endocrine'), true);
});

test('内分泌：能力指南只在启用时出现', () => {
  assert.ok(buildCapabilityGuide({ allowed: null, endocrine: true }).includes('qq_endocrine'));
  assert.ok(!buildCapabilityGuide({ allowed: null, endocrine: false }).includes('qq_endocrine'));
});

test('内分泌：注入范围在 runtime 层生效（群聊脱敏不是空话）', () => {
  const fake = {
    config: { endocrine: { inject: true, injectScope: 'owner-private' } },
    endocrine: { promptBlock: ({ audience }) => audience },
    logger: { warn: () => {} },
  };
  const call = (audience) => QQRuntime.prototype.endocrinePromptBlock.call(fake, { audience });
  assert.equal(call('owner-private'), 'owner-private');
  assert.equal(call('group'), '');
  fake.config.endocrine.injectScope = 'private';
  assert.equal(call('group'), 'group', 'private 范围下群聊仍拿到粗粒度版本');
});

test('内分泌：QqPanel 能完整渲染，且不会把 h 当成激素变量遮蔽', () => {
  let captured = null;
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useCallback: (fn) => fn,
    useEffect: () => {},
    useState: (init) => {
      const value = hookValues.length ? hookValues.shift() : (typeof init === 'function' ? init() : init);
      return [value, () => {}];
    },
  };
  const state = new Proxy({
    connected: true, liveSessions: 0, selfId: '10001', configPath: 'C:/tmp/config.json',
    loginPending: false, needsRestart: null, missingConfig: null,
    napcat: { state: 'online', version: 'v4', loginPage: '', progress: '', progressPercent: 0 },
    groupGate: { counts: { considered: 0, replied: 0, skipped: 0 }, last: null },
    webuiToken: '', loginPage: '', config: { reply: {}, access: {} },
  }, { get: (target, key) => key in target ? target[key] : undefined });
  const form = new Proxy({
    endoEnabled: true, endoInject: true, endoScope: 'owner-private', endoAutoEvents: true,
    endoAutoFlare: false, endoMoodFromEmotion: true, endoCycleLength: 28,
    modelFollowDefault: true, lifeEnabled: false, lifeProactive: false, wxEnabled: false,
    steamEnabled: false, imgEnabled: false, memesEnabled: false, qzEnabled: false,
    emEnabled: false, memEnabled: false, linkParse: false, pollEnabled: true,
    commaSplit: false, neverEvict: false, retentionForever: false, sharedAgent: false,
    learnInterests: true, avoidRepeat: true,
  }, { get: (target, key) => key in target ? target[key] : '' });
  const endocrine = {
    enabled: true,
    snapshot: {
      hormones: [
        { id: 'cortisol', name: '皮质醇', organ: '肾上腺', value: 70, level: 'high' },
        { id: 'melatonin', name: '褪黑素', organ: '松果体', value: 25, level: 'low' },
      ],
      cycle: { phase: 'menstrual', phaseLabel: '月经期', day: 2, length: 28 },
      diseases: [{ name: '偏头痛', severity: 20 }],
      mood: null, mental: null,
    },
    scenarios: [{ id: 'calm', label: '平静' }],
    drugs: [],
  };
  const life = {
    enabled: true,
    snapshot: {
      ready: true, weekStart: '2026-11-23', needsRefresh: true, week: {},
      counts: { days: 7, outfits: 12, meals: 24 },
    },
  };
  const hookValues = [
    state, form, false, '', '', { groups: [], default: null, failures: [] },
    { provider: '', model: '', efforts: [], defaultEffort: null, supported: true, error: '' },
    null, life, [], null, null, null, endocrine, false, null, false,
    { ownerId: '', busy: false, done: false }, false, null,
    [{ id: 1, qq: '', steamId: '', done: false }], false,
  ];
  const sandbox = {
    window: { __ModuleLoader__: { load: ({ factory }) => { captured = factory(() => React); } } },
    console, document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } },
    fetch: async () => ({ json: async () => ({ ok: false }) }),
    navigator: { clipboard: { writeText: async () => {} } },
    AbortController, setTimeout, clearTimeout,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(read('lib/client.js'), sandbox, { filename: 'client.js' });
  const tree = captured.QqPanel();
  assert.equal(tree.type, 'div');
});

test('内分泌 × 日程：只描述已经到饭点的餐，不再早上就说晚饭吃过了', () => {
  const date = new Date(2026, 10, 29, 8, 0, 0);
  const day = {
    theme: '测试日', mood: '平静',
    timeline: [{ start: 0, end: 1440, activity: '在宿舍休息', location: '宿舍', state: 'available' }],
  };
  const week = Object.fromEntries(['0','1','2','3','4','5','6'].map((key) => [key, day]));
  const draw = {
    outfit: null, eveningOutfit: null,
    meals: [
      { slot: 'breakfast', place: '一食堂', dishes: ['早餐面'] },
      { slot: 'lunch', place: '二食堂', dishes: ['午餐饭'] },
      { slot: 'dinner', place: '三食堂', dishes: ['晚餐菜'] },
    ],
  };
  const life = new VirtualLife({ dataDir: 'C:/tmp', logger: { warn: () => {} } });
  life.state.week = week;
  life.state.draws = { [isoDate(date)]: draw };

  const at8 = life.describe(date, 8 * 60);
  assert.ok(!at8.includes('早餐面') && !at8.includes('午餐饭') && !at8.includes('晚餐菜'));
  const at10 = life.describe(new Date(2026, 10, 29, 10, 0, 0), 10 * 60);
  assert.ok(at10.includes('早餐面') && !at10.includes('午餐饭') && !at10.includes('晚餐菜'));
  const at14 = life.describe(new Date(2026, 10, 29, 14, 0, 0), 14 * 60);
  assert.ok(at14.includes('早餐面') && at14.includes('午餐饭') && !at14.includes('晚餐菜'));
  const at20 = life.describe(new Date(2026, 10, 29, 20, 0, 0), 20 * 60);
  assert.ok(at20.includes('早餐面') && at20.includes('午餐饭') && at20.includes('晚餐菜'));
});

test('内分泌 × 日程：身体状态优先于日程里的心情/精力与忙碌状态', () => {
  const engine = createEngine({ autoFlare: false });
  const cue = bodyCue(engine.state(), { audience: 'owner-private' });
  assert.match(cue, /日程里的心情和精力只是当天背景/);
  assert.match(cue, /日程说你在睡觉、忙或专注/);
  assert.match(cue, /身体状态/);
});

test('日程：周计划锚点和周更判断正确', () => {
  assert.equal(weekStartKey(new Date(2026, 10, 23, 9)), '2026-11-23');
  assert.equal(weekStartKey(new Date(2026, 10, 29, 23)), '2026-11-23');
  assert.equal(weekStartKey(new Date(2026, 10, 30, 0)), '2026-11-30');
  const day = { theme: '测试', mood: '平静', timeline: [{ start: 0, end: 1440, activity: '休息', state: 'available' }] };
  const life = new VirtualLife({ dataDir: 'C:/tmp', logger: { warn: () => {} } });
  life.state.week = Object.fromEntries(['0','1','2','3','4','5','6'].map((key) => [key, day]));
  life.state.weekStart = '2026-11-23';
  assert.equal(life.needsWeeklyRefresh(new Date(2026, 10, 29, 23)), false);
  assert.equal(life.needsWeeklyRefresh(new Date(2026, 10, 30, 0)), true);
  life.state.weekStart = null;
  life.state.generatedAt = new Date(2026, 10, 25, 12).getTime();
  assert.equal(life.needsWeeklyRefresh(new Date(2026, 10, 29, 23)), false, '旧文件按 generatedAt 推断本周');
});

test('日程：新一周与上周相似度可量化，重复时能触发重试', () => {
  const day = { theme: '图书馆', mood: '平静', timeline: [{ start: 0, end: 1440, activity: '在图书馆复习', location: '图书馆', state: 'focus' }] };
  const previous = {
    week: Object.fromEntries(['0','1','2','3','4','5','6'].map((key) => [key, day])),
    meals: [{ slot: 'lunch', dishes: ['番茄牛腩面'] }],
    outfits: [{ style: '休闲' }],
  };
  const same = {
    week: previous.week,
    meals: previous.meals,
    outfits: previous.outfits,
  };
  const different = {
    week: Object.fromEntries(['0','1','2','3','4','5','6'].map((key) => [key, {
      theme: '去海边', mood: '兴奋',
      timeline: [{ start: 0, end: 1440, activity: '沿海骑行', location: '海边', state: 'social' }],
    }])),
    meals: [{ slot: 'lunch', dishes: ['海鲜饭'] }],
    outfits: [{ style: '运动' }],
  };
  assert.ok(lifeSimilarity(previous, same).score > 0.9);
  assert.ok(lifeSimilarity(previous, different).score < 0.1);
  const prompt = buildPrompt({
    persona: '测试人格', previous: { ...previous, ready: true, weekStart: '2026-11-23', longTerm: '大二' },
    now: new Date(2026, 10, 29, 12), weather: null,
  });
  assert.match(prompt, /上周用过的具体活动/);
  assert.match(prompt, /至少换掉 5 个每日主题/);
  assert.match(prompt, /不要复用/);
});

test('日程：到新一周时 runtime 会后台触发一次生成', async () => {
  const calls = [];
  const fake = {
    config: { life: { enabled: true, autoRefresh: true } },
    life: { init: async () => {}, needsWeeklyRefresh: () => true },
    lifeGenerator: {
      running: false,
      generate: async (opts) => { calls.push(opts); return { ok: true, weekStart: '2026-11-30' }; },
    },
    logger: { info: () => {}, warn: () => {} },
    lifeRefreshBusy: false,
    lifeRefreshLastAttempt: 0,
  };
  const out = await QQRuntime.prototype.ensureWeeklyLife.call(fake);
  assert.equal(out.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].force, true);
  fake.life.needsWeeklyRefresh = () => false;
  const skipped = await QQRuntime.prototype.ensureWeeklyLife.call(fake);
  assert.equal(skipped.skipped, true);
  assert.equal(calls.length, 1);
});

test('出站去重：几乎一样的内容不会连发两遍，日常短句照常发', () => {
  const buffer = new Map();
  const config = { reply: { duplicateWindowMs: 120_000 } };
  const check = (text, now) => isDuplicateOutbound(buffer, config, 'private', '2621997340', text, now);
  const remember = (text, now) => rememberOutbound(buffer, 'private', '2621997340', text, now);

  assert.equal(check('你好'), false);

  // 实机重复的那两条
  remember('逛完展出来随便找了家店坐 这个蛋糕比想的好吃');
  assert.equal(check('逛完展出来随便找了家店坐 这个蛋糕比想的好吃'), true, '一字不差要拦住');
  assert.equal(check('逛完展出来找了家店坐着 蛋糕比想的好吃'), true, '换个说法但说的是同一件事也要拦住');
  assert.equal(check('逛完展出来随便找了家店坐 这个蛋糕比想的好吃 [图片]'), true, '带图片标记也要拦住');

  assert.equal(check('完全不同的内容 今天天气不错'), false, '不同内容必须能发');

  // 日常短句连发是正常的，不能吞
  remember('嗯');
  assert.equal(check('嗯'), true, '完全相同的短句仍算重复');
  assert.equal(check('好'), false, '不同的短句要照常发');

  // 超过窗口自动失效
  const later = Date.now() + 200_000;
  assert.equal(check('逛完展出来随便找了家店坐 这个蛋糕比想的好吃', later), false, '窗口外不再算重复');
});

test('出站去重：窗口长度可配置，且不会无限增长', () => {
  const buffer = new Map();
  // 窗口有 5 秒下限：调太小没有意义，只保留「几乎同时」这一档。
  const config = { reply: { duplicateWindowMs: 6_000 } };
  for (let i = 0; i < 30; i += 1) {
    rememberOutbound(buffer, 'group', '1', '第' + i + '条完全不同的测试内容');
  }
  const kept = buffer.get('group:1');
  assert.ok(kept.length <= 20, '缓冲只保留最近 20 条，不能无限增长');

  const at = Date.now();
  rememberOutbound(buffer, 'group', '1', '窗口测试内容一段', at);
  assert.equal(isDuplicateOutbound(buffer, config, 'group', '1', '窗口测试内容一段', at + 500), true);
  assert.equal(isDuplicateOutbound(buffer, config, 'group', '1', '窗口测试内容一段', at + 60_000), false);
});


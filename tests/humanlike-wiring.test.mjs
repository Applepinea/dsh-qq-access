import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

// 2026-12-22 审查 humanlike 版本时发现的问题：新面板的按钮走 api(...)，
// 但 client.js 里从来没有定义过 api 这个函数 —— 一点就 ReferenceError。
test('humanlike 接线：client.js 必须定义 api() 助手，新按钮才点得动', () => {
  const c = read('lib/client.js');
  assert.match(c, /const api = async \(path, options = \{\}\) => \{/, '要定义 api 助手');
  assert.ok(c.includes('fetch(API + path'), 'api 内部应拼 API 前缀');
  // 新按钮用到的三个接口都要有调用
  for (const p of ['/proactive/pause', '/recent-state', '/followups']) {
    assert.ok(c.includes('api("' + p + '"'), '应有 api 调用：' + p);
  }
});

// 同时发现 save() 里 debounceMs 写了两次（旧秒数输入框 + 新毫秒输入框），
// 后者覆盖前者 → 老的「批量窗口（秒）」输入框保存后不生效。
test('humanlike 接线：save() 里 debounceMs 不能重复，老防抖输入框要保留', () => {
  const c = read('lib/client.js');
  const start = c.indexOf('const save = async () => {');
  const end = c.indexOf('const runBootstrap = async () => {');
  assert.ok(start > 0 && end > start, '应能截到 save()');
  const block = c.slice(start, end);
  const count = (block.match(/^\s*debounceMs:/gm) || []).length;
  assert.equal(count, 1, 'save() 里 debounceMs 只能有一处，实际 ' + count);
  assert.ok(block.includes('Number(form.debounceSec)'), '仍由秒数输入框换算毫秒');
  assert.ok(!c.includes('patch("debounceMs")('), '预设应改走 debounceSec，别再写 form.debounceMs');
  assert.ok(!c.includes('form.debounceMs'), 'form 里不再有 debounceMs 字段');
});

// publicState 里 proactive 键写了两次（后一个覆盖前一个）。
test('humanlike 接线：publicState 里 proactive 键只能有一个', () => {
  const ui = read('lib/ui.mjs');
  const start = ui.indexOf('function publicState(');
  const end = ui.indexOf('export function registerUi(');
  const block = ui.slice(start, end);
  const n = (block.match(/^\s{4}proactive:/gm) || []).length;
  assert.equal(n, 1, 'publicState 里 proactive 只能定义一次，实际 ' + n);
});

// recentState 的周更联动只写了 buildPrompt 参数和 normalizeGenerated 输出，
// 但 VirtualLifeGenerator.generate() 既没传 recentState 进去，也没消费 recentUpdates。
test('humanlike 接线：周日程生成要把 recentState 传进去并把 recentUpdates 写回', () => {
  const v = read('lib/virtual-life-generate.mjs');
  const genStart = v.indexOf('async generate(');
  assert.ok(genStart > 0);
  const gen = v.slice(genStart);
  assert.ok(gen.includes('this.runtime.recentState?.listActive?.()'), 'generate 要读取进行中的近期小状态');
  assert.ok(/buildPrompt\(\{[\s\S]*?recentState:\s*recentItems,/.test(gen), 'buildPrompt 要收到 recentState: recentItems');
  assert.ok(gen.includes('applyUpdates?.(result.recentUpdates)'), '生成后要把 recentUpdates 写回 RecentStateStore');
});

// v2 审查发现：群聊的未闭环话题按发送者 QQ 存 personId，而 listDue 拿群号比 → 永远匹配不上。
test('humanlike 接线：群聊未闭环话题要用群号做 personId，detail 要落盘', async () => {
  const rt = readFileSync(new URL('../lib/runtime.mjs', import.meta.url), 'utf8');
  const seg = rt.slice(rt.indexOf('recordTurnDynamics'), rt.indexOf('async recordMemory'));
  assert.ok(/targetKind === 'group'[\s\S]{0,200}message\.peerId/.test(seg), '群聊要用群号当 personId');
  assert.ok(seg.includes('detail: String(f?.detail ?? \'\').trim()'), '要把 detail 传给 followups.add');

  const fol = readFileSync(new URL('../lib/followups.mjs', import.meta.url), 'utf8');
  const nb = fol.slice(fol.indexOf('function normalizeFollowup'), fol.indexOf('export class FollowupStore'));
  assert.ok(nb.includes('detail'), 'normalizeFollowup 要保留 detail');
  const { FollowupStore } = await import('../lib/followups.mjs');
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'dsh-fu2-'));
  try {
    const st = new FollowupStore({ dataDir: dir });
    await st.init();
    const it = await st.add({ personId: '12345678', kind: 'group', topic: '小组作业分工', detail: '周五前要交', dueAt: Date.now() - 1000 });
    assert.equal(it.detail, '周五前要交');
    // 群聊 target.peerId 是群号，personId 也用群号才能被 listDue 取到
    const due = st.listDue({ kind: 'group', peerId: '12345678' }, Date.now());
    assert.equal(due.length, 1);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

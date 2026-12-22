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
  assert.ok(/buildPrompt\(\{[\s\S]*?recentState,/.test(gen), 'buildPrompt 要收到 recentState');
  assert.ok(gen.includes('applyUpdates?.(result.recentUpdates)'), '生成后要把 recentUpdates 写回 RecentStateStore');
});

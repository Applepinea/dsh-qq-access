import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

// 2026-12-08 审计：情感/记忆的模型分析调用了一个不存在的局部函数。
//
// #analyzeEmotionWithModel 是类方法，却调用了 reply() 内部的局部 createOrResume，
// 并且 handle 没有声明（严格模式下 ReferenceError）。结果情感分析和长期记忆提炼
// 每一轮都抛错、被 catch 静默降级 —— 模型分析从来没真正跑过，面板上看不出来。
test('审计修复：#analyzeEmotionWithModel 不再引用未定义的 createOrResume', () => {
  const rt = read('lib/runtime.mjs');
  const start = rt.indexOf('async #analyzeEmotionWithModel');
  assert.ok(start > 0, '方法应存在');
  const end = rt.indexOf('async recordEmotion');
  const block = rt.slice(start, end);
  // 注释里会提到旧写法，只检查真正的调用（行首不是 //）。
  const calls = block.split('\n').filter((l) => !l.trim().startsWith('//') && l.includes('createOrResume('));
  assert.equal(calls.length, 0, '不能调用 reply() 局部的 createOrResume');
  assert.match(block, /const handle = await this\.ctx\.agents\.create\(/, '应使用 this.ctx.agents.create 并用 const 声明 handle');
});

// 工具发送路径漏记念头/情感/记忆。
test('审计修复：reply() 通过工具发过消息后仍然记录念头/情感/记忆', () => {
  const rt = read('lib/runtime.mjs');
  const start = rt.indexOf('async reply(message)');
  const end = rt.indexOf('async steamStatusFor(');
  const block = rt.slice(start, end);
  assert.ok(!block.includes('if (this.#sentCount(message.kind, message.peerId) > sentBefore) return;'),
    '不能在记录念头和情感前提前 return');
  assert.ok(block.includes('const sentViaTools = this.#sentCount(message.kind, message.peerId) > sentBefore;'),
    '应计算 sentViaTools');
  assert.ok(block.includes('sentTextFromEvents(turnEvents)'), '工具发送路径应提取工具正文用于情感/记忆记录');
  assert.ok(block.includes('const interactionText = sentViaTools ? toolSentText : outbound;'),
    '记账文本应区分工具路径与正常回复');
});

// 同一会话的回复可能重叠。
test('审计修复：flushPending 派发前跳过已在途的会话', () => {
  const rt = read('lib/runtime.mjs');
  const start = rt.indexOf('async flushPending(');
  const block = rt.slice(start, start + 2000);
  assert.ok(block.includes('if (this.inflightReplies.has(key)) continue;'),
    '同一会话有在途回复时本轮不能重复派发');
});

// 面板/持久化侧的四个问题。
test('审计修复：publicState 返回 groupGate 运行态；/napcat/open 传 webuiToken', () => {
  const ui = read('lib/ui.mjs');
  const pubStart = ui.indexOf('function publicState(');
  const pubEnd = ui.indexOf('export function registerUi(');
  const pubBlock = ui.slice(pubStart, pubEnd);
  assert.ok(pubBlock.includes('groupGate: runtime ?'), 'publicState 应返回 groupGate 运行态统计');
  assert.ok(ui.includes('webuiToken: raw.napcat?.webuiToken ?? \'\''), '/napcat/open 应透传 webuiToken');
  assert.ok(ui.includes('runtime.config.ownerHarnessTools = normalized.ownerHarnessTools === true'),
    'saveConfig 应热同步 ownerHarnessTools');
});

test('审计修复：atomicWriteJson 的 rename 对 EPERM/EBUSY 退避重试', () => {
  const ui = read('lib/ui.mjs');
  const start = ui.indexOf('async function atomicWriteJson');
  const block = ui.slice(start, start + 2000);
  assert.ok(block.includes("error?.code === 'EPERM'"), '要识别 EPERM');
  assert.ok(block.includes("error?.code === 'EBUSY'"), '要识别 EBUSY');
  assert.match(block, /attempt < 2/, '应有重试次数上限');
});

test('审计修复：client.js 修好 Steam 解绑、privateMode、表情包开关与轮询', () => {
  const cl = read('lib/client.js');
  assert.ok(cl.includes('privateMode: data.config.access.privateMode ?? "all",'), 'load() 应初始化 privateMode');
  // Steam 解绑按钮不能再用字符串 + 元素（会渲染成 [object Object]）。
  assert.ok(!/b\.nickname \? "（" \+ b\.nickname \+ "）" : ""\) \+ "  "\s*\n\s*\+ h\("button"/.test(cl),
    'Steam 解绑按钮不能用 + 拼接');
  assert.ok(cl.includes('checked: form.memesAutoSend'), '表情包卡片应提供 memesAutoSend 开关');
  assert.ok(cl.includes('/memes/image?id='), '待审核表情包应展示缩略图');
  assert.ok(cl.includes('setInterval(() => { load(); }, 2500)'), '待登录屏应自动轮询状态');
  assert.ok(cl.includes('"刷新状态"'), '应有手动刷新按钮');
});

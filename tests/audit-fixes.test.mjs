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
  assert.ok(/privateMode:\s*data\.config\??\.access\??\.privateMode\s*\?\?\s*"all",/.test(cl), 'load() 应初始化 privateMode');
  // Steam 解绑按钮不能再用字符串 + 元素（会渲染成 [object Object]）。
  assert.ok(!/b\.nickname \? "（" \+ b\.nickname \+ "）" : ""\) \+ "  "\s*\n\s*\+ h\("button"/.test(cl),
    'Steam 解绑按钮不能用 + 拼接');
  assert.ok(cl.includes('checked: form.memesAutoSend'), '表情包卡片应提供 memesAutoSend 开关');
  assert.ok(cl.includes('/memes/image?id='), '待审核表情包应展示缩略图');
  assert.ok(/setInterval\(\(\) => \{[\s\S]{0,180}load\(\)[\s\S]{0,120}\}, 2500\)/.test(cl), '待登录屏应自动轮询状态');
  assert.ok(cl.includes('"刷新状态"'), '应有手动刷新按钮');
});

// 2026-12-09：保存后「有未保存的修改」不消失。
//
// 两个原因叠在一起：
//   1. setDirty(false) 写在 try 末尾，load()/loadEndocrine() 一旦抛错就被跳过 ——
//      可服务端其实已经接受了这次保存。
//   2. 待登录屏的轮询 useEffect 依赖 state 对象，而 load() 每次都 setState 新对象，
//      于是定时器每轮被清掉重建，可能永远不触发。
test('审计修复：保存成功后一定清掉脏标记，轮询不依赖 state 对象', () => {
  const cl = read('lib/client.js');
  // 脏标记必须在重载之前清，且重载失败不能回退它。
  const saveStart = cl.indexOf('const save = async () => {');
  // save() 的函数体很长（要拼一整个 patch 对象），窗口给足。
  const saveBlock = cl.slice(saveStart, cl.indexOf('const runBootstrap = async () => {'));
  const dirtyIdx = saveBlock.indexOf('setDirty(false);');
  const reloadIdx = saveBlock.indexOf('await load({ keepSecrets: true });');
  assert.ok(dirtyIdx > 0, '保存流程里要有 setDirty(false)');
  assert.ok(reloadIdx > 0, '保存流程里要重载表单');
  assert.ok(dirtyIdx < reloadIdx, 'setDirty(false) 必须在重载之前，重载失败不该把脏标记留下');
  assert.ok(/try \{\s*\n\s*await load\(\{ keepSecrets: true \}\);/.test(saveBlock), '重载要单独包一层，失败不冲掉已保存的结论');

  // 轮询只能依赖布尔值，不能依赖 state 对象（否则定时器每轮重建）。
  assert.ok(cl.includes('const pendingLogin = Boolean(state && state.loginPending && !state.needsRestart);'),
    '轮询条件要先算成布尔值');
  assert.ok(cl.includes('}, [pendingLogin, load]);'), '轮询 effect 只能依赖 pendingLogin，不能是 state');
  // 轮询那一段里不能再出现 [state, load] 这种对象依赖。
  const pollStart = cl.indexOf('const pendingLogin =');
  const pollEnd = cl.indexOf('}, [pendingLogin, load]);');
  assert.ok(pollStart > 0 && pollEnd > pollStart, '应能找到轮询段');
  assert.ok(!cl.slice(pollStart, pollEnd + 30).includes('[state, load]'), '轮询不能依赖 state 对象');

  // load() 是整对象替换表单：漏掉任何表单字段都会变成 undefined。
  // memeFolder 是临时参数，但用户刚粘的路径不能在保存后消失。
  const loadStart = cl.indexOf('setForm((prev) => ({');
  const loadBlock = cl.slice(loadStart, cl.indexOf('}));', loadStart));
  assert.ok(loadBlock.includes('memeFolder:'), 'load() 必须保留 memeFolder，否则保存后输入框会被清空');
});

// 2026-12-09 实机事故：点「保存设置」永远失败，面板底部红字
// "Cannot access 'data' before initialization"。
//
// 原因：修「私聊范围下拉框显示错」时，把 load() 该加的初始化写进了 save() 的
// 请求体里，写成 privateMode: data.config.access.privateMode —— 而 data 是
// 本次 fetch 的响应，在那一行还没声明。save() 一进 try 就抛 TDZ，永远走不到
// fetch，于是所有设置都存不上，而配置文件里原有的值当然「还在」。
test('审计修复：save() 不能引用尚未声明的 data（TDZ）', () => {
  const cl = read('lib/client.js');
  const start = cl.indexOf('const save = async () => {');
  const end = cl.indexOf('const runBootstrap = async () => {');
  const saveBlock = cl.slice(start, end);

  // 找到 const data = await res.json() 的位置，它之前不许出现 data.xxx
  const declIdx = saveBlock.indexOf('const data = await res.json();');
  assert.ok(declIdx > 0, 'save() 里应有 const data = await res.json()');
  const beforeDecl = saveBlock.slice(0, declIdx);
  const offenders = beforeDecl
    .split('\n')
    .map((l, i) => ({ l: l.trim(), i }))
    .filter(({ l }) => !l.startsWith('//') && /\bdata\./.test(l));
  assert.equal(offenders.length, 0,
    'const data 声明之前不能引用 data，否则是 TDZ：' + JSON.stringify(offenders.slice(0, 2)));

  // 提交的是用户当前选择，必须读 form
  assert.ok(saveBlock.includes('privateMode: form.privateMode ?? "all"'),
    'save() 里 privateMode 应读 form，不能读 data');
  // load() 里必须真的初始化它，否则下拉框仍会落回第一项
  const loadStart = cl.indexOf('setForm((prev) => ({');
  const loadBlock = cl.slice(loadStart, cl.indexOf('}));', loadStart));
  assert.ok(/privateMode:\s*data\.config\??\.access\??\.privateMode\s*\?\?\s*"all"/.test(loadBlock),
    'load() 必须初始化 privateMode');
});

// 2026-12-11 实机：场景旁白又漏了，两种新形态。
//
// 上一版只拦「这条对话是私聊，所以我可以正常说话」这种完整元叙述，
// 于是下面两类全漏出去了：
//   1. 整条只有「（私聊）」—— 只有场景名词，没有元叙述词
//   2. 末尾挂一条「（被吵醒的 简短）」—— 是给自己下的回复指令
// 第 2 类还被逗号切成「（被吵醒的」「简短）」两条，看起来格外诡异。
test('回归：只有场景名词/自我指令的括号旁注也要拦住', async () => {
  const { stripSceneAsides, stripModelBoilerplate } = await import('../lib/util.mjs');

  // 实机原样
  assert.equal(stripSceneAsides('（私聊）'), '', '整条只有「（私聊）」');
  assert.equal(stripSceneAsides('（被吵醒的 简短）'), '', '整条是自我指令');
  assert.equal(
    stripSceneAsides('电影看完了 感觉有点空\n刚跟室友瞎聊到现在 现在躺床上不想动\n你今晚干什么\n（私聊）'),
    '电影看完了 感觉有点空\n刚跟室友瞎聊到现在 现在躺床上不想动\n你今晚干什么',
    '末行「（私聊）」要删掉，前面正文保留');
  assert.equal(
    stripSceneAsides('睡了…\n你怎么这个点还醒着\n（被吵醒的 简短）'),
    '睡了…\n你怎么这个点还醒着',
    '末行自我指令要删掉');

  // 括号直接贴在汉字后面（中间没标点）也要删
  assert.equal(
    stripSceneAsides('换屏换电池 那这就是第二个改机项目了（这条对话是私聊）'),
    '换屏换电池 那这就是第二个改机项目了');

  // 真人会发的括号注释不能误伤 —— 不含场景词/元叙述词的都保留
  for (const keep of ['（笑）你今天怎么样', '我（刚睡醒）看到了',
    '这个（我觉得）挺好的', '今天好累（叹气）']) {
    assert.equal(stripSceneAsides(keep), keep, '不能误删：' + keep);
  }
  assert.equal(stripModelBoilerplate('（私聊）'), '', '主出站口也要拦');
});

// 2026-12-14 实机：又漏出「（发给他的）」—— 指向性标注，不含任何场景词/元叙述词。
// 这类是「这段发给谁」的说明，和场景判断是同一类内心旁白。
test('回归：指向性旁白（发给他的）也要拦住', async () => {
  const { stripSceneAsides, stripModelBoilerplate } = await import('../lib/util.mjs');
  assert.equal(stripSceneAsides('（发给他的）'), '', '整条指向标注');
  assert.equal(stripSceneAsides('（只给他看的）'), '', '另一种指向说法');
  assert.equal(
    stripSceneAsides('今天在打印店把报告的页序打反了\n十几块钱白花 还得重打一遍\n一天的好心情没了\n（发给他的）'),
    '今天在打印店把报告的页序打反了\n十几块钱白花 还得重打一遍\n一天的好心情没了',
    '末行指向标注要删');
  assert.equal(stripModelBoilerplate('（发给他的）'), '', '主出站口也要拦');
  // 真人会发的括号不能误伤
  for (const keep of ['（笑）你今天怎么样', '今天好累（叹气）', '我（刚睡醒）看到了']) {
    assert.equal(stripSceneAsides(keep), keep, '不能误删：' + keep);
  }
  // prompt 层也要覆盖这个形态
  const rt = (await import('node:fs')).readFileSync(
    new URL('../lib/runtime.mjs', import.meta.url), 'utf8');
  assert.ok(rt.includes('（发给他的）'), 'prompt 要点到这个形态');
});

// 2026-12-14 彻底方案：不再逐个追模型编出的新词。
// 结构性规则：整条/整行只有一个括号时，除「表情动作白名单」外一律删。
// 这样无论下次编出「（这条只给你看）」还是别的什么，都不用再补词表。
test('彻底方案：整条独立括号除白名单外一律删，句中括号不动', async () => {
  const { stripSceneAsides } = await import('../lib/util.mjs');
  // 各种花样的整条旁白 —— 全部删，包括从没见过的说法
  for (const aside of ['（私聊）', '（发给他的）', '（这条只给你看）', '（对她说的）',
    '（群里别乱讲）', '（模拟场景）', '（被吵醒的 简短）']) {
    assert.equal(stripSceneAsides(aside), '', '整条旁白要删：' + aside);
  }
  // 白名单：真人会发的表情动作
  for (const keep of ['（摸头）', '（笑）', '（叹气）', '（嘴角压不住了）']) {
    assert.equal(stripSceneAsides(keep), keep, '白名单要留：' + keep);
  }
  // 句中/句末嵌在正常话里的括号不是旁白，不动
  for (const keep of ['我（刚睡醒）看到了', '今天好累（叹气）', '这个（我觉得）挺好的']) {
    assert.equal(stripSceneAsides(keep), keep, '嵌在正文里的不动：' + keep);
  }
  // 多段里夹一条整条旁白，只删那一条
  assert.equal(
    stripSceneAsides('今天好累\n真的累\n（发给他的）'),
    '今天好累\n真的累');
});

// 2026-12-15 实机：「（私聊）」又漏了，这次是从**复读重问**那条路漏的。
//
// 主回复的 output 过了 stripModelBoilerplate，但 #retryOnRepeat 里
// `const next = settledReply(events)` 直接返回，没有再过滤 —— 模型重问时
// 又补了一个「（私聊）」，于是原样发了出去。
// 同时发现 send() 入口、sendImage/sendFace 的 caption 也都没有兜底过滤。
test('回归：复读重问的结果、send() 入口、图片/表情 caption 都要过旁白过滤', async () => {
  const { readFileSync } = await import('node:fs');
  const rt = readFileSync(new URL('../lib/runtime.mjs', import.meta.url), 'utf8');

  // 1) 复读重问的 next 必须过 stripModelBoilerplate
  const retryBlock = rt.slice(rt.indexOf('async #retryOnRepeat'), rt.indexOf('async #trySendAutoMeme'));
  assert.ok(retryBlock.includes('const next = stripModelBoilerplate(settledReply(events));'),
    '复读重问的返回值也要过滤');
  assert.ok(!/const next = settledReply\(events\);/.test(retryBlock), '不能再用未过滤的 settledReply');

  // 函数定义顺序：sendFace → findArchivedImage → sendImage → send → sendChat
  // 2) send() 入口兜底
  const sendBlock = rt.slice(rt.indexOf('async send(kind, peerId, text'), rt.indexOf('async sendChat('));
  assert.ok(sendBlock.includes('text = stripModelBoilerplate(text);'), 'send() 入口要有最后一道过滤');
  assert.ok(sendBlock.includes("status: 'filtered'"), '剥空要返回 filtered');

  // 3) caption 也要过滤
  const imgBlock = rt.slice(rt.indexOf('async sendImage('), rt.indexOf('async send(kind'));
  assert.ok(imgBlock.includes('caption = stripModelBoilerplate(caption);'), 'sendImage 的 caption 要过滤');
  const faceBlock = rt.slice(rt.indexOf('async sendFace('), rt.indexOf('async findArchivedImage('));
  assert.ok(faceBlock.includes('caption = stripModelBoilerplate(caption);'), 'sendFace 的 caption 要过滤');

  // 4) 行为验证：整条「（私聊）」经 stripModelBoilerplate 后为空
  const { stripModelBoilerplate } = await import('../lib/util.mjs');
  assert.equal(stripModelBoilerplate('（私聊）'), '', '单条旁白剥空');
  assert.equal(stripModelBoilerplate('还放了青柠和小米辣呢\n居然还是甜的\n（私聊）'), '还放了青柠和小米辣呢\n居然还是甜的');
});


// 2026-12-24 审查 1.7.2：reply() 里 record.busy 时「重新排队」把单个 message 塞进 pending，
// 而 pending 的值一直是数组 —— flushPending 的 batchTrigger(messages) 对非数组返回 null，
// 消息被直接 continue 丢掉。必须存成 [message]。
test('1.7.2 回归：会话忙时重新排队要存成数组，否则消息会被丢弃', async () => {
  const { readFileSync } = await import('node:fs');
  const rt = readFileSync(new URL('../lib/runtime.mjs', import.meta.url), 'utf8');
  assert.ok(!rt.includes('this.pending.set(key, message)'), '不能把单个 message 直接塞进 pending');
  assert.ok(rt.includes('this.pending.set(key, [message])'), '重新排队应存成数组 [message]');

  // 行为验证：batchTrigger 只认数组
  const { batchTrigger } = await import('../lib/util.mjs');
  const msg = { kind: 'private', peerId: '12345', text: 'hi', messageId: '1', direction: 'in' };
  assert.ok(batchTrigger([msg], 4), '数组能拿到 trigger');
  assert.equal(batchTrigger(msg, 4), null, '单个对象 batchTrigger 返回 null（这就是会被丢的原因）');
});

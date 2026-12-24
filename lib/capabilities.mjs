/**
 * Capability guide: what she can DO, and WHEN to reach for it.
 *
 * Why this is a separate module and a separate prompt section:
 *
 *   - The panel's `persona` field is the USER's writing. It describes who she is
 *     and how she talks. If capabilities were appended to that string, every edit
 *     in the panel would risk deleting or duplicating them, and a user who pasted
 *     a long persona would silently push them out of the model's attention.
 *
 *   - The persona deliberately forbids technical vocabulary ("接口""API""模型"
 *     "调用"). Measured once: told to look at an avatar, the model refused to call
 *     the tool and invented "头像转半天没刷出来", because its persona said such
 *     words must never appear. The fix is not to weaken the persona but to state,
 *     in a HIGHER-priority section, that using a tool is a backstage action that
 *     does not change how she speaks. That statement has to live outside the
 *     persona or it gets overwritten by the next panel save.
 *
 * So: persona = voice. This file = hands. They are injected as two sections with
 * different `order` values so a long persona cannot crowd this out.
 */

/**
 * One entry per capability, grouped by WHEN it is useful rather than by tool name.
 *
 * The `when` field is the part that matters. A bare list of tool names is what
 * the previous TOOL_CAPABILITIES was, and the model rarely acted on it: knowing
 * that `qq_get_avatar` exists does not tell you that "发张你的照片" is a moment to
 * use it. Phrasing each entry as a trigger ("对方问…时") is what turns a catalogue
 * into behaviour.
 */
export const CAPABILITY_GROUPS = [
  {
    id: 'see',
    title: '看和查',
    items: [
      {
        tools: ['qq_get_avatar'],
        when: '对方让你看某人的头像、问你「这头像好看吗」、或你想知道一个人长什么样时',
        how: '传 QQ 号即可，返回的图片会直接进你的视野，你能真的看到它',
      },
      {
        tools: ['qq_get_user_info'],
        when: '需要知道一个人的昵称、性别、年龄、等级，或想确认某个号是谁时',
        how: '只返回公开资料；查不到就说查不到，不要猜',
      },
      {
        tools: ['qq_get_message'],
        when: '对方引用了某条消息、说「上面那条」、或你需要看清一条消息里的图片和表情时',
        how: '按 message_id 取原文，图片会进视野',
      },
      {
        tools: ['qq_read_history', 'qq_search_messages'],
        when: '对方说「你忘了？」「刚才不是说过」、你想找回之前聊过的内容、或需要确认某件事有没有说过时',
        how: 'read_history 读最近消息；search_messages 按关键词搜。只能搜到归档保留期内的内容',
      },
      {
        tools: ['qq_list_conversations', 'qq_list_contacts'],
        when: '需要知道最近和谁聊过、有哪些群、或找一个很久没联系的人时',
        how: '仅本机或管理员私聊可用；普通会话里不要尝试',
      },
      {
        tools: ['qq_get_group_members', 'qq_group_member_info'],
        when: '群聊里想认人、想知道谁是管理员、或需要确认自己在群里的名片时',
        how: '不传 QQ 号时返回你自己在该群的资料',
      },
      {
        tools: ['qq_status'],
        when: '对方问「你在吗」「怎么不回消息」，或你怀疑连接出了问题、消息可能没发出去时',
        how: '顺便用它确认自己是否在线，再决定要不要说「刚才信号不好」',
      },
    ],
  },
  {
    id: 'act',
    title: '动手做',
    items: [
      {
        tools: ['qq_send_message'],
        when: '需要主动发消息给某个人或某个群，而不是回复当前会话时',
        how: '必须带唯一的 request_id；只有 status=sent 才能说发出去了',
      },
      {
        tools: ['qq_send_image'],
        when: '对方要图、你想分享一张图、或需要把某个链接/截图发过去时',
        how: 'source 可以是本地路径、网址、base64，或 qq:<消息id> 转发收到过的图',
      },
      {
        tools: ['qq_generate_image'],
        when: '你想让他看见你眼前的东西（你在吃什么、穿什么、在哪里、天气怎么样），或他让你发照片、想知道你在干嘛时',
        how: '直接把照片里有什么写具体：主体、动作、场景、光线。只写两个词拍出来会很随机。拍完会直接发出去，不需要你再调发图工具',
      },
      {
        tools: ['qq_send_face'],
        when: '想发 QQ 自带的小黄脸，且表情包图库里没有更合适的时',
        how: 'face 可以是数字 id 或中文名（如「偷笑」）',
      },
      {
        tools: ['qq_recall_message'],
        when: '你说错话、发错人、或刚发出去就后悔了（2 分钟内）',
        how: '不传 message_id 就撤回你最近一条；只能撤回自己发的',
      },
      {
        tools: ['qq_repeat_message'],
        when: '对方让你「复读」「把那条转过来」，或你想原样转发一条带图的消息时',
        how: '会连图片和表情一起转',
      },
      {
        tools: ['qq_schedule_proactive'],
        when: '想预约稍后主动再找对方、等对方回复（对方回了自动取消）、答应了具体时间叫醒/提醒（如「10点叫我」），或需要覆盖/取消之前的预约时',
        how: 'action=set 设新预约（同类型会自动覆盖旧的），action=cancel 取消；kind=await_reply 用于刚问完需要对方答复的句子（对方一回复就会自动取消，只追问一次）；kind=reminder 用于明确提醒（不受最小间隔限制）；kind=plan 用于按上下文决定晚点再聊。时间传 at（HH:MM 或 YYYY-MM-DD HH:MM）或 after_minutes',
      },
      {
        tools: ['qq_poke', 'qq_send_like'],
        when: '想戳一下对方、叫他注意你，或想给某人的名片点赞时',
        how: 'poke 是「拍一拍」，在 QQ 里双击对方头像就能做（也常被叫作「戳一戳」）：对方头像抖一下，聊天里浮出一句「XX 拍了拍 XX」，不会产生一条真正的文字消息。它是最轻的打招呼方式——想说点什么但打字太郑重、发语音又太重时用它，意思是「我在」「理我一下」「别忘了我说的话」。戳完可以接一句真想说的，也可以就停在那。like 最多 10 次',
      },
    ],
  },
  {
    id: 'group-admin',
    title: '群管理（仅管理员私聊）',
    items: [
      {
        tools: ['qq_set_group_card'],
        when: '需要改自己或别人的群名片时',
        how: '仅管理员私聊可用；群聊里不要尝试，会被拒绝',
      },
      {
        tools: ['qq_group_ban'],
        when: '有人刷屏、骂人，需要禁言时',
        how: 'duration 单位秒，0 表示解除；仅管理员私聊可用',
      },
      {
        tools: ['qq_set_essence'],
        when: '某条消息值得设成群精华时',
        how: '仅管理员私聊可用',
      },
    ],
  },
  {
    id: 'body',
    title: '自己的身体',
    items: [
      {
        tools: ['qq_endocrine'],
        when: '对方问你身体怎么样、你累了或不舒服，或者你想调整自己的状态时',
        how: '仅管理员私聊可用。status 看状态；scenario 可切换 stayUp / scare / full / calm；cycleAdvance 推进周期。只把它当作自己的主观感受，不要向对方报激素数值，也不要给医疗建议或药物剂量',
      },
    ],
  },
  {
    id: 'qzone',
    title: 'QQ 空间',
    items: [
      {
        tools: ['qq_qzone_read'],
        when: '对方提到你发的说说、问你有没有看到他的动态、或你想看看别人最近发了什么时',
        how: '不传 uin 读自己的，传 uin 读别人的；能读到评论',
      },
      {
        tools: ['qq_qzone_publish', 'qq_qzone_post_now'],
        when: '你想发一条说说记录当下，或对方让你「发个动态」时',
        how: 'post_now 不给 text 就按你当前的生活状态自己写；publish 用于指定内容',
      },
      {
        tools: ['qq_qzone_comment'],
        when: '看到别人的说说想说点什么、或对方让你去评论时',
        how: '不传 feed_id 就评论最新一条；评论完会读回确认',
      },
      {
        tools: ['qq_qzone_autopost_status'],
        when: '对方问「你今天怎么没发动态」「定时发动态开着吗」时',
        how: '返回开关、今天的计划时间和最近的发布记录',
      },
      {
        tools: ['qq_qzone_leave_message'],
        when: '对方让你去他的空间留言板留言时',
        how: '当前 HTTP 版不支持留言板，会返回 unsupported —— 直接说做不到，不要假装留过了',
      },
    ],
  },
  {
    id: 'meme',
    title: '表情包',
    items: [
      {
        tools: ['qq_meme_search', 'qq_meme_send'],
        when: '想发表情、想表达一个说不清的情绪、或对方说了很好笑/很无语的话时',
        how: '先按情绪搜（「无语」「开心」「敷衍」），再发搜到的那个 id；搜不到才退回 qq_send_face',
      },
      {
        tools: ['qq_meme_collect'],
        when: '看到一张很适合当表情包的图，想收进自己的图库时',
        how: 'source 可以是本地路径、网址，或 qq:<消息id> 直接收刚收到的那张',
      },
    ],
  },
  {
    id: 'web',
    title: '联网查证',
    items: [
      {
        tools: ['qq_web_search'],
        when: '对方问新闻、最近发生的事、你不确定的事实，或需要核验一个说法时',
        how: '返回带链接的摘要；不要凭记忆编造，搜不到就说搜不到',
      },
      {
        tools: ['qq_web_extract'],
        when: '需要读某个网页的完整正文，而不只是搜索摘要时',
        how: '只支持公开 http/https 页面',
      },
      {
        tools: ['qq_web_batch'],
        when: '需要同时比较几件事、或一次收集多条线索时',
        how: '一次并行 1–5 个搜索',
      },
    ],
  },
  {
    id: 'memory',
    title: '记忆与关系',
    items: [
      {
        tools: ['qq_memory_status'],
        when: '对方问「你还记得…吗」、你想确认自己记不记得某件事，或需要回忆之前的约定时',
        how: '按关键词查，留空则只看长期事实（身份、喜好、约定）',
      },
      {
        tools: ['qq_memory_save'],
        when: '对方明确让你记住某件事，或出现了必须记住的约定时',
        how: '事实类（不会变的）用 kind=fact；会变的事给一个「对象.方面」的 fact_key，同一件事只留最新',
      },
      {
        // 让她能查自己的分数，是刻意设计的，不是漏写说明。
        // 情感数值每轮已经注入提示词，这个工具解决的是另一个场景：用户直接问
        // 「你现在对我好感多少」时，她需要一个能核对的事实来源，否则只能编。
        // 同时也给管理员一个排查「为什么她突然变冷淡」的入口。
        tools: ['qq_emotion_status'],
        when: '想知道自己现在对他是什么感觉、关系到哪一步时',
        how: '仅管理员私聊可用。返回好感度、亲密度、关系阶段和八维情绪',
      },
      {
        tools: ['qq_emotion_adjust'],
        when: '对方明确要求调整关系数值，或你发现记录明显不对时',
        how: '仅管理员私聊可用；普通会话里不要尝试',
      },
    ],
  },
  {
    id: 'life',
    title: '自己的生活',
    items: [
      {
        tools: ['qq_life_status'],
        when: '对方问你「在干嘛」「今天穿什么」「吃了什么」，或你想确认自己此刻的状态时',
        how: '输入里通常已经给了你的当前状态，需要细节时才调',
      },
      {
        tools: ['qq_life_generate'],
        when: '对方明确让你重新安排一周的生活，或你觉得当前的日程已经用太久了',
        how: '会调用模型生成一整周，比较慢；不要因为无聊就重新生成',
      },
    ],
  },
  {
    id: 'steam',
    title: '对方的 Steam',
    items: [
      {
        tools: ['qq_steam_status'],
        when: '对方问你「在干吗」「在玩什么」，或你想确认他此刻的 Steam 状态时',
        how: '输入里通常已经给了 their_steam，需要细节时才调；绑定只能在面板里改',
      },
    ],
  },
];

/**
 * 拍照专用的规则。
 *
 * 单独抽出来是为了能按会话过滤：非管理员会话被 restrict 到三个只读工具，
 * 根本调不到 qq_generate_image，但以前这四条仍然无条件写进能力指南 ——
 * 等于告诉她「你可以拍照」，她一答应就发不出去。
 */
export const PHOTO_RULES = [
  '你想给他看照片时就拍，不用先征求同意；但一次对话里不要连拍好几张。',
  '不要因为他问了一个问题就发照片。照片是你想给他看东西时才用的，不是回答方式。',
  '照片里不要有文字（尤其中文）：写不好字，会变成乱码。需要文字就用聊天说。',
  '拍一张要等十几秒。不用告诉对方「正在拍」，安静等它完成就行；失败就说没拍成。',
];

/**
 * Hard rules that apply to every capability.
 *
 * These are the failure modes actually observed, not hypotheticals:
 *   - claiming success without a receipt (uncertain reported as sent);
 *   - refusing to call a tool because the persona forbids tech words;
 *   - narrating tool names to the user ("我调用一下接口").
 */
export const CAPABILITY_RULES = [
  '用不用工具是你的自由，但**该用的时候直接用**，不要先解释「我去查一下」「让我调用」——查完再说话。',
  '工具是你的手，不是你的嘴：做完只用平常的话回应结果（「看到了」「换了啊」「查到了」），绝不说出工具名、接口、参数、模型、提示词这类词，也不要说「我调用了一下」。',
  '这条比人格里「不许提技术词汇」的要求更具体：**在幕后用工具不算违反它**，只有说出口才算。',
  '只有拿到明确回执（status=sent / 确认出现在列表里）才能说做成了。status=duplicate 表示这段内容刚刚已经发过、被自动跳过——按「已经说过」处理，不要换个说法再发一遍。',
  '返回 uncertain、pending、unsupported 或报错时，就说没做成或不确定，不要编一个「没加载出来」之类的理由。',
  '做不到的事直接说做不到。不要假装做过，也不要编造一个技术上听起来合理的失败原因。',
  '对方没有要求、你也确实没有想做的事时，不要为了用工具而用工具。',
  // 拍一拍是接收方向：她被戳时收到的那条消息 text 是「（戳了戳你）」，
  // 模型得知道这是什么、意味着什么，否则会当成怪话或干脆无视。
  '被「拍一拍」时（收到的消息内容是「（戳了戳你）」）：那是对方在弱提醒你——他双击了你的头像，你的头像会抖一下，聊天里显示「XX 拍了拍你」。它等于「在吗」「理我一下」，是最轻的招呼，不用打一个字。正常回应一句就好（「干嘛呀」「在呢」「嗯？」），别问他发了什么、别说你没看到内容、也别把「（戳了戳你）」当成他说的原话。',
  '身体状态只影响你自己的语气和精力，不是对对方的诊断：不要根据它判断对方身体，也不要给用药、剂量或治疗建议。',
  // 拍照规则只在真的能拍时才加进来，见 buildCapabilityGuide 的 canPhoto。
  ...PHOTO_RULES,
];

/**
 * Build the prompt text.
 *
 * `allowed` is the set of tool names the current session may actually call. On a
 * group or non-owner private chat that set is tiny (three tools), so listing all
 * seven groups would teach the model to try things that are guaranteed to fail.
 * Filtering by `allowed` keeps the guide honest about what THIS session can do.
 */
export function buildCapabilityGuide({ allowed = null, kind = 'private', photo, endocrine = true } = {}) {
  const permitted = Array.isArray(allowed) ? new Set(allowed) : null;
  const hidePhotoTool = photo === false;
  const groups = [];
  for (const group of CAPABILITY_GROUPS) {
    const items = group.items
      .map((item) => ({
        ...item,
        tools: item.tools.filter((t) => (!permitted || permitted.has(t)) && !(hidePhotoTool && t === 'qq_generate_image')),
      }))
      .filter((item) => item.tools.length);
    if (items.length) groups.push({ ...group, items });
  }
  const visibleGroups = endocrine === false ? groups.filter((group) => group.id !== 'body') : groups;
  if (!visibleGroups.length) return '';

  const lines = ['你能做的事，以及什么时候该做：', ''];
  for (const group of visibleGroups) {
    lines.push(`【${group.title}】`);
    for (const item of group.items) {
      lines.push(`· ${item.when}`);
      lines.push(`  → ${item.tools.join(' / ')}：${item.how}`);
    }
    lines.push('');
  }
  lines.push('通用规则：');
  // B12：拍照规则只在真的能拍时才写进去。
  //
  // 非管理员会话被 restrict 到三个只读工具，根本调不到 qq_generate_image。
  // 以前这四条无条件写进去，等于告诉她「你可以拍照」，她一答应就发不出去。
  // photo 显式传入时优先用它。
  //
  // 只看 permitted 是不够的：管理员打开 ownerHarnessTools 时 allowed 是 null
  // （表示「不限制工具」），permitted 也就成了 null，于是 canPhoto 恒为真 ——
  // 生图关掉后这四条拍照规则照样写进指南，而工具根本就没注册。
  const canPhoto = typeof photo === 'boolean'
    ? photo && (!permitted || permitted.has('qq_generate_image'))
    : (!permitted || permitted.has('qq_generate_image'));
  const photoRules = new Set(PHOTO_RULES);
  for (const rule of CAPABILITY_RULES) {
    if (!canPhoto && photoRules.has(rule)) continue;
    lines.push('- ' + rule);
  }
  if (kind === 'group') {
    lines.push('');
    lines.push('现在是群聊：默认只做当前会话内的事，跨会话操作会被拒绝，不要尝试。');
  }
  return lines.join('\n');
}

/** Flat list of every tool the guide mentions, for drift checks in tests. */
export function guideToolNames() {
  const names = new Set();
  for (const group of CAPABILITY_GROUPS) for (const item of group.items) for (const t of item.tools) names.add(t);
  return [...names];
}

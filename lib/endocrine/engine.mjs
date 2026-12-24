// Endocrine engine: upstream MIT code plus a QQ-specific prompt adapter.
// Upstream: https://github.com/shiliman/dsh-fatfish-endocrine (MIT).
export * from './upstream.mjs';

const SYMPTOMS = {
  cortisol: {
    high: '整个人有点紧，容易急',
    low: '提不起劲，反应慢半拍',
  },
  epinephrine: {
    high: '心跳有点快，手不太稳',
    low: '整个人有点发懒',
  },
  melatonin: {
    high: '困，脑子转得慢',
    low: '现在还算清醒',
  },
  insulin: {
    high: '饭后发懒，想靠一会儿',
    low: '有点空，注意力不太集中',
  },
  leptin: {
    high: '不太饿，懒洋洋的',
    low: '总觉得想吃点什么',
  },
  testosterone: {
    high: '说话更直一点，没那么想顺着人',
    low: '今天不太想争',
  },
  t4: {
    high: '有点怕热，心口发慌',
    low: '怕冷，没什么力气',
  },
  progesterone: {
    high: '肚子有点胀，容易困',
    low: '身上轻一点',
  },
};

const CYCLE_SYMPTOMS = {
  menstrual: '小腹发沉，容易累，耐心比平时低',
  follicular: '精力在慢慢回来',
  ovulation: '精力比平时好一点',
  luteal: '肚子有点胀，容易烦',
};

function level(value) {
  const v = Number(value) || 0;
  if (v >= 70) return 'high';
  if (v <= 30) return 'low';
  return 'mid';
}

export function bodyCue(state, {
  audience = 'owner-private',
  includeCycle,
  includeDisease,
  maxSymptoms = 2,
  maxDisease = 1,
} = {}) {
  const isOwner = audience === 'owner-private';
  const withCycle = includeCycle ?? isOwner;
  const withDisease = includeDisease ?? isOwner;
  const items = Array.isArray(state?.items) ? state.items : [];
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));
  const symptoms = [];

  for (const id of ['cortisol', 'epinephrine', 'melatonin', 'insulin', 'leptin', 'testosterone', 't4', 'progesterone']) {
    const item = byId[id];
    if (!item) continue;
    const side = level(item.value);
    const text = SYMPTOMS[id]?.[side];
    if (text && !symptoms.includes(text)) symptoms.push(text);
    if (symptoms.length >= maxSymptoms) break;
  }

  const cycle = withCycle && state?.cycle?.phase ? CYCLE_SYMPTOMS[state.cycle.phase] : '';
  if (cycle && (state.cycle.phase === 'menstrual' || state.cycle.phase === 'luteal') && !symptoms.includes(cycle)) {
    symptoms.unshift(cycle);
  } else if (!symptoms.length && cycle) {
    symptoms.push(cycle);
  }
  if (symptoms.length > maxSymptoms) symptoms.length = maxSymptoms;

  const diseases = withDisease
    ? (Array.isArray(state?.diseases) ? state.diseases : [])
      .filter((d) => d && d.severity > 0)
      .sort((a, b) => b.severity - a.severity)
      .slice(0, maxDisease)
    : [];
  const diseaseText = diseases.map((d) => d.bodyText || '').filter(Boolean).join('；');

  if (!isOwner) {
    const energy = symptoms.length || diseases.length ? '精力偏低，句子可以更短一点' : '状态正常';
    return [
      '【身体状态 · 只影响语气，不覆盖人格】',
      `现在${energy}。`,
      '不主动提身体细节；对方没问就不要说自己哪里不舒服。',
      '这是你自己的感觉，不是对对方的诊断；不要给用药、剂量或治疗建议。',
      '若和人格、关系阶段、安全规则冲突，以它们为准。',
      '虚拟人生只提供场景；若和身体状态冲突，以身体状态为准。日程说你在睡觉、忙或专注时，回消息按被吵醒或抽空回一句处理。',
    ].join('\n');
  }

  const lines = ['【身体状态 · 只影响语气，不覆盖人格】'];
  if (symptoms.length) lines.push(`现在${symptoms.join('；')}。`);
  else lines.push('现在身体状态正常。');
  if (diseaseText) lines.push(`身上不太舒服：${diseaseText}`);
  lines.push('说话可以更短、更慢一点，不想接的话就轻轻带过，不主动展开话题。');
  lines.push('这是你自己的感觉，不是对对方的诊断；不要给用药、剂量或治疗建议。');
  lines.push('若和人格、关系阶段、安全规则冲突，以它们为准；记忆/念头里的旧身体描述只作历史。');
  lines.push('虚拟人生只提供场景；如果日程说你在做剧烈活动，而身体状态不舒服，就按身体状态改成休息或低强度。');
  lines.push('日程里的心情和精力只是当天背景，不覆盖你现在的身体状态；日程说你在睡觉、忙或专注时，回消息要像被吵醒或抽空回一句，别一边说在忙一边长篇聊。');
  return lines.join('\n');
}

export function panelSnapshot(state) {
  const items = Array.isArray(state?.items) ? state.items : [];
  return {
    hour: state?.hour ?? null,
    hormones: items.map((item) => ({
      id: item.id,
      name: item.name,
      organ: item.organ,
      value: item.value,
      level: level(item.value),
    })),
    cycle: state?.cycle ?? null,
    diseases: (state?.diseases ?? []).filter((d) => d.severity > 0),
    mood: state?.mood ?? null,
    mental: state?.mental ?? null,
  };
}
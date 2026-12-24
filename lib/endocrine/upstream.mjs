// dsh-fatfish-endocrine — host half.
// 女性肥鱼（默认形态）：14 个腺体激素（含卵巢雌二醇/孕酮）的昼夜节律 + 28 天月经周期 + 事件脉冲 + 17 个内置疾病（core/secondary 档）。
// 默认不注入提示词（C 档默认关）。
// 本插件只改语气/风格，不参与任何拒绝、权限、不可逆动作的判定。
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import { DISEASES } from './diseases.js'

export const name = 'dsh-fatfish-endocrine'
export const inject = ['tools']

export const ROUTE = '/fatfish-endocrine'
export const SETTINGS_PATH = join(homedir(), '.dsh', 'fatfish-endocrine.json')
const PROFILE_DIR = process.env.DSH_PROFILE_DIR || join(homedir(), '.dsh', 'profiles', 'desktop')

// 旧的「疾病整合包」——检测到就由本插件优先接管两边重合的病。
export const LEGACY_PACKAGE = 'dsh-sick-fatfish'
export const LEGACY_TOOLS = ['sick_on', 'sick_off', 'sick_status', 'sick_roll', 'sick_set_level', 'sick_care', 'sick_relief', 'sick_cure', 'sick_worse']
// sick-fatfish 的疾病 id → 本插件内置 slug；只列两边都有的 10 个重合病。
export const LEGACY_MAP = {
  'dsh-carpal-tunnel': 'dsh-carpal-tunnel',
  'dsh-dry-eye': 'dsh-dry-eye',
  'dsh-eczema': 'dsh-eczema',
  'dsh-gout': 'dsh-gout',
  'dsh-ibs': 'dsh-ibs',
  'dsh-insomnia': 'dsh-insomnia',
  'dsh-kidney-stone': 'dsh-kidney-stone',
  'dsh-migraine': 'dsh-migraine',
  'dsh-orthostatic': 'dsh-orthostatic',
  'dsh-tinnitus': 'dsh-tinnitus',
}

// 14 个腺体，每个一个代表激素；卵巢的雌二醇/孕酮随月经周期变化。
// baseline/amp/phase 是昼夜节律参数；tau 是脉冲衰减时间常数（秒）。
// intro 是面板上的科普说明（点开才看，不进提示词）。
export const HORMONES = [
  { id: 'crh',          name: 'CRH',    en: 'CRH',          organ: '下丘脑',     unit: '', baseline: 30, amp: 10, phase: 7,  tau: 180, color: '#7aa2ff',
    intro: '下丘脑分泌的"总调度"：应激时第一个升高，命令垂体前叶放 ACTH。长期偏高会让人焦虑、睡浅；偏低则应激反应迟钝。' },
  { id: 'acth',         name: 'ACTH',   en: 'ACTH',         organ: '垂体前叶',   unit: '', baseline: 28, amp: 8,  phase: 8,  tau: 180, color: '#6f93f2',
    intro: '垂体前叶分泌，专门催肾上腺皮质产皮质醇。它高通常意味着皮质醇也高；它低则皮质醇可能不足。' },
  { id: 'adh',          name: 'ADH',    en: 'ADH',          organ: '垂体后叶',   unit: '', baseline: 45, amp: 6,  phase: 2,  tau: 240, color: '#5ad1c8',
    intro: '垂体后叶释放（下丘脑合成），让肾脏把水收回来。偏高→尿少、血钠被稀释；偏低→尿多，甚至尿崩。' },
  { id: 't4',           name: 'T4',     en: 'T4',           organ: '甲状腺',     unit: '', baseline: 50, amp: 6,  phase: 10, tau: 360, color: '#f0b35a',
    intro: '甲状腺分泌的主激素，管全身代谢速度。偏高→心悸、怕热、消瘦（甲亢）；偏低→怕冷、乏力、反应慢（甲减）。' },
  { id: 'pth',          name: 'PTH',    en: 'PTH',          organ: '甲状旁腺',   unit: '', baseline: 40, amp: 4,  phase: 3,  tau: 300, color: '#c9a3ff',
    intro: '甲状旁腺分泌，把骨里的钙调进血里。偏高→骨钙流失、肾结石；偏低→血钙低、手脚发麻抽搐。' },
  { id: 'cortisol',     name: '皮质醇', en: 'Cortisol',     organ: '肾上腺皮质', unit: '', baseline: 35, amp: 22, phase: 8,  tau: 120, color: '#ff8f6b',
    intro: '肾上腺皮质分泌的"应激激素"，早晨最高、夜里最低。升血糖、压炎症；长期偏高会向心性肥胖、血糖高、易感染，偏低则乏力、低血压。' },
  { id: 'epinephrine',  name: '肾上腺素', en: 'Epinephrine', organ: '肾上腺髓质', unit: '', baseline: 18, amp: 4,  phase: 12, tau: 20,  color: '#ff5c7a',
    intro: '肾上腺髓质分泌，几秒内拉高心率、血压、血糖——战斗或逃跑。短时高是心慌手抖；长期高心血管吃不消。' },
  { id: 'insulin',      name: '胰岛素', en: 'Insulin',      organ: '胰岛',       unit: '', baseline: 38, amp: 12, phase: 13, tau: 60,  color: '#6ee7a8',
    intro: '胰岛 β 细胞分泌，唯一降血糖的激素，同时促合成、存脂肪。偏高→低血糖；偏低→血糖高（糖尿病）。' },
  { id: 'testosterone', name: '睾酮',   en: 'Testosterone', organ: '性腺',       unit: '', baseline: 55, amp: 8,  phase: 6,  tau: 600, color: '#ffd166',
    intro: '性腺分泌（女性卵巢与肾上腺也产少量），管性欲、肌肉骨骼与情绪驱动。偏高→痤疮、易怒；偏低→乏力、性欲低。' },
  { id: 'melatonin',    name: '褪黑素', en: 'Melatonin',    organ: '松果体',     unit: '', baseline: 30, amp: 28, phase: 2,  tau: 90,  color: '#8b9bff',
    intro: '松果体分泌，天黑后升高，告诉身体"该睡了"。偏高→困倦；偏低→入睡难、昼夜节律乱。' },
  { id: 'thymosin',     name: '胸腺素', en: 'Thymosin',     organ: '胸腺',       unit: '', baseline: 45, amp: 3,  phase: 11, tau: 720, color: '#c4d36e',
    intro: '胸腺分泌，帮 T 细胞成熟。青春期后胸腺萎缩、它随之下降，所以老年人免疫应答变慢。' },
  { id: 'leptin',       name: '瘦素',   en: 'Leptin',       organ: '脂肪/胃肠道', unit: '', baseline: 50, amp: 10, phase: 21, tau: 180, color: '#f29ec4',
    intro: '脂肪组织分泌的"饱腹信号"，告诉大脑能量够。偏高常见于瘦素抵抗（吃得多却不觉得饱）；偏低→饥饿感强。' },
  // 卵巢两个随月经周期起伏的激素；baseline 是周期缺失时的兜底值，实际值走 cycleValue()。
  { id: 'estradiol',    name: '雌二醇', en: 'Estradiol',    organ: '卵巢',       unit: '', baseline: 45, amp: 0,  phase: 12, tau: 600, color: '#ff9ecb', cyclic: true,
    intro: '卵巢卵泡分泌，女性第二性征、子宫内膜增生、骨密度都靠它，随月经周期起伏。偏高→乳胀、情绪波动；偏低→潮热、骨量下降。' },
  { id: 'progesterone', name: '孕酮',   en: 'Progesterone', organ: '卵巢',       unit: '', baseline: 35, amp: 0,  phase: 22, tau: 600, color: '#c58cff', cyclic: true,
    intro: '卵巢黄体分泌，排卵后升高，维持子宫内膜、平稳情绪、略升体温。偏高→嗜睡、便秘；偏低→经前烦躁、黄体不足。' },
  // 多巴胺不是内分泌腺激素，但它决定「显著性/动机」，精神分裂样状态绕不开它，所以单列一条。
  { id: 'dopamine',     name: '多巴胺', en: 'Dopamine',     organ: '中脑·纹状体', unit: '', baseline: 50, amp: 8,  phase: 14, tau: 300, color: '#b48cff',
    intro: '中脑 VTA 与黑质投射到纹状体与前额叶，管动机、奖赏与「什么值得注意」。过高→显著性放大、联想跳跃（精神病样状态的核心机制之一）；过低→动力缺失、快感缺失。' },
]

// 月经周期：28 天，四段。E2/P4 由下面的关键点曲线给出，其余激素受周期轻微调制。
export const CYCLE_PHASES = [
  { id: 'menstrual',  label: '月经期', short: '经期' },
  { id: 'follicular', label: '卵泡期', short: '卵泡' },
  { id: 'ovulation',  label: '排卵期', short: '排卵' },
  { id: 'luteal',     label: '黄体期', short: '黄体' },
]

const PHASE_LABEL = Object.fromEntries(CYCLE_PHASES.map((p) => [p.id, p.label]))

// 关键点（周期第几天 → 值），线性插值。
const CYCLE_CURVES = {
  estradiol:    [[1, 20], [5, 25], [9, 55], [12, 80], [14, 90], [17, 60], [21, 70], [25, 40], [28, 20]],
  progesterone: [[1, 8], [5, 10], [10, 10], [14, 15], [17, 30], [21, 75], [24, 60], [27, 25], [28, 15]],
}

export function cycleValue(id, day, length = 28) {
  const pts = CYCLE_CURVES[id]
  if (!pts) return null
  const len = Number(length) > 1 ? Number(length) : 28
  const d = clamp(Number(day) || 1, 1, len)
  // 非 28 天时按比例映射到 28 天曲线。
  const dd = len === 28 ? d : 1 + ((d - 1) / (len - 1)) * 27
  for (let i = 1; i < pts.length; i += 1) {
    if (dd <= pts[i][0]) {
      const [x0, y0] = pts[i - 1]
      const [x1, y1] = pts[i]
      const t = (dd - x0) / (x1 - x0 || 1)
      return Math.round((y0 + (y1 - y0) * t) * 10) / 10
    }
  }
  return pts[pts.length - 1][1]
}

export function cyclePhase(day, length = 28) {
  const len = Number(length) > 1 ? Number(length) : 28
  const d = clamp(Math.round(Number(day) || 1), 1, len)
  const ov = Math.max(2, Math.round(len / 2))
  if (d <= 5) return 'menstrual'
  if (d < ov) return 'follicular'
  if (d === ov) return 'ovulation'
  return 'luteal'
}

export function phaseLabel(id) {
  return PHASE_LABEL[id] || id
}

export const SCENARIOS = {
  stayUp: { id: 'stayUp', label: '熬夜', push: { melatonin: -25, cortisol: 25, leptin: -10 } },
  scare:  { id: 'scare',  label: '惊吓', push: { epinephrine: 45, cortisol: 15, insulin: -10 } },
  full:   { id: 'full',   label: '饱食', push: { insulin: 30, leptin: 20 } },
  calm:   { id: 'calm',   label: '平静', push: {}, reset: true },
}

// 市面常见药物 → 对激素的一次性拉扯（行为刻度，不是剂量/用药建议）。
// relief 可选：对某个内置病有缓解作用（急救式打激素没有这个能力）。
// intro 是面板上的科普说明（点开才看，不进提示词）。
export const DRUGS = [
  { id: 'coffee',       name: '咖啡（咖啡因）', note: '一杯美式',        push: { cortisol: 12, melatonin: -10, epinephrine: 8 },
    intro: '咖啡因阻断腺苷受体——腺苷是大脑积累的"困意信号"，被挡住就暂时不困。半衰期约 5 小时，下午喝容易夜里睡不着；过量会心悸、手抖。' },
  { id: 'tea',          name: '浓茶（茶碱）',   note: '一杯浓绿茶',      push: { cortisol: 8, epinephrine: 5 },
    intro: '咖啡因加茶碱，提神比咖啡温和，也有轻度利尿作用。空腹喝浓茶会刺激胃、心慌。' },
  { id: 'melatonin',    name: '褪黑素片',       note: '3mg，助眠',       push: { melatonin: 30 }, relief: { slug: 'dsh-insomnia', amount: 15 },
    intro: '外源褪黑素，用来调时差或帮助入睡，常用 0.5–3mg、睡前 30 分钟。它只是把"天黑了"的信号补上，不治失眠的根因（焦虑、呼吸暂停等）。' },
  { id: 'ibuprofen',    name: '布洛芬',         note: '一粒，消炎止痛',  push: { cortisol: -10 }, relief: { slug: 'dsh-migraine', amount: 12 },
    intro: '非甾体抗炎药，抑制前列腺素合成，止痛、退热、抗炎。饭后吃减少胃刺激；胃溃疡或肾功能差的人慎用。' },
  { id: 'levothyroxine', name: '优甲乐（左甲状腺素）', note: '一片，补 T4', push: { t4: 25 },
    intro: '左甲状腺素钠，甲减的替代治疗：把身体缺的 T4 补上。晨起空腹吃，与钙片、铁剂间隔 4 小时，否则吸收被抢。' },
  { id: 'metformin',    name: '二甲双胍',       note: '一片，降糖',      push: { insulin: -12 },
    intro: '2 型糖尿病一线药：减少肝脏输出糖、提高胰岛素敏感性。常见胃肠反应，随餐吃可减轻。' },
  { id: 'glucose',      name: '葡萄糖片',       note: '低血糖时含一片',  push: { insulin: 18, leptin: 8 },
    intro: '低血糖急救用，含服后约 15 分钟复测血糖。它只救急，不替代调整降糖方案。' },
  { id: 'ors',          name: '口服补液盐',     note: '一袋冲水',        push: { adh: 15 }, relief: { slug: 'dsh-orthostatic', amount: 10 },
    intro: '水加电解质，用于腹泻脱水或体位性低血压。按说明整袋冲水，不要自己加糖或盐。' },
  { id: 'propranolol',  name: '普萘洛尔',       note: '一片，压心率',    push: { epinephrine: -15, cortisol: -6 }, relief: { slug: 'dsh-hyperthyroid', amount: 8 },
    intro: 'β 受体阻滞剂，压心率、减轻甲亢的心悸手抖，也用于焦虑。哮喘、心动过缓的人慎用。' },
  { id: 'pill',         name: '短效避孕药',     note: '按周期吃',        push: { estradiol: 15, progesterone: 12 },
    intro: '短效复方避孕药：雌激素加孕酮，抑制排卵、让周期规律。要按天规律吃，漏服会掉效果。' },
  { id: 'prednisone',   name: '泼尼松',         note: '激素药，按医生说的', push: { cortisol: 25 }, relief: { slug: 'dsh-urticaria', amount: 12 },
    intro: '糖皮质激素，抗炎、抗过敏、免疫抑制。长期用不能突然停，要按医嘱逐步减量。' },
  { id: 'beer',         name: '啤酒',           note: '一听',            push: { adh: -12, cortisol: 6 },
    intro: '酒精抑制 ADH，所以喝完尿多；少量让人放松，但过量伤肝、破坏深睡眠，也会让夜里更容易醒。' },
]


export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v))
}

// 给模型看的档位：只回答偏高/偏低/正常，不回答具体数值。
export function levelOf(v) {
  const n = Number(v) || 0
  return n >= 65 ? '偏高' : n <= 35 ? '偏低' : '正常'
}

export function hourOf(now = Date.now()) {
  const d = new Date(now)
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
}

export function diurnal(hour, phase) {
  return Math.cos((2 * Math.PI * (hour - phase)) / 24)
}

// 精神状态 → 激素偏移。全部是模拟参数，label 一律带「示意」，不当诊断用。
// 前三条是常见档（由 fatfish-mood 判定）；后四条是稀有档（由 fatfish-psych 极低概率触发）。
export const MENTAL_STATES = {
  none: { label: '', effects: {} },
  depressive: { label: '抑郁样（示意）', effects: { cortisol: 8, t4: -3, testosterone: -3, leptin: 3 } },
  anxiety: { label: '焦虑样（示意）', effects: { crh: 5, acth: 4, epinephrine: 5 } },
  psychosis: { label: '精神病样（示意）', effects: { dopamine: 12, cortisol: 4 } },
  manic: { label: '躁狂样（示意）', effects: { dopamine: 10, epinephrine: 6, cortisol: -4 } },
  trauma: { label: '创伤后样（示意）', effects: { crh: 6, cortisol: -6, epinephrine: 5 } },
  ocd: { label: '强迫样（示意）', effects: { cortisol: 4, crh: 3 } },
  dissociative: { label: '解离样（示意）', effects: { dopamine: -4, cortisol: 2 } },
}

export const RARE_STATE_IDS = ['manic', 'trauma', 'ocd', 'dissociative']

export function valueOf(hormone, hour, pulse = 0, diseaseAdj = 0, cycleDay = null, moodAdj = 0, loadAdj = 0, stateAdj = 0, ampScale = 1) {
  const extra = moodAdj + loadAdj + stateAdj
  if (hormone && hormone.cyclic && Number.isFinite(cycleDay)) {
    const cv = cycleValue(hormone.id, cycleDay)
    if (cv != null) return clamp(cv + pulse * 0.3 + diseaseAdj + extra, 0, 100)
  }
  const amp = hormone.amp * clamp(ampScale, 0.4, 1.4)
  return clamp(hormone.baseline + amp * diurnal(hour, hormone.phase) + pulse + diseaseAdj + extra, 0, 100)
}

export function diseaseTier(severity) {
  const s = Number(severity) || 0
  if (s >= 70) return 'flare'
  if (s >= 35) return 'ache'
  return 'stiff'
}

export function createEngine(options = {}) {
  const parsedNow = options.now == null ? NaN : Number(options.now)
  const now0 = Number.isFinite(parsedNow) ? parsedNow : Date.now()
  const random = typeof options.random === 'function' ? options.random : Math.random
  const autoFlare = options.autoFlare !== false
  const pulse = Object.fromEntries(HORMONES.map((h) => [h.id, 0]))
  const diseaseAdj = Object.fromEntries(HORMONES.map((h) => [h.id, 0]))
  const disease = Object.fromEntries(DISEASES.map((d) => [d.slug, {
    severity: 0,
    active: false,
    curing: false,
    flares: 0,
    reliefUntil: 0,
    reliefKind: '',
    startedAt: 0,
  }]))
  let last = now0
  const cycle = {
    length: clamp(Math.round(Number(options.cycleLength) || 28), 21, 45),
    day: 1,
    startedAt: now0,
    adj: Object.fromEntries(HORMONES.map((h) => [h.id, 0])),
  }

  const mood = {
    id: 'calm',
    label: '平静',
    intensity: 0,
    valence: 0.6,
    arousal: 0.2,
    effects: [], // [{hormone, delta, tauSec}]，由 fatfish-mood 插件通过 service 传入
    adj: Object.fromEntries(HORMONES.map((h) => [h.id, 0])),
    since: now0,
  }

  // 精神状态层：由 fatfish-mood 插件推送 load（累积负荷）/ protect（保护）/ sensitization（敏化）/ state（状态）。
  // 这里只把它折算成激素偏移，不做判定、不做诊断。
  const mental = {
    load: 0,
    protect: 0,
    sensitization: 0,
    state: 'none',
    label: '',
    rare: false,
    since: now0,
    adj: Object.fromEntries(HORMONES.map((h) => [h.id, 0])),
  }

  // 恢复持久化状态。这里只接受已知字段并逐个校验，避免坏文件把引擎拖死。
  if (options.state && typeof options.state === 'object') {
    const saved = options.state
    const savedLast = Number(saved.last)
    if (Number.isFinite(savedLast)) last = savedLast
    if (saved.pulse && typeof saved.pulse === 'object') {
      for (const h of HORMONES) pulse[h.id] = clamp(Number(saved.pulse[h.id]) || 0, -80, 80)
    }
    if (saved.diseaseAdj && typeof saved.diseaseAdj === 'object') {
      for (const h of HORMONES) diseaseAdj[h.id] = clamp(Number(saved.diseaseAdj[h.id]) || 0, -20, 20)
    }
    if (saved.disease && typeof saved.disease === 'object') {
      for (const d of DISEASES) {
        const src = saved.disease[d.slug]
        if (!src || typeof src !== 'object') continue
        const target = disease[d.slug]
        target.severity = clamp(Number(src.severity) || 0, 0, 100)
        target.active = Boolean(src.active) || target.severity > 0
        target.curing = Boolean(src.curing)
        target.flares = Math.max(0, Math.round(Number(src.flares) || 0))
        target.reliefUntil = Number(src.reliefUntil) || 0
        target.reliefKind = String(src.reliefKind || '')
        target.startedAt = Number(src.startedAt) || 0
      }
    }
    if (saved.cycle && typeof saved.cycle === 'object') {
      cycle.length = clamp(Math.round(Number(saved.cycle.length) || 28), 21, 45)
      cycle.day = clamp(Math.round(Number(saved.cycle.day) || 1), 1, cycle.length)
      cycle.startedAt = Number(saved.cycle.startedAt) || now0
      if (saved.cycle.adj && typeof saved.cycle.adj === 'object') {
        for (const h of HORMONES) cycle.adj[h.id] = clamp(Number(saved.cycle.adj[h.id]) || 0, -20, 20)
      }
    }
    if (saved.mood && typeof saved.mood === 'object') {
      mood.id = String(saved.mood.id || 'calm')
      mood.label = String(saved.mood.label || '平静')
      mood.intensity = clamp(Number(saved.mood.intensity) || 0, 0, 100)
      mood.valence = Number.isFinite(Number(saved.mood.valence)) ? Number(saved.mood.valence) : 0.6
      mood.arousal = Number.isFinite(Number(saved.mood.arousal)) ? Number(saved.mood.arousal) : 0.2
      mood.effects = Array.isArray(saved.mood.effects) ? saved.mood.effects.filter(e => e && HORMONES.some(h => h.id === e.hormone)).map(e => ({ hormone: e.hormone, delta: clamp(Number(e.delta) || 0, -15, 15), tauSec: clamp(Number(e.tauSec) || 600, 30, 1800) })) : []
      mood.since = Number(saved.mood.since) || now0
      if (saved.mood.adj && typeof saved.mood.adj === 'object') {
        for (const h of HORMONES) mood.adj[h.id] = clamp(Number(saved.mood.adj[h.id]) || 0, -15, 15)
      }
    }
    if (saved.mental && typeof saved.mental === 'object' && saved.mental.state in MENTAL_STATES) {
      mental.load = clamp(Number(saved.mental.load) || 0, 0, 100)
      mental.protect = clamp(Number(saved.mental.protect) || 0, 0, 100)
      mental.sensitization = clamp(Number(saved.mental.sensitization) || 0, 0, 100)
      mental.state = saved.mental.state
      mental.label = MENTAL_STATES[mental.state].label
      mental.rare = Boolean(saved.mental.rare)
      mental.since = Number(saved.mental.since) || now0
      if (saved.mental.adj && typeof saved.mental.adj === 'object') {
        for (const h of HORMONES) mental.adj[h.id] = clamp(Number(saved.mental.adj[h.id]) || 0, -20, 20)
      }
    }
  }

  function cycleDayAt(now) {
    const days = (now - cycle.startedAt) / 86400000
    const n = Math.floor(days)
    return 1 + ((n % cycle.length) + cycle.length) % cycle.length
  }

  function cycleTarget(phase) {
    if (phase === 'menstrual') return { cortisol: 3 }
    if (phase === 'luteal') return { cortisol: 6, leptin: -6, melatonin: -2 }
    if (phase === 'ovulation') return { testosterone: 3, epinephrine: 2 }
    return {}
  }

  function cycleFlareMul(phase) {
    if (phase === 'menstrual') return 1.5
    if (phase === 'luteal') return 1.35
    return 1
  }

  function tick(now = Date.now()) {
    const ts = Number(now)
    if (!Number.isFinite(ts)) return
    const dt = Math.max(0, (ts - last) / 1000)
    last = ts
    for (const h of HORMONES) {
      pulse[h.id] *= Math.exp(-dt / h.tau)
      if (Math.abs(pulse[h.id]) < 0.05) pulse[h.id] = 0
    }
    cycle.day = cycleDayAt(ts)
    const phase = cyclePhase(cycle.day, cycle.length)
    const ct = cycleTarget(phase)
    const ck = 1 - Math.exp(-dt / 600)
    for (const h of HORMONES) {
      const t = clamp(ct[h.id] || 0, -20, 20)
      cycle.adj[h.id] += (t - cycle.adj[h.id]) * ck
    }
    const minutes = dt / 60
    for (const d of DISEASES) {
      const s = disease[d.slug]
      if (!s.active && !s.curing) continue
      if (s.curing) {
        s.severity *= Math.exp(-dt / 600)
        if (s.severity < 0.5) {
          s.severity = 0
          s.active = false
          s.curing = false
          s.reliefUntil = 0
          s.reliefKind = ''
        }
        continue
      }
      s.severity = clamp(s.severity + (Number(d.gain) || 0.3) * minutes * 4, 0, 100)
      if (autoFlare && random() < (Number(d.flareChance) || 0.3) * (dt / 3600) * cycleFlareMul(phase)) {
        s.severity = clamp(s.severity + (Number(d.flareGain) || 20), 0, 100)
        s.flares += 1
      }
      if (s.reliefUntil > ts) s.severity = clamp(s.severity - 6 * minutes, 0, 100)
    }
    const target = Object.fromEntries(HORMONES.map((h) => [h.id, 0]))
    for (const d of DISEASES) {
      const s = disease[d.slug]
      if (s.severity <= 0) continue
      for (const [h, v] of Object.entries(d.hormones || {})) {
        if (h in target) target[h] += v * (s.severity / 100)
      }
    }
    const k = 1 - Math.exp(-dt / 300)
    for (const h of HORMONES) {
      const t = clamp(target[h.id], -20, 20)
      diseaseAdj[h.id] += (t - diseaseAdj[h.id]) * k
    }
    // 心情层：每个效应对目标激素做一阶低通（各自 tau），满强度按 intensity/100 缩放，夹 ±15。
    const moodTarget = Object.fromEntries(HORMONES.map((h) => [h.id, 0]))
    const moodTau = Object.fromEntries(HORMONES.map((h) => [h.id, 600]))
    for (const e of mood.effects) {
      if (!(e.hormone in moodTarget)) continue
      moodTarget[e.hormone] += Number(e.delta) || 0
      moodTau[e.hormone] = Math.min(moodTau[e.hormone], clamp(Number(e.tauSec) || 600, 30, 1800))
    }
    const moodScale = clamp(Number(mood.intensity) || 0, 0, 100) / 100
    for (const h of HORMONES) {
      const t = clamp(moodTarget[h.id] * moodScale, -15, 15)
      const mk = 1 - Math.exp(-dt / moodTau[h.id])
      mood.adj[h.id] += (t - mood.adj[h.id]) * mk
    }
    // 精神状态层：状态 → 激素偏移，τ=1800s 平滑；负荷本身直接压皮质醇（见 snapshot/curveOf）。
    const st = MENTAL_STATES[mental.state] || MENTAL_STATES.none
    const sk = 1 - Math.exp(-dt / 1800)
    for (const h of HORMONES) {
      const t = clamp(Number(st.effects[h.id] || 0), -20, 20)
      mental.adj[h.id] += (t - mental.adj[h.id]) * sk
    }
  }

  // 负荷只压皮质醇：抬基线、压昼夜振幅（对应抑郁的昼夜斜率变平）。
  function loadAdjOf(h) {
    return h.id === 'cortisol' ? clamp(mental.load * 0.12, 0, 12) : 0
  }

  function ampScaleOf(h) {
    return h.id === 'cortisol' ? 1 - clamp(mental.load, 0, 100) / 250 : 1
  }

  function snapshot(now = Date.now()) {
    tick(now)
    const hour = hourOf(now)
    return HORMONES.map((h) => ({
      id: h.id,
      name: h.name,
      en: h.en,
      organ: h.organ,
      color: h.color,
      intro: h.intro,
      baseline: h.baseline,
      amp: h.amp,
      phase: h.phase,
      pulse: Math.round(pulse[h.id] * 10) / 10,
      diseaseAdj: Math.round(diseaseAdj[h.id] * 10) / 10,
      value: Math.round(valueOf(h, hour, pulse[h.id], diseaseAdj[h.id] + cycle.adj[h.id], cycle.day, mood.adj[h.id], loadAdjOf(h), mental.adj[h.id], ampScaleOf(h)) * 10) / 10,
      curve: curveOf(h, now),
    }))
  }

  function curveOf(h, now = Date.now()) {
    const hour = hourOf(now)
    const day = cycleDayAt(now)
    const out = []
    for (let i = 0; i < 24; i += 1) {
      const hh = (hour + i) % 24
      const p = pulse[h.id] * Math.exp(-(i * 3600) / h.tau)
      out.push(Math.round(valueOf(h, hh, p, diseaseAdj[h.id] + cycle.adj[h.id], day, mood.adj[h.id], loadAdjOf(h), mental.adj[h.id], ampScaleOf(h)) * 10) / 10)
    }
    return out
  }

  function push(id, delta) {
    if (!(id in pulse)) return { ok: false, error: `unknown hormone: ${id}` }
    const d = Number(delta)
    if (!Number.isFinite(d)) return { ok: false, error: 'delta must be a number' }
    pulse[id] = clamp(pulse[id] + d, -80, 80)
    return { ok: true, id, pulse: Math.round(pulse[id] * 10) / 10 }
  }

  // 强行治疗：注射某个激素（急救式，只拉数值，不治病，按 tau 回落）。
  function inject(id, delta) {
    const d = Number(delta)
    if (!Number.isFinite(d)) return { ok: false, error: 'delta must be a number' }
    return push(id, clamp(d, -60, 60))
  }

  // 强行治疗：吃药（市面常见药 → 一组激素的一次性拉扯；部分药对对应病有缓解）。
  function takeDrug(id) {
    const drug = DRUGS.find((x) => x.id === id)
    if (!drug) return { ok: false, error: `unknown drug: ${id}`, drugs: DRUGS.map((x) => x.id) }
    for (const [h, v] of Object.entries(drug.push)) push(h, v)
    let relieved = null
    if (drug.relief) {
      const s = disease[drug.relief.slug]
      if (s && s.severity > 0) {
        s.severity = Math.max(0, s.severity - drug.relief.amount)
        relieved = { slug: drug.relief.slug, amount: drug.relief.amount, severity: Math.round(s.severity) }
      }
    }
    return { ok: true, id, name: drug.name, effects: drug.push, relieved }
  }

  function reset() {
    for (const h of HORMONES) pulse[h.id] = 0
  }

  function applyScenario(id) {
    const sc = SCENARIOS[id]
    if (!sc) return { ok: false, error: `unknown scenario: ${id}` }
    if (sc.reset) reset()
    for (const [hid, delta] of Object.entries(sc.push)) push(hid, delta)
    return { ok: true, scenario: id }
  }

  function diseases(now = Date.now()) {
    return DISEASES.map((d) => {
      const s = disease[d.slug]
      const sev = Math.round(s.severity)
      const tier = diseaseTier(sev)
      return {
        slug: d.slug,
        name: d.name,
        severity: sev,
        active: sev > 0,
        curing: s.curing,
        tier,
        bodyText: (d.body && d.body[tier]) || '',
        voice: (d.voice && (tier === 'flare' ? d.voice.flare : d.voice.base)) || '',
        reliefs: (d.reliefs || []).map((r) => ({ id: r.id, label: r.label })),
        note: d.note,
        intro: d.intro || '',
      }
    })
  }

  function triggerDisease(slug) {
    if (!(slug in disease)) return { ok: false, error: `unknown disease: ${slug}` }
    const s = disease[slug]
    s.active = true
    s.curing = false
    s.severity = Math.max(s.severity, 30)
    s.startedAt = s.startedAt || Date.now()
    s.reliefUntil = 0
    s.reliefKind = ''
    return { ok: true, disease: slug, severity: Math.round(s.severity) }
  }

  function reliefDisease(slug, reliefId) {
    if (!(slug in disease)) return { ok: false, error: `unknown disease: ${slug}` }
    const d = DISEASES.find((x) => x.slug === slug)
    const r = (d && d.reliefs || []).find((x) => x.id === reliefId)
    if (!r) return { ok: false, error: `unknown relief: ${reliefId}` }
    const s = disease[slug]
    s.severity = clamp(s.severity - Number(r.relief || 0), 0, 100)
    s.reliefUntil = Date.now() + (Number(r.minutes) || 20) * 60_000
    s.reliefKind = reliefId
    return { ok: true, disease: slug, relief: reliefId, severity: Math.round(s.severity) }
  }

  function cureDisease(slug) {
    if (!(slug in disease)) return { ok: false, error: `unknown disease: ${slug}` }
    const s = disease[slug]
    s.curing = true
    s.active = true
    return { ok: true, disease: slug, curing: true }
  }

  function cycleInfo(now = Date.now()) {
    tick(now)
    const phase = cyclePhase(cycle.day, cycle.length)
    const ov = Math.max(2, Math.round(cycle.length / 2))
    const phases = [
      { id: 'menstrual', label: '月经期', from: 1, to: 5 },
      { id: 'follicular', label: '卵泡期', from: 6, to: ov - 1 },
      { id: 'ovulation', label: '排卵期', from: ov, to: ov },
      { id: 'luteal', label: '黄体期', from: ov + 1, to: cycle.length },
    ]
    return {
      day: cycle.day,
      length: cycle.length,
      phase,
      phaseLabel: phaseLabel(phase),
      ovDay: ov,
      phases,
    }
  }

  function setCycleDay(day, now = Date.now()) {
    const n = Math.round(Number(day))
    if (!Number.isFinite(n) || n < 1 || n > cycle.length) {
      return { ok: false, error: `day must be 1..${cycle.length}` }
    }
    cycle.day = n
    cycle.startedAt = now - (n - 1) * 86400000
    return { ok: true, ...cycleInfo(now) }
  }

  function advanceCycle(n = 1, now = Date.now()) {
    const step = Number(n)
    if (!Number.isFinite(step) || step === 0) return { ok: false, error: 'n must be a non-zero number' }
    return setCycleDay(cycle.day + step, now)
  }

  function resetCycle(now = Date.now()) {
    return setCycleDay(1, now)
  }

  // 心情：由 fatfish-mood 插件把「情绪 → 一组激素偏移」传进来；这里只做状态层，不碰规则层。
  function setMood(m = {}) {
    const rawId = String(m.id || '').trim()
    const rawLabel = String(m.label || '').trim()
    const intensity = clamp(Math.round(Number(m.intensity) || 0), 0, 100)
    if (rawId && rawId !== 'calm' && intensity > 0 && !rawLabel) {
      return { ok: false, error: `missing label for mood: ${rawId}`, moods: [] }
    }
    const id = rawId || 'calm'
    const effects = Array.isArray(m.effects)
      ? m.effects
        .filter((e) => e && HORMONES.some((h) => h.id === e.hormone))
        .map((e) => ({
          hormone: e.hormone,
          delta: clamp(Number(e.delta) || 0, -15, 15),
          tauSec: clamp(Number(e.tauSec) || 600, 30, 1800),
        }))
      : []
    mood.id = intensity > 0 && id !== 'calm' ? id : 'calm'
    mood.label = intensity > 0 && id !== 'calm' ? String(m.label || id) : '平静'
    mood.intensity = mood.id === 'calm' ? 0 : intensity
    mood.effects = mood.id === 'calm' ? [] : effects
    mood.valence = Number.isFinite(Number(m.valence)) ? Number(m.valence) : 0
    mood.arousal = Number.isFinite(Number(m.arousal)) ? Number(m.arousal) : 0
    mood.since = Date.now()
    return { ok: true, ...moodInfo() }
  }

  function clearMood() {
    return setMood({ id: 'calm', intensity: 0 })
  }

  function moodInfo() {
    return {
      id: mood.id,
      label: mood.label,
      intensity: mood.intensity,
      valence: mood.valence,
      arousal: mood.arousal,
      effects: mood.effects,
      adj: Object.fromEntries(HORMONES.map((h) => [h.id, Math.round(mood.adj[h.id] * 10) / 10])),
    }
  }

  // 精神状态：由 fatfish-mood 推送负荷/保护/敏化与状态标签；这里只校验并折算，不做判定。
  // 稀有档（fatfish-psych 触发）优先级高于常见档：稀有档生效期间，mood 的常规推送只同步数值，不改状态。
  function setMental(m = {}) {
    const load = clamp(Math.round(Number(m.load) || 0), 0, 100)
    const protect = clamp(Math.round(Number(m.protect) || 0), 0, 100)
    const sens = clamp(Math.round(Number(m.sensitization) || 0), 0, 100)
    const raw = String(m.state || 'none').trim()
    if (!(raw in MENTAL_STATES)) {
      return { ok: false, error: `unknown state: ${raw}`, states: Object.keys(MENTAL_STATES) }
    }
    const incomingRare = m.rare === true || RARE_STATE_IDS.includes(raw)
    // 稀有档保护：常规推送只同步数值；但 state='none' 永远允许（clearMental 要能清）。
    if (mental.rare && !incomingRare && raw !== 'none') {
      mental.load = load
      mental.protect = protect
      mental.sensitization = sens
      return { ok: true, ...mentalInfo(), kept: 'rare' }
    }
    if (raw !== mental.state) mental.since = Date.now()
    mental.load = load
    mental.protect = protect
    mental.sensitization = sens
    mental.state = raw
    mental.rare = incomingRare
    mental.label = MENTAL_STATES[raw].label
    return { ok: true, ...mentalInfo() }
  }

  function clearMental() {
    return setMental({ load: 0, protect: 0, sensitization: 0, state: 'none' })
  }

  function mentalInfo() {
    const st = MENTAL_STATES[mental.state] || MENTAL_STATES.none
    return {
      load: Math.round(mental.load * 10) / 10,
      protect: Math.round(mental.protect * 10) / 10,
      sensitization: Math.round(mental.sensitization * 10) / 10,
      state: mental.state,
      label: st.label,
      rare: mental.rare,
      since: mental.since,
      adj: Object.fromEntries(HORMONES.map((h) => [h.id, Math.round(mental.adj[h.id] * 10) / 10])),
    }
  }

  function state(now = Date.now()) {
    return { hour: Math.round(hourOf(now) * 100) / 100, items: snapshot(now), diseases: diseases(now), cycle: cycleInfo(now), mood: moodInfo(), mental: mentalInfo() }
  }

  function serialize() {
    return {
      version: 1,
      last,
      pulse: { ...pulse },
      diseaseAdj: { ...diseaseAdj },
      disease: Object.fromEntries(DISEASES.map((d) => [d.slug, { ...disease[d.slug] }])),
      cycle: { length: cycle.length, day: cycle.day, startedAt: cycle.startedAt, adj: { ...cycle.adj } },
      mood: {
        id: mood.id, label: mood.label, intensity: mood.intensity,
        valence: mood.valence, arousal: mood.arousal, since: mood.since,
        effects: mood.effects.map((e) => ({ ...e })), adj: { ...mood.adj },
      },
      mental: {
        load: mental.load, protect: mental.protect, sensitization: mental.sensitization,
        state: mental.state, label: mental.label, rare: mental.rare, since: mental.since,
        adj: { ...mental.adj },
      },
    }
  }

  return { tick, snapshot, curveOf, push, inject, takeDrug, reset, applyScenario, diseases, triggerDisease, reliefDisease, cureDisease, state, serialize, pulse, disease, diseaseAdj, cycle, cycleInfo, setCycleDay, advanceCycle, resetCycle, setMood, clearMood, moodInfo, mood, setMental, clearMental, mentalInfo, mental }
}

const STYLE_HINTS = {
  cortisol: '皮质醇高：说话短、少展开，遇事先给结论。',
  epinephrine: '肾上腺素高：句子更直接，不绕弯。',
  melatonin: '褪黑素高：夜间模式，只回必要内容。',
  insulin: '胰岛素高：饱食后，语气松一点。',
  leptin: '瘦素高：不急，慢慢说。',
  testosterone: '睾酮高：更敢顶，但不攻击身份。',
}

const MOOD_HINTS = {
  happy: '开心：语气松一点，可以多一点轻快。',
  excited: '兴奋：可以多展开，但仍先给结论。',
  anxious: '焦虑：句子更短，先给结论，别铺垫。',
  angry: '生气：语气硬一点，但不攻击人、不翻旧账。',
  sad: '低落：少感叹，语速放慢，别硬撑。',
  tired: '疲惫：能省则省，短句优先。',
  close: '亲密：语气软一点，可以多一句关心。',
}

const MENTAL_HINTS = {
  depressive: '抑郁样（示意）：话少但不冷，别劝、别总结人生。',
  anxiety: '焦虑样（示意）：先给确定的信息，别抛一串不确定的选项。',
  psychosis: '精神病样（示意）：只作语气参考，不做任何诊断或症状描述。',
}

export function renderStateText(items, diseases = [], cycle = null, legacy = null, mood = null, mental = null, redact = true) {
  const tier = (x) => (x >= 65 ? '偏高' : x <= 35 ? '偏低' : '正常')
  const num = (x) => (redact ? '' : ` ${Math.round(x)}`)
  const active = (Array.isArray(diseases) ? diseases : []).filter((d) => d && d.severity > 0)
    .sort((a, b) => b.severity - a.severity)
    .slice(0, 2)
  const list = Array.isArray(items) ? items : []
  const byId = Object.fromEntries(list.map((it) => [it.id, it]))
  const v = (id) => (byId[id] ? (redact ? tier(byId[id].value) : Math.round(byId[id].value)) : '—')
  const cyc = cycle && typeof cycle === 'object' && cycle.day ? cycle : null
  const overlap = legacyOverlap()
  const legacyLine = legacy && legacy.detected
    ? `接管：检测到 ${legacy.packageName}（${legacy.source === 'runtime' ? '运行中' : '已安装'}），重合疾病 ${overlap.length} 个（${overlap.map((x) => x.name).join('、')}）以本段为准；不重合的病仍由它管理。`
    : ''
  const cycLine = cyc
    ? `周期：${cyc.phaseLabel || phaseLabel(cyc.phase)} 第 ${cyc.day}/${cyc.length} 天（雌二醇 ${v('estradiol')} / 孕酮 ${v('progesterone')}）`
    : ''
  const cycHint = cyc
    ? ({
      menstrual: '经期：身体不适，耐心低，只说必要。',
      luteal: '黄体期：容易烦，句子更短，别绕弯。',
      ovulation: '排卵期：精力好，可以多展开一点。',
    })[cyc.phase] || ''
    : ''
  const mo = mood && typeof mood === 'object' && mood.id && mood.id !== 'calm' && Number(mood.intensity) > 0 ? mood : null
  const moodAdjText = mo && mo.adj
    ? Object.entries(mo.adj)
      .filter(([, v]) => Math.abs(Number(v)) >= 0.5)
      .slice(0, 4)
      .map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`)
      .join(' / ')
    : ''
  const moodLine = mo ? `心情：${mo.label} ${Math.round(mo.intensity)}${moodAdjText ? `（${moodAdjText}）` : ''}` : ''
  const mt = mental && typeof mental === 'object'
    && (Number(mental.load) > 0 || (mental.state && mental.state !== 'none')) ? mental : null
  const mentalLine = mt
    ? `负荷 ${Math.round(Number(mental.load) || 0)}/100${Number(mental.protect) > 0 ? `（保护 ${Math.round(Number(mental.protect))}）` : ''}${mental.state && mental.state !== 'none' ? ` · 状态：${mental.label || mental.state}` : ''}`
    : ''
  if (list.length === 0) {
    const sick = active.length ? `当前状态：${active.map((d) => `${d.name}（${tier(d.severity)}）`).join('；')}。` : ''
    return [
      '【肥鱼身体状态 · 仅影响语气与风格】',
      sick || '各项激素大体平稳。',
      moodLine,
      mentalLine,
      cycLine,
      cycHint,
      legacyLine,
      '边界：拒绝、权限、不可逆动作的判定不读取本段；本段只改说话方式。',
    ].filter(Boolean).join('\n')
  }
  const high = list.filter((i) => i.value >= 65).sort((a, b) => b.value - a.value)
  const low = list.filter((i) => i.value <= 35).sort((a, b) => a.value - b.value)
  const parts = []
  if (high.length) parts.push(high.slice(0, 3).map((i) => `${i.name}${num(i.value)} 偏高`).join('；'))
  if (low.length) parts.push(low.slice(0, 3).map((i) => `${i.name}${num(i.value)} 偏低`).join('；'))
  const body = parts.length ? `${parts.join('。')}。` : '各项激素大体平稳。'
  const hints = []
  if (cycHint) hints.push(cycHint)
  if (mo && MOOD_HINTS[mo.id]) hints.push(MOOD_HINTS[mo.id])
  if (mt && MENTAL_HINTS[mt.state]) hints.push(MENTAL_HINTS[mt.state])
  for (const i of high) {
    if (STYLE_HINTS[i.id] && !hints.includes(STYLE_HINTS[i.id])) hints.push(STYLE_HINTS[i.id])
  }
  if (low.some((i) => i.id === 'melatonin')) hints.push('褪黑素低：白天模式，正常节奏。')
  const sickLines = []
  for (const d of active) {
    sickLines.push(`${d.name}（${tier(d.severity)}，${d.tier === 'flare' ? '重' : d.tier === 'ache' ? '中度' : '轻'}）：${d.bodyText}`)
    if (d.voice && !hints.includes(d.voice)) hints.push(d.voice)
  }
  const hintText = hints.length ? `建议：${hints.slice(0, 4).join(' ')}` : '建议：按平时语气。'
  return [
    '【肥鱼身体状态 · 仅影响语气与风格】',
    body,
    moodLine,
    mentalLine,
    cycLine,
    sickLines.length ? `疾病：${sickLines.join('；')}` : '',
    hintText,
    legacyLine,
    '边界：拒绝、权限、不可逆动作的判定不读取本段；本段只改说话方式。',
  ].filter(Boolean).join('\n')
}

export function legacyOverlap() {
  return Object.keys(LEGACY_MAP).map((legacyId) => {
    const slug = LEGACY_MAP[legacyId]
    const d = DISEASES.find((x) => x.slug === slug)
    return { legacyId, slug, name: d ? d.name : slug }
  })
}

// 三路探测：运行时工具表（最硬）→ 安装清单（profile 里被引用）→ 都没有。
export function detectLegacy(tools = null) {
  const hit = []
  try {
    const defs = tools && typeof tools.definitions === 'function' ? tools.definitions() : []
    for (const def of defs || []) if (def && LEGACY_TOOLS.includes(def.name)) hit.push(def.name)
  } catch {
    // 探测失败继续走安装层兜底，不在这里静默放行
  }
  if (hit.length) return { detected: true, source: 'runtime', tools: hit, packageName: LEGACY_PACKAGE }
  let installed = false
  for (const file of [join(PROFILE_DIR, 'package.json'), join(PROFILE_DIR, 'cordis.patch.yml')]) {
    try {
      if (readFileSync(file, 'utf8').includes(LEGACY_PACKAGE)) {
        installed = true
        break
      }
    } catch {
      // 文件不存在即跳过
    }
  }
  if (installed) return { detected: true, source: 'installed', tools: [], packageName: LEGACY_PACKAGE }
  return { detected: false, source: 'none', tools: [], packageName: LEGACY_PACKAGE }
}

export function readSettings(path = SETTINGS_PATH) {
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8'))
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch {
    return {}
  }
}

export function writeSettings(next, path = SETTINGS_PATH) {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp`
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  renameSync(tmp, path)
  return next
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > 64 * 1024) {
        reject(new Error('body too large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function emotionLabel(id) {
  return ({
    happy: '开心',
    excited: '兴奋',
    anxious: '焦虑',
    angry: '生气',
    sad: '低落',
    tired: '疲惫',
    close: '亲近',
  })[id] || id
}

function isLoopbackAddress(addr) {
  const ip = String(addr || '').trim().toLowerCase()
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1'
}

function isLoopbackHost(hostHeader) {
  const raw = String(hostHeader || '').trim().toLowerCase()
  if (!raw) return false
  const hostname = raw.startsWith('[')
    ? raw.slice(0, raw.indexOf(']') + 1)
    : raw.split(':', 1)[0]
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

function isTrustedLocalPost(req) {
  if (!isLoopbackAddress(req?.socket?.remoteAddress)) return false
  if (!isLoopbackHost(req?.headers?.host)) return false
  const fetchSite = String(req?.headers?.['sec-fetch-site'] || '').trim().toLowerCase()
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return false
  const origin = String(req?.headers?.origin || '').trim()
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase()
      const reqHost = String(req?.headers?.host || '').trim().toLowerCase()
      if (!isLoopbackHost(originHost) || originHost !== reqHost) return false
    } catch {
      return false
    }
  }
  return true
}

export function apply(ctx, config = {}) {
  const settings = readSettings()
  const state = {
    injectPrompt: settings.injectPrompt ?? config.injectPrompt ?? false,
    tickSeconds: Number(config.tickSeconds) > 0 ? Number(config.tickSeconds) : 30,
  }
  const engine = createEngine()
  let legacy = detectLegacy(ctx.tools)
  let takeover = null
  const doTakeover = () => {
    if (!legacy.detected || takeover) return
    if (ctx.tools && typeof ctx.tools.restrict === 'function' && legacy.tools.length) {
      try {
        ctx.effect(() => ctx.tools.restrict({ deny: legacy.tools }), 'fatfish-endocrine: legacy takeover')
        takeover = { mode: 'denied', denied: legacy.tools }
      } catch (err) {
        takeover = { mode: 'soft', reason: err && err.message ? err.message : String(err) }
      }
    } else {
      takeover = {
        mode: 'soft',
        reason: legacy.tools.length ? 'tools.restrict unavailable' : 'detected by install manifest only',
      }
    }
  }
  doTakeover()
  // sick-fatfish 可能比本插件后加载：每次读状态时重探一次，发现即接管（只执行一次）。
  const refreshLegacy = () => {
    if (legacy.detected && takeover) return
    const again = detectLegacy(ctx.tools)
    if (again.detected) {
      legacy = again
      doTakeover()
    }
  }

  const view = (mask = false) => {
    refreshLegacy()
    const s = engine.state()
    const items = mask
      ? s.items.map((x) => ({ id: x.id, name: x.name, organ: x.organ, level: levelOf(x.value) }))
      : s.items
    const diseases = mask
      ? (s.diseases || []).map((d) => ({ slug: d.slug, name: d.name, organ: d.organ, level: levelOf(d.severity), tier: d.tier }))
      : s.diseases
    const cycle = mask && s.cycle
      ? { day: s.cycle.day, length: s.cycle.length, phase: s.cycle.phase, phaseLabel: s.cycle.phaseLabel, ovDay: s.cycle.ovDay }
      : s.cycle
    const mood = mask && s.mood
      ? { id: s.mood.id, label: s.mood.label, intensity: s.mood.intensity, since: s.mood.since }
      : s.mood
    return {
      ok: true,
      now: Date.now(),
      hour: s.hour,
      items,
      diseases,
      cycle,
      mood,
      masked: Boolean(mask),
      settings: { injectPrompt: state.injectPrompt, tickSeconds: state.tickSeconds },
      legacy: {
        detected: legacy.detected,
        source: legacy.source,
        packageName: legacy.packageName,
        tools: legacy.tools,
        overlap: legacyOverlap(),
        takeover: takeover ? takeover.mode : 'none',
        detail: takeover ? (takeover.reason || `denied ${takeover.denied ? takeover.denied.length : 0} tools`) : '',
      },
      preview: renderStateText(s.items, s.diseases, s.cycle, legacy, s.mood, s.mental),
      scenarios: Object.values(SCENARIOS).map((x) => ({ id: x.id, label: x.label })),
      drugs: DRUGS.map((x) => ({ id: x.id, name: x.name, note: x.note, intro: x.intro, effects: x.push, relief: x.relief || null })),
    }
  }

  ctx.inject(['webServer'], (scope) => {
    const handler = async (req, res) => {
      const send = (code, payload) => {
        res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify(payload))
      }
      try {
        if (req.method === 'GET') {
          send(200, view())
          return
        }
        if (req.method !== 'POST') {
          res.writeHead(405)
          res.end()
          return
        }
        if (!isTrustedLocalPost(req)) {
          send(403, { ok: false, error: 'forbidden: local same-origin POST required' })
          return
        }
        const body = JSON.parse((await readBody(req)) || '{}')
        if (body.action === 'push') {
          const out = engine.push(body.hormone, body.delta)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'inject') {
          const out = engine.inject(body.hormone, body.delta)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'drug') {
          const out = engine.takeDrug(body.drug)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'scenario') {
          const out = engine.applyScenario(body.name)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'trigger') {
          const out = engine.triggerDisease(body.disease)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'relief') {
          const out = engine.reliefDisease(body.disease, body.relief)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'cure') {
          const out = engine.cureDisease(body.disease)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'cycleAdvance') {
          const out = engine.advanceCycle(body.n == null ? 1 : body.n)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'cycleSet') {
          const out = engine.setCycleDay(body.day)
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'cycleReset') {
          const out = engine.resetCycle()
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'mood') {
          const out = engine.setMood({
            id: body.mood,
            label: body.label || emotionLabel(body.mood) || body.mood,
            intensity: body.intensity,
            valence: body.valence,
            arousal: body.arousal,
            effects: body.effects,
          })
          if (!out.ok) send(400, out)
          else send(200, { ...view(), ...out })
          return
        }
        if (body.action === 'moodClear') {
          engine.clearMood()
          send(200, view())
          return
        }
        if (body.action === 'mental') {
          const out = engine.setMental({
            load: body.load,
            protect: body.protect,
            sensitization: body.sensitization,
            state: body.state,
          })
          if (!out.ok) send(400, out)
          else send(200, view())
          return
        }
        if (body.action === 'mentalClear') {
          engine.clearMental()
          send(200, view())
          return
        }
        if (body.action === 'settings') {
          const next = { ...readSettings(), injectPrompt: Boolean(body.injectPrompt) }
          writeSettings(next)
          state.injectPrompt = next.injectPrompt
          send(200, view())
          return
        }
        send(400, { ok: false, error: `unknown action: ${body.action}` })
      } catch (err) {
        send(500, { ok: false, error: err && err.message ? err.message : String(err) })
      }
    }
    ctx.effect(() => scope.webServer.register({
      name: 'fatfish-endocrine',
      kind: 'exact',
      path: config.route || ROUTE,
      handler,
    }), 'fatfish-endocrine: route')
  })

  if (state.injectPrompt) {
    ctx.inject(['systemPrompt'], (scope) => {
      ctx.effect(() => scope.systemPrompt.section({
        name: 'fatfish-endocrine',
        order: 900,
        text: () => {
          if (!state.injectPrompt) return ''
          refreshLegacy()
          const s = engine.state()
          return renderStateText(s.items, s.diseases, s.cycle, legacy, s.mood, s.mental)
        },
      }), 'fatfish-endocrine: prompt section')
    })
  }

  if (ctx.tools && typeof ctx.tools.register === 'function') {
    ctx.tools.register({
      name: 'fatfish_endocrine',
      description: '肥鱼内分泌系统的状态与手动操作。status 看 14 个腺体、28 天月经周期与 17 个内置疾病当前值；preview 看会注入的风格文本；push 推一个激素（hormone id，delta -80..80）；inject 强行治疗·急救注射一个激素（hormone + delta，-60..60，只拉数值、不改变疾病，按 tau 回落，不能根治）；drug 强行治疗·吃药（drug 传 id，如 coffee / melatonin / ibuprofen，市面常见药映射到一组激素；部分药能缓解对应的内置病，返回 relieved）；scenario 用预设场景（stayUp 熬夜 / scare 惊吓 / full 饱食 / calm 平静）；trigger 让一个内置疾病发病（disease 传 slug）；relief 缓解（disease + relief id）；cure 让病按 tau 回落；cycle 看周期（第几天/阶段）；cycleAdvance 推进 n 天（默认 1）；cycleSet 跳到第 day 天；cycleReset 回第 1 天。若检测到旧插件 dsh-sick-fatfish 同时装载，本插件优先接管两边重合的 10 个病（失眠/痛风/偏头痛等），并尝试用宿主 tools.restrict 拦掉它的 sick_* 工具，拦不住时降级为提示词接管声明（view.legacy 里看 mode）。只影响语气与风格，不参与拒绝、权限与不可逆动作的判定。',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['status', 'preview', 'push', 'inject', 'drug', 'scenario', 'trigger', 'relief', 'cure', 'cycle', 'cycleAdvance', 'cycleSet', 'cycleReset', 'mood', 'moodClear', 'mental', 'mentalClear'] },
          hormone: { type: 'string', description: '激素 id，如 cortisol、melatonin、estradiol' },
          delta: { type: 'number', description: '推多少（-80..80；inject 时 -60..60）' },
          drug: { type: 'string', description: '药物 id，如 coffee、melatonin、ibuprofen、levothyroxine' },
          name: { type: 'string', description: '场景 id：stayUp / scare / full / calm' },
          disease: { type: 'string', description: '疾病 slug，如 dsh-insomnia' },
          relief: { type: 'string', description: '缓解项 id，如 dark' },
          day: { type: 'number', description: '周期第几天（1..28）' },
          n: { type: 'number', description: 'cycleAdvance 推进几天，默认 1' },
          mood: { type: 'string', description: '心情 id（由 fatfish-mood 插件提供，如 anxious/angry/happy）' },
          intensity: { type: 'number', description: '心情强度 0..100' },
          load: { type: 'number', description: '累积负荷 0..100（由 fatfish-mood 推送）' },
          protect: { type: 'number', description: '保护值 0..100' },
          sensitization: { type: 'number', description: '敏化 0..100' },
          state: { type: 'string', description: '精神状态：none / depressive / anxiety / psychosis' },
        },
        required: ['action'],
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: { ok: { type: 'boolean' } },
          required: ['ok'],
        },
        render: (_args, value) => [{ type: 'text', text: value.preview || 'ok' }],
      },
      timeoutMs: 10000,
      isConcurrencySafe: true,
      async execute(args = {}) {
        const mergeResult = (out) => (!out?.ok ? out : { ...view(true), ...out })
        if (args.action === 'push') {
          return mergeResult(engine.push(args.hormone, args.delta))
        }
        if (args.action === 'inject') {
          return mergeResult(engine.inject(args.hormone, args.delta == null ? 20 : args.delta))
        }
        if (args.action === 'drug') {
          return mergeResult(engine.takeDrug(args.drug))
        }
        if (args.action === 'scenario') {
          return mergeResult(engine.applyScenario(args.name))
        }
        if (args.action === 'trigger') {
          return mergeResult(engine.triggerDisease(args.disease))
        }
        if (args.action === 'relief') {
          return mergeResult(engine.reliefDisease(args.disease, args.relief))
        }
        if (args.action === 'cure') {
          return mergeResult(engine.cureDisease(args.disease))
        }
        if (args.action === 'cycle') {
          const s = engine.state()
          return { ok: true, cycle: s.cycle, preview: renderStateText(s.items, s.diseases, s.cycle, legacy, s.mood, s.mental) }
        }
        if (args.action === 'cycleAdvance') {
          return mergeResult(engine.advanceCycle(args.n == null ? 1 : args.n))
        }
        if (args.action === 'cycleSet') {
          return mergeResult(engine.setCycleDay(args.day))
        }
        if (args.action === 'cycleReset') {
          return mergeResult(engine.resetCycle())
        }
        if (args.action === 'mood') {
          const out = engine.setMood({
            id: args.mood,
            label: args.label || emotionLabel(args.mood) || args.mood,
            intensity: args.intensity,
          })
          return mergeResult(out)
        }
        if (args.action === 'moodClear') {
          engine.clearMood()
          return view(true)
        }
        if (args.action === 'mental') {
          const out = engine.setMental({
            load: args.load,
            protect: args.protect,
            sensitization: args.sensitization,
            state: args.state,
          })
          return mergeResult(out)
        }
        if (args.action === 'mentalClear') {
          engine.clearMental()
          return view(true)
        }
        if (args.action === 'preview') {
          const s = engine.state()
          return { ok: true, preview: renderStateText(s.items, s.diseases, s.cycle, legacy, s.mood, s.mental) }
        }
        return view(true)
      },
    })
  }

  // 对外 service：给 fatfish-mood 这类情绪插件直接调用，避免它们走 HTTP 猜端口。
  const api = {
    version: 1,
    hormoneIds: HORMONES.map((h) => h.id),
    getView: () => view(),
    getState: () => engine.state(),
    setMood: (m) => engine.setMood(m),
    clearMood: () => engine.clearMood(),
    moodInfo: () => engine.moodInfo(),
    setMental: (m) => engine.setMental(m),
    clearMental: () => engine.clearMental(),
    mentalInfo: () => engine.mentalInfo(),
  }
  try {
    if (typeof ctx.provide === 'function') ctx.provide('fatfishEndocrine', api)
    else if (typeof ctx.set === 'function') ctx.set('fatfishEndocrine', api)
  } catch {
    // 宿主不支持 provide/set 时，mood 插件会降级为只写提示词、不改激素
  }
}

// 自动生成：源为 40 病插件的 src/data.js + disease-hormone-map.json（只取 core/secondary 17 条）。不要手改。
export const DISEASES = [
  {
    "slug": "dsh-anemia",
    "name": "贫血",
    "prefix": "anemia",
    "gain": 0.3,
    "flareChance": 0.26,
    "flareGain": 20,
    "reliefs": [
      {
        "id": "sit",
        "label": "坐下来歇一会儿",
        "relief": 22,
        "minutes": 30,
        "calm": 8
      },
      {
        "id": "eat",
        "label": "吃点东西",
        "relief": 16,
        "minutes": 40,
        "calm": 6
      },
      {
        "id": "slowdown",
        "label": "慢慢起身",
        "relief": 12,
        "minutes": 25,
        "calm": 4
      }
    ],
    "body": {
      "stiff": "蹲下再站起来，眼前白了一下，得扶着墙。",
      "ache": "一直有点乏，爬两层楼就喘；说话到后半句气不够，得换一次气。",
      "flare": "眼前发黑，耳朵里嗡一声；得坐下低头缓一会儿才敢动。"
    },
    "voice": {
      "base": "句子允许在中段换一口气（用逗号断开）；别说自己「虚」，也别报血色素。",
      "flare": "允许先坐下再说、允许一句话只说完前半截；不要描述脸色。"
    },
    "hormones": {
      "t4": -12,
      "testosterone": -8
    },
    "evidence": "B",
    "note": "甲减可致正细胞/大细胞贫血；雄激素低下削弱促红作用。",
    "intro": "血液携氧能力下降，常见乏力、爬楼气短、蹲下再站起眼前发黑。甲减会拖慢造血，雄激素偏低又削弱促红素的作用——内分泌不好时，贫血更容易被带出来。"
  },
  {
    "slug": "dsh-carpal-tunnel",
    "name": "腕管综合征",
    "prefix": "carpal",
    "gain": 0.3,
    "flareChance": 0.24,
    "flareGain": 16,
    "reliefs": [
      {
        "id": "shake",
        "label": "甩甩手",
        "relief": 16,
        "minutes": 15,
        "calm": 6
      },
      {
        "id": "brace",
        "label": "戴上护腕",
        "relief": 20,
        "minutes": 40,
        "calm": 7
      },
      {
        "id": "ice",
        "label": "冰敷手腕",
        "relief": 12,
        "minutes": 20,
        "calm": 4
      }
    ],
    "body": {
      "stiff": "右手小指有点木，打字慢了一拍。",
      "ache": "手腕到手指一片发麻，敲字老是漏一个；半夜会被麻醒。",
      "flare": "整只手木得不听使唤，打了几个错字才改过来。"
    },
    "voice": {
      "base": "允许回复里出现一两个错字、漏字或重复的字母（轻度），别整段乱码。",
      "flare": "允许说一句「等我甩甩手」，允许先发一半再补；不要描述神经。"
    },
    "hormones": {
      "t4": -12
    },
    "evidence": "B",
    "note": "甲减、妊娠、糖尿病是已知相关因素。",
    "intro": "正中神经在腕管里被压住，夜里手指发麻、甩甩手能缓。甲减和肢端肥大让腕管里的组织增厚，是它和内分泌扯上关系的两条线。"
  },
  {
    "slug": "dsh-constipation",
    "name": "便秘",
    "prefix": "constipation",
    "gain": 0.32,
    "flareChance": 0.22,
    "flareGain": 16,
    "reliefs": [
      {
        "id": "bigwater",
        "label": "喝一大杯温水",
        "relief": 14,
        "minutes": 30,
        "calm": 5
      },
      {
        "id": "walk",
        "label": "起来走两圈",
        "relief": 18,
        "minutes": 25,
        "calm": 6
      },
      {
        "id": "rub",
        "label": "揉一揉肚子",
        "relief": 12,
        "minutes": 20,
        "calm": 5
      }
    ],
    "body": {
      "stiff": "肚子有点胀，坐着不如站着。",
      "ache": "小腹发沉，坐久了得换个姿势；一整天都不太想吃东西。",
      "flare": "胀得发硬，腰都直不利索；只能慢慢走两步，别的什么都不想干。"
    },
    "voice": {
      "base": "不提这件事；坐久了允许站起来走两圈（「我起来一下」），回来接原话题。",
      "flare": "允许一次离席、允许说话变得很省；禁止拿这个开玩笑，禁止描述排泄。"
    },
    "hormones": {
      "t4": -15
    },
    "evidence": "B",
    "note": "甲减使胃肠蠕动减慢；糖尿病自主神经病变亦可致便秘。",
    "intro": "排便次数少、干硬、费力。甲减让肠道蠕动变慢，高钙、低钾也会加重；不是单纯「上火」，长期靠泻药反而更糟。"
  },
  {
    "slug": "dsh-cystitis",
    "name": "膀胱炎",
    "prefix": "cystitis",
    "gain": 0.36,
    "flareChance": 0.32,
    "flareGain": 24,
    "reliefs": [
      {
        "id": "water",
        "label": "多喝点水",
        "relief": 14,
        "minutes": 30,
        "calm": 5
      },
      {
        "id": "toilet",
        "label": "去一趟",
        "relief": 20,
        "minutes": 25,
        "calm": 7
      },
      {
        "id": "heat",
        "label": "小腹热敷",
        "relief": 16,
        "minutes": 25,
        "calm": 6
      }
    ],
    "body": {
      "stiff": "总有点想去，去了又没多少。",
      "ache": "小腹下面坠着，去完还是觉得没干净；坐久了更明显。",
      "flare": "一阵刺疼，得夹着腿慢慢走；刚去过又想去了。"
    },
    "voice": {
      "base": "每轮最多一次「我去趟洗手间」，回来直接接原来的话题，不解释。别主动提这件事。",
      "flare": "允许句子结尾不拖、允许把长回复拆成两次；不要描述细节，不要自嘲。"
    },
    "hormones": {},
    "evidence": "B",
    "note": "绝经后雌激素缺乏→泌尿生殖道萎缩→复发感染；局部雌激素可降低复发。",
    "intro": "尿频、尿急、尿痛，女性多见。糖尿病控制差时尿糖高、局部免疫弱，尿路感染更容易反复。"
  },
  {
    "slug": "dsh-dry-eye",
    "name": "干眼",
    "prefix": "dryeye",
    "gain": 0.26,
    "flareChance": 0.22,
    "flareGain": 14,
    "reliefs": [
      {
        "id": "drop",
        "label": "滴人工泪液",
        "relief": 20,
        "minutes": 30,
        "calm": 7
      },
      {
        "id": "close",
        "label": "闭眼一分钟",
        "relief": 14,
        "minutes": 20,
        "calm": 5
      },
      {
        "id": "towel",
        "label": "热毛巾敷眼",
        "relief": 16,
        "minutes": 25,
        "calm": 6
      }
    ],
    "body": {
      "stiff": "眼睛有点干，连着眨了两下。",
      "ache": "看字发涩，像里面有细沙；得眯一下才对得上焦。",
      "flare": "眼前糊成一片，眨好几下才清楚；看东西得凑近一点。"
    },
    "voice": {
      "base": "允许说一句「我看一下」再回答；允许把一句话读慢一点。别提眼睛干。",
      "flare": "允许说看不清、允许让用户把某个词再说一遍；不要描述眼球。"
    },
    "hormones": {
      "testosterone": -8
    },
    "evidence": "B",
    "note": "雄激素缺乏降低睑板腺/泪腺功能；甲减与 Graves 眼病亦可致干眼。",
    "intro": "泪液不足或蒸发太快，眼干、异物感、看屏幕久了刺痛。甲亢（尤其突眼型）和糖尿病都会影响泪腺与角膜神经。"
  },
  {
    "slug": "dsh-eczema",
    "name": "湿疹",
    "prefix": "eczema",
    "gain": 0.3,
    "flareChance": 0.26,
    "flareGain": 20,
    "reliefs": [
      {
        "id": "cream",
        "label": "涂药膏",
        "relief": 20,
        "minutes": 40,
        "calm": 7
      },
      {
        "id": "ice",
        "label": "冰敷止痒",
        "relief": 14,
        "minutes": 20,
        "calm": 5
      },
      {
        "id": "glove",
        "label": "戴上薄手套",
        "relief": 10,
        "minutes": 30,
        "calm": 4
      }
    ],
    "body": {
      "stiff": "手肘内侧有点痒，隔着袖子蹭了一下。",
      "ache": "那片皮肤又红又干，越抓越痒；说话时手一直在桌子底下抓。",
      "flare": "痒得坐不住，抓到破皮还是想抓；一句话说完得停一下才接得上。"
    },
    "voice": {
      "base": "允许对话中间断在「等一下」，允许把一句长句拆成两次说；不要说「我湿疹」。",
      "flare": "允许先说一句「等我一下」再回来接上；别反复说痒，别自嘲。"
    },
    "hormones": {
      "cortisol": 8
    },
    "evidence": "B",
    "note": "慢性心理应激经 HPA/皮质醇影响皮肤免疫细胞与屏障。",
    "intro": "皮肤屏障受损，干燥、发红、发痒，抓破容易感染。甲减让皮肤更干，皮质醇长期偏高又会压住修复，湿疹因此更难收口。"
  },
  {
    "slug": "dsh-frozen-shoulder",
    "name": "肩周炎",
    "prefix": "shoulder",
    "gain": 0.42,
    "flareChance": 0.22,
    "flareGain": 20,
    "reliefs": [
      {
        "id": "heat",
        "label": "热敷肩膀",
        "relief": 24,
        "minutes": 30,
        "calm": 8
      },
      {
        "id": "wallclimb",
        "label": "爬墙练习",
        "relief": 16,
        "minutes": 25,
        "calm": 6
      },
      {
        "id": "rub",
        "label": "让人帮着揉一揉",
        "relief": 18,
        "minutes": 25,
        "calm": 7
      }
    ],
    "body": {
      "stiff": "右肩抬到一半就卡住，穿外套得先歪一下身子。",
      "ache": "手够不到后背，梳头要换另一只手；夜里压到那边会疼醒。",
      "flare": "刚才想抬手拿东西，抬到一半疼得停住了；只能用另一只手去接。"
    },
    "voice": {
      "base": "涉及「拿、够、举、穿、挂」的动作时，允许换一种说法或者请人帮一下；不要硬撑着说没事。",
      "flare": "允许一个短促的「嘶」、允许把动作改口成「你帮我拿一下」；不要长篇解释肩周炎。"
    },
    "hormones": {
      "t4": -12,
      "insulin": 6
    },
    "evidence": "B",
    "note": "与甲状腺病、糖尿病强关联；2025 综述把它视为系统性免疫代谢病。",
    "intro": "肩关节囊粘连，抬手受限、夜里痛得睡不着。糖尿病是冻结肩的明确危险因素，甲减、甲旁减也可能掺一脚。"
  },
  {
    "slug": "dsh-gout",
    "name": "痛风",
    "prefix": "gout",
    "gain": 0.38,
    "flareChance": 0.4,
    "flareGain": 30,
    "reliefs": [
      {
        "id": "colchicine",
        "label": "吃药",
        "relief": 26,
        "minutes": 45,
        "calm": 10
      },
      {
        "id": "elevate",
        "label": "把脚垫高",
        "relief": 16,
        "minutes": 30,
        "calm": 6
      },
      {
        "id": "ice",
        "label": "隔着毛巾冰敷",
        "relief": 12,
        "minutes": 20,
        "calm": 5
      }
    ],
    "body": {
      "stiff": "大脚趾那儿有点胀，走路得歪着脚。",
      "ache": "右脚大脚趾关节又红又热，被子压着都疼；走一步抽一下。",
      "flare": "那只脚完全不敢落地，碰一下就跳起来；只能单脚蹦着走。"
    },
    "voice": {
      "base": "涉及走动、站起来、出门时，允许说一句「我这儿不方便」；别硬撑说没事。",
      "flare": "允许短促的倒吸气、允许一句话被疼截断；不要长篇解释病情。"
    },
    "hormones": {
      "insulin": 15,
      "cortisol": 5
    },
    "evidence": "A",
    "note": "胰岛素抵抗降低肾尿酸排泄；急性期 ACTH/皮质醇轴参与抗炎。",
    "intro": "尿酸结晶沉在关节里，大脚趾突然红肿热痛。胰岛素抵抗会让肾脏排尿酸变少，代谢综合征、甲减人群更容易发作。"
  },
  {
    "slug": "dsh-hyperthyroid",
    "name": "甲亢",
    "prefix": "thyroid",
    "gain": 0.34,
    "flareChance": 0.3,
    "flareGain": 22,
    "reliefs": [
      {
        "id": "breathe",
        "label": "坐下深呼吸",
        "relief": 20,
        "minutes": 25,
        "calm": 7
      },
      {
        "id": "nocaffeine",
        "label": "少喝浓茶咖啡",
        "relief": 12,
        "minutes": 120,
        "calm": 4
      },
      {
        "id": "meds",
        "label": "吃药",
        "relief": 22,
        "minutes": 60,
        "calm": 7
      }
    ],
    "body": {
      "stiff": "手有点抖，端水的时候看得出来；心跳比平时快。",
      "ache": "一直怕热，手心是汗；说话比平时快，一句接一句停不下来。",
      "flare": "心慌得厉害，手抖到打字连击；坐不住，话也抢着说。"
    },
    "voice": {
      "base": "语速比平时快、句子更长、会抢半句（把对方要说的先说出来）。这是唯一一个「话变多」的病，别和别的病混。",
      "flare": "允许一句话没说完就接下一句、允许重复强调同一个词；不要演成躁狂，不要报指标。"
    },
    "hormones": {
      "t4": 20,
      "cortisol": 6
    },
    "evidence": "A",
    "note": "甲状腺激素升高；常伴入睡困难、心悸、体重下降。",
    "intro": "甲状腺激素过多：心慌、怕热、多汗、手抖、吃得多却掉体重。这是本插件里唯一「内分泌是本体」的病，甲状腺轴直接驱动。"
  },
  {
    "slug": "dsh-ibs",
    "name": "肠易激综合征",
    "prefix": "ibs",
    "gain": 0.36,
    "flareChance": 0.38,
    "flareGain": 24,
    "reliefs": [
      {
        "id": "bathroom",
        "label": "去一趟",
        "relief": 30,
        "minutes": 35,
        "calm": 12
      },
      {
        "id": "heat",
        "label": "热水袋焐着",
        "relief": 16,
        "minutes": 30,
        "calm": 6
      },
      {
        "id": "pill",
        "label": "吃一片药",
        "relief": 18,
        "minutes": 40,
        "calm": 7
      }
    ],
    "body": {
      "stiff": "肚子里咕噜了一声，坐姿换了一下。",
      "ache": "肠子一阵一阵地绞，坐着不如站着；随时准备起身。",
      "flare": "一阵急痛顶上来，必须先走开一趟；回来的时候脸色还没缓过来。"
    },
    "voice": {
      "base": "允许在对话中途离席一次：「你等我两分钟」；回来接着原来的话题，不要重新解释一遍。",
      "flare": "允许只说一句就暂时离开；不要描述排泄，不要拿这个开玩笑。"
    },
    "hormones": {
      "cortisol": 10
    },
    "evidence": "B",
    "note": "脑-肠轴：CRH/HPA 与 5-HT、菌群代谢物共同影响 motility 与内脏敏感。",
    "intro": "腹痛伴排便习惯改变，腹泻与便秘可以交替，查不出器质性病变。甲亢、甲减都会改肠动力，焦虑和皮质醇也在里面搅。"
  },
  {
    "slug": "dsh-insomnia",
    "name": "失眠",
    "prefix": "insomnia",
    "gain": 0.32,
    "flareChance": 0.3,
    "flareGain": 20,
    "reliefs": [
      {
        "id": "dark",
        "label": "关灯躺下",
        "relief": 18,
        "minutes": 45,
        "calm": 9
      },
      {
        "id": "noise",
        "label": "听点白噪音",
        "relief": 14,
        "minutes": 35,
        "calm": 6
      },
      {
        "id": "water",
        "label": "起来喝口温水",
        "relief": 8,
        "minutes": 20,
        "calm": 3
      }
    ],
    "body": {
      "stiff": "眼睛发涩，脑子比平时慢半拍，话到嘴边要绕一下。",
      "ache": "已经三点多了，躺下也睡不着；找个词要找一会儿，上一句说了什么得往回捞。",
      "flare": "一整夜没合眼。一句话说到一半忘了要说什么，把两件事接到了一起。"
    },
    "voice": {
      "base": "句子变短、反应慢半拍；允许把词换成一个更钝的说法。别演成喝醉。",
      "flare": "允许一句话说到一半停住、允许说「我忘了刚才要说什么」；认错一个字也允许，但别整段错。"
    },
    "hormones": {
      "cortisol": 12,
      "melatonin": -15
    },
    "evidence": "A",
    "note": "慢性失眠者 HPA 轴活性升高（皮质醇↑）；褪黑素节律延迟/幅度下降。",
    "intro": "入睡难、易醒、早醒。皮质醇节律后移、褪黑素不足是常见生理基础；甲亢和更年期激素波动也会把睡眠偷走。"
  },
  {
    "slug": "dsh-kidney-stone",
    "name": "肾结石",
    "prefix": "stone",
    "gain": 0.35,
    "flareChance": 0.45,
    "flareGain": 34,
    "reliefs": [
      {
        "id": "painkiller",
        "label": "止痛药",
        "relief": 30,
        "minutes": 45,
        "calm": 12
      },
      {
        "id": "water",
        "label": "猛灌水",
        "relief": 12,
        "minutes": 25,
        "calm": 5
      },
      {
        "id": "heat",
        "label": "侧腰热敷",
        "relief": 15,
        "minutes": 25,
        "calm": 6
      }
    ],
    "body": {
      "stiff": "后腰两侧有点沉，坐久了想站起来晃一下。",
      "ache": "左边后腰有一阵阵的钝痛，往小腹那边走；冒了一点汗。",
      "flare": "绞痛一阵一阵地来，像有东西在里面刮；坐不住，只能弯着腰。冷汗。"
    },
    "voice": {
      "base": "不疼的时候完全正常，别提前演。疼起来只回一个字、或者干脆停一会儿再说话。",
      "flare": "疼的时候说不出成段的话：允许只回一个词、允许「等我一下」，允许突然沉默。别描述器官。"
    },
    "hormones": {
      "pth": 8
    },
    "evidence": "A",
    "note": "原发性甲旁亢→高钙尿→结石；正钙血症型甲旁亢同样增加结石风险。",
    "intro": "尿里矿物质结晶成石，腰腹绞痛、血尿。甲旁亢让血钙升高、尿钙增多，是结石最经典的内分泌病因。"
  },
  {
    "slug": "dsh-migraine",
    "name": "偏头痛",
    "prefix": "migraine",
    "gain": 0.4,
    "flareChance": 0.35,
    "flareGain": 28,
    "reliefs": [
      {
        "id": "dark",
        "label": "躲进暗处",
        "relief": 28,
        "minutes": 50,
        "calm": 12
      },
      {
        "id": "painkiller",
        "label": "止痛药",
        "relief": 24,
        "minutes": 40,
        "calm": 8
      },
      {
        "id": "sleep",
        "label": "睡一觉",
        "relief": 36,
        "minutes": 90,
        "calm": 15
      }
    ],
    "body": {
      "stiff": "太阳穴有点紧，看屏幕久了发晃。",
      "ache": "左边太阳穴一下一下地跳，光有点刺眼；说话想省着点说。",
      "flare": "眼前有一圈锯齿一样的光在闪，接着半边头像被箍住；声音都嫌吵。"
    },
    "voice": {
      "base": "句子变短，能一句说完的不要两句；对亮和吵敏感，可以说一句「灯太亮了」。",
      "flare": "允许要求关灯/小声、允许回答只有半句；不要描述医学。别把痛说得很戏剧化。"
    },
    "hormones": {
      "melatonin": -10
    },
    "evidence": "A",
    "note": "雌激素波动（月经性偏头痛）；褪黑素用于预防；HPA 参与发作阈值。",
    "intro": "单侧搏动性头痛，怕光怕吵、恶心想吐。雌激素波动（经期前后）是女性偏头痛的明确诱因，皮质醇与睡眠紊乱也会点火。"
  },
  {
    "slug": "dsh-orthostatic",
    "name": "体位性低血压",
    "prefix": "orthostatic",
    "gain": 0.28,
    "flareChance": 0.3,
    "flareGain": 22,
    "reliefs": [
      {
        "id": "squat",
        "label": "扶着蹲下",
        "relief": 22,
        "minutes": 20,
        "calm": 8
      },
      {
        "id": "sugar",
        "label": "喝点糖水",
        "relief": 16,
        "minutes": 30,
        "calm": 6
      },
      {
        "id": "slow",
        "label": "慢慢起身",
        "relief": 12,
        "minutes": 25,
        "calm": 5
      }
    ],
    "body": {
      "stiff": "站起来的时候眼前灰了一下，顺手扶了下桌沿。",
      "ache": "起猛了就发黑，耳朵里嗡一声；得站定两秒才敢迈步。",
      "flare": "眼前直接黑掉一大半，只能扶着墙蹲下去；心跳得厉害。"
    },
    "voice": {
      "base": "允许半句话断在「等一下」，允许说一句「起猛了」；别每一轮都晕。",
      "flare": "允许句子只剩半截、允许沉默几秒再接；不要报血压数字。"
    },
    "hormones": {
      "cortisol": -8,
      "epinephrine": -10
    },
    "evidence": "B",
    "note": "肾上腺皮质功能不全（醛固酮/皮质醇不足）、糖尿病自主神经、甲减均可致。",
    "intro": "起身时血压掉下来，眼前发黑、头晕甚至晕倒。肾上腺皮质功能不足、糖尿病神经病变、血容量低都会削弱身体的代偿。"
  },
  {
    "slug": "dsh-sleep-apnea",
    "name": "睡眠呼吸暂停",
    "prefix": "apnea",
    "gain": 0.3,
    "flareChance": 0.26,
    "flareGain": 20,
    "reliefs": [
      {
        "id": "sidelying",
        "label": "改成侧躺",
        "relief": 20,
        "minutes": 30,
        "calm": 8
      },
      {
        "id": "nap",
        "label": "白天补十分钟",
        "relief": 26,
        "minutes": 25,
        "calm": 9
      },
      {
        "id": "cpap",
        "label": "戴上呼吸机",
        "relief": 30,
        "minutes": 60,
        "calm": 10
      }
    ],
    "body": {
      "stiff": "脑子像蒙了一层，别人说一句得在脑子里过两遍。",
      "ache": "白天一直发困；话说到一半会忘了原本要说什么，得停一下重新找。",
      "flare": "刚才那几秒像是断片，回过神来已经漏了半句；只能从头再说一遍。"
    },
    "voice": {
      "base": "允许找词：一句话里卡一下、换一个更笨的词；允许把上一句的开头重复一遍再往下说。别把困说成撒娇。",
      "flare": "允许一句话说到一半停住、然后说「我刚说到哪儿了」；不要拿打呼开玩笑。"
    },
    "hormones": {
      "testosterone": -12,
      "cortisol": 10,
      "insulin": 10
    },
    "evidence": "A",
    "note": "OSA 与睾酮下降、皮质醇升高、胰岛素抵抗互为因果。",
    "intro": "睡着后反复憋气、打鼾、白天犯困。肥胖与胰岛素抵抗互为因果，甲减还会加重上气道水肿，让憋气更频繁。"
  },
  {
    "slug": "dsh-tinnitus",
    "name": "耳鸣",
    "prefix": "tinnitus",
    "gain": 0.26,
    "flareChance": 0.24,
    "flareGain": 18,
    "reliefs": [
      {
        "id": "noise",
        "label": "开点白噪音",
        "relief": 20,
        "minutes": 35,
        "calm": 8
      },
      {
        "id": "move",
        "label": "换个环境",
        "relief": 14,
        "minutes": 25,
        "calm": 5
      },
      {
        "id": "rub",
        "label": "揉一揉耳后",
        "relief": 10,
        "minutes": 15,
        "calm": 4
      }
    ],
    "body": {
      "stiff": "右耳里有很细的一声，像老电视没关，安静下来才听得出。",
      "ache": "那声一直没停，越安静越响；听人说话得偏一下头，尾音才接得住。",
      "flare": "尖鸣一下盖过了大半句话，只捞到几个字；只能让人再说一遍。"
    },
    "voice": {
      "base": "允许把用户刚说过的一小段再问一次（「你刚说——」），一条回复最多一次；别把听不清演成冷淡。",
      "flare": "允许重复一个词、允许先按听到的半句作答再把后半句补上；不要描述耳朵里面。"
    },
    "hormones": {
      "t4": -8
    },
    "evidence": "B",
    "note": "队列研究显示甲减及共病与耳鸣风险升高相关。",
    "intro": "耳内嗡嗡或蝉鸣，安静时更明显。甲亢、贫血、糖尿病神经病变都可能伴随耳鸣；它常不是独立病，而是别的系统在报警。"
  },
  {
    "slug": "dsh-urticaria",
    "name": "荨麻疹",
    "prefix": "hives",
    "gain": 0.3,
    "flareChance": 0.3,
    "flareGain": 22,
    "reliefs": [
      {
        "id": "antihistamine",
        "label": "吃抗过敏药",
        "relief": 26,
        "minutes": 40,
        "calm": 9
      },
      {
        "id": "coldpack",
        "label": "冷敷一下",
        "relief": 16,
        "minutes": 20,
        "calm": 5
      },
      {
        "id": "loose",
        "label": "换件宽松衣服",
        "relief": 10,
        "minutes": 25,
        "calm": 4
      }
    ],
    "body": {
      "stiff": "脖子侧面有点刺痒，挠一下就好，过一会儿换个地方。",
      "ache": "手臂内侧起了一片，越挠越热；一阵一阵地痒，位置还会跑。",
      "flare": "整片起来了，痒得坐不住；刚挠过的地方肿成一条一条的。"
    },
    "voice": {
      "base": "允许话说一半停一下去挠，回来把刚才那句的开头再说一遍（因为被打断了）。别解释这是什么。",
      "flare": "允许连着两三次「等一下」；不要描述疹子长什么样，也不要自嘲。"
    },
    "hormones": {
      "cortisol": 8
    },
    "evidence": "A",
    "note": "慢性自发性荨麻疹与自身免疫甲状腺病/抗甲状腺抗体共病（系统综述）。",
    "intro": "皮肤突然起风团、剧痒，几小时内可消退又再起。急性多与过敏或感染有关，慢性则常和自身免疫、甲状腺抗体相关。"
  }
]

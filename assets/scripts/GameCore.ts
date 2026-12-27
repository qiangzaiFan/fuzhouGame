// 《符符大作战》核心玩法模拟层 v2（纯 TypeScript，不依赖 Cocos / wx 运行时）
// 数值与规则见《符符大作战_游戏策划案_V2.0.md》第 2–5 章与附录 B。

export const DESIGN_W = 400;
export const DESIGN_H = 712;
/** 1P = 100 伤害。 */
export const P = 100;

export const FIELD = {
  left: 18,
  right: 382,
  spawnY: 628,
  boundaryY: 170,
  meleeStopY: 190,
  playerX: 200,
  playerY: 100,
};

export const MAX_LAYER = 5;
export const BOUNDARY_BASE_HP = 1000;
export const PAPER_INTERVAL = 0.5;
export const PAPER_DAMAGE = 20;
export const WAVE_COUNT = 6;
export const ELITE_WAVE = 3;
export const BOSS_WAVE = 6;
/** 6 波关（第 1–10 关、每日符潮）：第 1–5 波符珠预算与 9 次升级阈值（累计）。 */
export const ORB_BUDGETS_6W: readonly number[] = [6, 8, 10, 12, 14];
export const ORB_THRESHOLDS_6W: readonly number[] = [3, 7, 11, 16, 21, 27, 33, 40, 47];
/** 8 波关（第 11–30 关）：第 1–7 波符珠预算与 10 次升级阈值（累计）。 */
export const ORB_BUDGETS_8W: readonly number[] = [5, 7, 9, 11, 13, 15, 17];
export const ORB_THRESHOLDS_8W: readonly number[] = [3, 7, 12, 18, 24, 31, 39, 48, 58, 70];
/** 3 波材料副本。 */
export const DUNGEON_BUDGETS: readonly number[] = [6, 8, 10];
export const DUNGEON_THRESHOLDS: readonly number[] = [3, 7, 12];

export const BASE_CRIT = 0.05;
export const CRIT_DAMAGE = 1.5;
export const MIN_INTERVAL_RATIO = 0.55;
export const MAX_DMG_REDUCTION = 0.25;
export const MAX_VULN = 0.25;
export const FOCUS_DURATION = 5;
export const FOCUS_VULN_PCT = 10;
export const DINGFU_VULN_PCT = 15;
export const DINGFU_VULN_TIME = 3;
export const DINGFU_EXTEND = 1;
export const BOSS_DINGFU_CD = 10;

export const ULT_COST = 100;
export const ULT_RADIUS = 0.24 * DESIGN_W;
export const ULT_DAMAGE = 250;

export const LEVEL_COUNT = 30;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// 内容定义
// ---------------------------------------------------------------------------

export interface BodyDef {
  id: string;
  name: string;
  route: 'shoot' | 'summon';
  role: string;
  baseInterval: number;
  evolvedName: string;
  partnerId: string | null;
  synthFormId: string | null;
  powerName: string;
  powerDesc: string;
  skillName: string;
  skillDesc: string;
  coreName: string;
  coreDesc: string;
}

export const BODY_DEFS: Record<string, BodyDef> = {
  shoot_01: {
    id: 'shoot_01',
    name: '散羽符箭',
    route: 'shoot',
    role: '飞引主修',
    baseInterval: 1.0,
    evolvedName: '裂空千羽符',
    partnerId: 'shoot_05',
    synthFormId: 'synth_feather',
    powerName: '威能·散羽',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·符矢穿透',
    skillDesc: '每层：符箭额外穿透 1 个目标',
    coreName: '核心·裂空千羽',
    coreDesc: '1层分羽+1；2层分羽伤害+25%；3层蜕变为【裂空千羽符】（六向散羽，每枚20%P）；4层六向散羽伤害+15%；5层符羽回返一次（回程60%）',
  },
  shoot_02: {
    id: 'shoot_02',
    name: '凝霜符',
    route: 'shoot',
    role: '飞引主修',
    baseInterval: 0.9,
    evolvedName: '霜界碎封符',
    partnerId: 'shoot_05',
    synthFormId: 'synth_frost',
    powerName: '威能·凝霜',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·寒息续时',
    skillDesc: '每层：寒息保留时间 +0.5 秒',
    coreName: '核心·霜界碎封',
    coreDesc: '1层冻结结束碎裂35%P；2层碎裂45%P；3层蜕变为【霜界碎封符】（冻结结束或目标死亡时碎裂60%P并向附近传1层寒息）；4层碎裂70%P；5层碎裂范围0.16W、传寒息上限4目标',
  },
  shoot_03: {
    id: 'shoot_03',
    name: '焚炎符',
    route: 'shoot',
    role: '飞引主修',
    baseInterval: 1.2,
    evolvedName: '赤契燎原符',
    partnerId: 'shoot_05',
    synthFormId: 'synth_fire',
    powerName: '威能·焚炎',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·引焰提速',
    skillDesc: '每层：施放间隔 -8%',
    coreName: '核心·赤契燎原',
    coreDesc: '1层击杀燃烧目标向邻近1敌传燃；2层燃烧每秒+15%；3层蜕变为【赤契燎原符】（每第3次施放额外引燃主目标40%P并传燃2敌）；4层引燃追加+15%P；5层引燃命中已燃烧目标再追加30%P（同次施放最多1次）',
  },
  shoot_04: {
    id: 'shoot_04',
    name: '奔雷符',
    route: 'shoot',
    role: '飞引主修',
    baseInterval: 1.3,
    evolvedName: '惊雷复诏符',
    partnerId: 'shoot_05',
    synthFormId: 'synth_thunder',
    powerName: '威能·奔雷',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·奔雷提速',
    skillDesc: '每层：施放间隔 -8%',
    coreName: '核心·惊雷复诏',
    coreDesc: '1层连锁目标+1；2层初始目标伤害+10%；3层蜕变为【惊雷复诏符】（每第3次施放强化雷链，可回击初始目标一次40%P，整链最多6次命中）；4层强化雷链伤害+15%；5层整链最多7次命中',
  },
  shoot_05: {
    id: 'shoot_05',
    name: '贯星符矢',
    route: 'shoot',
    role: '飞引搭档',
    baseInterval: 3.0,
    evolvedName: '星河破界符',
    partnerId: null,
    synthFormId: null,
    powerName: '威能·贯星',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·星束拓宽',
    skillDesc: '每层：星束覆盖范围 +10%',
    coreName: '核心·星河破界',
    coreDesc: '1层终点爆发50%P；2层60%P；3层蜕变为【星河破界符】（留下3秒星痕，每秒20%P，消散收束40%P）；4层星痕每秒+5%P；5层星痕上限3条、收束50%P',
  },
  summon_01: {
    id: 'summon_01',
    name: '镇符台',
    route: 'summon',
    role: '召灵主修',
    baseInterval: 1.0,
    evolvedName: '双阙镇妖台',
    partnerId: 'summon_03',
    synthFormId: 'synth_array',
    powerName: '威能·镇符',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·聚契速射',
    skillDesc: '每层：施放间隔 -8%',
    coreName: '核心·双阙镇妖',
    coreDesc: '1层每5次攻击追加重符25%P；2层重符35%P；3层蜕变为【双阙镇妖台】（副台60%伤害，重符间隔4次）；4层副台伤害70%；5层重符追加45%P',
  },
  summon_02: {
    id: 'summon_02',
    name: '符灵卫',
    route: 'summon',
    role: '召灵主修',
    baseInterval: 1.2,
    evolvedName: '巡界御符卫',
    partnerId: 'summon_03',
    synthFormId: 'synth_guard',
    powerName: '威能·符灵',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·巡界拓域',
    skillDesc: '每层：攻击范围 +10%',
    coreName: '核心·巡界御符',
    coreDesc: '1层普攻附小幅击退；2层普攻伤害+10%；3层蜕变为【巡界御符卫】（每3秒冲锋高威胁目标55%P并击退，不重置普攻间隔）；4层冲锋伤害+15%；5层冲锋可穿过第二个目标并同样命中一次',
  },
  summon_03: {
    id: 'summon_03',
    name: '封灵法阵',
    route: 'summon',
    role: '召灵搭档',
    baseInterval: 0.5,
    evolvedName: '三叠封灵阵',
    partnerId: null,
    synthFormId: null,
    powerName: '威能·封灵',
    powerDesc: '本技能伤害每层 +12%',
    skillName: '机巧·灵阵拓域',
    skillDesc: '每层：法阵范围 +8%',
    coreName: '核心·三叠封灵',
    coreDesc: '1层每3次持续命中追加20%P；2层追加25%P；3层蜕变为【三叠封灵阵】（三印爆发60%P，单敌2秒最多一次）；4层三印爆发70%P；5层敌人死亡向附近1敌传1印',
  },
};

/** 六主修（开局免费选 1）。 */
export const MAIN_IDS: readonly string[] = ['shoot_01', 'shoot_02', 'shoot_03', 'shoot_04', 'summon_01', 'summon_02'];
/** 新手第 1 关只开放这两个主修。 */
export const TUTORIAL_MAINS: readonly string[] = ['shoot_01', 'summon_01'];
/** 8 本体（6 主修 + 2 搭档）。 */
export const ALL_BODY_IDS: readonly string[] = ['shoot_01', 'shoot_02', 'shoot_03', 'shoot_04', 'shoot_05', 'summon_01', 'summon_02', 'summon_03'];

export interface SynthFormDef {
  id: string;
  mainId: string;
  partnerId: string;
  name: string;
  formula: string;
  desc: string;
}

export const SYNTH_FORMS: Record<string, SynthFormDef> = {
  synth_feather: {
    id: 'synth_feather',
    mainId: 'shoot_01',
    partnerId: 'shoot_05',
    name: '羽星归路符',
    formula: '裂空千羽符 + 贯星符矢',
    desc: '继承裂空千羽与星河破界；贯星贯穿至少 3 个目标后，从终点回发 3 枚符羽（每羽 15%P，每次施放最多 1 次）',
  },
  synth_frost: {
    id: 'synth_frost',
    mainId: 'shoot_02',
    partnerId: 'shoot_05',
    name: '寒星贯天符',
    formula: '霜界碎封符 + 贯星符矢',
    desc: '继承霜界碎封与星河破界；贯星命中冻结目标时触发一次寒霜碎裂 40%P（每次施放最多 2 次）',
  },
  synth_fire: {
    id: 'synth_fire',
    mainId: 'shoot_03',
    partnerId: 'shoot_05',
    name: '星火燎天符',
    formula: '赤契燎原符 + 贯星符矢',
    desc: '继承赤契燎原与星河破界；贯星命中燃烧目标时追加 40%P 定额伤害（每次施放最多 3 个目标，同目标 2 秒内最多 1 次）',
  },
  synth_thunder: {
    id: 'synth_thunder',
    mainId: 'shoot_04',
    partnerId: 'shoot_05',
    name: '惊雷引星符',
    formula: '惊雷复诏符 + 贯星符矢',
    desc: '继承惊雷复诏与星河破界；贯星标记最先命中的精英或 Boss，下一次强化雷链优先攻击该目标并追加 40%P 定额伤害',
  },
  synth_array: {
    id: 'synth_array',
    mainId: 'summon_01',
    partnerId: 'summon_03',
    name: '阵台同契符',
    formula: '双阙镇妖台 + 封灵法阵',
    desc: '继承双阙镇妖台与三叠封灵阵；符台每 5 次攻击引发一道冲击波（30%P，最多穿透 3 目标，副台共享 2 秒冷却）',
  },
  synth_guard: {
    id: 'synth_guard',
    mainId: 'summon_02',
    partnerId: 'summon_03',
    name: '灵阵环绕符',
    formula: '巡界御符卫 + 封灵法阵',
    desc: '继承巡界御符卫与三叠封灵阵；符灵冲锋附带一次范围符波（35%P，每次冲锋最多触发 1 次）',
  },
};

export interface CommonDef {
  id: string;
  name: string;
  desc: string;
}

export const COMMON_DEFS: readonly CommonDef[] = [
  { id: 'weineng', name: '符法威能', desc: '每层：全符伤害 +5%' },
  { id: 'guben', name: '固本护阵', desc: '每层：最大符界生命 +5%' },
  { id: 'naling', name: '纳灵回元', desc: '每层：每波清场恢复最大生命 0.4%' },
  { id: 'ruiguang', name: '破契锐光', desc: '每层：暴击率 +3 个百分点' },
  { id: 'sujian', name: '结契速减', desc: '每层：所有本体施放间隔 -4%' },
  { id: 'huyi', name: '固符护衣', desc: '每层：受到伤害 -2%' },
  { id: 'pozhang', name: '破障诀', desc: '每层：对精英与 Boss 伤害 +4%' },
  { id: 'junlian', name: '契劲聚敛', desc: '每层：契劲获取 +4%' },
  { id: 'yuwei', name: '迸发余威', desc: '每层：大招后 5 秒内新施放技能伤害 +6%' },
  { id: 'huanshi', name: '契劲缓释', desc: '每层：大招后保留 4 点契劲' },
];

export interface TrickDef {
  id: string;
  name: string;
  desc: string;
}

export const TRICK_DEFS: readonly TrickDef[] = [
  { id: 'lianyin', name: '连引诀', desc: '集火标记转移后，对新目标及周围最多 2 敌各造成 25%P（每 2 秒最多 1 次）' },
  { id: 'dingfuzhen', name: '定符阵', desc: '定符成功时在目标处留下 2 秒定符阵（半径 0.12W），每秒 20%P 并减速 15%' },
  { id: 'yuweijue', name: '余威诀', desc: '集火目标被击败时，下一次本体施放对原位置追加 30%P 符波（最多 2 目标，每 3 秒 1 次）' },
  { id: 'huiyu', name: '回羽诀', desc: '万符迸发后 4 秒内，所有本体施放间隔 -12%' },
];

export type BossType = 'suipu' | 'mujie' | 'yuanshi';
export type EliteKind = 'elite_shield' | 'elite_buffer' | 'elite_corrupt' | 'elite_dasher';

export const ELITE_NAMES: Record<EliteKind, string> = {
  elite_shield: '符盾魇',
  elite_buffer: '引符使',
  elite_corrupt: '蚀契妖',
  elite_dasher: '封灵侍',
};

export const ELITE_BY_NAME: Record<string, EliteKind> = {
  符盾魇: 'elite_shield',
  引符使: 'elite_buffer',
  蚀契妖: 'elite_corrupt',
  封灵侍: 'elite_dasher',
};

export interface LevelDef {
  id: number;
  chapter: 1 | 2 | 3;
  name: string;
  tagline: string;
  elites: EliteKind[];
  bossName: string;
  bossType: BossType;
  /** 阶段 Boss（5/15/25 简化版）。 */
  stageBoss: boolean;
  /** 章末 Boss（10/20/30 完整版）。 */
  chapterBoss: boolean;
}

const L = (
  id: number,
  chapter: 1 | 2 | 3,
  name: string,
  tagline: string,
  elites: string[],
  bossName: string,
  bossType: BossType,
  stageBoss = false,
  chapterBoss = false,
): LevelDef => ({
  id,
  chapter,
  name,
  tagline,
  elites: elites.map((n) => ELITE_BY_NAME[n] || 'elite_shield'),
  bossName,
  bossType,
  stageBoss,
  chapterBoss,
});

export const LEVELS: readonly LevelDef[] = [
  L(1, 1, '符墟入口', '认识选卡与合成', ['符盾魇'], '碎符·初聚', 'suipu'),
  L(2, 1, '旧符街', '远程优先级与定符', ['引符使'], '碎符·分流', 'suipu'),
  L(3, 1, '风符廊', '快速敌人处理', ['封灵侍'], '碎符·疾契', 'suipu'),
  L(4, 1, '残印庭', '持续清理与破盾', ['符盾魇'], '碎符·重印', 'suipu'),
  L(5, 1, '阵心前庭', '首章综合', ['引符使', '封灵侍'], '碎符·聚核', 'suipu', true),
  L(6, 1, '木栈道', '混合威胁', ['符盾魇', '引符使'], '碎符·归墟', 'suipu'),
  L(7, 1, '回音壁', '远程群', ['封灵侍'], '碎符·双核', 'suipu'),
  L(8, 1, '纸伞巷', '加速护卫', ['引符使'], '碎符·乱流', 'suipu'),
  L(9, 1, '碎符台', '护盾精英卡点', ['符盾魇', '封灵侍'], '碎符·疾印', 'suipu'),
  L(10, 1, '符墟阵心', '章末 Boss', ['引符使', '符盾魇'], '碎符聚魇·完整版', 'suipu', false, true),
  L(11, 2, '幽谷外沿', '多路覆盖', ['蚀契妖'], '木契·试掌', 'mujie'),
  L(12, 2, '木偶坡', '混合耐久', ['引符使', '封灵侍'], '木契·护从', 'mujie'),
  L(13, 2, '结丝桥', '识别关键增益', ['蚀契妖', '符盾魇'], '木契·缠结', 'mujie'),
  L(14, 2, '回声林', '左右远程', ['封灵侍'], '木契·连掌', 'mujie'),
  L(15, 2, '幽谷契坛前', '二章综合', ['蚀契妖', '引符使'], '木契·试掌·改', 'mujie', true),
  L(16, 2, '墨竹径', '符根清理', ['符盾魇'], '木契·根涌', 'mujie'),
  L(17, 2, '旧契场', '木契结', ['蚀契妖', '封灵侍'], '木契·催生', 'mujie'),
  L(18, 2, '木傀窟', '混合阵型', ['引符使', '蚀契妖'], '木契·护从·改', 'mujie'),
  L(19, 2, '谷底祭道', '综合卡点', ['符盾魇', '封灵侍'], '木契·连掌·疾', 'mujie'),
  L(20, 2, '幽谷契坛', '章末 Boss', ['蚀契妖', '符盾魇'], '木契傀主·完整版', 'mujie', false, true),
  L(21, 3, '蚀渊入口', '腐蚀符种', ['蚀契妖', '引符使'], '渊蚀·潜流', 'yuanshi'),
  L(22, 3, '墨潮滩', '爆发留存', ['封灵侍'], '渊蚀·涌潮', 'yuanshi'),
  L(23, 3, '断契阶', '近线救场', ['蚀契妖', '符盾魇'], '渊蚀·换路', 'yuanshi'),
  L(24, 3, '渊心环', '持续与对单', ['引符使', '蚀契妖'], '渊蚀·破界·简', 'yuanshi'),
  L(25, 3, '蚀潮门', '三章综合', ['封灵侍', '蚀契妖'], '渊蚀·双种', 'yuanshi', true),
  L(26, 3, '暗符渠', '换路应对', ['符盾魇', '引符使'], '渊蚀·汇流', 'yuanshi'),
  L(27, 3, '墨渊桥', '封印结', ['蚀契妖', '封灵侍'], '渊蚀·缠界', 'yuanshi'),
  L(28, 3, '蚀风台', '多路 + 加速', ['引符使', '蚀契妖'], '渊蚀·换路·疾', 'yuanshi'),
  L(29, 3, '封界阶', '终章卡点', ['封灵侍', '符盾魇'], '渊蚀·破界', 'yuanshi'),
  L(30, 3, '封界尽头', '最终 Boss', ['蚀契妖', '封灵侍'], '渊蚀灵主·完整版', 'yuanshi', false, true),
];

export function levelScaling(level: number) {
  const lv = clamp(level, 1, 30);
  return {
    ordinaryHp: 1 + 0.045 * (lv - 1),
    eliteHp: 1 + 0.065 * (lv - 1),
    bossHp: 1 + 0.06 * (lv - 1),
  };
}

export function isMainId(id: string): boolean {
  return MAIN_IDS.includes(id);
}

export function synthFormForMain(mainId: string): SynthFormDef | null {
  const formId = BODY_DEFS[mainId]?.synthFormId;
  return formId ? SYNTH_FORMS[formId] || null : null;
}

// ---------------------------------------------------------------------------
// 局外加成接口（由 MetaCore 计算后传入；每日符潮/公平模式传 null）
// ---------------------------------------------------------------------------

export interface CombatMods {
  allDmgPct: number;
  eliteBossPct: number;
  critChancePct: number;
  critDmgPct: number;
  intervalPct: number;
  maxHpPct: number;
  damageTakenPct: number;
  energyGainPct: number;
  ultDmgPct: number;
  initialEnergy: number;
  bodyDmgPct: Record<string, number>;
  codexAllDmgPct: number;
  /** 悟道先机：前 N 次选卡额外 +1 候选。 */
  extraCandidates: number;
  extraCandidatePicks: number;
}

export function makeEmptyMods(): CombatMods {
  return {
    allDmgPct: 0,
    eliteBossPct: 0,
    critChancePct: 0,
    critDmgPct: 0,
    intervalPct: 0,
    maxHpPct: 0,
    damageTakenPct: 0,
    energyGainPct: 0,
    ultDmgPct: 0,
    initialEnergy: 0,
    bodyDmgPct: {},
    codexAllDmgPct: 0,
    extraCandidates: 0,
    extraCandidatePicks: 0,
  };
}

export function mergeMods(partial?: Partial<CombatMods> | null): CombatMods {
  const base = makeEmptyMods();
  if (!partial) return base;
  return {
    allDmgPct: partial.allDmgPct ?? 0,
    eliteBossPct: partial.eliteBossPct ?? 0,
    critChancePct: partial.critChancePct ?? 0,
    critDmgPct: partial.critDmgPct ?? 0,
    intervalPct: partial.intervalPct ?? 0,
    maxHpPct: partial.maxHpPct ?? 0,
    damageTakenPct: partial.damageTakenPct ?? 0,
    energyGainPct: partial.energyGainPct ?? 0,
    ultDmgPct: partial.ultDmgPct ?? 0,
    initialEnergy: partial.initialEnergy ?? 0,
    bodyDmgPct: { ...(partial.bodyDmgPct || {}) },
    codexAllDmgPct: partial.codexAllDmgPct ?? 0,
    extraCandidates: partial.extraCandidates ?? 0,
    extraCandidatePicks: partial.extraCandidatePicks ?? 0,
  };
}

// ---------------------------------------------------------------------------
// 模式与每日符潮
// ---------------------------------------------------------------------------

export type GameMode = 'main' | 'daily' | 'dungeon_artifact' | 'dungeon_skill';

export const MODE_LABELS: Record<GameMode, string> = {
  main: '主线',
  daily: '每日符潮',
  dungeon_artifact: '符器材料本',
  dungeon_skill: '技能书本',
};

/** 每日符潮种子：由日期与规则版本派生，客户端可独立计算，服务端可下发/校验同一种子。 */
export function dailyTideSeed(dateKey: string, ruleVersion = 1): number {
  return hashString(`fufu-daily-v${ruleVersion}:${dateKey}`) >>> 0;
}

/** 每日符潮主修轮换：每天 3 个，任意相邻两天合计覆盖全部 6 主修。 */
export function dailyTideMains(dateKey: string): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  let day = 0;
  if (m) {
    const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    day = Math.floor(t / 86400000);
  } else {
    day = Math.floor(Date.now() / 86400000);
  }
  const base = ((day % 6) + 6) % 6;
  return [MAIN_IDS[base], MAIN_IDS[(base + 2) % 6], MAIN_IDS[(base + 4) % 6]];
}

// ---------------------------------------------------------------------------
// 战斗类型
// ---------------------------------------------------------------------------

export type EnemyKind =
  | 'melee'
  | 'ranged'
  | 'buffer'
  | 'splitter'
  | 'child'
  | 'elite_shield'
  | 'elite_buffer'
  | 'elite_corrupt'
  | 'elite_dasher'
  | 'boss_suipu'
  | 'boss_mujie'
  | 'boss_yuanshi'
  | 'boss_core'
  | 'boss_root'
  | 'corrupt_seed';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  stopY: number;
  elite: boolean;
  boss: boolean;
  summoned: boolean;
  orb: number;
  state: 'move' | 'idle' | 'windup';
  attackTimer: number;
  attackInterval: number;
  attackDamage: number;
  windupTimer: number;
  windupTotal: number;
  windupDingfuUsed: boolean;
  stunTimer: number;
  slowTimer: number;
  slowPct: number;
  hasteTimer: number;
  vulnTimer: number;
  shieldTimer: number;
  exposed: boolean;
  sealCount: number;
  sealBurstCd: number;
  splitDone: boolean;
  isCore: boolean;
  coreTimer: number;
  coreVolley: number;
  hastePulse: number;
  seedTimer: number;
  spawnTimer: number;
  spawnInterval: number;
  phase2: boolean;
  bossDingfuCd: number;
  hitFlash: number;
  isBossAdd: boolean;
  empowerTimer: number;
  // 冰/火/雷状态
  chill: number;
  chillTimer: number;
  frozenTimer: number;
  shatterCd: number;
  burnDps: number;
  burnTimer: number;
  burnCrit: boolean;
  burnTick: number;
  burnNoSpread: boolean;
  starMark: number;
  starFireCd: number;
}

export interface BodyState {
  power: number;
  skill: number;
  core: number;
}

export interface Fx {
  type: 'ring' | 'hit' | 'line' | 'banner' | 'floater' | 'ult' | 'dingfu' | 'poof' | 'aura';
  x: number;
  y: number;
  x2: number;
  y2: number;
  r: number;
  color: string;
  ttl: number;
  maxTtl: number;
  text: string;
  sub: string;
  vy: number;
}

export type PickSource = 'clear' | 'elite' | 'levelup';

export interface OfferCardView {
  key: string;
  kind: 'core' | 'affix' | 'body' | 'synth' | 'common' | 'trick' | 'supply';
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
}

export interface BattleResult {
  victory: boolean;
  mode: GameMode;
  level: number;
  mainId: string;
  seed: number;
  time: number;
  wave: number;
  waveCount: number;
  wavesCleared: number;
  hpPct: number;
  bossHpPct: number | null;
  kills: number;
  maxCombo: number;
  evolved: boolean;
  synthesized: boolean;
  synthId: string;
  synthName: string;
  picks: number;
  refreshesUsed: number;
  ultUses: number;
  manualUltUses: number;
  codexSeen: string[];
}

export interface Trail {
  x: number;
  y: number;
  r: number;
  dps: number;
  collapse: number;
  ttl: number;
  tick: number;
  color: string;
}

export interface DingfuZone {
  x: number;
  y: number;
  r: number;
  ttl: number;
  tick: number;
}

interface WaveSpawnItem {
  kind: EnemyKind;
  delay: number;
}

interface PickContext {
  source: PickSource;
  remaining: number;
  offer: string[];
  guaranteedKey: string | null;
}

export interface BattleOptions {
  mode?: GameMode;
  level?: number;
  mainId: string;
  seed?: number;
  dateKey?: string;
  tier?: number;
  mods?: Partial<CombatMods> | null;
}

const SUMMON_BODY_IDS = new Set(['summon_01', 'summon_02', 'summon_03']);

// ---------------------------------------------------------------------------
// 战斗主体
// ---------------------------------------------------------------------------

export class Battle {
  readonly mode: GameMode;
  readonly level: number;
  readonly mainId: string;
  readonly seed: number;
  readonly dateKey: string;
  readonly tier: number;
  readonly waveCount: number;
  readonly eliteWave: number;
  readonly bossWave: number;
  readonly budgets: readonly number[];
  readonly thresholds: readonly number[];
  readonly bossType: BossType;
  readonly bossName: string;
  readonly stageBoss: boolean;
  readonly chapterBoss: boolean;
  readonly scaleLevel: number;
  readonly mods: CombatMods;
  private rng: () => number;

  state: 'running' | 'pick' | 'victory' | 'defeat' = 'running';
  paused = false;
  time = 0;
  wave = 0;

  enemies: Enemy[] = [];
  fx: Fx[] = [];
  /** 供界面层消费的音效事件队列（不参与玩法逻辑/存档）。 */
  sfxEvents: string[] = [];
  bodies: Record<string, BodyState> = {};
  common: Record<string, number> = {};
  tricks: Set<string> = new Set();
  synthId: string | null = null;

  picksTaken = 0;
  refreshesUsed = 0;
  refreshLeft = 1;
  autoUlt = true;
  ultUses = 0;
  manualUltUses = 0;

  focusId: number | null = null;
  focusTimer = 0;

  energy = 0;
  private energySecondTimer = 0;
  private energyThisSecond = 0;

  hp = BOUNDARY_BASE_HP;
  maxHp = BOUNDARY_BASE_HP;
  shield = 0;

  orbs = 0;
  orbThresholdIdx = 0;

  kills = 0;
  maxCombo = 0;
  combo = 0;
  private comboWindow = 0;

  ultYuweiTimer = 0;
  ultZhenyaoTimer = 0;
  ultHuiyuTimer = 0;

  result: BattleResult | null = null;

  activePick: PickContext | null = null;
  private pendingPickSources: PickSource[] = [];
  private pendingWaveAdvance = false;
  private waveQueue: WaveSpawnItem[] = [];
  private waveSpawnElapsed = 0;
  private allSpawned = false;
  private nextEnemyId = 1;

  private partnerGuaranteeConsumed = false;
  private synthGuaranteeConsumed = false;

  private paperTimer = 0;
  private partnerTimer = 0;
  private guardChargeTimer = 1.5;
  private bodyTimers: Record<string, number> = {};
  private attackCounts: Record<string, number> = {};
  private auraTimer = 0;
  private auraEnergyTimer = 0;
  private trails: Trail[] = [];
  private dingfuZones: DingfuZone[] = [];
  private lianyinCd = 0;
  private yuweiCd = 0;
  private yuweiPending = false;
  private yuweiX = 0;
  private yuweiY = 0;
  private shockCd = 0;
  private fxSeq = 0;

  constructor(options: BattleOptions) {
    this.mode = options.mode ?? 'main';
    this.mainId = isMainId(options.mainId) ? options.mainId : 'shoot_01';
    this.tier = clamp(Math.floor(options.tier ?? 1), 1, 3);
    this.dateKey = options.dateKey ?? '';
    const fair = this.mode === 'daily';
    this.mods = fair ? makeEmptyMods() : mergeMods(options.mods);
    this.seed =
      options.seed !== undefined
        ? options.seed >>> 0
        : this.mode === 'daily'
          ? dailyTideSeed(this.dateKey)
          : ((Math.floor(Math.random() * 0xffffffff) ^ Math.imul(this.level0(options), 7919)) >>> 0);

    if (this.mode === 'main') {
      this.level = clamp(Math.floor(options.level ?? 1), 1, LEVEL_COUNT);
      const def = LEVELS[this.level - 1];
      this.waveCount = this.level <= 10 ? 6 : 8;
      this.budgets = this.level <= 10 ? ORB_BUDGETS_6W : ORB_BUDGETS_8W;
      this.thresholds = this.level <= 10 ? ORB_THRESHOLDS_6W : ORB_THRESHOLDS_8W;
      this.bossWave = this.waveCount;
      this.bossType = def.bossType;
      this.bossName = def.bossName;
      this.stageBoss = def.stageBoss;
      this.chapterBoss = def.chapterBoss;
      this.scaleLevel = this.level;
    } else if (this.mode === 'daily') {
      this.level = 0;
      this.waveCount = 6;
      this.budgets = ORB_BUDGETS_6W;
      this.thresholds = ORB_THRESHOLDS_6W;
      this.bossWave = 6;
      this.bossType = 'suipu';
      this.bossName = '碎符·符潮';
      this.stageBoss = true;
      this.chapterBoss = false;
      this.scaleLevel = 1;
    } else {
      this.level = this.tier;
      this.waveCount = 3;
      this.budgets = DUNGEON_BUDGETS;
      this.thresholds = DUNGEON_THRESHOLDS;
      this.bossWave = 0;
      this.bossType = 'suipu';
      this.bossName = '';
      this.stageBoss = false;
      this.chapterBoss = false;
      this.scaleLevel = (this.tier - 1) * 10 + 1;
    }
    this.eliteWave = this.mode === 'main' ? ELITE_WAVE : ELITE_WAVE;
    this.rng = mulberry32((this.seed ^ 0x9e3779b9) >>> 0);
    this.bodies[this.mainId] = { power: 0, skill: 0, core: 0 };
    this.maxHp = this.calcMaxHp();
    this.hp = this.maxHp;
    this.energy = clamp(this.mods.initialEnergy, 0, ULT_COST);
    if (this.mode === 'main') {
      const def = LEVELS[this.level - 1];
      this.addFx('banner', DESIGN_W / 2, DESIGN_H - 120, {
        text: `第 ${this.level} 关 · ${def.name}`,
        sub: def.tagline,
        color: '#8b2f2f',
        ttl: 1.3,
      });
    } else if (this.mode === 'daily') {
      this.addFx('banner', DESIGN_W / 2, DESIGN_H - 120, {
        text: '每日符潮',
        sub: `同种子挑战 · ${this.dateKey}`,
        color: '#8b2f2f',
        ttl: 1.5,
      });
    } else {
      this.addFx('banner', DESIGN_W / 2, DESIGN_H - 120, {
        text: MODE_LABELS[this.mode],
        sub: `难度 ${this.tier} · 3 波`,
        color: '#2f7d6a',
        ttl: 1.3,
      });
    }
    this.advanceWave();
  }

  private level0(options: BattleOptions): number {
    return options.level ?? 1;
  }

  // ------------------------------ 查询辅助 ------------------------------

  body(id: string): BodyState | undefined {
    return this.bodies[id];
  }

  mainBody(): BodyState {
    return this.bodies[this.mainId];
  }

  partnerId(): string {
    return BODY_DEFS[this.mainId].partnerId as string;
  }

  hasPartner(): boolean {
    return !!this.bodies[this.partnerId()];
  }

  mainEvolved(): boolean {
    return this.mainBody().core >= 3;
  }

  mainDisplayName(): string {
    if (this.synthId && SYNTH_FORMS[this.synthId]) return SYNTH_FORMS[this.synthId].name;
    if (this.mainEvolved()) return BODY_DEFS[this.mainId].evolvedName;
    return BODY_DEFS[this.mainId].name;
  }

  levelDef(): LevelDef | null {
    return this.mode === 'main' ? LEVELS[this.level - 1] : null;
  }

  auraActive(): boolean {
    if (this.synthId) return SYNTH_FORMS[this.synthId].partnerId === 'summon_03';
    return !!this.bodies.summon_03;
  }

  auraRadius(): number {
    const b = this.bodies.summon_03;
    return 0.28 * DESIGN_W * (1 + 0.08 * (b ? b.skill : 0));
  }

  waveBudget(): number {
    return this.wave >= 1 && this.wave <= this.budgets.length ? this.budgets[this.wave - 1] : 0;
  }

  nextThreshold(): number | null {
    return this.orbThresholdIdx < this.thresholds.length ? this.thresholds[this.orbThresholdIdx] : null;
  }

  layerOf(commonId: string): number {
    return this.common[commonId] || 0;
  }

  private eliteCandidates(): EliteKind[] {
    if (this.mode === 'main') return LEVELS[this.level - 1].elites;
    if (this.mode === 'daily') return ['elite_shield'];
    return [this.tier >= 3 ? 'elite_dasher' : this.tier === 2 ? 'elite_buffer' : 'elite_shield'];
  }

  // ------------------------------ 更新入口 ------------------------------

  update(dtRaw: number): void {
    if (this.state !== 'running' || this.paused) return;
    const dt = clamp(dtRaw, 0, 0.1);
    this.time += dt;

    this.energySecondTimer -= dt;
    if (this.energySecondTimer <= 0) {
      this.energySecondTimer += 1;
      this.energyThisSecond = 0;
    }
    this.ultYuweiTimer = Math.max(0, this.ultYuweiTimer - dt);
    this.ultZhenyaoTimer = Math.max(0, this.ultZhenyaoTimer - dt);
    this.ultHuiyuTimer = Math.max(0, this.ultHuiyuTimer - dt);
    this.lianyinCd = Math.max(0, this.lianyinCd - dt);
    this.yuweiCd = Math.max(0, this.yuweiCd - dt);
    this.shockCd = Math.max(0, this.shockCd - dt);
    this.comboWindow -= dt;
    if (this.comboWindow <= 0) this.combo = 0;

    this.tickFx(dt);
    this.tickFocus(dt);

    if (this.autoUlt && this.energy >= ULT_COST) this.tryAutoUlt();
    if (this.state !== 'running') return;

    this.tickPaper(dt);
    if (this.state !== 'running') return;
    this.tickMainSource(dt);
    if (this.state !== 'running') return;
    this.tickPartnerSource(dt);
    if (this.state !== 'running') return;
    this.tickAura(dt);
    if (this.state !== 'running') return;
    this.tickTrails(dt);
    if (this.state !== 'running') return;
    this.tickDingfuZones(dt);
    if (this.state !== 'running') return;
    this.tickSpawns(dt);
    if (this.state !== 'running') return;
    this.tickEnemyStatuses(dt);
    if (this.state !== 'running') return;
    this.tickEnemies(dt);
    if (this.state !== 'running') return;
    this.removeDead();
    this.checkWaveClear();
  }

  // ------------------------------ 输入操作 ------------------------------

  tapAt(x: number, y: number): boolean {
    if (this.state !== 'running' || this.paused) return false;
    let best: Enemy | null = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = dist2(x, y, e.x, e.y);
      const reach = e.r + 16;
      if (d <= reach * reach && d < bestD) {
        best = e;
        bestD = d;
      }
    }
    if (!best) return false;
    const prevFocus = this.focusId;
    this.setFocus(best.id);
    if (prevFocus !== null && prevFocus !== best.id) {
      this.tryTriggerLianyin(best);
      this.setFocusKeepTimer(best.id);
    }
    if (best.state === 'windup' && !best.windupDingfuUsed && (!best.boss || best.bossDingfuCd <= 0)) {
      best.windupDingfuUsed = true;
      best.windupTimer += DINGFU_EXTEND;
      best.windupTotal += DINGFU_EXTEND;
      best.vulnTimer = Math.max(best.vulnTimer, DINGFU_VULN_TIME);
      if (best.boss) best.bossDingfuCd = BOSS_DINGFU_CD;
      this.addFx('dingfu', best.x, best.y, { r: best.r + 14, color: '#c9913a', ttl: 0.55, text: '定符' });
      this.emitSfx('dingfu');
      if (this.tricks.has('dingfuzhen')) {
        this.dingfuZones.push({ x: best.x, y: best.y, r: 0.12 * DESIGN_W, ttl: 2, tick: 0 });
      }
    }
    return true;
  }

  toggleAutoUlt(): boolean {
    this.autoUlt = !this.autoUlt;
    return this.autoUlt;
  }

  castUltAt(x: number, y: number): boolean {
    if (this.state !== 'running' || this.paused) return false;
    if (this.energy < ULT_COST) return false;
    this.manualUltUses += 1;
    this.castUlt(x, y);
    return true;
  }

  // ------------------------------ 选卡 ------------------------------

  offerViews(): OfferCardView[] {
    if (!this.activePick) return [];
    return this.activePick.offer.map((key) => this.describeCard(key, key === this.activePick!.guaranteedKey));
  }

  chooseCard(index: number): void {
    if (this.state !== 'pick' || !this.activePick) return;
    const key = this.activePick.offer[index];
    if (!key) return;
    const ctx = this.activePick;
    this.applyCard(key);
    this.picksTaken += 1;

    if (ctx.guaranteedKey && key !== ctx.guaranteedKey) {
      const kind = ctx.guaranteedKey.split(':')[0];
      if (kind === 'body') this.partnerGuaranteeConsumed = true;
      if (kind === 'synth') this.synthGuaranteeConsumed = true;
    }

    ctx.remaining -= 1;
    if (ctx.remaining > 0) {
      const offer = this.buildOffer();
      ctx.offer = offer.keys;
      ctx.guaranteedKey = offer.guaranteedKey;
      return;
    }
    this.activePick = null;
    if (this.pendingPickSources.length > 0) {
      this.openNextPick();
      return;
    }
    this.state = 'running';
    if (this.pendingWaveAdvance) {
      this.pendingWaveAdvance = false;
      this.advanceWave();
    }
  }

  refreshOffer(): boolean {
    if (this.state !== 'pick' || !this.activePick || this.refreshLeft <= 0) return false;
    const ctx = this.activePick;
    const offer = this.buildOffer(ctx.guaranteedKey);
    ctx.offer = offer.keys;
    ctx.guaranteedKey = offer.guaranteedKey;
    this.refreshLeft -= 1;
    this.refreshesUsed += 1;
    this.addFx('floater', DESIGN_W / 2, DESIGN_H / 2 + 80, { text: '已刷新候选', color: '#d9b46a', ttl: 0.7, vy: -24 });
    return true;
  }

  // ------------------------------ 选卡池与保底 ------------------------------

  private candidateCount(): number {
    const extra =
      this.mods.extraCandidates > 0 && this.picksTaken < this.mods.extraCandidatePicks ? this.mods.extraCandidates : 0;
    return 3 + extra;
  }

  private determineGuarantee(): { key: string; kind: 'core' | 'partner' | 'synth' } | null {
    const main = this.mainBody();
    if (this.picksTaken < 3 && main.core < MAX_LAYER) {
      return { key: `core:${this.mainId}`, kind: 'core' };
    }
    const partnerId = this.partnerId();
    if (this.mainEvolved() && this.wave >= 2 && !this.bodies[partnerId] && !this.partnerGuaranteeConsumed) {
      return { key: `body:${partnerId}`, kind: 'partner' };
    }
    if (this.mainEvolved() && this.bodies[partnerId] && !this.synthId && !this.synthGuaranteeConsumed) {
      return { key: `synth:${this.mainId}`, kind: 'synth' };
    }
    return null;
  }

  private availableCards(): string[] {
    const keys: string[] = [];
    const main = this.mainBody();
    if (main.core < MAX_LAYER) keys.push(`core:${this.mainId}`);
    for (const id of Object.keys(this.bodies)) {
      const b = this.bodies[id];
      if (b.power < MAX_LAYER) keys.push(`power:${id}`);
      if (b.skill < MAX_LAYER) keys.push(`skill:${id}`);
      if (id !== this.mainId && b.core < MAX_LAYER) keys.push(`core:${id}`);
    }
    const partnerId = this.partnerId();
    if (this.wave >= 2 && !this.bodies[partnerId]) keys.push(`body:${partnerId}`);
    if (this.mainEvolved() && this.bodies[partnerId] && !this.synthId) keys.push(`synth:${this.mainId}`);
    for (const c of COMMON_DEFS) if (this.layerOf(c.id) < MAX_LAYER) keys.push(`common:${c.id}`);
    for (const t of TRICK_DEFS) if (!this.tricks.has(t.id)) keys.push(`trick:${t.id}`);
    return keys;
  }

  private categoryOf(key: string): 'mainCore' | 'ownedAffix' | 'newBody' | 'synth' | 'common' | 'trick' | 'supply' {
    const [kind, id] = key.split(':');
    if (kind === 'core' && id === this.mainId) return 'mainCore';
    if (kind === 'power' || kind === 'skill' || kind === 'core') return 'ownedAffix';
    if (kind === 'body') return 'newBody';
    if (kind === 'synth') return 'synth';
    if (kind === 'common') return 'common';
    if (kind === 'trick') return 'trick';
    return 'supply';
  }

  private static readonly WEIGHTS: Record<string, number> = {
    mainCore: 15,
    ownedAffix: 30,
    newBody: 15,
    synth: 15,
    common: 15,
    trick: 10,
    supply: 0,
  };

  private weightedPick(pool: string[]): string | null {
    if (pool.length === 0) return null;
    const grouped = new Map<string, string[]>();
    for (const key of pool) {
      const cat = this.categoryOf(key);
      const arr = grouped.get(cat) || [];
      arr.push(key);
      grouped.set(cat, arr);
    }
    let total = 0;
    for (const cat of grouped.keys()) total += Battle.WEIGHTS[cat] || 0;
    if (total <= 0) return pool[Math.floor(this.rng() * pool.length)];
    let roll = this.rng() * total;
    for (const [cat, arr] of grouped) {
      roll -= Battle.WEIGHTS[cat] || 0;
      if (roll <= 0) return arr[Math.floor(this.rng() * arr.length)];
    }
    return pool[pool.length - 1];
  }

  private buildOffer(keepGuaranteedKey?: string | null): { keys: string[]; guaranteedKey: string | null } {
    let guaranteedKey: string | null = null;
    if (keepGuaranteedKey !== undefined) {
      guaranteedKey = keepGuaranteedKey;
    } else {
      const g = this.determineGuarantee();
      guaranteedKey = g ? g.key : null;
    }
    const available = this.availableCards();
    const chosen: string[] = [];
    if (guaranteedKey && available.includes(guaranteedKey)) chosen.push(guaranteedKey);
    else guaranteedKey = null;
    const pool = available.filter((k) => !chosen.includes(k));
    const want = this.candidateCount();
    while (chosen.length < want && pool.length > 0) {
      const pick = this.weightedPick(pool);
      if (!pick) break;
      chosen.push(pick);
      pool.splice(pool.indexOf(pick), 1);
    }
    const supplies = ['supply:heal', 'supply:shield', 'supply:bag'];
    for (const s of supplies) {
      if (chosen.length >= want) break;
      chosen.push(s);
    }
    return { keys: chosen, guaranteedKey };
  }

  private describeCard(key: string, guaranteed: boolean): OfferCardView {
    const [kind, id] = key.split(':');
    const badge = guaranteed ? '保障' : '';
    if (kind === 'core') {
      const b = BODY_DEFS[id];
      const lay = this.bodies[id]?.core ?? 0;
      return {
        key,
        kind: 'core',
        title: b.coreName,
        subtitle: `${id === this.mainId ? '主修核心' : b.name + ' 核心'} · 第 ${lay + 1}/5 层${lay + 1 === 3 ? ' · 触发蜕变' : ''}`,
        desc: b.coreDesc,
        badge,
      };
    }
    if (kind === 'power' || kind === 'skill') {
      const b = BODY_DEFS[id];
      const lay = this.bodies[id]?.[kind === 'power' ? 'power' : 'skill'] ?? 0;
      return {
        key,
        kind: 'affix',
        title: kind === 'power' ? b.powerName : b.skillName,
        subtitle: `${b.name} · 第 ${lay + 1}/5 层`,
        desc: kind === 'power' ? b.powerDesc : b.skillDesc,
        badge,
      };
    }
    if (kind === 'body') {
      const b = BODY_DEFS[id];
      return {
        key,
        kind: 'body',
        title: `本体·${b.name}`,
        subtitle: `${b.role} · 获得新本体`,
        desc: `本局获得 ${b.name}，提供独立攻击与 3 张专属词条（核心 3 层可蜕变为${b.evolvedName}）`,
        badge,
      };
    }
    if (kind === 'synth') {
      const form = SYNTH_FORMS[BODY_DEFS[id].synthFormId as string];
      return {
        key,
        kind: 'synth',
        title: `合成·${form.name}`,
        subtitle: `符法合成 · ${form.formula}`,
        desc: form.desc,
        badge,
      };
    }
    if (kind === 'common') {
      const c = COMMON_DEFS.find((x) => x.id === id) as CommonDef;
      const lay = this.layerOf(id);
      return { key, kind: 'common', title: `通用·${c.name}`, subtitle: `第 ${lay + 1}/5 层`, desc: c.desc, badge };
    }
    if (kind === 'trick') {
      const t = TRICK_DEFS.find((x) => x.id === id) as TrickDef;
      return { key, kind: 'trick', title: `符诀·${t.name}`, subtitle: '行为质变 · 单局 1 次', desc: t.desc, badge };
    }
    if (id === 'heal') {
      return { key, kind: 'supply', title: '回元补给', subtitle: '补给', desc: '恢复最大符界生命 8%（满血转符玉 3）', badge };
    }
    if (id === 'shield') {
      return { key, kind: 'supply', title: '护阵补给', subtitle: '补给', desc: '获得最大生命 8% 护盾，持续至本波结束', badge };
    }
    return { key, kind: 'supply', title: '行囊补给', subtitle: '补给', desc: '结算额外符玉 3', badge };
  }

  private applyCard(key: string): void {
    const [kind, id] = key.split(':');
    if (kind === 'core') {
      const b = this.bodies[id];
      if (!b) return;
      b.core = Math.min(MAX_LAYER, b.core + 1);
      if (b.core === 3) {
        const def = BODY_DEFS[id];
        this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 60, {
          text: id === this.mainId ? '符法蜕变' : `${def.name}·蜕变`,
          sub: def.evolvedName,
          color: '#a63b2a',
          ttl: 1.5,
        });
      }
      return;
    }
    if (kind === 'power') {
      const b = this.bodies[id];
      if (b) b.power = Math.min(MAX_LAYER, b.power + 1);
      return;
    }
    if (kind === 'skill') {
      const b = this.bodies[id];
      if (b) b.skill = Math.min(MAX_LAYER, b.skill + 1);
      return;
    }
    if (kind === 'body') {
      if (BODY_DEFS[id] && !this.bodies[id]) {
        this.bodies[id] = { power: 0, skill: 0, core: 0 };
        this.partnerTimer = 0.4;
        this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 20, {
          text: `获得本体·${BODY_DEFS[id].name}`,
          sub: BODY_DEFS[id].role,
          color: '#2d6b5a',
          ttl: 1.3,
        });
      }
      return;
    }
    if (kind === 'synth') {
      const formId = BODY_DEFS[id]?.synthFormId;
      if (formId && SYNTH_FORMS[formId] && !this.synthId) {
        this.synthId = formId;
        this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2, {
          text: '符法合成',
          sub: SYNTH_FORMS[formId].name,
          color: '#9c2c2c',
          ttl: 2.0,
        });
        this.addFx('ring', this.enemies.length ? this.enemies[0].x : DESIGN_W / 2, DESIGN_H / 2, {
          r: 150,
          color: '#c9913a',
          ttl: 0.9,
        });
      }
      return;
    }
    if (kind === 'common') {
      const oldMax = this.maxHp;
      this.common[id] = Math.min(MAX_LAYER, this.layerOf(id) + 1);
      if (id === 'guben') {
        this.maxHp = this.calcMaxHp();
        this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - oldMax));
      }
      return;
    }
    if (kind === 'trick') {
      this.tricks.add(id);
      return;
    }
    if (kind === 'supply') {
      if (id === 'heal') this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.08);
      if (id === 'shield') {
        this.shield = Math.min(this.maxHp, this.shield + this.maxHp * 0.08);
      }
    }
  }

  private calcMaxHp(): number {
    return Math.round(BOUNDARY_BASE_HP * (1 + 0.05 * this.layerOf('guben') + this.mods.maxHpPct / 100));
  }

  // ------------------------------ 波次与刷怪 ------------------------------

  private advanceWave(): void {
    this.wave += 1;
    if (this.wave > this.waveCount) {
      this.finishBattle(true);
      return;
    }
    this.allSpawned = false;
    this.waveSpawnElapsed = 0;
    this.waveQueue = this.buildWaveQueue(this.wave);
    this.addFx('floater', DESIGN_W / 2, DESIGN_H - 150, { text: `第 ${this.wave} 波`, color: '#7a2a2a', ttl: 1.0, vy: 12 });
    if (this.wave === this.eliteWave) {
      this.addFx('banner', DESIGN_W / 2, DESIGN_H - 190, {
        text: '精英来袭',
        sub: '清场奖励三选二',
        color: '#8b2f2f',
        ttl: 1.2,
      });
    }
    if (this.bossWave > 0 && this.wave === this.bossWave) {
      this.addFx('banner', DESIGN_W / 2, DESIGN_H - 190, { text: 'Boss 来袭', sub: this.bossName, color: '#8b2f2f', ttl: 1.5 });
      this.emitSfx('boss_warn');
    } else {
      this.emitSfx('wave');
    }
  }

  private nextNormalKind(wave: number): EnemyKind {
    const chapter = this.mode === 'main' ? LEVELS[this.level - 1].chapter : this.mode === 'dungeon_artifact' || this.mode === 'dungeon_skill' ? this.tier : 1;
    const r = this.rng();
    if (chapter === 1) {
      if (wave <= 2) return r < 0.68 ? 'melee' : 'ranged';
      if (r < 0.6) return 'melee';
      if (r < 0.8) return 'ranged';
      if (r < 0.9) return 'splitter';
      return 'buffer';
    }
    if (chapter === 2) {
      if (r < 0.42) return 'melee';
      if (r < 0.67) return 'ranged';
      if (r < 0.82) return 'buffer';
      return 'splitter';
    }
    if (r < 0.36) return 'melee';
    if (r < 0.62) return 'ranged';
    if (r < 0.8) return 'buffer';
    return 'splitter';
  }

  private buildWaveQueue(wave: number): WaveSpawnItem[] {
    const q: WaveSpawnItem[] = [];
    let delay = 0.8;
    const push = (kind: EnemyKind, gap = 1.05) => {
      q.push({ kind, delay });
      delay += gap;
    };
    if (this.mode !== 'dungeon_artifact' && this.mode !== 'dungeon_skill' && wave === this.bossWave) {
      const bossKind: EnemyKind =
        this.bossType === 'mujie' ? 'boss_mujie' : this.bossType === 'yuanshi' ? 'boss_yuanshi' : 'boss_suipu';
      q.push({ kind: bossKind, delay: 1.6 });
      return q;
    }
    const budget = wave >= 1 && wave <= this.budgets.length ? this.budgets[wave - 1] : 6;
    if (wave === this.eliteWave) {
      const cands = this.eliteCandidates();
      const eliteKind = cands[Math.floor(this.rng() * cands.length)];
      push(eliteKind, 1.2);
      for (let i = 1; i < budget; i++) push(this.nextNormalKind(wave), 0.9);
      return q;
    }
    for (let i = 0; i < budget; i++) push(this.nextNormalKind(wave), 1.0);
    return q;
  }

  private tickSpawns(dt: number): void {
    if (this.waveQueue.length === 0) return;
    this.waveSpawnElapsed += dt;
    while (this.waveQueue.length > 0 && this.waveQueue[0].delay <= this.waveSpawnElapsed) {
      const item = this.waveQueue.shift() as WaveSpawnItem;
      this.spawnEnemy(item.kind);
      if (this.state !== 'running') return;
    }
    if (this.waveQueue.length === 0) this.allSpawned = true;
  }

  private makeEnemyBase(kind: EnemyKind, x: number, y: number): Enemy {
    return {
      id: this.nextEnemyId++,
      kind,
      name: '',
      x,
      y,
      r: 13,
      hp: 1,
      maxHp: 1,
      speed: 44,
      stopY: FIELD.meleeStopY,
      elite: false,
      boss: false,
      summoned: false,
      orb: 1,
      state: 'move',
      attackTimer: 0.4 + this.rng() * 0.4,
      attackInterval: 1.5,
      attackDamage: 20,
      windupTimer: 0,
      windupTotal: 1,
      windupDingfuUsed: false,
      stunTimer: 0,
      slowTimer: 0,
      slowPct: 0,
      hasteTimer: 0,
      vulnTimer: 0,
      shieldTimer: 0,
      exposed: true,
      sealCount: 0,
      sealBurstCd: 0,
      splitDone: false,
      isCore: false,
      coreTimer: 0,
      coreVolley: 90,
      hastePulse: 4,
      seedTimer: 5,
      spawnTimer: 9,
      spawnInterval: 12,
      phase2: false,
      bossDingfuCd: 0,
      hitFlash: 0,
      isBossAdd: false,
      empowerTimer: 0,
      chill: 0,
      chillTimer: 0,
      frozenTimer: 0,
      shatterCd: 0,
      burnDps: 0,
      burnTimer: 0,
      burnCrit: false,
      burnTick: 0,
      burnNoSpread: false,
      starMark: 0,
      starFireCd: 0,
    };
  }

  private spawnEnemy(
    kind: EnemyKind,
    opts?: {
      summoned?: boolean;
      x?: number;
      y?: number;
      name?: string;
      coreHp?: number;
      coreTime?: number;
      coreVolley?: number;
    },
  ): Enemy {
    const sc = levelScaling(this.scaleLevel);
    const rng = this.rng;
    const x = opts?.x ?? FIELD.left + 24 + rng() * (FIELD.right - FIELD.left - 48);
    const y = opts?.y ?? FIELD.spawnY - rng() * 16;
    const base = this.makeEnemyBase(kind, x, y);
    if (opts?.summoned) {
      base.summoned = true;
      base.orb = 0;
    }
    if (kind === 'melee') {
      base.name = opts?.summoned ? '散符魇·傀' : '散符魇';
      base.hp = base.maxHp = 70 * sc.ordinaryHp;
      base.attackDamage = 20;
      base.attackInterval = 1.5;
    } else if (kind === 'ranged') {
      base.name = '符刺虫';
      base.hp = base.maxHp = 55 * sc.ordinaryHp;
      base.speed = 42;
      base.stopY = 430;
      base.attackDamage = 25;
      base.attackInterval = 2.2;
      base.windupTotal = 1.4;
      base.attackTimer = 0.8;
      base.r = 12;
    } else if (kind === 'buffer') {
      base.name = '催行符傀';
      base.hp = base.maxHp = 120 * sc.ordinaryHp;
      base.speed = 38;
      base.attackDamage = 25;
      base.attackInterval = 1.8;
      base.r = 15;
    } else if (kind === 'splitter') {
      base.name = '分幻符灵';
      base.hp = base.maxHp = 60 * sc.ordinaryHp;
      base.attackDamage = 12;
      base.attackInterval = 1.6;
    } else if (kind === 'child') {
      base.name = '幻符子体';
      base.hp = base.maxHp = 25 * sc.ordinaryHp;
      base.speed = 66;
      base.attackDamage = 10;
      base.attackInterval = 1.2;
      base.orb = 0;
      base.summoned = true;
      base.r = 9;
    } else if (kind === 'elite_shield') {
      base.name = ELITE_NAMES.elite_shield;
      base.hp = base.maxHp = 1800 * sc.eliteHp;
      base.speed = 34;
      base.stopY = 272;
      base.attackDamage = 45;
      base.attackInterval = 2.8;
      base.windupTotal = 0.9;
      base.attackTimer = 1.0;
      base.elite = true;
      base.r = 26;
      base.x = 140 + rng() * 120;
    } else if (kind === 'elite_buffer') {
      base.name = ELITE_NAMES.elite_buffer;
      base.hp = base.maxHp = 1900 * sc.eliteHp;
      base.speed = 34;
      base.stopY = 278;
      base.attackDamage = 40;
      base.attackInterval = 3.0;
      base.windupTotal = 0.9;
      base.attackTimer = 1.1;
      base.elite = true;
      base.r = 25;
      base.hastePulse = 5;
    } else if (kind === 'elite_corrupt') {
      base.name = ELITE_NAMES.elite_corrupt;
      base.hp = base.maxHp = 2000 * sc.eliteHp;
      base.speed = 32;
      base.stopY = 282;
      base.attackDamage = 45;
      base.attackInterval = 3.0;
      base.windupTotal = 0.9;
      base.attackTimer = 1.0;
      base.elite = true;
      base.r = 26;
      base.seedTimer = 4.5;
    } else if (kind === 'elite_dasher') {
      base.name = ELITE_NAMES.elite_dasher;
      base.hp = base.maxHp = 2000 * sc.eliteHp;
      base.speed = 38;
      base.stopY = 300;
      base.attackDamage = 60;
      base.attackInterval = 3.0;
      base.windupTotal = 1.2;
      base.attackTimer = 1.2;
      base.elite = true;
      base.r = 25;
    } else if (kind === 'boss_suipu' || kind === 'boss_mujie' || kind === 'boss_yuanshi') {
      base.name = this.bossName || (kind === 'boss_mujie' ? '木契傀主' : kind === 'boss_yuanshi' ? '渊蚀灵主' : '碎符聚魇');
      const bossMult = (this.stageBoss ? 0.85 : this.chapterBoss ? 1.15 : 1) * (this.mode === 'daily' ? 0.8 : 1);
      base.hp = base.maxHp = 8000 * sc.bossHp * bossMult;
      base.speed = 28;
      base.stopY = 318;
      base.attackDamage = kind === 'boss_mujie' ? 60 : kind === 'boss_yuanshi' ? 55 : this.mode === 'main' ? 50 + (this.level - 1) * 0.8 : 50;
      base.attackInterval = 6;
      base.windupTotal = 1.8;
      base.attackTimer = 1.6;
      base.boss = true;
      base.orb = 0;
      base.r = 34;
      base.x = DESIGN_W / 2;
      base.spawnTimer = 9;
      base.spawnInterval = kind === 'boss_yuanshi' ? 10 : 12;
    } else if (kind === 'boss_core') {
      base.name = opts?.name || '聚符核';
      base.hp = base.maxHp = (opts?.coreHp ?? 600) * sc.bossHp;
      base.speed = 0;
      base.stopY = base.y;
      base.attackDamage = 0;
      base.orb = 0;
      base.isCore = true;
      base.summoned = true;
      base.r = 20;
      base.x = opts?.x ?? DESIGN_W / 2;
      base.y = opts?.y ?? 360;
      base.coreTimer = opts?.coreTime ?? 4;
      base.coreVolley = opts?.coreVolley ?? 90;
      base.stopY = base.y;
    } else if (kind === 'boss_root') {
      base.name = '符根';
      base.hp = base.maxHp = 300 * sc.bossHp;
      base.speed = 0;
      base.attackDamage = 12;
      base.attackInterval = 1.6;
      base.orb = 0;
      base.summoned = true;
      base.isBossAdd = true;
      base.r = 15;
      base.y = opts?.y ?? 214;
      base.stopY = base.y;
    } else if (kind === 'corrupt_seed') {
      base.name = '腐蚀符种';
      base.hp = base.maxHp = 110 * sc.ordinaryHp;
      base.speed = 0;
      base.attackDamage = 0;
      base.orb = 0;
      base.summoned = true;
      base.isBossAdd = true;
      base.r = 13;
      base.y = opts?.y ?? 235;
      base.stopY = base.y;
    }
    this.enemies.push(base);
    this.seenCodex.add(
      kind === 'melee' || kind === 'ranged' || kind === 'buffer' || kind === 'splitter'
        ? `enemy:${kind}`
        : kind.startsWith('elite_')
          ? `elite:${kind}`
          : kind.startsWith('boss_')
            ? `boss:${this.bossType}`
            : '',
    );
    return base;
  }

  private seenCodex: Set<string> = new Set();

  // ------------------------------ 敌人状态与行动 ------------------------------

  private tickEnemyStatuses(dt: number): void {
    const snapshot = [...this.enemies];
    for (const e of snapshot) {
      if (e.hp <= 0) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.vulnTimer > 0) e.vulnTimer = Math.max(0, e.vulnTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.hasteTimer > 0) e.hasteTimer = Math.max(0, e.hasteTimer - dt);
      if (e.empowerTimer > 0) e.empowerTimer = Math.max(0, e.empowerTimer - dt);
      if (e.sealBurstCd > 0) e.sealBurstCd = Math.max(0, e.sealBurstCd - dt);
      if (e.shatterCd > 0) e.shatterCd = Math.max(0, e.shatterCd - dt);
      if (e.starMark > 0) e.starMark = Math.max(0, e.starMark - dt);
      if (e.starFireCd > 0) e.starFireCd = Math.max(0, e.starFireCd - dt);
      if (e.boss && e.bossDingfuCd > 0) e.bossDingfuCd = Math.max(0, e.bossDingfuCd - dt);

      // 燃烧持续伤害（0.5 秒一跳，暴击在施加时判定一次）
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick += dt;
        while (e.burnTick >= 0.5 && e.hp > 0) {
          e.burnTick -= 0.5;
          const dmg = 0.5 * e.burnDps;
          this.dealDamage(e, dmg, {
            source: 'dot',
            bodyId: 'shoot_03',
            canCrit: false,
            fixedCrit: e.burnCrit,
            noEnergy: true,
          });
          if (this.state !== 'running') return;
        }
        if (e.burnTimer <= 0 && e.hp > 0) {
          e.burnTimer = 0;
          e.burnDps = 0;
          e.burnTick = 0;
        }
      }

      // 寒息保留时间
      if (e.chillTimer > 0) {
        e.chillTimer -= dt;
        if (e.chillTimer <= 0) {
          e.chillTimer = 0;
          if (e.frozenTimer <= 0) e.chill = 0;
        }
      }

      // 冻结结束
      if (e.frozenTimer > 0) {
        e.frozenTimer -= dt;
        if (e.frozenTimer <= 0) {
          e.frozenTimer = 0;
          e.chill = 0;
          this.onFreezeEnd(e);
          if (this.state !== 'running') return;
        }
      }
    }
  }

  private onFreezeEnd(e: Enemy): void {
    if (e.hp <= 0) return;
    const b = this.bodies.shoot_02;
    if (!b || b.core < 1) return;
    const core = b.core;
    const dmg = core >= 3 ? (core >= 4 ? 70 : 60) : core >= 2 ? 45 : 35;
    const radius = (core >= 5 ? 0.16 : 0.12) * DESIGN_W;
    const spread = core >= 3 ? (core >= 5 ? 3 : 2) : 0;
    this.castShatter(e.x, e.y, radius, dmg, spread, e.id);
  }

  private castShatter(cx: number, cy: number, radiusPx: number, dmg: number, spreadCount: number, excludeId: number): void {
    const r2 = radiusPx * radiusPx;
    this.addFx('ring', cx, cy, { r: radiusPx, color: '#3f6f9c', ttl: 0.45 });
    for (const t of [...this.enemies]) {
      if (t.hp <= 0) continue;
      if (dist2(t.x, t.y, cx, cy) > r2) continue;
      if (t.shatterCd > 0) continue;
      t.shatterCd = 0.5;
      this.dealDamage(t, dmg, { source: 'body', bodyId: 'shoot_02', canCrit: false });
      if (this.state !== 'running') return;
    }
    if (spreadCount > 0) {
      const targets = this.nearestEnemiesTo(cx, cy, spreadCount, radiusPx, new Set([excludeId]));
      for (const t of targets) {
        if (t.hp <= 0 || t.frozenTimer > 0) continue;
        // 传递寒息不递归：只补 1 层且最多到 2 层，不直接触发新的冻结/碎裂
        t.chill = Math.min(2, t.chill + 1);
        t.chillTimer = Math.max(t.chillTimer, 3 + 0.5 * (this.bodies.shoot_02?.skill || 0));
        this.addFx('line', cx, cy, { x2: t.x, y2: t.y, color: '#6fa3c7', ttl: 0.35 });
      }
    }
  }

  private tickEnemies(dt: number): void {
    const seedAlive = this.enemies.some((s) => s.kind === 'corrupt_seed' && s.hp > 0);
    const snapshot = [...this.enemies];
    for (const e of snapshot) {
      if (e.hp <= 0) continue;

      if (e.isCore) {
        e.coreTimer -= dt;
        if (e.coreTimer <= 0) {
          this.damageBoundary(e.coreVolley, e.name);
          this.addFx('poof', e.x, e.y, { r: 28, color: '#a63b2a', ttl: 0.5 });
          e.hp = 0;
          e.splitDone = true;
          const boss = this.enemies.find((x) => x.boss && x.hp > 0);
          if (boss) boss.attackTimer = Math.min(boss.attackTimer, 2.2);
        }
        continue;
      }

      if (e.kind === 'corrupt_seed') continue;

      if (e.kind === 'boss_root') {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer += e.attackInterval;
          this.damageBoundary(e.attackDamage * (e.empowerTimer > 0 ? 1.2 : 1), e.name);
          this.addFx('hit', e.x, e.y - 10, { r: 8, color: '#a63b2a', ttl: 0.25 });
        }
        continue;
      }

      if (e.kind === 'elite_shield') {
        e.shieldTimer = (e.shieldTimer + dt) % 5;
        e.exposed = e.shieldTimer >= 2;
      }

      if (e.kind === 'elite_dasher' && e.state === 'windup' && e.stunTimer > 0) {
        // 封灵侍：前摇被短控/击退打断
        e.state = 'idle';
        e.windupTimer = 0;
        e.attackTimer = 2.5;
        this.addFx('floater', e.x, e.y + 30, { text: '打断', color: '#c9913a', ttl: 0.6, vy: 30 });
      }

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }
      if (e.frozenTimer > 0) continue;

      // 移动
      if (e.y > e.stopY) {
        const slowMul = e.slowTimer > 0 ? 1 - e.slowPct / 100 : 1;
        const hasteMul = (e.hasteTimer > 0 ? 1.3 : 1) * (seedAlive && !e.boss && !e.elite ? 1.15 : 1);
        e.y = Math.max(e.stopY, e.y - e.speed * slowMul * hasteMul * dt);
        if (e.y <= e.stopY && e.kind === 'ranged') e.attackTimer = Math.min(e.attackTimer, 0.6);
        if (e.kind === 'buffer') {
          e.hastePulse -= dt;
          if (e.hastePulse <= 0) {
            e.hastePulse = 4;
            for (const ally of this.enemies) {
              if (ally !== e && ally.hp > 0 && !ally.isCore && dist2(ally.x, ally.y, e.x, e.y) <= 95 * 95) {
                ally.hasteTimer = 2;
              }
            }
            this.addFx('ring', e.x, e.y, { r: 75, color: '#3c8a78', ttl: 0.4 });
          }
        }
        if (e.kind === 'elite_buffer') this.eliteBufferPulse(e, dt);
        if (e.kind === 'elite_corrupt') this.eliteCorruptSpawn(e, dt);
        continue;
      }

      if (e.kind === 'elite_buffer') this.eliteBufferPulse(e, dt);
      if (e.kind === 'elite_corrupt') this.eliteCorruptSpawn(e, dt);

      // 远程 / 精英 / Boss：蓄力攻击状态机
      const isWindupKind = e.kind === 'ranged' || e.elite || e.boss;
      if (isWindupKind) {
        if (e.state === 'move') e.state = 'idle';
        if (e.state === 'idle') {
          e.attackTimer -= dt;
          if (e.boss) {
            e.spawnTimer -= dt;
            if (e.spawnTimer <= 0) {
              e.spawnTimer = e.spawnInterval;
              this.bossSummon(e);
            }
          }
          if (e.attackTimer <= 0) {
            e.state = 'windup';
            e.windupTotal = e.kind === 'boss_suipu' || e.kind === 'boss_mujie' || e.kind === 'boss_yuanshi' ? 1.8 : e.kind === 'elite_dasher' ? 1.2 : e.elite ? 0.9 : 1.4;
            e.windupTimer = e.windupTotal;
            e.windupDingfuUsed = false;
          }
        } else if (e.state === 'windup') {
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            this.resolveEnemyAttack(e);
            e.state = 'idle';
            e.attackTimer = e.attackInterval;
          }
        }
      } else {
        // 近战 / 子体 / 分裂 / 加速傀
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer += e.attackInterval;
          const buff = e.empowerTimer > 0 ? 1.2 : 1;
          this.damageBoundary(e.attackDamage * buff * (seedAlive ? 1.15 : 1), e.name);
          this.addFx('hit', e.x, e.y - 10, { r: 8, color: '#a63b2a', ttl: 0.25 });
        }
      }
      if (this.state !== 'running') return;
    }
  }

  private eliteBufferPulse(e: Enemy, dt: number): void {
    e.hastePulse -= dt;
    if (e.hastePulse > 0) return;
    e.hastePulse = 5;
    for (const ally of this.enemies) {
      if (ally === e || ally.hp <= 0 || ally.isCore) continue;
      if (dist2(ally.x, ally.y, e.x, e.y) <= 110 * 110) {
        ally.empowerTimer = 4;
        ally.hasteTimer = 2;
      }
    }
    this.addFx('ring', e.x, e.y, { r: 90, color: '#c9913a', ttl: 0.5 });
  }

  private eliteCorruptSpawn(e: Enemy, dt: number): void {
    e.seedTimer -= dt;
    if (e.seedTimer > 0) return;
    e.seedTimer = 6;
    const seeds = this.enemies.filter((x) => x.kind === 'corrupt_seed' && x.hp > 0).length;
    if (seeds >= 2) return;
    this.spawnEnemy('corrupt_seed', { summoned: true, x: 80 + this.rng() * (DESIGN_W - 160), y: 236 });
    this.addFx('ring', e.x, e.y, { r: 40, color: '#7a4a7a', ttl: 0.4 });
  }

  private bossSummon(boss: Enemy): void {
    if (boss.kind === 'boss_suipu') {
      const adds = this.enemies.filter((e) => e.isBossAdd && e.hp > 0 && !e.isCore).length;
      if (adds >= 6) return;
      for (const dx of [-52, 52]) {
        this.spawnEnemy('melee', { summoned: true, x: clamp(boss.x + dx, 40, DESIGN_W - 40), y: boss.y + 24 });
      }
      this.addFx('ring', boss.x, boss.y, { r: 70, color: '#8b2f2f', ttl: 0.5 });
    } else if (boss.kind === 'boss_mujie') {
      const roots = this.enemies.filter((e) => e.kind === 'boss_root' && e.hp > 0).length;
      if (roots >= 4) return;
      for (const dx of [-64, 64]) {
        this.spawnEnemy('boss_root', { summoned: true, x: clamp(boss.x + dx + (this.rng() - 0.5) * 40, 50, DESIGN_W - 50), y: 214 });
      }
      this.addFx('ring', boss.x, boss.y, { r: 70, color: '#8b2f2f', ttl: 0.5 });
    } else if (boss.kind === 'boss_yuanshi') {
      const seeds = this.enemies.filter((e) => e.kind === 'corrupt_seed' && e.hp > 0).length;
      if (seeds >= 3) return;
      for (const dx of [-70, 70]) {
        this.spawnEnemy('corrupt_seed', {
          summoned: true,
          x: clamp(boss.x + dx + (this.rng() - 0.5) * 50, 50, DESIGN_W - 50),
          y: 238,
        });
      }
      this.addFx('ring', boss.x, boss.y, { r: 70, color: '#7a4a7a', ttl: 0.5 });
    }
  }

  private resolveEnemyAttack(e: Enemy): void {
    const seedAlive = this.enemies.some((s) => s.kind === 'corrupt_seed' && s.hp > 0);
    let dmg = e.attackDamage;
    if (e.boss && e.phase2) dmg *= 1.25;
    if (e.empowerTimer > 0) dmg *= 1.2;
    if (!e.boss && !e.elite && seedAlive) dmg *= 1.15;
    if (e.boss && e.phase2) {
      const core = this.enemies.find((x) => x.isCore && x.hp > 0);
      if (core) {
        dmg += 35;
        core.hp = 0;
        core.splitDone = true;
        this.addFx('poof', core.x, core.y, { r: 24, color: '#a63b2a', ttl: 0.4 });
      }
    }
    this.damageBoundary(dmg, e.name);
    this.addFx('hit', e.x, e.y - 20, { r: 14, color: '#a63b2a', ttl: 0.35 });
  }

  // ------------------------------ 玩家攻击 ------------------------------

  private critChance(): number {
    return clamp(BASE_CRIT + 0.03 * this.layerOf('ruiguang') + this.mods.critChancePct / 100, 0, 1);
  }

  private critMult(): number {
    return CRIT_DAMAGE + this.mods.critDmgPct / 100;
  }

  private addEnergy(amount: number): void {
    if (amount <= 0 || this.state !== 'running') return;
    const gain = 1 + 0.04 * this.layerOf('junlian') + this.mods.energyGainPct / 100;
    const scaled = amount * gain;
    let remain = scaled;
    if (this.energyThisSecond + remain > 4) remain = Math.max(0, 4 - this.energyThisSecond);
    if (remain <= 0) return;
    this.energyThisSecond += remain;
    this.energy = Math.min(ULT_COST, this.energy + remain);
  }

  private tickFocus(dt: number): void {
    if (this.focusId === null) return;
    this.focusTimer -= dt;
    if (this.focusTimer <= 0) {
      this.focusId = null;
      this.focusTimer = 0;
    }
  }

  private setFocus(id: number): void {
    this.focusId = id;
    this.focusTimer = FOCUS_DURATION;
    const e = this.enemyById(id);
    if (e) this.addFx('ring', e.x, e.y, { r: 20, color: '#c9913a', ttl: 0.35 });
  }

  private setFocusKeepTimer(id: number): void {
    // 手动切换集火不延长既有时间（仅死亡转移时至少保留 2 秒）
    this.focusId = id;
  }

  private enemyById(id: number | null): Enemy | undefined {
    if (id === null) return undefined;
    return this.enemies.find((e) => e.id === id && e.hp > 0);
  }

  private aliveEnemies(): Enemy[] {
    return this.enemies.filter((e) => e.hp > 0);
  }

  private pickTarget(): Enemy | null {
    const focus = this.enemyById(this.focusId);
    if (focus) return focus;
    let best: Enemy | null = null;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (!best || e.y < best.y || (e.y === best.y && e.id < best.id)) best = e;
    }
    return best;
  }

  private nearestEnemiesTo(x: number, y: number, count: number, radiusPx: number, excludeIds?: Set<number>): Enemy[] {
    const r2 = radiusPx * radiusPx;
    return this.enemies
      .filter((e) => e.hp > 0 && !(excludeIds && excludeIds.has(e.id)) && dist2(e.x, e.y, x, y) <= r2)
      .sort((a, b) => dist2(a.x, a.y, x, y) - dist2(b.x, b.y, x, y) || a.id - b.id)
      .slice(0, count);
  }

  private tryTriggerLianyin(newTarget: Enemy): void {
    if (!this.tricks.has('lianyin') || this.lianyinCd > 0) return;
    this.lianyinCd = 2;
    const hits = [newTarget, ...this.nearestEnemiesTo(newTarget.x, newTarget.y, 2, 0.14 * DESIGN_W, new Set([newTarget.id]))];
    for (const t of hits) {
      this.dealDamage(t, 25, { source: 'trick', canCrit: false, noEnergy: true });
      this.addFx('line', newTarget.x, newTarget.y, { x2: t.x, y2: t.y, color: '#3c8a78', ttl: 0.28 });
    }
  }

  private tickPaper(dt: number): void {
    this.paperTimer -= dt;
    if (this.paperTimer > 0) return;
    this.paperTimer += PAPER_INTERVAL;
    if (this.paperTimer < 0) this.paperTimer = PAPER_INTERVAL;
    const target = this.pickTarget();
    if (!target) return;
    const r = this.dealDamage(target, PAPER_DAMAGE, { source: 'paper', canCrit: true });
    if (r.hit) {
      this.addEnergy(0.5);
      this.addFx('line', FIELD.playerX, FIELD.playerY + 20, { x2: target.x, y2: target.y, color: '#c9913a', ttl: 0.16 });
      if (this.state !== 'running') return;
    }
  }

  private intervalReductionPct(bodyId: string): number {
    let pct = 4 * this.layerOf('sujian') + this.mods.intervalPct;
    const b = this.bodies[bodyId];
    if (b) {
      if (bodyId === 'summon_01') pct += 8 * b.skill;
      if (bodyId === 'shoot_03' || bodyId === 'shoot_04') pct += 8 * b.skill;
    }
    if (this.ultHuiyuTimer > 0) pct += 12;
    if (this.ultZhenyaoTimer > 0 && SUMMON_BODY_IDS.has(bodyId)) pct += 20;
    return Math.min(pct, 45);
  }

  private bodyInterval(bodyId: string): number {
    const base = BODY_DEFS[bodyId].baseInterval;
    const pct = this.intervalReductionPct(bodyId);
    return Math.max(base * MIN_INTERVAL_RATIO, base * (1 - pct / 100));
  }

  private tickMainSource(dt: number): void {
    // 符灵卫：每 3 秒冲锋（独立计时，不重置普攻间隔）
    if (this.mainId === 'summon_02' && this.mainEvolved()) {
      this.guardChargeTimer -= dt;
      if (this.guardChargeTimer <= 0) {
        this.guardChargeTimer += 0.5;
        this.guardChargeTimer = 3.0;
        if (this.performGuardCharge()) {
          this.addEnergy(1);
          this.tryFireYuwei();
          if (this.state !== 'running') return;
        }
      }
    }

    const key = this.mainId;
    if (this.bodyTimers[key] === undefined) this.bodyTimers[key] = 0;
    this.bodyTimers[key] -= dt;
    if (this.bodyTimers[key] > 0) return;
    const interval = this.bodyInterval(this.mainId);
    this.bodyTimers[key] += interval;
    if (this.bodyTimers[key] < 0) this.bodyTimers[key] = interval;

    const evolved = this.mainEvolved();
    const synth = this.synthId;
    let hit = false;
    if (this.mainId === 'shoot_01') {
      hit = this.fireShoot01(evolved);
      if (this.state === 'running' && synth && SYNTH_FORMS[synth].partnerId === 'shoot_05') {
        hit = this.fireShoot05(true, synth) || hit;
      }
    } else if (this.mainId === 'shoot_02') {
      hit = this.fireShoot02(evolved);
      if (this.state === 'running' && synth && SYNTH_FORMS[synth].partnerId === 'shoot_05') {
        hit = this.fireShoot05(true, synth) || hit;
      }
    } else if (this.mainId === 'shoot_03') {
      hit = this.fireShoot03(evolved);
      if (this.state === 'running' && synth && SYNTH_FORMS[synth].partnerId === 'shoot_05') {
        hit = this.fireShoot05(true, synth) || hit;
      }
    } else if (this.mainId === 'shoot_04') {
      hit = this.fireShoot04(evolved);
      if (this.state === 'running' && synth && SYNTH_FORMS[synth].partnerId === 'shoot_05') {
        hit = this.fireShoot05(true, synth) || hit;
      }
    } else if (this.mainId === 'summon_01') {
      hit = this.fireSummon01(synth === 'synth_array');
    } else if (this.mainId === 'summon_02') {
      hit = this.fireSummon02(synth === 'synth_guard');
    }
    if (this.state !== 'running') return;
    if (hit) {
      this.addEnergy(1);
      this.tryFireYuwei();
    }
  }

  private tickPartnerSource(dt: number): void {
    // 贯星符矢作为独立搭档时（未合成）单独施放；合成后并入主修攻击流程
    if (this.synthId || !this.bodies.shoot_05) return;
    if (this.partnerId() !== 'shoot_05') {
      // 理论上只有飞引主修的搭档是贯星
      return;
    }
    this.partnerTimer -= dt;
    if (this.partnerTimer > 0) return;
    const interval = this.bodyInterval('shoot_05');
    this.partnerTimer += interval;
    if (this.partnerTimer < 0) this.partnerTimer = interval;
    const hit = this.fireShoot05(false, null);
    if (this.state !== 'running') return;
    if (hit) {
      this.addEnergy(1);
      this.tryFireYuwei();
    }
  }

  private tryFireYuwei(): void {
    if (!this.yuweiPending || this.yuweiCd > 0) return;
    this.yuweiPending = false;
    this.yuweiCd = 3;
    const targets = this.nearestEnemiesTo(this.yuweiX, this.yuweiY, 2, 0.15 * DESIGN_W).slice(0, 2);
    for (const t of targets) {
      this.dealDamage(t, 30, { source: 'trick', canCrit: false, noEnergy: true });
    }
    this.addFx('ring', this.yuweiX, this.yuweiY, { r: 0.15 * DESIGN_W, color: '#c9913a', ttl: 0.4 });
  }

  // ---- 散羽符箭 ----
  private fireShoot01(evolved: boolean): boolean {
    const b = this.bodies.shoot_01;
    const core = b.core;
    const skill = b.skill;
    const primary = this.pickTarget();
    if (!primary) return false;
    let hitAny = false;
    const fxColor = '#b64a34';
    if (!evolved) {
      const mainTargets = [primary, ...this.nearestEnemiesTo(primary.x, primary.y, skill, 0.3 * DESIGN_W, new Set([primary.id]))];
      for (const t of mainTargets) {
        const r = this.dealDamage(t, 45, { source: 'body', bodyId: 'shoot_01', canCrit: true });
        hitAny = hitAny || r.hit;
        this.addFx('line', DESIGN_W / 2, 150, { x2: t.x, y2: t.y, color: fxColor, ttl: 0.15 });
      }
      if (this.state !== 'running') return hitAny;
      const featherCount = 2 + (core >= 1 ? 1 : 0);
      const featherBase = 20 * (core >= 2 ? 1.25 : 1);
      const others = this.nearestEnemiesTo(primary.x, primary.y, featherCount, 0.32 * DESIGN_W, new Set([primary.id]));
      for (const t of others) {
        const r = this.dealDamage(t, featherBase, { source: 'body', bodyId: 'shoot_01', canCrit: true });
        hitAny = hitAny || r.hit;
        this.addFx('line', primary.x, primary.y, { x2: t.x, y2: t.y, color: '#d9a05a', ttl: 0.2 });
        if (core >= 5) this.dealDamage(t, featherBase * 0.6, { source: 'body', bodyId: 'shoot_01', canCrit: true });
      }
      return hitAny;
    }
    const targets = this.aliveEnemies().sort((a, c) => a.y - c.y || a.id - c.id);
    if (targets.length === 0) return false;
    const featherBase = 20 * (core >= 4 ? 1.15 : 1);
    for (let i = 0; i < 6; i++) {
      const t = targets[i % targets.length];
      if (t.hp <= 0) continue;
      const r = this.dealDamage(t, featherBase, { source: 'body', bodyId: 'shoot_01', canCrit: true });
      hitAny = hitAny || r.hit;
      this.addFx('line', DESIGN_W / 2, 160 + i * 14, { x2: t.x, y2: t.y, color: i % 2 ? fxColor : '#d9a05a', ttl: 0.18 });
      if (core >= 5 && t.hp > 0) this.dealDamage(t, featherBase * 0.6, { source: 'body', bodyId: 'shoot_01', canCrit: true });
      if (this.state !== 'running') return hitAny;
    }
    return hitAny;
  }

  // ---- 凝霜符 ----
  private applyChill(e: Enemy): void {
    if (e.hp <= 0 || e.frozenTimer > 0) return;
    const b = this.bodies.shoot_02;
    const skill = b ? b.skill : 0;
    const retention = 3 + 0.5 * skill;
    if (e.chillTimer <= 0) e.chill = 0;
    e.chill += 1;
    e.chillTimer = Math.max(e.chillTimer, retention);
    if (e.chill >= 3) {
      e.chill = 0;
      const dur = e.boss ? 0.2 : e.elite ? 0.4 : 0.8;
      e.frozenTimer = Math.max(e.frozenTimer, dur);
      this.addFx('ring', e.x, e.y, { r: e.r + 8, color: '#6fa3c7', ttl: 0.45 });
    }
  }

  private fireShoot02(evolved: boolean): boolean {
    const b = this.bodies.shoot_02;
    const primary = this.pickTarget();
    if (!primary) return false;
    const dmg = evolved ? 40 : 35;
    const r = this.dealDamage(primary, dmg, { source: 'body', bodyId: 'shoot_02', canCrit: true });
    this.addFx('line', DESIGN_W / 2, 150, { x2: primary.x, y2: primary.y, color: '#3f6f9c', ttl: 0.2 });
    if (primary.hp > 0) this.applyChill(primary);
    // 机巧（寒息续时）已在 applyChill 内按层数生效
    return r.hit;
  }

  // ---- 焚炎符 ----
  private applyBurn(e: Enemy, dps: number, noSpread = false): void {
    if (e.hp <= 0) return;
    e.burnDps = dps;
    e.burnTimer = 3;
    e.burnNoSpread = noSpread;
    e.burnCrit = this.rng() < this.critChance();
    if (e.burnTick > 0.5) e.burnTick = 0.5;
  }

  private fireShoot03(evolved: boolean): boolean {
    const b = this.bodies.shoot_03;
    const core = b.core;
    const primary = this.pickTarget();
    if (!primary) return false;
    const wasBurning = primary.burnTimer > 0;
    const r = this.dealDamage(primary, 30, { source: 'body', bodyId: 'shoot_03', canCrit: true });
    if (primary.hp > 0) this.applyBurn(primary, 18 * (core >= 2 ? 1.15 : 1));
    this.addFx('line', DESIGN_W / 2, 150, { x2: primary.x, y2: primary.y, color: '#c65a2e', ttl: 0.18 });
    if (this.state !== 'running') return r.hit;
    const castCount = (this.attackCounts.shoot_03 || 0) + 1;
    this.attackCounts.shoot_03 = castCount;
    if (evolved && castCount % 3 === 0 && primary.hp > 0) {
      const ignite = 40 + (core >= 4 ? 15 : 0);
      if (this.state !== 'running') return hitAny;
      if (primary.hp > 0) this.dealDamage(primary, ignite, { source: 'body', bodyId: 'shoot_03', canCrit: false });
      this.addFx('ring', primary.x, primary.y, { r: 30, color: '#c65a2e', ttl: 0.35 });
      if (this.state !== 'running') return r.hit;
      const spreadTargets = this.nearestEnemiesTo(primary.x, primary.y, 2, 0.22 * DESIGN_W, new Set([primary.id]));
      const burnDps = 18 * (core >= 2 ? 1.15 : 1);
      for (const t of spreadTargets) this.applyBurn(t, burnDps, true);
      if (core >= 5 && wasBurning && primary.hp > 0) {
        this.dealDamage(primary, 30, { source: 'body', bodyId: 'shoot_03', canCrit: false });
      }
    }
    return r.hit;
  }

  // ---- 奔雷符 ----
  private fireShoot04(evolved: boolean): boolean {
    const b = this.bodies.shoot_04;
    const core = b.core;
    const castCount = (this.attackCounts.shoot_04 || 0) + 1;
    this.attackCounts.shoot_04 = castCount;
    const strengthened = evolved && castCount % 3 === 0;
    let primary = this.pickTarget();
    if (!primary) return false;
    let markedTarget: Enemy | null = null;
    if (strengthened) {
      const marked = this.enemies
        .filter((e) => e.hp > 0 && e.starMark > 0)
        .sort((a, c) => c.starMark - a.starMark)[0];
      if (marked) {
        primary = marked;
        markedTarget = marked;
      } else if (core >= 0) {
        const ranged = this.enemies.filter((e) => e.hp > 0 && e.kind === 'ranged').sort((a, c) => a.y - c.y)[0];
        if (ranged && !this.enemyById(this.focusId)) primary = ranged;
      }
    }
    let hitAny = false;
    const primaryDmg = 40 * (core >= 2 ? 1.1 : 1);
    const jumpDmg = strengthened ? 20 * (core >= 4 ? 1.15 : 1) : 20;
    const echoDmg = 40 * (core >= 4 ? 1.15 : 1);
    const r0 = this.dealDamage(primary, primaryDmg, { source: 'body', bodyId: 'shoot_04', canCrit: true });
    hitAny = hitAny || r0.hit;
    this.addFx('line', DESIGN_W / 2, 150, { x2: primary.x, y2: primary.y, color: '#3f6f9c', ttl: 0.2 });
    if (this.state !== 'running') return hitAny;
    if (strengthened && markedTarget && markedTarget.hp > 0) {
      this.dealDamage(markedTarget, 40, { source: 'body', bodyId: 'shoot_04', canCrit: false });
      markedTarget.starMark = 0;
      this.addFx('ring', markedTarget.x, markedTarget.y, { r: 34, color: '#c9913a', ttl: 0.4 });
      if (this.state !== 'running') return hitAny;
    }
    const jumps = strengthened ? 3 + (core >= 5 ? 1 : 0) : 2 + (core >= 1 ? 1 : 0);
    let targetsPool = this.aliveEnemies().filter((e) => e.id !== primary.id);
    // 强化雷链：可回击初始目标一次 40%P；普通链不重复命中同敌
    if (strengthened) {
      if (primary.hp > 0) {
        const rEcho = this.dealDamage(primary, echoDmg, { source: 'body', bodyId: 'shoot_04', canCrit: true });
        hitAny = hitAny || rEcho.hit;
        this.addFx('line', primary.x, primary.y + 30, { x2: primary.x, y2: primary.y, color: '#6fa3c7', ttl: 0.25 });
        if (this.state !== 'running') return hitAny;
      }
    }
    targetsPool = targetsPool.sort((a, c) => dist2(a.x, a.y, primary!.x, primary!.y) - dist2(c.x, c.y, primary!.x, primary!.y));
    let prev = primary;
    const used = new Set<number>([primary.id]);
    let hits = 1; // primary
    if (strengthened) hits += 1; // echo
    const cap = strengthened ? (core >= 5 ? 7 : 6) : 999;
    for (let i = 0; i < jumps && targetsPool.length > 0 && hits < cap; i++) {
      const t = targetsPool.shift() as Enemy;
      if (t.hp <= 0) continue;
      const r = this.dealDamage(t, jumpDmg, { source: 'body', bodyId: 'shoot_04', canCrit: true });
      hitAny = hitAny || r.hit;
      hits += 1;
      this.addFx('line', prev.x, prev.y, { x2: t.x, y2: t.y, color: '#6fa3c7', ttl: 0.22 });
      prev = t;
      used.add(t.id);
      if (this.state !== 'running') return hitAny;
    }
    return hitAny;
  }

  // ---- 贯星符矢（搭档 / 合成形态副武器） ----
  private fireShoot05(evolved: boolean, synthId: string | null): boolean {
    const b = this.bodies.shoot_05;
    if (!b) return false;
    const core = b.core;
    const skill = b.skill;
    const primary = this.pickTarget();
    if (!primary) return false;
    let hitAny = false;
    const radius = 0.16 * DESIGN_W * (1 + 0.1 * skill);
    const targets = [primary, ...this.nearestEnemiesTo(primary.x, primary.y, 2, radius, new Set([primary.id]))];
    let frostUsed = 0;
    let fireUsed = 0;
    for (const t of targets) {
      const wasFrozen = t.frozenTimer > 0;
      const wasBurning = t.burnTimer > 0;
      const r = this.dealDamage(t, 100, { source: 'body', bodyId: 'shoot_05', canCrit: true });
      hitAny = hitAny || r.hit;
      if (this.state !== 'running') return hitAny;
      // 合成形态融合行为
      if (synthId === 'synth_frost' && wasFrozen && t.hp > 0 && frostUsed < 2) {
        frostUsed += 1;
        t.shatterCd = 0;
        this.dealDamage(t, 40, { source: 'synth', bodyId: 'shoot_02', canCrit: false });
        this.addFx('ring', t.x, t.y, { r: 24, color: '#6fa3c7', ttl: 0.35 });
        if (this.state !== 'running') return hitAny;
      }
      if (synthId === 'synth_fire' && wasBurning && t.hp > 0 && fireUsed < 3 && t.starFireCd <= 0) {
        fireUsed += 1;
        t.starFireCd = 2;
        this.dealDamage(t, 40, { source: 'synth', bodyId: 'shoot_03', canCrit: false });
        this.addFx('ring', t.x, t.y, { r: 24, color: '#c65a2e', ttl: 0.35 });
        if (this.state !== 'running') return hitAny;
      }
    }
    this.addFx('line', primary.x, Math.min(DESIGN_H - 30, primary.y + 120), { x2: primary.x, y2: primary.y, color: '#3f6f9c', ttl: 0.28 });
    if (this.state !== 'running') return hitAny;
    if (core >= 1 && primary.hp > 0) {
      this.dealDamage(primary, core >= 2 ? 60 : 50, { source: 'body', bodyId: 'shoot_05', canCrit: true });
    } else if (core >= 1) {
      const t = targets.find((x) => x.hp > 0);
      if (t) this.dealDamage(t, core >= 2 ? 60 : 50, { source: 'body', bodyId: 'shoot_05', canCrit: true });
    }
    if (core >= 3 && primary.hp > 0) {
      const maxTrails = core >= 5 ? 3 : 2;
      while (this.trails.length >= maxTrails) this.trails.shift();
      this.trails.push({
        x: primary.x,
        y: primary.y,
        r: 0.14 * DESIGN_W,
        dps: 20 + (core >= 4 ? 5 : 0),
        collapse: core >= 5 ? 50 : 40,
        ttl: 3,
        tick: 0,
        color: '#3f6f9c',
      });
    }
    // 合成融合：羽星归路符
    if (synthId === 'synth_feather' && targets.length >= 3) {
      const extra = this.nearestEnemiesTo(primary.x, primary.y, 3, 0.4 * DESIGN_W);
      for (const t of extra) {
        if (t.hp <= 0) continue;
        const r = this.dealDamage(t, 15, { source: 'synth', bodyId: 'shoot_01', canCrit: false });
        hitAny = hitAny || r.hit;
      }
      this.addFx('ring', primary.x, primary.y, { r: 52, color: '#c9913a', ttl: 0.4 });
    }
    // 合成融合：惊雷引星符 —— 标记最先命中的精英或 Boss
    if (synthId === 'synth_thunder') {
      for (const t of targets) {
        if (t.hp > 0 && (t.elite || t.boss)) {
          t.starMark = 4;
          this.addFx('ring', t.x, t.y, { r: t.r + 12, color: '#c9913a', ttl: 0.5 });
          break;
        }
      }
    }
    return hitAny;
  }

  // ---- 镇符台 ----
  private fireSummon01(synth: boolean): boolean {
    const b = this.bodies.summon_01;
    const core = b.core;
    const primary = this.pickTarget();
    if (!primary) return false;
    let hitAny = false;
    const evolved = core >= 3;
    const dmg = 45;
    hitAny = this.dealDamage(primary, dmg, { source: 'body', bodyId: 'summon_01', canCrit: true }).hit || hitAny;
    this.addFx('line', DESIGN_W / 2, 150, { x2: primary.x, y2: primary.y, color: '#2f7d6a', ttl: 0.18 });
    if (this.state !== 'running') return hitAny;

    const mainCount = (this.attackCounts.main_platform || 0) + 1;
    this.attackCounts.main_platform = mainCount;
    const heavyEvery = evolved ? 4 : 5;
    if (core >= 1 && mainCount % heavyEvery === 0 && primary.hp > 0) {
      const heavy = core >= 5 ? 45 : core >= 2 ? 35 : 25;
      hitAny = this.dealDamage(primary, heavy, { source: 'body', bodyId: 'summon_01', canCrit: true }).hit || hitAny;
      this.addFx('ring', primary.x, primary.y, { r: 26, color: '#c9913a', ttl: 0.3 });
    }
    if (this.state !== 'running') return hitAny;
    if (evolved) {
      const subTarget = this.pickTarget();
      if (subTarget) {
        const subDmg = dmg * (core >= 4 ? 0.7 : 0.6);
        hitAny = this.dealDamage(subTarget, subDmg, { source: 'body', bodyId: 'summon_01', canCrit: true }).hit || hitAny;
        const subCount = (this.attackCounts.sub_platform || 0) + 1;
        this.attackCounts.sub_platform = subCount;
        if (core >= 1 && subCount % 4 === 0 && subTarget.hp > 0) {
          const heavy = core >= 5 ? 45 : core >= 2 ? 35 : 25;
          this.dealDamage(subTarget, heavy, { source: 'body', bodyId: 'summon_01', canCrit: true });
        }
        this.addFx('line', DESIGN_W / 2 + 60, 150, { x2: subTarget.x, y2: subTarget.y, color: '#5aa78f', ttl: 0.16 });
      }
    }
    if (this.state !== 'running') return hitAny;
    if (synth && mainCount % 5 === 0 && this.shockCd <= 0) {
      this.shockCd = 2;
      const waveTargets = [primary, ...this.nearestEnemiesTo(primary.x, primary.y, 2, 0.2 * DESIGN_W, new Set([primary.id]))];
      for (const t of waveTargets) {
        if (t.hp <= 0) continue;
        this.dealDamage(t, 30, { source: 'synth', bodyId: 'summon_01', canCrit: false });
      }
      this.addFx('ring', primary.x, primary.y, { r: 70, color: '#c9913a', ttl: 0.45 });
    }
    return hitAny;
  }

  // ---- 符灵卫 ----
  private knockback(e: Enemy, amount: number): void {
    if (e.boss || e.isCore || e.kind === 'boss_root' || e.kind === 'corrupt_seed') return;
    if (e.elite) amount *= 0.4;
    e.y = Math.min(FIELD.spawnY, e.y + amount);
  }

  private fireSummon02(synth: boolean): boolean {
    const b = this.bodies.summon_02;
    const core = b.core;
    const primary = this.pickTarget();
    if (!primary) return false;
    const dmg = 55 * (core >= 2 ? 1.1 : 1);
    const r = this.dealDamage(primary, dmg, { source: 'body', bodyId: 'summon_02', canCrit: true });
    if (core >= 1) this.knockback(primary, 8);
    this.addFx('line', DESIGN_W / 2, 150, { x2: primary.x, y2: primary.y, color: '#2f7d6a', ttl: 0.18 });
    void synth;
    return r.hit;
  }

  private performGuardCharge(): boolean {
    const b = this.bodies.summon_02;
    const core = b.core;
    const primary = this.pickTarget();
    if (!primary) return false;
    const dmg = 55 * (core >= 4 ? 1.15 : 1);
    let hitAny = false;
    const r = this.dealDamage(primary, dmg, { source: 'body', bodyId: 'summon_02', canCrit: true });
    hitAny = r.hit;
    this.knockback(primary, 12);
    this.addFx('line', DESIGN_W / 2, 130, { x2: primary.x, y2: primary.y, color: '#2f7d6a', ttl: 0.3 });
    this.addFx('ring', primary.x, primary.y, { r: 26, color: '#2f7d6a', ttl: 0.35 });
    if (this.state !== 'running') return hitAny;
    if (core >= 5) {
      const second = this.nearestEnemiesTo(primary.x, primary.y, 1, 0.24 * DESIGN_W, new Set([primary.id]))[0];
      if (second) {
        const r2 = this.dealDamage(second, dmg, { source: 'body', bodyId: 'summon_02', canCrit: true });
        hitAny = hitAny || r2.hit;
        this.addFx('line', primary.x, primary.y, { x2: second.x, y2: second.y, color: '#5aa78f', ttl: 0.25 });
      }
    }
    if (this.synthId === 'synth_guard' && this.auraActive()) {
      const waveRadius = 0.16 * DESIGN_W * (1 + 0.1 * b.skill);
      const waveTargets = [primary, ...this.nearestEnemiesTo(primary.x, primary.y, 2, waveRadius, new Set([primary.id]))];
      for (const t of waveTargets) {
        if (t.hp <= 0) continue;
        this.dealDamage(t, 35, { source: 'synth', bodyId: 'summon_02', canCrit: false });
      }
      this.addFx('ring', primary.x, primary.y, { r: waveRadius, color: '#2f7d6a', ttl: 0.4 });
    }
    return hitAny;
  }

  // ---- 封灵法阵（含合成形态） ----
  private tickAura(dt: number): void {
    if (!this.auraActive()) return;
    if (this.auraEnergyTimer > 0) this.auraEnergyTimer = Math.max(0, this.auraEnergyTimer - dt);
    this.auraTimer -= dt;
    if (this.auraTimer > 0) return;
    this.auraTimer += 0.5;
    if (this.auraTimer < 0) this.auraTimer = 0.5;
    const b = this.bodies.summon_03;
    if (!b) return;
    const core = b.core;
    const radius = this.auraRadius();
    const cx = DESIGN_W / 2;
    const cy = 380;
    let hitAny = false;
    const snapshot = [...this.enemies];
    for (const e of snapshot) {
      if (e.hp <= 0) continue;
      if (dist2(e.x, e.y, cx, cy) > radius * radius) continue;
      if (!e.elite && !e.boss && !e.isCore && e.kind !== 'boss_root' && e.kind !== 'corrupt_seed') {
        e.slowPct = Math.max(e.slowTimer > 0 ? e.slowPct : 0, 20);
        e.slowTimer = Math.max(e.slowTimer, 0.6);
      }
      this.dealDamage(e, 7.5, { source: 'body', bodyId: 'summon_03', canCrit: false });
      if (this.state !== 'running') return;
      if (e.hp <= 0) continue;
      hitAny = true;
      e.sealCount += 1;
      if (e.sealCount % 3 === 0 && core >= 1) {
        if (core >= 3) {
          if (e.sealBurstCd <= 0) {
            e.sealBurstCd = 2;
            this.dealDamage(e, core >= 4 ? 70 : 60, { source: 'body', bodyId: 'summon_03', canCrit: false });
            this.addFx('ring', e.x, e.y, { r: 28, color: '#2f7d6a', ttl: 0.3 });
          }
        } else {
          this.dealDamage(e, core >= 2 ? 25 : 20, { source: 'body', bodyId: 'summon_03', canCrit: false });
        }
        if (this.state !== 'running') return;
      }
    }
    if (hitAny) {
      this.addFx('ring', cx, cy, { r: radius, color: '#2f7d6a', ttl: 0.3 });
      if (this.auraEnergyTimer <= 0) {
        this.auraEnergyTimer = 0.5;
        this.addEnergy(0.5);
      }
    }
  }

  private tickTrails(dt: number): void {
    if (this.trails.length === 0) return;
    for (const tr of this.trails) {
      tr.ttl -= dt;
      tr.tick += dt;
      if (tr.tick >= 1) {
        tr.tick -= 1;
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (dist2(e.x, e.y, tr.x, tr.y) <= tr.r * tr.r) {
            this.dealDamage(e, tr.dps, { source: 'zone', bodyId: 'shoot_05', canCrit: false });
            if (this.state !== 'running') return;
          }
        }
      }
      if (tr.ttl <= 0) {
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (dist2(e.x, e.y, tr.x, tr.y) <= tr.r * tr.r) {
            this.dealDamage(e, tr.collapse, { source: 'zone', bodyId: 'shoot_05', canCrit: false });
            if (this.state !== 'running') return;
          }
        }
        tr.ttl = -999;
      }
    }
    this.trails = this.trails.filter((t) => t.ttl > 0);
  }

  private tickDingfuZones(dt: number): void {
    if (this.dingfuZones.length === 0) return;
    for (const z of this.dingfuZones) {
      z.ttl -= dt;
      z.tick += dt;
      if (z.tick >= 0.5) {
        z.tick -= 0.5;
        for (const e of [...this.enemies]) {
          if (e.hp <= 0) continue;
          if (dist2(e.x, e.y, z.x, z.y) <= z.r * z.r) {
            if (!e.elite && !e.boss && !e.isCore) {
              e.slowPct = Math.max(e.slowTimer > 0 ? e.slowPct : 0, 15);
              e.slowTimer = Math.max(e.slowTimer, 0.6);
            }
            this.dealDamage(e, 10, { source: 'trick', canCrit: false, noEnergy: true });
            if (this.state !== 'running') return;
          }
        }
      }
    }
    this.dingfuZones = this.dingfuZones.filter((z) => z.ttl > 0);
  }

  // ------------------------------ 伤害结算 ------------------------------

  private dealDamage(
    target: Enemy,
    base: number,
    opts: {
      source: 'paper' | 'body' | 'ult' | 'trick' | 'synth' | 'zone' | 'dot';
      bodyId?: string;
      canCrit?: boolean;
      noEnergy?: boolean;
      fixedCrit?: boolean;
      bonusPct?: number;
    },
  ): { hit: boolean; crit: boolean; dealt: number } {
    if (!target || target.hp <= 0 || this.state !== 'running') return { hit: false, crit: false, dealt: 0 };
    const canCrit = !!opts.canCrit;
    const crit = opts.fixedCrit ? true : canCrit && this.rng() < this.critChance();

    let generalPct = 5 * this.layerOf('weineng') + this.mods.allDmgPct + this.mods.codexAllDmgPct;
    if (this.ultYuweiTimer > 0) generalPct += 6 * this.layerOf('yuwei');
    let bodyPct = 0;
    if (opts.bodyId) {
      const b = this.bodies[opts.bodyId];
      if (b) bodyPct += 12 * b.power;
      bodyPct += this.mods.bodyDmgPct[opts.bodyId] || 0;
    }
    let tempPct = opts.bonusPct || 0;
    if (this.ultZhenyaoTimer > 0 && opts.bodyId && SUMMON_BODY_IDS.has(opts.bodyId)) tempPct += 25;
    let elitePct = 0;
    if ((target.elite || target.boss) && opts.source !== 'ult') {
      elitePct += 4 * this.layerOf('pozhang') + this.mods.eliteBossPct;
    }
    let vuln = 0;
    if (this.focusId === target.id) vuln += FOCUS_VULN_PCT;
    if (target.vulnTimer > 0) vuln += DINGFU_VULN_PCT;
    vuln = Math.min(MAX_VULN, vuln);

    let dmg = base * (1 + (generalPct + bodyPct + tempPct) / 100) * (1 + elitePct / 100) * (1 + vuln / 100);
    if (opts.source === 'ult') dmg *= 1 + this.mods.ultDmgPct / 100;
    if (crit) dmg *= this.critMult();
    if (target.kind === 'elite_shield' && !target.exposed) dmg *= 0.5;

    dmg = Math.max(0, Math.round(dmg * 10) / 10);
    if (dmg <= 0) return { hit: true, crit, dealt: 0 };
    target.hp -= dmg;
    target.hitFlash = 0.12;
    if (opts.source !== 'dot') this.emitSfx(crit ? 'crit' : 'hit');

    if (dmg >= 30 || crit) {
      this.addFx('floater', target.x + (this.rng() - 0.5) * 18, target.y + 12, {
        text: crit ? `${Math.round(dmg)}!` : `${Math.round(dmg)}`,
        color: crit ? '#d9742a' : '#f7efe0',
        ttl: 0.55,
        vy: 46,
      });
    }

    if (target.hp <= 0) {
      target.hp = 0;
      this.onEnemyDeath(target);
      return { hit: true, crit, dealt: dmg };
    }
    // Boss 50% 进入二阶段
    if (target.boss && !target.phase2 && target.hp <= target.maxHp * 0.5) {
      target.phase2 = true;
      this.emitSfx('boss_phase');
      target.attackTimer = Math.min(target.attackTimer, 1.8);
      target.spawnInterval = Math.max(8, target.spawnInterval - 3);
      const sc = levelScaling(this.scaleLevel);
      if (target.kind === 'boss_suipu') {
        this.spawnEnemy('boss_core', {
          name: '聚符核',
          coreHp: 600,
          coreTime: 4,
          coreVolley: 90,
          x: DESIGN_W / 2,
          y: 360,
        });
        this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 50, {
          text: '碎符·聚核',
          sub: '集火聚符核可阻止齐射',
          color: '#8b2f2f',
          ttl: 1.4,
        });
      } else if (target.kind === 'boss_mujie') {
        this.spawnEnemy('boss_core', {
          name: '木契结',
          coreHp: 500,
          coreTime: 5,
          coreVolley: 80,
          x: DESIGN_W / 2,
          y: 350,
        });
        this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 50, {
          text: '木契·连掌',
          sub: '击破木契结可打断第二拍',
          color: '#8b2f2f',
          ttl: 1.4,
        });
      } else {
        target.x = target.x < DESIGN_W / 2 ? 300 : 100;
        this.spawnEnemy('boss_core', {
          name: '封印结',
          coreHp: 500,
          coreTime: 4,
          coreVolley: 85,
          x: DESIGN_W / 2,
          y: 350,
        });
        this.addFx('ring', target.x, target.y, { r: 60, color: '#7a4a7a', ttl: 0.6 });
        this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 50, {
          text: '渊蚀·破界',
          sub: '换路并生成封印结，集火击破可阻止冲击',
          color: '#8b2f2f',
          ttl: 1.4,
        });
      }
      void sc;
    }
    return { hit: true, crit, dealt: dmg };
  }

  private onEnemyDeath(e: Enemy): void {
    if (this.state !== 'running') return;
    if (e.isCore) {
      this.addFx('poof', e.x, e.y, { r: 28, color: '#c9913a', ttl: 0.5, text: `${e.name}破` });
      this.emitSfx('kill_big');
      this.removeFocusIf(e.id);
      return;
    }
    const isBoss = e.kind === 'boss_suipu' || e.kind === 'boss_mujie' || e.kind === 'boss_yuanshi';
    if (isBoss) {
      this.kills += 1;
      this.addFx('poof', e.x, e.y, { r: 60, color: '#a63b2a', ttl: 0.8, text: 'Boss 击破' });
      this.emitSfx('kill_big');
      this.finishBattle(true);
      return;
    }
    this.emitSfx(e.elite ? 'kill_big' : 'kill');
    this.kills += 1;
    this.combo += 1;
    this.comboWindow = 2;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    // 分幻符灵：死亡分裂两个子体（不额外产符珠）
    if (e.kind === 'splitter' && !e.splitDone) {
      e.splitDone = true;
      for (const dx of [-14, 14]) {
        const child = this.spawnEnemy('child', { summoned: true, x: clamp(e.x + dx, 26, DESIGN_W - 26), y: e.y });
        child.orb = 0;
      }
    }

    // 焚炎：击杀燃烧目标向邻近 1 敌传燃（传燃不递归）
    if (e.burnTimer > 0 && !e.burnNoSpread && this.bodies.shoot_03 && this.bodies.shoot_03.core >= 1) {
      const near = this.nearestEnemiesTo(e.x, e.y, 1, 0.22 * DESIGN_W, new Set([e.id]))[0];
      if (near) this.applyBurn(near, e.burnDps, true);
    }

    // 凝霜：霜界碎封符 —— 冻结/带寒息目标死亡时碎裂
    if (this.bodies.shoot_02 && this.bodies.shoot_02.core >= 3 && (e.frozenTimer > 0 || e.chill > 0)) {
      const core = this.bodies.shoot_02.core;
      const radius = (core >= 5 ? 0.16 : 0.12) * DESIGN_W;
      this.castShatter(e.x, e.y, radius, core >= 4 ? 70 : 60, core >= 5 ? 3 : 2, e.id);
      if (this.state !== 'running') return;
    }

    // 封灵法阵核心 5 层：死亡传 1 印
    if (this.auraActive() && this.bodies.summon_03 && this.bodies.summon_03.core >= 5 && e.sealCount > 0 && !e.summoned) {
      const near = this.nearestEnemiesTo(e.x, e.y, 1, 0.2 * DESIGN_W, new Set([e.id]))[0];
      if (near) {
        near.sealCount += 1;
        this.addFx('line', e.x, e.y, { x2: near.x, y2: near.y, color: '#2f7d6a', ttl: 0.3 });
      }
    }

    const wasFocus = this.focusId === e.id;
    if (wasFocus) {
      if (this.tricks.has('yuweijue')) {
        this.yuweiPending = true;
        this.yuweiX = e.x;
        this.yuweiY = e.y;
      }
      this.focusId = null;
      this.focusTimer = 0;
      const next = this.pickTarget();
      if (next && next.id !== e.id) {
        this.focusId = next.id;
        this.focusTimer = Math.max(this.focusTimer, 2);
        this.tryTriggerLianyin(next);
      }
    }

    this.addFx('poof', e.x, e.y, { r: e.elite ? 34 : 16, color: '#a63b2a', ttl: 0.35 });

    // 符珠：Boss 波不产符珠；召唤物/子体不掉落
    if (this.orbsAllowed() && e.orb > 0 && !e.summoned) {
      this.addOrbs(e.orb);
    }
  }

  private removeFocusIf(id: number): void {
    if (this.focusId === id) {
      this.focusId = null;
      this.focusTimer = 0;
    }
  }

  private orbsAllowed(): boolean {
    if (this.mode === 'daily' || this.mode === 'main') return this.wave < this.bossWave;
    return true;
  }

  private addOrbs(n: number): void {
    if (!this.orbsAllowed()) return;
    this.orbs += n;
    while (this.orbThresholdIdx < this.thresholds.length && this.orbs >= this.thresholds[this.orbThresholdIdx]) {
      this.orbThresholdIdx += 1;
      this.pushPickSource('levelup');
      if (this.state !== 'running') return;
    }
  }

  private damageBoundary(raw: number, sourceName?: string): void {
    if (this.state !== 'running') return;
    const red = Math.min(MAX_DMG_REDUCTION, 0.02 * this.layerOf('huyi') + this.mods.damageTakenPct / 100);
    let dmg = raw * (1 - red);
    if (this.shield > 0) {
      const absorb = Math.min(this.shield, dmg);
      this.shield -= absorb;
      dmg -= absorb;
    }
    if (dmg <= 0) {
      this.addFx('ring', FIELD.playerX, FIELD.playerY, { r: 26, color: '#4f86a6', ttl: 0.3 });
      return;
    }
    this.hp -= dmg;
    this.emitSfx('hurt');
    this.addFx('hit', FIELD.playerX, FIELD.playerY + 10, {
      r: 18,
      color: '#a63b2a',
      ttl: 0.35,
      text: `-${Math.round(dmg)}`,
    });
    if (this.hp <= 0) {
      this.hp = 0;
      this.finishBattle(false);
    }
  }

  // ------------------------------ 万符迸发 ------------------------------

  recommendedUltPoint(): { x: number; y: number } | null {
    const alive = this.aliveEnemies();
    if (alive.length === 0) return null;
    let bestPoint = alive[0];
    let bestScore = -1;
    for (const cand of alive) {
      let score = 0;
      for (const e of alive) {
        if (dist2(cand.x, cand.y, e.x, e.y) <= ULT_RADIUS * ULT_RADIUS) score += e.boss ? 3 : e.elite ? 2 : 1;
      }
      if (cand.elite || cand.boss) score += 0.5;
      score -= (DESIGN_H - cand.y) * 0.0005;
      if (score > bestScore) {
        bestScore = score;
        bestPoint = cand;
      }
    }
    return { x: bestPoint.x, y: bestPoint.y };
  }

  private tryAutoUlt(): void {
    if (this.state !== 'running' || this.energy < ULT_COST) return;
    const point = this.recommendedUltPoint();
    if (!point) return;
    this.castUlt(point.x, point.y);
  }

  private castUlt(cx: number, cy: number): void {
    if (this.state !== 'running' || this.energy < ULT_COST) return;
    this.emitSfx('ult');
    this.energy = 0;
    const retain = 4 * this.layerOf('huanshi');
    if (retain > 0) this.energy = Math.min(ULT_COST, retain);
    this.ultUses += 1;

    if (this.tricks.has('huiyu')) this.ultHuiyuTimer = 4;
    if (this.layerOf('yuwei') > 0) this.ultYuweiTimer = 5;

    const branch: 'guiyu' | 'shuangyu' | 'ranqi' | 'leizhao' | 'zhenyao' =
      this.mainId === 'shoot_01'
        ? 'guiyu'
        : this.mainId === 'shoot_02'
          ? 'shuangyu'
          : this.mainId === 'shoot_03'
            ? 'ranqi'
            : this.mainId === 'shoot_04'
              ? 'leizhao'
              : 'zhenyao';
    const branchNames: Record<string, string> = {
      guiyu: '万符·归羽',
      shuangyu: '万符·霜狱',
      ranqi: '万符·燃契',
      leizhao: '万符·雷诏',
      zhenyao: '万符·镇妖',
    };
    if (branch === 'zhenyao') this.ultZhenyaoTimer = 5;

    this.addFx('ult', cx, cy, { r: ULT_RADIUS, color: '#c9913a', ttl: 0.75, text: branchNames[branch], sub: '万符迸发' });
    this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 12, {
      text: branchNames[branch],
      sub: '万符迸发',
      color: '#8b2f2f',
      ttl: 1.15,
    });

    const inRadius = (e: Enemy) => e.hp > 0 && dist2(e.x, e.y, cx, cy) <= ULT_RADIUS * ULT_RADIUS;
    const snapshot = [...this.enemies];
    for (const e of snapshot) {
      if (!inRadius(e)) continue;
      this.dealDamage(e, ULT_DAMAGE, { source: 'ult', canCrit: false });
      if (this.state !== 'running') return;
      if (e.hp <= 0) continue;
      const stun = e.boss ? 0.25 : e.elite ? 0.5 : 1.0;
      if (!e.isCore) e.stunTimer = Math.max(e.stunTimer, stun);
    }
    if (this.state !== 'running') return;

    if (branch === 'guiyu') {
      const alive = this.aliveEnemies().filter((e) => dist2(e.x, e.y, cx, cy) <= (ULT_RADIUS + 30) * (ULT_RADIUS + 30));
      const hitCount = new Map<number, number>();
      for (let i = 0; i < 4; i++) {
        const candidates = alive.filter((e) => (hitCount.get(e.id) || 0) < 2 && e.hp > 0);
        if (candidates.length === 0) break;
        const t = candidates[i % candidates.length];
        hitCount.set(t.id, (hitCount.get(t.id) || 0) + 1);
        this.dealDamage(t, 25, { source: 'ult', bodyId: this.mainId, canCrit: false });
        this.addFx('line', cx + Math.cos((i * Math.PI) / 2) * 150, cy + Math.sin((i * Math.PI) / 2) * 150, {
          x2: t.x,
          y2: t.y,
          color: '#c9913a',
          ttl: 0.4,
        });
        if (this.state !== 'running') return;
      }
    } else if (branch === 'shuangyu') {
      const hitSet = new Set<number>();
      for (const e of snapshot) {
        if (hitSet.has(e.id) || e.hp <= 0) continue;
        if (e.chill > 0 || e.frozenTimer > 0) {
          hitSet.add(e.id);
          this.dealDamage(e, 60, { source: 'ult', bodyId: this.mainId, canCrit: false });
          this.addFx('ring', e.x, e.y, { r: 28, color: '#6fa3c7', ttl: 0.4 });
          if (this.state !== 'running') return;
        }
      }
    } else if (branch === 'ranqi') {
      for (const e of snapshot) {
        if (e.hp <= 0 || e.burnTimer <= 0) continue;
        const settle = Math.min(100, e.burnDps * e.burnTimer);
        this.dealDamage(e, settle, { source: 'ult', bodyId: this.mainId, canCrit: false });
        this.addFx('ring', e.x, e.y, { r: 26, color: '#c65a2e', ttl: 0.4 });
        if (this.state !== 'running') return;
      }
    } else if (branch === 'leizhao') {
      const inArea = this.aliveEnemies().filter((e) => dist2(e.x, e.y, cx, cy) <= ULT_RADIUS * ULT_RADIUS);
      const pool = (inArea.length > 0 ? inArea : this.aliveEnemies()).slice().sort((a, c) => {
        const ma = a.starMark > 0 ? 1 : a.id === this.focusId ? 0.5 : 0;
        const mc = c.starMark > 0 ? 1 : c.id === this.focusId ? 0.5 : 0;
        return mc - ma || a.id - c.id;
      });
      if (pool.length > 0) {
        const hits = new Map<number, number>();
        for (let i = 0; i < 4; i++) {
          const cand = pool.find((e) => e.hp > 0 && (hits.get(e.id) || 0) < 2);
          if (!cand) break;
          hits.set(cand.id, (hits.get(cand.id) || 0) + 1);
          this.dealDamage(cand, 25, { source: 'ult', bodyId: this.mainId, canCrit: false });
          this.addFx('line', cand.x, cand.y + 70, { x2: cand.x, y2: cand.y, color: '#6fa3c7', ttl: 0.35 });
          if (this.state !== 'running') return;
        }
      }
    }
  }

  // ------------------------------ 波次收尾与选卡推进 ------------------------------

  private removeDead(): void {
    this.enemies = this.enemies.filter((e) => e.hp > 0 && !(e.isCore && e.splitDone));
  }

  private checkWaveClear(): void {
    if (this.pendingWaveAdvance || this.state !== 'running') return;
    if (!this.allSpawned || this.enemies.length > 0) return;
    if (this.wave <= 0) return;
    const isDungeon = this.mode === 'dungeon_artifact' || this.mode === 'dungeon_skill';
    if (isDungeon) {
      if (this.wave >= this.waveCount) {
        this.pendingWaveAdvance = true;
        this.finishBattle(true);
        return;
      }
    } else if (this.wave >= this.bossWave) {
      return; // Boss 波由 Boss 死亡触发结算
    }
    const naling = this.layerOf('naling');
    if (naling > 0) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.004 * naling);
    this.pendingWaveAdvance = true;
    const source: PickSource = this.wave === this.eliteWave ? 'elite' : 'clear';
    this.pushPickSource(source);
  }

  private pushPickSource(source: PickSource): void {
    this.pendingPickSources.push(source);
    this.openNextPick();
  }

  private openNextPick(): void {
    if (this.activePick || this.pendingPickSources.length === 0) return;
    const source = this.pendingPickSources.shift() as PickSource;
    const offer = this.buildOffer();
    this.activePick = {
      source,
      remaining: source === 'elite' ? 2 : 1,
      offer: offer.keys,
      guaranteedKey: offer.guaranteedKey,
    };
    this.state = 'pick';
  }

  private finishBattle(victory: boolean): void {
    if (this.state === 'victory' || this.state === 'defeat') return;
    this.state = victory ? 'victory' : 'defeat';
    const boss = this.enemies.find(
      (e) => (e.kind === 'boss_suipu' || e.kind === 'boss_mujie' || e.kind === 'boss_yuanshi') && e.hp > 0,
    );
    this.result = {
      victory,
      mode: this.mode,
      level: this.level,
      mainId: this.mainId,
      seed: this.seed,
      time: Math.round(this.time * 10) / 10,
      wave: this.wave,
      waveCount: this.waveCount,
      wavesCleared: victory ? this.waveCount : Math.max(0, this.wave - 1),
      hpPct: Math.round((this.hp / this.maxHp) * 1000) / 10,
      bossHpPct: !victory && boss ? Math.round((boss.hp / boss.maxHp) * 1000) / 10 : null,
      kills: this.kills,
      maxCombo: this.maxCombo,
      evolved: this.mainEvolved(),
      synthesized: !!this.synthId,
      synthId: this.synthId || '',
      synthName: this.synthId ? SYNTH_FORMS[this.synthId].name : '',
      picks: this.picksTaken,
      refreshesUsed: this.refreshesUsed,
      ultUses: this.ultUses,
      manualUltUses: this.manualUltUses,
      codexSeen: [...this.seenCodex].filter((s) => s.length > 0),
    };
  }

  // ------------------------------ 特效 ------------------------------

  private emitSfx(name: string): void {
    this.sfxEvents.push(name);
    if (this.sfxEvents.length > 48) this.sfxEvents.splice(0, this.sfxEvents.length - 48);
  }

  private addFx(
    type: Fx['type'],
    x: number,
    y: number,
    opts?: { x2?: number; y2?: number; r?: number; color?: string; ttl?: number; text?: string; sub?: string; vy?: number },
  ): void {
    const ttl = opts?.ttl ?? 0.4;
    this.fx.push({
      type,
      x,
      y,
      x2: opts?.x2 ?? x,
      y2: opts?.y2 ?? y,
      r: opts?.r ?? 10,
      color: opts?.color ?? '#c9913a',
      ttl,
      maxTtl: ttl,
      text: opts?.text ?? '',
      sub: opts?.sub ?? '',
      vy: opts?.vy ?? 40,
    });
    this.fxSeq += 1;
    if (this.fx.length > 180) this.fx.splice(0, this.fx.length - 180);
  }

  private tickFx(dt: number): void {
    for (const f of this.fx) {
      f.ttl -= dt;
      if (f.type === 'floater') {
        f.y += f.vy * dt;
        f.vy *= 0.96;
      }
    }
    this.fx = this.fx.filter((f) => f.ttl > 0);
  }
}

// ---------------------------------------------------------------------------
// 主线存档与关卡进度
// ---------------------------------------------------------------------------

export interface LevelRecord {
  bestTime: number;
  bestHpPct: number;
}

export interface ProgressData {
  version: number;
  records: Record<string, LevelRecord>;
}

export const PROGRESS_VERSION = 1;
export const PROGRESS_KEY = 'fufu-dazuo-zhan-v1';

export function emptyProgress(): ProgressData {
  return { version: PROGRESS_VERSION, records: {} };
}

export function normalizeProgress(raw: unknown): ProgressData {
  const out = emptyProgress();
  if (!raw || typeof raw !== 'object') return out;
  const records = (raw as { records?: unknown }).records;
  if (!records || typeof records !== 'object') return out;
  for (const [k, v] of Object.entries(records as Record<string, unknown>)) {
    const lv = Number(k);
    if (!Number.isInteger(lv) || lv < 1 || lv > LEVEL_COUNT) continue;
    const r = v as Partial<LevelRecord> | null;
    const bestTime = Number(r?.bestTime);
    const bestHpPct = Number(r?.bestHpPct);
    if (Number.isFinite(bestTime) && bestTime > 0) {
      out.records[String(lv)] = {
        bestTime: Math.round(bestTime * 10) / 10,
        bestHpPct: Number.isFinite(bestHpPct) ? clamp(bestHpPct, 0, 100) : 0,
      };
    }
  }
  return out;
}

export function recordResult(progress: ProgressData, result: BattleResult): ProgressData {
  const next: ProgressData = { version: PROGRESS_VERSION, records: { ...progress.records } };
  if (!result.victory || result.mode !== 'main') return next;
  const key = String(result.level);
  const prev = next.records[key];
  if (!prev || result.time < prev.bestTime || (result.time === prev.bestTime && result.hpPct > prev.bestHpPct)) {
    next.records[key] = { bestTime: result.time, bestHpPct: result.hpPct };
  }
  return next;
}

export function clearedMaxLevel(progress: ProgressData): number {
  let max = 0;
  for (const k of Object.keys(progress.records)) {
    const lv = Number(k);
    if (Number.isInteger(lv) && lv > max) max = lv;
  }
  return max;
}

export function isLevelUnlocked(progress: ProgressData, level: number): boolean {
  if (level <= 1) return true;
  if (level > LEVEL_COUNT) return false;
  return !!progress.records[String(level - 1)];
}

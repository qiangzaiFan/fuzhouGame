// 《符符大作战》局外养成、经济、抽匣、任务与成就（纯 TypeScript，无 Cocos 依赖）
// 对应《符符大作战_游戏策划案_V2.0.md》第 6–8 章、附录 B.4/D。

export const META_VERSION = 2;
export const META_KEY = 'fufu-dazuo-zhan-meta-v2';

export const ARTIFACT_SLOT_IDS = ['brush', 'seal', 'paperweight', 'jade', 'bell', 'plate'] as const;
export type ArtifactSlotId = (typeof ARTIFACT_SLOT_IDS)[number];

export interface QualityDef {
  id: number;
  name: string;
  coef: number;
  maxLevel: number;
  color: string;
  weight: number;
}

export const QUALITIES: readonly QualityDef[] = [
  { id: 0, name: '白', coef: 1.0, maxLevel: 10, color: '#9a9184', weight: 40 },
  { id: 1, name: '绿', coef: 1.25, maxLevel: 15, color: '#5a8f5f', weight: 30 },
  { id: 2, name: '蓝', coef: 1.55, maxLevel: 20, color: '#3f6f9c', weight: 18 },
  { id: 3, name: '紫', coef: 1.9, maxLevel: 25, color: '#7a4a9c', weight: 8 },
  { id: 4, name: '橙', coef: 2.3, maxLevel: 30, color: '#c9772a', weight: 3.5 },
  { id: 5, name: '红', coef: 2.8, maxLevel: 30, color: '#a63b2a', weight: 0.5 },
];

export interface ArtifactSlotDef {
  id: ArtifactSlotId;
  name: string;
  stat: 'allDmgPct' | 'critChancePct' | 'maxHpPct' | 'initialEnergy' | 'intervalPct' | 'eliteBossPct';
  statName: string;
  base: number;
  unit: string;
}

export const ARTIFACT_SLOTS: readonly ArtifactSlotDef[] = [
  { id: 'brush', name: '符笔', stat: 'allDmgPct', statName: '全符伤害', base: 5, unit: '%' },
  { id: 'seal', name: '符印', stat: 'critChancePct', statName: '暴击率', base: 2, unit: '%' },
  { id: 'paperweight', name: '镇纸', stat: 'maxHpPct', statName: '符界生命', base: 4, unit: '%' },
  { id: 'jade', name: '灵玉', stat: 'initialEnergy', statName: '初始契劲', base: 6, unit: '' },
  { id: 'bell', name: '法铃', stat: 'intervalPct', statName: '施放间隔缩短', base: 3, unit: '%' },
  { id: 'plate', name: '阵盘', stat: 'eliteBossPct', statName: '对精英/Boss伤害', base: 4, unit: '%' },
];

export interface SubStatDef {
  stat: 'allDmgPct' | 'shootDmgPct' | 'summonDmgPct' | 'critChancePct' | 'critDmgPct' | 'maxHpPct' | 'initialEnergy';
  name: string;
  base: number;
  unit: string;
}

export const SUBSTATS: readonly SubStatDef[] = [
  { stat: 'allDmgPct', name: '全符伤害', base: 2, unit: '%' },
  { stat: 'shootDmgPct', name: '飞引伤害', base: 2, unit: '%' },
  { stat: 'summonDmgPct', name: '召灵伤害', base: 2, unit: '%' },
  { stat: 'critChancePct', name: '暴击率', base: 1, unit: '%' },
  { stat: 'critDmgPct', name: '暴击伤害', base: 4, unit: '%' },
  { stat: 'maxHpPct', name: '符界生命', base: 2, unit: '%' },
  { stat: 'initialEnergy', name: '初始契劲', base: 2, unit: '' },
];

export interface ArtifactSub {
  stat: SubStatDef['stat'];
  value: number;
}

export interface Artifact {
  uid: number;
  slot: ArtifactSlotId;
  quality: number;
  level: number;
  subs: ArtifactSub[];
}

export const BODY_IDS: readonly string[] = [
  'shoot_01',
  'shoot_02',
  'shoot_03',
  'shoot_04',
  'shoot_05',
  'summon_01',
  'summon_02',
  'summon_03',
];

export const BODY_NAMES: Record<string, string> = {
  shoot_01: '散羽符箭',
  shoot_02: '凝霜符',
  shoot_03: '焚炎符',
  shoot_04: '奔雷符',
  shoot_05: '贯星符矢',
  summon_01: '镇符台',
  summon_02: '符灵卫',
  summon_03: '封灵法阵',
};

export const SHOOT_BODY_IDS = ['shoot_01', 'shoot_02', 'shoot_03', 'shoot_04', 'shoot_05'];
export const SUMMON_BODY_IDS = ['summon_01', 'summon_02', 'summon_03'];

export interface TalentDef {
  id: string;
  name: string;
  desc: string;
  perTier: number;
  stat: 'energyGainPct' | 'ultDmgPct' | 'allDmgPct' | 'maxHpPct' | 'damageTakenPct' | 'special';
}

export const TALENTS: readonly TalentDef[] = [
  { id: 'qijin', name: '契劲聚敛', desc: '每阶：契劲获取 +2%（仍受每秒 4 点上限约束）', perTier: 2, stat: 'energyGainPct' },
  { id: 'wanfu', name: '万符精研', desc: '每阶：万符迸发伤害 +3%', perTier: 3, stat: 'ultDmgPct' },
  { id: 'fuli', name: '符力浸润', desc: '每阶：全符伤害 +2%', perTier: 2, stat: 'allDmgPct' },
  { id: 'guben', name: '固本护阵', desc: '每阶：符界生命 +2%', perTier: 2, stat: 'maxHpPct' },
  { id: 'yuxian', name: '御险心得', desc: '每阶：受到伤害 -1%（与局内减伤相加，封顶 25%）', perTier: 1, stat: 'damageTakenPct' },
  { id: 'wudao', name: '悟道先机', desc: '前 1/2/3/4/5 次选卡各额外 +1 候选（只增加展示候选）', perTier: 5, stat: 'special' },
];

export const TALENT_TIER_COST = [20, 40, 60, 80, 100];
export const TALENT_MAX_TIER = 5;

export interface CodexEntryDef {
  id: string;
  group: 'body' | 'evolution' | 'synth' | 'enemy' | 'elite' | 'boss';
  name: string;
  hint: string;
}

export const CODEX_ENTRIES: readonly CodexEntryDef[] = [
  { id: 'body:shoot_01', group: 'body', name: '散羽符箭', hint: '飞引主修' },
  { id: 'body:shoot_02', group: 'body', name: '凝霜符', hint: '飞引主修' },
  { id: 'body:shoot_03', group: 'body', name: '焚炎符', hint: '飞引主修' },
  { id: 'body:shoot_04', group: 'body', name: '奔雷符', hint: '飞引主修' },
  { id: 'body:shoot_05', group: 'body', name: '贯星符矢', hint: '飞引搭档' },
  { id: 'body:summon_01', group: 'body', name: '镇符台', hint: '召灵主修' },
  { id: 'body:summon_02', group: 'body', name: '符灵卫', hint: '召灵主修' },
  { id: 'body:summon_03', group: 'body', name: '封灵法阵', hint: '召灵搭档' },
  { id: 'evo:shoot_01', group: 'evolution', name: '裂空千羽符', hint: '散羽符箭核心 3 层蜕变' },
  { id: 'evo:shoot_02', group: 'evolution', name: '霜界碎封符', hint: '凝霜符核心 3 层蜕变' },
  { id: 'evo:shoot_03', group: 'evolution', name: '赤契燎原符', hint: '焚炎符核心 3 层蜕变' },
  { id: 'evo:shoot_04', group: 'evolution', name: '惊雷复诏符', hint: '奔雷符核心 3 层蜕变' },
  { id: 'evo:shoot_05', group: 'evolution', name: '星河破界符', hint: '贯星符矢核心 3 层蜕变' },
  { id: 'evo:summon_01', group: 'evolution', name: '双阙镇妖台', hint: '镇符台核心 3 层蜕变' },
  { id: 'evo:summon_02', group: 'evolution', name: '巡界御符卫', hint: '符灵卫核心 3 层蜕变' },
  { id: 'evo:summon_03', group: 'evolution', name: '三叠封灵阵', hint: '封灵法阵核心 3 层蜕变' },
  { id: 'synth:synth_feather', group: 'synth', name: '羽星归路符', hint: '裂空千羽符 + 贯星符矢' },
  { id: 'synth:synth_frost', group: 'synth', name: '寒星贯天符', hint: '霜界碎封符 + 贯星符矢' },
  { id: 'synth:synth_fire', group: 'synth', name: '星火燎天符', hint: '赤契燎原符 + 贯星符矢' },
  { id: 'synth:synth_thunder', group: 'synth', name: '惊雷引星符', hint: '惊雷复诏符 + 贯星符矢' },
  { id: 'synth:synth_array', group: 'synth', name: '阵台同契符', hint: '双阙镇妖台 + 封灵法阵' },
  { id: 'synth:synth_guard', group: 'synth', name: '灵阵环绕符', hint: '巡界御符卫 + 封灵法阵' },
  { id: 'enemy:melee', group: 'enemy', name: '散符魇', hint: '低速成群压线' },
  { id: 'enemy:ranged', group: 'enemy', name: '符刺虫', hint: '中后排蓄力，射线预警' },
  { id: 'enemy:buffer', group: 'enemy', name: '催行符傀', hint: '给邻近敌人短暂加速' },
  { id: 'enemy:splitter', group: 'enemy', name: '分幻符灵', hint: '死亡后分裂两个子体' },
  { id: 'elite:elite_shield', group: 'elite', name: '符盾魇', hint: '护盾阶段减伤 50%，定时露核' },
  { id: 'elite:elite_buffer', group: 'elite', name: '引符使', hint: '给周围小怪加速和增伤' },
  { id: 'elite:elite_corrupt', group: 'elite', name: '蚀契妖', hint: '留下可被攻击的腐蚀符种' },
  { id: 'elite:elite_dasher', group: 'elite', name: '封灵侍', hint: '前摇后突进，可被打断' },
  { id: 'boss:suipu', group: 'boss', name: '碎符聚魇', hint: '第一章 Boss' },
  { id: 'boss:mujie', group: 'boss', name: '木契傀主', hint: '第二章 Boss' },
  { id: 'boss:yuanshi', group: 'boss', name: '渊蚀灵主', hint: '第三章 Boss' },
];

export const CODEX_TOTAL = CODEX_ENTRIES.length;

export interface SigninReward {
  day: number;
  label: string;
}

export const SIGNIN_REWARDS: readonly SigninReward[] = [
  { day: 1, label: '符玉 50' },
  { day: 2, label: '金币 500' },
  { day: 3, label: '符器材料 20' },
  { day: 4, label: '符玉 80' },
  { day: 5, label: '技能书 10' },
  { day: 6, label: '符器材料 30' },
  { day: 7, label: '橙色符器 1 件' },
];

export interface GoalDef {
  day: number;
  desc: string;
  rewardLabel: string;
}

export const NEWBIE_GOALS: readonly GoalDef[] = [
  { day: 1, desc: '首通第 3 关 · 完成首次符法合成', rewardLabel: '符玉 40 + 符器材料 10' },
  { day: 2, desc: '完成 1 次每日符潮 · 强化符器 3 次', rewardLabel: '符玉 40 + 金币 300' },
  { day: 3, desc: '通关第 8 关 · 完成 2 次符器 3 合 1', rewardLabel: '符玉 50 + 技能书 5' },
  { day: 4, desc: '通关第 12 关 · 解锁 6 个图鉴条目', rewardLabel: '符玉 50 + 符器材料 20' },
  { day: 5, desc: '通关第 16 关 · 完成 1 次精英三选二', rewardLabel: '符玉 60 + 金币 500' },
  { day: 6, desc: '通关第 20 关 · 累计释放 8 次万符迸发', rewardLabel: '符玉 60 + 技能书 8' },
  { day: 7, desc: '通关第 24 关 · 解锁 15 个图鉴条目', rewardLabel: '符玉 80 + 紫色符器 1 件' },
];

export interface AchievementDef {
  id: string;
  name: string;
  cond: string;
  jade: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first3', name: '初入符墟', cond: '通关第 3 关', jade: 30 },
  { id: 'firstSynth', name: '符法初成', cond: '首次完成符法合成', jade: 30 },
  { id: 'sixSynth', name: '六合归一', cond: '累计激活 6 种不同的合成形态', jade: 100 },
  { id: 'clear10', name: '戍守一方', cond: '通关第 10 关', jade: 50 },
  { id: 'clear20', name: '幽谷破契', cond: '通关第 20 关', jade: 100 },
  { id: 'clear30', name: '封界镇守', cond: '通关第 30 关', jade: 160 },
  { id: 'noDamage', name: '无伤守阵', cond: '符界生命未下降的情况下通关任意关', jade: 60 },
  { id: 'manualUlt', name: '一鼓作气', cond: '单局手动释放万符迸发至少 5 次并通关', jade: 50 },
  { id: 'noRefresh', name: '慎思炼符', cond: '不使用选卡刷新通关任意关', jade: 50 },
  { id: 'tideStar', name: '符潮新星', cond: '完成 1 次每日符潮（好友榜不可用时按完成计）', jade: 40 },
];

export interface DailyTaskDef {
  id: string;
  desc: string;
  target: number;
}

export const DAILY_TASKS: readonly DailyTaskDef[] = [
  { id: 'battles', desc: '完成 2 次主线/材料本', target: 2 },
  { id: 'kills', desc: '击败 300 个敌人', target: 300 },
  { id: 'tide', desc: '完成 1 次每日符潮', target: 1 },
  { id: 'ults', desc: '释放 3 次万符迸发', target: 3 },
  { id: 'upgrades', desc: '强化或合成符器 1 次', target: 1 },
];

export const WEEKLY_TASKS: readonly { id: string; desc: string; target: number }[] = [
  { id: 'clears', desc: '通关 8 次主线（不重复关卡）', target: 8 },
  { id: 'fusions', desc: '完成 3 次符器 3 合 1', target: 3 },
  { id: 'kills', desc: '累计击败 2000 个敌人', target: 2000 },
];

export const BOX_COST_SINGLE = 60;
export const BOX_COST_TEN = 540;
export const BOX_FREE_AD_DAILY = 3;
export const DUNGEON_DAILY_FREE = 3;
export const CHEST_INTERVAL_MS = 4 * 3600 * 1000;
export const CHEST_DAILY_AD = 2;
export const OFFLINE_MAX_HOURS = 8;

export interface ArtifactIdCount {
  [key: string]: number;
}

export interface MetaStats {
  clearedMax: number;
  clearCount: number;
  tideCompletedDays: number;
  tideLastDate: string;
  synthForms: string[];
  synthCount: number;
  enhances: number;
  fusions: number;
  ultUsesTotal: number;
  killsTotal: number;
  playsTotal: number;
  noDamageClears: number;
  manualUltClears: number;
  noRefreshClears: number;
  elitePickDone: number;
}

export interface DailyState {
  dateKey: string;
  battles: number;
  kills: number;
  tideDone: number;
  ults: number;
  upgrades: number;
  claimed: boolean;
}

export interface WeeklyState {
  weekKey: string;
  clearedLevels: number[];
  fusions: number;
  kills: number;
  claimed: boolean;
}

export interface DailyTideState {
  dateKey: string;
  freeUsed: boolean;
  adUsed: boolean;
  firstRewardClaimed: boolean;
  bestTime: number | null;
  bestWaves: number;
  bestHpPct: number;
  bestMain: string;
}

export interface DungeonState {
  dateKey: string;
  artifactUsed: number;
  skillUsed: number;
  artifactAdUsed: number;
  skillAdUsed: number;
}

export interface BoxState {
  pityPurple: number;
  pityOrange: number;
  totalDraws: number;
  freeAdDate: string;
  freeAdUsed: number;
}

export interface SigninState {
  lastDate: string;
  day: number;
}

export interface ChestState {
  lastClaimAt: number;
  adDate: string;
  adUsed: number;
}

export interface MetaData {
  version: number;
  coins: number;
  jade: number;
  artifactMat: number;
  skillBooks: number;
  artifacts: Artifact[];
  nextArtifactUid: number;
  cultivation: Record<string, number>;
  talents: Record<string, number>;
  codex: Record<string, boolean>;
  box: BoxState;
  signin: SigninState;
  newbieGoals: Record<string, boolean>;
  daily: DailyState;
  weekly: WeeklyState;
  achievements: Record<string, 'unlocked' | 'claimed'>;
  stats: MetaStats;
  dailyTide: DailyTideState;
  dungeons: DungeonState;
  chest: ChestState;
  lastSeenAt: number;
  sweepDate: string;
  sweepUsed: Record<string, boolean>;
}

export interface MetaCombatMods {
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
  extraCandidates: number;
  extraCandidatePicks: number;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function dateKeyOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function weekKeyOf(ts: number): string {
  const d = new Date(ts);
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${pad2(week)}`;
}

export function createMeta(): MetaData {
  return {
    version: META_VERSION,
    coins: 0,
    jade: 0,
    artifactMat: 0,
    skillBooks: 0,
    artifacts: [],
    nextArtifactUid: 1,
    cultivation: {},
    talents: {},
    codex: {},
    box: { pityPurple: 0, pityOrange: 0, totalDraws: 0, freeAdDate: '', freeAdUsed: 0 },
    signin: { lastDate: '', day: 0 },
    newbieGoals: {},
    daily: { dateKey: '', battles: 0, kills: 0, tideDone: 0, ults: 0, upgrades: 0, claimed: false },
    weekly: { weekKey: '', clearedLevels: [], fusions: 0, kills: 0, claimed: false },
    achievements: {},
    stats: {
      clearedMax: 0,
      clearCount: 0,
      tideCompletedDays: 0,
      tideLastDate: '',
      synthForms: [],
      synthCount: 0,
      enhances: 0,
      fusions: 0,
      ultUsesTotal: 0,
      killsTotal: 0,
      playsTotal: 0,
      noDamageClears: 0,
      manualUltClears: 0,
      noRefreshClears: 0,
      elitePickDone: 0,
    },
    dailyTide: {
      dateKey: '',
      freeUsed: false,
      adUsed: false,
      firstRewardClaimed: false,
      bestTime: null,
      bestWaves: 0,
      bestHpPct: 0,
      bestMain: '',
    },
    dungeons: { dateKey: '', artifactUsed: 0, skillUsed: 0, artifactAdUsed: 0, skillAdUsed: 0 },
    chest: { lastClaimAt: 0, adDate: '', adUsed: 0 },
    lastSeenAt: 0,
    sweepDate: '',
    sweepUsed: {},
  };
}

function finiteInt(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
}

export function normalizeMeta(raw: unknown, nowMs = Date.now()): MetaData {
  const out = createMeta();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<MetaData>;
  out.coins = finiteInt(r.coins);
  out.jade = finiteInt(r.jade);
  out.artifactMat = finiteInt(r.artifactMat);
  out.skillBooks = finiteInt(r.skillBooks);
  out.nextArtifactUid = Math.max(1, finiteInt(r.nextArtifactUid, 1));
  if (Array.isArray(r.artifacts)) {
    for (const rawArt of r.artifacts) {
      if (!rawArt || typeof rawArt !== 'object') continue;
      const a = rawArt as Partial<Artifact>;
      if (!ARTIFACT_SLOT_IDS.includes(a.slot as ArtifactSlotId)) continue;
      const q = Math.min(QUALITIES.length - 1, Math.max(0, finiteInt(a.quality)));
      const maxLv = QUALITIES[q].maxLevel;
      const subs: ArtifactSub[] = [];
      if (Array.isArray(a.subs)) {
        for (const s of a.subs) {
          if (!s || !SUBSTATS.some((d) => d.stat === (s as ArtifactSub).stat)) continue;
          const val = Number((s as ArtifactSub).value);
          if (Number.isFinite(val) && val > 0) subs.push({ stat: (s as ArtifactSub).stat, value: Math.round(val * 10) / 10 });
        }
      }
      out.artifacts.push({
        uid: Math.max(1, finiteInt(a.uid, out.nextArtifactUid++)),
        slot: a.slot as ArtifactSlotId,
        quality: q,
        level: Math.min(maxLv, finiteInt(a.level)),
        subs: subs.slice(0, 2),
      });
      if (finiteInt(a.uid) >= out.nextArtifactUid) out.nextArtifactUid = finiteInt(a.uid) + 1;
    }
  }
  if (r.cultivation && typeof r.cultivation === 'object') {
    for (const id of BODY_IDS) {
      const lv = Math.min(20, finiteInt((r.cultivation as Record<string, unknown>)[id]));
      if (lv > 0) out.cultivation[id] = lv;
    }
  }
  if (r.talents && typeof r.talents === 'object') {
    for (const t of TALENTS) {
      const tier = Math.min(TALENT_MAX_TIER, finiteInt((r.talents as Record<string, unknown>)[t.id]));
      if (tier > 0) out.talents[t.id] = tier;
    }
  }
  if (r.codex && typeof r.codex === 'object') {
    for (const e of CODEX_ENTRIES) {
      if ((r.codex as Record<string, unknown>)[e.id]) out.codex[e.id] = true;
    }
  }
  if (r.box && typeof r.box === 'object') {
    out.box = {
      pityPurple: clampInt((r.box as BoxState).pityPurple, 0, 9),
      pityOrange: clampInt((r.box as BoxState).pityOrange, 0, 79),
      totalDraws: finiteInt((r.box as BoxState).totalDraws),
      freeAdDate: typeof (r.box as BoxState).freeAdDate === 'string' ? (r.box as BoxState).freeAdDate : '',
      freeAdUsed: clampInt((r.box as BoxState).freeAdUsed, 0, BOX_FREE_AD_DAILY),
    };
  }
  if (r.signin && typeof r.signin === 'object') {
    out.signin = {
      lastDate: typeof r.signin.lastDate === 'string' ? r.signin.lastDate : '',
      day: clampInt(r.signin.day, 0, 7),
    };
  }
  if (r.newbieGoals && typeof r.newbieGoals === 'object') {
    for (const g of NEWBIE_GOALS) if ((r.newbieGoals as Record<string, unknown>)[String(g.day)]) out.newbieGoals[String(g.day)] = true;
  }
  if (r.daily && typeof r.daily === 'object') {
    const d = r.daily as Partial<DailyState>;
    out.daily = {
      dateKey: typeof d.dateKey === 'string' ? d.dateKey : '',
      battles: finiteInt(d.battles),
      kills: finiteInt(d.kills),
      tideDone: finiteInt(d.tideDone),
      ults: finiteInt(d.ults),
      upgrades: finiteInt(d.upgrades),
      claimed: !!d.claimed,
    };
  }
  if (r.weekly && typeof r.weekly === 'object') {
    const w = r.weekly as Partial<WeeklyState>;
    out.weekly = {
      weekKey: typeof w.weekKey === 'string' ? w.weekKey : '',
      clearedLevels: Array.isArray(w.clearedLevels) ? w.clearedLevels.filter((n) => Number.isInteger(n) && n >= 1 && n <= 30) : [],
      fusions: finiteInt(w.fusions),
      kills: finiteInt(w.kills),
      claimed: !!w.claimed,
    };
  }
  if (r.achievements && typeof r.achievements === 'object') {
    for (const a of ACHIEVEMENTS) {
      const status = (r.achievements as Record<string, unknown>)[a.id];
      if (status === 'unlocked' || status === 'claimed') out.achievements[a.id] = status;
    }
  }
  if (r.stats && typeof r.stats === 'object') {
    const s = r.stats as Partial<MetaStats>;
    out.stats = {
      clearedMax: clampInt(s.clearedMax, 0, 30),
      clearCount: finiteInt(s.clearCount),
      tideCompletedDays: finiteInt(s.tideCompletedDays),
      tideLastDate: typeof s.tideLastDate === 'string' ? s.tideLastDate : '',
      synthForms: Array.isArray(s.synthForms) ? s.synthForms.filter((x) => typeof x === 'string') : [],
      synthCount: finiteInt(s.synthCount),
      enhances: finiteInt(s.enhances),
      fusions: finiteInt(s.fusions),
      ultUsesTotal: finiteInt(s.ultUsesTotal),
      killsTotal: finiteInt(s.killsTotal),
      playsTotal: finiteInt(s.playsTotal),
      noDamageClears: finiteInt(s.noDamageClears),
      manualUltClears: finiteInt(s.manualUltClears),
      noRefreshClears: finiteInt(s.noRefreshClears),
      elitePickDone: finiteInt(s.elitePickDone),
    };
  }
  if (r.dailyTide && typeof r.dailyTide === 'object') {
    const t = r.dailyTide as Partial<DailyTideState>;
    out.dailyTide = {
      dateKey: typeof t.dateKey === 'string' ? t.dateKey : '',
      freeUsed: !!t.freeUsed,
      adUsed: !!t.adUsed,
      firstRewardClaimed: !!t.firstRewardClaimed,
      bestTime: typeof t.bestTime === 'number' && Number.isFinite(t.bestTime) && t.bestTime > 0 ? t.bestTime : null,
      bestWaves: finiteInt(t.bestWaves),
      bestHpPct: Number.isFinite(Number(t.bestHpPct)) ? Math.max(0, Math.min(100, Number(t.bestHpPct))) : 0,
      bestMain: typeof t.bestMain === 'string' ? t.bestMain : '',
    };
  }
  if (r.dungeons && typeof r.dungeons === 'object') {
    const d = r.dungeons as Partial<DungeonState>;
    out.dungeons = {
      dateKey: typeof d.dateKey === 'string' ? d.dateKey : '',
      artifactUsed: clampInt(d.artifactUsed, 0, DUNGEON_DAILY_FREE + 1),
      skillUsed: clampInt(d.skillUsed, 0, DUNGEON_DAILY_FREE + 1),
      artifactAdUsed: clampInt(d.artifactAdUsed, 0, 1),
      skillAdUsed: clampInt(d.skillAdUsed, 0, 1),
    };
  }
  if (r.chest && typeof r.chest === 'object') {
    const c = r.chest as Partial<ChestState>;
    out.chest = {
      lastClaimAt: finiteInt(c.lastClaimAt),
      adDate: typeof c.adDate === 'string' ? c.adDate : '',
      adUsed: clampInt(c.adUsed, 0, CHEST_DAILY_AD),
    };
  }
  out.lastSeenAt = finiteInt(r.lastSeenAt);
  out.sweepDate = typeof r.sweepDate === 'string' ? r.sweepDate : '';
  if (r.sweepUsed && typeof r.sweepUsed === 'object') {
    for (const [k, v] of Object.entries(r.sweepUsed as Record<string, unknown>)) {
      if (/^([1-9]|[12]\d|30)$/.test(k) && v) out.sweepUsed[k] = true;
    }
  }
  void nowMs;
  return out;
}

function clampInt(v: unknown, lo: number, hi: number): number {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function ensureDateState(meta: MetaData, nowMs: number): void {
  const dk = dateKeyOf(nowMs);
  if (meta.daily.dateKey !== dk) {
    meta.daily = { dateKey: dk, battles: 0, kills: 0, tideDone: 0, ults: 0, upgrades: 0, claimed: false };
  }
  const wk = weekKeyOf(nowMs);
  if (meta.weekly.weekKey !== wk) {
    meta.weekly = { weekKey: wk, clearedLevels: [], fusions: 0, kills: 0, claimed: false };
  }
  if (meta.dailyTide.dateKey !== dk) {
    meta.dailyTide = {
      dateKey: dk,
      freeUsed: false,
      adUsed: false,
      firstRewardClaimed: false,
      bestTime: null,
      bestWaves: 0,
      bestHpPct: 0,
      bestMain: '',
    };
  }
  if (meta.dungeons.dateKey !== dk) {
    meta.dungeons = { dateKey: dk, artifactUsed: 0, skillUsed: 0, artifactAdUsed: 0, skillAdUsed: 0 };
  }
  if (meta.box.freeAdDate !== dk) {
    meta.box.freeAdDate = dk;
    meta.box.freeAdUsed = 0;
  }
  if (meta.chest.adDate !== dk) {
    meta.chest.adDate = dk;
    meta.chest.adUsed = 0;
  }
  if (meta.sweepDate !== dk) {
    meta.sweepDate = dk;
    meta.sweepUsed = {};
  }
}

// ---------------------------------------------------------------------------
// 符器
// ---------------------------------------------------------------------------

export function slotDef(slot: ArtifactSlotId): ArtifactSlotDef {
  return ARTIFACT_SLOTS.find((s) => s.id === slot) as ArtifactSlotDef;
}

export function artifactMainValue(a: Artifact): number {
  const def = slotDef(a.slot);
  const q = QUALITIES[clampInt(a.quality, 0, QUALITIES.length - 1)];
  const v = def.base * q.coef * (1 + 0.08 * a.level);
  return Math.round(v * 10) / 10;
}

export function artifactPowerScore(a: Artifact): number {
  let score = artifactMainValue(a) * 10;
  for (const s of a.subs) score += s.value * 6;
  return Math.round(score);
}

export function substatName(stat: SubStatDef['stat']): string {
  const d = SUBSTATS.find((x) => x.stat === stat);
  return d ? d.name : stat;
}

export function substatUnit(stat: SubStatDef['stat']): string {
  const d = SUBSTATS.find((x) => x.stat === stat);
  return d ? d.unit : '';
}

export function enhanceCost(a: Artifact): { coins: number; mat: number } | null {
  const q = QUALITIES[a.quality];
  if (!q || a.level >= q.maxLevel) return null;
  const next = a.level + 1;
  return { coins: 50 * next, mat: 1 + Math.floor(next / 5) };
}

export function fuseCost(): { coins: number; mat: number } {
  return { coins: 500, mat: 20 };
}

function rollArtifact(meta: MetaData, rand: () => number, quality: number, slot?: ArtifactSlotId): Artifact {
  const q = clampInt(quality, 0, QUALITIES.length - 1);
  const sd = slot || ARTIFACT_SLOT_IDS[Math.floor(rand() * ARTIFACT_SLOT_IDS.length)];
  const subs: ArtifactSub[] = [];
  const subCountRoll = rand();
  const subCount = subCountRoll < 0.1 ? 0 : subCountRoll < 0.7 ? 1 : 2;
  const pool = [...SUBSTATS];
  for (let i = 0; i < subCount && pool.length > 0; i++) {
    const idx = Math.floor(rand() * pool.length);
    const def = pool.splice(idx, 1)[0];
    const val = Math.round(def.base * QUALITIES[q].coef * (0.8 + rand() * 0.4) * 10) / 10;
    subs.push({ stat: def.stat, value: Math.max(0.1, val) });
  }
  const art: Artifact = { uid: meta.nextArtifactUid, slot: sd, quality: q, level: 0, subs };
  meta.nextArtifactUid += 1;
  meta.artifacts.push(art);
  return art;
}

export function enhanceArtifact(meta: MetaData, uid: number): { ok: boolean; msg: string } {
  const a = meta.artifacts.find((x) => x.uid === uid);
  if (!a) return { ok: false, msg: '符器不存在' };
  const cost = enhanceCost(a);
  if (!cost) return { ok: false, msg: '已达当前品质强化上限' };
  if (meta.coins < cost.coins) return { ok: false, msg: `金币不足（需 ${cost.coins}）` };
  if (meta.artifactMat < cost.mat) return { ok: false, msg: `符器材料不足（需 ${cost.mat}）` };
  meta.coins -= cost.coins;
  meta.artifactMat -= cost.mat;
  a.level += 1;
  meta.stats.enhances += 1;
  meta.daily.upgrades += 1;
  return { ok: true, msg: `强化至 +${a.level}` };
}

export function fuseArtifacts(meta: MetaData, slot: ArtifactSlotId, quality: number, rand: () => number = Math.random): { ok: boolean; msg: string; artifact?: Artifact } {
  if (quality < 0 || quality >= QUALITIES.length - 1) return { ok: false, msg: '该品质无法继续合成' };
  const candidates = meta.artifacts.filter((a) => a.slot === slot && a.quality === quality);
  if (candidates.length < 3) return { ok: false, msg: '需要 3 件同部位同品质符器' };
  const cost = fuseCost();
  if (meta.coins < cost.coins) return { ok: false, msg: `金币不足（需 ${cost.coins}）` };
  if (meta.artifactMat < cost.mat) return { ok: false, msg: `符器材料不足（需 ${cost.mat}）` };
  // 优先消耗强化等级最低的 3 件，并返还 50% 已投入强化资源
  const chosen = candidates.sort((a, b) => a.level - b.level || a.uid - b.uid).slice(0, 3);
  let coinsRefund = 0;
  let matRefund = 0;
  for (const a of chosen) {
    for (let lv = 1; lv <= a.level; lv++) {
      coinsRefund += 50 * lv;
      matRefund += 1 + Math.floor(lv / 5);
    }
  }
  meta.coins -= cost.coins;
  meta.artifactMat -= cost.mat;
  const refundCoins = Math.floor(coinsRefund * 0.5);
  const refundMat = Math.floor(matRefund * 0.5);
  meta.coins += refundCoins;
  meta.artifactMat += refundMat;
  const removeSet = new Set(chosen.map((a) => a.uid));
  meta.artifacts = meta.artifacts.filter((a) => !removeSet.has(a.uid));
  const created = rollArtifact(meta, rand, quality + 1, slot);
  meta.stats.fusions += 1;
  meta.daily.upgrades += 1;
  meta.weekly.fusions += 1;
  return { ok: true, msg: `合成 ${QUALITIES[quality + 1].name}·${slotDef(slot).name}`, artifact: created };
}

// ---------------------------------------------------------------------------
// 技能修炼
// ---------------------------------------------------------------------------

export function cultivationLevel(meta: MetaData, bodyId: string): number {
  return meta.cultivation[bodyId] || 0;
}

export function cultivationCost(nextLevel: number): { coins: number; books: number } | null {
  if (nextLevel < 1 || nextLevel > 20) return null;
  const tierIdx = nextLevel <= 5 ? 0 : nextLevel <= 10 ? 1 : nextLevel <= 15 ? 2 : 3;
  return { coins: [100, 300, 600, 1000][tierIdx], books: [1, 2, 3, 5][tierIdx] };
}

export function upgradeCultivation(meta: MetaData, bodyId: string): { ok: boolean; msg: string } {
  if (!BODY_IDS.includes(bodyId)) return { ok: false, msg: '未知本体' };
  const cur = cultivationLevel(meta, bodyId);
  if (cur >= 20) return { ok: false, msg: '已满级' };
  const cost = cultivationCost(cur + 1);
  if (!cost) return { ok: false, msg: '已满级' };
  if (meta.coins < cost.coins) return { ok: false, msg: `金币不足（需 ${cost.coins}）` };
  if (meta.skillBooks < cost.books) return { ok: false, msg: `技能书不足（需 ${cost.books}）` };
  meta.coins -= cost.coins;
  meta.skillBooks -= cost.books;
  meta.cultivation[bodyId] = cur + 1;
  return { ok: true, msg: `${BODY_NAMES[bodyId]} 修炼至 ${cur + 1} 级` };
}

// ---------------------------------------------------------------------------
// 天赋
// ---------------------------------------------------------------------------

export function talentTier(meta: MetaData, id: string): number {
  return meta.talents[id] || 0;
}

export function upgradeTalent(meta: MetaData, id: string): { ok: boolean; msg: string } {
  const def = TALENTS.find((t) => t.id === id);
  if (!def) return { ok: false, msg: '未知天赋' };
  const cur = talentTier(meta, id);
  if (cur >= TALENT_MAX_TIER) return { ok: false, msg: '已满阶' };
  const cost = TALENT_TIER_COST[cur];
  if (meta.jade < cost) return { ok: false, msg: `符玉不足（需 ${cost}）` };
  meta.jade -= cost;
  meta.talents[id] = cur + 1;
  return { ok: true, msg: `${def.name} 提升至 ${cur + 1} 阶` };
}

export function talentSpent(meta: MetaData, id: string): number {
  const tier = talentTier(meta, id);
  let sum = 0;
  for (let i = 0; i < tier; i++) sum += TALENT_TIER_COST[i];
  return sum;
}

export function resetTalents(meta: MetaData): { ok: boolean; refund: number } {
  let refund = 0;
  for (const t of TALENTS) {
    refund += talentSpent(meta, t.id);
    delete meta.talents[t.id];
  }
  meta.jade += refund;
  return { ok: true, refund };
}

// ---------------------------------------------------------------------------
// 图鉴
// ---------------------------------------------------------------------------

export function unlockCodex(meta: MetaData, ids: string[]): string[] {
  const added: string[] = [];
  for (const id of ids) {
    if (!CODEX_ENTRIES.some((e) => e.id === id)) continue;
    if (meta.codex[id]) continue;
    meta.codex[id] = true;
    added.push(id);
  }
  return added;
}

export function codexCount(meta: MetaData): number {
  return Object.keys(meta.codex).length;
}

export function codexBonusPct(meta: MetaData): number {
  return Math.min(8, codexCount(meta) * 0.25);
}

export function codexSeenFromBattle(result: { mode: string; level: number; mainId: string; evolved: boolean; synthesized: boolean; synthId: string; codexSeen?: string[] }): string[] {
  const ids: string[] = [`body:${result.mainId}`];
  if (result.evolved) ids.push(`evo:${result.mainId}`);
  if (result.synthesized && result.synthId) ids.push(`synth:${result.synthId}`);
  if (result.mainId.startsWith('shoot')) {
    ids.push('body:shoot_05');
    if (result.evolved) ids.push('evo:shoot_05');
  } else {
    ids.push('body:summon_03');
    if (result.evolved) ids.push('evo:summon_03');
  }
  if (result.codexSeen) {
    for (const c of result.codexSeen) ids.push(c);
  }
  return ids;
}

// ---------------------------------------------------------------------------
// 符匣抽卡
// ---------------------------------------------------------------------------

export function boxRollQuality(meta: MetaData, rand: () => number): number {
  const forcedOrange = meta.box.pityOrange >= 79;
  const forcedPurple = meta.box.pityPurple >= 9;
  let quality: number;
  if (forcedOrange) {
    // 橙色及以上：橙 3.5 / 红 0.5
    quality = rand() < 0.5 / 4.0 ? 5 : 4;
  } else if (forcedPurple) {
    // 紫色及以上：紫 8 / 橙 3.5 / 红 0.5
    const r = rand() * 12;
    quality = r < 8 ? 3 : r < 11.5 ? 4 : 5;
  } else {
    const total = 100;
    let r = rand() * total;
    const weights = QUALITIES.map((q) => q.weight);
    quality = 0;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        quality = i;
        break;
      }
    }
  }
  if (quality >= 3) meta.box.pityPurple = 0;
  else meta.box.pityPurple += 1;
  if (quality >= 4) meta.box.pityOrange = 0;
  else meta.box.pityOrange += 1;
  meta.box.totalDraws += 1;
  return quality;
}

export function drawBox(
  meta: MetaData,
  count: 1 | 10,
  payment: 'jade' | 'freeAd',
  nowMs: number,
  rand: () => number = Math.random,
): { ok: boolean; msg: string; artifacts: Artifact[] } {
  ensureDateState(meta, nowMs);
  if (payment === 'freeAd') {
    if (count !== 1) return { ok: false, msg: '广告免费抽仅支持单抽', artifacts: [] };
    if (meta.box.freeAdUsed >= BOX_FREE_AD_DAILY) return { ok: false, msg: '今日广告免费抽已用完', artifacts: [] };
  } else {
    const cost = count === 10 ? BOX_COST_TEN : BOX_COST_SINGLE;
    if (meta.jade < cost) return { ok: false, msg: `符玉不足（需 ${cost}）`, artifacts: [] };
    meta.jade -= cost;
  }
  if (payment === 'freeAd') meta.box.freeAdUsed += 1;
  const artifacts: Artifact[] = [];
  for (let i = 0; i < count; i++) {
    const q = boxRollQuality(meta, rand);
    artifacts.push(rollArtifact(meta, rand, q));
  }
  return { ok: true, msg: `获得 ${count} 件符器`, artifacts };
}

// ---------------------------------------------------------------------------
// 签到
// ---------------------------------------------------------------------------

export function signinClaimable(meta: MetaData, nowMs: number): boolean {
  const dk = dateKeyOf(nowMs);
  return meta.signin.day < 7 && meta.signin.lastDate !== dk;
}

export function claimSignin(meta: MetaData, nowMs: number, rand: () => number = Math.random): { ok: boolean; msg: string; day: number } {
  const dk = dateKeyOf(nowMs);
  if (meta.signin.day >= 7) return { ok: false, msg: '七日签到已完成', day: meta.signin.day };
  if (meta.signin.lastDate === dk) return { ok: false, msg: '今日已签到', day: meta.signin.day };
  const day = meta.signin.day + 1;
  meta.signin.day = day;
  meta.signin.lastDate = dk;
  if (day === 1) meta.jade += 50;
  else if (day === 2) meta.coins += 500;
  else if (day === 3) meta.artifactMat += 20;
  else if (day === 4) meta.jade += 80;
  else if (day === 5) meta.skillBooks += 10;
  else if (day === 6) meta.artifactMat += 30;
  else if (day === 7) rollArtifact(meta, rand, 4);
  return { ok: true, msg: `第 ${day} 天签到奖励已领取`, day };
}

export function signinRewardLabel(day: number): string {
  const r = SIGNIN_REWARDS.find((x) => x.day === day);
  return r ? r.label : '';
}

// ---------------------------------------------------------------------------
// 战斗结算、日常/周常、成就、新手目标
// ---------------------------------------------------------------------------

export interface MetaBattleResult {
  victory: boolean;
  mode: string;
  level: number;
  mainId: string;
  wave: number;
  waveCount: number;
  wavesCleared: number;
  hpPct: number;
  time: number;
  kills: number;
  evolved: boolean;
  synthesized: boolean;
  synthId: string;
  synthName: string;
  refreshesUsed: number;
  ultUses: number;
  manualUltUses: number;
  seed: number;
  codexSeen?: string[];
}

export interface RewardSummary {
  coins: number;
  jade: number;
  artifactMat: number;
  skillBooks: number;
  lines: string[];
}

function emptyReward(): RewardSummary {
  return { coins: 0, jade: 0, artifactMat: 0, skillBooks: 0, lines: [] };
}

export function grantMainBattle(meta: MetaData, result: MetaBattleResult, nowMs: number): RewardSummary {
  ensureDateState(meta, nowMs);
  const rew = emptyReward();
  meta.stats.playsTotal += 1;
  meta.stats.killsTotal += Math.max(0, result.kills);
  meta.daily.kills += Math.max(0, result.kills);
  meta.weekly.kills += Math.max(0, result.kills);
  meta.daily.ults += Math.max(0, result.ultUses);
  meta.stats.ultUsesTotal += Math.max(0, result.ultUses);
  if (result.mode === 'main') {
    meta.daily.battles += 1;
    const lv = Math.min(30, Math.max(1, result.level));
    const chapter = Math.ceil(lv / 10);
    if (result.victory) {
      const baseCoins = 100 + lv * 10;
      const clearJade = [10, 15, 20][chapter - 1];
      const firstClear = lv > meta.stats.clearedMax;
      rew.coins += baseCoins;
      rew.jade += clearJade;
      rew.lines.push(`通关金币 +${baseCoins}`, `通关符玉 +${clearJade}`);
      if (firstClear) {
        const jadeFirst = [30, 50, 80][chapter - 1];
        rew.coins += 150;
        rew.jade += jadeFirst;
        rew.lines.push(`首通额外金币 +150`, `首通额外符玉 +${jadeFirst}`);
      }
      meta.stats.clearedMax = Math.max(meta.stats.clearedMax, lv);
      if (!meta.weekly.clearedLevels.includes(lv)) meta.weekly.clearedLevels.push(lv);
      meta.stats.clearCount += 1;
      if (result.hpPct >= 100) meta.stats.noDamageClears += 1;
      if (result.manualUltUses >= 5) meta.stats.manualUltClears += 1;
      if (result.refreshesUsed === 0) meta.stats.noRefreshClears += 1;
    } else {
      const consolation = Math.floor(((100 + lv * 10) * Math.max(0, result.wavesCleared)) / Math.max(1, result.waveCount));
      rew.coins += consolation;
      rew.lines.push(`失败安慰金币 +${consolation}`);
    }
  }
  // 符法合成统计（任意模式）
  if (result.synthesized && result.synthId) {
    if (!meta.stats.synthForms.includes(result.synthId)) meta.stats.synthForms.push(result.synthId);
    meta.stats.synthCount += 1;
  }
  if (result.victory && result.waveCount > 3) {
    // 完成精英波（三选二）后计入新手目标
    meta.stats.elitePickDone += 1;
  }
  meta.coins += rew.coins;
  meta.jade += rew.jade;
  meta.artifactMat += rew.artifactMat;
  meta.skillBooks += rew.skillBooks;
  unlockCodex(meta, codexSeenFromBattle(result));
  refreshAchievements(meta);
  return rew;
}

export function grantDungeonBattle(
  meta: MetaData,
  type: 'artifact' | 'skill',
  tier: number,
  victory: boolean,
  nowMs: number,
  kills = 0,
  ults = 0,
): RewardSummary {
  ensureDateState(meta, nowMs);
  const rew = emptyReward();
  meta.stats.playsTotal += 1;
  meta.stats.killsTotal += Math.max(0, kills);
  meta.daily.kills += Math.max(0, kills);
  meta.weekly.kills += Math.max(0, kills);
  meta.daily.ults += Math.max(0, ults);
  meta.stats.ultUsesTotal += Math.max(0, ults);
  meta.daily.battles += 1;
  if (!victory) return rew;
  const t = clampInt(tier, 1, 3);
  const usedKey = type === 'artifact' ? 'artifactUsed' : 'skillUsed';
  if (meta.dungeons[usedKey] >= DUNGEON_DAILY_FREE) {
    rew.lines.push('今日免费次数已用完（奖励未发放）');
    return rew;
  }
  meta.dungeons[usedKey] += 1;
  const scale = 1 + 0.1 * (t - 1);
  rew.coins = 150;
  if (type === 'artifact') rew.artifactMat = Math.floor(8 * scale);
  else rew.skillBooks = Math.floor(2 * scale);
  meta.coins += rew.coins;
  meta.artifactMat += rew.artifactMat;
  meta.skillBooks += rew.skillBooks;
  rew.lines.push(`金币 +${rew.coins}`, type === 'artifact' ? `符器材料 +${rew.artifactMat}` : `技能书 +${rew.skillBooks}`);
  refreshAchievements(meta);
  return rew;
}

export function canEnterDungeon(meta: MetaData, type: 'artifact' | 'skill', nowMs: number): boolean {
  ensureDateState(meta, nowMs);
  return (type === 'artifact' ? meta.dungeons.artifactUsed : meta.dungeons.skillUsed) < DUNGEON_DAILY_FREE;
}

export function dungeonRemaining(meta: MetaData, type: 'artifact' | 'skill', nowMs: number): number {
  ensureDateState(meta, nowMs);
  return Math.max(0, DUNGEON_DAILY_FREE - (type === 'artifact' ? meta.dungeons.artifactUsed : meta.dungeons.skillUsed));
}

export function canStartDailyTide(meta: MetaData, nowMs: number): boolean {
  ensureDateState(meta, nowMs);
  return !meta.dailyTide.freeUsed;
}

export function startDailyTide(meta: MetaData, nowMs: number): { ok: boolean; msg: string } {
  ensureDateState(meta, nowMs);
  if (meta.dailyTide.freeUsed) return { ok: false, msg: '今日免费次数已用完' };
  meta.dailyTide.freeUsed = true;
  return { ok: true, msg: '进入每日符潮' };
}

export function grantDailyTide(meta: MetaData, result: MetaBattleResult, nowMs: number): RewardSummary {
  ensureDateState(meta, nowMs);
  const rew = emptyReward();
  meta.stats.playsTotal += 1;
  meta.stats.killsTotal += Math.max(0, result.kills);
  meta.daily.kills += Math.max(0, result.kills);
  meta.weekly.kills += Math.max(0, result.kills);
  meta.daily.ults += Math.max(0, result.ultUses);
  meta.stats.ultUsesTotal += Math.max(0, result.ultUses);
  meta.daily.tideDone += 1;
  const tide = meta.dailyTide;
  const better =
    result.victory
      ? tide.bestTime === null ||
        result.time < tide.bestTime ||
        (result.time === tide.bestTime && result.hpPct > tide.bestHpPct)
      : tide.bestTime === null && result.wavesCleared > tide.bestWaves;
  if (better) {
    tide.bestWaves = Math.max(tide.bestWaves, result.wavesCleared);
    tide.bestHpPct = result.hpPct;
    tide.bestMain = result.mainId;
    if (result.victory) tide.bestTime = result.time;
  }
  if (result.victory && !tide.firstRewardClaimed) {
    tide.firstRewardClaimed = true;
    rew.jade += 20;
    rew.coins += 200;
    meta.jade += 20;
    meta.coins += 200;
    rew.lines.push('符潮首次完成：符玉 +20', '金币 +200');
  }
  if (result.victory && meta.stats.tideLastDate !== dateKeyOf(nowMs)) {
    meta.stats.tideLastDate = dateKeyOf(nowMs);
    meta.stats.tideCompletedDays += 1;
  }
  if (result.synthesized && result.synthId && !meta.stats.synthForms.includes(result.synthId)) {
    meta.stats.synthForms.push(result.synthId);
    meta.stats.synthCount += 1;
  }
  unlockCodex(meta, codexSeenFromBattle(result));
  refreshAchievements(meta);
  return rew;
}

export function claimDailyTasks(meta: MetaData, nowMs: number): { ok: boolean; msg: string; reward?: RewardSummary } {
  ensureDateState(meta, nowMs);
  if (meta.daily.claimed) return { ok: false, msg: '今日日常奖励已领取' };
  for (const t of DAILY_TASKS) {
    if ((meta.daily as unknown as Record<string, number>)[t.id] < t.target) {
      return { ok: false, msg: '仍有日常任务未完成' };
    }
  }
  meta.daily.claimed = true;
  meta.jade += 30;
  meta.coins += 500;
  meta.skillBooks += 2;
  const reward: RewardSummary = { coins: 500, jade: 30, artifactMat: 0, skillBooks: 2, lines: ['符玉 +30', '金币 +500', '技能书 +2'] };
  return { ok: true, msg: '日常奖励已领取', reward };
}

export function claimWeeklyTasks(meta: MetaData, nowMs: number): { ok: boolean; msg: string; reward?: RewardSummary } {
  ensureDateState(meta, nowMs);
  if (meta.weekly.claimed) return { ok: false, msg: '本周奖励已领取' };
  if (
    meta.weekly.clearedLevels.length < 8 ||
    meta.weekly.fusions < 3 ||
    meta.weekly.kills < 2000
  ) {
    return { ok: false, msg: '仍有周常任务未完成' };
  }
  meta.weekly.claimed = true;
  meta.jade += 80;
  meta.artifactMat += 30;
  const reward: RewardSummary = { coins: 0, jade: 80, artifactMat: 30, skillBooks: 0, lines: ['符玉 +80', '符器材料 +30'] };
  return { ok: true, msg: '周常奖励已领取', reward };
}

export function refreshAchievements(meta: MetaData): string[] {
  const s = meta.stats;
  const unlockedNow: string[] = [];
  const unlock = (id: string, cond: boolean) => {
    if (cond && meta.achievements[id] !== 'unlocked' && meta.achievements[id] !== 'claimed') {
      meta.achievements[id] = 'unlocked';
      unlockedNow.push(id);
    }
  };
  unlock('first3', s.clearedMax >= 3);
  unlock('firstSynth', s.synthCount >= 1);
  unlock('sixSynth', s.synthForms.length >= 6);
  unlock('clear10', s.clearedMax >= 10);
  unlock('clear20', s.clearedMax >= 20);
  unlock('clear30', s.clearedMax >= 30);
  unlock('noDamage', s.noDamageClears >= 1);
  unlock('manualUlt', s.manualUltClears >= 1);
  unlock('noRefresh', s.noRefreshClears >= 1);
  unlock('tideStar', s.tideCompletedDays >= 1);
  return unlockedNow;
}

export function claimAchievement(meta: MetaData, id: string): { ok: boolean; msg: string; jade?: number } {
  refreshAchievements(meta);
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return { ok: false, msg: '未知成就' };
  const state = meta.achievements[id];
  if (state === 'claimed') return { ok: false, msg: '已领取' };
  if (state !== 'unlocked') return { ok: false, msg: '尚未达成' };
  meta.achievements[id] = 'claimed';
  meta.jade += def.jade;
  return { ok: true, msg: `领取 ${def.jade} 符玉`, jade: def.jade };
}

export function newbieGoalMet(meta: MetaData, day: number): boolean {
  const s = meta.stats;
  switch (day) {
    case 1:
      return s.clearedMax >= 3 && s.synthCount >= 1;
    case 2:
      return s.tideCompletedDays >= 1 && s.enhances >= 3;
    case 3:
      return s.clearedMax >= 8 && s.fusions >= 2;
    case 4:
      return s.clearedMax >= 12 && codexCount(meta) >= 6;
    case 5:
      return s.clearedMax >= 16 && s.elitePickDone >= 1;
    case 6:
      return s.clearedMax >= 20 && s.ultUsesTotal >= 8;
    case 7:
      return s.clearedMax >= 24 && codexCount(meta) >= 15;
    default:
      return false;
  }
}

export function claimNewbieGoal(meta: MetaData, day: number, rand: () => number = Math.random): { ok: boolean; msg: string } {
  if (day < 1 || day > 7) return { ok: false, msg: '无效目标' };
  if (meta.newbieGoals[String(day)]) return { ok: false, msg: '已领取' };
  if (!newbieGoalMet(meta, day)) return { ok: false, msg: '目标尚未达成' };
  meta.newbieGoals[String(day)] = true;
  const rewards: Record<number, () => string> = {
    1: () => {
      meta.jade += 40;
      meta.artifactMat += 10;
      return '符玉 40 + 符器材料 10';
    },
    2: () => {
      meta.jade += 40;
      meta.coins += 300;
      return '符玉 40 + 金币 300';
    },
    3: () => {
      meta.jade += 50;
      meta.skillBooks += 5;
      return '符玉 50 + 技能书 5';
    },
    4: () => {
      meta.jade += 50;
      meta.artifactMat += 20;
      return '符玉 50 + 符器材料 20';
    },
    5: () => {
      meta.jade += 60;
      meta.coins += 500;
      return '符玉 60 + 金币 500';
    },
    6: () => {
      meta.jade += 60;
      meta.skillBooks += 8;
      return '符玉 60 + 技能书 8';
    },
    7: () => {
      meta.jade += 80;
      rollArtifact(meta, rand, 3);
      return '符玉 80 + 紫色符器 1 件';
    },
  };
  const label = rewards[day]();
  return { ok: true, msg: `领取：${label}` };
}

// ---------------------------------------------------------------------------
// 免费宝箱 / 离线 / 扫荡（时间制）
// ---------------------------------------------------------------------------

export function chestReady(meta: MetaData, nowMs: number): boolean {
  return nowMs - meta.chest.lastClaimAt >= CHEST_INTERVAL_MS;
}

export function claimChest(meta: MetaData, nowMs: number): { ok: boolean; msg: string; coins?: number; mat?: number } {
  if (!chestReady(meta, nowMs)) {
    const leftMs = CHEST_INTERVAL_MS - (nowMs - meta.chest.lastClaimAt);
    const mins = Math.ceil(leftMs / 60000);
    return { ok: false, msg: `宝箱冷却中（约 ${mins} 分钟）` };
  }
  const coins = 80 + meta.stats.clearedMax * 10;
  const mat = 5;
  meta.coins += coins;
  meta.artifactMat += mat;
  meta.chest.lastClaimAt = nowMs;
  return { ok: true, msg: `宝箱：金币 ${coins} + 符器材料 ${mat}`, coins, mat };
}

export function collectOffline(meta: MetaData, nowMs: number): { coins: number; mat: number; hours: number } {
  const hoursRaw = meta.lastSeenAt > 0 ? (nowMs - meta.lastSeenAt) / 3600000 : 0;
  const hours = Math.max(0, Math.min(OFFLINE_MAX_HOURS, hoursRaw));
  const coins = Math.floor(hours * 20 * (1 + meta.stats.clearedMax * 0.1));
  const mat = Math.floor(hours * 2);
  meta.coins += coins;
  meta.artifactMat += mat;
  meta.lastSeenAt = nowMs;
  return { coins, mat, hours: Math.round(hours * 10) / 10 };
}

export function sweepLevel(meta: MetaData, level: number, nowMs: number): { ok: boolean; msg: string; coins?: number; mat?: number } {
  ensureDateState(meta, nowMs);
  if (level < 1 || level > meta.stats.clearedMax) return { ok: false, msg: '需先通关该关' };
  if (meta.sweepUsed[String(level)]) return { ok: false, msg: '今日该关已扫荡' };
  meta.sweepUsed[String(level)] = true;
  const coins = 50 + level * 5;
  const mat = 3;
  meta.coins += coins;
  meta.artifactMat += mat;
  return { ok: true, msg: `扫荡：金币 ${coins} + 符器材料 ${mat}`, coins, mat };
}

// ---------------------------------------------------------------------------
// 广告占位接口（未配置广告位时不发放任何奖励；真实接入由 AdService 回调触发）
// ---------------------------------------------------------------------------

/** 按当前时间刷新每日/每周/符潮/副本/宝箱计数（UI 进入主界面与结算时调用）。 */
export function ensureMetaDay(meta: MetaData, nowMs: number): void {
  ensureDateState(meta, nowMs);
}

export function adRewardStatus(meta: MetaData, kind: 'boxFree' | 'settleDouble' | 'dungeonExtra' | 'tideExtra' | 'chestExtra', nowMs: number): { available: boolean; used: number; limit: number; label: string } {
  ensureDateState(meta, nowMs);
  switch (kind) {
    case 'boxFree':
      return { available: meta.box.freeAdUsed < BOX_FREE_AD_DAILY, used: meta.box.freeAdUsed, limit: BOX_FREE_AD_DAILY, label: '符匣免费抽' };
    case 'settleDouble':
      return { available: false, used: 0, limit: 3, label: '结算翻倍（需接入广告位）' };
    case 'dungeonExtra':
      return { available: false, used: 0, limit: 1, label: '副本次数 +1（需接入广告位）' };
    case 'tideExtra':
      return { available: !meta.dailyTide.adUsed, used: meta.dailyTide.adUsed ? 1 : 0, limit: 1, label: '每日符潮次数 +1（需接入广告位）' };
    case 'chestExtra':
      return { available: meta.chest.adUsed < CHEST_DAILY_AD, used: meta.chest.adUsed, limit: CHEST_DAILY_AD, label: '免费宝箱再领（需接入广告位）' };
  }
}

// ---------------------------------------------------------------------------
// 战斗加成汇总
// ---------------------------------------------------------------------------

export function computeCombatMods(meta: MetaData): MetaCombatMods {
  const bodyDmgPct: Record<string, number> = {};
  for (const id of BODY_IDS) {
    const lv = cultivationLevel(meta, id);
    if (lv > 0) bodyDmgPct[id] = (bodyDmgPct[id] || 0) + lv * 3;
  }
  let allDmgPct = 0;
  let eliteBossPct = 0;
  let critChancePct = 0;
  let critDmgPct = 0;
  let intervalPct = 0;
  let maxHpPct = 0;
  let initialEnergy = 0;
  let shootSubPct = 0;
  let summonSubPct = 0;
  for (const a of meta.artifacts) {
    const sd = slotDef(a.slot);
    const mv = artifactMainValue(a);
    if (sd.stat === 'allDmgPct') allDmgPct += mv;
    else if (sd.stat === 'critChancePct') critChancePct += mv;
    else if (sd.stat === 'maxHpPct') maxHpPct += mv;
    else if (sd.stat === 'initialEnergy') initialEnergy += mv;
    else if (sd.stat === 'intervalPct') intervalPct += mv;
    else if (sd.stat === 'eliteBossPct') eliteBossPct += mv;
    for (const s of a.subs) {
      if (s.stat === 'allDmgPct') allDmgPct += s.value;
      else if (s.stat === 'shootDmgPct') shootSubPct += s.value;
      else if (s.stat === 'summonDmgPct') summonSubPct += s.value;
      else if (s.stat === 'critChancePct') critChancePct += s.value;
      else if (s.stat === 'critDmgPct') critDmgPct += s.value;
      else if (s.stat === 'maxHpPct') maxHpPct += s.value;
      else if (s.stat === 'initialEnergy') initialEnergy += s.value;
    }
  }
  if (shootSubPct > 0) for (const id of SHOOT_BODY_IDS) bodyDmgPct[id] = (bodyDmgPct[id] || 0) + shootSubPct;
  if (summonSubPct > 0) for (const id of SUMMON_BODY_IDS) bodyDmgPct[id] = (bodyDmgPct[id] || 0) + summonSubPct;

  let energyGainPct = 0;
  let ultDmgPct = 0;
  let damageTakenPct = 0;
  for (const t of TALENTS) {
    const tier = talentTier(meta, t.id);
    if (t.stat === 'energyGainPct') energyGainPct += tier * t.perTier;
    else if (t.stat === 'ultDmgPct') ultDmgPct += tier * t.perTier;
    else if (t.stat === 'allDmgPct') allDmgPct += tier * t.perTier;
    else if (t.stat === 'maxHpPct') maxHpPct += tier * t.perTier;
    else if (t.stat === 'damageTakenPct') damageTakenPct += tier * t.perTier;
  }
  const wudao = talentTier(meta, 'wudao');
  return {
    allDmgPct,
    eliteBossPct,
    critChancePct,
    critDmgPct,
    intervalPct,
    maxHpPct,
    damageTakenPct,
    energyGainPct,
    ultDmgPct,
    initialEnergy,
    bodyDmgPct,
    codexAllDmgPct: codexBonusPct(meta),
    extraCandidates: wudao > 0 ? 1 : 0,
    extraCandidatePicks: wudao,
  };
}

export function combatPowerEstimate(mods: MetaCombatMods): number {
  let bodySum = 0;
  for (const v of Object.values(mods.bodyDmgPct)) bodySum += v;
  return Math.round(
    100 +
      mods.allDmgPct * 4 +
      mods.codexAllDmgPct * 3 +
      mods.eliteBossPct * 2 +
      mods.critChancePct * 6 +
      mods.critDmgPct * 0.8 +
      mods.intervalPct * 4 +
      mods.maxHpPct * 4 +
      mods.damageTakenPct * 3 +
      mods.energyGainPct * 2 +
      mods.ultDmgPct * 2 +
      mods.initialEnergy * 1.2 +
      bodySum * 2.5,
  );
}

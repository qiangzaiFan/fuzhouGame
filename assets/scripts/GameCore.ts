// 《符符大作战》M1 核心玩法模拟层（纯 TypeScript，不依赖 Cocos / wx 运行时）
// 数值与规则见《符符大作战_游戏策划案_V2.0.md》第 2–4 章与附录 B。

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

export const LEVEL_COUNT = 5;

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

// ---------------------------------------------------------------------------
// 内容定义（M1：2 主修 + 搭档 + 蜕变 + 合成 + 通用/符诀 + 5 关）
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

export const MAIN_IDS: readonly string[] = ['shoot_01', 'summon_01'];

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
  synth_array: {
    id: 'synth_array',
    mainId: 'summon_01',
    partnerId: 'summon_03',
    name: '阵台同契符',
    formula: '双阙镇妖台 + 封灵法阵',
    desc: '继承双阙镇妖台与三叠封灵阵；符台每 5 次攻击引发一道冲击波（30%P，最多穿透 3 目标，副台共享 2 秒冷却）',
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

export interface LevelDef {
  id: number;
  name: string;
  tagline: string;
  eliteName: string;
  bossName: string;
  bossDmg: number;
}

export const LEVELS: readonly LevelDef[] = [
  { id: 1, name: '符墟入口', tagline: '认识选卡与合成', eliteName: '符盾魇', bossName: '碎符聚魇·初聚', bossDmg: 50 },
  { id: 2, name: '旧符街', tagline: '远程优先级与定符', eliteName: '符盾魇', bossName: '碎符聚魇·分流', bossDmg: 55 },
  { id: 3, name: '风符廊', tagline: '快速敌人处理', eliteName: '符盾魇', bossName: '碎符聚魇·疾契', bossDmg: 60 },
  { id: 4, name: '残印庭', tagline: '持续清理与破盾', eliteName: '符盾魇', bossName: '碎符聚魇·重印', bossDmg: 65 },
  { id: 5, name: '阵心前庭', tagline: '首章综合', eliteName: '符盾魇', bossName: '碎符聚魇·聚核', bossDmg: 70 },
];

export function levelScaling(level: number) {
  const lv = clamp(level, 1, 30);
  return {
    ordinaryHp: 1 + 0.045 * (lv - 1),
    eliteHp: 1 + 0.065 * (lv - 1),
    bossHp: 1 + 0.06 * (lv - 1),
  };
}

// ---------------------------------------------------------------------------
// 战斗状态类型
// ---------------------------------------------------------------------------

export type EnemyKind = 'melee' | 'ranged' | 'buffer' | 'splitter' | 'child' | 'elite' | 'boss' | 'boss_core';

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
  hastePulse: number;
  spawnTimer: number;
  phase2: boolean;
  bossDingfuCd: number;
  hitFlash: number;
  isBossAdd: boolean;
}

export interface BodyState {
  power: number;
  skill: number;
  core: number;
}

export interface Fx {
  type: 'ring' | 'hit' | 'line' | 'banner' | 'floater' | 'ult' | 'dingfu' | 'aura' | 'poof' | 'slash';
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
  level: number;
  mainId: string;
  time: number;
  wave: number;
  wavesCleared: number;
  hpPct: number;
  bossHpPct: number | null;
  kills: number;
  maxCombo: number;
  evolved: boolean;
  synthesized: boolean;
  synthName: string;
  picks: number;
  refreshesUsed: number;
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

// ---------------------------------------------------------------------------
// 战斗主体
// ---------------------------------------------------------------------------

export interface BattleOptions {
  level: number;
  mainId: string;
  seed?: number;
}

export class Battle {
  readonly level: number;
  readonly mainId: string;
  readonly seed: number;
  private rng: () => number;

  state: 'running' | 'pick' | 'victory' | 'defeat' = 'running';
  paused = false;
  time = 0;
  wave = 0;

  enemies: Enemy[] = [];
  fx: Fx[] = [];
  bodies: Record<string, BodyState> = {};
  common: Record<string, number> = {};
  tricks: Set<string> = new Set();
  synthId: string | null = null;

  picksTaken = 0;
  refreshesUsed = 0;
  refreshLeft = 1;
  autoUlt = true;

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

  /** 当前选卡上下文（state === 'pick' 时非空）。 */
  activePick: PickContext | null = null;
  private pendingPickSources: PickSource[] = [];
  private pendingWaveAdvance = false;
  private bossSpawned = false;
  private bossDefeated = false;
  private waveQueue: WaveSpawnItem[] = [];
  private waveSpawnElapsed = 0;
  private allSpawned = false;
  private nextEnemyId = 1;

  private partnerGuaranteeConsumed = false;
  private synthGuaranteeConsumed = false;

  private paperTimer = 0;
  private bodyTimers: Record<string, number> = { main: 0, partner: 0 };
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
    this.level = clamp(Math.floor(options.level), 1, LEVEL_COUNT);
    this.mainId = BODY_DEFS[options.mainId] && BODY_DEFS[options.mainId].partnerId ? options.mainId : 'shoot_01';
    this.seed = options.seed ?? (Math.floor(Math.random() * 0xffffffff) >>> 0);
    this.rng = mulberry32(this.seed ^ Math.imul(this.level, 7919) ^ 0x9e3779b9);
    this.bodies[this.mainId] = { power: 0, skill: 0, core: 0 };
    this.maxHp = this.calcMaxHp();
    this.hp = this.maxHp;
    this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 40, { text: `第 ${this.level} 关`, sub: `${LEVELS[this.level - 1].name} · ${LEVELS[this.level - 1].tagline}`, color: '#8b2f2f', ttl: 1.1 });
    this.advanceWave();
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

  levelDef(): LevelDef {
    return LEVELS[this.level - 1];
  }

  waveBudget(): number {
    return this.wave >= 1 && this.wave <= ORB_BUDGETS_6W.length ? ORB_BUDGETS_6W[this.wave - 1] : 0;
  }

  nextThreshold(): number | null {
    return this.orbThresholdIdx < ORB_THRESHOLDS_6W.length ? ORB_THRESHOLDS_6W[this.orbThresholdIdx] : null;
  }

  layerOf(commonId: string): number {
    return this.common[commonId] || 0;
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
    this.tickEnemies(dt);
    if (this.state !== 'running') return;
    this.removeDead();
    this.checkWaveClear();
  }

  // ------------------------------ 输入操作 ------------------------------

  /** 轻点战斗区（世界坐标 0..400 × 0..712）：集火 / 对预警中的目标定符。 */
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
    if (prevFocus !== null && prevFocus !== best.id) this.triggerLianyin(best);
    // 定符：正在蓄力/危险预警、本次预警未定符过；Boss 每连续 10 秒最多 1 次
    if (best.state === 'windup' && !best.windupDingfuUsed && (!best.boss || best.bossDingfuCd <= 0)) {
      best.windupDingfuUsed = true;
      best.windupTimer += DINGFU_EXTEND;
      best.windupTotal += DINGFU_EXTEND;
      best.vulnTimer = Math.max(best.vulnTimer, DINGFU_VULN_TIME);
      if (best.boss) best.bossDingfuCd = BOSS_DINGFU_CD;
      this.addFx('dingfu', best.x, best.y, { r: best.r + 14, color: '#c9913a', ttl: 0.55, text: '定符' });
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

  /** 手动模式：在指定点释放满能万符迸发。 */
  castUltAt(x: number, y: number): boolean {
    if (this.state !== 'running' || this.paused) return false;
    if (this.energy < ULT_COST) return false;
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
    // 主修核心（未满 5 层）
    if (main.core < MAX_LAYER) keys.push(`core:${this.mainId}`);
    // 已拥有本体词条（主修核心另算；主修/搭档的威能、机巧与搭档核心）
    for (const id of Object.keys(this.bodies)) {
      const b = this.bodies[id];
      if (b.power < MAX_LAYER) keys.push(`power:${id}`);
      if (b.skill < MAX_LAYER) keys.push(`skill:${id}`);
      if (id !== this.mainId && b.core < MAX_LAYER) keys.push(`core:${id}`);
    }
    // 新本体（搭档）：第 2 波起、未拥有
    const partnerId = this.partnerId();
    if (this.wave >= 2 && !this.bodies[partnerId]) keys.push(`body:${partnerId}`);
    // 合成卡
    if (this.mainEvolved() && this.bodies[partnerId] && !this.synthId) keys.push(`synth:${this.mainId}`);
    // 通用数值
    for (const c of COMMON_DEFS) if (this.layerOf(c.id) < MAX_LAYER) keys.push(`common:${c.id}`);
    // 符诀行为卡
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
    while (chosen.length < 3 && pool.length > 0) {
      const pick = this.weightedPick(pool);
      if (!pick) break;
      chosen.push(pick);
      pool.splice(pool.indexOf(pick), 1);
    }
    // 补给：仅在有效候选不足三张时补入
    const supplies = ['supply:heal', 'supply:shield', 'supply:bag'];
    for (const s of supplies) {
      if (chosen.length >= 3) break;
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
      return {
        key,
        kind: 'common',
        title: `通用·${c.name}`,
        subtitle: `第 ${lay + 1}/5 层`,
        desc: c.desc,
        badge,
      };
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
        this.bodyTimers[`p_${id}`] = 0.4;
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
        this.addFx('ring', this.enemies.length ? this.enemies[0].x : DESIGN_W / 2, DESIGN_H / 2, { r: 150, color: '#c9913a', ttl: 0.9 });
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
      if (id === 'shield') this.shield = Math.max(this.shield, this.maxHp * 0.08);
    }
  }

  private calcMaxHp(): number {
    return Math.round(BOUNDARY_BASE_HP * (1 + 0.05 * this.layerOf('guben')));
  }

  // ------------------------------ 波次与刷怪 ------------------------------

  private advanceWave(): void {
    this.wave += 1;
    if (this.wave > WAVE_COUNT) {
      this.finishBattle(true);
      return;
    }
    this.allSpawned = false;
    this.waveSpawnElapsed = 0;
    this.waveQueue = this.buildWaveQueue(this.wave);
    this.addFx('floater', DESIGN_W / 2, DESIGN_H - 150, { text: `第 ${this.wave} 波`, color: '#7a2a2a', ttl: 1.0, vy: 12 });
    if (this.wave === ELITE_WAVE) {
      this.addFx('banner', DESIGN_W / 2, DESIGN_H - 190, { text: '精英来袭', sub: this.levelDef().eliteName, color: '#8b2f2f', ttl: 1.2 });
    }
    if (this.wave === BOSS_WAVE) {
      this.addFx('banner', DESIGN_W / 2, DESIGN_H - 190, { text: 'Boss 来袭', sub: this.levelDef().bossName, color: '#8b2f2f', ttl: 1.5 });
    }
  }

  private buildWaveQueue(wave: number): WaveSpawnItem[] {
    const q: WaveSpawnItem[] = [];
    let delay = 0.8;
    const push = (kind: EnemyKind, gap = 1.15) => {
      q.push({ kind, delay });
      delay += gap;
    };
    const lv = this.level;
    if (wave === BOSS_WAVE) {
      q.push({ kind: 'boss', delay: 1.6 });
      return q;
    }
    const budget = ORB_BUDGETS_6W[wave - 1];
    if (wave === ELITE_WAVE) {
      push('elite', 1.2);
      for (let i = 1; i < budget; i++) {
        const mix: EnemyKind[] = lv >= 2 ? ['melee', 'ranged', 'melee', 'ranged', 'melee'] : ['melee', 'melee', 'ranged'];
        push(mix[i % mix.length], 0.95);
      }
      return q;
    }
    for (let i = 0; i < budget; i++) {
      let kind: EnemyKind = 'melee';
      if (wave === 1) kind = i === budget - 1 && lv >= 3 ? 'ranged' : 'melee';
      else if (wave === 2) kind = i % 3 === 2 || (lv >= 2 && i % 4 === 1) ? 'ranged' : 'melee';
      else if (wave === 4) {
        if (i === 0 || i === budget - 1) kind = 'splitter';
        else if (i === 2 || i === budget - 3) kind = 'buffer';
        else if (i % 3 === 1) kind = 'ranged';
      } else if (wave === 5) {
        if (i === 1 || i === budget - 2) kind = 'buffer';
        else if (i === 0 || i === Math.floor(budget / 2)) kind = 'splitter';
        else if (i % 3 === 2) kind = 'ranged';
      }
      push(kind, 1.05);
    }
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

  private spawnEnemy(kind: EnemyKind, opts?: { summoned?: boolean; x?: number; y?: number }): Enemy {
    const sc = levelScaling(this.level);
    const rng = this.rng;
    const x = opts?.x ?? FIELD.left + 24 + rng() * (FIELD.right - FIELD.left - 48);
    const y = opts?.y ?? FIELD.spawnY - rng() * 16;
    const id = this.nextEnemyId++;
    const base: Enemy = {
      id,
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
      summoned: !!opts?.summoned,
      orb: 1,
      state: 'move',
      attackTimer: 0.4 + rng() * 0.4,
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
      hastePulse: 4,
      spawnTimer: 0,
      phase2: false,
      bossDingfuCd: 0,
      hitFlash: 0,
      isBossAdd: false,
    };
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
      base.r = 13;
    } else if (kind === 'child') {
      base.name = '幻符子体';
      base.hp = base.maxHp = 25 * sc.ordinaryHp;
      base.speed = 66;
      base.attackDamage = 10;
      base.attackInterval = 1.2;
      base.orb = 0;
      base.summoned = true;
      base.r = 9;
    } else if (kind === 'elite') {
      base.name = this.levelDef().eliteName;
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
    } else if (kind === 'boss') {
      base.name = this.levelDef().bossName;
      base.hp = base.maxHp = 8000 * sc.bossHp;
      base.speed = 28;
      base.stopY = 318;
      base.attackDamage = this.levelDef().bossDmg;
      base.attackInterval = 6;
      base.windupTotal = 1.8;
      base.attackTimer = 1.6;
      base.boss = true;
      base.orb = 0;
      base.r = 34;
      base.x = DESIGN_W / 2;
      base.spawnTimer = 9;
      this.bossSpawned = true;
    } else if (kind === 'boss_core') {
      base.name = '聚符核';
      base.hp = base.maxHp = 600 * sc.bossHp;
      base.speed = 0;
      base.stopY = base.y;
      base.attackDamage = 0;
      base.orb = 0;
      base.isCore = true;
      base.summoned = true;
      base.r = 20;
      base.x = DESIGN_W / 2;
      base.y = 360;
      base.coreTimer = 4.0;
    }
    if (opts?.summoned) {
      base.orb = 0;
      base.isBossAdd = kind === 'melee';
    }
    this.enemies.push(base);
    return base;
  }

  // ------------------------------ 敌人更新 ------------------------------

  private tickEnemies(dt: number): void {
    const snapshot = [...this.enemies];
    for (const e of snapshot) {
      if (e.hp <= 0) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.vulnTimer > 0) e.vulnTimer = Math.max(0, e.vulnTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.hasteTimer > 0) e.hasteTimer = Math.max(0, e.hasteTimer - dt);
      if (e.sealBurstCd > 0) e.sealBurstCd = Math.max(0, e.sealBurstCd - dt);
      if (e.boss && e.bossDingfuCd > 0) e.bossDingfuCd = Math.max(0, e.bossDingfuCd - dt);

      if (e.isCore) {
        e.coreTimer -= dt;
        if (e.coreTimer <= 0) {
          this.damageBoundary(90, '齐射');
          this.addFx('poof', e.x, e.y, { r: 28, color: '#a63b2a', ttl: 0.5 });
          e.hp = 0;
          e.splitDone = true;
          const boss = this.enemies.find((x) => x.boss && x.hp > 0);
          if (boss) boss.attackTimer = 2.4;
        }
        continue;
      }

      if (e.kind === 'elite') {
        e.shieldTimer = (e.shieldTimer + dt) % 5;
        e.exposed = e.shieldTimer >= 2;
      }

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      // 移动
      if (e.y > e.stopY) {
        const slowMul = e.slowTimer > 0 ? 1 - e.slowPct / 100 : 1;
        const hasteMul = e.hasteTimer > 0 ? 1.3 : 1;
        e.y = Math.max(e.stopY, e.y - e.speed * slowMul * hasteMul * dt);
        if (e.y <= e.stopY && e.kind === 'ranged') {
          // 到达射程起点，立即进入蓄力循环
          e.attackTimer = Math.min(e.attackTimer, 0.6);
        }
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
        continue;
      }

      // 到位后攻击
      if (e.kind === 'ranged' || e.kind === 'elite' || e.kind === 'boss') {
        if (e.state === 'move') e.state = 'idle';
        if (e.state === 'idle') {
          e.attackTimer -= dt;
          if (e.kind === 'boss') {
            e.spawnTimer -= dt;
            if (e.spawnTimer <= 0 && !e.phase2) {
              e.spawnTimer = 12;
              this.bossSummon(e);
            }
          }
          if (e.attackTimer <= 0) {
            e.state = 'windup';
            e.windupTotal = e.kind === 'boss' ? 1.8 : e.kind === 'elite' ? 0.9 : 1.4;
            e.windupTimer = e.windupTotal;
            e.windupDingfuUsed = false;
          }
        } else if (e.state === 'windup') {
          e.windupTimer -= dt;
          if (e.windupTimer <= 0) {
            this.resolveEnemyAttack(e);
            e.state = 'idle';
            e.attackTimer = e.kind === 'boss' ? (e.phase2 ? 5 : 6) - Math.min(1.2, e.windupTotal) + 1.2 : e.attackInterval;
            if (e.kind === 'boss' && e.phase2) this.bossSummon(e);
          }
        }
      } else {
        // 近战 / 子体 / 分裂 / 加速
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer += e.attackInterval;
          this.damageBoundary(e.attackDamage);
          this.addFx('hit', e.x, e.y - 10, { r: 8, color: '#a63b2a', ttl: 0.25 });
        }
      }
      if (this.state !== 'running') return;
    }
  }

  private bossSummon(boss: Enemy): void {
    const adds = this.enemies.filter((e) => e.isBossAdd && e.hp > 0).length;
    if (adds >= 6) return;
    for (const dx of [-52, 52]) {
      this.spawnEnemy('melee', { summoned: true, x: clamp(boss.x + dx, 40, DESIGN_W - 40), y: boss.y + 24 });
    }
    this.addFx('ring', boss.x, boss.y, { r: 70, color: '#8b2f2f', ttl: 0.5 });
  }

  private resolveEnemyAttack(e: Enemy): void {
    let dmg = e.attackDamage;
    if (e.kind === 'boss' && e.phase2) dmg = Math.round(dmg * 1.25);
    this.damageBoundary(dmg, e.name);
    if (e.kind === 'boss' && e.phase2) {
      const core = this.enemies.find((x) => x.isCore && x.hp > 0);
      if (core) {
        core.hp = 0;
        core.splitDone = true;
      }
    }
    this.addFx('hit', e.x, e.y - 20, { r: 14, color: '#a63b2a', ttl: 0.35, text: `-${dmg}` });
  }

  // ------------------------------ 玩家攻击 ------------------------------

  private addEnergy(amount: number): void {
    if (amount <= 0 || this.state !== 'running') return;
    const scaled = amount * (1 + 0.04 * this.layerOf('junlian'));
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
    this.addFx('ring', this.enemyById(id)?.x ?? DESIGN_W / 2, this.enemyById(id)?.y ?? DESIGN_H / 2, { r: 20, color: '#c9913a', ttl: 0.35 });
  }

  private enemyById(id: number | null): Enemy | undefined {
    if (id === null) return undefined;
    return this.enemies.find((e) => e.id === id && e.hp > 0);
  }

  private aliveEnemies(): Enemy[] {
    return this.enemies.filter((e) => e.hp > 0);
  }

  /** 集火目标 → 距封界线最近的目标（y 最小者邻近封界线；y 越小越近）。 */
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

  private triggerLianyin(newTarget: Enemy): void {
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
    let pct = 4 * this.layerOf('sujian');
    const b = this.bodies[bodyId];
    if (b && (bodyId === 'summon_01')) pct += 8 * b.skill;
    if (this.ultHuiyuTimer > 0) pct += 12;
    if (this.ultZhenyaoTimer > 0 && (bodyId === 'summon_01' || bodyId === 'summon_03' || this.synthId === 'synth_array')) pct += 20;
    return Math.min(pct, 45);
  }

  private bodyInterval(bodyId: string): number {
    const base = BODY_DEFS[bodyId].baseInterval;
    const pct = this.intervalReductionPct(bodyId);
    const raw = base * (1 - pct / 100);
    return Math.max(base * MIN_INTERVAL_RATIO, raw);
  }

  private tickMainSource(dt: number): void {
    this.bodyTimers.main -= dt;
    if (this.bodyTimers.main > 0) return;
    const interval = this.bodyInterval(this.mainId);
    this.bodyTimers.main += interval;
    if (this.bodyTimers.main < 0) this.bodyTimers.main = interval;

    let anyHit = false;
    if (this.mainId === 'shoot_01') {
      if (this.synthId === 'synth_feather') {
        anyHit = this.fireShoot01(true) || anyHit;
        if (this.state !== 'running') return;
        anyHit = this.fireShoot05(true) || anyHit;
      } else if (this.mainEvolved()) {
        anyHit = this.fireShoot01(true);
      } else {
        anyHit = this.fireShoot01(false);
      }
    } else if (this.mainId === 'summon_01') {
      anyHit = this.fireSummon01(this.synthId === 'synth_array');
    }
    if (this.state !== 'running') return;
    if (anyHit) {
      this.addEnergy(1);
      this.tryFireYuwei();
    }
  }

  private tickPartnerSource(dt: number): void {
    const partnerId = this.partnerId();
    if (!this.bodies[partnerId] || this.synthId) return;
    if (partnerId === 'summon_03') return; // 法阵由 aura 持续结算
    const key = `p_${partnerId}`;
    if (this.bodyTimers[key] === undefined) this.bodyTimers[key] = 0.4;
    this.bodyTimers[key] -= dt;
    if (this.bodyTimers[key] > 0) return;
    const interval = this.bodyInterval(partnerId);
    this.bodyTimers[key] += interval;
    if (this.bodyTimers[key] < 0) this.bodyTimers[key] = interval;
    const hit = this.fireShoot05(false);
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

  private fireShoot01(evolved: boolean): boolean {
    const b = this.bodies.shoot_01;
    const core = b.core;
    const skill = b.skill;
    const primary = this.pickTarget();
    if (!primary) return false;
    let hitAny = false;
    const fxColor = '#b64a34';
    if (!evolved) {
      // 主箭 45%P
      const mainTargets = [primary, ...this.nearestEnemiesTo(primary.x, primary.y, skill, 0.3 * DESIGN_W, new Set([primary.id]))];
      for (const t of mainTargets) {
        const r = this.dealDamage(t, 45, { source: 'body', bodyId: 'shoot_01', canCrit: true });
        hitAny = hitAny || r.hit;
        this.addFx('line', DESIGN_W / 2, 150, { x2: t.x, y2: t.y, color: fxColor, ttl: 0.15 });
      }
      if (this.state !== 'running') return hitAny;
      // 分羽：2 枚 + 核心 1 层 +1
      const featherCount = 2 + (core >= 1 ? 1 : 0);
      const featherBase = 20 * (core >= 2 ? 1.25 : 1);
      const others = this.nearestEnemiesTo(primary.x, primary.y, featherCount, 0.32 * DESIGN_W, new Set([primary.id]));
      for (const t of others) {
        const r = this.dealDamage(t, featherBase, { source: 'body', bodyId: 'shoot_01', canCrit: true });
        hitAny = hitAny || r.hit;
        this.addFx('line', primary.x, primary.y, { x2: t.x, y2: t.y, color: '#d9a05a', ttl: 0.2 });
        if (core >= 5) {
          this.dealDamage(t, featherBase * 0.6, { source: 'body', bodyId: 'shoot_01', canCrit: true });
        }
      }
      return hitAny;
    }
    // 裂空千羽符：六向散羽，每枚 20%P（核心 4 层 +15%）；核心 5 层回返一次 60%
    const targets = this.aliveEnemies().sort((a, c) => a.y - c.y || a.id - c.id);
    if (targets.length === 0) return false;
    const featherBase = 20 * (core >= 4 ? 1.15 : 1);
    const feathers = 6;
    for (let i = 0; i < feathers; i++) {
      const t = targets[i % targets.length];
      if (t.hp <= 0) continue;
      const r = this.dealDamage(t, featherBase, { source: 'body', bodyId: 'shoot_01', canCrit: true });
      hitAny = hitAny || r.hit;
      this.addFx('line', DESIGN_W / 2, 160 + i * 14, { x2: t.x, y2: t.y, color: i % 2 ? fxColor : '#d9a05a', ttl: 0.18 });
      if (core >= 5 && t.hp > 0) {
        this.dealDamage(t, featherBase * 0.6, { source: 'body', bodyId: 'shoot_01', canCrit: true });
      }
      if (this.state !== 'running') return hitAny;
    }
    return hitAny;
  }

  private fireShoot05(synth: boolean): boolean {
    const b = this.bodies.shoot_05;
    const core = b.core;
    const skill = b.skill;
    const primary = this.pickTarget();
    if (!primary) return false;
    let hitAny = false;
    const radius = 0.16 * DESIGN_W * (1 + 0.1 * skill);
    const targets = [primary, ...this.nearestEnemiesTo(primary.x, primary.y, 2, radius, new Set([primary.id]))];
    for (const t of targets) {
      const r = this.dealDamage(t, 100, { source: 'body', bodyId: 'shoot_05', canCrit: true });
      hitAny = hitAny || r.hit;
    }
    this.addFx('line', primary.x, Math.min(DESIGN_H - 30, primary.y + 120), { x2: primary.x, y2: primary.y, color: '#3f6f9c', ttl: 0.28 });
    if (this.state !== 'running') return hitAny;
    if (core >= 1 && primary.hp > 0) {
      this.dealDamage(primary, core >= 2 ? 60 : 50, { source: 'body', bodyId: 'shoot_05', canCrit: true });
    } else if (core >= 1) {
      const t = targets.find((x) => x.hp > 0);
      if (t) this.dealDamage(t, core >= 2 ? 60 : 50, { source: 'body', bodyId: 'shoot_05', canCrit: true });
    }
    if (core >= 3) {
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
    // 合成追加：贯穿至少 3 个目标后回发 3 枚符羽（15%P）
    if (synth && targets.length >= 3) {
      const extra = this.nearestEnemiesTo(primary.x, primary.y, 3, 0.4 * DESIGN_W);
      for (const t of extra) {
        if (t.hp <= 0) continue;
        const r = this.dealDamage(t, 15, { source: 'synth', canCrit: false });
        hitAny = hitAny || r.hit;
      }
      this.addFx('ring', primary.x, primary.y, { r: 52, color: '#c9913a', ttl: 0.4 });
    }
    return hitAny;
  }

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

    // 主台重符
    const mainCount = (this.attackCounts.main_platform || 0) + 1;
    this.attackCounts.main_platform = mainCount;
    const heavyEvery = evolved ? 4 : 5;
    if (core >= 1 && mainCount % heavyEvery === 0 && primary.hp > 0) {
      const heavy = core >= 5 ? 45 : core >= 2 ? 35 : 25;
      hitAny = this.dealDamage(primary, heavy, { source: 'body', bodyId: 'summon_01', canCrit: true }).hit || hitAny;
      this.addFx('ring', primary.x, primary.y, { r: 26, color: '#c9913a', ttl: 0.3 });
    }
    if (this.state !== 'running') return hitAny;
    // 副台（双阙镇妖台）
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
    // 合成追加：符台每 5 次攻击冲击波（30%P，最多 3 目标，副台共享 2 秒冷却）
    if (synth && mainCount % 5 === 0 && this.shockCd <= 0) {
      this.shockCd = 2;
      const waveTargets = [primary, ...this.nearestEnemiesTo(primary.x, primary.y, 2, 0.2 * DESIGN_W, new Set([primary.id]))];
      for (const t of waveTargets) {
        if (t.hp <= 0) continue;
        this.dealDamage(t, 30, { source: 'synth', canCrit: false });
      }
      this.addFx('ring', primary.x, primary.y, { r: 70, color: '#c9913a', ttl: 0.45 });
    }
    return hitAny;
  }

  private tickAura(dt: number): void {
    const hasAura = (this.bodies.summon_03 && !this.synthId) || this.synthId === 'synth_array';
    if (!hasAura) return;
    if (this.auraEnergyTimer > 0) this.auraEnergyTimer = Math.max(0, this.auraEnergyTimer - dt);
    this.auraTimer -= dt;
    if (this.auraTimer > 0) return;
    this.auraTimer += 0.5;
    if (this.auraTimer < 0) this.auraTimer = 0.5;
    const b = this.bodies.summon_03;
    const core = b.core;
    const skill = b.skill;
    const radius = 0.28 * DESIGN_W * (1 + 0.08 * skill);
    const cx = DESIGN_W / 2;
    const cy = 380;
    let hitAny = false;
    const snapshot = [...this.enemies];
    for (const e of snapshot) {
      if (e.hp <= 0) continue;
      if (dist2(e.x, e.y, cx, cy) > radius * radius) continue;
      if (!e.elite && !e.boss && !e.isCore) {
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
    if (this.tricks.has('dingfuzhen') || this.trails.length || this.shockCd > 0) {
      this.addFx('aura', cx, cy, { r: radius, color: '#2f7d6a', ttl: 0.0 });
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
    opts: { source: 'paper' | 'body' | 'ult' | 'trick' | 'synth' | 'zone' | 'dot'; bodyId?: string; canCrit?: boolean; noEnergy?: boolean },
  ): { hit: boolean; crit: boolean; dealt: number } {
    if (!target || target.hp <= 0 || this.state !== 'running') return { hit: false, crit: false, dealt: 0 };
    const canCrit = !!opts.canCrit;
    const critChance = clamp(BASE_CRIT + 0.03 * this.layerOf('ruiguang'), 0, 1);
    const crit = canCrit && this.rng() < critChance ? true : false;

    let generalPct = 5 * this.layerOf('weineng');
    if (this.ultYuweiTimer > 0) generalPct += 6 * this.layerOf('yuwei');
    let bodyPct = 0;
    if (opts.bodyId && this.bodies[opts.bodyId]) bodyPct += 12 * this.bodies[opts.bodyId].power;
    let tempPct = 0;
    if (this.ultZhenyaoTimer > 0 && (opts.bodyId === 'summon_01' || opts.bodyId === 'summon_03' || this.synthId === 'synth_array')) {
      tempPct += 25;
    }
    let elitePct = 0;
    if ((target.elite || target.boss) && opts.source !== 'ult') elitePct += 4 * this.layerOf('pozhang');

    let vuln = 0;
    if (this.focusId === target.id) vuln += FOCUS_VULN_PCT;
    if (target.vulnTimer > 0) vuln += DINGFU_VULN_PCT;
    vuln = Math.min(MAX_VULN, vuln);

    let dmg = base * (1 + (generalPct + bodyPct + tempPct) / 100) * (1 + elitePct / 100) * (1 + vuln / 100);
    if (crit) dmg *= CRIT_DAMAGE;

    // 精英护盾阶段减伤 50%
    if (target.kind === 'elite' && !target.exposed) dmg *= 0.5;

    dmg = Math.max(1, Math.round(dmg * 10) / 10);
    target.hp -= dmg;
    target.hitFlash = 0.12;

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
    // Boss 50% 进入二阶段：生成可击破聚符核，集火击破可阻止一轮齐射
    if (target.boss && !target.phase2 && target.hp <= target.maxHp * 0.5) {
      target.phase2 = true;
      target.attackTimer = Math.min(target.attackTimer, 2.4);
      this.spawnEnemy('boss_core');
      this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 50, {
        text: '碎符·聚核',
        sub: '集火聚符核可阻止齐射',
        color: '#8b2f2f',
        ttl: 1.4,
      });
    }
    return { hit: true, crit, dealt: dmg };
  }

  private onEnemyDeath(e: Enemy): void {
    if (this.state !== 'running') return;
    // 聚符核被击破：取消 Boss 下一轮齐射
    if (e.isCore) {
      this.addFx('poof', e.x, e.y, { r: 28, color: '#c9913a', ttl: 0.5, text: '聚符核破' });
      this.removeFocusIf(e.id);
      return;
    }
    if (e.boss) {
      this.bossDefeated = true;
      this.addFx('poof', e.x, e.y, { r: 60, color: '#a63b2a', ttl: 0.8, text: 'Boss 击破' });
      this.kills += 1;
      this.finishBattle(true);
      return;
    }
    this.kills += 1;
    this.combo += 1;
    this.comboWindow = 2;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    // 分裂
    if (e.kind === 'splitter' && !e.splitDone) {
      e.splitDone = true;
      for (const dx of [-14, 14]) {
        const child = this.spawnEnemy('child', { summoned: true, x: clamp(e.x + dx, 26, DESIGN_W - 26), y: e.y });
        child.orb = 0;
      }
    }

    // 核心 5 层：封灵法阵死亡传 1 印
    const auraActive = (this.bodies.summon_03 && !this.synthId) || this.synthId === 'synth_array';
    if (auraActive && this.bodies.summon_03.core >= 5 && e.sealCount > 0 && !e.summoned) {
      const near = this.nearestEnemiesTo(e.x, e.y, 1, 0.2 * DESIGN_W, new Set([e.id]))[0];
      if (near) {
        near.sealCount += 1;
        this.addFx('line', e.x, e.y, { x2: near.x, y2: near.y, color: '#2f7d6a', ttl: 0.3 });
      }
    }

    // 集火目标死亡：余威诀准备 + 转移集火
    const wasFocus = this.focusId === e.id;
    if (wasFocus) {
      if (this.tricks.has('yuweijue')) {
        this.yuweiPending = true;
        this.yuweiX = e.x;
        this.yuweiY = e.y;
      }
      this.focusId = null;
      this.focusTimer = 0;
      // 转移至威胁最高（距封界线最近）的存活敌人，至少保留 2 秒
      const next = this.pickTarget();
      if (next && next.id !== e.id) {
        this.focusId = next.id;
        this.focusTimer = Math.max(this.focusTimer, 2);
        this.triggerLianyin(next);
      }
    }

    this.addFx('poof', e.x, e.y, { r: e.elite ? 34 : 16, color: '#a63b2a', ttl: 0.35 });

    // 符珠（Boss 波不产符珠；召唤物/子体不掉落）
    if (this.wave < BOSS_WAVE && e.orb > 0 && !e.summoned) {
      this.addOrbs(e.orb);
    }
  }

  private removeFocusIf(id: number): void {
    if (this.focusId === id) {
      this.focusId = null;
      this.focusTimer = 0;
    }
  }

  private addOrbs(n: number): void {
    if (this.wave >= BOSS_WAVE) return;
    this.orbs += n;
    while (this.orbThresholdIdx < ORB_THRESHOLDS_6W.length && this.orbs >= ORB_THRESHOLDS_6W[this.orbThresholdIdx]) {
      this.orbThresholdIdx += 1;
      this.pushPickSource('levelup');
      if (this.state !== 'running') return;
    }
  }

  private damageBoundary(raw: number, sourceName?: string): void {
    if (this.state !== 'running') return;
    const red = Math.min(MAX_DMG_REDUCTION, 0.02 * this.layerOf('huyi'));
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
    this.addFx('hit', FIELD.playerX, FIELD.playerY + 10, { r: 18, color: '#a63b2a', ttl: 0.35, text: sourceName ? `-${Math.round(dmg)}` : `-${Math.round(dmg)}` });
    if (this.hp <= 0) {
      this.hp = 0;
      this.finishBattle(false);
    }
  }

  // ------------------------------ 万符迸发 ------------------------------

  /** 系统推荐的万符迸发施放点：覆盖敌人最多、精英/Boss 加权，其次最接近封界线的敌人。 */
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
    this.energy = 0;
    const retain = 4 * this.layerOf('huanshi');
    if (retain > 0) this.energy = Math.min(ULT_COST, retain);

    if (this.tricks.has('huiyu')) this.ultHuiyuTimer = 4;
    if (this.layerOf('yuwei') > 0) this.ultYuweiTimer = 5;

    const isSummon = this.mainId === 'summon_01';
    if (isSummon) this.ultZhenyaoTimer = 5;

    this.addFx('ult', cx, cy, { r: ULT_RADIUS, color: '#c9913a', ttl: 0.75, text: isSummon ? '万符·镇妖' : '万符·归羽', sub: '万符迸发' });
    this.addFx('banner', DESIGN_W / 2, DESIGN_H / 2 + 12, { text: isSummon ? '万符·镇妖' : '万符·归羽', sub: '万符迸发', color: '#8b2f2f', ttl: 1.15 });

    const snapshot = [...this.enemies];
    for (const e of snapshot) {
      if (e.hp <= 0) continue;
      if (dist2(e.x, e.y, cx, cy) > ULT_RADIUS * ULT_RADIUS) continue;
      this.dealDamage(e, ULT_DAMAGE, { source: 'ult', canCrit: false });
      if (this.state !== 'running') return;
      if (e.hp <= 0) continue;
      // 禁锢：普通 1 秒；精英 0.5 秒；Boss 0.25 秒（硬控上限内）
      const stun = e.boss ? 0.25 : e.elite ? 0.5 : 1.0;
      if (!e.isCore) {
        e.stunTimer = Math.max(e.stunTimer, stun);
      }
      if (e.kind === 'elite') e.vulnTimer = Math.max(e.vulnTimer, 0);
    }
    if (isSummon) {
      // 万符·镇妖：大招后 5 秒内召唤物伤害 +25%、施放间隔缩短 20%（已在计算中）
      return;
    }
    // 万符·归羽：从边缘向中心收束 4 枚各 25%P 符羽，单敌最多额外受击两次
    const alive = this.aliveEnemies().filter((e) => dist2(e.x, e.y, cx, cy) <= (ULT_RADIUS + 30) * (ULT_RADIUS + 30));
    if (alive.length === 0) return;
    const hitCount = new Map<number, number>();
    for (let i = 0; i < 4; i++) {
      const candidates = alive.filter((e) => (hitCount.get(e.id) || 0) < 2 && e.hp > 0);
      if (candidates.length === 0) break;
      const t = candidates[i % candidates.length];
      hitCount.set(t.id, (hitCount.get(t.id) || 0) + 1);
      this.dealDamage(t, 25, { source: 'ult', canCrit: false });
      this.addFx('line', cx + Math.cos((i * Math.PI) / 2) * 150, cy + Math.sin((i * Math.PI) / 2) * 150, {
        x2: t.x,
        y2: t.y,
        color: '#c9913a',
        ttl: 0.4,
      });
      if (this.state !== 'running') return;
    }
  }

  // ------------------------------ 波次收尾与选卡推进 ------------------------------

  private removeDead(): void {
    this.enemies = this.enemies.filter((e) => e.hp > 0 && !(e.isCore && e.splitDone));
  }

  private checkWaveClear(): void {
    if (this.pendingWaveAdvance || this.state !== 'running') return;
    if (!this.allSpawned || this.enemies.length > 0) return;
    if (this.wave <= 0 || this.wave >= BOSS_WAVE) return;
    // 纳灵回元：每波清场恢复最大生命 0.4%/层（Boss 结算不再触发）
    const naling = this.layerOf('naling');
    if (naling > 0) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.004 * naling);
    this.pendingWaveAdvance = true;
    this.pushPickSource(this.wave === ELITE_WAVE ? 'elite' : 'clear');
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
    const boss = this.enemies.find((e) => e.boss);
    const wavesCleared = victory ? WAVE_COUNT : Math.max(0, this.wave - 1);
    this.result = {
      victory,
      level: this.level,
      mainId: this.mainId,
      time: Math.round(this.time * 10) / 10,
      wave: this.wave,
      wavesCleared,
      hpPct: Math.round((this.hp / this.maxHp) * 1000) / 10,
      bossHpPct: !victory && boss && boss.hp > 0 ? Math.round((boss.hp / boss.maxHp) * 1000) / 10 : null,
      kills: this.kills,
      maxCombo: this.maxCombo,
      evolved: this.mainEvolved(),
      synthesized: !!this.synthId,
      synthName: this.synthId ? SYNTH_FORMS[this.synthId].name : '',
      picks: this.picksTaken,
      refreshesUsed: this.refreshesUsed,
    };
  }

  // ------------------------------ 特效 ------------------------------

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
    if (this.fx.length > 160) this.fx.splice(0, this.fx.length - 160);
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
// 存档与关卡进度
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
    if (!Number.isInteger(lv) || lv < 1 || lv > 30) continue;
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
  if (!result.victory) return next;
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

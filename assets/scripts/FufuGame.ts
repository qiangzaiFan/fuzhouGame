import {
  _decorator,
  AudioClip,
  AudioSource,
  Button,
  Color,
  Component,
  EventTouch,
  Graphics,
  Label,
  Node,
  ResolutionPolicy,
  resources,
  screen,
  Sprite,
  SpriteFrame,
  sys,
  UITransform,
  Vec3,
  view,
} from 'cc';
import {
  Battle,
  BattleResult,
  BODY_DEFS,
  DESIGN_H,
  DESIGN_W,
  FIELD,
  GameMode,
  LEVELS,
  LEVEL_COUNT,
  MAIN_IDS,
  MODE_LABELS,
  OfferCardView,
  PROGRESS_KEY,
  ProgressData,
  SYNTH_FORMS,
  TUTORIAL_MAINS,
  ULT_COST,
  ULT_RADIUS,
  clearedMaxLevel,
  dailyTideMains,
  dailyTideSeed,
  emptyProgress,
  isLevelUnlocked,
  normalizeProgress,
  recordResult,
} from './GameCore';
import {
  ACHIEVEMENTS,
  ARTIFACT_SLOT_IDS,
  Artifact,
  ArtifactSlotId,
  BODY_IDS,
  BODY_NAMES,
  CODEX_ENTRIES,
  DAILY_TASKS,
  META_KEY,
  MetaData,
  NEWBIE_GOALS,
  QUALITIES,
  RewardSummary,
  SIGNIN_REWARDS,
  TALENTS,
  WEEKLY_TASKS,
  artifactMainValue,
  canEnterDungeon,
  canStartDailyTide,
  chestReady,
  claimAchievement,
  claimChest,
  claimDailyTasks,
  claimNewbieGoal,
  claimSignin,
  claimWeeklyTasks,
  collectOffline,
  combatPowerEstimate,
  computeCombatMods,
  createMeta,
  cultivationCost,
  cultivationLevel,
  dateKeyOf,
  drawBox,
  dungeonRemaining,
  enhanceArtifact,
  enhanceCost,
  ensureMetaDay,
  fuseArtifacts,
  fuseCost,
  grantDailyTide,
  grantDungeonBattle,
  grantMainBattle,
  newbieGoalMet,
  normalizeMeta,
  refreshAchievements,
  resetTalents,
  signinClaimable,
  slotDef,
  startDailyTide,
  substatName,
  substatUnit,
  sweepLevel,
  talentTier,
  upgradeCultivation,
  upgradeTalent,
  weekKeyOf,
} from './MetaCore';

const { ccclass } = _decorator;

const COL = {
  paper: '#f3e9d6',
  paperLight: '#fbf4e6',
  ink: '#231914',
  inkSoft: '#392b22',
  muted: '#665342',
  pale: '#e6d8bf',
  vermilion: '#9f2f1e',
  vermilionDark: '#6d1f15',
  jade: '#1e6655',
  gold: '#c58b2f',
  goldDark: '#775016',
  blue: '#2f5d88',
  night: '#1f1712',
};

const KIND_COLOR: Record<string, string> = {
  core: COL.vermilion,
  affix: COL.jade,
  body: COL.blue,
  synth: COL.goldDark,
  common: '#6b5a48',
  trick: '#7a4a7a',
  supply: COL.muted,
};

const KIND_LABEL: Record<string, string> = {
  core: '核心',
  affix: '词条',
  body: '本体',
  synth: '合成',
  common: '通用',
  trick: '符诀',
  supply: '补给',
};

const KIND_GLYPH: Record<string, string> = {
  core: '核',
  affix: '诀',
  body: '体',
  synth: '合',
  common: '通',
  trick: '变',
  supply: '补',
};

const EMBLEM_BY_BODY: Record<string, string> = {
  shoot_01: 'school_shoot_01',
  shoot_02: 'school_shoot_02',
  shoot_03: 'school_shoot_03',
  shoot_04: 'school_shoot_04',
  summon_01: 'school_summon_01',
  summon_02: 'school_summon_02',
};

const UI_ART_NAMES: readonly string[] = [
  'icon_levels',
  'icon_daily',
  'icon_dungeon',
  'icon_box',
  'icon_artifact',
  'icon_cultivation',
  'icon_talent',
  'icon_codex',
  'icon_signin',
  'icon_home',
  'icon_chest',
  'icon_ach',
  'res_coin',
  'res_jade',
  'res_mat',
  'res_book',
  'icon_help',
  'icon_settings',
  'icon_start',
  'avatar_master',
  'school_shoot_01',
  'school_shoot_02',
  'school_shoot_03',
  'school_shoot_04',
  'school_summon_01',
  'school_summon_02',
];

type Screen =
  | 'home'
  | 'hub'
  | 'levels'
  | 'mains'
  | 'battle'
  | 'daily'
  | 'dungeons'
  | 'box'
  | 'artifacts'
  | 'cultivation'
  | 'talents'
  | 'codex'
  | 'dailyhub';

type OverlayKind = 'none' | 'pick' | 'pause' | 'result' | 'toast';

function hex(hexColor: string, alpha = 255): Color {
  const c = new Color().fromHEX(hexColor);
  c.a = alpha;
  return c;
}

function shift(x: number, y: number): Vec3 {
  return new Vec3(x - DESIGN_W / 2, y - DESIGN_H / 2, 0);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function fmtTime(sec: number): string {
  return `${sec.toFixed(1)}s`;
}

function qualityName(q: number): string {
  return QUALITIES[clamp(q, 0, QUALITIES.length - 1)].name;
}

interface LabelOpts {
  align?: 'left' | 'center' | 'right';
  wrap?: boolean;
}

@ccclass('FufuGame')
export class FufuGame extends Component {
  private screen: Screen = 'home';
  private meta: MetaData = createMeta();
  private progress: ProgressData = emptyProgress();
  private battle: Battle | null = null;
  private battleMode: GameMode = 'main';
  private battleLevel = 1;
  private battleMain = 'shoot_01';
  private battleDateKey = '';
  private battleTier = 1;

  private pendingMode: GameMode = 'main';
  private pendingLevel = 1;
  private pendingMains: string[] = [];
  private pendingTier = 1;
  private chapter = 1;
  private lobbyLevel = 1;
  private artifactPage = 0;
  private codexTab: 'all' | 'body' | 'evolution' | 'synth' | 'other' = 'all';
  private codexPage = 0;
  private dailyTab: 'signin' | 'newbie' | 'tasks' | 'ach' = 'signin';

  private bgG: Graphics | null = null;
  private gameG: Graphics | null = null;
  private fxG: Graphics | null = null;
  private hudG: Graphics | null = null;
  private artHomeSprite: Sprite | null = null;
  private artBattleSprite: Sprite | null = null;
  private coverW = DESIGN_W;
  private coverH = DESIGN_H;
  private homeFrame: SpriteFrame | null = null;
  private battleFrame: SpriteFrame | null = null;
  private boxFrame: SpriteFrame | null = null;
  private menuFrame: SpriteFrame | null = null;
  private lobbyFrame: SpriteFrame | null = null;
  private stageFrames: Record<string, SpriteFrame> = {};
  private uiFrames: Record<string, SpriteFrame> = {};
  private menuLayer: Node | null = null;
  private hudLayer: Node | null = null;
  private overlayLayer: Node | null = null;
  private fxLabelLayer: Node | null = null;
  private uiFxG: Graphics | null = null;
  private uiBursts: { kind: 'ring' | 'spark'; x: number; y: number; t: number; ttl: number; color: string; r: number; vx: number; vy: number }[] = [];
  private uiPulses: { node: Node; base: Vec3; t: number; ttl: number; from: number; peak: number }[] = [];

  private sfxSource: AudioSource | null = null;
  private bgmSource: AudioSource | null = null;
  private audioClips: Record<string, AudioClip> = {};
  private currentBgm = '';
  private lastSfxAt: Record<string, number> = {};
  private userInteracted = false;

  private floaterPool: Label[] = [];
  private bannerTitle: Label | null = null;
  private bannerSub: Label | null = null;

  private topLabel: Label | null = null;
  private bossLabel: Label | null = null;
  private hpLabel: Label | null = null;
  private expLabel: Label | null = null;
  private energyLabel: Label | null = null;
  private buildLabel: Label | null = null;
  private hintLabel: Label | null = null;
  private autoLabel: Label | null = null;
  private ultLabel: Label | null = null;
  private ultSubLabel: Label | null = null;
  private autoButtonNode: Node | null = null;
  private ultG: Graphics | null = null;

  private paused = false;
  private overlayKind: OverlayKind = 'none';
  private pickShown = false;
  private resultShown = false;
  private pendingOfflineToast = '';

  private ultAiming = false;
  private ultAimMoved = false;
  private ultAimCancel = false;
  private ultAimX = 0;
  private ultAimY = 0;
  private ultStartX = 0;
  private ultStartY = 0;

  onLoad(): void {
    this.layout();
    this.loadAll();
    this.buildLayers();
    this.layout();
    this.node.on(Node.EventType.TOUCH_END, this.onCanvasTouch, this);
    this.node.on(Node.EventType.TOUCH_START, this.onFirstInteract, this);
    view.on('canvas-resize', this.layout, this);
    (globalThis as unknown as { __fufu?: FufuGame }).__fufu = this;
    this.setupAudio();
    this.loadArt();
    this.loadAudio();
    const now = Date.now();
    ensureMetaDay(this.meta, now);
    if (this.meta.lastSeenAt > 0) {
      const off = collectOffline(this.meta, now);
      if (off.coins > 0 || off.mat > 0) {
        this.pendingOfflineToast = `离线 ${off.hours} 小时：金币 +${off.coins}，符器材料 +${off.mat}`;
      }
    }
    this.saveAll();
    this.showHome();
    if (this.pendingOfflineToast) {
      const msg = this.pendingOfflineToast;
      this.pendingOfflineToast = '';
      this.openToast('离线收益', [msg, '按最高通关进度计算，上限 8 小时'], () => {
        this.refreshCurrentScreen();
      });
    }
  }

  onDestroy(): void {
    this.node.off(Node.EventType.TOUCH_END, this.onCanvasTouch, this);
    this.node.off(Node.EventType.TOUCH_START, this.onFirstInteract, this);
    view.off('canvas-resize', this.layout, this);
    const holder = globalThis as unknown as { __fufu?: FufuGame };
    if (holder.__fufu === this) delete holder.__fufu;
  }

  /** 竖屏适配：窄长屏按宽度适配，宽屏/平板按高度适配；背景图按可见区域等比铺满。 */
  private layout(): void {
    const win = screen.windowSize;
    const tall = win.width / Math.max(1, win.height) <= DESIGN_W / DESIGN_H;
    view.setDesignResolutionSize(DESIGN_W, DESIGN_H, tall ? ResolutionPolicy.FIXED_WIDTH : ResolutionPolicy.FIXED_HEIGHT);
    const visible = view.getVisibleSize();
    this.coverW = Math.max(DESIGN_W, visible.width);
    this.coverH = Math.max(DESIGN_H, visible.height);
    for (const sp of [this.artHomeSprite, this.artBattleSprite]) {
      if (!sp) continue;
      const ui = sp.node.getComponent(UITransform);
      if (ui) ui.setContentSize(this.coverW, this.coverH);
    }
  }

  // ============================== 存储 ==============================

  private loadAll(): void {
    try {
      const rawProgress = sys.localStorage.getItem(PROGRESS_KEY);
      this.progress = normalizeProgress(rawProgress ? JSON.parse(rawProgress) : null);
    } catch {
      this.progress = emptyProgress();
    }
    try {
      const rawMeta = sys.localStorage.getItem(META_KEY);
      this.meta = normalizeMeta(rawMeta ? JSON.parse(rawMeta) : null);
    } catch {
      this.meta = createMeta();
    }
    const clearedFromRecords = clearedMaxLevel(this.progress);
    if (clearedFromRecords > this.meta.stats.clearedMax) this.meta.stats.clearedMax = clearedFromRecords;
    refreshAchievements(this.meta);
  }

  private saveAll(nowMs = Date.now()): void {
    try {
      ensureMetaDay(this.meta, nowMs);
      this.meta.lastSeenAt = nowMs;
      sys.localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
      sys.localStorage.setItem(META_KEY, JSON.stringify(this.meta));
    } catch {
      // 写入失败时保留本次会话进度
    }
  }

  // ============================== 基础节点 ==============================

  private buildLayers(): void {
    this.artHomeSprite = this.addArtSprite('ArtHome');
    this.artBattleSprite = this.addArtSprite('ArtBattle');
    this.bgG = this.addFullGraphics(this.node, 'BgGraphics');
    this.gameG = this.addFullGraphics(this.node, 'GameGraphics');
    this.fxG = this.addFullGraphics(this.node, 'FxGraphics');
    this.hudG = this.addFullGraphics(this.node, 'HudGraphics');
    this.menuLayer = this.addLayer(this.node, 'MenuLayer');
    this.hudLayer = this.addLayer(this.node, 'HudLayer');
    this.fxLabelLayer = this.addLayer(this.node, 'FxLabelLayer');
    this.overlayLayer = this.addLayer(this.node, 'OverlayLayer');
    this.uiFxG = this.addFullGraphics(this.node, 'UiFxGraphics');

    const fxParent = this.fxLabelLayer as Node;
    for (let i = 0; i < 22; i++) {
      const node = new Node('Floater');
      node.layer = this.node.layer;
      fxParent.addChild(node);
      node.addComponent(UITransform).setContentSize(120, 18);
      const label = node.addComponent(Label);
      label.useSystemFont = true;
      label.fontFamily = 'sans-serif';
      label.isBold = true;
      label.fontSize = 13;
      label.lineHeight = 16;
      label.horizontalAlign = Label.HorizontalAlign.CENTER;
      label.verticalAlign = Label.VerticalAlign.CENTER;
      label.overflow = Label.Overflow.NONE;
      label.string = '';
      this.floaterPool.push(label);
    }
    const bt = this.addLabelAt(fxParent, '', 30, COL.vermilionDark, 200, 430, 380, 44);
    this.bannerTitle = bt;
    const bs = this.addLabelAt(fxParent, '', 14, COL.goldDark, 200, 398, 380, 24);
    this.bannerSub = bs;
  }

  private addArtSprite(name: string): Sprite {
    const node = new Node(name);
    node.layer = this.node.layer;
    this.node.addChild(node);
    const ui = node.addComponent(UITransform);
    ui.setContentSize(DESIGN_W, DESIGN_H);
    node.setPosition(0, 0, 0);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.trim = false;
    node.active = false;
    return sprite;
  }

  private addFullGraphics(parent: Node, name: string): Graphics {
    const node = new Node(name);
    node.layer = this.node.layer;
    parent.addChild(node);
    const ui = node.addComponent(UITransform);
    ui.setContentSize(DESIGN_W, DESIGN_H);
    ui.setAnchorPoint(0, 0);
    node.setPosition(-DESIGN_W / 2, -DESIGN_H / 2, 0);
    return node.addComponent(Graphics);
  }

  private addLayer(parent: Node, name: string): Node {
    const node = new Node(name);
    node.layer = this.node.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(DESIGN_W, DESIGN_H);
    return node;
  }

  private addLabel(
    parent: Node,
    text: string,
    size: number,
    color: string,
    localX: number,
    localY: number,
    width: number,
    height: number,
    opts?: LabelOpts,
    alpha = 255,
  ): Label {
    const node = new Node('Lbl');
    node.layer = this.node.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(width, height);
    const align = opts?.align ?? 'center';
    const px = align === 'left' ? localX + width / 2 : align === 'right' ? localX - width / 2 : localX;
    node.setPosition(px, localY, 0);
    const label = node.addComponent(Label);
    label.useSystemFont = true;
    label.fontFamily = 'sans-serif';
    label.isBold = true;
    const fontSize = size < 10 ? 10 : size;
    label.fontSize = fontSize;
    label.lineHeight = Math.round(fontSize * 1.32);
    label.string = text;
    label.color = hex(color, alpha);
    label.horizontalAlign =
      align === 'left' ? Label.HorizontalAlign.LEFT : align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.overflow = Label.Overflow.SHRINK;
    label.enableWrapText = !!opts?.wrap;
    return label;
  }

  private addLabelAt(
    parent: Node,
    text: string,
    size: number,
    color: string,
    gx: number,
    gy: number,
    width: number,
    height: number,
    opts?: LabelOpts,
    alpha = 255,
  ): Label {
    return this.addLabel(parent, text, size, color, gx - DESIGN_W / 2, gy - DESIGN_H / 2, width, height, opts, alpha);
  }

  private makePanel(
    parent: Node,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    border: string,
    radius = 14,
    alpha = 255,
  ): Node {
    const node = new Node('Panel');
    node.layer = this.node.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(w, h);
    node.setPosition(x, y, 0);
    const g = node.addComponent(Graphics);
    g.fillColor = hex(fill, alpha);
    g.strokeColor = hex(border, alpha === 255 ? 235 : Math.min(190, alpha));
    g.lineWidth = 1.5;
    g.roundRect(-w / 2, -h / 2, w, h, radius);
    g.fill();
    if (border) g.stroke();
    return node;
  }

  private makePanelAt(
    parent: Node,
    gx: number,
    gy: number,
    w: number,
    h: number,
    fill: string,
    border: string,
    radius = 14,
    alpha = 255,
  ): Node {
    return this.makePanel(parent, gx - DESIGN_W / 2, gy - DESIGN_H / 2, w, h, fill, border, radius, alpha);
  }

  private makeOrnatePanelAt(
    parent: Node,
    gx: number,
    gy: number,
    w: number,
    h: number,
    fill: string,
    border: string,
    radius = 18,
    alpha = 252,
  ): Node {
    const node = new Node('Frame');
    node.layer = this.node.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(w, h);
    node.setPosition(gx - DESIGN_W / 2, gy - DESIGN_H / 2, 0);
    const g = node.addComponent(Graphics);
    g.fillColor = hex('#0b0705', 96);
    g.roundRect(-w / 2 + 1, -h / 2 - 5, w, h, radius);
    g.fill();
    g.fillColor = hex(fill, alpha);
    g.roundRect(-w / 2, -h / 2, w, h, radius);
    g.fill();
    if (border) {
      g.strokeColor = hex(border, 230);
      g.lineWidth = 2;
      g.roundRect(-w / 2, -h / 2, w, h, radius);
      g.stroke();
      g.strokeColor = hex(border, 88);
      g.lineWidth = 1;
      g.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, Math.max(3, radius - 4));
      g.stroke();
    }
    return node;
  }

  private makeBadge(
    parent: Node,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    fill: string,
    textColor: string,
    fontSize = 10,
    radius = 8,
  ): Node {
    const node = this.makePanel(parent, x, y, w, h, fill, '', radius, 255);
    this.addLabel(node, text, fontSize, textColor, 0, 0, w - 6, h - 2);
    return node;
  }

  private addIcon(parent: Node, name: string, localX: number, localY: number, size: number, alpha = 255): Node | null {
    const frame = this.uiFrames[name];
    if (!frame) return null;
    const node = new Node(`Icon_${name}`);
    node.layer = this.node.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(size, size);
    node.setPosition(localX, localY, 0);
    const sp = node.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.trim = false;
    sp.spriteFrame = frame;
    sp.color = new Color(255, 255, 255, alpha);
    return node;
  }

  private addIconAt(parent: Node, name: string, gx: number, gy: number, size: number, alpha = 255): Node | null {
    const pos = shift(gx, gy);
    return this.addIcon(parent, name, pos.x, pos.y, size, alpha);
  }

  private makeButtonAt(
    parent: Node,
    gx: number,
    gy: number,
    w: number,
    h: number,
    text: string,
    onClick: () => void,
    opts?: { skin?: 'primary' | 'secondary' | 'ghost' | 'gold' | 'ink'; fontSize?: number; disabled?: boolean; icon?: string },
  ): Node {
    const skin = opts?.skin ?? 'primary';
    const disabled = !!opts?.disabled;
    const fill = disabled
      ? '#cfc4b2'
      : skin === 'primary'
        ? COL.vermilion
        : skin === 'secondary'
          ? COL.paperLight
          : skin === 'gold'
            ? '#e2a53a'
            : skin === 'ink'
              ? '#2f221a'
              : '#e8dcc6';
    const border = disabled
      ? '#b7ab99'
      : skin === 'primary'
        ? COL.vermilionDark
        : skin === 'secondary'
          ? COL.goldDark
          : skin === 'gold'
            ? COL.goldDark
            : skin === 'ink'
              ? '#c99645'
              : COL.muted;
    const textColor = disabled ? '#7d7264' : skin === 'primary' || skin === 'ink' ? '#fff6e6' : '#2b1a0c';
    const node = this.makePanelAt(parent, gx, gy, w, h, fill, border, 12, 255);
    const iconNode = opts?.icon && !disabled ? this.addIcon(node, opts.icon, -w / 2 + Math.min(25, h * 0.46), 0, Math.min(30, h - 14)) : null;
    if (iconNode) {
      this.addLabel(node, text, opts?.fontSize ?? 15, textColor, 15, 0, Math.max(40, w - 56), h - 4);
    } else {
      this.addLabel(node, text, opts?.fontSize ?? 15, textColor, 0, 0, w - 10, h - 4);
    }
    if (!disabled) {
      const button = node.addComponent(Button);
      button.transition = Button.Transition.NONE;
      node.on(Button.EventType.CLICK, () => {
        this.playUiClick();
        this.bounceNode(node);
        const p = node.position;
        this.spawnClickFx(p.x + DESIGN_W / 2, p.y + DESIGN_H / 2, COL.gold, true);
        onClick();
      }, this);
    }
    return node;
  }

  private makeTouchArea(node: Node, onClick: () => void): void {
    node.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
      this.playUiClick();
      const ui = node.getComponent(UITransform);
      if (ui && ui.width <= 200 && ui.height <= 160) this.bounceNode(node);
      const p = node.position;
      this.spawnClickFx(p.x + DESIGN_W / 2, p.y + DESIGN_H / 2, COL.gold, true);
      onClick();
    });
  }

  private clearChildren(node: Node | null): void {
    if (!node) return;
    for (const child of [...node.children]) {
      child.removeFromParent();
      child.destroy();
    }
  }

  private clearOverlay(): void {
    this.clearChildren(this.overlayLayer);
    this.overlayKind = 'none';
  }

  private clearHud(): void {
    this.clearChildren(this.hudLayer);
    this.hudG?.clear();
    this.topLabel = null;
    this.bossLabel = null;
    this.hpLabel = null;
    this.expLabel = null;
    this.energyLabel = null;
    this.buildLabel = null;
    this.hintLabel = null;
    this.autoLabel = null;
    this.ultLabel = null;
    this.ultSubLabel = null;
    this.autoButtonNode = null;
    this.ultG = null;
  }

  private clearFxGraphics(): void {
    this.fxG?.clear();
    this.hudG?.clear();
    if (this.ultG) this.ultG.clear();
    for (const l of this.floaterPool) l.string = '';
    if (this.bannerTitle) this.bannerTitle.string = '';
    if (this.bannerSub) this.bannerSub.string = '';
  }

  private clearBattleLayers(): void {
    this.clearChildren(this.menuLayer);
    this.clearHud();
    this.clearFxGraphics();
    this.gameG?.clear();
    if (this.screen !== 'battle') {
      this.artBattleSprite && (this.artBattleSprite.node.active = false);
    }
  }

  // ============================== 美术（可选资源，加载失败降级为程序绘制） ==============================

  private loadArt(): void {
    resources.load('art/home_key/spriteFrame', SpriteFrame, (err: Error | null, frame: SpriteFrame) => {
      if (err || !frame) return;
      this.homeFrame = frame;
      if (this.artHomeSprite && !this.lobbyFrame) this.artHomeSprite.spriteFrame = frame;
      this.refreshArt();
      if (this.screen === 'home' || this.screen === 'hub') this.showLobby();
      else this.refreshCurrentScreen();
    });
    resources.load('art/battle_bg/spriteFrame', SpriteFrame, (err: Error | null, frame: SpriteFrame) => {
      if (err || !frame) return;
      this.battleFrame = frame;
      if (this.artBattleSprite) this.artBattleSprite.spriteFrame = frame;
      this.refreshArt();
    });
    resources.load('art/box_art/spriteFrame', SpriteFrame, (err: Error | null, frame: SpriteFrame) => {
      if (err || !frame) return;
      this.boxFrame = frame;
      if (this.screen === 'box') this.showBox();
    });
    resources.load('art/menu_bg/spriteFrame', SpriteFrame, (err: Error | null, frame: SpriteFrame) => {
      if (err || !frame) return;
      this.menuFrame = frame;
      this.refreshArt();
      if (this.screen !== 'battle' && this.screen !== 'home' && this.screen !== 'hub') this.refreshCurrentScreen();
    });
    resources.load('art/lobby_bg/spriteFrame', SpriteFrame, (err: Error | null, frame: SpriteFrame) => {
      if (err || !frame) return;
      this.lobbyFrame = frame;
      this.refreshArt();
      if (this.screen === 'home' || this.screen === 'hub') this.showLobby();
    });
    for (const ch of [1, 2, 3]) {
      resources.load(`art/stage_ch${ch}/spriteFrame`, SpriteFrame, (err: Error | null, frame: SpriteFrame) => {
        if (err || !frame) return;
        this.stageFrames[`stage_ch${ch}`] = frame;
        if (this.screen === 'home' || this.screen === 'hub') this.showLobby();
      });
    }
    let uiPending = UI_ART_NAMES.length;
    for (const name of UI_ART_NAMES) {
      resources.load(`ui/${name}/spriteFrame`, SpriteFrame, (err: Error | null, frame: SpriteFrame) => {
        if (!err && frame) this.uiFrames[name] = frame;
        uiPending--;
        if (uiPending === 0 && this.screen !== 'battle') this.refreshCurrentScreen();
      });
    }
  }

  // ============================== 原创音频（BGM/音效） ==============================

  private setupAudio(): void {
    const sfxNode = new Node('SfxAudio');
    sfxNode.layer = this.node.layer;
    this.node.addChild(sfxNode);
    this.sfxSource = sfxNode.addComponent(AudioSource);
    this.sfxSource.playOnAwake = false;
    this.sfxSource.volume = 0.9;
    const bgmNode = new Node('BgmAudio');
    bgmNode.layer = this.node.layer;
    this.node.addChild(bgmNode);
    this.bgmSource = bgmNode.addComponent(AudioSource);
    this.bgmSource.playOnAwake = false;
    this.bgmSource.loop = true;
    this.bgmSource.volume = 0.52;
  }

  private loadAudio(): void {
    const names = [
      'bgm_home',
      'bgm_battle',
      'sfx_click',
      'sfx_pick',
      'sfx_denied',
      'sfx_hit',
      'sfx_crit',
      'sfx_kill',
      'sfx_kill_big',
      'sfx_hurt',
      'sfx_dingfu',
      'sfx_ult',
      'sfx_boss_phase',
      'sfx_boss_warn',
      'sfx_wave',
      'sfx_reward',
      'sfx_victory',
      'sfx_defeat',
    ];
    for (const name of names) {
      resources.load(`audio/${name}`, AudioClip, (err: Error | null, clip: AudioClip) => {
        if (err || !clip) return;
        this.audioClips[name] = clip;
        if (name === 'bgm_home' || name === 'bgm_battle') this.syncBgm();
      });
    }
  }

  private onFirstInteract(): void {
    this.userInteracted = true;
    if (this.bgmSource && this.bgmSource.clip && !this.bgmSource.playing) this.tryPlayBgm();
  }

  private tryPlayBgm(): void {
    if (!this.bgmSource || !this.bgmSource.clip) return;
    if (this.bgmSource.playing) return;
    try {
      this.bgmSource.play();
    } catch {
      // 浏览器自动播放策略拦截时，首次触摸会重试
    }
  }

  private syncBgm(): void {
    if (!this.bgmSource) return;
    const onResult = this.screen === 'battle' && !!this.battle && (this.battle.state === 'victory' || this.battle.state === 'defeat');
    const want = this.screen === 'battle' && !onResult && this.audioClips['bgm_battle'] ? 'bgm_battle' : 'bgm_home';
    const clip = this.audioClips[want];
    if (!clip) return;
    if (this.currentBgm === want) {
      if (this.userInteracted && !this.bgmSource.playing) this.tryPlayBgm();
      return;
    }
    this.currentBgm = want;
    try {
      this.bgmSource.stop();
    } catch {
      // ignore
    }
    this.bgmSource.clip = clip;
    this.bgmSource.loop = true;
    this.bgmSource.volume = want === 'bgm_battle' ? 0.42 : 0.52;
    this.tryPlayBgm();
  }

  private playSfx(name: string, volume = 0.8, minGapMs = 0): void {
    if (!this.sfxSource) return;
    const clip = this.audioClips[name];
    if (!clip) return;
    const now = Date.now();
    if (minGapMs > 0 && now - (this.lastSfxAt[name] || 0) < minGapMs) return;
    this.lastSfxAt[name] = now;
    this.userInteracted = true;
    if (this.bgmSource && this.bgmSource.clip && !this.bgmSource.playing) this.tryPlayBgm();
    try {
      this.sfxSource.playOneShot(clip, clamp(volume, 0, 1));
    } catch {
      // ignore audio backend errors
    }
  }

  private playUiClick(): void {
    this.playSfx('sfx_click', 0.55, 28);
  }

  private drainBattleSfx(): void {
    const b = this.battle;
    if (!b || !Array.isArray(b.sfxEvents) || b.sfxEvents.length === 0) return;
    const events = b.sfxEvents.splice(0, b.sfxEvents.length);
    for (const ev of events) {
      if (ev === 'hit') this.playSfx('sfx_hit', 0.5, 48);
      else if (ev === 'crit') this.playSfx('sfx_crit', 0.62, 55);
      else if (ev === 'kill') this.playSfx('sfx_kill', 0.55, 55);
      else if (ev === 'kill_big') this.playSfx('sfx_kill_big', 0.72, 110);
      else if (ev === 'hurt') this.playSfx('sfx_hurt', 0.65, 160);
      else if (ev === 'dingfu') this.playSfx('sfx_dingfu', 0.75, 110);
      else if (ev === 'ult') this.playSfx('sfx_ult', 0.86, 160);
      else if (ev === 'boss_phase') this.playSfx('sfx_boss_phase', 0.9, 260);
      else if (ev === 'boss_warn') this.playSfx('sfx_boss_warn', 0.82, 260);
      else if (ev === 'wave') this.playSfx('sfx_wave', 0.55, 180);
    }
  }

  // ============================== 点击动效（回弹 + 金墨扩散 + 火花） ==============================

  private animateScale(node: Node, from = 0.94, peak = 1.04, ttl = 0.28): void {
    if (!node || !node.isValid) return;
    this.uiPulses = this.uiPulses.filter((p) => p.node !== node && p.node.isValid);
    const base = node.scale.clone();
    node.setScale(base.x * from, base.y * from, 1);
    this.uiPulses.push({ node, base, t: 0, ttl, from, peak });
  }

  private bounceNode(node: Node): void {
    this.animateScale(node, 0.94, 1.04, 0.28);
  }

  private popIn(node: Node): void {
    this.animateScale(node, 0.88, 1.03, 0.24);
  }

  private spawnClickFx(gx: number, gy: number, color = COL.gold, strong = true): void {
    this.uiBursts.push({
      kind: 'ring',
      x: gx,
      y: gy,
      t: 0,
      ttl: strong ? 0.34 : 0.26,
      color,
      r: strong ? 30 : 20,
      vx: 0,
      vy: 0,
    });
    const count = strong ? 6 : 3;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (i - (count - 1) / 2) * 0.62 + (Math.random() - 0.5) * 0.3;
      const sp = 42 + Math.random() * 42;
      this.uiBursts.push({
        kind: 'spark',
        x: gx,
        y: gy,
        t: 0,
        ttl: 0.36 + Math.random() * 0.16,
        color: i % 2 ? COL.gold : '#fff2cf',
        r: strong ? 2.6 : 2.0,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 16,
      });
    }
    if (this.uiBursts.length > 90) this.uiBursts.splice(0, this.uiBursts.length - 90);
  }

  private updateUiFx(dt: number): void {
    if (this.uiPulses.length > 0) {
      const keep: typeof this.uiPulses = [];
      for (const p of this.uiPulses) {
        if (!p.node || !p.node.isValid) continue;
        p.t += dt;
        const q = clamp(p.t / p.ttl, 0, 1);
        let s: number;
        if (q < 0.32) s = p.from + (p.peak - p.from) * (q / 0.32);
        else if (q < 0.72) s = p.peak + (1 - p.peak) * ((q - 0.32) / 0.4);
        else s = 1;
        p.node.setScale(p.base.x * s, p.base.y * s, 1);
        if (q < 1) keep.push(p);
        else p.node.setScale(p.base.x, p.base.y, 1);
      }
      this.uiPulses = keep;
    }
    const g = this.uiFxG;
    if (!g) return;
    g.clear();
    if (this.uiBursts.length === 0) return;
    const keepB: typeof this.uiBursts = [];
    for (const e of this.uiBursts) {
      e.t += dt;
      const q = clamp(e.t / e.ttl, 0, 1);
      if (q >= 1) continue;
      if (e.kind === 'ring') {
        const r = e.r * (0.38 + 0.95 * q);
        g.strokeColor = hex(e.color, Math.round(230 * (1 - q)));
        g.lineWidth = 2.6 * (1 - q) + 0.8;
        g.circle(e.x, e.y, r);
        g.stroke();
        g.strokeColor = hex('#fff6e6', Math.round(150 * (1 - q)));
        g.lineWidth = 1.2;
        g.circle(e.x, e.y, r * 0.66);
        g.stroke();
      } else {
        const x = e.x + e.vx * e.t;
        const y = e.y + e.vy * e.t + 30 * e.t * e.t;
        g.fillColor = hex(e.color, Math.round(245 * (1 - q)));
        g.circle(x, y, Math.max(0.8, e.r * (1 - q)));
        g.fill();
      }
      keepB.push(e);
    }
    this.uiBursts = keepB;
  }

  private refreshArt(): void {
    const battle = this.screen === 'battle';
    const lobby = this.screen === 'home' || this.screen === 'hub';
    if (this.artHomeSprite) {
      const art = this.artHomeSprite;
      if (battle) {
        art.node.active = false;
      } else {
        const frame = lobby ? this.lobbyFrame || this.homeFrame : this.menuFrame || this.homeFrame;
        if (frame) {
          art.spriteFrame = frame;
          art.node.active = true;
        } else {
          art.node.active = false;
        }
      }
    }
    if (this.artBattleSprite) this.artBattleSprite.node.active = battle && !!this.battleFrame;
  }

  private refreshCurrentScreen(): void {
    switch (this.screen) {
      case 'home':
      case 'hub':
        this.showLobby();
        break;
      case 'levels':
        this.showLevels();
        break;
      case 'mains':
        this.showMains();
        break;
      case 'box':
        this.showBox();
        break;
      case 'artifacts':
        this.showArtifacts();
        break;
      case 'dailyhub':
        this.showDailyHub();
        break;
      case 'codex':
        this.showCodex();
        break;
      default:
        this.refreshArt();
        break;
    }
  }

  // ============================== 通用界面框架 ==============================

  private header(title: string, back: () => void, rightText = ''): void {
    const layer = this.menuLayer as Node;
    this.makeButtonAt(layer, 46, 682, 66, 30, '返回', back, { skin: 'ghost', fontSize: 12.5 });
    this.addLabelAt(layer, title, 21, COL.ink, 200, 682, 240, 28);
    if (rightText) this.addLabelAt(layer, rightText, 11, COL.muted, 372, 682, 130, 16, { align: 'right' });
  }

  private extraW(): number {
    return Math.max(0, (this.coverW - DESIGN_W) / 2);
  }

  private extraH(): number {
    return Math.max(0, (this.coverH - DESIGN_H) / 2);
  }

  private drawMenuBackdrop(veil = 238): void {
    const g = this.bgG;
    if (!g) return;
    g.clear();
    const exW = this.extraW();
    const exH = this.extraH();
    const useMenuArt = this.screen !== 'home' && !!this.menuFrame;
    if (this.homeFrame || this.menuFrame) {
      g.fillColor = hex(COL.paper, useMenuArt ? Math.min(veil, 150) : veil);
      g.rect(-exW, -exH, this.coverW, this.coverH);
      g.fill();
      if (useMenuArt) {
        g.fillColor = hex(COL.paperLight, 112);
        g.rect(-exW, 616, this.coverW, 96 + exH);
        g.fill();
        g.fillColor = hex(COL.paperLight, 92);
        g.rect(-exW, -exH, this.coverW, 190 + exH);
        g.fill();
      }
    } else {
      g.fillColor = hex(COL.paper);
      g.rect(-exW, -exH, this.coverW, this.coverH);
      g.fill();
      g.fillColor = hex(COL.ink, 16);
      g.moveTo(0, 150);
      g.lineTo(70, 235);
      g.lineTo(135, 165);
      g.lineTo(205, 265);
      g.lineTo(280, 170);
      g.lineTo(350, 240);
      g.lineTo(400, 180);
      g.lineTo(400, 0);
      g.lineTo(0, 0);
      g.close();
      g.fill();
      g.strokeColor = hex(COL.vermilion, 70);
      g.lineWidth = 2;
      g.moveTo(26, 92);
      g.lineTo(374, 92);
      g.stroke();
    }
    this.refreshArt();
  }

  private drawHomeBackdrop(): void {
    const g = this.bgG;
    if (!g) return;
    g.clear();
    this.refreshArt();
    const exW = this.extraW();
    const exH = this.extraH();
    if (this.homeFrame) {
      // 顶部与底部纸色渐层，保证标题与按钮可读；中段让主视觉透出
      g.fillColor = hex(COL.paperLight, 205);
      g.rect(-exW, 626, this.coverW, 86 + exH);
      g.fill();
      g.fillColor = hex(COL.paperLight, 218);
      g.rect(-exW, -exH, this.coverW, 196 + exH);
      g.fill();
      g.strokeColor = hex(COL.gold, 120);
      g.lineWidth = 1.2;
      g.moveTo(-exW + 26, 626);
      g.lineTo(DESIGN_W + exW - 26, 626);
      g.moveTo(-exW + 26, 196);
      g.lineTo(DESIGN_W + exW - 26, 196);
      g.stroke();
    } else {
      g.fillColor = hex(COL.paper);
      g.rect(-exW, -exH, this.coverW, this.coverH);
      g.fill();
      g.fillColor = hex(COL.ink, 14);
      g.moveTo(0, 150);
      g.lineTo(80, 250);
      g.lineTo(150, 170);
      g.lineTo(240, 270);
      g.lineTo(330, 180);
      g.lineTo(400, 240);
      g.lineTo(400, 0);
      g.lineTo(0, 0);
      g.close();
      g.fill();
      g.strokeColor = hex(COL.gold, 140);
      g.lineWidth = 2;
      g.circle(DESIGN_W / 2, 470, 66);
      g.stroke();
    }
  }

  private showBootScreen(next: () => void): void {
    this.clearChildren(this.menuLayer);
    this.clearOverlay();
    next();
  }

  // ============================== 首页 / 大厅 ==============================

  private showHome(): void {
    this.screen = 'home';
    this.showLobby();
  }

  private showHub(): void {
    this.screen = 'hub';
    this.showLobby();
  }

  /** 主页大厅：顶部信息栏、左右功能栏、中央章节沙盘、开始按钮与底部导航（参考手游大厅布局）。 */
  private showLobby(): void {
    this.leaveBattle();
    ensureMetaDay(this.meta, Date.now());
    this.clearBattleLayers();
    this.clearOverlay();
    const cleared = this.meta.stats.clearedMax;
    this.lobbyLevel = clamp(cleared + 1, 1, LEVEL_COUNT);
    this.chapter = Math.min(3, Math.floor((this.lobbyLevel - 1) / 10) + 1);
    this.renderLobby();
  }

  private drawLobbyBackdrop(): void {
    const g = this.bgG;
    if (!g) return;
    g.clear();
    this.refreshArt();
    const exW = this.extraW();
    const exH = this.extraH();
    if (!this.lobbyFrame) {
      g.fillColor = hex(COL.paper);
      g.rect(-exW, -exH, this.coverW, this.coverH);
      g.fill();
      g.fillColor = hex(COL.ink, 18);
      g.moveTo(0, 140);
      g.lineTo(80, 250);
      g.lineTo(150, 170);
      g.lineTo(240, 270);
      g.lineTo(330, 180);
      g.lineTo(400, 240);
      g.lineTo(400, 0);
      g.lineTo(0, 0);
      g.close();
      g.fill();
    }
    // 底部导航栏底（贴住可视区域底部，高屏时随 extraH 下移）
    g.fillColor = hex(COL.paperLight, 244);
    g.rect(-exW, -exH, this.coverW, 58);
    g.fill();
    g.strokeColor = hex(COL.gold, 210);
    g.lineWidth = 1.5;
    g.moveTo(-exW, 58 - exH);
    g.lineTo(DESIGN_W + exW, 58 - exH);
    g.stroke();
  }

  private renderLobby(): void {
    this.clearChildren(this.menuLayer);
    this.clearOverlay();
    this.drawLobbyBackdrop();
    const layer = this.menuLayer as Node;
    const m = this.meta;
    const now = Date.now();
    const cleared = m.stats.clearedMax;
    const mods = computeCombatMods(m);
    const lvl = clamp(this.lobbyLevel, 1, LEVEL_COUNT);
    this.lobbyLevel = lvl;
    this.chapter = Math.min(3, Math.floor((lvl - 1) / 10) + 1);
    const def = LEVELS[lvl - 1];
    // 高屏（如 390×844）多出的高度：底栏贴底、中间内容适度下移；顶栏保持安全区内（避开微信胶囊）
    const exH = this.extraH();
    const topY = 684;
    const midDy = -exH * 0.9;

    // ===== 顶部信息栏 =====
    this.makePanelAt(layer, 200, topY, 388, 54, COL.paperLight, COL.gold, 14, 242);
    if (this.uiFrames['avatar_master']) {
      this.addIconAt(layer, 'avatar_master', 34, topY, 46);
    } else {
      this.makePanelAt(layer, 34, topY, 40, 40, COL.vermilion, COL.goldDark, 20, 255);
      this.addLabelAt(layer, '符', 20, '#fff6e6', 34, topY, 32, 24);
    }
    this.addLabelAt(layer, '小符师', 12.5, COL.ink, 62, topY + 10, 88, 16, { align: 'left' });
    this.addLabelAt(layer, `战力 ${combatPowerEstimate(mods)}`, 9, COL.muted, 62, topY - 7, 88, 12, { align: 'left' });
    const chips = [
      { icon: 'res_coin', value: `${m.coins}` },
      { icon: 'res_jade', value: `${m.jade}` },
      { icon: 'res_mat', value: `${m.artifactMat}` },
      { icon: 'res_book', value: `${m.skillBooks}` },
    ];
    if (chips.every((c) => !!this.uiFrames[c.icon])) {
      for (let i = 0; i < chips.length; i++) {
        const x0 = 152 + i * 59;
        this.addIconAt(layer, chips[i].icon, x0 + 8, topY, 19);
        this.addLabelAt(layer, chips[i].value, 9.5, COL.ink, x0 + 19, topY, 38, 13, { align: 'left' });
      }
    } else {
      this.addLabelAt(layer, `金${m.coins} 玉${m.jade} 材${m.artifactMat} 书${m.skillBooks}`, 9.5, COL.ink, 270, topY, 224, 13);
    }

    // ===== 左侧功能栏 =====
    this.addSideButton(layer, 40, 530 + midDy, 'icon_box', '符匣', () => this.showBox(), false);
    this.addSideButton(layer, 40, 452 + midDy, 'icon_artifact', '符器', () => this.showArtifacts(0), false);
    this.addSideButton(layer, 40, 374 + midDy, 'icon_cultivation', '技能修炼', () => this.showCultivation(), false);
    this.addSideButton(layer, 40, 296 + midDy, 'icon_talent', '天赋', () => this.showTalents(), false);

    // ===== 右侧功能栏 =====
    this.addSideButton(layer, 360, 530 + midDy, 'icon_chest', '免费宝箱', () => this.onClaimChest(), chestReady(m, now));
    this.addSideButton(layer, 360, 452 + midDy, 'icon_codex', '图鉴', () => this.showCodex('all', 0), false);
    this.addSideButton(layer, 360, 374 + midDy, 'icon_ach', '成就', () => this.showDailyHub('ach'), false);
    this.addSideButton(layer, 360, 296 + midDy, 'icon_settings', '设置', () => this.openSettings(), false);

    // ===== 章节页签 =====
    for (let c = 1; c <= 3; c++) {
      const locked = c > 1 && cleared < (c - 1) * 10;
      const active = this.chapter === c;
      this.makeButtonAt(layer, 124 + (c - 1) * 76, 628 + midDy, 70, 24, `第 ${c} 章`, () => this.selectLobbyChapter(c), {
        skin: active ? 'primary' : locked ? 'ghost' : 'secondary',
        fontSize: 10.5,
      });
    }

    // ===== 中央章节沙盘 =====
    const stagePanel = this.makePanelAt(layer, 200, 456 + midDy, 240, 300, COL.paperLight, COL.gold, 16, 252);
    const stageFrame = this.stageFrames[`stage_ch${this.chapter}`];
    if (stageFrame) {
      const spNode = new Node('StageArt');
      spNode.layer = this.node.layer;
      stagePanel.addChild(spNode);
      spNode.addComponent(UITransform).setContentSize(228, 288);
      const sp = spNode.addComponent(Sprite);
      sp.sizeMode = Sprite.SizeMode.CUSTOM;
      sp.trim = false;
      sp.spriteFrame = stageFrame;
    } else {
      const fb = new Node('StageFallback');
      fb.layer = this.node.layer;
      stagePanel.addChild(fb);
      fb.addComponent(UITransform).setContentSize(228, 288);
      const fg = fb.addComponent(Graphics);
      fg.fillColor = hex('#eadcc2', 255);
      fg.rect(-114, -144, 228, 288);
      fg.fill();
      fg.fillColor = hex(COL.ink, 22);
      fg.moveTo(-114, -60);
      fg.lineTo(-40, 30);
      fg.lineTo(20, -30);
      fg.lineTo(80, 50);
      fg.lineTo(114, 0);
      fg.lineTo(114, -144);
      fg.lineTo(-114, -144);
      fg.close();
      fg.fill();
      this.addLabel(fb, '符符大作战', 20, COL.vermilionDark, 0, 0, 200, 28);
    }
    const infoPill = this.makePanel(stagePanel, 0, 116, 216, 42, COL.paperLight, COL.gold, 10, 242);
    this.addLabel(infoPill, `第 ${lvl} 关 · ${def.name}`, 12.5, COL.ink, 0, 8, 204, 18);
    this.addLabel(infoPill, def.tagline, 8.5, COL.muted, 0, -9, 204, 12);
    const leftArrow = this.makePanel(stagePanel, -102, 4, 28, 46, COL.paperLight, COL.goldDark, 10, 232);
    this.addLabel(leftArrow, '‹', 24, COL.ink, 0, 1, 24, 30);
    this.makeTouchArea(leftArrow, () => this.cycleLobbyLevel(-1));
    const rightArrow = this.makePanel(stagePanel, 102, 4, 28, 46, COL.paperLight, COL.goldDark, 10, 232);
    this.addLabel(rightArrow, '›', 24, COL.ink, 0, 1, 24, 30);
    this.makeTouchArea(rightArrow, () => this.cycleLobbyLevel(1));
    const rec = this.progress.records[String(lvl)];
    const unlocked = lvl <= cleared + 1;
    const statusText = !unlocked
      ? `未解锁 · 先通关第 ${lvl - 1} 关`
      : rec
        ? `最佳 ${fmtTime(rec.bestTime)} · 符界 ${rec.bestHpPct.toFixed(1)}%`
        : '未通关 · 点击开始挑战';
    const statusPill = this.makePanel(stagePanel, 0, -128, 214, 24, COL.paperLight, unlocked ? COL.goldDark : COL.muted, 10, 240);
    this.addLabel(statusPill, statusText, 9.5, !unlocked ? COL.muted : rec ? COL.jade : COL.vermilion, 0, 0, 204, 14);
    this.makeTouchArea(stagePanel, () => this.onLobbyStart());

    // ===== 章节进度卡 =====
    for (let c = 1; c <= 3; c++) {
      const x = 122 + (c - 1) * 78;
      const cCleared = clamp(cleared - (c - 1) * 10, 0, 10);
      const locked = c > 1 && cleared < (c - 1) * 10;
      const active = this.chapter === c;
      const card = this.makePanelAt(
        layer,
        x,
        266 + midDy,
        72,
        36,
        COL.paperLight,
        active ? COL.goldDark : locked ? '#c0b5a2' : COL.gold,
        10,
        232,
      );
      this.addLabel(card, `第${c}章 ${cCleared}/10`, 9.5, active ? COL.vermilionDark : locked ? COL.muted : COL.ink, 0, 0, 66, 13);
      this.makeTouchArea(card, () => this.selectLobbyChapter(c));
    }

    // ===== 开始按钮与说明 =====
    this.makeButtonAt(layer, 200, 198 + midDy, 236, 54, '开始游戏', () => this.onLobbyStart(), {
      skin: 'gold',
      fontSize: 20,
      icon: this.uiFrames['icon_start'] ? 'icon_start' : undefined,
    });
    const hintPanel = this.makePanelAt(layer, 200, 152 + midDy, 288, 22, COL.paperLight, COL.gold, 8, 225);
    this.addLabel(hintPanel, `当前第 ${lvl} 关 · 已通关 ${cleared}/30 · 纯 IAA 无充值`, 9.5, COL.inkSoft, 0, 0, 278, 14);

    // ===== 底部导航 =====
    const signinReady = signinClaimable(m, now);
    this.addNavTab(layer, 44, 'icon_home', '主厅', true, () => this.showHome(), false);
    this.addNavTab(layer, 122, 'icon_levels', '主线', false, () => this.showLevels(), false);
    this.addNavTab(layer, 200, 'icon_daily', '符潮', false, () => this.showDaily(), false);
    this.addNavTab(layer, 278, 'icon_dungeon', '副本', false, () => this.showDungeons(), false);
    this.addNavTab(layer, 356, 'icon_signin', '任务', false, () => this.showDailyHub('signin'), signinReady);
  }

  private addBadge(node: Node, x: number, y: number): void {
    const dot = new Node('Badge');
    dot.layer = this.node.layer;
    node.addChild(dot);
    dot.addComponent(UITransform).setContentSize(12, 12);
    dot.setPosition(x, y, 0);
    const g = dot.addComponent(Graphics);
    g.fillColor = hex(COL.vermilion, 255);
    g.circle(0, 0, 5);
    g.fill();
    g.strokeColor = hex('#fff6e6', 255);
    g.lineWidth = 1.5;
    g.circle(0, 0, 5);
    g.stroke();
  }

  private addSideButton(layer: Node, x: number, y: number, icon: string, label: string, onClick: () => void, badge: boolean): void {
    const node = this.makePanelAt(layer, x, y, 64, 68, COL.paperLight, COL.gold, 12, 234);
    this.addIcon(node, icon, 0, 9, 38);
    this.addLabel(node, label, 9.5, COL.ink, 0, -21, 58, 14);
    if (badge) this.addBadge(node, 24, 25);
    this.makeTouchArea(node, onClick);
  }

  private addNavTab(layer: Node, x: number, icon: string, label: string, active: boolean, onClick: () => void, badge: boolean): void {
    const tab = new Node('NavTab');
    tab.layer = this.node.layer;
    layer.addChild(tab);
    tab.addComponent(UITransform).setContentSize(74, 54);
    tab.setPosition(shift(x, 29 - this.extraH()));
    if (active) this.makePanel(tab, 0, 0, 62, 46, COL.vermilion, COL.gold, 10, 242);
    this.addIcon(tab, icon, 0, 7, 26);
    this.addLabel(tab, label, 9.5, active ? '#fff6e6' : COL.inkSoft, 0, -15, 66, 12);
    if (badge) this.addBadge(tab, 23, 20);
    this.makeTouchArea(tab, onClick);
  }

  private selectLobbyChapter(c: number): void {
    const cleared = this.meta.stats.clearedMax;
    if (c > 1 && cleared < (c - 1) * 10) {
      this.openToast('章节未解锁', [`通关第 ${(c - 1) * 10} 关后解锁第 ${c} 章`], () => this.showLobby());
      return;
    }
    this.chapter = c;
    this.lobbyLevel = clamp(cleared + 1, (c - 1) * 10 + 1, c * 10);
    this.renderLobby();
  }

  private cycleLobbyLevel(delta: number): void {
    const start = (this.chapter - 1) * 10 + 1;
    const end = this.chapter * 10;
    let next = this.lobbyLevel + delta;
    if (next < start) next = end;
    else if (next > end) next = start;
    this.lobbyLevel = next;
    this.renderLobby();
  }

  private onLobbyStart(): void {
    const lvl = this.lobbyLevel;
    const cleared = this.meta.stats.clearedMax;
    if (lvl > cleared + 1) {
      this.openToast('关卡未解锁', [`先通关第 ${lvl - 1} 关，解锁第 ${lvl} 关`], () => this.renderLobby());
      return;
    }
    this.pendingMode = 'main';
    this.pendingLevel = lvl;
    this.pendingMains = lvl === 1 ? [...TUTORIAL_MAINS] : [...MAIN_IDS];
    this.showMains();
  }

  private openSettings(): void {
    this.openChoiceToast(
      '设置',
      ['玩法：轻点敌人集火 +10%，预警目标定符 +15%；万符迸发可切手动。', '清空存档会重置主线、符器、符匣、天赋、签到与成就，且不可恢复。'],
      [
        { label: '清空存档', onClick: () => this.doResetSave() },
        { label: '取消', onClick: () => {} },
      ],
    );
  }

  private dailySummaryText(): string {
    const m = this.meta;
    const parts: string[] = [];
    if (signinClaimable(m, Date.now())) parts.push('今日签到可领');
    if (canStartDailyTide(m, Date.now())) parts.push('每日符潮未挑战');
    if (chestReady(m, Date.now())) parts.push('免费宝箱可领');
    if (parts.length === 0) return '今日目标已全部完成，可继续挑战主线或扫荡';
    return `今日目标：${parts.slice(0, 2).join(' · ')}`;
  }

  private onClaimChest(): void {
    const res = claimChest(this.meta, Date.now());
    this.saveAll();
    this.openToast(res.ok ? '免费宝箱' : '宝箱冷却中', [res.msg], () => this.showHub());
  }

  private confirmResetSave(): void {
    this.openChoiceToast('清空存档', ['将清空主线进度、符器、符匣、天赋、签到与成就记录。', '此操作不可恢复，确定继续吗？'], [
      { label: '确定清空', onClick: () => this.doResetSave() },
      { label: '取消', onClick: () => this.showHub() },
    ]);
  }

  private doResetSave(): void {
    this.progress = emptyProgress();
    this.meta = createMeta();
    this.saveAll();
    this.clearOverlay();
    this.openToast('已清空', ['所有本地存档已重置'], () => this.showHome());
  }

  // ============================== 主线关卡 ==============================

  private showLevels(): void {
    this.leaveBattle();
    this.screen = 'levels';
    this.clearBattleLayers();
    this.clearOverlay();
    this.drawMenuBackdrop(240);
    const layer = this.menuLayer as Node;
    this.header('主线关卡', () => this.showHub());
    const cleared = this.meta.stats.clearedMax;
    for (let c = 1; c <= 3; c++) {
      const x = 78 + (c - 1) * 122;
      const locked = c > 1 && cleared < (c - 1) * 10;
      const active = this.chapter === c;
      this.makeButtonAt(layer, x, 646, 110, 28, `第 ${c} 章${locked ? '（未解锁）' : ''}`, () => {
        if (locked) {
          this.openToast('章节未解锁', [`通关第 ${(c - 1) * 10} 关后解锁第 ${c} 章`], () => this.showLevels());
          return;
        }
        this.chapter = c;
        this.showLevels();
      }, { skin: active ? 'primary' : 'secondary', fontSize: 11 });
    }
    for (let i = 0; i < 10; i++) {
      const level = (this.chapter - 1) * 10 + i + 1;
      const def = LEVELS[level - 1];
      const y = 604 - i * 55;
      const unlocked = level <= cleared + 1;
      const rec = this.progress.records[String(level)];
      const node = this.makePanelAt(layer, 200, y, 372, 50, unlocked ? COL.paperLight : '#e2d8c6', unlocked ? COL.goldDark : '#c0b5a2', 12, 250);
      this.addLabel(node, `第 ${level} 关 · ${def.name}`, 13.5, unlocked ? COL.ink : COL.muted, -170, 9, 230, 20, { align: 'left' });
      this.addLabel(node, def.tagline, 9.5, COL.muted, -170, -11, 200, 14, { align: 'left' });
      const status = !unlocked ? '未解锁' : rec ? `最佳 ${fmtTime(rec.bestTime)}` : '未通关';
      this.addLabel(node, status, 11.5, !unlocked ? COL.muted : rec ? COL.jade : COL.vermilion, 166, 10, 130, 16, { align: 'right' });
      if (unlocked) {
        this.makeTouchArea(node, () => {
          this.pendingMode = 'main';
          this.pendingLevel = level;
          this.pendingMains = level === 1 ? [...TUTORIAL_MAINS] : [...MAIN_IDS];
          this.showMains();
        });
      }
      if (level <= cleared) {
        this.makeButtonAt(layer, 338, y - 13, 56, 20, '扫荡', () => {
          const r = sweepLevel(this.meta, level, Date.now());
          this.saveAll();
          this.openToast(r.ok ? '扫荡完成' : '扫荡失败', [r.msg], () => this.showLevels());
        }, { skin: 'ghost', fontSize: 9.5 });
      }
    }
  }

  // ============================== 主修选择 ==============================

  private showMains(): void {
    this.leaveBattle();
    this.screen = 'mains';
    this.clearBattleLayers();
    this.clearOverlay();
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    let title = '选择主修';
    let subtitle = '本局核心路线，整局不更换';
    if (this.pendingMode === 'main') {
      const def = LEVELS[this.pendingLevel - 1];
      title = `第 ${this.pendingLevel} 关 · ${def.name}`;
      subtitle = this.pendingLevel === 1 ? '选择主修（首局仅开放散羽符箭 / 镇符台）' : '选择主修 · 整局核心路线不更换';
    } else if (this.pendingMode === 'dungeon_artifact') {
      title = '符器材料本';
      subtitle = `选择主修 · 难度档 ${this.pendingTier}`;
    } else if (this.pendingMode === 'dungeon_skill') {
      title = '技能书本';
      subtitle = `选择主修 · 难度档 ${this.pendingTier}`;
    } else if (this.pendingMode === 'daily') {
      title = '每日符潮';
      subtitle = `同种子挑战 · ${this.battleDateKey || dateKeyOf(Date.now())}`;
    }
    this.header(title, () => this.backFromMains());
    this.addLabelAt(layer, subtitle, 12, COL.muted, 200, 652, 360, 18);
    const list = this.pendingMains;
    const suitShort = (id: string): string =>
      id === 'shoot_01'
        ? '扇面符羽与穿透，清群稳定'
        : id === 'shoot_02'
          ? '寒息冻结与碎裂扩散，控场减速'
          : id === 'shoot_03'
            ? '燃烧传燃与引燃爆发，持续伤害'
            : id === 'shoot_04'
              ? '连锁雷击与强化雷链，跨目标清场'
              : id === 'summon_01'
                ? '稳定射击与重符爆发，双台覆盖'
                : '前沿拦截与冲锋击退，近线救场';
    if (list.length <= 2) {
      list.forEach((id, i) => {
        const def = BODY_DEFS[id];
        const y = 452 - i * 172;
        const node = this.makePanelAt(layer, 200, y, 356, 152, COL.paperLight, COL.goldDark, 16, 250);
        const emblemName = `school_${id}`;
        const hasEmblem = !!this.uiFrames[emblemName];
        this.addLabel(node, def.name, 24, COL.vermilionDark, -160, 46, 220, 32, { align: 'left' });
        this.addLabel(node, `${def.role} · ${def.route === 'shoot' ? '飞引' : '召灵'}`, 12, COL.jade, -160, 22, 220, 18, { align: 'left' });
        this.addLabel(
          node,
          `${suitShort(id)}。核心 3 层蜕变【${def.evolvedName}】，搭档【${BODY_DEFS[def.partnerId as string].name}】合成【${SYNTH_FORMS[def.synthFormId as string].name}】。`,
          10.5,
          COL.inkSoft,
          -162,
          -26,
          hasEmblem ? 240 : 332,
          56,
          { align: 'left', wrap: true },
        );
        if (hasEmblem) this.addIcon(node, emblemName, 132, 28, 82);
        this.makeTouchArea(node, () => this.startBattle(this.pendingMode, this.pendingLevel, id));
      });
      return;
    }
    list.forEach((id, i) => {
      const def = BODY_DEFS[id];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = col === 0 ? 104 : 296;
      const y = 552 - row * 152;
      const node = this.makePanelAt(layer, x, y, 178, 138, COL.paperLight, COL.goldDark, 14, 250);
      const emblemName = `school_${id}`;
      if (this.uiFrames[emblemName]) this.addIcon(node, emblemName, 56, 44, 46);
      this.addLabel(node, def.name, 17, COL.vermilionDark, -80, 46, 160, 24, { align: 'left' });
      this.addLabel(node, `${def.role} · ${def.route === 'shoot' ? '飞引' : '召灵'}`, 9.5, COL.jade, -80, 27, 160, 14, { align: 'left' });
      this.addLabel(node, suitShort(id), 9.5, COL.inkSoft, -84, -7, 164, 44, { align: 'left', wrap: true });
      this.addLabel(node, `蜕变：${def.evolvedName}`, 8.5, COL.muted, -80, -52, 160, 12, { align: 'left' });
      this.makeTouchArea(node, () => this.startBattle(this.pendingMode, this.pendingLevel, id));
    });
  }

  private backFromMains(): void {
    if (this.pendingMode === 'main') this.showLevels();
    else if (this.pendingMode === 'daily') this.showDaily();
    else this.showDungeons();
  }

  // ============================== 每日符潮 ==============================

  private showDaily(): void {
    this.leaveBattle();
    this.screen = 'daily';
    ensureMetaDay(this.meta, Date.now());
    this.clearBattleLayers();
    this.clearOverlay();
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    this.header('每日符潮', () => this.showHub());
    const now = Date.now();
    const dk = dateKeyOf(now);
    const mains = dailyTideMains(dk);
    const seedHex = (dailyTideSeed(dk) >>> 0).toString(16).padStart(8, '0');
    this.addLabelAt(layer, `日期 ${dk} · 固定 6 波 · 同种子 ${seedHex}`, 11.5, COL.inkSoft, 200, 650, 372, 16);
    this.addLabelAt(layer, '每日轮换 3 个可选主修（任意相邻两天覆盖全部 6 主修）', 10, COL.muted, 200, 630, 372, 14);
    this.addLabelAt(layer, '公平模式：不读取符器/修炼/天赋/图鉴等局外加成，使用统一基础数值', 10, COL.muted, 200, 612, 372, 14);
    const tide = this.meta.dailyTide;
    const info = this.makePanelAt(layer, 200, 540, 372, 96, COL.paperLight, COL.goldDark, 14, 250);
    this.addLabel(info, `今日免费次数：${tide.freeUsed ? '已使用' : '未使用'}（每日 1 次免费）`, 11.5, COL.ink, -170, 28, 340, 16, { align: 'left' });
    this.addLabel(info, `首次通关奖励：${tide.firstRewardClaimed ? '已领取' : '符玉 20 + 金币 200（每日幂等）'}`, 11.5, COL.ink, -170, 6, 340, 16, { align: 'left' });
    const bestText =
      tide.bestTime !== null
        ? `${fmtTime(tide.bestTime)} · 剩余生命 ${tide.bestHpPct.toFixed(1)}%${tide.bestMain ? ' · ' + BODY_DEFS[tide.bestMain].name : ''}`
        : '今日暂无成绩';
    this.addLabel(info, `个人最佳：${bestText}`, 11.5, COL.jade, -170, -16, 340, 16, { align: 'left' });
    this.addLabel(info, '全服榜需接入 Java 后端（当前仅本机记录）', 10, COL.muted, -170, -36, 340, 14, { align: 'left' });
    if (canStartDailyTide(this.meta, now)) {
      this.addLabelAt(layer, '选择主修开始挑战（今日 3 主修轮换）', 13, COL.vermilionDark, 200, 448, 340, 20);
      mains.forEach((id, i) => {
        this.makeButtonAt(layer, 200, 398 - i * 58, 250, 46, `${BODY_DEFS[id].name} · ${BODY_DEFS[id].role}`, () => {
          startDailyTide(this.meta, Date.now());
          this.saveAll();
          this.startBattle('daily', 0, id, { dateKey: dk });
        }, { skin: i === 0 ? 'primary' : 'secondary', fontSize: 14.5 });
      });
    } else {
      this.addLabelAt(layer, '今日免费次数已用完', 14, COL.inkSoft, 200, 420, 320, 20);
      this.makeButtonAt(layer, 200, 376, 250, 42, '广告次数 +1（未开通）', () => {}, { skin: 'ghost', fontSize: 12.5, disabled: true });
      this.addLabelAt(layer, '激励视频次数需开通流量主广告位后启用', 10, COL.muted, 200, 344, 340, 14);
    }
    this.addLabelAt(layer, '刷新：每日符潮免费 1 次，不提供广告刷新 · 失败即结算', 10, COL.muted, 200, 168, 360, 14);
    this.addLabelAt(layer, '去广告优先、同种子可比：适合与好友比拼路线选择', 10, COL.muted, 200, 148, 360, 14);
  }

  // ============================== 材料副本 ==============================

  private showDungeons(): void {
    this.leaveBattle();
    this.screen = 'dungeons';
    ensureMetaDay(this.meta, Date.now());
    this.clearBattleLayers();
    this.clearOverlay();
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    this.header('材料副本', () => this.showHub());
    const cleared = this.meta.stats.clearedMax;
    const tier = cleared >= 21 ? 3 : cleared >= 11 ? 2 : 1;
    this.pendingTier = tier;
    const now = Date.now();
    const defs: { type: 'artifact' | 'skill'; name: string; reward: string; y: number }[] = [
      { type: 'artifact', name: '符器材料本', reward: '金币 150 + 符器材料 8（随难度档每档 +10%）', y: 500 },
      { type: 'skill', name: '技能书本', reward: '金币 150 + 技能书 2（随难度档每档 +10%）', y: 300 },
    ];
    this.addLabelAt(layer, `当前难度档：${tier}（随主线通关进度提升）· 每日各 3 次免费`, 11, COL.muted, 200, 632, 372, 16);
    for (const d of defs) {
      const remaining = dungeonRemaining(this.meta, d.type, now);
      const can = canEnterDungeon(this.meta, d.type, now);
      const panel = this.makePanelAt(layer, 200, d.y, 360, 150, COL.paperLight, COL.goldDark, 16, 250);
      this.addLabel(panel, d.name, 21, COL.vermilionDark, -164, 48, 240, 28, { align: 'left' });
      this.addLabel(panel, `3 波小关 · 约 60–90 秒 · 复用普通怪/精英`, 11, COL.muted, -164, 22, 330, 16, { align: 'left' });
      this.addLabel(panel, `产出：${d.reward}`, 10.5, COL.inkSoft, -164, 0, 330, 16, { align: 'left' });
      this.addLabel(panel, `今日剩余免费次数：${remaining} / 3（失败不扣次数）`, 11, can ? COL.jade : COL.vermilion, -164, -24, 330, 16, { align: 'left' });
      this.makeButtonAt(layer, 200, d.y - 52, 180, 34, can ? '选择主修进入' : '今日免费次数已用完', () => {
        if (!can) return;
        this.pendingMode = d.type === 'artifact' ? 'dungeon_artifact' : 'dungeon_skill';
        this.pendingMains = cleared >= 1 ? [...MAIN_IDS] : [...TUTORIAL_MAINS];
        this.pendingTier = tier;
        this.showMains();
      }, { skin: can ? 'primary' : 'ghost', fontSize: 12.5, disabled: !can });
    }
    this.addLabelAt(layer, '次数用尽后可看激励视频 +1（每副本每日 1 次，广告位未开通时不可用）', 10, COL.muted, 200, 186, 360, 14);
  }

  // ============================== 符匣 ==============================

  private showBox(): void {
    this.leaveBattle();
    this.screen = 'box';
    ensureMetaDay(this.meta, Date.now());
    this.clearBattleLayers();
    this.clearOverlay();
    this.drawMenuBackdrop(240);
    const layer = this.menuLayer as Node;
    this.header('符匣', () => this.showHub(), `符玉 ${this.meta.jade}`);
    if (this.boxFrame) {
      const node = new Node('BoxArt');
      node.layer = this.node.layer;
      layer.addChild(node);
      node.addComponent(UITransform).setContentSize(132, 132);
      node.setPosition(shift(200, 548));
      const sp = node.addComponent(Sprite);
      sp.sizeMode = Sprite.SizeMode.CUSTOM;
      sp.trim = false;
      sp.spriteFrame = this.boxFrame;
    } else {
      this.addLabelAt(layer, '符匣', 34, COL.vermilionDark, 200, 544, 200, 46);
    }
    const box = this.meta.box;
    this.addLabelAt(layer, `已抽 ${box.totalDraws} 次 · 紫+保底 ${box.pityPurple}/10 · 橙+保底 ${box.pityOrange}/80`, 11.5, COL.ink, 200, 452, 372, 16);
    const rule = this.makePanelAt(layer, 200, 386, 372, 100, COL.paperLight, COL.goldDark, 14, 250);
    this.addLabel(rule, '品质概率：白 40% · 绿 30% · 蓝 18% · 紫 8% · 橙 3.5% · 红 0.5%', 10.5, COL.ink, -174, 30, 350, 15, { align: 'left' });
    this.addLabel(rule, '保底：每 10 抽必出紫色或以上；每 80 抽必出橙色或以上', 10.5, COL.ink, -174, 8, 350, 15, { align: 'left' });
    this.addLabel(rule, '出货后对应保底计数重置，另一保底继续累计；计数跨免费抽与符玉抽累计', 10, COL.muted, -174, -14, 350, 15, { align: 'left' });
    this.addLabel(rule, '符匣只产出符器（6 部位随机），无真实货币、角色或皮肤', 10, COL.muted, -174, -34, 350, 15, { align: 'left' });
    this.makeButtonAt(layer, 104, 286, 172, 48, '单抽 · 60 符玉', () => this.onDrawBox(1, 'jade'), { fontSize: 14 });
    this.makeButtonAt(layer, 296, 286, 172, 48, '十连 · 540 符玉', () => this.onDrawBox(10, 'jade'), { skin: 'secondary', fontSize: 14 });
    this.makeButtonAt(layer, 200, 226, 240, 38, `广告免费抽 ${box.freeAdUsed}/${3}（未开通）`, () => {}, { skin: 'ghost', fontSize: 12, disabled: true });
    this.addLabelAt(layer, '广告免费抽需开通流量主广告位并在广告回调成功后发放', 10, COL.muted, 200, 190, 356, 14);
    this.addLabelAt(layer, '抽到的符器可在「符器」界面强化或 3 合 1 升品', 10, COL.muted, 200, 170, 356, 14);
  }

  private onDrawBox(count: 1 | 10, payment: 'jade' | 'freeAd'): void {
    const res = drawBox(this.meta, count, payment, Date.now(), Math.random);
    if (!res.ok) {
      this.openToast('符匣', [res.msg], () => this.showBox());
      return;
    }
    this.saveAll();
    const lines = res.artifacts.map((a) => {
      const sd = slotDef(a.slot);
      return `${qualityName(a.quality)}·${sd.name}（${sd.statName} +${artifactMainValue(a)}${sd.unit}）`;
    });
    this.openToast(count === 10 ? '十连结果' : '抽取结果', lines, () => this.showBox());
  }

  // ============================== 符器 ==============================

  private artifactsSorted(): Artifact[] {
    const order = (s: string) => ARTIFACT_SLOT_IDS.indexOf(s as ArtifactSlotId);
    return [...this.meta.artifacts].sort((a, b) => order(a.slot) - order(b.slot) || b.quality - a.quality || b.level - a.level || a.uid - b.uid);
  }

  private showArtifacts(page?: number): void {
    this.leaveBattle();
    this.screen = 'artifacts';
    this.clearBattleLayers();
    this.clearOverlay();
    if (page !== undefined) this.artifactPage = page;
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    this.header('符器', () => this.showHub(), `金币 ${this.meta.coins} · 材料 ${this.meta.artifactMat}`);
    const list = this.artifactsSorted();
    const pageSize = 4;
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    this.artifactPage = clamp(this.artifactPage, 0, pages - 1);
    const start = this.artifactPage * pageSize;
    const items = list.slice(start, start + pageSize);
    if (items.length === 0) {
      this.addLabelAt(layer, '暂无符器', 18, COL.inkSoft, 200, 480, 300, 26);
      this.addLabelAt(layer, '前往「符匣」用符玉抽取，或通过 7 日签到 / 成就获取', 11, COL.muted, 200, 444, 340, 16);
      this.makeButtonAt(layer, 200, 390, 160, 40, '前往符匣', () => this.showBox(), { fontSize: 14 });
      return;
    }
    items.forEach((a, i) => {
      const y = 594 - i * 76;
      const sd = slotDef(a.slot);
      const q = QUALITIES[clamp(a.quality, 0, QUALITIES.length - 1)];
      const panel = this.makePanelAt(layer, 200, y, 376, 68, COL.paperLight, q.color, 12, 250);
      this.addLabel(panel, `${q.name}·${sd.name} +${a.level}（上限 ${q.maxLevel}）`, 13, COL.ink, -176, 20, 250, 18, { align: 'left' });
      this.addLabel(panel, `主属性：${sd.statName} +${artifactMainValue(a)}${sd.unit}`, 10.5, COL.jade, -176, 1, 250, 14, { align: 'left' });
      const subText =
        a.subs.length > 0
          ? '副属性：' + a.subs.map((s) => `${substatName(s.stat)} +${s.value}${substatUnit(s.stat)}`).join(' · ')
          : '副属性：无';
      this.addLabel(panel, subText, 9.5, COL.muted, -176, -17, 250, 14, { align: 'left' });
      const cost = enhanceCost(a);
      const btnLabel = cost ? `强化` : '已满';
      const btn = this.makeButtonAt(layer, 336, y + 8, 66, 26, btnLabel, () => {
        if (!cost) return;
        const r = enhanceArtifact(this.meta, a.uid);
        this.saveAll();
        this.openToast(r.ok ? '强化成功' : '无法强化', [r.msg], () => this.showArtifacts());
      }, { skin: cost ? 'primary' : 'ghost', fontSize: 11.5, disabled: !cost });
      void btn;
      if (cost) {
        this.addLabelAt(layer, `金${cost.coins} 材${cost.mat}`, 8.5, COL.muted, 336, y - 16, 80, 12);
      }
    });
    // 分页
    if (pages > 1) {
      this.makeButtonAt(layer, 74, 286, 62, 26, '上一页', () => this.showArtifacts(this.artifactPage - 1), {
        skin: 'ghost',
        fontSize: 10.5,
        disabled: this.artifactPage <= 0,
      });
      this.addLabelAt(layer, `${this.artifactPage + 1}/${pages} 页 · 共 ${list.length} 件`, 10.5, COL.muted, 200, 286, 180, 14);
      this.makeButtonAt(layer, 326, 286, 62, 26, '下一页', () => this.showArtifacts(this.artifactPage + 1), {
        skin: 'ghost',
        fontSize: 10.5,
        disabled: this.artifactPage >= pages - 1,
      });
    }
    // 3 合 1 可合成组
    const group = this.findFusableGroup();
    if (group) {
      const q = QUALITIES[group.quality];
      const nq = QUALITIES[group.quality + 1];
      const sd = slotDef(group.slot);
      const fc = fuseCost();
      this.makeButtonAt(layer, 200, 238, 330, 34, `3 合 1 升品：${q.name}·${sd.name}×3 → ${nq.name}·${sd.name}`, () => {
        const r = fuseArtifacts(this.meta, group.slot, group.quality, Math.random);
        this.saveAll();
        this.openToast(r.ok ? '合成成功' : '无法合成', [r.msg, `消耗：金币 ${fc.coins} + 符器材料 ${fc.mat}（返还 50% 已投入强化资源）`], () => this.showArtifacts());
      }, { skin: 'secondary', fontSize: 11.5 });
    } else {
      this.addLabelAt(layer, '3 合 1：同部位同品质 3 件 + 金币 500 + 符器材料 20 → 高一品质（返还 50% 强化投入）', 9.5, COL.muted, 200, 238, 360, 14);
    }
    this.addLabelAt(layer, `主属性公式 = 基础值 × 品质系数 × (1 + 0.08 × 强化等级)`, 9.5, COL.muted, 200, 208, 360, 14);
  }

  private findFusableGroup(): { slot: ArtifactSlotId; quality: number } | null {
    const counts = new Map<string, number>();
    for (const a of this.meta.artifacts) {
      if (a.quality >= QUALITIES.length - 1) continue;
      const key = `${a.slot}:${a.quality}`;
      const c = (counts.get(key) || 0) + 1;
      counts.set(key, c);
      if (c >= 3) return { slot: a.slot, quality: a.quality };
    }
    return null;
  }

  // ============================== 技能修炼 ==============================

  private showCultivation(): void {
    this.leaveBattle();
    this.screen = 'cultivation';
    this.clearBattleLayers();
    this.clearOverlay();
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    this.header('技能修炼', () => this.showHub(), `金币 ${this.meta.coins} · 技能书 ${this.meta.skillBooks}`);
    this.addLabelAt(layer, '每个本体 1–20 级，每级本技能伤害 +3%（满级 +60%）；只加数值不改机制', 10.5, COL.muted, 200, 644, 372, 16);
    BODY_IDS.forEach((id, i) => {
      const y = 594 - i * 62;
      const lv = cultivationLevel(this.meta, id);
      const cost = cultivationCost(lv + 1);
      const panel = this.makePanelAt(layer, 200, y, 376, 56, COL.paperLight, lv >= 20 ? COL.jade : COL.goldDark, 12, 250);
      this.addLabel(panel, `${BODY_NAMES[id]}  Lv.${lv}/20（本技能伤害 +${lv * 3}%）`, 12.5, COL.ink, -174, 11, 270, 18, { align: 'left' });
      const sub = cost ? `下一级：金币 ${cost.coins} · 技能书 ${cost.books}` : '已满级';
      this.addLabel(panel, sub, 10, cost ? COL.muted : COL.jade, -174, -11, 270, 14, { align: 'left' });
      this.makeButtonAt(layer, 336, y, 68, 28, cost ? '升级' : '满级', () => {
        const r = upgradeCultivation(this.meta, id);
        this.saveAll();
        this.openToast(r.ok ? '修炼成功' : '无法升级', [r.msg], () => this.showCultivation());
      }, { skin: cost ? 'primary' : 'ghost', fontSize: 11.5, disabled: !cost });
    });
  }

  // ============================== 天赋 ==============================

  private showTalents(): void {
    this.leaveBattle();
    this.screen = 'talents';
    this.clearBattleLayers();
    this.clearOverlay();
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    this.header('天赋', () => this.showHub(), `符玉 ${this.meta.jade}`);
    TALENTS.forEach((t, i) => {
      const y = 598 - i * 62;
      const tier = talentTier(this.meta, t.id);
      const cost = tier < 5 ? [20, 40, 60, 80, 100][tier] : null;
      const panel = this.makePanelAt(layer, 200, y, 376, 56, COL.paperLight, tier >= 5 ? COL.jade : COL.goldDark, 12, 250);
      this.addLabel(panel, `${t.name}  ${tier}/5 阶`, 12.5, COL.ink, -174, 12, 240, 18, { align: 'left' });
      this.addLabel(panel, cost ? `${t.desc} · 下一阶 ${cost} 符玉` : `${t.desc} · 已满阶`, 9.5, COL.muted, -174, -10, 290, 14, { align: 'left' });
      this.makeButtonAt(layer, 342, y, 60, 26, cost ? '提升' : '满阶', () => {
        const r = upgradeTalent(this.meta, t.id);
        this.saveAll();
        this.openToast(r.ok ? '天赋提升' : '无法提升', [r.msg], () => this.showTalents());
      }, { skin: cost ? 'primary' : 'ghost', fontSize: 11, disabled: !cost });
    });
    this.makeButtonAt(layer, 200, 204, 220, 36, '重置天赋（全额返还符玉）', () => {
      const r = resetTalents(this.meta);
      this.saveAll();
      this.openToast('天赋已重置', [`返还符玉 ${r.refund}`], () => this.showTalents());
    }, { skin: 'secondary', fontSize: 12.5 });
    this.addLabelAt(layer, '契劲聚敛/万符精研/符力浸润/固本护阵/御险心得/悟道先机 各 5 阶', 9.5, COL.muted, 200, 172, 372, 14);
  }

  // ============================== 图鉴 ==============================

  private showCodex(tab?: 'all' | 'body' | 'evolution' | 'synth' | 'other', page?: number): void {
    this.leaveBattle();
    this.screen = 'codex';
    this.clearBattleLayers();
    this.clearOverlay();
    if (tab !== undefined) {
      this.codexTab = tab;
      this.codexPage = 0;
    }
    if (page !== undefined) this.codexPage = page;
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    const unlocked = Object.keys(this.meta.codex).length;
    const bonus = Math.min(8, unlocked * 0.25);
    this.header('符册（图鉴）', () => this.showHub());
    this.addLabelAt(layer, `已解锁 ${unlocked}/${CODEX_ENTRIES.length} · 全符伤害 +${bonus.toFixed(2)}%`, 11, COL.jade, 200, 650, 372, 16);
    const tabs: { id: 'all' | 'body' | 'evolution' | 'synth' | 'other'; label: string }[] = [
      { id: 'all', label: '全部' },
      { id: 'body', label: '本体' },
      { id: 'evolution', label: '蜕变' },
      { id: 'synth', label: '合成' },
      { id: 'other', label: '其他' },
    ];
    tabs.forEach((t, i) => {
      this.makeButtonAt(layer, 52 + i * 74, 626, 68, 24, t.label, () => this.showCodex(t.id, 0), {
        skin: this.codexTab === t.id ? 'primary' : 'secondary',
        fontSize: 11,
      });
    });
    const filtered = CODEX_ENTRIES.filter((e) =>
      this.codexTab === 'all'
        ? true
        : this.codexTab === 'other'
          ? e.group === 'enemy' || e.group === 'elite' || e.group === 'boss'
          : e.group === this.codexTab,
    );
    const pageSize = 12;
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    this.codexPage = clamp(this.codexPage, 0, pages - 1);
    const items = filtered.slice(this.codexPage * pageSize, this.codexPage * pageSize + pageSize);
    items.forEach((entry, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const x = 56 + col * 96;
      const y = 574 - row * 82;
      const own = !!this.meta.codex[entry.id];
      const cell = this.makePanelAt(layer, x, y, 88, 72, own ? COL.paperLight : '#e7dcc9', own ? COL.goldDark : '#c5b9a5', 10, 248);
      if (own) {
        this.addLabel(cell, entry.name, entry.name.length > 4 ? 9.5 : 11, COL.ink, 0, 12, 82, 26, { wrap: true });
        this.addLabel(cell, entry.group === 'body' ? '本体' : entry.group === 'evolution' ? '蜕变' : entry.group === 'synth' ? '合成' : entry.group === 'enemy' ? '普通怪' : entry.group === 'elite' ? '精英' : 'Boss', 8.5, COL.muted, 0, -22, 80, 12);
        this.makeTouchArea(cell, () => {
          this.openToast(entry.name, [entry.hint], () => this.showCodex());
        });
      } else {
        this.addLabel(cell, '？？？', 14, COL.muted, 0, 8, 80, 20);
        this.addLabel(cell, entry.group === 'synth' ? '合成公式已公开' : '尚未解锁', 8, COL.muted, 0, -16, 80, 12);
        this.makeTouchArea(cell, () => {
          this.openToast('图鉴条目', [entry.group === 'synth' ? `${entry.hint}（合成公式公开，解锁后记录形态）` : '尚未解锁：在战斗或养成中首次达成后点亮'], () => this.showCodex());
        });
      }
      void own;
    });
    if (pages > 1) {
      this.makeButtonAt(layer, 100, 306, 64, 26, '上一页', () => this.showCodex(undefined, this.codexPage - 1), { skin: 'ghost', fontSize: 10.5, disabled: this.codexPage <= 0 });
      this.addLabelAt(layer, `${this.codexPage + 1}/${pages} 页`, 10.5, COL.muted, 200, 306, 100, 14);
      this.makeButtonAt(layer, 300, 306, 64, 26, '下一页', () => this.showCodex(undefined, this.codexPage + 1), { skin: 'ghost', fontSize: 10.5, disabled: this.codexPage >= pages - 1 });
    }
    this.addLabelAt(layer, '每首次解锁 1 条：全符伤害 +0.25%（上限 +8%，约 32 条满）', 10, COL.muted, 200, 272, 372, 14);
    this.addLabelAt(layer, '合成图鉴公开 8 本体、8 蜕变与 6 合成公式；点击条目查看提示', 10, COL.muted, 200, 252, 372, 14);
  }

  // ============================== 签到 / 目标 / 任务 / 成就 ==============================

  private showDailyHub(tab?: 'signin' | 'newbie' | 'tasks' | 'ach'): void {
    this.leaveBattle();
    this.screen = 'dailyhub';
    ensureMetaDay(this.meta, Date.now());
    this.clearBattleLayers();
    this.clearOverlay();
    if (tab !== undefined) this.dailyTab = tab;
    this.drawMenuBackdrop(242);
    const layer = this.menuLayer as Node;
    this.header('签到与任务', () => this.showHub(), `符玉 ${this.meta.jade}`);
    const tabs: { id: 'signin' | 'newbie' | 'tasks' | 'ach'; label: string }[] = [
      { id: 'signin', label: '签到' },
      { id: 'newbie', label: '新手目标' },
      { id: 'tasks', label: '日常周常' },
      { id: 'ach', label: '成就' },
    ];
    tabs.forEach((t, i) => {
      this.makeButtonAt(layer, 56 + i * 96, 640, 90, 24, t.label, () => this.showDailyHub(t.id), {
        skin: this.dailyTab === t.id ? 'primary' : 'secondary',
        fontSize: 11,
      });
    });
    const now = Date.now();
    if (this.dailyTab === 'signin') {
      const s = this.meta.signin;
      this.addLabelAt(layer, `七日签到（每日 1 次，累计 7 天）· 当前第 ${s.day}/7 天`, 11, COL.inkSoft, 200, 610, 360, 16);
      SIGNIN_REWARDS.forEach((r, i) => {
        const y = 574 - i * 54;
        const claimed = r.day <= s.day;
        const panel = this.makePanelAt(layer, 200, y, 372, 46, claimed ? '#ece1cd' : COL.paperLight, claimed ? '#c0b5a2' : COL.goldDark, 10, 250);
        this.addLabel(panel, `第 ${r.day} 天`, 12.5, claimed ? COL.muted : COL.ink, -170, 0, 60, 18, { align: 'left' });
        this.addLabel(panel, r.label, 12, claimed ? COL.muted : COL.jade, -70, 0, 200, 18, { align: 'left' });
        this.addLabel(panel, claimed ? '已领取' : '待签到', 10.5, claimed ? COL.muted : COL.vermilion, 160, 0, 80, 16, { align: 'right' });
      });
      const can = signinClaimable(this.meta, now);
      this.makeButtonAt(layer, 200, 178, 200, 40, can ? '今日签到' : s.day >= 7 ? '七日签到已完成' : '今日已签到', () => {
        const r = claimSignin(this.meta, Date.now(), Math.random);
        this.saveAll();
        this.openToast(r.ok ? '签到成功' : '签到', [r.msg], () => this.showDailyHub('signin'));
      }, { fontSize: 14, disabled: !can });
    } else if (this.dailyTab === 'newbie') {
      this.addLabelAt(layer, '新手 7 日目标（一次性奖励）', 11, COL.inkSoft, 200, 612, 360, 16);
      NEWBIE_GOALS.forEach((g, i) => {
        const y = 564 - i * 58;
        const claimed = !!this.meta.newbieGoals[String(g.day)];
        const met = newbieGoalMet(this.meta, g.day);
        const panel = this.makePanelAt(layer, 200, y, 376, 50, claimed ? '#ece1cd' : COL.paperLight, claimed ? '#c0b5a2' : met ? COL.goldDark : '#c5b9a5', 10, 250);
        this.addLabel(panel, `第 ${g.day} 天：${g.desc}`, 10.5, claimed ? COL.muted : COL.ink, -172, 9, 260, 26, { align: 'left', wrap: true });
        this.addLabel(panel, `奖励：${g.rewardLabel}`, 9, COL.muted, -172, -14, 260, 12, { align: 'left' });
        this.makeButtonAt(layer, 336, y, 64, 28, claimed ? '已领取' : met ? '领取' : '未达成', () => {
          const r = claimNewbieGoal(this.meta, g.day, Math.random);
          this.saveAll();
          this.openToast(r.ok ? '领取目标奖励' : '无法领取', [r.msg], () => this.showDailyHub('newbie'));
        }, { skin: !claimed && met ? 'primary' : 'ghost', fontSize: 10.5, disabled: claimed || !met });
      });
    } else if (this.dailyTab === 'tasks') {
      const d = this.meta.daily;
      this.addLabelAt(layer, `每日任务（${d.dateKey}）· 全部完成后可领：符玉30 + 金币500 + 技能书2`, 10.5, COL.inkSoft, 200, 608, 376, 15);
      DAILY_TASKS.forEach((t, i) => {
        const cur = (d as unknown as Record<string, number>)[t.id] || 0;
        const done = cur >= t.target;
        const y = 580 - i * 38;
        const panel = this.makePanelAt(layer, 200, y, 372, 32, COL.paperLight, done ? COL.jade : '#c5b9a5', 8, 248);
        this.addLabel(panel, t.desc, 10.5, COL.ink, -170, 0, 270, 16, { align: 'left' });
        this.addLabel(panel, `${Math.min(cur, t.target)}/${t.target}${done ? ' ✓' : ''}`, 10.5, done ? COL.jade : COL.muted, 166, 0, 70, 16, { align: 'right' });
      });
      this.makeButtonAt(layer, 200, 372, 220, 34, d.claimed ? '今日奖励已领取' : '领取每日奖励', () => {
        const r = claimDailyTasks(this.meta, Date.now());
        this.saveAll();
        this.openToast(r.ok ? '日常奖励' : '无法领取', r.ok && r.reward ? r.reward.lines : [r.msg], () => this.showDailyHub('tasks'));
      }, { fontSize: 12.5, disabled: d.claimed });
      const w = this.meta.weekly;
      this.addLabelAt(layer, `每周任务（${w.weekKey}）· 全部完成后可领：符玉80 + 符器材料30`, 10.5, COL.inkSoft, 200, 336, 376, 15);
      const weeklyRows: { desc: string; cur: number; target: number }[] = [
        { desc: WEEKLY_TASKS[0].desc, cur: w.clearedLevels.length, target: WEEKLY_TASKS[0].target },
        { desc: WEEKLY_TASKS[1].desc, cur: w.fusions, target: WEEKLY_TASKS[1].target },
        { desc: WEEKLY_TASKS[2].desc, cur: w.kills, target: WEEKLY_TASKS[2].target },
      ];
      weeklyRows.forEach((row, i) => {
        const y = 308 - i * 36;
        const done = row.cur >= row.target;
        const panel = this.makePanelAt(layer, 200, y, 372, 30, COL.paperLight, done ? COL.jade : '#c5b9a5', 8, 248);
        this.addLabel(panel, row.desc, 10.5, COL.ink, -170, 0, 270, 16, { align: 'left' });
        this.addLabel(panel, `${Math.min(row.cur, row.target)}/${row.target}${done ? ' ✓' : ''}`, 10.5, done ? COL.jade : COL.muted, 166, 0, 70, 16, { align: 'right' });
      });
      this.makeButtonAt(layer, 200, 188, 220, 34, w.claimed ? '本周奖励已领取' : '领取周常奖励', () => {
        const r = claimWeeklyTasks(this.meta, Date.now());
        this.saveAll();
        this.openToast(r.ok ? '周常奖励' : '无法领取', r.ok && r.reward ? r.reward.lines : [r.msg], () => this.showDailyHub('tasks'));
      }, { skin: 'secondary', fontSize: 12.5, disabled: w.claimed });
    } else {
      this.addLabelAt(layer, '成就（一次性）· 达成后手动领取符玉', 11, COL.inkSoft, 200, 610, 360, 16);
      ACHIEVEMENTS.forEach((a, i) => {
        const y = 586 - i * 44;
        const state = this.meta.achievements[a.id];
        const panel = this.makePanelAt(layer, 200, y, 376, 38, COL.paperLight, state === 'unlocked' ? COL.goldDark : '#c5b9a5', 8, 248);
        this.addLabel(panel, a.name, 11.5, state === 'claimed' ? COL.muted : COL.ink, -172, 7, 80, 16, { align: 'left' });
        this.addLabel(panel, a.cond, 9, COL.muted, -172, -9, 250, 12, { align: 'left' });
        this.addLabel(panel, `${a.jade} 符玉`, 9.5, COL.goldDark, 100, 0, 60, 14, { align: 'right' });
        if (state === 'unlocked') {
          this.makeButtonAt(layer, 346, y, 52, 24, '领取', () => {
            const r = claimAchievement(this.meta, a.id);
            this.saveAll();
            this.openToast(r.ok ? '成就奖励' : '无法领取', [r.msg], () => this.showDailyHub('ach'));
          }, { skin: 'primary', fontSize: 10 });
        } else {
          this.addLabelAt(layer, state === 'claimed' ? '已领取' : '未达成', 9.5, state === 'claimed' ? COL.jade : COL.muted, 346, y, 60, 14);
        }
      });
    }
  }

  // ============================== 战斗 ==============================

  private leaveBattle(): void {
    this.battle = null;
    this.paused = false;
    this.pickShown = false;
    this.resultShown = false;
    this.ultAiming = false;
    this.clearFxGraphics();
  }

  private startBattle(mode: GameMode, level: number, mainId: string, opts?: { dateKey?: string; tier?: number }): void {
    this.leaveBattle();
    this.battleMode = mode;
    this.battleLevel = level;
    this.battleMain = mainId;
    this.battleDateKey = opts?.dateKey ?? '';
    this.battleTier = opts?.tier ?? this.pendingTier;
    const mods = mode === 'daily' ? null : computeCombatMods(this.meta);
    this.battle = new Battle({
      mode,
      level,
      mainId,
      dateKey: this.battleDateKey,
      tier: this.battleTier,
      mods,
      seed: mode === 'daily' ? dailyTideSeed(this.battleDateKey) : undefined,
    });
    this.screen = 'battle';
    this.clearChildren(this.menuLayer);
    this.clearOverlay();
    this.clearHud();
    this.bgG?.clear();
    this.refreshArt();
    this.setupBattleHud();
  }

  private setupBattleHud(): void {
    const layer = this.hudLayer as Node;
    this.addLabelAt(layer, '战', 10, '#fff6e6', 34, 695, 16, 14);
    this.topLabel = this.addLabelAt(layer, '', 12.5, COL.ink, 52, 695, 232, 18, { align: 'left' });
    this.bossLabel = this.addLabelAt(layer, '', 10, COL.vermilionDark, 200, 613, 300, 14);
    this.makeButtonAt(layer, 355, 695, 54, 24, '暂停', () => this.openPause(), { skin: 'ink', fontSize: 11 });
    this.hpLabel = this.addLabelAt(layer, '', 10, '#fff8ea', 200, 679, 320, 13);
    this.expLabel = this.addLabelAt(layer, '', 9.2, COL.goldDark, 24, 660, 168, 12, { align: 'left' });
    this.energyLabel = this.addLabelAt(layer, '', 9.2, COL.vermilionDark, 376, 660, 168, 12, { align: 'right' });
    this.buildLabel = this.addLabelAt(layer, '', 10, COL.inkSoft, 200, 635, 344, 14);

    const autoNode = this.makeButtonAt(layer, 76, 88, 112, 38, '自动施放 · 开', () => {
      const b = this.battle;
      if (!b) return;
      const on = b.toggleAutoUlt();
      if (this.autoLabel) this.autoLabel.string = `自动施放 · ${on ? '开' : '关'}`;
    }, { skin: 'ink', fontSize: 10.5 });
    this.autoButtonNode = autoNode;
    const autoLblNode = autoNode.children.find((c) => c.getComponent(Label));
    this.autoLabel = autoLblNode ? autoLblNode.getComponent(Label) : null;

    const ultNode = new Node('UltButton');
    ultNode.layer = this.node.layer;
    layer.addChild(ultNode);
    ultNode.addComponent(UITransform).setContentSize(104, 104);
    ultNode.setPosition(shift(333, 88));
    this.ultG = ultNode.addComponent(Graphics);
    this.ultLabel = this.addLabel(ultNode, '万符', 16, '#fff6e6', 0, 5, 88, 20);
    this.ultSubLabel = this.addLabel(ultNode, '蓄能中', 9.5, '#f0d9a8', 0, -12, 88, 13);
    ultNode.on(Node.EventType.TOUCH_START, this.onUltStart, this);
    ultNode.on(Node.EventType.TOUCH_MOVE, this.onUltMove, this);
    ultNode.on(Node.EventType.TOUCH_END, this.onUltEnd, this);
    ultNode.on(Node.EventType.TOUCH_CANCEL, this.onUltCancel, this);

    this.hintLabel = this.addLabelAt(
      layer,
      '轻点敌人集火 +10% · 预警目标定符 +15% · 长按大招可拖拽瞄准',
      9,
      COL.muted,
      200,
      21 - this.extraH(),
      330,
      14,
    );
  }

  private onBattleEnd(): void {
    const b = this.battle;
    if (!b || !b.result) return;
    const res = b.result;
    const now = Date.now();
    this.playSfx(res.victory ? 'sfx_victory' : 'sfx_defeat', 0.82, 300);
    ensureMetaDay(this.meta, now);
    let rew: RewardSummary;
    if (res.mode === 'main') {
      this.progress = recordResult(this.progress, res);
      rew = grantMainBattle(this.meta, res, now);
    } else if (res.mode === 'daily') {
      rew = grantDailyTide(this.meta, res, now);
    } else {
      rew = grantDungeonBattle(this.meta, res.mode === 'dungeon_artifact' ? 'artifact' : 'skill', this.battleTier, res.victory, now, res.kills, res.ultUses);
    }
    refreshAchievements(this.meta);
    this.saveAll(now);
    this.buildResultOverlay(res, rew);
  }

  private buildResultOverlay(res: BattleResult, rew: RewardSummary): void {
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlayKind = 'result';
    this.addDim(layer);
    const panel = this.makePanelAt(layer, 200, 366, 360, 462, COL.paperLight, res.victory ? COL.goldDark : COL.muted, 18, 252);
    this.popIn(panel);
    this.addLabel(panel, res.victory ? '通关成功' : '守阵失败', 27, res.victory ? COL.vermilionDark : COL.ink, 0, 190, 300, 38);
    const modeLabel =
      res.mode === 'main'
        ? `第 ${res.level} 关 · ${LEVELS[res.level - 1].name}`
        : res.mode === 'daily'
          ? `每日符潮 · ${this.battleDateKey || dateKeyOf(Date.now())}`
          : `${MODE_LABELS[res.mode]} · 难度档 ${this.battleTier}`;
    this.addLabel(panel, `${modeLabel} · ${BODY_DEFS[res.mainId].name}`, 11.5, COL.jade, 0, 158, 330, 18);
    const lines: string[] = [];
    if (res.victory) {
      lines.push(`用时 ${fmtTime(res.time)} · 符界生命 ${res.hpPct.toFixed(1)}% · 最高连杀 ${res.maxCombo}`);
      lines.push(`选卡 ${res.picks} 次 · 击败 ${res.kills} · 蜕变 ${res.evolved ? '✓' : '—'} · 合成 ${res.synthesized ? res.synthName : '—'}`);
    } else {
      lines.push(`到达第 ${res.wave}/${res.waveCount} 波 · 符界生命 0%`);
      lines.push(res.bossHpPct !== null ? `Boss 剩余生命 ${res.bossHpPct.toFixed(1)}%（还差一点！）` : '尚未见到 Boss，先稳住血量再集火');
      lines.push(`蜕变 ${res.evolved ? '✓' : '—'} · 合成 ${res.synthesized ? res.synthName : '—'} · 选卡 ${res.picks} 次 · 最高连杀 ${res.maxCombo}`);
    }
    if (rew.lines.length > 0) {
      lines.push(`奖励：${rew.lines.join(' · ')}`);
    } else if (!res.victory) {
      lines.push('失败无符玉；可一键再来一局或返回调整构筑');
    }
    let ly = 126;
    for (const line of lines) {
      this.addLabel(panel, line, 10.5, line.includes('差一点') ? COL.vermilion : COL.inkSoft, 0, ly, 328, 34, { wrap: true });
      ly -= 26;
    }
    this.addLabel(panel, '结算后不强制广告 · 重试仅需 1 步', 9.5, COL.muted, 0, -202, 320, 14);
    // 按钮区
    if (res.mode === 'main') {
      const nextLevel = res.level + 1;
      const canNext = res.victory && res.level < LEVEL_COUNT && nextLevel <= this.meta.stats.clearedMax + 1;
      if (canNext) {
        this.makeButtonAt(layer, 200, 292, 200, 42, '下一关', () => {
          this.pendingMode = 'main';
          this.pendingLevel = nextLevel;
          this.pendingMains = [...MAIN_IDS];
          this.showMains();
        }, { fontSize: 15.5 });
        this.makeButtonAt(layer, 200, 242, 200, 38, '再来一局', () => this.startBattle('main', res.level, res.mainId), { skin: 'secondary', fontSize: 13 });
        this.makeButtonAt(layer, 200, 198, 200, 34, '返回关卡', () => this.showLevels(), { skin: 'ghost', fontSize: 12.5 });
      } else {
        this.makeButtonAt(layer, 200, 292, 200, 44, '再来一局', () => this.startBattle('main', res.level, res.mainId), { fontSize: 15.5 });
        this.makeButtonAt(layer, 200, 242, 200, 38, '返回关卡', () => this.showLevels(), { skin: 'secondary', fontSize: 13 });
        this.makeButtonAt(layer, 200, 198, 200, 34, '返回大厅', () => this.showHub(), { skin: 'ghost', fontSize: 12.5 });
      }
    } else if (res.mode === 'daily') {
      this.makeButtonAt(layer, 200, 292, 200, 42, '返回每日符潮', () => this.showDaily(), { fontSize: 15 });
      this.makeButtonAt(layer, 200, 242, 200, 38, '返回大厅', () => this.showHub(), { skin: 'ghost', fontSize: 13 });
    } else {
      const remaining = dungeonRemaining(this.meta, res.mode === 'dungeon_artifact' ? 'artifact' : 'skill', Date.now());
      const again = res.victory && remaining > 0;
      this.makeButtonAt(layer, 200, 292, 200, 42, again ? '再来一局' : res.victory ? '今日次数已用完' : '再来一局', () => this.startBattle(res.mode, 0, res.mainId, { tier: this.battleTier }), {
        fontSize: 15,
        disabled: !again && res.victory,
      });
      this.makeButtonAt(layer, 200, 242, 200, 38, '返回材料副本', () => this.showDungeons(), { skin: 'secondary', fontSize: 13 });
      this.makeButtonAt(layer, 200, 198, 200, 34, '返回大厅', () => this.showHub(), { skin: 'ghost', fontSize: 12.5 });
    }
  }

  // ============================== 覆盖层：暂停 / 选卡 / 提示 ==============================

  private addDim(parent: Node): Node {
    const node = new Node('Dim');
    node.layer = this.node.layer;
    parent.addChild(node);
    const ui = node.addComponent(UITransform);
    ui.setContentSize(DESIGN_W, DESIGN_H);
    ui.setAnchorPoint(0, 0);
    node.setPosition(-DESIGN_W / 2, -DESIGN_H / 2, 0);
    const g = node.addComponent(Graphics);
    g.fillColor = hex(COL.night, 220);
    g.rect(-this.extraW(), -this.extraH(), this.coverW, this.coverH);
    g.fill();
    const swallow = (e: EventTouch) => {
      e.propagationStopped = true;
    };
    node.on(Node.EventType.TOUCH_START, swallow);
    node.on(Node.EventType.TOUCH_END, swallow);
    return node;
  }

  private openPause(): void {
    const b = this.battle;
    if (!b || this.overlayKind !== 'none') return;
    this.paused = true;
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlayKind = 'pause';
    this.addDim(layer);
    const panel = this.makePanelAt(layer, 200, 356, 310, 316, COL.paperLight, COL.goldDark, 18, 252);
    this.popIn(panel);
    this.addLabel(panel, '已暂停', 24, COL.ink, 0, 112, 220, 34);
    this.addLabel(panel, '战斗、伤害、冷却、充能全部停止', 11, COL.muted, 0, 82, 270, 18);
    this.makeButtonAt(layer, 200, 362, 190, 42, '继续战斗', () => {
      this.paused = false;
      this.clearOverlay();
    }, { fontSize: 16 });
    this.makeButtonAt(layer, 200, 308, 190, 38, '重新开始本局', () => {
      this.restartCurrentBattle();
    }, { skin: 'secondary', fontSize: 13 });
    this.makeButtonAt(layer, 200, 260, 190, 38, '返回大厅', () => this.showHub(), { skin: 'ghost', fontSize: 13 });
  }

  private restartCurrentBattle(): void {
    const res = this.battle?.result;
    if (this.battleMode === 'main') this.startBattle('main', this.battleLevel, this.battleMain);
    else if (this.battleMode === 'daily') {
      // 每日符潮仅免费 1 次，重新开始前必须再次消耗次数（不提供无消耗重开）
      this.openToast('每日符潮', ['每日符潮仅 1 次免费机会，今日次数已用完则无法再次进入'], () => this.showDaily());
    } else {
      if (!res || res.victory) {
        const remaining = dungeonRemaining(this.meta, this.battleMode === 'dungeon_artifact' ? 'artifact' : 'skill', Date.now());
        if (remaining <= 0) {
          this.openToast('材料副本', ['今日免费次数已用完'], () => this.showDungeons());
          return;
        }
      }
      this.startBattle(this.battleMode, 0, this.battleMain, { tier: this.battleTier });
    }
  }

  private offerEmblem(key: string): string | null {
    const [kind, id] = key.split(':');
    if (kind === 'core' || kind === 'body' || kind === 'synth') return EMBLEM_BY_BODY[id] || null;
    return null;
  }

  private buildPickOverlay(): void {
    const b = this.battle;
    if (!b || !b.activePick) return;
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlayKind = 'pick';
    this.addDim(layer);
    const ctx = b.activePick;
    const title =
      ctx.source === 'elite' ? `精英三选二 · 还需领取 ${ctx.remaining} 张` : ctx.source === 'levelup' ? '符珠升级 · 选卡' : '清场奖励 · 选卡';

    // 深墨金边弹窗，与大厅纸本风格形成层次对比
    const frame = this.makeOrnatePanelAt(layer, 200, 362, 384, 676, '#1d1611', COL.goldDark, 24, 244);
    this.addLabel(frame, '◆  符 箓 遴 选  ◆', 10, '#d8b46a', 0, 314, 280, 16);
    this.addLabel(frame, title, 22, '#f8e8c8', 0, 286, 336, 30);
    this.addLabel(frame, '选卡期间战斗暂停 · 保障卡刷新后保留', 10.2, '#bda986', 0, 260, 336, 15);
    const deco = new Node('PickDeco');
    deco.layer = frame.layer;
    frame.addChild(deco);
    deco.setPosition(0, 0, 0);
    const dg = deco.addComponent(Graphics);
    dg.strokeColor = hex(COL.gold, 135);
    dg.lineWidth = 1;
    dg.moveTo(-152, 238);
    dg.lineTo(-12, 238);
    dg.moveTo(12, 238);
    dg.lineTo(152, 238);
    dg.stroke();
    dg.fillColor = hex('#d8b46a', 235);
    dg.moveTo(0, 244);
    dg.lineTo(7, 238);
    dg.lineTo(0, 232);
    dg.lineTo(-7, 238);
    dg.close();
    dg.fill();
    dg.strokeColor = hex(COL.gold, 105);
    dg.moveTo(-184, -290);
    dg.lineTo(-184, -302);
    dg.lineTo(-172, -302);
    dg.moveTo(184, -290);
    dg.lineTo(184, -302);
    dg.lineTo(172, -302);
    dg.stroke();

    const views = b.offerViews();
    const four = views.length >= 4;
    const cardW = 350;
    const cardH = four ? 96 : 126;
    const gap = four ? 8 : 12;
    const topY = 592;
    const step = cardH + gap;
    views.forEach((v: OfferCardView, i: number) => {
      const cy = topY - cardH / 2 - i * step;
      const kindColor = KIND_COLOR[v.kind] || COL.goldDark;
      const emblem = this.offerEmblem(v.key);
      // 卡片投影与纸面
      this.makePanelAt(layer, 200, cy - 4, cardW, cardH, '#080503', '#080503', 16, 96);
      const card = this.makePanelAt(layer, 200, cy, cardW, cardH, COL.paperLight, kindColor, 16, 255);
      this.popIn(card);
      // 左侧色条
      const accent = new Node('Accent');
      accent.layer = card.layer;
      card.addChild(accent);
      accent.addComponent(UITransform).setContentSize(6, cardH - 30);
      accent.setPosition(-cardW / 2 + 9, 0, 0);
      const ag = accent.addComponent(Graphics);
      ag.fillColor = hex(kindColor, 255);
      ag.roundRect(-3, -(cardH - 30) / 2, 6, cardH - 30, 3);
      ag.fill();
      // 品阶徽章
      const medSize = four ? 36 : 46;
      const medX = four ? -138 : -136;
      const medY = four ? 20 : 28;
      const med = new Node('Medallion');
      med.layer = card.layer;
      card.addChild(med);
      med.addComponent(UITransform).setContentSize(medSize, medSize);
      med.setPosition(medX, medY, 0);
      const mg = med.addComponent(Graphics);
      mg.fillColor = hex(emblem ? '#fbf2e1' : kindColor, 255);
      mg.circle(0, 0, medSize / 2 - 1.5);
      mg.fill();
      mg.strokeColor = hex(emblem ? kindColor : '#f2cf8d', 235);
      mg.lineWidth = 1.8;
      mg.circle(0, 0, medSize / 2 - 1.5);
      mg.stroke();
      if (emblem) {
        this.addIcon(med, emblem, 0, 0, medSize - 3);
      } else {
        this.addLabel(med, KIND_GLYPH[v.kind] || '符', medSize * 0.42, '#fff6e6', 0, 0, medSize - 6, medSize - 6);
      }
      // 标题 / 副标题
      const titleX = four ? -108 : -102;
      this.addLabel(card, v.title, four ? 14.4 : 16.2, COL.ink, titleX, four ? 28 : 38, 190, four ? 18 : 22, { align: 'left' });
      this.addLabel(card, v.subtitle, four ? 8.8 : 9.8, COL.muted, titleX, four ? 10 : 17, 190, four ? 12 : 14, { align: 'left' });
      // 类别标签
      this.makeBadge(card, 140, four ? 28 : 38, four ? 44 : 48, four ? 18 : 20, KIND_LABEL[v.kind] || '符箓', kindColor, '#fff6e6', four ? 9.2 : 10, 8);
      if (v.badge) {
        this.makeBadge(card, 140, four ? 4 : 12, 46, 18, v.badge, COL.gold, '#2b1a0c', 9.5, 6);
      }
      // 描述内嵌纸槽
      const box = this.makePanel(card, 4, four ? -24 : -30, 316, four ? 30 : 42, '#f5e8d1', '#e2cfac', 9, 255);
      this.addLabel(box, v.desc, four ? 9.4 : 10.6, COL.inkSoft, -146, 0, 292, four ? 23 : 34, { align: 'left', wrap: true });
      const btn = card.addComponent(Button);
      btn.transition = Button.Transition.SCALE;
      btn.zoomScale = 0.97;
      card.on(Button.EventType.CLICK, () => this.onPickCard(i), this);
    });

    // 页脚
    const fg = deco.getComponent(Graphics) as Graphics;
    fg.strokeColor = hex(COL.gold, 85);
    fg.lineWidth = 1;
    fg.moveTo(-148, -170);
    fg.lineTo(148, -170);
    fg.stroke();
    const canRefresh = b.refreshLeft > 0;
    this.makeButtonAt(layer, 200, 138, 198, 40, canRefresh ? `刷新候选 · 剩 ${b.refreshLeft} 次` : '刷新次数已用完', () => {
      const bb = this.battle;
      if (bb && bb.refreshOffer()) this.buildPickOverlay();
    }, { skin: canRefresh ? 'gold' : 'ghost', fontSize: 13.5, disabled: !canRefresh });
    this.addLabelAt(layer, `已选卡 ${b.picksTaken} 次 · 每局免费刷新 1 次`, 10, '#bda986', 200, 96, 320, 14);
    this.addLabelAt(layer, '轻点卡牌确认选择', 9, '#8f7d62', 200, 58, 260, 13);
  }

  private onPickCard(index: number): void {
    const b = this.battle;
    if (!b || b.state !== 'pick') return;
    this.playSfx('sfx_pick', 0.68, 80);
    this.spawnClickFx(200, 420, COL.gold, true);
    b.chooseCard(index);
    if (b.state === 'pick' && b.activePick) {
      this.buildPickOverlay();
    } else {
      this.clearOverlay();
      this.pickShown = false;
    }
  }

  private openToast(title: string, lines: string[], onClose?: () => void): void {
    if (/未解锁|冷却|无法|失败|用完|不足/.test(title)) this.playSfx('sfx_denied', 0.58, 100);
    else if (/成功|奖励|结果|免费宝箱|已清空/.test(title)) this.playSfx('sfx_reward', 0.62, 100);
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlayKind = 'toast';
    this.addDim(layer);
    const lineCount = Math.max(1, lines.length);
    const panelH = Math.min(470, 130 + lineCount * 22);
    const cy = 360;
    const panel = this.makePanelAt(layer, 200, cy, 336, panelH, COL.paperLight, COL.goldDark, 16, 252);
    this.popIn(panel);
    this.addLabel(panel, title, 19, COL.ink, 0, panelH / 2 - 34, 300, 26);
    const topY = panelH / 2 - 72;
    lines.slice(0, 12).forEach((line, i) => {
      this.addLabel(panel, line, 11.5, COL.inkSoft, 0, topY - i * 24, 300, 22, { wrap: true });
    });
    this.makeButtonAt(layer, 200, cy - panelH / 2 + 36, 150, 36, '确定', () => {
      this.clearOverlay();
      if (onClose) onClose();
    }, { fontSize: 14 });
  }

  private openChoiceToast(title: string, lines: string[], buttons: { label: string; onClick: () => void }[]): void {
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlayKind = 'toast';
    this.addDim(layer);
    const panelH = 150 + lines.length * 24 + buttons.length * 46;
    const cy = 360;
    const panel = this.makePanelAt(layer, 200, cy, 336, panelH, COL.paperLight, COL.goldDark, 16, 252);
    this.popIn(panel);
    this.addLabel(panel, title, 19, COL.ink, 0, panelH / 2 - 32, 300, 26);
    const topY = panelH / 2 - 66;
    lines.forEach((line, i) => this.addLabel(panel, line, 11.5, COL.inkSoft, 0, topY - i * 24, 296, 22, { wrap: true }));
    const btnTop = -panelH / 2 + 44 + (buttons.length - 1) * 44;
    buttons.forEach((btn, i) => {
      this.makeButtonAt(layer, 200, cy + btnTop - i * 44, 190, 36, btn.label, () => {
        this.clearOverlay();
        btn.onClick();
      }, { skin: i === 0 ? 'primary' : 'secondary', fontSize: 13 });
    });
  }

  // ============================== 输入 ==============================

  private touchToWorld(event: EventTouch): { x: number; y: number } {
    const p = event.getUILocation();
    const ui = this.node.getComponent(UITransform);
    if (!ui) return { x: DESIGN_W / 2, y: DESIGN_H / 2 };
    const local = ui.convertToNodeSpaceAR(new Vec3(p.x, p.y, 0));
    return { x: local.x + DESIGN_W / 2, y: local.y + DESIGN_H / 2 };
  }

  private onCanvasTouch(event: EventTouch): void {
    if (this.screen !== 'battle' || !this.battle) return;
    if (this.paused || this.overlayKind !== 'none' || this.battle.state !== 'running') return;
    const pos = this.touchToWorld(event);
    if (pos.y >= 185 && pos.y <= 632 && pos.x >= 0 && pos.x <= DESIGN_W) {
      this.battle.tapAt(pos.x, pos.y);
      this.playSfx('sfx_click', 0.34, 55);
      this.spawnClickFx(pos.x, pos.y, COL.gold, false);
    }
  }

  private onUltStart(event: EventTouch): void {
    const b = this.battle;
    if (!b || b.state !== 'running' || this.paused || this.overlayKind !== 'none' || b.autoUlt || b.energy < ULT_COST) return;
    this.ultAiming = true;
    this.ultAimMoved = false;
    this.ultAimCancel = true;
    const p = this.touchToWorld(event);
    this.ultStartX = p.x;
    this.ultStartY = p.y;
    this.ultAimX = p.x;
    this.ultAimY = p.y;
  }

  private onUltMove(event: EventTouch): void {
    if (!this.ultAiming) return;
    const p = this.touchToWorld(event);
    this.ultAimX = p.x;
    this.ultAimY = p.y;
    if (Math.hypot(p.x - this.ultStartX, p.y - this.ultStartY) > 12) this.ultAimMoved = true;
    this.ultAimCancel = p.y < 175 || p.y > 635 || p.x < 8 || p.x > DESIGN_W - 8;
  }

  private onUltEnd(): void {
    if (!this.ultAiming) return;
    this.ultAiming = false;
    const b = this.battle;
    if (!b) return;
    if (this.ultAimMoved && !this.ultAimCancel) {
      b.castUltAt(clamp(this.ultAimX, 20, DESIGN_W - 20), clamp(this.ultAimY, 185, 630));
    } else if (!this.ultAimMoved) {
      const p = b.recommendedUltPoint();
      if (p) b.castUltAt(p.x, p.y);
    }
  }

  private onUltCancel(): void {
    this.ultAiming = false;
  }

  // ============================== 每帧更新 ==============================

  update(dt: number): void {
    this.updateUiFx(dt);
    this.syncBgm();
    const b = this.battle;
    if (this.screen !== 'battle' || !b) return;
    if (!this.paused && this.overlayKind === 'none') b.update(dt);
    this.drainBattleSfx();

    const bs = b.state;
    if (bs === 'pick' && !this.pickShown && this.overlayKind === 'none') {
      this.pickShown = true;
      this.buildPickOverlay();
    }
    if (bs !== 'pick' && this.overlayKind === 'pick') {
      this.pickShown = false;
      this.clearOverlay();
    }
    if ((bs === 'victory' || bs === 'defeat') && !this.resultShown) {
      this.resultShown = true;
      this.onBattleEnd();
    }

    this.drawBattlefield();
    this.drawFx();
    this.syncFxLabels();
    this.updateHud();
  }

  private updateHud(): void {
    const b = this.battle;
    if (!b) return;
    if (this.topLabel) {
      const alive = b.enemies.filter((e) => e.hp > 0).length;
      if (b.mode === 'main') {
        this.topLabel.string = `第 ${b.level} 关 ${LEVELS[b.level - 1].name} · ${b.wave}/${b.waveCount} 波 · 敌 ${alive}`;
      } else if (b.mode === 'daily') {
        this.topLabel.string = `每日符潮 · ${b.wave}/${b.waveCount} 波 · 敌 ${alive}`;
      } else {
        this.topLabel.string = `${MODE_LABELS[b.mode]} · ${b.wave}/${b.waveCount} 波 · 敌 ${alive}`;
      }
    }
    const boss = b.enemies.find((e) => e.boss && e.hp > 0);
    if (this.bossLabel) this.bossLabel.string = boss ? `${boss.name}${boss.phase2 ? ' · 二阶段' : ''}` : '';
    const hpPct = clamp(b.hp / b.maxHp, 0, 1);
    if (this.hpLabel) this.hpLabel.string = `符界 ${Math.ceil(b.hp)} / ${b.maxHp}${b.shield > 0 ? `  +盾 ${Math.round(b.shield)}` : ''}`;
    const next = b.nextThreshold();
    if (this.expLabel) this.expLabel.string = next === null ? `符珠 ${b.orbs} · 已满` : `符珠 ${b.orbs} / 下一升级 ${next}`;
    if (this.energyLabel) this.energyLabel.string = `契劲 ${Math.floor(b.energy)} / ${ULT_COST}`;
    if (this.buildLabel) {
      if (b.synthId) {
        const form = SYNTH_FORMS[b.synthId];
        this.buildLabel.string = `合成 ${form.name} · ${BODY_DEFS[b.mainId].evolvedName} + ${BODY_DEFS[b.partnerId()].name}`;
      } else if (b.hasPartner()) {
        this.buildLabel.string = `主修 ${b.mainDisplayName()} · 搭档 ${BODY_DEFS[b.partnerId()].name}${b.mainEvolved() ? '' : '（未蜕变）'}`;
      } else {
        this.buildLabel.string = `主修 ${b.mainDisplayName()}`;
      }
    }
    if (this.autoLabel) {
      this.autoLabel.string = `自动施放 · ${b.autoUlt ? '开' : '关'}`;
      this.autoLabel.color = hex(b.autoUlt ? '#ffe7b0' : '#bca98f', 255);
    }
    const full = b.energy >= ULT_COST;
    const manual = !b.autoUlt;
    if (this.ultSubLabel) {
      this.ultSubLabel.string = full ? (this.ultAiming ? '松手施放' : manual ? '拖拽瞄准' : '自动就绪') : '蓄能中';
      this.ultSubLabel.color = hex(full ? '#ffe6ac' : '#c8b393', 255);
    }

    const hg = this.hudG;
    if (hg) {
      hg.clear();
      const exW = this.extraW();
      const exH = this.extraH();
      // 顶部状态面板
      hg.fillColor = hex('#0b0705', 64);
      hg.roundRect(14, 622, 376, 84, 18);
      hg.fill();
      hg.fillColor = hex(COL.paperLight, 248);
      hg.roundRect(12, 626, 376, 82, 16);
      hg.fill();
      hg.strokeColor = hex(COL.gold, 205);
      hg.lineWidth = 1.4;
      hg.roundRect(12, 626, 376, 82, 16);
      hg.stroke();
      hg.strokeColor = hex(COL.goldDark, 62);
      hg.lineWidth = 1;
      hg.roundRect(17, 631, 366, 72, 11);
      hg.stroke();
      // 左上朱印
      hg.fillColor = hex(COL.vermilion, 245);
      hg.roundRect(24, 685, 20, 20, 5);
      hg.fill();
      hg.strokeColor = hex('#f1c26b', 210);
      hg.lineWidth = 1;
      hg.roundRect(24, 685, 20, 20, 5);
      hg.stroke();
      // 符界生命条
      hg.fillColor = hex('#2b1d15', 238);
      hg.roundRect(24, 672, 352, 13, 6.5);
      hg.fill();
      if (hpPct > 0) {
        hg.fillColor = hex(COL.vermilion, 246);
        hg.roundRect(24, 672, Math.max(3, 352 * hpPct), 13, 6.5);
        hg.fill();
        hg.fillColor = hex('#ffffff', 34);
        hg.roundRect(27, 678, Math.max(0, 346 * hpPct), 4, 2);
        hg.fill();
      }
      if (b.shield > 0) {
        hg.strokeColor = hex('#7fb2d8', 235);
        hg.lineWidth = 2;
        hg.roundRect(24, 672, 352, 13, 6.5);
        hg.stroke();
      }
      hg.strokeColor = hex('#e7bf7a', 115);
      hg.lineWidth = 1;
      hg.roundRect(24, 672, 352, 13, 6.5);
      hg.stroke();
      // 符珠 / 契劲双进度
      const prevThreshold = b.thresholds[Math.max(0, b.orbThresholdIdx - 1)] || 0;
      const expRatio = next === null ? 1 : clamp((b.orbs - prevThreshold) / Math.max(1, next - prevThreshold), 0, 1);
      const energyRatio = clamp(b.energy / ULT_COST, 0, 1);
      hg.fillColor = hex('#3a2b20', 165);
      hg.roundRect(24, 646, 168, 6, 3);
      hg.fill();
      hg.fillColor = hex(COL.gold, 245);
      hg.roundRect(24, 646, Math.max(2, 168 * expRatio), 6, 3);
      hg.fill();
      hg.fillColor = hex('#3a2b20', 165);
      hg.roundRect(208, 646, 168, 6, 3);
      hg.fill();
      hg.fillColor = hex(full ? '#e2a53a' : COL.vermilion, 245);
      hg.roundRect(208, 646, Math.max(2, 168 * energyRatio), 6, 3);
      hg.fill();
      // Boss 血条
      if (boss) {
        const bw = clamp(boss.hp / boss.maxHp, 0, 1);
        hg.fillColor = hex('#1f1712', 210);
        hg.roundRect(64, 594, 272, 9, 4.5);
        hg.fill();
        hg.fillColor = hex(boss.phase2 ? '#6b3f6e' : COL.vermilionDark, 246);
        hg.roundRect(64, 594, Math.max(2, 272 * bw), 9, 4.5);
        hg.fill();
        hg.strokeColor = hex(COL.gold, 210);
        hg.lineWidth = 1.2;
        hg.moveTo(200, 593);
        hg.lineTo(200, 604);
        hg.stroke();
        hg.strokeColor = hex(COL.gold, 150);
        hg.lineWidth = 1;
        hg.roundRect(64, 594, 272, 9, 4.5);
        hg.stroke();
      }
      // 底部提示药丸
      const fy = -exH + 9;
      hg.fillColor = hex(COL.paperLight, 208);
      hg.roundRect(30, fy, 340, 24, 12);
      hg.fill();
      hg.strokeColor = hex(COL.goldDark, 92);
      hg.lineWidth = 1;
      hg.roundRect(30, fy, 340, 24, 12);
      hg.stroke();
    }
    const ug = this.ultG;
    if (ug) {
      ug.clear();
      const ratio = clamp(b.energy / ULT_COST, 0, 1);
      if (full) {
        ug.fillColor = hex(manual ? COL.gold : COL.vermilion, 30);
        ug.circle(0, 0, 50);
        ug.fill();
      }
      ug.fillColor = hex('#0e0906', 120);
      ug.circle(2, -2, 42);
      ug.fill();
      ug.fillColor = hex(full ? (manual ? '#7c2a1b' : '#4a3320') : '#37291f', 248);
      ug.circle(0, 0, 40);
      ug.fill();
      ug.strokeColor = hex('#e7bf7a', full ? 150 : 72);
      ug.lineWidth = 1.4;
      ug.circle(0, 0, 33.5);
      ug.stroke();
      ug.strokeColor = hex('#1a120d', 190);
      ug.lineWidth = 5;
      ug.circle(0, 0, 44);
      ug.stroke();
      ug.strokeColor = hex(full ? '#f3c267' : COL.vermilion, 246);
      ug.lineWidth = 5;
      ug.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio, false);
      ug.stroke();
      ug.strokeColor = hex(full ? '#f1c26b' : '#c99645', full ? 255 : 190);
      ug.lineWidth = 2;
      ug.circle(0, 0, 40);
      ug.stroke();
      if (full) {
        ug.fillColor = hex('#fff3d4', 235);
        ug.circle(0, 44, 2.4);
        ug.fill();
      }
      if (this.ultLabel) this.ultLabel.color = hex(full ? '#fff4dc' : '#e9d9bc', 255);
    }
  }

  // ============================== 战斗绘制 ==============================

  private drawBattlefield(): void {
    const b = this.battle;
    const g = this.gameG;
    if (!b || !g) return;
    g.clear();
    if (!this.battleFrame) {
      g.fillColor = hex(COL.paper);
      g.rect(0, 0, DESIGN_W, DESIGN_H);
      g.fill();
      g.fillColor = hex(COL.ink, 14);
      g.moveTo(0, 590);
      g.lineTo(80, 660);
      g.lineTo(150, 600);
      g.lineTo(240, 680);
      g.lineTo(330, 605);
      g.lineTo(400, 655);
      g.lineTo(400, 720);
      g.lineTo(0, 720);
      g.close();
      g.fill();
    } else {
      g.fillColor = hex(COL.paperLight, 42);
      g.rect(0, 0, DESIGN_W, DESIGN_H);
      g.fill();
    }
    // 封界线：双层符阵金线 + 刻度 + 中央印
    g.fillColor = hex(COL.vermilion, 18);
    g.rect(FIELD.left, FIELD.boundaryY - 5, FIELD.right - FIELD.left, 10);
    g.fill();
    g.strokeColor = hex(COL.vermilion, 220);
    g.lineWidth = 2.4;
    g.moveTo(FIELD.left, FIELD.boundaryY);
    g.lineTo(FIELD.right, FIELD.boundaryY);
    g.stroke();
    g.strokeColor = hex(COL.gold, 150);
    g.lineWidth = 1;
    g.moveTo(FIELD.left, FIELD.boundaryY - 4);
    g.lineTo(FIELD.right, FIELD.boundaryY - 4);
    g.stroke();
    g.strokeColor = hex(COL.vermilion, 95);
    g.lineWidth = 1;
    for (let x = 34; x <= 366; x += 26) {
      const tall = (x - 34) % 104 === 0;
      g.moveTo(x, FIELD.boundaryY);
      g.lineTo(x, FIELD.boundaryY - (tall ? 12 : 7));
    }
    g.stroke();
    g.fillColor = hex(COL.paperLight, 255);
    g.strokeColor = hex(COL.vermilion, 220);
    g.lineWidth = 1.6;
    g.circle(DESIGN_W / 2, FIELD.boundaryY - 2, 9);
    g.fill();
    g.stroke();
    g.fillColor = hex(COL.vermilion, 235);
    g.moveTo(DESIGN_W / 2, FIELD.boundaryY + 4);
    g.lineTo(DESIGN_W / 2 + 5, FIELD.boundaryY - 2);
    g.lineTo(DESIGN_W / 2, FIELD.boundaryY - 8);
    g.lineTo(DESIGN_W / 2 - 5, FIELD.boundaryY - 2);
    g.close();
    g.fill();
    // 法阵范围
    if (b.auraActive()) {
      const radius = b.auraRadius();
      g.fillColor = hex(COL.jade, 16);
      g.circle(DESIGN_W / 2, 380, radius);
      g.fill();
      g.strokeColor = hex(COL.jade, 120);
      g.lineWidth = 1.5;
      g.circle(DESIGN_W / 2, 380, radius);
      g.stroke();
      g.strokeColor = hex(COL.jade, 75);
      g.circle(DESIGN_W / 2, 380, radius * 0.55);
      g.stroke();
    }
    const trails = (b as unknown as { trails: { x: number; y: number; r: number; ttl: number }[] }).trails || [];
    for (const tr of trails) {
      const a = clamp(tr.ttl / 3, 0, 1);
      g.fillColor = hex(COL.blue, Math.round(26 * a + 10));
      g.circle(tr.x, tr.y, tr.r);
      g.fill();
      g.strokeColor = hex(COL.blue, Math.round(150 * a));
      g.lineWidth = 1.2;
      g.circle(tr.x, tr.y, tr.r);
      g.stroke();
    }
    const zones = (b as unknown as { dingfuZones: { x: number; y: number; r: number; ttl: number }[] }).dingfuZones || [];
    for (const z of zones) {
      const a = clamp(z.ttl / 2, 0, 1);
      g.fillColor = hex(COL.gold, Math.round(34 * a));
      g.circle(z.x, z.y, z.r);
      g.fill();
      g.strokeColor = hex(COL.goldDark, Math.round(190 * a));
      g.lineWidth = 1.5;
      g.circle(z.x, z.y, z.r);
      g.stroke();
    }
    if (this.ultAiming && this.ultAimMoved) {
      const col = this.ultAimCancel ? COL.muted : COL.gold;
      g.strokeColor = hex(col, 220);
      g.lineWidth = 2.5;
      g.circle(clamp(this.ultAimX, 0, DESIGN_W), clamp(this.ultAimY, 0, DESIGN_H), ULT_RADIUS);
      g.stroke();
      g.fillColor = hex(col, 28);
      g.circle(clamp(this.ultAimX, 0, DESIGN_W), clamp(this.ultAimY, 0, DESIGN_H), ULT_RADIUS);
      g.fill();
    }

    // 敌人（由远及近绘制）
    const living = b.enemies.filter((e) => e.hp > 0).sort((a, c) => c.y - a.y);
    for (const e of living) {
      const vr = e.boss ? e.r * 1.12 : e.elite ? e.r * 1.16 : e.r * 1.28;
      this.drawEnemyFigure(g, e, vr);
      // 血条
      if (e.hp < e.maxHp || e.boss || e.elite || e.isCore || e.kind === 'boss_root') {
        const w = Math.max(24, vr * 2.1);
        const bx = e.x - w / 2;
        const by = e.y + vr + (e.elite || e.boss ? 11 : 7);
        g.fillColor = hex('#1a110c', 155);
        g.roundRect(bx - 1, by - 1, w + 2, 5.5, 2.5);
        g.fill();
        g.fillColor = hex(e.boss ? '#8f2a1c' : e.elite ? '#b06a26' : COL.vermilion, 242);
        g.roundRect(bx, by, Math.max(2, w * clamp(e.hp / e.maxHp, 0, 1)), 3.5, 1.8);
        g.fill();
      }
      // 状态标记：寒息/冻结/燃烧/易伤/星标
      if (e.chill > 0 && e.frozenTimer <= 0) {
        g.fillColor = hex('#6fa3c7', 240);
        for (let i = 0; i < e.chill; i++) {
          g.circle(e.x - (e.chill - 1) * 3 + i * 6, e.y + vr + 17, 2.2);
          g.fill();
        }
      }
      if (e.burnTimer > 0) {
        g.fillColor = hex('#d9742a', 230);
        g.circle(e.x + vr + 5, e.y + vr * 0.75, 3);
        g.fill();
      }
      if (e.starMark > 0) {
        g.strokeColor = hex(COL.gold, 255);
        g.lineWidth = 2;
        g.moveTo(e.x - 6, e.y - vr - 12);
        g.lineTo(e.x + 6, e.y - vr - 12);
        g.moveTo(e.x, e.y - vr - 18);
        g.lineTo(e.x, e.y - vr - 6);
        g.stroke();
      }
      if (e.empowerTimer > 0) {
        g.strokeColor = hex('#d9742a', 190);
        g.lineWidth = 1.6;
        g.circle(e.x, e.y, vr + 4);
        g.stroke();
      }
      // 蓄力预警
      if (e.state === 'windup') {
        const total = Math.max(0.01, e.windupTotal);
        const progress = clamp(1 - e.windupTimer / total, 0, 1);
        g.strokeColor = hex(COL.vermilion, 240);
        g.lineWidth = 2.5;
        g.circle(e.x, e.y, vr + 9);
        g.stroke();
        g.strokeColor = hex(COL.vermilion, 150);
        g.lineWidth = 1.5;
        g.circle(e.x, e.y, vr + 9 + (1 - progress) * 10);
        g.stroke();
        g.fillColor = hex(COL.vermilion, 245);
        g.moveTo(e.x, e.y + vr + 18);
        g.lineTo(e.x + 5, e.y + vr + 27);
        g.lineTo(e.x - 5, e.y + vr + 27);
        g.close();
        g.fill();
      }
      if (e.vulnTimer > 0 || b.focusId === e.id) {
        g.strokeColor = hex(COL.gold, 225);
        g.lineWidth = 1.6;
        g.circle(e.x, e.y, vr + 4);
        g.stroke();
      }
      if (e.stunTimer > 0) {
        g.strokeColor = hex(COL.gold, 255);
        g.lineWidth = 2;
        g.moveTo(e.x - 5, e.y + vr + 15);
        g.lineTo(e.x + 5, e.y + vr + 15);
        g.moveTo(e.x, e.y + vr + 10);
        g.lineTo(e.x, e.y + vr + 20);
        g.stroke();
      }
      if (b.focusId === e.id) {
        const rr = vr + 13;
        g.strokeColor = hex(COL.goldDark, 255);
        g.lineWidth = 2.4;
        for (const [sx, sy] of [
          [-1, 1],
          [1, 1],
          [-1, -1],
          [1, -1],
        ] as const) {
          g.moveTo(e.x + sx * rr, e.y + sy * (rr - 7));
          g.lineTo(e.x + sx * rr, e.y + sy * rr);
          g.lineTo(e.x + sx * (rr - 7), e.y + sy * rr);
        }
        g.stroke();
      }
    }

    // 小符师
    this.drawPlayerFigure(g, FIELD.playerX, FIELD.playerY);
  }

  private drawTalismanSlip(g: Graphics, cx: number, cy: number, w: number, h: number, angle: number, fill: string, border: string, seal: string): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const pt = (lx: number, ly: number): [number, number] => [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos];
    const hw = w / 2;
    const hh = h / 2;
    const corners = [pt(-hw, -hh), pt(hw, -hh), pt(hw, hh), pt(-hw, hh)];
    g.fillColor = hex(fill, 246);
    g.moveTo(corners[0][0], corners[0][1]);
    for (let i = 1; i < corners.length; i++) g.lineTo(corners[i][0], corners[i][1]);
    g.close();
    g.fill();
    g.strokeColor = hex(border, 230);
    g.lineWidth = 1.2;
    g.moveTo(corners[0][0], corners[0][1]);
    for (let i = 1; i < corners.length; i++) g.lineTo(corners[i][0], corners[i][1]);
    g.close();
    g.stroke();
    const a = pt(0, -hh * 0.48);
    const b = pt(0, hh * 0.48);
    const c = pt(-hw * 0.42, 0);
    const d = pt(hw * 0.42, 0);
    g.strokeColor = hex(seal, 225);
    g.lineWidth = 1.2;
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.moveTo(c[0], c[1]);
    g.lineTo(d[0], d[1]);
    g.stroke();
  }

  private drawPlayerFigure(g: Graphics, x: number, y: number): void {
    const b = this.battle;
    const t = Date.now() / 1000;
    const synth = !!b?.synthId;
    const evolved = !!b?.mainEvolved?.();
    const auraCol = synth ? COL.gold : evolved ? COL.vermilion : COL.goldDark;
    const auraAlpha = synth ? 34 : 22;

    // 脚下法阵与落影
    g.fillColor = hex(COL.gold, auraAlpha);
    g.ellipse(x, y - 24, 44, 16);
    g.fill();
    g.strokeColor = hex(COL.gold, 180);
    g.lineWidth = 1.6;
    g.ellipse(x, y - 24, 42, 15);
    g.stroke();
    g.strokeColor = hex(COL.vermilion, 95);
    g.lineWidth = 1;
    g.ellipse(x, y - 24, 31, 11);
    g.stroke();
    if (synth) {
      g.strokeColor = hex(COL.gold, 150);
      g.lineWidth = 1.2;
      g.ellipse(x, y - 24, 51, 19);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + Math.PI / 8;
      g.fillColor = hex(COL.gold, 170);
      g.circle(x + Math.cos(ang) * 42, y - 24 + Math.sin(ang) * 15, 1.3);
      g.fill();
    }
    g.fillColor = hex(COL.ink, 55);
    g.ellipse(x, y - 25, 19, 6);
    g.fill();

    // 身后灵光
    g.fillColor = hex(auraCol, synth ? 38 : 22);
    g.circle(x, y + 22, 36);
    g.fill();
    g.strokeColor = hex(auraCol, 105);
    g.lineWidth = 1.4;
    g.circle(x, y + 22, 31);
    g.stroke();

    // 环绕符纸
    const orbitR = synth ? 41 : 36;
    for (let i = 0; i < 3; i++) {
      const ang = t * (synth ? 0.95 : 0.7) + (i * Math.PI * 2) / 3;
      const tx = x + Math.cos(ang) * orbitR;
      const ty = y + 7 + Math.sin(ang) * 11;
      const tilt = Math.sin(ang) * 0.4 + 0.16 * (i - 1);
      this.drawTalismanSlip(g, tx, ty, synth ? 7 : 6, synth ? 15 : 13, tilt, '#f9e9c6', COL.goldDark, COL.vermilion);
    }

    // 小鞋
    g.fillColor = hex('#3a2418', 255);
    g.roundRect(x - 11, y - 29, 9, 5, 2);
    g.roundRect(x + 2, y - 29, 9, 5, 2);
    g.fill();

    // 朱红道袍
    g.fillColor = hex('#8e2b1d', 252);
    g.moveTo(x, y + 30);
    g.quadraticCurveTo(x - 21, y + 22, x - 17, y - 2);
    g.lineTo(x - 22, y - 20);
    g.quadraticCurveTo(x, y - 27, x + 22, y - 20);
    g.lineTo(x + 17, y - 2);
    g.quadraticCurveTo(x + 21, y + 22, x, y + 30);
    g.close();
    g.fill();
    // 衣襟亮面
    g.fillColor = hex('#bb4a30', 248);
    g.moveTo(x, y + 27);
    g.lineTo(x - 10, y + 1);
    g.lineTo(x - 13, y - 17);
    g.quadraticCurveTo(x, y - 21, x + 13, y - 17);
    g.lineTo(x + 10, y + 1);
    g.close();
    g.fill();
    // 金色衣缘与腰带
    g.strokeColor = hex('#f0c26c', 235);
    g.lineWidth = 1.8;
    g.moveTo(x - 18, y - 18);
    g.quadraticCurveTo(x, y - 25, x + 18, y - 18);
    g.stroke();
    g.fillColor = hex('#e2ad52', 245);
    g.roundRect(x - 13, y - 5, 26, 4.5, 2);
    g.fill();
    g.fillColor = hex('#f7d68d', 240);
    g.circle(x, y - 3, 2.4);
    g.fill();
    // 双袖
    g.fillColor = hex('#8e2b1d', 252);
    g.ellipse(x - 18, y + 12, 7, 10);
    g.fill();
    g.ellipse(x + 18, y + 12, 7, 10);
    g.fill();
    // 手持符箓
    this.drawTalismanSlip(g, x - 25, y + 23, 6, 12, -0.38, '#fff0c8', COL.vermilion, COL.vermilion);
    g.fillColor = hex('#f7dfc2', 255);
    g.circle(x - 21, y + 15, 3.2);
    g.fill();
    g.circle(x + 21, y + 15, 3.2);
    g.fill();
    // 头顶金环
    g.strokeColor = hex('#f0c26c', 190);
    g.lineWidth = 1.4;
    g.arc(x, y + 54, 8.5, Math.PI * 1.12, Math.PI * 1.88, false);
    g.stroke();

    // 头部
    g.fillColor = hex('#f9e2c4', 255);
    g.circle(x, y + 40, 10);
    g.fill();
    // 墨发（上半个发盖 + 鬓发 + 发髻）
    g.fillColor = hex('#2a1b15', 255);
    g.moveTo(x - 10.8, y + 42);
    g.arc(x, y + 42, 10.8, Math.PI, 0, true);
    g.close();
    g.fill();
    g.circle(x - 8.6, y + 38.5, 3.2);
    g.circle(x + 8.6, y + 38.5, 3.2);
    g.fill();
    g.circle(x, y + 53.5, 5.2);
    g.fill();
    // 发簪与发带
    g.strokeColor = hex('#f0c26c', 240);
    g.lineWidth = 1.6;
    g.moveTo(x - 8, y + 54.5);
    g.lineTo(x + 8, y + 52.5);
    g.stroke();
    g.fillColor = hex(COL.vermilion, 235);
    g.circle(x + 8.5, y + 52.6, 1.7);
    g.fill();
    // 五官
    g.fillColor = hex('#2a1b15', 255);
    g.circle(x - 3.6, y + 39, 1.5);
    g.fill();
    g.circle(x + 3.6, y + 39, 1.5);
    g.fill();
    g.fillColor = hex('#e07a5f', 72);
    g.circle(x - 6.6, y + 36, 1.6);
    g.circle(x + 6.6, y + 36, 1.6);
    g.fill();
    // 蜕变异色印记
    if (evolved) {
      g.fillColor = hex(COL.gold, 220);
      g.circle(x, y + 46, 1.8);
      g.fill();
    }
    if (synth) {
      g.strokeColor = hex(COL.gold, 220);
      g.lineWidth = 1.4;
      g.circle(x, y + 20, 48);
      g.stroke();
    }
  }

  private drawEnemyFigure(
    g: Graphics,
    e: Battle['enemies'][number],
    vr: number,
  ): void {
    const frozen = e.frozenTimer > 0;
    const flash = e.hitFlash > 0;
    const base = frozen ? '#9cc3dc' : flash ? '#ffffff' : this.enemyColor(e);
    const x = e.x;
    const y = e.y;
    // 落地阴影
    g.fillColor = hex('#1c120c', e.boss ? 52 : 34);
    g.ellipse(x, y - vr - 5, vr * 0.88, Math.max(3, vr * 0.26));
    g.fill();

    if (e.boss) {
      const glow = e.kind === 'boss_yuanshi' ? '#7a4a7a' : e.kind === 'boss_mujie' ? '#b4853f' : '#c3452f';
      g.fillColor = hex(glow, 30);
      g.circle(x, y, vr + 13);
      g.fill();
      g.strokeColor = hex(e.kind === 'boss_yuanshi' ? '#8e5c95' : COL.gold, 120);
      g.lineWidth = 1.4;
      g.circle(x, y, vr + 14);
      g.stroke();
      if (e.kind === 'boss_mujie') {
        this.drawPolygon(g, x, y, vr, 8, Math.PI / 8);
      } else {
        g.circle(x, y, vr);
      }
      g.fillColor = hex(base, 248);
      g.fill();
      // 内层灵核
      g.fillColor = hex(e.kind === 'boss_yuanshi' ? '#4b2a50' : e.kind === 'boss_mujie' ? '#4f381a' : '#5e1d14', 235);
      g.circle(x, y, vr * 0.62);
      g.fill();
      g.strokeColor = hex(COL.gold, 235);
      g.lineWidth = 2.4;
      if (e.kind === 'boss_mujie') {
        this.drawPolygon(g, x, y, vr + 4, 8, Math.PI / 8);
      } else {
        g.circle(x, y, vr + 4);
      }
      g.stroke();
      // 头冠尖角
      g.fillColor = hex(COL.gold, 235);
      for (const s of [-1, 1]) {
        g.moveTo(x + s * vr * 0.52, y + vr * 0.62);
        g.lineTo(x + s * vr * 0.72, y + vr * 1.02);
        g.lineTo(x + s * vr * 0.24, y + vr * 0.76);
        g.close();
        g.fill();
      }
      // 凶目
      g.fillColor = hex(flash ? '#2a1b15' : '#fff0c8', 245);
      for (const s of [-1, 1]) {
        g.moveTo(x + s * vr * 0.14, y + vr * 0.1);
        g.lineTo(x + s * vr * 0.46, y + vr * 0.22);
        g.lineTo(x + s * vr * 0.42, y - vr * 0.04);
        g.lineTo(x + s * vr * 0.14, y - vr * 0.02);
        g.close();
        g.fill();
      }
      return;
    }

    if (e.elite) {
      const sides = e.kind === 'elite_buffer' ? 4 : e.kind === 'elite_corrupt' ? 5 : e.kind === 'elite_dasher' ? 3 : 6;
      g.fillColor = hex(base, 38);
      g.circle(x, y, vr + 8);
      g.fill();
      g.fillColor = hex(base, 248);
      this.drawPolygon(g, x, y, vr, sides, Math.PI / sides);
      g.fill();
      g.fillColor = hex('#fff2d2', 36);
      this.drawPolygon(g, x, y, vr * 0.68, sides, Math.PI / sides);
      g.fill();
      g.strokeColor = e.kind === 'elite_shield' && !e.exposed ? hex(COL.muted, 240) : hex(COL.gold, 245);
      g.lineWidth = 2.6;
      g.circle(x, y, vr + 4);
      g.stroke();
      g.strokeColor = hex(COL.ink, 120);
      g.lineWidth = 1.2;
      g.circle(x, y, vr + 10);
      g.stroke();
      if (e.kind === 'elite_shield') {
        g.fillColor = hex(COL.gold, 230);
        g.moveTo(x, y + vr * 0.42);
        g.lineTo(x - vr * 0.32, y + vr * 0.18);
        g.lineTo(x - vr * 0.24, y - vr * 0.22);
        g.lineTo(x, y - vr * 0.4);
        g.lineTo(x + vr * 0.24, y - vr * 0.22);
        g.lineTo(x + vr * 0.32, y + vr * 0.18);
        g.close();
        g.fill();
      } else if (e.kind === 'elite_buffer') {
        g.strokeColor = hex(COL.gold, 230);
        g.lineWidth = 2;
        g.circle(x, y, vr * 0.46);
        g.stroke();
      } else if (e.kind === 'elite_corrupt') {
        g.fillColor = hex('#c991d0', 220);
        g.circle(x, y, vr * 0.3);
        g.fill();
      } else {
        g.strokeColor = hex('#cfe1f4', 220);
        g.lineWidth = 1.6;
        g.moveTo(x - vr * 0.5, y - vr * 0.28);
        g.lineTo(x + vr * 0.5, y - vr * 0.28);
        g.stroke();
      }
      // 精英凶目
      g.fillColor = hex(flash ? '#2a1b15' : '#fff3d6', 245);
      g.circle(x - vr * 0.25, y + vr * 0.08, Math.max(2, vr * 0.12));
      g.circle(x + vr * 0.25, y + vr * 0.08, Math.max(2, vr * 0.12));
      g.fill();
      return;
    }

    if (e.isCore) {
      g.fillColor = hex(COL.gold, 45);
      g.circle(x, y, vr + 8);
      g.fill();
      g.fillColor = hex(flash ? '#fff6de' : '#e9a63a', 248);
      this.drawPolygon(g, x, y, vr, 4, Math.PI / 4);
      g.fill();
      g.strokeColor = hex(COL.goldDark, 245);
      g.lineWidth = 2.4;
      this.drawPolygon(g, x, y, vr + 5, 4, Math.PI / 4);
      g.stroke();
      g.fillColor = hex('#5c2a1a', 235);
      this.drawPolygon(g, x, y, vr * 0.42, 4, Math.PI / 4);
      g.fill();
      g.strokeColor = hex(COL.goldDark, 190);
      g.lineWidth = 1.4;
      g.circle(x, y, vr + 10);
      g.stroke();
      return;
    }

    if (e.kind === 'ranged') {
      // 符刺虫：蓝色符镖
      g.fillColor = hex(base, 244);
      g.moveTo(x, y + vr * 1.15);
      g.lineTo(x - vr * 0.86, y + vr * 0.05);
      g.lineTo(x, y - vr * 1.22);
      g.lineTo(x + vr * 0.86, y + vr * 0.05);
      g.close();
      g.fill();
      g.strokeColor = hex(COL.gold, 235);
      g.lineWidth = 1.8;
      g.moveTo(x, y + vr * 1.15);
      g.lineTo(x - vr * 0.86, y + vr * 0.05);
      g.lineTo(x, y - vr * 1.22);
      g.lineTo(x + vr * 0.86, y + vr * 0.05);
      g.close();
      g.stroke();
      g.fillColor = hex('#f8ead0', 230);
      g.moveTo(x, y + vr * 0.58);
      g.lineTo(x - vr * 0.34, y + vr * 0.02);
      g.lineTo(x, y - vr * 0.62);
      g.lineTo(x + vr * 0.34, y + vr * 0.02);
      g.close();
      g.fill();
      g.fillColor = hex(COL.vermilion, 220);
      g.circle(x, y + vr * 0.02, Math.max(1.8, vr * 0.14));
      g.fill();
      return;
    }

    if (e.kind === 'buffer') {
      // 催行符傀：青玉符匣
      const w = vr * 1.6;
      g.fillColor = hex(base, 248);
      g.roundRect(x - w / 2, y - w / 2, w, w, 4);
      g.fill();
      g.fillColor = hex('#f2dcae', 235);
      g.roundRect(x - w / 2 + 4, y - w / 2 + 4, w - 8, w - 8, 2);
      g.fill();
      g.fillColor = hex(base, 245);
      g.roundRect(x - w / 2 + 7, y - w / 2 + 7, w - 14, w - 14, 2);
      g.fill();
      g.strokeColor = hex(COL.gold, 240);
      g.lineWidth = 2;
      g.roundRect(x - w / 2, y - w / 2, w, w, 4);
      g.stroke();
      g.fillColor = hex('#f7e4b8', 240);
      g.circle(x, y, Math.max(2, vr * 0.2));
      g.fill();
      g.strokeColor = hex(COL.gold, 230);
      g.lineWidth = 1.6;
      g.moveTo(x - 3, y - w / 2);
      g.lineTo(x - 3, y - w / 2 - 6);
      g.moveTo(x + 3, y - w / 2);
      g.lineTo(x + 3, y - w / 2 - 6);
      g.stroke();
      return;
    }

    if (e.kind === 'splitter') {
      // 分幻符灵：双菱形幻影
      g.fillColor = hex('#a678ae', 150);
      this.drawPolygon(g, x + vr * 0.32, y - vr * 0.12, vr * 0.86, 4, Math.PI / 4);
      g.fill();
      g.fillColor = hex(base, 245);
      this.drawPolygon(g, x - vr * 0.08, y + vr * 0.08, vr, 4, Math.PI / 4);
      g.fill();
      g.strokeColor = hex('#d3a7d8', 220);
      g.lineWidth = 1.6;
      this.drawPolygon(g, x - vr * 0.08, y + vr * 0.08, vr + 3, 4, Math.PI / 4);
      g.stroke();
      g.fillColor = hex('#f7e8f5', 235);
      g.circle(x - vr * 0.28, y + vr * 0.08, Math.max(1.6, vr * 0.1));
      g.circle(x + vr * 0.12, y + vr * 0.08, Math.max(1.6, vr * 0.1));
      g.fill();
      return;
    }

    if (e.kind === 'corrupt_seed') {
      g.strokeColor = hex('#c991d0', 190);
      g.lineWidth = 1.6;
      g.circle(x, y, vr + 6);
      g.stroke();
      g.fillColor = hex(base, 242);
      this.drawPolygon(g, x, y, vr + 1, 4, Math.PI / 4);
      g.fill();
      g.fillColor = hex('#e4b6e8', 225);
      g.circle(x, y, Math.max(2, vr * 0.24));
      g.fill();
      return;
    }

    if (e.kind === 'boss_root') {
      g.fillColor = hex(base, 245);
      g.circle(x, y, vr);
      g.fill();
      g.strokeColor = hex(COL.ink, 170);
      g.lineWidth = 2;
      g.moveTo(x, y - vr);
      g.lineTo(x - 6, y - vr - 8);
      g.moveTo(x + 4, y - vr);
      g.lineTo(x + 10, y - vr - 7);
      g.stroke();
      g.fillColor = hex('#e9dd97', 235);
      g.circle(x - vr * 0.28, y + vr * 0.1, Math.max(1.6, vr * 0.12));
      g.circle(x + vr * 0.28, y + vr * 0.1, Math.max(1.6, vr * 0.12));
      g.fill();
      return;
    }

    if (e.kind === 'child') {
      g.fillColor = hex(base, 240);
      g.circle(x, y, vr);
      g.fill();
      g.strokeColor = hex('#d3a7d8', 210);
      g.lineWidth = 1.4;
      g.circle(x, y, vr + 3);
      g.stroke();
      return;
    }

    // 近战散符魇：纸符傀儡
    const w = vr * 1.35;
    const h = vr * 1.92;
    g.fillColor = hex(frozen ? '#d5e7f4' : flash ? '#ffffff' : '#f6ead1', 248);
    g.moveTo(x - w / 2, y + h / 2 - 3);
    g.lineTo(x - w / 2 + 3, y + h / 2);
    g.lineTo(x + w / 2 - 3, y + h / 2);
    g.lineTo(x + w / 2, y + h / 2 - 3);
    g.lineTo(x + w / 2, y - h / 2 + 4);
    g.lineTo(x, y - h / 2 - 3);
    g.lineTo(x - w / 2, y - h / 2 + 4);
    g.close();
    g.fill();
    g.strokeColor = hex(frozen ? '#5f8aab' : flash ? '#ffffff' : base, 240);
    g.lineWidth = 2;
    g.moveTo(x - w / 2, y + h / 2 - 3);
    g.lineTo(x - w / 2 + 3, y + h / 2);
    g.lineTo(x + w / 2 - 3, y + h / 2);
    g.lineTo(x + w / 2, y + h / 2 - 3);
    g.lineTo(x + w / 2, y - h / 2 + 4);
    g.lineTo(x, y - h / 2 - 3);
    g.lineTo(x - w / 2, y - h / 2 + 4);
    g.close();
    g.stroke();
    // 朱砂符纹
    g.strokeColor = hex(flash ? '#2a1b15' : COL.vermilion, 225);
    g.lineWidth = 1.5;
    g.moveTo(x, y + h * 0.22);
    g.lineTo(x, y - h * 0.15);
    g.moveTo(x - w * 0.24, y + h * 0.08);
    g.lineTo(x + w * 0.24, y + h * 0.08);
    g.moveTo(x - w * 0.18, y - h * 0.12);
    g.lineTo(x + w * 0.18, y - h * 0.12);
    g.stroke();
    g.fillColor = hex(flash ? '#2a1b15' : COL.vermilion, 230);
    g.circle(x, y + h * 0.28, Math.max(1.6, vr * 0.1));
    g.fill();
    // 墨气尖角
    g.fillColor = hex(flash ? '#2a1b15' : COL.ink, 215);
    g.moveTo(x - w * 0.32, y + h * 0.46);
    g.lineTo(x - w * 0.5, y + h * 0.66);
    g.lineTo(x - w * 0.1, y + h * 0.5);
    g.close();
    g.fill();
    g.moveTo(x + w * 0.32, y + h * 0.46);
    g.lineTo(x + w * 0.5, y + h * 0.66);
    g.lineTo(x + w * 0.1, y + h * 0.5);
    g.close();
    g.fill();
  }

  private enemyColor(e: { kind: string; elite: boolean; boss: boolean; isCore: boolean; summoned: boolean }): string {
    if (e.boss) return e.kind === 'boss_yuanshi' ? '#6b3f6e' : e.kind === 'boss_mujie' ? '#7a5a2f' : COL.vermilionDark;
    if (e.elite) {
      if (e.kind === 'elite_shield') return '#8f6520';
      if (e.kind === 'elite_buffer') return COL.jade;
      if (e.kind === 'elite_corrupt') return '#7a4a7a';
      return COL.blue;
    }
    if (e.isCore) return '#d9742a';
    if (e.kind === 'ranged') return COL.blue;
    if (e.kind === 'buffer') return COL.jade;
    if (e.kind === 'splitter') return '#7a4a7a';
    if (e.kind === 'boss_root') return '#5a8f5f';
    if (e.kind === 'corrupt_seed') return '#7a4a7a';
    return e.summoned ? COL.muted : COL.ink;
  }

  private drawPolygon(g: Graphics, x: number, y: number, r: number, sides: number, rotation: number): void {
    for (let i = 0; i < sides; i++) {
      const a = rotation + (i * Math.PI * 2) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.close();
  }

  private drawFx(): void {
    const b = this.battle;
    const g = this.fxG;
    if (!b || !g) return;
    g.clear();
    for (const f of b.fx) {
      const a = clamp(f.ttl / Math.max(0.01, f.maxTtl), 0, 1);
      if (f.type === 'floater' || f.type === 'banner') continue;
      if (f.type === 'line') {
        g.strokeColor = hex(f.color, Math.round(230 * a));
        g.lineWidth = 2;
        g.moveTo(f.x, f.y);
        g.lineTo(f.x2, f.y2);
        g.stroke();
      } else if (f.type === 'ring') {
        g.strokeColor = hex(f.color, Math.round(220 * a));
        g.lineWidth = 2.5;
        g.circle(f.x, f.y, f.r * (1 + (1 - a) * 0.25));
        g.stroke();
      } else if (f.type === 'hit') {
        g.strokeColor = hex(f.color, Math.round(220 * a));
        g.lineWidth = 2;
        g.circle(f.x, f.y, f.r + (1 - a) * 8);
        g.stroke();
      } else if (f.type === 'poof') {
        g.strokeColor = hex(f.color, Math.round(220 * a));
        g.lineWidth = 2;
        g.circle(f.x, f.y, f.r * (1.3 - a * 0.5));
        g.stroke();
        for (let i = 0; i < 5; i++) {
          const ang = (i * Math.PI * 2) / 5;
          const r1 = f.r * 0.5;
          const r2 = f.r * (1.2 + (1 - a) * 0.4);
          g.moveTo(f.x + Math.cos(ang) * r1, f.y + Math.sin(ang) * r1);
          g.lineTo(f.x + Math.cos(ang) * r2, f.y + Math.sin(ang) * r2);
        }
        g.stroke();
      } else if (f.type === 'dingfu') {
        g.strokeColor = hex(f.color, Math.round(240 * a));
        g.lineWidth = 3;
        g.circle(f.x, f.y, f.r + (1 - a) * 16);
        g.stroke();
      } else if (f.type === 'ult') {
        g.fillColor = hex(f.color, Math.round(64 * a));
        g.circle(f.x, f.y, f.r);
        g.fill();
        g.strokeColor = hex(f.color, Math.round(235 * a));
        g.lineWidth = 4;
        g.circle(f.x, f.y, f.r * (1 + (1 - a) * 0.12));
        g.stroke();
        g.strokeColor = hex('#fff2cf', Math.round(180 * a));
        g.lineWidth = 2;
        g.circle(f.x, f.y, f.r * 0.6);
        g.stroke();
      }
    }
  }

  private syncFxLabels(): void {
    const b = this.battle;
    if (!b) return;
    const floaters = b.fx.filter((f) => f.type === 'floater');
    for (let i = 0; i < this.floaterPool.length; i++) {
      const label = this.floaterPool[i];
      const f = floaters[i];
      if (!f) {
        label.string = '';
        continue;
      }
      const a = clamp(f.ttl / Math.max(0.01, f.maxTtl), 0, 1);
      label.string = f.text;
      label.color = hex(f.color, Math.round(255 * a));
      label.node.setPosition(shift(clamp(f.x, 24, DESIGN_W - 24), f.y));
    }
    const banners = b.fx.filter((f) => f.type === 'banner');
    const banner = banners[banners.length - 1];
    if (banner && this.bannerTitle && this.bannerSub) {
      const a = clamp(banner.ttl / Math.max(0.01, banner.maxTtl), 0, 1);
      const fadeIn = clamp((1 - a) / 0.12, 0, 1);
      const alpha = Math.round(255 * Math.min(1, a * 2.5) * Math.min(1, 0.25 + fadeIn));
      this.bannerTitle.string = banner.text;
      this.bannerTitle.color = hex(banner.color, alpha);
      this.bannerTitle.node.setPosition(shift(clamp(banner.x, 190, DESIGN_W - 190), clamp(banner.y + 18, 80, DESIGN_H - 60)));
      this.bannerSub.string = banner.sub;
      this.bannerSub.color = hex(COL.goldDark, alpha);
      this.bannerSub.node.setPosition(shift(clamp(banner.x, 190, DESIGN_W - 190), clamp(banner.y - 12, 60, DESIGN_H - 80)));
    } else if (this.bannerTitle && this.bannerSub) {
      this.bannerTitle.string = '';
      this.bannerSub.string = '';
    }
  }
}

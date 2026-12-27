import {
  _decorator,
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
  ink: '#352a24',
  inkSoft: '#4a3b31',
  muted: '#8a7a68',
  pale: '#e6d8bf',
  vermilion: '#a63b2a',
  vermilionDark: '#7a2a1f',
  jade: '#2f7d6a',
  gold: '#c9913a',
  goldDark: '#8f6520',
  blue: '#3f6f9c',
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
    view.on('canvas-resize', this.layout, this);
    (globalThis as unknown as { __fufu?: FufuGame }).__fufu = this;
    this.loadArt();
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

    const fxParent = this.fxLabelLayer as Node;
    for (let i = 0; i < 22; i++) {
      const node = new Node('Floater');
      node.layer = this.node.layer;
      fxParent.addChild(node);
      node.addComponent(UITransform).setContentSize(120, 18);
      const label = node.addComponent(Label);
      label.useSystemFont = true;
      label.fontFamily = 'sans-serif';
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
    label.fontSize = size;
    label.lineHeight = Math.round(size * 1.3);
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
    opts?: { skin?: 'primary' | 'secondary' | 'ghost' | 'gold'; fontSize?: number; disabled?: boolean; icon?: string },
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
            : '#e8dcc6';
    const border = disabled
      ? '#b7ab99'
      : skin === 'primary'
        ? COL.vermilionDark
        : skin === 'secondary'
          ? COL.goldDark
          : skin === 'gold'
            ? COL.goldDark
            : COL.muted;
    const textColor = disabled ? '#7d7264' : skin === 'primary' ? '#fff6e6' : '#2b1a0c';
    const node = this.makePanelAt(parent, gx, gy, w, h, fill, border, 12, 255);
    const iconNode = opts?.icon && !disabled ? this.addIcon(node, opts.icon, -w / 2 + Math.min(25, h * 0.46), 0, Math.min(30, h - 14)) : null;
    if (iconNode) {
      this.addLabel(node, text, opts?.fontSize ?? 15, textColor, 15, 0, Math.max(40, w - 56), h - 4);
    } else {
      this.addLabel(node, text, opts?.fontSize ?? 15, textColor, 0, 0, w - 10, h - 4);
    }
    if (!disabled) {
      const button = node.addComponent(Button);
      button.transition = Button.Transition.SCALE;
      button.zoomScale = 0.96;
      node.on(Button.EventType.CLICK, onClick, this);
    }
    return node;
  }

  private makeTouchArea(node: Node, onClick: () => void): void {
    node.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
      e.propagationStopped = true;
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
      this.addLabel(node, suitShort(id), 9.5, COL.inkSoft, -82, -7, 156, 44, { align: 'left', wrap: true });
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
    this.topLabel = this.addLabelAt(layer, '', 12.5, COL.ink, 172, 697, 300, 18);
    this.bossLabel = this.addLabelAt(layer, '', 10.5, COL.vermilionDark, 200, 621, 280, 14);
    this.makeButtonAt(layer, 362, 697, 58, 24, '暂停', () => this.openPause(), { skin: 'ghost', fontSize: 11.5 });
    this.hpLabel = this.addLabelAt(layer, '', 9.5, '#fff6e6', 200, 688, 300, 12);
    this.expLabel = this.addLabelAt(layer, '', 9.5, COL.goldDark, 18, 655, 190, 14, { align: 'left' });
    this.energyLabel = this.addLabelAt(layer, '', 9.5, COL.vermilionDark, 382, 655, 190, 14, { align: 'right' });
    this.buildLabel = this.addLabelAt(layer, '', 10.5, COL.inkSoft, 200, 639, 372, 16);
    this.makeButtonAt(layer, 78, 66, 96, 34, '自动:开', () => {
      const b = this.battle;
      if (!b) return;
      const on = b.toggleAutoUlt();
      if (this.autoLabel) this.autoLabel.string = `自动:${on ? '开' : '关'}`;
    }, { skin: 'secondary', fontSize: 12.5 });
    const autoNode = layer.children[layer.children.length - 1];
    const autoLblNode = autoNode?.children.find((c) => c.getComponent(Label));
    this.autoLabel = autoLblNode ? autoLblNode.getComponent(Label) : null;

    const ultNode = new Node('UltButton');
    ultNode.layer = this.node.layer;
    layer.addChild(ultNode);
    ultNode.addComponent(UITransform).setContentSize(104, 104);
    ultNode.setPosition(shift(336, 68));
    this.ultG = ultNode.addComponent(Graphics);
    this.ultLabel = this.addLabel(ultNode, '万符', 15, '#fff6e6', 0, 4, 90, 20);
    this.addLabel(ultNode, '迸发', 10.5, '#fff6e6', 0, -10, 90, 14);
    ultNode.on(Node.EventType.TOUCH_START, this.onUltStart, this);
    ultNode.on(Node.EventType.TOUCH_MOVE, this.onUltMove, this);
    ultNode.on(Node.EventType.TOUCH_END, this.onUltEnd, this);
    ultNode.on(Node.EventType.TOUCH_CANCEL, this.onUltCancel, this);

    this.hintLabel = this.addLabelAt(layer, '轻点敌人集火+10%（预警目标定符+15%）· 大招可切手动瞄点', 9.5, COL.muted, 200, 20, 372, 14);
  }

  private onBattleEnd(): void {
    const b = this.battle;
    if (!b || !b.result) return;
    const res = b.result;
    const now = Date.now();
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
    this.addLabelAt(layer, title, 21, '#f7efe0', 200, 684, 350, 28);
    this.addLabelAt(layer, '选卡期间战斗暂停 · 保障卡刷新后保留', 10.5, '#d9cbb4', 200, 662, 340, 14);
    const views = b.offerViews();
    const four = views.length >= 4;
    const cardH = four ? 104 : 132;
    const step = four ? 112 : 146;
    const startY = four ? 592 : 570;
    views.forEach((v: OfferCardView, i: number) => {
      const cy = startY - i * step;
      const card = this.makePanelAt(layer, 200, cy, 360, cardH, COL.paperLight, KIND_COLOR[v.kind] || COL.goldDark, 13, 252);
      const stripeNode = new Node('Stripe');
      stripeNode.layer = card.layer;
      card.addChild(stripeNode);
      stripeNode.addComponent(UITransform).setContentSize(6, cardH - 22);
      stripeNode.setPosition(-171, 0, 0);
      const bar = stripeNode.addComponent(Graphics);
      bar.fillColor = hex(KIND_COLOR[v.kind] || COL.goldDark, 255);
      bar.roundRect(-3, -(cardH - 22) / 2, 6, cardH - 22, 3);
      bar.fill();
      const top = cardH / 2;
      this.addLabel(card, v.title, four ? 14.5 : 16.5, COL.ink, -166, top - 24, 236, 20, { align: 'left' });
      this.addLabel(card, v.subtitle, four ? 9.5 : 10.5, COL.muted, -166, top - 43, 250, 14, { align: 'left' });
      this.addLabel(card, v.desc, four ? 10 : 11.5, COL.inkSoft, -166, -12, 318, four ? 44 : 58, { align: 'left', wrap: true });
      if (v.badge) {
        const badge = this.makePanel(card, 140, top - 22, 44, 18, COL.gold, COL.goldDark, 6, 255);
        this.addLabel(badge, v.badge, 10, '#2b1a0c', 0, 0, 40, 14);
      }
      this.makeTouchArea(card, () => this.onPickCard(i));
    });
    const canRefresh = b.refreshLeft > 0;
    this.makeButtonAt(layer, 200, four ? 150 : 142, 170, 36, canRefresh ? `刷新候选（剩 ${b.refreshLeft}）` : '刷新已用完', () => {
      const bb = this.battle;
      if (bb && bb.refreshOffer()) this.buildPickOverlay();
    }, { skin: canRefresh ? 'secondary' : 'ghost', fontSize: 13, disabled: !canRefresh });
    this.addLabelAt(layer, `已选卡 ${b.picksTaken} 次 · 每局免费刷新 1 次`, 10, '#d9cbb4', 200, four ? 114 : 104, 320, 14);
  }

  private onPickCard(index: number): void {
    const b = this.battle;
    if (!b || b.state !== 'pick') return;
    b.chooseCard(index);
    if (b.state === 'pick' && b.activePick) {
      this.buildPickOverlay();
    } else {
      this.clearOverlay();
      this.pickShown = false;
    }
  }

  private openToast(title: string, lines: string[], onClose?: () => void): void {
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlayKind = 'toast';
    this.addDim(layer);
    const lineCount = Math.max(1, lines.length);
    const panelH = Math.min(470, 130 + lineCount * 22);
    const cy = 360;
    const panel = this.makePanelAt(layer, 200, cy, 336, panelH, COL.paperLight, COL.goldDark, 16, 252);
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
    const b = this.battle;
    if (this.screen !== 'battle' || !b) return;
    if (!this.paused && this.overlayKind === 'none') b.update(dt);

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
        this.topLabel.string = `第 ${b.level} 关 ${LEVELS[b.level - 1].name} · 第 ${b.wave}/${b.waveCount} 波 · 敌 ${alive}`;
      } else if (b.mode === 'daily') {
        this.topLabel.string = `每日符潮 · 第 ${b.wave}/${b.waveCount} 波 · 敌 ${alive}`;
      } else {
        this.topLabel.string = `${MODE_LABELS[b.mode]} · 第 ${b.wave}/${b.waveCount} 波 · 敌 ${alive}`;
      }
    }
    const boss = b.enemies.find((e) => e.boss && e.hp > 0);
    if (this.bossLabel) this.bossLabel.string = boss ? `${boss.name}${boss.phase2 ? ' · 二阶段' : ''}` : '';
    const hpPct = clamp(b.hp / b.maxHp, 0, 1);
    if (this.hpLabel) this.hpLabel.string = `符界 ${Math.ceil(b.hp)} / ${b.maxHp}${b.shield > 0 ? ` +盾 ${Math.round(b.shield)}` : ''}`;
    const next = b.nextThreshold();
    if (this.expLabel) this.expLabel.string = next === null ? `符珠 ${b.orbs}（已满）` : `符珠 ${b.orbs} / 下一升级 ${next}`;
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
    if (this.autoLabel) this.autoLabel.string = `自动:${b.autoUlt ? '开' : '关'}`;

    const hg = this.hudG;
    if (hg) {
      hg.clear();
      const exW = this.extraW();
      const exH = this.extraH();
      hg.fillColor = hex(COL.paperLight, 225);
      hg.rect(-exW, 646, this.coverW, 66 + exH);
      hg.fill();
      hg.fillColor = hex(COL.paperLight, 200);
      hg.rect(-exW, -exH, this.coverW, 110 + exH);
      hg.fill();
      hg.fillColor = hex(COL.ink, 210);
      hg.roundRect(18, 684, 364, 9, 4);
      hg.fill();
      hg.fillColor = hex(COL.vermilion, 235);
      hg.roundRect(18, 684, Math.max(2, 364 * hpPct), 9, 4);
      hg.fill();
      if (b.shield > 0) {
        hg.strokeColor = hex(COL.blue, 220);
        hg.lineWidth = 1.5;
        hg.roundRect(18, 684, 364, 9, 4);
        hg.stroke();
      }
      const prevThreshold = b.thresholds[Math.max(0, b.orbThresholdIdx - 1)] || 0;
      const expRatio = next === null ? 1 : clamp((b.orbs - prevThreshold) / Math.max(1, next - prevThreshold), 0, 1);
      hg.fillColor = hex(COL.ink, 150);
      hg.roundRect(18, 668, 180, 6, 3);
      hg.fill();
      hg.fillColor = hex(COL.gold, 240);
      hg.roundRect(18, 668, Math.max(2, 180 * expRatio), 6, 3);
      hg.fill();
      hg.fillColor = hex(COL.ink, 150);
      hg.roundRect(202, 668, 180, 6, 3);
      hg.fill();
      hg.fillColor = hex(COL.vermilion, 240);
      hg.roundRect(202, 668, Math.max(2, 180 * clamp(b.energy / ULT_COST, 0, 1)), 6, 3);
      hg.fill();
    }
    const ug = this.ultG;
    if (ug) {
      ug.clear();
      const full = b.energy >= ULT_COST;
      const manual = !b.autoUlt;
      ug.fillColor = hex(full && manual ? COL.vermilion : full ? COL.goldDark : '#d9ccb6', 245);
      ug.circle(0, 0, 40);
      ug.fill();
      ug.strokeColor = hex(full ? COL.gold : COL.muted, 240);
      ug.lineWidth = 3;
      ug.circle(0, 0, 40);
      ug.stroke();
      ug.strokeColor = hex(COL.vermilion, 255);
      ug.lineWidth = 4;
      ug.arc(0, 0, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(b.energy / ULT_COST, 0, 1), false);
      ug.stroke();
      if (this.ultLabel) this.ultLabel.color = hex(full && manual ? '#fff6e6' : '#fffaf0', 255);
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
    // 封界线
    g.strokeColor = hex(COL.vermilion, 210);
    g.lineWidth = 3;
    g.moveTo(FIELD.left, FIELD.boundaryY);
    g.lineTo(FIELD.right, FIELD.boundaryY);
    g.stroke();
    g.strokeColor = hex(COL.vermilion, 90);
    g.lineWidth = 1;
    for (let x = 30; x <= 370; x += 34) {
      g.moveTo(x, FIELD.boundaryY);
      g.lineTo(x, FIELD.boundaryY - 10);
    }
    g.stroke();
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

    // 敌人
    for (const e of b.enemies) {
      if (e.hp <= 0) continue;
      const col = this.enemyColor(e);
      g.fillColor = hex(e.frozenTimer > 0 ? '#9cc3dc' : e.hitFlash > 0 ? '#ffffff' : col, e.frozenTimer > 0 ? 205 : 236);
      if (e.boss) {
        if (e.kind === 'boss_mujie') this.drawPolygon(g, e.x, e.y, e.r, 8, Math.PI / 8);
        else g.circle(e.x, e.y, e.r);
        g.fill();
        g.strokeColor = hex(COL.gold, 230);
        g.lineWidth = 3;
        if (e.kind === 'boss_mujie') {
          this.drawPolygon(g, e.x, e.y, e.r + 6, 8, Math.PI / 8);
          g.stroke();
        } else {
          g.circle(e.x, e.y, e.r + 6);
          g.stroke();
        }
        g.strokeColor = hex(e.kind === 'boss_yuanshi' ? '#7a4a7a' : COL.vermilion, 120);
        g.lineWidth = 1.5;
        g.circle(e.x, e.y, e.r + 14);
        g.stroke();
      } else if (e.elite) {
        const sides = e.kind === 'elite_buffer' ? 4 : e.kind === 'elite_corrupt' ? 5 : e.kind === 'elite_dasher' ? 3 : 6;
        this.drawPolygon(g, e.x, e.y, e.r, sides, Math.PI / sides);
        g.fill();
        g.strokeColor = e.kind === 'elite_shield' && !e.exposed ? hex(COL.muted, 230) : hex(COL.gold, 240);
        g.lineWidth = e.kind === 'elite_shield' && !e.exposed ? 2 : 3;
        g.circle(e.x, e.y, e.r + 6);
        g.stroke();
      } else if (e.kind === 'ranged') {
        g.moveTo(e.x, e.y + e.r + 3);
        g.lineTo(e.x - e.r, e.y - e.r);
        g.lineTo(e.x + e.r, e.y - e.r);
        g.close();
        g.fill();
      } else if (e.kind === 'buffer') {
        g.roundRect(e.x - e.r, e.y - e.r, e.r * 2, e.r * 2, 3);
        g.fill();
      } else if (e.isCore) {
        g.fillColor = hex(e.hitFlash > 0 ? '#fff2cf' : COL.gold, 245);
        this.drawPolygon(g, e.x, e.y, e.r, 4, Math.PI / 4);
        g.fill();
        g.strokeColor = hex(COL.goldDark, 245);
        g.lineWidth = 2.5;
        this.drawPolygon(g, e.x, e.y, e.r + 5, 4, Math.PI / 4);
        g.stroke();
      } else if (e.kind === 'boss_root') {
        g.fillColor = hex('#5a8f5f', 240);
        g.circle(e.x, e.y, e.r);
        g.fill();
        g.strokeColor = hex(COL.ink, 160);
        g.lineWidth = 2;
        g.moveTo(e.x, e.y - e.r);
        g.lineTo(e.x - 6, e.y - e.r - 8);
        g.moveTo(e.x + 4, e.y - e.r);
        g.lineTo(e.x + 10, e.y - e.r - 7);
        g.stroke();
      } else if (e.kind === 'corrupt_seed') {
        g.fillColor = hex('#7a4a7a', 240);
        this.drawPolygon(g, e.x, e.y, e.r + 2, 4, Math.PI / 4);
        g.fill();
        g.strokeColor = hex('#c991d0', 200);
        g.lineWidth = 1.6;
        g.circle(e.x, e.y, e.r + 6);
        g.stroke();
      } else {
        g.circle(e.x, e.y, e.r);
        g.fill();
      }
      // 血条
      if (e.hp < e.maxHp || e.boss || e.elite || e.isCore || e.kind === 'boss_root') {
        const w = Math.max(22, e.r * 2);
        const bx = e.x - w / 2;
        const by = e.y + e.r + (e.elite || e.boss ? 12 : 8);
        g.fillColor = hex(COL.ink, 150);
        g.rect(bx, by, w, 3.5);
        g.fill();
        g.fillColor = hex(e.boss ? COL.vermilionDark : COL.vermilion, 235);
        g.rect(bx, by, w * clamp(e.hp / e.maxHp, 0, 1), 3.5);
        g.fill();
      }
      // 状态标记：寒息/冻结/燃烧/易伤/星标
      if (e.chill > 0 && e.frozenTimer <= 0) {
        g.fillColor = hex('#6fa3c7', 240);
        for (let i = 0; i < e.chill; i++) {
          g.circle(e.x - 5 + i * 6, e.y + e.r + 20, 2.2);
          g.fill();
        }
      }
      if (e.burnTimer > 0) {
        g.fillColor = hex('#d9742a', 230);
        g.circle(e.x + e.r + 5, e.y + e.r + 4, 3);
        g.fill();
      }
      if (e.starMark > 0) {
        g.strokeColor = hex(COL.gold, 255);
        g.lineWidth = 2;
        g.moveTo(e.x - 6, e.y - e.r - 12);
        g.lineTo(e.x + 6, e.y - e.r - 12);
        g.moveTo(e.x, e.y - e.r - 18);
        g.lineTo(e.x, e.y - e.r - 6);
        g.stroke();
      }
      if (e.empowerTimer > 0) {
        g.strokeColor = hex('#d9742a', 170);
        g.lineWidth = 1.5;
        g.circle(e.x, e.y, e.r + 3);
        g.stroke();
      }
      // 蓄力预警
      if (e.state === 'windup') {
        const total = Math.max(0.01, e.windupTotal);
        const progress = clamp(1 - e.windupTimer / total, 0, 1);
        g.strokeColor = hex(COL.vermilion, 240);
        g.lineWidth = 2.5;
        g.circle(e.x, e.y, e.r + 9);
        g.stroke();
        g.strokeColor = hex(COL.vermilion, 150);
        g.lineWidth = 1.5;
        g.circle(e.x, e.y, e.r + 9 + (1 - progress) * 10);
        g.stroke();
        g.strokeColor = hex(COL.vermilion, 250);
        g.lineWidth = 3;
        g.moveTo(e.x, e.y + e.r + 30);
        g.lineTo(e.x, e.y + e.r + 20);
        g.stroke();
        g.fillColor = hex(COL.vermilion, 250);
        g.circle(e.x, e.y + e.r + 15, 1.8);
        g.fill();
      }
      if (e.vulnTimer > 0 || b.focusId === e.id) {
        g.strokeColor = hex(COL.gold, 230);
        g.lineWidth = 1.6;
        g.circle(e.x, e.y, e.r + 4);
        g.stroke();
      }
      if (e.stunTimer > 0) {
        g.strokeColor = hex(COL.gold, 255);
        g.lineWidth = 2;
        g.moveTo(e.x - 5, e.y + e.r + 16);
        g.lineTo(e.x + 5, e.y + e.r + 16);
        g.moveTo(e.x, e.y + e.r + 11);
        g.lineTo(e.x, e.y + e.r + 21);
        g.stroke();
      }
      if (b.focusId === e.id) {
        const rr = e.r + 13;
        g.strokeColor = hex(COL.goldDark, 255);
        g.lineWidth = 2;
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
    const px = FIELD.playerX;
    const py = FIELD.playerY;
    g.strokeColor = hex(COL.gold, 170);
    g.lineWidth = 2;
    g.circle(px, py - 20, 36);
    g.stroke();
    g.strokeColor = hex(COL.vermilion, 110);
    g.lineWidth = 1;
    g.circle(px, py - 20, 26);
    g.stroke();
    g.fillColor = hex(COL.vermilion, 240);
    g.moveTo(px, py + 30);
    g.lineTo(px - 24, py - 22);
    g.lineTo(px + 24, py - 22);
    g.close();
    g.fill();
    g.fillColor = hex('#f6e3c8', 255);
    g.circle(px, py + 38, 15);
    g.fill();
    g.fillColor = hex(COL.ink, 245);
    g.circle(px, py + 51, 7);
    g.fill();
    g.fillColor = hex(COL.gold, 240);
    g.roundRect(px + 20, py + 6, 10, 18, 2);
    g.fill();

    // Boss 血条
    const boss = b.enemies.find((e) => e.boss && e.hp > 0);
    if (boss) {
      g.fillColor = hex(COL.ink, 170);
      g.roundRect(60, 606, 280, 8, 4);
      g.fill();
      g.fillColor = hex(COL.vermilionDark, 240);
      g.roundRect(60, 606, Math.max(2, 280 * clamp(boss.hp / boss.maxHp, 0, 1)), 8, 4);
      g.fill();
      g.strokeColor = hex(COL.gold, 255);
      g.lineWidth = 1.5;
      g.moveTo(200, 606);
      g.lineTo(200, 614);
      g.stroke();
    }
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

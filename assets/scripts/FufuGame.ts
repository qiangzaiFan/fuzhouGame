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
  sys,
  UITransform,
  Vec3,
  view,
} from 'cc';
import {
  Battle,
  BODY_DEFS,
  DESIGN_H,
  DESIGN_W,
  FIELD,
  LEVELS,
  LEVEL_COUNT,
  MAX_LAYER,
  OfferCardView,
  ORB_THRESHOLDS_6W,
  PROGRESS_KEY,
  ProgressData,
  SYNTH_FORMS,
  ULT_COST,
  ULT_RADIUS,
  clearedMaxLevel,
  emptyProgress,
  isLevelUnlocked,
  normalizeProgress,
  recordResult,
} from './GameCore';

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

interface LabelOpts {
  align?: 'left' | 'center' | 'right';
  wrap?: boolean;
  bold?: boolean;
}

@ccclass('FufuGame')
export class FufuGame extends Component {
  private mode: 'home' | 'levels' | 'mains' | 'battle' = 'home';
  private progress: ProgressData = emptyProgress();
  private battle: Battle | null = null;
  private battleLevel = 1;
  private battleMain = 'shoot_01';

  private bgG: Graphics | null = null;
  private gameG: Graphics | null = null;
  private fxG: Graphics | null = null;
  private hudG: Graphics | null = null;
  private menuLayer: Node | null = null;
  private hudLayer: Node | null = null;
  private overlayLayer: Node | null = null;
  private fxLabelLayer: Node | null = null;

  private floaterPool: Label[] = [];
  private bannerTitle: Label | null = null;
  private bannerSub: Label | null = null;

  private topLabel: Label | null = null;
  private hpLabel: Label | null = null;
  private expLabel: Label | null = null;
  private energyLabel: Label | null = null;
  private buildLabel: Label | null = null;
  private hintLabel: Label | null = null;
  private autoLabel: Label | null = null;
  private ultLabel: Label | null = null;
  private ultG: Graphics | null = null;

  private paused = false;
  private overlaying: 'none' | 'pick' | 'pause' | 'result' = 'none';
  private pickShown = false;
  private resultShown = false;

  private ultAiming = false;
  private ultAimMoved = false;
  private ultAimCancel = false;
  private ultAimX = 0;
  private ultAimY = 0;
  private ultStartX = 0;
  private ultStartY = 0;

  onLoad(): void {
    view.setDesignResolutionSize(DESIGN_W, DESIGN_H, ResolutionPolicy.FIXED_WIDTH);
    this.progress = this.loadProgress();
    this.buildLayers();
    this.node.on(Node.EventType.TOUCH_END, this.onCanvasTouch, this);
    (globalThis as unknown as { __fufu?: FufuGame }).__fufu = this;
    this.showHome();
  }

  onDestroy(): void {
    this.node.off(Node.EventType.TOUCH_END, this.onCanvasTouch, this);
    const holder = globalThis as unknown as { __fufu?: FufuGame };
    if (holder.__fufu === this) delete holder.__fufu;
  }

  // ============================== 基础节点构建 ==============================

  private buildLayers(): void {
    this.bgG = this.addFullGraphics(this.node, 'BgGraphics');
    this.gameG = this.addFullGraphics(this.node, 'GameGraphics');
    this.fxG = this.addFullGraphics(this.node, 'FxGraphics');
    this.hudG = this.addFullGraphics(this.node, 'HudGraphics');
    this.menuLayer = this.addLayer(this.node, 'MenuLayer');
    this.hudLayer = this.addLayer(this.node, 'HudLayer');
    this.fxLabelLayer = this.addLayer(this.node, 'FxLabelLayer');
    this.overlayLayer = this.addLayer(this.node, 'OverlayLayer');

    const fxParent = this.fxLabelLayer as Node;
    for (let i = 0; i < 18; i++) {
      const node = new Node('Floater');
      node.layer = this.node.layer;
      fxParent.addChild(node);
      node.addComponent(UITransform).setContentSize(90, 18);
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
    bt.useSystemFont = true;
    this.bannerTitle = bt;
    const bs = this.addLabelAt(fxParent, '', 15, COL.goldDark, 200, 398, 380, 24);
    this.bannerSub = bs;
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
    // 左/右对齐时，localX 表示文本左/右边缘，便于卡片内排版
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
      align === 'left'
        ? Label.HorizontalAlign.LEFT
        : align === 'right'
          ? Label.HorizontalAlign.RIGHT
          : Label.HorizontalAlign.CENTER;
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

  private makeButtonAt(
    parent: Node,
    gx: number,
    gy: number,
    w: number,
    h: number,
    text: string,
    onClick: () => void,
    opts?: { skin?: 'primary' | 'secondary' | 'ghost'; fontSize?: number; disabled?: boolean },
  ): Node {
    const skin = opts?.skin ?? 'primary';
    const disabled = !!opts?.disabled;
    const fill = disabled ? '#cfc4b2' : skin === 'primary' ? COL.vermilion : skin === 'secondary' ? COL.paperLight : '#e8dcc6';
    const border = disabled ? '#b7ab99' : skin === 'primary' ? COL.vermilionDark : skin === 'secondary' ? COL.goldDark : COL.muted;
    const textColor = disabled ? '#7d7264' : skin === 'primary' ? '#fff6e6' : COL.ink;
    const node = this.makePanelAt(parent, gx, gy, w, h, fill, border, 12, 255);
    this.addLabel(node, text, opts?.fontSize ?? 15, textColor, 0, 0, w - 10, h - 4);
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
    this.overlaying = 'none';
  }

  private clearHud(): void {
    this.clearChildren(this.hudLayer);
    if (this.hudG) {
      this.hudG.clear();
    }
    this.topLabel = null;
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

  // ============================== 存档 ==============================

  private loadProgress(): ProgressData {
    try {
      const raw = sys.localStorage.getItem(PROGRESS_KEY);
      return normalizeProgress(raw ? JSON.parse(raw) : null);
    } catch {
      return emptyProgress();
    }
  }

  private saveProgress(): void {
    try {
      sys.localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
    } catch {
      // 存档失败时保留当前会话进度
    }
  }

  // ============================== 菜单界面 ==============================

  private showHome(): void {
    this.leaveBattle();
    this.mode = 'home';
    this.clearChildren(this.menuLayer);
    this.clearHud();
    this.clearOverlay();
    this.drawBackdrop();
    const layer = this.menuLayer as Node;
    // 符印主视觉
    const g = this.bgG as Graphics;
    g.strokeColor = hex(COL.gold, 140);
    g.lineWidth = 2;
    g.circle(DESIGN_W / 2, 520, 74);
    g.stroke();
    g.strokeColor = hex(COL.vermilion, 120);
    g.circle(DESIGN_W / 2, 520, 60);
    g.stroke();
    this.addLabelAt(layer, '符', 64, COL.vermilionDark, 200, 520, 120, 80);
    this.addLabelAt(layer, '符符大作战', 42, COL.ink, 200, 388, 340, 58);
    this.addLabelAt(layer, '国风符箓守阵 · 轻肉鸽微信小游戏', 15, COL.muted, 200, 342, 340, 24);
    this.addLabelAt(layer, '2–3 分钟一局 · 自动施符 · 核心蜕变 → 符法合成', 12.5, COL.inkSoft, 200, 300, 350, 20);
    this.makeButtonAt(layer, 200, 220, 220, 52, '开始游戏', () => this.showLevels(), { fontSize: 19 });
    this.makeButtonAt(layer, 200, 158, 150, 36, '重置存档', () => {
      this.progress = emptyProgress();
      this.saveProgress();
      this.showHome();
    }, { skin: 'ghost', fontSize: 12 });
    this.addLabelAt(layer, 'M1 原型 · 纯 IAA · 无充值入口', 11, COL.muted, 200, 44, 320, 18);
  }

  private showLevels(): void {
    this.leaveBattle();
    this.mode = 'levels';
    this.clearChildren(this.menuLayer);
    this.clearHud();
    this.clearOverlay();
    this.drawBackdrop();
    const layer = this.menuLayer as Node;
    this.addLabelAt(layer, '选择关卡', 28, COL.ink, 200, 672, 260, 36);
    this.addLabelAt(layer, `已通关 ${clearedMaxLevel(this.progress)} / ${LEVEL_COUNT} 关（M1 原型 5 关）`, 12, COL.muted, 200, 640, 340, 18);
    for (let i = 0; i < LEVEL_COUNT; i++) {
      const def = LEVELS[i];
      const lv = def.id;
      const unlocked = isLevelUnlocked(this.progress, lv);
      const rec = this.progress.records[String(lv)];
      const y = 566 - i * 96;
      const node = this.makePanelAt(layer, 200, y, 360, 82, unlocked ? COL.paperLight : '#e2d8c6', unlocked ? COL.goldDark : '#c0b5a2', 14, 250);
      this.addLabel(node, `第 ${lv} 关 · ${def.name}`, 17, unlocked ? COL.ink : COL.muted, -166, 20, 230, 24, { align: 'left' });
      this.addLabel(node, def.tagline, 11.5, COL.muted, -166, -2, 240, 16, { align: 'left' });
      const rightText = !unlocked ? '未解锁' : rec ? `最佳 ${fmtTime(rec.bestTime)}` : '未通关';
      this.addLabel(node, rightText, 12.5, !unlocked ? COL.muted : rec ? COL.jade : COL.vermilion, 118, 20, 110, 18);
      this.addLabel(node, unlocked ? '点击选择主修 →' : '通关上一关解锁', 10.5, COL.muted, 118, -2, 120, 16);
      if (unlocked) this.makeTouchArea(node, () => this.showMainSelect(lv));
    }
    this.makeButtonAt(layer, 200, 62, 140, 38, '返回首页', () => this.showHome(), { skin: 'ghost', fontSize: 13 });
  }

  private showMainSelect(level: number): void {
    if (!isLevelUnlocked(this.progress, level)) return;
    this.leaveBattle();
    this.mode = 'mains';
    this.clearChildren(this.menuLayer);
    this.clearHud();
    this.clearOverlay();
    this.drawBackdrop();
    const layer = this.menuLayer as Node;
    const def = LEVELS[level - 1];
    this.addLabelAt(layer, `第 ${level} 关 · ${def.name}`, 24, COL.ink, 200, 668, 360, 32);
    this.addLabelAt(layer, '选择主修（本局核心路线，整局不更换）', 12.5, COL.muted, 200, 636, 340, 18);
    const mains = [
      {
        id: 'shoot_01',
        name: '散羽符箭',
        route: '飞引 · 远程清杂',
        desc: '扇面符羽与穿透，清群稳定。核心 3 层蜕变【裂空千羽符】，搭档【贯星符矢】合成【羽星归路符】。',
      },
      {
        id: 'summon_01',
        name: '镇符台',
        route: '召灵 · 阵台重符',
        desc: '稳定射击与重符爆发。核心 3 层蜕变【双阙镇妖台】，搭档【封灵法阵】合成【阵台同契符】。',
      },
    ];
    mains.forEach((m, i) => {
      const y = 460 - i * 176;
      const node = this.makePanelAt(layer, 200, y, 356, 152, COL.paperLight, COL.goldDark, 16, 250);
      this.addLabel(node, m.name, 24, COL.vermilionDark, -160, 46, 220, 32, { align: 'left' });
      this.addLabel(node, m.route, 12, COL.jade, -160, 22, 220, 18, { align: 'left' });
      this.addLabel(node, m.desc, 12, COL.inkSoft, -162, -24, 330, 52, { align: 'left', wrap: true });
      this.makeTouchArea(node, () => this.startBattle(level, m.id));
    });
    this.makeButtonAt(layer, 200, 64, 140, 38, '返回选关', () => this.showLevels(), { skin: 'ghost', fontSize: 13 });
  }

  private drawBackdrop(): void {
    const g = this.bgG;
    if (!g) return;
    g.clear();
    g.fillColor = hex(COL.paper);
    g.rect(0, 0, DESIGN_W, DESIGN_H);
    g.fill();
    // 淡墨远山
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
    // 底部朱砂印线
    g.strokeColor = hex(COL.vermilion, 70);
    g.lineWidth = 2;
    g.moveTo(26, 92);
    g.lineTo(374, 92);
    g.stroke();
  }

  // ============================== 战斗开始/结束 ==============================

  private leaveBattle(): void {
    this.battle = null;
    this.paused = false;
    this.pickShown = false;
    this.resultShown = false;
    this.ultAiming = false;
    this.clearFxGraphics();
    this.gameG?.clear();
    this.fxG?.clear();
  }

  private startBattle(level: number, mainId: string): void {
    this.leaveBattle();
    this.mode = 'battle';
    this.battleLevel = level;
    this.battleMain = mainId;
    this.battle = new Battle({ level, mainId, seed: (Date.now() ^ (level * 7919) ^ Math.floor(Math.random() * 0xffffff)) >>> 0 });
    this.clearChildren(this.menuLayer);
    this.clearOverlay();
    this.clearHud();
    this.setupBattleHud();
  }

  private setupBattleHud(): void {
    const layer = this.hudLayer as Node;
    this.topLabel = this.addLabelAt(layer, '', 12.5, COL.ink, 172, 697, 310, 18);
    this.makeButtonAt(layer, 362, 697, 58, 24, '暂停', () => this.openPause(), { skin: 'ghost', fontSize: 11.5 });
    this.hpLabel = this.addLabelAt(layer, '', 9.5, '#fff6e6', 200, 688, 300, 12);
    this.expLabel = this.addLabelAt(layer, '', 9.5, COL.goldDark, 18, 655, 190, 14, { align: 'left' });
    this.energyLabel = this.addLabelAt(layer, '', 9.5, COL.vermilionDark, 382, 655, 190, 14, { align: 'right' });
    this.buildLabel = this.addLabelAt(layer, '', 10.5, COL.inkSoft, 200, 639, 372, 16);

    // 自动大招开关
    this.makeButtonAt(layer, 78, 66, 96, 34, '自动:开', () => {
      const b = this.battle;
      if (!b) return;
      const on = b.toggleAutoUlt();
      if (this.autoLabel) this.autoLabel.string = `自动:${on ? '开' : '关'}`;
    }, { skin: 'secondary', fontSize: 12.5 });
    // 记录 autoLabel 引用（makeButtonAt 内创建）
    const autoNode = layer.children[layer.children.length - 1];
    const autoLblNode = autoNode?.children.find((c) => c.getComponent(Label));
    this.autoLabel = autoLblNode ? autoLblNode.getComponent(Label) : null;

    // 万符迸发按钮（圆形，拖动瞄准）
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

    this.hintLabel = this.addLabelAt(layer, '轻点敌人集火+10%（预警目标定符+15%）；暂停可退出', 9.5, COL.muted, 200, 20, 372, 14);
  }

  private onBattleEnd(): void {
    const b = this.battle;
    if (!b || !b.result) return;
    const res = b.result;
    this.progress = recordResult(this.progress, res);
    this.saveProgress();
    this.buildResultOverlay();
  }

  private buildResultOverlay(): void {
    const b = this.battle;
    if (!b || !b.result) return;
    const res = b.result;
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlaying = 'result';
    this.addDim(layer);
    const panel = this.makePanelAt(layer, 200, 372, 356, 448, COL.paperLight, res.victory ? COL.goldDark : COL.muted, 18, 252);
    this.addLabel(panel, res.victory ? '通关成功' : '守阵失败', 28, res.victory ? COL.vermilionDark : COL.ink, 0, 186, 300, 38);
    this.addLabel(panel, `第 ${res.level} 关 · ${LEVELS[res.level - 1].name} · ${BODY_DEFS[res.mainId].name}`, 12.5, COL.jade, 0, 154, 320, 18);
    const lines: string[] = [];
    if (res.victory) {
      lines.push(`用时 ${fmtTime(res.time)} · 符界生命 ${res.hpPct.toFixed(1)}%`);
      lines.push(`选卡 ${res.picks} 次 · 最高连杀 ${res.maxCombo} · 击败 ${res.kills}`);
      lines.push(`蜕变：${res.evolved ? '已达成' : '未达成'} · 合成：${res.synthesized ? res.synthName : '未达成'}`);
      const prev = this.progress.records[String(res.level)];
      lines.push(prev ? `本关最佳：${fmtTime(prev.bestTime)} / 生命 ${prev.bestHpPct.toFixed(1)}%` : '');
    } else {
      lines.push(`到达第 ${res.wave} / 6 波 · 符界生命 0%`);
      lines.push(res.bossHpPct !== null ? `Boss 剩余生命 ${res.bossHpPct.toFixed(1)}%（还差一点！）` : '尚未见到 Boss，试试先保命再集火');
      lines.push(`本局蜕变：${res.evolved ? '已达成' : '未达成'} · 合成：${res.synthesized ? res.synthName : '未达成'} · 最高连杀 ${res.maxCombo}`);
      lines.push(`选卡 ${res.picks} 次 · 击败 ${res.kills}`);
    }
    let ly = 122;
    for (const line of lines) {
      if (!line) continue;
      this.addLabel(panel, line, 12, line.includes('差一点') ? COL.vermilion : COL.inkSoft, 0, ly, 320, 20, { wrap: false });
      ly -= 23;
    }
    const canNext = res.victory && res.level < LEVEL_COUNT && isLevelUnlocked(this.progress, res.level + 1);
    if (canNext) {
      this.makeButtonAt(layer, 200, 300, 200, 44, '下一关', () => this.showMainSelect(res.level + 1), { fontSize: 16 });
      this.makeButtonAt(layer, 200, 246, 200, 42, '再来一局', () => this.startBattle(res.level, res.mainId), { skin: 'secondary', fontSize: 14 });
      this.makeButtonAt(layer, 200, 196, 200, 38, '返回选关', () => this.showLevels(), { skin: 'ghost', fontSize: 13 });
    } else {
      this.makeButtonAt(layer, 200, 292, 200, 46, '再来一局', () => this.startBattle(res.level, res.mainId), { fontSize: 16 });
      this.makeButtonAt(layer, 200, 236, 200, 40, '返回选关', () => this.showLevels(), { skin: 'secondary', fontSize: 13.5 });
    }
    this.addLabel(panel, '结算后不强制广告 · 重试仅需 1 步', 10, COL.muted, 0, -198, 320, 14);
  }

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
    g.rect(0, 0, DESIGN_W, DESIGN_H);
    g.fill();
    // 遮罩吞掉触摸，避免穿透到下层按钮
    const swallow = (e: EventTouch) => {
      e.propagationStopped = true;
    };
    node.on(Node.EventType.TOUCH_START, swallow);
    node.on(Node.EventType.TOUCH_END, swallow);
    return node;
  }

  // ============================== 暂停 / 选卡覆盖层 ==============================

  private openPause(): void {
    const b = this.battle;
    if (!b || this.overlaying !== 'none') return;
    this.paused = true;
    this.overlaying = 'pause';
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlaying = 'pause';
    this.addDim(layer);
    const panel = this.makePanelAt(layer, 200, 356, 300, 300, COL.paperLight, COL.goldDark, 18, 252);
    this.addLabel(panel, '已暂停', 24, COL.ink, 0, 108, 220, 34);
    this.addLabel(panel, '战斗、伤害、冷却、充能全部停止', 11.5, COL.muted, 0, 78, 270, 18);
    this.makeButtonAt(layer, 200, 352, 190, 44, '继续战斗', () => {
      this.paused = false;
      this.clearOverlay();
    }, { fontSize: 16 });
    this.makeButtonAt(layer, 200, 300, 190, 38, '重新开始本局', () => {
      this.startBattle(this.battleLevel, this.battleMain);
    }, { skin: 'secondary', fontSize: 13 });
    this.makeButtonAt(layer, 200, 254, 190, 38, '返回选关', () => this.showLevels(), { skin: 'ghost', fontSize: 13 });
  }

  private buildPickOverlay(): void {
    const b = this.battle;
    if (!b || !b.activePick) return;
    const layer = this.overlayLayer as Node;
    this.clearOverlay();
    this.overlaying = 'pick';
    this.addDim(layer);
    const ctx = b.activePick;
    const title =
      ctx.source === 'elite'
        ? `精英三选二 · 还需领取 ${ctx.remaining} 张`
        : ctx.source === 'levelup'
          ? '符珠升级 · 选卡'
          : '清场奖励 · 选卡';
    this.addLabelAt(layer, title, 21, COL.ink, 200, 682, 350, 28);
    this.addLabelAt(layer, '选卡期间战斗暂停 · 保障卡刷新后保留', 10.5, COL.muted, 200, 660, 340, 14);

    const views = b.offerViews();
    views.forEach((v: OfferCardView, i: number) => {
      const cy = 566 - i * 148;
      const card = this.makePanelAt(layer, 200, cy, 360, 134, COL.paperLight, KIND_COLOR[v.kind] || COL.goldDark, 14, 252);
      // 类别色条（子节点单独绘制，避免与面板 Graphics 冲突）
      const stripeNode = new Node('Stripe');
      stripeNode.layer = card.layer;
      card.addChild(stripeNode);
      stripeNode.addComponent(UITransform).setContentSize(6, 112);
      stripeNode.setPosition(-171, 0, 0);
      const bar = stripeNode.addComponent(Graphics);
      bar.fillColor = hex(KIND_COLOR[v.kind] || COL.goldDark, 255);
      bar.roundRect(-3, -56, 6, 112, 3);
      bar.fill();
      this.addLabel(card, v.title, 16.5, COL.ink, -166, 44, 236, 22, { align: 'left' });
      this.addLabel(card, v.subtitle, 10.5, COL.muted, -166, 23, 250, 15, { align: 'left' });
      this.addLabel(card, v.desc, 11.5, COL.inkSoft, -166, -16, 318, 60, { align: 'left', wrap: true });
      if (v.badge) {
        const badge = this.makePanel(card, 140, 48, 44, 18, COL.gold, COL.goldDark, 6, 255);
        this.addLabel(badge, v.badge, 10, '#2b1a0c', 0, 0, 40, 14);
      }
      this.makeTouchArea(card, () => this.onPickCard(i));
    });

    const canRefresh = b.refreshLeft > 0;
    this.makeButtonAt(layer, 200, 142, 170, 38, canRefresh ? `刷新候选（剩 ${b.refreshLeft}）` : '刷新已用完', () => {
      const bb = this.battle;
      if (bb && bb.refreshOffer()) this.buildPickOverlay();
    }, { skin: canRefresh ? 'secondary' : 'ghost', fontSize: 13, disabled: !canRefresh });
    this.addLabelAt(layer, `已选卡 ${b.picksTaken} 次 · 每局免费刷新 1 次`, 10.5, COL.muted, 200, 104, 320, 16);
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

  // ============================== 输入 ==============================

  private touchToWorld(event: EventTouch): { x: number; y: number } {
    const p = event.getUILocation();
    const ui = this.node.getComponent(UITransform);
    if (!ui) return { x: DESIGN_W / 2, y: DESIGN_H / 2 };
    const local = ui.convertToNodeSpaceAR(new Vec3(p.x, p.y, 0));
    return { x: local.x + DESIGN_W / 2, y: local.y + DESIGN_H / 2 };
  }

  private onCanvasTouch(event: EventTouch): void {
    if (this.mode !== 'battle' || !this.battle) return;
    if (this.paused || this.overlaying !== 'none' || this.battle.state !== 'running') return;
    const pos = this.touchToWorld(event);
    if (pos.y >= 185 && pos.y <= 632 && pos.x >= 0 && pos.x <= DESIGN_W) {
      this.battle.tapAt(pos.x, pos.y);
    }
  }

  private onUltStart(event: EventTouch): void {
    const b = this.battle;
    if (!b || b.state !== 'running' || this.paused || b.autoUlt || b.energy < ULT_COST) return;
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

  private onUltEnd(event: EventTouch): void {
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
    if (this.mode !== 'battle' || !b) return;
    if (!this.paused) b.update(dt);

    const bs = b.state;
    if (bs === 'pick' && !this.pickShown && this.overlaying === 'none') {
      this.pickShown = true;
      this.buildPickOverlay();
    }
    if (bs !== 'pick' && this.overlaying === 'pick') {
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
      this.topLabel.string = `第 ${b.level} 关 ${b.levelDef().name} · 第 ${b.wave}/6 波 · 敌 ${alive}`;
    }
    const hpPct = clamp(b.hp / b.maxHp, 0, 1);
    if (this.hpLabel) this.hpLabel.string = `符界 ${Math.ceil(b.hp)} / ${b.maxHp}${b.shield > 0 ? `  +盾 ${Math.round(b.shield)}` : ''}`;
    const next = b.nextThreshold();
    if (this.expLabel) {
      this.expLabel.string = next === null ? `符珠 ${b.orbs}（已满）` : `符珠 ${b.orbs} / 下一升级 ${next}`;
    }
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

    // 顶部进度条
    const hg = this.hudG;
    if (hg) {
      hg.clear();
      // 顶栏/底栏底
      hg.fillColor = hex(COL.paperLight, 225);
      hg.rect(0, 644, DESIGN_W, 68);
      hg.fill();
      hg.fillColor = hex(COL.paperLight, 200);
      hg.rect(0, 0, DESIGN_W, 115);
      hg.fill();
      // HP 条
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
      // 符珠条（到下一阈值）
      const expCur = next === null ? 0 : Math.min(b.orbs, next);
      const prevThreshold = ORB_THRESHOLDS_6W[Math.max(0, b.orbThresholdIdx - 1)] || 0;
      const expRatio = next === null ? 1 : clamp((expCur - prevThreshold) / Math.max(1, next - prevThreshold), 0, 1);
      hg.fillColor = hex(COL.ink, 150);
      hg.roundRect(18, 668, 180, 6, 3);
      hg.fill();
      hg.fillColor = hex(COL.gold, 240);
      hg.roundRect(18, 668, Math.max(2, 180 * expRatio), 6, 3);
      hg.fill();
      // 契劲条
      hg.fillColor = hex(COL.ink, 150);
      hg.roundRect(202, 668, 180, 6, 3);
      hg.fill();
      hg.fillColor = hex(COL.vermilion, 240);
      hg.roundRect(202, 668, Math.max(2, 180 * clamp(b.energy / ULT_COST, 0, 1)), 6, 3);
      hg.fill();
    }
    // 大招按钮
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
      // 能量环
      const pct = clamp(b.energy / ULT_COST, 0, 1);
      ug.strokeColor = hex(COL.vermilion, 255);
      ug.lineWidth = 4;
      ug.arc(0, 0, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct, false);
      ug.stroke();
      if (this.ultLabel) {
        this.ultLabel.color = hex(full && manual ? '#fff6e6' : '#fffaf0', 255);
      }
    }
  }

  // ============================== 战斗绘制 ==============================

  private drawBattlefield(): void {
    const b = this.battle;
    const g = this.gameG;
    if (!b || !g) return;
    g.clear();
    // 纸底
    g.fillColor = hex(COL.paper);
    g.rect(0, 0, DESIGN_W, DESIGN_H);
    g.fill();
    // 淡墨远山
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
    // 阵心/法阵范围
    const hasAura = (b.body('summon_03') && !b.synthId) || b.synthId === 'synth_array';
    if (hasAura) {
      const auraBody = b.body('summon_03')!;
      const radius = 0.28 * DESIGN_W * (1 + 0.08 * auraBody.skill);
      g.fillColor = hex(COL.jade, 18);
      g.circle(DESIGN_W / 2, 380, radius);
      g.fill();
      g.strokeColor = hex(COL.jade, 120);
      g.lineWidth = 1.5;
      g.circle(DESIGN_W / 2, 380, radius);
      g.stroke();
      // 三印阵纹
      g.strokeColor = hex(COL.jade, 80);
      g.circle(DESIGN_W / 2, 380, radius * 0.55);
      g.stroke();
    }
    // 星痕 / 定符阵（从 battle 的私有数组读取，仅渲染）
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
    // 瞄准预览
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
      const col = e.boss
        ? COL.vermilionDark
        : e.elite
          ? COL.goldDark
          : e.isCore
            ? '#d9742a'
            : e.kind === 'ranged'
              ? COL.blue
              : e.kind === 'buffer'
                ? COL.jade
                : e.kind === 'splitter'
                  ? '#7a4a7a'
                  : e.summoned
                    ? COL.muted
                    : COL.ink;
      g.fillColor = hex(e.hitFlash > 0 ? '#ffffff' : col, 236);
      if (e.boss) {
        g.circle(e.x, e.y, e.r);
        g.fill();
        g.strokeColor = hex(COL.gold, 230);
        g.lineWidth = 3;
        g.circle(e.x, e.y, e.r + 6);
        g.stroke();
        g.strokeColor = hex(COL.vermilion, 110);
        g.lineWidth = 1.5;
        g.circle(e.x, e.y, e.r + 14);
        g.stroke();
      } else if (e.elite) {
        this.drawPolygon(g, e.x, e.y, e.r, 6, Math.PI / 6);
        g.fill();
        g.strokeColor = e.exposed ? hex(COL.gold, 240) : hex(COL.muted, 220);
        g.lineWidth = e.exposed ? 3 : 2;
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
        this.drawPolygon(g, e.x, e.y, e.r, 4, Math.PI / 4);
        g.fill();
        g.strokeColor = hex(COL.gold, 240);
        g.lineWidth = 2.5;
        this.drawPolygon(g, e.x, e.y, e.r + 5, 4, Math.PI / 4);
        g.stroke();
      } else {
        g.circle(e.x, e.y, e.r);
        g.fill();
      }
      // 血条
      if (e.hp < e.maxHp || e.boss || e.elite) {
        const w = Math.max(24, e.r * 2);
        const bx = e.x - w / 2;
        const by = e.y + e.r + (e.elite || e.boss ? 12 : 8);
        g.fillColor = hex(COL.ink, 150);
        g.rect(bx, by, w, 3.5);
        g.fill();
        g.fillColor = hex(e.boss ? COL.vermilion : COL.vermilion, 235);
        g.rect(bx, by, w * clamp(e.hp / e.maxHp, 0, 1), 3.5);
        g.fill();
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
        // 警示"!"号
        g.strokeColor = hex(COL.vermilion, 250);
        g.lineWidth = 3;
        g.moveTo(e.x, e.y + e.r + 30);
        g.lineTo(e.x, e.y + e.r + 20);
        g.stroke();
        g.circle(e.x, e.y + e.r + 15, 1.8);
        g.fillColor = hex(COL.vermilion, 250);
        g.fill();
      }
      // 易伤/减速状态标记
      if (e.vulnTimer > 0 || b.focusId === e.id) {
        g.strokeColor = hex(COL.gold, 230);
        g.lineWidth = 1.6;
        g.circle(e.x, e.y, e.r + 4);
        g.stroke();
      }
      if (e.slowTimer > 0) {
        g.strokeColor = hex(COL.jade, 140);
        g.lineWidth = 1.2;
        g.circle(e.x, e.y, e.r + 2);
        g.stroke();
      }
      if (e.stunTimer > 0) {
        g.strokeColor = hex(COL.gold, 255);
        g.lineWidth = 2;
        g.moveTo(e.x - 5, e.y + e.r + 16);
        g.lineTo(e.x + 5, e.y + e.r + 16);
        g.stroke();
      }
      if (e.boss && e.hp < e.maxHp) {
        // Boss 阶段刻度（50%）
        g.strokeColor = hex(COL.gold, 255);
        g.lineWidth = 2;
        const w = Math.max(24, e.r * 2);
        const bx = e.x - w / 2;
        const by = e.y + e.r + 12;
        g.moveTo(e.x, by);
        g.lineTo(e.x, by + 4);
        g.stroke();
        void bx;
      }
      // 集火/焦点准星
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
    // 符阵底座
    g.strokeColor = hex(COL.gold, 190);
    g.lineWidth = 2;
    g.circle(px, py - 20, 36);
    g.stroke();
    g.strokeColor = hex(COL.vermilion, 120);
    g.lineWidth = 1;
    g.circle(px, py - 20, 26);
    g.stroke();
    // 衣袍
    g.fillColor = hex(COL.vermilion, 240);
    g.moveTo(px, py + 30);
    g.lineTo(px - 24, py - 22);
    g.lineTo(px + 24, py - 22);
    g.close();
    g.fill();
    // 头
    g.fillColor = hex('#f6e3c8', 255);
    g.circle(px, py + 38, 15);
    g.fill();
    // 发冠
    g.fillColor = hex(COL.ink, 245);
    g.circle(px, py + 51, 7);
    g.fill();
    // 符箓
    g.fillColor = hex(COL.gold, 240);
    g.roundRect(px + 20, py + 6, 10, 18, 2);
    g.fill();

    // Boss HUD 血条（屏幕中部偏上）
    const boss = b.enemies.find((e) => e.boss && e.hp > 0);
    if (boss) {
      g.fillColor = hex(COL.ink, 170);
      g.roundRect(60, 608, 280, 8, 4);
      g.fill();
      g.fillColor = hex(COL.vermilionDark, 240);
      g.roundRect(60, 608, Math.max(2, 280 * clamp(boss.hp / boss.maxHp, 0, 1)), 8, 4);
      g.fill();
      g.strokeColor = hex(COL.gold, 255);
      g.lineWidth = 1.5;
      g.moveTo(200, 608);
      g.lineTo(200, 616);
      g.stroke();
    }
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
      label.node.setPosition(shift(clamp(f.x, 20, DESIGN_W - 20), f.y));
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

// keep referenced constants alive for future milestones (avoid TS unused warnings)
void MAX_LAYER;

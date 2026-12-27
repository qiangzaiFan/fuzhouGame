# 《符符大作战》M2 可玩版本验收报告

- 日期：2026-12-27
- 工程：`fuzhou-chuangguan`（Cocos Creator 3.8.8 + TypeScript，微信小游戏竖屏 400×712）
- 依据：`符符大作战_游戏策划案_V2.0.md`（M0 工程骨架 + M1 核心切片之后扩展到 M2 可玩版本）
- 结论：**逻辑单测、Web 真实点击、微信开发者工具模拟器（iPhone 12/13 Pro 390×844）流程均已通过**；主页已按手游大厅布局重构并接入 Nano Banana 2.1 high 生成的 UI/沙盘素材；真机、真实广告位与后端未在本机验证（详见「未覆盖项」）。

## 1. 本轮完成范围

| 模块 | 内容 |
| --- | --- |
| 核心玩法 | 6 主修（散羽/凝霜/焚炎/奔雷/镇符台/符灵卫）、8 本体、8 蜕变、6 合成形态、10 张通用/契劲词条、4 张符诀行为卡 |
| 关卡 | 30 关（3 章 × 10 关：第 1–10 关 6 波、第 11–30 关 8 波；第 3 波精英三选二；末波 Boss；第 5/15/25 阶段 Boss 与第 10/20/30 章末 Boss） |
| 敌人 | 4 普通怪（散符魇/符刺虫/催行符傀/分幻符灵）+ 4 精英（符盾魇/引符使/蚀契妖/封灵侍）+ 3 Boss 原型（碎符聚魇/木契傀主/渊蚀灵主，50% 二阶段生成可击破核心） |
| 战斗操作 | 自动纸符、轻点集火（+10% 易伤、死亡转移至少 2 秒）、预警定符（前摇 +1 秒、+15% 易伤，Boss 每 10 秒 1 次）、万符迸发（默认智能自动，可切手动点按/拖拽瞄准，5 种主修分支）、连选合并、每局免费刷新 1 次（保留保障卡） |
| 常驻模式 | 每日符潮（日期种子、3 主修轮换、相邻两天覆盖 6 主修、公平模式不读局外加成、每日 1 次免费、首通奖励幂等）、2 个材料副本（符器材料本/技能书本，3 波，每日各 3 次免费，失败不扣次数） |
| 局外养成 | 符器 6 部位 × 6 品质、强化、3 合 1 升品（返还 50% 强化投入）、技能修炼 8 本体 1–20 级、天赋 6×5 阶（可免费重置全额返还）、图鉴 33 条与 +8% 上限羁绊、符匣抽卡（概率公示、10/80 抽保底、单抽 60 / 十连 540 符玉） |
| 留存 | 7 日签到、新手 7 日目标、每日 5 任务、每周 3 任务、10 项成就、免费宝箱（4 小时）、离线收益（8 小时封顶）、扫荡（每日每关 1 次） |
| 界面 | 手游大厅式主页（顶部头像/战力/资源栏、左右各 4 个图标功能栏、章节页签、中央浮岛沙盘 + 关卡名/状态/左右切换、章节进度卡、金色开始按钮、底部 5 项导航）、30 关章节选关、主修选择（首关二选一/其余六选一）、战斗 HUD、选卡面板（3/4 候选）、暂停、结算（近失信息 + 奖励明细）、每日符潮、材料副本、符匣、符器、技能修炼、天赋、图册（图鉴）、签到与任务/目标/成就 |
| 美术资产 | AI 生成并接入工程：首版主视觉 `home_key.jpg`（现为兜底）、战斗背景 `battle_bg.jpg`、符匣插画 `box_art.jpg`、图标 `marketing/icon.png`；本轮 Nano Banana 2.1 high 生成：`lobby_bg.jpg`（大厅背景）、`menu_bg.jpg`（子页面背景）、`stage_ch1/2/3.jpg`（三章浮岛沙盘）以及 26 张 UI 透明 PNG（12 导航图标、3 功能图标、头像 `avatar_master`、4 资源图标、6 主修纹章）；提示词与生成记录见 `docs/acceptance/art-prompts.md`；单位/怪物仍为可读的矢量几何占位形象 |
| UI 美术接入 | 大厅使用头像、资源图标、左右功能图标、章节沙盘与底部导航图标；主修选择卡片（含首关二选一）显示主修纹章；子页面使用 `menu_bg.jpg` 低对比背景；高屏底栏贴底、中间内容下移、顶栏避开微信胶囊；全部资源加载失败时自动回退原文字/程序绘制界面 |
| 字体与可读性 | 全局文字改为系统字体加粗（`Label.isBold = true`）、墨色系整体加深（ink `#231914` / inkSoft `#392b22` / muted `#665342`）、小字下限提升到 10px；标题/按钮/卡牌/战斗 HUD/飘字同步加粗加深 |
| 音效与音乐 | 原创程序合成（`tools/generate_audio.py`，numpy + ffmpeg）：`bgm_home.mp3`（32.7s 国风五声音阶循环，古筝拨弦/笛/轻鼓/钟铃）、`bgm_battle.mp3`（17.1s 循环，太鼓/木鱼/快速拨弦/笛）；16 个音效：点击、选卡、拒绝/未解锁、命中、暴击、击杀、精英/核心/Boss 击破、受伤、定符、万符迸发、Boss 二阶段、Boss 来袭、波次、奖励、胜利、失败；共 18 个音频文件约 0.50 MB |
| 点击与界面动效 | 按钮/可点卡片触摸缩放回弹（0.94→1.04→1）；点击位置金墨双环扩散 + 6 枚金/白光点火花；弹窗/选卡/暂停/结算面板弹入（0.88→1.03→1）；战场点选带小环火花；选卡同时播放选卡音效 |
| 存储 | 本机存档（`wx`/浏览器本地存储）：主线最佳记录 `fufu-dazuo-zhan-v1`、局外数据 `fufu-dazuo-zhan-meta-v2`，带版本归一化与非法值兜底 |
| 纯 IAA 边界 | 无充值/商城/付费入口；页面明确提示广告位未开通；`adRewardStatus` 仅返回可用性，不伪造广告奖励 |

## 2. 验证环境

- Windows，Node.js v24.18.0，Python 3.12.10
- Cocos Creator 3.8.8（`C:\Users\Administrator\AppData\Local\CodexTools\CocosCreator-3.8.8\editor\CocosCreator.exe`）
- 浏览器验收：Chrome + Playwright（headless，SwiftShader WebGL），本地静态服务
- **微信开发者工具**：`D:\软件安装\微信web开发者工具`，Stable 2.02.2608080（基础库 3.18.2）；已登录，使用本机「接口测试号」小游戏 AppID `wx2ba257e7978a49e3`；通过 `wechatide` skill + `automation_game_action` / `automation_evaluate` / `simulator_screenshot` 驱动模拟器（iPhone 12/13 Pro，390×844，DPR 3）
- 生图：用户指定的 `gpt-image-2`（ApexApi 自营生图中转 `https://api.apexapi.roixw.com/v1`）持续返回 502 上游异常；`opencode/gemini-nano-banana-3#high` 与 `gemini-nano-banana-3` 提示“本地区不可用”；本轮 UI 与沙盘素材实际由同系列可用的 **`opencode/gemini-nano-banana-2.1#high`** 生成（`tools.generate_image`，2K），提示词与记录见 `docs/acceptance/art-prompts.md`
- 说明：微信开发者工具模拟器窗口被其他窗口遮挡时会暂停渲染（rAF 被 Chromium 节流），自动化时需将窗口置前或带 `--disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling` 启动；`build/wechatgame/project.config.json` 首次打开若立即关闭，删除其中 `condition` 字段或清理项目缓存后可正常打开

## 3. 自动化与功能验收

### 3.1 逻辑单元测试（`npm test`）

结果：**28 / 28 通过**（`tests/core.test.cjs` 13 项、`tests/meta.test.cjs` 15 项），耗时约 0.3s。

覆盖：
- 内容完整性：6 主修 / 8 本体 / 6 合成形态 / 30 关唯一名称、6 波与 8 波预算与阈值
- 6 主修各自在 1 关完成“主修核心→蜕变→搭档保障→合成保障”，15 次选卡
- 8 波关 18 次选卡；30 关在章节对应局外加成下均可通关（自动策略）；1–10 关零加成可通关
- 刷新保留保障卡且每局仅免费 1 次
- 集火/定符（预摇计时延长、易伤、集火转移）
- 三类 Boss 50% 血量进入二阶段并生成对应核心（聚符核/木契结/封印结）
- 失败近失信息；每日符潮同种子确定性、主修轮换、公平模式忽略局外加成；材料副本 3 波与奖励次数；局外加成注入
- 存档归一化、首通与重复通关奖励、成就（合计 670 符玉）、签到 7 日、新手目标、日常/周常重置、符匣 10/80 保底与概率分布、符器强化与 3 合 1、修炼/天赋/重置、图鉴 +8% 上限、宝箱/离线/扫荡、元数据损坏兜底

### 3.2 Web 构建真实浏览器流程验收

构建：`CocosCreator.exe --project <工程> --build "configPath=./build-config/web-mobile.json"`，日志 `Build script success` + `Finished in (7s)`，产物 `build/web-mobile`（含 `main` 与 `resources` bundle）。

无头 Chrome 真实点击流程（Playwright，400×712，设备像素比 2，控制台无 pageerror；仅浏览器 favicon 404 噪音）：

| 流程 | 结果 |
| --- | --- |
| 首页 → 大厅 → 签到（今日 +50 符玉） | 通过 |
| 主线第 1 关 · 散羽符箭（教学二选一） | 通关：74.1s、15 次选卡、合成【羽星归路符】、首通奖励金币 260 / 符玉 40，解锁第 2 关 |
| 结算 → 下一关 | 进入 6 主修选择页，6 张主修卡可读可选 |
| 每日符潮（3 主修轮换） | 通关：68.5s，获得符玉 20 + 金币 200；同日幂等已由单测覆盖 |
| 符器材料本（3 波） | 通关：34.1s，获得金币 150 + 符器材料 8，剩余次数 3→2 |
| 符匣单抽（60 符玉） | 成功：随机获得「蓝·镇纸（符界生命 +6.2%）」，保底计数 1/10、1/80 |
| 符器强化 | 强化 +1：金币 610→560、材料 8→7，提示“强化至 +1” |
| 成就页 | 展示 10 项成就并正确区分可领取/未达成（符法初成、慎思炼符、符潮新星可领） |

多尺寸：360×640（小屏）、390×844（长屏）、768×1024（平板）下完成首页→大厅→选关→主修选择→进入战斗并正常渲染/命中测试，无报错。平板采用高度适配、背景等比铺满；新大厅在 390×844 下底栏贴底、顶栏避开微信胶囊；360×640 与 768×1024 下布局完整无溢出。

**大厅重构与 Nano Banana 2.1 high 素材复测（2026-12-27 晚，构建后无头 Chrome 400×712 DPR2）**：`window.__fufu.uiFrames` 26/26 加载、`stageFrames` 3/3、`lobbyFrame` 加载成功；无 pageerror / 资源加载失败（仅 favicon 404）。大厅交互回归 **37 / 37 通过**：

**字体与音频/动效复测（构建后无头 Chrome，开启自动播放策略模拟）**：
- 全局字体加粗 + 墨色加深 + 小字下限 10px 后在 400×712、390×844、360×640、768×1024 下无溢出/重叠，战斗 HUD 与选卡弹层清晰
- `audioClips` **18/18 加载**（2 BGM + 16 音效，约 0.50 MB）；进入大厅后 `bgm_home` 自动播放（`playing: true`），战斗中自动切至 `bgm_battle`，结算时切回 `bgm_home`（受浏览器自动播放策略限制时，首次触摸会重试启动）
- 点击按钮/面板：`sfx_click` 触发、点击点生成 7 个动效粒子对象（1 金环 + 6 火花），按钮缩放回弹；未解锁关卡弹层额外触发 `sfx_denied`；弹窗/选卡/暂停/结算面板带弹入动画
- 战斗音效实测 5.2 秒内触发：`sfx_click`×2、`sfx_wave`×1、`sfx_hit`×4、`sfx_kill`×3；`GameCore` 新增 `sfxEvents` 队列覆盖命中/暴击/击杀/精英与核心/Boss 击破/受伤/定符/大招/Boss 二阶段/Boss 来袭/波次；无 pageerror

- 新大厅初始显示关卡 1（0/30），开始按钮 → 教学二选一 → 点击「散羽符箭」进入战斗
- 沙盘右/左箭头切换关卡（切至第 2 关显示“未解锁”，开始/点击沙盘弹出解锁提示并可关闭）
- 左栏：符匣、符器、技能修炼、天赋；右栏：图鉴、成就、设置（取消/清空存档确认）、免费宝箱（领取后金币 0→80，红点消失）
- 底部导航：主线、符潮、副本、任务、主厅往返；标题栏返回键均回到大厅
- 章节页签与进度卡：注入通关 12 关进度后默认选中第 13 关（第 2 章，沙盘切为 stage_ch2），第 1 章可选（回到第 10 关），第 3 章锁定提示，第 2 章可选
- 此前完整流程回归（签到 +50 符玉、第 1 关通关 72.5s 合成【羽星归路符】、下一关 6 主修、奖励与解锁）继续通过

截图证据（`docs/acceptance/screenshots/`，共 32 张）：

- `01-home.jpg`、`02-hub.jpg`、`03-signin.jpg`、`04-signin-toast.jpg`、`05-achievements.jpg`
- `06-levels.jpg`、`07-mains6.jpg`、`08-battle-start.jpg`、`09-battle-mid.jpg`、`10-card-pick.jpg`、`11-result-level1.jpg`
- `12-daily-tide.jpg`、`13-daily-tide-result.jpg`、`14-dungeons.jpg`、`15-dungeon-result.jpg`
- `16-box.jpg`、`17-box-draw-toast.jpg`、`18-artifacts.jpg`、`19-cultivation.jpg`、`20-talents.jpg`、`21-codex.jpg`
- `22-tablet-home.jpg`、`23-tablet-battle-pick.jpg`、`24-small-hub.jpg`
- `25-lobby-main.jpg`（新大厅主页）、`26-lobby-chapter2.jpg`（通关 12 关 → 第 2 章沙盘与进度）、`27-lobby-settings.jpg`（设置弹层）、`28-mains6-nano.jpg`（6 主修纹章）、`29-mains2-nano.jpg`（教学二选一纹章）、`30-box-nano.jpg`、`31-levels-nano.jpg`（新 `menu_bg` 子页面）、`32-lobby-390x844.jpg`（高屏适配）

### 3.3 微信小游戏构建静态检查

构建：`configPath=./build-config/wechatgame.json`，成功生成 `build/wechatgame`。
检查：`python tools/check_wechat_build.py` → `"ok": true`

- 引擎：3.8.8；启动场景 `db://assets/scenes/Main.scene`；bundles：`internal`、`resources`、`main`
- `game.json`：`deviceOrientation: portrait`；`project.config.json`：`compileType: game`、`projectname: fufu-game`
- 主包体积：**3,674,714 字节 ≈ 3.50 MiB**（含 8 张美术 JPG 约 0.94 MB、26 张 UI 透明 PNG 约 0.21 MB、18 个音频文件约 0.50 MB；< 4 MiB 限制）
- 产物包含 `FufuGame`、`MetaCore` 逻辑与 `assets/resources` 下的 `lobby_bg/menu_bg/stage_ch1..3` 等背景、26 张 UI 图标/头像资源及 `audio/` 下 2 首 BGM + 16 个音效（`check_wechat_build.py` 校验 `lobby_bg`、三章沙盘、`ui/icon_levels`、`ui/res_coin`、`ui/school_shoot_01`、`ui/avatar_master`、`ui/icon_start`、`audio/bgm_home`、`audio/bgm_battle`、`audio/sfx_click`、`audio/sfx_hit`、`audio/sfx_ult` 均在 `resources/config.json` 路径表中），`resourcesFiles: 141`
- 未发现支付/内购 API（`requestPayment`/`requestVirtualPayment`）、广告 API（`createRewardedVideoAd`/`createInterstitialAd`）或网络请求调用
- AppID 使用开发用接口测试号 `wx2ba257e7978a49e3`（`build-config/wechatgame.json` 已更新；`touristappid` 在本机新版开发者工具会报“不存在此 AppID”），正式发布/上传前需替换为已备案小游戏 AppID

### 3.4 微信开发者工具模拟器验收（真实微信小游戏运行时）

环境：微信开发者工具 Stable 2.02.2608080，模拟器 iPhone 12/13 Pro（390×844，DPR 3，基础库 3.18.2），`wx.getSystemInfoSync()` 返回 `platform: devtools`、`model: iPhone 12/13 (Pro)`。通过 `wechatide` skill 的 `automation_game_action` 画布触摸、`automation_evaluate` 读取 `wx.getStorageSync`、`simulator_screenshot` 取证。

| 步骤 | 结果 | 证据 |
| --- | --- | --- |
| 打开 `build/wechatgame` | 启动正常，主视觉与首页完整渲染（刘海屏适配） | `wechat-simulator/01-wechat-home.jpg` |
| 首页 → 大厅 → 签到与任务 → 今日签到 | 成功，`wx` 存储写入 `jade:50`、`signin.day:1`、`lastDate:2026-12-27` | `wx.getStorageSync('fufu-dazuo-zhan-meta-v2')` 返回值 |
| 大厅 → 主线关卡 → 第 1 关（教学二选一：散羽符箭） | 进入战斗，波次/敌人/符珠/契劲实时刷新，触摸选卡与沙盘绘制正常 | `wechat-simulator/02-wechat-levels.jpg`、`04-wechat-battle-elite.jpg` |
| 第 3 波精英三选二 | 弹层显示“精英三选二 · 还需领取 2 张”，连续领取两张后进入第 4 波 | `wechat-simulator/03-wechat-elite-pick.jpg` |
| 第 6 波 Boss（碎符聚魇） | 50% 血量进入二阶段并出现“碎符·聚核”提示与聚符核 | `wechat-simulator/05-wechat-boss-phase2.jpg` |
| 通关结算 | 通关成功：用时 78.5s、符界生命 87.5%、最高连杀 35、选卡 15 次、击败 57、蜕变 ✓、合成【羽星归路符】，奖励明细正确 | `wechat-simulator/06-wechat-result.jpg` |
| 存档写入（wx 本地存储） | `fufu-dazuo-zhan-v1` 记录 `1: {bestTime:78.5, bestHpPct:87.5}`；`meta` 中 `clearedMax:1`、`coins:265`、`jade:90`、`codex` 5 条、`achievements: firstSynth/noRefresh`、`synthForms:["synth_feather"]` | `wechat-simulator/storage-evidence.json` |
| 结算 → 下一关 | 进入第 2 关 · 旧符街 的 6 主修选择页，六张主修卡布局正常 | `wechat-simulator/07-wechat-next-mains6.jpg` |
| 新大厅复测（重构后） | 首次打开等待资源加载完成后，大厅完整显示头像/资源栏（金币 316/符玉 90/材料 3/技能书 0）、左右 8 个图标入口、第 1/2 章页签、`stage_ch1` 浮岛沙盘与第 2 关信息、章节进度卡、金色开始按钮与底部 5 项导航；顶栏避开微信胶囊、底栏贴底 | `wechat-simulator/08-wechat-lobby.jpg` |
| 开始按钮 → 6 主修 | 点击金色「开始游戏」进入第 2 关 · 旧符街 6 主修选择页，6 张主修卡显示 Nano Banana 2.1 纹章与 `menu_bg` 背景，布局无重叠 | `wechat-simulator/09-wechat-mains6.jpg` |
| 锁定关卡提示 | 右箭头切到第 3 关（未解锁）后点击开始，弹层显示“先通关第 2 关，解锁第 3 关”，确定后返回大厅 | `wechat-simulator/10-wechat-lobby-locked-toast.jpg` |
| 设置弹层 | 点击右侧「设置」打开设置/清空存档确认弹层，取消后回到大厅；期间无触摸错位 | `wechat-simulator/11-wechat-settings.jpg` |
| 字体/音频/动效最终构建回归 | 加粗字体与加深墨色在大厅、6 主修、战斗选卡弹层正常显示；点击「开始游戏」→ 第 2 关 6 主修 → 进入战斗并弹出选卡弹层，18 个音频资源随包加载，BGM/音效代码在微信运行时无异常；控制台无 error | `wechat-simulator/09-wechat-mains6.jpg`、`12-wechat-battle-pick.jpg` |
| 控制台 | `get_simulator_console` 无游戏错误（仅自动化驱动日志）；首次打开约需等待资源重新加载 | — |

模拟器中真实运行验证了：微信本地存储读写、触摸事件（Cocos Button 与画布触摸）、高刷新战斗渲染、精英/Boss 二阶段、选卡弹层重建、结算与关卡解锁，以及重构后大厅的图标/头像/沙盘/背景在微信小游戏包内（390×844 刘海屏）的加载、适配与点击。未做真机与性能帧率采样。

## 4. 未覆盖项与已知限制

| 项目 | 状态与影响 |
| --- | --- |
| 真机测试（性能/帧率/包体/触控/后台切换） | 未做真机运行，不报告帧率数字；模拟器已通过 |
| 微信开发者工具模拟器 | 已验证（见 3.4）；模拟器窗口被遮挡时会暂停渲染，自动化时需保持窗口置前 |
| 真实广告（激励视频/插屏） | 未接入（无广告位 ID、未开通流量主）；广告复活、结算翻倍、广告抽、副本次数 +1、符潮 +1、宝箱再领在 UI 上均明确不可用或提示需开通；未使用 Mock 广告混入正式奖励 |
| Java 后端 / 云存档 / 全服榜 | 未实现；每日符潮仅本机记录与个人最佳，界面已标注 |
| 微信好友/群榜（开放数据域） | 未实现 |
| 每日/每周任务、新手目标、周常全部条件的完整端到端点击验证 | 逻辑层单测覆盖全部条件与重置；UI 层已验证签到、成就页展示与主线/符潮/副本/强化流程，未逐条构造全部任务条件做浏览器点击 |
| 精英/Boss 以外的长线平衡与 21–30 关手感 | 30 关均通过自动模拟（按章节配置局外加成）；无真人试玩数据 |
| 单位/怪物美术 | 使用矢量几何形象（形状/配色区分）；大厅背景、章节沙盘、头像、UI 图标与子页面背景已接入；未逐单位生成独立立绘/动画，无音频 |
| 资源加载失败降级 | 资源缺失时自动回退到程序绘制背景/文字按钮（已实现 fallback）；微信模拟器首次打开新包时资源重载需要数秒，期间显示文字/兜底背景，加载完成后自动重建大厅 |
| 音频听感与真机播放 | BGM/音效为程序化合成原创素材（无版权采样），已在 Web 无头 Chrome（`playing:true`、18 个 Clip 加载、点击/战斗事件触发）与微信模拟器（资源随包加载、运行无报错）验证；**未做真人听感评审、真机扬声器/耳机音质与延迟测试**。浏览器自动播放策略下 BGM 在首次触摸时启动；微信真机后台切前台/静音键行为未测 |
| gpt-image-2 / Nano Banana 3 生图限制 | `gpt-image-2`（ApexApi 自营生图中转，余额 17.54 USD）持续返回 **HTTP 502 上游异常**（15+ 轮、60+ 次重试）；`opencode/gemini-nano-banana-3#high` / `gemini-nano-banana-3` 返回“本地区不可用”；`opencode/seedream-5.5` 需开启付费训练数据授权。本轮大厅/沙盘/UI 素材实际使用同系列可用的 **`opencode/gemini-nano-banana-2.1#high`** 生成（26 张透明 PNG 约 0.21 MB，3 张沙盘 + 2 张背景约 0.36 MiB），上一版 `muse-image-2.0` 回退素材归档在 `marketing/imagegen/ui/muse_fallback/`；提示词、生成记录与替换方法见 `docs/acceptance/art-prompts.md` |

## 5. 如何运行

```powershell
npm test
# 浏览器预览（已构建）
python -m http.server 8000 --directory build/web-mobile
# 重新构建
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/web-mobile.json"
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/wechatgame.json"
python tools/check_wechat_build.py
# 微信开发者工具：导入 build/wechatgame（类型：小游戏）
# 当前使用接口测试号 wx2ba257e7978a49e3（仅本地模拟器调试）；正式发布前替换为已备案小游戏 AppID
# 若首次打开窗口立刻关闭：删除 build/wechatgame/project.config.json 的 condition 字段或清理项目缓存后重开
# 模拟器自动化时保持窗口在前台/置顶（遮挡时开发者工具会暂停渲染）
```

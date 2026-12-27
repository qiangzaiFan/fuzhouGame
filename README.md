# 符符大作战（Cocos Creator 3.8.8 · 可玩版本）

国风符箓守阵轻肉鸽微信小游戏。策划案见 [`符符大作战_游戏策划案_V2.0.md`](./符符大作战_游戏策划案_V2.0.md)，验收记录见 [`docs/acceptance-report.md`](./docs/acceptance-report.md)。

当前状态：**纯 IAA 可玩版本（逻辑单测、Web 与微信开发者工具模拟器均验证通过；未接入真实广告位与后端）**。无任何充值、商城或付费入口。

## 已实现

- **核心战斗**：6 主修（散羽符箭/凝霜符/焚炎符/奔雷符/镇符台/符灵卫）、8 本体、8 蜕变、6 合成形态（羽星归路符/寒星贯天符/星火燎天符/惊雷引星符/阵台同契符/灵阵环绕符）
- **30 关主线**（3 章 × 10）：1–10 关 6 波、11–30 关 8 波；第 3 波精英三选二、末波 Boss；4 种普通怪、4 种精英、3 个 Boss 原型（50% 血量二阶段生成可击破核心）
- **操作**：自动纸符；轻点敌人集火（+10% 易伤、死亡自动转移并至少保留 2 秒）；轻点蓄力/预警目标「定符」（前摇 +1 秒、+15% 易伤）；万符迸发默认智能自动，可切手动点按/拖拽选区（5 种主修分支）
- **选卡与构筑**：保底链（主修核心 ×3 → 搭档 → 合成卡）、每局免费刷新 1 次（保留保障卡）、通用/契劲词条 10 张、符诀行为卡 4 张、连续选卡合并
- **常驻模式**：每日符潮（日期种子、3 主修轮换、公平模式不读局外加成、每日 1 次免费、首通奖励每日幂等）、2 个材料副本（3 波，每日各 3 次免费）
- **局外养成**：符器（6 部位 × 6 品质、强化、3 合 1 升品）、技能修炼（8 本体 1–20 级）、天赋（6×5 阶，免费重置全额返还）、图鉴（33 条，上限 +8% 全符伤害）、符匣（概率公示、10/80 抽保底、游戏内符玉抽取）
- **留存**：7 日签到、新手 7 日目标、每日 5 任务、每周 3 任务、10 项成就、免费宝箱（4 小时）、离线收益（8 小时封顶）、每日扫荡
- **界面**：手游大厅式主页（顶部头像/战力/资源栏、左右各 4 个图标功能栏、章节页签、中央浮岛沙盘 + 左右切换关卡、章节进度卡、金色开始按钮、底部 5 项导航）、30 关选关、6 主修纹章选择（含首关二选一）、战斗 HUD、选卡/暂停/结算（近失信息与奖励明细）、各养成界面
- **字体**：全局系统字体加粗（`isBold`）、墨色加深、小字下限 10px；保证浅色纸面上小字与战斗 HUD 清晰
- **音效与动效**：原创程序合成的国风 BGM（大厅/菜单 `bgm_home.mp3` 32.7s 循环、战斗 `bgm_battle.mp3` 17.1s 循环）与 16 个音效（点击、选卡、拒绝提示、命中、暴击、击杀、精英/核心击破、受伤、定符、万符迸发、Boss 二阶段/来袭、波次、奖励、胜利、失败）；点击/按钮带缩放回弹 + 金墨扩散 + 火花粒子，弹窗/选卡/结算面板弹入动效。全部由 `tools/generate_audio.py` 合成，无外部版权素材
- **美术**：`assets/resources/art/` 含大厅背景 `lobby_bg.jpg`、三章浮岛沙盘 `stage_ch1..3.jpg`、子页面背景 `menu_bg.jpg`、战斗背景、符匣插画与兜底主视觉；`assets/resources/ui/` 含 26 张透明 UI PNG（12 导航/3 功能/头像/4 资源/6 主修纹章）；生成记录与提示词见 `docs/acceptance/art-prompts.md`；单位/怪物暂为矢量几何形象
- **AI 生图与模型说明**：本轮大厅、沙盘、UI 素材由 **Gemini Nano Banana 2.1 high**（`opencode/gemini-nano-banana-2.1#high`，`tools.generate_image`）生成。用户指定的 `gpt-image-2`（ApexApi 自营生图中转）当时持续 502 上游异常；`opencode/gemini-nano-banana-3#high` 与 `gemini-nano-banana-3` 提示“本地区不可用”，故选用同系列可用的最高档 2.1 high。提示词全部保存在 `marketing/imagegen/ui/prompts/`，重生成/替换方法见 `docs/acceptance/art-prompts.md`；上一版 `muse-image-2.0` 回退素材归档在 `marketing/imagegen/ui/muse_fallback/`

## 未接入（需外部条件）

- **真实广告位**：未配置流量主广告位 ID，激励视频复活/刷新/翻倍/广告抽等在界面中明确不可用或提示“需开通广告位”；未用 Mock 广告发正式奖励
- **Java 8 后端**：登录、云存档、全服榜、远程配置未实现；每日符潮仅本机记录最佳
- **微信开放数据域好友/群榜**：未实现
- **微信 AppID**：`build-config/wechatgame.json` 当前使用开发用接口测试号 `wx2ba257e7978a49e3`（本机新版微信开发者工具不接受 `touristappid`）；正式上传/体验版前需替换为已备案小游戏 AppID

## 目录

| 路径 | 说明 |
| --- | --- |
| `assets/scripts/GameCore.ts` | 纯 TS 核心玩法（战斗、6 主修/30 关/模式/选卡/存档），可在 Node 中直接测试 |
| `assets/scripts/MetaCore.ts` | 纯 TS 局外系统（符器/修炼/天赋/图鉴/符匣/签到/任务/成就/符潮/副本/经济） |
| `assets/scripts/FufuGame.ts` | Cocos 组件：运行时界面、战斗绘制、输入与流程 |
| `assets/scenes/Main.scene` | 唯一场景（Canvas + 摄像机 + `FufuGame`） |
| `assets/resources/art/` | 大厅背景、三章浮岛沙盘、子页面背景、战斗背景、符匣插画、兜底主视觉（resources bundle） |
| `assets/resources/ui/` | 26 张透明 UI PNG：12 导航、3 功能、头像、4 资源、6 主修纹章（resources bundle） |
| `assets/resources/audio/` | 2 首循环 BGM + 16 个音效（约 0.5 MB，`resources/audio`） |
| `marketing/imagegen/ui/` | Nano Banana 2.1 high 生图原件、提示词、切图预览、`source.json`/`ui-assets.json` 与 `muse_fallback/` 归档 |
| `tools/generate_audio.py` | 程序化原创 BGM/音效合成脚本（numpy；BGM 由 ffmpeg 转 MP3） |
| `tools/prepare_ui_art.py` | UI 图集抠图/切图/量化脚本（优先 `.png`，回退 `.webp`） |
| `tests/core.test.cjs`、`tests/meta.test.cjs` | 28 项逻辑测试（`npm test`） |
| `tools/check_wechat_build.py` | 微信构建产物静态检查（包体/入口/合规/资源） |
| `docs/acceptance-report.md`、`docs/acceptance/` | 验收报告、截图与美术提示词记录 |
| `build-config/` | `web-mobile.json`、`wechatgame.json` |
| `build/`、`library/`、`temp/`、`profiles/` | Cocos 生成目录（已忽略） |

## 运行与测试

```powershell
# 逻辑测试（Node 24+，原生 TypeScript 支持）
npm test

# 浏览器预览已构建产物
python -m http.server 8000 --directory build/web-mobile

# Cocos 命令行构建（构建完成后如进程残留需结束 CocosCreator.exe）
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/web-mobile.json"
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/wechatgame.json"
python tools/check_wechat_build.py
# 重新合成原创 BGM / 音效（需 numpy + ffmpeg）
python tools/generate_audio.py
```

- 微信开发者工具：导入 `build/wechatgame`，类型选择「小游戏」，当前测试号可直接预览/真机调试；正式发布替换真实 AppID。若首次打开即关闭，删除 `build/wechatgame/project.config.json` 中的 `condition` 字段或清理项目缓存；自动化时保持模拟器窗口在前台。
- 验收记录：`docs/acceptance-report.md`；微信模拟器截图见 `docs/acceptance/wechat-simulator/`；音频与动效设计见 `docs/acceptance/audio-design.md`。
- 玩家流程：启动即进入大厅主页（顶部头像/资源栏，左侧符匣/符器/技能修炼/天赋，右侧免费宝箱/图鉴/成就/设置，中间章节沙盘可左右切换关卡，金色开始游戏按钮，底部主厅/主线/符潮/副本/任务）。点击开始游戏或沙盘 → 主修选择 → 战斗；战斗中点选敌人集火、对蓄力预警目标定符，底部可切换自动/手动大招（手动按住拖入战斗区松手施放）。

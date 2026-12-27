# 《符符大作战》M2 可玩版本验收报告

- 日期：2026-12-27
- 工程：`fuzhou-chuangguan`（Cocos Creator 3.8.8 + TypeScript，微信小游戏竖屏 400×712）
- 依据：`符符大作战_游戏策划案_V2.0.md`（M0 工程骨架 + M1 核心切片之后扩展到 M2 可玩版本）
- 结论：**本地开发与自动化验收通过**；微信开发者工具模拟器、真机、真实广告位与后端未在本机验证（详见「未覆盖项」）。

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
| 界面 | 主视觉首页、大厅、30 关章节选关、主修选择（首关二选一/其余六选一）、战斗 HUD、选卡面板（3/4 候选）、暂停、结算（近失信息 + 奖励明细）、每日符潮、材料副本、符匣、符器、技能修炼、天赋、图册（图鉴）、签到与任务/目标/成就 |
| 美术资产 | AI 生成并接入工程的首页主视觉 `assets/resources/art/home_key.jpg`、战斗背景 `assets/resources/art/battle_bg.jpg`、符匣插画 `assets/resources/art/box_art.jpg`、图标 `marketing/icon.png`；提示词记录见 `docs/acceptance/art-prompts.md`；单位/怪物仍为可读的矢量几何占位形象 |
| 存储 | 本机存档（`wx`/浏览器本地存储）：主线最佳记录 `fufu-dazuo-zhan-v1`、局外数据 `fufu-dazuo-zhan-meta-v2`，带版本归一化与非法值兜底 |
| 纯 IAA 边界 | 无充值/商城/付费入口；页面明确提示广告位未开通；`adRewardStatus` 仅返回可用性，不伪造广告奖励 |

## 2. 验证环境

- Windows，Node.js v24.18.0，Python 3.12.10
- Cocos Creator 3.8.8（`C:\Users\Administrator\AppData\Local\CodexTools\CocosCreator-3.8.8\editor\CocosCreator.exe`）
- 浏览器验收：Chrome + Playwright（headless，SwiftShader WebGL），本地静态服务
- 未安装微信开发者工具（`C:\Program Files (x86)\Tencent` 下无 `微信web开发者工具/cli.bat`），因此未做微信模拟器与真机运行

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

多尺寸：360×640（小屏）、390×844（长屏）、768×1024（平板）下完成首页→大厅→选关→主修选择→进入战斗并正常渲染/命中测试，无报错。平板采用高度适配、背景等比铺满。

截图证据（`docs/acceptance/screenshots/`，共 24 张）：

- `01-home.jpg`、`02-hub.jpg`、`03-signin.jpg`、`04-signin-toast.jpg`、`05-achievements.jpg`
- `06-levels.jpg`、`07-mains6.jpg`、`08-battle-start.jpg`、`09-battle-mid.jpg`、`10-card-pick.jpg`、`11-result-level1.jpg`
- `12-daily-tide.jpg`、`13-daily-tide-result.jpg`、`14-dungeons.jpg`、`15-dungeon-result.jpg`
- `16-box.jpg`、`17-box-draw-toast.jpg`、`18-artifacts.jpg`、`19-cultivation.jpg`、`20-talents.jpg`、`21-codex.jpg`
- `22-tablet-home.jpg`、`23-tablet-battle-pick.jpg`、`24-small-hub.jpg`

### 3.3 微信小游戏构建静态检查

构建：`configPath=./build-config/wechatgame.json`，成功生成 `build/wechatgame`。
检查：`python tools/check_wechat_build.py` → `"ok": true`

- 引擎：3.8.8；启动场景 `db://assets/scenes/Main.scene`；bundles：`internal`、`resources`、`main`
- `game.json`：`deviceOrientation: portrait`；`project.config.json`：`compileType: game`、`projectname: fufu-game`
- 主包体积：**2,526,269 字节 ≈ 2.41 MiB**（含 3 张美术资源约 0.6 MB；< 4 MiB 限制）
- 产物包含 `FufuGame`、`MetaCore` 逻辑与 `assets/resources` 三张美术资源
- 未发现支付/内购 API（`requestPayment`/`requestVirtualPayment`）、广告 API（`createRewardedVideoAd`/`createInterstitialAd`）或网络请求调用
- 占位项：`appid = touristappid`（导入微信开发者工具或上传前需替换为已备案小游戏 AppID）

## 4. 未覆盖项与已知限制

| 项目 | 状态与影响 |
| --- | --- |
| 微信开发者工具模拟器 | 本机未安装，未验证微信运行时启动、存储 API、生命周期；仅完成 wechatgame 构建与静态检查 |
| 真机测试（性能/帧率/包体/触控） | 未做，不报告帧率数字 |
| 真实广告（激励视频/插屏） | 未接入（无广告位 ID、未开通流量主）；广告复活、结算翻倍、广告抽、副本次数 +1、符潮 +1、宝箱再领在 UI 上均明确不可用或提示需开通；未使用 Mock 广告混入正式奖励 |
| Java 后端 / 云存档 / 全服榜 | 未实现；每日符潮仅本机记录与个人最佳，界面已标注 |
| 微信好友/群榜（开放数据域） | 未实现 |
| 每日/每周任务、新手目标、周常全部条件的完整端到端点击验证 | 逻辑层单测覆盖全部条件与重置；UI 层已验证签到、成就页展示与主线/符潮/副本/强化流程，未逐条构造全部任务条件做浏览器点击 |
| 精英/Boss 以外的长线平衡与 21–30 关手感 | 30 关均通过自动模拟（按章节配置局外加成）；无真人试玩数据 |
| 单位/怪物美术 | 使用矢量几何形象（形状/配色区分）；生图主视觉与战斗背景已接入；未逐单位生成独立立绘/动画，无音频 |
| 资源加载失败降级 | 资源缺失时自动回退到程序绘制背景（已实现 fallback）；未在断网/缺资源场景单独做自动化用例 |

## 5. 如何运行

```powershell
npm test
# 浏览器预览（已构建）
python -m http.server 8000 --directory build/web-mobile
# 重新构建
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/web-mobile.json"
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/wechatgame.json"
python tools/check_wechat_build.py
# 微信开发者工具：导入 build/wechatgame（类型：小游戏），将 appid 替换为真实 AppID
```

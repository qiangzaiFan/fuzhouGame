# 符符大作战（Cocos Creator 3.8.8 · M1 原型）

国风符箓守阵轻肉鸽微信小游戏。完整策划案见 [`符符大作战_游戏策划案_V2.0.md`](./符符大作战_游戏策划案_V2.0.md)。

当前进度：**M0 工程骨架 + M1 核心可玩垂直切片**（纯 IAA，无任何充值/付费入口；未接入广告与后端）。

## M1 已实现

- **2 主修**：散羽符箭（飞引）、镇符台（召灵），含核心 3 层蜕变（裂空千羽符 / 双阙镇妖台）
- **搭档与合成**：贯星符矢 / 封灵法阵（核心 3 层蜕变），领取合成卡后合并为羽星归路符 / 阵台同契符
- **5 关**（6 波制）：第 3 波精英（三选二）、第 6 波 Boss 碎符聚魇（50% 进入二阶段并生成可击破聚符核）
- **选卡与保底**：符珠预算 6/8/10/12/14 与阈值 3/7/11/16/21/27/33/40/47；每局 15 次选卡；主修核心 → 搭档 → 合成的保底链；每局免费刷新 1 次（保留保障卡）
- **主动操作**：轻点敌人集火（目标易伤 +10%，目标死亡自动转移并至少保留 2 秒）；轻点蓄力/预警目标“定符”（前摇 +1 秒、易伤 +15% 持续 3 秒，Boss 每 10 秒 1 次）
- **万符迸发**：默认智能自动，可切换手动点按（推荐点）或按住拖入战斗区松手施放；散羽系【万符·归羽】、召灵系【万符·镇妖】
- **词条**：通用/契劲数值词条 10 张（5 层）+ 符诀行为卡 4 张（连引诀、定符阵、余威诀、回羽诀）
- **关卡进度**：本机存档（`sys.localStorage` / 微信小游戏本地存储），通关解锁下一关
- **Boss 二阶段**：50% 生命触发【碎符·聚核】，集火击破聚符核可阻止齐射

M2 起再做：局外养成（符器/修炼/天赋/图鉴/符匣）、每日符潮、材料副本、广告位与频控、Java 8 后端、素材替换为国风美术。

## 目录

| 路径 | 说明 |
| --- | --- |
| `assets/scripts/GameCore.ts` | 纯 TS 玩法模拟层（无 Cocos 依赖，可在 Node 中直接测试） |
| `assets/scripts/FufuGame.ts` | Cocos 组件：运行时绘制战斗、HUD、选卡/暂停/结算与菜单 |
| `assets/scenes/Main.scene` | 唯一场景（Canvas + 摄像机 + `FufuGame` 组件） |
| `tests/core.test.cjs` | 核心规则测试（保底链、15 次选卡、Boss 二阶段、集火/定符等） |
| `build-config/` | `web-mobile.json` 与 `wechatgame.json` 构建配置 |
| `build/`、`library/`、`temp/`、`profiles/` | Cocos 生成目录（已在 `.gitignore` 中忽略） |

## 运行与测试

```powershell
# 核心逻辑单元测试（Node 24+ 原生 TS 支持）
npm test

# 用 Cocos Creator 3.8.8 打开本目录，运行 assets/scenes/Main.scene 预览
# 或命令行构建：
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/web-mobile.json"
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/wechatgame.json"
```

- 网页预览：`python -m http.server 8000 --directory build/web-mobile`
- 微信开发者工具：导入 `build/wechatgame`，类型选择「小游戏」（`build-config/wechatgame.json` 当前使用 `touristappid` 占位，正式接入时替换）
- 构建完成后命令行进程可能残留，必要时结束 `CocosCreator.exe` 进程。

## 操作说明（原型阶段）

- 菜单：开始游戏 → 选择关卡 → 选择主修
- 战斗：自动普攻；轻点敌人集火；轻点预警中的敌人定符；底部「自动:开/关」切换大招模式；手动模式下点按大招在推荐点释放，按住拖入战斗区松手释放，拖回取消
- 结算：通关自动解锁下一关；失败界面显示到达波数 / Boss 剩余生命 % / 蜕变与合成进度，可一键再来一局

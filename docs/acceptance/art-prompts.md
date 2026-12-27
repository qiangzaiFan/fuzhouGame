# 美术资产与生成记录

## 1. 主视觉与图标（首版）

生成方式：内部生图工具 `tools.generate_image`（模型标识 `opencode/muse-image-2.0`），2026-12-27。
所有图片均为 AI 生成资产；正式上线前需按《符符大作战_游戏策划案_V2.0.md》第 11.4 节保留人工复核与授权记录。

| 文件 | 用途 | 提示词摘要 | 原始尺寸 | 工程处理 |
| --- | --- | --- | --- | --- |
| `assets/resources/art/home_key.jpg` | 首版首页主视觉（现为大厅背景加载失败时的兜底） | 国风符箓主题竖屏主视觉：Q版三头身小符师站朱砂符阵中央施符，宣纸米黄底，朱砂/墨/玉青/金点缀，远山祥云，明亮干净，无文字 | 768×1360 webp | 等比裁切至 800×1424，JPEG q86 |
| `assets/resources/art/battle_bg.jpg` | 战斗背景 | 国风宣纸卷轴竖屏背景：淡墨远山、祥云、卷轴纹理，底部中央朱砂符阵圆台，低对比度留白，无角色无文字 | 768×1360 webp | 等比裁切至 800×1424，JPEG q84 |
| `assets/resources/art/box_art.jpg` | 符匣界面插画 | 国风奇幻符匣宝箱：朱砂红漆木匣、金色符箓封条与玉饰、飘浮符纸与微光，宣纸米黄底，无文字无人物 | 1024×1024 webp | 裁切 600×600，JPEG q88 |
| `marketing/icon.png` | 小游戏图标/宣传 | Q版国风小符师持发光符箓，朱砂红与金色符阵纹、玉青云纹，高对比，无文字 | 1024×1024 webp | 裁切 512×512 PNG |

## 2. 大厅重构 UI 素材与章节沙盘（本轮）

目标与模型尝试记录（2026-12-27）：

1. **gpt-image-2（ApexApi 自营 GPT 生图中转）**：`https://api.apexapi.roixw.com/v1`（CC Switch provider `ApexApi【自营】GPT-生图-全部0.025/张`，余额 17.54 USD）对 `gpt-image-2` / `2.5-*` / `2.6-*` 全部返回 **HTTP 502 `upstream_error`（上游服务暂时异常）**；约 15 轮、60 次重试均未恢复。
2. **Gemini Nano Banana 3（high）**：按要求尝试 `opencode/gemini-nano-banana-3#high`（以及无 variant 的 `opencode/gemini-nano-banana-3`），均返回 `This model is not available in your country`。
3. **实际使用**：同系列当前环境可用的最高档 **`opencode/gemini-nano-banana-2.1#high`**（Gemini Nano Banana 2.1，高画质档），通过 `tools.generate_image` 生成全部 8 张源图。`opencode/seedream-5.5` 因需开启“允许付费端点使用请求训练”未采用；`grok-imagine-image-2.0`、`minimax-h3-image` 探测可用但未选为主力。
4. 上一版 `opencode/muse-image-2.0` UI 回退素材归档在 `marketing/imagegen/ui/muse_fallback/`（git 历史中保留）。

生成记录与提示词（模型：`opencode/gemini-nano-banana-2.1#high`，`tools.generate_image`，2K 档）：

| 源图（`marketing/imagegen/ui/`） | 提示词文件 | 原始尺寸 | 输出与用途 |
| --- | --- | --- | --- |
| `ui_icons_atlas.jpg` | `prompts/ui_icons_atlas.txt` | 2048×2048（4×4 网格，平铺纯品红底） | 16 张透明图标 PNG：12 大厅/导航图标（`icon_levels/daily/dungeon/box/artifact/cultivation/talent/codex/signin/home/chest/ach`）+ 3 功能图标（`icon_help/settings/start`）+ 圆形头像 `avatar_master`；144×144（头像 192×192） |
| `school_emblems_atlas.jpg` | `prompts/school_emblems_atlas.txt` | 2528×1696（3×2 网格，纯品红底） | 6 个主修纹章：`school_shoot_01..04.png`、`school_summon_01..02.png`，240×240 |
| `resource_icons_atlas.jpg` | `prompts/resource_icons_atlas.txt` | 2048×2048（2×2 网格，纯品红底） | 4 个资源图标：`res_coin/jade/mat/book.png`，112×112 |
| `lobby_bg.jpg` | `prompts/lobby_bg.txt` | 1696×2528 | `assets/resources/art/lobby_bg.jpg`，800×1424 JPEG q84（103,301 字节）：大厅深色木框/灯笼背景 |
| `menu_bg.jpg` | `prompts/menu_bg.txt` | 1696×2528 | `assets/resources/art/menu_bg.jpg`，800×1424 JPEG q86（104,410 字节）：子页面浅色庭院背景 |
| `stage_ch1.jpg` | `prompts/stage_ch1.txt` | 1856×2304 | `assets/resources/art/stage_ch1.jpg`，480×600 JPEG q84（53,249 字节）：第 1 章「符墟入口」浮岛沙盘 |
| `stage_ch2.jpg` | `prompts/stage_ch2.txt` | 1856×2304 | `assets/resources/art/stage_ch2.jpg`，480×600 JPEG q84（67,434 字节）：第 2 章「旧符街」浮岛沙盘 |
| `stage_ch3.jpg` | `prompts/stage_ch3.txt` | 1856×2304 | `assets/resources/art/stage_ch3.jpg`，480×600 JPEG q84（52,566 字节）：第 3 章「残印深庭」浮岛沙盘 |

处理脚本：`tools/prepare_ui_art.py`

- 品红底抠图：按单元格边缘估算实际底色，再按“品红主导度”做软过渡 alpha、去溢色，按 alpha 包围盒裁切、补正方形、LANCZOS 缩放，最后量化到 128 色（保留 alpha）。26 张透明 PNG 合计仅 **211,230 字节**。
- 背景/沙盘：居中裁切到目标比例（800×1424 或 480×600）后输出优化 JPEG。
- 切图总览：`preview_ui_icons.jpg`、`preview_school_emblems.jpg`、`preview_resources.jpg`；清单与字节数：`ui-assets.json`；生成/失败记录与回退归档说明：`source.json`。

### 游戏内接入位置（`assets/scripts/FufuGame.ts`）

主页重做为手游大厅式布局（参考用户提供的手游大厅截图结构）：

- **顶部信息栏**：圆形头像 + 「小符师」+ 战力；右侧 4 项资源图标与数值（金币/符玉/符器材料/技能书）。
- **左侧 / 右侧功能栏**：各 4 个带图标的纸牌按钮——左侧：符匣、符器、技能修炼、天赋；右侧：免费宝箱（可领红点）、图鉴、成就、设置。
- **章节页签**：第 1/2/3 章，未解锁章节提示解锁条件。
- **中央章节沙盘**：章节浮岛插画（`stage_ch1..3`）、关卡名牌（关卡名 + 提示）、左右箭头切换章节内关卡、状态条（最佳时间/未通关/未解锁）。
- **章节进度卡**：三章 `x/10` 进度，可点击切换章节。
- **开始按钮**：金色大按钮 + `icon_start` 图标 + 当前关卡/通关进度提示。
- **底部导航栏**：主厅、主线、符潮、副本、任务（签到可领红点）。
- 子页面（选关、主修选择、符匣、天赋等）统一使用 `menu_bg.jpg`（低对比庭院）；主修选择卡片显示 6 主修纹章。
- 高屏（如 390×844）底栏贴可视底边、中间内容下移，顶栏保持在微信胶囊下方安全区；平板按高度适配居中。
- 所有资源加载失败或未加载完成时自动回退到文字/程序绘制兜底，不影响玩法与点击区域。

### 替换 / 重生成源图

- 若要用 **Nano Banana 3（high）** 或其他 opencode 生图模型重生成：用 `tools.generate_image` 指定对应 `opencode/...` 模型与 `marketing/imagegen/ui/prompts/*.txt` 提示词，覆盖同名 `.jpg`/`.png` 源图后运行 `python tools/prepare_ui_art.py`，再重新构建 web/wechat。
- 若 ApexApi 的 `gpt-image-2` 中转恢复，可用 imagegen CLI 生成同名 `.png` 覆盖（脚本会优先读取 `.png`）：

```powershell
$env:OPENAI_API_KEY = '<ApexApi GPT 生图 Key>'
$env:OPENAI_BASE_URL = 'https://api.apexapi.roixw.com/v1'
$gen = "$env:USERPROFILE\.codex\skills\.system\imagegen\scripts\image_gen.py"
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/lobby_bg.txt --size 1024x1536 --quality high --out marketing/imagegen/ui/lobby_bg.png
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/ui_icons_atlas.txt --size 1536x1152 --quality high --out marketing/imagegen/ui/ui_icons_atlas.png
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/school_emblems_atlas.txt --size 1536x1024 --quality high --out marketing/imagegen/ui/school_emblems_atlas.png
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/resource_icons_atlas.txt --size 1024x1024 --quality high --out marketing/imagegen/ui/resource_icons_atlas.png
# menu_bg / stage_ch1..3 同理
python tools/prepare_ui_art.py
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/web-mobile.json"
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/wechatgame.json"
```

说明：

- 生图结果中符纸/卷轴/石碑上的类文字笔画属于装饰视觉，不构成可读文案。
- 战斗单位、怪物、精英、Boss 与子弹特效仍由 Cocos `Graphics` 矢量绘制（按策划案以形状 + 配色区分），未替换为独立立绘。
- 若生图不可用或资源加载失败，游戏自动回退到程序绘制背景与文字按钮，玩法不受影响。

# 美术资产与生成记录

## 1. 主视觉与图标（首版）

生成方式：内部生图工具 `tools.generate_image`（模型标识 `opencode/muse-image-2.0`），2026-12-27。
所有图片均为 AI 生成资产；正式上线前需按《符符大作战_游戏策划案_V2.0.md》第 11.4 节保留人工复核与授权记录。

| 文件 | 用途 | 提示词摘要 | 原始尺寸 | 工程处理 |
| --- | --- | --- | --- | --- |
| `assets/resources/art/home_key.jpg` | 首页主视觉 | 国风符箓主题竖屏主视觉：Q版三头身小符师站朱砂符阵中央施符，宣纸米黄底，朱砂/墨/玉青/金点缀，远山祥云，明亮干净，无文字 | 768×1360 webp | 等比裁切至 800×1424，JPEG q86 |
| `assets/resources/art/battle_bg.jpg` | 战斗背景 | 国风宣纸卷轴竖屏背景：淡墨远山、祥云、卷轴纹理，底部中央朱砂符阵圆台，低对比度留白，无角色无文字 | 768×1360 webp | 等比裁切至 800×1424，JPEG q84 |
| `assets/resources/art/box_art.jpg` | 符匣界面插画 | 国风奇幻符匣宝箱：朱砂红漆木匣、金色符箓封条与玉饰、飘浮符纸与微光，宣纸米黄底，无文字无人物 | 1024×1024 webp | 裁切 600×600，JPEG q88 |
| `marketing/icon.png` | 小游戏图标/宣传 | Q版国风小符师持发光符箓，朱砂红与金色符阵纹、玉青云纹，高对比，无文字 | 1024×1024 webp | 裁切 512×512 PNG |

## 2. UI 图标、主修纹章与菜单背景（本次新增）

目标生成方式为 **gpt-image-2**（ApexApi 自营 GPT 生图接口，CC Switch provider：`ApexApi【自营】GPT-生图-全部0.025/张`，`https://api.apexapi.roixw.com/v1`，imagegen CLI）。
实际生成时（2026-12-27 18:15–18:29）该中转的 `gpt-image-2`、`gpt-image-2.5-flare/sunburst`、`gpt-image-2.6-flare/sunburst` 全部返回 **HTTP 502 `upstream_error`（上游服务暂时异常，请重新发起请求）**；账户余额 17.54 USD 与 `/v1/models` 正常，约 15 轮 / 60 次重试均未恢复（OpenAI SDK、curl、主站与国内隧道入口结果一致）。
因此本批 UI 素材**改用备用模型 `opencode/muse-image-2.0`（`tools.generate_image`）按同一套 gpt-image-2 提示词生成**，并保留全部提示词、原始图、切图脚本与重生成步骤；中转恢复后可用 gpt-image-2 重新生成同名 `.png` 并运行 `tools/prepare_ui_art.py` 无损替换（脚本优先读取 `.png`，当前回退素材为同名 `.webp`）。

生成记录与提示词：

| 源图（`marketing/imagegen/ui/`） | 实际模型 | 提示词文件 | 原始尺寸 | 切图输出 |
| --- | --- | --- | --- | --- |
| `ui_icons_atlas.webp` | `opencode/muse-image-2.0` | `prompts/ui_icons_atlas.txt` | 2368×1776（4×3 网格，平铺品红底） | 12 个导航图标：`icon_levels/daily/dungeon/box/artifact/cultivation/talent/codex/signin/home/chest/ach.png`，144×144 |
| `school_emblems_atlas.webp` | `opencode/muse-image-2.0` | `prompts/school_emblems_atlas.txt` | 2512×1680（3×2 网格，平铺品红底） | 6 个主修纹章：`school_shoot_01..04.png`、`school_summon_01..02.png`，240×240 |
| `resource_icons_atlas.webp` | `opencode/muse-image-2.0` | `prompts/resource_icons_atlas.txt` | 2048×2048（2×2 网格，平铺品红底） | 4 个资源图标：`res_coin/jade/mat/book.png`，112×112 |
| `menu_bg.webp` | `opencode/muse-image-2.0` | `prompts/menu_bg.txt` | 1680×2512 | `assets/resources/art/menu_bg.jpg`，裁切 800×1424，JPEG q86（163,682 字节） |

处理脚本：`tools/prepare_ui_art.py`

- 品红底抠图：按单元格边缘估算底色（三张图的品红底各不相同），按“品红主导度”做软过渡 alpha、去除底色溢色，再按 alpha 包围盒裁切、补正方形、LANCZOS 缩放。
- 体积控制：22 张透明 PNG 量化到 128 色（保留 alpha），合计 215,263 字节；远低于原图 2.7 MB。切图总览见 `preview_ui_icons.jpg`、`preview_school_emblems.jpg`、`preview_resources.jpg`。
- 记录文件：`marketing/imagegen/ui/source.json`（实际模型、失败原因、重生成步骤）、`marketing/imagegen/ui/ui-assets.json`（切图清单与字节数）。

游戏内接入位置（`assets/scripts/FufuGame.ts`）：

- 大厅：10 个入口按钮 + 免费宝箱使用导航图标；顶部资源栏使用金币/符玉/符器材料/技能书图标与数值。
- 主修选择：6 主修（及首关二选一教学）卡片显示对应主修纹章。
- 所有非首页/非战斗界面：使用 `menu_bg.jpg` 作为低对比国风菜单背景（顶部/底部叠纸色渐层保证文字可读）。
- 资源加载失败或未加载完成时全部自动回退到原有矢量/文字界面，不影响玩法与点击区域。

### 用 gpt-image-2 重新生成（中转恢复后）

```powershell
# 1) 配置 ApexApi 自营 GPT 生图 Key（勿写入仓库）
$env:OPENAI_API_KEY = '<ApexApi GPT 生图 Key>'
$env:OPENAI_BASE_URL = 'https://api.apexapi.roixw.com/v1'
$gen = "$env:USERPROFILE\.codex\skills\.system\imagegen\scripts\image_gen.py"

# 2) 使用相同提示词生成 .png（若已有 .webp，脚本会自动优先使用 .png）
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/menu_bg.txt --size 1024x1536 --quality high --out marketing/imagegen/ui/menu_bg.png
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/ui_icons_atlas.txt --size 1536x1152 --quality high --out marketing/imagegen/ui/ui_icons_atlas.png
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/school_emblems_atlas.txt --size 1536x1024 --quality high --out marketing/imagegen/ui/school_emblems_atlas.png
python $gen generate --model gpt-image-2 --prompt-file marketing/imagegen/ui/prompts/resource_icons_atlas.txt --size 1024x1024 --quality high --out marketing/imagegen/ui/resource_icons_atlas.png

# 3) 重新切图并构建（Cocos Creator 3.8.8）
python tools/prepare_ui_art.py
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/web-mobile.json"
CocosCreator.exe --project <工程绝对路径> --build "configPath=./build-config/wechatgame.json"
```

说明：

- 生图结果中符纸/卷轴上的类文字笔画属于装饰视觉，不构成可读文案；ui_icons_atlas 第 9 个日历卷轴含网格/笔触，属装饰。
- 战斗单位、怪物、精英、Boss 与子弹特效仍由 Cocos `Graphics` 矢量绘制（按策划案以形状 + 配色区分），未替换为独立立绘。
- 若生图不可用或资源加载失败，游戏自动回退到纸色/远山背景与纯文字按钮，玩法不受影响。

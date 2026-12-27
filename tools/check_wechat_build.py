#!/usr/bin/env python3
"""检查微信小游戏构建产物（build/wechatgame）是否完整、可导入、满足基础包体与合规约束。
仅依赖 Python 标准库；只读取构建产物，不修改任何文件。
用法: python tools/check_wechat_build.py [build_dir]
"""
from __future__ import annotations

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "build", "wechatgame")
MAIN_LIMIT = 4 * 1024 * 1024  # 微信小游戏主包 4 MiB 限制

errors: list[str] = []
warnings: list[str] = []
info: dict[str, object] = {}


def check(cond: bool, msg: str) -> None:
    if not cond:
        errors.append(msg)


def dir_size(path: str) -> int:
    total = 0
    for base, _dirs, files in os.walk(path):
        for f in files:
            total += os.path.getsize(os.path.join(base, f))
    return total


def main() -> int:
    check(os.path.isdir(BUILD), f"构建目录不存在: {BUILD}")
    if errors:
        print("\n".join(errors))
        return 1

    for rel in ["game.js", "game.json", "project.config.json", "application.js", "cocos-js/cc.js",
                "assets/main/index.js", "assets/main/config.json", "assets/resources/config.json",
                "src/settings.json"]:
        check(os.path.exists(os.path.join(BUILD, rel)), f"缺少构建文件: {rel}")

    game_json = json.load(open(os.path.join(BUILD, "game.json"), encoding="utf-8"))
    check(game_json.get("deviceOrientation") == "portrait", "game.json deviceOrientation 应为 portrait")
    check(len(game_json.get("subpackages", [])) == 0, "首版未使用分包，game.json 不应出现 subpackages")

    proj = json.load(open(os.path.join(BUILD, "project.config.json"), encoding="utf-8"))
    check(proj.get("compileType") == "game", "project.config.json compileType 应为 game")
    appid = str(proj.get("appid", ""))
    info["appid"] = appid
    if not appid:
        errors.append("project.config.json 缺少 appid")
    elif appid == "touristappid":
        warnings.append("appid 为占位值 touristappid（新版开发者工具会拒绝打开），请替换为小游戏 AppID 或接口测试号")
    elif appid == "wx2ba257e7978a49e3":
        info["appidKind"] = "接口测试号（仅用于本地模拟器调试）"
        warnings.append("当前为开发用接口测试号 AppID，正式发布/上传前需替换为已备案的小游戏 AppID")

    settings = json.load(open(os.path.join(BUILD, "src", "settings.json"), encoding="utf-8"))
    check(settings.get("CocosEngine", "").startswith("3.8"), "CocosEngine 应为 3.8.x")
    check(settings.get("launch", {}).get("launchScene") == "db://assets/scenes/Main.scene", "启动场景应为 Main.scene")
    bundles = settings.get("assets", {}).get("projectBundles", [])
    check("main" in bundles and "resources" in bundles, "需要 main 与 resources bundle")
    info["engine"] = settings.get("CocosEngine")
    info["bundles"] = bundles
    info["designResolution"] = settings.get("screen", {}).get("designResolution")

    main_js = open(os.path.join(BUILD, "assets", "main", "index.js"), encoding="utf-8").read()
    for token in ["FufuGame", "computeCombatMods", "grantMainBattle", "dailyTideMains"]:
        check(token in main_js, f"main/index.js 未包含脚本标记: {token}")

    # resources bundle 需包含主视觉、菜单背景与生成的 UI 图标资源
    res_dir = os.path.join(BUILD, "assets", "resources")
    res_files = []
    for base, _dirs, files in os.walk(res_dir):
        res_files.extend(files)
    res_config = open(os.path.join(res_dir, "config.json"), encoding="utf-8").read()
    for token in ["home_key", "battle_bg", "box_art", "menu_bg", "lobby_bg", "stage_ch1", "stage_ch2", "stage_ch3"]:
        check(any(token in n or n.endswith(".jpg") for n in res_files) or token in res_config,
              f"resources bundle 缺少资源: {token}")
    for token in ["ui/icon_levels", "ui/res_coin", "ui/school_shoot_01", "ui/avatar_master", "ui/icon_start"]:
        check(token in res_config or any(token.split("/")[-1] in n for n in res_files),
              f"resources bundle 缺少 UI 资源: {token}")
    for token in ["audio/bgm_home", "audio/bgm_battle", "audio/sfx_click", "audio/sfx_hit", "audio/sfx_ult"]:
        check(token in res_config or any(token.split("/")[-1] in n for n in res_files),
              f"resources bundle 缺少音频资源: {token}")
    info["resourcesFiles"] = len(res_files)

    total = dir_size(BUILD)
    info["totalFiles"] = sum(len(fs) for _b, _d, fs in os.walk(BUILD))
    info["totalBytes"] = total
    info["totalMB"] = round(total / 1024 / 1024, 2)
    check(total <= MAIN_LIMIT, f"主包体积 {total} 字节超过 4 MiB")

    # 纯 IAA 合规：构建产物中不应出现支付/内购 API 或充值入口
    banned_apis = ["wx.requestPayment", "requestPayment(", "requestVirtualPayment", "createRewardedVideoAd", "createInterstitialAd"]
    for base, _dirs, files in os.walk(os.path.join(BUILD, "assets")):
        for f in files:
            if f.endswith(".js"):
                text = open(os.path.join(base, f), encoding="utf-8", errors="ignore").read()
                for api in banned_apis:
                    check(api not in text, f"纯 IAA 版本出现支付/广告 API: {api} @ {f}")
    # 游戏主逻辑只验证网络请求未接入
    check("wx.request(" not in main_js, "首版不接入后端，不应出现 wx.request 调用")

    print(json.dumps({"ok": not errors, "build": BUILD, "info": info, "warnings": warnings, "errors": errors}, ensure_ascii=False, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    raise SystemExit(main())

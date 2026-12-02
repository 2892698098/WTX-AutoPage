# InspectStudio · 检测对照与交互报告工作台（WTX-AutoPage）

面向光学影像测量 / 闪测仪（WTX-SC / WTX-EC3020 / WTX-SPT）应用工程师的 **100% 本地离线** 桌面工作台，用于将 **客户图纸、测量软件实景图、`.jx` 闪测程序矢量层、多轮重复性数据表** 一站式对照标注，并一键导出单文件离线交互式 H5 检测报告。

## 核心特性

- **双屏 / 单图自适应对照工作台**：支持客户图纸（PDF / PNG / JPG）与测量实景图同步缩放、姿态旋转镜像、叠图透视、多测量面（正面 / 侧面 / 反面）切换与历史项目管理。
- **内置离线图纸 OCR**：集成纯本地 RapidOCR + PyMuPDF，无需联网即可提取 PDF / 图纸尺寸表与气泡编号并人工复核入库。
- **`.jx` 闪测程序矢量解析**：直接拖入闪测仪 `.jx` 文件自动还原圆、线段、角度矢量测量层，免去手工逐项打点。
- **48px 桌面悬浮收集条**：启动默认停靠屏幕右下角，跨窗口实时同步收集实测图（左键选图/BMP、右键截屏、拖拽入库）、图纸、表格与 `.jx`，一键直达导出。
- **四页左右翻页 Liquid Glass 离线 H5 报告**：
  1. 图纸对照 & 重复性 SPC 折线图（滚轮直缩、中缝收起/展开动画、极值标注与跨屏双向定位）
  2. 工业实测数据总表（点击尺寸名称悬浮定位双图切片、可切换展开全部原始轮次）
  3. 推荐设备选型与光学参数介绍
  4. 现场检测边界与设备日常维护指南
- **内置 GitHub Releases 自动更新**：
  - 启动静默检测 `2892698098/WTX-AutoPage` 最新 Release，支持标题栏与顶栏一键查看更新说明。
  - 国内多镜像自动容灾（`gh-proxy.com` → `v6.gh-proxy.com` → `ghfast.top` → GitHub 直连兜底）。
  - 下载完成后强制校验安装包 **SHA-256**，校验通过后静默覆盖升级并自动重启。

## 开发与一键发版

环境要求：.NET 10 SDK（Windows x64）、Node.js（语法校验）、Inno Setup 6、GitHub CLI (`gh`)。

```powershell
# 仅本地编译、离线自检并打包安装包与 latest.json
powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version 1.7.0 -Notes "新增自动更新功能"

# 打包并一键发布至 GitHub Releases (2892698098/WTX-AutoPage)
powershell -ExecutionPolicy Bypass -File scripts\release.ps1 -Version 1.7.0 -Notes "新增自动更新功能" -Publish
```

## 目录说明

- `src/InspectStudio/`：WPF + WebView2 桌面端宿主与前端工作台（`wwwroot/`）
- `src/InspectStudio/Services/UpdateService.cs`：多镜像容灾 + SHA-256 校验 + Inno Setup 静默更新引擎
- `installer/setup.iss`：Inno Setup 安装与静默升级自动重启脚本
- `scripts/release.ps1`：本机一键构建、自检、生成 `latest.json` 与发布 GitHub Releases 脚本

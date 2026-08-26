# 桌面宠物

悬浮桌宠：上传人物/宠物照片 → 联网去背景（失败则圆形头像）→ 透明置顶、自动走动。

## 功能

- 拖拽移动
- 自动在桌面走动
- 右键：喂食 / 换图 / 暂停走动 / 退出
- 单击：跳动 + 气泡

## 开发运行（macOS / Windows）

```bash
cd /Users/workcode/desktop-pet
npm install
npm start
```

## 打包 macOS（Apple Silicon）

在 **macOS（M 系列）** 上执行：

```bash
npm install
npm run dist:mac
```

脚本已默认走 npmmirror，避免从 GitHub 拉 Electron 失败。

产物在 `dist/`：

- `桌面宠物-1.0.0-mac-arm64.zip`（解压得到 `桌面宠物.app`）

只要未打包的 `.app` 目录时：

```bash
npm run dist:mac:dir
```

产物在 `dist/mac-arm64/桌面宠物.app`。

首次打开若提示「无法验证开发者」，可在系统设置 → 隐私与安全性里允许，或右键「打开」。

## 打包 Windows .exe

请在 **Windows** 上执行（或在 Windows CI 中打包）：

```bash
npm install
npm run dist
```

产物在 `dist/`：

- `桌面宠物-1.0.0-portable.exe`（绿色免安装）
- NSIS 安装包

> 当前若在 macOS 上，一般无法直接产出可用的 Windows 安装包，需到 Windows 机器执行 `npm run dist`。

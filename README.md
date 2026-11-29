# 梦幻魔法王国 · 月光纸境

一本可开合、可环视的数字立体绘本。打开书后，可以在古典书房里探索月瀑城堡、树屋和魔镜。角色和道具由独立纸片组成，随书页依次起立或伏下。

本项目使用 **GPT-6.2 Sol + ImageGen 技能**开发。GPT-6.2 Sol 用于编写 Three.js 场景、开合动画和 Tauri 2 桌面入口。ImageGen 技能用于生成插画、透明纸片、封面与书脊贴图，以及纸纹和木纹素材。

## Windows 下载

从 [v1.0.0 Release](https://github.com/ZHT1235456/magic-kingdom-popup-book/releases/tag/v1.0.0) 下载 `MagicKingdom-windows-x64.exe`，双击后以全屏启动。可点击右上角的 **×** 或按 **Esc** 退出。

这是 Windows x64 便携版，内置前端及素材，运行时依赖系统的 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。此版本未进行 Windows 代码签名。

## 操作

- 书本展开时，点击画面左右两侧的金色边框合书。合上后，点击封面重新打开。
- 拖动绘本可环视书房。滚轮或双指可缩放。
- 方向键切换章节，Home 重置视角。绘本获得焦点后也可以用空格或 Enter 开合。

## 截图

以下为迭代过程中的实机画面。最终版以 Release 为准。

| 展开后的纸景 | 合上后的封面 |
| --- | --- |
| ![月瀑城堡展开画面](docs/screenshots/open-development.png) | ![合上后的硬壳封面](docs/screenshots/cover-development.png) |

## 本地运行

需要 Node.js 22.12+ 或 24+。Windows 桌面打包还需要 Rust MSVC 工具链、Visual Studio C++ Build Tools 和 WebView2 Runtime。 [Tauri 2 前置条件](https://v2.tauri.app/start/prerequisites/)

```sh
npm ci
npm run dev
```

启动和打包桌面版

```sh
npm run desktop
npm run desktop:build
```

Windows 可执行文件输出到 `src-tauri/target/release/MagicKingdom.exe`。

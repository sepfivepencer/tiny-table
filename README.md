# 相册 (tiny-table)

**把一次活动的照片做成一本相册，导出成一个离线也能打开的 HTML 文件。**

照片按原图保存在你自己的设备上，不上传，不注册。

## 能做什么

| | |
| --- | --- |
| **图库** | 每本相册是一次活动，封面取第一张照片 |
| **编辑** | 拖入照片，写说明，调整顺序，填标题、地点、日期 |
| **阅读** | 左右滑动或用方向键翻页，只加载当前页附近的原图 |
| **导出** | 单个 HTML 文件。「原图」档照片原样打包；「适合分享」档把长边超过 2560 像素的照片缩小。编辑页实时显示文件大小，超过 300 MB 会提醒 |

## 原图画质与隐私

- 照片不经过重新压缩。导入时直接从文件结构里剥掉 EXIF（含 GPS）、XMP、IPTC、注释和 PNG 文本块，图像数据逐字节不变（`src/photos/strip.ts`）。
- 保留 ICC 色彩配置；照片方向写回一个只含方向的极小 EXIF，避免转倒。
- 原图和缩略图存在 IndexedDB，localStorage 只存文字。
- HEIC 浏览器多数打不开，能解码时转成原尺寸、质量 0.95 的 JPEG，这是唯一会重新编码的情况。
- 导出文件里每张照片单独存放，阅读时只解码当前页和前后页，翻远的会释放，大相册也不会把内存撑爆。

## Mac app

The album also runs as a small Mac app, built with [Tauri](https://v2.tauri.app/). It works fully offline, and "导出相册" opens a normal Save dialog.

**Install:** download the `.dmg` from the [latest release](https://github.com/sepfivepencer/tiny-table/releases/latest), open it, and drag **tiny table** into Applications.

The app isn't signed with an Apple Developer ID, so macOS stops it the first time. Open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**. If macOS says the app "is damaged", run this once in Terminal:

```bash
xattr -dr com.apple.quarantine "/Applications/tiny table.app"
```

**Make a new release:** bump `version` in `src-tauri/tauri.conf.json`, then push a tag. GitHub Actions builds a universal `.dmg` (Apple silicon and Intel) and publishes the release.

```bash
git tag v1.0.0
git push origin v1.0.0
```

To run the app locally you need [Rust](https://rustup.rs) and then `npm run app:dev`.

## Design

Quiet and premium: white and `#f5f5f7` by day, black and `#1d1d1f` by night, system type, big photos with soft corners and one blue for actions. All tokens live at the top of [`index.css`](./index.css). A standalone design preview is in [`design/preview/`](./design/preview/index.html).

## Develop

```bash
npm ci
npm run dev     # http://localhost:3000
npm run check   # typecheck, tests, build
```

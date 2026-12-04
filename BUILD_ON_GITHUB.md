# 云端出包说明（build.yml）

## 一句话

本仓库 `main` 分支每次 push 会自动触发 `.github/workflows/build.yml`，在 GitHub 托管的
ubuntu runner 上完成：上游 harness 构建 → 载荷装配 → 现场签名 → `assembleFullRelease` →
发布到 **Releases**。约 20–40 分钟后在仓库 Releases 页面直接下载 `.apk`。

## 两条流水线，互不干扰

| 文件 | 触发 | 用途 |
|---|---|---|
| `.github/workflows/build.yml` | push main / 手动 dispatch | 零 secrets、现场自签、自动发 Release（本次新增） |
| `.github/workflows/android-build.yml` | push tag `v*` / 手动 dispatch | 底包自带的正式发布线，需 4 个签名 secrets，**保持原样** |

## 下载 APK 的两种方式

1. **Releases（推荐）**：打开 `https://github.com/58733/VV/releases` → 最新一条
   `dsh-fork 0.2.2 (build N)` → 下载 `dsh-fork-0.2.2-arm64.apk`。
   仓库为 private，需登录拥有权限的账号；页面内下载无需再处理认证。
2. **Actions artifact（兜底）**：Actions → 对应 run → Artifacts → `dsh-fork-apk`。

不使用第三方文件床 / Telegram：前者需要额外 API 凭据且无稳定匿名端点，后者需要 Bot Token；
私有仓库的 Release 已经是最短路径。

## 手动重跑

Actions → `build-apk` → Run workflow。可临时改 `harness_ref`（默认 `dsh-v0.2.2-rc.5`），
或关掉 `publish_release` 只做编译彩排。

## 已知边界（如实登记）

- **仅 arm64-v8a**（引擎 ABI 限制），x86_64 模拟器装不上；minSdk 26。
- CLI 五件套归档下载失败时会用最小 `cli-assets` 占位，`cli-env.js` 在运行期做真实特性检测
  并如实降级，不会伪造「工具链已装好」。
- 现场生成的签名证书每次重跑都相同参数但不同密钥实例；**同一仓库连续构建若更换 runner
  不会变**（keystore 每次重新生成），因此跨 run 的 APK 之间可能签名不同，覆盖升级前先卸载旧版。
  若要固定密钥，改用 `android-build.yml` 那套 `KEYSTORE_BASE64` secrets。
- 上游 `dsh-market/dsh-market` 不可达时会跳过，插件索引走运行期在线源。
- 本仓库所有新增界面走官方 Slots + React + `--dsw-*` 令牌；`settings.gradle.kts` 已还原为
  官方 `google()/mavenCentral()/gradlePluginPortal()`，云端不需要任何镜像配置。

## 源码构成

主工程 = `fellow99/dsh-desktop-android` 完整源码（`gradlew`、`app/`、`scripts/`、
`profiles/`、`payload/`、`packages/`、`specs/`、`docs/` 全在）。二创改动为增量：

- 新增 `packages/*cockpit*` 官方 Slot 插件（云端面板 / 监控控制台 / 模式切换 / 一键安装运行等）
- `packages/bundle-android/cordis.patch.yml` 末尾追加 insert 块（官方原有 149 行未改）
- 允许的底层增量：`WebShellView.kt`、`HostCapabilities.kt`、`themes.xml`、`AndroidManifest.xml`
- 官方已有功能与可见 UI 零改动

`cockpit-verify` 可本地自检：`node scripts/cockpit-verify.mjs`。

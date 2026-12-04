
# DSH 官方源码二创版 · 全功能 AI 驾驶舱（源码阶段）

> **本包只有源码，没有 APK。** 打包要求明早再给，本轮不执行 `assembleFullRelease`、不签名。

官方 `README.md` / `README_zh.md` 逐字保留，本文件是二创总说明。

## 基线
- 主工程：`fellow99/dsh-desktop-android` 完整源码（225 个官方文件原样复制）
- 引擎源锁：`dsh-v0.2.2-rc.5`（`上游引擎_dsh-v0.2.2-rc.5.tar.gz`）
- 新增功能以 `@dsh-android/cockpit-*` 插件落在 `packages/`，通过 `packages/bundle-android/cordis.patch.yml` 末尾 `- insert:` 装配
- `assemble-payload.mjs` 自动物化所有 `@dsh-android/` 前缀包 → **该脚本一行未改**

## 三条铁律
1. **进去之后的页面与官方一模一样，没有任何差别。** 所有新增可见入口默认收起（`UI_POLICY`），只有用户主动打开右侧栏 tab / 设置页 / More 菜单才出现。
2. **官方已有功能一律不动。** 官方 15 个插件、`DshRuntime`、`PayloadInstaller`、`ready.json` 状态机、导航围栏、渲染进程自愈、诊断页全部原样。底层仅增量改 4 个文件。
3. **所有新增界面走官方 Slots**（`ctx.slots.inject` + `ctx.slots.register`），React + `--dsw-*` 令牌，零安卓原生控件承载新增 UI。

## 先看这几份
| 文件 | 内容 |
|---|---|
| `00_需求锁定与零差别约定.md` | 需求逐条锁定 + 零差别策略 + 云朵换位置 |
| `01_改动清单_官方零改动.md` | 逐文件 diff 清单 |
| `02_一键安装运行说明.md` | ★ 一键安装 / 一键运行 |
| `03_打包前检查清单.md` | 明早打包照着跑 |
| `深度研究_官方插槽与API实证.md` | 官方 rc.5 插槽/服务名实证（19259 文件扫描） |

## 11 个新增包
`cockpit-shared`（策略/路由/脱敏）、`cockpit-apps`（★一键安装运行）、`cockpit-cloud`（S3/云朵）、
`cockpit-console`（浏览器实时帧流）、`cockpit-monitor`（悬浮监控/干预）、`cockpit-models`（8 家 Provider）、
`cockpit-preset`（日常/专家）、`cockpit-tools`（工具链/超长 Prompt/后台构建）、
`cockpit-git`（Git 直连）、`cockpit-search`（免 Key 搜索）、`cockpit-notify`（通知栏交互）。

## 自检
`node scripts/cockpit-verify.mjs` —— 官方文件零改动、零差别策略、幻觉 API、装配完整性全绿才进入打包。

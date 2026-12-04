# DSH 官方源码增量改造 · 需求锁定与深度研究

> 证据范围：`fellow99/dsh-desktop-android`（本地 `_official/dsh-desktop-android/`）+ `deepseek-ai/deepseek-harness dsh-v0.2.2-rc.5`（本地 `_official/rc5/...` 与全量 tarball，24003 成员 / 19259 个文本文件已扫描）。
> 本文所有「实证」均带源码路径与行号；未实证的一律标注「待验证」。本阶段只写源码与方案，**不打包**。

---

## 0 一句话结论

这次的正确路线只有一条：**以底包为唯一主工程，官方已有功能与可见 UI 一律不动；所有新功能做成官方 Slot 插件，通过 `packages/bundle-android/cordis.patch.yml` 的 `- insert:` 行装配；仅 WebShellView、HostCapabilities、payload 脚本等底层文件允许增量修改。** 之前自写的 `DSH-Cockpit-Engine*.apk` 与 `dsh-cloak*` 全部作废，不作为交付。

---

## 1 需求锁定（逐条，含两次纠正）

| 编号 | 锁定内容 |
|---|---|
| 基线 | 在 `fellow99/dsh-desktop-android` 官方源码基础上改；引擎源锁 `dsh-v0.2.2-rc.5` |
| 边界① | **官方已有的功能一律不动**，用户可见 UI 必须与官方一模一样 |
| 边界②（纠正） | **底层代码可以改**（WebShellView、HostCapabilities、cordis 装配、payload 脚本），但不得替换/重写官方引擎与官方 Web UI，不得自建 Host、自建前端、自建 Slot 注册表 |
| 边界③ | 所有新增功能界面走官方 `ctx.slots.inject/register` + React + TypeScript + Tailwind + `--dsw-*` 令牌 + `@deepseek-ai/dsh-client-ui-primitives`；**禁止任何 Android 原生控件承载新增界面**，禁止 DOM 注入、禁止独立 WebView |
| 网络 | 全部联网：模型 API / S3 / Git / 免费搜索 / 浏览器操作。不讨论纯离线、不在手机本地跑大模型 |
| 浏览器（纠正） | 控制台里必须是**真正的实时画面预览框**：持续帧流，用户直接看到 AI 正在操作的网页在动。**不是文字状态、不是静态截图、不是日志拼图**；同时有网址、停留时间、权限/动作日志、截图录像、异步插话输入框 |
| 节奏 | **先把源码写好，打包后续再说**；一项功能都不能砍，要找最优解而不是删减 |

功能全集（13 组）：内置引擎由底包现成方案承担 · 8 家模型 Provider + 自定义 · 悬浮层与通知栏实时监控 · 后台 Android 构建链 · APK 一键安装 · 超长 System Prompt 与异步干预/暂停恢复 · Git 直连与自动登记工作区 · 免费搜索 · S3 云端面板（云朵+绿橙点） · 浏览器实时画面控制台 · 日常/专家切换 · WebView 无痕伪装与过渡动画 · 通知栏一键安装与快捷回复；另有弹性恢复、Keystore 凭据与脱敏、最小权限、窄屏适配、状态持久化、工具链清单与 AI 指令注入等底层项。

---

## 2 基线：主工程与作废产物

**主工程**（已解回工作区，后续所有改动落在这里）：
```
_official/dsh-desktop-android/
├── app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/
│   ├── ui/WebShellView.kt          ← 允许增量改（无痕伪装）
│   ├── host/HostCapabilities.kt    ← 允许增量改（新增宿主能力）
│   ├── host/KeepAliveService.kt    ← 已有前台保活，不动
│   ├── runtime/DshRuntime.kt       ← 已有启动状态机，不动
│   └── runtime/PayloadInstaller.kt ← 已有载荷安装，不动
├── packages/                       ← 15 个 @dsh-android/* 插件（复用，不重写）
├── packages/bundle-android/cordis.patch.yml  ← 新插件在此 - insert:
├── profiles/android/cordis.patch.yml        ← 用户级 patch（当前为空 []），不动
├── payload/ + scripts/assemble-payload.mjs / package-payload.mjs
└── specs/（103-webview-shell、105-upstream-adapter-bundle、109-agent-keepalive…）
```

**作废**：`DSH-Cockpit-Engine.apk`、`DSH-Cockpit-Engine-v2.0.1.apk`、`DSH自包含引擎_完整工程源码.zip`、`dsh-cloak*` 全部自写实现。它们是平行产物，不在本路线里。

---

## 3 实证：官方插槽契约

真实签名（`docs/subsystems/slots.md:42-51`）：
```tsx
export const inject = ['slots']
export function apply(ctx: Context): void {
  ctx.slots.inject('KEY', () =>
    ctx.slots.register({ name: 'KEY', id: 'my-entry', order: 100 }, MyComponent))
}
```
组件**绝不接收 `ctx`**；业务状态放 Cordis 服务/Client model，通过 registration 的 `inject` 工厂投影成回调与 observable（`slots.md:101-132`）。

| 插槽 key | 实证 kind / scope | 用途判定 |
|---|---|---|
| `shell.overlay` | `list` / 根（`slot-catalog.ts:4009`，声明于 `ui-layout/src/client/index.ts:107`） | 全屏覆盖层、浮层面板。**悬浮层监控面板挂这里**；可拖拽贴边由该 Web 组件内部实现，不动原生 |
| `sidebar.right.pane.tab` | `keyed` / `session`（`ui-sidebar-right/.../slots.ts:59`） | **浏览器控制台作为新 tab 类型挂这里**，完全复用官方右侧栏分栏/浮动/tab 生命周期 |
| `conversation.session.header.utilities` | `list` / `session`（`ui-conversation/.../slots.ts:260`） | **云朵图标优先挂这里**：右对齐 utilities，additive、不遮蔽官方控件 |
| `conversation.session.header.corner` | `single` / `session`，`replaceRisk: shadows-shipped-ui`（`slot-catalog.ts:2161`） | 最右角「一个控件」，但 single 会**遮蔽官方已有控件** → 与「官方功能不动」冲突，**不推荐** |
| `conversation.session.header.actions` | `list` / `session`（`slots.ts:254`） | 标题旁动作，备选 |
| `conversation.session.header.views.actions` | `list` / `root`（`slots.ts:283`） | 注意：这是 **View 标签行「More 菜单」里的行**，不是常驻顶栏图标。用户要「常驻云朵」时别挂这里 |
| `conversation.input.left` / `.right` | `list` / `session`（`slots.ts:320,325`） | **日常/专家下拉挂 `input.left`**，additive、贴合「输入框左侧」 |
| `conversation.input.activity` | **`single` / `session`**（`slots.ts:331`） | 模型选择器与发送之间**仅一格**，官方已有占用风险 → 不要用来放模式切换 |
| `conversation.composer.dock` | `list` / `session`（`slots.ts:315`） | 输入区停靠位，备选 |
| `sidebar.panellist.actions` / `sidebar.right.tab.guide.actions` | `list` / `root` | More 菜单行，可用于「控制台」入口 |
| `plugins.bundle.config` / `plugins.add.actions` | 见 `slot-catalog.ts` | 插件页/添加插件菜单扩展，用于「扩容与配置」「插件接入指引」 |
| `conversation.hero.frame`（hoc）/ `hero.brand.mark` | 见 `slots.md:200-206` | 官方品牌位；`branding-android` 已占用，**Logo 替换走 config 而非新写组件** |

> 结论：用户此前给的四个挂载点方向都对，但有两处要按官方语义微调 —— 云朵从 `views.actions` 改到 `utilities`（常驻且不遮蔽），模式切换从 `input.activity`（single）改到 `input.left`（list）。

---

## 4 实证：Host 半区真实 API 与草案幻觉对照

| 名称 | 实证 | 落点 |
|---|---|---|
| `ctx.systemPrompt.section({...})` | 真实（`2026-06-17-filesystem-capability-seam.md`、61 文件命中） | 超长 System Prompt 注入、工具清单注入 |
| `ctx.tools.register(...)` | 真实（176 文件命中） | 新增工具（Git/搜索/S3/构建）注册 |
| `ctx.agentPresets` | 真实（44 文件命中） | 预设/模式切换 |
| `agentPresets.recompose` | **待验证**：源码里只在文档中作为「recompose 路径」概念出现（6 命中），未证实存在同名公开方法。切换预设须按 `dsh-preset-switcher-fork` 的真实实现或官方 preset resolution 机制校准 |
| `ctx.remoteAccess` | 真实（66 文件命中） | 远程资源、SSE/WS 通道 |
| `ctx.browserUse` | **真实**，来自 `@deepseek-ai/dsh-browser-use`；`ctx.browserUse.register(BrowserUseProviderName(name))`，**全局独占**，第二次注册必失败（`packages/browser-use/browser-use/src/index.ts`） | AI 浏览器能力的官方入口 |
| `ctx.browser` / `ctx.build` / `ctx.android` | **不存在**（此前草案凭空补） | 分别映射到 `@dsh-android/*` 与 provider 包，禁止造对象 |
| `runtime.host.register(name) { args -> ... }` | **底包 Kotlin 层真实**（`HostCapabilities.kt:178-469`），现约 17 项：echo、log.write、runtime.facts、perm.*、image.normalize、notify.show、shell.openExternal、clipboard.*、power.keepAwake、fs.pickFiles、fs.saveFile、shutdown | 新增宿主能力（如 `apk.install`、`screencast.*`、`notify.reply`）唯一合法出口；结构化 JSON、guard 包异常、主线程不做阻塞 IO |

**官方插件装配纪律**（`packages/bundle-android/cordis.patch.yml:1-7`，`specs/105`）：只允许 ①按 id 禁用上游行 ②按 id 覆盖 config ③`- insert:` 插入本工程行；**不允许复制上游行内容，不允许改写上游源码**。这正是「官方功能不动、底层可改」的官方化落地方式 —— 新功能包写好后，只在这个 patch 里加 insert 行，不改官方任何一行。

现成可复用的 `@dsh-android/*`（15 个）：`git`（真实 git 二进制，aosp-git-cli）、`shell`（常驻 /system/bin/sh）、`subprocess`、`sandbox`（策略层）、`notify`、`open-in-app`、`facts`、`market`、`workspace-picker(+client)`、`branding`、`ui-responsive`、`back`、`attachment-image`、`bundle`。

---

## 5 架构总原则：三类合法改动

1. **新增官方风格插件包**（主体）：放在底包 `packages/` 下新建 `@yuanbao/dsh-*` 包，Host 半区用 `ctx.*` 真实服务，Client 半区用 `ctx.slots.inject/register` 挂载 React 组件，样式只用 `--dsw-*`，控件从官方 primitives 导入。
2. **装配声明**：只在 `packages/bundle-android/cordis.patch.yml` 追加 `- insert:` 行；用户级 `profiles/android/cordis.patch.yml` 保持 `[]`。
3. **底层增量**：`WebShellView.kt`（无痕伪装/过渡）、`HostCapabilities.kt`（新宿主能力 + Keystore）、`DshApplication.kt`/Manifest（权限/前台服务/FileProvider）、`scripts/assemble-payload.mjs`（把新插件物化进载荷）、`payload/host-boot.js`（若需 bootstrap 钩子）、资源与主题（Splash/Logo）。

**禁止**：fork 官方前端改组件、替换 `DshRuntime` 状态机、自写 Node Host 服务、自建 Slot 注册表、在主对话区新增任何独立按钮/Tab/卡片、用 Android 原生控件承载新增界面。

---

## 6 功能 → 文件级清单

| 功能 | 新增/修改文件 | 挂载点 / 依赖 |
|---|---|---|
| 内置引擎 | **不改**：`DshRuntime.kt` + `PayloadInstaller.kt` + `ready.json`（含一次性 token + pid） | 已有，禁止重写 |
| 模型 Provider | 新建 `packages/provider-cockpit/`（Host 半区 config + Client 半区设置页扩展） | `plugins.bundle.config`、`ui-settings` 扩展槽；配置写 `profiles/android` 或设置页，品牌只出现在模型列表 |
| 悬浮监控 + 通知栏进度 | 新建 `packages/monitor-cockpit/`（Client 组件 + SSE 订阅）；复用 `notify-android`、`KeepAliveService` | `shell.overlay`（list）；`runtime.host.register` 无需新增，走 `notify.show` |
| 后台构建链 | 复用 `shell-android` + `subprocess-android` + `scripts/provision-cli.mjs` CLI 资产；新增工具索引脚本 `scripts/update_ai_tools.sh` 与 `ai_tools_manifest.json` | `ctx.tools.register`；`ctx.systemPrompt.section` 注入绝对路径与按需拉取指南 |
| APK 一键安装 | `HostCapabilities.kt` 增 `apk.install`（Intent ACTION_VIEW + `WorkspaceFilesProvider.uriForFile`）；通知侧复用 `notify.show` | 系统 Intent，非 App 内 UI |
| 超长 Prompt / 异步干预 / 暂停恢复 | Host 半区新增队列服务 + `ctx.systemPrompt.section`；Client 半区干预输入框挂 `shell.overlay` 或 `sidebar.right.pane.tab` | 官方 steering / queue 机制（`conversation.input.dock` → `id=queue` QueueDock，见 `slots.md:197-199`） |
| Git 直连 | 复用 `@dsh-android/git`（已有 auth/credentials/exec/fence）；新增短格式解析与自动登记工作区逻辑 | `workspace-picker` 原生流程；克隆进度只推 `shell.overlay` 与通知 |
| 免费搜索 | 新建 `packages/search-cockpit/`：GitHub 仓库检索 + DuckDuckGo/Bing/SearXNG 降级 | `ctx.tools.register` 一个 `web_search`；配置在设置页 |
| S3 云端面板 | 新建 `packages/cloud-cockpit/`：Host 半区 S3 SigV4 / SHA256 增量同步 / `CloudStatusMonitor` / Keystore 凭据引用；Client 半区云朵 + 面板 | 云朵 `conversation.session.header.utilities`（list）；面板 `shell.overlay`（list）；扩容项 `plugins.bundle.config` |
| 浏览器实时画面控制台 | 新建 `packages/console-cockpit/`（详见第 7 节） | `sidebar.right.pane.tab`（keyed）+ `ctx.browserUse` provider + 官方 `ui-sidebar-browser` |
| 日常/专家 | 新建 `packages/preset-cockpit/`，参考 `dsh-preset-switcher-fork` 真实实现 | `conversation.input.left`（list），切预设不清历史/工作区/进度 |
| 无痕伪装 | `WebShellView.kt` **增量**：滚动条/长按/高亮/右键、原生 SwipeRefreshLayout、Edge-to-Edge 状态栏随主题、`shouldOverrideUrlLoading` 保留已有围栏并补 target=_blank、CSS 隐骨架屏；Splash 用官方 SplashScreen API + 载入模型过渡 | 保留 `onRenderProcessGone` 自愈、`showError` 诊断页、`webViewVersion` 门禁 |
| 通知栏一键安装 / 快捷回复 | `HostCapabilities.kt` 增通知动作与 `RemoteInput` 回传；复用 `notify-android` | 系统通知栏（系统通道，非 App 内新增 UI） |
| 安全与状态 | `HostCapabilities.kt` 增 Keystore 包裹与日志脱敏（sk-/ghp_/Bearer/token）；`AppLog.kt` 增脱敏；状态持久化走官方 Session 日志 + 版本化 JSONL | 默认最小权限，高危能力显式开启 |

---

## 7 专章：浏览器实时画面预览（最完美方案）

### 7.1 官方已经给了两块积木（实证）

- **`@deepseek-ai/dsh-client-ui-sidebar-browser`**（`2026-09-16-sidebar-browser.md`，53 个包文件）：注册可多开的右侧栏 `browser` tab 类型，`SidebarRightTabParamsMap.browser` 接受初始 URL，其他 Client 插件**无须导入其运行时值**即可打开。Web 载体是 iframe（Desktop 是 retained webview），内部有 `BrowserController` / `BrowserFrame` / `BrowserNavigation` / `BrowserPresentation`，提供导航、地址、加载、history、错误状态与 sandbox 控制。**这本身就是「用户能直接看到网页在动」的官方实时画面。**
- **`ctx.browserUse`**（`packages/browser-use/browser-use/README.md`）：官方浏览器能力服务，全局独占注册。官方 experimental 提供方有 Playwright MCP、Chrome DevTools MCP、Stagehand native；文档明确「启动和附加模式都由隔离的 Worker 运行 SDK，**且只通过 CDP 连接**」。

### 7.2 关键澄清（纠正一个常见误判）

承载 DSH 官方 UI 的 WebView 确实只在 debug 构建开调试（`WebShellView.kt:165` `WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)`），所以**不能**对承载 UI 的那个 WebView 取 CDP。但这与「AI 正在操作的浏览器」是两回事：后者是 `browserUse` provider 启动或附加的**独立 Chromium**，其 CDP 由 provider 自己持有，与壳 WebView 的调试开关无关。因此 **release 包同样可以拿到帧流**，不必为了监控把整包改成 debug。

### 7.3 最优链路（推荐 B，A 作降级）

**A · 零改动复用（近似实时）**：Host 半区把 AI 当前 URL 通过 observable 推给 Client，控制台用 `SidebarRightTabParamsMap.browser` 打开官方 `browser` tab。优点：100% 官方组件、零回归。缺点：iframe 与 AI 浏览器不是同一会话（登录态、滚动位置、交互中的 DOM 变化不同步），严格说不是「同一块实时画面」。

**B · 真帧流（最完美，推荐）**：
```
browserUse provider 的隔离 Worker（只通过 CDP 连接其 Chromium）
  └─ CDP  Page.startScreencast  → 连续 base64 JPEG 帧（含 metadata）
       └─ Host 半区插件订阅帧、降采样/限帧（建议 8–15fps、质量 60、宽≤720）
            └─ 通过 ctx.remoteAccess / 插件自有 WS 推给 Client 半区 observable
                 └─ 注册到 sidebar.right.pane.tab 的控制台组件：
                      <canvas> 或 <img src="data:image/jpeg;base64,..."> 连续绘制
```
- 预览框**就是持续刷新的画面**，不是截图按钮、不是文字状态。
- 同一帧流顺带产出「当前网址、停留时间、权限/动作日志」：由 `BrowserNavigation` 的地址/加载状态事件 + `ctx.tools` 调用日志聚合。
- 截图按钮：取当前帧落盘（`HostCapabilities` 增 `media.saveImage`，走 `fs.saveFile`/MediaScanner）；录像：帧序列编码（可降级为「系统屏幕录制」如实标注）。
- 异步干预输入框：走第 6 节的队列服务，不打断任务。
- 组件全部来自官方 primitives，颜色/圆角只用 `--dsw-*`，样式不污染全局；帧流只在面板可见时订阅，隐藏即退订省电。
- **待验证项**：`Page.startScreencast` 在官方 rc.5 全仓 0 命中 → 官方没有现成实现，帧订阅需在新插件 Host 半区自写（但仍是官方插件机制内的 Host 半区，不是自写引擎）；Android 端 provider 能否启动/附加独立 Chromium 需在目标设备实测，若不可行则退到「远程容器/桌面端 Chromium + 内网穿透」，手机只做瘦客户端显示 —— 这也符合全联网定位。

### 7.4 为什么不用别的路

- 跨域 iframe 的父页面**不能检查或驱动**内部 history（官方 sidebar-browser 文档明确声明）→ 不能靠 DOM 探针伪造「AI 正在操作」。
- `dsh-remote-screen`/guacd 是 RDP/VNC 整桌面，粒度太粗且依赖外部主机，不如 page 级 screencast 精准。
- 静态截图轮询会退化成用户明确否定的「文字状态/截图」，不做。

---

## 8 装配、payload 与构建链（实证）

- 装配：`packages/bundle-android/cordis.patch.yml` 追加 `- insert:` 行（三类合法操作之一）；基础依赖顺序必须先 `dsh-base` → `@deepseek-ai/dsh-web-app` → `@dsh-android/bundle` → 新插件，否则插件卡 `pending`。
- 载荷：`scripts/assemble-payload.mjs --deploy` 物化运行树 → `scripts/package-payload.mjs` 产出 **`assets/dsh-payload/dsh.tar`（裸 ustar，不是 zip）+ `dsh.version`**；就绪判据是 `DshRuntime` 状态机写出的 **`ready.json`（含一次性 token + pid 校验）**，不是单纯 HTTP 200。
- CLI 资产：`scripts/provision-cli.mjs` / `cli.lock.json` 负责 aosp-node / python / git / pnpm 二进制与 git 模板、cacert；`112-cli-integration` 要求 `git/git-bridge-tools` 存在。
- 版本：底包 `app/build.gradle.kts` 的 compileSdk / AGP / JDK 以工程实际为准（此前草案写 35 是错的）；ABI **仅 arm64-v8a**（三个 AAR 只有这一份）。
- 本阶段**不执行** `assembleFullRelease`、不签名、不出 APK。

---

## 9 零回归验证清单

1. 官方 15 个 `@dsh-android/*` 插件与 `bundle-android` 原有行**逐行未改**，diff 只有新增 insert 行。
2. `WebShellView.kt` diff 只含新增视觉抹除/过渡代码，`isAllowed` 围栏、`onRenderProcessGone`、`showError`、`webViewVersion` 原样保留。
3. 四个新增 Slot 注册均用 `ctx.slots.inject` + 新 `id`，不占用 `single` 槽、不设 `priority` 遮蔽官方 occupant。
4. `pnpm build` / `typecheck` 通过；`ctx.browser / build / android` 等幻觉名 grep 为零。
5. 主对话区 DOM 里不出现任何新增独立按钮/Tab/卡片（除官方 utilities/list 槽里的极小云朵与 input.left 下拉，二者本身就是官方工具栏控件）。
6. 断网/锁屏/旋转/杀进程重启后 `ready.json` 能重建，不出现 `ERR_CONNECTION_REFUSED`；锁屏任务不中断（`KeepAliveService`）。
7. 日志与诊断包中 `sk-` / `ghp_` / `Bearer` / `token=` 全部脱敏。
8. 官方设置页、会话列表、模型页、插件页截图与改造前逐像素比对无差异。

---

## 10 最容易踩的坑

1. **`conversation.input.activity` 是 single**：拿它放模式切换会遮蔽官方控件；改用 `input.left`（list）。
2. **`conversation.session.header.views.actions` 是 More 菜单行**，不是常驻顶栏；云朵要常驻应挂 `utilities`（list），`corner`（single）会遮蔽官方控件。
3. **`agentPresets.recompose` 未证实是公开 API**：按 `dsh-preset-switcher-fork` 真实实现校准，别照草案写。
4. **release 包 CDP**：壳 WebView 调试仅 debug，但 AI 浏览器的 CDP 属 provider 独立 Chromium，两者别混为一谈；帧流方案不依赖壳 WebView 调试。
5. **`ui-trajectory` 必须保持 disabled**（`bundle-android/cordis.patch.yml:131-137`）：rc.5 载荷里没有 `remote.toolResults` 提供方，一旦启用整页 `pending` 失败。
6. **载荷是裸 tar 不是 zip**；就绪看 `ready.json` 不是 HTTP 200；`node::Start` 每进程一次，恢复只能重启 App。
7. **依赖顺序**：基础 bundle 行先于功能插件，否则 `pending`。
8. **ABI 仅 arm64**；x86_64 模拟器别试。
9. **别用原生控件做新增界面**：悬浮层、云朵、控制台、模式切换全部是官方 Slot 里的 React；通知栏/系统安装器/Splash 属系统通道，不算 App 内 UI。
10. **`git init` 若被执行**：必须 `git add -A && git commit`，空仓库会让打包脚本 `git ls-files` 漏文件，载荷缺 `bootstrap.js` → `ready.json` 超时。

---

## 11 下一步落地顺序（只写源码，不打包）

1. 建立 `packages/*-cockpit` 插件骨架：package.json、`inject = ['slots']`、Host/Client 双半区目录、Tailwind 与 `--dsw-*` 令牌引用、官方 primitives 导入。
2. 先落**云朵 + 云端面板**（最易验证 Slot 契约），再落**模式切换**、**监控悬浮层**、**控制台**（含帧流骨架）、**搜索/Git/Provider/通知**。
3. 每个插件写完即按第 9 节做 diff 与 typecheck，确认官方文件零改动。
4. 最后统一在 `bundle-android/cordis.patch.yml` 追加 insert 行，并增量改 `WebShellView.kt` / `HostCapabilities.kt` / payload 脚本。
5. 交付「完整二创源码包」给你；**打包等你说再做**。

---

## 附录：证据索引

- `docs/subsystems/slots.md`（签名、层级、扩展规则）
- `packages/extensions/cordis-client-runner/src/client/slot-catalog.ts`（5870 行，全部 key 的 kind/scope/owner/replaceRisk）
- `packages/client/ui-conversation/src/client/contract/slots.ts`（748 行，header 与 input 槽）
- `packages/client/ui-sidebar-right/src/client/contract/slots.ts`（271 行，右侧栏 tab 槽）
- `packages/browser-use/browser-use/README.md` + `src/index.ts`（ctx.browserUse 独占注册）
- `.agents/notes/.../2026-09-16-sidebar-browser.md`（官方 iframe 实时网页面板）
- `.agents/notes/.../2026-09-12-browser-use-provider-registration.md`（provider 只通过 CDP 连接）
- `app/src/main/kotlin/.../ui/WebShellView.kt`（壳、围栏、自愈、debug 调试开关）
- `app/src/main/kotlin/.../host/HostCapabilities.kt`（`runtime.host.register` 能力面）
- `packages/bundle-android/cordis.patch.yml`（三类合法操作、ui-trajectory 必须 disabled）
- `logs/20261104-1/evidence/cdp.mjs`（底包实测过 ws://127.0.0.1:9222 CDP 通道与 `Page.captureScreenshot`）
- `specs/103-webview-shell/spec.md`、`specs/105-upstream-adapter-bundle/spec.md`、`specs/109-agent-keepalive/spec.md`

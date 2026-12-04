# @dsh-android/cockpit-apps · 一键安装 / 一键运行

- `lib/manifest.js`：14 个应用（10 个随包 + 4 个社区），顺序即依赖顺序
- `lib/installer.js`：串行安装，走 `desktopPnpm.runPlugin` 真实契约，逐项回显状态；拿不到服务如实标「跳过」，不伪造成功
- `lib/index.js`：`/_cockpit/apps`（GET/POST）、`/_cockpit/apps/stream`（SSE）、`ctx.systemPrompt.section` 注入
- `lib/client.js`：官方 `sidebar.right.pane.tab` + `sidebar.right.pane.tab.title` + `plugins.add.actions`；用官方 `inputActions` 一次性提交合并指令

面板默认不产生首屏像素。

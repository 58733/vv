# @dsh-android/cockpit-console · 浏览器实时画面控制台

**用户明确要求**：预览框必须是持续帧流，直接看到 AI 操作的网页在动，不是文字状态、不是静态截图。

链路：
```
browserUse provider 的独立 Chromium（只通过 CDP 连接）
  → Page.startScreencast (jpeg, 12fps, quality 60, maxWidth 720)
  → Host 半区限帧 / Page.screencastFrameAck
  → SSE /_cockpit/console/frames
  → React <canvas> 连续 drawImage
```
- 壳 WebView 的 debug 调试开关与此无关（AI 浏览器是另一台 Chromium）→ release 可用
- `Page.startScreencast` 在 rc.5 全仓 0 命中 → 采集器写在本包 Host 半区，但仍是官方插件机制内
- 面板可见才订阅帧流，隐藏即退订；断线 5 秒自愈重连
- 网址 / 停留时间 / 权限与动作日志 / 截图（真帧→相册）/ 录像（如实转系统屏幕录制）/ 异步插话框（进队列不打断）
- 挂 `sidebar.right.pane.tab` + `sidebar.right.pane.tab.title`（官方 keyed 契约）

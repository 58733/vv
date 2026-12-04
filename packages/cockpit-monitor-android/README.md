# @dsh-android/cockpit-monitor

- `shell.overlay`（list/root）注册，**空闲态返回 null** → 首屏与官方一模一样
- AI 任务运行时浮现可贴边悬浮层：思考 / 调用工具 / 终端命令 / 修改文件，SSE 实时滚动
- 通知栏镜像进度（复用 `notify.show`）；前台保活沿用官方 `KeepAliveService` / `power.keepAwake`
- 异步干预队列 + 检查点消费：不打断、不重置、不丢进度；暂停/恢复控件
- 构建产物列表 + `apk.install`（原生 Intent ACTION_VIEW + FileProvider），主对话流零安装卡片

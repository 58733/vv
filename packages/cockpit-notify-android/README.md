# @dsh-android/cockpit-notify

- 后台打包完 APK → 系统通知「构建完成，点击安装」→ 原生 Intent 拉起安装器
- AI 抛问题/审批 → 通知栏原生渲染 + 快捷回复（`RemoteInput`）→ 答案经 `keystore/notify.reply` 回传 → 任务当场继续
- 纯系统通道，主对话界面零「推送设置」按钮

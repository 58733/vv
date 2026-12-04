# @dsh-android/cockpit-cloud

- SigV4 纯 Node 实现（`lib/s3.js`），兼容 AWS S3 / MinIO / COS / R2 / 自建；自定义 Endpoint、Bucket、AK/SK
- 凭据经 Kotlin `keystore.put/get` 走 Android Keystore，**绝不写配置文件或日志**
- `CloudStatusMonitor`：连通性 / 鉴权失败 / 空间满，结构化状态
- SHA256 增量同步（`sync-index.json` 判重），只上传变化文件
- Client：云朵图标 + 绿/橙状态点、剩余空间、最近 5 条 AI 存入摘要、立即同步、扩容与配置
- **云朵换到 `sidebar.right.pane.tab` + `plugins.bundle.config`**，不占常驻工具栏、不遮蔽官方控件
- 断开时 AI 仅回纯文本「云端暂不可用」（`ctx.systemPrompt.section`）

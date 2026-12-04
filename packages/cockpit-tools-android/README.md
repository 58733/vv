# @dsh-android/cockpit-tools

`ctx.systemPrompt.section` 注入能力声明 + 各工具**真实绝对路径** + 按需 pip/apt-get/npm install 指南 + 宽松网络访问说明。支持 .txt/.md 导入数千至上万 token 的全局准则（`/_cockpit/tools/import`）。后台构建复用 `@dsh-android/shell` 常驻 sh，过程只进悬浮层与通知栏。清单由 `scripts/update_ai_tools.sh` 生成 `ai_tools_manifest.json`。

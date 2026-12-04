/**
 * 内置应用清单。顺序 = 依赖顺序；installer 严格串行，前一项失败不阻断后续，但会如实标红。
 * A 组随包已物化（@dsh-android/cockpit-*），一键安装 = 启用 + 配置下发；
 * B 组为联网社区插件，走 desktopPnpm / Git 拉取。
 */
export const APPS_MANIFEST = Object.freeze([
  // ---- A. 基础顺序（必须先于功能插件） ----
  { id:'cockpit-shared',  spec:'@dsh-android/cockpit-shared',  bundled:true,  group:'base',    label:'共享基座',       note:'路由/策略/脱敏' },
  { id:'cockpit-tools',   spec:'@dsh-android/cockpit-tools',   bundled:true,  group:'base',    label:'工具链与指令注入', note:'ai_tools_manifest.json' },
  { id:'cockpit-notify',  spec:'@dsh-android/cockpit-notify',  bundled:true,  group:'base',    label:'通知栏交互',     note:'一键安装 / 快捷回复' },
  // ---- B. 功能插件 ----
  { id:'cockpit-models',  spec:'@dsh-android/cockpit-models',  bundled:true,  group:'feature', label:'模型 Provider',   note:'8 家 + 自定义' },
  { id:'cockpit-cloud',   spec:'@dsh-android/cockpit-cloud',   bundled:true,  group:'feature', label:'云端记忆',       note:'S3 增量同步' },
  { id:'cockpit-git',     spec:'@dsh-android/cockpit-git',     bundled:true,  group:'feature', label:'Git 直连',       note:'克隆 / 自动登记工作区' },
  { id:'cockpit-search',  spec:'@dsh-android/cockpit-search',  bundled:true,  group:'feature', label:'免费搜索',       note:'免 Key 多引擎 + GitHub' },
  { id:'cockpit-monitor', spec:'@dsh-android/cockpit-monitor', bundled:true,  group:'feature', label:'实时监控',       note:'悬浮层 / 异步干预' },
  { id:'cockpit-console', spec:'@dsh-android/cockpit-console', bundled:true,  group:'feature', label:'浏览器控制台',   note:'实时帧流预览' },
  { id:'cockpit-preset',  spec:'@dsh-android/cockpit-preset',  bundled:true,  group:'feature', label:'日常/专家',      note:'预设切换' },
  // ---- C. 社区插件（联网拉取；tag 明早打包时可替换为确认过的版本） ----
  { id:'dsh-free-search',        spec:'github:DDDMUC/dsh-free-search',              bundled:false, group:'community', label:'免 Key 搜索增强', note:'DuckDuckGo/Bing/SearXNG 故障转移' },
  { id:'dsh-git-workspace',      spec:'github:Lingrui98/dsh-git-workspace',         bundled:false, group:'community', label:'Git 工作区页签', note:'克隆进度 / 私有凭据' },
  { id:'dsh-ntfy-push',          spec:'github:qnnp-me/dsh-ntfy-push',               bundled:false, group:'community', label:'通知栏快捷作答', note:'ntfy 中继回传' },
  { id:'dsh-preset-switcher',    spec:'github:neutronslime/dsh-preset-switcher-fork',bundled:false, group:'community', label:'预设切换器',     note:'官方风格下拉' },
])

/** 一键运行：合并成一条指令，由官方 inputActions 提交，用户不用一条条发。 */
export const RUN_INSTRUCTION = [
  '请按「应用」面板中已安装的清单完成初始化，全程在后台执行，不要让我逐条确认：',
  '① 启用全部 cockpit-* 与社区插件，逐项核对激活状态并回显结果；',
  '② 读取 ai_tools_manifest.json 校验 Git / JDK / Android SDK / Node / Python 等工具链，缺失项用 pip install、apt-get install 或 npm install 按需拉取；',
  '③ 配置模型 Provider、S3 云端同步、Git 凭据与免费搜索；凭据只从系统密钥库读取，不要写进日志或对话；',
  '④ 完成后在面板回显每一项的启用/配置结果，之后进入待命，等待我的任务。',
  '执行期间不要重置工作区、不要清除已有会话、不要丢失已完成进度。',
  '你拥有完整 Linux 工具链与宽松网络访问，可直接克隆 GitHub 等公开仓库；遇到缺失工具自行安装。',
].join('\n')

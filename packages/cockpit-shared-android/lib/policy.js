/** 零差别策略：所有新增可见入口默认收起。改动这里等于改动首屏像素，须同步 00 号文档。 */
export const UI_POLICY = Object.freeze({
  /** 顶栏常驻云朵状态点。默认 false —— 首屏与官方逐像素一致。 */
  headerCloudDot: false,
  /** 输入框常驻「日常/专家」下拉。默认 false。 */
  inlineModeSelect: false,
  /** 悬浮层：'on-task' = 仅 AI 任务运行时浮现；'always' = 常驻；'off' = 不显示。 */
  monitorOverlay: 'on-task',
  /** 右侧栏 tab 只在用户主动打开时存在（官方 tab 生命周期，天然零首屏像素）。 */
  tabEntries: 'onClickOnly',
  /** 云朵状态点的唯一允许位置（开启 headerCloudDot 时）。list 槽，不设 priority，不遮蔽官方控件。 */
  headerCloudSlot: 'conversation.session.header.utilities',
})

/** 所有 cockpit 插件的 webServer 路由前缀（走官方 register + connection 围栏）。 */
export const ROUTE_PREFIX = '/_cockpit'

/** 首屏断言：verify 脚本会读这个，防止有人误开常驻入口。 */
export function assertZeroDiff(policy = UI_POLICY) {
  const violations = []
  if (policy.headerCloudDot !== false) violations.push('headerCloudDot 必须为 false')
  if (policy.inlineModeSelect !== false) violations.push('inlineModeSelect 必须为 false')
  if (policy.monitorOverlay !== 'on-task') violations.push("monitorOverlay 必须为 'on-task'")
  if (policy.tabEntries !== 'onClickOnly') violations.push("tabEntries 必须为 'onClickOnly'")
  return { ok: violations.length === 0, violations }
}

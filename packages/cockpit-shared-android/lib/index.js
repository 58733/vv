/**
 * Host 半区：注册共享 /_cockpit/state 与 /_cockpit/policy 路由，并提供各插件复用的路由工具。
 * 全部走官方真实 API：ctx.webServer.register({kind,path,handler}) +
 * ctx.connection.requestRejection(req)（facts-android 同款围栏）。
 */
import { createStore, asHookSource } from './store.js'
import { redact, redactObject, safeEnv } from './redact.js'
import { UI_POLICY, ROUTE_PREFIX, assertZeroDiff } from './policy.js'

export { UI_POLICY, ROUTE_PREFIX, assertZeroDiff, createStore, asHookSource, redact, redactObject, safeEnv }

export const name = 'cockpit-shared'
export const inject = ['webServer', 'connection']

/** 无痕伪装：走官方一等注入口 webserver/index-inject（与 @dsh-android/branding / ui-responsive 同款），
 *  不直接操作 DOM、不覆盖官方 WebViewClient。 */
export const CLOAK_CSS = `/* DSH_COCKPIT_CLOAK: 抹除网页痕迹，隐藏骨架屏消白屏 */
html,body{-webkit-tap-highlight-color:transparent!important;-webkit-touch-callout:none!important;
  overscroll-behavior:none!important;}
*{-webkit-tap-highlight-color:transparent!important;}
::-webkit-scrollbar{width:0!important;height:0!important;display:none!important;}
a,button,input,textarea,select{outline:none!important;-webkit-tap-highlight-color:transparent!important;}
::selection{background:transparent!important;}
[class*='skeleton'],[class*='Skeleton'],[class*='shimmer'],[class*='Shimmer'],
[class*='loading-bar'],[class*='progress-bar'],div[role='progressbar'],
.nprogress,.pace,.pace-active,.pace-progress,#nprogress{
  opacity:0!important;visibility:hidden!important;animation:none!important;
  transition:none!important;pointer-events:none!important;height:0!important;min-height:0!important;}
body{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);}
`

/** 全局共享状态：各 cockpit 插件通过 ctx.get('cockpitState') 读写。 */
export const state = createStore({
  policy: UI_POLICY,
  startedAt: new Date().toISOString(),
  node: process.version,
  tasks: [],
  cloud: { connected: false, reason: 'not-configured' },
  apps: { phase: 'idle', items: [] },
  browser: { url: '', since: 0, frames: 0, fps: 0 },
})

function json(res, code, body) {
  const text = JSON.stringify(redactObject(body))
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store', 'content-length': Buffer.byteLength(text) })
  res.end(text)
}

/** 官方认证围栏包装。返回 true 表示请求已被拒绝且响应已写出。 */
function fenced(ctx, req, res) {
  try {
    const rejection = ctx.connection.requestRejection(req)
    if (rejection) { json(res, rejection.status ?? 403, { ok: false, error: 'forbidden' }); return true }
  } catch { /* 服务缺失时由外层 route 自行兜底 */ }
  return false
}

/** 供其他插件调用：注册一个带围栏的 exact 路由，返回 effect disposer。 */
export function registerRoute(ctx, path, handler) {
  return ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: `${ROUTE_PREFIX}${path}`,
    async handler(req, res) {
      if (fenced(ctx, req, res)) return
      try { await handler(req, res, json) }
      catch (e) { json(res, 500, { ok: false, error: String(e && e.message || e) }) }
    },
  }), `cockpit: route ${path}`)
}

export function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', c => { raw += String(c); if (raw.length > 2_000_000) reject(new Error('body too large')) })
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}) } catch (e) { reject(e) } })
    req.on('error', reject)
  })
}

export function apply(ctx) {
  ctx.on('webserver/index-inject', (table) => { table.push({ kind: 'style', text: CLOAK_CSS }) })
  registerRoute(ctx, '/state', (_req, res, send) => {
    send(res, 200, { ok: true, state: state.getSnapshot(), env: safeEnv(), zeroDiff: assertZeroDiff() })
  })
  registerRoute(ctx, '/policy', async (req, res, send) => {
    if (req.method === 'POST') {
      try {
        const patch = await readBody(req)
        state.patch({ policy: { ...UI_POLICY, ...patch } })
        send(res, 200, { ok: true, policy: state.getSnapshot().policy })
      } catch (e) { send(res, 400, { ok: false, error: String(e) }) }
      return
    }
    send(res, 200, { ok: true, policy: state.getSnapshot().policy })
  })
  console.log('[cockpit] shared ready; zeroDiff=' + JSON.stringify(assertZeroDiff()))
}

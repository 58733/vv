/** Host 半区：帧流 SSE、状态、动作日志、截图、异步干预队列。 */
import { registerRoute, readBody, state } from '@dsh-android/cockpit-shared'
import { Screencast } from './screencast.js'

export const name = 'cockpit-console'
export const inject = ['webServer','connection','tools','systemPrompt']

const cast = new Screencast()
const frameClients = new Set()
const actionClients = new Set()

function broadcast(set, payload) {
  const line = `data: ${JSON.stringify(payload)}\n\n`
  for (const res of set) { try { res.write(line) } catch { set.delete(res) } }
}

cast.onFrame = (frame) => {
  state.patch({ browser: { url:cast.state.url, since:cast.state.since, frames:cast.state.frames, fps:cast.state.fps } })
  broadcast(frameClients, { type:'frame', ...frame })
}
cast.onState = (s) => { state.patch({ browser:s }); broadcast(actionClients, { type:'state', ...s }) }
cast.onAction = (e) => broadcast(actionClients, { type:'action', ...e })

export function apply(ctx) {
  // 官方 ctx.browserUse provider 独占注册：只订阅它下发的 endpoint，不注册第二个 provider
  ctx.on('cockpit/cdp-endpoint', (payload) => {
    const ep = typeof payload === 'string' ? payload : payload?.endpoint
    cast.log('provider', ep ? 'CDP endpoint attached' : 'provider registered without CDP endpoint')
    if (ep) cast.attach(ep)
  })
  // 环境变量兜底（provider 未下发时，构建机可注入）
  const envEp = process.env.DSH_COCKPIT_CDP_WS
  if (envEp) cast.attach(envEp)
  else cast.setState({ running:false, reason:'waiting-for-cdp-endpoint' })

  // 告知 AI 可用浏览器能力（走官方 systemPrompt.section 与 browserUse provider，不注册任何虚拟服务）
  ctx.effect(() => ctx.systemPrompt.section({
    id:'cockpit.browser', priority:30,
    text:()=> '你可以调用浏览器工具进行搜索、网页抓取与交互操作。浏览器画面会实时显示在「控制台」tab 的预览框中。访问 GitHub 等公开仓库无需额外授权；私有仓库凭据从系统密钥库读取。',
  }), 'cockpit.console: prompt')

  registerRoute(ctx, '/console/state', (_req,res,send)=>{
    send(res,200,{ ok:true, ...cast.state, recent:cast.recent.slice(-40).reverse() })
  })

  /** SSE：连续帧流。面板可见时订阅，隐藏即退订（省电省带宽）。 */
  registerRoute(ctx, '/console/frames', (_req,res)=>{
    res.writeHead(200,{ 'content-type':'text/event-stream; charset=utf-8',
      'cache-control':'no-cache, no-transform', connection:'keep-alive' })
    frameClients.add(res)
    if (cast.lastData) res.write(`data: ${JSON.stringify({type:'frame',data:cast.lastData,at:Date.now()})}\n\n`)
    res.on('close', ()=>frameClients.delete(res))
  })

  registerRoute(ctx, '/console/actions', (_req,res)=>{
    res.writeHead(200,{ 'content-type':'text/event-stream; charset=utf-8',
      'cache-control':'no-cache, no-transform', connection:'keep-alive' })
    actionClients.add(res)
    res.write(`data: ${JSON.stringify({type:'state',...cast.state})}\n\n`)
    res.on('close', ()=>actionClients.delete(res))
  })

  registerRoute(ctx, '/console/attach', async (req,res,send)=>{
    const body = await readBody(req)
    const ok = cast.attach(body.endpoint || '')
    send(res, ok?200:400, { ok, state:cast.state })
  })

  registerRoute(ctx, '/console/screenshot', async (_req,res,send)=>{
    const shot = await cast.screenshot()
    if (!shot.ok) { send(res,503,shot); return }
    // 交给 Android 原生媒体能力存相册（系统通道，不是 App 内 UI）
    let saved = null
    try {
      const bridge = ctx.get('hostBridge')
      if (bridge?.invoke) saved = await bridge.invoke('media.saveImage', { data:shot.data, mime:shot.mime, name:`dsh-${Date.now()}.jpg` })
    } catch (e) { saved = { ok:false, error:String(e) } }
    send(res,200,{ ok:true, saved, url:shot.url })
  })

  /** 录像：真帧流无法在 WebView 内直接编码 MP4，如实转系统屏幕录制，不伪造按钮。 */
  registerRoute(ctx, '/console/record', async (_req,res,send)=>{
    let r = null
    try {
      const bridge = ctx.get('hostBridge')
      if (bridge?.invoke) r = await bridge.invoke('media.startScreenRecord', {})
    } catch (e) { r = { ok:false, error:String(e) } }
    cast.log('record', r?.ok ? 'system screen record started' : 'fallback to system recorder')
    send(res,200,{ ok:true, delegatedToSystem:true, result:r })
  })

  /** 异步干预：随时插话，进队列，AI 在下一个检查点读取，不打断、不重置。 */
  registerRoute(ctx, '/console/intervene', async (req,res,send)=>{
    const body = await readBody(req)
    const text = String(body.text||'').trim()
    if (!text) { send(res,400,{ok:false,error:'empty text'}); return }
    const entry = cast.log('intervene', text)
    // 与 cockpit-monitor 共用队列（monitor 负责推给 Agent 检查点）
    try { ctx.emit('cockpit/intervene', { text, at:entry.at, source:'console' }) } catch {}
    send(res,202,{ ok:true, queued:true, entry })
  })

  registerRoute(ctx, '/console/pause', async (req,res,send)=>{
    const body = await readBody(req)
    const paused = !!body.paused
    try { ctx.emit('cockpit/pause', { paused, source:'console' }) } catch {}
    cast.log('pause', paused ? 'paused' : 'resumed')
    send(res,200,{ ok:true, paused })
  })

  ctx.on('cockpit/browser-action', (e) => { if (e) cast.log(e.kind||'tool', e.detail||'', e.permission||'') })
  console.log('[cockpit] console ready; screencast awaiting CDP endpoint')
}

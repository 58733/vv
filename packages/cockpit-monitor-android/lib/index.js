/** Host 半区：任务事件总线 + 干预队列 + 暂停恢复 + 构建产物安装 + 通知栏进度。 */
import { registerRoute, readBody, state, redact } from '@dsh-android/cockpit-shared'
import { existsSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const name = 'cockpit-monitor'
export const inject = ['webServer','connection','systemPrompt']

const clients = new Set()
const lines = []
const queue = []
let paused = false

function push(line) {
  const entry = { at:new Date().toISOString(), ...line }
  lines.push(entry); if (lines.length > 400) lines.shift()
  state.patch({ tasks: lines.slice(-60) })
  const payload = `data: ${JSON.stringify({ type:'line', ...entry })}\n\n`
  for (const res of clients) { try { res.write(payload) } catch { clients.delete(res) } }
  // 通知栏进度镜像（复用官方 notify-android 的宿主能力）
  notify(entry)
}
function notify(entry) {
  try {
    const bridge = globalThis.__cockpitHostBridge
    if (bridge?.invoke) bridge.invoke('notify.show', {
      title:'DSH 驾驶舱', text:redact(String(entry.text||entry.kind||'')).slice(0,140),
      tag:'progress', ongoing:true,
    }).catch(()=>{})
  } catch {}
}

function productDir(env=process.env) {
  const ws = env.DSH_ANDROID_WORKSPACE || process.cwd()
  return join(ws, 'dist', 'apk')
}
function listProducts() {
  const d = productDir()
  if (!existsSync(d)) return []
  try {
    return readdirSync(d).filter(n=>n.endsWith('.apk')).map(n=>{
      const p = join(d,n), s = statSync(p)
      return { name:n, path:p, size:s.size, mtime:s.mtimeMs }
    }).sort((a,b)=>b.mtime-a.mtime)
  } catch { return [] }
}

export function apply(ctx) {
  ctx.on('cockpit/intervene', (e) => { if (e) { queue.push({ ...e, consumed:false }); push({ kind:'intervene', text:e.text, source:e.source }) } })
  ctx.on('cockpit/pause', (e) => { paused = !!e?.paused; push({ kind:'pause', text: paused?'已暂停':'已恢复' }) })
  ctx.on('cockpit/activity', (e) => { if (e) push({ kind:e.kind||'tool', text:e.text||'', tool:e.tool||'', command:e.command||'', file:e.file||'' }) })

  ctx.effect(() => ctx.systemPrompt.section({
    id:'cockpit.monitor', priority:40,
    text:()=> [
      '长任务执行期间，用户可随时从悬浮层或控制台插入新要求。',
      '新要求进入异步队列，你必须在下一个检查点读取并动态调整后续步骤；',
      '不得重置当前项目、不得丢失已完成进度。暂停期间可继续接收修正指令，恢复后带着新上下文继续执行。',
    ].join('\n'),
  }), 'cockpit.monitor: prompt')

  registerRoute(ctx, '/monitor/stream', (_req,res)=>{
    res.writeHead(200,{ 'content-type':'text/event-stream; charset=utf-8',
      'cache-control':'no-cache, no-transform', connection:'keep-alive' })
    clients.add(res)
    for (const l of lines.slice(-40)) res.write(`data: ${JSON.stringify({type:'line',...l})}\n\n`)
    res.on('close',()=>clients.delete(res))
  })
  registerRoute(ctx, '/monitor/state', (_req,res,send)=>{
    send(res,200,{ ok:true, paused, lines:lines.slice(-80).reverse(), queue:queue.filter(q=>!q.consumed), products:listProducts() })
  })
  registerRoute(ctx, '/monitor/intervene', async (req,res,send)=>{
    const body = await readBody(req)
    const text = String(body.text||'').trim()
    if (!text) { send(res,400,{ok:false,error:'empty'}); return }
    const e = { text, at:new Date().toISOString(), source:body.source||'overlay', consumed:false }
    queue.push(e); push({ kind:'intervene', text, source:e.source })
    send(res,202,{ ok:true, queued:true })
  })
  registerRoute(ctx, '/monitor/pause', async (req,res,send)=>{
    const body = await readBody(req)
    paused = !!body.paused
    push({ kind:'pause', text:paused?'已暂停（可继续输入修正指令）':'已恢复' })
    try { ctx.emit('cockpit/pause', { paused, source:'overlay' }) } catch {}
    send(res,200,{ ok:true, paused })
  })
  /** 检查点：Agent 在下一个检查点取走未消费的插话（消费但保留记录）。 */
  registerRoute(ctx, '/monitor/checkpoint', async (req,res,send)=>{
    const pending = queue.filter(q=>!q.consumed)
    for (const q of pending) q.consumed = true
    send(res,200,{ ok:true, paused, pending:pending.map(q=>({ text:q.text, at:q.at, source:q.source })) })
  })
  registerRoute(ctx, '/monitor/products', (_req,res,send)=>send(res,200,{ ok:true, products:listProducts() }))
  /** 产物一键安装：原生 Intent ACTION_VIEW + FileProvider，主对话流零安装卡片。 */
  registerRoute(ctx, '/monitor/install', async (req,res,send)=>{
    const body = await readBody(req)
    const name = String(body.name||'')
    const item = listProducts().find(p=>p.name===name)
    if (!item) { send(res,404,{ok:false,error:'apk not found'}); return }
    let r = null
    try {
      const bridge = ctx.get('hostBridge')
      if (bridge?.invoke) r = await bridge.invoke('apk.install', { path:item.path })
    } catch (e) { r = { ok:false, error:String(e) } }
    push({ kind:'install', text:`已拉起系统安装器：${name}` })
    send(res, r?.ok===false?500:200, { ok:!r || r.ok!==false, result:r })
  })
  registerRoute(ctx, '/monitor/activity', async (req,res,send)=>{
    const body = await readBody(req)
    push({ kind:body.kind||'tool', text:body.text||'', tool:body.tool||'', command:body.command||'', file:body.file||'' })
    send(res,202,{ ok:true })
  })
  console.log('[cockpit] monitor ready; overlay idle by default')
}

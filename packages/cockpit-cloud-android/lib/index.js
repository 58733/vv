/** Host 半区：S3 配置 / CloudStatusMonitor / SHA256 增量同步 / 存入摘要。 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { registerRoute, readBody, state, redactObject } from '@dsh-android/cockpit-shared'
import { endpointUrl, sign, probe, fileHash, fileSize } from './s3.js'

export const name = 'cockpit-cloud'
export const inject = ['webServer','connection','systemPrompt']

const CFG_FILE = () => join(process.env.DSH_ANDROID_WORKSPACE || process.cwd(), '.dsh', 'cockpit-cloud.json')
const LOG_FILE = () => join(process.env.DSH_ANDROID_WORKSPACE || process.cwd(), '.dsh', 'cockpit-cloud-log.jsonl')

function readConfig() {
  try { return JSON.parse(readFileSync(CFG_FILE(),'utf8')) } catch { return { endpoint:'', bucket:'', region:'us-east-1', pathStyle:true } }
}
function writeConfig(cfg) {
  const p = CFG_FILE(); mkdirSync(dirname(p), { recursive:true })
  // 凭据不写文件：只落 endpoint/bucket/region，secret 由 Keystore 持有
  const safe = { endpoint:cfg.endpoint||'', bucket:cfg.bucket||'', region:cfg.region||'us-east-1',
                 pathStyle:cfg.pathStyle!==false, compression:!!cfg.compression, quotaBytes:cfg.quotaBytes||0 }
  writeFileSync(p, JSON.stringify(safe,null,2))
  return safe
}
function appendLog(entry) {
  try { const p = LOG_FILE(); mkdirSync(dirname(p),{recursive:true})
    writeFileSync(p, JSON.stringify(redactObject(entry))+'\n', { flag:'a' }) } catch {}
}
function recentLogs(limit=5) {
  try {
    return readFileSync(LOG_FILE(),'utf8').trim().split('\n').filter(Boolean).slice(-limit)
      .map(l=>{ try { return JSON.parse(l) } catch { return null } }).filter(Boolean).reverse()
  } catch { return [] }
}

/** CloudStatusMonitor：连通性 / 鉴权 / 空间满，全部记录成可读状态。 */
export class CloudStatusMonitor {
  constructor(ctx) { this.ctx = ctx; this.timer = null; this.last = { connected:false, reason:'not-configured' } }
  async credentials() {
    try {
      const bridge = this.ctx.get('hostBridge')
      if (bridge && typeof bridge.invoke === 'function') {
        const r = await bridge.invoke('keystore.get', { name:'cockpit.s3' })
        if (r && r.ok && r.accessKey && r.secretKey) return { accessKey:r.accessKey, secretKey:r.secretKey }
      }
    } catch {}
    return { accessKey:process.env.DSH_COCKPIT_S3_AK||'', secretKey:process.env.DSH_COCKPIT_S3_SK||'' }
  }
  async check() {
    const cfg = { ...readConfig(), ...(await this.credentials()) }
    const r = await probe(cfg)
    this.last = { ...r, checkedAt:Date.now() }
    state.patch({ cloud: this.last })
    appendLog({ at:new Date().toISOString(), kind:'status', ...r })
    return this.last
  }
  start(intervalMs = 60000) {
    this.stop(); this.check().catch(()=>{})
    this.timer = setInterval(()=>this.check().catch(()=>{}), intervalMs)
    this.timer.unref?.()
  }
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = null } }
}

const monitor = { current:null }

/** 增量同步：按 SHA256 比对 .dsh/sync-index.json，只上传变化文件。 */
export async function syncWorkspace(ctx, { dryRun=false } = {}) {
  const ws = process.env.DSH_ANDROID_WORKSPACE || process.cwd()
  const m = monitor.current
  const cfg = { ...readConfig(), ...(await (m ? m.credentials() : { accessKey:'', secretKey:'' })) }
  const status = await probe(cfg)
  if (!status.connected) return { ok:false, reason:status.reason, uploaded:0, skipped:0 }
  const idxPath = join(ws,'.dsh','sync-index.json')
  let index = {}
  try { index = JSON.parse(readFileSync(idxPath,'utf8')) } catch {}
  const files = []
  const walk = (d, depth=0) => {
    if (depth > 8) return
    let entries = []; try { entries = readdirSync(d,{withFileTypes:true}) } catch { return }
    for (const e of entries) {
      const p = join(d,e.name)
      if (e.isDirectory()) { if (!['node_modules','.git','.pnpm-cache'].includes(e.name)) walk(p,depth+1) }
      else if (e.isFile() && statSync(p).size < 8_000_000) files.push(p)
    }
  }
  walk(ws)
  let uploaded=0, skipped=0, bytes=0
  const next = {}
  for (const p of files) {
    const rel = relative(ws,p).replaceAll('\\','/')
    const digest = await fileHash(p)
    next[rel] = digest
    if (index[rel] === digest) { skipped++; continue }
    if (dryRun) { uploaded++; bytes += fileSize(p); continue }
    const body = readFileSync(p)
    const hash = createHash('sha256').update(body).digest('hex')
    const { url } = endpointUrl(cfg, `cockpit/${rel}`)
    const hdrs = sign(cfg, 'PUT', `cockpit/${rel}`, {}, hash)
    try {
      const r = await fetch(url, { method:'PUT', headers:{ ...hdrs, 'content-type':'application/octet-stream' }, body })
      if (!r.ok) throw new Error(`PUT ${r.status}`)
      uploaded++; bytes += body.length
      appendLog({ at:new Date().toISOString(), kind:'put', path:rel, size:body.length })
    } catch (e) {
      appendLog({ at:new Date().toISOString(), kind:'put-failed', path:rel, error:String(e) })
    }
  }
  if (!dryRun) { mkdirSync(dirname(idxPath),{recursive:true}); writeFileSync(idxPath, JSON.stringify(next,null,2)) }
  const quota = cfg.quotaBytes || 5*1024*1024*1024
  return { ok:true, uploaded, skipped, bytes, usedBytes:bytes, freeBytes:Math.max(0, quota-bytes) }
}

export function apply(ctx) {
  monitor.current = new CloudStatusMonitor(ctx)
  monitor.current.start()

  // 云端断开时 AI 只在对话内回纯文本，禁止弹网页错误（官方 systemPrompt.section）
  ctx.effect(() => ctx.systemPrompt.section({
    id:'cockpit.cloud', priority:20,
    text:()=> '云端记忆通过 S3 兼容协议增量同步。若云端不可用，只在对话内以纯文本提示「云端暂不可用」，不要抛网页错误弹窗、不要中断当前任务。',
  }), 'cockpit.cloud: prompt')

  registerRoute(ctx, '/cloud/status', (_req,res,send)=>{
    const c = readConfig()
    send(res,200,{ ok:true, ...(monitor.current?.last||{connected:false,reason:'not-configured'}),
      endpoint:c.endpoint, bucket:c.bucket, compression:!!c.compression,
      quotaBytes:c.quotaBytes||5*1024*1024*1024, recent:recentLogs(5) })
  })
  registerRoute(ctx, '/cloud/config', async (req,res,send)=>{
    if (req.method === 'POST') {
      const body = await readBody(req)
      const next = writeConfig({ ...readConfig(), ...body })
      // 凭据单独交给 Android Keystore，绝不写进配置文件 / 日志
      if (body.accessKey || body.secretKey) {
        try {
          const bridge = ctx.get('hostBridge')
          if (bridge?.invoke) await bridge.invoke('keystore.put', { name:'cockpit.s3',
            accessKey:String(body.accessKey||''), secretKey:String(body.secretKey||'') })
        } catch (e) { send(res,200,{ ok:false, error:'keystore unavailable: '+String(e) }); return }
      }
      const status = await monitor.current.check()
      send(res,200,{ ok:true, config:next, status }); return
    }
    send(res,200,{ ok:true, config:readConfig() })
  })
  registerRoute(ctx, '/cloud/sync', async (req,res,send)=>{
    const body = req.method === 'POST' ? await readBody(req) : {}
    const r = await syncWorkspace(ctx, { dryRun:!!body.dryRun })
    appendLog({ at:new Date().toISOString(), kind:'sync', ...r })
    send(res, r.ok?200:503, r)
  })
  console.log('[cockpit] cloud ready; CloudStatusMonitor started')
}

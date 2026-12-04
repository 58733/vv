/**
 * S3 兼容签名（SigV4）与增量同步。纯 Node 实现，不引入第三方 SDK（载荷剪裁更稳）。
 * 凭据绝不落盘：只在进程内由 Kotlin Keystore 通过 keystore.get 返回，用完即弃。
 */
import { createHash, createHmac } from 'node:crypto'
import { createReadStream, statSync } from 'node:fs'

const sha256 = (b) => createHash('sha256').update(b).digest('hex')
const hmac = (k, s) => createHmac('sha256', k).update(s).digest()
const uriEncode = (s) => encodeURIComponent(String(s)).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())

export function endpointUrl(cfg, key, query = {}) {
  const base = String(cfg.endpoint || '').replace(/\/+$/, '')
  const pathStyle = cfg.pathStyle !== false
  const host = pathStyle ? `${base}/${uriEncode(cfg.bucket)}` : `${String(cfg.bucket)}.${base.replace(/^https?:\/\//,'')}`
  const prefix = pathStyle ? host : `https://${host}`
  const path = `/${String(key).split('/').map(uriEncode).join('/')}`
  const qs = Object.entries(query).map(([k,v]) => `${uriEncode(k)}=${uriEncode(v)}`).join('&')
  return { url: prefix + path + (qs ? '?' + qs : ''), path }
}

/** 生成 Authorization 头（AWS SigV4，兼容 MinIO / COS / R2 / 自建）。 */
export function sign(cfg, method, key, query = {}, payloadHash = 'UNSIGNED-PAYLOAD', headers = {}) {
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const { path } = endpointUrl(cfg, key, query)
  const region = cfg.region || 'us-east-1'
  const service = 's3'
  const scope = `${dateStamp}/${region}/${service}/aws4_request`
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date'
  const host = new URL(endpointUrl(cfg, key, query).url).host
  const canonical = [method, path,
    Object.entries(query).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${uriEncode(k)}=${uriEncode(v)}`).join('&'),
    `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`,
    signedHeaders, payloadHash].join('\n')
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n')
  const kDate = hmac(`AWS4${cfg.secretKey}`, dateStamp)
  const kRegion = hmac(kDate, region), kService = hmac(kRegion, service), kSign = hmac(kService, 'aws4_request')
  const sig = createHmac('sha256', kSign).update(stringToSign).digest('hex')
  return {
    authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${sig}`,
    'x-amz-date': amzDate, 'x-amz-content-sha256': payloadHash,
  }
}

/** 文件哈希（增量同步判重）。大文件流式，避免整文件进内存。 */
export function fileHash(path) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    const s = createReadStream(path)
    s.on('data', c => hash.update(c)); s.on('end', () => resolve(hash.digest('hex'))); s.on('error', reject)
  })
}

export function fileSize(path) { try { return statSync(path).size } catch { return 0 } }

/** HEAD-like 探测：用 GET ?max-keys=0 检查桶连通性与鉴权，返回结构化状态。 */
export async function probe(cfg, fetchImpl = fetch) {
  if (!cfg || !cfg.endpoint || !cfg.bucket || !cfg.accessKey || !cfg.secretKey) {
    return { connected:false, reason:'not-configured' }
  }
  const { url } = endpointUrl(cfg, '', { 'list-type':'2', 'max-keys':'0' })
  const hdrs = sign(cfg, 'GET', '', { 'list-type':'2', 'max-keys':'0' })
  const ac = new AbortController(); const timer = setTimeout(()=>ac.abort(), 8000)
  try {
    const r = await fetchImpl(url, { method:'GET', headers:{ ...hdrs, host:new URL(url).host }, signal:ac.signal })
    if (r.status === 200 || r.status === 204) return { connected:true, reason:'ok' }
    if (r.status === 401 || r.status === 403) return { connected:false, reason:'auth-failed', status:r.status }
    if (r.status === 507 || r.status === 413) return { connected:false, reason:'quota-full', status:r.status }
    return { connected:false, reason:`http-${r.status}`, status:r.status }
  } catch (e) {
    return { connected:false, reason: ac.signal.aborted ? 'timeout' : 'network-error', detail:String(e && e.message || e) }
  } finally { clearTimeout(timer) }
}

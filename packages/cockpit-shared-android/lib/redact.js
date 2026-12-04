/** 出口统一脱敏：日志、诊断包、回传给模型的上下文都要过这一层。 */
const PATTERNS = [
  { re: /sk-[A-Za-z0-9_\-]{12,}/g, to: 'sk-***' },
  { re: /ghp_[A-Za-z0-9]{20,}/g, to: 'ghp_***' },
  { re: /gho_[A-Za-z0-9]{20,}/g, to: 'gho_***' },
  { re: /github_pat_[A-Za-z0-9_]{20,}/g, to: 'github_pat_***' },
  { re: /Bearer\s+[A-Za-z0-9._\-]{12,}/gi, to: 'Bearer ***' },
  { re: /(["']?(?:api[_-]?key|access[_-]?key|secret[_-]?key|token|password|authorization)["']?\s*[:=]\s*["']?)([^\s"',}]{6,})/gi, to: '$1***' },
  { re: /(AKIA|ASIA)[A-Z0-9]{12,}/g, to: 'AKIA***' },
]
export function redact(input) {
  let out = typeof input === 'string' ? input : JSON.stringify(input ?? '')
  for (const p of PATTERNS) out = out.replace(p.re, p.to)
  return out
}
export function redactObject(value) {
  try { return JSON.parse(redact(JSON.stringify(value))) } catch { return { redacted: true } }
}
/** 环境变量白名单：只暴露非敏感 DSH_ANDROID_*，与 facts-android 同纪律。 */
export function safeEnv(env = process.env) {
  const values = {}, omitted = []
  for (const [k, v] of Object.entries(env)) {
    if (!k.startsWith('DSH_ANDROID_')) continue
    if (/TOKEN|KEY|SECRET|PASSWORD|AUTH|COOKIE|CREDENTIAL|SESSION/i.test(k)) { omitted.push(k); continue }
    if (v !== undefined) values[k] = String(v)
  }
  return { values, omitted: omitted.sort() }
}

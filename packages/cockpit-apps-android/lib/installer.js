/**
 * 一键安装器。走底包已有的 @dsh-android/market 发布的 desktopPnpm 服务：
 *   runPlugin(args, invokingDir, signal) -> { stdout, stderr, done, cancel }
 * 契约见 packages/market-android/lib/index.js:10-11（read-only，未 patch）。
 * 特性检测：服务拿不到 → 如实降级为「跳过（宿主未提供 desktopPnpm）」，绝不伪造成功。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export function resolveDesktopPnpm(ctx) {
  if (!ctx || typeof ctx.get !== 'function') return null
  let svc = null
  try { svc = ctx.get('desktopPnpm') } catch { svc = null }
  if (svc && typeof svc.runPlugin === 'function') return svc
  return null
}

export function resolveProfileDir(ctx, env = process.env) {
  let pc = null
  try { pc = typeof ctx.get === 'function' ? ctx.get('profileContext') : null } catch { pc = null }
  if (pc && typeof pc.dir === 'string' && pc.dir.length > 0) return pc.dir
  const fallback = env.DSH_PROFILE_DIR ?? env.DSH_ANDROID_PROFILE_DIR
  return typeof fallback === 'string' && fallback !== '' ? fallback : null
}

/** 收集 handle 的 stdout/stderr，绝不让它无界增长。 */
function drain(stream, cap = 16000) {
  let out = ''
  if (!stream || typeof stream.on !== 'function') return Promise.resolve('')
  return new Promise(resolve => {
    stream.on('data', c => { out += String(c); if (out.length > cap) out = out.slice(-cap) })
    stream.on('end', () => resolve(out))
    stream.on('error', () => resolve(out))
  })
}

/** 判断 bundled 包是否真的在载荷里物化（assemble-payload 自动收 @dsh-android/）。 */
function bundledInstalled(spec, env = process.env) {
  const short = spec.replace('@dsh-android/', '')
  const roots = []
  if (env.DSH_PAYLOAD_DIR) roots.push(env.DSH_PAYLOAD_DIR)
  roots.push(process.cwd())
  for (const root of roots) {
    for (const rel of [join('dsh','node_modules','@dsh-android',short,'package.json'),
                       join('node_modules','@dsh-android',short,'package.json')]) {
      const p = join(root, rel)
      if (!existsSync(p)) continue
      try { const m = JSON.parse(readFileSync(p,'utf8')); if (m && m.name === spec) return m.version ?? 'local' } catch {}
    }
  }
  return null
}

/**
 * 串行安装整组。onProgress(item) 每个状态变化都推一次 → 面板实时显示。
 * @returns {Promise<{items:Array, ok:boolean, summary:{installed:number,skipped:number,failed:number}}>}
 */
export async function installAll(ctx, manifest, onProgress, options = {}) {
  const pnpm = resolveDesktopPnpm(ctx)
  const dir = resolveProfileDir(ctx)
  const signal = options.signal
  const items = manifest.map(m => ({ ...m, status:'pending', detail:'', version:null }))
  const emit = (item) => { try { onProgress && onProgress({ ...item }) } catch {} }
  const summary = { installed:0, skipped:0, failed:0 }

  for (const item of items) {
    if (signal?.aborted) { item.status = 'failed'; item.detail = '已取消'; emit(item); summary.failed++; continue }
    item.status = 'running'; item.detail = item.bundled ? '核对载荷物化' : '拉取并安装'; emit(item)

    if (item.bundled) {
      const version = bundledInstalled(item.spec)
      if (version) {
        item.status = 'installed'; item.version = version; item.detail = '随包已物化，激活就绪'
        summary.installed++; emit(item); continue
      }
      // 物化树里没有：仍尝试走 pnpm（明早打包会物化，这里如实记跳过，不假装成功）
      if (!pnpm || !dir) {
        item.status = 'skipped'; item.detail = '载荷未物化且宿主未提供 desktopPnpm'; summary.skipped++; emit(item); continue
      }
    }

    if (!pnpm || !dir) {
      item.status = 'skipped'; item.detail = '宿主未提供 desktopPnpm / profile 目录'; summary.skipped++; emit(item); continue
    }

    try {
      const handle = pnpm.runPlugin(['add', item.spec], dir, signal)
      const [out, err, result] = await Promise.all([
        drain(handle.stdout), drain(handle.stderr), handle.done,
      ])
      const exitCode = result?.exitCode ?? 1
      if (exitCode === 0) {
        item.status = 'installed'; item.version = 'resolved'; item.detail = out.trim().slice(-160) || '安装完成'
        summary.installed++
      } else {
        item.status = 'failed'; item.detail = (err.trim() || `exit ${exitCode}`).slice(-240); summary.failed++
      }
    } catch (e) {
      item.status = 'failed'; item.detail = String(e && e.message || e).slice(0, 240); summary.failed++
    }
    emit(item)
  }
  return { items, ok: summary.failed === 0, summary }
}

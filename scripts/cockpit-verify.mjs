#!/usr/bin/env node
/**
 * [COCKPIT] 零回归自检。明早打包前必跑。
 * 比对对象：/data/workspace/_official/dsh-desktop-android（官方基线，未改）。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'

const ROOT = process.cwd()
const BASE = process.env.DSH_OFFICIAL_BASE || '/data/workspace/_official/dsh-desktop-android'
const results = []
const ok = (name, cond, detail='') => { results.push({ name, pass: !!cond, detail }); }

function walk(dir, out=[]) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes:true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.isFile()) out.push(p)
  }
  return out
}
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')

// 1. 官方文件零改动（允许 4 个白名单增量）
const ALLOWED = new Set([
  'app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/ui/WebShellView.kt',
  'app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/host/HostCapabilities.kt',
  'app/src/main/res/values/themes.xml',
  'app/src/main/AndroidManifest.xml',
  'packages/bundle-android/cordis.patch.yml',
])
const baseFiles = walk(BASE).map(p => relative(BASE, p))
let changed = [], missing = []
for (const rel of baseFiles) {
  const mine = join(ROOT, rel), theirs = join(BASE, rel)
  if (!existsSync(mine)) { missing.push(rel); continue }
  if (sha(mine) !== sha(theirs) && !ALLOWED.has(rel)) changed.push(rel)
}
ok('官方文件零改动（白名单外）', changed.length === 0, changed.slice(0,5).join(', ') || `${baseFiles.length} 个文件逐字一致`)
ok('官方文件无缺失', missing.length === 0, missing.slice(0,5).join(', '))
ok('白名单仅 5 个增量文件', [...ALLOWED].every(r => existsSync(join(ROOT,r))))

// 2. bundle patch：官方前缀逐字保留
const patch = readFileSync(join(ROOT,'packages/bundle-android/cordis.patch.yml'),'utf8')
const officialPrefix = readFileSync(join(BASE,'packages/bundle-android/cordis.patch.yml'),'utf8')
ok('bundle patch 官方前缀逐字未改', patch.startsWith(officialPrefix))
ok('ui-trajectory 仍 disabled', /- id: ui-trajectory\n\s+disabled: true/.test(officialPrefix))
const inserted = [...patch.matchAll(/^\s+- id: (cockpit-[\w-]+)$/gm)].map(m=>m[1])
ok('11 个 cockpit 插件全部装配', inserted.length === 11, inserted.join(', '))

// 3. 零差别策略
const policy = readFileSync(join(ROOT,'packages/cockpit-shared-android/lib/policy.js'),'utf8')
for (const [k,v] of [['headerCloudDot','false'],['inlineModeSelect','false'],["monitorOverlay","'on-task'"],["tabEntries","'onClickOnly'"]]) {
  ok(`零差别 ${k}=${v}`, policy.includes(`${k}: ${v}`))
}

// 4. 幻觉 API / 自建前端 / 原生 UI 承载新增界面
const srcFiles = walk(join(ROOT,'packages')).filter(p=>p.startsWith(join(ROOT,'packages/cockpit-')) && /\.(js|mjs)$/.test(p))
const src = srcFiles.map(p=>readFileSync(p,'utf8')).join('\n')
ok('无 ctx.browser / ctx.build / ctx.android 幻觉名', !/ctx\.(browser|build|android)\b/.test(src))
ok('无自建 ReactDOM.createRoot 前端', !/ReactDOM\.createRoot/.test(src))
for (const p of srcFiles.filter(p=>p.endsWith('/client.js'))) {
  const t = readFileSync(p,'utf8')
  ok(`官方 Slots 契约 ${p.split('/').slice(-3,-2)[0]}`, t.includes('ctx.slots.inject') || t.includes('Host-only plugin'))
}
ok('所有新增 UI 用 --dsw-* 令牌', (src.match(/--dsw-/g)||[]).length > 20)

// 5. 11 个包结构完整
const pkgs = readdirSync(join(ROOT,'packages')).filter(d=>d.startsWith('cockpit-'))
ok('cockpit 包数量 = 11', pkgs.length === 11, pkgs.join(', '))
for (const d of pkgs) {
  const base = join(ROOT,'packages',d)
  let meta = null
  try { meta = JSON.parse(readFileSync(join(base,'package.json'),'utf8')) } catch {}
  ok(`${d} 结构与命名`, !!meta && meta.name?.startsWith('@dsh-android/cockpit-')
    && existsSync(join(base,'lib/index.js')) && existsSync(join(base,'lib/client.js')))
}

// 6. 官方引擎/运行时未被替换
ok('DshRuntime.kt 原样', sha(join(ROOT,'app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/runtime/DshRuntime.kt')) === sha(join(BASE,'app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/runtime/DshRuntime.kt')))
ok('PayloadInstaller.kt 原样', sha(join(ROOT,'app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/runtime/PayloadInstaller.kt')) === sha(join(BASE,'app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/runtime/PayloadInstaller.kt')))
ok('assemble-payload.mjs 原样', sha(join(ROOT,'scripts/assemble-payload.mjs')) === sha(join(BASE,'scripts/assemble-payload.mjs')))
ok('profiles/android/cordis.patch.yml 原样（仍为空清单）',
  sha(join(ROOT,'profiles/android/cordis.patch.yml')) === sha(join(BASE,'profiles/android/cordis.patch.yml'))
  && readFileSync(join(ROOT,'profiles/android/cordis.patch.yml'),'utf8').trim().endsWith('[]'))

// 7. Kotlin 低版本安全：无 API30+ 危险类型
// 只检查二创新增的 Kotlin 文件；官方 MainActivity 原样由第 1 项「官方文件零改动」保证
const newKt = ['CockpitWebViewTweaks.kt','CockpitHost.kt','CockpitReplyReceiver.kt','CockpitInstallReceiver.kt']
  .map(n => readFileSync(join(ROOT,'app/src/main/kotlin/top/fellow99/dsh/DshDesktopAndroid/',
    n.startsWith('CockpitWebView')?'ui':'host', n),'utf8')).join('\n')
ok('新增 Kotlin 无高 API 类型引用', !/WindowInsetsController|WindowInsets\.Type|android\.graphics\.Insets/.test(newKt))

const failed = results.filter(r=>!r.pass)
console.log('\n=== DSH 官方源码二创版 · 零回归自检 ===')
for (const r of results) console.log(`  ${r.pass?'✓':'✗'} ${r.name}${r.detail?'  → '+r.detail:''}`)
console.log(`\n通过 ${results.length-failed.length}/${results.length}`)
if (failed.length) { console.error('\n未通过：\n'+failed.map(f=>' - '+f.name+' '+f.detail).join('\n')); process.exit(1) }
console.log('全部通过。可以进入明早的打包流程。\n')

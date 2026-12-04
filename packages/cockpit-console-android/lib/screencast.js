/**
 * CDP 实时帧流采集器。
 *
 * 关键澄清（已在深度研究里实证）：壳 WebView 的调试开关只在 debug 构建开
 * （WebShellView.kt:165），但 AI 操作的浏览器是 browserUse provider 启动/附加的
 * **另一台独立 Chromium**，其 CDP 由 provider 自己持有，与壳调试开关无关 → release 可用。
 *
 * 连接来源优先级：
 *   1) ctx.browserUse provider 通过 ctx.event 下发的 'cockpit/cdp-endpoint'（ws://127.0.0.1:9222/devtools/page/...）
 *   2) DSH_COCKPIT_CDP_WS 环境变量
 *   3) 都没有 → 如实 stopped(reason='no-cdp-endpoint')，不伪造画面
 *
 * 底包 logs/20261104-1/evidence/cdp.mjs 已实测该 CDP 通道可用（Page.captureScreenshot）。
 */
const DEFAULT_FPS = 12

export class Screencast {
  constructor({ onFrame, onState, onAction, fps = DEFAULT_FPS, quality = 60, maxWidth = 720 } = {}) {
    this.onFrame = onFrame || (()=>{})
    this.onState = onState || (()=>{})
    this.onAction = onAction || (()=>{})
    this.fps = fps; this.quality = quality; this.maxWidth = maxWidth
    this.ws = null; this.id = 0; this.pending = new Map()
    this.state = { running:false, url:'', since:0, frames:0, fps:0, reason:'idle' }
    this.recent = []; this.lastFrameAt = 0; this.reconnectTimer = null
  }

  /** 官方 provider 注册时把 CDP endpoint 交给这里（ctx.browserUse 独占注册，不重复造 provider）。 */
  attach(endpoint) {
    if (!endpoint || typeof endpoint !== 'string' || !endpoint.startsWith('ws')) {
      this.setState({ running:false, reason:'no-cdp-endpoint' }); return false
    }
    this.endpoint = endpoint
    this.connect()
    return true
  }

  setState(patch) {
    this.state = { ...this.state, ...patch }
    this.onState({ ...this.state })
  }

  connect() {
    if (this.ws) { try { this.ws.close() } catch {} }
    const WS = globalThis.WebSocket
    if (typeof WS !== 'function') { this.setState({ running:false, reason:'no-websocket-in-runtime' }); return }
    let ws
    try { ws = new WS(this.endpoint) } catch (e) {
      this.setState({ running:false, reason:'cdp-connect-failed', detail:String(e) }); return
    }
    this.ws = ws
    ws.onopen = async () => {
      try {
        await this.call('Page.enable'); await this.call('Runtime.enable')
        await this.call('Page.startScreencast', {
          format:'jpeg', quality:this.quality, maxWidth:this.maxWidth, maxHeight:1280, everyNthFrame:1,
        })
        await this.refreshUrl()
        this.setState({ running:true, reason:'ok', since:Date.now() })
      } catch (e) { this.setState({ running:false, reason:'cdp-init-failed', detail:String(e) }) }
    }
    ws.onmessage = (ev) => {
      let msg; try { msg = JSON.parse(String(ev.data)) } catch { return }
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
        return
      }
      if (msg.method === 'Page.screencastFrame') this.onCdpFrame(msg.params)
      else if (msg.method === 'Page.frameNavigated') {
        const url = msg.params?.frame?.url
        if (url && !url.startsWith('devtools://')) this.onNavigate(url)
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        this.log('console', (msg.params?.args||[]).map(a=>a.value??a.description??'').join(' ').slice(0,160))
      }
    }
    ws.onerror = () => this.setState({ running:false, reason:'cdp-ws-error' })
    ws.onclose = () => {
      this.setState({ running:false, reason:'cdp-closed' })
      // 断线自愈：provider 可能还在启动，5 秒后重连
      if (!this.stopped) { clearTimeout(this.reconnectTimer); this.reconnectTimer = setTimeout(()=>this.connect(), 5000); this.reconnectTimer.unref?.() }
    }
  }

  call(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== 1) { reject(new Error('cdp not connected')); return }
      const mid = ++this.id
      this.pending.set(mid, { resolve, reject })
      try { this.ws.send(JSON.stringify({ id:mid, method, params })) } catch (e) { this.pending.delete(mid); reject(e) }
      setTimeout(() => { if (this.pending.has(mid)) { this.pending.delete(mid); reject(new Error('timeout '+method)) } }, 12000)
    })
  }

  onCdpFrame(p) {
    // 限帧：provider 推得比目标 fps 快时丢弃，避免手机带宽/电量被打满
    const now = Date.now()
    const minGap = 1000 / this.fps
    if (now - this.lastFrameAt < minGap) {
      this.call('Page.screencastFrameAck', { sessionId:p.sessionId }).catch(()=>{})
      return
    }
    this.lastFrameAt = now
    const frames = this.state.frames + 1
    const elapsed = Math.max(1, now - (this.state.since || now))
    this.setState({ frames, fps: Math.round(frames * 1000 / Math.min(elapsed, 10000)) })
    this.lastData = p.data
    this.lastMeta = p.metadata || {}
    this.onFrame({ data:p.data, sessionId:p.sessionId, metadata:p.metadata, at:now })
    this.call('Page.screencastFrameAck', { sessionId:p.sessionId }).catch(()=>{})
  }

  async refreshUrl() {
    try {
      const r = await this.call('Runtime.evaluate', { expression:'location.href', returnByValue:true })
      const url = r?.result?.value
      if (typeof url === 'string' && url !== this.state.url) this.onNavigate(url)
    } catch {}
  }

  onNavigate(url) {
    const prev = this.state.url
    if (prev && prev !== url) this.log('navigate', `${prev} → ${url}`)
    this.setState({ url, since:Date.now() })
    this.log('visit', url)
  }

  /** 权限 / 动作日志：工具调用、点击、输入、导航、截图都记。 */
  log(kind, detail, permission = '') {
    const entry = { at:new Date().toISOString(), kind, detail:String(detail).slice(0,240), permission }
    this.recent.push(entry); if (this.recent.length > 200) this.recent.shift()
    this.onAction(entry)
    return entry
  }

  /** 截图：取当前帧（真画面，不是文字状态），交给 Kotlin media.saveImage 存相册。 */
  async screenshot() {
    if (!this.lastData) return { ok:false, error:'no-frame-yet' }
    this.log('screenshot', this.state.url)
    return { ok:true, data:this.lastData, mime:'image/jpeg', url:this.state.url }
  }

  stop() {
    this.stopped = true; clearTimeout(this.reconnectTimer)
    try { this.call('Page.stopScreencast').catch(()=>{}) } catch {}
    try { this.ws?.close() } catch {}
    this.setState({ running:false, reason:'stopped' })
  }
}

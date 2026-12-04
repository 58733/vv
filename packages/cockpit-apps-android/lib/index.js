/** Host 半区：一键安装 / 一键运行的状态机 + 路由 + System Prompt 注入。 */
import { registerRoute, readBody, state } from '@dsh-android/cockpit-shared'
import { APPS_MANIFEST, RUN_INSTRUCTION } from './manifest.js'
import { installAll } from './installer.js'

export const name = 'cockpit-apps'
export const inject = ['webServer', 'connection', 'systemPrompt']

let running = null

function snapshot() {
  return { phase: running ? 'running' : (state.getSnapshot().apps.phase || 'idle'),
           items: state.getSnapshot().apps.items, instruction: RUN_INSTRUCTION }
}

export function apply(ctx) {
  // 超长 System Prompt 注入（官方真实 API）：让 AI 即使新会话也吃透全局准则
  ctx.effect(() => ctx.systemPrompt.section({
    id: 'cockpit.apps', priority: 10,
    text: () => [
      '你运行在「全功能 AI 驾驶舱」中，拥有完整 Linux 工具链与宽松联网能力。',
      '可直接克隆 GitHub / GitLab / Gitee 公开仓库，可按需 pip/apt-get/npm install 补齐工具。',
      '应用插件由「一键安装」统一装配，安装完成后按面板清单逐项启用并回显，不需用户逐条下发。',
      '云端断开时只在对话内以纯文本提示「云端暂不可用」，禁止抛网页错误弹窗。',
      '长任务执行中用户可随时插话；新要求进入队列，在下一个检查点读取并调整后续步骤，不重置项目、不丢进度。',
    ].join('\n'),
  }), 'cockpit.apps: system prompt')

  registerRoute(ctx, '/apps', async (req, res, send) => {
    if (req.method === 'POST') {
      const body = await readBody(req)
      const action = String(body.action || '')
      if (action === 'install-all') {
        if (running) { send(res, 409, { ok:false, error:'已有安装任务在运行' }); return }
        running = { startedAt: Date.now() }
        state.patch({ apps: { phase:'running', items: APPS_MANIFEST.map(m => ({ ...m, status:'pending', detail:'' })) } })
        send(res, 202, { ok:true, phase:'running' })
        // 异步执行，不阻塞请求；进度通过共享 store 推给面板
        installAll(ctx, APPS_MANIFEST, (item) => {
          const cur = state.getSnapshot().apps.items
          const next = cur.map(x => x.id === item.id ? item : x)
          state.patch({ apps: { phase:'running', items: next } })
        }).then(result => {
          state.patch({ apps: { phase:'done', items: result.items, summary: result.summary, finishedAt: Date.now() } })
          running = null
        }).catch(e => {
          state.patch({ apps: { phase:'failed', error:String(e && e.message || e), finishedAt: Date.now() } })
          running = null
        })
        return
      }
      if (action === 'run') {
        // 一键运行：Host 侧把指令写进工作区，Client 侧用官方 inputActions 提交同一条
        send(res, 200, { ok:true, instruction: RUN_INSTRUCTION })
        return
      }
      if (action === 'cancel') {
        send(res, 200, { ok:true, note:'取消由 AbortController 在下次安装触发时生效' })
        return
      }
      send(res, 400, { ok:false, error:'unknown action' }); return
    }
    send(res, 200, { ok:true, ...snapshot() })
  })

  registerRoute(ctx, '/apps/stream', (_req, res) => {
    // SSE：面板实时看到每个插件状态变化，不用轮询
    res.writeHead(200, { 'content-type':'text/event-stream; charset=utf-8',
      'cache-control':'no-cache, no-transform', connection:'keep-alive' })
    const send = () => { try { res.write(`data: ${JSON.stringify(snapshot())}\n\n`) } catch {} }
    send()
    const off = state.subscribe(send)
    const timer = setInterval(send, 15000)
    res.on('close', () => { clearInterval(timer); off() })
  })

  console.log('[cockpit] apps ready; manifest=' + APPS_MANIFEST.length + ' items')
}

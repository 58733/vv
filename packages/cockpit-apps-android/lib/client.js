/**
 * Client 半区：官方右侧栏 tab「应用」+ 官方添加插件菜单行。
 * 真实契约（rc.5 packages/client/ui-sidebar-browser/src/client/index.ts）：
 *   inject = ['slots','locale','sidebarRight','sidebarRightTabs']
 *   ctx.sidebarRightTabs.register(definition)
 *   ctx.slots.register({ name:'sidebar.right.pane.tab', key: definition.id }, Body)
 *   ctx.slots.register({ name:'sidebar.right.pane.tab.title', key: definition.id }, Title)
 * 不产生首屏像素：tab 只有用户主动打开才渲染。
 */
window.__ModuleLoader__.load({
  id: '@dsh-android/cockpit-apps',
  factory: (require) => {
    var module = { exports: {} }; var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    const React = require('react'); const h = React.createElement
    const P = (() => { try { return require('@deepseek-ai/dsh-client-ui-primitives') } catch { return null } })()

    const NS = 'cockpit.apps'
    const ID = '@dsh-android/cockpit-apps'
    const KIND = 'cockpitApps'
    const zh = { title:'应用', install:'一键安装并运行', installing:'安装中…', run:'一键运行',
      retry:'重试失败项', idle:'尚未安装', done:'全部就绪', hint:'后台自动按依赖顺序装好并回显，无需逐个查找或逐条发指令',
      status:{ pending:'等待', running:'安装中', installed:'已安装 / 已启用', skipped:'跳过', failed:'失败' } }
    const en = { title:'Apps', install:'Install & Run', installing:'Installing…', run:'Run',
      retry:'Retry failed', idle:'Not installed', done:'All ready', hint:'Installs in dependency order and reports back automatically',
      status:{ pending:'Pending', running:'Installing', installed:'Installed / Enabled', skipped:'Skipped', failed:'Failed' } }

    const S = {
      wrap:{ padding:'var(--dsw-space-4, 16px)', display:'flex', flexDirection:'column', gap:'var(--dsw-space-3, 12px)',
             color:'var(--dsw-text-primary, inherit)', font:'var(--dsw-font-body, inherit)', minHeight:0 },
      row:{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px',
            border:'1px solid var(--dsw-border, rgba(128,128,128,.24))',
            borderRadius:'var(--dsw-radius-md, 10px)', background:'var(--dsw-surface-1, transparent)' },
      dot:(s)=>({ width:8, height:8, borderRadius:999, flex:'none',
        background: s==='installed' ? 'var(--dsw-color-success, #2ea043)' : s==='failed' ? 'var(--dsw-color-danger, #e5534b)'
          : s==='running' ? 'var(--dsw-color-warning, #d29922)' : 'var(--dsw-text-tertiary, #888)' }),
      label:{ flex:1, minWidth:0, fontSize:13, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' },
      note:{ fontSize:11, color:'var(--dsw-text-tertiary, #888)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'46%' },
      btn:(primary)=>({ padding:'8px 14px', borderRadius:'var(--dsw-radius-md, 10px)', cursor:'pointer',
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
        background: primary ? 'var(--dsw-color-primary, #1296db)' : 'var(--dsw-surface-2, transparent)',
        color: primary ? '#fff' : 'var(--dsw-text-primary, inherit)', fontSize:13, fontWeight:600 }),
      hint:{ fontSize:11, color:'var(--dsw-text-tertiary, #888)', lineHeight:1.6 },
    }

    function useApps() {
      const [data, setData] = React.useState({ phase:'idle', items:[], instruction:'' })
      React.useEffect(() => {
        let es = null, alive = true
        const pull = () => fetch('/_cockpit/apps').then(r=>r.json()).then(j=>{ if(alive && j.ok) setData(j) }).catch(()=>{})
        pull()
        try { es = new EventSource('/_cockpit/apps/stream'); es.onmessage = (e)=>{ try { setData(JSON.parse(e.data)) } catch {} } } catch {}
        return () => { alive=false; if (es) es.close() }
      }, [])
      return data
    }

    function post(action) {
      return fetch('/_cockpit/apps', { method:'POST', headers:{'content-type':'application/json'},
        body: JSON.stringify({ action }) }).then(r=>r.json())
    }

    /** 面板本体。props 含官方 session 标准 prop inputActions（slots.md:115-116）。 */
    function AppsBody(props) {
      const t = props.t || ((k)=> (zh[k] ?? en[k] ?? k))
      const data = useApps()
      const [busy, setBusy] = React.useState(false)
      const inputActions = props.inputActions || null

      const runInstruction = React.useCallback(async () => {
        const r = await post('run')
        const text = r.instruction || data.instruction
        if (!text) return
        // 官方标准 prop：把合并指令一次性送进当前会话，用户不用一条条发
        if (inputActions && typeof inputActions.submit === 'function') { inputActions.submit(text); return }
        if (inputActions && typeof inputActions.send === 'function') { inputActions.send(text); return }
        if (inputActions && typeof inputActions.insertText === 'function') { inputActions.insertText(text); return }
        // 降级：官方 inputActions 未暴露 submit 时，写入剪贴板并提示（不伪造成功）
        try { await navigator.clipboard.writeText(text) } catch {}
      }, [data.instruction, inputActions])

      const installAndRun = React.useCallback(async () => {
        setBusy(true)
        try { await post('install-all'); await runInstruction() } finally { setBusy(false) }
      }, [runInstruction])

      const items = data.items || []
      const doneCount = items.filter(x=>x.status==='installed').length
      const phaseText = data.phase==='running' ? t('installing') : data.phase==='done' ? t('done') : t('idle')

      return h('div', { style:S.wrap },
        h('div', { style:{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' } },
          h('button', { style:S.btn(true), disabled:busy || data.phase==='running', onClick:installAndRun },
            busy || data.phase==='running' ? t('installing') : t('install')),
          h('button', { style:S.btn(false), onClick:runInstruction }, t('run')),
          h('span', { style:S.hint }, `${phaseText} · ${doneCount}/${items.length||15}`)),
        h('div', { style:S.hint }, t('hint')),
        items.map(item => h('div', { key:item.id, style:S.row },
          h('span', { style:S.dot(item.status) }),
          h('span', { style:S.label }, item.label || item.id),
          h('span', { style:S.note }, item.detail || (t('status') && t('status')[item.status]) || item.note || item.status))),
      )
    }

    function AppsTitle(props) { const t = props.t || ((k)=>zh[k]??k); return h('span', null, t('title')) }

    /** 官方添加插件菜单里的一行：展开菜单才可见，首屏零像素。 */
    function AddAllAction(props) {
      const t = props.t || ((k)=>zh[k]??k)
      const onClick = async () => {
        await post('install-all')
        if (props.onDismiss) props.onDismiss()
      }
      return h('button', { style:S.btn(false), onClick }, t('install'))
    }

    function definition(t) {
      return {
        id: ID, kind: KIND, multiple:false, priority:'builtin',
        title: () => t('title'),
        guide: [{ id:'apps', order:80, title:()=>t('title'), description:()=>t('hint') }],
      }
    }

    const inject = ['slots','locale','sidebarRight','sidebarRightTabs']

    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'cockpit.apps: locale')
      ctx.effect(() => ctx.sidebarRightTabs.register(definition(t)), 'cockpit.apps: tab type')
      ctx.slots.inject('sidebar.right.pane.tab', () =>
        ctx.slots.inject('sidebar.right.pane.tab.title', () =>
          ctx.slots.inject('plugins.add.actions', function* () {
            yield ctx.slots.register({ name:'sidebar.right.pane.tab', key:ID, locale:NS }, AppsBody)
            yield ctx.slots.register({ name:'sidebar.right.pane.tab.title', key:ID, locale:NS }, AppsTitle)
            yield ctx.slots.register({ name:'plugins.add.actions', id:'cockpit.apps.addAll', order:90, locale:NS }, AddAllAction)
          }),
        ),
      )
    }

    exports.apply = apply; exports.inject = inject; exports.NS = NS; exports.ID = ID
    exports.AppsBody = AppsBody; exports.AddAllAction = AddAllAction
    return module.exports
  },
})

/**
 * Client 半区：shell.overlay（list/root）里的贴边悬浮监控层。
 * ★ 空闲态返回 null —— 冷启动首屏与官方逐像素一致；只有 AI 任务运行时才浮现。
 */
window.__ModuleLoader__.load({
  id:'@dsh-android/cockpit-monitor',
  factory:(require)=>{
    var module={exports:{}};var exports=module.exports
    Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
    const React=require('react');const h=React.createElement
    const NS='cockpit.monitor'
    const zh={title:'执行监控',idle:'待命',pause:'暂停',resume:'恢复',placeholder:'随时插入新要求…',
      send:'插入',products:'构建产物',install:'安装',clear:'收起',hint:'新要求进入队列，AI 在下一个检查点读取，不打断当前任务'}
    const en={title:'Monitor',idle:'Idle',pause:'Pause',resume:'Resume',placeholder:'New instruction…',
      send:'Inject',products:'Artifacts',install:'Install',clear:'Hide',hint:'Queued for the next checkpoint'}
    const S={ball:{position:'fixed',right:12,bottom:'calc(var(--dsw-space-6, 24px) + 64px)',zIndex:60,
        width:44,height:44,borderRadius:999,cursor:'move',display:'grid',placeItems:'center',
        background:'var(--dsw-surface-2, #1b222c)',border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
        boxShadow:'0 6px 20px rgba(0,0,0,.28)',color:'var(--dsw-text-primary, inherit)'},
      panel:{position:'fixed',right:12,bottom:'calc(var(--dsw-space-6, 24px) + 116px)',width:'min(340px, 88vw)',
        maxHeight:'52vh',zIndex:60,display:'flex',flexDirection:'column',
        background:'var(--dsw-surface-1, #141a22)',color:'var(--dsw-text-primary, inherit)',
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
        borderRadius:'var(--dsw-radius-lg, 14px)',boxShadow:'0 14px 40px rgba(0,0,0,.36)',overflow:'hidden'},
      head:{display:'flex',alignItems:'center',gap:8,padding:'9px 12px',fontSize:12,fontWeight:600,
        borderBottom:'1px solid var(--dsw-border, rgba(128,128,128,.2))'},
      body:{flex:1,overflowY:'auto',padding:'8px 12px',fontSize:11,lineHeight:1.6,
        fontFamily:'ui-monospace, SFMono-Regular, Menlo, monospace'},
      row:{display:'flex',gap:6,padding:'7px 0',borderTop:'1px solid var(--dsw-border, rgba(128,128,128,.14))'},
      input:{flex:1,minWidth:0,padding:'6px 8px',fontSize:11,boxSizing:'border-box',
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',borderRadius:8,
        background:'var(--dsw-surface-2, transparent)',color:'var(--dsw-text-primary, inherit)'},
      btn:(p)=>({padding:'5px 9px',borderRadius:8,cursor:'pointer',fontSize:11,
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
        background:p?'var(--dsw-color-primary, #1296db)':'var(--dsw-surface-2, transparent)',
        color:p?'#fff':'var(--dsw-text-primary, inherit)'}),
      hint:{fontSize:10,color:'var(--dsw-text-tertiary, #888)',padding:'0 12px 8px'}}

    function useMonitor(){
      const [d,setD]=React.useState({paused:false,lines:[],products:[]})
      React.useEffect(()=>{
        let alive=true,es=null
        const pull=()=>fetch('/_cockpit/monitor/state').then(r=>r.json()).then(j=>{if(alive&&j.ok)setD(j)}).catch(()=>{})
        pull()
        try{es=new EventSource('/_cockpit/monitor/stream');es.onmessage=(e)=>{
          try{const m=JSON.parse(e.data);if(m.type==='line')setD(p=>({...p,lines:[m,...p.lines].slice(0,80)}))}catch{}}}catch{}
        const it=setInterval(pull,6000)
        return()=>{alive=false;clearInterval(it);if(es)es.close()}
      },[])
      return d
    }

    function MonitorOverlay(props){
      const t=props.t||((k)=>zh[k]??k)
      const policy=(props.policy||{})
      const d=useMonitor()
      const [open,setOpen]=React.useState(false),[text,setText]=React.useState('')
      // 首屏零差别：策略非 on-task 且无活动行 → 不渲染任何东西
      const active=d.lines.length>0
      if(policy.monitorOverlay==='off'||(policy.monitorOverlay==='on-task'&&!active)) return null
      const post=(path,body)=>fetch('/_cockpit'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})}).then(r=>r.json())
      const inject=async()=>{const v=text.trim();if(!v)return;await post('/monitor/intervene',{text:v});setText('')}
      return h('div',null,
        h('div',{style:S.ball,title:t('title'),onClick:()=>setOpen(!open)},
          h('span',{style:{fontSize:16}},'◈')),
        open && h('div',{style:S.panel},
          h('div',{style:S.head},h('span',null,t('title')),
            h('span',{style:{flex:1}}),
            h('button',{style:S.btn(false),onClick:async()=>{await post('/monitor/pause',{paused:!d.paused})}},d.paused?t('resume'):t('pause')),
            h('button',{style:S.btn(false),onClick:()=>setOpen(false)},t('clear'))),
          h('div',{style:S.body},
            d.lines.length?d.lines.map((l,i)=>h('div',{key:i,style:{padding:'2px 0'}},
              `${String(l.at||'').slice(11,19)} [${l.kind}] ${l.tool?'· '+l.tool+' ':''}${l.command||l.file||l.text||''}`))
              :h('div',null,t('idle'))),
          d.products.length>0&&h('div',{style:{...S.body,borderTop:'1px solid var(--dsw-border, rgba(128,128,128,.2))'}},
            h('div',{style:{fontWeight:600,marginBottom:4}},t('products')),
            d.products.map(p=>h('div',{key:p.name,style:S.row},
              h('span',{style:{flex:1,overflow:'hidden',textOverflow:'ellipsis'}},`${p.name} · ${Math.round(p.size/1024/1024)}MB`),
              h('button',{style:S.btn(true),onClick:()=>post('/monitor/install',{name:p.name})},t('install'))))),
          h('div',{style:S.row},
            h('input',{style:S.input,value:text,placeholder:t('placeholder'),onChange:e=>setText(e.target.value),
              onKeyDown:e=>{if(e.key==='Enter')inject()}}),
            h('button',{style:S.btn(true),onClick:inject},t('send'))),
          h('div',{style:S.hint},t('hint'))))
    }

    const inject=['slots','locale']
    function apply(ctx){
      const NSLOC=NS
      ctx.effect(()=>ctx.locale.register(NSLOC,{zh,en}),'cockpit.monitor: locale')
      ctx.slots.inject('shell.overlay',()=>ctx.slots.register(
        {name:'shell.overlay',id:'cockpit.monitor.overlay',order:900,locale:NSLOC,
         inject:()=>({policy:(globalThis.__cockpitPolicy||{monitorOverlay:'on-task'})})},
        MonitorOverlay))
    }
    exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.MonitorOverlay=MonitorOverlay
    return module.exports
  },
})

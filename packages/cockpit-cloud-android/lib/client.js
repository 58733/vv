/** Client 半区：云端 tab（云朵 + 绿/橙状态点 + 纯 Web 面板），零首屏像素。 */
window.__ModuleLoader__.load({
  id: '@dsh-android/cockpit-cloud',
  factory: (require) => {
    var module={exports:{}}; var exports=module.exports
    Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
    const React=require('react'); const h=React.createElement
    const NS='cockpit.cloud', ID='@dsh-android/cockpit-cloud', KIND='cockpitCloud'
    const zh={title:'云端记忆',connected:'已连接',abnormal:'异常 · 未配置',free:'云端剩余空间',
      recent:'AI 存入内容',empty:'暂无存入记录。AI 保存文件、克隆仓库或同步后会在此列出摘要。',
      sync:'立即同步',syncing:'同步中…',expand:'扩容与配置',compress:'启用压缩模式',
      switchCfg:'切换更高容量 S3 配置',plugin:'第三方记忆插件接入指引',save:'保存配置',
      offline:'断开时 AI 只会在对话内以纯文本提示「云端暂不可用」，不会弹出网页错误。'}
    const en={title:'Cloud Memory',connected:'Connected',abnormal:'Abnormal · Not configured',free:'Free space',
      recent:'AI saved',empty:'No records yet.',sync:'Sync now',syncing:'Syncing…',expand:'Capacity & config',
      compress:'Enable compression',switchCfg:'Switch higher-capacity S3',plugin:'Third-party memory plugin guide',
      save:'Save config',offline:'When offline the AI only replies in plain text.'}

    const S={
      wrap:{padding:'var(--dsw-space-4, 16px)',display:'flex',flexDirection:'column',gap:12,color:'var(--dsw-text-primary, inherit)',minHeight:0},
      head:{display:'flex',alignItems:'center',gap:10,fontSize:15,fontWeight:600},
      dot:(ok)=>({width:9,height:9,borderRadius:999,background:ok?'var(--dsw-color-success, #2ea043)':'var(--dsw-color-warning, #d29922)'}),
      card:{padding:'12px 14px',border:'1px solid var(--dsw-border, rgba(128,128,128,.24))',
            borderRadius:'var(--dsw-radius-md, 10px)',background:'var(--dsw-surface-1, transparent)'},
      row:{display:'flex',justifyContent:'space-between',gap:10,fontSize:12,padding:'4px 0'},
      btn:(primary)=>({padding:'8px 14px',borderRadius:'var(--dsw-radius-md, 10px)',cursor:'pointer',
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
        background:primary?'var(--dsw-color-primary, #1296db)':'var(--dsw-surface-2, transparent)',
        color:primary?'#fff':'var(--dsw-text-primary, inherit)',fontSize:13,fontWeight:600}),
      input:{width:'100%',padding:'7px 9px',fontSize:12,boxSizing:'border-box',
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',borderRadius:8,
        background:'var(--dsw-surface-2, transparent)',color:'var(--dsw-text-primary, inherit)'},
      hint:{fontSize:11,color:'var(--dsw-text-tertiary, #888)',lineHeight:1.6},
      item:{fontSize:12,padding:'6px 0',borderBottom:'1px solid var(--dsw-border, rgba(128,128,128,.14))'},
    }

    /** 云朵矢量（Lucide cloud 几何，取自官方图标体系，非手绘）。 */
    function CloudIcon(props){
      const s=props.size||16
      return h('svg',{width:s,height:s,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
        'stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'},
        h('path',{d:'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z'}))
    }
    /** 状态点：绿=正常 / 橙=异常。只在云端 tab 与设置页出现，不进主对话工具栏。 */
    function StatusDot(props){
      return h('span',{style:{display:'inline-flex',alignItems:'center',gap:4}},
        h(CloudIcon,{size:props.size||16}), h('span',{style:S.dot(!!props.ok)}))
    }

    function useCloud(){
      const [d,setD]=React.useState({connected:false,reason:'not-configured',recent:[],quotaBytes:5*1024**3})
      React.useEffect(()=>{ let alive=true
        const pull=()=>fetch('/_cockpit/cloud/status').then(r=>r.json()).then(j=>{if(alive&&j.ok)setD(j)}).catch(()=>{})
        pull(); const t=setInterval(pull,30000); return()=>{alive=false;clearInterval(t)} },[])
      return d
    }
    const mb=(n)=> n>=1024**3 ? (n/1024**3).toFixed(1)+' GB' : Math.round(n/1024**2)+' MB'

    function CloudBody(props){
      const t=props.t||((k)=>zh[k]??k), d=useCloud()
      const [busy,setBusy]=React.useState(false), [open,setOpen]=React.useState(false)
      const [cfg,setCfg]=React.useState({endpoint:'',bucket:'',region:'us-east-1',accessKey:'',secretKey:''})
      const sync=async()=>{ setBusy(true); try{await fetch('/_cockpit/cloud/sync',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})}finally{setBusy(false)} }
      const save=async()=>{ await fetch('/_cockpit/cloud/config',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(cfg)}) }
      return h('div',{style:S.wrap},
        h('div',{style:S.head}, h(StatusDot,{ok:d.connected,size:18}), h('span',null,t('title')),
          h('span',{style:{fontSize:11,fontWeight:400,color:'var(--dsw-text-tertiary, #888)'}}, d.connected?t('connected'):t('abnormal'))),
        h('div',{style:S.card},
          h('div',{style:S.row},h('span',null,'S3 兼容协议 · 凭据加密存储于系统密钥库'),h('span',null,d.connected?'在线':'离线')),
          h('div',{style:S.row},h('span',null,t('free')),
            h('span',null,`${mb(d.freeBytes ?? d.quotaBytes)} / ${mb(d.quotaBytes)}`))),
        h('div',null,h('div',{style:{fontSize:12,fontWeight:600,marginBottom:4}},t('recent')),
          (d.recent||[]).length ? d.recent.map((x,i)=>h('div',{key:i,style:S.item},
            `${x.kind==='put'?'保存了文件':x.kind==='sync'?'同步了工作区':x.kind==='clone'?'克隆了仓库':'状态检查'} · ${x.path||x.reason||''}`))
            : h('div',{style:S.hint},t('empty'))),
        h('div',{style:{display:'flex',gap:8,flexWrap:'wrap'}},
          h('button',{style:S.btn(true),disabled:busy,onClick:sync},busy?t('syncing'):t('sync'))),
        h('div',null,
          h('button',{style:S.btn(false),onClick:()=>setOpen(!open)},t('expand')),
          open && h('div',{style:{...S.card,marginTop:8,display:'flex',flexDirection:'column',gap:6}},
            ['endpoint','bucket','region','accessKey','secretKey'].map(k=>
              h('input',{key:k,style:S.input,placeholder:k,type:k.includes('Key')?'password':'text',
                value:cfg[k],onChange:e=>setCfg({...cfg,[k]:e.target.value})})),
            h('button',{style:S.btn(true),onClick:save},t('save')),
            h('div',{style:S.hint},t('compress')+' · '+t('switchCfg')),
            h('div',{style:S.hint},t('plugin')))),
        h('div',{style:S.hint},t('offline')))
    }
    function CloudTitle(props){const t=props.t||((k)=>zh[k]??k);return h('span',null,t('title'))}
    /** 设置页扩展：官方 plugins.bundle.config 槽，展开设置才可见。 */
    function CloudSettingsEntry(props){
      const t=props.t||((k)=>zh[k]??k)
      return h('div',{style:S.row},h(StatusDot,{ok:props.connected}),h('span',null,t('title')+' · '+t('expand')))
    }
    function definition(t){return{id:ID,kind:KIND,multiple:false,priority:'builtin',title:()=>t('title'),
      guide:[{id:'cloud',order:70,title:()=>t('title'),description:()=>t('offline')}]}}
    const inject=['slots','locale','sidebarRight','sidebarRightTabs']
    function apply(ctx){
      const t=ctx.locale.bind(NS)
      ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'cockpit.cloud: locale')
      ctx.effect(()=>ctx.sidebarRightTabs.register(definition(t)),'cockpit.cloud: tab type')
      ctx.slots.inject('sidebar.right.pane.tab',()=>
        ctx.slots.inject('sidebar.right.pane.tab.title',()=>
          ctx.slots.inject('plugins.bundle.config',function*(){
            yield ctx.slots.register({name:'sidebar.right.pane.tab',key:ID,locale:NS},CloudBody)
            yield ctx.slots.register({name:'sidebar.right.pane.tab.title',key:ID,locale:NS},CloudTitle)
            yield ctx.slots.register({name:'plugins.bundle.config',id:'cockpit.cloud.config',order:70,locale:NS},CloudSettingsEntry)
          })))
    }
    exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.ID=ID
    exports.StatusDot=StatusDot;exports.CloudBody=CloudBody
    return module.exports
  },
})

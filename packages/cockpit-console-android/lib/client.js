/** Client 半区：官方 tab 里的实时画面预览框（连续绘制 CDP 帧，不是截图/文字）。 */
window.__ModuleLoader__.load({
  id:'@dsh-android/cockpit-console',
  factory:(require)=>{
    var module={exports:{}};var exports=module.exports
    Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
    const React=require('react');const h=React.createElement
    const NS='cockpit.console',ID='@dsh-android/cockpit-console',KIND='cockpitConsole'
    const zh={title:'控制台',live:'实时执行流',preview:'实时画面预览',url:'当前网址',stay:'停留',
      logs:'权限与动作日志',shot:'截图',record:'录像',intervene:'异步干预（随时插话，不打断任务）',
      send:'插入指令',pause:'暂停',resume:'恢复',noSignal:'等待浏览器画面…',fps:'帧率'}
    const en={title:'Console',live:'Live stream',preview:'Live preview',url:'URL',stay:'Dwell',
      logs:'Permissions & actions',shot:'Screenshot',record:'Record',intervene:'Async intervention',
      send:'Inject',pause:'Pause',resume:'Resume',noSignal:'Waiting for browser frame…',fps:'FPS'}
    const S={wrap:{padding:'var(--dsw-space-3, 12px)',display:'flex',flexDirection:'column',gap:10,minHeight:0,
        color:'var(--dsw-text-primary, inherit)'},
      preview:{width:'100%',aspectRatio:'16 / 10',borderRadius:'var(--dsw-radius-md, 10px)',
        border:'1px solid var(--dsw-border, rgba(128,128,128,.24))',background:'var(--dsw-surface-2, #0b0f14)',
        objectFit:'contain',display:'block'},
      row:{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',fontSize:12},
      card:{padding:'9px 11px',border:'1px solid var(--dsw-border, rgba(128,128,128,.24))',
        borderRadius:'var(--dsw-radius-md, 10px)',background:'var(--dsw-surface-1, transparent)'},
      btn:(p)=>({padding:'6px 11px',borderRadius:8,cursor:'pointer',fontSize:12,
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
        background:p?'var(--dsw-color-primary, #1296db)':'var(--dsw-surface-2, transparent)',
        color:p?'#fff':'var(--dsw-text-primary, inherit)'}),
      input:{flex:1,minWidth:140,padding:'7px 9px',fontSize:12,boxSizing:'border-box',
        border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',borderRadius:8,
        background:'var(--dsw-surface-2, transparent)',color:'var(--dsw-text-primary, inherit)'},
      logbox:{maxHeight:170,overflowY:'auto',fontSize:11,lineHeight:1.6,
        fontFamily:'ui-monospace, SFMono-Regular, Menlo, monospace'},
      hint:{fontSize:11,color:'var(--dsw-text-tertiary, #888)'}}

    function useActions(){
      const [logs,setLogs]=React.useState([])
      React.useEffect(()=>{
        fetch('/_cockpit/console/state').then(r=>r.json()).then(j=>{if(j.ok)setLogs((j.recent||[]).slice(0,40))}).catch(()=>{})
        const es=new EventSource('/_cockpit/console/actions')
        es.onmessage=(e)=>{try{const m=JSON.parse(e.data);if(m.type==='action')setLogs(p=>[m,...p].slice(0,60))}catch{}}
        return()=>es.close()
      },[])
      return logs
    }

    function ConsoleBody(props){
      const t=props.t||((k)=>zh[k]??k)
      const logs=useActions()
      const [text,setText]=React.useState(''),[paused,setPaused]=React.useState(false)
      const [state,setState]=React.useState({running:false,url:'',since:0,fps:0,reason:'idle'})
      const [hasFrame,setHasFrame]=React.useState(false)
      const canvasRef=React.useRef(null)

      React.useEffect(()=>{
        let alive=true,frames=null,actions=null
        const draw=(data)=>{
          const img=new Image()
          img.onload=()=>{
            const c=canvasRef.current;if(!c||!alive)return
            const ctx=c.getContext('2d')
            const ratio=Math.min(c.width/img.width,c.height/img.height)||1
            const w=img.width*ratio,hh=img.height*ratio
            ctx.fillStyle='#0b0f14';ctx.fillRect(0,0,c.width,c.height)
            ctx.drawImage(img,(c.width-w)/2,(c.height-hh)/2,w,hh)
            setHasFrame(true)
          }
          img.src='data:image/jpeg;base64,'+data
        }
        try{frames=new EventSource('/_cockpit/console/frames');frames.onmessage=(e)=>{
          try{const m=JSON.parse(e.data);if(m.type==='frame'&&m.data)draw(m.data)}catch{}}}catch{}
        try{actions=new EventSource('/_cockpit/console/actions');actions.onmessage=(e)=>{
          try{const m=JSON.parse(e.data);if(m.type==='state')setState(m)
              else if(m.type==='action'){} }catch{}}}catch{}
        const poll=()=>fetch('/_cockpit/console/state').then(r=>r.json()).then(j=>{if(alive&&j.ok)setState(j)}).catch(()=>{})
        poll();const it=setInterval(poll,5000)
        return()=>{alive=false;clearInterval(it);if(frames)frames.close();if(actions)actions.close()}
      },[])
      React.useEffect(()=>{
        const c=canvasRef.current;if(!c)return
        const ro=new ResizeObserver(()=>{const r=c.getBoundingClientRect()
          if(r.width>0){c.width=Math.round(r.width*2);c.height=Math.round(c.width*10/16)}})
        ro.observe(c);return()=>ro.disconnect()
      },[])

      const post=(path,body)=>fetch('/_cockpit'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})}).then(r=>r.json())
      const inject=async()=>{const v=text.trim();if(!v)return
        await post('/console/intervene',{text:v});setText('')}
      const togglePause=async()=>{const next=!paused;await post('/console/pause',{paused:next});setPaused(next)}
      const shot=async()=>{await post('/console/screenshot',{})}
      const record=async()=>{await post('/console/record',{})}
      const dwell=state.since?Math.round((Date.now()-state.since)/1000):0

      return h('div',{style:S.wrap},
        h('div',{style:{fontSize:14,fontWeight:600}},t('title')+' · '+t('live')),
        // ★ 实时画面预览框：连续帧，不是静态截图
        h('canvas',{ref:canvasRef,style:S.preview,width:640,height:400}),
        h('div',{style:S.row},
          h('span',{style:S.hint},hasFrame?`${t('preview')} · ${state.fps||0} ${t('fps')}`:t('noSignal')),
          h('span',{style:{flex:1}}),h('span',{style:S.hint},`${t('stay')} ${dwell}s`)),
        h('div',{style:{...S.card,fontSize:11,wordBreak:'break-all'}},`${t('url')}: ${state.url||'—'}`),
        h('div',{style:S.row},
          h('button',{style:S.btn(false),onClick:shot},t('shot')),
          h('button',{style:S.btn(false),onClick:record},t('record')),
          h('button',{style:S.btn(false),onClick:togglePause},paused?t('resume'):t('pause'))),
        h('div',{style:{fontSize:12,fontWeight:600}},t('logs')),
        h('div',{style:{...S.card,...S.logbox}},
          logs.length?logs.map((l,i)=>h('div',{key:i},`${String(l.at||'').slice(11,19)} [${l.kind}] ${l.detail||''}${l.permission?' · '+l.permission:''}`))
            :h('div',{style:S.hint},'—')),
        h('div',{style:S.hint},t('intervene')),
        h('div',{style:S.row},
          h('input',{style:S.input,value:text,placeholder:t('intervene'),onChange:e=>setText(e.target.value),
            onKeyDown:e=>{if(e.key==='Enter')inject()}}),
          h('button',{style:S.btn(true),onClick:inject},t('send'))))
    }
    function ConsoleTitle(props){const t=props.t||((k)=>zh[k]??k);return h('span',null,t('title'))}
    function definition(t){return{id:ID,kind:KIND,multiple:false,priority:'builtin',title:()=>t('title'),
      guide:[{id:'console',order:60,title:()=>t('title'),description:()=>t('preview')}]}}
    const inject=['slots','locale','sidebarRight','sidebarRightTabs']
    function apply(ctx){
      const t=ctx.locale.bind(NS)
      ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'cockpit.console: locale')
      ctx.effect(()=>ctx.sidebarRightTabs.register(definition(t)),'cockpit.console: tab type')
      ctx.slots.inject('sidebar.right.pane.tab',()=>
        ctx.slots.inject('sidebar.right.pane.tab.title',()=>function*(){
          yield ctx.slots.register({name:'sidebar.right.pane.tab',key:ID,locale:NS},ConsoleBody)
          yield ctx.slots.register({name:'sidebar.right.pane.tab.title',key:ID,locale:NS},ConsoleTitle)
        }()))
    }
    exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.ID=ID;exports.ConsoleBody=ConsoleBody
    return module.exports
  },
})

/** Client 半区：设置页模型列表扩展（官方 ui-settings 槽），主对话零品牌标识。 */
window.__ModuleLoader__.load({id:'@dsh-android/cockpit-models',factory:(require)=>{
  var module={exports:{}};var exports=module.exports
  Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
  const React=require('react');const h=React.createElement
  const NS='cockpit.models'
  const zh={title:'模型提供方',custom:'自定义提供方',base:'Base URL',key:'API Key',proto:'协议类型',save:'保存',active:'当前'}
  const en={title:'Providers',custom:'Custom provider',base:'Base URL',key:'API Key',proto:'Protocol',save:'Save',active:'Active'}
  const S={wrap:{padding:'var(--dsw-space-3, 12px)',display:'flex',flexDirection:'column',gap:8,color:'var(--dsw-text-primary, inherit)'},
    row:{display:'flex',alignItems:'center',gap:9,padding:'8px 10px',border:'1px solid var(--dsw-border, rgba(128,128,128,.24))',
      borderRadius:'var(--dsw-radius-md, 10px)',background:'var(--dsw-surface-1, transparent)'},
    logo:{width:26,height:26,borderRadius:8,flex:'none',display:'grid',placeItems:'center',fontSize:10,fontWeight:700,
      background:'var(--dsw-surface-2, #222)',border:'1px solid var(--dsw-border, rgba(128,128,128,.3))'},
    name:{flex:1,minWidth:0,fontSize:12,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'},
    ver:{fontSize:10,color:'var(--dsw-text-tertiary, #888)'},
    input:{width:'100%',padding:'6px 8px',fontSize:11,boxSizing:'border-box',border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
      borderRadius:8,background:'var(--dsw-surface-2, transparent)',color:'var(--dsw-text-primary, inherit)'},
    btn:(p)=>({padding:'6px 11px',borderRadius:8,cursor:'pointer',fontSize:11,border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
      background:p?'var(--dsw-color-primary, #1296db)':'var(--dsw-surface-2, transparent)',color:p?'#fff':'var(--dsw-text-primary, inherit)'})}
  function ModelsSettings(props){
    const t=props.t||((k)=>zh[k]??k)
    const [d,setD]=React.useState({active:'deepseek',providers:[],custom:null})
    const [custom,setCustom]=React.useState({baseUrl:'',apiKey:'',protocol:'openai',model:''})
    const [key,setKey]=React.useState('')
    React.useEffect(()=>{fetch('/_cockpit/models').then(r=>r.json()).then(j=>{if(j.ok)setD(j)}).catch(()=>{})},[])
    const save=async(p)=>{await fetch('/_cockpit/models',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify(p.active?{active:p.active,apiKey:key}:{custom})}).then(r=>r.json())}
    return h('div',{style:S.wrap},
      h('div',{style:{fontSize:13,fontWeight:600}},t('title')),
      (d.providers||[]).map(p=>h('div',{key:p.id,style:S.row},
        h('span',{style:S.logo},p.logo||'??'),
        h('span',{style:S.name},`${p.name} · ${p.model}`),
        h('span',{style:S.ver},p.version||''),
        h('button',{style:S.btn(d.active===p.id),onClick:()=>save({active:p.id})},d.active===p.id?t('active'):t('save')))),
      h('input',{style:S.input,placeholder:t('key'),type:'password',value:key,onChange:e=>setKey(e.target.value)}),
      h('div',{style:{fontSize:12,fontWeight:600,marginTop:4}},t('custom')),
      ['baseUrl','apiKey','model'].map(k=>h('input',{key:k,style:S.input,placeholder:k,type:k==='apiKey'?'password':'text',
        value:custom[k],onChange:e=>setCustom({...custom,[k]:e.target.value})})),
      h('button',{style:S.btn(true),onClick:()=>save({})},t('save')))
  }
  const inject=['slots','locale']
  function apply(ctx){
    ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'cockpit.models: locale')
    ctx.slots.inject('ui-settings.models.providers',()=>ctx.slots.register(
      {name:'ui-settings.models.providers',id:'cockpit.models.list',order:80,locale:NS},ModelsSettings))
  }
  exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.ModelsSettings=ModelsSettings
  return module.exports
}})

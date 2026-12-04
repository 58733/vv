/** Client 半区：conversation.input.left（list/session），默认收起 → 首屏零差别。 */
window.__ModuleLoader__.load({id:'@dsh-android/cockpit-preset',factory:(require)=>{
  var module={exports:{}};var exports=module.exports
  Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
  const React=require('react');const h=React.createElement
  const NS='cockpit.preset';const zh={daily:'日常',expert:'专家'};const en={daily:'Daily',expert:'Expert'}
  const S={sel:{padding:'4px 8px',fontSize:11,borderRadius:8,
    border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
    background:'var(--dsw-surface-2, transparent)',color:'var(--dsw-text-primary, inherit)'}}
  function ModeSwitch(props){
    const policy=props.policy||{}
    if(policy.inlineModeSelect===false)return null   // 首屏一模一样
    const t=props.t||((k)=>zh[k]??k)
    const [mode,setMode]=React.useState('daily')
    React.useEffect(()=>{fetch('/_cockpit/preset').then(r=>r.json()).then(j=>{if(j.ok)setMode(j.mode)}).catch(()=>{})},[])
    const change=async(v)=>{const r=await fetch('/_cockpit/preset',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({mode:v})}).then(x=>x.json());if(r.ok)setMode(v)}
    return h('select',{style:S.sel,value:mode,onChange:e=>change(e.target.value),'aria-label':'mode'},
      h('option',{value:'daily'},t('daily')),h('option',{value:'expert'},t('expert')))
  }
  const inject=['slots','locale']
  function apply(ctx){
    ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'cockpit.preset: locale')
    ctx.slots.inject('conversation.input.left',()=>ctx.slots.register(
      {name:'conversation.input.left',id:'cockpit.preset.switch',order:80,locale:NS,
       inject:()=>({policy:globalThis.__cockpitPolicy||{inlineModeSelect:false}})},ModeSwitch))
  }
  exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.ModeSwitch=ModeSwitch
  return module.exports
}})

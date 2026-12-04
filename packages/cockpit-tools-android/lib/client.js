/** Client 半区：无独立 UI；仅提供「导入 .txt/.md 超长提示词」的设置页入口。 */
window.__ModuleLoader__.load({id:'@dsh-android/cockpit-tools',factory:(require)=>{
  var module={exports:{}};var exports=module.exports
  Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
  const React=require('react');const h=React.createElement
  const NS='cockpit.tools';const zh={title:'工具链与全局指令',import:'导入 .txt / .md 准则',done:'已注入'};const en={title:'Toolchain & Prompt',import:'Import .txt / .md',done:'Injected'}
  const S={wrap:{padding:'var(--dsw-space-3, 12px)',display:'flex',flexDirection:'column',gap:8,color:'var(--dsw-text-primary, inherit)'},
    btn:{padding:'6px 11px',borderRadius:8,cursor:'pointer',fontSize:11,border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
      background:'var(--dsw-surface-2, transparent)',color:'var(--dsw-text-primary, inherit)'}}
  function ToolsSettings(props){
    const t=props.t||((k)=>zh[k]??k);const [n,setN]=React.useState(0)
    const pick=()=>{
      const i=document.createElement('input');i.type='file';i.accept='.txt,.md,text/plain,text/markdown'
      i.onchange=()=>{const f=i.files&&i.files[0];if(!f)return;const r=new FileReader()
        r.onload=()=>fetch('/_cockpit/tools/import',{method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({text:String(r.result||'')})}).then(x=>x.json()).then(j=>{if(j.ok)setN(j.chars)})
        r.readAsText(f)};i.click()}
    return h('div',{style:S.wrap},h('div',{style:{fontSize:13,fontWeight:600}},t('title')),
      h('button',{style:S.btn,onClick:pick},t('import')),n>0&&h('span',null,`${t('done')} ${n} chars`))
  }
  const inject=['slots','locale']
  function apply(ctx){
    ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'cockpit.tools: locale')
    ctx.slots.inject('ui-settings.general.extra',()=>ctx.slots.register(
      {name:'ui-settings.general.extra',id:'cockpit.tools.import',order:90,locale:NS},ToolsSettings))
  }
  exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.ToolsSettings=ToolsSettings
  return module.exports
}})

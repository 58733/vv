/** Client 半区：官方「添加工作区」弹窗扩展（复用原生流程，不新增主界面对话卡片）。 */
window.__ModuleLoader__.load({id:'@dsh-android/cockpit-git',factory:(require)=>{
  var module={exports:{}};var exports=module.exports
  Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
  const React=require('react');const h=React.createElement
  const NS='cockpit.git';const zh={title:'从 Git 仓库添加',ph:'owner/repo 或 Git 地址',go:'克隆并登记',hint:'克隆进度只在悬浮层与通知栏显示'}
  const en={title:'Add from Git',ph:'owner/repo or Git URL',go:'Clone & register',hint:'Progress only in overlay / notification'}
  const S={wrap:{display:'flex',gap:6,padding:'8px 0',flexWrap:'wrap'},
    input:{flex:1,minWidth:150,padding:'6px 8px',fontSize:11,border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
      borderRadius:8,background:'var(--dsw-surface-2, transparent)',color:'var(--dsw-text-primary, inherit)'},
    btn:{padding:'6px 11px',borderRadius:8,cursor:'pointer',fontSize:11,border:'1px solid var(--dsw-border, rgba(128,128,128,.3))',
      background:'var(--dsw-color-primary, #1296db)',color:'#fff'}}
  function GitSource(props){
    const t=props.t||((k)=>zh[k]??k);const [v,setV]=React.useState('')
    const go=async()=>{if(!v.trim())return;await fetch('/_cockpit/git/clone',{method:'POST',
      headers:{'content-type':'application/json'},body:JSON.stringify({repo:v.trim()})});setV('');
      if(props.onDismiss)props.onDismiss()}
    return h('div',{style:S.wrap},h('input',{style:S.input,placeholder:t('ph'),value:v,onChange:e=>setV(e.target.value)}),
      h('button',{style:S.btn,onClick:go},t('go')),h('span',{style:{fontSize:10,color:'var(--dsw-text-tertiary, #888)'}},t('hint')))
  }
  const inject=['slots','locale']
  function apply(ctx){
    ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'cockpit.git: locale')
    ctx.slots.inject('workspace.create.sources',()=>ctx.slots.register(
      {name:'workspace.create.sources',id:'cockpit.git.source',order:70,locale:NS},GitSource))
  }
  exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.GitSource=GitSource
  return module.exports
}})

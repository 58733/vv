/** Client 半区：无 UI。搜索由 AI 后台自动调用；配置入口只在设置页（纯官方槽）。 */
window.__ModuleLoader__.load({id:'@dsh-android/cockpit-search',factory:(require)=>{
  var module={exports:{}};var exports=module.exports
  Object.defineProperty(exports,Symbol.toStringTag,{value:'Module'})
  const React=require('react');const h=React.createElement
  const NS='cockpit.search';const zh={title:'免费搜索',hint:'DuckDuckGo → Bing → SearXNG 自动故障转移，免 API Key；GitHub 仓库检索直连'};const en={title:'Free Search',hint:'Auto failover, no API key'}
  function SearchSettings(props){const t=props.t||((k)=>zh[k]??k)
    return h('div',{style:{padding:'var(--dsw-space-3, 12px)',fontSize:11,color:'var(--dsw-text-tertiary, #888)'}},t('title')+' · '+t('hint'))}
  const inject=['slots','locale']
  function apply(ctx){ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'cockpit.search: locale')
    ctx.slots.inject('ui-settings.general.extra',()=>ctx.slots.register(
      {name:'ui-settings.general.extra',id:'cockpit.search.info',order:95,locale:NS},SearchSettings))}
  exports.apply=apply;exports.inject=inject;exports.NS=NS;exports.SearchSettings=SearchSettings
  return module.exports
}})

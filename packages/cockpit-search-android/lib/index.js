/** Host 半区：注册单个 web_search 工具（官方 ctx.tools.register），引擎失败自动切换。 */
import { registerRoute, readBody } from '@dsh-android/cockpit-shared'
export const name='cockpit-search'; export const inject=['webServer','connection','tools']
const ENGINES=[
  {id:'duckduckgo',url:(q)=>`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,parse:(h)=>[...h.matchAll(/class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].slice(0,8).map(m=>({url:m[1],title:strip(m[2])}))},
  {id:'bing',url:(q)=>`https://www.bing.com/search?q=${encodeURIComponent(q)}`,parse:(h)=>[...h.matchAll(/<h2[^>]*><a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].slice(0,8).map(m=>({url:m[1],title:strip(m[2])}))},
  {id:'searxng',url:(q)=>`https://searx.be/search?q=${encodeURIComponent(q)}&format=json`,json:true,parse:(j)=>(j.results||[]).slice(0,8).map(r=>({url:r.url,title:r.title}))},
]
const strip=(s)=>String(s).replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').trim().slice(0,160)
async function fetchWithTimeout(url,ms=9000){
  const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms)
  try{const r=await fetch(url,{signal:ac.signal,headers:{'user-agent':'Mozilla/5.0 (Linux; Android 14)','accept':'text/html,application/json'}})
    if(!r.ok)throw new Error('http '+r.status);return await r.text()}finally{clearTimeout(t)}
}
async function search(q){
  const errors=[]
  for(const e of ENGINES){
    try{const raw=await fetchWithTimeout(e.url(q));const results=e.json?e.parse(JSON.parse(raw)):e.parse(raw)
      if(results.length)return{ok:true,engine:e.id,results}}
    catch(err){errors.push(`${e.id}: ${String(err&&err.message||err)}`)}
  }
  return{ok:false,error:'all-engines-failed',errors}
}
async function github(q){
  try{const r=await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&per_page=8`,
    {headers:{accept:'application/vnd.github+json','user-agent':'dsh-cockpit'}})
    if(!r.ok)return{ok:false,error:'github-'+r.status}
    const j=await r.json()
    return{ok:true,total:j.total_count,items:(j.items||[]).map(x=>({full_name:x.full_name,url:x.html_url,
      stars:x.stargazers_count,description:x.description||'',clone_url:x.clone_url}))}
  }catch(e){return{ok:false,error:String(e&&e.message||e)}}
}
export function apply(ctx){
  // 官方工具注册：AI 判断需要联网时自动调用，无需用户配置
  ctx.effect(()=>ctx.tools.register({name:'web_search',description:'联网检索实时信息（免 API Key，多引擎自动故障转移）',
    parameters:{type:'object',properties:{query:{type:'string'}},required:['query']},
    async execute({query}){return await search(String(query||''))}}),'cockpit.search: web_search')
  ctx.effect(()=>ctx.tools.register({name:'github_search',description:'检索 GitHub 开源仓库并给出 clone_url',
    parameters:{type:'object',properties:{query:{type:'string'}},required:['query']},
    async execute({query}){return await github(String(query||''))}}),'cockpit.search: github_search')
  registerRoute(ctx,'/search',async(req,res,send)=>{
    const b=await readBody(req);send(res,200,await search(String(b.query||'')))
  })
  registerRoute(ctx,'/search/github',async(req,res,send)=>{
    const b=await readBody(req);send(res,200,await github(String(b.query||'')))
  })
  console.log('[cockpit] search ready; engines=' + ENGINES.map(e=>e.id).join('/'))
}

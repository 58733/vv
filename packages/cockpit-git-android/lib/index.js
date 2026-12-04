/** Host 半区：复用官方 @dsh-android/git（真实 git 二进制），补短格式解析与工作区自动登记。 */
import { registerRoute, readBody, state } from '@dsh-android/cockpit-shared'
import { existsSync, mkdirSync } from 'node:fs'
import { join, basename } from 'node:path'
export const name='cockpit-git'; export const inject=['webServer','connection','tools']
const jobs=[]
function normalize(input){
  const s=String(input||'').trim()
  if(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s))return `https://github.com/${s}.git`
  if(/^git@[^:]+:.+/.test(s))return s                       // SCP 风格
  if(/^(https?|ssh|git):\/\//.test(s))return s
  if(s.startsWith('git@')||s.includes(':'))return s
  return null
}
export function apply(ctx){
  registerRoute(ctx,'/git/clone',async(req,res,send)=>{
    const b=await readBody(req);const url=normalize(b.repo||b.url||'')
    if(!url){send(res,400,{ok:false,error:'unsupported repo format'});return}
    const ws=process.env.DSH_ANDROID_WORKSPACE||process.cwd()
    const dest=join(ws,'repos',basename(url.replace(/\.git$/,'')).replace(/[^A-Za-z0-9_.-]/g,'-'))
    const job={id:'g'+Date.now(),url,dest,status:'queued',progress:0};jobs.unshift(job)
    send(res,202,{ok:true,job})
    // 后台执行；进度与日志只推监控/通知，不进主对话流
    ;(async()=>{
      job.status='running';state.patch({gitJob:{...job}})
      try{
        const bridge=ctx.get('hostBridge')
        let r=null
        if(bridge?.invoke)r=await bridge.invoke('shell.exec',{command:`git clone --progress ${JSON.stringify(url)} ${JSON.stringify(dest)}`})
        if(r&&r.ok===false)throw new Error(r.error||'clone failed')
        job.status=existsSync(join(dest,'.git'))?'done':'failed';job.progress=100
        // 自动登记为工作区：复用官方 workspace-picker 的 profile 目录
        if(job.status==='done'){
          const p=join(ws,'.dsh','workspaces.json');mkdirSync(join(ws,'.dsh'),{recursive:true})
          let list=[];try{list=JSON.parse((await import('node:fs')).readFileSync(p,'utf8'))}catch{}
          if(!list.includes(dest)){list.push(dest);(await import('node:fs')).writeFileSync(p,JSON.stringify(list,null,2))}
        }
      }catch(e){job.status='failed';job.error=String(e&&e.message||e)}
      state.patch({gitJob:{...job}})
      try{ctx.emit('cockpit/activity',{kind:'clone',text:`${job.status}: ${url}`,command:'git clone'})}catch{}
    })()
  })
  registerRoute(ctx,'/git/jobs',(_req,res,send)=>send(res,200,{ok:true,jobs}))
  console.log('[cockpit] git ready; delegates to @dsh-android/git')
}

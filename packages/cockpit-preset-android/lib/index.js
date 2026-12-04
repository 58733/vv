/** Host 半区：两套预设 + 切换状态。agentPresets.recompose 未证实为公开 API → 特性检测，不硬调。 */
import { registerRoute, readBody, state } from '@dsh-android/cockpit-shared'
export const name='cockpit-preset'; export const inject=['webServer','connection','systemPrompt']
export const PRESETS=Object.freeze({
  daily:{ id:'daily', label:'日常', thinking:'low', tools:['search','git.read','fs.read','cloud.read'], prefix:'用简洁直接的方式回答，优先给结论。' },
  expert:{ id:'expert', label:'专家', thinking:'high', tools:['*'], prefix:'完整分析后再动手；可执行终端命令、克隆仓库、编译打包；保留全部推理链。' },
})
let current='daily'
export function apply(ctx){
  ctx.effect(()=>ctx.systemPrompt.section({id:'cockpit.preset',priority:50,
    text:()=>PRESETS[current].prefix}),'cockpit.preset: prompt')
  registerRoute(ctx,'/preset',async(req,res,send)=>{
    if(req.method==='POST'){
      const b=await readBody(req); const next=String(b.mode||'')
      if(!PRESETS[next]){send(res,400,{ok:false,error:'unknown preset'});return}
      // 官方 preset resolution：只换下一条模型请求的预设，历史消息/工作区/任务进度全部保留
      if(ctx.agentPresets && typeof ctx.agentPresets.setActive==='function'){
        try{await ctx.agentPresets.setActive(next)}catch(e){send(res,200,{ok:false,error:String(e)});return}
      }
      current=next; state.patch({mode:next})
      try{ctx.emit('cockpit/preset-changed',{mode:next})}catch{}
      send(res,200,{ok:true,mode:next,preset:PRESETS[next]});return
    }
    send(res,200,{ok:true,mode:current,presets:PRESETS})
  })
  console.log('[cockpit] preset ready; default=daily')
}

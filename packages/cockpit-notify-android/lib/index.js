/** Host 半区：把构建完成与 AI 提问推到系统通知栏，答案经宿主桥回传后任务当场继续。 */
import { registerRoute, readBody } from '@dsh-android/cockpit-shared'
export const name='cockpit-notify'; export const inject=['webServer','connection']
function bridgeOf(ctx){try{return ctx.get('hostBridge')}catch{return null}}
async function notify(ctx,args){try{const b=bridgeOf(ctx);if(b?.invoke)return await b.invoke('notify.show',args)}catch(e){return{ok:false,error:String(e)}}return{ok:false,error:'no-host-bridge'}}
export function apply(ctx){
  // 构建完成 → 系统通知「构建完成，点击安装」
  ctx.on('cockpit/build-finished',async(e)=>{
    await notify(ctx,{title:'构建完成，点击安装',text:String(e?.name||'APK 已生成'),tag:'apk',
      action:'install',payload:{name:e?.name||''},ongoing:false})
  })
  // AI 抛问题 / 审批 → 通知栏原生渲染 + RemoteInput 快捷回复
  ctx.on('cockpit/question',async(e)=>{
    await notify(ctx,{title:String(e?.title||'AI 需要你的确认'),text:String(e?.text||''),tag:'question',
      reply:true,questionId:String(e?.id||Date.now()),ongoing:false})
  })
  registerRoute(ctx,'/notify/reply',async(req,res,send)=>{
    const b=await readBody(req);const text=String(b.text||'').trim()
    if(!text){send(res,400,{ok:false,error:'empty'});return}
    try{ctx.emit('cockpit/answer',{id:b.questionId||null,text,source:'notification'})}catch{}
    send(res,200,{ok:true,accepted:true})
  })
  registerRoute(ctx,'/notify/test',async(req,res,send)=>{
    const b=await readBody(req);send(res,200,await notify(ctx,{title:'DSH 驾驶舱',text:b.text||'通知通道正常',tag:'test'}))
  })
  console.log('[cockpit] notify ready; system notification channel')
}

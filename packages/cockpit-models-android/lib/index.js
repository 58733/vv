/** Host 半区：Provider 配置读写（Key 只经 Keystore，绝不落盘/日志）。 */
import { registerRoute, readBody, redactObject } from '@dsh-android/cockpit-shared'
import { PROVIDERS, CUSTOM_PROVIDER } from './providers.js'
export const name='cockpit-models'; export const inject=['webServer','connection']
let active='deepseek'
export function apply(ctx){
  registerRoute(ctx,'/models',async(req,res,send)=>{
    if(req.method==='POST'){
      const b=await readBody(req)
      if(b.active){active=String(b.active)}
      if(b.custom){
        try{const bridge=ctx.get('hostBridge')
          if(bridge?.invoke)await bridge.invoke('keystore.put',{name:'cockpit.provider.custom',
            baseUrl:String(b.custom.baseUrl||''),apiKey:String(b.custom.apiKey||''),
            protocol:String(b.custom.protocol||'openai'),model:String(b.custom.model||'')})}
        catch(e){send(res,200,{ok:false,error:String(e)});return}
      }
      if(b.apiKey){
        try{const bridge=ctx.get('hostBridge')
          if(bridge?.invoke)await bridge.invoke('keystore.put',{name:'cockpit.provider.'+active,apiKey:String(b.apiKey)})}
        catch(e){send(res,200,{ok:false,error:String(e)});return}
      }
      send(res,200,{ok:true,active});return
    }
    send(res,200,{ok:true,active,providers:redactObject(PROVIDERS),custom:CUSTOM_PROVIDER})
  })
  console.log('[cockpit] models ready; providers='+PROVIDERS.length)
}

/** Host 半区：读取 ai_tools_manifest.json，注入超长 System Prompt，暴露后台构建工具。 */
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { registerRoute, readBody } from '@dsh-android/cockpit-shared'
export const name='cockpit-tools'; export const inject=['webServer','connection','systemPrompt','tools']

const TOOL_LIST=['git','java','javac','gradle','aapt2','d8','apksigner','sdkmanager','node','npm','pnpm','python3','pip3',
  'curl','wget','unzip','zip','tar','rsync','ffmpeg','bash','zsh','jq','sed','awk']

function manifestPath(env=process.env){return join(env.DSH_ANDROID_WORKSPACE||process.cwd(),'.dsh','ai_tools_manifest.json')}
function readManifest(){try{return JSON.parse(readFileSync(manifestPath(),'utf8'))}catch{return null}}
function buildPrompt(m){
  const lines=['你拥有完整的 Linux 工具链环境，可直接调用终端执行命令。','', '## 已核验工具（绝对路径）']
  if(m&&m.tools){for(const [k,v] of Object.entries(m.tools))lines.push(`- ${k}: ${v.path||'未找到'} ${v.version?'('+v.version+')':''}`)}
  else{for(const k of TOOL_LIST)lines.push(`- ${k}: 运行时用 which ${k} 获取绝对路径`)}
  lines.push('','## 按需拉取指南','- Python 库：pip3 install <pkg>','- 系统包：apt-get install <pkg>','- Node 包：npm install / pnpm add <pkg>','- 默认 registry：'+(process.env.DSH_ANDROID_REGISTRY||'https://registry.npmmirror.com'),
    '','## 网络','访问策略宽松：可直接访问 GitHub、GitLab、Gitee、npm、PyPI 等公开站点与开源仓库；','克隆公开仓库无需授权，私有仓库凭据从系统密钥库读取，不要写进日志或对话。','',
    '## 后台构建','需要 Android 产物时，使用 java/gradle/aapt2/d8/apksigner 在后台完成编译打包；','过程只写入监控悬浮层与通知栏，主对话界面不出现任何编译中提示；','产物落 dist/apk/，由宿主 Intent 触发系统安装器。')
  return lines.join('\n')
}
export function apply(ctx){
  let imported=''
  // 超长 System Prompt：支持 .txt/.md 导入，数千至上万 token 原样注入
  ctx.effect(()=>ctx.systemPrompt.section({id:'cockpit.tools',priority:5,
    text:()=>[buildPrompt(readManifest()),imported&&'\n\n## 用户导入的全局行为准则\n'+imported].filter(Boolean).join('')}),'cockpit.tools: prompt')
  registerRoute(ctx,'/tools/manifest',(_req,res,send)=>{
    const m=readManifest();send(res,200,{ok:true,manifest:m,promptLength:buildPrompt(m).length,
      importedChars:imported.length})
  })
  registerRoute(ctx,'/tools/import',async(req,res,send)=>{
    const b=await readBody(req);const text=String(b.text||'')
    if(text.length>400000){send(res,413,{ok:false,error:'too large'});return}
    imported=text;send(res,200,{ok:true,chars:text.length})
  })
  /** 后台构建：复用 @dsh-android/shell 常驻 /system/bin/sh，过程只推监控日志。 */
  registerRoute(ctx,'/tools/build',async(req,res,send)=>{
    const b=await readBody(req);const project=String(b.project||'.');const flavor=String(b.flavor||'debug')
    let r=null
    try{
      const bridge=ctx.get('hostBridge')
      if(bridge?.invoke)r=await bridge.invoke('shell.exec',{command:`cd ${JSON.stringify(project)} && ./gradlew assemble${flavor==='release'?'Release':'Debug'}`})
    }catch(e){r={ok:false,error:String(e)}}
    try{ctx.emit('cockpit/activity',{kind:'build',text:'后台编译已触发',command:'gradlew assemble'+flavor})}catch{}
    send(res,202,{ok:true,accepted:true,result:r})
  })
  console.log('[cockpit] tools ready; prompt=' + buildPrompt(readManifest()).length + ' chars')
}

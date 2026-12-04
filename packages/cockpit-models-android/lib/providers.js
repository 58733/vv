/**
 * 预置 Provider 模板。完整名称 + 版本号 + 官方 Logo 只在「设置 → 模型列表」出现，
 * 主对话界面零品牌标识。Logo 用官方 Lucide/字母几何，不手绘品牌图形。
 */
export const PROVIDERS = Object.freeze([
  { id:'deepseek',  name:'DeepSeek',        model:'DeepSeek V3.2',        version:'V3.2',       baseUrl:'https://api.deepseek.com',        protocol:'openai', region:'cn', logo:'DS' },
  { id:'openai',    name:'OpenAI',          model:'GPT-5.1',              version:'5.1',        baseUrl:'https://api.openai.com/v1',       protocol:'openai', region:'global', logo:'OA' },
  { id:'anthropic', name:'Anthropic',       model:'Claude Sonnet 4.5',    version:'4.5',        baseUrl:'https://api.anthropic.com',       protocol:'anthropic', region:'global', logo:'AN' },
  { id:'google',    name:'Google',          model:'Gemini 3 Pro',         version:'3 Pro',      baseUrl:'https://generativelanguage.googleapis.com', protocol:'google', region:'global', logo:'GO' },
  { id:'qwen',      name:'阿里云通义千问',   model:'Qwen3-Max',            version:'3 Max',      baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1', protocol:'openai', region:'cn', logo:'QW' },
  { id:'moonshot',  name:'月之暗面 Kimi',    model:'Kimi K2',              version:'K2',         baseUrl:'https://api.moonshot.cn/v1',      protocol:'openai', region:'cn', logo:'KI' },
  { id:'zhipu',     name:'智谱 GLM',         model:'GLM-4.6',              version:'4.6',        baseUrl:'https://open.bigmodel.cn/api/paas/v4', protocol:'openai', region:'cn', logo:'GL' },
  { id:'minimax',   name:'MiniMax',         model:'MiniMax M2',           version:'M2',         baseUrl:'https://api.minimaxi.com/v1',     protocol:'openai', region:'cn', logo:'MM' },
])
export const CUSTOM_PROVIDER = Object.freeze({
  id:'custom', name:'自定义提供方', model:'自定义模型', version:'—', baseUrl:'', protocol:'openai', region:'custom', logo:'++',
  fields:['baseUrl','apiKey','protocol','model'],
})
export function findProvider(id){ return PROVIDERS.find(p=>p.id===id) || null }

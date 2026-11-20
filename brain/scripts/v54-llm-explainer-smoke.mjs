process.env.JLB_GATEWAY_TOKEN='1234567890abcdef-smoke';
process.env.JLB_GATEWAY_ALLOWED_MODELS='smoke-model';
process.env.JLB_GATEWAY_URL='http://127.0.0.1:8642';
process.env.JLB_OLLAMA_URL='http://127.0.0.1:11434';

const calls=[];
globalThis.fetch=async (url,opts={})=>{
  const u=String(url);calls.push({url:u,opts});
  if(u.endsWith('/v1/capabilities')){
    return new Response(JSON.stringify({
      schema:'local-agent-gateway.capabilities/1',
      models:['smoke-model'],backends:['ollama'],default_backend:'ollama',
      features:{},constraints:{}
    }),{status:200,headers:{'content-type':'application/json'}});
  }
  if(u.endsWith('/v1/chat/completions')){
    const body=JSON.parse(String(opts.body||'{}'));
    if(body.messages?.[0]?.role!=='system')throw new Error('missing system prompt');
    const sys=body.messages[0].content;
    if(!/ДОКАЗАТЕЛЬСТВА/.test(sys)||!/НЕ ДОКАЗАНО/.test(sys))throw new Error('explain truth contract missing');
    if(body.temperature!==0.2)throw new Error('unexpected temperature');
    return new Response(JSON.stringify({
      choices:[{message:{content:'1) ЧТО ПРОИСХОДИТ — тест\n2) ДОКАЗАТЕЛЬСТВА — 4/4\n3) ЧТО ПОКА НЕ ДОКАЗАНО — mastery'}}],
      usage:{prompt_tokens:10,completion_tokens:12}
    }),{status:200,headers:{'content-type':'application/json','x-request-id':'smoke-req'}});
  }
  if(u.endsWith('/health'))return new Response(JSON.stringify({status:'ok'}),{status:200,headers:{'content-type':'application/json'}});
  if(u.endsWith('/api/tags'))return new Response(JSON.stringify({models:[{name:'smoke-model'}]}),{status:200,headers:{'content-type':'application/json'}});
  return new Response('{}',{status:404,headers:{'content-type':'application/json'}});
};

const {bridgeChat}=await import('./gateway-bridge.mjs?smoke='+Date.now());
const out=await bridgeChat({
  text:'Объясни evidence',
  model:'smoke-model',
  backend:'ollama',
  mode:'explain',
  context:'{"oldOutcomes":0,"newOutcomes":4}'
});
if(out.mode!=='explain'||out.requestId!=='smoke-req')throw new Error('explain response metadata broken');
if(!/4\/4/.test(out.answer))throw new Error('model answer missing');
console.log('V54 LLM EXPLAINER SMOKE OK');

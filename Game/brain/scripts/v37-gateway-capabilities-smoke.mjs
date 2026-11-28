import assert from 'node:assert/strict';
import http from 'node:http';

const token='gateway_smoke_token_123456789';
let chatBody=null;
const server=http.createServer(async(req,res)=>{
  const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks).toString('utf8');
  const send=(code,obj,headers={})=>{const raw=JSON.stringify(obj);res.writeHead(code,{'content-type':'application/json','content-length':Buffer.byteLength(raw),...headers});res.end(raw)};
  if(req.url==='/health')return send(200,{status:'ok'});
  if(req.headers.authorization!==`Bearer ${token}`)return send(401,{error:{message:'unauthorized'}});
  if(req.url==='/v1/capabilities')return send(200,{schema:'local-agent-gateway.capabilities/1',default_backend:'mlx',backends:['ollama','mlx'],models:['new-model'],features:{chat_completions:true,streaming:true},constraints:{max_request_bytes:1048576}});
  if(req.url==='/v1/chat/completions'&&req.method==='POST'){chatBody=JSON.parse(body);return send(200,{choices:[{message:{content:'capability-discovered reply'}}]},{'x-request-id':'gw-cap-smoke'})}
  return send(404,{error:'not found'});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
process.env.JLB_GATEWAY_URL=`http://127.0.0.1:${port}`;
process.env.JLB_GATEWAY_TOKEN=token;
process.env.JLB_GATEWAY_ALLOWED_MODELS='stale-env-model';
try{
  const bridge=await import(`./gateway-bridge.mjs?smoke=${Date.now()}`);
  const health=await bridge.bridgeHealth();
  assert.deepEqual(health.allowedModels,['new-model']);
  assert.deepEqual(health.backends,['ollama','mlx']);
  assert.equal(health.defaultBackend,'mlx');
  assert.equal(health.gateway.capabilities.online,true);
  const out=await bridge.bridgeChat({text:'test',model:'new-model',backend:'mlx'});
  assert.equal(out.answer,'capability-discovered reply');
  assert.equal(out.requestId,'gw-cap-smoke');
  assert.equal(chatBody.model,'new-model');assert.equal(chatBody.backend,'mlx');
  await assert.rejects(()=>bridge.bridgeChat({text:'test',model:'stale-env-model',backend:'mlx'}),/allowlist/);
  console.log('PASS Gateway capability discovery: Brain uses authenticated /v1/capabilities instead of stale duplicated env allowlist.');
}finally{await new Promise(r=>server.close(r))}

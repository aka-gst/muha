import assert from 'node:assert/strict';
import {createJevProvider,normalizeQuestionMap,answerProbability} from './jev-provider.mjs';
import {createLavaBridge} from './lava-bridge.mjs';
import {createGitHubEvidence} from './github-evidence.mjs';

const response=(body,{status=200,headers={}}={})=>new Response(typeof body==='string'?body:JSON.stringify(body),{status,headers:{'content-type':'application/json',...headers}});

// Official direct Jev: canonical Noul stays Noul and is normalized to probability for Brain callers.
let directCalls=[];
const directFetch=async(url,opts={})=>{directCalls.push({url:String(url),opts});if(String(url).endsWith('/v1/models'))return response({data:[{name:'jev-latest'}]});const body=JSON.parse(opts.body);assert.equal(body.questions.review.type,'noul');return response({answers:{route:{type:'choice',choice:'gateway',confidence:.84,probabilities:{gateway:.84,other:.16}},review:{type:'noul',noul:.72}}},{headers:{'x-request-id':'jev-direct-test'}})};
const direct=createJevProvider({env:{TYPESAFE_API_KEY:'ts_test_1234567890123456'},fetchImpl:directFetch});
assert.equal(direct.status().provider,'typesafe-direct');
const probe=await direct.probe();assert.equal(probe.ok,true);assert.ok(probe.availableModels.includes('jev-latest'));
const directResult=await direct.request({state:{x:1},questions:{route:{type:'choice',instructions:'route',criteria:{gateway:'gateway',other:'other'}},review:{type:'noul',instructions:'review?'}}});
assert.equal(directResult.providerKind,'typesafe-direct');assert.equal(directResult.requestId,'jev-direct-test');assert.equal(answerProbability(directResult.data.answers.review),.72);assert.equal(direct.status().status,'ready');

// Legacy Vercel compatibility: canonical Noul is translated only at the boundary to boolean.
let legacyBody=null;
const legacy=createJevProvider({env:{AI_GATEWAY_API_KEY:'legacy_1234567890123456'},fetchImpl:async(url,opts)=>{legacyBody=JSON.parse(opts.body);return response({answers:{review:{probability:.61}}})}});
const legacyResult=await legacy.request({state:'x',questions:{review:{type:'noul',instructions:'review?'}}});
assert.equal(legacyBody.questions.review.type,'boolean');assert.equal(answerProbability(legacyResult.data.answers.review),.61);assert.equal(legacyResult.providerKind,'vercel-gateway');
assert.equal(normalizeQuestionMap({x:{type:'boolean',instructions:'x'}},'direct').x.type,'noul');

// Lava bridge: only loopback endpoint, explicit token, external action id, verified result requires evidence.
let lavaStep=0;
const lava=createLavaBridge({env:{JLB_LAVA_URL:'http://127.0.0.1:9876',JLB_LAVA_TOKEN:'lava_test_token_123456'},fetchImpl:async(url,opts={})=>{const u=String(url);if(u.endsWith('/health'))return response({ok:true});if(u.endsWith('/v1/actions')){lavaStep++;return response({id:'act-1',status:'running'})}if(u.endsWith('/v1/actions/act-1'))return response({id:'act-1',status:'verified',verified:true,result:'External action completed and checked.',evidence:{receipt:'r-1'}});return response({}, {status:404})}});
assert.equal((await lava.health()).online,true);const ex=await lava.execute({taskId:'t1',actionType:'send',args:{x:1}});assert.equal(ex.externalId,'act-1');assert.equal(ex.status,'running');const polled=await lava.poll('act-1');assert.equal(polled.verified,true);assert.equal(polled.evidence.receipt,'r-1');assert.equal(lavaStep,1);
const remoteRejected=createLavaBridge({env:{JLB_LAVA_URL:'https://evil.example',JLB_LAVA_TOKEN:'lava_test_token_123456'}});assert.equal(remoteRejected.config().url,'http://127.0.0.1:8765');

// GitHub verifier: artifact existence and QA checks are separate and read-only.
const gh=createGitHubEvidence({env:{},fetchImpl:async(url)=>{const u=String(url);if(/\/commits\/abc1234$/.test(u))return response({sha:'abc1234ffff',html_url:'https://github.com/o/r/commit/abc1234ffff',commit:{message:'fix',author:{name:'dev'}}});if(/\/pulls\/7$/.test(u))return response({html_url:'https://github.com/o/r/pull/7',state:'open',merged:false,head:{sha:'abc1234ffff',ref:'fix'},base:{ref:'main'}});if(/check-runs/.test(u))return response({check_runs:[{name:'tests',status:'completed',conclusion:'success',html_url:'https://github.com/o/r/actions/1'}]});return response({}, {status:404})}});
const gev=await gh.verify({repo:'o/r',commitSha:'abc1234',prUrl:'https://github.com/o/r/pull/7'});assert.equal(gev.artifactVerified,true);assert.equal(gev.qaVerified,true);assert.equal(gev.verification,'github-checks-verified');assert.equal(gh.configured().mode,'read-only');

console.log('PASS v37 contracts: TypeSafe direct Noul provider + legacy boundary adapter + loopback Lava driver + read-only GitHub artifact/check verification.');

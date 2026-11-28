// Загрузка бандла в браузере/Worker: fetch + DecompressionStream('gzip').
import {parseBundle} from './core.mjs';
async function gunzip(url,onProgress){const res=await fetch(url);if(!res.ok)throw new Error('HTTP '+res.status+' '+url);
  const total=+res.headers.get('content-length')||0;let got=0;
  const counted=new TransformStream({transform(ch,ctl){got+=ch.byteLength;onProgress&&onProgress(got,total);ctl.enqueue(ch)}});
  const s=res.body.pipeThrough(counted).pipeThrough(new DecompressionStream('gzip'));return new Uint8Array(await new Response(s).arrayBuffer())}
export async function loadGraphWeb(base='/konnektom/bundle/',minSyn=5,onProgress){
  const meta=JSON.parse(new TextDecoder().decode(await gunzip(`${base}konnektom-${minSyn}.json.gz`)));
  const bin=await gunzip(`${base}konnektom-${minSyn}.bin.gz`,onProgress);return parseBundle(bin,meta)}

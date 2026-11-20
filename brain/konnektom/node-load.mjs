import fs from 'fs';import zlib from 'zlib';import path from 'path';import {parseBundle} from './core.mjs';
const DIR=path.join(path.dirname(new URL(import.meta.url).pathname),'bundle');
export function loadGraph(minSyn=5){
  const meta=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR,`konnektom-${minSyn}.json.gz`))).toString());
  const bin=zlib.gunzipSync(fs.readFileSync(path.join(DIR,`konnektom-${minSyn}.bin.gz`)));
  return parseBundle(new Uint8Array(bin),meta);
}

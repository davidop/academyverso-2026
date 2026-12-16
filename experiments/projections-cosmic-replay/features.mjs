// Static parser for the deliberately narrow, exported FEATURES literal.
// Historical source is data: never import, eval or execute it.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
export function features(source) {
  const declarations=[...source.matchAll(/^export const FEATURES\s*=\s*\[([^\]\r\n]*)\]\s*;\s*$/gm)];
  if(declarations.length!==1) throw Error('Unsupported or ambiguous FEATURES declaration');
  const keys=declarations[0][1].split(',').map(s=>s.trim()).map(s=>{
    if(!/^'[a-z][a-z0-9_]*'$/.test(s)) throw Error('Unsupported feature key literal');
    return s.slice(1,-1);
  });
  if(keys.length>100||new Set(keys).size!==keys.length) throw Error('Invalid feature keys');
  return keys.sort();
}
export function extract(source) {
  const keys=features(source);
  return {protocolVersion:0,schema:'graph/v0',presence:'present',
    entities:[{id:'catalog:features',kind:'catalog',label:'Declared WorldSpec features',evidence:[{kind:'file',source:'web/worlds/spec.mjs'}]},...keys.map(key=>({id:'feature:'+key,kind:'feature',label:key,evidence:[{kind:'file',source:'web/worlds/spec.mjs'}]}))],
    relationships:keys.map(key=>({id:'declares:'+key,kind:'declares',from:'catalog:features',to:'feature:'+key})),
    metadata:{scope:'FEATURES literal only; no rendering, runtime or authorization inference'}};
}
export function atRevision(sha){
  if(!/^[a-f0-9]{40}$/.test(sha)) throw Error('Expected exact SHA');
  return extract(execFileSync('git',['show',sha+':web/worlds/spec.mjs'],{encoding:'utf8',maxBuffer:1024*1024}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [sha,out]=process.argv.slice(2);
  if(!out) throw Error('Usage: node features.mjs SHA output.json');
  writeFileSync(out,JSON.stringify(atRevision(sha),null,2)+'\n');
}

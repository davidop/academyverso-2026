// Trusted workflow only. Fixed paths; no PR checkout, no PR code execution.
// The native Projections consumer continues to own the generic sticky comment.
import { readFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { api, sameBinding } from './binding.mjs';
const marker='<!-- academyverso-world-capabilities:v1 -->';
const sha=/^[a-f0-9]{40}$/;
export function validateEvidence(doc,b){
  if(doc?.format!=='projections.comparison'||doc.version!==0||doc.before?.projection?.id!=='world-capabilities'||doc.after?.projection?.id!=='world-capabilities'||!Array.isArray(doc.comparison?.changes))throw Error('Invalid comparison');
  if(doc.comparison.changes.length>202)throw Error('Too many changes');
  for(const item of doc.comparison.changes)if(!/^(feature:|declares:)[a-z][a-z0-9_]{0,80}$/.test(item.id??'')||!['added','removed','modified','unchanged'].includes(item.status))throw Error('Invalid capability change');
  if(!Number.isSafeInteger(b.pr)||b.pr<=0||!sha.test(b.base)||!sha.test(b.head))throw Error('Invalid binding');
  return doc.comparison.changes.filter(x=>x.status!=='unchanged').length;
}
export function pngBytes(path){
  const st=lstatSync(path);if(!st.isFile()||st.size<24||st.size>8*1024*1024)throw Error('Invalid PNG size');
  const bytes=readFileSync(path);if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.toString('ascii',12,16)!=='IHDR'||bytes.readUInt32BE(16)<1||bytes.readUInt32BE(16)>8192||bytes.readUInt32BE(20)<1||bytes.readUInt32BE(20)>8192)throw Error('Invalid PNG header');
  return bytes;
}
export function commentBody(b,count,images,runId,artifactId){
  const body=[marker,'## WorldSpec capabilities · structural review','', 'Declared product capabilities at exact base and head. Advisory only; this does not prove rendering, behavior or approval.', '', 'Base: `'+b.base+'` · Head: `'+b.head+'`', '', '**'+count+' structural change records**.'];
  if(images)body.push('', '<picture>','  <source media="(prefers-color-scheme: dark)" srcset="'+images.dark+'">','  <img alt="WorldSpec capability comparison" src="'+images.light+'">','</picture>');
  else body.push('', 'No changes in the declared capability catalog for this comparison.');
  body.push('', 'The native Projections comment covers repository map and workflow views separately.', '', '**Optional evidence:** [CI run](https://github.com/'+b.repository+'/actions/runs/'+runId+')'+(/^[1-9][0-9]*$/.test(String(artifactId))?' · [Download HTML/JSON/PNG](https://github.com/'+b.repository+'/actions/runs/'+runId+'/artifacts/'+artifactId+')':'')+'.');
  return body.join('\n');
}
async function live(b){return sameBinding(await api('pulls/'+b.pr),b,b.repository,b.defaultBranch);}
async function publishImages(b,dir){
  const entries=[];
  for(const theme of ['light','dark']){
    const bytes=pngBytes(join(dir,'world-capabilities.'+theme+'.png'));
    const digest=createHash('sha256').update(bytes).digest('hex');
    const blob=await api('git/blobs',{method:'POST',body:{content:bytes.toString('base64'),encoding:'base64'}});
    if(!sha.test(blob.sha??''))throw Error('Invalid blob response');
    entries.push({path:'pull/'+b.pr+'/world-capabilities/'+b.base+'/'+b.head+'/'+theme+'-'+digest+'.png',mode:'100644',type:'blob',sha:blob.sha,theme});
  }
  for(let i=0;i<4;i++){
    if(!await live(b))throw Error('PR changed before image publication');
    const ref=await api('git/ref/heads/projections-snapshots'),parent=ref.object.sha;
    const commit=await api('git/commits/'+parent);
    const tree=await api('git/trees',{method:'POST',body:{base_tree:commit.tree.sha,tree:entries.map(({theme,...entry})=>entry)}});
    if(tree.sha===commit.tree.sha)return Object.fromEntries(entries.map(e=>[e.theme,'https://raw.githubusercontent.com/'+b.repository+'/'+parent+'/'+e.path]));
    const next=await api('git/commits',{method:'POST',body:{message:'Publish WorldSpec structural evidence for PR '+b.pr,tree:tree.sha,parents:[parent]}});
    try{
      await api('git/refs/heads/projections-snapshots',{method:'PATCH',body:{sha:next.sha,force:false}});
      return Object.fromEntries(entries.map(e=>[e.theme,'https://raw.githubusercontent.com/'+b.repository+'/'+next.sha+'/'+e.path]));
    }catch(error){if(![409,422].includes(error.status)||i===3)throw error;}
  }
  throw Error('Snapshot publication exhausted retries');
}
async function existingComments(pr){
  let all=[];
  for(let i=1;i<=20;i++){
    const rows=await api('issues/'+pr+'/comments?per_page=100&page='+i);all.push(...rows);
    if(rows.length<100)return all;
  }
  throw Error('Comment search exceeded bound');
}
async function main(){
  const dir=process.env.EVIDENCE_DIR;
  const b={pr:Number(process.env.PR_NUMBER),base:process.env.BASE_SHA,head:process.env.HEAD_SHA,repository:process.env.GITHUB_REPOSITORY,defaultBranch:process.env.DEFAULT_BRANCH};
  if(b.repository!=='davidop/academyverso-2026'||b.defaultBranch!=='main'||!/^[1-9][0-9]*$/.test(process.env.GITHUB_RUN_ID??''))throw Error('Unexpected publication scope');
  const doc=JSON.parse(readFileSync(join(dir,'comparison.json'),'utf8'));
  const count=validateEvidence(doc,b);
  const provenance=readFileSync(join(dir,'provenance.txt'),'utf8');
  if(provenance!==('Base '+b.base+'\nHead '+b.head+'\nTrusted workflow revision '+process.env.GITHUB_SHA+'\nCLI v0.6.0\n'))throw Error('Evidence provenance mismatch');
  if(!await live(b)){console.log('Stale PR; skip publication');return;}
  const images=count?await publishImages(b,dir):null;
  const body=commentBody(b,count,images,process.env.GITHUB_RUN_ID,process.env.ARTIFACT_ID);
  const old=(await existingComments(b.pr)).filter(c=>c.user?.login==='github-actions[bot]'&&c.body?.startsWith(marker));
  if(old.length>1)throw Error('Multiple owned comments; manual reconciliation required');
  if(!await live(b)){console.log('Stale PR; skip comment');return;}
  if(old[0]?.body===body)return;
  if(old.length)await api('issues/comments/'+old[0].id,{method:'PATCH',body:{body}});
  else await api('issues/'+b.pr+'/comments',{method:'POST',body:{body}});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();

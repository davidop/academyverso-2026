import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverDeploymentReplays,dispatchDeploymentReplays,selectedDeploymentReplay} from './deployment-dispatch.mjs';
import {sourceBodySha256,sourceSnapshotComment} from './replay.mjs';
const sha='a'.repeat(40),merge1='b'.repeat(40),merge2='c'.repeat(40),bot='triage-app[bot]';
const event={deployment:{id:501,sha,environment:'github-pages'},deployment_status:{state:'success',environment:'github-pages'}};
const source=(n,feature)=>({issue:{number:n,state:'open',labels:['cosmic-object','planet:held'],body:'Planet body '+n},feature});
const sources=[source(18,44),source(19,44),source(20,45),source(21,45)];
const features=[{number:44,state:'closed',labels:['feature-request'],body:'Originating planet request: #18\nSource issue body SHA-256: '+sourceBodySha256(sources[0].issue.body)},{number:45,state:'closed',labels:['feature-request'],body:'Originating planet request: #20\nSource issue body SHA-256: '+sourceBodySha256(sources[2].issue.body)}];
function fixture(){
 const calls=[];
 const api=async(method,path,payload,allow404)=>{
  calls.push({method,path,payload});
  if(method==='POST'&&path==='/actions/workflows/planet-factory-c.yml/dispatches')return null;
  if(path==='/deployments/501')return {sha,environment:'github-pages'};
  if(path==='/deployments/501/statuses?per_page=1')return [{state:'success',environment:'github-pages'}];
  if(path.startsWith('/search/issues?'))return {total_count:2,items:[{number:7},{number:8}]};
  if(path==='/pulls/7'||path==='/pulls/8')return {state:'closed',merged_at:'2026-12-01',base:{ref:'main'},merge_commit_sha:path.endsWith('7')?merge1:merge2,body:'Fixes #'+(path.endsWith('7')?44:45),labels:['agent-proposed']};
  if(path.startsWith('/compare/'))return {status:'ahead'};
  if(path.startsWith('/issues?state=open'))return sources.map(s=>s.issue);
  const match=path.match(/^\/issues\/(\d+)(\/comments\?.*)?$/);
  if(match){
   const n=Number(match[1]),s=sources.find(x=>x.issue.number===n);
   if(match[2]&&s){
    const digest=sourceBodySha256(s.issue.body);
    return [{user:{login:n===21?'untrusted':bot},body:'[planet-feature-source:v1]\nfeature-request: #'+s.feature+'\nsource-body-sha256: '+digest+'\n'+sourceSnapshotComment(n,digest)}];
   }
   if(s)return s.issue;
   const f=features.find(x=>x.number===n);
   if(f)return f;
  }
  if(allow404)return null;
  throw Error('Unexpected request '+method+' '+path);
 };
 return {api,calls};
}
test('all outstanding linked sources across historical feature PRs are independently dispatched',async()=>{
 const {api,calls}=fixture();
 const found=await discoverDeploymentReplays(api,event,'davidop/academyverso-2026',bot);
 assert.deepEqual(found.eligible.map(x=>x.replay.sourceIssue),[18,19,20]);
 assert.equal(calls.some(x=>x.method==='POST'),false);
 const result=await dispatchDeploymentReplays(api,event,'davidop/academyverso-2026',bot);
 assert.deepEqual(result.dispatched.map(x=>x.sourceIssue),[18,19,20]);
 assert.deepEqual(calls.filter(x=>x.method==='POST').map(x=>x.payload.inputs.issue_number),['18','19','20']);
 const selected=await selectedDeploymentReplay(api,event,{sourceIssue:19,featureIssue:44,pullRequest:7},bot);
 assert.equal(selected.kind,'generate');
 await assert.rejects(selectedDeploymentReplay(api,event,{sourceIssue:21,featureIssue:45,pullRequest:8},bot),/snapshot|link/);
});

test('production environment alone is insufficient if deployed revision is not on main',async()=>{
 const {api}=fixture();
 await assert.rejects(discoverDeploymentReplays(async(method,path,payload,allow404)=>{
  if(path==='/compare/'+sha+'...main')return {status:'diverged'};
  return api(method,path,payload,allow404);
 },event,'davidop/academyverso-2026',bot),/ancestor of main/);
});

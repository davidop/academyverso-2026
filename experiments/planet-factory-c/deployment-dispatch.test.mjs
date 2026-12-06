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
   const f=features.find(x=>x.number===n);
   if(match[2]&&f)return [];
   if(match[2]&&s){
    const digest=sourceBodySha256(s.issue.body);
    return [{user:{login:n===21?'untrusted':bot},body:'[planet-feature-source:v1]\nfeature-request: #'+s.feature+'\nsource-body-sha256: '+digest+'\n'+sourceSnapshotComment(n,digest)}];
   }
   if(s)return s.issue;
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
test('discovery includes trusted Markdown-escaped source-link markers',async()=>{
 const {api}=fixture();
 const escapedApi=async(method,path,payload,allow404)=>{
  const result=await api(method,path,payload,allow404);
  if(path==='/issues/19/comments?per_page=100&page=1')return result.map(comment=>({...comment,body:comment.body.replace('[planet-feature-source:v1]','\\[planet-feature-source:v1\\]')}));
  return result;
 };
 const found=await discoverDeploymentReplays(escapedApi,event,'davidop/academyverso-2026',bot);
 assert.deepEqual(found.eligible.map(x=>x.replay.sourceIssue),[18,19,20]);
});

test('selected replay reads the human scope approval from the linked feature issue and binds it to the exact source SHA',async()=>{
 const {api}=fixture();
 const projectionBody='### Tipo de objeto\n\nagujero-negro\n\n### Alias del explorador\n\nQA\n\n### Nombre del objeto\n\nNexus\n\n### Descripción creativa\n\nCorrientes luminosas de información y pequeños ecosistemas orbitales estáticos.';
 const digest=sourceBodySha256(sources[1].issue.body);
 const body=`<!-- academyverso-planet-scope-approval:v1 -->\nfeature-issue: #44\nsource-issue: #19\nsource-body-sha256: ${digest}\napproved-capabilities: information_streams,static_ecosystems,escaped_agent_trace\nout-of-scope: external_data,learning,dynamic_ecosystem_generation,instruction_execution,autonomy\nprojection-body-base64: ${Buffer.from(projectionBody).toString('base64url')}`;
 const approvedApi=async(method,path,payload,allow404)=>path==='/issues/44/comments?per_page=100&page=1'?
  [{user:{login:'svg153'},author_association:'COLLABORATOR',body}]:api(method,path,payload,allow404);
 const selected=await selectedDeploymentReplay(approvedApi,event,{sourceIssue:19,featureIssue:44,pullRequest:7},bot);
 assert.equal(selected.replay.sourceBodySha256,digest);
 assert.equal(selected.replay.approvedScope.fingerprint,sourceBodySha256(body));
 assert.match(selected.replay.idempotencyKey,new RegExp(selected.replay.approvedScope.fingerprint));
});

test('production environment alone is insufficient if deployed revision is not on main',async()=>{
 const {api}=fixture();
 await assert.rejects(discoverDeploymentReplays(async(method,path,payload,allow404)=>{
  if(path==='/compare/'+sha+'...main')return {status:'diverged'};
  return api(method,path,payload,allow404);
 },event,'davidop/academyverso-2026',bot),/ancestor of main/);
});

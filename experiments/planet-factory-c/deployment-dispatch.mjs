import {authorizeDeploymentReplay,replayAuthorization,sourceBodySha256,hasFeatureSourceMarker,STAGE_LABELS} from './replay.mjs';
import {recoverReplayPublicationReceipt} from './publication-receipt.mjs';
const number=n=>Number.isSafeInteger(n)&&n>0;
const names=x=>Array.isArray(x?.labels)?x.labels.map(l=>typeof l==='string'?l:l.name).filter(Boolean):[];
const commentsOf=async(api,n)=>{
 const out=[];
 for(let page=1;page<=20;page++){
  const batch=await api('GET','/issues/'+n+'/comments?per_page=100&page='+page);
  if(!Array.isArray(batch))throw Error('Issue comments unavailable');
  out.push(...batch);
  if(batch.length<100)return out;
 }
 throw Error('Issue comment history exceeds bounded lookup');
};
const normalized=comments=>comments.map(c=>({user:c.user?.login,authorAssociation:c.author_association,body:c.body}));
const refs=text=>[...new Set([...(text||'').matchAll(/(?:^|[^\w])#([1-9]\d*)(?:\b|$)/g)].map(m=>Number(m[1])))];
const marker='<!-- academyverso-factory-replay-receipt:v1 -->';
export async function verifyProductionDeployment(api,event){
 const d=event?.deployment,s=event?.deployment_status;
 if(!number(d?.id)||typeof d.sha!=='string'||s?.state!=='success'||d.environment!=='github-pages'||s.environment!=='github-pages')throw Error('Replay requires a successful production deployment event');
 const current=await api('GET','/deployments/'+d.id);
 const statuses=await api('GET','/deployments/'+d.id+'/statuses?per_page=1');
 if(current.sha!==d.sha||current.environment!=='github-pages'||statuses?.[0]?.state!=='success'||statuses[0].environment!=='github-pages')throw Error('Production deployment is not currently successful at the exact revision');
 const main=await api('GET','/compare/'+d.sha+'...main');
 if(!['ahead','identical'].includes(main?.status))throw Error('Production deployment revision is not an ancestor of main');
 return {id:d.id,state:'success',sha:d.sha};
}
export async function productionEventForId(api,id){
 if(!number(id))throw Error('Invalid production deployment id');
 const deployment=await api('GET','/deployments/'+id);
 const statuses=await api('GET','/deployments/'+id+'/statuses?per_page=1');
 return {deployment:{...deployment,id},deployment_status:statuses?.[0]};
}
async function featureForPR(api,deployment,prNumber){
 if(!number(prNumber))throw Error('Invalid PR number');
 const pr=await api('GET','/pulls/'+prNumber);
 if(pr.state!=='closed'||!pr.merged_at||!pr.merge_commit_sha||!names(pr).includes('agent-proposed')||pr.base?.ref!=='main')return null;
 const compare=await api('GET','/compare/'+pr.merge_commit_sha+'...'+deployment.sha);
 if(!['ahead','identical'].includes(compare?.status))return null;
 const features=[];
 for(const n of refs(pr.body)){
  const issue=await api('GET','/issues/'+n,null,true);
  if(issue&&!issue.pull_request&&names(issue).includes('feature-request'))features.push(issue);
 }
 if(features.length!==1)return null;
 return {pr:{number:prNumber,merged:true,mergeCommitSha:pr.merge_commit_sha,body:pr.body,labels:names(pr)},compare,featureIssue:features[0]};
}
function hasPreparedForOtherDeployment(comments,bot,replay){
 return comments.some(c=>c.user?.login===bot&&c.body?.startsWith(marker+'\n')&&/^state: prepared$/m.test(c.body)&&
  c.body.split('\n').some(line=>line.startsWith('replay-key: feature:'+replay.featureIssue+'@')&&line.includes('->planet:'+replay.sourceIssue+':'+replay.sourceBodySha256)&&line!=='replay-key: '+replay.idempotencyKey));
}
async function evaluateSource(api,deployment,feature,sourceIssue,comments,bot,featureComments=[]){
 const input={deployment,...feature,sourceIssue,sourceComments:normalized(comments),scopeApprovalComments:normalized(featureComments),trustedTriageBot:bot};
 const replay=replayAuthorization(input);
 const labels=names(sourceIssue),stages=labels.filter(l=>STAGE_LABELS.includes(l));
 if(stages.includes('planet:rejected'))throw Error('Rejected source is terminal');
 const recovered=await recoverReplayPublicationReceipt(api,replay,bot);
 if(recovered){
  const hash=sourceBodySha256(sourceIssue.body),plan=recovered.plan;
  if(hash!==plan.originalBodySha256&&hash!==plan.expectedBodySha256)throw Error('Prepared receipt source changed');
  if(recovered.state==='complete'){
   if(hash!==plan.expectedBodySha256||stages.length!==1||stages[0]!=='planet:ready'||comments.filter(c=>c.user?.login===bot&&c.body===plan.expectedComment).length!==1)throw Error('Completed receipt does not match actual publication');
   return {replay,kind:'already-published'};
  }
  if(!stages.length||stages.some(l=>!['planet:held','planet:review','planet:ready'].includes(l)))throw Error('Prepared receipt is in an invalid stage');
  return {replay,kind:'resume',plan};
 }
 if(hasPreparedForOtherDeployment(comments,bot,replay))throw Error('A previous prepared receipt requires its original deployment; no new inference permitted');
 if(stages.includes('planet:ready'))throw Error('Terminal source without an exact verified receipt; no new publication permitted');
 return {replay:authorizeDeploymentReplay(input),kind:'generate'};
}
async function allMergedFeaturePRs(api,repo){
 const result=[],query=encodeURIComponent('repo:'+repo+' is:merged type:pr label:agent-proposed');
 for(let page=1;page<=10;page++){
  const r=await api('GET','/search/issues?q='+query+'&per_page=100&page='+page);
  if(!Array.isArray(r?.items)||r.incomplete_results||!Number.isSafeInteger(r.total_count)||r.total_count>1000)throw Error('Merged feature PR search is incomplete');
  result.push(...r.items);
  if(result.length>=r.total_count)return [...new Set(result.map(x=>x.number).filter(number))];
  if(r.items.length!==100)throw Error('Merged feature PR search truncated');
 }
 throw Error('Merged feature PR search exceeds bound');
}
async function allSources(api){
 const result=[];
 for(let page=1;page<=20;page++){
  const batch=await api('GET','/issues?state=open&labels=cosmic-object&per_page=100&page='+page);
  if(!Array.isArray(batch))throw Error('Source issue listing incomplete');
  result.push(...batch.filter(x=>!x.pull_request&&number(x.number)&&names(x).some(l=>['planet:held','planet:review','planet:ready'].includes(l))));
  if(batch.length<100)return result;
 }
 throw Error('Source issue listing exceeds bound');
}
export async function discoverDeploymentReplays(api,event,repo,bot){
 if(typeof bot!=='string'||!bot.endsWith('[bot]'))throw Error('Trusted triage App unavailable');
 const deployment=await verifyProductionDeployment(api,event),features=new Map(),ambiguous=new Set();
 for(const n of await allMergedFeaturePRs(api,repo)){
  const f=await featureForPR(api,deployment,n);
  if(!f)continue;
  const id=f.featureIssue.number;
  if(features.has(id)){ambiguous.add(id);features.delete(id);}
  else if(!ambiguous.has(id))features.set(id,f);
 }
 const eligible=[],blocked=[],featureCommentCache=new Map();
 if(!features.size)return {eligible,blocked};
 for(const source of await allSources(api)){
  const comments=await commentsOf(api,source.number);
  const links=new Set(comments.filter(c=>c.user?.login===bot&&hasFeatureSourceMarker(c.body||'')).flatMap(c=>[...(c.body||'').matchAll(/^feature-request: #([1-9]\d*)$/gm)].map(m=>Number(m[1]))));
  const candidates=[];
  for(const id of links){
   if(ambiguous.has(id)){blocked.push({sourceIssue:source.number,featureIssue:id,reason:'multiple merged PRs for the same feature'});continue;}
   const f=features.get(id);
   if(!f)continue;
   try{
    if(!featureCommentCache.has(id))featureCommentCache.set(id,await commentsOf(api,id));
    const item=await evaluateSource(api,deployment,f,source,comments,bot,featureCommentCache.get(id));
    if(item.kind!=='already-published')candidates.push(item);
   }
   catch(e){blocked.push({sourceIssue:source.number,featureIssue:id,reason:String(e.message)});}
  }
  if(candidates.length===1)eligible.push(candidates[0]);
  else if(candidates.length>1)blocked.push({sourceIssue:source.number,reason:'multiple eligible features for the same source; review required'});
 }
 return {eligible,blocked};
}
export async function selectedDeploymentReplay(api,event,selection,bot){
 const deployment=await verifyProductionDeployment(api,event);
 if(!number(selection?.sourceIssue)||!number(selection?.featureIssue)||!number(selection?.pullRequest))throw Error('Explicit replay selection is required');
 const f=await featureForPR(api,deployment,selection.pullRequest);
 if(!f||f.featureIssue.number!==selection.featureIssue)throw Error('Selected feature is not linked to the deployed merged PR');
 const issue=await api('GET','/issues/'+selection.sourceIssue);
 const comments=await commentsOf(api,selection.sourceIssue);
 const featureComments=await commentsOf(api,f.featureIssue.number);
 const item=await evaluateSource(api,deployment,f,issue,comments,bot,featureComments);
 return {...item,issue};
}
export async function dispatchDeploymentReplays(api,event,repo,bot){
 const {eligible,blocked}=await discoverDeploymentReplays(api,event,repo,bot);
 // GitHub retains a bounded queue. Refuse an oversized batch before any dispatch.
 if(eligible.length>90)throw Error('Replay backlog exceeds safe dispatch batch; split explicitly');
 for(const item of eligible){
  const r=item.replay;
  await api('POST','/actions/workflows/planet-factory-c.yml/dispatches',{ref:'main',inputs:{mode:'deployment-replay',issue_number:String(r.sourceIssue),deployment_id:String(r.deploymentId),feature_issue_number:String(r.featureIssue),feature_pr_number:String(r.pullRequest)}});
 }
 return {dispatched:eligible.map(x=>({sourceIssue:x.replay.sourceIssue,featureIssue:x.replay.featureIssue,kind:x.kind})),blocked};
}

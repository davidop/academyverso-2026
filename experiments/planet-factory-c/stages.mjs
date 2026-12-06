import {readFileSync,writeFileSync,mkdirSync,appendFileSync,existsSync} from 'node:fs';
import {dirname} from 'node:path';
import {hash,brief,spec,review,read} from './contract.mjs';
import {parseIssue,parseTriagedIssue,TRIAGE_MARKER,hasTriageMarker} from '../../worker/src/validation.mjs';
import {parseRawProposalBody} from './prepare.mjs';
import {parseReplayIssueNumber,validateReplayTarget,canMarkReplayHeld,STAGE_LABELS,sourceBodySha256,sourceSnapshotComment,authorizeDeploymentReplay,replayAuthorization,deploymentReplayKey} from './replay.mjs';
import {publishReplayWithReceipt,loadReplayPublicationReceipt} from './publication-receipt.mjs';
import {dispatchDeploymentReplays,selectedDeploymentReplay,productionEventForId} from './deployment-dispatch.mjs';
export const STAGES=STAGE_LABELS;
const next={
 'planet:admission':['planet:design','planet:held','planet:rejected'],
 'planet:design':['planet:build','planet:held','planet:rejected'],
 'planet:build':['planet:review','planet:held'],
 'planet:review':['planet:held','planet:rejected','planet:ready']
};
export function labelPlan(labels,target,{allowHeldRetry=false,allowDeploymentReplay=false,preserveCapabilityApproval=false}={}){
 if(!STAGES.includes(target))throw Error('Unknown stage');
 const current=labels.filter(n=>STAGES.includes(n));
 if(current.includes('planet:ready')||current.includes('planet:rejected')){if(target==='planet:held'||target==='planet:rejected')return {add:null,remove:[]};throw Error('Terminal issue cannot enter another stage');}
 if(current.length>1)throw Error('Ambiguous stage; manual reconciliation required');
 const from=current[0];
 if(from===target)return {add:null,remove:[]};
 const approvalLabel=labels.find(label=>typeof label==='string'&&label.toLowerCase()==='planet:capability-approved');
 const consumesApproval=target==='planet:admission'?!preserveCapabilityApproval:from==='planet:admission';
 const consumedApproval=consumesApproval&&approvalLabel?[approvalLabel]:[];
 if((allowHeldRetry||allowDeploymentReplay)&&from==='planet:held'&&target==='planet:admission')return {add:target,remove:[from,...consumedApproval]};
 // Si la admisión falla antes de poner su etiqueta, el estado terminal debe poder aplicarse igualmente.
 if(!from&&(target==='planet:held'||target==='planet:rejected'))return {add:target,remove:[]};
 if((!from&&target!=='planet:admission')||(from&&!next[from]?.includes(target)))throw Error('Invalid stage transition');
 return {add:target,remove:[...(from?[from]:[]),...consumedApproval]};
}
function issueBodyWithDescription(body,description){
 if(hasTriageMarker(body))throw Error('Existing publication marker');
 // Sin flag m: $ es el final del cuerpo, así que se sustituye la descripción entera aunque
 // tenga varias líneas o finales CRLF, y se conservan los saltos antes de la sección siguiente.
 const section=/((?:^|\r?\n)### Descripción creativa[ \t]*(?:\r?\n)+)[\s\S]*?(?=(?:\r?\n)*(?:\r?\n### |\r?\n---)|\s*$)/;
 if(!section.test(body))throw Error('Missing description section');
 const changed=body.replace(section,(_m,header)=>header+description);
 return changed.trimEnd()+(changed.includes('\n---')?'\n\n':'\n\n---\n')+TRIAGE_MARKER+'\n';
}
export function publication(proposal,design,candidate,verdict,body){
 if(proposal.source!=='issue'||!Number.isSafeInteger(proposal.issue_number)||proposal.issue_number<1||hash(body)!==proposal.body_sha256)throw Error('Issue changed since admission');
 if(proposal.hold_reason)throw Error('Held proposal cannot be published');
 const replay=proposal.deployment_replay;
 if(replay&&(replay.sourceIssue!==proposal.issue_number||replay.sourceBodySha256!==proposal.body_sha256||replay.idempotencyKey!==deploymentReplayKey({featureIssue:replay.featureIssue,mergeSha:replay.mergeSha,deploymentSha:replay.deploymentSha,sourceIssue:replay.sourceIssue,sourceBodySha256:replay.sourceBodySha256,scopeApprovalSha256:replay.approvedScope?.fingerprint})))throw Error('Invalid deployment replay receipt');
 const original=parseRawProposalBody(replay?.approvedScope?.projectionBody||body);
 for(const k of ['type','alias','name','description'])if(original[k]!==proposal[k])throw Error('Proposal mismatch');
 brief(design,proposal);spec(candidate.value,proposal);review(verdict,candidate.digest);
 if(hash(candidate.bytes)!==candidate.digest)throw Error('Candidate bytes changed');
 const updated=issueBodyWithDescription(body,design.concept);
 const comment='### Lo que hemos entendido\n\nPropuesta revisada por la factoría de planetas.\n\n### Descripción que aparecerá en el planeta\n\n'+design.concept+'\n\n'+TRIAGE_MARKER+'\n\n[academyverso-factory:ready:v1]\nfactory-issue: '+proposal.issue_number+'\nfactory-body-sha256: '+hash(updated)+'\nfactory-spec-sha256: '+candidate.digest+'\nfactory-spec-base64: '+Buffer.from(candidate.bytes).toString('base64url')+'\n'+(replay?'factory-replay-key: '+replay.idempotencyKey+'\nfactory-replay-source-body-sha256: '+replay.sourceBodySha256+'\n'+(replay.approvedScope?'factory-scope-approval-sha256: '+replay.approvedScope.fingerprint+'\n':''):'');
 if(parseTriagedIssue(updated,comment).description!==design.concept||parseIssue(updated).description!==design.concept)throw Error('Curated body/comment mismatch');
 return {body:updated,comment};
}
function apiFactory(token,repo,issueNo){
 if(!token||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)||!Number.isSafeInteger(issueNo)||issueNo<1)throw Error('Invalid trusted GitHub context');
 const base='https://api.github.com/repos/'+repo;
 return async(method,path,payload,allow404=false)=>{
  const url=method==='GET'&&path.startsWith('/search/issues?')?'https://api.github.com'+path:base+path;
  const r=await fetch(url,{method,headers:{authorization:'Bearer '+token,accept:'application/vnd.github+json','x-github-api-version':'2022-11-28','content-type':'application/json'},...(payload?{body:JSON.stringify(payload)}:{})});
  if(allow404&&r.status===404)return null;
  if(!r.ok)throw Error('GitHub stage operation failed: '+r.status);
  if(r.status===204)return null;return r.json();
 };
}
async function ensureLabel(api,name){
 if(await api('GET','/labels/'+encodeURIComponent(name),null,true))return;
 try{await api('POST','/labels',{name,color:name==='planet:ready'?'0E8A16':name==='planet:rejected'?'B60205':'1D76DB',description:'AcademyVerso planet factory stage'});}
 catch(e){if(!await api('GET','/labels/'+encodeURIComponent(name),null,true))throw e;}
}
async function applyLabel(api,path,labels,target,options){
 const plan=labelPlan(labels,target,options);
 if(!plan.add)return;
 await ensureLabel(api,plan.add);
 await api('POST',path+'/labels',{labels:[plan.add]});
 for(const n of plan.remove)await api('DELETE',path+'/labels/'+encodeURIComponent(n),null,true);
}
async function sourceSnapshotExists(api,number,expected){
 for(let page=1;page<=20;page++){
  const comments=await api('GET',`/issues/${number}/comments?per_page=100&page=${page}`);
  if(!Array.isArray(comments))throw Error('Invalid issue comments response');
  if(comments.some(comment=>comment.user?.login==='github-actions[bot]'&&comment.body===expected))return true;
  if(comments.length<100)return false;
 }
 throw Error('Source comment history exceeds bounded snapshot lookup');
}
export async function stageApprovedAdmission(event,api,trustedBot=process.env.EXPECTED_BOT){
 const issue=event?.issue,number=issue?.number;
 const approvedSignal=isCapabilityApprovalTransition(event,trustedBot);
 if(!approvedSignal||!Number.isSafeInteger(number)||number<1||issue.pull_request||typeof issue.body!=='string')throw Error('Invalid capability approval event');
 const current=await api('GET','/issues/'+number);
 const labels=current.labels.map(label=>typeof label==='string'?label:label.name);
 if(current.state!=='open'||current.pull_request||!labels.includes('cosmic-object')||current.body!==issue.body)throw Error('Source issue body changed or is not eligible for admission');
 if(labels.some(label=>label.toLowerCase()==='planet:held'))throw Error('Held source issue cannot be admitted');
 const activeStages=labels.filter(label=>STAGES.includes(label.toLowerCase())).map(label=>label.toLowerCase());
 const approvalStillPresent=labels.some(label=>label.toLowerCase()==='planet:capability-approved');
 const admissionAlreadyStaged=activeStages.length===1&&activeStages[0]==='planet:admission';
 const expected=sourceSnapshotComment(number,sourceBodySha256(issue.body));
 if(!approvalStillPresent&&!(admissionAlreadyStaged&&await sourceSnapshotExists(api,number,expected)))throw Error('Capability approval label is no longer present');
 if(activeStages.length&&!admissionAlreadyStaged)throw Error('Ambiguous stage; manual reconciliation required');
 await applyLabel(api,'/issues/'+number,labels,'planet:admission',{preserveCapabilityApproval:true});
 return current;
}
export async function stageIssueAdmission(event,api,target,trustedBot,labels){
 const issue=event?.issue;
 if(target==='planet:admission'){
  if(!isCapabilityApprovalTransition(event,trustedBot))throw Error('Not a trusted capability approval transition');
  const current=await stageApprovedAdmission(event,api,trustedBot);
  return {approvedBodySha256:sourceBodySha256(current.body)};
 }
 await applyLabel(api,'/issues/'+issue.number,labels,target);
 return null;
}
export async function snapshotSourceIssue(event,api,trustedBot=process.env.EXPECTED_BOT){
 const issue=event?.issue,number=issue?.number;
 const approvedSignal=isCapabilityApprovalTransition(event,trustedBot);
 const allowedAction=['opened','reopened','edited'].includes(event?.action)||approvedSignal;
 if(!allowedAction||!Number.isSafeInteger(number)||number<1||issue.pull_request||issue.state!=='open'||typeof issue.body!=='string')throw Error('Invalid source snapshot event');
 const current=await api('GET','/issues/'+number);
 const labels=current.labels.map(label=>typeof label==='string'?label:label.name);
 if(current.state!=='open'||current.pull_request||!labels.includes('cosmic-object')||current.body!==issue.body)throw Error('Source issue body changed or is not eligible for a snapshot');
 if(approvedSignal&&labels.some(label=>label.toLowerCase()==='planet:held'))throw Error('Held source issue cannot be admitted');
 const approvalStillPresent=labels.some(label=>label.toLowerCase()==='planet:capability-approved');
 const activeStages=labels.filter(label=>STAGES.includes(label.toLowerCase())).map(label=>label.toLowerCase());
 const admissionAlreadyStaged=activeStages.length===1&&activeStages[0]==='planet:admission';
 if(approvedSignal&&activeStages.length>0&&!admissionAlreadyStaged)throw Error('Approved source must have exactly one active admission stage');
 const digest=sourceBodySha256(issue.body),expected=sourceSnapshotComment(number,digest);
 if(await sourceSnapshotExists(api,number,expected))return digest;
 if(approvedSignal&&!approvalStillPresent)throw Error('Capability approval label is no longer present');
 await api('POST','/issues/'+number+'/comments',{body:expected});
 return digest;
}
function isCapabilityApprovalTransition(event,trustedBot){
 const approvalAdded=event?.action==='labeled'&&event.label?.name==='planet:capability-approved';
 const staleHoldRemoved=event?.action==='unlabeled'&&event.label?.name==='planet:held';
 return (approvalAdded||staleHoldRemoved)&&typeof trustedBot==='string'&&trustedBot!==''&&event.sender?.login===trustedBot;
}
async function listComments(api,number){
 const all=[];
 for(let page=1;page<=20;page++){
  const comments=await api('GET',`/issues/${number}/comments?per_page=100&page=${page}`);
  if(!Array.isArray(comments))throw Error('Invalid issue comments response');
  all.push(...comments);
  if(comments.length<100)return all;
 }
 throw Error('Issue comment history exceeds bounded replay lookup');
}
function labelNames(item){return Array.isArray(item?.labels)?item.labels.map(x=>typeof x==='string'?x:x.name).filter(Boolean):[];}
export async function verifyLiveDeploymentReplay(api,replay,expectedBot){
 const deployment=await api('GET',`/deployments/${replay.deploymentId}`);
 const statuses=await api('GET',`/deployments/${replay.deploymentId}/statuses?per_page=1`);
 const pr=await api('GET',`/pulls/${replay.pullRequest}`);
 const compare=await api('GET',`/compare/${replay.mergeSha}...${replay.deploymentSha}`);
 const main=await api('GET',`/compare/${replay.deploymentSha}...main`);
 if(deployment.sha!==replay.deploymentSha||deployment.environment!=='github-pages'||statuses?.[0]?.environment!=='github-pages'||statuses?.[0]?.state!=='success'||!pr.merged_at||pr.merge_commit_sha?.toLowerCase()!==replay.mergeSha||!['ahead','identical'].includes(compare?.status)||!['ahead','identical'].includes(main?.status))throw Error('Feature deployment is no longer verified at the authorized revision');
 const featureIssue=await api('GET',`/issues/${replay.featureIssue}`),sourceIssue=await api('GET',`/issues/${replay.sourceIssue}`);
 const commentsFor=async number=>{
  const result=[];
  for(let page=1;page<=20;page++){
   const batch=await api('GET',`/issues/${number}/comments?per_page=100&page=${page}`);
   if(!Array.isArray(batch))throw Error('Replay approval comments are unavailable');
   result.push(...batch);
   if(batch.length<100)return result.map(comment=>({user:comment.user?.login,authorAssociation:comment.author_association,body:comment.body}));
  }
  throw Error('Replay approval comments exceed bounded lookup');
 };
 const verified=replayAuthorization({deployment:{id:replay.deploymentId,state:'success',sha:deployment.sha},
  pr:{number:replay.pullRequest,merged:true,mergeCommitSha:pr.merge_commit_sha,body:pr.body,labels:labelNames(pr)},compare,
  featureIssue,sourceIssue,sourceComments:await commentsFor(replay.sourceIssue),scopeApprovalComments:await commentsFor(replay.featureIssue),trustedTriageBot:expectedBot});
 if(verified.idempotencyKey!==replay.idempotencyKey)throw Error('Deployment replay scope approval changed after admission');
 return true;
}
export async function admitDeploymentReplay(api,deploymentEvent,repo,trustedTriageBot,snapshotPath='planet-input/replay/authorization.json',selection){
 const item=await selectedDeploymentReplay(api,deploymentEvent,selection,trustedTriageBot);
 const {replay,kind,issue}=item;
 if(kind==='already-published')return {admitted:false,replay};
 if(kind==='resume')return {admitted:false,resume:true,replay};
 const fresh=await api('GET','/issues/'+replay.sourceIssue);
 if(fresh.state!=='open'||sourceBodySha256(fresh.body)!==replay.sourceBodySha256||labelNames(fresh).filter(l=>STAGES.includes(l)).join(',')!=='planet:held')throw Error('Originating planet issue changed before deployment replay admission');
 mkdirSync(dirname(snapshotPath),{recursive:true});
 writeFileSync(snapshotPath,JSON.stringify({version:1,deployment:{id:deploymentEvent.deployment.id,sha:deploymentEvent.deployment.sha},source_issue_number:issue.number,replay,issue:fresh},null,2)+'\n');
 await applyLabel(api,'/issues/'+issue.number,labelNames(fresh),'planet:admission',{allowDeploymentReplay:true});
 return {admitted:true,replay,issue:fresh};
}
export async function admitReplayIssue(issue,api,snapshotPath='planet-input/replay/issue.json'){
 validateReplayTarget(issue);
 const labels=issue.labels.map(label=>typeof label==='string'?label:label.name);
 mkdirSync(dirname(snapshotPath),{recursive:true});
 writeFileSync(snapshotPath,JSON.stringify(issue,null,2)+'\n');
 await applyLabel(api,'/issues/'+issue.number,labels,'planet:admission',{});
 return issue;
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const [command,target]=process.argv.slice(2);
 const eventName=process.env.GITHUB_EVENT_NAME;
 const replayNumber=eventName==='workflow_dispatch'&&process.env.REPLAY_ISSUE_NUMBER?parseReplayIssueNumber(process.env.REPLAY_ISSUE_NUMBER):null;
 const deploymentReplayRun=eventName==='workflow_dispatch'&&process.env.DEPLOYMENT_REPLAY_MODE==='true';
 const selection=()=>({sourceIssue:parseReplayIssueNumber(process.env.DEPLOYMENT_SOURCE_ISSUE_NUMBER),featureIssue:parseReplayIssueNumber(process.env.DEPLOYMENT_FEATURE_ISSUE_NUMBER),pullRequest:parseReplayIssueNumber(process.env.DEPLOYMENT_FEATURE_PR_NUMBER)});
 const deploymentId=()=>parseReplayIssueNumber(process.env.DEPLOYMENT_ID);
 const authorizationPath='planet-input/replay/authorization.json';
 const proposalPath=['handoff/proposal/proposal.json','planet-input/proposal/proposal.json'].find(existsSync);
 const handoffProposal=proposalPath?JSON.parse(readFileSync(proposalPath,'utf8')):null;
 const authorization=deploymentReplayRun&&existsSync(authorizationPath)?JSON.parse(readFileSync(authorizationPath,'utf8')):null;
 const deploymentReplay=authorization?.replay||handoffProposal?.deployment_replay||null;
 const sourceNo=deploymentReplay?.sourceIssue||(deploymentReplayRun&&process.env.REPLAY_SOURCE_ISSUE_NUMBER?parseReplayIssueNumber(process.env.REPLAY_SOURCE_ISSUE_NUMBER):null);
 if(command==='dispatch-deployment'){
  if(eventName!=='deployment_status'||process.env.GITHUB_REF!=='refs/heads/main')throw Error('Only default-branch production deployment events may dispatch replay');
  const api=apiFactory(process.env.GH_TOKEN,process.env.GITHUB_REPOSITORY,1);
  const result=await dispatchDeploymentReplays(api,JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')),process.env.GITHUB_REPOSITORY,process.env.EXPECTED_BOT);
  console.log(JSON.stringify(result));
 }
 else if(command==='resume'){
  if(!deploymentReplayRun||process.env.GITHUB_REF!=='refs/heads/main'||process.env.APP_BOT!==process.env.EXPECTED_BOT||!process.env.APP_BOT?.endsWith('[bot]'))throw Error('Invalid resume publication context');
  const chosen=selection();
  const readApi=apiFactory(process.env.READ_GH_TOKEN,process.env.GITHUB_REPOSITORY,chosen.sourceIssue);
  const item=await selectedDeploymentReplay(readApi,await productionEventForId(readApi,deploymentId()),chosen,process.env.EXPECTED_BOT);
  if(item.kind==='already-published'){console.log('Publication already complete');}
  else{
   if(item.kind!=='resume')throw Error('No trusted prepared receipt to resume');
   await verifyLiveDeploymentReplay(readApi,item.replay,process.env.EXPECTED_BOT);
   const api=apiFactory(process.env.GH_TOKEN,process.env.GITHUB_REPOSITORY,chosen.sourceIssue);
   await publishReplayWithReceipt(api,item.plan,process.env.EXPECTED_BOT);
   console.log('Prepared publication resumed without new inference');
  }
 }
 else if(eventName!=='issues'&&!replayNumber&&!deploymentReplayRun){console.log('Preview only; no GitHub label or publication write');}
 else{
  const event=eventName==='issues'?JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')):null;
  if(eventName==='issues'&&(!isCapabilityApprovalTransition(event,process.env.EXPECTED_BOT)||event.issue?.pull_request))throw Error('Not a trusted capability-approved or held-removal issue event');
  const action=eventName==='issues'?event.action:deploymentReplayRun?'deployment_replay':'replay';
  const no=eventName==='issues'?event.issue.number:deploymentReplayRun?sourceNo:replayNumber;
  const path=no?'/issues/'+no:null;
  if(command!=='snapshot-source'&&!(deploymentReplayRun&&command==='stage'&&target==='planet:admission')&&(!Number.isSafeInteger(no)||no<1))throw Error('Invalid issue event');
  const api=apiFactory(process.env.GH_TOKEN,process.env.GITHUB_REPOSITORY,no||1);
  if(command==='snapshot-source'){
   const digest=await snapshotSourceIssue(event,api,process.env.EXPECTED_BOT);
   console.log('Trusted source-body snapshot recorded: '+digest);
  }
  else if(deploymentReplayRun&&command==='stage'&&target==='planet:admission'){
   if(process.env.GITHUB_REF!=='refs/heads/main')throw Error('Replay requires default branch');
   const result=await admitDeploymentReplay(api,await productionEventForId(api,deploymentId()),process.env.GITHUB_REPOSITORY,process.env.EXPECTED_BOT,authorizationPath,selection());
   const output=`replay_admitted=${result.admitted?'true':'false'}\nsource_issue_number=${result.replay.sourceIssue}\nresume=${result.resume?'true':'false'}\n`;
   if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,output);
   console.log(result.admitted?'Deployment replay admitted for exact source issue':'Duplicate deployment replay already published; no action');
  }
  else{
  const issue=await api('GET',path),labels=issue.labels.map(x=>x.name);
  if(action==='replay'&&command==='stage'&&target==='planet:admission'){
   await admitReplayIssue(issue,api);
   if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'replay_admitted=true\n');
  }
  else if(issue.state!=='open'){if(command==='publish')throw Error('Issue closed');}
  else if(['replay','deployment_replay'].includes(action)&&command==='stage'&&target==='planet:held'&&!canMarkReplayHeld(issue)){console.log('Replay was not admitted into an active stage; issue left unchanged');}
  else if(command==='stage'){
   const admission=eventName==='issues'?await stageIssueAdmission(event,api,target,process.env.EXPECTED_BOT,labels):null;
   if(admission?.approvedBodySha256&&process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'approved_body_sha256='+admission.approvedBodySha256+'\n');
   if(eventName!=='issues')await applyLabel(api,path,labels,target);
   if(action==='replay'&&target==='planet:admission'&&process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'replay_admitted=true\n');
  }
  else if(command==='publish'){
   if(process.env.APP_BOT!==process.env.EXPECTED_BOT||!process.env.APP_BOT?.endsWith('[bot]'))throw Error('Wrong publication App');
   const proposal=read('handoff/proposal/proposal.json').value;
   if(proposal.issue_number!==no)throw Error('Proposal issue mismatch');
   const cand=read('handoff/spec/spec.json');
   if(proposal.deployment_replay){
    const readApi=apiFactory(process.env.READ_GH_TOKEN,process.env.GITHUB_REPOSITORY,no);
    await verifyLiveDeploymentReplay(readApi,proposal.deployment_replay,process.env.EXPECTED_BOT);
    let plan=await loadReplayPublicationReceipt(api,proposal.deployment_replay,cand.digest,process.env.EXPECTED_BOT);
    if(!plan){
     if(hash(issue.body)!==proposal.body_sha256)throw Error('Issue changed since replay admission');
     const pub=publication(proposal,read('handoff/brief/brief.json').value,cand,read('handoff/review/review.json').value,issue.body);
     plan={replay:proposal.deployment_replay,originalBody:issue.body,expectedBody:pub.body,expectedBodySha256:hash(pub.body),expectedComment:pub.comment,specSha256:cand.digest};
    }
    await publishReplayWithReceipt(api,plan,process.env.EXPECTED_BOT);
    console.log('Deployment replay publication receipt completed');
   }else{
    if(labels.includes('planet:ready')||!labels.includes('planet:review'))throw Error('Not in publishable state');
    const pub=publication(proposal,read('handoff/brief/brief.json').value,cand,read('handoff/review/review.json').value,issue.body);
    // Comprobar que la Issue no ha cambiado ANTES de escribir nada público.
    const fresh=await api('GET',path);
    if(fresh.state!=='open'||hash(fresh.body)!==proposal.body_sha256)throw Error('Issue edited during publication');
    const result=await api('POST',path+'/comments',{body:pub.comment});
    try{
     if(result.user?.login!==process.env.EXPECTED_BOT)throw Error('Publication comment not from trusted App');
     await api('PATCH',path,{body:pub.body});
     const check=await api('GET',path);
     if(check.state!=='open'||check.body!==pub.body)throw Error('Publication body mismatch');
     await applyLabel(api,path,check.labels.map(x=>x.name),'planet:ready');
    }catch(e){
     // No dejar un comentario con marcador válido en una Issue que acabará retenida.
     if(result?.id)await api('DELETE','/issues/comments/'+result.id,null,true).catch(()=>{});
     throw e;
    }
   }
  }else throw Error('Unknown command');
  }
 }
}

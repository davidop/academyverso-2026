import {readFileSync,writeFileSync,mkdirSync,appendFileSync,existsSync} from 'node:fs';
import {dirname} from 'node:path';
import {hash,brief,spec,review,read} from './contract.mjs';
import {parseIssue,parseTriagedIssue,TRIAGE_MARKER,hasTriageMarker} from '../../worker/src/validation.mjs';
import {parseRawProposalBody} from './prepare.mjs';
import {parseReplayIssueNumber,validateReplayTarget,canMarkReplayHeld,STAGE_LABELS,sourceBodySha256,sourceSnapshotComment,authorizeDeploymentReplay,deploymentReplayKey} from './replay.mjs';
import {publishReplayWithReceipt,loadReplayPublicationReceipt} from './publication-receipt.mjs';
export const STAGES=STAGE_LABELS;
const next={
 'planet:admission':['planet:design','planet:held','planet:rejected'],
 'planet:design':['planet:build','planet:held','planet:rejected'],
 'planet:build':['planet:review','planet:held'],
 'planet:review':['planet:held','planet:rejected','planet:ready']
};
export function labelPlan(labels,target,{allowHeldRetry=false,allowDeploymentReplay=false}={}){
 if(!STAGES.includes(target))throw Error('Unknown stage');
 const current=labels.filter(n=>STAGES.includes(n));
 if(current.includes('planet:ready')||current.includes('planet:rejected')){if(target==='planet:held'||target==='planet:rejected')return {add:null,remove:[]};throw Error('Terminal issue cannot enter another stage');}
 if(current.length>1)throw Error('Ambiguous stage; manual reconciliation required');
 const from=current[0];
 if(from===target)return {add:null,remove:[]};
 const consumedApproval=target==='planet:admission'&&labels.includes('planet:capability-approved')?['planet:capability-approved']:[];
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
 if(replay&&(replay.sourceIssue!==proposal.issue_number||replay.sourceBodySha256!==proposal.body_sha256||replay.idempotencyKey!==deploymentReplayKey({featureIssue:replay.featureIssue,mergeSha:replay.mergeSha,deploymentSha:replay.deploymentSha,sourceIssue:replay.sourceIssue,sourceBodySha256:replay.sourceBodySha256})))throw Error('Invalid deployment replay receipt');
 const original=parseRawProposalBody(body);
 for(const k of ['type','alias','name','description'])if(original[k]!==proposal[k])throw Error('Proposal mismatch');
 brief(design,proposal);spec(candidate.value,proposal);review(verdict,candidate.digest);
 if(hash(candidate.bytes)!==candidate.digest)throw Error('Candidate bytes changed');
 const updated=issueBodyWithDescription(body,design.concept);
 const comment='### Lo que hemos entendido\n\nPropuesta revisada por la factoría de planetas.\n\n### Descripción que aparecerá en el planeta\n\n'+design.concept+'\n\n'+TRIAGE_MARKER+'\n\n[academyverso-factory:ready:v1]\nfactory-issue: '+proposal.issue_number+'\nfactory-body-sha256: '+hash(updated)+'\nfactory-spec-sha256: '+candidate.digest+'\nfactory-spec-base64: '+Buffer.from(candidate.bytes).toString('base64url')+'\n'+(replay?'factory-replay-key: '+replay.idempotencyKey+'\nfactory-replay-source-body-sha256: '+replay.sourceBodySha256+'\n':'');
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
export async function snapshotSourceIssue(event,api,trustedBot=process.env.EXPECTED_BOT){
 const issue=event?.issue,number=issue?.number;
 const approvedSignal=event?.action==='labeled'&&event.label?.name==='planet:capability-approved'&&typeof trustedBot==='string'&&trustedBot!==''&&event.sender?.login===trustedBot;
 const allowedAction=['opened','reopened','edited'].includes(event?.action)||approvedSignal;
 if(!allowedAction||!Number.isSafeInteger(number)||number<1||issue.pull_request||issue.state!=='open'||typeof issue.body!=='string')throw Error('Invalid source snapshot event');
 const current=await api('GET','/issues/'+number);
 const labels=current.labels.map(label=>typeof label==='string'?label:label.name);
 if(current.state!=='open'||current.pull_request||!labels.includes('cosmic-object')||current.body!==issue.body)throw Error('Source issue body changed or is not eligible for a snapshot');
 const digest=sourceBodySha256(issue.body),expected=sourceSnapshotComment(number,digest);
 for(let page=1;page<=20;page++){
  const comments=await api('GET',`/issues/${number}/comments?per_page=100&page=${page}`);
  if(!Array.isArray(comments))throw Error('Invalid source comments response');
  if(comments.some(comment=>comment.user?.login==='github-actions[bot]'&&comment.body===expected))return digest;
  if(comments.length<100)break;
  if(page===20)throw Error('Source comment history exceeds bounded snapshot lookup');
 }
 await api('POST','/issues/'+number+'/comments',{body:expected});
 return digest;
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
function referencedIssueNumbers(text){return [...new Set([...(text||'').matchAll(/(?:^|[^\w])#([1-9]\d*)(?:\b|$)/g)].map(m=>Number(m[1])))];}
export async function resolveDeploymentReplay(api,deploymentEvent,repo,trustedTriageBot){
 const deployment=deploymentEvent?.deployment,status=deploymentEvent?.deployment_status;
 if(!deployment||!Number.isSafeInteger(deployment.id)||typeof deployment.sha!=='string'||!status||status.state!=='success'||deployment.environment!=='github-pages'||status.environment!=='github-pages')throw Error('Replay requires a successful production deployment event');
 const currentDeployment=await api('GET',`/deployments/${deployment.id}`);
 if(currentDeployment.sha!==deployment.sha||currentDeployment.environment!=='github-pages')throw Error('Deployment revision changed');
 const statuses=await api('GET',`/deployments/${deployment.id}/statuses?per_page=1`);
 if(!Array.isArray(statuses)||statuses[0]?.state!=='success'||statuses[0]?.environment!=='github-pages')throw Error('Deployment is not currently successful');
 const query=encodeURIComponent(`repo:${repo} is:merged type:pr label:agent-proposed`);
 const search=await api('GET',`/search/issues?q=${query}&per_page=100&page=1`);
 if(!Array.isArray(search.items)||search.total_count>1000)throw Error('Merged feature PR search is incomplete');
 const ancestors=[];
 for(const item of search.items){
  const n=Number(item.number);
  if(!Number.isSafeInteger(n)||n<1)continue;
  const pr=await api('GET',`/pulls/${n}`);
  if(!pr.merged_at||pr.state!=='closed'||!pr.merge_commit_sha)continue;
  const compare=await api('GET',`/compare/${pr.merge_commit_sha}...${deployment.sha}`);
  if(['ahead','identical'].includes(compare?.status))ancestors.push({pr,compare});
 }
 if(ancestors.length!==1)throw Error('Deployment must have exactly one merged feature PR ancestor');
 const {pr,compare}=ancestors[0];
 const featureNumbers=referencedIssueNumbers(pr.body);
 const featureIssues=[];
 for(const number of featureNumbers){
  const issue=await api('GET',`/issues/${number}`,null,true);
  if(issue&&labelNames(issue).includes('feature-request'))featureIssues.push(issue);
 }
 if(featureIssues.length!==1)throw Error('Merged feature PR must link exactly one feature request');
 const featureIssue=featureIssues[0],sourceMatch=featureIssue.body?.match(/^Originating planet request:\s*#([1-9]\d*)\s*$/im);
 if(!sourceMatch)throw Error('Feature request source issue is malformed');
 const sourceIssue=await api('GET',`/issues/${Number(sourceMatch[1])}`);
 const sourceComments=await listComments(api,sourceIssue.number);
 return authorizeDeploymentReplay({
  deployment:{id:deployment.id,state:status.state,sha:deployment.sha},
  pr:{number:pr.number,merged:!!pr.merged_at,mergeCommitSha:pr.merge_commit_sha,body:pr.body,labels:labelNames(pr)},
  compare,featureIssue:{number:featureIssue.number,state:featureIssue.state,body:featureIssue.body,labels:labelNames(featureIssue)},
  sourceIssue:{number:sourceIssue.number,state:sourceIssue.state,body:sourceIssue.body,labels:labelNames(sourceIssue)},
  sourceComments:sourceComments.map(comment=>({user:comment.user?.login,body:comment.body})),trustedTriageBot
 });
}
export async function verifyLiveDeploymentReplay(api,replay){
 const deployment=await api('GET',`/deployments/${replay.deploymentId}`);
 const statuses=await api('GET',`/deployments/${replay.deploymentId}/statuses?per_page=1`);
 const pr=await api('GET',`/pulls/${replay.pullRequest}`);
 const compare=await api('GET',`/compare/${replay.mergeSha}...${replay.deploymentSha}`);
 if(deployment.sha!==replay.deploymentSha||deployment.environment!=='github-pages'||statuses?.[0]?.environment!=='github-pages'||statuses?.[0]?.state!=='success'||!pr.merged_at||pr.merge_commit_sha?.toLowerCase()!==replay.mergeSha||!['ahead','identical'].includes(compare?.status))throw Error('Feature deployment is no longer verified at the authorized revision');
 return true;
}
export async function admitDeploymentReplay(api,deploymentEvent,repo,trustedTriageBot,snapshotPath='planet-input/replay/authorization.json'){
 const replay=await resolveDeploymentReplay(api,deploymentEvent,repo,trustedTriageBot);
 if(replay.action==='already-published')return {admitted:false,replay};
 const issue=await api('GET',`/issues/${replay.sourceIssue}`);
 if(issue.state!=='open'||sourceBodySha256(issue.body)!==replay.sourceBodySha256)throw Error('Originating planet issue changed before deployment replay admission');
 mkdirSync(dirname(snapshotPath),{recursive:true});
 writeFileSync(snapshotPath,JSON.stringify({version:1,deployment:{id:deploymentEvent.deployment.id,sha:deploymentEvent.deployment.sha},source_issue_number:issue.number,replay,issue},null,2)+'\n');
 await applyLabel(api,`/issues/${issue.number}`,labelNames(issue),'planet:admission',{allowDeploymentReplay:true});
 return {admitted:true,replay,issue};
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
 const deploymentReplayRun=eventName==='deployment_status';
 const authorizationPath='planet-input/replay/authorization.json';
 const proposalPath=['handoff/proposal/proposal.json','planet-input/proposal/proposal.json'].find(existsSync);
 const handoffProposal=proposalPath?JSON.parse(readFileSync(proposalPath,'utf8')):null;
 const authorization=deploymentReplayRun&&existsSync(authorizationPath)?JSON.parse(readFileSync(authorizationPath,'utf8')):null;
 const deploymentReplay=authorization?.replay||handoffProposal?.deployment_replay||null;
 const sourceNo=deploymentReplay?.sourceIssue||(deploymentReplayRun&&process.env.REPLAY_SOURCE_ISSUE_NUMBER?parseReplayIssueNumber(process.env.REPLAY_SOURCE_ISSUE_NUMBER):null);
 if(eventName!=='issues'&&!replayNumber&&!deploymentReplayRun){console.log('Preview only; no GitHub label or publication write');}
 else{
  const event=eventName==='issues'?JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')):null;
  if(eventName==='issues'&&(event.action!=='labeled'||event.label?.name!=='planet:capability-approved'||!process.env.EXPECTED_BOT||event.sender?.login!==process.env.EXPECTED_BOT||event.issue?.pull_request))throw Error('Not a trusted capability-approved issue event');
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
   const result=await admitDeploymentReplay(api,JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')),process.env.GITHUB_REPOSITORY,process.env.EXPECTED_BOT);
   const output=`replay_admitted=${result.admitted?'true':'false'}\nsource_issue_number=${result.replay.sourceIssue}\n`;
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
   const approvedSignal=action==='labeled'&&event.label?.name==='planet:capability-approved'&&event.sender?.login===process.env.EXPECTED_BOT;
   await applyLabel(api,path,labels,target,{allowHeldRetry:approvedSignal});
   if(action==='replay'&&target==='planet:admission'&&process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'replay_admitted=true\n');
  }
  else if(command==='publish'){
   if(process.env.APP_BOT!==process.env.EXPECTED_BOT||!process.env.APP_BOT?.endsWith('[bot]'))throw Error('Wrong publication App');
   const proposal=read('handoff/proposal/proposal.json').value;
   if(proposal.issue_number!==no)throw Error('Proposal issue mismatch');
   const cand=read('handoff/spec/spec.json');
   if(proposal.deployment_replay){
    const readApi=apiFactory(process.env.READ_GH_TOKEN,process.env.GITHUB_REPOSITORY,no);
    await verifyLiveDeploymentReplay(readApi,proposal.deployment_replay);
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

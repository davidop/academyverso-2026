import {createHash} from 'node:crypto';

export const STAGE_LABELS=Object.freeze([
 'planet:admission','planet:design','planet:build','planet:review',
 'planet:held','planet:rejected','planet:ready'
]);

const HASH=/^[0-9a-f]{64}$/;
const SHA=/^[0-9a-f]{40,64}$/i;
const isValidIssueNumber=n=>Number.isSafeInteger(n)&&n>0;
const names=issue=>Array.isArray(issue?.labels)?issue.labels.map(label=>typeof label==='string'?label:label?.name).filter(name=>typeof name==='string'):[];
export const sourceBodySha256=body=>{
 if(typeof body!=='string')throw Error('Replay source body is unavailable');
 return createHash('sha256').update(body,'utf8').digest('hex');
};
export function deploymentReplayKey({featureIssue,mergeSha,deploymentSha,sourceIssue,sourceBodySha256}){
 if(!isValidIssueNumber(featureIssue)||!isValidIssueNumber(sourceIssue)||!SHA.test(mergeSha||'')||!SHA.test(deploymentSha||'')||!HASH.test(sourceBodySha256||''))throw Error('Invalid deployment replay identity');
 return `feature:${featureIssue}@${mergeSha.toLowerCase()}->deploy:${deploymentSha.toLowerCase()}->planet:${sourceIssue}:${sourceBodySha256}`;
}
export function sourceSnapshotComment(number,bodySha256){
 if(!isValidIssueNumber(number)||!HASH.test(bodySha256))throw Error('Invalid source snapshot');
 return `<!-- academyverso-planet-source-snapshot:v1 -->\nsource-issue: ${number}\nsource-body-sha256: ${bodySha256}`;
}
const hasLine=(body,key,value)=>new RegExp(`^${key}: ${value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'m').test(body);
function parseFeatureSource(featureIssue){
 const body=featureIssue?.body;
 const origin=typeof body==='string'?body.match(/^Originating planet request:\s*#([1-9]\d*)\s*$/im):null;
 const digest=typeof body==='string'?body.match(/^Source issue body SHA-256:\s*([0-9a-f]{64})\s*$/im):null;
 if(!origin||!digest)throw Error('Feature issue source marker is missing or malformed');
 return {sourceIssue:Number(origin[1]),sourceBodySha256:digest[1]};
}
function sourceCommentMatches(comments,user,featureIssue,digest){
 return Array.isArray(comments)&&comments.some(comment=>comment?.user===user&&typeof comment.body==='string'&&
  /^\[planet-feature-source:v1\]$/m.test(comment.body)&&
  hasLine(comment.body,'feature-request',`#${featureIssue}`)&&
  hasLine(comment.body,'source-body-sha256',digest));
}
function snapshotMatches(comments,trustedTriageBot,issue,digest){
return Array.isArray(comments)&&comments.some(comment=>(comment?.user==='github-actions[bot]'||comment?.user===trustedTriageBot)&&typeof comment.body==='string'&&
  (comment.body.includes('<!-- academyverso-planet-source-snapshot:v1 -->')||/^\[academyverso-planet-source-snapshot:v1\]$/m.test(comment.body)||(comment.user===trustedTriageBot&&/^\[planet-feature-source:v1\]$/m.test(comment.body)))&&
  hasLine(comment.body,'source-issue',String(issue))&&hasLine(comment.body,'source-body-sha256',digest));
}
function completedReplay(comments,user,key,body){
 const bodyHash=sourceBodySha256(body);
 const publication=Array.isArray(comments)&&comments.some(comment=>comment?.user===user&&typeof comment.body==='string'&&
  /^\[academyverso-factory:ready:v1\]$/m.test(comment.body)&&hasLine(comment.body,'factory-replay-key',key)&&
  hasLine(comment.body,'factory-body-sha256',bodyHash));
 const receipt=Array.isArray(comments)&&comments.some(comment=>comment?.user===user&&typeof comment.body==='string'&&
  comment.body.startsWith('<!-- academyverso-factory-replay-receipt:v1 -->')&&hasLine(comment.body,'replay-key',key)&&hasLine(comment.body,'state','complete'));
 return publication&&receipt;
}

export function replayAuthorization({deployment,pr,compare,featureIssue,sourceIssue,sourceComments,trustedTriageBot}){
 if(!deployment||deployment.state!=='success'||!isValidIssueNumber(deployment.id)||!SHA.test(deployment.sha||''))throw Error('Replay requires a successful deployment with an exact revision');
 if(!pr||!isValidIssueNumber(pr.number)||pr.merged!==true||!SHA.test(pr.mergeCommitSha||'')||!Array.isArray(pr.labels)||!pr.labels.includes('agent-proposed'))throw Error('Replay requires a merged feature PR');
 if(!['ahead','identical'].includes(compare?.status))throw Error('Feature merge commit is not an ancestor of the deployed revision');
 if(!featureIssue||!isValidIssueNumber(featureIssue.number)||!['open','closed'].includes(featureIssue.state)||!names(featureIssue).includes('feature-request')||!new RegExp(`(?:^|[^\\w])#${featureIssue.number}(?:\\b|$)`).test(pr.body||''))throw Error('Merged PR does not link one valid feature request');
 if(typeof trustedTriageBot!=='string'||!trustedTriageBot)throw Error('Trusted feature-request author is unavailable');
 const origin=parseFeatureSource(featureIssue);
 const sourceIssueNumber=sourceIssue?.number;
 const sourceLabels=names(sourceIssue);
 if(!isValidIssueNumber(sourceIssueNumber)||sourceIssue.state!=='open'||sourceIssue.pull_request||!sourceLabels.includes('cosmic-object'))throw Error('Originating planet issue is not open or does not match');
 // The first origin is recorded on the feature issue; each deduplicated origin
 // is independently bound by a trusted App-authored source comment.
 let digest=origin.sourceBodySha256;
 if(origin.sourceIssue!==sourceIssueNumber){
  const digests=[...new Set((sourceComments||[]).filter(comment=>comment?.user===trustedTriageBot&&
   typeof comment.body==='string'&&/^\[planet-feature-source:v1\]$/m.test(comment.body)&&
   hasLine(comment.body,'feature-request','#'+featureIssue.number)&&hasLine(comment.body,'source-issue',String(sourceIssueNumber)))
   .flatMap(comment=>[...comment.body.matchAll(/^source-body-sha256: ([0-9a-f]{64})$/gm)].map(m=>m[1])))];
  if(digests.length!==1)throw Error('Trusted deduplicated source link missing or ambiguous');
  digest=digests[0];
 }
 if(!snapshotMatches(sourceComments,trustedTriageBot,sourceIssueNumber,digest))throw Error('Trusted exact source snapshot is missing');
 if(!sourceCommentMatches(sourceComments,trustedTriageBot,featureIssue.number,digest))throw Error('Trusted source-to-feature link is missing or mismatched');
 const replayKey=deploymentReplayKey({featureIssue:featureIssue.number,mergeSha:pr.mergeCommitSha,deploymentSha:deployment.sha,sourceIssue:sourceIssueNumber,sourceBodySha256:digest});
 return {action:'replay',pullRequest:pr.number,featureIssue:featureIssue.number,sourceIssue:sourceIssueNumber,mergeSha:pr.mergeCommitSha.toLowerCase(),deploymentId:deployment.id,deploymentSha:deployment.sha.toLowerCase(),sourceBodySha256:digest,idempotencyKey:replayKey};
}
export function authorizeDeploymentReplay(input){
 const replay=replayAuthorization(input);
 const {sourceIssue,sourceComments,trustedTriageBot}=input;
 const sourceLabels=names(sourceIssue);
 if(sourceLabels.includes('planet:ready')||sourceLabels.includes('planet:rejected')){
  if(sourceLabels.includes('planet:ready')&&completedReplay(sourceComments,trustedTriageBot,replay.idempotencyKey,sourceIssue.body))return {...replay,action:'already-published'};
  throw Error('Originating planet issue is terminal without the exact published replay receipt');
 }
 const stages=sourceLabels.filter(label=>STAGE_LABELS.includes(label));
 if(stages.length!==1||stages[0]!=='planet:held')throw Error('Originating planet issue must be exactly held');
 if(sourceBodySha256(sourceIssue.body)!==replay.sourceBodySha256)throw Error('Originating planet issue body changed since the feature request');
 return replay;
}

export function validateDeploymentReplayTarget(issue,replay){
 const labels=names(issue),stages=labels.filter(name=>STAGE_LABELS.includes(name));
 if(!issue||issue.pull_request||issue.state!=='open'||!isValidIssueNumber(issue.number)||!labels.includes('cosmic-object')||stages.length!==1||stages[0]!=='planet:held')throw Error('Invalid deployment replay target');
 if(!replay||replay.action!=='replay'||replay.sourceIssue!==issue.number||sourceBodySha256(issue.body)!==replay.sourceBodySha256)throw Error('Deployment replay source body changed');
 const expected=deploymentReplayKey({featureIssue:replay.featureIssue,mergeSha:replay.mergeSha,deploymentSha:replay.deploymentSha,sourceIssue:issue.number,sourceBodySha256:replay.sourceBodySha256});
 if(replay.idempotencyKey!==expected)throw Error('Invalid deployment replay idempotency key');
 return issue;
}

export function parseReplayIssueNumber(value){
 if(typeof value!=='string'||!/^[1-9]\d*$/.test(value))throw Error('Invalid replay issue number');
 const number=Number(value);
 if(!Number.isSafeInteger(number))throw Error('Invalid replay issue number');
 return number;
}

export function validateReplayTarget(issue){
 const labels=Array.isArray(issue?.labels)?issue.labels.map(label=>typeof label==='string'?label:label?.name).filter(name=>typeof name==='string'):[];
 if(!issue||issue.pull_request||issue.state!=='open'||!Number.isSafeInteger(issue.number)||issue.number<1||typeof issue.body!=='string'||!labels.includes('cosmic-object')||labels.some(name=>name.startsWith('planet:'))){
  throw Error('Invalid replay target');
 }
 return issue;
}

export function canMarkReplayHeld(issue){
 const labels=Array.isArray(issue?.labels)?issue.labels.map(label=>typeof label==='string'?label:label?.name).filter(name=>typeof name==='string'):[];
 return issue?.state==='open'&&labels.includes('cosmic-object')&&labels.some(name=>['planet:admission','planet:design','planet:build','planet:review','planet:held'].includes(name));
}

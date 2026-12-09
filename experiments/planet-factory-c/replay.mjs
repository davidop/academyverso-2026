import {createHash} from 'node:crypto';
import {FEATURES} from '../../web/worlds/spec.mjs';

export const STAGE_LABELS=Object.freeze([
 'planet:admission','planet:design','planet:build','planet:review',
 'planet:held','planet:rejected','planet:ready'
]);

const HASH=/^[0-9a-f]{64}$/;
const SHA=/^[0-9a-f]{40,64}$/i;
const SCOPE_APPROVAL_MARKER='<!-- academyverso-planet-scope-approval:v1 -->';
const SCOPE_APPROVER='svg153';
const SCOPE_PROFILES=Object.freeze([
 {kind:'static_visual_lore',capabilities:['information_streams','static_ecosystems','escaped_agent_trace'],outOfScope:['external_data','learning','dynamic_ecosystem_generation','instruction_execution','autonomy']},
 {kind:'planetary_honeycomb',capabilities:['honeycomb','moon'],outOfScope:['arbitrary_geometry','dynamic_geometry','executable_code','external_assets','placement_controls','shader_execution','user_supplied_geometry']}
]);
// Generic profile for any WorldSpec feature kind merged later: approvals no longer need a code change per capability.
// The narrative keys keep their dedicated profile and exclusions; capabilities must be unique and in sorted order.
export const CATALOG_SCOPE_KIND='catalog_features';
export const CATALOG_SCOPE_OUT_OF_SCOPE=Object.freeze(['arbitrary_geometry','dynamic_geometry','executable_code','external_assets','placement_controls','shader_execution','user_supplied_geometry']);
const NARRATIVE_FEATURES=Object.freeze(['information_streams','static_ecosystems','escaped_agent_trace']);
export function isCatalogScopeCapabilities(capabilities){
 return Array.isArray(capabilities)&&capabilities.length>0&&capabilities.length<=12&&
  capabilities.every((kind,index)=>typeof kind==='string'&&FEATURES.includes(kind)&&!NARRATIVE_FEATURES.includes(kind)&&(index===0||capabilities[index-1]<kind))&&
  !SCOPE_PROFILES.some(profile=>profile.capabilities.join(',')===capabilities.join(','));
}
const scopeProfile=capabilities=>SCOPE_PROFILES.find(candidate=>candidate.capabilities.join(',')===capabilities.join(','))||
 (isCatalogScopeCapabilities(capabilities)?{kind:CATALOG_SCOPE_KIND,capabilities,outOfScope:CATALOG_SCOPE_OUT_OF_SCOPE}:null);
const isValidIssueNumber=n=>Number.isSafeInteger(n)&&n>0;
const names=issue=>Array.isArray(issue?.labels)?issue.labels.map(label=>typeof label==='string'?label:label?.name).filter(name=>typeof name==='string'):[];
export const sourceBodySha256=body=>{
 if(typeof body!=='string')throw Error('Replay source body is unavailable');
 return createHash('sha256').update(body,'utf8').digest('hex');
};
export function deploymentReplayKey({featureIssue,mergeSha,deploymentSha,sourceIssue,sourceBodySha256,scopeApprovalSha256}){
 if(!isValidIssueNumber(featureIssue)||!isValidIssueNumber(sourceIssue)||!SHA.test(mergeSha||'')||!SHA.test(deploymentSha||'')||!HASH.test(sourceBodySha256||'')||(scopeApprovalSha256!==undefined&&!HASH.test(scopeApprovalSha256)))throw Error('Invalid deployment replay identity');
 return `feature:${featureIssue}@${mergeSha.toLowerCase()}->deploy:${deploymentSha.toLowerCase()}->planet:${sourceIssue}:${sourceBodySha256}${scopeApprovalSha256?`->scope:${scopeApprovalSha256}`:''}`;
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
function exactLine(body,key){
 const matches=[...body.matchAll(new RegExp(`^${key}: (.+)$`,'gm'))];
 if(matches.length!==1)throw Error('Scope approval is missing or ambiguous');
 return matches[0][1];
}
function approvedScope(comments,featureIssue,sourceIssue,digest){
 const found=(comments||[]).filter(comment=>typeof comment?.body==='string'&&comment.body.includes(SCOPE_APPROVAL_MARKER));
 if(!found.length)return null;
 if(found.length!==1)throw Error('Scope approval is ambiguous');
 const comment=found[0],body=comment.body;
 if(comment.user!==SCOPE_APPROVER||comment.authorAssociation!=='COLLABORATOR')throw Error('Scope approval is not from the trusted maintainer');
 if(!body.startsWith(SCOPE_APPROVAL_MARKER+'\n'))throw Error('Scope approval marker is malformed');
 const lines=body.split('\n');
 if(lines.length!==7||lines[0]!==SCOPE_APPROVAL_MARKER||!lines[1].startsWith('feature-issue: ')||!lines[2].startsWith('source-issue: ')||!lines[3].startsWith('source-body-sha256: ')||!lines[4].startsWith('approved-capabilities: ')||!lines[5].startsWith('out-of-scope: ')||!lines[6].startsWith('projection-body-base64: '))throw Error('Scope approval format is not canonical');
 if(exactLine(body,'feature-issue')!==`#${featureIssue}`||exactLine(body,'source-issue')!==`#${sourceIssue}`||exactLine(body,'source-body-sha256')!==digest)throw Error('Scope approval is bound to another source or feature');
 const capabilities=exactLine(body,'approved-capabilities').split(',');
 const profile=scopeProfile(capabilities);
 if(!profile)throw Error('Scope approval has unsupported capabilities');
 if(exactLine(body,'out-of-scope')!==profile.outOfScope.join(','))throw Error('Scope approval does not exclude unsupported behavior');
 const encoded=exactLine(body,'projection-body-base64');
 if(!/^[A-Za-z0-9_-]+$/.test(encoded))throw Error('Scope approval projection is malformed');
 const projectionBody=Buffer.from(encoded,'base64url').toString('utf8');
 if(Buffer.from(projectionBody,'utf8').toString('base64url')!==encoded||!projectionBody||projectionBody.length>4096)throw Error('Scope approval projection is invalid');
 return {...(profile.kind==='static_visual_lore'?{}:{kind:profile.kind}),projectionBody,capabilities,outOfScope:[...profile.outOfScope],fingerprint:sourceBodySha256(body),approvalCommentBody:body};
}
export function hasFeatureSourceMarker(body){
 return typeof body==='string'&&(/^\[planet-feature-source:v1\]$/m.test(body)||/^\\\[planet-feature-source:v1\\\]$/m.test(body));
}
function sourceCommentMatches(comments,user,featureIssue,digest){
 return Array.isArray(comments)&&comments.some(comment=>comment?.user===user&&typeof comment.body==='string'&&
  hasFeatureSourceMarker(comment.body)&&
  hasLine(comment.body,'feature-request',`#${featureIssue}`)&&
  hasLine(comment.body,'source-body-sha256',digest));
}
function snapshotMatches(comments,trustedTriageBot,issue,digest){
return Array.isArray(comments)&&comments.some(comment=>(comment?.user==='github-actions[bot]'||comment?.user===trustedTriageBot)&&typeof comment.body==='string'&&
  (comment.body.includes('<!-- academyverso-planet-source-snapshot:v1 -->')||/^\[academyverso-planet-source-snapshot:v1\]$/m.test(comment.body)||(comment.user===trustedTriageBot&&hasFeatureSourceMarker(comment.body)))&&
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

export function replayAuthorization({deployment,pr,compare,featureIssue,sourceIssue,sourceComments,scopeApprovalComments,trustedTriageBot}){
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
   typeof comment.body==='string'&&hasFeatureSourceMarker(comment.body)&&
   hasLine(comment.body,'feature-request','#'+featureIssue.number)&&hasLine(comment.body,'source-issue',String(sourceIssueNumber)))
   .flatMap(comment=>[...comment.body.matchAll(/^source-body-sha256: ([0-9a-f]{64})$/gm)].map(m=>m[1])))];
  if(digests.length!==1)throw Error('Trusted deduplicated source link missing or ambiguous');
  digest=digests[0];
 }
 if(!snapshotMatches(sourceComments,trustedTriageBot,sourceIssueNumber,digest))throw Error('Trusted exact source snapshot is missing');
 if(!sourceCommentMatches(sourceComments,trustedTriageBot,featureIssue.number,digest))throw Error('Trusted source-to-feature link is missing or mismatched');
 const scope=approvedScope(scopeApprovalComments,featureIssue.number,sourceIssueNumber,digest);
 if(names(featureIssue).includes('feature:approved-for-implementation')&&!scope)throw Error('Approved feature replay requires a structured scope approval');
 const replayKey=deploymentReplayKey({featureIssue:featureIssue.number,mergeSha:pr.mergeCommitSha,deploymentSha:deployment.sha,sourceIssue:sourceIssueNumber,sourceBodySha256:digest,scopeApprovalSha256:scope?.fingerprint});
 return {action:'replay',pullRequest:pr.number,featureIssue:featureIssue.number,sourceIssue:sourceIssueNumber,mergeSha:pr.mergeCommitSha.toLowerCase(),deploymentId:deployment.id,deploymentSha:deployment.sha.toLowerCase(),sourceBodySha256:digest,...(scope?{approvedScope:scope}:{}),idempotencyKey:replayKey};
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
 if(replay.approvedScope){
  const parsed=approvedScope([{user:SCOPE_APPROVER,authorAssociation:'COLLABORATOR',body:replay.approvedScope.approvalCommentBody}],replay.featureIssue,issue.number,replay.sourceBodySha256);
  if(JSON.stringify(parsed)!==JSON.stringify(replay.approvedScope))throw Error('Deployment replay scope approval changed');
 }
 const expected=deploymentReplayKey({featureIssue:replay.featureIssue,mergeSha:replay.mergeSha,deploymentSha:replay.deploymentSha,sourceIssue:issue.number,sourceBodySha256:replay.sourceBodySha256,scopeApprovalSha256:replay.approvedScope?.fingerprint});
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

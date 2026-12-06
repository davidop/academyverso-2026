import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceBodySha256, deploymentReplayKey } from './replay.mjs';
import { publishReplayWithReceipt, loadReplayPublicationReceipt } from './publication-receipt.mjs';
import { selectedDeploymentReplay } from './deployment-dispatch.mjs';
import { admitDeploymentReplay } from './stages.mjs';
import { fallbackWorldSpec } from '../../web/worlds/spec.mjs';

const original = 'Original held body';
const finalBody = 'Curated body with publication marker';
const originalHash = sourceBodySha256(original);
const finalHash = sourceBodySha256(finalBody);
const specHash = sourceBodySha256('approved exact spec');
const replay = {
  action: 'replay', featureIssue: 44, mergeSha: 'a'.repeat(40), deploymentSha: 'b'.repeat(40),
  sourceIssue: 18, sourceBodySha256: originalHash
};
replay.idempotencyKey = deploymentReplayKey({ featureIssue: replay.featureIssue, mergeSha: replay.mergeSha,
  deploymentSha: replay.deploymentSha, sourceIssue: replay.sourceIssue, sourceBodySha256: originalHash });
const plan = { replay, originalBody: original, expectedBody: finalBody, expectedBodySha256: finalHash,
  expectedComment: `Published\n[academyverso-factory:ready:v1]\nfactory-replay-key: ${replay.idempotencyKey}\nfactory-body-sha256: ${finalHash}\nfactory-spec-sha256: ${specHash}`,
  specSha256: specHash };

function fixture({ body = original, labels = ['cosmic-object', 'planet:review'], failAfter = null } = {}) {
  const state = { issue: { number: 18, state: 'open', body, labels }, comments: [], calls: [], injected: false };
  const api = async (method, path, payload) => {
    state.calls.push({ method, path, payload });
    let result;
    if (method === 'GET' && path === '/issues/18') result = structuredClone(state.issue);
    else if (method === 'GET' && path.startsWith('/issues/18/comments?')) result = structuredClone(state.comments);
    else if (method === 'POST' && path === '/issues/18/comments') {
      result = { id: state.comments.length + 1, user: { login: 'factory-app[bot]' }, body: payload.body };
      state.comments.push(result);
    } else if (method === 'PATCH' && path === '/issues/18') {
      state.issue = { ...state.issue, ...payload };
      result = structuredClone(state.issue);
    } else if (method === 'POST' && path === '/issues/18/labels') {
      state.issue.labels = [...new Set([...state.issue.labels, ...payload.labels])];
      result = structuredClone(state.issue.labels);
    } else if (method === 'DELETE' && path.startsWith('/issues/18/labels/')) {
      const label = decodeURIComponent(path.split('/').at(-1));
      state.issue.labels = state.issue.labels.filter(item => item !== label);
      result = null;
    } else if (method === 'PATCH' && /^\/issues\/comments\/\d+$/.test(path)) {
      const comment = state.comments.find(item => item.id === Number(path.split('/').at(-1)));
      comment.body = payload.body;
      result = structuredClone(comment);
    } else throw new Error(`Unexpected ${method} ${path}`);
    if (!state.injected && failAfter === `${method} ${path}`) {
      state.injected = true;
      throw new Error('simulated lost response after external write');
    }
    return result;
  };
  return { state, api };
}

test('prepared receipt resumes exactly once after crashes following each external publication write', async () => {
  const failures = [
    'POST /issues/18/comments', 'PATCH /issues/18', 'POST /issues/18/labels', 'DELETE /issues/18/labels/planet%3Areview', 'PATCH /issues/comments/1',
  ];
  for (const failAfter of failures) {
    const { state, api } = fixture({ failAfter });
    await assert.rejects(publishReplayWithReceipt(api, plan, 'factory-app[bot]'), /simulated lost response/);
    await publishReplayWithReceipt(api, plan, 'factory-app[bot]');
    const receipts = state.comments.filter(comment => comment.body.includes('academyverso-factory-replay-receipt:v1'));
    const worldComments = state.comments.filter(comment => comment.body === plan.expectedComment);
    assert.equal(receipts.length, 1, `one receipt after ${failAfter}`);
    assert.equal(worldComments.length, 1, `one publication comment after ${failAfter}`);
    assert.match(receipts[0].body, /^state: complete$/m);
    assert.equal(sourceBodySha256(state.issue.body), finalHash);
    assert.ok(state.issue.labels.includes('planet:ready'));
    assert.deepEqual(state.issue.labels.filter(label => label.startsWith('planet:')), ['planet:ready']);
  }
});

test('duplicate completed replay is a read-only success, but tampered bodies fail closed', async () => {
  const first = fixture();
  await publishReplayWithReceipt(first.api, plan, 'factory-app[bot]');
  const calls = first.state.calls.length;
  await publishReplayWithReceipt(first.api, plan, 'factory-app[bot]');
  assert.equal(first.state.calls.length, calls + 2, 'completed receipt is verified with reads only');

  const tampered = fixture({ body: 'user edited the source' });
  await assert.rejects(publishReplayWithReceipt(tampered.api, plan, 'factory-app[bot]'), /body hash/);
  assert.equal(tampered.state.comments.length, 0);
});

test('terminal rejected issues cannot be resumed or relabeled ready', async () => {
  const rejected = fixture({ labels: ['cosmic-object', 'planet:rejected'] });
  await assert.rejects(publishReplayWithReceipt(rejected.api, plan, 'factory-app[bot]'), /terminal/);
  assert.equal(rejected.state.comments.length, 0);
  const alreadyReady = fixture({ labels: ['cosmic-object', 'planet:ready'] });
  await assert.rejects(publishReplayWithReceipt(alreadyReady.api, plan, 'factory-app[bot]'), /invalid or terminal stage/);
  assert.equal(alreadyReady.state.comments.length, 0);
});

test('scope approval fingerprint is persisted in the publication receipt and validated when recovered',async()=>{
 const fingerprint=sourceBodySha256('exact maintainer scope approval'),approvedScope={fingerprint,projectionBody:'approved static projection',capabilities:['information_streams','static_ecosystems','escaped_agent_trace']};
 const scopedReplay={...replay,approvedScope};
 scopedReplay.idempotencyKey=deploymentReplayKey({featureIssue:scopedReplay.featureIssue,mergeSha:scopedReplay.mergeSha,deploymentSha:scopedReplay.deploymentSha,sourceIssue:scopedReplay.sourceIssue,sourceBodySha256:scopedReplay.sourceBodySha256,scopeApprovalSha256:fingerprint});
 const expectedComment=plan.expectedComment.replace(replay.idempotencyKey,scopedReplay.idempotencyKey)+'\nfactory-scope-approval-sha256: '+fingerprint;
 const scopedPlan={...plan,replay:scopedReplay,expectedComment};
 const {state,api}=fixture();
 await publishReplayWithReceipt(api,scopedPlan,'factory-app[bot]');
 const receipt=state.comments.find(c=>c.body.startsWith('<!-- academyverso-factory-replay-receipt:v1 -->'));
 const payload=JSON.parse(Buffer.from(receipt.body.match(/^payload-base64: (.+)$/m)[1],'base64url').toString('utf8'));
 assert.equal(payload.scopeApprovalSha256,fingerprint);
 const recovered=await loadReplayPublicationReceipt(api,scopedReplay,specHash,'factory-app[bot]');
 assert.equal(recovered.expectedComment,expectedComment);
});

test('a prepared receipt refuses a source body changed to neither exact original nor expected final', async () => {
  const { state, api } = fixture({ failAfter: 'POST /issues/18/comments' });
  await assert.rejects(publishReplayWithReceipt(api, plan, 'factory-app[bot]'), /simulated lost response/);
  state.issue.body = 'tampered after prepared receipt';
  await assert.rejects(publishReplayWithReceipt(api, plan, 'factory-app[bot]'), /neither original nor prepared final/);
  assert.ok(state.comments.every(comment => !comment.body.includes('factory:ready:v1')));
});

 test('persisted hash-only plan resumes after PATCH without new candidate or duplicate comment', async () => {
  const {state, api} = fixture({failAfter: 'PATCH /issues/18'});
  await assert.rejects(publishReplayWithReceipt(api, plan, 'factory-app[bot]'), /simulated lost response/);
  const recovered = await loadReplayPublicationReceipt(api, replay, specHash, 'factory-app[bot]');
  assert.equal(recovered.originalBody, undefined);
  assert.equal(recovered.originalBodySha256, originalHash);
  await assert.rejects(publishReplayWithReceipt(api, {...recovered, originalBodySha256: '0'.repeat(64)}, 'factory-app[bot]'), /hash mismatch/);
  await publishReplayWithReceipt(api, recovered, 'factory-app[bot]');
  assert.deepEqual(state.issue.labels, ['cosmic-object','planet:ready']);
  assert.equal(state.comments.filter(c=>c.body===plan.expectedComment).length, 1);
});

test('a new deployment replay run recovers the exact gated receipt after body PATCH or ready label, without regeneration',async()=>{
 const candidate=JSON.stringify(fallbackWorldSpec({issue_number:18,type:'planeta',description:'Planeta con tres lunas',name:'Nexus'}));
 const candidateSha=sourceBodySha256(candidate);
 const exactPlan={...plan,specSha256:candidateSha,expectedComment:plan.expectedComment.replace(specHash,candidateSha)+
  '\nfactory-issue: 18\nfactory-spec-base64: '+Buffer.from(candidate).toString('base64url')+'\nfactory-replay-source-body-sha256: '+originalHash};
 const event={deployment:{id:501,sha:replay.deploymentSha,environment:'github-pages'},deployment_status:{state:'success',environment:'github-pages'}};
 const selection={sourceIssue:18,featureIssue:44,pullRequest:7};
 const bot='factory-app[bot]';
 for(const failAfter of ['PATCH /issues/18','POST /issues/18/labels']){
  const {state,api:publicationApi}=fixture({failAfter});
  state.comments.push({id:1,user:{login:bot},body:'[planet-feature-source:v1]\nfeature-request: #44\nsource-issue: 18\nsource-body-sha256: '+originalHash});
  const api=async(method,path,payload,allow404)=>{
   if(path==='/issues/44/comments?per_page=100&page=1')return [];
   if(path==='/deployments/501')return {sha:replay.deploymentSha,environment:'github-pages'};
   if(path==='/deployments/501/statuses?per_page=1')return [{state:'success',environment:'github-pages'}];
   if(path==='/pulls/7')return {state:'closed',merged_at:'2026-12-01',base:{ref:'main'},merge_commit_sha:replay.mergeSha,body:'Fixes #44',labels:['agent-proposed']};
   if(path.startsWith('/compare/'))return {status:'ahead'};
   if(path==='/issues/44')return {number:44,state:'closed',labels:['feature-request'],body:'Originating planet request: #18\nSource issue body SHA-256: '+originalHash};
   return publicationApi(method,path,payload,allow404);
  };
  await assert.rejects(publishReplayWithReceipt(api,exactPlan,bot),/simulated lost response/);
  const callsBefore=state.calls.length;
  const admitted=await admitDeploymentReplay(api,event,'davidop/academyverso-2026',bot,undefined,selection);
  assert.equal(admitted.admitted,false);
  assert.equal(admitted.resume,true);
  assert.equal(state.calls.slice(callsBefore).some(c=>c.method!=='GET'),false);
  const recovered=await selectedDeploymentReplay(api,event,selection,bot);
  assert.equal(recovered.kind,'resume');
  assert.equal(recovered.plan.specSha256,candidateSha);
  assert.equal(recovered.plan.expectedBody,finalBody);
  await publishReplayWithReceipt(api,recovered.plan,bot);
  assert.deepEqual(state.issue.labels,['cosmic-object','planet:ready']);
  assert.equal(state.comments.filter(c=>c.body===exactPlan.expectedComment).length,1);
  assert.equal((await selectedDeploymentReplay(api,event,selection,bot)).kind,'already-published');
 }
});

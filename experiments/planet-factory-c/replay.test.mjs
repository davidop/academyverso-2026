import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceBodySha256, sourceSnapshotComment, authorizeDeploymentReplay } from './replay.mjs';
import { snapshotSourceIssue, admitDeploymentReplay, verifyLiveDeploymentReplay } from './stages.mjs';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const body = '### Tipo de objeto\nplaneta\n\n### Alias del explorador\nQA\n\n### Nombre del objeto\nNexus\n\n### Descripción creativa\nPlaneta azul con tres lunas';
const bodySha = sourceBodySha256(body);
const mergeSha = 'a'.repeat(40);
const deploymentSha = 'b'.repeat(40);
const featureBody = `Originating planet request: #18\nSource issue body SHA-256: ${bodySha}\n`;
const marker = sourceSnapshotComment(18, bodySha);
const deployment = { id: 501, state: 'success', sha: deploymentSha };
const pr = { number: 7, merged: true, mergeCommitSha: mergeSha, body: 'Implements feature request #44', labels: ['agent-proposed'] };
const featureIssue = { number: 44, state: 'open', body: featureBody, labels: ['feature-request'] };
const sourceIssue = { number: 18, state: 'open', body, labels: ['cosmic-object', 'planet:held'] };
const input = () => ({ deployment, pr, compare: { status: 'ahead' }, featureIssue, sourceIssue,
  sourceComments: [
    { user: 'github-actions[bot]', body: marker, createdAt: '2026-12-01T10:00:00Z' },
    { user: 'triage-bot[bot]', body: `[planet-feature-source:v1]\nfeature-request: #44\nsource-body-sha256: ${bodySha}`, createdAt: '2026-12-01T10:01:00Z' }
  ], trustedTriageBot: 'triage-bot[bot]' });

test('source snapshots hash the exact body and emit a machine-readable versioned marker', () => {
  assert.match(bodySha, /^[0-9a-f]{64}$/);
  assert.match(marker, new RegExp(`academyverso-planet-source-snapshot:v1 -->\\nsource-issue: 18\\nsource-body-sha256: ${bodySha}`));
  assert.notEqual(sourceBodySha256(body + '\n'), bodySha);
});

test('trusted source snapshot is persisted once only when the event body still exactly matches the open held issue', async () => {
  const eventIssue = { number: 18, state: 'open', body, labels: [{ name: 'cosmic-object' }] };
  const calls = [];
  const api = async (method, path, payload) => {
    calls.push({ method, path, payload });
    if (method === 'GET' && path === '/issues/18') return eventIssue;
    if (method === 'GET' && path === '/issues/18/comments?per_page=100&page=1') return [];
    if (method === 'POST' && path === '/issues/18/comments') return { id: 8 };
    throw new Error(`Unexpected request ${method} ${path}`);
  };
  assert.equal(await snapshotSourceIssue({ action: 'opened', issue: eventIssue }, api), bodySha);
  assert.equal(calls.at(-1).payload.body, marker);
  calls.length = 0;
  const secondApi = async (method, path) => {
    calls.push({ method, path });
    if (method === 'GET' && path === '/issues/18') return eventIssue;
    if (method === 'GET' && path === '/issues/18/comments?per_page=100&page=1') return [{ user: { login: 'github-actions[bot]' }, body: marker }];
    throw new Error(`Unexpected request ${method} ${path}`);
  };
  await snapshotSourceIssue({ action: 'opened', issue: eventIssue }, secondApi);
  assert.equal(calls.some(call => call.method === 'POST'), false);
  const writes = [];
  await assert.rejects(snapshotSourceIssue({ action: 'opened', issue: eventIssue }, async (method, path) => {
    if (method === 'GET' && path === '/issues/18') return { ...eventIssue, body: body + '\nEdited' };
    writes.push({ method, path });
  }), /body changed/);
  assert.deepEqual(writes, []);
});
test('only the configured intake App approval event may record a snapshot after the issue opened',async()=>{
 const eventIssue={number:18,state:'open',body,labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}]};
 const calls=[];
 const api=async(method,path,payload)=>{calls.push({method,path,payload});if(method==='GET'&&path==='/issues/18')return eventIssue;if(method==='GET'&&path==='/issues/18/comments?per_page=100&page=1')return [];return {};};
 const approved={action:'labeled',label:{name:'planet:capability-approved'},sender:{login:'triage-bot[bot]'},issue:eventIssue};
 assert.equal(await snapshotSourceIssue(approved,api,'triage-bot[bot]'),bodySha);
 assert.equal(calls.at(-1).payload.body,marker);
 await assert.rejects(snapshotSourceIssue({...approved,sender:{login:'someone-else'}},api,'triage-bot[bot]'),/Invalid source snapshot event/);
});

test('authorized deployment replay snapshots only the exact held source and routes it into admission', async t => {
  const root = mkdtempSync(join(tmpdir(), 'planet-feature-deployment-replay-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const featureIssueSnapshot = { number: 44, state: 'open', body: featureBody, labels: [{ name: 'feature-request' }] };
  const sourceIssueSnapshot = { number: 18, state: 'open', body, labels: [{ name: 'cosmic-object' }, { name: 'planet:held' }] };
  const sourceComments = [
    { user: { login: 'github-actions[bot]' }, body: marker },
    { user: { login: 'triage-bot[bot]' }, body: `[planet-feature-source:v1]\nfeature-request: #44\nsource-body-sha256: ${bodySha}` }
  ];
  const projectionBody='### Tipo de objeto\n\nplaneta\n\n### Alias del explorador\n\nQA\n\n### Nombre del objeto\n\nNexus\n\n### Descripción creativa\n\nCorrientes luminosas de información y pequeños ecosistemas orbitales estáticos.';
  const approvalBody=`<!-- academyverso-planet-scope-approval:v1 -->\nfeature-issue: #44\nsource-issue: #18\nsource-body-sha256: ${bodySha}\napproved-capabilities: information_streams,static_ecosystems,escaped_agent_trace\nout-of-scope: external_data,learning,dynamic_ecosystem_generation,instruction_execution,autonomy\nprojection-body-base64: ${Buffer.from(projectionBody).toString('base64url')}`;
  let featureComments=[{user:{login:'svg153'},author_association:'COLLABORATOR',body:approvalBody}];
  const deploymentEvent = { deployment: { id: 501, sha: deploymentSha, environment: 'github-pages' }, deployment_status: { state: 'success', environment: 'github-pages' } };
  const calls = [];
  const api = async (method, path, payload, allow404) => {
    calls.push({ method, path, payload });
    if (method === 'GET' && path === '/deployments/501') return { sha: deploymentSha, environment: 'github-pages' };
    if (method === 'GET' && path === '/deployments/501/statuses?per_page=1') return [{ state: 'success', environment: 'github-pages' }];
    if (method === 'GET' && path.startsWith('/search/issues?')) return { total_count: 1, items: [{ number: 7 }] };
    if (method === 'GET' && path === '/pulls/7') return { number: 7, merged_at: '2026-12-01T10:00:00Z', state: 'closed', base:{ref:'main'}, merge_commit_sha: mergeSha, body: 'Implements feature request #44', labels: [{ name: 'agent-proposed' }] };
    if (method === 'GET' && (path === `/compare/${mergeSha}...${deploymentSha}`||path===`/compare/${deploymentSha}...main`)) return { status: 'ahead' };
    if (method === 'GET' && path === '/issues/44') return featureIssueSnapshot;
    if (method === 'GET' && path === '/issues/44/comments?per_page=100&page=1') return featureComments;
    if (method === 'GET' && path === '/issues/18') return sourceIssueSnapshot;
    if (method === 'GET' && path === '/issues/18/comments?per_page=100&page=1') return sourceComments;
    if (method === 'GET' && path === '/labels/planet%3Aadmission') return { name: 'planet:admission' };
    if (method === 'POST' && path === '/issues/18/labels') return {};
    if (method === 'DELETE' && path === '/issues/18/labels/planet%3Aheld') return null;
    if (allow404) return null;
    throw new Error(`Unexpected request ${method} ${path}`);
  };
  const authPath = join(root, 'authorization.json');
  const result = await admitDeploymentReplay(api, deploymentEvent, 'davidop/academyverso-2026', 'triage-bot[bot]', authPath,{sourceIssue:18,featureIssue:44,pullRequest:7});
  assert.equal(result.admitted, true);
  assert.equal(result.replay.sourceBodySha256, bodySha);
  assert.equal(result.replay.approvedScope.fingerprint,sourceBodySha256(approvalBody));
  assert.equal(JSON.parse(readFileSync(authPath, 'utf8')).replay.idempotencyKey, result.replay.idempotencyKey);
  assert.equal(calls.some(call => call.method === 'POST' && call.path === '/issues/18/labels'), true);
  assert.equal(existsSync(authPath), true);
  assert.equal(await verifyLiveDeploymentReplay(api,result.replay,'triage-bot[bot]'),true);
  featureComments=[];
  await assert.rejects(verifyLiveDeploymentReplay(api,result.replay,'triage-bot[bot]'),/scope approval changed|scope approval is missing/i);
});

test('deployment replay requires a successful deployment of an ancestor merged feature revision and exact held source snapshot', () => {
  const result = authorizeDeploymentReplay(input());
  assert.equal(result.action, 'replay');
  assert.equal(result.featureIssue, 44);
  assert.equal(result.sourceIssue, 18);
  assert.equal(result.mergeSha, mergeSha);
  assert.equal(result.deploymentSha, deploymentSha);
  assert.equal(result.sourceBodySha256, bodySha);
  assert.match(result.idempotencyKey, /feature:44@/);
});
test('trusted feature-intake App may provide both source-link and original-body snapshot markers',()=>{
 const appComment=`[planet-feature-source:v1]\nfeature-request: #44\nsource-body-sha256: ${bodySha}\n\n${marker}`;
 const result=authorizeDeploymentReplay({...input(),sourceComments:[{user:'triage-bot[bot]',body:appComment}]});
 assert.equal(result.action,'replay');
 assert.equal(result.sourceBodySha256,bodySha);
});
test('trusted feature-source markers escaped by Markdown remain bound to the exact source digest',()=>{
 const escapedComment=`\\[planet-feature-source:v1\\]\nfeature-request: #44\nsource-issue: 18\nsource-body-sha256: ${bodySha}`;
 const result=authorizeDeploymentReplay({...input(),sourceComments:[{user:'triage-bot[bot]',body:escapedComment}]});
 assert.equal(result.action,'replay');
 assert.equal(result.sourceBodySha256,bodySha);
 assert.throws(()=>authorizeDeploymentReplay({...input(),sourceComments:[{user:'untrusted[bot]',body:escapedComment}]}),/snapshot|link/i);
 assert.throws(()=>authorizeDeploymentReplay({...input(),sourceComments:[{user:'triage-bot[bot]',body:escapedComment.replace(bodySha,'0'.repeat(64))}]}),/snapshot|link/i);
});

test('replay rejects unrelated, failed, unmerged, or non-ancestor deployment candidates', () => {
  for (const change of [
    { deployment: { ...deployment, state: 'failure' } },
    { deployment: { ...deployment, sha: '' } },
    { pr: { ...pr, merged: false } },
    { compare: { status: 'diverged' } },
    { pr: { ...pr, labels: [] } },
    { featureIssue: { ...featureIssue, labels: [] } }
  ]) assert.throws(() => authorizeDeploymentReplay({ ...input(), ...change }), /Replay|deployment|feature|merged|ancestor|label/i);
});

test('replay rejects edited source bodies, untrusted or mismatched links, and non-held stages', () => {
  const invalid = [
    { sourceIssue: { ...sourceIssue, body: body + '\nEdited' } },
    { sourceIssue: { ...sourceIssue, labels: ['cosmic-object', 'planet:ready'] } },
    { sourceComments: [{ ...input().sourceComments[0], user: 'untrusted[bot]' }, input().sourceComments[1]] },
    { sourceComments: [input().sourceComments[0], { ...input().sourceComments[1], body: '[planet-feature-source:v1]\nfeature-request: #99\nsource-body-sha256: ' + bodySha }] },
    { featureIssue: { ...featureIssue, body: featureBody.replace('#18', '#19') } }
  ];
  for (const change of invalid) assert.throws(() => authorizeDeploymentReplay({ ...input(), ...change }), /Replay|Originating|source|snapshot|held|link/i);
});

test('duplicate deployment deliveries keep one key and are recognized only after successful publication', () => {
  const first = authorizeDeploymentReplay(input());
  const readyComment = { user: 'triage-bot[bot]', body: `[academyverso-factory:ready:v1]\nfactory-replay-key: ${first.idempotencyKey}\nfactory-body-sha256: ${sourceBodySha256('published body')}`, createdAt: '2026-12-01T12:00:00Z' };
  const duplicate = authorizeDeploymentReplay({ ...input(), deployment: { ...deployment, id: 999 },
    sourceIssue: { ...sourceIssue, labels: ['cosmic-object', 'planet:ready'], body: 'published body' },
    sourceComments: [...input().sourceComments, readyComment, { user: 'triage-bot[bot]', body: `<!-- academyverso-factory-replay-receipt:v1 -->\nreplay-key: ${first.idempotencyKey}\nstate: complete\npayload-base64: e30`, createdAt: '2026-12-01T12:01:00Z' }]
  });
  assert.equal(first.idempotencyKey, duplicate.idempotencyKey);
  assert.equal(duplicate.action, 'already-published');
  assert.throws(() => authorizeDeploymentReplay({ ...input(), sourceIssue: { ...sourceIssue, labels: ['cosmic-object', 'planet:ready'], body: 'published body' }, sourceComments: [...input().sourceComments, readyComment] }), /Replay|source|snapshot|receipt/i);
  assert.throws(() => authorizeDeploymentReplay({ ...input(), sourceIssue: { ...sourceIssue, labels: ['cosmic-object', 'planet:ready'], body: 'published body' } }), /Replay|source|snapshot|receipt/i);
});

test('closed implemented feature remains a valid deployment replay source', () => {
  assert.equal(authorizeDeploymentReplay({...input(), featureIssue: {...featureIssue, state:'closed'}}).action, 'replay');
  assert.throws(()=>authorizeDeploymentReplay({...input(), featureIssue: {...featureIssue, state:'closed',labels:[]}}), /feature/);
});

test('staging deployment cannot start replay or mutate an issue', async()=>{
 const calls=[];
 await assert.rejects(admitDeploymentReplay(async(...args)=>{calls.push(args);}, {deployment:{id:501,sha:deploymentSha,environment:'staging'},deployment_status:{state:'success',environment:'staging'}}, 'davidop/academyverso-2026','triage-bot[bot]',undefined,{sourceIssue:18,featureIssue:44,pullRequest:7}), /production deployment/);
 assert.equal(calls.length,0);
});

test('deduplicated requester is independently authenticated by trusted source link and snapshot',()=>{
 const nextBody=body+'\nSecond source',nextHash=sourceBodySha256(nextBody);
 const next={...sourceIssue,number:19,body:nextBody};
 const comment={user:'triage-bot[bot]',body:'[planet-feature-source:v1]\nfeature-request: #44\nsource-body-sha256: '+nextHash+'\n'+sourceSnapshotComment(19,nextHash)};
 const v=authorizeDeploymentReplay({...input(),sourceIssue:next,sourceComments:[comment]});
 assert.equal(v.sourceIssue,19);
 assert.equal(v.sourceBodySha256,nextHash);
 assert.throws(()=>authorizeDeploymentReplay({...input(),sourceIssue:next,sourceComments:[{...comment,user:'unknown'}]}),/source link/);
});

test('visible trusted source link also proves snapshot when safe outputs strip HTML comments',()=>{
 const appComment={user:'triage-bot[bot]',body:'[planet-feature-source:v1]\nfeature-request: #44\nsource-issue: 18\nsource-body-sha256: '+bodySha};
 assert.equal(authorizeDeploymentReplay({...input(),sourceComments:[appComment]}).action,'replay');
 assert.throws(()=>authorizeDeploymentReplay({...input(),sourceComments:[{...appComment,user:'untrusted'}]}),/snapshot|link/);
});

test('trusted scope approval projects only the exact static allowlist and binds approval into replay identity',()=>{
 const projectionBody='### Tipo de objeto\n\nagujero-negro\n\n### Alias del explorador\n\nQA\n\n### Nombre del objeto\n\nNexus\n\n### Descripción creativa\n\nUn agujero negro con corrientes de información, pequeños ecosistemas orbitales estáticos y una historia ficticia de un agente escapado.';
 const approvalBody=`<!-- academyverso-planet-scope-approval:v1 -->\nfeature-issue: #44\nsource-issue: #18\nsource-body-sha256: ${bodySha}\napproved-capabilities: information_streams,static_ecosystems,escaped_agent_trace\nout-of-scope: external_data,learning,dynamic_ecosystem_generation,instruction_execution,autonomy\nprojection-body-base64: ${Buffer.from(projectionBody).toString('base64url')}`;
 const approved=authorizeDeploymentReplay({...input(),scopeApprovalComments:[{user:'svg153',authorAssociation:'COLLABORATOR',body:approvalBody}],trustedScopeApprover:'svg153'});
 assert.deepEqual(approved.approvedScope,{projectionBody,capabilities:['information_streams','static_ecosystems','escaped_agent_trace'],outOfScope:['external_data','learning','dynamic_ecosystem_generation','instruction_execution','autonomy'],fingerprint:sourceBodySha256(approvalBody),approvalCommentBody:approvalBody});
 assert.notEqual(approved.idempotencyKey,authorizeDeploymentReplay(input()).idempotencyKey);
 assert.match(approved.idempotencyKey,new RegExp(approved.approvedScope.fingerprint));
 const trusted={user:'svg153',authorAssociation:'COLLABORATOR',body:approvalBody};
 for(const comments of [
  [{...trusted,user:'other'}],
  [{...trusted,authorAssociation:'CONTRIBUTOR'}],
  [{...trusted,body:approvalBody.replace(bodySha,'0'.repeat(64))}],
  [trusted,trusted],
  [{...trusted,body:approvalBody.replace('information_streams,static_ecosystems,escaped_agent_trace','information_streams,external_data,autonomy')}],
  [{...trusted,body:approvalBody+'\nnotes: not canonical'}]
 ]) assert.throws(()=>authorizeDeploymentReplay({...input(),scopeApprovalComments:comments,trustedScopeApprover:'svg153'}),/scope approval|trusted maintainer/i);
});
test('trusted planetary feature replay accepts only the approved honeycomb and moon scope',()=>{
 const planetBody='### Tipo de objeto\n\nplaneta\n\n### Alias del explorador\n\nhachiLacajaambar\n\n### Nombre del objeto\n\nhachiLacajaambar\n\n### Descripción creativa\n\nUn planeta con dos lunas y con color ambar. Como decoración una estructura geomética repetitiva de exagonos simulando a un panal de abejas';
 const digest=sourceBodySha256(planetBody);
 const source={number:156,state:'open',body:planetBody,labels:['cosmic-object','planet:held']};
 const feature={number:191,state:'closed',body:`Originating planet request: #156\nSource issue body SHA-256: ${digest}\n`,labels:['feature-request','feature:approved-for-implementation']};
 const pull={number:193,merged:true,mergeCommitSha:mergeSha,body:'Closes #191',labels:['agent-proposed']};
 const approval=`<!-- academyverso-planet-scope-approval:v1 -->\nfeature-issue: #191\nsource-issue: #156\nsource-body-sha256: ${digest}\napproved-capabilities: honeycomb,moon\nout-of-scope: arbitrary_geometry,dynamic_geometry,executable_code,external_assets,placement_controls,shader_execution,user_supplied_geometry\nprojection-body-base64: ${Buffer.from(planetBody).toString('base64url')}`;
 const result=authorizeDeploymentReplay({...input(),featureIssue:feature,sourceIssue:source,pr:pull,
  sourceComments:[{user:'triage-bot[bot]',body:`[planet-feature-source:v1]\nfeature-request: #191\nsource-issue: 156\nsource-body-sha256: ${digest}\n${sourceSnapshotComment(156,digest)}`}],
  scopeApprovalComments:[{user:'svg153',authorAssociation:'COLLABORATOR',body:approval}],trustedTriageBot:'triage-bot[bot]'});
 assert.deepEqual(result.approvedScope.capabilities,['honeycomb','moon']);
 assert.deepEqual(result.approvedScope.outOfScope,['arbitrary_geometry','dynamic_geometry','executable_code','external_assets','placement_controls','shader_execution','user_supplied_geometry']);
 assert.equal(result.approvedScope.kind,'planetary_honeycomb');
 assert.equal(result.approvedScope.projectionBody,planetBody);
 assert.throws(()=>authorizeDeploymentReplay({...input(),featureIssue:feature,sourceIssue:source,pr:pull,
  sourceComments:[{user:'triage-bot[bot]',body:`[planet-feature-source:v1]\nfeature-request: #191\nsource-issue: 156\nsource-body-sha256: ${digest}\n${sourceSnapshotComment(156,digest)}`}],
  scopeApprovalComments:[{user:'svg153',authorAssociation:'COLLABORATOR',body:approval.replace('honeycomb,moon','honeycomb,external_data')}],trustedTriageBot:'triage-bot[bot]'}),/scope approval/i);
});
test('approved feature replay stays blocked until its exact structured scope approval exists',()=>{
 const approvedFeature={...featureIssue,labels:['feature-request','feature:approved-for-implementation']};
 assert.throws(()=>authorizeDeploymentReplay({...input(),featureIssue:approvedFeature}),/scope approval/i);
});
test('trusted catalog scope approval accepts any sorted WorldSpec feature set without a per-capability profile',()=>{
 const asteroidBody='### Tipo de objeto\n\nasteroide\n\n### Alias del explorador\n\nQA\n\n### Nombre del objeto\n\nReacting\n\n### Descripción creativa\n\nUn asteroide gigante con cristales violetas y un anillo luminoso.';
 const digest=sourceBodySha256(asteroidBody);
 const source={number:201,state:'open',body:asteroidBody,labels:['cosmic-object','planet:held']};
 const feature={number:202,state:'closed',body:`Originating planet request: #201\nSource issue body SHA-256: ${digest}\n`,labels:['feature-request','feature:approved-for-implementation']};
 const pull={number:210,merged:true,mergeCommitSha:mergeSha,body:'Closes #202',labels:['agent-proposed']};
 const outOfScope='arbitrary_geometry,dynamic_geometry,executable_code,external_assets,placement_controls,shader_execution,user_supplied_geometry';
 const approvalFor=(capabilities,exclusions=outOfScope)=>`<!-- academyverso-planet-scope-approval:v1 -->\nfeature-issue: #202\nsource-issue: #201\nsource-body-sha256: ${digest}\napproved-capabilities: ${capabilities}\nout-of-scope: ${exclusions}\nprojection-body-base64: ${Buffer.from(asteroidBody).toString('base64url')}`;
 const authorize=body=>authorizeDeploymentReplay({...input(),featureIssue:feature,sourceIssue:source,pr:pull,
  sourceComments:[{user:'triage-bot[bot]',body:`[planet-feature-source:v1]\nfeature-request: #202\nsource-issue: 201\nsource-body-sha256: ${digest}\n${sourceSnapshotComment(201,digest)}`}],
  scopeApprovalComments:[{user:'svg153',authorAssociation:'COLLABORATOR',body}],trustedTriageBot:'triage-bot[bot]'});
 const result=authorize(approvalFor('crystal,ring'));
 assert.equal(result.approvedScope.kind,'catalog_features');
 assert.deepEqual(result.approvedScope.capabilities,['crystal','ring']);
 assert.deepEqual(result.approvedScope.outOfScope,outOfScope.split(','));
 assert.match(result.idempotencyKey,new RegExp(result.approvedScope.fingerprint));
 for(const capabilities of ['ring,crystal','crystal,crystal','crystal,metallic_surface','crystal,information_streams','',' crystal'])
  assert.throws(()=>authorize(approvalFor(capabilities)),/scope approval/i,capabilities);
 assert.throws(()=>authorize(approvalFor('crystal,ring','external_assets')),/scope approval/i);
 assert.equal(authorize(approvalFor('honeycomb,moon')).approvedScope.kind,'planetary_honeycomb');
});

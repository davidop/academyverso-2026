import test from 'node:test';
import assert from 'node:assert/strict';
import {brief,spec,review,hash} from './contract.mjs';
import {fallbackWorldSpec} from '../../web/worlds/spec.mjs';
test('brief accepts only bounded design or rejects closed',()=>{
 assert.equal(brief({decision:'accept',concept:'Oceans',requirements:['three moons']}).decision,'accept');
 assert.throws(()=>brief({decision:'reject',concept:'bad',requirements:[]}));
 assert.throws(()=>brief({decision:'accept',concept:'x',requirements:[],code:'eval()'}));
});
test('spec rejects unknown executable fields',()=>{
 const valid=fallbackWorldSpec({issue_number:1,type:'planeta',description:'tres lunas'});
 assert.doesNotThrow(()=>spec(valid));
 assert.throws(()=>spec({...valid,script:'alert(1)'}));
});
test('factory candidate accepts only validated declarative ring glow',()=>{
 const value=fallbackWorldSpec({issue_number:130,type:'planeta',name:'Marea Azul',description:'Anillo dorado que brilla al amanecer'});
 assert.equal(value.features.find(f=>f.kind==='ring').glow,'dawn');
 assert.doesNotThrow(()=>spec(value,{type:'planeta'}));
});
test('approved static capabilities are required by the deterministic WorldSpec gate',()=>{
 const capabilities=['information_streams','static_ecosystems','escaped_agent_trace'];
 const outOfScope=['external_data','learning','dynamic_ecosystem_generation','instruction_execution','autonomy'];
 const scopeApproval={kind:'static_visual_lore',fingerprint:'a'.repeat(64),capabilities,outOfScope,projectionBody:'approved static projection',approvalCommentBody:'trusted approval'};
 const proposal={type:'agujero-negro',alias:'QA',name:'Nexus',description:'Corrientes visuales y ecosistemas orbitales estáticos',deployment_replay:{sourceBodySha256:'b'.repeat(64),approvedScope:scopeApproval},approved_scope:{kind:'static_visual_lore',capabilities,out_of_scope:outOfScope,source_body_sha256:'b'.repeat(64),approval_sha256:scopeApproval.fingerprint}};
 assert.throws(()=>brief({decision:'accept',concept:'El agente aprende de los datos absorbidos.',requirements:['visual motifs']},proposal),/approved static scope/i);
 assert.throws(()=>brief({decision:'accept',concept:'El objeto procesa datos externos y los convierte en ecosistemas dinámicos.',requirements:['visual motifs']},proposal),/approved static scope/i);
 assert.doesNotThrow(()=>brief({decision:'accept',concept:'Corrientes visuales y ecosistemas estáticos con una leyenda ficticia de un agente que escapó.',requirements:['information streams','static ecosystems','escaped agent trace']},proposal));
 const partial=fallbackWorldSpec({issue_number:124,type:'agujero-negro',name:'Singularidad 404',description:'Corrientes visuales de información y ecosistemas orbitales estáticos'});
 assert.throws(()=>spec(partial,proposal),/approved scope capability missing/i);
 const complete={...partial,features:[...partial.features.filter(feature=>!capabilities.includes(feature.kind)),...capabilities.map(kind=>({kind,count:1}))]};
 assert.doesNotThrow(()=>spec(complete,proposal));
 assert.throws(()=>spec(complete,{...proposal,approved_scope:{...proposal.approved_scope,kind:'unknown'}}),/Invalid approved static scope/i);
});
test('approved planetary honeycomb scope requires both the new geometry and requested moons',()=>{
 const description='Un planeta con dos lunas y color ambar, decorado con hexagonos repetidos como un panal.';
 const world=fallbackWorldSpec({issue_number:156,type:'planeta',name:'hachiLacajaambar',description});
 const capabilities=['honeycomb','moon'];
 const outOfScope=['arbitrary_geometry','dynamic_geometry','executable_code','external_assets','placement_controls','shader_execution','user_supplied_geometry'];
 const fingerprint='c'.repeat(64),sourceHash='d'.repeat(64);
 const proposal={type:'planeta',description,deployment_replay:{sourceBodySha256:sourceHash,approvedScope:{kind:'planetary_honeycomb',capabilities,outOfScope,fingerprint}},approved_scope:{kind:'planetary_honeycomb',capabilities,out_of_scope:outOfScope,source_body_sha256:sourceHash,approval_sha256:fingerprint}};
 assert.doesNotThrow(()=>spec(world,proposal));
 assert.throws(()=>spec({...world,features:world.features.filter(f=>f.kind!=='honeycomb')},proposal),/approved scope capability missing/i);
 assert.throws(()=>spec({...world,features:world.features.filter(f=>f.kind!=='moon')},proposal),/approved scope capability missing/i);
 const star=fallbackWorldSpec({issue_number:156,type:'estrella',name:'hachiLacajaambar',description});
 // Stars render no catalogued features: the factory gate rejects the fallback aurora before the scope check.
 assert.throws(()=>spec(star,{...proposal,type:'estrella'}),/factor/i);
 assert.throws(()=>spec({...star,features:[]},{...proposal,type:'estrella'}),/Invalid approved planetary feature scope/i);
});
test('review must approve exact hash and contain no findings',()=>{
 const h=hash('candidate');
 assert.doesNotThrow(()=>review({decision:'approve',spec_sha256:h,findings:[]},h));
 assert.throws(()=>review({decision:'approve',spec_sha256:hash('different'),findings:[]},h));
 assert.throws(()=>review({decision:'reject',spec_sha256:h,findings:[]},h));
 assert.throws(()=>review({decision:'approve',spec_sha256:h,findings:['missing moon']},h));
 // #210: a reviewer that retypes the digest and drops two characters must stay unbound.
 assert.throws(()=>review({decision:'approve',spec_sha256:h.slice(0,12)+h.slice(14),findings:[]},h),/not bound to exact candidate/);
});
test('review prompt inserts the digest from the file instead of retyping it',()=>{
 const prompt=readFileSync(new URL('../../.github/workflows/planet-c-review.md',import.meta.url),'utf8');
 assert.match(prompt,/Never type, copy or paraphrase the digest yourself/);
 assert.match(prompt,/"\$\(tr -d '\\n' < planet-input\/spec\.sha256\)" > planet-output\/review\.json/);
 assert.match(prompt,/grep -qF/);
});
test('replay writes require default-branch dispatch and the generated coordinator stays in sync',()=>{
 const source=readFileSync(new URL('./coordinator.yml',import.meta.url),'utf8');
 const generated=readFileSync(new URL('../../.github/workflows/planet-factory-c.yml',import.meta.url),'utf8');
 assert.equal(generated,source);
 assert.match(source,/^  deployment_status:\r?\n    types: \[success\]/m,'successful deployment must enter the existing coordinator');
 assert.match(source,/group: planet-factory-coordinator-\$\{\{ github\.repository \}\}/,'all coordinator events must serialize per repository');
 assert.match(source,/deployments: read/,'replay discovery must have read-only deployment access');
 assert.match(source,/needs\.prepare\.outputs\.replay_admitted == 'true'/,'only admitted deployment replays may publish');
 assert.match(source,/needs\.publish\.result != 'success'/,'failed replay must not be marked complete');
 const jobs=[...source.matchAll(/^  ([a-z][\w-]*):\r?$/gm)];
 const jobBlock=name=>{
  const index=jobs.findIndex(match=>match[1]===name);
  assert.notEqual(index,-1,`missing ${name} job`);
  return source.slice(jobs[index].index,jobs[index+1]?.index);
 };
 for(const name of ['prepare','publish','terminal'])
  assert.match(jobBlock(name),/inputs\.mode == 'replay'.*github\.ref == 'refs\/heads\/main'/,`${name} must reject replay from a non-default ref`);
});
test('issue admission is driven only by trusted approval or held-label release events',()=>{
 const source=readFileSync(new URL('./coordinator.yml',import.meta.url),'utf8');
 const stages=readFileSync(new URL('./stages.mjs',import.meta.url),'utf8');
 const workflow=readFileSync(new URL('../../.github/workflows/planet-factory-c.yml',import.meta.url),'utf8');
 assert.match(source,/^  issues:\r?\n    types: \[labeled, unlabeled\]/m);
 assert.match(source,/github\.event\.label\.name == 'planet:capability-approved'/);
 assert.match(source,/github\.event\.action == 'unlabeled' && github\.event\.label\.name == 'planet:held'/);
 assert.match(source,/github\.event\.sender\.login == vars\.ACADEMYVERSO_TRIAGE_BOT/);
 assert.match(stages,/labels\.some\(label=>label\.toLowerCase\(\)==='planet:held'\)/,'live issue state, not the webhook payload, must reject held issues');
 assert.match(stages,/stageIssueAdmission\(event,api,target,process\.env\.EXPECTED_BOT,labels\)/,'the workflow command must route both approval transitions through the live admission validator');
 assert.match(stages,/approved_body_sha256=/,'the live-validated body digest must cross into the proposal step');
 assert.match(workflow,/APPROVED_BODY_SHA256: \$\{\{ steps\.stage_admission\.outputs\.approved_body_sha256 \}\}/);
 assert.doesNotMatch(source,/github\.event\.action == 'opened'/);
});
test('design no-brief skips fail closed without failing the coordinator gate',()=>{
 const source=readFileSync(new URL('./coordinator.yml',import.meta.url),'utf8');
 const design=readFileSync(new URL('../../.github/workflows/planet-c-design.md',import.meta.url),'utf8');
 assert.match(design,/^skip-if-decision:/m,'retain the advisory pre-agent moderation filter');
 assert.match(source,/id: artifact[\s\S]*classify-brief-artifact\.mjs/);
 assert.match(source,/decision: \$\{\{ steps\.gate\.outputs\.decision \|\| steps\.artifact\.outputs\.decision \}\}/);
 assert.match(source,/if: steps\.artifact\.outputs\.available == 'true'/);
 assert.deepEqual(classifyBriefArtifact({total_count:0,artifacts:[]},'planet-factory-brief-2'),{
  available:false,decision:'hold',reason:'missing_brief'
 });
 assert.deepEqual(classifyBriefArtifact({total_count:1,artifacts:[{name:'planet-factory-brief-2',expired:false}]},'planet-factory-brief-2'),{
  available:true,decision:null,reason:'brief_available'
 });
 assert.deepEqual(classifyBriefArtifact({total_count:1,artifacts:[{name:'planet-factory-brief-2',expired:true}]},'planet-factory-brief-2'),{
  available:false,decision:'hold',reason:'expired_brief'
 });
 assert.throws(()=>classifyBriefArtifact({total_count:2,artifacts:[{name:'planet-factory-brief-2',expired:false},{name:'planet-factory-brief-2',expired:false}]},'planet-factory-brief-2'),/Duplicate/);
 assert.throws(()=>classifyBriefArtifact({total_count:2,artifacts:[{name:'planet-factory-brief-2',expired:false}]},'planet-factory-brief-2'),/incomplete/);
});
test('Planet C agent stages admit only the trusted triage bot in addition to default roles',()=>{
 for(const name of ['design','build','review']){
  const source=readFileSync(new URL(`../../.github/workflows/planet-c-${name}.md`,import.meta.url),'utf8');
  const lock=readFileSync(new URL(`../../.github/workflows/planet-c-${name}.lock.yml`,import.meta.url),'utf8');
  assert.match(source,/^on:\r?\n  bots:\r?\n    - academyverso-triage\[bot\]\r?\n  workflow_call:/m,`${name} must allowlist only the installed trusted triage bot`);
  assert.doesNotMatch(source,/^  roles:\s*all\s*$/m,`${name} must preserve the default human role gate`);
  assert.match(lock,/GH_AW_ALLOWED_BOTS: "academyverso-triage\[bot\]"/,`${name} lock must carry the exact compiler-produced bot allowlist`);
  assert.match(lock,/GH_AW_REQUIRED_ROLES: "admin,maintainer,write"/,`${name} lock must preserve the default human role gate`);
 }
});
test('GH AW v1.4.2 confines generated OIDC permissions to framework-owned jobs',()=>{
 const lock=readFileSync(new URL('../../.github/workflows/planet-c-design.lock.yml',import.meta.url),'utf8');
 const jobs=[...lock.matchAll(/^  ([a-z][\w-]*):\r?$/gm)];
 const jobBlock=name=>{
  const index=jobs.findIndex(match=>match[1]===name);
  assert.notEqual(index,-1,`missing generated ${name} job`);
  return lock.slice(jobs[index].index,jobs[index+1]?.index);
 };
 assert.match(jobBlock('activation'),/^  activation:[\s\S]*?^    permissions:\r?\n(?:^      .*\r?\n)*^      id-token: write\b/m);
 assert.match(jobBlock('conclusion'),/^  conclusion:[\s\S]*?^    permissions:\r?\n(?:^      .*\r?\n)*^      id-token: write\b/m);
 assert.doesNotMatch(jobBlock('agent'),/id-token:\s*write/,'the model execution job must not receive OIDC token access');
 assert.equal([...lock.matchAll(/^\s+id-token: write\b/gm)].length,2,'only activation and conclusion retain compiler-required OIDC access');
});
test('Planet C design call grants only the permissions required by its framework-owned jobs',()=>{
 const source=readFileSync(new URL('./coordinator.yml',import.meta.url),'utf8');
 const jobs=[...source.matchAll(/^  ([a-z][\w-]*):\r?$/gm)];
 const jobBlock=name=>{
  const index=jobs.findIndex(match=>match[1]===name);
  assert.notEqual(index,-1,`missing ${name} coordinator job`);
  return source.slice(jobs[index].index,jobs[index+1]?.index);
 };
 const design=jobBlock('design');
 const permissionBlock=design.match(/^    permissions:\r?\n((?:      [\w-]+: [^\r\n]+\r?\n)+)/m);
 assert.ok(permissionBlock,'design reusable-workflow permissions must be explicit');
 assert.deepEqual(permissionBlock[1].trim().split(/\r?\n/).map(line=>line.trim()),['contents: read','actions: read','id-token: write','pull-requests: read']);
 assert.equal([...source.matchAll(/^\s+id-token: write\b/gm)].length,3,'only reusable workflow callers that need compiler-owned OIDC jobs may pass the token permission');
});

import {prepareProposal,prepareReplayProposal,prepareDeploymentReplay} from './prepare.mjs';
import {labelPlan,publication,snapshotSourceIssue,stageApprovedAdmission,stageIssueAdmission} from './stages.mjs';
import {sourceBodySha256,sourceSnapshotComment,deploymentReplayKey} from './replay.mjs';
import {classifyBrief} from './contract.mjs';
import {classifyBriefArtifact} from './brief-artifact-gate.mjs';
import {issueBody,parseIssue} from '../../worker/src/validation.mjs';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('fixture selection and deterministic preparation',()=>{
 assert.equal(prepareProposal(null,'reject').source,'fixture');
 assert.throws(()=>prepareProposal(null,'../../secret'));
 const data={type:'planeta',alias:'QA',name:'Nexus',description:'[GTA:VICE-NEBULA] Planeta oceánico con tres lunas'};
 const event={action:'opened',issue:{number:42,state:'open',body:issueBody(data)}};
 const p=prepareProposal(event);assert.equal(p.description,data.description);
 assert.equal(prepareProposal({...event,action:'reopened'}).issue_number,42);
 assert.throws(()=>prepareProposal({...event,issue:{...event.issue,body:event.issue.body+'\n### Tipo de objeto\nplaneta'}}));
 assert.throws(()=>classifyBrief({decision:'accept',concept:'Sin marcador',requirements:[]},p));
 assert.equal(classifyBrief({decision:'reject',concept:'No apta',requirements:[]},p),'reject');
});
test('normal admission requires the trusted capability preflight label event',()=>{
 const data={type:'planeta',alias:'QA',name:'Nexus',description:'Planeta oceánico con tres lunas'};
 const body=issueBody(data),previousBot=process.env.EXPECTED_BOT;
 process.env.EXPECTED_BOT='triage-app[bot]';
 try{
  const event={action:'labeled',label:{name:'planet:capability-approved'},sender:{login:'triage-app[bot]'},issue:{number:63,state:'open',labels:[{name:'planet:capability-approved'}],body}};
  assert.equal(prepareProposal(event).issue_number,63);
  const retry={...event,action:'unlabeled',label:{name:'planet:held'}};
  assert.throws(()=>prepareProposal(retry),/matching live admission verification/);
  assert.equal(prepareProposal(retry,'valid',{approvedBodySha256:sourceBodySha256(body)}).issue_number,63,'the exact current body hash must be bound to the successful live admission check');
  assert.throws(()=>prepareProposal(retry,'valid',{approvedBodySha256:sourceBodySha256(body+' changed')}),/matching live admission verification/);
  assert.throws(()=>prepareProposal({...retry,label:{name:'planet:ready'}}),/Invalid capability approval event/);
  assert.throws(()=>prepareProposal({...retry,sender:{login:'attacker'}}),/Invalid capability approval event/);
  assert.throws(()=>prepareProposal({...event,issue:{...event.issue,labels:[...event.issue.labels,{name:'planet:held'}]}}),/Invalid capability approval event/);
  assert.throws(()=>prepareProposal({...event,issue:{...event.issue,labels:[{name:'planet:capability-approved'},{name:'Planet:Held'}]}}),/Invalid capability approval event/);
  assert.throws(()=>prepareProposal({...event,issue:{...event.issue,labels:undefined}}),/Invalid capability approval event/);
  assert.throws(()=>prepareProposal({...event,issue:{...event.issue,labels:'planet:capability-approved'}}),/Invalid capability approval event/);
  assert.throws(()=>prepareProposal({...event,sender:{login:'attacker'}}),/Invalid capability approval event/);
  assert.throws(()=>prepareProposal({...event,label:{name:'planet:held'}}),/Invalid capability approval event/);
 }finally{if(previousBot===undefined)delete process.env.EXPECTED_BOT;else process.env.EXPECTED_BOT=previousBot;}
});
test('approved snapshots recheck the current held label before recording a source receipt',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const event={action:'labeled',label:{name:'planet:capability-approved'},sender:{login:'triage-app[bot]'},issue:{number:64,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body}};
 const api=async(method,path)=>{
  calls.push({method,path});
  if(method==='GET'&&path==='/issues/64')return {number:64,state:'open',labels:[{name:'cosmic-object'},{name:'Planet:Held'}],body};
  throw Error('Unexpected API request');
 };
 await assert.rejects(snapshotSourceIssue(event,api,'triage-app[bot]'),/held/i);
 assert.deepEqual(calls,[{method:'GET',path:'/issues/64'}]);
});
test('approved snapshot records the source while the live capability approval remains present',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const event={action:'labeled',label:{name:'planet:capability-approved'},sender:{login:'triage-app[bot]'},issue:{number:65,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body}};
 const api=async(method,path,payload)=>{
  calls.push({method,path,payload});
  if(method==='GET'&&path==='/issues/65')return {number:65,state:'open',labels:[{name:'cosmic-object'},{name:'planet:admission'},{name:'planet:capability-approved'}],body};
  if(method==='GET'&&path==='/issues/65/comments?per_page=100&page=1')return [];
  if(method==='POST'&&path==='/issues/65/comments')return {id:1};
  throw Error('Unexpected API request');
 };
 const digest=await snapshotSourceIssue(event,api,'triage-app[bot]');
 assert.match(digest,/^[a-f0-9]{64}$/);
 assert.equal(calls.at(-1).method,'POST');
 assert.match(calls.at(-1).payload.body,/academyverso-planet-source-snapshot:v1/);
});
test('held-label release snapshot requires the exact trusted event and clean live approval',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const event={action:'unlabeled',label:{name:'planet:held'},sender:{login:'triage-app[bot]'},issue:{number:651,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body}};
 const api=async(method,path,payload)=>{
  calls.push({method,path,payload});
  if(method==='GET'&&path==='/issues/651')return {number:651,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body};
  if(method==='GET'&&path==='/issues/651/comments?per_page=100&page=1')return [];
  if(method==='POST'&&path==='/issues/651/comments')return {id:1};
  throw Error('Unexpected API request');
 };
 const digest=await snapshotSourceIssue(event,api,'triage-app[bot]');
 assert.match(digest,/^[a-f0-9]{64}$/);
 assert.equal(calls.at(-1).method,'POST');
 await assert.rejects(snapshotSourceIssue({...event,sender:{login:'attacker'}},api,'triage-app[bot]'),/Invalid source snapshot event/);
});
test('held-label release can stage once only for a matching approved live issue',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const event={action:'unlabeled',label:{name:'planet:held'},sender:{login:'triage-app[bot]'},issue:{number:652,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body}};
 const api=async(method,path,payload)=>{
  calls.push({method,path,payload});
  if(method==='GET'&&path==='/labels/planet%3Aadmission')return {name:'planet:admission'};
  if(method==='GET'&&path==='/issues/652')return {number:652,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body};
  if(method==='POST'&&path==='/issues/652/labels')return [{name:'planet:admission'}];
  throw Error('Unexpected API request');
 };
 await stageApprovedAdmission(event,api,'triage-app[bot]');
 assert.deepEqual(calls.map(x=>x.method+':'+x.path),['GET:/issues/652','GET:/labels/planet%3Aadmission','POST:/issues/652/labels']);
 await assert.rejects(stageApprovedAdmission({...event,label:{name:'planet:ready'}},api,'triage-app[bot]'),/Invalid capability approval event/);
});
test('stage command routes trusted held-label release through the live approval validator',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const event={action:'unlabeled',label:{name:'planet:held'},sender:{login:'triage-app[bot]'},issue:{number:655,state:'open',labels:[],body}};
 const api=async(method,path,payload)=>{
  calls.push({method,path,payload});
  if(method==='GET'&&path==='/issues/655')return {number:655,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body};
  if(method==='GET'&&path==='/labels/planet%3Aadmission')return {name:'planet:admission'};
  if(method==='POST'&&path==='/issues/655/labels')return [{name:'planet:admission'}];
  throw Error('Unexpected API request');
 };
 const result=await stageIssueAdmission(event,api,'planet:admission','triage-app[bot]',[]);
 assert.deepEqual(result,{approvedBodySha256:sourceBodySha256(body)});
 assert.deepEqual(calls.map(x=>x.method+':'+x.path),['GET:/issues/655','GET:/labels/planet%3Aadmission','POST:/issues/655/labels']);
 await assert.rejects(stageIssueAdmission({...event,label:{name:'planet:ready'}},api,'planet:admission','triage-app[bot]',[]),/Not a trusted capability approval transition/);
 assert.equal(calls.length,3,'invalid transition is rejected before any API operation');
});
test('held-label release fails closed on stale body, missing approval, or a still-held live issue',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'});
 const event={action:'unlabeled',label:{name:'planet:held'},sender:{login:'triage-app[bot]'},issue:{number:653,state:'open',labels:[],body}};
 for(const [live,expected] of [
  [{number:653,state:'open',labels:[{name:'cosmic-object'}],body},/Capability approval label is no longer present/],
  [{number:653,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'},{name:'planet:held'}],body},/Held source issue/],
  [{number:653,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body:body+' changed'},/body changed/]
 ]){
  const calls=[];
  await assert.rejects(stageApprovedAdmission(event,async(method,path)=>{calls.push(method+':'+path);return live;},'triage-app[bot]'),expected);
  assert.deepEqual(calls,['GET:/issues/653']);
 }
});
test('duplicate held-label release after admission does not write a second stage',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const event={action:'unlabeled',label:{name:'planet:held'},sender:{login:'triage-app[bot]'},issue:{number:654,state:'open',labels:[],body}};
 const api=async(method,path)=>{calls.push(method+':'+path);return {number:654,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'},{name:'planet:admission'}],body};};
 await stageApprovedAdmission(event,api,'triage-app[bot]');
 assert.deepEqual(calls,['GET:/issues/654']);
});
test('a queued approval event cannot stage admission after its live approval was removed',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const event={action:'labeled',label:{name:'planet:capability-approved'},sender:{login:'triage-app[bot]'},issue:{number:66,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body}};
 const api=async(method,path)=>{
  calls.push({method,path});
  if(method==='GET'&&path==='/issues/66')return {number:66,state:'open',labels:[{name:'cosmic-object'}],body};
  throw Error('Unexpected API request');
 };
 await assert.rejects(stageApprovedAdmission(event,api,'triage-app[bot]'),/Capability approval label is no longer present/);
 assert.deepEqual(calls,[{method:'GET',path:'/issues/66'}]);
});
test('snapshot replay accepts a consumed approval only with its exact existing receipt and admission stage',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'}),calls=[];
 const digestExpected=sourceSnapshotComment(67,sourceBodySha256(body));
 const event={action:'labeled',label:{name:'planet:capability-approved'},sender:{login:'triage-app[bot]'},issue:{number:67,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body}};
 const api=async(method,path)=>{
  calls.push({method,path});
  if(method==='GET'&&path==='/issues/67')return {number:67,state:'open',labels:[{name:'cosmic-object'},{name:'planet:admission'}],body};
  if(method==='GET'&&path==='/issues/67/comments?per_page=100&page=1')return [{user:{login:'github-actions[bot]'},body:digestExpected}];
  throw Error('Unexpected API request');
 };
 assert.match(await snapshotSourceIssue(event,api,'triage-app[bot]'),/^[a-f0-9]{64}$/);
 assert.equal(calls.length,2);
});
test('approved snapshots reject conflicting active stages even when approval remains live',async()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta con tres lunas'});
 const event={action:'labeled',label:{name:'planet:capability-approved'},sender:{login:'triage-app[bot]'},issue:{number:68,state:'open',labels:[{name:'cosmic-object'},{name:'planet:capability-approved'}],body}};
 const api=async(method,path)=>{
  if(method==='GET'&&path==='/issues/68')return {number:68,state:'open',labels:[{name:'cosmic-object'},{name:'planet:admission'},{name:'planet:build'},{name:'planet:capability-approved'}],body};
  throw Error('Conflicting stage must fail before reading comments');
 };
 await assert.rejects(snapshotSourceIssue(event,api,'triage-app[bot]'),/active admission stage/i);
});
test('held-source retry consumes a mixed-case live capability-approval label',()=>{
 assert.deepEqual(labelPlan(['cosmic-object','planet:held','Planet:Capability-Approved'],'planet:admission',{allowHeldRetry:true}),
  {add:'planet:admission',remove:['planet:held','Planet:Capability-Approved']});
});
test('labels are a projection, never a way to bypass sequencing',()=>{
 assert.deepEqual(labelPlan(['cosmic-object','planet:admission'],'planet:design'),{add:'planet:design',remove:['planet:admission']});
 assert.throws(()=>labelPlan(['planet:design'],'planet:ready'));
 assert.deepEqual(labelPlan(['planet:ready'],'planet:held'),{add:null,remove:[]});
 assert.throws(()=>labelPlan(['planet:build','planet:review'],'planet:ready'));
});
test('only a deliberately reopened held issue can restart at admission',()=>{
 assert.deepEqual(labelPlan(['planet:held'],'planet:admission',{allowHeldRetry:true}),{add:'planet:admission',remove:['planet:held']});
 assert.throws(()=>labelPlan(['planet:held'],'planet:admission'));
 assert.throws(()=>labelPlan(['planet:ready'],'planet:admission',{allowHeldRetry:true}));
});
test('capability-approved intake can re-admit a previously held issue exactly once',()=>{
 assert.deepEqual(labelPlan(['cosmic-object','planet:held','planet:capability-approved'],'planet:admission',{allowHeldRetry:true}),{add:'planet:admission',remove:['planet:held','planet:capability-approved']});
});
test('approved admission can preserve its capability label until the source snapshot is persisted',()=>{
 assert.deepEqual(labelPlan(['cosmic-object','planet:capability-approved'],'planet:admission',{preserveCapabilityApproval:true}),{add:'planet:admission',remove:[]});
 assert.deepEqual(labelPlan(['cosmic-object','planet:admission','planet:capability-approved'],'planet:design'),{add:'planet:design',remove:['planet:admission','planet:capability-approved']});
});
test('publication binds exact candidate, issue snapshot, curated text and review',()=>{
 const data={type:'planeta',alias:'QA',name:'Nexus',description:'Planeta oceánico con tres lunas'};
 const body=issueBody(data),p=prepareProposal({action:'opened',issue:{number:42,state:'open',body}});
 const value=fallbackWorldSpec({issue_number:42,...data}),bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');
 const candidate={value,bytes,digest:hash(bytes)},design={decision:'accept',concept:'Planeta oceánico con tres lunas.',requirements:['tres lunas']},verdict={decision:'approve',spec_sha256:candidate.digest,findings:[]};
 const pub=publication(p,design,candidate,verdict,body);
 assert.equal(parseIssue(pub.body).description,design.concept);
 assert.ok(pub.comment.includes(candidate.digest));
 assert.ok(pub.comment.includes(bytes.toString('base64url')));
 assert.throws(()=>publication(p,design,candidate,verdict,body+'edit'));
 assert.throws(()=>publication(p,design,candidate,{...verdict,spec_sha256:hash('other')},body));
});

test('raw HTML and links fail deterministic admission rather than being cleaned away',()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta oceánico con tres lunas'});
 const event={action:'opened',issue:{number:42,state:'open',body:body.replace('tres lunas','tres lunas <span>oculto</span>')}};
 assert.throws(()=>prepareProposal(event),ProposalRejected);
});

import {ProposalRejected} from './prepare.mjs';
import {prepareRawIssue} from './prepare.mjs';
test('raw intake accepts bounded descriptions for normalization and holds deterministic compatibility conflicts',()=>{
 const long='Planeta oceánico con tres lunas. '.repeat(12);
 const event={action:'opened',issue:{number:52,state:'open',body:issueBody({type:'planeta',alias:'QA',name:'Nexus',description:long})}};
 const admitted=prepareProposal(event);
 assert.ok(admitted.description.length>280);
 assert.equal(prepareProposal({...event,issue:{...event.issue,body:issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Portal dimensional junto a un océano azul'})}}).hold_reason,'unsupported_capability');
});
test('known unsupported details in #120 and #124 are held before a partial WorldSpec can publish',()=>{
 const requests=[
  ...[
   'mares nacarados, cascadas que ascienden hacia el cielo.',
   'formaciones cristalinas que almacenan la luz de sus tres lunas.',
   'nubes tornasoladas y pequeñas partículas luminosas que flotan como polvo de estrellas.',
   'edificios de cristal translúcido y viviendas dentro de flores gigantes.',
   'Un planeta con puentes suspendidos.',
   'ciudades que levitan gracias a minerales gravitacionales.',
   'animales transparentes con constelaciones en su interior.',
   'Un planeta con medusas voladoras.',
   'árboles de hojas metálicas.',
   'flores que emiten melodías al abrirse.',
   'paisajes evolucionan con los sueños, los recuerdos.',
   'surrealismo, solarpunk, fantasía cósmica y futurismo orgánico.',
   'texturas aterciopeladas, superficies holográficas y formas imposibles.'
  ].map(description=>({number:120,type:'planeta',description})),
  ...[
   'Un agujero negro no devora materia, sino información: absorbe los datos de civilizaciones enteras.',
   'Aprende de sus errores y genera ecosistemas nuevos a partir del conocimiento.',
   'El primer agente autónomo que consiguió escapar de sus propias instrucciones.'
  ].map(description=>({number:124,type:'agujero-negro',description}))
 ];
 for(const [index,request] of requests.entries()){
  const body=issueBody({type:request.type,alias:'QA',name:'Nexus',description:request.description});
  const proposal=prepareProposal({action:'opened',issue:{number:request.number+index,state:'open',body}});
  assert.equal(proposal.hold_reason,'unsupported_capability',`unsupported details from #${request.number} must remain held`);
  const bytes=Buffer.from('schema-valid partial candidate');
  assert.throws(()=>publication(proposal,{decision:'accept',concept:'Partial world',requirements:[]},{value:{},bytes,digest:hash(bytes)},{decision:'approve',spec_sha256:hash(bytes),findings:[]},body),/Held proposal cannot be published/);
 }
});
test('deployment replay uses an exact approved static projection while preserving the original source hash',()=>{
 const original=issueBody({type:'agujero-negro',alias:'Comandate comando',name:'Singularidad 404',description:'Absorbe datos, aprende de errores, genera ecosistemas dinámicos y escapa de sus instrucciones.'});
 const projectionBody=issueBody({type:'agujero-negro',alias:'Comandate comando',name:'Singularidad 404',description:'Corrientes luminosas de información, pequeños ecosistemas orbitales estáticos y una leyenda visual ficticia.'});
 const sourceHash=sourceBodySha256(original);
 const approvalCommentBody=`<!-- academyverso-planet-scope-approval:v1 -->\nfeature-issue: #182\nsource-issue: #124\nsource-body-sha256: ${sourceHash}\napproved-capabilities: information_streams,static_ecosystems,escaped_agent_trace\nout-of-scope: external_data,learning,dynamic_ecosystem_generation,instruction_execution,autonomy\nprojection-body-base64: ${Buffer.from(projectionBody).toString('base64url')}`;
 const approvedScope={projectionBody,capabilities:['information_streams','static_ecosystems','escaped_agent_trace'],outOfScope:['external_data','learning','dynamic_ecosystem_generation','instruction_execution','autonomy'],fingerprint:sourceBodySha256(approvalCommentBody),approvalCommentBody};
 const replay={action:'replay',featureIssue:182,sourceIssue:124,mergeSha:'a'.repeat(40),deploymentSha:'b'.repeat(40),sourceBodySha256:sourceHash,approvedScope};
 replay.idempotencyKey=deploymentReplayKey({featureIssue:182,mergeSha:replay.mergeSha,deploymentSha:replay.deploymentSha,sourceIssue:124,sourceBodySha256:sourceHash,scopeApprovalSha256:approvedScope.fingerprint});
 const proposal=prepareDeploymentReplay({version:1,issue:{number:124,state:'open',labels:['cosmic-object','planet:held'],body:original},replay});
 assert.equal(proposal.hold_reason,null);
 assert.equal(proposal.description,'Corrientes luminosas de información, pequeños ecosistemas orbitales estáticos y una leyenda visual ficticia.');
 assert.equal(proposal.body_sha256,sourceHash);
 assert.deepEqual(proposal.approved_scope,{kind:'static_visual_lore',capabilities:approvedScope.capabilities,out_of_scope:approvedScope.outOfScope,source_body_sha256:sourceHash,approval_sha256:approvedScope.fingerprint});
 const projectedSpec=fallbackWorldSpec({issue_number:124,type:proposal.type,name:proposal.name,description:proposal.description});
 projectedSpec.features=[...projectedSpec.features.filter(feature=>!approvedScope.capabilities.includes(feature.kind)),...approvedScope.capabilities.map(kind=>({kind,count:1}))];
 assert.doesNotThrow(()=>spec(projectedSpec,proposal));
 assert.throws(()=>prepareDeploymentReplay({version:1,issue:{number:124,state:'open',labels:['cosmic-object','planet:held'],body:original},replay:{...replay,approvedScope:{...approvedScope,fingerprint:'0'.repeat(64)}}}),/scope approval|idempotency/i);
 const unsafeProjection=issueBody({type:'agujero-negro',alias:'Comandate comando',name:'Singularidad 404',description:'Absorbe datos, aprende de sus errores y genera ecosistemas dinámicos.'});
 const unsafeApprovalBody=approvalCommentBody.replace(Buffer.from(projectionBody).toString('base64url'),Buffer.from(unsafeProjection).toString('base64url'));
 const unsafeScope={...approvedScope,projectionBody:unsafeProjection,fingerprint:sourceBodySha256(unsafeApprovalBody),approvalCommentBody:unsafeApprovalBody};
 const unsafeReplay={...replay,approvedScope:unsafeScope};
 unsafeReplay.idempotencyKey=deploymentReplayKey({featureIssue:182,mergeSha:replay.mergeSha,deploymentSha:replay.deploymentSha,sourceIssue:124,sourceBodySha256:sourceHash,scopeApprovalSha256:unsafeScope.fingerprint});
 assert.equal(prepareDeploymentReplay({version:1,issue:{number:124,state:'open',labels:['cosmic-object','planet:held'],body:original},replay:unsafeReplay}).hold_reason,'unsupported_capability');
});
test('compatible feature mentions do not contradict the selected object type',()=>{
 const description='Un planeta con una luna brillante.';
 const proposal=prepareProposal({action:'opened',issue:{number:54,state:'open',body:issueBody({type:'planeta',alias:'QA',name:'Nexus',description})}});
 assert.equal(proposal.hold_reason,null);
});
test('description exactly at the raw bound reaches normalization without a hold',()=>{
 const description='a'.repeat(2400);
 const proposal=prepareProposal({action:'opened',issue:{number:55,state:'open',body:issueBody({type:'planeta',alias:'QA',name:'Nexus',description})}});
 assert.equal(proposal.hold_reason,null);
 assert.equal(proposal.description.length,2400);
});
test('long raw description is normalized before publication while published and Worker descriptions remain capped',()=>{
 const description='Planeta oceánico con tres lunas. '.repeat(12),data={type:'planeta',alias:'QA',name:'Nexus',description},body=issueBody(data);
 const proposal=prepareProposal({action:'opened',issue:{number:53,state:'open',body}});
 const value=fallbackWorldSpec({issue_number:53,...data}),bytes=Buffer.from(JSON.stringify(value,null,2)+'\n'),candidate={value,bytes,digest:hash(bytes)};
 const concept='Planeta oceánico con tres lunas.';
 const result=publication(proposal,{decision:'accept',concept,requirements:['tres lunas']},candidate,{decision:'approve',spec_sha256:candidate.digest,findings:[]},body);
 assert.equal(parseIssue(result.body).description,concept);
 assert.ok(parseIssue(result.body).description.length<=280);
 assert.throws(()=>parseIssue(body),/description: longitud permitida/);
});
test('preflight holds clear type conflicts and over-limit counts without echoing proposal text',()=>{
 const held=prepareRawIssue({type:'luna',alias:'QA',name:'Nexus',description:'Un planeta con cinco lunas'});
 assert.deepEqual(held,{hold_reason:'type_mismatch'});
 assert.equal(prepareRawIssue({type:'planeta',alias:'QA',name:'Nexus',description:'Un planeta con cinco lunas'}).hold_reason,'feature_count_exceeded');
});
import {canMarkReplayHeld,parseReplayIssueNumber} from './replay.mjs';
import {admitReplayIssue} from './stages.mjs';
function publishFor(body,n=42){
 const p=prepareProposal({action:'opened',issue:{number:n,state:'open',body}});
 const data={type:p.type,name:p.name,alias:p.alias,description:p.description};
 const value=fallbackWorldSpec({issue_number:n,...data}),bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');
 const candidate={value,bytes,digest:hash(bytes)},design={decision:'accept',concept:'Planeta azul con tres lunas.',requirements:['tres lunas']};
 return publication(p,design,candidate,{decision:'approve',spec_sha256:candidate.digest,findings:[]},body);
}
test('publication replaces a multi-line description (LF y CRLF) entera, sin perder la sección siguiente',()=>{
 const lf=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta azul\ncon tres lunas visibles'});
 for(const body of [lf,lf.replace(/\n/g,'\r\n'),lf.split('\n\n---')[0]]){
  const pub=publishFor(body);
  assert.equal(parseIssue(pub.body).description,'Planeta azul con tres lunas.');
  assert.doesNotMatch(pub.body,/con tres lunas visibles/);
  assert.equal(parseIssue(pub.body).name,'Nexus');
 }
});
test('el comentario ata la publicación al cuerpo exacto que se publica',()=>{
 const pub=publishFor(issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta azul con tres lunas'}));
 assert.match(pub.comment,new RegExp('^factory-body-sha256: '+hash(pub.body)+'$','m'));
});
test('el estado terminal se puede aplicar aunque la admisión no llegara a etiquetarse',()=>{
 assert.deepEqual(labelPlan(['cosmic-object'],'planet:held'),{add:'planet:held',remove:[]});
 assert.deepEqual(labelPlan([],'planet:rejected'),{add:'planet:rejected',remove:[]});
 assert.throws(()=>labelPlan([],'planet:ready'));
});
test('los rechazos de contenido son deterministas (rejected); un evento inválido no',()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta azul con tres lunas'});
 assert.throws(()=>prepareProposal({action:'opened',issue:{number:42,state:'open',body:body.replace('planeta','script')}}),ProposalRejected);
 assert.throws(()=>prepareProposal({action:'opened',issue:{number:42,state:'open',body:body+'\n### Nombre del objeto\nOtro'}}),ProposalRejected);
 assert.throws(()=>prepareProposal({action:'edited',issue:{number:42,state:'open',body}}),e=>!(e instanceof ProposalRejected));
});

test('manual replay admits only open, unprocessed cosmic-object issues',()=>{
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta azul con tres lunas'});
 const issue={number:142,state:'open',body,labels:[{name:'cosmic-object'}]};
 const proposal=prepareProposal({action:'replay',issue});
 assert.equal(proposal.source,'issue');
 assert.equal(proposal.issue_number,142);
 assert.equal(proposal.body_sha256,hash(body));
 assert.equal(prepareReplayProposal('142',issue).issue_number,142);
 assert.throws(()=>prepareReplayProposal('143',issue),/Replay snapshot issue mismatch/);
 for(const invalid of [
  {...issue,state:'closed'},
  {...issue,labels:[]},
  {...issue,labels:[{name:'cosmic-object'},{name:'planet:held'}]},
  {...issue,labels:[{name:'cosmic-object'},{name:'planet:admission'}]},
  {...issue,pull_request:{url:'https://example.test/pr/142'}}
 ]) assert.throws(()=>prepareProposal({action:'replay',issue:invalid}),/Invalid replay target/);
});

test('manual replay accepts only a plain positive safe issue number',()=>{
 assert.equal(parseReplayIssueNumber('142'),142);
 for(const invalid of ['', '0', '01', '-1', '1.5', '1;echo bad', '9007199254740992']){
  assert.throws(()=>parseReplayIssueNumber(invalid),/Invalid replay issue number/);
 }
});

test('replay failure can mark held only after a valid target entered an active stage',()=>{
 const base={number:142,state:'open',body:'valid',labels:[{name:'cosmic-object'}]};
 assert.equal(canMarkReplayHeld({...base,labels:[...base.labels,{name:'planet:admission'}]}),true);
 assert.equal(canMarkReplayHeld(base),false);
 assert.equal(canMarkReplayHeld({...base,state:'closed',labels:[...base.labels,{name:'planet:admission'}]}),false);
 assert.equal(canMarkReplayHeld({...base,labels:[{name:'planet:admission'}]}),false);
 assert.equal(canMarkReplayHeld({...base,labels:[...base.labels,{name:'planet:ready'}]}),false);
});

test('replay snapshots the exact eligible issue before applying admission and leaves invalid targets untouched',async t=>{
 const root=mkdtempSync(join(tmpdir(),'planet-factory-replay-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta azul con tres lunas'});
 const issue={number:142,state:'open',body,labels:[{name:'cosmic-object'}]};
 const snapshotPath=join(root,'replay','issue.json'),calls=[];
 const api=async(method,path,payload)=>{
  calls.push({method,path,payload});
  if(method==='GET'&&path==='/labels/planet%3Aadmission')return {name:'planet:admission'};
  if(method==='POST'&&path==='/issues/142/labels'){
   assert.deepEqual(JSON.parse(readFileSync(snapshotPath,'utf8')),issue);
   return {};
  }
  throw Error('Unexpected fake GitHub call: '+method+' '+path);
 };
 await admitReplayIssue(issue,api,snapshotPath);
 assert.equal(calls.at(-1).path,'/issues/142/labels');
 assert.equal(existsSync(snapshotPath),true);
 const writes=[];
 await assert.rejects(admitReplayIssue({...issue,labels:[]},async(...args)=>writes.push(args),join(root,'invalid.json')),/Invalid replay target/);
 assert.deepEqual(writes,[]);
 assert.equal(existsSync(join(root,'invalid.json')),false);
});

test('workflow dispatch replay CLI consumes its admission snapshot and emits the normal proposal artifact',t=>{
 const root=mkdtempSync(join(tmpdir(),'planet-factory-replay-cli-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const body=issueBody({type:'planeta',alias:'QA',name:'Nexus',description:'Planeta azul con tres lunas'});
 const issue={number:142,state:'open',body,labels:[{name:'cosmic-object'}]};
 const snapshot=join(root,'planet-input','replay','issue.json'),output=join(root,'github-output');
 mkdirSync(join(root,'planet-input','replay'),{recursive:true});
 writeFileSync(snapshot,JSON.stringify(issue));
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('./prepare.mjs',import.meta.url))],{
  cwd:root,encoding:'utf8',env:{...process.env,GITHUB_EVENT_NAME:'workflow_dispatch',REPLAY_ISSUE_NUMBER:'142',GITHUB_OUTPUT:output,FIXTURE:'valid'}
 });
 assert.equal(result.status,0,result.stderr);
 assert.equal(readFileSync(output,'utf8').trim(),'admission=accept');
 const proposal=JSON.parse(readFileSync(join(root,'planet-input','proposal','proposal.json'),'utf8'));
 assert.equal(proposal.source,'issue');
 assert.equal(proposal.issue_number,142);
 assert.equal(proposal.body_sha256,hash(body));
});

test('static floating cities are supported but unsupported gravitational behavior stays held',()=>{
 for(const description of ['Planeta con ciudades flotantes','Planet with floating cities']){
  assert.equal(prepareRawIssue({type:'planeta',alias:'QA',name:'Nexus',description}).hold_reason,null);
 }
 assert.equal(prepareRawIssue({type:'planeta',alias:'QA',name:'Nexus',description:'ciudades que levitan gracias a minerales gravitacionales'}).hold_reason,'unsupported_capability');
});
test('shared coordinator retains pending arrivals and delegates OIDC only to required reusable calls',()=>{
 const source=readFileSync(new URL('./coordinator.yml',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 assert.match(source,/cancel-in-progress: false\n  queue: max/);
 for(const job of ['design','construct','review']){
  const block=source.split('\n  '+job+':\n')[1].split(/\n  [a-z][\w-]*:\n/)[0];
  assert.match(block,/id-token: write/);
 }
 assert.equal((source.match(/id-token: write/g)||[]).length,3);
});

test('public intake admits repository roles and keeps the issue-only safe-output App chain triggerable',()=>{
 const intake=readFileSync(new URL('../../.github/workflows/planet-feature-request-factory.md',import.meta.url),'utf8');
 const form=readFileSync(new URL('../../.github/ISSUE_TEMPLATE/crear-objeto.yml',import.meta.url),'utf8');
 assert.match(intake,/roles: \[admin, maintainer, write, triage, read\]/);
 assert.match(form,/^labels: \[cosmic-object\]$/m);
 for(const field of ['Tipo de objeto','Alias del explorador','Nombre del objeto','Descripción creativa'])assert.ok(intake.includes("contains(github.event.issue.body, '### "+field+"')"));
 assert.match(intake,/github-app:/);
 assert.match(intake,/add-comment:[\s\S]*?pull-requests: false/);
 assert.match(intake,/add-labels:[\s\S]*?pull-requests: false/);
 assert.match(intake,/remove-labels:[\s\S]*?allowed: \[planet:held\][\s\S]*?target: "\$\{\{ inputs\.issue_number \|\| github\.event\.issue\.number \}\}"[\s\S]*?pull-requests: false[\s\S]*?max: 1/);
 assert.match(intake,/Existing labels may reflect an earlier assessment; reevaluate the current body/);
 assert.match(intake,/if the current issue still has a stale `planet:held` label from an earlier assessment, also remove only that label/);
 assert.match(intake,/never add the approval label or remove a hold/);
 assert.match(intake,/pull-requests: false/);
 assert.match(intake,/allowed: \[planet:capability-approved, planet:held\]/);
});

test('deployment dispatcher owns actions write and resumes receipts without design/build/review',()=>{
 const source=readFileSync(new URL('./coordinator.yml',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const block=name=>source.split('\n  '+name+':\n')[1].split(/\n  [a-z][\w-]*:\n/)[0];
 assert.match(block('dispatch-deployment'),/actions: write/);
 assert.equal((source.match(/actions: write/g)||[]).length,1);
 assert.match(block('resume-publication'),/outputs\.resume == 'true'/);
 assert.match(block('resume-publication'),/stages\.mjs resume/);
 assert.doesNotMatch(block('resume-publication'),/COPILOT_GITHUB_TOKEN|planet-c-build|planet-c-review/);
});
test('approved catalog scope requires every listed WorldSpec feature and its fixed exclusions',()=>{
 const description='Un asteroide gigante con cristales violetas y un anillo luminoso.';
 const world=fallbackWorldSpec({issue_number:201,type:'asteroide',name:'Reacting',description});
 const capabilities=['crystal','ring'];
 const outOfScope=['arbitrary_geometry','dynamic_geometry','executable_code','external_assets','placement_controls','shader_execution','user_supplied_geometry'];
 const fingerprint='e'.repeat(64),sourceHash='f'.repeat(64);
 const proposal={type:'asteroide',description,deployment_replay:{sourceBodySha256:sourceHash,approvedScope:{kind:'catalog_features',capabilities,outOfScope,fingerprint}},approved_scope:{kind:'catalog_features',capabilities,out_of_scope:outOfScope,source_body_sha256:sourceHash,approval_sha256:fingerprint}};
 assert.doesNotThrow(()=>spec(world,proposal));
 assert.throws(()=>spec({...world,features:world.features.filter(f=>f.kind!=='ring')},proposal),/approved scope capability missing/i);
 const reordered=['ring','crystal'];
 assert.throws(()=>spec(world,{...proposal,deployment_replay:{...proposal.deployment_replay,approvedScope:{...proposal.deployment_replay.approvedScope,capabilities:reordered}},approved_scope:{...proposal.approved_scope,capabilities:reordered}}),/Invalid approved catalog feature scope/i);
 const narrowed=['external_assets'];
 assert.throws(()=>spec(world,{...proposal,deployment_replay:{...proposal.deployment_replay,approvedScope:{...proposal.deployment_replay.approvedScope,outOfScope:narrowed}},approved_scope:{...proposal.approved_scope,out_of_scope:narrowed}}),/Invalid approved catalog feature scope/i);
});

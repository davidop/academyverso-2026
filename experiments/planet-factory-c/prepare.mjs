import {readFileSync,writeFileSync,mkdirSync,appendFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validate} from '../../worker/src/validation.mjs';
import {parseReplayIssueNumber,validateReplayTarget,validateDeploymentReplayTarget} from './replay.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
// Rechazo determinista del contenido: la propuesta termina en planet:rejected, no en planet:held.
// Los errores de contexto (evento inválido, API) siguen siendo excepciones normales → held.
export class ProposalRejected extends Error {}
const reject=m=>{throw new ProposalRejected(m)};
const MAX_RAW_DESCRIPTION=2400;
const MAX_RAW_BODY=4096;
const stripMarkdown=s=>s.replace(/\\([\\`*_{}[\]()#+\-.!~|<>])/g,'$1').replace(/\s+/g,' ').trim();
const rawFields=body=>{
 const fields={};
 for(const [heading,key] of [['Tipo de objeto','type'],['Alias del explorador','alias'],['Nombre del objeto','name'],['Descripción creativa','description']]){
  const m=body.match(new RegExp('(?:^|\\n)### '+heading+'[ \\t]*(?:\\r?\\n)+([\\s\\S]*?)(?=\\r?\\n### |\\r?\\n---|$)'));
  if(m)fields[key]=stripMarkdown(m[1]);
 }
 return fields;
};
const typeClues={planeta:/^\s*(?:(?:un|una|el|la)\s+)?(?:planeta|mundo|planet)\b/i,estrella:/^\s*(?:(?:un|una|el|la)\s+)?(?:estrella|star)\b/i,luna:/^\s*(?:(?:un|una|el|la)\s+)?(?:luna|moon)\b/i,'agujero-negro':/^\s*(?:(?:un|una|el|la)\s+)?(?:agujero negro|black hole)\b/i,estacion:/^\s*(?:(?:un|una|el|la)\s+)?(?:estaci[oó]n espacial|space station)\b/i,asteroide:/^\s*(?:(?:un|una|el|la)\s+)?(?:asteroide|asteroid)\b/i};
const featureClues=[['lunas',/(?:lunas?|moons?)/i],['volcanes',/(?:volcanes?|volcanoes?)/i],['ciudades',/(?:ciudades?|cities|metropolis)/i],['cráteres',/(?:cr[aá]teres?|craters?)/i],['satélites',/(?:sat[eé]lites?|satellites?)/i],['anillos',/(?:anillos?|rings?)/i],['cúpulas',/(?:c[uú]pulas?|domos?|domes?)/i],['bosques',/(?:bosques?|forests?)/i],['cristales',/(?:cristales?|crystals?)/i]];
// Explicit known gaps stay held until WorldSpec and the renderer can represent them.
// These are semantic phrases, not instructions; matching never copies user text into commands.
const unsupportedSemanticClues=[
 /\b(?:pearlescent|iridescent|opalescent)\s+(?:seas?|clouds?)\b|\bmares?\s+nacarad[oa]s?\b|\bnacarad[oa]s?\b|\bnubes?\s+(?:iridiscentes?|tornasoladas?)\b/i,
 /\b(?:waterfalls?|cascades?)\b.{0,60}\b(?:upwards?|upward|skyward|hacia arriba|ascend\w*)\b|\bcascadas?\b.{0,50}\b(?:fluyen?|flow|ascienden?)\b.{0,30}\b(?:upwards?|hacia arriba|cielo)\b/i,
 /\b(?:crystals?|cristales|formaciones cristalinas)\b.{0,80}\b(?:stores?|absorbs?|almacena|almacenan|captura|capturan)\b.{0,40}\b(?:light|moonlight|luz)\b.{0,40}\b(?:three|3|tres)\s+(?:moons?|lunas?)\b/i,
 /\b(?:floating|levitating|suspended)\s+(?:particles?|bridges?)\b|\b(?:particles?|bridges?)\s+(?:floating|levitating|suspended)\b|\bparticulas\b.{0,40}\b(?:flotantes?|flotan)\b|\bciudades\b.{0,50}\b(?:levitan|flotan)\b.{0,60}\b(?:gravitacionales?|gravedad|movimiento|orbitan)\b|\b(?:floating|levitating)\s+cities\b.{0,80}\b(?:gravity|gravitational|moving|orbiting)\b|\bpuentes\s+suspendidos\b/i,
 /\b(?:transparent|translucent)\s+(?:fauna|crystal architecture|buildings?)\b|\b(?:fauna|crystal architecture|buildings?)\s+(?:transparent|translucent)\b|\b(?:fauna|animales)\s+transparentes?\b|\b(?:crystal architecture|crystal buildings?|arquitectura cristalina|edificios? de cristal)\b.{0,30}\b(?:translucent|translucida|translucido)\b/i,
 /\b(?:flying|voladoras?)\s+(?:jellyfish|medusas?)\b|\bmedusas?\s+voladoras?\b/i,
 /\b(?:metallic)\s+(?:leaves?)\b|\b(?:leaves?|hojas)\s+(?:metallic|metalicas?)\b/i,
 /\b(?:musical)\s+(?:flowers?)\b|\bflores?\s+(?:musicales?|que emiten melodias)\b/i,
 /\b(?:dreams?|memories)\b.{0,60}\b(?:evolv\w*|chang\w*)\b|\b(?:evolucion\w*|cambi\w*)\b.{0,60}\b(?:suenos|recuerdos)\b/i,
 /\b(?:giant flowers?|flores gigantes?)\b.{0,50}\b(?:homes|houses|casas|viviendas?)\b|\b(?:homes|houses|casas|viviendas?)\b.{0,50}\b(?:giant flowers?|flores gigantes?)\b/i,
 /\b(?:autonomous\s+agent|agent|agente)\b.{0,120}\b(?:escaped|escap\w*)\b/i,
 /\b(?:autonomous\s+agent|agent|agente)\b.{0,100}\b(?:absorbs?|absorbing|absorbe|absorben)\b.{0,40}\b(?:information|data|informacion|datos)\b/i,
 /\b(?:absorbs?|absorbing|absorbe|absorben|devora)\b.{0,80}\b(?:information|data|informacion|datos|civilizations|civilizaciones)\b/i,
 /\b(?:learns?|aprende)\b.{0,80}\b(?:errors?|errores?)\b|\b(?:ecosystems?|ecosistemas)\b.{0,80}\b(?:knowledge|conocimientos?)\b/i,
 /\b(?:surrealism|solarpunk|cosmic fantasy|organic futurism|surrealismo|solarpunk|fantasia cosmica|futurismo organico|holographic surfaces?|superficies holograficas|impossible forms?|formas imposibles|velvety textures?|texturas aterciopeladas)\b/i
];
const normalizeSemanticText=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'');
const countValue=s=>({un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10}[s.toLowerCase()]??Number(s));
export function prepareRawIssue(fields){
 const description=fields.description;
 if(typeof description!=='string'||description.length<8||description.length>MAX_RAW_DESCRIPTION||/[<>`\x00-\x1f\x7f]/.test(description)||/https?:\/\/|www\.|@\w+\.\w+/i.test(description)||/\b(?:puta|puto|mierda|gilipollas|nazi|hitler|fuck|shit|porn|racista|idiota)\b/i.test(description))reject('Unsafe raw proposal');
 // Reuse Worker normalization/validation for every field except the deliberately longer raw description.
 let normalized;
 try{normalized=validate({...fields,description:description.slice(0,280)});}catch(e){reject(e.message)}
 normalized.description=description;
 const clues=Object.entries(typeClues).filter(([type,re])=>type!==normalized.type&&re.test(description));
 if(clues.length)return {hold_reason:'type_mismatch'};
 const semanticDescription=normalizeSemanticText(description);
 if(unsupportedSemanticClues.some(re=>re.test(semanticDescription)))return {hold_reason:'unsupported_capability'};
 if(/\b(?:portal|drag[oó]n|dragons?|teletransport|teleport|personaje|characters?|nave espacial|spaceship)\b/i.test(description))return {hold_reason:'unsupported_capability'};
 for(const [name,re] of featureClues){
  const m=description.match(new RegExp('\\b(\\d+|uno|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|one|two|three|four|five|six|seven|eight|nine|ten)\\s+'+re.source+'\\b','i'));
  if(m&&countValue(m[1])>4)return {hold_reason:'feature_count_exceeded'};
 }
 return {fields:normalized,hold_reason:null};
}
export function parseRawProposalBody(body){
 if(body.length>MAX_RAW_BODY)reject('Proposal too long');
 for(const heading of ['Tipo de objeto','Alias del explorador','Nombre del objeto','Descripción creativa'])if(body.split(/\r?\n/).filter(l=>l.trim()==='### '+heading).length!==1)reject('Missing or repeated cosmic field');
 const result=prepareRawIssue(rawFields(body));
 if(result.hold_reason)throw Error('Proposal held: '+result.hold_reason);
 return result.fields;
}
export function prepareProposal(event,kind='valid',{approvedBodySha256}={}){
 if(event){
  const i=event.issue;
  if(event.action==='replay')validateReplayTarget(i);
  else if(event.action==='deployment_replay')validateDeploymentReplayTarget(i,event.deploymentReplay);
  else if(event.action==='labeled'||event.action==='unlabeled'){
   const validTransition=(event.action==='labeled'&&event.label?.name==='planet:capability-approved')||
    (event.action==='unlabeled'&&event.label?.name==='planet:held');
   if(!validTransition||!process.env.EXPECTED_BOT||event.sender?.login!==process.env.EXPECTED_BOT)throw Error('Invalid capability approval event');
   if(!i||i.pull_request||i.state!=='open'||!Number.isSafeInteger(i.number)||i.number<1||typeof i.body!=='string')throw Error('Invalid issue event');
   if(event.action==='unlabeled'&&(!/^[a-f0-9]{64}$/.test(approvedBodySha256||'')||digest(i.body)!==approvedBodySha256))throw Error('Held-label removal event lacks matching live admission verification');
   if(event.action==='labeled'){
    const labels=Array.isArray(i.labels)?i.labels.map(label=>typeof label==='string'?label:label?.name):null;
    if(!labels||labels.some(label=>typeof label!=='string')||!labels.some(label=>label.toLowerCase()==='planet:capability-approved')||labels.some(label=>label.toLowerCase()==='planet:held'))throw Error('Invalid capability approval event');
   }
  }
  else if(!['opened','reopened'].includes(event.action)||!i||i.pull_request||i.state!=='open'||!Number.isSafeInteger(i.number)||i.number<1||typeof i.body!=='string')throw Error('Invalid issue event');
  if(i.body.length>MAX_RAW_BODY)reject('Proposal too long');
  for(const heading of ['Tipo de objeto','Alias del explorador','Nombre del objeto','Descripción creativa']){
   if(i.body.split(/\r?\n/).filter(l=>l.trim()==='### '+heading).length!==1)reject('Missing or repeated cosmic field');
  }
  if(/academyverso-(?:triage|factory):ready:/i.test(i.body))reject('Unexpected publication marker');
  // Reject hostile markup before normalization can hide it from moderation.
  if(/[<>\x60\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(i.body)||/https?:\/\/|www\.|@\w+\.\w+/i.test(i.body))reject('Unsafe raw proposal');
  const approval=event.action==='deployment_replay'?event.deploymentReplay?.approvedScope:null;
  const projection=approval?.projectionBody||null;
  let parsed;
  try{
   if(projection){
    if(typeof projection!=='string'||projection.length>MAX_RAW_BODY)throw Error('Approved static projection is invalid');
    for(const heading of ['Tipo de objeto','Alias del explorador','Nombre del objeto','Descripción creativa'])if(projection.split(/\r?\n/).filter(l=>l.trim()==='### '+heading).length!==1)throw Error('Approved static projection has malformed fields');
    const sourceFields=rawFields(i.body),projectedFields=rawFields(projection);
    for(const key of ['type','alias','name'])if(sourceFields[key]!==projectedFields[key])throw Error('Approved static projection changed source identity');
    parsed=prepareRawIssue(projectedFields);
   }else parsed=prepareRawIssue(rawFields(i.body));
  }catch(e){if(e instanceof ProposalRejected)throw e;reject(e.message)}
  return {source:'issue',issue_number:i.number,body_sha256:digest(i.body),...(parsed.fields||{}),hold_reason:parsed.hold_reason,...(event.action==='deployment_replay'?{deployment_replay:event.deploymentReplay,...(approval?{approved_scope:{kind:approval.kind||'static_visual_lore',capabilities:approval.capabilities,out_of_scope:approval.outOfScope,source_body_sha256:event.deploymentReplay.sourceBodySha256,approval_sha256:approval.fingerprint}}:{})}:{})};
 }
 const choices={valid:'fixture.json',unsupported:'fixture-negative.json',reject:'fixture-reject.json'};
 if(!Object.hasOwn(choices,kind))throw Error('Unknown fixture');
 const x=JSON.parse(readFileSync(new URL('./'+choices[kind],import.meta.url),'utf8'));
 return {source:'fixture',issue_number:0,body_sha256:null,...validate({...x,alias:x.alias||'QA'})};
}
export function prepareDeploymentReplay(authorization){
 if(!authorization||authorization.version!==1||!authorization.issue||!authorization.replay)throw Error('Deployment replay authorization snapshot is missing');
 return prepareProposal({action:'deployment_replay',issue:authorization.issue,deploymentReplay:authorization.replay});
}
export function prepareReplayProposal(rawNumber,issue){
 const number=parseReplayIssueNumber(rawNumber);
 if(issue?.number!==number)throw Error('Replay snapshot issue mismatch');
 return prepareProposal({action:'replay',issue});
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const eventName=process.env.GITHUB_EVENT_NAME;
 const replay=eventName==='workflow_dispatch'&&process.env.REPLAY_ISSUE_NUMBER;
 let event=eventName==='issues'?JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')):null;
 const output=line=>{if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,line+'\n')};
 let proposal;
 try{
  if(eventName==='workflow_dispatch'&&process.env.DEPLOYMENT_REPLAY_MODE==='true'){
   const authorization=JSON.parse(readFileSync('planet-input/replay/authorization.json','utf8'));
   proposal=prepareDeploymentReplay(authorization);
  }else if(replay){
   const issue=JSON.parse(readFileSync('planet-input/replay/issue.json','utf8'));
   proposal=prepareReplayProposal(process.env.REPLAY_ISSUE_NUMBER,issue);
  }else proposal=prepareProposal(event,process.env.FIXTURE||'valid',{approvedBodySha256:process.env.APPROVED_BODY_SHA256});
 }
 catch(e){
  if(!(e instanceof ProposalRejected))throw e;
  output('admission=reject');
  console.log('Proposal rejected at admission: '+e.message);
  process.exit(0);
 }
 mkdirSync('planet-input/proposal',{recursive:true});
 writeFileSync('planet-input/proposal/proposal.json',JSON.stringify(proposal,null,2)+'\n');
  output('admission='+(proposal.hold_reason?'hold':'accept'));
  if(proposal.hold_reason)output('hold_reason='+proposal.hold_reason);
}

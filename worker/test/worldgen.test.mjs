import test from 'node:test';
import assert from 'node:assert/strict';
import {fallbackWorldSpec} from '../../web/worlds/spec.mjs';
import {WORLD_SCHEMA,requestWorldSpec} from '../src/worldgen/foundry.mjs';
import {worldgenEnabled,generateWorldForIssue} from '../src/worldgen/service.mjs';
const base=fallbackWorldSpec({type:'planeta',issue_number:42,name:'Nebula',description:'Un océano con dos lunas'});
const env={FOUNDRY_ENDPOINT:'https://sample.openai.azure.com/openai/v1/chat/completions',FOUNDRY_DEPLOYMENT:'test-model',FOUNDRY_API_KEY:'not-a-real-key'};
const strictOutput=x=>({...x,scale:x.scale??null,features:x.features.map(f=>({...f,glow:f.glow??null,finish:f.finish??null}))});
const response=x=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(strictOutput(x))}}]}),{status:200});
test('strict output schema and server seed enforcement',async()=>{
 assert.equal(WORLD_SCHEMA.additionalProperties,false);
 let count=0;
 const mock=async(url,options)=>{
  count++;
  assert.equal(url,env.FOUNDRY_ENDPOINT);
  assert.equal(options.headers['api-key'],env.FOUNDRY_API_KEY);
  assert.equal(JSON.parse(options.body).response_format.json_schema.strict,true);
  return response({...base,seed:1});
 };
 const spec=await requestWorldSpec(env,'Ocean world',base,mock);
 assert.equal(spec.seed,base.seed);assert.equal(count,1);
});
test('strict schema requires every declared root and feature property and makes optionals nullable',()=>{
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 assert.deepEqual([...WORLD_SCHEMA.required].sort(),Object.keys(WORLD_SCHEMA.properties).sort());
 assert.deepEqual([...featureSchema.required].sort(),Object.keys(featureSchema.properties).sort());
 assert.deepEqual(WORLD_SCHEMA.properties.scale.type,['string','null']);
 assert.deepEqual(WORLD_SCHEMA.properties.scale.enum,['small','standard','large',null]);
 assert.deepEqual(featureSchema.properties.glow.type,['string','null']);
 assert.deepEqual(featureSchema.properties.glow.enum,['dawn','bioluminescent','multicolor',null]);
 assert.deepEqual(featureSchema.properties.finish.type,['string','null']);
 assert.deepEqual(featureSchema.properties.finish.enum,['gold',null]);
});

test('strict output schema permits only validated dawn glow on a ring',async()=>{
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 assert.deepEqual(featureSchema.properties.glow.enum,['dawn','bioluminescent','multicolor',null]);
 assert.ok(featureSchema.required.includes('glow'));
 const candidate={...base,features:[...base.features,{kind:'ring',count:1,glow:'dawn'}]};
 const spec=await requestWorldSpec(env,'golden ring at dawn',base,async()=>response(candidate));
 assert.deepEqual(spec.features.at(-1),{kind:'ring',count:1,glow:'dawn',finish:null});
});

test('strict output schema permits only the gold finish on a ring',async()=>{
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 assert.deepEqual(featureSchema.properties.finish.enum,['gold',null]);
 assert.ok(featureSchema.required.includes('finish'));
 const candidate={...base,palette:{...base.palette,secondary:'#D4AF37'},features:[...base.features,{kind:'ring',count:1,finish:'gold'}]};
 const spec=await requestWorldSpec(env,'a gold ring',base,async()=>response(candidate));
 assert.deepEqual(spec.features.at(-1),{kind:'ring',count:1,glow:null,finish:'gold'});
});
test('strict output admits bioluminescent forests and multicolor auroras but rejects non-renderable placements',async()=>{
 const candidate={...base,features:[...base.features,{kind:'forest',count:2,glow:'bioluminescent'},{kind:'aurora',count:1,glow:'multicolor'}]};
 const spec=await requestWorldSpec(env,'Bioluminescent forests and multicolor auroras',base,async()=>response(candidate));
 assert.deepEqual(spec.features.slice(-2),[
  {kind:'forest',count:2,glow:'bioluminescent',finish:null},
  {kind:'aurora',count:1,glow:'multicolor',finish:null}
 ]);
 const invalid={...base,features:[...base.features,{kind:'forest',count:2,glow:'multicolor'}]};
 await assert.rejects(requestWorldSpec(env,'unsupported forest effect',base,async()=>response(invalid)),/Invalid feature glow/i);
 const misplaced={...base,features:[...base.features,{kind:'abandoned_planets',count:2}]};
 await assert.rejects(requestWorldSpec(env,'abandoned planets',base,async()=>response(misplaced)),/black-hole archetype/i);
});
test('strict output permits bounded abandoned planets only as a black-hole visual feature',async()=>{
 const blackHole=fallbackWorldSpec({type:'agujero-negro',issue_number:124,name:'Singularidad 404',description:'Planetas abandonados y un agente autónomo escapado'});
 const candidate={...blackHole,features:[{kind:'ring',count:3},{kind:'abandoned_planets',count:2}]};
 const spec=await requestWorldSpec(env,'abandoned planets around a black hole',blackHole,async()=>response(candidate));
 assert.deepEqual(spec.features.at(-1),{kind:'abandoned_planets',count:2,glow:null,finish:null});
 await assert.rejects(requestWorldSpec(env,'too many abandoned planets',blackHole,async()=>response({...candidate,features:[...candidate.features.slice(0,-1),{kind:'abandoned_planets',count:5}]})),/Invalid feature/i);
});
test('issue 120 and 124 fallback specs encode only the bounded visuals the renderer supports',()=>{
 const pochyena=fallbackWorldSpec({type:'planeta',issue_number:120,name:'Pochyena',description:'Bosques bioluminiscentes, auroras multicolores, cristales que almacenan la luz de tres lunas y ciudades que levitan'});
 assert.deepEqual(pochyena.features.find(f=>f.kind==='forest'),{kind:'forest',count:2,glow:'bioluminescent'});
 assert.deepEqual(pochyena.features.find(f=>f.kind==='aurora'),{kind:'aurora',count:1,glow:'multicolor'});
 assert.deepEqual(pochyena.features.find(f=>f.kind==='moon'),{kind:'moon',count:3});
 const singularidad=fallbackWorldSpec({type:'agujero-negro',issue_number:124,name:'Singularidad 404',description:'Planetas abandonados que parecen diseñados por un agente autónomo escapado'});
 assert.equal(singularidad.archetype,'black_hole');
 assert.deepEqual(singularidad.features.find(f=>f.kind==='abandoned_planets'),{kind:'abandoned_planets',count:2});
 assert.deepEqual(Object.keys(singularidad),['schemaVersion','seed','archetype','scale','palette','features','atmosphere','animation']);
});
test('strict output supports only static black-hole narrative motifs',async()=>{
 const blackHole=fallbackWorldSpec({type:'agujero-negro',issue_number:182,name:'Singularidad 404',description:'Absorbe datos, genera ecosistemas y un agente autónomo escapó de sus instrucciones'});
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 for(const kind of ['information_streams','static_ecosystems','escaped_agent_trace'])assert.ok(featureSchema.properties.kind.enum.includes(kind));
 const motifs=[{kind:'information_streams',count:3},{kind:'static_ecosystems',count:2},{kind:'escaped_agent_trace',count:1}];
 const spec=await requestWorldSpec(env,'static visual motifs',blackHole,async()=>response({...blackHole,features:motifs}));
 assert.deepEqual(spec.features,motifs.map(f=>({...f,glow:null,finish:null})));
 await assert.rejects(requestWorldSpec(env,'motif on a planet',base,async()=>response({...base,features:[...base.features,motifs[0]]})),/black-hole archetype/i);
 await assert.rejects(requestWorldSpec(env,'out-of-range motif',blackHole,async()=>response({...blackHole,features:[{kind:'static_ecosystems',count:5}]})),/invalid feature/i);
 await assert.rejects(requestWorldSpec(env,'autonomous execution',blackHole,async()=>response({...blackHole,features:[{kind:'execute_instructions',count:1}]})),/invalid feature/i);
});
test('strict output rejects a gold ring when the shared secondary palette is not gold',async()=>{
 const candidate={...base,features:[...base.features,{kind:'ring',count:1,finish:'gold'}]};
 await assert.rejects(requestWorldSpec(env,'a gold ring',base,async()=>response(candidate)),/gold ring palette/i);
});
test('strict output schema admits only the declared luminous crystal feature',async()=>{
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 assert.ok(featureSchema.properties.kind.enum.includes('crystal'));
 const candidate={...base,features:[...base.features,{kind:'crystal',count:3}]};
 const spec=await requestWorldSpec(env,'luminous crystals',base,async()=>response(candidate));
 assert.deepEqual(spec.features.at(-1),{kind:'crystal',count:3,glow:null,finish:null});
 const invalid={...base,features:[...base.features,{kind:'script',count:1}]};
 await assert.rejects(requestWorldSpec(env,'unsupported feature',base,async()=>response(invalid)));
});
test('strict output accepts fixed-density honeycomb only once on planetary archetypes',async()=>{
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 assert.ok(featureSchema.properties.kind.enum.includes('honeycomb'));
 const candidate={...base,features:[{kind:'moon',count:2},{kind:'honeycomb',count:1}]};
 const spec=await requestWorldSpec(env,'amber planet with two moons and honeycomb',base,async()=>response(candidate));
 assert.deepEqual(spec.features,[
  {kind:'moon',count:2,glow:null,finish:null},
  {kind:'honeycomb',count:1,glow:null,finish:null}
 ]);
 await assert.rejects(requestWorldSpec(env,'custom honeycomb density',base,async()=>response({...candidate,features:[{kind:'honeycomb',count:2}]})),/Honeycomb/i);
 const moon=fallbackWorldSpec({type:'luna',issue_number:9,name:'Moon',description:'Lunar craters'});
 await assert.rejects(requestWorldSpec(env,'honeycomb on a moon',moon,async()=>response({...moon,features:[{kind:'honeycomb',count:1}]})),/Honeycomb/i);
});

test('honeycomb prompt specifies its fixed low density and secondary palette color',async()=>{
 let prompt='';
 await requestWorldSpec(env,'amber planet with honeycomb',base,async(_url,options)=>{
  prompt=JSON.parse(options.body).messages[0].content;
  return response(base);
 });
 assert.match(prompt,/honeycomb only on planetary archetypes.*fixed low-density/i);
 assert.match(prompt,/colored with palette\.secondary/i);
});
test('strict output admits only the paired static surface features on planets',async()=>{
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 assert.ok(featureSchema.properties.kind.enum.includes('holographic-surface'));
 assert.ok(featureSchema.properties.kind.enum.includes('translucent-surface'));
 const paired={...base,features:[{kind:'holographic-surface',count:1},{kind:'translucent-surface',count:1}]};
 const spec=await requestWorldSpec(env,'static holographic translucent surface',base,async()=>response(paired));
 assert.deepEqual(spec.features,[
  {kind:'holographic-surface',count:1,glow:null,finish:null},
  {kind:'translucent-surface',count:1,glow:null,finish:null}
 ]);
 await assert.rejects(requestWorldSpec(env,'partial surface',base,async()=>response({...paired,features:paired.features.slice(0,1)})),/paired entry/i);
 const moon=fallbackWorldSpec({type:'luna',issue_number:9,name:'Moon',description:'Lunar craters'});
 await assert.rejects(requestWorldSpec(env,'surface on moon',moon,async()=>response({...moon,features:paired.features})),/planetary archetype/i);
 await assert.rejects(requestWorldSpec(env,'custom surface density',base,async()=>response({...paired,features:paired.features.map(f=>({...f,density:30}))})),/Invalid feature/i);
});
test('strict planner prompt documents the fixed paired surface appearance and scope',async()=>{
 let prompt='';
 await requestWorldSpec(env,'holographic translucent planet',base,async(_url,options)=>{
  prompt=JSON.parse(options.body).messages[0].content;
  return response(base);
 });
 assert.match(prompt,/holographic-surface plus translucent-surface together only on terrestrial, ocean, volcanic, or ice/i);
 assert.match(prompt,/Never return only one of this pair/i);
 assert.match(prompt,/fixed renderer opacity/i);
});
test('strict output schema admits only bounded optional scale values',async()=>{
 assert.deepEqual(WORLD_SCHEMA.properties.scale.enum,['small','standard','large',null]);
 assert.ok(WORLD_SCHEMA.required.includes('scale'));
 const candidate={...base,scale:'large'};
 assert.equal((await requestWorldSpec(env,'large planet',base,async()=>response(candidate))).scale,'large');
 await assert.rejects(requestWorldSpec(env,'unsupported scale',base,async()=>response({...base,scale:'enormous'})));
});
test('reject unsafe extra fields and unsupported object types',async()=>{
 const unsafe={...base,sourceCode:'alert(1)'};
 await assert.rejects(requestWorldSpec(env,'Dangerous',base,async()=>response(unsafe)));
 const moon=fallbackWorldSpec({type:'luna',issue_number:9,name:'Moon',description:'Lunar craters'});
 await assert.rejects(requestWorldSpec(env,'Invalid',moon,async()=>response({...moon,archetype:'ocean'})));
});
test('unapproved endpoints and no credentials are rejected',async()=>{
 await assert.rejects(requestWorldSpec({...env,FOUNDRY_ENDPOINT:'https://example.com/openai/v1/chat/completions'},'Text',base,async()=>response(base)));
 await assert.rejects(requestWorldSpec({...env,FOUNDRY_API_KEY:''},'Text',base,async()=>response(base)));
});
test('off by default; never touches D1 on a disabled generation',async()=>{
 assert.equal(worldgenEnabled({}),false);
 const result=await generateWorldForIssue({},{number:42},{type:'planeta',name:'N',description:'A'});
 assert.deepEqual(result,{status:'disabled'});
});
test('fallback is persisted if the external model fails; ingestion remains successful',async()=>{
 const calls=[];
 const DB={prepare(sql){return {bind(...params){return {async run(){calls.push({sql,params});return {meta:{changes:1}}}}}}}};
 const res=await generateWorldForIssue({...env,DB,WORLDGEN_ENABLED:'true'},{number:42},{type:'planeta',name:'N',description:'Luna y océano'},async()=>new Response('offline',{status:503}));
 assert.equal(res.status,'fallback');
 assert.equal(calls.filter(x=>x.sql.includes('INSERT INTO world_revisions')).length,1);
 assert.ok(calls.some(x=>x.sql.includes('INSERT INTO rates')));
 assert.ok(JSON.parse(calls[0].params[0]).features.length>0);
});

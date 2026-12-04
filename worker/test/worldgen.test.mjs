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
 assert.deepEqual(featureSchema.properties.glow.enum,['dawn',null]);
 assert.deepEqual(featureSchema.properties.finish.type,['string','null']);
 assert.deepEqual(featureSchema.properties.finish.enum,['gold',null]);
});

test('strict output schema permits only validated dawn glow on a ring',async()=>{
 const featureSchema=WORLD_SCHEMA.properties.features.items;
 assert.deepEqual(featureSchema.properties.glow.enum,['dawn',null]);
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

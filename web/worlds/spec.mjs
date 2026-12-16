// WorldSpecV1: deterministic, declarative, no generated code or external asset URLs.
export const TYPES=['planeta','estrella','luna','agujero-negro','estacion','asteroide'];
export const FEATURES=['ocean','volcano','floating_city','moon','dome','ring','craters','satellite','aurora','forest','crystal','abandoned_planets','information_streams','static_ecosystems','escaped_agent_trace','honeycomb','holographic-surface','translucent-surface'];
export const ARCHETYPES=['terrestrial','ocean','volcanic','ice','star','moon','station','asteroid','black_hole'];
const SCALES=['small','standard','large'];
// Features each archetype actually draws in web/worlds/builder.mjs. validateWorldSpec stays permissive for legacy
// objects; new factory specs must stay inside this table so an accepted capability is never silently dropped.
const PLANETARY_RENDERED=Object.freeze(['ocean','volcano','floating_city','moon','dome','ring','craters','satellite','aurora','forest','crystal','honeycomb','holographic-surface','translucent-surface']);
export const RENDERED_FEATURES=Object.freeze({
 terrestrial:PLANETARY_RENDERED,ocean:PLANETARY_RENDERED,volcanic:PLANETARY_RENDERED,ice:PLANETARY_RENDERED,
 moon:Object.freeze(PLANETARY_RENDERED.filter(kind=>kind!=='honeycomb'&&kind!=='holographic-surface'&&kind!=='translucent-surface')),
 asteroid:Object.freeze(['craters','crystal','ring']),
 station:Object.freeze(['satellite']),
 black_hole:Object.freeze(['ring','abandoned_planets','information_streams','static_ecosystems','escaped_agent_trace']),
 star:Object.freeze([])
});
export const unrenderedFeatures=spec=>(spec?.features||[]).map(f=>f?.kind).filter(kind=>!(RENDERED_FEATURES[spec?.archetype]||[]).includes(kind));
const HEX=/^#[0-9a-fA-F]{6}$/;
const GOLD='#D4AF37';
const plain=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const requestedCount=(description,unit,fallback)=>{
 const words={4:'4|cuatro|four',3:'3|tres|three',2:'2|dos|two',1:'1|un|una|uno|one'};
 for(const [count,forms] of Object.entries(words))if(new RegExp(`\\b(?:${forms})\\s+(?:${unit})\\b`).test(description))return Number(count);
 return fallback;
};
export function numberHash(input){let h=2166136261;for(const c of String(input)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
const palettes=[['#277FBA','#B57FF5','#4AD6F0'],['#4F9D96','#8FCBFF','#F5A5CA'],['#B76D6E','#F2C486','#E18D6F'],['#758BCC','#EAA1F8','#79F2DD'],['#A7B3C9','#F5D38B','#FA86B4'],['#6A9FC5','#B2DBEE','#DB9CF6']];
export function fallbackWorldSpec(obj){
 const type=TYPES.includes(obj?.type)?obj.type:'planeta',description=plain(obj?.description);
 const scale=/\b(gigante|enorme|colosal|giant|huge|massive)\b/.test(description)?'large':/\b(pequeno|pequena|diminuto|diminuta|small|tiny|miniatura)\b/.test(description)?'small':'standard';
 const seed=numberHash(String(obj?.issue_number??0)+'|'+String(obj?.name??'')+'|'+type),p=palettes[seed%palettes.length],features=[];
 const add=(kind,yes,count=1)=>{if(yes&&!features.some(f=>f.kind===kind))features.push({kind,count})};
 add('ocean',/oceano|mar|agua|acuatic|ocean/.test(description));
 add('volcano',/volcan|lava|erupc|fuego/.test(description),/tres volcan|3 volcan/.test(description)?3:1);
 add('floating_city',/ciudad|rascaciel|colonia|metropol|edifici|avenida|city/.test(description),/ciudades|multiple|varias/.test(description)?2:1);
 add('moon',/luna|satelite natural|moon/.test(description),requestedCount(description,'lunas?|moons?',1));
 add('dome',/cupula|domo|invernadero|dome/.test(description),2);
 const hasRing=/anillo|ring/.test(description);
 const ringGlow=hasRing&&/brilla|brillante|glow|luminous/.test(description)&&/amanecer|alba|dawn|sunrise/.test(description);
 const ringFinish=hasRing&&/dorado|dorada|oro|golden|gold/.test(description);
 if(hasRing&&!features.some(f=>f.kind==='ring'))features.push({kind:'ring',count:1,...(ringFinish?{finish:'gold'}:{}),...(ringGlow?{glow:'dawn'}:{})});
 const craterCount=requestedCount(description,'(?:impact\\s+)?crater(?:es|s)?',3);
 add('craters',/crater|meteorito/.test(description),craterCount);
 add('satellite',/nave|dron|orbital|antena/.test(description),2);
 add('aurora',/aurora|atmosfera violeta|neon/.test(description));
 const aurora=features.find(f=>f.kind==='aurora');
 if(aurora&&/auroras? multicolores?|multicolor(?:ed)? auroras?/.test(description))aurora.glow='multicolor';
 const bioluminescentForest=/bioluminiscen|bioluminescen/.test(description);
 add('forest',/bosque|vegetacion|selva|arbol/.test(description),2);
 const forest=features.find(f=>f.kind==='forest');
 if(forest&&bioluminescentForest)forest.glow='bioluminescent';
 add('crystal',/cristal|crystal/.test(description),/cristales|crystals/.test(description)?3:1);
 add('honeycomb',type==='planeta'&&/panal|honeycomb|hexagon/.test(description));
 if(/holograf|holo/.test(description)&&/translucid|translucent/.test(description))features.push({kind:'holographic-surface',count:1},{kind:'translucent-surface',count:1});
 if(type==='planeta'&&!features.length)features.push({kind:'ocean',count:1},{kind:'moon',count:1});
 if(type==='luna'&&!features.length)features.push({kind:'craters',count:4});
 if(type==='estacion'&&!features.length)features.push({kind:'satellite',count:2});
 if(type==='agujero-negro'){
  features.splice(0,features.length,{kind:'ring',count:3});
  if(/planetas? abandonad|abandoned planets?|abandoned worlds?/.test(description))features.push({kind:'abandoned_planets',count:requestedCount(description,'(?:abandonad[oa]s?\\s+)?(?:planetas?|worlds?)',2)});
  if(/(?:absorb|devor|ingest).{0,80}(?:informaci|dato|information|data)|(?:informaci|dato|information|data).{0,80}(?:absorb|devor|ingest)/.test(description))features.push({kind:'information_streams',count:3});
  if(/ecosistem|ecosystem/.test(description))features.push({kind:'static_ecosystems',count:requestedCount(description,'ecosistemas?|ecosystems?',2)});
  if(/agente autonomo|autonomous agent/.test(description)&&/escap|instruccion/.test(description))features.push({kind:'escaped_agent_trace',count:1});
 }
 if(type==='estrella')features.splice(0,features.length,{kind:'aurora',count:1});
 const archetype=type==='planeta'?(/hielo|glaciar|nieve/.test(description)?'ice':features.some(f=>f.kind==='volcano')?'volcanic':features.some(f=>f.kind==='ocean')?'ocean':'terrestrial'):({estrella:'star',luna:'moon',estacion:'station',asteroide:'asteroid','agujero-negro':'black_hole'})[type];
 const amberHoneycomb=features.some(f=>f.kind==='honeycomb')&&/ambar|amber/.test(description);
 const primary=/turquesa|turquoise/.test(description)?'#34BDB8':/rojo|carmesi/.test(description)?'#DB626E':/verde|bosque/.test(description)?'#58B58C':amberHoneycomb?'#D49A36':p[0];
 const secondary=ringFinish?GOLD:amberHoneycomb?'#F3C66A':p[1];
 const emissive=/cristal|crystal/.test(description)&&/luminos|luminous/.test(description)?'#B07CFF':p[2];
 const atmosphereColor=/violeta|violet|purple/.test(description)?'#8561D7':secondary;
 return {schemaVersion:1,seed,archetype,scale,palette:{primary,secondary,emissive},features:features.slice(0,12),atmosphere:{color:atmosphereColor,intensity:type==='planeta'?0.45:0.25},animation:'static'};
}
export function validateWorldSpec(value){
 const x=typeof value==='string'?JSON.parse(value):value;
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('WorldSpec must be an object');
 if(Object.keys(x).some(k=>!['schemaVersion','seed','archetype','scale','palette','features','atmosphere','animation'].includes(k)))throw Error('Unknown WorldSpec field');
 if(x.schemaVersion!==1||!Number.isSafeInteger(x.seed)||x.seed<0||x.seed>4294967295||!ARCHETYPES.includes(x.archetype))throw Error('Invalid metadata');
 if(x.scale!==undefined&&x.scale!==null&&!SCALES.includes(x.scale))throw Error('Invalid scale');
 if(!x.palette||Object.keys(x.palette).some(k=>!['primary','secondary','emissive'].includes(k))||!['primary','secondary','emissive'].every(k=>HEX.test(x.palette[k])))throw Error('Invalid palette');
 if(!Array.isArray(x.features)||x.features.length>12)throw Error('Invalid feature array');
 const surfaceFeatures=x.features.filter(f=>f?.kind==='holographic-surface'||f?.kind==='translucent-surface');
 if(surfaceFeatures.length&&(surfaceFeatures.length!==2||!surfaceFeatures.some(f=>f.kind==='holographic-surface'&&f.count===1)||!surfaceFeatures.some(f=>f.kind==='translucent-surface'&&f.count===1)||!['terrestrial','ocean','volcanic','ice'].includes(x.archetype)))throw Error('Holographic and translucent surfaces require one paired entry on a planetary archetype');
 if(x.features.filter(f=>f?.kind==='honeycomb').length>1)throw Error('Honeycomb allows one feature entry');
 if(x.features.some(f=>f?.kind==='ring'&&f.finish==='gold')&&x.palette.secondary.toUpperCase()!==GOLD)throw Error('Invalid gold ring palette');
 // A ring may opt into a dawn halo; keep all render effects finite and explicit.
 for(const f of x.features){
  const keys=['kind','count','glow','finish'];
  if(!f||Object.keys(f).some(k=>!keys.includes(k))||!FEATURES.includes(f.kind)||!Number.isInteger(f.count)||f.count<1||f.count>4)throw Error('Invalid feature');
  if(Object.hasOwn(f,'glow')&&f.glow!==null&&!((f.kind==='ring'&&f.glow==='dawn')||(f.kind==='forest'&&f.glow==='bioluminescent')||(f.kind==='aurora'&&f.glow==='multicolor')))throw Error('Invalid feature glow');
  if(Object.hasOwn(f,'finish')&&f.finish!==null&&(f.kind!=='ring'||f.finish!=='gold'))throw Error('Invalid feature finish');
  if(f.kind==='honeycomb'&&(f.count!==1||!['terrestrial','ocean','volcanic','ice'].includes(x.archetype)))throw Error('Honeycomb requires one feature on a planetary archetype');
  if(f.kind==='abandoned_planets'&&x.archetype!=='black_hole')throw Error('Abandoned planets require a black-hole archetype');
  if(['information_streams','static_ecosystems','escaped_agent_trace'].includes(f.kind)&&x.archetype!=='black_hole')throw Error('Narrative visuals require a black-hole archetype');
 }
 if(!x.atmosphere||Object.keys(x.atmosphere).some(k=>!['color','intensity'].includes(k))||!HEX.test(x.atmosphere.color)||!Number.isFinite(x.atmosphere.intensity)||x.atmosphere.intensity<0||x.atmosphere.intensity>1)throw Error('Invalid atmosphere');
 if(!['slow-orbit','static'].includes(x.animation))throw Error('Invalid animation');
 return x;
}
export function resolvedWorldSpec(obj){
 try{if(obj?.world_spec)return {spec:validateWorldSpec(obj.world_spec),source:'persisted'}}catch(_){}
 return {spec:fallbackWorldSpec(obj),source:'fallback'};
}

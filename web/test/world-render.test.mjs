import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {buildWorld} from '../worlds/builder.mjs';
import {fallbackWorldSpec,resolvedWorldSpec} from '../worlds/spec.mjs';
import {advanceWorldMotion} from '../worlds/animation.mjs';

const cases=[
 ['planeta','Planeta océano con tres lunas, dos ciudades flotantes, volcanes y cúpulas'],
 ['estrella','Estrella azul enorme y luminosa'],
 ['luna','Luna rocosa con cráteres de impacto'],
 ['agujero-negro','Agujero negro con anillos luminosos'],
 ['estacion','Estación espacial con paneles solares, antenas y drones'],
 ['asteroide','Asteroide irregular de hielo y roca']
];
const object=(type,description,index=1)=>({type,name:'Ensayo '+type,issue_number:index,description});
const stats=(group)=>{
 const stats={meshes:0,triangles:0,points:0};
 group.traverse(x=>{
  if(x.isMesh){
   stats.meshes++;
   const geometry=x.geometry;
   if(geometry.index)stats.triangles+=geometry.index.count/3;
   else stats.triangles+=geometry.getAttribute('position')?.count/3||0;
  }
  if(x.isPoints)stats.points+=x.geometry.getAttribute('position')?.count||0;
 });
 return stats;
};
test('all six archetypes produce independent nonempty selectable Three.js scenes',()=>{
 const snapshots=[];
 for(const [i,[type,description]] of cases.entries()){
  const world=object(type,description,i+1);
  const spec=fallbackWorldSpec(world);
  const scene=buildWorld(THREE,world,spec);
  assert.ok(scene.group instanceof THREE.Group);
  assert.ok(scene.size>=3);
  assert.ok(scene.clickables.length>=1);
  assert.ok(scene.clickables.every(mesh=>mesh.isMesh));
  snapshots.push({type,...stats(scene.group)});
 }
 assert.ok(new Set(snapshots.map(s=>s.meshes+'-'+Math.round(s.triangles))).size>=5);
});
test('a simple star without a declared ring does not render an extra torus',()=>{
 const o=object('estrella','Una estrella circular',113),spec=fallbackWorldSpec(o);
 assert.ok(!spec.features.some(f=>f.kind==='ring'));
 const {group}=buildWorld(THREE,o,spec),rings=[];
 group.traverse(x=>{if(x.isMesh&&x.geometry.type==='TorusGeometry')rings.push(x)});
 assert.equal(rings.length,0);
});
test('description creates selectable cities, volcanoes and domes, not just recolored spheres',()=>{
 const o=object('planeta','Planeta con ciudades flotantes, volcanes, cúpulas y tres lunas',25);
 const {group,clickables}=buildWorld(THREE,o,fallbackWorldSpec(o));
 const kinds=new Set(clickables.map(m=>m.userData.poi?.kind).filter(Boolean));
 assert.deepEqual([...kinds].sort(),['dome','floating_city','volcano']);
 assert.ok(stats(group).meshes>10);
});
test('low quality cuts triangle budget without hiding essential POIs',()=>{
 const o=object('planeta','Planeta oceánico con una ciudad flotante',15),spec=fallbackWorldSpec(o);
 const low=buildWorld(THREE,o,spec,null,'low');
 const high=buildWorld(THREE,o,spec,null,'high');
 assert.ok(stats(low.group).triangles<stats(high.group).triangles);
 assert.deepEqual(new Set(low.clickables.map(x=>x.userData.poi?.kind).filter(Boolean)),new Set(high.clickables.map(x=>x.userData.poi?.kind).filter(Boolean)));
});

test('persisted factory WorldSpec drives actual geometry instead of description heuristics',()=>{
 const o=object('planeta','Un planeta tranquilo sin detalles',81);
 const stored={...fallbackWorldSpec(o),features:[{kind:'floating_city',count:1},{kind:'moon',count:3}],palette:{primary:'#123456',secondary:'#FABC12',emissive:'#654321'}};
 const persisted={...o,world_spec:JSON.stringify(stored),world_status:'ready',world_version:1};
 const resolved=resolvedWorldSpec(persisted);assert.equal(resolved.source,'persisted');assert.deepEqual(resolved.spec,stored);
 const actual=buildWorld(THREE,persisted,resolved.spec),legacy=buildWorld(THREE,o,fallbackWorldSpec(o));
 assert.ok(actual.clickables.some(x=>x.userData.poi?.kind==='floating_city'));
 assert.ok(!legacy.clickables.some(x=>x.userData.poi?.kind==='floating_city'));
 assert.ok(stats(actual.group).meshes>stats(legacy.group).meshes);
});

test('a dawn ring glow is limited to the dawn phase and uses the shared secondary palette',()=>{
 const o=object('planeta','Planeta oceánico con un anillo dorado que brilla al amanecer',130);
 const spec=fallbackWorldSpec(o),ring=spec.features.find(f=>f.kind==='ring');
 assert.equal(ring.glow,'dawn');
 assert.equal(spec.palette.secondary,'#D4AF37');
 const {group}=buildWorld(THREE,o,spec);
 const rings=[];group.traverse(x=>{if(x.isMesh&&x.geometry.type==='TorusGeometry')rings.push(x)});
 assert.equal(rings.length,2);
 assert.ok(rings.some(x=>x.material.opacity>.5&&x.material.color.getHexString()===spec.palette.secondary.slice(1).toLowerCase()));
 const [aura]=group.userData.dawnGlows;
 assert.equal(aura.material.opacity,0);
 const world={animation:'static',group};
 advanceWorldMotion(world,6000);
 assert.ok(aura.material.opacity>0);
 advanceWorldMotion(world,30000);
 assert.equal(aura.material.opacity,0);
});

test('black hole accretion rings use the shared secondary palette',()=>{
 const o=object('agujero-negro','A black hole with three accretion rings',112);
 const spec={...fallbackWorldSpec(o),palette:{primary:'#123456',secondary:'#FABC12',emissive:'#654321'}};
 const {group}=buildWorld(THREE,o,spec);
 const rings=[];group.traverse(x=>{if(x.isMesh&&x.geometry.type==='TorusGeometry')rings.push(x)});
 assert.equal(rings.length,3);
 assert.ok(rings.every(x=>x.material.color.getHexString()===spec.palette.secondary.slice(1).toLowerCase()));
});

test('issue 131 keeps its requested ocean, moon and ring while the declared animation reaches the renderer',()=>{
 const o=object('planeta','Planeta oceánico con una luna plateada y un anillo dorado',131);
 const spec=fallbackWorldSpec(o),features=new Set(spec.features.map(f=>f.kind));
 assert.ok(features.has('ocean'));
 assert.ok(features.has('moon'));
 assert.ok(features.has('ring'));
 assert.equal(spec.palette.secondary,'#D4AF37');
 assert.equal(spec.features.find(f=>f.kind==='ring').finish,'gold');
 assert.equal(spec.animation,'static');
 const {group,clickables}=buildWorld(THREE,o,spec);
 assert.equal(group.userData.animation,spec.animation);
 const ring=[];group.traverse(x=>{if(x.isMesh&&x.geometry.type==='TorusGeometry')ring.push(x)});
 assert.equal(ring.length,1);
 assert.equal(ring[0].material.color.getHexString(),spec.palette.secondary.slice(1).toLowerCase());
 assert.equal(clickables.length,2);
 const seaPalette=new THREE.Color(spec.palette.primary),surfaceColors=[];
 group.traverse(mesh=>{const colors=mesh.geometry?.getAttribute?.('color');if(colors)for(let i=0;i<colors.count;i++)surfaceColors.push([colors.getX(i),colors.getY(i),colors.getZ(i)])});
 assert.ok(surfaceColors.some(([r,g,b])=>Math.abs(r-seaPalette.r)<1e-6&&Math.abs(g-seaPalette.g)<1e-6&&Math.abs(b-seaPalette.b)<1e-6));
});

test('ocean surfaces use the validated WorldSpec primary palette',()=>{
 const o=object('planeta','A violet ocean world',150);
 const spec={...fallbackWorldSpec(o),archetype:'ocean',features:[{kind:'ocean',count:1}],palette:{primary:'#7B5BC9',secondary:'#A1B2C3',emissive:'#D4E5F6'}};
 const {group}=buildWorld(THREE,o,spec),violet=new THREE.Color(spec.palette.primary),surfaceColors=[];
 group.traverse(mesh=>{
  const colors=mesh.geometry?.getAttribute?.('color');
  if(colors)for(let i=0;i<colors.count;i++)surfaceColors.push([colors.getX(i),colors.getY(i),colors.getZ(i)]);
 });
 assert.ok(surfaceColors.some(([r,g,b])=>Math.abs(r-violet.r)<1e-6&&Math.abs(g-violet.g)<1e-6&&Math.abs(b-violet.b)<1e-6));
});

test('slow-orbit animates and static WorldSpec remains still',()=>{
 const spinning={group:{rotation:{y:0},position:{y:0}},animation:'slow-orbit',baseY:3,phase:0};
 advanceWorldMotion(spinning,0);
 assert.equal(spinning.group.rotation.y,.0025);
 assert.equal(spinning.group.position.y,3);

 const still={group:{rotation:{y:0},position:{y:3}},animation:'static',baseY:3,phase:0};
 advanceWorldMotion(still,500);
 assert.equal(still.group.rotation.y,0);
 assert.equal(still.group.position.y,3);
});

test('issue 133 fallback and renderer preserve turquoise oceans, violet atmosphere and luminous crystals',()=>{
 const o=object('planeta','Un planeta oceánico turquesa con ciudades flotantes, dos lunas plateadas y un anillo dorado que brilla al amanecer. Su atmósfera violeta contiene auroras y cristales luminosos.',133);
 const spec=fallbackWorldSpec(o),features=new Map(spec.features.map(f=>[f.kind,f]));
 assert.equal(spec.archetype,'ocean');
 assert.ok(features.has('ocean'));
 assert.equal(features.get('floating_city').count,2);
 assert.equal(features.get('moon').count,2);
 assert.deepEqual(features.get('ring'),{kind:'ring',count:1,finish:'gold',glow:'dawn'});
 assert.ok(features.has('aurora'));
 assert.equal(features.get('crystal').count,3);
 assert.equal(spec.palette.primary,'#34BDB8');
 assert.equal(spec.palette.secondary,'#D4AF37');
 assert.equal(spec.atmosphere.color,'#8561D7');
 const {group,clickables}=buildWorld(THREE,o,spec),crystals=[],moons=[],surfaceColors=[];
 group.traverse(mesh=>{
  if(mesh.isMesh&&mesh.geometry.type==='OctahedronGeometry')crystals.push(mesh);
  if(mesh.isMesh&&mesh.geometry.type==='SphereGeometry'&&mesh.material.color?.getHexString()==='b8c8e2')moons.push(mesh);
  const colors=mesh.geometry?.getAttribute?.('color');
  if(colors)for(let i=0;i<colors.count;i++)surfaceColors.push([colors.getX(i),colors.getY(i),colors.getZ(i)]);
 });
 assert.equal(crystals.length,3);
 assert.ok(crystals.every(mesh=>mesh.material.emissive.getHexString()==='b07cff'));
 assert.equal(moons.length,2);
 assert.equal(clickables.filter(mesh=>mesh.userData.poi?.kind==='floating_city').length,2);
 const turquoise=new THREE.Color(spec.palette.primary);
 assert.ok(surfaceColors.some(([r,g,b])=>Math.abs(r-turquoise.r)<1e-6&&Math.abs(g-turquoise.g)<1e-6&&Math.abs(b-turquoise.b)<1e-6));
 const missionWorld=buildWorld(THREE,o,spec,{id:'vice-nebula'}).group,missionSurfaceColors=[];
 missionWorld.traverse(mesh=>{
  const colors=mesh.geometry?.getAttribute?.('color');
  if(colors)for(let i=0;i<colors.count;i++)missionSurfaceColors.push([colors.getX(i),colors.getY(i),colors.getZ(i)]);
 });
 assert.ok(missionSurfaceColors.some(([r,g,b])=>Math.abs(r-turquoise.r)<1e-6&&Math.abs(g-turquoise.g)<1e-6&&Math.abs(b-turquoise.b)<1e-6));
 const violetGlow=[];
 group.traverse(mesh=>{if(mesh.isMesh&&mesh.material.color?.getHexString()==='8561d7')violetGlow.push(mesh)});
 assert.ok(violetGlow.length>0);
});

test('WorldSpec scale changes the deterministic body size and crater count renders on rocky worlds',()=>{
 const o=object('planeta','A giant rocky planet with four impact craters',134);
 const spec=fallbackWorldSpec(o),base=buildWorld(THREE,o,{...spec,scale:'standard'});
 const large=buildWorld(THREE,o,{...spec,scale:'large'});
 const craters=[];
 large.group.traverse(mesh=>{if(mesh.isMesh&&mesh.userData.poi?.kind==='craters')craters.push(mesh)});
 assert.equal(spec.features.find(f=>f.kind==='craters').count,4);
 assert.equal(large.size,base.size*1.5);
 assert.equal(craters.length,4);
});

test('honeycomb is a deterministic static sphere-wide decoration and preserves moons',()=>{
 const o=object('planeta','Planeta ámbar con dos lunas y un panal de hexágonos',191);
 const spec=fallbackWorldSpec(o),first=buildWorld(THREE,o,spec),second=buildWorld(THREE,o,spec);
 const lines=[],moons=[];
 first.group.traverse(mesh=>{
  if(mesh.isLineSegments&&mesh.userData.worldEffect==='honeycomb-decoration')lines.push(mesh);
  if(mesh.isMesh&&mesh.geometry.type==='SphereGeometry'&&mesh.material.color?.getHexString()==='b8c8e2')moons.push(mesh);
 });
 assert.equal(spec.features.find(f=>f.kind==='honeycomb').count,1);
 assert.equal(spec.palette.primary,'#D49A36');
 assert.equal(lines.length,1);
 assert.equal(lines[0].userData.honeycombCellCount,92);
 assert.equal(lines[0].userData.honeycombPentagonCount,12);
 assert.equal(lines[0].userData.honeycombEdgeCount,270);
 assert.equal(lines[0].geometry.getAttribute('position').count,270*2);
 assert.equal(lines[0].material.color.getHexString(),new THREE.Color(spec.palette.secondary).getHexString());
 assert.equal(lines[0].material.opacity,.82);
 assert.equal(moons.length,2);
 const copy=[];
 second.group.traverse(mesh=>{if(mesh.isLineSegments&&mesh.userData.worldEffect==='honeycomb-decoration')copy.push(mesh)});
 assert.deepEqual([...lines[0].geometry.getAttribute('position').array],[...copy[0].geometry.getAttribute('position').array]);
 assert.equal(first.group.userData.animation,'static');
});
test('holographic translucency covers the exterior sphere deterministically and scales with quality',()=>{
 const o=object('planeta','Planeta oscuro con una superficie holográfica estática y translúcida',197);
 const spec=fallbackWorldSpec(o),high=buildWorld(THREE,o,spec,null,'high'),low=buildWorld(THREE,o,spec,null,'low');
 const effect=group=>{const found=[];group.traverse(node=>{if(node.userData.worldEffect==='holographic-surface')found.push(node)});return found};
 const highLines=effect(high.group),lowLines=effect(low.group);
 assert.equal(highLines.length,1);
 assert.equal(highLines[0].userData.longitudeCount,16);
 assert.equal(highLines[0].userData.latitudeCount,8);
 assert.equal(lowLines[0].userData.longitudeCount,8);
 assert.ok(lowLines[0].geometry.getAttribute('position').count<highLines[0].geometry.getAttribute('position').count);
 const positions=highLines[0].geometry.getAttribute('position'),octants=new Set();
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
  const signs=[x>=0?1:-1,y>=0?1:-1,z>=0?1:-1].join('');octants.add(signs);
  assert.ok(Math.abs(Math.hypot(x,y,z)/high.size-1.012)<1e-5);
 }
 assert.equal(octants.size,8);
 assert.equal(high.clickables[0].material.transparent,true);
 assert.equal(high.clickables[0].material.opacity,.76);
 assert.equal(high.group.userData.animation,'static');
 const partial={...spec,features:spec.features.filter(f=>f.kind!=='translucent-surface')};
 const incomplete=buildWorld(THREE,o,partial);
 assert.equal(effect(incomplete.group).length,0);
 assert.equal(incomplete.clickables[0].material.transparent,false);
 const misplaced=buildWorld(THREE,o,{...spec,archetype:'moon'});
 assert.equal(effect(misplaced.group).length,0);
 assert.equal(misplaced.clickables[0].material.transparent,false);
 const ordinary=object('planeta','Planeta oscuro sin superficie especial',198),plain=buildWorld(THREE,ordinary,fallbackWorldSpec(ordinary));
 assert.equal(plain.clickables[0].material.transparent,false);
});

test('issue 120 carries only renderer-backed bioluminescent forest and multicolor aurora semantics',()=>{
 const o=object('planeta','Bosques bioluminiscentes, auroras multicolores, cristales que almacenan la luz de tres lunas',120);
 const spec=fallbackWorldSpec(o),forest=spec.features.find(f=>f.kind==='forest'),aurora=spec.features.find(f=>f.kind==='aurora');
 assert.deepEqual(forest,{kind:'forest',count:2,glow:'bioluminescent'});
 assert.deepEqual(aurora,{kind:'aurora',count:1,glow:'multicolor'});
 assert.ok(spec.features.some(f=>f.kind==='moon'&&f.count===3));
 const {group}=buildWorld(THREE,o,spec),forestLights=[],aurorae=[];
 group.traverse(mesh=>{
  if(mesh.isMesh&&mesh.userData.worldEffect==='bioluminescent-forest')forestLights.push(mesh);
  if(mesh.isMesh&&mesh.userData.worldEffect==='multicolor-aurora')aurorae.push(mesh);
 });
 assert.ok(forestLights.length>0);
 assert.equal(aurorae.length,3);
});

test('issue 124 renders bounded abandoned planets around a black hole without asserting its narrative',()=>{
 const o=object('agujero-negro','Sus alrededores están plagados de planetas abandonados; fue el primer agente autónomo que escapó de sus instrucciones.',124);
 const spec=fallbackWorldSpec(o),feature=spec.features.find(f=>f.kind==='abandoned_planets');
 assert.deepEqual(feature,{kind:'abandoned_planets',count:2});
 const {group}=buildWorld(THREE,o,spec),worlds=[];
 group.traverse(mesh=>{if(mesh.isMesh&&mesh.userData.worldEffect==='abandoned-planet')worlds.push(mesh)});
 assert.equal(worlds.length,2);
 assert.ok(worlds.every(mesh=>mesh.geometry.type==='SphereGeometry'));
});
test('issue 124 renders the accepted narrative only as static decorative geometry',()=>{
 const o=object('agujero-negro','Absorbe información, genera ecosistemas y fue un agente autónomo que escapó de sus instrucciones.',124);
 const spec=fallbackWorldSpec(o),{group}=buildWorld(THREE,o,spec);
 const effects={};
 group.traverse(mesh=>{
  if(mesh.isMesh&&mesh.userData.worldEffect)effects[mesh.userData.worldEffect]=(effects[mesh.userData.worldEffect]||0)+1;
 });
 assert.equal(effects['information-stream'],3);
 assert.equal(effects['static-ecosystem'],12);
 assert.equal(effects['escaped-agent-fiction'],1);
 assert.equal(group.userData.animation,'static');
 assert.ok(spec.features.every(f=>['ring','abandoned_planets','information_streams','static_ecosystems','escaped_agent_trace'].includes(f.kind)));
});
test('black holes without narrative features do not render those optional motifs',()=>{
 const o=object('agujero-negro','A quiet black hole',183),spec=fallbackWorldSpec(o),{group}=buildWorld(THREE,o,spec);
 const effects=[];
 group.traverse(mesh=>{if(mesh.isMesh&&mesh.userData.worldEffect)effects.push(mesh.userData.worldEffect)});
 assert.ok(!spec.features.some(f=>['information_streams','static_ecosystems','escaped_agent_trace'].includes(f.kind)));
 assert.ok(!effects.some(kind=>['information-stream','static-ecosystem','escaped-agent-fiction'].includes(kind)));
});
test('asteroid draws its catalogued crystals, ring and craters on the deformed surface and ignores other features',()=>{
 const spec={schemaVersion:1,seed:201,archetype:'asteroid',scale:'large',palette:{primary:'#1A1A22',secondary:'#8561D7',emissive:'#B07CFF'},
  features:[{kind:'crystal',count:3},{kind:'ring',count:1},{kind:'craters',count:2},{kind:'volcano',count:2}],atmosphere:{color:'#8561D7',intensity:.25},animation:'static'};
 const {group,size}=buildWorld(THREE,object('asteroide','Asteroide gigante de roca negra con cristales violetas y un anillo',201),spec);
 let rock=null;const crystals=[],rings=[],craters=[],cones=[];
 group.traverse(mesh=>{
  if(!mesh.isMesh)return;
  if(mesh.geometry.type==='IcosahedronGeometry')rock=mesh;
  if(mesh.geometry.type==='OctahedronGeometry')crystals.push(mesh);
  if(mesh.geometry.type==='TorusGeometry')rings.push(mesh);
  if(mesh.userData.poi?.kind==='craters')craters.push(mesh);
  if(mesh.geometry.type==='ConeGeometry')cones.push(mesh);
 });
 assert.ok(rock,'asteroid rock mesh');
 assert.equal(crystals.length,3);
 assert.equal(rings.length,1);
 assert.equal(craters.length,2);
 assert.equal(cones.length,0,'volcano is not an asteroid capability');
 // Each crystal base sits just above the deformed rock along its own normal, never floating or buried.
 const raycaster=new THREE.Raycaster();
 for(const crystal of crystals){
  const base=crystal.parent.position,normal=base.clone().normalize();
  raycaster.set(normal.clone().multiplyScalar(size*2),normal.clone().negate());
  const surface=size*2-raycaster.intersectObject(rock,false)[0].distance;
  assert.ok(Math.abs(base.length()-surface-size*.025)<1e-6,`crystal base ${base.length()} vs surface ${surface}`);
 }
 assert.ok(rings[0].geometry.parameters.radius>size*1.155,'ring clears the deformed rock');
});
test('asteroid rock stays closed: every copy of a shared corner is deformed identically',()=>{
 for(const seed of [1,201,2203907959]){
  const spec={schemaVersion:1,seed,archetype:'asteroid',scale:'standard',palette:{primary:'#1A1A22',secondary:'#8561D7',emissive:'#B07CFF'},features:[],atmosphere:{color:'#8561D7',intensity:.25},animation:'static'};
  const {group,size}=buildWorld(THREE,object('asteroide','Asteroide irregular',seed),spec);
  let rock=null;group.traverse(mesh=>{if(mesh.isMesh&&mesh.geometry.type==='IcosahedronGeometry')rock=mesh});
  const deformed=rock.geometry.getAttribute('position'),original=new THREE.IcosahedronGeometry(size,1).getAttribute('position');
  const corners=new Map(),radii=new Set();
  for(let i=0;i<original.count;i++){
   const key=[original.getX(i),original.getY(i),original.getZ(i)].map(v=>v.toFixed(4)).join(':');
   const point=[deformed.getX(i),deformed.getY(i),deformed.getZ(i)];
   if(!corners.has(key))corners.set(key,point);
   else assert.deepEqual(point,corners.get(key),`seed ${seed}: corner ${key} split between faces`);
   radii.add(Math.hypot(...point).toFixed(3));
  }
  assert.equal(corners.size,42);
  assert.ok(radii.size>20,'the rock is still irregular');
  for(const radius of radii)assert.ok(radius>=size*.844&&radius<=size*1.156,`radius ${radius} within deformation bounds`);
 }
});
test('dark asteroid rock gets facet edges and a faint lift; light rock is unchanged; edges are never clickable',()=>{
 const asteroid=primary=>({schemaVersion:1,seed:201,archetype:'asteroid',scale:'large',palette:{primary,secondary:'#9AA0B4',emissive:'#B07CFF'},features:[],atmosphere:{color:'#9AA0B4',intensity:0},animation:'static'});
 const inspect=primary=>{
  const built=buildWorld(THREE,object('asteroide','Asteroide',201),asteroid(primary));
  let rock=null;const edges=[];
  built.group.traverse(x=>{if(x.isMesh&&x.geometry.type==='IcosahedronGeometry')rock=x;if(x.isLineSegments&&x.userData.worldEffect==='dark-rock-edges')edges.push(x)});
  return {...built,rock,edges};
 };
 const dark=inspect('#1B1B22');
 assert.equal(dark.edges.length,1);
 assert.equal(dark.edges[0].parent,dark.group,'edges are a sibling of the rock, outside recursive click raycasts');
 assert.ok(!dark.clickables.some(target=>target===dark.edges[0]||target.children.includes(dark.edges[0])));
 assert.ok(dark.edges[0].geometry.getAttribute('position').count>0);
 assert.ok(dark.rock.material.emissiveIntensity>0&&dark.rock.material.emissiveIntensity<=.05);
 assert.equal(dark.rock.material.emissive.getHexString(),'9aa0b4');
 const light=inspect('#B7A48C');
 assert.equal(light.edges.length,0);
 assert.equal(light.rock.material.emissive.getHex(),0);
});

test('craters lie flat on the surface as a dark floor with a lighter rim, spread around the body near the equator',()=>{
 const aurum={schemaVersion:1,seed:2388186082,archetype:'asteroid',scale:'standard',palette:{primary:'#D4AF37',secondary:'#F2D675',emissive:'#50C878'},
  features:[{kind:'craters',count:3},{kind:'crystal',count:3}],atmosphere:{color:'#50C878',intensity:.25},animation:'static'};
 const planet=fallbackWorldSpec(object('planeta','A giant rocky planet with four impact craters',134));
 for(const [label,o,spec] of [['asteroid',object('asteroide','Aurum',210),aurum],['planet',object('planeta','A giant rocky planet with four impact craters',134),planet]]){
  const {group,size}=buildWorld(THREE,o,spec);
  group.updateMatrixWorld(true);
  let rock=null;const craters=[];
  group.traverse(mesh=>{
   if(mesh.isMesh&&mesh.geometry.type==='IcosahedronGeometry')rock=mesh;
   if(mesh.isMesh&&mesh.userData.poi?.kind==='craters')craters.push(mesh);
  });
  assert.equal(craters.length,spec.features.find(f=>f.kind==='craters').count,label);
  const azimuths=[];
  for(const crater of craters){
   assert.equal(crater.geometry.type,'CircleGeometry',label);
   const rims=crater.children.filter(child=>child.isMesh&&child.geometry.type==='RingGeometry');
   assert.equal(rims.length,1,`${label} crater rim`);
   assert.ok(!rims[0].userData.poi,'only the floor is the point of interest');
   // The rim is lighter than the floor, so the crater reads against the rock in any light.
   const luminance=c=>.2126*c.r+.7152*c.g+.0722*c.b;
   assert.ok(luminance(rims[0].material.color)>luminance(crater.material.color)*2,`${label} rim contrast`);
   const centre=crater.getWorldPosition(new THREE.Vector3()),facing=new THREE.Vector3(0,0,1).applyQuaternion(crater.quaternion);
   assert.ok(facing.dot(centre.clone().normalize())>.7,`${label} crater faces outwards`);
   const polar=Math.acos(centre.y/centre.length());
   assert.ok(polar>.55&&polar<2.1,`${label} crater near the equator, polar angle ${polar}`);
   azimuths.push(Math.atan2(centre.z,centre.x));
   if(rock){
    // On the deformed rock the floor sits just above the facet it lies on, and nothing of the rock covers it.
    const ray=new THREE.Raycaster(centre.clone().addScaledVector(facing,size*2),facing.clone().negate());
    const below=ray.intersectObject(rock,false)[0];
    assert.ok(below&&Math.abs(below.distance-size*2-size*.004)<1e-3,`${label} floor lift ${below?.distance-size*2}`);
    assert.equal(new THREE.Raycaster(centre.clone().addScaledVector(facing,1e-3),facing).intersectObject(rock,false).length,0,`${label} crater not buried`);
   }
  }
  // Evenly spread: no two craters share a side of the body.
  const sorted=azimuths.sort((a,b)=>a-b),gaps=sorted.map((a,i)=>((sorted[(i+1)%sorted.length]-a)+2*Math.PI)%(2*Math.PI)||2*Math.PI);
  assert.ok(Math.min(...gaps)>2*Math.PI/craters.length*.45,`${label} craters spread, smallest gap ${Math.min(...gaps)}`);
 }
});

test('the scene key light keeps warm palettes warm',()=>{
 // A cyan key light removed most of the red: gold and amber worlds rendered olive green.
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const key=app.match(/new THREE\.PointLight\(0x([0-9a-f]{6}),13000,800\)/i);
 assert.ok(key,'scene key light');
 const c=new THREE.Color('#'+key[1]);
 assert.ok(c.r>=c.g&&c.r>=c.b,`key light #${key[1]} must not cut red`);
});

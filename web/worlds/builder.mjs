// Procedural Three.js renderer: closed WorldSpec catalog, no user-provided code or URLs.
import {RENDERED_FEATURES} from './spec.mjs';
const pi=Math.PI;
function vecOnSphere(THREE,r,theta,phi){return new THREE.Vector3(Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)).multiplyScalar(r)}
function rand(seed,n){let x=(seed^(n*0x9e3779b9))>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296}
export function buildWorld(THREE,obj,spec,mission=null,quality='high'){
 const group=new THREE.Group(),clickables=[],seed=spec.seed>>>0;
 group.userData.animation=spec.animation;
 group.userData.dawnGlows=[];
 const detail=quality==='low'?.55:quality==='medium'?.78:1;
 const sphere=(r,w=32,h=24,...args)=>new THREE.SphereGeometry(r,Math.max(12,Math.round(w*detail)),Math.max(8,Math.round(h*detail)),...args);
 const archetype=spec.archetype,scaleFactor=({small:.8,standard:1,large:1.5})[spec.scale]??1,size=(archetype==='star'?7:archetype==='station'?4:archetype==='asteroid'?3.7:archetype==='moon'?3.8:6)*scaleFactor;
 const primary=new THREE.Color(mission?(mission.id==='vice-nebula'?'#EE78B8':'#4EDFC4'):spec.palette.primary);
 const secondary=new THREE.Color(spec.palette.secondary),emissive=new THREE.Color(spec.palette.emissive);
 const metal=(archetype==='station')?.65:.12;
 const surfaceKinds=spec.features.filter(f=>f.kind==='holographic-surface'||f.kind==='translucent-surface');
 const completeSurface=['terrestrial','ocean','volcanic','ice'].includes(archetype)&&surfaceKinds.length===2&&surfaceKinds.some(f=>f.kind==='holographic-surface'&&f.count===1)&&surfaceKinds.some(f=>f.kind==='translucent-surface'&&f.count===1);
 const std=(color,opts={})=>new THREE.MeshStandardMaterial({color,roughness:.64,metalness:metal,...opts});
 let surfaceMesh=null;
 // Visible surface along a unit normal: its radius and the direction it faces there. The deformed asteroid is not a
 // sphere of radius `size`, and its flat facets tilt away from the radial direction.
 function surfaceHit(normal){
  if(!surfaceMesh)return {radius:size,facing:normal.clone()};
  const outside=size*2,hit=new THREE.Raycaster(normal.clone().multiplyScalar(outside),normal.clone().negate()).intersectObject(surfaceMesh,false)[0];
  return hit?{radius:outside-hit.distance,facing:hit.face.normal.clone().normalize()}:{radius:size,facing:normal.clone()};
 }
 function surfaceRadius(normal){return surfaceHit(normal).radius}
 function add(geometry,material,parent=group,interactive=false){
  const mesh=new THREE.Mesh(geometry,material);parent.add(mesh);if(interactive)clickables.push(mesh);return mesh;
 }
 function glow(radius,color,opacity){
  add(sphere(radius,24,16),new THREE.MeshBasicMaterial({color,side:THREE.BackSide,transparent:true,opacity,depthWrite:false}));
 }
 function ring(radius,tube,color,rot=1.12,glow=false){
  if(glow){const aura=add(new THREE.TorusGeometry(radius,tube*2.2,8,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));aura.rotation.x=rot;aura.userData.dawnGlowBaseOpacity=.22;group.userData.dawnGlows.push(aura);}
  const m=add(new THREE.TorusGeometry(radius,tube,8,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.72,side:THREE.DoubleSide,depthWrite:false}));
  m.rotation.x=rot;return m;
 }
 function pillarSurface(kind,index,total,feature={}){
  const theta=.62+rand(seed,index+11)*1.7,phi=2*pi*(index/Math.max(total,1)+rand(seed,index+31)*.1);
  const normal=vecOnSphere(THREE,1,theta,phi).normalize();
  const base=new THREE.Group();base.position.copy(normal.clone().multiplyScalar(surfaceRadius(normal)+size*.025));
  base.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),normal);
  group.add(base);
  if(kind==='volcano'){
   const cone=add(new THREE.ConeGeometry(.8+size*.03,1.9,9),std('#5D4C5B',{flatShading:true}),base,true);cone.position.y=.7;cone.userData.poi={kind:'volcano',title:'Volcán activo',description:'Estructura volcánica generada de forma procedural para este mundo.'};
   const lava=add(sphere(.34,10,6),new THREE.MeshBasicMaterial({color:'#FF7045'}),base);lava.position.y=1.6;
  }else if(kind==='floating_city'){
   const platform=add(new THREE.CylinderGeometry(1.7,1.2,.32,12),std('#3E4C73',{metalness:.72}),base,true);platform.position.y=1.2;platform.userData.poi={kind:'floating_city',title:'Ciudad flotante',description:'Plataforma orbital y edificios ligeros creados a partir de la descripción del mundo.'};
   for(let j=0;j<5;j++){const h=1.05+rand(seed,index*17+j+40)*1.8;const tower=add(new THREE.BoxGeometry(.35,h,.35),std(j%2?'#B1E6F6':'#8F6CB7',{emissive:emissive,emissiveIntensity:.24}),base,true);tower.position.set(Math.cos(j*pi*2/5)*.95,1.4+h/2,Math.sin(j*pi*2/5)*.95)}
   const thruster=add(new THREE.CylinderGeometry(.32,.6,.7,10),new THREE.MeshBasicMaterial({color:emissive}),base);thruster.position.y=.7;
  }else if(kind==='dome'){
   const dome=add(sphere(1.15,16,10,0,pi*2,0,pi/2),std('#68C5D8',{transparent:true,opacity:.62,side:THREE.DoubleSide,metalness:.45}),base,true);dome.position.y=.1;dome.userData.poi={kind:'dome',title:'Cúpula de la colonia',description:'Cúpula protectora transparente de una colonia futurista.'};
   const edge=add(new THREE.TorusGeometry(1.15,.11,6,28),new THREE.MeshBasicMaterial({color:emissive}),base);edge.rotation.x=pi/2;
  }else if(kind==='forest'){
   for(let j=0;j<6;j++){
    const color=j%2?'#57CEAB':'#53A1B6',bioluminescent=feature.glow==='bioluminescent';
    const tree=add(new THREE.ConeGeometry(.23,.85,5),std(color,{flatShading:true,...(bioluminescent?{emissive,emissiveIntensity:.72}: {})}),base);
    tree.position.set((rand(seed,index+j+78)-.5)*1.9,.43,(rand(seed,index+j+125)-.5)*1.9);
    if(bioluminescent)tree.userData.worldEffect='bioluminescent-forest';
   }
  }else if(kind==='crystal'){
   const crystal=add(new THREE.OctahedronGeometry(.42+rand(seed,index+143)*.2,0),std(emissive,{flatShading:true,emissive,emissiveIntensity:.9}),base);
   crystal.position.y=.42;crystal.scale.y=1.8;crystal.rotation.y=rand(seed,index+151)*pi;
  }
 }
 // A crater is a dark floor with a lighter rim, laid flat on the surface, so it reads from any side and in any light.
 // A small sphere centred on the surface showed only as a bump that was hard to see.
 function craterSurface(index,total){
  // Spread evenly around the body, half a step from pillar features such as crystals, and near the equator: a crater
  // anywhere from pole to pole often landed underneath, out of the usual view from above.
  const theta=.7+rand(seed,index+260)*1.25,phi=2*pi*((index+.5)/Math.max(total,1))+(rand(seed,index+290)-.5)*.8;
  const normal=vecOnSphere(THREE,1,theta,phi).normalize();
  const {radius,facing}=surfaceHit(normal),r=size*(.1+rand(seed,index+320)*.05),outer=r*1.22;
  // Clear the curve of a sphere under the rim's outer edge; a flat asteroid facet needs only a hair of lift.
  const lift=(surfaceMesh?0:outer*outer/(2*size))+size*.004;
  const crater=add(new THREE.CircleGeometry(r,20),std(primary.clone().multiplyScalar(.35),{roughness:1}));
  crater.position.copy(normal.clone().multiplyScalar(radius)).addScaledVector(facing,lift);
  crater.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),facing);
  const rim=add(new THREE.RingGeometry(r*.92,outer,20),std(primary.clone().lerp(new THREE.Color('#FFFFFF'),.35),{roughness:.9}),crater);
  rim.position.z=size*.002;
  crater.userData.poi={kind:'craters',index:index%Math.max(total,1)};
 }
 function honeycombSurface(){
  const shell=size*1.012,icosphere=new THREE.IcosahedronGeometry(1,2),positions=icosphere.getAttribute('position'),index=icosphere.index;
  const uniqueVertices=[],vertexIds=new Map(),sourceIds=[];
  for(let i=0;i<positions.count;i++){
   const normal=new THREE.Vector3(positions.getX(i),positions.getY(i),positions.getZ(i)).normalize(),key=[normal.x,normal.y,normal.z].map(value=>value.toFixed(6)).join(':');
   let id=vertexIds.get(key);
   if(id===undefined){id=uniqueVertices.length;vertexIds.set(key,id);uniqueVertices.push(normal)}
   sourceIds.push(id);
  }
  const triangles=[];
  for(let i=0;i<(index?.count??positions.count);i+=3){
   const face=[0,1,2].map(offset=>sourceIds[index?index.getX(i+offset):i+offset]);
   if(new Set(face).size===3)triangles.push(face);
  }
  icosphere.dispose();
  const incidentFaces=uniqueVertices.map(()=>[]),faceCenters=triangles.map(face=>{
   return uniqueVertices[face[0]].clone().add(uniqueVertices[face[1]]).add(uniqueVertices[face[2]]).normalize();
  });
  triangles.forEach((face,faceIndex)=>face.forEach(vertex=>incidentFaces[vertex].push(faceIndex)));
  const edges=new Map();
  for(let vertex=0;vertex<uniqueVertices.length;vertex++){
   const normal=uniqueVertices[vertex],reference=Math.abs(normal.y)>.92?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
   const tangent=new THREE.Vector3().crossVectors(normal,reference).normalize(),bitangent=new THREE.Vector3().crossVectors(normal,tangent).normalize();
   const around=incidentFaces[vertex].map(face=>({face,angle:Math.atan2(faceCenters[face].dot(bitangent),faceCenters[face].dot(tangent))})).sort((a,b)=>a.angle-b.angle);
   for(let i=0;i<around.length;i++){
    const a=around[i].face,b=around[(i+1)%around.length].face,key=a<b?`${a}:${b}`:`${b}:${a}`;
    if(!edges.has(key))edges.set(key,[faceCenters[a],faceCenters[b]]);
   }
  }
  const vertices=[];
  for(const [a,b] of edges.values())for(const point of [a,b])vertices.push(point.x*shell,point.y*shell,point.z*shell);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeBoundingSphere();
  const lines=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:secondary,transparent:true,opacity:.82,depthWrite:false}));
  lines.userData.worldEffect='honeycomb-decoration';
  lines.userData.honeycombCellCount=uniqueVertices.length;
  lines.userData.honeycombPentagonCount=incidentFaces.filter(faces=>faces.length===5).length;
  lines.userData.honeycombEdgeCount=edges.size;
  group.add(lines);
 }
 function holographicSurface(){
  const longitudeCount=quality==='low'?8:quality==='medium'?12:16;
  const latitudeCount=quality==='low'?4:quality==='medium'?6:8;
  const segments=quality==='low'?16:24,shell=size*1.012,positions=[];
  const point=(theta,phi)=>{
   const r=shell*Math.sin(theta);
   return [r*Math.cos(phi),shell*Math.cos(theta),r*Math.sin(phi)];
  };
  const line=points=>{for(let i=1;i<points.length;i++)positions.push(...points[i-1],...points[i]);};
  for(let longitude=0;longitude<longitudeCount;longitude++){
   const phi=2*pi*longitude/longitudeCount,points=[];
   for(let i=0;i<=segments;i++)points.push(point(.035+(pi-.07)*i/segments,phi));
   line(points);
  }
  for(let latitude=1;latitude<=latitudeCount;latitude++){
   const theta=pi*latitude/(latitudeCount+1),points=[];
   for(let i=0;i<=segments;i++)points.push(point(theta,2*pi*i/segments));
   points.push(points[0]);line(points);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.computeBoundingSphere();
  const lines=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:emissive,transparent:true,opacity:.48,depthWrite:false}));
  lines.userData.worldEffect='holographic-surface';
  lines.userData.longitudeCount=longitudeCount;
  lines.userData.latitudeCount=latitudeCount;
  group.add(lines);
 }
 if(archetype==='station'){
  const core=add(new THREE.CylinderGeometry(size*.7,size*.7,size*1.1,12),std('#A6CADB',{metalness:.78}),group,true);core.rotation.z=pi/2;
  for(let i=-1;i<=1;i+=2){
   const wing=add(new THREE.BoxGeometry(size*1.6,.13,size*.6),std('#275F8F',{metalness:.62,emissive:'#123A6C',emissiveIntensity:.22}),group,true);wing.position.x=i*size*1.55;
   add(new THREE.BoxGeometry(.22,.4,size*.65),new THREE.MeshBasicMaterial({color:emissive}),wing);
  }
  ring(size*.93,.15,emissive,pi/2);
  add(sphere(size*.25,20,12),new THREE.MeshBasicMaterial({color:primary}),group,true);
 }else if(archetype==='black_hole'){
  add(sphere(size*.82,28,20),std('#03040D',{metalness:.1,roughness:1}),group,true);
  for(let j=0;j<3;j++)ring(size*(1.18+j*.32),.18+j*.035,secondary,1.08+j*.16);
  glow(size*1.05,emissive,.14);
  const planets=spec.features.find(f=>f.kind==='abandoned_planets');
  if(planets)for(let i=0;i<planets.count;i++){
   const planet=add(sphere(size*.13+rand(seed,i+901)*size*.035,14,10),std(i%2?'#677185':'#847A70',{roughness:.96}));
   const angle=2*pi*i/planets.count+.28;
   planet.position.set(Math.cos(angle)*size*2.35,Math.sin(angle*2)*size*.34,Math.sin(angle)*size*2.35);
   planet.userData.worldEffect='abandoned-planet';
  }
  const streams=spec.features.find(f=>f.kind==='information_streams');
  if(streams)for(let i=0;i<streams.count;i++){
   const angle=2*pi*i/streams.count+.28;
   const start=size*2.35,end=size*.86;
   const path=new THREE.CatmullRomCurve3([
    new THREE.Vector3(Math.cos(angle)*start,Math.sin(angle*2)*size*.3,Math.sin(angle)*start),
    new THREE.Vector3(Math.cos(angle+.2)*size*1.65,Math.sin(angle*2+.6)*size*.22,Math.sin(angle+.2)*size*1.65),
    new THREE.Vector3(Math.cos(angle+.5)*end,Math.sin(angle*2+1)*size*.12,Math.sin(angle+.5)*end)
   ]);
   const color=[emissive,secondary,primary][i%3];
   const stream=add(new THREE.TubeGeometry(path,24,.045,5,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.84,depthWrite:false}));
   stream.userData.worldEffect='information-stream';
  }
  const ecosystems=spec.features.find(f=>f.kind==='static_ecosystems');
  if(ecosystems)for(let i=0;i<ecosystems.count;i++){
   const angle=2*pi*i/ecosystems.count+.78,radius=size*2.9;
   const habitat=new THREE.Group();
   habitat.position.set(Math.cos(angle)*radius,Math.sin(angle*2)*size*.3,Math.sin(angle)*radius);
   habitat.userData.worldEffect='static-ecosystem';
   group.add(habitat);
   const ground=add(sphere(size*.19,14,10),std('#426B62',{roughness:1}),habitat);
   ground.userData.worldEffect='static-ecosystem';
   for(let j=0;j<4;j++){
    const plant=add(new THREE.ConeGeometry(size*.035,size*.13,5),std(j%2?'#74B889':'#58A68A',{flatShading:true}),habitat);
    const a=2*pi*j/4+.2;
    plant.position.set(Math.cos(a)*size*.12,size*.13,Math.sin(a)*size*.12);
    plant.userData.worldEffect='static-ecosystem';
   }
   const bloom=add(sphere(size*.035,8,6),new THREE.MeshBasicMaterial({color:emissive}),habitat);
   bloom.position.set(size*.07,size*.16,-size*.06);
   bloom.userData.worldEffect='static-ecosystem';
  }
  const traces=spec.features.find(f=>f.kind==='escaped_agent_trace');
  if(traces)for(let i=0;i<traces.count;i++){
   const arc=add(new THREE.TorusGeometry(size*(2.02+i*.12),.055,6,36,pi*.62),new THREE.MeshBasicMaterial({color:emissive,transparent:true,opacity:.88,depthWrite:false}));
   arc.rotation.set(.85+i*.18,.4+i*2*pi/Math.max(1,traces.count),.2);
   arc.userData.worldEffect='escaped-agent-fiction';
  }
 }else if(archetype==='star'){
  add(new THREE.IcosahedronGeometry(size,3),new THREE.MeshBasicMaterial({color:primary}),group,true);
  glow(size*1.21,emissive,.13);glow(size*1.5,secondary,.075);
  const starLight=new THREE.PointLight(primary,400,75);group.add(starLight);
 }else if(archetype==='asteroid'){
  const geom=new THREE.IcosahedronGeometry(size,1),p=geom.attributes.position;
  // The icosahedron is non-indexed: faces carry their own copy of each corner. Deform per shared position, not per
  // vertex index, so every copy of a corner moves together and the rock stays closed (no cracks or loose shards).
  const corners=new Map();
  for(let i=0;i<p.count;i++){
   const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(4)).join(':');
   if(!corners.has(key))corners.set(key,1+(rand(seed,corners.size+4)-.5)*.31);
   const n=corners.get(key);p.setXYZ(i,p.getX(i)*n,p.getY(i)*n,p.getZ(i)*n);
  }
  geom.computeVertexNormals();
  // A near-black rock disappears against the dark galaxy, mostly on its unlit side. Keep it black but, in proportion
  // to how dark it is, lift it slightly and trace its sharp facet edges in the secondary colour, so the silhouette and
  // the facets read on both sides. Light rocks (linear luminance >= .05) are unchanged.
  const luminance=.2126*primary.r+.7152*primary.g+.0722*primary.b,darkness=Math.max(0,Math.min(1,(.05-luminance)/.05));
  surfaceMesh=add(geom,std(primary,{flatShading:true,roughness:1,...(darkness>0?{emissive:secondary,emissiveIntensity:.05*darkness}:{})}),group,true);
  if(darkness>0){
   const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geom,20),new THREE.LineBasicMaterial({color:secondary,transparent:true,opacity:.35+.4*darkness}));
   // Sibling of the rock, not a child: clickables are raycast recursively and a line has no selectable object.
   edges.scale.setScalar(1.002);edges.userData.worldEffect='dark-rock-edges';group.add(edges);
  }
 }else{
  const g=sphere(size,32,24).toNonIndexed();
  const positions=g.getAttribute('position'),colors=[];
  const ocean=spec.features.some(f=>f.kind==='ocean'),ice=archetype==='ice';
  const sea=new THREE.Color(ice?'#9CBFD5':spec.palette.primary);
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
   const noise=Math.sin(x*1.47+seed*.0001)*Math.cos(z*1.07)+.6*Math.sin(y*2.13-z*.52);
   const c=ocean&&noise<.25?sea.clone():primary.clone().lerp(secondary,Math.max(0,Math.min(1,(noise+1)/5)));
   if(archetype==='moon')c.lerp(new THREE.Color('#969AAE'),.5);
   if(ice)c.lerp(new THREE.Color('#E0F1FF'),.58);
   colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  add(g,std('#FFFFFF',{vertexColors:true,roughness:archetype==='moon'?.96:.74,...(completeSurface?{transparent:true,opacity:.76,depthWrite:false}: {})}),group,true);
  if(spec.atmosphere.intensity>.1)glow(size*1.09,spec.atmosphere.color,Math.min(.21,spec.atmosphere.intensity*.33));
 }
 if(['planet','terrestrial','ocean','volcanic','ice','moon','asteroid'].includes(archetype)){
  for(const f of spec.features){
   if(archetype==='asteroid'&&!RENDERED_FEATURES.asteroid.includes(f.kind))continue;
   const count=Math.min(f.count,4);
   if(['volcano','floating_city','dome','forest','crystal'].includes(f.kind)){for(let i=0;i<count;i++)pillarSurface(f.kind,i+f.kind.length*10,count,f)}
   else if(f.kind==='craters'){for(let i=0;i<count;i++)craterSurface(i,count)}
   else if(f.kind==='honeycomb')honeycombSurface();
   else if(f.kind==='holographic-surface'&&completeSurface)holographicSurface();
   else if(f.kind==='moon'){
    for(let i=0;i<count;i++){const body=add(sphere(.9+i*.13,12,8),std('#B8C8E2',{roughness:1}),group,true);const a=2*pi*i/count+.3;body.position.set(Math.cos(a)*size*(2.3+i*.17),Math.sin(a*2)*size*.33,Math.sin(a)*size*(2.3+i*.17))}
   }else if(f.kind==='ring')ring(size*1.45,.2,secondary,1.12,f.glow==='dawn');
   else if(f.kind==='aurora'&&f.glow==='multicolor'){
    [primary,secondary,emissive].forEach((color,index)=>{
     const arc=add(new THREE.TorusGeometry(size*1.23,.08,8,24,2*pi/3),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.88,side:THREE.DoubleSide,depthWrite:false}));
     arc.rotation.set(.9,0,index*2*pi/3);arc.userData.worldEffect='multicolor-aurora';
    });
   }else if(f.kind==='aurora')ring(size*1.23,.08,emissive,.9);
   else if(f.kind==='satellite'){
    for(let i=0;i<count;i++){const satellite=add(new THREE.BoxGeometry(.4,.28,.55),std('#8AB3D3',{metalness:.6}),group,true);satellite.position.set(size*1.75*(i%2?1:-1),size*.3*i,size*1.1);const panel=add(new THREE.BoxGeometry(1.8,.04,.55),std('#3D83B1',{metalness:.4}),satellite);panel.position.x=.9}
   }
  }
 }
 if(archetype==='station'&&spec.features.some(f=>f.kind==='satellite'))ring(size*1.65,.08,secondary,.8);
 return {group,size,clickables};
}

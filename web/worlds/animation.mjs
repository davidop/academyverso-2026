const rotationStep=0.0025;
const DAY_CYCLE_MS=60_000;
const DAWN_DURATION_MS=12_000;
export function advanceWorldMotion(world,now,focused=false){
 const dawnPhase=((now%DAY_CYCLE_MS)+DAY_CYCLE_MS)%DAY_CYCLE_MS;
 const dawnIntensity=dawnPhase<DAWN_DURATION_MS?Math.sin(Math.PI*dawnPhase/DAWN_DURATION_MS):0;
 for(const aura of world.group.userData?.dawnGlows||[])aura.material.opacity=aura.userData.dawnGlowBaseOpacity*dawnIntensity;
 if(world.animation!=='slow-orbit')return;
 if(!focused)world.group.rotation.y+=rotationStep;
 world.group.position.y=world.baseY+Math.sin(now/1100+world.phase)*.14;
}

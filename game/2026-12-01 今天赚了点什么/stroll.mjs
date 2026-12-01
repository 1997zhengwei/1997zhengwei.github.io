// The playable lane runs between the shop porches and up to the clock station.
import {RIDER_RADIUS,streetSolids,expanded,shopAngle,slide,stopOnPavement,firstHit} from './street-layout.mjs';
export const SHOPS = [
  {id:'donut',title:'草莓烘焙坊',sign:'SUGAR CLUB',x:-4.95,z:-7.7,accent:0xe66b97,wall:0xffcbbb},
  {id:'latte',title:'街角咖啡',sign:'BEAN BAR',x:4.95,z:-10.2,accent:0x22999b,wall:0xffd789},
  {id:'candy',title:'蜜桃糖铺',sign:'PEACH POP',x:-5.15,z:-16.7,accent:0xe78893,wall:0xffe6a4},
  {id:'ticket',title:'星光影院',sign:'CINEMA',x:5.15,z:-21.1,accent:0xb9517d,wall:0xfaab88},
  {id:'flowers',title:'晴日花房',sign:'BLOOM',x:-5.05,z:-28.4,accent:0x4ba890,wall:0xbce6cf}
];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const streetBlocks=expanded(streetSolids(SHOPS),RIDER_RADIUS);
function localFront(shop,x,z){const a=shopAngle(shop);return (x-shop.x)*Math.sin(a)+(z-shop.z)*Math.cos(a)}
export function porch(shop){
 const x=Math.sign(shop.x)*2.48,angle=shopAngle(shop);
 const front=(shop.id==='ticket'?2.84:2.14)+RIDER_RADIUS+.42;
 return stopOnPavement(x,shop.z+(front-(x-shop.x)*Math.sin(angle))/Math.cos(angle),streetBlocks);
}
export const MOVE_KEYS=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD']);
export function makeStroll(){
 const motion={x:0,z:.95,vx:0,vz:0,heading:-.48,path:null,near:null};
 const keys=new Set();let stickX=0,stickZ=0;
 function stop(){keys.clear();stickX=stickZ=0;motion.path=null;motion.vx=motion.vz=0}
 function aim(x,z,shop=null){
  const dest=stopOnPavement(x,z,streetBlocks);
  const clear=(a,b)=>!firstHit(a.x,a.z,b.x-a.x,b.z-a.z,streetBlocks);
  const stops=[];
  if(!clear(motion,dest)){
   const out={x:0,z:motion.z},back={x:0,z:dest.z};
   if(clear(out,dest))stops.push(out);
   else{if(!clear(motion,back))stops.push(out);stops.push(back)}
  }
  stops.push(dest);motion.vx=motion.vz=0;motion.path={...dest,shop,stops};
 }
 function key(code,down){if(!MOVE_KEYS.has(code))return false;if(down){keys.add(code);motion.path=null}else keys.delete(code);return true}
 function stick(x,z){const n=Math.max(1,Math.hypot(x,z));stickX=x/n;stickZ=z/n;if(x||z)motion.path=null}
 function update(dt){
  let x=stickX+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  let z=stickZ+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
  let speed=3.65,arrival=null;
  if(motion.path){
   const via=motion.path.stops[0],dx=via.x-motion.x,dz=via.z-motion.z,d=Math.hypot(dx,dz);
   if(d<.10){const landed=slide(motion.x,motion.z,dx,dz,streetBlocks);
    motion.x=landed.x;motion.z=landed.z;motion.vx=motion.vz=0;x=z=0;motion.path.stops.shift();
    if(!motion.path.stops.length){arrival=motion.path.shop;stop();if(arrival)motion.heading=Math.atan2(arrival.x-motion.x,arrival.z-motion.z)}}
   else{x=dx/d;z=dz/d;speed=Math.min(speed,d*4.0)}
  }
  const n=Math.max(1,Math.hypot(x,z)),blend=1-Math.exp(-13*dt);
  motion.vx+=(x/n*speed-motion.vx)*blend;motion.vz+=(z/n*speed-motion.vz)*blend;
  const px=motion.x,pz=motion.z;
  const next=slide(px,pz,motion.vx*dt,motion.vz*dt,streetBlocks);
  motion.x=next.x;motion.z=next.z;
  motion.vx=dt>0?(next.x-px)/dt:0;motion.vz=dt>0?(next.z-pz)/dt:0;
  if(Math.hypot(motion.vx,motion.vz)>.18)motion.heading=Math.atan2(motion.vx,motion.vz);
  let best=null,dist=Infinity;
  for(const shop of SHOPS){if(localFront(shop,motion.x,motion.z)<2.18)continue;
   const p=parking.get(shop.id),d=Math.hypot(motion.x-p.x,motion.z-p.z);if(d<dist){dist=d;best=shop}}
  motion.near=dist<2.80?best:null;
  return arrival;
 }
 return {motion,stop,aim,key,stick,update};
}
const parking=new Map(SHOPS.map(s=>[s.id,porch(s)]));

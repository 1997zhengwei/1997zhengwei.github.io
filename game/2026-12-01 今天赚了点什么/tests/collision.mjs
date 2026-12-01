import assert from 'node:assert/strict';
import {makeStroll,porch,SHOPS,streetBlocks} from '../stroll.mjs';
import {WALKERS,WALKER_RADIUS,RIDER_RADIUS,streetSolids,streetCamera,corridorAt,firstHit,expanded} from '../street-layout.mjs';

const solids=streetSolids(SHOPS);
// Independent circle-to-original-footprint distance, also checking between ticks.
function clearance(x,z){
 let min=Infinity;
 for(const b of solids){
  const dx=x-b.x,dz=z-b.z;
  const u=Math.abs(dx*b.c-dz*b.s)-b.hx,v=Math.abs(dx*b.s+dz*b.c)-b.hz;
  min=Math.min(min,Math.hypot(Math.max(0,u),Math.max(0,v)));
 }
 return min;
}
assert.equal(clearance(-2.82,-7.25),0,'Previously reachable point inside the bakery');
for(const w of WALKERS){
 assert(Math.abs(w.x)-2.82>RIDER_RADIUS+WALKER_RADIUS);
 for(let i=0;i<=300;i++){
  const z=w.z+w.span*(i/150-1);
  assert(clearance(w.x,z)>WALKER_RADIUS,'Pedestrian route touches a structure at '+[w.x,z]);
 }
}
let routes=0,manual=0;
for(const dt of [.11,1/12,1/30,1/60]){
 const ride=makeStroll(),m=ride.motion;
 function step(){
  const x=m.x,z=m.z,arrival=ride.update(dt);
  for(const frac of [.25,.5,.75,1]){
   const c=clearance(x+(m.x-x)*frac,z+(m.z-z)*frac);
   assert(c>=RIDER_RADIUS-.00001,'Body or wheel intrudes at '+[m.x,m.z,c]);
  }
  return arrival;
 }
 function destination(x,z,shop=null){
  ride.stop();ride.aim(x,z,shop);let arrived=null;
  for(let i=0;m.path&&i<Math.ceil(40/dt);i++)arrived=step();
  assert.equal(m.path,null,'Routing stuck at '+[m.x,m.z,x,z]);
  if(shop){assert.equal(arrived?.id,shop.id);assert.equal(m.near?.id,shop.id)}
 }
 function visit(s){const p=porch(s);destination(p.x,p.z,s);routes++}
 for(const from of SHOPS){for(const to of SHOPS){visit(from);visit(to)}}
 for(const shop of SHOPS){
  for(const dz of [-1.15,0,1.25]){
   destination(0,shop.z+dz);
   ride.stick(Math.sign(shop.x),0);
   for(let i=0;i<Math.ceil(3/dt);i++)step();
   manual++;visit(shop);
  }
  // A tap on unreachable pavement must terminate on the street side.
  destination(shop.x,shop.z);
  for(const direction of [-1,1]){
   ride.stick(Math.sign(shop.x),direction);
   for(let i=0;i<Math.ceil(4/dt);i++)step();
   manual++;visit(shop)
  }
 }
 visit(SHOPS.at(-1));ride.stick(0,1);
 for(let i=0;i<Math.ceil(1.6/dt);i++)step();
 assert.notEqual(m.near?.id,'flowers','The exit from the florist is blocked');
}
const camera=streetCamera(solids),viewBlocks=expanded(solids,.62);
for(let z=-31;z<=3.4;z+=.2){
 const band=corridorAt(z,streetBlocks);
 for(const x of [band.left,0,band.right]){
  const eyes=[{x:x*.64+.2,z:z+8.5},{x:x*.64+.55,z:z+8.7}];
  for(const shop of SHOPS){
   const p=porch(shop);
   if(Math.hypot(x-p.x,z-p.z)<2.8)eyes.push({x:-Math.sign(shop.x)*2,z:shop.z+9.15},{x:Math.sign(shop.x)*.55,z:shop.z+11.6});
  }
  for(const eye of eyes){camera(x,z,eye);assert(!firstHit(x,z,eye.x-x,eye.z-z,viewBlocks),'Obstructed rider sightline')}
 }
}
console.log('Passed',routes,'shop approaches,',manual,'wall contacts, three pedestrian routes, florist exit and camera sightlines.');

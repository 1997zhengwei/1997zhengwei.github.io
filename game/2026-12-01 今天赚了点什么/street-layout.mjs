// World X/Z footprints. Positive local Z is the front of a shop.
export const RIDER_RADIUS=1.03;
export const WALKER_RADIUS=.46;
export const shopAngle=shop=>shop.x<0?.53:-.53;
export const TABLE={x:5.15,z:.25,angle:-.32};
export const ARCH_POST_X=4.22;
export const BENCHES=[[4.9,-3.2],[-4.75,-11.8],[4.8,-16],[4.85,-27.2]];
export const CLEARINGS=[{side:-1,z:[1.45,-10.9,-21,-31.2]},{side:1,z:[-2.4,-13.6,-25.1,-34.5]}];
export const WALKERS=[
 {side:1,x:4.54,z:-5.57,span:.88,style:0},
 {side:-1,x:-5.34,z:-23.20,span:1.08,style:1},
 {side:1,x:6.2,z:-16.45,span:1.05,style:1}
];

function box(x,z,hx,hz,angle=0){
 return {x,z,hx,hz,c:Math.cos(angle),s:Math.sin(angle)};
}
function shopBox(shop,x,z,hx,hz){
 const a=shopAngle(shop),c=Math.cos(a),s=Math.sin(a);
 return box(shop.x+x*c+z*s,shop.z-x*s+z*c,hx,hz,a);
}
export function streetSolids(shops){
 const solids=[];
 for(const shop of shops){
  // Raised plinth, wall, awning and merchandise projecting over the pavement.
  solids.push(shopBox(shop,0,0,2.34,1.59),shopBox(shop,0,1.47,2.12,.66));
  if(shop.id==='ticket'){
   solids.push(shopBox(shop,0,1.65,2.08,.59));
   for(const side of [-1,1])solids.push(shopBox(shop,side*1.28,2.33,.19,.51))
  }
 }
 solids.push(box(TABLE.x,TABLE.z,.89,.40,TABLE.angle),box(5.25,-31.45,1.64,1.64));
 for(const side of [-1,1])solids.push(box(side*ARCH_POST_X,-22.57,.27,.35));
 for(const [x,z] of BENCHES)solids.push(box(x,z,.90,.40,x>0?-1.1:1.1),box(x,z+1.37,.36,.57));
 for(const clearing of CLEARINGS)for(const z of clearing.z){
  solids.push(box(clearing.side*4.60,z,.28,.28),box(clearing.side*6.32,z+.48,.68,.66))
 }
 return solids;
}

// Expand each rotated rectangle in its own axes. The square corner provides
// clearance even when the handlebars or either wheel swings through a turn.
export function expanded(solids,radius){return solids.map(b=>({...b,hx:b.hx+radius,hz:b.hz+radius}))}
const EPS=1e-7;
const GAP=.001;
export function corridorAt(z,blocks){
 let left=-2.82,right=2.82;
 for(const b of blocks){
  const dz=z-b.z;
  if(Math.abs(dz)>Math.abs(b.s)*b.hx+Math.abs(b.c)*b.hz+EPS)continue;
  let lo=-Infinity,hi=Infinity;
  for(const [k,off,half] of [[b.c,-b.s*dz,b.hx],[b.s,b.c*dz,b.hz]]){
   if(Math.abs(k)<EPS){if(Math.abs(off)>half+EPS){hi=-Infinity;break}continue}
   const a=(-half-off)/k,end=(half-off)/k;
   lo=Math.max(lo,Math.min(a,end));hi=Math.min(hi,Math.max(a,end));
  }
  if(lo>hi)continue;
  if(b.x<0)left=Math.max(left,b.x+hi+GAP);else right=Math.min(right,b.x+lo-GAP);
 }
 return {left,right}
}
// Slab sweep from a free position, returning the first face hit and its
// outward normal. Parallel motion on a face is allowed.
export function firstHit(x,z,dx,dz,blocks){
 let best=null;
 for(const b of blocks){
  const rx=x-b.x,rz=z-b.z,u=rx*b.c-rz*b.s,v=rx*b.s+rz*b.c;
  const du=dx*b.c-dz*b.s,dv=dx*b.s+dz*b.c;
  let first=-Infinity,last=Infinity,nx=0,nz=0;
  for(const [p,d,h,ax,az] of [[u,du,b.hx,b.c,-b.s],[v,dv,b.hz,b.s,b.c]]){
   if(Math.abs(d)<EPS){if(Math.abs(p)>=h-EPS){last=-Infinity;break}continue}
   const t1=(-h-p)/d,t2=(h-p)/d,entry=Math.min(t1,t2);
   if(entry>first){first=entry;nx=-Math.sign(d)*ax;nz=-Math.sign(d)*az}
   last=Math.min(last,Math.max(t1,t2));
  }
  if(first>=-EPS&&first<=1&&first<=last+EPS&&(!best||first<best.t))best={t:Math.max(0,first),nx,nz};
 }
 return best;
}
export function stopOnPavement(x,z,blocks){
 z=Math.max(-31.1,Math.min(3.4,z));
 const {left,right}=corridorAt(z,blocks);
 return {x:Math.max(left,Math.min(right,x)),z}
}
export function slide(x,z,dx,dz,blocks){
 // Clip the attempted segment to the ends of the street first.
 dx=Math.max(-2.82,Math.min(2.82,x+dx))-x;dz=Math.max(-31.1,Math.min(3.4,z+dz))-z;
 for(let i=0;i<3&&Math.hypot(dx,dz)>EPS;i++){
  const hit=firstHit(x,z,dx,dz,blocks);
  if(!hit){x+=dx;z+=dz;break}
  const travel=Math.max(0,hit.t-GAP/Math.hypot(dx,dz));
  x+=dx*travel;z+=dz*travel;
  dx*=1-hit.t;dz*=1-hit.t;
  const inward=dx*hit.nx+dz*hit.nz;dx-=inward*hit.nx;dz-=inward*hit.nz;
 }
 return stopOnPavement(x,z,blocks);
}

// Keep the rider's upper body in view when passing the inner corner of a shop.
// Each expanded footprint projects a forbidden angular interval onto the eye rail.
export function streetCamera(solids){
 const blocks=expanded(solids,.64);
 const corners=blocks.flatMap(b=>[-1,1].flatMap(i=>[-1,1].map(j=>({
  x:b.x+i*b.hx*b.c+j*b.hz*b.s,z:b.z-i*b.hx*b.s+j*b.hz*b.c,left:b.x<0
 }))));
 return function frame(x,z,eye){
  const dz=eye.z-z;if(dz<=0||!firstHit(x,z,eye.x-x,dz,blocks))return;
  for(let depth=dz;depth>1;depth-=.5){
   const bounds=corridorAt(z+depth,blocks);
   for(const corner of corners){
    const d=corner.z-z;if(d<=EPS||d>depth)continue;
    const projected=x+(corner.x-x)*depth/d;
    if(corner.left)bounds.left=Math.max(bounds.left,projected+.006);
    else bounds.right=Math.min(bounds.right,projected-.006);
   }
   if(bounds.left<=bounds.right){eye.x=Math.max(bounds.left,Math.min(bounds.right,eye.x));eye.z=z+depth;return}
  }
 };
}

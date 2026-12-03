// Grid route finder for the street guide and the test robot.
// One distance field per shop / stop, built once; the bike walks downhill on it.
import {bound,obstacles,wet,allowedPier,floorAt,routes,local,shops,stops} from './town.mjs';

export const CELL=1.5;
const N=Math.floor(bound*2/CELL)+1;
const cx=i=>i*CELL-bound;
const ix=x=>Math.max(0,Math.min(N-1,Math.round((x+bound)/CELL)));

// Real floor heights; the roof gap is crossed with explicit jump links below.
const pathFloor=floorAt;
const floor=new Float32Array(N*N),open=new Uint8Array(N*N),wall=new Uint8Array(N*N),lift=new Uint8Array(N*N);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 const x=cx(i),z=cx(j),f=pathFloor(x,z),k=j*N+i;floor[k]=f;
 let ok=!(wet(x,z)&&!allowedPier(x,z))&&Math.abs(x)<bound-1&&Math.abs(z)<bound-1;
 if(ok)for(const o of obstacles){
  if(f>o.h+.08)continue;
  if(Math.abs(x-o.x)<o.w/2+1.05&&Math.abs(z-o.z)<o.d/2+1.05){ok=false;break}
 }
 wall[k]=ok?0:1;if(f>.3)lift[k]=1;
 // Keep elevated routes to their middle so the guide never hugs a ramp edge.
 if(ok&&f>.3)for(const r of routes.slice(0,2)){const p=local(r,x,z);if(p.t>=0&&p.t<=r.len&&Math.abs(p.n)<r.width/2&&Math.abs(p.n)>r.width/2-1.1)ok=false}
 open[k]=ok?1:0;
}
// Roof jump: lip cells (just before the gap) reach landing cells 7.5 m further on.
const jumps=new Map(),leap=new Map();
{const r=routes[0];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;if(!open[k])continue;const p=local(r,cx(i),cx(j));
  if(p.t>18.5&&p.t<=20.5&&Math.abs(p.n)<r.width/2-1.1){
   const lx=r.x+r.dx*(p.t+7.5)-r.dz*p.n,lz=r.z+r.dz*(p.t+7.5)+r.dx*p.n,q=Math.round((lz+bound)/CELL)*N+Math.round((lx+bound)/CELL);
   if(open[q]){if(!jumps.has(q))jumps.set(q,[]);jumps.get(q).push(k);leap.set(k,q)}
  }}
}
const steps=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
// Cells near walls cost more, so the guide keeps to the middle of the street.
const clear=new Uint8Array(N*N).fill(9);
{let ring=[];for(let k=0;k<N*N;k++){
  let cliff=wall[k];const i=k%N,j=(k-i)/N;
  // A ledge the scooter cannot climb counts as a wall for clearance.
  if(!cliff)for(const [di,dj] of steps){const a=i+di,b=j+dj;if(a<0||b<0||a>=N||b>=N)continue;if(floor[b*N+a]-floor[k]>.8){cliff=1;break}}
  if(cliff){clear[k]=0;ring.push(k)}}
 for(let r=1;r<4;r++){const next=[];for(const k of ring){const i=k%N,j=(k-i)/N;for(const [di,dj] of steps){const a=i+di,b=j+dj;if(a<0||b<0||a>=N||b>=N)continue;const q=b*N+a;if(clear[q]>r){clear[q]=r;next.push(q)}}}ring=next}}
const toll=[0,1.6,.7,.25,0,0,0,0,0,0];
function nearestOpen(x,z){
 let best=-1,bd=1e9;const i0=ix(x),j0=ix(z);
 for(let r=0;r<8&&best<0;r++)for(let j=j0-r;j<=j0+r;j++)for(let i=i0-r;i<=i0+r;i++){
  if(i<0||j<0||i>=N||j>=N||!open[j*N+i])continue;
  const d=(cx(i)-x)**2+(cx(j)-z)**2;if(d<bd){bd=d;best=j*N+i}
 }
 return best;
}
// Reverse Dijkstra: dist[k] = route length from cell k to the target.
function field(x,z){
 const dist=new Float32Array(N*N).fill(Infinity),start=nearestOpen(x,z);
 const heap=[];const push=(d,k)=>{heap.push([d,k]);let c=heap.length-1;while(c>0){const p=(c-1)>>1;if(heap[p][0]<=heap[c][0])break;[heap[p],heap[c]]=[heap[c],heap[p]];c=p}};
 const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let c=0;for(;;){const l=c*2+1,r=l+1;let m=c;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===c)break;[heap[m],heap[c]]=[heap[c],heap[m]];c=m}}return top};
 dist[start]=0;push(0,start);
 while(heap.length){
  const [d,k]=pop();if(d>dist[k])continue;const i=k%N,j=(k-i)/N;
  for(const [di,dj,w] of steps){
   const a=i+di,b=j+dj;if(a<0||b<0||a>=N||b>=N)continue;const q=b*N+a;if(!open[q])continue;
   if(di&&dj&&(!open[j*N+a]||!open[b*N+i]))continue;
   // Travelling q -> k: the bike may climb at most 0.8 per cell.
   if(floor[k]-floor[q]>.8)continue;
   const nd=Math.fround(d+w*CELL*(lift[q]?.8:1+toll[clear[q]]+(clear[q]===0?2.5:0)));if(nd<dist[q]){dist[q]=nd;push(nd,q)}
  }
  for(const q of jumps.get(k)||[]){const nd=Math.fround(d+7.5);if(nd<dist[q]){dist[q]=nd;push(nd,q)}}
 }
 return dist;
}
export const fields=new Map();
for(const p of [...shops,...stops])fields.set(p.id,field(p.x,p.z));

// Pick the cell under the rider at the rider's own height, so a scooter in the
// alley under the roof gap is not mistaken for one standing on the roof.
function cellOf(x,z,y){
 const k=ix(z)*N+ix(x);
 if(y===undefined)return open[k]?k:nearestOpen(x,z);
 if(open[k]&&Math.abs(floor[k]-y)<.9)return k;
 let best=-1,bd=1e9;const i0=ix(x),j0=ix(z);
 for(let j=j0-2;j<=j0+2;j++)for(let i=i0-2;i<=i0+2;i++){
  if(i<0||j<0||i>=N||j>=N)continue;const q=j*N+i;if(!open[q]||Math.abs(floor[q]-y)>=.9)continue;
  const d=(cx(i)-x)**2+(cx(j)-z)**2;if(d<bd){bd=d;best=q}
 }
 return best>=0?best:open[k]?k:nearestOpen(x,z);
}
// Route length from a world point to a shop or stop.
export function routeDistance(id,x,z,y){
 const d=fields.get(id),k=cellOf(x,z,y);
 if(k<0)return 1e4;const v=d[k];return Number.isFinite(v)?v:1e4;
}
// Polyline of world points from (x,z) towards the target, at most maxLen long.
export function routePath(id,x,z,maxLen=40,y){
 const d=fields.get(id),out=[{x,z}];let k=cellOf(x,z,y);if(k<0)return out;
 let len=0,px=x,pz=z;
 for(let n=0;n<200&&d[k]>0&&len<maxLen;n++){
  const i=k%N,j=(k-i)/N;let best=k,bv=d[k];
  for(const [di,dj] of steps){const a=i+di,b=j+dj;if(a<0||b<0||a>=N||b>=N)continue;const q=b*N+a;
   // Only steps the scooter can really take: no climbing ledges, no cutting corners.
   if(!open[q]||floor[q]-floor[k]>.8||(di&&dj&&(!open[j*N+a]||!open[b*N+i])))continue;
   if(d[q]<bv){bv=d[q];best=q}}
  const lq=leap.get(k);if(lq!==undefined&&d[lq]+7.5<=d[k]+.01&&d[lq]<bv){bv=d[lq];best=lq}
  if(best===k)break;k=best;
  const qx=cx(k%N),qz=cx((k-k%N)/N);len+=Math.hypot(qx-px,qz-pz);px=qx;pz=qz;out.push({x:qx,z:qz});
 }
 return out;
}
export function pointAhead(path,ahead){
 let left=ahead;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],l=Math.hypot(b.x-a.x,b.z-a.z);
  if(l>=left){const t=left/l;return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}}
  left-=l;
 }
 return path[path.length-1];
}
export const shopToStop=Object.fromEntries(shops.map(p=>[p.id,Object.fromEntries(stops.map(q=>[q.id,routeDistance(q.id,p.x,p.z)]))]));

// 被狗遛了 — things laid along the streets: bone trails, golden bones, smashables, people out walking.
// Pure data, no DOM.
import {walkable,rounds,areaOf} from './world.mjs';
const all={A:true,B:true,C:true};
const clearOf=(x,z,m)=>walkable(x,z,all,m)&&!rounds.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+m)**2);
// Street and path centre lines: [x0,z0,x1,z1].
export const LINES=[
 [-26.5,-21,-26.5,38],[26.5,-21,26.5,38],[-30,-20,30,-20],[-30,35,30,35],
 [-21,6,-3,6],[3,6,21,6],[0,-15,0,3],[0,9,0,29],[-12,-15,-12,29],[12,-15,12,14],
 [-44,-38,44,-38],[-40,-48,40,-48],[-40,-27,40,-27],
 [0,42,0,54],[0,60,0,76],[-44,57,-4,57],[4,57,44,57],[-44,44,44,44],[-44,71,44,71],
 // east: old-town streets, the port lane, the mall plaza
 [48,7,136,7],[92,-22,92,38],[50,-.75,86,-.75],[100,36,136,36],[48,-38,136,-38],[92,-26,92,-52],[48,44,96,44],[52,55,92,55],[100,56,136,56],[56,77,92,77]
];
export const bones=[];
for(const [x0,z0,x1,z1] of LINES){
 const L=Math.hypot(x1-x0,z1-z0),n=Math.floor(L/2.4);
 for(let i=0;i<=n;i++){const t=i/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;if(i%9>5)continue;if(clearOf(x,z,.7))bones.push({x,z,area:areaOf(z,x),gold:false})}
}
// Rings round some posts: swing round them to sweep the whole ring.
let k=0;for(const o of rounds){if(!o.post||o.kind==='fountain'||o.kind==='hydrant')continue;if(k++%3)continue;
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2,x=o.x+Math.cos(a)*2.6,z=o.z+Math.sin(a)*2.6;if(clearOf(x,z,.5))bones.push({x,z,area:areaOf(z,x),gold:false,ring:true})}}
// Golden bones: a big treat, refills grip.
for(const [x,z] of [[-26.5,0],[26.5,20],[0,-17],[-15,30],[15,-2],[-30,-38],[30,-38],[0,-48],[-30,57],[30,71],[0,66]])if(clearOf(x,z,.6))bones.push({x,z,area:areaOf(z,x),gold:true});
bones.forEach((b,i)=>b.id=i);
// Things to knock flying.
export const smash=[];
const kinds=['can','cone','box','pot'];
for(const [x0,z0,x1,z1] of LINES){const L=Math.hypot(x1-x0,z1-z0),n=Math.floor(L/11);
 for(let i=1;i<n;i++){const t=(i+.5)/n,nx=-(z1-z0)/L,nz=(x1-x0)/L,side=i%2?1:-1,x=x0+(x1-x0)*t+nx*side*2.2,z=z0+(z1-z0)*t+nz*side*2.2;
  if(clearOf(x,z,.5))smash.push({id:smash.length,x,z,kind:kinds[(i+Math.round(x))&3],area:areaOf(z,x)})}}
// People out for a walk, pacing a stretch of street.
export const walkers=[];
[[0,0],[1,1],[2,0],[3,1],[6,0],[7,1],[10,0],[11,1],[13,0],[15,1],[17,0],[18,1],[19,0],[19,1],[20,0],[21,1],[23,0],[23,1],[24,0],[25,1],[26,0],[27,1],[28,0],[26,1]].forEach(([li,dir],i)=>{const l=LINES[li];walkers.push({id:i,line:l,t:(i*.37)%1,dir:dir?1:-1,area:areaOf((l[1]+l[3])/2,(l[0]+l[2])/2),look:i%6})});

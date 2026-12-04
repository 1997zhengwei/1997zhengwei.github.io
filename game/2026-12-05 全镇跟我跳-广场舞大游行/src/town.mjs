// Town layout for 全镇跟我跳. x runs east, z runs south (north = -z).
// South: 老街 (district A, open from the start). North across the canal:
// 码头夜市 (district B), reached by three bridges that open at rider rank 3.
export const BOUND=62;
export const ROAD=4;                       // half width of a road
export const vRoads=[-36,0,36];            // x of north-south roads; x=0 is the pedestrian street
export const hRoads=[-38,0,34];            // z of east-west roads
export const canal={z0:-18,z1:-14};        // water between the districts
export const harbor=-56;                   // open water north of this z
export const bridges=vRoads.map(x=>({x,z:-16,w:8}));
export const districts=[{id:'A',name:'老街'},{id:'B',name:'码头夜市'}];
export const districtOf=z=>z<-16?'B':'A';

function rng(seed){return ()=>{seed=(seed*16807)%2147483647;return seed/2147483647}}
const R=rng(20261204);

// Plazas: each has a round stage. Dancing the line through a ready stage is the big refill.
export const stages=[
 {id:'clock',name:'钟楼广场',x:-18,z:17,r:5.5,d:'A'},
 {id:'park',name:'公园广场',x:18,z:17,r:5.5,d:'A'},
 {id:'market',name:'菜场口',x:-51,z:50,r:5,d:'A'},
 {id:'pier',name:'码头舞台',x:-18,z:-27,r:5.5,d:'B'},
 {id:'night',name:'夜市广场',x:18,z:-48,r:5.5,d:'B'}
];
// Blocks between roads, then buildings along their edges.
const xs=[[-62,-40],[-32,-4],[4,32],[40,62]];
const zs=[[-54,-42],[-34,-19],[-13,-4],[4,30],[38,62]];
const signs=['王记面馆','好运超市','老街茶铺','福满楼','小李理发','晨光书店','春风药房','阿香包子','五金杂货','红星照相','糖水铺','裁缝店','烧烤','水果摊','花店','奶茶','渔具','海鲜大排档','冰室','锁匠'];
const facades=['#f6c9a0','#f3dfb0','#e9a98f','#a9d3c9','#f2b8b8','#cfd9a8','#f7d58c','#b7c6e8'];
const roofs=['#b9564a','#5b8c8a','#c27b4c','#6f7fa8','#a44c5c'];
export const buildings=[];
let signIx=0;
for(const [x0,x1] of xs)for(const [z0,z1] of zs){
 const plaza=stages.find(p=>p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1);
 const depth=z1-z0<12?5:5.5;
 const rows=z1-z0<12?[[z0+1.5,z0+1.5+depth]]:[[z0+1.5,z0+1.5+depth],[z1-1.5-depth,z1-1.5]];
 for(const [a,b] of rows){
  let x=x0+1.5;
  while(x<x1-5){
   const w=Math.min(x1-1.5-x,6+Math.floor(R()*5));
   if(w<4)break;
   const cx=x+w/2,cz=(a+b)/2;
   const nearPlaza=plaza&&Math.abs(cx-plaza.x)<7.5;
   if(!nearPlaza){
    const faceSouth=b<(z0+z1)/2?0:1; // row near block's north edge faces north
    buildings.push({x:cx,z:cz,w,d:b-a,h:5+Math.floor(R()*3)*1.6,color:facades[Math.floor(R()*facades.length)],roof:roofs[Math.floor(R()*roofs.length)],
     face:faceSouth?1:-1,sign:R()<.7?signs[signIx++%signs.length]:'',d0:cz<-16?'B':'A'});
   }
   x+=w+(R()<.35?3.2:0.4); // occasional alley
  }
 }
}
// Street lamps on the sidewalks. Lighting them as the line passes gives a little charge.
export const lamps=[];
for(const x of vRoads)for(let z=-52;z<=60;z+=10){
 if(hRoads.some(h=>Math.abs(h-z)<7)||(z>-21&&z<-11))continue;
 lamps.push({x:x+(lamps.length%2?5:-5),z});
}
for(const z of hRoads)for(let x=-58;x<=58;x+=10){
 if(vRoads.some(v=>Math.abs(v-x)<7))continue;
 lamps.push({x,z:z+(lamps.length%2?5:-5)});
}
for(const l of lamps)l.d=districtOf(l.z);
// Trees and benches decorate courtyards; they do not block.
export const trees=[];
for(const s of stages)for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.3;trees.push({x:s.x+Math.cos(a)*(s.r+3.2),z:s.z+Math.sin(a)*(s.r+3.2)})}

// ---- walkability -------------------------------------------------------
export function wet(x,z,open){
 if(z<harbor)return true;
 if(z>canal.z0&&z<canal.z1)return !bridges.some(b=>Math.abs(x-b.x)<b.w/2)||!open;
 return false;
}
export function inBuilding(x,z,m=0){
 for(const b of buildings)if(Math.abs(x-b.x)<b.w/2+m&&Math.abs(z-b.z)<b.d/2+m)return b;
 return null;
}
export function walkable(x,z,open,m=.45){
 return Math.abs(x)<BOUND&&Math.abs(z)<BOUND&&!wet(x,z,open)&&!inBuilding(x,z,m);
}
export const onRoad=(x,z)=>vRoads.some(v=>v!==0&&Math.abs(x-v)<ROAD)||hRoads.some(h=>Math.abs(z-h)<ROAD);

// ---- traffic loops (lane centre lines). x=0 is car free except where cross streets meet it.
function loop(points){
 const segs=[];let len=0;
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);segs.push({ax:a[0],az:a[1],dx:(b[0]-a[0])/l,dz:(b[1]-a[1])/l,l,start:len});len+=l}
 return {segs,len};
}
export const loops={
 inner:loop([[-33.5,2.5],[33.5,2.5],[33.5,31.5],[-33.5,31.5]]),
 outer:loop([[-38.5,-2.5],[-38.5,36.5],[38.5,36.5],[38.5,-2.5]]),
 dock:loop([[-58,-35.5],[58,-35.5],[58,-40.5],[-58,-40.5]])
};
export function onLoop(L,d){
 d=((d%L.len)+L.len)%L.len;
 for(const s of L.segs)if(d<=s.start+s.l){const t=d-s.start;return {x:s.ax+s.dx*t,z:s.az+s.dz*t,dx:s.dx,dz:s.dz}}
 const s=L.segs[0];return {x:s.ax,z:s.az,dx:s.dx,dz:s.dz};
}

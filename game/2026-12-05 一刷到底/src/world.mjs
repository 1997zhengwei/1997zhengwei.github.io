// 一刷到底 — the town map. Pure data (no DOM) so the node robots can load it.
// World: x ∈ [-40,40], z ∈ [-192,0] (north is −z). Three districts stacked northwards,
// each a 72×64 m grid of streets. Every street segment is a "region": paint ≥ THRESH of
// its cells and it comes alive.
export const CELL=.5,X0=-40,X1=40,ZN=-192,ZS=0,GW=160,GH=384,DZ=64,PX=8,THRESH=.9,NP=12;
export const toI=x=>Math.floor((x-X0)/CELL),toJ=z=>Math.floor((z-ZN)/CELL);
export const cellX=i=>X0+(i+.5)*CELL,cellZ=j=>ZN+(j+.5)*CELL;
export const cellAt=(x,z)=>{const i=toI(x),j=toJ(z);return i<0||j<0||i>=GW||j>=GH?-1:j*GW+i};
export const districtOf=z=>Math.max(0,Math.min(2,Math.floor(-z/DZ)));

export const DISTRICTS=[
 {id:0,name:'老街',lv:1,road:'#a7a39d',walk:'#d8d1c3',
  pal:['#ff6b8b','#ffb347','#5ec8ff','#6ee7a8','#ff8fd8','#ffd84a','#8f8bff','#4fd1c5'],
  plaza:[3.5,20.5,-36,-54],obstacle:{x:12,z:-45,r:3.1,kind:'fountain'}},
 {id:1,name:'码头',lv:3,road:'#9c9488',walk:'#cbc3b4',
  pal:['#ff7a59','#2ec4d6','#ffd166','#4f8cff','#ff5d8f','#7bd88f','#ffa94d','#5ad1ff'],
  plaza:[-20.5,-3.5,-10,-28],obstacle:{x:-12,z:-19,r:2.4,kind:'market'}},
 {id:2,name:'夜市',lv:5,road:'#4b4c58',walk:'#6d6a78',
  pal:['#ff4fd8','#3ef0ff','#b6ff3b','#ff8a3d','#a46bff','#ffe53b','#3bff9d','#ff4f6d'],
  plaza:[-20.5,-3.5,-36,-54],obstacle:{x:-12,z:-45,r:3,kind:'stage'}}
];

export const regions=[];
function addRegion(d,kind,x0,x1,za,zb,extra={}){
 const z0=Math.min(za,zb),z1=Math.max(za,zb);
 const r={id:regions.length,d,kind,x0,x1,z0,z1,cx:(x0+x1)/2,cz:(z0+z1)/2,total:0,...extra};
 regions.push(r);return r;
}
export const H_ROWS=[6,32,58],V_COLS=[-24,0,24],H_SEGS=[[-36,-12],[-12,12],[12,36]],V_SPANS=[[10,28],[36,54]];
for(const D of DISTRICTS){
 const zo=-DZ*D.id;
 for(const k of H_ROWS)for(const [a,b] of H_SEGS)addRegion(D.id,'h',a,b,zo-k-4,zo-k+4);
 for(const x of V_COLS)for(const [a,b] of V_SPANS)addRegion(D.id,'v',x-3.5,x+3.5,zo-a,zo-b);
 const p=D.plaza;addRegion(D.id,'plaza',p[0],p[1],zo+p[2],zo+p[3]);
 if(D.id<2)addRegion(D.id,'link',-3.5,3.5,zo-62,zo-66);
}
// Plaza centre piece + the paint shop kiosk next to its refill pad.
export const stations=DISTRICTS.map(D=>{
 const zo=-DZ*D.id,p=D.plaza,east=p[0]>0;
 const corner={x:east?p[1]:p[0],z:zo+p[3]};
 const sx=east?-1:1;
 return {d:D.id,kx:corner.x+sx*2.1,kz:corner.z+2.2,kr:1.6,x:corner.x+sx*2.6,z:corner.z+6,r:2};
});
export const obstacles=[];
for(const D of DISTRICTS){const o=D.obstacle;obstacles.push({x:o.x,z:o.z-DZ*D.id,r:o.r,kind:o.kind,d:D.id})}
for(const s of stations)obstacles.push({x:s.kx,z:s.kz,r:s.kr,kind:'kiosk',d:s.d});

// ---------- seasons ----------
// The town goes round 春 → 夏 → 秋 → 冬 → 春 (next year). Each season adds a few things on the
// street to paint around (parasols, pumpkins, snowmen) and shifts the paint colours.
export const SEASONS=[{id:'spring',name:'春',next:'迎接春天'},{id:'summer',name:'夏',next:'迎接夏天'},{id:'autumn',name:'秋',next:'迎接秋天'},{id:'winter',name:'冬',next:'迎接冬天'}];
export const seasonOf=n=>({kind:((n%4)+4)%4,year:Math.floor(n/4)+1});
const CANDS=[[-18,-6.6],[0,-45],[24,-19],[-6,-30.4],[18,-5.4],[-24,-19],[6,-59.6],[-30,-30.4],[30,-59.6]];
export const SEASON_OBSTACLES=[0,3,5,7]; // per district
export const seasonObstacles=[];
export let mapVersion=0,season=0;
// Cell → region (−1: not walkable).
export const cellRegion=new Int16Array(GW*GH).fill(-1);
function computeCells(){
 cellRegion.fill(-1);for(const r of regions)r.total=0;
 const all=[...obstacles,...seasonObstacles];
 for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
  const x=cellX(i),z=cellZ(j);let id=-1;
  for(const r of regions)if(x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1){id=r.id;break}
  if(id>=0)for(const o of all)if(Math.hypot(x-o.x,z-o.z)<o.r+.15){id=-1;break}
  cellRegion[j*GW+i]=id;if(id>=0)regions[id].total++;
 }
 for(const r of regions)r.area=r.total*CELL*CELL;
 mapVersion++;
}
// Colour helpers for the season's paint palette.
function toHsl(c){const n=parseInt(c.slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
 if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return [h,s,l]}
function fromHsl(h,s,l){const f=n=>{const k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))};return '#'+[f(0),f(8),f(4)].map(v=>v.toString(16).padStart(2,'0')).join('')}
export function seasonColor(c,kind){
 let [h,s,l]=toHsl(c);
 if(kind===1){s=Math.min(1,s*1.12);l=l*.97}
 if(kind===1)return fromHsl(h,s,l);
 if(kind===0)return c;
 // autumn leans to warm amber, winter to icy pastel (mixed in RGB so hues never wander)
 const n=parseInt(c.slice(1),16),rgb=[n>>16&255,n>>8&255,n&255],t=kind===2?[217,130,43]:[214,234,255],k=kind===2?.3:.32,f=kind===2?.96:1;
 return '#'+rgb.map((v,i)=>Math.round(Math.min(255,(v+(t[i]-v)*k)*f)).toString(16).padStart(2,'0')).join('');
}
export function setSeason(n){
 season=n;const {kind}=seasonOf(n);
 seasonObstacles.length=0;
 for(let d=0;d<3;d++)for(let i=0;i<SEASON_OBSTACLES[kind];i++){const c=CANDS[(d*3+i*2)%CANDS.length];seasonObstacles.push({x:c[0],z:c[1]-DZ*d,r:.95,kind:['','parasol','pumpkin','snowman'][kind],d})}
 computeCells();
 regions.forEach((r,k)=>{const D=DISTRICTS[r.d];r.base=r.kind==='plaza'?D.pal[7]:D.pal[(k*3+r.d)%7];r.color=seasonColor(r.base,kind)});
}
setSeason(0);
export const scoring=regions.filter(r=>r.kind!=='link');
export const districtRegions=DISTRICTS.map(D=>scoring.filter(r=>r.d===D.id).map(r=>r.id));

// Can the roller (radius .55) stand here, with `open` districts unlocked?
const R=.55;
export function walkable(x,z,open=3){const c=cellAt(x,z);if(c<0||cellRegion[c]<0)return false;return regions[cellRegion[c]].d<open}
export function free(x,z,open=3){
 return walkable(x,z,open)&&walkable(x+R,z,open)&&walkable(x-R,z,open)&&walkable(x,z+R,open)&&walkable(x,z-R,open)
  &&walkable(x+R*.7,z+R*.7,open)&&walkable(x-R*.7,z+R*.7,open)&&walkable(x+R*.7,z-R*.7,open)&&walkable(x-R*.7,z-R*.7,open);
}
export const startOf=d=>({x:0,z:-DZ*d-8,heading:0});

// ---------- scenery (view only, but kept here so it's one map) ----------
const rng=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(4242);
export const buildings=[],lamps=[],trees=[],residents=[],flags=[],boats=[],stalls=[],props=[];
const BCOL=[['#f08a6c','#c2543f'],['#f4c26b','#b7743a'],['#8fc7e8','#3f7fb4'],['#b7e08a','#5d9a4a'],['#f2a7c3','#c05b86'],['#c6b3f0','#7a5fc0'],['#f7e3b5','#c08a4a'],['#9fe0d0','#3c9c8a']];
const DCOL=[['#e9805e','#7a4a33'],['#5fb7d4','#2f5f7a'],['#f2c14e','#8a6a2a'],['#e8574a','#6a3a2a'],['#7fcf9a','#3a6a4a']];
function regionAtStreet(x,z){const c=cellAt(x,z);return c>=0?cellRegion[c]:-1}
// Blocks between streets; buildings line the sides that face an H street.
const COLS=[[-40,-27.5],[-20.5,-3.5],[3.5,20.5],[27.5,40]];
for(const D of DISTRICTS){
 const zo=-DZ*D.id,p=D.plaza;
 const rows=[[zo-28,zo-10],[zo-54,zo-36]];
 if(D.id===0)rows.push([zo-2,zo+14,'south']);
 if(D.id===2)rows.push([zo-78,zo-62,'north']); // the skyline north of the last street
 for(const [zN0,zS0,band] of rows)for(const [cx0,cx1] of COLS){
  const zN=Math.min(zN0,zS0),zS=Math.max(zN0,zS0);
  if(!band&&Math.abs(cx0-p[0])<.1&&Math.abs((zN-zo)-p[3])<.1)continue; // plaza block
  if(D.id===1&&cx0>20){boats.push({x:34,z:(zN+zS)/2,d:1,len:Math.min(12,zS-zN-3)});continue}
  const faces=band==='south'?[-1]:band==='north'?[1]:[-1,1];
  const bw=cx1-cx0-3.2,n=Math.max(1,Math.round(bw/7.2)),each=bw/n;
  for(const face of faces){
   const front=face<0?zN+1.6:zS-1.6,streetZ=face<0?zN-2:zS+2;
   for(let k=0;k<n;k++){
    const w=each-.5,x=cx0+1.6+each*(k+.5),dep=band?7:6.3;
    const z=front+(face<0?dep/2:-dep/2);
    const reg=regionAtStreet(x,streetZ);
    const h=D.id===0?6+Math.floor(rng()*3)*1.6:D.id===1?5+rng()*2.4:3.8+rng()*1.8;
    const [col,roof]=D.id===2?[['#8a6fd8','#5a4a9a'],['#d0609e','#8a3a6e'],['#5a8ae0','#3a5aa0'],['#4fb5aa','#2f7a74']][Math.floor(rng()*4)]:D.id===1?DCOL[Math.floor(rng()*DCOL.length)]:BCOL[Math.floor(rng()*BCOL.length)];
    const b={d:D.id,x,z,w,dep,h,face,region:reg,color:col,roof,kind:D.id===1?'ware':D.id===2?'stall':'house',sign:D.id===2?['#ff4fd8','#3ef0ff','#b6ff3b','#ffe53b','#ff8a3d'][Math.floor(rng()*5)]:null};
    buildings.push(b);
   }
  }
 }
 // Lamps, trees and residents along every street segment.
 for(const r of regions){if(r.d!==D.id||r.kind==='link')continue;
  const spots=[];
  if(r.kind==='h')for(let x=r.x0+3;x<r.x1-1;x+=6)for(const s of [-1,1])spots.push({x,z:s<0?r.z0-.9:r.z1+.9,face:-s,along:'h'});
  if(r.kind==='v')for(let z=r.z0+2.5;z<r.z1-1;z+=5)for(const s of [-1,1])spots.push({x:s<0?r.x0-.9:r.x1+.9,z,face:0,side:-s,along:'v'});
  // Plazas: lamps and neighbours stand on the rim of the centre piece (not on the paving).
  if(r.kind==='plaza'){const o=obstacles.find(o=>o.d===r.d&&o.kind!=='kiosk');for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2;spots.push({x:o.x+Math.cos(a)*(o.r-.35),z:o.z+Math.sin(a)*(o.r-.35),face:0,plaza:true,a})}}
  let k=0;
  for(const s of spots){
   if(!s.plaza){const c=cellAt(s.x,s.z);if(c>=0&&cellRegion[c]>=0)continue;if(Math.abs(s.x)>39.4)continue}
   if(s.plaza){lamps.push({x:s.x,z:s.z,region:r.id,d:r.d});continue}
   if(k%2===0)lamps.push({x:s.x,z:s.z,region:r.id,d:r.d});
   else if(D.id===0)trees.push({x:s.x,z:s.z,region:r.id,d:r.d,s:.85+rng()*.3});
   else if(D.id===1)props.push({x:s.x,z:s.z,region:r.id,d:r.d,kind:rng()<.5?'barrel':'crate'});
   else stalls.push({x:s.x,z:s.z,region:r.id,d:r.d,face:s.face,side:s.side,c:r.color});
   k++;
  }
  // Two neighbours per street pop out when it comes alive.
  const doors=buildings.filter(b=>b.region===r.id);
  const pool=spots.filter(s=>{if(s.plaza)return true;const c=cellAt(s.x,s.z);return !(c>=0&&cellRegion[c]>=0)&&Math.abs(s.x)<39.4});
  for(let n=0;n<(r.kind==='plaza'?4:2);n++){
   let x,z,door=null,y=0;
   if(doors[n]){const b=doors[n];door={x:b.x,z:b.face<0?b.z-b.dep/2:b.z+b.dep/2};x=b.x+1.1;z=b.face<0?b.z-b.dep/2-1:b.z+b.dep/2+1}
   else if(r.kind==='plaza'){const o=obstacles.find(o=>o.d===r.d&&o.kind!=='kiosk'),a=n*Math.PI/2;x=o.x+Math.cos(a)*(o.r-.4);z=o.z+Math.sin(a)*(o.r-.4);y={fountain:.82,stage:.66}[o.kind]||0}
   else{const ok=pool.filter(s=>{const c=cellAt(s.x+(s.along==='h'?1.4:0),s.z+(s.along==='v'?1.4:0));return !(c>=0&&cellRegion[c]>=0)});const s=ok[(n*3+1)%Math.max(1,ok.length)];if(!s)continue;x=s.x+(s.along==='h'?1.4:0);z=s.z+(s.along==='v'?1.4:0)}
   residents.push({x,z,y,door,region:r.id,d:r.d,look:Math.floor(rng()*6),lx:r.cx,lz:r.cz});
  }
  // Bunting across the street.
  if(r.kind==='h'){let fx=r.cx;for(const off of [6,-6,9,-9,3,-3]){const x=r.cx+off,a=cellAt(x,r.z0-.9),b=cellAt(x,r.z1+.9);if(!(a>=0&&cellRegion[a]>=0)&&!(b>=0&&cellRegion[b]>=0)&&!lamps.some(l=>Math.abs(l.x-x)<1.2)){fx=x;break}}flags.push({x0:fx,z0:r.z0-.9,x1:fx,z1:r.z1+.9,region:r.id,d:r.d})}
  if(r.kind==='v'){let fz=null;for(const off of [0,4,-4,6,-6]){const z=r.cz+off,a=cellAt(r.x0-.9,z),b=cellAt(r.x1+.9,z);if(!(a>=0&&cellRegion[a]>=0)&&!(b>=0&&cellRegion[b]>=0)){fz=z;break}}if(fz!==null)flags.push({x0:r.x0-.9,z0:fz,x1:r.x1+.9,z1:fz,region:r.id,d:r.d})}
 }
}
// The sprinkler truck's loop in each district (all on walkable lanes).
export const truckRoutes=DISTRICTS.map(D=>{const zo=-DZ*D.id;return [[-22.5,zo-33.5],[22.5,zo-33.5],[22.5,zo-56.5],[-22.5,zo-56.5]].map(([x,z])=>({x,z}))});
export const gates=[{d:1,x:0,z:-64},{d:2,x:0,z:-128}];

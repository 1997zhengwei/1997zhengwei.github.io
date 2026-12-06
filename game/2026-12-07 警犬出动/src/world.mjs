// 警犬出动 — the town. Pure data + geometry tests, no DOM (node runs it for the robots).
// x runs east, z runs south (north = -z). Six areas, two columns:
//   west (x < 46):  B 海边步道 Lv3 | A 公园街区 (start) | C 夜市 Lv6
//   east (x > 46):  E 港口码头 Lv8 | D 老城小巷 Lv4     | F 商场广场 Lv10
export const X0=-46,X1=138,Z0=-62,Z1=78,SEA=-55,MID=46;
export const AREAS=[{id:'A',name:'公园街区',lv:1},{id:'B',name:'海边步道',lv:3},{id:'D',name:'老城小巷',lv:4},{id:'C',name:'夜市',lv:5},{id:'E',name:'港口码头',lv:7},{id:'F',name:'商场广场',lv:9}];
export const areaOf=(z,x=0)=>x>MID?(z<-24?'E':z>40?'F':'D'):(z<-24?'B':z>40?'C':'A');
export const openOf=lv=>({A:true,B:lv>=3,D:lv>=4,C:lv>=5,E:lv>=7,F:lv>=9});
// Fences between areas, each with a gate; a gate opens with the area it leads into.
// axis 'z': runs along z = at (x from..to); axis 'x': runs along x = at (z from..to).
export const FENCES=[
 {id:'B',axis:'z',at:-24,from:X0,to:MID,gap:[-5,5]},{id:'C',axis:'z',at:40,from:X0,to:MID,gap:[-5,5]},
 {id:'D',axis:'x',at:MID,from:-24,to:40,gap:[5,9.4]},{id:'E',axis:'x',at:MID,from:SEA,to:-24,gap:[-42,-34]},{id:'F',axis:'x',at:MID,from:40,to:Z1,gap:[53,61]},
 {id:'E',axis:'z',at:-24,from:MID,to:X1,gap:[88,96]},{id:'F',axis:'z',at:40,from:MID,to:X1,gap:[88,96]}
].map(f=>({...f,lv:AREAS.find(a=>a.id===f.id).lv}));

// ---- solid boxes (houses, huts, stalls, carts, benches, tower). r = rotation steps of 90°.
export const boxes=[];
// Houses with an owner at the door. face: direction the door looks (unit x/z).
export const homes=[];
function home(kind,x,z,w,d,fx,fz,color,roof,area){
 const b={kind,x,z,w,d,color,roof,area};boxes.push(b);
 const hx=fx?x+fx*(w/2):x,hz=fz?z+fz*(d/2):z;
 const h={id:homes.length,kind,area,box:b,fx,fz,door:{x:hx+fx*1.6,z:hz+fz*1.6},stand:{x:hx+fx*1.1+fz*1.4,z:hz+fz*1.1-fx*1.4},color};
 homes.push(h);return h;
}
const wall=['#f6c9a0','#a9d3c9','#f3dfb0','#f2b8b8','#cfd9a8','#b7c6e8','#f7d58c','#e9b8d8'];
const roofs=['#c0584a','#4f8c8a','#c9813e','#6f7fa8','#a44c5c','#5d8f5a'];
[-14,0,14,28].forEach((z,i)=>{home('house',-37,z,11,9,1,0,wall[i],roofs[i],'A');home('house',37,z,11,9,-1,0,wall[i+4],roofs[(i+3)%6],'A')});
export const adopt=home('adopt',14,35.6,7,5,0,-1,'#ffe1a8','#e86a4a','A'); // 领养站: any happy stray goes here
[-34,-14,14,34].forEach((x,i)=>home('hut',x,-29.5,7,5,0,-1,['#7fc8e8','#ffb2a0','#ffe08a','#a8e0b8'][i],['#ffffff','#e85a4a','#3f8fd1','#f0b53c'][i],'B'));
const stallCols=['#e8574a','#3f9a8a','#f0b53c','#6e7fc8','#d95a9a','#4aa0d8','#e88a3a','#7a5ac8'];
export const stalls=[];
[50,64].forEach((z,j)=>[-32,-18,18,32].forEach((x,i)=>{
 const k=j*4+i,isHome=(k%2===0);
 if(isHome)home('stall',x,z,8,4,0,j?1:-1,stallCols[k],stallCols[k],'C');
 else{const b={kind:'stall',x,z,w:8,d:4,color:stallCols[k],roof:stallCols[k],area:'C'};boxes.push(b);stalls.push(b)}
}));
// Food carts: dogs that smell them bolt over. spot = where the dog stands to beg.
export const foods=[];
function food(kind,x,z,w,d,sx,sz,area){const b={kind,x,z,w,d,area};boxes.push(b);foods.push({id:'f'+foods.length,kind,x:sx,z:sz,area,box:b})}
food('sausage',-8,-10,2.6,1.4,-8,-8.4,'A');
food('icecream',-6,-38,2.6,1.4,-6,-36.4,'B');
foods.push({id:'f2',kind:'skewer',x:stalls[0].x,z:stalls[0].z+2.7,area:'C',box:stalls[0]});
foods.push({id:'f3',kind:'fishball',x:stalls[3].x,z:stalls[3].z-2.7,area:'C',box:stalls[3]});
// Benches: sit here (stop walking) to get your breath back. face = the side you sit on.
export const benches=[];
function bench(x,z,fx,fz,area){const b={kind:'bench',x,z,w:fz?2.4:.8,d:fz?.8:2.4,area};boxes.push(b);benches.push({id:benches.length,x,z,fx,fz,seat:{x:x+fx*1.2,z:z+fz*1.2},area,box:b})}
bench(-10,1.4,0,1,'A');bench(10,10.6,0,-1,'A');bench(0,-13.6,0,1,'A');bench(-26.5,31,1,0,'A');
bench(-24,-42.8,0,1,'B');bench(20,-42.8,0,1,'B');
bench(-4,60.6,0,-1,'C');bench(4,53.4,0,1,'C');
boxes.push({kind:'tower',x:22,z:-50,w:2.6,d:2.6,area:'B'});

// ---- round things. post:true = a leash can wrap around it.
export const rounds=[];
function round(kind,x,z,r,area,post=true){const o={id:'r'+rounds.length,kind,x,z,r,area,post};rounds.push(o);return o}
round('fountain',0,6,2.3,'A');
for(const [x,z] of [[-17,-11],[-9,-13.5],[9,-13],[17,-11],[-18,-1],[18,-3],[-18,13],[-17,25],[-6,26],[6,27],[18,27],[-9,17],[3,17],[-22.8,-20],[22.8,-20],[-22.8,9],[22.8,9],[-22.8,26],[26,36],[-26,36]])round('tree',x,z,.45,'A');
for(const [x,z] of [[-5,-4],[5,-4],[-5,16],[5,16],[-13,6],[13,6],[-23.5,-12],[23.5,-12],[-23.5,4],[23.5,4],[-23.5,20],[23.5,20],[-14,-22],[14,-22],[-8,38],[8,38],[-20,38],[20,38]])round('lamp',x,z,.17,'A');
for(const [x,z] of [[-25,-6],[25,0],[-25,16],[25,24],[-11,-20],[0,33.5],[-37,-20]])round('hydrant',x,z,.26,'A');
for(const x of [-40,-28,-17,-6,7,16.4,30,41])round('palm',x,-43.6,.32,'B');
for(const x of [-24,-5,5,24])round('palm',x,-33.6,.32,'B');
for(const [x,z] of [[-32,-49],[-13,-51],[5,-48.5],[33,-51],[41,-47]])round('umbrella',x,z,.12,'B');
for(const [x,z] of [[-21,-36],[31,-36]])round('hydrant',x,z,.26,'B');
for(const z of [44,48,52,56,60,64,68,72,76])for(const x of [-8,8])round('lantern',x,z,.16,'C');
for(const [x,z] of [[-25,44],[25,44],[-25,71],[25,71],[-40,57],[40,57]])round('lantern',x,z,.16,'C');
round('bigtree',0,57,.7,'C');
for(const [x,z] of [[-13,57],[13,45],[-30,75]])round('hydrant',x,z,.26,'C');

// ============ east side ============
// D 老城小巷: a maze of old two-storey houses with narrow alleys; a high street (z 3–11) and
// a cross street (x 88–96) run through it.
const brick=['#e8c9a8','#f2ddc4','#d9a88a','#efe2c8','#c9b29a','#e6cfb6'],tiles=['#7a4a3a','#5a5a62','#8a5a3a','#4a5a6a'];
let oh=0;
for(const [x0,x1] of [[48.5,56.5],[60,68],[71.5,79.5],[99,107],[110.5,118.5],[122,130]])for(const [z0,z1] of [[-22,-15],[-11.5,-4.5],[14.5,21.5],[25,32]]){
 if(x0===60&&z0===14.5){oh++;continue} // a little square instead of a house
 boxes.push({kind:'oldhouse',x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,color:brick[oh%6],roof:tiles[oh%4],area:'D',face:z0<0?1:-1});oh++;
}
round('bigtree',64,18,.7,'D');
bench(64,15.4,0,1,'D');bench(64,20.6,0,-1,'D');
for(const x of [58.25,69.75,108.75,120.25])for(const z of [-13.25,23.25])round('pole',x,z,.14,'D');
for(let x=52;x<=134;x+=12)round('lamp',x,x%24===4?2.4:11.6,.17,'D');
for(const [x,z] of [[86,-10],[98,30],[134,-2],[82,36]])round('hydrant',x,z,.26,'D');
food('sausage',84,13,2.6,1.4,84,14.6,'D');
// E 港口码头: container stacks with alleys between, cranes and bollards on the quay.
export const cranes=[];
for(const [x0,x1] of [[48,60],[63.5,75.5],[79,86],[98,110],[113.5,125.5],[129,137]]){
 boxes.push({kind:'containers',x:(x0+x1)/2,z:-29.5,w:x1-x0,d:6,area:'E',seed:x0});
 boxes.push({kind:'containers',x:(x0+x1)/2,z:-48.5,w:x1-x0,d:6,area:'E',seed:x0+7});
}
for(const cx of [70,116]){cranes.push({x:cx,z:-53.4});for(const s of [-1,1])round('craneleg',cx+s*4,-53.4,.45,'E')}
for(let x=50;x<=136;x+=8)if(Math.abs(x-70)>5&&Math.abs(x-116)>5)round('bollard',x,-54.2,.25,'E');
for(const x of [52,64,76,100,112,124,136])round('lamp',x,-34.4,.17,'E');
food('icecream',100,-43.6,2.6,1.4,100,-42,'E');
// F 商场广场: a big mall, a tiled plaza with planters, kiosks and flagpoles.
boxes.push({kind:'mall',x:117,z:68,w:38,d:18,area:'F'});
for(const [x,z] of [[60,50],[78,50],[60,68],[78,68],[69,59]])boxes.push({kind:'planter',x,z,w:4,d:4,area:'F'});
for(const [x,z,c] of [[52,73,'#ff7ab0'],[88,73,'#3fa9f5'],[106,47,'#ffc93c'],[128,47,'#5fd08e']])boxes.push({kind:'kiosk',x,z,w:3,d:3,color:c,area:'F'});
foods.push({id:'f'+foods.length,kind:'tea',x:52,z:70.8,area:'F',box:boxes[boxes.length-4]});
for(let x=102;x<=134;x+=8)round('flag',x,57.6,.12,'F');
for(const [x,z] of [[52,46],[70,46],[86,46],[52,62],[86,62],[70,76]])round('lamp',x,z,.17,'F');
bench(69,53.4,0,-1,'F');bench(69,64.6,0,1,'F');
for(const [x,z] of [[94,52],[48,58]])round('hydrant',x,z,.26,'F');
export const posts=rounds.filter(o=>o.post);
export const hydrants=rounds.filter(o=>o.kind==='hydrant');
export const pond={x:12,z:20,rx:5,rz:3.2};
// Balls on the grass and the sand; NPC dogs that want a sniff; where cats and gulls hang out.
export const balls=[{id:'b0',x:-12,z:21,area:'A'},{id:'b1',x:14,z:-6,area:'A'},{id:'b2',x:-20,z:-50,area:'B'},{id:'b3',x:13,z:-52,area:'B'},{id:'b4',x:0,z:72,area:'C'}];
export const pals=[{id:'p0',x:-15,z:-6,breed:'golden',area:'A',ry:.6},{id:'p1',x:17,z:15,breed:'chi',area:'A',ry:-2.2},{id:'p2',x:33,z:-47,breed:'shiba',area:'B',ry:2.6},{id:'p3',x:-26,z:57,breed:'husky',area:'C',ry:1.2},{id:'p4',x:27,z:68,breed:'dach',area:'C',ry:-1},{id:'p5',x:66,z:23,breed:'corgi',area:'D',ry:2},{id:'p6',x:92,z:-30,breed:'husky',area:'E',ry:-1.5},{id:'p7',x:84,z:56,breed:'golden',area:'F',ry:.4}];
export const catSpots=[{x:-28,z:-9,area:'A'},{x:28,z:12,area:'A'},{x:-2,z:22,area:'A'},{x:-20,z:34,area:'A'},{x:-30,z:-50,area:'B',gull:1},{x:0,z:-46,area:'B',gull:1},{x:30,z:-52,area:'B',gull:1},{x:-14,z:70,area:'C'},{x:14,z:56,area:'C'},{x:36,z:74,area:'C'},{x:58,z:-2,area:'D'},{x:120,z:36,area:'D'},{x:76,z:24,area:'D'},{x:62,z:-40,area:'E',gull:1},{x:108,z:-38,area:'E',gull:1},{x:130,z:-53,area:'E',gull:1},{x:64,z:76,area:'F'},{x:96,z:56,area:'F'}];

// ---- tests -----------------------------------------------------------------
export function inBox(x,z,m=0){for(const b of boxes)if(Math.abs(x-b.x)<b.w/2+m&&Math.abs(z-b.z)<b.d/2+m)return b;return null}
export function inPond(x,z,m=0){const dx=(x-pond.x)/(pond.rx+m),dz=(z-pond.z)/(pond.rz+m);return dx*dx+dz*dz<1}
function fenced(x,z,open,m){
 for(const f of FENCES){const a=f.axis==='z'?z:x,b=f.axis==='z'?x:z;
  if(Math.abs(a-f.at)<.3+m&&b>f.from-m&&b<f.to+m&&(!open[f.id]||b<f.gap[0]+m||b>f.gap[1]-m))return true}
 return false;
}
// Walkable ground (round things are handled as push-outs, except the fountain which is big).
export function walkable(x,z,open,m=.35){
 if(x<X0+m||x>X1-m||z<Math.max(Z0,SEA)+m||z>Z1-m)return false;
 if(!open[areaOf(z,x)])return false;
 if(fenced(x,z,open,m)||inBox(x,z,m)||inPond(x,z,m))return false;
 const f=rounds[0];if((x-f.x)**2+(z-f.z)**2<(f.r+m)**2)return false;
 return true;
}
// Same, but also keeps clear of every round thing (used for spawning and the robot's paths).
export function roomy(x,z,open,m=.6){
 if(!walkable(x,z,open,m))return false;
 for(const o of rounds)if((x-o.x)**2+(z-o.z)**2<(o.r+m)**2)return false;
 return true;
}
export const activeRounds=open=>rounds.filter(o=>open[o.area]);

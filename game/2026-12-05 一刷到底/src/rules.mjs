// 一刷到底 — rules. Pure logic, runs in node for the robot tests.
// You push a big roller through a grey town. Everything you roll over takes your colour and
// pattern, for good. A run lasts as long as the paint bucket: cans on the road, the plaza
// paint shop and finished streets top it up.
import {CELL,GW,GH,THRESH,NP,regions,cellRegion,cellAt,cellX,cellZ,free,walkable,startOf,stations,truckRoutes,DISTRICTS,districtRegions,scoring,seasonOf,setSeason,mapVersion,districtOf} from './world.mjs';

const R=.55;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const MAX_LV=10;
// Four classic upgrades with 10 tiers (tiers 6–10 open season by season) plus two tools that
// arrive with the seasons: a chick helper (summer) and an auto paint pump (autumn).
export const upgrades=[
 {id:'width',name:'大滚筒',val:[2.2,2.7,3.2,3.7,4.2,4.8,5.4,6,6.6,7.2,8],unit:'米',cost:[50,170,340,560,870,950,1150,1400,1700,2050]},
 {id:'tank',name:'大漆桶',val:[100,118,138,160,185,215,235,255,275,295,320],unit:'',cost:[40,160,310,540,840,900,1100,1350,1650,2000]},
 {id:'speed',name:'飞毛腿',val:[6,6.5,7,7.6,8.2,8.8,9.4,10,10.6,11.2,12],unit:'米/秒',cost:[50,170,340,560,870,950,1150,1400,1700,2050]},
 {id:'magnet',name:'吸漆磁铁',val:[1.4,2.6,3.8,5,6.2,7.5,9,10.5,12,13.5,15],unit:'米',cost:[30,120,250,450,700,800,1000,1250,1500,1800]},
 {id:'helper',name:'小鸡帮手',from:1,val:[0,1,2,3,4,5],unit:'',cost:[600,850,1150,1500,1900],fx:['','1 只','滚筒更宽','跑得更快','2 只','2 只 · 更宽更快']},
 {id:'pump',name:'自动漆泵',from:2,val:[0,.2,.4,.6,.8,1],unit:'/秒',cost:[700,950,1250,1600,2000]}
];
// How far each upgrade can go this season: 春 5 · 夏 7 · 秋 9 · 冬 10 tiers; tools from their season.
export function capOf(meta,id){const u=upgrades.find(u=>u.id===id),k=Math.min(3,meta.season||0);if(u.from!=null)return k>=u.from?u.cost.length:0;return [5,7,9,10][k]}
export const HELPER={n:[0,1,1,1,2,2],w:[0,1.2,1.6,1.6,1.6,2.1],v:[0,4,4.2,5.4,5.4,6.4]};
export const PATTERNS=[
 {id:'solid',name:'纯色',price:0},
 {id:'stripe',name:'条纹',price:null,lv:2},
 {id:'dot',name:'波点',price:170},
 {id:'check',name:'格子',price:280},
 {id:'heart',name:'爱心',price:420},
 {id:'rainbow',name:'彩虹',price:590},
 {id:'star',name:'星空',price:850},
 // Season trophies: finish every street in that season to keep its pattern.
 {id:'sakura',name:'樱花',price:null,season:0},
 {id:'wave',name:'浪花',price:null,season:1},
 {id:'maple',name:'枫叶',price:null,season:2},
 {id:'snow',name:'雪花',price:null,season:3}
];
export const patIndex=id=>Math.max(0,PATTERNS.findIndex(p=>p.id===id));
// Economy (coins per m², paint per second / per m²). Tuned with tests/career.mjs.
export const ECON={newRate:.06,reRate:.05,sprayEvery:18,helperRadius:11,sprayFor:3,washProb:.28,baseUse:1.5,newUse:.07,reUse:.04,idleUse:.9,can:14,canStep:2,station:.4,streetPaint:3,ramp:55,districtPaint:.3,cans:6,truckSpeed:3.2};
// Each season is a little harder than the last (and stays at winter+ from the second year on).
//  春 base · 夏 two sprinkler trucks · 秋 gusts blow leaves over your paint · 冬 icy roads + snow.
export function seasonRules(n=0){
 const {kind,year}=seasonOf(n),tier=Math.min(n,7);
 return {kind,year,tier,coin:1+.12*tier,ramp:Math.max(22,ECON.ramp-5.5*tier),trucks:kind===1?2:1,truckFrom:kind===1?1:2,sprayEvery:kind===1?14:ECON.sprayEvery,
  gust:kind===2?'leaf':kind===3?'snow':null,gustEvery:Math.max(6,10-tier*.5),gustRad:kind===3?1.25:1.4,
  turn:kind===3?5.2:11,grip:kind===3?1.7:5};
}
export const allDone=w=>scoring.every(r=>w.done[r.id]);
// Finish the season: keep its pattern, a bag of coins, and the town goes grey for the next one.
export const SEASON_BONUS=300;
export function nextSeason(meta){
 const n=meta.season||0,{kind}=seasonOf(n),p=PATTERNS.find(p=>p.season===kind),gift=p&&!meta.owned.includes(p.id)?p.id:null;
 if(gift)meta.owned.push(gift);
 meta.coins+=SEASON_BONUS;meta.total+=SEASON_BONUS;meta.season=n+1;meta.seasonRuns=0;
 setSeason(meta.season);
 return {gift,bonus:SEASON_BONUS,season:meta.season,world:freshWorld()};
}
const rankTitles=['刷墙新手','街角小刷','老街刷匠','码头漆王','夜市彩虹','全镇画家','色彩大师','传说刷神'];
export const rankNeed=lv=>lv<=1?0:50*lv*(lv-1);
export function rankOf(total){let lv=1;while(total>=rankNeed(lv+1))lv++;return lv}
export const rankTitle=lv=>rankTitles[Math.min(rankTitles.length-1,lv-1)];
export const openOf=total=>DISTRICTS.filter(D=>rankOf(total)>=D.lv).length;
export const gearVal=(id,lv=0)=>upgrades.find(u=>u.id===id).val[lv||0];

export function freshMeta(){return {coins:0,total:0,runs:0,best:0,gear:{width:0,tank:0,speed:0,magnet:0,helper:0,pump:0},owned:['solid'],pattern:'solid',streets:0,season:0,seasonRuns:0}}
export function buyUpgrade(meta,id){
 const u=upgrades.find(u=>u.id===id),lv=meta.gear[id]||0,price=lv<capOf(meta,id)?u?.cost[lv]:undefined;
 if(price===undefined||meta.coins<price)return false;meta.coins-=price;meta.gear[id]=lv+1;return true;
}
export function buyPattern(meta,id){
 const p=PATTERNS.find(p=>p.id===id);if(!p||meta.owned.includes(id)||p.price==null||meta.coins<p.price)return false;
 meta.coins-=p.price;meta.owned.push(id);meta.pattern=id;return true;
}

// ---------- the persistent town ----------
export function freshWorld(){const w={cells:new Uint8Array(GW*GH),done:new Uint8Array(regions.length),style:new Uint8Array(regions.length),dd:new Uint8Array(3)};return indexWorld(w)}
export function indexWorld(w){
 w.painted=new Int32Array(regions.length);w.per=new Int32Array(regions.length*NP);
 for(let c=0;c<w.cells.length;c++){const v=w.cells[c];if(!v)continue;const r=cellRegion[c];if(r<0){w.cells[c]=0;continue}w.painted[r]++;w.per[r*NP+v-1]++}
 return w;
}
export function encodeWorld(w){
 const out=[];let v=w.cells[0],n=0;
 for(let k=0;k<w.cells.length;k++){if(w.cells[k]===v)n++;else{out.push(v.toString(36)+n.toString(36));v=w.cells[k];n=1}}
 out.push(v.toString(36)+n.toString(36));
 const b36=a=>Array.from(a).map(x=>x.toString(36)).join('');
 return {v:1,cells:out.join(','),done:b36(w.done),style:b36(w.style),dd:b36(w.dd)};
}
export function decodeWorld(o){
 const w=freshWorld();if(!o||o.v!==1||typeof o.cells!=='string')return w;
 let k=0;for(const run of o.cells.split(',')){const v=parseInt(run[0],36),n=parseInt(run.slice(1),36);if(!(v>=0&&v<=PATTERNS.length)||!(n>0))break;w.cells.fill(v,k,Math.min(w.cells.length,k+n));k+=n;if(k>=w.cells.length)break}
 const digits=(s,arr)=>{if(typeof s==='string')for(let i=0;i<Math.min(s.length,arr.length);i++)arr[i]=parseInt(s[i],36)||0};
 digits(o.done,w.done);digits(o.style,w.style);digits(o.dd,w.dd);
 return indexWorld(w);
}
export const regionDone=(w,r)=>w.painted[r]>=THRESH*regions[r].total;
export function coverage(w,d){let p=0,t=0;for(const r of districtRegions[d]){p+=w.painted[r];t+=regions[r].total}return t?p/t:0}
export function patCoverage(w,d,pat){let p=0,t=0;for(const r of districtRegions[d]){p+=w.per[r*NP+pat];t+=regions[r].total}return t?p/t:0}
export const doneCount=(w,d)=>districtRegions[d].reduce((a,r)=>a+w.done[r],0);
export const totalDone=w=>scoring.reduce((a,r)=>a+w.done[r.id],0);

// Walkable spots per district for can spawns.
let spots=null,spotsV=-1;
function spotList(){if(spots&&spotsV===mapVersion)return spots;spotsV=mapVersion;spots=[[],[],[]];for(let j=0;j<GH;j+=2)for(let i=0;i<GW;i+=2){const c=j*GW+i,r=cellRegion[c];if(r<0)continue;const x=cellX(i),z=cellZ(j);if(free(x,z,3))spots[regions[r].d].push(c)}return spots}

export const streetBonus=R=>Math.round(12+R.area/12);
function rand(s){s.seed=(s.seed*16807)%2147483647;return s.seed/2147483647}
// Start where there is most left to do (newest district wins ties).
export function startDistrict(world,open,pat=0){
 // Unlit streets first: start in the district with the most of them left.
 let most=0,md=-1;for(let d=0;d<open;d++){const n=districtRegions[d].filter(r=>!world.done[r]).length;if(n>most){most=n;md=d}}
 if(md>=0)return md;
 let best=open-1,bc=Infinity;
 for(let d=open-1;d>=0;d--){const c=Math.min(coverage(world,d),patCoverage(world,d,pat)+.08);if(c<bc-.03){bc=c;best=d}}
 return best;
}
export function fresh(meta,world,seed=1,fx=false){
 const open=openOf(meta.total),d=startDistrict(world,open,patIndex(meta.pattern)),st=startOf(d),g={...meta.gear},rules=seasonRules(meta.season||0);
 const s={seed:Math.max(1,Math.floor(seed)%2147483646),x:st.x,z:st.z,heading:st.heading,want:st.heading,v:0,moving:0,started:false,over:false,time:0,
  open,home:d,gear:g,width:gearVal('width',g.width),max:gearVal('tank',g.tank),speed:gearVal('speed',g.speed),magnet:gearVal('magnet',g.magnet),
  pat:patIndex(meta.pattern),world,fx,runs:meta.runs,rules,season:meta.season||0,gustT:rules.gustEvery*.7,regen:gearVal('pump',g.pump),helpers:[],
  newCells:0,reCells:0,coins:0,streets:0,restyles:0,districts:0,combo:0,comboT:0,comboGap:9,maxCombo:0,
  cans:[],cansGot:0,canBudget:ECON.cans,used:[false,false,false],trucks:[],washed:0,low:false,bumpCool:0,stuck:0,
  events:[],strokes:[],washes:[],changed:[],region:-1,spin:0};
 s.paint=s.max;s.eL=s.eR=s.width/2;
 for(let k=0;k<ECON.cans;k++)spawnCan(s,true);
 for(let k=0;k<HELPER.n[g.helper||0];k++)s.helpers.push({x:s.x+(k?1.6:-1.6),z:s.z+1.5,h:0,tx:null,tz:null,retarget:0,spin:0,eL:.6,eR:.6,moving:0,w:HELPER.w[g.helper],v:HELPER.v[g.helper],stuck:0});
 // Sprinkler trucks (two in summer) in the district you start in, once it has finished streets.
 if(meta.runs>=rules.truckFrom&&doneCount(world,d)>=2){const route=truckRoutes[d],seg0=Math.floor(rand(s)*4);
  for(let k=0;k<rules.trucks;k++){const seg=(seg0+k*2)%4;s.trucks.push({d,route,seg,t:rand(s),x:route[seg].x,z:route[seg].z,h:0,phase:6+rand(s)*6+k*9,spray:false,wait:0,tick:0})}}
 return s;
}
export function canValue(g){return ECON.can+ECON.canStep*Math.min(5,g.magnet||0)}
export function spawnCan(s,initial=false){
 if(s.canBudget<=0&&!initial)return;
 const L=spotList();let best=null,bs=-1;
 for(let k=0;k<50;k++){
  const d=Math.floor(rand(s)*s.open),list=L[d];if(!list.length)continue;
  const c=list[Math.floor(rand(s)*list.length)],i=c%GW,j=(c-i)/GW,x=cellX(i),z=cellZ(j);
  const dist=Math.hypot(x-s.x,z-s.z);if(dist<7)continue;
  if(s.cans.some(o=>o.alive&&Math.hypot(o.x-x,o.z-z)<6))continue;
  const sc=(s.world.cells[c]===0?2:0)+(dist<40?1.5:0)+rand(s);
  if(sc>bs){bs=sc;best={x,z}}
 }
 if(!best)return;
 if(!initial)s.canBudget--;
 s.cans.push({x:best.x,z:best.z,alive:true,pull:false,t:0,id:s.cans.length});
}

// ---------- painting ----------
const inTri=(px,pz,ax,az,bx,bz,cx,cz)=>{
 const d1=(px-bx)*(az-bz)-(ax-bx)*(pz-bz),d2=(px-cx)*(bz-cz)-(bx-cx)*(pz-cz),d3=(px-ax)*(cz-az)-(cx-ax)*(pz-az);
 return !(((d1<0)||(d2<0)||(d3<0))&&((d1>0)||(d2>0)||(d3>0)));
};
function paintQuad(s,q){
 const w=s.world,p=s.pat+1;
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 for(let k=0;k<8;k+=2){x0=Math.min(x0,q[k]);x1=Math.max(x1,q[k]);z0=Math.min(z0,q[k+1]);z1=Math.max(z1,q[k+1])}
 const i0=Math.max(0,Math.floor((x0+40)/CELL)),i1=Math.min(GW-1,Math.floor((x1+40)/CELL)),j0=Math.max(0,Math.floor((z0+192)/CELL)),j1=Math.min(GH-1,Math.floor((z1+192)/CELL));
 let nNew=0,nRe=0;const touched=new Set();
 for(let j=j0;j<=j1;j++){const cz=cellZ(j);for(let i=i0;i<=i1;i++){
  const c=j*GW+i,r=cellRegion[c];if(r<0||regions[r].d>=s.open)continue;
  const v=w.cells[c];if(v===p)continue;
  const cx=cellX(i);
  if(!inTri(cx,cz,q[0],q[1],q[2],q[3],q[4],q[5])&&!inTri(cx,cz,q[0],q[1],q[4],q[5],q[6],q[7]))continue;
  if(v===0){nNew++;w.painted[r]++}else{nRe++;w.per[r*NP+v-1]--}
  w.per[r*NP+p-1]++;w.cells[c]=p;touched.add(r);
  if(s.fx)s.changed.push(c);
 }}
 return {nNew,nRe,touched};
}
function checkRegions(s,touched){
 const w=s.world;
 for(const r of touched){
  const R=regions[r];if(R.kind==='link')continue;
  if(!w.done[r]&&regionDone(w,r)){
   w.done[r]=1;w.style[r]=s.pat;s.streets++;
   const bonus=Math.round(streetBonus(R)*s.rules.coin);s.coins+=bonus;s.paint=Math.min(s.max,s.paint+ECON.streetPaint);
   s.events.push({type:'street',r,x:R.cx,z:R.cz,bonus,first:true});
   spawnCan(s);
   districtCheck(s,R.d);
  }else if(w.done[r]&&w.style[r]!==s.pat&&w.per[r*NP+s.pat]>=THRESH*R.total){
   w.style[r]=s.pat;s.restyles++;
   const bonus=Math.round(streetBonus(R)*.75*s.rules.coin);s.coins+=bonus;s.paint=Math.min(s.max,s.paint+ECON.streetPaint/2);
   s.events.push({type:'street',r,x:R.cx,z:R.cz,bonus,first:false});
   spawnCan(s);
   districtCheck(s,R.d);
  }
 }
}
function districtCheck(s,d){
 const w=s.world,list=districtRegions[d];
 if(!list.every(r=>w.done[r]))return;
 if(!w.dd[d]){w.dd[d]=1+s.pat;s.districts++;s.coins+=200;s.paint=Math.min(s.max,s.paint+s.max*ECON.districtPaint);s.events.push({type:'district',d,bonus:200,first:true});return}
 if(w.dd[d]!==1+s.pat&&list.every(r=>w.style[r]===s.pat)){w.dd[d]=1+s.pat;s.districts++;s.coins+=120;s.paint=Math.min(s.max,s.paint+s.max*ECON.districtPaint);s.events.push({type:'district',d,bonus:120,first:false})}
}
function washAt(s,x,z,rad,prob){
 const w=s.world,i0=Math.floor((x-rad+40)/CELL),i1=Math.floor((x+rad+40)/CELL),j0=Math.floor((z-rad+192)/CELL),j1=Math.floor((z+rad+192)/CELL);
 let n=0;
 for(let j=Math.max(0,j0);j<=Math.min(GH-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(GW-1,i1);i++){
  const c=j*GW+i,v=w.cells[c];if(!v)continue;
  if(Math.hypot(cellX(i)-x,cellZ(j)-z)>rad||rand(s)>prob)continue;
  const r=cellRegion[c];w.cells[c]=0;w.painted[r]--;w.per[r*NP+v-1]--;n++;
  if(s.fx){s.changed.push(c);s.washes.push(c)}
 }
 s.washed+=n;return n;
}

// The drum only reaches out as far as the street goes: each end stops at a kerb or anything
// standing on the road (fountain, stage, snowman…), so it never sinks into them.
function reach(s,x,z,ax,az,hw){for(let d=.25;d<hw;d+=.25)if(!walkable(x+ax*d,z+az*d,s.open))return Math.max(.3,d-.1);return hw}
function extents(s,o,hw){const c=Math.cos(o.h??o.heading),n=Math.sin(o.h??o.heading);o.eR=reach(s,o.x,o.z,c,n,hw);o.eL=reach(s,o.x,o.z,-c,-n,hw)}
// Chick helpers: each one trots to the nearest spot near you that still needs paint (unlit
// streets first) and rolls its own little roller over it. Free paint, same coins.
function needs(s,c){const r=cellRegion[c];if(r<0||regions[r].d>=s.open||regions[r].kind==='link')return 0;const v=s.world.cells[c];if(v===0)return 2;return v!==s.pat+1&&s.world.done[r]?1:0}
function stepHelper(s,h,dt){
 h.retarget-=dt;
 const far=Math.hypot(h.x-s.x,h.z-s.z)>ECON.helperRadius+3;
 if(h.retarget<=0||h.tx===null||far||Math.hypot(h.tx-h.x,h.tz-h.z)<.5){
  h.retarget=.6;let best=null,bs=-Infinity;
  if(!far)for(let k=0;k<36;k++){const a=rand(s)*6.283,d=1+rand(s)*ECON.helperRadius,x=s.x+Math.sin(a)*d,z=s.z-Math.cos(a)*d,c=cellAt(x,z);if(c<0)continue;const nd=needs(s,c);if(!nd||!free(x,z,s.open))continue;
   const sc=nd*4-Math.hypot(x-h.x,z-h.z)*.35;if(sc>bs){bs=sc;best=[x,z]}}
  if(best){h.tx=best[0];h.tz=best[1]}else{h.tx=s.x-Math.sin(s.heading)*2.5;h.tz=s.z+Math.cos(s.heading)*2.5}
 }
 // Fell far behind (you are fast): hop back next to you.
 const dist=Math.hypot(h.x-s.x,h.z-s.z);
 if(dist>24){const bx=s.x-Math.sin(s.heading)*2.2,bz=s.z+Math.cos(s.heading)*2.2;if(free(bx,bz,s.open)){h.x=bx;h.z=bz;h.tx=null;h.hop=1;return}}
 const want=Math.atan2(h.tx-h.x,-(h.tz-h.z)),oh=h.h;h.h=angle(h.h+clamp(angle(want-h.h),-9*dt,9*dt));
 const fx=Math.sin(h.h),fz=-Math.cos(h.h),st=(far?Math.max(h.v,s.speed*1.15):h.v)*dt,ox=h.x,oz=h.z;
 if(free(h.x+fx*st,h.z+fz*st,s.open)){h.x+=fx*st;h.z+=fz*st}
 else if(free(h.x+fx*st,h.z,s.open))h.x+=fx*st;
 else if(free(h.x,h.z+fz*st,s.open))h.z+=fz*st;
 else{h.retarget=0;h.stuck+=dt;if(h.stuck>1.5&&free(s.x,s.z,s.open)){h.x=s.x;h.z=s.z;h.stuck=0}}
 const moved=Math.hypot(h.x-ox,h.z-oz);h.moving=moved/dt;h.spin+=moved/.2;
 if(moved<.002){extents(s,h,h.w/2);return}
 const pL=h.eL,pR=h.eR,c0=Math.cos(oh),s0=Math.sin(oh),c1=Math.cos(h.h),s1=Math.sin(h.h);
 extents(s,h,h.w/2);
 const q=[ox-c0*pL,oz-s0*pL,ox+c0*pR,oz+s0*pR,h.x+c1*h.eR,h.z+s1*h.eR,h.x-c1*h.eL,h.z-s1*h.eL];
 const res=paintQuad(s,q);
 if(s.fx)s.strokes.push({q,pat:s.pat});
 const a=CELL*CELL,mult=1+.2*s.combo;
 s.newCells+=res.nNew;s.reCells+=res.nRe;s.coins+=(res.nNew*a*ECON.newRate+res.nRe*a*ECON.reRate)*mult*s.rules.coin;
 if(res.touched.size)checkRegions(s,res.touched);
}

// ---------- one step ----------
export function start(s){if(!s.started){s.started=true;s.events.push({type:'go'})}}
export function advance(s,dt,inp={}){
 if(s.over||dt<=0)return;
 if(inp.dir!=null&&Number.isFinite(inp.dir)){s.want=inp.dir;start(s)}
 if(!s.started)return;
 s.time+=dt;s.bumpCool-=dt;
 // Steering: the roller turns quickly towards where you point, slowing for hairpins.
 const da=angle(s.want-s.heading),turn=s.rules.turn;
 const ox=s.x,oz=s.z,oh=s.heading;
 s.heading=angle(s.heading+clamp(da,-turn*dt,turn*dt));
 const target=s.speed*(Math.abs(da)>1.3?.5:1);
 s.v+=(target-s.v)*Math.min(1,dt*s.rules.grip);
 const fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
 const n=Math.max(1,Math.ceil(s.v*dt/.2));let blocked=false;
 for(let k=0;k<n;k++){
  const st=s.v*dt/n;let nx=s.x+fx*st,nz=s.z+fz*st;
  if(free(nx,nz,s.open)){s.x=nx;s.z=nz}
  else if(Math.abs(fx)>.17&&free(nx,s.z,s.open))s.x=nx;
  else if(Math.abs(fz)>.17&&free(s.x,nz,s.open))s.z=nz;
  else{
   // Corner assist: glance off at 30° or 57°, keeping the side that worked last time.
   // When the way ahead is open and only a block corner hooks the roller's edge, it may also
   // step straight sideways off the corner (never along a flat wall it hits head-on).
   let ok=false;const ahead=walkable(s.x+fx*(R+.2),s.z+fz*(R+.2),s.open);
   for(const a of ahead?[.52,1,1.57]:[.52,1]){for(const sg of [s.side||1,-(s.side||1)]){const h=s.heading+a*sg,px=s.x+Math.sin(h)*st*Math.cos(a),pz=s.z-Math.cos(h)*st*Math.cos(a);
    if(free(px,pz,s.open)){s.x=px;s.z=pz;s.side=sg;ok=true;break}}if(ok)break}
   if(!ok){blocked=true;break}
  }
 }
 const moved=Math.hypot(s.x-ox,s.z-oz);s.moving=moved/dt;s.spin+=moved/.36;
 if(blocked&&moved<.01){if(s.v>2.5&&s.bumpCool<=0){s.events.push({type:'bump',x:s.x,z:s.z});s.bumpCool=.8}s.v=Math.min(s.v,2.5);s.stuck+=dt}else s.stuck=0;
 // Paint the strip the roller swept this step.
 let nNew=0,nRe=0;
 if(moved>.002){
  const c0=Math.cos(oh),s0=Math.sin(oh),c1=Math.cos(s.heading),s1=Math.sin(s.heading),pL=s.eL,pR=s.eR;
  extents(s,s,s.width/2);
  const q=[ox-c0*pL,oz-s0*pL,ox+c0*pR,oz+s0*pR,s.x+c1*s.eR,s.z+s1*s.eR,s.x-c1*s.eL,s.z-s1*s.eL];
  const res=paintQuad(s,q);nNew=res.nNew;nRe=res.nRe;
  if(s.fx)s.strokes.push({q,pat:s.pat});
  const c=cellAt(s.x,s.z);if(c>=0&&cellRegion[c]>=0)s.region=cellRegion[c];
  // Combo: keep laying fresh paint without a break.
  if(nNew+nRe>0){s.comboGap=0;s.comboT+=dt}
  const mult=1+.2*s.combo,a=CELL*CELL;
  s.newCells+=nNew;s.reCells+=nRe;s.coins+=(nNew*a*ECON.newRate+nRe*a*ECON.reRate)*mult*s.rules.coin;
  s.paint-=dt*ECON.baseUse*(1+s.time/s.rules.ramp)+nNew*a*ECON.newUse+nRe*a*ECON.reUse;
  if(res.touched.size)checkRegions(s,res.touched);
 }else{s.paint-=dt*ECON.idleUse*(1+s.time/s.rules.ramp);extents(s,s,s.width/2)}
 if(s.regen)s.paint=Math.min(s.max,s.paint+s.regen*dt);
 for(const h of s.helpers)stepHelper(s,h,dt);
 if(nNew+nRe===0){s.comboGap+=dt;if(s.comboGap>.7&&s.comboT>0){if(s.combo>=2)s.events.push({type:'comboEnd',lv:s.combo});s.comboT=0;s.combo=0}}
 const lv=Math.min(4,Math.floor(s.comboT/3));
 if(lv>s.combo){s.combo=lv;s.maxCombo=Math.max(s.maxCombo,lv);s.events.push({type:'combo',lv,x:s.x,z:s.z})}
 // Cans: the magnet pulls them in.
 for(const c of s.cans){if(!c.alive)continue;c.t+=dt;
  const d=Math.hypot(c.x-s.x,c.z-s.z);
  if(d<s.magnet+.9)c.pull=true;
  if(c.pull){const k=Math.min(1,dt*14/Math.max(d,.01));c.x+=(s.x-c.x)*k;c.z+=(s.z-c.z)*k}
  if(Math.hypot(c.x-s.x,c.z-s.z)<.9){c.alive=false;s.cansGot++;const v=canValue(s.gear);s.paint=Math.min(s.max,s.paint+v);s.events.push({type:'can',x:s.x,z:s.z,v})}
 }
 // Plaza paint shops refill once a run each.
 for(let d=0;d<s.open;d++){const st=stations[d];if(s.used[d])continue;
  if(Math.hypot(st.x-s.x,st.z-s.z)<st.r+.4){s.used[d]=true;const before=s.paint;s.paint=Math.min(s.max,s.paint+s.max*ECON.station);s.events.push({type:'station',d,x:st.x,z:st.z,v:Math.round(s.paint-before)})}}
 // Sprinkler trucks wash a little paint off — go back and fix it.
 for(const t of s.trucks){
  const a=t.route[t.seg],b=t.route[(t.seg+1)%t.route.length],len=Math.hypot(b.x-a.x,b.z-a.z);
  const hx=(b.x-a.x)/len,hz=(b.z-a.z)/len,rx=s.x-t.x,rz=s.z-t.z,ahead=rx*hx+rz*hz,side=Math.abs(rx*hz-rz*hx);
  t.wait=ahead>0&&ahead<4.5&&side<2.6;
  if(!t.wait){t.t+=ECON.truckSpeed*dt/len;if(t.t>=1){t.t-=1;t.seg=(t.seg+1)%t.route.length}}
  const a2=t.route[t.seg],b2=t.route[(t.seg+1)%t.route.length];t.x=a2.x+(b2.x-a2.x)*t.t;t.z=a2.z+(b2.z-a2.z)*t.t;t.h=Math.atan2(b2.x-a2.x,-(b2.z-a2.z));
  t.phase+=dt;const on=(t.phase%s.rules.sprayEvery)<ECON.sprayFor;
  if(on&&!t.spray)s.events.push({type:'spray',x:t.x,z:t.z,near:Math.hypot(t.x-s.x,t.z-s.z)<22});
  t.spray=on;
  if(on){t.tick-=dt;if(t.tick<=0){t.tick=.12;washAt(s,t.x-Math.sin(t.h)*2.4,t.z+Math.cos(t.h)*2.4,1.05,ECON.washProb)}}
 }
 // Autumn gusts / winter snow: every few seconds a patch of your paint (near you, in sight)
 // gets covered by leaves or snow. Roll back over it.
 if(s.rules.gust&&doneCount(s.world,districtOf(s.z))>=1){s.gustT-=dt;if(s.gustT<=0){s.gustT=s.rules.gustEvery;
  for(let k=0;k<12;k++){const a=rand(s)*6.283,dist=7+rand(s)*12,x=s.x+Math.sin(a)*dist,z=s.z-Math.cos(a)*dist,c=cellAt(x,z);
   if(c<0||!s.world.cells[c])continue;const n=washAt(s,x,z,s.rules.gustRad,.55);if(n){s.events.push({type:'gust',x,z,kind:s.rules.gust});break}}}}
 const k=s.paint/s.max;
 if(!s.low&&k<.25){s.low=true;s.events.push({type:'low'})}else if(s.low&&k>.4)s.low=false;
 if(s.paint<=0){s.paint=0;s.over=true;s.events.push({type:'over'})}
}

export function bank(meta,s){
 const before=rankOf(meta.total),openBefore=openOf(meta.total),earned=Math.round(s.coins),area=Math.round(s.newCells*CELL*CELL);
 meta.coins+=earned;meta.total+=earned;meta.runs++;meta.seasonRuns=(meta.seasonRuns||0)+1;meta.streets=(meta.streets||0)+s.streets;
 const record=area>meta.best;if(record)meta.best=area;
 const after=rankOf(meta.total),unlocked=[];
 for(const p of PATTERNS)if(p.lv&&after>=p.lv&&!meta.owned.includes(p.id)){meta.owned.push(p.id);unlocked.push(p.id)}
 const openAfter=openOf(meta.total);
 return {earned,area,record,before,after,unlocked,opened:openAfter>openBefore?openAfter-1:-1,seasonDone:allDone(s.world)};
}

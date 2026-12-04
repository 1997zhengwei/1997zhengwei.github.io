// 全镇跟我跳 — rules. Pure logic, runs in node for the robot tests.
// You lead; whoever you touch joins the dancing line behind you. A song lasts as
// long as the music battery: recruits, stages and street lamps keep it charged.
import {BOUND,buildings,stages,lamps,loops,onLoop,walkable,districtOf} from './town.mjs';
import {clearLine} from './nav.mjs';

export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const TYPES=[
 {id:'auntie',name:'阿姨',inst:'clap',w:28},
 {id:'uncle',name:'大爷',inst:'erhu',w:18},
 {id:'kid',name:'小孩',inst:'whistle',w:16},
 {id:'chef',name:'厨师',inst:'wood',w:13},
 {id:'courier',name:'快递小哥',inst:'brass',w:12},
 {id:'office',name:'上班族',inst:'bass',w:13}
];
export const SPACING=1.05,STEP=.25,CAP=1400,SPEED=7.2,UNLOCK_B=3,MILESTONES=[10,20,30,50,75,100,150,200];
export const upgrades=[
 {id:'speaker',name:'大音响',icon:'🔊',cost:[50,130,260,450,700],fx:['电量掉得慢 7%','掉得慢 14%','掉得慢 21%','掉得慢 28%','掉得慢 35%']},
 {id:'fan',name:'扇子',icon:'🪭',cost:[50,130,260,450,700],fx:['挥扇范围 +1 米','范围 +2 米 · 冷却更短','范围 +3 米','范围 +4 米 · 冷却更短','范围 +5 米']},
 {id:'shoes',name:'舞鞋',icon:'👟',cost:[60,150,300,500,780],fx:['走得快 5%','快 10%','快 15% · 转弯更灵','快 20%','快 25% · 转弯更灵']}
];
export const MAX_LV=5;
export const outfits=[
 {id:'straw',slot:'hat',name:'草帽',price:0,set:'daily'},
 {id:'flower',slot:'hat',name:'大红花',price:60},
 {id:'afro',slot:'hat',name:'爆炸头',price:140,set:'disco'},
 {id:'floral',slot:'top',name:'碎花衫',price:0,set:'daily'},
 {id:'silk',slot:'top',name:'红绸衫',price:80},
 {id:'sequin',slot:'top',name:'亮片衫',price:160,set:'disco'},
 {id:'redfan',slot:'fan',name:'红绸扇',price:0,set:'daily'},
 {id:'goldfan',slot:'fan',name:'金扇子',price:null,goal:50},
 {id:'neon',slot:'fan',name:'荧光扇',price:120,set:'disco'}
];
export const slots=['hat','top','fan'];
export function wornSet(wear){
 for(const k of ['disco','daily'])if(slots.every(sl=>outfits.find(o=>o.id===wear[sl])?.set===k))return k;
 return null;
}
export const styleOf=wear=>wornSet(wear)==='disco'?'disco':'square';
const rankTitles=['广场新人','领舞学徒','街口舞王','老街明星','码头顶流','全镇领舞','舞林盟主','传说阿姨'];
export const rankNeed=lv=>lv<=1?0:60*lv*(lv-1);
export function rankOf(total){let lv=1;while(total>=rankNeed(lv+1))lv++;return lv}
export const rankTitle=lv=>rankTitles[Math.min(rankTitles.length-1,lv-1)];
export function freshMeta(){return {coins:0,total:0,best:0,runs:0,recruits:0,tally:{},gear:{speaker:0,fan:0,shoes:0},owned:['straw','floral','redfan'],wear:{hat:'straw',top:'floral',fan:'redfan'},seen:{}}}
// Old friends: every 60 people you ever danced with, one more starts the song with you.
export const regularsOf=meta=>Math.min(12,Math.floor((meta.recruits||0)/60));
export function buyUpgrade(meta,id){
 const u=upgrades.find(u=>u.id===id),lv=meta.gear[id],price=u?.cost[lv];
 if(price===undefined||meta.coins<price)return false;meta.coins-=price;meta.gear[id]++;return true;
}
export function buyOutfit(meta,id){
 const o=outfits.find(o=>o.id===id);if(!o||meta.owned.includes(id)||o.price==null||meta.coins<o.price)return false;
 meta.coins-=o.price;meta.owned.push(id);meta.wear[o.slot]=id;return true;
}
export const fanRadius=g=>4.6+g.fan;
export const fanCooldown=g=>4-(g.fan>=2?.6:0)-(g.fan>=4?.6:0);
export const maxEnergy=wear=>100+(wornSet(wear)==='disco'?10:0);

function rand(s){s.seed=(s.seed*16807)%2147483647;return s.seed/2147483647}
function pickType(s,weights){
 let tot=0;for(const t of TYPES)tot+=weights?.[t.id]??t.w;
 let r=rand(s)*tot;for(const t of TYPES){r-=weights?.[t.id]??t.w;if(r<=0)return t.id}
 return TYPES[0].id;
}
function emit(s,type,data={}){s.events.push({type,...data})}

// ---------- state ----------
export function fresh(meta=freshMeta(),seed=1){
 const rank=rankOf(meta.total||0),open=rank>=UNLOCK_B,gear={...freshMeta().gear,...meta.gear};
 const s={rank,open,gear,wear:{...meta.wear},style:styleOf(meta.wear),seed:seed%2147483646+1,
  x:0,z:44,heading:0,v:0,turn:0,started:false,over:false,time:0,
  energy:0,max:maxEnergy(meta.wear),coins:0,recruits:0,lampsLit:0,stagesDone:0,peak:0,cuts:0,lost:0,hits:0,
  fanCool:0,hurt:0,bump:0,nextId:1,milestone:0,events:[],
  tx:new Float32Array(CAP),tz:new Float32Array(CAP),head:0,count:0,
  line:[],free:[],cars:[],lit:lamps.map(()=>false),cool:Object.fromEntries(stages.map(p=>[p.id,0])),
  types:{},firstSeen:{},stageHint:null,lastStep:0};
 s.energy=s.max;
 // A short straight trail behind the start so the opening followers have somewhere to stand.
 for(let k=60;k>=0;k--)pushTrail(s,0,44+k*STEP);
 for(let i=0;i<regularsOf(meta);i++)addMember(s,pickType(s,meta.tally&&Object.keys(meta.tally).length?meta.tally:null),0,44+(i+1)*SPACING,true);
 // Townsfolk.
 for(let i=0;i<target(s,'A');i++)spawn(s,'A',true);
 if(open)for(let i=0;i<target(s,'B');i++)spawn(s,'B',true);
 // Traffic grows gently with rank.
 const pace=1+.02*Math.min(rank-1,8);
 const plan=[['inner',2+Math.min(2,Math.floor(rank/3)),7.6],['outer',2+Math.min(2,Math.floor((rank-1)/3)),8.2]];
 if(open)plan.push(['dock',3,8]);
 let rush=1+Math.min(3,Math.floor((rank-1)/2));
 for(const [loop,n,sp] of plan)for(let i=0;i<n;i++){const r=i===0&&rush-->0;s.cars.push({loop,d:loops[loop].len*i/n+rand(s)*8,speed:sp*pace*(r?1.15:1),slow:sp,x:0,z:0,dx:1,dz:0,hit:0,wait:0,rush:r,color:r?0:1+Math.floor(rand(s)*5)})}
 placeCars(s,0);
 return s;
}
const target=(s,d)=>d==='A'?46:34;
function spawn(s,d,anywhere){
 for(let tries=0;tries<40;tries++){
  const x=(rand(s)*2-1)*(BOUND-3),z=d==='A'?-12+rand(s)*72:-53+rand(s)*35;
  if(!walkable(x,z,s.open,.8)||districtOf(z)!==d)continue;
  if(!anywhere&&Math.hypot(x-s.x,z-s.z)<24)continue;
  s.free.push({id:s.nextId++,type:pickType(s),x,z,h:rand(s)*6.28,mode:'idle',t:rand(s)*2,gx:x,gz:z,d,flee:0,fx:0,fz:0});
  return;
 }
}
function pushTrail(s,x,z){s.tx[s.head]=x;s.tz[s.head]=z;s.head=(s.head+1)%CAP;s.count=Math.min(CAP,s.count+1)}
// Point k steps back along the trail (k=0 newest), interpolated.
export function trailAt(s,back,out){
 const k0=Math.min(s.count-2,Math.floor(back)),t=Math.min(1,back-k0);
 const a=(s.head-1-k0+CAP*2)%CAP,b=(a-1+CAP)%CAP;
 out.x=s.tx[a]+(s.tx[b]-s.tx[a])*t;out.z=s.tz[a]+(s.tz[b]-s.tz[a])*t;out.h=Math.atan2(s.tx[a]-s.tx[b],-(s.tz[a]-s.tz[b]));
 return out;
}
// Member i stands (i+1) spacings behind the leader along the trail.
export function memberPos(s,i,out={}){
 const lx=s.tx[(s.head-1+CAP)%CAP],lz=s.tz[(s.head-1+CAP)%CAP],lead=Math.hypot(s.x-lx,s.z-lz);
 return trailAt(s,Math.max(0,((i+1)*SPACING-lead)/STEP),out);
}
function addMember(s,type,x,z,quiet,again){
 s.line.push({id:s.nextId++,type,ax:x,az:z,at:quiet?1:0});
 s.types[type]=(s.types[type]||0)+1;s.peak=Math.max(s.peak,s.line.length);
 if(quiet)return;
 // Only the first time someone joins in a song pays out; rejoining after a cut is free.
 if(!again){s.recruits++;s.coins+=1;s.energy=Math.min(s.max,s.energy+3.5)}
 if(!s.firstSeen[type]){s.firstSeen[type]=1;if(s.types[type]===1)emit(s,'newinst',{kind:type})}
 emit(s,'join',{kind:type,x,z,n:s.line.length});
 while(s.milestone<MILESTONES.length&&s.line.length>=MILESTONES[s.milestone]){emit(s,'milestone',{n:MILESTONES[s.milestone]});s.milestone++}
}
function recruit(s,p){s.free.splice(s.free.indexOf(p),1);addMember(s,p.type,p.x,p.z,false,p.again)}
export function start(s){s.started=true}

// ---------- townsfolk ----------
function strolls(s,dt){
 for(const p of s.free){
  if(p.flee>0){
   p.flee-=dt;const nx=p.x+p.fx*4.2*dt,nz=p.z+p.fz*4.2*dt;
   if(walkable(nx,nz,s.open,.5)){p.x=nx;p.z=nz}else{p.fx=-p.fx;p.fz=-p.fz}
   p.h=Math.atan2(p.fx,-p.fz);if(p.flee<=0){p.mode='idle';p.t=1}continue;
  }
  if(p.mode==='idle'){p.t-=dt;if(p.t<=0){
   for(let k=0;k<6;k++){const a=rand(s)*6.28,r=3+rand(s)*9,gx=p.x+Math.cos(a)*r,gz=p.z+Math.sin(a)*r;
    if(districtOf(gz)===p.d&&walkable(gx,gz,s.open,.6)&&clearLine(p.x,p.z,gx,gz,s.open)){p.gx=gx;p.gz=gz;p.mode='walk';break}}
   if(p.mode!=='walk')p.t=1;
  }}else{
   const dx=p.gx-p.x,dz=p.gz-p.z,d=Math.hypot(dx,dz),sp=p.type==='kid'?1.8:1.3;
   if(d<.3){p.mode='idle';p.t=1+rand(s)*3}else{p.x+=dx/d*sp*dt;p.z+=dz/d*sp*dt;p.h=Math.atan2(dx,-dz)}
  }
 }
 // Keep the town busy: new people stroll in out of sight.
 for(const d of s.open?['A','B']:['A'])if(s.free.filter(p=>p.d===d).length<target(s,d)&&rand(s)<dt*1.2)spawn(s,d,false);
}

// ---------- leader ----------
function move(s,dt,input){
 const going=s.started&&!s.over,steer=clamp(input.steer||0,-1,1);
 s.turn+=(steer-s.turn)*(1-Math.exp(-dt*(10+s.gear.shoes))) ;
 const top=SPEED*(1+.05*s.gear.shoes)*(s.hurt>0?.55:1);
 s.v+=((going?top:0)-s.v)*(1-Math.exp(-dt*(going?2.6:4)));
 const turnRate=2.5+(s.gear.shoes>=3?.25:0)+(s.gear.shoes>=5?.25:0);
 if(s.v>.3)s.heading=angle(s.heading+s.turn*turnRate*dt);
 const dx=Math.sin(s.heading)*s.v*dt,dz=-Math.cos(s.heading)*s.v*dt;
 let nx=s.x+dx,nz=s.z+dz,blocked=false;
 if(!walkable(nx,nz,s.open)){
  blocked=true;
  if(walkable(s.x+dx,s.z,s.open)){nz=s.z}else if(walkable(s.x,s.z+dz,s.open)){nx=s.x}else{nx=s.x;nz=s.z}
 }
 if(blocked&&s.bump<=0&&s.v>4){s.bump=.5;s.v*=.65;emit(s,'bump')}
 s.bump=Math.max(0,s.bump-dt);s.hurt=Math.max(0,s.hurt-dt);
 s.x=nx;s.z=nz;
 const lx=s.tx[(s.head-1+CAP)%CAP],lz=s.tz[(s.head-1+CAP)%CAP];
 // Drop breadcrumbs every STEP metres; the line walks exactly where the leader walked.
 const gap=Math.hypot(s.x-lx,s.z-lz);
 if(gap>=STEP){const k=STEP/gap;pushTrail(s,lx+(s.x-lx)*k,lz+(s.z-lz)*k)}
}

// ---------- traffic ----------
const tmp={};
function placeCars(s,dt){
 for(const c of s.cars){
  const ahead=(s.x-c.x)*c.dx+(s.z-c.z)*c.dz,side=Math.abs((s.x-c.x)*-c.dz+(s.z-c.z)*c.dx);
  // Ordinary cars stop and wait for the dancers to pass; red rush cars do not.
  let want=c.hit>0?0:ahead>0&&ahead<6.5&&side<1.9?c.speed*.25:c.speed;
  if(!c.rush&&want>0){
   for(let i=0;i<s.line.length;i+=2){memberPos(s,i,tmp);const a=(tmp.x-c.x)*c.dx+(tmp.z-c.z)*c.dz,b=Math.abs((tmp.x-c.x)*-c.dz+(tmp.z-c.z)*c.dx);if(a>0&&a<5.5&&b<1.9){want=0;if(c.wait<=0)emit(s,'wait',{x:c.x,z:c.z});c.wait=.6;break}}
  }
  c.wait=Math.max(0,(c.wait||0)-dt);
  c.slow+=(want-c.slow)*(1-Math.exp(-dt*(want<c.slow?6:1.5)));c.hit=Math.max(0,c.hit-dt);
  c.d+=c.slow*dt;const p=onLoop(loops[c.loop],c.d);c.x=p.x;c.z=p.z;c.dx=p.dx;c.dz=p.dz;
 }
}
function traffic(s){
 for(const c of s.cars){
  // Leader.
  let rx=s.x-c.x,rz=s.z-c.z,al=rx*c.dx+rz*c.dz,ac=rx*-c.dz+rz*c.dx;
  if(Math.abs(al)<2.6&&Math.abs(ac)<1.55){
   const k=Math.sign(ac)||1,push=1.55-Math.abs(ac),px=s.x-c.dz*k*push,pz=s.z+c.dx*k*push;if(walkable(px,pz,s.open)){s.x=px;s.z=pz}
   if(s.hurt<=0&&c.hit<=0){s.hurt=1;s.hits++;s.energy-=8;s.v*=.2;c.hit=.9;emit(s,'honk',{x:c.x,z:c.z})}
  }
  // Only moving rush cars can cut the line.
  if(!c.rush||c.slow<.5)continue;
  for(let i=0;i<s.line.length;i++){
   memberPos(s,i,tmp);rx=tmp.x-c.x;rz=tmp.z-c.z;
   if(Math.abs(rx)>4||Math.abs(rz)>4)continue;
   al=rx*c.dx+rz*c.dz;ac=rx*-c.dz+rz*c.dx;
   if(Math.abs(al)<2.4&&Math.abs(ac)<1.3){cut(s,i,c);break}
  }
 }
}
function cut(s,i,c){
 const gone=s.line.splice(i);if(!gone.length)return;
 s.cuts++;s.lost+=gone.length;
 gone.forEach((m,k)=>{memberPos(s,i+k,tmp);s.types[m.type]--;
  // Scattered dancers flee sideways from the car, then go back to strolling.
  const side=((tmp.x-c.x)*-c.dz+(tmp.z-c.z)*c.dx)>=0?1:-1,fx=-c.dz*side+c.dx*.3,fz=c.dx*side+c.dz*.3,l=Math.hypot(fx,fz);
  s.free.push({id:m.id,type:m.type,x:tmp.x,z:tmp.z,h:0,mode:'idle',t:1,gx:tmp.x,gz:tmp.z,d:districtOf(tmp.z),flee:1.6,fx:fx/l,fz:fz/l,fresh:1,again:1})});
 // Recount the per-type tallies (some types may vanish from the band).
 s.types={};for(const m of s.line)s.types[m.type]=(s.types[m.type]||0)+1;
 emit(s,'cut',{n:gone.length,x:c.x,z:c.z});
}

// ---------- recruiting, stages, lamps ----------
function touches(s){
 const pos=[{x:s.x,z:s.z}];for(let i=0;i<s.line.length;i++)pos.push(memberPos(s,i,{}));
 for(let j=s.free.length-1;j>=0;j--){
  const p=s.free[j];if(p.flee>0)continue;
  const r=p.fresh?1.1:1.5;
  for(let i=0;i<pos.length;i++){const q=pos[i],dx=p.x-q.x,dz=p.z-q.z;if(dx*dx+dz*dz<(i?r*r:3.2)){recruit(s,p);break}}
 }
}
function fan(s){
 const R=fanRadius(s.gear),got=s.free.filter(p=>Math.hypot(p.x-s.x,p.z-s.z)<R);
 for(const p of got)recruit(s,p);
 s.fanCool=got.length?fanCooldown(s.gear):1;
 emit(s,'fan',{n:got.length,r:R});
}
function plazas(s,dt){
 for(const st of stages){
  if(s.cool[st.id]>0)s.cool[st.id]-=dt;
  if(st.d==='B'&&!s.open)continue;
  const inside=Math.hypot(s.x-st.x,s.z-st.z)<st.r;
  if(!inside){if(s.stageHint===st.id)s.stageHint=null;continue}
  if(s.cool[st.id]>0)continue;
  if(s.line.length<4){if(s.stageHint!==st.id){s.stageHint=st.id;emit(s,'needmore',{id:st.id})}continue}
  const gain=Math.min(35,14+.3*s.line.length),coins=4+Math.round(s.line.length/4);
  s.energy=Math.min(s.max,s.energy+gain);s.coins+=coins;s.stagesDone++;s.cool[st.id]=30;
  emit(s,'stage',{id:st.id,gain:Math.round(gain),coins,x:st.x,z:st.z});
 }
 lamps.forEach((l,i)=>{if(s.lit[i]||(l.d==='B'&&!s.open))return;if(Math.hypot(s.x-l.x,s.z-l.z)<2.8){s.lit[i]=true;s.lampsLit++;s.coins+=1;s.energy=Math.min(s.max,s.energy+1);emit(s,'lamp',{i})}});
}
export const drain=s=>3*(1-.07*s.gear.speaker)*(1+s.time/90);
export function readyStage(s){
 let best=null,bd=Infinity;
 for(const st of stages){if(st.d==='B'&&!s.open||s.cool[st.id]>0)continue;const d=Math.hypot(s.x-st.x,s.z-st.z);if(d<bd){bd=d;best=st}}
 return best;
}

export function advance(s,dt,input={steer:0,fan:false}){
 if(!Number.isFinite(dt)||dt<=0)return;
 const seconds=Math.min(dt,.1),n=Math.ceil(seconds/(1/60)),h=seconds/n;
 for(let k=0;k<n;k++){
  strolls(s,h);placeCars(s,h);
  if(!s.started)continue;
  if(!s.over){s.time+=h;s.energy-=drain(s)*h;s.fanCool=Math.max(0,s.fanCool-h)}
  move(s,h,input);
  for(const m of s.line)if(m.at<1)m.at=Math.min(1,m.at+h/.45);
  if(s.over)continue;
  traffic(s);
  if((s.lastStep=(s.lastStep+1)%2)===0)touches(s);
  if(input.fan&&s.fanCool<=0)fan(s);
  plazas(s,h);
  if(s.energy<=0){s.energy=0;s.over=true;emit(s,'over')}
 }
}
export const songEarnings=s=>s.coins+Math.round(s.peak*.6);
// Fold a finished song into the save.
export function bank(meta,s){
 const before=rankOf(meta.total||0),earned=songEarnings(s);
 meta.coins+=earned;meta.total=(meta.total||0)+earned;meta.runs++;meta.recruits=(meta.recruits||0)+s.recruits;
 for(const m of s.line)meta.tally[m.type]=(meta.tally[m.type]||0)+1;
 const record=s.peak>meta.best;if(record)meta.best=s.peak;
 const after=rankOf(meta.total);let bonus=0;for(let lv=before+1;lv<=after;lv++)bonus+=30*lv;meta.coins+=bonus;
 const unlocked=[];
 for(const o of outfits)if(o.goal&&s.peak>=o.goal&&!meta.owned.includes(o.id)){meta.owned.push(o.id);unlocked.push(o.id)}
 return {earned,record,before,after,bonus,unlocked,openedB:before<UNLOCK_B&&after>=UNLOCK_B};
}

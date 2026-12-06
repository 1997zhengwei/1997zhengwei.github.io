// 警犬出动 — rules. Pure logic (no DOM); the robots run it in node.
// You are the police dog. A thief snatches something and runs; chase him through town and pounce.
// He jukes, drops banana peels, hides in the crowd; a sausage stall still smells very good.
import {openOf,areaOf,AREAS,foods,rounds,catSpots,walkable,roomy,X0,X1,Z0,Z1} from './world.mjs';
import {walkers} from './course.mjs';
import {findPath,clearLine} from './nav.mjs';

export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
// speed m/s, reach = how far a pounce flies, nose = sniff radius bonus
export const DOGS=[
 {id:'corgi',name:'柯基警犬',breed:'corgi',speed:7.3,reach:3.2,nose:0,price:0},
 {id:'lab',name:'拉布拉多',breed:'lab',speed:7.8,reach:3.6,nose:4,price:350},
 {id:'shepherd',name:'德牧',breed:'shepherd',speed:8.4,reach:4,nose:6,price:800},
 {id:'malinois',name:'马犬',breed:'malinois',speed:9.1,reach:4.5,nose:8,price:1250}
];
export const THIEVES={
 basic:{name:'小毛贼',speed:6.3,juke:1.2,loot:12},
 skate:{name:'滑板贼',speed:7.3,juke:.6,loot:15,turn:.5},
 peel:{name:'香蕉皮贼',speed:6.4,juke:1,loot:15,peel:1},
 disguise:{name:'伪装贼',speed:6.3,juke:1.2,loot:18,disguise:1},
 scooter:{name:'电驴贼',speed:8.2,juke:.5,loot:17,turn:.45},
 goose:{name:'大鹅老大',speed:7.2,juke:1.8,loot:45,boss:1}
};
export const upgrades=[
 {id:'paws',name:'爪子',cost:[50,120,220,380,600],fx:['跑得快 4%','快 8%','快 12%','快 16%','快 20%']},
 {id:'pounce',name:'飞扑',cost:[50,120,220,380,600],fx:['扑得远 0.3 米 · 冷却短','远 0.6 米','远 0.9 米 · 冷却更短','远 1.2 米','远 1.5 米 · 冷却最短']},
 {id:'nose',name:'鼻子',cost:[50,120,220,380,600],fx:['嗅一下冷却短 · 闻得远','更短','更短 · 更远','更短','最短 · 最远']},
 {id:'grit',name:'耐力',cost:[50,120,220,380,600],fx:['体力 +10 · 掉得慢','体力 +20','体力 +30 · 更慢','体力 +40','体力 +50 · 最慢']}
];
export const MAX_LV=5;
export const outfits=[
 {id:'police',slot:'hat',name:'警帽',price:0,set:'patrol'},
 {id:'swat',slot:'hat',name:'特警头盔',price:120,set:'swat'},
 {id:'santa',slot:'hat',name:'圣诞帽',price:90,set:'xmas'},
 {id:'vest',slot:'coat',name:'警犬背心',price:0,set:'patrol'},
 {id:'swatvest',slot:'coat',name:'特警背心',price:160,set:'swat'},
 {id:'knit',slot:'coat',name:'驯鹿毛衣',price:110,set:'xmas'},
 {id:'badge',slot:'collar',name:'警徽项圈',price:0,set:'patrol'},
 {id:'goldbadge',slot:'collar',name:'金警徽',price:140,set:'swat'},
 {id:'bell',slot:'collar',name:'铃铛项圈',price:70,set:'xmas'},
 {id:'shades',slot:'face',name:'不戴',price:0},
 {id:'sunglasses',slot:'face',name:'墨镜',price:100},
 {id:'medal',slot:'face',name:'英雄奖章',price:null,goal:'streak',need:8}
];
export const slots=['hat','coat','collar','face'];
export const SETS={patrol:'巡警',swat:'特警',xmas:'圣诞'};
export function wornSet(wear){for(const k of ['swat','xmas','patrol'])if(['hat','coat','collar'].every(sl=>outfits.find(o=>o.id===wear[sl])?.set===k))return k;return null}
const rankTitles=['见习警犬','巡逻警犬','街区警犬','神探警犬','海边警长','夜市警长','警犬队长','传奇警犬'];
export const rankNeed=lv=>lv<=1?0:90*lv*(lv-1);
export function rankOf(total){let lv=1;while(total>=rankNeed(lv+1))lv++;return lv}
export const rankTitle=lv=>rankTitles[Math.min(rankTitles.length-1,lv-1)];
export function freshMeta(){return {coins:0,total:0,best:0,bestStreak:0,catches:0,runs:0,dogs:['corgi'],dog:'corgi',gear:{paws:0,pounce:0,nose:0,grit:0},owned:['police','vest','badge','shades'],wear:{hat:'police',coat:'vest',collar:'badge',face:'shades'},seen:{}}}
export function buyUpgrade(meta,id){const u=upgrades.find(u=>u.id===id),lv=meta.gear[id],price=u?.cost[lv];if(price===undefined||meta.coins<price)return false;meta.coins-=price;meta.gear[id]++;return true}
export function buyOutfit(meta,id){const o=outfits.find(o=>o.id===id);if(!o||meta.owned.includes(id)||o.price==null||meta.coins<o.price)return false;meta.coins-=o.price;meta.owned.push(id);meta.wear[o.slot]=id;return true}
export function buyDog(meta,id){const d=DOGS.find(d=>d.id===id);if(!d||meta.dogs.includes(id)||meta.coins<d.price)return false;meta.coins-=d.price;meta.dogs.push(id);meta.dog=id;return true}
export const speedOf=(d,g)=>d.speed*(1+.04*g.paws);
export const reachOf=(d,g,wear)=>d.reach+.3*g.pounce+(wornSet(wear)==='swat'?.3:0);
export const pounceCD=g=>1-.1*g.pounce;
export const sniffRadius = s => 12 + s.dog.nose + 2 * s.gear.nose;
export function inSniffRange(s) {
 const t = s.thief;
 return !!t && Math.hypot(t.x - s.x, t.z - s.z) < sniffRadius(s);
}

function facingTarget(dx, dz, heading, distance) {
 return distance === 0 || (dx * Math.sin(heading) - dz * Math.cos(heading)) > 0.55 * distance;
}
export function pounceReady(s) {
 const t = s.thief;
 if (!thiefVisible(s) || s.lunge || s.recover > 0 || s.trip > 0 || s.pounceCool > 0) return false;
 const dx = t.x - s.x, dz = t.z - s.z, distance = Math.hypot(dx, dz);
 return distance < s.reach && facingTarget(dx, dz, s.h, distance);
}
export const sniffCD=g=>7-.8*g.nose;
export const maxStamina=(g,wear)=>100+10*g.grit+(wornSet(wear)==='xmas'?12:0);

function rand(s){s.seed=(s.seed*16807)%2147483647;return s.seed/2147483647}
function emit(s,type,data={}){s.events.push({type,...data})}
const free=(s,x,z,m=.35)=>walkable(x,z,s.open,m);
// Collision sizes match the drawn models: the police dog is drawn big, so it keeps further off walls.
export const DR=.55,TR=.45;
const solidHit=(s,x,z,r)=>s.solids.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+r)**2);

// ---------- state ----------
export const START={x:-26.5,z:14};
export function fresh(meta=freshMeta(),seed=1){
 const rank=rankOf(meta.total||0),open=openOf(rank),gear={...freshMeta().gear,...meta.gear},dog=DOGS.find(d=>d.id===meta.dog)||DOGS[0];
 const s={rank,open,gear,dog,wear:{...meta.wear},set:wornSet(meta.wear),seed:seed%2147483646+1,
  x:START.x,z:START.z,vx:0,vz:0,h:0,lunge:null,pounceCool:0,recover:0,slip:0,trip:0,
  started:false,over:false,time:0,stamina:0,max:maxStamina(gear,meta.wear),
  coins:0,catches:0,streak:0,bestStreak:0,escapes:0,innocents:0,flying:0,
  thief:null,caseN:0,between:1.2,area:'A',seenArea:{A:1},sniffCool:0,sniffT:0,pull:null,pullCool:0,peels:[],
  peds:walkers.filter(w=>open[w.area]).map(w=>({...w,x:0,z:0,h:0,fall:0,spooked:0})),
  cats:catSpots.filter(c=>open[c.area]&&!c.gull).map((c,i)=>({x:c.x,z:c.z,hx:c.x,hz:c.z,h:0,mode:'idle',t:1+i*.3,gx:c.x,gz:c.z,hide:0,flee:0,fx:0,fz:0})),
  solids:rounds.filter(o=>open[o.area]),
  speed:speedOf(dog,gear),reach:reachOf(dog,gear,meta.wear),events:[],slowmo:0,firstRun:(meta.runs||0)===0};
 s.stamina=s.max;
 for(const p of s.peds)pedPlace(p);
 return s;
}
export function start(s){s.started=true}

// ---------- people & cats (scenery that matters) ----------
function pedPlace(p){const l=p.line,L=Math.hypot(l[2]-l[0],l[3]-l[1]),nx=-(l[3]-l[1])/L,nz=(l[2]-l[0])/L;
 p.x=l[0]+(l[2]-l[0])*p.t+nx*1.7*p.dir;p.z=l[1]+(l[3]-l[1])*p.t+nz*1.7*p.dir;p.h=Math.atan2((l[2]-l[0])*p.dir,-(l[3]-l[1])*p.dir)}
function peds(s,dt){for(const p of s.peds){if(p.fall>0){p.fall-=dt;continue}p.spooked=Math.max(0,p.spooked-dt);const l=p.line,L=Math.hypot(l[2]-l[0],l[3]-l[1]);p.t+=p.dir*1.1*dt/L;if(p.t>1){p.t=1;p.dir=-1}if(p.t<0){p.t=0;p.dir=1}pedPlace(p)}}
function cats(s,dt){
 for(const c of s.cats){
  if(c.hide>0){c.hide-=dt;if(c.hide<=0){c.x=c.hx;c.z=c.hz;c.mode='idle';c.t=1}continue}
  const dd=Math.hypot(s.x-c.x,s.z-c.z);
  if(dd<3.5&&c.flee<=0&&s.started){const q=dd||1;c.fx=(c.x-s.x)/q;c.fz=(c.z-s.z)/q;c.flee=1.4;emit(s,'hiss',{x:c.x,z:c.z})}
  if(c.flee>0){c.flee-=dt;const nx=c.x+c.fx*5*dt,nz=c.z+c.fz*5*dt;if(free(s,nx,nz,.3)){c.x=nx;c.z=nz}else{const t=c.fx;c.fx=-c.fz;c.fz=t}c.h=Math.atan2(c.fx,-c.fz);if(c.flee<=0)c.hide=5+rand(s)*4;continue}
  if(c.mode==='idle'){c.t-=dt;if(c.t<=0){const a=rand(s)*6.28,r=1+rand(s)*3,gx=c.hx+Math.cos(a)*r,gz=c.hz+Math.sin(a)*r;if(roomy(gx,gz,s.open,.4)){c.gx=gx;c.gz=gz;c.mode='walk'}else c.t=1}}
  else{const dx=c.gx-c.x,dz=c.gz-c.z,q=Math.hypot(dx,dz);if(q<.2){c.mode='idle';c.t=1.5+rand(s)*3}else{c.x+=dx/q*1.1*dt;c.z+=dz/q*1.1*dt;c.h=Math.atan2(dx,-dz)}}
 }
}

// ---------- cases: a thief appears, snatches, runs ----------
function thiefKind(s){
 const n=s.caseN,lv=s.rank,pool=['basic'];
 if(lv>=2||n>=3)pool.push('skate','peel');
 if(lv>=4||n>=6)pool.push('disguise');
 if(s.open.D)pool.push('scooter');
 if((lv>=3||n>=8)&&n%5===4)return 'goose';
 return pool[Math.floor(rand(s)*pool.length)];
}
function spawnThief(s){
 for(let k=0;k<80;k++){
  const a=rand(s)*Math.PI*2,r=14+rand(s)*10,x=s.x+Math.sin(a)*r,z=s.z-Math.cos(a)*r;
  if(x<X0+3||x>X1-3||z<Z0+3||z>Z1-3||!roomy(x,z,s.open,1))continue;
  const kind=thiefKind(s),K=THIEVES[kind];s.caseN++;
  s.thief={kind,x,z,vx:0,vz:0,h:a,state:'flee',t:0,path:null,repath:0,goal:null,away:0,juke:0,jx:0,jz:0,panic:0,peelT:3,
   speed:K.speed*(1+Math.min(.12,.012*s.caseN)),disguised:false,hidden:0,stuck:0,caught:0,loot:K.loot};
  // the victim nearby shouts
  emit(s,'alarm',{x,z,kind,n:s.caseN});return;
 }
 s.between=.3;
}
function pickGoal(s,t){
 // Somewhere 10–24 m away, as far from the dog as possible, reachable.
 let best=null,bs=-Infinity;
 for(let k=0;k<14;k++){const a=rand(s)*Math.PI*2,r=10+rand(s)*14,x=t.x+Math.sin(a)*r,z=t.z-Math.cos(a)*r;
  if(x<X0+2||x>X1-2||z<Z0+2||z>Z1-2||!roomy(x,z,s.open,.9))continue;
  const fromDog=Math.hypot(x-s.x,z-s.z),away=((x-t.x)*(t.x-s.x)+(z-t.z)*(t.z-s.z))/(r*(Math.hypot(t.x-s.x,t.z-s.z)||1));
  // never run back past the dog
  const tdx=s.x-t.x,tdz=s.z-t.z,tdl=Math.hypot(tdx,tdz)||1,toward=((x-t.x)*tdx+(z-t.z)*tdz)/(r*tdl);
  const sc=fromDog+away*6+rand(s)*3-(toward>.35?60:0)-(fromDog<tdl?20:0);if(sc>bs){bs=sc;best={x,z}}}
 return best;
}
function thiefStep(s,dt){
 const t=s.thief;if(!t)return;
 const K=THIEVES[t.kind];t.t+=dt;
 if(t.state==='caught'){t.caught+=dt;if(t.caught>1.6){s.thief=null;s.between=1}return}
 if(t.state==='gone'){s.thief=null;s.between=1.2;return}
 const dx=t.x-s.x,dz=t.z-s.z,dist=Math.hypot(dx,dz);
 // Disguise: far enough away, he slips into the crowd and strolls.
 if(K.disguise){
  if (s.sniffT <= 0) t.scented = false;
  const detected = s.sniffT > 0 && inSniffRange(s);
  if (detected) t.scented = true;
  if (t.disguised && (dist < 3.2 || detected)) {
   t.disguised = false;
   t.panic = 1;
   emit(s,'unmask',{x:t.x,z:t.z});
  } else if (!t.disguised && !t.scented && dist > 13 && t.t > 3) {
   t.disguised = true;
   t.path = null;
   emit(s,'disguise',{x:t.x,z:t.z});
  }
 }
 // Escape: too far for too long (a hiding thief has longer).
 t.away=dist>20?t.away+dt:Math.max(0,t.away-dt*2);
 if(t.disguised)t.hidden+=dt;else t.hidden=0;
 if(t.away>2.5||t.hidden>12){t.state='gone';s.escapes++;s.streak=0;s.stamina-=15;emit(s,'escape',{x:t.x,z:t.z,kind:t.kind});return}
 // Steering: follow a path to a far-away goal; juke sideways when the dog is close.
 // keep running for the same spot unless it is reached, blocked, or the dog gets in the way
 if(t.goal&&!t.disguised){const gx=t.goal.x-t.x,gz=t.goal.z-t.z,gl=Math.hypot(gx,gz)||1;if(gl<2||((gx*(s.x-t.x)+gz*(s.z-t.z))/gl>0&&dist<6))t.repath=0}
 t.repath-=dt;if(t.repath<=0||!t.path||t.path.length<2){t.repath=t.disguised?2.5:2.4;const g=t.disguised?pickGoal(s,t):pickGoal(s,t);if(g){t.goal=g;t.path=findPath(t.x,t.z,g.x,g.z,s.open)}}
 let wx=t.x-dx,wz=t.z-dz;
 if(t.path){while(t.path.length>2&&Math.hypot(t.path[1].x-t.x,t.path[1].z-t.z)<1.2)t.path.shift();const w=t.path[1]||t.path[0];wx=w.x;wz=w.z}
 let ux=wx-t.x,uz=wz-t.z,ul=Math.hypot(ux,uz)||1;ux/=ul;uz/=ul;
 if(!t.disguised&&dist<4.6&&t.juke<=0&&rand(s)<dt*1.6*K.juke){
  // cut hard left or right, whichever way is open
  const sx=-dz/(dist||1),sz=dx/(dist||1);let sg=rand(s)<.5?1:-1;if(!free(s,t.x+sx*sg*2,t.z+sz*sg*2,.5))sg=-sg;
  t.juke=.45;t.jx=sx*sg;t.jz=sz*sg;emit(s,'juke',{x:t.x,z:t.z})}
 if(t.juke>0){t.juke-=dt;ux=t.jx*.85+ux*.15;uz=t.jz*.85+uz*.15;const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l}
 if(dist<5&&!t.disguised)t.panic=.6;t.panic=Math.max(0,t.panic-dt);
 let sp=t.disguised?1.3:t.speed*(t.panic>0?1.12:1);
 if(K.turn){const turn=Math.abs(angle(Math.atan2(ux,-uz)-Math.atan2(t.vx,-t.vz)));if(Math.hypot(t.vx,t.vz)>2&&turn>.5)sp*=K.turn}
 const k=1-Math.exp(-dt*(K.turn?3:7));t.vx+=(ux*sp-t.vx)*k;t.vz+=(uz*sp-t.vz)*k;
 let nx=t.x+t.vx*dt,nz=t.z+t.vz*dt;
 if(!free(s,nx,nz,TR)||solidHit(s,nx,nz,TR)){if(free(s,nx,t.z,TR)&&!solidHit(s,nx,t.z,TR))nz=t.z;else if(free(s,t.x,nz,TR)&&!solidHit(s,t.x,nz,TR))nx=t.x;else{nx=t.x;nz=t.z;t.path=null;t.repath=0}}
 const moved=Math.hypot(nx-t.x,nz-t.z);t.stuck=moved<sp*dt*.2?t.stuck+dt:0;
 // wedged on a corner: dart off along the most open direction, then plan again
 if(t.stuck>.35){let bx=0,bz=0,bd=-1;for(let k=0;k<16;k++){const a=k/16*Math.PI*2,ex=Math.sin(a),ez=-Math.cos(a);let c=0;for(let r=.5;r<=4;r+=.5){const px=t.x+ex*r,pz=t.z+ez*r;if(free(s,px,pz,.4)&&!solidHit(s,px,pz,.4))c=r;else break}
   const awayDog=(ex*(t.x-s.x)+ez*(t.z-s.z))/(dist||1);const sc=c+awayDog*.8;if(sc>bd){bd=sc;bx=ex;bz=ez}}
  t.juke=.5;t.jx=bx;t.jz=bz;t.path=null;t.repath=.5;t.goal=null;t.stuck=0}
 t.x=nx;t.z=nz;if(Math.hypot(t.vx,t.vz)>.3)t.h=Math.atan2(t.vx,-t.vz);
 // banana peels behind him
 if(K.peel&&!t.disguised&&dist<14){t.peelT-=dt;if(t.peelT<=0){t.peelT=2.6+rand(s)*1.5;s.peels.push({x:t.x-Math.sin(t.h)*.8,z:t.z+Math.cos(t.h)*.8,t:14});emit(s,'peel',{x:t.x,z:t.z})}}
 // the goose honks and scatters people
 if(K.boss&&rand(s)<dt*.5)emit(s,'honk',{x:t.x,z:t.z});
}

// ---------- the dog (you) ----------
function dogStep(s,dt,input){
 if(s.recover>0)s.recover-=dt;if(s.trip>0)s.trip-=dt;if(s.slip>0)s.slip-=dt;
 if(s.lunge){const L=s.lunge;L.t+=dt;
  const sp=15*(1-L.t/L.dur*.4);let nx=s.x+L.dx*sp*dt,nz=s.z+L.dz*sp*dt;
  if(!free(s,nx,nz,DR)||solidHit(s,nx,nz,DR)){nx=s.x;nz=s.z;L.t=L.dur}
  s.x=nx;s.z=nz;s.vx=L.dx*sp;s.vz=L.dz*sp;
  const t=s.thief;
  if(t&&t.state==='flee'&&Math.hypot(t.x-s.x,t.z-s.z)<1.25){catchThief(s,t,L);s.lunge=null;return}
  for(const p of s.peds)if(p.fall<=0&&Math.hypot(p.x-s.x,p.z-s.z)<1){p.fall=2.5;s.innocents++;s.streak=0;s.stamina-=10;s.lunge=null;s.trip=.9;s.vx*=.2;s.vz*=.2;emit(s,'oops',{x:p.x,z:p.z,look:p.look});return}
  if(L.t>=L.dur){s.lunge=null;s.recover=.32;emit(s,'whiff',{x:s.x,z:s.z})}
  return;
 }
 // Joystick: input.move is a world direction (length 0..1). Snappy start and stop.
 let mx=input.move?.x||0,mz=input.move?.z||0;const mag=Math.min(1,Math.hypot(mx,mz));
 if(mag>.1){mx/=mag;mz/=mag}else{mx=mz=0}
 // A sausage stall or a cat tugs your nose sideways.
 if(s.pull){s.pull.t-=dt;if(s.pull.t<=0)s.pull=null}
 if(!s.pull&&s.pullCool<=0&&mag>.1){
  for(const f of foods)if(s.open[f.area]&&Math.hypot(f.x-s.x,f.z-s.z)<4.5){s.pull={x:f.x,z:f.z,t:1.1,kind:'food'};s.pullCool=6;emit(s,'sniffy',{kind:'food',x:s.x,z:s.z});break}
  if(!s.pull)for(const c of s.cats)if(c.hide<=0&&Math.hypot(c.x-s.x,c.z-s.z)<4){s.pull={x:c.x,z:c.z,t:.9,kind:'cat'};s.pullCool=6;emit(s,'sniffy',{kind:'cat',x:s.x,z:s.z});break}
 }
 s.pullCool=Math.max(0,s.pullCool-dt);
 if(s.pull&&mag>.1){let px=s.pull.x-s.x,pz=s.pull.z-s.z;const pl=Math.hypot(px,pz)||1;mx=mx*.62+px/pl*.38;mz=mz*.62+pz/pl*.38;const l=Math.hypot(mx,mz)||1;mx/=l;mz/=l}
 const top=s.speed*(s.recover>0?.45:1)*(s.trip>0?.2:1)*Math.min(1,.3+mag*.85);
 const grip=s.slip>0?1.2:13;const k=1-Math.exp(-dt*grip);
 s.vx+=(mx*top*(mag>.1?1:0)-s.vx)*k;s.vz+=(mz*top*(mag>.1?1:0)-s.vz)*k;
 let nx=s.x+s.vx*dt,nz=s.z+s.vz*dt;
 // slide along walls: drop the blocked part of the velocity so you don't keep shoving into them
 // the body plus the nose a little ahead of it must stay out of walls
 const hx=Math.sin(s.h)*.4,hz=-Math.cos(s.h)*.4,ok=(x,z)=>free(s,x,z,DR)&&free(s,x+hx,z+hz,DR*.7);
 if(!ok(nx,nz)){if(ok(nx,s.z)){nz=s.z;s.vz=0}else if(ok(s.x,nz)){nx=s.x;s.vx=0}else{nx=s.x;nz=s.z;s.vx=s.vz=0}}
 for(const o of s.solids){const ox=nx-o.x,oz=nz-o.z,R=o.r+DR,q=ox*ox+oz*oz;if(q<R*R){const l=Math.sqrt(q)||1e-3,ux=ox/l,uz=oz/l,px=o.x+ux*R,pz=o.z+uz*R;if(free(s,px,pz,DR)){nx=px;nz=pz}else{nx=s.x;nz=s.z}const vin=s.vx*ux+s.vz*uz;if(vin<0){s.vx-=ux*vin;s.vz-=uz*vin}}}
 s.x=nx;s.z=nz;
 if(mag>.1)s.h=angle(s.h+clamp(angle(Math.atan2(mx,-mz)-s.h),-16*dt,16*dt));
 // peels
 for(const p of s.peels)if(p.t>0&&s.slip<=0&&Math.hypot(p.x-s.x,p.z-s.z)<.7){p.t=0;s.slip=1;s.stamina-=4;emit(s,'slip',{x:s.x,z:s.z})}
 // brushing past people slows you a little and spooks them
 for(const p of s.peds)if(p.fall<=0&&p.spooked<=0&&Math.hypot(p.x-s.x,p.z-s.z)<.8){p.spooked=1.5;s.vx*=.6;s.vz*=.6;emit(s,'bump',{x:p.x,z:p.z})}
 // Pounce!
 if(input.act&&s.pounceCool<=0&&s.recover<=0&&s.trip<=0){
  let dx=Math.sin(s.h),dz=-Math.cos(s.h);
  // a little help: lean the pounce toward the thief if he is roughly ahead
  const t=s.thief;if(t&&t.state==='flee'){const tx=t.x-s.x,tz=t.z-s.z,tl=Math.hypot(tx,tz);if(tl>0&&tl<s.reach+2&&facingTarget(tx,tz,s.h,tl)){dx=dx*.4+tx/tl*.6;dz=dz*.4+tz/tl*.6;const l=Math.hypot(dx,dz);dx/=l;dz/=l}}
  s.lunge={dx,dz,t:0,dur:s.reach/15/.8,from:t?Math.hypot(t.x-s.x,t.z-s.z):0};s.pounceCool=pounceCD(s.gear);s.h=Math.atan2(dx,-dz);emit(s,'pounce',{x:s.x,z:s.z})
 }
}
function catchThief(s,t,L){
 t.state='caught';t.caught=0;t.vx=t.vz=0;t.h=Math.atan2(L.dx,-L.dz);
 // he goes down just in front of you, so both of you are in the picture
 for(const k of [2.1,1.7,1.3,.9]){const x=s.x+L.dx*k,z=s.z+L.dz*k;if(free(s,x,z,TR)&&!solidHit(s,x,z,TR)){t.x=x;t.z=z;break}}
 const flying=L.from>3.2;if(flying)s.flying++;
 s.catches++;s.streak++;s.bestStreak=Math.max(s.bestStreak,s.streak);
 const mult=1+.25*Math.min(4,s.streak-1),coins=Math.round(t.loot*mult*(flying?1.5:1));s.coins+=coins;
 s.stamina=Math.min(s.max,s.stamina+(THIEVES[t.kind].boss?25:12));s.slowmo=.75;
 s.vx=s.vz=0;s.recover=.25;
 emit(s,'catch',{x:t.x,z:t.z,kind:t.kind,coins,streak:s.streak,flying,boss:!!THIEVES[t.kind].boss});
}

export const baseDrain=s=>1.5*(1+s.time/60);
export function advance(s,dt,input={}){
 if(!Number.isFinite(dt)||dt<=0)return;
 const seconds=Math.min(dt,.1),n=Math.ceil(seconds/(1/60)-1e-6),h=seconds/n;
 let act=!!input.act,sniff=!!input.sniff;
 for(let k=0;k<n;k++){
  peds(s,h);cats(s,h);
  if(!s.started)continue;
  if(s.over){s.vx*=.9;s.vz*=.9;continue}
  s.time+=h;s.pounceCool=Math.max(0,s.pounceCool-h);s.sniffCool=Math.max(0,s.sniffCool-h);s.sniffT=Math.max(0,s.sniffT-h);s.slowmo=Math.max(0,s.slowmo-h);
  for(const p of s.peels)p.t-=h;if(s.peels.length>12)s.peels=s.peels.filter(p=>p.t>0);
  if(sniff&&s.sniffCool<=0){s.sniffCool=sniffCD(s.gear);s.sniffT=3;emit(s,'sniff',{x:s.x,z:s.z});sniff=false}
  if(!s.thief){s.between-=h;if(s.between<=0)spawnThief(s)}
  dogStep(s,h,{move:input.move,act});act=false;
  thiefStep(s,h);
  // first time into a district this shift: show its name
  const ar=areaOf(s.z,s.x);if(ar!==s.area){s.area=ar;if(!s.seenArea[ar]){s.seenArea[ar]=1;emit(s,'area',{id:ar,name:AREAS.find(a=>a.id===ar).name,x:s.x,z:s.z})}}
  s.stamina-=baseDrain(s)*h;
  if(s.stamina<=0){s.stamina=0;s.over=true;s.lunge=null;emit(s,'over',{x:s.x,z:s.z})}
 }
}
// Which way to the thief (for the ground arrow and the scent line); null while he hides unsniffed.
export function thiefVisible(s){const t=s.thief;return t&&t.state==='flee'&&!t.disguised}
export function bank(meta,s){
 const before=rankOf(meta.total||0),earned=s.coins+s.catches*4;
 meta.coins+=earned;meta.total=(meta.total||0)+earned;meta.runs=(meta.runs||0)+1;meta.catches=(meta.catches||0)+s.catches;
 const record=earned>(meta.best||0);if(record)meta.best=earned;meta.bestStreak=Math.max(meta.bestStreak||0,s.bestStreak);
 const after=rankOf(meta.total);let bonus=0;for(let lv=before+1;lv<=after;lv++)bonus+=25*lv;meta.coins+=bonus;
 const unlocked=[];for(const o of outfits)if(o.goal==='streak'&&s.bestStreak>=o.need&&!meta.owned.includes(o.id)){meta.owned.push(o.id);unlocked.push(o.id)}
 const opened=AREAS.filter(a=>before<a.lv&&after>=a.lv).map(a=>a.id);
 return {earned,record,before,after,bonus,unlocked,opened};
}

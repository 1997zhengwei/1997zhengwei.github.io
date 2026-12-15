export const heroes=[
['雷神','雷霆震场','震飞周围的对手','#91dfff'],
['钢铁侠','喷射突进','直冲目标，撞飞沿途对手','#ff7046'],
['绿巨人','狂暴举摔','抓起最近对手，向外猛抛','#acff51'],
['森灵','藤蔓缠绕','拉回远处对手，短暂定身','#51ffbb'],
['美国队长','回旋飞盾','飞盾连续弹向三名对手','#63baff'],
['星翼','流星落地','跃至对手身旁，落地震飞','#ffb055'],
['风铃','旋风扫场','移动旋风，持续推开对手','#65f7fe'],
['弹弹','弹力护甲','三秒内反弹受到的攻击','#ffdd37']]
export const maps=[['冠军擂台','标准场 · 逐渐缩圈','#1e76bb','#7edcff'],['天际楼顶','横风 · 楼顶塌边','#6646af','#ffa36a'],['冰川浮岛','冰面打滑 · 碎冰陷阱','#249cbf','#88edff'],['熔岩核心','熔岩喷发 · 加速缩圈','#a1373d','#ff7751'],['星际船坞','低重力 · 旋转激光','#34328c','#7541ae']]
const {hypot:H,sin:S,cos:C,atan2:A,min,max,PI}=Math
// v0.6 HP rules: one HP bar each; empty HP or a ring-out eliminates.
export const HP=150
export const dimensions=['攻击','防御','速度','控制','击退','抗飞']
export const ratings=[
 [5,3,2,3,4,3], // Thor
 [4,3,5,2,4,2], // Iron Man
 [4,4,1,2,5,4], // Hulk
 [3,3,4,5,2,3], // Forest
 [3,5,3,3,2,4], // Cap
 [3,2,5,4,4,2], // Starwing
 [2,2,4,4,5,3], // Gale
 [2,4,3,3,3,5]  // Coil
]
export const stats=ratings.map(([a,d,v,c,k,b])=>({
 attack:1+.075*(a-3),defense:1-.065*(d-3),speed:1+.075*(v-3),
 stun:1+.105*(c-3),push:1+.09*(k-3),resist:1-.085*(b-3)
}))
export const damageFor=(p,q,n)=>Math.round(n*stats[p.id].attack*stats[q.id].defense*10)/10

// knockback multiplier = KB0 + (share of HP lost)^KBP * KBF (full HP .15x of v0.3, half HP ~.5x, empty 2.15x), never below BIG for big hits (k>=19: throws, supers, full charge); RESCUE = bot climb odds; one ledge attempt per match;
// BOTCD = bot swing cooldown base (+0–0.9 s, +BVB vs another bot); STUN = stun of the player's light hit
export const TUNE={HP,KB0:.15,KBF:2,KBP:2.5,DMG:1,RESCUE:.92,BOTCD:1.4,BVB:1.6,STUN:.8,BIG:.4}
// HP removed per hit (HP 150): player jab 5 → full charge 15; bot jab 4 → 9; throw 11; supers below
export const DMG={jab:5,charge:10,botJab:4,botCharge:5,toss:11,slam:18,thunder:14,dash:14,vine:8,disc:9,meteor:14,wind:3}
export const dist=(a,b)=>H(b.x-a.x,b.z-a.z)
const angle=(a,b)=>A(b.x-a.x,b.z-a.z)
export function start(id=2,map=0,random=Math.random){
 let r={map,t:0,R:8,events:[],all:[],slow:0,random,over:false,downs:0,rings:0}
 for(let j=0;j<8;j++){
 let a=j*PI/4
 r.all.push({j,id:(id+j)%8,x:5.6*S(a),z:5.6*C(a),a:a+PI,y:0,vx:0,vz:0,vy:0,dx:0,dz:0,
 cd:j?1.2+random()*2:0,grab:0,stun:0,wind:0,shield:0,inv:0,charge:0,punch:0,hp:TUNE.HP,ko:0,ultCD:0,energy:j?random()*30:30,
 carry:null,held:null,edge:0,lives:1,spawn:0,save:1,out:false,think:0,attack:0,lock:0,dash:0,jump:0,twirl:0})
 }
 r.p=r.all[0];return r
}
function fx(r,p,type,size,col,text,more){r.events.push({x:p.x,z:p.z,y:p.y,type,size,col,text,player:!p.j,...more})}
const active=p=>!p.out&&!p.spawn&&!p.held&&!p.edge&&!p.jump
function foes(r,p){return r.all.filter(q=>q!==p&&active(q)).sort((a,b)=>dist(a,p)-dist(b,p))}
export function catchable(p,q){
 return p!==q&&active(p)&&!p.stun&&!p.dash&&!p.grab&&!p.carry&&!p.wind&&
 active(q)&&!q.inv&&!q.shield&&q.stun>0&&q.y<.65&&dist(p,q)<5
}
function detach(p){if(p.carry){p.carry.held=null;p.carry=null}if(p.held){p.held.carry=null;p.held=null}}
// k = impact (knockback), dmg = HP removed. Knockback grows with HP already lost.
function hit(r,p,q,k,a,boost=1,dmg=k*.8){
 if(p.out||q.out||q.spawn||q.inv||q.held||q.jump||q.edge)return
 if(q.shield&&!p.shield){hit(r,q,p,k*1.15,a+PI,boost,dmg);return}
 dmg=damageFor(p,q,dmg*TUNE.DMG)
 detach(q)
 let force=k*(k>=19?.93:.66)*max(k>=19?TUNE.BIG:0,TUNE.KB0+(1-q.hp/TUNE.HP)**TUNE.KBP*TUNE.KBF)*stats[p.id].push*stats[q.id].resist*(r.map===4?1.08:1)
 q.chase=null;q.vx=S(a)*force;q.vz=C(a)*force;q.vy=min(7,k*.29)*boost
 q.stun=stats[p.id].stun*(!p.j&&k<12?TUNE.STUN:min(.75,.19+k*.015));q.inv=.31;q.charge=q.attack=q.dash=0;q.by=p;q.last=r.t
 gain(p,7);gain(q,5)
 fx(r,q,'hit',k*.074,heroes[p.id][3],k>=18?'轰！':'',{dmg:Math.round(dmg),crit:k>=18})
 if(!p.j||!q.j)r.stop=.048
 if(!p.j&&k>=18)r.slow=.13
 hurt(r,p,q,dmg)
}
function hurt(r,p,q,dmg){
 q.hp=max(0,Math.round((q.hp-dmg)*10)/10)
 if(q.hp<=0&&!q.out)down(r,q,p)
}
function shock(r,p,range,k,dmg){
 fx(r,p,'wave',range,heroes[p.id][3])
 for(let q of foes(r,p))if(dist(p,q)<range)hit(r,p,q,k,angle(p,q),1,dmg)
}
function toss(r,p){
 let q=p.carry;if(!q)return
 detach(p);q.inv=0
 hit(r,p,q,p.heavy?29:21,p.a,1.12,p.heavy?DMG.slam:DMG.toss);p.heavy=false;p.punch=.25;p.cd=.5
}
function lift(r,p,q,heavy=false){
 if(!q||q.inv||q.shield||dist(p,q)>(heavy?4.6:2.2))return false
 detach(q);q.chase=p.chase=null;q.held=p;p.carry=q;p.heavy=heavy;p.timer=heavy?.47:2.1;p.grab=3.5;p.a=angle(p,q);p.charge=q.charge=q.attack=q.wind=0
 if(heavy)p.a=H(p.x,p.z)>.3?A(p.x,p.z):p.a
 fx(r,p,'grab',1,'#fff687',p.j?'':heavy?'狂暴！':'')
 return true
}
const cooldown=8
export const ready=p=>!p.ultCD&&p.energy>=100
function gain(p,n){
 if(!p.out&&p.ultCD<=cooldown-3)p.energy=min(100,p.energy+n)
}
function ult(r,p,qs){
 let q=qs[0];if(!q||!ready(p))return
 if(p.id===3&&(q.inv||q.shield))return
 if(p.id===2&&!lift(r,p,q,true)){if(!p.j)fx(r,p,'note',0,'white','靠近再抓');return}
 p.ultCD=cooldown;p.energy=0;p.charge=p.attack=0;p.cd=.45
 let col=heroes[p.id][3];fx(r,p,'power',2,col,heroes[p.id][1])
 if(p.id===0)shock(r,p,4.8,21,DMG.thunder)
 if(p.id===1){p.a=angle(p,q);p.dash=.32;p.inv=.4;p.dashHit=[]}
 if(p.id===3){let a=angle(p,q);if(!q.shield&&!q.inv){detach(q);q.x=p.x+S(a)*1.4;q.z=p.z+C(a)*1.4;q.vx=q.vz=q.attack=q.charge=0;q.stun=1.35*stats[p.id].stun;const vine=damageFor(p,q,DMG.vine);q.by=p;q.last=r.t;fx(r,q,'wave',1.4,col,'缠绕！');fx(r,q,'hit',.8,col,'',{dmg:Math.round(vine)});hurt(r,p,q,vine)}}
 if(p.id===4)for(let e of qs.slice(0,3)){fx(r,e,'disc',1,col);hit(r,p,e,14,angle(p,e),1,DMG.disc)}
 if(p.id===5){p.jump=.55;p.tx=q.x*.88;p.tz=q.z*.88}
 if(p.id===6)p.wind=2.4
 if(p.id===7)p.shield=3
}
function strike(r,p,f){
 let q=foes(r,p)[0];if(q&&(p.j||f<.22)&&dist(p,q)<3.9)p.a=angle(p,q)
 p.cd=.39+f*.35;p.punch=.23;p.charge=0;p.arm=1-(p.arm||0)
 let k=1.8+2*f;p.vx+=S(p.a)*k;p.vz+=C(p.a)*k
 fx(r,p,'swing',1+f,'#ffce43')
 for(let e of foes(r,p))if(dist(p,e)<2.45+f*.78&&C(angle(p,e)-p.a)>.16-f*.36)
 hit(r,p,e,(p.j?7:9)+f*(p.j?8:13),!p.j&&f>=.22?p.a:angle(p,e),1,p.j?DMG.botJab+f*DMG.botCharge:DMG.jab+f*DMG.charge)
}
function bot(r,p,dt){
 if((p.think-=dt)<=0||!p.target||!active(p.target)){
 p.think=.6+r.random()*.75
 let qs=foes(r,p);p.target=qs[r.random()<.22&&qs.length>1?1:0];p.side=r.random()-.5
 }
 let q=p.target;if(!q)return
 let d=dist(q,p),a=angle(p,q),safe=H(p.x,p.z)>r.R-1.6
 let dir=safe?A(-p.x,-p.z):a+p.side
 let speed=safe?1:d>1.8?.78:d<1.2?-.4:.1
 p.dx=S(dir)*speed;p.dz=C(dir)*speed;p.a=a
 if(p.attack){p.attack=max(0,p.attack-dt);p.charge=.38*(1-p.attack/(.61-r.map*.04))
 if(!p.attack){strike(r,p,p.force);p.cd=TUNE.BOTCD+.18-r.map*.12+r.random()*.9+(p.target&&p.target.j?TUNE.BVB:0)}return} // ~2–2.4 s between bot swings, longer bot-vs-bot
 if(!p.cd&&d<2.45){
 if(ready(p)&&r.random()<.6)ult(r,p,foes(r,p))
 else if(!p.grab&&r.random()<.1&&lift(r,p,q))p.timer=.74
 else{p.attack=.61-r.map*.04;p.force=.32+r.random()*.65}
 }
}
export function tick(r,u,dt){
 if(r.over)return
 if(r.stop>0){r.stop-=dt;return}
 r.slow=max(0,r.slow-dt)
 r.t=min(90,r.t+dt);r.fallen=[]
 let t=r.t,m=r.map
 r.R=max(1.3,8-(m===1?Math.floor(t/12)*1.25+max(0,t-60)*.12:max(0,t-(m===3?6:12))*(m===3?.13:.092)))
 updateZone(r)
 for(let p of r.all){
 if(p.out){if(!p.down)p.y=max(-25,p.y-dt*11);continue}
 for(let k of ['inv','cd','grab','punch','stun','shield','wind'])p[k]=max(0,p[k]-dt)
 p.ultCD=max(0,p.ultCD-dt);if(p.ultCD<1e-8)p.ultCD=0
 gain(p,dt*3)
 if(p.held)continue
 if(p.edge){
 p.edge-=dt
 if((!p.j&&(u.tap))||(p.j&&p.edge<.62&&p.rescue)){
 let a=A(p.x,p.z);p.x=S(a)*(r.R-.85);p.z=C(a)*(r.R-.85);p.y=0;p.stun=0;p.inv=.9;p.edge=0;fx(r,p,'wave',1,'#65efff','回场！')
 }else if(p.edge<=0){p.edge=0;out(r,p)}
 continue
 }
 if(!p.jump)applyZone(r,p,dt)
 if(p.out)continue
 if(p.jump){
 let k=min(1,dt/p.jump);p.x+=(p.tx-p.x)*k;p.z+=(p.tz-p.z)*k;p.jump=max(0,p.jump-dt);p.y=3*S(PI*p.jump/.55)
 if(!p.jump)shock(r,p,3.8,20,DMG.meteor)
 continue
 }
 p.dx=p.dz=0
 if(p.carry){
 if(!p.j&&H(u.x,u.z)>.2&&!p.heavy)p.a=A(u.x,u.z)
 if((p.timer-=dt)<=0||!p.j&&(u.tap)&&!p.heavy)toss(r,p)
 }else if(!p.stun&&!p.dash){
 if(p.j)bot(r,p,dt)
 else{
 p.dx=u.x;p.dz=u.z
 if(H(u.x,u.z)>.1)p.a=A(u.x,u.z)
 const qs=foes(r,p),q=qs[0],victim=qs.find(e=>catchable(p,e))
 if(!u.x&&!u.z&&q&&p.charge<.22)p.a=angle(p,q)
 if(u.power&&ready(p)){p.chase=null;ult(r,p,qs)}
 else if(!p.charge&&!u.down&&victim&&dist(p,victim)<=2.2){
   lift(r,p,victim);p.dx=p.dz=0
 }else if(!p.cd){
   if(u.down){p.chase=null;p.charge=min(1,p.charge+dt/.82)}
   if(u.tap||p.charge&&!u.down){
     if(p.charge<.22&&q&&dist(p,q)>2.3&&dist(p,q)<4.6){
       p.chase=q;p.until=r.t+.38;p.charge=0
     }else{p.chase=null;strike(r,p,p.charge)}
   }
   if(p.chase){
     const target=p.chase
     if(!active(target)||r.t>p.until)p.chase=null
     else{
       p.a=angle(p,target)
       if(dist(p,target)<=2.32){strike(r,p,0);p.chase=null}
       else if(H(p.x,p.z)>r.R-.7&&p.x*S(p.a)+p.z*C(p.a)>0)p.chase=null
       else{p.dx=1.35*S(p.a);p.dz=1.35*C(p.a)}
     }
   }
 }
 }
 }
 if(p.wind)for(let q of foes(r,p))if(dist(p,q)<3.35)hit(r,p,q,10,angle(p,q),1,DMG.wind)
 let speed=stats[p.id].speed*(p.j?4.5:6.3)*(p.charge?.64:1)
 if(p.dash){
 p.dash=max(0,p.dash-dt)
 for(let q of foes(r,p))if(dist(p,q)<2.25&&!p.dashHit.includes(q)){p.dashHit.push(q);hit(r,p,q,21,p.a,1,DMG.dash)} // each target once
 if(H(p.x,p.z)>r.R-1&&p.x*S(p.a)+p.z*C(p.a)>0)p.dash=0
 else {p.dx=17*S(p.a)/speed;p.dz=17*C(p.a)/speed}
 }
 p.mx=(p.mx||0)+(p.dx*speed-(p.mx||0))*min(1,dt*(m===2?4:19))
 p.mz=(p.mz||0)+(p.dz*speed-(p.mz||0))*min(1,dt*(m===2?4:19))
 p.x+=(p.mx+p.vx)*dt;p.z+=(p.mz+p.vz)*dt
 let drag=Math.exp(-dt*(m===2?3.35:4.4));p.vx*=drag;p.vz*=drag
 p.vy-=dt*(m===4?13:28);p.y=max(0,p.y+p.vy*dt);if(!p.y)p.vy=0
 }
 for(let p of r.all)if(active(p))for(let q of r.all)if(q.j>p.j&&active(q)&&Math.abs(p.y-q.y)<1.4){
 let d=dist(p,q);if(d<1.24){let a=angle(p,q),l=(1.24-d)*.5;p.x-=S(a)*l;p.z-=C(a)*l;q.x+=S(a)*l;q.z+=C(a)*l}
 }
 for(let p of r.all)if(active(p)){
 if(p.carry)Object.assign(p.carry,{x:p.x,z:p.z,y:2.62,vx:0,vz:0,vy:0})
 if(H(p.x,p.z)>r.R+.16){
 detach(p)
 if(p.save&&r.R>2.3){
 p.chase=null;p.save=0;p.edge=1.45;p.rescue=r.random()<TUNE.RESCUE;p.vx=p.vz=p.vy=p.mx=p.mz=p.attack=p.charge=p.dash=0;p.y=-1.14
 }else out(r,p)
 }
 }
 const live=r.all.filter(p=>!p.out)
 const better=(a,b)=>a.hp>b.hp||a.hp===b.hp&&a.ko>b.ko
 // Simultaneous eliminations are compared together, never by roster order.
 for(const p of r.fallen)p.place=live.length+1+r.fallen.filter(q=>better(q,p)).length
 if(r.p.out||live.length<=1||t>=90){
   const pool=live.length?live:r.fallen
   r.timeout=t>=90&&live.length>1&&!r.p.out
   r.rank=r.p.out?r.p.place:1+live.filter(q=>better(q,r.p)).length
   r.tie=r.rank===1&&pool.some(q=>q!==r.p&&q.hp===r.p.hp&&q.ko===r.p.ko)
   r.over=true
 }
}
// ring-out: one life, so leaving the arena (without catching the ledge) eliminates
function out(r,p){
 r.fallen.push(p);p.chase=null;p.out=true;p.lives=0;p.cause='ring';r.rings++
 const credit=p.by&&r.t-p.last<5
 if(credit){p.by.ko++;gain(p.by,10)}
 if(credit&&!p.by.j){r.slow=.22;fx(r,p,'finish',2,'#ffeb45','击飞！')}
 else fx(r,p,'out',1.6,'#ffb239',p.j?'':'出局！')
}
// HP empty: knocked down where they stand
function down(r,q,p){
 detach(q);r.fallen.push(q);q.chase=null;q.out=true;q.down=true;q.lives=0;q.cause='hp';q.hp=0;r.downs++
 q.vx=q.vz=q.vy=q.mx=q.mz=0;q.y=0;q.edge=q.charge=q.attack=q.dash=q.wind=q.shield=0
 if(p&&p!==q){p.ko++;gain(p,10)}
 if(p&&!p.j){r.slow=.22;r.stop=.06}
 fx(r,q,'down',2,'#ffd84a',p&&!p.j?'击倒！':q.j?'':'倒下了！')
}

function updateZone(r){
 const {t,map:m,R}=r
 r.zone=null;r.warning=''
 if(!m||t<2)return
 if(m===1){
  const phase=t%6,dir=Math.floor(t/6)%2?-1:1
  if(phase>=3){
   r.zone={type:'gust',dir,on:phase>=4.55}
   r.warning=dir>0?'横风 → 向左避让':'横风 ← 向右避让'
  }
  if(t%12>9&&R>2.6)r.warning='红色外圈即将塌落'
 }else if(m===2||m===3){
  const ice=m===2,period=ice?6:4.8,phase=t%period,n=Math.floor(t/period)
  if(phase<1.9)return
  const radius=min(1.55,R*.32),count=ice?2:t>14?3:2,centers=[]
  for(let i=0;i<count;i++){
   const a=n*2.38+i*2*PI/count,d=i===0&&n%2?0:R*.51
   centers.push({x:S(a)*d,z:C(a)*d})
  }
  r.zone={type:ice?'ice':'lava',centers,radius,on:phase>=(ice?4:3.65)}
  r.warning=ice?'冰面碎裂 · 避开蓝圈':'熔岩喷发 · 避开红圈'
 }else{
  r.zone={type:'laser',a:t*.51+max(0,t-18)*.25,on:t>4.2}
  r.warning=t>4.2?'避开旋转激光':'激光即将启动'
 }
}
function applyZone(r,p,dt){
 const z=r.zone
 p.zoneCD=max(0,(p.zoneCD||0)-dt)
 if(!z?.on||p.shield||p.inv)return
 if(z.type==='gust'){p.x+=z.dir*dt*1.25;return}
 if(p.zoneCD)return
 if(z.type==='laser'){
  if(Math.abs(p.x*C(z.a)-p.z*S(z.a))>.33)return
 }else if(!z.centers.some(e=>dist(e,p)<=z.radius))return
 const ice=z.type==='ice',lava=z.type==='lava',dmg=ice?9:lava?19:12
 p.zoneCD=ice?2.2:1.2
 if(ice){p.stun=.57;p.attack=p.charge=0;p.chase=null}
 if(lava)p.vy=5.7
 fx(r,p,'hit',1,ice?'#5cfaff':'#ff7346','',{dmg})
 hurt(r,null,p,dmg)
 if(p.out)p.cause=z.type
}

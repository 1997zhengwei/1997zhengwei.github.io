export const heroes=[
 ['美国队长',4,0,170,29,8,'飞盾','盾刃风暴','飞盾弹射，护身盾阵挡伤','#48baff'],
 ['绿巨人',2,6,245,52,7.5,'猛砸','地裂','抓怪抡砸，举车轰击尸群','#96e443'],
 ['雷神',0,35,226,52,9,'连锁','天罚','雷锤连电，召唤落雷清场','#b297ff'],
 ['钢铁侠',1,90,230,44,10,'导弹','齐射','穿透光束，按住飞行键升空','#ff6451']]
export const costs=[10,16,24,35,50,70,95,125,160]
export const bosses=['铁拳巨尸','暴走屠夫','寄生母体','腐蚀炮手','末日巨兽']
export const types=['行尸','疾跑者','爆炸怪','重甲尸','投毒者']
const {hypot:H,min,max,abs,round,sin,cos,PI}=Math
export const dist=(a,b)=>H(a.x-b.x,a.z-b.z)
const clip=(v,b=62)=>max(-b,min(b,v))
export const buildings=[]
for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
 if(!i&&!j||i===-2&&j===1||i===2&&j===-1)continue
 buildings.push({x:i*18,z:j*18,h:[3.5,6,9][((i*7+j*11+60)%3)],k:(i*9+j*5+90)%7})
}
export function floor(x,z){
 const a=round(x/18)*18,b=round(z/18)*18
 if(abs(x-a)>5.55||abs(z-b)>5.55)return 0
 return buildings.find(v=>v.x===a&&v.z===b)?.h||0
}
export const trees=[-6,6].flatMap(x=>[-6,6].map(z=>({x,z})))
// Use the same footprints for walking, landing and spawn clearance.
export function surface(g,x,z,pad=.55){
 let h=floor(x,z)
 for(const t of trees)if(abs(x-t.x)<.925+pad&&abs(z-t.z)<.925+pad)h=max(h,4.11)
 for(const c of g.cars)if(c.hp>0&&abs(x-c.x)<.93+pad&&abs(z-c.z)<1.67+pad)h=max(h,1.46)
 for(const side of [-1,1])if(abs(x-side*36)<5.16+pad&&abs(z+side*18-5)<.16+pad)h=max(h,1.3)
 return h
}
const ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
function travel(g,u,dt,fly,ground){
 const p=g.p,i=g.id,base=heroes[i][5],speed=base*(fly?1.4:1),len=max(1,H(u.x,u.z))
 const x=p.x,z=p.z,rate=u.x||u.z?19:31
 p.mx=ease(p.mx||0,u.x*speed/len,rate,dt)
 p.mz=ease(p.mz||0,u.z*speed/len,rate,dt)
 if(abs(p.mx)<.015)p.mx=0
 if(abs(p.mz)<.015)p.mz=0
 if((u.x||u.z)&&g.shot<.08&&(!u.hit||!g.aim||g.aim<g.time))p.a=Math.atan2(u.x,u.z)
 p.y=max(ground,p.y+p.vy*dt)
 // Sweep each axis independently so a diagonal approach slides along the edge.
 for(const axis of ['x','z']){
 const key='m'+axis,from=p[axis],target=clip(from+p[key]*dt)
 const clear=v=>surface(g,axis==='x'?v:p.x,axis==='z'?v:p.z)<=p.y
 if(clear(target))p[axis]=target
 else{
 let a=from,b=target
 for(let j=0;j<7;j++){const mid=(a+b)/2;if(clear(mid))a=mid;else b=mid}
 p[axis]=a;p[key]=0
 }
 }
 const distance=H(p.x-x,p.z-z),air=p.y>surface(g,p.x,p.z)+.03
 p.stride=(p.stride||0)+distance*[1.62,1.36,1.5,1.42][i]
 p.run=ease(p.run||0,air?0:min(1,distance/(base*dt||1)),18,dt)
 p.air=ease(p.air||0,air?1:0,16,dt)
}
function turn(p,dt){
 const a=p.face??p.a,d=p.a-a
 p.face=a+Math.atan2(sin(d),cos(d))*(1-Math.exp(-18*dt))
 const reverse=p.mx*sin(p.face)+p.mz*cos(p.face)<-.2
 p.walkDir=ease(p.walkDir??1,reverse?-1:1,16,dt)
}
export const maxHP=(g,i=g.id,l=g.lv[i])=>round(heroes[i][3]*(1+(l-1)/3))
export const atk=(g,i=g.id,l=g.lv[i])=>round(heroes[i][4]*(1+(l-1)*2.5/9))
export function fresh(){
 const g={id:0,lv:[1,0,0,0],coins:0,earned:0,run:0,best:0,kills:0,wave:0,record:[0,0,0,0],time:0,delay:0,
 p:{x:0,y:0,z:3,a:0,hp:170,vy:0,fuel:1,inv:0},rage:0,team:0,all:0,cd:0,skill:0,ult:0,guard:0,boost:0,shot:0,dead:0,combo:0,
 mobs:[],loot:[],cars:[],fx:[],bullets:[],supply:15,serial:0,swap:0}
 for(let i=-3;i<=3;i++)for(let j=-3;j<3;j++)if((i+j)%2===0)g.cars.push({x:i*18+(i===0?6:0),z:j*18+9,hp:70})
 next(g);return g
}
export function buy(g,i){
 if(g.dead||!heroes[i])return false
 const l=g.lv[i],price=l?costs[l-1]:heroes[i][2]
 if(price==null||price>g.coins||i&&!g.lv[i-1])return false
 const ratio=g.p.hp/maxHP(g)
 g.coins-=price;g.lv[i]++
 if(!l)g.id=i
 g.p.hp=maxHP(g)*ratio
 return true
}
export function select(g,i){
 if(!g.lv[i]||g.dead||g.swap>0||g.id===i)return
 const ratio=g.p.hp/maxHP(g)
 g.id=i;g.p.hp=ratio*maxHP(g);g.swap=.6;g.guard=0
 effect(g,'pulse',g.p,g.p,2,heroes[i][9])
}
function spot(g,d,a){
 let x,z
 for(let n=0;n<60;n++,a+=.38){
 x=g.p.x+d*sin(a);z=g.p.z+d*cos(a)
 if(abs(x)<61&&abs(z)<61&&!surface(g,x,z))return {x,z,y:0}
 }
 return {x:0,z:0,y:0}
}
function spawn(g,at,t=0,b=0,child=false){
 const w=g.wave,level=min(38,w-1),scale=1+.115*level+.007*level**2+Math.log1p(max(0,w-39))
 const hp=round(b?(290+112*level+160*Math.log1p(max(0,w-39)))*(1+.17*(b-1)):62*scale*[1,.7,.85,2,1.1][t])
 g.mobs.push({...at,t,b,hp,max:hp,a:0,cd:b?3:1,wind:0,hit:0,vx:0,vz:0,uid:++g.serial,child,summons:0})
}
function next(g){
 let w=++g.wave,n=min(36,4+Math.floor((w-1)*1.85))
 for(let j=0;j<n;j++){
 const t=w>=10&&j%9===8?4:w>=8&&j%6===5?3:w>=6&&j%5===4?2:w>=4&&j%3===2?1:0
 spawn(g,spot(g,(w===1?6:10)+j%5,j*2.4+1+w*.5),t)
 }
 if(w%3===0)spawn(g,spot(g,12,3.14),0,(w/3-1)%5+1)
 if(w>=18&&w%6===0)spawn(g,spot(g,16,.45),0,2)
}
function effect(g,k,a,b,r,c,s='',life=.35){
 g.fx.push({k,x:a.x,y:a.y||0,z:a.z,X:b.x,Y:b.y||0,Z:b.z,r,c,s,life,left:life})
}
function note(g,a,s,c='#fff'){effect(g,'text',a,a,1,c,s,.7)}
const byRange=(g,p,r)=>g.mobs.filter(e=>e.hp>0&&dist(p,e)<=r).sort((a,b)=>dist(a,p)-dist(b,p))
function damage(g,e,d,k=0,p=g.p){
 if(e.hp<=0)return
 d=round(d*(g.boost?2.1:1));e.hp-=d;e.hit=.105
 // Prevent hits from landing during stagger. Bosses keep their telegraphed moves.
 if(!e.b){
 e.stun=max(e.stun||0,(k>=8?.58:.39)*(e.t===3?.68:1))
 e.wind=0;e.cd=max(e.cd,.16)
 }else if(!(e.poise>0)){
 e.stun=.14;e.poise=1.25
 }
 let f=k/(dist(e,p)||1)/(e.b?5:1)
 e.vx=(e.x-p.x)*f;e.vz=(e.z-p.z)*f
 if(!g.ult)g.rage=min(100,g.rage+2)
 if(e.hp>0){note(g,e,d);return}
 effect(g,'burst',e,e,e.b?4:1.2,'#cdff49')
 if(e.child)return
 g.run++;g.kills++;g.record[g.id]++;g.best=max(g.best,g.run)
 if(g.lv[3]&&!g.all)g.team=min(45,g.team+1)
 if(!g.ult)g.rage=min(100,g.rage+4)
 g.loot.push({birth:g.time,x:e.x,z:e.z,y:e.y,v:e.b?6:1,time:60})
}
function aoe(g,p,r,d,k,c){
 effect(g,'pulse',p,p,r,c)
 for(let e of byRange(g,p,r))damage(g,e,d,k,p)
 for(let car of g.cars)if(car.hp>0&&dist(car,p)<r)car.hp-=d
}
function beam(g,p,e,d,c,k='ray',push=2){
 effect(g,k,p,e,.13,c,'',.22);damage(g,e,d,push,p)
}
function attack(g,mode){
 const {p,id:i,lv}=g,h=heroes[i],l=lv[i],c=h[9],d=atk(g)
 const list=byRange(g,p,mode===2?19:mode?14:[3.7,4.6,8,14][i]),e=list[0]
 if(e){p.a=Math.atan2(e.x-p.x,e.z-p.z);g.aim=g.time+.55}
 if(!mode){
 if(!e){
 const car=g.cars.find(a=>a.hp>0&&dist(a,p)<4)
 if(car&&i!==1)car.hp-=d
 g.cd=.32;g.shot=.21;effect(g,'pulse',p,p,1.7,c);return
 }
 g.cd=[.37,.53,.44,.24][i]*(g.boost?.7:1)*(l>=7?.83:1);g.shot=.23;g.combo++
 if(i<2){
 effect(g,'smash',p,e,1.6,c)
 for(let q of list.slice(0,(i?4:2)+(l>=3?2:0)))damage(g,q,d*(g.combo%3?1:1.55),g.combo%3?2:10)
 if(l>=5&&g.combo%3===0)aoe(g,p,5,d*.5,6,c)
 }else if(i===2){
 beam(g,p,e,d,'#b2faff','bolt')
 if(l>=5&&g.combo%3===0)aoe(g,e,4,d*.8,8,'#76eaff')
 for(let q of list.slice(1,l>=3?5:3))beam(g,e,q,d*.6,c,'bolt')
 }else{
 beam(g,p,e,d,'#52fbff')
 for(let q of list.slice(1)){
 let x=q.x-p.x,z=q.z-p.z
 if(abs(x*cos(p.a)-z*sin(p.a))<(l>=7?2:1)&&x*sin(p.a)+z*cos(p.a)>0)beam(g,p,q,d,'#6afcff')
 }
 if(l>=3&&list[1])beam(g,p,list[1],d*.6,'#52fbff')
 if(l>=5&&g.combo%5===0)aoe(g,e,3,d,6,'#ff9044')
 }
 return
 }
 if(!e)return
 if(mode===2&&i<2&&dist(p,e)>(i===0?10:13)){note(g,p,"靠近再放");return}
 g.shot=.32
 if(mode===1){
 const car=g.cars.find(a=>dist(a,p)<5&&a.hp>0)
 if(i===1&&!car&&dist(e,p)>6){note(g,p,'靠近再砸');return}
 g.skill=l===10?3.6:5;note(g,p,h[6],c)
 if(!i){let from=p;for(let q of list.slice(0,l>=3?8:5)){beam(g,from,q,d*2.7,c,'disc',9);from=q}g.guard=1.3}
 if(i===1){
 if(car){effect(g,'car',p,e,2,'#ffad33');car.hp=0;car.x=e.x;car.z=e.z}
 else if(!e.b){effect(g,'fling',e,p,2,c);e.x=p.x+sin(p.a);e.z=p.z+cos(p.a)}
 aoe(g,car||p,6.5,d*3,17,c)
 }
 if(i===2)for(let q of list.slice(0,10))beam(g,p,q,d*3.3,'#95faff','bolt',8)
 if(i===3)for(let q of list.slice(0,7)){beam(g,p,q,d*2.4,'#ffbb37','missile');aoe(g,q,2.4,d*1.4,7,'#ff632c')}
 }else{
 g.rage=0;g.ult=l===10?8:10;p.inv=1.2;note(g,p,h[7],'#ffdb52')
 if(i===0)g.guard=4
 if(i<2)aoe(g,p,i?13:10,d*(i?6:5),20,c)
 else for(const q of list){beam(g,{x:q.x+(i===2?0:4),z:q.z,y:q.y+10},q,d*(i===2?6:8),i===2?'#80ffff':'#ffb641',i===2?'bolt':'missile',14);effect(g,'pulse',q,q,2,c)}
 }
}
function hurt(g,d){
 const p=g.p
 if(p.inv||g.dead||g.guard||g.boost)return
 p.hp=max(0,p.hp-d);p.inv=.55;g.red=.27
 note(g,p,'−'+round(d),'#ff624b')
 if(!p.hp){g.dead=2;g.last=g.run;g.run=0;g.rage=0;g.all=0}
}
function enemies(g,dt){
 const p=g.p,w=g.wave
 for(const e of [...g.mobs]){
 if(e.hp<=0)continue
 if(e.b&&e.hp<e.max*.55&&!e.enraged){
 e.enraged=true;note(g,e,'狂怒！','#ffdb47');e.cd=min(e.cd,1)
 }
 const d=dist(e,p),dy=p.y-e.y,b=e.b,t=e.t
 e.a=Math.atan2(p.x-e.x,p.z-e.z)
 const power=round((9+min(w,48)*1.25)*(b?2.2:t===3?1.6:1))
 e.hit=max(0,e.hit-dt);e.poise=max(0,(e.poise||0)-dt)
 if(e.stun>0){
 e.stun=max(0,e.stun-dt)
 const x=clip(e.x+e.vx*dt),z=clip(e.z+e.vz*dt)
 if(surface(g,x,z,.28)<=e.y+.1){e.x=x;e.z=z}
 e.vx*=Math.exp(-dt*7);e.vz*=Math.exp(-dt*7)
 e.y=max(surface(g,e.x,e.z,.28),e.y-dt*10)
 continue
 }
 e.cd-=dt
 if(e.wind>0){
 e.wind=max(0,e.wind-dt)
 if(!e.wind){
 if(e.cast==='melee'){
 if(d<(b?2.65:1.95)&&abs(dy)<2.1)hurt(g,power)
 }else if(e.cast==='shot'){
 const v=H(e.tx-e.x,e.tz-e.z)||1
 g.bullets.push({x:e.x,z:e.z,y:e.y+1,vx:12*(e.tx-e.x)/v,vz:12*(e.tz-e.z)/v,vy:12*(e.ty-e.y)/v,life:2,dmg:power})
 }else{
 if(e.cast==='rush'){e.x=e.tx;e.z=e.tz;e.y=surface(g,e.x,e.z,.28)}
 effect(g,'pulse',e,e,e.radius,'#ff4734')
 if(dist(e,p)<e.radius&&abs(p.y-e.y)<2.8)hurt(g,power*(t===2?2:1))
 if(t===2)e.hp=0
 }
 }
 continue
 }
 if(e.cd<=0&&b===3&&e.summons<3){
 e.summons++;e.cd=5
 for(let j=0;j<3;j++)spawn(g,{x:e.x+j-1,z:e.z,y:e.y},0,0,true)
 }
 if(e.cd<=0&&((b||t===4)&&d<16||t===2&&d<2.7)){
 e.cast=b===4||t===4||dy>2.5||b&&b!==2&&d>5?'shot':b===2?'rush':'smash'
 e.tx=p.x;e.tz=p.z;e.ty=p.y;e.radius=b===5?6:b?4:3.5
 e.wind=b?.96:.72;e.cd=b?(e.enraged?2.5:3.6):3;continue
 }
 const speed=min(7,1.65+w*.16)*(b?(e.enraged?1.8:1.35):[1,1.76,1.25,.78,1][t])
 const v=(d>1.38||abs(dy)>2)?speed:0
 const x=clip(e.x+dt*(sin(e.a)*v+e.vx)),z=clip(e.z+dt*(cos(e.a)*v+e.vz)),y=surface(g,x,z,.28)
 e.vx*=Math.exp(-dt*6);e.vz*=Math.exp(-dt*6)
 if(y<=e.y+.1){e.x=x;e.z=z;e.y=max(y,e.y-10*dt)}
 else e.y=min(y,e.y+dt*4)
 if(d<(b?2.5:1.8)&&abs(dy)<2.1&&e.cd<=0){
 e.cast='melee';e.wind=.26;e.cd=1.45
 }
 }
 for(let [i,e] of g.mobs.entries())for(let j=i+1;j<g.mobs.length;j++){
 let q=g.mobs[j],d=dist(e,q)||.01
 if(d>1.1||abs(q.y-e.y)>2)continue
 const k=(1.1-d)*.36/d,x=(e.x-q.x)*k,z=(e.z-q.z)*k
 for(let [a,s] of [[e,1],[q,-1]])if(surface(g,a.x+s*x,a.z+s*z,.28)<=a.y+.1){a.x=clip(a.x+s*x);a.z=clip(a.z+s*z)}
 }
 for(let a of g.bullets){
 a.life-=dt;a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt
 if(dist(p,a)<1.15&&abs(a.y-p.y-1)<1.6){hurt(g,a.dmg);a.life=0}
 }
 g.bullets=g.bullets.filter(a=>a.life>0)
}
export function tick(g,u,dt){
 const {p,id:i}=g
 g.time+=dt
 g.fx=g.fx.filter(a=>(a.left-=dt)>0)
 if(g.dead){
 g.dead=max(0,g.dead-dt)
 if(!g.dead){
 let best=p,r=-1
 for(let j=0;j<16;j++){let a=spot(g,10,j*.4),d=min(...g.mobs.map(e=>dist(e,a)));if(d>r){r=d;best=a}}
 Object.assign(p,best,{hp:maxHP(g),inv:3,vy:0,fuel:1,mx:0,mz:0,air:0,run:0});g.red=0
 }
 return
 }
 for(const key of ['red','guard','all','boost','cd','skill','ult','swap','shot'])g[key]=max(0,(g[key]||0)-dt)
 p.inv=max(0,p.inv-dt)
 if(!g.ult)g.rage=min(100,g.rage+dt*2.5)
 const ground=surface(g,p.x,p.z),land=p.y<=ground+.01,fly=i===3&&u.jump&&p.fuel>0&&!p.spent
 if(p.spent&&p.fuel>.35)p.spent=false
 if(fly){p.vy=min(12,(11-p.y)*6);p.fuel=max(0,p.fuel-dt/(4+g.lv[i]*.4));if(!p.fuel)p.spent=true}
 else{
 if(land){p.fuel=min(1,p.fuel+.28*dt);if(u.leap&&i!==3)p.vy=(i===1?24:18)*(1+.027*(g.lv[i]-1))}
 p.vy-=dt*32
 }
 travel(g,u,dt,fly,ground)
 if(p.y<=surface(g,p.x,p.z)&&p.vy<0){
 if(i===1&&p.vy<-14)aoe(g,p,4.5,atk(g),9,'#acff40')
 p.vy=0
 }
 if(u.team&&g.team>=45&&!g.all){g.team=0;g.all=8;g.assist=0}
 if(g.all&&(g.assist-=dt)<=0){
 g.assist=.87
 for(let j=0;j<4;j++)if(j!==i){
 const a=ally(g,j),q=byRange(g,a,16)[0]
 if(q){beam(g,a,q,atk(g,j)*1.6,heroes[j][9],['disc','smash','bolt','ray'][j],5);aoe(g,q,2.3,atk(g,j)*.6,3,heroes[j][9])}
 }
 }
 if(u.ult&&g.rage>=100&&!g.ult)attack(g,2)
 else if(u.skill&&!g.skill)attack(g,1)
 else if(u.hit&&!g.cd)attack(g,0)
 g.punch=ease(g.punch||0,g.shot>.095?1:0,g.shot>.095?32:16,dt)
 turn(p,dt)
 if(g.guard>1.3&&(!g.spin||(g.spin-=dt)<=0)){g.spin=.55;aoe(g,p,4,atk(g),8,'#69cfff')}
 g.cars=g.cars.filter(c=>{if(c.hp>0)return true;aoe(g,c,5,140,16,'#ff8d28');return false})
 if(g.wave>=7&&g.mobs.length){
 g.hazard=(g.hazard??3)-dt
 if(g.hazard<=0){
 g.mark={x:p.x,y:p.y,z:p.z,r:min(4.1,2.7+g.wave*.04),left:1.55}
 g.hazard=max(4,8-g.wave*.17)
 }
 if(g.mark&&(g.mark.left-=dt)<=0){
 const a=g.mark;effect(g,'pulse',a,a,a.r,'#c6ff34')
 if(dist(a,p)<a.r&&abs(p.y-a.y)<2.7)hurt(g,maxHP(g)*.22)
 g.mark=null
 }
 }else{g.mark=null;g.hazard=3}
 enemies(g,dt)
 g.mobs=g.mobs.filter(e=>e.hp>0)
 if((g.supply-=dt)<=0){
 for(const v of [-1,-2])if(!g.loot.some(a=>a.v===v))g.loot.push({...spot(g,7+Math.random()*4,Math.random()*6.28),v,time:25})
 g.supply=38+24*Math.random()
 }
 g.loot=g.loot.filter(a=>{
 const d=dist(a,p)
 if(a.v>0&&g.time-a.birth<.3)return true
 if(a.v>0&&(d<=10||!g.mobs.length)){
 if(d<.9){g.coins+=a.v;g.earned+=a.v;return false}
 const k=min(1,dt*max(28,d*6)/d);a.x+=(p.x-a.x)*k;a.z+=(p.z-a.z)*k;a.y+=(p.y-a.y)*k
 }else if(a.v<0&&d<1.6){
 if(a.v===-1){p.hp=min(maxHP(g),p.hp+.45*maxHP(g));note(g,p,'回复 45%','#80ff63')}
 else{g.boost=7;note(g,p,'狂暴 7 秒','#ffda37')}
 return false
 }
 return (a.time-=dt)>0
 })
 if(!g.mobs.length&&!g.dead){
 if(!g.delay)g.delay=3
 else if((g.delay-=dt)<=0){g.delay=0;next(g)}
 }
}
export function ally(g,j){let a=j*PI/2+.5+g.time*.35;const x=clip(g.p.x+3*sin(a)),z=clip(g.p.z+3*cos(a));return {x,z,y:max(surface(g,x,z),g.p.y+(j===3?2:0)),a}}


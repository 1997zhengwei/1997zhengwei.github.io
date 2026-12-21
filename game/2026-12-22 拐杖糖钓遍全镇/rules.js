// 拐杖糖钓遍全镇 v3 · 规则（纯逻辑，浏览器和 node 都能跑；固定 1/60 步长）
// 大地图平面坐标 (x,z)：仓库在原点，往北（负 z）越远东西越大越值钱
(function(root){
'use strict';
const {sin,cos,abs,min,max,hypot,sqrt,PI,floor}=Math;
const BX=[-50,50],BZ=[-68,30];

// 物件：w=吨位要求 v=价值 r=占地半径 h=高度（爪子落点）mv=会动
const O={
 candy:   {w:1,v:5,  r:.45,h:.6},
 balloon: {w:1,v:6,  r:.5, h:1.6},
 duck:    {w:1,v:6,  r:.5, h:.7},
 fish:    {w:1,v:8,  r:.5, h:.6},
 gift:    {w:2,v:13, r:.65,h:.9},
 robot:   {w:2,v:15, r:.55,h:1},
 gumdrop: {w:2,v:14, r:.6, h:.9},
 penguin: {w:2,v:16, r:.55,h:1.2,mv:3.2},
 elf:     {w:3,v:26, r:.6, h:1.3,mv:1.6},
 thief:   {w:3,v:30, r:.6, h:1.3,mv:3.6},
 teddy:   {w:3,v:25, r:.7, h:1.2},
 snowman: {w:4,v:48, r:1.0,h:2.2},
 sack:    {w:4,v:55, r:.95,h:1.4},
 sled:    {w:4,v:50, r:1.1,h:1},
 car:     {w:5,v:90, r:1.5,h:1.5},
 reindeer:{w:5,v:95, r:1.2,h:2,mv:1.8},
 stall:   {w:6,v:150,r:1.9,h:2.8},
 pine:    {w:6,v:140,r:1.5,h:5},
 machine: {w:7,v:240,r:2.0,h:3.2},
 house:   {w:7,v:260,r:2.5,h:5},
 tower:   {w:7,v:280,r:1.8,h:6},
 bigtree: {w:8,v:900,r:3.2,h:11},
 castle:  {w:8,v:1000,r:4.2,h:10},
 mailbox: {w:2,v:12, r:.5, h:1.4},
 bench:   {w:3,v:22, r:1.0,h:1.1},
 lamp:    {w:4,v:40, r:.5, h:3.6},
 church:  {w:9,v:1500,r:4.2,h:14},
 ferris:  {w:10,v:2200,r:5.2,h:16},
 hall:    {w:10,v:2400,r:6.5,h:9},
 mountain:{w:11,v:5000,r:8,h:20}
};
const XP_AT=[0,60,220,560,1250,2500,4500,7600,12000,16500,22000];   // 吨位 1..11
const LV_NEW={2:'gift',3:'elf',4:'snowman',5:'car',6:'pine',7:'house',8:'bigtree',9:'church',10:'ferris',11:'mountain'};
const NIGHT=180;

const D=[
 {id:'base',   x:0,  z:0,  r:7},
 {id:'market', x:-26,z:4,  r:13},
 {id:'lake',   x:-23,z:-30,r:12},
 {id:'town',   x:26, z:2,  r:14},
 {id:'factory',x:23, z:-30,r:12},
 {id:'castle', x:0,  z:-50,r:12}
];
const UPG={speed:{cost:[80,180,320,500]},claw:{cost:[90,200,350,550]},cargo:{cost:[70,160,290,460]},time:{cost:[100,220,380,600]},start:{cost:[150,350,650,1000]}};
const UPG_IDS=Object.keys(UPG),MAXLV=4;

function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const lvFor=xp=>{let l=1;for(let i=1;i<XP_AT.length;i++)if(xp>=XP_AT[i])l=i+1;return l};

function create(opt){
 opt=opt||{};
 const up=Object.assign({speed:0,claw:0,cargo:0,time:0,start:0},opt.upg||{});
 const R=rng(opt.seed||1234);           // 地图固定（同一座镇）
 const RR=rng(opt.seed2||((Date.now()&0xffff)+7));
 const cfg={speed:7.2*(1+.1*up.speed),clawK:1+.12*up.claw,cargoAdd:3*up.cargo,T:NIGHT+20*up.time,startXp:[0,60,220,560,1250][up.start]};
 const s={t:0,time:cfg.T,gold:0,xp:cfg.startXp,lv:lvFor(cfg.startXp),x:0,z:2.5,vx:0,vz:0,
  claw:'fly',cy:0,cT:0,grab:[],cargo:[],load:0,objs:[],id:0,phase:'play',
  caught:0,biggest:null,delivers:0,over:false};
 const ev=[];const emit=(type,o)=>ev.push(Object.assign({type},o||{}));
 const clawR=()=>(1+.28*(s.lv-1))*cfg.clawK;
 const cap=()=>6+s.lv*3+cfg.cargoAdd;

 // ---------- 生成小镇 ----------
 const occupied=(x,z,r)=>s.objs.some(o=>!o.gone&&hypot(o.x-x,o.z-z)<o.r+r+.3)||hypot(x,z)<6.5+r;
 function add(type,x,z,extra){const d=O[type];const o=Object.assign({id:s.id++,type,w:d.w,v:d.v,r:d.r,h:d.h,x,z,rot:R()*6.28,vx:0,vz:0,ph:R()*6.28},extra||{});
  if(d.mv){const a=R()*6.28;o.vx=cos(a)*d.mv;o.vz=sin(a)*d.mv}s.objs.push(o);return o}
 function scatter(type,n,cx,cz,rad,extra){let k=0,t=0;while(k<n&&t<n*60){t++;const a=R()*6.28,d=sqrt(R())*rad,x=cx+cos(a)*d,z=cz+sin(a)*d;const r=O[type].r;
  if(x<BX[0]+2||x>BX[1]-2||z<BZ[0]+2||z>BZ[1]-2)continue;if(occupied(x,z,r))continue;add(type,x,z,Object.assign({home:{x:cx,z:cz,r:rad}},extra||{}));k++}}
 // 地标（先放超大件）
 add('mountain',-42,-58);add('mountain',42,-56);add('mountain',43,22);add('mountain',-44,24);
 add('hall',23,-49);add('ferris',-41,-10);add('church',27,-16,{rot:0});add('church',6,20,{rot:PI});
 const big=add('bigtree',-26,4);
 const cs=add('castle',0,-52);
 for(let i=0;i<6;i++){const a=i/6*PI*2;add('tower',cos(a)*8,-50+sin(a)*6)}
 // 住宅区：房子成排 + 车 + 雪人 + 小精灵
 for(let r=0;r<4;r++)for(let c=0;c<4;c++){const x=15+c*7.2+(r%2)*1.5,z=-9+r*7;if(!occupied(x,z,2.5))add('house',x,z,{rot:r%2?PI:0})}
 for(let i=0;i<7;i++)add('car',14+i*4.2,(i%2?-5.5:9.2),{rot:i%2?PI/2:-PI/2});
 scatter('snowman',6,26,2,14);scatter('elf',8,26,2,13);scatter('gift',8,26,2,14);scatter('sled',3,26,2,14);
 // 集市：摊位围着大树
 for(let i=0;i<10;i++){const a=i/10*PI*2;const x=-26+cos(a)*8.5,z=4+sin(a)*8.5;add('stall',x,z,{rot:-a+PI/2})}
 scatter('balloon',14,-26,4,12);scatter('thief',7,-26,4,12);scatter('gift',8,-26,4,12);scatter('candy',12,-26,4,13);scatter('sack',3,-26,4,13);
 // 冰湖：冰洞冒鱼 + 企鹅 + 雪人
 const holes=[];for(let i=0;i<10;i++){const a=i/10*PI*2+R()*.3,d=4+R()*6;const h={x:-23+cos(a)*d,z:-30+sin(a)*d};holes.push(h);add('fish',h.x,h.z,{hole:1,cycle:3+R()*1.5})}
 scatter('penguin',8,-23,-30,10);scatter('snowman',4,-23,-30,12);scatter('sled',3,-23,-30,12);
 // 工厂：传送带上的玩具 + 机器
 const belts=[{z:-35,v:2.4},{z:-30,v:-2.8},{z:-25,v:2.0}];
 for(const b of belts)for(let k=0;k<6;k++)add(['duck','robot','teddy'][k%3],13+k*3.4,b.z,{belt:b});
 for(let i=0;i<4;i++)add('machine',13+i*6.5,-40);for(let i=0;i<3;i++)add('machine',35,-37+i*6);
 scatter('gift',6,23,-30,12);scatter('sack',3,23,-30,13);
 // 糖果城堡周边
 scatter('gumdrop',14,0,-48,13);scatter('candy',12,0,-48,13);scatter('gift',6,0,-48,12);
 // 仓库附近的小东西（开局吃起来的）
 scatter('candy',22,0,6,16);scatter('balloon',8,0,8,14);scatter('gift',8,0,6,16);scatter('duck',6,4,10,12);
 // 森林 + 野外
 for(let i=0;i<70;i++){let x,z,t=0;do{x=BX[0]+3+R()*(BX[1]-BX[0]-6);z=BZ[0]+3+R()*(BZ[1]-BZ[0]-6);t++}while(t<40&&(D.some(d=>d.id!=='base'&&hypot(d.x-x,d.z-z)<d.r+2)||occupied(x,z,1.6)));if(t<40)add('pine',x,z)}
 scatter('reindeer',6,0,-20,22);scatter('snowman',8,0,14,16);scatter('reindeer',3,30,18,10);scatter('car',4,-8,18,10);
 for(const d of D){if(d.id==='base')continue;const L=hypot(d.x,d.z);for(let k=1;k<5;k++){const u=k/5;for(const sd of [-1,1]){const nx=-d.z/L,nz=d.x/L;const x=d.x*u+nx*2.4*sd,z=d.z*u+nz*2.4*sd;if(!occupied(x,z,.5))add('lamp',x,z)}}}
 scatter('bench',6,26,2,14);scatter('bench',5,-26,4,12);scatter('bench',3,0,10,10);scatter('mailbox',8,26,2,14);scatter('mailbox',3,0,8,10);
 const respawn=['candy','balloon','gift','candy','duck','gumdrop'];
 // 不能抓的建筑（飞行高度、绕行用）
 s.solids=[{x:0,z:-2.6,r:4,h:8.2},{x:23,z:-40.6,r:0,h:0}];
 s.holes=holes;s.belts=belts;s.districts=D;

 function within(o,dt=0){return !o.gone&&(!o.hole||(((o.ph+dt)%o.cycle)/o.cycle)<.5)}
 function targetable(o){return within(o)&&(!o.hole||(o.ph%o.cycle)/o.cycle>.004&&within(o,.35))}
 // Conveyor endpoints stop before the rotated machine housings.
 for(const b of belts)b.blockers=s.objs.filter(o=>o.type==='machine'&&abs(o.z-b.z)<3.1&&o.x>32);
 function moveBelt(o,dt){
  const b=o.belt,end=b.blockers.some(m=>!m.gone)?31.9:36;
  o.x+=b.v*dt;
  if(o.x>end)o.x=10;
  if(o.x<10)o.x=end;
 }
 function drop(){
  if(s.phase!=='play'||s.claw!=='fly')return false;
  s.claw='drop';s.cT=0;s.vx=s.vz=0;emit('drop');return true;
 }
 function doGrab(){
  const R0=clawR();const near=s.objs.filter(o=>within(o)&&hypot(o.x-s.x,o.z-s.z)<R0+o.r*.6);
  if(!near.length){emit('empty');return}
  const ok=near.filter(o=>o.w<=s.lv),heavy=near.filter(o=>o.w>s.lv);
  const room=cap()-s.load;
  let take=[];
  const bigOk=ok.filter(o=>o.w>=4).sort((a,b)=>b.v-a.v);
  const bigFit=bigOk.filter(o=>o.w<=room);
  if(bigFit.length)take=[bigFit[0]];
  else{let r=room;for(const o of ok.filter(o=>o.w<4).sort((a,b)=>b.v-a.v)){if(o.w<=r){take.push(o);r-=o.w}}if(!take.length&&ok.length){emit('full');return}}
  if(!take.length&&heavy.length){const h=heavy.sort((a,b)=>a.w-b.w)[0];emit('heavy',{o:h,need:h.w});return}
  for(const o of take){o.gone=true;o.held=true}
  s.grab=take;emit('grab',{items:take});
 }
 function finishLift(){
  const items=s.grab;s.grab=[];
  for(const o of items){o.held=false;s.cargo.push(o);s.load+=o.w;s.xp+=o.v;s.caught++;if(!s.biggest||o.w>s.biggest.w||(o.w===s.biggest.w&&o.v>s.biggest.v))s.biggest=o}
  const nl=lvFor(s.xp);
  emit('stow',{items,load:s.load,cap:cap()});
  if(nl>s.lv){s.lv=nl;emit('level',{lv:nl,unlock:LV_NEW[nl]})}
 }
 function deliver(final){
  if(!s.cargo.length)return;
  const n=s.cargo.length,sum=s.cargo.reduce((a,o)=>a+o.v,0);
  const pay=Math.round(sum*(1+min(.5,n*.02))*(final?.5:1));
  s.gold+=pay;s.delivers++;
  emit('deliver',{n,pay,items:s.cargo.slice(),final:!!final});
  s.cargo=[];s.load=0;
 }
 const api={s,cfg,ev,O,XP_AT,D,clawR,cap,lvFor,
  drop,targetable,moveBelt,
  setMove(dx,dz){if(s.claw!=='fly'){s.vx=s.vz=0;return}const l=hypot(dx,dz);if(l>1){dx/=l;dz/=l}s.vx=dx*cfg.speed;s.vz=dz*cfg.speed},
  step(dt){
   if(s.phase!=='play')return;
   s.t+=dt;s.time-=dt;
   // 物件动起来
   let alive=0;const bigs=s.objs.filter(b=>!b.gone&&b.r>=.95&&!b.vx&&!b.vz).concat([{x:0,z:-2.6,r:4.2}]);
   for(const o of s.objs){if(o.gone)continue;alive++;o.ph+=dt;
    if(o.belt){moveBelt(o,dt);continue}
    if(o.vx||o.vz){o.x+=o.vx*dt;o.z+=o.vz*dt;const hm=o.home;
     if(hm&&hypot(o.x-hm.x,o.z-hm.z)>hm.r){const a=Math.atan2(hm.z-o.z,hm.x-o.x)+(RR()-.5)*1.2,sp=hypot(o.vx,o.vz);o.vx=cos(a)*sp;o.vz=sin(a)*sp}
     if(RR()<dt*.3){const a=RR()*6.28,sp=hypot(o.vx,o.vz);o.vx=cos(a)*sp;o.vz=sin(a)*sp}
     // 绕开房子、树、摊位等大件和仓库：撞上就沿法线推出去并转向
     for(const b of bigs){if(b.gone||b===o)continue;const dx=o.x-b.x,dz=o.z-b.z,need=b.r+o.r+.2;if(dx*dx+dz*dz>=need*need)continue;const d=hypot(dx,dz)||.01,nx=dx/d,nz=dz/d;o.x=b.x+nx*need;o.z=b.z+nz*need;const vn=o.vx*nx+o.vz*nz;if(vn<0){o.vx-=2*vn*nx;o.vz-=2*vn*nz}}
     o.x=max(BX[0]+1,min(BX[1]-1,o.x));o.z=max(BZ[0]+1,min(BZ[1]-1,o.z))}
   }
   // 小东西慢慢补
   if(RR()<dt*1.2){const d=D[1+floor(RR()*5)];const type=respawn[floor(RR()*respawn.length)];const a=RR()*6.28,r=RR()*d.r;const x=d.x+cos(a)*r,z=d.z+sin(a)*r;if(!occupied(x,z,.6)){const o=add(type,x,z,{home:{x:d.x,z:d.z,r:d.r}});emit('spawn',{o})}}
   if(s.claw==='fly'){
    s.x=max(BX[0],min(BX[1],s.x+s.vx*dt));s.z=max(BZ[0],min(BZ[1],s.z+s.vz*dt));
    if(hypot(s.x,s.z)<4.2&&s.cargo.length)deliver(false);
   }else if(s.claw==='drop'){s.cT+=dt;if(s.cT>=.32){s.claw='lift';s.cT=0;doGrab()}}
   else if(s.claw==='lift'){s.cT+=dt;const w=s.grab.reduce((a,o)=>max(a,o.w),0);const dur=.32+w*.07+(w>=7?(w-6)*.28:0);if(s.cT>=dur){if(s.grab.length)finishLift();s.claw='fly';s.cT=0}}
   if(s.time<=0&&s.claw==='fly'){s.time=0;deliver(true);s.phase='over';emit('over',{gold:s.gold})}
  },
  liftDur(){const w=s.grab.reduce((a,o)=>max(a,o.w),0);return .32+w*.07+(w>=7?(w-6)*.28:0)}
 };
 return api;
}
const api={O,XP_AT,LV_NEW,NIGHT,D,BX,BZ,UPG,UPG_IDS,MAXLV,create,lvFor,
 STARS:[1200,3000,6000],
 coinsFor:(gold,stars)=>Math.round(gold/40)+stars*15};
if(typeof module!=='undefined')module.exports=api;else root.TownRules=api;
})(typeof window!=='undefined'?window:globalThis);

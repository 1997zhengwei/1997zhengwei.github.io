'use strict';
// 圣诞一巴掌抢豪车 v4 · 主循环
// 玩法：路上的车大多有 NPC 司机 —— 付钱买，或者一巴掌把司机扇下车直接抢；开回自家玻璃车行赚钱；
// 稀有车入场 = 全街抢车赛；对手会来偷你家的车，追上去扇回来，车会自己开回家。
const T=THREE,PI=Math.PI,TAU=PI*2,rand=Math.random;
const D=window.SC_DATA,C3=window.SC_CARS3D,W3=window.SC_WORLD3D,SFX=window.SC_AUDIO,IC=window.SC_ICONS;
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const angDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const DEV=/[?&]dev\b/.test(location.search);

// ---------- 存档（沿用 v3 存档键，老玩家进度保留） ----------
const SAVE_KEY='santa-slap-steal-v1';
let SAVE={
 cash:450,floors:1,prestige:0,gear:['slap'],glove:'slap',paints:[],
 index:{},slots:[],spinCd:0,freeT:0,freeClaimed:false,tut:0,guide:null,muted:false,traps:{bear:0,banana:0}
};
if(!/[?&]fresh\b/.test(location.search)){try{Object.assign(SAVE,JSON.parse(localStorage.getItem(SAVE_KEY)))}catch{}}
if(!Array.isArray(SAVE.gear))SAVE.gear=['slap'];
if(!Array.isArray(SAVE.paints))SAVE.paints=[];
if(!SAVE.index)SAVE.index={};
if(!SAVE.traps)SAVE.traps={bear:0,banana:0};
if(SAVE.guide==null)SAVE.guide=(SAVE.slots&&SAVE.slots.some(Boolean))?4:0; // 老存档直接跳过新手引导
SFX.setMuted(SAVE.muted);
const NOSAVE=/[?&]fresh\b/.test(location.search);
function saveNow(){if(NOSAVE||GAME.headless)return;try{localStorage.setItem(SAVE_KEY,JSON.stringify(SAVE))}catch{}}

// ---------- 渲染器与光照（暖主光 / 冷补光 / 冷轮廓光） ----------
const canvas=$('world');
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setClearColor(0x22346a);
const scene=new T.Scene();
scene.fog=new T.Fog(0x8ea2e0,46,160);
const cam=new T.PerspectiveCamera(62,1,.3,420);
const hemi=new T.HemisphereLight(0xa8c2ff,0x6c5a94,.72);scene.add(hemi);
const sun=new T.DirectionalLight(0xffd4a4,1.02);sun.position.set(42,72,38);scene.add(sun);
const rim=new T.DirectionalLight(0x8fb4ff,.42);rim.position.set(-50,26,-60);scene.add(rim);
const warmFill=new T.PointLight(0xffb448,.5,52,1.5);warmFill.position.set(28,15,0);scene.add(warmFill);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:5,far:185});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.032;
scene.add(sun.target);
const W=W3.buildWorld(scene);
const {BASES,STALLS,FLOOR_Y,NFLOORS,SLOTS_PER_FLOOR,boardSign,aurora,centerTree,snowGeo,flakes}=W;

// ---------- 核心状态 ----------
const GAME={
 t:0,cars:[],actors:[],player:null,bots:[],traps:[],fx:[],npcs:[],
 spawnT:.6,uid:1,next:{4:90,5:220,6:420,7:840},
 paintStock:[],paintT:0,mult2T:0,hitstop:0,slowT:0,shake:0,fovKick:0,
 camYaw:-1.52,camPitch:.2,camDist:11.9,
 combo:0,comboT:0,race:null,tutorT:1.6,raidCd:D.RAID_FIRST,guideT:0,
 headless:false,auto:false,
 stats:{firstCar:null,firstUp:null,thefts:[],recovered:0,lostCars:0,jacks:0,buys:0,races:0,raceWin:0,raceLose:0,npcCatch:0,steals:0}
};
function playerMult(){return (1+SAVE.prestige*.3)*(GAME.mult2T>0?2:1)}
function multOf(base){return base&&base.owner===GAME.player?playerMult():1}
function lockDur(base){return D.LOCK_TIME+(base.owner===GAME.player?SAVE.prestige*10:0)}
function baseCap(base){return base.floors*SLOTS_PER_FLOOR}
function freeSlot(base){const n=baseCap(base);for(let i=0;i<n;i++)if(!base.slots[i])return i;return -1}
function baseIncome(base){let v=0;for(const c of base.slots)if(c&&c.state==='parked'&&c.base===base)v+=D.carIncome(c);return Math.round(v*multOf(base))}
function baseValue(base){let v=0;for(const c of base.slots)if(c&&c.base===base)v+=D.carValue(c);return v}
function jackCap(a){return (D.GEAR[a.glove]||D.GEAR.slap).jack||1}
function canJack(a,c){return a.isBot||c.race||c.def.rar<=jackCap(a)}
function parkedCount(base){return base.slots.filter(c=>c&&c.state==='parked'&&c.base===base).length}

// ---------- 车顶价签 ----------
function makeCarLabel(c){
 const cv=document.createElement('canvas');cv.width=320;cv.height=112;
 const g=cv.getContext('2d');
 const tex=new T.CanvasTexture(cv);
 const sp=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false}));
 sp.scale.set(5.4,1.9,1);scene.add(sp);
 const redraw=()=>{
  const rar=D.RARITY[c.def.rar];
  g.clearRect(0,0,320,112);
  g.fillStyle='rgba(14,22,42,.88)';g.beginPath();g.roundRect(6,6,308,100,20);g.fill();
  g.strokeStyle=rar.col;g.lineWidth=6;g.stroke();
  g.textAlign='center';g.textBaseline='middle';
  g.font='900 24px "Microsoft YaHei",sans-serif';g.fillStyle=rar.col;
  g.fillText(rar.name+(c.paint?' · '+D.PAINT_BY[c.paint].name:''),160,28);
  g.font='900 28px "Microsoft YaHei",sans-serif';g.fillStyle='#ffffff';
  g.fillText(c.def.name,160,60);
  g.font='900 25px Arial,"Microsoft YaHei",sans-serif';g.fillStyle='#ffe258';
  const own=c.state==='parked';
  g.fillText(own?('+'+D.fmtMoney(D.carIncome(c))+'/秒'):(D.fmtMoney(c.def.price)+'  ·  +'+D.fmtMoney(c.def.inc)+'/秒'),160,89);
  tex.needsUpdate=true;
 };
 redraw();
 return {sp,redraw};
}

function makeCar(def,paint=null){
 const mesh=C3.buildCarMesh(def,paint);scene.add(mesh);
 const c={
  uid:GAME.uid++,def,paint,mesh,state:'road',x:0,y:0,z:0,yaw:0,spd:0,baseSpd:11,lane:1,
  base:null,slot:-1,claim:null,driver:null,pending:0,slipT:0,leftT:0,graceT:0,hotT:0,
  spin:0,label:null,dead:false,npc:null,npcSeed:0,race:false,tutor:false,pillar:null,coinT:rand()*2
 };
 c.label=makeCarLabel(c);
 GAME.cars.push(c);return c;
}
function seatNpc(c,seed=Math.floor(rand()*99)){
 if(c.npc)return;
 const d=C3.buildDriver(seed);c.npcSeed=seed;
 const b=c.def.body,tall=b==='bus'||b==='van';
 d.position.set(0,tall?1.35:b==='f1'||b==='sleigh'?.75:b==='hover'?.9:.95,tall?1.2:-.2);
 d.scale.setScalar(tall?.8:.72);
 c.mesh.add(d);c.npc=d;
}
function removeSeatNpc(c){if(c.npc){c.mesh.remove(c.npc);c.npc=null}}
const beamTex=(()=>{const cv=document.createElement('canvas');cv.width=4;cv.height=128;const g=cv.getContext('2d');const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.6,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,1)');g.fillStyle=gr;g.fillRect(0,0,4,128);return new T.CanvasTexture(cv)})();
function setPillar(c,on){
 if(on&&!c.pillar){
  const col=new T.Color(D.RARITY[c.def.rar].col);
  const g=new T.Group();
  const beam=new T.Mesh(new T.CylinderGeometry(1.3,2.6,46,18,1,true),new T.MeshBasicMaterial({color:col,map:beamTex,transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}));
  beam.position.y=23;g.add(beam);
  const ring=new T.Mesh(new T.RingGeometry(2.6,3.4,32),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
  ring.rotation.x=-PI/2;ring.position.y=.25;g.add(ring);
  g.userData={beam,ring};
  c.mesh.add(g);c.pillar=g;
 }else if(!on&&c.pillar){c.mesh.remove(c.pillar);c.pillar=null}
}

function parkCar(c,base,slot){
 if(base.owner!==GAME.player)c.jackedByPlayer=false;
 const sp=base.slotPos[slot];
 c.state='parked';c.base=base;c.slot=slot;base.slots[slot]=c;
 c.claim=null;c.driver=null;c.spd=0;c.slipT=0;c.hotT=0;c.tutor=false;
 c.x=sp.x;c.y=sp.y;c.z=sp.z;c.yaw=sp.yaw;
 removeSeatNpc(c);setPillar(c,false);c.race=false;
 if(base.owner===GAME.player){SAVE.index[c.def.id]=1;syncSaveSlots()}
 c.label.redraw();
}
function syncSaveSlots(){
 const b=GAME.player?.base;if(!b)return;
 SAVE.slots=b.slots.map(c=>c&&c.base===b&&!c.dead?{id:c.def.id,p:c.paint||null,m:c.pending||0}:null);
 SAVE.cash=GAME.player.cash;SAVE.floors=b.floors;
 saveNow();
}

// ---------- 3D 指引：头顶回家箭头 / 目标箭头 / 地面回家箭头 ----------
const homeArrow=new T.Group();scene.add(homeArrow);
C3.part(homeArrow,'cone',C3.glowMat(0x2eff7a),0,0,1.1,.55,1.2,.55,PI/2,0,0);
C3.part(homeArrow,'box',C3.glowMat(0x2eff7a),0,0,.1,.32,.24,.95);
homeArrow.visible=false;
const chevGeo=(()=>{const s=new T.Shape();s.moveTo(-1.3,-.6);s.lineTo(0,.7);s.lineTo(1.3,-.6);s.lineTo(1.3,-1.4);s.lineTo(0,-.1);s.lineTo(-1.3,-1.4);s.closePath();const g=new T.ShapeGeometry(s);g.rotateX(-PI/2);return g})();
const chevMat=new T.MeshBasicMaterial({color:0x3cff8a,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide});
const chevrons=[];for(let i=0;i<8;i++){const m=new T.Mesh(chevGeo,chevMat);m.visible=false;scene.add(m);chevrons.push(m)}
const goalArrow=new T.Group();scene.add(goalArrow);
C3.part(goalArrow,'cone',C3.glowMat(0xffe14a),0,0,0,.9,1.6,.9,PI,0,0);
C3.part(goalArrow,'cyl',C3.glowMat(0xffe14a),0,1.4,0,.35,1.4,.35);
goalArrow.visible=false;

// ---------- 软光贴图（拖尾 / 金币 / 闪光） ----------
const softTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.4,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)})();
const coinTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
 const r=g.createRadialGradient(24,22,2,32,32,28);r.addColorStop(0,'#fffbd0');r.addColorStop(.55,'#ffc820');r.addColorStop(1,'#a86a06');
 g.fillStyle=r;g.beginPath();g.arc(32,32,27,0,TAU);g.fill();g.strokeStyle='#7a4a00';g.lineWidth=4;g.stroke();
 g.fillStyle='#8a5200';g.font='900 32px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('$',32,34);return new T.CanvasTexture(c)})();
const trailMats={};
function trailMat(col){return trailMats[col]||(trailMats[col]=new T.SpriteMaterial({map:softTex,color:col,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))}
const coinMat=new T.SpriteMaterial({map:coinTex,transparent:true,depthWrite:false});

// ---------- 角色 ----------
function createActor(name,base,styleIdx,isBot){
 const mesh=C3.buildActorMesh(styleIdx,isBot?'slap':SAVE.glove);scene.add(mesh);
 const a={
  name,base,isBot,styleIdx,mesh,
  x:base.driveIn.x+(isBot?0:6.35),y:0,z:base.driveIn.z,vx:0,vy:0,vz:0,yaw:base.dir>0?PI/2:-PI/2,
  cash:isBot?(600+styleIdx*350):SAVE.cash,
  mode:'walk',car:null,glove:isBot?'slap':SAVE.glove,
  slapCd:0,slapAnim:0,stunT:0,trapT:0,walkT:0,liftCd:0,onStall:null,jackCd:0,trailT:0,
  ai:{state:'roam',t:1+rand()*2,tx:0,tz:0,targetCar:null,delay:0,windup:0}
 };
 base.owner=a;GAME.actors.push(a);return a;
}
const P=createActor('你',BASES[0],0,false);
GAME.player=P;
P.base.floors=SAVE.floors;
if(SAVE.slots.length){
 SAVE.slots.forEach((it,i)=>{
  if(!it||!D.CAR_BY[it.id]||i>=baseCap(P.base))return;
  const c=makeCar(D.CAR_BY[it.id],it.p);c.pending=it.m||0;parkCar(c,P.base,i);
 });
}
for(let i=0;i<5;i++){
 const bot=createActor(D.BOT_NAMES[i],BASES[i+1],i+1,true);
 GAME.bots.push(bot);
 const starters=[['taxi','candy500'],['cocoa','tofu'],['pickup','muscle','sleigh1'],['candy500','police'],['mini','icecream','supra']][i];
 starters.forEach((cid,si)=>{const c=makeCar(D.CAR_BY[cid],si===2?'ice':null);parkCar(c,bot.base,si)});
}

// ---------- 车行外观：名牌 / 皇冠 / 镇店之宝聚光 / 金币堆 ----------
const crownGeoT=new T.TorusGeometry(1,.22,8,22);crownGeoT.rotateX(PI/2);
for(const b of BASES){
 const neonCss='#'+b.neon.toString(16).padStart(6,'0');
 const cv=document.createElement('canvas');cv.width=512;cv.height=150;
 const g=cv.getContext('2d');const tex=new T.CanvasTexture(cv);
 const sp=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false,transparent:true}));
 sp.position.set(b.door.x+b.dir*1.6,11.4,b.z);sp.scale.set(10,2.93,1);scene.add(sp);
 b.plate={sp,tex,key:'',draw(rank,best){
  g.clearRect(0,0,512,150);
  g.shadowColor=neonCss;g.shadowBlur=18;
  g.fillStyle='rgba(12,20,42,.9)';g.beginPath();g.roundRect(14,14,484,122,30);g.fill();
  g.strokeStyle=neonCss;g.lineWidth=7;g.stroke();g.shadowBlur=0;
  g.textAlign='center';g.textBaseline='middle';
  const me=b.owner===P;
  g.font='900 54px "Microsoft YaHei",sans-serif';g.fillStyle=me?'#7dffb0':'#ffffff';
  const crown=rank<3?['👑','🥈','🥉'][rank]+' ':'';
  g.fillText(crown+(me?'我的车行':b.owner.name),256,62);
  g.font='900 28px "Microsoft YaHei",sans-serif';g.fillStyle=best?D.RARITY[best.def.rar].col:'#9fb2d8';
  g.fillText(best?('镇店 · '+best.def.name):'空空如也',256,110);
  tex.needsUpdate=true;
 }};
 // 屋顶皇冠（富豪榜前三）
 const cr=new T.Group();cr.position.set(b.x+b.dir*4,b.roofY+5.4,b.z);cr.scale.setScalar(2.6);scene.add(cr);
 const crM=C3.goldMat();
 cr.add(new T.Mesh(crownGeoT,crM));
 for(let k=0;k<5;k++){const a=k*TAU/5;C3.part(cr,'cone',crM,Math.sin(a)*.95,.7,Math.cos(a)*.95,.26,1.0,.26);C3.part(cr,'ball',C3.glowMat([0xff3050,0x38c8ff,0x3cff8a,0xffe14a,0xb84cff][k]),Math.sin(a)*.95,1.3,Math.cos(a)*.95,.16,.16,.16)}
 Winter.halo(cr,0,.6,0,0xffd860,5.5,.55);
 cr.visible=false;b.crown=cr;
 // 镇店之宝聚光（最贵的那辆车头顶一束光）
 const spot=new T.Group();
 const cone=new T.Mesh(new T.CylinderGeometry(.5,3.6,9.5,20,1,true),new T.MeshBasicMaterial({color:b.neon,transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
 cone.position.y=4.9;spot.add(cone);
 Winter.halo(spot,0,.4,0,b.neon,6.5,.5);
 spot.visible=false;scene.add(spot);b.spot=spot;
}
// 玩家展位金币堆（收益攒着没领时一枚枚摞起来）
const coinGeo=new T.CylinderGeometry(.42,.42,.13,16);
const coinM=C3.goldMat();
const coinStacks=P.base.slotPos.map(sp=>{
 const g=new T.Group();g.position.set(sp.padX,sp.padY+.48,sp.padZ);scene.add(g);
 for(let i=0;i<9;i++){const m=new T.Mesh(coinGeo,coinM);m.position.set((i%2)*.08-.04,i*.14,(i%3)*.05);m.rotation.y=i;m.visible=false;g.add(m)}
 g.userData.n=0;return g;
});

// ---------- 雪地闪光（一闪一闪的冰晶） ----------
(function addSparkle(){
 const N=1400,pos=new Float32Array(N*3),ph=new Float32Array(N);
 for(let i=0;i<N;i++){
  let x,z;do{x=(rand()-.5)*170+10;z=(rand()-.5)*176}while(Math.abs(x)<10.5);
  pos[i*3]=x;pos[i*3+1]=.2+rand()*.15;pos[i*3+2]=z;ph[i]=rand()*TAU;
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('ph',new T.BufferAttribute(ph,1));
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:C3.CAR_UNI.time},
  vertexShader:'attribute float ph;uniform float time;varying float a;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);a=pow(max(0.,sin(time*2.2+ph*7.)),18.);gl_PointSize=(2.+a*9.)*(60./-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying float a;void main(){vec2 p=gl_PointCoord-.5;float d=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y)*2.2)+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x)*2.2);d+=max(0.,1.-length(p)*4.);gl_FragColor=vec4(vec3(.85,.95,1.),clamp(d,0.,1.)*a);}'});
 const pts=new T.Points(g,m);pts.frustumCulled=false;scene.add(pts);
})();

// ---------- 车行外观每帧刷新 ----------
function updateBaseVisuals(dt){
 for(const b of BASES){
  if(b.lockT>0){
   b.lockT=Math.max(0,b.lockT-dt);
   if(b.lockT===0&&b.owner===P){toast('护盾到期','warn',1.6);SFX.lock(false)}
  }
  b.laserGroup.visible=b.lockT>0;
  b.floorSigns.forEach((fs,i)=>{fs.mesh.visible=(i+2)>b.floors});
  const val=baseValue(b),lockSec=Math.ceil(b.lockT);
  const key=val+':'+(lockSec>0?1:0)+':'+b.floors;
  if(b.lastKey!==key){b.lastKey=key;b.sign.redraw(b.owner===P?'我的圣诞车行':(b.owner.name+'的车行'),val,b.lockT>0)}
  if(b.lastLockSec!==lockSec){b.lastLockSec=lockSec;b.lockLabel.redraw(lockSec);b.lockPadM.material=C3.glowMat(lockSec>0?0x2ce878:0xff3448)}
  if(b.crown.visible){b.crown.rotation.y+=dt*.8;b.crown.position.y=b.roofY+5.4+Math.sin(GAME.t*2+b.idx)*.35}
  const pd=Math.hypot(b.door.x-P.x,b.z-P.z);b.plate.sp.visible=pd>16&&pd<85;
 }
}
function refreshBaseBadges(){
 const rank=[...GAME.actors].sort((x,y)=>(y.cash+baseValue(y.base))-(x.cash+baseValue(x.base)));
 GAME.rank=rank;
 for(const b of BASES){
  const r=rank.indexOf(b.owner);
  let best=null;for(const c of b.slots)if(c&&c.base===b&&c.state==='parked'&&(!best||D.carValue(c)>D.carValue(best)))best=c;
  const key=r+':'+(best?best.uid:0);
  if(b.plate.key!==key){b.plate.key=key;b.plate.draw(r,best)}
  b.crown.visible=r<3&&baseValue(b)>0;
  b.crown.children[0].material=r===0?C3.goldMat():C3.std(r===1?0xdfe8f4:0xd88a4a,.25,.8);
  b.spot.visible=!!best;
  if(best)b.spot.position.set(best.x,best.y-.4,best.z);
 }
}

// ---------- 特效 ----------
const shockGeo=new T.RingGeometry(.6,1.3,28);
function spawnShock(x,y,z,col=0xffe048,maxR=5.2,vertical=false){
 const g=vertical?shockGeo:shockGeo.clone().rotateX(-PI/2);
 const m=new T.Mesh(g,new T.MeshBasicMaterial({color:col,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
 m.position.set(x,y+.3,z);if(vertical)m.lookAt(cam.position);scene.add(m);
 GAME.fx.push({m,t:0,dur:vertical?.28:.4,kind:'shock',maxR,own:!vertical});
}
function spawnBurst(x,y,z,col=0xffe048,n=16,spd=14){
 for(let i=0;i<n;i++){
  const m=C3.part(scene,i%3?'box':'ball',C3.glowMat(i%2?col:0xffffff),x,y,z,.24,.24,.24);
  GAME.fx.push({m,t:0,dur:.55+rand()*.35,kind:'spark',vx:(rand()-.5)*spd,vy:5+rand()*spd*.6,vz:(rand()-.5)*spd});
 }
}
function spawnSnow(x,y,z,n=22){
 for(let i=0;i<n;i++){
  const m=C3.part(scene,'ball',C3.glowMat(0xf4faff),x,y,z,.2+rand()*.2,.2+rand()*.2,.2+rand()*.2);
  const a=rand()*TAU,s=5+rand()*9;
  GAME.fx.push({m,t:0,dur:.7+rand()*.4,kind:'spark',vx:Math.cos(a)*s,vy:3+rand()*8,vz:Math.sin(a)*s});
 }
}
function spawnPuff(x,y,z,col,size=1.6,dur=.45){
 if(GAME.headless)return;
 const s=new T.Sprite(trailMat(col));s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s);
 GAME.fx.push({m:s,t:0,dur,kind:'puff',size});
}
function spawnCoinSprite(x,y,z){
 const s=new T.Sprite(coinMat);s.position.set(x,y,z);s.scale.setScalar(.9);scene.add(s);
 GAME.fx.push({m:s,t:0,dur:1.1,kind:'coin',y0:y});
}

// 屏幕坐标
const _v=new T.Vector3();
function toScreen(x,y,z){
 _v.set(x,y,z).project(cam);
 return {x:(_v.x+1)/2*innerWidth,y:(1-_v.y)/2*innerHeight,behind:_v.z>1,on:_v.z<1&&Math.abs(_v.x)<1&&Math.abs(_v.y)<1};
}
// 飘字
function popScreen(sx,sy,text,cls=''){
 if(GAME.headless)return;
 const el=document.createElement('div');el.className='pop '+cls;el.textContent=text;
 el.style.left=sx+'px';el.style.top=sy+'px';$('fx').append(el);
 setTimeout(()=>el.remove(),cls.includes('total')?1500:cls.includes('big')||cls.includes('warn')?1300:1000);
}
function popAt(x,y,z,text,cls=''){
 if(GAME.headless)return;
 cam.updateMatrixWorld();const s=toScreen(x,y,z);
 if(s.behind)return popScreen(innerWidth/2,innerHeight*.4,text,cls);
 popScreen(clamp(s.x,70,innerWidth-70),clamp(s.y,150,innerHeight-170),text,cls);
}
function walletPos(){const r=$('wallet').getBoundingClientRect();return {x:r.left+24,y:r.top+18}}
function bumpWallet(){const w=$('wallet');w.classList.remove('bump');void w.offsetWidth;w.classList.add('bump')}
// 金币雨：从每辆车飞向钱包，叮叮叮音高一路往上
function coinRain(sources,total){
 if(GAME.headless)return;
 cam.updateMatrixWorld();
 const wp=walletPos();
 const n=clamp(Math.round(6+Math.log10(Math.max(10,total))*3),8,22);
 let k=0;
 for(let i=0;i<n;i++){
  const src=sources.length?sources[i%sources.length]:null;
  let sx=innerWidth/2,sy=innerHeight*.55;
  if(src){const s=toScreen(src.x,src.y+2.4,src.z);if(!s.behind){sx=clamp(s.x,20,innerWidth-20);sy=clamp(s.y,90,innerHeight-60)}}
  sx+=(rand()-.5)*40;sy+=(rand()-.5)*30;
  const el=document.createElement('div');el.className='flycoin';
  el.style.transform=`translate(${sx}px,${sy}px) scale(.4)`;$('fx').append(el);
  const delay=60+i*55;
  setTimeout(()=>{el.style.transform=`translate(${sx}px,${sy-50}px) scale(1.15)`},delay*.4);
  setTimeout(()=>{el.style.transform=`translate(${wp.x}px,${wp.y}px) scale(.55)`;el.style.opacity='.5'},delay+140);
  setTimeout(()=>{el.remove();SFX.coin(k++);bumpWallet()},delay+760);
 }
 setTimeout(()=>{popScreen(innerWidth/2,innerHeight*.34,'+'+D.fmtMoney(total),'total');SFX.buy()},60+n*55+820);
 for(const s of sources)spawnBurst(s.x,s.y+2.2,s.z,0xffd23a,8,9);
}
// 横幅
let bannerT=0;
function banner(html,cls='',dur=2.6){
 if(GAME.headless)return;
 const b=$('banner');b.innerHTML=html;b.className='on '+cls;bannerT=dur;
}
// 红色边框闪
let vignT=0;
function flashRed(d=1.4){vignT=d}

// ---------- 公路刷车 ----------
function pickRarity(){
 for(const r of [7,6,5,4]){if(GAME.t>=GAME.next[r]){GAME.next[r]=GAME.t+D.GUARANTEE[r];return {r,announce:true}}}
 const sum=D.RARITY.reduce((a,b)=>a+b.w,0);
 let x=rand()*sum;
 for(let i=0;i<D.RARITY.length;i++){x-=D.RARITY[i].w;if(x<=0)return {r:i,announce:i>=3}}
 return {r:0,announce:false};
}
function spawnRoadCar(forceDef=null,opts={}){
 let def=forceDef,announce=false;
 if(!def){
  const pr=pickRarity();
  announce=pr.r>=2&&GAME.t-(GAME.lastRace??-99)>D.RACE_GAP&&(pr.r<=jackCap(GAME.player)+1||GAME.player.cash>=D.CARS.filter(c=>c.rar===pr.r)[0].price);
  const pool=D.CARS.filter(c=>c.rar===pr.r);
  def=pool[Math.floor(rand()*pool.length)]||D.CARS[0];
 }
 const lane=opts.lane||(rand()<.5?1:-1);
 const c=makeCar(def);
 c.state='road';c.lane=lane;
 c.x=lane*4.4;c.z=opts.z??(lane>0?-86:86);c.y=.08;c.yaw=lane>0?0:PI;
 c.baseSpd=opts.spd||(9.5+rand()*3.5);c.spd=c.baseSpd;
 seatNpc(c);
 if(announce&&!GAME.race&&GAME.t>8)startRace(c);
 else if(def.rar>=2)setPillar(c,true);
 return c;
}
for(let i=0;i<7;i++){
 const def=D.CARS[i%8];const lane=i%2?-1:1;
 spawnRoadCar(def,{lane,z:-54+i*18+(i===3?1:0),spd:10.5});
}

// ---------- 稀有车 = 全街抢车赛 ----------
// Photograph the actual model once, without turning the player's camera.
function racePortrait(c){
 const card=$('portrait');
 if(!card||GAME.headless)return;
 const stage=new T.Scene(),lens=new T.PerspectiveCamera(32,1.8,.1,100);
 stage.background=new T.Color(0xffd65a);
 const model=c.mesh.userData.close.clone();model.visible=true;model.position.set(0,0,0);model.rotation.set(0,0,0);
 stage.add(model,new T.HemisphereLight(0xffffff,0xffedcc,1.45));
 const key=new T.DirectionalLight(0xffffff,1.6);key.position.set(4,7,3);stage.add(key);
 const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3());
 model.position.sub(box.getCenter(new T.Vector3()));
 lens.position.set(1,.52,1.18).normalize().multiplyScalar(Math.max(size.z*1.55,size.y*2.9,size.x*2));
 lens.lookAt(0,0,0);
 const prev=renderer.getViewport(new T.Vector4()),ratio=renderer.getPixelRatio();
 renderer.setViewport(0,0,180/ratio,100/ratio);
 try{
  renderer.render(stage,lens);
  card.getContext('2d').drawImage(canvas,0,canvas.height-100,180,100,0,0,180,100);
 }finally{renderer.setViewport(prev)}
}
function startRace(c){
 GAME.lastRace=GAME.t;
 c.race=true;c.baseSpd=7.2;c.spd=Math.min(c.spd,9);setPillar(c,true);
 const rar=D.RARITY[c.def.rar];
 const n=1+(c.def.rar>=4?1:0)+(c.def.rar>=5?1:0);
 const free=GAME.bots.filter(b=>b.mode==='walk'&&b.ai.state!=='chase'&&b.ai.state!=='steal').sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z)).slice(0,n);
 free.forEach((b,i)=>{b.ai.state='race';b.ai.targetCar=c;b.ai.delay=3.4+i*1.2+rand()*1.6});
 if(Math.abs(c.z)>62)c.z=Math.sign(c.z)*62;
 GAME.race={car:c,bots:free,t:0,born:GAME.t,intro:!fingers.size};
 GAME.stats.races++;
 banner(`<canvas id="portrait" width="180" height="100"></canvas><span>${rar.name}豪车！<small>${c.def.name}</small></span>`,'',3.4);
 racePortrait(c);SFX.horn();
}
function endRace(winner){
 const R=GAME.race;if(!R)return;
 GAME.race=null;
 if($('portrait')){$('banner').className='';bannerT=0}
 for(const b of R.bots)if(b.ai.state==='race'){b.ai.state='roam';b.ai.t=1}
 const c=R.car;
 if(winner===P){GAME.stats.raceWin++;popAt(c.x,c.y+4,c.z,'抢到了！','big');SFX.rare()}
 else if(winner){GAME.stats.raceLose++;popAt(c.x,c.y+4,c.z,winner.name+' 抢走了','warn');banner(`<span class="ic">${IC.thief}</span><span>被抢走了！<small>追上去扇回来</small></span>`,'red',2.2)}
}

// ---------- 涂装补货 ----------
function restockPaints(){
 GAME.paintStock=[];
 const pool=[...D.PAINTS];
 for(let k=0;k<4&&pool.length;k++){const idx=Math.floor(rand()*Math.min(pool.length,6));const p=pool.splice(idx,1)[0];GAME.paintStock.push({id:p.id,stock:2})}
 GAME.paintT=180;
}
restockPaints();

// ---------- 上车 / 下车 / 买车 / 抢车 / 偷车 / 入库 ----------
function takeWheel(a,c){
 c.driver=a;a.mode='drive';a.car=c;c.state='drive';
 if(a===P){SFX.engineStart();SFX.setMode(isStolen(c)||c.hotT>0?'steal':'calm')}
}
function isStolen(c){return !!(c.base&&c.driver&&c.base!==c.driver.base)}
function startReturn(c){
 c.state='returning';c.driver=null;c.spd=Math.max(c.spd,6);c.hotT=0;
 if(c.base&&c.base.owner===P){SFX.fanfare();popAt(c.x,c.y+3.5,c.z,'自己回家啦','good');GAME.stats.recovered++}
}
function stepOut(a,eject=false){
 const c=a.car;if(!c)return;
 a.car=null;a.mode='walk';c.driver=null;
 a.x=c.x+Math.cos(c.yaw)*3.2;a.z=c.z-Math.sin(c.yaw)*3.2;a.y=Math.max(a.y,0);
 if(c.base&&c.base!==a.base)startReturn(c);          // 偷来的车：自己开回原车行
 else{c.state='left';c.leftT=eject?12:15;c.spd=0}    // 买的/抢的：停在路边，谁都能开走
 if(a===P)SFX.setMode('calm');
}
// NPC 司机被扇飞 / 下车
function ejectNpc(c,violent,by){
 if(!c.npc)return null;
 const seed=c.npcSeed;removeSeatNpc(c);
 if(GAME.headless&&!violent)return null;
 const mesh=C3.buildDriver(seed);scene.add(mesh);
 let dx=c.x-(by?by.x:c.x-1),dz=c.z-(by?by.z:c.z);const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
 const n={mesh,seed,x:c.x,y:c.y+1.2,z:c.z,vx:violent?dx*20:Math.cos(c.yaw)*4,vy:violent?14:7,vz:violent?dz*20:-Math.sin(c.yaw)*4,
  state:'fly',t:0,violent,car:c,spin:violent?14:0,trailT:0};
 GAME.npcs.push(n);
 return n;
}
function tryBuyCar(a,c){
 if(c.state!=='road'||a.mode!=='walk')return false;
 if(a.isBot&&freeSlot(a.base)<0)return false;
 if(a.cash<c.def.price){if(a===P){popAt(c.x,c.y+3,c.z,'钱不够','warn');SFX.trap()}return false}
 a.cash-=c.def.price;
 ejectNpc(c,false,null);
 c.claim=a.base;c.hotT=0;
 takeWheel(a,c);
 if(c.race)endRace(a);
 if(a===P){
  GAME.stats.buys++;
  if(SAVE.guide===0)SAVE.guide=1;
  popAt(c.x,c.y+3,c.z,'买到啦！','good');
  SFX.buy();syncSaveSlots();
 }
 return true;
}
function tryJack(a,c){
 if(!(c.state==='road'||c.state==='flee')||!c.npc||a.mode!=='walk')return false;
 if(a===P&&P.jackCd>0)return false;
 if(!canJack(a,c))return false;
 const npc=ejectNpc(c,true,a);
 c.claim=a.base;c.graceT=.6;c.tutor=false;
 takeWheel(a,c);
 if(a===P){
  c.hotT=D.HOT_TIME;if(npc){npc.chase=true}
  c.jackedByPlayer=true;P.jackCd=D.JACK_CD;GAME.stats.jacks++;
  if(SAVE.guide===0)SAVE.guide=1;
  SFX.setMode('steal');
 }else{c.hotT=0}
 if(c.race)endRace(a);
 return true;
}
function tryStealCar(a,c){
 if(a.mode!=='walk'||c.driver)return false;
 if(c.state==='left'){
  takeWheel(a,c);
  if(!c.base)c.claim=a.base;
  return true;
 }
 if(c.state!=='parked')return false;
 if(c.base.lockT>0){if(a===P){popAt(c.x,c.y+3,c.z,'有护盾','warn')}return false}
 if(a.isBot&&freeSlot(a.base)<0&&c.base!==P.base)return false;
 const oldOwner=c.base.owner;
 c.yaw=c.base.dir>0?PI/2:-PI/2;c.graceT=1.2;
 takeWheel(a,c);
 if(a===P){
  GAME.stats.steals++;
  popAt(c.x,c.y+3.5,c.z,'偷到手！','good');SFX.alarm();
  if(oldOwner&&oldOwner.isBot){oldOwner.ai.state='chase';oldOwner.ai.targetCar=c;oldOwner.ai.delay=.75;oldOwner.ai.windup=0}
 }else if(oldOwner===P){
  GAME.stats.thefts.push(+GAME.t.toFixed(1));
  banner(`<span class="ic">${IC.thief}</span><span>有人偷车！<small>${a.name} 开走了 ${c.def.name}</small></span>`,'red',2.6);
  flashRed(2.2);SFX.alarm();
 }
 return true;
}
function findWorstSlot(base){
 let wi=-1,wv=Infinity;
 for(let i=0;i<baseCap(base);i++){const c=base.slots[i];if(!c||c.state!=='parked'||c.base!==base)continue;const v=D.carIncome(c);if(v<wv){wv=v;wi=i}}
 return wi;
}
function deliverCar(a){
 const c=a.car;if(!c)return;
 const dst=a.base;
 if(a===P)bankShowroom();
 let slot=freeSlot(dst);
 if(slot<0){
  if(a===P){c.spd=0;openSwapModal(c);return}
  const wi=findWorstSlot(dst);
  if(wi>=0&&D.carIncome(c)>D.carIncome(dst.slots[wi])){dst.slots[wi].dead=true;dst.slots[wi]=null;slot=wi}
  else{stepOut(a,true);return}
 }
 const stolenFrom=c.base&&c.base!==dst?c.base:null;
 if(stolenFrom&&stolenFrom.slots[c.slot]===c)stolenFrom.slots[c.slot]=null;
 if(stolenFrom&&stolenFrom.owner===P){GAME.stats.lostCars++;syncSaveSlots()}
 a.car=null;a.mode='walk';c.driver=null;
 if(c.race)endRace(a);
 parkCar(c,dst,slot);
 a.x=dst.driveIn.x+2.2;a.z=dst.driveIn.z;a.y=0;
 a.vx=a.vy=a.vz=0;a.stunT=0;a.trapT=0;a.liftCd=.8;
 spawnBurst(c.x,c.y+2.2,c.z,0xffe048,26);
 if(a===P)celebratePark(c,!!stolenFrom);
}
function aMoving(){return !!(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||stick)}
const streak={count:0,until:0};
function celebratePark(c,stolen){
 if(c.jackedByPlayer){
  c.jackedByPlayer=false;
  streak.count=GAME.t<streak.until?streak.count+1:1;
  streak.until=GAME.t+45;
  const pct=Math.min(40,10*(streak.count-1));
  if(pct){
   const bonus=Math.max(50,Math.round(c.def.price*pct/100));
   P.cash+=bonus;bumpWallet();SFX.coin(4);
   toast(streak.count+' 连抢！奖励 +'+D.fmtMoney(bonus),'chain',2.4)
  }else toast('抢车入库！45 秒内再抢一辆有奖','chain',2.2)
 }
 SFX.buy();SFX.setMode('calm');
 if(!GAME.auto&&!view.top&&!camDrag&&!aMoving())view.yaw=Math.atan2(P.base.dir,0)+(c.z-P.base.z)*.02;
 if(GAME.stats.firstCar==null)GAME.stats.firstCar=+GAME.t.toFixed(1);
 if(SAVE.guide===1)SAVE.guide=2;
 if(SAVE.guide===3&&stolen)SAVE.guide=4;
 if(SAVE.guide===2&&parkedCount(P.base)>=2){SAVE.guide=3;GAME.guideT=0}
 spawnPuff(c.x,c.y+1.5,c.z,0xffe14a,7,.6);
 popAt(c.x,c.y+3.6,c.z,'+'+D.fmtMoney(D.carIncome(c)*playerMult())+'/秒','total');
 if(stolen)setTimeout(()=>popAt(c.x,c.y+5.5,c.z,'偷成功！','good'),350);
 setTimeout(()=>{const r=$('rate');r.classList.remove('tick');void r.offsetWidth;r.classList.add('tick')},500);
 syncSaveSlots();
}
function atShowroom(){
 const b=P.base;
 return P.mode==='walk'&&((P.x>=b.bx0&&P.x<=b.bx1&&P.z>=b.bz0&&P.z<=b.bz1)||(Math.abs(P.x-b.driveIn.x)<=4.6&&Math.abs(P.z-b.driveIn.z)<=4.6));
}
function bankShowroom(){
 let total=0;const src=[];
 for(const c of P.base.slots){
  if(!c||c.dead||c.base!==P.base||c.state!=='parked'||!(c.pending>0))continue;
  total+=c.pending;if(c.pending>=1)src.push(c);c.pending=0;
 }
 if(!total)return 0;
 P.cash+=total;syncSaveSlots();
 if(total>=1)coinRain(src,total);
 return total;
}

// ---------- 满位换车弹窗 ----------
function openSwapModal(newCar){
 const b=P.base,wIdx=findWorstSlot(b),worst=wIdx>=0?b.slots[wIdx]:null;
 if(!worst){toast('稍后再试','warn');return}
 const newInc=Math.round(D.carIncome(newCar)*playerMult()),oldInc=Math.round(D.carIncome(worst)*playerMult());
 const oldSell=Math.floor(D.carValue(worst)*.55)+Math.floor(worst.pending||0),newSell=Math.floor(D.carValue(newCar)*.55);
 const rn=D.RARITY[newCar.def.rar],ro=D.RARITY[worst.def.rar];
 const hx=c=>'#'+c.def.paint.toString(16).padStart(6,'0');
 openPanel('车位满了',`
  <div class="prow" style="border-color:${rn.col}"><div class="icon">${IC.car(hx(newCar))}</div><div class="pt"><b style="color:${rn.col}">新 · ${newCar.def.name}</b><small>+${D.fmtMoney(newInc)}/秒</small></div></div>
  <div class="prow" style="border-color:${ro.col}"><div class="icon">${IC.car(hx(worst))}</div><div class="pt"><b>旧 · ${worst.def.name}</b><small>+${D.fmtMoney(oldInc)}/秒 · 卖 ${D.fmtMoney(oldSell)}</small></div></div>
  <button class="bigbtn" id="doSwap">换上新车 ${newInc>=oldInc?'↑':''}</button>
  <button class="bigbtn alt" id="doCashNew">卖掉新车 +${D.fmtMoney(newSell)}</button>`,null,cancelSwap);
 function leaveCar(){P.car=null;P.mode='walk';newCar.driver=null;P.x=b.driveIn.x+2.2;P.z=b.driveIn.z;P.y=0;P.vx=P.vy=P.vz=0;SFX.setMode('calm')}
 function clearOrigin(){if(newCar.base&&newCar.base!==b&&newCar.base.slots[newCar.slot]===newCar){newCar.base.slots[newCar.slot]=null}newCar.base=null}
 $('doSwap').onclick=()=>{
  const stolen=!!(newCar.base&&newCar.base!==b);
  clearOrigin();
  P.cash+=oldSell;worst.dead=true;b.slots[wIdx]=null;
  leaveCar();
  if(newCar.race)endRace(P);
  parkCar(newCar,b,wIdx);
  spawnBurst(newCar.x,newCar.y+2.2,newCar.z,0xffe048,28);
  closeModal();celebratePark(newCar,stolen);
 };
 $('doCashNew').onclick=()=>{
  clearOrigin();leaveCar();newCar.dead=true;
  if(newCar.race)endRace(P);
  P.cash+=newSell;SFX.coin(4);bumpWallet();popScreen(innerWidth/2,innerHeight*.4,'+'+D.fmtMoney(newSell),'total');
  syncSaveSlots();closeModal();
 };
 function cancelSwap(){
  if(P.car===newCar){newCar.x=P.x=b.driveIn.x+9*b.dir;newCar.z=P.z=b.driveIn.z;newCar.y=.08;P.y=0}
  closeModal();
 }
 GAME.swapAuto=()=>{(newInc>=oldInc?$('doSwap'):$('doCashNew')).onclick()};
}

// ---------- SLAP ----------
function knockActor(victim,dx,dz,power){
 const len=Math.hypot(dx,dz)||1;
 victim.vx=(dx/len)*power;victim.vz=(dz/len)*power;victim.vy=12+power*.22;
 victim.stunT=victim===P&&SAVE.gear.includes('boots')?1.05:2.1;
}
function hitstop(s){if(!GAME.headless)GAME.hitstop=Math.max(GAME.hitstop,s)}
function slapFx(x,y,z,col,big,label){
 if(GAME.headless)return;
 hitstop(big?.1:.075);
 if(big)GAME.slowT=.38;
 GAME.shake=big?.65:.42;GAME.fovKick=big?8:5;
 spawnShock(x,y,z,col,big?8:6.2);
 spawnShock(x,y+1.6,z,col,big?4.2:3,true);
 spawnBurst(x,y+2,z,col,big?18:12,16);
 spawnSnow(x,y+1,z,big?26:16);
 const words=['啪！','啪啪！','啪啪啪！'];
 popAt(x,y+3.2,z,words[clamp(GAME.combo,1,3)-1],'big');
 if(label)setTimeout(()=>popAt(x,y+5.4,z,label,'good'),160);
 SFX.slap(true);if(big||GAME.combo>=2)SFX.bigSlap(Math.min(3,Math.max(1,GAME.combo)));
 if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive)try{navigator.vibrate(big?40:20)}catch{}
}
const lockRing=new T.Mesh(new T.RingGeometry(3.15,3.36,64,1,0,PI*.39),
 new T.MeshBasicMaterial({color:0x39ffe4,side:T.DoubleSide,transparent:true,opacity:.96}));
lockRing.rotation.x=-PI/2;
for(let i=1;i<4;i++){const arc=new T.Mesh(lockRing.geometry,lockRing.material);arc.rotation.z=i*PI/2;lockRing.add(arc)}
scene.add(lockRing);lockRing.visible=false;
function jackTarget(){
 if(P.mode!=='walk'||P.stunT>0||P.jackCd>0)return null;
 const range=D.GEAR[P.glove].range;
 if(GAME.actors.some(a=>a!==P&&a.mode==='drive'&&a.car?.base===P.base&&Math.abs(a.car.y-P.y)<=4.5&&Math.hypot(a.car.x-P.x,a.car.z-P.z)<=range+1.2))return null;
 let best=null,score=Infinity;
 for(const c of GAME.cars){
  if(c.dead||!c.npc||!['road','flee'].includes(c.state)||!canJack(P,c)||Math.abs(c.y-P.y)>4)continue;
  const d=Math.hypot(c.x-P.x,c.z-P.z);
  if(d>range+2.8)continue;
  const cost=d-(c.race?12:0)-(c===nearJack ? .85 : 0);
  if(cost<score){best=c;score=cost}
 }
 return best
}
function doSlap(a){
 if(a.slapCd>0||a.mode!=='walk'||a.stunT>0)return;
 const gDef=D.GEAR[a.glove]||D.GEAR.slap;
 a.slapCd=a===P?.42:.68;a.slapAnim=.34;
 const locked=a===P?jackTarget():null;
 if(locked)a.yaw=Math.atan2(locked.x-a.x,locked.z-a.z);
 let hits=0;
 const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
 const fxList=[];
 // 1) 角色（对手 / 正在开车的小偷）
 for(const other of GAME.actors){
  if(other===a)continue;
  const drv=other.mode==='drive'&&other.car;
  const ox=drv?other.car.x:other.x,oz=drv?other.car.z:other.z,oy=drv?other.car.y:other.y;
  if(Math.abs(oy-a.y)>4.5)continue;
  if(Math.hypot(ox-a.x,oz-a.z)>gDef.range+(drv?1.2:0))continue;
  if(drv&&other.car.graceT>0&&a.isBot)continue;
  hits++;let big=false,label='';
  if(drv){
   const car=other.car,mine=car.base===a.base;
   stepOut(other,true);
   big=true;label=mine?'抢回来了！':'扇下车！';
   if(other===P){popAt(P.x,P.y+3,P.z,'被扇下车','warn');flashRed(.8)}
  }
  if(a.isBot&&other===P)flashRed(.6);
  knockActor(other,ox-a.x+fx*2,oz-a.z+fz*2,28*gDef.power);other.trailCol=gDef.col;
  if(a===P||other===P)fxList.push([ox,oy,oz,big,label]);
 }
 // 2) NPC（追你的司机）
 for(const n of GAME.npcs){
  if(n.state==='leave'||n.state==='fly')continue;
  if(Math.hypot(n.x-a.x,n.z-a.z)>gDef.range)continue;
  hits++;
  let ddx=n.x-a.x,ddz=n.z-a.z;const l=Math.hypot(ddx,ddz)||1;
  n.state='fly';n.violent=true;n.vx=ddx/l*24*gDef.power;n.vz=ddz/l*24*gDef.power;n.vy=14;n.spin=16;n.chase=false;
  if(a===P)fxList.push([n.x,n.y,n.z,false,'']);
 }
 // 3) 路上的车：一巴掌把司机扇下车，直接开走
 if(!hits||locked){
  let best=locked,bd=gDef.range+1.6;
  for(const c of GAME.cars){
   if(locked)break;
   if(!(c.state==='road'||c.state==='flee')||!c.npc||c.dead||Math.abs(c.y-a.y)>4)continue;
   const d=Math.hypot(c.x-a.x,c.z-a.z);if(d<bd){bd=d;best=c}
  }
  if(best){
   if(a===P&&P.jackCd>0){popAt(best.x,best.y+3,best.z,'冷却 '+Math.ceil(P.jackCd)+' 秒','warn')}
   else if(!canJack(a,best)){if(a===P){popAt(best.x,best.y+3,best.z,'巴掌太小！','warn');spawnShock(best.x,best.y+1,best.z,0xffffff,3,true);SFX.trap()}}
   else{
    const cx=best.x,cy=best.y,cz=best.z,wasRace=best.race;
    tryJack(a,best);hits++;
    if(a===P)fxList.push([cx,cy,cz,true,wasRace?'稀有到手！':'白拿一辆！']);
   }
  }
 }
 if(a===P){
  if(hits){GAME.combo=GAME.comboT>0?GAME.combo+1:1;GAME.comboT=2.6;showCombo()}
  else SFX.slap(false);
 }
 for(const f of fxList)slapFx(f[0],f[1],f[2],gDef.col,f[3]||GAME.combo>=3,f[4]);
}
function showCombo(){
 if(GAME.headless)return;
 const el=$('combo');
 if(GAME.combo>=2){el.innerHTML='×'+GAME.combo+'<small> 连扇</small>';el.className='on'}
}

// ---------- 陷阱 ----------
function placeTrap(kind){
 if(SAVE.traps[kind]<=0){toast('先去商店买','warn',1.4);return}
 SAVE.traps[kind]--;saveNow();
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw);
 const x=P.x-fx*2.2,z=P.z-fz*2.2;
 const col=kind==='bear'?0xd87a38:0xffde38;
 const m=C3.part(scene,'cyl',C3.glowMat(col),x,.14,z,kind==='bear'?1.3:1.8,.16,kind==='bear'?1.3:1.8);
 GAME.traps.push({kind,owner:P,x,z,m,armed:.5,used:false});
 SFX.trap();popAt(x,1.5,z,kind==='bear'?'夹子就位':'滑油就位','good');
}

// ---------- 对手 AI ----------
function updateBot(b,dt){
 b.trailT-=dt;
 if(b.stunT>0){
  b.stunT-=dt;b.vy-=38*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
  b.vx*=Math.pow(.2,dt);b.vz*=Math.pow(.2,dt);
  if(b.y>.4&&b.trailT<=0){b.trailT=.035;spawnPuff(b.x,b.y+1.6,b.z,b.trailCol||0xffe14a,1.5,.4)}
  if(b.y<0){b.y=0;b.vy=0}
  b.x=clamp(b.x,-60,86);b.z=clamp(b.z,-86,86);
  return;
 }
 if(b.trapT>0){b.trapT-=dt;return}
 b.ai.t-=dt;
 if(b.mode==='drive'&&b.car){
  const c=b.car;
  if(c.dead){b.car=null;b.mode='walk';return}
  const tx=b.base.driveIn.x,tz=b.base.driveIn.z;
  const dx=tx-c.x,dz=tz-c.z,dist=Math.hypot(dx,dz);
  const diff=angDiff(c.yaw,Math.atan2(dx,dz));
  c.yaw+=clamp(diff,-dt*3.4,dt*3.4);
  const maxSpd=c.base===P.base?16.2:c.race?17:21;   // 偷你家的车开得慢，追得上
  c.spd=damp(c.spd,maxSpd*clamp(1.2-Math.abs(diff)*.5,.35,1),4,dt);
  c.x+=Math.sin(c.yaw)*c.spd*dt;c.z+=Math.cos(c.yaw)*c.spd*dt;c.spin+=c.spd*dt;
  b.x=c.x;b.y=c.y+.6;b.z=c.z;b.yaw=c.yaw;
  if(dist<6.5)deliverCar(b);
  return;
 }
 // 追回被你偷走的车
 if(b.ai.state==='chase'){
  const c=b.ai.targetCar;
  if(c&&c.driver===P&&c.base===b.base){
   if(b.ai.delay>0){b.ai.delay-=dt;return}
   const tx=c.x+Math.sin(c.yaw)*3.2,tz=c.z+Math.cos(c.yaw)*3.2;
   const dist=Math.hypot(c.x-b.x,c.z-b.z);
   moveActorToward(b,tx,tz,22.2,dt);
   if(dist<5.4&&c.graceT<=0){
    b.ai.windup+=dt;b.mesh.userData.ra.rotation.x=-2.1;
    if(b.ai.windup>=.42){b.ai.windup=0;doSlap(b)}
   }else b.ai.windup=Math.max(0,b.ai.windup-dt*2);
   return;
  }
  b.ai.state='roam';b.ai.t=.5;
 }
 // 抢车赛：冲向稀有车
 if(b.ai.state==='race'){
  const c=b.ai.targetCar;
  if(!c||c.dead||!GAME.race||GAME.race.car!==c||c.state!=='road'){b.ai.state='roam';b.ai.t=.5}
  else{
   if(b.ai.delay>0){b.ai.delay-=dt;return}
   const px=c.x,pz=c.z+c.lane*c.spd*.9;
   moveActorToward(b,px,pz,13,dt);
   if(Math.hypot(c.x-b.x,c.z-b.z)<5.6){
    b.slapAnim=.34;
    if(!(b.cash>=c.def.price&&freeSlot(b.base)>=0&&tryBuyCar(b,c)))tryJack(b,c);
   }
   return;
  }
 }
 // 偶尔给自家上锁（最多同时锁 2 家，永远有得偷）
 const lockedBots=BASES.filter(bs=>bs!==P.base&&bs.lockT>0).length;
 const playerIn=P.x>b.base.bx0-2&&P.x<b.base.bx1+2&&P.z>b.base.bz0-2&&P.z<b.base.bz1+2;
 if(b.base.lockT<=0&&!playerIn&&lockedBots<2&&rand()<.0016*dt*60)b.base.lockT=40;

 if(b.ai.t<=0){
  b.ai.t=2.8+rand()*3.5;
  const slot=freeSlot(b.base);
  // 来偷你家（有节奏：开局约 75 秒第一次，之后每 60~95 秒一次）
  if(GAME.raidCd<=0&&P.base.lockT<=0&&!GAME.bots.some(o=>o.ai.state==='steal'&&o.ai.targetCar?.base===P.base)){
   const mine=P.base.slots.filter(c=>c&&c.state==='parked'&&c.base===P.base&&c.slot<4);
   if(mine.length&&rand()<.5){
    const tc=mine[Math.floor(rand()*mine.length)];
    GAME.raidCd=D.RAID_GAP[0]+rand()*(D.RAID_GAP[1]-D.RAID_GAP[0]);
    b.ai.state='steal';b.ai.targetCar=tc;b.ai.t=14;return;
   }
  }
  if(slot>=0&&rand()<.22){
   const cand=BASES.filter(bs=>bs!==b.base&&bs!==P.base&&bs.lockT<=0&&bs.slots.some(c=>c&&c.state==='parked'&&c.base===bs&&c.slot<4));
   if(cand.length){
    const tb=cand[Math.floor(rand()*cand.length)];
    const tc=tb.slots.find(c=>c&&c.state==='parked'&&c.base===tb&&c.slot<4);
    if(tc){b.ai.state='steal';b.ai.targetCar=tc;b.ai.t=12;return}
   }
  }
  if(slot>=0){
   const rc=GAME.cars.find(c=>c.state==='road'&&!c.race&&!c.tutor&&b.cash>=c.def.price&&Math.abs(c.z)<55);
   if(rc){b.ai.state='buy';b.ai.targetCar=rc;b.ai.t=8;return}
  }
  b.ai.state='roam';
  if(rand()<.52){b.ai.tx=b.base.driveIn.x+(rand()-.5)*14;b.ai.tz=b.base.driveIn.z+(rand()-.5)*22}
  else{b.ai.tx=(rand()-.5)*36+12;b.ai.tz=(rand()-.5)*72}
 }
 if(b.ai.state==='buy'&&b.ai.targetCar&&b.ai.targetCar.state==='road'&&!b.ai.targetCar.tutor){
  const rc=b.ai.targetCar;
  moveActorToward(b,rc.x,rc.z,15,dt);
  if(Math.hypot(rc.x-b.x,rc.z-b.z)<5.5){tryBuyCar(b,rc);b.ai.state='roam';b.ai.t=1}
 }else if(b.ai.state==='steal'&&b.ai.targetCar&&b.ai.targetCar.state==='parked'&&b.ai.targetCar.base.lockT<=0){
  const tc=b.ai.targetCar;
  moveActorToward(b,tc.x,tc.z,15.5,dt);
  if(Math.hypot(tc.x-b.x,tc.z-b.z)<4.8){tryStealCar(b,tc);b.ai.state='roam';b.ai.t=1}
 }else{
  if(b.ai.state!=='roam'){b.ai.state='roam';b.ai.t=Math.min(b.ai.t,1)}
  moveActorToward(b,b.ai.tx,b.ai.tz,12,dt);
 }
}
function moveActorToward(a,tx,tz,spd,dt){
 const dx=tx-a.x,dz=tz-a.z,dist=Math.hypot(dx,dz);
 if(dist<1.2)return;
 const st=Math.min(dist,spd*dt);
 const nx=a.x+(dx/dist)*st,nz=a.z+(dz/dist)*st;
 if(!blockedByLaser(a,nx,nz)){a.x=nx;a.z=nz;a.yaw=Math.atan2(dx,dz);a.walkT+=dt*11}
}
function blockedByLaser(a,nx,nz){
 const cx=a.mode==='drive'&&a.car?a.car.x:a.x,cz=a.mode==='drive'&&a.car?a.car.z:a.z;
 for(const b of BASES){
  if(b.owner===a||b.lockT<=0)continue;
  if(cx>b.bx0-1&&cx<b.bx1+1&&cz>b.bz0-1&&cz<b.bz1+1)continue;
  if(nx>b.bx0-1&&nx<b.bx1+1&&nz>b.bz0-1&&nz<b.bz1+1)return true;
 }
 return false;
}

// ---------- NPC 司机（被抢后追你） ----------
function updateNpcs(dt){
 for(let i=GAME.npcs.length-1;i>=0;i--){
  const n=GAME.npcs[i];n.t+=dt;
  if(n.state==='fly'){
   n.vy-=36*dt;n.x+=n.vx*dt;n.y+=n.vy*dt;n.z+=n.vz*dt;n.vx*=Math.pow(.35,dt);n.vz*=Math.pow(.35,dt);
   if(n.violent){n.trailT-=dt;if(n.trailT<=0){n.trailT=.035;spawnPuff(n.x,n.y+1,n.z,0xffe7a0,1.3,.38)}}
   if(n.y<=0&&n.vy<0){n.y=0;n.state='dazed';n.t=0;if(n.violent&&!GAME.headless)spawnSnow(n.x,.4,n.z,10)}
  }else if(n.state==='dazed'){
   if(n.t>(n.violent?.8:.3)){
    const c=n.car;
    if(n.chase&&c&&c.driver===P&&c.hotT>0){n.state='chase';n.t=0;popAt(n.x,3,n.z,'站住！','warn')}
    else{n.state='leave';n.t=0}
   }
  }else if(n.state==='chase'){
   const c=n.car;
   if(!c||c.dead||c.driver!==P||c.hotT<=0){n.state='leave';n.t=0;popAt(n.x,3,n.z,'哼！','');}
   else{
    const dx=c.x-n.x,dz=c.z-n.z,d=Math.hypot(dx,dz)||1;
    const sp=19.6;n.x+=dx/d*Math.min(d,sp*dt);n.z+=dz/d*Math.min(d,sp*dt);n.yaw=Math.atan2(dx,dz);
    if(d<3.3){
     // 被车主追上：一巴掌把你扇下车，车主开走
     stepOutRaw(P);knockActor(P,P.x-n.x,P.z-n.z,24);P.trailCol=0xff6a4a;
     hitstop(.07);GAME.shake=.5;flashRed(.8);SFX.slap(true);
     popAt(c.x,c.y+3.5,c.z,'被车主抢回','warn');
     c.jackedByPlayer=false;c.state='flee';c.claim=null;c.hotT=0;c.lane=c.x>=0?1:-1;seatNpc(c,n.seed||0);
     GAME.stats.npcCatch++;
     scene.remove(n.mesh);GAME.npcs.splice(i,1);continue;
    }
   }
  }else if(n.state==='leave'){
   if(n.dir==null)n.dir=Math.sign(n.z-P.z)||1;
   const sx=Math.sign(n.x)*13.5;n.x=damp(n.x,sx,1.5,dt);n.z+=n.dir*5.5*dt;n.yaw=n.dir>0?0:PI;
   if(n.t>2.2){spawnPuff(n.x,1,n.z,0xffffff,2.2,.4);scene.remove(n.mesh);GAME.npcs.splice(i,1);continue}
  }
  n.mesh.position.set(n.x,n.y,n.z);
  if(n.state==='fly'){n.mesh.rotation.x+=dt*n.spin;n.mesh.rotation.z+=dt*n.spin*.6}
  else{n.mesh.rotation.set(0,n.yaw||0,n.state==='dazed'?Math.sin(n.t*18)*.25:0);n.mesh.position.y=n.state==='chase'||n.state==='leave'?Math.abs(Math.sin(n.t*14))*.25:0}
 }
}
function stepOutRaw(a){
 const c=a.car;if(!c)return;
 a.car=null;a.mode='walk';c.driver=null;
 a.x=c.x+Math.cos(c.yaw)*3;a.z=c.z-Math.sin(c.yaw)*3;
 if(a===P)SFX.setMode('calm');
}

// ---------- 输入 ----------
const keys={};
let stick=null,dx=0,dz=0,camDrag=null;
function releaseStick(){dx=dz=0;stick=null;$('nub').style.transform=''}
const stickEl=$('stick');
stickEl.onpointerdown=e=>{
 if(stick)return; e.stopPropagation();unlockAudio();stickEl.setPointerCapture(e.pointerId);
 const r=stickEl.getBoundingClientRect();
 stick={id:e.pointerId,cx:r.left+r.width/2,cy:r.top+r.height/2};
 stickEl.onpointermove(e);
};
stickEl.onpointermove=e=>{
 if(!stick||e.pointerId!==stick.id)return;
 const rx=e.clientX-stick.cx,ry=e.clientY-stick.cy,len=Math.max(1,Math.hypot(rx,ry)),k=Math.min(len,34)/len;
 dx=clamp(rx/34,-1,1);dz=clamp(ry/34,-1,1);
 $('nub').style.transform=`translate(${rx*k}px,${ry*k}px)`;
};
stickEl.onpointerup=stickEl.onpointercancel=stickEl.onlostpointercapture=e=>{if(stick?.id===e.pointerId)releaseStick()};
function unlockAudio(){SFX.unlock();GAME.userGesture=true}
const view={yaw:GAME.camYaw,pitch:.29,distance:14,top:false,zoom:[14,29],angle:[.29,1.34],aimY:2.6};
const fingers=new Map();
let pinch=0;
function cancelIntro(){if(GAME.race)GAME.race.intro=false}
function setPitch(value){
 cancelIntro();
 view.pitch=clamp(value,.10,1.535);
 view.top=view.pitch>=.96;
 $('overlook').setAttribute('aria-pressed',String(view.top));
 $('overlook').querySelector('span').textContent=view.top?'平视':'俯视'
}
function switchView(){
 const mode=Number(view.top);
 view.zoom[mode]=view.distance;view.angle[mode]=view.pitch;
 view.distance=view.zoom[1-mode];setPitch(view.angle[1-mode]);
}
function centerView(){
 view.yaw=(P.car?P.car.yaw:P.yaw)-PI;
 view.distance=view.top?29:14;setPitch(view.top?1.34:.34)
}
function faceHome(angle){
 view.yaw=angle;GAME.camYaw=angle;
 if(!view.top)setPitch(.36);
}
function zoomBy(factor){cancelIntro();view.distance=clamp(view.distance*factor,7.5,34)}
function fingerDistance(){
 const [a,b]=fingers.values();return Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))
}
function clearInput(){
 for(const k in keys)delete keys[k];releaseStick();camDrag=null;pinch=0;fingers.clear()
}
$('overlook').onclick=switchView;
$('recenter').onclick=centerView;
$('leap').onpointerdown=e=>{e.preventDefault();unlockAudio();tryJump()};
canvas.onpointerdown=e=>{
 if(!$('shade').hidden||fingers.size>=2)return;
 unlockAudio();
 const f={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:e.button!==0,down:e.timeStamp};
 fingers.set(f.id,f);canvas.setPointerCapture(f.id);
 if(fingers.size===2){
  for(const point of fingers.values())point.moved=true;
  pinch=fingerDistance();camDrag=null
 }else camDrag=f
};
canvas.onpointermove=e=>{
 const f=fingers.get(e.pointerId);if(!f)return;
 const mx=e.clientX-f.x,my=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;
 if(fingers.size===2){const span=fingerDistance();zoomBy(pinch/span);pinch=span;return}
 if(!f.moved){
  if(Math.hypot(f.x-f.startX,f.y-f.startY)<5)return;
  f.moved=true
 }
 const sensitivity=e.pointerType==='touch'?clamp(4.55/innerWidth,.006,.014):.0075;
 cancelIntro();view.yaw-=mx*sensitivity;
 if(my)setPitch(view.pitch-my*clamp(3.05/innerHeight,.003,.007));
};
function endPointer(e){
 const point=fingers.get(e.pointerId);if(!point)return;
 fingers.delete(e.pointerId);
 if(e.type==='pointerup'&&e.button===0&&e.pointerType==='mouse'&&!point.moved&&e.timeStamp-point.down<450&&P.mode==='walk'&&$('shade').hidden)doSlap(P);
 camDrag=fingers.values().next().value||null;pinch=0;
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=endPointer;
canvas.oncontextmenu=e=>e.preventDefault();
canvas.addEventListener('wheel',e=>{
 e.preventDefault();if($('shade').hidden)zoomBy(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.00135,-.32,.32)))
},{passive:false});
onkeydown=e=>{
 if(e.repeat)return;unlockAudio();
 const open=!$('shade').hidden;
 if(e.code==='Escape'&&open){modalClose?modalClose():closeModal();return}
 if(open)return;
 keys[e.code]=1;
 if(e.code==='KeyV')switchView();
 if(e.code==='KeyC')centerView();
 if(e.code==='Space'){e.preventDefault();tryJump()}
 if(e.code==='KeyF')doSlap(P);
 if(e.code==='KeyE')triggerContextAct();
 if(e.code==='KeyH')goHome();
 if(e.code==='KeyB')openShop();
 if(e.code==='Digit1')placeTrap('bear');
 if(e.code==='Digit2')placeTrap('banana');
};
onkeyup=e=>delete keys[e.code];
onblur=clearInput;document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()});
function tryJump(){
 if(P.mode!=='walk'||P.y>floorAt(P)+.15||P.stunT>0)return;
 P.vy=SAVE.gear.includes('boots')?24:17;SFX.jump();
}
function floorAt(a){
 for(const b of BASES){
  if(a.x>b.bx0&&a.x<b.bx1&&a.z>b.bz0&&a.z<b.bz1){for(let f=b.floors-1;f>=0;f--)if(a.y>=FLOOR_Y[f]-1.2)return FLOOR_Y[f]}
 }
 return 0;
}
let nearCar=null,nearMode='',nearJack=null;
function scanInteract(){
 nearCar=null;nearMode='';nearJack=jackTarget();
 if(P.mode==='drive'){nearCar=P.car;nearMode='exit';return}
 let bestD=7.6;
 for(const c of GAME.cars){
  if(c.dead||Math.abs(c.y-P.y)>4)continue;
  const d=Math.hypot(c.x-P.x,c.z-P.z);

  if(d>bestD)continue;
  if(c.state==='road'){bestD=d;nearCar=c;nearMode='buy'}
  else if(c.state==='parked'&&c.base!==P.base&&d<6.8){bestD=d;nearCar=c;nearMode='steal'}
  else if(c.state==='parked'&&c.base===P.base&&d<6.8){bestD=d;nearCar=c;nearMode='sell'}
  else if(c.state==='left'){bestD=d;nearCar=c;nearMode='take'}
 }
}
function triggerContextAct(){
 if(P.mode==='drive'){stepOut(P,false);return}
 if(!nearCar)return;
 if(nearMode==='buy')tryBuyCar(P,nearCar);
 else if(nearMode==='steal'||nearMode==='take')tryStealCar(P,nearCar);
 else if(nearMode==='sell'){
  const c=nearCar,val=Math.floor(D.carValue(c)*.55)+Math.floor(c.pending||0);
  P.cash+=val;c.base.slots[c.slot]=null;c.dead=true;
  SFX.coin(3);bumpWallet();popAt(c.x,c.y+3,c.z,'+'+D.fmtMoney(val),'money');
  syncSaveSlots();
 }
}
function goHome(){
 unlockAudio();
 if(!$('shade').hidden)return;
 if(P.car){
  const c=P.car;
  if(isStolen(c)||c.hotT>0){popAt(P.x,P.y+3,P.z,'开回去才算','warn');return}
  deliverCar(P);
  if(c.state==='parked'&&c.base===P.base)showParkedCar(c);
  return;
 }
 P.x=P.base.driveIn.x+2.2;P.y=0;P.z=P.base.driveIn.z;P.stunT=P.trapT=P.vx=P.vy=P.vz=0;
 P.yaw=-PI/2;faceHome(view.top?view.yaw:PI/2);updateCamera(2);
 bankShowroom();SFX.jump();
}
function showParkedCar(c){
 const b=P.base;
 P.x=b.x+8.5*b.dir;P.z=b.z;P.y=b.slotPos[c.slot].padY;
 P.yaw=Math.atan2(c.x-P.x,c.z-P.z);
 P.vx=P.vy=P.vz=P.walkT=P.stunT=P.trapT=0;P.liftCd=1;
 faceHome(view.top?view.yaw:Math.atan2(P.x-c.x,P.z-c.z)+.26*Math.sign(c.z-b.z));
 updateCamera(2);scanInteract();
}

// ---------- 商店（一个入口，六个分页） ----------
let shopTab='gear',modalClose=null;
const TABS=[['gear','装备','glove'],['paint','涂装','paint'],['spin','转盘','wheel'],['prestige','重生','crown'],['index','图鉴','car'],['base','车行','building']];
const svg=(k,...a)=>typeof IC[k]==='function'?IC[k](...a):IC[k];
const hex=n=>'#'+n.toString(16).padStart(6,'0');
function openPanel(title,html,tabs,onClose){
 clearInput();$('shade').hidden=false;modalClose=onClose||null;
 $('panel').innerHTML=`<div id="phead"><h2>${title}</h2><span class="cash">${D.fmtMoney(P.cash)}</span><button class="ibtn glass" id="pmute">${SAVE.muted?IC.mute:IC.sound}</button><button class="xbtn" id="xclose">×</button></div>${tabs||''}<div id="pbody">${html}</div>`;
 $('xclose').onclick=()=>modalClose?modalClose():closeModal();
 $('pmute').onclick=()=>{SAVE.muted=!SAVE.muted;SFX.setMuted(SAVE.muted);saveNow();$('pmute').innerHTML=SAVE.muted?IC.mute:IC.sound};
}
function closeModal(){$('shade').hidden=true;modalClose=null;GAME.swapAuto=null;if(!GAME.headless)SFX.coin()}
function tabsHtml(){
 const dot={paint:SAVE.paints.length>0,spin:SAVE.spinCd<=0,base:!SAVE.freeClaimed&&SAVE.freeT>=D.FREE_LEGEND_SECS};
 return `<div id="tabs">${TABS.map(([id,name,ic])=>`<button class="tab${id===shopTab?' on':''}" data-tab="${id}">${svg(ic)}${name}${dot[id]?'<i class="dot"></i>':''}</button>`).join('')}</div>`;
}
function openShop(tab){
 if(tab)shopTab=tab;
 unlockAudio();
 const R={gear:shopGear,paint:shopPaint,spin:shopSpin,prestige:shopPrestige,index:shopIndex,base:shopBase}[shopTab]();
 openPanel(TABS.find(t=>t[0]===shopTab)[1],R.html,tabsHtml());
 $('panel').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{SFX.coin(2);openShop(b.dataset.tab)});
 R.bind&&R.bind();
}
const GEAR_ICON={slap:'glove',red:'glove',gold:'glove',diamond:'glove',bear:'trap',banana:'oil',boots:'boots',speed:'speed'};
function shopGear(){
 const html=Object.values(D.GEAR).map(g=>{
  const owned=SAVE.gear.includes(g.id),eq=SAVE.glove===g.id,isTrap=g.kind==='trap'||g.kind==='banana',locked=SAVE.prestige<g.reb;
  let btn='';
  if(locked)btn=`<button disabled>重生${g.reb}次</button>`;
  else if(isTrap)btn=`<button data-g="${g.id}" ${P.cash<g.price?'disabled':''}>${D.fmtMoney(g.price)} ×${SAVE.traps[g.id]||0}</button>`;
  else if(owned&&g.kind==='slap')btn=eq?`<button class="on" disabled>使用中</button>`:`<button class="alt" data-eq="${g.id}">换上</button>`;
  else if(owned)btn=`<button class="on" disabled>已拥有</button>`;
  else btn=`<button data-g="${g.id}" ${P.cash<g.price?'disabled':''}>${D.fmtMoney(g.price)}</button>`;
  const ic=GEAR_ICON[g.id]==='glove'?IC.glove(hex(g.col)):svg(GEAR_ICON[g.id]);
  return `<div class="prow"><div class="icon">${ic}</div><div class="pt"><b>${g.name}</b><small>${g.desc}</small></div>${btn}</div>`;
 }).join('');
 return {html,bind(){
  $('panel').querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{
   const g=D.GEAR[b.dataset.g];if(!g||P.cash<g.price)return;
   P.cash-=g.price;
   if(g.kind==='trap'||g.kind==='banana')SAVE.traps[g.id]=(SAVE.traps[g.id]||0)+1;
   else{if(!SAVE.gear.includes(g.id))SAVE.gear.push(g.id);if(g.kind==='slap'){SAVE.glove=g.id;P.glove=g.id;C3.setGloveColor(P.mesh,g.id)}}
   if(GAME.stats.firstUp==null)GAME.stats.firstUp=+GAME.t.toFixed(1);
   SFX.buy();syncSaveSlots();openShop();
  });
  $('panel').querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>{SAVE.glove=b.dataset.eq;P.glove=SAVE.glove;C3.setGloveColor(P.mesh,P.glove);SFX.coin();saveNow();openShop()});
 }};
}
function paintIcon(p){
 const c=p.fx===2?'url(#rb)':hex(p.col);
 return `<svg viewBox="0 0 32 32"><defs><linearGradient id="rb" x1="0" x2="1"><stop offset="0" stop-color="#ff4060"/><stop offset=".35" stop-color="#ffe040"/><stop offset=".65" stop-color="#38ff90"/><stop offset="1" stop-color="#b848ff"/></linearGradient></defs><path d="M6 11h17v15c0 2-2 3-3 3H9c-1 0-3-1-3-3z" fill="${c}" stroke="#1a1030" stroke-width="1.8"/><ellipse cx="14.5" cy="11" rx="8.5" ry="2.6" fill="#fff" stroke="#1a1030" stroke-width="1.6"/><path d="M22 12c3 1 4 4 3 8" stroke="${c}" stroke-width="3" fill="none"/><path d="M9 17h11" stroke="#fff8" stroke-width="2"/></svg>`;
}
function shopPaint(){
 const myCars=P.base.slots.filter(c=>c&&c.state==='parked'&&c.base===P.base);
 let html=GAME.paintStock.map(st=>{
  const p=D.PAINT_BY[st.id];
  return `<div class="prow"><div class="icon">${paintIcon(p)}</div><div class="pt"><b>${p.name}</b><small>收益 ×${p.mult} · 剩 ${st.stock}</small></div><button data-bp="${p.id}" ${st.stock<=0||P.cash<p.price?'disabled':''}>${D.fmtMoney(p.price)}</button></div>`;
 }).join('');
 if(SAVE.paints.length){
  const p0=D.PAINT_BY[SAVE.paints[0]];
  html+=`<p class="sub">有 ${SAVE.paints.length} 罐 · 下一罐：${p0.name}</p>`+myCars.map(c=>`<div class="prow"><div class="icon">${IC.car(hex(c.paint?D.PAINT_BY[c.paint].col:c.def.paint))}</div><div class="pt"><b>${c.def.name}</b><small>+${D.fmtMoney(D.carIncome(c))}/秒</small></div><button class="alt" data-ap="${c.slot}">喷漆</button></div>`).join('');
 }else html+=`<p class="sub">买罐车漆，喷到自家车上 → 收益翻倍</p>`;
 return {html,bind(){
  $('panel').querySelectorAll('[data-bp]').forEach(b=>b.onclick=()=>{
   const st=GAME.paintStock.find(x=>x.id===b.dataset.bp),p=D.PAINT_BY[b.dataset.bp];
   if(!st||st.stock<=0||P.cash<p.price)return;
   P.cash-=p.price;st.stock--;SAVE.paints.push(p.id);if(GAME.stats.firstUp==null)GAME.stats.firstUp=+GAME.t.toFixed(1);SFX.buy();syncSaveSlots();openShop();
  });
  $('panel').querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>{
   const c=P.base.slots[+b.dataset.ap],pid=SAVE.paints.shift();
   if(!c||!pid)return;
   scene.remove(c.mesh);c.paint=pid;c.mesh=C3.buildCarMesh(c.def,pid);scene.add(c.mesh);
   c.label.redraw();spawnBurst(c.x,c.y+2,c.z,D.PAINT_BY[pid].col,26);
   SFX.rare();syncSaveSlots();openShop();
  });
 }};
}
const SPIN_SEG=[['×2 收益','#ff8c28'],['红包','#e8283c'],['车漆','#8c46f0'],['红包','#28b860'],['×2 收益','#ffb020'],['车漆','#2898ff']];
let spinRot=0;
function wheelSvg(){
 let s='<svg viewBox="-100 -100 200 200">';
 SPIN_SEG.forEach(([t,c],i)=>{
  const a0=(i/6)*TAU-PI/2,a1=((i+1)/6)*TAU-PI/2;
  s+=`<path d="M0 0L${Math.cos(a0)*94} ${Math.sin(a0)*94}A94 94 0 0 1 ${Math.cos(a1)*94} ${Math.sin(a1)*94}Z" fill="${c}" stroke="#fff" stroke-width="3"/>`;
  const am=(a0+a1)/2,tx=Math.cos(am)*60,ty=Math.sin(am)*60;
  s+=`<text x="${tx}" y="${ty}" fill="#fff" font-size="15" font-weight="900" text-anchor="middle" dominant-baseline="middle" transform="rotate(${am*180/PI+90} ${tx} ${ty})">${t}</text>`;
 });
 return s+'<circle r="14" fill="#fff" stroke="#4a1800" stroke-width="3"/></svg>';
}
function shopSpin(){
 const canFree=SAVE.spinCd<=0,cost=Math.max(200,Math.floor(baseIncome(P.base)*25));
 const html=`<div class="wheel"><div class="ptr"></div>${wheelSvg()}</div><div class="spinres" id="spinRes">${canFree?'免费转一次':'下次免费 '+Math.ceil(SAVE.spinCd)+' 秒'}</div>
  <button class="bigbtn" id="doSpin" ${!canFree&&P.cash<cost?'disabled':''}>${canFree?'免费转！':'转一次 '+D.fmtMoney(cost)}</button>`;
 return {html,bind(){
  const wsv=$('panel').querySelector('.wheel>svg');wsv.style.transform=`rotate(${spinRot}deg)`;
  $('doSpin').onclick=()=>{
   if(SAVE.spinCd>0){if(P.cash<cost)return;P.cash-=cost}else SAVE.spinCd=90;
   $('doSpin').disabled=true;
   const seg=Math.floor(rand()*6);
   spinRot+=360*4+(360-(seg*60+30))-(spinRot%360);
   wsv.style.transform=`rotate(${spinRot}deg)`;
   let ticks=0;const tk=setInterval(()=>{SFX.coin(ticks%6);if(++ticks>14)clearInterval(tk)},130);
   setTimeout(()=>{
    const kind=SPIN_SEG[seg][0];let msg='';
    if(kind==='×2 收益'){GAME.mult2T=60;msg='60 秒收益翻倍！';SFX.rare()}
    else if(kind==='红包'){const win=Math.max(400,Math.floor(baseIncome(P.base)*60+500));P.cash+=win;msg='红包 +'+D.fmtMoney(win);SFX.buy();bumpWallet()}
    else{const p=D.PAINTS[Math.floor(rand()*7)];SAVE.paints.push(p.id);msg='车漆 · '+p.name;SFX.rare()}
    const r=$('spinRes');if(r)r.textContent=msg;
    syncSaveSlots();
    const ds=$('doSpin');if(ds){ds.disabled=false;ds.textContent='再转 '+D.fmtMoney(Math.max(200,Math.floor(baseIncome(P.base)*25)))}
   },2250);
  };
 }};
}
function shopPrestige(){
 const pr=D.PRESTIGE_COST(SAVE.prestige);
 const html=`<div class="prow" style="flex-direction:column;align-items:stretch;text-align:center"><div style="width:64px;height:64px;margin:4px auto">${IC.crown}</div>
  <b style="font-size:15px">已重生 ${SAVE.prestige} 次 · 收益 ×${(1+SAVE.prestige*.3).toFixed(1)}</b><small style="white-space:normal;margin-top:4px">清空车和钱 → 永久收益 +30% · 护盾 +10 秒</small></div>
  <button class="bigbtn" id="doPre" ${P.cash<pr?'disabled':''}>重生 ${D.fmtMoney(pr)}</button>`;
 return {html,bind(){
  $('doPre').onclick=()=>{
   if(P.cash<pr)return;
   if(P.mode==='drive')stepOutRaw(P);
   for(let i=0;i<P.base.slots.length;i++){const c=P.base.slots[i];if(c){c.dead=true;P.base.slots[i]=null}}
   SAVE.prestige++;P.cash=500*Math.pow(4,SAVE.prestige);SAVE.paints=[];
   const st=makeCar(D.CAR_BY.taxi);parkCar(st,P.base,0);
   streak.until=0;streak.count=0;SFX.rare();syncSaveSlots();popScreen(innerWidth/2,innerHeight*.4,'重生 ×'+(1+SAVE.prestige*.3).toFixed(1),'total');openShop();
  };
 }};
}
function shopIndex(){
 const got=Object.keys(SAVE.index).length;
 const cards=D.CARS.map(c=>{
  const ok=!!SAVE.index[c.id],rar=D.RARITY[c.rar];
  return `<div class="ccard${ok?'':' lock'}" style="border-color:${ok?rar.col:'#3a5078'}">${IC.car(ok?hex(c.paint):'#3a4a6a',ok?hex(c.accent):'#5a6a8a')}<b>${ok?c.name:'？？？'}</b><small style="color:${rar.col}">${rar.name}</small></div>`;
 }).join('');
 return {html:`<p class="sub">已收集 ${got}/${D.CARS.length}</p><div class="cgrid">${cards}</div>`};
}
function shopBase(){
 const f=P.base.floors,canUp=f<NFLOORS,pr=D.FLOOR_PRICE[f]||0;
 const rem=Math.max(0,Math.ceil(D.FREE_LEGEND_SECS-SAVE.freeT)),ready=!SAVE.freeClaimed&&rem<=0;
 let html=`<div class="prow"><div class="icon">${IC.floor}</div><div class="pt"><b>${canUp?`开 ${f+1} 楼`:'已满 3 层'}</b><small>${canUp?'+4 个车位':'共 12 个车位'}</small></div>${canUp?`<button id="upFl" ${P.cash<pr?'disabled':''}>${D.fmtMoney(pr)}</button>`:'<button class="on" disabled>满</button>'}</div>`;
 if(!SAVE.freeClaimed)html+=`<div class="prow" style="border-color:#ffb624"><div class="icon">${IC.gift}</div><div class="pt"><b>免费传奇车</b><small>${ready?'可以领了！':'再玩 '+Math.floor(rem/60)+':'+String(rem%60).padStart(2,'0')}</small></div><button class="alt" id="getFree" ${ready?'':'disabled'}>领取</button></div>`;
 html+=`<button class="bigbtn alt" id="tpHome">回家收钱</button>`;
 return {html,bind(){
  if($('upFl'))$('upFl').onclick=()=>{if(P.cash<pr)return;P.cash-=pr;P.base.floors++;SFX.rare();syncSaveSlots();openShop();if(GAME.stats.firstUp==null)GAME.stats.firstUp=+GAME.t.toFixed(1)};
  if($('getFree'))$('getFree').onclick=claimFree;
  $('tpHome').onclick=()=>{closeModal();goHome()};
 }};
}
function claimFree(){
 if(SAVE.freeClaimed||SAVE.freeT<D.FREE_LEGEND_SECS)return;
 const slot=freeSlot(P.base);
 if(slot<0){toast('先腾个车位','warn');return}
 SAVE.freeClaimed=true;
 const c=makeCar(D.CAR_BY.racer95,'gold');parkCar(c,P.base,slot);
 SFX.rare();syncSaveSlots();closeModal();showParkedCar(c);popAt(c.x,c.y+4,c.z,'传奇到手！','big');
}
$('btnShop').insertAdjacentHTML('beforeend',IC.bag+'商店');
$('btnShop').onclick=()=>openShop();
$('mapHome').innerHTML=IC.home;
$('mapWrap').onclick=()=>goHome();
$('btnSlap').insertAdjacentHTML('beforeend',IC.slap+'SLAP');
$('btnSlap').onpointerdown=e=>{e.preventDefault();unlockAudio();doSlap(P)};
$('btnAct').onclick=()=>{unlockAudio();triggerContextAct()};
$('btnTrap1').onclick=()=>{unlockAudio();placeTrap('bear')};
$('btnTrap2').onclick=()=>{unlockAudio();placeTrap('banana')};
$('rankToggle').onclick=()=>{const b=$('board');b.classList.toggle('expanded');$('rankToggle').setAttribute('aria-expanded',String(b.classList.contains('expanded')))};

let toastT=0;
function toast(msg,cls='good',dur=2){if(GAME.headless)return;const el=$('toast');el.textContent=msg;el.className='on '+cls;toastT=dur}

// ---------- 玩家 ----------
function updatePlayer(dt){
 let wx,wz,mag;
 if(GAME.auto){const d=autoBrain(dt);wx=d.x;wz=d.z;mag=Math.hypot(wx,wz)}
 else{
  const ix=dx+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft));
  const iz=dz+Number(!!(keys.KeyS||keys.ArrowDown))-Number(!!(keys.KeyW||keys.ArrowUp));
  mag=Math.hypot(ix,iz);
  const sinY=Math.sin(GAME.camYaw),cosY=Math.cos(GAME.camYaw);
  wx=ix*cosY+iz*sinY;wz=-ix*sinY+iz*cosY;
 }
 P.jackCd=Math.max(0,P.jackCd-dt);P.trailT-=dt;
 if(P.stunT>0){
  P.stunT-=dt;P.vy-=38*dt;
  P.x+=P.vx*dt;P.y+=P.vy*dt;P.z+=P.vz*dt;
  P.vx*=Math.pow(.2,dt);P.vz*=Math.pow(.2,dt);
  if(P.y>.4&&P.trailT<=0){P.trailT=.04;spawnPuff(P.x,P.y+1.6,P.z,P.trailCol||0xff6a4a,1.4,.4)}
  const fy=floorAt(P);if(P.y<fy){P.y=fy;P.vy=0}
  P.x=clamp(P.x,-56,82);P.z=clamp(P.z,-82,82);
  return;
 }
 if(P.mode==='drive'&&P.car){
  const c=P.car;
  if(c.hotT>0)c.hotT=Math.max(0,c.hotT-dt);
  if(c.slipT>0){c.slipT-=dt;c.yaw+=dt*10;c.spd=damp(c.spd,0,3,dt)}
  else if(mag>.1){
   const diff=angDiff(c.yaw,Math.atan2(wx,wz));
   c.yaw+=clamp(diff,-dt*4.5,dt*4.5);
   const top=isStolen(c)?clamp(21.6-c.def.rar*.3,19.4,21.6):c.hotT>0?22.5:28;
   c.spd=damp(c.spd,top*clamp(mag,0,1),5,dt);
   // Direction is screen-relative. Never feed steering back into camera yaw.
  }else c.spd=damp(c.spd,0,5,dt);
  const nx=clamp(c.x+Math.sin(c.yaw)*c.spd*dt,-55,80),nz=clamp(c.z+Math.cos(c.yaw)*c.spd*dt,-82,82);
  if(!blockedByLaser(P,nx,nz)){c.x=nx;c.z=nz}
  c.spin+=c.spd*dt;
  P.x=c.x;P.y=c.y+.65;P.z=c.z;P.yaw=c.yaw;
  const pb=P.base;
  const inOwn=c.x>pb.bx0-1&&c.x<pb.bx1+2&&c.z>pb.bz0-1&&c.z<pb.bz1+1;
  if(inOwn||Math.hypot(c.x-pb.driveIn.x,c.z-pb.driveIn.z)<7.5)deliverCar(P);
  return;
 }
 if(P.trapT>0){P.trapT-=dt;return}
 if(mag<=.08)P.walkT=0;
 const walkSpd=SAVE.gear.includes('speed')?24:18.5;
 if(mag>.08){
  const len=Math.hypot(wx,wz)||1;
  const nx=clamp(P.x+(wx/len)*walkSpd*Math.min(1,mag)*dt,-56,82),nz=clamp(P.z+(wz/len)*walkSpd*Math.min(1,mag)*dt,-82,82);
  if(!blockedByLaser(P,nx,nz)){P.x=nx;P.z=nz}
  P.yaw=Math.atan2(wx,wz);P.walkT+=dt*12.5;
 }
 P.vy-=44*dt;P.y+=P.vy*dt;
 const fy=floorAt(P);if(P.y<fy){P.y=fy;P.vy=0}
 const b=P.base;
 if(atShowroom())bankShowroom();
 if(P.y<2&&b.lockT<=0&&Math.hypot(P.x-b.lockPad.x,P.z-b.lockPad.z)<2.5){
  b.lockT=lockDur(b);SFX.lock(true);spawnShock(b.lockPad.x,.2,b.lockPad.z,0x30ff88,5);
  popAt(b.lockPad.x,3,b.lockPad.z,'护盾 '+Math.ceil(b.lockT)+' 秒','good');
 }
 P.liftCd=Math.max(0,P.liftCd-dt);
 if(P.liftCd<=0&&b.floors>1&&Math.hypot(P.x-b.lift.x,P.z-b.lift.z)<2.4){
  const curF=Math.round(P.y/10),nf=(curF+1)%b.floors;
  P.y=FLOOR_Y[nf]+.2;P.liftCd=1.2;SFX.jump();popAt(P.x,P.y+3,P.z,(nf+1)+' 楼','good');
 }
 if(!GAME.auto){
  let hs=null;for(const st of STALLS)if(Math.hypot(P.x-st.x,P.z-st.z)<st.r){hs=st.id;break}
  if(hs&&P.onStall!==hs)openShop(hs==='shop'?'gear':hs);
  P.onStall=hs;
 }
}

// ---------- 车辆 / 陷阱 ----------
function updateCarsAndTraps(dt){
 GAME.spawnT-=dt;
 const road=GAME.cars.filter(c=>c.state==='road');
 if(GAME.spawnT<=0){GAME.spawnT=1.9+rand()*1.4;if(road.length<11)spawnRoadCar()}
 // 新手车：便宜小车开到你面前停下等你买
 if(SAVE.guide===0&&!GAME.cars.some(c=>c.tutor)){
  GAME.tutorT-=dt;
  if(GAME.tutorT<=0){const c=spawnRoadCar(D.CAR_BY.mini,{lane:-1,z:P.z+46,spd:12});c.tutor=true;c.stopZ=P.z;c.waitT=0}
 }
 // 兜底：没车又没钱 → 再来一辆便宜车开到面前
 if(SAVE.guide>=2&&parkedCount(P.base)===0&&P.mode==='walk'&&P.cash<25&&!GAME.cars.some(c=>c.tutor)){
  const c=spawnRoadCar(D.CAR_BY.rusty,{lane:-1,z:clamp(P.z+46,-80,80),spd:12});c.tutor=true;c.stopZ=clamp(P.z,-70,70);c.waitT=0;
 }
 for(let i=GAME.cars.length-1;i>=0;i--){
  const c=GAME.cars[i];
  if(c.graceT>0)c.graceT=Math.max(0,c.graceT-dt);
  if(c.dead){
   if(GAME.race&&GAME.race.car===c)endRace(null);
   scene.remove(c.mesh);scene.remove(c.label.sp);c.label.sp.material.map.dispose();c.label.sp.material.dispose();GAME.cars.splice(i,1);continue;
  }
  if(c.state==='road'){
   let tgt=c.baseSpd;
   const pd=Math.hypot(c.x-P.x,c.z-P.z);
   if(P.mode==='walk'&&pd<15)tgt*=.4+.6*clamp((pd-6)/9,0,1);   // 靠近玩家时减速，手机上好抓
   if(c.tutor){
    const rem=(c.stopZ-c.z)*c.lane;
    if(rem>-2)tgt=Math.min(tgt,Math.max(0,rem*1.1));
    if(c.spd<.3){c.waitT+=dt;if(c.waitT>40&&pd>30)c.tutor=false}
   }
   for(const o of road){
    if(o===c||o.lane!==c.lane||o.dead)continue;
    const ahead=(o.z-c.z)*c.lane;
    if(ahead>0&&ahead<10)tgt=Math.min(tgt,ahead<5.6?0:o.spd);
   }
   c.spd=damp(c.spd,tgt,3,dt);
   c.x=damp(c.x,c.lane*4.4,4,dt);
   c.z+=c.lane*c.spd*dt;c.spin+=c.spd*dt;c.yaw=c.lane>0?0:PI;
   if(Math.abs(c.z)>88)c.dead=true;
  }else if(c.state==='flee'){
   const tx=c.lane*4.4,tz=c.z+c.lane*14;
   const diff=angDiff(c.yaw,Math.atan2(tx-c.x,tz-c.z));c.yaw+=clamp(diff,-dt*3,dt*3);
   c.spd=damp(c.spd,15,3,dt);c.x+=Math.sin(c.yaw)*c.spd*dt;c.z+=Math.cos(c.yaw)*c.spd*dt;c.spin+=c.spd*dt;
   if(Math.abs(c.x-tx)<.8&&Math.abs(angDiff(c.yaw,c.lane>0?0:PI))<.25){c.state='road';c.baseSpd=11;c.label.redraw()}
   if(Math.abs(c.z)>88||c.x<-58||c.x>84)c.dead=true;
  }else if(c.state==='returning'){
   const b=c.base;
   if(!b||b.slots[c.slot]!==c){c.state='left';c.leftT=10;c.base=null}
   else{
    const sp=b.slotPos[c.slot];
    const outside=!(c.x>b.bx0-1&&c.x<b.bx1+1&&c.z>b.bz0-1&&c.z<b.bz1+1);
    const tx=outside?b.driveIn.x:sp.x,tz=outside?b.driveIn.z:sp.z;
    const d=Math.hypot(tx-c.x,tz-c.z);
    const diff=angDiff(c.yaw,Math.atan2(tx-c.x,tz-c.z));c.yaw+=clamp(diff,-dt*5,dt*5);
    c.spd=damp(c.spd,outside?24:12,4,dt);
    const st=Math.min(d,c.spd*dt);c.x+=Math.sin(c.yaw)*st;c.z+=Math.cos(c.yaw)*st;c.spin+=c.spd*dt;
    c.coinT-=dt;if(c.coinT<=0){c.coinT=.05;spawnPuff(c.x,c.y+1,c.z,0x7dffb0,1.6,.5)}
    if(outside&&d<4){c.x=b.door.x-b.dir*2;c.z=b.z}
    if(!outside&&(d<1.5||sp.y>1)){parkCar(c,b,c.slot);if(!GAME.headless)spawnBurst(c.x,c.y+2,c.z,0x7dffb0,18);if(b.owner===P)popAt(c.x,c.y+3.5,c.z,'回来了！','good')}
   }
  }else if(c.state==='parked'){
   const inc=D.carIncome(c)*multOf(c.base)*dt;
   if(c.base.owner===P){
    if(atShowroom())P.cash+=inc;else c.pending+=inc;
    c.coinT-=dt;
    if(c.coinT<=0){c.coinT=2+rand()*1.2;if(!GAME.headless&&Math.hypot(c.x-P.x,c.z-P.z)<46)spawnCoinSprite(c.x,c.y+(c.def.body==='bus'||c.def.body==='van'?3.6:2.6),c.z)}
   }else if(c.base.owner)c.base.owner.cash+=inc*.35;   // 对手赚得慢一点，富豪榜追得上
  }else if(c.state==='left'){
   c.leftT-=dt;
   if(c.leftT<=0){
    if(c.base&&c.base.slots[c.slot]===c)startReturn(c);
    else if(c.claim&&freeSlot(c.claim)>=0){const cl=c.claim;parkCar(c,cl,freeSlot(cl));if(cl.owner===P)celebratePark(c,false)}
    else c.dead=true;
   }
  }
  if(GAME.headless)continue;
  if(c.state!=='parked')c.mesh.visible=true;
  // 3D 同步
  c.mesh.position.set(c.x,c.y+(c.def.body==='hover'?.25+Math.sin(GAME.t*4+c.uid)*.14:0),c.z);
  const lean=c.state==='drive'&&c.spd>5&&dt>0?clamp(-angDiff(c.lastYaw??c.yaw,c.yaw)/dt*.025,-.09,.09):0;
  c.mesh.rotation.set(0,c.yaw,lean);c.lastYaw=c.yaw;
  const far=Math.hypot(c.x-P.x,c.z-P.z)>39;
  c.mesh.userData.far.visible=far;c.mesh.userData.close.visible=!far;
  if(c.npc)c.npc.visible=!far;
  if(!far&&c.mesh.userData.wheels)c.mesh.userData.wheels.forEach(w=>w.rotation.x=c.spin);
  if(c.pillar){c.pillar.userData.ring.scale.setScalar(1+.15*Math.sin(GAME.t*6));c.pillar.userData.beam.material.opacity=(c.race?.62:.3)+.15*Math.sin(GAME.t*5)}
  const lab=c.label;
  lab.sp.position.set(c.x,c.y+(c.def.body==='bus'||c.def.body==='van'?5.25:3.65),c.z);
  const sc=cam.aspect<.75?3.86:4.68;lab.sp.scale.set(sc,sc*.35,1);
  lab.sp.visible=c!==P.car&&(c.state==='road'||c.state==='parked'||c.state==='left')&&Math.hypot(c.x-P.x,c.z-P.z)<(c.race?40:23);
 }
 for(let i=GAME.traps.length-1;i>=0;i--){
  const tr=GAME.traps[i];
  if(tr.armed>0){tr.armed-=dt;continue}
  for(const a of GAME.actors){
   if(a===tr.owner||tr.used)continue;
   const ax=a.mode==='drive'&&a.car?a.car.x:a.x,az=a.mode==='drive'&&a.car?a.car.z:a.z;
   if(Math.hypot(ax-tr.x,az-tr.z)<2.6){
    if(tr.kind==='bear'&&a.mode==='walk'){a.trapT=4;tr.used=true;SFX.trap();spawnBurst(tr.x,1,tr.z,0xd87a38,16);popAt(tr.x,3,tr.z,'夹住了！','good')}
    else if(tr.kind==='banana'&&a.mode==='drive'&&a.car){a.car.slipT=1.1;tr.used=true;SFX.trap();spawnBurst(tr.x,1,tr.z,0xffde38,20);setTimeout(()=>{if(a.mode==='drive')stepOut(a,true)},550);popAt(tr.x,3,tr.z,'滑倒丢车！','good')}
   }
  }
  if(tr.used){scene.remove(tr.m);GAME.traps.splice(i,1)}
 }
}

// ---------- 角色动画 ----------
function syncActorVisuals(dt){
 for(const a of GAME.actors){
  a.slapCd=Math.max(0,a.slapCd-dt);a.slapAnim=Math.max(0,a.slapAnim-dt);
  a.mesh.visible=a===P||Math.hypot(a.x-P.x,a.z-P.z)<73;
  const u=a.mesh.userData;
  if(a.mode==='drive'&&a.car){
   a.mesh.position.set(a.car.x,a.car.y+.75,a.car.z);a.mesh.rotation.set(0,a.car.yaw,0);
   u.body.scale.setScalar(.72);u.sh.visible=false;
   u.ll.rotation.x=u.rl.rotation.x=-1.2;u.la.rotation.x=u.ra.rotation.x=-.9;
   continue;
  }
  u.body.scale.setScalar(1);u.sh.visible=a.y<.6;
  a.mesh.position.set(a.x,a.y,a.z);
  const air=a.stunT>0&&a.y>.3;
  a.mesh.rotation.set(a.stunT>0?(air?GAME.t*13:1.35):0,a.yaw+(a.stunT>0?GAME.t*(air?16:9):0),air?GAME.t*7:0);
  const moving=a.walkT>0;
  u.body.position.y=moving?.06*Math.abs(Math.sin(a.walkT)):.017*Math.sin(3*GAME.t);
  u.ll.rotation.x=moving?Math.sin(a.walkT)*.7:0;u.rl.rotation.x=-u.ll.rotation.x;u.la.rotation.x=-u.ll.rotation.x;
  if(a.slapAnim>0){
   // 先往后拉蓄力（前 30%），再猛挥（后 70%）
   const p=1-a.slapAnim/.34;
   const k=p<.3?-p/.3*.7:Math.sin(((p-.3)/.7)*PI);
   u.ra.rotation.x=-1.9*k;u.ra.rotation.z=-1.0*k;u.glove.scale.setScalar(1+Math.max(0,k)*1.1);
  }else if(!(a.isBot&&a.ai.windup>0)){u.ra.rotation.x=u.ll.rotation.x;u.ra.rotation.z=0;u.glove.scale.setScalar(1)}
 }
}

// ---------- 环境特效 ----------
function updateFxAndEnv(dt){
 C3.CAR_UNI.time.value=GAME.t;
 aurora.userData.tex.offset.x+=dt*.016;
 if(centerTree.userData.star)centerTree.userData.star.rotation.y=-PI/2+.37*Math.sin(GAME.t);
 for(let j=1;j<flakes.length;j+=3){flakes[j]-=dt*(2.4+(j%5)*.4);if(flakes[j]<0)flakes[j]=44}
 snowGeo.attributes.position.needsUpdate=true;
 for(let i=GAME.fx.length-1;i>=0;i--){
  const f=GAME.fx[i];f.t+=dt;
  const u=clamp(f.t/f.dur,0,1);
  if(f.kind==='shock'){f.m.scale.setScalar(.6+u*f.maxR);f.m.material.opacity=(1-u)*.9}
  else if(f.kind==='puff'){f.m.scale.setScalar(f.size*(1-u*.8))}
  else if(f.kind==='coin'){f.m.position.y=f.y0+u*2.4;f.m.scale.setScalar(u<.15?u/.15*.95:.95*(1-Math.max(0,u-.7)/.3))}
  else{f.vy-=26*dt;f.m.position.x+=f.vx*dt;f.m.position.y+=f.vy*dt;f.m.position.z+=f.vz*dt;f.m.rotation.x+=dt*8;f.m.scale.multiplyScalar(1-Math.min(.5,dt*1.6))}
  if(u>=1){scene.remove(f.m);if(f.kind==='shock'){f.m.material.dispose();if(f.own)f.m.geometry.dispose()}GAME.fx.splice(i,1)}
 }
 // 金币堆
 const b=P.base;
 for(let i=0;i<coinStacks.length;i++){
  const c=b.slots[i],g=coinStacks[i];
  let n=0;
  if(c&&c.base===b&&c.state==='parked'&&c.pending>=1&&i<baseCap(b)){const inc=Math.max(1,D.carIncome(c));n=clamp(1+Math.floor(Math.log2(1+c.pending/(inc*3))),1,9)}
  if(g.userData.n!==n){g.userData.n=n;g.children.forEach((m,k)=>m.visible=k<n)}
  if(n)g.rotation.y+=dt*.6;
 }
}

// ---------- 引导目标 ----------
let goal=null;
function computeGoal(){
 goal=null;
 const gd=SAVE.guide;
 if(P.mode==='drive'&&P.car&&(gd<4||isStolen(P.car)||P.car.hotT>0)){goal={x:P.base.driveIn.x,y:1,z:P.base.driveIn.z,text:'开回家',icon:'home',home:true};return}
 if(gd===0){const c=GAME.cars.find(c=>c.tutor&&c.state==='road');if(c)goal={car:c,text:'买它！',icon:'cash'};return}
 if(gd===1){const c=GAME.cars.find(c=>c.state==='left'&&c.claim===P.base);if(c)goal={car:c,text:'上车',icon:'car'};return}
 if(gd===2){
  let best=null,bd=48;
  for(const c of GAME.cars){if(c.state!=='road'||!c.npc||!canJack(P,c))continue;const d=Math.hypot(c.x-P.x,c.z-P.z);if(d<bd){bd=d;best=c}}
  if(best)goal={car:best,text:P.jackCd>0?'买一辆':'扇司机！',icon:P.jackCd>0?'cash':'glove'};
  return;
 }
 if(gd===3){
  GAME.guideT+=.5;if(GAME.guideT>110){SAVE.guide=4;return}
  let best=null,bd=1e9;
  for(const b of BASES){if(b===P.base||b.lockT>0)continue;for(const c of b.slots){if(!c||c.base!==b||c.state!=='parked'||c.slot>=4)continue;const d=Math.hypot(c.x-P.x,c.z-P.z);if(d<bd){bd=d;best=c}}}
  if(best)goal={car:best,text:'去偷！',icon:'thief'};
 }
}
const hintEl=document.createElement('div');hintEl.className='hint';hintEl.hidden=true;$('hud').append(hintEl);
const edgeEls={};
function updateGuides(dt){
 cam.updateMatrixWorld();
 const list=[];
 const add=(id,tx,ty,tz,col,icon)=>list.push({id,tx,ty,tz,col,icon});
 for(const b of GAME.bots){if(b.mode==='drive'&&b.car&&b.car.base===P.base)add('thief'+b.styleIdx,b.car.x,b.car.y+2,b.car.z,'#ff3a4a','thief')}
 if(GAME.race&&GAME.race.car.state==='road')add('race',GAME.race.car.x,2,GAME.race.car.z,'#ffd23a','star');
 for(const c of GAME.cars){if(c.race&&c.driver&&c.driver!==P&&c.driver.isBot)add('rc'+c.uid,c.x,2,c.z,'#ffd23a','star')}
 let gx,gy,gz;
 if(goal){if(goal.car){gx=goal.car.x;gy=goal.car.y+4.6;gz=goal.car.z}else{gx=goal.x;gy=goal.y+3;gz=goal.z}}
 if(goal&&!goal.home){
  const s=toScreen(gx,gy,gz);
  const k=svg(goal.icon)+goal.text;if(hintEl.dataset.k!==k){hintEl.dataset.k=k;hintEl.innerHTML=k}
  if(s.on){
   hintEl.hidden=false;
   const margin=hintEl.offsetWidth/2+6, y=clamp(s.y-Math.abs(Math.sin(GAME.t*4))*8,58,innerHeight-125);
   let x=clamp(s.x,margin,innerWidth-margin);
   if(y<315)x=Math.max(x,margin+(y<120?120:65));
   if(y<250)x=Math.min(x,innerWidth-margin-110);
   hintEl.style.transform=`translate(${clamp(x,margin,innerWidth-margin)}px,${y}px) translate(-50%,-100%)`
  }
  else{hintEl.hidden=true;add('goal',gx,gy,gz,'#7dffb0',goal.icon)}
  goalArrow.visible=Math.hypot(gx-P.x,gz-P.z)>16;goalArrow.position.set(gx,gy+.4+Math.abs(Math.sin(GAME.t*4))*.8,gz);goalArrow.rotation.y+=dt*3;
 }else{hintEl.hidden=true;goalArrow.visible=false}
 // 地面回家箭头（开车时）
 if(P.mode==='drive'&&P.car){
  const tx=P.base.driveIn.x,tz=P.base.driveIn.z,ddx=tx-P.x,ddz=tz-P.z,dd=Math.hypot(ddx,ddz)||1,yaw=Math.atan2(ddx,ddz);
  chevrons.forEach((m,i)=>{
   const off=((GAME.t*6)%3.6)+4+i*3.6;
   m.visible=off<dd-2;
   m.position.set(P.x+ddx/dd*off,.25,P.z+ddz/dd*off);m.rotation.y=yaw;
  });
 }else chevrons.forEach(m=>m.visible=false);
 // 回家箭头（走路离家远时）
 const hx=P.base.driveIn.x-P.x,hz=P.base.driveIn.z-P.z;
 if(P.mode==='walk'&&Math.hypot(hx,hz)>45&&!goal){homeArrow.visible=true;homeArrow.position.set(P.x,P.y+5+Math.sin(GAME.t*5)*.25,P.z);homeArrow.rotation.y=Math.atan2(hx,hz)}
 else homeArrow.visible=false;
 // 屏幕边缘箭头
 const seen=new Set(),Wd=innerWidth,H=innerHeight,top=Math.min(150,H*.31),bot=H-Math.min(150,H*.31),mg=34;
 for(const e of list){
  const s=toScreen(e.tx,e.ty,e.tz);
  if(s.on&&s.x>mg&&s.x<Wd-mg&&s.y>top&&s.y<bot)continue;
  seen.add(e.id);
  let el=edgeEls[e.id];
  if(!el){el=document.createElement('div');el.className='edge';el.innerHTML=`<svg class="ar" viewBox="-24 -24 48 48"><path d="M24 0L12 -9V9Z" fill="currentColor" stroke="#0008" stroke-width="2"/></svg><span class="ic"></span>`;$('edges').append(el);edgeEls[e.id]=el;el.querySelector('.ic').innerHTML=svg(e.icon)}
  el.style.color=e.col;
  let x=s.x-Wd/2,y=s.y-(top+bot)/2;if(s.behind){x=-x;y=-y;if(Math.abs(y)<1)y=1}
  const ang=Math.atan2(y,x),hw=Wd/2-mg,hh=(bot-top)/2;
  const k=Math.min(hw/Math.max(1e-4,Math.abs(Math.cos(ang))),hh/Math.max(1e-4,Math.abs(Math.sin(ang))));
  let ex=Wd/2+Math.cos(ang)*k,ey=(top+bot)/2+Math.sin(ang)*k;
  if(ex<86&&ey<305)ex=89;
  if(ex>Wd-134&&ey<242)ex=Wd-135;
  if(ex>Wd-105&&ey>H-190)ex=Wd-106;
  el.style.transform=`translate(${ex}px,${ey}px)`;
  el.querySelector('.ar').style.transform=`rotate(${ang}rad)`;
 }
 for(const id in edgeEls)if(!seen.has(id)){edgeEls[id].remove();delete edgeEls[id]}
}

// ---------- HUD ----------
let boardTick=0,lastRate=-1,hudKey='';
function updateHud(dt){
 lockRing.visible=!!nearJack;
 if(nearJack){
  lockRing.position.set(nearJack.x,nearJack.y+.15,nearJack.z);
  lockRing.rotation.z=GAME.t*1.8;
  lockRing.material.color.setHex(nearJack.race?0xffd036:0x39ffe4)
 }
 const left=Math.ceil(streak.until-GAME.t),el=$('streak');
 el.hidden=left<=0;
 if(left>0){
  el.textContent=streak.count+' 连抢 · '+left+'s · 下辆 +'+Math.min(40,10*streak.count)+'%';
  el.classList.toggle('urgent',left<=10)
 }
 if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').className=''}
 if(bannerT>0){bannerT-=dt;if(bannerT<=0)$('banner').className=''}
 if(vignT>0){vignT-=dt;$('vignette').className=(vignT>0&&Math.floor(vignT*5)%2===0)?'on':''}
 if(GAME.comboT>0){GAME.comboT-=dt;if(GAME.comboT<=0){GAME.combo=0;$('combo').className=''}}
 $('coinsN').textContent=D.fmtMoney(P.cash);
 const owing=P.base.slots.reduce((s,c)=>s+(c&&!c.dead&&c.base===P.base&&c.state==='parked'?c.pending:0),0);
 $('owed').hidden=owing<1;if(owing>=1)$('owed').textContent='家里攒了 '+D.fmtMoney(owing);
 const rate=baseIncome(P.base);
 const rk=rate+':'+(GAME.mult2T>0);
 if(rk!==lastRate){lastRate=rk;$('rate').textContent='+'+D.fmtMoney(rate)+'/秒'+(GAME.mult2T>0?' ×2':'')}
 const lk=P.base.lockT>0;
 const lkTxt=lk?IC.lock+'护盾 '+Math.ceil(P.base.lockT)+'s':IC.unlock+'未上锁';
 if($('lockTag').dataset.k!==lkTxt){$('lockTag').dataset.k=lkTxt;$('lockTag').innerHTML=lkTxt;$('lockTag').className='glass '+(lk?'on':'off')}
 $('shopDot').hidden=!((!SAVE.freeClaimed&&SAVE.freeT>=D.FREE_LEGEND_SECS)||SAVE.spinCd<=0);
 // 动作按钮
 const ba=$('btnAct');let k='';
 if(nearMode==='exit')k='blue|'+IC.car('#3cc0ff')+'下车';
 else if(nearMode==='buy'&&nearCar)k='green'+(nearCar.tutor?' pulse':'')+'|'+IC.cash+D.fmtMoney(nearCar.def.price);
 else if(nearMode==='steal'&&nearCar)k='orange|'+IC.thief+'偷车';
 else if(nearMode==='take'&&nearCar)k='green pulse|'+IC.car('#3ae872')+'上车';
 else if(nearMode==='sell'&&nearCar)k='purple|'+IC.cash+'卖 '+D.fmtMoney(D.carValue(nearCar)*.55);
 if(k!==hudKey){hudKey=k;if(!k)ba.hidden=true;else{const i=k.indexOf('|');ba.hidden=false;ba.className='actbtn '+k.slice(0,i);ba.innerHTML=k.slice(i+1)}}
 $('leap').hidden=P.mode!=='walk';const sl=$('btnSlap');
 sl.classList.toggle('hot',!!nearJack&&P.jackCd<=0&&P.mode==='walk');
 sl.classList.toggle('cool',P.mode!=='walk');
 const jc=$('jackCd');jc.hidden=P.jackCd<=0;if(P.jackCd>0)jc.textContent=Math.ceil(P.jackCd);
 const t1=SAVE.traps.bear>0,t2=SAVE.traps.banana>0;
 $('btnTrap1').hidden=!t1;if(t1&&$('btnTrap1').dataset.n!=SAVE.traps.bear){$('btnTrap1').dataset.n=SAVE.traps.bear;$('btnTrap1').innerHTML=IC.trap+'×'+SAVE.traps.bear}
 $('btnTrap2').hidden=!t2;if(t2&&$('btnTrap2').dataset.n!=SAVE.traps.banana){$('btnTrap2').dataset.n=SAVE.traps.banana;$('btnTrap2').innerHTML=IC.oil+'×'+SAVE.traps.banana}
 drawMinimap();
 boardTick-=dt;
 if(boardTick<=0){
  boardTick=.5;
  refreshBaseBadges();computeGoal();
  boardSign.redraw({4:GAME.next[4]-GAME.t,5:GAME.next[5]-GAME.t,6:GAME.next[6]-GAME.t,7:GAME.next[7]-GAME.t});
  const rkL=GAME.rank;const me=rkL.indexOf(P)+1;
  $('rankToggle').innerHTML=IC.trophy+'第 '+me+' 名';
  $('rankList').innerHTML=rkL.map((a,i)=>`<div class="rrow${a===P?' me':''}"><span>${i+1}. ${a===P?'我':a.name}</span><b>${D.fmtMoney(a.cash+baseValue(a.base))}</b></div>`).join('');
 }
}
const mmCvs=$('minimap'),mmCtx=mmCvs.getContext('2d');
function drawMinimap(){
 const w=mmCvs.width,h=mmCvs.height;
 const mx=x=>((x+62)/146)*w,mz=z=>((z+92)/184)*h;
 mmCtx.fillStyle='#3e5482';mmCtx.fillRect(0,0,w,h);
 mmCtx.fillStyle='#232a38';mmCtx.fillRect(mx(-9),0,mx(9)-mx(-9),h);
 mmCtx.fillStyle='#28c8ff';mmCtx.beginPath();mmCtx.arc(mx(28),mz(0),7,0,TAU);mmCtx.fill();
 mmCtx.fillStyle='#22d468';mmCtx.beginPath();mmCtx.arc(mx(28),mz(0),4,0,TAU);mmCtx.fill();
 for(const b of BASES){
  const me=b.owner===P,rx=mx(b.bx0),ry=mz(b.bz0),rw=mx(b.bx1)-rx,rh=mz(b.bz1)-ry;
  mmCtx.fillStyle=me?'#1ce868':b.lockT>0?'#3a64a8':'#'+b.neon.toString(16).padStart(6,'0')+'aa';
  mmCtx.fillRect(rx,ry,rw,rh);
  mmCtx.strokeStyle=me?'#ffffff':b.lockT>0?'#ffe048':'#ffffff55';mmCtx.lineWidth=me?2.5:1;mmCtx.strokeRect(rx,ry,rw,rh);
 }
 for(const c of GAME.cars){
  if(c.state!=='road')continue;
  mmCtx.fillStyle=c.race?(Math.floor(GAME.t*6)%2?'#ffe038':'#fff'):'#dceaff';
  const s=c.race?6:3;mmCtx.fillRect(mx(c.x)-s/2,mz(c.z)-s/2,s,s);
 }
 for(const b of GAME.bots){
  const stole=b.mode==='drive'&&b.car&&b.car.base===P.base;
  mmCtx.fillStyle=stole?(Math.floor(GAME.t*8)%2?'#ff1a30':'#ffe448'):'#ff88c0';
  mmCtx.beginPath();mmCtx.arc(mx(b.x),mz(b.z),stole?5:2.6,0,TAU);mmCtx.fill();
 }
 const px=mx(P.x),py=mz(P.z);
 mmCtx.save();mmCtx.translate(px,py);mmCtx.rotate(-GAME.camYaw);
 mmCtx.fillStyle='rgba(135,239,255,.55)';mmCtx.beginPath();mmCtx.moveTo(0,0);mmCtx.arc(0,0,21,-2.14,-1.0);mmCtx.fill();mmCtx.restore();
 mmCtx.save();mmCtx.translate(px,py);mmCtx.rotate(-P.yaw+PI);
 mmCtx.fillStyle='#fff';mmCtx.strokeStyle='#0c1a34';mmCtx.lineWidth=1.8;
 mmCtx.beginPath();mmCtx.moveTo(0,-7);mmCtx.lineTo(5,6);mmCtx.lineTo(0,3);mmCtx.lineTo(-5,6);mmCtx.closePath();mmCtx.fill();mmCtx.stroke();mmCtx.restore();
}

// ---------- 镜头 ----------
let baseFov=62;
// Slab intersection on the finite segment from the character to the camera.
function cutsBuilding(b,eye){
 let lo=0,hi=1;
 for(const [origin,end,mn,mx] of [[P.x,eye.x,b.bx0-.65,b.bx1+.65],[P.z,eye.z,b.bz0-.65,b.bz1+.65]]){
  const d=end-origin;
  if(Math.abs(d)<.0001){if(origin<mn||origin>mx)return false;continue}
  const a=(mn-origin)/d,c=(mx-origin)/d;
  lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
  if(lo>hi)return false
 }
 return P.y+1+(eye.y-P.y-1)*lo<b.roofY+3
}
function revealPlayer(){
 const floor=floorAt(P);
 for(const b of BASES){
  const cut=cutsBuilding(b,cam.position);
  b.shell.visible=!cut;
  // Laser gates remain readable even while the exterior is hidden.

  b.decks.forEach((g,i)=>g.visible=!cut||FLOOR_Y[i]<=floor);
  if(cut)b.plate.sp.visible=false;
 }
 for(const c of GAME.cars){
  if(c.state!=='parked'||!c.base)continue;
  c.mesh.visible=c.base.decks[Math.floor(c.slot/SLOTS_PER_FLOOR)]?.visible!==false;
  if(!c.mesh.visible)c.label.sp.visible=false
 }
 const vx=cam.position.x-P.x,vz=cam.position.z-P.z;
 for(const {node,r,h} of W.blockers){
  const x=node.position.x-P.x,z=node.position.z-P.z;
  const k=clamp((x*vx+z*vz)/Math.max(.001,vx*vx+vz*vz),0,1);
  node.visible=Math.hypot(x-k*vx,z-k*vz)>r||P.y+1+k*(cam.position.y-P.y-1)>h
 }
}
function updateCamera(dt){
 GAME.shake=Math.max(0,GAME.shake-dt*1.8);
 GAME.fovKick=damp(GAME.fovKick,0,7,dt);
 const snap=dt>=1,drive=P.mode==='drive';
 if(!snap&&$('shade').hidden){
  view.yaw+=((keys.KeyQ?1:0)-(keys.KeyR?1:0))*dt*2.65;
  if(keys.BracketLeft||keys.BracketRight)setPitch(view.pitch+((keys.BracketRight?1:0)-(keys.BracketLeft?1:0))*dt*1.5)
 }
 GAME.camYaw+=angDiff(GAME.camYaw,view.yaw)*(1-Math.exp(-dt*19));
 GAME.camPitch=damp(GAME.camPitch,view.pitch,13,dt);
 if(keys.KeyQ||keys.KeyR||snap)cancelIntro();
 const race=GAME.race;
 const age=race?GAME.t-race.born:0;
 const pull=race?.intro&&age<2.2?Math.sin(PI*age/2.2)*(view.top?3:5):0;
 GAME.camDist=damp(GAME.camDist,view.distance+(drive?3.25:0)+pull,10,dt);
 // Smooth the orbit parameters, not the world coordinates. Fast turns cannot cut through the player.
 const pitch=GAME.camPitch,dist=GAME.camDist,yaw=GAME.camYaw;
 const top=clamp((pitch-.54)/.78,0,1),shake=GAME.shake*(1-.73*top);
 const floor=floorAt(P);
 const targetY=Math.max(floor,P.y*.62+floor*.38)+(drive?2.35:2.58)-top*1.4;
 view.aimY=damp(view.aimY,targetY,14,dt);
 const reach=dist*Math.cos(pitch);
 cam.position.set(P.x+Math.sin(yaw)*reach+(rand()-.5)*shake,view.aimY+Math.sin(pitch)*dist+(rand()-.5)*shake,P.z+Math.cos(yaw)*reach);
 const f=baseFov-GAME.fovKick*(1-.8*top);
 if(Math.abs(cam.fov-f)>.01){cam.fov=f;cam.updateProjectionMatrix()}
 cam.lookAt(P.x,view.aimY,P.z);
 revealPlayer()
}
// 自动画质：帧率掉了先降分辨率，再关阴影
let quality=0,fpsAcc=0,fpsN=0,fpsT=0;
function pixelRatioFor(q){return [Math.min(2,Math.max(innerWidth<620?1.5:1,devicePixelRatio)),1.1,.85][q]}
function resize(){
 cam.aspect=innerWidth/innerHeight;baseFov=cam.aspect<.7?66:62;cam.fov=baseFov;cam.updateProjectionMatrix();
 renderer.setPixelRatio(pixelRatioFor(quality));renderer.setSize(innerWidth,innerHeight,false);
}
onresize=resize;resize();
function autoQuality(rawDt){
 if(document.hidden)return;
 fpsT+=rawDt;fpsAcc+=rawDt;fpsN++;
 if(fpsT>=2.5){
  const fps=fpsN/fpsAcc;fpsT=fpsAcc=fpsN=0;
  if(fps<38&&quality<2&&GAME.t>4){
   quality++;renderer.setPixelRatio(pixelRatioFor(quality));renderer.setSize(innerWidth,innerHeight,false);
   if(quality>=2){renderer.shadowMap.enabled=false;scene.traverse(o=>{if(o.material&&!Array.isArray(o.material))o.material.needsUpdate=true})}
  }
 }
}

// ---------- 模拟一步（渲染无关，可快进） ----------
function step(dt){
 GAME.t+=dt;
 if(parkedCount(P.base)>0&&GAME.raidCd>0)GAME.raidCd-=dt;
 if(SAVE.spinCd>0)SAVE.spinCd=Math.max(0,SAVE.spinCd-dt);
 if(GAME.mult2T>0)GAME.mult2T=Math.max(0,GAME.mult2T-dt);
 if(!SAVE.freeClaimed&&SAVE.freeT<D.FREE_LEGEND_SECS)SAVE.freeT+=dt;
 GAME.paintT-=dt;if(GAME.paintT<=0)restockPaints();
 updatePlayer(dt);
 for(const b of GAME.bots)updateBot(b,dt);
 updateCarsAndTraps(dt);
 updateNpcs(dt);
 scanInteract();
 if(GAME.stats.firstUp==null&&GAME.stats.firstCar!=null&&P.cash>=1500)GAME.stats.firstUp=+GAME.t.toFixed(1);
}

let last=performance.now(),saveTick=3;
function tick(now){
 const gap=Math.max(0,(now-last)/1000);last=now;
 frame(Math.min(.05,gap),gap<.25);
 requestAnimationFrame(tick);
}
function frame(rawDt,sample=true){
 let dt=rawDt;
 if(GAME.hitstop>0){GAME.hitstop-=rawDt;dt=0}
 else if(GAME.slowT>0){GAME.slowT-=rawDt;dt=rawDt*(GAME.slowT>.12?.28:.6)}
 const open=!$('shade').hidden;
 if(!open&&dt>0){
  step(dt);SFX.tick(rawDt);
  if((saveTick-=rawDt)<=0){saveTick=4;syncSaveSlots()}
 }
 updateBaseVisuals(rawDt);
 syncActorVisuals(dt);
 updateFxAndEnv(dt);
 updateCamera(GAME.t<.06?2:rawDt);
 cam.updateMatrixWorld();
 // 价签防重叠（稀有车优先）
 const tags=[];
 for(const c of GAME.cars.filter(c=>c.label.sp.visible).sort((a,b)=>(b.race?1:0)-(a.race?1:0)||a.label.sp.position.distanceToSquared(cam.position)-b.label.sp.position.distanceToSquared(cam.position))){
  if(view.top){
   // Lift labels in screen space so the roof remains visible from overhead.
   const sp=c.label.sp;
   const scale=clamp(GAME.camDist/25,.72,1.42)*(cam.aspect<.75?4.6:5.75);
   sp.scale.set(scale,scale*.35,1);
   sp.position.set(c.x,c.y+3.2,c.z).addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1),2.7);
   if(Math.hypot(c.x-P.x,c.z-P.z)>17&&!c.race){sp.visible=false;continue}
  }
  const q=c.label.sp.position.clone().project(cam);
  if(q.z>1||q.z<0||Math.abs(q.x)>1||tags.some(t=>Math.abs(t.x-q.x)<(cam.aspect<.75?.56:.21)&&Math.abs(t.y-q.y)<.135))c.label.sp.visible=false;
  else tags.push(q);
 }
 const sx=Math.round(P.x/3)*3,sz=Math.round(P.z/3)*3;
 sun.target.position.set(sx,0,sz);sun.position.set(sx+42,72,sz+38);
 updateHud(rawDt);updateGuides(rawDt);if(sample)autoQuality(rawDt);
 renderer.render(scene,cam);
}
requestAnimationFrame(tick);
window.addEventListener('pagehide',syncSaveSlots);

// ---------- ?dev：快进模拟 + 自动玩家（核对节奏与经济） ----------
function autoBrain(dt){
 if(!$('shade').hidden&&GAME.swapAuto){GAME.swapAuto();return {x:0,z:0}}
 let tx=null,tz=null;
 const go=(x,z)=>{tx=x;tz=z};
 if(P.mode==='drive'){go(P.base.driveIn.x,P.base.driveIn.z)}
 else{
  const thief=GAME.bots.find(b=>b.mode==='drive'&&b.car&&b.car.base===P.base);
  const owed=P.base.slots.reduce((s,c)=>s+(c&&c.base===P.base&&c.state==='parked'?c.pending:0),0);
  if(thief){go(thief.car.x,thief.car.z);if(Math.hypot(thief.car.x-P.x,thief.car.z-P.z)<6)doSlap(P)}
  else if(owed>Math.max(150,P.cash*.6)){goHome()}
  else{
   const fs=freeSlot(P.base);
   if(fs<0&&P.base.floors<NFLOORS&&P.cash>=D.FLOOR_PRICE[P.base.floors]){P.cash-=D.FLOOR_PRICE[P.base.floors];P.base.floors++;if(GAME.stats.firstUp==null)GAME.stats.firstUp=+GAME.t.toFixed(1)}
   let tgt=null,mode='';
   const left=GAME.cars.find(c=>c.state==='left'&&c.claim===P.base);
   const worstInc=fs>=0?0:D.carIncome(P.base.slots[findWorstSlot(P.base)]||{def:{inc:0,price:0},slot:1});
   if(left){tgt=left;mode='take'}
   else if(GAME.race&&GAME.race.car.state==='road'&&Math.hypot(GAME.race.car.x-P.x,GAME.race.car.z-P.z)<60&&(P.jackCd<=0||P.cash>=GAME.race.car.def.price)){tgt=GAME.race.car;mode=P.jackCd<=0?'jack':'buy'}
   else{
    const tut=GAME.cars.find(c=>c.tutor&&c.state==='road');
    if(tut){tgt=tut;mode='buy'}
    else{
     let bv=-1;
     for(const c of GAME.cars){
      if(c.state!=='road'||Math.abs(c.z-P.z)>50)continue;
      if(c.def.inc<=worstInc*1.3)continue;
      const canBuy=P.cash>=c.def.price,canJk=c.npc&&P.jackCd<=0&&canJack(P,c);
      if(!canBuy&&!canJk)continue;
      const v=c.def.inc-Math.hypot(c.x-P.x,c.z-P.z)*.05;
      if(v>bv){bv=v;tgt=c;mode=canJk?'jack':'buy'}
     }
    }
   }
   if(tgt){
    go(tgt.x,tgt.z);
    const d=Math.hypot(tgt.x-P.x,tgt.z-P.z);
    if(mode==='take'&&d<7)tryStealCar(P,tgt);
    else if(mode==='buy'&&d<7)tryBuyCar(P,tgt);
    else if(mode==='jack'&&d<D.GEAR[P.glove].range+1.2)doSlap(P);
   }else go(P.base.driveIn.x+8*P.base.dir,P.base.driveIn.z);
  }
 }
 if(tx==null)return {x:0,z:0};
 const ddx=tx-P.x,ddz=tz-P.z,l=Math.hypot(ddx,ddz);
 if(l<.8)return {x:0,z:0};
 return {x:ddx/l,z:ddz/l};
}
if(DEV){
 window.__g={GAME,P,BASES,D,step,SAVE,
  run(sec,{auto=true,dt=1/30}={}){
   GAME.auto=auto;GAME.headless=true;
   const n=Math.round(sec/dt);
   for(let i=0;i<n;i++){
    if(!$('shade').hidden){if(GAME.swapAuto)GAME.swapAuto();else closeModal()}
    step(dt);
    for(const a of GAME.actors){a.slapCd=Math.max(0,a.slapCd-dt);a.slapAnim=Math.max(0,a.slapAnim-dt)}
   }
   for(const f of GAME.fx)f.t=f.dur;updateFxAndEnv(0);
   GAME.headless=false;GAME.auto=false;
   return this.report();
  },
  report(){
   const S=GAME.stats;
   return {t:+GAME.t.toFixed(1),cash:Math.floor(P.cash),rate:baseIncome(P.base),cars:parkedCount(P.base),floors:P.base.floors,
    firstCar:S.firstCar,firstUp:S.firstUp,thefts:S.thefts,recovered:S.recovered,lostCars:S.lostCars,jacks:S.jacks,buys:S.buys,
    races:S.races,raceWin:S.raceWin,raceLose:S.raceLose,npcCatch:S.npcCatch,steals:S.steals,guide:SAVE.guide,
    bots:GAME.bots.map(b=>({n:b.name,cars:parkedCount(b.base),cash:Math.floor(b.cash)}))};
  },
  race(){const c=spawnRoadCar(D.CARS[15],{lane:-1,z:P.z+40});if(!c.race)startRace(c);return c},
  frames(n=1,dt=1/60){for(let i=0;i<n;i++)frame(dt,false)},
  theft(){GAME.raidCd=0},openShop,goHome,doSlap:()=>doSlap(P)
 };
}
window.SC_QA={GAME,P,BASES,D,doSlap,tryBuyCar,tryStealCar,tryJack,openShop,goHome,spawnRoadCar,startRace};

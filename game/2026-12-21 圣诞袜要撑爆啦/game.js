// 圣诞袜要撑爆啦 v2 · 主流程（渲染 / 输入 / 动画 / 界面 / 存档）
(function(){
'use strict';
const T=THREE,R=SockRules,A=SockAudio;
const $=id=>document.getElementById(id);
const app=$('app');
const {sin,cos,PI,abs,min,max,random,sqrt,atan,asin,round}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,u)=>a+(b-a)*u;
const Q=new URLSearchParams(location.search);

/* ---------- 存档 ---------- */
const SAVE='sts2.save';
const DESIGN_AT=[0,3,8,15,25,40,60,85];
const UPG_INFO={yarn:['结实毛线','u-yarn'],cuff:['大袜口','u-cuff'],time:['加时','u-time'],value:['值钱玩具','u-value'],gold:['金袜子','u-gold'],calm:['安神铃铛','u-calm']};
let save={best:0,bestStars:0,wallet:0,total:0,upg:{yarn:0,cuff:0,time:0,value:0,gold:0,calm:0},tut:0,muted:0,seen:1};
try{const s=JSON.parse(localStorage.getItem(SAVE)||'null');if(s)save=Object.assign(save,s,{upg:Object.assign(save.upg,s.upg||{})})}catch(e){}
const persist=()=>{try{localStorage.setItem(SAVE,JSON.stringify(save))}catch(e){}};
const unlockedN=()=>DESIGN_AT.filter(x=>save.total>=x).length;
A.setMuted(!!save.muted);

/* ---------- 渲染器 ---------- */
const LOW=Q.has('low');
const renderer=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
renderer.shadowMap.enabled=!LOW;renderer.shadowMap.type=T.PCFSoftShadowMap;
let DPR=min(devicePixelRatio||1,LOW?1.25:2);
const scene=new T.Scene();scene.background=new T.Color(0x1a0c0c);
const cam=new T.PerspectiveCamera(40,9/16,.1,80);
const CAM={x:0,y:1.1,z:12.8,ly:.55};
const ART=SockArt.create(T,renderer,scene,{low:LOW});
const lin=ART.lin,FLOOR=ART.FLOOR,CY=ART.CY,DROP_Y=ART.DROP_Y,TV=1.35;

const hemi=new T.HemisphereLight(lin(0xffd8b0),lin(0x3a1a10),.55);scene.add(hemi);
const fireL=new T.PointLight(lin(0xff8a3a),3.2,10,1.6);fireL.position.set(0,FLOOR+.9,-2.2);scene.add(fireL);
const key=new T.SpotLight(lin(0xffe2c0),1.5,40,.5,.6,1);key.position.set(-4,8,9);key.target.position.set(.2,0,-1);
key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0008;key.shadow.camera.near=4;key.shadow.camera.far=30;scene.add(key,key.target);
const rim=new T.DirectionalLight(lin(0x9ab8ff),.45);rim.position.set(5,3,-2);scene.add(rim);
const treeGlow=new T.PointLight(lin(0xffb070),.8,6,2);treeGlow.position.set(-2.6,0,-.8);scene.add(treeGlow);

const room=ART.room();scene.add(room);
// 壁炉台上的收藏袜
const MINI_X=[-2.35,2.35,-1.85,1.85,-1.35,1.35,-.85,.85];
const minis=MINI_X.map((x,i)=>{const m=ART.miniStocking(i);m.scale.setScalar(.27);m.position.set(x,-.12,-1.92);m.rotation.z=(i%2?-.06:.06);m.visible=false;scene.add(m);return m});
const refreshMinis=()=>{const n=unlockedN();minis.forEach((m,i)=>m.visible=i<n)};
refreshMinis();

/* ---------- 绸带 + 袜子 ---------- */
const L=4.6,LOOPX=-.6,LOOPY=.36;
const PIV=new T.Group();PIV.position.set(LOOPX,CY+LOOPY+L,0);scene.add(PIV);
const holder=new T.Group();holder.position.set(-LOOPX,-L-LOOPY,0);PIV.add(holder);
const ribbon=new T.Mesh(new T.BoxGeometry(.07,L+.1,.02),new T.MeshStandardMaterial({color:lin(0xc8142e),roughness:.5,metalness:.1}));ribbon.position.y=-L/2;ribbon.castShadow=true;PIV.add(ribbon);
let sock=null,sockDesign=0;
const bowM=ART.bow();bowM.visible=false;
const ringMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false});
const ring=new T.Mesh(new T.TorusGeometry(.62,.05,8,40),ringMat);ring.rotation.x=PI/2;ring.scale.set(1,.82,1);ring.position.y=.24;
function newSock(d){
 if(sock){holder.remove(sock.root);sock.mesh.geometry.dispose();sock.mat.dispose()}
 sockDesign=d;sock=ART.stocking(d);holder.add(sock.root);sock.root.add(bowM);bowM.position.set(0,.32,.5);bowM.visible=false;sock.root.add(ring);
}
newSock(0);

/* ---------- 投放爪 + 玩具 ---------- */
const claw=ART.claw();claw.position.set(0,DROP_Y+.36,0);scene.add(claw);
let held=null,heldId=null;
function setHeld(id){
 if(held){scene.remove(held);held=null}
 heldId=id;if(!id)return;
 held=ART.toy(id);held.scale.setScalar(R.TOYS[id].r*TV);held.position.set(0,DROP_Y,0);scene.add(held);held.userData.pop=0;
}
const guideG=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(0,-1,0)]);
const guide=new T.Line(guideG,new T.LineDashedMaterial({color:0xffffff,dashSize:.12,gapSize:.12,transparent:true,opacity:.35}));guide.computeLineDistances();scene.add(guide);
// 预告：两个泡泡里的玩具
const qMesh=[null,null],qId=[null,null];
function setQueue(ids){for(let i=0;i<2;i++){if(qId[i]===ids[i])continue;if(qMesh[i])scene.remove(qMesh[i]);qId[i]=ids[i];qMesh[i]=ids[i]?ART.toy(ids[i]):null;if(qMesh[i]){qMesh[i].userData.mesh.castShadow=false;scene.add(qMesh[i])}}}
const _v=new T.Vector3();
function screenToWorld(px,py,z){
 const r=app.getBoundingClientRect();_v.set((px-r.left)/r.width*2-1,-(py-r.top)/r.height*2+1,.5).unproject(cam);
 const d=_v.sub(cam.position).normalize();const t=(z-cam.position.z)/d.z;return cam.position.clone().add(d.multiplyScalar(t));
}
function worldToScreen(v){const p=v.clone().project(cam);return {x:(p.x+1)/2*100,y:(1-p.y)/2*100}}

/* ---------- 小猫 ---------- */
const cat=ART.cat();cat.position.set(-1.55,FLOOR,1.05);cat.rotation.y=-.35;cat.scale.setScalar(.95);scene.add(cat);
const CU=cat.userData;
function scareCat(){if(CU.state==='scared')return;CU.state='scared';CU.t=0;CU.open.visible=true;CU.shut.visible=false;A.cat()}
function updateCat(t,dt){
 CU.t+=dt;const b=CU.body;
 if(CU.state==='sleep'){b.position.y=0;b.scale.set(1,1+sin(t*1.6)*.03,1);CU.tail.rotation.y=sin(t*.8)*.15;CU.head.rotation.set(0,0,0);b.rotation.set(0,0,0)}
 else if(CU.state==='scared'){const u=CU.t;
  const jump=u<.7?sin(u/.7*PI)*1.1:0;b.position.y=jump;b.scale.set(1.12,1.25,1.12);b.rotation.z=u<.7?sin(u/.7*PI)*.3:0;CU.tail.rotation.set(0,0,-1.1);CU.head.rotation.x=-.2;
  if(u>1.6){CU.state='awake';CU.t=0}}
 else if(CU.state==='awake'){b.position.y=0;b.scale.set(1,1.05,1);CU.tail.rotation.set(0,sin(t*3)*.4,-.3);CU.head.rotation.y=sin(t*1.2)*.4;
  if(CU.t>2.4){CU.state='sleep';CU.open.visible=false;CU.shut.visible=true;CU.tail.rotation.set(0,0,0)}}
}

/* ---------- 地上的玩具 / 碎布 ---------- */
const pile=[];
function addPile(id,pos,vel){
 const m=ART.toy(id);const r=R.TOYS[id].r*TV;m.scale.setScalar(r);m.position.copy(pos);scene.add(m);
 pile.push({m,r,vx:vel.x,vy:vel.y,vz:vel.z,spin:(random()-.5)*10,rest:0,ax:random()*6,az:random()*6});
 while(pile.length>36){const o=pile.shift();scene.remove(o.m)}
}
const SHARD_N=60;
const shardG=new T.PlaneGeometry(.22,.16,2,1);{const p=shardG.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,abs(p.getX(i))*.25)}shardG.computeVertexNormals();
const shardMat=new T.MeshStandardMaterial({roughness:.95,side:T.DoubleSide});
const shards=new T.InstancedMesh(shardG,shardMat,SHARD_N);shards.instanceMatrix.setUsage(T.DynamicDrawUsage);
for(let i=0;i<SHARD_N;i++)shards.setColorAt(i,new T.Color(1,1,1));
shards.count=0;scene.add(shards);
const shardS=[];let shardNext=0;
const _m=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(),_s=new T.Vector3();
function spawnShards(pos,hex,n){const c=lin(hex);for(let i=0;i<n;i++){const k=shardNext++%SHARD_N;
 shardS[k]={x:pos.x+(random()-.5)*.6,y:pos.y+(random()-.5)*1.4,z:pos.z+(random()-.5)*.4,vx:(random()-.5)*9,vy:3+random()*6,vz:(random()-.3)*3,rx:random()*6,ry:random()*6,rz:random()*6,w:(random()-.5)*14,rest:0,s:.8+random()*.8};
 shards.setColorAt(k,c)}shards.instanceColor.needsUpdate=true;shards.count=min(SHARD_N,max(shards.count,shardNext))}
function updatePile(dt){
 for(const o of pile){if(o.rest>1.5)continue;
  o.vy-=16*dt;o.m.position.x+=o.vx*dt;o.m.position.y+=o.vy*dt;o.m.position.z+=o.vz*dt;o.ax+=o.spin*dt;o.az+=o.spin*.7*dt;o.m.rotation.set(o.ax,0,o.az);
  const fy=FLOOR+o.r*.85;if(o.m.position.y<fy){o.m.position.y=fy;o.vy=abs(o.vy)>1.2?-o.vy*.38:0;o.vx*=.72;o.vz*=.72;o.spin*=.6;if(abs(o.vy)<.5&&abs(o.vx)<.15)o.rest+=dt;if(abs(o.vy)>1.5)A.thud()}
  if(abs(o.m.position.x)>3.1){o.vx*=-.5;o.m.position.x=Math.sign(o.m.position.x)*3.1}
  if(o.m.position.z<-1.7){o.vz=abs(o.vz)*.5;o.m.position.z=-1.7}if(o.m.position.z>1.3){o.vz=-abs(o.vz)*.5;o.m.position.z=1.3}
  if(CU.state==='sleep'&&o.m.position.distanceTo(cat.position)<.9&&o.vy<-2)scareCat();
 }
 let any=false;
 for(let k=0;k<shards.count;k++){const s=shardS[k];if(!s)continue;
  if(s.rest<1){any=true;s.vy-=9*dt;s.vx*=1-1.5*dt;s.vz*=1-1.5*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.rx+=s.w*dt;s.rz+=s.w*.6*dt;
   if(s.y<FLOOR+.02){s.y=FLOOR+.02;s.vy=0;s.vx*=.4;s.vz*=.4;s.rx=-PI/2;s.rz*=.9;s.w*=.3;s.rest+=dt*2}
   if(s.z<-1.8)s.z=-1.8;
   _q.setFromEuler(_e.set(s.rx,s.ry,s.rz));_m.compose(_s.set(s.x,s.y,s.z),_q,new T.Vector3(s.s,s.s,s.s));shards.setMatrixAt(k,_m)}}
 if(any)shards.instanceMatrix.needsUpdate=true;
}
function clearPile(){for(const o of pile)scene.remove(o.m);pile.length=0;shards.count=0;shardNext=0;shardS.length=0}

/* ---------- 袜子里的玩具（鼓包 + 冒出袜口） ---------- */
const ANG=[PI/2,.35,PI-.35,PI/2+.75,PI/2-.75,.1,PI-.1];
let vis=[];   // 与规则里的 contents 一一对应
function addVis(item,idx){
 const id=item.id,t=R.TOYS[id];
 const a=ANG[idx%ANG.length]+(random()-.5)*.3;
 const v={id,item,a,amp:.1+t.r*.34,w:t.r*1.15/ART.PLEN,p:3,extra:[],top:null};
 if(id==='giraffe'){v.amp*=1.5;v.w*=2.2;v.p=6}
 if(id==='dino'){v.p=6;v.amp*=1.2}
 if(id==='cane'){v.w*=1.8;v.p=5}
 if(id==='ball'){v.amp*=1.45;v.w*=1.3}
 if(id==='spiky'){v.p=14;v.extra=[-.45,.45]}
 if(id==='yarn'){v.amp*=.4}
 vis.push(v);
}
function clearVis(){for(const v of vis)if(v.top)v.top.parent&&v.top.parent.remove(v.top);vis=[]}
const bumps=[];
function buildBumps(g){
 bumps.length=0;const f=g.f();
 for(let k=0;k<vis.length;k++){const v=vis[k],it=v.item;
  const u=clamp(1-((it.f0+(it.f1||it.f0))/2)*.95,.04,.97);
  let amp=v.amp*(.7+.6*f);
  if(it.id==='puffer')amp*=1+(8-(it.inflate||0))/8*.9;
  bumps.push({u,a:v.a,amp,w:v.w,p:v.p});
  for(const da of v.extra)bumps.push({u:u+da*.03,a:v.a+da,amp:amp*.8,w:v.w*.6,p:v.p});
 }
 return bumps;
}
function updateTops(g){
 // 最上面几个玩具冒出袜口
 let shown=0;
 for(let k=vis.length-1;k>=0;k--){const v=vis[k],f1=v.item.f1||0;
  const want=f1>.68&&shown<4&&!v.sinking;
  if(want&&!v.top){v.top=ART.toy(v.id);v.top.scale.setScalar(R.TOYS[v.id].r*TV*.9);sock.root.add(v.top);v.topR=[(random()-.5)*.8,(random()-.5)*.8,(random()-.5)*.6];v.topX=((k*.37)%.5)-.25;v.topZ=((k*.53)%.36)-.18;v.topU=0}
  if(v.top){v.top.visible=want;if(want){shown++;v.topU=min(1,v.topU+.06);const fn=g.f();const y=-.12+clamp((f1-.68)/.32)*.62+(fn-f1)*1.4;v.top.position.set(v.topX,mix(-.6,y,v.topU),v.topZ);v.top.rotation.set(...v.topR)}}
 }
}

/* ---------- 界面工具 ---------- */
const pops=$('pops');
function pop(text,pos,cls){const d=document.createElement('div');d.className='pop '+(cls||'');d.textContent=text;
 const s=pos.isVector3?worldToScreen(pos):pos;d.style.left=s.x+'%';d.style.top=s.y+'%';pops.appendChild(d);setTimeout(()=>d.remove(),1000)}
let bannerT=0;
function banner(t,dur=1.4){const b=$('banner');b.textContent=t;b.classList.add('on');bannerT=dur}
const flash=$('flash');
function flashCol(c,o=.5){flash.style.transition='none';flash.style.background=c;flash.style.opacity=o;requestAnimationFrame(()=>{flash.style.transition='opacity .5s';flash.style.opacity=0})}
const show=(id,on)=>{$(id).hidden=!on};

/* ---------- 游戏流程 ---------- */
let mode='home',g=null,timeScale=1,slowT=0,shake=0,dispScore=0,lastSec=99,creakT=0;
let fallMesh=null,fallT=0,sinking=[],cashAnim=0,dropIn=0,tapBuf=0,tutStage=0,endT=0,lastMult=1,clawOpen=0,goldOn=0;
const wob={a:0,t:0},swing={phi:0,last:0,vel:0};

function pickDesign(){const n=unlockedN();if(n<=1)return 0;let d;do{d=Math.floor(random()*n)}while(d===sockDesign);return d}

function startGame(){
 A.unlock();
 g=R.create({upg:save.upg});mode='play';tapBuf=0;
 $('chargeStars').innerHTML='<svg><use href="#i-star"/></svg>'.repeat(g.cfg.goldN);
 show('goals',false);show('hotDial',false);delete $('chargeStars').dataset.count;
 $('cashBtn').classList.remove('tying');
 clearPile();clearVis();sinking.forEach(s=>s.m.parent&&s.m.parent.remove(s.m));sinking=[];
 if(fallMesh){scene.remove(fallMesh);fallMesh=null}
 newSock(pickDesign());PIV.position.y=CY+LOOPY+L;dropIn=0;cashAnim=0;
 dispScore=0;lastSec=99;timeScale=1;slowT=0;goldOn=0;endT=0;
 setHeld(g.s.cur);setQueue(g.s.queue);
 show('home',false);show('hud',true);show('panel',false);show('upg',false);show('col',false);
 tutStage=save.tut?0:1;show('tut',tutStage===1);$('tut').classList.remove('cash');
 A.playSong(0);A.setLayer(0);A.setDanger(0);A.setTempo(1);
 g.ev.length=0;
}
function goHome(){
 mode='home';g=null;show('home',true);show('hud',false);show('panel',false);show('tut',false);
 clearPile();clearVis();if(fallMesh){scene.remove(fallMesh);fallMesh=null}
 newSock(pickDesign());PIV.position.y=CY+LOOPY+L;cashAnim=0;dropIn=0;
 setHeld('teddy');setQueue([null,null]);
 A.playSong(1);A.setLayer(1);A.setDanger(0);A.setTempo(.9);
 refreshHome();
}
function refreshHome(){
 $('walletN').textContent=save.wallet;$('bestN').textContent=save.best;
 $('starsHome').innerHTML=[0,1,2].map(i=>`<svg style="width:5.6cqw;height:5.6cqw;${i<save.bestStars?'':'filter:grayscale(1) brightness(.5)'}"><use href="#i-star"/></svg>`).join('');
 $('colN').textContent=unlockedN()+'/8';
 $('upgBtn').classList.toggle('dot',affordable());
 $('colBtn').classList.toggle('dot',unlockedN()>save.seen);
 $('snd').innerHTML=`<svg><use href="#i-${A.muted?'mute':'sound'}"/></svg>`;
}
function affordable(){return R.UPG_IDS.some(id=>save.upg[id]<R.MAXLV&&save.wallet>=R.UPG[id].cost[save.upg[id]])}

function onEvent(e){
 const cuffW=sock.root.getWorldPosition(new T.Vector3());
 switch(e.type){
  case 'toy':break;
  case 'drop':{
   fallMesh=held;held=null;heldId=null;fallT=0;clawOpen=1;A.drop();
   if(tutStage===1)tutStage=2;
   break}
  case 'land':{
   const it=g.s.contents[g.s.contents.length-1];addVis(it,g.s.contents.length-1);
   const t=R.TOYS[e.id];
   wob.a=.05+t.m*.035+(e.q==='rim'?.04:0);wob.t=0;
   if(fallMesh){const m=fallMesh;fallMesh=null;const lp=sock.root.worldToLocal(m.position.clone());sock.root.add(m);m.position.copy(lp);m.rotation.set(0,0,0);
    sinking.push({m,t:0,x0:lp.x,y0:lp.y,rim:e.q==='rim',side:Math.sign(e.d||1),vis:vis[vis.length-1]});vis[vis.length-1].sinking=true}
   A.land(e.q,t.r*2,e.combo);
   const top=cuffW.clone().add(new T.Vector3(0,.9,0));
   if(e.q==='perfect'){pop(g.s.gold>0?'+'+e.val:(e.combo>=2?'正中 ×'+e.combo:'正中!'),top,'big');ART.fx.ring(cuffW.x,cuffW.y+.25,cuffW.z+.2,0xffd23a,22,3.4,.3);ART.fx.burst(cuffW.x,cuffW.y+.3,cuffW.z,0xfff0a0,10,3,.3)}
   else if(e.q==='in')pop('+'+e.val,top,'ok');
   else{pop('+'+e.val,top,'ok');ART.fx.puff(cuffW.x+e.d*.4,cuffW.y+.2,cuffW.z,5,.3,1)}
   ART.fx.puff(cuffW.x,cuffW.y+.15,cuffW.z+.1,4,.25,.8,0xfff6ea);
   if(e.id==='yarn')ART.fx.burst(cuffW.x,cuffW.y,cuffW.z+.3,0xffd23a,22,4,.35);
   if(tutStage===2&&g.s.contents.length>=2)tutStage=3;
   break}
  case 'miss':{
   const t=R.TOYS[e.id];
   if(fallMesh){const m=fallMesh;fallMesh=null;scene.remove(m);
    const nearRim=abs(e.d)<.62+t.r+.25;
    addPile(e.id,m.position.clone(),new T.Vector3((nearRim?-Math.sign(e.d)*2.6:0)+(random()-.5),nearRim?3.2:0,1+random()))}
   A.miss();pop('-1',cuffW.clone().add(new T.Vector3(0,1,0)),'bad');shake=max(shake,.12);
   wob.a=.03;wob.t=0;
   break}
  case 'stitch':{
   A.stitch(8-e.left);shake=max(shake,.08+(8-e.left)*.012);
   const p=sock.root.localToWorld(new T.Vector3(-.2,-.3-e.left*.15,.5));
   ART.fx.fluff(p.x,p.y,p.z,4,0xfff2dc);ART.fx.burst(p.x,p.y,p.z,0xff5a5a,5,2,.2,.4);
   break}
  case 'mend':A.mend();break;
  case 'prick':{A.prick();pop('!',cuffW.clone().add(new T.Vector3(.6,.4,0)),'bad');break}
  case 'gold':{goldOn=1;A.gold();A.playSong(2);banner('GOLD FEVER',1.6);flashCol('rgba(255,210,60,.55)',.6);ART.fx.burst(cuffW.x,cuffW.y,cuffW.z+.3,0xffd23a,40,6,.4,1);break}
  case 'goldEnd':{goldOn=0;A.playSong(0);break}
  case 'burst':{
   if(fallMesh){scene.remove(fallMesh);fallMesh=null}
   if(tutStage===3)show('tut',false);
   A.burst();scareCat();shake=.7;slowT=.55;flashCol('rgba(255,60,60,.6)',.7);
   const base=sock.root.getWorldPosition(new T.Vector3());
   for(const it of e.contents){const p=base.clone().add(new T.Vector3(.2+random()*.5,-1-random()*1.6,.2));addPile(it.id,p,new T.Vector3((random()-.5)*9,3+random()*6,(random()-.2)*2.2))}
   spawnShards(base.clone().add(new T.Vector3(.3,-1.4,0)),parseInt(ART.DESIGNS[sockDesign].base.slice(1),16),24);
   ART.fx.fluff(base.x+.3,base.y-1.4,base.z,40,parseInt(ART.DESIGNS[sockDesign].base.slice(1),16));
   ART.fx.fluff(base.x,base.y,base.z,20,0xfbf7f0);
   ART.fx.confetti(base.x,base.y-1,base.z+.5,30);
   sock.root.visible=false;clearVis();
   sinking.forEach(s=>s.m.parent&&s.m.parent.remove(s.m));sinking=[];
   pop('砰!',base.clone().add(new T.Vector3(.3,-1.2,1)),'big');
   if(e.lost)setTimeout(()=>pop('-'+e.lost,{x:50,y:40},'bad'),250);
   setTimeout(()=>pop('-4s',{x:50,y:12},'bad'),350);
   break}
  case 'cash':{
   A.cash(e.mult);cashAnim=.001;bowM.visible=true;bowM.scale.setScalar(.01);
   const p=cuffW.clone();ART.fx.coins(p.x,p.y+.3,p.z+.3,14+e.mult*3);ART.fx.burst(p.x,p.y+.2,p.z+.3,0xffd23a,30,5,.4);
   pop('+'+e.pay,p.clone().add(new T.Vector3(0,1.1,0)),'cash');
   if(e.qualifies)save.total++;
   const n=unlockedN();if(n>minis.filter(m=>m.visible).length){refreshMinis();A.newDesign();banner('新袜子!',1.6);const mm=minis[n-1];ART.fx.burst(mm.position.x,mm.position.y-.2,mm.position.z+.3,0xffd23a,30,4,.35)}
   persist();
   if(tutStage>=3){tutStage=0;save.tut=1;persist();show('tut',false)}
   break}
  case 'newSock':{
   newSock(pickDesign());clearVis();dropIn=.001;PIV.position.y=CY+LOOPY+L+6;cashAnim=0;bowM.visible=false;
   break}
  case 'over':{
   mode='over';endT=0;A.over();A.stopSong();show('tut',false);
   break}
 }
}

function finish(){
 const s=g.s;const sc=s.score;const stars=R.STARS.filter(x=>sc>=x).length;
 const coins=R.coinsFor(sc);const nb=sc>save.best;
 save.wallet+=coins;if(nb)save.best=sc;save.bestStars=max(save.bestStars,stars);persist();
 $('pTitle').innerHTML='<svg><use href="#i-sock"/></svg>平安夜结束';
 $('stars').innerHTML=[0,1,2].map(i=>`<svg class="${i<stars?'got':'off'}" style="animation-delay:${.2+i*.25}s"><use href="#i-star"/></svg>`).join('');
 for(let i=0;i<stars;i++)setTimeout(()=>A.star(i),200+i*250);
 $('res').textContent=sc;show('newBest',nb);
 $('resSub').innerHTML=`<span><svg><use href="#i-sock"/></svg>${s.cashed}</span><span><svg><use href="#i-boom"/></svg>${s.bursts}</span><span><svg><use href="#i-bow"/></svg>${s.best1}</span>`;
 $('resCoinN').textContent='+'+coins;
 const n=unlockedN(),next=R.STARS[stars];
 const goal=next==null?'三星全亮！':`再得 <strong>${next-sc}</strong> 分，点亮第 ${stars+1} 颗星`;
 const design=n===DESIGN_AT.length?'8 款圣诞袜已集齐！':`再收 <strong>${DESIGN_AT[n]-save.total}</strong> 只解锁${ART.DESIGNS[n].name}袜（×2 起）`;
 $('goals').innerHTML=`<div><svg><use href="#i-star"/></svg><span>${goal}</span></div><div><svg><use href="#i-sock"/></svg><span>${design}</span></div>`;
 show('goals',true);
 $('btns').innerHTML=`<button id="bUpg" class="${affordable()?'dot':''}"><svg><use href="#i-gift"/></svg><i></i></button><button class="main" id="bRetry"><svg><use href="#i-retry"/></svg></button><button id="bHome"><svg><use href="#i-home"/></svg></button>`;
 $('bRetry').onclick=()=>{A.tap();startGame()};$('bHome').onclick=()=>{A.tap();goHome()};$('bUpg').onclick=()=>{A.tap();openUpg()};
 show('panel',true);show('hud',false);
}
function pauseGame(){if(mode!=='play')return;mode='pause';show('goals',false);
 $('pTitle').innerHTML='<svg><use href="#i-pause"/></svg>';$('stars').innerHTML='';$('res').textContent=g.s.score;show('newBest',false);$('resSub').innerHTML='';$('resCoins').style.display='none';
 $('btns').innerHTML=`<button id="bSnd"><svg><use href="#i-${A.muted?'mute':'sound'}"/></svg></button><button class="main" id="bGo"><svg><use href="#i-play"/></svg></button><button id="bHome"><svg><use href="#i-home"/></svg></button>`;
 $('bGo').onclick=resume;$('bHome').onclick=()=>{$('resCoins').style.display='';goHome()};$('bSnd').onclick=()=>{toggleSound();$('bSnd').innerHTML=`<svg><use href="#i-${A.muted?'mute':'sound'}"/></svg>`};
 show('panel',true);
}
function resume(){$('resCoins').style.display='';show('panel',false);mode='play';A.unlock()}
function toggleSound(){A.setMuted(!A.muted);save.muted=A.muted?1:0;persist();A.unlock();refreshHome()}

/* ---------- 升级 / 收藏 ---------- */
function openUpg(){
 show('upg',true);
 const draw=()=>{
  $('upgWallet').textContent=save.wallet;
  $('upgGrid').innerHTML=R.UPG_IDS.map(id=>{const lv=save.upg[id],[nm,ic]=UPG_INFO[id];const mx=lv>=R.MAXLV;const c=mx?0:R.UPG[id].cost[lv];
   return `<div class="card"><svg class="ic"><use href="#${ic}"/></svg><div class="nm">${nm}</div><div class="lv">${[0,1,2,3].map(i=>`<i class="${i<lv?'on':''}"></i>`).join('')}</div>
   <button data-id="${id}" class="${mx?'max':save.wallet<c?'no':''}">${mx?'MAX':`<svg><use href="#i-coin"/></svg>${c}`}</button></div>`}).join('');
  $('upgGrid').querySelectorAll('button').forEach(b=>b.onclick=()=>{const id=b.dataset.id,lv=save.upg[id];if(lv>=R.MAXLV)return;const c=R.UPG[id].cost[lv];
   if(save.wallet<c){A.nope();b.animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:200});return}
   save.wallet-=c;save.upg[id]++;persist();A.buy();draw();refreshHome();
   if($('bUpg'))$('bUpg').classList.toggle('dot',affordable())});
 };draw();
}
$('upgClose').onclick=()=>{A.tap();show('upg',false)};
$('upgPlay').onclick=()=>{A.tap();show('upg',false);startGame()};
function openCol(){
 show('col',true);const n=unlockedN();save.seen=n;persist();refreshHome();
 $('colTitle').textContent=n+'/8';
 $('collectionRule').textContent='收下 ×2 及以上的袜子才计数 · 已收 '+save.total+' 只';
 $('colGrid').innerHTML=ART.DESIGNS.map((D,i)=>{const un=i<n;return `<div class="${un?'':'lock'}"><svg class="s" viewBox="0 0 40 44"><defs><pattern id="pt${i}" patternUnits="userSpaceOnUse" width="40" height="44"><image href="${ART.designThumb(i)}" width="40" height="54" preserveAspectRatio="none"/></pattern></defs><path fill="url(#pt${i})" stroke="#fff3de" stroke-width="2" d="M10 10h16v16c0 3 1 4 4 5l4 1.5c3 1 4 4 3 7s-4 3.5-7 2.5l-14-5c-5-2-6-5-6-9z"/><rect x="8" y="3" width="20" height="9" rx="4" fill="#${new T.Color(D.cuff).getHexString()}"/></svg>${un?'':`<b><svg><use href="#i-sock"/></svg>${DESIGN_AT[i]}</b>`}</div>`}).join('');
}
$('colClose').onclick=()=>{A.tap();show('col',false)};
$('play').onclick=()=>{A.tap();startGame()};
$('upgBtn').onclick=()=>{A.unlock();A.tap();openUpg()};
$('colBtn').onclick=()=>{A.unlock();A.tap();openCol()};
$('snd').onclick=()=>toggleSound();
$('pause').onclick=()=>{A.tap();pauseGame()};
function requestCash(){
 if(mode!=='play'||!g)return;
 if(!g.cash()){A.nope();return}
 tapBuf=0;
 if(g.s.cashPending)paintCash();
}
$('cashBtn').onclick=e=>{e.stopPropagation();requestCash()};

/* ---------- 输入 ---------- */
function tryDrop(){if(mode!=='play'||!g)return;A.unlock();if(!g.drop())tapBuf=.16}
app.addEventListener('pointerdown',e=>{if(e.target.closest('button')||e.target.closest('.panel'))return;A.unlock();tryDrop()});
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='Space'||e.code==='ArrowDown'||e.code==='KeyS'){e.preventDefault();if(mode==='home')startGame();else tryDrop()}
 else if(e.code==='Enter'||e.code==='ArrowUp'||e.code==='KeyE'||e.code==='KeyW'){e.preventDefault();requestCash()}
 else if(e.code==='Escape'||e.code==='KeyP'){if(mode==='play')pauseGame();else if(mode==='pause')resume()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pauseGame()});
app.addEventListener('contextmenu',e=>e.preventDefault());

/* ---------- 尺寸 ---------- */
let W=400,H=700;
function resize(){
 W=app.clientWidth||400;H=app.clientHeight||700;
 renderer.setPixelRatio(DPR);renderer.setSize(W,H,false);
 cam.aspect=W/H;
 const need=2*atan(2.62/(CAM.z*cam.aspect))*180/PI;cam.fov=max(40,need);cam.updateProjectionMatrix();
 ART.fx.resize();
}
addEventListener('resize',resize);resize();
cam.position.set(CAM.x,CAM.y,CAM.z);cam.lookAt(0,CAM.ly,0);

/* ---------- 主循环 ---------- */
let last=performance.now(),t=0,perfAcc=0,perfN=0,perfStage=0;
const homeDemo={th:0};
function solvePhi(x){let ph=asin(clamp(x/(L+LOOPY+.01),-1,1));const a=-LOOPX,b=L+LOOPY;for(let i=0;i<3;i++){const f=LOOPX+a*cos(ph)+b*sin(ph)-x,fp=-a*sin(ph)+b*cos(ph);ph-=f/fp}return ph}
let frozen=false,adv=false;
function frame(now){requestAnimationFrame(frame);const rdt=min(.05,(now-last)/1000);last=now;if(!frozen)update(rdt);renderer.render(scene,cam)}
function update(rdt){
 // 性能看门狗
 if(!adv)perfAcc+=rdt;if(!adv)perfN++;if(perfN>=120){const avg=perfAcc/perfN;perfAcc=0;perfN=0;if(avg>1/40&&perfStage<3){perfStage++;if(perfStage===1){DPR=max(1,DPR*.75);resize()}else if(perfStage===2){DPR=1;resize()}else{renderer.shadowMap.enabled=false;key.castShadow=false}}}
 if(slowT>0){slowT-=rdt;timeScale=.35}else timeScale=mix(timeScale,1,min(1,rdt*6));
 const dt=rdt*timeScale;t+=dt;
 room.userData.update(t,rdt,1+.15*sin(t*7)*sin(t*3.1));
 fireL.intensity=3.0+sin(t*11)*.35+sin(t*17.3)*.25;
 ART.fx.update(dt);updatePile(dt);updateCat(t,dt);

 let cx=0,f=0;
 if(mode==='home'){
  homeDemo.th+=dt*3.2;cx=sin(homeDemo.th)*.85;f=.55;
  if(!vis.length){const ids=['ball','teddy','giraffe','dino','duck'];let f0=0;ids.forEach((id,i)=>{const f1=f0+[.2,.12,.15,.17,.08][i];addVis({id,f0,f1,inflate:0},i);f0=f1})}
 }else if(g){
  if(mode==='play'){
   if(tapBuf>0){tapBuf-=dt;if(g.canDrop()){g.drop();tapBuf=0}}
   g.step(dt);
   for(const e of g.ev)onEvent(e);g.ev.length=0;
  }
  cx=g.cuffX();f=g.f();
  if(mode==='over'){endT+=rdt;if(endT>1.3&&$('panel').hidden)finish()}
 }
 // 绸带摆角
 const phi=solvePhi(cx);swing.vel=(phi-swing.last)/max(1e-4,dt);swing.last=phi;PIV.rotation.z=phi;
 // 收钱：蝴蝶结 → 拉上去；新袜子：从上面落下
 if(cashAnim>0){cashAnim+=dt;bowM.scale.setScalar(min(1,cashAnim*6)*(1+.2*sin(min(1,cashAnim*6)*PI)));if(cashAnim>.25){const u=cashAnim-.25;PIV.position.y=CY+LOOPY+L+u*u*22;if(random()<.6){const p=sock.root.getWorldPosition(_v);ART.fx.burst(p.x,p.y,p.z+.2,0xffd23a,2,1.5,.3,.6)}}}
 if(dropIn>0){dropIn+=dt;const u=min(1,dropIn/.5);const e=1-Math.pow(1-u,3)*cos(u*PI*1.5);PIV.position.y=CY+LOOPY+L+6*(1-e);if(u>=1)dropIn=0}
 // 袜子形变
 if(sock.root.visible||mode!=='play'){
  sock.root.visible=true;
  if(g&&g.s.phase==='burst')sock.root.visible=false;
  wob.t+=dt*13;wob.a*=Math.exp(-dt*3.2);
  const stl=g?g.s.stitches:8;
  sock.update({t,f,bumps:buildBumps(g||{f:()=>f}),wobA:wob.a,wobT:wob.t,tremble:f>.8?(f-.8)*.06:0,heat:stl<=3?(4-stl)/4:0,gold:g&&g.s.gold>0?1:0,stitches:stl,swing:swing.vel*.05});
  sock.setMult(g?g.mult():R.multFor(f));
  if(g)updateTops(g);else updateTops({f:()=>f});
 }
 if(g&&g.s.gold>0&&random()<rdt*14){const p=sock.root.localToWorld(new T.Vector3((random()-.3)*1.2,-random()*2.6,.5));ART.fx.burst(p.x,p.y,p.z,0xffd23a,2,1.2,.35,.7)}
 // 正在往里沉的玩具
 for(let i=sinking.length-1;i>=0;i--){const s=sinking[i];s.t+=dt;const u=s.t/.24;
  if(s.rim&&s.t<.14){s.m.position.x=s.x0+sin(s.t*60)*.05;s.m.rotation.z=sin(s.t*40)*.3}
  else{const k=clamp(s.rim?(s.t-.14)/.2:u);s.m.position.x=mix(s.x0,0,k);s.m.position.y=mix(s.y0,-.75,k*k);}
  if(s.t>(s.rim?.36:.24)){s.m.parent&&s.m.parent.remove(s.m);if(s.vis)s.vis.sinking=false;sinking.splice(i,1)}}
 // 下落中的玩具
 const cw=sock.root.getWorldPosition(new T.Vector3());
 if(fallMesh){fallT+=dt;const k=clamp(fallT/R.TF);fallMesh.position.y=DROP_Y+(cw.y+.18-DROP_Y)*Math.pow(k,1.7);fallMesh.rotation.z+=dt*3}
 // 爪子 + 手上的玩具
 clawOpen=max(0,clawOpen-dt*3);claw.userData.prongs.forEach((p,i)=>p.rotation.z=(i?-1:1)*-clawOpen*.7);
 claw.position.y=DROP_Y+.36+sin(t*2.2)*.03;
 if(g&&mode==='play'&&!held&&g.s.cur&&g.s.ready>.15&&!g.s.fall){setHeld(g.s.cur);held.scale.setScalar(.01)}
 if(mode==='home'&&!held)setHeld('teddy');
 if(held){const r=R.TOYS[heldId].r*TV;held.userData.pop=min(1,held.userData.pop+rdt*5);const s=r*(held.userData.pop<1?1.25-.25*held.userData.pop:1)*min(1,held.userData.pop*1.4);held.scale.setScalar(s);held.position.set(0,DROP_Y+sin(t*2.2)*.03,0);held.rotation.y=sin(t*1.5)*.35}
 // 预判环 + 引导线
 let q=null;
 if(g&&mode==='play'&&g.canDrop()){const pr=g.predict();q=pr&&pr.q}
 const col=q==='perfect'?0xffd23a:q==='in'?0x5cf08a:q==='rim'?0xff9a3a:0xffffff;
 ringMat.color.copy(lin(col)).multiplyScalar(q==='perfect'?2:1.2);ringMat.opacity=mix(ringMat.opacity,q==='perfect'?.95:q==='in'?.55:q==='rim'?.3:0,min(1,rdt*18));
 ring.scale.set(1+.15*f,.82+.12*f,1);
 guide.visible=!!held&&mode==='play';guide.position.set(0,DROP_Y-.3,0);guide.scale.y=max(.1,DROP_Y-.3-(CY+.3));guide.material.opacity=q==='perfect'?.7:.3;guide.material.color.setHex(q==='perfect'?0xffe27a:0xffffff);
 // 预告泡泡
 if(g&&mode==='play')setQueue([g.s.queue[0],g.s.queue[1]]);
 for(let i=0;i<2;i++)if(qMesh[i]){const el=$(i?'q2':'q1').getBoundingClientRect();qMesh[i].visible=el.width>0;if(!el.width)continue;const w=screenToWorld(el.left+el.width/2,el.top+el.height/2,2);qMesh[i].position.copy(w);qMesh[i].scale.setScalar((i?.26:.34)*(R.TOYS[qId[i]].r/.36));qMesh[i].rotation.y=t*1.2+i}
 // 小猫被吵到的阈值：快爆时睁一只眼
 // 镜头
 shake=max(0,shake-rdt*1.6);
 const sx=(random()-.5)*shake*.5,sy=(random()-.5)*shake*.4;
 const zoom=goldOn?-.6:0;
 cam.position.set(CAM.x+sx,CAM.y+sy,CAM.z+zoom);cam.lookAt(0+sx*.5,CAM.ly,0);
 // 音乐层次
 if(mode==='play'&&g){
  A.setTempo(1+.16*f);A.setLayer(f>.8?3:f>.55?2:f>.3?1:0);A.setDanger(g.s.stitches<=3?(4-g.s.stitches)/4*.9:0);
  creakT-=dt;if(f>.55&&creakT<=0){creakT=1.5-(f-.55)*2;A.creak((f-.55)*8)}
 }else A.setDanger(0);
 A.tick(rdt);
 // HUD
 if(mode==='play'&&g)updateHUD();
 if(bannerT>0){bannerT-=rdt;if(bannerT<=0)$('banner').classList.remove('on')}
}
function paintCash(){
 const s=g.s,cb=$('cashBtn'),pending=s.cashPending,has=s.phase==='play'&&s.contents.length>0;
 cb.classList.toggle('off',!has&&!s.fall);
 cb.classList.toggle('tying',pending);
 $('cashN').textContent=pending?'落地收钱':has?'+'+g.payout():'0';
 cb.classList.toggle('hot',!pending&&has&&g.mult()>=3&&s.gold<=0);
 cb.classList.toggle('gold',s.gold>0);
}
function updateFever(){
 const s=g.s,hot=s.gold>0,stars=$('chargeStars');
 const count=hot?g.cfg.goldN:min(g.cfg.goldN,s.streak);
 if(stars.dataset.count!==String(count)){
  stars.dataset.count=count;
  Array.from(stars.children).forEach((el,i)=>el.classList.toggle('lit',i<count));
  stars.setAttribute('aria-label','连续正中 '+count+' / '+g.cfg.goldN);
 }
 show('hotDial',hot);
 if(hot){
  $('hotSec').textContent=(Math.ceil(s.gold*10)/10).toFixed(1);
  $('hotRing').setAttribute('stroke-dashoffset',String(100*(1-s.gold/g.cfg.goldT)));
  $('hotDial').classList.toggle('urgent',s.gold<=1);
 }
}
function updateHUD(){
 const s=g.s;
 dispScore=dispScore+(s.score-dispScore)*.15;if(abs(s.score-dispScore)<1)dispScore=s.score;
 $('score').textContent=round(dispScore);
 const T0=g.cfg.T;$('tRing').setAttribute('stroke-dashoffset',(119.4*(1-s.time/T0)).toFixed(1));
 const sec=Math.ceil(s.time);$('tNum').textContent=sec;
 const low=s.time<10;$('timer').classList.toggle('low',low);$('tRing').setAttribute('stroke',low?'#ff5a6a':'#ffd23a');
 if(low&&sec!==lastSec&&sec>0)A.tick();lastSec=sec;
 paintCash();updateFever();
 if(tutStage===3&&g.s.phase==='play'&&g.mult()>=2){$('tut').classList.add('cash');show('tut',true)}
 else if(tutStage===2||tutStage===3)show('tut',false);
}

// 调试接口（无头测试用）
window.__STS={freeze(b){frozen=b},advance(sec,fn){frozen=true;adv=true;const n=Math.round(sec*60);for(let i=0;i<n;i++){if(fn)fn();update(1/60)}adv=false;renderer.render(scene,cam)},get g(){return g},startGame,goHome,renderer,scene,cam,save,get mode(){return mode},ART,finish};
goHome();
requestAnimationFrame(frame);
})();

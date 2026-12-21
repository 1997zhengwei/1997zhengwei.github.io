// 别把圣诞树压歪了 v2 · 主程序（渲染 / 镜头 / 输入 / 界面）
'use strict';
(function(){
const T=THREE,R=TipRules,A=TipAudio;
const $=id=>document.getElementById(id);
const app=$('app'),fxc=$('fx'),ctx=fxc.getContext('2d');
const {sin,cos,PI,abs,min,max,random,sign,floor,round}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,u)=>a+(b-a)*u;
const IS_TOUCH=matchMedia('(pointer:coarse)').matches;
const LOW=IS_TOUCH&&(navigator.hardwareConcurrency||4)<=4;

/* ---------------- 存档 ---------------- */
const SAVE_KEY='ttt2.save';
const save=Object.assign({stars:[0,0,0,0,0,0],best:0,wallet:0,look:0,owned:[1,0,0,0,0],tut:0,muted:0},(()=>{try{return JSON.parse(localStorage.getItem(SAVE_KEY))||{}}catch(e){return{}}})());
const END=R.LEVELS.length;
save.stars=R.LEVELS.map((_,i)=>Number(save.stars?.[i])||0);
const store=()=>{try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch(e){}};
A.setMuted(!!save.muted);

/* ---------------- 渲染器 ---------------- */
const renderer=new T.WebGLRenderer({canvas:$('gl'),antialias:!LOW,powerPreference:'high-performance'});
renderer.outputEncoding=T.sRGBEncoding;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
let DPR_CAP=IS_TOUCH?1.6:2,W=400,H=700,fxDpr=1;
renderer.setPixelRatio(min(devicePixelRatio||1,DPR_CAP));renderer.setSize(app.clientWidth||400,app.clientHeight||700,false);
const scene=new T.Scene();
const cam=new T.PerspectiveCamera(50,9/16,.3,800);
const ART=TipArt.create(T,renderer,scene,{low:LOW});
const lin=ART.lin;

const hemi=new T.HemisphereLight(lin(0x9fb8ff),lin(0x3a2a2a),.62);
const moon=new T.DirectionalLight(lin(0xd6e2ff),1.15);
moon.castShadow=true;moon.shadow.mapSize.set(LOW?1024:2048,LOW?1024:2048);
Object.assign(moon.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:60});
moon.shadow.bias=-.0008;moon.shadow.normalBias=.03;
const fill=new T.DirectionalLight(lin(0xffc890),.42);fill.position.set(8,4,14);
const warm=new T.PointLight(lin(0xffb860),1.3,13,1.7);
scene.add(hemi,moon,moon.target,fill,warm);

function resize(){
 W=app.clientWidth||400;H=app.clientHeight||700;
 renderer.setPixelRatio(min(devicePixelRatio||1,DPR_CAP));renderer.setSize(W,H,false);
 fxDpr=min(devicePixelRatio||1,2);fxc.width=round(W*fxDpr);fxc.height=round(H*fxDpr);ctx.setTransform(fxDpr,0,0,fxDpr,0,0);
 cam.aspect=W/H;cam.updateProjectionMatrix();
 const sc=renderer.getSize(new T.Vector2()).y*renderer.getPixelRatio()*.5;
 scene.traverse(o=>{if(o.material&&o.material.uniforms&&o.material.uniforms.scale)o.material.uniforms.scale.value=sc});
}
addEventListener('resize',resize);

/* ---------------- 场景背景 ---------------- */
let bg=null,bgId=-1;
function setScene(id){
 if(id===bgId)return;bgId=id;
 if(bg){scene.remove(bg);bg.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
 bg=ART.buildScene(id);scene.add(bg);
 const c=bg.userData.cfg;
 scene.fog=new T.FogExp2(lin(c.fog),.0062);
 hemi.color.copy(lin(c.hemi[0]));hemi.groundColor.copy(lin(c.hemi[1]));
 resize();
}

/* ---------------- 飘雪 ---------------- */
const SNOW_N=LOW?360:620,snowP=new Float32Array(SNOW_N*3);
for(let i=0;i<SNOW_N;i++){snowP[i*3]=(random()-.5)*36;snowP[i*3+1]=random()*40;snowP[i*3+2]=(random()-.5)*30}
const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(snowP,3));
const snow=new T.Points(snowGeo,new T.PointsMaterial({size:.2,map:ART.dotTex,transparent:true,opacity:.92,depthWrite:false,color:0xffffff}));
snow.frustumCulled=false;scene.add(snow);

/* ---------------- 圣诞树 ---------------- */
const treeG=new T.Group();scene.add(treeG);
const starMat=new T.MeshStandardMaterial({color:lin(0xffcf3c),roughness:.22,metalness:.85,emissive:lin(0xffa21a),emissiveIntensity:.25,envMapIntensity:1.4});
const starGeo=ART.starGeo();
let TV=null;
const BULB_PAL=[0xff3355,0xffcf33,0x37e08a,0x3d9dff,0xff6fd0,0xfff0c0].map(lin);
const DARK_BULB=lin(0x1d2733);
const LIGHTS={4:[0xff3044,0xffebbb,0xff91b8,0xffcc55,0xf63355,0xfff4c5].map(lin),5:[0x58ffcc,0x9edbff,0xfaffff,0x27dba1,0x72abff,0xffdf91].map(lin),6:[0xffd95a,0xb682ff,0xff6aae,0xffedc3,0x9583ff,0xffb633].map(lin)};
function buildTree(N,seedBase){
 if(TV){TV.tiers.forEach(t=>{treeG.remove(t.mesh);t.mesh.geometry.dispose()});treeG.remove(TV.trunk);TV.trunk.geometry.dispose();treeG.remove(TV.star)}
 TV={N,endless:!isFinite(N),tiers:[],seed:seedBase||1};
 TV.trunk=new T.Mesh(ART.trunkGeo(),ART.mats.vc);TV.trunk.castShadow=TV.trunk.receiveShadow=true;treeG.add(TV.trunk);
 TV.star=new T.Mesh(starGeo,starMat);TV.star.castShadow=true;TV.star.visible=!TV.endless;treeG.add(TV.star);
 ensureTiers(TV.endless?30:N);
}
function ensureTiers(n){
 while(TV.tiers.length<n){
  const i=TV.tiers.length,r=R.rad(i,TV.N);
  const tg=ART.tierGeo(r,i*13+TV.seed*7);
  const mesh=new T.Mesh(tg.geo,ART.mats.tree);mesh.castShadow=mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;treeG.add(mesh);
  TV.tiers.push({i,r,mesh,bulbs:tg.bulbs,lit:false,litT:0,pal:(i*3)%6,M:new T.Matrix4(),x:0,y:0,rot:0,bend:0,bendV:0,bendT:0});
 }
}
const _col=new T.Color(),_q=new T.Quaternion(),_v=new T.Vector3(),_v2=new T.Vector3(),_s1=new T.Vector3(1,1,1),_e=new T.Euler(),_m=new T.Matrix4(),_m2=new T.Matrix4();
let sway=0,top={x:0,y:0,rot:0};
function layoutTree(theta,playerY,rigid){
 const th=(theta+sway)*PI/180,Href=rigid?.5:max(9,playerY+5);
 let x=0,y=0,prev=0;
 for(const tr of TV.tiers){
  const yn=R.tierY(tr.i),ym=(prev+yn)/2;
  const ph=th*Math.pow(clamp(ym/Href),.8);
  x+=sin(ph)*(yn-prev);y+=cos(ph)*(yn-prev);prev=yn;
  tr.x=x;tr.y=y;tr.rot=-th*Math.pow(clamp(yn/Href),.8)+tr.bend;
  _e.set(0,0,tr.rot);_q.setFromEuler(_e);_v.set(x,y,0);tr.M.compose(_v,_q,_s1);tr.mesh.matrix.copy(tr.M);tr.mesh.matrixWorldNeedsUpdate=true;
 }
 if(!TV.endless){
  const last=TV.tiers[TV.N-1],ph=th*Math.pow(clamp((prev+1)/Href),.8);
  top.x=last.x+sin(ph)*1.05;top.y=last.y+cos(ph)*1.05;top.rot=-ph;
  TV.star.position.set(top.x-sin(top.rot)*.9,top.y+cos(top.rot)*.9,0);TV.star.rotation.set(0,TV.star.rotation.y,top.rot);
 }
 TV.trunk.rotation.z=rigid?-th:0;
}
const worldTip=(tier,side,out)=>{const tr=TV.tiers[tier];return out.copy(ART.tipPos(tr.r,side)).applyMatrix4(tr.M)};
function standPos(tier,side,out){
 if(!TV.endless&&tier>=TV.N)return out.set(top.x,top.y+.15,.5);
 return worldTip(tier,side,out);
}

/* ---------------- 实例：灯泡 / 装饰 / 金币 ---------------- */
function inst(geo,mat,cap,colors){
 const m=new T.InstancedMesh(geo,mat,cap);m.frustumCulled=false;m.castShadow=!LOW;
 // r128 的 setColorAt 按当前 count 分配缓冲：必须在 count=0 之前调用
 if(colors){for(let i=0;i<cap;i++)m.setColorAt(i,new T.Color(1,1,1))}
 m.count=0;
 scene.add(m);return m;
}
const bulbGeo=new T.SphereGeometry(.1,10,8);
const iBulb=inst(bulbGeo,ART.mats.bulb,700,true);iBulb.castShadow=false;
const O=ART.ornGeo;
const iBall=inst(O.ball,ART.mats.ball,160,true),iCap=inst(O.cap,ART.mats.gold,160);
const iGift=inst(O.gift,ART.mats.gift,80,true),iRib=inst(O.ribbon,ART.mats.gold,80);
const iCane=inst(O.cane,ART.mats.cane,80),iStarO=inst(O.star,starMat,80);
const coinGeo=new T.CylinderGeometry(.26,.26,.07,18).rotateX(PI/2);
const coinMat=new T.MeshStandardMaterial({color:lin(0xffcc33),roughness:.2,metalness:.9,emissive:lin(0xff9a00),emissiveIntensity:.35,envMapIntensity:1.5});
const iCoin=inst(coinGeo,coinMat,60);
const glow=ART.glowPoints(1100,true);scene.add(glow.points);
const BALL_PAL=[0xff2a48,0xffc21e,0x2f8cff,0xb04aff,0xdfe6f2,0x22c070,0xff6ac8].map(lin);
const GOLD=lin(0xffc93c);
const ORN_SC=[1.15,1.25,1.5,1.25,1.3],ORN_OFF=[.27,.3,.27,.3,.3];
let ornVis=[];

// 掉落的装饰（翻车 / 压塌）
const bodies=[];const bodyMats=new Map();
function bodyMesh(type,color){
 const geo=type===1?O.cane:type===3?O.gift:type===4?O.star:O.ball;
 const k=type+'_'+color.getHexString();
 if(!bodyMats.has(k))bodyMats.set(k,type===1?ART.mats.cane:type===4?starMat:new T.MeshStandardMaterial({color,roughness:type===3?.5:.22,metalness:type===3?.05:.3,envMapIntensity:1.1}));
 const m=new T.Mesh(geo,bodyMats.get(k));m.castShadow=!LOW;scene.add(m);return m;
}
function dropOrn(v,delay){
 const tr=TV.tiers[v.o.tier];if(!tr)return;
 _v.copy(ART.hangPos(tr.r,v.o.side)).applyMatrix4(tr.M);
 const m=bodyMesh(v.o.type,v.color);m.position.copy(_v);m.scale.setScalar(ORN_SC[v.o.type]);m.visible=!delay;
 bodies.push({m,vx:v.o.side*(1.5+random()*3),vy:2+random()*3,vz:1+random()*2.5,wx:random()*6,wz:random()*6,life:5,delay:delay||0,bounced:0});
}
function updateBodies(dt){
 for(let i=bodies.length-1;i>=0;i--){const b=bodies[i];
  if(b.delay>0){b.delay-=dt;if(b.delay<=0)b.m.visible=true;else continue}
  b.life-=dt;b.vy-=18*dt;b.m.position.x+=b.vx*dt;b.m.position.y+=b.vy*dt;b.m.position.z+=b.vz*dt;b.m.rotation.x+=b.wx*dt;b.m.rotation.z+=b.wz*dt;
  if(b.m.position.y<.22){b.m.position.y=.22;if(b.vy<-2){b.vy*=-.42;b.vx*=.7;b.vz*=.7;b.wx*=.6;if(b.bounced++<1){ART.fx.burst(b.m.position.x,.3,b.m.position.z,0xdfefff,5,3,.3,.4)}}else{b.vy=0;b.vx*=.9;b.vz*=.9}}
  if(b.life<=0){scene.remove(b.m);bodies.splice(i,1)}
 }
}

function updateInstances(dt,t,s){
 const camY=cam.position.y;
 let nb=0;glow.begin();
 const win=s&&s.phase==='win';
 for(const tr of TV.tiers){
  const vis=win||abs(tr.y-camY)<26||screen==='home';
  tr.mesh.visible=vis;
  if(!vis)continue;
  if(tr.lit)tr.litT+=dt;
  const wave=winT>0&&winT>.35+tr.i*.045;
  for(let k=0;k<tr.bulbs.length;k++){
   if(nb>=700)break;
   _v.copy(tr.bulbs[k]).applyMatrix4(tr.M);
   const on=(tr.lit&&tr.litT>k*.06)||wave||screen==='home';
   _m.makeScale(1,1.3,1);_m.setPosition(_v);iBulb.setMatrixAt(nb,_m);
   if(on){
    const c=(LIGHTS[bgId]||BULB_PAL)[(tr.pal+k+(wave?floor(t*4):0))%6];const tw=.75+.25*sin(t*5+k*1.7+tr.i);
    const flash=tr.lit&&tr.litT<.6&&tr.litT>k*.06?1+(.6-tr.litT)*2:1;
    const kk=tw*flash*1.4;_col.setRGB(c.r*kk,c.g*kk,c.b*kk);iBulb.setColorAt(nb,_col);
    glow.put(_v.x,_v.y,_v.z+.05,c.r,c.g,c.b,(wave?1.5:1.05)*tw*flash,.85);
   }else iBulb.setColorAt(nb,DARK_BULB);
   nb++;
  }
 }
 iBulb.count=nb;iBulb.instanceMatrix.needsUpdate=true;if(iBulb.instanceColor)iBulb.instanceColor.needsUpdate=true;
 // 装饰
 let nB=0,nG=0,nC=0,nS=0;
 const om=s?s.omega*PI/180:0;
 for(const v of ornVis){
  const tr=TV.tiers[v.o.tier];if(!tr||!tr.mesh.visible)continue;
  v.pop=min(1,v.pop+dt*5);
  const tgt=-om*.22+sin(t*1.6+v.o.id)*.07;v.av+=((tgt-v.a)*30-v.av*4)*dt;v.a+=v.av*dt;
  const sc=ORN_SC[v.o.type]*(v.pop<1?1+sin(v.pop*PI)*.5:1)*v.pop;
  _m.copy(tr.M).multiply(_m2.makeTranslation(...ART.hangPos(tr.r,v.o.side).toArray())).multiply(_m2.makeRotationZ(v.a)).multiply(_m2.makeTranslation(0,-ORN_OFF[v.o.type]*sc,0)).multiply(_m2.makeScale(sc,sc,sc));
  const ty=v.o.type;
  if(ty===0||ty===2){iBall.setMatrixAt(nB,_m);iBall.setColorAt(nB,v.color);iCap.setMatrixAt(nB,_m);nB++}
  else if(ty===3){iGift.setMatrixAt(nG,_m);iGift.setColorAt(nG,v.color);iRib.setMatrixAt(nG,_m);nG++}
  else if(ty===1){iCane.setMatrixAt(nC,_m);nC++}
  else{_m.multiply(_m2.makeRotationY(t*2));iStarO.setMatrixAt(nS,_m);nS++;_v.setFromMatrixPosition(_m);glow.put(_v.x,_v.y,_v.z,1,.8,.3,1.2,.7)}
  if(v.o.gold){_v.setFromMatrixPosition(_m);glow.put(_v.x,_v.y,_v.z,1,.75,.25,1.1,.55)}
 }
 [[iBall,nB],[iCap,nB],[iGift,nG],[iRib,nG],[iCane,nC],[iStarO,nS]].forEach(([m,n])=>{m.count=n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true});
 // 金币
 let nc=0;
 if(s&&screen!=='home'){
  for(let i=max(0,s.tier-2);i<min(s.items.length,s.tier+14,TV.tiers.length);i++){
   const it=s.items[i];if(!it||it.taken)continue;const tr=TV.tiers[i];
   _v.copy(ART.coinPos(tr.r,it.side)).applyMatrix4(tr.M);_v.y+=sin(t*3+i)*.08;
   _e.set(0,t*3+i,0);_q.setFromEuler(_e);_m.compose(_v,_q,_s1);iCoin.setMatrixAt(nc++,_m);
   glow.put(_v.x,_v.y,_v.z,1,.75,.2,1.3,.45);
  }
 }
 iCoin.count=nc;iCoin.instanceMatrix.needsUpdate=true;
 // 树顶星
 if(!TV.endless){const sp=TV.star.position;const k=winT>0?1:.25;glow.put(sp.x,sp.y,sp.z+.4,1,.8,.35,(winT>0?7+sin(t*6):3.2),k*.9)}
 // 预判落点
 if(marker.on){glow.put(marker.p.x,marker.p.y,marker.p.z+.1,marker.c.r,marker.c.g,marker.c.b,1.8+sin(t*12)*.3,.9);
  for(let i=1;i<9;i++){const u=i/9;glow.put(mix(heroPos.x,marker.p.x,u),mix(heroPos.y+.4,marker.p.y+.3,u)+sin(u*PI)*(1.2+marker.k*.5),mix(heroPos.z,marker.p.z,u)+sin(u*PI)*.8,marker.c.r,marker.c.g,marker.c.b,.42,.75)}}
 // 鹿鼻子
 if(hero&&save.look===4&&hero.visible){_v.set(0,-.04,.32).applyMatrix4(hero.userData.head.matrixWorld);glow.put(_v.x,_v.y,_v.z,1,.2,.25,.9,.8)}
 glow.end();
}
const marker={on:false,p:new T.Vector3(),c:new T.Color(),k:1};
const markerRing=new T.Mesh(new T.TorusGeometry(.42,.05,6,24),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthWrite:false}));
markerRing.rotation.x=PI/2;markerRing.visible=false;scene.add(markerRing);

/* ---------------- 角色 ---------------- */
let hero=null,heldMesh=null,heldType=-1;
const heroPos=new T.Vector3(),heroVel=new T.Vector3();
function buildHero(look){
 if(hero)scene.remove(hero);
 hero=ART.hero(look);scene.add(hero);heldType=-1;
}
function setHeld(type){
 if(type===heldType)return;heldType=type;
 const hand=hero.userData.hand;
 if(heldMesh)hand.remove(heldMesh);
 const col=BALL_PAL[floor(random()*BALL_PAL.length)];
 const g=new T.Group();
 if(type===0||type===2){const b=new T.Mesh(O.ball,new T.MeshStandardMaterial({color:col,roughness:.22,metalness:.3,envMapIntensity:1.1}));g.add(b);g.add(new T.Mesh(O.cap,ART.mats.gold))}
 else if(type===3){g.add(new T.Mesh(O.gift,new T.MeshStandardMaterial({color:col,roughness:.5})));g.add(new T.Mesh(O.ribbon,ART.mats.gold))}
 else if(type===1){g.add(new T.Mesh(O.cane,ART.mats.cane))}
 else g.add(new T.Mesh(O.star,starMat));
 g.userData.col=col;g.scale.setScalar(ORN_SC[type]*.55);
 heldMesh=g;hand.add(g);
}
let landSquash=0,flipA=0;

/* ---------------- 松鼠 ---------------- */
const sqRigs=new Map();
function sqRig(q){
 let r=sqRigs.get(q.id);
 if(!r){r={m:ART.squirrel(),vx:0,vy:0,p:new T.Vector3(),init:false};scene.add(r.m);sqRigs.set(q.id,r)}
 return r;
}
function updateSquirrels(dt,t,s){
 const alive=new Set();
 for(const q of s.sq){
  alive.add(q.id);const r=sqRig(q);const m=r.m,u=m.userData;
  const tr=TV.tiers[q.tier];if(!tr)continue;
  if(q.st==='in'){const k=1-clamp(q.t/.6);_v.set(q.side*tr.r*.3,-.2,.55).applyMatrix4(tr.M);worldTip(q.tier,q.side,_v2);m.position.lerpVectors(_v,_v2,k);m.position.y+=sin(k*PI)*.4;m.rotation.y=q.side*PI/2}
  else if(q.st==='sit'||q.st==='crouch'){worldTip(q.tier,q.side,m.position);m.rotation.y=-q.side*.4;
   const cr=q.st==='crouch';u.b.scale.set(cr?1.15:1,cr?.75+sin(t*40)*.05:1+abs(sin(t*6+q.id))*.05,1);u.tail.rotation.x=sin(t*(cr?20:4))*.25;u.head.rotation.z=sin(t*3+q.id)*.2}
  else if(q.st==='hop'){const k=1-clamp(q.t/.45);worldTip(q.tier,q.from,_v);worldTip(q.tier,q.side,_v2);m.position.lerpVectors(_v,_v2,k);m.position.y+=sin(k*PI)*1.6;m.position.z+=sin(k*PI)*1.2;m.rotation.y=q.side*PI/2;u.b.scale.set(1,1,1)}
  else if(q.st==='fly'){if(!r.init){r.init=true;r.vx=q.side*6;r.vy=6;r.vz=2}r.vy-=16*dt;m.position.x+=r.vx*dt;m.position.y+=r.vy*dt;m.position.z+=r.vz*dt;m.rotation.z+=dt*12*q.side}
  m.visible=true;
 }
 for(const [id,r] of sqRigs)if(!alive.has(id)){scene.remove(r.m);sqRigs.delete(id)}
}

/* ---------------- 游戏流程 ---------------- */
let screen='home',game=null,li=0,selLi=-1,winT=0,crashT=0,shake=0,panelShown=false,flashT=0,flashCol='255,60,80';
let camPos=new T.Vector3(0,9,26),camLook=new T.Vector3(0,7,0),tutStep=0,songWant=0;
const $pops=$('pops');
function pop(text,wp,cls){
 _v.copy(wp).project(cam);if(_v.z>1)return;
 const d=document.createElement('div');d.className='pop '+(cls||'');d.textContent=text;
 d.style.left=((_v.x+1)/2*100)+'%';d.style.top=((1-_v.y)/2*100)+'%';$pops.appendChild(d);setTimeout(()=>d.remove(),1000);
}
function banner(text,dur=1.2){const b=$('banner');b.textContent=text;b.classList.add('on');clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove('on'),dur*1000)}
function flash(col,a=.5){flashCol=col;flashT=a}

function nextLevelIndex(){
 for(let i=END-1;i>=0;i--)if(save.stars[i])return min(i+1,END-1);
 return 0;
}
const unlocked=i=>i===END?(save.stars[5]>0||save.stars[END-1]>0):i===0||i===6||save.stars[i-1]>0;
function page(delta){
 A.unlock();A.tap();
 const ch=(floor(selLi/6)+delta+R.chapters.length)%R.chapters.length;
 selLi=ch*6;
 while(selLi%6<5&&save.stars[selLi])selLi++;
 renderHome();
}
$('prev').onclick=()=>page(-1);$('chNext').onclick=()=>page(1);
function goHome(){
 screen='home';game=null;winT=0;crashT=0;panelShown=false;
 $('home').hidden=false;$('hud').hidden=true;$('panel').hidden=true;$('tut').hidden=true;
 ornVis=[];bodies.forEach(b=>scene.remove(b.m));bodies.length=0;for(const [,r] of sqRigs)scene.remove(r.m);sqRigs.clear();ART.fx.clear();
 buildTree(11,3);
 // 主页的树：已经装饰好、彩灯全亮
 const fake=[];for(let i=1;i<11;i++)fake.push({o:{tier:i,side:i%2?1:-1,type:[0,2,1,3,0,2][i%6],id:i,gold:false},color:BALL_PAL[i%BALL_PAL.length],pop:1,a:0,av:0});
 ornVis=fake;TV.tiers.forEach(t=>{t.lit=true;t.litT=9});
 buildHero(save.look);setHeld(0);
 selLi=selLi>=0&&unlocked(selLi)?selLi:nextLevelIndex();
 renderHome();A.playSong(0);A.setLayer(0);A.setDanger(0);A.setShaker(0);
}
function treeIcon(i){
 const b=document.createElement('button');
 if(i===END)b.innerHTML='<svg class="t" viewBox="0 0 40 24"><use href="#i-inf"/></svg><div class="st" style="font-size:3cqw;color:#ffe08a">'+(save.best||'')+'</div>';
 else b.innerHTML='<svg class="t" viewBox="0 0 40 44"><use href="#i-tree"/></svg><div class="st">'+[0,1,2].map(k=>`<svg><use href="#i-${k<save.stars[i]?'star':'star0'}"/></svg>`).join('')+'</div>';
 if(!unlocked(i)){b.classList.add('lock');b.innerHTML='<svg class="t" viewBox="0 0 40 40" style="width:50%"><use href="#i-lock"/></svg>'}
 if(i!==END)b.dataset.num=i+1;
 b.setAttribute('aria-label',i===END?'无尽模式':'第'+(i+1)+'关 '+R.titles[i]);
 if(i===selLi)b.classList.add('sel');
 b.onclick=()=>{A.unlock();if(!unlocked(i)){A.nope();return}A.tap();if(i===END){if(!save.owned[lookView])lookView=save.look;startLevel(i);return}selLi=i;renderHome()};
 return b;
}
function renderHome(){
 const tr=$('trees');tr.innerHTML='';
 const chapter=floor(selLi/6),cfg=R.LEVELS[selLi],ok=unlocked(selLi);
 setScene(cfg.scene);
 for(let i=chapter*6;i<(chapter+1)*6;i++)tr.appendChild(treeIcon(i));
 $('infinite').replaceChildren(...(unlocked(END)?[treeIcon(END)]:[]));
 const total=save.stars.slice(chapter*6,chapter*6+6).reduce((a,b)=>a+b,0);
 $('chapter').textContent=(chapter+1)+'/4  '+R.chapters[chapter]+'  ·  ★ '+total+'/18';
 $('line').textContent=R.titles[selLi]+'  ·  '+cfg.n+' 层  ·  '+cfg.par+' 秒';
 $('play').disabled=!ok;$('playLbl').textContent=ok?String(selLi+1):'先过第 '+selLi+' 关';
 $('walletN').textContent=save.wallet;
 $('snd').innerHTML=`<svg><use href="#i-${A.muted?'mute':'sound'}"/></svg>`;
 const L=ART.LOOKS[lookView];const own=save.owned[lookView];
 const lb=$('lookBtn');lb.className=own?'':(save.wallet>=L.cost?'buy':'no');
 const names=['小精灵','小圣诞老人','姜饼人','小企鹅','小驯鹿'];
 lb.innerHTML=own?(names[lookView]+(lookView===save.look?' ✓':'')):`<svg class="coin"><use href="#i-coin"/></svg>${L.cost}`;
}
let lookView=save.look;
function viewLook(d){lookView=(lookView+d+5)%5;buildHero(lookView);setHeld(0);if(save.owned[lookView]){save.look=lookView;store()}A.tap();renderHome()}
$('lookL').onclick=()=>{A.unlock();viewLook(-1)};$('lookR').onclick=()=>{A.unlock();viewLook(1)};
$('lookBtn').onclick=()=>{A.unlock();const L=ART.LOOKS[lookView];
 if(save.owned[lookView]){save.look=lookView;store();A.tap()}
 else if(save.wallet>=L.cost){save.wallet-=L.cost;save.owned[lookView]=1;save.look=lookView;store();A.buy();ART.fx.confetti(heroPos.x,heroPos.y+1,heroPos.z,30)}
 else A.nope();renderHome()};
$('snd').onclick=()=>{A.unlock();A.setMuted(!A.muted);save.muted=A.muted?1:0;store();renderHome();if(!A.muted)A.tap()};
$('play').onclick=()=>{A.unlock();if(!save.owned[lookView]){lookView=save.look;buildHero(lookView)}startLevel(selLi)};

function startLevel(i){
 li=i;const endless=i===END;if(!endless)selLi=i;
 screen='play';winT=0;crashT=0;panelShown=false;
 game=R.create(endless?-1:i);
 const cfg=game.cfg();
 setScene(endless?3:cfg.scene);buildTree(endless?Infinity:cfg.n,i+1);
 ornVis=[];bodies.forEach(b=>scene.remove(b.m));bodies.length=0;for(const [,r] of sqRigs)scene.remove(r.m);sqRigs.clear();ART.fx.clear();
 buildHero(save.look);setHeld(game.s.queue[0]);
 $('home').hidden=true;$('hud').hidden=false;$('panel').hidden=true;
 $('badgeN').textContent=endless?'∞':String(i+1);
 tutStep=(i===0&&!save.tut)?1:0;$('tut').hidden=!tutStep;
 hudCache={};
 songWant=0;A.playSong(0);A.setLayer(0);A.setShaker(0);
 A.tap();
}

function handleEvents(){
 const s=game.s;
 for(const e of game.drain()){
  switch(e.type){
  case 'jump':A.jump(e.k);if(tutStep){tutStep++;if(tutStep>2){$('tut').hidden=true;tutStep=0;save.tut=1;store()}}break;
  case 'chargeStep':A.chargeStep(e.k);break;
  case 'land':{
   landSquash=1;const tr=TV.tiers[e.tier];
   const col=e.orn.gold?GOLD:e.orn.type===3?BALL_PAL[(e.orn.id*3)%BALL_PAL.length]:BALL_PAL[(e.orn.id*5+2)%BALL_PAL.length];
   ornVis.push({o:e.orn,color:col,pop:0,a:0,av:0});
   tr.lit=true;tr.litT=0;tr.bendV+=e.side*.25;
   A.land();A.hang(e.tier,e.orn.type>=2);A.lights(7);
   ART.fx.puff(heroPos.x,heroPos.y,heroPos.z,8,.55,1.4);
   ART.fx.burst(heroPos.x,heroPos.y-.4,heroPos.z+.2,0xffe08a,8,3,.35,.5);
   pop('+'+e.pts,_v.copy(heroPos).add(_v2.set(0,1.8,0)),e.save?'':'');
   if(e.save){setTimeout(()=>pop(e.combo>1?'救树 ×'+e.combo:'救树!',_v.copy(heroPos).add(_v2.set(0,2.8,0)),'big'),60);A.save(e.combo);ART.fx.ring(heroPos.x,heroPos.y+.6,heroPos.z+.3,0xffe45a,22,5,.5);flash('255,220,90',.35);shake=max(shake,.12)}
   if(e.coin){A.coin();_v.copy(ART.coinPos(tr.r,e.side)).applyMatrix4(tr.M);ART.fx.burst(_v.x,_v.y,_v.z,0xffd23a,14,4,.4,.6);pop('+1',_v,'coin')}
   if(e.kicked){A.kick();pop('+40',_v.copy(heroPos).add(_v2.set(e.side*1.2,1.2,0)),'')}
   setHeld(s.queue[0]);
   break;}
  case 'topple':{
   A.topple();A.shatter(e.shed.length);flash('255,40,70',.6);shake=.45;
   for(const o of e.shed){const v=ornVis.find(v=>v.o===o);if(v){dropOrn(v,0);ornVis.splice(ornVis.indexOf(v),1)}}
   pop('−1',_v.copy(heroPos).add(_v2.set(0,2.2,0)),'bad');
   break;}
  case 'crash':$('tut').hidden=true;A.crash();flash('255,40,70',.7);shake=.6;A.stopSong();break;
  case 'win':$('hud').hidden=true;$('tut').hidden=true;A.win();A.stopSong();ART.fx.confetti(top.x,top.y+1.5,1,70);ART.fx.ring(top.x,top.y+1,.8,0xffe45a,30,6,.6);flash('255,230,140',.6);break;
  case 'power':A.power();banner('★ ★ ★',1.4);ART.fx.ring(heroPos.x,heroPos.y+.6,heroPos.z,0xffe45a,30,7,.6);flash('255,220,90',.45);break;
  case 'windWarn':A.windWarn();break;
  case 'gust':A.gust();break;
  case 'sqIn':case 'sqWarn':A.squirrel();break;
  case 'sqHop':A.sqHop();break;
  }
 }
}

function finish(){
 const s=game.s;panelShown=true;
 save.wallet+=s.coins;
 if(li===END){save.best=max(save.best||0,s.tier)}
 else if(s.phase==='win'){save.stars[li]=max(save.stars[li],s.stars);selLi=min(END-1,li+1)}
 store();
 const P=$('panel');P.hidden=false;
 const win=s.phase==='win';
 $('pTitle').textContent=li===END?'⬆ '+s.tier:win?(li===END-1?'点亮平安夜！':li%6===5?'整章点亮！':'点亮啦！'):'树倒啦！';
 const st=$('stars');st.innerHTML='';st.hidden=!win;
 if(win){const subs=['i-tree','i-heart','i-clock'];
  s.starFlags.forEach((f,k)=>{const d=document.createElement('div');d.className='s'+(f?' got':' off');d.style.animationDelay=(k*.25)+'s';
   d.innerHTML=`<svg class="big" style="animation-delay:${.2+k*.28}s"><use href="#i-${f?'star':'star0'}"/></svg><svg class="sub"><use href="#${subs[k]}"/></svg>`;st.appendChild(d);
   if(f)setTimeout(()=>A.star(k),200+k*280)})}
 $('timeGoal').textContent=s.endless?'':R.titles[li]+' · '+s.t.toFixed(1)+' 秒 / '+game.cfg().par+' 秒';
 $('res').textContent=s.score;
 $('resSub').innerHTML=`<span><svg><use href="#i-coin"/></svg>+${s.coins}</span>`+(li===END?`<span><svg><use href="#i-star"/></svg>${save.best}</span>`:`<span><svg><use href="#i-tree"/></svg>${min(s.tier,s.N)}/${s.N}</span>`);
 const B=$('btns');B.innerHTML='';
 const btn=(ico,fn,main)=>{const b=document.createElement('button');b.innerHTML=`<svg><use href="#i-${ico}"/></svg>`;if(main)b.className='main';b.onclick=()=>{A.unlock();A.tap();fn()};B.appendChild(b)};
 btn('home',goHome);
 if(win&&li<END-1){btn('retry',()=>startLevel(li));btn('play',()=>startLevel(li+1),true)}
 else if(win){btn('retry',()=>startLevel(li));if(unlocked(END))btn('play',()=>startLevel(END),true)}
 else btn('retry',()=>startLevel(li),true);
}
function pauseGame(){
 if(screen!=='play'||!game||game.s.phase!=='play')return;
 screen='pause';game.release&&(game.s.hold=0);
 const P=$('panel');P.hidden=false;$('timeGoal').textContent=game.s.endless?'无尽模式':R.titles[li]+' · '+game.s.tier+'/'+game.s.N+' 层';$('pTitle').textContent='Ⅱ';$('stars').hidden=true;$('res').textContent='';$('resSub').innerHTML='';
 const B=$('btns');B.innerHTML='';
 const btn=(ico,fn,main)=>{const b=document.createElement('button');b.innerHTML=`<svg><use href="#i-${ico}"/></svg>`;if(main)b.className='main';b.onclick=()=>{A.unlock();A.tap();fn()};B.appendChild(b)};
 btn('home',goHome);btn('retry',()=>startLevel(li));btn(A.muted?'mute':'sound',()=>{A.setMuted(!A.muted);save.muted=A.muted?1:0;store();pauseGame.redo()});btn('play',resume,true);
}
pauseGame.redo=()=>{screen='play';pauseGame()};
function resume(){if(screen!=='pause')return;screen='play';$('panel').hidden=true}
$('pause').onclick=e=>{A.unlock();pauseGame()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});

/* ---------------- 输入 ---------------- */
let ptr=null;
function sideAt(x){const r=app.getBoundingClientRect();return x<r.left+r.width/2?-1:1}
app.addEventListener('pointerdown',e=>{
 if(e.target.closest('button'))return;
 A.unlock();
 if(screen!=='play'||!game||game.s.phase!=='play'||ptr!==null)return;
 ptr=e.pointerId;try{app.setPointerCapture(e.pointerId)}catch(_){}
 game.press(sideAt(e.clientX));
});
app.addEventListener('pointermove',e=>{if(e.pointerId===ptr&&game)game.move(sideAt(e.clientX))});
const up=e=>{if(e.pointerId!==ptr)return;ptr=null;if(game)game.release()};
app.addEventListener('pointerup',up);app.addEventListener('pointercancel',up);
app.addEventListener('contextmenu',e=>e.preventDefault());
const keyHeld={};
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='Escape'||e.code==='KeyP'){screen==='pause'?resume():pauseGame();return}
 if(screen==='home'&&(e.code==='Space'||e.code==='Enter')){$('play').click();return}
 if(screen!=='play'||!game)return;
 let sd=0;
 if(e.code==='ArrowLeft'||e.code==='KeyA')sd=-1;else if(e.code==='ArrowRight'||e.code==='KeyD')sd=1;else if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')sd=-game.s.side;
 if(!sd)return;e.preventDefault();A.unlock();keyHeld[e.code]=1;
 if(game.s.hold)game.move(sd);else game.press(sd);
});
addEventListener('keyup',e=>{if(!keyHeld[e.code])return;delete keyHeld[e.code];if(game&&!Object.keys(keyHeld).length)game.release()});

/* ---------------- HUD ---------------- */
let hudCache={};
const set=(k,v,fn)=>{if(hudCache[k]!==v){hudCache[k]=v;fn(v)}};
const nextCtx=$('nextCv').getContext('2d');
function drawOrnIcon(g,type,cx,cy,s,col){
 g.save();g.translate(cx,cy);g.scale(s,s);
 if(type===0||type===2){const r=type===2?13:10;const gr=g.createRadialGradient(-r*.35,-r*.35,1,0,0,r);gr.addColorStop(0,'#fff');gr.addColorStop(.25,col);gr.addColorStop(1,'#000');
  g.fillStyle=gr;g.beginPath();g.arc(0,3,r,0,7);g.fill();g.fillStyle='#ffd23a';g.fillRect(-3,3-r-4,6,5)}
 else if(type===3){g.fillStyle=col;g.fillRect(-12,-8,24,22);g.fillStyle='#ffd23a';g.fillRect(-2.5,-8,5,22);g.fillRect(-12,0,24,4);g.beginPath();g.ellipse(-5,-11,5,3,.5,0,7);g.ellipse(5,-11,5,3,-.5,0,7);g.fill()}
 else if(type===1){g.lineCap='round';g.lineWidth=6;g.strokeStyle='#fff';g.beginPath();g.moveTo(-2,16);g.lineTo(-2,-6);g.arc(4,-6,6,PI,0);g.stroke();g.strokeStyle='#e8203a';g.setLineDash([4,5]);g.stroke();g.setLineDash([])}
 else{g.fillStyle='#ffcf3c';g.strokeStyle='#fff3b0';g.lineWidth=2;g.beginPath();for(let i=0;i<10;i++){const a=i/10*PI*2-PI/2,r=i%2?6:14;g.lineTo(cos(a)*r,sin(a)*r+2)}g.closePath();g.fill();g.stroke()}
 g.restore();
}
const W_PIPS=[1,2,3,4,0];
function updateHUD(s){
 set('height',s.tier,v=>$('stageRead').textContent=s.endless?String(v):v+'/'+s.N);
 set('hearts',s.hearts,v=>{$('hearts').innerHTML=[0,1,2].map(k=>`<svg class="${k<v?'':'off'}"><use href="#i-heart"/></svg>`).join('')});
 set('coins',s.coins,v=>$('coinN').textContent=v);
 set('score',s.score,v=>$('score').textContent=v);
 const prog=s.endless?(s.tier%30)/30:clamp(s.tier/s.N);
 set('prog',round(prog*200),()=>{$('heightFill').style.height=(prog*100)+'%';$('heightDot').style.bottom=(prog*100)+'%'});
 set('en',round(s.power>0?100:s.energy),v=>{$('enRing').style.strokeDashoffset=String(125.7*(1-(s.power>0?s.power/5:v/100)))});
 if(s.power>0)$('enRing').style.strokeDashoffset=String(125.7*(1-s.power/5));
 const q=s.queue[0]+'_'+s.queue[1]+'_'+(heldMesh?heldMesh.userData.col.getHexString():'');
 set('q',q,()=>{const g=nextCtx;g.clearRect(0,0,96,96);
  const c=heldMesh?'#'+heldMesh.userData.col.clone().convertLinearToSRGB().getHexString():'#ff3355';
  drawOrnIcon(g,s.queue[0],46,40,1.9,c);
  const n=W_PIPS[s.queue[0]];for(let i=0;i<4;i++){g.fillStyle=i<n?'#ffcf3c':'rgba(255,255,255,.2)';g.beginPath();g.arc(30+i*11,82,4,0,7);g.fill()}
  g.globalAlpha=.75;drawOrnIcon(g,s.queue[1],80,16,.7,'#9fb8ff');g.globalAlpha=1});
 // 水平仪
 const a=clamp(s.theta/R.TOPPLE,-1.05,1.05)*90;
 $('needle').setAttribute('transform',`rotate(${a.toFixed(1)})`);
 const gh=$('ghost');
 if(s.hold&&!s.jump){const k=s.charge<R.K2?1:s.charge<R.K3?2:3;const eq=clamp(R.eqGain*game.momentAfter(s.hold,k)/R.TOPPLE,-1.05,1.05)*90;gh.setAttribute('transform',`rotate(${eq.toFixed(1)})`);gh.setAttribute('opacity','.9')}
 else gh.setAttribute('opacity','0');
}

/* ---------------- 2D 叠加层 ---------------- */
function drawOverlay(t,s){
 ctx.clearRect(0,0,W,H);
 if(screen==='home'||!s)return;
 const ab=abs(s.theta);
 // 危险：边缘红光 + 安全侧箭头
 const d=clamp((ab-R.DANGER+4)/(R.TOPPLE-R.DANGER+4));
 if(d>0&&s.phase==='play'){
  const pulse=.55+.45*sin(t*12);
  const g=ctx.createRadialGradient(W/2,H/2,min(W,H)*.35,W/2,H/2,max(W,H)*.75);
  g.addColorStop(0,'rgba(255,30,60,0)');g.addColorStop(1,`rgba(255,30,60,${.55*d*pulse})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const sd=-sign(s.theta),x=sd>0?W-W*.11:W*.11,y=H*.55;
  ctx.save();ctx.translate(x,y);ctx.scale(sd,1);ctx.globalAlpha=.55+.45*pulse;
  for(let i=0;i<3;i++){const o=i*W*.045-((t*2)%1)*W*.045;ctx.beginPath();ctx.moveTo(-W*.04+o,-W*.07);ctx.lineTo(W*.02+o,0);ctx.lineTo(-W*.04+o,W*.07);ctx.lineWidth=W*.022;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#fff';ctx.stroke()}
  ctx.restore();
 }
 // 星光冲刺：金边
 if(s.power>0){const g=ctx.createRadialGradient(W/2,H/2,min(W,H)*.38,W/2,H/2,max(W,H)*.75);g.addColorStop(0,'rgba(255,210,60,0)');g.addColorStop(1,`rgba(255,210,60,${.35+.1*sin(t*8)})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
 // 风
 const w=s.wind;
 if(w.ph!=='calm'){
  const k=w.ph==='gust'?1:.35;ctx.save();ctx.strokeStyle=`rgba(210,240,255,${.5*k})`;ctx.lineWidth=2;ctx.lineCap='round';
  for(let i=0;i<(w.ph==='gust'?22:8);i++){const sp=w.ph==='gust'?700:250;const x=((t*sp*w.dir+i*137)%(W+200)+W+200)%(W+200)-100;const y=(i*97%H);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-w.dir*30,y-6,x-w.dir*70,y+2);ctx.stroke()}
  ctx.restore();
  if(w.ph==='warn'){ctx.save();ctx.translate(W/2,H*.2);ctx.scale(w.dir,1);ctx.globalAlpha=.6+.4*sin(t*14);ctx.fillStyle='#bfe8ff';ctx.beginPath();ctx.moveTo(-W*.12,-W*.03);ctx.lineTo(W*.05,-W*.03);ctx.lineTo(W*.05,-W*.07);ctx.lineTo(W*.13,0);ctx.lineTo(W*.05,W*.07);ctx.lineTo(W*.05,W*.03);ctx.lineTo(-W*.12,W*.03);ctx.closePath();ctx.fill();ctx.restore()}
 }
 // 蓄力圈
 if(s.hold&&!s.jump&&s.phase==='play'){
  _v.copy(heroPos);_v.y+=.7;_v.project(cam);
  const x=(_v.x+1)/2*W,y=(1-_v.y)/2*H,r=W*.12;
  ctx.lineWidth=W*.022;ctx.lineCap='round';
  const segs=[[0,R.K2],[R.K2,R.K3],[R.K3,1]],cols=['#7ef2c0','#ffe45a','#ff7a4a'];
  segs.forEach(([a,b],i)=>{const a0=-PI/2+a*PI*2+.08,a1=-PI/2+b*PI*2-.08;ctx.strokeStyle='rgba(10,20,40,.55)';ctx.beginPath();ctx.arc(x,y,r,a0,a1);ctx.stroke();
   const f=clamp((s.charge-a)/(b-a));if(f>0){ctx.strokeStyle=cols[i];ctx.beginPath();ctx.arc(x,y,r,a0,a0+(a1-a0)*f);ctx.stroke()}});
  const k=s.charge<R.K2?1:s.charge<R.K3?2:3;
  ctx.font=`900 ${W*.06}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=W*.014;ctx.strokeStyle='#1a1028';const lx=clamp(x,W*.1,W*.9),ly=y-r*1.45;ctx.strokeText('+'+k,lx,ly);ctx.fillStyle=cols[k-1];ctx.fillText('+'+k,lx,ly);
 }
 if(flashT>0){ctx.fillStyle=`rgba(${flashCol},${flashT*.6})`;ctx.fillRect(0,0,W,H)}
}

/* ---------------- 主循环 ---------------- */
let last=performance.now(),tt=0,perfAcc=0,perfN=0,perfLevel=0;
function frame(now){
 requestAnimationFrame(frame);
 let dt=min(.05,(now-last)/1000);last=now;
 perfAcc+=dt;perfN++;
 if(perfAcc>2.5){const ms=perfAcc/perfN*1000;perfAcc=0;perfN=0;
  if(ms>24&&perfLevel<2){perfLevel++;if(perfLevel===1){DPR_CAP=max(1,DPR_CAP-.4);resize()}else{renderer.shadowMap.enabled=false;scene.traverse(o=>{if(o.material)o.material.needsUpdate=true})}}}
 tt+=dt;const t=tt;
 A.tick(dt);
 const s=game&&game.s;
 if(screen==='play'&&s){game.step(dt);handleEvents()}
 if(flashT>0)flashT=max(0,flashT-dt*1.6);
 shake=max(0,shake-dt*1.4);

 // 树形
 if(screen==='home'){sway=sin(t*.9)*2.2;layoutTree(sin(t*.6)*3,8,false)}
 else if(s){
  const ws=s.wind.ph==='gust'?s.wind.dir*(2+sin(t*9)*1.2):0;sway=mix(sway,ws,dt*3);
  if(TV.endless)ensureTiers(s.tier+22);
  const cur=TV.tiers[min(s.tier,TV.tiers.length-1)];
  for(const tr of TV.tiers){const tgt=(tr===cur&&s.hold&&!s.jump&&s.phase==='play')?s.side*.07*s.charge:0;tr.bendV+=((tgt-tr.bend)*60-tr.bendV*7)*dt;tr.bend+=tr.bendV*dt}
  layoutTree(s.theta,heroPos.y||R.tierY(s.tier),s.phase==='crash');
 }

 // 角色
 if(hero){
  const u=hero.userData;
  if(screen==='home'){heroPos.set(2.9,0,3.1);hero.position.copy(heroPos);hero.rotation.set(0,-.35+sin(t*.7)*.15,0);u.body.position.y=abs(sin(t*2.2))*.04;
   u.arms[0].rotation.z=-.35-sin(t*2.2)*.1;u.arms[1].rotation.z=.35+sin(t*2.2)*.1;hero.scale.setScalar(1.6)}
  else if(s){
   hero.scale.setScalar(1.2);
   let tgtRotZ=0;
   if(s.jump&&s.phase==='play'){
    const j=s.jump,uu=clamp(j.u);
    standPos(j.from,j.fromSide,_v);standPos(j.to,j.side,_v2);
    heroPos.lerpVectors(_v,_v2,uu);heroPos.y+=sin(uu*PI)*(1.1+j.k*.55);heroPos.z+=sin(uu*PI)*.9;
    flipA=j.k===3?-j.side*PI*2*(uu*uu*(3-2*uu)):j.k===2?-j.side*sin(uu*PI)*.6:0;
    u.body.scale.set(1-.08*sin(uu*PI),1+.12*sin(uu*PI),1);
    u.arms[0].rotation.z=-1.2;u.arms[1].rotation.z=1.2;
   }else if(s.phase==='win'){
    standPos(s.N,1,heroPos);flipA=0;u.body.position.y=abs(sin(t*6))*.25;u.arms[0].rotation.z=-2.4;u.arms[1].rotation.z=2.4;
   }else{
    standPos(min(s.tier,TV.tiers.length-1),s.side,heroPos);flipA=0;
    const c=s.hold?s.charge:0;
    landSquash=max(0,landSquash-dt*5);
    const sq=landSquash*.25+c*.22;
    u.body.scale.set(1+sq*.5,1-sq,1+sq*.5);u.body.position.y=s.phase==='play'?abs(sin(t*2.4))*.03*(1-c):0;
    u.arms[0].rotation.z=-.35-c*1.6;u.arms[1].rotation.z=.35+c*1.6;
    tgtRotZ=TV.tiers[min(s.tier,TV.tiers.length-1)].rot*.6;
   }
   hero.position.copy(heroPos);
   const face=s.hold?s.hold*.6:-s.side*.35;
   hero.rotation.y=mix(hero.rotation.y,face,dt*8);
   hero.rotation.z=flipA+tgtRotZ;
   if(heldMesh)heldMesh.scale.setScalar(ORN_SC[heldType]*(.52+(s.hold?s.charge*.22:0)));
   if(heldMesh)heldMesh.visible=s.phase!=='win';
  }
  if(u.hat&&u.hat.userData.tip)u.hat.userData.tip.rotation.z=-(s?s.omega:0)*.008+sin(t*3)*.12;
  u.head.rotation.z=sin(t*1.7)*.06;
 }

 // 落点预判
 marker.on=false;markerRing.visible=false;
 if(s&&screen==='play'&&s.hold&&!s.jump&&s.phase==='play'){
  const k=s.charge<R.K2?1:s.charge<R.K3?2:3;let to=s.tier+k;if(!s.endless)to=min(s.N,to);
  if(TV.endless)ensureTiers(to+2);
  standPos(to,s.hold,marker.p);marker.k=k;
  const eq=abs(R.eqGain*game.momentAfter(s.hold,k));
  marker.c.copy(lin(eq>R.TOPPLE*.8?0xff4a5a:eq>R.DANGER?0xffb02a:0x6cf2b0));
  marker.on=true;markerRing.visible=true;markerRing.position.copy(marker.p);markerRing.position.y+=.05;markerRing.material.color.copy(marker.c).multiplyScalar(1.5);markerRing.scale.setScalar(1+sin(t*10)*.08);
 }

 // 松鼠
 if(s)updateSquirrels(dt,t,s);
 // 结束演出
 if(s&&s.phase==='win'){
  winT+=dt;starMat.emissiveIntensity=1.6+sin(t*6)*.4;TV.star.rotation.y+=dt*1.5;
  if(random()<dt*3)ART.fx.burst(top.x+(random()-.5)*8,top.y+2+random()*4,-1-random()*3,[0xff3b5c,0xffd23a,0x3ce0a0,0x4aa8ff,0xff7ad0][floor(random()*5)],36,6,.55,1.1);
  if(li%6===5&&winT<3){
   const beat=floor((winT-1.1)/.42);
   if(beat>=0&&beat!==s.finale){
    s.finale=beat;
    const x=top.x+(beat%2?1:-1)*top.y*.135,y=top.y*(.83-.115*beat);
    ART.fx.ring(x,y,2,[0xffd862,0xff709c,0x69ffda,0xc3aaff,0xffdf61][beat],38,7,.72);
    ART.fx.confetti(x,y,2,24);
   }
  }
  if(winT>3.1&&!panelShown)finish();
 }else{starMat.emissiveIntensity=.25;if(TV)TV.star.rotation.y+=dt*.8}
 if(s&&s.phase==='crash'){
  crashT+=dt;
  if(crashT>.45&&!s._dropped){s._dropped=true;ornVis.forEach((v,i)=>dropOrn(v,random()*.35));ornVis=[];A.shatter(8)}
  if(crashT>1&&!s._thud){s._thud=true;const Ht=R.tierY(min(s.N,TV.tiers.length)-1);for(let k=0;k<6;k++)ART.fx.puff(s.crashDir*Ht*(.2+k*.14),.5,0,10,2.2,4);shake=.5}
  if(crashT>2.6&&!panelShown)finish();
 }
 updateBodies(dt);
 updateInstances(dt,t,s);
 ART.fx.update(dt);
 if(bg)bg.userData.update(t);

 // 飘雪
 const wx=s?(s.wind.ph==='gust'?s.wind.dir*9:s.wind.ph==='warn'?s.wind.dir*2:0):0;
 for(let i=0;i<SNOW_N;i++){const k=i*3;snowP[k+1]-=(1.4+(i%5)*.3)*dt;snowP[k]+=(wx+sin(t+i)*.3)*dt;
  if(snowP[k+1]<cam.position.y-16)snowP[k+1]+=32;if(snowP[k+1]>cam.position.y+16)snowP[k+1]-=32;
  const cx=cam.position.x;if(snowP[k]<cx-18)snowP[k]+=36;if(snowP[k]>cx+18)snowP[k]-=36}
 snowGeo.attributes.position.needsUpdate=true;

 // 镜头
 const fovT=Math.tan(cam.fov*PI/360);
 if(screen==='home'){
  const a=sin(t*.12)*.3,dist=cam.aspect>.51?34:32;camPos.set(sin(a)*dist,7,cos(a)*dist);camLook.set(0,cam.aspect>.51?3.8:4.65,0);
 }else if(s){
  if(s.phase==='win'&&winT>.3){
   const hTop=top.y+2,d=clamp(hTop*.62/fovT,16,100);const a=sin(winT*.35)*.25;
   camPos.lerp(_v.set(top.x*.5+sin(a)*d,hTop*.5+3,cos(a)*d),clamp(dt*1.8));camLook.lerp(_v2.set(top.x*.45,hTop*.5,0),clamp(dt*2));
  }else if(s.phase==='crash'){
   const Ht=R.tierY(min(s.N,TV.tiers.length)-1);camPos.lerp(_v.set(s.crashDir*Ht*.42,6+Ht*.15,Ht*.62+9),clamp(dt*1.5));camLook.lerp(_v2.set(s.crashDir*Ht*.42,2.2,0),clamp(dt*2));
  }else{
   const tier=min(s.tier,TV.tiers.length-1),tr=TV.tiers[tier];
   const r=R.rad(tier,s.N),d=clamp((r+1.7)/(fovT*cam.aspect),11,24);
   const lx=mix(tr.x,heroPos.x,.25),ly=heroPos.y+1.6;
   camPos.lerp(_v.set(lx,ly+2.4,d),clamp(dt*4));camLook.lerp(_v2.set(lx,ly,0),clamp(dt*5));
  }
 }
 cam.position.copy(camPos);
 if(shake>0){cam.position.x+=(random()-.5)*shake;cam.position.y+=(random()-.5)*shake}
 cam.lookAt(camLook);

 // 灯光跟随
 _v.copy(screen==='home'?camLook:heroPos);
 moon.target.position.set(_v.x,_v.y,0);moon.position.set(_v.x-7,_v.y+14,12);
 warm.position.set(heroPos.x,heroPos.y+1.4,heroPos.z+1.8);
 const litFrac=s&&!s.endless?clamp(s.tier/s.N):.6;
 warm.intensity=1.1+litFrac*.8+(s&&s.power>0?1:0);
 fill.intensity=.38+litFrac*.25;

 // 音乐
 if(s&&screen==='play'&&s.phase==='play'){
  const p=s.endless?min(1,s.tier/40):s.tier/s.N;
  const want=s.power>0?2:p<.5?0:1;
  if(want!==songWant){songWant=want;A.playSong(want)}
  A.setLayer(p>.6?2:p>.25?1:0);A.setShaker(s.wind.ph==='gust'||s.power>0);
  const d=clamp((abs(s.theta)-14)/22);A.setDanger(d);
  if(d>.3&&random()<dt*2.2)A.creakBranch();
 }else if(screen!=='pause')A.setDanger(0);

 renderer.render(scene,cam);
 if(s&&screen!=='home')updateHUD(s);
 drawOverlay(t,s);
}

resize();
goHome();
requestAnimationFrame(frame);
window.__TTT={get game(){return game},get screen(){return screen},startLevel,goHome,renderer,scene,cam,get TV(){return TV},save};
})();

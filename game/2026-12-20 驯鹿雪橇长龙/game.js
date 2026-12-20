// 驯鹿雪橇长龙 3D · 核心 3D 飞行物理、立体跨越与小镇送礼引擎
(function(){
 'use strict';
 const T=THREE,ART=window.YS_ART,AUD=window.YS_AUDIO;
 const PI=Math.PI,TAU=PI*2;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const mix=(a,b,u)=>a+(b-a)*u;
 const rand=(a,b)=>a+Math.random()*(b-a);
 const angDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

 // ---------- 本地存档 ----------
 const SAVE_KEY='yule_sleigh_3d_v2';
 let save={level:1,best:0,lamps:0};
 try{
  const raw=localStorage.getItem(SAVE_KEY);
  if(raw)save=Object.assign(save,JSON.parse(raw));
 }catch(_){}
 function persist(){
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(_){}
 }

 // ---------- 世界常量 ----------
 const HALF_W=19.5,HALF_D=22.5;
 const CRUISE_Y=5.4,HOP_Y=10.8;
 const HOP_DUR=1.42,HOP_CD=3.1;
 const SEG_GAP=2.65,MAX_DEER=18;
 const GIFT_COLS=['#FF2E52','#20D488','#32B8FF','#FFAD2E','#B26BFF'];

 // ---------- DOM 引用 ----------
 const canvas=document.getElementById('game-canvas');
 const fxLayer=document.getElementById('fx-layer');
 const ui={
  hud:document.getElementById('hud'),
  score:document.getElementById('hud-score'),
  combo:document.getElementById('hud-combo'),
  lit:document.getElementById('hud-lit'),
  mult:document.getElementById('hud-mult'),
  timer:document.getElementById('hud-timer'),
  hint:document.getElementById('hud-hint'),
  btnPause:document.getElementById('btn-pause'),
  btnSound:document.getElementById('btn-sound'),
  btnCam:document.getElementById('btn-cam'),
  btnHop:document.getElementById('btn-hop'),
  hopRing:document.getElementById('hop-ring-fg'),
  hopLabel:document.getElementById('hop-label'),
  intro:document.getElementById('overlay-intro'),
  introNight:document.getElementById('intro-night'),
  btnStart:document.getElementById('btn-start'),
  pause:document.getElementById('overlay-pause'),
  btnResume:document.getElementById('btn-resume'),
  btnRestartPause:document.getElementById('btn-restart-pause'),
  end:document.getElementById('overlay-end'),
  endBadge:document.getElementById('end-badge'),
  endTitle:document.getElementById('end-title'),
  endStats:document.getElementById('end-stats'),
  endBest:document.getElementById('end-best'),
  btnNext:document.getElementById('btn-next')
 };

 // ---------- Three.js 场景、灯光与渲染器 ----------
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.04;

 const scene=new T.Scene();
 scene.background=new T.Color(0x0A1838);
 scene.fog=new T.FogExp2(0x142A55,0.0088);

 const camera=new T.PerspectiveCamera(44,1,0.5,240);

 // 层次丰富的月夜 + 极光立体三点照明
 const hemiLight=new T.HemisphereLight(0x9CC4F5,0x2A3A66,0.74);
 scene.add(hemiLight);

 const moonLight=new T.DirectionalLight(0xCFE4FF,0.98);
 moonLight.position.set(24,42,-26);
 moonLight.castShadow=true;
 moonLight.shadow.mapSize.set(1024,1024);
 moonLight.shadow.camera.near=8;
 moonLight.shadow.camera.far=110;
 const sd=34;
 moonLight.shadow.camera.left=-sd;moonLight.shadow.camera.right=sd;
 moonLight.shadow.camera.top=sd;moonLight.shadow.camera.bottom=-sd;
 moonLight.shadow.bias=-0.0008;
 scene.add(moonLight);

 const auroraFill=new T.DirectionalLight(0xFFC78A,0.26); // 暖色补光，让木屋和雪橇更有体积
 auroraFill.position.set(-22,18,-30);
 scene.add(auroraFill);

 // 构建静态小镇底座 + 极光星空 + 3D 飘雪
 const world=ART.buildTownWorld(scene,HALF_W,HALF_D);
 const snowfall=ART.buildSnowfall(scene,760,82,34);
 let snowMul=1;
 const dynGroup=new T.Group();
 scene.add(dynGroup);

 // 航向箭头（挂在 scene 中跟随雪橇）
 scene.add(world.navArrow);

 // 拖拽目标 3D 地面光环提示
 const aimMarker=new T.Group();
 const aimRing=new T.Mesh(
  new T.TorusGeometry(1.15,0.08,8,24),
  new T.MeshBasicMaterial({color:0xFFF1B0,transparent:true,opacity:0.85,blending:T.AdditiveBlending,depthWrite:false})
 );
 aimRing.rotation.x=PI/2;
 const aimDot=new T.Mesh(
  new T.SphereGeometry(0.24,10,8),
  new T.MeshBasicMaterial({color:0xFFF099})
 );
 aimMarker.add(aimRing,aimDot);
 aimMarker.visible=false;
 scene.add(aimMarker);

 // 3D 魔力金缰绳（动态 Line，连接圣诞雪橇与每只驯鹿）
 const MAX_REIN_PTS=MAX_DEER+2;
 const reinPositions=new Float32Array(MAX_REIN_PTS*3);
 const reinGeo=new T.BufferGeometry();
 reinGeo.setAttribute('position',new T.BufferAttribute(reinPositions,3));
 reinGeo.setDrawRange(0,0);
 const reinLine=new T.Line(reinGeo,new T.LineBasicMaterial({
  color:0xFFE678,transparent:true,opacity:0.9
 }));
 reinLine.frustumCulled=false;
 scene.add(reinLine);

 // 星尘飘带：沿整条驯鹿长龙铺一条会闪的金色魔法路（Claude 版）
 const RIB_N=96;
 const ribPos=new Float32Array(RIB_N*2*3),ribUV=new Float32Array(RIB_N*2*2);
 const ribIdx=[];
 for(let i=0;i<RIB_N-1;i++){const a=i*2;ribIdx.push(a,a+1,a+2,a+1,a+3,a+2);}
 const ribGeo=new T.BufferGeometry();
 ribGeo.setAttribute('position',new T.BufferAttribute(ribPos,3));
 ribGeo.setAttribute('uv',new T.BufferAttribute(ribUV,2));
 ribGeo.setIndex(ribIdx);
 const ribTex=(()=>{
  const c=document.createElement('canvas');c.width=256;c.height=32;
  const a=c.getContext('2d');
  const g=a.createLinearGradient(0,0,256,0);
  g.addColorStop(0,'rgba(255,236,150,0.95)');g.addColorStop(0.55,'rgba(255,200,90,0.55)');g.addColorStop(1,'rgba(255,170,60,0)');
  a.fillStyle=g;a.fillRect(0,0,256,32);
  const v=a.createLinearGradient(0,0,0,32);
  v.addColorStop(0,'rgba(0,0,0,1)');v.addColorStop(0.5,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,1)');
  a.globalCompositeOperation='destination-out';a.fillStyle=v;a.fillRect(0,0,256,32);
  a.globalCompositeOperation='source-over';
  for(let i=0;i<60;i++){a.fillStyle=`rgba(255,255,255,${0.4+Math.random()*0.6})`;a.fillRect(Math.random()*240,10+Math.random()*12,2,2);}
  return new T.CanvasTexture(c);
 })();
 const ribMat=new T.MeshBasicMaterial({map:ribTex,color:0xFFD86A,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:0.85});
 const ribbon=new T.Mesh(ribGeo,ribMat);
 ribbon.frustumCulled=false;ribbon.visible=false;
 scene.add(ribbon);

 // 雪地光痕：雪橇飞过时在雪面留下一串慢慢淡去的金色光点
 const GLOW_N=40,glowTrail=[];let glowCursor=0,glowTimer=0;
 for(let i=0;i<GLOW_N;i++){
  const m=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.MeshBasicMaterial({map:ART.sparkleTex,color:0xFFE9A0,transparent:true,depthWrite:false,opacity:0}));
  m.position.y=0.08;m.visible=false;scene.add(m);glowTrail.push({m,life:0});
 }
 function dropGlow(x,z){
  const g=glowTrail[glowCursor];glowCursor=(glowCursor+1)%GLOW_N;
  g.life=2.4;g.m.visible=true;g.m.position.x=x;g.m.position.z=z;g.m.scale.set(1.5,1,1.5);
 }

 // ---------- 3D 粒子对象池（零 GC 卡顿！） ----------
 const POOL_SIZE=140;
 const particlePool=[];
 const pGeo=new T.OctahedronGeometry(0.24,0);
 for(let i=0;i<POOL_SIZE;i++){
  const mat=new T.MeshBasicMaterial({color:0xFFE888,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false});
  const mesh=new T.Mesh(pGeo,mat);
  mesh.visible=false;
  scene.add(mesh);
  particlePool.push({mesh,mat,active:false,vx:0,vy:0,vz:0,life:0,maxLife:1,grav:8,scale:1});
 }
 let poolCursor=0;
 function spawnBurst(x,y,z,count=14,colors=[0xFFE888,0xFFFFFF,0x52FFE0],speed=7.5,grav=9,scale=1){
  for(let i=0;i<count;i++){
   const p=particlePool[poolCursor];
   poolCursor=(poolCursor+1)%POOL_SIZE;
   p.active=true;
   p.mesh.visible=true;
   p.mesh.position.set(x,y,z);
   const a=Math.random()*TAU,elev=rand(-0.2,1.1);
   const sp=speed*rand(0.45,1.2);
   p.vx=Math.cos(a)*sp;
   p.vy=Math.sin(elev)*sp+rand(1.5,4.2);
   p.vz=Math.sin(a)*sp;
   p.maxLife=rand(0.45,0.95);
   p.life=p.maxLife;
   p.grav=grav;
   p.scale=scale*rand(0.65,1.35);
   p.mat.color.setHex(colors[i%colors.length]);
   p.mat.opacity=1;
  }
 }
 function spawnTrailSpark(x,y,z,color=0xFFE996,scale=0.62){
  const p=particlePool[poolCursor];
  poolCursor=(poolCursor+1)%POOL_SIZE;
  p.active=true;p.mesh.visible=true;
  p.mesh.position.set(x+rand(-0.35,0.35),y+rand(-0.2,0.2),z+rand(-0.35,0.35));
  p.vx=rand(-0.7,0.7);p.vy=rand(-0.4,0.8);p.vz=rand(-0.7,0.7);
  p.maxLife=rand(0.28,0.52);p.life=p.maxLife;
  p.grav=0.6;p.scale=scale;
  p.mat.color.setHex(color);p.mat.opacity=0.9;
 }

 // 唱诗小人头上飘出的音符
 const noteTex=(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const a=c.getContext('2d');
  a.font='bold 50px sans-serif';a.textAlign='center';a.textBaseline='middle';a.fillStyle='#FFF2B0';a.shadowColor='#FFB648';a.shadowBlur=8;a.fillText('♪',32,34);
  return new T.CanvasTexture(c);})();
 const notes=[];
 for(let i=0;i<8;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:noteTex,transparent:true,depthWrite:false,opacity:0}));sp.scale.set(0.8,0.8,0.8);scene.add(sp);notes.push({sp,life:0,x:0,z:0,y:0});}
 let noteCursor=0,noteTimer=0;

 // ---------- 每一夜的天气：晴夜 / 小雪 / 极光 / 平安夜 ----------
 const NIGHTS=[
  {icon:'✨',label:'星光夜',snow:170,mul:0.8,aur:0.45,fog:0.0078},
  {icon:'❄',label:'小雪夜',snow:460,mul:1.0,aur:0.55,fog:0.0095},
  {icon:'🌌',label:'极光夜',snow:260,mul:0.9,aur:1.0,fog:0.0082},
  {icon:'🎄',label:'平安夜',snow:760,mul:1.25,aur:1.0,fog:0.0102}
 ];
 function nightOf(lv){return NIGHTS[(lv-1)%NIGHTS.length];}
 function applyNight(lv){
  const N=nightOf(lv);
  snowfall.pts.geometry.setDrawRange(0,N.snow);
  snowMul=N.mul;
  world.aurora.material.opacity=N.aur;
  world.aurora2.material.opacity=N.aur*0.9;
  world.aurora2.visible=N.aur>0.6;
  scene.fog.density=N.fog;
 }

 // ---------- 3D 投影到屏幕的浮动文字提示 ----------
 const _projV=new T.Vector3();
 function spawnFloatText(text,wx,wy,wz,color='#FFE97D',size=18){
  _projV.set(wx,wy,wz).project(camera);
  if(_projV.z>1)return;
  const sx=(_projV.x*0.5+0.5)*window.innerWidth;
  const sy=(-_projV.y*0.5+0.5)*window.innerHeight;
  const el=document.createElement('div');
  el.className='float-tag';
  el.textContent=text;
  el.style.left=clamp(sx,64,window.innerWidth-64)+'px';
  el.style.top=clamp(sy,80,window.innerHeight-80)+'px';
  el.style.color=color;
  el.style.fontSize=size+'px';
  fxLayer.appendChild(el);
  setTimeout(()=>el.remove(),1050);
 }

 // ---------- 游戏状态 ----------
 let level=save.level||1;
 let record=save.best||0;
 let lamps=save.lamps||0;

 let mode='intro'; // 'intro' | 'fly' | 'win' | 'lose'
 let paused=false;
 let camMode=0; // 0: 3D 立体跟拍, 1: 立体俯瞰
 let elapsed=0,endTime=0,reason='';

 let points=0,needed=0,delivered=0,countdown=65;
 let baseSpeed=12.6;
 let combo=0,comboTimer=0;
 let jingleTimer=0,sparkTimer=0,fireworkTimer=0;

 // 圣诞雪橇主体状态
 let santaMesh=null,santaAltMarker=null;
 let santa={x:0,y:CRUISE_Y,z:15,dir:PI,vy:0,roll:0,pitch:0,turnRate:0};
 let hopTimer=0,hopCooldown=0,boostTimer=0,overpassCooldown=0;
 let camShake=0;

 // 动态实体列表
 let trail=[]; // {x,y,z,dir,roll,pitch}
 let sled=[];  // {x,y,z,dir,roll,pitch,mesh,shadow,vx,vy,vz}
 let deer=[];  // {x,z,offset,mesh}
 let homes=[]; // {x,z,k,tall,lit,flight,mult,skyDrop,mesh,chWorld}
 let gifts=[]; // {sx,sy,sz,h,a,mesh,shadow}
 let rings=[]; // {x,y,z,rotY,highAlt,active,respawn,mesh}

 // 输入状态
 const keys={};
 let pointerDown=false,pointerId=null;
 let pointerNDC=new T.Vector2();
 let pointerClient={x:0,y:0};
 let aimWorld=null; // {x,z}
 let lastTapTime=0;
 const raycaster=new T.Raycaster();
 const flightPlane=new T.Plane(new T.Vector3(0,1,0),-CRUISE_Y);
 const _rayHit=new T.Vector3();

 // 摄像机平滑位置
 const camPos=new T.Vector3(0,26,34);
 const camTarget=new T.Vector3(0,2,0);

 // ---------- 场景实体清理与关卡初始化 ----------
 // Only dispose resources that no remaining scene object uses. Textures are shared by ART.
 function retire(...roots){
  const retired=new Set();
  function resources(o,visit){
   if(o.geometry)visit(o.geometry);
   if(Array.isArray(o.material))o.material.forEach(visit);
   else if(o.material)visit(o.material);
  }
  const collect=r=>retired.add(r),retain=r=>retired.delete(r);
  for(const root of roots){
   dynGroup.remove(root);
   root.traverse(o=>resources(o,collect));
  }
  if(!retired.size)return;
  scene.traverse(o=>resources(o,retain));
  for(const r of retired)r.dispose();
 }
 function clearDynamic(){
  retire(...dynGroup.children);
  trail=[];sled=[];deer=[];homes=[];gifts=[];rings=[];
 }

 function spawnWildDeer(forcePos){
  let x=0,z=0;
  if(forcePos){x=forcePos.x;z=forcePos.z;}
  else{
   for(let i=0;i<90;i++){
    x=rand(-HALF_W+2.6,HALF_W-2.6);
    z=rand(-HALF_D+2.6,HALF_D-2.6);
    if(Math.hypot(x-santa.x,z-santa.z)>8.5 &&
       homes.every(h=>Math.hypot(x-h.x,z-h.z)>5.2) &&
       deer.every(d=>Math.hypot(x-d.x,z-d.z)>6.5))break;
   }
  }
  const mesh=ART.buildDeerPickup();
  mesh.position.set(x,0,z);
  dynGroup.add(mesh);
  deer.push({x,z,offset:rand(0,TAU),mesh});
 }

 function spawnAuroraRing(highAlt){
  let x=0,z=0;
  for(let i=0;i<70;i++){
   x=rand(-HALF_W+4.2,HALF_W-4.2);
   z=rand(-HALF_D+4.2,HALF_D-4.2);
   if(Math.hypot(x-santa.x,z-santa.z)>9 &&
      homes.every(h=>Math.hypot(x-h.x,z-h.z)>5.4) &&
      rings.every(r=>Math.hypot(x-r.x,z-r.z)>8.5))break;
  }
  const y=highAlt?8.6:5.8;
  const rotY=Math.atan2(-x,-z)+rand(-0.6,0.6);
  const mesh=ART.buildAuroraRing(highAlt);
  mesh.position.set(x,0,z);
  mesh.userData.ringPivot.position.y=y;
  mesh.userData.ringPivot.rotation.y=rotY;
  dynGroup.add(mesh);
  rings.push({x,y,z,rotY,highAlt,active:true,respawn:0,mesh});
 }

 function initLevel(goFly=false){
  clearDynamic();
  paused=false;
  AUD.setPaused(false);
  points=0;delivered=0;combo=0;comboTimer=0;
  jingleTimer=0;sparkTimer=0;fireworkTimer=0;
  hopTimer=0;hopCooldown=0;boostTimer=0;overpassCooldown=0;camShake=0;
  aimWorld=null;aimMarker.visible=false;

  countdown=Math.max(48,68-Math.min(level-1,8)*2);
  baseSpeed=12.4+Math.min(level-1,10)*0.55;

  // 圣诞老人雪橇 + 立体高度投影标尺
  santa={x:0,y:CRUISE_Y,z:HALF_D-5.5,dir:PI,vy:0,roll:0,pitch:0,turnRate:0};
  santaMesh=ART.buildSantaSleigh();
  santaMesh.scale.setScalar(1.3);
  santaMesh.position.set(santa.x,santa.y,santa.z);
  santaMesh.rotation.y=santa.dir;
  dynGroup.add(santaMesh);

  santaAltMarker=ART.makeAltitudeMarker();
  santaAltMarker.position.set(santa.x,0,santa.z);
  dynGroup.add(santaAltMarker);

  // 初始化飞行轨迹缓冲
  for(let i=0;i<=180;i++){
   trail.push({x:santa.x,y:CRUISE_Y,z:santa.z+i*0.32,dir:PI,roll:0,pitch:0});
  }

  // 构建高低错落的 3D 圣诞小镇木屋网格
  const rows=level>2?4:3;
  const cols=3;
  needed=rows*cols;
  for(let j=0;j<rows;j++){
   for(let i=0;i<cols;i++){
    const hx=(i===1&&j===1)?(rows===3?5.6:-5.6):mix(-HALF_W+5.2,HALF_W-5.2,i/(cols-1))+Math.sin(level*2.1+j*3.7+i)*1.5;
    const hz=mix(-HALF_D+5.8,HALF_D-6.5,j/(rows-1))+(i===1?-1.2:0.9);
    const k=(i+j+level)%5;
    const tall=(level>=2)&&((i+j+level)%3===0);
    const mesh=ART.buildCabin(k,tall);
    mesh.position.set(hx,0,hz);
    // 面向村中心/南侧微调朝向，立体感更自然
    mesh.rotation.y=Math.sin(i*2.3+j*1.7+level)*0.28;
    dynGroup.add(mesh);

    // 计算烟囱世界坐标
    const chLocal=mesh.userData.chimneyOffset.clone();
    chLocal.applyAxisAngle(new T.Vector3(0,1,0),mesh.rotation.y);
    const chWorld=new T.Vector3(hx+chLocal.x,chLocal.y,hz+chLocal.z);

    homes.push({x:hx,z:hz,k,tall,lit:false,flight:false,mult:1,skyDrop:false,mesh,chWorld});
   }
  }

  // 第一只驯鹿放在正前方，开局秒收！再刷新 3 只野生驯鹿
  spawnWildDeer({x:0,z:santa.z-7.5});
  spawnWildDeer();spawnWildDeer();spawnWildDeer();

  // 3D 极光加速环（随关卡增多，含高空跃升环！）
  const ringCount=level===1?1:level===2?2:3;
  for(let r=0;r<ringCount;r++){
   spawnAuroraRing(r>0);
  }

  applyNight(level);
  // 广场大树进度归零（开屏演示时先亮一半，好看）
  world.heroTree.userData.setProgress(goFly?0:0.6);

  // 演示模式下先点亮 2 栋演示小屋增加温暖氛围
  mode=goFly?'fly':'intro';
  if(mode==='intro'){
   ART.setCabinLit(homes[0].mesh,true);
   if(homes[2])ART.setCabinLit(homes[2].mesh,true);
   // 预览编队：3 只展示驯鹿
   for(let i=0;i<3;i++)addReindeerToTrain(true);
  }

  updateUI();
 }

 function addReindeerToTrain(isDemo=false){
  const idx=sled.length;
  const tailPt=trail[trail.length-1]||{x:santa.x,y:CRUISE_Y,z:santa.z+2,dir:santa.dir,roll:0,pitch:0};
  const mesh=ART.buildReindeer(idx===0);
  mesh.scale.setScalar(1.04);
  mesh.position.set(tailPt.x,tailPt.y,tailPt.z);
  mesh.rotation.y=tailPt.dir;
  dynGroup.add(mesh);

  const shadow=ART.makeGroundShadow(2.0,'shadow');
  shadow.position.set(tailPt.x,0.04,tailPt.z);
  dynGroup.add(shadow);

  sled.push({
   x:tailPt.x,y:tailPt.y,z:tailPt.z,
   dir:tailPt.dir,roll:0,pitch:0,
   mesh,shadow,vx:0,vy:0,vz:0,isDemo
  });
 }

 // ---------- 开始飞行 ----------
 function startFlight(){
  AUD.unlock();
  AUD.bell(0);
  if(mode==='intro'){
   // 清除演示状态的亮灯与演示驯鹿，正式开飞！
   for(const h of homes)ART.setCabinLit(h.mesh,false);
   world.heroTree.userData.setProgress(0);
   retire(...sled.flatMap(q=>[q.mesh,q.shadow]));
   sled=[];
   santa={x:0,y:CRUISE_Y,z:HALF_D-5.5,dir:PI,vy:0,roll:0,pitch:0,turnRate:0};
   trail=[];
   for(let i=0;i<=180;i++)trail.push({x:santa.x,y:CRUISE_Y,z:santa.z+i*0.32,dir:PI,roll:0,pitch:0});
   mode='fly';
   updateUI();
  }
 }

 // ---------- 极光跃升（3D 垂直拔高跨越队尾！） ----------
 function triggerSkyHop(){
  if(mode!=='fly'||paused)return;
  if(hopCooldown>0||hopTimer>0)return;
  AUD.skyHop();
  hopTimer=HOP_DUR;
  hopCooldown=HOP_CD;
  camShake=0.32;
  spawnBurst(santa.x,santa.y-0.5,santa.z,18,[0x4EFFDF,0xFFE878,0xFFFFFF],8.5,5,1.1);
  spawnFloatText('极光跃升!',santa.x,santa.y+2.2,santa.z,'#68FFF0',17);
 }

 // ---------- 送礼抵达烟囱 ----------
 function arriveGift(h){
  h.lit=true;h.flight=false;
  ART.setCabinLit(h.mesh,true);
  delivered++;
  combo=comboTimer>0?combo+1:1;
  comboTimer=5.2;

  const basePay=100*Math.max(1,h.mult);
  const comboBonus=(combo>1)?(combo-1)*40:0;
  const skyBonus=h.skyDrop?Math.round(basePay*0.5):0;
  const totalPay=basePay+comboBonus+skyBonus;
  points+=totalPay;
  camShake=Math.max(camShake,0.22);

  AUD.lightHouse(combo);
  spawnBurst(h.chWorld.x,h.chWorld.y+0.4,h.chWorld.z,22,[0xFFE87C,0xFFB648,0xFFFFFF,0xFF6B6B],9.5,11,1.15);
  // 烟囱“噗”一团烟
  spawnBurst(h.chWorld.x,h.chWorld.y+0.6,h.chWorld.z,12,[0xFFFFFF,0xDDE4F0,0xB8C0D0],4.5,-1.5,1.6);
  // 广场大树又挂上一层
  if(world.heroTree.userData.setProgress(delivered/needed)){
   const tp=world.heroTree.userData.worldTop;
   spawnBurst(tp.x,tp.y-3,tp.z,20,[0xFFE46A,0xFF425C,0x38F2C0,0xFFFFFF],9,6,1.4);
   AUD.bell(Math.min(10,delivered+3));
  }

  let label='+'+totalPay;
  if(h.skyDrop)label='高空空投 +'+totalPay;
  else if(combo>=2)label=combo+'连击 +'+totalPay;
  spawnFloatText(label,h.chWorld.x,h.chWorld.y+1.8,h.chWorld.z,h.skyDrop?'#78FFF4':'#FFE979',20);

  if(delivered>=needed)finishLevel(true,'');
 }

 // ---------- 结算逻辑 ----------
 function finishLevel(win,msg){
  if(mode!=='fly')return;
  mode=win?'win':'lose';
  endTime=elapsed;
  reason=msg;
  aimWorld=null;aimMarker.visible=false;

  if(win){
   countdown=Math.max(0,countdown);
   const timeBonus=Math.ceil(countdown)*10;
   points+=timeBonus;
   save.level=level+1;
   AUD.win();
   for(const h of homes){
    spawnBurst(h.chWorld.x,h.chWorld.y+1.2,h.chWorld.z,10,[0xFFE46A,0xFFFFFF,0x52FFE0],9,9,1.1);
   }
   spawnFloatText('全镇亮灯! +' + timeBonus + ' 时间奖',santa.x,santa.y+2.5,santa.z,'#FFE97C',22);
  }else{
   AUD.fail();
   camShake=0.65;
   for(const q of sled){
    q.vx=rand(-11,11);q.vy=rand(4,12);q.vz=rand(-11,11);
   }
   spawnBurst(santa.x,santa.y,santa.z,26,[0xFF6677,0xFFE488,0xFFFFFF],10,12,1.2);
  }
  lamps+=delivered;
  save.lamps=lamps;
  record=Math.max(points,record);
  save.best=record;
  persist();
  updateUI();
 }

 // ---------- UI 同步 ----------
 function updateUI(){
  ui.intro.classList.toggle('hidden',mode!=='intro');
  ui.hud.classList.toggle('hidden',mode==='intro');
  ui.pause.classList.toggle('hidden',!paused||mode!=='fly');
  if(paused||mode!=='fly'||needed-delivered>3)guideHomes();

  const showEnd=(mode==='win'||mode==='lose')&&(elapsed-endTime>(mode==='win'?1.35:0.75));
  ui.end.classList.toggle('hidden',!showEnd);

  {const N=nightOf(level);ui.introNight.textContent=`第 ${level} 夜 · ${N.icon} ${N.label} · 🏠×${needed}`;}
  ui.btnSound.textContent=AUD.muted?'🔇':'🔊';
  ui.btnCam.textContent=camMode===0?'🎥 3D跟拍':'🗺️ 立体俯瞰';

  if(showEnd){
   const isWin=mode==='win';
   ui.endBadge.textContent=isWin?'🎄 圣诞奇迹达成':'❄️ 航程中断';
   ui.endBadge.className='end-badge '+(isWin?'win':'lose');
   ui.endTitle.textContent=isWin?'全镇灯火璀璨！':reason;
   ui.endStats.innerHTML=`点亮雪屋 <b>${delivered} / ${needed}</b> &nbsp;·&nbsp; 本夜得分 <b>${points}</b>`;
   ui.endBest.textContent=`历史最高 ${record} 分  ·  累计点亮 ${lamps} 栋圣诞小屋`;
   ui.btnNext.textContent=isWin?'飞往下一座镇子 →':'重新起飞';
  }
 }

 function updateHUDValues(){
  ui.score.textContent=points+' 分';
  if(combo>=2&&comboTimer>0){
   ui.combo.textContent=`🔥 ${combo}连击`;
   ui.combo.classList.remove('hidden');
  }else{
   ui.combo.classList.add('hidden');
  }
  ui.lit.textContent=`点亮 ${delivered}/${needed}`;
  ui.mult.textContent=`礼物 ×${sled.length+1}`;
  const sec=Math.ceil(Math.max(0,countdown));
  ui.timer.textContent=sec+' 秒';
  ui.timer.classList.toggle('urgent',sec<=10);

  // 跃升按钮冷却环
  const circ=163.36; // 2*PI*26
  const ratio=hopCooldown<=0?1:clamp(1-hopCooldown/HOP_CD,0,1);
  ui.hopRing.style.strokeDashoffset=(circ*(1-ratio)).toFixed(1);
  const ready=hopCooldown<=0&&hopTimer<=0;
  ui.btnHop.classList.toggle('ready',ready);
  ui.btnHop.classList.toggle('active',hopTimer>0);
  ui.hopLabel.textContent=hopTimer>0?'腾空中':ready?'跃升':'充能';

  // 动态微提示
  if(mode==='fly'){
   if(boostTimer>0)ui.hint.textContent='⚡ 加速中！吸附驯鹿';
   else if(hopTimer>0)ui.hint.textContent='✨ 跃升！从队尾上方飞过';
   else if(sled.length===0)ui.hint.textContent='🔔 拖动飞行 · 找头顶铃铛的驯鹿';
   else if(delivered===0)ui.hint.textContent='🎁 飞近冒金烟的烟囱 · 自动送礼';
   else if(sled.length>=4)ui.hint.textContent='⚠ 小心撞尾！点「跃升」飞过去';
   else ui.hint.textContent='🎄 穿花环 加速 +3秒';
  }else if(mode==='win'){
   ui.hint.textContent='🎄 全镇亮灯！圣诞快乐！';
  }
 }

 // ---------- 指针与键盘输入 ----------
 function screenToAim(clientX,clientY){
  const rect=canvas.getBoundingClientRect();
  pointerNDC.x=((clientX-rect.left)/rect.width)*2-1;
  pointerNDC.y=-((clientY-rect.top)/rect.height)*2+1;
  pointerClient.x=clientX;
  pointerClient.y=clientY;

  raycaster.setFromCamera(pointerNDC,camera);
  if(raycaster.ray.intersectPlane(flightPlane,_rayHit)){
   const dist=Math.hypot(_rayHit.x-santa.x,_rayHit.z-santa.z);
   if(dist<58){
    return {x:clamp(_rayHit.x,-HALF_W-2,HALF_W+2),z:clamp(_rayHit.z,-HALF_D-2,HALF_D+2)};
   }
  }
  // 兜底：若指向天空地平线上方，则按雪橇在屏幕中的相对方向投影
  _projV.set(santa.x,santa.y,santa.z).project(camera);
  const sx=(_projV.x*0.5+0.5)*rect.width+rect.left;
  const sy=(-_projV.y*0.5+0.5)*rect.height+rect.top;
  const dx=clientX-sx,dy=clientY-sy;
  if(Math.hypot(dx,dy)>10){
   const len=Math.hypot(dx,dy);
   return {x:santa.x+(dx/len)*12,z:santa.z+(dy/len)*12};
  }
  return null;
 }

 canvas.addEventListener('pointerdown',e=>{
  if(e.button===2){triggerSkyHop();return;}
  AUD.unlock();
  if(mode==='intro'){startFlight();}
  if(mode!=='fly'||paused)return;

  // 快速双击触发极光跃升（便捷触屏操作）
  const now=performance.now();
  if(now-lastTapTime<280&&e.pointerType!=='mouse'){
   triggerSkyHop();
  }
  lastTapTime=now;

  pointerDown=true;
  pointerId=e.pointerId;
  try{canvas.setPointerCapture(e.pointerId);}catch(_){}
  aimWorld=screenToAim(e.clientX,e.clientY);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!pointerDown||e.pointerId!==pointerId||mode!=='fly'||paused)return;
  aimWorld=screenToAim(e.clientX,e.clientY);
 });
 function endPointer(e){
  if(e.pointerId===pointerId){pointerDown=false;pointerId=null;aimWorld=null;}
 }
 canvas.addEventListener('pointerup',endPointer);
 canvas.addEventListener('pointercancel',endPointer);
 canvas.addEventListener('contextmenu',e=>e.preventDefault());

 window.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='Escape'||e.code==='KeyP'){
   if(mode==='fly'){
    paused=!paused;
    AUD.setPaused(paused);
    updateUI();
   }
  }else if(e.code==='Space'||e.code==='ShiftLeft'||e.code==='ShiftRight'){
   e.preventDefault();
   if(mode==='intro')startFlight();
   else if(mode==='fly')triggerSkyHop();
   else if((mode==='win'||mode==='lose')&&!ui.end.classList.contains('hidden'))handleEndNext();
  }else if(e.code==='Enter'){
   if(mode==='intro')startFlight();
   else if((mode==='win'||mode==='lose')&&!ui.end.classList.contains('hidden'))handleEndNext();
  }else if(e.code==='KeyV'){
   toggleCamera();
  }else if(e.code==='KeyM'){
   AUD.toggleMute();updateUI();
  }
 });
 window.addEventListener('keyup',e=>{keys[e.code]=false;});

 // UI 按钮事件绑定
 function toggleCamera(){
  camMode=(camMode+1)%2;
  updateUI();
 }
 function handleEndNext(){
  AUD.unlock();
  if(mode==='win')level++;
  initLevel(true);
 }
 ui.btnStart.addEventListener('click',()=>startFlight());
 ui.btnPause.addEventListener('click',()=>{
  if(mode!=='fly')return;
  paused=!paused;AUD.setPaused(paused);updateUI();
 });
 ui.btnResume.addEventListener('click',()=>{
  paused=false;AUD.setPaused(false);updateUI();
 });
 ui.btnRestartPause.addEventListener('click',()=>{
  paused=false;AUD.setPaused(false);initLevel(true);
 });
 ui.btnSound.addEventListener('click',()=>{
  AUD.toggleMute();updateUI();
 });
 ui.btnCam.addEventListener('click',()=>toggleCamera());
 ui.btnHop.addEventListener('pointerdown',e=>{
  e.stopPropagation();e.preventDefault();
  triggerSkyHop();
 });
 ui.btnNext.addEventListener('click',()=>handleEndNext());

 // ---------- 窗口自适应 ----------
 function onResize(){
  const w=window.innerWidth,h=window.innerHeight;
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
 }
 window.addEventListener('resize',onResize);
 onResize();

 // ---------- 核心逐帧更新 ----------
 function updateEnvironment(dt){
  // 流动极光双层波浪
  const waveAurora=(mesh,spd,amp)=>{
   const pos=mesh.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i);
    pos.setZ(i,Math.sin(x*0.1+elapsed*spd)*amp+Math.cos(x*0.05-elapsed*spd*0.6)*amp*0.5);
   }
   pos.needsUpdate=true;
  };
  waveAurora(world.aurora,1.15,2.6);
  waveAurora(world.aurora2,0.85,3.2);

  // 3D 飘雪更新
  const sp=snowfall.pos,sv=snowfall.vel,halfA=snowfall.area/2;
  for(let i=0;i<snowfall.count;i++){
   const i3=i*3;
   sp[i3+1]-=sv[i]*dt*snowMul;
   sp[i3]+=Math.sin(elapsed*0.7+i)*0.75*dt;
   sp[i3+2]+=Math.cos(elapsed*0.5+i*1.3)*0.55*dt;
   if(sp[i3+1]<0.1){
    sp[i3+1]=snowfall.maxY;
    sp[i3]=rand(-halfA,halfA);
    sp[i3+2]=rand(-halfA,halfA);
   }
  }
  snowfall.pts.geometry.attributes.position.needsUpdate=true;

  // 木屋动态特效（旋转目标圈、烟囱跳动箭头、亮灯烟囱白烟与彩灯闪烁）
  for(const h of homes){
   const u=h.mesh.userData;
   const isLit=h.lit||u.lit;
   // 烟囱烟：没送礼是往上窜的金色闪烟，送到后变成慢悠悠的白烟
   for(const sm of u.smokes){
    sm.u=(sm.u+dt*(isLit?0.4:0.55))%1;
    const ch=u.chimneyOffset;
    sm.m.position.set(
     ch.x+Math.sin(sm.u*6+h.k)*(isLit?0.45:0.22),
     ch.y+0.2+sm.u*(isLit?3.6:4.4),
     ch.z+Math.cos(sm.u*5+h.k)*0.3
    );
    sm.m.scale.setScalar(isLit?0.24+sm.u*0.5:0.16+sm.u*0.28);
    sm.m.material.opacity=(1-sm.u)*(isLit?0.55:0.75)*(isLit?1:0.75+Math.sin(elapsed*12+sm.u*20)*0.25);
   }
   if(isLit){
    u.litStar.rotation.y+=dt*2.4;
    const pulse=1+Math.sin(elapsed*5+h.k)*0.12;
    u.litStar.scale.setScalar(0.42*pulse);
    const blink=Math.sin(elapsed*4+h.k)>0;
    u.bulbsA.visible=blink;u.bulbsB.visible=!blink||Math.sin(elapsed*9+h.k)>0.3;
    u.kidArm.rotation.z=-0.6+Math.sin(elapsed*9+h.k)*0.6;
   }else{
    u.tgtRing.rotation.z+=dt*0.95;
    u.arrow.position.y=u.baseArrowY+Math.sin(elapsed*3.4+h.k)*0.3;
    u.arrow.rotation.y+=dt*1.4;
   }
  }
  // 路灯彩灯串交替闪
  {const b=Math.sin(elapsed*3.1)>0;world.strA.visible=b;world.strB.visible=!b||Math.sin(elapsed*7.3)>0.6;}
  // 溜冰小人绕着冰面转圈
  for(const k of world.pond.userData.skaters){
   const a=elapsed*0.9+k.ph;
   k.g.position.set(Math.cos(a)*1.9,0.05+Math.abs(Math.sin(elapsed*3+k.ph))*0.04,Math.sin(a)*1.25);
   k.g.rotation.y=-a;k.g.rotation.z=Math.sin(elapsed*3+k.ph)*0.12;
  }
  // 唱诗小人一起摇摆，头上飘音符
  world.carolers.userData.people.forEach((pg,i)=>{pg.rotation.z=Math.sin(elapsed*2.4+i*0.6)*0.08;pg.position.y=Math.max(0,Math.sin(elapsed*4.8+i))*0.05;});
  noteTimer-=dt;
  if(noteTimer<=0){
   noteTimer=0.55;
   const n=notes[noteCursor];noteCursor=(noteCursor+1)%notes.length;
   const cp=world.carolers.position;
   n.life=2.2;n.x=cp.x+rand(-0.9,0.9);n.z=cp.z+rand(-0.2,0.3);n.y=1.7;
  }
  for(const n of notes){
   if(n.life<=0)continue;
   n.life-=dt;n.y+=dt*0.9;
   n.sp.position.set(n.x+Math.sin(n.life*3)*0.25,n.y,n.z);
   n.sp.material.opacity=Math.min(1,n.life)*0.95;
   if(n.life<=0)n.sp.material.opacity=0;
  }
  // 雪地闪光 3 组交替
  world.sparkles.forEach((pt,k)=>{pt.material.opacity=0.25+Math.max(0,Math.sin(elapsed*2.2+k*2.1))*0.6;});
  // 雪地光痕淡出
  for(const g of glowTrail){
   if(g.life<=0)continue;
   g.life-=dt;
   if(g.life<=0){g.m.visible=false;continue;}
   const u=g.life/2.4;
   g.m.material.opacity=u*0.85;
   g.m.scale.set(0.8+u*0.9,1,0.8+u*0.9);
  }
  // 广场大树顶星呼吸
  {const tu=world.heroTree.userData;if(tu.starGlow.material.opacity>0){tu.star.rotation.y+=dt*1.2;tu.starGlow.material.opacity=0.75+Math.sin(elapsed*4)*0.2;}}

  // 野生驯鹿动态光环与悬浮
  for(const d of deer){
   const u=d.mesh.userData;
   const bob=Math.sin(elapsed*3.2+d.offset);
   // 雪地上的小鹿：东张西望，时不时蹦一下
   u.deer.position.y=Math.max(0,Math.sin(elapsed*2.4+d.offset))**6*0.45;
   u.deer.rotation.y=d.offset+Math.sin(elapsed*0.7+d.offset)*1.1;
   u.deer.userData.head.rotation.y=Math.sin(elapsed*1.6+d.offset)*0.5;
   u.ring.rotation.z+=dt*1.6;
   u.outerRing.rotation.z-=dt*1.1;
   u.ring.position.y=u.outerRing.position.y=3.4+bob*0.22;
   u.star.rotation.y+=dt*1.5;
   u.star.rotation.z=Math.sin(elapsed*5+d.offset)*0.22;
   u.star.position.y=3.4+bob*0.22;
   u.deer.userData.legs.forEach((leg,i)=>{
    leg.rotation.x=Math.sin(elapsed*5+d.offset+(i%2?PI:0))*0.18;
   });
  }

  // 3D 极光加速环动态旋转与重生
  for(const r of rings){
   if(!r.active){
    r.respawn-=dt;
    if(r.respawn<=0){
     r.active=true;
     // 换一个新位置重生
     for(let i=0;i<60;i++){
      const nx=rand(-HALF_W+4.2,HALF_W-4.2),nz=rand(-HALF_D+4.2,HALF_D-4.2);
      if(Math.hypot(nx-santa.x,nz-santa.z)>10&&homes.every(h=>Math.hypot(nx-h.x,nz-h.z)>5.2)){
       r.x=nx;r.z=nz;break;
      }
     }
     r.mesh.position.set(r.x,0,r.z);
     r.mesh.visible=true;
    }
    continue;
   }
   const u=r.mesh.userData;
   u.ringPivot.position.y=r.y+Math.sin(elapsed*2.6+r.x)*0.35;
   u.outer.rotation.z=Math.sin(elapsed*1.4+r.x)*0.1;
   u.inner.rotation.z-=dt*0.9;
   u.gems.forEach((g,idx)=>g.rotation.y+=dt*(2.2+idx*0.2));
  }

  // 3D 粒子池更新
  for(let i=0;i<POOL_SIZE;i++){
   const p=particlePool[i];
   if(!p.active)continue;
   p.life-=dt;
   if(p.life<=0){p.active=false;p.mesh.visible=false;continue;}
   p.vy-=p.grav*dt;
   p.mesh.position.x+=p.vx*dt;
   p.mesh.position.y+=p.vy*dt;
   p.mesh.position.z+=p.vz*dt;
   p.mesh.rotation.x+=dt*5;
   p.mesh.rotation.y+=dt*6;
   const u=p.life/p.maxLife;
   p.mesh.scale.setScalar(p.scale*u);
   p.mat.opacity=u;
  }
 }

 function updateReins(){
  if(mode==='lose'||sled.length===0){
   reinGeo.setDrawRange(0,0);
   return;
  }
  let idx=0;
  // 起点：雪橇尾部中心
  reinPositions[idx++]=santa.x-Math.sin(santa.dir)*1.25;
  reinPositions[idx++]=santa.y+0.7;
  reinPositions[idx++]=santa.z-Math.cos(santa.dir)*1.25;
  for(const q of sled){
   reinPositions[idx++]=q.x;
   reinPositions[idx++]=q.y+0.88;
   reinPositions[idx++]=q.z;
  }
  reinGeo.attributes.position.needsUpdate=true;
  reinGeo.setDrawRange(0,sled.length+1);
  updateRibbon();
 }

 function updateRibbon(){
  if(mode==='lose'||trail.length<3){ribbon.visible=false;return;}
  const total=SEG_GAP*(sled.length+1)+3;
  let walk=0,n=0;
  const step=total/(RIB_N-1);
  let nextAt=0;
  for(let i=0;i<trail.length&&n<RIB_N;i++){
   if(i>0){const a=trail[i-1],b=trail[i];walk+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);}
   if(walk<nextAt&&i<trail.length-1)continue;
   const p=trail[i];
   const hw=0.42*(1-0.5*n/(RIB_N-1));
   const px=Math.cos(p.dir)*hw,pz=-Math.sin(p.dir)*hw;
   const y=p.y+0.12+Math.sin(elapsed*5-n*0.35)*0.06;
   ribPos.set([p.x+px,y,p.z+pz,p.x-px,y,p.z-pz],n*6);
   const u=Math.min(1,walk/total);
   ribUV.set([u,0,u,1],n*4);
   n++;nextAt+=step;
   if(walk>total)break;
  }
  if(n<2){ribbon.visible=false;return;}
  for(let k=n;k<RIB_N;k++){ribPos.copyWithin(k*6,(n-1)*6,(n-1)*6+6);ribUV.copyWithin(k*4,(n-1)*4,(n-1)*4+4);}
  ribGeo.attributes.position.needsUpdate=true;
  ribGeo.attributes.uv.needsUpdate=true;
  ribbon.visible=true;
  ribMat.opacity=(hopTimer>0||boostTimer>0)?1:0.8;
 }

 function updateSleighVisuals(dt){
  santaMesh.position.set(santa.x,santa.y,santa.z);
  santaMesh.rotation.y=santa.dir;
  const su=santaMesh.userData;
  su.body.rotation.z=santa.roll;
  su.body.rotation.x=santa.pitch;
  // 圣诞帽轻摆 + 右手挥手
  su.hat.rotation.z=Math.sin(elapsed*6)*0.08+santa.roll*0.4;
  su.armR.rotation.z=-0.35+Math.sin(elapsed*7)*0.45;
  su.armR.rotation.x=-0.2;
  if(mode==='fly'||mode==='intro'){
   glowTimer-=dt;
   if(glowTimer<=0){dropGlow(santa.x,santa.z);glowTimer=0.085;}
  }

  // 跃升 / 涡轮加速时的极光尾焰光环
  const boostFX=(hopTimer>0||boostTimer>0);
  su.boostAura.material.opacity=boostFX?(0.55+Math.sin(elapsed*18)*0.25):0;
  su.boostAura.scale.setScalar(boostFX?(1.0+Math.sin(elapsed*14)*0.15):0.6);
  su.boostAura.rotation.z+=dt*5;

  // 地面高度投影标尺（高度越高，光柱越清晰、地面投影越柔和）
  santaAltMarker.position.set(santa.x,0,santa.z);
  const altU=santaAltMarker.userData;
  const hFactor=clamp((santa.y-CRUISE_Y)/(HOP_Y-CRUISE_Y),0,1);
  altU.ring.rotation.z+=dt*(1.4+hFactor*2.4);
  altU.ring.scale.setScalar(3.1+hFactor*1.4);
  altU.ring.material.opacity=0.42+hFactor*0.45;
  altU.shadow.scale.setScalar(Math.max(1.8,3.2-hFactor*0.9));
  altU.beam.scale.set(1+hFactor*0.7,santa.y,1+hFactor*0.7);
  altU.beam.position.y=santa.y*0.5;
  altU.beam.material.opacity=0.12+hFactor*0.32;

  // 航向指示箭头
  world.navArrow.visible=(mode==='fly');
  if(mode==='fly'){
   world.navArrow.position.set(
    santa.x+Math.sin(santa.dir)*3.1,
    santa.y+0.55,
    santa.z+Math.cos(santa.dir)*3.1
   );
   world.navArrow.rotation.y=santa.dir;
   world.navArrow.rotation.z=santa.roll*0.6;
  }

  // 拖拽目标点 3D 指示环
  if(aimWorld&&mode==='fly'){
   aimMarker.visible=true;
   aimMarker.position.set(aimWorld.x,CRUISE_Y,aimWorld.z);
   aimRing.rotation.z+=dt*3.2;
  }else{
   aimMarker.visible=false;
  }
 }

 function updateIntroAnimation(dt){
  // 标题界面：雪橇与 3 只驯鹿绕着小镇优雅 8 字巡航
  const a=elapsed*0.58;
  const nx=Math.sin(a)*13.5;
  const nz=Math.sin(a*2)*8.5;
  const ny=CRUISE_Y+1.4+Math.sin(a*2.5)*1.4;
  const dx=nx-santa.x,dz=nz-santa.z,dy=ny-santa.y;
  const newDir=Math.atan2(dx,dz);
  const turn=angDelta(santa.dir,newDir);
  santa.dir=newDir;
  santa.x=nx;santa.y=ny;santa.z=nz;
  santa.roll=mix(santa.roll,clamp(-turn*18,-0.55,0.55),dt*6);
  santa.pitch=mix(santa.pitch,clamp(-dy*1.8,-0.35,0.35),dt*6);

  if(trail.length===0||Math.hypot(santa.x-trail[0].x,santa.z-trail[0].z)>0.22){
   trail.unshift({x:santa.x,y:santa.y,z:santa.z,dir:santa.dir,roll:santa.roll,pitch:santa.pitch});
  }
  let walk=0,idx=0;
  for(let i=1;i<trail.length;i++){
   const p0=trail[i-1],p1=trail[i];
   const seg=Math.hypot(p0.x-p1.x,p0.y-p1.y,p0.z-p1.z);
   walk+=seg;
   if(idx<sled.length&&walk>=SEG_GAP*(idx+1)){
    const q=sled[idx];
    const u=(walk-SEG_GAP*(idx+1))/(seg||1);
    q.x=mix(p1.x,p0.x,u);q.y=mix(p1.y,p0.y,u);q.z=mix(p1.z,p0.z,u);
    q.dir=p1.dir;q.roll=p1.roll;q.pitch=p1.pitch;
    q.mesh.position.set(q.x,q.y,q.z);
    q.mesh.rotation.y=q.dir;
    q.mesh.userData.body.rotation.z=q.roll;
    q.mesh.userData.body.rotation.x=q.pitch;
    q.mesh.userData.legs.forEach((leg,li)=>leg.rotation.x=Math.sin(elapsed*12+idx+li*PI*0.5)*0.6);
    q.shadow.position.set(q.x,0.04,q.z);
    idx++;
   }
   if(walk>SEG_GAP*(sled.length+3)){trail.length=i+1;break;}
  }
  sparkTimer-=dt;
  if(sparkTimer<=0){
   spawnTrailSpark(santa.x-Math.sin(santa.dir)*1.4,santa.y+0.2,santa.z-Math.cos(santa.dir)*1.4,0xFFE996,0.55);
   sparkTimer=0.055;
  }
  updateSleighVisuals(dt);
  updateReins();
 }

 function updateGameplay(dt){
  if(mode==='intro'){updateIntroAnimation(dt);return;}

  if(mode==='win'){
   // 胜利时雪橇绕镇凯旋盘旋 + 持续礼花！
   const a=elapsed*0.75;
   const nx=Math.cos(a)*12.5,nz=Math.sin(a)*12.5,ny=CRUISE_Y+2.4+Math.sin(elapsed*2.5)*1.2;
   santa.dir=Math.atan2(nx-santa.x,nz-santa.z);
   santa.x=nx;santa.y=ny;santa.z=nz;
   santa.roll=0.32;santa.pitch=0;
   updateSleighVisuals(dt);
   updateReins();
   fireworkTimer-=dt;
   if(fireworkTimer<=0){
    const nearTree=Math.random()<0.4;
    const tp=world.heroTree.userData.worldTop;
    const fx=nearTree?tp.x+rand(-6,6):rand(-14,14),fz=nearTree?tp.z+rand(-3,3):rand(-14,14),fy=nearTree?tp.y+rand(1,6):rand(10,16);
    spawnBurst(fx,fy,fz,18,[0xFFE86C,0x52FFE0,0xFF6B8B,0xFFFFFF],10,7,1.25);
    fireworkTimer=0.55;
   }
   if(elapsed-endTime>1.35&&ui.end.classList.contains('hidden'))updateUI();
   return;
  }

  if(mode==='lose'){
   if(elapsed-endTime<1.8){
    for(const q of sled){
     q.vy-=24*dt;
     q.x+=q.vx*dt;q.y=Math.max(0.6,q.y+q.vy*dt);q.z+=q.vz*dt;
     if(q.y<=0.62&&q.vy<0){q.vy*=-0.45;q.vx*=0.72;q.vz*=0.72;}
     q.mesh.position.set(q.x,q.y,q.z);
     q.mesh.rotation.y+=dt*5;
     q.mesh.userData.body.rotation.z+=dt*4;
     q.shadow.position.set(q.x,0.04,q.z);
    }
   }
   if(elapsed-endTime>0.75&&ui.end.classList.contains('hidden'))updateUI();
   return;
  }

  // ---------- 正式飞行中 ('fly') ----------
  AUD.tickMusic();
  if(comboTimer>0){comboTimer-=dt;if(comboTimer<=0)combo=0;}
  if(hopCooldown>0)hopCooldown=Math.max(0,hopCooldown-dt);
  if(boostTimer>0)boostTimer=Math.max(0,boostTimer-dt);
  if(overpassCooldown>0)overpassCooldown=Math.max(0,overpassCooldown-dt);

  // 计算目标 3D 飞行高度（常规波浪巡航 vs 极光跃升抛物弧！）
  let targetY=CRUISE_Y+Math.sin(elapsed*2.8)*0.26;
  if(hopTimer>0){
   hopTimer=Math.max(0,hopTimer-dt);
   const u=1-hopTimer/HOP_DUR; // 0 -> 1
   targetY=CRUISE_Y+Math.sin(u*PI)*(HOP_Y-CRUISE_Y);
  }
  const prevY=santa.y;
  santa.y=mix(santa.y,targetY,clamp(dt*11,0,1));
  santa.vy=(santa.y-prevY)/Math.max(dt,0.001);

  // 计算转向输入（拖拽指向 + 键盘 WASD / 方向键）
  let steer=santa.dir;
  const kx=Number(!!(keys.ArrowRight||keys.KeyD))-Number(!!(keys.ArrowLeft||keys.KeyA));
  const kz=Number(!!(keys.ArrowDown||keys.KeyS))-Number(!!(keys.ArrowUp||keys.KeyW));
  if(aimWorld){
   const ad=Math.hypot(aimWorld.x-santa.x,aimWorld.z-santa.z);
   if(ad>1.4)steer=Math.atan2(aimWorld.x-santa.x,aimWorld.z-santa.z);
  }
  if(kx||kz)steer=Math.atan2(kx,kz);

  // 随驯鹿变长略微增大转弯半径；涡轮加速时提速并增强操控响应
  const len=sled.length;
  const boostMul=boostTimer>0?1.36:1.0;
  const turnLimit=(5.4/(1+len*0.042))*(boostTimer>0?1.18:1.0);
  const spd=(baseSpeed+Math.min(3.4,len*0.26))*boostMul;
  const radius=spd/turnLimit;

  // 柔和边界自动回正辅助（避免生硬撞墙）
  const svx=Math.sin(steer),svz=Math.cos(steer);
  const inX=(santa.x<-HALF_W+radius*0.85&&svx<0.02)?1:(santa.x>HALF_W-radius*0.85&&svx>-0.02)?-1:0;
  const inZ=(santa.z<-HALF_D+radius*0.85&&svz<0.02)?1:(santa.z>HALF_D-radius*0.85&&svz>-0.02)?-1:0;
  if(inX||inZ){
   steer=Math.atan2(inX*1.35+svx,inZ*1.35+svz);
  }

  const dAng=clamp(angDelta(santa.dir,steer),-turnLimit*dt,turnLimit*dt);
  santa.dir+=dAng;
  santa.turnRate=dAng/Math.max(dt,0.001);

  // 平滑更新雪橇倾斜（转弯压坡 roll + 俯仰 pitch）
  const targetRoll=clamp(-santa.turnRate*0.14,-0.58,0.58);
  const targetPitch=clamp(-santa.vy*0.048,-0.46,0.42);
  santa.roll=mix(santa.roll,targetRoll,clamp(dt*9,0,1));
  santa.pitch=mix(santa.pitch,targetPitch,clamp(dt*9,0,1));

  // 位移更新
  santa.x=clamp(santa.x+Math.sin(santa.dir)*spd*dt,-HALF_W,HALF_W);
  santa.z=clamp(santa.z+Math.cos(santa.dir)*spd*dt,-HALF_D,HALF_D);

  // 记录 3D 空间航迹（包含 Y 高度，让后续驯鹿做出真实 3D 过山车般的翻腾弧线！）
  const headTrail=trail[0];
  if(!headTrail||Math.hypot(santa.x-headTrail.x,santa.y-headTrail.y,santa.z-headTrail.z)>0.18){
   trail.unshift({x:santa.x,y:santa.y,z:santa.z,dir:santa.dir,roll:santa.roll,pitch:santa.pitch});
  }

  // 更新驯鹿长龙跟随 + 真实 3D 撞尾 / 高空跨越判定
  let walk=0,segIdx=0;
  for(let i=1;i<trail.length;i++){
   const a=trail[i-1],b=trail[i];
   const dist=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
   walk+=dist;
   while(segIdx<len&&walk>=SEG_GAP*(segIdx+1)){
    const q=sled[segIdx];
    const u=(walk-SEG_GAP*(segIdx+1))/(dist||1);
    q.x=mix(b.x,a.x,u);
    q.y=mix(b.y,a.y,u)+Math.sin(elapsed*6+segIdx*0.7)*0.16;
    q.z=mix(b.z,a.z,u);
    q.dir=b.dir;
    q.roll=b.roll;
    q.pitch=b.pitch;

    q.mesh.position.set(q.x,q.y,q.z);
    q.mesh.rotation.y=q.dir;
    q.mesh.userData.body.rotation.z=q.roll;
    q.mesh.userData.body.rotation.x=q.pitch;
    // 奔跑四腿动画
    const runSpd=14*boostMul;
    q.mesh.userData.legs.forEach((leg,li)=>{
     const phase=elapsed*runSpd+segIdx*0.9+(li<2?0:PI)+(li%2?0.35:0);
     leg.rotation.x=Math.sin(phase)*0.68;
    });
    // 地面投影随高度缩放
    q.shadow.position.set(q.x,0.04,q.z);
    const qh=clamp((q.y-CRUISE_Y)/(HOP_Y-CRUISE_Y),0,1);
    q.shadow.scale.setScalar(Math.max(1.2,2.1-qh*0.7));

    // 队尾碰撞检测（仅检查第 4 只及以后：segIdx >= 3）
    if(segIdx>=3){
     const hDist=Math.hypot(q.x-santa.x,q.z-santa.z);
     const vDist=Math.abs(q.y-santa.y);
     // 近距离危险警示红圈
     const danger=clamp(1-(hDist-1.9)/3.4,0,1)*(vDist<2.4?1:0.2);
     q.mesh.userData.warnRing.material.opacity=danger*0.72;

     if(hDist<1.9){
      if(vDist<2.15){
       finishLevel(false,'撞到自己的驯鹿长龙啦！');
       return;
      }else if(santa.y>q.y+2.15&&overpassCooldown<=0){
       // 立体高空跨越自己队尾的爽感奖励！
       overpassCooldown=1.25;
       points+=120;
       AUD.bell(Math.min(10,len+2));
       spawnBurst(santa.x,santa.y-1.0,santa.z,14,[0x68FFF0,0xFFE86C,0xFFFFFF],7,6,1.0);
       spawnFloatText('立体跨越! +120',santa.x,santa.y+2.0,santa.z,'#68FFF4',19);
      }
     }
    }else{
     q.mesh.userData.warnRing.material.opacity=0;
    }
    segIdx++;
   }
   if(walk>SEG_GAP*(len+3)){trail.length=i+1;break;}
  }

  // 收集野生驯鹿（涡轮加速时带柔和磁吸效果！）
  if(sled.length<MAX_DEER){
   for(let i=deer.length-1;i>=0;i--){
    const d=deer[i];
    const dist=Math.hypot(d.x-santa.x,d.z-santa.z);
    if(boostTimer>0&&dist<7.5&&dist>0.1){
     d.x=mix(d.x,santa.x,dt*4.2);
     d.z=mix(d.z,santa.z,dt*4.2);
     d.mesh.position.set(d.x,0,d.z);
    }
    if(dist<3.1){
     retire(d.mesh);
     deer.splice(i,1);
     addReindeerToTrain(false);
     if(sled.length<MAX_DEER)spawnWildDeer();
     else{
      retire(...deer.map(rem=>rem.mesh));
      deer=[];
     }
     AUD.bell(Math.min(10,sled.length));
     spawnBurst(santa.x,santa.y+0.6,santa.z,14,[0x52FFBE,0xFFF099,0xFFFFFF],8,8,1.0);
     spawnFloatText('驯鹿 +1 (×'+(sled.length+1)+')',santa.x,santa.y+2.2,santa.z,'#8CFFE2',17);
     break;
    }
   }
  }

  // 穿越 3D 极光加速环判定！
  for(const r of rings){
   if(!r.active)continue;
   const hDist=Math.hypot(r.x-santa.x,r.z-santa.z);
   const vDist=Math.abs(r.y-santa.y);
   if(hDist<3.2&&vDist<2.85){
    r.active=false;
    r.respawn=6.5;
    r.mesh.visible=false;
    boostTimer=3.4;
    hopCooldown=0; // 穿环立刻刷新跃升冷却！
    countdown+=3;
    const bonus=r.highAlt?250:150;
    points+=bonus;
    camShake=0.35;
    AUD.ringBoost();
    spawnBurst(r.x,r.y,r.z,26,[0x2E9C58,0xFFE86C,0xFF425C,0xFFFFFF],11,6,1.25);
    spawnFloatText((r.highAlt?'高空花环 ':'花环加速 ')+'+3秒',r.x,r.y+2.2,r.z,'#6EFFF2',19);
   }
  }

  // 自动向附近未亮灯木屋抛投 3D 礼盒！
  for(const h of homes){
   if(!h.lit&&!h.flight&&Math.hypot(h.x-santa.x,h.z-santa.z)<3.85){
    h.flight=true;
    h.mult=1+sled.length;
    h.skyDrop=santa.y>7.5;
    const gMesh=ART.buildGiftBox(GIFT_COLS[h.k%GIFT_COLS.length]);
    gMesh.position.set(santa.x,santa.y,santa.z);
    dynGroup.add(gMesh);
    const gShadow=ART.makeGroundShadow(1.6,'shadow');
    gShadow.position.set(santa.x,0.05,santa.z);
    dynGroup.add(gShadow);
    gifts.push({sx:santa.x,sy:santa.y,sz:santa.z,h,a:0,mesh:gMesh,shadow:gShadow});
    AUD.toss();
   }
  }

  // 更新飞行中的 3D 抛物线礼盒
  for(let i=gifts.length-1;i>=0;i--){
   const g=gifts[i];
   g.a+=dt*2.85;
   if(g.a>=1){
    retire(g.mesh,g.shadow);
    gifts.splice(i,1);
    arriveGift(g.h);
    continue;
   }
   const gx=mix(g.sx,g.h.chWorld.x,g.a);
   const gz=mix(g.sz,g.h.chWorld.z,g.a);
   const arcH=Math.sin(g.a*PI)*3.8;
   const gy=mix(g.sy,g.h.chWorld.y,g.a)+arcH;
   g.mesh.position.set(gx,gy,gz);
   g.mesh.rotation.x+=dt*7.5;
   g.mesh.rotation.y+=dt*6.2;
   g.mesh.scale.setScalar(1.05-g.a*0.35);
   g.shadow.position.set(gx,0.05,gz);
  }

  // 星尘尾迹 & 驯鹿铃铛节奏
  sparkTimer-=dt;
  if(sparkTimer<=0){
   const tailX=santa.x-Math.sin(santa.dir)*1.45;
   const tailZ=santa.z-Math.cos(santa.dir)*1.45;
   const col=(hopTimer>0||boostTimer>0)?0x52FFE0:0xFFE994;
   spawnTrailSpark(tailX,santa.y+0.25,tailZ,col,boostTimer>0?0.9:0.6);
   sparkTimer=boostTimer>0?0.025:0.048;
  }

  jingleTimer-=dt;
  if(jingleTimer<=0&&sled.length>0){
   AUD.trainJingle(sled.length,boostTimer>0||hopTimer>0);
   // 铃铛密度跟着速度走：加速 / 跃升时叮当更密
   jingleTimer=boostTimer>0?0.11:hopTimer>0?0.14:Math.max(0.16,0.24-sled.length*0.004);
  }

  // 倒计时
  countdown-=dt;
  if(countdown<=0&&gifts.length===0){
   countdown=0;
   finishLevel(false,'天亮啦，雪橇要返航啦');
  }

  updateSleighVisuals(dt);
  updateReins();
 }

 // ---------- 立体 3D 摄像机控制系统 ----------
 // Translate the view in camera space only when the sleigh would cross the safe frame.
 const focus=new T.Vector3(),axis=new T.Vector3(),tipPos=new T.Vector3();
 const guides=Array.from({length:3},()=>{
  const marker=document.createElement('div');
  marker.style.cssText='display:none;position:fixed;left:0;top:0;width:32px;height:32px;pointer-events:none;filter:drop-shadow(0 2px 3px #41220dbb)';
  marker.innerHTML='<svg viewBox="0 0 32 32" width="32" height="32"><path d="M2 4 L29 16 L2 28 L8 16Z" stroke="#753610" stroke-width="4" stroke-linejoin="round"/><path d="M2 4 L29 16 L2 28 L8 16Z" fill="#ffbd15" stroke="#fff4ad" stroke-width="2" stroke-linejoin="round"/><path d="M5 7 L25 16 L10 14Z" fill="#fff794"/></svg>';
  ui.hud.appendChild(marker);
  return marker;
 });
 function frameSleigh(){
  camera.updateMatrixWorld();
  focus.set(santa.x,santa.y+1.45,santa.z).applyMatrix4(camera.matrixWorldInverse);
  const h=-focus.z*Math.tan(camera.fov*PI/360),w=h*camera.aspect;
  const mx=Math.max(0,w*.9-3.9),my=Math.max(0,h*.64-3.9);
  const dx=focus.x-clamp(focus.x,-mx,mx),dy=focus.y-clamp(focus.y,-my,my);
  if(dx||dy){
   camera.position.addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld,0),dx);
   camera.position.addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld,1),dy);
   camera.updateMatrixWorld();
  }
 }
 function guideHomes(){
  let used=0;
  if(mode==='fly'&&!paused&&needed-delivered<=3){
   const w=innerWidth,h=innerHeight,top=Math.min(126,h*.28),bottom=h-Math.min(112,h*.26);
   const placed=[];
   for(const home of homes){
    if(home.lit||home.flight)continue;
    tipPos.copy(home.chWorld).project(camera);
    const tx=(tipPos.x+1)*w*.5,ty=(1-tipPos.y)*h*.5;
    let x=clamp(tx,23,w-23),y=clamp(ty-42,top,bottom);
    if(tx<16||tx>w-16)y=clamp(ty,top,bottom);
    if(ty<top+14)y=top;
    if(ty>bottom+14)y=bottom;
    for(let tries=0;tries<4&&placed.some(p=>Math.hypot(p.x-x,p.y-y)<35);tries++){
     if(x===23||x===w-23)y+=y>h/2?-36:36;
     else x+=x>w/2?-36:36;
    }
    placed.push({x,y});
    const node=guides[used++];
    node.style.display='block';
    node.style.transform='translate('+(x-16)+'px,'+(y-16)+'px) rotate('+Math.atan2(ty-y,tx-x)+'rad)';
   }
  }
  for(;used<3;used++)guides[used].style.display='none';
 }
 function updateCamera(dt){
  const isPortrait=window.innerHeight>window.innerWidth;
  let desiredPos,desiredTarget,desiredFov=44;

  if(mode==='intro'){
   // 开屏围绕雪夜小镇缓慢 3D 航拍环绕
   const a=elapsed*0.22;
   const dist=isPortrait?42:34;
   desiredPos=new T.Vector3(Math.sin(a)*dist,isPortrait?25:21,Math.cos(a)*dist+4);
   desiredTarget=new T.Vector3(0,3.2,-1.5);
   desiredFov=isPortrait?48:43;
  }else if(mode==='win'){
   // 胜利围绕全镇亮灯夜景庆祝环拍
   const a=elapsed*0.38;
   const dist=isPortrait?40:32;
   desiredPos=new T.Vector3(Math.sin(a)*dist,23,Math.cos(a)*dist);
   desiredTarget=new T.Vector3(0,3.5,0);
   desiredFov=46;
  }else if(camMode===0){
   // 模式 0：3D 立体跟拍（超强纵深感 + 前瞻视角 + 跃升/加速镜头拉伸！）
   const lead=4.6;
   const tx=clamp(santa.x+Math.sin(santa.dir)*lead,-HALF_W+5,HALF_W-5);
   const tz=clamp(santa.z+Math.cos(santa.dir)*lead,-HALF_D+5,HALF_D-5);
   const hopPull=clamp((santa.y-CRUISE_Y)/(HOP_Y-CRUISE_Y),0,1);
   const distY=(isPortrait?22.5:17.2)+hopPull*5.5;
   const distZ=(isPortrait?28.5:23.0)+hopPull*4.2;
   desiredPos=new T.Vector3(tx*0.74,distY,tz+distZ);
   desiredTarget=new T.Vector3(tx*0.86,2.8+hopPull*2.8,tz-2.6);
   desiredFov=(isPortrait?49:44)+(boostTimer>0?5.5:0)+hopPull*3.5;
  }else{
   // 模式 1：微缩立体全景俯瞰（方便长龙路线规划）
   const narrow=clamp((.84-camera.aspect)/.4,0,1);
   const follow=.25+.34*narrow;
   desiredPos=new T.Vector3(santa.x*(follow-.03),(isPortrait?46:38)+narrow*9,santa.z*.25+(isPortrait?28:22)+narrow*5);
   desiredTarget=new T.Vector3(santa.x*follow,1.5,santa.z*.25-1.5);
   desiredFov=isPortrait?50:44;
  }

  const smooth=clamp(dt*4.8,0,1);
  camPos.lerp(desiredPos,smooth);
  camTarget.lerp(desiredTarget,smooth);

  // 轻微镜头震动（跃升、穿环、撞尾反馈）
  if(camShake>0){
   camShake=Math.max(0,camShake-dt*1.8);
   camera.position.set(
    camPos.x+rand(-camShake,camShake),
    camPos.y+rand(-camShake,camShake)*0.6,
    camPos.z+rand(-camShake,camShake)
   );
  }else{
   camera.position.copy(camPos);
  }

  camera.fov=mix(camera.fov,desiredFov,clamp(dt*5,0,1));
  camera.updateProjectionMatrix();
  camera.lookAt(camTarget);
  if(mode==='fly')frameSleigh();
  guideHomes();
 }

 // ---------- 主循环 ----------
 let lastTs=performance.now();
 function loop(ts){
  requestAnimationFrame(loop);
  const rawDt=Math.min(0.05,(ts-lastTs)/1000);
  lastTs=ts;

  if(!paused){
   elapsed+=rawDt;
   updateEnvironment(rawDt);
   updateGameplay(rawDt);
   updateCamera(rawDt);
   if(mode!=='intro')updateHUDValues();
  }
  renderer.render(scene,camera);
 }

 initLevel(false);
 requestAnimationFrame(loop);
})();

// 驯鹿雪橇长龙 3D · 高定北欧圣诞微缩小镇 3D 资产库 (Three.js r128)
// 统一朝向约定：飞行角色（圣诞雪橇、驯鹿）头部均朝向局部 +Z，使用 rotation.y = Math.atan2(vx, vz)
(function(global){
 'use strict';
 const T=THREE,PI=Math.PI,TAU=PI*2;

 const BOX=new T.BoxGeometry(1,1,1);
 const BALL=new T.SphereGeometry(1,16,12);
 const CYL=new T.CylinderGeometry(1,1,1,14);
 const CONE=new T.ConeGeometry(1,1,14);
 const TORUS=new T.TorusGeometry(1,0.16,10,24);
 const OCT=new T.OctahedronGeometry(1,0);

 const matPool=new Map();
 function M(k,fn){if(!matPool.has(k))matPool.set(k,fn());return matPool.get(k);}
 const std=(hex,r=0.45,m=0.05,emi=0.14)=>M(`s_${hex}_${r}_${m}_${emi}`,()=>{
  const col=new T.Color(hex);
  return new T.MeshStandardMaterial({
   color:col,roughness:r,metalness:m,
   emissive:col.clone().multiplyScalar(emi)
  });
 });
 const goldM=()=>M('gold',()=>new T.MeshStandardMaterial({
  color:0xFFD54F,roughness:0.22,metalness:0.65,
  emissive:0x6B4400,emissiveIntensity:0.45
 }));
 const snowM=()=>M('snow',()=>new T.MeshStandardMaterial({
  color:0xF4FAFF,roughness:0.58,metalness:0.02,
  emissive:0x6A90C2,emissiveIntensity:0.2
 }));
 const basic=(hex,op=1)=>M(`b_${hex}_${op}`,()=>new T.MeshBasicMaterial({
  color:hex,transparent:op<1,opacity:op
 }));

 function add(p,geo,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0,cast=true){
  const o=new T.Mesh(geo,m);
  o.position.set(x,y,z);
  o.scale.set(sx,sy,sz);
  o.rotation.set(rx,ry,rz);
  o.castShadow=cast;
  o.receiveShadow=true;
  p.add(o);
  return o;
 }

 // 柔软径向光晕 / 投影贴图
 function radialTex(inner,mid,outer){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const a=c.getContext('2d'),g=a.createRadialGradient(64,64,4,64,64,62);
  g.addColorStop(0,inner);g.addColorStop(0.55,mid);g.addColorStop(1,outer);
  a.fillStyle=g;a.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
 }
 const shadowTex=radialTex('rgba(8,20,52,0.58)','rgba(8,20,52,0.24)','rgba(8,20,52,0)');
 const warmPoolTex=radialTex('rgba(255,196,64,0.88)','rgba(255,146,38,0.42)','rgba(255,120,20,0)');
 const emeraldPoolTex=radialTex('rgba(42,255,176,0.72)','rgba(24,210,148,0.28)','rgba(24,210,148,0)');
 const cyanPoolTex=radialTex('rgba(64,220,255,0.72)','rgba(42,175,245,0.26)','rgba(42,175,245,0)');
 const dangerPoolTex=radialTex('rgba(255,80,100,0.72)','rgba(255,60,80,0.25)','rgba(255,60,80,0)');

 const targetRingTex=(()=>{
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const a=c.getContext('2d');
  a.lineWidth=8;a.setLineDash([14,10]);
  a.strokeStyle='#FFE466';a.beginPath();a.arc(64,64,52,0,TAU);a.stroke();
  a.lineDashOffset=12;a.strokeStyle='#FF3E5C';a.beginPath();a.arc(64,64,52,0,TAU);a.stroke();
  return new T.CanvasTexture(c);
 })();

 const groundRingTex=(()=>{
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const a=c.getContext('2d');
  a.strokeStyle='rgba(255,246,214,0.95)';a.lineWidth=5;
  a.beginPath();a.arc(64,64,48,0,TAU);a.stroke();
  a.strokeStyle='rgba(255,232,120,0.85)';a.lineWidth=3;
  a.beginPath();a.arc(64,64,34,0,TAU);a.stroke();
  return new T.CanvasTexture(c);
 })();

 const snowPlaneGeo=new T.PlaneGeometry(1,1);
 snowPlaneGeo.rotateX(-PI/2);

 // ===== Claude 版质感工具：画布贴图 / 合并几何（省 draw call）/ 立体五角星 =====
 function canvasTex(w,h,draw,rx=1,ry=1){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;
  return t;
 }
 // 伪随机（同一栋房子每次长得一样）
 function prng(seed){let a=seed*9301+49297;return()=>((a=(a*233280+1)%2147483647)/2147483647);}
 const _m4=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(),_v1=new T.Vector3(),_v2=new T.Vector3(),_c=new T.Color();
 // parts: [geo,x,y,z,sx,sy,sz,rx,ry,rz,colorHex?]
 function mergeParts(parts,withColor=false){
  const P=[],N=[],C=[];
  for(const pt of parts){
   const [geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,col]=pt;
   const g=geo.index?geo.toNonIndexed():geo.clone();
   _m4.compose(_v1.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,rz)),_v2.set(sx,sy,sz));
   g.applyMatrix4(_m4);
   const pa=g.attributes.position.array,na=g.attributes.normal.array;
   for(let i=0;i<pa.length;i++){P.push(pa[i]);N.push(na[i]);}
   if(withColor){_c.set(col||'#ffffff');for(let i=0;i<pa.length/3;i++)C.push(_c.r,_c.g,_c.b);}
  }
  const out=new T.BufferGeometry();
  out.setAttribute('position',new T.Float32BufferAttribute(P,3));
  out.setAttribute('normal',new T.Float32BufferAttribute(N,3));
  if(withColor)out.setAttribute('color',new T.Float32BufferAttribute(C,3));
  out.computeBoundingSphere();
  return out;
 }
 function mergedMesh(parent,parts,mat,withColor=false,cast=false){
  const m=new T.Mesh(mergeParts(parts,withColor),mat);
  m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;
 }
 const vcStd=M('vcStd',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:0.55,metalness:0.08}));
 const vcGlow=M('vcGlow',()=>new T.MeshBasicMaterial({vertexColors:true}));
 const STAR_GEO=(()=>{
  const sh=new T.Shape();
  for(let i=0;i<10;i++){const r=i%2?0.42:1,a=i/10*TAU+PI/2;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?sh.lineTo(x,y):sh.moveTo(x,y);}
  const g=new T.ExtrudeGeometry(sh,{depth:0.28,bevelEnabled:true,bevelThickness:0.08,bevelSize:0.06,bevelSegments:1});
  g.center();return g;
 })();
 const BELL_GEO=new T.CylinderGeometry(0.45,1,1.1,14,1,true);
 // 木板墙（灰度，靠材质颜色上色）
 const plankTex=canvasTex(128,128,(a,w,h)=>{
  a.fillStyle='#ececec';a.fillRect(0,0,w,h);
  const r=prng(7);
  for(let y=0;y<h;y+=21){
   a.fillStyle=`rgba(0,0,0,${0.04+r()*0.06})`;a.fillRect(0,y,w,21);
   a.fillStyle='rgba(40,20,10,0.42)';a.fillRect(0,y+19,w,2);
   a.fillStyle='rgba(255,255,255,0.35)';a.fillRect(0,y,w,1);
   for(let k=0;k<5;k++){a.fillStyle='rgba(60,30,10,0.10)';a.fillRect(r()*w,y+3+r()*14,8+r()*24,1);}
  }
 },1.2,1);
 const brickTex=canvasTex(64,64,(a)=>{
  a.fillStyle='#B4473A';a.fillRect(0,0,64,64);a.strokeStyle='#EBD7C6';a.lineWidth=2;
  for(let y=0;y<64;y+=16){a.beginPath();a.moveTo(0,y);a.lineTo(64,y);a.stroke();
   for(let x=(y/16%2)*16;x<64;x+=32){a.beginPath();a.moveTo(x,y);a.lineTo(x,y+16);a.stroke();}}
 },1,1);
 // 月光雪地：大块柔和起伏 + 细碎颗粒
 const snowGroundTex=canvasTex(512,512,(a,w,h)=>{
  a.fillStyle='#F4F8FF';a.fillRect(0,0,w,h);
  const r=prng(3);
  for(let i=0;i<70;i++){
   const x=r()*w,y=r()*h,rad=30+r()*90;
   const g=a.createRadialGradient(x,y,0,x,y,rad);
   g.addColorStop(0,'rgba(170,192,230,0.32)');g.addColorStop(1,'rgba(170,192,230,0)');
   a.fillStyle=g;a.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  for(let i=0;i<50;i++){
   const x=r()*w,y=r()*h,rad=20+r()*60;
   const g=a.createRadialGradient(x,y,0,x,y,rad);
   g.addColorStop(0,'rgba(255,255,255,0.75)');g.addColorStop(1,'rgba(255,255,255,0)');
   a.fillStyle=g;a.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  for(let i=0;i<2600;i++){a.fillStyle=`rgba(150,175,215,${r()*0.25})`;a.fillRect(r()*w,r()*h,1.5,1.5);}
 },7,7);
 const sparkleTex=canvasTex(64,64,(a)=>{
  const g=a.createRadialGradient(32,32,0,32,32,30);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.18,'rgba(255,250,230,0.9)');g.addColorStop(1,'rgba(255,255,255,0)');
  a.fillStyle=g;a.fillRect(0,0,64,64);
  a.fillStyle='rgba(255,255,255,0.95)';a.fillRect(31,4,2,56);a.fillRect(4,31,56,2);
 });
 const iceM=()=>M('ice',()=>new T.MeshStandardMaterial({color:0xE2F6FF,roughness:0.12,metalness:0.1,emissive:0x5D9ED6,emissiveIntensity:0.45}));
 const creamM=()=>std('#F6EAD4',0.6,0.02,0.16);

 function makeGroundShadow(scale=2.4,tint='shadow'){
  const tex=tint==='warm'?warmPoolTex:tint==='emerald'?emeraldPoolTex:tint==='cyan'?cyanPoolTex:tint==='danger'?dangerPoolTex:shadowTex;
  const m=new T.Mesh(snowPlaneGeo,new T.MeshBasicMaterial({
   map:tex,transparent:true,depthWrite:false,
   blending:tint==='shadow'?T.NormalBlending:T.AdditiveBlending
  }));
  m.scale.set(scale,1,scale);
  m.position.y=0.05;
  return m;
 }

 // 3D 高度垂直标尺（飞行在空中时连接雪橇与地面光环，强化立体悬浮感）
 function makeAltitudeMarker(){
  const grp=new T.Group();
  const ring=new T.Mesh(snowPlaneGeo,new T.MeshBasicMaterial({
   map:groundRingTex,transparent:true,depthWrite:false,opacity:0.65,blending:T.AdditiveBlending
  }));
  ring.scale.set(3.2,1,3.2);ring.position.y=0.07;grp.add(ring);

  const shadow=makeGroundShadow(3.0,'shadow');
  shadow.position.y=0.04;grp.add(shadow);

  const beam=new T.Mesh(
   new T.CylinderGeometry(0.06,0.16,1,10,1,true),
   new T.MeshBasicMaterial({color:0xFFE6A8,transparent:true,opacity:0.18,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  );
  beam.position.y=0.5;grp.add(beam);

  grp.userData={ring,shadow,beam};
  return grp;
 }

 // ---------- 1. 3D 圣诞老人雪橇（朝向 +Z，带车载暖灯与细节） ----------
 function buildSantaSleigh(){
  const root=new T.Group();
  const body=new T.Group();root.add(body);

  // 底部双金滑撬（前端优雅卷翘 + 尾部魔力发光晶石）
  for(const s of [-1,1]){
   add(body,BOX,goldM(),s*0.66,0.08,0,0.11,0.11,2.65);
   add(body,TORUS,goldM(),s*0.66,0.36,1.32,0.28,0.28,0.28,0,PI/2,0);
   add(body,CYL,goldM(),s*0.66,0.32,-0.7,0.055,0.46,0.055);
   add(body,CYL,goldM(),s*0.66,0.32,0.68,0.055,0.46,0.055);
   // 滑撬尾部星尘微光灯
   add(body,BALL,basic(0xFFE988),s*0.66,0.1,-1.34,0.11,0.11,0.18,0,0,0,false);
  }
  // 华丽深红木纹雪橇车身 + 两侧雕花金边
  add(body,BOX,std('#D91C3E',0.28,0.1,0.2),0,0.62,-0.08,1.38,0.64,2.24);
  add(body,BOX,std('#AE1430',0.32,0.08,0.14),0,0.96,-1.04,1.44,0.58,0.36,-0.12,0,0); // 高靠背
  add(body,BOX,std('#F42B4F',0.26,0.1,0.2),0,0.8,0.96,1.32,0.58,0.34,-0.34,0,0); // 前挡板
  for(const s of [-1,1]){
   add(body,BOX,goldM(),s*0.72,0.96,-0.06,0.09,0.11,2.28);
   add(body,BOX,goldM(),s*0.71,0.52,-0.06,0.05,0.08,1.9);
  }
  add(body,BOX,goldM(),0,1.06,1.08,1.38,0.11,0.12);
  add(body,BOX,goldM(),0,1.25,-1.08,1.48,0.1,0.1);

  // 车头暖光防风灯 + 车前光晕
  add(body,BALL,basic(0xFFF3A8),0,0.98,1.24,0.2,0.2,0.2,0,0,0,false);
  const lanternLight=new T.PointLight(0xFFD980,1.8,24,1.6);
  lanternLight.position.set(0,1.4,1.6);
  body.add(lanternLight);

  // 跃升喷射极光尾焰环（平时隐藏，Sky-Hop / 加速时点亮！）
  const boostAura=new T.Mesh(
   new T.TorusGeometry(0.95,0.09,10,28),
   new T.MeshBasicMaterial({color:0x52FFE0,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false})
  );
  boostAura.position.set(0,0.75,-1.35);
  body.add(boostAura);

  // 后座塞得满满的红丝绒礼物袋：彩色礼盒 + 拐杖糖 + 小熊头探出来
  add(body,BALL,std('#9E2A2A',0.7,0.02,0.16),0,1.3,-0.66,0.66,0.62,0.6);
  add(body,CYL,std('#E8C66A',0.5,0.2,0.2),0,1.78,-0.7,0.18,0.12,0.18); // 袋口金绳
  const giftCols=['#1FD88A','#32B8FF','#FFBE30','#FF5FA2','#FFFFFF'];
  const gp=[[0.36,1.62,-0.5,0.36,0.2,0.4,0.15],[-0.34,1.6,-0.58,0.34,-0.15,-0.3,0.2],[0.06,1.92,-0.78,0.3,0.12,-0.25,0.25],[-0.12,1.74,-0.36,0.26,0.3,0.6,-0.2],[0.3,1.86,-0.86,0.24,-0.3,0.2,0.3]];
  gp.forEach(([x,y,z,sz,rx,ry,rz],i)=>{
   add(body,BOX,std(giftCols[i],0.32,0.06,0.2),x,y,z,sz,sz,sz,rx,ry,rz);
   add(body,BOX,goldM(),x,y,z,sz*1.04,sz*1.04,sz*0.24,rx,ry,rz,false);
  });
  for(let k=0;k<5;k++)add(body,CYL,k%2?snowM():std('#EE2846',0.35,0.05,0.22),-0.42,1.6+k*0.13,-0.86,0.05,0.13,0.05,0.25,0,0.2,false);
  add(body,TORUS,std('#EE2846',0.35,0.05,0.22),-0.37,2.28,-0.7,0.1,0.1,0.1,0,PI/2,0,false);
  const bear=std('#B9824F',0.75,0.02,0.14);
  add(body,BALL,bear,0.18,2.08,-0.6,0.17);
  for(const s of [-1,1])add(body,BALL,bear,0.18+s*0.13,2.22,-0.6,0.065);
  add(body,BALL,basic(0x2A1A14),0.18,2.06,-0.44,0.035,0.035,0.035,0,0,0,false);
  // 车身两侧金铃铛
  for(const s of [-1,1])for(const z of [0.55,-0.55]){
   add(body,BELL_GEO,goldM(),s*0.78,0.72,z,0.1,0.13,0.1,0,0,0,false);
  }

  // 可爱圆润 3D 圣诞老人
  const santa=new T.Group();santa.position.set(0,1.02,0.24);body.add(santa);
  add(santa,CYL,std('#EC203F',0.4),0,0.34,0,0.38,0.6,0.38);
  add(santa,CYL,snowM(),0,0.62,0,0.34,0.1,0.34); // 白毛绒领口
  add(santa,CYL,std('#1E263B',0.48),0,0.22,0,0.4,0.12,0.4); // 黑腰带
  add(santa,BOX,goldM(),0,0.22,0.38,0.17,0.14,0.06); // 金带扣
  add(santa,BALL,std('#FFCC9E',0.44),0,0.8,0.02,0.3); // 脸蛋
  add(santa,BALL,snowM(),0,0.62,0.2,0.28,0.25,0.2); // 蓬松大白胡子
  add(santa,BALL,snowM(),0,0.5,0.17,0.2,0.2,0.16);
  for(const s of [-1,1]){
   add(santa,BALL,snowM(),s*0.12,0.74,0.3,0.12,0.06,0.07,0,0,s*0.3); // 八字胡
   add(santa,BALL,std('#FF8F8F',0.6,0,0.25),s*0.17,0.79,0.24,0.07,0.05,0.04,0,0,0,false); // 红脸蛋
   add(santa,BALL,snowM(),s*0.26,0.86,0.08,0.09); // 鬓角白发
  }
  add(santa,BALL,std('#F25A4A',0.34),0,0.8,0.3,0.08); // 红圆鼻
  for(const s of [-1,1]){
   add(santa,BALL,basic(0x182038),s*0.1,0.87,0.27,0.044,0.044,0.044,0,0,0,false);
   if(s<0){
    // 左手握缰绳
    add(santa,CYL,std('#EC203F',0.4),s*0.42,0.44,0.14,0.1,0.36,0.1,0.55,0,-s*0.4);
    add(santa,BALL,std('#1E263B',0.5),s*0.48,0.38,0.28,0.1);
   }
  }
  // 右手挥手（动画）
  const armR=new T.Group();armR.position.set(0.36,0.58,0.05);santa.add(armR);
  add(armR,CYL,std('#EC203F',0.4),0,0.2,0,0.1,0.42,0.1);
  add(armR,TORUS,snowM(),0,0.42,0,0.1,0.1,0.1,PI/2,0,0,false);
  add(armR,BALL,std('#1E263B',0.5),0,0.52,0,0.11);
  // 歪戴红白圣诞帽
  const hat=new T.Group();hat.position.set(0,1.0,0);santa.add(hat);
  add(hat,TORUS,snowM(),0,0,0,0.28,0.28,0.28,PI/2,0,0);
  add(hat,CONE,std('#F22442',0.38),0,0.24,-0.08,0.27,0.54,0.27,-0.28,0,0);
  add(hat,BALL,snowM(),0,0.46,-0.24,0.16);

  root.userData={body,santa,hat,armR,boostAura,lanternLight};
  return root;
 }

 // ---------- 2. 3D 奔跑动画小驯鹿（朝向 +Z） ----------
 function buildReindeer(isLeader=false){
  // Claude 版：零件合并成 身体 / 头 / 四条腿 共 6~7 个网格（原来 30+ 个），长龙再长也不卡
  const root=new T.Group();
  const body=new T.Group();root.add(body);
  const fur=isLeader?'#C4733B':'#B66934',belly='#F8DCA8',hoof='#3A2228',antler='#633420',red='#DF2442',gold='#FFD54F',white='#F4FAFF';
  const B=[
   [BOX,0,0.78,0,0.56,0.54,1.18,0,0,0,fur],
   [BALL,0,0.78,0.48,0.31,0.3,0.33,0,0,0,fur],
   [BALL,0,0.78,-0.48,0.3,0.29,0.31,0,0,0,fur],
   [BOX,0,0.56,0,0.44,0.18,0.92,0,0,0,belly],
   [BOX,0,1.05,-0.04,0.58,0.1,0.56,0,0,0,red],
   [BOX,0,1.11,-0.04,0.6,0.04,0.14,0,0,0,gold],
   [BALL,0,0.98,-0.7,0.17,0.17,0.17,0,0,0,white],
   [TORUS,0,0.96,0.52,0.26,0.26,0.26,PI/2.4,0,0,'#EA2240'],
   [BOX,0,0.92,-0.04,0.6,0.08,0.1,0,0,0,'#EA2240'],
   [CYL,0,1.16,0.56,0.17,0.54,0.17,0.24,0,0,fur]
  ];
  for(const [bx,by,bz] of [[0,0.74,0.76],[-0.2,0.8,0.68],[0.2,0.8,0.68]])B.push([BELL_GEO,bx,by,bz,0.11,0.13,0.11,0,0,0,gold]);
  mergedMesh(body,B,vcStd,true,true);

  const head=new T.Group();head.position.set(0,1.44,0.74);body.add(head);
  const H=[
   [BALL,0,0,0,0.31,0.31,0.31,0,0,0,'#CE7E44'],
   [BALL,0,-0.06,0.24,0.19,0.15,0.18,0,0,0,belly]
  ];
  for(const s of [-1,1]){
   H.push([BALL,s*0.16,0.08,0.22,0.052,0.052,0.052,0,0,0,'#1A1828']);
   H.push([BALL,s*0.29,0.14,-0.04,0.12,0.07,0.07,0,0,s*0.4,'#E4A466']);
   H.push([CYL,s*0.16,0.43,-0.04,0.042,0.5,0.042,-0.15,0,-s*0.35,antler]);
   H.push([CYL,s*0.29,0.56,-0.02,0.034,0.28,0.034,0.1,0,-s*0.95,antler]);
   H.push([CYL,s*0.2,0.66,0.02,0.03,0.24,0.03,0.4,0,-s*0.15,antler]);
   H.push([CYL,s*0.36,0.74,-0.06,0.028,0.2,0.028,-0.2,0,-s*0.6,antler]);
  }
  mergedMesh(head,H,vcStd,true,true);
  const nose=add(head,BALL,basic(isLeader?0xFF2A4A:0xFF4C68),0,-0.02,0.41,0.12,0.12,0.12,0,0,0,false);
  if(isLeader){
   const glowSp=new T.Sprite(new T.SpriteMaterial({map:dangerPoolTex,color:0xFF6A7A,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
   glowSp.scale.set(0.95,0.95,0.95);glowSp.position.set(0,-0.02,0.46);head.add(glowSp);
  }

  const LEG=mergeParts([[CYL,0,-0.22,0,0.088,0.45,0.088,0,0,0,fur],[BOX,0,-0.46,0.03,0.12,0.1,0.16,0,0,0,hoof]],true);
  const legs=[];
  for(const [lx,ly,lz] of [[-0.2,0.52,0.38],[0.2,0.52,0.38],[-0.2,0.52,-0.38],[0.2,0.52,-0.38]]){
   const piv=new T.Group();piv.position.set(lx,ly,lz);body.add(piv);
   const lm=new T.Mesh(LEG,vcStd);lm.castShadow=true;piv.add(lm);
   legs.push(piv);
  }

  const warnRing=new T.Mesh(
   new T.TorusGeometry(1.18,0.07,8,20),
   new T.MeshBasicMaterial({color:0xFF5A6E,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false})
  );
  warnRing.rotation.x=PI/2;warnRing.position.y=0.6;
  root.add(warnRing);

  root.userData={body,head,nose,legs,warnRing,phase:Math.random()*TAU};
  return root;
 }

 // ---------- 3. 野生驯鹿（Claude 版：站在雪地上，旁边一盏提灯 + 一捆干草，头顶金铃铛） ----------
 function buildDeerPickup(){
  const g=new T.Group();
  const deer=buildReindeer(false);
  deer.scale.setScalar(1.05);
  g.add(deer);

  // 暖色光池
  const groundGlow=makeGroundShadow(5.2,'warm');
  groundGlow.material.opacity=0.75;groundGlow.position.y=0.06;g.add(groundGlow);
  // 干草捆
  const hay=std('#D8B04C',0.92,0.02,0.18);
  add(g,CYL,hay,1.25,0.42,-0.55,0.46,0.95,0.46,0,0.3,PI/2);
  add(g,CYL,std('#9A6A2C',0.8),1.25,0.42,-0.55,0.47,0.06,0.47,0,0.3,PI/2,false);
  add(g,BALL,snowM(),1.25,0.86,-0.55,0.4,0.1,0.32,0,0.3,0,false);
  // 提灯柱
  add(g,CYL,std('#2C2433',0.5,0.4),-1.2,0.85,0.35,0.06,1.7,0.06);
  add(g,BOX,std('#2C2433',0.5,0.4),-1.2,1.72,0.35,0.36,0.06,0.36,0,0,0,false);
  add(g,BOX,basic(0xFFD873),-1.2,1.5,0.35,0.26,0.34,0.26,0,0,0,false);
  add(g,CONE,std('#2C2433',0.5,0.4),-1.2,1.86,0.35,0.24,0.2,0.24,0,PI/4,0,false);
  const lamp=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0.9}));
  lamp.scale.set(1.6,1.6,1.6);lamp.position.set(-1.2,1.5,0.35);g.add(lamp);
  // 头顶金铃铛 + 光环（远处一眼能看到这里有驯鹿）
  const star=new T.Group();star.position.y=3.4;g.add(star);
  add(star,BELL_GEO,goldM(),0,0,0,0.42,0.5,0.42,0,0,0,false);
  add(star,BALL,goldM(),0,0.3,0,0.24,0.18,0.24,0,0,0,false);
  add(star,BALL,goldM(),0,-0.32,0,0.12,0.12,0.12,0,0,0,false);
  for(const s of [-1,1])add(star,CONE,std('#E8233F',0.4,0.05,0.25),s*0.26,0.5,0,0.14,0.3,0.08,0,0,s*1.25,false);
  add(star,BALL,std('#E8233F',0.4,0.05,0.25),0,0.5,0,0.08,0.08,0.08,0,0,0,false);
  const halo=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0.7}));
  halo.scale.set(2.4,2.4,2.4);star.add(halo);
  const ring=new T.Mesh(new T.TorusGeometry(0.85,0.04,6,32),basic(0xFFF2B0,0.85));
  ring.rotation.x=PI/2;ring.position.y=3.4;g.add(ring);
  const outerRing=new T.Mesh(new T.TorusGeometry(1.05,0.025,6,32),basic(0xFFFFFF,0.5));
  outerRing.rotation.x=PI/2;outerRing.position.y=3.4;g.add(outerRing);
  g.userData={deer,ring,outerRing,star,groundGlow,phase:Math.random()*TAU};
  return g;
 }

 // ---------- 4. 圣诞木屋（Claude 版：木板墙 + 人字屋顶厚积雪 + 冰柱 + 窗框花环；亮灯后窗里有小孩挥手和小圣诞树） ----------
 const ROOF_COLS=['#5C2A2A','#2E3B4E','#4E3526','#3E2E4A','#27443A'];
 const WALL_COLS=['#C2483C','#3F8A62','#D9A441','#4D78B8','#9A5DA8'];
 const BULB_COLS=[0xFF425C,0xFFE44D,0x38F2C0,0xFF9838,0xFF78C8];
 const BULB_HEX=['#FF425C','#FFE44D','#38F2C0','#FF9838','#FF78C8'];

 function buildCabin(colorIdx=0,tall=false){
  const g=new T.Group();
  const ci=colorIdx%5;
  const W=3.55,D=3.15,base=0.32,wallH=tall?3.7:2.55,wallTop=base+wallH;
  const ov=0.42,hd=D/2+ov,th=0.68,rise=hd*Math.tan(th),slabLen=hd/Math.cos(th);
  const rnd=prng(ci*13+(tall?7:1));

  // 暖光池 / 目标圈
  const warmPool=new T.Mesh(snowPlaneGeo,new T.MeshBasicMaterial({
   map:warmPoolTex,transparent:true,depthWrite:false,opacity:0,blending:T.AdditiveBlending
  }));
  warmPool.scale.set(11,1,11);warmPool.position.y=0.05;g.add(warmPool);
  const tgtRing=new T.Mesh(snowPlaneGeo,new T.MeshBasicMaterial({
   map:targetRingTex,transparent:true,depthWrite:false,opacity:0.9
  }));
  tgtRing.scale.set(6.8,1,6.8);tgtRing.position.y=0.06;g.add(tgtRing);

  // 石基
  add(g,BOX,std('#8E97B0',0.85,0.02,0.12),0,0.16,0,W+0.25,0.32,D+0.25);

  // 木板墙
  const wallCol=new T.Color(WALL_COLS[ci]);
  const wallMat=new T.MeshStandardMaterial({color:wallCol.clone(),map:plankTex,roughness:0.82,metalness:0.02,emissive:0x000000});
  add(g,BOX,wallMat,0,base+wallH/2,0,W,wallH,D);
  const gableMat=new T.MeshStandardMaterial({color:wallCol.clone(),roughness:0.82,metalness:0.02});
  {
   const sh=new T.Shape();const gh=rise*(D/2)/hd;
   sh.moveTo(-D/2,0);sh.lineTo(D/2,0);sh.lineTo(0,gh);sh.lineTo(-D/2,0);
   const geo=new T.ExtrudeGeometry(sh,{depth:W,bevelEnabled:false});
   geo.translate(0,0,-W/2);geo.rotateY(PI/2);
   const gm=new T.Mesh(geo,gableMat);gm.position.y=wallTop;gm.castShadow=true;gm.receiveShadow=true;g.add(gm);
  }

  // 奶油色木饰条：四角立柱、窗框、十字窗棂、窗台（合并成一个网格）
  const trim=[];
  for(const sx of [-1,1])for(const sz of [-1,1])trim.push([BOX,sx*W/2,base+wallH/2,sz*D/2,0.18,wallH,0.18]);
  if(tall)trim.push([BOX,0,base+wallH*0.47,0,W+0.08,0.14,D+0.08]);
  const winMat=new T.MeshStandardMaterial({color:0x2A2230,roughness:0.25,emissive:0x8A4A18,emissiveIntensity:0.32});
  const wins=[];
  const winRows=tall?[base+1.15,base+2.75]:[base+1.25];
  const addWin=(x,y,z,face)=>{
   const w=0.72,h=0.76;
   const sx=face==='z'?w:0.06,sz=face==='z'?0.06:w;
   wins.push([BOX,x,y,z,sx,h,sz]);
   const fx=face==='z',t=0.08;
   const out=fx?[0,0,0.05]:[Math.sign(x)*0.05,0,0];
   trim.push([BOX,x+out[0],y+h/2+t/2,z+out[2],fx?w+0.16:0.08,t,fx?0.08:w+0.16]);
   trim.push([BOX,x+out[0],y-h/2-t/2,z+out[2],fx?w+0.16:0.08,t,fx?0.08:w+0.16]);
   trim.push([BOX,x+out[0]+(fx?-(w/2+t/2):0),y,z+out[2]+(fx?0:-(w/2+t/2)),fx?t:0.08,h,fx?0.08:t]);
   trim.push([BOX,x+out[0]+(fx?(w/2+t/2):0),y,z+out[2]+(fx?0:(w/2+t/2)),fx?t:0.08,h,fx?0.08:t]);
   trim.push([BOX,x+out[0],y,z+out[2],fx?0.05:0.07,h,fx?0.07:0.05]);
   trim.push([BOX,x+out[0],y,z+out[2],fx?w:0.07,0.05,fx?0.07:w]);
   // 积雪窗台
   trim.push([BOX,x+out[0]*2.6,y-h/2-0.12,z+out[2]*2.6,fx?w+0.3:0.24,0.1,fx?0.24:w+0.3]);
  };
  for(const wy of winRows){
   for(const s of [-1,1]){
    addWin(s*1.08,wy,D/2+0.03,'z');
    addWin(s*1.08,wy,-D/2-0.03,'z');
    addWin(s*(W/2+0.03),wy,0,'x');
   }
  }
  mergedMesh(g,trim,creamM(),false,false);
  mergedMesh(g,wins,winMat,false,false);

  // 人字屋顶 + 厚积雪 + 屋檐雪边 + 屋脊雪
  const roofM=std(ROOF_COLS[ci],0.75,0.02,0.12);
  const roofY=wallTop+rise/2+0.06;
  const snowParts=[];
  for(const sg of [1,-1]){
   const zc=sg*hd/2;
   add(g,BOX,roofM,0,roofY,zc,W+0.7,0.16,slabLen,sg*th,0,0);
   const nY=Math.cos(th),nZ=sg*Math.sin(th);
   snowParts.push([BOX,0,roofY+nY*0.17,zc+nZ*0.17,W+0.78,0.22,slabLen+0.04,sg*th,0,0]);
   const ex=-Math.sin(th)*slabLen/2,ez=sg*Math.cos(th)*slabLen/2;
   snowParts.push([CYL,0,roofY+ex+nY*0.2,zc+ez+nZ*0.2,0.17,W+0.84,0.17,0,0,PI/2]);
  }
  snowParts.push([CYL,0,wallTop+rise+0.26,0,0.22,W+0.82,0.22,0,0,PI/2]);
  // 屋子脚下的雪堆
  for(const [x,z,sx,sz] of [[-1.85,1.55,0.95,0.7],[1.9,1.25,0.8,0.75],[-1.7,-1.6,0.9,0.7],[1.6,-1.75,1.0,0.6],[0.0,-1.95,1.2,0.5]])
   snowParts.push([BALL,x,0.2,z,sx,0.36,sz]);
  mergedMesh(g,snowParts,snowM(),false,true);

  // 冰柱
  const ice=[];
  for(const sg of [1,-1]){
   for(let x=-W/2-0.25;x<=W/2+0.25;x+=0.3){
    if(rnd()<0.22)continue;
    const L=0.22+rnd()*0.42;
    ice.push([CONE,x+(rnd()-0.5)*0.08,wallTop-0.02-L/2,sg*(hd-0.08),0.06,L,0.06,PI,0,0]);
   }
  }
  mergedMesh(g,ice,iceM(),false,false);

  // 木门 + 花环 + 门灯
  add(g,BOX,std('#6E2E22',0.75,0.02,0.12),0,base+0.76,D/2+0.04,0.84,1.52,0.1);
  add(g,BOX,creamM(),0,base+1.56,D/2+0.06,1.0,0.1,0.14,0,0,0,false);
  add(g,BALL,goldM(),0.27,base+0.74,D/2+0.12,0.07,0.07,0.07,0,0,0,false);
  const wreath=[];
  for(let i=0;i<12;i++){const a=i/12*TAU;wreath.push([OCT,Math.cos(a)*0.24,base+1.12+Math.sin(a)*0.24,D/2+0.13,0.11,0.11,0.05,0,0,a,i%2?'#1E7A44':'#2A9455']);}
  for(let i=0;i<5;i++){const a=i/5*TAU+0.3;wreath.push([BALL,Math.cos(a)*0.24,base+1.12+Math.sin(a)*0.24,D/2+0.17,0.045,0.045,0.045,0,0,0,'#E8233F']);}
  for(const s of [-1,1])wreath.push([CONE,s*0.1,base+0.9,D/2+0.17,0.07,0.16,0.04,0,0,s*1.3,'#E8233F']);
  mergedMesh(g,wreath,vcStd,true,false);

  // 砖砌烟囱 + 雪帽
  const chX=0.95,chZ=-0.72,chTop=wallTop+rise+0.78,chBot=wallTop+0.4;
  add(g,BOX,new T.MeshStandardMaterial({map:brickTex,roughness:0.85}),chX,(chTop+chBot)/2,chZ,0.82,chTop-chBot,0.82);
  add(g,BOX,std('#7E3A32',0.8),chX,chTop+0.04,chZ,1.0,0.2,1.0);
  add(g,TORUS,snowM(),chX,chTop+0.16,chZ,0.4,0.4,0.4,PI/2,0,0,false);
  add(g,BOX,basic(0x1C1218),chX,chTop+0.15,chZ,0.5,0.05,0.5,0,0,0,false);

  // 屋檐彩灯（两组交替闪，合并网格）
  const bA=[],bB=[];
  let bi=0;
  const pushBulb=(x,y,z)=>{(bi%2?bB:bA).push([BALL,x,y,z,0.12,0.12,0.12,0,0,0,BULB_HEX[bi%5]]);bi++;};
  for(const sg of [1,-1])for(let x=-W/2-0.2;x<=W/2+0.21;x+=0.42)pushBulb(x,wallTop-0.1,sg*(hd-0.02));
  for(const sx of [-1,1])for(const sg of [1,-1])for(let t=0.12;t<0.96;t+=0.17)pushBulb(sx*(W/2+0.4),wallTop+t*rise+0.12,sg*hd*(1-t));
  const bulbsGrp=new T.Group();bulbsGrp.visible=false;g.add(bulbsGrp);
  const bulbsA=mergedMesh(bulbsGrp,bA,vcGlow,true,false);
  const bulbsB=mergedMesh(bulbsGrp,bB,vcGlow,true,false);

  // 亮灯后：左窗小孩挥手、右窗小圣诞树
  const wy0=winRows[0];
  const kid=new T.Group();kid.position.set(-1.08,wy0-0.2,D/2+0.1);kid.visible=false;g.add(kid);
  add(kid,BALL,std('#FFD2A8',0.5,0,0.3),0,0.16,0,0.17,0.17,0.12,0,0,0,false);
  add(kid,CONE,std('#E8233F',0.4,0,0.3),0,0.38,0,0.15,0.24,0.12,0,0,-0.3,false);
  add(kid,BALL,snowM(),0.07,0.48,0,0.05,0.05,0.05,0,0,0,false);
  add(kid,BOX,std('#3F7FD8',0.5,0,0.3),0,-0.08,0,0.28,0.2,0.1,0,0,0,false);
  const kidArm=new T.Group();kidArm.position.set(0.15,0.0,0.02);kid.add(kidArm);
  add(kidArm,CYL,std('#3F7FD8',0.5,0,0.3),0,0.12,0,0.04,0.24,0.04,0,0,0,false);
  add(kidArm,BALL,std('#FFD2A8',0.5,0,0.3),0,0.26,0,0.05,0.05,0.05,0,0,0,false);
  const winTree=new T.Group();winTree.position.set(1.08,wy0-0.3,D/2+0.1);winTree.visible=false;g.add(winTree);
  add(winTree,CONE,std('#1E7A44',0.6,0,0.35),0,0.22,0,0.22,0.5,0.06,0,0,0,false);
  add(winTree,STAR_GEO,basic(0xFFE65C),0,0.52,0.02,0.07,0.07,0.07,0,0,0,false);
  for(let i=0;i<4;i++)add(winTree,BALL,basic(BULB_COLS[i]),(i%2?0.08:-0.07),0.1+i*0.08,0.04,0.035,0.035,0.035,0,0,0,false);

  // 亮灯后屋前的暖色光晕
  const houseHalo=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0.5}));
  houseHalo.scale.set(6.5,4.2,1);houseHalo.position.set(0,base+1.3,D/2+0.6);houseHalo.visible=false;g.add(houseHalo);

  // 送达后烟囱上的金星
  const litStar=add(g,STAR_GEO,goldM(),chX,chTop+1.0,chZ,0.42,0.42,0.42,0,0,0,false);
  litStar.visible=false;

  // 没送礼时：烟囱上方漂着一个小礼物气泡（取代原来的黄色箭头）
  const arrow=new T.Group();arrow.position.set(chX,chTop+1.9,chZ);g.add(arrow);
  mergedMesh(arrow,[[BOX,0,0,0,0.62,0.56,0.62,0,0,0,'#FF2E52'],[BOX,0,0,0,0.66,0.6,0.16,0,0,0,'#FFD54F'],[BOX,0,0,0,0.16,0.6,0.66,0,0,0,'#FFD54F'],
   [CONE,0.14,0.38,0,0.1,0.22,0.06,0,0,1.2,'#FFD54F'],[CONE,-0.14,0.38,0,0.1,0.22,0.06,0,0,-1.2,'#FFD54F']],vcStd,true,false);
  const bubble=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0.55}));
  bubble.scale.set(2.2,2.2,2.2);arrow.add(bubble);

  // 烟囱烟：没送礼是金色闪烟（在等礼物），送到后变成白烟
  const smokes=[];
  for(let k=0;k<5;k++){
   const sm=new T.Mesh(BALL,new T.MeshBasicMaterial({color:0xFFD27A,transparent:true,opacity:0,depthWrite:false}));
   sm.position.set(chX,chTop+0.3,chZ);g.add(sm);
   smokes.push({m:sm,u:k/5});
  }

  g.userData={
   houseHalo,wallMat,gableMat,wallCol,winMat,warmPool,tgtRing,bulbsGrp,bulbsA,bulbsB,litStar,arrow,smokes,kid,kidArm,winTree,
   lit:false,tall,
   chimneyOffset:new T.Vector3(chX,chTop+0.25,chZ),
   baseArrowY:chTop+1.9
  };
  setCabinLit(g,false);
  return g;
 }

 function setCabinLit(cabin,lit){
  const u=cabin.userData;
  u.lit=lit;
  if(lit){
   u.wallMat.color.copy(u.wallCol);
   u.gableMat.color.copy(u.wallCol);
   u.wallMat.emissive.copy(u.wallCol).multiplyScalar(0.12);
   u.gableMat.emissive.copy(u.wallCol).multiplyScalar(0.12);
   u.winMat.color.setHex(0xFFF4A0);
   u.winMat.emissive.setHex(0xFFC23E);
   u.winMat.emissiveIntensity=1.35;
   u.warmPool.material.opacity=0.95;
  }else{
   u.wallMat.color.copy(u.wallCol).multiplyScalar(0.8);
   u.gableMat.color.copy(u.wallCol).multiplyScalar(0.8);
   u.wallMat.emissive.setHex(0x000000);
   u.gableMat.emissive.setHex(0x000000);
   u.winMat.color.setHex(0x2A2230);
   u.winMat.emissive.setHex(0x8A4A18);
   u.winMat.emissiveIntensity=0.32;
   u.warmPool.material.opacity=0;
  }
  u.tgtRing.visible=!lit;
  u.arrow.visible=!lit;
  u.bulbsGrp.visible=lit;
  u.litStar.visible=lit;
  u.kid.visible=lit;
  u.winTree.visible=lit;
  u.houseHalo.visible=lit;
  for(const sm of u.smokes)sm.m.material.color.setHex(lit?0xFFFFFF:0xFFD27A);
 }

 // ---------- 5. 冬青花环加速环（Claude 版：取代科幻光环；高空环是霜雪金花环） ----------
 function buildAuroraRing(highAlt=false){
  const g=new T.Group();
  const ringPivot=new T.Group();g.add(ringPivot);
  const R=2.2;
  const outer=new T.Group();ringPivot.add(outer);
  const leafA=highAlt?'#7FC9A8':'#1E7A44',leafB=highAlt?'#E8FFF6':'#2E9C58',leafC=highAlt?'#A9E3C8':'#165E35';
  const parts=[];
  const r=prng(highAlt?5:11);
  parts.push([new T.TorusGeometry(R,0.3,8,40),0,0,0,1,1,1,0,0,0,highAlt?'#5FAE8C':'#175E34']);
  for(let i=0;i<54;i++){
   const a=i/54*TAU,rr=R+(r()-0.5)*0.42,dz=(r()-0.5)*0.4;
   parts.push([OCT,Math.cos(a)*rr,Math.sin(a)*rr,dz,0.26,0.13,0.09,r()*3,r()*3,a+r(),[leafA,leafB,leafC][i%3]]);
  }
  for(let i=0;i<10;i++){
   const a=i/10*TAU+0.2;
   for(let k=0;k<3;k++)parts.push([BALL,Math.cos(a)*(R+0.12)+(k-1)*0.1,Math.sin(a)*(R+0.12)+(k%2)*0.09,0.3,0.075,0.075,0.075,0,0,0,highAlt?'#FFD54F':'#E8233F']);
  }
  // 顶部大蝴蝶结
  const bowC=highAlt?'#FFD54F':'#E8233F';
  for(const s of [-1,1]){
   parts.push([CONE,s*0.42,R+0.12,0.35,0.3,0.6,0.14,0,0,s*1.35,bowC]);
   parts.push([BOX,s*0.24,R-0.55,0.35,0.14,0.75,0.05,0,0,-s*0.25,bowC]);
  }
  parts.push([BALL,0,R+0.1,0.38,0.17,0.15,0.12,0,0,0,bowC]);
  mergedMesh(outer,parts,vcStd,true,false);
  // 一圈会转的彩灯
  const inner=new T.Group();ringPivot.add(inner);
  const bl=[];
  for(let i=0;i<18;i++){const a=i/18*TAU;bl.push([BALL,Math.cos(a)*(R-0.32),Math.sin(a)*(R-0.32),0.22,0.11,0.11,0.11,0,0,0,highAlt?(i%2?'#FFFFFF':'#FFE44D'):BULB_HEX[i%5]]);}
  mergedMesh(inner,bl,vcGlow,true,false);
  const glowPane=new T.Mesh(
   new T.CircleGeometry(R-0.25,32),
   new T.MeshBasicMaterial({color:highAlt?0xFFF0B0:0xFFD27A,transparent:true,opacity:0.12,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  );
  ringPivot.add(glowPane);
  const gems=[];
  const shadow=makeGroundShadow(5.2,'warm');
  shadow.material.opacity=0.6;
  g.add(shadow);
  g.userData={ringPivot,outer,inner,glowPane,gems,shadow,highAlt};
  return g;
 }

 // ---------- 6. 3D 空中飞行的圣诞礼盒 ----------
 function buildGiftBox(colorHex='#FF2E52'){
  const g=new T.Group();
  add(g,BOX,std(colorHex,0.26,0.08,0.26),0,0,0,0.92,0.88,0.92);
  add(g,BOX,goldM(),0,0,0,0.98,0.92,0.22);
  add(g,BOX,goldM(),0,0,0,0.22,0.92,0.98);
  add(g,BALL,goldM(),0,0.52,0,0.2);
  return g;
 }

 // ---------- 7. 积雪北欧圣诞松树 + 发光路灯 + 拐杖糖边界柱 ----------
 function buildSnowPine(withLights=false,giant=false){
  const t=new T.Group();
  const s=giant?1.55:1;
  add(t,CYL,std('#6B3D26',0.75),0,0.6*s,0,0.34*s,1.2*s,0.34*s);
  const cols=['#125E56','#19786C','#219280'];
  const layers=giant?4:3;
  for(let k=0;k<layers;k++){
   const r=(1.6-k*0.32)*s,y=(1.65+k*0.95)*s;
   add(t,CONE,std(cols[k%3],0.58,0.03,0.14),0,y,0,r,2.05*s,r);
  }
  add(t,CONE,snowM(),0,(1.65+(layers-1)*0.95+0.55)*s,0,0.68*s,1.15*s,0.68*s);
  if(withLights||giant){
   const cnt=giant?12:6;
   for(let i=0;i<cnt;i++){
    const a=i*TAU/cnt,tier=i%3,rr=(1.42-tier*0.26)*s,yy=(1.45+tier*0.92)*s;
    add(t,BALL,basic(BULB_COLS[i%5]),Math.cos(a)*rr,yy,Math.sin(a)*rr,0.14*s,0.14*s,0.14*s,0,0,0,false);
   }
   add(t,OCT,basic(0xFFE668),0,(1.65+(layers-1)*0.95+1.3)*s,0,0.34*s,0.44*s,0.34*s,0,0,0,false);
  }
  return t;
 }

 // 广场大圣诞树：随送礼进度一层层挂上彩球和灯，全部送完树顶星亮起
 function buildHeroTree(){
  const t=new T.Group();
  const s=2.1;
  add(t,CYL,std('#5E3522',0.8),0,0.7*s,0,0.36*s,1.4*s,0.36*s);
  add(t,CYL,std('#C8283C',0.5,0.1,0.2),0,0.35*s,0,0.9*s,0.7*s,0.9*s); // 红色树裙
  const cols=['#0F5A3E','#14704B','#1A8656','#127050','#0F5A3E'];
  const L=5;
  const tiers=[];
  for(let k=0;k<L;k++){
   const r=(1.8-k*0.3)*s,y=(1.75+k*0.85)*s;
   add(t,CONE,std(cols[k],0.65,0.02,0.16),0,y,0,r,1.9*s,r);
   // 枝头积雪
   add(t,CONE,snowM(),0,y+0.62*s,0,r*0.42,0.7*s,r*0.42,0,0,0,false);
  }
  // 4 层装饰（彩球 + 灯），每层一个合并网格
  const orn=['#E8233F','#FFD54F','#E8F0FF','#3F7FD8','#FF78C8'];
  for(let k=0;k<4;k++){
   const grp=new T.Group();grp.visible=false;t.add(grp);
   const balls=[],lights=[];
   const rr=(1.62-k*0.3)*s,yy=(1.3+k*0.85)*s;
   const n=10-k;
   for(let i=0;i<n;i++){
    const a=i/n*TAU+k*0.6;
    balls.push([BALL,Math.cos(a)*rr*0.96,yy+(i%2)*0.25,Math.sin(a)*rr*0.96,0.2,0.2,0.2,0,0,0,orn[(i+k)%5]]);
   }
   for(let i=0;i<n*2;i++){
    const a=i/(n*2)*TAU+k;
    lights.push([BALL,Math.cos(a)*rr*0.86,yy+0.55+Math.sin(a*3)*0.12,Math.sin(a)*rr*0.86,0.1,0.1,0.1,0,0,0,BULB_HEX[i%5]]);
   }
   mergedMesh(grp,balls,vcStd,true,false);
   mergedMesh(grp,lights,vcGlow,true,false);
   tiers.push(grp);
  }
  const starM=new T.MeshStandardMaterial({color:0x8A7A50,roughness:0.3,metalness:0.6,emissive:0x000000});
  const star=add(t,STAR_GEO,starM,0,(1.75+L*0.85+0.35)*s,0,0.75,0.75,0.75,0,0,0,false);
  const starGlow=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));
  starGlow.scale.set(7,7,7);starGlow.position.copy(star.position);t.add(starGlow);
  const treeHalo=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));
  treeHalo.scale.set(16,16,1);treeHalo.position.set(0,5.5*s,0);t.add(treeHalo);
  let shown=-1;
  t.userData={tiers,star,starM,starGlow,treeHalo,
   setProgress(u){
    const n=Math.min(4,Math.floor(u*5+1e-6));
    tiers.forEach((g,i)=>g.visible=i<n);
    const full=u>=0.999;
    starM.color.setHex(full?0xFFD54F:0x8A7A50);
    starM.emissive.setHex(full?0x8A5A00:0x000000);
    starGlow.material.opacity=full?0.9:0;
    treeHalo.material.opacity=0.12*n+(full?0.2:0);
    const grew=n>shown&&shown>=0;shown=n;
    return grew||full;
   },
   worldTop:new T.Vector3(0,(1.75+L*0.85+0.35)*s,0)};
  return t;
 }

 function buildLampPost(){
  const g=new T.Group();
  add(g,CYL,std('#23324D',0.38,0.5),0,1.5,0,0.09,3.0,0.09);
  add(g,BOX,std('#23324D',0.38,0.5),0,2.95,0,0.46,0.12,0.46);
  add(g,BALL,basic(0xFFEC92),0,2.7,0,0.26,0.3,0.26,0,0,0,false);
  const pool=new T.Mesh(snowPlaneGeo,new T.MeshBasicMaterial({
   map:warmPoolTex,transparent:true,depthWrite:false,opacity:0.48,blending:T.AdditiveBlending
  }));
  pool.scale.set(4.8,1,4.8);pool.position.y=0.04;g.add(pool);
  const halo=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0.75}));
  halo.scale.set(2.6,2.6,2.6);halo.position.y=2.7;g.add(halo);
  return g;
 }

 // ===== 第二批：街景小物 =====
 function buildSnowman(scarf='#E8233F'){
  const g=new T.Group();
  const P=[
   [BALL,0,0.62,0,0.66,0.6,0.66,0,0,0,'#F4F8FF'],
   [BALL,0,1.42,0,0.48,0.46,0.48,0,0,0,'#F4F8FF'],
   [BALL,0,2.08,0,0.34,0.34,0.34,0,0,0,'#F4F8FF'],
   [CONE,0,2.08,0.42,0.07,0.32,0.07,PI/2,0,0,'#FF8A2A'],
   [TORUS,0,1.8,0,0.3,0.3,0.3,PI/2,0,0,scarf],
   [BOX,0.2,1.55,0.3,0.1,0.42,0.06,0.2,0,0.15,scarf],
   [CYL,0,2.42,0,0.3,0.06,0.3,0,0,0,'#1E2233'],
   [CYL,0,2.62,0,0.2,0.38,0.2,0,0,0,'#1E2233'],
   [CYL,0,2.5,0,0.21,0.07,0.21,0,0,0,'#E8233F']
  ];
  for(const sx of [-1,1]){
   P.push([BALL,sx*0.12,2.18,0.29,0.045,0.045,0.045,0,0,0,'#1A1828']);
   P.push([CYL,sx*0.62,1.55,0,0.035,0.75,0.035,0,0,sx*1.0,'#6B3D26']);
  }
  for(let i=0;i<3;i++)P.push([BALL,0,1.25+i*0.18,0.46,0.05,0.05,0.05,0,0,0,'#1A1828']);
  mergedMesh(g,P,vcStd,true,true);
  return g;
 }
 function caroler(coat,hat){
  return [
   [CYL,0,0.42,0,0.26,0.84,0.26,0,0,0,coat],
   [CONE,0,0.72,0,0.3,0.5,0.3,0,0,0,coat],
   [BALL,0,1.12,0,0.2,0.2,0.2,0,0,0,'#FFD2A8'],
   [CONE,0,1.38,0,0.19,0.36,0.19,-0.25,0,0,hat],
   [BALL,0,1.56,-0.08,0.07,0.07,0.07,0,0,0,'#F4F8FF'],
   [TORUS,0,0.96,0,0.17,0.17,0.17,PI/2,0,0,'#F4F8FF'],
   [BOX,0,0.62,0.24,0.26,0.32,0.05,-0.3,0,0,'#7A2430'],
   [BALL,0,1.06,0.18,0.05,0.04,0.03,0,0,0,'#7A2430']
  ];
 }
 function buildCarolers(){
  const g=new T.Group();
  const people=[];
  const cfg=[['#2E6B4A','#E8233F',-0.75],['#B8323A','#2E6B4A',0],['#3A5FA8','#E8233F',0.75]];
  for(const [coat,hat,x] of cfg){
   const pg=new T.Group();pg.position.set(x,0,0);g.add(pg);
   mergedMesh(pg,caroler(coat,hat),vcStd,true,true);
   people.push(pg);
  }
  // 提灯
  add(g,CYL,std('#2C2433',0.5,0.4),1.35,0.75,0.2,0.05,1.5,0.05);
  add(g,BOX,basic(0xFFD873),1.35,1.4,0.2,0.24,0.3,0.24,0,0,0,false);
  const lamp=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0.85}));
  lamp.scale.set(2.2,2.2,2.2);lamp.position.set(1.35,1.4,0.2);g.add(lamp);
  const pool=makeGroundShadow(4.5,'warm');pool.material.opacity=0.6;g.add(pool);
  g.userData={people};
  return g;
 }
 function buildSkatePond(){
  const g=new T.Group();
  const ice=new T.Mesh(new T.CircleGeometry(1,40).rotateX(-PI/2),new T.MeshStandardMaterial({color:0x8FD2FF,roughness:0.05,metalness:0.35,emissive:0x3A8AD0,emissiveIntensity:0.55}));
  ice.scale.set(2.8,1,1.9);ice.position.y=0.05;ice.receiveShadow=true;g.add(ice);
  const rim=[];
  for(let i=0;i<22;i++){const a=i/22*TAU;rim.push([BALL,Math.cos(a)*2.95,0.12,Math.sin(a)*2.05,0.55,0.22,0.45,0,a,0]);}
  mergedMesh(g,rim,snowM(),false,false);
  const skaters=new T.Group();g.add(skaters);
  const sk=[];
  for(const [coat,hat,ph] of [['#E8233F','#F4F8FF',0],['#3F7FD8','#E8233F',PI]]){
   const pg=new T.Group();skaters.add(pg);
   const parts=caroler(coat,hat).slice(0,6);
   mergedMesh(pg,parts,vcStd,true,true);
   pg.scale.setScalar(0.8);
   sk.push({g:pg,ph});
  }
  // 冰面上一个小圣诞树
  const tree=new T.Group();tree.position.set(0,0.05,0);g.add(tree);
  mergedMesh(tree,[[CONE,0,0.75,0,0.55,1.2,0.55,0,0,0,'#1E7A44'],[CONE,0,1.35,0,0.38,0.9,0.38,0,0,0,'#2A9455'],[CYL,0,0.15,0,0.12,0.3,0.12,0,0,0,'#6B3D26']],vcStd,true,true);
  mergedMesh(tree,[0,1,2,3,4,5].map(i=>[BALL,Math.cos(i)*0.42,0.6+(i%3)*0.35,Math.sin(i)*0.42,0.08,0.08,0.08,0,0,0,BULB_HEX[i%5]]).concat([[OCT,0,1.9,0,0.14,0.18,0.14,0,0,0,'#FFE668']]),vcGlow,true,false);
  g.userData={skaters:sk};
  return g;
 }
 function buildGingerStall(){
  const g=new T.Group();
  const P=[
   [BOX,0,0.55,0,2.4,1.1,1.2,0,0,0,'#8A5A34'],
   [BOX,0,1.12,0.05,2.5,0.08,1.35,0,0,0,'#F6EAD4'],
   [CYL,-1.15,1.6,0.55,0.06,1.9,0.06,0,0,0,'#6B3D26'],[CYL,1.15,1.6,0.55,0.06,1.9,0.06,0,0,0,'#6B3D26'],
   [CYL,-1.15,1.6,-0.55,0.06,1.9,0.06,0,0,0,'#6B3D26'],[CYL,1.15,1.6,-0.55,0.06,1.9,0.06,0,0,0,'#6B3D26']
  ];
  // 红白条纹雨棚
  for(let i=0;i<6;i++)P.push([BOX,-1.25+0.25+i*0.42,2.62,0.1,0.42,0.1,1.75,-0.35,0,0,i%2?'#F4F8FF':'#E8233F']);
  for(let i=0;i<6;i++)P.push([CONE,-1.04+i*0.42,2.32,0.95,0.21,0.28,0.06,PI,0,0,i%2?'#F4F8FF':'#E8233F']);
  // 柜台上的姜饼人 + 糖果罐
  for(let i=0;i<4;i++){
   const x=-0.8+i*0.52;
   P.push([BALL,x,1.32,0.35,0.11,0.11,0.06,0,0,0,'#B8743C']);
   P.push([BOX,x,1.2,0.35,0.16,0.18,0.05,0,0,0,'#B8743C']);
   P.push([BALL,x,1.34,0.4,0.02,0.02,0.02,0,0,0,'#F4F8FF']);
  }
  P.push([CYL,0.95,1.3,-0.2,0.16,0.32,0.16,0,0,0,'#E8F0FF']);
  // 招牌：大姜饼人
  P.push([BALL,0,3.25,0.75,0.26,0.26,0.08,0,0,0,'#B8743C']);
  P.push([BOX,0,2.95,0.75,0.36,0.4,0.08,0,0,0,'#B8743C']);
  for(const sx of [-1,1]){P.push([CYL,sx*0.26,3.02,0.75,0.07,0.32,0.07,0,0,sx*1.2,'#B8743C']);P.push([CYL,sx*0.12,2.7,0.75,0.07,0.3,0.07,0,0,sx*0.3,'#B8743C']);}
  P.push([BOX,0,3.0,0.8,0.3,0.03,0.02,0,0,0,'#F4F8FF']);
  P.push([BALL,0,2.45,-0.1,1.35,0.12,0.95,0,0,0,'#F4F8FF']);
  mergedMesh(g,P,vcStd,true,true);
  const bl=[];for(let i=0;i<9;i++)bl.push([BALL,-1.2+i*0.3,2.2,0.98,0.07,0.07,0.07,0,0,0,BULB_HEX[i%5]]);
  mergedMesh(g,bl,vcGlow,true,false);
  const glow=makeGroundShadow(5,'warm');glow.material.opacity=0.65;glow.position.z=0.8;g.add(glow);
  const sp=new T.Sprite(new T.SpriteMaterial({map:warmPoolTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0.55}));
  sp.scale.set(3.6,2.4,1);sp.position.set(0,1.6,0.8);g.add(sp);
  return g;
 }
 // 礼物堆小树（填空地）
 function buildGiftPile(){
  const g=new T.Group();
  const P=[];const cols=['#E8233F','#2E9C58','#3F7FD8','#FFBE30','#B26BFF'];
  const r=prng(9);
  for(let i=0;i<7;i++){const a=r()*TAU,d=0.3+r()*0.9,sz=0.35+r()*0.35;
   P.push([BOX,Math.cos(a)*d,sz/2,Math.sin(a)*d,sz,sz,sz,0,r()*2,0,cols[i%5]]);
   P.push([BOX,Math.cos(a)*d,sz/2,Math.sin(a)*d,sz*1.04,sz*1.04,sz*0.22,0,0,0,'#FFD54F']);}
  mergedMesh(g,P,vcStd,true,true);
  return g;
 }

 function buildCandyPost(){
  const g=new T.Group();
  for(let i=0;i<5;i++){
   add(g,CYL,i%2?snowM():std('#EE2846',0.35,0.05,0.22),0,0.3+i*0.52,0,0.18,0.52,0.18);
  }
  add(g,BALL,goldM(),0,2.95,0,0.24);
  return g;
 }

 // ---------- 8. 整个 3D 圣诞微缩雪夜小镇底座 + 极光星空 ----------
 function buildTownWorld(scene,halfW,halfD){
  const grp=new T.Group();scene.add(grp);

  // 宽阔柔亮月光雪地（深邃北欧圣诞夜雪色，衬托暖黄灯火与极光！）
  const groundMat=new T.MeshStandardMaterial({
   color:0x8299C8,map:snowGroundTex,roughness:0.9,metalness:0.0,
   emissive:0x1E3462,emissiveIntensity:0.3
  });
  const ground=new T.Mesh(new T.PlaneGeometry(220,220),groundMat);
  ground.rotation.x=-PI/2;ground.receiveShadow=true;grp.add(ground);

  // 镇内柔和积雪十字大道 + 中心星环雪径
  const pathM=new T.MeshBasicMaterial({color:0x8FA6CF,transparent:true,opacity:0.32});
  const p1=new T.Mesh(new T.PlaneGeometry(halfW*2-2,2.2),pathM);p1.rotation.x=-PI/2;p1.position.y=0.02;grp.add(p1);
  const p2=new T.Mesh(new T.PlaneGeometry(2.2,halfD*2-2),pathM);p2.rotation.x=-PI/2;p2.position.y=0.02;grp.add(p2);
  const plaza=new T.Mesh(new T.RingGeometry(3.4,4.2,32),new T.MeshBasicMaterial({
   color:0xFFE6A8,transparent:true,opacity:0.3,side:T.DoubleSide
  }));
  plaza.rotation.x=-PI/2;plaza.position.y=0.03;grp.add(plaza);

  // 飞行边界微光雪环 + 四角拐杖糖红白灯柱
  const borderM=new T.MeshBasicMaterial({color:0xCFE6FF,transparent:true,opacity:0.3,blending:T.AdditiveBlending,depthWrite:false});
  const bw=halfW*2+2.6,bd=halfD*2+2.6;
  for(const s of [-1,1]){
   const bH=new T.Mesh(new T.PlaneGeometry(bw,0.34),borderM);bH.rotation.x=-PI/2;bH.position.set(0,0.04,s*(halfD+1.3));grp.add(bH);
   const bV=new T.Mesh(new T.PlaneGeometry(0.34,bd),borderM);bV.rotation.x=-PI/2;bV.position.set(s*(halfW+1.3),0.04,0);grp.add(bV);
  }

  // 四角拐杖糖边界柱 + 周边温暖路灯
  const corners=[
   [-halfW-1.3,-halfD-1.3],[halfW+1.3,-halfD-1.3],[-halfW-1.3,halfD+1.3],[halfW+1.3,halfD+1.3]
  ];
  for(const [cx,cz] of corners){
   const cp=buildCandyPost();cp.position.set(cx,0,cz);grp.add(cp);
  }
  const lampPts=[
   [0,-halfD-1.6],[0,halfD+1.6],[-halfW-1.6,0],[halfW+1.6,0],
   [-halfW*0.5,-halfD-1.6],[halfW*0.5,-halfD-1.6],[-halfW*0.5,halfD+1.6],[halfW*0.5,halfD+1.6]
  ];
  for(const [lx,lz] of lampPts){
   const lp=buildLampPost();lp.position.set(lx,0,lz);grp.add(lp);
  }

  // 路灯之间挂彩灯串（两组交替闪）
  const W1=halfW+1.3,D1=halfD+1.3,W2=halfW+1.6,D2=halfD+1.6;
  const loop=[[-W1,-D1],[-halfW*0.5,-D2],[0,-D2],[halfW*0.5,-D2],[W1,-D1],[W2,0],[W1,D1],[halfW*0.5,D2],[0,D2],[-halfW*0.5,D2],[-W1,D1],[-W2,0],[-W1,-D1]];
  const sA=[],sB=[],wire=[];let sbi=0;
  for(let k=0;k<loop.length-1;k++){
   const [x0,z0]=loop[k],[x1,z1]=loop[k+1];
   const L=Math.hypot(x1-x0,z1-z0),n=Math.max(4,Math.round(L/0.75));
   let px=x0,py=2.85,pz=z0;
   for(let i=1;i<=n;i++){
    const t=i/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t,y=2.85-1.0*4*t*(1-t);
    wire.push(px,py,pz,x,y,z);px=x;py=y;pz=z;
    if(i<n)(sbi%2?sB:sA).push([BALL,x,y-0.12,z,0.13,0.15,0.13,0,0,0,BULB_HEX[sbi%5]]);
    sbi++;
   }
  }
  const wireGeo=new T.BufferGeometry();wireGeo.setAttribute('position',new T.Float32BufferAttribute(wire,3));
  grp.add(new T.LineSegments(wireGeo,new T.LineBasicMaterial({color:0x1E2A2A})));
  const strA=mergedMesh(grp,sA,vcGlow,true,false),strB=mergedMesh(grp,sB,vcGlow,true,false);

  // 拐杖糖小栅栏（在灯柱外圈）
  {
   const F=[],W3=halfW+2.5,D3=halfD+2.5;
   const edge=(x0,z0,x1,z1)=>{
    const L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/1.1),ang=Math.atan2(x1-x0,z1-z0);
    for(let i=0;i<=n;i++){const t=i/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;
     F.push([CYL,x,0.3,z,0.08,0.6,0.08,0,0,0,'#E8233F']);
     F.push([CYL,x,0.75,z,0.08,0.3,0.08,0,0,0,'#F4F8FF']);
     F.push([BALL,x,0.92,z,0.1,0.1,0.1,0,0,0,'#E8233F']);}
    for(const yy of [0.35,0.7])F.push([BOX,(x0+x1)/2,yy,(z0+z1)/2,0.06,0.07,L,0,ang,0,yy<0.5?'#F4F8FF':'#E8233F']);
   };
   edge(-W3,-D3,W3,-D3);edge(W3,-D3,W3,D3);edge(W3,D3,-W3,D3);edge(-W3,D3,-W3,-D3);
   mergedMesh(grp,F,vcStd,true,false);
  }

  // 街景：两条房列之间的空地（x≈±7.5）
  const snowmen=[];
  const sm1=buildSnowman('#E8233F');sm1.position.set(-7.4,0,-1.2);sm1.rotation.y=0.5;grp.add(sm1);snowmen.push(sm1);
  const sm2=buildSnowman('#2E9C58');sm2.position.set(7.6,0,3.2);sm2.rotation.y=-0.4;sm2.scale.setScalar(0.85);grp.add(sm2);snowmen.push(sm2);
  const carolers=buildCarolers();carolers.position.set(-7.4,0,-10.5);carolers.rotation.y=0.25;grp.add(carolers);
  const pond=buildSkatePond();pond.position.set(7.5,0,-10);grp.add(pond);
  const stall=buildGingerStall();stall.position.set(-7.4,0,10.2);stall.rotation.y=0.15;grp.add(stall);
  const pile=buildGiftPile();pile.position.set(7.5,0,12.4);grp.add(pile);
  const sm3=buildSnowman('#3F7FD8');sm3.position.set(9.2,0,12.8);sm3.scale.setScalar(0.6);sm3.rotation.y=-0.6;grp.add(sm3);

  // 北端节日巨型圣诞树地标（增加地平线纵深地标感！）
  const heroTree=buildHeroTree();
  heroTree.position.set(0,0,-halfD-6.2);
  grp.add(heroTree);
  heroTree.userData.worldTop.add(heroTree.position);

  // 雪堆：场地四周 + 场内零星（合并成一个网格）
  {
   const r=prng(21),dr=[];
   for(let i=0;i<46;i++){
    const ang=r()*TAU;
    const ex=halfW+2.4+r()*7,ez=halfD+2.4+r()*7;
    dr.push([BALL,Math.cos(ang)*ex,0.1,Math.sin(ang)*ez,1.2+r()*2.2,0.35+r()*0.45,1+r()*1.8,0,r()*3,0]);
   }
   for(let i=0;i<14;i++){
    dr.push([BALL,(r()-0.5)*halfW*1.8,0.05,(r()-0.5)*halfD*1.8,0.8+r()*1.2,0.18+r()*0.16,0.6+r()*1.0,0,r()*3,0]);
   }
   mergedMesh(grp,dr,snowM(),false,false);
  }

  // 雪地细碎闪光（3 组交替闪）
  const sparkles=[];
  for(let k=0;k<3;k++){
   const n=150,pos=new Float32Array(n*3),r=prng(40+k);
   for(let i=0;i<n;i++){pos[i*3]=(r()-0.5)*(halfW*2+16);pos[i*3+1]=0.12+r()*0.1;pos[i*3+2]=(r()-0.5)*(halfD*2+16);}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   const pts=new T.Points(geo,new T.PointsMaterial({map:sparkleTex,size:0.55,transparent:true,opacity:0.6,depthWrite:false,blending:T.AdditiveBlending,color:k===1?0xFFF2C8:0xE8F4FF}));
   grp.add(pts);sparkles.push(pts);
  }
  const heroTreeGlow=new T.Mesh(snowPlaneGeo,new T.MeshBasicMaterial({
   map:warmPoolTex,transparent:true,depthWrite:false,opacity:0.55,blending:T.AdditiveBlending
  }));
  heroTreeGlow.scale.set(11,1,11);heroTreeGlow.position.set(0,0.05,-halfD-6.2);grp.add(heroTreeGlow);

  // 环绕小镇的立体雪松森林 + 柔和雪山群峰
  const hillM=std('#3E6299',0.85,0.02,0.16);
  const peakM=snowM();
  // 远山与四周松林都合并成少量网格（省 draw call，手机更流畅）
  const CONE7=new T.ConeGeometry(1,1,7);
  const hillP=[],capP=[];
  for(let i=0;i<16;i++){
   const ang=i*TAU/16;
   const dist=Math.max(halfW,halfD)+20+(i%3)*7;
   const h=14+(i%4)*5;
   const r=13+(i%3)*4;
   const mx=Math.cos(ang)*dist,mz=Math.sin(ang)*dist-6;
   hillP.push([CONE7,mx,h*0.44,mz,r,h,r]);
   capP.push([CONE7,mx,h*0.76,mz,r*0.46,h*0.42,r*0.46]);
  }
  mergedMesh(grp,hillP,hillM,false,false);
  mergedMesh(grp,capP,peakM,false,false);
  const pineC=[],pineS=[],pineG=[];
  const pcols=['#125E56','#19786C','#219280'];
  for(let i=0;i<44;i++){
   const ang=i*TAU/44+0.1;
   const rx=halfW+5.2+(i%3)*3.6,rz=halfD+5.2+((i+1)%3)*3.6;
   const px=Math.cos(ang)*rx,pz=Math.sin(ang)*rz;
   if(Math.hypot(px,pz+halfD+6.2)<5.5)continue;
   const sc=0.82+(i%4)*0.19;
   pineC.push([CYL,px,0.6*sc,pz,0.34*sc,1.2*sc,0.34*sc,0,0,0,'#6B3D26']);
   for(let k=0;k<3;k++){
    const r=(1.6-k*0.32)*sc,y=(1.65+k*0.95)*sc;
    pineC.push([CONE,px,y,pz,r,2.05*sc,r,0,0,0,pcols[k]]);
    pineS.push([CONE,px,y+0.7*sc,pz,r*0.45,0.75*sc,r*0.45]);
   }
   pineS.push([CONE,px,(1.65+2*0.95+0.55)*sc,pz,0.68*sc,1.15*sc,0.68*sc]);
   if(i%5===0){
    for(let j=0;j<6;j++){
     const a=j*TAU/6,tier=j%3,rr=(1.42-tier*0.26)*sc,yy=(1.45+tier*0.92)*sc;
     pineG.push([BALL,px+Math.cos(a)*rr,yy,pz+Math.sin(a)*rr,0.14*sc,0.14*sc,0.14*sc,0,0,0,BULB_HEX[j%5]]);
    }
    pineG.push([OCT,px,(1.65+2*0.95+1.3)*sc,pz,0.34*sc,0.44*sc,0.34*sc,0,0,0,'#FFE668']);
   }
  }
  mergedMesh(grp,pineC,vcStd,true,true);
  mergedMesh(grp,pineS,snowM(),false,false);
  mergedMesh(grp,pineG,vcGlow,true,false);

  // 3D 繁星苍穹
  const starCount=220;
  const starPos=new Float32Array(starCount*3);
  for(let i=0;i<starCount;i++){
   const th=Math.random()*TAU,ph=Math.random()*PI*0.42;
   const rad=82+Math.random()*28;
   starPos[i*3]=Math.cos(th)*Math.cos(ph)*rad;
   starPos[i*3+1]=18+Math.sin(ph)*rad*0.7;
   starPos[i*3+2]=Math.sin(th)*Math.cos(ph)*rad-8;
  }
  const starGeo=new T.BufferGeometry();
  starGeo.setAttribute('position',new T.Float32BufferAttribute(starPos,3));
  const starPts=new T.Points(starGeo,new T.PointsMaterial({
   color:0xFFF8D6,size:1.15,transparent:true,opacity:0.88,depthWrite:false
  }));
  grp.add(starPts);

  // 北方夜空巨型明月 + 光晕
  add(grp,BALL,basic(0xFFF6CC),22,30,-56,4.8,4.8,4.8,0,0,0,false);
  const moonHalo=new T.Mesh(
   new T.PlaneGeometry(28,28),
   new T.MeshBasicMaterial({map:warmPoolTex,transparent:true,opacity:0.35,depthWrite:false,blending:T.AdditiveBlending})
  );
  moonHalo.position.set(22,30,-58);grp.add(moonHalo);

  // 双层 3D 流动极光带（翡翠绿 + 梦幻紫）
  function makeAuroraBand(c1,c2,y,z,rotY,w){
   const aurGeo=new T.PlaneGeometry(w,14,32,2);
   const aurCv=document.createElement('canvas');aurCv.width=256;aurCv.height=64;
   const ac=aurCv.getContext('2d'),ag=ac.createLinearGradient(0,0,0,64);
   ag.addColorStop(0,'rgba(72,255,212,0)');
   ag.addColorStop(0.42,c1);
   ag.addColorStop(0.76,c2);
   ag.addColorStop(1,'rgba(120,120,255,0)');
   ac.fillStyle=ag;ac.fillRect(0,0,256,64);
   const mesh=new T.Mesh(aurGeo,new T.MeshBasicMaterial({
    map:new T.CanvasTexture(aurCv),transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
   }));
   mesh.position.set(0,y,z);mesh.rotation.y=rotY;
   grp.add(mesh);
   return mesh;
  }
  const aurora=makeAuroraBand('rgba(64,255,204,0.58)','rgba(116,158,255,0.34)',24,-50,0.12,92);
  const aurora2=makeAuroraBand('rgba(162,110,255,0.44)','rgba(64,255,220,0.28)',29,-62,-0.16,104);

  // 空中金色立体航向箭头（贴在雪橇正前方）
  const navArrow=new T.Group();
  const arrowCone=new T.Mesh(new T.ConeGeometry(0.38,1.0,4),basic(0xFFE86E));
  arrowCone.rotation.x=PI/2;
  navArrow.add(arrowCone);

  return {grp,aurora,aurora2,navArrow,starPts,heroTree,sparkles,strA,strB,carolers,pond,snowmen};
 }

 // ---------- 9. 3D 立体飘雪粒子系统 ----------
 function buildSnowfall(scene,count=360,area=76,maxY=32){
  const pos=new Float32Array(count*3);
  const vel=new Float32Array(count);
  for(let i=0;i<count;i++){
   pos[i*3]=(Math.random()-0.5)*area;
   pos[i*3+1]=Math.random()*maxY;
   pos[i*3+2]=(Math.random()-0.5)*area;
   vel[i]=2.4+Math.random()*2.8;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const tex=radialTex('rgba(255,255,255,0.95)','rgba(235,248,255,0.55)','rgba(255,255,255,0)');
  const mat=new T.PointsMaterial({
   size:0.62,map:tex,transparent:true,opacity:0.86,depthWrite:false,blending:T.AdditiveBlending
  });
  const pts=new T.Points(geo,mat);
  scene.add(pts);
  return {pts,pos,vel,count,area,maxY};
 }

 global.YS_ART={
  buildHeroTree,STAR_GEO,sparkleTex,warmPoolTex,
  buildSantaSleigh,buildReindeer,buildDeerPickup,buildCabin,setCabinLit,
  buildAuroraRing,buildGiftBox,buildSnowPine,buildTownWorld,
  makeGroundShadow,makeAltitudeMarker,buildSnowfall,
  BOX,BALL,OCT,CYL
 };
})(window);

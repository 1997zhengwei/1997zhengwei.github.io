// 圣诞一巴掌抢豪车 · 高画质菲涅尔车漆着色器 + 10类圣诞豪车/雪橇3D建模 + 可爱圣诞角色与巨型巴掌手套
(function(global){
 const T=THREE,PI=Math.PI,D=window.SC_DATA;

 // ---------- 卡通菲涅尔金属车漆（高饱和 + 冬夜暖高光） ----------
 const CAR_UNI={
  sunDir:{value:new T.Vector3(-0.42,0.82,0.32).normalize()},
  sunCol:{value:new T.Color(0xfff4de)},
  skyCol:{value:new T.Color(0x8eb3ff)},
  gndCol:{value:new T.Color(0x70799b)},
  fogColor:{value:new T.Color(0x9eb5ed)},
  fogNear:{value:42},fogFar:{value:156},
  time:{value:0}
 };

 function makePaintMat(hexColor,fx=0){
  const col=new T.Color(hexColor);
  return new T.ShaderMaterial({
   uniforms:{
    sunDir:CAR_UNI.sunDir,sunCol:CAR_UNI.sunCol,skyCol:CAR_UNI.skyCol,gndCol:CAR_UNI.gndCol,
    fogColor:CAR_UNI.fogColor,fogNear:CAR_UNI.fogNear,fogFar:CAR_UNI.fogFar,time:CAR_UNI.time,
    uCol:{value:col},uFx:{value:new T.Vector2(fx===1?1:0,fx===2?1:0)}
   },
   vertexShader:`
    varying vec3 vN;varying vec3 vW;varying float vD;
    void main(){
     vec4 wp=modelMatrix*vec4(position,1.0);
     vW=wp.xyz;
     vN=normalize(mat3(modelMatrix)*normal);
     vec4 mv=viewMatrix*wp;
     vD=-mv.z;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform vec3 sunDir,sunCol,skyCol,gndCol,fogColor,uCol;
    uniform float fogNear,fogFar,time;
    uniform vec2 uFx;
    varying vec3 vN,vW;varying float vD;
    vec3 hue(float h){return clamp(abs(mod(h*6.0+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
    void main(){
     vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
     vec3 V=normalize(cameraPosition-vW);
     vec3 base=uCol;
     if(uFx.y>0.5)base=hue(fract(time*0.18+(vW.x+vW.z)*0.055))*0.86+0.12;
     float metal=uFx.x;
     vec3 hemi=mix(gndCol,skyCol,N.y*0.5+0.5);
     float dif=max(dot(N,sunDir),0.0);
     vec3 lit=base*(hemi*0.62+sunCol*dif*0.88);
     vec3 R=reflect(-V,N);
     float hz=R.y;
     vec3 env=hz>0.0?mix(vec3(0.95,0.98,1.0),skyCol*1.08,smoothstep(0.0,0.5,hz)):mix(vec3(0.32,0.38,0.36),gndCol*0.5,(1.-smoothstep(-.4,0.,hz)));
     float fres=pow(1.0-max(dot(N,V),0.0),3.0);
     float spec=pow(max(dot(R,sunDir),0.0),mix(48.0,84.0,metal));
     vec3 c=mix(lit,env*mix(vec3(1.0),base,0.55),mix(0.14,0.54,metal)+fres*mix(0.28,0.38,metal));
     c+=vec3(.56,.74,.96)*(.18+.34*metal)*smoothstep(.89,.995,cos(11.*hz+R.x*1.5))*(.32+fres);
     c+=vec3(1.,.82,.56)*exp(-abs(hz-.13)*35.)*.38;
     c+=sunCol*spec*mix(0.55,1.15,metal);
     float fogF=smoothstep(fogNear,fogFar,vD);
     gl_FragColor=vec4(mix(c,fogColor,fogF),1.0);
    }`
  });
 }

 const matCache=new Map();
 const CM=(k,fn)=>{if(!matCache.has(k))matCache.set(k,fn());return matCache.get(k)};
 const std=(c,r=.5,m=.08)=>CM('s'+c+r+m,()=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m}));
 const gloss=(c)=>CM('g'+c,()=>makePaintMat(c,0));
 const glassMat=()=>CM('glass',()=>new T.MeshStandardMaterial({color:0x245185,roughness:.22,metalness:.32}));
 const wheelMat=()=>CM('tire',()=>new T.MeshStandardMaterial({color:0x1a1d24,roughness:.85,metalness:.05}));
 const rimMat=()=>CM('rim',()=>new T.MeshStandardMaterial({color:0xe4ecf8,roughness:.2,metalness:.85}));
 const goldMat=()=>CM('gold',()=>makePaintMat(0xffcc38,1));
 const glowMat=(c)=>CM('em'+c,()=>new T.MeshBasicMaterial({color:c}));

 const GEO={
  box:new T.BoxGeometry(1,1,1),
  cyl:new T.CylinderGeometry(1,1,1,18),
  ball:new T.SphereGeometry(1,10,7),
  cone:new T.ConeGeometry(1,1,12),
  torus:new T.TorusGeometry(1,.24,8,20)
 };
 function part(p,geo,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const rounded=p.userData.round&&geo==='box';
  const o=new T.Mesh(rounded?Winter.bevel(sx,sy,sz,p.userData.round):typeof geo==='string'?GEO[geo]:geo,m);
  o.position.set(x,y,z);if(!rounded)o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);
  p.add(o);return o;
 }

 // ---------- 精致 3D 圣诞豪车 / 魔法雪橇建造器 ----------
 function buildCarMesh(def,paintId){
  const root=new T.Group();
  root.userData.round=.098;
  const pObj=paintId&&D.PAINT_BY[paintId]?D.PAINT_BY[paintId]:null;
  const bodyM=pObj?makePaintMat(pObj.col,pObj.fx):gloss(def.paint);
  const accM=gloss(def.accent);
  const glM=glassMat();
  const body=def.body;

  // 车身尺寸模板（长度沿 +Z 朝前）
  const wheels=[];
  const addWheel=(x,y,z,r=.48,w=.34)=>{
   const wg=new T.Group();wg.position.set(x,y,z);
   part(wg,'cyl',wheelMat(),0,0,0,r,w,r,0,0,PI/2);
   part(wg,'cyl',rimMat(),x>0?.04:-.04,0,0,r*.56,w+.03,r*.56,0,0,PI/2);
   const side=Math.sign(x),face=side*(w*.5+.065);
   part(wg,'cyl',std(0x26344a),face,0,0,r*.53,.04,r*.53,0,0,PI/2);
   for(let i=0;i<3;i++)part(wg,'box',glowMat(0xb5c9de),side*(w*.5+.094),0,0,.035,r*1.05,.069,i*PI/3);
   part(wg,'cyl',goldMat(),side*(w*.5+.115),0,0,r*.17,.055,r*.17,0,0,PI/2);
   root.add(wg);wheels.push(wg);
  };

  if(body==='sleigh'){
   // 圣诞魔法雪橇（双金色弧形滑轨 + 豪华红金橇舱 + 发光推进灯）
   for(const s of [-1,1]){
    part(root,'box',goldMat(),s*1.05,.24,0,.16,.16,4.8);
    part(root,'torus',goldMat(),s*1.05,.52,2.3,.32,.32,.32,0,PI/2,0);
    part(root,'box',goldMat(),s*.95,.55,-1.2,.12,.55,.14);
    part(root,'box',goldMat(),s*.95,.55,1.2,.12,.55,.14);
   }
   part(root,'box',bodyM,0,.95,-.1,2.2,.95,3.8);
   part(root,'box',goldMat(),0,1.44,-.1,2.3,.14,3.92);
   part(root,'box',bodyM,0,1.65,-1.65,2.2,1.1,.55,.2,0,0);
   part(root,'box',accM,0,1.25,.85,1.9,.45,1.5);
   part(root,'box',glM,0,1.72,1.35,1.9,.55,.12,-.35,0,0);
   // 车头发光暖灯
   for(const s of [-1,1])part(root,'ball',glowMat(0xfff090),s*.75,1.05,1.82,.2,.2,.14);
  }else if(body==='hover'){
   // 极光悬浮星际超跑（无轮悬浮环 + 发光尾翼 + 流线座舱）
   part(root,'box',bodyM,0,.85,0,2.5,.62,5.0);
   part(root,'box',accM,0,1.02,1.2,2.1,.42,2.1,.15,0,0);
   part(root,'box',glM,0,1.42,-.1,1.75,.58,2.3);
   part(root,'box',accM,0,1.38,-2.15,2.6,.14,.55);
   for(const s of [-1,1]){
    part(root,'box',bodyM,s*1.15,1.05,-2.1,.18,.6,.5);
    part(root,'torus',glowMat(def.accent),s*.98,.32,1.45,.46,.46,.46,PI/2,0,0);
    part(root,'torus',glowMat(def.accent),s*.98,.32,-1.45,.46,.46,.46,PI/2,0,0);
    part(root,'box',glowMat(0xfff6b0),s*.85,.88,2.52,.45,.16,.08);
    part(root,'box',glowMat(0xff3050),s*.85,.92,-2.52,.52,.18,.08);
   }
  }else if(body==='f1'){
   // 极速铃铛 F1 赛车
   part(root,'box',bodyM,0,.62,.2,1.2,.48,4.9);
   part(root,'box',accM,0,.44,2.45,2.45,.14,.62);
   part(root,'box',bodyM,0,.68,-.2,2.1,.45,2.2);
   part(root,'box',glM,0,1.05,-.3,0.9,.42,1.2);
   part(root,'box',accM,0,1.32,-2.15,2.2,.14,.6);
   for(const s of [-1,1])part(root,'box',bodyM,s*.95,.95,-2.15,.12,.68,.5);
   addWheel(-1.22,.5,1.6,.52,.42);addWheel(1.22,.5,1.6,.52,.42);
   addWheel(-1.28,.56,-1.55,.58,.48);addWheel(1.28,.56,-1.55,.58,.48);
  }else{
   // 经典轿车/超跑/警车/皮卡/面包车/巴士系列
   const isTall=body==='van'||body==='bus';
   const isSport=body==='super'||body==='hyper'||body==='coupe'||body==='muscle';
   const L=body==='bus'?5.4:body==='mini'?3.4:isSport?4.8:4.4;
   const W=isTall?2.25:isSport?2.36:2.12;
   const H=isTall?1.5:isSport?.66:.84;
   // 下底盘车身
   part(root,'box',bodyM,0,.48+H/2,0,W,H,L);
   // 侧腰饰条
   part(root,'box',accM,0,.5+H*.32,0,W+.05,.18,L+.04);
   // 座舱与玻璃
   const cabL=isTall?L*.82:body==='pickup'?1.7:isSport?2.05:2.25;
   const cabZ=body==='pickup'?.2:isSport?-.28:-.18;
   const cabH=isTall?1.05:isSport?.56:.74;
   const windowH=cabH*.91;
   const cabin=part(root,'box',glM,0,.48+H+windowH*.47,cabZ,W*.89,windowH,cabL);
   const shapeKey='cab'+body;
   cabin.geometry=CM(shapeKey,()=>{
    const g=cabin.geometry.clone(),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
     const t=Math.max(0,p.getY(i)/windowH+.5);
     p.setX(i,p.getX(i)*(1-.14*t));
     p.setZ(i,p.getZ(i)*(1-(isTall?.09:isSport?.42:.27)*t)-.08*t)
    }
    g.computeVertexNormals();return g
   });
   part(root,'box',bodyM,0,.48+H+windowH-.01,cabZ-.08,W*.79,.115,cabL*(isTall?.93:isSport?.62:.77));
   for(const side of [-1,1]){
    part(root,'box',bodyM,side*W*.417,.48+H+.45*windowH,cabZ-.24,.07,windowH,.09,0,0,side*.17);
    part(root,'box',accM,side*W*.494,.5+H,cabZ+cabL*.34,.32,.155,.23);
    part(root,'box',std(0x1c233a),side*.65,.51,-L*.5,.37,.13,.15);
    part(root,'box',glowMat(0xfffaf0),side*W*.34,.54+H*.46,L*.5+.08,.38,.08,.032);
    Winter.halo(root,side*W*.34,.54+H*.46,L*.5+.11,0xffde88,.94,.5)
   }
   part(root,'box',std(0x182237),0,.71,L/2+.02,W*.39,.3,.085);
   for(let i=-1;i<=1;i++)part(root,'box',glowMat(0x95a5bb),0,.71+i*.074,L/2+.071,W*.34,.022,.024);
   part(root,'box',glowMat(0xffedc3),0,.78,-L*.5-.04,.56,.19,.04);
   // 超跑尾翼
   if(isSport){
    part(root,'box',accM,0,.48+H+.46,-L/2+.3,W*.96,.1,.42);
    for(const s of [-1,1])part(root,'box',std(0x202430),s*.7,.48+H+.22,-L/2+.3,.1,.42,.26);
   }
   // 警车警灯 / 出租车顶灯
   if(body==='police'){
    part(root,'box',glowMat(0xff2840),-.35,.48+H+cabH+.14,cabZ,.5,.2,.26);
    part(root,'box',glowMat(0x2898ff),.35,.48+H+cabH+.14,cabZ,.5,.2,.26);
   }else if(body==='taxi'){
    part(root,'box',glowMat(0xffe668),0,.48+H+cabH+.14,cabZ,.65,.22,.26);
   }
   // 前后车灯
   for(const s of [-1,1]){
    part(root,'box',glowMat(0xfff4b0),s*(W*.34),.52+H*.45,L/2+.03,.42,.2,.08);
    part(root,'box',glowMat(0xff2a3c),s*(W*.34),.52+H*.48,-L/2-.03,.46,.2,.08);
   }
   const wz=L*.31,wr=isTall?.52:.48;
   addWheel(-W/2-.06,wr,wz,wr,.34);addWheel(W/2+.06,wr,wz,wr,.34);
   addWheel(-W/2-.06,wr,-wz,wr,.34);addWheel(W/2+.06,wr,-wz,wr,.34);
  }

  // 专属圣诞车顶装饰（花环 / 发光鹿角 / 大蝴蝶结 / 迷你圣诞树 / 礼盒 / 皇冠）
  const topY=body==='van'||body==='bus'?3.05:body==='sleigh'?1.55:body==='hover'?1.78:body==='f1'?1.35:body==='super'||body==='hyper'?1.72:2.05;
  if(def.prop==='wreath'){
   part(root,'torus',std(0x149852,.45,.08),0,.95,2.26,.28,.28,.28,0,0,0);
   part(root,'ball',gloss(0xe82034),0,1.2,2.3,.11,.11,.11);
  }else if(def.prop==='antler'){
   for(const s of [-1,1]){
    part(root,'cyl',std(0x7c441c,.6,.05),s*.58,topY+.34,0,.06,.68,.06,0,0,-s*.35);
    part(root,'ball',goldMat(),s*.75,topY+.62,0,.1,.1,.1);
   }
   part(root,'ball',glowMat(0xff243a),0,.95,2.32,.18,.18,.18);
  }else if(def.prop==='bow'){
   for(const s of [-1,1])part(root,'torus',gloss(0xe81c30),s*.32,topY+.22,0,.28,.28,.28,.3,0,s*.4);
   part(root,'ball',goldMat(),0,topY+.18,0,.16,.16,.16);
  }else if(def.prop==='tree'){
   const tz=body==='pickup'?-1.25:-.2,ty=body==='pickup'?1.35:topY;
   part(root,'cone',std(0x129a56,.5,.05),0,ty+.45,tz,.58,.9,.58);
   part(root,'cone',std(0x1cc06c,.5,.05),0,ty+.92,tz,.42,.7,.42);
   part(root,'ball',glowMat(0xffe048),0,ty+1.34,tz,.14,.14,.14);
  }else if(def.prop==='gift'){
   const gz=body==='sleigh'?-.75:-.2,gy=body==='sleigh'?1.5:topY;
   part(root,'box',gloss(0xe62038),-.35,gy+.3,gz,.58,.58,.58);
   part(root,'box',goldMat(),-.35,gy+.3,gz,.62,.14,.62);
   part(root,'box',gloss(0x28b8ff),.35,gy+.28,gz,.52,.52,.52);
  }else if(def.prop==='crown'){
   part(root,'torus',goldMat(),0,topY+.14,0,.38,.38,.38,PI/2,0,0);
   for(let k=0;k<5;k++){const a=k*PI*2/5;part(root,'cone',goldMat(),Math.sin(a)*.34,topY+.34,Math.cos(a)*.34,.1,.26,.1)}
  }

  root.traverse(o=>{if(o.isMesh&&o.position.y>.25)o.castShadow=true});
  for(const w of wheels)Winter.join(w,w.children,'wheel'+def.id+Math.sign(w.position.x)+Math.sign(w.position.z));
  Winter.join(root,root.children,'car'+def.id+String(paintId));
  const close=new T.Group(),far=new T.Group();
  for(const partMesh of [...root.children])close.add(partMesh);
  root.add(close,far);
  const tall=body==='bus'||body==='van';
  part(far,'box',bodyM,0,.92,0,2.18,tall?1.55:.94,body==='mini'?3.45:4.54);
  part(far,'box',glM,0,tall?2:1.55,-.1,1.85,tall?1.28:.55,tall?3.88:2.2);
  for(let sign of [-1,1])part(far,'cyl',wheelMat(),0,.46,sign*1.24,.47,2.42,.47,0,0,PI/2);
  Winter.join(far,far.children,'far'+def.id);
  far.visible=false;
  Winter.shade(root,0,.13,0,4.3,7.6,.84);
  root.userData={close,far,wheels,bodyM,def,paintId};
  return root;
 }

 // ---------- 精致圣诞方块人角色 + 可切换巨型 3D 巴掌手套 ----------
 function buildActorMesh(styleIdx=0,gloveId='slap'){
  const palettes=[
   {coat:0x1ea866,hat:0xdc1c30,trim:0xfff8ee,pants:0x1c2b48}, // 玩家：经典圣诞绿精灵
   {coat:0xd82034,hat:0xd82034,trim:0xfff8ee,pants:0x1a2236}, // 圣诞Benny
   {coat:0x2b82e8,hat:0x1e5cb8,trim:0xeef6ff,pants:0x1d2b44}, // 麋鹿王
   {coat:0x9842e8,hat:0x7624c8,trim:0xffe49c,pants:0x241a3e}, // 雪球Luna
   {coat:0xc67234,hat:0xd8283c,trim:0xfff2d6,pants:0x3a241c}, // 姜饼Kevin
   {coat:0xff5898,hat:0xe83276,trim:0xfff8f0,pants:0x2b1e38}  // 糖霜Paula
  ];
  const pal=palettes[styleIdx%palettes.length];
  const root=new T.Group(),body=new T.Group();root.add(body);
  body.userData.round=.065;const coatM=std(pal.coat,.48,.06),hatM=std(pal.hat,.42,.08),trimM=std(pal.trim,.55,.04),skinM=std(0xffe0bc,.5,.04),inkM=std(0x162238,.3,.08);

  // 躯干与金扣腰带
  part(body,'box',coatM,0,1.55,0,1.1,1.1,.68);
  part(body,'box',inkM,0,1.28,0,1.15,.2,.72);
  part(body,'box',goldMat(),0,1.28,.38,.28,.24,.06);
  // 头部与笑脸
  part(body,'box',skinM,0,2.55,0,1.06,.96,.94);
  part(body,'box',inkM,0,2.34,.48,.24,.06,.04);
  for(const s of [-1,1]){
   part(body,'box',inkM,s*.24,2.62,.48,.11,.19,.04);
   part(body,'box',glowMat(0xffffff),s*.22,2.68,.5,.045,.05,.02);
  }
  // 圣诞绒球帽
  part(body,'box',trimM,0,3.04,0,1.22,.24,1.08);
  part(body,'box',hatM,0,3.34,0,1.0,.38,.92);
  part(body,'box',hatM,.26,3.62,0,.64,.26,.62,0,0,-.22);
  part(body,'ball',trimM,.68,3.52,0,.22,.22,.22);

  const hair=std(0x64322a),scarf=std(0xbd1434);
  part(body,'box',hair,0,2.66,-.38,1.13,.63,.33);
  for(let d of [-1,1]){
   part(body,'box',hair,.51*d,2.75,0,.13,.48,.95);
   part(body,'box',skinM,.58*d,2.54,.015,.16,.22,.17);
   part(body,'box',std(0xff9888),.37*d,2.45,.48,.14,.064,.042)
  }
  part(body,'box',scarf,0,2.09,0,1.21,.24,1.03);
  part(body,'box',scarf,-.38,1.75,-.47,.27,.82,.17,0,-.1,-.14);
  part(body,'box',trimM,-.42,1.45,-.48,.28,.09,.19);
  part(body,'box',std(0x783721),.12,1.55,-.475,.71,.77,.38);
  part(body,'box',std(0xbc5e33),.12,1.75,-.58,.76,.38,.24);
  part(body,'box',goldMat(),.12,1.59,-.72,.17,.18,.056);
  for(let d of [-1,1])part(body,'box',trimM,.12+d*.23,1.405,-.671,.058,.34,.06);
  // 左右臂与双腿
  const la=new T.Group();la.position.set(.74,1.98,0);body.add(la);
  part(la,'box',coatM,0,-.45,0,.38,.9,.44);part(la,'box',trimM,0,-.86,0,.42,.16,.48);
  const ra=new T.Group();ra.position.set(-.74,1.98,0);body.add(ra);
  part(ra,'box',coatM,0,-.45,0,.38,.9,.44);part(ra,'box',trimM,0,-.86,0,.42,.16,.48);

  // 巨型 3D 巴掌手套（挂在右手末端，挥掌时放大爆出冲击波！）
  const glove=new T.Group();glove.position.set(0,-1.05,.25);ra.add(glove);
  const gCol=D.GEAR[gloveId]?.col||0xffb84d;
  const gMat=makePaintMat(gCol,gloveId==='gold'||gloveId==='diamond'?1:0);
  part(glove,'box',gMat,0,0,.1,.62,.78,.32);
  for(let i=0;i<4;i++)part(glove,'box',gMat,-.22+i*.15,.52,.1,.13,.38,.22);
  part(glove,'box',gMat,.36,.08,.1,.26,.22,.22,0,0,-.4);
  part(glove,'box',trimM,0,-.42,.1,.66,.18,.38);

  const ll=new T.Group();ll.position.set(.28,.96,0);body.add(ll);
  part(ll,'box',std(pal.pants,.55,.05),0,-.48,0,.44,.96,.5);
  const rl=new T.Group();rl.position.set(-.28,.96,0);body.add(rl);
  part(rl,'box',std(pal.pants,.55,.05),0,-.48,0,.44,.96,.5);

  for(const leg of [ll,rl]){
   leg.userData.round=.045;
   part(leg,'box',std(0x452933),0,-.81,.08,.5,.36,.75);
   part(leg,'box',std(0x211d31),0,-.94,.08,.51,.11,.77);
   part(leg,'box',trimM,0,-.64,0,.49,.13,.56)
  }
  part(la,'box',scarf,0,-1.03,.05,.42,.29,.48);
  root.traverse(o=>{if(o.isMesh)o.castShadow=true});
  // 脚下阴影圆盘
  const sh=Winter.shade(root,0,.18,0,3.3,2.74,.82);

  Winter.join(body,body.children,"actor"+styleIdx);
  root.userData={body,la,ra,ll,rl,glove,gloveMeshes:glove.children,sh};
  return root;
 }

 function setGloveColor(actorMesh,gloveId){
  const g=actorMesh.userData.glove;if(!g)return;
  const col=D.GEAR[gloveId]?.col||0xffb84d;
  const m=makePaintMat(col,gloveId==='gold'||gloveId==='diamond'?1:0);
  for(let i=0;i<g.children.length-1;i++)g.children[i].material=m;
 }

 // ---------- 路上 NPC 司机（轻量小人：可坐在车里，也可被扇飞） ----------
 const NPC_PAL=[
  {coat:0x2f6fd8,hat:0xf4f4f4,skin:0xffd8b0},{coat:0x8a5a3a,hat:0xe8283c,skin:0xf2c49a},
  {coat:0x3aa860,hat:0x2a2a3a,skin:0xffe0bc},{coat:0xe8902a,hat:0x1e5cb8,skin:0xe8b48a},
  {coat:0x6a3ab8,hat:0xffc830,skin:0xffd8b0},{coat:0x4a5468,hat:0xff5c9a,skin:0xf6caa0}
 ];
 function buildDriver(seed=0){
  const pal=NPC_PAL[Math.abs(seed)%NPC_PAL.length];
  const root=new T.Group(),body=new T.Group();root.add(body);
  body.userData.round=.06;
  const coat=std(pal.coat,.5,.05),skin=std(pal.skin,.5,.03),hat=std(pal.hat,.45,.05),ink=std(0x162238,.3,.08);
  part(body,'box',coat,0,.55,0,.92,.9,.6);
  part(body,'box',skin,0,1.42,0,.86,.8,.78);
  for(const s of [-1,1]){part(body,'box',ink,s*.2,1.48,.4,.09,.16,.04);part(body,'box',coat,s*.56,.62,.08,.26,.7,.3,.3*s,0,0)}
  part(body,'box',ink,0,1.27,.4,.22,.05,.04);
  part(body,'box',hat,0,1.92,0,.92,.3,.84);
  part(body,'ball',std(0xffffff,.6,.02),0,2.14,0,.18,.18,.18);
  part(body,'box',std(0x1c2b48,.55,.05),0,-.05,.05,.8,.4,.62);
  Winter.join(body,body.children,'npc'+(Math.abs(seed)%NPC_PAL.length));
  root.traverse(o=>{if(o.isMesh)o.castShadow=false});
  root.userData={body};
  return root;
 }

 global.SC_CARS3D={CAR_UNI,makePaintMat,buildCarMesh,buildActorMesh,buildDriver,setGloveColor,std,gloss,goldMat,glowMat,part,GEO};
})(window);

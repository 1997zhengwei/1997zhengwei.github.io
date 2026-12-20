// 圣诞一巴掌抢豪车 · 3D 圣诞极光雪镇大世界（6座3层通透玻璃圣诞车行 + 中央公路 + 巨树广场 + 4圣诞摊位 + 稀有倒计时大屏）
(function(global){
 const T=THREE,PI=Math.PI,TAU=PI*2,D=window.SC_DATA,C3=window.SC_CARS3D;

 const FLOOR_Y=[0,10,20],NFLOORS=3,SLOTS_PER_FLOOR=4,MAX_SLOTS=12;
 const ROAD_X=0,ROAD_W=18; // 公路 x ∈ [-9, +9]，z ∈ [-85, +85]

 // 文字 Canvas 工具
 function makeCanvasSign(w,h,drawFn){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');
  const tex=new T.CanvasTexture(c);
  const redraw=(...args)=>{g.clearRect(0,0,w,h);drawFn(g,w,h,...args);tex.needsUpdate=true};
  return {c,g,tex,redraw};
 }

 // 精致圣诞树（高饱和浓郁圣诞翠绿 + 洁白积雪 + 亮彩球）
 function makeTree(scene,x,z,sc=1,giant=false){
  const a=new T.Group();a.position.set(x,0,z);a.scale.setScalar(sc);scene.add(a);
  C3.part(a,'cyl',C3.std(0x6e3518,.7,.04),0,.9,0,.55,1.8,.55);
  const n=giant?4:3;
  Winter.shade(a,0,.08,0,6,6);
  for(let i=0;i<n;i++){
   const r=(giant?2.8:2.0)-i*.46,y=2.4+i*(giant?1.45:1.35);
   C3.part(a,'cone',C3.std([0x0b7a3c,0x11984a,0x19b85c,0x26d06c][i],.52,.04),0,y,0,r,3.1,r);
   C3.part(a,'cone',C3.std(0xf6fbff,.5,.02),0,y+.5,0,r*.78,2.45,r*.78);
   const bn=giant?13:6;
   const aGroup=a;if(giant)for(let j=0;j<28;j++){
    const a=j*TAU/28,y0=y-.59+.14*Math.sin(a*4),r0=r*(.51+(y-y0)/3.1)+.055;
    C3.part(aGroup,'ball',C3.glowMat(0xffeba4),Math.sin(a)*r0,y0,Math.cos(a)*r0,.055,.055,.055)
   }
   for(let j=0;j<bn;j++){
    const ang=j*TAU/bn+i*.5;
    C3.part(a,'ball',C3.std([0xfa1236,0xffc737,0x19dfcd,0xfa3e17][(j+i)%4],.22,.1),Math.cos(ang)*r*.9,y-1.05,Math.sin(ang)*r*.9,.19,.19,.19);
    if(giant){
     C3.part(a,'cyl',C3.glowMat(0xffcb50),Math.cos(ang)*r*.9,y-.87,Math.sin(ang)*r*.9,.063,.11,.063);
     if(j%2===0)Winter.halo(a,Math.cos(ang)*r*.98,y-1,Math.sin(ang)*r*.98,0xffc463,.85,.48)
    }
   }
  }
  const topY=2.4+n*(giant?1.45:1.35)+.9;
  const outline=new T.Shape();
  for(let i=0;i<10;i++){let r=i%2?.46:1,t=i*PI/5;outline[i?'lineTo':'moveTo'](Math.sin(t)*r,Math.cos(t)*r)}outline.closePath();
  const star=C3.part(a,new T.ExtrudeGeometry(outline,{depth:.12,bevelThickness:.06,bevelSize:.052,bevelSegments:1}),C3.glowMat(0xffde65),0,topY-.58,0,.76,.76,.76,0,-PI/2,0);
  Winter.halo(a,0,topY-.58,0,0xffcc51,3,.68);
  Winter.batch(a);
  a.userData.star=star;
  return a;
 }

 // 流动极光夜空丝带
 function makeAurora(scene){
  const grp=new T.Group();scene.add(grp);
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const a=c.getContext('2d');
  const g=a.createLinearGradient(0,0,0,128);
  g.addColorStop(0,'rgba(120,80,255,0)');g.addColorStop(.3,'rgba(64,255,212,.55)');g.addColorStop(.68,'rgba(44,210,255,.35)');g.addColorStop(1,'rgba(40,160,255,0)');
  a.fillStyle=g;a.fillRect(0,0,512,128);
  const tex=new T.CanvasTexture(c);tex.wrapS=T.RepeatWrapping;
  const matA=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,opacity:.72});
  [0,1].forEach(idx=>{
   const geo=new T.PlaneGeometry(240,34,24,2);
   const pos=geo.attributes.position;
   for(let i=0;i<pos.count;i++){const x=pos.getX(i);pos.setZ(i,Math.sin(x*.04+idx*2)*12)}
   const m=new T.Mesh(geo,matA);m.position.set(idx?-18:22,52+idx*10,-125-idx*16);grp.add(m);
  });
  grp.userData.tex=tex;return grp;
 }

 // 构造整张圣诞雪镇地图 + 6座3层玻璃车行 + 4个功能摊位 + 稀有倒计时大屏
 function buildWorld(scene){
  Winter.scenery(scene,C3);const blockers=[],world=new T.Group();scene.add(world);
  // 高饱和圣诞红/翠绿/鎏金/白雪配色
  const glassM=new T.MeshStandardMaterial({color:0x5598d8,roughness:.12,metalness:.25,transparent:true,opacity:.2,depthWrite:false});
  const frameM=C3.std(0x161d2c,.45,.28);
  const marbleM=Winter.surface("stone",4,4);
  const snowM=C3.std(0xf4f9ff,.58,.02);
  const grassM=Winter.surface("snow",18,18);
  const pathM=Winter.surface("brick",2,3);
  const roadM=Winter.surface("road",1,10);
  const walkM=Winter.surface("brick",1,16);
  const goldM=C3.goldMat();

  // 鲜活常青圣诞绿草坪基底 + 大片圣诞洁白积雪斑块装饰
  C3.part(world,'box',grassM,10,-.5,0,280,1,280);
  for(const [sx,sz,sw,sd] of [[-46,-70,42,36],[-46,70,42,36],[74,-70,46,36],[74,70,46,36],[28,-58,34,26],[28,58,34,26]]){
   C3.part(world,'box',snowM,sx,.02,sz,sw,.08,sd);
  }

  // 公路深黑沥青 + 亮金黄双边线 + 锐利纯白虚线
  C3.part(world,'box',roadM,0,.05,0,ROAD_W,.1,178);
  for(const s of [-1,1]){
   C3.part(world,'box',C3.glowMat(0xffcf22),s*(ROAD_W/2+.22),.08,0,.44,.12,178);
   C3.part(world,'box',walkM,s*(ROAD_W/2+3.6),.07,0,6.2,.14,178);
  }
  for(let z=-82;z<=82;z+=10){
   C3.part(world,'box',C3.glowMat(0xffffff),0,.11,z,.48,.04,4.8);
  }
  // 南北公路两端的浓郁圣诞红金门拱
  for(const sz of [-90,90]){
   for(const sx of [-10,10])C3.part(world,'box',C3.std(0xc81426,.38,.12),sx,5.5,sz,2.2,11,2.6);
   C3.part(world,'box',C3.std(0xc81426,.38,.12),0,11.4,sz,23,2.2,2.8);
   C3.part(world,'box',goldM,0,10.2,sz,22,.38,3.0);
   C3.part(world,'box',snowM,0,12.6,sz,23.6,.55,3.2);
  }

  // ---------- 公路东侧中央：圣诞巨树喷泉暖砖广场 ----------
  const plazaX=28,plazaZ=0;
  // 十字暖米色圣诞砖石步道连接公路与四个摊位
  C3.part(world,'box',pathM,plazaX,.04,plazaZ,32,.08,8.5);
  C3.part(world,'box',pathM,plazaX,.04,plazaZ,9.5,.08,46);
  // 广场中央清澈亮蓝喷泉水池 + 鎏金中心座 + 巨型圣诞树
  C3.part(world,'box',C3.std(0xb6c4d8,.45,.08),plazaX,.5,plazaZ,13.6,1,13.6);
  C3.part(world,'box',C3.glowMat(0x37b9d4),plazaX,.88,plazaZ,11.6,.4,11.6);
  C3.part(world,'box',goldM,plazaX,1.18,plazaZ,5.8,.62,5.8);
  const centerTree=makeTree(scene,plazaX,plazaZ,2.4,true);
  centerTree.position.y=1.12;blockers.push({node:centerTree,r:5.6,h:22});
  for(let i=0;i<15;i++){
   const angle=TAU*i/15,x=28+4.9*Math.cos(angle),z=4.9*Math.sin(angle),size=.95+(i%4)*.27;
   const g=new T.Group();world.add(g);g.position.set(x,1.11,z);g.rotation.y=angle;g.scale.setScalar(size);
   C3.part(g,'box',C3.std([0xe92b48,0x018c82,0x3849ca][i%3]),0,.51,0,1,1,1);
   C3.part(g,'box',goldM,0,.52,0,1.02,1.02,.18);
   C3.part(g,'box',goldM,0,.52,0,.18,1.02,1.02);
   C3.part(g,'ball',goldM,0,1.09,0,.22,.14,.19)
  }
  // 步道两旁圣诞红金花坛与彩灯装饰
  for(const [fx,fz] of [[18,0],[38,0],[28,-12],[28,12]]){
   C3.part(world,'box',C3.std(0x7c4424,.65,.04),fx,.28,fz,3.4,.5,1.2);
   for(let k=-1;k<=1;k++)C3.part(world,'ball',C3.glowMat(k===0?0xffd620:0xff2038),fx+k*.9,.68,fz,.35,.35,.35);
  }

  // 广场四周点缀雪松与拐杖糖路灯
  for(const [tx,tz] of [[18,-22],[38,-22],[18,22],[38,22],[-14,-66],[-14,66],[46,-66],[46,66]]){
   blockers.push({node:makeTree(scene,tx,tz,1.35,false),r:2.3,h:10});
  }
  for(let z of [-78,-55,-33,-12,12,33,55,78]){
   for(const lx of [-13.2,13.2]){
    const lp=new T.Group();lp.position.set(lx,0,z);world.add(lp);
    for(let k=0;k<7;k++)C3.part(lp,'cyl',k%2?snowM:C3.gloss(0xdc1c30),0,.6+k*1.1,0,.22,1.12,.22);
    C3.part(lp,'cyl',frameM,0,.48,0,.48,.94,.48);
    C3.part(lp,'cyl',goldM,0,7.73,0,.56,.22,.56);
    C3.part(lp,'cyl',C3.glowMat(0xffe3a0),0,8.38,0,.43,1.15,.43);
    C3.part(lp,'cone',frameM,0,9.24,0,.8,.74,.8);
    C3.part(lp,'ball',goldM,0,9.72,0,.15,.15,.15);
    Winter.halo(lp,0,8.4,0,0xffb84c,4.6,.65);
    Winter.shade(lp,0,.16,0,3.7,3.7);
   }
  }

  // ---------- 4 座圣诞条纹功能摊位 ----------
  const STALLS=[];
  function makeStall(id,x,z,rotY,col,title,sub){
   const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rotY;world.add(g);blockers.push({node:g,r:3.9,h:7.8});
   C3.part(g,'box',C3.std(0x28344e,.5,.15),0,.35,0,7.4,.7,5.2);
   C3.part(g,'box',C3.gloss(col),0,1.4,1.3,6.6,1.6,1.2);
   for(const sx of [-3.2,3.2])for(const sz of [-2.1,2.1])C3.part(g,'cyl',snowM,sx,3.2,sz,.22,5.6,.22);
   // 彩条遮阳篷
   for(let k=-3;k<=3;k++)C3.part(g,'box',k%2?snowM:C3.gloss(col),k*1.08,5.9,0,1.06,.45,6.0,.14,0,0);
   // 摊位门牌
   const sg=makeCanvasSign(512,128,(c,w,h)=>{
    c.fillStyle='#141f38';c.fillRect(0,0,w,h);
    c.strokeStyle='#ffd858';c.lineWidth=10;c.strokeRect(5,5,w-10,h-10);
    c.font='900 54px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#fff6d4';c.fillText(title,w/2,52);
    c.font='900 28px "Microsoft YaHei",sans-serif';c.fillStyle='#78ffc4';c.fillText(sub,w/2,100);
   });
   sg.redraw();
   const sm=new T.Mesh(new T.PlaneGeometry(6.8,1.7),new T.MeshBasicMaterial({map:sg.tex}));
   sm.position.set(0,6.9,2.6);g.add(sm);
   // 门前发光踩垫
   const padX=x+Math.sin(rotY)*4.4,padZ=z+Math.cos(rotY)*4.4;
   C3.part(world,'box',C3.glowMat(col),padX,.1,padZ,5.2,.12,3.4);
   STALLS.push({id,title,x:padX,z:padZ,r:3.2});
  }
  makeStall('shop',20,-14,-PI/2,0xe62c3e,'巴掌装备铺','巴掌 · 陷阱 · 雪靴');
  makeStall('paint',20,14,-PI/2,0x8c46f0,'极光涂装屋','炫彩车漆 收益×4.5');
  makeStall('spin',36,-14,PI/2,0xff8c28,'圣诞大转盘','抽现金与双倍收益');
  makeStall('prestige',36,14,PI/2,0x22d4c8,'极光重生殿','永久+30%收益倍率');

  // ---------- 路边「稀有神车倒计时」巨型霓虹黑板 ----------
  const boardSign=makeCanvasSign(512,256,(c,w,h,times)=>{
   c.fillStyle='#10182b';c.fillRect(0,0,w,h);
   c.strokeStyle='#ffd858';c.lineWidth=10;c.strokeRect(6,6,w-12,h-12);
   c.font='900 34px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillStyle='#ffe45e';
   c.fillText('★ 稀有圣诞神车保底倒计时 ★',w/2,42);
   const rows=[
    ['传说 LEGEND','#ffb624',times[4]],
    ['神话 MYTHIC','#ff4668',times[5]],
    ['典藏 ICONIC','#fff078',times[6]],
    ['极光 ULTIMATE','#3cf6ff',times[7]]
   ];
   c.font='900 30px "Microsoft YaHei",Arial,sans-serif';
   rows.forEach((r,i)=>{
    const y=96+i*38;
    c.textAlign='left';c.fillStyle=r[1];c.fillText(r[0],34,y);
    const sec=Math.max(0,Math.ceil(r[2]||0));
    const mm=Math.floor(sec/60),ss=String(sec%60).padStart(2,'0');
    c.textAlign='right';c.fillStyle='#ffffff';c.fillText(mm+':'+ss,w-34,y);
   });
  });
  const boardG=new T.Group();boardG.position.set(16.5,0,-28);boardG.rotation.y=-PI/4;world.add(boardG);blockers.push({node:boardG,r:4.6,h:9});
  for(const sx of [-4,4])C3.part(boardG,'cyl',frameM,sx,3.5,0,.3,7,.3);
  const boardM=new T.Mesh(new T.PlaneGeometry(10.5,5.2),new T.MeshBasicMaterial({map:boardSign.tex}));
  boardM.position.set(0,6.2,.31);boardG.add(boardM);
  C3.part(boardG,'box',frameM,0,6.2,0,10.9,5.6,.35);

  // ---------- 6 座 3 层通透玻璃霓虹圣诞车行 ----------
  // 鲜艳霓虹灯带：圣诞绿 / 冰川蓝 / 圣诞红 / 鎏金黄 / 极光紫 / 糖果粉
  const BASE_LAYOUT=[
   {x:-38,z:0,side:-1,neon:0x1ce868},   // 0: 玩家（圣诞翠绿霓虹）
   {x:-38,z:-44,side:-1,neon:0x22a8ff}, // 1: 圣诞Benny（亮蓝）
   {x:-38,z:44,side:-1,neon:0xff2846},  // 2: 麋鹿王（圣诞红）
   {x:64,z:0,side:1,neon:0xffc81a},     // 3: 雪球Luna（鎏金）
   {x:64,z:-44,side:1,neon:0xb43cff},   // 4: 姜饼Kevin（皇紫）
   {x:64,z:44,side:1,neon:0xff44a8}     // 5: 糖霜Paula（糖果粉）
  ];

  const showroom=makeCanvasSign(640,192,(g,w,h)=>{
   g.fillStyle='#10203e';g.fillRect(0,0,w,h);g.strokeStyle='#eecc7d';g.lineWidth=5;g.strokeRect(9,9,w-18,h-18);
   g.textAlign='center';g.fillStyle='#ffdd86';g.font='bold 30px Arial';g.fillText('✦   NORTH  POLE   ✦',320,65);
   g.fillStyle='#f4fcff';g.font='italic 900 78px Arial';g.fillText('MOTORS',320,148)
  });showroom.redraw();
  const brandM=new T.MeshBasicMaterial({map:showroom.tex});
  const BASES=[];
  BASE_LAYOUT.forEach((cfg,bi)=>{
   const dir=-cfg.side; // 朝向公路：西侧(-1)朝 +x(+1)，东侧(+1)朝 -x(-1)
   const W=26,D_LEN=28,ROOF_Y=30;
   const grp=new T.Group();grp.position.set(cfg.x,0,cfg.z);
   if(dir<0)grp.rotation.y=PI; // 统一局部坐标：+x 朝大门外公路，x ∈ [-D_LEN/2, +D_LEN/2]
   world.add(grp);
   const decks=FLOOR_Y.map(()=>{const layer=new T.Group();world.add(layer);return layer});

   // 地基与三层楼板（大理石反光地砖 + 霓虹灯带）
   C3.part(decks[0],'box',marbleM,cfg.x,.2,cfg.z,D_LEN,.4,W);
   for(let f=1;f<NFLOORS;f++){
    C3.part(decks[f],'box',marbleM,cfg.x,FLOOR_Y[f]-.3,cfg.z,D_LEN,.6,W);
    // 外立面金边 + 圣诞霓虹灯带
    C3.part(grp,'box',goldM,D_LEN/2+.15,FLOOR_Y[f]-.3,0,.4,.65,W+.4);
    C3.part(grp,'box',C3.glowMat(cfg.neon),D_LEN/2+.38,FLOOR_Y[f]-.2,0,.15,.22,W+.2);
   }
   // 屋顶 + 厚积雪 + 顶楼圣诞霓虹灯边 + 大红蝴蝶结
   C3.part(grp,'box',frameM,0,ROOF_Y,0,D_LEN+1,.9,W+1);
   C3.part(grp,'box',snowM,0,ROOF_Y+.65,0,D_LEN+1.2,.45,W+1.2);
   C3.part(grp,'box',C3.glowMat(cfg.neon),D_LEN/2+.55,ROOF_Y+.2,0,.2,.28,W+.6);
   for(const s of [-1,1])C3.part(grp,'torus',C3.gloss(0xe61c32),D_LEN/2-1.5,ROOF_Y+2.2,s*2.2,1.8,1.8,1.8,.2,0,s*.4);

   // 建筑框架立柱与通透落地玻璃幕墙（正门宽 11 开口）
   for(const sx of [-D_LEN/2,D_LEN/2])for(const sz of [-W/2,-5.6,5.6,W/2]){
    C3.part(grp,'box',frameM,sx,ROOF_Y/2,sz,.9,ROOF_Y,.9);
   }
   for(let side of [-1,1]){
    C3.part(grp,'box',C3.glowMat(cfg.neon),-13.54,4.54,side*11.6,.12,8.5,.12);
    C3.part(grp,'box',goldM,-13.54,4.54,side*3.9,.12,8.5,.12);
    const logo=new T.Mesh(new T.PlaneGeometry(6.85,2.06),brandM);
    logo.rotation.y=PI/2;logo.position.set(-13.52,5.65,side*7.75);grp.add(logo);
    for(let j=0;j<3;j++)C3.part(grp,'box',C3.glowMat(cfg.neon),-13.53,2.25+j*.32,side*7.75,.14,.085,6.85-j*.65)
   }
   // 后墙与两侧通透玻璃
   C3.part(grp,'box',C3.std(0x1f2c44,.55,.15),-D_LEN/2,ROOF_Y/2,0,.7,ROOF_Y,W);
   for(const sz of [-W/2,W/2])C3.part(grp,'box',glassM,0,ROOF_Y/2,sz,D_LEN,ROOF_Y-.8,.25);
   // 正面门两侧玻璃 + 2/3楼落地玻璃
   for(const sz of [-9.3,9.3])C3.part(grp,'box',glassM,D_LEN/2,FLOOR_Y[1]/2,sz,.25,FLOOR_Y[1]-.8,7.2);
   C3.part(grp,'box',glassM,D_LEN/2,(FLOOR_Y[1]+ROOF_Y)/2,0,.25,ROOF_Y-FLOOR_Y[1]-.8,W-.8);
   // 门楣红金彩灯
   C3.part(grp,'box',frameM,D_LEN/2,8.4,0,1.0,1.0,11.6);
   C3.part(grp,'box',C3.glowMat(cfg.neon),D_LEN/2+.45,8.0,0,.2,.3,11.2);

   // 锁门红绿圣诞激光护盾柱（lockT > 0 时激活显示，彻底挡住小偷！）
   for(let i=0;i<3;i++){
    for(let k of [-1,1]){
     C3.part(grp,'box',C3.glowMat(0xffebba),0,9.28+10*i,7*k,25,.12,.23);
     C3.part(grp,'box',C3.glowMat(0xffda98),14.5,4.8+i*10,k*12.95,.13,8.9,.13);
    }
    C3.part(grp,'box',C3.glowMat(0xffebb0),13.96,9.17+i*10,0,.68,.16,25.9);
    C3.part(grp,'box',snowM,14.54,10+i*10,0,.44,.24,26.4);
   }
   for(let k=-24;k<=24;k++){
    let z=k*.53,y=8.48+.58*Math.cos(z*.97);
    C3.part(grp,'ball',C3.std(0x086148),14.7,y,z,.38,.37,.43);
    if(k%2===0)C3.part(grp,'ball',C3.glowMat(k%4?0xffc435:0xff3954),15.07,y,z,.16,.16,.16)
   }
   const laserGroup=new T.Group();laserGroup.visible=false;world.add(laserGroup);laserGroup.position.copy(grp.position);laserGroup.rotation.copy(grp.rotation);
   for(let k=-4;k<=4;k++){
    C3.part(laserGroup,'cyl',C3.glowMat(k%2?0xff2840:0x30ff88),D_LEN/2,4.2,k*1.2,.14,8.0,.14);
   }

   // 屋顶发光招牌（动态显示车行名与总价值）
   // 招牌越值钱越亮：边框发光 + 星星数量随资产档位增加
   const neonCss='#'+cfg.neon.toString(16).padStart(6,'0');
   const sign=makeCanvasSign(512,128,(c,w,h,name,val,locked)=>{
    const tier=Math.max(0,Math.min(5,Math.floor(Math.log10(Math.max(1,val))-2)));
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,tier>=3?'#2a1f48':'#14203a');g.addColorStop(1,'#0c1428');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.shadowColor=locked?'#36ff88':neonCss;c.shadowBlur=6+tier*5;
    c.strokeStyle=locked?'#36ff88':tier>=2?'#ffe48a':neonCss;c.lineWidth=8+tier;c.strokeRect(7,7,w-14,h-14);
    c.font='900 38px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#ffffff';c.fillText(name,w/2,44);
    c.shadowBlur=tier*3;
    c.font='900 30px Arial,"Microsoft YaHei",sans-serif';
    c.fillStyle=locked?'#58ff9c':'#ffe048';
    c.fillText((locked?'护盾中 · ':'')+D.fmtMoney(val)+'  '+'★'.repeat(tier+1),w/2,94);
    c.shadowBlur=0;
   });
   const signM=new T.Mesh(new T.PlaneGeometry(18,4.4),new T.MeshBasicMaterial({map:sign.tex}));
   signM.position.set(D_LEN/2+.7,ROOF_Y+2.6,0);signM.rotation.y=PI/2;grp.add(signM);

   // 2楼/3楼 扩建封条牌（未解锁时显示）
   const floorSigns=[];
   for(let f=1;f<NFLOORS;f++){
    const fs=makeCanvasSign(384,96,(c,w,h,unlocked)=>{
     if(unlocked)return;
     c.fillStyle='rgba(204,24,42,.92)';c.beginPath();c.roundRect(8,8,w-16,h-16,18);c.fill();
     c.strokeStyle='#fff';c.lineWidth=6;c.stroke();
     c.font='900 38px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
     c.fillStyle='#fff8e0';c.fillText((f+1)+'楼 · '+D.fmtMoney(D.FLOOR_PRICE[f])+' 扩建',w/2,h/2);
    });
    fs.redraw(false);
    const fm=new T.Mesh(new T.PlaneGeometry(11,2.7),new T.MeshBasicMaterial({map:fs.tex,transparent:true,depthWrite:false}));
    fm.position.set(D_LEN/2+.65,FLOOR_Y[f]+4.6,0);fm.rotation.y=PI/2;grp.add(fm);
    floorSigns.push({mesh:fm,sign:fs});
   }

   // 门前绿色 DRIVE IN 回收垫（开车冲进这里瞬间入库泊位！）
   const diC=makeCanvasSign(512,512,(c,w,h)=>{
    c.scale(2,2);w=h=256;
    c.fillStyle='#098468';c.fillRect(0,0,w,h);
    c.fillStyle='#14997b';for(let i=-10;i<20;i++){c.beginPath();c.moveTo(i*26,0);c.lineTo(i*26+11,0);c.lineTo(i*26-245,256);c.lineTo(i*26-256,256);c.fill()}
    c.strokeStyle='#ffffff';c.lineWidth=5;c.strokeRect(10,10,w-20,h-20);
    c.font='900 36px Arial,"Microsoft YaHei",sans-serif';c.textAlign='center';c.fillStyle='#ffffff';
    c.fillText('DRIVE IN',w/2,131);
    c.font='900 36px sans-serif';c.fillText('开回入库',w/2,183);
    for(let v of [36,55]){c.beginPath();c.moveTo(88,v);c.lineTo(128,v+14);c.lineTo(168,v);c.stroke()}
   });
   diC.redraw();
   const diMesh=new T.Mesh(new T.PlaneGeometry(9.2,9.2),new T.MeshBasicMaterial({map:diC.tex}));
   diMesh.rotation.x=-PI/2;diMesh.rotation.z=dir>0?-PI/2:PI/2;
   const driveInWorld={x:cfg.x+dir*(D_LEN/2+6.8),z:cfg.z};
   diMesh.position.set(driveInWorld.x,.17,driveInWorld.z);world.add(diMesh);

   // 门口右侧：锁门 60 秒踩垫（踩上开启红绿激光封门！）
   const lockWorld={x:cfg.x+dir*(D_LEN/2+2.6),z:cfg.z+dir*8.2};
   const lockPadM=C3.part(world,'box',C3.glowMat(0x2ce878),lockWorld.x,.12,lockWorld.z,3.6,.18,3.6);
   const lockLabel=makeCanvasSign(256,96,(c,w,h,sec)=>{
    c.fillStyle=sec>0?'rgba(20,130,68,.92)':'rgba(210,36,48,.92)';
    c.beginPath();c.roundRect(6,6,w-12,h-12,18);c.fill();
    c.strokeStyle='#ffe468';c.lineWidth=6;c.stroke();
    c.font='900 34px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';
    c.fillText(sec>0?('🔒护盾 '+Math.ceil(sec)+'s'):'踩下锁门60s',w/2,h/2);
   });
   lockLabel.redraw(0);
   const lockSp=new T.Sprite(new T.SpriteMaterial({map:lockLabel.tex,depthWrite:false}));
   lockSp.position.set(lockWorld.x,2.4,lockWorld.z);lockSp.scale.set(4.8,1.8,1);world.add(lockSp);

   // 大厅后方：蓝色光柱电梯（走上去快速切楼层 1F -> 2F -> 3F）
   const liftWorld={x:cfg.x-dir*(D_LEN/2-3.2),z:cfg.z};
   C3.part(world,'cyl',C3.glowMat(0x38d8ff),liftWorld.x,14,liftWorld.z,2.0,28,2.0).material=new T.MeshBasicMaterial({color:0x38d8ff,transparent:true,opacity:.24,depthWrite:false});
   C3.part(world,'cyl',C3.glowMat(0x52ecff),liftWorld.x,.15,liftWorld.z,2.3,.2,2.3);

   // 计算 12 个汽车展位坐标（每层 4 个：左2右2，0号位为 C 位聚光展台 ×1.25！）
   const slotPos=[];
   for(let f=0;f<NFLOORS;f++){
    const fy=FLOOR_Y[f];
    const coords=[
     {lx:4.5,lz:-7.2,yaw:dir>0?PI/2:-PI/2,padOffZ:4.2}, // 0号C位
     {lx:4.5,lz:7.2,yaw:dir>0?PI/2:-PI/2,padOffZ:-4.2},
     {lx:-5.5,lz:-7.2,yaw:dir>0?PI/2:-PI/2,padOffZ:4.2},
     {lx:-5.5,lz:7.2,yaw:dir>0?PI/2:-PI/2,padOffZ:-4.2}
    ];
    coords.forEach((sc,si)=>{
     const wx=cfg.x+dir*sc.lx,wz=cfg.z+dir*sc.lz;
     const px=wx,pz=wz+dir*sc.padOffZ;
     // 展台与绿色收钱踩垫
     const isShow=f===0&&si===0;
     C3.part(decks[f],'box',isShow?goldM:C3.std(0x283654,.4,.2),wx,fy+.42,wz,6.4,.3,4.2);
     C3.part(decks[f],'box',C3.glowMat(0x2ee878),px,fy+.38,pz,2.6,.12,2.2);
     if(f===0)for(const side of [-1,1]){
      C3.part(decks[f],'box',C3.glowMat(isShow?0xffed97:cfg.neon),wx,fy+.58,wz+side*1.94,6.2,.045,.094);
      C3.part(decks[f],'box',C3.glowMat(0xb0ffce),px+side*.35,fy+.46,pz,.85,.045,.14,0,side*Math.sign(sc.padOffZ)*.62,0)
     }
     slotPos.push({x:wx,y:fy+.55,z:wz,yaw:sc.yaw,padX:px,padY:fy,padZ:pz,floor:f,show:isShow});
    });
   }

   // 玩家车行专属柔和绿色冲天定位光柱（在地图任何角落一抬头就知道家在哪！）
   if(bi===0){
    const beam=C3.part(world,'cyl',new T.MeshBasicMaterial({color:0x30ff88,transparent:true,opacity:.14,depthWrite:false}),driveInWorld.x,32,driveInWorld.z,1.4,42,1.4);
    beam.renderOrder=1;beam.material.opacity=.08;
   }

   BASES.push({
    shell:grp,decks,idx:bi,x:cfg.x,z:cfg.z,side:cfg.side,dir,W,D:D_LEN,roofY:ROOF_Y,neon:cfg.neon,
    bx0:cfg.x-D_LEN/2,bx1:cfg.x+D_LEN/2,bz0:cfg.z-W/2,bz1:cfg.z+W/2,
    door:{x:cfg.x+dir*(D_LEN/2),z:cfg.z},
    inside:{x:cfg.x+dir*4,z:cfg.z},
    driveIn:driveInWorld,lockPad:lockWorld,lift:liftWorld,
    laserGroup,sign,floorSigns,lockLabel,lockPadM,
    slotPos,slots:Array(MAX_SLOTS).fill(null),floors:1,lockT:0,owner:null,lastVal:-1
   });
  });

  // 流动极光天幕 + 漫天立体飘雪
  const aurora=makeAurora(scene);
  const snowN=900,snowGeo=new T.BufferGeometry(),flakes=new Float32Array(snowN*3);
  for(let i=0;i<snowN;i++){flakes[i*3]=(Math.random()-.5)*170+14;flakes[i*3+1]=Math.random()*44;flakes[i*3+2]=(Math.random()-.5)*170}
  snowGeo.setAttribute('position',new T.BufferAttribute(flakes,3));
  const snowPts=new T.Points(snowGeo,new T.PointsMaterial({size:.19,color:0xffffff,transparent:true,opacity:.85}));
  scene.add(snowPts);

  world.traverse(o=>{if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial){o.receiveShadow=true;o.castShadow=o.scale.y>.7&&o.scale.y<8}});
  // Only combine immutable meshes. Interactive pads, shields and signs stay independent.
  // Keep obstacles and decks separate for camera cutaways.
  const separate=[...blockers.map(o=>o.node),...BASES.flatMap(b=>[b.shell,...b.decks])];
  for(const group of separate){
   const parts=[];
   group.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh)parts.push(o)});
   Winter.join(group,parts);group.visible=false
  }
  const parts=[];
  world.traverseVisible(o=>{if(o.isMesh&&!BASES.some(b=>b.lockPadM===o))parts.push(o)});
  Winter.join(world,parts);
  separate.forEach(group=>group.visible=true);
  return {blockers,BASES,STALLS,ROAD_X,ROAD_W,FLOOR_Y,NFLOORS,SLOTS_PER_FLOOR,boardSign,aurora,centerTree,snowGeo,flakes};
 }

 global.SC_WORLD3D={buildWorld,FLOOR_Y,NFLOORS,SLOTS_PER_FLOOR,MAX_SLOTS,ROAD_X,ROAD_W};
})(window);

// 点亮圣诞街 v2 —— 一笔把彩灯挂满整条街
// 挂钩长在真实街景上：路灯、小屋屋檐、配电箱、圣诞树。灯串在空中下垂；
// 每挂一段就弹出《Jingle Bells》的下一个音；整条街从冷蓝慢慢变成暖金。
import {THREE,$,stage,group,box,ball,cone,cylinder,ring,star,glow,pine,present,chalet,bright,mat,snow,sparks,random,winterAudio,stored,persist,stars,disposeGroup,batchStatic,clamp,mix} from '../winter.mjs';
import {levels,begin,grow,undo,trimTo,hint,litHouses,nextHouse,score} from './rules.mjs';
import {createPost} from './post.mjs';

const saveKey='holly-lane-stars-v2';
const saved=stored(saveKey,[]);
const best=levels.map((_,i)=>Array.isArray(saved)?clamp(Number(saved[i])||0,0,3):0);
const world=$('world'), canvas=$('canvas'), list=$('targets'), modal=$('modal'), shell=document.querySelector('.game');
let setup;
try{setup=stage(canvas,{night:true});}catch{$('error').hidden=false;throw Error('WebGL 2 is unavailable');}
const {scene,renderer,key}=setup;
const hemi=scene.children.find(o=>o.isHemisphereLight), rim=scene.children.find(o=>o.isDirectionalLight&&o!==key);
renderer.shadowMap.autoUpdate=false;
// 画质：最高 2 倍像素、2048 阴影、辉光后期
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
key.shadow.mapSize.set(2048,2048);key.shadow.radius=2;
const post=createPost(renderer);
const camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,160);
camera.position.set(0,27,19.5);camera.lookAt(0,0,0);camera.updateMatrixWorld();
const flakes=snow(scene,190,504,[28,15,32],.07);
const fire=sparks(scene,0xffd7a3,320);
const audio=winterAudio('holly-lane-muted-v1',$('sound'),false,{music:false});

// ---------- 声音：每挂一段灯，弹下一个音 ----------
const JINGLE=[76,76,76,76,76,76,76,79,72,74,76, 77,77,77,77,77,76,76,76,76,74,74,76,74,79,
  76,76,76,76,76,76,76,79,72,74,76, 77,77,77,77,77,76,76,76,79,79,77,74,72];
const hz=n=>440*2**((n-69)/12);
function bell(n,at=0,vol=1){
  audio.tone(hz(n),.6,{type:'triangle',vol:.1*vol,at});
  audio.tone(hz(n+12),.34,{type:'sine',vol:.04*vol,at});
  audio.tone(hz(n+24),.13,{type:'sine',vol:.014*vol,at:at+.004});
}
const BASS=[48,48,53,55]; // 下垂的低音：C C F G
function doorbell(at=.1){audio.tone(hz(88),.45,{type:'sine',vol:.07,at});audio.tone(hz(84),.7,{type:'sine',vol:.07,at:at+.22});}

// ---------- 材质与贴图 ----------
const STRING=[0xff4d5e,0x3ddc8c,0xffc23d,0x5ab6ff,0xff7fd0,0xfff1c8];
const HDR=2.4;
const bulbMats=STRING.map(c=>{const m=bright(c);m.color.multiplyScalar(HDR);return m;});
const wireMat=mat(0x1c3427,.15), socketMat=mat(0x24402f);
const WALLS=[0xb5525a,0x5f82ab,0xc98a4f,0x6f9e75,0x9a6aa8,0xd07a6a,0x8a6a5a];
const ROOFS=[0x5a3346,0x3f4f72,0x6a3f3a,0x3d5a48,0x553a66,0x6e3b45,0x4a3a52];
const COATS=[0xd23c4c,0x2f7d5b,0x3d6fb0,0xe0953a,0x8b4fa8,0xc8505f];
function canvasTex(draw){
  const c=document.createElement('canvas');c.width=c.height=128;draw(c.getContext('2d'));
  return new THREE.CanvasTexture(c);
}
const ringTex=canvasTex(g=>{g.strokeStyle='#fff';g.lineWidth=11;g.beginPath();g.arc(64,64,46,0,7);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(64,64,15,0,7);g.fill();});
const poolTex=canvasTex(g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(.42,'rgba(255,255,255,.38)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);});
const poolGeo=new THREE.PlaneGeometry(1,1);

// ---------- 粒子：正交相机下点的大小按像素算，换成柔和圆点 ----------
const dotTex=canvasTex(g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.8)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);});
scene.children.filter(o=>o.isPoints).forEach(p=>{p.material.map=dotTex;p.material.size=p.material.vertexColors?7:4.5;p.material.needsUpdate=true;});

// ---------- 烟花 ----------
const fw=(()=>{
  const MAX=1600,pos=new Float32Array(MAX*3),col=new Float32Array(MAX*3),P=new Array(MAX).fill(null);let head=0;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({vertexColors:true,size:9,map:dotTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  pts.frustumCulled=false;pts.renderOrder=15;scene.add(pts);
  const add=o=>{P[head]=o;head=(head+1)%MAX;};
  const trail=new THREE.Color(0xffc070),white=new THREE.Color(0xffffff);
  function launch(x,z,top,color){
    add({x,y:.6,z,vx:(Math.random()-.5)*.5,vy:(top-.6)/.85,vz:0,g:0,drag:1,age:0,life:.85,c:new THREE.Color(0xffe6b0),rocket:true,color,top});
    audio.noise(.75,{type:'bandpass',freq:500,to:2400,q:1.4,vol:.05});
  }
  function burst(o){
    const c=new THREE.Color(o.color);
    for(let i=0;i<100;i++){
      const u=Math.random()*2-1,a=Math.random()*Math.PI*2,s=Math.sqrt(1-u*u),sp=2.2+Math.random()*.8;
      add({x:o.x,y:o.y,z:o.z,vx:s*Math.cos(a)*sp,vy:u*sp,vz:s*Math.sin(a)*sp*.5,g:1.3,drag:.985,age:0,life:1.1+Math.random()*.7,c:i%6===0?white:c});
    }
    audio.noise(.4,{type:'lowpass',freq:1500,to:160,vol:.3});
    for(let i=0;i<7;i++)audio.noise(.035,{freq:2600+Math.random()*2600,vol:.06,at:.22+Math.random()*.7});
  }
  function step(dt){
    for(let i=0;i<MAX;i++){
      const o=P[i],j=i*3;
      if(!o){pos[j+1]=-1e4;col[j]=col[j+1]=col[j+2]=0;continue;}
      o.age+=dt;
      if(o.age>=o.life){P[i]=null;pos[j+1]=-1e4;if(o.rocket)burst(o);continue;}
      o.vy-=o.g*dt;o.vx*=o.drag;o.vy*=o.drag;o.vz*=o.drag;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;
      if(o.rocket&&Math.random()<.85)add({x:o.x,y:o.y,z:o.z,vx:0,vy:-.4,vz:0,g:0,drag:1,age:0,life:.35,c:trail});
      const f=o.rocket?1:Math.pow(1-o.age/o.life,1.3)*(.75+.25*Math.sin(o.age*38+i));
      pos[j]=o.x;pos[j+1]=o.y;pos[j+2]=o.z;const hdr=o.rocket?2:1.7;col[j]=o.c.r*f*hdr;col[j+1]=o.c.g*f*hdr;col[j+2]=o.c.b*f*hdr;
    }
    geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
  }
  return {launch,step,clear(){P.fill(null);step(0);}};
})();
const FIREWORKS=[2300,2750,3150,3550,3950,4400,4800,5200];
const CAM0=new THREE.Vector3(0,27,19.5);
let backZ=-10,backSpan=12,finaleCam=null,sleigh=null,fwNext=0;

// ---------- 状态 ----------
let index=0,level,state,town,wires,ignition,cells=[],segs=[],coords=[],nodes=[],badges=[],backRow=[],owned=[];
let sx=2,sz=2.5,k=1,warm=0,warmShown=-1,winStart=0,winAt=0,modalMode='',toastUntil=0,lastTime=0,startedAt=0,finishedAt=0;
let hintCell=-1,hintUntil=0,lastNope=0,drag=null,lastPick=-1,lastXY=[0,0],pathSet=new Set(),legal=new Set(),pickRadius=30;
const v3=new THREE.Vector3();
const own=m=>{owned.push(m);return m;};
const animated=g=>{g.traverse(o=>{o.userData.animated=true;});return g;};

const cellPos=i=>new THREE.Vector3(((i%level.w)-(level.w-1)/2)*sx,0,(((i/level.w)|0)-(level.h-1)/2)*sz);
function pool(x,z,size,color){
  const m=new THREE.Mesh(poolGeo,own(new THREE.MeshBasicMaterial({map:poolTex,color,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false})));
  m.rotation.x=-Math.PI/2;m.position.set(x,.075,z);m.scale.set(size,size,1);m.userData.animated=true;town.add(m);return m;
}

// ---------- 街景物件（都在缩放过的格子组里，单位≈一格的一半） ----------
function lampPost(g){
  cylinder(g,0x3a3450,0,.06,0,.22,.12,10);
  cylinder(g,0x4a4262,0,.82,0,.05,1.52,8);
  box(g,0x4a4262,0,1.53,0,.32,.06,.32);
  const glassMat=own(new THREE.MeshStandardMaterial({color:0x56607e,emissive:0xffa850,emissiveIntensity:0,roughness:.45}));
  const glass=box(g,glassMat,0,1.68,0,.23,.25,.23);glass.userData.animated=true;
  cone(g,0x3e3656,0,1.89,0,.22,.17,4).rotation.y=Math.PI/4;
  ring(g,0x9ba0b8,0,2.02,0,.07,.28);
  box(g,0xe7eef6,0,1.58,0,.36,.04,.36);
  const bow=group(g,0,1.18,.07);
  ball(bow,0xc8344a,-.08,0,0,.08,.05,.04);ball(bow,0xc8344a,.08,0,0,.08,.05,.04);ball(bow,0xe04558,0,0,.02,.04);
  bow.scale.setScalar(.001);animated(bow);
  const halo=glow(g,0xffb468,0,1.68,0,2.1,0);
  return {hook:[0,2.0,0],set(on){glassMat.color.setHex(on?0xffe3a6:0x56607e);glassMat.emissiveIntensity=on?1.7:0;halo.material.opacity=on?.9:0;},bow};
}
function powerBox(g){
  box(g,0x2f6b4f,0,.45,0,.72,.9,.52);
  box(g,0x24543e,0,.94,0,.8,.08,.6);
  box(g,0xe8f0f7,0,1.0,0,.82,.06,.62);
  box(g,bright(0xffd54a),0,.52,.27,.12,.34,.02).rotation.z=.35;
  ball(g,bright(0x7dffb5),.24,.8,.27,.05);
  glow(g,0x7dffb5,.24,.8,.3,.6,.8);
  cylinder(g,0x8b8fa8,0,1.25,0,.04,.5,6);
  ring(g,0x9ba0b8,0,1.52,0,.08,.28);
  return {hook:[0,1.5,0],badge:[0,2.15,0],set(){}};
}
function villager(p,x,z,coat){
  const g=group(p,x,0,z);
  cone(g,coat,0,.42,0,.3,.84,10);
  ball(g,0xffffff,0,.06,0,.31,.06,.31);
  ball(g,0xf3cfb0,0,.98,0,.21);
  for(const s of [-1,1])ball(g,0x2a2030,s*.07,1.0,.18,.028);
  ball(g,0xf0a0a0,0,.93,.19,.035,.022,.02);
  cone(g,0xd8394a,0,1.25,0,.2,.34,10);
  ball(g,0xffffff,0,1.12,0,.22,.06,.22);
  ball(g,0xffffff,0,1.44,0,.075);
  const arm=group(g,.27,.72,0);
  box(arm,coat,0,.2,0,.11,.42,.11);ball(arm,0xf3cfb0,0,.44,0,.075);
  g.scale.setScalar(.001);animated(g);
  g.traverse(o=>{o.castShadow=false;});
  return {g,arm};
}
function houseCell(g,n){
  const s=.52, holder=group(g,0,0,0);holder.scale.setScalar(s);
  const w=2.9,d=2.3,h=2, peak=Math.max(.86,w*.38);
  const c=chalet(holder,0,0,0,{w,d,h,wall:WALLS[n%WALLS.length],roof:ROOFS[n%ROOFS.length],lit:false});
  owned.push(c.windowMat);
  const lights=[glow(c.house,0xffb15c,-w*.295,h*.61,d/2+.32,1.5,0),glow(c.house,0xffb15c,w*.295,h*.61,d/2+.32,1.5,0),glow(c.house,0x7dffb0,0,1.3,d/2+.35,1.1,0)];
  // 屋檐一排小灯，接通后亮
  const eave=[];
  for(let j=0;j<7;j++){
    const t=(j-3)/3.3, x=t*(w/2+.1), y=h+peak*(1-Math.abs(t))+.05;
    const m=own(new THREE.MeshBasicMaterial({color:0x403848}));
    const b=ball(c.house,m,x,y,d/2+.34,.07,.09,.07);b.castShadow=false;b.userData.animated=true;
    eave.push({m,color:STRING[(n+j)%STRING.length]});
  }
  const person=villager(c.house,w*.36,d/2+.62,COATS[n%COATS.length]);
  return {hook:[0,(h+peak+.32)*s,(d/2+.25)*s],badge:[0,(h+peak+1.05)*s,0],person,
    set(on){c.light(on);lights.forEach((l,i)=>{l.material.opacity=on?(i===2?.7:.85):0;});eave.forEach(e=>{e.m.color.setHex(on?e.color:0x403848);if(on)e.m.color.multiplyScalar(HDR);});}};
}
function treeCell(g){
  const sc=.8, t=pine(g,0,0,0,sc,false,3);
  const lights=[];
  for(let j=0;j<28;j++){
    const y=.72+j*.087, a=j*2.4, r=1.16-(y-.72)*.42+.06;
    const m=own(new THREE.MeshBasicMaterial({color:0x4a3a48}));
    const b=ball(t,m,Math.cos(a)*r,y,Math.sin(a)*r,.085);b.castShadow=false;b.userData.animated=true;
    lights.push({m,b,color:STRING[j%5],y});
  }
  lights.sort((a,b)=>a.y-b.y);
  const starMat=own(new THREE.MeshStandardMaterial({color:0x8d7a62,roughness:.4,metalness:.3}));
  const st=star(g,starMat,0,3.62*sc,0,.36);st.userData.animated=true;
  const starGlow=glow(g,0xffd27a,0,3.62*sc,.1,3.2,0);
  [[-.75,.5,.44,0xb4284a],[.7,.45,.36,0x2d776c],[.1,.78,.3,0xc9973f]].forEach(([x,z,s,col],i)=>present(g,x,s*.37,z,s,col,0xffd48d).rotation.y=i*.5);
  return {hook:[0,1.55,.62],badge:[0,3.62*sc+.75,0],lights,st,starMat,starGlow,set(){}};
}
function snowman(g){
  ball(g,0xeef4fb,0,.4,0,.44,.4,.44);ball(g,0xf4f8fc,0,.96,0,.31);ball(g,0xf8fbff,0,1.38,0,.23);
  cone(g,0xf08a3c,0,1.38,.27,.05,.22,6).rotation.x=Math.PI/2;
  for(const s of [-1,1])ball(g,0x2a2433,s*.08,1.44,.2,.032);
  for(const yy of [.86,1.0,1.14])ball(g,0x2a2433,0,yy,.3,.03);
  cylinder(g,0x2a2433,0,1.6,0,.21,.03);cylinder(g,0x2a2433,0,1.74,0,.15,.26);
  cylinder(g,0xc8384a,0,1.17,0,.27,.09);
}
function pond(g){
  const ice=cylinder(g,mat(0xb9dcf5,.6),0,.04,0,.95,.06,24);ice.scale.z*=sz/sx;
  const lip=ring(g,0xeef4fb,0,.06,0,.97,.09);lip.rotation.x=Math.PI/2;lip.scale.y*=sz/sx;
  for(const [x,z] of [[-.3,.1],[.25,-.2]])box(g,0xe8f4ff,x,.08,z,.4,.01,.03).rotation.y=x*3;
  ball(g,0xeef4fb,.75,.15,.5,.28,.18,.24);
}
function hedge(a,b){
  const A=cellPos(a),B=cellPos(b),m=A.clone().lerp(B,.5),row=A.z===B.z;
  const len=(row?sz:sx)*.84,g=group(town,m.x,0,m.z);
  if(!row)g.rotation.y=Math.PI/2;
  box(g,0x22574a,0,.34*k,0,.34*k,.68*k,len);
  box(g,0xe6f0f8,0,.7*k,0,.4*k,.1*k,len*1.02);
  for(let j=0;j<3;j++)pine(g,0,.55*k,(j-1)*len*.33,.4*k,false,a+j);
}

// ---------- 搭街景 ----------
function buildTown(){
  const rnd=random(700+index*131), W=level.w*sx, D=level.h*sz;
  box(town,0x56607f,0,.01,0,W+.7,.05,D+.7);
  box(town,0xe9f1fa,0,.045,-D/2-.42,W+1,.08,.2);box(town,0xe9f1fa,0,.045,D/2+.42,W+1,.08,.2);
  cells=[];
  for(let i=0;i<level.N;i++){
    const p=cellPos(i), kind=level.kind[i];
    if(kind!=='rock'){
      const pad=box(town,[0x7c87a6,0x8590ae,0x76819f][(i+((i/level.w)|0))%3],p.x,.06,p.z,sx*.8,.05,sz*.74);
      pad.rotation.y=(rnd()-.5)*.05;pad.castShadow=false;
    }
    const g=group(town,p.x,.08,p.z);g.scale.setScalar(k);
    let view;
    if(kind==='pole')view=lampPost(g);
    else if(kind==='start')view=powerBox(g);
    else if(kind==='house')view=houseCell(g,level.houses.indexOf(i)+index);
    else if(kind==='tree')view=treeCell(g);
    else{(i+index)%2?pond(g):snowman(g);view={set(){}};}
    view.kind=kind;view.g=g;view.pos=p;
    if(kind==='pole'||kind==='house'){view.pool=pool(p.x,p.z,Math.min(sx,sz)*1.25,kind==='house'?0xffa24a:0xffb868);}
    cells.push(view);
  }
  for(const key of level.walls){const [a,b]=key.split('-').map(Number);hedge(a,b);}
  // 后排一整条街：结尾整条街一起亮
  backRow=[];
  backZ=-D/2-2.6;backSpan=Math.max(W+3,12);const span=backSpan;
  // 雪地只铺到远山为止，再往后就是夜空（通关时烟花在夜空里放）
  {const far=backZ-7.5,near=D/2+30;box(town,0xc7d4ea,0,-.3,(far+near)/2,80,.6,near-far);}
  for(let j=0;j<6;j++){
    const x=(j-2.5)*span/5.6, c=chalet(town,x,0,backZ-(j%2)*.7,{w:2.3,d:1.9,h:1.75,wall:WALLS[(j+index+2)%WALLS.length],roof:ROOFS[(j+index+3)%ROOFS.length],lit:false,twist:(rnd()-.5)*.14});
    owned.push(c.windowMat);backRow.push({c,on:false,person:villager(c.house,.95,1.9/2+.6,COATS[(j+3)%COATS.length])});
    pine(town,x+span/11.2,0,backZ-1.6,.55+rnd()*.3,false,j);
  }
  for(let j=0;j<8;j++){const x=(j-3.5)*span/3.2;ball(town,0x5a6694,x,-.8,backZ-6-rnd()*2,4.2,1.6,2.6);pine(town,x,0,backZ-4.2-rnd(),.6+rnd()*.5,false,j+40);}
  const moon=ball(town,bright(0xeef0ff),-W*.32,6.5,backZ-9,.75);moon.castShadow=false;
  glow(town,0xb8c6ff,-W*.32,6.5,backZ-8.8,4.5,.45);
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const z=-D/2+j*D/3.2+rnd()*.6;
    pine(town,side*(W/2+1.1+rnd()*.7),0,z,.55+rnd()*.35,false,j*3+side);
    ball(town,0xe6eef8,side*(W/2+.8),.05,z+.8,.5,.14,.35);
  }
  present(town,-W/2-.4,.25,D/2+1.2,.62,0xb4284a);present(town,-W/2+.35,.2,D/2+1.45,.46,0x2d776c);
  present(town,W/2+.3,.22,D/2+1.3,.52,0xc9973f);
  for(let j=0;j<30;j++){const x=(rnd()-.5)*(W+5),z=D/2+.8+rnd()*3;ball(town,0xe9f1fa,x,.04,z,.12+rnd()*.25,.05,.1+rnd()*.15);}
}

function computeHooks(){
  town.updateMatrixWorld(true);
  coords=cells.map(c=>c.hook?c.g.localToWorld(v3.set(...c.hook).clone()):null);
  cells.forEach(c=>{if(c.badge)c.badgeAt=c.g.localToWorld(new THREE.Vector3(...c.badge));});
}
function buildTargets(){
  nodes=[];badges=[];
  const frag=document.createDocumentFragment();
  cells.forEach((c,i)=>{
    if(!coords[i])return;
    const marker=new THREE.Sprite(own(new THREE.SpriteMaterial({map:ringTex,color:0xffffff,transparent:true,opacity:.6,depthTest:false,depthWrite:false})));
    marker.renderOrder=20;marker.position.copy(coords[i]);town.add(marker);c.marker=marker;
    const btn=document.createElement('button');btn.type='button';btn.className='peg';btn.dataset.peg=String(i);
    btn.setAttribute('aria-label',c.kind==='start'?'配电箱':c.kind==='tree'?'圣诞树':c.kind==='house'?(level.houses.indexOf(i)+1)+' 号小屋':'路灯挂钩');
    btn.onclick=e=>{if(e.detail===0){audio.start();put(i);}};
    frag.append(btn);nodes[i]=btn;
    if(c.kind==='house'||c.kind==='start'||c.kind==='tree'){
      const b=document.createElement('div');b.className='badge'+(c.kind==='house'?'':' src');
      b.textContent=c.kind==='house'?String(level.houses.indexOf(i)+1):c.kind==='start'?'电源':'终点';
      frag.append(b);badges.push({b,i});
    }
  });
  list.replaceChildren(frag);
}

// ---------- 灯串 ----------
function segColor(i){let n=0;for(let j=0;j<i;j++)if(level.kind[state.path[j]]==='house')n++;return n%STRING.length;}
function makeSeg(i){
  const a=coords[state.path[i-1]],b=coords[state.path[i]],dist=a.distanceTo(b),sag=.16+dist*.11;
  const mid=a.clone().lerp(b,.5);mid.y-=sag*2;
  const curve=new THREE.QuadraticBezierCurve3(a.clone(),mid,b.clone());
  const g=group(wires),geo=new THREE.TubeGeometry(curve,22,.028+.012*k,5,false);
  const tube=new THREE.Mesh(geo,wireMat);tube.castShadow=false;g.add(tube);
  geo.setDrawRange(0,0);
  const color=segColor(i),n=Math.max(2,Math.round(dist/.58)),bulbs=[];
  for(let j=0;j<n;j++){
    const t=(j+.5)/n,p=curve.getPoint(t),bg=group(g,p.x,p.y,p.z);
    cylinder(bg,socketMat,0,-.05*k,0,.04*k,.09*k,6).castShadow=false;
    const bulb=ball(bg,bulbMats[color],0,-.15*k,0,.06*k,.095*k,.06*k);bulb.castShadow=false;
    const gl=glow(bg,STRING[color],0,-.15*k,0,.62*k+.1,.55);
    bg.scale.setScalar(.001);bulbs.push({g:bg,t,gl});
  }
  return {g,geo,bulbs,born:performance.now(),a:state.path[i-1],b:state.path[i],flash:0};
}
function syncWire(){
  let keep=0;
  while(keep<segs.length&&keep<state.path.length-1&&segs[keep].a===state.path[keep]&&segs[keep].b===state.path[keep+1])keep++;
  for(const s of segs.splice(keep)){s.geo.dispose();s.g.traverse(o=>{if(o.isSprite)o.material.dispose();});s.g.removeFromParent();}
  for(let i=keep+1;i<state.path.length;i++)segs.push(makeSeg(i));
}

// ---------- 冷→暖 ----------
const COLD={sky:new THREE.Color(0x6f8fe0),ground:new THREE.Color(0x272a56),key:new THREE.Color(0xa9bfff),rim:new THREE.Color(0x6f8cff)};
const WARM={sky:new THREE.Color(0xffc796),ground:new THREE.Color(0x553250),key:new THREE.Color(0xffcf9a),rim:new THREE.Color(0xff9f7a)};
const css=(a,b,t)=>{const c=new THREE.Color(a).lerp(new THREE.Color(b),t);return '#'+c.getHexString();};
function applyWarm(w){
  hemi.color.copy(COLD.sky).lerp(WARM.sky,w);hemi.groundColor.copy(COLD.ground).lerp(WARM.ground,w);hemi.intensity=mix(.5,.62,w);
  key.color.copy(COLD.key).lerp(WARM.key,w);key.intensity=mix(.62,.86,w);
  rim.color.copy(COLD.rim).lerp(WARM.rim,w);
  renderer.toneMappingExposure=mix(.92,.97,w);
  shell.style.background='radial-gradient(ellipse at 50% 28%,'+css(0x34477e,0x8a5a6e,w)+' 0%,'+css(0x1a2346,0x3e2742,w)+' 46%,'+css(0x0a0f22,0x1c1124,w)+' 100%)';
}

// ---------- 视角 ----------
function fit(){
  const W=world.clientWidth,H=world.clientHeight;
  if(!W||!H||!level)return;
  const aspect=W/H,bx=level.w*sx/2+.45,bz=level.h*sz/2+.45,top=2.9*k;
  camera.updateMatrixWorld();
  let x1=0,y0=1e9,y1=-1e9;
  for(const X of [-bx,bx])for(const Y of [0,top])for(const Z of [-bz,bz]){
    v3.set(X,Y,Z).applyMatrix4(camera.matrixWorldInverse);
    x1=Math.max(x1,Math.abs(v3.x));y0=Math.min(y0,v3.y);y1=Math.max(y1,v3.y);
  }
  let hw=x1*1.03,hh=(y1-y0)/2*1.03;const cy=(y0+y1)/2;
  if(hw/hh>aspect)hh=hw/aspect;else hw=hh*aspect;
  Object.assign(camera,{left:-hw,right:hw,top:cy+hh,bottom:cy-hh});
  camera.updateProjectionMatrix();
  renderer.setSize(W,H,false);
  {const pr=renderer.getPixelRatio();post.setSize(Math.round(W*pr),Math.round(H*pr));}
  projectTargets();
}
const toScreen=p=>{v3.copy(p).project(camera);return [(v3.x+1)*world.clientWidth/2,(1-v3.y)*world.clientHeight/2];};
function projectTargets(){
  let minGap=1e9;
  coords.forEach((p,i)=>{
    if(!p)return;
    const [x,y]=toScreen(p);nodes[i].style.transform='translate('+x+'px,'+y+'px)';nodes[i].tile=[x,y];
  });
  coords.forEach((p,i)=>{if(!p)return;for(const j of [i+1,i+level.w]){if(j<level.N&&coords[j]&&(j===i+level.w||(j%level.w)!==0)){const [a,b]=nodes[i].tile,[c,d]=nodes[j].tile;minGap=Math.min(minGap,Math.hypot(a-c,b-d));}}});
  pickRadius=clamp(minGap*.52,18,46);
  for(const {b,i} of badges){const [x,y]=toScreen(cells[i].badgeAt);b.style.left=x+'px';b.style.top=y+'px';}
}

// ---------- 界面 ----------
function say(text){$('toast').textContent=text;$('toast').classList.add('show');toastUntil=performance.now()+1500;}
function paint(){
  pathSet=new Set(state.path);
  const houses=litHouses(level,state),left=level.free-state.path.length,nh=nextHouse(level,state);
  $('count').textContent=state.path.length+'/'+level.free;
  $('meter').style.transform='scaleX('+state.path.length/level.free+')';
  $('line').textContent=houses+'/'+level.houses.length;
  $('undo').disabled=state.path.length===1||state.won;$('restart').disabled=state.won;$('hintbtn').disabled=state.won;
  $('hint').hidden=!(index<2&&state.path.length===1&&!best[index]);
  $('note').textContent=state.won?'整条街都亮了':left===1?'最后一步：接上圣诞树':nh!==undefined
    ?'下一站 '+(houses+1)+' 号小屋 · 还有 '+left+' 处没挂灯'
    :'小屋都亮了 · 挂满剩下 '+(left-1)+' 处，再接圣诞树';
  cells.forEach((c,i)=>{const on=pathSet.has(i);if(c.on!==on){c.on=on;c.set(on);c.litAt=performance.now();}});
  for(const {b,i} of badges){
    if(cells[i].kind!=='house')continue;
    b.className='badge'+(pathSet.has(i)?' done':i===nh?' next':'');
  }
  legal=new Set();
  if(!state.won)for(const j of level.neighbors[state.path.at(-1)]){const ev=grow(level,state,j).event;if(ev==='wire'||ev==='house'||ev==='win')legal.add(j);}
  syncWire();
}
function nope(ev){
  const now=performance.now();if(now-lastNope<420)return;lastNope=now;
  audio.sfx.nope();
  const msg={blocked:'树篱挡住了，绕过去',order:'先接 '+(litHouses(level,state)+1)+' 号小屋',
    early:'还有 '+(level.free-state.path.length-1)+' 处没挂灯，最后再接圣诞树',repeat:'这里已经挂过灯了'}[ev];
  if(msg)say(msg);
}
function put(i){
  if(!modal.hidden||state.won||i<0)return;
  const u=grow(level,state,i);
  if(u.event==='idle')return;
  if(u.state===state){nope(u.event);return;}
  state=u.state;
  if(!startedAt)startedAt=performance.now();
  if(u.event==='undo'){audio.sfx.back();paint();return;}
  const n=state.path.length-2,p=coords[i];
  bell(JINGLE[n%JINGLE.length]);
  if(n%4===0)audio.tone(hz(BASS[(n/4|0)%4]),.9,{type:'sine',vol:.05});
  paint();
  const col=STRING[segColor(state.path.length-1)];
  fire.burst(p.x,p.y,p.z,7,col,.4);
  if(u.event==='house'){
    doorbell(.16);
    fire.burst(p.x,p.y+.2,p.z,26,0xffd28a,.75);
    cells[i].person.born=performance.now();
    say(['亮了！','有人出来看灯啦','好暖和','又一家亮了'][litHouses(level,state)%4]);
  }
  if(u.event==='win')celebrate();
}
// 雪橇：通关动画里从月亮前飞过
function makeSleigh(){
  const g=group(town);
  box(g,0xc8303f,0,.38,0,1.0,.36,.56);box(g,0xa82434,-.42,.66,0,.18,.4,.56);
  box(g,0xf2c14e,0,.58,.29,1.0,.05,.03);box(g,0xf2c14e,0,.58,-.29,1.0,.05,.03);
  for(const s of [-.24,.24]){box(g,0xf2c14e,0,.08,s,1.25,.05,.05);box(g,0xf2c14e,.64,.2,s,.05,.24,.05);for(const x of [-.3,.3])box(g,0xf2c14e,x,.16,s,.04,.16,.04);}
  ball(g,0x8a5a32,-.25,.8,0,.26,.24,.24);
  cone(g,0xd8394a,.12,.84,0,.22,.56,10);ball(g,0xffffff,.12,.6,0,.25,.06,.25);
  ball(g,0xf3cfb0,.12,1.16,0,.14);ball(g,0xffffff,.2,1.07,0,.11,.12,.1);
  cone(g,0xd8394a,.1,1.34,0,.13,.26,8);ball(g,0xffffff,.06,1.48,0,.05);
  for(const [x,n] of [[1.35,0],[2.15,1]]){
    box(g,0x8a5a3a,x,.62,0,.56,.24,.2);
    for(const lx of [-.2,.2])for(const lz of [-.07,.07])box(g,0x6b432c,x+lx,.38,lz,.05,.32,.05);
    box(g,0x8a5a3a,x+.3,.82,0,.1,.26,.1);ball(g,0x8a5a3a,x+.38,.98,0,.11,.09,.09);
    ball(g,n===1?bright(0xff3b3b):0x2a1a12,x+.5,.96,0,.045);
    if(n===1)glow(g,0xff4a4a,x+.52,.96,.02,.5,.85);
    for(const s of [-1,1]){box(g,0xd9c19a,x+.34,1.12,s*.06,.03,.16,.03);box(g,0xd9c19a,x+.38,1.18,s*.09,.1,.03,.03);}
  }
  box(g,0xf2c14e,1.05,.7,0,.9,.03,.03);
  animated(g);g.traverse(o=>{o.castShadow=false;});
  g.scale.setScalar(1.1);g.visible=false;return g;
}
// 镜头：先推近圣诞树，再拉远抬头看天空（烟花和雪橇）
function planFinale(){
  camera.position.copy(CAM0);camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
  const cy=(camera.top+camera.bottom)/2,hh=(camera.top-camera.bottom)/2;
  const t=cells[level.end].st.getWorldPosition(new THREE.Vector3());t.y*=.55;t.applyMatrix4(camera.matrixWorldInverse);
  const sky=new THREE.Vector3(0,5.2,backZ-3).applyMatrix4(camera.matrixWorldInverse);
  const zoomWide=.9;
  finaleCam={S:right.multiplyScalar(t.x*.85).add(up.clone().multiplyScalar((t.y-cy)*.85)),
    W:up.multiplyScalar(Math.max(0,sky.y-cy-.5*hh/zoomWide)),zoomIn:1.5,zoomWide};
}
function celebrate(){
  finishedAt=performance.now();winStart=finishedAt;winAt=winStart+6400;fwNext=0;
  planFinale();list.classList.add('finale');
  $('finale-title').textContent=index===levels.length-1?'圣诞大道全亮啦！':'整条街亮啦！';
  // 烟花升空时，完整唱一句 Jingle bells, jingle bells, jingle all the way
  const beat=.2,t0=2.95;
  [[76,0],[76,1],[76,2],[76,4],[76,5],[76,6],[76,8],[79,9],[72,10],[74,11.5],[76,12]].forEach(([n,b])=>bell(n,t0+b*beat,.85));
  [[48,0],[48,4],[48,8],[43,10],[48,12]].forEach(([n,b])=>audio.tone(hz(n),.8,{type:'sine',vol:.06,at:t0+b*beat}));
  for(let i=0;i<18;i++)audio.tone(2300+Math.random()*1900,.07,{type:'triangle',vol:.022,at:3.2+i*.13});
  best[index]=Math.max(best[index],score(level,state));persist(saveKey,best);
  // 收尾乐句：树灯从下往上亮，唱完最后一句
  [[79,.75],[79,.95],[77,1.15],[74,1.35],[72,1.7]].forEach(([n,at])=>bell(n,at,.9));
  [60,64,67,72,76].forEach((n,j)=>bell(n,2.05+j*.03,.7));
  setTimeout(()=>{if(state.won)audio.sfx.cheer(true);},2100);
}

// ---------- 关卡 ----------
function clearTown(){
  if(!town)return;
  for(const s of segs){s.geo.dispose();}
  segs=[];
  disposeGroup(town);
  for(const m of owned)m.dispose();
  owned=[];
}
function loadLevel(n){
  clearTown();
  index=n;level=levels[n];state=begin(level);drag=null;lastPick=-1;winAt=0;winStart=0;startedAt=0;finishedAt=0;hintCell=-1;warm=0;warmShown=-1;
  fire.clear();fw.clear();modal.hidden=true;$('toast').classList.remove('show');
  finaleCam=null;sleigh=null;fwNext=0;$('finale').hidden=true;list.classList.remove('finale');
  camera.position.copy(CAM0);camera.zoom=1;camera.updateProjectionMatrix();
  $('mapname').textContent=(n+1)+' / '+levels.length+' · '+level.name;
  sx=Math.min(2.5,12/level.w);sz=Math.min(2.9,14.4/level.h);k=Math.min(sx,sz)/2.15;
  town=group(scene);buildTown();computeHooks();batchStatic(town);
  wires=group(town);
  ignition=glow(town,0xfff0c0,0,0,0,1.6,0);
  buildTargets();paint();fit();applyWarm(0);
  renderer.shadowMap.needsUpdate=true;
}
function allowed(i){return i===0||best[i-1]>0;}
function options(){
  const host=$('levels');host.replaceChildren();
  levels.forEach((entry,i)=>{
    const button=document.createElement('button');button.className='btn';button.type='button';button.disabled=!allowed(i);
    button.textContent=(i+1)+' · '+entry.name;
    const small=document.createElement('small');small.textContent=allowed(i)?stars(best[i]):'待解锁';button.append(small);
    button.onclick=()=>{audio.start();audio.sfx.tap();loadLevel(i);};host.append(button);
  });
}
function openDialog(mode){
  modalMode=mode;modal.hidden=false;$('levels').hidden=mode!=='map';
  $('result-stars').hidden=mode==='map';$('modal-alt').hidden=mode==='map';
  if(mode==='map'){
    $('result-title').textContent='选择雪街';
    $('result-sub').textContent='点亮一条街，解锁下一条。';
    $('modal-main').textContent='继续';
    options();
  }else{
    const n=score(level,state),secs=Math.max(1,Math.round((finishedAt-startedAt)/1000));
    $('result-title').textContent=index===levels.length-1?'圣诞大道全亮了！':'整条街都亮了';
    $('result-stars').textContent=stars(n);
    $('result-sub').textContent='一笔挂了 '+level.free+' 处彩灯，点亮 '+level.houses.length+' 户人家 · 用时 '+secs+' 秒。'+(state.hints?'用了 '+state.hints+' 次提示，不看提示能拿三星。':'没看提示，满分！');
    $('modal-main').textContent=index+1<levels.length?'下一条街':'选择雪街';
  }
  $('modal-main').focus({preventScroll:true});
}
function pick(x,y){
  let nearest=-1,bestD=pickRadius*pickRadius;
  nodes.forEach((elt,i)=>{if(!elt)return;const [a,b]=elt.tile,d=(a-x)**2+(b-y)**2;if(d<bestD){nearest=i;bestD=d;}});
  return nearest;
}
function locate(e){const r=world.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
world.onpointerdown=e=>{
  if(e.button!==0||!modal.hidden||drag!==null)return;
  audio.start();
  if(state.won){if(winAt){winAt=0;openDialog('win');}return;}
  drag=e.pointerId;world.setPointerCapture(e.pointerId);
  lastXY=locate(e);
  const i=pick(...lastXY);lastPick=i;
  if(i<0||i===state.path.at(-1))return;
  if(pathSet.has(i)){state=trimTo(level,state,i);audio.sfx.back();paint();return;}
  put(i);
};
world.onpointermove=e=>{
  if(e.pointerId!==drag||state.won)return;
  const [x,y]=locate(e),[px,py]=lastXY;lastXY=[x,y];
  const steps=Math.max(1,Math.ceil(Math.hypot(x-px,y-py)/7));
  for(let s=1;s<=steps&&!state.won;s++){
    const i=pick(px+(x-px)*s/steps,py+(y-py)*s/steps);
    if(i<0||i===lastPick)continue;
    lastPick=i;put(i);
  }
};
function endDrag(e){if(e.pointerId===drag){drag=null;lastPick=-1;}}
world.onpointerup=endDrag;world.onpointercancel=endDrag;world.onlostpointercapture=endDrag;
window.addEventListener('blur',()=>{drag=null;lastPick=-1;});
$('undo').onclick=()=>{audio.start();audio.sfx.back();state=undo(level,state);paint();};
$('restart').onclick=()=>{audio.start();audio.sfx.back();state=begin(level);startedAt=0;paint();};
$('hintbtn').onclick=()=>{
  if(state.won||!modal.hidden)return;
  audio.start();
  const h=hint(level,state);
  if(h.keep<state.path.length){state={...state,path:state.path.slice(0,h.keep)};say('从这里换个方向');}
  else say('试试闪金光的挂钩');
  state={...state,hints:state.hints+1};
  hintCell=h.next;hintUntil=performance.now()+2600;
  audio.sfx.perfect();paint();
};
$('select').onclick=()=>{audio.start();audio.sfx.tap();openDialog('map');};
$('modal-alt').onclick=()=>{audio.sfx.tap();loadLevel(index);};
$('modal-main').onclick=()=>{
  audio.sfx.tap();
  if(modalMode==='map'){modal.hidden=true;return;}
  if(index+1<levels.length)loadLevel(index+1);else openDialog('map');
};
new ResizeObserver(fit).observe(world);
loadLevel(0);

// ---------- 每帧 ----------
const backOut=t=>{const c=1.9;return 1+(c+1)*(t-1)**3+c*(t-1)**2;};
function tick(now){
  const dt=Math.min(.05,(now-(lastTime||now))/1000);lastTime=now;
  flakes(now/1000);fire.step(dt);fw.step(dt);
  const fin=state.won?now-winStart:0, party=state.won&&fin>2000;
  // 灯串长出来、灯泡一颗颗弹出
  segs.forEach((s,si)=>{
    const p=clamp((now-s.born)/170,0,1);
    if(p<1||s.geo.drawRange.count!==Infinity){const total=s.geo.index.count;s.geo.setDrawRange(0,p>=1?Infinity:Math.floor(p*total/3)*3);}
    for(const b of s.bulbs){
      const q=clamp((now-s.born-b.t*170)/220,0,1);
      let sc=q<=0?.001:q<1?backOut(q):1;
      if(state.won){const f=(now-winStart)/900*(state.path.length-1)-si;if(f>0&&f<1.6)sc*=1+.7*Math.sin(f/1.6*Math.PI);}
      b.g.scale.setScalar(Math.max(.001,sc));
    }
  });
  // 挂钩指示
  const head=state.path.at(-1),nh=nextHouse(level,state),pulse=Math.sin(now*.008);
  cells.forEach((c,i)=>{
    const m=c.marker;if(!m)return;
    if(state.won||(pathSet.has(i)&&i!==head)){m.visible=false;return;}
    m.visible=true;
    const hinted=i===hintCell&&now<hintUntil;
    let color=0xe4ecff,size=.42,op=.5;
    if(i===head){color=0xfff2c0;size=.78+.08*pulse;op=1;}
    else if(hinted){color=0xffcf5a;size=1.05+.2*Math.abs(Math.sin(now*.012));op=1;}
    else if(legal.has(i)){color=c.kind==='house'?0xffd36a:c.kind==='tree'?0xffe08a:0xffffff;size=.66+.07*pulse;op=.95;}
    else if(c.kind==='house'&&i===nh){color=0xffd36a;size=.55;op=.8;}
    else if(c.kind==='tree'){color=0xffe08a;size=.5;op=.7;}
    m.material.color.setHex(color);m.material.opacity=op;m.scale.setScalar(size*k*1.1);
  });
  // 灯池、蝴蝶结、出门看灯的人
  cells.forEach(c=>{
    if(c.pool){const target=c.on?(c.kind==='house'?.85:.7):0;c.pool.material.opacity+=(target-c.pool.material.opacity)*Math.min(1,dt*6);}
    if(c.bow){const t=c.on?1:.001;c.bow.scale.setScalar(Math.max(.001,c.bow.scale.x+(t-c.bow.scale.x)*Math.min(1,dt*10)));}
    if(c.person){
      const target=c.on?1:.001,g=c.person.g;
      if(c.on&&c.person.born){const q=clamp((now-c.person.born-250)/420,0,1);g.scale.setScalar(Math.max(.001,q<1?backOut(q):1));}
      else g.scale.setScalar(Math.max(.001,g.scale.x+(target-g.scale.x)*Math.min(1,dt*10)));
      c.person.arm.rotation.z=c.on?-2.2+Math.sin(now*(party?.024:.012)+c.pos.x)*.55:0;
      g.position.y=party&&c.on?Math.abs(Math.sin(now*.011+c.pos.x*1.7))*.5:0;
    }
  });
  // 通关时后排每户也有人出来，一起蹦
  backRow.forEach((b,j)=>{
    const g=b.person.g,target=state.won&&b.on?.8:.001;
    g.scale.setScalar(Math.max(.001,g.scale.x+(target-g.scale.x)*Math.min(1,dt*8)));
    g.position.y=party?Math.abs(Math.sin(now*.011+j*1.3))*.55:0;
    b.person.arm.rotation.z=state.won?-2.2+Math.sin(now*.024+j)*.55:0;
  });
  if(state.won&&finaleCam){
    // 镜头：推近圣诞树 → 拉远看天空
    const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),a=ease((fin-900)/1100),b=ease((fin-2700)/1200);
    camera.position.copy(CAM0).addScaledVector(finaleCam.S,a*(1-b)).addScaledVector(finaleCam.W,b);
    camera.zoom=mix(mix(1,finaleCam.zoomIn,a),finaleCam.zoomWide,b);camera.updateProjectionMatrix();
    // 烟花
    while(fwNext<FIREWORKS.length&&fin>FIREWORKS[fwNext]){
      const side=fwNext%2?1:-1;
      fw.launch(side*(.15+Math.random()*.35)*backSpan,backZ-3-Math.random()*2,4.8+Math.random()*1.6,STRING[fwNext%5]);fwNext++;
    }
    // 雪橇从左飞到右，撒金粉
    const q=(fin-3100)/2800;
    if(q>0&&q<1){
      if(!sleigh)sleigh=makeSleigh();
      const L=backSpan*.55+3;sleigh.visible=true;
      sleigh.position.set(mix(-L,L,q),4.3+Math.sin(q*Math.PI)*1.1+Math.sin(now*.012)*.07,backZ-2.5);
      sleigh.rotation.z=Math.cos(q*Math.PI)*.16;
      if(Math.random()<.8)fire.burst(sleigh.position.x-.7,sleigh.position.y+.35,sleigh.position.z,1,[0xffd27a,0xfff1c8,0xff8ad8][(now|0)%3],.12);
    }else if(sleigh)sleigh.visible=false;
    $('finale').hidden=fin<2100;
  }
  // 冷→暖
  let target=.68*(state.path.length-1)/Math.max(1,level.free-1);
  const phase=state.won?now-winStart:0;
  if(state.won)target=phase>1900?1:.75;
  warm+=(target-warm)*Math.min(1,dt*(state.won?2.2:3));
  if(Math.abs(warm-warmShown)>.004){warmShown=warm;applyWarm(warm);}
  backRow.forEach((b,j)=>{const on=state.won?phase>2050+j*130:warm>.12+j*.1;if(on!==b.on){b.on=on;b.c.light(on);}});
  // 通关：电流跑一遍 → 树灯从下往上亮 → 星星炸开
  const tree=cells[level.end];
  if(state.won){
    const f=clamp(phase/900,0,.9999)*(state.path.length-1),j=Math.floor(f);
    ignition.visible=phase<950;
    if(ignition.visible){ignition.position.copy(coords[state.path[j]]).lerp(coords[state.path[Math.min(j+1,state.path.length-1)]],f-j);ignition.material.opacity=.95;}
    tree.lights.forEach((l,n)=>{
      const on=phase>900+n*(1050/tree.lights.length);
      if(on&&!l.on){l.on=true;l.m.color.setHex(l.color).multiplyScalar(HDR);l.b.scale.setScalar(.085*1.8);fire.burst(...l.b.getWorldPosition(v3).toArray(),2,l.color,.25);}
      if(l.on)l.b.scale.setScalar(Math.max(.085,l.b.scale.x-dt*.25));
    });
    if(phase>2000&&!tree.starLit){
      tree.starLit=true;tree.starMat.color.setHex(0xffd65a);tree.starMat.emissive.setHex(0xffb020);tree.starMat.emissiveIntensity=1.4;
      const s=tree.st.getWorldPosition(v3);
      fire.burst(s.x,s.y,s.z,60,0xffe39a,1.3);fire.burst(s.x,s.y,s.z,30,0xff6a7a,1);
      cells.forEach(c=>{if(c.kind==='house')fire.burst(c.pos.x,1.6*k,c.pos.z,14,0xffd28a,.8);});
    }
    if(tree.starLit){tree.st.rotation.y+=dt*1.2;tree.starGlow.material.opacity=Math.min(.95,tree.starGlow.material.opacity+dt*2);const s=1+.08*Math.sin(now*.006);tree.starGlow.scale.set(3.2*s,3.2*s,1);}
  }else if(tree){
    ignition.visible=false;
    if(tree.starLit){tree.starLit=false;tree.starMat.color.setHex(0x8d7a62);tree.starMat.emissiveIntensity=0;tree.starGlow.material.opacity=0;tree.lights.forEach(l=>{l.on=false;l.m.color.setHex(0x4a3a48);});}
  }
  if(winAt&&now>winAt){winAt=0;openDialog('win');}
  if(toastUntil&&now>toastUntil){$('toast').classList.remove('show');toastUntil=0;}
  post.render(scene,camera,dt);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
// 调试/自动测试用：?dev 时暴露
if(new URLSearchParams(location.search).has('dev'))window.__lights={post,get level(){return level;},get state(){return state;},put,loadLevel,levels,get tiles(){return nodes.map((n,i)=>n?{i,x:n.tile[0],y:n.tile[1]}:null).filter(Boolean);}};

// 烟囱投递员 v4 —— 一局飞到底，越飞越难
// 小狐狸驾着雪橇沿弯弯的雪街一直飞，越飞越快。左边的烟囱投左边，右边的投右边；
// 光圈缩到烟囱口时投 = 完美。送到的人家亮灯、冒烟、小孩跑出来挥手；投偏了礼物从屋顶弹飞。
// 火烟囱别投；道具气球投中拿道具；每局 3 个小任务。心掉光就结束，得分和任务奖励变成金币。
import {THREE,$,stage,group,box,ball,cone,cylinder,ring,rod,star,glow,pine,present,chalet,bright,mat,snow,sparks,random,winterAudio,stored,persist,clamp,mix,disposeGroup,batchStatic} from './winter.mjs';
import {begin,advance,toss,candidate,grade,fever,curveX,curveSlope,settle,stats,cleanProfile,buyUpgrade,useSled,powered,SLEDS,UPGRADES,POWERS,FLIGHT} from './rules.mjs';
import {createPost} from './post.mjs';

const SAVE='chimney-post-endless-v1';  // 存档沿用 v3，金币和升级不丢
let profile=cleanProfile(stored(SAVE,null));
const save=()=>persist(SAVE,profile);
const world=$('world'),modal=$('modal'),pops=$('pops'),note=$('note'),shell=document.querySelector('.game');
let setup;
try{setup=stage($('canvas'),{night:true,fog:[0x463c74,24,92],shadows:false});}catch{$('error').hidden=false;throw Error('WebGL 2 is unavailable');}
const {scene,renderer}=setup;
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
// 夜色：压暗环境光，让窗户和彩灯成为主角
for(const o of scene.children){if(o.isHemisphereLight){o.intensity=.72;o.color.setHex(0x9fb6ff);o.groundColor.setHex(0x2c2450);}else if(o.isDirectionalLight)o.intensity*=.5;}
const post=createPost(renderer,{strength:.85});
const camera=new THREE.PerspectiveCamera(70,1,.2,180);
const flakes=snow(scene,280,61,[30,16,64],.085);
const flakePoints=scene.children.find(o=>o.isPoints);
const fire=sparks(scene,0xffcf84,320);
{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.4,'rgba(255,255,255,.8)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
 fire.points.material.map=new THREE.CanvasTexture(c);fire.points.material.size=.24;fire.points.material.needsUpdate=true;}
const audio=winterAudio('chimney-post-muted-v1',$('sound'),true);

const AIR_Y=6.4, ROAD_X=3.15, DEPTH=2.6, CHUNK=40;
const PAL=[0xb85c72,0x6059a2,0x4da4a4,0xd49a77,0x399895,0x6b85c1,0xd28abc,0x967dcc,0xad7365,0x879cd4];
const COATS=[0xd23c4c,0x2f7d5b,0x3d6fb0,0xe0953a,0x8b4fa8,0xc8505f];
const GIFTS=[[0xe16770,0xffdd92],[0x2d8f83,0xfad183],[0x6558a7,0xf9cf8a],[0xd9a03f,0xfff0c8],[0x3d7fc4,0xffd1e0],[0xc8305a,0xb8ffd8]];
const SKINS={wood:[0xb84352,0xc2685d,0xe19a65,0],mint:[0x2fa58a,0x7ad9bf,0xeafff6,0],candy:[0xff6f9f,0xfff3f6,0xff3d62,0],gold:[0xd9a43a,0xf2c14e,0xfff0b0,.7]};
const SCALE=[72,74,76,79,81,84,86,88,91,93,96];
const hz=n=>440*2**((n-69)/12);
const v=(x,y,z)=>new THREE.Vector3(x,y,z), v3=new THREE.Vector3();

let state,houseViews=new Map(),balloonViews=new Map(),chunks=new Map(),tops=new Map(),flying=[],bounces=[];
let mode='home',modalMode='home',last=0,toastEnd=0,lean=0,shake=0,fovNow=70,milestone=250,overAt=0,lastSettle=null;
const camPos=new THREE.Vector3(),camLook=new THREE.Vector3();

// ---------- 夜空：渐变穹顶、闪烁星星、大月亮、北极光（跟着镜头走） ----------
const skyTime={value:0};
const sky=(()=>{
  const g=new THREE.Group();scene.add(g);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(150,40,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color(0x060a24)},mid:{value:new THREE.Color(0x232560)},band:{value:new THREE.Color(0x8a6aa8)},hor:{value:new THREE.Color(0x463c74)}},
    vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top,mid,band,hor;varying vec3 vP;void main(){float h=normalize(vP).y;vec3 c=mix(hor,band,smoothstep(-.02,.06,h));c=mix(c,mid,smoothstep(.06,.25,h));c=mix(c,top,smoothstep(.25,.75,h));gl_FragColor=vec4(c,1.);}'}));
  dome.renderOrder=-10;dome.frustumCulled=false;g.add(dome);
  // 星星
  const N=750,pos=new Float32Array(N*3),ph=new Float32Array(N),sz=new Float32Array(N),rnd=random(77);
  for(let i=0;i<N;i++){const y=.1+rnd()*.9,a=rnd()*6.283,r=Math.sqrt(1-y*y);pos.set([Math.cos(a)*r*140,y*140,Math.sin(a)*r*140],i*3);ph[i]=rnd();sz[i]=rnd()<.08?4.2:1.4+rnd()*2;}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(pos,3));sg.setAttribute('ph',new THREE.BufferAttribute(ph,1));sg.setAttribute('sz',new THREE.BufferAttribute(sz,1));
  const stars=new THREE.Points(sg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{time:skyTime,pr:{value:renderer.getPixelRatio()}},
    vertexShader:'attribute float ph;attribute float sz;uniform float time,pr;varying float a;void main(){a=.55+.45*sin(time*(1.2+ph*2.)+ph*6.28);gl_PointSize=sz*pr*(.75+.25*a);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float a;void main(){float r=length(gl_PointCoord-.5);float k=smoothstep(.5,0.,r);gl_FragColor=vec4(vec3(1.,.96,.88)*k*a*1.8,k*a);}'}));
  stars.frustumCulled=false;stars.renderOrder=-9;g.add(stars);
  // 月亮
  const mc=document.createElement('canvas');mc.width=mc.height=256;const m=mc.getContext('2d');
  const mg=m.createRadialGradient(110,105,10,128,128,118);mg.addColorStop(0,'#fffdf0');mg.addColorStop(.85,'#f3ead0');mg.addColorStop(1,'#e2d6b8');
  m.fillStyle=mg;m.beginPath();m.arc(128,128,118,0,7);m.fill();
  m.fillStyle='rgba(190,175,150,.35)';for(const [x,y,r] of [[90,100,22],[160,150,30],[120,185,14],[175,85,12],[70,160,10]]){m.beginPath();m.arc(x,y,r,0,7);m.fill();}
  const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(mc),fog:false,depthWrite:false}));
  moon.material.color.setScalar(1.6);moon.position.set(-22,26,-118);moon.scale.set(15,15,1);moon.renderOrder=-8;g.add(moon);
  const halo=glow(g,0xc9c2ff,-22,26,-117,50,.5);halo.material.fog=false;halo.renderOrder=-8;
  // 北极光：两条飘动的光带
  const aurora=[];
  for(const [x,y,z,seed,wid] of [[-10,27,-125,0,240],[30,22,-112,2.7,190]]){
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(wid,34,90,1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
      uniforms:{time:skyTime,seed:{value:seed}},
      vertexShader:'uniform float time,seed;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.z+=sin(p.x*.03+time*.22+seed)*16.+sin(p.x*.085-time*.35)*5.;p.y+=sin(p.x*.045+time*.28+seed)*3.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader:'uniform float time,seed;varying vec2 vUv;void main(){float x=vUv.x,y=vUv.y;float b=.5+.5*sin(x*42.+time*.8+seed*3.)*sin(x*11.-time*.45+seed);float fade=smoothstep(0.,.2,y)*(1.-smoothstep(.4,1.,y));float edge=smoothstep(0.,.15,x)*smoothstep(1.,.85,x);vec3 c=mix(vec3(.15,1.,.55),vec3(.55,.4,1.),smoothstep(.55,1.,y));float a=fade*edge*(.35+.65*b)*.85;gl_FragColor=vec4(c*1.7,a);}'}));
    mesh.position.set(x,y,z);mesh.rotation.x=.2;mesh.renderOrder=-7;mesh.frustumCulled=false;g.add(mesh);aurora.push(mesh);
  }
  return {g};
})();

// ---------- 弯道坐标 ----------
/** 沿街距离 s、横向偏移 lat（右为正）、高度 y → 世界坐标 */
function along(s,lat=0,y=0,out=new THREE.Vector3()){
  const x=curveX(state,s),sl=curveSlope(state,s),n=Math.hypot(1,sl);
  return out.set(x+lat/n,y,-s+lat*sl/n);
}
const yawAt=s=>-Math.atan(curveSlope(state,s));

// ---------- 雪橇和小狐狸 ----------
const brass=mat(0xefb162,.7), gold=bright(0xffe69c);
const skinMats=[0,1,2].map(()=>new THREE.MeshStandardMaterial({roughness:.6}));
let sled,rig,tail,scarf,head,deer=[];
function buildSled(){
  sled=group(scene);rig=group(sled);
  box(rig,skinMats[0],0,.05,.08,1.52,.28,2.23);
  box(rig,skinMats[1],0,.11,.6,1.42,.38,.97);
  box(rig,skinMats[2],0,.25,-.67,1.55,.105,.63);
  ball(rig,skinMats[0],0,.13,-.92,.72,.27,.49);
  for(const side of [-1,1]){
    box(rig,brass,side*.77,.24,.13,.094,.11,1.93);
    const runner=[v(side*.62,-.18,1.08),v(side*.62,-.44,.84),v(side*.62,-.44,-.63),v(side*.62,-.24,-1.18),v(side*.62,.16,-1.29)];
    for(let i=1;i<runner.length;i++)rod(rig,brass,runner[i-1],runner[i],.067);
    rod(rig,brass,v(side*.62,-.06,.57),v(side*.62,-.4,.57),.055);
    rod(rig,brass,v(side*.62,-.06,-.44),v(side*.62,-.4,-.44),.055);
    ball(rig,gold,side*.64,.27,-.85,.103);
  }
  const fox=group(rig,0,.28,-.25);
  const ochre=0xd4744a, ivory=0xffe6c7, ink=0x312643;
  ball(fox,ochre,0,.36,.08,.27,.39,.27);
  head=group(fox,0,.76,-.06);
  ball(head,ochre,0,.03,0,.3,.29,.275);
  for(const q of [-1,1]){
    const ear=cone(head,ochre,q*.19,.32,.01,.107,.32,3);ear.rotation.z=q*-.26;
    const inside=cone(head,0xf4a1a1,q*.194,.304,-.05,.059,.185,3);inside.rotation.z=q*-.25;
    ball(head,ivory,q*.126,-.016,-.168,.151,.129,.141);
    ball(head,ink,q*.13,.064,-.217,.038,.058,.036);
    ball(head,0xfffaf0,q*.13+.012,.081,-.247,.012);
  }
  ball(head,ink,0,-.031,-.286,.048,.034,.036);
  cone(head,0xd8394a,0,.36,.02,.2,.32,10);ball(head,0xffffff,0,.22,.02,.22,.06,.22);ball(head,0xffffff,.05,.54,.05,.06);
  ring(fox,mat(0x54bbab,.15),0,.575,.009,.235,.24).rotation.x=Math.PI/2;
  scarf=group(fox,.03,.58,.14);
  box(scarf,0x59c4ad,0,-.018,.166,.19,.075,.34).rotation.x=.17;
  box(scarf,0xf9d8a4,0,-.013,.287,.18,.076,.051).rotation.x=.17;
  tail=group(fox,.14,.25,.22);tail.rotation.x=.67;
  ball(tail,ochre,.1,.15,.08,.159,.28,.131);ball(tail,ivory,.119,.33,.084,.117,.129,.104);
  present(rig,-.35,.36,.59,.49,0x2d8f83,0xfad183).rotation.y=.38;
  present(rig,.33,.43,.68,.55,0x6558a7,0xf9cf8a).rotation.y=-.28;
  present(rig,0,.86,.66,.38,0xe16770,0xffdd92).rotation.y=.6;
  glow(rig,0xffd9a0,0,.3,1.25,1.6,.35);
  // 驯鹿：两头并排，前面一头红鼻子领路
  deer=[reindeer(rig,-.42,-2.4,false),reindeer(rig,.42,-2.4,false),reindeer(rig,0,-3.75,true)];
  for(const d of deer){const x=d.g.position.x,z=d.g.position.z;rod(rig,gold,v(Math.sign(x)*.5||0,.32,-1.25),v(x,.62,z-.2),.02);}
  rod(rig,gold,v(-.42,.62,-2.6),v(0,.62,-3.55),.018);rod(rig,gold,v(.42,.62,-2.6),v(0,.62,-3.55),.018);
  sled.scale.setScalar(.72);
}
function reindeer(p,x,z,lead){
  const g=group(p,x,0,z),fur=0x8d5b3b,light=0xead5b8,dark=0x3a2620;
  ball(g,fur,0,.62,0,.21,.2,.4);ball(g,light,0,.53,-.04,.15,.11,.28);
  const neck=group(g,0,.78,-.3);neck.rotation.x=-.5;ball(neck,fur,0,.12,0,.09,.2,.1);
  const head=group(g,0,1.02,-.48);
  ball(head,fur,0,0,0,.12,.11,.15);ball(head,light,0,-.03,-.13,.08,.07,.08);
  const nose=ball(head,lead?bright(0xff2a2a):dark,0,-.01,-.21,lead?.05:.035);
  if(lead){nose.material.color.multiplyScalar(2.5);glow(head,0xff3b3b,0,-.01,-.24,.9,.9);}
  for(const s of [-1,1]){
    ball(head,dark,s*.07,.04,-.09,.022);
    cone(head,fur,s*.1,.07,.03,.035,.1,4).rotation.z=s*-1.1;
    rod(head,0xe2c9a0,v(s*.04,.08,0),v(s*.15,.34,.05),.02);
    rod(head,0xe2c9a0,v(s*.11,.25,.04),v(s*.22,.33,-.04),.016);
  }
  ring(g,mat(0xc8344a,.3),0,.82,-.28,.13,.3).rotation.x=Math.PI/2;
  ball(g,bright(0xffd36a),0,.74,-.36,.04);
  ball(g,0xffffff,0,.7,.4,.06);
  const legs=[];
  for(const [lx,lz] of [[-.1,-.26],[.1,-.26],[-.1,.26],[.1,.26]]){
    const leg=group(g,lx,.5,lz);box(leg,fur,0,-.2,0,.06,.4,.06);box(leg,dark,0,-.42,0,.07,.06,.08);legs.push(leg);
  }
  g.traverse(o=>{o.castShadow=false;});
  return {g,legs,head,phase:Math.random()*6};
}
function paintSled(){
  const [a,b,c,metal]=SKINS[profile.sled]||SKINS.wood;
  skinMats.forEach((m,i)=>{m.color.setHex([a,b,c][i]);m.metalness=metal;m.roughness=metal?.35:.6;});
}
buildSled();paintSled();

// ---------- 瞄准光圈 ----------
function makeAim(){
  const g=group(scene);
  const m=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthTest:false});
  const r=ring(g,m,0,0,0,1,.05);r.rotation.x=-Math.PI/2;r.renderOrder=12;
  const im=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,depthTest:false});
  const inner=ring(g,im,0,0,0,.42,.05);inner.rotation.x=-Math.PI/2;inner.renderOrder=12;
  const am=new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false,transparent:true});
  const arrow=cone(g,am,0,1.15,0,.17,.34,4);arrow.rotation.x=Math.PI;arrow.renderOrder=13;
  const halo=glow(g,0xffffff,0,.15,0,2.2,.4);
  g.visible=false;
  return {g,r,m,im,am,arrow,halo};
}
const aims={'-1':makeAim(),'1':makeAim()};

// ---------- 礼物、烟雾 ----------
const giftPool=Array.from({length:14},(_,i)=>{const g=present(scene,0,0,0,.6,...GIFTS[i%GIFTS.length]);g.visible=false;return g;});
const takeGift=()=>giftPool.find(g=>!g.visible&&!g.userData.busy)||giftPool[0];
const puffPool=Array.from({length:44},()=>{const s=glow(scene,0xfff0dc,0,-50,0,1,0);s.material.blending=THREE.NormalBlending;return s;});
function puff(p,n=4,color=0xfff0dc){
  for(let i=0;i<n;i++){
    const s=puffPool.find(x=>!x.userData.live)||puffPool[0];
    s.userData={live:true,age:0,life:1.1+Math.random()*.6,vx:(Math.random()-.5)*.5,vy:1.1+Math.random()*.6,vz:(Math.random()-.5)*.5,size:.5+Math.random()*.4};
    s.material.color.setHex(color);s.position.copy(p);s.position.y+=i*.12;
  }
}
function kid(p,x,z,coat){
  const g=group(p,x,0,z);
  cone(g,coat,0,.36,0,.25,.72,10);
  ball(g,0xf3cfb0,0,.84,0,.19);
  for(const s of [-1,1])ball(g,0x2a2030,s*.065,.87,.17,.026);
  ball(g,0xf0a0a0,0,.8,.18,.03,.02,.02);
  cone(g,0xd8394a,0,1.07,0,.18,.3,10);ball(g,0xffffff,0,.95,0,.2,.05,.2);ball(g,0xffffff,0,1.25,0,.065);
  const arm=group(g,.23,.62,0);box(arm,coat,0,.17,0,.09,.36,.09);ball(arm,0xf3cfb0,0,.37,0,.065);
  g.scale.setScalar(.001);g.traverse(o=>{o.userData.animated=true;o.castShadow=false;});
  return {g,arm,born:0};
}

// ---------- 街道分块：边飞边造，飞过就拆 ----------
function ribbon(parent,s0,s1,la,lb,y,color,step=2){
  const pos=[],idx=[];let n=0;
  for(let s=s0;s<=s1+1e-6;s+=step){
    along(s,la,y,v3);pos.push(v3.x,v3.y,v3.z);along(s,lb,y,v3);pos.push(v3.x,v3.y,v3.z);
    if(n)idx.push(2*n-2,2*n-1,2*n,2*n-1,2*n+1,2*n);
    n++;
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,mat(color));m.receiveShadow=true;parent.add(m);return m;
}
const TREE_BULBS=[0xff4d5e,0x3ddc8c,0xffc23d,0x5ab6ff].map(c=>{const m=bright(c);m.color.multiplyScalar(2.2);return m;});
const STAR_MAT=(()=>{const m=bright(0xffe08a);m.color.multiplyScalar(2.4);return m;})();
const poolTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(.5,'rgba(255,255,255,.3)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
const poolGeo=new THREE.PlaneGeometry(1,1);
const lampPoolMat=new THREE.MeshBasicMaterial({map:poolTex,color:0xffb46a,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false});
function groundPool(p,x,z,size,material){
  const m=new THREE.Mesh(poolGeo,material);m.rotation.x=-Math.PI/2;m.position.set(x,.07,z);m.scale.set(size,size,1);m.userData.animated=true;p.add(m);return m;
}
function festiveTree(p,x,z,scale,seed){
  const t=pine(p,x,0,z,scale,true,seed);
  for(let j=0;j<9;j++){const y=.75+j*.27,a=j*2.35+seed,r=Math.max(.2,1.12-(y-.6)*.42);ball(t,TREE_BULBS[(j+seed)%4],Math.cos(a)*r,y,Math.sin(a)*r,.085).castShadow=false;}
  star(t,STAR_MAT,0,3.25,0,.28).castShadow=false;
  return t;
}
function lampPost(p,s,lat){
  const q=along(s,lat);
  cylinder(p,0x3e3a62,q.x,1.05,q.z,.06,2.1,8);
  box(p,0x3e3a62,q.x,2.15,q.z,.34,.08,.34);
  box(p,bright(0xffe0a8),q.x,2.32,q.z,.24,.28,.24);
  cone(p,0x5a3f6e,q.x,2.56,q.z,.24,.2,4).rotation.y=Math.PI/4;
  glow(p,0xffb870,q.x,2.3,q.z,2.2,.7);
  groundPool(p,q.x,q.z,4.2,lampPoolMat);
}
function buildChunk(k){
  const s0=k*CHUNK,s1=s0+CHUNK,g=group(scene),rnd=random(state.seed+k*7919);
  ribbon(g,s0,s1,-40,40,-.02,0xb9b3dc,4);
  ribbon(g,s0,s1,-1.75,1.75,.03,0x5f5d93,1);
  ribbon(g,s0,s1,1.75,2.05,.08,0xf3ecfb,1);ribbon(g,s0,s1,-2.05,-1.75,.08,0xf3ecfb,1);
  for(let s=Math.ceil(s0/4.2)*4.2;s<s1;s+=4.2){const q=along(s,0,.05);box(g,0xf5e6ef,q.x,q.y,q.z,.14,.02,1.5).rotation.y=yawAt(s);}
  for(let s=Math.ceil(s0/9)*9;s<s1;s+=9)lampPost(g,s,((s/9)|0)%2?2.1:-2.1);
  for(let s=s0;s<s1;s+=6){
    for(const side of [-1,1]){
      const q=along(s+rnd()*5,side*(8.5+rnd()*7)),sc=.7+rnd()*.8;
      if(rnd()<.45)festiveTree(g,q.x,q.z,sc,(k*13+s)|0);else pine(g,q.x,0,q.z,sc,true,k*13+s);
      const m=along(s,side*(17+rnd()*6));ball(g,0xddd3f0,m.x,-.8,m.z,7+rnd()*3,1.6,5+rnd()*3);
    }
  }
  if(rnd()<.8){const side=rnd()<.5?-1:1,q=along(s0+rnd()*CHUNK,side*(28+rnd()*12));cone(g,0x6a5c9a,q.x,4,q.z,9,10+rnd()*6,7);cone(g,0xeae2fb,q.x,9.2,q.z,3.6,3.8,7);}
  batchStatic(g);
  return g;
}
function buildHouse(h){
  const p=group(scene);along(h.center,h.side*ROAD_X,0,p.position);
  p.rotation.y=(h.side<0?Math.PI/2:-Math.PI/2)+yawAt(h.center);
  const height=h.kind==='triple'||h.kind==='double'?2.0:[1.9,2.15,2.35][h.id%3];
  const peak=Math.max(.86,h.w*.38),ventY=height+peak+.4;
  const c=chalet(p,0,0,0,{w:h.w,d:DEPTH,h:height,wall:PAL[h.id%PAL.length],roof:PAL[(h.id+3)%PAL.length],lit:false,chimney:true});
  const owned=[c.windowMat];
  const view={h,p,c,owned,tops:[],glows:[],eave:[],kid:kid(c.house,.78,DEPTH/2+.5,COATS[h.id%COATS.length]),lit:false,smoke:0};
  for(const id of h.chimneys){
    const t=state.targets[id], lx=h.side<0?t.s-h.center:h.center-t.s;
    if(Math.abs(lx-h.w*.21)>.05){
      box(c.house,0x7b544f,lx,height+peak-.04,-.27,.55,.86,.57);
      box(c.house,0xe0eff6,lx,ventY+.019,-.27,.68,.11,.69);
      box(c.house,0x452c40,lx,ventY+.078,-.27,.39,.021,.37);
    }
    if(h.kind==='gold'){
      box(c.house,mat(0xf2c14e,.7),lx,ventY-.2,-.27,.62,.16,.64);
      glow(c.house,0xffd36a,lx,ventY+.3,-.27,1.8,.55);
      const st=star(c.house,bright(0xffe08a),lx,ventY+.75,-.27,.2);st.userData.animated=true;view.star=st;
    }
    if(h.kind==='fire'){
      const fm=new THREE.MeshBasicMaterial({color:0xff7a2a});fm.color.multiplyScalar(2.2);owned.push(fm);
      const fm2=new THREE.MeshBasicMaterial({color:0xffd04a});fm2.color.multiplyScalar(2.4);owned.push(fm2);
      const flame=group(c.house,lx,ventY+.12,-.27);
      cone(flame,fm,0,.32,0,.24,.62,7);cone(flame,fm2,.04,.24,.03,.13,.4,6);
      flame.traverse(o=>{o.userData.animated=true;o.castShadow=false;});
      glow(c.house,0xff5a1e,lx,ventY+.6,-.27,3.6,.9);
      box(c.house,0x2a1a1a,lx,ventY-.2,-.27,.6,.14,.62);
      flame.scale.setScalar(1.7);view.flame=flame;
    }
    view.tops.push({id,local:v(lx,ventY+.1,-.27)});
  }
  for(const sx of [-1,1])view.glows.push(glow(c.house,0xffb15c,sx*h.w*.295,height*.61,DEPTH/2+.35,1.6,0));
  view.glows.push(glow(c.house,0x7dffb0,0,1.3,DEPTH/2+.35,1.1,0));
  view.glows.push(glow(c.house,0xffa84a,0,height+peak*.4,.2,h.w*1.6+2,0));
  for(let j=0;j<9;j++){
    const t=(j-4)/4.3,x=t*(h.w/2+.1),y=height+peak*(1-Math.abs(t))+.06;
    const m=new THREE.MeshBasicMaterial({color:0x3a3348});owned.push(m);
    const b=ball(c.house,m,x,y,DEPTH/2+.34,.08,.1,.08);b.userData.animated=true;
    view.eave.push({m,col:[0xff4d5e,0x3ddc8c,0xffc23d,0x5ab6ff][j%4]});
  }
  present(p,-h.w*.32,.22,DEPTH/2+.9,.42,PAL[(h.id+5)%PAL.length],0xffd09a);
  // 屋檐冰凌
  for(const sx of [-1,1])for(let z=-DEPTH/2+.15;z<DEPTH/2;z+=.3){const len=.14+((h.id*7+z*13)%1+1)%1*.26;cone(c.house,0xdff4ff,sx*(h.w/2+.2),height-.06-len/2,z,.04,len,5).rotation.x=Math.PI;}
  // 送到后屋前雪地映出暖光
  const spillMat=new THREE.MeshBasicMaterial({map:poolTex,color:0xffa04a,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});owned.push(spillMat);
  view.spill=groundPool(c.house,0,DEPTH/2+1.6,1,spillMat);view.spill.scale.set(h.w+2.6,3.4,1);
  batchStatic(p);
  p.updateMatrixWorld(true);
  for(const t of view.tops){t.world=p.localToWorld(t.local.clone());tops.set(t.id,{pos:t.world,view});}
  return view;
}
const POWER_CHAR={heart:'♥',magic:'准',rain:'金',slow:'慢'};
function textSprite(ch,color){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  g.fillStyle='#fff';g.beginPath();g.arc(64,64,54,0,7);g.fill();
  g.fillStyle='#'+color.toString(16).padStart(6,'0');g.font='900 78px "Microsoft YaHei","PingFang SC",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(ch,64,70);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false}));
  return s;
}
function buildBalloon(t){
  const pw=POWERS[t.power],g=group(scene),owned=[];
  along(t.s,t.side*2.3,5.1,g.position);g.scale.setScalar(1.35);
  const bm=new THREE.MeshStandardMaterial({color:pw.color,roughness:.25,metalness:.1,emissive:pw.color,emissiveIntensity:.35});owned.push(bm);
  const body=group(g,0,0,0);
  ball(body,bm,0,.55,0,.62,.72,.62);cone(body,bm,0,-.2,0,.12,.18,8);
  ball(body,bright(0xffffff),-.2,.85,.38,.12,.16,.06);
  rod(body,0xf3ecfb,v(0,-.28,0),v(0,-1.25,0),.015);
  present(body,0,-1.45,0,.36,0xe16770,0xffdd92);
  const label=textSprite(POWER_CHAR[t.power],pw.color);label.position.set(0,.6,.7);label.scale.set(.62,.62,1);body.add(label);owned.push(label.material.map);
  glow(g,pw.color,0,.55,0,2.6,.55);
  body.traverse(o=>{o.castShadow=false;});
  g.updateMatrixWorld(true);
  const view={t,g,body,owned,balloon:true,popped:false};
  tops.set(t.id,{pos:g.position.clone().setY(5.1+.55*1.35),view});
  return view;
}
function dropBalloon(view){tops.delete(view.t.id);disposeGroup(view.g);view.owned.forEach(m=>m.dispose());}
function dropHouse(view){
  for(const t of view.tops)tops.delete(t.id);
  disposeGroup(view.p);view.owned.forEach(m=>m.dispose());
}
function streamWorld(){
  const s=state.s,k0=Math.floor((s-30)/CHUNK),k1=Math.floor((s+120)/CHUNK);
  for(const [k,g] of chunks)if(k<k0){disposeGroup(g);chunks.delete(k);}
  for(let k=Math.max(0,k0);k<=k1;k++)if(!chunks.has(k))chunks.set(k,buildChunk(k));
  for(const [id,view] of houseViews)if(view.h.center<s-25){dropHouse(view);houseViews.delete(id);}
  for(const h of state.houses){if(h.center>s+105)break;if(h.center>s-25&&!houseViews.has(h.id))houseViews.set(h.id,buildHouse(h));}
  for(const [id,view] of balloonViews)if(view.t.s<s-25){dropBalloon(view);balloonViews.delete(id);}
  for(let i=Math.max(0,state.next-12);i<state.targets.length;i++){
    const t=state.targets[i];if(t.s>s+105)break;
    if(t.kind==='balloon'&&t.s>s-25&&!balloonViews.has(t.id)&&t.state!=='hit')balloonViews.set(t.id,buildBalloon(t));
  }
}
function clearWorld(){
  for(const g of chunks.values())disposeGroup(g);chunks.clear();
  for(const view of houseViews.values())dropHouse(view);houseViews.clear();
  for(const view of balloonViews.values())dropBalloon(view);balloonViews.clear();tops.clear();
  flying=[];bounces=[];giftPool.forEach(g=>{g.visible=false;g.userData.busy=false;});
  puffPool.forEach(s=>{s.userData.live=false;s.material.opacity=0;});
  fire.clear();pops.replaceChildren();
}

// ---------- 界面 ----------
function say(text){$('toast').textContent=text;$('toast').classList.add('show');toastEnd=performance.now()+1300;}
function popAt(p,html,cls){
  v3.copy(p).project(camera);
  if(v3.z>1)return;
  const d=document.createElement('div');d.className='pop '+(cls||'');d.innerHTML=html;
  d.style.left=clamp((v3.x+1)*world.clientWidth/2,56,world.clientWidth-56)+'px';d.style.top=(1-v3.y)*world.clientHeight/2+'px';
  pops.append(d);setTimeout(()=>d.remove(),1000);
}
function hud(){
  $('count').textContent=state.score;
  $('dist').textContent=Math.floor(state.s);
  const h=$('hearts'),full=Math.max(0,state.hearts);
  const html='<i class="on">♥</i>'.repeat(full)+'<i>♥</i>'.repeat(Math.max(0,state.maxHearts-full));
  if(h.innerHTML!==html)h.innerHTML=html;
  h.classList.toggle('grace',mode==='play'&&state.t<state.graceUntil);
  const c=$('combo');
  c.hidden=state.combo<2;
  const text=(fever(state)?'狂欢 ×2 · ':'')+'连送 ×'+state.combo;
  if(c.textContent!==text){c.textContent=text;c.classList.remove('bump');void c.offsetWidth;c.classList.add('bump');}
  c.classList.toggle('fever',fever(state));
  const pw=$('power'),act=['magic','rain','slow'].filter(id=>powered(state,id));
  pw.hidden=!act.length;
  if(act.length){const txt=act.map(id=>POWERS[id].name+' '+Math.ceil(state[id]-state.t)+'″').join(' · ');if(pw.textContent!==txt)pw.textContent=txt;}
  const ms=$('missions'),mh=state.missions.map(chip).join('');
  if(ms.innerHTML!==mh)ms.innerHTML=mh;
}
function resize(){
  const w=world.clientWidth,h=world.clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
  const pr=renderer.getPixelRatio();post.setSize(Math.round(w*pr),Math.round(h*pr));
}
function fresh(){
  clearWorld();
  state=begin(profile);
  $('mapname').textContent=profile.best?'最高 '+profile.best+' 分 · 最远 '+profile.bestDist+' 米':'把礼物送进每家的烟囱';
  milestone=250;lean=0;overAt=0;
  streamWorld();snapCamera();hud();
}
const coin=n=>'<span class="coin"></span>'+n;
const MISSION_ICON={deliver:'🏠',perfectRow:'✨',gold:'🌟',balloon:'🎈',dist:'🚩',fever:'🎉',dodge:'🔥',triple:'🏘️'};
/** 任务小图标：🎈 0/1，完成后打勾变绿；完整文字放在 title 里 */
const chip=m=>'<span class="'+(m.done?'done':'')+'" title="'+m.text+'（+'+m.reward+'）">'+MISSION_ICON[m.id]+' '+(m.done?'✓':m.now+'/'+m.n+(m.id==='dist'?'m':''))+'</span>';
function open(which){
  modalMode=which;modal.hidden=false;$('controls').hidden=true;
  const list=$('levels'),sub=$('result-sub'),big=$('result-stars');
  list.hidden=which!=='shop';big.hidden=false;$('modal-alt').hidden=false;
  list.classList.toggle('shop',which==='shop');
  if(which==='home'){
    $('result-title').textContent='烟囱投递员';
    big.innerHTML=coin(profile.coins);big.className='score coins';
    sub.innerHTML='<span class="howto">◀ 左右投礼物 ▶<small>光圈最小时投！</small></span>';
    $('modal-main').textContent='开始';$('modal-alt').textContent='商店';
  }else if(which==='shop'){
    $('result-title').textContent='商店';
    big.innerHTML=coin(profile.coins);big.className='score coins';
    sub.textContent='';
    renderShop();
    $('modal-main').textContent='开始';$('modal-alt').textContent='返回';
  }else{
    const r=lastSettle||{coins:0,record:false};
    $('result-title').textContent=r.record&&state.score>0?'新纪录！':'得分';
    big.textContent=state.score;big.className='score bigscore';
    sub.innerHTML='<span class="earn">'+coin('+'+r.coins)+'<em>🚩 '+Math.floor(state.s)+' 米</em></span><span class="missions endchips">'+state.missions.map(chip).join('')+'</span>';
    $('modal-main').textContent='再来一局';$('modal-alt').textContent='商店';
  }
  $('modal-main').focus({preventScroll:true});
}
function shopItem(title,desc,action,can,onClick,extra=''){
  const b=document.createElement('button');b.type='button';b.className='btn item'+(can?'':' off');
  b.innerHTML='<span class="what"><b>'+title+extra+'</b><small>'+desc+'</small></span><span class="act">'+action+'</span>';
  b.onclick=()=>{if(onClick()){audio.sfx.kaching?.();save();paintSled();state.k=stats(profile);renderShop();$('result-stars').innerHTML=coin(profile.coins);}else audio.sfx.nope();};
  return b;
}
function renderShop(){
  const host=$('levels');host.replaceChildren();
  const h1=document.createElement('h3');h1.textContent='雪橇 · 装备';host.append(h1);
  for(const s of SLEDS){
    const owned=profile.sleds.includes(s.id),on=profile.sled===s.id;
    host.append(shopItem(s.name,s.perk,on?'使用中':owned?'换上':coin(s.cost),on||owned||profile.coins>=s.cost,()=>!on&&useSled(profile,s.id),'<i class="swatch" style="background:#'+SKINS[s.id][0].toString(16).padStart(6,'0')+'"></i>'));
  }
  const h2=document.createElement('h3');h2.textContent='能力升级';host.append(h2);
  for(const u of UPGRADES){
    const lv=profile.up[u.id],max=lv>=u.cost.length;
    const pips='<i class="pips">'+'●'.repeat(lv)+'○'.repeat(u.cost.length-lv)+'</i>';
    host.append(shopItem(u.name,u.desc,max?'已满级':coin(u.cost[lv]),!max&&profile.coins>=u.cost[lv],()=>buyUpgrade(profile,u.id),pips));
  }
}
function start(){
  fresh();
  mode='play';modal.hidden=true;$('controls').hidden=false;
  audio.start();audio.sfx.go();say('出发！');
}

// ---------- 投掷 ----------
function throwTo(side){
  if(mode!=='play'||!modal.hidden)return;
  const g=toss(state,side);
  if(!g)return;
  const btn=$(side<0?'left':'right');btn.classList.add('hit');setTimeout(()=>btn.classList.remove('hit'),90);
  lean=side;
  handle();
}
$('left').onpointerdown=e=>{e.preventDefault();audio.start();throwTo(-1);};
$('right').onpointerdown=e=>{e.preventDefault();audio.start();throwTo(1);};
$('left').onclick=e=>{if(e.detail===0)throwTo(-1);};
$('right').onclick=e=>{if(e.detail===0)throwTo(1);};
world.onpointerdown=e=>{
  if(mode!=='play')return;audio.start();
  const r=world.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  let side=x<r.width/2?-1:1,bestD=1e9;
  for(const sd of [-1,1]){
    const c=candidate(state,sd),info=c&&tops.get(c.target.id);if(!info)continue;
    v3.copy(info.pos).project(camera);
    const d=Math.hypot((v3.x+1)*r.width/2-x,(1-v3.y)*r.height/2-y);
    if(d<bestD&&d<r.width*.45){bestD=d;side=sd;}
  }
  throwTo(side);
};
window.addEventListener('keydown',e=>{
  if(e.repeat||mode!=='play'||!modal.hidden)return;
  if(e.code==='ArrowLeft'||e.code==='KeyA'){e.preventDefault();throwTo(-1);}
  if(e.code==='ArrowRight'||e.code==='KeyD'){e.preventDefault();throwTo(1);}
});
$('select').onclick=()=>{audio.start();audio.sfx.tap();if(mode==='play')return;open('shop');};
$('modal-alt').onclick=()=>{
  audio.start();audio.sfx.tap();
  if(modalMode==='shop')open(mode==='over'?'over':'home');else open('shop');
};
$('modal-main').onclick=()=>{audio.start();audio.sfx.tap();start();};

function bell(n,vol=1,at=0){audio.tone(hz(n),.5,{type:'triangle',vol:.09*vol,at});audio.tone(hz(n+12),.3,{type:'sine',vol:.035*vol,at});}
function flash(){const f=$('flash');f.classList.remove('on');void f.offsetWidth;f.classList.add('on');}
function handle(){
  for(const ev of state.events.splice(0)){
    if(ev.type==='throw'){
      const g=ev.gift,mesh=takeGift();mesh.visible=true;mesh.userData.busy=true;mesh.scale.setScalar(1);
      const from=sled.position.clone();from.y+=.5;
      let to;
      if(g.target!=null&&tops.has(g.target)){const top=tops.get(g.target).pos;to=top.clone();if(g.grade==='miss'){along(g.landS,g.side*ROAD_X,top.y-.75,to);}}
      else to=along(g.landS,g.side*(ROAD_X-.6),.35);
      flying.push({g,mesh,from,to,t0:state.t});
      audio.noise(.18,{type:'bandpass',freq:900,to:2600,q:1.2,vol:.08});
    }else if(ev.type==='hit'){
      const f=takeFlight(ev.gift);if(f){f.mesh.visible=false;f.mesh.userData.busy=false;}
      const info=tops.get(ev.target.id);if(!info)continue;
      const p=info.pos,perfect=ev.grade==='perfect';
      fire.burst(p.x,p.y+.2,p.z,perfect?34:18,perfect?0xffe39a:0x9dffc8,perfect?1:.7);
      puff(p,4);lightHouse(info.view);
      const note=SCALE[Math.min(ev.combo-1,SCALE.length-1)];
      bell(note,1);
      if(perfect){audio.tone(hz(note+19),.25,{type:'sine',vol:.04,at:.05});shake=.12;}
      audio.noise(.08,{type:'lowpass',freq:700,to:200,vol:.18});
      popAt(v3.copy(p).setY(p.y+.8),(perfect?'完美！':'送到')+'<small>+'+ev.points+(ev.target.kind==='gold'?' 金烟囱':'')+'</small>',perfect?'perfect':'');
    }else if(ev.type==='burn'){
      const f=takeFlight(ev.gift);if(f){f.mesh.visible=false;f.mesh.userData.busy=false;}
      const info=tops.get(ev.target.id);
      if(info){const p=info.pos;fire.burst(p.x,p.y+.3,p.z,30,0xff6a2a,1.1);puff(p,5,0x3a3040);popAt(v3.copy(p).setY(p.y+.9),'烧掉了！<small>火烟囱别投</small>','miss');}
      audio.noise(.6,{type:'bandpass',freq:1200,to:300,q:.8,vol:.22});
    }else if(ev.type==='dodge'){
      const info=tops.get(ev.target.id);
      if(info&&state.dodged<=3)popAt(v3.copy(info.pos).setY(info.pos.y+.7),'忍住了 ✓','bonus');
    }else if(ev.type==='pop'){
      const f=takeFlight(ev.gift);if(f){f.mesh.visible=false;f.mesh.userData.busy=false;}
      const bv=balloonViews.get(ev.target.id),info=tops.get(ev.target.id),col=POWERS[ev.target.power].color;
      if(info){const p=info.pos;fire.burst(p.x,p.y,p.z,40,col,1.2);fire.burst(p.x,p.y,p.z,20,0xffffff,.8);}
      if(bv)bv.popped=performance.now();
      audio.noise(.12,{type:'highpass',freq:1800,vol:.3});[0,.06,.12].forEach((at,i)=>bell(84+i*3,.8,at));
    }else if(ev.type==='power'){
      const pw=POWERS[ev.power];
      say(pw.name+'！');
      if(ev.power==='heart')popAt(v3.copy(sled.position).setY(sled.position.y+1.2),'+♥','bonus');
    }else if(ev.type==='mission'){
      say(MISSION_ICON[ev.mission.id]+' ✓ +'+ev.mission.reward);
      audio.sfx.kaching?.();[0,.1,.2].forEach((at,i)=>bell(79+i*4,.7,at));
    }else if(ev.type==='miss'){
      const f=takeFlight(ev.gift);
      if(f){const n=along(state.s,1,0).sub(along(state.s,0,0));bounces.push({mesh:f.mesh,pos:f.mesh.position.clone(),vel:n.multiplyScalar(ev.gift.side*2.2).setY(3.4),age:0,spin:v(6,4,3)});}
      audio.tone(320,.32,{type:'square',vol:.04,slide:110});audio.noise(.12,{type:'lowpass',freq:500,to:120,vol:.22});
      const where=f?f.mesh.position.clone():sled.position.clone();
      popAt(where.setY(where.y+.6),ev.soft?'气球没打中':{early:'早了一点',late:'晚了一点',empty:'扔空了'}[ev.reason]||'哎呀','miss');
      if(f)fire.burst(where.x,where.y-.4,where.z,8,0xeae2ff,.5);
    }else if(ev.type==='pass'){
      const info=tops.get(ev.target.id);
      if(info)popAt(v3.copy(info.pos).setY(info.pos.y+.6),'漏了一户','miss');
    }else if(ev.type==='hurt'){
      flash();audio.tone(150,.35,{type:'sawtooth',vol:.05,slide:80});
      const h=$('hearts');h.classList.remove('shake');void h.offsetWidth;h.classList.add('shake');
      if(ev.hearts===1)say('最后一颗心！');
    }else if(ev.type==='heal'){
      popAt(v3.copy(sled.position).setY(sled.position.y+1.2),'+♥','bonus');
      [0,.07].forEach((at,i)=>bell(84+i*4,.7,at));
    }else if(ev.type==='fever'){
      say('狂欢 ×2！');audio.sfx.perfect();audio.sfx.cheer(false);
    }else if(ev.type==='feverEnd'){

    }else if(ev.type==='triple'){
      const info=tops.get(ev.target.id);
      if(info)popAt(v3.copy(info.pos).setY(info.pos.y+1.6),(ev.count===2?'双烟囱全中！':'三连烟囱！')+'<small>+'+ev.points+'</small>','bonus');
      [0,.08,.16].forEach((at,i)=>bell(SCALE[4+i*2],.8,at));
    }else if(ev.type==='gameover'){
      mode='ending';say('心用完啦！');audio.sfx.fail();
    }else if(ev.type==='done'){
      lastSettle=settle(profile,state);save();
      mode='over';overAt=performance.now()+900;
    }
  }
  hud();
}
function takeFlight(g){const i=flying.findIndex(f=>f.g===g);return i<0?null:flying.splice(i,1)[0];}
function lightHouse(view){
  if(view.lit)return;
  view.lit=true;view.c.light(true);view.glows.forEach((s,i)=>{s.material.opacity=i===2?.7:i===3?.55:.9;});
  view.eave.forEach(e=>e.m.color.setHex(e.col).multiplyScalar(2.2));
  view.kid.born=performance.now();view.spill.material.opacity=.85;
}

// ---------- 每帧 ----------
const backOut=t=>{const c=1.9;return 1+(c+1)*(t-1)**3+c*(t-1)**2;};
function drawAim(side,now){
  const a=aims[side],c=mode==='play'?candidate(state,side):null,btn=$(side<0?'left':'right');
  const info=c&&tops.get(c.target.id);
  if(!info){a.g.visible=false;btn.classList.remove('ready','perfect');return;}
  a.g.visible=true;a.g.position.copy(info.pos);
  const e=c.e,abs=Math.abs(e);
  a.r.scale.setScalar(Math.min(2.6,.42+abs*2.9));
  const kind=c.target.kind;
  if(kind==='fire'){
    a.r.scale.setScalar(.9+Math.sin(now*.02)*.08);a.m.color.setHex(0xff3b3b).multiplyScalar(1.6);a.m.opacity=.9;
    a.am.color.setHex(0xff3b3b);a.arrow.position.y=1.15+Math.sin(now*.012)*.12;a.halo.material.color.setHex(0xff3b3b);a.halo.material.opacity=.35;a.im.opacity=0;
    btn.classList.remove('ready','perfect');return;
  }
  const gr=grade(state,e);
  const color={perfect:0xffd54a,good:0x6dffb0,early:0xffffff,late:0xff6a6a}[gr];
  a.m.color.setHex(color);if(gr!=='early')a.m.color.multiplyScalar(1.8);
  a.m.opacity=gr==='early'?clamp(1-(-e-.2)/.6,0,1)*.9+.1:1;
  a.am.color.setHex(color);a.arrow.position.y=1.15+Math.sin(now*.012)*.12;
  a.halo.material.color.setHex(kind==='balloon'&&gr==='early'?POWERS[c.target.power].color:color);a.halo.material.opacity=gr==='perfect'?.9:gr==='good'?.6:.18;
  a.im.opacity=gr==='perfect'?1:.5;
  btn.classList.toggle('ready',gr==='good');btn.classList.toggle('perfect',gr==='perfect');
}
function cameraTarget(){
  const s=state.s,sl=curveSlope(state,s),n=Math.hypot(1,sl);
  const p=along(s,0);
  return {pos:new THREE.Vector3(p.x-sl/n*8.4,AIR_Y+4.4,p.z+8.4/n),look:along(s+20,0,3)};
}
function snapCamera(){const c=cameraTarget();camPos.copy(c.pos);camLook.copy(c.look);}
function tick(now){
  const dt=Math.min(.05,(now-(last||now))/1000);last=now;
  if(mode==='play'||mode==='ending'){
    let left=dt;while(left>1e-6){const step=Math.min(left,1/90);advance(state,step);left-=step;}
    handle();
    if(mode==='play'&&state.s>=milestone){say('🚩 '+milestone+' 米');[0,.1,.2].forEach((at,i)=>bell(79+i*5,.6,at));milestone+=250;}
  }
  if(mode==='over'&&overAt&&now>overAt){overAt=0;open('over');}
  streamWorld();
  const t=now/1000,s=state.s;
  lean*=Math.pow(.02,dt);shake=Math.max(0,shake-dt);
  const yaw=yawAt(s),bank=clamp((curveSlope(state,s+4)-curveSlope(state,s-4))*1.6,-.35,.35);
  const ending=mode==='ending'||mode==='over';
  along(s,lean*.35,AIR_Y+Math.sin(t*3.7)*.09,sled.position);
  sled.rotation.set(0,yaw,0);
  rig.rotation.set(Math.sin(t*2.5)*.035,ending?t*3:0,-lean*.28+bank+Math.sin(t*3.1)*.035);
  for(const d of deer){const w=t*13+d.phase;d.g.position.y=Math.abs(Math.sin(w))*.12;d.legs[0].rotation.x=d.legs[1].rotation.x=Math.sin(w)*.7;d.legs[2].rotation.x=d.legs[3].rotation.x=-Math.sin(w)*.7;d.head.rotation.x=Math.sin(w)*.08;}
  if(Math.random()<.45){sled.localToWorld(v3.set((Math.random()-.5)*1.4,0,1.5));fire.burst(v3.x,v3.y,v3.z,1,[0xffe39a,0xfff1c8,0xffc8f0][(Math.random()*3)|0],.12);}
  head.rotation.y=lean*.7;tail.rotation.z=Math.sin(t*4.1)*.22;scarf.rotation.x=Math.sin(t*8)*.16;
  const fv=fever(state);
  fovNow+=((fv?77:70)-fovNow)*Math.min(1,dt*3);
  if(Math.abs(camera.fov-fovNow)>.01){camera.fov=fovNow;camera.updateProjectionMatrix();}
  const ct=cameraTarget(),k=1-Math.exp(-dt*7);
  camPos.lerp(ct.pos,k);camLook.lerp(ct.look,k);
  camera.position.copy(camPos);
  if(shake){camera.position.x+=(Math.random()-.5)*shake*.8;camera.position.y+=(Math.random()-.5)*shake*.8;}
  camera.lookAt(camLook);camera.updateMatrixWorld();
  if(powered(state,'rain')&&mode==='play'&&Math.random()<.5)fire.burst(sled.position.x+(Math.random()-.5)*3,sled.position.y+2.5,sled.position.z-2-Math.random()*4,1,0xffd35a,.15);
  if(fv&&mode==='play'&&Math.random()<.9)fire.burst(sled.position.x+(Math.random()-.5)*.8,sled.position.y-.2,sled.position.z+1.2,2,[0xff5f8a,0xffb347,0xffe66d,0x5dffb0,0x6ab8ff,0xc58bff][(now/80|0)%6],.3);
  for(const f of flying){
    const u=clamp((state.t-f.t0)/FLIGHT,0,1);
    f.mesh.position.set(mix(f.from.x,f.to.x,1-(1-u)**2),mix(f.from.y,f.to.y,u)+1.5*4*u*(1-u),mix(f.from.z,f.to.z,u));
    f.mesh.rotation.set(u*5,u*7,u*2);
    if(Math.random()<.8)fire.burst(f.mesh.position.x,f.mesh.position.y,f.mesh.position.z,1,0xffe39a,.08);
  }
  for(let i=bounces.length-1;i>=0;i--){
    const b=bounces[i];b.age+=dt;
    b.vel.y-=14*dt;b.pos.addScaledVector(b.vel,dt);
    if(b.pos.y<.3){b.pos.y=.3;b.vel.y=Math.abs(b.vel.y)*.42;b.vel.x*=.7;b.vel.z*=.7;b.spin.multiplyScalar(.6);}
    b.mesh.position.copy(b.pos);b.mesh.rotation.x+=b.spin.x*dt;b.mesh.rotation.y+=b.spin.y*dt;b.mesh.rotation.z+=b.spin.z*dt;
    if(b.age>1.2)b.mesh.scale.setScalar(Math.max(.001,1-(b.age-1.2)/.4));
    if(b.age>1.6){b.mesh.visible=false;b.mesh.userData.busy=false;bounces.splice(i,1);}
  }
  for(const bv of balloonViews.values()){
    if(bv.popped){const q=(now-bv.popped)/200;bv.body.scale.setScalar(Math.max(.001,1+q*.6));if(q>1)bv.g.visible=false;continue;}
    bv.body.position.y=Math.sin(now*.003+bv.t.id)*.25;bv.body.rotation.z=Math.sin(now*.002+bv.t.id)*.12;
  }
  for(const hv of houseViews.values()){
    if(hv.star)hv.star.rotation.y+=dt*2;
    if(hv.flame){const f=1+Math.sin(now*.03+hv.h.id)*.18+Math.sin(now*.071)*.1;hv.flame.scale.set(1.7,1.7*f,1.7);hv.flame.rotation.y+=dt*3;}
    if(!hv.lit)continue;
    const kd=hv.kid,q=clamp((now-kd.born-200)/400,0,1);
    kd.g.scale.setScalar(Math.max(.001,q<1?backOut(q):1));
    kd.g.position.y=Math.abs(Math.sin(now*.012+hv.h.id))*.25;
    kd.arm.rotation.z=-2.3+Math.sin(now*.02+hv.h.id)*.6;
    hv.smoke+=dt;if(hv.smoke>.45){hv.smoke=0;for(const tp of hv.tops)puff(tp.world,1,0xd9d3ee);}
  }
  for(const s2 of puffPool){
    const u=s2.userData;if(!u.live)continue;
    u.age+=dt;const k2=u.age/u.life;
    if(k2>=1){u.live=false;s2.material.opacity=0;continue;}
    s2.position.x+=u.vx*dt;s2.position.y+=u.vy*dt;s2.position.z+=u.vz*dt;
    const size=u.size*(1+k2*1.6);s2.scale.set(size,size,1);s2.material.opacity=.55*(1-k2);
  }
  drawAim(-1,now);drawAim(1,now);
  skyTime.value=t;sky.g.position.copy(camera.position);
  {const fx=camLook.x-camPos.x,fz=camLook.z-camPos.z;sky.g.rotation.y=Math.atan2(-fx,-fz);}
  flakePoints.position.x=sled.position.x;flakes(t,-s-14);fire.step(dt);
  if(toastEnd&&now>toastEnd){$('toast').classList.remove('show');toastEnd=0;}
  if(mode==='play'){
    const cs=[candidate(state,-1),candidate(state,1)].filter(Boolean);
    for(const c of cs){
      const k=c.target.kind;
      if((k==='fire'||k==='balloon')&&!state['told_'+k]&&c.e>-.6){
        const info=tops.get(c.target.id);
        if(info){state['told_'+k]=true;popAt(v3.copy(info.pos).setY(info.pos.y+1.4),k==='fire'?'别投！':'打我！',k==='fire'?'miss big':'bonus big');}
      }
    }
    const n=cs.some(c=>c.target.kind==='fire')?'🔥 别投！':cs.some(c=>c.target.kind==='balloon')?'🎈 打气球':state.s<120&&cs.length?'光圈最小时投':'';
    if(note.textContent!==n)note.textContent=n;
  }
  post.render(scene,camera,dt);
  requestAnimationFrame(tick);
}
new ResizeObserver(resize).observe(world);
fresh();resize();open('home');
requestAnimationFrame(tick);
if(new URLSearchParams(location.search).has('dev'))window.__post={ringPos(sd){const c=candidate(state,sd),info=c&&tops.get(c.target.id);if(!info)return null;const q=info.pos.clone().project(camera);return {x:(q.x+1)*world.clientWidth/2,y:(1-q.y)*world.clientHeight/2};},balloons:()=>balloonViews.size,get state(){return state;},get profile(){return profile;},throwTo,start,candidate,post,get mode(){return mode;},houses:()=>houseViews.size,chunks:()=>chunks.size};

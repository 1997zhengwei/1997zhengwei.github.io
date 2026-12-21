// 拐杖糖钓遍全镇 v3 · 美术模块（three.js r128）
// 5 张场景 / 20 多种猎物（Q 版描边）/ 雪橇圣诞老人 / 拐杖糖钩 + 糖绳 / 预测瞄准线 / GPU 粒子
(function(global){
'use strict';
global.TownArt={create(T,renderer,scene,opt){
opt=opt||{};
const LOW=!!opt.low;
const {sin,cos,PI,random,min,max,abs,sqrt,floor,hypot}=Math;
const lin=h=>new T.Color(h).convertSRGBToLinear();
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
const FLOOR=0;

/* ---------------- 纹理 ---------------- */
function cv(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c}
function tex(c,srgb=true,rep){const t=new T.CanvasTexture(c);if(srgb)t.encoding=T.sRGBEncoding;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep[0],rep[1])}t.anisotropy=4;return t}
const glowTex=tex(cv(128,128,(g)=>{const r=g.createRadialGradient(64,64,0,64,64,64);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(255,255,255,.75)');r.addColorStop(.45,'rgba(255,255,255,.2)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)}),false);
const dotTex=tex(cv(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.55,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}),false);
const noise=(g,w,h,n,a)=>{for(let i=0;i<n;i++){g.fillStyle=`rgba(${random()<.5?0:255},${random()<.5?0:255},${random()<.5?0:255},${random()*a})`;g.fillRect(random()*w,random()*h,2,2)}};
const cobbleTex=tex(cv(256,256,(g,w,h)=>{g.fillStyle='#4a4e5e';g.fillRect(0,0,w,h);
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){const x=c*32+(r%2)*16,y=r*32;const v=random();g.fillStyle=`rgb(${88+v*30|0},${94+v*30|0},${112+v*30|0})`;g.beginPath();g.ellipse(x+16,y+16,13,12,random(),0,7);g.fill();
  g.fillStyle='rgba(255,255,255,.12)';g.beginPath();g.ellipse(x+13,y+12,7,4,0,0,7);g.fill();
  if(random()<.35){g.fillStyle='rgba(235,242,255,.75)';g.beginPath();g.ellipse(x+16+random()*6,y+16,8+random()*6,5,0,0,7);g.fill()}}
 noise(g,w,h,600,.08)}),true,[4,7]);
const iceTex=tex(cv(512,512,(g,w,h)=>{const gr=g.createRadialGradient(w/2,h/2,40,w/2,h/2,w*.7);gr.addColorStop(0,'#9fd4f0');gr.addColorStop(1,'#5f9cc8');g.fillStyle=gr;g.fillRect(0,0,w,h);
 for(let i=0;i<70;i++){g.strokeStyle=`rgba(255,255,255,${.15+random()*.35})`;g.lineWidth=1+random()*1.5;g.beginPath();let x=random()*w,y=random()*h;g.moveTo(x,y);for(let k=0;k<5;k++){x+=(random()-.5)*80;y+=(random()-.5)*80;g.lineTo(x,y)}g.stroke()}
 for(let i=0;i<40;i++){g.fillStyle=`rgba(255,255,255,${random()*.25})`;g.beginPath();g.ellipse(random()*w,random()*h,20+random()*60,6+random()*16,random()*3,0,7);g.fill()}}),true,[2,3]);
const tileTex=tex(cv(256,256,(g,w,h)=>{g.fillStyle='#6a1e1e';g.fillRect(0,0,w,h);
 for(let r=0;r<8;r++)for(let c=0;c<9;c++){const x=c*32-(r%2)*16,y=r*32;const v=random();g.fillStyle=`rgb(${150+v*40|0},${48+v*18|0},${40+v*14|0})`;g.beginPath();g.moveTo(x,y);g.lineTo(x+30,y);g.quadraticCurveTo(x+30,y+30,x+15,y+31);g.quadraticCurveTo(x,y+30,x,y);g.fill();
  g.fillStyle='rgba(255,255,255,.1)';g.fillRect(x+3,y+2,24,4)}
 for(let i=0;i<14;i++){g.fillStyle='rgba(240,246,255,.92)';g.beginPath();g.ellipse(random()*w,random()*h,20+random()*30,8+random()*14,random()*.4,0,7);g.fill()}}),true,[3,5]);
const woodTex=tex(cv(256,512,(g,w,h)=>{const pw=42;for(let c=0;c<w/pw+1;c++){const v=random();g.fillStyle=`rgb(${150+v*30|0},${96+v*20|0},${58+v*14|0})`;g.fillRect(c*pw,0,pw,h);
 for(let k=0;k<20;k++){g.strokeStyle=`rgba(70,36,14,${.08+random()*.12})`;g.lineWidth=1+random()*2;g.beginPath();const x=c*pw+random()*pw;g.moveTo(x,0);g.bezierCurveTo(x+8,h*.3,x-8,h*.6,x+4,h);g.stroke()}
 g.fillStyle='rgba(40,20,8,.6)';g.fillRect(c*pw,0,2,h)}}),true,[3,4]);
const candyTex=tex(cv(256,256,(g,w,h)=>{for(let r=0;r<4;r++)for(let c=0;c<4;c++){g.fillStyle=(r+c)%2?'#ffc8e4':'#fff0f6';g.fillRect(c*64,r*64,64,64)}
 for(let i=0;i<120;i++){g.fillStyle=['#ff6aa8','#7ad8ff','#ffd84a','#9af0a8'][i%4];g.fillRect(random()*w,random()*h,6,2)}}),true,[5,8]);
const beltTex=tex(cv(64,256,(g,w,h)=>{g.fillStyle='#2a2830';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=16){g.fillStyle='#3e3a46';g.fillRect(0,y,w,8);g.fillStyle='rgba(255,255,255,.08)';g.fillRect(0,y,w,2)}}),true,[1,6]);
beltTex.rotation=PI/2;beltTex.center.set(.5,.5);
const snowTex=tex(cv(256,256,(g,w,h)=>{g.fillStyle='#e6eef8';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){const v=210+floor(random()*45);g.fillStyle=`rgba(${v},${v+4},255,.5)`;g.beginPath();g.arc(random()*w,random()*h,1+random()*5,0,7);g.fill()}}),true,[8,8]);

/* ---------------- 材质 ---------------- */
const std=(o)=>new T.MeshStandardMaterial(Object.assign({roughness:.7,metalness:0,envMapIntensity:.5},o));
const mats={
 vc:std({vertexColors:true,roughness:.6}),
 vcRough:std({vertexColors:true,roughness:.85}),
 vcFlat:std({vertexColors:true,roughness:.85,flatShading:true}),
 vcGloss:std({vertexColors:true,roughness:.18,metalness:.05,envMapIntensity:1.1}),
 vcMetal:std({vertexColors:true,roughness:.3,metalness:.55,envMapIntensity:1.2}),
 vcGold:std({vertexColors:true,roughness:.28,metalness:.85,envMapIntensity:1.4}),
 outline:new T.MeshBasicMaterial({color:lin(0x24101a),side:T.BackSide}),
 gold:std({color:lin(0xffc93c),roughness:.25,metalness:.9,envMapIntensity:1.4}),
 ice:new T.MeshStandardMaterial({color:lin(0xbfe8ff),roughness:.08,metalness:.1,transparent:true,opacity:.42,envMapIntensity:1.6,depthWrite:false}),
 bubble:new T.MeshStandardMaterial({color:lin(0xdff4ff),roughness:.05,metalness:.2,transparent:true,opacity:.28,envMapIntensity:2,depthWrite:false}),
 cobble:std({map:cobbleTex,roughness:.8}),
 iceGround:std({map:iceTex,roughness:.12,metalness:.15,envMapIntensity:1.3}),
 tiles:std({map:tileTex,roughness:.75}),
 wood:std({map:woodTex,roughness:.6}),
 candy:std({map:candyTex,roughness:.35,envMapIntensity:.9}),
 belt:std({map:beltTex,roughness:.8}),
 snow:std({map:snowTex,color:lin(0xdfe8f6),roughness:.95}),
 dark:new T.MeshBasicMaterial({color:lin(0x061a2a)})
};
const toon=(hex,rough=.55,extra)=>new T.MeshStandardMaterial(Object.assign({color:lin(hex),roughness:rough,metalness:0,envMapIntensity:.7},extra||{}));
{
 const es=new T.Scene();es.background=lin(0x1a1830);
 const warm=new T.MeshBasicMaterial({color:lin(0xffb060).multiplyScalar(3)});
 for(let i=0;i<8;i++){const m=new T.Mesh(new T.PlaneGeometry(8,4),warm);const a=i/8*PI*2;m.position.set(sin(a)*30,2,cos(a)*30);m.lookAt(0,0,0);es.add(m)}
 const top=new T.MeshBasicMaterial({color:lin(0xcfe0ff).multiplyScalar(1.6)});const tp=new T.Mesh(new T.PlaneGeometry(30,30),top);tp.position.set(0,25,0);tp.lookAt(0,0,0);es.add(tp);
 const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,.04).texture;pm.dispose();
}

/* ---------------- 几何工具 ---------------- */
function merge(parts){
 let n=0;const gs=parts.map(p=>{let g=p.g.index?p.g.toNonIndexed():p.g.clone();if(p.m)g.applyMatrix4(p.m);if(!g.attributes.normal)g.computeVertexNormals();n+=g.attributes.position.count;return g});
 const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),C=new Float32Array(n*3);
 let o=0;
 gs.forEach((g,k)=>{
  const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);
  if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);
  if(g.attributes.color&&!parts[k].c)C.set(g.attributes.color.array,o*3);
  else{const col=parts[k].c||new T.Color(1,1,1);for(let i=0;i<c;i++){C[(o+i)*3]=col.r;C[(o+i)*3+1]=col.g;C[(o+i)*3+2]=col.b}}
  o+=c;g.dispose();
 });
 const out=new T.BufferGeometry();
 out.setAttribute('position',new T.BufferAttribute(P,3));out.setAttribute('normal',new T.BufferAttribute(N,3));
 out.setAttribute('uv',new T.BufferAttribute(U,2));out.setAttribute('color',new T.BufferAttribute(C,3));
 out.computeBoundingSphere();return out;
}
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
const SPH=new T.SphereGeometry(1,20,14),SPH_S=new T.SphereGeometry(1,10,8),CYL=new T.CylinderGeometry(1,1,1,16),CONE=new T.ConeGeometry(1,1,14),BOX=new T.BoxGeometry(1,1,1),TOR=new T.TorusGeometry(1,.3,10,24);
// 简写：p(geo,颜色,位置,缩放,旋转)
const p=(g,c,pos,sc,rot)=>({g,c:typeof c==='number'?lin(c):c,m:M4(pos[0],pos[1],pos[2],(rot||[])[0]||0,(rot||[])[1]||0,(rot||[])[2]||0,...(Array.isArray(sc)?sc:[sc,sc,sc]))});
function outline(mesh,w=.06){
 const o=new T.Mesh(mesh.geometry,mats.outline);
 if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();const s=mesh.geometry.boundingSphere;const k=1+w/max(.05,s.radius);
 o.scale.setScalar(k);o.position.copy(s.center).multiplyScalar(1-k);mesh.add(o);return mesh;
}
function stripes(g,c1,c2,freq,axis='y',tilt=0){
 const pos=g.attributes.position,C=[];const a=lin(c1),b=lin(c2);
 for(let i=0;i<pos.count;i++){const v=(axis==='y'?pos.getY(i):pos.getX(i))+tilt*(axis==='y'?pos.getX(i):pos.getY(i));const c=(Math.floor(v*freq)%2+2)%2?a:b;C.push(c.r,c.g,c.b)}
 g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g;
}

/* ---------------- 玩具（单位尺寸约半径 1，游戏里按 r 缩放） ---------------- */
const DK=0x1c1220,WH=0xffffff;
function eyes(x,y,z,s=.09){return [p(SPH_S,DK,[-x,y,z],s),p(SPH_S,DK,[x,y,z],s),p(SPH_S,WH,[-x+s*.35,y+s*.35,z+s*.6],s*.35),p(SPH_S,WH,[x+s*.35,y+s*.35,z+s*.6],s*.35)]}
const TOYDEF={
 duck(){return {mat:'vcGloss',parts:[
  p(SPH,0xffd23a,[0,-.2,0],[.95,.78,.85]),p(SPH,0xffd23a,[.05,.55,.12],.52),
  p(CONE,0xff8a1e,[.05,.48,.68],[.2,.38,.14],[PI/2,0,0]),p(SPH_S,0xffe98a,[-.72,-.12,.1],[.3,.22,.45],[0,0,.5]),p(SPH_S,0xffe98a,[.78,-.12,.1],[.3,.22,.45],[0,0,-.5]),
  p(CONE,0xffd23a,[-.95,.05,-.2],[.22,.35,.22],[0,0,1.2]),...eyes(.2,.7,.5,.08)]}},
 cane(){const pts=[];for(let i=0;i<=8;i++)pts.push(new T.Vector3(0,-1+i*.18,0));for(let i=1;i<=10;i++){const a=i/10*PI;pts.push(new T.Vector3(.38-cos(a)*.38,.44+sin(a)*.42,0))}
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),48,.17,10,false);const pos=g.attributes.position,C=[];const r=lin(0xe0203a),w=lin(0xfff8f0);
  for(let i=0;i<pos.count;i++){const v=Math.floor(i/11)/48;const t=(v*11+Math.atan2(pos.getZ(i),pos.getX(i))/(PI*2))%1;const c=(t<0?t+1:t)<.5?r:w;C.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(C,3));
  return {mat:'vcGloss',parts:[{g},p(SPH_S,0x2a9a52,[.15,.2,.12],[.22,.12,.1],[0,0,.6]),p(SPH_S,0x2a9a52,[-.15,.2,.12],[.22,.12,.1],[0,0,-.6]),p(SPH_S,0xd8203a,[0,.2,.16],.09)]}},
 teddy(){const B=0xa86a3c,L=0xe8bf92;return {mat:'vcRough',parts:[
  p(SPH,B,[0,-.3,0],[.72,.72,.62]),p(SPH,L,[0,-.32,.42],[.46,.5,.26]),p(SPH,B,[0,.45,.05],.55),
  p(SPH,L,[0,.36,.48],[.26,.2,.18]),p(SPH_S,DK,[0,.44,.64],.08),...eyes(.19,.58,.46,.07),
  p(SPH,B,[-.42,.86,0],.2),p(SPH,B,[.42,.86,0],.2),p(SPH_S,L,[-.42,.86,.12],.11),p(SPH_S,L,[.42,.86,.12],.11),
  p(SPH,B,[-.68,-.18,.18],[.22,.36,.22],[0,0,.5]),p(SPH,B,[.68,-.18,.18],[.22,.36,.22],[0,0,-.5]),
  p(SPH,B,[-.36,-.88,.28],[.26,.22,.3]),p(SPH,B,[.36,-.88,.28],[.26,.22,.3]),
  p(CONE,0xd8203a,[-.13,.05,.5],[.13,.18,.1],[0,0,PI/2]),p(CONE,0xd8203a,[.13,.05,.5],[.13,.18,.1],[0,0,-PI/2]),p(SPH_S,0xff4a5a,[0,.05,.54],.06)]}},
 robot(){const S=0xc0ccd8;return {mat:'vcMetal',parts:[
  p(BOX,S,[0,-.32,0],[.95,.85,.72]),p(BOX,0x2f7fd0,[0,-.3,.37],[.56,.4,.04]),p(SPH_S,0xff4050,[-.14,-.3,.4],.07),p(SPH_S,0xffd23a,[.14,-.3,.4],.07),
  p(BOX,S,[0,.44,0],[.72,.56,.62]),p(SPH_S,0x5ff2ff,[-.17,.48,.31],.1),p(SPH_S,0x5ff2ff,[.17,.48,.31],.1),p(BOX,DK,[0,.3,.32],[.28,.05,.02]),
  p(CYL,0x8a96a4,[0,.85,0],[.035,.3,.035]),p(SPH_S,0xff4050,[0,1.02,0],.1),
  p(CYL,0x8a96a4,[-.6,-.25,0],[.1,.55,.1],[0,0,-.35]),p(CYL,0x8a96a4,[.6,-.25,0],[.1,.55,.1],[0,0,.35]),
  p(SPH_S,0xff4050,[-.7,-.52,0],.11),p(SPH_S,0xff4050,[.7,-.52,0],.11),
  p(BOX,0x8a96a4,[-.24,-.9,0],[.24,.3,.3]),p(BOX,0x8a96a4,[.24,-.9,0],[.24,.3,.3])]}},
 giraffe(){const Y=0xf2b640,Bn=0x9a5a22;return {mat:'vcRough',parts:[
  p(SPH,Y,[-.12,-.42,0],[.62,.42,.42]),p(CYL,Y,[.22,.22,0],[.15,1.05,.15],[0,0,-.3]),p(SPH,Y,[.42,.82,.05],[.3,.22,.24]),
  p(SPH_S,0xf6d79a,[.58,.76,.18],[.16,.12,.14]),...eyes(.1,.9,.22,.05).map(q=>(q.m.premultiply(M4(.42,0,0)),q)),
  p(CYL,Bn,[.34,1.06,0],[.03,.16,.03]),p(CYL,Bn,[.5,1.06,0],[.03,.16,.03]),p(SPH_S,Bn,[.34,1.15,0],.05),p(SPH_S,Bn,[.5,1.15,0],.05),
  ...[[-.45,-.75],[-.2,-.78],[.1,-.78],[.28,-.74]].map(([x,y])=>p(CYL,Y,[x,y,.12],[.08,.55,.08])),
  ...[[-.35,-.3],[0,-.45],[.2,-.3],[-.15,-.18],[.15,.05],[.27,.4]].map(([x,y])=>p(SPH_S,Bn,[x,y,.36],[.1,.08,.04]))]}},
 dino(){const G=0x46c06a,L=0xc8f0a0;return {mat:'vcRough',parts:[
  p(SPH,G,[0,-.28,0],[.7,.62,.56]),p(SPH,L,[.05,-.32,.36],[.42,.42,.24]),p(SPH,G,[.4,.42,.08],[.44,.36,.38]),
  p(SPH,G,[.62,.32,.12],[.3,.18,.28]),...eyes(.14,.55,.4,.07).map(q=>(q.m.premultiply(M4(.38,0,0)),q)),
  p(CONE,G,[-.85,-.48,0],[.28,.85,.28],[0,0,2.0]),
  ...[[-.35,.32,.4],[-.05,.38,.45],[.22,.78,.5],[-.6,.05,.35]].map(([x,y,s])=>p(CONE,0xff9a2e,[x,y,-.05],[.13*s*2,.3*s*1.6,.1*s*2],[0,0,.3])),
  p(SPH,G,[-.3,-.85,.18],[.22,.22,.26]),p(SPH,G,[.3,-.85,.18],[.22,.22,.26]),p(SPH_S,G,[.45,-.05,.38],[.1,.18,.1],[0,0,-.6])]}},
 ball(){const g=SPH.clone();const pos=g.attributes.position,C=[];const a=lin(0x2b1f86),b=lin(0x8a2bd0),c2=lin(0x1a1450);
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);const n=sin(x*4+sin(y*5)*1.4+z*2)*.5+.5;const col=a.clone().lerp(b,n*n).lerp(c2,clamp(-y*.4));C.push(col.r,col.g,col.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(C,3));
  return {mat:'vcGloss',parts:[{g},p(SPH_S,0x05050a,[-.18,.55,.8],[.13,.13,.08]),p(SPH_S,0x05050a,[.18,.55,.8],[.13,.13,.08]),p(SPH_S,0x05050a,[0,.28,.95],[.14,.14,.08])]}},
 spiky(){const Bn=0x8a5a36,F=0xf0d0a8,parts=[p(SPH,Bn,[0,0,0],[.8,.68,.72]),p(SPH,F,[0,-.08,.48],[.45,.42,.34]),p(SPH_S,DK,[0,-.06,.84],.09),...eyes(.17,.1,.74,.07)];
  for(let k=0;k<34;k++){const u=k/34,th=u*PI*7.3,ph=-.2+u*1.3;const dx=sin(th)*cos(ph),dy=sin(ph)*.9+.1,dz=cos(th)*cos(ph)*.8-.35;const L=sqrt(dx*dx+dy*dy+dz*dz);
   const d=new T.Vector3(dx/L,dy/L,dz/L);if(d.z>.45)continue;const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d);
   parts.push({g:CONE,c:lin(k%2?0x4a2e1c:0x6a4228),m:new T.Matrix4().compose(d.clone().multiplyScalar(.72),q,new T.Vector3(.13,.5,.13))})}
  return {mat:'vcRough',parts}},
 puffer(){const parts=[p(SPH,0xffe27a,[0,0,0],.82),p(SPH,0xfff6d8,[0,-.25,.25],[.66,.5,.58]),p(SPH_S,WH,[-.3,.25,.66],.18),p(SPH_S,WH,[.3,.25,.66],.18),p(SPH_S,DK,[-.28,.25,.8],.1),p(SPH_S,DK,[.28,.25,.8],.1),
  p(TOR,0xff6a5a,[0,-.12,.8],[.1,.08,.1]),p(CONE,0xff9a3e,[-.85,0,0],[.25,.4,.1],[0,0,PI/2]),p(CONE,0xff9a3e,[.85,0,0],[.25,.4,.1],[0,0,-PI/2]),p(CONE,0xff9a3e,[0,.1,-.9],[.3,.45,.12],[-PI/2,0,0])];
  for(let k=0;k<22;k++){const th=k*2.4,ph=(k/22-.5)*2.6;const d=new T.Vector3(sin(th)*cos(ph),sin(ph),cos(th)*cos(ph));if(d.z>.6)continue;
   parts.push({g:CONE,c:lin(0xe8a828),m:new T.Matrix4().compose(d.clone().multiplyScalar(.82),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d),new T.Vector3(.07,.22,.07))})}
  return {mat:'vcGloss',parts}},
 yarn(){const parts=[p(SPH,0xffc93c,[0,0,0],.78)];
  for(let k=0;k<6;k++)parts.push(p(new T.TorusGeometry(.8,.05,6,40),k%2?0xffe27a:0xd99a18,[0,0,0],1,[k*.9,k*.55,k*.3]));
  parts.push(p(CYL,0xd8dde6,[0,.2,0],[.04,1.7,.04],[0,0,.7]),p(CYL,0xd8dde6,[0,.2,0],[.04,1.7,.04],[.4,0,-.6]),p(SPH_S,0xff4a5a,[-.58,.9,0],.09),p(SPH_S,0x4aa8ff,[.6,.9,.25],.09));
  return {mat:'vcGold',parts}}
};
const toyGeo={};
for(const id in TOYDEF){const d=TOYDEF[id]();toyGeo[id]={geo:merge(d.parts),mat:mats[d.mat]}}
function toy(id){
 const d=toyGeo[id];const m=new T.Mesh(d.geo,d.mat);m.castShadow=true;outline(m,.07);
 const g=new T.Group();g.add(m);g.userData.id=id;g.userData.mesh=m;return g;
}


/* ---------------- 小猫 ---------------- */
function cat(){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const O=0xf2994a,Od=0xc8632a,Cr=0xfff0dc;
 const bg=SPH.clone();const pos=bg.attributes.position,C=[];
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);const s=sin(x*9+y*2)>.45;const c=lin(y<-.4?Cr:s?Od:O);C.push(c.r,c.g,c.b)}
 bg.setAttribute('color',new T.Float32BufferAttribute(C,3));
 const torso=new T.Mesh(merge([{g:bg,m:M4(0,.32,0,0,0,0,.72,.4,.5)},p(SPH,O,[.5,.2,.22],[.18,.12,.2]),p(SPH,O,[.42,.18,-.2],[.18,.12,.2])]),mats.vcRough);torso.castShadow=true;outline(torso,.05);body.add(torso);
 const head=new T.Group();head.position.set(.62,.4,.12);body.add(head);
 const hg=SPH.clone();const hp=hg.attributes.position,HC=[];for(let i=0;i<hp.count;i++){const x=hp.getX(i),y=hp.getY(i),z=hp.getZ(i);const c=lin(z>.55&&y<.1?Cr:(y>.5&&abs(x)<.25&&sin(x*20)>0)?Od:O);HC.push(c.r,c.g,c.b)}
 hg.setAttribute('color',new T.Float32BufferAttribute(HC,3));
 const hm=new T.Mesh(merge([{g:hg,m:M4(0,0,0,0,0,0,.3,.26,.27)},p(CONE,O,[-.17,.26,0],[.1,.18,.07],[0,0,.3]),p(CONE,O,[.17,.26,0],[.1,.18,.07],[0,0,-.3]),
  p(CONE,0xffb0a0,[-.16,.25,.04],[.05,.1,.02],[0,0,.3]),p(CONE,0xffb0a0,[.16,.25,.04],[.05,.1,.02],[0,0,-.3]),p(SPH_S,0xff8a9a,[0,-.03,.27],[.035,.025,.02])]),mats.vcRough);
 hm.castShadow=true;outline(hm,.04);head.add(hm);
 const shut=new T.Mesh(merge([p(new T.TorusGeometry(.06,.014,4,10,PI),DK,[-.1,.05,.24],1,[0,0,PI]),p(new T.TorusGeometry(.06,.014,4,10,PI),DK,[.1,.05,.24],1,[0,0,PI])]),mats.vc);head.add(shut);
 const open=new T.Mesh(merge([p(SPH_S,0xf8f0a0,[-.1,.05,.22],.06),p(SPH_S,0xf8f0a0,[.1,.05,.22],.06),p(SPH_S,DK,[-.1,.05,.27],[.02,.045,.02]),p(SPH_S,DK,[.1,.05,.27],[.02,.045,.02])]),mats.vcGloss);open.visible=false;head.add(open);
 const tailPts=[];for(let i=0;i<=10;i++){const a=i/10*PI*1.1;tailPts.push(new T.Vector3(-.62+sin(a)*.1-i*.02,.12,cos(a)*.0+.1+i*.05))}
 const tail=new T.Group();tail.position.set(-.5,.15,0);body.add(tail);
 const tg=new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(-.25,0,.2),new T.Vector3(-.2,0,.55),new T.Vector3(.15,0,.7),new T.Vector3(.55,0,.62)]),24,.07,8,false);
 stripes(tg,Od,O,10,'x');const tm=new T.Mesh(tg,mats.vcRough);tm.castShadow=true;tail.add(tm);
 root.userData={body,head,tail,shut,open,state:'sleep',t:0};
 return root;
}

/* ---------------- 发光点 / 粒子 ---------------- */
function glowPoints(cap,additive){
 const pos=new Float32Array(cap*3),col=new Float32Array(cap*3),siz=new Float32Array(cap),alp=new Float32Array(cap);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));
 g.setAttribute('size',new T.BufferAttribute(siz,1));g.setAttribute('alpha',new T.BufferAttribute(alp,1));
 g.setDrawRange(0,0);
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,
  uniforms:{map:{value:additive?glowTex:dotTex},scale:{value:renderer.getSize(new T.Vector2()).y*renderer.getPixelRatio()*.5}},
  vertexShader:'attribute float size;attribute float alpha;attribute vec3 color;varying vec3 vC;varying float vA;uniform float scale;void main(){vC=color;vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-mv.z;gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform sampler2D map;varying vec3 vC;varying float vA;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vC,vA*t.a);}'});
 const points=new T.Points(g,m);points.frustumCulled=false;points.renderOrder=5;
 let n=0;
 return {points,cap,
  begin(){n=0},
  put(x,y,z,r,gg,b,s,a){if(n>=cap)return;const i=n++;pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;col[i*3]=r;col[i*3+1]=gg;col[i*3+2]=b;siz[i]=s;alp[i]=a},
  end(){g.setDrawRange(0,n);g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=g.attributes.size.needsUpdate=g.attributes.alpha.needsUpdate=true},
  resize(){m.uniforms.scale.value=renderer.getSize(new T.Vector2()).y*renderer.getPixelRatio()*.5}
 };
}
function particles(cap,additive){
 const gp=glowPoints(cap,additive);const ps=[];
 return {points:gp.points,gp,
  emit(o){if(ps.length<cap)ps.push(o)},
  update(dt){
   gp.begin();
   for(let i=ps.length-1;i>=0;i--){const q=ps[i];q.life-=dt;if(q.life<=0){ps.splice(i,1);continue}
    q.vy-=(q.g||0)*dt;const d=q.drag?max(0,1-q.drag*dt):1;q.vx*=d;q.vy*=d;q.vz*=d;
    q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;
    if(q.floor&&q.y<FLOOR+.03){q.y=FLOOR+.03;q.vy*=-.3;q.vx*=.6;q.vz*=.6}
    const u=q.life/q.max;const s=q.s*(q.grow?1+(1-u)*q.grow:1)*(q.shrink?u:1);
    gp.put(q.x,q.y,q.z,q.r,q.gg,q.b,s,(q.a||1)*min(1,u*2.2))}
   gp.end();
  },
  clear(){ps.length=0}
 };
}
const sparks=particles(LOW?280:480,true),puffs=particles(LOW?220:380,false);
scene.add(sparks.points,puffs.points);
const fx={
 burst(x,y,z,hex,n,spd=5,size=.4,life=.8){const c=lin(hex);for(let i=0;i<n;i++){const a=random()*PI*2,e=random()*PI-PI/2,v=spd*(.4+random()*.6);
  sparks.emit({x,y,z,vx:cos(a)*cos(e)*v,vy:sin(e)*v+spd*.4,vz:sin(a)*cos(e)*v*.6,g:7,drag:1.2,life:life*(.6+random()*.6),max:life*1.2,s:size*(.6+random()*.7),r:c.r*2,gg:c.g*2,b:c.b*2,shrink:1})}},
 ring(x,y,z,hex,n,spd=4,size=.35){const c=lin(hex);for(let i=0;i<n;i++){const a=i/n*PI*2;sparks.emit({x,y,z,vx:cos(a)*spd,vy:sin(a)*spd*.4,vz:sin(a)*spd*.8,drag:2.2,life:.55,max:.55,s:size,r:c.r*2,gg:c.g*2,b:c.b*2,shrink:1})}},
 puff(x,y,z,n=10,size=.6,spd=1.6,hex=0xf4f0ea){const c=lin(hex);for(let i=0;i<n;i++){const a=random()*PI*2;puffs.emit({x,y,z,vx:cos(a)*spd*(.4+random()),vy:random()*spd*.6,vz:sin(a)*spd*.5,drag:2.5,life:.7+random()*.4,max:1.1,s:size*(.6+random()*.6),grow:1.2,r:c.r,gg:c.g,b:c.b,a:.85})}},
 fluff(x,y,z,n,hex){const c=lin(hex);for(let i=0;i<n;i++){const a=random()*PI*2,v=2+random()*5;puffs.emit({x,y,z,vx:cos(a)*v,vy:2+random()*5,vz:sin(a)*v*.6,g:4,drag:1.6,floor:1,life:1.6+random(),max:2.6,s:.14+random()*.16,r:c.r,gg:c.g,b:c.b})}},
 confetti(x,y,z,n=40){const cs=[0xff3b5c,0xffd23a,0x3ce0a0,0x4aa8ff,0xff7ad0,0xffffff].map(lin);for(let i=0;i<n;i++){const c=cs[i%cs.length],a=random()*PI*2,v=2+random()*5;
  puffs.emit({x,y,z,vx:cos(a)*v,vy:3+random()*6,vz:sin(a)*v*.5,g:6,drag:1.4,floor:1,life:1.6+random(),max:2.4,s:.16+random()*.12,r:c.r*1.2,gg:c.g*1.2,b:c.b*1.2})}},
 coins(x,y,z,n){const c=lin(0xffd23a);for(let i=0;i<n;i++){const a=random()*PI*2,v=1.5+random()*3;sparks.emit({x,y,z,vx:cos(a)*v,vy:4+random()*5,vz:sin(a)*v*.4,g:9,drag:.6,life:1.1,max:1.1,s:.32,r:c.r*2.2,gg:c.g*2,b:c.b,shrink:0})}},
 update(dt){sparks.update(dt);puffs.update(dt)},
 clear(){sparks.clear();puffs.clear()},
 resize(){sparks.gp.resize();puffs.gp.resize();for(const gp of statics)gp.resize()}
};
const statics=[];


const LOOKS=[
 {name:'elf',body:0x2ea552,hat:0xe02a3c,skin:0xffd2ad,trim:0xffffff,boot:0xd8283a,cost:0},
 {name:'santa',body:0xd8233a,hat:0xd8233a,skin:0xffd2ad,trim:0xffffff,boot:0x2a1e24,cost:25},
 {name:'ginger',body:0xbd6c2e,hat:0xbd6c2e,skin:0xbd6c2e,trim:0xffffff,boot:0xbd6c2e,cost:60},
 {name:'penguin',body:0x23293a,hat:0x2f7fe0,skin:0xffffff,trim:0xffffff,boot:0xff9a1e,cost:100},
 {name:'deer',body:0x9c5a30,hat:0x2a9a52,skin:0xc78a5a,trim:0xf3e2c8,boot:0x4a2c1a,cost:150}
];
function part(geo,mat,x,y,z,sx=1,sy=sx,sz=sx,ol=true){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;if(ol)outline(m);return m;
}
function hero(look){
 const L=LOOKS[look]||LOOKS[0];
 const root=new T.Group(),body=new T.Group();root.add(body);
 const mBody=toon(L.body,.6),mSkin=toon(L.skin,.55),mHat=toon(L.hat,.6),mTrim=toon(L.trim,.8),mBoot=toon(L.boot,.5),mDark=toon(0x1b1420,.3),mWhite=new T.MeshBasicMaterial({color:0xffffff});
 const mBlush=new T.MeshBasicMaterial({color:lin(0xff8a9a),transparent:true,opacity:.7});
 // 身体：梨形
 const torso=new T.LatheGeometry([[0,0],[.2,.02],[.27,.12],[.26,.28],[.2,.4],[.12,.46],[0,.47]].map(p=>new T.Vector2(p[0],p[1])),16);
 const tor=part(torso,mBody,0,.16,0);body.add(tor);
 // 腿 + 靴
 const legs=[];
 for(const s of [-1,1]){const g=new T.Group();g.position.set(s*.11,.2,0);
  g.add(part(CYL,look===2?mBody:mDark,0,-.08,0,.065,.16,.065,false));
  const boot=part(SPH,mBoot,0,-.17,.04,.1,.075,.14);g.add(boot);
  if(look===0){const t=part(CONE,mBoot,0,-.13,.17,.045,.12,.045,false);t.rotation.x=-1.1;g.add(t)}
  body.add(g);legs.push(g)}
 // 手臂
 const arms=[];
 for(const s of [-1,1]){const g=new T.Group();g.position.set(s*.25,.5,0);
  const a=part(CYL,mBody,0,-.12,0,.06,.24,.06,false);g.add(a);
  g.add(part(SPH,look===3?mBody:look===2?mBody:toon(look===1?0xffffff:look===4?0x4a2c1a:0x2ea552,.6),0,-.26,0,.075));
  g.rotation.z=s*.35;body.add(g);arms.push(g)}
 // 头
 const head=new T.Group();head.position.set(0,.86,0);body.add(head);
 head.add(part(SPH,mSkin,0,0,0,.31,.29,.29));
 if(look===3){head.children[0].material=mBody;head.add(part(SPH,toon(0xffffff,.6),0,-.03,.1,.24,.22,.22,false))}
 // 脸
 for(const s of [-1,1]){
  head.add(part(SPH_S,mDark,s*.1,.02,.255,.045,.06,.03,false));
  const hl=new T.Mesh(SPH_S,mWhite);hl.position.set(s*.1+.015,.045,.282);hl.scale.setScalar(.014);head.add(hl);
  const bl=new T.Mesh(SPH_S,mBlush);bl.position.set(s*.17,-.06,.22);bl.scale.set(.05,.03,.02);head.add(bl);
 }
 const smile=new T.Mesh(new T.TorusGeometry(.05,.012,5,10,PI),look===2?mWhite:mDark);smile.position.set(0,-.07,.27);smile.rotation.z=PI;head.add(smile);
 // 造型
 let hat=null;
 if(look===0||look===1||look===3){
  hat=new T.Group();hat.position.set(0,.2,0);head.add(hat);
  hat.add(part(new T.TorusGeometry(.25,.07,8,18),mTrim,0,0,0,1,1,1,true));hat.children[0].rotation.x=PI/2;
  if(look===3){hat.children[0].material=toon(0x2563c0,.7)}
  const c1=part(CONE,mHat,0,.2,0,.24,.42,.24);hat.add(c1);
  const tip=new T.Group();tip.position.set(0,.4,0);hat.add(tip);
  const c2=part(CONE,mHat,.04,.08,0,.1,.2,.1,false);c2.rotation.z=-.6;tip.add(c2);
  tip.add(part(SPH,mTrim,.15,.12,0,.08));hat.userData.tip=tip;
 }
 if(look===0){for(const s of [-1,1]){const e=part(CONE,mSkin,s*.31,.02,0,.05,.18,.05,false);e.rotation.z=-s*1.2;head.add(e)}
  const col=new T.Mesh(new T.ConeGeometry(.3,.1,10,1,true),toon(0xe02a3c,.6));col.position.y=.62;col.rotation.x=PI;body.add(col);
  body.add(part(CYL,toon(0x4a2c1a,.5),0,.32,0,.272,.06,.272,false));body.add(part(new T.BoxGeometry(.1,.08,.04),mats.gold,0,.32,.27,1,1,1,false))}
 if(look===1){
  head.add(part(SPH,mTrim,0,-.13,.13,.22,.17,.17));
  for(const s of [-1,1]){const m=part(SPH_S,mTrim,s*.06,-.05,.27,.07,.035,.04,false);m.rotation.z=s*.3;head.add(m)}
  body.add(part(CYL,mDark,0,.32,0,.272,.07,.272,false));body.add(part(new T.BoxGeometry(.12,.09,.04),mats.gold,0,.32,.27,1,1,1,false));
  body.add(part(CYL,mTrim,0,.18,0,.205,.05,.205,false));
 }
 if(look===2){
  for(const s of [-1,1]){arms[s<0?0:1].add(part(new T.TorusGeometry(.06,.012,4,10),mWhite,0,-.2,0,1,1,1,false));arms[s<0?0:1].children[2].rotation.x=PI/2}
  [[.42,0xe8344e],[.33,0x34b06a],[.24,0xffffff]].forEach(([y,c])=>body.add(part(SPH_S,new T.MeshBasicMaterial({color:lin(c)}),0,y,.255,.035,.035,.02,false)));
  const bow=new T.Group();bow.position.set(0,.6,.18);body.add(bow);
  for(const s of [-1,1])bow.add(part(CONE,toon(0xe8344e,.5),s*.06,0,0,.05,.09,.05,false)).children;bow.children.forEach((c,i)=>c.rotation.z=(i?-1:1)*PI/2);
  const ic=new T.Mesh(new T.TorusGeometry(.12,.015,4,14,PI),mWhite);ic.position.set(0,.18,.2);ic.rotation.x=-.4;head.add(ic);
 }
 if(look===3){
  head.add(part(CONE,toon(0xff9a1e,.4),0,-.04,.32,.05,.12,.05,false));head.children[head.children.length-1].rotation.x=PI/2;
  body.add(part(SPH,toon(0xffffff,.65),0,.33,.12,.2,.2,.16,false));
 }
 if(look===4){
  const ant=toon(0xd9b98a,.6);
  for(const s of [-1,1]){const g=new T.Group();g.position.set(s*.14,.22,0);head.add(g);
   const a=part(CYL,ant,0,.14,0,.025,.28,.025,false);a.rotation.z=-s*.25;g.add(a);
   const b=part(CYL,ant,-s*.0,.16,0,.02,.14,.02,false);b.position.set(s*.08,.18,0);b.rotation.z=-s*1.1;g.add(b);
   const c=part(CYL,ant,0,.26,0,.02,.12,.02,false);c.position.set(s*.02,.28,0);c.rotation.z=s*.6;g.add(c);
   const e=part(SPH_S,mBody,s*.3,.06,0,.09,.05,.04,false);e.rotation.z=s*.5;head.add(e);}
  const nose=new T.Mesh(SPH,new T.MeshBasicMaterial({color:lin(0xff2a3a).multiplyScalar(1.4)}));nose.position.set(0,-.04,.3);nose.scale.setScalar(.065);head.add(nose);
  body.add(part(CYL,toon(0x2a9a52,.7),0,.6,0,.2,.08,.2,false));
  const sc=part(new T.BoxGeometry(.08,.22,.03),toon(0x2a9a52,.7),.12,.48,.2,1,1,1,false);body.add(sc);
  body.add(part(SPH,toon(0xe9cfa8,.7),0,.32,.12,.18,.17,.14,false));
 }
 const hand=new T.Group();hand.position.set(0,.36,.33);body.add(hand);
 root.userData={body,head,arms,legs,hat,hand};
 return root;
}

/* ---------------- 新猎物 ---------------- */
const geoCache={};
function cached(key,fn){return geoCache[key]||(geoCache[key]=fn())}
function mk(geo,mat,ol=.06){const m=new T.Mesh(geo,mat);m.castShadow=true;if(ol)outline(m,ol);return m}
function giftGeo(col,rib){return merge([p(BOX,col,[0,0,0],[1.5,1.3,1.5]),p(BOX,col,[0,.72,0],[1.62,.26,1.62]),p(BOX,rib,[0,.05,0],[1.56,1.36,.28]),p(BOX,rib,[0,.05,0],[.28,1.36,1.56]),
 p(TOR,rib,[-.24,.98,0],[.3,.24,.3],[0,0,.5]),p(TOR,rib,[.24,.98,0],[.3,.24,.3],[0,0,-.5]),p(SPH_S,rib,[0,.9,0],.13)])}
const GIFT_COL=[[0xe8344e,0xffd23a],[0x2f9e62,0xfff0c0],[0x3e7be0,0xffffff],[0xb05ad8,0xffd23a],[0xf2b632,0xd8203a]];
function chestGeo(wood,band){return merge([p(BOX,wood,[0,0,0],[1.7,1.05,1.15]),p(CYL,wood,[0,.52,0],[.58,1.7,.58],[0,0,PI/2]),
 ...[-.6,0,.6].map(x=>p(BOX,band,[x,.2,0],[.16,1.5,1.22])),p(BOX,band,[0,.12,.6],[.34,.38,.1]),p(SPH_S,0xff2a50,[0,.15,.66],.08)])}
const BALLOON_COL=[0xff4a6a,0x4ad0ff,0xffd23a,0x7cf268,0xd88aff];
const PREY={
 balloon(i){const c=BALLOON_COL[i%5];const g=new T.Group();
  g.add(mk(cached('bg'+i%5,()=>giftGeo(GIFT_COL[i%5][0],GIFT_COL[i%5][1])),mats.vcGloss));g.children[0].scale.setScalar(.5);g.children[0].position.y=-.35;
  const b=mk(cached('bb'+i%5,()=>merge([p(SPH,c,[0,0,0],[.75,.88,.75]),p(CONE,c,[0,-.92,0],[.14,.16,.14],[PI,0,0]),p(SPH_S,0xffffff,[-.25,.3,.5],[.14,.2,.08])])),mats.vcGloss);b.position.y=1.45;g.add(b);
  const str=new T.Mesh(new T.CylinderGeometry(.015,.015,1.05,4),new T.MeshBasicMaterial({color:0xf4f0e0}));str.position.y=.45;g.add(str);g.userData.float=b;return g},
 gift(i){const g=new T.Group();g.add(mk(cached('g'+i%5,()=>giftGeo(GIFT_COL[i%5][0],GIFT_COL[i%5][1])),mats.vcGloss));g.children[0].scale.setScalar(.62);return g},
 present(i){return PREY.gift(i+2)},
 candybox(i){const g=new T.Group();g.add(mk(cached('cb'+i%3,()=>merge([p(CYL,[0xff6aa8,0x7ad8ff,0xffd84a][i%3],[0,0,0],[.75,1.1,.75]),p(TOR,0xffffff,[0,.55,0],[.75,.75,.4],[PI/2,0,0]),p(SPH,0xfff0f6,[0,.75,0],[.6,.3,.6]),p(SPH_S,0xff2a50,[0,1.05,0],.2)])),mats.vcGloss));g.children[0].scale.setScalar(.75);return g},
 icegift(i){const g=PREY.gift(i);const ice=new T.Mesh(cached('icecube',()=>new T.BoxGeometry(1.3,1.25,1.3)),mats.ice);ice.position.y=.08;g.add(ice);return g},
 chest(){const g=new T.Group();g.add(mk(cached('ch',()=>chestGeo(0x7a3a1c,0xffc93c)),mats.vcGloss));g.children[0].scale.setScalar(.62);return g},
 icechest(){const g=PREY.chest();const ice=new T.Mesh(cached('icecube2',()=>new T.BoxGeometry(1.4,1.2,1.0)),mats.ice);ice.position.y=.1;g.add(ice);return g},
 goldchest(){const g=new T.Group();g.add(mk(cached('gch',()=>chestGeo(0xffc93c,0xff6aa8)),mats.vcGold));g.children[0].scale.setScalar(.62);return g},
 sack(){const g=new T.Group();g.add(mk(cached('sk',()=>merge([p(SPH,0xb8202e,[0,0,0],[1,1.05,.9]),p(CYL,0xb8202e,[0,.95,0],[.32,.35,.32]),p(TOR,0xffd23a,[0,.85,0],[.35,.35,.5],[PI/2,0,0]),
  p(BOX,0x3e7be0,[-.25,1.25,0],[.45,.45,.45],[0,.4,.3]),p(BOX,0x2f9e62,[.25,1.2,.1],[.4,.4,.4],[0,-.3,-.2]),p(SPH_S,0xffffff,[-.5,.3,.7],[.25,.2,.1])])),mats.vcRough));g.children[0].scale.setScalar(.62);return g},
 bomb(){const g=new T.Group();g.add(mk(cached('bm',()=>merge([p(SPH,0x2a2834,[0,0,0],.8),p(SPH,0x34303e,[0,.95,0],.55),p(SPH_S,0xff3a2a,[-.18,1.05,.45],.1),p(SPH_S,0xff3a2a,[.18,1.05,.45],.1),
  p(CONE,0xff8a1e,[0,.95,.65],[.09,.32,.09],[PI/2,0,0]),p(TOR,0xd8203a,[0,.55,0],[.55,.55,.6],[PI/2,0,0]),p(CYL,0xc9a87c,[0,1.55,0],[.05,.3,.05])])),mats.vcGloss));g.children[0].scale.setScalar(.55);g.userData.fuse=new T.Vector3(0,.95,0);return g},
 fish(i){const c=[0xff8a3a,0x4ab0ff,0xffd23a][i%3];const g=new T.Group();g.add(mk(cached('fs'+i%3,()=>merge([p(SPH,c,[0,0,0],[.85,.5,.38]),p(CONE,c,[-.95,0,0],[.42,.5,.12],[0,0,PI/2]),p(CONE,c,[0,.48,0],[.25,.3,.08]),
  p(SPH_S,0xffffff,[.5,.12,.28],.13),p(SPH_S,DK,[.55,.12,.36],.07),p(SPH,0xfff0d8,[.1,-.2,0],[.6,.25,.3])])),mats.vcGloss));g.children[0].scale.setScalar(.55);g.children[0].rotation.y=-PI/2;return g},
 gumdrop(i){const c=[0xff4a8a,0x7cf268,0x4ad0ff,0xffd23a,0xb87aff][i%5];const g=new T.Group();
  g.add(mk(cached('gd'+i%5,()=>merge([{g:new T.LatheGeometry([[0,0],[.7,0],[.75,.15],[.62,.7],[.35,1],[0,1.06]].map(a=>new T.Vector2(a[0],a[1])),18),c:lin(c)},...eyes(.18,.55,.6,.08)])),mats.vcGloss));g.children[0].scale.setScalar(.6);return g},
 power(type){const g=new T.Group();const b=new T.Mesh(cached('bub',()=>new T.SphereGeometry(.62,20,14)),mats.bubble);b.position.y=.7;g.add(b);
  const ic=new T.Group();ic.position.y=.7;g.add(ic);
  if(type==='rocket')ic.add(mk(cached('pr',()=>merge([p(CYL,0xffffff,[0,0,0],[.16,.5,.16]),p(CONE,0xff3a4a,[0,.38,0],[.16,.26,.16]),p(CONE,0xff3a4a,[0,-.2,.16],[.12,.2,.04]),p(CONE,0xff3a4a,[0,-.2,-.16],[.12,.2,.04]),p(SPH_S,0x4ad0ff,[0,.08,.15],.07)])),mats.vcGloss,.03));
  if(type==='magnet')ic.add(mk(cached('pm',()=>merge([p(new T.TorusGeometry(.22,.08,8,16,PI),0xe8344e,[0,0,0],1,[0,0,PI]),p(BOX,0xd8dde6,[-.22,.12,0],[.16,.14,.16]),p(BOX,0xd8dde6,[.22,.12,0],[.16,.14,.16])])),mats.vcGloss,.03));
  if(type==='freeze')ic.add(mk(cached('pf',()=>merge([0,1,2].map(k=>p(BOX,0xbfe8ff,[0,0,0],[.06,.6,.06],[0,0,k*PI/3])))),mats.vcGloss,.03));
  if(type==='clock')ic.add(mk(cached('pc',()=>merge([p(CYL,0xffffff,[0,0,0],[.3,.08,.3],[PI/2,0,0]),p(TOR,0xffd23a,[0,0,0],[.3,.3,.3]),p(BOX,0x1c1220,[0,.08,.05],[.03,.18,.02]),p(BOX,0x1c1220,[.05,0,.05],[.12,.03,.02])])),mats.vcGloss,.03));
  g.userData.icon=ic;return g},
 thief(){const h=hero(2);h.scale.setScalar(1.05);const s=new T.Mesh(cached('loot',()=>merge([p(SPH,0xffc93c,[0,0,0],[.28,.3,.24]),p(TOR,0xd8203a,[0,.25,0],[.1,.1,.1],[PI/2,0,0])])),mats.vcGold);s.position.set(0,.6,-.28);h.userData.body.add(s);return h},
 penguin(){const h=hero(3);h.scale.setScalar(1.05);return h},
 elf(){const h=hero(0);h.scale.setScalar(1.05);return h},
 cat(){const h=hero(4);h.scale.setScalar(1.05);return h}
};
function prey(type,i){
 let g;
 if(PREY[type])g=PREY[type](i||0);
 else if(type==='rocket'||type==='magnet'||type==='freeze'||type==='clock')g=PREY.power(type);
 else if(type==='bigteddy'){g=toy('teddy');g.scale.setScalar(1.6);const w=new T.Group();w.add(g);g.position.y=.9;g=w}
 else{const t=toy(type);t.position.y=.5;g=new T.Group();g.add(t)}
 g.traverse(o=>{if(o.isMesh)o.castShadow=true});
 return g;
}

/* ---------------- 雪橇 + 圣诞老人 + 钓竿 ---------------- */
function sleigh(){
 const root=new T.Group();
 const runner=[];for(let i=0;i<=16;i++){const u=i/16;runner.push(new T.Vector3(0,u<.8?0:sin((u-.8)/.2*PI*.8)*.45,1.2-u*2.6+(u>.8?-.1:0)))}
 const rg=new T.TubeGeometry(new T.CatmullRomCurve3(runner),30,.06,8,false);
 const parts=[];for(const s of [-1,1])parts.push({g:rg,m:M4(s*.75,0,0),c:lin(0xffc93c)},p(BOX,0xffc93c,[s*.75,.22,-.4],[.08,.4,.08]),p(BOX,0xffc93c,[s*.75,.22,.6],[.08,.4,.08]));
 parts.push(p(BOX,0xc8142e,[0,.65,.1],[1.7,.55,2.1]),p(BOX,0xc8142e,[0,1.0,.95],[1.75,.85,.3]),p(BOX,0xffc93c,[0,1.45,.95],[1.8,.1,.36]),p(BOX,0x6a2a14,[0,.92,.15],[1.5,.08,1.7]),
  p(BOX,0xc8142e,[0,.85,-.95],[1.7,.4,.25],[.3,0,0]),p(BOX,0xffc93c,[0,1.08,-1.02],[1.75,.08,.3],[.3,0,0]));
 for(const s of [-1,1])parts.push(p(BOX,0xffc93c,[s*.86,.95,.1],[.06,.12,2.15]));
 const body=mk(merge(parts),mats.vcGloss,.04);root.add(body);
 const santa=hero(1);santa.scale.setScalar(1.35);santa.position.set(.15,.75,.25);santa.rotation.y=PI;root.add(santa);
 // 礼物袋（越钓越鼓）
 const sack=mk(merge([p(SPH,0x2a8a4a,[0,0,0],[1,1,.9]),p(CYL,0x2a8a4a,[0,.9,0],[.28,.3,.28]),p(TOR,0xffd23a,[0,.8,0],[.3,.3,.45],[PI/2,0,0])]),mats.vcRough,.05);
 sack.position.set(-.45,1.25,.55);sack.scale.setScalar(.45);root.add(sack);
 // 钓竿：拐杖糖
 const rod=new T.Group();rod.position.set(.55,1.55,-.1);root.add(rod);
 const rp=[];for(let i=0;i<=10;i++)rp.push(new T.Vector3(0,i*.2,-i*.12));
 const rgeo=new T.TubeGeometry(new T.CatmullRomCurve3(rp),24,.05,8,false);stripes(rgeo,0xe0203a,0xfff8f0,9,'y',.5);
 rod.add(mk(rgeo,mats.vcGloss,0));
 const tip=new T.Object3D();tip.position.set(0,2,-1.2);rod.add(tip);
 root.userData={santa,sack,rod,tip,body};
 return root;
}
/* ---------------- 拐杖糖钩 / 糖绳 ---------------- */
const HOOK_STYLE=[[0xe0203a,0xfff8f0],[0x2a9a52,0xfff8f0],[0xffc93c,0xfff2c0]];
function hook(style){
 const pts=[];for(let i=0;i<=8;i++)pts.push(new T.Vector3(0,1.1-i*.12,0));for(let i=1;i<=12;i++){const a=i/12*PI*1.1;pts.push(new T.Vector3(0,.14-sin(a)*.3,-(.3-cos(a)*.3)+0))}
 const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),48,.1,10,false);const c=HOOK_STYLE[style||0];stripes(g,c[0],c[1],8,'y',.6);
 const m=mk(g,style===2?mats.vcGold:mats.vcGloss,.03);const root=new T.Group();root.add(m);
 const glint=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:lin(0xfff2b0),transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false}));glint.scale.setScalar(.9);glint.position.y=.4;root.add(glint);
 root.userData={glint};return root;
}
const ropeMat=new T.MeshStandardMaterial({color:lin(0xfff0d0),roughness:.4,emissive:lin(0x302010)});
function rope(){const g=new T.Group();const segs=[];for(let i=0;i<6;i++){const m=new T.Mesh(new T.CylinderGeometry(.035,.035,1,6),ropeMat);m.visible=false;g.add(m);segs.push(m)}
 const up=new T.Vector3(0,1,0),d=new T.Vector3();
 g.userData={set(pts,thick,col){for(let i=0;i<segs.length;i++){const m=segs[i];if(i>=pts.length-1){m.visible=false;continue}const a=pts[i],b=pts[i+1];d.subVectors(b,a);const L=d.length();if(L<1e-3){m.visible=false;continue}
   m.visible=true;m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(up,d.normalize());m.scale.set(thick,L,thick)}
  ropeMat.color.copy(col);ropeMat.emissive.copy(col).multiplyScalar(.25)}};return g}

/* ---------------- 场景 ---------------- */
function skyDome(top,mid,bot){const m=new T.Mesh(new T.SphereGeometry(200,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
 uniforms:{a:{value:lin(top)},b:{value:lin(mid)},c:{value:lin(bot)}},
 vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 a,b,c;varying vec3 vP;void main(){float y=vP.y;vec3 col=y>0.?mix(b,a,pow(clamp(y*1.5,0.,1.),.7)):mix(b,c,clamp(-y*4.,0.,1.));gl_FragColor=vec4(col,1.);}'}));m.renderOrder=-10;return m}
function starPts(n){const gp=glowPoints(n,true);gp.begin();for(let i=0;i<n;i++){const a=random()*PI*2,y=.15+random()*.8,h=sqrt(1-y*y),r=150;const b=.5+random()*.7;gp.put(cos(a)*h*r,y*r,sin(a)*h*r-40,b,b,b*1.1,2.5+random()*2,1)}gp.end();gp.points.material.uniforms.scale.value=1;return gp}
function pine(x,z,h,parts,lights){parts.push(p(CYL,0x4a2c1a,[x,h*.12,z],[.14,h*.25,.14]));for(let i=0;i<4;i++){const u=i/4,r=h*.34*(1-u*.7),y=h*.22+u*h*.6;parts.push(p(CONE,i%2?0x1d6a3e:0x175834,[x,y+h*.13,z],[r,h*.34,r],[0,random()*3,0]),p(CONE,0xe8f0ff,[x,y+h*.2,z],[r*.75,h*.16,r*.75]))}
 if(lights)for(let i=0;i<8;i++){const u=i/8,a=i*2.4,r=h*.3*(1-u*.7);lights.push([x+cos(a)*r,h*.25+u*h*.6,z+sin(a)*r])}}
function lightString(x0,y0,z0,x1,y1,z1,n,sag,out){for(let i=0;i<=n;i++){const u=i/n;out.push([x0+(x1-x0)*u,y0+(y1-y0)*u-sin(u*PI)*sag,z0+(z1-z0)*u])}}
const PAL=[0xff4a5a,0xffd23a,0x4ae0a0,0x4aa8ff,0xff8ad8].map(lin);
function finishLights(g,lights,size){const gp=glowPoints(lights.length,true);gp.begin();lights.forEach((l,i)=>{const c=l[3]?lin(l[3]):PAL[i%5];gp.put(l[0],l[1],l[2],c.r*1.6,c.g*1.6,c.b*1.6,size||.35,1)});gp.end();g.add(gp.points);statics.push(gp);return gp}
function world(id,st){
 const g=new T.Group();const parts=[],lights=[];
 const ground=(mat,w,d,x,z)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),mat);m.rotation.x=-PI/2;m.position.set(x||0,0,z===undefined?-6:z);m.receiveShadow=true;g.add(m);return m};
 const cfg={market:{sky:[0x05091e,0x1c2a5e,0x3a3060],fog:0x1a2250,hemi:[0xa8c0ff,0x302030,.7],key:[0xffe0c0,1.0]},
  lake:{sky:[0x030a20,0x123a6a,0x2a5a8a],fog:0x18386a,hemi:[0xa0d8ff,0x203040,.8],key:[0xcfe8ff,1.0]},
  roof:{sky:[0x040818,0x1a2458,0x3a3a78],fog:0x1a2456,hemi:[0xaab8ff,0x302028,.65],key:[0xdfe6ff,.95]},
  factory:{sky:[0x2a1408,0x4a2410,0x2a1408],fog:0x3a2010,hemi:[0xffd8a8,0x402010,.85],key:[0xffd8a0,1.1]},
  castle:{sky:[0x2a0a40,0x7a3a8a,0xff9ac8],fog:0x6a3a7a,hemi:[0xffd0f0,0x502040,.85],key:[0xfff0f8,1.0]}}[id];
 g.add(skyDome(...cfg.sky));
 if(id!=='factory'){const sp=starPts(LOW?120:220);g.add(sp.points);statics.push(sp)}
 if(id==='market'){
  ground(mats.cobble,11,24,0,-6);ground(mats.snow,40,40,0,-10).position.y=-.02;
  for(const s of [-1,1])for(let k=0;k<4;k++){const z=-2-k*4.2,x=s*6.1;
   parts.push(p(BOX,0x6a3a20,[x,1,z],[2.2,2,2.6]),p(BOX,0xffe2a0,[x-s*1.12,1.05,z],[.05,.9,2.2]));
   for(let j=0;j<6;j++)parts.push(p(BOX,j%2?0xfff4f0:0xd8203a,[x-s*.2,2.25,z-1.1+j*.44],[2.7,.2,.46],[0,0,-s*.35]));
   for(let j=0;j<4;j++)parts.push(p(SPH_S,[0xffd23a,0xd8203a,0x2a9a52,0xffffff][j],[x-s*1.15,1.55,z-.8+j*.5],.13));
   lightString(x-s*1.4,2.0,z-1.2,x-s*1.4,2.0,z+1.2,6,.15,lights)}
  parts.push(p(CYL,0x4a2c1a,[0,.8,-18.5],[.4,1.6,.4]));for(let i=0;i<5;i++){const r=3.4-i*.6,y=1.6+i*1.4;parts.push(p(CONE,i%2?0x1d6a3e:0x175834,[0,y+.9,-18.5],[r,2.2,r]))}
  parts.push(p(new T.OctahedronGeometry(.6),0xffd23a,[0,9.4,-18.5],1));
  for(let k=0;k<40;k++){const y=2+k/40*6.5,r=(3.4-(y-1.6)/1.4*.6)*.95,a=k*2.4;lights.push([sin(a)*r,y,-18.5+cos(a)*r*.6])}
  for(let k=0;k<5;k++)lightString(-4.6,4.2,-3-k*3,4.6,4.2,-3-k*3,12,.6,lights);
  pine(-6,-15,4,parts,lights);pine(6.2,-15.5,4.5,parts,lights);pine(-8,-8,5,parts);pine(8.5,-9,5,parts);
 }
 if(id==='lake'){
  ground(mats.iceGround,11,22,0,-6.5);ground(mats.snow,44,44,0,-10).position.y=-.02;
  for(let i=0;i<30;i++){const s=i%2?1:-1;parts.push(p(SPH,0xf0f6ff,[s*(5.6+random()*1.5),-.3,2-i*.62],[1.2+random(),.7,1.1]))}
  parts.push(p(SPH,0xf0f6ff,[0,-.4,-17.5],[8,1,2]));
  for(let i=0;i<10;i++)pine((i%2?1:-1)*(7+random()*3),-2-i*1.7,3+random()*2.5,parts,i%3?null:lights);
  for(let i=0;i<6;i++)pine(-8+i*3.2,-19-random()*2,4+random()*3,parts,lights);
  for(const h of st.holes){parts.push(p(CYL,0xe8f2ff,[h.x,.02,h.z],[.95,.1,.95]));const hm=new T.Mesh(new T.CircleGeometry(.78,24),mats.dark);hm.rotation.x=-PI/2;hm.position.set(h.x,.075,h.z);g.add(hm)}
  // 极光
  const au=new T.Mesh(new T.PlaneGeometry(160,40),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,uniforms:{t:{value:0}},
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 vUv;uniform float t;void main(){float x=vUv.x*8.;float w=.45+.18*sin(x*.7+t*.3)+.08*sin(x*2.3-t*.5);float b=exp(-pow((vUv.y-w)*5.,2.));float c=.6+.4*sin(x*6.+t);vec3 col=mix(vec3(.2,1.,.7),vec3(.6,.4,1.),vUv.y);float a=b*c*.7*smoothstep(0.,.2,vUv.x)*smoothstep(1.,.8,vUv.x);gl_FragColor=vec4(col*a,a);}'}));
  au.position.set(0,28,-80);g.add(au);g.userData.aurora=au;
 }
 if(id==='roof'){
  const roof=ground(mats.tiles,10.5,20,0,-6.5);
  ground(mats.snow,10.5,.6,0,3.4).position.y=.04;
  for(const s of [-1,1]){parts.push(p(BOX,0xf2f6ff,[s*5.35,.12,-6.5],[.3,.3,20]));for(let k=0;k<26;k++)parts.push(p(CONE,0xd8f0ff,[s*5.35,-.25,3-k*.78],[.07,.45+random()*.4,.07],[PI,0,0]))}
  for(const c of st.chim){parts.push(p(BOX,0x9a3a2a,[c.x,.75,c.z],[1.05,1.5,1.05]),p(BOX,0xa84a36,[c.x,1.55,c.z],[1.25,.22,1.25]),p(BOX,0xf2f6ff,[c.x,1.72,c.z],[1.3,.14,1.3]));
   const hm=new T.Mesh(new T.PlaneGeometry(.85,.85),new T.MeshBasicMaterial({color:lin(0x100808)}));hm.rotation.x=-PI/2;hm.position.set(c.x,1.8,c.z);g.add(hm);
   lights.push([c.x,1.9,c.z,0xffb060])}
  for(let i=0;i<14;i++){const x=-16+i*2.5,h=2+random()*3,z=-22-random()*6;parts.push(p(BOX,[0x2a3060,0x30386a,0x262a52][i%3],[x,h/2-4,z],[2.2,h,2]),p(CONE,0x3a2a40,[x,h-3.4,z],[1.7,1.4,1.7],[0,PI/4,0]),p(CONE,0xe8f0ff,[x,h-3.1,z],[1.2,.6,1.2],[0,PI/4,0]));
   for(let k=0;k<3;k++)if(random()<.7)lights.push([x-.6+k*.6,h-4.6,z+1.05,0xffc070])}
  lightString(-5,1.2,-16,5,1.2,-16,14,.3,lights);
 }
 if(id==='factory'){
  ground(mats.wood,12,24,0,-6);
  for(const b of st.belts){const bl=new T.Mesh(new T.BoxGeometry(11,.18,1.5),mats.belt);bl.position.set(0,.09,b.z);bl.receiveShadow=true;g.add(bl);
   parts.push(p(BOX,0x8a8f9a,[0,.2,b.z-.8],[11,.12,.12]),p(BOX,0x8a8f9a,[0,.2,b.z+.8],[11,.12,.12]));
   for(const s of [-1,1])parts.push(p(BOX,0x5a6070,[s*5.7,.6,b.z],[1,1.2,1.8]),p(BOX,0xffd23a,[s*5.7,1.3,b.z],[1.1,.2,1.9]),p(CYL,0xffd23a,[s*5.15,.8,b.z],[.25,.05,.25],[0,0,PI/2]));
   lights.push([-(Math.sign(b.v))*5.2,1.5,b.z,0x7cf268],[(Math.sign(b.v))*5.2,1.5,b.z,0xff4a5a])}
  for(const s of [-1,1])for(let k=0;k<4;k++){const z=-1-k*4.4;parts.push(p(BOX,0x7a4a2a,[s*7.2,1.6,z],[2,3.2,3]),p(CYL,0xb8bec8,[s*6.2,2.6,z],[.6,.25,.6],[0,0,PI/2]),p(TOR,0xffd23a,[s*6.15,2.6,z],[.45,.45,.45],[0,PI/2,0]));lights.push([s*6.15,3.4,z,0xffd23a])}
  parts.push(p(BOX,0x6a3a20,[0,4,-17.5],[16,8,1]),p(CYL,0xe0203a,[-3,5,-16.8],[.6,6,.6]),p(CYL,0x2a9a52,[3,5,-16.8],[.6,6,.6]),p(BOX,0xffd23a,[0,3,-16.9],[4,2,.4]));
  for(let k=0;k<6;k++){const x=-5+k*2;parts.push(p(CYL,0x2a2a30,[x,6.5,-8],[.02,3,.02]),p(CONE,0x3a3a44,[x,5,-8],[.5,.5,.5]));lights.push([x,4.7,-8,0xffd8a0])}
  g.userData.belt=mats.belt.map;
 }
 if(id==='castle'){
  ground(mats.candy,11,22,0,-6.5);
  const wallMat=std({vertexColors:true,roughness:.25,envMapIntensity:1,emissive:lin(0x401028)});
  for(const w of st.walls){const L=hypot(w.x1-w.x0,w.z1-w.z0);const geo=new T.CylinderGeometry(.22,.22,L,14,1);stripes(geo,0xff4a8a,0xfff0f6,6,'y',0);
   const m=new T.Mesh(geo,wallMat);m.position.set((w.x0+w.x1)/2,.35,(w.z0+w.z1)/2);m.rotation.set(0,-Math.atan2(w.z1-w.z0,w.x1-w.x0),PI/2);m.castShadow=true;g.add(m);
   for(const e of [[w.x0,w.z0],[w.x1,w.z1]])parts.push(p(SPH,0xffd23a,[e[0],.35,e[1]],.3));
   lightString(w.x0,.62,w.z0,w.x1,.62,w.z1,6,0,lights)}
  for(let i=0;i<10;i++){const s=i%2?1:-1,z=1-i*1.9,x=s*(6+random()*1.5);parts.push(p(CYL,0xfff0f6,[x,1,z],[.07,2,.07]),p(CYL,[0xff4a8a,0x4ad0ff,0xffd23a,0x7cf268][i%4],[x,2.2,z],[.6,.15,.6],[PI/2,0,0]),p(TOR,0xffffff,[x,2.2,z],[.42,.42,.6]))}
  for(let i=0;i<5;i++){const x=-6+i*3,h=4+(i%2)*2;parts.push(p(CYL,[0xffb8d8,0xd8b8ff][i%2],[x,h/2,-19],[1,h,1]),p(CONE,[0xff4a8a,0x8a4aff][i%2],[x,h+1,-19],[1.3,2,1.3]),p(SPH,0xffd23a,[x,h+2.1,-19],.2));lights.push([x,h+2.1,-19,0xffd23a])}
  parts.push(p(BOX,0xffc8e4,[0,2,-19.5],[14,4,1]));
 }
 if(parts.length){const m=new T.Mesh(merge(parts),mats.vcFlat.clone());m.material.flatShading=false;m.castShadow=true;m.receiveShadow=true;g.add(m)}
 const gl=finishLights(g,lights,id==='market'?.32:.36);
 g.userData.cfg=cfg;g.userData.lights=gl;
 g.userData.update=(t)=>{if(g.userData.aurora)g.userData.aurora.material.uniforms.t.value=t};
 return g;
}
// 瞄准点
const aim=glowPoints(80,true);scene.add(aim.points);statics.push(aim);


/* ======================= v3：大小镇 ======================= */
// 把一个多网格的组（含描边）烘焙成一个带顶点色的几何体，用于实例化
function bake(group){
 group.updateMatrixWorld(true);
 const inv=new T.Matrix4().copy(group.matrixWorld).invert();
 const parts=[];
 group.traverse(o=>{
  if(!o.isMesh||!o.geometry||!o.visible)return;
  const m=o.material;if(!m||m.side===T.BackSide||m.transparent&&m.opacity<.5)return;
  const mm=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
  const col=m.vertexColors?null:(m.color?m.color.clone():new T.Color(1,1,1));
  parts.push({g:o.geometry,m:mm,c:col});
 });
 return merge(parts);
}
function scaleGeo(g,s,y){g.scale(s,s,s);if(y)g.translate(0,y,0);g.computeBoundingSphere();return g}
const TT={};   // type -> {geo, mat}
function defType(id,geo,mat,ol){geo.computeBoundingSphere();TT[id]={geo,mat:mat||mats.vcGloss,ol:ol===undefined?.05:ol}}
// 小东西
defType('candy',scaleGeo(toyGeo.cane.geo.clone(),.45,.45),mats.vcGloss);
defType('balloon',scaleGeo(bake(PREY.balloon(0)),.9,.4),mats.vcGloss);
defType('duck',scaleGeo(toyGeo.duck.geo.clone(),.5,.45),mats.vcGloss);
defType('fish',scaleGeo(bake(PREY.fish(0)),1.1),mats.vcGloss);
defType('gift',scaleGeo(bake(PREY.gift(0)),1.05,.45),mats.vcGloss);
defType('robot',scaleGeo(toyGeo.robot.geo.clone(),.55,.55),mats.vcMetal);
defType('gumdrop',scaleGeo(bake(PREY.gumdrop(0)),1.1),mats.vcGloss);
defType('penguin',scaleGeo(bake(hero(3)),1.25),mats.vc);
defType('elf',scaleGeo(bake(hero(0)),1.3),mats.vc);
defType('thief',scaleGeo(bake(PREY.thief()),1.3),mats.vc);
defType('teddy',scaleGeo(toyGeo.teddy.geo.clone(),.7,.65),mats.vcRough);
defType('snowman',merge([p(SPH,0xf4f8ff,[0,.7,0],.75),p(SPH,0xf4f8ff,[0,1.55,0],.52),p(SPH,0xf4f8ff,[0,2.15,0],.36),p(SPH_S,DK,[-.12,2.22,.32],.05),p(SPH_S,DK,[.12,2.22,.32],.05),
 p(CONE,0xff8a1e,[0,2.12,.42],[.06,.28,.06],[PI/2,0,0]),p(TOR,0xd8203a,[0,1.9,0],[.36,.36,.5],[PI/2,0,0]),p(CYL,0x1c1220,[0,2.55,0],[.3,.35,.3]),p(CYL,0x1c1220,[0,2.38,0],[.45,.05,.45]),
 p(CYL,0x6a3a20,[-.62,1.6,0],[.04,.7,.04],[0,0,1.1]),p(CYL,0x6a3a20,[.62,1.6,0],[.04,.7,.04],[0,0,-1.1])]),mats.vc);
defType('sack',scaleGeo(bake(PREY.sack()),1.5),mats.vcRough);
defType('sled',merge([p(BOX,0xd8203a,[0,.55,0],[1.1,.35,1.8]),p(BOX,0xffc93c,[0,.75,0],[1.15,.08,1.85]),p(BOX,0x6a3a20,[-.45,.18,0],[.08,.08,2.1]),p(BOX,0x6a3a20,[.45,.18,0],[.08,.08,2.1]),
 p(TOR,0x6a3a20,[-.45,.35,-1.05],[.2,.2,.2],[0,PI/2,0]),p(TOR,0x6a3a20,[.45,.35,-1.05],[.2,.2,.2],[0,PI/2,0]),p(BOX,0x6a3a20,[-.45,.36,.4],[.06,.36,.06]),p(BOX,0x6a3a20,[.45,.36,.4],[.06,.36,.06])]),mats.vcGloss);
// 汽车（车身白色，用实例色染）
defType('car',merge([p(BOX,0xffffff,[0,.62,0],[1.5,.6,2.8]),p(BOX,0xffffff,[0,1.12,.15],[1.3,.55,1.5]),p(BOX,0x9fd4f0,[0,1.14,.15],[1.34,.4,1.2]),
 ...[[-.72,.32,-.9],[.72,.32,-.9],[-.72,.32,.9],[.72,.32,.9]].map(q=>p(CYL,0x1c1c24,q,[.32,.22,.32],[0,0,PI/2])),p(SPH_S,0xfff2b0,[-.5,.65,-1.42],.12),p(SPH_S,0xfff2b0,[.5,.65,-1.42],.12),
 p(BOX,0xf4f8ff,[0,1.42,.15],[1.3,.1,1.5]),p(BOX,0x2a9a52,[0,1.55,.15],[.9,.18,.25])]),mats.vcGloss);
defType('reindeer',scaleGeo(bake(hero(4)),2.0),mats.vc);
// 摊位
defType('stall',merge([p(BOX,0x7a4a2a,[0,1,0],[2.6,2,2]),p(BOX,0xffe2a0,[0,1.2,1.01],[2.2,.8,.05]),
 ...[0,1,2,3,4,5].map(j=>p(BOX,j%2?0xfff4f0:0xd8203a,[-1.25+j*.5,2.35,.2],[.5,.18,2.5],[.3,0,0])),
 ...[0,1,2,3].map(j=>p(SPH_S,[0xffd23a,0xd8203a,0x2a9a52,0x4aa8ff][j],[-.75+j*.5,1.65,1.05],.14)),p(BOX,0xffffff,[0,2.75,1.1],[1.2,.35,.06])]),mats.vcGloss);
// 松树
{const parts=[p(CYL,0x4a2c1a,[0,.6,0],[.22,1.2,.22])];for(let i=0;i<4;i++){const u=i/4,r=1.6*(1-u*.7),y=1.1+u*3;parts.push(p(CONE,i%2?0x1d6a3e:0x175834,[0,y+.65,0],[r,1.7,r],[0,i,0]),p(CONE,0xe8f0ff,[0,y+1.0,0],[r*.72,.8,r*.72],[0,i,0]))}defType('pine',merge(parts),mats.vcFlat)}
// 工厂机器
defType('machine',merge([p(BOX,0x8a4a2a,[0,1.4,0],[3,2.8,2.6]),p(BOX,0xb8bec8,[0,2.9,0],[2.4,.3,2]),p(CYL,0xb8bec8,[-.8,3.5,0],[.3,1.2,.3]),p(CYL,0x2a2a30,[-.8,4.2,0],[.38,.2,.38]),
 p(TOR,0xffd23a,[1.52,1.8,0],[.55,.55,.6],[0,PI/2,0]),p(TOR,0xffd23a,[1.52,1,.6],[.35,.35,.5],[0,PI/2,0]),p(BOX,0xe8344e,[0,1.9,1.31],[.6,.4,.05]),p(BOX,0x7cf268,[.8,1.9,1.31],[.3,.3,.05]),p(BOX,0x2a2a30,[0,.6,1.31],[1.6,.8,.05])]),mats.vcGloss);
// 房子（墙白色，用实例色染）
{const w=4,d=4,h=3.6;const parts=[p(BOX,0xffffff,[0,h/2,0],[w,h,d])];
 const rf=new T.Shape();rf.moveTo(-w/2-.4,0);rf.lineTo(0,2);rf.lineTo(w/2+.4,0);rf.lineTo(-w/2-.4,0);const rg=new T.ExtrudeGeometry(rf,{depth:d+.5,bevelEnabled:false});rg.translate(0,0,-(d+.5)/2);
 parts.push({g:rg,m:M4(0,h,0),c:lin(0x7a2a24)});
 const sr=new T.Shape();sr.moveTo(-w/2-.5,-.02);sr.lineTo(0,2.12);sr.lineTo(w/2+.5,-.02);sr.lineTo(w/2+.15,-.02);sr.lineTo(0,1.75);sr.lineTo(-w/2-.15,-.02);const sg=new T.ExtrudeGeometry(sr,{depth:d+.6,bevelEnabled:false});sg.translate(0,0,-(d+.6)/2);
 parts.push({g:sg,m:M4(0,h+.08,0),c:lin(0xf2f6ff)},p(BOX,0x8a3a2a,[w*.25,h+1.5,-.6],[.6,1.5,.6]),p(BOX,0xf2f6ff,[w*.25,h+2.3,-.6],[.75,.2,.75]),p(BOX,0x4a2a18,[-w*.22,.9,d/2+.03],[.9,1.8,.08]),
  p(TOR,0x2a8a4a,[-w*.22,2.1,d/2+.1],[.28,.28,.28]),p(BOX,0xffc870,[w*.22,1.6,d/2+.03],[.8,.8,.06]),p(BOX,0xffc870,[-w*.22,2.9,d/2+.03],[.7,.6,.06]),p(BOX,0xffc870,[w*.22,2.9,d/2+.03],[.7,.6,.06]),p(BOX,0xf2f6ff,[w*.22,1.15,d/2+.1],[.95,.1,.2]));
 defType('house',merge(parts),mats.vc)}
defType('tower',merge([p(CYL,0xffb8d8,[0,2.4,0],[1.3,4.8,1.3]),p(CYL,0xfff0f6,[0,4.9,0],[1.5,.3,1.5]),p(CONE,0xff4a8a,[0,6.1,0],[1.6,2.4,1.6]),p(SPH,0xffd23a,[0,7.4,0],.25),
 p(TOR,0xff4a8a,[0,1.5,0],[1.32,1.32,.4],[PI/2,0,0]),p(TOR,0x4ad0ff,[0,3,0],[1.32,1.32,.4],[PI/2,0,0]),p(BOX,0x8a4a6a,[0,.8,1.25],[.7,1.4,.1])]),mats.vcGloss);
// 集市巨树
{const parts=[p(CYL,0x4a2c1a,[0,1,0],[.6,2,.6]),p(CYL,0xb8202e,[0,.5,0],[1.6,1,1.6])];for(let i=0;i<6;i++){const r=4.2-i*.65,y=2+i*1.6;parts.push(p(CONE,i%2?0x1d6a3e:0x175834,[0,y+1.1,0],[r,2.6,r],[0,i,0]))}
 parts.push(p(new T.OctahedronGeometry(1),0xffd23a,[0,13,0],.8));
 const orn=[0xd81e3a,0xffc93c,0x4aa8ff,0xe8e8f0,0xb05ad8];for(let k=0;k<40;k++){const y=2.6+(k/40)*9,r=max(.5,4.2-(y-2)/1.6*.65)*.92,a=k*2.4;parts.push(p(SPH_S,orn[k%5],[cos(a)*r,y,sin(a)*r],.28))}
 defType('bigtree',merge(parts),mats.vcGloss)}
// 糖果城堡
{const parts=[p(BOX,0xffc8e4,[0,2.2,0],[6,4.4,4]),p(BOX,0xfff0f6,[0,4.55,0],[6.3,.3,4.3])];
 for(const [x,z] of [[-3,-2],[3,-2],[-3,2],[3,2]])parts.push(p(CYL,0xffb8d8,[x,3,z],[1,6,1]),p(CONE,0xb87aff,[x,7,z],[1.3,2,1.3]),p(SPH,0xffd23a,[x,8.1,z],.22));
 parts.push(p(CYL,0xffd8ec,[0,5.6,0],[1.3,2.4,1.3]),p(CONE,0xff4a8a,[0,8,0],[1.7,2.6,1.7]),p(SPH,0xffd23a,[0,9.5,0],.3),p(BOX,0x8a4a6a,[0,1.2,2.02],[1.4,2.4,.1]),
  ...[-2,-1,0,1,2].map(i=>p(BOX,i%2?0x4ad0ff:0xff4a8a,[i*1.1,4.9,2.1],[.5,.5,.2])));
 defType('castle',merge(parts),mats.vcGloss)}

// —— 吊万物：路边小件 + 超大件 ——
defType('mailbox',merge([p(BOX,0xd8203a,[0,.95,0],[.55,.7,.45]),p(CYL,0xd8203a,[0,1.3,0],[.275,.45,.275],[PI/2,0,0]),p(CYL,0x2a2a30,[0,.3,0],[.08,.6,.08]),p(BOX,0x1c1220,[0,1.05,.24],[.3,.05,.02]),p(BOX,0xf2f6ff,[0,1.52,0],[.6,.1,.5])]),mats.vcGloss);
defType('bench',merge([p(BOX,0x8a5a30,[0,.5,0],[1.8,.1,.55]),p(BOX,0x8a5a30,[0,.85,-.25],[1.8,.4,.08]),p(BOX,0x2a2a30,[-.75,.25,0],[.08,.5,.5]),p(BOX,0x2a2a30,[.75,.25,0],[.08,.5,.5]),p(BOX,0xf2f6ff,[0,.58,0],[1.7,.06,.5])]),mats.vc);
defType('lamp',merge([p(CYL,0x1c2030,[0,1.7,0],[.08,3.4,.08]),p(CYL,0x1c2030,[0,.15,0],[.22,.3,.22]),p(BOX,0x2a3040,[0,3.45,0],[.4,.4,.4]),p(BOX,0xffe08a,[0,3.42,0],[.3,.3,.42]),p(CONE,0x2a3040,[0,3.8,0],[.32,.3,.32]),p(TOR,0x2a9a52,[0,2.6,0],[.2,.2,.3],[PI/2,0,0]),p(SPH_S,0xd8203a,[0,2.42,.18],.08)]),mats.vcGloss);
{const parts=[p(BOX,0xe8dcc8,[0,3,0],[6,6,7]),p(BOX,0x6a4a6a,[0,6.2,0],[6.4,.3,7.4])];
 const rf=new T.Shape();rf.moveTo(-3.4,0);rf.lineTo(0,3);rf.lineTo(3.4,0);rf.lineTo(-3.4,0);const rg=new T.ExtrudeGeometry(rf,{depth:7.6,bevelEnabled:false});rg.translate(0,0,-3.8);parts.push({g:rg,m:M4(0,6.2,0),c:lin(0x3a4a7a)});
 parts.push(p(BOX,0xe8dcc8,[0,6,3.8],[2.6,12,2.6]),p(CONE,0x3a4a7a,[0,13.8,3.8],[2.2,3.6,2.2],[0,PI/4,0]),p(CYL,0xffffff,[0,9.6,5.12],[1,.12,1],[PI/2,0,0]),p(TOR,0xffc93c,[0,9.6,5.15],[1,1,.6]),
  p(BOX,0x1c1220,[0,9.85,5.2],[.08,.6,.04]),p(BOX,0x1c1220,[.2,9.6,5.2],[.45,.08,.04]),p(SPH,0xffd23a,[0,16,3.8],.3),p(BOX,0x6a3a20,[0,1.4,5.12],[1.4,2.8,.1]),
  ...[-1.8,1.8].map(x=>p(BOX,0xffc870,[x,3.2,3.52],[.9,1.6,.06])),...[-2,0,2].map(z=>p(BOX,0xffc870,[3.02,3.2,z],[.06,1.6,.9])));
 defType('church',merge(parts),mats.vc)}
{const parts=[];const R0=6.5,cy=8.5;
 for(const zz of [-.6,.6])parts.push(p(new T.TorusGeometry(R0,.18,8,48),0xff4a8a,[0,cy,zz],1),p(new T.TorusGeometry(R0*.45,.12,6,32),0xffd23a,[0,cy,zz],1));
 for(let i=0;i<12;i++){const a=i/12*PI*2;parts.push(p(CYL,0xffffff,[cos(a)*R0/2,cy+sin(a)*R0/2,0],[.08,R0,.08],[0,0,a+PI/2]),
  p(BOX,[0xe8344e,0x3e7be0,0x2f9e62,0xf2b632][i%4],[cos(a)*R0,cy+sin(a)*R0-.7,0],[1.1,.9,1.1]),p(BOX,0xffffff,[cos(a)*R0,cy+sin(a)*R0-.15,0],[1.2,.15,1.2]))}
 parts.push(p(CYL,0xffd23a,[0,cy,0],[.6,1.6,.6],[PI/2,0,0]));
 for(const sd of [-1,1])parts.push(p(BOX,0x8a8f9a,[sd*2.8,cy/2,-.9],[.35,cy+1,.35],[0,0,sd*.33]),p(BOX,0x8a8f9a,[sd*2.8,cy/2,.9],[.35,cy+1,.35],[0,0,sd*.33]));
 parts.push(p(BOX,0x6a4a6a,[0,.3,0],[7,.6,3]));
 defType('ferris',merge(parts),mats.vcGloss)}
{const parts=[p(BOX,0x8a4a2a,[0,3.5,0],[13,7,9])];for(let i=0;i<4;i++){const x=-4.9+i*3.25;parts.push(p(BOX,0x6a3a20,[x,7.9,0],[3.25,1.8,9.2],[0,0,-.5]),p(BOX,0x9fd4f0,[x+.7,7.9,0],[.12,1.4,8.6],[0,0,-.5]),p(BOX,0xf2f6ff,[x,8.9,0],[3.2,.18,9.3],[0,0,-.5]))}
 parts.push(p(CYL,0xe0203a,[-5,9,-3],[.7,6,.7]),p(CYL,0x2a9a52,[-3,9.5,-3],[.6,7,.6]),p(CYL,0xffd23a,[-1,8.5,-3],[.5,5,.5]),p(BOX,0x6a2a14,[2,2,4.55],[4,4,.1]),p(BOX,0xffd23a,[2,2,4.6],[.12,4,.06]),
  p(BOX,0xffe2a0,[-3.5,5,4.55],[4,1.4,.1]),p(TOR,0xffd23a,[5,4.5,4.6],[1.2,1.2,.6]),...[-5,-2,1,4].map(x=>p(BOX,0xffc870,[x,3.2,-4.55],[1.4,1.2,.08])));
 defType('hall',merge(parts),mats.vcGloss)}
{const parts=[p(CONE,0x5a6070,[0,7,0],[8,14,8],[0,.3,0]),p(CONE,0x6a7080,[2.5,5,2],[5,10,5],[0,1,0]),p(CONE,0x4a5060,[-3,5.5,-1.5],[5.5,11,5.5],[0,2,0]),
  p(CONE,0xf4f8ff,[0,11.6,0],[3.6,4.8,3.6],[0,.3,0]),p(CONE,0xf4f8ff,[2.5,8.6,2],[2.4,2.8,2.4],[0,1,0]),p(CONE,0xf4f8ff,[-3,9.4,-1.5],[2.6,3.2,2.6],[0,2,0])];
 for(let i=0;i<10;i++){const a=i/10*PI*2,r=6.4+random()*1.2;parts.push(p(CONE,0x175834,[cos(a)*r,1.2,sin(a)*r],[.9,2.4,.9]),p(CONE,0xe8f0ff,[cos(a)*r,1.9,sin(a)*r],[.6,.9,.6]))}
 defType('mountain',merge(parts),mats.vcFlat)}
// 实例化管理：每帧把看得见的物件紧凑写进实例缓冲（count = 实际数量），远处的不画
const NO_OL=new Set(['candy','balloon','duck','fish','gift','gumdrop','robot']);
function instancer(objs){
 const cnt={};for(const o of objs)cnt[o.type]=(cnt[o.type]||0)+1;
 const S={};const tmpM=new T.Matrix4(),tmpQ=new T.Quaternion(),tmpE=new T.Euler(),tmpS=new T.Vector3(),tmpP=new T.Vector3(),white=new T.Color(1,1,1);
 const g=new T.Group();
 for(const id in TT){const n=(cnt[id]||0)+(['candy','balloon','gift','duck','gumdrop'].includes(id)?90:6);
  const d=TT[id];const m=new T.InstancedMesh(d.geo,d.mat,n);m.castShadow=!NO_OL.has(id);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;
  for(let i=0;i<n;i++)m.setColorAt(i,white);m.count=0;g.add(m);
  let ol=null;if(d.ol&&!NO_OL.has(id)){ol=new T.InstancedMesh(d.geo,mats.outline,n);ol.instanceMatrix.setUsage(T.DynamicDrawUsage);ol.frustumCulled=false;ol.count=0;g.add(ol)}
  const c=d.geo.boundingSphere.center,k=1+d.ol/max(.3,d.geo.boundingSphere.radius)*1.6;
  const L=new T.Matrix4().makeTranslation(c.x,c.y,c.z).multiply(new T.Matrix4().makeScale(k,k,k)).multiply(new T.Matrix4().makeTranslation(-c.x,-c.y,-c.z));
  S[id]={m,ol,n,k:0,L,tint:id==='house'||id==='car'||id==='balloon'||id==='gift'||id==='gumdrop'};
 }
 const HC=[0xf0e2c8,0xe8826a,0x8ab0e0,0x9ad0a0,0xf2c870,0xe8a8c8,0xb8a0e0].map(lin),CC=[0xe8344e,0x3e7be0,0x2f9e62,0xf2b632,0xffffff].map(lin);
 const tint=o=>o.type==='house'?HC[o.id%HC.length]:o.type==='car'?CC[o.id%CC.length]:(o._c||(o._c=new T.Color().setHSL((o.id*.137)%1,.7,.62)));
 return {group:g,S,
  begin(){for(const id in S)S[id].k=0},
  push(o,x,y,z,ry,sc,rx,rz){const st=S[o.type];if(!st||st.k>=st.n)return;const i=st.k++;
   tmpQ.setFromEuler(tmpE.set(rx||0,ry,rz||0));tmpM.compose(tmpP.set(x,y,z),tmpQ,tmpS.set(sc,sc,sc));st.m.setMatrixAt(i,tmpM);
   if(st.tint)st.m.setColorAt(i,tint(o));
   if(st.ol){tmpM.multiply(st.L);st.ol.setMatrixAt(i,tmpM)}},
  end(){for(const id in S){const st=S[id];st.m.count=st.k;st.m.instanceMatrix.needsUpdate=true;if(st.tint&&st.m.instanceColor)st.m.instanceColor.needsUpdate=true;if(st.ol){st.ol.count=st.k;st.ol.instanceMatrix.needsUpdate=true}}}
 };
}
// 大小镇地面 / 装饰
function town(st){
 const g=new T.Group();const parts=[],lights=[];
 g.add(skyDome(0x040818,0x16245a,0x34407a));
 const sp=starPts(LOW?160:300);sp.points.material.uniforms.scale.value=1;g.add(sp.points);statics.push(sp);
 const snowG=new T.Mesh(new T.PlaneGeometry(160,160),mats.snow);mats.snow.map.repeat.set(30,30);snowG.rotation.x=-PI/2;snowG.position.set(0,-.02,-20);snowG.receiveShadow=true;g.add(snowG);
 const disc=(mat,x,z,r,y)=>{const m=new T.Mesh(new T.CircleGeometry(r,48),mat);m.rotation.x=-PI/2;m.position.set(x,y||0,z);m.receiveShadow=true;g.add(m);return m};
 const rect=(mat,x,z,w,d,y,ry)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),mat);m.rotation.set(-PI/2,0,ry||0);m.position.set(x,y||0,z);m.receiveShadow=true;g.add(m);return m};
 const cob=mats.cobble.clone();cob.map=mats.cobble.map.clone();cob.map.needsUpdate=true;cob.map.repeat.set(6,6);
 disc(cob,-26,4,13.5,.01);
 const iceM=mats.iceGround;disc(iceM,-23,-30,12.5,.01);
 for(const h of st.holes){disc(new T.MeshBasicMaterial({color:lin(0x061a2a)}),h.x,h.z,.8,.03);parts.push(p(CYL,0xe8f2ff,[h.x,.02,h.z],[1,.08,1]))}
 const roadM=mats.cobble.clone();roadM.map=mats.cobble.map.clone();roadM.map.needsUpdate=true;roadM.map.repeat.set(2,14);roadM.color=lin(0xb8c0d8);
 // 道路：仓库通往各区
 for(const d of st.districts){if(d.id==='base')continue;const dx=d.x,dz=d.z,L=hypot(dx,dz);const m=rect(roadM,dx/2,dz/2,3.2,L,.005,0);m.rotation.set(-PI/2,0,Math.atan2(dx,dz)+PI)}
 rect(roadM,26,2.2,30,3.2,.008,PI/2);
 const conc=std({color:lin(0x8a8890),roughness:.8});rect(conc,23,-30,28,18,.01);
 for(const b of st.belts){const bl=new T.Mesh(new T.BoxGeometry(27,.2,1.6),mats.belt);bl.position.set(23,.1,b.z);bl.receiveShadow=true;g.add(bl);
  parts.push(p(BOX,0x8a8f9a,[23,.22,b.z-.85],[27,.12,.12]),p(BOX,0x8a8f9a,[23,.22,b.z+.85],[27,.12,.12]))}
 const candyM=mats.candy;candyM.map.repeat.set(6,6);disc(candyM,0,-50,13.5,.01);
 // 仓库
 const wood=std({map:mats.wood.map,roughness:.6});disc(wood,0,0,6.5,.02);
 parts.push(p(BOX,0xb8202e,[0,2.2,-2.6],[6,4.4,3.4]),p(BOX,0x6a2a14,[0,1.4,-.88],[2.6,2.8,.12]),p(BOX,0xffd23a,[0,1.4,-.8],[.12,2.8,.06]));
 const rf=new T.Shape();rf.moveTo(-3.5,0);rf.lineTo(0,2.4);rf.lineTo(3.5,0);rf.lineTo(-3.5,0);const rg=new T.ExtrudeGeometry(rf,{depth:4,bevelEnabled:false});rg.translate(0,0,-2);parts.push({g:rg,m:M4(0,4.4,-2.6),c:lin(0x2a6a3a)});
 parts.push(p(BOX,0xf2f6ff,[0,6.8,-2.6],[.6,.3,4.1]),p(BOX,0x8a3a2a,[2,6.2,-3.2],[.7,1.8,.7]),p(BOX,0xffe2a0,[0,4.9,-.88],[2.4,.7,.1]));
 lightString(-3,4.5,-.85,3,4.5,-.85,10,.3,lights);
 for(let i=0;i<12;i++){const a=i/12*PI*2;lights.push([cos(a)*4.2,.15,sin(a)*4.2,0x7cf268])}
 // 路灯 + 灯串
 // 路灯改成能抓的物件了
 for(let k=0;k<12;k++){const a=k/12*PI*2;lightString(-26+cos(a)*6,5,4+sin(a)*6,-26,9.5,4,6,.3,lights)}
 // 工厂外墙 + 城堡糖果墙
 // 工厂外墙改成能抓的厂房了
 for(let i=0;i<18;i++){const a=i/18*PI*2;const x=cos(a)*13.2,z=-50+sin(a)*13.2;parts.push(p(CYL,i%2?0xff4a8a:0xfff0f6,[x,.5,z],[.35,1,.35]),p(SPH,0xffd23a,[x,1.1,z],.25));lights.push([x,1.3,z,0xff8ad8])}
 // 远山
 for(let i=0;i<40;i++){const a=i/40*PI*2;const r=88+random()*12;parts.push(p(CONE,0x22325e,[cos(a)*r,0,-20+sin(a)*r],[12+random()*8,16+random()*12,12]),p(CONE,0xdfe8ff,[cos(a)*r,6,-20+sin(a)*r],[5,6,5]))}
 // 冰湖周围的雪堆
 for(let i=0;i<24;i++){const a=i/24*PI*2;parts.push(p(SPH,0xf0f6ff,[-23+cos(a)*12.8,-.25,-30+sin(a)*12.8],[1.4,.6,1.2]))}
 if(parts.length){const m=new T.Mesh(merge(parts),mats.vcFlat.clone());m.material.flatShading=false;m.castShadow=true;m.receiveShadow=true;g.add(m)}
 finishLights(g,lights,.45);
 // 极光
 const au=new T.Mesh(new T.PlaneGeometry(260,60),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,uniforms:{t:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vUv;uniform float t;void main(){float x=vUv.x*8.;float w=.45+.18*sin(x*.7+t*.3)+.08*sin(x*2.3-t*.5);float b=exp(-pow((vUv.y-w)*5.,2.));float c=.6+.4*sin(x*6.+t);vec3 col=mix(vec3(.2,1.,.7),vec3(.6,.4,1.),vUv.y);float a=b*c*.6*smoothstep(0.,.2,vUv.x)*smoothstep(1.,.8,vUv.x);gl_FragColor=vec4(col*a,a);}'}));
 au.position.set(0,40,-110);g.add(au);
 g.userData={update(t){au.material.uniforms.t.value=t;mats.belt.map.offset.x-=.002}};
 return g;
}
// 抓爪：中间拐杖糖 + 三根钩爪
function claw(style){
 const root=new T.Group();const c=HOOK_STYLE[style||0];
 const shaft=new T.Mesh(cached('cshaft'+style,()=>{const g=new T.CylinderGeometry(.12,.12,1.2,10);stripes(g,c[0],c[1],7,'y',.8);return g}),style===2?mats.vcGold:mats.vcGloss);shaft.position.y=.6;root.add(shaft);
 const cap=new T.Mesh(cached('ccap',()=>merge([p(SPH,0xffc93c,[0,0,0],[.35,.2,.35]),p(TOR,0xfff0b0,[0,0,0],[.32,.32,.4],[PI/2,0,0])])),mats.vcGold);root.add(cap);
 const prongs=[];
 for(let i=0;i<3;i++){const pv=new T.Group();pv.rotation.y=i/3*PI*2;root.add(pv);const arm=new T.Group();arm.position.set(0,0,.22);pv.add(arm);
  const pts=[];for(let k=0;k<=10;k++){const a=k/10*PI*.95;pts.push(new T.Vector3(0,-sin(a)*.75,.18+(1-cos(a))*.42-(k>7?(k-7)*.06:0)))}
  const tg=new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,.07,6,false);stripes(tg,c[0],c[1],8,'y',.5);
  const m=new T.Mesh(tg,style===2?mats.vcGold:mats.vcGloss);m.castShadow=true;arm.add(m);prongs.push(arm)}
 root.userData={prongs};return root;
}
// 地上的爪子范围圈
function ring(){const m=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false}));m.rotation.x=-PI/2;m.position.y=.06;m.renderOrder=3;
 const f=new T.Mesh(new T.CircleGeometry(.92,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.12,depthWrite:false}));f.rotation.x=-PI/2;f.position.y=.05;f.renderOrder=3;
 const g=new T.Group();g.add(m,f);g.userData={edge:m.material,fill:f.material};return g}

return {lin,mats,fx,glowTex,prey,sleigh,hook,rope,world,aim,cat,toy,hero,HOOK_STYLE,statics,TT,instancer,town,claw,ring,bake};
}};
})(window);

// 圣诞袜要撑爆啦 v2 · 美术模块（three.js r128）
// 可形变针织袜（逐帧按里面的玩具鼓包）/ 10 种玩具 / 壁炉客厅 / 小猫 / GPU 粒子
(function(global){
'use strict';
global.SockArt={create(T,renderer,scene,opt){
opt=opt||{};
const LOW=!!opt.low;
const {sin,cos,PI,random,min,max,abs,sqrt,exp,pow}=Math;
const lin=h=>new T.Color(h).convertSRGBToLinear();
const clamp=(x,a=0,b=1)=>min(b,max(a,x));

const FLOOR=-3.0, WALLZ=-3.6, CY=1.35, DROP_Y=3.45;

/* ---------------- 纹理 ---------------- */
function cv(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c}
function tex(c,srgb=true,rep){const t=new T.CanvasTexture(c);if(srgb)t.encoding=T.sRGBEncoding;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep[0],rep[1])}t.anisotropy=4;return t}
const glowTex=tex(cv(128,128,(g)=>{const r=g.createRadialGradient(64,64,0,64,64,64);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.2,'rgba(255,255,255,.7)');r.addColorStop(.5,'rgba(255,255,255,.18)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)}),false);
const dotTex=tex(cv(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.55,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}),false);

// 针织：每格一个 V 字针脚。KW×KH 格（绕一圈 × 沿袜长）
const KW=28,KH=52,CELL=18,TW=KW*CELL,TH=KH*CELL;
function knitPass(g,shadeOnly){
 for(let j=0;j<KH;j++)for(let i=0;i<KW;i++){
  const x=i*CELL,y=j*CELL;
  for(const sd of [-1,1]){
   const cx=x+CELL/2+sd*CELL*.22;
   const gr=g.createLinearGradient(cx-CELL*.25,0,cx+CELL*.25,0);
   if(shadeOnly){gr.addColorStop(0,'#3a3a3a');gr.addColorStop(.5,'#f0f0f0');gr.addColorStop(1,'#3a3a3a')}
   else{gr.addColorStop(0,'rgba(0,0,0,.34)');gr.addColorStop(.5,'rgba(255,255,255,.16)');gr.addColorStop(1,'rgba(0,0,0,.34)')}
   g.fillStyle=gr;g.save();g.translate(cx,y+CELL*.5);g.rotate(sd*.5);
   g.beginPath();g.ellipse(0,0,CELL*.2,CELL*.56,0,0,7);g.fill();g.restore();
  }
 }
}
const knitBump=tex(cv(TW,TH,(g,w,h)=>{g.fillStyle='#1a1a1a';g.fillRect(0,0,w,h);knitPass(g,true)}),false);

// 8 款袜子花色（同一套 UV：x=绕一圈，y=沿袜长从袜口到袜尖）
const DESIGNS=[
 {name:'红绒',base:'#c8142e',cuff:0xfbf7f0},
 {name:'绿条',base:'#1c7a42',cuff:0xfbf7f0},
 {name:'糖果',base:'#d61a36',cuff:0xfbf7f0},
 {name:'北欧',base:'#f4efe6',cuff:0xd61a36},
 {name:'星空',base:'#1b2c66',cuff:0xfbf7f0},
 {name:'格纹',base:'#b3122a',cuff:0xfbf7f0},
 {name:'姜饼',base:'#a3642e',cuff:0xfbf7f0},
 {name:'月夜',base:'#5a2a8c',cuff:0xf3e6ff}
];
function star(g,x,y,r){g.beginPath();for(let i=0;i<10;i++){const a=i/10*PI*2-PI/2,rr=i%2?r*.45:r;g.lineTo(x+cos(a)*rr,y+sin(a)*rr)}g.closePath();g.fill()}
function flake(g,x,y,r){g.lineWidth=r*.22;g.lineCap='round';for(let i=0;i<6;i++){const a=i/6*PI*2;g.beginPath();g.moveTo(x,y);g.lineTo(x+cos(a)*r,y+sin(a)*r);g.stroke();
 g.beginPath();g.moveTo(x+cos(a)*r*.55,y+sin(a)*r*.55);g.lineTo(x+cos(a+.5)*r*.8,y+sin(a+.5)*r*.8);g.stroke()}}
function designCanvas(i){
 return cv(TW,TH,(g,w,h)=>{
  const D=DESIGNS[i];g.fillStyle=D.base;g.fillRect(0,0,w,h);
  const C=CELL;
  if(i===1){for(let y=0;y<h;y+=C*6){g.fillStyle='#f7f2e8';g.fillRect(0,y+C*3,w,C*2);g.fillStyle='#d8263a';g.fillRect(0,y+C*5,w,C*.7)}}
  if(i===2){g.fillStyle='#fbf5ec';for(let k=-h;k<w+h;k+=C*5){g.beginPath();g.moveTo(k,0);g.lineTo(k+C*2.4,0);g.lineTo(k+C*2.4+h*.6,h);g.lineTo(k+h*.6,h);g.fill()}}
  if(i===3){
   for(const y0 of [C*4,C*24,C*40]){g.fillStyle='#c8142e';g.fillRect(0,y0,w,C*7);g.fillStyle='#f4efe6';
    for(let x=0;x<w;x+=C*4){g.beginPath();g.moveTo(x,y0+C*3.5);g.lineTo(x+C*2,y0+C*1);g.lineTo(x+C*4,y0+C*3.5);g.lineTo(x+C*2,y0+C*6);g.fill()}
    g.fillStyle='#1c6a3e';g.fillRect(0,y0-C,w,C*.6);g.fillRect(0,y0+C*7.4,w,C*.6)}
   g.strokeStyle='#c8142e';for(let k=0;k<14;k++)flake(g,(k*137)%w,C*14+((k*71)%9)*C*.9,C*1.3);
  }
  if(i===4){g.fillStyle='#ffd84a';for(let k=0;k<60;k++)star(g,(k*97)%w,(k*53+k*k*7)%h,C*(.5+(k%3)*.35));g.fillStyle='#f3f6ff';g.fillRect(0,h-C*9,w,C*.8)}
  if(i===5){g.globalAlpha=.55;g.fillStyle='#0f3d22';for(let x=0;x<w;x+=C*6)g.fillRect(x,0,C*2,h);for(let y=0;y<h;y+=C*6)g.fillRect(0,y,w,C*2);
   g.globalAlpha=.8;g.fillStyle='#14101a';for(let x=C*2.6;x<w;x+=C*6)g.fillRect(x,0,C*.5,h);for(let y=C*2.6;y<h;y+=C*6)g.fillRect(0,y,w,C*.5);
   g.globalAlpha=.6;g.fillStyle='#ffd84a';for(let x=C*4.6;x<w;x+=C*6)g.fillRect(x,0,C*.25,h);g.globalAlpha=1}
  if(i===6){g.strokeStyle='#fffaf0';g.lineWidth=C*.5;g.lineJoin='round';
   for(const y0 of [C*6,C*20,C*34,C*46]){g.beginPath();for(let x=0;x<=w;x+=C*2)g.lineTo(x,y0+((x/(C*2))%2?C:-C));g.stroke()}
   g.fillStyle='#ffe2b0';for(let k=0;k<30;k++){g.beginPath();g.arc((k*113)%w,C*13+((k*37)%3)*C*14,C*.55,0,7);g.fill()}
   g.fillStyle='#d61a36';for(let k=0;k<18;k++){g.beginPath();g.arc((k*151+40)%w,C*27+((k*29)%2)*C*13,C*.4,0,7);g.fill()}}
  if(i===7){g.fillStyle='#f6eeff';for(let k=0;k<22;k++){const x=(k*131)%w,y=(k*79+k*k*3)%h,r=C*(1+(k%3)*.4);g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle=D.base;g.beginPath();g.arc(x+r*.45,y-r*.2,r*.85,0,7);g.fill();g.fillStyle='#f6eeff'}
   g.fillStyle='#ffd84a';for(let k=0;k<40;k++){g.beginPath();g.arc((k*67)%w,(k*41+11)%h,C*.22,0,7);g.fill()}}
  knitPass(g,false);
 });
}
const designMats=DESIGNS.map((D,i)=>{const t=tex(designCanvas(i));
 return new T.MeshStandardMaterial({map:t,bumpMap:knitBump,bumpScale:.045,roughness:.92,metalness:0,side:T.DoubleSide,envMapIntensity:.5})});
designMats.forEach(m=>m.userData.base=m.color.clone());
const fuzzTex=tex(cv(256,128,(g,w,h)=>{g.fillStyle='#808080';g.fillRect(0,0,w,h);for(let k=0;k<5000;k++){const v=100+Math.floor(random()*155);g.fillStyle=`rgb(${v},${v},${v})`;g.beginPath();g.arc(random()*w,random()*h,.6+random()*2.2,0,7);g.fill()}}),false,[3,1]);

const wallTex=tex(cv(256,256,(g,w,h)=>{g.fillStyle='#173f33';g.fillRect(0,0,w,h);
 g.strokeStyle='rgba(214,176,92,.38)';g.lineWidth=3;for(let k=-1;k<3;k++){g.beginPath();g.moveTo(k*128,0);g.lineTo(k*128+256,256);g.stroke();g.beginPath();g.moveTo(k*128+256,0);g.lineTo(k*128,256);g.stroke()}
 g.fillStyle='rgba(226,190,104,.5)';for(const [x,y] of [[0,0],[128,128],[256,0],[0,256],[256,256],[128,0],[0,128],[256,128],[128,256]]){if((x+y)%256===0){g.beginPath();g.arc(x,y,9,0,7);g.fill()}else{star(g,x,y,10)}}
 for(let k=0;k<400;k++){g.fillStyle=`rgba(0,0,0,${random()*.06})`;g.fillRect(random()*w,random()*h,2,2)}}),true,[4,4]);
const brickTex=tex(cv(256,256,(g,w,h)=>{g.fillStyle='#d9cbb8';g.fillRect(0,0,w,h);
 const bh=32,bw=64;for(let r=0;r<h/bh;r++)for(let c=-1;c<w/bw+1;c++){const x=c*bw+(r%2)*bw/2,y=r*bh;
  const v=random();g.fillStyle=`rgb(${150+v*45|0},${58+v*28|0},${44+v*18|0})`;g.fillRect(x+3,y+3,bw-6,bh-6);
  g.fillStyle='rgba(255,255,255,.07)';g.fillRect(x+3,y+3,bw-6,4);g.fillStyle='rgba(0,0,0,.12)';g.fillRect(x+3,y+bh-7,bw-6,4);
  for(let k=0;k<14;k++){g.fillStyle=`rgba(0,0,0,${random()*.15})`;g.fillRect(x+3+random()*(bw-8),y+3+random()*(bh-8),2,2)}}}),true,[2,2]);
const woodTex=tex(cv(256,512,(g,w,h)=>{const pw=64;for(let c=0;c<w/pw;c++){const v=random();g.fillStyle=`rgb(${120+v*30|0},${70+v*18|0},${38+v*10|0})`;g.fillRect(c*pw,0,pw,h);
 for(let k=0;k<26;k++){g.strokeStyle=`rgba(50,24,10,${.08+random()*.14})`;g.lineWidth=1+random()*2;g.beginPath();const x=c*pw+random()*pw;g.moveTo(x,0);g.bezierCurveTo(x+8,h*.3,x-8,h*.6,x+4,h);g.stroke()}
 g.fillStyle='rgba(30,14,6,.7)';g.fillRect(c*pw,0,3,h);const cut=random()*h;g.fillRect(c*pw,cut,pw,3)}}),true,[3,3]);
const rugTex=tex(cv(512,512,(g,w)=>{const c=w/2;const rings=['#8e1a26','#e9d9b6','#b72a33','#1f5a3c','#e9d9b6','#b72a33','#d9a441','#8e1a26'];
 rings.forEach((col,i)=>{g.fillStyle=col;g.beginPath();g.arc(c,c,c-i*30,0,7);g.fill()});
 g.fillStyle='#e9d9b6';for(let k=0;k<24;k++){const a=k/24*PI*2;star(g,c+cos(a)*(c-45),c+sin(a)*(c-45),10)}
 g.strokeStyle='rgba(255,240,210,.5)';g.lineWidth=3;for(let k=0;k<12;k++){const a=k/12*PI*2;g.beginPath();g.moveTo(c,c);g.lineTo(c+cos(a)*(c-200),c+sin(a)*(c-200));g.stroke()}
 for(let k=0;k<3000;k++){g.fillStyle=`rgba(0,0,0,${random()*.08})`;g.fillRect(random()*w,random()*w,2,2)}}));
const nightTex=tex(cv(256,384,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#0b1430');gr.addColorStop(.7,'#26407a');gr.addColorStop(1,'#5a6fa8');g.fillStyle=gr;g.fillRect(0,0,w,h);
 g.fillStyle='#fff4d8';g.beginPath();g.arc(w*.68,h*.2,22,0,7);g.fill();
 for(let k=0;k<6;k++){const x=k*50-10,hh=60+random()*60;g.fillStyle='#16203f';g.fillRect(x,h-hh,46,hh);g.beginPath();g.moveTo(x-6,h-hh);g.lineTo(x+23,h-hh-30);g.lineTo(x+52,h-hh);g.fill();
  g.fillStyle='#ffd27a';for(let q=0;q<3;q++)if(random()<.7)g.fillRect(x+8+q*12,h-hh+16+(q%2)*18,8,10);g.fillStyle='#eef3ff';g.fillRect(x-6,h-hh-2,58,5)}
 g.fillStyle='#e8eefc';g.fillRect(0,h-14,w,14)}));

/* ---------------- 材质 ---------------- */
const std=(o)=>new T.MeshStandardMaterial(Object.assign({roughness:.7,metalness:0,envMapIntensity:.5},o));
const mats={
 vc:std({vertexColors:true,roughness:.6}),
 vcRough:std({vertexColors:true,roughness:.85}),
 vcGloss:std({vertexColors:true,roughness:.14,metalness:.05,envMapIntensity:1.1}),
 vcMetal:std({vertexColors:true,roughness:.3,metalness:.55,envMapIntensity:1.2}),
 vcGold:std({vertexColors:true,roughness:.28,metalness:.85,envMapIntensity:1.4}),
 outline:new T.MeshBasicMaterial({color:lin(0x24101a),side:T.BackSide}),
 wall:std({map:wallTex,roughness:.85}),
 brick:std({map:brickTex,roughness:.9}),
 wood:std({map:woodTex,roughness:.6,envMapIntensity:.6}),
 woodDark:std({color:lin(0x4a2816),roughness:.45,envMapIntensity:.8}),
 rug:std({map:rugTex,roughness:.95}),
 soot:std({color:lin(0x1a0d0a),roughness:1}),
 stone:std({color:lin(0x8a8278),roughness:.8}),
 cuff:std({color:0xffffff,bumpMap:fuzzTex,bumpScale:.08,roughness:1,envMapIntensity:.3}),
 night:new T.MeshBasicMaterial({map:nightTex}),
 dark:new T.MeshBasicMaterial({color:lin(0x2a0a10)}),
 bulb:new T.MeshBasicMaterial({color:0xffffff})
};

/* ---------------- 环境反射 ---------------- */
{
 const es=new T.Scene();es.background=lin(0x2a1a14);
 const warm=new T.MeshBasicMaterial({color:lin(0xffa050).multiplyScalar(4)});
 const m1=new T.Mesh(new T.PlaneGeometry(14,8),warm);m1.position.set(0,-6,-20);m1.lookAt(0,0,0);es.add(m1);
 const cool=new T.MeshBasicMaterial({color:lin(0x8fb0ff).multiplyScalar(1.5)});
 const m2=new T.Mesh(new T.PlaneGeometry(10,14),cool);m2.position.set(22,4,-4);m2.lookAt(0,0,0);es.add(m2);
 const top=new T.MeshBasicMaterial({color:lin(0xffe2b8).multiplyScalar(1.4)});
 const m3=new T.Mesh(new T.PlaneGeometry(20,20),top);m3.position.set(-6,22,10);m3.lookAt(0,0,0);es.add(m3);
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
 const s=mesh.geometry.boundingSphere;const k=1+w/max(.05,s.radius);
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

/* ---------------- 可形变的针织袜 ---------------- */
const PATH=new T.CatmullRomCurve3([[0,-.26],[0,-1.05],[0,-1.85],[.1,-2.45],[.48,-2.8],[.98,-2.86],[1.36,-2.74]].map(a=>new T.Vector3(a[0],a[1],0)),false,'catmullrom',.5);
const PLEN=PATH.getLength();
const NU=LOW?34:46,NA=LOW?22:30;
const frames=[];
for(let i=0;i<NU;i++){const u=i/(NU-1);const c=PATH.getPointAt(u),t=PATH.getTangentAt(u);frames.push({u,cx:c.x,cy:c.y,nx:-t.y,ny:t.x})}
const frameAt=(u)=>{const f=clamp(u)*(NU-1),i=min(NU-2,Math.floor(f)),k=f-i,a=frames[i],b=frames[i+1];return {cx:a.cx+(b.cx-a.cx)*k,cy:a.cy+(b.cy-a.cy)*k,nx:a.nx+(b.nx-a.nx)*k,ny:a.ny+(b.ny-a.ny)*k}};
function baseR(u){
 let rx=u<.55?.56+.05*u:u<.74?.6:.53,rz=u<.7?.47:.45;
 const heel=exp(-(((u-.6)/.07)**2))*.1;
 if(u>.88){const t=(u-.88)/.12;const k=sqrt(max(0,1-t*t));rx*=max(.04,k);rz*=max(.04,k)}
 if(u<.02){rx*=1;rz*=1}
 return [rx,rz,heel];
}
// bumps: [{u,a,amp,w,p}]
function surf(u,a,st,out){
 const F=frameAt(u);const [rx0,rz0,heel]=baseR(u);
 const fat=st.fat;
 let bump=0;
 const B=st.bumps;
 for(let k=0;k<B.length;k++){const b=B[k];const du=(u-b.u)/b.w;if(du>3||du<-3)continue;const ca=cos(a-b.a);if(ca<=0)continue;bump+=b.amp*exp(-du*du)*pow(ca,b.p)}
 bump=min(.62,bump);
 const wob=st.wobA*sin(st.wobT-u*9);
 const tremble=st.tremble*sin(st.t*61+u*23+a*7);
 const toeK=u>.88?max(.04,sqrt(max(0,1-((u-.88)/.12)**2))):1;
 const ca=cos(a),sa=sin(a);
 const heelA=heel*max(0,-ca);
 const rx=rx0*(fat+wob+tremble)+heelA+bump*toeK*ca*ca, rz=rz0*(fat+wob*.6+tremble)+bump*toeK*sa*sa;
 // 鼓包沿径向：用椭圆半径叠加后再加一层径向推出
 const ex=ca*(rx+(ca*ca<.5?bump*toeK*.5:0)), ez=sa*(rz+(sa*sa<.5?bump*toeK*.5:0));
 out.x=F.cx+F.nx*ex;out.y=F.cy+F.ny*ex+(st.sag||0)*u*u;out.z=ez;
 out.nx=F.nx*ca;out.ny=F.ny*ca;out.nz=sa;
 return out;
}
function stockingGeo(){
 const g=new T.BufferGeometry();const n=NU*(NA+1);
 const P=new Float32Array(n*3),U=new Float32Array(n*2),I=[];
 for(let i=0;i<NU;i++)for(let j=0;j<=NA;j++){const k=i*(NA+1)+j;U[k*2]=j/NA;U[k*2+1]=1-i/(NU-1)}
 for(let i=0;i<NU-1;i++)for(let j=0;j<NA;j++){const a=i*(NA+1)+j,b=a+1,c=a+NA+1,d=c+1;I.push(a,b,c,b,d,c)}
 g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setIndex(I);
 g.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3));
 return g;
}
const tmp={x:0,y:0,z:0,nx:0,ny:0,nz:0};
function fillGeo(g,st){
 const P=g.attributes.position.array;
 for(let i=0;i<NU;i++){const u=frames[i].u;for(let j=0;j<=NA;j++){const a=j/NA*PI*2;surf(u,a,st,tmp);const k=(i*(NA+1)+j)*3;P[k]=tmp.x;P[k+1]=tmp.y;P[k+2]=tmp.z}}
 g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
}
const ST0={fat:1,bumps:[],wobA:0,wobT:0,tremble:0,t:0,sag:0};

function cuffGeo(){
 const g=new T.TorusGeometry(1,.34,14,40);g.rotateX(PI/2);
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);const a=Math.atan2(z,x);const n=1+.06*sin(a*9+y*7)+.04*sin(a*23);
  const r=Math.hypot(x,z);const k=(1+(r-1)*n)/r;pos.setXYZ(i,x*k*.66,y*1.05*n,z*k*.56)}
 g.computeVertexNormals();return g;
}
const CUFF_G=cuffGeo();
const STITCH_G=merge([p(BOX,0xfff2dc,[0,0,0],[.2,.04,.025],[0,0,.75]),p(BOX,0xfff2dc,[0,0,0],[.2,.04,.025],[0,0,-.75])]);
const GAP_G=new T.SphereGeometry(1,10,6);
const stitchMat=new T.MeshBasicMaterial({vertexColors:true}),gapMat=new T.MeshBasicMaterial({color:lin(0x3a0408)});
const SEAM_A=PI/2+.5;

function tagTexture(){const c=document.createElement('canvas');c.width=192;c.height=128;const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;
 t.draw=(m)=>{const g=c.getContext('2d');g.clearRect(0,0,192,128);
  const col=m>=8?'#ff3b5c':m>=5?'#ff8a1e':m>=3?'#f2b632':m>=2?'#3ccf7a':'#b8a88a';
  g.fillStyle='#f6e7c8';g.strokeStyle='#7a4a22';g.lineWidth=6;g.beginPath();g.moveTo(28,8);g.lineTo(184,8);g.lineTo(184,120);g.lineTo(28,120);g.lineTo(6,64);g.closePath();g.fill();g.stroke();
  g.fillStyle='#7a4a22';g.beginPath();g.arc(30,64,8,0,7);g.fill();
  g.fillStyle=col;g.strokeStyle='#3a1a0a';g.lineWidth=7;g.font='900 84px "Arial Black",sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.strokeText('×'+m,108,68);g.fillText('×'+m,108,68);t.needsUpdate=true};
 return t;}

function stocking(design){
 const root=new T.Group();
 const geo=stockingGeo();fillGeo(geo,ST0);
 const mat=designMats[design%designMats.length].clone();mat.userData.base=mat.color.clone();
 const mesh=new T.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=false;root.add(mesh);
 const cm=std({color:lin(DESIGNS[design%8].cuff),bumpMap:fuzzTex,bumpScale:.09,roughness:1,envMapIntensity:.3});
 const cuff=new T.Mesh(CUFF_G,cm);cuff.position.y=-.06;cuff.castShadow=true;root.add(cuff);
 const mouth=new T.Mesh(new T.CircleGeometry(1,28),mats.dark);mouth.rotation.x=-PI/2;mouth.scale.set(.5,.4,1);mouth.position.y=.12;root.add(mouth);
 const loop=new T.Mesh(new T.TorusGeometry(.13,.035,8,16),cm);loop.position.set(-.6,.36,0);root.add(loop);
 const tagT=tagTexture();tagT.draw(1);
 const tag=new T.Group();tag.position.set(.5,-.18,.5);root.add(tag);
 const tagM=new T.Mesh(new T.PlaneGeometry(.52,.35),new T.MeshStandardMaterial({map:tagT,transparent:true,roughness:.8,side:T.DoubleSide}));tagM.position.set(.2,-.2,0);tag.add(tagM);
 const str=new T.Mesh(new T.CylinderGeometry(.008,.008,.25,4),mats.woodDark);str.position.set(.04,-.08,0);str.rotation.z=.9;tag.add(str);
 const stitches=[],gaps=[];
 for(let i=0;i<8;i++){const s=new T.Mesh(STITCH_G,stitchMat);root.add(s);stitches.push(s);const gp=new T.Mesh(GAP_G,gapMat);gp.visible=false;root.add(gp);gaps.push(gp)}
 const st={fat:1,bumps:[],wobA:0,wobT:0,tremble:0,t:0,sag:0};
 let lastMult=1;
 const api={root,mesh,mat,cuff,tag,design,
  setMult(m){if(m!==lastMult){lastMult=m;tagT.draw(m)}},
  update(o){
   st.t=o.t;st.fat=1+.14*o.f+(o.bulge||0);st.bumps=o.bumps;st.wobA=o.wobA;st.wobT=o.wobT;st.tremble=o.tremble;st.sag=-.1*o.f;
   fillGeo(geo,st);
   cuff.scale.set(1+.1*o.f+(o.bulge||0)*.5,1,1+.1*o.f+(o.bulge||0)*.5);
   // 针脚：贴在表面上
   for(let i=0;i<8;i++){
    const u=.06+i*.058;surf(u,SEAM_A,st,tmp);
    const s=stitches[i],gp=gaps[i];
    const on=i<o.stitches;
    s.visible=on;gp.visible=!on;
    const off=1.012;
    s.position.set(tmp.x*off,tmp.y,tmp.z*off+.01);s.lookAt(s.position.x+tmp.nx,s.position.y+tmp.ny,s.position.z+tmp.nz);
    gp.position.copy(s.position);gp.quaternion.copy(s.quaternion);gp.scale.set(.06,.03+.05*o.f,.012);
   }
   // 颜色：快崩时发红，金袜子发金
   const base=mat.userData.base;
   mat.color.copy(base);
   if(o.gold>0){mat.color.lerp(lin(0xffd86a),.55*o.gold);mat.emissive.copy(lin(0xffb020)).multiplyScalar(.35*o.gold*(.75+.25*sin(o.t*9)))}
   else if(o.heat>0){mat.emissive.copy(lin(0xff1a2a)).multiplyScalar(o.heat*(.18+.16*sin(o.t*(8+o.heat*10))))}
   else mat.emissive.setRGB(0,0,0);
   tag.rotation.z=sin(o.t*2.1)*.12+o.swing*.4;
  }
 };
 return api;
}
// 壁炉台上挂的小袜子（静态）
function miniStocking(design){
 const geo=stockingGeo();fillGeo(geo,ST0);const m=new T.Mesh(geo,designMats[design]);
 const g=new T.Group();g.add(m);const c=new T.Mesh(CUFF_G,std({color:lin(DESIGNS[design].cuff),bumpMap:fuzzTex,bumpScale:.09,roughness:1}));c.position.y=-.06;g.add(c);return g;
}

/* ---------------- 蝴蝶结 / 投放爪 ---------------- */
function bow(){
 const g=merge([p(TOR,0xd81e3a,[-.28,0,0],[.26,.18,.3],[0,0,.25]),p(TOR,0xd81e3a,[.28,0,0],[.26,.18,.3],[0,0,-.25]),p(SPH_S,0xb0122a,[0,0,.04],.12),
  p(BOX,0xd81e3a,[-.14,-.3,0],[.1,.42,.04],[0,0,-.35]),p(BOX,0xd81e3a,[.14,-.3,0],[.1,.42,.04],[0,0,.35])]);
 const m=new T.Mesh(g,mats.vcGloss);m.castShadow=true;return m;
}
function claw(){
 const root=new T.Group();
 const rope=new T.Mesh(new T.CylinderGeometry(.03,.03,4,6),std({color:lin(0xd81e3a),roughness:.8}));rope.position.y=2.4;root.add(rope);
 const cap=new T.Mesh(merge([p(CYL,0xffc93c,[0,0,0],[.16,.16,.16]),p(SPH_S,0xffc93c,[0,-.1,0],[.18,.08,.18]),p(TOR,0xfff0b0,[0,.05,0],[.16,.16,.16],[PI/2,0,0])]),mats.vcGold);cap.position.y=.32;root.add(cap);
 const prongs=[];
 for(const s of [-1,1]){const pv=new T.Group();pv.position.set(s*.1,.24,0);root.add(pv);
  const pts=[];for(let i=0;i<=10;i++){const a=i/10*PI*.9;pts.push(new T.Vector3(s*(.05+sin(a)*.24),-cos(a)*.0-i*.035,0))}
  const tg=new T.TubeGeometry(new T.CatmullRomCurve3(pts),20,.035,6,false);stripes(tg,0xe0203a,0xfff8f0,14,'y',s*.8);
  const pm=new T.Mesh(tg,mats.vcGloss);pv.add(pm);prongs.push(pv)}
 root.userData.prongs=prongs;
 return root;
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

/* ---------------- 火焰 ---------------- */
const flameMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},seed:{value:0},amp:{value:1}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 vUv;uniform float t;uniform float seed;uniform float amp;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
 void main(){vec2 uv=vUv;float q=fbm(vec2(uv.x*3.2+seed,uv.y*2.4-t*2.3));
  float shape=(1.-uv.y)*1.25-abs(uv.x-.5)*(1.9+uv.y*1.4);
  float fl=smoothstep(0.,.45,shape+q*.75-.42)*amp;
  vec3 c=mix(vec3(1.,.22,.02),vec3(1.,.72,.25),fl);c=mix(c,vec3(1.,.95,.75),smoothstep(.75,1.,fl));
  gl_FragColor=vec4(c*fl*1.5,fl);}`});

/* ---------------- 客厅 ---------------- */
function room(){
 const g=new T.Group();
 const add=(m,cast,recv)=>{m.castShadow=!!cast;m.receiveShadow=recv!==false;g.add(m);return m};
 const wall=add(new T.Mesh(new T.PlaneGeometry(16,14),mats.wall));wall.position.set(0,2,WALLZ);
 const wain=add(new T.Mesh(new T.BoxGeometry(16,1.5,.12),mats.wood));wain.position.set(0,FLOOR+.75,WALLZ+.06);
 const rail=add(new T.Mesh(new T.BoxGeometry(16,.12,.2),mats.woodDark));rail.position.set(0,FLOOR+1.52,WALLZ+.1);
 const floor=add(new T.Mesh(new T.PlaneGeometry(16,12),mats.wood));floor.rotation.x=-PI/2;floor.position.set(0,FLOOR,1.5);
 // 壁炉
 const FX=1.25,OPEN_T=-1.0,FZ=-2.7;
 const brick=(w,h,x,y,z,d)=>{const m=add(new T.Mesh(new T.BoxGeometry(w,h,d),mats.brick),true);m.position.set(x,y,z);return m};
 brick(1.1,OPEN_T-FLOOR,-FX-.55,(FLOOR+OPEN_T)/2,FZ,.9);brick(1.1,OPEN_T-FLOOR,FX+.55,(FLOOR+OPEN_T)/2,FZ,.9);
 brick(2*FX+2.2,.8,0,OPEN_T+.4,FZ,.9);
 brick(3.4,8,0,4.2,-3.2,.8);
 const hearth=add(new T.Mesh(new T.BoxGeometry(5.6,.16,1.5),mats.stone));hearth.position.set(0,FLOOR+.08,-2.1);
 const back=add(new T.Mesh(new T.BoxGeometry(2*FX,OPEN_T-FLOOR,.2),mats.soot));back.position.set(0,(FLOOR+OPEN_T)/2,-3.25);
 const fl=add(new T.Mesh(new T.BoxGeometry(2*FX,.05,.9),mats.soot));fl.position.set(0,FLOOR+.17,-2.8);
 for(const s of [-1,1]){const sd=add(new T.Mesh(new T.BoxGeometry(.1,OPEN_T-FLOOR,.9),mats.soot));sd.position.set(s*(FX-.05),(FLOOR+OPEN_T)/2,-2.85)}
 const top=add(new T.Mesh(new T.BoxGeometry(2*FX,.1,.9),mats.soot));top.position.set(0,OPEN_T-.05,-2.85);
 // 柴火
 const logs=new T.Mesh(merge([p(CYL,0x5a3420,[-.3,FLOOR+.34,-2.85],[.16,1.3,.16],[0,.3,PI/2]),p(CYL,0x4a2a18,[.35,FLOOR+.34,-2.8],[.15,1.2,.15],[0,-.4,PI/2]),p(CYL,0x6a3e24,[0,FLOOR+.6,-2.9],[.14,1.2,.14],[0,.1,PI/2+.15]),
  p(CYL,0xffa040,[-.9,FLOOR+.34,-2.65],[.13,.02,.13],[0,.3,PI/2]),p(SPH_S,0xff5a10,[0,FLOOR+.24,-2.75],[.9,.06,.3])]),mats.vcRough);logs.castShadow=true;g.add(logs);
 const flames=[];
 for(let i=0;i<3;i++){const m=new T.Mesh(new T.PlaneGeometry(1.3,1.6),flameMat.clone());m.material.uniforms.seed.value=i*3.7;m.position.set((i-1)*.48,FLOOR+1.05,-2.75+i*.03);g.add(m);flames.push(m)}
 // 壁炉台
 const shelf=add(new T.Mesh(new T.BoxGeometry(5.8,.22,1.15),mats.woodDark),true);shelf.position.set(0,-.12,-2.55);
 const shelf2=add(new T.Mesh(new T.BoxGeometry(5.5,.12,1.0),mats.woodDark),true);shelf2.position.set(0,-.29,-2.6);
 // 花环 + 灯
 const gar=[];const lights=[];
 for(let i=0;i<=40;i++){const x=-2.8+i*.14,sag=.18*sin(i/40*PI*2.5)**2;const y=-.2-sag;
  gar.push(p(SPH_S,i%3?0x1c5a34:0x2a7a44,[x,y,-1.98],[.17,.14,.14],[random(),random(),0]));
  if(i%4===2)gar.push(p(SPH_S,[0xd81e3a,0xffc93c,0xd81e3a][i%3],[x,y-.08,-1.86],.07));
  if(i%2===0)lights.push([x,y-.05,-1.84,[0xff4a5a,0xffd23a,0x4ae0a0,0x4aa8ff,0xff8ad8][i/2%5]])}
 gar.push(p(SPH_S,0xd81e3a,[-2.8,-.16,-1.9],[.18,.12,.1]),p(SPH_S,0xd81e3a,[2.8,-.16,-1.9],[.18,.12,.1]));
 const garM=new T.Mesh(merge(gar),mats.vcRough);g.add(garM);
 // 蜡烛
 for(const x of [-2.35,-2.0,2.05]){const h=x===-2.0?.45:.65;const c=new T.Mesh(merge([p(CYL,0xf6ecd6,[x,.0+h/2,-2.6],[.09,h,.09]),p(CYL,0xc8a040,[x,.02,-2.6],[.15,.04,.15])]),mats.vc);g.add(c);lights.push([x,h+.12,-2.6,0xffc070,1.4])}
 // 花环挂墙
 const wr=[];for(let i=0;i<46;i++){const a=i/46*PI*2;wr.push(p(SPH_S,i%2?0x1c5a34:0x2c7c46,[cos(a)*.75,3.6+sin(a)*.75,-2.75],[.2,.16,.12],[random(),random(),a]));if(i%5===0)wr.push(p(SPH_S,0xd81e3a,[cos(a)*.75,3.6+sin(a)*.75,-2.62],.08))}
 wr.push(p(TOR,0xd81e3a,[-.16,2.82,-2.6],[.16,.12,.14],[0,0,.3]),p(TOR,0xd81e3a,[.16,2.82,-2.6],[.16,.12,.14],[0,0,-.3]),p(SPH_S,0xb0122a,[0,2.82,-2.55],.07));
 // 花环挡投放爪，不放了
 // 圣诞树（左）
 const tr=[];const TX=-3.35,TZ=-1.7;
 tr.push(p(CYL,0x5a3420,[TX,FLOOR+.35,TZ],[.18,.7,.18]),p(CYL,0xb8202e,[TX,FLOOR+.25,TZ],[.55,.5,.55]));
 for(let k=0;k<5;k++){const r=1.6-k*.28,y=FLOOR+.9+k*.95;tr.push(p(CONE,k%2?0x1f6e3e:0x1a5e36,[TX,y+.6,TZ],[r,1.5,r]))}
 tr.push(p(new T.OctahedronGeometry(.3),0xffd23a,[TX,FLOOR+6.3,TZ],1));
 const orn=[0xd81e3a,0xffc93c,0x4aa8ff,0xe8e8f0,0xb05ad8];
 for(let k=0;k<26;k++){const y=FLOOR+1.2+random()*4.6,r=(1.6-(y-FLOOR-.9)/.95*.28)*.9;const a=random()*PI*1.2-PI*.1;tr.push(p(SPH_S,orn[k%5],[TX+cos(a)*r,y,TZ+sin(a)*r*.8],.13))}
 for(let k=0;k<5;k++){const c=[0xd81e3a,0x2a9a52,0x3e7be0,0xffc93c,0xb05ad8][k];tr.push(p(BOX,c,[TX+1.1+k*.32-(k>2?.9:0),FLOOR+.25,TZ+.9-(k%2)*.4],[.5,.5-(k%2)*.12,.5],[0,k*.5,0]),p(BOX,0xfff0c0,[TX+1.1+k*.32-(k>2?.9:0),FLOOR+.25,TZ+.9-(k%2)*.4],[.52,.52-(k%2)*.12,.1],[0,k*.5,0]))}
 const trM=new T.Mesh(merge(tr),mats.vcGloss);trM.castShadow=true;trM.receiveShadow=true;g.add(trM);
 for(let k=0;k<40;k++){const y=FLOOR+1.1+(k/40)*4.8,r=max(.2,1.62-(y-FLOOR-.9)/.95*.28)*.95;const a=k*2.4%(PI*1.3)-PI*.15;lights.push([TX+cos(a)*r,y,TZ+sin(a)*r*.85,[0xff4a5a,0xffd23a,0x4ae0a0,0x4aa8ff,0xff8ad8][k%5]])}
 // 窗（右）
 const WX=3.05;
 const win=new T.Mesh(new T.PlaneGeometry(1.7,2.9),mats.night);win.position.set(WX,2.4,WALLZ+.02);g.add(win);
 const fr=[];fr.push(p(BOX,0xf3ead8,[WX,3.9,WALLZ+.08],[1.9,.14,.14]),p(BOX,0xf3ead8,[WX,.9,WALLZ+.08],[2.1,.18,.3]),p(BOX,0xf3ead8,[WX-.92,2.4,WALLZ+.08],[.12,3.1,.14]),p(BOX,0xf3ead8,[WX+.92,2.4,WALLZ+.08],[.12,3.1,.14]),p(BOX,0xf3ead8,[WX,2.4,WALLZ+.08],[.06,2.9,.08]),p(BOX,0xf3ead8,[WX,2.5,WALLZ+.08],[1.7,.06,.08]));
 for(let k=0;k<7;k++)fr.push(p(CYL,0x8e1a26,[WX-1.15+(k%2)*.05,2.3,WALLZ+.3+k*.02],[.16,3.6,.1],[0,0,0]));
 fr.push(p(BOX,0x8e1a26,[WX,4.15,WALLZ+.25],[2.4,.3,.15]));
 const frM=new T.Mesh(merge(fr),mats.vcRough);frM.receiveShadow=true;g.add(frM);
 // 地毯
 const rug=new T.Mesh(new T.CircleGeometry(2.4,48),mats.rug);rug.rotation.x=-PI/2;rug.position.set(.3,FLOOR+.012,.4);rug.receiveShadow=true;g.add(rug);
 // 灯点
 const gl=glowPoints(lights.length+4,true);statics.push(gl);g.add(gl.points);
 const L=lights.map(l=>({x:l[0],y:l[1],z:l[2],c:lin(l[3]),s:l[4]||1,ph:random()*7}));
 // 窗外雪
 const snowN=LOW?30:60,snow=[];for(let k=0;k<snowN;k++)snow.push({x:WX-.8+random()*1.6,y:1+random()*2.8,v:.25+random()*.35,ph:random()*7});
 const sg=glowPoints(snowN,false);statics.push(sg);g.add(sg.points);
 g.userData={flames,update(t,dt,fire){
  for(const f of flames){f.material.uniforms.t.value=t;f.material.uniforms.amp.value=fire}
  gl.begin();for(const l of L){const tw=.65+.35*sin(t*(1.5+l.ph*.3)+l.ph);gl.put(l.x,l.y,l.z,l.c.r*1.6,l.c.g*1.6,l.c.b*1.6,.36*l.s,tw)}gl.end();
  sg.begin();for(const s of snow){s.y-=s.v*dt;if(s.y<1)s.y=3.85;sg.put(s.x+sin(t+s.ph)*.05,s.y,WALLZ+.06,1,1,1,.05,.9)}sg.end();
 }};
 return g;
}

const thumbs=[];
function designThumb(i){if(thumbs[i])return thumbs[i];const src=designMats[i].map.image;const c=document.createElement('canvas');c.width=96;c.height=128;const g=c.getContext('2d');g.drawImage(src,0,0,src.width*.5,src.height*.5,0,0,96,128);return thumbs[i]=c.toDataURL('image/jpeg',.8)}
return {designThumb,lin,mats,FLOOR,WALLZ,CY,DROP_Y,DESIGNS,PLEN,toy,stocking,miniStocking,bow,claw,cat,room,fx,glowPoints,glowTex,surf};
}};
})(window);

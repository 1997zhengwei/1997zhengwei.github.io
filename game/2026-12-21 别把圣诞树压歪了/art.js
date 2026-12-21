// 别把圣诞树压歪了 v2 · 美术模块（three.js r128）
// 分层针叶树（每层一次绘制）/ Q 版描边角色 / 三套夜景 / 装饰实例 / GPU 粒子
(function(global){
'use strict';
global.TipArt={create(T,renderer,scene,opt){
opt=opt||{};
const LOW=!!opt.low;
const {sin,cos,PI,random,min,max,abs}=Math;
const lin=h=>new T.Color(h).convertSRGBToLinear();
const mixC=(a,b,u)=>lin(a).lerp(lin(b),u);

/* ---------------- 纹理 ---------------- */
function canvasTex(w,h,draw,srgb=true){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);if(srgb)t.encoding=T.sRGBEncoding;return t;
}
const glowTex=canvasTex(128,128,(g,w)=>{const r=g.createRadialGradient(64,64,0,64,64,64);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(255,255,255,.75)');r.addColorStop(.45,'rgba(255,255,255,.22)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)},false);
const dotTex=canvasTex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.55,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)},false);
// 针叶灰度纹理：乘顶点色，木头/雪也借它出细节
const needleTex=canvasTex(256,256,(g,w,h)=>{
 g.fillStyle='#bfbfbf';g.fillRect(0,0,w,h);
 for(let i=0;i<2600;i++){
  const x=random()*w,y=random()*h,l=6+random()*12,a=PI/2+(random()-.5)*.9;
  const v=150+Math.floor(random()*105);g.strokeStyle=`rgb(${v},${v},${v})`;g.lineWidth=1+random()*1.4;
  g.beginPath();g.moveTo(x,y);g.lineTo(x+cos(a)*l*.35,y+sin(a)*l);g.stroke();
 }
});
needleTex.wrapS=needleTex.wrapT=T.RepeatWrapping;
const snowGroundTex=canvasTex(256,256,(g,w,h)=>{
 g.fillStyle='#e9eef6';g.fillRect(0,0,w,h);
 for(let i=0;i<900;i++){const v=215+Math.floor(random()*40);g.fillStyle=`rgba(${v},${v+4},255,.5)`;g.beginPath();g.arc(random()*w,random()*h,1+random()*6,0,7);g.fill()}
});
snowGroundTex.wrapS=snowGroundTex.wrapT=T.RepeatWrapping;snowGroundTex.repeat.set(18,18);

/* ---------------- 环境反射 ---------------- */
let envTex=null;
{
 const es=new T.Scene();
 const sg=new T.SphereGeometry(50,32,16);const c=[];const p=sg.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i)/50;const col=y>0?mixC(0x2a3f7a,0x0b1430,min(1,y*1.6)):mixC(0x2a3f7a,0x6b5140,min(1,-y*3));c.push(col.r,col.g,col.b)}
 sg.setAttribute('color',new T.Float32BufferAttribute(c,3));
 es.add(new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
 const warm=new T.MeshBasicMaterial({color:lin(0xffc070).multiplyScalar(3)});
 for(let i=0;i<9;i++){const m=new T.Mesh(new T.PlaneGeometry(5,3),warm);const a=i/9*PI*2;m.position.set(sin(a)*40,-3+random()*4,cos(a)*40);m.lookAt(0,0,0);es.add(m)}
 const moon=new T.Mesh(new T.CircleGeometry(5,20),new T.MeshBasicMaterial({color:lin(0xfff4d8).multiplyScalar(4)}));moon.position.set(20,30,-30);moon.lookAt(0,0,0);es.add(moon);
 const pm=new T.PMREMGenerator(renderer);envTex=pm.fromScene(es,0.04).texture;pm.dispose();
 scene.environment=envTex;
}

/* ---------------- 几何工具 ---------------- */
// parts: [{g:BufferGeometry, m:Matrix4?, c:Color|null}] → 合并成一个带顶点色的几何体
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
// 按环生成网格：rings=[[{x,y,z,c}...S+1]...]
function ringGeo(rings,uRep=6){
 const S=rings[0].length-1,P=[],C=[],U=[],I=[];
 rings.forEach((r,k)=>r.forEach((v,j)=>{P.push(v.x,v.y,v.z);C.push(v.c.r,v.c.g,v.c.b);U.push(j/S*uRep,k/(rings.length-1)*2)}));
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<S;j++){const a=k*(S+1)+j,b=a+1,c=a+S+1,d=c+1;I.push(a,c,b,b,c,d)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g;
}

/* ---------------- 材质 ---------------- */
const mats={
 tree:new T.MeshStandardMaterial({map:needleTex,vertexColors:true,roughness:.86,metalness:0,envMapIntensity:.55,side:T.DoubleSide}),
 vc:new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:0,envMapIntensity:.6}),
 vcFlat:new T.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0,flatShading:true,envMapIntensity:.4}),
 glowWin:new T.MeshBasicMaterial({color:lin(0xffc56a).multiplyScalar(1.6)}),
 ball:new T.MeshStandardMaterial({color:0xffffff,roughness:.22,metalness:.3,envMapIntensity:1.1}),
 gold:new T.MeshStandardMaterial({color:lin(0xffc93c),roughness:.25,metalness:.9,envMapIntensity:1.4}),
 gift:new T.MeshStandardMaterial({color:0xffffff,roughness:.5,metalness:.05,envMapIntensity:.8}),
 cane:new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.05,envMapIntensity:1}),
 bulb:new T.MeshBasicMaterial({color:0xffffff}),
 outline:new T.MeshBasicMaterial({color:lin(0x1a0f1e),side:T.BackSide}),
 ground:new T.MeshStandardMaterial({map:snowGroundTex,color:lin(0xc9d6ee),roughness:.95,envMapIntensity:.4})
};
const toon=(hex,rough=.55,extra)=>new T.MeshStandardMaterial(Object.assign({color:lin(hex),roughness:rough,metalness:0,envMapIntensity:.7},extra||{}));

/* ---------------- 圣诞树每一层 ---------------- */
// r=层半径；返回 {geo, bulbs, tip(side)}
const TIP_OUT=0.42;
function tierGeo(r,seed,opt){
 opt=opt||{};
 let s=seed*9301+49297;const rnd=()=>((s=(s*9301+49297)%233280)/233280);
 const S=26,rot=rnd()*PI*2;
 const deep=lin(opt.ice?0x0f4a5a:0x0b3d27),mid=lin(opt.ice?0x2a8aa0:0x1b6b3c),tipC=lin(opt.ice?0x7fd0e0:0x3a9550),frost=lin(0xe6f0f7),under=lin(0x062417);
 const rings=[];
 const ring=(fn)=>{const a=[];for(let j=0;j<=S;j++){const jj=j%S,ang=rot+j/S*PI*2;a.push(fn(jj,ang))}rings.push(a)};
 const jit=[];for(let j=0;j<S;j++)jit.push(1+(rnd()-.5)*.12);
 const frosty=[];for(let j=0;j<S;j++)frosty.push(rnd()<.55);
 const P=(rad,y,ang,c)=>({x:sin(ang)*rad,y,z:cos(ang)*rad,c});
 ring((j,a)=>P(r*.15,.85,a,deep));
 ring((j,a)=>P(r*.42*(1+(jit[j]-1)*.5),.46,a,deep.clone().lerp(mid,.4)));
 ring((j,a)=>P(r*.68*jit[j],.02,a,mid));
 ring((j,a)=>P(r*.88*jit[j],-.36,a,mid.clone().lerp(tipC,.5)));
 ring((j,a)=>{const tip=j%2===0;const c=tip?(frosty[j]?tipC.clone().lerp(frost,.75):tipC):mid.clone().lerp(tipC,.3);return P(r*(tip?1:.8)*jit[j],tip?-.64:-.47,a,c)});
 ring((j,a)=>P(r*.55,-.5,a,under));
 ring((j,a)=>P(r*.14,-.28,a,under));
 const parts=[{g:ringGeo(rings,8)}];
 // 积雪团
 const snowC=lin(0xf3f7ff),snowSh=lin(0xc9d6ee);
 const nClump=6+Math.floor(r*2);
 for(let i=0;i<nClump;i++){
  const a=rot+rnd()*PI*2,rr=r*(.6+rnd()*.2),y=.02-(rr/r-.68)*1.9;
  const sz=min(.36,r*.14)*(.75+rnd()*.5);
  const g=new T.SphereGeometry(1,9,6);
  parts.push({g,m:M4(sin(a)*rr,y,cos(a)*rr,.35,a,0,sz*1.2,sz*.5,sz*.9),c:rnd()<.5?snowC:snowC.clone().lerp(snowSh,.4)});
 }
 // 左右落脚树枝：木枝 + 针叶簇 + 雪垫
 const wood=lin(0x5b3620);
 for(const sd of [-1,1]){
  const x0=sd*r*.55,x1=sd*(r+TIP_OUT),len=abs(x1-x0);
  parts.push({g:new T.CylinderGeometry(.075,.13,len,7),m:M4((x0+x1)/2,-.46,.32,0,0,sd*PI/2),c:wood});
  for(let k=0;k<4;k++){
   const a=k/4*PI*2+rnd();
   parts.push({g:new T.ConeGeometry(.2,.55,6),m:M4(x1-sd*.12+cos(a)*.06,-.56,.32+sin(a)*.16,PI*.5+sin(a)*.5,0,-sd*(PI*.62+cos(a)*.2),1,1,1),c:tipC});
  }
  parts.push({g:new T.SphereGeometry(1,10,6),m:M4(x1-sd*.06,-.38,.32,0,0,0,.36,.11,.3),c:snowC});
 }
 // 灯串：两段垂弧，灯泡挂在弧线上
 const bulbs=[],wire=[];
 const surfR=y=>r*(.68+(0.02-y)/0.38*.2);
 const A0=-1.25,A1=1.25,SW=2;
 for(let i=0;i<=28;i++){
  const u=i/28,a=A0+(A1-A0)*u,f=(u*SW)%1;const y=-.04-.3*sin(f*PI);const rr=surfR(y)+.05;
  wire.push(new T.Vector3(sin(a)*rr,y,cos(a)*rr));
 }
 const NB=7;
 for(let i=0;i<NB;i++){
  const u=(i+.5)/NB,a=A0+(A1-A0)*u,f=(u*SW)%1;const y=-.04-.3*sin(f*PI)-.07;const rr=surfR(y)+.1;
  bulbs.push(new T.Vector3(sin(a)*rr,y,cos(a)*rr));
 }
 parts.push({g:new T.TubeGeometry(new T.CatmullRomCurve3(wire),40,.018,4,false),c:lin(0x1c2a1c)});
 return {geo:merge(parts),bulbs,r};
}
// 站位：树枝末端雪垫上
const tipPos=(r,side)=>new T.Vector3(side*(r+TIP_OUT-.06),-.33,.32);
const hangPos=(r,side)=>new T.Vector3(side*(r+TIP_OUT-.16),-.62,.4);
const coinPos=(r,side)=>new T.Vector3(side*(r+TIP_OUT-.06),.35,.32);

function trunkGeo(){
 const parts=[];
 parts.push({g:new T.CylinderGeometry(.32,.42,1.6,10),m:M4(0,.95,0),c:lin(0x5b3620)});
 // 木箱底座 + 红丝带
 parts.push({g:new T.BoxGeometry(2.2,.9,2.2),m:M4(0,.45,0),c:lin(0x9a5a2c)});
 for(let i=0;i<4;i++)parts.push({g:new T.BoxGeometry(2.24,.12,2.24),m:M4(0,.12+i*.22,0),c:lin(i%2?0x7a4420:0xb06a34)});
 parts.push({g:new T.BoxGeometry(2.26,.22,.3),m:M4(0,.55,0),c:lin(0xd2203a)});
 parts.push({g:new T.BoxGeometry(.3,.22,2.26),m:M4(0,.55,0),c:lin(0xd2203a)});
 parts.push({g:new T.TorusGeometry(.22,.07,6,12),m:M4(-.25,.75,1.12,0,0,.6),c:lin(0xd2203a)});
 parts.push({g:new T.TorusGeometry(.22,.07,6,12),m:M4(.25,.75,1.12,0,0,-.6),c:lin(0xd2203a)});
 // 树下礼物
 const gc=[0xe8344e,0x2f9e62,0x3e7be0,0xf2b632,0xb05ad8];
 for(let i=0;i<6;i++){const a=i/6*PI*2+.4,rr=1.9+(i%2)*.5,s=.5+((i*37)%5)*.08;
  parts.push({g:new T.BoxGeometry(s,s*.9,s),m:M4(sin(a)*rr,s*.45,cos(a)*rr,0,a,0),c:lin(gc[i%5])});
  parts.push({g:new T.BoxGeometry(s*1.02,s*.92,s*.18),m:M4(sin(a)*rr,s*.45,cos(a)*rr,0,a,0),c:lin(0xffe7a0)});
 }
 return merge(parts);
}
function starGeo(){
 const sh=new T.Shape();
 for(let i=0;i<10;i++){const a=i/10*PI*2+PI/2,r=i%2?.42:1;const x=cos(a)*r,y=sin(a)*r;i?sh.lineTo(x,y):sh.moveTo(x,y)}
 const g=new T.ExtrudeGeometry(sh,{depth:.22,bevelEnabled:true,bevelThickness:.12,bevelSize:.1,bevelSegments:2});
 g.translate(0,0,-.11);g.computeVertexNormals();return g;
}

/* ---------------- 装饰几何 ---------------- */
const ornGeo={
 ball:new T.SphereGeometry(.24,16,12),
 cap:new T.CylinderGeometry(.06,.07,.08,8).translate(0,.25,0),
 gift:new T.BoxGeometry(.42,.38,.42),
 ribbon:merge([{g:new T.BoxGeometry(.44,.4,.1)},{g:new T.BoxGeometry(.1,.4,.44)},{g:new T.TorusGeometry(.08,.03,5,10),m:M4(-.07,.23,0,0,0,.7)},{g:new T.TorusGeometry(.08,.03,5,10),m:M4(.07,.23,0,0,0,-.7)}]),
 cane:null,star:null
};
{
 // 拐杖糖：红白螺旋条纹顶点色
 const pts=[];for(let i=0;i<=8;i++)pts.push(new T.Vector3(0,-.42+i*.08,0));
 for(let i=1;i<=8;i++){const a=i/8*PI;pts.push(new T.Vector3(.12-cos(a)*.12,.22+sin(a)*.14,0))}
 const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,.055,8,false);
 const p=g.attributes.position,c=[];const red=lin(0xe0203a),wh=lin(0xfff8f0);
 for(let i=0;i<p.count;i++){const v=(Math.floor(i/9))/40;const t=(v*9+Math.atan2(p.getZ(i),p.getX(i))/(PI*2))%1;const cc=(t<0?t+1:t)<.5?red:wh;c.push(cc.r,cc.g,cc.b)}
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));ornGeo.cane=g;
 ornGeo.star=starGeo().scale(.26,.26,.4);
}

/* ---------------- 角色 ---------------- */
const LOOKS=[
 {name:'elf',body:0x2ea552,hat:0xe02a3c,skin:0xffd2ad,trim:0xffffff,boot:0xd8283a,cost:0},
 {name:'santa',body:0xd8233a,hat:0xd8233a,skin:0xffd2ad,trim:0xffffff,boot:0x2a1e24,cost:25},
 {name:'ginger',body:0xbd6c2e,hat:0xbd6c2e,skin:0xbd6c2e,trim:0xffffff,boot:0xbd6c2e,cost:60},
 {name:'penguin',body:0x23293a,hat:0x2f7fe0,skin:0xffffff,trim:0xffffff,boot:0xff9a1e,cost:100},
 {name:'deer',body:0x9c5a30,hat:0x2a9a52,skin:0xc78a5a,trim:0xf3e2c8,boot:0x4a2c1a,cost:150}
];
function outline(mesh,w=.045){
 const o=new T.Mesh(mesh.geometry,mats.outline);
 const s=mesh.geometry.boundingSphere||(mesh.geometry.computeBoundingSphere(),mesh.geometry.boundingSphere);
 const k=1+w/max(.05,s.radius);o.scale.setScalar(k);o.castShadow=false;mesh.add(o);return mesh;
}
function part(geo,mat,x,y,z,sx=1,sy=sx,sz=sx,ol=true){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;if(ol)outline(m);return m;
}
const SPH=new T.SphereGeometry(1,18,14),SPH_S=new T.SphereGeometry(1,10,8),CYL=new T.CylinderGeometry(1,1,1,12),CONE=new T.ConeGeometry(1,1,14);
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

function squirrel(){
 const root=new T.Group(),b=new T.Group();root.add(b);
 const fur=toon(0xc4652a,.7),belly=toon(0xf2d2a2,.7),dk=toon(0x1b1420,.3);
 b.add(part(SPH,fur,0,.22,0,.2,.24,.18));
 b.add(part(SPH,belly,0,.2,.1,.13,.16,.1,false));
 const head=new T.Group();head.position.set(0,.5,.04);b.add(head);
 head.add(part(SPH,fur,0,0,0,.17,.15,.15));
 for(const s of [-1,1]){head.add(part(CONE,fur,s*.09,.15,0,.045,.1,.03,false));head.add(part(SPH_S,dk,s*.065,.03,.13,.03,.035,.02,false))}
 head.add(part(SPH_S,dk,0,-.03,.15,.025,.02,.02,false));
 // 大尾巴
 const tail=new T.Group();tail.position.set(0,.18,-.16);b.add(tail);
 [[0,.05,-.05,.14],[0,.22,-.14,.16],[0,.42,-.12,.17],[0,.56,-.02,.14],[0,.6,.08,.1]].forEach(p=>tail.add(part(SPH,fur,p[0],p[1],p[2],p[3],p[3]*1.05,p[3]*.9,false)));
 outline(tail.children[2],.06);
 // 橡果
 b.add(part(SPH_S,toon(0x8a5a2a,.5),0,.32,.2,.06,.07,.06,false));
 root.userData={b,tail,head};
 root.scale.setScalar(1.15);
 return root;
}

/* ---------------- 场景背景 ---------------- */
const SCENES=[
 {sky:[0x07102a,0x1d3a6e,0x3c4f8a],fog:0x1b2c55,hemi:[0x9fb8ff,0x3a2a2a],moon:1,houses:12,pines:14,aurora:0},
 {sky:[0x060e1e,0x16324e,0x2d5468],fog:0x15283c,hemi:[0x8fc0e8,0x22302a],moon:1,houses:2,pines:70,aurora:.4},
 {sky:[0x0a0820,0x241c52,0x4a3c7a],fog:0x221c46,hemi:[0xb0a8ff,0x2a2236],moon:1,houses:1,pines:20,aurora:1,peaks:1},
 {sky:[0x050818,0x1a1450,0x3a2a6a],fog:0x1a1640,hemi:[0xb8a8ff,0x2a2236],moon:1,houses:3,pines:30,aurora:1.2,peaks:1},
 {sky:[0x200d32,0x6a2b5b,0xe68769],fog:0x562645,hemi:[0xffcfec,0x492326],moon:1,houses:19,pines:24,aurora:.45},
 {sky:[0x031932,0x095063,0x5ba9ad],fog:0x103e53,hemi:[0xafffea,0x153043],moon:1,houses:3,pines:46,aurora:1,peaks:1},
 {sky:[0x0e0527,0x382177,0x8b4574],fog:0x301950,hemi:[0xe1c7ff,0x361d39],moon:1,houses:6,pines:22,aurora:1.4,peaks:1}
];
function skyDome(cfg){
 const g=new T.SphereGeometry(300,32,16);
 const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:lin(cfg.sky[0])},mid:{value:lin(cfg.sky[1])},bot:{value:lin(cfg.sky[2])}},
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top,mid,bot;varying vec3 vP;void main(){float y=vP.y;vec3 c=y>0.12?mix(mid,top,smoothstep(.12,.7,y)):mix(bot,mid,smoothstep(-.05,.12,y));gl_FragColor=vec4(c,1.);}'});
 const s=new T.Mesh(g,m);s.renderOrder=-10;s.frustumCulled=false;return s;
}
function starField(n){
 const P=[],C=[];
 for(let i=0;i<n;i++){const a=random()*PI*2,y=.08+random()*.9,r=260;const h=Math.sqrt(1-y*y);P.push(cos(a)*h*r,y*r,sin(a)*h*r);const b=.4+random()*.8;C.push(b,b,b*1.1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));
 const p=new T.Points(g,new T.PointsMaterial({size:2.2,map:dotTex,vertexColors:true,transparent:true,depthWrite:false,sizeAttenuation:false,fog:false}));p.renderOrder=-9;return p;
}
function sprite(tex,color,size,opacity=1,add=true){
 const s=new T.Sprite(new T.SpriteMaterial({map:tex,color:lin(color),transparent:true,opacity,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,fog:false}));s.scale.setScalar(size);return s;
}
const moonTex=canvasTex(128,128,(g)=>{g.fillStyle='#fff6dc';g.beginPath();g.arc(64,64,60,0,7);g.fill();
 g.fillStyle='rgba(210,200,170,.45)';[[44,50,14],[80,72,10],[60,90,8],[86,40,7]].forEach(c=>{g.beginPath();g.arc(c[0],c[1],c[2],0,7);g.fill()})});
function mountains(cfg){
 const parts=[];
 for(let layer=0;layer<2;layer++){
  const R=layer?150:110,n=48,P=[],C=[],I=[];
  const top=lin(layer?0x2c3a6a:0x3d4c80),bot=lin(layer?0x1a2244:0x26305a),snow=lin(0xdfe8ff);
  for(let i=0;i<=n;i++){const a=i/n*PI*2;const h=(layer?28:16)+sin(i*1.7+layer)*8+sin(i*.61)*10*(1+layer)+random()*4;
   P.push(cos(a)*R,-2,sin(a)*R, cos(a)*R,h,sin(a)*R);C.push(bot.r,bot.g,bot.b);const c=h>(layer?32:22)?snow.clone().lerp(top,.35):top;C.push(c.r,c.g,c.b)}
  for(let i=0;i<n;i++){const a=i*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();
  parts.push(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:true})));
 }
 return parts;
}
function pineGeo(h,seed){
 let s=seed;const rnd=()=>((s=(s*9301+49297)%233280)/233280);
 const parts=[{g:new T.CylinderGeometry(.12*h/3,.16*h/3,h*.25,6),m:M4(0,h*.12,0),c:lin(0x4a2c1a)}];
 const L=4;for(let i=0;i<L;i++){const u=i/L,r=h*.36*(1-u*.7),y=h*.22+u*h*.62;
  parts.push({g:new T.ConeGeometry(r,h*.36,8),m:M4(0,y,0,0,rnd()*3,0),c:mixC(0x14523a,0x23704a,rnd())});
  parts.push({g:new T.ConeGeometry(r*.78,h*.18,8),m:M4(0,y+h*.1,0,0,rnd()*3,0),c:lin(0xeef4ff)});}
 return parts;
}
function house(x,z,ry,seed){
 let s=seed;const rnd=()=>((s=(s*9301+49297)%233280)/233280);
 const wallC=[0xf0e2c8,0xc8553e,0x5b84b8,0x6aa874,0xe6b85a,0xd98aa8][Math.floor(rnd()*6)];
 const w=3+rnd()*1.4,d=3,h=2.4+rnd()*1.2;
 const parts=[],win=[];
 const m=M4(x,0,z,0,ry,0);
 const add=(g,mm,c)=>parts.push({g,m:m.clone().multiply(mm),c:lin(c)});
 add(new T.BoxGeometry(w,h,d),M4(0,h/2,0),wallC);
 const roof=new T.Shape();roof.moveTo(-w/2-.35,0);roof.lineTo(0,1.6);roof.lineTo(w/2+.35,0);roof.lineTo(-w/2-.35,0);
 const rg=new T.ExtrudeGeometry(roof,{depth:d+.6,bevelEnabled:false});rg.translate(0,0,-(d+.6)/2);
 add(rg,M4(0,h,0),0x7a3a2a);
 const sr=new T.Shape();sr.moveTo(-w/2-.42,-.02);sr.lineTo(0,1.72);sr.lineTo(w/2+.42,-.02);sr.lineTo(w/2+.1,-.02);sr.lineTo(0,1.42);sr.lineTo(-w/2-.1,-.02);
 const sg=new T.ExtrudeGeometry(sr,{depth:d+.7,bevelEnabled:false});sg.translate(0,0,-(d+.7)/2);
 add(sg,M4(0,h+.08,0),0xf4f8ff);
 add(new T.BoxGeometry(.5,1.2,.5),M4(w*.25,h+1.1,-.4),0x8a4a3a);
 add(new T.BoxGeometry(.62,.18,.62),M4(w*.25,h+1.75,-.4),0xf4f8ff);
 add(new T.BoxGeometry(.8,1.4,.08),M4(-w*.22,.7,d/2+.02),0x5a3420);
 add(new T.TorusGeometry(.22,.07,6,12),M4(-w*.22,1.65,d/2+.08),0x2a8a4a);
 const wm=[];
 for(const wx of [w*.18,w*.38])if(wx<w/2-.3){wm.push(M4(wx,1.3,d/2+.03));}
 wm.push(M4(0,h+.55,d/2+.25));
 wm.forEach(mm=>{win.push({g:new T.PlaneGeometry(.6,.6),m:m.clone().multiply(mm)});add(new T.BoxGeometry(.72,.08,.08),mm.clone().multiply(M4(0,-.34,0)),0xf4f8ff)});
 return {parts,win};
}
function buildScene(id){
 const cfg=SCENES[id%SCENES.length];
 const g=new T.Group();g.userData.cfg=cfg;
 g.add(skyDome(cfg));g.add(starField(LOW?260:520));
 const moon=sprite(moonTex,0xffffff,16,1,false);moon.position.set(70,95,-200);g.add(moon);
 const halo=sprite(glowTex,0xbfd0ff,90,.45);halo.position.copy(moon.position);g.add(halo);
 mountains(cfg).forEach(m=>g.add(m));
 const ground=new T.Mesh(new T.CircleGeometry(160,48),mats.ground);ground.rotation.x=-PI/2;ground.receiveShadow=true;g.add(ground);
 const parts=[],win=[];
 // 房子：围在树的后方和两侧，不挡镜头
 const nH=cfg.houses;
 for(let i=0;i<nH;i++){
  const a=PI*.62+(i/(max(1,nH-1)))*PI*.76+(random()-.5)*.08;const r=15+(i%3)*4+random()*2;
  const hs=house(sin(a)*r*(nH<3?1.3:1),cos(a)*r*(nH<3?1.3:1)-2,a+PI,i*17+id*5+3);parts.push(...hs.parts);win.push(...hs.win);
 }
 // 松树
 const nP=LOW?Math.floor(cfg.pines*.6):cfg.pines;
 for(let i=0;i<nP;i++){
  const a=PI*.45+random()*PI*1.1,r=12+random()*(id===1?40:26);
  const h=3+random()*(id===1?6:4);
  pineGeo(h,i*31+id).forEach(p=>{p.m=M4(sin(a)*r,0,cos(a)*r-4).multiply(p.m);parts.push(p)});
 }
 if(cfg.peaks){
  for(let i=0;i<9;i++){const a=PI*.55+i/8*PI*.9,r=55+random()*20,h=18+random()*16;
   parts.push({g:new T.ConeGeometry(h*.7,h,7),m:M4(sin(a)*r,h/2-1,cos(a)*r,0,random()*3,0),c:lin(0x3a4272)});
   parts.push({g:new T.ConeGeometry(h*.7*.36,h*.36,7),m:M4(sin(a)*r,h-1-h*.18+.05,cos(a)*r,0,random()*3,0),c:lin(0xe6ecff)});}
 }
 // 路灯
 const lampPos=[];
 for(let i=0;i<(id===0?6:2);i++){const a=PI*.7+i/(id===0?5:1)*PI*.6,r=9.5;const x=sin(a)*r,z=cos(a)*r-1;
  parts.push({g:new T.CylinderGeometry(.08,.12,3.4,6),m:M4(x,1.7,z),c:lin(0x2a2a3a)});
  parts.push({g:new T.BoxGeometry(.42,.5,.42),m:M4(x,3.55,z),c:lin(0x2a2a3a)});
  win.push({g:new T.BoxGeometry(.3,.36,.3),m:M4(x,3.55,z)});lampPos.push(new T.Vector3(x,3.55,z));}
 const props=new T.Mesh(merge(parts),mats.vcFlat);props.receiveShadow=false;g.add(props);
 if(win.length){const wg=merge(win.map(w=>({g:w.g,m:w.m})));g.add(new T.Mesh(wg,mats.glowWin))}
 // 光晕：窗户、路灯
 const glowN=win.length;const gp=[],gc=[],gs=[];
 const v=new T.Vector3();
 win.forEach(w=>{v.setFromMatrixPosition(w.m);gp.push(v.x,v.y,v.z+.2);gc.push(1,.72,.35);gs.push(2.6)});
 lampPos.forEach(p=>{gp.push(p.x,p.y,p.z);gc.push(1,.8,.45);gs.push(5)});
 const glows=glowPoints(gp.length/3,true);glows.setStatic(gp,gc,gs,.75);g.add(glows.points);
 // 极光
 let aur=null;
 if(cfg.aurora){
  aur=new T.Mesh(new T.PlaneGeometry(320,60,64,1),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,
   uniforms:{t:{value:0},k:{value:cfg.aurora}},
   vertexShader:'uniform float t;varying vec2 vU;void main(){vU=uv;vec3 p=position;p.z+=sin(p.x*.03+t*.4)*18.;p.y+=sin(p.x*.05-t*.3)*5.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
   fragmentShader:'uniform float t,k;varying vec2 vU;void main(){float band=smoothstep(0.,.35,vU.y)*smoothstep(1.,.45,vU.y);float s=.55+.45*sin(vU.x*40.+t*1.3)*sin(vU.x*13.-t*.7);vec3 c=mix(vec3(.15,1.,.6),vec3(.55,.35,1.),vU.y);gl_FragColor=vec4(c*band*s*.55*k,1.);}'}));
  if(id>=4){
   const bands=['vec3(1.,.42,.22),vec3(1.,.23,.58)','vec3(.08,.9,.66),vec3(.25,.64,1.)','vec3(1.,.55,.17),vec3(.86,.2,1.)'];
   aur.material.fragmentShader=aur.material.fragmentShader.replace('vec3(.15,1.,.6),vec3(.55,.35,1.)',bands[id-4]);
  }
  aur.position.set(0,id>=4?54:70,-170);aur.renderOrder=-8;g.add(aur);
 }
 g.userData.update=(t)=>{if(aur)aur.material.uniforms.t.value=t};
 return g;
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
  setStatic(P,C,S,a){n=0;for(let i=0;i<S.length;i++)this.put(P[i*3],P[i*3+1],P[i*3+2],C[i*3],C[i*3+1],C[i*3+2],S[i],a);this.end()},
  resize(){m.uniforms.scale.value=renderer.getSize(new T.Vector2()).y*renderer.getPixelRatio()*.5}
 };
}

// 粒子池：叠加（火花/星光）+ 普通（雪雾/彩纸）
function particles(cap,additive){
 const gp=glowPoints(cap,additive);const ps=[];
 return {points:gp.points,gp,
  emit(o){if(ps.length<cap)ps.push(o)},
  update(dt){
   gp.begin();
   for(let i=ps.length-1;i>=0;i--){const p=ps[i];p.life-=dt;if(p.life<=0){ps.splice(i,1);continue}
    p.vy-=(p.g||0)*dt;const d=p.drag?Math.max(0,1-p.drag*dt):1;p.vx*=d;p.vy*=d;p.vz*=d;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    const u=p.life/p.max;const s=p.s*(p.grow?1+(1-u)*p.grow:1)*(p.shrink?u:1);
    gp.put(p.x,p.y,p.z,p.r,p.gg,p.b,s,(p.a||1)*Math.min(1,u*2.2))}
   gp.end();
  },
  clear(){ps.length=0}
 };
}
const sparks=particles(LOW?260:420,true),puffs=particles(LOW?160:260,false);
scene.add(sparks.points,puffs.points);
const fx={
 burst(x,y,z,hex,n,spd=5,size=.5,life=.8){const c=lin(hex);for(let i=0;i<n;i++){const a=random()*PI*2,e=random()*PI-PI/2,v=spd*(.4+random()*.6);
  sparks.emit({x,y,z,vx:cos(a)*cos(e)*v,vy:sin(e)*v+spd*.4,vz:sin(a)*cos(e)*v*.6,g:7,drag:1.2,life:life*(.6+random()*.6),max:life*1.2,s:size*(.6+random()*.7),r:c.r*2,gg:c.g*2,b:c.b*2,shrink:1})}},
 ring(x,y,z,hex,n,spd=4,size=.45){const c=lin(hex);for(let i=0;i<n;i++){const a=i/n*PI*2;sparks.emit({x,y,z,vx:cos(a)*spd,vy:sin(a)*spd,vz:0,drag:2.2,life:.6,max:.6,s:size,r:c.r*2,gg:c.g*2,b:c.b*2,shrink:1})}},
 puff(x,y,z,n=10,size=.7,spd=1.6){for(let i=0;i<n;i++){const a=random()*PI*2;puffs.emit({x,y,z,vx:cos(a)*spd*(.4+random()),vy:random()*spd*.6,vz:sin(a)*spd*.5,drag:2.5,life:.7+random()*.4,max:1.1,s:size*(.6+random()*.6),grow:1.2,r:.95,gg:.97,b:1,a:.85})}},
 confetti(x,y,z,n=40){const cs=[0xff3b5c,0xffd23a,0x3ce0a0,0x4aa8ff,0xff7ad0,0xffffff].map(lin);for(let i=0;i<n;i++){const c=cs[i%cs.length],a=random()*PI*2,v=3+random()*6;
  puffs.emit({x,y,z,vx:cos(a)*v,vy:4+random()*7,vz:sin(a)*v*.5,g:6,drag:1.4,life:1.6+random(),max:2.4,s:.32+random()*.2,r:c.r*1.2,gg:c.g*1.2,b:c.b*1.2})}},
 update(dt){sparks.update(dt);puffs.update(dt)},
 clear(){sparks.clear();puffs.clear()},
 resize(){sparks.gp.resize();puffs.gp.resize()}
};

return {lin,mats,envTex,glowTex,dotTex,tierGeo,tipPos,hangPos,coinPos,trunkGeo,starGeo,ornGeo,hero,squirrel,LOOKS,buildScene,SCENES,glowPoints,fx,merge,M4,TIP_OUT};
}};
})(window);

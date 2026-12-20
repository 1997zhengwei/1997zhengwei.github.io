// 圣诞软糖礼盒 v2 · 3D 美术：包装礼盒 / 三章场景 / 机关 / 雪橇终点 / 客厅圣诞树
(function(global){
'use strict';
const T=THREE,PI=Math.PI,TAU=PI*2;

/* ---------- 数值色板与包装纸 ---------- */
const PAL={1:'#FFD66B',2:'#FFC21A',4:'#FF8A1F',8:'#1AA8FF',16:'#F22848',32:'#9B46FF',64:'#17B85E',128:'#FF3C98',256:'#11C9C2',512:'#FFB000',1024:'#6B3CFF',2048:'#FF2F6E',4096:'#26306B'};
const RIB={1:'#FFFFFF',2:'#E8243C',4:'#FFFFFF',8:'#FFFFFF',16:'#FFE27A',32:'#FFE27A',64:'#E8243C',128:'#FFFFFF',256:'#FFFFFF',512:'#E8243C',1024:'#7CFFF2',2048:'#FFE27A',4096:'#FFD24A'};
function tierOf(v){let p=1;while(p*2<=v&&p<4096)p*=2;return p}
function colOf(v){return PAL[tierOf(v)]}
function ribOf(v){return RIB[tierOf(v)]}

const SKINS={
 classic:{name:'经典',icon:'🎁'},
 ginger:{name:'姜饼',icon:'🍪',base:'#B8682E'},
 candy:{name:'拐杖糖',icon:'🍬',base:'#FFFFFF'},
 snow:{name:'雪花',icon:'❄️',base:'#1E3C8C'},
 plaid:{name:'格纹',icon:'🧣',base:'#C81E32'},
 gold:{name:'金箔',icon:'✨',base:'#E8B230'},
 aurora:{name:'极光',icon:'🌌',base:'#1BC6B4'}
};

function snowflake(c,x,y,r,w){
 c.save();c.translate(x,y);c.lineWidth=w;c.lineCap='round';
 for(let k=0;k<6;k++){c.rotate(PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,-r);c.moveTo(0,-r*.55);c.lineTo(r*.22,-r*.78);c.moveTo(0,-r*.55);c.lineTo(-r*.22,-r*.78);c.stroke()}
 c.restore();
}
function holly(c,x,y,s){
 c.save();c.translate(x,y);
 c.fillStyle='rgba(20,110,60,.55)';
 for(const a of [-.6,.6]){c.save();c.rotate(a);c.beginPath();c.ellipse(0,-s*.6,s*.28,s*.6,0,0,TAU);c.fill();c.restore()}
 c.fillStyle='rgba(230,30,50,.8)';for(const [dx,dy] of [[-s*.15,0],[s*.15,0],[0,-s*.2]]){c.beginPath();c.arc(dx,dy,s*.17,0,TAU);c.fill()}
 c.restore();
}
function paper(c,v,skin){
 const W=256,base=colOf(v),k=Math.round(Math.log2(tierOf(v)));
 if(skin&&skin!=='classic'&&SKINS[skin]){
  const S=SKINS[skin];c.fillStyle=S.base;c.fillRect(0,0,W,W);
  if(skin==='ginger'){c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=7;for(let y=30;y<W;y+=64){c.beginPath();for(let x=0;x<=W;x+=32)c.lineTo(x,y+(x/32%2?14:-14));c.stroke()}
   c.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<10;i++){c.beginPath();c.arc((i*71)%W,(i*113)%W,6,0,TAU);c.fill()}}
  else if(skin==='candy'){c.fillStyle='#E8243C';for(let x=-W;x<W*2;x+=56){c.beginPath();c.moveTo(x,0);c.lineTo(x+28,0);c.lineTo(x+28-W,W);c.lineTo(x-W,W);c.fill()}}
  else if(skin==='snow'){c.strokeStyle='rgba(255,255,255,.85)';for(let i=0;i<7;i++)snowflake(c,(i*97+30)%W,(i*61+40)%W,18+i%3*6,4)}
  else if(skin==='plaid'){c.fillStyle='rgba(20,60,40,.45)';for(let x=0;x<W;x+=64){c.fillRect(x+10,0,22,W);c.fillRect(0,x+10,W,22)}c.fillStyle='rgba(255,230,120,.55)';for(let x=0;x<W;x+=64){c.fillRect(x+40,0,4,W);c.fillRect(0,x+40,W,4)}}
  else if(skin==='gold'){const g=c.createLinearGradient(0,0,W,W);g.addColorStop(0,'#FFE58A');g.addColorStop(.45,'#D9961E');g.addColorStop(.6,'#FFF0B0');g.addColorStop(1,'#C27C12');c.fillStyle=g;c.fillRect(0,0,W,W);c.fillStyle='rgba(255,255,255,.5)';for(let i=0;i<14;i++){c.beginPath();c.arc((i*53)%W,(i*89)%W,3,0,TAU);c.fill()}}
  else if(skin==='aurora'){const g=c.createLinearGradient(0,0,W,W);g.addColorStop(0,'#21E6C1');g.addColorStop(.5,'#5B5BFF');g.addColorStop(1,'#E04BFF');c.fillStyle=g;c.fillRect(0,0,W,W);c.fillStyle='rgba(255,255,255,.75)';for(let i=0;i<18;i++){c.fillRect((i*67)%W,(i*41)%W,3,3)}}
  return {rib:base};
 }
 c.fillStyle=base;c.fillRect(0,0,W,W);
 const p=k%4;
 if(p===0){c.fillStyle='rgba(255,255,255,.22)';for(let x=-W;x<W*2;x+=44){c.beginPath();c.moveTo(x,0);c.lineTo(x+16,0);c.lineTo(x+16-W,W);c.lineTo(x-W,W);c.fill()}}
 else if(p===1){c.fillStyle='rgba(255,255,255,.3)';for(let y=16;y<W;y+=40)for(let x=(y/40%2)*20+12;x<W;x+=40){c.beginPath();c.arc(x,y,7,0,TAU);c.fill()}}
 else if(p===2){c.strokeStyle='rgba(255,255,255,.4)';for(let i=0;i<6;i++)snowflake(c,(i*97+30)%W,(i*61+40)%W,16+i%3*5,4)}
 else{for(let i=0;i<5;i++)holly(c,(i*101+40)%W,(i*67+50)%W,26)}
 return {rib:ribOf(v)};
}

const FONT='"Arial Rounded MT Bold","Fredoka","Microsoft YaHei",Arial,sans-serif';
function fitFont(c,txt,max,boxW){
 let fs=max;c.font=`900 ${fs}px ${FONT}`;
 while(c.measureText(txt).width>boxW&&fs>30){fs-=4;c.font=`900 ${fs}px ${FONT}`}
 return fs;
}

const giftMatCache=new Map();
function giftMat(v,skin){
 const key=v+'|'+(skin||'classic');
 if(giftMatCache.has(key))return giftMatCache.get(key);
 const cv=document.createElement('canvas');cv.width=cv.height=256;
 const c=cv.getContext('2d');
 const r=paper(c,v,skin);
 c.fillStyle=r.rib;c.globalAlpha=.92;c.fillRect(112,0,32,256);c.fillRect(0,112,256,32);c.globalAlpha=1;
 c.fillStyle='rgba(255,255,255,.35)';c.fillRect(118,0,6,256);c.fillRect(0,118,256,6);
 const gl=c.createRadialGradient(70,60,6,128,128,180);gl.addColorStop(0,'rgba(255,255,255,.35)');gl.addColorStop(.55,'rgba(255,255,255,0)');
 c.fillStyle=gl;c.fillRect(0,0,256,256);
 const txt=String(v);
 const fs=fitFont(c,txt,138,214);
 c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
 c.strokeStyle='#141B33';c.lineWidth=Math.max(14,fs*.2);c.strokeText(txt,128,136);
 c.fillStyle='#FFFFFF';c.fillText(txt,128,136);
 const tex=new T.CanvasTexture(cv);tex.anisotropy=4;
 const m=new T.MeshStandardMaterial({map:tex,roughness:skin==='gold'?.25:.42,metalness:skin==='gold'?.45:.04,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.22});
 giftMatCache.set(key,m);
 return m;
}

function roundedBox(w,h,d,r,seg){
 const g=new T.BoxGeometry(w,h,d,seg*2,seg*2,seg*2);
 const pos=g.attributes.position,nor=g.attributes.normal;
 const ix=w/2-r,iy=h/2-r,iz=d/2-r;const v=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3();
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i);
  c.set(Math.max(-ix,Math.min(ix,v.x)),Math.max(-iy,Math.min(iy,v.y)),Math.max(-iz,Math.min(iz,v.z)));
  n.subVectors(v,c);if(n.lengthSq()<1e-9)n.fromBufferAttribute(nor,i);n.normalize();
  v.copy(c).addScaledVector(n,r);pos.setXYZ(i,v.x,v.y,v.z);nor.setXYZ(i,n.x,n.y,n.z);
 }
 return g;
}

const G={
 rbox:roundedBox(1,1,1,.16,3),
 box:new T.BoxGeometry(1,1,1),ball:new T.SphereGeometry(1,16,12),lball:new T.SphereGeometry(1,8,6),
 cyl:new T.CylinderGeometry(1,1,1,16),cone:new T.ConeGeometry(1,1,16),cone6:new T.ConeGeometry(1,1,7),
 torus:new T.TorusGeometry(1,.26,8,20),oct:new T.OctahedronGeometry(1,0),ico:new T.IcosahedronGeometry(1,0),
 plane:new T.PlaneGeometry(1,1),thinTorus:new T.TorusGeometry(1,.07,6,32)
};
const matPool=new Map();
function M(k,fn){let m=matPool.get(k);if(!m){m=fn();matPool.set(k,m)}return m}
function std(hex,r=.5,m=.05,e=0){return M('s'+hex+r+m+e,()=>{const c=new T.Color(hex);return new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,emissive:c.clone().multiplyScalar(e)})})}
function basic(hex,op){return M('b'+hex+(op||''),()=>new T.MeshBasicMaterial({color:hex,transparent:op!=null,opacity:op==null?1:op,depthWrite:op==null}))}
function glow(hex){return M('gl'+hex,()=>new T.MeshBasicMaterial({color:hex}))}
const gold=()=>M('gold',()=>new T.MeshStandardMaterial({color:0xFFCE3A,roughness:.25,metalness:.7,emissive:0x5a3a00,emissiveIntensity:.6}));
const white=()=>std('#FFFFFF',.55,0,.12);

function add(p,geo,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx,rx=0,ry=0,rz=0){
 const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);p.add(o);return o;
}
function canvasTex(w,h,draw,rep){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
 const t=new T.CanvasTexture(cv);if(rep){t.wrapS=t.wrapT=T.RepeatWrapping}return t;
}

const shadowMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasTex(64,64,(c)=>{const g=c.createRadialGradient(32,32,4,32,32,30);g.addColorStop(0,'rgba(10,20,50,.42)');g.addColorStop(1,'rgba(10,20,50,0)');c.fillStyle=g;c.fillRect(0,0,64,64)})});
const shadowGeo=new T.PlaneGeometry(1.5,1.5);shadowGeo.rotateX(-PI/2);

/* ---------- 礼盒（带蝴蝶结与进化头饰） ---------- */
function buildGift(v,skin){
 const root=new T.Group();
 const sh=new T.Mesh(shadowGeo,shadowMat);sh.position.y=.02;root.add(sh);
 const body=new T.Group();root.add(body);
 const mesh=new T.Mesh(G.rbox,giftMat(v,skin));mesh.position.y=.5;mesh.castShadow=true;body.add(mesh);
 const top=new T.Group();top.position.y=1.0;body.add(top);
 root.userData={body,mesh,top,sh,v:null,skin:null};
 setGift(root,v,skin);
 return root;
}
function bow(p,hex){
 const m=std(hex,.35,.05,.18);
 for(const s of [-1,1])add(p,G.torus,m,s*.17,.1,0,.16,.16,.2,0,PI/2,s*.55);
 add(p,G.ball,m,0,.06,0,.09);
 for(const s of [-1,1])add(p,G.box,m,s*.12,.02,.12,.07,.02,.22,0,s*.5,0);
}
function setGift(root,v,skin){
 const u=root.userData;
 if(u.v===v&&u.skin===skin)return;
 const oldTier=u.v==null?0:tierOf(u.v);
 u.v=v;u.skin=skin;u.mesh.material=giftMat(v,skin);
 const tier=tierOf(v);
 if(u.top.children.length&&oldTier===tier&&u.topSkin===skin)return;
 u.topSkin=skin;
 while(u.top.children.length)u.top.remove(u.top.children[0]);
 const rh=skin&&skin!=='classic'?colOf(v):ribOf(v);
 bow(u.top,rh==='#FFFFFF'?'#E8243C':rh);
 const t=u.top;
 if(tier>=1024){
  add(t,G.thinTorus,glow('#7CFFF2'),0,.35,0,.42,.42,.42,1.2,0,.3);
  add(t,G.thinTorus,glow('#E06BFF'),0,.35,0,.36,.36,.36,1.9,0,-.4);
  add(t,G.oct,glow('#FFFFFF'),0,.38,0,.1,.15,.1);
 }else if(tier>=512){
  add(t,G.cyl,gold(),0,.1,0,.36,.12,.36);
  for(let k=0;k<6;k++){const a=k*TAU/6;add(t,G.cone,gold(),Math.sin(a)*.32,.28,Math.cos(a)*.32,.07,.22,.07);add(t,G.ball,std('#E8243C',.2,.1,.3),Math.sin(a)*.32,.42,Math.cos(a)*.32,.05)}
 }else if(tier>=256){
  for(let k=0;k<5;k++){const a=k*TAU/5;add(t,G.oct,std('#BFF6FF',.1,.3,.45),Math.sin(a)*.3,.2,Math.cos(a)*.3,.07,.17,.07)}
  add(t,G.oct,glow('#FFFFFF'),0,.42,0,.13,.2,.13);
 }else if(tier>=128){
  const b=new T.Group();b.position.set(.3,.08,.3);t.add(b);
  add(b,G.ball,gold(),0,.12,0,.17,.15,.17);add(b,G.cone,gold(),0,.02,0,.2,.18,.2);add(b,G.ball,std('#3a2400'),0,-.05,0,.05);
  add(b,G.torus,std('#E8243C',.3),0,.3,0,.06,.06,.06);
 }else if(tier>=64){
  const am=std('#8A4E26',.6);
  for(const s of [-1,1]){
   add(t,G.cyl,am,s*.34,.2,-.05,.04,.4,.04,0,0,-s*.35);
   add(t,G.cyl,am,s*.44,.32,-.05,.03,.18,.03,0,0,s*.6);
   add(t,G.cyl,am,s*.3,.34,-.05,.03,.16,.03,0,0,-s*.9);
  }
 }else if(tier>=32){
  add(t,G.cyl,white(),.18,.05,-.12,.26,.08,.26,0,0,-.2);
  add(t,G.cone,std('#E8243C',.4,0,.12),.24,.28,-.12,.22,.42,.22,0,0,-.35);
  add(t,G.ball,white(),.4,.46,-.12,.08);
 }
}

/* ---------- 机关 ---------- */
function gateTex(op,k){
 const good=op==='mul'||op==='add',big=op==='mul'&&k>=3;
 return canvasTex(256,256,(c)=>{
  const g=c.createLinearGradient(0,0,0,256);
  if(big){g.addColorStop(0,'rgba(255,214,60,.9)');g.addColorStop(1,'rgba(255,140,30,.55)')}
  else if(good){g.addColorStop(0,'rgba(40,220,130,.85)');g.addColorStop(1,'rgba(40,220,200,.45)')}
  else{g.addColorStop(0,'rgba(255,60,90,.85)');g.addColorStop(1,'rgba(255,100,120,.42)')}
  c.fillStyle=g;c.fillRect(0,0,256,256);
  c.strokeStyle='rgba(255,255,255,.25)';for(let i=0;i<5;i++)snowflake(c,30+i*50,30+(i%2)*190,14,3);
  const sym=op==='mul'?'×':op==='add'?'+':op==='div'?'÷':'−';
  const txt=sym+k;
  const fs=fitFont(c,txt,118,220);
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.strokeStyle='#141B33';c.lineWidth=fs*.18;c.strokeText(txt,128,136);c.fillStyle='#fff';c.fillText(txt,128,136);
 });
}
function candyMat(rep){return M('candyM'+rep,()=>{const t=canvasTex(32,128,(c)=>{c.fillStyle='#fff';c.fillRect(0,0,32,128);c.fillStyle='#E8243C';for(let y=-32;y<160;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(32,y+16);c.lineTo(32,y+28);c.lineTo(0,y+12);c.fill()}},true);t.repeat.set(1,rep);return new T.MeshStandardMaterial({map:t,roughness:.35,emissive:0x220808})})}
function buildGate(op,k,w,theme){
 const g=new T.Group();
 const post=theme===1?std('#9A6232',.55):candyMat(3);
 for(const s of [-1,1])add(g,G.cyl,post,s*w/2,1.3,0,.09,2.6,.09);
 add(g,G.cyl,theme===1?std('#9A6232',.55):candyMat(4),0,2.62,0,.09,w+.18,.09,0,0,PI/2);
 if(op==='mul'&&k>=3){for(const s of [-1,1])add(g,G.ball,gold(),s*w/2,2.75,0,.17)}
 add(g,G.torus,std('#1D8A4A',.6,0,.1),0,2.62,.05,.22,.22,.12);add(g,G.ball,std('#E8243C',.3,0,.3),0,2.4,.12,.06);
 const pane=new T.Mesh(G.plane,new T.MeshBasicMaterial({map:gateTex(op,k),transparent:true,side:T.DoubleSide,depthWrite:false}));
 pane.scale.set(w-.12,2.45,1);pane.position.y=1.3;g.add(pane);
 g.userData.pane=pane;
 return g;
}
function buildCane(theme){
 const g=new T.Group();
 if(theme===2){
  for(let k=0;k<5;k++){const a=k*TAU/5;add(g,G.cone6,std('#BFEFFF',.08,.2,.35),Math.cos(a)*.28,.45,Math.sin(a)*.28,.18,.9+.2*(k%2),.18,Math.sin(a)*.25,0,-Math.cos(a)*.25)}
  add(g,G.cone6,std('#E8FBFF',.05,.25,.45),0,.6,0,.24,1.2,.24);
  return g;
 }
 if(theme===1){
  const top=new T.Group();top.position.y=.55;g.add(top);
  add(top,G.cone,std('#E8243C',.35,.05,.1),0,.18,0,.55,.45,.55);
  add(top,G.cone,std('#FFD23A',.35,.05,.1),0,-.18,0,.55,.4,.55,PI,0,0);
  add(top,G.cyl,std('#1AA8FF',.4),0,.5,0,.06,.4,.06);
  g.userData.spin=top;return g;
 }
 const w=new T.Group();w.position.y=.55;g.add(w);
 const cm=candyMat(2);
 for(let k=0;k<4;k++){const arm=new T.Group();arm.rotation.y=k*PI/2;w.add(arm);add(arm,G.cyl,cm,.42,0,0,.1,.84,.1,0,0,PI/2);add(arm,G.torus,cm,.84,.15,0,.14,.14,.4,0,PI/2,0)}
 add(w,G.ball,std('#1D8A4A',.4,0,.15),0,0,0,.2);
 add(g,G.cyl,std('#ddd',.6),0,.25,0,.06,.5,.06);
 g.userData.spin=w;
 return g;
}
function buildRoll(w){
 const g=new T.Group();
 const tex=canvasTex(128,64,(c)=>{c.fillStyle='#1E8A4E';c.fillRect(0,0,128,64);c.fillStyle='#E8243C';for(let x=0;x<128;x+=32)c.fillRect(x,0,12,64);c.strokeStyle='rgba(255,255,255,.7)';for(let i=0;i<4;i++)snowflake(c,22+i*32,32,9,2)},true);
 tex.repeat.set(3,2);
 const m=new T.MeshStandardMaterial({map:tex,roughness:.5});
 const r=add(g,G.cyl,m,0,.48,0,.48,w,.48,0,0,PI/2);
 for(const s of [-1,1])add(g,G.cyl,std('#F5E6C8',.8),s*(w/2+.01),.48,0,.2,.04,.2,0,0,PI/2);
 add(g,G.box,m,0,.02,.6,w*.9,.02,.8);
 g.userData.roll=r;
 return g;
}
function buildSnowball(){
 const g=new T.Group();
 const b=add(g,G.ico,std('#FFFFFF',.8,0,.18),0,.62,0,.62);
 add(b,G.ico,std('#DDEBFF',.9,0,.1),.5,.3,.3,.35);add(b,G.ico,std('#DDEBFF',.9,0,.1),-.4,-.3,.5,.3);
 g.userData.ball=b;
 return g;
}
function buildNut(){
 const g=new T.Group();
 const body=new T.Group();g.add(body);
 add(body,G.cyl,std('#1C2340',.5),-.13,.25,0,.1,.5,.1);add(body,G.cyl,std('#1C2340',.5),.13,.25,0,.1,.5,.1);
 add(body,G.cyl,std('#D81F33',.45,.05,.15),0,.78,0,.27,.6,.22);
 add(body,G.box,gold(),0,.78,.2,.06,.5,.04);
 add(body,G.box,std('#FFFFFF',.5),0,.5,0,.58,.08,.46);
 add(body,G.ball,std('#F6D2B0',.6),0,1.22,0,.2);
 add(body,G.box,white(),0,1.1,.16,.26,.1,.06);
 add(body,G.cyl,std('#14172A',.5),0,1.56,0,.22,.5,.22);
 add(body,G.ball,gold(),0,1.83,0,.07);
 for(const s of [-1,1])add(body,G.cyl,std('#D81F33',.45,.05,.15),s*.33,.82,0,.07,.5,.07);
 for(const s of [-1,1])add(body,G.ball,basic(0x111111),s*.07,1.25,.18,.025);
 g.userData.march=body;
 return g;
}
function buildSnowman(){
 const g=new T.Group();
 add(g,G.ball,white(),0,.45,0,.46);add(g,G.ball,white(),0,1.05,0,.33);
 add(g,G.torus,std('#E8243C',.5,0,.15),0,.82,0,.27,.27,.3,PI/2,0,0);
 add(g,G.cone,std('#FF7A18',.5,0,.2),0,1.06,.36,.07,.28,.07,PI/2,0,0);
 add(g,G.cyl,std('#1C2238',.5),0,1.37,0,.34,.06,.34);add(g,G.cyl,std('#1C2238',.5),0,1.55,0,.22,.32,.22);
 for(const s of [-1,1])add(g,G.ball,basic(0x111111),s*.11,1.14,.28,.04);
 const arms=[];
 for(const s of [-1,1]){const a=new T.Group();a.position.set(s*.38,.95,0);g.add(a);add(a,G.cyl,std('#6B3E1E',.8),s*.25,.12,0,.03,.6,.03,0,0,-s*1.0);arms.push(a)}
 g.userData.arms=arms;
 return g;
}
function buildGem(){
 const g=new T.Group();
 const m=add(g,G.oct,std('#3BEBFF',.1,.3,.55),0,.7,0,.3,.42,.3);
 g.userData.spin=m;
 return g;
}
function buildGold(){
 // 金星礼物：金色礼盒 + 红丝带 + 顶上发光的星 + 光环
 const g=new T.Group(),b=new T.Group();g.add(b);
 add(b,G.rbox,std('#FFC93A',.3,.25,.55),0,.42,0,.72,.72,.72);
 add(b,G.box,std('#E8273F',.4,.1,.15),0,.42,0,.76,.74,.16);
 add(b,G.box,std('#E8273F',.4,.1,.15),0,.42,0,.16,.74,.76);
 const st=new T.Group();st.position.y=1.12;b.add(st);
 for(let i=0;i<5;i++){const a=i/5*PI*2;add(st,G.cone,glow('#FFF2A8'),Math.sin(a)*.24,Math.cos(a)*.24,0,.14,.36,.08,0,0,-a)}
 add(st,G.ball,glow('#FFF6C8'),0,0,0,.2,.2,.1);
 const halo=add(g,G.thinTorus,basic('#FFE27A',.7),0,.05,0,.75,.75,.75,PI/2,0,0);
 g.userData.spin=b;g.userData.star=st;g.userData.halo=halo;
 return g;
}
function buildChimney(){
 const g=new T.Group();
 const brick=M('brickM',()=>new T.MeshStandardMaterial({roughness:.8,map:canvasTex(64,64,(c)=>{c.fillStyle='#A8382A';c.fillRect(0,0,64,64);c.strokeStyle='#E9D2C0';c.lineWidth=2;for(let y=0;y<64;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(64,y);c.stroke();for(let x=(y/16%2)*16;x<64;x+=32){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+16);c.stroke()}}},true)}));
 add(g,G.box,brick,0,.3,0,1.1,.6,1.1);
 add(g,G.box,white(),0,.64,0,1.25,.1,1.25);
 const pad=add(g,G.cyl,std('#FFCE3A',.3,.3,.4),0,.72,0,.4,.06,.4);
 add(g,G.cone,glow('#FFE27A'),0,1.15,0,.22,.3,.22,PI,0,0);
 g.userData.pad=pad;
 return g;
}
function wallTex(v){
 return canvasTex(512,256,(c)=>{
  const g=c.createLinearGradient(0,0,512,256);g.addColorStop(0,'rgba(170,230,255,.85)');g.addColorStop(.5,'rgba(235,250,255,.95)');g.addColorStop(1,'rgba(140,210,255,.85)');
  c.fillStyle=g;c.fillRect(0,0,512,256);
  c.fillStyle='rgba(255,255,255,.5)';c.beginPath();c.moveTo(70,0);c.lineTo(130,0);c.lineTo(50,256);c.lineTo(0,256);c.fill();
  c.strokeStyle='rgba(255,255,255,.6)';for(let i=0;i<4;i++)snowflake(c,40+i*140,40+(i%2)*170,16,3);
  c.strokeStyle=colOf(v);c.lineWidth=14;c.strokeRect(8,8,496,240);
  const txt=String(v),fs=fitFont(c,txt,150,420);
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.strokeStyle='#141B33';c.lineWidth=fs*.2;c.strokeText(txt,256,136);c.fillStyle=colOf(v);c.fillText(txt,256,136);
 });
}
function buildWall(v){
 const g=new T.Group();
 const m=new T.Mesh(new T.BoxGeometry(5.2,2.3,.3),new T.MeshStandardMaterial({map:wallTex(v),roughness:.1,metalness:.15,transparent:true,opacity:.93,emissive:0x89c8ff,emissiveIntensity:.15}));
 m.position.y=1.15;g.add(m);
 for(const s of [-1,1]){add(g,G.cone6,std('#CFF3FF',.08,.2,.3),s*2.6,1.4,0,.3,2.8,.3);add(g,G.oct,glow('#FFFFFF'),s*2.6,3,0,.16,.24,.16)}
 return g;
}
function buildBelt(len,push){
 const tex=canvasTex(128,128,(c)=>{c.fillStyle='#3A3F4E';c.fillRect(0,0,128,128);c.fillStyle='#FFC21A';for(let i=0;i<2;i++){c.beginPath();c.moveTo(20+i*64,30);c.lineTo(52+i*64,64);c.lineTo(20+i*64,98);c.lineTo(36+i*64,98);c.lineTo(68+i*64,64);c.lineTo(36+i*64,30);c.fill()}},true);
 tex.repeat.set(2.4,len/2.6);
 const g=new T.Group();
 const p=new T.Mesh(G.plane,new T.MeshStandardMaterial({map:tex,roughness:.6,emissive:0x333333}));
 p.rotation.x=-PI/2;if(push<0)p.rotation.z=PI;p.scale.set(5.3,len,1);p.position.y=.03;g.add(p);
 for(const s of [-1,1])add(g,G.cyl,std('#8A8F9E',.4,.6),s*2.7,.12,0,.12,len,.12,PI/2,0,0);
 g.userData.tex=tex;
 return g;
}
function buildIcePatch(len){
 const tex=canvasTex(128,128,(c)=>{const g=c.createLinearGradient(0,0,128,128);g.addColorStop(0,'#BFEFFF');g.addColorStop(1,'#7FD4FF');c.fillStyle=g;c.fillRect(0,0,128,128);c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=2;for(let i=0;i<6;i++){c.beginPath();c.moveTo(i*24,0);c.lineTo(i*24+40,128);c.stroke()}},true);
 tex.repeat.set(2,len/4);
 const p=new T.Mesh(G.plane,new T.MeshStandardMaterial({map:tex,roughness:.05,metalness:.3,transparent:true,opacity:.85,emissive:0x2a6a90,emissiveIntensity:.4}));
 p.rotation.x=-PI/2;p.scale.set(5.3,len,1);p.position.y=.025;
 const g=new T.Group();g.add(p);return g;
}

/* ---------- 跑道 + 灯串护栏 ---------- */
const THEMES=[
 {name:'town',sky:['#2B2357','#7A4C8F','#FF9F6B'],fog:'#7A5A8C',fogN:34,fogF:115,hemi:['#FFE0C4','#5A4A88',1.0],sun:['#FFB880',1.15],track:'#F4F6FF',edge:'#B9C8F0'},
 {name:'workshop',sky:['#2A160C','#4A2A16','#7A4826'],fog:'#3A2213',fogN:28,fogF:100,hemi:['#FFE6BC','#6A4A2A',1.05],sun:['#FFDDA0',1.05],track:'#C98B52',edge:'#7A4A26'},
 {name:'aurora',sky:['#030818','#0B1C44','#1D4A7A'],fog:'#14305C',fogN:18,fogF:95,hemi:['#8FA8E8','#0C1838',.58],sun:['#C4D8FF',.66],track:'#D4E2FA',edge:'#8AB0E0'}
];
function buildTrack(theme,len){
 const th=THEMES[theme],grp=new T.Group();
 const W=5.6,TL=len+140,zc=-(len/2)+10;
 let trackMat;
 if(theme===1){
  const t=canvasTex(256,256,(c)=>{for(let i=0;i<8;i++){c.fillStyle=i%2?'#BF8048':'#D29660';c.fillRect(i*32,0,30,256);c.fillStyle='rgba(80,40,10,.25)';c.fillRect(i*32+30,0,2,256)}c.fillStyle='rgba(80,40,10,.18)';for(let i=0;i<20;i++)c.fillRect((i*53)%256,(i*97)%256,2,30)},true);
  t.repeat.set(1,TL/5);trackMat=new T.MeshStandardMaterial({map:t,roughness:.7});
 }else{
  const t=canvasTex(128,128,(c)=>{c.fillStyle=th.track;c.fillRect(0,0,128,128);c.fillStyle='rgba(150,180,230,.18)';for(let i=0;i<40;i++){c.beginPath();c.arc((i*37)%128,(i*71)%128,2+(i%3),0,TAU);c.fill()}},true);
  t.repeat.set(2,TL/6);trackMat=new T.MeshStandardMaterial({map:t,roughness:.65,emissive:new T.Color(th.track).multiplyScalar(theme===2?.14:.08)});
 }
 const gnd=new T.Mesh(G.plane,std(theme===1?'#5A3420':theme===2?'#DCEBFF':'#ECEFFA',.95,0,theme===2?.1:theme===1?0:.05));gnd.rotation.x=-PI/2;gnd.scale.set(400,TL+400,1);gnd.position.set(0,-.62,zc-150);grp.add(gnd);
 const track=new T.Mesh(new T.BoxGeometry(W,.6,TL),trackMat);track.position.set(0,-.3,zc);track.receiveShadow=true;grp.add(track);
 add(grp,G.box,std(th.edge,.7),0,-.85,zc,W+.3,.5,TL);
 const laneM=basic(theme===1?0x8A5530:0xC8DAFF,.55);
 for(const lx of [-1.3,0,1.3]){const l=new T.Mesh(G.plane,laneM);l.rotation.x=-PI/2;l.scale.set(.05,TL,1);l.position.set(lx,.012,zc);grp.add(l)}
 for(const s of [-1,1]){
  add(grp,G.cyl,theme===1?std('#7A4A26',.5):candyMat(Math.round(TL/2.5)),s*(W/2+.1),.32,zc,.1,TL,.1,PI/2,0,0);
  add(grp,G.cyl,std('#1D5A34',.6),s*(W/2+.1),.48,zc,.025,TL,.025,PI/2,0,0);
 }
 const spacing=1.1,nPer=Math.floor(TL/spacing),N=nPer*2;
 const bulbs=new T.InstancedMesh(G.lball,new T.MeshBasicMaterial({color:0xffffff}),N);
 const dm=new T.Object3D(),col=new T.Color();
 const BC=['#FF3B4E','#FFD23A','#3BE07A','#3BB8FF','#FF7BD5'];
 for(let i=0;i<N;i++){
  const s=i<nPer?-1:1,k=i%nPer;
  dm.position.set(s*(W/2+.1),.5+Math.sin(k*1.3)*.03,zc+TL/2-k*spacing);dm.scale.setScalar(.095);dm.updateMatrix();
  bulbs.setMatrixAt(i,dm.matrix);bulbs.setColorAt(i,col.set(BC[k%5]));
 }
 bulbs.instanceColor.needsUpdate=true;
 grp.add(bulbs);
 grp.userData={bulbs,nPer,BC};
 return grp;
}
function chaseLights(track,beat){
 const u=track.userData;if(!u||!u.bulbs)return;
 const step=Math.floor(beat*2);
 if(u.last===step)return;u.last=step;
 const col=new T.Color(),b=u.bulbs,n=u.nPer;
 for(let i=0;i<n*2;i++){
  const k=i%n,ph=(k+step)%4,on=ph===0||(ph===2&&step%2===0);
  col.set(u.BC[k%5]);if(!on)col.multiplyScalar(.3);
  b.setColorAt(i,col);
 }
 b.instanceColor.needsUpdate=true;
}

/* ---------- 天空 ---------- */
function buildSky(theme){
 const th=THEMES[theme],g=new T.Group();
 const tex=canvasTex(8,256,(c)=>{const gr=c.createLinearGradient(0,0,0,256);gr.addColorStop(0,th.sky[0]);gr.addColorStop(.55,th.sky[1]);gr.addColorStop(1,th.sky[2]);c.fillStyle=gr;c.fillRect(0,0,8,256)});
 const dome=new T.Mesh(new T.SphereGeometry(150,24,16,0,TAU,0,PI/2+.15),new T.MeshBasicMaterial({map:tex,side:T.BackSide,fog:false,depthWrite:false}));
 g.add(dome);
 g.userData.anim=[];
 if(theme===0){
  add(g,G.ball,new T.MeshBasicMaterial({color:0xFFC48A,fog:false}),30,8,-140,9);
  const hm=new T.MeshBasicMaterial({color:0x4A3A6E,fog:false});
  for(let i=0;i<10;i++)add(g,G.cone6,hm,(i-4.5)*30,-2,-125-(i%2)*10,22+(i%3)*6,24+(i%4)*7,10);
  const n=120,pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){const a=-PI/2+(Math.random()-.5)*2.4,e=.5+Math.random()*.9;pos[i*3]=Math.cos(a)*Math.cos(e)*140;pos[i*3+1]=Math.sin(e)*140;pos[i*3+2]=Math.sin(a)*Math.cos(e)*140}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(pos,3));
  g.add(new T.Points(sg,new T.PointsMaterial({color:0xffffff,size:.9,fog:false,transparent:true,opacity:.7})));
 }
 if(theme===2){
  const n=420,pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){const a=Math.random()*TAU,e=Math.random()*1.25+.1;pos[i*3]=Math.cos(a)*Math.cos(e)*140;pos[i*3+1]=Math.sin(e)*140;pos[i*3+2]=Math.sin(a)*Math.cos(e)*140}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(pos,3));
  g.add(new T.Points(sg,new T.PointsMaterial({color:0xffffff,size:1.1,fog:false,transparent:true,opacity:.9})));
  add(g,G.ball,new T.MeshBasicMaterial({color:0xFFF6D8,fog:false}),-34,46,-130,6.5);
  const atex=canvasTex(256,64,(c)=>{const gr=c.createLinearGradient(0,64,0,0);gr.addColorStop(0,'rgba(60,255,170,0)');gr.addColorStop(.25,'rgba(60,255,170,.85)');gr.addColorStop(.7,'rgba(90,140,255,.45)');gr.addColorStop(1,'rgba(200,90,255,0)');c.fillStyle=gr;c.fillRect(0,0,256,64);for(let x=0;x<256;x+=8){c.fillStyle='rgba(255,255,255,'+(.05+.1*Math.random())+')';c.fillRect(x,0,3,64)}},true);
  for(let k=0;k<3;k++){
   const geo=new T.PlaneGeometry(220,34,40,1);
   const m=new T.MeshBasicMaterial({map:atex,transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,fog:false});
   const a=new T.Mesh(geo,m);a.position.set(k*24-24,16+k*7,-100+k*10);a.rotation.x=-.1;g.add(a);
   g.userData.anim.push({m:a,geo,k});
  }
  const sf=new T.MeshBasicMaterial({color:0xDCEBFF,fog:false});
  for(let i=0;i<9;i++)add(g,G.cone6,sf,(i-4)*34,-3,-130-(i%2)*8,26,18+(i%3)*5,12);
 }
 return g;
}
function animSky(sky,t){
 for(const a of sky.userData.anim){
  const p=a.geo.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,Math.sin(x*.03+a.k+t*.35)*18+Math.sin(x*.07+t*.6)*4)}
  p.needsUpdate=true;a.m.material.opacity=.55+.25*Math.sin(t*.7+a.k);
 }
}

/* ---------- 路边装饰（按块懒生成） ---------- */
function rngOf(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function pine(p,x,z,s,snowy=true){
 const t=new T.Group();t.position.set(x,0,z);t.scale.setScalar(s);p.add(t);
 add(t,G.cyl,std('#6B4024',.8),0,.4,0,.18,.8,.18);
 const gm=std('#1E7A4A',.75,0,.05);
 for(let k=0;k<3;k++)add(t,G.cone6,gm,0,1.1+k*.75,0,1.2-k*.3,1.4,1.2-k*.3);
 if(snowy)add(t,G.cone6,white(),0,3.05,0,.4,.6,.4);
 return t;
}
function house(p,x,z,s,rng,side){
 const h=new T.Group();h.position.set(x,0,z);h.scale.setScalar(s);h.rotation.y=side>0?-PI/2:PI/2;p.add(h);
 const ginger=rng()<.45;
 const wallC=ginger?'#B8682E':['#E9D8C0','#C9E0F0','#F0C8C8','#D9C9EE'][Math.floor(rng()*4)];
 add(h,G.box,std(wallC,.8),0,1.1,0,2.6,2.2,2.2);
 if(ginger){add(h,G.box,white(),0,2.2,0,2.7,.12,2.3);for(const s2 of [-1,1])add(h,G.box,white(),s2*1.31,1.1,0,.06,2.2,.1)}
 add(h,G.cone,std(ginger?'#7A3A1A':'#8E3A3A',.7),0,2.95,0,2.25,1.5,2.25,0,PI/4,0);
 add(h,G.cone,white(),0,3.2,0,1.75,1.05,1.75,0,PI/4,0);
 const wm=glow('#FFC85A');
 for(const wx of [-.65,.65])add(h,G.plane,wm,wx,1.25,1.11,.55,.6);
 add(h,G.plane,glow('#7A3A1A'),0,.6,1.111,.6,1.2);
 add(h,G.torus,std('#1D8A4A',.6,0,.1),0,1.45,1.15,.2,.2,.15);
 add(h,G.box,std('#9A3A2A',.8),.8,3.2,-.3,.35,.9,.35);
 // 屋檐小灯串
 for(let i=0;i<7;i++)add(h,G.lball,glow(['#FF3B4E','#FFD23A','#3BE07A','#3BB8FF'][i%4]),(i-3)*.4,2.25,1.15,.06);
 return h;
}
function lampPost(p,x,z){
 const l=new T.Group();l.position.set(x,0,z);p.add(l);
 add(l,G.cyl,std('#2A2A38',.4,.5),0,1.5,0,.07,3,.07);
 add(l,G.box,std('#2A2A38',.4,.5),0,3.05,0,.32,.4,.32);
 add(l,G.box,glow('#FFE2A0'),0,3.05,0,.24,.3,.24);
 add(l,G.torus,std('#1D8A4A',.6,0,.1),0,2.2,.1,.26,.26,.2);
 add(l,G.ball,std('#E8243C',.3,0,.3),0,1.95,.15,.07);
 return l;
}
function elf(p,x,z,side){
 const e=new T.Group();e.position.set(x,0,z);e.rotation.y=side>0?-PI/2.6:PI/2.6;p.add(e);
 add(e,G.cyl,std('#1E9A4E',.6,0,.1),0,.45,0,.22,.6,.2);
 add(e,G.ball,std('#F6D2B0',.6),0,.92,0,.2);
 add(e,G.cone,std('#E8243C',.5,0,.15),0,1.25,0,.2,.45,.2,0,0,-.3);add(e,G.ball,white(),.16,1.42,0,.06);
 for(const s of [-1,1])add(e,G.cone,std('#F6D2B0',.6),s*.22,.95,0,.05,.16,.05,0,0,-s*1.2);
 const arms=[];for(const s of [-1,1]){const a=new T.Group();a.position.set(s*.22,.65,0);e.add(a);add(a,G.cyl,std('#1E9A4E',.6,0,.1),s*.08,.18,0,.05,.38,.05,0,0,-s*.4);arms.push(a)}
 e.userData={arms};
 return e;
}
function reindeerInto(r,coat){
 const bm=std(coat||'#8A5A34',.7);
 add(r,G.ball,bm,0,1.0,0,.55,.38,.32);
 for(const [lx,lz] of [[-.35,-.18],[.35,-.18],[-.35,.18],[.35,.18]])add(r,G.cyl,bm,lx,.45,lz,.06,.9,.06);
 add(r,G.cyl,bm,.5,1.3,0,.12,.5,.12,0,0,-.6);
 const head=new T.Group();head.position.set(.68,1.55,0);r.add(head);
 add(head,G.ball,bm,0,0,0,.2,.18,.18);add(head,G.ball,std('#2A1A10',.5),.21,-.03,0,.05);
 const am=std('#E8D2A8',.6);for(const s of [-1,1]){add(head,G.cyl,am,-.05,.24,s*.1,.025,.32,.025,s*.4,0,.2);add(head,G.cyl,am,.05,.3,s*.16,.02,.16,.02,s*.9,0,-.5)}
 add(r,G.box,std('#C8102E',.5),0,1.15,0,.18,.1,.66);
 add(r,G.ball,gold(),.3,1.12,.33,.06);
 r.userData.head=head;
 return r;
}
function reindeer(p,x,z,side){
 const r=new T.Group();r.position.set(x,0,z);r.rotation.y=side>0?-PI/2.2:PI/2.2;p.add(r);
 reindeerInto(r);return r;
}
function iceSculpture(p,x,z,s,rng){
 const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(s);p.add(g);
 const m=std('#BFEFFF',.06,.25,.35);
 add(g,G.box,m,0,.3,0,1.2,.6,1.2);
 const k=Math.floor(rng()*3);
 if(k===0)add(g,G.oct,m,0,1.4,0,.5,.9,.5);
 else if(k===1){add(g,G.ball,m,0,1.0,0,.45);add(g,G.ball,m,0,1.6,0,.32);add(g,G.cone6,m,0,2.05,0,.2,.4,.2)}
 else for(let i=0;i<4;i++)add(g,G.cone6,m,(i-1.5)*.25,1.0+i%2*.3,0,.16,1.3+i%2*.5,.16);
 return g;
}
function shelf(p,x,z,side){
 const s=new T.Group();s.position.set(x,0,z);s.rotation.y=side>0?-PI/2:PI/2;p.add(s);
 const wm=std('#8A5530',.7);
 add(s,G.box,wm,0,2.4,0,3.6,4.8,.2);
 for(let k=0;k<3;k++){
  add(s,G.box,wm,0,.8+k*1.4,.4,3.6,.12,.8);
  for(let i=0;i<4;i++){
   const c=['#E8243C','#1AA8FF','#FFC21A','#17B85E','#9B46FF'][(i+k*2)%5];
   if((i+k)%3===0)add(s,G.ball,std(c,.4,0,.1),-1.2+i*.8,1.1+k*1.4,.45,.26);
   else add(s,G.box,std(c,.45,0,.1),-1.2+i*.8,1.08+k*1.4,.45,.45,.45,.45);
  }
 }
 return s;
}
function bellMachine(p,x,z,side){
 const g=new T.Group();g.position.set(x,0,z);g.rotation.y=side>0?-PI/2:PI/2;p.add(g);
 add(g,G.box,std('#5A6A7A',.4,.6),0,1,0,1.6,2,1.2);
 const gear=add(g,G.cyl,std('#C9A040',.3,.7),0,2.3,.65,.55,.12,.55,PI/2,0,0);
 for(let i=0;i<8;i++){const a=i*TAU/8;add(gear,G.box,std('#C9A040',.3,.7),Math.cos(a)*1.1,0,Math.sin(a)*1.1,.3,1,.3)}
 const bells=[];for(const s of [-1,0,1]){const b=new T.Group();b.position.set(s*.5,2.1,-.1);g.add(b);add(b,G.cone,gold(),0,-.25,0,.18,.3,.18);add(b,G.ball,gold(),0,-.12,0,.14);bells.push(b)}
 g.userData={gear,bells};
 return g;
}
function caroller(p,x,z,side,rng){
 const c=new T.Group();c.position.set(x,0,z);c.rotation.y=side>0?-PI/2.4:PI/2.4;p.add(c);
 const coat=['#2A5ABF','#1E8A4E','#8E3A9A'][Math.floor(rng()*3)];
 add(c,G.cone,std(coat,.7),0,.55,0,.3,1.1,.3);
 add(c,G.ball,std('#F6D2B0',.6),0,1.25,0,.18);
 add(c,G.cyl,std('#E8243C',.6),0,1.06,0,.16,.07,.16);
 add(c,G.cone,std('#E8243C',.6),0,1.45,0,.17,.3,.17);add(c,G.ball,white(),0,1.62,0,.05);
 add(c,G.box,std('#F5E6C8',.7),0,.95,.25,.3,.22,.03,-.4,0,0);
 c.userData.sing=1;
 return c;
}
function decorChunk(theme,ci,d0,d1){
 const rng=rngOf(ci*977+theme*31+5),grp=new T.Group(),anim=[];
 const len=d1-d0;
 for(const side of [-1,1]){
  if(theme===0){
   if(rng()<.8)house(grp,side*(6.8+rng()*1.4),-(d0+rng()*len*.5),.95+rng()*.3,rng,side);
   pine(grp,side*(4.4+rng()*1.2),-(d0+len*.55+rng()*len*.4),.7+rng()*.4);
   pine(grp,side*(10.5+rng()*5),-(d0+rng()*len),1+rng()*.6);
   if(rng()<.55)lampPost(grp,side*3.5,-(d0+len*.2));
   const r=rng();
   if(r<.3){const s=buildSnowman();s.position.set(side*(4.2+rng()),0,-(d0+len*.75));s.rotation.y=side>0?-.6:.6;grp.add(s);anim.push({t:'wave',o:s,ph:rng()*6})}
   else if(r<.45){for(let k=0;k<3;k++){const c=caroller(grp,side*(4.0+k*.45),-(d0+len*.7+k*.5),side,rng);anim.push({t:'sing',o:c,ph:k})}}
  }else if(theme===1){
   shelf(grp,side*4.9,-(d0+len*.3),side);
   if(rng()<.5)shelf(grp,side*4.9,-(d0+len*.78),side);
   else{const b=bellMachine(grp,side*4.4,-(d0+len*.78),side);anim.push({t:'bells',o:b,ph:rng()*6})}
   if(rng()<.75){const e=elf(grp,side*3.6,-(d0+len*(.4+rng()*.4)),side);anim.push({t:'elf',o:e,ph:rng()*6})}
   if(rng()<.5){const e=elf(grp,side*3.7,-(d0+len*(.1+rng()*.2)),side);anim.push({t:'elf',o:e,ph:rng()*6})}
  }else{
   if(rng()<.6){const r=reindeer(grp,side*(5+rng()*2),-(d0+len*rng()),side);anim.push({t:'deer',o:r,ph:rng()*6})}
   if(rng()<.6)iceSculpture(grp,side*(4.2+rng()*1.2),-(d0+len*rng()),.8+rng()*.5,rng);
   pine(grp,side*(9+rng()*6),-(d0+rng()*len),1+rng()*.7);
   if(rng()<.45)house(grp,side*(8+rng()*2),-(d0+rng()*len),.9,rng,side);
  }
 }
 if(theme===1){
  add(grp,G.box,std('#6A3E1E',.7),0,6.2,-(d0+len*.5),12,.4,.5);
  add(grp,G.cyl,std('#333',.5),0,5.5,-(d0+len*.5),.02,1.2,.02);
  add(grp,G.cone,glow('#FFD890'),0,4.8,-(d0+len*.5),.4,.3,.4);
  // 横梁上的彩旗
  for(let i=0;i<9;i++)add(grp,G.cone,glow(['#E8243C','#FFD23A','#17B85E'][i%3]),(i-4)*1.1,5.85,-(d0+len*.5)+.3,.18,.35,.05,PI,0,0);
  for(const side of [-1,1])add(grp,G.box,std('#5A3420',.85),side*6.3,3,-(d0+len*.5),.3,7,len);
 }else{
  const gm=std(theme===2?'#DCEBFF':'#E8ECFA',.9,0,theme===2?.1:.05);
  for(const side of [-1,1])add(grp,G.box,gm,side*12,-.45,-(d0+len*.5),17,.5,len);
 }
 grp.userData.anim=anim;
 return grp;
}
function animDecor(grp,t){
 for(const a of grp.userData.anim){
  if(a.t==='wave'){a.o.userData.arms[1].rotation.z=Math.sin(t*5+a.ph)*.5-.2}
  else if(a.t==='elf'){const e=a.o;e.position.y=Math.max(0,Math.sin(t*7+a.ph))*.25;e.userData.arms.forEach((m,i)=>m.rotation.z=(i?-1:1)*(1.6+Math.sin(t*9+a.ph)*.5))}
  else if(a.t==='bells'){a.o.userData.gear.rotation.y=t*1.5;a.o.userData.bells.forEach((b,i)=>b.rotation.z=Math.sin(t*6+i)*.35)}
  else if(a.t==='deer'){a.o.userData.head.rotation.z=Math.sin(t*1.5+a.ph)*.15-.1}
  else if(a.t==='sing'){a.o.rotation.z=Math.sin(t*3+a.ph)*.06;a.o.position.y=Math.abs(Math.sin(t*3+a.ph))*.05}
 }
}

/* ---------- 终点：雪橇 + 圣诞老人 + 小村庄 ---------- */
function buildSanta(){
 const s=new T.Group();
 add(s,G.ball,std('#D81F33',.5,0,.15),0,.55,0,.5,.55,.45);
 add(s,G.cyl,white(),0,.25,0,.5,.12,.46);
 add(s,G.box,std('#1C1C24',.4),0,.6,0,1.02,.1,.92);
 add(s,G.box,gold(),0,.6,.46,.16,.14,.04);
 add(s,G.ball,std('#F6D2B0',.6),0,1.2,0,.28);
 add(s,G.ball,white(),0,1.05,.12,.3,.26,.22);
 add(s,G.ball,std('#F29A8A',.5),0,1.2,.27,.06);
 for(const k of [-1,1])add(s,G.ball,basic(0x111111),k*.1,1.28,.24,.03);
 add(s,G.cone,std('#D81F33',.5,0,.15),0,1.6,0,.28,.55,.28,0,0,-.25);add(s,G.cyl,white(),0,1.42,0,.3,.08,.3);add(s,G.ball,white(),.14,1.85,0,.08);
 const arms=[];for(const k of [-1,1]){const a=new T.Group();a.position.set(k*.45,.85,0);s.add(a);add(a,G.cyl,std('#D81F33',.5,0,.15),k*.12,.15,0,.1,.45,.1,0,0,-k*.6);add(a,G.ball,white(),k*.24,.36,0,.1);arms.push(a)}
 s.userData={arms};
 return s;
}
function buildSleigh(){
 const g=new T.Group();
 const sl=new T.Group();g.add(sl);
 const red=std('#C8102E',.35,.1,.18);
 add(sl,G.box,red,0,.9,0,1.9,.8,2.6);
 add(sl,G.box,red,0,1.45,-1.05,1.9,.9,.4);
 add(sl,G.box,std('#2A1A10',.6),0,1.32,.1,1.6,.1,2.0);
 for(const s of [-1,1]){add(sl,G.cyl,gold(),s*.85,.25,0,.07,3.2,.07,PI/2,0,0);add(sl,G.torus,gold(),s*.85,.5,1.6,.35,.35,.35,0,PI/2,0)}
 add(sl,G.box,gold(),0,1.32,1.3,1.95,.12,.12);
 for(let i=0;i<6;i++)add(sl,G.lball,glow(['#FFD23A','#FF3B4E'][i%2]),(i-2.5)*.34,1.42,1.32,.06);
 const santa=buildSanta();santa.position.set(0,1.1,-.25);sl.add(santa);
 const pile=new T.Group();pile.position.set(0,1.35,-1.0);sl.add(pile);
 [['#1AA8FF',-.45,0],['#17B85E',.4,.05],['#FFC21A',0,.45]].forEach(([c,x,y])=>add(pile,G.rbox,std(c,.45,0,.12),x,.3+y,0,.55));
 const deer=[];
 for(let i=0;i<2;i++)for(const s of [-1,1]){
  const r=new T.Group();reindeerInto(r);r.position.set(s*.6,0,3.0+i*2.1);r.rotation.y=-PI/2;g.add(r);deer.push(r);
 }
 add(g,G.cyl,std('#6B3E1E',.7),0,1.0,3.5,.03,4.4,.03,PI/2,0,0);
 g.userData={sl,santa,deer,pile};
 return g;
}
function buildVillage(){
 const g=new T.Group(),houses=[];
 const rng=rngOf(99);
 for(let i=0;i<7;i++){
  const h=new T.Group();h.position.set((i-3)*3.4+(rng()-.5),0,-(i%2)*3.5);g.add(h);
  add(h,G.box,std(['#E9D8C0','#B8682E','#C9E0F0','#F0C8C8'][i%4],.8),0,1,0,2.2,2,2);
  add(h,G.cone,std('#8E3A3A',.7),0,2.7,0,1.9,1.3,1.9,0,PI/4,0);add(h,G.cone,white(),0,2.9,0,1.5,.9,1.5,0,PI/4,0);
  const wm=new T.MeshBasicMaterial({color:0x2A2A44});
  const w1=add(h,G.plane,wm,-.5,1.1,1.01,.5,.55),w2=add(h,G.plane,wm,.5,1.1,1.01,.5,.55);
  houses.push({h,wins:[w1,w2],lit:false});
 }
 for(let i=0;i<8;i++)pine(g,(i-3.5)*3+rng(),-6-rng()*3,.9+rng()*.5);
 add(g,G.box,std('#E8ECFA',.9,0,.05),0,-.3,-2,30,.5,14);
 g.userData={houses};
 return g;
}
function lightHouse(vil,idx){
 const hs=vil.userData.houses;
 const per=[[3,2],[1,5],[0,6,4]][idx]||[];
 for(const i of per){const h=hs[i];if(!h)continue;h.lit=true;h.wins.forEach(w=>w.material=glow('#FFC85A'))}
}

/* ---------- 客厅（日历主界面） ---------- */
function buildHub(){
 const scene=new T.Scene();
 scene.background=new T.Color('#2A1A2E');
 scene.add(new T.HemisphereLight(0xFFE6CC,0x3A2030,.8));
 const key=new T.DirectionalLight(0xFFE8C8,.55);key.position.set(-4,8,6);scene.add(key);
 const fire=new T.PointLight(0xFF8A3A,1.4,14,2);fire.position.set(2.6,1.0,-1.6);scene.add(fire);
 const treeLight=new T.PointLight(0xFFD27A,.6,10,2);treeLight.position.set(-1.4,2.5,.5);scene.add(treeLight);
 const floorT=canvasTex(256,256,(c)=>{for(let i=0;i<8;i++){c.fillStyle=i%2?'#7A4A2A':'#86522E';c.fillRect(0,i*32,256,31);c.fillStyle='rgba(0,0,0,.2)';c.fillRect(0,i*32+31,256,1)}},true);floorT.repeat.set(3,3);
 const floor=new T.Mesh(new T.PlaneGeometry(20,14),new T.MeshStandardMaterial({map:floorT,roughness:.7}));floor.rotation.x=-PI/2;scene.add(floor);
 const wallT=canvasTex(128,128,(c)=>{c.fillStyle='#5A1E2A';c.fillRect(0,0,128,128);c.fillStyle='rgba(255,220,150,.12)';for(let x=0;x<128;x+=32)c.fillRect(x,0,10,128);c.fillStyle='rgba(255,220,150,.18)';for(let y=16;y<128;y+=32)for(let x=16;x<128;x+=32){c.beginPath();c.arc(x,y,3,0,TAU);c.fill()}},true);wallT.repeat.set(5,2);
 const wall=new T.Mesh(new T.PlaneGeometry(20,8),new T.MeshStandardMaterial({map:wallT,roughness:.9}));wall.position.set(0,4,-3.2);scene.add(wall);
 add(scene,G.box,std('#3A1E12',.7),0,.15,-3.15,20,.3,.1);
 const win=new T.Group();win.position.set(-4.4,3.4,-3.1);scene.add(win);
 add(win,G.box,std('#EFE2CC',.6),0,0,0,2.2,2.6,.1);
 add(win,G.plane,new T.MeshBasicMaterial({color:0x1A2A5A}),0,0,.06,1.9,2.3);
 const flakes=[];for(let i=0;i<16;i++)flakes.push(add(win,G.ball,basic(0xffffff),(Math.random()-.5)*1.8,(Math.random()-.5)*2.2,.08,.03));
 add(win,G.box,std('#EFE2CC',.6),0,0,.08,.08,2.3,.04);add(win,G.box,std('#EFE2CC',.6),0,0,.08,1.9,.08,.04);
 const fp=new T.Group();fp.position.set(2.6,0,-2.6);scene.add(fp);
 const brick=M('hubBrick',()=>new T.MeshStandardMaterial({roughness:.85,map:canvasTex(64,64,(c)=>{c.fillStyle='#9A3A2A';c.fillRect(0,0,64,64);c.strokeStyle='#D9B8A0';c.lineWidth=2;for(let y=0;y<64;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(64,y);c.stroke();for(let x=(y/16%2)*16;x<64;x+=32){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+16);c.stroke()}}},true)}));
 add(fp,G.box,brick,0,1.3,0,3.2,2.6,1);
 add(fp,G.box,std('#140A08',.9),0,.8,.42,1.7,1.4,.3);
 add(fp,G.box,std('#EFE2CC',.6),0,2.68,.05,3.6,.18,1.2);
 const flames=[];for(let i=0;i<3;i++)flames.push(add(fp,G.cone,glow(['#FF6A1A','#FFB02A','#FFE27A'][i]),(i-1)*.32,.65,.5,.22-i*.03,.6-i*.1,.22-i*.03));
 add(fp,G.cyl,std('#5A3420',.8),0,.25,.5,.1,1.2,.1,0,0,PI/2);
 for(let i=0;i<9;i++)add(fp,G.ball,std('#1D7A44',.7,0,.05),(i-4)*.38,2.55,.62,.16);
 for(let i=0;i<5;i++)add(fp,G.ball,glow(['#FF3B4E','#FFD23A','#3BB8FF'][i%3]),(i-2)*.7,2.48,.72,.05);
 const sock=new T.Group();sock.position.set(0,2.2,.62);fp.add(sock);
 add(sock,G.box,std('#D81F33',.6,0,.1),0,-.25,0,.36,.6,.16);add(sock,G.box,std('#D81F33',.6,0,.1),.12,-.55,0,.5,.22,.16);
 add(sock,G.box,white(),0,.08,0,.42,.16,.18);
 const sockGems=new T.Group();sock.add(sockGems);
 const tree=new T.Group();tree.position.set(-1.5,0,-.6);scene.add(tree);
 add(tree,G.cyl,std('#6B4024',.8),0,.35,0,.2,.7,.2);
 add(tree,G.cyl,std('#B8202E',.6),0,.25,0,.5,.5,.5);
 const tm=std('#1E7A4A',.75,0,.06);
 for(let k=0;k<4;k++)add(tree,G.cone6,tm,0,1.1+k*.72,0,1.45-k*.3,1.4,1.45-k*.3);
 const baubles=new T.Group(),lights=new T.Group(),star=new T.Group();tree.add(baubles,lights,star);
 const BC=['#E8243C','#FFC21A','#1AA8FF','#FF6FD0','#FFFFFF'];
 for(let i=0;i<16;i++){const y=.9+(i%8)*.4,r=1.3-(y-.9)*.36,a=i*2.4;add(baubles,G.ball,std(BC[i%5],.2,.4,.2),Math.cos(a)*r,y,Math.sin(a)*r,.11)}
 const bulbList=[];for(let i=0;i<40;i++){const y=.8+i*.08,r=1.42-(y-.8)*.4,a=i*.9;bulbList.push(add(lights,G.lball,glow(BC[i%4]),Math.cos(a)*r,y,Math.sin(a)*r,.055))}
 const sh=new T.Shape();for(let i=0;i<10;i++){const a=i*PI/5-PI/2,r=i%2?.16:.38;const x=Math.cos(a)*r,y=-Math.sin(a)*r;if(i===0)sh.moveTo(x,y);else sh.lineTo(x,y)}
 add(star,new T.ExtrudeGeometry(sh,{depth:.08,bevelEnabled:false}),gold(),0,4.15,-.04);
 add(star,G.ball,glow('#FFF2B0'),0,4.15,0,.12);
 const gifts=new T.Group();tree.add(gifts);
 const rug=new T.Mesh(new T.CircleGeometry(2.4,32),std('#B8202E',.9));rug.rotation.x=-PI/2;rug.position.set(.4,.01,1.2);scene.add(rug);
 const cam=new T.PerspectiveCamera(48,1,.1,60);
 function setDecor(n){baubles.visible=n>=1;lights.visible=n>=2;star.visible=n>=3}
 function setGifts(vals){
  while(gifts.children.length)gifts.remove(gifts.children[0]);
  vals.forEach((v,i)=>{
   if(!v)return;
   const ring=i<7?0:1,k=ring?i-7:i,a=k*.9+ring*.45+.2,r=ring?1.2:1.7,s=.42+Math.min(.18,Math.log2(v)*.012);
   const b=buildGift(v,'classic');b.scale.setScalar(s);b.position.set(Math.cos(a)*r+.1,ring*.36,Math.sin(a)*r+.5);b.rotation.y=-a;
   gifts.add(b);
  });
 }
 function setSock(gems){
  while(sockGems.children.length)sockGems.remove(sockGems.children[0]);
  const n=Math.min(7,Math.ceil(gems/40));
  for(let i=0;i<n;i++)add(sockGems,G.oct,std('#3BEBFF',.1,.3,.55),(i%3-1)*.11,.18+Math.floor(i/3)*.1,0,.07,.1,.07);
 }
 function update(t,aspect){
  flames.forEach((f,i)=>{f.scale.y=(.6-i*.1)*(1+.25*Math.sin(t*13+i*2)+.15*Math.sin(t*7.3+i))});
  fire.intensity=1.2+.35*Math.sin(t*11)+.2*Math.sin(t*5.3);
  bulbList.forEach((b,i)=>b.visible=((i+Math.floor(t*3))%3!==0));
  flakes.forEach((f,i)=>{f.position.y-=.004+(i%3)*.002;if(f.position.y<-1.1)f.position.y=1.1});
  star.rotation.y=Math.sin(t*.8)*.4;
  const portrait=aspect<.9;
  // 竖屏：用 viewOffset 把客厅画面推到屏幕上半部（下半部是日历）
  const H=1000,Wd=H*aspect,F=portrait?1.6:1.25;
  cam.aspect=aspect;cam.fov=portrait?76:56;
  cam.setViewOffset(Wd,H*F,0,H*(F-1),Wd,H);
  cam.position.set(Math.sin(t*.15)*.3+(portrait?.3:.6),3.4,portrait?14:9);
  cam.lookAt(portrait?.1:.4,2.45,-.8);
 }
 return {scene,cam,setDecor,setGifts,setSock,update,sock};
}

global.XG_ART={THEMES,SKINS,colOf,tierOf,buildGift,setGift,giftMat,buildGate,buildCane,buildRoll,buildSnowball,buildNut,buildSnowman,buildGem,buildGold,buildChimney,buildWall,buildBelt,buildIcePatch,buildTrack,chaseLights,buildSky,animSky,decorChunk,animDecor,buildSleigh,buildVillage,lightHouse,buildHub,G,std,glow,basic,gold,white,add};
})(window);

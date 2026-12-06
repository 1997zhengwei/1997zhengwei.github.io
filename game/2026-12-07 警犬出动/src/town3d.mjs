import * as T from 'three';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {X0,X1,Z0,Z1,SEA,MID,FENCES,boxes,homes,foods,benches,rounds,pond,balls,pals,stalls,cranes} from './world.mjs';

const C=new T.Color(),O=new T.Object3D(),V=new T.Vector3(),V2=new T.Vector3(),Q=new T.Quaternion(),UP=new T.Vector3(0,1,0);
export function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
export const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.58,metalness:.04,...o});
export function glowTex(col){return tex(64,64,(g)=>{const v=g.createRadialGradient(32,32,1,32,32,31);v.addColorStop(0,'#ffffff');v.addColorStop(.3,col);v.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=v;g.fillRect(0,0,64,64)})}

// ---------- static props, batched: one instanced mesh per shape+material ----------
function batcher(){
 const kinds=new Map();
 function add(key,geo,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,color='#ffffff',cast=true){
  let k=kinds.get(key);if(!k){k={geo,mat,list:[],cast};kinds.set(key,k)}k.list.push([x,y,z,sx,sy,sz,rx,ry,rz,color]);return k.list.length-1;
 }
 function build(scene){
  for(const k of kinds.values()){
   const m=new T.InstancedMesh(k.geo,k.mat,k.list.length);m.castShadow=k.cast;m.receiveShadow=true;
   k.list.forEach((a,i)=>{O.position.set(a[0],a[1],a[2]);O.scale.set(a[3],a[4],a[5]);O.rotation.set(a[6],a[7],a[8],'YXZ');O.updateMatrix();m.setMatrixAt(i,O.matrix);m.setColorAt(i,C.set(a[9]))});
   scene.add(m);k.mesh=m;
  }
 }
 // Squash one instance about its own base (used to tuck tree tops out of the camera's way).
 function squash(key,i,f){const k=kinds.get(key),a=k.list[i];O.position.set(a[0],a[1]*(f<1?.4+.6*f:1),a[2]);O.scale.set(a[3]*f,a[4]*f,a[5]*f);O.rotation.set(a[6],a[7],a[8],'YXZ');O.updateMatrix();k.mesh.setMatrixAt(i,O.matrix);k.mesh.instanceMatrix.needsUpdate=true}
 return {add,build,squash};
}
export const G={box:new T.BoxGeometry(1,1,1),rbox:new RoundedBoxGeometry(1,1,1,2,.1),cyl:new T.CylinderGeometry(.5,.5,1,14),cyl6:new T.CylinderGeometry(.5,.5,1,6),cone:new T.ConeGeometry(.5,1,12),ico:new T.IcosahedronGeometry(.5,0),ico1:new T.IcosahedronGeometry(.5,1),ball:new T.SphereGeometry(.5,16,10)};
G.prism=(()=>{const s=new T.Shape();s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(0,1);s.lineTo(-.5,0);const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);return g})();
const CAN=std('#ffffff',{flatShading:true}),W=std('#ffffff'),WG=std('#ffffff',{roughness:.3,metalness:.15}),EM=new T.MeshStandardMaterial({color:'#ffffff',emissive:'#ffb24a',emissiveIntensity:1.2,roughness:.4});

export function buildTown(scene){
 const B=batcher();
 const bx=(x,y,z,sx,sy,sz,c,ry=0,key='box')=>B.add(key,G[key],key==='glass'?WG:W,x,y,z,sx,sy,sz,0,ry,0,c);
 // Sky, sea, distant hills.
 const dusk=tex(4,512,(g)=>{const v=g.createLinearGradient(0,0,0,512);v.addColorStop(0,'#2b2f6b');v.addColorStop(.45,'#7a5aa6');v.addColorStop(.72,'#f08c7a');v.addColorStop(1,'#ffc98a');g.fillStyle=v;g.fillRect(0,0,4,512)});
 scene.userData.dusk=dusk;
 scene.background=scene.userData.day=tex(4,512,(g)=>{const v=g.createLinearGradient(0,0,0,512);v.addColorStop(0,'#3f8fe6');v.addColorStop(.5,'#7cc0f5');v.addColorStop(.78,'#c4e6fc');v.addColorStop(1,'#e2f3ff');g.fillStyle=v;g.fillRect(0,0,4,512)});
 scene.fog=new T.Fog('#cfe8fb',70,175);
 const sea=new T.Mesh(new T.PlaneGeometry(800,300),std('#35b4d6',{roughness:.18,metalness:.1}));sea.rotation.x=-Math.PI/2;sea.position.set(46,-.25,SEA-150);sea.receiveShadow=true;scene.add(sea);
 for(let i=0;i<16;i++){const a=i/16*Math.PI*2,r=150+(i%3)*20;if(Math.sin(a)<-.35)continue;const h=new T.Mesh(new T.ConeGeometry(28+(i%4)*9,22+(i%5)*8,6),std(['#7fb58a','#6aa680','#8cc29a'][i%3],{flatShading:true}));h.position.set(Math.cos(a)*(r+40)+46,6,Math.sin(a)*r+20);h.rotation.y=i;scene.add(h)}
 // Ground: grass base, sidewalks, park lawn, beach, night-market plaza. Layers lifted ≥0.02 apart.
 const plane=(x,z,w,d,col,y,mat)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),mat||std(col,{roughness:.9}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;scene.add(m);return m};
 plane(-10,8,112,72,'#9fd06e',0);                          // town grass
 plane(-26.5,8,9,64,'#e9dfc9',.02);plane(26.5,8,9,64,'#e9dfc9',.02);plane(0,-20,62,8,'#e9dfc9',.02);plane(0,35,62,10,'#e9dfc9',.02);
 plane(0,7,44,46,'#8fcc62',.03);                               // park lawn
 for(const [x,z,w,d] of [[0,6,44,3.2],[0,6,3.2,46],[-12,6,2.4,46],[12,6,2.4,46]])plane(x,z,w,d,'#f1e2bf',.05);
 plane(-10,-29,112,10,'#a6d67a',0);                        // beach lawn
 plane(-10,-38,112,8,'#c9925a',.02);                        // boardwalk
 for(let x=X0-18;x<MID;x+=1.2)bx(x,.06,-38,.08,.02,8,'#a8743f');
 plane(-10,-48.5,112,13,'#f4dca0',.01);                     // sand
 plane(-10,58,112,38,'#c98f6a',0);                          // night market plaza
 for(const [x,z,w,d] of [[0,58,16,36],[0,57,92,4],[0,44,92,3]])plane(x,z,w,d,'#e0a882',.02);
 // ---- east side ----
 plane(102,8,112,64,'#d9c8ac',0);                              // old town cobbles
 plane(92,7,92,8,'#b9ab95',.02);plane(92,8,8,64,'#b9ab95',.025);   // high street + cross street
 for(let x=50;x<138;x+=6)bx(x,.05,7,2.4,.02,.18,'#f2ead8');
 plane(102,-39.5,112,31,'#b9bec6',0);                          // port concrete
 plane(92,-38,92,8,'#a9aeb6',.02);for(let x=50;x<138;x+=5)bx(x,.05,-38,2.6,.02,.2,'#ffd84a');
 plane(92,-54.9,92,1.2,'#ffcf3f',.03);                         // quay edge
 plane(102,59,112,38,'#efe6da',0);                             // mall plaza tiles
 for(let x=48;x<138;x+=4)plane(x,59,.08,38,'#e2d6c4',.01);
 for(const c of cranes){const y=9.5;bx(c.x,y,c.z,9.2,.7,.9,'#ffb52a');bx(c.x,y+.6,c.z-6,1.2,.6,16,'#ffb52a');bx(c.x,y+.5,c.z+3,2.6,1.6,2.4,'#e8574a');bx(c.x,y-1.5,c.z-12,.12,3,.12,'#3a3a44');bx(c.x,y-3.2,c.z-12,1.6,.5,1,'#3a3a44')}
 // Fences between areas, with a gate.
 const gates=[];
 for(const f of FENCES){
  const P=(t,y=0)=>f.axis==='z'?[t,y,f.at]:[f.at,y,t],L=f.gap[1]-f.gap[0];
  for(let t=f.from;t<=f.to;t+=1.2){if(t>f.gap[0]&&t<f.gap[1])continue;const [x,,z]=P(t);bx(x,.5,z,.12,1,.12,'#ffffff')}
  for(const [a,b] of [[f.from,f.gap[0]],[f.gap[1],f.to]])for(const y of [.35,.8]){const m=(a+b)/2,[x,,z]=P(m);bx(x,y,z,f.axis==='z'?b-a:.06,.1,f.axis==='z'?.06:b-a,'#ffffff')}
  for(const t of f.gap){const [x,,z]=P(t);bx(x,.8,z,.4,1.6,.4,'#e8574a')}
  const [gx,,gz]=P(f.gap[0]);const g=new T.Group();g.position.set(gx,1.1,gz);if(f.axis==='x')g.rotation.y=-Math.PI/2;scene.add(g);
  const bar=new T.Group();g.add(bar);for(let i=0;i<8;i++){const m=new T.Mesh(G.box,std(i%2?'#ffffff':'#e5312b'));m.position.set((i+.5)*L/8,0,0);m.scale.set(L/8,.25,.2);bar.add(m)}
  const sign=new T.Sprite(new T.SpriteMaterial({map:tex(256,128,(c)=>{c.fillStyle='#2b2f45e6';c.beginPath();c.roundRect(8,8,240,112,30);c.fill();c.fillStyle='#fff';c.font='900 56px Arial,"Microsoft YaHei"';c.textAlign='center';c.textBaseline='middle';c.fillText('🔒 Lv'+f.lv,128,66)}),transparent:true}));
  sign.position.set(L/2,1.6,0);sign.scale.set(2.8,1.4,1);g.add(sign);gates.push({f,bar,sign});
 }
 // Houses, huts, stalls, carts, benches, the lifeguard tower.
 for(const b of boxes){
  const ry=0;
  if(b.kind==='house'||b.kind==='hut'||b.kind==='adopt'){
   const h=b.kind==='house'?4.2:b.kind==='adopt'?3.4:3;
   bx(b.x,h/2,b.z,b.w,h,b.d,b.color,0,'rbox');
   bx(b.x,.25,b.z,b.w+.12,.5,b.d+.12,'#b8a088');
   const along=b.w>=b.d; // roof ridge along the longer side
   B.add('prism',G.prism,W,b.x,h,b.z,(along?b.d:b.w)+.9,b.kind==='house'?2.4:1.8,(along?b.w:b.d)+.9,0,along?Math.PI/2:0,0,b.roof);
   if(b.kind==='house')bx(b.x+(b.x>0?-2:2),h+1.6,b.z+2,.8,1.6,.8,'#9a6a52');
  }else if(b.kind==='oldhouse'){
   const h=5.4;bx(b.x,h/2,b.z,b.w,h,b.d,b.color,0,'rbox');bx(b.x,.3,b.z,b.w+.1,.6,b.d+.1,'#9a8a78');bx(b.x,2.75,b.z,b.w+.12,.16,b.d+.12,'#f6efe2');
   B.add('prism',G.prism,W,b.x,h,b.z,b.d+.7,1.9,b.w+.7,0,Math.PI/2,0,b.roof);
   for(const sz of [-1,1])for(let i=0;i<Math.floor(b.w/2.6);i++){const x=b.x-b.w/2+1.5+i*2.6;for(const y of [1.5,4.1]){bx(x,y,b.z+sz*(b.d/2+.03),1,1.1,.06,'#8fc8e8');bx(x,y-.62,b.z+sz*(b.d/2+.12),1.2,.08,.22,'#ffffff')}}
   bx(b.x,1.1,b.z+b.face*(b.d/2+.04),1.2,2.2,.08,['#7a4a32','#3f6f9a','#c0584a','#4f8c5a'][Math.round(b.x)%4]);
   bx(b.x+2,3.2,b.z+b.face*(b.d/2+.4),2.4,.12,.8,'#8a7a6a');for(let i=0;i<5;i++)bx(b.x+1+i*.5,3.6,b.z+b.face*(b.d/2+.78),.06,.7,.06,'#6a5a4a');
   bx(b.x-b.w/2+1,3.9,b.z-b.face*(b.d/2+.25),.8,.55,.45,'#e8e8e2');
  }else if(b.kind==='containers'){
   const nx=Math.max(1,Math.round(b.w/6.1)),uw=b.w/nx,cols=['#e8574a','#3f8fd1','#3fa86a','#f0b53c','#9a6fd0','#e88a3a','#2a8ab8'];let k=b.seed|0;
   for(let i=0;i<nx;i++)for(const sz of [-1,1]){const n=1+((k*7+i*3+(sz>0?5:0))%2);for(let j=0;j<n;j++){const c=cols[(k+i*2+j+(sz>0?3:0))%cols.length],x=b.x-b.w/2+uw*(i+.5),z=b.z+sz*b.d/4,y=1.3+j*2.6;
     bx(x,y,z,uw-.25,2.5,b.d/2-.15,c);for(let r=-2;r<=2;r++)bx(x+r*uw/5.5,y,z+sz*(b.d/4-.05),.12,2.3,.06,c);}}
  }else if(b.kind==='mall'){
   const h=9;bx(b.x,h/2,b.z,b.w,h,b.d,'#f4f0ea',0,'rbox');bx(b.x,3,b.z-b.d/2-.02,b.w-2,3.4,.1,'#8fd0ee');bx(b.x,7,b.z-b.d/2-.02,b.w-2,1.6,.1,'#8fd0ee');
   bx(b.x,h+.3,b.z,b.w+.6,.6,b.d+.6,'#ff7a5a');bx(b.x,.9,b.z-b.d/2-1.2,8,.2,2.4,'#d9d0c4');
   for(const s2 of [-1,1])bx(b.x+s2*2,1.6,b.z-b.d/2-.1,1.8,3.2,.12,'#5a6a7a');
  }else if(b.kind==='planter'){
   bx(b.x,.4,b.z,b.w,.8,b.d,'#c9b8a2','rbox');bx(b.x,.82,b.z,b.w-.3,.06,b.d-.3,'#6a4a32');
   for(let i=0;i<5;i++)B.add('ico',G.ico,std('#ffffff',{flatShading:true}),b.x+Math.cos(i*1.3)*1.1,1.3+(i%2)*.3,b.z+Math.sin(i*1.3)*1.1,1.2,1,1.2,0,i,0,['#5daa56','#6fbd5f','#4f9a62'][i%3]);
   for(let i=0;i<8;i++)B.add('ico1',G.ico1,W,b.x+Math.cos(i)*1.6,.95,b.z+Math.sin(i)*1.6,.26,.26,.26,0,0,0,['#ff7ab0','#ffd84a','#ffffff','#b48cff'][i%4],false);
  }else if(b.kind==='kiosk'){
   bx(b.x,1.1,b.z,b.w,2.2,b.d,'#fffaf0','rbox');bx(b.x,1.2,b.z-b.d/2-.02,b.w-.6,.9,.06,'#2a2a33');
   for(let i=0;i<6;i++)bx(b.x-b.w/2+(i+.5)*b.w/6,2.5,b.z,b.w/6,.16,b.d+.5,i%2?'#ffffff':b.color);
  }else if(b.kind==='stall'){
   bx(b.x,.55,b.z,b.w,1.1,b.d,'#8a5a3a','box');bx(b.x,1.12,b.z,b.w+.2,.08,b.d+.2,'#f3e3c4');
   for(const sx of [-1,1])for(const sz of [-1,1])bx(b.x+sx*(b.w/2-.15),1.7,b.z+sz*(b.d/2-.15),.12,2.4,.12,'#5a3a2a');
   for(let i=0;i<8;i++)bx(b.x-b.w/2+(i+.5)*b.w/8,2.95,b.z,b.w/8,.16,b.d+.6,i%2?'#ffffff':b.color);
  }else if(b.kind==='bench'){
   const along=b.w>b.d,L=Math.max(b.w,b.d);
   for(let i=0;i<3;i++){const o=(i-1)*.2;bx(b.x+(along?0:o),.48,b.z+(along?o:0),along?L:.16,.07,along?.16:L,'#c77a3e')}
   const bk=benches.find(q=>q.box===b),fx=bk?-bk.fx:0,fz=bk?-bk.fz:0;
   bx(b.x+fx*.32,.85,b.z+fz*.32,along?L:.08,.4,along?.08:L,'#c77a3e');
   for(const s of [-1,1])bx(b.x+(along?s*L*.42:0),.24,b.z+(along?0:s*L*.42),along?.1:.6,.48,along?.6:.1,'#4a4f5a');
  }else if(b.kind==='tower'){
   for(const sx of [-1,1])for(const sz of [-1,1])bx(b.x+sx*1.1,1.4,b.z+sz*1.1,.18,2.8,.18,'#ffffff');
   bx(b.x,2.9,b.z,2.6,.2,2.6,'#e8574a');bx(b.x,3.5,b.z,2.4,1,2.4,'#ffffff');B.add('prism',G.prism,W,b.x,4,b.z,3,1,3,0,0,0,'#e8574a');
  }else if(b.kind==='sausage'||b.kind==='icecream'){
   bx(b.x,.75,b.z,b.w,.9,b.d,b.kind==='sausage'?'#e8574a':'#7fd0e8','rbox');for(const s of [-1,1])B.add('cyl',G.cyl,W,b.x+s*b.w*.35,.28,b.z+b.d/2,.5,.12,.5,Math.PI/2,0,0,'#2a2a33');
   bx(b.x,1.25,b.z,b.w*.9,.1,b.d*.9,'#f6efe0');B.add('cyl6',G.cyl6,W,b.x,2.1,b.z,.06,1.8,.06,0,0,0,'#6a6a72');
   B.add('cone',G.cone,W,b.x,3.05,b.z,3,.7,3,0,0,0,b.kind==='sausage'?'#ffcf3f':'#ff9ac2');
  }
 }
 // Doors, windows, mailboxes, hedges, signs on every home.
 const sign=(text,x,y,z,ry,w=2.6,bg='#7a2a22',fg='#ffe7a8')=>{const t=tex(256,80,(g)=>{g.fillStyle=bg;g.beginPath();g.roundRect(2,2,252,76,16);g.fill();g.fillStyle=fg;g.font='900 42px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,128,42,236)});
  const m=new T.Mesh(new T.PlaneGeometry(w,w*.31),new T.MeshBasicMaterial({map:t,transparent:true}));m.position.set(x,y,z);m.rotation.y=ry;scene.add(m)};
 for(const h of homes){
  const b=h.box,fx=h.fx,fz=h.fz,ry=Math.atan2(fx,fz),fxO=b.x+fx*(b.w/2+.03),fzO=b.z+fz*(b.d/2+.03);
  if(b.kind==='stall'){sign(['烤肠','鱼丸','糖葫芦','奶茶','煎饼','炸串','冰粉','烧烤'][h.id%8],b.x,2.2,b.z+fz*(b.d/2+.32),ry,2.4,b.color,'#ffffff');continue}
  const doorH=b.kind==='house'?2.2:1.9;
  bx(fxO,doorH/2,fzO,fx?.08:1.2,doorH,fz?.08:1.2,['#7a4a32','#3f6f9a','#c0584a','#4f8c5a'][h.id%4]);
  bx(fxO+fx*.03+(fz?.35:0),doorH*.5,fzO+fz*.03+(fx?.35:0),.08,.08,.08,'#ffcf3f');
  if(b.kind!=='hut')for(const s of [-1,1]){const ox=fz?s*2.6:0,oz=fx?s*2.6:0;bx(fxO+ox,2.4,fzO+oz,fx?.1:1.3,1.1,fz?.1:1.3,'#bfe4f5');bx(fxO+ox+fx*.04,2.4,fzO+oz+fz*.04,fx?.06:.08,1.1,fz?.06:.08,'#ffffff')}
  // mailbox + hedge
  const mx=h.door.x+(fz?2:0)*1+(fx?0:0),mz=h.door.z+(fx?2.3:0);
  if(b.kind==='house'){B.add('cyl6',G.cyl6,W,mx+fx*.6,.55,mz,.08,1.1,.08,0,0,0,'#6a6a72');bx(mx+fx*.6,1.2,mz,.35,.3,.5,'#3f8fd1','rbox');
   for(const s of [-1,1])bx(b.x+fx*(b.w/2+.6),.45,b.z+s*(b.d/2-1),.7,.9,2,'#5fa65a','rbox')}
  if(b.kind==='adopt')sign('领养站',b.x,3.3,fzO+fz*.02,ry,3,'#e86a4a','#ffffff');
 }
 for(const b of boxes)if(b.kind==='mall'){sign('欢乐购物中心',b.x,8.2,b.z-b.d/2-.08,Math.PI,9,'#ff5a7a','#ffffff')}
 for(const [x,z,t,ry] of [[48.4,3.4,'老城小巷',-Math.PI/2],[92,-22.4,'港口码头',0],[92,41.6,'商场广场',Math.PI]])sign(t,x,2.6,z,ry,3,'#2b2f45','#ffd84a');
 // Trees, lamps, hydrants, palms, umbrellas, lanterns, the fountain.
 const glows=[];
 for(const o of rounds){
  const {x,z}=o;
  if(o.kind==='tree'){B.add('cyl6',G.cyl6,W,x,1,z,.36,2,.36,0,0,0,'#8a5a3a');o.tops=[];for(const [dy,s,c] of [[2.5,2.2,'#5daa56'],[3.5,1.7,'#6fbd5f'],[4.3,1.1,'#82cc6a']])o.tops.push(['canopy',B.add('canopy',G.ico,CAN,x,dy,z,s,s*.85,s,0,x,0,c)])}
  else if(o.kind==='bigtree'){B.add('cyl6',G.cyl6,W,x,1.6,z,.7,3.2,.7,0,0,0,'#8a5a3a');o.tops=[];for(const [dy,s,c] of [[3.4,3.4,'#4f9a62'],[4.8,2.6,'#5fae6c']])o.tops.push(['canopy',B.add('canopy',G.ico,CAN,x,dy,z,s,s*.8,s,0,1,0,c)]);
   for(let i=0;i<10;i++){const a=i/10*6.28;B.add('ball',G.ball,EM,x+Math.cos(a)*1.6,3+Math.sin(i*2)*.4,z+Math.sin(a)*1.6,.32,.38,.32,0,0,0,['#ff4a3a','#ffcf3f','#ff7ac8'][i%3],false)}}
  else if(o.kind==='lamp'){B.add('cyl6',G.cyl6,W,x,1.8,z,.14,3.6,.14,0,0,0,'#3b4252');B.add('cyl',G.cyl,W,x,.1,z,.34,.2,.34,0,0,0,'#3b4252');B.add('ball',G.ball,EM,x,3.75,z,.42,.42,.42,0,0,0,'#fff2c4',false)}
  else if(o.kind==='hydrant'){B.add('cyl',G.cyl,W,x,.36,z,.42,.72,.42,0,0,0,'#e8303f');B.add('ball',G.ball,W,x,.74,z,.46,.3,.46,0,0,0,'#e8303f');B.add('cyl',G.cyl,W,x,.5,z,.18,.18,.62,Math.PI/2,0,0,'#ffcf3f');B.add('cyl',G.cyl,W,x,.06,z,.56,.12,.56,0,0,0,'#c42030')}
  else if(o.kind==='palm'){for(let i=0;i<5;i++)B.add('cyl6',G.cyl6,W,x+i*i*.03,.5+i*.95,z,.32-i*.02,1,.32-i*.02,0,0,-.06*i,'#b0835a');
   o.tops=[];for(let i=0;i<6;i++){const a=i/6*6.28;o.tops.push(['frond',B.add('frond',G.box,W,x+.48+Math.cos(a)*1.1,4.9,z+Math.sin(a)*1.1,2.4,.08,.55,0,-a,-.35,'#4fae5a')])}}
  else if(o.kind==='umbrella'){B.add('cyl6',G.cyl6,W,x,1.2,z,.07,2.4,.07,0,0,0,'#ffffff');B.add('cone',G.cone,W,x,2.55,z,3.2,.7,3.2,0,0,0,['#ff5a6e','#3fa9f5','#ffc93c','#5fd08e','#ff8a3c'][Math.abs(Math.round(x))%5])}
  else if(o.kind==='lantern'){B.add('cyl6',G.cyl6,W,x,1.5,z,.12,3,.12,0,0,0,'#5a3a2a');B.add('box',G.box,W,x+.4,3,z,.9,.08,.08,0,0,0,'#5a3a2a');B.add('ball',G.ball,EM,x+.75,2.55,z,.5,.62,.5,0,0,0,['#ff4a3a','#ffb03a'][Math.abs(Math.round(z))%2],false);glows.push([x+.75,2.55,z])}
  else if(o.kind==='pole'){B.add('cyl6',G.cyl6,W,x,1.6,z,.12,3.2,.12,0,0,0,'#6a6a72');B.add('box',G.box,W,x,3.1,z,2.6,.06,.06,0,(x+z)%2,0,'#6a6a72');
   for(let i=0;i<3;i++){const a=(x+z)%2,dx=Math.cos(a)*(i-1)*.8,dz=-Math.sin(a)*(i-1)*.8;B.add('box',G.box,W,x+dx,2.7,z+dz,.55,.7,.05,0,a,0,['#ff7ab0','#3fa9f5','#ffd84a','#ffffff'][(i+Math.round(x))%4])}}
  else if(o.kind==='bollard'){B.add('cyl',G.cyl,W,x,.35,z,.5,.7,.5,0,0,0,'#2a2a33');B.add('cyl',G.cyl,W,x,.72,z,.6,.1,.6,0,0,0,'#ffcf3f')}
  else if(o.kind==='craneleg'){B.add('box',G.box,W,x,4.6,z,.9,9.2,.9,0,0,0,'#ffb52a');for(let y=1;y<9;y+=1.6)B.add('box',G.box,W,x,y,z,.95,.08,.95,0,0,0,'#e09a20')}
  else if(o.kind==='flag'){B.add('cyl6',G.cyl6,W,x,3,z,.12,6,.12,0,0,0,'#d9d9e0');B.add('box',G.box,W,x+.7,5.4,z,1.4,.9,.04,0,0,0,['#e8574a','#3fa9f5','#ffcf3f','#5fd08e','#b07cf0'][Math.round(x/8)%5])}
  else if(o.kind==='fountain'){B.add('cyl',G.cyl,W,x,.4,z,o.r*2,.8,o.r*2,0,0,0,'#d9d2c4');B.add('cyl',G.cyl,W,x,1.4,z,.5,1.6,.5,0,0,0,'#d9d2c4');B.add('cyl',G.cyl,W,x,2.1,z,1.6,.25,1.6,0,0,0,'#d9d2c4');
   const w=new T.Mesh(new T.CylinderGeometry(o.r*.92,o.r*.92,.1,28),std('#5ac8e8',{roughness:.15,metalness:.1}));w.position.set(x,.78,z);scene.add(w)}
 }
 // String lights across the market lane.
 for(let z=44;z<=76;z+=8)for(let i=0;i<9;i++){const x=-7.2+i*1.8;B.add('ball',G.ball,EM,x,4.2-Math.sin(i/8*Math.PI)*.7,z,.22,.22,.22,0,0,0,['#ffcf4a','#4ad8ff','#ff6ad5'][i%3],false)}
 // Pond with stones; flowers in the park.
 const pw=new T.Mesh(new T.CircleGeometry(1,36),std('#4ec0e0',{roughness:.12,metalness:.1}));pw.rotation.x=-Math.PI/2;pw.scale.set(pond.rx,pond.rz,1);pw.position.set(pond.x,.08,pond.z);scene.add(pw);
 for(let i=0;i<14;i++){const a=i/14*6.28;B.add('ico',G.ico,std('#ffffff',{flatShading:true}),pond.x+Math.cos(a)*(pond.rx+.3),.15,pond.z+Math.sin(a)*(pond.rz+.3),.8,.4,.7,0,i,0,'#b9b3a8')}
 for(let i=0;i<40;i++){const x=-20+((i*37)%40),z=-14+((i*53)%42);if(Math.abs(x)<2.5||Math.abs(z-6)<2.5||Math.abs(Math.abs(x)-12)<2||(Math.hypot((x-12)/6,(z-20)/4.2)<1)||Math.hypot(x,z-6)<3.5)continue;
  for(let k=0;k<3;k++)B.add('ico1',G.ico1,W,x+k*.35,.25,z+(k%2)*.3,.28,.28,.28,0,0,0,['#ff7ab0','#ffd84a','#ffffff','#b48cff'][(i+k)%4],false)}
 // Beach bits: shells, a sandcastle; market bits: crates.
 for(const [x,z] of [[-36,-52],[8,-53],[38,-50]]){B.add('cone',G.cone,W,x,.6,z,1.4,1.2,1.4,0,0,0,'#e8c27a');B.add('box',G.box,W,x,.2,z,2,.4,2,0,0,0,'#e8c27a')}
 for(const s of stalls)for(let i=0;i<2;i++)B.add('box',G.box,W,s.x-s.w/2-.6,.35+i*.65,s.z+(i?.1:0),.7,.6,.7,0,i*.4,0,'#b8864f');
 B.build(scene);
 for(const o of rounds)o.fade=1;
 // Warm glow sprites on lanterns.
 const gt=glowTex('#ffb24a');for(const [x,y,z] of glows){const s=new T.Sprite(new T.SpriteMaterial({map:gt,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.position.set(x,y,z);s.scale.setScalar(2.2);scene.add(s)}
 return {gates,squash:B.squash};
}

// ---------- effects ----------
export function makeFx(scene){
 const N=320,inst=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshBasicMaterial(),N);inst.frustumCulled=false;scene.add(inst);
 const parts=[];for(let i=0;i<N;i++){parts.push({t:9,x:0,y:-9,z:0,vx:0,vy:0,vz:0,s:1,g:9,life:1.2});inst.setColorAt(i,C.set('#fff'))}
 let ptr=0;
 function burst(x,y,z,n,{spread=2.5,up=4,colors=['#ffffff'],size=.12,grav=9,life=1.2}={}){
  for(let i=0;i<n;i++){const p=parts[ptr];inst.setColorAt(ptr,C.set(colors[i%colors.length]));ptr=(ptr+1)%N;p.t=0;p.x=x;p.y=y;p.z=z;const a=Math.random()*6.28,r=Math.random()*spread;p.vx=Math.cos(a)*r;p.vz=Math.sin(a)*r;p.vy=up*(.5+Math.random()*.7);p.s=size*(.6+Math.random()*.8);p.g=grav;p.life=life}
  inst.instanceColor.needsUpdate=true;
 }
 const sprites=[],texs={heart:tex(64,64,(g)=>{g.fillStyle='#ff5a7a';g.beginPath();g.moveTo(32,56);g.bezierCurveTo(-4,30,10,2,32,18);g.bezierCurveTo(54,2,68,30,32,56);g.fill();g.fillStyle='#ffffff99';g.beginPath();g.ellipse(20,20,6,4,-.6,0,7);g.fill()}),
  star:tex(64,64,(g)=>{g.fillStyle='#ffe04a';g.beginPath();for(let i=0;i<10;i++){const r=i%2?12:30,a=i/10*6.28-Math.PI/2;g.lineTo(32+Math.cos(a)*r,32+Math.sin(a)*r)}g.fill()}),
  z:tex(64,64,(g)=>{g.fillStyle='#ffffff';g.font='900 48px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('z',32,34)}),
  glow:glowTex('#fff3b0')};
 for(let i=0;i<48;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:texs.heart,transparent:true,depthWrite:false}));sp.visible=false;scene.add(sp);sprites.push({sp,t:9,life:1,x:0,y:0,z:0,s:1,vy:1,spin:0})}
 let sptr=0;
 function icon(kind,x,y,z,{s=.7,life=1,vy=1.2,spread=0,add=false}={}){const f=sprites[sptr];sptr=(sptr+1)%sprites.length;f.t=0;f.life=life;f.x=x+(Math.random()-.5)*spread;f.y=y;f.z=z+(Math.random()-.5)*spread;f.s=s;f.vy=vy;f.sp.material.map=texs[kind];f.sp.material.blending=add?T.AdditiveBlending:T.NormalBlending;f.sp.material.needsUpdate=true}
 const rings=[];for(let i=0;i<8;i++){const r=new T.Mesh(new T.RingGeometry(.9,1,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));r.rotation.x=-Math.PI/2;scene.add(r);rings.push({r,t:9,life:.5,max:5})}
 let rptr=0;
 function ring(x,z,max,col='#ffffff',life=.5){const r=rings[rptr];rptr=(rptr+1)%rings.length;r.t=0;r.life=life;r.max=max;r.r.position.set(x,.12,z);r.r.material.color.set(col)}
 // Paw prints and puddles on the ground.
 const pawT=tex(64,64,(g)=>{g.fillStyle='#ffffff';g.beginPath();g.ellipse(32,40,13,11,0,0,7);g.fill();for(const [x,y] of [[16,22],[27,14],[38,14],[49,22]]){g.beginPath();g.ellipse(x,y,6,7,0,0,7);g.fill()}});
 const prints=[];for(let i=0;i<90;i++){const m=new T.Mesh(new T.PlaneGeometry(.32,.32),new T.MeshBasicMaterial({map:pawT,color:'#6a4a32',transparent:true,opacity:0,depthWrite:false}));m.rotation.x=-Math.PI/2;m.rotation.order='YXZ';scene.add(m);prints.push({m,t:9})}
 let pptr=0;
 function paw(x,z,yaw,s=1,col='#6a4a32'){const p=prints[pptr];pptr=(pptr+1)%prints.length;p.t=0;p.m.position.set(x,.075,z);p.m.rotation.set(-Math.PI/2,yaw,0,'YXZ');p.m.scale.setScalar(s);p.m.material.color.set(col)}
 const pud=[];for(let i=0;i<8;i++){const m=new T.Mesh(new T.CircleGeometry(.36,20),new T.MeshBasicMaterial({color:'#f2d24a',transparent:true,opacity:0,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);pud.push({m,t:9})}
 let qptr=0;
 function puddle(x,z){const p=pud[qptr];qptr=(qptr+1)%pud.length;p.t=0;p.m.position.set(x,.077,z);p.m.scale.set(1,.75,1)}
 function step(dt){
  for(let i=0;i<N;i++){const p=parts[i];if(p.t>p.life){O.position.set(0,-50,0);O.scale.setScalar(0);O.updateMatrix();inst.setMatrixAt(i,O.matrix);continue}
   p.t+=dt;p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.06){p.y=.06;p.vx*=.6;p.vz*=.6;p.vy=0}
   O.position.set(p.x,p.y,p.z);O.rotation.set(p.t*5,p.t*3,0);O.scale.setScalar(p.s*Math.min(1,(p.life-p.t)/.3));O.updateMatrix();inst.setMatrixAt(i,O.matrix)}
  inst.instanceMatrix.needsUpdate=true;
  for(const f of sprites){f.t+=dt;f.sp.visible=f.t<f.life;if(!f.sp.visible)continue;const k=f.t/f.life;f.sp.position.set(f.x,f.y+k*f.vy,f.z);f.sp.scale.setScalar(f.s*(k<.15?k/.15:1));f.sp.material.opacity=k>.7?(1-k)/.3:1}
  for(const r of rings){r.t+=dt;const k=r.t/r.life;r.r.visible=k<1;if(k<1){r.r.scale.setScalar(.2+k*r.max);r.r.material.opacity=(1-k)*.85}}
  for(const p of prints){p.t+=dt;p.m.visible=p.t<3;if(p.m.visible)p.m.material.opacity=Math.min(1,3-p.t)*.45}
  for(const p of pud){p.t+=dt;p.m.visible=p.t<5;if(p.m.visible){p.m.material.opacity=Math.min(.7,(5-p.t)*.5);p.m.scale.set(Math.min(1,.3+p.t*1.5),Math.min(.75,.2+p.t),1)}}
 }
 return {burst,icon,ring,paw,puddle,step};
}

// ---------- bubbles: what a dog wants, and how happy it is ----------
export const ICONS=['pee','food','chase','greet','ball','home','!','give'];
export function drawIcon(g,kind,cx,cy,r){
 g.save();g.translate(cx,cy);
 if(kind==='pee'){g.fillStyle='#e8303f';g.beginPath();g.roundRect(-r*.32,-r*.25,r*.64,r*.85,6);g.fill();g.beginPath();g.arc(0,-r*.25,r*.36,Math.PI,0);g.fill();g.fillRect(-r*.55,-r*.05,r*1.1,r*.22);g.fillStyle='#ffcf3f';g.beginPath();g.arc(0,-r*.6,r*.1,0,7);g.fill()}
 else if(kind==='food'){g.rotate(-.5);g.fillStyle='#c0603a';g.beginPath();g.roundRect(-r*.7,-r*.22,r*1.4,r*.44,r*.22);g.fill();g.strokeStyle='#ffcf3f';g.lineWidth=r*.09;g.beginPath();for(let i=-2;i<=2;i++){g.moveTo(i*r*.2-r*.08,-r*.12);g.lineTo(i*r*.2+r*.08,r*.12)}g.stroke();g.fillStyle='#e8d2a8';g.fillRect(r*.6,-r*.05,r*.4,r*.1)}
 else if(kind==='chase'){g.fillStyle='#6a6e7a';g.beginPath();g.moveTo(-r*.62,-r*.15);g.lineTo(-r*.5,-r*.78);g.lineTo(-r*.1,-r*.4);g.lineTo(r*.1,-r*.4);g.lineTo(r*.5,-r*.78);g.lineTo(r*.62,-r*.15);g.arc(0,0,r*.62,0,Math.PI);g.closePath();g.fill();g.fillStyle='#bfff6a';for(const s of [-1,1]){g.beginPath();g.ellipse(s*r*.25,-r*.05,r*.12,r*.16,0,0,7);g.fill()}g.fillStyle='#222';for(const s of [-1,1])g.fillRect(s*r*.25-r*.025,-r*.17,r*.05,r*.24);g.fillStyle='#ff8a9a';g.beginPath();g.moveTo(-r*.08,r*.18);g.lineTo(r*.08,r*.18);g.lineTo(0,r*.28);g.fill()}
 else if(kind==='greet'||kind==='give'){g.fillStyle='#e8a050';g.beginPath();g.ellipse(0,r*.05,r*.55,r*.5,0,0,7);g.fill();g.fillStyle='#a8662e';for(const s of [-1,1]){g.beginPath();g.ellipse(s*r*.55,-r*.05,r*.2,r*.38,s*.3,0,7);g.fill()}g.fillStyle='#fff3e0';g.beginPath();g.ellipse(0,r*.25,r*.28,r*.2,0,0,7);g.fill();g.fillStyle='#222';g.beginPath();g.arc(-r*.2,-r*.05,r*.07,0,7);g.arc(r*.2,-r*.05,r*.07,0,7);g.fill();g.beginPath();g.ellipse(0,r*.15,r*.1,r*.07,0,0,7);g.fill();
  if(kind==='greet'){g.fillStyle='#ff5a7a';g.beginPath();const hx=r*.5,hy=-r*.6,k=r*.22;g.moveTo(hx,hy+k);g.bezierCurveTo(hx-k*1.4,hy,hx-k*.6,hy-k*1.1,hx,hy-k*.4);g.bezierCurveTo(hx+k*.6,hy-k*1.1,hx+k*1.4,hy,hx,hy+k);g.fill()}
  else{g.fillStyle='#3fbf6a';g.beginPath();g.arc(r*.52,-r*.55,r*.26,0,7);g.fill();g.fillStyle='#fff';g.fillRect(r*.52-r*.15,-r*.58,r*.3,r*.07);g.fillRect(r*.52-r*.035,-r*.7,r*.07,r*.3)}}
 else if(kind==='ball'){g.fillStyle='#d8f04a';g.beginPath();g.arc(0,0,r*.55,0,7);g.fill();g.strokeStyle='#ffffff';g.lineWidth=r*.09;g.beginPath();g.arc(-r*.7,0,r*.55,-.9,.9);g.stroke();g.beginPath();g.arc(r*.7,0,r*.55,Math.PI-.9,Math.PI+.9);g.stroke()}
 else if(kind==='home'){g.fillStyle='#ffb02a';g.beginPath();g.moveTo(-r*.65,-r*.02);g.lineTo(0,-r*.62);g.lineTo(r*.65,-r*.02);g.closePath();g.fill();g.fillRect(-r*.45,-r*.05,r*.9,r*.6);g.fillStyle='#ff5a7a';g.beginPath();const k=r*.2;g.moveTo(0,r*.45);g.bezierCurveTo(-k*1.6,r*.2,-k,-k*.5,0,r*.1);g.bezierCurveTo(k,-k*.5,k*1.6,r*.2,0,r*.45);g.fill()}
 else if(kind==='!'){g.fillStyle='#ff4a3a';g.beginPath();g.roundRect(-r*.14,-r*.62,r*.28,r*.8,r*.1);g.fill();g.beginPath();g.arc(0,r*.42,r*.16,0,7);g.fill()}
 g.restore();
}
export function bubbleTex(kind,fill,gold){
 return tex(128,140,(g)=>{
  g.fillStyle=gold?'#fff3c4':'#ffffff';g.strokeStyle='#2a2340';g.lineWidth=6;
  g.beginPath();g.arc(64,62,52,0,7);g.fill();g.beginPath();g.moveTo(52,108);g.lineTo(64,134);g.lineTo(76,108);g.fill();
  if(fill>=0){g.lineWidth=10;g.strokeStyle='#00000018';g.beginPath();g.arc(64,62,52,0,7);g.stroke();g.strokeStyle=gold?'#ffb02a':'#ff5a7a';g.lineCap='round';g.beginPath();g.arc(64,62,52,-Math.PI/2,-Math.PI/2+fill*Math.PI*2);g.stroke()}
  drawIcon(g,kind,64,64,40);
 });
}
export const iconSVG=(kind,size=28)=>{const c=document.createElement('canvas');c.width=c.height=96;drawIcon(c.getContext('2d'),kind,48,52,40);return '<img src="'+c.toDataURL()+'" width="'+size+'" height="'+size+'" alt="">'};


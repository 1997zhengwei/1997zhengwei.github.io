// 一刷到底 — the 3D town. Grey until you paint it: every street segment owns its buildings,
// lamps, trees, flags and neighbours, and they all wash from grey to colour (with a little
// bounce) when that street is finished.
import * as T from 'three';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {X0,ZN,GW,GH,PX,CELL,DZ,NP,DISTRICTS,regions,cellRegion,stations,obstacles,seasonObstacles,buildings,lamps,trees,residents,flags,boats,stalls,props,gates,truckRoutes} from './world.mjs';
import {PATTERNS,gearVal,angle} from './rules.mjs';
import {tile,hex} from './patterns.mjs';

// ---------- helpers ----------
const mats=new Map();
const mat=(c,o={})=>{const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,roughness:.58,metalness:.04,...o}));return mats.get(k)};
const facet=g=>{const n=g.index?g.toNonIndexed():g;n.computeVertexNormals();return n};
const boxG=new T.BoxGeometry(1,1,1),boxB=new T.BoxGeometry(1,1,1).translate(0,.5,0),cylG=new T.CylinderGeometry(.5,.5,1,14),cylB=new T.CylinderGeometry(.5,.5,1,14).translate(0,.5,0);
const ballG=new T.SphereGeometry(.5,16,12),icoG=facet(new T.IcosahedronGeometry(.5,0)),ico1=facet(new T.IcosahedronGeometry(.5,1)),coneG=facet(new T.ConeGeometry(.5,1,6).translate(0,.5,0));
const rbox=new RoundedBoxGeometry(1,1,1,2,.14);
const prismG=(()=>{const g=new T.CylinderGeometry(.5,.5,1,3,1);g.rotateZ(Math.PI/2);g.rotateX(-Math.PI/2);g.translate(0,.25,0);g.scale(1,1/.75,1/.866);return facet(g)})();
const planeG=new T.PlaneGeometry(1,1),triG=(()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,0,-1,0],3));g.computeVertexNormals();return g})();
function mesh(parent,g,m,x,y,z,sx=1,sy=1,sz=1,ry=0){const o=new T.Mesh(g,typeof m==='string'?mat(m):m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=ry;parent.add(o);return o}
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function glowTex(){return tex(64,64,(g)=>{const v=g.createRadialGradient(32,32,1,32,32,31);v.addColorStop(0,'rgba(255,255,255,1)');v.addColorStop(.3,'rgba(255,255,255,.55)');v.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=v;g.fillRect(0,0,64,64)})}
const C=new T.Color(),C2=new T.Color(),M4=new T.Matrix4(),V3=new T.Vector3(),Q=new T.Quaternion(),E=new T.Euler(),S3=new T.Vector3();
function compose(x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,out=new T.Matrix4()){E.set(rx,ry,rz,'YXZ');Q.setFromEuler(E);return out.compose(V3.set(x,y,z),Q,S3.set(sx,sy,sz))}
const grayOf=(c,k=.82)=>{const [r,g,b]=hex(c),l=.3*r+.59*g+.11*b,m=x=>Math.round(x+(l*.92+12-x)*k);return '#'+[m(r),m(g),m(b)].map(v=>Math.max(0,Math.min(255,v)).toString(16).padStart(2,'0')).join('')};

// Static geometry merged into one mesh per district (vertex colours).
class Baker{
 constructor(){this.pos=[];this.nor=[];this.col=[];this.idx=[];this.n=0}
 add(geo,color,x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0){this.addM(geo,color,compose(x,y,z,sx,sy,sz,ry,rx,rz))}
 addM(geo,color,m){
  const p=geo.attributes.position,nn=geo.attributes.normal,nm=new T.Matrix3().getNormalMatrix(m);C.set(color);
  for(let i=0;i<p.count;i++){V3.fromBufferAttribute(p,i).applyMatrix4(m);this.pos.push(V3.x,V3.y,V3.z);V3.fromBufferAttribute(nn,i).applyMatrix3(nm).normalize();this.nor.push(V3.x,V3.y,V3.z);this.col.push(C.r,C.g,C.b)}
  if(geo.index)for(let i=0;i<geo.index.count;i++)this.idx.push(geo.index.getX(i)+this.n);else for(let i=0;i<p.count;i++)this.idx.push(i+this.n);
  this.n+=p.count;
 }
 build(m){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));g.setIndex(this.idx);g.computeBoundingSphere();return new T.Mesh(g,m)}
}
const vcol=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.04}),vglow=new T.MeshBasicMaterial({vertexColors:true});

// ---------- tinted instances: grey → colour per region ----------
class Tint{
 constructor(scene,geo,m,max,shadow=true){this.mesh=new T.InstancedMesh(geo,m,max);this.mesh.count=0;this.mesh.castShadow=shadow;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;this.items=[];scene.add(this.mesh)}
 add(base,color,owner,gray){const i=this.items.length;const it={t:this,i,base,live:new T.Color(color),gray:new T.Color(gray||grayOf(color)),owner};this.items.push(it);owner.items.push(it);this.mesh.setMatrixAt(i,base);this.mesh.setColorAt(i,it.gray);this.mesh.count=this.items.length;return it}
}
function makeOwner(region,d,x,z){return {region,d,x,z,items:[],f:1,sink:1,bounce:0,k:0,kTarget:0,delay:0,shown:1}}

// ---------- the town ----------
function buildTown(scene){
 const tints={},owners=[],byRegion=regions.map(()=>[]),byDistrict=[[],[],[]];
 const tint=(name,geo,m,max,shadow)=>tints[name]||(tints[name]=new Tint(scene,geo,m,max,shadow));
 const own=(region,d,x,z)=>{const o=makeOwner(region,d,x,z);owners.push(o);if(region>=0)byRegion[region].push(o);byDistrict[d].push(o);return o};
 const lit=new T.MeshBasicMaterial({color:'#ffffff'});
 const T_body=tint('body',boxB,new T.MeshStandardMaterial({roughness:.6,metalness:.04}),200);
 const T_roof=tint('roof',prismG,new T.MeshStandardMaterial({roughness:.55,metalness:.05}),200);
 const T_slab=tint('slab',boxB,new T.MeshStandardMaterial({roughness:.55,metalness:.05}),200);
 const T_win=tint('win',planeG,lit,2400,false);
 const T_door=tint('door',boxB,new T.MeshStandardMaterial({roughness:.45,metalness:.08}),240);
 const T_awn=tint('awn',boxG,new T.MeshStandardMaterial({roughness:.6,metalness:.02}),240);
 const T_sign=tint('sign',boxG,new T.MeshBasicMaterial({color:'#ffffff'}),240,false);
 const T_crown=tint('crown',ico1,new T.MeshStandardMaterial({roughness:.62,metalness:.02,flatShading:true}),120);
 const T_lamp=tint('lamp',ballG,new T.MeshBasicMaterial({color:'#ffffff'}),260,false);
 const T_flag=tint('flag',triG,new T.MeshStandardMaterial({roughness:.6,side:T.DoubleSide}),1200,false);
 const T_prop=tint('prop',cylB,new T.MeshStandardMaterial({roughness:.6,metalness:.05}),160);
 const T_crate=tint('crate',boxB,new T.MeshStandardMaterial({roughness:.66,metalness:.02}),160);
 const T_cone=tint('canopy',prismG,new T.MeshStandardMaterial({roughness:.55,metalness:.02,side:T.DoubleSide}),80);
 const bake=[new Baker(),new Baker(),new Baker()],glow=[new Baker(),new Baker(),new Baker()],outer=new Baker(),roofs=[],crowns=[];
 const W2=80;
 // Ground, blocks (raised pavements) and kerbs.
 const grounds=[];
 DISTRICTS.forEach(D=>{
  const zo=-DZ*D.id,g=mesh(scene,boxG,mat(D.road,{roughness:.8}),0,-.05,zo-32,W2,.1,64);g.receiveShadow=true;grounds.push(g);
  const B=bake[D.id];
  // Pavement slabs: everything that is not street.
  const cols=[[-40,-27.5],[-20.5,-3.5],[3.5,20.5],[27.5,40]],rows=[[zo-28,zo-10],[zo-54,zo-36]];
  for(const [z0,z1] of rows)for(const [x0,x1] of cols){
   const p=D.plaza;if(Math.abs(x0-p[0])<.1&&Math.abs(z0-(zo+p[3]))<.1)continue;
   if(D.id===1&&x0>20)continue;
   B.add(boxB,D.walk,(x0+x1)/2,0,(z0+z1)/2,x1-x0,.16,z1-z0);
   B.add(boxB,'#efe9dd',(x0+x1)/2,.16,(z0+z1)/2,x1-x0-.1,.02,z1-z0-.1);
  }
  // Side pavements along x=±36..40 by the H streets, and bands between districts.
  for(const k of [6,32,58])for(const s of [-1,1])B.add(boxB,D.walk,s*38,0,zo-k,4,.16,8);
  if(D.id<2)for(const s of [-1,1])B.add(boxB,D.walk,s*21.75,0,zo-64,36.5,.16,4);
 });
 // South of town (before the first street) and north beyond the night market.
 outer.add(boxB,DISTRICTS[0].walk,0,0,7,W2,.16,18);
 outer.add(boxB,DISTRICTS[2].walk,0,0,-200,W2,.16,20);
 // Meadows, hedges and hills outside the town.
 const grass=mesh(scene,boxG,new T.MeshStandardMaterial({color:'#8fcf7a',roughness:.85}),0,-.12,-96,440,.1,460);grass.receiveShadow=true;
 for(const s of [-1,1])for(const [z0,z1] of s<0?[[8,-200]]:[[8,-64],[-128,-200]]){outer.add(boxB,'#6db36a',s*40.8,0,(z0+z1)/2,1.4,1.1,z0-z1);for(let z=z0-12;z>z1;z-=9)outer.add(ico1,'#78c06e',s*(44+((z*7)%5)),1.6,z,3.6,3,3.6)}
 for(let i=0;i<26;i++){const a=i/26*Math.PI*2,r=170+(i%4)*24;outer.add(coneG,['#7fb7a8','#93c2b0','#6fa59b'][i%3],Math.cos(a)*r,-1,Math.sin(a)*r-96,60+(i%5)*12,26+(i%4)*10,60+(i%3)*10,i)}
 // Sea along the docks and the canal between 老街 and 码头.
 const water=new T.MeshStandardMaterial({color:'#3fb6d8',roughness:.16,metalness:.12});
 const wet=[mesh(scene,boxG,water,105,-.04,-96,130,.1,110)];
 for(const [z0,z1] of [[-92,-74],[-118,-100]])wet.push(mesh(scene,boxG,water,33.75,-.035,(z0+z1)/2,12.5,.1,z1-z0));
 for(const s of [-1,1])wet.push(mesh(scene,boxG,water,s*21.75,-.035,-64,36.5,.1,3.2));
 wet.forEach(w=>w.receiveShadow=true);
 {const B=bake[1];B.add(boxB,'#8a6b4c',0,-.2,-64,7.6,.42,4.4);for(const s of [-1,1]){B.add(boxB,'#d64c3c',s*3.7,0,-64,.3,1.1,4.4);B.add(ballG,'#ffd166',s*3.7,1.25,-62,.4,.4,.4);B.add(ballG,'#ffd166',s*3.7,1.25,-66,.4,.4,.4)}
  for(const z of [-62.2,-65.8])for(const s of [-1,1])B.add(boxB,'#b8ad9c',s*21.75,-.1,z,36.5,.3,.4)}
 // Buildings.
 const bviews=[];
 for(const b of buildings){
  const o=own(b.region,b.d,b.x,b.z);o.b=b;bviews.push(o);
  const fz=b.face<0?b.z-b.dep/2:b.z+b.dep/2,ry=b.face<0?Math.PI:0,out=b.face<0?-1:1;
  const B=bake[b.d];
  B.add(boxB,'#e9e2d4',b.x,0,b.z,b.w+.12,.55,b.dep+.12);
  T_body.add(compose(b.x,0,b.z,b.w,b.h,b.dep),b.color,o);
  if(b.kind==='house'){roofs.push(T_roof.add(compose(b.x,b.h,b.z,b.w+.5,2.1,b.dep+.7),b.roof,o));B.add(boxB,'#8c7a68',b.x+b.w*.28,b.h+.6,b.z,.6,1.8,.6)}
  else if(b.kind==='ware')roofs.push(T_roof.add(compose(b.x,b.h,b.z,b.w+.4,1.3,b.dep+.5),b.roof,o));
  else{T_slab.add(compose(b.x,b.h,b.z,b.w+.3,.28,b.dep+.3),b.roof,o);T_sign.add(compose(b.x,b.h+.95,fz-out*.5,b.w*.72,1.2,.18),b.sign,o,'#4a4656')}
  // Door and windows on the street side.
  const dx=b.kind==='ware'?0:-b.w*.22,dw=b.kind==='ware'?b.w*.42:1.15,dh=b.kind==='ware'?3:2.15;
  const door=T_door.add(compose(b.x+dx,0,fz+out*.04,dw,dh,.12),b.kind==='ware'?'#e8574a':b.d===2?'#ff4fd8':['#3f7fb4','#c2543f','#3c9c8a','#7a5fc0'][Math.abs(Math.round(b.x))%4],o);
  o.door={it:door,x:b.x+dx,fz,out,dw,dh,hinge:b.x+dx-dw/2,open:0};
  const floors=Math.max(1,Math.floor((b.h-.6)/2.7));
  for(let f=0;f<floors;f++){
   const y=f===0?1.15:f*2.7+1.2,n=Math.max(1,Math.floor((b.w-.6)/2.1));
   for(let k=0;k<n;k++){const x=b.x-b.w/2+(k+.5)*b.w/n;if(f===0&&Math.abs(x-(b.x+dx))<dw/2+.6)continue;
    T_win.add(compose(x,y+.75,fz+out*.03,f===0?1.5:1.05,f===0?1.3:1.2,1,ry),b.d===2?'#ffd1f4':'#ffe4a0',o,'#5a6270')}
  }
  if(b.kind==='house'){T_awn.add(compose(b.x+b.w*.12,2.55,fz+out*.6,b.w*.62,.12,1.25,0,out*-.32),regions[b.region]?.color||'#ff8a5a',o);T_sign.add(compose(b.x+b.w*.12,3.35,fz+out*.07,b.w*.42,.55,.08),'#fff4d6',o,'#9aa0a6')}
  if(b.kind==='stall')T_awn.add(compose(b.x,2.6,fz+out*.7,b.w*.9,.12,1.4,0,out*-.25),b.sign,o,'#55525e');
 }
 // Lamps (grey glass until their street lights up) and their glow.
 const lampOwners=[];
 for(const l of lamps){
  const o=own(l.region,l.d,l.x,l.z);const B=bake[l.d];
  B.add(cylB,l.d===2?'#2f2a3a':'#3b3f4a',l.x,0,l.z,.16,3.7,.16);B.add(cylB,'#3b3f4a',l.x,0,l.z,.36,.3,.36);
  T_lamp.add(compose(l.x,3.95,l.z,.62,.62,.62),l.d===2?regions[l.region].color:'#fff0b8',o,'#8b939c');B.add(cylB,'#3b3f4a',l.x,4.2,l.z,.5,.12,.5);
  o.lamp=l;lampOwners.push(o);
 }
 for(const t of trees){const o=own(t.region,t.d,t.x,t.z);bake[t.d].add(cylB,'#7a5538',t.x,0,t.z,.28,1.9,.28);
  crowns.push(T_crown.add(compose(t.x,2.5,t.z,1.9*t.s,1.7*t.s,1.9*t.s,t.x),['#5fbf6a','#7acb5c','#4fae7a'][Math.abs(Math.round(t.z))%3],o));
  crowns.push(T_crown.add(compose(t.x+.35,3.3,t.z-.2,1.2*t.s,1.1*t.s,1.2*t.s,t.z),'#8fd66a',o))}
 for(const p of props){const o=own(p.region,p.d,p.x,p.z);
  if(p.kind==='barrel')T_prop.add(compose(p.x,0,p.z,.8,1,.8),['#e8574a','#2ec4d6','#ffd166'][Math.abs(Math.round(p.x+p.z))%3],o);
  else{T_crate.add(compose(p.x,0,p.z,1,.9,1,.3),'#d9a35a',o);T_crate.add(compose(p.x+.2,.9,p.z,.7,.6,.7,.9),'#e8b86a',o)}}
 for(const st of stalls){const o=own(st.region,st.d,st.x,st.z),B=bake[st.d];
  T_crate.add(compose(st.x,0,st.z,1.3,1,1),'#c98a5a',o,'#7d7a86');T_cone.add(compose(st.x,2.1,st.z,1.6,.7,1.3),st.c,o,'#5d5a68');
  for(const s of [-1,1])B.add(cylB,'#2f2a3a',st.x+s*.62,0,st.z,.08,2.1,.08);
  T_lamp.add(compose(st.x,1.75,st.z,.32,.38,.32),st.c,o,'#77757f')}
 // Bunting across every street.
 for(const f of flags){const o=own(f.region,f.d,(f.x0+f.x1)/2,(f.z0+f.z1)/2),B=bake[f.d],len=Math.hypot(f.x1-f.x0,f.z1-f.z0),n=Math.round(len/.8);
  for(const [x,z] of [[f.x0,f.z0],[f.x1,f.z1]])B.add(cylB,'#55606e',x,0,z,.1,4.8,.1);
  const ry=Math.atan2(-(f.z1-f.z0),f.x1-f.x0);
  for(let k=0;k<n;k++){const t=(k+.5)/n,x=f.x0+(f.x1-f.x0)*t,z=f.z0+(f.z1-f.z0)*t,y=4.7-Math.sin(t*Math.PI)*.9;
   T_flag.add(compose(x,y,z,.55,.6,1,ry),DISTRICTS[f.d].pal[k%7],o)}
  // rope as short segments
  for(let k=0;k<12;k++){const t0=k/12,t1=(k+1)/12,ya=4.75-Math.sin(t0*Math.PI)*.9,yb=4.75-Math.sin(t1*Math.PI)*.9;const xa=f.x0+(f.x1-f.x0)*t0,za=f.z0+(f.z1-f.z0)*t0,xb=f.x0+(f.x1-f.x0)*t1,zb=f.z0+(f.z1-f.z0)*t1;
   const a=new T.Vector3(xa,ya,za),b2=new T.Vector3(xb,yb,zb),mid=a.clone().add(b2).multiplyScalar(.5),dir=b2.clone().sub(a),L=dir.length();
   const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());B.addM(cylG,'#f4efe4',new T.Matrix4().compose(mid,q,new T.Vector3(.04,L,.04)))}}
 // Plaza centrepieces, paint shops and dock/night-market extras.
 for(const ob of obstacles){
  const B=bake[ob.d];
  if(ob.kind==='fountain'){B.add(cylB,'#d9d2c4',ob.x,0,ob.z,6,.7,6);B.add(cylB,'#efe9dd',ob.x,.7,ob.z,6.2,.12,6.2);B.add(cylB,'#c9bfae',ob.x,0,ob.z,1,2.6,1);B.add(cylB,'#efe9dd',ob.x,2.6,ob.z,2.4,.25,2.4);B.add(ballG,'#c9bfae',ob.x,3.1,ob.z,.7,.7,.7)}
  if(ob.kind==='market'){B.add(boxB,'#c98a5a',ob.x,0,ob.z,3.6,.9,2.2);for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]])B.add(cylB,'#6a4a32',ob.x+sx*1.7,0,ob.z+sz*1,.12,2.6,.12);B.add(prismG,'#ffffff',ob.x,2.6,ob.z,4,1.1,2.6);for(let k=0;k<5;k++)B.add(ballG,['#ff7a59','#ffd166','#7bd88f'][k%3],ob.x-1.2+k*.6,1.05,ob.z,.45,.3,.45)}
  if(ob.kind==='stage'){B.add(cylB,'#3a2f52',ob.x,0,ob.z,6,.6,6);B.add(cylB,'#ff4fd8',ob.x,.6,ob.z,6.1,.06,6.1);for(const s of [-1,1]){B.add(rbox,'#1e1a2a',ob.x+s*2.2,.6,ob.z+1.6,.9,1.6,.8);B.add(cylB,'#55506a',ob.x+s*2.8,0,ob.z-1.8,.14,5.2,.14)}B.add(boxB,'#55506a',ob.x,5.1,ob.z-1.8,5.8,.18,.18)}
  if(ob.kind==='kiosk'){B.add(rbox,'#fff4dc',ob.x,1.2,ob.z,2.6,2.4,2.4);B.add(boxB,'#ff6b8b',ob.x,2.4,ob.z,3,.3,2.8);B.add(cylB,'#f4f4f4',ob.x,2.7,ob.z,1.6,1.3,1.6);B.add(cylB,DISTRICTS[ob.d].pal[0],ob.x,3.55,ob.z,1.66,.5,1.66);B.add(ballG,DISTRICTS[ob.d].pal[1],ob.x+.5,4.1,ob.z-.2,.9,.5,.9)}
 }
 for(const b of boats){const B=bake[1];B.add(rbox,'#f2efe4',b.x,.3,b.z,3,1.1,b.len);B.add(boxB,'#e8574a',b.x,.85,b.z,3.05,.2,b.len+.05);B.add(boxB,'#ffffff',b.x,.85,b.z+1,2,1.4,2.4);B.add(cylB,'#6f5238',b.x,.85,b.z-1.5,.14,5,.14)}
 {const B=bake[1];B.add(cylB,'#ffffff',46,0,-122,2.4,9,2.4);for(let k=0;k<3;k++)B.add(cylB,'#e8574a',46,1.5+k*2.6,-122,2.45,1,2.45);B.add(cylB,'#2f3b4a',46,9,-122,1.6,1.4,1.6);B.add(coneG,'#e8574a',46,10.4,-122,2.2,1.2,2.2);B.add(cylB,'#b8ad9c',46,-.6,-122,4,.8,4);
  for(let k=0;k<6;k++)B.add(rbox,['#e8574a','#2ec4d6','#7bd88f','#ffd166'][k%4],56+k*9,.2,-80-((k*13)%30),3,1,7)}
 {const G=glow[2];
  for(const k of [6,32,58]){const z=-128-k;for(let x=-34;x<=34;x+=2.2)G.add(ballG,DISTRICTS[2].pal[Math.abs(Math.round(x))%7],x,5.4+Math.sin(x*.6)*.25,z,.28,.28,.28)}
  for(let x=-36;x<=36;x+=6)bake[2].add(boxB,'#2a2436',x,0,-206,5+((x*3)%4),8+((x*7)%9),6);
  for(let x=-34;x<=34;x+=12)G.add(boxB,DISTRICTS[2].pal[Math.abs(x/6)%7],x,9+((x*7)%9),-202.9,3,.5,.1)}
 // Merged meshes.
 const statics=[];
 bake.forEach((B,d)=>{const m=B.build(vcol);m.castShadow=true;m.receiveShadow=true;scene.add(m);statics.push([m]);const gm=glow[d].build(vglow);scene.add(gm);statics[d].push(gm)});
 const om=outer.build(vcol);om.receiveShadow=true;om.castShadow=true;scene.add(om);
 statics.forEach((list,d)=>list.push(grounds[d]));
 for(const t of Object.values(tints)){t.mesh.instanceMatrix.needsUpdate=true;if(t.mesh.instanceColor)t.mesh.instanceColor.needsUpdate=true}
 for(const it of roofs)it.roof=it.live.clone();
 return {tints,owners,byRegion,byDistrict,bviews,lampOwners,statics,grass,crowns,roofs,grounds};
}

// ---------- paint layer: 16 m chunks, 8 px per metre ----------
const CH=16,CPX=CH*PX,NCX=5,NCZ=12;
function buildPaint(scene){
 const chunks=[];
 for(let cj=0;cj<NCZ;cj++)for(let ci=0;ci<NCX;ci++){
  const x0=X0+ci*CH,z0=ZN+cj*CH;let any=false;
  const regs=regions.filter(r=>r.x1>x0&&r.x0<x0+CH&&r.z1>z0&&r.z0<z0+CH);if(!regs.length)continue;
  const cv=document.createElement('canvas');cv.width=cv.height=CPX;const ctx=cv.getContext('2d');
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.premultiplyAlpha=true;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
  const d=Math.min(2,Math.floor(-(z0+8)/DZ));
  const m=new T.MeshStandardMaterial({map:t,transparent:true,premultipliedAlpha:true,roughness:.38,metalness:.02,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,opacity:d===1?.92:1});
  if(d===2){m.emissiveMap=t;m.emissive=new T.Color('#ffffff');m.emissiveIntensity=.5}
  const plane=new T.Mesh(planeG,m);plane.rotation.x=-Math.PI/2;plane.scale.set(CH,CH,1);plane.position.set(x0+CH/2,.03,z0+CH/2);plane.receiveShadow=true;plane.renderOrder=1;scene.add(plane);
  chunks.push({ci,cj,x0,z0,cv,ctx,t,plane,regs,dirty:false,pats:new Map(),d});
 }
 const find=(ci,cj)=>chunks.find(c=>c.ci===ci&&c.cj===cj);
 const grid=[];for(let cj=0;cj<NCZ;cj++)for(let ci=0;ci<NCX;ci++)grid.push(find(ci,cj));
 const at=(ci,cj)=>ci<0||cj<0||ci>=NCX||cj>=NCZ?null:grid[cj*NCX+ci];
 function patOf(ch,pat,color){const k=pat+color;let p=ch.pats.get(k);if(!p){p=ch.ctx.createPattern(tile(PATTERNS[pat].id,color),'repeat');ch.pats.set(k,p)}return p}
 function stroke(q0,pat){
  // Pull the trailing edge back a hair so consecutive strokes overlap (no anti-aliased seams).
  const q=q0.slice(),mx=(q[4]+q[6]-q[0]-q[2])/2,mz=(q[5]+q[7]-q[1]-q[3])/2,L=Math.hypot(mx,mz)||1,ex=mx/L*.09,ez=mz/L*.09;
  q[0]-=ex;q[1]-=ez;q[2]-=ex;q[3]-=ez;
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(let k=0;k<8;k+=2){x0=Math.min(x0,q[k]);x1=Math.max(x1,q[k]);z0=Math.min(z0,q[k+1]);z1=Math.max(z1,q[k+1])}
  for(let cj=Math.floor((z0-ZN)/CH);cj<=Math.floor((z1-ZN)/CH);cj++)for(let ci=Math.floor((x0-X0)/CH);ci<=Math.floor((x1-X0)/CH);ci++){
   const ch=at(ci,cj);if(!ch)continue;const g=ch.ctx;
   for(const r of ch.regs){if(r.x1<x0||r.x0>x1||r.z1<z0||r.z0>z1)continue;
    g.save();g.beginPath();g.rect((r.x0-ch.x0)*PX,(r.z0-ch.z0)*PX,(r.x1-r.x0)*PX,(r.z1-r.z0)*PX);g.clip();
    g.fillStyle=patOf(ch,pat,r.color);g.beginPath();for(let k=0;k<8;k+=2)g.lineTo((q[k]-ch.x0)*PX,(q[k+1]-ch.z0)*PX);g.closePath();g.fill();g.restore()}
   ch.dirty=true;
  }
 }
 function wash(cells){for(const c of cells){const i=c%GW,j=(c-i)/GW,x=X0+i*CELL,z=ZN+j*CELL,ch=at(Math.floor((x-X0)/CH),Math.floor((z-ZN)/CH));if(!ch)continue;ch.ctx.clearRect((x-ch.x0)*PX,(z-ch.z0)*PX,CELL*PX,CELL*PX);ch.dirty=true}}
 function load(world){
  for(const ch of chunks){const g=ch.ctx;g.clearRect(0,0,CPX,CPX);
   const groups=new Map();
   const i0=Math.round((ch.x0-X0)/CELL),j0=Math.round((ch.z0-ZN)/CELL),n=CH/CELL;
   for(let j=j0;j<j0+n;j++)for(let i=i0;i<i0+n;i++){const c=j*GW+i,v=world.cells[c];if(!v)continue;const r=cellRegion[c];const k=r*NP+v-1;let a=groups.get(k);if(!a)groups.set(k,a=[]);a.push(i-i0,j-j0)}
   for(const [k,a] of groups){const r=regions[Math.floor(k/NP)],pat=k%NP,rad=CELL*PX*.74;
    // Round dabs (clipped to the street) so reloaded paint keeps soft edges.
    g.save();g.beginPath();g.rect((r.x0-ch.x0)*PX,(r.z0-ch.z0)*PX,(r.x1-r.x0)*PX,(r.z1-r.z0)*PX);g.clip();
    g.fillStyle=patOf(ch,pat,r.color);g.beginPath();for(let m=0;m<a.length;m+=2){const cx=(a[m]+.5)*CELL*PX,cy=(a[m+1]+.5)*CELL*PX;g.moveTo(cx+rad,cy);g.arc(cx,cy,rad,0,6.2832)}g.fill();g.restore()}
   ch.dirty=true;
  }
 }
 function upload(limit=6){let n=0;for(const ch of chunks){if(!ch.dirty)continue;ch.t.needsUpdate=true;ch.dirty=false;if(++n>=limit)break}}
 return {chunks,stroke,wash,load,upload};
}

// ---------- the painter: a kid behind a big roller ----------
function makePlayer(scene){
 const g=new T.Group();scene.add(g);
 const roller=new T.Group();g.add(roller);
 const drumMat=new T.MeshStandardMaterial({roughness:.45,metalness:.02});
 const drum=mesh(roller,new T.CylinderGeometry(.36,.36,1,28),drumMat,0,.38,0);drum.rotation.z=Math.PI/2;drum.castShadow=true;
 const endMat=new T.MeshStandardMaterial({color:'#c8ccd4',roughness:.3,metalness:.2});
 const caps=[-1,1].map(s=>{const c=mesh(roller,cylG,endMat,0,.38,0,.78,.06,.78);c.rotation.z=Math.PI/2;return c});
 const yoke=mesh(roller,boxG,'#e5484d',0,.82,.12,1,.1,.1);
 const arms=[-1,1].map(s=>mesh(roller,boxG,'#e5484d',0,.6,.06,.1,.52,.1));
 const pole=mesh(g,cylG,'#f2c14e',0,1.12,.7,.09,1.31,.09);pole.rotation.x=1.09;
 const grip=mesh(g,cylG,'#2f3542',0,1.42,1.28,.12,.7,.12);grip.rotation.z=Math.PI/2;
 // Kid
 const kid=new T.Group();kid.position.set(0,0,1.95);g.add(kid);
 const skin='#ffd9b8';
 const legL=new T.Group(),legR=new T.Group();legL.position.set(-.17,.62,0);legR.position.set(.17,.62,0);kid.add(legL,legR);
 const shoeMat=new T.MeshStandardMaterial({color:'#ffffff',roughness:.5,metalness:.04});
 for(const L of [legL,legR]){mesh(L,cylB,'#3b6fd1',0,-.62,0,.24,.62,.24).castShadow=true;const sh=mesh(L,rbox,shoeMat,0,-.58,-.06,.28,.18,.42);sh.castShadow=true}
 const wings=[-1,1].map(s=>{const w=mesh(kid,triG,new T.MeshStandardMaterial({color:'#ffffff',roughness:.4,side:T.DoubleSide}),s*.32,.2,.1,.35,.35,1);w.rotation.set(0,s*1.2,s*.5);w.visible=false;return w});
 const body=new T.Group();body.position.y=.62;kid.add(body);
 mesh(body,rbox,'#3b6fd1',0,.32,0,.62,.62,.42).castShadow=true;
 mesh(body,rbox,'#fff4dc',0,.62,0,.56,.22,.38);
 for(const s of [-1,1])mesh(body,boxG,'#2f5bb8',s*.17,.62,-.2,.08,.5,.04);
 const head=new T.Group();head.position.y=1.12;body.add(head);
 mesh(head,ballG,skin,0,0,0,.78,.74,.74).castShadow=true;
 for(const s of [-1,1]){mesh(head,ballG,'#2a2230',s*.15,.02,-.34,.1,.13,.06);mesh(head,ballG,'#ff9aa8',s*.25,-.1,-.3,.14,.08,.05)}
 mesh(head,ballG,'#c0613f',0,-.13,-.36,.12,.05,.04);
 const capMat=new T.MeshStandardMaterial({color:'#ff6b8b',roughness:.5,metalness:.04});
 const cap=mesh(head,new T.SphereGeometry(.5,16,10,0,Math.PI*2,0,Math.PI/2),capMat,0,.08,0,.82,.6,.8);cap.castShadow=true;
 const brim=mesh(head,cylG,capMat,0,.1,-.36,.56,.05,.42);
 mesh(head,ballG,'#ffffff',0,.42,0,.12,.12,.12);
 // Magnet on the cap (from the first magnet level).
 const magnet=new T.Group();magnet.position.set(0,.5,.05);head.add(magnet);
 const tor=mesh(magnet,new T.TorusGeometry(.16,.06,8,16,Math.PI),'#e5484d',0,.08,0);
 for(const s of [-1,1])mesh(magnet,cylG,'#d8dde5',s*.16,.02,0,.12,.12,.12);
 const magGlow=mesh(magnet,new T.TorusGeometry(.32,.025,6,24),new T.MeshBasicMaterial({color:'#7dffcf'}),0,.08,0);magGlow.visible=false;
 // Paint tank on the back: a clear jar showing how much paint is left.
 const tank=new T.Group();tank.position.set(0,.45,.3);body.add(tank);
 const jar=mesh(tank,cylG,new T.MeshStandardMaterial({color:'#e8f6ff',transparent:true,opacity:.35,roughness:.1,metalness:.1,depthWrite:false}),0,.25,0,.5,.6,.5);
 const fillMat=new T.MeshStandardMaterial({color:'#ff6b8b',roughness:.35,metalness:.02});
 const fill=mesh(tank,cylB,fillMat,0,-.05,0,.44,.56,.44);
 mesh(tank,cylG,'#2f3542',0,.58,0,.54,.08,.54);
 const pump=new T.Group();pump.position.set(.32,.25,.05);tank.add(pump);mesh(pump,cylG,'#ffcf3a',0,0,0,.16,.42,.16);mesh(pump,boxG,'#e5484d',0,.25,0,.26,.08,.08);mesh(pump,ballG,'#7dffcf',0,-.2,0,.18,.12,.18);pump.visible=false;
 // Arms reach the grip: shoulder → elbow → hand, segments placed end to end.
 const upper=[0,1].map(()=>mesh(kid,cylG,'#fff4dc',0,0,0,.15,1,.15)),fore=[0,1].map(()=>mesh(kid,cylG,skin,0,0,0,.13,1,.13)),hands=[0,1].map(()=>mesh(kid,ballG,skin,0,0,0,.18,.18,.18));
 const up=new T.Vector3(0,1,0),A=new T.Vector3(),B=new T.Vector3(),M=new T.Vector3(),D=new T.Vector3();
 function seg(m,a,b){M.copy(a).add(b).multiplyScalar(.5);D.copy(b).sub(a);const L=D.length();m.position.copy(M);m.quaternion.setFromUnitVectors(up,D.normalize());m.scale.y=L}
 let stepT=0;
 function pose(dt,moving,width,frac,pat,color,gear,now,mode,eL=width/2,eR=width/2){
  // roller width and drum pattern
  // The drum telescopes: each end stops at a kerb or whatever stands on the road.
  drum.scale.y=eL+eR;drum.position.x=(eR-eL)/2;caps[0].position.x=-eL;caps[1].position.x=eR;yoke.scale.x=Math.min(width,1.4);
  const wl=gear.width||0;endMat.color.set(wl>=8?C.setHSL((now*.25)%1,.8,.6):wl>=5?'#ffcf3a':'#c8ccd4');endMat.emissive.set(wl>=8?C:'#000000');endMat.emissiveIntensity=wl>=8?.5:0;
  arms.forEach((a,i)=>{a.position.x=(i?1:-1)*Math.min(width,1.4)/2});
  stepT+=dt*(moving?9:0);const w=Math.sin(stepT);
  legL.rotation.x=w*.65*(moving?1:0);legR.rotation.x=-w*.65*(moving?1:0);
  body.position.y=.62+(moving?Math.abs(w)*.05:Math.sin(now*2)*.015);body.rotation.x=moving?-.18:0;
  head.rotation.y=mode==='wardrobe'?Math.sin(now*.8)*.25:0;head.rotation.z=moving?w*.04:Math.sin(now*1.3)*.04;
  // arms: shoulders on the body, hands on the grip (which is in g's space; kid sits at z=1.95)
  for(let i=0;i<2;i++){const s=i?1:-1;
   A.set(s*.36,.62+body.position.y-.62+.62,-.02);
   B.set(s*.26,1.42,1.28-1.95);
   M.copy(A).lerp(B,.5);M.y-=.12;M.x+=s*.12;
   seg(upper[i],A,M);seg(fore[i],M,B);hands[i].position.copy(B)}
  if(drumMat.map)drumMat.map.repeat.y=Math.max(1,(eL+eR)*8/drumMat.map.image.width);
  tank.scale.setScalar(.8+Math.min(10,gear.tank)*.08);pump.visible=(gear.pump||0)>0;pump.scale.setScalar(.8+(gear.pump||0)*.1);fill.scale.y=.56*Math.max(.02,frac);fillMat.color.set(color);
  magnet.visible=gear.magnet>0;magnet.scale.setScalar(.7+Math.min(10,gear.magnet)*.09);magGlow.visible=gear.magnet>=6;magGlow.rotation.z=now*3;
  shoeMat.color.set(['#ffffff','#ffe066','#7cf0b0','#5ec8ff','#ff8fd8','#ffb347','#ffcf3a','#ffcf3a','#ffcf3a','#ff6a3d','#ff6a3d'][Math.min(10,gear.speed)]);shoeMat.emissive.set(gear.speed>=6?'#ff9a2a':'#000000');shoeMat.emissiveIntensity=gear.speed>=6?.35:0;
  wings.forEach(x=>{x.visible=gear.speed>=3;x.scale.setScalar(gear.speed>=9?.6:.35);x.rotation.y=(x.position.x>0?1:-1)*(1.1+Math.sin(now*14)*.3)});
  capMat.color.set(color);
 }
 const drumTex=new Map();
 function setDrum(pat,color){const k=pat+color;let t=drumTex.get(k);if(!t){const c=tile(PATTERNS[pat].id,color);t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;drumTex.set(k,t)}
  const n=tile(PATTERNS[pat].id,color).width;t.repeat.set(2.26*8/n,Math.max(1,drum.scale.y*8/n));
  if(drumMat.map!==t){drumMat.map=t;drumMat.needsUpdate=true}}
 return {g,drum,roller,pose,setDrum,kid,drumTex,drumMat};
}

// ---------- neighbours (instanced, pop out when a street comes alive) ----------
const LOOKS=[{shirt:'#ff6b8b',pants:'#3b4a6b',hair:'#3a2418',skin:'#ffd9b8'},{shirt:'#5ec8ff',pants:'#5a4a3a',hair:'#e0b050',skin:'#f2c49b'},{shirt:'#ffd84a',pants:'#2f5bb8',hair:'#1c1a22',skin:'#ffe2c8'},
 {shirt:'#6ee7a8',pants:'#4a3a5a',hair:'#8a4a2a',skin:'#d9a07a'},{shirt:'#b28bff',pants:'#2f3542',hair:'#cfcfcf',skin:'#ffd9b8'},{shirt:'#ff9f43',pants:'#3b6fd1',hair:'#3a2418',skin:'#c98a62'}];
function makeNeighbours(scene){
 const N=residents.length,parts={};
 const mk=(k,geo,shadow=true)=>{const m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.6,metalness:.03}),N);m.castShadow=shadow;m.frustumCulled=false;scene.add(m);parts[k]=m;return m};
 const armG=new T.CylinderGeometry(.5,.5,1,8).translate(0,-.5,0);
 mk('legs',boxB);mk('body',rbox);mk('head',ballG);mk('hair',ballG);mk('armL',armG);mk('armR',armG);
 residents.forEach((r,i)=>{const L=LOOKS[r.look];parts.legs.setColorAt(i,C.set(L.pants));parts.body.setColorAt(i,C.set(L.shirt));parts.head.setColorAt(i,C.set(L.skin));parts.hair.setColorAt(i,C.set(L.hair));parts.armL.setColorAt(i,C.set(L.shirt));parts.armR.setColorAt(i,C.set(L.shirt))});
 for(const m of Object.values(parts))m.instanceColor.needsUpdate=true;
 const state=residents.map(r=>({r,on:false,t0:-9,cheer:0,yaw:0}));
 const Z=new T.Matrix4().makeScale(0,0,0),G=new T.Matrix4(),P=new T.Matrix4();
 function put(m,i,x,y,z,sx,sy,sz,ry,rx=0,rz=0){compose(x,y,z,sx,sy,sz,ry,rx,rz,P);m.setMatrixAt(i,P)}
 function update(now,px,pz,dt){
  state.forEach((st,i)=>{
   if(!st.on){for(const m of Object.values(parts))m.setMatrixAt(i,Z);return}
   const r=st.r,age=now-st.t0;let x=r.x,z=r.z,y=r.y||0,s=1;
   if(age<.7&&r.door){const k=age/.7,e=k*k*(3-2*k);x=r.door.x+(r.x-r.door.x)*e;z=r.door.z+(r.z-r.door.z)*e;y=Math.sin(k*Math.PI)*.9;s=.4+.6*Math.min(1,k*2)}
   else if(age<.4){s=age/.4}
   const near=Math.hypot(px-x,pz-z)<10,cheer=st.cheer>now;
   const want=cheer||near?Math.atan2(px-x,pz-z):Math.atan2(r.lx-x,r.lz-z);st.yaw+=angle(want-st.yaw)*Math.min(1,dt*5);
   const hop=cheer?Math.abs(Math.sin((now-st.t0)*9+i))*.35:near?Math.abs(Math.sin(now*4+i))*.06:0;y+=hop;
   const ry=st.yaw,cs=Math.cos(ry),sn=Math.sin(ry),wx=(a,b)=>x+a*cs+b*sn,wz=(a,b)=>z-a*sn+b*cs;
   put(parts.legs,i,x,y,z,.36*s,.5*s,.22*s,ry);
   put(parts.body,i,x,y+.72*s,z,.52*s,.5*s,.34*s,ry);
   put(parts.head,i,x,y+1.22*s,z,.5*s,.48*s,.48*s,ry);
   put(parts.hair,i,wx(0,-.04),y+1.36*s,wz(0,-.04),.52*s,.3*s,.5*s,ry);
   const wave=cheer?2.6+Math.sin(now*14+i)*.35:near?(i%2?2.4+Math.sin(now*8)*.5:.2):.15;
   put(parts.armL,i,wx(-.31*s,0),y+.94*s,wz(-.31*s,0),.13*s,.46*s,.13*s,ry,0,-(cheer?wave:.15));
   put(parts.armR,i,wx(.31*s,0),y+.94*s,wz(.31*s,0),.13*s,.46*s,.13*s,ry,0,wave);
  });
  for(const m of Object.values(parts))m.instanceMatrix.needsUpdate=true;
 }
 return {state,update};
}

// ---------- effects ----------
function makeFx(scene){
 const N=420,geo=new T.BoxGeometry(.16,.16,.16),m=new T.MeshStandardMaterial({roughness:.5});
 const inst=new T.InstancedMesh(geo,m,N);inst.frustumCulled=false;scene.add(inst);
 const parts=[];for(let i=0;i<N;i++){parts.push({t:9,x:0,y:-9,z:0,vx:0,vy:0,vz:0,r:0,s:1,g:9,life:3});inst.setColorAt(i,C.set('#fff'))}
 let ptr=0;
 const glow=glowTex(),sprites=[];
 for(let i=0;i<30;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sp.visible=false;scene.add(sp);sprites.push({sp,t:9,life:.6,x:0,y:0,z:0,s:1})}
 let sptr=0;
 const rings=[];for(let i=0;i<8;i++){const r=new T.Mesh(new T.RingGeometry(.86,1,56),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));r.rotation.x=-Math.PI/2;r.renderOrder=3;scene.add(r);rings.push({r,t:9,life:.5,max:5})}
 let rptr=0;
 function burst(x,y,z,n,spread=3,up=7,palette=['#ff4a5f','#ffd84a','#4ad8ff','#7dff8a','#ff8af0','#ffffff'],opts={}){
  for(let i=0;i<n;i++){const p=parts[ptr],k=ptr;ptr=(ptr+1)%N;p.t=0;p.x=x+(opts.jx||0)*(Math.random()-.5);p.y=y;p.z=z+(opts.jz||0)*(Math.random()-.5);const a=Math.random()*6.28,r=Math.random()*spread;p.vx=Math.cos(a)*r+(opts.vx||0);p.vz=Math.sin(a)*r+(opts.vz||0);p.vy=up*(.6+Math.random()*.6);p.r=Math.random()*6;p.s=(opts.size||1)*(.7+Math.random()*.8);p.g=opts.g??14;p.life=opts.life||2.4;inst.setColorAt(k,C.set(palette[i%palette.length]))}
  inst.instanceColor.needsUpdate=true;
 }
 function flash(x,y,z,s=2,life=.5,col='#fff3b0'){const f=sprites[sptr];sptr=(sptr+1)%sprites.length;f.t=0;f.life=life;f.x=x;f.y=y;f.z=z;f.s=s;f.sp.material.color.set(col)}
 function ring(x,z,max,col='#ffffff',life=.5){const r=rings[rptr];rptr=(rptr+1)%rings.length;r.t=0;r.life=life;r.max=max;r.r.position.set(x,.2,z);r.r.material.color.set(col)}
 const o=new T.Object3D();
 function step(dt){
  for(let i=0;i<N;i++){const p=parts[i];if(p.t>p.life){if(p.t<90){p.t=99;o.position.set(0,-50,0);o.scale.setScalar(0);o.updateMatrix();inst.setMatrixAt(i,o.matrix)}continue}
   p.t+=dt;p.vy-=p.g*dt;p.vx*=.985;p.vz*=.985;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.08){p.y=.08;p.vx*=.6;p.vz*=.6;p.vy=0}
   o.position.set(p.x,p.y,p.z);o.rotation.set(p.r+p.t*7,p.t*5,p.r);o.scale.setScalar(p.s*(p.t>p.life-.5?Math.max(0,(p.life-p.t)/.5):1));o.updateMatrix();inst.setMatrixAt(i,o.matrix)}
  inst.instanceMatrix.needsUpdate=true;
  for(const f of sprites){f.t+=dt;f.sp.visible=f.t<f.life;if(!f.sp.visible)continue;const k=f.t/f.life;f.sp.position.set(f.x,f.y+k*.6,f.z);f.sp.scale.setScalar(f.s*(.6+k*.8));f.sp.material.opacity=1-k}
  for(const r of rings){r.t+=dt;const k=r.t/r.life;r.r.visible=k<1;if(k<1){r.r.scale.setScalar(.3+k*r.max);r.r.material.opacity=(1-k)*.9}}
 }
 return {burst,flash,ring,step};
}

const torG=new T.TorusGeometry(.3,.035,6,16,Math.PI);
function makeCan(scene,col){
 const g=new T.Group();scene.add(g);const B=new Baker();
 B.add(cylG,'#f4f6fa',0,.42,0,.62,.62,.62);B.add(cylG,col,0,.42,0,.64,.26,.64);B.add(cylG,col,0,.76,0,.66,.08,.66);B.add(torG,'#5a6270',0,.76,0);B.add(ballG,col,.2,.68,.29,.12,.2,.1);
 const body=B.build(vcol);body.castShadow=true;g.add(body);
 const glowR=new T.Mesh(new T.RingGeometry(.5,.72,32),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.6,depthWrite:false}));glowR.rotation.x=-Math.PI/2;glowR.position.y=.08;glowR.renderOrder=3;g.add(glowR);
 return {g,glowR};
}
function makeTruck(scene){
 const g=new T.Group();scene.add(g);g.visible=false;
 mesh(g,rbox,'#f2f6fb',0,1.05,-1.6,2.1,1.5,1.6).castShadow=true;
 mesh(g,boxG,'#2f4c63',0,1.35,-2.42,1.8,.6,.04);
 mesh(g,rbox,'#4ab3e8',0,.95,.6,2.2,1.6,3.2).castShadow=true;
 mesh(g,boxG,'#ffffff',0,.95,.6,2.24,.3,2.6);
 mesh(g,boxG,'#3b3f4a',0,.45,.1,2.2,.3,5.2);
 for(const s of [-1,1])for(const z of [-1.6,1.4]){const w=mesh(g,cylG,'#232a33',s*1.05,.42,z,.8,.3,.8);w.rotation.z=Math.PI/2}
 mesh(g,boxG,'#8a9aa8',0,.5,2.35,2.4,.12,.18);
 const lamp=mesh(g,boxG,new T.MeshBasicMaterial({color:'#ffb000'}),0,1.85,-1.6,.5,.14,.3);
 return {g,lamp};
}
function signTex(text){return tex(256,128,(g)=>{g.fillStyle='#ffffff';g.beginPath();g.roundRect(6,10,244,108,30);g.fill();g.fillStyle='#3a4a5a';
 // padlock
 g.fillRect(34,58,46,38);g.lineWidth=9;g.strokeStyle='#3a4a5a';g.beginPath();g.arc(57,58,15,Math.PI,0);g.stroke();g.fillStyle='#ffffff';g.fillRect(54,70,6,14);
 g.fillStyle='#3a4a5a';g.font='900 54px Arial,"Microsoft YaHei"';g.textAlign='left';g.textBaseline='middle';g.fillText(text,96,66)})}

function shopTex(){return tex(256,256,(g)=>{
 g.fillStyle='#ffffff';g.beginPath();g.arc(128,128,118,0,7);g.fill();g.lineWidth=10;g.strokeStyle='#2fd39a';g.stroke();
 g.fillStyle='#ffffff';g.strokeStyle='#22304a';g.lineWidth=9;g.beginPath();g.moveTo(66,86);g.lineTo(190,86);g.lineTo(174,196);g.quadraticCurveTo(128,214,82,196);g.closePath();g.fill();g.stroke();
 g.fillStyle='#ff4f86';g.beginPath();g.moveTo(71,118);g.lineTo(185,118);g.lineTo(178,160);g.quadraticCurveTo(128,176,78,160);g.closePath();g.fill();
 g.beginPath();g.ellipse(128,86,62,14,0,0,7);g.fillStyle='#ff4f86';g.fill();g.stroke();
 g.beginPath();g.moveTo(70,86);g.quadraticCurveTo(128,10,186,86);g.stroke();
 g.fillStyle='#2fd39a';g.beginPath();g.arc(192,66,34,0,7);g.fill();g.fillStyle='#ffffff';g.fillRect(176,61,32,10);g.fillRect(187,50,10,32)})}
// Chick helpers pushing little rollers.
function makeChick(scene){
 const g=new T.Group();scene.add(g);g.visible=false;
 const drumMat=new T.MeshStandardMaterial({roughness:.45,color:'#ffffff'});
 const drum=mesh(g,new T.CylinderGeometry(.2,.2,1,18),drumMat,0,.22,0);drum.rotation.z=Math.PI/2;drum.castShadow=true;
 const bar=mesh(g,boxG,'#e5484d',0,.45,.2,.08,.08,.5);bar.rotation.x=.6;
 const body=new T.Group();body.position.z=.75;g.add(body);
 mesh(body,ballG,'#ffd93d',0,.42,0,.62,.58,.66).castShadow=true;mesh(body,ballG,'#ffd93d',0,.82,-.05,.44,.42,.44).castShadow=true;
 const beak=mesh(body,coneG,'#ff8a3d',0,.8,-.3,.12,.16,.12);beak.rotation.x=-Math.PI/2;
 for(const s of [-1,1]){mesh(body,ballG,'#22304a',s*.1,.9,-.22,.06,.07,.04);mesh(body,ballG,'#ffb36b',s*.12,.06,0,.14,.06,.2);mesh(body,ballG,'#ffc94d',s*.3,.48,.02,.12,.26,.3)}
 mesh(body,ballG,'#ff6b8b',0,1.04,-.02,.14,.12,.14);
 return {g,drum,drumMat,body};
}

// ---------- seasons ----------
const SEASON_LOOK=[
 {top:'#4fa9ff',hor:'#d6efff',grass:'#9fd88a',crowns:['#ffb3cf','#ffc8dc','#ff9fc2','#ffe0ec'],fall:['#ffc0d8','#ffd6e6','#ffffff'],fallN:180},
 {top:'#2f8fff',hor:'#bfe6ff',grass:'#6fc85a',crowns:['#3fae5a','#4fbf4a','#2f9a52','#6bcf4a'],fall:[],fallN:0},
 {top:'#6f9fd8',hor:'#ffe2b8',grass:'#cdb36a',crowns:['#ff9a3d','#f2c94c','#e8574a','#ffb347'],fall:['#f28c28','#e8574a','#f2c94c','#c96a2a'],fallN:150},
 {top:'#8fb4dc',hor:'#eef4fb',grass:'#eef3f8',crowns:['#f4f8ff','#e6eef8','#ffffff','#dfe9f5'],fall:['#ffffff','#f4f8ff'],fallN:260}];
function buildSeasonProps(kind){
 const out=[0,1,2].map(()=>new Baker());
 for(const o of seasonObstacles){const B=out[o.d],x=o.x,z=o.z;
  if(o.kind==='parasol'){B.add(cylB,'#f2e2b8',x,0,z,2.2,.1,2.2);B.add(cylB,'#f4f4f4',x,0,z,.1,2.5,.1);B.add(coneG,['#ff5a6e','#4fc3ff','#ffcf3a'][Math.abs(Math.round(x))%3],x,2.05,z,2.6,.75,2.6);B.add(ballG,'#ffffff',x,2.85,z,.18,.18,.18);
   B.add(cylB,'#ffffff',x+.6,0,z+.3,.7,.65,.7);B.add(ballG,'#ff8fd8',x-.55,.28,z+.45,.5,.5,.5);B.add(ballG,'#ffffff',x-.55,.28,z+.45,.52,.12,.52)}
  if(o.kind==='pumpkin'){B.add(boxB,'#e8c66a',x+.35,0,z-.3,1.1,.7,.8,.3);for(const [dx,dz,sc] of [[-.25,.2,1],[.5,.45,.6],[-.6,-.4,.55]]){B.add(ballG,'#f28c28',x+dx,.38*sc,z+dz,1.05*sc,.78*sc,1.05*sc);B.add(cylB,'#4f8a3a',x+dx,.7*sc,z+dz,.1,.2*sc+.05,.1)}
   for(let k=0;k<6;k++){const a=k*1.05;B.add(ballG,['#e8574a','#f2c94c','#c96a2a'][k%3],x+Math.cos(a)*.95,.09,z+Math.sin(a)*.95,.38,.05,.28,a)}}
  if(o.kind==='snowman'){B.add(ballG,'#ffffff',x,.5,z,1.05,1,1.05);B.add(ballG,'#ffffff',x,1.25,z,.78,.74,.78);B.add(ballG,'#ffffff',x,1.85,z,.56,.54,.56);
   B.add(cylB,'#2a2a34',x,2.06,z,.62,.06,.62);B.add(cylB,'#2a2a34',x,2.1,z,.38,.42,.38);B.add(coneG,'#ff8a3d',x,1.85,z+.27,.1,.32,.1,0,Math.PI/2);
   B.add(cylB,'#e8293f',x,1.52,z,.66,.14,.66);for(const sx of [-1,1])B.add(cylB,'#6a4a32',x+sx*.38,1.3,z,.05,.7,.05,0,0,sx*-1.1);for(const sx of [-1,1])B.add(ballG,'#1e1e26',x+sx*.1,1.92,z+.25,.07,.07,.05)}
 }
 return out.map(B=>{const m=B.build(vcol);m.castShadow=true;m.receiveShadow=true;return m});
}

// ---------- the view ----------
export function makeView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(1.75,devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.09;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.4,520);
 // Sky dome: overcast grey until the town gets its colour back.
 const skyU={top:{value:new T.Color('#9fb3c4')},hor:{value:new T.Color('#dde3e6')}};
 const sky=new T.Mesh(new T.SphereGeometry(480,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,
  vertexShader:'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top;uniform vec3 hor;varying vec3 vp;void main(){float k=smoothstep(-.05,.55,vp.y);gl_FragColor=vec4(mix(hor,top,k),1.);}'}));
 scene.add(sky);
 scene.fog=new T.Fog('#dde3e6',70,200);
 const hemi=new T.HemisphereLight('#d6ecff','#e8d6b6',1.45);scene.add(hemi);
 const sun=new T.DirectionalLight('#fff0d6',2.3);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:150});sun.shadow.bias=-.0012;sun.shadow.normalBias=.09;scene.add(sun,sun.target);
 const rim=new T.DirectionalLight('#a9cbff',.55);scene.add(rim,rim.target);
 const town=buildTown(scene),paint=buildPaint(scene),player=makePlayer(scene),hood=makeNeighbours(scene),fx=makeFx(scene);
 // Lamp glow points (one draw call).
 const glowGeo=new T.BufferGeometry(),gp=[],gc=[];for(const o of town.lampOwners){gp.push(o.lamp.x,3.95,o.lamp.z);gc.push(0,0,0)}
 glowGeo.setAttribute('position',new T.Float32BufferAttribute(gp,3));glowGeo.setAttribute('color',new T.Float32BufferAttribute(gc,3));
 const glowPts=new T.Points(glowGeo,new T.PointsMaterial({size:3.4,map:glowTex(),vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,sizeAttenuation:true}));glowPts.frustumCulled=false;scene.add(glowPts);
 // Cans, pads, truck, gates, guide arrow, preview disc.
 const cans=[];for(let i=0;i<14;i++){const c=makeCan(scene,['#ff4f86','#4fc3ff','#ffcf3a','#5fdc8f','#a46bff','#ff9f43'][i%6]);c.g.visible=false;cans.push(c)}
 const pads=stations.map(st=>{const g=new T.Group();g.position.set(st.x,0,st.z);scene.add(g);
  const disc=new T.Mesh(new T.CircleGeometry(st.r,40),new T.MeshBasicMaterial({color:'#7dffcf',transparent:true,opacity:.35,depthWrite:false}));disc.rotation.x=-Math.PI/2;disc.position.y=.12;disc.renderOrder=3;g.add(disc);
  const ring=new T.Mesh(new T.RingGeometry(st.r-.18,st.r,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.9,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.13;ring.renderOrder=3;g.add(ring);
  const beam=new T.Mesh(new T.CylinderGeometry(st.r*.75,st.r,11,24,1,true),new T.MeshBasicMaterial({color:'#7dffcf',transparent:true,opacity:.26,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));beam.position.y=5.5;g.add(beam);
  // A big floating bucket sign over the shop: you can see it from down the street.
  const sign=new T.Sprite(new T.SpriteMaterial({map:shopTex(),transparent:true,depthWrite:false}));sign.position.set((st.kx-st.x)*.5,6.2,(st.kz-st.z)*.5);sign.scale.set(3.6,3.6,1);sign.renderOrder=4;g.add(sign);
  return {g,disc,ring,beam,sign}});
 const truck=makeTruck(scene);
 // Cloud gates in front of locked districts: fence + a bank of cloud, merged into one mesh each.
 const gateViews=gates.map(gt=>{const g=new T.Group();g.position.set(0,0,gt.z-2);scene.add(g);const B=new Baker();
  for(let x=-38;x<=38;x+=2.4){B.add(boxB,'#f2f2f2',x,0,0,.14,1.4,.14);B.add(boxG,(Math.round(x/2.4)%2)?'#ff8a3d':'#ffffff',x+1.2,1.05,0,2.3,.32,.1)}
  for(let i=0;i<34;i++)B.add(ico1,'#ffffff',-40+i*2.45+(i%3)*.6,2+(i%4)*1.6,-3-(i%3)*2.4,6+(i%5),4.8+(i%3),5);
  for(let i=0;i<18;i++)B.add(ico1,'#f4f7fb',-38+i*4.5,7+(i%3)*2,-8-(i%2)*3,8,6,7);
  const cloud=B.build(new T.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0,flatShading:true,emissive:'#dfe8f2',emissiveIntensity:.45}));g.add(cloud);
  const sign=new T.Sprite(new T.SpriteMaterial({map:signTex('Lv'+DISTRICTS[gt.d].lv),transparent:true,depthWrite:false}));sign.position.set(0,2.4,2.2);sign.scale.set(4,2,1);g.add(sign);
  return {g,cloud,sign,d:gt.d,open:0}});
 const chevTex=tex(128,128,(g)=>{g.lineCap='round';g.lineJoin='round';g.strokeStyle='#ffffff';g.lineWidth=26;g.beginPath();g.moveTo(26,92);g.lineTo(64,46);g.lineTo(102,92);g.stroke()});
 const guide=new T.Mesh(new T.PlaneGeometry(1.7,1.7),new T.MeshBasicMaterial({map:chevTex,transparent:true,depthWrite:false,color:'#ffffff'}));guide.rotation.order='YXZ';guide.renderOrder=3;scene.add(guide);
 const preview=new T.Mesh(new T.CircleGeometry(2.6,48),new T.MeshStandardMaterial({roughness:.4,transparent:true}));preview.rotation.x=-Math.PI/2;preview.visible=false;preview.renderOrder=3;scene.add(preview);
 const shadowBlob=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:'#000000',transparent:true,opacity:.0,depthWrite:false}));shadowBlob.rotation.x=-Math.PI/2;scene.add(shadowBlob);

 // Falling petals / leaves / snow around the camera.
 const AMB=260,ambGeo=new T.BufferGeometry(),ambP=new Float32Array(AMB*3),ambC=new Float32Array(AMB*3),ambS=[];
 for(let i=0;i<AMB;i++){ambS.push({x:(Math.random()-.5)*44,y:Math.random()*16,z:(Math.random()-.5)*44,v:.8+Math.random()*1.2,ph:Math.random()*6.28})}
 ambGeo.setAttribute('position',new T.BufferAttribute(ambP,3));ambGeo.setAttribute('color',new T.BufferAttribute(ambC,3));
 const amb=new T.Points(ambGeo,new T.PointsMaterial({size:.34,map:glowTex(),vertexColors:true,transparent:true,depthWrite:false,sizeAttenuation:true}));amb.frustumCulled=false;scene.add(amb);
 let seasonKind=0,seasonMeshes=[];
 function stepAmbient(dt,now,c){const L=SEASON_LOOK[seasonKind];amb.visible=L.fallN>0&&mode!=='wardrobe';if(!amb.visible)return;
  const snow=seasonKind===3;amb.material.size=snow?.3:.42;
  for(let i=0;i<AMB;i++){const p=ambS[i];if(i>=L.fallN){ambP[i*3+1]=-99;continue}
   p.y-=p.v*dt*(snow?1:.7);p.x+=Math.sin(now*1.3+p.ph)*dt*(snow?.3:1.1);
   if(p.y<0){p.y=14+Math.random()*3;p.x=(Math.random()-.5)*44;p.z=(Math.random()-.5)*44}
   ambP[i*3]=c.x+p.x;ambP[i*3+1]=p.y;ambP[i*3+2]=c.z+p.z-6}
  ambGeo.attributes.position.needsUpdate=true}
 function setSeason(kind){
  seasonKind=kind;const L=SEASON_LOOK[kind];
  for(let i=0;i<AMB;i++){C.set(L.fall.length?L.fall[i%L.fall.length]:'#ffffff');ambC[i*3]=C.r;ambC[i*3+1]=C.g;ambC[i*3+2]=C.b}ambGeo.attributes.color.needsUpdate=true;
  town.grass.material.color.set(L.grass);
  // Winter roads: pale, a little icy and shiny.
  town.grounds.forEach((g,d)=>{g.material.color.set(DISTRICTS[d].road).lerp(C2.set('#d4e2ef'),kind===3?(d===2?.25:.45):0);g.material.roughness=kind===3?.32:.8});
  town.crowns.forEach((it,i)=>{it.live.set(L.crowns[i%L.crowns.length]);it.gray.set(grayOf(L.crowns[i%L.crowns.length]))});
  town.roofs.forEach(it=>{it.live.copy(kind===3?C.set('#f6f9ff'):it.roof);it.gray.set(kind===3?'#e3e8ee':grayOf('#'+it.roof.getHexString()))});
  for(const o of town.owners)if(o.items.some(it=>it.t===town.tints.crown||it.t===town.tints.roof))setOwnerColor(o);
  for(const m of seasonMeshes){scene.remove(m);m.geometry.dispose()}
  seasonMeshes=buildSeasonProps(kind);seasonMeshes.forEach((m,d)=>{m.visible=d<Math.max(1,open);scene.add(m)});
 }
 const chicks=[makeChick(scene),makeChick(scene)];
 function updateHelpers(s,dt,now,color){chicks.forEach((c,i)=>{const h=s.helpers[i];c.g.visible=!!h;if(!h)return;if(h.hop){h.hop=0;fx.flash(h.x,.8,h.z,2.4,.5,'#fff3b0');fx.burst(h.x,.6,h.z,10,1.5,3,['#ffd93d','#ffffff'])}
  c.g.position.set(h.x,0,h.z);c.g.rotation.y=-h.h;c.drum.scale.y=h.eL+h.eR;c.drum.position.x=(h.eR-h.eL)/2;c.drum.rotation.x=-h.spin;c.drumMat.color.set(color);
  c.body.position.y=h.moving>.5?Math.abs(Math.sin(now*14+i))*.08:0;c.body.rotation.z=h.moving>.5?Math.sin(now*14+i)*.08:0})}
 let mode='title',aspect=1,shake=0,snapCam=true,zoom=1,camT=new T.Vector3(),camPos=new T.Vector3(),open=-1,nowT=0,push=0;
 const look=new T.Vector3(),v3=new T.Vector3();
 function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=h/w>1.3?52:46;cam.updateProjectionMatrix();aspect=w/h}
 new ResizeObserver(size).observe(canvas);size();

 // Region colour animation.
 const alive=new Set(),ownersDirty=new Set();
 function setOwnerMatrices(o){const f=o.f*o.sink*(1+o.bounce)*o.shown;for(const it of o.items){if(f===1)M4.copy(it.base);else{M4.makeScale(1,f,1).multiply(it.base);if(f<.001)M4.makeScale(0,0,0)}it.t.mesh.setMatrixAt(it.i,M4);it.t.mesh.instanceMatrix.needsUpdate=true}}
 function setOwnerColor(o){for(const it of o.items){C.copy(it.gray).lerp(it.live,o.k);it.t.mesh.setColorAt(it.i,C);it.t.mesh.instanceColor.needsUpdate=true}}
 function regionAlive(r,instant=false,ox,oz,restyle=false){
  for(const o of town.byRegion[r]){
   if(instant){o.k=1;o.kTarget=1;setOwnerColor(o);continue}
   o.kTarget=1;o.delay=nowT+(ox==null?0:Math.hypot(o.x-ox,o.z-oz)/26);o.anim=true;o.restyle=restyle;alive.add(o);
  }
  hood.state.forEach(st=>{if(st.r.region!==r)return;if(instant){st.on=true;st.t0=-9;return}if(!st.on||restyle){if(!st.on)st.t0=nowT+(st.r.door?Math.random()*.3:0);st.on=true}st.cheer=nowT+3.2})
 }
 function regionGrey(r){for(const o of town.byRegion[r]){o.k=0;o.kTarget=0;setOwnerColor(o)}hood.state.forEach(st=>{if(st.r.region===r)st.on=false})}
 function loadWorld(w){
  paint.load(w);
  regions.forEach((r,i)=>{if(r.kind==='link')return;if(w.done[i])regionAlive(i,true);else regionGrey(i)});
  for(const o of town.owners)if(o.door){o.door.open=o.k>0?1:0;doorMatrix(o)}
 }
 function doorMatrix(o){const d=o.door,a=d.open*1.35*(d.out>0?-1:1);
  // hinge on the door's left edge
  E.set(0,a,0);Q.setFromEuler(E);const hx=d.hinge,cx=Math.cos(a)*d.dw/2,cz=-Math.sin(a)*d.dw/2;
  M4.compose(V3.set(hx+cx,0,d.fz+d.out*.04+cz),Q,S3.set(d.dw,d.dh,.12));d.it.base.copy(M4);d.it.t.mesh.setMatrixAt(d.it.i,M4);d.it.t.mesh.instanceMatrix.needsUpdate=true}
 // Districts: hidden behind the cloud gate until unlocked; rise when they open.
 function setOpen(n,animate){
  if(n===open)return;const prev=open;open=n;
  town.statics.forEach((list,d)=>list.forEach(m=>m.visible=d<n));seasonMeshes.forEach((m,d)=>m.visible=d<n);
  town.byDistrict.forEach((list,d)=>list.forEach(o=>{const show=d<n;if(animate&&show&&d>=prev&&prev>=0){o.shown=0;o.rise=nowT+.6+Math.abs(o.z+DZ*d)/40;alive.add(o)}else{o.shown=show?1:0;setOwnerMatrices(o)}}));
  hood.state.forEach(st=>{if(st.r.d>=n)st.on=false});
  gateViews.forEach(g=>{if(g.d<n){if(animate&&g.d>=prev&&prev>=0){g.opening=nowT}else g.g.visible=false}else{g.g.visible=true;g.opening=0;g.cloud.scale.set(1,1,1);g.cloud.position.y=0;g.sign.material.opacity=1}});
  for(const ch of paint.chunks)ch.plane.visible=ch.d<n;
 }
 const buildingNear=town.bviews;
 function sinkBuildings(px,pz,dt,pitch){
  const t=Math.tan(pitch);
  for(const o of buildingNear){const b=o.b;let want=1;
   if(mode!=='wardrobe'&&b.z>pz&&b.z-b.dep/2<pz+16&&Math.abs(b.x-px)<b.w/2+3.2){const s=Math.max(.3,b.z-b.dep/2-pz),ray=1+s*t,top=b.h+(b.kind==='house'?2.1:1.3);if(top>ray-.6)want=Math.max(.14,(ray-1.4)/top)}
   if(Math.abs(o.sink-want)>.002){o.sink+=(want-o.sink)*Math.min(1,dt*7);if(Math.abs(o.sink-want)<.004)o.sink=want;ownersDirty.add(o)}}
 }
 const prevTex=new Map();
 function setPreview(pat,color,x,z,on){preview.visible=on;if(!on)return;preview.position.set(x,.08,z);const key=pat+color;let t=prevTex.get(key);
  if(!t){const c=tile(PATTERNS[pat].id,color);t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(5.2*PX/c.width);prevTex.set(key,t)}
  if(preview.material.map!==t){preview.material.map=t;preview.material.needsUpdate=true}}
 let drumKey='',lastColor='#ff6b8b';
 // Paint strokes and washes from the rules.
 function ingest(s){
  if(s.strokes.length){for(const st of s.strokes)paint.stroke(st.q,st.pat);s.strokes.length=0}
  if(s.washes.length){paint.wash(s.washes);s.washes.length=0}
 }
 function draw(s,dt,now,beat){
  nowT=now;if(!aspect)size();
  setOpen(s.open,true);
  fx.step(dt);
  ingest(s);paint.upload();
  // Region colour waves, bounces and district rises.
  for(const o of alive){
   let busy=false;
   if(o.anim){const k=Math.max(0,Math.min(1,(now-o.delay)/.55));if(now>=o.delay){o.k=Math.max(o.k,k);setOwnerColor(o);o.bounce=Math.sin(k*Math.PI)*.12*(1-k*.5);ownersDirty.add(o);if(o.door&&o.door.open<1){o.door.open=Math.min(1,k);doorMatrix(o)}}if(k<1)busy=true;else{o.anim=false;o.bounce=0;ownersDirty.add(o)}}
   if(o.rise){const k=Math.max(0,Math.min(1,(now-o.rise)/.7));o.shown=k<1?k*k*(3-2*k)*(1+Math.sin(k*Math.PI)*.15):1;ownersDirty.add(o);if(k<1)busy=true;else o.rise=0}
   if(!busy)alive.delete(o);
  }
  // Painter.
  const R=s.region>=0?regions[s.region]:null,color=R&&R.kind!=='link'?R.color:lastColor;lastColor=color;
  const k=drumKey!==s.pat+color;if(k){player.setDrum(s.pat,color);drumKey=s.pat+color}
  player.g.position.set(s.x,0,s.z);player.g.rotation.y=-s.heading;
  player.drum.rotation.x=-s.spin;
  player.pose(dt,s.moving>.5&&!s.over,s.width,s.paint/s.max,s.pat,PATTERNS[s.pat].id==='star'?'#3b3f8a':PATTERNS[s.pat].id==='rainbow'?['#ff5a6e','#ffd93d','#4cc9f0'][Math.floor(now*2)%3]:color,s.gear,now,mode,s.eL,s.eR);
  updateHelpers(s,dt,now,color);
  // Paint flecks off the drum, sparkles from flying shoes.
  if(s.moving>1&&!s.over&&Math.random()<dt*14){const fxs=Math.sin(s.heading),fzs=-Math.cos(s.heading),side=-s.eL+Math.random()*(s.eL+s.eR);fx.burst(s.x+Math.cos(s.heading)*side-fxs*.3,.4,s.z+Math.sin(s.heading)*side-fzs*.3,1,.6,2.2,[color,'#ffffff'],{size:.7,life:.8})}
  if(s.gear.speed>=6&&s.moving>1&&Math.random()<dt*20)fx.flash(s.x-Math.sin(s.heading)*2.2,.3,s.z+Math.cos(s.heading)*2.2,.8,.4,'#ffe7a0');
  // Cans.
  cans.forEach((c,i)=>{const sc=s.cans[i];c.g.visible=!!sc&&sc.alive;if(!c.g.visible)return;
   const bob=Math.sin(now*3+i)*.12;c.g.position.set(sc.x,.15+bob+(sc.pull?.6:0),sc.z);c.g.rotation.y=now*1.6+i;c.glowR.material.opacity=.35+.3*Math.sin(now*5+i);
  });
  pads.forEach((p,d)=>{p.g.visible=d<s.open;const used=s.used[d];p.disc.material.color.set(used?'#9aa3ad':'#7dffcf');p.disc.material.opacity=used?.18:.3+.15*Math.sin(now*4);p.beam.visible=!used;p.ring.material.opacity=used?.3:.9;p.sign.visible=!used;p.sign.position.y=6.2+Math.sin(now*2.4+d)*.35;const k=1+.08*Math.sin(now*5);p.sign.scale.set(3.6*k,3.6*k,1)});
  // Truck.
  const tr=s.trucks[0];truck.g.visible=!!tr;
  if(tr){truck.g.position.set(tr.x,0,tr.z);truck.g.rotation.y=-tr.h;truck.lamp.material.color.set(Math.sin(now*10)>0?'#ffb000':'#ff5a00');
   if(tr.spray&&Math.random()<dt*40){const bx=tr.x-Math.sin(tr.h)*2.6,bz=tr.z+Math.cos(tr.h)*2.6;fx.burst(bx,.6,bz,2,1.6,2.5,['#bfe9ff','#ffffff','#8fd3ff'],{size:.55,life:.7,g:9})}}
  // Neighbours, lamps glow.
  hood.update(now,s.x,s.z,dt);
  const gcol=glowGeo.attributes.color;let gi=0;
  for(const o of town.lampOwners){const on=o.k>.5&&o.shown>.5;const l=on?(.55+.12*Math.sin(beat*Math.PI+gi)):0;C.set(o.lamp.d===2?regions[o.lamp.region].color:'#ffd98a');gcol.setXYZ(gi,C.r*l,C.g*l,C.b*l);gi++}
  gcol.needsUpdate=true;
  // Gates.
  gateViews.forEach(g=>{if(!g.g.visible)return;g.sign.position.y=2.4+Math.sin(now*2)*.12;
   if(g.opening){const k=(now-g.opening)/1.6;g.cloud.scale.set(1+k*.3,Math.max(.001,1-k),1+k*.3);g.cloud.position.y=k*3;g.sign.material.opacity=Math.max(0,1-k*2);if(k>1){g.g.visible=false;g.opening=0}}});
  // Low paint: point at the nearest can or unused paint shop.
  let gx=null,gz=null,bd=Infinity;
  if(s.started&&!s.over&&s.paint/s.max<.5){for(const c of s.cans)if(c.alive){const d=Math.hypot(c.x-s.x,c.z-s.z);if(d<bd){bd=d;gx=c.x;gz=c.z}}
   for(let d=0;d<s.open;d++)if(!s.used[d]){const st=stations[d],dd=Math.hypot(st.x-s.x,st.z-s.z)*.55;if(dd<bd){bd=dd;gx=st.x;gz=st.z}}}
  guide.visible=gx!==null&&bd>3;
  if(guide.visible){const a=Math.atan2(gx-s.x,-(gz-s.z));guide.position.set(s.x+Math.sin(a)*(s.width/2+1.6),.25,s.z-Math.cos(a)*(s.width/2+1.6));guide.rotation.set(-Math.PI/2,-a,0);guide.material.opacity=.6+.4*Math.abs(Math.sin(now*5))}
  // Buildings duck out of the camera's way.
  const pitch=mode==='title'?.8:.86;
  sinkBuildings(s.x,s.z,dt,pitch);
  for(const o of ownersDirty)setOwnerMatrices(o);ownersDirty.clear();
  // Night falls as you walk into the night market; the sky gets its colour back as the town does.
  const night=Math.max(0,Math.min(1,(-s.z-118)/22)),bright=Math.min(1,(s.townK||0)*1.6+.15);
  skyU.top.value.set('#9fb3c4').lerp(C2.set(SEASON_LOOK[seasonKind].top),bright).lerp(C2.set('#2a2470'),night);
  skyU.hor.value.set('#dde3e6').lerp(C2.set(SEASON_LOOK[seasonKind].hor),bright).lerp(C2.set('#9a6fc0'),night);
  stepAmbient(dt,now,camT);
  scene.fog.color.copy(skyU.hor.value);
  hemi.intensity=1.45-night*.35;sun.intensity=2.3-night*1.1;hemi.color.set('#d6ecff').lerp(C2.set('#8f7cff'),night);
  // Camera: fixed heading north, a little ahead of the painter; wider roller → a bit further out.
  const fwdX=Math.sin(s.heading),fwdZ=-Math.cos(s.heading),ahead=s.started&&!s.over?2.2:0;
  const tanH=Math.tan(cam.fov*Math.PI/360)*Math.max(.45,Math.min(aspect,1.2));
  let D=Math.max(15,Math.min(32,(6.6+s.width*.5)/tanH))*zoom;
  push+=((s.combo||0)*.035-push)*Math.min(1,dt*2);D*=1-push;
  if(mode==='title')D*=1.08;
  const tx=s.x+fwdX*ahead,tz=s.z+fwdZ*ahead-2.2;
  if(snapCam)camT.set(tx,.8,tz);else camT.lerp(v3.set(tx,.8,tz),1-Math.exp(-dt*3.2));
  let want;
  if(mode==='wardrobe'){want=v3.set(s.x+1.4,3.6,s.z-4.4);look.set(s.x,-.9,s.z+2.6)}
  else{want=v3.set(camT.x,camT.y+Math.sin(pitch)*D,camT.z+Math.cos(pitch)*D);look.copy(camT)}
  if(snapCam)camPos.copy(want);else camPos.lerp(want,1-Math.exp(-dt*(mode==='wardrobe'?4:6)));snapCam=false;
  cam.position.copy(camPos);shake=Math.max(0,shake-dt*2.2);if(shake>0){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake*.6}
  cam.lookAt(look);
  setPreview(s.pat,color,s.x,s.z+1.2,mode==='wardrobe');
  sun.position.set(s.x-30,62,s.z+12);sun.target.position.set(s.x,0,s.z-4);rim.position.set(s.x+10,20,s.z-40);rim.target.position.set(s.x,0,s.z);
  sky.position.copy(cam.position);
  renderer.render(scene,cam);
 }
 function project(x,y,z){v3.set(x,y,z).project(cam);return {x:(v3.x+1)/2*canvas.clientWidth,y:(1-v3.y)/2*canvas.clientHeight,on:v3.z<1&&Math.abs(v3.x)<1.05&&Math.abs(v3.y)<1.05}}
 return {paint,scene,draw,ingest,project,fx,loadWorld,regionAlive,regionGrey,setSeason,
  shake:k=>{shake=Math.max(shake,k)},setMode:m=>{mode=m},snap:()=>{snapCam=true},zoomBy:f=>{zoom=Math.max(.7,Math.min(1.45,zoom*f))},
  cheer(r){hood.state.forEach(st=>{if(st.r.region===r&&st.on)st.cheer=nowT+3})},
  party(d){hood.state.forEach(st=>{if(st.r.d===d&&st.on)st.cheer=nowT+5});for(const o of town.lampOwners)if(o.lamp.d===d){fx.flash(o.lamp.x,3.95,o.lamp.z,5,.8,'#fff0b8')}}};
}

import * as T from 'three';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {BOUND,vRoads,hRoads,ROAD,canal,harbor,bridges,buildings,stages,lamps,trees} from './town.mjs';
import {memberPos,readyStage,angle} from './rules.mjs';
import {makeCrowd,LOOK} from './crowd.mjs';

const mats=new Map();
const mat=(c,o={})=>{const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,roughness:.75,...o}));return mats.get(k)};
const boxG=new T.BoxGeometry(1,1,1),rbox=new RoundedBoxGeometry(1,1,1,2,.12),cylG=new T.CylinderGeometry(.5,.5,1,16),ballG=new T.SphereGeometry(.5,14,10);
function mesh(parent,g,m,x,y,z,sx=1,sy=1,sz=1,ry=0){const o=new T.Mesh(g,typeof m==='string'?mat(m):m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=ry;parent.add(o);return o}
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function glowTex(col){return tex(64,64,(g)=>{const v=g.createRadialGradient(32,32,1,32,32,31);v.addColorStop(0,'#ffffff');v.addColorStop(.25,col);v.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=v;g.fillRect(0,0,64,64)})}

// ---------- static town ----------
function buildTown(scene){
 const W=BOUND*2+8;
 // Sky, distant hills and the sea.
 scene.background=tex(4,512,(g)=>{const v=g.createLinearGradient(0,0,0,512);v.addColorStop(0,'#2b2f6b');v.addColorStop(.42,'#7a5aa6');v.addColorStop(.66,'#f08c7a');v.addColorStop(.8,'#ffc98a');v.addColorStop(1,'#ffd9a0');g.fillStyle=v;g.fillRect(0,0,4,512)});
 scene.fog=new T.Fog('#c98a8f',70,190);
 mesh(scene,boxG,mat('#2c6f8a',{roughness:.3,metalness:.1}),0,-.6,-150,600,1,200);
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2,r=150+(i%3)*18;const h=mesh(scene,new T.ConeGeometry(30+(i%4)*8,26+(i%5)*9,5),mat(['#5a4a7c','#6b5688','#4f4572'][i%3],{flatShading:true}),Math.cos(a)*r,8,Math.sin(a)*r+30);h.rotation.y=i}
 // Land, plazas, roads.
 mesh(scene,boxG,'#d8c39b',0,-.25,(harbor+BOUND+6)/2,W,.5,BOUND+6-harbor);
 for(const s of stages){const d=mesh(scene,new T.CylinderGeometry(s.r+3.4,s.r+3.4,.06,48),'#ecdcb8',s.x,.02,s.z);d.receiveShadow=true}
 for(const x of vRoads){const ped=x===0;const r=mesh(scene,boxG,ped?'#c78466':'#4b5163',x,.04,(harbor+BOUND)/2,ROAD*2,.06,BOUND-harbor);r.receiveShadow=true;
  if(!ped)for(let z=harbor+3;z<BOUND;z+=6)if(!hRoads.some(h=>Math.abs(h-z)<ROAD+1))mesh(scene,boxG,'#f2e2a6',x,.08,z,.18,.02,2.6);
  else for(let z=harbor+2;z<BOUND;z+=2.2)mesh(scene,boxG,'#b56f53',0,.075,z,ROAD*2-.6,.02,.12)}
 for(const z of hRoads){const r=mesh(scene,boxG,'#4b5163',0,.05,z,BOUND*2,.06,ROAD*2);r.receiveShadow=true;
  for(let x=-BOUND+3;x<BOUND;x+=6)if(!vRoads.some(v=>Math.abs(v-x)<ROAD+1))mesh(scene,boxG,'#f2e2a6',x,.09,z,2.6,.02,.18);
  for(const v of vRoads)for(const side of [-1,1])for(let k=-2;k<=2;k++)mesh(scene,boxG,'#efe9d6',v+k*1.4,.09,z+side*(ROAD+1.3),.7,.02,2)}
 // Canal with stone banks, harbour edge and the three bridges.
 mesh(scene,boxG,mat('#2f8ea0',{roughness:.25,metalness:.15}),0,-.15,(canal.z0+canal.z1)/2,W,.1,canal.z1-canal.z0);
 for(const z of [canal.z0,canal.z1])mesh(scene,boxG,'#a79c8c',0,.1,z,W,.3,.5);
 mesh(scene,boxG,'#8a6b4c',0,.1,harbor+.6,W,.3,1.4);
 for(let x=-56;x<=56;x+=8)mesh(scene,cylG,'#6f5238',x,.3,harbor+.6,.35,1.1,.35);
 const barriers=[];
 for(const b of bridges){
  mesh(scene,boxG,'#9b7650',b.x,.18,(canal.z0+canal.z1)/2,b.w+.4,.2,canal.z1-canal.z0+1.2);
  for(const s of [-1,1]){mesh(scene,boxG,'#d64c3c',b.x+s*(b.w/2+.1),.7,-16,.25,.9,canal.z1-canal.z0+1.2);for(const z of [canal.z0-.4,canal.z1+.4])mesh(scene,ballG,'#ffb84a',b.x+s*(b.w/2+.1),1.25,z,.35,.35,.35)}
  const g=new T.Group();g.position.set(b.x,0,-16);scene.add(g);
  for(const s of [-1,1])mesh(g,boxG,'#e9e3d3',s*(b.w/2-.4),.6,0,.3,1.2,.3);
  const bar=new T.Group();bar.position.set(-b.w/2+.4,1.05,0);g.add(bar);
  for(let i=0;i<8;i++)mesh(bar,boxG,i%2?'#ffffff':'#e5312b',(i+.5)*(b.w-.8)/8,0,0,(b.w-.8)/8,.22,.18);
  const sign=new T.Sprite(new T.SpriteMaterial({map:tex(256,128,(g2)=>{g2.fillStyle='#e5312b';g2.beginPath();g2.roundRect(8,8,240,112,26);g2.fill();g2.fillStyle='#fff';g2.font='900 58px Arial,"Microsoft YaHei"';g2.textAlign='center';g2.textBaseline='middle';g2.fillText('🔒 Lv3',128,66)}),transparent:true}));
  sign.position.set(0,2.6,0);sign.scale.set(2.6,1.3,1);g.add(sign);
  barriers.push({g,bar,sign});
 }
 // Buildings: body with lit windows, roof, awning and a hand-painted sign.
 const win=tex(64,64,(g)=>{g.fillStyle='#ffffff';g.fillRect(0,0,64,64);g.fillStyle='#3b3550';g.fillRect(14,12,36,30);g.fillStyle='#ffd27a';g.fillRect(17,15,30,24);g.fillStyle='#ffffff';g.fillRect(31,15,2,24)});
 win.wrapS=win.wrapT=T.RepeatWrapping;
 const emi=tex(64,64,(g)=>{g.fillStyle='#000';g.fillRect(0,0,64,64);g.fillStyle='#ffb24a';g.fillRect(17,15,30,24)});emi.wrapS=emi.wrapT=T.RepeatWrapping;
 for(const b of buildings){
  const m=new T.MeshStandardMaterial({color:b.color,map:win.clone(),emissiveMap:emi.clone(),emissive:'#ffa84a',emissiveIntensity:.85,roughness:.8});
  for(const t of [m.map,m.emissiveMap]){t.repeat.set(Math.max(1,Math.round(b.w/2.4)),Math.max(1,Math.round(b.h/2.2)));t.needsUpdate=true}
  const body=mesh(scene,boxG,m,b.x,b.h/2,b.z,b.w,b.h,b.d);body.castShadow=true;body.receiveShadow=true;
  mesh(scene,boxG,'#8c7a68',b.x,.45,b.z,b.w+.15,.9,b.d+.15);
  const roof=mesh(scene,boxG,b.roof,b.x,b.h+.25,b.z,b.w+.8,.5,b.d+.8);roof.castShadow=true;
  mesh(scene,boxG,b.roof,b.x,b.h+.7,b.z,b.w-.6,.4,b.d-1.2);
  const fz=b.z+b.face*(b.d/2+.6);
  const aw=mesh(scene,boxG,['#e8574a','#3f9a8a','#f0b53c','#6e7fc8'][Math.abs(Math.round(b.x*3+b.z))%4],b.x,2.55,fz,b.w*.86,.12,1.3);aw.rotation.x=b.face*.25;
  if(b.sign){const t=tex(256,72,(g)=>{g.fillStyle='#7a2a22';g.fillRect(0,0,256,72);g.strokeStyle='#ffd27a';g.lineWidth=4;g.strokeRect(5,5,246,62);g.fillStyle='#ffe7a8';g.font='900 40px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(b.sign,128,38,236)});
   const sg=new T.Mesh(new T.PlaneGeometry(Math.min(b.w*.8,5),1.4),new T.MeshBasicMaterial({map:t}));sg.position.set(b.x,3.5,b.z+b.face*(b.d/2+.03));if(b.face<0)sg.rotation.y=Math.PI;scene.add(sg)}
 }
 // Lantern strings over the pedestrian street, the signature of 老街.
 const lantern=new T.MeshStandardMaterial({color:'#ff4a3a',emissive:'#ff3a1a',emissiveIntensity:1.1,roughness:.5});
 for(let z=-8;z<=58;z+=7){if(hRoads.some(h=>Math.abs(h-z)<5))continue;
  for(let i=0;i<7;i++){const x=-3.6+i*1.2,y=5.4-Math.sin(i/6*Math.PI)*.8;mesh(scene,ballG,lantern,x,y,z,.42,.5,.42)}
  mesh(scene,cylG,'#5a4632',0,5.5,z,.04,7.4,.04).rotation.z=Math.PI/2;
  for(const s of [-1,1])mesh(scene,cylG,'#5a4632',s*4.4,2.8,z,.14,5.6,.14)}
 for(let z=-50;z<=-22;z+=7)for(let i=0;i<7;i++){const x=-3.6+i*1.2,y=5.4-Math.sin(i/6*Math.PI)*.8;mesh(scene,ballG,mat(['#ffcf4a','#4ad8ff','#ff6ad5'][i%3],{emissive:['#a86a00','#0a7a9a','#a0207a'][i%3],emissiveIntensity:1}),x,y,z,.36,.36,.36)}
 // Trees.
 for(const t of trees){mesh(scene,cylG,'#7a5538',t.x,1,t.z,.3,2,.3).castShadow=true;const c=mesh(scene,new T.IcosahedronGeometry(1,0),mat('#4f9a62',{flatShading:true}),t.x,2.7,t.z,1.6,1.4,1.6);c.castShadow=true}
 // Edge hedges so the town has a border.
 for(const s of [-1,1])mesh(scene,boxG,'#5d8f5a',s*(BOUND+.8),.6,(harbor+BOUND)/2,1.2,1.2,BOUND-harbor);
 mesh(scene,boxG,'#5d8f5a',0,.6,BOUND+.8,BOUND*2+2,1.2,1.2);
 // Boats in the harbour.
 for(const [x,z,c] of [[-30,-66,'#e8574a'],[8,-70,'#f2efe4'],[36,-64,'#3f8fd1'],[52,-74,'#f0b53c']]){const b=new T.Group();b.position.set(x,-.1,z);scene.add(b);mesh(b,rbox,c,0,.4,0,2.6,.9,6);mesh(b,boxG,'#f6f1e2',0,1.2,.6,1.6,.9,2);mesh(b,cylG,'#6f5238',0,3,-1,.12,4,.12)}
 return {barriers};
}
function makeStage(scene,s){
 const g=new T.Group();g.position.set(s.x,0,s.z);scene.add(g);
 mesh(g,new T.CylinderGeometry(3.2,3.4,.5,32),'#b84a3c',0,.25,0).receiveShadow=true;
 mesh(g,new T.CylinderGeometry(3.25,3.25,.08,32),'#f7d27a',0,.52,0);
 for(const sx of [-1,1]){const sp=mesh(g,rbox,'#2b2b38',sx*3.9,1,0,1,2,1);sp.castShadow=true;mesh(g,cylG,'#555a70',sx*3.9,1.4,.51,.55,.05,.55).rotation.x=Math.PI/2;mesh(g,cylG,'#555a70',sx*3.9,.6,.51,.4,.05,.4).rotation.x=Math.PI/2}
 const ring=new T.Mesh(new T.RingGeometry(s.r-.35,s.r,64),new T.MeshBasicMaterial({color:'#ffd84a',transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.08;g.add(ring);
 const beam=new T.Mesh(new T.CylinderGeometry(1.4,2.6,22,20,1,true),new T.MeshBasicMaterial({color:'#ffd84a',transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));beam.position.y=11;g.add(beam);
 const label=new T.Sprite(new T.SpriteMaterial({map:tex(256,80,(c)=>{c.fillStyle='#2a1f3acc';c.beginPath();c.roundRect(4,4,248,72,36);c.fill();c.fillStyle='#ffe7a8';c.font='900 38px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s.name,128,42)}),transparent:true,depthWrite:false}));label.position.y=4;label.scale.set(3.6,1.12,1);g.add(label);
 return {g,ring,beam,label,s};
}
function makeLamp(scene,l){
 const g=new T.Group();g.position.set(l.x,0,l.z);scene.add(g);
 mesh(g,cylG,'#3b3a4a',0,1.9,0,.14,3.8,.14);mesh(g,boxG,'#3b3a4a',0,3.85,0,.5,.12,.5);
 const head=mesh(g,cylG,new T.MeshStandardMaterial({color:'#8a7f78',emissive:'#ffcf6a',emissiveIntensity:0,roughness:.4}),0,4.25,0,.5,.7,.5);
 const glow=new T.Sprite(new T.SpriteMaterial({map:glowTex('#ffcf6a'),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));glow.position.y=4.25;glow.scale.setScalar(4);glow.visible=false;g.add(glow);
 const pool=new T.Mesh(new T.CircleGeometry(3,24),new T.MeshBasicMaterial({color:'#ffcf6a',transparent:true,opacity:.0,depthWrite:false,blending:T.AdditiveBlending}));pool.rotation.x=-Math.PI/2;pool.position.y=.1;g.add(pool);
 return {head,glow,pool,lit:false,flash:0};
}
const PAINT=['#e8402f','#3f8fd1','#f3c64b','#5fbf8e','#f2efe4','#9a6fd0'];
function makeCar(scene,c){
 const g=new T.Group(),body=new T.Group();g.add(body);scene.add(g);const p=PAINT[c.color];
 if(c.rush){mesh(body,rbox,p,0,.62,0,2.1,.7,4.3);mesh(body,rbox,'#2a2f3e',0,1.12,.35,1.7,.5,1.9);mesh(body,boxG,'#ffffff',0,1.0,-.6,.5,.03,2.6);mesh(body,boxG,'#ffffff',0,.99,1.6,.5,.03,.9);
  const siren=mesh(body,boxG,new T.MeshBasicMaterial({color:'#ffcf3a'}),0,1.42,.3,.9,.14,.3);body.userData.siren=siren}
 else{mesh(body,rbox,p,0,.8,0,2.0,.8,4.1);mesh(body,rbox,p,0,1.45,.3,1.8,.68,2.2);mesh(body,boxG,'#2f4c63',0,1.48,-.83,1.62,.5,.08)}
 for(const q of [-1,1])for(const z of [-1.35,1.35]){const w=mesh(body,cylG,'#232a33',q*1,.4,z,.74,.3,.74);w.rotation.z=Math.PI/2}
 for(const q of [-1,1]){mesh(body,boxG,new T.MeshBasicMaterial({color:'#fff4c4'}),q*.62,.82,-2.1,.42,.2,.06);mesh(body,boxG,new T.MeshBasicMaterial({color:'#ff4d3d'}),q*.66,.86,2.1,.36,.16,.06)}
 const beam=new T.Mesh(new T.ConeGeometry(2.2,9,16,1,true),new T.MeshBasicMaterial({color:'#fff2c0',transparent:true,opacity:.12,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));beam.rotation.x=Math.PI/2;beam.position.set(0,.6,-6.5);body.add(beam);
 g.traverse(o=>{if(o.isMesh&&o!==beam)o.castShadow=true});
 return {g,body,yaw:Math.atan2(-c.dx,-c.dz)};
}

// ---------- effects ----------
function makeFx(scene){
 const N=260,geo=new T.PlaneGeometry(.22,.12),m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:false});
 const inst=new T.InstancedMesh(geo,m,N);inst.frustumCulled=false;scene.add(inst);inst.count=N;
 const C=new T.Color(),o=new T.Object3D(),parts=[];for(let i=0;i<N;i++){parts.push({t:9,x:0,y:-9,z:0,vx:0,vy:0,vz:0,r:0,s:1});inst.setColorAt(i,C.set('#fff'))}
 let ptr=0;
 const glow=glowTex('#fff3b0'),sprites=[];
 for(let i=0;i<40;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sp.visible=false;scene.add(sp);sprites.push({sp,t:9,life:.6,x:0,y:0,z:0,s:1,grow:1})}
 let sptr=0;
 const rings=[];for(let i=0;i<6;i++){const r=new T.Mesh(new T.RingGeometry(.9,1,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));r.rotation.x=-Math.PI/2;scene.add(r);rings.push({r,t:9,life:.5,max:5})}
 let rptr=0;
 function confetti(x,y,z,n,spread=3,up=7,palette=['#ff4a5f','#ffd84a','#4ad8ff','#7dff8a','#ff8af0','#ffffff']){
  for(let i=0;i<n;i++){const p=parts[ptr];ptr=(ptr+1)%N;p.t=0;p.x=x;p.y=y;p.z=z;const a=Math.random()*6.28,r=Math.random()*spread;p.vx=Math.cos(a)*r;p.vz=Math.sin(a)*r;p.vy=up*(.6+Math.random()*.6);p.r=Math.random()*6;p.s=.8+Math.random()*.8;inst.setColorAt((ptr-1+N)%N,C.set(palette[i%palette.length]))}
  inst.instanceColor.needsUpdate=true;
 }
 function flash(x,y,z,s=2,life=.5,col='#fff3b0'){const f=sprites[sptr];sptr=(sptr+1)%sprites.length;f.t=0;f.life=life;f.x=x;f.y=y;f.z=z;f.s=s;f.sp.material.color.set(col)}
 function ring(x,z,max,col='#ffffff',life=.5){const r=rings[rptr];rptr=(rptr+1)%rings.length;r.t=0;r.life=life;r.max=max;r.r.position.set(x,.15,z);r.r.material.color.set(col)}
 function step(dt){
  for(let i=0;i<N;i++){const p=parts[i];if(p.t>4){o.position.set(0,-50,0);o.updateMatrix();inst.setMatrixAt(i,o.matrix);continue}
   p.t+=dt;p.vy-=9*dt;p.vx*=.985;p.vz*=.985;if(p.vy<-2.2)p.vy=-2.2;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.05){p.y=.05;p.vx=p.vz=0}
   o.position.set(p.x,p.y,p.z);o.rotation.set(p.r+p.t*7,p.t*5,p.r);o.scale.setScalar(p.s*(p.t>3.4?Math.max(0,(4-p.t)/.6):1));o.updateMatrix();inst.setMatrixAt(i,o.matrix)}
  inst.instanceMatrix.needsUpdate=true;
  for(const f of sprites){f.t+=dt;f.sp.visible=f.t<f.life;if(!f.sp.visible)continue;const k=f.t/f.life;f.sp.position.set(f.x,f.y+k*.6,f.z);f.sp.scale.setScalar(f.s*(.6+k*.8));f.sp.material.opacity=1-k}
  for(const r of rings){r.t+=dt;const k=r.t/r.life;r.r.visible=k<1;if(k<1){r.r.scale.setScalar(.2+k*r.max);r.r.material.opacity=(1-k)*.85}}
 }
 return {confetti,flash,ring,step};
}

// ---------- the view ----------
export function makeView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(1.75,devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.3,420);
 scene.add(new T.HemisphereLight('#c4b8ff','#8a6a5a',1.25));
 const sun=new T.DirectionalLight('#ffc48a',2.1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:140});sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;scene.add(sun,sun.target);
 const town=buildTown(scene);
 const stageViews=stages.map(s=>makeStage(scene,s));
 const lampViews=lamps.map(l=>makeLamp(scene,l));
 const crowd=makeCrowd(scene,460),fx=makeFx(scene);
 // Leader spotlight on the ground and the guide chevron.
 const spot=new T.Mesh(new T.CircleGeometry(1.6,40),new T.MeshBasicMaterial({map:glowTex('#fff2b0'),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));spot.rotation.x=-Math.PI/2;scene.add(spot);
 const chevTex=tex(128,128,(g)=>{g.lineCap='round';g.lineJoin='round';g.strokeStyle='#2a1f3a';g.lineWidth=30;g.beginPath();g.moveTo(26,92);g.lineTo(64,46);g.lineTo(102,92);g.stroke();g.strokeStyle='#ffd84a';g.lineWidth=17;g.beginPath();g.moveTo(26,90);g.lineTo(64,44);g.lineTo(102,90);g.stroke()});
 const guide=new T.Mesh(new T.PlaneGeometry(1.8,1.8),new T.MeshBasicMaterial({map:chevTex,transparent:true,depthWrite:false}));guide.rotation.order='YXZ';scene.add(guide);
 const fanRing=new T.Mesh(new T.RingGeometry(.96,1,64),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide}));fanRing.rotation.x=-Math.PI/2;scene.add(fanRing);
 const cars=[];
 let mode='title',pitchNow=.6,camYaw=0,camDist=12,camPos=new T.Vector3(),aspect=1,shake=0,snapCam=true;
 const tmp={},v3=new T.Vector3(),look=new T.Vector3();
 function blocked(x,y,z,e){
  for(let i=1;i<=14;i++){const t=i/15,px=x+(e.x-x)*t,py=y+(e.y-y)*t,pz=z+(e.z-z)*t;
   for(const b of buildings)if(py<b.h+1.2&&Math.abs(px-b.x)<b.w/2+.6&&Math.abs(pz-b.z)<b.d/2+.6)return true
   for(const t of trees)if(py<4.4&&Math.abs(px-t.x)<2&&Math.abs(pz-t.z)<2)return true}
  return false;
 }
 function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=h/w>1.5?56:50;cam.updateProjectionMatrix();aspect=w/h}
 new ResizeObserver(size).observe(canvas);size();
 function syncCars(s){
  if(cars.length!==s.cars.length||cars.some((c,i)=>c.rush!==s.cars[i].rush)){for(const c of cars)scene.remove(c.g);cars.length=0;for(const c of s.cars){const v=makeCar(scene,c);v.rush=c.rush;cars.push(v)}}
 }
 // Dance poses, all keyed to the beat so the whole line moves as one.
 function dancePose(b,i,moving,style){
  const ph=b*Math.PI-i*.22,s1=Math.sin(ph),s2=Math.sin(ph*.5);
  const disco=style==='disco';
  return disco?
   {bob:Math.abs(s1)*.08,sway:s2*.12,lean:0,aR:2.4+.5*s1,eR:.3,aL:.5+.4*Math.max(0,-s1),eL:1.4,legL:moving?Math.sin(b*Math.PI*1.2)*.4:s1*.25,legR:moving?-Math.sin(b*Math.PI*1.2)*.4:-s1*.25,fanTilt:s1*.6}:
   {bob:Math.abs(s1)*.06,sway:s2*.1,lean:.03,aR:1.6+.9*s1,eR:.4+.3*s1,aL:.9-.6*s1,eL:.6,legL:moving?Math.sin(b*Math.PI)*.45:Math.max(0,s1)*.3,legR:moving?-Math.sin(b*Math.PI)*.45:Math.max(0,-s1)*.3,fanTilt:s2*.8};
 }
 function walkPose(t,run){const w=Math.sin(t*(run?14:8));return {bob:Math.abs(w)*.04,sway:0,lean:run?.15:0,aL:.25+(run?.9:0)+w*.25,aR:.25+(run?.9:0)-w*.25,eL:run?1.2:.3,eR:run?1.2:.3,legL:w*(run?.7:.45),legR:-w*(run?.7:.45)}}
 function idlePose(t,excite){const w=Math.sin(t*(excite?9:2));return excite?{bob:Math.abs(w)*.12,aR:2.6+w*.3,eR:.2,aL:.3,eL:.3,legL:0,legR:0,sway:w*.05}:{bob:0,sway:w*.03,aL:.15,aR:.15,eL:.2,eR:.2,legL:0,legR:0}}
 const lookOf=type=>LOOK[type];
 function drawCrowd(s,beat,now){
  crowd.begin();
  const moving=s.v>1;
  // leader
  const lp=dancePose(beat,0,moving,s.style);
  crowd.add({x:s.x,z:s.z,yaw:-s.heading+(mode==='wardrobe'?Math.sin(now*.6)*.5:0),look:LOOK.leader,top:s.wear.top,hat:s.wear.hat,fan:s.wear.fan,pose:s.hurt>0?{...lp,lean:-.3,aL:2.8,aR:2.8}:lp});
  // the line wears the leader's hat and fan
  for(let i=0;i<s.line.length;i++){
   const m=s.line[i];memberPos(s,i,tmp);let x=tmp.x,z=tmp.z,y=0;
   if(m.at<1){const k=m.at,e=k*k*(3-2*k);x=m.ax+(x-m.ax)*e;z=m.az+(z-m.az)*e;y=Math.sin(k*Math.PI)*1.4}
   const lk=lookOf(m.type);
   crowd.add({x,y,z,yaw:-tmp.h,look:lk,hat:s.wear.hat,fan:s.wear.fan,pose:dancePose(beat,i+1,moving,s.style)});
  }
  // In the wardrobe with nobody in line, six neighbours pose behind you in the same outfit.
  if(mode==='wardrobe'&&!s.line.length){const fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
   ['auntie','uncle','kid','chef','courier','office'].forEach((t,i)=>{const row=1+Math.floor(i/3),col=(i%3-1)*1.3;
    crowd.add({x:s.x-fx*row*1.4+fz*col*-1,z:s.z-fz*row*1.4+fx*col,yaw:-s.heading,look:lookOf(t),hat:s.wear.hat,fan:s.wear.fan,pose:dancePose(beat,i+1,false,s.style)})})}
  for(const p of s.free){
   const lk=lookOf(p.type),d=Math.hypot(p.x-s.x,p.z-s.z);
   const pose=p.flee>0?walkPose(now+p.id,true):p.mode==='walk'?walkPose(now+p.id,false):idlePose(now+p.id*.37,s.started&&d<7);
   crowd.add({x:p.x,z:p.z,yaw:p.flee>0||p.mode==='walk'?-p.h:(s.started&&d<9?-Math.atan2(s.x-p.x,-(s.z-p.z)):-p.h),look:lk,hat:lk.hat||null,fan:null,pose});
  }
  crowd.end();
  crowd.sequinMat.emissive.setHSL((now*.4)%1,.8,.25+.15*Math.abs(Math.sin(beat*Math.PI)));
 }
 function draw(s,dt,now,beat){
  if(!aspect)size();syncCars(s);fx.step(dt);
  town.barriers.forEach(b=>{const want=s.open?-1.45:0;b.bar.rotation.z+=(want-b.bar.rotation.z)*(1-Math.exp(-dt*3));b.sign.visible=!s.open});
  const ready=readyStage(s),pulse=.5+.5*Math.sin(beat*Math.PI);
  stageViews.forEach(v=>{const locked=v.s.d==='B'&&!s.open,cool=s.cool[v.s.id]>0;v.g.visible=true;v.ring.material.color.set(locked?'#777':cool?'#7a6a9a':'#ffd84a');v.ring.material.opacity=cool?.45:.6+.35*pulse;
   v.beam.visible=!locked&&!cool&&s.started&&!s.over;v.beam.material.opacity=ready&&ready.id===v.s.id&&s.energy<60?.32+.12*pulse:.14;v.label.visible=!locked});
  lampViews.forEach((l,i)=>{const lit=s.lit[i];if(lit&&!l.lit){l.flash=1;fx.flash(lamps[i].x,4.25,lamps[i].z,6,.5,'#ffe7a0')}if(!lit&&l.lit)l.flash=0;l.lit=lit;
   l.flash=Math.max(0,l.flash-dt*2);l.head.material.emissiveIntensity=lit?1.6+l.flash*2:.08;l.glow.visible=lit;l.glow.scale.setScalar(3.6+l.flash*3+.4*pulse);l.pool.material.opacity=lit?.16+l.flash*.3:0});
  s.cars.forEach((c,i)=>{const v=cars[i],want=Math.atan2(-c.dx,-c.dz);v.yaw=snapCam?want:angle(v.yaw+angle(want-v.yaw)*(1-Math.exp(-dt*10)));v.g.position.set(c.x,0,c.z);v.g.rotation.y=v.yaw;
   v.body.position.y=c.hit>0?Math.abs(Math.sin(c.hit*16))*.16:0;if(v.body.userData.siren)v.body.userData.siren.material.color.set(Math.sin(now*14)>0?'#ff3a2a':'#3aa8ff')});
  drawCrowd(s,beat,now);
  spot.position.set(s.x,.12,s.z);spot.scale.setScalar(1+.15*pulse);
  // Guide chevron to the ready stage when the battery runs low.
  const showGuide=s.started&&!s.over&&ready&&s.line.length>=4&&s.energy<60;guide.visible=!!showGuide;
  if(showGuide){const a=Math.atan2(ready.x-s.x,-(ready.z-s.z));guide.position.set(s.x+Math.sin(a)*2.8,.2,s.z-Math.cos(a)*2.8);guide.rotation.set(-Math.PI/2,-a,0);guide.material.opacity=.7+.3*pulse}
  fanRing.visible=s.started&&!s.over&&s.fanCool<=0;fanRing.position.set(s.x,.14,s.z);fanRing.scale.setScalar(4.6+s.gear.fan);
  // Camera: behind and above; pulls back as the parade grows so the whole dragon fits.
  const target=mode==='wardrobe'?5.2:mode==='title'?14:11+Math.min(20,s.line.length*.2);
  camDist+=(target-camDist)*(1-Math.exp(-dt*1.6));
  const wantYaw=mode==='wardrobe'?s.heading+Math.PI:s.heading;camYaw=snapCam?wantYaw:angle(camYaw+angle(wantYaw-camYaw)*(1-Math.exp(-dt*(mode==='wardrobe'?3:2.4))));
  // Tilt up over rooftops: raise the pitch until the leader is in clear view.
  let pitch=mode==='wardrobe'?.18:mode==='title'?.5:.68+Math.min(.16,s.line.length*.002);
  const eyeAt=p=>v3.set(s.x-Math.sin(camYaw)*Math.cos(p)*camDist,Math.sin(p)*camDist+(mode==='wardrobe'?1.6:1),s.z+Math.cos(camYaw)*Math.cos(p)*camDist);
  if(mode!=='wardrobe')for(let k=0;k<8&&blocked(s.x,1.2,s.z,eyeAt(pitch));k++)pitch=Math.min(1.35,pitch+.09);
  pitchNow+=(pitch-pitchNow)*(1-Math.exp(-dt*(pitch>pitchNow?8:2)));if(snapCam)pitchNow=pitch;
  eyeAt(pitchNow);
  if(snapCam)camPos.copy(v3);else camPos.lerp(v3,1-Math.exp(-dt*5));snapCam=false;
  cam.position.copy(camPos);shake=Math.max(0,shake-dt*2.5);if(shake>0){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake*.6}
  look.set(s.x+Math.sin(s.heading)*(mode==='play'?3:0),mode==='wardrobe'?1.3:1,s.z-Math.cos(s.heading)*(mode==='play'?3:0));cam.lookAt(look);
  sun.position.set(s.x-40,48,s.z+22);sun.target.position.set(s.x,0,s.z);
  renderer.render(scene,cam);
 }
 function project(x,y,z){v3.set(x,y,z).project(cam);return {x:(v3.x+1)/2*canvas.clientWidth,y:(1-v3.y)/2*canvas.clientHeight,on:v3.z<1&&Math.abs(v3.x)<1.05&&Math.abs(v3.y)<1.05}}
 return {draw,project,fx,shake:k=>{shake=Math.max(shake,k)},setMode:m=>{mode=m},snap:()=>{snapCam=true}};
}

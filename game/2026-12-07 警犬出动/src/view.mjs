// 警犬出动 — 3D view: the town (shared), you the police dog, the thief, people, cats, peels,
// the chase camera (north up, framing you and the thief), slow-motion pounces.
import * as T from 'three';
import {rounds,pals} from './world.mjs';
import {clamp,angle,thiefVisible,pounceReady,inSniffRange,THIEVES} from './rules.mjs';
import {BREEDS} from './breeds.mjs';
import {makeDogs,makePeople,LOOKS} from './dogs3d.mjs';
import {tex,std,glowTex,G,buildTown,makeFx,bubbleTex} from './town3d.mjs';

const C=new T.Color(),V=new T.Vector3();
const THIEF_LOOK={skin:'#e8b48a',hair:'#22222a',legs:'#2a2a33',top:'#3a3a44',shoes:'#15151a',thief:1};

export function makeView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(1.75,devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.09;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.3,260);
 const hemi=new T.HemisphereLight('#d8ecff','#b89a6a',1.5);scene.add(hemi);let lastNight=-1;
 const sun=new T.DirectionalLight('#fff0d8',2.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:120});sun.shadow.bias=-.0004;sun.shadow.normalBias=.05;scene.add(sun,sun.target);
 const town=buildTown(scene),fx=makeFx(scene);
 const dogs=makeDogs(scene,30),people=makePeople(scene,34);
 // ---- the goose boss ----
 const goose=new T.Group();scene.add(goose);
 {const w=std('#fbfbf6');const b=new T.Mesh(G.ball,w);b.scale.set(.7,.6,1);b.position.y=.6;goose.add(b);
  const n=new T.Mesh(G.cyl,w);n.scale.set(.18,.8,.18);n.position.set(0,1.1,-.35);n.rotation.x=.25;goose.add(n);
  const h=new T.Mesh(G.ball,w);h.scale.setScalar(.34);h.position.set(0,1.55,-.48);goose.add(h);
  const bk=new T.Mesh(G.cone,std('#ff8a2a'));bk.scale.set(.12,.3,.12);bk.rotation.x=-Math.PI/2;bk.position.set(0,1.52,-.72);goose.add(bk);
  for(const s of [-1,1]){const e=new T.Mesh(G.box,new T.MeshBasicMaterial({color:'#15151a'}));e.scale.set(.05,.06,.02);e.position.set(s*.1,1.6,-.62);goose.add(e);
   const l=new T.Mesh(G.box,std('#ff8a2a'));l.scale.set(.07,.4,.07);l.position.set(s*.16,.2,0);goose.add(l);goose.userData['leg'+s]=l;
   const wg=new T.Mesh(G.box,std('#e8e8e2'));wg.scale.set(.1,.36,.7);wg.position.set(s*.38,.68,.05);goose.add(wg);goose.userData['wing'+s]=wg}
  const sack=new T.Mesh(G.ico1,std('#b8864f',{flatShading:true}));sack.scale.set(.45,.45,.4);sack.position.set(0,1.0,.45);goose.add(sack);
  const mask=new T.Mesh(G.box,new T.MeshBasicMaterial({color:'#15151a'}));mask.scale.set(.36,.08,.1);mask.position.set(0,1.6,-.56);goose.add(mask);
  goose.traverse(o=>{if(o.isMesh)o.castShadow=true});goose.visible=false}
 // ---- the scooter thief's ride ----
 const scooter=new T.Group();scene.add(scooter);
 {const deck=new T.Mesh(G.rbox,std('#3fa9f5'));deck.scale.set(.42,.12,1.3);deck.position.y=.28;scooter.add(deck);
  const stem=new T.Mesh(G.cyl6,std('#2a2a33'));stem.scale.set(.08,1.1,.08);stem.position.set(0,.85,-.55);stem.rotation.x=.25;scooter.add(stem);
  const bar=new T.Mesh(G.box,std('#2a2a33'));bar.scale.set(.7,.07,.07);bar.position.set(0,1.38,-.68);scooter.add(bar);
  for(const z of [-.6,.6]){const w=new T.Mesh(G.cyl,std('#1a1a22'));w.scale.set(.36,.12,.36);w.rotation.z=Math.PI/2;w.position.set(0,.18,z);scooter.add(w)}
  const lamp=new T.Mesh(G.ball,new T.MeshBasicMaterial({color:'#fff6c8'}));lamp.scale.setScalar(.14);lamp.position.set(0,1.2,-.75);scooter.add(lamp);
  scooter.traverse(o=>{if(o.isMesh)o.castShadow=true});scooter.visible=false}
 // ---- cats ----
 const catViews=[];
 function makeCat(i){const g=new T.Group();scene.add(g);const col=['#f0a050','#3a3a44','#e8e2d8'][i%3];
  const b=new T.Mesh(G.rbox,std(col));b.scale.set(.26,.24,.5);b.position.y=.3;g.add(b);const h=new T.Mesh(G.rbox,std(col));h.scale.set(.28,.24,.24);h.position.set(0,.48,-.3);g.add(h);
  for(const s of [-1,1]){const e=new T.Mesh(G.cone,std(col));e.scale.set(.09,.12,.09);e.position.set(s*.08,.64,-.3);g.add(e)}
  const t=new T.Mesh(G.cyl6,std(col));t.scale.set(.05,.45,.05);t.position.set(0,.5,.32);t.rotation.x=-.5;g.add(t);
  const legs=[];for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const l=new T.Mesh(G.box,std(col));l.scale.set(.07,.2,.07);l.position.set(sx*.08,.1,sz*.17);g.add(l);legs.push(l)}g.userData={legs};
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}
 // ---- banana peels ----
 const peelG=new T.TorusGeometry(.22,.07,6,12,Math.PI*1.3);peelG.rotateX(Math.PI/2);
 const peels=new T.InstancedMesh(peelG,std('#ffd84a',{roughness:.5}),16);peels.count=0;peels.frustumCulled=false;scene.add(peels);const O=new T.Object3D();
 // ---- markers: red ring under the thief, escape bar, ground arrow, scent dots ----
 const ring=new T.Mesh(new T.RingGeometry(.7,.95,40),new T.MeshBasicMaterial({color:'#ff3a4a',transparent:true,depthWrite:false,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;scene.add(ring);
 const barBg=new T.Mesh(new T.PlaneGeometry(1.4,.16),new T.MeshBasicMaterial({color:'#1a1a22',transparent:true,opacity:.7,depthTest:false}));barBg.renderOrder=9;scene.add(barBg);
 const bar=new T.Mesh(new T.PlaneGeometry(1.4,.16),new T.MeshBasicMaterial({color:'#ff3a4a',depthTest:false}));bar.renderOrder=10;scene.add(bar);
 const chev=new T.Mesh(new T.PlaneGeometry(1.6,1.6),new T.MeshBasicMaterial({map:tex(128,128,(g)=>{g.lineCap='round';g.lineJoin='round';g.strokeStyle='#2a2340';g.lineWidth=30;g.beginPath();g.moveTo(26,92);g.lineTo(64,46);g.lineTo(102,92);g.stroke();g.strokeStyle='#ff4a5a';g.lineWidth=17;g.beginPath();g.moveTo(26,90);g.lineTo(64,44);g.lineTo(102,90);g.stroke()}),transparent:true,depthWrite:false}));chev.rotation.order='YXZ';scene.add(chev);
 const dots=new T.InstancedMesh(new T.SphereGeometry(.12,8,6),new T.MeshBasicMaterial({color:'#ff5a6a',transparent:true,opacity:.85}),40);dots.count=0;dots.frustumCulled=false;scene.add(dots);
 const reachRing=new T.Mesh(new T.RingGeometry(.97,1,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide}));reachRing.rotation.x=-Math.PI/2;scene.add(reachRing);
 const spot=new T.Mesh(new T.CircleGeometry(.9,32),new T.MeshBasicMaterial({map:glowTex('#fff6c8'),transparent:true,depthWrite:false,opacity:.6}));spot.rotation.x=-Math.PI/2;scene.add(spot);
 const bub={food:bubbleTex('food',-1,false),cat:bubbleTex('chase',-1,false),'!':bubbleTex('!',-1,false)};
 const bubble=new T.Sprite(new T.SpriteMaterial({map:bub['!'],transparent:true,depthTest:false}));bubble.renderOrder=11;scene.add(bubble);
 // ---- camera ----
 let mode='title',camDist=14,camPos=new T.Vector3(),snapCam=true,shake=0,aspect=1,fov=50,focusX=0,focusZ=0;const look=new T.Vector3();
 const mem={phase:0,yaw:0,spin:0};
 function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;fov=h/w>1.5?56:50;cam.fov=fov;cam.updateProjectionMatrix();aspect=w/h}
 new ResizeObserver(size).observe(canvas);size();
 function draw(s,dt,now,preview,meta){
  if(!aspect)size();fx.step(dt);
  town.gates.forEach(g=>{const want=s.open[g.f.id]?-1.45:0;g.bar.rotation.z+=(want-g.bar.rotation.z)*(1-Math.exp(-dt*3));g.sign.visible=!s.open[g.f.id]});
  dogs.begin();people.begin();
  const going=s.started&&!s.over,sp=Math.hypot(s.vx,s.vz),wear={hat:s.wear.hat,coat:s.wear.coat,collar:s.wear.collar,face:s.wear.face};
  // ---- you, the police dog ----
  if(!preview){
   mem.phase+=dt*sp*1.5;if(s.slip>0)mem.spin+=dt*16;else mem.spin=0;
   const pose=s.lunge?'jump':s.trip>0?'lie':s.recover>0&&!s.lunge?'sit':s.pull?'bark':'walk';
   dogs.add({x:s.x,y:s.lunge?Math.sin(Math.min(1,s.lunge.t/s.lunge.dur)*Math.PI)*.6:0,z:s.z,yaw:-s.h-mem.spin,breed:s.dog.breed,size:1.55+(BREEDS[s.dog.breed].size-.85)*.5,pose,speed:sp,phase:mem.phase,wag:true,t:now,wear,pant:sp>3});
  }
  // ---- the thief ----
  const t=s.thief;goose.visible=false;scooter.visible=false;
  if(t&&!preview){const K=THIEVES[t.kind],tsp=Math.hypot(t.vx,t.vz),w=Math.sin(now*14+t.x),run=tsp>2.5;
   if(K.boss){goose.visible=true;goose.position.set(t.x,0,t.z);goose.rotation.set(t.state==='caught'?1.3:0,-t.h,0);goose.scale.setScalar(1.25);goose.userData['leg-1'].rotation.x=w*.8;goose.userData.leg1.rotation.x=-w*.8;goose.userData['wing-1'].rotation.z=-.3-Math.abs(w)*.5;goose.userData.wing1.rotation.z=.3+Math.abs(w)*.5}
   else{const hide=t.disguised;const lk=hide?{...LOOKS.owners[(s.caseN+2)%LOOKS.owners.length],shoes:'#3a3040'}:THIEF_LOOK;
    const pose=t.state==='caught'?{lean:-1.45,aL:[2.9,.2,.1],aR:[2.9,.2,.1],legL:.2,legR:-.2,bob:-.55}:run?{lean:-.25,legL:w*.9,legR:-w*.9,aL:[-w*.9,.15,1.2],aR:[w*.9,.15,1.2],bob:Math.abs(w)*.08}:{legL:w*.35,legR:-w*.35,aL:[-w*.25,.1,.3],aR:[w*.25,.1,.3]};
    const ride=t.kind==='scooter'&&t.state!=='caught';
    people.add({x:t.x,y:ride?.3:0,z:t.z,yaw:-t.h,look:lk,pose:ride?{lean:-.1,legL:.15,legR:-.1,aL:[1.3,.15,.4],aR:[1.3,.15,.4]}:pose,scale:1.2,noSack:hide||t.state==='caught'});
    scooter.visible=ride;if(ride){scooter.position.set(t.x,0,t.z);scooter.rotation.y=-t.h;scooter.scale.setScalar(1.2)}
    if(t.kind==='skate'&&t.state!=='caught'){/* the board is a flat box under him */fx.paw&&0}}
  }
  // ---- people & scenery dogs ----
  for(const p of s.peds){const lk=LOOKS.owners[p.look%LOOKS.owners.length];const w=Math.sin(now*7+p.id);
   people.add({x:p.x,z:p.z,yaw:-p.h,look:{...lk,shoes:'#3a3040'},pose:p.fall>0?{lean:-1.45,aL:[2.5,.6,.3],aR:[2.6,.6,.3],legL:.4,legR:-.2,bob:-.55}:p.spooked>0?{aL:[2.7,.4,.2],aR:[2.7,.4,.2],legL:w*.5,legR:-w*.5}:{legL:w*.4,legR:-w*.4,aL:[-w*.3,.1,.3],aR:[w*.3,.1,.3]}})}
  pals.forEach((p,i)=>{if(!s.open[p.area])return;dogs.add({x:p.x,z:p.z,yaw:p.ry,breed:p.breed,size:BREEDS[p.breed].size,pose:'sit',wag:true,t:now+i,phase:0,wear:null})});
  // Kennel / wardrobe line-up.
  if(preview&&meta){const f=Math.sin(s.h),g=-Math.cos(s.h),r=Math.cos(s.h),q=Math.sin(s.h);
   ['corgi','lab','shepherd','malinois'].forEach((b,i)=>{const id=['corgi','lab','shepherd','malinois'][i],col=(i-1.5)*1.5,own=meta.dogs.includes(id);
    dogs.add({x:s.x+r*col,z:s.z+q*col,yaw:-s.h+Math.sin(now*.8+i)*.2,breed:b,size:BREEDS[b].size*1.35,pose:meta.dog===id?'jump':own?'sit':'lie',wag:own,t:now+i,phase:0,wear:own?wear:null,pant:own})})}
  dogs.end();people.end();
  // ---- cats ----
  while(catViews.length<s.cats.length)catViews.push(makeCat(catViews.length));
  catViews.forEach((g,i)=>{const c=s.cats[i];g.visible=!!c&&c.hide<=0;if(!g.visible)return;g.position.set(c.x,0,c.z);g.rotation.y=-c.h;const run=c.flee>0;g.userData.legs.forEach((l,k)=>l.rotation.x=Math.sin(now*(run?18:8)+k*Math.PI*.5)*(run||c.mode==='walk'?.6:0))});
  // ---- peels ----
  let pn=0;for(const p of s.peels){if(p.t<=0||pn>=16)continue;O.position.set(p.x,.06,p.z);O.rotation.set(0,p.x*3,0);O.scale.setScalar(1);O.updateMatrix();peels.setMatrixAt(pn++,O.matrix)}peels.count=pn;peels.instanceMatrix.needsUpdate=true;
  // ---- markers ----
  const vis=going&&thiefVisible(s);
  ring.visible=vis;bar.visible=barBg.visible=vis&&t.away>0;chev.visible=false;dots.count=0;
  if(vis){ring.position.set(t.x,.1,t.z);ring.scale.setScalar(1+.15*Math.sin(now*10));
   const k=clamp(t.away/2.5,0,1);barBg.position.set(t.x,2.6,t.z);bar.position.set(t.x-(1-k)*.7,2.6,t.z);bar.scale.set(Math.max(.01,k),1,1);barBg.quaternion.copy(cam.quaternion);bar.quaternion.copy(cam.quaternion);
   const dx=t.x-s.x,dz=t.z-s.z,d=Math.hypot(dx,dz);
   if(d>6){const a=Math.atan2(dx,-dz);chev.visible=true;chev.position.set(s.x+Math.sin(a)*2.2,.14,s.z-Math.cos(a)*2.2);chev.rotation.set(-Math.PI/2,-a,0);chev.material.opacity=.7+.3*Math.sin(now*8)}
   if(s.sniffT>0&&inSniffRange(s)){const n=Math.min(40,Math.floor(d/1.1));for(let i=1;i<=n;i++){const f=i/(n+1);O.position.set(s.x+dx*f,.25+Math.sin(now*6+i)*.08,s.z+dz*f);O.scale.setScalar(1);O.updateMatrix();dots.setMatrixAt(dots.count++,O.matrix)}dots.instanceMatrix.needsUpdate=true}}
  reachRing.visible=going&&!!t&&t.state==='flee'&&s.pounceCool<=0;
  if(reachRing.visible){reachRing.position.set(s.x,.09,s.z);reachRing.scale.setScalar(s.reach);const ready=pounceReady(s);reachRing.material.opacity=ready?.7:.22;reachRing.material.color.set(ready?'#7dffb0':'#ffffff')}
  bubble.visible=going&&!!s.pull;if(bubble.visible){bubble.material.map=bub[s.pull.kind==='food'?'food':'cat'];bubble.position.set(s.x,2.2,s.z);bubble.scale.set(.9,1,1)}
  spot.position.set(s.x,.1,s.z);spot.visible=!preview;
  // ---- camera: north up, framing you and the thief; closes in on a catch ----
  let fxp=s.x,fzp=s.z,sep=0;
  if(t&&!preview&&(vis||t.state==='caught')){const dx=t.x-s.x,dz=t.z-s.z;sep=Math.hypot(dx,dz);const k=Math.min(.42,5.5/Math.max(1,sep));fxp=s.x+dx*k*(sep<30?1:0);fzp=s.z+dz*k*(sep<30?1:0)}
  focusX+=(fxp-focusX)*(1-Math.exp(-dt*4));focusZ+=(fzp-focusZ)*(1-Math.exp(-dt*4));if(snapCam){focusX=fxp;focusZ=fzp}
  const catching=s.slowmo>0;
  const wantDist=preview?9.5:mode==='title'?13:catching?11:13.5+Math.min(13,sep*.6);
  camDist+=(wantDist-camDist)*(1-Math.exp(-dt*(catching?6:2)));if(snapCam)camDist=wantDist;
  const yaw=preview?s.h+Math.PI:mode==='title'?Math.sin(now*.15)*.3:0,pitch=preview?.3:mode==='title'?.6:1.14;
  V.set(focusX-Math.sin(yaw)*Math.cos(pitch)*camDist,Math.sin(pitch)*camDist+1,focusZ+Math.cos(yaw)*Math.cos(pitch)*camDist);
  if(preview)V.set(s.x-Math.sin(yaw)*Math.cos(pitch)*camDist,Math.sin(pitch)*camDist+1,s.z+Math.cos(yaw)*Math.cos(pitch)*camDist);
  if(snapCam)camPos.copy(V);else camPos.lerp(V,1-Math.exp(-dt*6));snapCam=false;
  cam.position.copy(camPos);shake=Math.max(0,shake-dt*2.5);if(shake>0){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake*.5}
  if(preview)look.set(s.x+Math.sin(s.h)*.5,-1.2,s.z-Math.cos(s.h)*.5);else look.set(focusX,.5,focusZ-.8);
  cam.lookAt(look);
  // Night market dusk.
  const night=clamp((s.z-38)/10,0,1)*clamp((50-s.x)/6,0,1);/* dusk only over the night market */if(Math.abs(night-lastNight)>.005){lastNight=night;
   scene.background=night>.5?scene.userData.dusk:scene.userData.day;scene.fog.color.set('#cfe8fb').lerp(C.set('#c98a8f'),night);
   hemi.color.set('#d8ecff').lerp(C.set('#c4b8ff'),night);hemi.intensity=1.5-night*.2;sun.color.set('#fff0d8').lerp(C.set('#ffb07a'),night);sun.intensity=2.5-night*.6;renderer.toneMappingExposure=1.09-night*.05}
  sun.position.set(focusX-30,46,focusZ+18);sun.target.position.set(focusX,0,focusZ);
  renderer.render(scene,cam);
 }
 function project(x,y,z){V.set(x,y,z).project(cam);return {x:(V.x+1)/2*canvas.clientWidth,y:(1-V.y)/2*canvas.clientHeight,on:V.z<1&&Math.abs(V.x)<1.05&&Math.abs(V.y)<1.05}}
 return {draw,project,fx,shake:k=>{shake=Math.max(shake,k)},setMode:m=>{mode=m},snap:()=>{snapCam=true}};
}

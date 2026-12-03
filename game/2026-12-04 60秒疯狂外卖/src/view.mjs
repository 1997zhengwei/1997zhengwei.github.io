import * as T from 'three';
import {buildTown} from './scenery.mjs';
import {dressNight} from './night-art.mjs';
import {cameraClearance} from './camera-clearance.mjs';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {shops,stops,floorAt} from './town.mjs';
import {activeTarget,angle,dist,capacity} from './rules.mjs';
import {routePath} from './nav.mjs';
const boxG=new RoundedBoxGeometry(1,1,1,2,.12),roundG=new T.SphereGeometry(.5,24,16),cylG=new T.CylinderGeometry(.5,.5,1,24);
const palette=new Map();
function paint(c){if(!palette.has(c))palette.set(c,new T.MeshStandardMaterial({color:c,roughness:.46,metalness:.08}));return palette.get(c)}
function mesh(parent,g,c,x,y,z,w,h,d){
 const o=new T.Mesh(g,typeof c==='string'?paint(c):c);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
}
const box=(p,c,...a)=>mesh(p,boxG,c,...a),ball=(p,c,...a)=>mesh(p,roundG,c,...a),cyl=(p,c,...a)=>mesh(p,cylG,c,...a);
function rod(p,start,end,rad,color){
 const a=new T.Vector3(...start),b=new T.Vector3(...end),v=b.clone().sub(a);
 const m=cyl(p,color,...a.clone().lerp(b,.5).toArray(),rad,v.length(),rad);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m;
}
function artTexture(width,height,draw){
 const c=document.createElement('canvas');c.width=width;c.height=height;draw(c.getContext('2d'));
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function badge(p,x,y,z,w,h,word,bg,ink){
 const map=artTexture(180,120,g=>{g.fillStyle=bg;g.fillRect(0,0,180,120);g.fillStyle=ink;g.font='900 73px "Microsoft YaHei",Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(word,90,64);});
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));m.position.set(x,y,z);p.add(m);
}
function rider(){
 const model=new T.Group(),tilt=new T.Group();model.add(tilt);
 const aqua='#0ea995',light='#78dfc3',cream='#fff1c9',dark='#243454',red='#fd573b',wheels=[];
 for(const z of [-.80,.79]){
  const tire=cyl(tilt,'#273e41',0,.39,z,.72,.20,.72);tire.rotation.z=Math.PI/2;
  for(const x of [-.115,.115]){
   const rim=cyl(tilt,'#f4d9ae',x,.39,z,.49,.042,.49);rim.rotation.z=Math.PI/2;
   const hub=cyl(tilt,'#709497',x+Math.sign(x)*.025,.39,z,.24,.05,.24);hub.rotation.z=Math.PI/2;
  }wheels.push(tire)
 }
 ball(tilt,aqua,0,.67,.55,.78,.55,1.05);ball(tilt,aqua,0,.65,-.8,.64,.4,.77);
 box(tilt,dark,0,.49,0,.55,.11,1.38);ball(tilt,light,0,.53,-.04,.68,.2,1.3);
 const shield=ball(tilt,aqua,0,.91,-.55,.78,1.01,.37);shield.rotation.x=-.19;
 ball(tilt,cream,0,.9,-.68,.48,.67,.19);ball(tilt,dark,0,1.00,.38,.66,.22,.88);
 rod(tilt,[0,.57,-.78],[0,1.42,-.53],.12,'#739797');box(tilt,aqua,0,1.44,-.57,.78,.23,.32);
 ball(tilt,cream,0,1.45,-.75,.31,.21,.10);
 for(const side of [-1,1]){
  rod(tilt,[side*.23,1.42,-.53],[side*.46,1.46,-.43],.1,dark);
  rod(tilt,[side*.32,1.45,-.56],[side*.48,1.72,-.62],.038,cream);ball(tilt,dark,side*.48,1.73,-.62,.19,.13,.08);
  rod(tilt,[side*.17,1.09,.18],[side*.25,.86,-.28],.23,'#354f64');
  rod(tilt,[side*.25,.87,-.28],[side*.26,.62,-.18],.21,'#466174');ball(tilt,cream,side*.26,.57,-.23,.23,.15,.35);
 }
 const body=ball(tilt,'#f3be42',0,1.34,.13,.68,.83,.49);body.rotation.x=-.18;
 box(tilt,'#ffc54a',0,1.35,.12,.52,.55,.37);
 box(tilt,'#e86a3f',0,1.68,.12,.42,.09,.38);const scarf=box(tilt,'#ea6a43',.24,1.57,.36,.14,.39,.09);scarf.rotation.z=-.28;
 for(const q of [-1,1]){
  rod(tilt,[q*.24,1.55,.10],[q*.4,1.27,-.17],.22,'#f4ba41');
  rod(tilt,[q*.4,1.27,-.17],[q*.41,1.44,-.42],.145,'#ecab7d');ball(tilt,'#455858',q*.41,1.42,-.43,.18,.14,.18);
 }
 const head=new T.Group();tilt.add(head);head.position.set(0,1.91,.06);
 box(head,'#e9ac7b',0,-.03,-.02,.47,.44,.44);box(head,'#695044',0,-.01,.18,.46,.33,.12);
 for(const q of [-1,1]){box(head,dark,q*.13,0,-.246,.042,.07,.018);box(head,'#ec9974',q*.17,-.07,-.247,.06,.035,.018)}
 ball(head,red,0,.13,0,.67,.55,.65);ball(head,'#fff0bc',0,.235,0,.16,.36,.657);
 ball(head,red,0,.035,-.20,.69,.12,.53);box(head,'#eec7a3',0,-.20,-.229,.12,.025,.015);
 // The oversized insulated box has a reflective stripe, latch and a rear dispatch stamp.
 box(tilt,dark,0,.85,1.02,.89,.14,.74);box(tilt,red,0,1.18,1.00,.88,.60,.74);
 box(tilt,'#ff9b5b',0,1.49,1,.94,.11,.79);box(tilt,cream,0,1.05,1.005,.895,.09,.755);
 for(const side of [-1,1]){box(tilt,'#8e5539',side*.32,1.36,1.382,.058,.26,.02);box(tilt,'#f4d894',side*.32,1.39,1.398,.085,.063,.02);
  box(tilt,'#d56b42',side*.32,1.55,1,.064,.022,.72);box(tilt,'#527d71',side*.38,1.03,1.392,.07,.09,.024)}
 badge(tilt,0,1.25,1.38,.47,.24,'速送','#fff1be','#ac5136');box(tilt,'#cc4036',0,.76,1.20,.35,.16,.14);
 const motor=new T.Group(),tyres=new T.Group(),bag=new T.Group();tilt.add(motor,tyres,bag);
 for(const k of [-1,1]){
  const pipe=cyl(motor,'#a7cbd2',k*.41,.47,.67,.15,.79,.15);pipe.rotation.x=Math.PI/2;
  for(const z of [-.8,.79]){const rim=cyl(tyres,'#f4c05e',k*.16,.39,z,.37,.033,.37);rim.rotation.z=Math.PI/2}
  box(bag,'#36b9a6',k*.445,1.24,1,.045,.52,.76);
 }
 box(bag,'#48d2b6',0,1.56,1,.88,.10,.69);box(bag,'#fff2b5',0,1.61,1,.14,.035,.65);
 // An original enamel night-runner badge and a red rear light sit on the carrier.
 const label=artTexture(256,136,g=>{g.fillStyle='#233f51';g.fillRect(0,0,256,136);g.strokeStyle='#e9be72';g.lineWidth=4;g.strokeRect(6,6,244,124);g.fillStyle='#fff0c6';g.font='900 45px "Microsoft YaHei",sans-serif';g.textAlign='center';g.fillText('湾城速送',128,64);g.font='bold 20px Arial';g.fillText('B A Y   E X P R E S S',128,104)});
 const emblem=new T.Mesh(new T.PlaneGeometry(.57,.29),new T.MeshBasicMaterial({map:label}));emblem.position.set(0,1.25,1.405);tilt.add(emblem);
 box(tilt,new T.MeshBasicMaterial({color:'#ff6244'}),0,.77,1.29,.30,.08,.069);
 for(const q of [-1,1]){const band=ball(head,cream,q*.285,.125,.11,.085,.085,.09);band.rotation.x=.2}
 return {model,tilt,scarf,motor,tyres,bag};
}
function client(i){
 const p=new T.Group(),c=['#328986','#e4a53d','#dc704d','#779b61','#8a77a0','#55a1af'][i];
 for(const q of [-1,1]){box(p,'#4e5963',q*.15,.43,0,.23,.72,.26);box(p,'#fff0ce',q*.15,.13,.08,.26,.17,.36)}
 box(p,c,0,1.01,0,.62,.61,.38);box(p,'#ddaa7c',0,1.58,0,.48,.48,.44);box(p,'#805640',0,1.80,0,.52,.18,.48);
 for(const q of [-1,1])box(p,'#3e4c49',q*.1,1.59,.225,.045,.06,.02);
 rod(p,[.29,1.19,0],[.46,1.49,0],.15,c);ball(p,'#eab68c',.48,1.55,0,.17,.2,.16);box(p,c,-.37,1.01,0,.17,.43,.25);return p
}
const aim=new T.Vector3(),tmp=new T.Vector3(),o3=new T.Object3D();
export const TIER_COL=['#3fc497','#f4b63f','#f2674a','#ff4566'];
export const tierOf=o=>o.hot?3:o.base<=13?0:o.base<=21?1:2;
const CAR_PAINT=['#e8574a','#3f8fd1','#f3c64b','#5fbf8e','#f2efe4','#9a6fd0'];
// Little rounded city cars; local forward is -z like the scooter.
function car(color){
 const g=new T.Group(),body=new T.Group();g.add(body);const paint=CAR_PAINT[color],dark='#233446',glass='#2f4c63';
 box(body,paint,0,.78,0,2.0,.78,4.1);box(body,paint,0,1.42,.28,1.78,.66,2.2);
 box(body,glass,0,1.46,-.84,1.6,.48,.08);box(body,glass,0,1.46,1.39,1.6,.46,.08);
 for(const q of [-1,1]){box(body,glass,q*.9,1.47,.28,.06,.42,1.86);
  for(const z of [-1.32,1.32]){const w=cyl(body,dark,q*.93,.45,z,.74,.36,.74);w.rotation.z=Math.PI/2;cyl(body,'#cfd6d6',q*1.1,.45,z,.34,.05,.34).rotation.z=Math.PI/2}
  box(body,new T.MeshBasicMaterial({color:'#fff4c4'}),q*.62,.86,-2.06,.42,.2,.06);
  box(body,new T.MeshBasicMaterial({color:'#ff4d3d'}),q*.66,.9,2.06,.36,.16,.06);
 }
 box(body,'#fff7e3',0,.62,-2.08,1.7,.16,.1);box(body,'#fff7e3',0,.62,2.08,1.7,.16,.1);
 if(color===2){box(body,'#2c3442',0,1.86,.3,.9,.2,.42);box(body,'#fff3c0',0,1.86,.3,.82,.12,.44)}
 return {g,body};
}
function propMesh(kind){
 const g=new T.Group();
 if(kind==='cone'){mesh(g,new T.ConeGeometry(.42,1.05,14),'#ff7b2f',0,.62,0,1,1,1);cyl(g,'#fff5e3',0,.56,0,.52,.14,.52);box(g,'#3b4048',0,.06,0,.9,.1,.9)}
 else if(kind==='crate'){box(g,'#c98b4c',0,.5,0,1,1,1);for(const y of [.25,.75])box(g,'#a96d36',0,y,0,1.04,.12,1.04);box(g,'#f6e1b2',0,.5,.53,.5,.32,.02)}
 else if(kind==='bin'){cyl(g,'#3e9a7c',0,.55,0,.84,1.05,.84);cyl(g,'#2e7a62',0,1.12,0,.92,.12,.92);box(g,'#f4e7c6',0,.62,.42,.34,.3,.03)}
 else {box(g,'#d4a15e',0,.32,0,1.2,.6,.9);for(const [x,z] of [[-.3,-.15],[.3,-.15],[0,.2]])ball(g,'#3f9a4b',x,.78,z,.55,.5,.55)}
 g.traverse(o=>{if(o.isMesh){o.castShadow=true}});return g;
}
function bubbleTexture(){const c=document.createElement('canvas');c.width=256;c.height=176;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return {c,t}}
function drawBubble(b,o,full){
 const g=b.c.getContext('2d'),col=TIER_COL[tierOf(o)];g.clearRect(0,0,256,176);
 g.globalAlpha=full?.55:1;g.fillStyle=col;g.strokeStyle='#fff8e6';g.lineWidth=9;
 g.beginPath();g.roundRect(14,12,228,112,56);g.fill();g.stroke();
 g.beginPath();g.moveTo(106,120);g.lineTo(128,160);g.lineTo(150,120);g.fill();
 g.fillStyle=tierOf(o)===1?'#3b2a1c':'#fffaf0';g.textAlign='center';g.textBaseline='middle';
 const pay=o.base*(o.hot?2:1);g.font='900 '+(o.hot?62:72)+'px Arial,"Microsoft YaHei"';
 g.fillText((o.hot?'🔥':'')+'¥'+pay,128,70);g.globalAlpha=1;b.t.needsUpdate=true;
}
function pinTexture(badge,col){
 const c=document.createElement('canvas');c.width=128;c.height=150;const g=c.getContext('2d');
 g.fillStyle=col;g.strokeStyle='#fff8e6';g.lineWidth=8;g.beginPath();g.arc(64,60,50,0,Math.PI*2);g.fill();g.stroke();
 g.beginPath();g.moveTo(44,104);g.lineTo(64,140);g.lineTo(84,104);g.fill();
 g.fillStyle='#fffaf0';g.font='900 56px "Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(badge,64,62);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function beam(color){
 const m=new T.Mesh(new T.CylinderGeometry(.75,1.1,16,18,1,true),new T.MeshBasicMaterial({color,transparent:true,opacity:.22,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
 m.position.y=8;return m;
}
export function makeView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(1.65,devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,1,.12,290);
 scene.add(new T.HemisphereLight(0xd0d7ff,0xad8998,1.30));
 const sun=new T.DirectionalLight(0xffd6a2,1.85);sun.position.set(-35,48,25);scene.add(sun);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-85,right:85,top:85,bottom:-85,near:.5,far:190});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.10;
 const rim=new T.DirectionalLight(0x8de0f0,.85);rim.position.set(20,22,-32);scene.add(rim);
 buildTown(scene);scene.traverse(o=>{if(o.isInstancedMesh){o.castShadow=true;o.receiveShadow=true}});
 const night=dressNight(scene),clearEye=cameraClearance(scene);const bike=rider();scene.add(bike.model);bike.model.scale.setScalar(1.28);
 const glint=artTexture(96,96,g=>{const v=g.createRadialGradient(48,48,1,48,48,47);v.addColorStop(0,'#ffffff');v.addColorStop(.27,'#ffe1a3');v.addColorStop(1,'rgba(255,175,85,0)');g.fillStyle=v;g.fillRect(0,0,96,96)});
 const jet=new T.Sprite(new T.SpriteMaterial({map:glint,color:'#5deedd',transparent:true,depthWrite:false,blending:T.AdditiveBlending}));bike.tilt.add(jet);jet.position.set(0,.41,1.49);
 // Drift sparks under the rear wheel while a bend is charging.
 const drift=[];for(let i=0;i<6;i++){const sp=new T.Sprite(new T.SpriteMaterial({map:glint,color:'#ffb347',transparent:true,depthWrite:false,blending:T.AdditiveBlending}));sp.visible=false;scene.add(sp);drift.push(sp)}
 const sh=artTexture(100,100,g=>{const v=g.createRadialGradient(50,50,1,50,50,49);v.addColorStop(0,'rgba(24,57,57,.60)');v.addColorStop(.48,'rgba(24,57,57,.34)');v.addColorStop(1,'rgba(24,57,57,0)');g.fillStyle=v;g.fillRect(0,0,100,100)});
 const shadow=new T.Mesh(new T.PlaneGeometry(2.55,3.8),new T.MeshBasicMaterial({map:sh,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
 // Shops: price bubble + coloured beam + ground ring.
 const shopMarks=new Map();
 for(const p of shops){
  const b=bubbleTexture(),sprite=new T.Sprite(new T.SpriteMaterial({map:b.t,transparent:true,depthWrite:false}));sprite.position.set(p.x,4.2,p.z);sprite.scale.set(3.6,2.48,1);scene.add(sprite);
  const light=beam('#ffffff');light.position.x=p.x;light.position.z=p.z;scene.add(light);
  const ring=new T.Mesh(new T.RingGeometry(3.5,4.05,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(p.x,.2,p.z);scene.add(ring);
  shopMarks.set(p.id,{p,b,sprite,light,ring,key:''});
 }
 // Delivery stops: a customer, a teal beam and a pin with the dish badge.
 const stopMarks=new Map(),pinTex=new Map();
 for(const [i,p] of stops.entries()){
  const c=client(i);c.position.set(p.x+(p.x>44?2.1:0),.18,p.z+(p.x>44?0:-2.4));c.rotation.y=p.x>44?-1.15:.15;scene.add(c);
  const light=beam('#46f0d2');light.position.x=p.x;light.position.z=p.z;scene.add(light);
  const ring=new T.Mesh(new T.RingGeometry(3.5,4.05,48),new T.MeshBasicMaterial({color:'#46e3c6',transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(p.x,.2,p.z);scene.add(ring);
  const pin=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false}));pin.position.set(p.x,4.4,p.z);scene.add(pin);
  stopMarks.set(p.id,{p,c,light,ring,pin,base:c.position.clone(),jump:9});
 }
 for(const p of shops)pinTex.set(p.id,pinTexture(p.badge,'#1f9f8a'));
 // Street guide: glowing chevrons that flow along the route.
 const chevron=artTexture(128,128,g=>{g.clearRect(0,0,128,128);g.lineCap='round';g.lineJoin='round';g.strokeStyle='rgba(20,30,50,.55)';g.lineWidth=34;g.beginPath();g.moveTo(24,96);g.lineTo(64,48);g.lineTo(104,96);g.stroke();g.strokeStyle='#ffffff';g.lineWidth=20;g.beginPath();g.moveTo(24,92);g.lineTo(64,44);g.lineTo(104,92);g.stroke()});
 const CHEV=24,guide=new T.InstancedMesh(new T.PlaneGeometry(2.1,2.1),new T.MeshBasicMaterial({map:chevron,transparent:true,opacity:.92,depthWrite:false,toneMapped:false}),CHEV);
 guide.frustumCulled=false;guide.renderOrder=2;scene.add(guide);const gc=new T.Color();
 for(let i=0;i<CHEV;i++)guide.setColorAt(i,gc.set(0));
 // Traffic and clutter.
 const cars=[];
 const props=[];
 function sync(s){
  if(cars.length!==s.cars.length){for(const c of cars)scene.remove(c.g);cars.length=0;for(const c of s.cars){const m=car(c.color);m.g.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(m.g);m.yaw=Math.atan2(-c.dx,-c.dz);cars.push(m)}}
  if(props.length!==s.props.length){for(const p of props)scene.remove(p);props.length=0;for(const p of s.props){const m=propMesh(p.kind);scene.add(m);props.push(m)}}
 }
 const parcel=new T.Group();box(parcel,'#e86b43',0,0,0,.7,.5,.55);box(parcel,'#fff1c9',0,.27,0,.74,.06,.2);parcel.visible=false;scene.add(parcel);
 let toss=null;
 const coinTex=artTexture(64,64,g=>{g.fillStyle='#ffcb45';g.beginPath();g.arc(32,32,28,0,7);g.fill();g.strokeStyle='#fff3b8';g.lineWidth=5;g.stroke();g.fillStyle='#b5752a';g.font='900 32px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('¥',32,34)});
 const coins=[];for(let i=0;i<14;i++){const c=new T.Sprite(new T.SpriteMaterial({map:coinTex,transparent:true,depthWrite:false}));c.visible=false;c.scale.setScalar(.8);scene.add(c);coins.push({c,v:new T.Vector3(),t:9})}
 function celebrate(e,s){
  const m=stopMarks.get(e.dest);if(!m)return;
  toss={t:0,from:new T.Vector3(s.x,s.y+2.1,s.z),to:m.c.position.clone().add(new T.Vector3(0,1.4,0))};
  m.jump=0;
  coins.forEach((k,i)=>{if(i>=6+Math.min(8,e.combo*2))return;k.t=-.42;k.c.position.copy(toss.to);const a=i*2.39;k.v.set(Math.cos(a)*2.6,6+i%3*1.4,Math.sin(a)*2.6)});
 }
 let shake=0;function bumpCam(k){shake=Math.max(shake,k)}
 const eyeGoal=new T.Vector3(),alternative=new T.Vector3();
 let yaw=0,offset=.47,initial=true,aspect=0,baseFov=58;
 function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;baseFov=h/w>1.8?63:h/w>1.3?58:54;cam.fov=baseFov;cam.updateProjectionMatrix();aspect=w/h}
 function guideLine(s,now){
  const t=activeTarget(s),path=routePath(t.id,s.x,s.z,56,s.y),isShop=shops.includes(t);
  const col=isShop?(s.offers[t.id]?.hot?TIER_COL[3]:'#ffd36a'):'#55f2d4';
  let seg=1,acc=0,want=3+(now*7)%2.6,n=0;
  const ys=path.map(q=>floorAt(q.x,q.z));
  while(n<CHEV&&seg<path.length){
   const a=path[seg-1],b=path[seg],l=Math.hypot(b.x-a.x,b.z-a.z);
   if(acc+l<want){acc+=l;seg++;continue}
   const k=(want-acc)/l,x=a.x+(b.x-a.x)*k,z=a.z+(b.z-a.z)*k,y=ys[seg-1]+(ys[seg]-ys[seg-1])*k;
   o3.position.set(x,y+.2,z);o3.rotation.set(-Math.PI/2,0,0);o3.rotation.order='YXZ';o3.rotation.y=Math.atan2(-(b.x-a.x),-(b.z-a.z));const fade=Math.min(1,(want-2.4)/2)*Math.max(0,1-(want-3)/56);o3.scale.setScalar(.35+.65*fade);o3.updateMatrix();
   guide.setMatrixAt(n,o3.matrix);guide.setColorAt(n,gc.set(col));
   n++;want+=2.6;
  }
  for(;n<CHEV;n++){o3.position.set(0,-50,0);o3.updateMatrix();guide.setMatrixAt(n,o3.matrix)}
  guide.instanceMatrix.needsUpdate=true;guide.instanceColor.needsUpdate=true;
 }
 function draw(s,dt,now){
  if(!aspect)size();const snap=initial||dt===0;initial=false;sync(s);
  night(now);bike.motor.visible=s.gear.motor>0;bike.tyres.visible=s.gear.tyres>0;bike.bag.visible=s.gear.bag>0;
  jet.visible=s.boost>0;jet.scale.setScalar(.6+Math.abs(Math.sin(now*25))*.45);
  // Customers, parcel, coins.
  if(toss){toss.t+=dt;const k=Math.min(1,toss.t/.42);parcel.visible=k<1;parcel.position.lerpVectors(toss.from,toss.to,k);parcel.position.y+=Math.sin(k*Math.PI)*2.6;parcel.rotation.set(k*7,k*4,0);if(k>=1)toss=null}
  for(const m of stopMarks.values()){m.jump+=dt;const j=m.jump<.9?Math.abs(Math.sin(m.jump*Math.PI*2.2))*(1-m.jump/.9)*1.3:0;m.c.position.y=m.base.y+j;m.c.rotation.z=j*.15}
  for(const k of coins){k.t+=dt;k.c.visible=k.t>0&&k.t<1.1;if(!k.c.visible)continue;k.v.y-=14*dt;k.c.position.addScaledVector(k.v,dt);k.c.material.opacity=Math.min(1,(1.1-k.t)*3)}
  // Markers.
  const target=activeTarget(s),cap=capacity(s.gear),full=s.cargo.length>=cap,dests=new Map(s.cargo.map(j=>[j.dest,j]));
  for(const m of shopMarks.values()){
   const o=s.offers[m.p.id],key=o.base+'/'+o.hot+'/'+full+'/'+o.dest;
   if(key!==m.key){m.key=key;drawBubble(m.b,o,full);const col=TIER_COL[tierOf(o)];m.light.material.color.set(col);m.ring.material.color.set(col)}
   const d=dist(s,m.p),focus=target.id===m.p.id,pulse=o.hot?1+Math.sin(now*9)*.08:1;
   const sc=Math.min(1.9,.9+d*.03)*(focus?1.12:1)*pulse;m.sprite.scale.set(3.6*sc,2.48*sc,1);m.sprite.position.y=4.1+Math.sin(now*2.4+m.p.x)*.15+Math.min(2,d*.03);
   const near=Math.min(1,Math.max(.12,(d-5)/14));m.light.visible=!full&&!s.over;m.light.material.opacity=((o.hot?.34:.2)+(focus?.08:0))*near;m.ring.visible=!full;m.ring.material.opacity=.55+Math.sin(now*5)*.2;
   m.sprite.visible=!s.over;
  }
  for(const [id,m] of stopMarks){
   const j=dests.get(id),on=!!j&&!s.over;m.light.visible=on;m.ring.visible=on;m.pin.visible=on;
   if(on){if(m.pin.material.map!==pinTex.get(j.shop)){m.pin.material.map=pinTex.get(j.shop);m.pin.material.needsUpdate=true}
    const d=dist(s,m.p),focus=target.id===id,sc=Math.min(2.2,1+d*.03)*(focus?1.2:.9);m.pin.scale.set(2.1*sc,2.46*sc,1);m.pin.position.y=4.2+Math.min(2,d*.03)+Math.sin(now*3)*.15;
    m.light.material.opacity=(focus?.38:.16)*Math.min(1,Math.max(.12,(d-5)/14));m.ring.material.opacity=.6+Math.sin(now*6)*.25}
  }
  guide.visible=s.started&&!s.over;if(guide.visible)guideLine(s,now);
  // Traffic.
  s.cars.forEach((c,i)=>{const m=cars[i],want=Math.atan2(-c.dx,-c.dz);m.yaw=snap?want:angle(m.yaw+angle(want-m.yaw)*(1-Math.exp(-dt*9)));
   m.g.position.set(c.x,0,c.z);m.g.rotation.y=m.yaw;m.body.position.y=c.hit>0?Math.abs(Math.sin(c.hit*14))*.18:Math.sin(now*9+i)*.02;m.body.rotation.z=c.hit>0?Math.sin(c.hit*20)*.06:0});
  s.props.forEach((p,i)=>{const m=props[i],lying=p.down>0;m.visible=true;
   if(p.fly>0){m.position.set(p.x,p.y,p.z);m.rotation.set(p.rx,p.ry,p.rz)}
   else if(lying){m.position.set(p.x,(p.kind==='cone'||p.kind==='bin')?.42:0,p.z);m.rotation.set((p.kind==='cone'||p.kind==='bin')?Math.PI/2:0,p.ry,0);m.scale.setScalar(p.down<.35?p.down/.35:1)}
   else{m.position.set(p.x,0,p.z);m.rotation.set(0,p.ry,0);m.scale.setScalar(1)}});
  // Scooter.
  yaw=snap?s.heading:angle(yaw+angle(s.heading-yaw)*(1-Math.exp(-dt*6.8)));
  const targetOffset=s.started?.20:.47;offset=snap?targetOffset:offset+(targetOffset-offset)*(1-Math.exp(-dt*3.6));
  const shoulder=yaw-offset,sx=Math.sin(shoulder),cz=Math.cos(shoulder);
  bike.model.position.set(s.x,s.y+.16,s.z);bike.model.rotation.y=-s.heading;
  bike.tilt.rotation.z=-s.turn*Math.min(s.v/12,1)*(.24+s.bend*.12);bike.tilt.rotation.x=s.hurt>0?Math.sin(s.hurt*30)*.08*s.hurt:0;
  bike.scarf.rotation.x=.12+Math.sin(now*12)*s.v*.013;
  shadow.position.set(s.x,Math.max(.24,s.y+.02-(s.air?1.2:0)),s.z);shadow.rotation.z=-s.heading;
  drift.forEach((d,i)=>{d.visible=s.bend>.3&&!s.air;if(!d.visible)return;const back=1.3+Math.random()*.6,side=(Math.random()-.5)*.8;
   d.position.set(s.x-Math.sin(s.heading)*back+Math.cos(s.heading)*side,s.y+.25+Math.random()*.3,s.z+Math.cos(s.heading)*back+Math.sin(s.heading)*side);d.scale.setScalar(.35+Math.random()*.5*s.bend);d.material.color.set(s.bend>=.55?'#7ff7ff':'#ffb347')});
  const reach=cam.aspect>.64?11.0:11.3,back=reach+Math.min(s.v*.07,1);
  const cx=s.x-sx*back,cy=s.y+2.4+back*.40,camz=s.z+cz*back;
  const anchor=aim.set(s.x,s.y+1.52,s.z);
  eyeGoal.set(cx,cy,camz);clearEye(anchor,eyeGoal);
  if(eyeGoal.distanceTo(anchor)<7.8){
   for(const lift of [4.0,8.0,11.0]){
    const reachScale=lift>9?.25:.9;
    alternative.set(s.x-sx*back*reachScale,cy+lift,s.z+cz*back*reachScale);
    clearEye(anchor,alternative);
    if(alternative.distanceToSquared(anchor)>eyeGoal.distanceToSquared(anchor))eyeGoal.copy(alternative);
    if(eyeGoal.distanceTo(anchor)>8.2)break;
   }
  }
  if(snap)cam.position.copy(eyeGoal);else cam.position.lerp(eyeGoal,1-Math.exp(-dt*10));
  clearEye(anchor,cam.position);
  if(cam.position.distanceToSquared(anchor)<25&&eyeGoal.distanceToSquared(anchor)>49)cam.position.copy(eyeGoal);
  cam.lookAt(s.x+sx*Math.min(3.8,back*.32),s.y+1.60,s.z-cz*Math.min(3.8,back*.32));
  shake=Math.max(0,shake-dt*2.2);if(shake>0){cam.position.x+=(Math.random()-.5)*shake*.7;cam.position.y+=(Math.random()-.5)*shake*.5}
  const fov=baseFov+(s.boost>0?9:0)+Math.min(4,s.v*.25);cam.fov+=(fov-cam.fov)*(1-Math.exp(-dt*5));cam.updateProjectionMatrix();
  renderer.render(scene,cam);
 }
 function project(x,y,z){tmp.set(x,y,z).project(cam);return {x:(tmp.x+1)/2*canvas.clientWidth,y:(1-tmp.y)/2*canvas.clientHeight,on:tmp.z<1&&Math.abs(tmp.x)<1.1&&Math.abs(tmp.y)<1.1}}
 const observer=new ResizeObserver(size);observer.observe(canvas);size();return {draw,celebrate,shake:bumpCam,project};
}

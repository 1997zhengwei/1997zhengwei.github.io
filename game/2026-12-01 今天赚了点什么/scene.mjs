import * as T from './vendor/three.module.js';
import {group,box,cyl,ball,ring,rod,print,itemModel,rider,bake} from './art.mjs';
import {SHOPS,makeStroll,porch,clamp} from './stroll.mjs';
import {finishShop,displayGoods,streetFurniture,livingWindows} from './shopfronts.mjs';
import {GOODS,itemBy,price} from './rules.mjs';
import {TABLE,ARCH_POST_X,CLEARINGS,WALKERS,shopAngle,streetCamera,streetSolids} from './street-layout.mjs';
import {makeSky} from './sky.mjs';
import {makeOffice} from './office.mjs';
function checker(){
 const c=document.createElement('canvas');c.width=c.height=128;const b=c.getContext('2d');
 b.fillStyle='#ac7ce9';b.fillRect(0,0,128,128);b.fillStyle='#8455ca';b.fillRect(0,0,64,64);b.fillRect(64,64,64,64);
 for(const x of [0,64])for(const y of [0,64]){b.fillStyle='rgba(255,241,255,.14)';b.fillRect(x,y,64,1);b.fillRect(x,y,1,64);b.fillStyle='rgba(55,27,101,.12)';b.fillRect(x,y+63,64,1)}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(6,28);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.anisotropy=8;return t;
}
function decorateShop(s,x,z,id,accent,pale){
 const g=group(s,x,0,z);g.rotation.y=shopAngle({x});
 box(g,0,.16,0,4.65,.32,3.15,0xf0dafa);box(g,0,1.24,0,4.02,2.25,2.45,pale);
 box(g,0,1.22,1.24,3.63,1.64,.09,0x38617c);
 for(let i=0;i<3;i++){const px=(i-1)*1.15;box(g,px,1.26,1.305,1.045,1.39,.06,i%2?0x80d8dc:0x9be5e7);
  box(g,px-.27,1.52,1.345,.054,.63,.018,0xd8f5e8).rotation.z=-.5}
 box(g,0,.48,1.51,3.86,.145,.45,0xffe7af);
 for(let i=0;i<9;i++){const m=box(g,(i-4)*.463,2.16,1.57,.46,.105,.94,i%2===0?accent:0xffedcc);m.rotation.x=.17;
 box(g,(i-4)*.463,2.01,2.015,.46,.23,.09,i%2===0?accent:0xffedcc)}
 box(g,0,2.45,0,4.28,.2,2.62,accent);box(g,0,2.63,.05,4.08,.17,2.45,0xffefd9);
 box(g,0,2.79,1.1,3.38,.57,.19,0x504165);box(g,0,2.83,1.226,3.27,.49,.08,accent);
 for(const side of [-1,1])for(let j=0;j<3;j++)ball(g,side*1.526,2.67+j*.15,1.287,.034,.034,.025,0xfff4b0);
 const sign=itemModel(g,id);sign.root.scale.setScalar(id==='latte'?1.48:1.57);sign.root.position.set(.09,3.73,-.04);
 sign.root.rotation.z=id==='latte'?-.13:-.09;sign.root.rotation.y=.1;
 if(id==='latte'||id==='donut'){
  // Counter fittings sit on the window side of the nearer row of wares.
  box(g,-.91,.81,1.41,1.12,.075,.32,0xffd8a0);
  if(id==='latte'){
   box(g,-.94,1.12,1.435,.77,.52,.28,0x227479);
   box(g,-.94,1.34,1.46,.85,.13,.34,0xf3aa5c);
   box(g,-.94,1.15,1.585,.62,.16,.04,0x39455d);
   for(const dx of [-.16,.12]){
    ball(g,-.94+dx,1.19,1.623,.035,.035,.02,0xffd89b);
    rod(g,[-.94+dx,1.06,1.62],[-.94+dx,.97,1.62],.022,0xf4d697);
    cyl(g,-.94+dx,.887,1.60,.071,.055,.13,0xfff0c9)
   }
   cyl(g,-1.55,1.02,1.46,.115,.112,.38,0x45546d);cyl(g,-1.55,1.28,1.46,.16,.095,.22,0xa76c4f);
   cyl(g,-1.55,1.41,1.46,.158,.158,.055,0xffdd9a)
  }else{
   cyl(g,-.91,.905,1.47,.37,.17,.13,0xf4cf97);cyl(g,-.91,.99,1.47,.42,.42,.04,0xfff4d1);
   for(let j=0;j<3;j++){const d=ring(g,-1.16+j*.23,1.090,1.51,.105,.061,[0xf282ab,0xc27f47,0xe89b69][j]);d.rotation.x=.9}
   for(let j=0;j<4;j++){const d=box(g,-1.5+j*.23,1.49,1.39,.14,.16,.035,j%2?0xffedbd:0xf69ab3);d.rotation.z=.12}
  }
  box(g,1.22,1.15,1.405,.61,.67,.07,0xebbb85);box(g,1.22,1.15,1.452,.51,.56,.03,0x456074);
  print(g,1.22,1.29,1.473,.43,.13,id==='latte'?'LATTE':'DONUT','#ffebb0');
  print(g,1.22,1.09,1.474,.40,.16,'¥'+price(itemBy(id).cents),'#fff3d1');
  box(g,1.21,.98,1.48,.26,.024,.015,0xf5c88a)
 }
 finishShop(g,id);displayGoods(g,itemBy(id));return g;
}
function tree(p,x,z,k=0){const g=group(p,x,0,z);cyl(g,0,.19,0,.39,.32,.35,0xd6bcfe,8);box(g,0,.78,0,.18,1.12,.18,0x99654b);const c=k%2?0x4ccca5:0x80d8ad;
 const crown=box(g,0,1.55,0,.95,1.06,.82,c);crown.rotation.y=.28;box(g,-.23,1.53,.28,.54,.47,.43,0x9de8b9);box(g,.18,2.08,-.06,.64,.33,.66,c)}
function lamp(p,x,z){box(p,x,.13,z,.42,.26,.42,0x7766ae);box(p,x,1.3,z,.11,2.34,.11,0x67609d);
 box(p,x,2.52,z,.45,.51,.43,0xffefbe);box(p,x,2.81,z,.56,.09,.53,0x7161a5);box(p,x,2.24,z,.46,.1,.44,0x7971bb)}
function cloud(p,x,y,z,k){const a=group(p,x,y,z);a.scale.setScalar(k);
 box(a,0,0,0,3.32,.5,.67,0xf4fffa);box(a,-.37,.37,-.03,1.67,.63,.66,0xf4fffa);box(a,.63,.18,-.01,.69,.37,.7,0xf4fffa);return a}
function arch(p){
 const g=group(p,0,0,-22.6);
 for(const k of [-1,1]){box(g,k*ARCH_POST_X,2.32,0,.34,4.64,.58,0xfb9e83);box(g,k*ARCH_POST_X,1.2,.05,.52,.54,.67,0xf8d39b)}
 box(g,0,4.72,0,ARCH_POST_X*2+.64,1.05,.58,0xda7594);box(g,0,4.8,.31,ARCH_POST_X*2+.41,.78,.10,0xf095a5);
 print(g,0,4.83,.38,5.75,.65,'WISH STREET');
 for(let i=-6;i<=6;i++)ball(g,i*.626,4.37,.38,.064,.064,.051,0xffe997);
 const gold=0xffca5a;for(let j=0;j<3;j++)box(g,(j-1)*.42,5.48+(.12*(j===1)),0,.34,.46,.3,gold)
 bake(g);
 const paints=new Map();
 g.traverse(o=>{if(!o.isMesh)return;
  if(!paints.has(o.material)){const m=o.material.clone();m.transparent=true;paints.set(o.material,m)}o.material=paints.get(o.material)});
 return cameraZ=>{const u=clamp((cameraZ-g.position.z-6.7)/3.7,0,1);g.visible=u>.01;
  for(const m of paints.values()){m.opacity=u*u*(3-2*u);m.depthWrite=u>.99&&!m.map}}
}
function clockStation(scene){
 const a=group(scene,0,0,-34);
 box(a,0,.89,0,6.4,1.78,2.84,0xffdda2);box(a,0,1.82,0,6.77,.24,3.15,0x70a8a9);
 for(const side of [-1,1]){for(let i=0;i<2;i++){
  box(a,side*(1.28+i*.8),1.01,1.44,.56,.84,.06,0x5e8ca0);box(a,side*(1.28+i*.8),.99,1.49,.55,.052,.045,0xffdeaf)}
 }
 box(a,0,.84,1.47,1.2,1.69,.11,0x49738b);box(a,0,2.73,.25,2.22,2.43,2.08,0xf7b383);
 const roof=cyl(a,0,4.2,.25,.12,1.76,.83,0x588f9d,4);roof.rotation.y=Math.PI/4;
 const face=group(a,0,2.92,1.32),rim=cyl(face,0,0,0,.88,.88,.14,0xf5bf67);rim.rotation.x=Math.PI/2;
 const dial=cyl(face,0,0,.09,.75,.75,.06,0xfff1c4);dial.rotation.x=Math.PI/2;
 for(let i=0;i<12;i++){const phi=i*Math.PI/6;const tick=box(face,.62*Math.sin(phi),.62*Math.cos(phi),.13,.045,i%3===0?.13:.076,.018,0x4b537c);tick.rotation.z=-phi}
 bake(a);const hour=group(face),minute=group(face);
 box(hour,0,.16,.155,.065,.36,.032,0x63537a);box(minute,0,.235,.17,.046,.50,.026,0x464f77);ball(face,0,0,.21,.075,.075,.035,0xd97b69);
 return (now)=>{const mins=now.getMinutes()+now.getSeconds()/60;hour.rotation.z=-(now.getHours()%12+mins/60)*Math.PI/6;minute.rotation.z=-mins*Math.PI/30}
}
function bunting(p,z,h){
 rod(p,[-5.3,h,z],[0,h-.7,z],.024,0x7e7d9d);rod(p,[0,h-.7,z],[5.3,h,z],.024,0x7e7d9d);
 for(let i=0;i<13;i++){let x=-4.92+i*.82,y=h-.7+.7*Math.abs(x)/5.3;
 const tri=new T.Shape();tri.moveTo(-.18,0);tri.lineTo(.18,0);tri.lineTo(.055,-.4);tri.closePath();
 const f=new T.Mesh(new T.ShapeGeometry(tri),new T.MeshBasicMaterial({color:[0xffdf74,0xfa9eb3,0x72d9ce][i%3],side:T.DoubleSide}));f.position.set(x,y,z);p.add(f)}
}
function createStreet(scene){
 const town=group(scene);
 const floor=new T.Mesh(new T.PlaneGeometry(14.3,66),new T.MeshStandardMaterial({map:checker(),roughness:.96}));floor.rotation.x=-Math.PI/2;floor.position.set(0,-.018,-18);floor.receiveShadow=true;town.add(floor);
 for(const k of [-1,1]){
  box(town,k*9,-.22,-18,7,.5,67,0xb6a0e9);
  box(town,k*5.55,.055,-18,.13,.15,65,0xffe39e);
  for(let z=-47;z<=9;z+=2){box(town,k*5.72,.055,z,.21,.12,1.04,0xf1c6f4)}
  for(let j=0;j<14;j++){
   const x=k*(11+(j%4)*1.18),z=-46+j*3.65,h=3+((j*13)%7)*1.3;
   const colors=[0xa19cdd,0x8eb7df,0xa7cce7,0xa4a4d7,0xb6b6e9];box(town,x,h/2-.25,z,2.2,h,2.2,colors[j%5]);
   box(town,x,h-.14,z,2.36,.23,2.34,colors[(j+1)%5]);
   for(let row=0;row<Math.floor(h/1.25);row++)for(let col=-1;col<2;col++)
     box(town,x+col*.56,.81+row*1.16,z+1.11,.30,.48,.03,row%3?0xceebee:0xd8e5e9)
  }
 }
 const shops=SHOPS.map(s=>{const g=decorateShop(scene,s.x,s.z,s.id,s.accent,s.wall);bake(g);return {...s,angle:g.rotation.y,group:g}});
 streetFurniture(town);
 for(const shop of shops){const p=porch(shop),marker=cyl(town,p.x,.015,p.z,.40,.40,.022,shop.accent,12);
  const edge=ring(town,p.x,.034,p.z,.33,.021,0xffebcb);edge.rotation.x=-Math.PI/2;
  box(town,p.x,.043,p.z,.22,.013,.05,0xffedcb).rotation.y=shop.x<0?.50:-.50;marker.receiveShadow=true}
 for(const {side:k,z:clearings} of CLEARINGS){
  for(let i=0;i<clearings.length;i++){const z=clearings[i];lamp(town,k*4.60,z);tree(town,k*6.32,z+.48,i)}
   for(let i=0;i<18;i++)box(town,k*2.62,.006,7-i*2.9,.135,.012,.47,0xe8bbff);
 }
 bunting(town,-12,5.5);bunting(town,-27,6.4);
 for(let i=0;i<17;i++){const x=-50+i*6.3,h=3+(i*13)%8;box(town,x,h*.5,-48-(i%3)*2,4.5,h,4,0x9fd1e4)}
 for(const v of [[-13,8,-32,1.5],[9,8.1,-25,1.25],[1,10,-38,1.6],[-7.8,5.6,-15,.75],[18,7,-36,1.25]])cloud(town,...v);
 bake(town);return shops;
}
function passer(scene,{side,x,z,span,style}){
 const p=group(scene),legs=[],face=style?0xc88769:0xffc69d,coat=style?0xef9b43:0xef8dad,hair=style?0x633b46:0x624358;
 box(p,0,1.24,0,.43,.4,.37,face);box(p,0,1.46,-.02,.45,.11,.40,hair);
 if(style){box(p,0,1.53,0,.48,.12,.43,0x677da8);box(p,.02,1.48,.22,.44,.041,.19,0x92a9bf)}
 else{box(p,-.18,1.32,-.04,.095,.29,.32,hair);ball(p,.11,1.60,-.09,.14,.13,.13,hair)}
 for(const k of [-1,1]){box(p,k*.10,1.28,.191,.034,.043,.015,0x3b304a);box(p,k*.23,.76,0,.11,.31,.16,coat);box(p,k*.23,.57,.02,.10,.08,.12,face);
 const l=group(p,k*.11,.58,0);box(l,0,-.23,0,.17,.45,.18,0x4e5877);box(l,0,-.45,.036,.18,.1,.24,0xffdec1);legs.push(l)}
 box(p,0,.82,0,.40,.49,.27,coat);box(p,0,.88,.147,.06,.31,.02,0xffdfac);
 box(p,.28,.42,.06,.23,.22,.14,0xefc287);rod(p,[.20,.52,.06],[.31,.59,.06],.018,0x775a57);
 p.remove(...legs);bake(p);legs.forEach(bake);p.add(...legs);
 p.rotation.y=side>0?-.8:.62;p.scale.setScalar(.83);p.position.set(x,0,z);
 return {p,z,span,legs,side}
}
function lights(scene){
 const base=new T.HemisphereLight(0xfffbf1,0xc3b4f3,1.60);scene.add(base);
 const sun=new T.DirectionalLight(0xfff0cf,2.05);sun.position.set(-9,14,6);sun.target.position.set(0,0,-3);scene.add(sun,sun.target);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-11,right:11,top:12,bottom:-12,near:.6,far:47});
 sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00035;sun.shadow.normalBias=.026;sun.shadow.camera.updateProjectionMatrix();
 const rim=new T.DirectionalLight(0xb1edff,.65);rim.position.set(4,5,-6);scene.add(rim);
 return {sun,hemi:base,rim};
}
function blob(p,x,z,w,d,alpha=.20){
 const c=document.createElement('canvas');c.width=c.height=96;const b=c.getContext('2d'),gr=b.createRadialGradient(48,48,4,48,48,46);
 gr.addColorStop(0,'rgba(46,21,83,'+alpha+')');gr.addColorStop(.61,'rgba(46,21,83,'+alpha*.74+')');gr.addColorStop(1,'rgba(46,21,83,0)');b.fillStyle=gr;b.fillRect(0,0,96,96);
 const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));
 m.rotation.x=-Math.PI/2;m.position.set(x,.012,z);p.add(m);return m;
}
function streetLabels(layer,shops,go){
 const tags=shops.map(shop=>{
  const good=itemBy(shop.id),button=document.createElement('button');
  const text=document.createElement('span'),amount=document.createElement('b');
  amount.textContent='¥'+price(good.cents);text.append(good.name,amount);button.append(text);
  button.className='window-tag';button.type='button';button.hidden=true;
  button.dataset.side=shop.x<0?'left':'right';button.style.setProperty('--tag-ink',good.dark);
  button.setAttribute('aria-label',shop.title+'，'+good.name+'，'+amount.textContent);
  button.onclick=()=>go(shop.id);layer.append(button);
  const anchor=(x,y,z)=>shop.group.localToWorld(new T.Vector3(x,y,z));
  return {shop,button,anchor:anchor(shop.x<0?1.86:-1.86,.54,1.75),
   left:anchor(-1.49,2.83,1.279),right:anchor(1.49,2.83,1.279)};
 });
 const p=new T.Vector3(),left=new T.Vector3(),right=new T.Vector3();
 return (camera,rider,w,h)=>{
  const occupied=new Set();
  for(const tag of tags){
   const {shop,button}=tag,side=button.dataset.side;
   p.copy(tag.anchor).project(camera);
   if(occupied.has(side)||Math.hypot(shop.x-rider.x,shop.z-rider.z)>17||p.z<=-1||p.z>=1||Math.abs(p.x)>1.08||Math.abs(p.y)>.85){button.hidden=true;continue}
   occupied.add(side);
   left.copy(tag.left).project(camera);right.copy(tag.right).project(camera);
   if(left.x>=-.98&&right.x<=.98&&(right.x-left.x)*w/2>=145){button.hidden=true;continue}
   button.hidden=false;
   const width=tag.width??(tag.width=button.offsetWidth);
   const pin=(p.x+1)*w/2,px=clamp(pin-(side==='left'?width-12:12),6,w-width-6);
   const py=(1-p.y)*h/2-12;
   if(py<h*.21||py>h*.64){button.hidden=true;continue}
   const position='translate('+Math.round(px)+'px,'+Math.round(py)+'px)';
   button.style.setProperty('--tip',Math.round(clamp(pin-px-4,6,width-15))+'px');
   button.style.setProperty('--position',position)
  }
 };
}
export function makeWorld(host,{onBell,onShop,onShelf,onNear,onSteer,onRolling,look}){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0x000000,0);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 host.append(renderer.domElement);
 const scene=new T.Scene();scene.fog=new T.FogExp2(0xb5e6ee,.021);
 const camera=new T.PerspectiveCamera(44,1,.1,120),shops=createStreet(scene),lit=lights(scene),sun=lit.sun;
 const sky=makeSky(scene,lit,shops,host.parentElement);let sunY=14;
 const office=makeOffice(scene);let officeOn=false,typeT=0;
 const windows=livingWindows(scene,shops),fadeArch=arch(scene),ride=makeStroll(),m=ride.motion;
 const labelLayer=document.getElementById('street-labels'),labelStores=streetLabels(labelLayer,shops,go);
 const keepRiderVisible=streetCamera(streetSolids(SHOPS));
 const people=WALKERS.map(route=>passer(scene,route)),setClock=clockStation(scene);
 let hero=rider(scene,look);hero.rig.position.set(0,0,.95);hero.rig.rotation.y=-.45;
 const shadow=blob(scene,.13,1.03,2.45,1.85,.32);
 const table=group(scene,TABLE.x,0,TABLE.z);table.rotation.y=TABLE.angle;
 box(table,0,.77,0,1.75,.14,.77,0xffb97d);box(table,0,.665,0,1.64,.08,.72,0xe98773);
 for(const x of [-.67,.67])for(const z of [-.24,.24])box(table,x,.34,z,.11,.64,.11,0x48a5a9);
 const keeps=new Map();for(const id of GOODS.map(g=>g.id)){
   const token=itemModel(table,id).root;token.scale.setScalar(.31);keeps.set(id,token)
 }
 function collection(counts){const owned=[...keeps].filter(([id])=>counts[id]>0);table.visible=owned.length>0;
   for(const [id,m] of keeps)m.visible=counts[id]>0;
   owned.forEach(([,m],i)=>{const n=owned.length,row=n>6?i%2:0,per=n>6?Math.ceil(n/2):n,k=n>6?Math.floor(i/2):i;m.scale.setScalar(n>6?.24:.31);m.position.set((k-(per-1)/2)*Math.min(.54,1.5/per),1.0,row?.17:(n>6?-.14:(i%2?.10:-.07)))});renderer.shadowMap.needsUpdate=true}
 collection({});
 for(const shop of shops)blob(scene,shop.x,shop.z+.8,5.6,4.2,.24);
 const goalFoot=ring(scene,0,.056,0,.39,.037,0xffdf83);goalFoot.rotation.x=-Math.PI/2;goalFoot.visible=false;
 const crumbs=[];for(let i=0;i<10;i++) {
   const g=group(scene);const m=box(g,0,0,0,.075,.075,.035,i%2?0xffdf50:0xffa8ba);m.rotation.z=.8;crumbs.push(g)
 }
 let wave=-20,drag=null,mode=0,frame=0,last=0,speedTime=0,clockMinute=-1;
 let active=false,near=null,camX=0,camZ=.95,focusShop=null,focusAmount=0,travelBlend=0,rollingDistance=0;
 let narrow=false,shadowX=0,shadowZ=.95,walkPhase=0,viewWidth=0,viewHeight=0;
 const aimCamera=new T.Vector3(),shopEye=new T.Vector3(),shopAim=new T.Vector3();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let portraitOn=false,portraitAmount=0;
 function placeCamera(){
  camera.position.set(camX*.64+(narrow?.20:.55),(narrow?3.03:2.8)+travelBlend*.65,camZ+(narrow?8.5:8.7));
  aimCamera.set(camX*.94,(narrow?.24:.59)+travelBlend*.35,camZ-2.15-travelBlend*.55);
  if(focusShop&&focusAmount>.001){
   const s=focusShop,side=Math.sign(s.x);
   shopEye.set(side*(narrow?.55:-2.0),narrow?3.7:3.95,s.z+(narrow?11.6:9.15));
   shopAim.set(s.x*.84,narrow?.89:1.15,s.z+.72);
   camera.position.lerp(shopEye,focusAmount);aimCamera.lerp(shopAim,focusAmount)
  }
  if(portraitAmount>.001){ // 捏人：镜头拉近到小人，画面往上让出底部面板
   shopEye.set(m.x+.35,narrow?1.8:1.75,m.z+(narrow?5.6:4.5));shopAim.set(m.x,1.3,m.z);
   camera.position.lerp(shopEye,portraitAmount);aimCamera.lerp(shopAim,portraitAmount);
   camera.setViewOffset(viewWidth,viewHeight,0,viewHeight*(narrow?.13:.15)*portraitAmount,viewWidth,viewHeight)
  }else if(camera.view?.enabled)camera.clearViewOffset();
  keepRiderVisible(m.x,m.z,camera.position);
  if(officeOn){const c=office.camera;camera.position.copy(narrow?c.narrowEye:c.eye);aimCamera.copy(narrow?c.narrowAim:c.aim);if(camera.view?.enabled)camera.clearViewOffset()}
  camera.lookAt(aimCamera);fadeArch(camera.position.z);
  camera.updateMatrixWorld();
 }
 function size(){const w=host.clientWidth,h=host.clientHeight;viewWidth=w;viewHeight=h;renderer.setSize(w,h,false);camera.aspect=w/h;
 narrow=w/h<.88;camera.fov=narrow?51:46;placeCamera();camera.updateProjectionMatrix();
 renderer.shadowMap.needsUpdate=true}
 const observer=new ResizeObserver(size);observer.observe(host);size();
 function cheer(){wave=speedTime;onBell?.()}
 function steer(x,z){if(!active||mode)return;ride.stick(x,z);onSteer?.(x,z)}
 function release(){drag=null;ride.stop();onSteer?.(0,0)}
 window.addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
 host.addEventListener('pointerdown',e=>{if(e.button!==0||drag||mode)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};host.setPointerCapture(e.pointerId)});
 host.addEventListener('pointermove',e=>{if(!active||drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>7)drag.moved=true;
  if(drag.moved)steer(dx/42,dy/42)});
 const ray=new T.Raycaster(),point=new T.Vector3();
 const hitbox=(x,y,z,w,h,d)=>new T.Box3(new T.Vector3(x-w/2,y-h/2,z-d/2),new T.Vector3(x+w/2,y+h/2,z+d/2));
 const tableBounds=hitbox(table.position.x,.69,table.position.z,1.72,1.38,.76);
 const bounds=shops.map(s=>({shop:s,box:hitbox(s.x,2.05,s.z+.2,4.55,4.4,3.75)}));
 const streetPlane=new T.Plane(new T.Vector3(0,1,0),0);
 function go(id){const shop=shops.find(s=>s.id===id);if(!shop)return;
  if(!active||near?.id===id){onShop?.(id);return}
  const p=porch(shop);ride.aim(p.x,p.z,shop)
 }
 host.addEventListener('pointerup',e=>{if(drag?.id!==e.pointerId)return;const tap=!drag.moved;drag=null;steer(0,0);if(tap){
   const r=host.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera);
   if(officeOn){cheer();return}
   const hits=[];
   function hit(box,act){if(ray.ray.intersectBox(box,point))hits.push({d:point.distanceTo(ray.ray.origin),act})}
   hit(hitbox(m.x,1.19,m.z,1.13,2.44,1.04),cheer);
   if(table.visible)hit(tableBounds,()=>onShelf?.());
   for(const b of bounds)hit(b.box,()=>go(b.shop.id));
   if(hits.length){hits.sort((a,b)=>a.d-b.d)[0].act();return}
   if(active&&ray.ray.intersectPlane(streetPlane,point))ride.aim(point.x,point.z)
  }});
 host.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)release()});
 host.addEventListener('pointercancel',release);
 function loop(ms){frame=requestAnimationFrame(loop);if(document.hidden||mode||ms-last<32)return;
 const dt=Math.min(.11,(ms-last)/1000||.016);last=ms;speedTime+=dt;
 let arrival=null;if(active)arrival=ride.update(dt);
 const speed=Math.hypot(m.vx,m.vz),move=clamp(speed/3.65,0,1),t=speedTime,fx=t-wave,wiggle=reduced?0:Math.sin(t*1.7);
 if((m.near?.id??null)!==(near?.id??null)){near=m.near;onNear?.(near)}
 camX+=(m.x-camX)*(1-Math.exp(-dt*7));camZ+=(m.z-camZ)*(1-Math.exp(-dt*7));
 const browsing=near&&!m.path&&speed<.35;
 if(browsing)focusShop=near;
 focusAmount+=((browsing?1:0)-focusAmount)*(1-Math.exp(-dt*(reduced?12:4.5)));
 travelBlend+=((active?1:0)-travelBlend)*(1-Math.exp(-dt*2));portraitAmount+=((portraitOn?1:0)-portraitAmount)*(1-Math.exp(-dt*5));placeCamera();
 goalFoot.visible=!!m.path;if(m.path){goalFoot.position.set(m.path.x,.056,m.path.z);goalFoot.scale.setScalar(.90+.10*Math.sin(t*4))}
 const minute=Math.floor(Date.now()/60000);if(minute!==clockMinute){setClock(new Date());clockMinute=minute}
 const sy=sky.update(dt,officeOn?office.window.x:camX,officeOn?office.window.z:camZ);if(sy!=null&&Math.abs(sy-sunY)>.05){sunY=sy;shadowX=1e9}
 if(Math.hypot((officeOn?office.seat.x:m.x)-shadowX,(officeOn?office.seat.z+1:m.z)-shadowZ)>.60){
  const sx=officeOn?office.seat.x:m.x,sz=officeOn?office.seat.z+1:m.z;sun.position.set(sx-9,sunY,sz+6);sun.target.position.set(sx,0,sz-3);renderer.shadowMap.needsUpdate=true;shadowX=m.x;shadowZ=m.z
 }
 if(!reduced)windows(t);
 people.forEach(({p,z,span,legs,side},i)=>{const angle=t*.36+i*2.6;p.position.z=z+(reduced?0:Math.sin(angle)*span);p.rotation.y=Math.sin(angle+Math.PI/2)>0?side*.28:Math.PI-side*.28;
 legs.forEach((l,j)=>{l.rotation.x=reduced?0:Math.sin(t*2.7+i+j*Math.PI)*.19})});
 hero.rig.position.set(m.x,0,m.z);shadow.position.set(m.x+.12,.012,m.z+.08);
 const face=portraitOn?.12:m.heading,turn=Math.atan2(Math.sin(face-hero.rig.rotation.y),Math.cos(face-hero.rig.rotation.y));
 hero.rig.rotation.y+=turn*(1-Math.exp(-dt*10));hero.rig.rotation.z=reduced?0:clamp(-turn*move*.13,-.13,.13);
 walkPhase+=speed*dt*2.8;const kick=reduced?0:Math.max(0,Math.sin(walkPhase))*move;
 hero.legs[0].rotation.x=kick*.53;hero.body.position.y=.27+wiggle*.015+kick*.024;
 hero.wheels.forEach(w=>w.rotation.z+=speed*dt/.216);
 rollingDistance+=speed*dt;if(rollingDistance>1.85){rollingDistance=0;onRolling?.()}
 hero.head.rotation.z=wiggle*.027;hero.head.rotation.y=.21+Math.sin(t*.55)*.095;
 const jump=fx>=0&&fx<.72?Math.sin(fx/.72*Math.PI):0;
 hero.rig.position.y=reduced?0:jump*.19;hero.head.rotation.z+=jump*.14;
 hero.scooter.visible=!officeOn;
 if(officeOn){ // 坐在工位上：腿收到桌下，身子随打字轻轻晃
  typeT+=dt;const busy=Math.max(0,Math.sin(typeT*.7))>.2,tap=busy&&!reduced?Math.abs(Math.sin(typeT*16))*.012:0;
  hero.rig.position.set(office.seat.x,jump*.12,office.seat.z);hero.rig.rotation.set(0,0,0);
  hero.body.position.y=.03+tap;hero.legs.forEach(l=>l.rotation.x=-1.45);
  hero.head.rotation.y=reduced?0:Math.sin(typeT*.35)*.12;hero.head.rotation.x=.08;
  shadow.position.set(office.seat.x+.12,.012,office.seat.z+.1)
 }else hero.head.rotation.x=0;
 const hx=hero.rig.position.x,hz=hero.rig.position.z;crumbs.forEach((g,i)=>{g.visible=fx>=0&&fx<.94&&!reduced;if(!g.visible)return;const u=fx/.94,a=i*2.399;g.position.set(hx+Math.cos(a)*u*1.08,1.42+u*1.57+Math.sin(a)*u*.6,hz+Math.sin(a)*u*.76);g.scale.setScalar(1-u);g.rotation.z=t*2+i});
 if(active)labelStores(camera,m,viewWidth,viewHeight);
 renderer.render(scene,camera);if(arrival)onShop?.(arrival.id)}
 frame=requestAnimationFrame(loop);
 const headPoint=new T.Vector3();
 // 挂机时自己骑去某家店门口（不弹商品），或在街上随便溜一圈
 function wander(id){if(!active||mode)return;const shop=shops.find(s=>s.id===id);
  if(shop){const p=porch(shop);ride.aim(p.x,p.z,null)}else ride.aim((Math.random()-.5)*3,-Math.random()*30)}
 // 换形象：重新拼一个小人，放回原地
 function setLook(next){const old=hero.rig;hero=rider(scene,next);hero.rig.position.copy(old.position);hero.rig.rotation.copy(old.rotation);
  old.removeFromParent();old.traverse(o=>{if(o.isMesh&&o.material.map)o.material.map.dispose()});renderer.shadowMap.needsUpdate=true;wave=speedTime}
 return {cheer,collection,go,steer,release,wander,setLook,portrait(v){portraitOn=v},
  office(v){if(officeOn===v)return;officeOn=v;release();shadowX=1e9;renderer.shadowMap.needsUpdate=true},officeScreen(d){office.draw(d)},get inOffice(){return officeOn},
  get moving(){return !!m.path||Math.hypot(m.vx,m.vz)>.2},
  daylight(p,evening,rain,now){sky.set(p,evening,rain);if(now){sunY=sky.jump();shadowX=1e9}},
  heroScreen(){headPoint.set(m.x,2.45,m.z).project(camera);return {x:(headPoint.x+1)/2*viewWidth,y:(1-headPoint.y)/2*viewHeight}},key(code,down){return active&&!mode&&ride.key(code,down)},
  explore(v){if(active===v)return;active=v;labelLayer.hidden=!active||!!mode;release()},visibility(v){mode=v?0:1;labelLayer.hidden=!active||!v;release();last=performance.now()},
  dispose(){cancelAnimationFrame(frame);observer.disconnect();renderer.dispose()}};
}


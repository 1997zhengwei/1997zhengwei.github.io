import * as T from './vendor/three.module.js';
import {group,box,cyl,ball,ring,rod,decal,bake,itemModel} from './art.mjs';
import {price} from './rules.mjs';
import {BENCHES} from './street-layout.mjs';
const cream=0xffedc6,brass=0xedab49,jade=0x247d7b;
const glass=new T.MeshPhongMaterial({color:0xd5fff6,transparent:true,opacity:.20,shininess:95,depthWrite:false});
function blossom(p,x,y,z,color,size=.1){
 const g=group(p,x,y,z);
 for(let i=0;i<5;i++){const a=i*2*Math.PI/5;ball(g,Math.cos(a)*size,Math.sin(a)*size,.015,size*.77,size*.77,size*.42,color)}
 ball(g,0,0,.06,size*.62,size*.62,size*.44,0xffbe4b)
}
function bouquet(p,x,z,shade){
 cyl(p,x,.39,z,.245,.16,.52,shade,12);cyl(p,x,.64,z,.259,.254,.047,cream);
 for(let i=0;i<5;i++){const a=i*2.4,xx=x+Math.sin(a)*.21,zz=z+Math.cos(a)*.14,y=.94+.12*Math.cos(i);
  rod(p,[x,.52,z],[xx,y,zz],.016,0x398869);blossom(p,xx,y,zz,i%2?0xf4789a:0xffdd91,.083)}
}
function candyJar(p,x,c){
 cyl(p,x,.64,1.57,.22,.22,.07,brass);cyl(p,x,1.17,1.57,.23,.23,.065,brass);
 const jar=cyl(p,x,.905,1.57,.205,.205,.49,cream);jar.material=glass;jar.castShadow=false;
 for(let i=0;i<14;i++){const a=i*2.399;ball(p,x+Math.cos(a)*.12,.716+i*.025,1.57+Math.sin(a)*.12,.064,.061,.057,i%3?c:cream)}
 ball(p,x,1.24,1.57,.056,.062,.056,brass)
}
function poster(p,x,color){
 box(p,x,1.33,1.43,.73,.96,.1,brass);
 decal(p,x,1.33,1.488,.64,.87,(c,w,h)=>{
  c.fillStyle=color?'#304463':'#67425d';c.fillRect(0,0,w,h);c.fillStyle=color?'#f8ac76':'#ffe4a2';
  c.beginPath();c.arc(w*.64,h*.36,h*.17,0,Math.PI*2);c.fill();
  for(let j=0;j<4;j++){c.fillStyle=['#98c4ba','#709ba2','#586986','#433452'][j];c.beginPath();c.moveTo(0,h);c.lineTo(0,h*(.50+j*.06));c.lineTo(w*(.34+j*.09),h*(.30+j*.12));c.lineTo(w,h*.7);c.lineTo(w,h);c.fill()}
  c.fillStyle='#fff4d2';c.font='bold 25px Arial';c.fillText(color?'MOON EXPRESS':'ROSE BAY',11,h-13)
 },200,270)
}
export function finishShop(g,id){
 for(const k of [-1,1]){
  box(g,k*1.94,1.31,1.34,.125,1.66,.12,cream);
  box(g,k*1.93,.49,1.39,.21,.22,.18,brass);
  box(g,k*1.91,1.90,1.48,.12,.22,.12,brass);
  ball(g,k*1.91,1.91,1.56,.091,.116,.081,0xffeab0)
 }
 if(id==='candy'){
  box(g,0,.58,1.53,3.5,.1,.50,0xf3b0b5);
  [-1.48,-.98,.98,1.48].forEach((x,i)=>candyJar(g,x,[0xff7c94,0xfacd61,0x81dbc1,0xc59ce5][i]));
  for(const k of [-1,1]){rod(g,[k*1.91,.37,1.48],[k*1.91,2.12,1.48],.09,cream);
   for(let n=0;n<6;n++){const stripe=cyl(g,k*1.91,.56+n*.26,1.48,.093,.093,.12,0xf88b9f);stripe.rotation.z=.2}}
 }
 if(id==='ticket'){
  // Deep stepped marquee with amber bulbs, and one vertical Deco fin on each side.
  box(g,0,2.42,1.65,4.11,.17,1.08,0xbd555d);
  box(g,0,2.52,1.67,3.99,.09,.98,0xffc47e);
  for(let i=0;i<17;i++)ball(g,-1.88+i*.235,2.40,2.19,.044,.044,.034,0xffedb1);
  for(const k of [-1,1])for(let j=0;j<3;j++){
   const h=.75+.21*j;box(g,k*(1.92-.12*j),2.64+h*.28,1.18,.095,h,.16,j%2?0xf6aa73:0xb64f70)
  }
  poster(g,-1.06,1);poster(g,1.08,0);
  box(g,0,.86,1.57,1.04,.56,.37,0xbe536d);box(g,0,1.14,1.65,1.18,.11,.45,cream);
  for(let i=0;i<12;i++)ball(g,-1.62+i*.295,2.52,1.28,.052,.052,.034,0xffe6a1);
  for(const k of [-1,1]){const x=k*1.28;for(const z of [2,2.65]){cyl(g,x,.22,z,.13,.18,.15,brass);rod(g,[x,.27,z],[x,.79,z],.033,brass);ball(g,x,.82,z,.07,.07,.07,cream)}
   rod(g,[x,.71,2],[x,.58,2.32],.033,0xb65074);rod(g,[x,.58,2.32],[x,.71,2.65],.033,0xb65074)}
 }
 if(id==='flowers'){
  const roof=group(g,0,2.7,-.23);
  for(const k of [-1,1]){const pane=box(roof,k*.83,.24,0,1.8,.065,1.56,0x97d8c6);pane.rotation.z=-k*.30;
   for(const z of [-.79,0,.79])rod(roof,[0,.51,z],[k*1.72,.003,z],.035,cream)}
  rod(roof,[0,.52,-.88],[0,.52,.88],.046,jade);
  box(g,0,.36,1.69,3.53,.18,.77,0xc48c65);
  [-1.44,-.92,.92,1.44].forEach((x,j)=>bouquet(g,x,1.72,[jade,0xefa383,0x8896bd][j%3]));
  for(const k of [-1,1]){rod(g,[k*1.7,2.4,1.72],[k*1.7,1.83,1.72],.017,brass);cyl(g,k*1.7,1.79,1.74,.18,.12,.19,0xebac82);
   for(let i=0;i<5;i++)ball(g,k*1.7+Math.sin(i*1.7)*.14,1.64-i*.066,1.77,.075,.105,.054,0x449e7b)}
 }
}
// Each hero sample sits at counter height, with the same model as the redeemable gift.
export function displayGoods(g,good){
 const displays={
  donut:{x:.12, y:1.20, scale:.73, tilt:-.15},
  latte:{x:.12, y:1.10, scale:.83, tilt:0},
  candy:{x:0, y:1.14, scale:.91, tilt:.10},
  ticket:{x:0, y:1.54, scale:.82, tilt:-.16},
  flowers:{x:0, y:1.12, scale:.90, tilt:.08}
 };
 const {x,y,scale,tilt}=displays[good.id];
 if(good.id!=='ticket'){
  const tray=group(g,x,good.id==='candy'?.67:.61,1.68);
  const rim=cyl(tray,0,0,0,.61,.56,.09,brass);
  const top=cyl(tray,0,.052,0,.58,.58,.025,cream);
  rim.scale.z*=.67;top.scale.z*=.67;
 }
 const sample=itemModel(g,good.id).root;
 sample.position.set(x,y,1.69);sample.scale.setScalar(scale);sample.rotation.z=tilt;
 if(good.id==='candy'){
  for(const k of [-1,1])rod(g,[x+k*.22,.72,1.68],[x+k*.26,.95,1.68],.028,brass);
 }
 // Paint name and price on one sign so they keep their spacing as the camera moves.
 decal(g,0,2.83,1.279,2.98,.43,(c,w,h)=>{
  c.fillStyle=good.dark;c.fillRect(0,0,w,h);
  c.textAlign='center';c.textBaseline='middle';
  c.font='900 84px "Microsoft YaHei",sans-serif';c.fillStyle='#fff8e5';
  c.fillText(good.name,265,h*.50,495);
  c.fillStyle='#fff0bd';c.beginPath();c.roundRect(525,12,170,h-24,24);c.fill();
  c.fillStyle='#493651';c.font='bold 62px Arial';c.fillText('¥'+price(good.cents),610,h*.52,154);
 },720,104);
}
export function streetFurniture(town){
 // A tiled plaza and shallow fountain frame the terminus beside the clock station.
 const plaza=group(town,5.25,0,-31.45);
 cyl(plaza,0,.10,0,1.60,1.64,.20,0xc993b0,32);
 cyl(plaza,0,.25,0,1.42,1.5,.19,0xffd9ad,32);
 cyl(plaza,0,.36,0,1.31,1.31,.055,0x72d3d3,32);
 const lip=ring(plaza,0,.39,0,1.39,.091,cream);lip.rotation.x=Math.PI/2;
 cyl(plaza,0,.69,0,.17,.35,.66,0xe7ae89,12);
 cyl(plaza,0,1.04,0,.64,.29,.23,0xffdab1,24);cyl(plaza,0,1.17,0,.58,.58,.035,0x94e0db,24);
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5,x=Math.cos(a),z=Math.sin(a);
  const path=new T.QuadraticBezierCurve3(new T.Vector3(x*.47,1.16,z*.47),new T.Vector3(x*.87,1.33,z*.87),new T.Vector3(x*1.02,.39,z*1.02));
  plaza.add(new T.Mesh(new T.TubeGeometry(path,10,.021,5,false),new T.MeshBasicMaterial({color:0xd5f3ee})))}
 for(const [x,z] of BENCHES){
  const b=group(town,x,0,z);b.rotation.y=x>0?-1.1:1.1;
  for(let i=0;i<3;i++)box(b,0,.54,-.18+i*.17,1.72,.105,.12,0xe5ae77);
  for(const k of [-1,1]){box(b,k*.64,.28,0,.09,.52,.44,jade);rod(b,[k*.65,.42,-.26],[k*.65,.96,-.34],.042,jade)}
  for(let i=0;i<2;i++)box(b,0,.76+i*.17,-.31,1.69,.12,.086,0xefa979);
  const f=group(town,x,0,z+1.37);box(f,0,.22,0,.63,.42,1.06,0xf1c598);
  box(f,0,.44,0,.69,.075,1.12,cream);
  for(let i=0;i<5;i++){const xx=Math.sin(i*3.6)*.18,zz=-.39+i*.19;ball(f,xx,.55,zz,.17,.16,.16,0x59ac87);
   blossom(f,xx,.65,zz+.07,i%2?0xff99a6:0xffd57a,.064)}
 }
}
export function livingWindows(scene,shops){
 const animated=[];
 for(const s of shops){
  const p=group(scene,s.x,0,s.z);p.rotation.y=s.angle;
  if(s.id==='latte'){
   const steam=[];
   for(let i=0;i<3;i++){
    const curve=new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(-.046,.10,.01),new T.Vector3(.048,.21,0),new T.Vector3(.016,.31,0)]);
    const fog=new T.Mesh(new T.TubeGeometry(curve,12,.013,5,false),new T.MeshBasicMaterial({color:0xfffbed,transparent:true,depthWrite:false}));
    p.add(fog);steam.push(fog)
   }
   animated.push(t=>steam.forEach((m,i)=>{const u=(t*.52+i/3)%1;m.position.set(-.99+i*.064+Math.sin(t+i)*.038,1.02+u*.32,1.61);m.material.opacity=.65*Math.sin(Math.PI*u);m.scale.y=.65+u*.48}))
  }
  if(s.id==='flowers'){
   const pin=group(p,1.55,1.65,2.04);rod(p,[1.55,.38,2.03],[1.55,1.65,2.03],.029,brass);
   for(let i=0;i<4;i++){const petal=group(pin);petal.rotation.z=i*Math.PI/2;const blade=box(petal,.10,.17,0,.22,.29,.054,[0xffbe70,0xf997af,0x89d8c4,0xa89bdb][i]);blade.rotation.z=-.31}
   ball(pin,0,0,.058,.07,.07,.06,brass);bake(pin);animated.push(t=>pin.rotation.z=t*.65)
  }
 }
 return t=>animated.forEach(fn=>fn(t));
}

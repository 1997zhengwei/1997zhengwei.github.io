import * as T from './vendor/three.module.js';
import {group,cyl,rod,ring,itemModel} from './art.mjs';
import {GOODS} from './rules.mjs';
const cap=(x)=>Math.max(0,Math.min(1,x)),ease=x=>{x=cap(x);return x*x*(3-2*x)};
export function workshop(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});renderer.setPixelRatio(1);
 renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;const scene=new T.Scene();
 scene.add(new T.HemisphereLight(0xfff6ed,0xebcde7,1.72));const key=new T.DirectionalLight(0xfff0d9,2.2);key.position.set(-3,5,6);scene.add(key);
 const rim=new T.DirectionalLight(0xb8f5ff,.75);rim.position.set(3,2,-3);scene.add(rim);
 const cam=new T.OrthographicCamera(-1.5,1.5,1.3,-1.3,.1,50);cam.position.set(1.0,1.1,5.8);cam.lookAt(0,.075,0);
 const objects=new Map(),thumbs={};
 const display=group(scene);cyl(display,0,-.82,0,1.27,1.21,.13,0xeab0de,64);cyl(display,0,-.735,0,1.25,1.25,.052,0xffe8e1,64);
 for(const item of GOODS){const model=itemModel(scene,item.id);objects.set(item.id,model);model.root.visible=false}
 const pour=group(scene);const jug=group(pour,.62,1.38,0);
 cyl(jug,0,0,0,.25,.22,.37,0xf1b66b);cyl(jug,0,.187,0,.25,.25,.04,0xffe9b3);cyl(jug,0,.215,0,.20,.20,.016,0x884839);ring(jug,.241,0,0,.12,.035,0xeead6a);jug.rotation.z=.9;
 const stream=rod(pour,[.42,1.29,0],[.11,.48,0],.038,0xad6a41);pour.visible=false;
 let current=null,frame=0,t0=0,el=null,active=false,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const canvas=renderer.domElement;
 function draw(id,t,thumb=false){
  const model=objects.get(id);if(!model)return;const {parts,root}=model;
  for(const m of objects.values())m.root.visible=m===model;
  display.visible=!thumb;pour.visible=false;root.rotation.set(0,-.14,.02);root.position.set(0,0,0);
  const u=cap(t/1.9),pulse=Math.sin(u*Math.PI),done=ease((u-.63)/.34);
  if(!thumb){root.position.y=.03+pulse*.06;root.rotation.y=-.14+Math.sin(u*Math.PI*2)*.13}
  if(id==='candy'){for(const [k,o] of [[1,parts.right],[-1,parts.left]]){
    const pull=thumb?0:ease((u-.11)/.65);o.position.x=k*(.54+pull*.45);o.rotation.x=k*pull*1.72;o.rotation.z=k*.12*pull;
   }parts.core.rotation.y=thumb?0:pulse*.85}
  if(id==='donut'){for(let i=0;i<parts.sprinkles.length;i++){const {s,y}=parts.sprinkles[i],fall=thumb?1:ease((u-.12-(i%8)*.041)/.37);s.position.y=y+(1-fall)*.87;s.scale.y=.034*fall}}
  if(id==='latte'){
   for(let i=0;i<parts.ice.length;i++){const f=thumb?1:ease((u-i*.064)/.23);parts.ice[i].position.y=.58+(1-f)*.75+(.055*Math.sin(u*23-i)*pulse)}
   pour.visible=!thumb&&u>.17&&u<.90;if(pour.visible){const amp=Math.sin((u-.17)/.73*Math.PI);pour.scale.setScalar(Math.min(1,amp*4));stream.visible=u>.23&&u<.79}
  }
  if(id==='ticket'){const a=thumb?0:ease((u-.36)/.43);parts.stub.position.set(.57+a*.29,-a*.22,a*.17);parts.stub.rotation.z=-a*.34;root.rotation.z+=Math.sin(Math.min(u/.56,1)*Math.PI)*.11}
  if(id==='flowers'){parts.blooms.forEach((b,i)=>{const f=thumb?1:ease((u-i*.052)/.56);b.scale.setScalar(.43+.57*f);b.rotation.z=Math.sin(i)*(.44-.44*f)})}
  // —— 新上架商品的小动画 ——
  if(id==='lollipop'){parts.head.rotation.z=thumb?0:ease(u/.85)*Math.PI*4}
  if(id==='cotton'){parts.fluff.forEach((b,i)=>{const f=thumb?1:ease((u-i*.035)/.3);b.visible=f>.02;b.scale.set(.24*f,.21*f,.22*f)});parts.cloud.rotation.y=thumb?0:u*Math.PI*2.5}
  if(id==='bun'){root.scale.y=thumb?1:1-.12*Math.sin(Math.min(1,u/.3)*Math.PI);parts.steam.forEach((b,i)=>{const k=thumb?0:((u*1.6+i*.33)%1);b.visible=!thumb;b.position.y=.5+k*.7;b.scale.setScalar(.09*(1-k)+.03)})}
  if(id==='cake'){const f=thumb?1:ease(u/.45),bounce=thumb?0:Math.max(0,Math.sin((u-.45)/.25*Math.PI))*(u>.45&&u<.7?.08:0);parts.berry.position.y=.3+(1-f)*1.1+bounce;parts.berry.rotation.y=thumb?0:u*4}
  if(id==='cocoa'){parts.mallows.forEach((m,i)=>{const f=thumb?1:ease((u-i*.12)/.3);m.position.y=.33+(1-f)*.9});parts.steam.forEach((b,i)=>{const k=thumb?0:((u*1.3+i*.33)%1);b.visible=!thumb;b.position.y=.55+k*.7;b.position.x=(i-1)*.18+Math.sin(k*6+i)*.05;b.scale.setScalar(.08*(1-k)+.02)})}
  if(id==='milktea'){const f=thumb?1:ease((u-.1)/.35);parts.straw.position.y=(1-f)*.7;root.rotation.z+=thumb?0:(u>.42&&u<.6?Math.sin((u-.42)/.18*Math.PI*3)*.05:0)}
  if(id==='soda'){const f=thumb?1:ease((u-.08)/.25);parts.tab.rotation.x=-f*1.2;parts.bubbles.forEach((b,i)=>{const k=thumb?0:cap((u-.3-i*.04)/.55);b.visible=k>0&&k<1;b.position.y=.5+k*1.1;b.position.x=Math.cos(i*2.4)*.15+Math.sin(k*9+i)*.05})}
  if(id==='popcorn'){parts.pops.forEach(({b,y},i)=>{const k=thumb?1:cap((u-.05-i*.028)/.18),hop=thumb?0:Math.sin(k*Math.PI)*.35;b.visible=k>0;b.position.y=y-(1-k)*.3+hop})}
  if(id==='sunflower'){parts.head.rotation.y=thumb?0:(1-ease(u/.6))*1.2;parts.petals.forEach((p,i)=>{const f=thumb?1:ease((u-.1-i*.025)/.35);p.scale.setScalar(.3+.7*f)})}
  if(id==='succulent'){parts.leaves.forEach(({g,ring},i)=>{const f=thumb?1:ease((u-(2-ring)*.18-i*.01)/.4);g.scale.setScalar(.2+.8*f)})}
  if(!thumb)root.rotation.z+=done*.035;
  renderer.render(scene,cam);
 }
 function initThumbs(){renderer.setSize(240,176,false);cam.left=-1.39;cam.right=1.39;cam.top=1.02;cam.bottom=-1.02;cam.updateProjectionMatrix();
 for(const g of GOODS){draw(g.id,2,true);thumbs[g.id]=canvas.toDataURL('image/png')}}
 initThumbs();
 function setSize(){if(!el)return;const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(Math.round(w*Math.min(1.6,devicePixelRatio)),Math.round(h*Math.min(1.6,devicePixelRatio)),false);
 const half=1.38;cam.top=half;cam.bottom=-half;cam.left=-half*w/h;cam.right=half*w/h;cam.updateProjectionMatrix();lastDraw=-1}
 let ro=null,lastDraw=-1;
 function close(){cancelAnimationFrame(frame);active=false;ro?.disconnect();canvas.remove();el=null}
 function start(id,target){
  close();current=id;el=target;target.append(canvas);active=true;setSize();ro=new ResizeObserver(setSize);ro.observe(el);
  function loop(now){if(!active)return;const t=reduce?2:Math.min(2,Math.max(0,(now-t0)/1000));
   if(!document.hidden&&(lastDraw<0||Math.abs(t-lastDraw)>.03||t===2&&lastDraw!==2)){draw(current,t);lastDraw=t}
   frame=requestAnimationFrame(loop)}
  lastDraw=-1;t0=performance.now();frame=requestAnimationFrame(loop);
 }
 return {thumbs,start,again(){t0=performance.now()},close};
}


import * as T from 'three'
import {shower} from './shower.mjs'
import {flux} from './flux.mjs'
import {cosmos} from './cosmos.mjs'
import {conduit} from './conduit.mjs'
import {radial,air,clamp} from './orbit.mjs'

function shadow(){
 const plane=document.createElement('canvas');plane.width=128;plane.height=256
 const c=plane.getContext('2d')
 c.fillStyle='#060524';c.globalAlpha=.069
 for(let i=0;i<23;i++){
  c.beginPath();c.ellipse(64,128,64-i*1.46,128-i*2,0,0,Math.PI*2);c.fill()
 }
 return new T.Mesh(new T.PlaneGeometry(3.4,5.2).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
  transparent:true,map:new T.CanvasTexture(plane),depthWrite:false
 }))
}
function tails(scene){
 const n=32,list=[],count=n*2
 const geo=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(count*3),3)
 const col=new T.BufferAttribute(new Float32Array(count*3),3)
 const faces=[]
 for(let i=0;i<n-1;i++){const p=i*2;faces.push(p,p+1,p+2,p+2,p+1,p+3)}
 geo.setAttribute('position',a);geo.setAttribute('color',col);geo.setIndex(faces)
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
 m.frustumCulled=false;scene.add(m)
 const c=new T.Color()
 return (p,home,skin)=>{
  m.visible=!home&&p.started&&p.s>2
  if(!m.visible){list.length=0;return}
  const {x,y,phi}=radial(p)
  if(list.length&&(list[0].s>p.s||list[0].s+12<p.s))list.length=0
  if(!list.length||list[0].s+.3<p.s){
   list.unshift({x,y,phi,s:p.s});list.length=Math.min(list.length,n)
  }
  c.set([0x2fdfff,0xff2baf,0xff9b15][skin])
  for(let i=0;i<n;i++){
   const o=list[Math.min(i,list.length-1)],f=clamp(1-(p.s-o.s)/9,0,1)
   const intensity=f*(p.boost>0?.83:p.flight?.8:.31)
   for(let j=0;j<2;j++){
    const dx=((j-.5)*1.56)*f,r=o.phi
    a.setXYZ(i*2+j,o.x+dx*Math.cos(r)-.28*Math.sin(r),o.y+dx*Math.sin(r)+.28*Math.cos(r),-o.s+1.66)
    col.setXYZ(i*2+j,c.r*intensity,c.g*intensity,c.b*intensity)
   }
  }
  a.needsUpdate=col.needsUpdate=true
 }
}
export function track(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.135,1500)
 scene.background=new T.Color(0x100d2c)
 const burst=shower(scene),orbit=cosmos(scene),rail=conduit(scene),car=flux(),ground=shadow(),ribbon=tails(scene)
 scene.add(car.root,ground)
 const blue=new T.DirectionalLight(0x5b9eff,2.25);blue.position.set(-6,5,2)
 const star=new T.DirectionalLight(0xfff7f0,2.49);star.position.set(5,6,6)
 const purple=new T.DirectionalLight(0xb478ff,3.08);purple.position.set(2,-4,-7)
 scene.add(blue,star,purple,new T.HemisphereLight(0xd6f9ff,0xffade6,1.4))
 const field=new T.Mesh(new T.SphereGeometry(1,22,16),new T.MeshBasicMaterial({color:0x6dffae,wireframe:true,transparent:true,opacity:.16,depthWrite:false}))
 field.scale.set(1.63,1.28,2.44);scene.add(field)
 let w=0,h=0
 function render(p,t,hz,home,skin,garage=false){
  if(w!==canvas.clientWidth||h!==canvas.clientHeight){
   w=canvas.clientWidth;h=canvas.clientHeight;camera.aspect=w/h
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(w,h,false)
  }
  const {x,y,phi}=radial(p)
  const flipping=p.flight?air(p)*Math.sign(p.flight.to-p.flight.from):0
  const boost=clamp(Math.max(p.boost,p.bolt,p.warp)*3,0,1)
  const angle=.7+Math.sin(t*.57)*.83
  orbit(t,p.s,home,p.level,p.route[Math.floor(p.s)],garage?angle-.44:0);rail(p,t,home);ribbon(p,home,skin);burst(p,t,home)
  car.root.position.set(x-.021*Math.sin(phi),y+.021*Math.cos(phi),-p.s)
  car.root.rotation.set(0,home?Math.PI:0,phi)
  car.animate(hz,p.started&&!p.done?p.speed:0,flipping,boost,p.hit,skin,p.model)
  field.position.set(x-.6*Math.sin(phi),y+.6*Math.cos(phi),-p.s);field.rotation.z=phi;field.visible=p.shield
  ground.position.copy(car.root.position);ground.rotation.z=phi;ground.visible=!p.flight&&!(p.hop>p.s)
  if(home){
   camera.fov=Math.max(39,Math.atan(2.52/(camera.aspect*6.58))*360/Math.PI)
   camera.position.set(3.72+.37*Math.sin(t*.45),-3.46+.17*Math.sin(t*.8),6.2)
   if(garage){
    const a=angle
    camera.position.set(6.5*Math.sin(a),-2.94,6.5*Math.cos(a))
    camera.fov=Math.max(48,Math.atan(2.75/(camera.aspect*6.1))*360/Math.PI)
   }
   camera.lookAt(0,-4.97,0)
  }else{
   // Translate gently towards the current wall. Never roll the horizon.
   const focal=Math.min(.836,.402/camera.aspect)*(1-clamp((p.speed-17)/55,0,1)*.075)
   camera.fov=2*Math.atan(.5/(focal*camera.aspect))*180/Math.PI
   const bounce=p.hit*p.hit*.19
   camera.position.set(x*.47+bounce*Math.cos(t*81),y*.47+bounce*Math.sin(t*96),-p.s+9.25)
   const now=p.route[Math.floor(p.s)],next=p.route[Math.floor(p.s)+13]
   const dx=next.yaw-now.yaw,dy=next.pitch-now.pitch
   camera.lookAt(clamp(dx*14,-2.9,2.9),clamp(dy*14,-2.9,2.9),-p.s-26)
   camera.rotateZ(-clamp(dx*.6,-.16,.16)+flipping*.04)
  }
  camera.updateProjectionMatrix()
  // Keep the downward lane just above the thumb controls on short previews.
  if(garage)camera.projectionMatrix.elements[9]=-.61
  else if(home)camera.projectionMatrix.elements[9]=-clamp((camera.aspect-.47)*.49,0,.136)
  if(!home)camera.projectionMatrix.elements[9]-=clamp((camera.aspect-.45)*.14+.055,.045,.103)*clamp((h-498)/82,.24,1)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  renderer.render(scene,camera)
 }
 return {render,stats:()=>({...renderer.info.render})}
}

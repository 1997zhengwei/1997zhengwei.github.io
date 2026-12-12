import * as T from 'three'
import {clamp,dist,large} from './rules.mjs'

// Screen up stays north. Aim and distance follow different springs so parking
// doesn't swing the world around when the driver reverses.
export function tracking(cam){
 const anchor=new T.Vector3(),proj=new T.Vector3()
 let state=null,rush=0,locked=0,vx=0,vz=0,boost=0,panX=0,panZ=0,extra=0
 function place(g,dt){
  const p=g.cars[0],fresh=state!==g
  state=g
  if(fresh)panX=panZ=extra=0
  const gain=k=>fresh?1:1-Math.exp(-k*dt)
  const wide=g.phase==='music'?clamp((g.t-g.cut+1.25)*.43,0,.47):1
  rush+=(wide-rush)*gain(5.4)
  locked+=(Number(p.locked)-locked)*gain(3.9)
  boost+=(Number(p.dash>0)-boost)*gain(6)
  const spread=rush*(1-locked)
  vx+=(clamp(p.vx,-14,14)-vx)*gain(5)
  vz+=(clamp(p.vz,-14,14)-vz)*gain(5)
  const behind=clamp(vz*.09,0,1)*(1-.72*spread)
  const last=g.round===g.slots.length
  const leanX=vx*.086,leanZ=vz*.115+behind*1.2
  anchor.x+=(p.x+leanX-anchor.x)*gain(14)
  anchor.z+=(p.z+leanZ-anchor.z)*gain(14)
  anchor.x=clamp(anchor.x,p.x-1.05,p.x+1.05)
  anchor.z=clamp(anchor.z,p.z-1.6,p.z+2.8)
  const f=clamp(.48/cam.aspect,.81,1.25)
  // Ease toward the final bay, keeping the driver's inputs screen-relative.
  const bay=g.remaining===1&&g.phase==='rush'&&!p.locked?g.bays.find(b=>b.open&&b.owner===null):null
  const dx=bay?bay.x-p.x:0,dz=bay?bay.z-p.z:0
  const easing=gain(bay?6:4)
  const width=clamp(cam.aspect/.47,.8,1.45)
  const radius=Math.max(Math.abs(dx)/width*2.85,dz>0?dz*2.25:-dz*1.43)
  extra+=((bay?clamp(radius-18,0,10):0)-extra)*easing
  panX+=(clamp(dx*.49,-4.6*width,4.6*width)-panX)*easing
  panZ+=(clamp(dz*.45,-2.6,4.7)-panZ)*easing
  const distance=(14.35+spread*(last?7.5:8.4)-locked*3.1+behind*2.7)*f+extra
  const framing=spread*spread
  const angle=(31+spread*16-locked*4+behind*5)*Math.PI/180
  const tilt=angle-(11.5-spread*8-locked*3-behind*6)*Math.PI/180
  // Reserve room for the entire vehicle, even broadside on a narrow display.
  const offsetZ=clamp(anchor.z+framing*panZ-p.z,-distance*.128,distance*.21)
  const depth=Math.cos(angle-tilt)*distance+offsetZ*Math.cos(tilt)-2.35*Math.sin(tilt)
  const margin=Math.max(.35,depth*.54*cam.aspect-2.12)
  const offsetX=clamp(anchor.x+framing*panX-p.x,-margin,margin)
  cam.position.set(p.x+offsetX,Math.sin(angle)*distance,p.z+offsetZ+Math.cos(angle)*distance)
  cam.rotation.set(-tilt,0,0)
  cam.fov=60+boost*4.5;cam.updateProjectionMatrix()
 }
 function marker(g,w,h){
  const p=g.cars[0]
  proj.set(p.x,2.35,p.z).project(cam)
  const out={x:(proj.x+1)*w/2,y:(1-proj.y)*h/2}
  if(p.locked||p.aim||g.phase!=='rush')return out
  const free=g.bays.filter(b=>b.open&&b.owner===null)
  let target=null,d=Infinity
  for(const b of free){
   const gap=dist(p,b)
   if(gap<d){target=b;d=gap}
  }
  if(!target)return out
  proj.set(target.x,0,target.z).project(cam)
  const x=(proj.x+1)*w/2,y=(1-proj.y)*h/2
  const top=Math.max(119,h*.16),bottom=h*.843
  if(proj.z<1&&x>=22&&x<=w-22&&y>=top&&y<=bottom)return out
  // Project a direction from the player's feet, including bays behind the lens.
  proj.set(p.x,0,p.z).project(cam)
  const ax=(proj.x+1)*w/2,ay=(1-proj.y)*h/2
  const dx=target.x-p.x,dz=(target.z-p.z)*Math.sin(-cam.rotation.x)
  const scale=Math.max(0,Math.min(dx?((dx>0?w-28:28)-ax)/dx:Infinity,
                       dz?((dz>0?bottom-12:top+14)-ay)/dz:Infinity))
  out.hint={x:clamp(ax+dx*scale,28,w-28),y:clamp(ay+dz*scale,top+14,bottom-12),a:Math.atan2(dz,dx),d:Math.ceil(d)}
  return out
 }
 return {place,marker}
}

export function rails(scene,print){
 const ribbon=print(512,64,(c,w,h)=>{
  c.fillStyle='#4a1449';c.fillRect(0,0,w,h)
  c.fillStyle='#ff467e';c.fillRect(0,5,w,h-10)
  c.fillStyle='#fff1ba'
  for(let x=-64;x<w;x+=64){
   c.beginPath();c.moveTo(x,54);c.lineTo(x+31,10);c.lineTo(x+63,10);c.lineTo(x+32,54);c.fill()
  }
 })
 ribbon.wrapS=T.RepeatWrapping
 const walls=[]
 for(let i=0;i<4;i++){
  const horizontal=i<2,sign=i%2?1:-1
  const root=new T.Group()
  const tex=ribbon.clone();tex.needsUpdate=true
  const kerb=new T.Mesh(new T.BoxGeometry(1,.52,.24),new T.MeshBasicMaterial({map:tex}))
  kerb.position.y=.26
  const neon=new T.Mesh(new T.BoxGeometry(1,.068,.29),new T.MeshBasicMaterial({color:0xffe9c6}))
  neon.position.y=.54
  const veil=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x251331,transparent:true,opacity:.66,depthWrite:false}))
  root.add(kerb,neon);scene.add(root,veil)
  if(!horizontal)root.rotation.y=Math.PI/2
  walls.push({root,veil,tex,horizontal,sign})
 }
 return (g,home)=>{
  for(const {root,veil,tex,horizontal,sign} of walls){
   const a=horizontal?'z':'x',b=horizontal?'x':'z'
   root.visible=veil.visible=!!(!home&&g.big&&large[a]-g.field[a]>.01)
   if(!root.visible)continue
   const edge=g.field[a],length=g.field[b]*2,depth=large[a]-edge
   root.position[a]=sign*edge;root.scale.x=length
   tex.repeat.x=length/6
   veil.position[a]=sign*(depth/2+edge);veil.position.y=.014
   veil.scale[a]=depth;veil.scale[b]=horizontal?2*large[b]:length
  }
 }
}

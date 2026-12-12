import * as T from 'three'
import {makeCar,makeKit} from './cars.mjs'
import {makeRoof} from './roof.mjs'
import {tracking,rails} from './follow.mjs'
import {field,large,dist} from './rules.mjs'
const pi=Math.PI
function print(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d');paint(ctx,w,h)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
function paving(n=4){
 const width=1280+(n-4)*288,height=1840+(n-4)*408
 return print(width,height,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,w,h)
  grad.addColorStop(0,'#633e74');grad.addColorStop(.42,'#423561');grad.addColorStop(1,'#2c2d56')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  let s=331;const rand=()=>((s=Math.imul(s,48271)>>>0)/4294967296)
  for(let i=0;i<120000*n/4;i++){
   c.fillStyle=i%2?'#f9a6df14':'#17113820'
   c.fillRect(rand()*w,rand()*h,rand()*4+1,rand()*4+1)
  }
  for(let i=0;i<h/110;i++){
   c.fillStyle='#1617344d';c.fillRect(0,i*110,w,2)
   c.fillStyle='#f6b4ff18';c.fillRect(0,i*110+2,w,2)
  }
  for(let j=0;j<w/110;j++){
   c.fillStyle='#17163842';c.fillRect(110*j,0,1.7,h)
  }
  c.lineWidth=7;c.strokeStyle='#f5b17a';c.strokeRect(16,16,w-32,h-32)
  for(let y of [42,h-94])for(let i=0;i<(w-96)/31;i++){
   c.fillStyle=i%2?'#d97388':'#ffdd99';c.beginPath()
   const x=i*31+40;c.moveTo(x,y+52);c.lineTo(x+22,y+52);c.lineTo(x+51,y);c.lineTo(x+29,y);c.fill()
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=208+i*288,y=308+j*408
   c.save();c.translate(x,y)
   c.fillStyle='#d9dbff0d';c.fillRect(-105,-132,210,264)
   c.strokeStyle='#d5dafa99';c.lineWidth=6;c.lineCap='round'
   c.beginPath();c.moveTo(-105,132);c.lineTo(-105,-132);c.lineTo(105,-132);c.lineTo(105,132);c.stroke()
   c.fillStyle='#d9dafa69';c.font='bold 58px monospace';c.textAlign='center'
   c.fillText('P'+(1+i+j*n).toString().padStart(2,'0'),0,19)
   c.fillStyle='#212443';c.fillRect(-66,-122,132,14)
   c.fillStyle='#f4a6a7';for(let n=-61;n<=51;n+=22)c.fillRect(n,-120,12,10)
   c.restore()
  }
  for(const y of Array.from({length:n-1},(_,j)=>512+j*408)){
   for(let x=100;x<w-90;x+=112){
    c.fillStyle='#ddd3fc69';c.fillRect(x,y-3,58,6)
   }
   for(let x of [64,w-64]){
    c.save();c.translate(x,y);c.scale(1,x<100?1:-1)
    c.fillStyle='#f1968ab3';c.beginPath();c.moveTo(0,-33);c.lineTo(25,-4)
    c.lineTo(9,-4);c.lineTo(9,31);c.lineTo(-9,31);c.lineTo(-9,-4);c.lineTo(-25,-4);c.fill();c.restore()
   }
  }
 })
}
function lamp(mine,occupied){
 return print(256,320,(c,w,h)=>{
  c.shadowBlur=27;c.shadowColor=mine?'#ffbf2d':'#00ffd9'
  c.fillStyle=mine?'#feb52f':occupied?'#5a477f':'#24f7ac'
  c.fillRect(7,7,w-14,h-14);c.shadowBlur=0
  c.fillStyle=mine?'#a55331':occupied?'#3c3553':'#078572'
  c.fillRect(18,18,w-36,h-36)
  if(!occupied){
   c.fillStyle='#0acea6';c.fillRect(22,24,w-44,h-45)
   c.fillStyle='#0c9681'
   for(let i=31;i<h-28;i+=28)c.fillRect(22,i,w-44,6)
  }
  c.font='1000 154px Arial';c.textBaseline='middle';c.textAlign='center';c.fillStyle=occupied?'#ffdd86':'#effffa';c.fillText(occupied?'✓':'P',w/2,h*.54)
  c.fillStyle=occupied?'#59476d':'#ffffff'
  for(const x of [1,w-36])for(const y of [0,h-12])c.fillRect(x,y,35,12)
 })
}
export function stage(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.1,240),follow=tracking(cam)
 scene.add(new T.HemisphereLight(0xfff1ff,0xef98b0,1.64))
 const sun=new T.DirectionalLight(0xffedca,2.02);sun.position.set(19,34,15);scene.add(sun)
 const side=new T.DirectionalLight(0x9fbaff,.76);side.position.set(-6,8,-12);scene.add(side)
 scene.background=new T.Color('#ffad92')
 const city=new T.Group()
 scene.add(city)
 const roof=makeRoof(city),boundary=rails(scene,print)
 function flat(w,h,tex,y=.01){
  const m=new T.Mesh(new T.PlaneGeometry(w,h).rotateX(-pi/2),new T.MeshBasicMaterial({map:tex}))
  scene.add(m);m.position.y=y;return m
 }
 const ground=flat(32,46,paving(),0),arena=flat(large.x*2,large.z*2,paving(6),0)
 const dye=['#ffffff','#d0e1ff','#ffc9ea','#d1fff2','#ffd49e']
 const tex=[lamp(false,false),lamp(false,true),lamp(true,true)]
 const bays=Array.from({length:36},()=>flat(5.25,6.55,tex[0],.009))
 const fleet=Array.from({length:32},(_,i)=>{const v=makeCar(i%16,i>=16);scene.add(v.root);return v})
 const junk=makeCar(16),kits=[null,null,...[2,3,4,5,6].map(makeKit)]
 scene.add(junk.root)
 let currentKit=null,lastCar=null
 const icy=new T.Color(0x41fff7),violet=new T.Color(0xe35dff)
 // Paired exhaust plumes only during the player's powered dash.
 const jet=new T.Group()
 for(const side of [-1,1]){
  for(const core of [0,1]){
   const pl=new T.Mesh(new T.ConeGeometry(core?.085:.157,core?.72:1.12,10),new T.MeshBasicMaterial({
    color:core?0xfffbd3:0x61faff,transparent:true,opacity:core?.95:.68,depthWrite:false,blending:T.AdditiveBlending
   }))
   pl.rotation.x=pi*.5
   pl.position.set(side*.616,.56,core?.36:.56);jet.add(pl)
  }
 }
 jet.position.z=2.08
 const spot=print(128,160,c=>{
  c.fillStyle='#063951';c.beginPath();c.arc(64,65,61,0,2*pi);c.fill()
  c.fillStyle='#45ffbc';c.beginPath();c.arc(64,63,54,0,2*pi);c.fill()
  c.beginPath();c.moveTo(36,112);c.lineTo(64,151);c.lineTo(92,112);c.fill()
  c.fillStyle='#094441';c.font='1000 83px Arial';c.textAlign='center';c.fillText('P',63,93)
 })
 const glowMap=print(64,128,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,'#29ffbd00');grad.addColorStop(1,'#3dffcc64')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
 })
 const cone=new T.CylinderGeometry(1.68,2.23,3.4,16,1,true)
 const shaft=new T.InstancedMesh(cone,new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),36)
 shaft.frustumCulled=false;scene.add(shaft)
 const pins=Array.from({length:36},()=>{
  const m=new T.Sprite(new T.SpriteMaterial({map:spot,depthWrite:false,transparent:true}))
  scene.add(m);return m
 })
 const accent=(geo,color)=>new T.Mesh(geo,new T.MeshBasicMaterial({color}))
 const halo=accent(new T.RingGeometry(1.96,2.18,48).rotateX(-pi/2),0xffeb69)
 const progress=accent(new T.RingGeometry(2.22,2.47,64).rotateX(-pi/2),0xffffff)
 const face=print(160,160,c=>{
  c.fillStyle='#381243';c.beginPath();c.arc(80,80,73,0,pi*2);c.fill()
  c.fillStyle='#ff70c6';c.beginPath();c.arc(80,77,67,0,pi*2);c.fill()
  c.fillStyle='#fff9db';c.font='bold 108px Arial';c.textAlign='center';c.fillText('♫',78,111)
 })
 const rings=new T.InstancedMesh(new T.RingGeometry(.85,1,24).rotateX(-pi/2),new T.MeshBasicMaterial({color:0xffeb9a,transparent:true,depthWrite:false}),10)
 rings.frustumCulled=false;scene.add(rings)
 const mat=new T.Matrix4()
 const coins=Array.from({length:10},()=>{
  const m=new T.Sprite(new T.SpriteMaterial({map:face,transparent:true,depthWrite:false}));m.scale.setScalar(2.38);scene.add(m);return m
 })
 const flare=print(256,256,c=>{
  const g=c.createRadialGradient(128,128,0,128,128,128)
  g.addColorStop(0,'#ffbb44c0');g.addColorStop(1,'#e6394a00')
  c.fillStyle=g;c.fillRect(0,0,256,256)
 })
 const glow=flat(8,8,flare,.013);glow.material.transparent=true;glow.material.depthWrite=false
 scene.add(halo,progress)
 const chips=new T.InstancedMesh(new T.BoxGeometry(.22,.11,.34),new T.MeshBasicMaterial(),100)
 chips.frustumCulled=false;chips.count=0;scene.add(chips)
 const pool=[],pivot=new T.Object3D(),colors=['#ffed41','#fff','#28fff2','#fb82db'].map(k=>new T.Color(k))
 function burst(x,z,big=false){
  for(let i=0;i<(big?44:12);i++){
   const a=Math.random()*pi*2,s=3+Math.random()*(big?10:5)
   pool.push({x,z,vx:Math.sin(a)*s,vz:Math.cos(a)*s,vy:Math.random()*8+3,t:0,color:colors[i%4]})
  }
 }
 function spray(dt){
  let count=0
  for(let j=pool.length-1;j>=0;j--){
   const f=pool[j],t=f.t+=dt
   const y=.9+f.vy*t-12*t*t
   if(y<0||count>=100){pool.splice(j,1);continue}
   pivot.position.set(f.x+t*f.vx,y,f.z+t*f.vz)
   pivot.rotation.set(t*8,f.x+t*11,t*14);pivot.updateMatrix()
   chips.setColorAt(count,f.color);chips.setMatrixAt(count++,pivot.matrix)
  }
  chips.count=count;chips.instanceMatrix.needsUpdate=true;if(chips.instanceColor)chips.instanceColor.needsUpdate=true
 }
 let W=0,H=0
 // Two ribbon strips follow the propelling wheels, in world space.
 const streaks=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),new T.MeshBasicMaterial({transparent:true,opacity:.83,depthWrite:false}),80)
 const wake=[],vivid=new T.Color(0xff769e),poolGold=new T.Color(0xffde65),slate=new T.Color(0x302349)
 streaks.frustumCulled=false;streaks.count=0;scene.add(streaks)
 function burn(c,dt,level){
  if(c.speed>5&&!c.locked&&(!wake.length||dist(wake.at(-1),c)>.16)){
   wake.push({x:c.x,z:c.z,theta:c.yaw,age:0,color:level===6?(c.dash>0?vivid:icy):level>=4&&c.dash>0?violet:c.dash>0?vivid:Math.abs(c.steer)>.4?slate:poolGold})
  }
  let n=0
  for(let i=wake.length-1;i>=0;i--){
   const m=wake[i],age=m.age+=dt
   if(age>.32||n>=80){wake.splice(0,i+1);break}
   const u=1-age/.32
   for(const side of [-1,1]){
    pivot.position.set(m.x-Math.sin(m.theta)*1.22+Math.cos(m.theta)*side*.78,.029,m.z+Math.cos(m.theta)*1.22+Math.sin(m.theta)*side*.78)
    pivot.rotation.set(0,-m.theta,0)
    pivot.scale.set(.24*u,1,.65*u)
    pivot.updateMatrix()
    streaks.setMatrixAt(n,pivot.matrix);streaks.setColorAt(n++,m.color)
   }
  }
  pivot.scale.setScalar(1)
  streaks.count=n;streaks.instanceMatrix.needsUpdate=true
  if(streaks.instanceColor)streaks.instanceColor.needsUpdate=true
 }

 function resize(){
  if(W===canvas.clientWidth&&H===canvas.clientHeight)return
  W=canvas.clientWidth;H=canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
  renderer.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()
 }
 function draw(g,home,t,dt,car=0,garage=false,level=g.tune.level){
  resize()
  const beat=g.phase==='music'||home?(1-(home?t:g.t)*2%1)**2:0
  const big=!home&&g.big
  city.scale.set(big?large.x/field.x:1,1,big?large.z/field.z:1)
  roof(t,beat,true)
  ground.visible=!big;arena.visible=big;boundary(g,home)
  const heroCar=level===1&&car===0?junk:fleet[car]
  const kit=kits[level]
  if(kit!==currentKit||heroCar!==lastCar){
   jet.removeFromParent()
   if(currentKit)currentKit.removeFromParent()
   if(lastCar)lastCar.equip(0)
   heroCar.equip(level)
   if(kit)heroCar.frame.add(kit)
   if(level>=4)heroCar.frame.add(jet)
   currentKit=kit;lastCar=heroCar
  }
  jet.visible=level>=4&&!home&&!g.cars[0].locked&&g.cars[0].dash>0
  jet.scale.z=.99+.15*Math.sin(t*42)
  junk.root.visible=false
  for(const v of fleet)v.root.visible=false
  for(const m of bays)m.visible=false
  for(const pin of pins)pin.visible=false
  shaft.count=0
  const player=g.cars[0]
  const slab=big?arena:ground
  slab.material.color.set(home?'#ffffff':dye[((g.round||1)-1)%dye.length])
  for(const c of g.cars){
   const v=!c.i?heroCar:fleet[c.i===car?0:c.i],m=v.root
   m.visible=home?c.i<=(garage?0:4):c.live
   if(!m.visible)continue
   if(home){
    const j=c.i
    m.position.set([0,-3.65,3.54,1.7,-1.8][j],0,[0,-3.9,-4.5,-7.7,-8.1][j])
    m.rotation.y=garage?pi+t*.78:[pi+.36+.085*Math.sin(.96*t),pi-.43,pi+.43,pi,pi][j]
   }else{
    m.position.set(c.x,0,c.z);m.rotation.y=-c.yaw
   }
   v.update(home?0:c.speed,home?0:c.steer,dt,!home&&c.brake,home?0:c.impact)
  }
  for(const b of g.bays){
   const m=bays[b.i]
   m.visible=!home&&b.open
   if(!m.visible)continue
   m.position.set(b.x,.009,b.z)
   m.material.map=tex[b.owner===null?0:b.owner===0?2:1]
   if(b.owner===null){
    const gap=dist(b,player)
    const pin=pins[b.i]
    const rear=b.z-player.z>1.5
    pin.visible=gap>3.4&&!player.locked&&gap<32&&!(rear&&Math.abs(b.x-player.x)<2.2)
    pin.material.opacity=rear?.83:1
    pin.position.set(b.x,3.33+.16*Math.sin(t*5),b.z)
    const size=rear?1.08:1.27+Math.min(1.05,gap*.052)
    pin.scale.set(size,size*1.25,1)
    if(gap>3.4&&!player.locked)shaft.setMatrixAt(shaft.count++,mat.makeTranslation(b.x,1.7,b.z))
   }
   m.material.color.setScalar(b.owner===null?.88+.12*Math.sin(t*13):1)
  }
  shaft.instanceMatrix.needsUpdate=true
  rings.count=0
  const pulse=Math.abs(g.t*2-Math.round(g.t*2)),double=pulse<.15
  rings.material.opacity=double?.87:.3
  for(let i=0;i<coins.length;i++){
   const m=coins[i],a=g.stars[i]
   // Three.js skips only visible === false. Unused sprites can retain an old pose.
   m.visible=!home&&g.phase==='music'&&a?.on===true
   if(m.visible){
    m.position.set(a.x,1.1+.26*Math.sin(t*6+i),a.z)
    m.material.rotation=.14*Math.sin(t*5+i)
    const gap=dist(a,player)
    const close=gap<6||a.z-player.z>0
    m.material.opacity=close&&a.z>player.z&&Math.abs(a.x-player.x)<2?.52:1
    m.scale.setScalar((close?1.42:1.95)+(double?.19:0))
    const size=1.58+pulse
    mat.makeScale(size,1,size);mat.setPosition(a.x,.057,a.z)
    rings.setMatrixAt(rings.count++,mat)
   }
  }
  rings.instanceMatrix.needsUpdate=true
  glow.visible=halo.visible=!home;progress.visible=!home&&player.park>0
  halo.position.set(player.x,.051,player.z);glow.position.set(player.x,.019,player.z)
  halo.material.color.set(player.locked?'#ffbd27':player.dash?'#fd73e0':'#ffee3e')
  progress.position.set(player.x,.05,player.z);progress.geometry.setDrawRange(0,Math.floor(64*player.park)*6)
  cam.position.set(2+Math.sin(t*.63)*.33,3.65,garage?8.18:cam.aspect>.58?8.3:7.5)
  cam.lookAt(0,garage?.69:cam.aspect>.58?.96:1.34,0)
  cam.fov=Math.max(garage?53:cam.aspect>.58?49:47,2*Math.atan(2.48/(cam.aspect*8))*180/pi);cam.updateProjectionMatrix()
  streaks.visible=!home
  if(!home)burn(player,dt,level);else wake.length=0
  spray(dt)
  if(g.replay){
   const bay=g.bays[g.replay.focus]||player
   const dx=bay.x-player.x,dz=bay.z-player.z
   const k=g.replay.progress,r=g.replay.tail
   const x=player.x+dx*.41,z=player.z+dz*.41
   const angle=g.replay.angle+.08+.26*k+.18*r
   const across=Math.abs(dx*Math.cos(angle)-dz*Math.sin(angle))
   const rad=7.85+Math.hypot(dx,dz)*.66+across*.42-r*.98
   cam.position.set(x+Math.sin(angle)*rad,rad*1.06+.5,z+Math.cos(angle)*rad)
   cam.lookAt(x,.8,z)
   cam.fov=Math.max(49,2*Math.atan(.31/cam.aspect)*180/Math.PI)
   cam.updateProjectionMatrix()
  }
  else if(!home)follow.place(g,dt)
  renderer.render(scene,cam)
  return home||g.replay?null:follow.marker(g,W,H)
 }
 return {draw,burst,clean(){pool.length=wake.length=0},info:()=>({...renderer.info.render})}
}


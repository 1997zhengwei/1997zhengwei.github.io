import {levels} from './levels.mjs'
import {palettes} from './colors.mjs'
import {clamp} from './rules.mjs'
import * as T from './vendor/three.module.js'
const C=T.Color,gray=new C('#e3e4ed'),skyPaper=new C('#fcf9f1')
// Each object belongs to one bend. The wave starts at the exact release position.
// Instance colours are kept on the GPU between waves, with no extra render pass.
export function workshop(c,backdrop,road,scene,canvas,pal){
 const groups=c.bends.map(()=>[]),fog=new C(pal[1]),blue=new C(pal[0]),water=new C(pal[2])
 const sea=backdrop.children.find(m=>!m.isInstancedMesh)
 const sample=c.path.filter((_,i)=>i%10===0)
 function attach(attr,i,x,z,s){
  let distance=Infinity
  if(s===undefined){
   for(let j=0;j<sample.length;j++){
    const m=sample[j],d=(x-m.x)**2+(z-m.z)**2
    if(d<distance){distance=d;s=j*10*c.ds}
   }
  }
  s=Math.max(0,s-35)
  let b=0
  c.bends.forEach((v,j)=>{if(Math.abs(v-s)<Math.abs(c.bends[b]-s))b=j})
  const col=new C().fromBufferAttribute(attr,i)
  const light=col.r*.26+col.g*.62+col.b*.12
  const base=gray.clone().multiplyScalar(.38+.59*light)
  groups[b].push({attr,i,x,z,col,base})
 }
 backdrop.traverse(mesh=>{
  if(!mesh.isInstancedMesh)return
  const mat=mesh.instanceMatrix.array
  for(let i=0;i<mesh.count;i++)attach(mesh.instanceColor,i,mat[i*16+12],mat[i*16+14])
 })
 const tmpRoad=new C(),stripe=new C(pal[6]),rg=road.geometry,attr=rg.attributes.color
 // Retain the contrast of the asphalt, finish line and drift markers.
 for(let i=0;i<attr.count;i++){
  const u=rg.attributes.position,co=tmpRoad.fromBufferAttribute(attr,i)
  if(Math.abs(co.r-stripe.r)>.001)continue
  if(Math.abs(co.g-stripe.g)>.001)continue
  attach(attr,i,u.getX(i),u.getZ(i))
 }
 const tmp=new C(),tint=new C()
 let last=null,preview=null,prevSky=''
 return (p,home,time)=>{
  const reset=last!==p||preview!==home
  last=p;preview=home
  let fill=0,local=0
  for(let j=0;j<groups.length;j++){
   const m=p.marks[j],age=m?time-m.time:0
   const q=m?.grade===2?1:m?.grade===1?.54:0
   fill+=q*clamp(age*1.35)
   if(q)local=Math.max(local,q*clamp(age*2)*clamp((4.4-age)/1.9))
   if(!reset&&(!q||groups[j].done))continue
   const pos=q?c.at(m.s):null
   for(const {attr,i,x,z,col,base} of groups[j]){
    const wave=q?age*194-Math.hypot(pos.x-x,pos.z-z):0
    const k=home?1:q*clamp(wave/17)
    tmp.copy(base).lerp(col,k)
    if(!home&&q&&wave>0&&wave<25)tmp.lerp(skyPaper,.48*Math.sin(wave/25*Math.PI))
    attr.setXYZ(i,tmp.r,tmp.g,tmp.b);attr.needsUpdate=true
   }
   groups[j].done=!!q&&age>6.6
  }
  const sat=home?1:Math.min(1,fill/c.bends.length+.66*local)
  scene.fog.color.copy(skyPaper).lerp(fog,sat)
  sea.material.color.copy(gray).lerp(water,sat)
  const key=Math.round(48*sat)
  if(prevSky!==key){
   prevSky=key
   canvas.style.background='linear-gradient(#'+tint.copy(gray).lerp(blue,sat).getHexString()+',#'+scene.fog.color.getHexString()+' 55%,#'+sea.material.color.getHexString()+')'
  }
 }
}
// The other cars only kick up tyre smoke. All coloured particles use the player's strokes.
export function sprays(scene){
 const tile=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),176)
 const smoke=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,opacity:.33,depthWrite:false,color:0xfffdfa}),50)
 for(let m of [tile,smoke]){m.frustumCulled=false;scene.add(m)}
 const emblems=levels.map(l=>sticker(l.id))
 const burst=Array.from({length:8},()=>{
  const sprite=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false}))
  sprite.visible=false;scene.add(sprite);return sprite
 })
 const o=new T.Object3D(),color=new C()
 function mark(mesh,a,x,y,z,r,w,h,d,col){
  if(mesh.count>=mesh.instanceMatrix.count)return
  o.position.set(x,y,z);o.rotation.set(r*.4,r,r*.64);o.scale.set(w,h,d);o.updateMatrix()
  mesh.setMatrixAt(mesh.count,o.matrix)
  if(col)mesh.setColorAt(mesh.count,color.set(col))
  mesh.count++
 }
 return (p,t,home,flight,ink)=>{
  tile.count=smoke.count=0;for(const s of burst)s.visible=false
  if(home||flight>.7)return
  const c=p.c,m=p.marks.at(-1),age=m?t-m.time:99
  for(const b of p.bots){
   if(Math.abs(b.s-p.s)>46||Math.abs(c.at(b.s).bend)<.21||b.s>=c.L)continue
   for(let i=0;i<8;i++){
    const v=(t*2.4+i*.233)%1,k=c.at(b.s-1.85-v*4,b.lane+(i%2?1:-1)*(.68+v*.26))
    mark(smoke,0,k.x,k.y+.15+v*.5,k.z,v*2,.09+v*.22,.08+v*.14,.19+v*.24)
   }
  }
  if(m?.grade&&age<2.45){
   for(let i=0;i<(m.grade===1?2:8);i++){
    const sprite=burst[i],u=age-.07*i
    if(u<0||u>=1.95)continue
    const depth=m.s+15+i*5.4+u*5-p.s
    if(depth<0)continue
    const size=(1.62+.13*(i%3))*clamp(u*5)*clamp(depth/8),side=i%2?1:-1
    const b=c.at(m.s+15+i*5.4+u*5,side*(4.8+1.45*Math.cos(u*3+i)))
    sprite.position.set(b.x,b.y+1.5+u*1.65+.73*Math.sin(4*u+i),b.z)
    sprite.visible=true;sprite.material.map=emblems[c.id]
    sprite.material.opacity=clamp((1.92-u)*2)
    sprite.material.rotation=.3*Math.sin(5*u+i)
    sprite.scale.set(size*(c.id===1?.72+.28*Math.sin(u*14):1),size,1)
   }
   const count=m.grade===1?37:m.combo>=3?82:60
   for(let i=0;i<count;i++){
    const u=age-i%13*.025
    if(u<0||u>2.08)continue
    const v=(.5+.5*Math.cos(i*13.1)),side=i%2?1:-1
    const depth=m.s+3+(i*19%49)+u*6-p.s
    if(depth<0)continue
    const b=c.at(p.s+depth,side*(2+(i*7%12)+Math.sin(u*3+i)*2))
    const y=.45+(i%6)*.39+Math.sin(u*1.49)*(.7+5*v)
    const size=(.14+.2*v)*clamp((2.08-u)*2)*clamp(depth/7)
    const col=palettes[p.theme][1+i%(m.grade===2?3:2)]
    mark(tile,0,b.x,b.y+y,b.z,u*5+i,size,size*.53,size*.25,col)
   }
  }
  if(p.boost>0||p.charge>.05){
   for(let i=0;i<33;i++){
    const v=(t*2.8+i*.137)%1,b=c.at(p.s-1.93-v*3.65,p.lane+(i%2?1:-1)*(.79+v*(i%6)*(p.boost>0?.54:.45))),r=.127*(1-v)
    mark(tile,0,b.x,b.y+.14+Math.sin(v*3.13)*(.12+i%7*.067),b.z,i,r,r,.112,palettes[p.theme][1+i%2])
   }
  }
  tile.instanceMatrix.needsUpdate=smoke.instanceMatrix.needsUpdate=true
  if(tile.instanceColor)tile.instanceColor.needsUpdate=true
 }
}


function sticker(id){
 const cv=document.createElement('canvas')
 cv.width=cv.height=128
 const g=cv.getContext('2d')
 g.translate(64,64);g.lineJoin='round';g.lineCap='round'
 function paint(path,col,border='#fff9e8',size=6){
  g.fillStyle=col;g.strokeStyle=border;g.lineWidth=size
  if(size)g.stroke(path)
  g.fill(path)
 }
 function dot(x,y,w,h,col,b=0,rot=0){
  const p=new Path2D();p.ellipse(x,y,w,h,rot,0,Math.PI*2)
  paint(p,col,'#fff9eb',b)
 }
 const symbol=(d,col)=>paint(new Path2D(d),col)
 const ink=levels[id].sky
 if(id!==0){
  const petals=[5,4,6,5,6,5,8,5,9,6,5,4,7,9,6,8][id]
  if([1,5,9,11].includes(id)){
   dot(0,0,40,40,ink[3],6);dot(0,0,28,28,ink[4]);dot(-10,-14,9,9,'white')
  }else if([4,10,13,14,15].includes(id)){
   for(let i=0;i<4;i++){symbol('M0 -56Q4 -7 30 0L0 5L-30 0Q-6 -9 0 -56',ink[4]);g.rotate(Math.PI*.5)}
   dot(0,0,12,12,ink[3],3)
  }else{
   for(let i=0;i<petals;i++){dot(0,-29,15,23,ink[3],4);g.rotate(Math.PI*2/petals)}
   dot(0,0,18,18,ink[4],4)
  }
 }else{
  for(let j=0;j<5;j++){
   symbol('M0 0Q-37 -43 -8 -53L0 -46L8 -53Q37 -43 0 0','#ff6697')
   g.rotate(Math.PI*.4)
  }
  dot(0,0,11,11,'#ffde40',5)
 }
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex
}

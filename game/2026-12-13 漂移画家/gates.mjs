import * as T from './vendor/three.module.js'
import {clamp,phase,ready} from './rules.mjs'
import {pair} from './colors.mjs'
import {part} from './poster.mjs'

const tau=2*Math.PI,navy=0x242041,white=0xfffdf0,green=0x38ff92
const yaw=k=>Math.atan2(-k.tx,-k.tz)
const solid=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
function piece(parent,geometry,material,x=0,y=0,z=0){
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);parent.add(mesh);return mesh
}
// A single reusable arch and a bend-length section of road move to the next cue.
export function gates(scene){
 const group=new T.Group(),arch=new T.Group(),ring=new T.Group()
 group.add(arch,ring);scene.add(group)
 const body=solid(navy),light=solid(white),dyes=[solid(white),solid(white)]
 const box=(parent,m,x,y,z,w,h,d)=>piece(parent,new T.BoxGeometry(w,h,d),m,x,y,z)
 const stream=[]
 for(let i=0;i<2;i++){
  const side=i?1:-1,x=side*7.78,m=dyes[i]
  box(arch,body,x,3.5,0,.69,7,.75)
  box(arch,m,x,3.65,.42,.41,6.6,.06)
  box(arch,light,x,.77,0,1.12,1.55,1.2)
  const bucket=new T.Group()
  bucket.position.set(side*5.95,7.06,.36)
  bucket.rotation.z=.78*side;bucket.rotation.x=.34;arch.add(bucket)
  function barrel(mat,h,r,y){piece(bucket,new T.CylinderGeometry(r,r*.96,h,20),mat,0,y)}
  barrel(body,2.2,1.21,0);barrel(light,1.85,1.25,0);barrel(m,1.45,1.27,0)
  barrel(body,.26,1.35,1.1);barrel(m,.1,1.21,1.22)
  const loop=piece(bucket,new T.TorusGeometry(1.32,.085,5,24,Math.PI),body,0,.37)
  loop.rotation.x=.62
  const lip=side*4.26
  piece(arch,new T.SphereGeometry(.53,10,8),m,lip,7.17,.86).scale.set(1.15,1,1)
  piece(arch,new T.CylinderGeometry(.38,.16,2.3,10),m,lip,6.06,.86)
  for(let j=0;j<3;j++)stream.push(piece(arch,new T.SphereGeometry(.21,8,6),m,lip,4,.86))
 }
 box(arch,body,0,7.16,0,16.1,1.04,.66)
 box(arch,light,0,6.94,.34,15.9,.16,.06)
 const label=document.createElement('canvas');label.width=512;label.height=168
 const texture=new T.CanvasTexture(label);texture.colorSpace=T.SRGBColorSpace
 piece(arch,new T.PlaneGeometry(7.5,2.46),new T.MeshBasicMaterial({map:texture,transparent:true}),0,7.13,.55)
 function title(name){
  const ctx=label.getContext('2d');ctx.clearRect(0,0,512,168)
  ctx.fillStyle='#292044';ctx.beginPath();ctx.roundRect(4,4,504,160,44);ctx.fill()
  ctx.lineWidth=7;ctx.strokeStyle='#fffcef';ctx.stroke()
  ctx.fillStyle='#fff8eb';ctx.font='900 88px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(name,256,89,442);texture.needsUpdate=true
 }
 // Road decals follow the same piecewise-linear elevation as the tyres.
 const lanes=[]
 function patch(mat){
  const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(new Float32Array(6*3*106),3)
  geom.setAttribute('position',attr)
  const mesh=piece(group,geom,mat);mesh.frustumCulled=false
  const item={attr,geom,mesh,mat,n:0};lanes.push(item);return item
 }
 const tracks=[patch(solid(white)),patch(solid(white))],edges=[patch(dyes[0]),patch(dyes[1])]
 const pad=patch(solid(green)),checks=patch(solid(white))
 function strip(c,item,start,end,from,to,h){
  for(let s=start;s<end-1e-4;){
   const u=Math.min(end,(Math.floor(s/c.ds+.00001)+1)*c.ds)
   for(const k of [0,1,2,2,1,3]){
    const p=c.at(k%2?u:s,k<2?from:to)
    item.attr.setXYZ(item.n++,p.x,p.y+h,p.z)
   }
   s=u
  }
 }
 const arrows=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),44)
 arrows.frustumCulled=false;group.add(arrows)
 const dummy=new T.Object3D(),tone=new T.Color()
 function vmark(c,s,x,size,col){
  const p=c.at(s,x)
  for(const sign of [-1,1]){
   dummy.position.set(p.x-sign*p.tz*size*.48,p.y+.115,p.z+sign*p.tx*size*.48)
   dummy.scale.set(size*1.3,.035,.36*size)
   dummy.rotation.set(Math.atan(p.slope),yaw(p)-sign*.57,0,'YXZ')
   dummy.updateMatrix();arrows.setMatrixAt(arrows.count,dummy.matrix)
   arrows.setColorAt(arrows.count++,tone.set(col))
  }
 }
 const ringMat=solid(white)
 function circle(inR,outR,mat,y){
  const mesh=piece(ring,new T.RingGeometry(inR,outR,96),mat,0,y)
  mesh.rotation.x=-Math.PI/2;return mesh
 }
 circle(2.01,2.36,body,0)
 const arc=circle(2.09,2.26,ringMat,.016)
 arc.geometry.rotateZ(Math.PI/2)
 const glow=circle(2.36,2.43,solid(green),.01)
 const wash=new T.MeshBasicMaterial({color:green,transparent:true,opacity:.18,depthWrite:false})
 const flare=circle(.6,2.5,wash,.006)
 let key,entry,colors,previous
 const ghosts=lanes.map(l=>{
  const item=piece(group,l.geom,new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}))
  item.visible=false;item.frustumCulled=false;return item
 })
 // Keep the previous lane briefly after release while the boost takes over.
 function exit(p,m){
  const alpha=clamp(1-(p.time-m.time)*3.5)
  for(let j=0;j<lanes.length;j++){
   const item=ghosts[j],l=lanes[j]
   item.visible=true;l.mesh.visible=false
   item.material.color.copy(l.mat.color)
   item.material.opacity=alpha
  }
  arch.visible=ring.visible=arrows.visible=false
 }
 function prepare(c,p){
  colors=pair(p.theme,c.id,p.turn);entry=c.bends[p.turn]-c.span/2
  const pos=c.at(entry)
  arch.position.set(pos.x,pos.y,pos.z);arch.rotation.y=yaw(pos);title(part(c,p.turn))
  for(const l of lanes)l.n=0
  for(let i=0;i<2;i++){
   const sign=i?1:-1
   dyes[i].color.set(colors[i])
   strip(c,tracks[i],entry,entry+c.span*c.green,sign*3.28,sign*6.82,.049)
   strip(c,edges[i],entry-17,entry+c.span*c.green,sign*6.19,sign*6.8,.066)
  }
  strip(c,pad,entry+c.span*c.green,entry+c.span*1.07,-6.8,6.8,.048)
  for(let d of [0,1.42,c.span*(1.07-c.green)-.62])strip(c,checks,entry+c.span*c.green+d,entry+c.span*c.green+d+.57,-6.77,6.77,.068)
  for(const l of lanes){l.attr.needsUpdate=true;l.geom.setDrawRange(0,l.n)}
 }
 return (c,p,live)=>{
  group.visible=live
  if(!live)return
  const last=p.marks.at(-1)
  if(previous===p&&last&&key===[c.id,p.theme,p.turn-1].join('-')&&p.time-last.time<.286){exit(p,last);return}
  previous=p
  group.visible=p.turn<c.bends.length
  if(!group.visible)return
  for(const g of ghosts)g.visible=false
  for(const l of lanes)l.mesh.visible=true
  arrows.visible=true
  const f=phase(p),hot=ready(p),t=p.time
  const id=[c.id,p.theme,p.turn].join('-')
  if(id!==key){prepare(c,p);key=id}
  arch.visible=p.s<entry+2
  for(let i=0;i<stream.length;i++){
   const d=(t*1.35+(i%3)/3)%1
   stream[i].position.y=4.93-d*2.56;stream[i].scale.set(1-d*.47,1.55-.41*d,1)
  }
  arrows.count=0
  for(let i=0;i<2;i++){
   const side=i?1:-1,selected=p.press&&i===p.side
   tracks[i].mat.color.set(colors[i]).multiplyScalar(selected?.94:p.press?.24:.62)
   for(let j=0;j<9;j++){
    const s=entry-24+j*(c.span*c.green+24)/9+(t*6%6)
    if(s<p.s-1)continue
    vmark(c,s,side*4.66,selected?1.63:1.39,s<entry?colors[i]:white)
   }
  }
  for(let j=0;j<4;j++){
   const s=entry+c.span*(c.green+(j+.45)*(1.07-c.green)/4)
   if(s>p.s+1.5)vmark(c,s,0,2.22,hot?white:0xb9bbf3)
  }
  arrows.instanceMatrix.needsUpdate=true;if(arrows.instanceColor)arrows.instanceColor.needsUpdate=true
  pad.mat.color.set(hot?0x139776:0x4e507c)
  checks.mat.color.set(hot?0xeaffbd:0xbec4fb)
  ring.visible=f>-.27
  const a=c.at(p.s,p.lane)
  ring.position.set(a.x,a.y+.22,a.z)
  ring.rotation.set(Math.atan(a.slope),yaw(a),0,'YXZ')
  const pulse=1+.042*Math.sin(t*16)
  ring.scale.setScalar(hot?pulse:1)
  glow.visible=flare.visible=hot
  ringMat.color.set(hot?green:p.press?colors[p.side]:white)
  const charge=Math.min(clamp(f/c.green),clamp(p.charge/(.34-.075*c.level)))
  arc.geometry.setDrawRange(0,6*Math.round(96*(hot?1:p.press?.05+.94*charge:.08)))
 }
}

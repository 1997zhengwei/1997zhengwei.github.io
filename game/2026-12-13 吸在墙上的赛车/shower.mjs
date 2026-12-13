import * as T from 'three'
import {clamp,radial} from './orbit.mjs'

// The burst originates on the wall that just scored. Retain its angle while
// the pilot flips away, so it trails the old lane and never hides the next one.
export function shower(scene){
 const dot=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({
  color:0xffffff,transparent:true,depthWrite:false,blending:T.AdditiveBlending
 }),52)
 const hoops=new T.InstancedMesh(new T.TorusGeometry(5.68,.083,4,8),new T.MeshBasicMaterial({
  color:0xc589ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending
 }),9)
 for(const m of [dot,hoops]){scene.add(m);m.frustumCulled=false}
 const dummy=new T.Object3D(),color=new T.Color()
 let last=null
 return function update(p,t,home){
  const e=p.pulse
  const age=e?p.time-e.at:99
  dot.visible=!home&&age<.47&&e.label!=='pass'
  hoops.visible=!home&&p.warp>0
  if(hoops.visible){
   for(let i=0;i<9;i++){
    dummy.position.set(0,0,-p.s-((i*8.5+(p.warp+1)*128)%76)+5)
    dummy.rotation.set(0,0,t*.72+i*.093)
    dummy.scale.setScalar(.97)
    dummy.updateMatrix();hoops.setMatrixAt(i,dummy.matrix)
   }
   hoops.instanceMatrix.needsUpdate=true
   hoops.material.opacity=clamp(p.warp*3,0,.75)
  }
  if(!dot.visible)return
  if(last!==e){
   for(let i=0;i<dot.count;i++){
    color.set((e.label==='block'?[0xff182b,0xfe6801,0xff85ac]:e.label==='shield'?[0x50ffab,0x63ff68,0xa3fff2]:
     e.label==='warp'?[0x7afcff,0x69adff,0xffffff]:[0xffb708,0xfff072,0xfffaeb])[i%3])
    dot.setColorAt(i,color)
   }
   dot.instanceColor.needsUpdate=true;last=e
  }
  const a=e.wall*Math.PI/4,q=age/.47
  for(let i=0;i<dot.count;i++){
   const w=((i*.381966)%1)*Math.PI*2
   const radius=1.04+q*(1.2+(i%7)*.24)
   const back=4.93-radius*Math.sin(w)
   const across=radius*Math.cos(w)
   dummy.position.set(back*Math.sin(a)+across*Math.cos(a),-back*Math.cos(a)+across*Math.sin(a),-p.s+q*3.69-(i%8)*.56)
   dummy.rotation.set(w,t*4+i,t*5)
   const k=(1-q)*(.034+.01*(i%5))
   dummy.scale.set(k,k*2.63,k);dummy.updateMatrix();dot.setMatrixAt(i,dummy.matrix)
  }
  dot.material.opacity=1-q*q;dot.instanceMatrix.needsUpdate=true
 }
}

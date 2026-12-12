import * as T from 'three'
// Rolls use local road coordinates while tracking, including both ramps and bends.
export function paperFX(fleet){
 const spool=new T.CylinderGeometry(.4,.4,.64,16)
 const core=new T.CylinderGeometry(.17,.17,.66,12)
 const tile=new T.BoxGeometry()
 const objects=[spool,core,tile].map((geo,i)=>{
  const m=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:[0xfff9f2,0x8f634f,0xdbe6ff][i]}),i===2?72:8)
  m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);fleet.add(m)
  return m
 })
 const obj=new T.Object3D()
 return p=>{
  for(const m of objects)m.count=0
  if(!p.intro&&!p.done&&!p.launch)for(const roll of p.rolls){
   const {from,to,span,age}=roll
   const f=age/span
   for(let i=0;i<=9;i++){
    const q=Math.max(0,f-i*.015),s=from.s+(to.s-from.s)*q
    if(s<p.s-3||s>p.s+70)continue
    const d=from.d+((to===p?roll.d:to.d)-from.d)*q
    const h=1.8+from.air+(to.air-from.air)*q+Math.sin(q*Math.PI)*2.85
    obj.position.set(p.track.world(s,d)+i*.05*Math.sin(f*19+i*.4),p.track.y(s)+h,-s)
    if(!i){
     obj.scale.setScalar(1);obj.rotation.set(age*12,.5,1.3);obj.updateMatrix()
     for(const m of [objects[0],objects[1]])m.setMatrixAt(m.count++,obj.matrix)
    }else{
     const m=objects[2]
     obj.scale.set(.47,.05,Math.max(.32,(to.s-from.s)*.018));obj.rotation.set(Math.cos(q*Math.PI)*.39,0,Math.sin(f*14+i*.5))
     obj.updateMatrix();m.setMatrixAt(m.count++,obj.matrix)
    }
   }
  }
  for(const m of objects){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true}
 }
}

import * as T from 'three'
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js'
export const group=(parent,x=0,y=0,z=0)=>{let o=new T.Group;o.position.set(x,y,z);parent.add(o);return o}
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.63})
const shapes=new Map()
const v=new T.Vector3,n=new T.Vector3,q=new T.Quaternion,e=new T.Euler,m=new T.Matrix4,nm=new T.Matrix3,col=new T.Color
export class Kit{
 p=[];n=[];c=[]
 add(type,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  let key=type==='r'?type+[w,h,d]:type
  if(!shapes.has(key)){
   const g=type==='r'?new RoundedBoxGeometry(w,h,d,1,Math.min(.19,w*.24,h*.24,d*.24)):type==='o'?new T.SphereGeometry(.5,12,8):type==='t'?new T.CylinderGeometry(.09,.5,1,9):type==='c'?new T.CylinderGeometry(.5,.5,1,14):new T.BoxGeometry()
   shapes.set(key,g.index?g.toNonIndexed():g)
  }
  const a=shapes.get(key).attributes
  m.compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),type==='r'?n.set(1,1,1):n.set(w,h,d))
  nm.getNormalMatrix(m);col.set(color)
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i).applyMatrix4(m);n.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm)
   this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(col.r,col.g,col.b)
  }
  return this
 }
 mesh(parent,material=mat){
  const geo=new T.BufferGeometry()
  for(const [name,arr] of [['position',this.p],['normal',this.n],['color',this.c]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,3))
  const o=new T.Mesh(geo,material);parent.add(o);return o
 }
}
const white='#fff9e6',ink='#182340',gum='#ef3854'
export const paint=['#ffc019','#fe526d','#55d2ec','#9854e7','#68da84','#ff7234','#ff8fc4','#3670ea']
let texture
export function shade(p,w,d){
 if(!texture){
 const el=document.createElement('canvas');el.width=el.height=64;const ctx=el.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'#330c3caa');grad.addColorStop(.55,'#250c3355');grad.addColorStop(1,'#2d163500');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);texture=new T.CanvasTexture(el)}
 const sh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.045;p.add(sh);return sh
}
export function runner(parent,c){
 const base=group(parent),body=group(base),color=paint[c.id],accent=[gum,ink,'#006bb3','#f6488e','#ab264a','#00a4bf'][c.skin]
 const B=new Kit()
 // Little hatchback with a live rear window and side mirrors.
 B.add('r',color,0,.32,0,2.08,.78,2.36).add('r',ink,0,.86,.04,1.78,.89,1.68)
 B.add('r',color,0,1.29,.03,1.86,.18,1.72).add('r',ink,0,.07,1.12,2.01,.22,.24)
 B.add('r','#fff9dd',0,.18,1.23,.65,.24,.06)
 for(let i=-1;i<=1;i+=2){
  B.add('r',white,.33*i,.91,.894,.46,.53,.14).add('o',ink,.28*i,.9,.984,.23,.33,.1)
  B.add('o',white,.28*i-.038,.98,1.04,.08,.09,.03)
  B.add('r','#9c193f',.74*i,.42,1.17,.46,.28,.11).add('r','#ff4659',.74*i,.46,1.232,.37,.14,.04)
  B.add('r',white,.72*i,.4,-1.16,.41,.27,.16).add('r',color,1.04*i,.83,-.48,.35,.23,.29)
  B.add('b',white,.99*i,.58,-.15,.12,.1,1.62)
  B.add('c',ink,.71*i,-.015,1.15,.17,.27,.17,Math.PI/2)
  B.add('r','#6ec1e2',i*.887,.94,-.04,.05,.48,1.19)
  B.add('b',ink,i*.914,.94,-.12,.048,.56,.065)
  B.add('b',white,.21*i,1.388,0,.16,.02,1.49)
 }
 if(c.id===0||c.id===5)B.add('r',ink,0,1.52,0,.95,.34,.44).add('r','#ffdf3b',0,1.53,0,.86,.26,.48)
 else if(c.id%2)B.add('o',white,0,1.41,0,.6,.42,.6)
 else B.add('r',accent,0,1.38,.85,2.1,.13,.39)
 B.add('o',ink,0,.48,1.201,.5,.28,.087)
 const mouth=new Kit().add('r','#ff6180',0,-.12,0,.27,.34,.079).mesh(body);mouth.position.set(0,.45,1.26)
 B.mesh(body)
 const feet=[]
 for(const sign of [-1,1]){
  const thigh=new Kit().add('c','#ff9963',0,.5,0,.345,1,.345).add('c',accent,0,.15,0,.48,.37,.48).mesh(base)
  const shin=new Kit().add('c',white,0,.51,0,.32,1,.32).add('o','#ffb674',0,0,0,.36,.23,.36)
  if(c.skin===4)shin.add('o','#f9795f',0,.4,0,.7,.73,.72).add('c',accent,0,.8,0,.53,.13,.53)
  if(c.skin===5)shin.add('c',ink,0,.48,0,.48,.87,.48).add('b','#50fff2',0,.5,.235,.19,.52,.042)
  if(c.skin===1){for(let j=0;j<8;j++)shin.add('c','#783ed6',0,.1+.11*j,0,.49,.061,.49,0,0,.13)}
  else for(let j=0;j<2;j++)shin.add('c',accent,0,.23+.135*j,0,.333,.071,.333)
  const leg=shin.mesh(base),boot=new Kit()
  boot.add('r',accent,0,.28,-.16,.58,.45,.99).add('r',white,0,.15,-.21,.63,.22,1.14).add('r',ink,0,.057,-.21,.6,.1,1.09)
  boot.add('r',white,0,.31,-.61,.57,.23,.38)
  for(let j=0;j<3;j++)boot.add('b',white,0,.506,-.19*j,.47,.03,.062)
  boot.add('b',white,0,.32,.325,.36,.085,.045)
  if(c.skin===2)boot.add('r','#ffad12',0,.12,-.88,.94,.18,.71)
  if(c.skin===3)boot.add('c',ink,0,.3,.4,.41,.3,.41,Math.PI/2).add('c','#ff8611',0,.3,.57,.3,.05,.3,Math.PI/2)
  if(c.skin===4)boot.add('r','#ec4f47',0,.38,-.62,.75,.5,.54).add('r',ink,0,.11,-.26,.79,.16,1.31)
  if(c.skin===5)boot.add('r',ink,0,.44,.2,.75,.64,.59).add('r','#59ffff',0,.55,.49,.59,.13,.08)
  const shoe=boot.mesh(base)
  feet.push({sign,thigh,leg,shoe})
 }
 // Four racing wheels that fold flat into the arches when the legs come out.
 const wheels=[]
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const fold=group(body,sx*1.0,-.02,sz*.78),spin=new Kit()
  spin.add('c',ink,0,0,0,.86,.36,.86,0,0,Math.PI/2).add('c','#2c3550',0,0,0,.9,.22,.9,0,0,Math.PI/2)
  spin.add('c','#e8edf5',sx*.04,0,0,.52,.34,.52,0,0,Math.PI/2).add('c',accent,sx*.1,0,0,.2,.3,.2,0,0,Math.PI/2)
  for(let k=0;k<3;k++)spin.add('b','#b8c3d6',sx*.06,0,0,.3,.07,.46,k*Math.PI/3,0,0)
  wheels.push({fold,spin:spin.mesh(fold),sx})
 }
 // racing stripe and rear wing
 new Kit().add('b',white,0,.715,-.72,.4,.03,.86).add('b',accent,0,.72,-.72,.14,.03,.88).mesh(body)
 const fire=group(body,0,.12,1.3),flameMat=new T.MeshBasicMaterial({color:'#ffb21c'})
 for(const sx of [-1,1]){const f=new T.Mesh(new T.ConeGeometry(.17,.9,8),flameMat);f.rotation.x=Math.PI/2;f.position.set(sx*.55,0,.38);fire.add(f);const g=new T.Mesh(new T.ConeGeometry(.09,.5,6),new T.MeshBasicMaterial({color:'#fff6b0'}));g.rotation.x=Math.PI/2;g.position.set(sx*.55,0,.22);fire.add(g)}
 let mk
 if(c.id===0){mk=new T.Mesh(new T.ConeGeometry(.34,.6,4),new T.MeshBasicMaterial({color:'#5df1c0'}));mk.rotation.x=Math.PI;mk.position.set(0,2.35,0);body.add(mk)}
 const crown=group(body,0,1.6,0),royal=new Kit().add('r','#ffbc08',0,.18,0,1.17,.27,.43)
 for(const j of [-1,0,1])royal.add('t','#ffd521',j*.43,.45,0,.46,j?.48:.75,.32).add('o','#f62448',j*.43,j?.7:.86,0,.18,.18,.17)
 royal.mesh(crown)
 const shadow=shade(base,3.6,3.8)
 const smooth=x=>{x=clamp01(x);return x*x*(3-2*x)}
 return {base,update(c,t,idle,win){
   let phase=idle?t*4:c.phase,stretch=idle?.53+.125*Math.sin(t*2):win?.7:c.height
   crown.visible=!idle&&c.evo===5
   if(mk)mk.visible=!idle&&!win&&c.evo<5
   const action=c.kick&&!win?Math.sin(Math.PI*Math.pow(1-c.kick/.68,.68)):0
   const m=idle||win?1:c.air||c.fall&&c.legFall?1:Math.max(action,smooth(c.height/.3))
   const stride=idle?.72:Math.min(1,c.v/12)
   const splat=c.fall&&m>.5?Math.sin(Math.min(1,c.fall*1.35)*Math.PI/2):0
   const spinout=c.fall&&m<=.5?c.fall:0
   const lift=(win?0:c.up)+(win?.28*Math.abs(Math.sin(t*5)):0)-(c.dunk?3.2*Math.sin(Math.min(1,c.dunk/c.dunkTime)*Math.PI*.5):0)
   let hip=1.34+stretch*(2.04+(win?0:c.growth))+.14*Math.abs(Math.sin(phase))*stride-.67*splat
   const steer=idle?0:Math.max(-1,Math.min(1,(c.tx-c.x)*.25))
   body.position.y=.44+(hip-.44)*m+lift+(1-m)*.03*Math.sin(t*31)*stride+spinout*.5*Math.abs(Math.sin(spinout*9))
   body.rotation.z=m*.07*Math.sin(phase)*stride+splat*.46*Math.cos(c.fall*13)-(1-m)*steer*.09-m*steer*.08
   body.rotation.x=m*.05*Math.sin(phase*2)+splat*.31+(c.air?.16*Math.cos(c.air*4):0)-(1-m)*(c.boost?.05:0)
   body.rotation.y=-(1-m)*steer*.3+spinout*spinout*(c.spin?12:7)
   if(action){body.position.y+=.95*action;body.rotation.z+=c.kickSide*.38*action;body.rotation.x-=action*.16}
   shadow.visible=!c.hit
   mouth.rotation.x=.5+.48*Math.sin(t*15)
   fire.visible=!idle&&c.boost>0;fire.scale.set(1,1,.7+.5*Math.abs(Math.sin(t*37)))
   shadow.scale.setScalar(1-lift*.12)
   const roll=idle?t*6:c.wheel
   for(const w of wheels){
    w.spin.rotation.x=-roll
    w.fold.rotation.z=w.sx*m*1.45
    w.fold.position.set(w.sx*(1.0-.3*m),-.02+.2*m,w.fold.position.z)
   }
   const under=body.position.y-.15
   for(const {sign,thigh,leg,shoe} of feet){
    const show=m>.03
    thigh.visible=leg.visible=shoe.visible=show
    if(!show)continue
    let a=phase+(sign===1?0:Math.PI)
    const boot=action&&sign===c.kickSide?action:0
    const z=-(boot?c.kickZ*boot:0)+(c.air?sign*1.25:Math.sin(a)*(.73+stretch*(.62+c.growth*.21))*stride)*(1-splat)*m
    const liftFoot=(c.air?.28:Math.max(0,-Math.cos(a))*.58*stride)*(1-splat)
    const x=(boot?boot*(c.kickX*.55+sign*(1.4+2.45*Math.sin(c.kick*4.62))):0)+sign*(.52+stretch*c.growth*.096+1.21*splat+(c.air?.38:0))
    const footY=lift+liftFoot+boot*1.67
    shoe.position.set(x,under+(footY-under)*m,z)
    shoe.scale.setScalar(boot*1.84+.35+.65*m+stretch*c.growth*.07)
    shoe.rotation.x=boot?boot*.87:c.air?.42*sign:liftFoot*.76
    shoe.rotation.y=sign*(-.085-.79*splat)
    const hy=body.position.y+.14
    const kneeZ=-boot*1.35+z*.45-.24*m-.38*liftFoot*m
    const kneeY=shoe.position.y+(hy-shoe.position.y)*.45+.1*m
    const kneeX=sign*.53+(x-sign*.53)*.43
    thigh.scale.x=thigh.scale.z=leg.scale.x=leg.scale.z=1+stretch*c.growth*.095
    link(thigh,.53*sign,hy,0,kneeX,kneeY,kneeZ)
    link(leg,kneeX,kneeY,kneeZ,x,shoe.position.y+.4*(.35+.65*m),z)
   }
 }}
}
const clamp01=x=>Math.max(0,Math.min(1,x))
const axis=new T.Vector3(0,1,0)
function link(obj,x,y,z,x2,y2,z2){
 obj.position.set(x,y,z);v.set(x2-x,y2-y,z2-z);obj.scale.y=v.length();obj.quaternion.setFromUnitVectors(axis,v.normalize())
}

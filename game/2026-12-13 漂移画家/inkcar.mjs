import * as T from './vendor/three.module.js'
import {papers,lacquer} from './paintwork.mjs'
import {axle,rear} from './brush.mjs'
const {sin,cos,PI,abs,pow,sqrt}=Math, tau=PI*2
const sides=[-1,1],sat=x=>Math.min(1,Math.max(0,x))
const ink=0x12202a,rubber=0x141722,brass=0xc18a3e,silk=0xffe9a5,cream=0xfff3d7,red=0xf03127
const power=(n,p)=>Math.sign(n)*pow(abs(n),p)
const bump=(v,w)=>Math.exp(-((v/w)**2))
const enamel=new T.MeshPhongMaterial({vertexColors:true,specular:0x303038,shininess:52,side:T.DoubleSide})
const satin=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
// Merge all rigid patches per finish. Independent normals at seams and rounded
// longitudinal arcs elsewhere give the coachwork a smooth, rolled profile.
class Surface{
 xyz=[];rgb=[];uv=[];index=[]
 patch(m,n,col,fn){
  const base=this.xyz.length/3
  const tint=new T.Color()
  if(typeof col!=='function')tint.set(col)
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
   const u=i/m,v=j/n,[x,y,z,a,b]=fn(u,v)
   this.xyz.push(x,y,z)
   if(typeof col==='function')tint.set(col(u,v))
   this.rgb.push(tint.r,tint.g,tint.b);this.uv.push(a??u,b??v)
   if(i<m&&j<n){
    const k=base+j*(m+1)+i,l=k+m+1
    this.index.push(k,l,k+1,l,l+1,k+1)
   }
  }
 }
 disc(col,x,y,z,w,h,d,angle=0,n=16){
  this.patch(n,8,col,(u,v)=>{
   const t=u*tau,k=v*PI,dx=sin(k)*cos(t)*w,dy=cos(k)*h
   return [x+dx*cos(angle)-dy*sin(angle),y+dx*sin(angle)+dy*cos(angle),z+d*sin(k)*sin(t)]
  })
 }
 turn(axis,rows,n=28){
  for(let i=1;i<rows.length;i++){
   const [p,r]=rows[i-1],[q,s,col]=rows[i]
   this.patch(n,1,col,(u,v)=>axis(v?q:p,(v?s:r)*sin(tau*u),(v?s:r)*cos(tau*u)))
  }
 }
 cord(col,r,curve,n=20){
  const samples=Array.from({length:n+1},(_,i)=>new T.Vector3(...curve(i/n)))
  const tangents=samples.map((q,i)=>samples[Math.min(n,i+1)].clone().sub(samples[Math.max(0,i-1)]).normalize())
  const frames=[]
  let up=abs(tangents[0].y)>.92?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
  for(const d of tangents){
   const e=d.clone().cross(up).normalize()
   up=e.clone().cross(d).normalize()
   frames.push([e,up])
  }
  this.patch(6,n,col,(u,v)=>{
   const i=Math.round(v*n),[a,b]=frames[i]
   return samples[i].clone().addScaledVector(a,r*cos(u*tau)).addScaledVector(b,r*sin(u*tau)).toArray()
  })
 }
 mesh(mat=enamel){
  const g=new T.BufferGeometry()
  for(let [name,data,num] of [['position',this.xyz,3],['color',this.rgb,3],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,num))
  g.setIndex(this.index);g.computeVertexNormals()
  return new T.Mesh(g,mat)
 }
}
function hub(s){
 const wheel=new Surface()
 const axis=(x,y,z)=>[s*x,y,z]
 wheel.turn(axis,[[-.157,.001],[-.157,.332,rubber],[-.126,.369,rubber],[-.09,.388,0x34343c],[.105,.388,0x23242c],[.148,.372,rubber],[.172,.333,0x33333e],[.174,.32,rubber],[.175,.31,cream],[.176,.293,rubber],[.18,.276,brass],[.178,.255,silk],[.16,.236,brass],[.15,.225,ink],[.15,0,0x243341]],32)
 for(let i=0;i<12;i++){
  const a=i*tau/12
  wheel.patch(6,2,i%2?brass:silk,(u,v)=>{
   const t=a+(u-.5)*(.3-v*.15)+v*.16,r=.05+.196*v
   return [s*(.183+.012*sin(PI*u)),r*sin(t),r*cos(t)]
  })
 }
 wheel.turn(axis,[[.178,.082],[.196,.078,brass],[.203,.058,silk],[.205,0,ink]],20)
 return wheel.mesh()
}
const W=[hub(-1),hub(1)]
function coach(id){
 const body=new Surface(),print=new Surface(),light=new Surface()
 const [paper,haze,mid,deep]=papers[id]
 const accent=id===2?brass:mid
 const bands=new T.MeshPhongMaterial({map:lacquer(id),side:T.DoubleSide,shininess:23,specular:0x121212})
 const sideZ=z=>abs(z)-rear
 const width=z=>.884+.15*bump(sideZ(z),.51)-.105*pow(abs(z)/1.9,7)
 const axleH=z=>bump(sideZ(z),.47)
 const top=(z,f)=>{
  const spine=.805+.109*bump(z-.44,1)-.142*pow(Math.max(0,-z)/1.9,4)
  const arch=.20*axleH(z)*bump(abs(f)-.765,.199)
  return spine-.086*pow(abs(f),6)+arch
 }
 const wing=(z,f)=>[f*width(z),top(z,f),z]
 const skirt=z=>.184+sqrt(Math.max(0,.46**2-sideZ(z)**2))+.173*bump(sideZ(z),.495)
 // Low bonnet, raised front wings, a softly pinched waist and a short deck.
 body.patch(36,64,paper,(u,v)=>wing(-1.9+3.72*v,2*u-1))
 for(const s of sides){
  const flank=(z,f)=>[s*(width(z)+.016*sin(f*PI)-.047*(1-f)**2),skirt(z)+(top(z,s)-skirt(z))*f,z]
  body.patch(74,6,paper,(u,v)=>flank(-1.90+u*3.72,v))
  // Dark recessed wheel tubs close the gap behind the turning tyres.
  body.patch(82,1,ink,(u,v)=>{const z=-1.9+u*3.72;return [s*.615,.17+v*(top(z,.63)-.18),z]})
  body.patch(82,1,ink,(u,v)=>{const z=-1.9+u*3.72;return [s*(.615+(width(z)-.662)*v),skirt(z),z]})
  print.patch(24,6,cream,(u,v)=>{
   const z=(u-.5)*1.41,q=flank(z,.09+v*.84)
   return [q[0]+s*.006,q[1],z,s===1?1-u:u,.501+.248*(1-v)]
  })
  body.cord(deep,.034,t=>{const z=-1.91+t*3.74;return [s*(width(z)-.026),skirt(z),z]},84)
  body.cord(brass,.015,t=>{const z=-1.88+t*3.68;return [s*(width(z)+.004),top(z,1)-.027,z]},58)
  body.cord(accent,.043,t=>[s*(.907+.02*cos(t*tau)),.201,-.71+1.42*t])
  body.cord(brass,.013,t=>[s*(.921+.02*cos(t*tau)),.233,-.71+1.42*t])
  for(const [a,b] of [[-1.86,-.64],[1.14,1.78]]){
   body.cord(brass,.013,t=>wing(a+(b-a)*t,s*.621))
  }
 }
 for(let k=0;k<2;k++)print.patch(36,22,cream,(u,v)=>{
  const z=k?1.12+.69*v:-.59-1.287*v
  const [x,y]=wing(z,(k?1:-1)*(2*u-1)*.61)
  return [x,y+.009,z,u,(k? .752:.002)+.246*v]
 })
 // One sweeping canopy with gold surrounds and a floating painted roof.
 const glass=(t,f)=>{
  const z=-.72+1.99*t+.18*f*f*(1-2*t)
  const a=sin(PI*t),w=.753-.061*a
  const y=.856+.047*t+.491*pow(Math.max(0,a),1.16)
  return [f*w,y-(.060+.394*a)*pow(abs(f),4.25),z]
 }
 const glassColors=Array.from({length:101},(_,i)=>new T.Color('#112232').lerp(new T.Color(id===1?'#966768':'#5e929b'),i/100))
 body.patch(38,48,(u,v)=>glassColors[Math.round(100*sat(.05+.62*sin(v*PI)-.23*(2*u-1)**2+.31*bump(u+.58*v-.74,.04)+.15*bump(u+.58*v-.81,.013)))],(u,v)=>glass(v,2*u-1))
 const roof=(u,v)=>{
  const f=(2*u-1)*.83,t=.318+v*.398+.042*f*f*(1-2*v),[x,y,z]=glass(t,f)
  return [x,y+.028,z]
 }
 print.patch(24,16,cream,(u,v)=>[...roof(u,v),u,.252+v*.245])
 for(const s of sides){
  const edge=s>0?1:0
  body.cord(brass,.023,t=>roof(edge,t))
  body.cord(ink,.024,t=>roof(t,edge))
  body.cord(accent,.026,t=>glass(t,s))
  for(const back of [false,true]){
   const pillar=t=>glass(back?.718+.27*t:.322-.31*t,s*(.83+.17*t))
   body.cord(paper,back?.068:.042,pillar)
   body.cord(brass,.015,t=>{const [x,y,z]=pillar(t);return [x+s*.043,y+.022,z]})
  }
  body.cord(ink,.02,t=>glass(.53,s*(.83+t*.17)),6)
  body.cord(ink,.023,t=>[s*(.712+.251*t),.876+.123*t,-.38],4)
  body.disc(accent,s*.968,1,-.385,.147,.069,.087)
  light.disc(0xbdd6cd,s*.973,1,-.342,.111,.045,.057)
  body.disc(brass,s*.939,.71,.361,.026,.019,.112)
 }
 // Inset headlights on the fender peaks. Brass bezels and warm glass lenses.
 for(const end of [-1,1]){
  const z=end<0?-1.90:1.82
  body.patch(32,5,paper,(u,v)=>{
   const f=2*u-1
   return [f*width(z)*(1-.06*(1-v)),.185+(top(z,f)-.185)*v,z+end*.042*sin(v*PI)]
  })
  body.cord(deep,.063,t=>[(2*t-1)*width(z),.202+.031*cos(t*tau),z+end*.025])
  body.cord(brass,.018,t=>[(2*t-1)*width(z),.25+.031*cos(t*tau),z+end*.069])
 }
 body.disc(ink,0,.423,-1.937,.456,.154,.053)
 body.cord(brass,.017,t=>[.456*cos(t*tau),.423+.154*sin(t*tau),-1.957],38)
 for(let j=-4;j<=4;j++)body.cord(brass,.009,t=>[j*.078,.418+(t-.5)*.21*sqrt(1-(j/5)**2),-1.993+.016*(j/5)**2],3)
 body.disc(brass,0,.588,-1.966,.061,.052,.015)
 for(const s of sides){
  const lamp=(d,x,y)=>[s*.656+x,.586+y*.876+d*.48,-1.809-d*.876+y*.48]
  body.turn(lamp,[[-.23,.02],[0,.225,paper],[.109,.214,paper],[.122,.205,deep],[.14,.187,brass],[.151,.16,silk],[.164,.14,ink]],28)
  light.turn(lamp,[[.162,.144],[.185,.119,0xf2bb60],[.198,.10,cream],[.202,0,0xfffef1]],26)
  body.disc(deep,s*.674,.327,-1.94,.155,.047,.019)
  light.disc(0xff993d,s*.674,.328,-1.961,.093,.018,.01)
  // Scroll brackets and twin vermilion lamps.
  body.disc(ink,s*.534,.592,1.862,.326,.091,.038)
  light.disc(red,s*.534,.592,1.888,.27,.063,.028)
  light.disc(0xffb081,s*.534,.606,1.909,.235,.015,.011)
  body.cord(brass,.029,t=>[s*.526,.77+.243*t,1.573+.108*t],5)
  body.disc(brass,s*.954,1.083,1.695,.049,.073,.183)
 }
 body.patch(36,6,accent,(u,v)=>[(u-.5)*1.92,1.01+.083*pow(2*u-1,4)+.034*(v-.5),1.545+.298*v])
 for(let k of [0,1])body.cord(brass,.017,t=>[(t-.5)*1.92,1.01+.083*pow(2*t-1,4)+.034*(k-.5),1.545+.298*k],26)
 // A red artist's seal at the back.
 body.disc(deep,0,.45,1.85,.269,.132,.038)
 body.disc(brass,0,.466,1.891,.097,.097,.018)
 light.disc(0xbd3727,0,.467,1.902,.079,.079,.018)
 light.cord(cream,.009,t=>[.037*cos(t*tau),.466+.037*sin(t*tau),1.923],12)
 for(let j of [-1,1])body.cord(brass,.008,t=>[j*(.09+t*.18),.47+.022*t,1.896],4)
 const kit=new T.Group()
 kit.add(body.mesh(),print.mesh(bands),light.mesh(satin))
 return kit
}

const kits=[]
export function inkCar(){
 const root=new T.Group(),chassis=new T.Group()
 root.add(chassis,ground())
 const tyres=[]
 for(let i=0;i<2;i++)for(const z of [-rear,rear]){
  const wheel=W[i].clone()
  wheel.position.set(sides[i]*axle,.388,z)
  tyres.push(wheel);root.add(wheel)
 }
 let kit=null,selected=-1
 function costume(index){
  if(index===selected)return
  if(kit)chassis.remove(kit)
  selected=index
  kits[index]??=coach(index)
  kit=kits[index].clone();chassis.add(kit)
 }
 // Bamboo handles, brass ferrules and twin flexible ink tips.
 const ferrules=new Surface()
 const tips=sides.map(s=>{
  const axis=(d,x,y)=>[s*(.704+.048*d)+x,.53-.142*d+.829*y,1.55+.218*d+.55*y]
  ferrules.turn(axis,[[-.3,.006],[.1,.122,ink],[.39,.118,brass],[1.25,.102,0x743d24],[1.44,.118,brass],[1.56,.119,ink],[1.81,.117,silk],[1.91,.125,brass],[2,.116,ink]])
  const hair=new Surface()
  hair.turn(axis,[[1.98,.111],[2.25,.121,cream],[2.47,.113,0xffeedd],[2.93,.09,0xffdecd],[3.32,.037,0xe1b09d],[3.61,.002,0x754f3a]],18)
  const tip=hair.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  chassis.add(tip)
  return tip
 })
 chassis.add(ferrules.mesh())
 const spray=new T.InstancedMesh(new T.IcosahedronGeometry(.074,0),new T.MeshBasicMaterial(),12)
 spray.frustumCulled=false;chassis.add(spray)
 const particle=new T.Object3D()
 let time=0,spin=0,lean=0
 function animate(dt,speed,turn,slip,painting,color,pens){
  const h=T.MathUtils.clamp(dt||0,0,.09),motion=sat(speed/12)
  time+=h;spin=(spin-speed*h/.388)%tau
  lean+=(T.MathUtils.clamp(turn*.42+slip,-1,1)*motion-lean)*(1-Math.exp(-h*11))
  for(const wheel of tyres){
   const angle=wheel.position.z<0?T.MathUtils.clamp(-.32*turn+.36*slip,-.465,.465):0
   wheel.rotation.set(spin,angle,0,'YXZ')
  }
  chassis.rotation.z=.027*lean
  chassis.position.y=.004*motion*sin(time*19)
  for(let j=0;j<2;j++)tips[j].material.color.set(pens?pens[j]:color)
  spray.visible=!!painting
  if(!painting)return
  for(let i=0;i<12;i++){
   const f=(time*4+i*.382)%1,j=i%2
   particle.position.set(sides[j]*(.86+(.43+.46*sin(i*67))*f),.1+.192*sin(f*PI),2.27+.93*f)
   particle.scale.setScalar(1-f*.75);particle.updateMatrix();spray.setMatrixAt(i,particle.matrix)
   spray.setColorAt(i,tips[j].material.color)
  }
  spray.instanceColor.needsUpdate=spray.instanceMatrix.needsUpdate=true
 }
 return {root,animate,costume}
}
function ground(){
  const vertices=[],rgba=[],index=[]
  const n=44
  for(const [ring,[rx,rz,alpha]] of [[.01,.02,.45],[.816,1.46,.415],[.995,1.777,.223],[1.08,1.909,.095],[1.234,2.061,0]].entries()){
    for(let i=0;i<n;i++){
      const t=tau*i/n
      const power=v=>Math.sign(v)*Math.pow(Math.abs(v),.51)
      vertices.push(rx*power(Math.cos(t)),.012,rz*power(Math.sin(t)))
      rgba.push(.018,.013,.045,alpha)
      if(ring){
        const a=ring*n+i,b=ring*n+(i+1)%n
        index.push(a,b,b-n,a,b-n,a-n)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  geo.setIndex(index)
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
  mat.forceSinglePass=true
  const footprint=new T.Mesh(geo,mat)
  footprint.renderOrder=3
  return footprint
}

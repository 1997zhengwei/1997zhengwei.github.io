import * as T from 'three'
import {islands} from './islands.mjs'
import {bagFX} from './bagfx.mjs'
import {cartFX} from './cartfx.mjs'
import {paperFX} from './paper.mjs'
import {clamp} from './rules.mjs'
import {createCart,createRival} from './cart.mjs'
import {buildEast} from './east.mjs'
import {buildWest} from './west.mjs'
import {buildSky} from './sky.mjs'
import {buildCity} from './city.mjs'
import {buildProps} from './props.mjs'

function road(scene,track){
 const {length,x,y,id,spread,marks,stairs,end}=track,c=new T.Color()
 const palette=[
  ['#9195a7','#e7b48e','#ed5944','#f0c693','#a5d355'],
  ['#956e73','#da8c60','#ae3e34','#f3b266','#ca643b'],
  ['#829cba','#94b1cd','#3278bf','#effbff','#daeeff'],
  ['#957c91','#bd878a','#cc2244','#f5b9bd','#80bc7b'],
  ['#bc7953','#d8966e','#fbbe2c','#edac69','#dc8851'],
  ['#b087c6','#eeb0d4','#1eccc9','#ffdaef','#f9c3db'],
  ['#40446c','#624471','#42ffff','#723c8e','#341e62'],
  ['#a8a4ab','#b48c6d','#e8b035','#fff4d7','#92dec9']
 ][id]
 const layers=[]
 for(let start=-32;start<length+32;start+=80){
  const pos=[],cl=[]
  function band(a,b,l,r,h,color,kind=0,lean=0){
   c.set(color)
   const k=Math.sign(l+r)
   for(const [s,v] of [[a,l],[b,l],[b,r],[a,l],[b,r],[a,r]]){
    const w=kind===2?v*spread(s):v+k*(kind?spread(s):0)+(s-a)*lean
    pos.push(x(s)+w,y(s)+h,-s);cl.push(c.r,c.g,c.b)
   }
  }
  for(let s=start;s<start+80;s++){
   const pier=s>=end,market=s>=marks[1]&&s<marks[2],f=track.forks.find(a=>s>=a.s&&s<a.e)
   const pavement=pier&&id<2?['#d8965d','#d99e6b','#dfaa75'][s%3]:palette[+market]
   if(f)band(s,s+1,-1,1,-.015,palette[4],2)
   for(const k of [-1,1]){
    const stripe=f?(k===f.fast?'#00ded5':'#ffba26'):palette[2]
    const b=(l,r,h,color,a=0,t=1)=>band(s+a,s+t,k*l,k*r,h,color,1)
    b(0,7,0,pavement)
    if(pier&&id<2||market)b(0,7,.008,market?palette[0]:'#9b633e',0,.05)
    if(f){
     b(0,.32,.024,s%2?'#fff9e5':stripe)
     b(.32,.47,.014,stripe)
     if(k===f.fast&&(s-f.s)%9<2){
      for(const dir of [-1,1])band(s,s+1,3.45*k+dir*1.46,3.45*k+dir*.85,.022,'#69fff8',1,-dir*.84)
     }
    }
    b(6.1,6.23,.015,'#fff8d5')
    b(6.66,7.04,.023,s%2?'#faf4db':stripe)
    b(7,8.5,-.03,pier&&id===0?'#936438':palette[3])
    const at=1+Math.abs(4.86*Math.sin(375*s+k))
    b(at,at+.16,.009,market?'#c88968':id===2?'#bddae5':'#80768a',.18,.28)
    if(market)for(let l=0;l<5;l++)b(l*1.2+Math.abs(s%2)*.6,l*1.2+Math.abs(s%2)*.6+.04,.006,palette[0])
   }
   if(!f&&s%6===0)band(s,s+1.85,-.095,.095,.018,'#fff2c7')
   if(marks.includes(s))for(let l=-6;l<6;l++)band(s,s+2,l,l+.53,.022,'#fff4db')
   if(s===10||s===length-2)for(let j=0;j<3;j++)for(let l=-8;l<8;l++)
    band(s+j*.83,s+(j+1)*.83,l*.83,(l+1)*.83,.032,(l+j)%2?'#fff9de':'#283555')
   if(stairs.some(([a,b])=>s>=a&&s<b)){
    const sign=stairs.find(([a,b])=>s>=a&&s<b)[2]
    const a=sign*.25,b=sign*6.62,drop=y(s+1)-y(s)
    for(const [at,d,h] of [[s,a,0],[s+1,a,0],[s+1,b,0],[s,a,0],[s+1,b,0],[s,b,0],[s+1,a,0],[s+1,b,0],[s+1,b,drop],[s+1,a,0],[s+1,b,drop],[s+1,a,drop]]){
     pos.push(x(at)+d,y(s)+h+.04,-at)
     c.set(h<0?'#38889b':s%2?'#80dfd6':'#39bab6');cl.push(c.r,c.g,c.b)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(cl,3))
  const chunk=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
  scene.add(chunk);layers.push({start,chunk})
 }
 return s=>{for(const {start,chunk} of layers)chunk.visible=s>start-175&&s<start+98}
}
function release(scene){
 const seen=new Set()
 function free(m){if(!m||seen.has(m))return;seen.add(m);m.dispose?.()}
 scene.traverse(obj=>{
  if(obj.isInstancedMesh)free(obj)
  free(obj.geometry)
  for(const m of [obj.material].flat())if(m){
   for(const tex of Object.values(m))if(tex?.isTexture)free(tex)
   free(m)
  }
 })
 scene.clear()
}
export function view(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const cam=new T.PerspectiveCamera(55,1,.18,320)
 const heroes=[0,1,2].map(createCart),bots=Array.from({length:7},(_,i)=>createRival(i))
 const fleet=new T.Group(),shadows=[]
 for(const m of [...heroes,...bots])fleet.add(m.root)
 for(let i=0;i<8;i++){
  const sh=new T.Mesh(new T.CircleGeometry(1,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#311636',transparent:true,opacity:.32,depthWrite:false}))
  shadows.push(sh);fleet.add(sh)
 }
 const effects=cartFX(fleet),rolls=paperFX(fleet)
 let bags,gardens,scene,town,stuff,roadway,track,fade=0,follow=0,aspect=0,ww=0,hh=0
 function setup(p){
  if(scene){scene.remove(fleet);release(scene)}
  scene=new T.Scene();track=p.track
  scene.add(new T.HemisphereLight(0xfffaff,0xffdfcf,1.8))
  const sun=new T.DirectionalLight([0xfff5df,0xffdaad,0xf5f7ff,0xffecd9,0xffdec0,0xffeefe,0xcacfff,0xfff5d8][track.id],2.08)
  sun.position.set(-35,64,24);scene.add(sun)
  gardens=islands(scene,track);town=[buildCity,buildCity,buildCity,buildEast,buildEast,buildWest,buildWest,buildSky][track.id](scene,track);roadway=road(scene,track);stuff=buildProps(scene,track,p.items)
  bags=bagFX(scene,track)
  scene.add(fleet)
 }
 const at=new T.Vector3(),a2=new T.Vector3(),v=new T.Vector3()
 function render(p,t,dt){
  if(track!==p.track)setup(p)
  if(canvas.clientWidth!==ww||canvas.clientHeight!==hh){
   ww=canvas.clientWidth;hh=canvas.clientHeight
   if(!ww||!hh)return
   cam.aspect=aspect=ww/hh;renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));renderer.setSize(ww,hh,false)
  }
  if(!ww||!hh)return
  const {x,y,spread,world}=track
  const s=p.s,d=p.d,b=y(s),a=world(s,d),z=-s
  const cart=heroes[p.model]
  for(const m of heroes)m.root.visible=m===cart
  function place(r,m,sh,scale){
   m.root.visible=sh.visible=scale>0
   if(scale<=0)return
   const h=y(r.s),u=world(r.s,r.d),pitch=Math.atan((y(r.s+1)-y(r.s-1))*.5)
   const heading=-Math.atan((world(r.s+1,r.d)-world(r.s-1,r.d))*.5)
   scale*=1+.62*r.grow
   m.update(r,t,dt);m.root.scale.setScalar(scale)
   m.root.position.set(u,h+r.air+.03+r.steps*.16,-r.s)
   m.root.rotation.set(r.ramp?.065:r.vz?r.vz*.025:pitch,heading-.022*r.dx,.065*r.steer,'YXZ')
   if(r.stagger)m.root.rotation.y+=Math.sin(r.stagger*11)*.35
   sh.position.set(u,h+.056+r.steps*.17+(r.ramp?r.air:0),-r.s)
   sh.rotation.set(pitch,heading,0,'YXZ')
   sh.scale.set(scale,1,1.35*scale);sh.material.opacity=.32/(1+.36*r.air)
   return heading
  }
  town(s,t,dt);gardens(s);roadway(s);stuff(p,t,dt)
  const heading=place(p,cart,shadows[0],1)
  p.bots.forEach((r,i)=>{
   const gap=r.s-s
   const fadeOut=r.complete||r.launch?0:clamp(1+(gap+1.1)*.41,0,1)
   const show=gap<=94&&!p.intro&&!p.launch&&fadeOut>0
   if(show){
    const material=bots[i].root.children[0].material
    material.transparent=fadeOut<1
    material.opacity=fadeOut
   }
   place(r,bots[i],shadows[i+1],show?.93:0)
   shadows[i+1].material.opacity*=fadeOut
  })
  effects(p,cart,bots,t,dt);rolls(p);bags(p,t,dt)
  if(p.intro){follow=0;fade=0}
  else{fade=Math.min(1,fade+dt*1.55);follow+=(d-follow)*(1-Math.exp(-dt*12))}
  const k=fade*fade*(3-2*fade),m=clamp(.51/aspect,.8,1.24)
  const dist=(p.garage?7.9:7)*Math.max(aspect>.59?1.07:.97,m)
  const orbit=p.garage?.47+.43*Math.sin(t*.98):.19+.1*Math.sin(t*.74)
  const front=heading+orbit
  cam.position.set(a+Math.sin(front)*dist,b+2.88+.075*Math.sin(t*1.7),z+Math.cos(front)*dist)
  at.set(a,b+(p.garage?.12:1.59),z)
  const back=(7.05+1.45*m+1.24*p.grow)*(p.launch?.87:1)
  const h=p.air*.61+.74*p.grow
  const axis=q=>x(q)+p.side*spread(q)
  const slopeX=(axis(s+12)-axis(s-5))/17
  const anchor=axis(s)
  v.set(anchor+follow-slopeX*back,b+5.23+h+p.hit*.10*Math.sin(t*70),z+back)
  a2.set(anchor+slopeX*8+follow*.84,b+.48+h-p.landing*.16,z-8)
  if(p.launch){
   const l=clamp(p.launch*2.3,0,1)
   cart.rider.getWorldPosition(at);at.y+=.17
   a2.lerp(at,l);at.set(a,b+1.47,z)
   v.lerp(new T.Vector3(a-d*.67+(d>0?-1:1)*1.6,a2.y+1.25,a2.z+5.3+.55*m),l)
  }
  cam.position.lerp(v,k);at.lerp(a2,k)
  if(p.complete){
   const u=clamp(t-(p.endClock??t),0,1)
   cam.position.lerp(new T.Vector3(a+1.6,b+2.6,z+4.2),u);at.lerp(new T.Vector3(a,b+1.25,z),u)
  }
  cam.fov=48+(8+p.speed*.39+(p.coast>0?3:0))*k
  cam.lookAt(at);cam.rotation.z+=p.steer*-.033+p.hit*.018*Math.cos(t*42)
  cam.updateProjectionMatrix();renderer.render(scene,cam)
 }
 return {render,measure:()=>({...renderer.info.render,...renderer.info.memory})}
}

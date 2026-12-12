import {levels} from './levels.mjs'
import {ribbon} from './ribbons.mjs'
import {driftYaw,pen} from './brush.mjs'
import {gates} from './gates.mjs'
import {workshop,sprays} from './atelier.mjs'
import * as T from './vendor/three.module.js'
import {N,clamp} from './rules.mjs'
import {inkCar} from './inkcar.mjs'
const V=T.Vector3,C=T.Color,pi=Math.PI,rot=pi/2
const settings=levels.map(l=>l.sky)
const toV=(p,y=0)=>new V(p.x,p.y+y,p.z)
function batch(scene){
 const map=new Map(),m=new T.Object3D()
 function put(shape,col,x,y,z,w,h=w,d=w,yaw=0,roll=0,xrot=0){
  if(!map.has(shape))map.set(shape,[])
  m.position.set(x,y,z);m.rotation.set(xrot,yaw,roll,'YXZ');m.scale.set(w,h,d);m.updateMatrix()
  map.get(shape).push([m.matrix.clone(),new C(col)])
 }
 function bake(){
  for(let [type,list] of map){
   const geom=type==='b'?new T.BoxGeometry():type==='t'?new T.CylinderGeometry(.42,.5,1,9):type==='c'?new T.ConeGeometry(.55,1,9):type==='o'?new T.TorusGeometry(.39,.11,6,24):new T.DodecahedronGeometry(.55,0)
   const mesh=new T.InstancedMesh(geom,new T.MeshLambertMaterial({flatShading:true}),list.length)
   list.forEach(([mat,col],i)=>{mesh.setMatrixAt(i,mat);mesh.setColorAt(i,col)})
   scene.add(mesh)
  }
 }
 return {put,bake}
}
function asphalt(group,c,color){
 const pos=[],rgb=[]
 function panel(a,b,d,e,col){
  const t=new C(col)
  for(const p of [a,b,d,d,b,e]){pos.push(p.x,p.y,p.z);rgb.push(t.r,t.g,t.b)}
 }
 for(let i=0;i<N;i++){
  const s=i*c.ds,k=s+c.ds
  const q=(x,y)=>toV(c.at(s,x),y),r=(x,y)=>toV(c.at(k,x),y)
  function line(a,b,y,col,h=y){panel(q(a,y),r(a,y),q(b,h),r(b,h),col)}
  const zone=c.bends.find(x=>s>=x-c.span/2&&s<x+c.span/2)
  line(-8,8,0,zone?'#4d5071':'#444962')
  if(i<2||i>=N-1)for(let m=-7;m<7;m++)line(m,m+1,.035,(i+m)%2?'#fffdee':'#292449')
  for(let u of [-1,1]){
   line(u*7.25,u*8,.02,(i%6)<3?'#fffbe6':color)
   line(u*6.96,u*7.08,.02,'#fff6d8')
   if(i%10<4)line(u*2.17,u*2.26,.018,'#9498ad')
   line(u*8,u*8,0,'#343156',-2)
   line(u*8,u*8.32,.04,'#282448',.81)
   line(u*8.32,u*8.72,.81,i%12<3?'#fffadf':color)
   line(u*8.72,u*8.72,.81,'#64597d',-2)

  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 group.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
}
function decorate(scene,c,sky){
 const {id,at,L}=c,[top,horizon,water,leaf,fruit,land,accent]=sky
 let seed=1492+id
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const {put,bake}=batch(scene)
 const sea=new T.Mesh(new T.PlaneGeometry(2800,2800),new T.MeshBasicMaterial({color:water}))
 sea.rotation.x=-rot;sea.position.y=-22;scene.add(sea)
 for(let i=0;i<520;i++){
  put('b',i%2?horizon:fruit,1000*rnd()-500,-21.9,1000*rnd()-500,4+rnd()*22,.1,.5+rnd())
 }
 // Isolated landmarks outside both the road and the chase camera envelope.
 const night=[4,9,10,13,15].includes(id)
 for(let i=0;i<75;i++){
  const a=i*2.4,r=490+195*rnd(),x=Math.cos(a)*r,z=Math.sin(a)*r
  put([7,14,15].includes(id)?'c':'s',i%3?land:leaf,x,-18,z,64+rnd()*90,56+rnd()*115,95)
  const y=55+rnd()*91
  if(night){
   put('s',i%3?horizon:fruit,x,y,z,2+rnd()*7)
   if(i%7===0){put('s',leaf,x,y,z,45);put('o',fruit,x,y,z,87,87,29,a,.5,1.3)}
  }else for(let j=-1;j<2;j++)put('s','#fff9f1',x+j*28,y-(j*j)*8,z,61,j?27:51,45)
 }
 const clear=(x,z,r)=>c.path.every((p,i)=>i%3||(p.x-x)**2+(p.z-z)**2>r*r)
 for(let j=0;j<175;j++){
  const p=at(rnd()*L,(j%2?1:-1)*(32+rnd()*145)),{x,z}=p
  if(!clear(x,z,27))continue
  const sz=10+rnd()*20,h=8+rnd()*65
  if([0,4,6,10,13].includes(id)&&j%4!==0){
   put('b',night?'#38286c':j%2?'#ffcd92':'#fff4d9',x,h/2-22,z,sz,h,sz)
   put('b',j%2?leaf:accent,x,h-21,z,sz+1,2,sz+1)
   for(let a=0;a<h-6;a+=6){
    put('b',night?(j%2?fruit:leaf):'#519fb9',x,h-a-26,z,sz+.15,1.55,sz+.15)
   }
   if(id===4){for(let u of [-1,1])put('c',leaf,x+sz*.32*u,h-17,z,sz*.4,10,sz*.4)}
  }else{
   put('s',land,x,-21,z,sz*1.35,h,sz*1.45)
   if(id===15){put('c','#a86147',x,h*.5-18,z,sz,24,sz);put('c','#ff8139',x,h*.5-9,z,sz*.32,8,sz*.32)}
  }
 }
 for(let j=0;j<36;j++){
  const s=L*(j+.2)/36,{x,z,y}=at(s,(j%2?1:-1)*(44+rnd()*52))
  if(!clear(x,z,33))continue
  const h=y+8+15*rnd(),theta=Math.atan2(x,z)
  if(id===3||id===8){
   put('t','#fff3cf',x,h*.5-11,z,10,h+22,10)
   put('c',accent,x,h+2,z,14,9,14)
   put('s',fruit,x,h-3,z+6,3)
   for(let k=0;k<4;k++){
    const v=k*rot+j*.8
    put('b','#fff6db',x+6*Math.cos(v),h-3+6*Math.sin(v),z+6,12,2,.7,0,v)
   }
  }else if(id===2||id===6){
   put('s',j%2?fruit:leaf,x,h+14,z,10,14,10)
   put('t','#945636',x,h+5,z,4,3,4)
  }else if(id===10||id===14){
   for(let u=0;u<4;u++){
    put('s',u%2?fruit:accent,x+7*u,h+10*Math.sin(u+theta),z,4,5,4)
    put('t',fruit,x+7*u,h+10*Math.sin(u+theta)-3,z,.7,3,.7)
   }
  }else if(id===15){
   for(let k=0;k<10;k++)put('s',k%2?fruit:accent,x+rnd()*16,h+40*rnd(),z+rnd()*16,1.1,3,1.1,0,rnd()-.5)
  }else if(id===11||id===5){
   put('t','#fff9dd',x,h*.5-11,z,8,h+22,8)
   for(let u=0;u<3;u++)put('t',accent,x,h-u*8,z,8.4,3,8.4)
   put('s','#fffbc6',x,h+4,z,8,7,8);put('c',accent,x,h+9,z,13,6,13)
  }
 }
 // Local landmarks and roadside flags. Keep the track and camera envelope free.
 for(let j=0;j<L;j+=5){
  let a=at(j),side=(j%10?1:-1),p=at(j,side*(14+rnd()*4)),{x,z}=p,y=p.y-1
  if(j%25===0&&!(id===11&&[470,1010].some(k=>Math.abs(j-k*c.ds)<29)))put('t','#777293',a.x,(a.y-24)/2,a.z,4,a.y+22,4)
  if(j%15===0){
   for(let u of [-1,1]){
    let b=at(j,8.4*u)
    put('b','#fff7e2',b.x,b.y+1.22,b.z,.19,1.15,.19)
    put('b',j%30?accent:fruit,b.x,b.y+2.14,b.z,.46,1.42,.46)
   }
  }
  if(!clear(x,z,12.5))continue
  const h=5+rnd()*6
  put('t',land,x,(y-24)/2,z,10,y+24,10)
  if(id===4){
   put('b','#412b71',x,y+h/2,z,3,h,3)
   put('o',j%2?leaf:fruit,x,y+h,z,5,5,4,Math.atan2(a.tx,a.tz))
  }else if([2,3,8,12].includes(id)){
   put('t','#388474',x,y+h*.41,z,.6,h,.6)
   put('s',land,x+1,y+h*.5,z,4,1.5,1.4,0,.52)
   if(id===2){
    for(let i=0;i<4;i++)put('s',i%2?fruit:leaf,x+1.45*Math.cos(i*rot),y+h,z+1.45*Math.sin(i*rot),3,2,3)
   }else if(id===8){
    for(let i=0;i<8;i++)put('s',fruit,x+2.1*Math.cos(i*pi/4),y+h+2.1*Math.sin(i*pi/4),z,3,1.8,1.4,0,i*pi/4)
    put('s','#914026',x,y+h,z,3.5,3.5,2.4)
   }else for(let i=0;i<5;i++)put('s',i%2?leaf:fruit,x+1.2*Math.sin(i*1.257),y+h,z+1.2*Math.cos(i*1.257),3,id===3?5:3,3,i*1.257,0,.29)
  }else if(id===6){
   put('t','#fff5eb',x,y+h*.42,z,.65,h,.65)
   put('o',j%2?leaf:fruit,x,y+h,z,7,7,10,Math.atan2(a.tx,a.tz))
  }else if(id===5||id===11){
   put('t',id===11?'#dedcf6':'white',x,y+h*.4,z,1,h,1)
   put('b',leaf,x,y+h,z,1,5,6,Math.atan2(a.tx,a.tz),0,.5)
   put('s',fruit,x,y+h*1.35,z,1.6)
  }else if(id===10||id===14){
   put('b','#94463e',x,y+h*.45,z,1,h,1)
   put('b',leaf,x,y+h,z,6,1,6)
   put('c',land,x,y+h+2,z,8,4,8)
   for(let k of [-1,1])put('s',fruit,x+k*2,y+h-1.6,z,1.8,2.6,1.8)
  }else if(id===13||id===15){
   put('t',leaf,x,y+h*.4,z,2,h,2)
   put('o',fruit,x,y+h,z,6,6,4,Math.atan2(a.tx,a.tz))
   put('c',accent,x,y+h,z,2,5,2)
  }else if(id===9){
   for(let u=-1;u<2;u++)put('s',u?leaf:fruit,x+u,y+2,z,1.5,h*(u?.68:1),2,0,-u*.4)
   put('s','#bbfcff',x,y+h,z,.92)
  }else{
   put('t','#8b5262',x,y+h*.35,z,.95,h*.76,.95)
   if(id===1){
    for(let u=0;u<6;u++)put('s',u%2?fruit:leaf,x+2*Math.sin(u*pi/3),y+h*.76,z+2*Math.cos(u*pi/3),2,1.7,6,u*pi/3,0,.22)
   }else if(id===7){
    put('c',j%2?fruit:leaf,x,y+h*.72,z,7,h,7)
    put('c',leaf,x,y+h,z,5,h*.7,5)
   }else{
    put('s',leaf,x,y+h*.75,z,7,6,7)
    put('s',fruit,x+1.15,y+h*.9,z-.6,5,4,5)
    put('s',leaf,x-2.5,y+h*.67,z,4.4,3.8,4.6)
   }
  }
 }
 for(let i=0;i<13;i++){
  const s=L*.43+i*4,p=at(s),yaw=Math.atan2(p.tx,p.tz)
  if(c.bends.some(b=>Math.abs(s-b+c.span/2)<6))continue
  for(let u of [-1,1]){
   const b=at(s,8.85*u)
   put('b',i%2?accent:fruit,b.x,p.y+3.9,b.z,.85,9,.64,yaw)
  }
  put('b',i%2?accent:fruit,p.x,p.y+8.23,p.z,18.55,.8,.7,yaw)
  if(id===9)put('b','#068da3',p.x,p.y+8.94,p.z,20,.6,5,yaw)
 }
 for(let u of [-1,1]){let p=at(0,8.1*u);put('b',accent,p.x,p.y+4,p.z,.95,8,1.3,Math.atan2(p.tx,p.tz))}
 for(let i=0;i<20;i++){
  const p=at(0,(i-9.5)*.84)
  for(let j=0;j<2;j++)put('b',(i+j)%2?'#fffdf1':'#24223f',p.x,p.y+7+j*.84,p.z,.85,.84,.81,Math.atan2(p.tx,p.tz))
 }
 bake()
}
export function studio(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
 const cam=new T.PerspectiveCamera(64,.5,.12,1260),scene=new T.Scene()
 const sun=new T.DirectionalLight('#ffedcc',2.13)
 sun.position.set(-80,120,40)
 scene.add(sun,new T.HemisphereLight('#fffef7','#ffd8ee',1.92))
 const cars=Array.from({length:6},(_,i)=>{const car=inkCar();car.costume(i);scene.add(car.root);return car})
 const dust=sprays(scene),guide=gates(scene)
 let ink,world,c,above,backdrop,wash
 function switchTrack(track,skin){
  cars[0].costume(skin)
  if(c===track)return
  if(world){
   scene.remove(world)
   world.traverse(o=>{o.dispose?.();o.geometry?.dispose();o.material?.dispose()})
  }
  c=track;world=new T.Group();scene.add(world)
  const pal=settings[c.id]
  scene.fog=new T.FogExp2(pal[1],.0055)
  canvas.style.background='linear-gradient('+pal[0]+','+pal[1]+' 55%,'+pal[2]+')'
  asphalt(world,c,pal[6]);backdrop=new T.Group();world.add(backdrop);decorate(backdrop,c,pal);ink=ribbon(world)
  wash=workshop(c,backdrop,world.children[0],scene,canvas,pal)
  const bb=new T.Box3().setFromPoints(c.path.map(p=>toV(p)))
  above={center:bb.getCenter(new V()),size:bb.getSize(new V())}
 }
 function render(p,log,dt,home,flight,t,paint,reveal){
  const clock=p.time+reveal
  wash(p,home,clock)
  guide(c,p,!home&&!p.finished)
  const sprayColor=paint, tips=[0,1].map(j=>pen(p.theme,log.at(-1)||{blend:.5,wet:0},j).col)
  dust(p,clock,home,flight,sprayColor||paint)
  const a=c.at(p.s,p.lane),yaw=Math.atan2(-a.tx,-a.tz)
  cars.forEach((car,i)=>{
   const b=i?p.bots[i-1]:p,k=i?c.at(b.s,b.lane):a
   car.root.visible=(!i||(!home&&b.s<c.L+12&&Math.abs(p.s-b.s)<165))&&flight<.92
   if(!car.root.visible)return
   car.root.position.copy(toV(k,.074))
   const slide=i?clamp(k.bend,-1,1)*.34:p.slide
   car.root.rotation.set(Math.atan(k.slope),Math.atan2(-k.tx,-k.tz)-driftYaw*slide,.052*slide,'YXZ')
   car.animate(dt,home?0:b.speed,home?0:k.bend,slide,!home&&!i&&(p.charge>.05||p.boost>0),i?'#647080':sprayColor||paint,i?null:tips)
  })
  ink(p,log)
  scene.fog.density=.0055*(1-flight)
  if(flight>0||backdrop.userData.fading){
   const fade=clamp((flight-.49)*2.2)
   backdrop.traverse(o=>{
    if(o.isInstancedMesh){
     o.material.transparent=fade>0;o.material.opacity=1-fade*.88
    }
   })
   backdrop.userData.fading=flight>0
  }
  cam.far=flight>.5?3200:1260
  cam.fov=home?48:63+Math.max(0,p.speed-25)*.84+Math.min(1,p.boost)*2.2
  const distance=home?Math.max(9.7,4.92/cam.aspect):8.65, angle=home?yaw+2.57+Math.sin(t*.6)*.155:yaw+p.slide*.055
  cam.position.set(a.x+distance*Math.sin(angle),a.y+(home?4.72:4.42)-Math.cos(angle-yaw)*distance*a.slope*.64,a.z+distance*Math.cos(angle))
  const aim=c.at(p.s+(home?0:6.2),p.lane*.4)
  cam.lookAt(toV(aim,home?.57:.01))
  cam.rotateZ(home?-.028:-p.slide*.045)
  if(flight>0){
   const {size,center}=above
   const height=1.19*Math.max(size.z,size.x/cam.aspect)*.5/Math.tan(cam.fov*pi/360)
   cam.position.lerp(center.clone().add(new V(0,height,0)),flight**1.9)
   cam.quaternion.slerp(new T.Quaternion().setFromAxisAngle(new V(1,0,0),-rot),1-(1-flight)**2.6)
  }
  cam.updateProjectionMatrix();renderer.render(scene,cam)
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.85));renderer.setSize(w,h,false);cam.aspect=w/h
 }
 return {switchTrack,render,resize}
}

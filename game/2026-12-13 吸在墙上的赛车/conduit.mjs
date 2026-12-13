import * as T from 'three'
import {danger,zone,fork,side,live} from './courses.mjs'
import {clamp,turn,radial,shift} from './orbit.mjs'
const ink=0x171434,steel=0x33396f,pale=0x7f92d8,milk=0xd3e8ff,slate=0x3e4c8c
export const lanes=[0x35deff,0xff71af,0xff9b51,0x62ffe3,0xce9bff,0xff73cc,0x9afa79,0x739dff]
const tau=2*Math.PI
function print(w,h,f){
 const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
function boards(){
 return print(512,1024,(c,w,h)=>{
  const shade=c.createLinearGradient(0,0,w,0)
  for(const [l,col] of [[0,'#353370'],[.14,'#202950'],[.36,'#404778'],[.52,'#454f88'],[.84,'#262955'],[1,'#444692']])shade.addColorStop(l,col)
  c.fillStyle=shade;c.fillRect(0,0,w,h)
  for(let n=0;n<8;n++){
   c.fillStyle='#14132d';c.fillRect(0,n*128,w,4)
   c.fillStyle='#aeb5f85c';c.fillRect(0,n*128+4,w,2)
   for(const x of [41,470]){
    c.fillStyle='#282548';c.fillRect(x-12,n*128,24,128)
    for(let y=0;y<15;y++){
     c.fillStyle=y===0?'#fff':'#606b94'
     c.fillRect(x-10,n*128+y*8,20,2)
    }
   }
  }
  for(const x of [16,w-18]){
   c.fillStyle='#98c2f4';c.fillRect(x-4,0,8,h)
  }
  for(const x of [120,w-120]){
   c.fillStyle='#100c273d';c.fillRect(x-14,0,28,h)
   c.fillStyle='#8996ca';c.fillRect(x-4,0,2,h)
  }
  c.lineWidth=3
  for(let n=0;n<4;n++){
   const y=n*256
   c.strokeStyle='#151733';c.beginPath();c.moveTo(190,y);c.lineTo(190,y+52);c.lineTo(325,y+106);c.lineTo(325,y+256);c.stroke()
   for(let i=0;i<2;i++){
    c.beginPath();c.moveTo(175,y+175+i*29);c.lineTo(256,y+145+i*29);c.lineTo(337,y+175+i*29)
    c.lineWidth=9;c.strokeStyle=i?'#8796c5':'#c0d3f7';c.stroke();c.lineWidth=3
   }
   c.font='900 14px monospace';c.fillStyle='#a5b9f3';c.fillText('N-0'+n,341,y+37)
  }
 })
}
// Assemble one seamless 48 m section. Each rail has its own colour identity.
class Frame{
 pos=[];rgb=[];ids=[]
 quad(c,points){
  const value=new T.Color(c),id=this.pos.length/3
  for(const a of points){this.pos.push(...a);this.rgb.push(value.r,value.g,value.b)}
  this.ids.push(id,id+1,id+2,id,id+2,id+3)
 }
 cube(x,y,z,a,b,d,c){
  const xy=(s,t,k)=>[x+a*s/2,y+b*t/2,z+d*k/2]
  for(let l of [-1,1]){
   this.quad(c,[xy(l,1,1),xy(l,1,-1),xy(l,-1,-1),xy(l,-1,1)])
   this.quad(c,[xy(1,l,1),xy(1,l,-1),xy(-1,l,-1),xy(-1,l,1)])
   this.quad(c,[xy(1,-1,l),xy(1,1,l),xy(-1,1,l),xy(-1,-1,l)])
  }
 }
 mesh(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));geo.setIndex(this.ids)
  return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 }
}


const colors=[
 [0x43eafa,0xbc89ff,0xff9a5c,0xff79cb],
 [0x45ffcd,0x56c6ff,0x92faff,0x75a7ff],
 [0xff9061,0xffd744,0xff6681,0xb9a2ff],
 [0xff69d8,0x875aff,0xfdd1ff,0xbf63ff],
 [0xff692d,0xffce58,0xff9888,0xe24f3f],
 [0xd5ff35,0x78fffd,0xafffff,0xa4ec30],
 [0xffcf78,0x75e1ff,0xffc952,0xe29333],
 [0x53dfff,0xff6586,0x50ffd5,0xe3faff],
 [0xa044ff,0xf75bfa,0x876cff,0xff65af],
 [0xffb13b,0x23fffc,0xff587a,0x57cfff],
 [0xbaffff,0x48fff0,0x4980ff,0x75ffc0],
 [0xffd456,0xfffab6,0xfe6882,0xe9b242]
]
const lights={rock:0xff600c,zap:0xff3055,gap:0xff1e60,ring:0xffc433,pad:0x40edff,block:0xff1444,bolt:0xd6ff43,warp:0xc47aff,shield:0x65ff94}
const vector=(v)=>new T.Vector3(...v)
function point(f,x,y){
 return [f.x+x*f.right[0]+y*f.up[0],f.y+x*f.right[1]+y*f.up[1],f.z+x*f.right[2]+y*f.up[2]]
}
function pose(route,s){
 const i=Math.max(0,Math.floor(s)),a=route[i],b=route[i+1],t=s-i
 const m=new T.Matrix4().makeBasis(vector(a.right),vector(a.up),vector(a.forward).negate())
 m.setPosition(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y),a.z+t*(b.z-a.z))
 const rotation=new T.Quaternion().setFromRotationMatrix(m)
 const next=new T.Matrix4().makeBasis(vector(b.right),vector(b.up),vector(b.forward).negate())
 rotation.slerp(new T.Quaternion().setFromRotationMatrix(next),t)
 return m.makeRotationFromQuaternion(rotation).setPosition(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y),a.z+t*(b.z-a.z))
}
function tile(type){
 return print(256,512,(c,w,h)=>{
  const tone='#'+lights[type].toString(16).padStart(6,'0')
  const g=c.createLinearGradient(0,0,w,0)
  for(const [p,a] of [[0,'ff'],[.05,'85'],[.5,'55'],[.95,'85'],[1,'ff']])g.addColorStop(p,tone+a)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.shadowColor=tone;c.shadowBlur=14;c.strokeStyle=danger(type)?'#ff5356':'white'
  for(let i=0;i<4;i++){
   c.beginPath();c.lineWidth=19
   if(danger(type)){c.moveTo(44,29+128*i);c.lineTo(212,103+128*i);c.moveTo(212,29+128*i);c.lineTo(44,103+128*i)}
   else{c.moveTo(42,90+i*128);c.lineTo(128,26+i*128);c.lineTo(214,90+128*i)}
   c.stroke()
  }
 })
}
function channel(p,start,length,wall,width,height,mat,color){
 const pos=[],uv=[],ix=[],a=wall*turn,co=Math.cos(a),si=Math.sin(a)
 let count=0
 for(let k=0;k<=length;k+=2){
  const f=p.route[Math.floor(start+k)]
  for(const j of [-1,1]){
   const t=j*width,r=6-height
   pos.push(...point(f,r*si+t*co+side(wall)*fork(p.level,start+k),-r*co+t*si));uv.push((j+1)/2,k/length)
  }
  if(k>0)ix.push(count-2,count-1,count,count,count-1,count+1)
  count+=2
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix)
 return new T.Mesh(g,mat)
}
function railChunk(p,start,end,skin){
 const group=new T.Group(),rib=new Frame(),pos=[],uv=[],ix=[],rgb=[]
 const theme=colors[p.level]
 for(let s=start;s<end;s+=2){
  const n=s<p.portal?4:8,width=n===4?2.43:1.67
  const f=p.route[s],g=p.route[s+2],offset=fork(p.level,s),after=fork(p.level,s+2),field=zone(p.level,s)
  for(let j=0;j<n;j++){
   if(p.breaks?.get(s)?.includes(j))continue
   const a=j*tau/n,si=Math.sin(a),co=Math.cos(a),tone=offset?j<4?0x32fbff:0xfa73ff:field==='pull'?0xf833fa:field==='hyper'?0xbbffff:theme[(j+Math.floor(j/4))%4]
   const xy=(fr,t,r=6)=>point(fr,r*si+t*co+side(j)*(fr===f?offset:after),-r*co+t*si)
   const id=pos.length/3
   pos.push(...xy(f,-width),...xy(f,width),...xy(g,width),...xy(g,-width))
   let hue=field==='pull'?[1,.31,1]:field==='hyper'?[.48,1,1]:offset?j<4?[.44,1,1]:[1,.49,1]:p.level===1?[.65,.87,1]:p.level===2?[1,.64,.73]:[1,1,1]
   for(let z=0;z<4;z++)rgb.push(...hue)
   uv.push(0,s/18,1,s/18,1,(s+2)/18,0,(s+2)/18)
   ix.push(id,id+1,id+2,id,id+2,id+3)
   for(let d of [-1,1]){
    const u=(width-.05)*d,v=(width+.12)*d
    rib.quad(s%14===0?milk:tone,[xy(f,u,5.994),xy(f,v,5.994),xy(g,v,5.994),xy(g,u,5.994)])
    rib.quad(steel,[xy(f,v),xy(f,v,6.34),xy(g,v,6.34),xy(g,v)])
   }
   if(s%12===0){
    const A=xy(f,-width-.26,6.38),B=xy(f,width+.26,6.38)
    rib.quad(steel,[A,B,xy(g,width+.26,6.38),xy(g,-width-.26,6.38)])
   }
  }
  if(offset===0&&(s%(field?18:54)===0||s===p.portal||s===p.total)){
   const num=s===p.total?48:16
   for(let i=0;i<num;i++){
    const a=i*tau/num,b=(i+1)*tau/num
    const q=(r,t)=>point(f,r*Math.sin(t),-r*Math.cos(t))
    const finish=s===p.total
    rib.quad(finish?i%2?milk:ink:field?(i+(s/18))%4===0?milk:field==="pull"?0x942fcd:0x2597ee:steel,[q(6.4,a),q(7.38,a),q(7.38,b),q(6.4,b)])
    rib.quad(s===p.portal?0xedffff:theme[(i>>2)%4],[q(6.25,a),q(6.42,a),q(6.42,b),q(6.25,b)])
   }
  }
 }
 const geom=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])geom.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 geom.setIndex(ix)
 group.add(new T.Mesh(geom,skin),rib.mesh())
 return group
}
function badge(type){
 const col=lights[type]
 const tex=print(192,192,(c,w,h)=>{
  const tone='#'+col.toString(16).padStart(6,'0')
  c.shadowColor=tone;c.shadowBlur=12
  c.beginPath()
  for(let j=0;j<8;j++){const a=(j+.5)*tau/8;c.lineTo(96+85*Math.sin(a),96+85*Math.cos(a))}
  c.closePath();c.fillStyle='#111533ec';c.fill();c.strokeStyle=tone;c.lineWidth=13;c.stroke()
  c.lineWidth=11;c.strokeStyle='white';c.beginPath()
  if(type==='shield'){c.moveTo(96,54);c.lineTo(96,138);c.moveTo(54,96);c.lineTo(138,96)}
  if(type==='bolt'){c.moveTo(115,41);c.lineTo(67,102);c.lineTo(119,91);c.lineTo(82,150)}
  if(type==='pad'||type==='warp')for(const y of [57,97]){c.moveTo(54,y+35);c.lineTo(96,y);c.lineTo(138,y+35)}
  if(type==='ring'){c.arc(96,96,37,0,tau)}
  if(danger(type)){c.moveTo(61,61);c.lineTo(131,131);c.moveTo(61,131);c.lineTo(131,61)}
  c.stroke()
 })
 return new T.Mesh(new T.PlaneGeometry(2.45,2.45),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide}))
}
function assets(){
 const atlas={}
 for(const type of Object.keys(lights)){
  const color=lights[type],obj=new T.Group()
  const light=new T.MeshBasicMaterial({color})
  const add=(geo,x,y,z,mat)=>{const m=new T.Mesh(geo,mat||light);m.position.set(x,y,z);obj.add(m);return m}
  const icon=badge(type);obj.add(icon);icon.position.set(0,1.37,.12)
  if(type==='rock'){
   icon.visible=false
   const rock=add(new T.DodecahedronGeometry(1.39,0),0,1.28,0,new T.MeshStandardMaterial({color:0x95371f,flatShading:true,emissive:0x53130e}))
   rock.scale.y=.95
   add(new T.IcosahedronGeometry(1.4,0),0,1.28,0,new T.MeshBasicMaterial({color:0xffb937,wireframe:true}))
  }else if(type==='zap'){
   icon.visible=false
   for(const d of [-1,1])add(new T.BoxGeometry(.14,2.35,.26),d*1.56,1.19,0)
   for(let j=0;j<3;j++){
    const path=Array.from({length:10},(_,k)=>new T.Vector3((k-4.5)*.34,.41+j*.76+.23*(k%2?1:-1),0))
    add(new T.TubeGeometry(new T.CatmullRomCurve3(path),18,.082,4),0,0,0,new T.MeshBasicMaterial({color:j===1?0xfffcad:0xff335b}))
   }
  }else if(type==='gap'){
   icon.visible=false
   for(const d of [-1,1])add(new T.BoxGeometry(.16,1.15,.27),d*1.54,.59,0)
   add(new T.BoxGeometry(3.4,.11,.44),0,.08,0)
  }else if(type==='block'){
   const t=print(384,192,(c,w,h)=>{
    c.fillStyle='#bc123fee';c.fillRect(0,0,w,h)
    c.fillStyle='#ff3854';for(let i=0;i<h;i+=18)c.fillRect(0,i,w,7)
    for(const x of [0,w-50]){
     c.fillStyle='#ffaaaa';c.fillRect(x,0,50,h)
     c.fillStyle='#721632';for(let i=0;i<6;i++){
      c.beginPath();c.moveTo(x,40*i);c.lineTo(x+50,40*i-20);c.lineTo(x+50,40*i);c.lineTo(x,40*i+20);c.fill()
     }
    }
   })
   add(new T.BoxGeometry(3.26,2.45,.5),0,1.22,0,new T.MeshBasicMaterial({map:t}))
   icon.position.z=.29
  }else if(type==='ring'||type==='warp'){
   icon.visible=type==='warp'
   for(let i=0;i<(type==='warp'?3:1);i++)add(new T.TorusGeometry(1.45,.14,6,12),0,1.52,-i*1.6)
   add(new T.TorusGeometry(1.32,.045,4,12),0,1.52,.09,new T.MeshBasicMaterial({color:0xfffdeb}))
   if(type==='ring')add(new T.OctahedronGeometry(.59),0,1.48,0,new T.MeshPhongMaterial({color,emissive:0xc86600}))
  }else{
   for(const d of [-1,1])add(new T.BoxGeometry(.14,1.28,.37),1.49*d,.63,0)
   if(type==='pad')icon.scale.setScalar(.75)
  }
  atlas[type]={obj,mat:new T.MeshBasicMaterial({map:tile(type),transparent:true,side:T.DoubleSide,depthWrite:false})}
 }
 return atlas
}
const liveries=[0xff425b,0xffc532,0x89ff38,0xed42fa,0x00e8db,0xff8445,0xa68bff]
function fighter(i){
 const hue=liveries[i],b=new Frame(),u=.79+.08*(i%3)
 b.cube(0,.48,-.12,1.14,.45,2.96,ink)
 b.cube(0,.74,-.06,1.03,.27,2.56,hue)
 b.cube(0,.98,-.12,.79,.35,1.49,0x102344)
 b.cube(0,1.18,-.1,.64,.08,.92,0x7ac1ec)
 b.cube(0,.77,1.34,.91,.072,.11,0xff456b)
 for(const d of [-1,1]){
  b.cube(d*u,.43,0,.31,.33,2.2,steel)
  b.quad(hue,[[d*.26,.68,-1.63],[d*u,.87,-.94],[d*1.08,.96,1.19],[d*.36,.71,1.48]])
  b.cube(d*.72,.48,1.07,.48,.55,.74,hue)
  b.cube(d*.72,.48,1.45,.37,.31,.06,0xffffff)
  b.cube(d*.66,.46,-1.06,.59,.64,.72,hue)
  if(i%2===0)b.cube(d*.98,1,1,.07,.79,.57,hue)
  b.cube(d*.5,.86,1.09,.1,.56,.16,steel)
 }
 b.cube(0,1.11,1.15,2.28,.12,.4,i%3===2?milk:hue)
 // Different rear profiles remain recognisable from a distance.
 for(let side of [-1,1]){
  const s=side
  b.cube(s*.92,.24,.98,.34,.35,.8,ink)
  b.cube(s*.92,.28,1.39,.3,.09,.06,hue)
  b.cube(s*.78,.95,1.21,.59,.071,.15,0xff4158)
  b.cube(s*.34,.65,1.384,.28,.23,.07,slate)
  if(i%3===1){
   b.quad(hue,[[s*.7,.7,.45],[s*1.34,1.54,1.21],[s*1.24,1.55,1.4],[s*.57,.95,1.16]])
   b.cube(s*1.18,1.43,1.29,.27,.07,.32,milk)
  }
  if(i%3===2)b.cube(.86*s,1.21,.97,.2,.17,.98,hue)
 }
 b.cube(0,.69,1.465,.42,.16,.05,0xffed90)
 b.cube(0,.32,1.37,1.17,.09,.23,steel)
 const f=b.mesh()
 const jets=new Frame()
 for(let d of [-1,1])for(let k=0;k<6;k++){
  const xy=(t,r,z)=>[d*.72+Math.sin(t)*r,.48+Math.cos(t)*r,z]
  const a=k*tau/6,q=(k+1)*tau/6
  jets.quad(hue,[xy(a,.15,0),xy(q,.15,0),xy(q,.018,1),xy(a,.018,1)])
 }
 const plume=jets.mesh();plume.position.z=1.48;f.add(plume)
 const aura=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0x55ff93,opacity:.18}))
 aura.scale.set(1.26,1.04,1.9);aura.position.y=.64;f.add(aura)
 return {f,plume,aura}
}
export function conduit(scene){
 const root=new T.Group(),world=new T.Group(),t=boards(),atlas=assets()
 t.wrapT=T.RepeatWrapping
 const skin=new T.MeshBasicMaterial({map:t,side:T.DoubleSide,vertexColors:true})
 scene.add(root);root.add(world);root.matrixAutoUpdate=false
 const pilots=liveries.map((_,i)=>{const obj=fighter(i);root.add(obj.f);return obj})
 const dock=new T.Mesh(new T.PlaneGeometry(4.8,121).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:t}))
 dock.geometry.attributes.uv.array[1]=dock.geometry.attributes.uv.array[3]=8
 dock.position.set(0,-6,-47);scene.add(dock)
 let level=-1,blocks=[]
 const base=new T.Matrix4(),adj=new T.Matrix4()
 function build(p){
  for(const b of blocks){
   b.obj.traverse(m=>{if(m.isMesh&&!m.userData.shared){m.geometry.dispose();if(m.material!==skin&&!m.material.map)m.material.dispose()}})
  }
  world.clear();blocks=[];level=p.level
  const add=(obj,start,end)=>{world.add(obj);blocks.push({obj,start,end})}
  // Solid geometry follows the centreline. Coloured lead-ins are visible
  // before the physical pickup rounds a bend.
  for(let s=0;s<p.total+115;){
   const end=Math.min(s+84,s<p.portal?p.portal:Infinity)
   add(railChunk(p,s,end,skin),s,end);s=end
  }
  const pre=railChunk(p,0,48,skin);pre.position.z=48;add(pre,-48,0)
  for(const g of p.gates){
   const group=new T.Group()
   for(const {type,wall} of g.items){
    const {mat,obj}=atlas[type],m=obj.clone()
    m.traverse(o=>{o.userData.shared=true})
    const a=wall*turn
    m.matrixAutoUpdate=false
    if(wall%2===1&&(type==='block'||type==='shield'))m.children[0].rotation.z=-turn
    m.userData.kind=type
    m.matrix.copy(pose(p.route,g.s)).multiply(base.makeTranslation(fork(p.level,g.s)*side(wall),0,0)).multiply(adj.makeRotationZ(a)).multiply(adj.makeTranslation(0,-5.96,0))
    m.userData.origin=m.matrix.clone()
    group.add(m)
    const span=danger(type)?30:type==='pad'?24:type==='bolt'?30:14
    group.add(channel(p,g.s-span,span+(type==='bolt'?54:0),wall,1.44,.038,mat))
   }
   add(group,g.s-30,g.s+60);blocks.at(-1).at=g.s
  }
 }
 return (p,time,home)=>{
  dock.visible=home;root.visible=!home
  if(home)return
  if(level!==p.level)build(p)
  root.matrix.makeTranslation(-shift(p),0,-p.s).multiply(pose(p.route,p.s).invert())
  root.matrixWorldNeedsUpdate=true
  for(const b of blocks){
   b.obj.visible=b.start<p.s+191&&b.end>p.s-14
   if(b.at!=null){
    const distance=b.at-p.s
    b.obj.visible=distance<130&&distance>-60
    if(b.obj.visible)for(const m of b.obj.children)if(m.isGroup){
     m.visible=distance>-.7
     const type=m.userData.kind
     const size=clamp((130-distance)/25,0,1)
     if(type==='zap'){
      const on=live(b.at,p.time)
      for(let i=3;i<6;i++)m.children[i].visible=on
      const warning=!on&&live(b.at,p.time+.6)
      m.children[0].visible=warning
      m.children[0].position.y=1.4+.12*Math.sin(time*22)
      m.children[1].scale.y=m.children[2].scale.y=on?1:.28
      m.children[3].position.y=.1*Math.sin(p.time*39)
      b.obj.children[b.obj.children.indexOf(m)+1].visible=on
     }
     if(type==='rock'){
      m.children[1].rotation.set(time*.95,b.at,time*.68)
      m.children[1].position.y=m.children[2].position.y=1.28+clamp((distance-15)/58,0,1)*2.3
     }
     if(m.userData.size!==size){
      m.matrix.copy(m.userData.origin).scale(new T.Vector3(size,size,size))
      m.matrixWorldNeedsUpdate=true;m.userData.size=size
     }
    }
   }
  }
  for(const c of p.cars){
   const {f,plume,aura}=pilots[c.id-1],d=c.s-p.s
   f.visible=d>-.38&&d<139
   if(!f.visible)continue
   const xy=radial(c),player=radial(p)
   if(d<2&&Math.hypot(player.x-xy.x,player.y-xy.y)<1.6){f.visible=false;continue}
   f.matrixAutoUpdate=false
   f.matrix.copy(pose(p.route,c.s)).multiply(base.makeTranslation(xy.x+shift(c),xy.y,0)).multiply(adj.makeRotationZ(xy.phi))
   f.matrixWorldNeedsUpdate=true
   plume.scale.z=(c.boost||c.warp?2.43:.58)+.19*Math.sin(time*48)
   aura.visible=c.shield
  }
 }
}

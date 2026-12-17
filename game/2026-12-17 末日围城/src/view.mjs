import {pavement,insignia,glassMap,signs,softMap,sky} from './materials.mjs'
import * as T from 'three'
import {makeHero} from './chars.mjs'
import {heroes,buildings,ally,dist,trees,surface} from './world.mjs'
const {sin,cos,PI,min,max,abs}=Math
const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,1,.15,155)
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),alpha:true,antialias:true})
const hud=document.querySelector('#fx'),ctx=hud.getContext('2d'),screen=hud.parentNode
const light=new T.DirectionalLight('#ffdda0',3.15),target=light.target
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
light.castShadow=true;light.shadow.mapSize.set(1024,1024)
Object.assign(light.shadow.camera,{left:-21,right:21,bottom:-21,top:21,near:1,far:110})
light.shadow.camera.updateProjectionMatrix()
light.shadow.bias=-.00023;light.shadow.normalBias=.035;light.shadow.radius=2
const rim=new T.DirectionalLight('#a0dfff',1.26);rim.position.set(5,5,9)
const fill=new T.HemisphereLight('#c7daff','#c89eb4',1.22)
const street=pavement(),emblem=insignia(),horizon=sky(),soft=softMap()
scene.add(light,target,rim,fill,street,emblem)
const roster=heroes.map(h=>{const b=makeHero(h[1]);scene.add(b.root);return b})
let W,H
function resize(){
 W=screen.clientWidth;H=screen.clientHeight
 const d=min(2,devicePixelRatio)
 renderer.setPixelRatio(min(1.7,d));renderer.setSize(W,H,false)
 hud.width=W*d;hud.height=H*d;ctx.setTransform(d,0,0,d,0,0)
 cam.aspect=W/H
}
resize();new ResizeObserver(resize).observe(screen)
function batch(geo,n,basic=false){
 const mat=basic?new T.MeshBasicMaterial():new T.MeshLambertMaterial()
 const b=new T.InstancedMesh(geo,mat,n);b.frustumCulled=false;b.count=0;scene.add(b);return b
}
const block=new T.BoxGeometry(),city=batch(block,8500),things=batch(block,5200),glow=batch(block,650,true),shadows=batch(new T.CircleGeometry(1,18),140,true),coin=batch(new T.CylinderGeometry(.38,.38,.15,12),120)
shadows.material.transparent=true;shadows.material.map=soft;shadows.material.opacity=.84;shadows.material.depthWrite=false
const ghost=batch(block,1100)
ghost.material.transparent=true;ghost.material.opacity=.29;ghost.material.depthWrite=false
const pane=new T.PlaneGeometry(),glass=batch(pane,540,true),facades=signs().map(map=>{
 const b=batch(pane,32,true);b.material.map=map;return b
})
glass.material.map=glassMap()
const leaves=batch(new T.DodecahedronGeometry(1,0),112),tires=batch(new T.CylinderGeometry(1,1,1,16).rotateZ(Math.PI/2),300)
const flare=batch(pane,300,true)
Object.assign(flare.material,{map:soft,transparent:true,opacity:.59,depthWrite:false,blending:T.AdditiveBlending})
const dynamic=[things,shadows,glow,coin,ghost,glass,leaves,tires,flare,...facades]
for(const mesh of [things,leaves,tires]){mesh.castShadow=true;mesh.receiveShadow=true}
city.receiveShadow=true
things.material=new T.MeshPhongMaterial({shininess:23,specular:0x222230})
coin.material=new T.MeshPhongMaterial({shininess:34,specular:0xffc740,emissive:0x7c3a00})
const obj=new T.Object3D(),col=new T.Color()
function add(b,c,x,y,z,w,h,d,ry=0,rx=0,rz=0){
 obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix()
 b.setMatrixAt(b.count,obj.matrix);b.setColorAt(b.count++,col.set(c))
}
function shadow(x,z,r,y=0){add(shadows,0x0e0923,x,y+.052,z,r*1.48,r*1.17,1,0,-PI/2)}
const box=(...v)=>add(city,...v),prop=(...v)=>add(things,...v),lamp=(...v)=>add(glow,...v)
box(0x1a263d,0,-.31,0,154,.4,154)
for(let i=-3;i<=3;i++){
 for(let j=-31;j<=31;j++){
 box(0xbeb084,i*18+9,.006,j*2,.065,.016,.7)
 box(0xbeb084,j*2,.006,i*18+9,.7,.016,.065)
 }
 for(let j=-3;j<=3;j++){
 for(let k=-2;k<=2;k++){
 box(0xd6d4c7,i*18+9+k,.009,j*18+5.8,.54,.02,1.2)
 box(0xd6d4c7,i*18+5.8,.009,j*18+9+k,1.2,.02,.54)
 }
 }
 for(let s of [-1,1]){
 box(0xe64233,63*s,.38,i*18,1,.8,18);box(0xe64233,i*18,.38,63*s,18,.8,1)
 }
}
for(let b of buildings){
 const {x,z}=b
 box(0x939ba0,x,.026,z,13.28,.14,13.28)
 for(let j=-6;j<=6;j++){
 box(0x485468,x+j,.1,z,.035,.01,13.25)
 box(0x485468,x,.1,z+j,13.25,.01,.035)
 }
 for(const a of [-1,1]){
 box(0xc8c2af,x+a*6.57,.115,z,.13,.05,13.25)
 box(0xc8c2af,x,.115,z+a*6.57,13.25,.05,.13)
 }
 box(0x242e49,x-.45,.075,z-.28,11.85,.03,11.9)
}
function drawTrees(p){
 for(const {x,z} of trees){
 const fade=abs(p.x-x)<1.9&&z>p.z&&z-p.z<4.6&&p.y<3.7
 const box=(...v)=>add(fade?ghost:things,...v)
 box(0x263853,x,.32,z,1.6,.6,1.6);box(0x825537,x,1.6,z,.36,2.4,.36)
 box(0x8498a1,x,.62,z,1.79,.12,1.79);box(0x2a4338,x,.7,z,1.55,.08,1.55)
 for(const a of [-1,1]){
 box(0x52312a,x+a*.27,2.02,z,.22,1.28,.24,0,0,-a*.61)
 box(0xffb053,x+a*.56,.37,z+.81,.34,.085,.035)
 }
 if(!fade){
 for(let n=0;n<11;n++){
 let a=n*2.4+x,r=n<8?.62:.22
 add(leaves,[0x135c55,0x237d5c,0x529842,0x91b842][Math.floor(n/3)],x+cos(a)*r,2.32+n*.126,z+sin(a)*r,.72,.8,.7,a,n*.18)
 }
 shadow(x,z,1.55)
 }else box(0x318278,x,2.98,z,1.85,2.1,1.85)
}
}
for(let v of [-1,1])for(let j=-5;j<=5;j++){
 box(0x609b70,v*36,.02,-v*18+j,11,.05,.94)
 box(0x36596a,v*36+j,.65,-v*18+5,.32,1.3,.32)
}
// Canal and raised crossings in the west district.
for(let i=-3;i<=3;i++){
 box(0x197799,-27,.017,i*18,5.8,.04,18)
 for(let k=-4;k<=4;k++)box(0x449daa,-27+sin(k*12)*1.7,.045,i*18+k,1.3,.016,.08)
 box(0x5b5e72,-27,.048,i*18+9,7.5,.07,6.5)
 for(let s of [-1,1]){
 box(0xe03e28,-27,.38,i*18+9+3*s,7,.16,.17)
 for(let k=-3;k<=3;k++)box(0x852626,-27+k,.21,i*18+9+3*s,.13,.4,.15)
 }
}
// The distant skyline remains visible beyond the playable streets.
for(let i=-10;i<=10;i++)for(const side of [-1,1]){
 const height=9+9*abs(sin(i*34+side))
 for(let axis=0;axis<2;axis++){
 const x=axis?i*7:side*72,z=axis?side*72:i*7
 box(0x304362,x,height/2,z,6.7,height,6.7)
 box(0x304362,x,height+.8,z,4.3,1.6,4.3)
 for(let j=1;j<height;j+=2)box(0x597797,x,j,z,6.78,.69,6.78)
 }
}
const wall=[0x485779,0x984739,0x575069,0x2c6067,0xb88557,0x344e72,0x86424c]
function tower(x,z,h,k){
 const c=wall[k],edge=0x26364c,front=z+5.54
 prop(c,x,h/2,z,11,h,11)
 prop(edge,x,h-.24,z,11.35,.42,11.35)
 prop(0x657788,x,h,z,11.24,.13,11.24)
 prop(0x424e65,x,h+.074,z,10.54,.03,10.54)
 for(const s of [-1,1]){
 prop(0x96a4b4,x+s*5.5,h+.16,z,.18,.24,11.1)
 prop(0x96a4b4,x,h+.16,z+s*5.5,11.1,.24,.18)
 prop(edge,x+s*5.25,h/2,front,.48,h,.29)
 for(let j=-4;j<=4;j+=2)prop(edge,x+s*5.54,h/2,z+j,.16,h,.11)
 }
 for(let j=1.26;j<h-.62;j+=1.65){
 const band=(k+Math.floor(j/1.59))%4
 add(glass,[0xd8efff,0x91abce,0xffe2bb,0x8099c2][band],x,j,front,10,1.24,1,0,0,band%2?PI:0)
 if(k%3===1)for(let q=-4;q<=4;q+=2)prop(c,x+q,j,front+.06,.24,1.62,.22)
 prop(edge,x,j-.64,front,10.62,.15,.4)
 for(const side of [-1,1]){
 add(glass,0xc4d8ff,x+side*5.51,j,z,10.65,1.19,1,side*PI*.5)
 prop(edge,x+side*5.5,j-.65,z,.32,.15,11)
 }
 }
 for(const side of [-1,1]){
 prop(0x25364b,x+side*1.29,1.23,front+.17,.28,2.44,.5)
 prop(0x344961,x+side*.55,1.12,front+.16,1.07,2.22,.16)
 prop(0x162136,x+side*.55,1.24,front+.27,.87,1.71,.05)
 lamp(0xffca75,x+side*1.3,1.52,front+.445,.1,.86,.04)
 add(flare,0xff993a,x+side*1.3,1.5,front+.48,1.26,1.8,1)
 }
 prop(0x18283a,x,2.55,front+.3,4.7,.87,.87)
 add(facades[k],0xffffff,x,2.58,front+.75,4.39,.76,1)
 lamp(k%2?0xff9a62:0x62e9ff,x,2.13,front+.77,4.46,.065,.08)
 for(let i of [-1,1]){
 prop(0x28394e,x+i*3.7,h+.29,z-3,2,.5,1.6)
 prop(0x829097,x+i*3.7,h+.6,z-3,2.05,.17,1.66)
 for(let j=-3;j<=3;j++)prop(0x253246,x+i*3.7,h+.706,z-3+j*.178,1.68,.06,.09)
 prop(0x303849,x+i*3.7,h+.2,z-1,.18,.2,3.3)
 }
 for(let side of [-1,1]){
 const u=x+side*5.14
 prop(0x26354c,u,1.73,front+.48,.09,3.48,.09)
 prop(0x293348,u,3.46,front+.8,.19,.14,.97)
 lamp(0xffe1a9,u,3.38,front+1.12,.24,.12,.53)
 add(flare,0xffc45c,u,3.32,front+1.29,1.94,1.94,1,0,-.7)
 add(flare,0xff9534,u,.14,front+1.28,3.8,4.1,1,0,-PI/2)
 }
 prop(0x253349,x-3.8,h+1.14,z+3,.09,2.4,.09)
 lamp(0xff2821,x-3.8,h+2.39,z+3,.16,.16,.16)
 add(flare,0xff2904,x-3.8,h+2.39,z+3,1,1,1,0,-.75)
}
function car(x,z,k=0,y=0,fade=false){
 const prop=(...v)=>add(fade?ghost:things,...v)
 const c=[0xf5a31f,0xd4282e,0x2d7dc4][k%3]
 prop(0x1a2332,x,y+.34,z,1.72,.38,3.34)
 prop(c,x,y+.64,z,1.79,.47,3.25)
 prop(0x14273a,x,y+1.06,z-.17,1.55,.52,1.66)
 prop(0x355e78,x,y+1.09,z+.71,1.54,.72,.09,0,-.77)
 prop(c,x,y+1.38,z-.23,1.6,.12,1.38)
 prop(0x1d2639,x,y+.59,z+1.64,.9,.32,.08)
 prop(0xcbd7d9,x,y+.31,z+1.67,1.72,.11,.11)
 if(!fade)shadow(x,z,1.72,y)
 for(let s of [-1,1]){
 prop(c,x+s*.77,y+1.1,z-.21,.09,.58,.11)
 prop(c,x+s*.77,y+1.09,z+.71,.09,.76,.1,0,-.77)
 prop(c,x+s*.89,y+1.01,z+.53,.21,.12,.24)
 if(!fade){
 lamp(0xffedb1,x+s*.63,y+.63,z+1.65,.39,.19,.07)
 add(flare,0xffbe62,x+s*.63,y+.63,z+1.72,1.35,1.13,1,0,-.72)
 for(let j of [-1,1]){
 add(tires,0x131927,x+s*.83,y+.36,z+j*1.1,.24,.36,.36)
 add(tires,0x8996a7,x+s*.965,y+.36,z+j*1.1,.035,.211,.211)
 add(tires,0x22314a,x+s*.99,y+.36,z+j*1.1,.02,.115,.115)
 }
 }
 }
}
function zombie(e,t,menu=false,fade=false){
 const {x,z,a,b,hit,uid}=e,s=menu?1:b?1.7+b*.08:e.t===3?1.24:.91
 const recoil=e.stun>0?min(1,e.stun*7)*(.21+.2*hit/.105):0
 const q=e.stun>0?0:sin(t*(e.t===1?13:7)+uid*3),y=e.y+abs(q)*.09*s
 const swing=e.wind>0&&e.cast==='melee'?sin(PI*e.wind/.26):0
 const green=b?0xa7b34c:[0x88be62,0xb6eb48,0xff7e49,0x719b71,0xa484dc][e.t]
 const coat=b?(e.enraged?0xff4214:0x93253a):[0x484584,0x9c4343,0xdb3929,0x31455e,0x624883][e.t]
 function part(c,u,v,w,l,h,d,r=0){
 w-=max(0,v-.6)*recoil
 if(v>1){v-=recoil*.27;r-=recoil*.65}
 add(fade?ghost:things,hit>0?0xffede0:c,x+s*(u*cos(a)+w*sin(a)),y+s*v,z+s*(w*cos(a)-u*sin(a)),s*l,s*h,s*d,a,r)
 }
 part(coat,0,1,0,.82,.83,.49,.14)
 if(b){
 const metal=[0,0x627697,0xff7836,0xb76ade,0x74cdd5,0xffc037][b]
 part(0x232c41,0,1.17,.28,.7,.44,.12)
 part(metal,0,1.15,.36,.31,.31,.12)
 for(let j of [-1,1]){
 part(metal,.57*j,1.47,0,.49,.22,.71)
 if(b===1||b===5)part(metal,.54*j,1.18,.68,.44,.44,.39)
 if(b===2||b===5)part(metal,.36*j,2.26,.16,.18,.53,.21,-.38)
 if(b===3)part(metal,.49*j,1.88,-.24,.3,.83,.3,.4)
 if(b===4)part(0x324465,.62*j,1.63,.34,.3,.33,.99)
 }
 }
 if(!b){
 part(0x18243a,0,.76,0,.84,.13,.52)
 part(0x9c794b,0,.76,.28,.21,.1,.05)
 part(0x303a45,-.18,1.12,.256,.12,.55,.06,-.08)
 part(0x485565,.2,1.12,.256,.1,.55,.06,-.08)
 part(0x202939,0,1.33,.26,.33,.16,.06)
 }
 part(green,0,1.73,.12,.86,.8,.79)
 part(0x2c3146,0,2.11,.09,.9,.16,.8)
 part(0x360f28,0,1.55,.525,.42,.15,.045)
 part(0xfffbd7,-.08,1.59,.56,.13,.1,.06)
 for(let i of [-1,1]){
 part(0x171d30,.21*i,.106,.21*i*q+.056,.34,.21,.47,-q*i*.2)
 part(coat,.53*i,1.2,.05,.344,.34,.38,.11)
 part(0x192543,.21*i,.38,.16*i*q,.31,.74,.33,-q*i*.5)
 part(green,.54*i,1.19+swing*.35,.37-swing*.16,.24,.26,.94,.12+i*q*.21-swing*.9)
 part(0x242538,.21*i,1.83,.53,.31,.21,.04)
 part(0xff4724,.21*i,1.81,.56,.19,.12,.04)
 if(!fade&&!hit&&cos(a)>0){
 const u=.21*i,w=.59-1.21*recoil
 lamp(0xff4820,x+s*(u*cos(a)+w*sin(a)),y+s*(1.81-recoil*.27),z+s*(w*cos(a)-u*sin(a)),s*.16,s*.105,.05,a)
 }
 if(b||e.t===3)part(0x2b385a,.54*i,1.38,0,.46,.4,.6)
 }
 shadow(x,z,s*.84,e.y)
}
function pose(i,p,t,s,move,hit,menu=false,game=null){
 const b=roster[i];b.root.visible=true;b.root.scale.setScalar(s)
 const run=p.run||0,phase=p.stride||0,air=p.air||0
 const swing=game?sin(phase)*run*(p.walkDir??1):move
 const weight=i===1?1.16:1
 const punch=game?game.punch||0:+!!hit,hand=game&&game.combo%2?1:-1
 const side=cos(phase)*run
 const float=i===3?air:0
 const bob=game ? .045*(1-cos(phase*2))*run*weight:.1*abs(move)
 b.root.position.set(p.x,p.y+.23*s+.033*sin(t*3+i)+bob,p.z)
 b.root.rotation.y=p.face??p.a
 b.body.rotation.set((menu?0:run*.14+float*.3)+punch*.13,-swing*.13+hand*punch*.17,side*.045)
 b.head.rotation.y=swing*.095-hand*punch*.1
 b.head.rotation.x=-run*.08-float*.2
 for(let j=0;j<2;j++){
 const a=j?1:-1,leg=b.legs[j],arm=b.arms[j]
 leg.position.y=1.08+.115*max(0,side*a)+.07*air*(1+a)
 leg.rotation.set(swing*.68*a+air*(i===3?.36:a*.46),0,a*(.12+.045*run))
 const rest=menu?(j?-.35:-.82):-.33-swing*.72*a-.18*run
 const strength=i===1||i===3||!game?punch:punch*(a===hand?1:.28)
 arm.rotation.set(rest*(1-strength)-1.6*strength+float*(1-strength)*.75,0,a*(.21+.21*strength+.18*air))
 }
 if(b.cape)b.cape.rotation.x=.16+.08*sin(t*4)+run*.55+air*.4
 shadow(p.x,p.z,1.06*s,menu?0:surface(game||{cars:[]},p.x,p.z,0))
}
const v=new T.Vector3()
function pt(x,y,z){v.set(x,y,z).project(cam);return [(1+v.x)*W/2,(1-v.y)*H/2]}
function text(s,x,y,c,size=14){
 ctx.font='1000 '+size+'px Arial, Microsoft YaHei,sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=3.7;ctx.strokeStyle='#121832';ctx.strokeText(s,x,y);ctx.fillStyle=c;ctx.fillText(s,x,y)
}
function ring(p,r,c,fill=false){
 ctx.beginPath()
 for(let j=0;j<=36;j++){let a=j*PI/18;ctx.lineTo(...pt(p.x+r*sin(a),p.y+.13,p.z+r*cos(a)))}
 ctx.strokeStyle=c;ctx.lineWidth=2.5;ctx.stroke()
 if(fill){ctx.fillStyle=c+'25';ctx.fill()}
}
function effects(g){
 const p=g.p
 if(g.mark){
 ring(g.mark,g.mark.r,'#ff2926',true);ring(g.mark,g.mark.r*(1-g.mark.left/1.55),'#ffef4a')
 }
 if(g.lv[g.id]===10)ring(p,1.23+.07*sin(g.time*7),'#ffcf30')
 ring(p,1.04,g.boost?'#ffda32':g.guard?'#fff':'#27eaff')
 if(g.guard)for(let j=0;j<3;j++){const a=g.time*8+j*2.094;text('◉',...pt(p.x+1.5*sin(a),p.y+1.4,p.z+1.5*cos(a)),'#ff6040',24)}
 let nearest=null
 for(let e of g.mobs){
 const [x,y]=pt(e.x,e.y+(e.b?5.3:e.t===3?3.1:2.46),e.z)
 if(!nearest||dist(e,p)<dist(nearest,p))nearest=e
 if(e.wind>0){
 if(e.cast==='melee'||e.cast==='shot')text('!',x,y-8,'#ff503a',23)
 else ring(e.cast==='rush'?{x:e.tx,y:e.ty,z:e.tz}:e,e.radius,'#ff382e',true)
 }
 if(e.hp<e.max||e.b){
 const r=e.b?48:22
 const overlap=abs(x-W/2)<r/2+W*.06&&abs(y-H/2)<W*.097
 const left=overlap?(x<W/2?W*.43-r:W*.57):x-r/2
 ctx.fillStyle='#1c172b';ctx.fillRect(left-1,y-2,r+2,6);ctx.fillStyle='#ff4d40';ctx.fillRect(left,y-1,r*e.hp/e.max,4)
 }
 }
 if(nearest){
 const [x,y]=pt(nearest.x,nearest.y+1,nearest.z)
 if(x<7||x>W-7||y<H*.2||y>H*.79){
 const a=Math.atan2(y-H/2,x-W/2)
 ctx.save();ctx.translate(W/2+cos(a)*W*.4,H/2+sin(a)*H*.24);ctx.rotate(a);text('➤',0,6,'#ff6546',22);ctx.restore()
 }
 }
 const labels=[]
 for(let a of g.fx){
 const t=1-a.left/a.life,c=a.c
 ctx.globalAlpha=min(1,2-2*t)
 if(a.k==='text'){
 const [x,y]=pt(a.x,a.y+2.8+t*1.7,a.z)
 if(typeof a.s==='number'){
 if(labels.length>=9||abs(x-W/2)<W*.079&&abs(y-H/2)<W*.106)continue
 if(labels.some(([u,v])=>abs(u-x)<W*.095&&abs(v-y)<W*.056))continue
 labels.push([x,y])
 }
 text(a.s,x,y,c,W*(typeof a.s==='number'?.036:.044));continue
 }
 if(a.k==='pulse'){ring(a,a.r*(.2+.8*t),c,true);continue}
 const [x,y]=pt(a.x,a.y+1.54,a.z),[X,Y]=pt(a.X,a.Y+1.1,a.Z)
 if(a.k==='smash'){
 const angle=Math.atan2(Y-y,X-x)
 ctx.beginPath();ctx.arc(x,y,W*.087,angle-1.12+t,angle+.36+t)
 ctx.strokeStyle=c;ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()
 }
 if(a.k==='burst'||a.k==='smash'){
 const v=W/375,dist=(1-(1-t)**3)*v
 for(let j=0;j<9;j++){
 const u=cos(j*2.4),w=sin(j*2.4),len=(j%3*9+24)*dist,tail=len-13*v*(1-t)
 ctx.beginPath();ctx.moveTo(X+u*tail,Y+w*tail+14*t*t);ctx.lineTo(X+u*len,Y+w*len+14*t*t)
 ctx.strokeStyle=j%2?'#ffeb8a':c;ctx.lineWidth=2.6*(1-t)+.4;ctx.stroke()
 }
 continue
 }
 ctx.beginPath();ctx.moveTo(x,y)
 if(a.k==='bolt')for(let j=1;j<9;j++){
 const k=j/9,bend=sin(j*17+Math.floor(t*6)*5)*9
 ctx.lineTo(x+(X-x)*k+bend,y+(Y-y)*k+cos(j*6+t*9)*6)
 }
 ctx.lineTo(X,Y)
 ctx.save()
 ctx.globalCompositeOperation='lighter'
 ctx.strokeStyle=c
 for(let [width,opacity] of [[13,.1],[6,.32],[3,.68]]){
 ctx.globalAlpha=(1-t*.65)*opacity;ctx.lineWidth=width;ctx.stroke()
 }
 ctx.strokeStyle='white';ctx.lineWidth=1.5;ctx.stroke()
 ctx.restore()
 if(a.k==='disc'){
 let px=x+(X-x)*t,py=y+(Y-y)*t
 for(let [j,k] of ['#ff3e3d','#fff','#d61928','#2655aa'].entries()){
 ctx.beginPath();ctx.arc(px,py,13-2.35*j,0,7);ctx.fillStyle=k;ctx.fill()
 }
 text('★',px,py+3,'#fff',9)
 }
 }
 ctx.globalAlpha=1
}

const haze=new T.Fog(0x8194b9,22,54),sunset=new T.Fog(0xc76c55,12,48)
export function draw(g,menu,u,t){
 ctx.clearRect(0,0,W,H)
 for(const b of dynamic)b.count=0
 roster.forEach(b=>b.root.visible=false)
 city.visible=emblem.visible=!menu
 scene.background=menu?horizon:haze.color
 const sx=menu?0:g.p.x,sz=menu?0:g.p.z
 target.position.set(sx,0,sz);light.position.set(sx-23,29,sz-18)
 light.intensity=menu?3.8:3.15;rim.intensity=menu?2.35:1.18
 street.position.y=menu?-.015:0
 if(menu){
 scene.fog=sunset
 cam.fov=2*Math.atan(.364/cam.aspect)*180/PI
 cam.position.set(0,3.4,11);cam.lookAt(0,cam.aspect>.6?2.22:1.73,0)

 for(let i=-3;i<=3;i++)for(let j=0;j<5;j++)prop(0xaaa5aa,i*1.26,.008,2-j*3,.76,.02,1.3)
 for(let s of [-1,1])for(let j=0;j<6;j++){
 let h=6+sin(j*34+s)*3,x=s*(6.5+j*.56),z=-4-j*4
 prop(wall[j],x,h/2,z,4.2,h,3.96)
 prop(0x20273c,x,h,z,4.35,.21,4.12)
 for(let k=1;k<h-.35;k+=1.25){
 add(glass,0xffc7b7,x,k,z+2,4.05,.89,1)
 add(glass,0xe9acaa,x-2.12*s,k,z,3.9,.97,1,-s*PI/2)
 prop(0x232f49,x,k-.58,z,4.42,.15,4.12)
 }
 prop(0x162339,x-2.18*s,h*.45,z+2,.19,h*.9,.23)
 lamp(j%2?0x73eaff:0xff795a,x-2.31*s,h*.36,z+2,.088,h*.53,.12)
 add(flare,0xff8a38,x-2.31*s,2,z+2.2,1.35,5,1)

 }
 for(let n=0;n<66;n++){
 const x=sin(n*43)*5.6,z=cos(n*21)*5.5-1,y=(n*1.37+t*(.35+.24*sin(n)))%6
 const size=.026+.015*cos(n)
 lamp(0xffb23b,x,y,z,size,size*2,.015,0,0,.55)
 add(flare,0xff6229,x,y,z+.03,size*9,size*9,1)
 }
 for(const side of [-1,1]){
 const x=1+side*.255,y=1.5+sin(t*2)*.15
 add(flare,0x52dfff,x,y,-3.44,.7,1.86,1)
 add(flare,0xafffff,x,y,-3.41,.26,1.27,1)
 }
 for(let n=0;n<18;n++)zombie({x:sin(n*41)*6,y:0,z:-5-n*.5,t:n%2,a:0,uid:n},t,true)
 pose(1,{x:-2.45,y:0,z:-1.5,a:.27},t,1.32,.12,false,true)
 pose(2,{x:2.47,y:0,z:-.68,a:-.33},t,1.14,-.12,false,true)
 pose(3,{x:1,y:1.5+sin(t*2)*.15,z:-3.5,a:-.23},t,1.05,.23,true,true)
 pose(0,{x:-.37,y:0,z:1.17,a:.12},t,1.23,.23,false,true)
 for(let s of [-1,1])zombie({x:2.12*s,y:-.25,z:4.25,t:0,uid:2+s,a:PI+.55*s},t,true)
 }else{
 scene.fog=haze
 const p=g.p,alt=min(1,p.y/10),zoom=1+alt*.2
 cam.fov=2*Math.atan(.435/cam.aspect)*180/PI
 haze.near=22+alt*7;haze.far=54+alt*10
 cam.position.set(p.x,p.y+(14.6+alt*2)*zoom,p.z+(13-alt*3)*zoom);cam.lookAt(p.x,p.y+.6,p.z)
 for(let b of buildings){
 if(abs(b.x-p.x)>23||abs(b.z-p.z)>36||b.z>p.z+22)continue
 const fade=b.z>p.z+5.55&&abs(b.x-p.x)<7.4&&b.z-p.z<7.15+(b.h-p.y)*.9
 if(!fade)tower(b.x,b.z,b.h,b.k)
 else{
 // Show a low cutaway footprint only when the facade would hide the player.
 const {x,z}=b
 prop(0x253344,x,.19,z,11,.17,11)
 for(const a of [-1,1]){
 prop(0x49627a,x+5.42*a,.35,z,.2,.38,11)
 prop(0x49627a,x,.35,z+a*5.42,11,.38,.2)
 for(let j=-4;j<=4;j+=2)prop(0x788390,x+j,.31,z+a*3.8,1.74,.09,.06)
 }
 }
 }
 drawTrees(p)
 for(const [k,a] of g.cars.entries())if(dist(a,p)<28)car(a.x,a.z,k,0,p.y<1.4&&abs(p.x-a.x)<1.65&&a.z-p.z>0&&a.z-p.z<3.2)
 for(const e of g.mobs)if(dist(e,p)<32){
 const dz=e.z-p.z,top=(e.y-p.y+(e.b?5:2.15))*.75
 zombie(e,g.time,false,abs(e.x-p.x)<(e.b?1.72:.78)&&dz>0&&dz<top)
 }
 if(!g.dead)pose(g.id,p,g.time,g.id===1?1.13:1,0,g.shot,false,g)
 if(g.id===3&&p.y>surface(g,p.x,p.z)+.3)for(let j of [-1,1]){
 const a=p.face??p.a,x=p.x+.21*j*cos(a),z=p.z-.21*j*sin(a)
 add(flare,0x13daff,x,p.y-.42,z,1.12,2.57,1)
 add(flare,0xc7ffff,x,p.y-.31,z,.4,1.87,1)
 }
 if(g.all)for(let j=0;j<4;j++)if(j!==g.id)pose(j,ally(g,j),t,.97,.15,g.assist>.55)
 for(let a of g.bullets){
 lamp(0xff8126,a.x,a.y,a.z,.48,.48,.48,t*6)
 add(flare,0xff4210,a.x,a.y,a.z,2,2,1,0,-.77)
 }
 for(let a of g.fx)if(a.k==='burst'||a.k==='smash'||a.k==='missile'||a.k==='bolt'){
 const size=2.9*a.left/a.life
 if(flare.count<286)add(flare,a.k==='bolt'?0x57eaff:0xffb032,a.X,a.Y+1.16,a.Z,size,size,1,0,-.78)
 }
 for(let a of g.loot)if(a.v>0)add(coin,0xffbc12,a.x,a.y+.73+.15*sin(t*6),a.z,1,1,1,t*4,PI/2)
 for(let a of g.fx)if(a.k==='car'||a.k==='fling'){
 let f=1-a.left/a.life,x=a.x+(a.X-a.x)*f,z=a.z+(a.Z-a.z)*f
 if(a.k==='car')car(x,z,0,4*sin(PI*f));else zombie({x,z,y:3*sin(f*PI),uid:0,a:f*8,t:0},t)
 }
 }
 cam.updateProjectionMatrix()
 for(let b of dynamic)if(b.count){
 for(const attr of [b.instanceMatrix,b.instanceColor]){
 attr.clearUpdateRanges();attr.addUpdateRange(0,b.count*attr.itemSize);attr.needsUpdate=true
 }
 }
 renderer.render(scene,cam);if(!menu){effects(g);markers(g);radar(g)}
}

// Screen-space artwork shared by the street pickups and their map pins.
const flame=new Path2D('M -2 -9 Q 1 -7 3 -2 L 5 -5 C 10 2 6 8 0 8 C -6 8 -9 2 -5 -3 L -4 0 Q -1 -3 -2 -9 Z')
const core=new Path2D('M 0 -2 C 0 1 -5 3 -2 6 Q 0 8 2 6 Q 5 4 0 -2 Z')
function disk(x,y,r,fill,edge,width=1){
 ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fillStyle=fill;ctx.fill()
 if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke()}
}
function supplyIcon(x,y,r,heal){
 ctx.save();ctx.translate(x,y);ctx.scale(r/10,r/10)
 disk(0,0,10,heal?'#008450':'#be210b','#071029',3)
 disk(0,0,9.65,heal?'#00ae68':'#e9340b',heal?'#94ffca':'#ffdf56',1.5)
 if(heal){
 ctx.fillStyle='white';ctx.fillRect(-2.2,-6.5,4.4,13);ctx.fillRect(-6.5,-2.2,13,4.4)
 }else{
 ctx.fillStyle='#ffcf19';ctx.fill(flame);ctx.fillStyle='#fffbd7';ctx.fill(core)
 }
 ctx.restore()
}
function markers(g){
 for(const a of g.loot){
 if(a.v>=0)continue
 const [x,y]=pt(a.x,a.y+.12,a.z)
 if(x<0||x>W||y<0||y>H)continue
 const heal=a.v===-1,c=heal?'#5effac':'#ffb024',pulse=sin(g.time*5)
 const r=W*(heal?.042:.051),cy=y-r*1.7-3*pulse
 ctx.save();ctx.shadowBlur=10;ctx.shadowColor=c
 ctx.beginPath();ctx.ellipse(x,y,r*(1+.13*pulse),r*.42,0,0,PI*2)
 ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke()
 ctx.beginPath();ctx.moveTo(x-5,cy+r+3);ctx.lineTo(x+5,cy+r+3);ctx.lineTo(x,y);ctx.fillStyle=c;ctx.fill()
 ctx.restore()
 supplyIcon(x,cy,r,heal)
 if(!heal)text('狂暴',x,cy-r-5,'#ffdd52',W*.037)
 }
}
function radar(g){
 const r=min(W*.136,H*.083),x=W*.97-r,y=max(69,H*.09)+r,p=g.p
 ctx.save();ctx.translate(x,y);ctx.scale(r/52,r/52)
 disk(0,0,51,'#07162df0','#afdeff',2)
 ctx.clip()
 const unit=2.45
 ctx.fillStyle='#283f5c'
 for(const b of buildings){
 const u=(b.x-p.x)*unit,v=(b.z-p.z)*unit
 if(abs(u)<65&&abs(v)<65)ctx.fillRect(u-13.5,v-13.5,27,27)
 }
 ctx.strokeStyle='#a6e0ff46';ctx.lineWidth=1
 ctx.strokeRect((-62-p.x)*unit,(-62-p.z)*unit,124*unit,124*unit)
 disk(0,0,25,'transparent','#86c4ee40')
 ctx.beginPath();ctx.moveTo(0,-51);ctx.lineTo(0,51);ctx.moveTo(-51,0);ctx.lineTo(51,0);ctx.stroke()
 // Clamp distant markers to the rim; reserve space around the player.
 const point=(a,lo,hi)=>{
 const u=a.x-p.x,v=a.z-p.z,d=Math.hypot(u,v)||.01,k=min(hi,max(lo,d*unit))/d
 return [u*k,v*k]
 }

 const pins=[]
 function pin(a,size){
 let [u,v]=point(a,14,49-size)
 const angle=Math.atan2(v,u),radius=Math.hypot(u,v)
 for(let n=1;n<=20&&pins.some(([x,y,r])=>Math.hypot(u-x,v-y)<r+size+1);n++){
 const d=min(49-size,radius+Math.ceil(n/2)*4),t=angle+(n%2?1:-1)*Math.floor(n/2)*.16
 u=cos(t)*d;v=sin(t)*d
 }
 pins.push([u,v,size]);return [u,v]
 }
 for(const a of g.loot)if(a.v<0)supplyIcon(...pin(a,9),9,a.v===-1)
 for(const e of g.mobs)if(e.b){
 const [u,v]=pin(e,7)
 ctx.save();ctx.translate(u,v);ctx.rotate(PI/4)
 ctx.fillStyle='#9b18a6';ctx.strokeStyle='#ffdf56';ctx.lineWidth=1.7
 ctx.fillRect(-5.3,-5.3,10.6,10.6);ctx.strokeRect(-5.3,-5.3,10.6,10.6)
 ctx.restore();text('!',u,v+3.5,'#fff',10)
 }
 // Keep a threat visible when its dot would be hidden by a pickup or boss.
 for(const e of g.mobs)if(!e.b){
 let [u,v]=point(e,9,47)
 const angle=Math.atan2(v,u),radius=Math.hypot(u,v)
 for(let n=1;n<=18&&pins.some(([x,y,r])=>Math.hypot(u-x,v-y)<r+3);n++){
 const d=min(47,radius+Math.ceil(n/2)*3),t=angle+(n%2?1:-1)*Math.floor(n/2)*.115
 u=cos(t)*d;v=sin(t)*d
 }
 disk(u,v,3.05,'#ff4145','#490d24',1)
 }
 disk(0,0,5,'#00defb','#fff',1.6)
 ctx.rotate(-(p.face??p.a));ctx.fillStyle='#80faff';ctx.beginPath();ctx.moveTo(-3,6);ctx.lineTo(3,6);ctx.lineTo(0,11);ctx.fill()
 ctx.restore()
}

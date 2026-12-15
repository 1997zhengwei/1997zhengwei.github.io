import {worlds,scenery as extras,backdrop,special,ballFrame,effects} from './worlds.mjs'
import {target} from './league.mjs'
import * as T from 'three'
import {Kit,group,runner} from './toys.mjs'
import {rng,clamp,launchZone,X as XX,K as KK,ROAD} from './race.mjs'
const chalk='#fff5d7',red='#f2384a',navy='#172b54',yellow='#ffcd23',ink='#182340'
const glow=new T.MeshBasicMaterial({vertexColors:true})
const themes=[
 {sky:'#5fc6ff',fog:'#c4efff',near:60,far:200,plane:'#22b4d4',road:'#3f4659',shoulder:['#86d86c','#f4dda2'],water:'#22b4d4',hemi:1.65,sun:2.1,sunC:0xfff1cf},
 {sky:'#ff9f7c',fog:'#ffc39b',near:55,far:190,plane:'#d98552',road:'#4a3f4d',shoulder:['#e9ab70','#e9ab70'],water:'#3f9bd8',hemi:1.45,sun:2.2,sunC:0xffc48a},
 {sky:'#191640',fog:'#2b2163',near:45,far:175,plane:'#24244a',road:'#2c3047',shoulder:['#56587f','#56587f'],water:'#2f73e0',hemi:.95,sun:.9,sunC:0x9fb4ff}]
themes.push(...worlds)
let Xs=s=>0
const A=s=>Math.atan2(Xs(s-1)-Xs(s+1),2)
const set=(o,s,x=0,h=0)=>{o.position.set(Xs(s)+x,h,-s);o.rotation.y=A(s);return o}
function cut(k,a,b,color,x,w,h,y){
 const mid=(a+b)/2,angle=Math.atan((Xs(a)-Xs(b))/(b-a))
 k.add('b',color,Xs(mid)+x,y,-mid,w,h,(b-a)/Math.cos(angle)+.05,0,angle)
}
const texCache=new Map()
function label(g,txt,bg,x,y,z,w,h,fg='white'){
 const key=txt+bg+fg
 if(!texCache.has(key)){
  const c=document.createElement('canvas');c.width=512;c.height=128;const a=c.getContext('2d')
  a.fillStyle=bg;a.fillRect(0,0,512,128);a.strokeStyle=fg;a.lineWidth=10;a.strokeRect(8,8,496,112)
  a.fillStyle=fg;a.font='900 80px "Microsoft YaHei",sans-serif';a.textAlign='center';a.fillText(txt,256,92,470)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;texCache.set(key,new T.MeshBasicMaterial({map:tex}))
 }
 const o=new T.Mesh(new T.PlaneGeometry(w,h),texCache.get(key));g.add(o);o.position.set(x,y,z);return o
}
function star(){
 let path=new T.Shape()
 for(let i=0;i<10;i++){const a=i*Math.PI/5,r=i%2?.3:.62;path[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)}
 return new T.ExtrudeGeometry(path,{depth:.14,bevelThickness:.05,bevelSize:.05,bevelSegments:2})
}
// A blocky traffic car for jams, facing away from the racers.
function trafficCar(k,x,y,z,color,truck){
 if(truck){
  k.add('r',color,x,y+.95,z-.6,2.5,1.3,2).add('r','#e9eef6',x,y+1.55,z+1.6,2.6,2.5,3.6)
  k.add('b','#9ad6f0',x,y+1.2,z-1.62,2.1,.6,.05).add('b',red,x,y+.8,z+3.42,2.3,.2,.06)
 }else{
  k.add('r',color,x,y+.75,z,2.4,.9,4.2).add('r',color,x,y+1.45,z+.3,2.1,.7,2.4)
  k.add('b','#8fd3ef',x,y+1.45,z+1.52,1.9,.55,.04).add('b','#8fd3ef',x,y+1.45,z-.92,1.9,.55,.04)
 }
 for(const sx of [-1,1]){
  k.add('b','#ff3048',x+sx*.85,y+.85,z+(truck?3.42:2.12),.5,.24,.05)
  for(const sz of truck?[-1,2.4]:[-1.3,1.3])k.add('c',ink,x+sx*1.18,y+.38,z+sz,.76,.3,.76,0,0,Math.PI/2)
 }
}
function cone(k,x,y,z){k.add('t','#ff7a1a',x,y+.45,z,.7,.9,.7).add('c',chalk,x,y+.5,z,.42,.14,.42).add('b','#ff7a1a',x,y+.04,z,.9,.08,.9)}
export function theater(cv){
 const renderer=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:false})
 const camera=new T.PerspectiveCamera(60,.55,.12,240)
 let startLights,fx,scene,parts,cars,stars,confetti,lights,horizon,level,th,off=0,shake=0,fovBase=60
 function resize(){let w=cv.clientWidth,h=cv.clientHeight;camera.aspect=w/h;fovBase=camera.aspect<.57?66:56;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false)}
 resize();new ResizeObserver(resize).observe(cv)
 function scenery(k,g,side,s,rand,block){
  const x0=Xs(s)+side*(17+rand()*6),z=-s
  if(level>2)return extras(level,k,g.glowKit,x0,z,side,rand,block)
  if(level===0){
   if(side<0){
    k.add('o','#6cc85c',x0-side*0,-1.5,z,10+rand()*8,5+rand()*7,12)
    const h=4+rand()*3,px=Xs(s)+side*(9.6+rand()*2)
    for(let j=0;j<4;j++)k.add('c','#a46a43',px+side*j*.12,j*h/4+h/8,z,.45-j*.05,h/4,.45-j*.05,0,0,side*.06)
    for(let m=0;m<6;m++)k.add('o',m%2?'#1d9a63':'#53c24a',px+side*.5+Math.sin(m*1.05)*1.5,h+.1,z+Math.cos(m*1.05)*1.5,3.2,.5,1,.3,m*1.05)
   }else{
    if(rand()<.5){
     const beach=Xs(s)+13.25
     k.add('c',chalk,beach,1,z,.12,4,.12).add('t',rand()<.5?red:yellow,beach,3.2,z,3.2,1.2,3.2)
     k.add('b','#f56560',beach+.24,.01,z+1.5,1.2,.06,2.4)
    }
    else{k.add('r','#fff6e2',x0+8,0,z,1.4,1,3.4).add('t','#ffffff',x0+8,1.9,z,.1+1.6,2.6,.1+.2)}
    if(block%6===2){k.add('o','#d2b17b',x0+14,-.6,z,8,3.2,7);k.add('c','#ffffff',x0+14,4,z,2.6,10,2.6).add('c',red,x0+14,6,z,2.65,1.4,2.65).add('c',red,x0+14,9.5,z,2.2,1.2,2.2);k.add('c','#fff6a6',x0+14,10.6,z,1.6,1,1.6)}
   }
  }else if(level===1){
   const h=6+rand()*14,w=6+rand()*5,bands=['#c4573a','#e0824d','#b64632','#f1a66a']
   for(let j=0;j<3;j++)k.add('b',bands[(j+block)%4],x0+side*w*.3,j*h/3+h/6-.6,z,w*(1-j*.18),h/3,w*(1-j*.15))
   if(rand()<.6){const cx=Xs(s)+side*(10+rand()*3);k.add('c','#4ea35a',cx,1.2,z+3,.7,2.8,.7).add('c','#4ea35a',cx+.7,1.6,z+3,.4,1.1,.4).add('c','#4ea35a',cx-.7,1.9,z+3,.4,1,.4)}
   if(rand()<.4)k.add('o','#a8563d',Xs(s)+side*(11+rand()*3),.2,z-4,2+rand()*2,1.2+rand(),2)
  }else{
   const h=10+rand()*26,w=7+rand()*4,col=['#3b3f73','#46407e','#2f4777','#55406e'][Math.floor(rand()*4)]
   k.add('b',col,x0+side*w*.4,h/2-.6,z,w,h,8)
   const gk=g.glowKit
   const wc=['#ffd36e','#7ff3ff','#ff8ad8'][Math.floor(rand()*3)]
   for(let y=1.5;y<h-1;y+=2.2)gk.add('b',wc,x0+side*w*.4-side*(w/2+.03),y,z,.05,.7,6.4)
   if(rand()<.55){const nc=['#ff3fb4','#38f0ff','#ffe94a','#8d5bff'][Math.floor(rand()*4)];gk.add('b',nc,x0+side*w*.4-side*(w/2+.2),Math.min(h-2,6+rand()*6),z+1,.15,1.6,5)}
   const lx=Xs(s)+side*9.2
   k.add('c','#2a2c44',lx,2.6,z+2,.16,5.2,.16).add('b','#2a2c44',lx-side*.9,5.15,z+2,1.9,.12,.16)
   gk.add('b','#fff2b8',lx-side*1.7,5.02,z+2,.6,.1,.4)
  }
 }
 function build(r){
  off=shake=liftCam=0;burst=-1
  if(scene)scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material!==glow&&!o.material.map)o.material.dispose()}})
  level=r.level;th=themes[level];Xs=s=>XX(level,s)
  scene=new T.Scene();scene.background=new T.Color(th.sky)
  scene.fog=new T.Fog(th.fog,th.near,th.far)
  scene.add(new T.HemisphereLight(0xfffafa,level===2?0x6a4fb0:0xf3d3ed,th.hemi))
  const sun=new T.DirectionalLight(th.sunC,th.sun);sun.position.set(-40,60,32);scene.add(sun)
  const plane=new T.Mesh(new T.PlaneGeometry(900,2600),new T.MeshLambertMaterial({color:th.plane}));plane.rotation.x=-Math.PI/2;plane.position.set(0,-.6,-900);scene.add(plane)
  // horizon ring that travels with the camera
  horizon=group(scene);const hk=new Kit(),hg=new Kit(),hr=rng(77+level)
  for(let i=0;i<34;i++){
   const a=-Math.PI*.95+i*Math.PI*1.9/33,d=150+hr()*25,x=Math.sin(a)*d,z=-Math.cos(a)*d
   if(level>2)backdrop(level,hk,hg,x,z,i,hr)
   if(level===0)hk.add('o',i%3?'#57b98a':'#7dc6a8',x,-4,z,30+hr()*30,12+hr()*14,22)
   if(level===1)hk.add('b',i%2?'#c96a4a':'#de8a5c',x,6,z,16+hr()*20,14+hr()*26,14,0,a)
   if(level===2){const h=20+hr()*50;hk.add('b',i%2?'#2a2a5c':'#352f6d',x,h/2-1,z,12+hr()*10,h,12,0,a);for(let y=4;y<h-3;y+=5)hg.add('b',['#ffd36e','#7ff3ff','#ff8ad8'][i%3],x*.985,y,z*.985,4,.8,4,0,a)}
  }
  if(level<2||level===4){for(let i=0;i<9;i++){const a=-1+i*.25,x=Math.sin(a)*120,z=-Math.cos(a)*120,y=30+hr()*20;for(let j=-1;j<=1;j++)hk.add('o','#fffdf6',x+j*7,y-Math.abs(j)*2,z,12,8-Math.abs(j)*2,8)}
   hg.add('o',level===0?'#fff4c2':'#ffe08a',-60,level===0?70:28,-170,24,24,2)}
  else{for(let i=0;i<70;i++)hg.add('o','#ffffff',(hr()-.5)*360,40+hr()*90,-160-hr()*30,.6,.6,.6);hg.add('o','#f6f1ff',50,70,-170,14,14,2)}
  hk.mesh(horizon);hg.mesh(horizon,glow)
  const rand=rng(981+level),sg=star(),sm=new T.MeshStandardMaterial({color:yellow,metalness:.2,roughness:.4,emissive:'#7a5200',emissiveIntensity:.35})
  stars=[];parts=[]
  const gaps=r.tests.filter(o=>o.type==='g')
  for(let block=-2;block<=(r.map.length+80)/40;block++){
   const s0=block*40,k=new Kit(),sector=group(scene)
   sector.glowKit=new Kit()
   parts.push([sector,s0])
   for(let s=s0;s<s0+40;s+=4){
    const hole=gaps.some(o=>s>=o.s-4&&s<o.s+4)
    if(hole){
     cut(k,s,s+4,th.water,0,40,.1,-.5)
     for(const side of [-1,1])cut(k,s,s+4,'#8c93a8',side*7.4,1.2,7,-4)
     continue
    }
    cut(k,s,s+4,th.road,0,ROAD*2+.6,.4,-.2)
    cut(k,s,s+4,(s/4)%2?red:chalk,-ROAD-.75,1.1,.32,-.1)
    cut(k,s,s+4,(s/4)%2?chalk:red,ROAD+.75,1.1,.32,-.1)
    for(const sd of [-1,1])cut(k,s,s+4,chalk,sd*(ROAD-.1),.18,.02,.005)
    if((s/4)%2===0)for(const lx of [-2.2,2.2])cut(k,s+.5,s+3.5,'#f4f0dc',lx,.16,.02,.005)
    for(const side of [-1,1]){
     cut(k,s,s+4,th.shoulder[side>0?1:0],side*12.3,8.2,.5,-.35)
     cut(k,s,s+4,level===2?'#9aa3c8':'#dfe5ee',side*8.55,.12,.34,.82)
     cut(k,s,s+4,level===2?'#ff3fb4':red,side*8.55,.13,.08,.6)
     k.add('b','#7c859c',Xs(s)+side*8.6,.4,-s,.16,.85,.16)
    }
   }
   for(const side of [-1,1])for(let i=0;i<4;i++){
    const s=s0+i*10+rand()*4
    scenery(k,sector,side,s,rand,block)
    // chevron boards on the outside of tight bends
    const bend=KK(level,s)
    if(i%2===0&&Math.abs(bend)>.0045&&Math.sign(-bend)===side){
     const bx=Xs(s)+side*9.4,gk=sector.glowKit
     k.add('c','#555d72',bx,.8,-s,.14,1.6,.14)
     gk.add('b','#ffffff',bx,1.95,-s+.01,1.6,1,.08,0,A(s))
     for(let a=-1;a<=1;a++)gk.add('b',red,bx+a*.45,1.95,-s+.06,.22,.7,.05,0,A(s),side*.5)
    }
   }
   if(block%4===3){
    const g=set(group(sector),s0+20),ak=new Kit()
    for(const sd of [-1,1]){
     ak.add('b',navy,sd*9.2,3.4,0,.24,6.8,.24)
     label(g,['长腿进化','LEG RALLY','跑起来！'][block%3],[red,'#1fa7ff','#ff9f1a'][block%3],sd*10.5,6.7,.16,4,.95)
    }
    ak.mesh(g)
   }
   if(r.ko)for(let checkpoint=1;checkpoint<=6;checkpoint++){
    const pos=r.map.length*checkpoint/7
    if(pos<s0||pos>=s0+40)continue
    const marker=set(group(sector),pos),flags=new Kit()
    for(const side of [-1,1]){
     flags.add('b',navy,side*7.7,2.3,0,.2,4.6,.2)
     label(marker,'淘汰 '+checkpoint+'/6','#c81e48',side*8.25,4.6,0,4,1.1)
    }
    for(let j=0;j<16;j++)flags.add('b',j%2?'#ffd449':'#fb3151',(j-7.5)*.8,.104,0,.798,.025,.5)
    flags.mesh(marker,glow)
   }
   for(const o of r.tests){
    if(o.s<s0||o.s>=s0+40)continue
    const g=set(group(sector),o.s),kit=new Kit(),gk=new Kit();o.view=g
    // Keep the collision line exactly at track distance o.s on the bends.
    if('fbwcj'.includes(o.type))g.rotation.y=0
    special(o,kit,gk,g,sector,cut,set,glow,label)
    if(o.type==='f'){
     const sd=Math.sign(o.x),blue='#167aff',green='#008655',gold='#ffce23'
     for(let j=0;j<6;j++){
      const a=o.s-j*4
      cut(sector.glowKit,a-4,a,blue,sd*4.06,4.38,.025,.028)
      cut(sector.glowKit,a-4,a,'#10c589',-sd*4.06,4.38,.025,.028)
      if(j%2===0)for(const dir of [-1,1])for(const side of [-1,1]){
       const mark=set(group(sector),a-1.5,dir*4.1)
       new Kit().add('b',chalk,side*.6,.066,0,1.68,.02,.49,0,-side*.64).mesh(mark,glow)
      }
     }
     for(const x of [sd*1.5,sd*6.85])kit.add('r',navy,x,1.56,0,.38,3.12,.65)
     gk.add('b',blue,o.x,2.78,0,5.8,.43,.5)
     label(g,'收腿冲刺','#085bda',o.x,3.55,.27,5,1.23)
     for(let j=-2;j<=2;j++)kit.add('r',j%2?chalk:green,-o.x+j*1.04,.82,0,1.03,1.64,.77)
     label(g,'长腿 +2',green,-o.x,1.04,.405,4.35,1.05)
     kit.add('r',navy,0,2,0,2.65,4,1.3)
     for(let j=0;j<5;j++)gk.add('b',gold,0,j*.69+.6,.66,2.52,.3,.06,0,0,.28)
     label(g,'↙　↘','#e53539',0,4.36,.69,3.1,1.12)
    }
    if(o.type==='c')for(const b of o.block)for(let j=-1;j<=1;j++)cone(kit,b.x+j*b.w*.7,0,j*.5)
    if(o.type==='j'){o.block.forEach((b,i)=>trafficCar(kit,b.x,0,1.2-i*.7,['#e8eef8','#ff6b5e','#6fb5ff','#ffd25a','#9be07a'][(o.s+i)%5],i===1&&o.s%3===0))
     if(o.gap>=0){gk.add('b','#4dff9a',o.x,.03,-1,1.2,.02,7)}
     label(g,'前方堵车','#e4301d',ROAD+2.2,2.6,30,3.6,.95)}
    if(o.type==='w'){
     for(let x=-ROAD;x<=ROAD;x+=1.6)kit.add('r',Math.round(x/1.6)%2?chalk:red,x,.55,0,1.55,1.1,.7)
     for(const sd of [-1,1]){kit.add('c',navy,sd*(ROAD+1.2),1.2,0,.2,2.4,.2);gk.add('o','#ffb21a',sd*(ROAD+1.2),2.5,0,.45,.45,.45)}
     for(const sd of [-1,1])label(g,'施工 · 长腿跨','#ff8a00',sd*(ROAD+2.4),2.6,24,4,.95)}
    if(o.type==='g'){
     for(const dz of [-5,5])for(let x=-ROAD;x<=ROAD;x+=1.3)kit.add('b','#8c93a8',x,-.3-Math.abs(Math.sin(x*3))*.4,dz-Math.sign(dz)*Math.abs(Math.sin(x*5))*.6,1.3,.6,1)
     for(let x=-ROAD;x<=ROAD;x+=1.4)kit.add('b',x%2.8?yellow:ink,x,.05,5.6,1.4,.04,.5)
     for(const sd of [-1,1])label(g,'绿区松手','#007951',sd*(ROAD+2.4),2.4,18,4.4,1)
     o.strip=group(sector)
     const stripe=new Kit().add('b','#00cc85',0,.04,0,12.4,.014,.99)
     for(const z of [-.45,.45])stripe.add('b','#ccfff3',0,.055,z,12.4,.012,.055)
     for(const x of [-4,0,4])for(let j=0;j<2;j++)for(const side of [-1,1])
      stripe.add('b',chalk,x+side*.61,.056,.23-j*.32,1.6,.014,.05,0,0,0)
     stripe.mesh(o.strip,glow)}
    if(o.type==='b'){
     for(const sd of [-1,1])kit.add('b','#3b4257',sd*(ROAD+1),1.5,0,.5,3,.5)
     for(let x=-ROAD-1;x<ROAD+1;x+=1)kit.add('b',Math.floor(x)%2?yellow:ink,x+.5,2.65,0,1,.45,.4)
     label(g,'限高 · 收腿','#1b5fd6',0,3.35,0,4,.8)}
    if(o.type==='p'){
     const early=set(group(sector),o.s-24,o.x),pad=new Kit().add('b','#1677ff',0,.03,0,3.55,.024,9)
     for(let i=0;i<4;i++)for(const side of [-1,1])pad.add('b','#82fbff',side*.56,.05,3-i*2,1.58,.018,.36,0,-side*.67)
     pad.mesh(early,glow)
    }
    if(o.type==='p')for(let j=0;j<4;j++){gk.add('b','#38e6ff',o.x-.45,.04,2.5-j*2,1.2,.02,.3,0,.7).add('b','#38e6ff',o.x+.45,.04,2.5-j*2,1.2,.02,.3,0,-.7)
     ;gk.add('b','#1677ff',o.x,.023,0,3.55,.016,8.6)}
    if(kit.p.length)kit.mesh(g)
    if(gk.p.length)gk.mesh(g,glow)
   }
   k.mesh(sector);if(sector.glowKit.p.length)sector.glowKit.mesh(sector,glow)
  }
  for(const st of r.stars){const m=new T.Mesh(sg,sm);set(m,st.s,st.x,1.35);scene.add(m);stars.push([m,st])}
  // start grid and lights
  const grid=set(group(scene),0),gk=new Kit();startLights=grid
  for(let i=0;i<3;i++)for(const sd of [-1,0,1])gk.add('b',chalk,sd*4.4,.01,4+i*4.5,3.2,.02,.16)
  for(let i=0;i<16;i++)for(let j=0;j<2;j++)gk.add('b',(i+j)%2?navy:chalk,(i-7.5)*.8,.012,.4*j-.2,.8,.02,.4)
  for(const sd of [-1,1])gk.add('b',navy,sd*(ROAD+1),3.3,-6,.5,6.6,.5)
  gk.add('b',navy,0,6.4,-6,ROAD*2+2.6,1.3,.6);gk.mesh(grid)
  lights=[];for(let i=0;i<5;i++){const l=new T.Mesh(new T.SphereGeometry(.42,12,8),new T.MeshBasicMaterial({color:'#401018'}));l.position.set((i-2)*1.5,6.4,-5.6);grid.add(l);lights.push(l)}
  const finish=set(group(scene),r.map.length),fk=new Kit()
  for(let i=0;i<18;i++)for(let j=0;j<3;j++)fk.add('b',(i+j)%2?navy:chalk,(i-8.5)*.75,.02,j*.75,.75,.035,.74)
  for(const sd of [-1,1]){fk.add('b',red,sd*(ROAD+1),6,0,.7,12,.7);for(let i=0;i<8;i++)fk.add('b',(i%2)?chalk:navy,sd*(ROAD+1),.6+i*1.47,.36,.72,.45,.04)}
  fk.mesh(finish);label(finish,'★ 终 点 FINISH ★','#e3244b',0,12,0,15,2.2)
  fx=effects(scene,glow)
  cars=r.runners.map(c=>runner(scene,c))
  confetti=Array.from({length:50},(_,i)=>{const m=new T.Mesh(new T.BoxGeometry(.16,.34,.05),new T.MeshBasicMaterial({color:[red,yellow,'#05bdb5',chalk][i%4]}));scene.add(m);return m})
 }
 let burst=-1,liftCam=0
 function draw(r,t,mode,dt){
  const p=r.p,s=p.s,idle=mode==='start',end=mode==='end'
  for(let [sec,z] of parts)sec.visible=z<s+190&&z>s-60
  for(let [o,st] of stars){o.visible=!st.got&&st.s>s-2&&st.s<s+150;if(o.visible)o.rotation.y=.98*Math.sin(t*3+st.s)}
  for(const o of r.tests)if(o.smashed!=null&&o.view)o.view.scale.y=Math.max(.06,1-(r.t-o.smashed)*7)
  for(const o of r.tests){
   if(o.ball)ballFrame(o,r,set)
   if(o.strip&&o.s-s<190&&o.s>s){
    const {near,far}=launchZone(p),mid=o.s-(near+far)/2
    set(o.strip,mid);o.strip.scale.z=(far-near)/Math.cos(A(mid))
   }
   // A lintel just behind the car should never block the chase camera.
   if('bfwj'.includes(o.type))o.view.visible=o.s>=s-1.6
  }
  // countdown lights
  const c=r.t
  startLights.visible=s<7.5
  lights.forEach((l,i)=>l.material.color.set(c>=0?(c<1.2?'#3dff6e':'#401018'):c>-3+i*.55?'#ff2a3a':'#401018'))
  for(const cr of r.runners){
   let obj=cars[cr.id]
   const behind=cr.s-s < -.7&&Math.abs(cr.x-p.x)<1.65
   obj.base.visible=!cr.id||(!cr.out&&!end&&!idle&&cr.s-s<120&&(cr.hit?cr.s-s> -17:!behind&&cr.s-s> -2.6))
   if(!obj.base.visible)continue
   set(obj.base,cr.id||!idle?cr.s:s,cr.x)
   if(!cr.id&&idle)obj.base.rotation.y+=.55+.2*Math.sin(t*.7)
   if(end&&!cr.id)obj.base.rotation.y+=.35*Math.sin(t)
   obj.update(cr,t,idle,end)
   if(cr.hit){
    const f=1-cr.hit/1.04,w=Math.sin(Math.PI*f)
    // Arc away from the bumper, then tumble back onto the track.
    const hitS=cr.s+12*w,hitX=cr.x+w*cr.side*2.9
    // A tumbling opponent must not fly back through the chase camera.
    if(hitS<s-3.8||(hitS<s-1&&Math.abs(hitX-p.x)<1.65)){obj.base.visible=false;continue}
    set(obj.base,hitS,hitX,w*4.2)
   
    obj.base.rotation.z=cr.side*f*Math.PI*2
    obj.base.rotation.x=f*Math.PI*2
   }else{obj.base.rotation.x=0;obj.base.rotation.z=0}
  }
  const look=idle||end,speed=clamp((p.v-18)/18,0,1)
  off=look?0:off+(p.x*.88-off)*(1-Math.exp(-dt*7))
  if(p.kick>.41)shake=.16
  if(p.fall||p.scrape)shake=Math.max(shake,p.fall?.35:.12)
  shake=Math.max(0,shake-dt)
  // Frame the road as well as the car. Reserve room for leg extension
  // early, hold that distance through take-off, then ease back in.
  const span=2.9+p.growth
  const raised=clamp(p.height/.3,0,1)*(.8+p.height*(span-.8))
  const targetLift=p.air?Math.max(raised,span*p.power*.76*clamp(p.air/.34,0,1)):
   Math.max(raised,span*Math.sqrt(p.height))
  const rate=targetLift>liftCam?8.4:3.3
  liftCam=look?0:liftCam+(targetLift-liftCam)*(1-Math.exp(-dt*rate))
  const narrow=clamp((.68-camera.aspect)/.23,0,1)
  const swing=look?0:Math.sin(p.kick/.68*Math.PI)
  const h=look?3.1:6.55+swing*.52+liftCam*.93+p.up*.42
  const back=look?(camera.aspect>.57?10.3:9.25):12.9+narrow*1.8+speed*.64+liftCam*.84+swing*.54
  // Follow the local tangent, so a change in boom length never pans
  // the camera into the outside barrier on a tight curve.
  const slope=(Xs(s+6)-Xs(s-6))/12
  const front=look?0:11
  const cx=look?Xs(s-back)+p.x:Xs(s)-slope*back+off*.74+p.x*.26
  camera.position.set(cx,h,-s+back)
  camera.lookAt(Xs(s+front)+(look?p.x:off*.80),look?2.25:1.32+liftCam*.25+p.up*.21,-s-front)
  if(!look){camera.rotateZ(clamp(KK(r.level,s+8)*p.v*.9,-.08,.08));if(shake){camera.position.x+=(Math.random()-.5)*shake*.6;camera.position.y+=(Math.random()-.5)*shake*.4}}
  const fov=fovBase+(look?0:3+speed*7+(p.boost?3:0))
  if(Math.abs(camera.fov-fov)>.05){camera.fov+=(fov-camera.fov)*Math.min(1,dt*4);camera.updateProjectionMatrix()}
  horizon.position.set(camera.position.x,0,camera.position.z)
  for(let i=0;i<confetti.length;i++){
   const b=confetti[i],age=t-burst
   b.visible=end||(age>=0&&age<.68&&!idle)
   if(!b.visible)continue
   const k=end?(t+i*.45)%2:age
   b.position.set(Xs(s)+p.x+Math.sin(i*13)*(end?5:.8+5*k),end?8-k*4:1+raised+k*8-k*k*10,-s+Math.cos(i*4)*2.8)
   b.rotation.set(i,t*8,i+t*6)
  }
  fx(r,look?null:target(r),set)
  renderer.render(scene,camera)
 }
 function swap(c){
  const old=cars[0].base
  old.traverse(o=>{if(o.isMesh)o.geometry.dispose()})
  scene.remove(old);cars[0]=runner(scene,c)
 }
 return {build,draw,swap,burst:t=>burst=t}
}

import * as T from 'three'

// Hillside backdrops for Sakura Shrine and Red Rock Canyon.
export function buildEast(scene,track){
 const japan=track.id===3,{sin,cos,PI,abs,max,min,atan}=Math,tau=2*PI
 const {x,y,spread,length,marks}=track
 const [intro,second,third,fourth,finish]=marks
 const vermilion='#ef301a',ebony='#3a263b',chalk='#fff4d8',gold='#ffbc37'
 const group=new T.Group()
 group.name=japan?'Cherry pass':'Red rock railway'
 scene.add(group)
 scene.fog=new T.Fog(japan?'#ffdee5':'#ffd299',53,159)
 let seed=947926
 const random=()=>((seed=(Math.imul(seed,22695477)+1)>>>0)/4294967296)
 const pick=values=>values[Math.floor(random()*values.length)]
 const box=new T.BoxGeometry(),trunk=new T.CylinderGeometry(1,1,1,8)
 const sphere=new T.DodecahedronGeometry(1),bud=new T.IcosahedronGeometry(1,0)
 const mesa=new T.CylinderGeometry(.85,1,1,7),sand=new T.CylinderGeometry(.61,1,1,7)
 const lit=new T.MeshLambertMaterial({flatShading:true})
 const paint=new T.MeshBasicMaterial({fog:false}),sign=new T.MeshBasicMaterial()
 const pos=new T.Object3D(),tint=new T.Color()
 let prepared=new Map()
 function place(shape,X,Y,Z,w,h,d,color,turn=0,bank=0,pitch=0,material=lit){
  const key=shape.id+'-'+material.id
  if(!prepared.has(key))prepared.set(key,{shape,material,models:[]})
  pos.position.set(X,Y,Z);pos.rotation.set(pitch,turn,bank,'YXZ')
  pos.scale.set(w,h,d);pos.updateMatrix()
  const reveal=-Z-min(167,max(31,20+max(w,h,d)*61))
  prepared.get(key).models.push([reveal,pos.matrix.clone(),color])
 }
 function pack(parent,detail=true){
  for(const {shape,material,models} of prepared.values()){
   const bank=new T.InstancedMesh(shape,material,models.length)
   if(detail){
    models.sort((u,v)=>u[0]-v[0])
    bank.userData.start=Float32Array.from(models,m=>m[0])
   }
   for(let i=0;i<models.length;i++){
    const [,m,c]=models[i]
    bank.setMatrixAt(i,m);bank.setColorAt(i,tint.set(c))
   }
   bank.computeBoundingSphere()
   parent.add(bank)
  }
  prepared.clear()
 }
 const heavens=new T.Mesh(new T.SphereGeometry(276,28,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{spring:{value:+japan}},
  vertexShader:`varying vec3 direction;
   void main(){
    direction=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
   }`,
  fragmentShader:`varying vec3 direction;
   uniform float spring;
   void main(){
    vec3 d=normalize(direction);
    float k=smoothstep(-.026,.45,d.y);
    vec3 dawn=mix(vec3(1.,.716,.776),vec3(.09,.51,.98),k);
    vec3 noon=mix(vec3(1.,.741,.336),vec3(.012,.462,.818),smoothstep(-.089,.32,d.y));
    vec3 sky=mix(noon,dawn,spring);
    vec3 sun=normalize(mix(vec3(.12,.298,-1.),vec3(-.095,.195,-1.),spring));
    float glow=clamp(dot(sun,d),0.,1.);
    sky+=vec3(.42,.29,.11)*pow(glow,52.);
    sky=mix(sky,mix(vec3(1.,.94,.623),vec3(1.,.259,.245),spring),smoothstep(.9972,.9976,glow));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 }))
 heavens.frustumCulled=false;heavens.renderOrder=270;group.add(heavens)
 const horizon=new T.Group()
 group.add(horizon)
 const far=(shape,X,Y,Z,w,h,d,c,a=0)=>place(shape,X,Y,Z,w,h,d,c,a,0,0,paint)
 // Snow cap and facets share edges with the volcanic cone, giving an
 // irregular snow line while keeping the mountain solid in every view.
 function fuji(X,Z,r,h){
  const vertices=[],colors=[]
  function facet(a,b,c,col){
   vertices.push(...a,...b,...c)
   tint.set(col)
   for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b)
  }
  const pts=[]
  for(let i=0;i<36;i++){
   const a=i*tau/36, notches=random()
   const pt=(w,dy)=>[X+w*r*sin(a),h*dy,Z+w*r*cos(a)]
   pts.push([pt(.105,1+random()*.017),pt(.281+notches*.098,.633-notches*.159),pt(.65,.045),pt(1,-.65)])
  }
  for(let i=0;i<pts.length;i++){
   const [a,b,c,d]=pts[i],[e,f,g,j]=pts[(i+1)%pts.length]
   const goldSide=i>=18
   const cap=goldSide?['#fff8ee','#fffdfa']:['#ffeff7','#bcd3fb']
   const rock=goldSide?['#9d90cf','#a4aae1']:['#6567ae','#7888c9']
   facet(a,b,f,cap[i%2]);facet(a,f,e,cap[1])
   facet(b,c,g,rock[0]);facet(b,g,f,rock[1])
   facet(c,d,j,'#c4b7d9');facet(c,j,g,'#c1aee2')
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  horizon.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide})))
 }
 if(japan)fuji(-3,-173,92,36.3)
 for(let i=0;i<39;i++){
  const a=-1.53+i*.081,dx=sin(a),dz=-cos(a)
  const r=139+random()*15
  if(japan){
   const h=6+random()*13
   far(sphere,r*dx,-11,r*dz,26,h,15,pick(['#a696c4','#afa4c4','#9b9ecb']),-a)
   far(sphere,112*dx,-14,112*dz,18,h*.87,12,pick(['#9490b9','#9aa2cb','#96abc8']),-a)
   for(let j=0;j<2;j++)far(sphere,r*dx+j*8,h-16,r*dz,10,2.48,6,pick(['#f9b2ca','#ffa9c5','#eca5c9']))
  }else{
   const height=5+random()*15+12*cos(a*17.4),radius=4+random()*10
   const X=dx*r,Z=dz*r
   far(sand,X,-16+random()*5,Z,2.2*radius,22,2.2*radius,pick(['#ea935e','#eea356','#e68552']))
   if(i%4===0)continue
   far(mesa,X,height*.5-12,Z,radius,height+22,radius,pick(['#ce6146','#d26945','#dd7a4a']),a)
   far(mesa,X,height-3,Z,radius*.913,2.69,radius*.913,'#f29b54',a)
   far(mesa,X,height,Z,radius*.87,3.47,radius*.87,'#b95741',a)
   far(mesa,X,height+2,Z,radius*.81,1.08,radius*.81,'#fbb65b',a)
   far(sand,X*.74,-25+random()*6,Z*.74,radius*1.76,26,radius*1.56,pick(['#ffb460','#ffbe83','#ffa66c']),a)
   if(i%2===0)far(mesa,X-3,-6,Z+7,3,22,3,'#c85b39',a)
  }
 }
 for(let i=0;i<19;i++){
  const a=-1.56+.171*i,r=165+random()*25,X=sin(a)*r,Z=-cos(a)*r
  const H=11+random()*49,W=9+random()*24
  if(japan&&abs(a-.11)<.27&&H>20)continue
  far(sphere,X,H,Z,W,1.26,9,japan?'#fff6f5':'#fff3d2',-a)
  for(let b=-1;b<=1;b++)far(sphere,X+b*W*.39*cos(a),H+1.45,Z+b*W*.39*sin(a),W*.41,japan?2+random()*2:3+random()*5,8,japan?'#fff7fa':'#fff8e8',-a)
 }
 pack(horizon,false)
 // Footprints include the variation of both the road centre and the fork.
 function site(s,k,d,r=1){
  let out=d+spread(s)+x(s)*k
  for(let q=-Math.ceil(r);q<=r+.99;q++)out=max(out,d+spread(s+q)+k*x(s+q))
  return k*out
 }
 function slope(s){return atan((y(s+1)-y(s-1))*.5)}
 function texture(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
 }
 const dark=new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,opacity:.53,
  map:texture(48,48,ctx=>{
   const g=ctx.createRadialGradient(24,24,0,24,24,24)
   g.addColorStop(0,'#311947');g.addColorStop(.68,'#33123699');g.addColorStop(1,'#31132900')
   ctx.fillStyle=g;ctx.fillRect(0,0,48,48)
  })
 })
 const ellipse=new T.PlaneGeometry(1,1).rotateX(-PI/2)
 function shade(X,s,w,d){
  place(ellipse,X,y(s)-.012,-s,w,1,d,'white',0,0,slope(s),dark)
 }
 const floor=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 function earth(parent,lo,hi){
  const vertices=[],tones=[]
  for(let s=lo;s<hi;s++)for(const k of [-1,1]){
   function strip(l,r,high,low,c){
    tint.set(c)
    for(const [q,w,h] of [[s,l,high],[s,r,low],[s+1,l,high],[s+1,l,high],[s,r,low],[s+1,r,low]]){
     vertices.push(x(q)+k*(spread(q)+w),y(q)+h,-q)
     tones.push(tint.r,tint.g,tint.b)
    }
   }
   strip(8.47,8.8,-.049,-.044,japan?'#ffd7d3':'#f4ae64')
   strip(8.8,9,-.034,-.036,japan?'#ae8087':'#d68e4e')
   strip(9,13,-.036,-.036,japan?(s>=second&&s<third?'#f7d0ad':'#ffd0cb'):'#f4b768')
   strip(13,43,-.036,-.036,japan?'#a4c955':'#e9a454')
   strip(43,84,-.036,-36,japan?'#86b467':'#cc653a')
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  parent.add(new T.Mesh(geometry,floor))
 }
 // Japan. Eaves are a single swept roof with upswept outer corners.
 function hipRoof(){
  const vertices=[]
  const band=[[.17,.94,0],[.62,.25,.12],[1,-.02,.28],[1,-.15,.28],[.15,-.21,0]]
  for(let a=0;a<4;a++){
   const u=cos(a*PI*.5),v=sin(a*PI*.5)
   const p=(i,t)=>{
    const [span,H,bow]=band[i]
    return [span*(t*u+v),H+bow*t*t,span*(u-t*v)]
   }
   for(let i=0;i<band.length-1;i++)for(let n=-2;n<2;n++){
    const A=p(i,n/2),B=p(i+1,n/2),C=p(i+1,(n+1)/2),D=p(i,(n+1)/2)
    vertices.push(...A,...B,...C,...A,...C,...D)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  return geo
 }
 const roof=hipRoof()
 function pagoda(s,k,d=18,H=1){
  const X=site(s,k,d,7),Y=y(s)
  const set=(g,u,v,t,w,h,l,c)=>place(g,X+u*H,Y+H*v,-s+t*H,w*H,h*H,l*H,c)
  set(box,0,.17,0,9.7,3.6,9.7,'#9289a2')
  set(box,0,2,0,10.1,.68,10.1,chalk)
  for(let f=0;f<5;f++){
   const w=8.95-f*.91,h=2.02+4.45*f
   set(box,0,h+2,0,.86*w,4.45,.86*w,vermilion)
   set(box,0,h+2.11,0,.88*w,2.37,.89*w,f?'#fff9d8':'#6e2334')
   for(let j=-2;j<=2;j++)set(box,w*.206*j,h+2.19,.45*w,.29,2.98,.33,vermilion)
   set(box,0,h+.74,0,1.089*w,.31,1.09*w,'#b61f25')
   set(box,0,h+3.69,0,w*1.04,.49,w*1.04,'#d73e2c')
   set(roof,0,h+4.15,0,w*.712,2.21,w*.712,'#294159')
   for(const side of [-1,1])set(bud,side*w*.687,h+4.39,w*.681,.23,.36,.23,gold)
  }
  set(trunk,0,28,0,.15,6.94,.15,ebony)
  for(let j=0;j<6;j++)set(trunk,0,26.45+.65*j,0,.86-.078*j,.18,.86-.078*j,gold)
  set(sphere,0,31.4,0,.48,.74,.48,gold)
  shade(X,s,14,13)
 }
 function cherry(s,k,d,h,rich=true){
  const X=site(s,k,max(8.3+h*.48,d),h*.42),Y=y(s)
  const swatch=pick([
   ['#b83a64','#f3659f','#ffadd4','#ffe1e7'],['#c44471','#fc88b0','#ffb8ce','#fff0ed'],
   ['#a64176','#ee5487','#ff95b7','#ffe2ea']
  ])
  place(trunk,X,Y+h*.215,-s,h*.044,h*.76,h*.052,'#623934',0,.07*k)
  for(let i=0;i<4;i++){
   const a=i*PI*.5+.42,dx=cos(a),dz=sin(a)
   const z=-s+dz*h*.21,t=Y+h*(.675+.06*sin(3*a)),u=X+dx*h*.222
   place(trunk,X+dx*h*.125,Y+.487*h,-s+dz*h*.125,h*.029,h*.413,h*.028,'#704133',-a,-.73)
   place(sphere,u,t,z,h*.24,h*.185,h*.213,swatch[i%2+1],a)
   if(rich){
    place(sphere,u+.2,t+h*.106,z,h*.225,h*.144,h*.2,swatch[2],a)
    for(let j=0;j<3;j++){
     const b=a-.94+.93*j
     place(bud,u+h*.174*cos(b),t+(.038+random()*.1)*h,z+h*.187*sin(b),h*.107,h*.095,h*.103,swatch[j%2+2],a)
    }
   }
  }
  place(sphere,X,Y+h*.839,-s,h*.332,h*.229,h*.318,swatch[2])
  place(sphere,X-.25,Y+h*.945,-s,h*.292,h*.156,h*.26,swatch[3])
  if(rich){
   for(let j=0;j<8;j++){
    const q=s+random()*5-2.5
    place(bud,site(q,k,8.64+random()*3.5),y(q),-q,.22,.041,.22,swatch[j%3+1])
   }
   shade(X,s,h*1.11,h*.79)
  }
 }
 function paperLamp(X,Y,Z,k=1){
  place(trunk,X,Y,Z,.47*k,1.41*k,.47*k,ebony)
  place(sphere,X,Y,Z,.731*k,.777*k,.731*k,'#f83f32',0,0,0,sign)
  for(let j=-1;j<=1;j++)place(trunk,X,Y+.283*j*k,Z,.652*k,.045*k,.65*k,'#fa7a36')
  place(trunk,X,Y-.843*k,Z,.062*k,.42*k,.062*k,gold)
 }
 function lantern(s,k){
  const X=site(s,k,9.22,1.4),Y=y(s)
  place(box,X,Y+1.92,-s,.22,4.82,.22,'#89312d')
  place(box,X-k*.57,Y+4.13,-s,1.57,.18,.21,ebony)
  paperLamp(X-k*.82,Y+3.32,-s,.76)
  shade(X,s,2,2)
 }
 function torii(s,k,size=1,d=14){
  const X=site(s,k,d,4),Y=y(s)
  const set=(g,u,v,w,h,l,c,r=0)=>place(g,X+u*size,Y+v*size,-s,w*size,h*size,l*size,c,0,r)
  for(const n of [-1,1]){
   set(trunk,n*2.36,2.74,.341,7.92,.341,vermilion,.072*n)
   set(trunk,n*2.56,.53,.4,2.1,.4,ebony,.072*n)
   set(box,n*3.79,7.226,1.43,.43,.9,ebony,.18*n)
   paperLamp(X+n*1.56*size,Y+4.92*size,-s,.57*size)
  }
  set(box,0,5.45,6.68,.38,.46,vermilion)
  set(box,0,6.66,7.64,.64,.79,vermilion)
  set(box,0,7.09,6.39,.46,.94,ebony)
  set(box,0,6.01,1.024,1.72,.96,gold)
  set(box,0,6.01,.839,1.54,1.01,ebony)
  shade(X,s,10*size,3)
 }
 function teaHouse(s,k){
  const X=site(s,k,15,6),Y=y(s)
  const set=(g,u,h,q,w,a,b,c)=>place(g,X+k*q,Y+h,-s+k*u,w,a,b,c)
  set(box,0,2,2,7.36,7.27,10,'#a64329')
  set(box,0,3.1,2,7.45,4.14,10.15,chalk)
  set(box,0,1.14,-1.83,.33,4.3,9.79,'#462843')
  for(let i=-3;i<=3;i++){
   set(box,i*1.3,1.51,-2.04,.18,3.62,1.15,'#fec869')
   set(box,i*1.3,2.8,-2.18,.16,1.36,1.27,i%2?'#1b4977':'#286592')
   set(box,i*1.37,3.57,-1.72,.22,3.52,.17,'#963c2a')
  }
  set(box,0,3.52,1.61,9.21,.44,11.01,ebony)
  set(roof,0,5.52,2,5.19,2.99,6.24,'#2f4357')
  set(box,0,8.2,2,.34,.29,2.5,ebony)
  for(const n of [-1,1])paperLamp(X-k*2.89,Y+2.64,-s+n*3.99,.8)
  shade(X,s,12,14)
 }
 // The western town. Stagger sandstone strata to break up repeating cliffs.
 function butte(s,k,d,h,R){
  const X=site(s,k,d,R+2),Y=y(s),a=random()*tau
  place(sand,X,Y+h*.089,-s,R*.98,h*.53,R,'#cc5932',a)
  place(mesa,X,Y+h*.54,-s,R*.699,h*.56,R*.66,'#a5352a',a)
  place(mesa,X,Y+h*.47,-s,R*.71,h*.104,R*.665,'#ee7b33',a)
  place(mesa,X,Y+h*.8,-s,R*.646,h*.134,R*.62,'#c74924',a)
  place(mesa,X,Y+h*.92,-s,R*.588,h*.128,R*.59,'#f07633',a)
  place(mesa,X,Y+h,-s,R*.592,.98,R*.58,'#ffb34b',a)
  for(let n=0;n<4;n++){
   const h2=(.19+random()*.37)*h
   place(mesa,X-k*R*.6,Y+h2*.5-1,-s+R*(n-1.5)*.346,R*.23,h2,R*.225,n%2?'#b04127':'#dc572a',a+n)
  }
  shade(X,s,R*2.32,R*2.41)
 }
 function cactus(s,k,h=4,d=10.72){
  const X=site(s,k,d,2),Y=y(s),r=h*.081
  const green=pick(['#288457','#36834b','#39765c','#509645'])
  function stem(u,v,t){
   const a=X+u
   place(trunk,a,Y+v+t*.5,-s,r,t,r,green)
   place(sphere,a,Y+v+t,-s,r,r*1.31,r,green)
   place(box,a-r*.23,Y+v+t*.5,-s+r*.921,.062,t*.98,.055,'#8ab844')
  }
  stem(0,-.5,h+.5)
  for(const n of [-1,1]){
   const u=n*h*.235,v=h*(.36+random()*.18)
   place(trunk,X+u*.5,Y+v,-s,r,abs(u),r,green,0,PI*.5)
   place(sphere,X+u,Y+v,-s,r,r,r,green)
   stem(u,v,h*(.19+random()*.204))
   if(n===1)for(let j=-1;j<=1;j++)place(bud,X+j*r*.54,Y+h+1.24*r,-s,r*.56,r*.77,r*.6,j?'#eb3462':'#ffa436',0,-.59*j)
  }
  for(let j=-1;j<=1;j++)place(bud,X+.58*j,Y+.098,-s+.36+.21*cos(j),.54,.39,.48,j?'#d96732':'#aa4123')
  shade(X,s,3.47,2.9)
 }
 function tumble(s,k){
  const X=site(s,k,9.63,2),Y=y(s)
  for(let j=-2;j<=2;j++)place(bud,X+j*.25,Y+.24,-s+.227*cos(j),.21,.59+random()*.49,.21,j%2?'#9ea138':'#739138',0,-j*.55)
  shade(X,s,3.45,2)
 }
 const board=new T.PlaneGeometry(1,1)
 const captions=(japan?['SAKURA']:['MARKET','HOTEL','BANK','EXPRESS']).map((label,i)=>new T.MeshBasicMaterial({
  map:texture(384,96,c=>{
   c.fillStyle=japan?'#c52344':['#c5341b','#235c65','#99402b','#284153'][i]
   c.fillRect(0,0,384,96);c.strokeStyle='#ffc464';c.lineWidth=4;c.strokeRect(5,5,374,86)
   c.fillStyle='#fff0cc';c.font='900 76px Georgia';c.textAlign='center';c.textBaseline='middle'
   c.fillText(label,192,53,355)
  })
 }))
 function depot(s,k,label){
  const X=site(s,k,s>=second&&s<third&&k===1?24:14.88,6.1),Y=y(s)
  const hue=pick(['#bf422b','#cf762a','#497579','#d95124','#7e9a7f'])
  const set=(u,v,q,w,h,d,c)=>place(box,X-k*q,Y+v,-s+k*u,d,h,w,c)
  set(0,2.54,0,10,9.24,7.4,hue)
  set(0,1.66,3.7,9.92,4.41,.41,'#54302a')
  set(0,7.35,3.62,10.41,3.05,.59,hue)
  set(0,8.85,3.61,10.56,.32,.86,chalk)
  set(0,7.16,0,10.39,.24,7.71,'#763926')
  set(0,3.62,4.49,10.71,.37,3.92,'#6b3222')
  set(0,3.79,4.49,10.77,.15,3.98,'#ffcb66')
  for(let i=-1;i<=1;i++){
   set(i*3.36,1.44,3.91,2.32,2.53,.16,'#eca855')
   set(i*3.36,1.46,4.04,2.03,2.29,.11,'#53818a')
   set(i*3.36,1.54,4.16,.14,2.43,.12,chalk)
   set(i*3.36,5.34,3.8,2.28,1.9,.27,chalk)
   set(i*3.36,5.36,3.94,2,1.59,.14,'#343547')
   set(k*5.01,4.71,i*2.32,.12,2.41,1.45,chalk)
   set(k*5.13,4.77,i*2.32,.16,2.16,1.23,'#324362')
  }
  for(let i=-2;i<=2;i++)set(i*2.44,.97,6.13,.19,5.22,.21,'#7b392a')
  place(board,X-4.1*k,Y+7.52,-s,8.15,2.17,1,'white',-k*PI*.5,0,0,captions[label])
  place(board,X,Y+6.99,-s+5.17,6.82,1.79,1,'white',0,0,0,captions[label])
  shade(X-4*k,s,8.9,15)
 }
 function carriage(s,k){
  const end=q=>x(q)+k*(13.8+spread(q))
  const a=end(s-6),b=end(s+6)
  const X=(a+b)/2,Y=(y(s-6)+y(s+6))/2
  const turn=-atan((b-a)/12),pitch=atan((y(s+6)-y(s-6))*cos(turn)/12)
  const factor=1/cos(turn)/cos(pitch)
  function part(g,l,h,q,w,v,d,c,r=0){
   const dz=cos(pitch)*q*factor+sin(pitch)*h
   const dx=cos(turn)*l+sin(turn)*dz
   const dy=cos(pitch)*h-sin(pitch)*q*factor
   place(g,X+dx,Y+dy,-s+cos(turn)*dz-sin(turn)*l,w,v,d*factor,c,turn,r,pitch)
  }
  const hue=(s-1)%48?'#c33021':'#165a60'
  part(box,0,2.53,0,3.9,3.32,11.26,hue)
  part(box,0,4.28,0,4.16,.43,11.39,'#373443')
  part(box,0,2.99,0,3.99,1.66,11.31,'#e78323')
  for(let j=-2;j<=2;j++){
   part(box,-k*2.03,3.13,j*1.85,.22,1.37,1.53,chalk)
   part(box,-k*2.16,3.13,j*1.85,.11,1.17,1.28,'#243b49')
  }
  for(let j of [-1,1]){
   part(box,j*1.33,.16,0,.18,.43,12.03,'#574246')
   part(trunk,0,1.05,j*3.38,.84,4.3,.84,'#382633',PI*.5)
   part(trunk,0,1.05,j*3.38,.38,4.54,.38,'#ffda58',PI*.5)
   part(box,0,2.13,5.69*j,1.96,2.39,.14,ebony)
  }
  for(let j=-4;j<=4;j++)part(box,0,.11,j*1.27,4,.19,.5,'#784231')
  shade(X,s,8,14)
 }
 function windmill(s,k){
  const X=site(s,k,15.3,3.6),Y=y(s),darkWood='#573136'
  for(const n of [-1,1]){
   place(box,X+1.4*n,Y+5.18,-s,.38,13.85,.38,darkWood,0,n*.181)
   place(box,X,Y+5.86,-s+n*.21,.14,10.52,.22,darkWood,0,n*.213)
  }
  for(let j=0;j<4;j++)place(box,X,Y+1.24+2.74*j,-s,5.16-j*.96,.24,.48,darkWood)
  place(box,X,Y+12.4,-s,1.73,1.76,1.41,'#be4324')
  const hub=new T.Group()
  const queue=prepared;prepared=new Map()
  hub.position.set(X,Y+12.4,-s+1.16)
  for(let j=0;j<12;j++){
   const a=j*tau/12
   place(box,2.23*cos(a),2.23*sin(a),0,4.38,.108,.09,darkWood,0,a)
   place(box,3.48*cos(a),3.48*sin(a),.13,2.13,1.02,.19,j%2?chalk:'#df4624',0,a)
  }
  place(sphere,0,0,.19,.78,.78,.63,gold)
  pack(hub,false);prepared=queue
  return hub
 }
 function streamer(s,k){
  const X=site(s,k,10.36,4.1),Y=y(s)
  place(trunk,X,Y+3.71,-s,.105,9.41,.105,ebony)
  place(sphere,X,Y+8.54,-s,.32,.32,.32,gold)
  for(let j=0;j<3;j++){
   const h=Y+7.42-j*1.38,c=[ebony,vermilion,'#1386ba'][j],u=X-k*.77
   place(box,X-k*.38,h,-s,.83,.048,.05,chalk)
   place(trunk,u,h,-s+1.63,.447,3.33,.47,c,0,0,PI/2)
   place(trunk,u,h,-s+.13,.439,.21,.439,chalk,0,0,PI/2)
   place(sphere,u-k*.42,h,-s+.59,.14,.254,.261,'#fff9f3')
   place(bud,u-k*.54,h,-s+.59,.112,.124,.141,ebony)
   for(let a=0;a<4;a++)place(trunk,u,h,-s+1.12+a*.56,.467,.094,.469,chalk,0,0,PI/2)
   for(const n of [-1,1])place(bud,u,h+n*.29,-s+3.61,.24,.25,.62,c,0,0,n*.38)
  }
 }
 const drifting=[]
 if(!japan){
  const panels=new T.BufferGeometry()
  const vertices=[],inks=[]
  const rings=[[.19,-1.4],[.38,-1.1],[.74,-.69],[.95,-.28],[1,.19],[.89,.62],[.59,.96],[.18,1.12],[0,1.15]]
  for(let i=0;i<24;i++)for(let j=0;j<rings.length-1;j++){
   const v=(k,n)=>[cos(k*tau/24)*rings[n][0],rings[n][1],sin(k*tau/24)*rings[n][0]]
   const A=v(i,j),B=v(i+1,j),C=v(i+1,j+1),D=v(i,j+1)
   vertices.push(...A,...D,...C,...A,...C,...B)
   tint.set(j===1||j===6?'#ffcd56':i%4<2?'#ffedc1':'#f44220')
   for(let n=0;n<6;n++)inks.push(tint.r,tint.g,tint.b)
  }
  panels.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  panels.setAttribute('color',new T.Float32BufferAttribute(inks,3));panels.computeVertexNormals()
  const cloth=new T.MeshLambertMaterial({vertexColors:true,fog:false})
  for(let j=0;j<6;j++){
   const model=new T.Group(),a=(j-2.31)*.323
   let fabric
   if(j%2===0){
    const alt=panels.clone()
    const attr=alt.attributes.color
    for(let h=0;h<attr.count;h++)if(attr.getY(h)<.2)attr.setXYZ(h,.018,.329,.414)
    fabric=new T.Mesh(alt,cloth)
   }else fabric=new T.Mesh(panels,cloth)
   model.add(fabric)
   far(box,0,-1.94,0,.46,.38,.46,'#864425')
   for(const u of [-1,1])far(box,.17*u,-1.55,0,.044,.49,.044,'#643332')
   pack(model,false)
   horizon.add(model)
   model.position.set(sin(a)*96,29,-cos(a)*96)
   model.scale.setScalar(j%2?3.48:5.69)
   drifting.push({model,a,height:17+(j%3)*4.03})
  }
 }
 let fall
 if(japan){
  const data=Array.from({length:173},()=>[random()*tau,random()*36,random()*13,random()])
  const geometry=new T.CircleGeometry(1,6)
  const petals=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}),data.length)
  petals.frustumCulled=false;group.add(petals)
  for(let i=0;i<data.length;i++)petals.setColorAt(i,tint.set(pick(['#ff6198','#fff8f7','#ff87b3','#ffbcd4'])))
  fall=(s,t)=>{
   for(let i=0;i<data.length;i++){
    const [a,q,h,u]=data[i]
    const w=s+(q-s%36+36)%36-5,dx=(u-.5)*29
    const size=.096+.034*cos(a)
    pos.position.set(x(w)+dx+sin(a+t)*1.83,y(w)+(h+13-(t*(1.1+.44*u))%13)%13,-w)
    pos.rotation.set(.73*sin(t+a),.69*sin(.84*t+a),t+a)
    pos.scale.set(size,size*.59,size)
    pos.updateMatrix();petals.setMatrixAt(i,pos.matrix)
   }
   petals.instanceMatrix.needsUpdate=true
  }
 }
 const chunks=[]
 function fill(lo,layer,mills){
  seed=165823+lo*4199
  earth(layer,lo,lo+64)
  for(let s=lo;s<lo+64;s++)for(const k of [-1,1]){
   const j=s+(k===1?5:0)
   if(japan){
    if(s<intro){
     if(j%23===0)teaHouse(s,k)
     if(j%23===10)cherry(s,k,12,7.6)
     if(s===51&&k===-1)pagoda(s,k,21,.87)
     if(s===37&&k===1)torii(s,k,1.18)
     if(j%13===1)lantern(s,k)
     if(j%23===0)place(board,site(s,k,15,6)+2*k,y(s)+4.55,-s+5.13,5.83,1.62,1,'white',0,0,0,captions[0])
    }else if(s<second){
     if(j%10===2)cherry(s,k,11.43,5.88+random()*3.45)
     if(j%16===3)cherry(s,k,21,9+random()*5,false)
     if(j%26===5)lantern(s,k)
     if(j%108===37)teaHouse(s,k)
    }else if(s<third){
     if(j%7===0)torii(s,k,1.1,13.62)
     if(j%15===8)cherry(s,k,21,9+random()*3,false)
     if(j%26===0)lantern(s,k)
    }else if(s<fourth){
     if(j%16===0)teaHouse(s,k)
     if(j%16===5)streamer(s,k)
     if(j%16===8)cherry(s,k,12.7,6+random()*2)
    }else if(s<finish){
     if(j%24===0)torii(s,k,1.26,14.41)
     if(j%12===6)cherry(s,k,13,7+random()*3)
     if(j%12===1)lantern(s,k)
     if(j%135===65)pagoda(s,k,23,.83)
    }else{
     if(j%53===4)pagoda(s,k,17,.95)
     if(j%15===3)cherry(s,k,12,6+random()*1.5)
     if(j%8===4)lantern(s,k)
    }
   }else{
    if(j%11===5)tumble(s,k)
    if(s<intro){
     if(j%19===0)depot(s,k,0)
     if(j%19===10)cactus(s,k,5.11)
     if(s===51&&k===1)mills.push(windmill(s,k))
    }else if(s<second){
     if(j%12===0)cactus(s,k,3+random()*3.4)
     if(j%12===2)cactus(s,k,1.8+random()*2,13.95)
     if(j%28===17)butte(s,k,26,10+random()*15,7+random()*4)
    }else if(s<third){
     if(k===1){
      if(s%12===1)carriage(s,k)
      if(s%36===3)depot(s,k,3)
     }else{
      if(j%14===1)depot(s,k,1+Math.floor(random()*2))
      if(j%28===7)cactus(s,k,4.1)
     }
    }else if(s<fourth){
     if(j%43===31)mills.push(windmill(s,k))
     if(j%24===2)cactus(s,k,3.7+random())
     if(j%38===11)butte(s,k,28,11+random()*10,7+random()*3)
    }else if(s<finish){
     if(j%18===0)butte(s,k,19,17+random()*16,6+random()*4)
     if(j%14===0)cactus(s,k,3+random()*2)
    }else{
     if(j%15===0)depot(s,k,1+Math.floor(j/15)%3)
     if(j%15===7)cactus(s,k,4.2)
     if(s===length-33&&k===1)mills.push(windmill(s,k))
    }
   }
  }
  pack(layer)
  if(mills.length)layer.add(...mills)
 }
 for(let lo=-64;lo<length+47;lo+=64){
  const layer=new T.Group()
  group.add(layer);chunks.push({lo,layer,mills:[]})
 }
 return function update(s,t,dt){
  horizon.position.set(x(s)*.86,y(s),-s)
  for(const {lo,layer,mills} of chunks){
   layer.visible=s>=lo-157&&s<lo+86
   if(!layer.visible)continue
   if(!layer.children.length)fill(lo,layer,mills)
   for(const m of layer.children)if(m.userData.start){
    const list=m.userData.start
    let a=0,b=list.length
    while(a<b){
     const u=(a+b)>>1
     if(list[u]<s)a=u+1
     else b=u
    }
    m.count=a
   }
   for(const hub of mills)hub.rotation.z=lo+t*1.32
  }
  for(const {model,a,height} of drifting){
   model.position.y=height+2*sin(a*7+t*.45)
   model.position.x=sin(a)*96+cos(a*4+t*.13)*5
   model.rotation.z=.07*sin(a+t*.76)
  }
  if(fall)fall(s,t)
 }
}

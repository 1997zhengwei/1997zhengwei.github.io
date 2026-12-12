import * as T from 'three'

// A terraced coast made for the downhill shopping-cart course.
// All streets are built in metre-sized blocks, from the same centre line as the road.
export function buildCity(scene,track){
 const pi=Math.PI, TAU=pi*2, {sin,cos}=Math
 const tx=s=>track.x(s)
 const ty=s=>track.y(s)
 // A site's footprint is measured over its full depth. This keeps shop
 // canopies on the pavement even where a fork starts or finishes in a bend.
 const id=track.id??0, autumn=id===1, alpine=id===2
 const len=track.length, pier=track.end??len-110
 const [plazaEnd,marketEnd,fairEnd,gardensEnd]=track.marks??[65,365,560,720]
 const spread=s=>track.spread?.(s)??0
 const incline=s=>Math.atan((ty(s+1)-ty(s-1))*.5)
 function site(s,side,d,r=1,angled=false){
  const x=tx(s),a=angled?(tx(s+3)-tx(s-3))/6:0
  let pad=spread(s)
  for(let v=-r;v<=r;v+=1)pad=Math.max(pad,spread(s+v)+side*(tx(s+v)-x-v*a))
  return x+side*(d+pad+(pad>.4?.36:0))
 }
 let seed=(326514+id*8319)>>>0

 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const pick=a=>a[Math.floor(rand()*a.length)]
 const light=alpine?'#f7f9ff':autumn?'#ffe8ba':'#fff7df',
  gold=alpine?'#ffda65':'#ffbc29', red=alpine?'#df1943':autumn?'#b93621':'#ec4e42',
  mint=alpine?'#167972':autumn?'#56805c':'#0b9c9c',navy=alpine?'#1f3056':autumn?'#4e3239':'#15546c',
  wood=alpine?'#8b4934':autumn?'#783726':'#b76634'
 const bunch=alpine?[red,'#ffe487','#358c76','#e5f3ff']:autumn?['#fc7718','#d62b29','#e5a341','#96243b']:[red,'#f9aa1d','#96c44a','#eb2764']
 scene.fog=new T.Fog(['#85cce4','#f9bc93','#a5b8ec'][id],46,155)
 const lit=new T.MeshLambertMaterial(), bright=new T.MeshBasicMaterial({fog:false})
 const lantern=new T.MeshBasicMaterial(),flurry=new T.MeshBasicMaterial({side:T.DoubleSide})
 const root=new T.Group()
 root.name='Scenery '+id
 scene.add(root)

 const peak=new T.ConeGeometry(1,1,8)
 const box=new T.BoxGeometry(), ball=new T.SphereGeometry(1,8,5), bead=new T.IcosahedronGeometry(1,0), cyl=new T.CylinderGeometry(1,1,1,7), cone=new T.CylinderGeometry(.56,1,1,10)
 const temp=new T.Object3D(),color=new T.Color()
 const dome=new T.SphereGeometry(1,14,6,0,TAU,0,pi/2)
 const gradient=new T.MeshBasicMaterial({vertexColors:true,fog:false})
 for(const shape of [dome,ball]){
  const pos=shape.attributes.position,g=[]
  for(let j=0;j<pos.count;j++){
   const k=pos.getY(j)*.5+.5
   g.push(.61+.39*k,.71+.29*k,.96+.04*k)
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(g,3))
 }
 const layers=[]
 let list=new Map()
 function put(geo,x,y,z,w,h,d,c,ry=0,rz=0,rx=0,mat=lit){
  if(geo===ball&&Math.max(w,h,d)<.46&&mat===lit)geo=bead
  const key=geo.id+'_'+mat.id
  if(!list.has(key))list.set(key,{geo,mat,parts:[]})
  temp.position.set(x,y,z);temp.scale.set(w,h,d)
  temp.rotation.set(rx,ry,rz,'YXZ');temp.updateMatrix()
  // Entries that cover fewer than a few pixels can sleep until the camera approaches.
  const atMarket=geo===bead && (mat===lantern || z<5-marketEnd && z>-fairEnd-5)
  const visibleFrom=-z-Math.max(atMarket?72:29,Math.min(168,Math.max(w,h,d)*64*(geo===bead ? .58 : 1)+15))
  list.get(key).parts.push([temp.matrix.clone(),c,visibleFrom])
 }
 function seal(parent=root){
  for(const {geo,mat,parts} of list.values()){
   // Keep each model part in order of its first visible frame.
   // The distant tier just shortens each draw instead of swapping meshes.
   parts.sort((a,b)=>a[2]-b[2])
   const m=new T.InstancedMesh(geo,mat,parts.length)
   m.userData.lod=new Float32Array(parts.map(x=>x[2]))
   parts.forEach(([transform,tint],i)=>{m.setMatrixAt(i,transform);m.setColorAt(i,color.set(tint))})
   m.computeBoundingSphere();parent.add(m)
  }
  list.clear()
 }
 // Sea and sky are camera-relative. The sea reads world coordinates near the pier
 // so the light streaks flow under boats rather than following the player.
 const air=new T.Mesh(new T.SphereGeometry(281,36,22),new T.ShaderMaterial({
  depthWrite:false,side:T.BackSide,toneMapped:false,
  uniforms:{region:{value:id},clock:{value:0}},
  vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
  fragmentShader:`varying vec3 ray;
   uniform float clock,region;
   float noise(vec2 p){return fract(sin(dot(p,vec2(7.129,61.717)))*17328.41);}
   void main(){
    vec3 d=normalize(ray);
    if(region>.5){
     float dusk=step(region,1.5);
     float y=d.y+.075;
     vec3 apricot=mix(vec3(.99,.67,.30),vec3(.98,.215,.18),smoothstep(.01,.41,y));
     apricot=mix(apricot,vec3(.317,.118,.53),smoothstep(.27,.77,y));
     vec3 polar=mix(vec3(.48,.52,.94),vec3(.04,.09,.43),smoothstep(-.05,.35,y));
     polar=mix(polar,vec3(.035,.009,.166),smoothstep(.32,.79,y));
     vec3 color=mix(polar,apricot,dusk);
     float theta=atan(d.x,-d.z);
     float ridge=y+.056*sin(theta*8.+clock*.24)+.042*cos(theta*9.-clock*.14);
     float veil=smoothstep(.11,.36,ridge)*(1.-smoothstep(.36,.55,ridge));
     color+=vec3(.025,.34,.31)*veil*(1.-dusk)*(.68+.32*cos(theta*17.+.38*clock));
     vec2 chart=vec2(theta*93.,y*88.);
     float star=noise(floor(chart));
     float twinkle=.72+.28*sin(clock*2.+star*120.);
     color+=step(.952,star)*twinkle*(1.-smoothstep(.03,.134,length(fract(chart)-.5)))*(1.-dusk);
     vec3 lamp=mix(vec3(-.13,.166,-1.),vec3(-.118,.098,-1.),dusk);
     float lens=clamp(dot(d,normalize(lamp)),0.,1.);
     color+=mix(vec3(.31,.46,.59),vec3(.67,.53,.27),dusk)*pow(lens,56.);
     color=mix(color,vec3(1.,.963,.804),smoothstep(.9961,.99644,lens));
     if(d.y<-.047){
       float dist=(cameraPosition.y+2.)/max(.001,-d.y);
       vec2 q=cameraPosition.xz+dist*d.xz;
       float v=noise(floor(vec2(q.x*.23,q.y*1.7)+clock*.18));
       float trail=smoothstep(.74,1.,1.-abs(d.x+.12+.12*(v-.5)));
       vec3 lake=mix(vec3(.279,.533,.926),vec3(.694,.225,.18),dusk);
       lake+=mix(vec3(.214,.333,.52),vec3(.68,.58,.26),dusk)*trail*v;
       lake+=.061*(sin(q.y*.41+cos(q.x*.24))+.67*sin(q.x*.54+clock*.55));
       color=mix(color,lake,smoothstep(.047,.082,-d.y));
     }
     gl_FragColor=vec4(color,1.);
     #include <colorspace_fragment>
     return;
    }
    vec3 horizon=vec3(.31,.775,.999);
    vec3 sky=mix(horizon,vec3(.024,.291,.971),smoothstep(-.09,.50,d.y));
    float sun=clamp(dot(d,normalize(vec3(.41,.33,-1.))),0.,1.);
    sky+=vec3(.48,.36,.18)*pow(sun,31.)+vec3(.85,.85,.72)*smoothstep(.996,.9964,sun);
    float h=d.y+.024;
    if(h<0.){
     float f=(cameraPosition.y+2.)/max(.01,-d.y);
     vec2 uv=cameraPosition.xz+f*d.xz;
     float w=sin(uv.x*.07+uv.y*.06)+sin(uv.y*.12+.47*clock);
     float shelf=smoothstep(0.,90.,f+5.*w);
     vec3 sea=mix(vec3(.022,.822,.753),vec3(.007,.401,.806),shelf);
     sea=mix(sea,vec3(.058,.534,.851),smoothstep(90.,440.,f));
     vec2 p=vec2(uv.x/2.6,uv.y*2.35);
     p.x+=.22*clock+.16*sin(uv.y);
     float k=noise(floor(p));
     float glint=(.4+.6*sin(1.3*clock+40.*k))*step(.84,k);
     float tide=noise(floor(vec2(atan(d.x,-d.z)*66.+.32*clock,h*498.)));
     sea+=step(.94,tide)*smoothstep(-.17,-.09,h)*(.045+.034*sin(20.*tide+.9*clock));
     sea+=vec3(.44,.35,.26)*max(0.,glint)*(1.-smoothstep(.1,.5,length(fract(p)-.5)))*(1.-smoothstep(45.,97.,f));
     sea+=vec3(.24,.3,.21)*pow(max(sin(uv.y*14.+clock+sin(uv.x*3.)),0.),12.)*(1.-smoothstep(8.,58.,f));
     sky=mix(sea,horizon,1.-smoothstep(0.,.022,-h));
    }
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 }))
 air.frustumCulled=false;air.renderOrder=500;root.add(air)
 const vista=new T.Group();root.add(vista)
 const far=(g,x,y,z,w,h,d,c,ry=0,rz=0)=>put(g,x,y,z,w,h,d,c,ry,rz,0,g===ball||g===dome?gradient:bright)
 // Round white cloud towers with pale lavender bellies.
 for(let j=0;j<18;j++){
  const a=TAU*j/18+rand()*.13,x=sin(a)*164,z=cos(a)*164,y=14+rand()*50
  if(cos(a)>.64||id&&(j%2===0||y<26||Math.abs(sin(a))<.18))continue
  far(ball,x,y,z,25,4,12,alpine?'#918edf':autumn?'#ff9d91':'#effcff',a)
  for(let n=-2;n<=2;n++)far(ball,x+cos(a)*n*8,y+2.5,z-sin(a)*n*8,10,rand()*8+5,11,alpine?'#969ce1':autumn?'#ffbf9d':'#fffdf4',a)
 }
 if(!id)for(let j=0;j<10;j++){
  const a=TAU*j/10+.12, x=sin(a)*174,z=cos(a)*174
  const sx=18+Math.sin(j*1.7)*4
  if(cos(a)>.75)continue
  far(ball,x,-7,z,sx+5,.35,14,'#a9fdfa',a)
  far(ball,x,-6.83,z,sx,.55,12,'#ffe9bf',a)
  for(let k=-1;k<=1;k++){
   const u=x+cos(a)*k*sx*.48,v=z-sin(a)*k*sx*.48,h=6.3+Math.sin(j*2.6+k*1.4)*1.7+Math.cos(k*1.16)*4.1
   far(dome,u,-6.72,v,sx*.54,h,9.8,'#6baab1',a)
   far(dome,u,-6.75,v,sx*.48,h+.77,10.1,'#86c385',a)
   if(k===0){
    // White houses with terracotta caps stepping down to a little harbour.
    for(let n=0;n<7;n++){
     const along=n*3.6-11.5,front=9.4+.8*Math.cos(n*4)
     const xx=u+cos(a)*along-sin(a)*front,zz=v-sin(a)*along-cos(a)*front
     const y=-4.7+Math.sin(n*1.4)
     far(box,xx,y,zz,3.42,4.1,3.6,n%2?'#ffecda':'#effaff',a)
     far(box,xx,y+2.15,zz,3.7,.68,4,n%2?'#fc895d':'#83b3c7',a)
     far(box,xx-sin(a)*1.88,y,zz-cos(a)*1.88,.86,1.55,.18,'#428399',a)
    }
   }
   if(k===0&&j%2===1){
    far(cone,u,h-2,v,1.75,10,1.75,light)
    far(cyl,u,h-.5,v,1.62,2.15,1.62,red)
    far(cyl,u,h+3.5,v,1.8,1.5,1.8,navy)
    far(cone,u,h+4.75,v,2.15,1,2.15,red)
    far(cyl,u,h+5.8,v,.12,2,.12,navy)
    far(box,u+1.2,h+6.1,v,2.3,1.05,.12,red)
   }
  }
 }
 if(id){
  // The outer ridges stay at the horizon as the cart loses altitude.
  const p=[],ink=[],ridgeColor=new T.Color(),mist=new T.Color(alpine?'#a9c5ef':'#ffbd90')
  function tri(a,b,c,tone){
   p.push(...a,...b,...c)
   for(const pt of [a,b,c]){
    const depth=Math.max(.04,Math.min(.94,(10-pt[1])*.024))
    ink.push(...ridgeColor.set(tone).lerp(mist,depth).toArray())
   }
  }
  for(let row=0;row<3;row++){
   const r=231-row*30,count=22-row*4
   const palettes=alpine?
     [['#889bd7','#726bbc','#d8e3ff','#fffdf3'],['#4558a2','#5d70b6','#a9c4fa','#f4f7ff'],['#36487b','#243769','#6e9cd9','#b1dbff']]:
     [['#dd9a73','#c48179'],['#aa6170','#c87a63'],['#965152','#864250']]
   const [sun,shadow,ice,snow]=palettes[row]
   for(let j=0;j<count;j++){
    const a=(j+.22+rand()*.31)*TAU/count
    const h=alpine?24+rand()*36-row*13:10+rand()*22-row*12
    const width=r*(alpine?4.49:6.1)/count
    const v=(dx,y,dz)=>[r*sin(a)+dx*cos(a)+dz*sin(a),y,-r*cos(a)+dx*sin(a)-dz*cos(a)]
    const peak=v(width*.17,h,0),base=v(0,-37,-width*.37)
    const left=v(-width,-37,0),right=v(width,-37,0)
    tri(left,peak,base,sun);tri(base,peak,right,shadow)
    if(alpine&&h>5){
     const cap=v(width*.08,h-17,-width*.22)
     const l=v(width*(.17-14*1.17/(37+h)),h-14,-1.47),f=v(width*(.17+21*.83/(37+h)),h-21,-1.42)
     const tip=v(width*.17,h+.64,-.17)
     tri(l,tip,cap,snow);tri(cap,tip,f,ice)
     tri(l,cap,v(-width*.09,h-27,-width*.19),snow)
     tri(cap,f,v(width*.33,h-26,-width*.17),ice)
    }
   }
  }
  const slopes=new T.BufferGeometry()
  slopes.setAttribute('position',new T.Float32BufferAttribute(p,3))
  slopes.setAttribute('color',new T.Float32BufferAttribute(ink,3))
  const ridge=new T.Mesh(slopes,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}))
  ridge.frustumCulled=false;vista.add(ridge)
  // A skyline of lonely mountain lodges or a copper-roofed city by the canal.
  for(let i=0;i<9;i++){
   const a=-1.57+i*.401
   const x=sin(a)*135,z=-cos(a)*135,y=-12.6+rand()*5.2
   const tint=alpine?'#8f9cd4':'#cc796a',dark=alpine?'#7486bd':'#ac5d61'
   const turf=alpine?'#a3bdec':'#dc926e'
   far(ball,x,y-21,z,42,22.5,29,turf,-a)
   for(let b=-1;b<=1;b++){
    const along=(10+rand()*2)*b
    const u=x+along*cos(a),w=z+along*sin(a),h=alpine?3+rand()*4:5+rand()*7
    const face=(g,q,l,v,r,k,f,c)=>far(g,u+q*cos(a)-v*sin(a),y+l,w+q*sin(a)+v*cos(a),r,k,f,c,-a)
    face(box,0,h*.5-2,0,10,h+4,9,b%2?dark:tint)
    face(box,0,h+.41,0,11,1.31,10,alpine?'#e7f4ff':'#aa6261')
    for(let j=-1;j<=1;j++)face(box,j*2.51,h-.98,4.61,.97,1.43,.14,'#ffdd91')
    if(!b&&i%2){
     face(cyl,0,6.4,-2,2.12,15,2.12,dark)
     face(peak,0,17,-2,3.11,7.4,3.11,alpine?'#eff8ff':'#8c535f')
     face(ball,0,20.93,-2,.58,.58,.58,'#ffdc83')
    }
   }
   if(alpine)for(const k of [-1,1])for(let n=0;n<4;n++){
    const u=x+(18+n*2)*k*cos(a),w=z+(18+n*2)*k*sin(a),h=4+rand()*6
    far(peak,u,y+h*.5-2,w,2.1,h,2.1,dark)
    far(peak,u,y+h*.84-2,w,1.42,h*.57,1.42,'#dae9ff')
   }
  }
 }
 seal(vista)
 // Three gulls moving on separate slow arcs; each wing is a pair of hinged feathers.
 const gulls=new T.InstancedMesh(box,bright,12)
 gulls.frustumCulled=false;root.add(gulls);gulls.visible=!id
 for(let j=0;j<12;j++)gulls.setColorAt(j,color.set(j%2?'#316882':'#fffef5'))
 function fly(s,t){
  for(let j=0;j<3;j++){
   const wave=t*.35+j*.23,x=tx(s)*.5+Math.sin(wave)*26+2*j
   const y=ty(s)+4.8+j*1.3+Math.sin(wave*2.3)*1.75,z=-s-41+Math.cos(wave)*5-3*j
   const a=.34+.42*Math.sin(t*4+j)
   for(let k=0;k<2;k++){
    const side=k?1:-1
    for(let n=0;n<2;n++){
     const b=n?a-.65:a
     const dx=n?.79*cos(a)+.27*cos(b):.4*cos(a)
     const dy=n?.79*sin(a)+.27*sin(b):.4*sin(a)
     temp.position.set(x+side*dx,y+dy,z+n*.08)
     temp.rotation.set(0,0,b*side)
     temp.scale.set(n?.55:.8,.108,.26)
     temp.updateMatrix();gulls.setMatrixAt(4*j+2*k+n,temp.matrix)
    }
   }
  }
  gulls.instanceMatrix.needsUpdate=true
 }
 const empty=new T.BufferGeometry()
 function weather(){
  if(!id)return
  const n=alpine?256:100
  const petal=alpine?bead:empty
  if(autumn){
   const p=[],rim=[[0,1.2],[.22,.62],[.52,.8],[.44,.19],[1,.39],[.79,.08],[.96,-.13],[.21,-.41],[.04,-.31],[.04,-.89],[-.04,-.89],[-.04,-.31],[-.21,-.41],[-.96,-.13],[-.79,.08],[-1,.39],[-.44,.19],[-.52,.8],[-.22,.62]]
   for(let i=0;i<rim.length;i++)p.push(0,0,.2,...rim[i],0,...rim[(i+1)%rim.length],0)
   petal.setAttribute('position',new T.Float32BufferAttribute(p,3))
  }
  const group=new T.InstancedMesh(petal,flurry,n)
  group.frustumCulled=false;root.add(group)
  const marks=Array.from({length:n},(_,i)=>{
   group.setColorAt(i,color.set(alpine?'#fffdf8':pick(['#ff5a21','#ffbe23','#cf3019','#ff9447'])))
   return [rand()*TAU,rand()*16,rand()*42,rand()]
  })
  return (s,t)=>{
   for(let i=0;i<n;i++){
    const [a,h,d,k]=marks[i]
    const along=s+(d-s%42+42)%42-5
    const lift=(h+16-(t*(1.15+k*1.31))%16)%16
    const sway=sin(a+t*1.28)*.91
    const width=(i%2?-1:1)*(alpine?k*15:3.68+9.4*k)
    temp.position.set(tx(along)+width+sway+spread(along)*width/14,ty(along)+lift,-along)
    temp.rotation.set(.45*sin(t*2+a),.54*cos(t*1.71+a),t*.94+a)
    temp.scale.setScalar((alpine?.05:.15)*(.38+k))
    temp.updateMatrix();group.setMatrixAt(i,temp.matrix)
   }
   group.instanceMatrix.needsUpdate=true
  }
 }
 const gust=weather()

 const oval=new T.PlaneGeometry(1,1).rotateX(-pi/2)
 function drawn(w,h,draw){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  draw(cv.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(cv)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
 }
 const soft=drawn(72,72,ctx=>{
  const g=ctx.createRadialGradient(36,36,1,36,36,36)
  g.addColorStop(0,'#32223ba0');g.addColorStop(.6,'#32223b79');g.addColorStop(1,'#32223b00')
  ctx.fillStyle=g;ctx.fillRect(0,0,72,72)
 })
 const shadow=new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.83,depthWrite:false})
 function shade(x,s,w,d){
  put(oval,x,ty(s)-.008,-s,w,1,d,'white',0,0,incline(s),shadow)
 }
 const plaza=new T.PlaneGeometry(1,1)
 const signs=alpine?[['SNOW',red],['POLAR',mint],['COCO',navy],['SKI',red],['CAKE',mint]]:
   autumn?[['MAPLE',red],['APPLE',mint],['CIDER',navy],['LOAF',wood],['PIES',red]]:
   [['TOMATO','#ca393b'],['LIMONE','#079595'],['LIDO','#1b6288'],['PIZZA','#ce4846'],['GELATO','#e77691']]
 const shops=signs.map(([label,bg])=>{
  const tex=drawn(512,152,(ctx,w,h)=>{
   ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
   ctx.lineWidth=6;ctx.strokeStyle=light;ctx.strokeRect(9,9,w-18,h-18)
   if(label==='TOMATO'){
    ctx.fillStyle='#fff6d9';ctx.beginPath();ctx.arc(71,77,53,0,TAU);ctx.fill()
   }
   ctx.fillStyle=label==='TOMATO'?'#ed4735':'#ffda44';ctx.beginPath();ctx.ellipse(72,84,40,31,-.42,0,TAU);ctx.fill()
   ctx.fillStyle='#5dde84';ctx.beginPath();ctx.ellipse(92,39,24,10,.24,0,TAU);ctx.fill()
   ctx.fillStyle=light;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='1000 92px Arial'
   ctx.fillText(label,302,84,355)
  })
  return new T.MeshBasicMaterial({map:tex})
 })
 // Building coordinates: u along the shop front, v above the pavement, q towards the street.
 function plot(s,side,dist){
  const a=-pi/2*side-Math.atan((tx(s+3)-tx(s-3))/6)
  const cx=site(s,side,dist,10,true),cz=-s,cy=ty(s)
  return (g,u,v,q,w,h,d,c,ry=0,rz=0,rx=0,mat=lit)=>{
   put(g,cx+cos(a)*u+sin(a)*q,cy+v,cz-sin(a)*u+cos(a)*q,w,h,d,c,a+ry,rz,rx,mat)
  }
 }
 function awning(f,u,y,start,width,col,count=9){
  const sw=width/count
  for(let i=0;i<count;i++){
   const dx=u-width*.5+(i+.5)*sw,c=i%2?light:col
   f(box,dx,y,start+.91,sw+.008,.12,2.15,c,0,0,.31)
   f(box,dx,y-.45,start+1.92,sw,.27,.12,c)
   f(ball,dx,y-.56,start+1.92,sw*.495,.22,.064,c)
  }
 }
 function flowers(f,u,v,q,c){
  f(box,u,v,q,1.34,.32,.29,'#c05536')
  f(box,u,v+.19,q,1.44,.11,.4,'#ef9162')
  for(let i=-1;i<=1;i++){
   f(ball,u+i*.41,v+.35,q,.36,.22,.28,'#367e52')
   f(ball,u+i*.39,v+.5+rand()*.15,q+.075,.18,.18,.18,c)
  }
 }
 function balcony(f,u,v,q,accent){
  f(box,u,v-.03,q+.36,2.95,.21,1.15,'#cad0d5')
  f(box,u,v+.075,q+.36,3.05,.13,1.2,light)
  for(let j=-3;j<=3;j++)f(box,u+j*.43,v+.5,q+.88,.058,.81,.054,navy)
  f(box,u,v+.95,q+.88,2.88,.1,.1,navy)
  flowers(f,u,v+.72,q+1.01,accent)
 }
 function window(f,u,v,q,shutter,accent,bal=false){
  f(box,u,v,q,1.62,2.01,.17,light)
  f(box,u,v,q+.08,1.38,1.84,.1,id?'#ffad44':'#2a7088',0,0,0,id?lantern:lit)
  f(box,u,v+.47,q+.145,1.13,.52,.035,id?'#ffe58c':'#6fb9cd',0,0,0,id?lantern:lit)
  f(box,u,v+.046,q+.17,1.31,.087,.06,light)
  f(box,u,v,q+.176,.082,1.93,.06,light)
  for(const k of [-1,1]){
   f(box,u+k*1.035,v,q+.14,.51,1.91,.12,shutter)
   for(const n of [-1,0,1])f(box,u+k*1.035,v+n*.55,q+.217,.43,.066,.06,'#1f6072')
  }
  f(box,u,v-1.06,q+.15,1.83,.17,.4,light)
  if(bal)balcony(f,u,v-1.28,q,accent)
 }
 function gables(f,h,span,plain){
  const tile=autumn?pick(['#733141','#354256','#314f59','#a6372a']):'#4d3c61'
  const fascia=autumn?'#4b2830':'#763c38'
  // A steep gable spanning the long facade. The end walls overlap the
  // lower roof; on the snow route the two white caps have a dark eave.
  for(const k of [-1,1]){
   f(box,0,h+1.06,-3.6+k*1.98,span+.96,.43,4.75,tile,0,0,k*.534)
   if(alpine)f(box,0,h+1.28,-3.6+k*2.11,span+1.19,.35,4.8,'#f5faff',0,0,k*.534)
   f(box,k*span*.497,h+.46,-3.6,.15,1.14,4.41,fascia)
   f(box,k*span*.49,h+1.42,-3.6,.21,.85,1.8,fascia)
   f(box,k*span*.477,h*.5,.17,.19,h+.54,.35,fascia)
  }
  f(box,0,h+2.36,-3.6,span+1.14,.31,.42,alpine?light:tile)
  f(box,span*.31,h+2.41,-4.49,.88,2.75,.79,autumn?'#9c4031':'#805253')
  f(box,span*.31,h+3.86,-4.49,1.05,.23,.96,alpine?light:navy)
  if(plain)return
  for(let i=0;i<h-.1;i+=3.32){
   f(box,0,i+.02,.13,span,.19,.24,fascia)
   if(autumn)for(const k of [-1,1])f(box,k*.43,i+1.6,.15,.17,3.4,.16,fascia,0,k*.25)
  }
  if(alpine){
   f(box,0,h+.13,.49,span+.93,.37,.65,light)
   for(let j=0;j<10;j++){
    const x=(j-4.5)*span/10
    f(ball,x,h-.27-.26*cos(x*1.53),.71,.149,.16,.15,[red,'#fff196','#79ffff'][j%3],0,0,0,lantern)
   }
  }
 }

 function house(s,side,dist,floors,span=8.2,plain=false){
  const f=plot(s,side,dist),h=3.32*floors
  const c=pick(autumn?['#a13b23','#d26636','#da764a','#ed9859','#efc683']:alpine?['#884c4a','#75413a','#a35936','#965b47','#64718a']:['#f09b70','#ffd679','#fff4d6','#e8a9a4','#94dad7','#ffeccc','#fffbe8'])
  const shutter=pick(id?[mint,red,navy]:['#008e9e','#57b9ab','#6094ce','#18739e'])
  f(box,0,h*.5-1.1,-3.6,span,h+2.2,7.2,c)
  f(box,0,h-.21,-3.6,span+.28,.53,7.5,light)
  if(id)gables(f,h,span,plain)
  else{
  const roof=pick(['#d9553f','#d7764e','#cf654a'])
  for(const k of [-1,1])f(box,0,h+.6,-3.6+k*1.97,span+.62,.34,4.16,roof,0,0,k*.34)
  f(box,0,h+1.39,-3.6,span+.66,.28,.45,'#d45336')
  f(box,span*.24,h+1.62,-3.9,.84,2.03,.92,c)
  f(box,span*.24,h+2.65,-3.9,1,.3,1,'#b14a34')
  }
  for(let fl=0;fl<floors;fl++){
   const y=1.55+fl*3.32
   for(let k of [-1,1]){
    if(!plain){
     if(!fl&&k===1){
      f(box,1.79,.53,.04,2.12,4.24,.21,light)
      f(box,1.79,.47,.17,1.81,4.07,.16,shutter)
      f(box,1.79,1.74,.27,1.41,.93,.09,'#276781')
      f(ball,2.32,.79,.35,.11,.11,.11,gold)
     }else window(f,k*1.87,y,.08,shutter,pick(['#f42b66','#ffbb40','#fff7de']),fl===1||fl===3)
    }
    const x=side*(span/2+.02)
    if(k===1)for(let l of [-1,1]){
     f(box,x,y,-3.6+l*1.68,.08,1.81,1.33,light)
     f(box,x+side*.077,y,-3.6+l*1.68,.07,1.55,1.12,id?'#ffc245':'#2d8198',0,0,0,id?lantern:lit)
     if(!plain)f(box,x+side*.13,y,-3.6+l*1.68,.08,.096,1.19,light)
    }

   }
  }
  if(!plain)shade(site(s,side,dist-.7,10,true),s,5.2,span*1.6)
  if(!plain&&rand()>.42)awning(f,-.2,2.9,.15,span-.8,shutter)
 }
 function bellTower(s,side){
  const x=site(s,side,s>=pier?24:15,4),y=ty(s)
  const place=(g,dx,dy,dz,w,h,d,c,angle=0)=>put(g,x+dx,y+dy,-s+dz,w,h,d,c,0,angle)
  place(box,0,5.7,0,6.4,14.8,6.4,light)
  for(const k of [-1,1]){
   place(box,k*2.88,5.4,3.2,.45,14,.3,'#ffdd9d')
   for(let j=0;j<4;j++)place(box,k*1.15,1.8+j*2.35,3.21,.9,1.45,.18,navy)
  }
  for(const level of [9.6,13.2,17.2])place(box,0,level,0,7.1,.45,7.1,level===13.2?'#e6ae73':'#f7f1d9')
  place(cyl,0,15.1,0,2.95,4.25,2.95,'#ffe4b9')
  for(let k=0;k<7;k++){
   const a=k*TAU/7
   put(box,x+sin(a)*2.88,y+15.23,-s+cos(a)*2.88,.96,2.5,.16,navy,a)
  }
  place(ball,0,11.4,3.24,1.43,1.43,.17,navy)
  place(ball,0,11.4,3.32,1.21,1.21,.19,'#fff7bd')
  place(box,.38,11.68,3.55,.16,1.16,.13,navy,-.95)
  place(box,-.32,11.51,3.55,.16,.89,.13,navy,1.24)
  if(id){
   place(peak,0,20.2,0,4.85,6.1,4.85,alpine?light:'#2c5254')
   place(cyl,0,23.7,0,.14,2.4,.14,gold)
   place(ball,0,24.95,0,.43,.49,.43,gold)
  }else{
  place(dome,0,17.41,0,3.28,3.4,3.28,'#1d8ed3')
  place(cyl,0,20.94,0,.13,2.4,.13,navy)
  place(ball,0,21.59,0,.44,.48,.44,gold)
  }
  shade(x,s,9,9)
 }
 function store(s,side,shop){
  const f=plot(s,side,13),label=shop?2+Math.floor(s/24)%3:0
  const accent=[red,gold,mint,'#ed5a46','#f1869a'][label]
  f(box,0,2.2,-4,11.9,8.3,8,'#fff5d1')
  shade(site(s,side,11,10,true),s,6.8,16)
  f(box,0,5.8,-4,12.1,.88,8.26,accent)
  f(box,0,6.48,-4,12.5,.55,8.56,light)
  if(id)gables(f,6.74,11.96,true)
  if(alpine)for(let i=-8;i<=8;i++)f(bead,i*.73,6.05,.57,.18,.21,.18,i%2?'#ffde66':'#ff2846',0,0,0,lantern)
  f(box,0,2,-.06,11.7,4.39,.47,navy)
  for(let k=-2;k<=2;k++){
   f(box,k*2.24,2.22,.16,2.05,3.7,.14,id?'#f39841':'#60c5d2',0,0,0,id?lantern:lit)
   f(box,k*2.24,3.36,.259,2.06,.67,.06,id?'#ffce6f':'#9ae7e7',0,0,0,id?lantern:lit)
   f(box,k*2.24,1.55,.26,2.07,.075,.03,light)
  }
  f(box,side*6.03,3.5,-4,.16,3.8,7.85,navy)
  for(let i=0;i<3;i++)f(box,side*6.18,3.4,-1.6-i*2.37,.22,3.45,1.97,id?'#f6b853':'#70c8d7',0,0,0,id?lantern:lit)
  f(plaza,0,5.26,.31,6.38,1.85,1,'white',0,0,0,shops[label])
  f(plaza,side*6.42,4.85,-3.7,6.84,2.04,1,'white',side*pi/2,0,0,shops[label])
  awning(f,0,4,.33,11.8,accent,17)
 }
 function stall(s,side,j){
  const f=plot(s,side,11.55)
  const tint=[red,'#efa81f','#19a799'][j%3]
  f(box,0,.12,.25,6.15,1.85,2.8,'#8d4737')
  for(let k of [-1,1])f(cyl,k*2.9,1.45,.3,.095,4.3,.095,wood)
  f(box,0,.96,.35,6.5,.25,2.9,'#e6a95b')
  awning(f,0,3.32,.03,6.8,tint,11)
  for(let k=-1;k<=1;k++){
   f(box,k*1.93,1.15,1,1.79,.34,1.7,'#bf6830')
   f(box,k*1.93,1.2,1.86,1.8,.14,.05,'#ffa750')
   const fruit=bunch[(j+k+4)%4]
   for(let a=0;a<4;a++)for(let b=0;b<2;b++)f(ball,k*1.93+(a-1.5)*.41,1.43+rand()*.1,1.13+b*.39,.235,.24,.235,fruit)
   f(ball,k*1.93,1.79,1.28,.26,.235,.26,fruit)
  }
  if(j%3===0)f(plaza,0,4,.1,4.61,1.4,1,'white',0,0,0,shops[1])
  shade(site(s,side,10.9,5,true),s,6,7)
 }
 function limon(s,side,dist){
  const x=site(s,side,dist,2.5),y=ty(s)
  put(cone,x,y+.36,-s,.58,.83,.58,'#b55434',0,pi)
  put(cyl,x,y+.85,-s,.63,.19,.63,'#f0945a')
  put(cyl,x,y+1.42,-s,.16,1.4,.16,wood)
  put(ball,x,y+2.7,-s,1.36,1.15,1.35,'#438a40')
  put(ball,x+.33,y+3.18,-s+.25,.99,.96,1,'#73b440')
  for(let n=0;n<8;n++){
   const a=n*TAU/8
   put(ball,x+1.27*sin(a),y+2.72+sin(a*3)*.42,-s+cos(a)*1.26,.19,.25,.19,'#ffe52a',0,a)
  }
  shade(x,s,3.3,3.2)
 }
 function cypress(s,side,dist,size){
  const x=site(s,side,dist,2.5),y=ty(s)
  put(cyl,x,y+size*.24,-s,.19,size*.8,.19,wood)
  put(ball,x,y+.64*size,-s,.88,size*.58,.92,'#1b7951')
  put(ball,x-.16,y+.87*size,-s,.64,size*.39,.78,'#4da340')
  shade(x,s,3.5,2.7)
 }
 function palm(s,side,dist,h){
  const x=site(s,side,Math.max(dist,13.25),5),y=ty(s)
  put(cone,x+.42,y+h*.46-.5,-s,.33,h+1.3,.33,'#b76b39',0,-.116)
  for(let n=0;n<7;n++){
   const a=n*TAU/7
   put(ball,x+.81+cos(a)*1.27,y+h,-s-sin(a)*1.27,1.8,.23,.6,n%2?'#4ea53d':'#287d48',a,.29)
   put(ball,x+.81+cos(a)*3.11,y+h-.12,-s-sin(a)*3.11,1.46,.196,.53,n%2?'#70bc45':'#3fa451',a,-.47)
  }
  for(let n=0;n<3;n++)put(ball,x+n*.35,y+h-.38,-s+.29,.31,.4,.3,'#d6a537')
  shade(x,s,5,4.8)
 }
 function maple(s,k,dist,size){
  const x=site(s,k,Math.max(dist,8.35+size*.355),size*.45+1),y=ty(s)
  const shades=pick([
    ['#9e2f18','#dd3514','#fa551a','#ff8d1f'],
    ['#ae3a0b','#ef560c','#ff911b','#ffc629'],
    ['#7a2933','#aa1e1b','#d9231d','#ff5227']
  ])
  put(cone,x,y+size*.21,-s,.38,size*.71,.38,'#673628')
  for(let i=0;i<3;i++){
   const a=TAU*i/3
   put(cyl,x+.51*cos(a),y+size*.44,-s+.51*sin(a),.16,size*.37,.16,'#803f22',-a,-.67)
   put(bead,x+size*.104*cos(a),y+size*.62,-s+size*.1*sin(a),size*.202,size*.26,size*.2,shades[i],a)
  }
  put(bead,x,y+.827*size,-s,.226*size,.257*size,.211*size,shades[3],.64)
  for(let j=0;j<12;j++){
   const a=TAU*j/12,l=.68+rand()*.45
   put(bead,x+size*.221*cos(a),y+size*(.64+.17*sin(3*a)),-s+size*.206*sin(a),.133*size*l,.14*size*l,.133*size*l,shades[1+j%3],a)
  }
  for(let j=0;j<6;j++){
   const u=s+rand()*4-2
   put(bead,site(u,k,8.6+rand()*2.3),ty(u)+.004,-u,.28,.064,.22,shades[j%4],rand()*TAU)
  }
  shade(x,s,size*.72,size*.56)
 }
 function spruce(s,k,dist,h,litTree=false){
  const y=ty(s),x=site(s,k,Math.max(dist,8.18+.275*h),h*.28+1)
  put(cyl,x,y+h*.2,-s,.26,h*.56,.26,'#70403b')
  for(let i=0;i<3;i++){
   const r=h*(.266-.04*i),a=y+h*(.385+.236*i)
   put(peak,x,a,-s,r,h*.542,r,['#17465a','#125362','#236a67'][i])
   put(peak,x,a+h*.059,-s,r*.93,h*.473,r*.93,'#eef9ff')
   if(litTree){
    for(let j=0;j<9;j++){
     const turn=TAU*j/9+.26*i
     put(bead,x+cos(turn)*r*1.04,a-.223*h,-s+sin(turn)*r*1.04,.203,.215,.203,[red,'#ffcf4e','#46fff9'][j%3],0,0,0,lantern)
    }
   }
  }
  if(litTree){
   for(let i=0;i<3;i++)put(box,x,y+h*1.147,-s,.3,.94,.32,'#ffdb47',0,i*pi/3,0,lantern)
   for(const c of [-1,1]){
    put(box,x+c*.89,y+.45,-s+.92,1.22,1.37,1.16,c===1?red:mint)
    put(box,x+c*.89,y+.47,-s+.92,.24,1.42,1.2,gold)
    put(box,x+c*.89,y+.48,-s+.92,1.25,.23,1.2,gold)
   }
  }
  shade(x,s,h*.67,h*.61)
 }
 function snowman(s,k,polar=false){
  const x=site(s,k,10.03,2),y=ty(s)
  put(ball,x,y+.82,-s,1.01,1.15,1.08,light)
  put(cyl,x,y+1.58,-s,.76,.24,.76,red)
  put(box,x-k*.71,y+1.26,.35-s,.21,.83,.32,red)
  put(ball,x,y+2.16,-s,.79,.73,.79,'#f7faff')
  if(!polar){
   put(cyl,x,y+2.93,-s,.59,.68,.59,navy)
   put(cyl,x,y+2.71,-s,.89,.13,.89,navy)
   put(cyl,x,y+2.86,-s,.613,.13,.61,red)
  }
  for(let i of [-1,1]){
   if(polar)put(ball,x+i*.56,y+2.65,-s,.28,.31,.27,light)
   put(ball,x+i*.24,y+2.23,.705-s,.096,.126,.081,navy)
   put(ball,x+i*.95,y+.94,-s,.26,.43,.33,light)
  }
  put(ball,x,y+2.03,.8-s,.18,.134,.26,polar?navy:'#fc7612')
  shade(x,s,3.42,2.8)
 }
 function tree(s,k,dist,h,ornaments=false){
  if(autumn)maple(s,k,dist,h)
  else if(alpine)spruce(s,k,dist,h,ornaments)
  else cypress(s,k,dist,h)
 }

 const sunshade=new T.ConeGeometry(1,1,10)
 function parasol(s,side,dist,beach){
  const x=site(s,side,dist,2.5),y=ty(s),c=pick([red,gold,'#0688bd','#ef745a'])
  put(cyl,x,y+1,-s,.07,4,.07,light)
  put(sunshade,x,y+2.8,-s,2.24,1.24,2.24,c)
  put(sunshade,x,y+3,-s,1.61,.93,1.61,light)
  put(sunshade,x,y+3.17,-s,1,.67,1,c)
  if(beach){
   for(let k of [-1,1]){
    put(box,x+k*.84,y+.37,-s,.85,.26,2.42,light,0,0,incline(s))
    put(box,x+k*.84,y+.52,-s,.74,.08,2.3,c,0,0,incline(s))
    put(box,x+k*.84,y+.73,1-s,.7,.28,.48,light)
   }
  }else{
   put(cyl,x,y+1,-s,1.05,.18,1.05,light)
   for(let k of [-1,1]){
    put(box,x,y+.22,k*1.32-s,.74,.71,.63,'#e69042')
    put(box,x,y+.71,k*1.6-s,.8,.94,.12,'#ffc563')
   }
  }
  shade(x,s,5,5)
 }
 function lightpole(s,side){
  const x=site(s,side,8.32,1),y=ty(s)
  put(cyl,x,y+1.85,-s,.08,3.9,.08,navy)
  put(cone,x,y+.36,-s,.24,.75,.24,navy)
  put(cyl,x,y+3.71,-s,.38,.14,.38,navy)
  put(cyl,x,y+4.13,-s,.31,.72,.31,id?'#fff18e':'#fff4be',0,0,0,id?lantern:lit)
  put(sunshade,x,y+4.65,-s,.51,.41,.51,navy)
  shade(x,s,2,1.7)
 }
 function quay(s,side){
  const x=site(s,side,8.05,1)
  put(cyl,x,-.1,-s,.31,5.6,.31,'#925333')
  put(cyl,x,2.66,-s,.32,.18,.32,'#ffeec4')
  put(cyl,x,2.04,-s,.33,.28,.33,light)
  put(oval,x,-1.91,-s,1.7,1,1.7,'#acffff',0,0,0,bright)
 }
 // Ground mesh is split on either side of the road. Terrain ends in a shallow strand.
 const stone=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 function terrain(group,begin,end){
  const p=[],c=[]
  for(let s=begin;s<end&&(id||s<pier);s+=1)for(let k of [-1,1]){
   const strip=(a,b,base,other,hue)=>{
    color.set(hue)
    for(const [t,d,h] of [[s,a,base],[s+1,a,base],[s+1,b,other],[s,a,base],[s+1,b,other],[s,b,other]]){
     p.push(tx(t)+k*(d+spread(t)),ty(t)+h,-t)
     c.push(color.r,color.g,color.b)
    }
   }
   const sand=s>=gardensEnd-9
   if(id){
    const shore=alpine&&sand&&s<pier
    strip(8.48,9.4,-.045,-.045,alpine?'#f0fbff':'#edb26c')
    strip(9.4,9.6,-.03,-.03,alpine?'#b1d7f9':'#9f6050')
    strip(9.6,shore?15:41,-.04,-.04,alpine?'#e7eeff':sand?'#e59346':'#d19271')
    strip(shore?15:41,shore?18:88,-.04,shore?-3:-28,alpine?'#8bb5f6':'#ac5039')
    continue
   }
   strip(8.48,9,-.05,-.05,sand?'#ffe3a1':'#ffdeac')
   strip(9,9.18,-.035,-.035,sand?'#ffe7b1':'#e5b886')
   strip(9.18,sand?28:41,-.035,-.035,sand?'#ffde9d':'#eec68d')
   strip(sand?28:41,sand?46:88,-.035,-28,sand?'#f1c98b':'#74b166')
  }
  if(p.length){
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
   geometry.setAttribute('color',new T.Float32BufferAttribute(c,3))
   group.add(new T.Mesh(geometry,stone))
  }
 }
 // A flatly coloured hull and two individually rigged triangular sails.
 const sail=new T.BufferGeometry()
 sail.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0,1,0,0,0,0,0,1,0,0,0,1,0],3));sail.computeVertexNormals()
 function yacht(x,z,k,angle,c){
  put(dome,x,-2,z,k*3,k*.72,k*1.1,c,angle)
  put(dome,x,-1.58,z,k*3.12,k*.51,k*1.19,light,angle)
  put(oval,x,-1.97,z,k*8.45,1,k*3,'#61e8f2',angle,0,0,bright)
  put(cyl,x,2.36*k-1.3,z,.07,4.82*k,.07,navy)
  put(sail,x+.09,-.68,z,2.31*k,4.15*k,1,c,angle,0,0,bright)
  put(sail,x-.09,-.68,z,1.78*k,3.42*k,1,light,angle+pi,0,0,bright)
  put(box,x+.32,4.54*k-1.3,z,.78*k,.4*k,.057,c)
 }
 const boats=new T.Group()
 if(!id){
  for(let j=0;j<14;j++){
   const s=pier-18+17*j
   yacht(tx(s)+(j%2?1:-1)*(19+rand()*29),-s,1+rand()*1.6,rand()*1.3-.6,pick([gold,red,mint]))
  }
  seal(boats);root.add(boats)
 }
 // A burgundy tram with brass trim waits on the outer station platform.
 function tram(s,k){
  const f=plot(s,k,13.1)
  f(box,0,1.76,-1.5,10.77,2.85,3,red)
  f(box,0,2.34,-1.5,10.84,1.45,3.08,'#f8cc7d')
  f(box,0,3.42,-1.5,11.2,.66,3.39,'#21434f')
  f(box,0,3.66,-1.5,10.71,.49,3.14,mint)
  for(let j=-2;j<=2;j++)f(box,j*2.02,2.3,.11,1.71,1.16,.15,navy)
  for(const n of [-1,1]){
   f(cyl,0,.89,n*.88-1.5,.12,11.56,.12,gold,0,pi*.5)
   f(box,n*5.44,2.26,-1.5,.12,1.05,2.61,navy)
   f(ball,n*5.49,1.12,-1.5,.18,.42,.42,'#ffdc6b',0,0,0,lantern)
   f(ball,n*3.7,.38,-.26,.59,.59,.32,navy)
   f(ball,n*3.7,.38,-.03,.29,.29,.18,gold)
   f(box,n*.71,4.65,-1.6,.13,2.26,.12,navy,0,n*.67)
  }
  f(box,0,5.58,-1.6,2.43,.16,.18,navy)
  shade(site(s,k,13,10,true),s,8,18)
 }
 function station(s,k){
  const f=plot(s,k,10.8)
  f(box,0,6.1,-2.7,13,.47,7.8,navy)
  for(let j=-3;j<=3;j++)f(box,j*1.83,6.41,-2.7,1.74,.36,7.88,mint)
  for(let i of [-1,1]){
   f(cyl,i*4.3,2.1,0,.19,8,.19,navy)
   f(cyl,i*4.3,1.27,0,.35,4.34,.35,wood)
   f(box,i*3.6,5.1,0,.19,2.67,.21,navy,0,i*.59)
   f(ball,i*2.45,5.43,.46,.28,.44,.28,'#ffe171',0,0,0,lantern)
  }
 }
 function block(a,group){
  seed=(326514+id*8319+a*7919)>>>0
  terrain(group,a,a+64)
  for(let s=a;s<a+64;s++)for(const k of [-1,1]){
   const j=s+(k===1?4:0)
   if(s>=pier){
    if(!id){
     if(s%8===0&&s<len+24)quay(s,k)
    }else if(autumn){
     if(j%13===0){
      station(s,k)
      if(k>0)tram(s,k)
      else house(s,k,16,2,10)
     }
     if(j%64===0)bellTower(s,k)
    }else{
     if(j%18===0)spruce(s,k,12,9+rand()*3,true)
     if(j%14===0)spruce(s,k,19,10+rand()*6)
     if((j+9)%18===0)snowman(s,k)
    }
    continue
   }
   if(j%24===0&&s<gardensEnd-7&&s>=2)lightpole(s,k)
   if(s<plazaEnd){
    if(j%16===0)store(s,k,false)
    if((j+8)%16===0){
     if(id)tree(s,k,10.1,6.36+rand()*2.11,true)
     else if(j%32===8)limon(s,k,9.5)
     else cypress(s,k,9.3,4.85)
    }
    if(j%28===0)house(s,k,25,2,16,true)
   }else if(s<marketEnd){
    if(alpine){
     if(j%9===0)spruce(s,k,11.2,6+rand()*5,j%36===0)
     if(j%5===0)spruce(s,k,17+rand()*12,8+rand()*13)
     if(j%36===18)house(s,k,15.4,2,10)
     if(j%63===5)snowman(s,k)
    }else{
     if(j%13===0){
      if((j===78&&k===-1)||(j===312&&k===1)||j===455)bellTower(s,k)
      else house(s,k,autumn?14.25:12.6,2+Math.floor(rand()*3),9.1)
     }
     if((j+6)%13===0){
      if(!id&&j%26===7)limon(s,k,9.65)
      else tree(s,k,9.85,5+rand()*4)
     }
     if(j%24===0)house(s,k,25,3+Math.floor(rand()*3),15,true)
    }
   }else if(s<fairEnd){
    if(j%10===0)stall(s,k,Math.floor(j/10))
    if(alpine&&j%20===5)snowman(s,k,true)
    if(j%21===0)house(s,k,19,2+Math.floor(rand()*2),12.8)
    if(j%21===10){
     if(id)tree(s,k,14.1,8+rand()*2,alpine)
     else palm(s,k,15.3,7+rand()*2)
    }
   }else if(s<gardensEnd){
    if(id){
     if(j%18===0){
      if(autumn&&j%90===(k===1?0:36))bellTower(s,k)
      else house(s,k,14.6,alpine?2:3,11)
     }
     if(j%18===9)tree(s,k,11,6+rand()*3)
     if(alpine&&j%36===0)snowman(s,k)
     if(j%21===0)tree(s,k,23,11+rand()*5)
    }else{
     if(j%24===0)store(s,k,true)
     if((j+11)%24===0)palm(s,k,12.7,6+rand()*2)
     if(j%9===0)parasol(s,k,10.24,false)
    }
   }else if(autumn){
    if(j%10===0)maple(s,k,11,7+rand()*4)
    if(j%12===0)maple(s,k,19+rand()*3,11+rand()*4)
    if(j%20===5)lightpole(s,k)
   }else if(alpine){
    if(j%17===0)spruce(s,k,11.43,5+rand()*3)
    if(j%34===8)snowman(s,k)
    if(j%34===16)lightpole(s,k)
    if(j%29===0){
     const x=site(s,k,15.3,2),y=ty(s)
     for(let n=-1;n<=1;n++){
      const h=1.2+rand()*2.4
      put(peak,x+.64*n,y+h*.19,-s+.78*n,.79,h,.71,n===0?'#63dde8':'#94e1ff',0,n*.28)
     }
    }
   }else{
    if(j%17===0)palm(s,k,13+rand()*3,5+rand()*3)
    if(j%9===0)parasol(s,k,16+rand()*7,true)
   }
  }
  seal(group)
 }
 // Queue districts as they approach. A restart can reuse every built block.
 for(let a=-64;a<len+48;a+=64){
  const group=new T.Group()
  root.add(group);layers.push([a,group])
 }
 return function update(s,t,dt){
  for(const [start,layer] of layers){
   layer.visible=s>start-153&&s<start+88
   if(!layer.visible)continue
   if(!layer.children.length)block(start,layer)
   for(const child of layer.children)if(child.isInstancedMesh){
    const list=child.userData.lod
    let near=0,far=list.length
    while(near<far){const mid=(near+far)>>1; if(list[mid]<s)near=mid+1;else far=mid}
    child.count=near
   }
  }
  const y=ty(s)
  vista.position.set(tx(s)*.51,y,-s)
  if(gust)gust(s,t)
  else fly(s,t)
  boats.visible=s>pier-170;boats.position.y=Math.sin(t*1.3)*.17
  air.material.uniforms.clock.value=t
 }
}


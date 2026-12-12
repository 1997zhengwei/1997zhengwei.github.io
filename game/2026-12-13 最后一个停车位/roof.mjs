import * as T from 'three'

// Rooftop club, late Saturday. Units are metres. Nothing inside the playable slab.
export function makeRoof(scene) {
  const tau = Math.PI * 2, {sin, cos, PI} = Math
  let state = 7557
  function roll() {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  const choice = values => values[Math.floor(roll()*values.length)]
  const midnight = 0x211938, iris = 0x4b4579, pearly = 0xd7cae7
  const sherbet = 0xffb455, poppy = 0xff406c, flash = 0xfff7db, lime = 0x8effed
  const brand = [0xff5392,0xffb056,0x92f9ff,0xd996ff]
  function canvasMap(w,h,painter) {
    const pad = document.createElement('canvas')
    pad.width=w
    pad.height=h
    painter(pad.getContext('2d'),w,h)
    const map=new T.CanvasTexture(pad)
    map.colorSpace=T.SRGBColorSpace
    return map
  }

  // Painted in cylindrical coordinates. The negative Z axis faces the last strip
  // of sunset. The feathered coral cloud edges are strips of translucent ink.
  const evening = canvasMap(3072,1024,(g,w,h)=>{
    const dusk=g.createLinearGradient(0,0,0,h)
    for(const [v,tone] of [[0,'#252458'],[.2,'#574794'],[.31,'#a16ee9'],
      [.39,'#ff97c6'],[.448,'#ffab8c'],[.49,'#ffdc87'],[.53,'#eb877e'],
      [.58,'#9c69ad'],[.68,'#4f4183'],[1,'#211c47']]) dusk.addColorStop(v,tone)
    g.fillStyle=dusk
    g.fillRect(0,0,w,h)
    const u=w*(.5-.293/tau), v=h*.469
    const light=g.createRadialGradient(u,v,33,u,v,230)
    light.addColorStop(0,'#ffd370')
    light.addColorStop(.42,'#ff8f6430')
    light.addColorStop(1,'#fc859900')
    g.fillStyle=light
    g.fillRect(u-232,v-232,464,464)
    g.fillStyle='#fffaaf'
    g.beginPath()
    g.arc(u,v,36,0,tau)
    g.fill()
    for(let j=0;j<6;j++) {
      g.fillStyle='#ffcb76'
      g.fillRect(u-37,v+j*5+6,74,.8+j*.4)
    }
    for(let i=0;i<680;i++){
      g.fillStyle='#fff4d2'
      const x=roll()*w,y=roll()*400
      const s=.5+roll()*1.2
      g.fillRect(x,y,s,s)
      if(roll()>.96) {
        g.fillRect(x-3,y,7,1)
        g.fillRect(x,y-3,1,7)
      }
    }
    const ribbons=[]
    for(let n=0;n<82;n++){
      let x=roll()*w,y=roll()*206+285
      if(Math.abs(u-x)<150&&Math.abs(v-y)<50)continue
      ribbons.push([x,y,22+roll()*150,3+roll()*14])
    }
    ribbons.push([u-91,v-9,90,6],[u+80,v-25,78,8],[u+56,v+13,82,3])
    for(const [x,y,l,r] of ribbons){
      g.globalAlpha=.72
      const pale=y>414?'#ffd494':'#ffc3bf', dark=y>414?'#ff9077':'#e986b9'
      for(let j=0;j<4;j++){
        const dx=x+(roll()-.5)*l*.63, dy=y+roll()*r, rad=r*(1-j*.14)
        for(let k=-1;k<=1;k++){
          if(dx+k*w<-l||dx+k*w>w+l)continue
          g.beginPath()
          g.ellipse(dx+k*w,dy,l*.45,rad,-.027,0,tau)
          g.fillStyle=pale
          g.fill()
          g.beginPath()
          g.ellipse(dx+k*w-1,dy-rad*.19,l*.45,rad*.85,-.028,0,tau)
          g.fillStyle=dark
          g.fill()
        }
      }
      g.fillStyle=pale
      g.fillRect(x-l*.5,y+r,l,1.4)
    }
  })
  evening.wrapS=T.RepeatWrapping
  const dome=new T.Mesh(new T.SphereGeometry(1,48,28),new T.ShaderMaterial({
    uniforms:{ink:{value:evening}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 sky;
      void main(){
        sky=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*sky,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      uniform sampler2D ink;
      varying vec3 sky;
      void main(){
        vec3 ray=normalize(sky);
        vec2 uv=vec2(.5+atan(ray.x,-ray.z)*.15915494,.5+asin(ray.y)*.47746483);
        gl_FragColor=texture2D(ink,uv);
        #include <colorspace_fragment>
      }`
  }))
  dome.frustumCulled=false
  dome.renderOrder=100
  const skyline=new T.Group()
  skyline.add(dome)
  scene.add(skyline)

  // Build static faces into just a few buffers. Small parts receive a darker
  // underside and plum spill even with a plain hemisphere light.
  const clay=new T.MeshLambertMaterial({vertexColors:true})
  const flat=new T.MeshBasicMaterial({vertexColors:true,fog:false})
  const led=new T.MeshBasicMaterial({vertexColors:true,fog:false})
  const block=new T.BoxGeometry()
  const pipe=new T.CylinderGeometry(1,1,1,12)
  const disc=new T.CircleGeometry(1,18)
  const bell=new T.CylinderGeometry(.6,1,1,16)
  const cap=new T.ConeGeometry(1,1,8)
  const pixel=new T.Color()
  const scratch=new T.Vector3(), pose=new T.Matrix4(), euler=new T.Euler()
  const normalMatrix=new T.Matrix3(), dilate=new T.Vector3()
  function model() {
    const pools=new Map()
    function ink(shape,paint,mat,x,y,z,sx,sy,sz,yaw=0,tilt=0,pitch=0) {
      if(!pools.has(mat))pools.set(mat,{pos:[],nrm:[],rgb:[],tri:[]})
      const {pos,nrm,rgb,tri}=pools.get(mat)
      const offset=pos.length/3
      const P=shape.attributes.position, N=shape.attributes.normal
      pose.makeRotationFromEuler(euler.set(pitch,yaw,tilt,'YXZ'))
      pose.scale(dilate.set(sx,sy,sz))
      pose.setPosition(x,y,z)
      normalMatrix.getNormalMatrix(pose)
      pixel.set(paint)
      for(let i=0;i<P.count;i++) {
        scratch.fromBufferAttribute(P,i).applyMatrix4(pose)
        pos.push(scratch.x,scratch.y,scratch.z)
        if(mat===clay) {
          scratch.fromBufferAttribute(N,i).applyNormalMatrix(normalMatrix)
          nrm.push(scratch.x,scratch.y,scratch.z)
        }
        rgb.push(pixel.r,pixel.g,pixel.b)
      }
      if(shape.index)for(let i=0;i<shape.index.count;i++)tri.push(offset+shape.index.getX(i))
      else for(let i=0;i<P.count;i++)tri.push(offset+i)
    }
    function bar(paint,x,y,z,w,h,d,mat=clay,yaw=0,tilt=0,pitch=0) {
      ink(block,paint,mat,x,y,z,w,h,d,yaw,tilt,pitch)
    }
    function compile(target) {
      for(const [material,{pos,nrm,rgb,tri}] of pools) {
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
        geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
        if(nrm.length)geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3))
        geo.setIndex(tri)
        geo.computeBoundingSphere()
        target.add(new T.Mesh(geo,material))
      }
      pools.clear()
    }
    return {ink,bar,compile}
  }
  const {bar,ink,compile}=model()

  const halo=canvasMap(64,64,g=>{
    const shine=g.createRadialGradient(32,32,0,32,32,32)
    shine.addColorStop(0,'rgba(255,255,230,.82)')
    shine.addColorStop(.33,'rgba(255,248,242,.27)')
    shine.addColorStop(1,'rgba(255,255,255,0)')
    g.fillStyle=shine
    g.fillRect(0,0,64,64)
  })
  const sheen=new T.MeshBasicMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false,
    transparent:true,fog:false,side:T.DoubleSide})
  const lights=[]
  function flare(x,y,z,w,h,tint,angle=0,tilt=0) {
    lights.push({x,y,z,w,h,tint,angle,tilt})
  }
  // Below the playing surface, only the roof lip and parking deck are visible.
  bar(midnight,0,-17.1,0,33,34,47)
  bar(iris,0,-.28,0,33.44,.48,47.44)
  bar(0x28224a,0,-.09,0,32.93,.11,46.9)
  const violet=0x76639f
  function parapet(horiz,sign,n) {
    const axis=horiz?0:PI/2
    function stave(offset,y,pad,w,h,d,tint,paint) {
      const x=horiz?offset:sign*(16+pad)
      const z=horiz?sign*(23+pad):offset
      bar(tint,x,y,z,w,h,d,paint,axis)
    }
    const span=horiz?32.4:46.4, unit=span/n
    stave(0,.045,.23,span,.17,.45,violet)
    stave(0,.222,.21,span,.17,.18,0x342653)
    stave(0,.418,.225,span,.145,.19,pearly)
    stave(0,-.39,.73,span+1,.11,.05,0xf48589,flat)
    for(let i=0;i<n;i++){
      const pos=(i+.5)*unit-span*.5
      const accent=i%4<2?0xf87598:0xaa97ff
      stave(pos,.427,.119,unit-.12,.069,.024,accent,led)
      stave(pos,.504,.213,unit-.12,.043,.147,accent,led)
      stave(pos,.218,.115,unit-.13,.039,.052,0xaf87ae)
      const c=pos-unit*.5
      stave(c,.244,.224,.186,.55,.359,0x524373)
      stave(c,.533,.224,.225,.085,.401,0xffded1)
      if(i%2===0){
        stave(c,.578,.224,.167,.04,.29,flash,led)
        flare(horiz?c:sign*16.19,.603,horiz?sign*23.18:c,.91,.9,accent,axis,-PI*.5)
      }
    }
  }
  for(const m of [-1,1]){
    parapet(true,m,16)
    parapet(false,m,24)
  }

  for(let i=0;i<4;i++){
    const y=-2-i*4.64
    for(let k=-4;k<=4;k++){
      bar(0x41345b,k*3.52,y,23.532,3.12,2.79,.09)
      bar(0x241c3f,k*3.52,y+.12,23.594,2.96,2.13,.07)
      bar(i%2?0xee607d:0xc88cd4,k*3.52,y+1.08,23.661,2.24,.13,.082,led)
    }
  }
  // Painted silhouettes beyond the nearer terraces. Leave a notch around the setting sun.
  const horizon=model()
  const pane=new T.PlaneGeometry()
  const spectra=[0x875896,0xa8689c,0xd57c9f,0x735ba1,0xc580ab,0x9868aa]
  for(let tier=0;tier<2;tier++) {
    const count=tier?60:49, r=tier?61:82
    for(let i=0;i<count;i++) {
      const a=i*tau/count, x=sin(a)*r,z=-cos(a)*r
      const cut=1-Math.exp(-Math.pow((a-tau+.29)*5,2))
      const h=(roll()*13+(tier?-4:1))*cut-2.8
      const width=r*tau/count*(.65+roll()*.64)
      const tint=choice(tier?[0x635189,0x9f5fa2,0x725094]:spectra)
      horizon.bar(tint,x,h-21,z,width,42,6,flat,-a)
      if(i%2===0)horizon.bar(tint,x,h+.7,z,width*.8,1.5,4,flat,-a)
      if(i%4===2) {
        horizon.bar(tint,x,h+1.5,z,.22,4.5,.22,flat)
        horizon.bar(poppy,x,h+3.73,z,.28,.28,.28,flat)
      }
      if(!tier&&i%2)continue
      for(let j=0;j<19;j++) {
        const off=(roll()-.5)*width*.82, tall=h-1-1.76*Math.floor(roll()*12)
        horizon.ink(pane,choice([0xf397ba,0xfece9c,0xcf8bbd]),flat,x+cos(a)*off-sin(a)*3.07,tall,
          z+sin(a)*off+cos(a)*3.07,.41,.47,1,-a)
      }
    }
  }
  // View from directly above the parapet: little ribbons of traffic, pinstriped
  // side streets, roof ducts and a courtyard several floors below.
  bar(0x242044,0,-19,0,210,.5,218,flat)
  for(const s of [-1,1]) {
    for(let j=-10;j<=10;j++) {
      bar(0xaf87bf,j*4,-18.697,s*29,2,.04,.089,flat)
      bar(0xa680b6,s*21,-18.699,j*4,.089,.04,2,flat)
      if(j%3===0||Math.abs(j)>9||(Math.abs(j)===7&&s<0))continue
      const along=choice([-1,1])*1.55
      const tint=choice([0x9d668f,0x6269a2,0x484673,0xf38081,0xd9bad1])
      const p=j*3.71, q=21*s+along, r=29*s+along
      bar(tint,q,-18.37,p,1.25,.71,2.45,flat)
      bar(tint,p,-18.385,r,2.45,.68,1.2,flat)
      bar(0x312859,q,-17.93,p,.95,.26,1.31,flat)
      bar(0x312859,p,-17.93,r,1.37,.26,.93,flat)
      bar(flash,q,-18.144,p+1.21,1.16,.19,.233,flat)
      bar(poppy,p+1.21,-18.149,r,.2,.21,1.08,flat)
    }
  }

  function tank(x,y,z) {
    for(const ex of [-1,1])for(const ez of [-1,1])
      bar(midnight,x+ex*1.28,y+.94,z+ez*1.28,.18,2,.18)
    bar(iris,x,y+1.97,z,3.83,.31,3.83)
    ink(pipe,0xc68383,clay,x,y+3.4,z,1.58,2.58,1.58)
    for(const k of [-1,0,1])ink(pipe,midnight,clay,x,y+3.33+k*1.04,z,1.631,.078,1.631)
    ink(cap,0x524976,clay,x,y+5.11,z,1.97,1.36,1.97)
    for(const ex of [-1,1])bar(0x725580,x+ex*.47,y+2.45,z+1.72,.061,5.2,.06)
    for(let j=0;j<11;j++)bar(0xfeaf91,x,y+.35+j*.43,z+1.76,.98,.062,.072)
  }
  function tower(x,y,z) {
    bar(midnight,x,y+.48,z,2.05,.91,1.65)
    bar(pearly,x,y+3.73,z,.155,7.1,.155)
    bar(poppy,x,y+5.5,z,.17,2,.17,flat)
    for(const q of [-1,1]){
      bar(0xdf7e98,x+q*.78,y+2.54,z,.105,5.31,.11,clay,0,.31*q)
      bar(iris,x,y+4.6+q*.47,z,2.7,.098,.098)
    }
    bar(flash,x,y+7.34,z,.24,.21,.24,led)
    flare(x,y+7.34,z,2.51,2.51,poppy)
  }
  function highrise(x,h,z,w,d,roofCode) {
    const paint=choice([0x524271,0x7c4f87,0x67507f,0x674877])
    bar(paint,x,h-13,z,w,26,d)
    bar(0x9a699b,x,h,z,w+.22,.33,d+.19)
    for(let j=0;j<4;j++) {
      const dx=x+choice([-1,1])*w*.246,dz=z+d*(j-1.5)*.18
      bar(iris,dx,h+.51,dz,2.35,.96,1.47)
      ink(pipe,midnight,clay,dx,h+1.035,dz,.541,.101,.541)
    }
    if(roofCode===1)tank(x,h,z)
    if(roofCode===2)tower(x-1,h,z)
    // The front and side walls that face the avenue.
    const side=x>0?-1:1,front=z<0?1:-1
    for(let row=0;row<7;row++) {
      const y=h-1.52-2.33*row
      for(const k of [-2,-1,0,1,2]) {
        const paint=roll()>.61?choice([0xffdd99,0xffb68a,0xcf90e4]):choice([0x473767,0x3a3258,0x47325d])
        ink(pane,paint,flat,x+k*w*.177,y,z+front*(d*.5+.048),w*.13,.99,1,front===1?0:PI)
        ink(pane,paint,flat,x+side*(w*.5+.045),y,z+k*d*.177,d*.126,.98,1,side*PI*.5)
      }
    }
  }
  for(const sign of [-1,1]) {
    for(let i=-2;i<=2;i++) {
      highrise(32*sign,roll()*14-9,i*13,11,11,Math.abs(i))
    }
    for(const dx of [7.1,21.4])highrise(dx*sign,-9+roll()*3,39,12.6,10,1)
  }
  highrise(-31,1,-41,10,11,1)
  highrise(-21,-2,-47,9,9,2)
  highrise(29,2,-42,12,10,1)
  highrise(17,5,-42,8,12,2)
  highrise(4,-4,-41,10.5,8,1)

  // A smiling orange cassette marquee and a stack of glowing shop floors.
  const paper=new T.PlaneGeometry()
  function poster(x,y,z,w,h,angle,sketch) {
    const texture=canvasMap(512,256,sketch)
    const bill=new T.Mesh(paper,new T.MeshBasicMaterial({map:texture,fog:false}))
    bill.position.set(x,y,z)
    bill.rotation.y=angle
    bill.scale.set(w,h,1)
    scene.add(bill)
  }
  function cassette(g) {
    g.fillStyle='#532957'
    g.fillRect(0,0,512,256)
    function frame(x,y,w,h,tone) {
      g.strokeStyle=tone
      g.lineWidth=11
      g.beginPath()
      g.roundRect(x,y,w,h,25)
      g.stroke()
    }
    frame(8,8,496,240,'#ff87be')
    frame(37,40,438,170,'#ffcb74')
    g.fillStyle='#ff7279'
    g.beginPath()
    g.roundRect(67,65,378,121,62)
    g.fill()
    for(let j=0;j<2;j++){
      const x=135+j*242
      g.fillStyle='#512a68'
      g.beginPath()
      g.arc(x,125,46,0,tau)
      g.fill()
      for(let i=0;i<6;i++) {
        g.fillStyle='#ffdf96'
        g.beginPath()
        g.arc(x+cos(i*tau/6)*31,125+sin(i*tau/6)*31,7,0,tau)
        g.fill()
      }
    }
    g.strokeStyle='#fffb9c'
    g.lineCap='round'
    g.lineJoin='round'
    g.beginPath()
    g.moveTo(205,129)
    for(const p of [[224,129],[240,99],[261,152],[280,115],[288,129],[303,129]])g.lineTo(...p)
    g.stroke()
  }
  function mall(x,z,h,side){
    const pink=0xdf567b
    bar(0xaa4879,x,h-14,z,10.7,28,8)
    bar(pearly,x,h+.09,z,11.48,.34,8.36)
    for(let n=0;n<6;n++) {
      const y=h-1.2-n*2.8
      bar(0x463077,x,y,z+4.034,10.54,1.8,.32)
      for(let p=-3;p<=3;p++){
        bar(n%2?0xff986c:0xd57abb,x+p*1.42,y,z+4.217,1.22,1.47,.04,flat)
        bar(0x5a377a,x+p*1.42,y+.27,z+4.24,1.41,.071,.043)
      }
      bar(0xede0db,x,y-.95,z+.28,11.15,.39,8.68)
      bar(pink,x,y-1.22,z+.28,11.09,.19,8.76)
      bar(0xffb6bd,x,y-.96,z+4.643,10.99,.115,.067,flat)
    }
    for(const k of [-1,1])bar(iris,x+k*3.24,h+1.46,z+2.9,.22,3,.18)
    bar(midnight,x,h+2.56,z+3.44,9.4,4.82,.48)
    poster(x,h+2.56,z+3.695,9.17,4.62,0,cassette)
    bar(pearly,x+side*4.8,h-2.43,z+4.969,1.23,7.4,1.07)
    for(let n=0;n<9;n++)bar(n%3?0xff4677:0xffd081,x+side*4.8,h+.91-n*.82,z+5.51,1.11,.63,.09,led)
  }
  mall(-19.64,-37.89,1.35,1)
  mall(11.4,-38.19,-2,-1)

  // Gondolas hang below independent pivots. Rim and frame rotate; the cabins
  // stay upright with only a little swing from their hangers.
  const wheel=new T.Group(), rim=new T.Group()
  wheel.add(rim)
  skyline.add(wheel)
  const wx=-4.1,wy=4.6,wz=-48,R=6.8
  wheel.position.set(wx,wy,wz)
  wheel.rotation.y=-.16
  bar(iris,wx,-10.3,wz,14.97,13,9.5)
  bar(poppy,wx,-3.77,wz,14.64,.39,9.6,flat)
  for(const k of [-1,1]){
    bar(poppy,wx+k*2.76,.48,wz+.48,.31,10.08,.46,clay,0,k*.55)
    bar(0xffddbd,wx+k*1.98,.64,wz+.75,.14,9.42,.22,flat,0,k*.421)
  }
  const ride=model(),nCabins=16
  for(const k of [-1,1]) {
    ride.ink(new T.TorusGeometry(R,.096,5,72),0xff8458,flat,0,0,k*.32,1,1,1)
    ride.ink(new T.TorusGeometry(R-.61,.069,5,72),0xfff9bd,led,0,0,k*.32,1,1,1)
  }

  const gondola=model()
  gondola.bar(0x532859,0,-.54,.84,1.16,1.02,.97,flat)
  gondola.bar(0xffffff,0,-.26,.84,1.27,.183,1.034,flat)
  gondola.bar(0xfff1f5,0,-1.02,.84,1.16,.389,.97,flat)
  for(const ex of [-1,1])gondola.bar(0xfffce1,ex*.25,-.58,1.339,.39,.393,.058,flat)
  const cabinShell=new T.Group()
  gondola.compile(cabinShell)
  const gondolas=new T.InstancedMesh(cabinShell.children[0].geometry,flat,nCabins)
  gondolas.instanceMatrix.setUsage(T.DynamicDrawUsage)
  gondolas.frustumCulled=false
  rim.add(gondolas)
  for(let n=0;n<nCabins;n++){
    const theta=tau*n/nCabins
    ride.bar(0xffaf82,cos(theta)*R*.5,sin(theta)*R*.5,0,R,.053,.072,flat,0,theta)
    ride.bar(0xffa56d,cos(theta)*R,sin(theta)*R,0,.145,.142,1.62,flat)
    gondolas.setColorAt(n,pixel.set([0xff8caa,0xffc86e,0x8bf2ff,0xf7b6ff][n%4]))
  }
  ride.ink(disc,0xff7e6f,flat,0,0,.79,1.42,1.42,1)
  ride.ink(disc,0xffe2a7,led,0,0,.82,1.12,1.12,1)
  for(let i=0;i<5;i++){
    const alpha=i*tau/5+.32
    ride.bar(0xff527a,cos(alpha)*.41,sin(alpha)*.41,.87,.94,.22,.062,flat,0,alpha)
  }
  ride.compile(rim)

  // A compact speaker stack and a DJ booth sitting on a separate terrace.
  const dz=-34.42,dx=-7.84
  bar(0x302548,dx,-10.4,dz,12.92,20.31,4.62)
  for(let j=0;j<4;j++){
    const y=-2.7-4.96*j
    bar(0x584275,dx,y,dz+2.334,12.82,3.68,.22)
    for(let i=0;i<8;i++){
      const x=dx-5.43+i*1.55
      bar(0x21183f,x,y,dz+2.5,1.39,2.91,.23)
      bar(0x99619f,x,y+1.08,dz+2.685,.87,.42,.17,flat)
    }
    bar(0x936287,dx,y-1.77,dz+2.5,12.89,.41,.42)
  }
  bar(0x544673,dx,-.23,dz,12.95,.39,4.64)
  bar(0x30305d,dx,.05,dz,12.42,.42,4.42)
  bar(poppy,dx,.213,dz+2.22,12.49,.092,.063,led)
  bar(0x2a1847,dx,1.43,dz-1.41,9.4,2.73,.37)
  bar(0x5d2e6c,dx,1.43,dz-1.19,9.1,2.36,.16)
  bar(0xf5578c,dx,2.78,dz-1.16,9.48,.094,.19,led)
  bar(0x20153b,dx,.71,dz+.5,4.11,1.18,1.88)
  bar(0xf66991,dx,1.31,dz+.5,4.18,.11,1.96,led)
  for(const k of [-1,1]){
    const sx=dx+5.18*k
    bar(0x19132c,sx,1.56,dz+.92,1.59,2.68,1.58)
    bar(0x3f305c,sx,1.56,dz+1.73,1.45,2.58,.121)
    for(let i=0;i<=1;i++) {
      const sy=1+i*1.24
      const radius=.59-.079*i
      ink(disc,i?poppy:lime,led,sx,sy,dz+1.811,radius,radius,1)
      ink(disc,midnight,flat,sx,sy,dz+1.819,radius-.076,radius-.076,1)
      ink(disc,iris,flat,sx,sy,dz+1.83,radius*.67,radius*.67,1)
      ink(disc,0xffab77,led,sx,sy,dz+1.85,radius*.35,radius*.35,1)
    }
    bar(iris,sx,1.8,dz-1,.33,3.7,.31)
    bar(0xfca470,sx,1.8,dz-.83,.119,3.63,.055,flat)
    for(let n=0;n<3;n++) {
      const u=dx+k*(1.8+n*1.45)
      ink(pipe,midnight,clay,u,3.46,dz-.53,.337,.69,.337,0,0,PI*.39)
      ink(disc,n===1?lime:sherbet,led,u,3.58,dz-.172,.286,.286,1)
      flare(u,3.58,dz-.12,2.97,2.94,n===1?0x44eeff:poppy)
    }
    for(let i=0;i<2;i++) {
      const x=dx+k*(1.15+i*.43)
      ink(pipe,midnight,clay,x,1.42,dz+.8,.287,.12,.287)
      ink(pipe,lime,led,x,1.51,dz+.8,.125,.057,.125)
    }
  }
  bar(iris,dx,3.64,dz-1.08,10.74,.29,.41)
  bar(0xffad80,dx,3.738,dz-.854,10.77,.079,.09,flat)
  for(let n=0;n<8;n++){
    bar(brand[n%4],dx-1.696+n*.486,.756,dz+1.46,.26,.42,.06,led)
  }
  // Cat DJ with studio headphones.
  bar(0xef6180,dx,1.43,dz-.16,.84,.68,.63)
  bar(0xffc977,dx,2.01,dz-.16,1.21,.87,.78)
  for(const k of [-1,1]){
    ink(cap,0xffc977,clay,dx+k*.37,2.54,dz-.16,.239,.515,.249)
    bar(midnight,dx+k*.24,2.12,dz+.24,.13,.17,.085,flat)
    bar(midnight,dx+k*.642,2.11,dz-.16,.201,.56,.91)
    bar(lime,dx+k*.644,2.11,dz+.318,.15,.29,.08,led)
    bar(0xffc977,dx+k*.548,1.49,dz+.22,.28,.45,.32,clay,0,.45*k)
  }
  bar(poppy,dx,1.96,dz+.245,.141,.077,.069,flat)
  const meters=new T.InstancedMesh(block,new T.MeshBasicMaterial(),25)
  meters.frustumCulled=false
  for(let i=0;i<25;i++)meters.setColorAt(i,pixel.set(brand[Math.floor(i/3)%4]))
  meters.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(meters)
  compile(scene)
  horizon.compile(skyline)
  const highlights=new T.InstancedMesh(paper,sheen,lights.length)
  lights.forEach(({x,y,z,w,h,tint,angle,tilt},i)=>{
    pose.makeRotationFromEuler(euler.set(tilt,angle,0,'YXZ'))
    pose.setPosition(x,y,z)
    pose.scale(dilate.set(w,h,1))
    highlights.setMatrixAt(i,pose)
    highlights.setColorAt(i,pixel.set(tint))
  })
  scene.add(highlights)

  function spin(time,beat,home=true) {
    skyline.visible=home
    rim.rotation.z=.083*time
    if(home) {
      for(let n=0;n<nCabins;n++){
        const a=n*tau/nCabins
        pose.makeRotationZ(-rim.rotation.z+.036*sin(1.66*time+.8*n))
        pose.setPosition(R*cos(a),R*sin(a),0)
        gondolas.setMatrixAt(n,pose)
      }
      gondolas.instanceMatrix.needsUpdate=true
    }
    const pulse=Math.max(0,Math.min(1,beat))
    led.color.setScalar(.54+pulse*.64)
    sheen.opacity=.38+.46*pulse
    for(let i=0;i<25;i++){
      const level=.22+.74*pulse+.75*(.5+.5*sin(time*5+i*.55))+.47*(.5+.5*sin(i*3.56+time*7))
      pose.makeScale(.245,level,.13)
      pose.setPosition(dx-4.08+i*.34,.348+level*.5,dz-1.02)
      meters.setMatrixAt(i,pose)
    }
    meters.instanceMatrix.needsUpdate=true
  }
  spin(0,.5)
  return spin
}

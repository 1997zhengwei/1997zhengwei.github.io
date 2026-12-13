import * as T from 'three'

// The transit frame follows distance down the track, independent of the racer.
export function cosmos(scene){
 const orbit=new T.Group()
 scene.add(orbit)
 let index=16245075
 function rnd(){
   index=(Math.imul(index,134775813)+1)>>>0
   return index/4294967296
 }
 const pixels=new Uint8Array(256*256*4)
 for(let i=0;i<pixels.length;i++)pixels[i]=rnd()*256
 const source=new T.DataTexture(pixels,256,256,T.RGBAFormat)
 source.wrapS=source.wrapT=T.RepeatWrapping
 source.magFilter=T.LinearFilter
 source.minFilter=T.LinearMipmapLinearFilter
 source.generateMipmaps=true;source.needsUpdate=true
 const region={value:0},clock={value:0},matte={value:source}
 const common=`
   uniform sampler2D seeds;
   uniform float sec;
   uniform float region;
   vec2 dust(vec2 p){
     mat2 twirl=mat2(1.46,1.63,-1.63,1.46);
     vec2 a=.52*texture2D(seeds,p).rg;
     p=twirl*p;
     a+=.267*texture2D(seeds,p).ba;
     p=twirl*p;
     a+=.14*texture2D(seeds,p).rg;
     p=twirl*p;
     return a+.073*texture2D(seeds,p).ba;
   }
 `
 function shade(code,extra={},settings={}){
   return new T.ShaderMaterial({
     uniforms:{seeds:matte,sec:clock,region,...extra},
     vertexShader:`
       varying vec3 p;
       void main(){
         p=position;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       }`,
     fragmentShader:common+'varying vec3 p;\n'+code,
     ...settings
   })
 }
 const galaxy=new T.Mesh(new T.PlaneGeometry(2820,2660),shade(`
    void main(){
      vec2 ray=p.xy/570.;
      float v=ray.y-.22*ray.x+.139-.17*sin(4.1*ray.x);
      vec2 bend=dust(ray*.018+vec2(.006,-.001));
      vec2 cloud=dust(ray*.067+.034*bend+vec2(.1,.13));
      float w=v+(.5-bend.x)*.59+(.5-cloud.y)*.23;
      float fold=exp(-abs(w)*5.2);
      float embers=smoothstep(.23,.9,bend.y*.63+cloud.x*.37);
      float billow=fold*(.38+1.56*embers);
      float flank=exp(-abs(w+.4)*3.5)*(.33+.68*bend.x);
      vec3 base=vec3(.006,.003,.033)+vec3(.005,.006,.063)*bend.x;
      vec3 plume=mix(vec3(.038,.06,.56),vec3(.62,.014,.49),
                      smoothstep(.2,.88,.48+.23*sin(ray.x*8.4)+bend.y-.5));
      vec3 c=base+plume*billow*.72;
      c+=vec3(.038,.009,.104)*exp(-abs(w-.087)*7.)*cloud.y;
      c+=vec3(.004,.214,.61)*pow(flank,2.4);
      float filament=exp(-abs(w+.067)*31.);
      c+=vec3(.93,.18,.55)*filament*pow(embers,2.4);
      c*=.63+.45*cloud.x;
      if(region==1.)c=vec3(c.g*.56,c.b*.82,c.r*.45+c.b*.64);
      if(region==2.)c=vec3(c.r*1.22+c.b*.64,c.g+c.b*.12,c.b*.43);
      if(region>=3.){
       float h=region*.87;
       c=c*.53+c.brg*(.55+.45*cos(h+vec3(0.,2.,4.)));
       if(region==4.||region==6.||region==11.) c=c.bgr*vec3(1.15,1.05,.64);
       if(region==8.) c*=vec3(.9,.4,.9);
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }
 `,{}, {depthWrite:false}))
 galaxy.position.z=-570
 galaxy.renderOrder=100
 orbit.add(galaxy)
 scene.background=new T.Color(0x130d3a)
 // Pinpoint suns, with occasional four-point diffraction.
 const grains=new T.BufferGeometry()
 const dots=[],opts=[]
 for(let i=0;i<11900;i++){
   dots.push((rnd()-.62)*1470,(rnd()-.52)*1256,-508-rnd()*6)
   const magnitude=Math.pow(rnd(),11)
   opts.push(rnd(),rnd()*6.28,i%71===0?11+13*magnitude:1.1+3.13*magnitude)
 }
 grains.setAttribute('position',new T.Float32BufferAttribute(dots,3))
 grains.setAttribute('light',new T.Float32BufferAttribute(opts,3))
 const stars=new T.Points(grains,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{sec:clock},
   vertexShader:`
      attribute vec3 light;
      uniform float sec;
      varying vec3 star;
      void main(){
        star=vec3(light.x,.83+.17*cos(sec*2.21+light.y),light.z);
        gl_PointSize=light.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
   fragmentShader:`
      varying vec3 star;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float r=length(q);
        float a=1.-smoothstep(.14,1.,r);
        if(star.z>9.)a=exp(-5.8*r)+exp(-abs(q.x*q.y)*43.)*pow(1.-min(1.,r),2.);
        vec3 c=mix(vec3(.51,.74,1.),vec3(1.,.78,.43),star.x);
        gl_FragColor=vec4(c,star.y*a);
      }`
 }))
 stars.renderOrder=-103
 orbit.add(stars)
 const primary=new T.Group()
 orbit.add(primary)
 const sunlight={value:new T.Vector3(-.81,.39,.137).normalize()}
 const eye={value:new T.Vector3()}
 const orb=new T.Mesh(new T.SphereGeometry(1,54,32),shade(`
    uniform vec3 lightDir;
    uniform vec3 towardEye;
    void main(){
      vec3 n=normalize(p);
      float incidence=dot(n,lightDir);
      vec2 warp=dust(n.xz*.024+vec2(n.y*.014+sec*.00029,n.y*.039));
      float latitude=n.y+.054*(warp.x-.5)+.012*sin(n.x*8.+n.y*13.);
      float ribbon=smoothstep(.03,.56,cos(latitude*20.+.7+2.6*warp.x));
      float stripe=cos(latitude*107.+.7*sin(17.*n.y)+warp.y*4.);
      float heat=.5+.5*cos(latitude*7.1-.8);
      vec3 petrol=mix(vec3(.028,.084,.31),vec3(.019,.575,.77),heat);
      vec3 coral=mix(vec3(.52,.068,.32),vec3(1.,.37,.112),heat);
      vec3 hue=mix(petrol,coral,smoothstep(.057,.18,abs(latitude+.18)));
      hue=mix(hue,vec3(1.,.79,.49),ribbon*.44+.103*stripe);
      hue+=vec3(.07,.12,.09)*smoothstep(.62,.69,warp.y);
      hue+=vec3(.147,.116,.076)*smoothstep(.87,.98,sin(latitude*62.));
      float u=1.-smoothstep(-.41,.67,incidence);
      vec3 core=mix(hue,vec3(.025,.008,.091),u*.985);
      float flight=-n.y/max(.073,lightDir.y);
      float zone=length(n+flight*lightDir);
      if(flight>0. && zone>1.26 && zone<2.1)core*=.48;
      float mist=.5+.5*cos(244.*latitude+.97*sin(81.*n.y));
      core+=vec3(.062,.028,.034)*mist*(1.-u);
      float rim=pow(1.-clamp(dot(n,towardEye),0.,1.),3.);
      core+=mix(vec3(.06,.17,.71),vec3(.68,.95,1.),clamp(incidence+.5,0.,1.))*rim;
      if(region>=3.)core*=1.+.46*cos(region*1.36+vec3(1.,3.,5.));
      if(region==8.){
        float edge=clamp(dot(n,towardEye),0.,1.);
        float halo=exp(-edge*7.);
        core=vec3(.002,.001,.008)+halo*vec3(2.,.42,1.8)+vec3(1.,.8,.65)*exp(-abs(edge-.18)*110.);
      }
      if(region==1.)core=core.brg*vec3(.65,1.12,1.55);
      if(region==2.)core=vec3(core.r*1.43,core.g*.83,core.b*.58);
      gl_FragColor=vec4(core,1.);
      #include <colorspace_fragment>
    }`,{lightDir:sunlight,towardEye:eye}))
 primary.add(orb)
 const belt=new T.Mesh(new T.RingGeometry(1.178,2.19,158,1).rotateX(-1.5707963),shade(`
    uniform vec3 lightDir;
    void main(){
      float d=length(p.xz);
      float k=d-1.18;
      float ray=dot(-p,lightDir);
      float lit=ray>0.?smoothstep(.95,1.09,length(p+lightDir*ray)):1.;
      // Suppress subpixel bands as the ring turns edge-on.
      float pad=fwidth(k)*.52;
      float ripple=.48+.36*sin(49.*d+1.17*sin(19.*d))+
                   .16*sin(169.*d+1.77*sin(51.*d))*(1.-smoothstep(.004,.014,pad));
      vec3 hue=mix(vec3(.97,.38,.119),vec3(1.,.842,.425),smoothstep(.18,.47,k));
      hue=mix(hue,vec3(.09,.67,.99),smoothstep(.57,.82,k));
      hue+=vec3(.37,.13,.42)*ripple;
      hue*=.21+.87*lit;
      if(region==8.){
        float plasma=sin(atan(p.x,p.z)*4.-sec*3.+42.*d);
        hue=mix(vec3(1.6,.4,.05),vec3(.73,.12,1.),k)+(.34+plasma*.12)*ripple;
      }
      float alpha=.69+.27*ripple;
      float rift=min(min(abs(k-.27)-.036,abs(k-.749)-.05),
                     min(abs(k-.491)-.012,abs(k-.885)-.017));
      alpha*=.034+.966*smoothstep(-pad,pad,rift);
      alpha*=smoothstep(.002,.13,k)*(1.-smoothstep(.91,1.04,k));
      gl_FragColor=vec4(hue,alpha);
      #include <colorspace_fragment>
    }`,{lightDir:sunlight},
    {transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}))
 belt.renderOrder=-101
 primary.add(belt)
 const halo=new T.Sprite(new T.SpriteMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,color:0xa171ff}))
 const haze=new Uint8Array(128*128*4)
 for(let i=0;i<128*128;i++){
   const q=Math.hypot(i%128-63.5,Math.floor(i/128)-63.5)/64
   const w=Math.max(0,1-q)
   haze.set([152,191,255,Math.min(185,780*w*w*w)],i*4)
 }
 const bloom=new T.DataTexture(haze,128,128)
 bloom.magFilter=T.LinearFilter;bloom.needsUpdate=true
 halo.material.map=bloom;halo.material.needsUpdate=true
 halo.scale.set(3.66,3.66,1);halo.renderOrder=-102
 primary.add(halo)
 const satellite=new T.Mesh(new T.IcosahedronGeometry(1,3),shade(`
    void main(){
      vec3 n=normalize(p);
      float side=smoothstep(-.18,.69,dot(n,vec3(.69,.66,.19)));
      float crater=dust(n.xy*.102).r;
      vec3 lunar=mix(vec3(.032,.016,.084),vec3(.42,.457,.796),side);
      lunar*=.69+.77*crater;
      lunar+=.54*pow(1.-max(0.,n.z),5.)*vec3(.26,.81,1.);
      gl_FragColor=vec4(lunar,1.);
      #include <colorspace_fragment>
    }`))
 orbit.add(satellite)
 
 // Retro orbital stations, wrapped in a 630-metre flight corridor.
 // Deep-space silhouettes coast slowly; nearer barrels and rocks parade past.
 const relay=new T.Group()
 orbit.add(relay)
 const plates=[],port=new T.Matrix4(),tint=new T.Color()
 function pod(x,y,z,sx,sy,sz,color,spin=0,ry=0){
   port.makeRotationFromEuler(new T.Euler(0,ry,spin,'ZYX'))
   port.scale(new T.Vector3(sx,sy,sz))
   port.setPosition(x,y,z)
   plates.push({m:port.clone(),color})
 }
 const steel=0x68689b,milk=0xd5d7ff,safety=0xff973b,rubber=0x252348,gas=0x74edff
 for(let i=0;i<24;i++){
   const a=i*Math.PI/12
   const x=Math.cos(a),y=Math.sin(a)
   pod(x*6,y*6,0,.91,1.54,1.38,i%3===0?steel:milk,a)
   pod(x*6,y*6,.744,.37,1.31,.21,i%4?gas:safety,a)
   if(i%4===0)pod(x*3,y*3,0,5.48,.34,.46,steel,a)
 }
 for(const d of [-1,1]){
   pod(9*d,0,0,7.5,.35,.416,milk)
   pod(10*d,0,0,4.91,8.5,.29,rubber)
   for(let y=-3;y<=3;y++){
     pod(10*d,y*1.14,.19,4.64,1.024,.17,y%2===0?0x4750bc:0x443898)
   }
   for(let i=-2;i<=2;i++)pod(10*d+i*1.16,0,.31,.079,8.2,.11,0x8baeee)
   pod(10*d,4.18,.07,4.94,.31,.36,safety)
   pod(10*d,-4.18,.07,4.94,.31,.36,safety)
 }
 pod(0,0,0,3.39,3.46,7.7,milk,.74)
 pod(0,0,3.95,2.7,2.7,.31,rubber,.74)
 pod(0,0,4.23,2.39,2.39,.44,steel,.74)
 pod(0,0,4.52,1.86,1.86,.29,gas,.74)
 const hull=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),plates.length*3)
 hull.frustumCulled=false
 hull.instanceMatrix.setUsage(T.DynamicDrawUsage)
 for(let j=0;j<hull.count;j++){
   hull.setColorAt(j,tint.set(plates[j%plates.length].color).multiplyScalar(.75-.16*Math.floor(j/plates.length)))
 }
 relay.add(hull)

 const lumps=104
 const ore=new T.IcosahedronGeometry(1,1)
 const corners=ore.attributes.position
 for(let i=0;i<corners.count;i++){
   const x=corners.getX(i),y=corners.getY(i),z=corners.getZ(i)
   const cut=.89+.15*Math.sin(x*7.54+y*15+z*2.8)+.14*Math.cos(x*3.1+y+z*13.18)
   corners.setXYZ(i,x*cut,y*cut,z*cut)
 }
 ore.computeVertexNormals()
 const debris=new T.ShaderMaterial({
   vertexShader:`
     varying vec3 dye;
     void main(){
       vec3 n=normalize(mat3(instanceMatrix)*normal);
       vec3 l=normalize(vec3(.67,.57,.23));
       dye=mix(vec3(.009,.004,.031),vec3(.065,.013,.11),.55+.45*n.y);
       dye+=vec3(.045,.173,.338)*pow(max(0.,dot(n,l)),1.75);
       dye+=vec3(.286,.068,.03)*pow(max(0.,dot(n,-l)),2.68);
       gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec3 dye;
     void main(){
       gl_FragColor=vec4(dye,1.);
       #include <colorspace_fragment>
     }`
 })
 const rocks=new T.InstancedMesh(ore,debris,lumps)
 rocks.frustumCulled=false
 rocks.instanceMatrix.setUsage(T.DynamicDrawUsage)
 orbit.add(rocks)
 const clumps=[]
 for(let i=0;i<lumps;i++){
   const theta=i*2.399
   const rad=28+rnd()*77
   const x=rad*Math.cos(theta),y=rad*Math.sin(theta)
   const k=.38+rnd()**3*4.42
   clumps.push({x,y,k,from:rnd()*400,w:.61+rnd()*.68,rate:rnd()*.21+.07})
 }
 const q=new T.Quaternion(),scale=new T.Vector3(),station=new T.Object3D(),spin=new T.Euler()
 function animate(t,s,home,level=0,pose,showroom=0){
   region.value=level;orbit.rotation.set(home?0:-(pose?.pitch||0)*.25,home?showroom:Math.sin(pose?.yaw||0)*.32,0)
   clock.value=t
   orbit.position.z=-s
   if(home){
     primary.position.set(-156,12,-334)
     primary.scale.setScalar(53)
     satellite.position.set(-222,39,-249)
     satellite.scale.setScalar(14.7)
   }else{
     primary.position.set(89-13*Math.sin(s*.0013),104+8*Math.cos(s*.0019),-371)
     primary.scale.setScalar([63,85,103,111,74,65,127,83,121,73,84,118][level])
     satellite.position.set(-63,59,-293)
     satellite.scale.setScalar(level===9?69:18)
   }
   primary.rotation.set(.431,home?.448:-.182,(home?.34:.24)+.031*Math.sin(t*.24),'YZX')
   eye.value.copy(primary.position).negate().normalize().applyQuaternion(q.copy(primary.quaternion).invert())
   let num=0
   for(let j=0;j<3;j++){
     const a=2.16*j+.49
     const range=49+j*14
     const u=(104+j*207-s%630+630)%630
     if(home||u>394)continue
     station.position.set(range*Math.cos(a),range*Math.sin(a),-u)
     station.rotation.set(.29+t*.065,j%2?.54:-.24,a+t*.12)
     station.scale.setScalar(Math.min(1,(394-u)/81))
     station.updateMatrix()
     for(const panel of plates)hull.setMatrixAt(num++,port.multiplyMatrices(station.matrix,panel.m))
   }
   hull.count=num
   if(num)hull.instanceMatrix.needsUpdate=true
   let count=0
   for(const row of clumps){
     const ahead=(row.from-s%400+400)%400
     if(ahead<7||ahead>319)continue
     if(home&&(ahead>173||row.x>0||row.y>-.174*ahead))continue
     const k=row.k*Math.min(1,(319-ahead)/49)*(home?.62:1)
     port.makeRotationFromEuler(spin.set(row.from+t*row.rate,row.y+t*.074,row.x*.51))
     port.scale(scale.set(k*row.w,k,k*.712))
     port.setPosition(row.x,row.y,-ahead)
     rocks.setMatrixAt(count++,port)
   }
   rocks.count=count;rocks.instanceMatrix.needsUpdate=true
 }
 animate(0,0,true)
 return animate
}

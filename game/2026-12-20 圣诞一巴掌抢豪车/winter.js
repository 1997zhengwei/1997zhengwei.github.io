// Offline surface atlas and lighting for the winter market
window.Winter=(()=>{
 const T=THREE, pi=Math.PI, cache=new Map();
 function texture(n,paint){
  const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');paint(g,n);
  const m=new T.CanvasTexture(c);m.anisotropy=4;return m
 }
 const soft=texture(128,g=>{
  const r=g.createRadialGradient(64,64,0,64,64,64);
  for(const [t,a] of [[0,1],[.3,.68],[.6,.2],[1,0]])r.addColorStop(t,'rgba(255,255,255,'+a+')');
  g.fillStyle=r;g.fillRect(0,0,128,128)
 });
 function halo(p,x,y,z,col,size,opacity=.45){
  const k=col+'-'+opacity;
  if(!cache.has(k))cache.set(k,new T.SpriteMaterial({map:soft,color:col,blending:T.AdditiveBlending,depthWrite:false,opacity,transparent:true}));
  const a=new T.Sprite(cache.get(k));a.position.set(x,y,z);a.scale.set(size,size,1);p.add(a);return a
 }
 const plane=new T.PlaneGeometry();
 function shade(p,x,y,z,w,d,opacity=.57){
  if(!cache.has(opacity))cache.set(opacity,new T.MeshBasicMaterial({color:0x0a153d,map:soft,depthWrite:false,transparent:true,opacity}));
  const a=new T.Mesh(plane,cache.get(opacity));a.rotation.x=-pi/2;a.scale.set(w,d,1);a.position.set(x,y,z);p.add(a);return a
 }
 function surface(kind,rx,ry){
  const m=texture(512,(g,n)=>{
   let seed=703;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
   g.fillStyle={snow:'#c4d8f6',road:'#293550',brick:'#748db4',stone:'#9db2d5'}[kind];g.fillRect(0,0,n,n);
   if(kind==='brick'||kind==='stone'){
    const w=kind==='brick'?128:256,h=w*.5;
    for(let j=0;j<n/h;j++)for(let i=-1;i<n/w;i++){
     let x=i*w+(j%2)*w*.5,y=j*h;g.fillStyle=kind==='brick'?['#97add2','#b3c7e6','#acc0dd','#9fb7d6'][Math.floor(rand()*4)]:'#d0dded';
     g.beginPath();g.roundRect(x+2,y+2,w-4,h-4,6);g.fill();g.fillStyle='#ffffff65';g.fillRect(x+6,y+2,w-12,3)
    }
   }
   let im=g.getImageData(0,0,n,n);
   for(let i=0;i<im.data.length;i+=4){let a=(rand()-.5)*(kind==='road'?24:12);for(let j=0;j<3;j++)im.data[i+j]+=a}
   g.putImageData(im,0,0);
   if(kind==='road'){
    for(let s of [.17,.34,.66,.83]){
     let x=n*s,r=g.createLinearGradient(x-27,0,x+27,0);r.addColorStop(0,'#14203900');r.addColorStop(.5,'#101a303d');r.addColorStop(1,'#14203900');g.fillStyle=r;g.fillRect(x-27,0,54,n)
    }
    for(let i=0;i<4900;i++){g.fillStyle='#e9faff69';g.fillRect((i%2?512:0)+(i%2?-1:1)*rand()**3*43,rand()*512,rand()*4,rand()*4)}
   }
  });
  m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(rx,ry);
  return new T.MeshLambertMaterial({map:m})
 }
 // Bevel only hard-surface props, never world-scale architecture.
 function bevel(w,h,d,r){
  r=Math.min(r,w*.4,h*.4,d*.4);const k=[w,h,d,r].join(':');if(cache.has(k))return cache.get(k);
  const geo=new T.BoxGeometry(1,1,1,3,3,3),p=geo.attributes.position,n=geo.attributes.normal;
  for(let i=0;i<p.count;i++){
   const a=[p.getX(i),p.getY(i),p.getZ(i)],dims=[w,h,d],v=a.map(x=>Math.abs(x)>.45?Math.sign(x):0),len=Math.hypot(...v);
   const q=a.map((x,j)=>Math.sign(x)*(.5*dims[j]-r)+r*v[j]/len);
   p.setXYZ(i,...q);n.setXYZ(i,...v.map(x=>x/len))
  }
  cache.set(k,geo);return geo
 }
 function sky(scene){
  const sky=new T.Mesh(new T.SphereGeometry(320,48,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 v;
   void main(){
    vec3 d=normalize(v);float h=max(d.y,0.0);
    vec3 c=mix(vec3(1.,.765,.68),vec3(.39,.55,.88),smoothstep(0.,.23,h));
    c=mix(c,vec3(.07,.11,.38),smoothstep(.16,.59,h));
    float a=atan(d.z,d.x);float arc=h-.42-.065*sin(a*5.+.8)-.045*sin(11.*a);
    c+=vec3(.04,.38,.27)*exp(-abs(arc)*14.)*(.84+.16*sin(131.*a+6.*h));
    vec2 p=vec2(a,h)*102.;vec2 f=fract(p)-.5;
    float rnd=fract(sin(dot(floor(p),vec2(13.7,65.5)))*4142.);
    c+=smoothstep(.2,.5,h)*step(.935,rnd)*(1.-smoothstep(.0,.115,length(f)));
    gl_FragColor=vec4(c,1.);}`
  }));sky.renderOrder=-10;scene.add(sky)
 }
 function scenery(scene,C){
  sky(scene);
  const env=new T.Group();scene.add(env);
  const part=(...a)=>C.part(env,...a),cream=C.glowMat(0xffe2a2);
  for(let i=0;i<42;i++){
   let a=i*2*pi/42,r=126+12*Math.cos(5*a),x=r*Math.cos(a),z=r*Math.sin(a),h=24+16*(1+Math.sin(i*37));
   part('cone',C.std(0x7984c0),x,h*.33,z,26,h*1.34,26);
   part('cone',C.std(0xfff2ec),x,h*.81,z,7.8,h*.4,7.8)
  }
  for(let s of [-1,1]){
   for(let z=-88;z<=88;z+=4){
    part('box',C.std(0x687599),s*9.59,.15,z,.39,.29,3.93);
    part('box',C.std(0xe7f3ff),s*9.59,.32,z,.42,.08,3.93);
    if(z%12===0)part('box',cream,s*9.58,.4,z,.34,.12,.78);
   }
   for(let i=0;i<64;i++){
    let z=i*2.7-85,x=s*(15.5+Math.sin(42*i)*.65);
    if(Math.abs(z)<7||Math.abs(Math.abs(z)-44)<7||s>0&&Math.abs(z)<23)continue;
    part('ball',C.std(0xdeebff),x,0,z,1.5,.45+Math.cos(i)*.2,2)
   }
  }
  for(let side of [-1,1])for(let j=0;j<30;j++){
   let x=-78+j*5.6,z=side*(98+Math.cos(j*3)*6),height=7+5*(1+Math.sin(j*17));
   for(let layer=0;layer<3;layer++){
    const r=(.27-layer*.045)*height,y=(.3+.19*layer)*height;
    part('cone',C.std(0x225883),x,y,z,r,.62*height,r);
    part('cone',C.std(0xc8ddfc),x,y+.092*height,z,r*.81,.5*height,r*.81)
   }
  }
  const strand=C.std(0x182333);
  for(let z of [-78,-55,-33,-12,12,33,55,78]){
   for(let i=-16;i<=16;i++){
    let x=i*.82,y=7.04+.012*x*x;
    part('box',strand,x,y,z,.86,.055,.061,0,0,.024*x);
    const c=[0xffc453,0xff4650,0xfff0af,0x3efce3][i+16&3];
    part('ball',C.glowMat(c),x,y-.17,z,.116,.17,.116);
    if(i%4===0)halo(env,x,y-.19,z,c,1.27,.48)
   }
  }
  // Instance repeated static props, retaining individual transforms for signs and actors.
  batch(env)
 }
 function batch(parent){
  const sets={};parent.updateWorldMatrix(true,true);
  parent.traverse(o=>{if(o.isMesh&&!o.material.transparent&&!o.material.isShaderMaterial&&!o.material.map&&!o.isInstancedMesh)
   (sets[o.geometry.id+'_'+o.material.id]??=[]).push(o)});
  const inv=parent.matrixWorld.clone().invert();
  for(let a of Object.values(sets)){
   if(a.length<3)continue;
   const inst=new T.InstancedMesh(a[0].geometry,a[0].material,a.length);
   a.forEach((o,i)=>{inst.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.parent.remove(o)});
   inst.castShadow=a[0].castShadow;inst.receiveShadow=true;inst.frustumCulled=false;parent.add(inst)
  }
 }
 // Bake local transforms into one indexed buffer per material. Only pass rigid parts.
 function join(parent,objects,cacheKey=''){
  parent.updateWorldMatrix(true,true);
  const inverse=parent.matrixWorld.clone().invert(),sets=new Map();
  for(const o of objects){
   if(!o.isMesh||o.isInstancedMesh||o.material.transparent||o.material.map||!o.geometry.index)continue;
   if(!sets.has(o.material))sets.set(o.material,[]);
   sets.get(o.material).push(o)
  }
  let index=0;
  for(const [mat,list] of sets){
   if(list.length<2)continue;
   const id='bake'+cacheKey+':'+index++;
   let geo=cacheKey&&cache.get(id);
   if(!geo){
    let pos=[],nor=[],ind=[],v=new T.Vector3();
    for(const o of list){
     const g=o.geometry,m=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld),n=new T.Matrix3().getNormalMatrix(m),offset=pos.length/3;
     for(let j=0;j<g.attributes.position.count;j++){
      v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(m);pos.push(v.x,v.y,v.z);
      v.fromBufferAttribute(g.attributes.normal,j).applyMatrix3(n).normalize();nor.push(v.x,v.y,v.z)
     }
     for(const j of g.index.array)ind.push(offset+j)
    }
    geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geo.setIndex(ind);
    if(cacheKey)cache.set(id,geo)
   }
   let result=new T.Mesh(geo,mat);result.castShadow=list.some(o=>o.castShadow);result.receiveShadow=true;
   list.forEach(o=>o.parent.remove(o));parent.add(result)
  }
 }
 return {halo,shade,bevel,surface,scenery,batch,join}
})();

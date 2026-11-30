import * as THREE from './vendor/three.module.js';
import { createAudio } from './webaudio-kit.mjs';

export { THREE };
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const mix = (a,b,t) => a + (b-a)*t;
export const $ = id => document.getElementById(id);
export function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const materials = new Map();
const shapes = new Map();
let animatedLighting = false;
function geometry(key, make) {
  if (!shapes.has(key)) shapes.set(key, make());
  return shapes.get(key);
}
export function mat(color, shine = 0) {
  const key = color + ':' + shine;
  if (!materials.has(key)) materials.set(key, animatedLighting
    ? shine > .3
      ? new THREE.MeshPhongMaterial({color,shininess:33,specular:0x806475})
      : new THREE.MeshLambertMaterial({color})
    : new THREE.MeshStandardMaterial({color,roughness:shine?.29:.84,metalness:shine*.38}));
  return materials.get(key);
}
export const bright = color => new THREE.MeshBasicMaterial({color});
function object(parent, geo, color, x,y,z, shadow = true) {
  const mesh = new THREE.Mesh(geo, color?.isMaterial ? color : mat(color));
  mesh.position.set(x,y,z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function group(p, x=0,y=0,z=0) {
  const g = new THREE.Group();
  g.position.set(x,y,z);
  p.add(g);
  return g;
}
export function box(p,col,x,y,z,w,h,d) {
  const m = object(p,geometry('box',()=>new THREE.BoxGeometry()),col,x,y,z);
  m.scale.set(w,h,d);
  return m;
}
export function ball(p,col,x,y,z,a,b=a,c=a) {
  const m = object(p,geometry('ball',()=>new THREE.SphereGeometry(1,animatedLighting?10:14,animatedLighting?7:9)),col,x,y,z);
  m.scale.set(a,b,c);
  return m;
}
export function cone(p,col,x,y,z,r,h,segments=8) {
  const m = object(p,geometry('cone'+segments,()=>new THREE.ConeGeometry(1,1,segments)),col,x,y,z);
  m.scale.set(r,h,r);
  return m;
}
export function cylinder(p,col,x,y,z,r,h,segments=12) {
  const m = object(p,geometry('cyl'+segments,()=>new THREE.CylinderGeometry(1,1,1,segments)),col,x,y,z);
  m.scale.set(r,h,r);
  return m;
}
export function ring(p,col,x,y,z,r=.58,tube=.045) {
  const key = 'torus'+tube;
  const m = object(p,geometry(key,()=>new THREE.TorusGeometry(1,tube,7,30)),col,x,y,z,false);
  m.scale.setScalar(r);
  return m;
}
export function rod(p,col,a,b,r=.04) {
  const center = a.clone().lerp(b,.5);
  const bar = cylinder(p,col,center.x,center.y,center.z,r,a.distanceTo(b),10);
  bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());
  return bar;
}
export function star(p,col,x,y,z,r=.65) {
  const geo = geometry('star',() => {
    const s = new THREE.Shape();
    for (let i=0;i<10;i++) {
      const a = Math.PI/2 + i*Math.PI/5, q = i%2 ? .43 : 1;
      s[i===0?'moveTo':'lineTo'](Math.cos(a)*q,Math.sin(a)*q);
    }
    s.closePath();
    return new THREE.ExtrudeGeometry(s,{depth:.15,bevelEnabled:true,bevelThickness:.05,bevelSize:.055,bevelSegments:1,steps:1});
  });
  const v = object(p,geo,col,x,y,z,false);
  v.scale.setScalar(r);
  return v;
}

let glowMap;
export function glow(p,color,x,y,z,size,alpha=.64) {
  if (!glowMap) {
    const c=document.createElement('canvas'); c.width=c.height=64;
    const ctx=c.getContext('2d'), g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,255,0.95)');
    g.addColorStop(.27,'rgba(255,255,255,0.42)');
    g.addColorStop(.64,'rgba(255,255,255,0.12)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    glowMap = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,opacity:alpha,depthWrite:false,blending:THREE.AdditiveBlending}));
  s.position.set(x,y,z); s.scale.set(size,size,1); p.add(s);
  return s;
}
export function pine(p,x,y,z,scale=1,ice=false,seed=1) {
  const tree=group(p,x,y,z); tree.scale.setScalar(scale); tree.rotation.y=seed*.87;
  cylinder(tree,0x775363,0,.43,0,.19,.86,7);
  const dark=ice?0x347783:0x18565a, medium=ice?0x429290:0x286b66;
  for(let i=0;i<3;i++){
    const h=1.32-i*.17, radius=1.13-i*.25;
    const c=cone(tree,i%2?medium:dark,0,1.06+i*.65,0,radius,h,8);
    const snow=cone(tree,ice?0xf3f9ff:0xd1e5f2,0,c.position.y+.25,0,radius*.9,h*.76,8);
    snow.scale.z*=1.035;
    for(let j=0;j<3;j++){
      const a=j*2.09+i;
      ball(tree,ice?0xe6f6ff:0xc8dfed,Math.cos(a)*radius*.65,c.position.y-.11,Math.sin(a)*radius*.64,.24,.1,.23);
    }
  }
  return tree;
}
export function present(p,x,y,z,size,color=0xb4284a,bow=0xf9d18b) {
  const g=group(p,x,y,z);
  box(g,color,0,0,0,size,size*.74,size*.92);
  box(g,color,0,size*.37,0,size*1.045,size*.13,size*.96);
  box(g,mat(bow,.35),0,.014,0,size*.19,size*.86,size*.955);
  box(g,mat(bow,.35),0,.015,0,size*1.065,size*.865,size*.17);
  for(const sign of [-1,1]){
    const v=ring(g,mat(bow,.55),sign*size*.14,size*.53,0,size*.157,.17);
    v.scale.y*=.6;v.rotation.set(-.65,0,sign*.55);
  }
  ball(g,bow,0,size*.47,0,size*.093,size*.066,size*.08);
  return g;
}

export function chalet(p,x,y,z,{w=3,d=2.5,h=2.05,wall=0x794752,roof=0x512c41,snow=0xe0eff6,lit=true,chimney=false,twist=0}={}) {
  const house=group(p,x,y,z); house.rotation.y=twist;
  const windowMat = new THREE.MeshStandardMaterial({color:lit?0xffca76:0x806b73,emissive:0xff9e4d,emissiveIntensity:lit?1.2:0.035,roughness:.57});
  box(house,0x584852,0,.13,0,w+.15,.28,d+.14);
  box(house,wall,0,h*.51,0,w,h,d);
  for(let j=0;j<6;j++){
    const height=.34+j*(h-.38)/6;
    box(house,wall,0,height,d/2+.025,w+.045,.031,.063);
    box(house,wall,-w/2-.02,height,0,.062,.042,d);
    box(house,wall,w/2+.02,height,0,.062,.042,d);
  }
  const peak=Math.max(.86,w*.38);
  const tri=new THREE.Shape().moveTo(-w/2,0).lineTo(0,peak).lineTo(w/2,0).closePath();
  const gable=new THREE.ExtrudeGeometry(tri,{depth:d,bevelEnabled:false,steps:1});
  object(house,gable,wall,0,h,-d/2);
  const angle=Math.atan2(peak,w/2+.12);
  const length=Math.hypot(peak,w/2+.24);
  const roofColor=mat(roof,.13);
  for (const sign of [-1,1]) {
    const eave=group(house,sign*(w/4+.08),h+peak*.5,0);
    eave.rotation.z=-sign*angle;
    box(eave,roofColor,0,0,0,length+.2,.22,d+.46);
    box(eave,snow,0,.158,0,length+.09,.15,d+.55);
    for(let j=0;j<5;j++){
      const s=(j-2)*(d+.19)/5;
      ball(eave,snow,sign*(length/2-.07),.14,s,.19,.095,.27);
      box(eave,roofColor,0,-.12,s,length+.1,.061,.043);
    }
    box(eave,0xb67855,0,-.012,d/2+.26,length+.15,.1,.06);
  }
  box(house,snow,0,h+peak+.12,0,.23,.17,d+.42);
  for(const sign of [-1,1]){
    const xw=sign*w*.295, zp=d/2+.046;
    const frame=0x663745;
    box(house,frame,xw,h*.61,zp,.75,.79,.14);
    box(house,windowMat,xw,h*.61,zp+.078,.61,.63,.035);
    box(house,frame,xw,h*.61,zp+.103,.057,.68,.023);
    box(house,frame,xw,h*.61,zp+.103,.65,.055,.024);
    box(house,snow,xw,h*.425,zp+.125,.88,.083,.23);
    box(house,0x9d674f,xw-sign*.415,h*.61,zp+.02,.102,.71,.095);
  }
  box(house,0x4f303b,0,.65,d/2+.077,.68,1.25,.15);
  box(house,0x975a56,0,.65,d/2+.152,.52,1.08,.03);
  ball(house,0xffd089,.168,.63,d/2+.186,.042);
  box(house,0xe4ecf0,0,.115,d/2+.23,.91,.142,.46);
  const wreath=ring(house,0x258069,0,1.3,d/2+.17,.21,.255);
  wreath.scale.x*=.9;
  ball(house,0xce3f53,0,1.15,d/2+.194,.064,.04,.039);
  const body=box(house,0x7b544f,w*.21,h+peak-.04,-.27,.55,.86,.57);
  const ventY=body.position.y+.44;
  box(house,snow,w*.21,ventY+.019,-.27,.68,.11,.69);
  box(house,0x452c40,w*.21,ventY+.078,-.27,.39,.021,.37);
  if(chimney){
    for(let j=1;j<4;j++)box(house,0x996554,w*.21,ventY-j*.169,.019,.58,.039,.051);
  }
  return {house,windowMat,vent:new THREE.Vector3(w*.21,ventY+.11,-.27),light(on){windowMat.color.setHex(on?0xffd18c:0x837e9a);windowMat.emissiveIntensity=on?1.35:.08;}};
}

export function stage(canvas,{night=false,fog,shadows=true}={}) {
  animatedLighting=!shadows;
  const scene = new THREE.Scene();
  if(fog) scene.fog = new THREE.Fog(...fog);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(clamp(devicePixelRatio,1,1.6));
  renderer.shadowMap.enabled=shadows;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=night?1.13:1.18;
  scene.add(new THREE.HemisphereLight(night?0xa8cfff:0xffedeb,night?0x403064:0x776ecc,night?1.35:2.55));
  const key=new THREE.DirectionalLight(night?0xffd6af:0xffe3cd,night?2.35:2.75);
  key.position.set(-9,17,8);
  key.castShadow=shadows;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{near:.25,far:48,left:-13,right:13,top:16,bottom:-15});
  key.shadow.normalBias=.06;key.shadow.bias=-.0003;
  scene.add(key,key.target);
  const rim=new THREE.DirectionalLight(night?0x879dfd:0x9ce9ff,night?1.2:1.38);
  rim.position.set(6,3,-7); scene.add(rim);
  return {scene,renderer,key};
}

export function snow(scene,count,seed,area,size=.052) {
  const rnd=random(seed), offsets=[], pos=new Float32Array(count*3);
  for(let i=0;i<count;i++)offsets.push([rnd(),rnd(),rnd(),rnd()]);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const p=new THREE.Points(geo,new THREE.PointsMaterial({color:0xf2f8ff,size,transparent:true,opacity:.72,depthWrite:false}));
  p.frustumCulled=false; scene.add(p);
  return (time,zoff=0) => {
    offsets.forEach(([x,y,z,s],i)=>{
      pos[i*3]=(x-.5)*area[0]+Math.sin(time*.55+s*8)*.84;
      pos[i*3+1]=(y*area[1]-time*(.4+s*.45)%area[1]+area[1])%area[1]+.25;
      pos[i*3+2]=(z-.5)*area[2]+zoff;
    });
    geo.attributes.position.needsUpdate=true;
  };
}

export function sparks(scene,color,count=80) {
  const positions=new Float32Array(count*3), colors=new Float32Array(count*3);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const points=new THREE.Points(geo,new THREE.PointsMaterial({vertexColors:true,size:.115,transparent:true,opacity:.94,depthWrite:false,blending:THREE.AdditiveBlending}));
  points.frustumCulled=false;scene.add(points);
  const particles=Array(count).fill(null); let head=0;
  function burst(x,y,z,n=18,col=color,force=1){
    const c=new THREE.Color(col);
    for(let i=0;i<n;i++){
      particles[head]={x,y,z,vx:(Math.random()-.5)*4*force,vy:(1.1+Math.random()*3.2)*force,vz:(Math.random()-.5)*4*force,age:0,life:.38+Math.random()*.69,c};
      head=(head+1)%count;
    }
  }
  function step(dt){
    particles.forEach((p,i)=>{
      const j=i*3;
      if(!p||p.age>=p.life){positions[j]=1e4;colors[j]=colors[j+1]=colors[j+2]=0;return;}
      p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=5.5*dt;
      const fade=1-p.age/p.life;
      positions.set([p.x,p.y,p.z],j);
      colors.set([p.c.r*fade,p.c.g*fade,p.c.b*fade],j);
    });
    geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
  }
  return {burst,step,points,clear(){particles.fill(null);step(0);}};
}

export function winterAudio(key,button,energetic=false,{music=true}={}) {
  const audio=createAudio({muteKey:key,sfxVolume:.68,musicVolume:.16});
  let timer=null, step=0, running=false;
  const melody=energetic?[72,76,79,81,79,-1,76,74,72,74,77,81,79,76,74,-1]:[72,-1,76,79,-1,76,74,-1,71,-1,74,77,-1,74,72,-1];
  const hz=n=>440*2**((n-69)/12);
  const refresh=()=>{
    button.setAttribute('aria-pressed',String(!audio.muted));
    button.setAttribute('aria-label',audio.muted?'开启声音':'静音');
  };
  function schedule(){
    if(timer||!running||audio.muted||!music)return;
    const beat=()=>{
      const n=melody[step%melody.length];
      if(n>=0){
        audio.tone(hz(n),.49,{type:'triangle',vol:.041});
        audio.tone(hz(n+12),.34,{type:'sine',vol:.014,at:.02});
      }
      if(step%4===0){
        const bass=[48,45,41,43][Math.floor(step/4)%4];
        audio.tone(hz(bass),.9,{type:'sine',vol:.055});
      }
      step++;
    };
    beat();timer=setInterval(beat,energetic?286:417);
  }
  function stop(){clearInterval(timer);timer=null;}
  button.onclick=()=>{audio.toggle();refresh();if(audio.muted)stop();else schedule();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else schedule();});
  refresh();
  return {sfx:audio.sfx,tone:audio.tone,noise:audio.noise,get muted(){return audio.muted;},start(){running=true;audio.unlock();schedule();},stop(){running=false;stop();}};
}

export const stored=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
export const persist=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
export const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);

export function batchStatic(parent) {
  parent.updateWorldMatrix(true,true);
  const inverse=new THREE.Matrix4().copy(parent.matrixWorld).invert(), buckets=new Map();
  parent.traverse(mesh=>{
    if(!mesh.isMesh||mesh.userData.animated||Array.isArray(mesh.material))return;
    const id=mesh.material.id+':'+mesh.castShadow;
    if(!buckets.has(id))buckets.set(id,[]);
    buckets.get(id).push(mesh);
  });
  for(const items of buckets.values()){
    if(items.length<3)continue;
    const vertices=items.reduce((acc,m)=>acc+(m.geometry.index?.count??m.geometry.attributes.position.count),0);
    const pos=new Float32Array(vertices*3),norms=new Float32Array(vertices*3);
    const matrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3(),point=new THREE.Vector3(),normal=new THREE.Vector3();
    let offset=0;
    for(const mesh of items){
      matrix.multiplyMatrices(inverse,mesh.matrixWorld);normalMatrix.getNormalMatrix(matrix);
      const {index,attributes:{position,normal:n}}=mesh.geometry;
      for(let i=0;i<(index?.count??position.count);i++){
        const j=index?index.getX(i):i;
        point.fromBufferAttribute(position,j).applyMatrix4(matrix);
        normal.fromBufferAttribute(n,j).applyMatrix3(normalMatrix).normalize();
        pos.set([point.x,point.y,point.z],offset);norms.set([normal.x,normal.y,normal.z],offset);offset+=3;
      }
      mesh.removeFromParent();
      if(!Array.from(shapes.values()).includes(mesh.geometry))mesh.geometry.dispose();
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('normal',new THREE.BufferAttribute(norms,3));
    object(parent,geo,items[0].material,0,0,0,items[0].castShadow);
  }
}

export function disposeGroup(g) {
  g.traverse(o=>{
    if(o.geometry&&!Array.from(shapes.values()).includes(o.geometry))o.geometry.dispose();
    if(o.isSprite)o.material.dispose();
  });
  g.removeFromParent();
}

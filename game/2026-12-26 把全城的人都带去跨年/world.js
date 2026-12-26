const G=THREE,world=document.querySelector('#world'),sky=document.querySelector('#sky'),sc=sky.getContext('2d');
let renderer;
try{renderer=new G.WebGLRenderer({canvas:world,alpha:true,antialias:true,powerPreference:'high-performance'})}catch(e){document.querySelector('#loading').textContent='请在支持 WebGL 的浏览器中开启硬件加速';throw e}
const scene=new G.Scene(),eye=new G.PerspectiveCamera(55,1,1,2800),V=G.Vector3,unit=new V(1,1,1),vec=new V(),quat=new G.Quaternion(),mat4=new G.Matrix4(),rot=new G.Euler();
scene.fog=new G.FogExp2(0x602662,.00084);
scene.add(new G.HemisphereLight(0xffe8fc,0x895792,.57));
function sun(x,y,z,col,s){let l=new G.DirectionalLight(col,s);l.position.set(x,y,z);scene.add(l)}
sun(-4,8,6,0xffd1a5,.87);sun(4,3,-5,0xff6b7e,.82);sun(6,2,1,0x6de6ff,.41);
const cube=new G.BoxGeometry(),cyl=new G.CylinderGeometry(1,1,1,16),bulb=new G.SphereGeometry(1,9,6),cone=new G.CylinderGeometry(.04,1,1,12),band=new G.TorusGeometry(1,.061,6,36),flat=new G.PlaneGeometry(),face=new G.MeshBasicMaterial({vertexColors:true}),cache3=new Map();
function color3(f){if(!cache3.has(f))cache3.set(f,new G.Color(f));return cache3.get(f)}
const obj=new G.Object3D();
function transform(x,y,z,w,h,d,rx=0,ry=0,rz=0){
 obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix();return obj.matrix
}
function group(parent=scene,x=0,y=0,z=0){let g=new G.Group();parent.add(g);g.position.set(x,y,z);return g}
function mesh(g,m,parent=scene,x=0,y=0,z=0){let a=new G.Mesh(g,m);a.position.set(x,y,z);parent.add(a);return a}
function texture(w,h,fn){let el=document.createElement('canvas');el.width=w;el.height=h;fn(el.getContext('2d'),w,h);let m=new G.CanvasTexture(el);m.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());return m}
function plate(p,map,x,y,z,w,h,ground=false,shine=false,col=0xffffff){
 let m=mesh(flat,new G.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:col,blending:shine?G.AdditiveBlending:G.NormalBlending}),p,x,y,z);
 m.scale.set(w,h,1);if(ground)m.rotation.x=-PI/2;return m
}
const halo=texture(128,128,(a)=>{let g=a.createRadialGradient(64,64,0,64,64,64);[1,.59,.25,.1,0].forEach((v,i)=>g.addColorStop([0,.13,.36,.62,1][i],'rgba(255,255,255,'+v+')'));a.fillStyle=g;a.fillRect(0,0,128,128)});
const shadowTex=texture(64,64,a=>{let g=a.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#090831e0');g.addColorStop(.58,'#080526a0');g.addColorStop(1,'#10072a00');a.fillStyle=g;a.fillRect(0,0,64,64)});
function pool(p,x,z,r,f,alpha=.63){let m=plate(p,halo,x,.55,z,r,r,true,true,f);m.material.opacity=alpha;return m}
function shine(p,x,y,z,r,f){let s=new G.Sprite(new G.SpriteMaterial({map:halo,color:f,blending:G.AdditiveBlending,depthWrite:false,opacity:.76}));p.add(s);s.position.set(x,y,z);s.scale.set(r,r,1);return s}
// Bake key, fill and rim on static architecture. Each block uses one indexed draw.
let batch;
class Model{
 constructor(){this.p=[];this.c=[];this.a=[];batch=this}
 add(g,x,y,z,w,h,d,f,rx=0,ry=0,rz=0,lit=true){
  let m=transform(x,y,z,w,h,d,rx,ry,rz),n=g.attributes.normal,b=g.attributes.position,c=color3(f),i0=this.p.length/3;
  for(let i=0;i<b.count;i++){
   vec.fromBufferAttribute(b,i).applyMatrix4(m);this.p.push(vec.x,vec.y,vec.z);
   vec.fromBufferAttribute(n,i).applyQuaternion(obj.quaternion);
   let k=lit?.58+.31*max(0,vec.y)+.29*max(0,vec.z)+.18*max(0,-vec.x):1;
   this.c.push(c.r*k,c.g*k,c.b*(lit?k+.085:k))
  }
  for(let i of g.index.array)this.a.push(i+i0)
 }
 bake(parent){
  let g=new G.BufferGeometry();g.setAttribute('position',new G.Float32BufferAttribute(this.p,3));g.setAttribute('color',new G.Float32BufferAttribute(this.c,3));g.setIndex(this.a);
  return mesh(g,face,parent)
 }
}
const box=(x,y,z,w,h,d,f,rz=0,ry=0,rx=0)=>batch.add(cube,x,y,z,w,h,d,f,rx,ry,rz),
ball=(x,y,z,r,f,sy=1)=>batch.add(bulb,x,y,z,r,r*sy,r,f),
disk=(x,y,z,r,h,f,front=false)=>batch.add(cyl,x,y,z,r,h,r,f,front?PI/2:0),
rim=(x,y,z,r,f)=>batch.add(band,x,y,z,r,r,r,f,0,0,0,false),
lit=(x,y,z,w,h,d,f,rz=0,ry=0)=>batch.add(cube,x,y,z,w,h,d,f,0,ry,rz,false);
function ring3(parent,r,w,f,y=.4){let m=mesh(new G.RingGeometry(r-w,r,100),new G.MeshBasicMaterial({color:f,transparent:true,depthWrite:false}),parent,0,y,0);m.rotation.x=-PI/2;return m}
function project(x,y,z){vec.set(x,y,z).project(eye);return {x:(1+vec.x)*200,y:(1-vec.y)*H*.5,ok:vec.z<1&&vec.z>0}}
let intro=0,ending=0,viewW,viewH,lookX,lookZ,altitude;
const mix=(a,b,t)=>a+(b-a)*t, smooth=x=>x*x*(3-2*x);
let resolution,fullResolution,slowFrames=0,stableFrames=0;
function setResolution(value){
 resolution=value;
 renderer.setSize(round(viewW*value),round(viewH*value),false)
}
function adaptResolution(d){
 if(!started||mode!=='play'||document.hidden||d<=0||elapsed<1.5)return;
 slowFrames=d>.032?slowFrames+1:max(0,slowFrames-.5);
 stableFrames=d<.022?stableFrames+1:0;
 if(slowFrames>=25&&resolution>1.45){setResolution(max(1.45,resolution-.35));slowFrames=stableFrames=0}
 if(stableFrames>270&&resolution<fullResolution){setResolution(min(fullResolution,resolution+.2));slowFrames=stableFrames=0}
}
function resizeScene(w,h){
 viewW=w;viewH=h;eye.aspect=w/h;eye.updateProjectionMatrix();
 fullResolution=min(max(2.25,devicePixelRatio+.5),3,sqrt(3050000/(w*h)));
 setResolution(fullResolution);slowFrames=stableFrames=0;
 let width=round(w*fullResolution);
 sky.width=width;sky.height=round(h*fullResolution);sc.setTransform(width/400,0,0,width/400,0,0)
}
function camera(){
 intro=started?smooth(min(1,elapsed/1.15)):0;ending=smooth(min(1,celebrate/1.6));
 let t=intro*(1-ending),d=clamp(1.97*eye.aspect,.87,1.16),s=cam.zoom,
  x=mix(3*sin(time*.47),cam.x+cam.panX,intro),z=mix(152,cam.y+cam.panY,intro);
 lookX=x=mix(x,0,ending);lookZ=z=mix(z,127,ending);
 let a=mix(.252,.847,t)-ending*.055,h=mix(66,244*s,t)-ending*11,
 depth=mix(141,211*s,t)+ending*16;
 altitude=h;eye.fov=2*atanFov( d,t );eye.updateProjectionMatrix();
 let orbit=.068*sin(time*.53)*(1-t)+ending*.146*sin(celebrate*.99);
 eye.position.set(x+sin(orbit)*depth,h,z+cos(orbit)*depth);eye.rotation.set(-a,orbit,0,'YXZ');eye.updateMatrixWorld();
 scene.fog.color.set(gig.skyColor);scene.fog.density=mix(.00088,.00054,t);
}
function atanFov(d,t){return Math.atan(mix(.535,.568,t)/d)*180/PI}
function skyShow(){
 if(intro===1&&!celebrate)return;
 let a=sc,h=H*.59;
 a.clearRect(0,0,400,H);let bg=a.createLinearGradient(0,0,0,h);
 ['#100c3a',gig.skyColor,gig.skyColor,'#fc7051','#5e1a59'].forEach((f,i)=>bg.addColorStop(i*.25,f));a.fillStyle=bg;a.fillRect(0,0,400,h);
 let rand=rng(88);
 for(let i=0;i<90;i++){a.fillStyle='rgba(255,230,166,'+(.5+.45*sin(time*2+i))+')';a.fillRect(400*rand(),rand()*h,1.5,1.5)}
 let colors=['#ffd052','#ff4677','#48eaff','#ff962e','#fc9aff','#fff7be'];
 a.globalCompositeOperation='lighter';
 for(let j=0;j<(celebrate?11:6);j++){
  let t=(time*.67+.21*j+.28)%1,x=(j*143+58)%400,y=H*(.09+((j*7)%5)*.034),r=42+rand()*49;
  let f=colors[j%6];a.globalAlpha=1-t*t;a.strokeStyle=f;
  for(let i=0;i<55;i++){
   let angle=i*2.4,rad=r*(.4+.61*rand()),v=rad*cos(angle),u=rad*sin(angle);
   a.beginPath();for(let k=0;k<=6;k++){
    let h=max(0,t-k*.031),b=1-(1-h)**3;a.lineTo(x+v*b,y+u*b+47*h*h)
   }a.lineWidth=1.5;a.stroke();a.globalAlpha*=.28;a.lineWidth=4;a.stroke();a.globalAlpha/=.28;a.fillStyle='#fff4c3';a.fillRect(x+v*(1-(1-t)**3),y+u*(1-(1-t)**3)+47*t*t,1.6,1.6)
  }
 }a.globalAlpha=1;a.globalCompositeOperation='source-over'
}
function pavement(){
 let map=texture(min(4096,renderer.capabilities.maxTextureSize),min(4096,renderer.capabilities.maxTextureSize),(a,w)=>{
  let r=rng(121);a.translate(w/2,w/2);a.scale(w/1520,w/1520);
  function fill3(f,x,y,b,h){a.fillStyle=f;a.fillRect(x,y,b,h)}
  function path(f,s){a.lineWidth=s;a.strokeStyle=f;a.stroke()}
  function circle3(radius,f,s){a.beginPath();a.arc(0,0,radius,0,T);path(f,s)}
  fill3('#302351',-760,-760,1520,1520);
  for(let i=-760;i<760;i+=16)for(let j=-760;j<760;j+=16)fill3(['#483664','#443466','#423163','#3c3164'][floor(r()*4)],i,j,15.6,15.6)
  if(!gig.id){
  for(let i=0;i<4;i++){
   a.rotate(PI/4);fill3('#1d1945',-53,-1090,106,2180);
   for(let k of [-1,1]){
    fill3('#85789c',k*53,-1090,1.5,2180);fill3('#fdb261',k*49,-1090,1.3,2180);
    fill3('#e55565',k*46,-1090,.75,2180);
    for(let y=-1080;y<1080;y+=17)fill3('#ffefa3',k*50-1,y,2.3,3)
   }
   for(let j=-1080;j<1080;j+=12){
    fill3(['#34325e','#32305b','#343361'][floor(r()*3)],-44,j,88,11.8);
    fill3('#e7d8d0',-1,j,2,5)
   }
   for(let y of [-566,-471,-287,-163,163,287,471,566])for(let j=-36;j<=36;j+=9)fill3('#aba2bd',j-2.5,y,5,11)
  }
  circle3(HALO,'#1c1744',94);circle3(HALO,'#453164',86);
  for(let r of [HALO+42,HALO-42]){circle3(r,'#ff6a3c',3);circle3(r,'#fff695',1)}
  a.setLineDash([9,16]);circle3(HALO,'#fff2b6',2);a.setLineDash([]);
  circle3(345,'#222043',88);circle3(345,'#3b315e',83);circle3(386,'#ffb866',1);circle3(305,'#ffa343',1);
  a.setLineDash([7,8]);circle3(345,'#ddd3db',1.7);a.setLineDash([]);
  }else{
   // Connect the same points used by the map, recruiting triggers and route planner.
   a.save();a.lineJoin=a.lineCap='round';
   function paint(l,f,size){
    a.beginPath();for(let [x,y] of l)a.lineTo(x,y);
    if(l[0][0]===l[l.length-1][0]&&l[0][1]===l[l.length-1][1])a.closePath();
    path(f,size)
   }
   let base=['','#203560','#1c4050','#502745','#19365a','#35446d','#502344','#3a2043'][gig.id];
   let routes=district.roads;
   for(let [f,w] of [['#1c113b',92],[gig.color,87],[base,83]])for(let l of routes)paint(l,f,w);
   for(let i=0;i<routes.length;i++){
    let l=routes[i];
    if(i<2){paint(l,i?'#ffa748':gig.color,83);paint(l,base,78)}
    a.setLineDash([8,14]);paint(l,'#fff3ceab',2.3);a.setLineDash([])
   }
   for(let [x,y] of district.nodes){
    a.beginPath();a.arc(x,y,48,0,T);a.fillStyle=base;a.fill();path(gig.color+'77',1.8)
   }
   a.restore()
  }
  a.beginPath();a.arc(0,0,116,0,T);a.fillStyle='#531849';a.fill();circle3(116,'#ffbd28',6);circle3(116,'#fffaca',2);circle3(107,'#ff9560',1);
  a.save();a.beginPath();a.arc(0,0,100,0,T);a.clip();
  for(let i=-100;i<=100;i+=10)for(let j=-100;j<=100;j+=10)fill3(['#e84464','#81366d','#fa8356','#bf2952','#72236d','#5f4c9c'][floor(r()*6)],i,j,9.6,9.6);
  a.restore();circle3(100,'#fff0ab',2);
  // Pool and break reflected lantern light into narrow wet paving streaks.
  a.globalCompositeOperation='lighter';
  for(let i=0;i<8;i++){
   a.rotate(PI/4);
   for(let j=-2;j<=2;j++){
    let x=19*j,y=102+r()*42;
    for(let k=0;k<120;k++){
     a.globalAlpha=.058+r()*.144;
     fill3(j===0?'#ea8648':j%2?'#e83b54':'#efab53',x+r()*12-6,y+r()*(j===0?55:130),r()*7+.4,.66)
    }
   }
  }a.globalAlpha=1;a.globalCompositeOperation='source-over';
  for(let i=0;i<18000;i++){let x=r()*1520-760,y=r()*1520-760;fill3('#ffc49c14',x,y,3*r(),.34)}
  for(let i=0;i<1700;i++){let x=r()*1500-750,y=r()*1500-750;fill3(inks[i%6],x,y,.6+r()*1.5,.7)}
  for(let i of [-1,1]){fill3('#ffd275',-755,748*i,1510,3);fill3('#ffd275',748*i,-755,3,1510)}
 });
 if(roadTint){roadTint.material.map.dispose();roadTint.material.map=map;return}
 let m=mesh(new G.PlaneGeometry(1520,1520),new G.MeshBasicMaterial({map}));m.rotation.x=-PI/2;roadTint=m;
 let sea=mesh(new G.PlaneGeometry(3500,3500),new G.MeshBasicMaterial({color:0x171843}),scene,0,-5,0);sea.rotation.x=-PI/2
}
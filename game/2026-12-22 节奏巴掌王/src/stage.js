import * as T from './vendor/three.module.js'
export {T}
export function engine(el){
 let scene=new T.Scene(),cam=new T.OrthographicCamera(-4,4,6,-6,.1,130),r=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 el.prepend(r.domElement);cam.position.z=30
 function size(){let W=el.clientWidth,H=el.clientHeight,h=8*H/W
 r.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(1450000/W/H)));r.setSize(W,H);cam.top=h/2;cam.bottom=-h/2;cam.updateProjectionMatrix();return h}
 let light=new T.DirectionalLight(0xfff3e4,2.18);light.position.set(-5,9,6)
 let rim=new T.DirectionalLight(0xb5edff,2.45);rim.position.set(4,3,-5)
 scene.add(light,rim,new T.HemisphereLight(0xfffaff,0xffceeb,1.81))
 return {scene,cam,r,size,draw(){r.render(scene,cam)}}}
const materials=new Map(),geo=new Map()
export function mat(color,shine=.37){
 if(typeof color==='object')return color
 let id=color+':'+shine
 if(!materials.has(id))materials.set(id,new T.MeshStandardMaterial({color,roughness:shine}))
 return materials.get(id)}
export function pos(o,x,y,z){o.position.set(x,y,z);return o}
export function add(p,g,c,x=0,y=0,z=0){let o=new T.Mesh(g,mat(c));p.add(o);return pos(o,x,y,z)}
export function group(p,x=0,y=0,z=0){let o=new T.Group();p.add(o);return pos(o,x,y,z)}
let sphere=new T.SphereGeometry(1,24,16)
export function ball(p,c,x,y,z,w,h=w,d=w){let o=add(p,sphere,c,x,y,z);o.scale.set(w,h,d);return o}
export function ring(p,c,x,y,z,r,t){let key='r'+r+'/'+t;if(!geo.has(key))geo.set(key,new T.TorusGeometry(r,t,9,48));return add(p,geo.get(key),c,x,y,z)}
export function cyl(p,c,x,y,z,r,h,b=r){let key='c'+[r,h,b];if(!geo.has(key))geo.set(key,new T.CylinderGeometry(r,b,h,32));return add(p,geo.get(key),c,x,y,z)}
export function box(p,c,x,y,z,w,h,d,r=.05){
 r=Math.min(r,w*.48,h*.48,d*.48)
 let key=[w,h,d,r].join()
 if(!geo.has(key)){
 let a=w/2-r,b=h/2-r,s=new T.Shape()
 s.moveTo(-a,-b);s.lineTo(a,-b);s.lineTo(a,b);s.lineTo(-a,b);s.closePath()
 let g=r?new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSegments:4,bevelSize:r,bevelThickness:r,steps:1}).center():new T.BoxGeometry(w,h,d)
 geo.set(key,g)}
 return add(p,geo.get(key),c,x,y,z)}
export function star(p,c,x,y,z,r){
 let s=new T.Shape()
 for(let i=0;i<10;i++){let a=i*Math.PI/5,k=r*(i%2?.52:1);s[i?'lineTo':'moveTo'](Math.sin(a)*k,Math.cos(a)*k)}
 s.closePath()
 return add(p,new T.ExtrudeGeometry(s,{depth:.026,bevelSize:.012,bevelThickness:.01,bevelSegments:2}),c,x,y,z)}
export function tube(p,c,points,r){return add(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),Math.max(14,points.length*2),r,8,false),c)}
export function flat(color){return new T.MeshBasicMaterial({color})}
export function soft(p,x,y,z,w,d,opacity=.32){
 let c=document.createElement('canvas');c.width=c.height=64;let g=c.getContext('2d'),l=g.createRadialGradient(32,32,0,32,32,32);l.addColorStop(0,'#261528');l.addColorStop(.48,'#2c1632b0');l.addColorStop(1,'#23113000');g.fillStyle=l;g.fillRect(0,0,64,64)
 let m=add(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity,depthWrite:false}),x,y,z);return m}
export function bursts(scene){
 let colors=[0xffcf1e,0xff505c,0xffffff,0x6bfbff].map(flat),pool=Array.from({length:66},(_,i)=>{let o=i%5?box(scene,colors[i%4],0,0,0,.064,.16,.03,0):star(scene,colors[0],0,0,0,.16);o.visible=false;return o})
 let cursor=0
 return {fire(x,y,n=18){
 for(let i=0;i<n;i++){let o=pool[cursor++%pool.length],a=Math.random()*6.28,v=3+Math.random()*7
 o.visible=true;pos(o,x,y,6);o.userData={x:v*Math.cos(a),y:v*Math.sin(a)+4,life:.64}}},tick(dt){for(let o of pool)if(o.visible){
 let v=o.userData;v.life-=dt;v.y-=24*dt;o.position.x+=v.x*dt;o.position.y+=v.y*dt;o.rotation.z+=dt*11;o.rotation.y+=dt*8;o.visible=v.life>0;o.scale.setScalar(Math.max(.01,Math.min(1,v.life*4)))}}}}


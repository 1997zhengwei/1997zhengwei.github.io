import * as T from 'three';
import {mat,mesh,rbox,tex,palm,shack,playerCar,copCar,pickup} from './models.mjs';
const box=(w,h,d,c,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),mat(c),x,y,z);
const ground=(w,d,m,x,y,z)=>mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),m,x,y,z,false);
const halo=tex(96,96,c=>{
  let g=c.createRadialGradient(48,48,1,48,48,48);
  for(const [s,a] of [[0,1],[.32,.65],[.76,.16],[1,0]])g.addColorStop(s,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,96,96);
});
const light=(color,add=true)=>new T.MeshBasicMaterial({color,map:halo,transparent:true,depthWrite:false,toneMapped:false,blending:add?T.AdditiveBlending:T.NormalBlending});
export function shadow(o,w=5.2,d=7.7){
  const s=ground(w,d,light('#231e42',false),0,.105,0);s.material.opacity=.75;o.add(s);return s;
}
export function beacon(o){
  shadow(o);
  const lamps=[o.userData.red,o.userData.blue].map((bar,i)=>{
    const color=i?'#127bff':'#ff183c';
    const h=new T.Sprite(new T.SpriteMaterial({map:halo,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
    bar.add(h);h.scale.set(2.4,1.8,1);
    const g=ground(6.5,7,light(color),i?1.8:-1.8,.12,0);o.add(g);
    return {bar,h,g};
  });
  o.userData.flash=(phase,dead=false)=>lamps.forEach(({bar,h,g},i)=>{
    const on=phase>0?i===0:i===1;
    bar.material.emissiveIntensity=dead?0:on?3:.15;
    h.visible=g.visible=!dead&&on;g.material.opacity=.48;
  });
  return o;
}
const icing=tex(256,256,c=>{
 const blob=(r,y,color)=>{
  c.beginPath();
  for(let i=0;i<=180;i++){
   const a=i*Math.PI/90,v=r*(.88+.06*Math.sin(8*a)+.044*Math.sin(13*a)+.05*Math.cos(5*a));
   c.lineTo(128+Math.cos(a)*v,y+Math.sin(a)*v);
  }
  c.closePath();c.fillStyle=color;c.fill();
 };
 blob(119,130,'#b63560');blob(116,126,'#ff7899');blob(109,122,'#ffbbd6');
 for(let i=0;i<33;i++){
   let a=i*2.4,r=Math.sqrt(i/33)*111;c.save();c.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);c.rotate(a);
   c.fillStyle=['#fff5d2','#ff5581','#56cbd9','#ffcf28'][i%4];c.fillRect(-5,-2,10,4);c.restore();
 }
});
export function spill(){
 const g=ground(7.4,7.4,new T.MeshBasicMaterial({map:icing,transparent:true,depthWrite:false}),0,.1,0);
 for(let i=0;i<7;i++){
  const a=i*2.4;
  const b=mesh(new T.SphereGeometry(.46-i*.034,10,7),mat(i%2?'#ffaccd':'#fff1cc'),Math.cos(a)*2.44,.1,Math.sin(a)*2.44,false);
  b.scale.y=.52;g.add(b);
 }
 return g;
}
export function wheel(){
 const root=new T.Group(),axle=new T.Group();axle.position.y=10;root.add(axle);
 for(let s of [-1,1])root.add(box(.62,11,.65,'#1398ad',s*2,5,0).rotateZ(s*.39));
 for(const r of [7.8,7.1])axle.add(mesh(new T.TorusGeometry(r,.17,6,48),mat('#fff4d6')));
 axle.add(mesh(new T.CylinderGeometry(1.25,1.25,1.4,20).rotateX(1.57),mat('#ffbb00')));
 const cabins=[];
 for(let k=0;k<12;k++){
   const a=k*Math.PI/6,x=Math.sin(a)*7.8,y=Math.cos(a)*7.8;
   if(k<6)axle.add(box(.16,15.6,.15,'#ff7252',0,0,0).rotateZ(-a));
   const car=mesh(rbox(1.85,1.45,1.4,.38),mat(['#ff4355','#ffb715','#18cdaa','#4290fb'][k%4]),x,y,.12);
   car.add(box(1.59,.52,1.44,'#255883',0,.14,0));axle.add(car);cabins.push(car);
 }
 root.userData.tick=t=>{axle.rotation.z=t*.12;for(const c of cabins)c.rotation.z=-t*.12};
 return root;
}
export function boardwalk(renderer,environment){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.2,180);
 scene.environment=environment;scene.environmentIntensity=.26;scene.fog=new T.Fog('#b7e8ff',40,112);
 scene.background=tex(8,256,(c,w,h)=>{const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#3bbafb');grad.addColorStop(.43,'#c5f6ff');grad.addColorStop(1,'#fff1cb');c.fillStyle=grad;c.fillRect(0,0,w,h)});
 const sun=new T.DirectionalLight('#ffefd0',2.15);sun.position.set(8,15,7);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:52});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.mapSize.set(1024,1024);
 scene.add(sun,new T.HemisphereLight('#fffaff','#efa578',1.62));
 scene.add(ground(180,180,mat('#24c9e4'),0,-.7,0),ground(26,90,mat('#ffdc98'),0,-.05,-20),ground(13,89,mat('#384b63'),0,0,-20));
 for(const s of [-1,1]){
  scene.add(box(.17,.02,82,'#fff7c9',s*5.7,.015,-16));
  for(let i=0;i<21;i++)scene.add(box(.55,.29,1.7,i%2?'#ff5049':'#fffae7',s*6.35,.10,6-i*1.7));
  for(let i=0;i<4;i++){const tree=palm();tree.scale.setScalar(.72+i*.12);tree.position.set(s*(7.5+i*.48),0,-3-i*8);tree.rotation.y=i*1.24;scene.add(tree)}
  for(let i=0;i<5;i++)scene.add(cloud(s,i));
 }
 function cloud(s,i){const o=mesh(new T.IcosahedronGeometry(3.8+i%2,1),mat('#fffef8'),s*(6+i*4),10+Math.sin(i)*1.6,-43-i*2,false);o.scale.set(1.8,.54,1);return o}
 // Distant seaside skyline behind the palms.
 for(let i=0;i<14;i++){
   const h=4+((i*17)%9),x=(i-7)*4.2;
   scene.add(box(4,h,5,['#44c5ce','#f57453','#ffc14c','#4693d1'][i%4],x,h/2,-47));
   scene.add(box(4.3,.4,5.1,'#fef1c1',x,h,-47));
   for(let j=0;j<3;j++)scene.add(box(.66,h-.6,.14,'#1c6893',x-1.12+j*1.12,h/2,-44.45));
 }
 const ride=wheel();ride.position.set(8,0,-31);scene.add(ride);
 scene.add(shack({w:6,h:8,d:4,x:-9,z:-13,color:'#22c7c3',roof:'#ff7845'}));
 const lanes=Array.from({length:13},(_,i)=>{let m=box(.25,.02,2.9,'#fff4bb',0,.022,-5*i);scene.add(m);return m});
 const cops=[-1,1].map(s=>{let o=beacon(copCar('patrol'));scene.add(o);return o});
 const models=new Map(),stain=spill();scene.add(stain);
 const shield=mesh(new T.SphereGeometry(3.25,26,16),new T.MeshStandardMaterial({color:'#67faff',transparent:true,opacity:.3,roughness:.06,depthWrite:false}),0,1.7,0,false);scene.add(shield);
 const waves=[0,1,2].map(()=>{let m=mesh(new T.TorusGeometry(1,.045,6,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true}),0,.45,0,false);scene.add(m);return m});
 const coins=waves.map(()=>{const m=pickup('coin');scene.add(m);return m});
 let hero,kind,elapsed=0;
 function choose(car,paint){
   if(hero)hero.visible=false;
   if(!models.has(car.id)){
     const obj=playerCar(car.id,paint);obj.userData.contact=shadow(obj);models.set(car.id,obj);scene.add(obj);
   }
   hero=models.get(car.id);hero.visible=true;hero.userData.setPaint(paint);kind=car.skill;elapsed=0;
 }
 function draw(dt,now,aspect){
   if(!hero)return;
   elapsed+=dt;const t=elapsed%3.7,f=Math.min(1,Math.max(0,(t-.36)/1.3)),power=Math.sin(f*Math.PI),phase=now*2;
   const leap=(kind==='bounce'||kind==='rocket')?power:0,boost=kind==='dash'||kind==='rocket';
   const y=leap*1.7,ice=kind==='cone',x=ice?-.22:0;
   ride.userData.tick(now);
   for(let i=0;i<lanes.length;i++)lanes[i].position.z=6-i*5+now*8%5;
   hero.position.set(x,y,boost?power*.78:0);
   hero.rotation.set(-leap*.15,-.79+Math.sin(phase*.5)*.13-.23*Math.max(0,1-elapsed*3),0);
   const u=hero.userData;u.contact.position.y=.10-y;u.contact.visible=y<.06;
   u.body.position.y=Math.sin(now*9)*.023;u.body.rotation.z=.025*Math.sin(phase);
   for(const item of u.spin)if(item.ax==='y')item.o.rotation.y+=dt*item.sp;
   u.wheels.forEach(o=>o.rotation.x+=dt*7);
   u.flame.visible=boost&&power>.01;
   u.flame.scale.setScalar(1+power*.54);
   if(kind==='rocket')u.flame.position.y=1.85;
   cops.forEach((o,i)=>{
    const s=i?1:-1,knock=kind==='horn'?power:0;
    o.position.set(s*(3.25+Math.sin(phase+i)*.37+knock*1.6),0,-6.2+Math.sin(phase+i)*.7-knock*3);
    o.rotation.y=-s*.27+(ice&&i?f*Math.PI*2:0);
    o.userData.flash(Math.sin(now*11+i*3),kind==='emp'&&power>.15);
    o.userData.wheels.forEach(w=>w.rotation.x+=dt*6);
   });
   stain.visible=ice&&power>.005;stain.position.set(2.9,.1,-4.7);stain.scale.setScalar(Math.min(1,power*3));
   shield.visible=kind==='shield'&&power>.01;shield.scale.setScalar(.8+power*.32);
   waves.forEach((o,i)=>{
     const k=(f*1.8+i/3)%1;
     o.visible=(kind==='horn'||kind==='emp')&&power>.02;
     o.material.color.set(kind==='horn'?'#ffdd37':'#35ffff');o.material.opacity=1-k;o.scale.setScalar(.2+k*8);
     const coin=coins[i];coin.visible=kind==='magnet'&&power>.02;coin.position.set((i-1)*5*(1-k),1+Math.sin(k*3),-4*(1-k));coin.rotation.y=phase*3;
   });
   cam.aspect=aspect;cam.fov=46;cam.updateProjectionMatrix();
   const dist=Math.max(ice?17.7:14.3,8.85/aspect);
   cam.position.set(0,ice?6.1:5,dist);
   cam.lookAt(0,(ice?3.1:2.05)-dist*(aspect>.61 ? .108 : .058),0);
   renderer.render(scene,cam);
 }
 return {draw,choose};
}

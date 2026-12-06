// Instanced dogs and people: every body part of every dog is one instance of a shared mesh,
// so a hand full of dogs plus the whole town costs a few dozen draw calls.
import * as T from 'three';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
const M=new T.Matrix4(),Bm=new T.Matrix4(),Hm=new T.Matrix4(),Lm=new T.Matrix4(),P=new T.Matrix4(),X=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3(),C=new T.Color();
// Proportions of a size-1 dog (metres), plus its colours.
export const SHAPE={
 chi:{body:[.36,.3,.5],leg:.26,head:[.4,.36,.34],snout:.55,ear:'big',tail:'thin',coat:'#e9c38e',belly:'#f8e8cf',muzzle:'#f3d6ae',tailc:'#e0b47c'},
 dach:{body:[.32,.3,.98],leg:.15,head:[.3,.28,.32],snout:1.25,ear:'flop',tail:'thin',coat:'#93512c',belly:'#c47b4a',muzzle:'#7a4024',tailc:'#82462a',earc:'#6a361e'},
 corgi:{body:[.44,.34,.74],leg:.17,head:[.38,.34,.34],snout:.9,ear:'point',tail:'stub',coat:'#ec9a4c',belly:'#fff6ea',muzzle:'#fff6ea',tailc:'#ec9a4c'},
 shiba:{body:[.4,.36,.66],leg:.32,head:[.38,.35,.33],snout:.8,ear:'point',tail:'curl',coat:'#dd8c48',belly:'#fff4e4',muzzle:'#fff4e4',tailc:'#dd8c48'},
 golden:{body:[.44,.4,.8],leg:.36,head:[.37,.35,.35],snout:1,ear:'flop',tail:'plume',coat:'#ebb75e',belly:'#f6d692',muzzle:'#f2c97a',tailc:'#e6ad50',earc:'#d99e48'},
 husky:{body:[.44,.4,.78],leg:.38,head:[.37,.35,.35],snout:1,ear:'point',tail:'curl',coat:'#7f8896',belly:'#f6f6f2',muzzle:'#f6f6f2',tailc:'#7f8896'},
 lab:{body:[.44,.4,.8],leg:.36,head:[.37,.35,.36],snout:1.05,ear:'flop',tail:'thin',coat:'#2b2a30',belly:'#3a3940',muzzle:'#3a3940',tailc:'#2b2a30',earc:'#222128'},
 shepherd:{body:[.44,.42,.84],leg:.4,head:[.36,.35,.36],snout:1.15,ear:'point',tail:'plume',coat:'#2e2622',belly:'#c98a4a',muzzle:'#2e2622',tailc:'#3a2e26',earc:'#2e2622'},
 malinois:{body:[.42,.4,.8],leg:.42,head:[.35,.34,.35],snout:1.1,ear:'point',tail:'thin',coat:'#d49a5a',belly:'#e8b878',muzzle:'#2a2220',tailc:'#c08a4a',earc:'#2a2220'}
};
export const LEASH={nylon:['#ff5a6e','#3fa9f5','#ffc93c','#5fd08e','#b07cf0','#ff8a3c'],rainbow:null,gold:['#ffcf3f']};
function part(scene,geo,mat,max,colored=false,shadow=true){
 const m=new T.InstancedMesh(geo,mat,max);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=false;
 // Only parts painted per dog get a colour buffer; the rest keep their material colour.
 if(colored)for(let i=0;i<max;i++)m.setColorAt(i,C.set('#ffffff'));
 scene.add(m);return m;
}
const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.58,metalness:.04,...o});
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const loc=(out,x,y,z,rx,ry,rz,sx,sy,sz)=>{Q.setFromEuler(E.set(rx,ry,rz,'YXZ'));return out.compose(V.set(x,y,z),Q,S.set(sx,sy,sz))};

export function makeDogs(scene,max=60){
 const rb=new RoundedBoxGeometry(1,1,1,2,.18),box=new T.BoxGeometry(1,1,1);
 const hang=new T.BoxGeometry(1,1,1);hang.translate(0,-.5,0); // pivot at the top
 const up=new T.CylinderGeometry(.6,1,1,8);up.translate(0,.5,0);   // tail grows from its base
 const cone=new T.ConeGeometry(.5,1,4);cone.rotateY(Math.PI/4);cone.translate(0,.5,0);
 const N=max;
 const p={
  body:part(scene,rb,std('#fff'),N,true),belly:part(scene,rb,std('#fff'),N,true),head:part(scene,rb,std('#fff'),N,true),
  muzzle:part(scene,rb,std('#fff'),N,true),nose:part(scene,rb,std('#2a1d1a',{roughness:.3}),N,false,false),
  eye:part(scene,box,new T.MeshBasicMaterial({color:'#1c1414'}),N*2,false,false),shine:part(scene,box,new T.MeshBasicMaterial({color:'#ffffff'}),N*2,false,false),
  tongue:part(scene,rb,std('#ff7d8e'),N,false,false),
  earP:part(scene,cone,std('#fff'),N*2,true),earF:part(scene,rb,std('#fff'),N*2,true),inner:part(scene,cone,std('#ffb3b3'),N*2,false,false),
  leg:part(scene,hang,std('#fff'),N*4,true),paw:part(scene,rb,std('#fff'),N*4,true),tail:part(scene,up,std('#fff'),N*2,true)
 };
 // Outfits: one mesh per look, so the same sweater shows on every dog in your hand.
 const stripe=tex(64,64,(g)=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#ffffff':'#e8404f';g.fillRect(0,i*8,64,8)}});
 const knit=tex(128,64,(g)=>{g.fillStyle='#d8343f';g.fillRect(0,0,128,64);g.fillStyle='#2e8b57';g.fillRect(0,0,128,10);g.fillRect(0,54,128,10);g.fillStyle='#ffffff';
  for(let i=0;i<8;i++){const x=8+i*16;g.beginPath();g.moveTo(x,22);g.lineTo(x+6,32);g.lineTo(x,42);g.lineTo(x-6,32);g.fill()}for(let i=0;i<16;i++){g.fillRect(i*8+2,13,3,3);g.fillRect(i*8+2,48,3,3)}});
 const tux=tex(64,64,(g)=>{g.fillStyle='#22222e';g.fillRect(0,0,64,64);g.fillStyle='#ffffff';g.beginPath();g.moveTo(22,0);g.lineTo(42,0);g.lineTo(32,40);g.fill();g.fillStyle='#d42a3a';g.fillRect(26,2,12,7)});
 const vestT=tex(128,64,(g)=>{g.fillStyle='#1f3a7a';g.fillRect(0,0,128,64);g.fillStyle='#ffd84a';g.fillRect(0,40,128,8);g.fillStyle='#ffffff';g.font='900 22px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('POLICE',64,22)});
 const swatT=tex(128,64,(g)=>{g.fillStyle='#1c1d22';g.fillRect(0,0,128,64);g.fillStyle='#3a3c44';for(let i=0;i<6;i++)g.fillRect(i*22+4,44,16,14);g.fillStyle='#ffffff';g.font='900 24px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('SWAT',64,22)});
 const coats={vest:part(scene,rb,std('#fff',{map:vestT}),N),swatvest:part(scene,rb,std('#fff',{map:swatT,roughness:.45}),N),stripe:part(scene,rb,std('#fff',{map:stripe}),N),knit:part(scene,rb,std('#fff',{map:knit}),N),tux:part(scene,rb,std('#fff',{map:tux,roughness:.4}),N)};
 const hats={
  capTop:part(scene,new T.SphereGeometry(.5,14,8,0,Math.PI*2,0,Math.PI/2),std('#2f6fd6'),N),capBill:part(scene,rb,std('#2f6fd6'),N),capBtn:part(scene,rb,std('#ffffff'),N,false,false),
  santa:part(scene,new T.ConeGeometry(.5,1,14),std('#e0283a'),N),fur:part(scene,new T.TorusGeometry(.5,.18,8,18),std('#ffffff',{roughness:.9}),N),pom:part(scene,new T.IcosahedronGeometry(.5,1),std('#ffffff',{roughness:.9}),N),
  police:part(scene,new T.CylinderGeometry(.5,.42,1,16),std('#1f3a7a'),N),visor:part(scene,new T.CylinderGeometry(.5,.5,1,16,1,false,0,Math.PI),std('#14141a',{roughness:.3}),N),badge:part(scene,new T.CylinderGeometry(.5,.5,1,6),std('#ffcf3f',{roughness:.3,metalness:.3}),N,false,false),
  swat:part(scene,new T.SphereGeometry(.5,16,10,0,Math.PI*2,0,Math.PI/1.8),std('#1c1d22',{roughness:.4}),N),
  topHat:part(scene,new T.CylinderGeometry(.5,.5,1,16),std('#1e1e28',{roughness:.35}),N),topBrim:part(scene,new T.CylinderGeometry(.5,.5,1,18),std('#1e1e28',{roughness:.35}),N),topBand:part(scene,new T.CylinderGeometry(.5,.5,1,16),std('#d42a3a'),N,false,false)
 };
 const collars={badge:part(scene,new T.TorusGeometry(.5,.12,6,20),std('#1c1d22'),N,false,false),goldbadge:part(scene,new T.TorusGeometry(.5,.14,6,20),std('#ffcf3f',{roughness:.3,metalness:.3}),N,false,false),red:part(scene,new T.TorusGeometry(.5,.12,6,20),std('#e8303f'),N,false,false),bell:part(scene,new T.TorusGeometry(.5,.12,6,20),std('#2e8b57'),N,false,false),pearl:part(scene,new T.TorusGeometry(.5,.16,6,20),std('#fbf4ea',{roughness:.2,metalness:.2}),N,false,false)};
 const bell=part(scene,new T.IcosahedronGeometry(.5,1),std('#ffcf3f',{roughness:.26,metalness:.18}),N,false,false);
 const tag=part(scene,new T.CylinderGeometry(.5,.5,1,6),std('#ffcf3f',{roughness:.28,metalness:.3,emissive:'#5a3a00',emissiveIntensity:.4}),N*2,false,false),glass=part(scene,new T.BoxGeometry(1,1,1),std('#111116',{roughness:.15,metalness:.4}),N*3,false,false);
 const all=[...Object.values(p),...Object.values(coats),...Object.values(hats),...Object.values(collars),bell,tag,glass];
 function put(m,mat,color){const i=m.count;if(i>=m.instanceMatrix.count)return;m.count++;m.setMatrixAt(i,mat);if(color&&m.instanceColor)m.setColorAt(i,C.set(color))}
 function begin(){for(const m of all)m.count=0}
 function end(){for(const m of all){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
 /** o: {x,y,z,yaw,breed,size,phase,speed,pose:'walk'|'sit'|'pee'|'eat'|'bark'|'jump'|'lie', wag, wear:{hat,coat,collar}|null, t}
  *  returns the collar point in world space (for the leash). */
 const neck=new T.Vector3();
 function add(o){
  const sh=SHAPE[o.breed],k=o.size,[bw,bh,bl]=sh.body,pose=o.pose||'walk',sp=Math.min(1,(o.speed||0)/4.5),run=(o.speed||0)>4.6;
  const ph=o.phase||0,t=o.t||0;
  const legL=sh.leg,by=legL+bh*.3;
  let pitch=0,roll=0,bob=Math.abs(Math.sin(ph*2))*.03*sp,hp=0,hy=0;
  if(pose==='sit'){pitch=.5}else if(pose==='lie'){pitch=0}else if(pose==='pee'){roll=-.14}else if(pose==='eat'){hp=-.75}else if(pose==='bark'){hp=.32+Math.sin(t*16)*.12}else if(pose==='jump'){pitch=.35}
  if(run)pitch+=Math.sin(ph*2)*.12;
  const lie=pose==='lie'?legL*.75:pose==='sit'?legL*.5:0;
  M.compose(V.set(o.x,(o.y||0)+bob-lie,o.z),Q.setFromEuler(E.set(0,o.yaw,0)),S.set(k,k,k));
  // Body frame pivots on the hips so sitting drops the rear.
  const hip=bl*.36;
  loc(Lm,0,by,hip,pitch,0,roll,1,1,1);Bm.multiplyMatrices(M,Lm);loc(Lm,0,0,-hip,0,0,0,1,1,1);Bm.multiply(Lm);
  const B=(x,y,z,rx,ry,rz,sx,sy,sz)=>P.multiplyMatrices(Bm,loc(Lm,x,y,z,rx,ry,rz,sx,sy,sz));
  put(p.body,B(0,0,0,0,0,0,bw,bh,bl),sh.coat);
  put(p.belly,B(0,-bh*.22,-bl*.06,0,0,0,bw*.82,bh*.62,bl*.74),sh.belly);
  put(p.belly,B(0,.0,-bl*.46,0,0,0,bw*.7,bh*.7,bl*.14),sh.belly);
  const coat=o.wear&&coats[o.wear.coat];if(coat)put(coat,B(0,bh*.03,-bl*.06,0,0,0,bw*1.1,bh*1.1,bl*.62));
  // Head on a short neck, looking where the dog is going (or at its business).
  const hz=sh.head[2],hx=sh.head[0],hh=sh.head[1];
  loc(Lm,0,bh*.55,-bl/2-hz*.18,hp+(pose==='sit'?-.4:0)+(run?.1:0),hy,0,1,1,1);Hm.multiplyMatrices(Bm,Lm);
  const H=(x,y,z,rx,ry,rz,sx,sy,sz)=>P.multiplyMatrices(Hm,loc(Lm,x,y,z,rx,ry,rz,sx,sy,sz));
  put(p.head,H(0,0,0,0,0,0,hx,hh,hz),sh.coat);
  const sn=sh.snout;
  put(p.muzzle,H(0,-hh*.2,-hz/2-.06*sn,0,0,0,hx*.56,hh*.44,.2*sn),sh.muzzle);
  put(p.nose,H(0,-hh*.08,-hz/2-.16*sn,0,0,0,.08,.065,.06));
  for(const s of [-1,1]){put(p.eye,H(s*hx*.25,hh*.1,-hz/2-.004,0,0,0,.055,.07,.02));put(p.shine,H(s*hx*.25+.012,hh*.13,-hz/2-.012,0,0,0,.018,.018,.01))}
  if(pose==='bark'||run||o.pant)put(p.tongue,H(0,-hh*.42,-hz/2-.08*sn,.55,0,0,.075,.025,.11));
  const flap=run?Math.sin(ph*2)*.25:0;
  if(sh.ear==='flop'){for(const s of [-1,1])put(p.earF,H(s*(hx/2+.015),hh*.05,.03,0,0,s*(.12+flap),.06,.22,.13),sh.earc||sh.coat)}
  else{const big=sh.ear==='big';for(const s of [-1,1]){const ex=s*hx*(big?.36:.3),ey=hh*.38,rz=-s*(big?.65:.22)-s*flap*.4;
   put(p.earP,H(ex,ey,.02,0,0,rz,big?.17:.12,big?.24:.17,big?.06:.07),sh.earc||sh.coat);
   put(p.inner,H(ex,ey+.005,-.012,0,0,rz,(big?.17:.12)*.6,(big?.24:.17)*.7,.02))}}
  // Hat sits on top of the head.
  const hat=o.wear?.hat;
  if(hat==='cap'){put(hats.capTop,H(0,hh/2-.01,.01,0,0,0,hx*.86,hx*.6,hz*.86));put(hats.capBill,H(0,hh/2-.0,-hz/2-.03,.12,0,0,hx*.6,.03,hz*.42));put(hats.capBtn,H(0,hh/2+hx*.28,.01,0,0,0,.04,.03,.04))}
  else if(hat==='santa'){put(hats.santa,H(.02,hh/2+.16,.03,.25,0,-.22,hx*.7,.36,hx*.7));put(hats.fur,H(0,hh/2+.0,.01,Math.PI/2,0,0,hx*.74,hx*.74,hx*.6));put(hats.pom,H(.07,hh/2+.33,.08,0,0,0,.09,.09,.09))}
  else if(hat==='police'){put(hats.police,H(0,hh/2+.07,.01,0,0,0,hx*.82,.14,hx*.82));put(hats.visor,H(0,hh/2+.015,-hz*.18,0,Math.PI/2,0,hx*.62,.02,hx*.62));put(hats.badge,H(0,hh/2+.09,-hx*.41,Math.PI/2,0,0,.07,.015,.07))}
  else if(hat==='swat'){put(hats.swat,H(0,hh/2-.06,.01,0,0,0,hx*1.05,hx*.9,hz*1.05))}
  else if(hat==='tophat'){put(hats.topBrim,H(0,hh/2+.005,.01,0,0,0,hx*.95,.025,hx*.95));put(hats.topHat,H(0,hh/2+.1,.01,0,0,0,hx*.6,.2,hx*.6));put(hats.topBand,H(0,hh/2+.04,.01,0,0,0,hx*.62,.05,hx*.62))}
  // Collar between head and chest; the leash clips on its top.
  const col=o.wear?.collar;
  const cz=-bl/2+.02,cy=bh*.38;
  if(col&&collars[col]){put(collars[col],B(0,cy,cz,1.25,0,0,bw*.62,bw*.62,bw*.62));if(col==='bell')put(bell,B(0,cy-bw*.32,cz-bw*.2,0,0,0,.07,.07,.07));if(col==='pearl')put(bell,B(0,cy-bw*.32,cz-bw*.2,0,0,0,.055,.055,.055));if(col==='badge'||col==='goldbadge')put(tag,B(0,cy-bw*.3,cz-bw*.22,1.2,0,0,.11,.02,.11))}
  // face: sunglasses or a hero medal
  const face=o.wear?.face;
  if(face==='sunglasses'){for(const s of [-1,1])put(glass,H(s*hx*.25,hh*.1,-hz/2-.02,0,0,0,.12,.08,.02));put(glass,H(0,hh*.13,-hz/2-.02,0,0,0,hx*.7,.02,.02))}
  if(face==='medal')put(tag,B(0,cy-bw*.45,cz-bw*.32,1.1,0,0,.16,.025,.16));
  neck.set(0,cy+.03,cz).applyMatrix4(Bm);
  // Legs: diagonal pairs swing together; sitting folds the hind legs; peeing lifts one.
  const sw=(run?.85:.55)*sp,lw=.11*bw/.42+.02;
  const legs=[[-1,-1,Math.sin(ph)],[1,-1,-Math.sin(ph)],[-1,1,-Math.sin(ph)],[1,1,Math.sin(ph)]];
  for(const [sx,fz,w] of legs){
   let rx=w*sw*fz*-1,rz=0,len=legL,ly=-bh*.3+.02;
   if(pose==='sit'){if(fz>0){rx=1.3;len=legL*.8}else{rx=-pitch;len=legL*1.15}}
   else if(pose==='lie'){rx=fz<0?-1.4:1.3;len=legL*.9}
   else if(pose==='pee'&&fz>0&&sx>0){rz=1.25;rx=-.2}
   else if(pose==='jump'){rx=fz<0?-.9:.8}
   else if(run&&fz<0)rx=Math.sin(ph)*.9; else if(run)rx=Math.sin(ph+1.2)*.9;
   if(pose!=='sit'&&pose!=='lie'&&pitch)rx-=pitch;
   loc(Lm,sx*bw*.3,ly,fz*bl*.34,rx,0,sx*rz,1,1,1);X.multiplyMatrices(Bm,Lm);
   put(p.leg,P.multiplyMatrices(X,loc(Lm,0,0,0,0,0,0,lw,len,lw)),sh.coat);
   put(p.paw,P.multiplyMatrices(X,loc(Lm,0,-len+.025,-.02,0,0,0,lw*1.2,.06,lw*1.45)),sh.belly);
  }
  // Tail: wags faster the happier the dog.
  const wag=Math.sin(t*(o.wag?18:7)+ph)*(o.wag?.75:.3);
  const tl={thin:[.03,.3,-.65],plume:[.07,.34,-.8],curl:[.065,.24,.35],stub:[.06,.08,-.4]}[sh.tail];
  const tx=B(0,bh*.25,bl/2-.03,tl[2],wag,0,tl[0],tl[1],tl[0]);put(p.tail,tx,sh.tailc);
  if(sh.tail==='curl'){X.copy(P);put(p.tail,P.multiplyMatrices(X,loc(Lm,0,1,0,1.3,0,0,1,.7,1)),sh.tailc)}
  return neck;
 }
 return {begin,add,end};
}

// ---------- people: the walker, owners, a few neighbours ----------
export const LOOKS={
 me:{skin:'#f2c6a0',hair:'#2a1c18',legs:'#2f3550',shoes:'#ffffff'},
 owners:[{top:'#e8574a',legs:'#3d3b5c',hair:'#2a1f1c',skin:'#f0c39c',perm:1},{top:'#5d84c4',legs:'#272c38',hair:'#c9c9c4',skin:'#e2b48a',cap:1},{top:'#3f9a8a',legs:'#4a5470',hair:'#1c1716',skin:'#efc19b'},{top:'#f0b53c',legs:'#2f3a4c',hair:'#6a3a1a',skin:'#dca57c',perm:1},{top:'#b07cf0',legs:'#3a3248',hair:'#2a1f1c',skin:'#f3c9a4'},{top:'#ff8ab0',legs:'#3a3a52',hair:'#3a2418',skin:'#eab991',perm:1}]
};
export const ME_TOPS={hoodie:'#ff8a3c',puffer:'#3fb0e0',suit:'#2a2f45'};
export function makePeople(scene,max=40){
 const box=new T.BoxGeometry(1,1,1);box.translate(0,-.5,0);const cube=new T.BoxGeometry(1,1,1),rb=new RoundedBoxGeometry(1,1,1,2,.15);
 const P0={leg:part(scene,box,std('#fff'),max*2,true),shoe:part(scene,rb,std('#fff'),max*2,true),torso:part(scene,rb,std('#fff'),max,true),head:part(scene,rb,std('#fff'),max,true),hair:part(scene,rb,std('#fff'),max*2,true),
  perm:part(scene,new T.IcosahedronGeometry(.5,1),std('#fff',{flatShading:true}),max,true),cap:part(scene,new T.SphereGeometry(.5,12,8,0,Math.PI*2,0,Math.PI/2),std('#5a6a8a'),max),
  upper:part(scene,box,std('#fff'),max*2,true),fore:part(scene,box,std('#fff'),max*2,true),hand:part(scene,rb,std('#fff'),max*2,true),
  eye:part(scene,cube,new T.MeshBasicMaterial({color:'#241a22'}),max*3,false,false),blush:part(scene,cube,new T.MeshBasicMaterial({color:'#ff9a9a'}),max*2,false,false),
  hood:part(scene,rb,std('#fff'),max,true),zip:part(scene,cube,std('#fff'),max,true),tie:part(scene,cube,std('#d42a3a'),max,false,false),
  shirt:part(scene,cube,std('#ffffff'),max,false,false),
  mask:part(scene,cube,new T.MeshBasicMaterial({color:'#15151a'}),max,false,false),beanie:part(scene,new T.SphereGeometry(.5,12,8,0,Math.PI*2,0,Math.PI/2),std('#22222a'),max),sack:part(scene,new T.IcosahedronGeometry(.5,1),std('#b8864f',{flatShading:true}),max),cuff:part(scene,new T.TorusGeometry(.5,.12,6,14),std('#c8ccd4',{metalness:.5,roughness:.3}),max*2,false,false)};
 const all=Object.values(P0);
 function put(m,mat,color){const i=m.count;if(i>=m.instanceMatrix.count)return;m.count++;m.setMatrixAt(i,mat);if(color&&m.instanceColor)m.setColorAt(i,C.set(color))}
 const hand=new T.Vector3();
 /** p: {x,y,z,yaw,look,top,outfit,pose:{lean,legL,legR,aL:[pitch,roll,elbow],aR:[...],bob}} returns the right hand in world space */
 function add(p){
  const lk=p.look,k=p.scale||1,po=p.pose||{};
  Q.setFromEuler(E.set(po.lean||0,p.yaw,po.tilt||0,'YXZ'));M.compose(V.set(p.x,(p.y||0)+(po.bob||0),p.z),Q,S.set(k,k,k));
  const L=(x,y,z,rx,ry,rz,sx,sy,sz)=>P.multiplyMatrices(M,loc(Lm,x,y,z,rx,ry,rz,sx,sy,sz));
  for(const [s,w] of [[-1,po.legL||0],[1,po.legR||0]]){
   // knee bend: thigh and shin as one box but feet stay planted visually via a shoe at the end
   loc(Lm,s*.11,.82,0,w,0,0,1,1,1);X.multiplyMatrices(M,Lm);
   put(P0.leg,P.multiplyMatrices(X,loc(Lm,0,0,0,0,0,0,.17,.8,.2)),lk.legs);
   put(P0.shoe,P.multiplyMatrices(X,loc(Lm,0,-.8,-.05,-w,0,0,.2,.1,.3)),lk.shoes||'#3a3040');
  }
  const top=p.top||lk.top,out=p.outfit;
  put(P0.torso,L(0,1.1,0,0,0,0,out==='puffer'?.56:.48,.6,out==='puffer'?.36:.3),top);
  if(out==='hoodie'){put(P0.hood,L(0,1.4,.13,0,0,0,.42,.16,.14),top);put(P0.zip,L(0,1.1,-.152,0,0,0,.04,.5,.01),'#ffffff')}
  if(out==='puffer'){for(const y of [.95,1.12,1.28])put(P0.zip,L(0,y,-.18,0,0,0,.5,.025,.02),'#2a8ab8')}
  if(out==='suit'){put(P0.shirt,L(0,1.3,-.152,0,0,0,.14,.2,.01));put(P0.tie,L(0,1.24,-.158,0,0,0,.06,.24,.01))}
  put(P0.head,L(0,1.62,0,0,0,0,.36,.36,.34),lk.skin);
  for(const s of [-1,1]){put(P0.eye,L(s*.08,1.65,-.172,0,0,0,.05,.065,.01));put(P0.blush,L(s*.12,1.58,-.172,0,0,0,.06,.035,.01))}
  put(P0.eye,L(0,1.54,-.172,0,0,0,.09,.025,.01));
  if(lk.perm)put(P0.perm,L(0,1.8,.04,0,0,0,.44,.28,.42),lk.hair);
  else{put(P0.hair,L(0,1.81,.02,0,0,0,.38,.1,.37),lk.hair);put(P0.hair,L(0,1.68,.15,0,0,0,.38,.28,.06),lk.hair)}
  if(lk.cap)put(P0.cap,L(0,1.8,0,0,0,0,.4,.3,.4));
  if(lk.thief){put(P0.beanie,L(0,1.76,0,0,0,0,.42,.34,.42));put(P0.mask,L(0,1.66,-.172,0,0,0,.37,.09,.012));
   for(const y of [.92,1.06,1.2,1.34])put(P0.zip,L(0,y,0,0,0,0,.49,.05,.31),'#f2f2f2');
   if(!p.noSack)put(P0.sack,L(0,1.25,.3,0,0,0,.5,.55,.42))}
  for(const [s,a] of [[-1,po.aL||[0,.1,.2]],[1,po.aR||[0,.1,.2]]]){
   loc(Lm,s*.3,1.36,0,a[0],0,s*a[1],1,1,1);X.multiplyMatrices(M,Lm);
   put(P0.upper,P.multiplyMatrices(X,loc(Lm,0,0,0,0,0,0,.13,.32,.13)),top);
   loc(Lm,0,-.31,0,a[2],0,0,1,1,1);Hm.multiplyMatrices(X,Lm);
   put(P0.fore,P.multiplyMatrices(Hm,loc(Lm,0,0,0,0,0,0,.11,.28,.11)),out==='suit'?top:lk.skin);
   put(P0.hand,P.multiplyMatrices(Hm,loc(Lm,0,-.3,0,0,0,0,lk.glove?.15:.12,lk.glove?.14:.12,lk.glove?.15:.12)),lk.glove||lk.skin);
   if(s===1)hand.set(0,-.32,0).applyMatrix4(Hm);
  }
  return hand;
 }
 return {begin(){for(const m of all)m.count=0},add,end(){for(const m of all){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}};
}

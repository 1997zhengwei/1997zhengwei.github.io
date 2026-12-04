// Instanced townsfolk: every body part of every person is one instance of a shared mesh,
// so a parade of a few hundred dancers costs about twenty draw calls.
import * as T from 'three';
const M=new T.Matrix4(),R=new T.Matrix4(),P=new T.Matrix4(),L=new T.Matrix4(),U=new T.Matrix4(),F=new T.Matrix4(),H=new T.Matrix4(),X=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3(),C=new T.Color();
export const LOOK={
 auntie:{top:'#e86a8a',legs:'#3d3b5c',hair:'#2a1f1c',skin:'#f0c39c',perm:1},
 uncle:{top:'#f3efe2',legs:'#4a5470',hair:'#c9c9c4',skin:'#e2b48a',cap:1},
 kid:{top:'#ffc93c',legs:'#3f7fdc',hair:'#2a1f1c',skin:'#f3c9a4',scale:.72},
 chef:{top:'#fbfbf6',legs:'#323843',hair:'#2a1f1c',skin:'#eab991',hat:'chef'},
 courier:{top:'#ffad1f',legs:'#2f3a4c',hair:'#2a1f1c',skin:'#dca57c',hat:'helmet'},
 office:{top:'#5d84c4',legs:'#272c38',hair:'#1c1716',skin:'#efc19b'},
 leader:{top:'#f27aa0',legs:'#2b2442',hair:'#1d1514',skin:'#f2c6a0',perm:1,scale:1.14}
};
export const TOPS={floral:'#f27aa0',silk:'#d72d3f',sequin:'#b9a2ff'};
function part(scene,geo,mat,max,shadow=true,colored=false){
 const m=new T.InstancedMesh(geo,mat,max);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=false;
 // Only parts painted per person get a colour buffer; the rest keep their material colour.
 if(colored)for(let i=0;i<max;i++)m.setColorAt(i,C.set('#ffffff'));
 scene.add(m);return m;
}
export function makeCrowd(scene,max=420){
 const lit=c=>new T.MeshStandardMaterial({color:'#ffffff',roughness:.62,metalness:0});
 const box=new T.BoxGeometry(1,1,1);box.translate(0,-.5,0); // pivot at the top: limbs hang from joints
 const cube=new T.BoxGeometry(1,1,1);
 const P0={
  leg:part(scene,box,lit(),max*2,true,true),torso:part(scene,cube,lit(),max,true,true),head:part(scene,cube,lit(),max,true,true),hair:part(scene,cube,lit(),max,true,true),
  upper:part(scene,box,lit(),max*2,true,true),fore:part(scene,box,lit(),max*2,true,true),
  perm:part(scene,new T.IcosahedronGeometry(.5,1),lit(),max,true,true),
  eye:part(scene,cube,new T.MeshBasicMaterial({color:'#241a22'}),max*3,false),
  blush:part(scene,cube,new T.MeshBasicMaterial({color:'#ff8f8f'}),max*2,false),
 };
 const hats={
  strawBrim:part(scene,new T.CylinderGeometry(.5,.5,.06,16),new T.MeshStandardMaterial({color:'#e9cf7a',roughness:.8}),max),
  strawCrown:part(scene,new T.CylinderGeometry(.27,.3,.24,14),new T.MeshStandardMaterial({color:'#e3c062',roughness:.8}),max),
  ribbon:part(scene,new T.CylinderGeometry(.305,.305,.07,14),new T.MeshStandardMaterial({color:'#e84a5f',roughness:.6}),max),
  flower:part(scene,new T.IcosahedronGeometry(.5,1),new T.MeshStandardMaterial({color:'#ff2f4f',roughness:.5,emissive:'#5a0010'}),max),
  leaf:part(scene,new T.ConeGeometry(.5,1,6),new T.MeshStandardMaterial({color:'#3ea65a',roughness:.6}),max),
  afro:part(scene,new T.IcosahedronGeometry(.5,1),new T.MeshStandardMaterial({color:'#3a2418',roughness:.95,flatShading:true}),max),
  band:part(scene,new T.TorusGeometry(.5,.12,6,18),new T.MeshStandardMaterial({color:'#ffd84a',metalness:.6,roughness:.3,emissive:'#5a3c00'}),max),
  chef:part(scene,new T.CylinderGeometry(.5,.42,1,14),new T.MeshStandardMaterial({color:'#ffffff',roughness:.7}),max),
  helmet:part(scene,new T.SphereGeometry(.5,14,8,0,Math.PI*2,0,Math.PI/2),new T.MeshStandardMaterial({color:'#ffbe2e',roughness:.4}),max),
  cap:part(scene,new T.CylinderGeometry(.5,.5,.3,14),new T.MeshStandardMaterial({color:'#6b7a8f',roughness:.7}),max)
 };
 const fanGeo=new T.CircleGeometry(.5,14,0,Math.PI);fanGeo.translate(0,0,0);
 const fans={
  redfan:part(scene,fanGeo,new T.MeshStandardMaterial({color:'#e8293f',side:T.DoubleSide,roughness:.5,emissive:'#3a0008'}),max,false),
  goldfan:part(scene,fanGeo,new T.MeshStandardMaterial({color:'#ffcf3f',side:T.DoubleSide,metalness:.75,roughness:.25,emissive:'#5a3a00'}),max,false),
  neon:part(scene,fanGeo,new T.MeshStandardMaterial({color:'#4ff6ff',side:T.DoubleSide,emissive:'#19c9e0',emissiveIntensity:1.4,roughness:.3}),max,false)
 };
 const sequinMat=new T.MeshStandardMaterial({color:'#ffffff',roughness:.25,metalness:.55});
 const sequin=part(scene,cube,sequinMat,8,true,true);
 const all=[...Object.values(P0),...Object.values(hats),...Object.values(fans),sequin];
 function put(m,matrix,color){const i=m.count++;m.setMatrixAt(i,matrix);if(color&&m.instanceColor)m.setColorAt(i,C.set(color))}
 function begin(){for(const m of all)m.count=0}
 function end(){for(const m of all){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
 // local matrix helper: translate, rotate (x,y,z), scale
 function local(out,x,y,z,rx,ry,rz,sx,sy,sz){Q.setFromEuler(E.set(rx,ry,rz));out.compose(V.set(x,y,z),Q,S.set(sx,sy,sz));return out}
 /** p: {x,y,z,yaw,scale,look,top,hat,fan,pose:{bob,sway,lean,aL,aR,eL,eR,legL,legR,fanTilt}} */
 function add(p){
  const lk=p.look,k=(lk.scale||1)*(p.scale||1),po=p.pose;
  Q.setFromEuler(E.set(po.lean||0,p.yaw,po.sway||0,'YXZ'));
  M.compose(V.set(p.x,(p.y||0)+(po.bob||0),p.z),Q,S.set(k,k,k));
  // legs hang from the hips
  for(const [side,sw] of [[-1,po.legL||0],[1,po.legR||0]]){P.multiplyMatrices(M,local(L,side*.11,.56,0,sw,0,0,.17,.56,.19));put(P0.leg,P,lk.legs)}
  const topColor=TOPS[p.top]||lk.top;
  P.multiplyMatrices(M,local(L,0,.83,0,0,0,0,.44,.56,.27));put(p.top==='sequin'?sequin:P0.torso,P,topColor);
  P.multiplyMatrices(M,local(L,0,1.28,0,0,0,0,.32,.32,.3));put(P0.head,P,lk.skin);
  // Face on the front (-z): two eyes, a smile and rosy cheeks.
  for(const sx of [-1,1]){P.multiplyMatrices(M,local(L,sx*.075,1.31,-.152,0,0,0,.045,.06,.01));put(P0.eye,P);P.multiplyMatrices(M,local(L,sx*.115,1.24,-.152,0,0,0,.06,.035,.01));put(P0.blush,P)}
  P.multiplyMatrices(M,local(L,0,1.21,-.152,0,0,0,.08,.025,.01));put(P0.eye,P);
  const hat=p.hat;
  if(hat==='afro'){P.multiplyMatrices(M,local(L,0,1.56,.07,0,0,0,.6,.5,.52));put(hats.afro,P)}
  else if(lk.perm){P.multiplyMatrices(M,local(L,0,1.43,.05,0,0,0,.4,.24,.38));put(P0.perm,P,lk.hair)}
  else{P.multiplyMatrices(M,local(L,0,1.46,.03,0,0,0,.34,.08,.34));put(P0.hair,P,lk.hair);P.multiplyMatrices(M,local(L,0,1.35,.15,0,0,0,.34,.24,.05));put(P0.hair,P,lk.hair)}
  if(hat==='straw'){P.multiplyMatrices(M,local(L,0,1.47,0,-.08,0,0,.82,1,.82));put(hats.strawBrim,P);P.multiplyMatrices(M,local(L,0,1.58,0,-.08,0,0,.82,1,.82));put(hats.strawCrown,P);P.multiplyMatrices(M,local(L,0,1.52,0,-.08,0,0,.82,1,.82));put(hats.ribbon,P)}
  else if(hat==='flower'){P.multiplyMatrices(M,local(L,.15,1.5,.02,0,0,0,.24,.22,.22));put(hats.flower,P);P.multiplyMatrices(M,local(L,.25,1.44,.02,0,0,-1.2,.09,.2,.05));put(hats.leaf,P)}
  else if(hat==='afro'){P.multiplyMatrices(M,local(L,0,1.43,0,Math.PI/2,0,0,.34,.34,.34));put(hats.band,P)}
  else if(hat==='chef'){P.multiplyMatrices(M,local(L,0,1.62,0,0,0,0,.3,.3,.3));put(hats.chef,P)}
  else if(hat==='helmet'){P.multiplyMatrices(M,local(L,0,1.41,0,0,0,0,.4,.36,.4));put(hats.helmet,P)}
  else if(lk.cap&&hat==null){P.multiplyMatrices(M,local(L,0,1.48,0,0,0,0,.36,.3,.36));put(hats.cap,P)}
  // arms: shoulder pivot -> upper arm -> elbow -> forearm (elbows really bend)
  for(const [side,a,e] of [[-1,po.aL||0,po.eL||0],[1,po.aR||0,po.eR||0]]){
   Q.setFromEuler(E.set(a*.35,0,side*a,'XYZ'));R.compose(V.set(side*.26,1.08,0),Q,S.set(1,1,1));P.multiplyMatrices(M,R);
   L.makeScale(.12,.3,.12);U.multiplyMatrices(P,L);put(P0.upper,U,topColor);
   Q.setFromEuler(E.set(e,0,0));R.compose(V.set(0,-.29,0),Q,S.set(1,1,1));F.multiplyMatrices(P,R);
   L.makeScale(.1,.28,.1);X.multiplyMatrices(F,L);put(P0.fore,X,lk.skin);
   if(side===1&&p.fan&&fans[p.fan]){
    // The fan opens from the hand and flutters with the beat.
    local(L,0,-.3,.02,0,0,0,1,1,1);H.multiplyMatrices(F,L);
    local(L,0,0,0,-Math.PI/2+.2,po.fanTilt||0,Math.PI,.62,.62,.62);X.multiplyMatrices(H,L);put(fans[p.fan],X);
   }
  }
 }
 return {begin,add,end,sequinMat};
}

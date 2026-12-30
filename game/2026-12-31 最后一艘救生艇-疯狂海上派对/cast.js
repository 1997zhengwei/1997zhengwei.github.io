// Original low-poly models and articulated poses. Front faces local +Z.
(function(){
const T=THREE, {sin,cos,PI}=Math, tau=2*PI;
const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();p.add(g);g.position.set(x,y,z);return g};
const geo={}, cache=new Map(), materials=new Map();
function mesh(g,shape,color,x,y,z,unlit=false){
 let mat=color;
 if(!color.isMaterial){
  const key=color+'-'+unlit;
  if(!materials.has(key))materials.set(key,new (unlit?T.MeshBasicMaterial:T.MeshLambertMaterial)({color}));
  mat=materials.get(key)
 }
 const o=new T.Mesh(shape,mat);o.position.set(x,y,z);g.add(o);return o
}
function box(g,c,x,y,z,w,h,d,lit=false){const o=mesh(g,geo.b||(geo.b=new T.BoxGeometry()),c,x,y,z,lit);o.scale.set(w,h,d);return o}
function ell(g,c,x,y,z,w,h=w,d=w,lit=false){
 const o=mesh(g,geo.s||(geo.s=new T.SphereGeometry(1,9,6)),c,x,y,z,lit);o.scale.set(w,h,d);return o
}
function cyl(g,c,x,y,z,r,h,r2=r,n=20,lit=false){
 const key=n+','+r2/r;
 if(!cache.has(key))cache.set(key,new T.CylinderGeometry(1,r2/r,1,n));
 const o=mesh(g,cache.get(key),c,x,y,z,lit);o.scale.set(r,h,r);return o
}
function hoop(g,c,x,y,z,r,t,lit=false){
 let key='tor'+r+','+t;
 if(!cache.has(key))cache.set(key,new T.TorusGeometry(r,t,6,32));
 return mesh(g,cache.get(key),c,x,y,z,lit)
}
function line(g,c,a,b,r,lit=false,edges=7){
 const u=new T.Vector3(...a),v=new T.Vector3(...b),m=u.clone().lerp(v,.5);
 const o=cyl(g,c,m.x,m.y,m.z,r,u.distanceTo(v),r,edges,lit);
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize());return o
}
function star(g,c,x,y,z,r,lit=false){
 if(!geo.star){
  const shape=new T.Shape();for(let i=0;i<10;i++){const a=i*PI/5,b=i%2?.51:1;shape[i?'lineTo':'moveTo'](-sin(a)*b,cos(a)*b)}shape.closePath();
  geo.star=new T.ExtrudeGeometry(shape,{depth:.17,bevelEnabled:false})
 }
 const o=mesh(g,geo.star,c,x,y,z,lit);o.scale.setScalar(r);return o
}
// Batch pieces rigidly attached to the same bone. UV textures stay separate.
const matte=new T.MeshLambertMaterial({vertexColors:true}),flat=new T.MeshBasicMaterial({vertexColors:true});
function batch(g,combine=false){
 g.updateWorldMatrix(true,true);
 const inv=g.matrixWorld.clone().invert(),m=new T.Matrix4(),v=new T.Vector3(),nm=new T.Matrix3();
 for(let unlit of [false,true]){
  let list=[],ps=[],ns=[],cs=[],idx=[],offset=0;
  g.traverse(o=>{if(o.isMesh&&!o.material.map&&(combine||!o.material.vertexColors)&&!o.material.transparent&&!!o.material.isMeshBasicMaterial===unlit)list.push(o)});
  for(let o of list){
   const a=o.geometry.attributes,c=o.material.color; m.multiplyMatrices(inv,o.matrixWorld);nm.getNormalMatrix(m);
   for(let i=0;i<a.position.count;i++){
    v.fromBufferAttribute(a.position,i).applyMatrix4(m);ps.push(v.x,v.y,v.z);
    v.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm); ns.push(v.x,v.y,v.z);if(a.color)cs.push(a.color.getX(i),a.color.getY(i),a.color.getZ(i));else cs.push(c.r,c.g,c.b)
   }
   if(o.geometry.index)for(let j of o.geometry.index.array)idx.push(offset+j);
   else for(let j=0;j<a.position.count;j++)idx.push(offset+j);
   offset+=a.position.count;o.parent.remove(o)
  }
  if(!idx.length)continue;
  const b=new T.BufferGeometry();for(let [k,ar] of [['position',ps],['normal',ns],['color',cs]])b.setAttribute(k,new T.Float32BufferAttribute(ar,3));
  b.setIndex(idx);g.add(new T.Mesh(b,unlit?flat:matte));
 }
}
function tex(w,h,paint){
 let el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'),w,h);
 let t=new T.CanvasTexture(el);t.anisotropy=4;return t
}
const W=0xfffdf4,K=0x1d1b39,G=0xffc123,B=0x36205e;
const colors=[
 [0xff2752,0x28315d,0xffc153,0xffcc27,0x673348],
 [0x9859ff,0x422457,0xe89046,0x7ceaff,0x4a2346],
 [0x05ba93,0x07456b,0xffd089,0xa9ff77,0x1b3752],
 [0xff9b0f,0x136bbc,0xffb538,0xffe766,0x733650],[0x2695ff,0x243455,0xbc6e42,0xf9ca40,0x362239],[0xff66b3,0x6e3155,0xffce8a,0x90edff,0xa33853]];
const paint=[0xff4f30,0x1178ee,0xffce12,0xff5274,0x18dac1,0x322349,0xfff7df,0xca192a,0x8735ff];
for(let i=0;i<6;i++)colors.push([paint[i+3],0x243053,colors[i][2],0xffdf48,colors[5-i][4]]);
const face=new Map();
function expression(k){
 if(!face.has(k)){
 const map=tex(256,170,c=>{
  c.strokeStyle=c.fillStyle='#181329';c.lineCap='round';c.lineWidth=9;
  for(let i=0;i<2;i++){
   let x=82+92*i;c.beginPath();
   if(k===2||k===3||k===1&&i===1){c.moveTo(x-12,65);c.quadraticCurveTo(x,42,x+12,65);c.stroke()}
   else{c.ellipse(x,56,10.8,18,0,0,tau);c.fill()}
  }
  c.beginPath();if(k===3){c.ellipse(128,108,15,19,0,0,tau);c.fill()}
  else if(k===1||k===2){c.moveTo(89,94);c.quadraticCurveTo(128,103,167,94);c.bezierCurveTo(161,147,95,147,89,94);c.fill();c.fillStyle='#ff6776';c.beginPath();c.ellipse(128,123,17,7,0,0,tau);c.fill()}
  else{c.moveTo(85,93);c.bezierCurveTo(94,134,162,134,171,92);c.stroke()}
 }); face.set(k,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 }
 return face.get(k)
}
function model(scene,i,look){
 let [coat,pants,skin,trim,hair]=colors[i];
 let shirt=coat;
 if(look){shirt=paint[look[8]];coat=paint[look[9]];hair=[hair,0xb95429,0xffb31a,0xfa649d,0xa5eeff,0x281b3c,0xf7fdff,0xce2323,0x8239fc][look[6]]}
 const style=look?look[7]:i;
 const root=group(scene),hip=group(root,0,.81),body=group(hip),head=group(hip,0,.79),arms=[],legs=[];
 const bx=(...a)=>box(body,...a),h=(...a)=>ell(head,...a),hat=(...a)=>cyl(head,...a);
 bx(shirt,0,.155,0,.72,.72,.395);
 bx(pants,0,-.165,0,.735,.095,.42);
 bx(trim,0,-.106,0,.735,.047,.41);
 bx(G,0,-.16,.224,.108,.073,.023);
 bx(W,0,.166,.201,.488,.596,.05);bx(0x243972,0,.173,.245,.446,.364,.068);
 for(let a of [-1,1]){
  bx(coat,a*.264,.162,.247,.248,.691,.181);bx(W,a*.264,.286,.348,.233,.082,.024);
  bx(0xff9532,a*.269,.416,.03,.233,.184,.439);
  bx(coat,a*.264,.195,-.228,.267,.623,.123)
 }
 for(let k of [0,.155]){bx(K,0,k,.334,.795,.071,.037);bx(G,0,k,.364,.144,.085,.035)}
 star(body,W,0,.138,-.333,.175);
 cyl(body,skin,0,.52,0,.16,.144);
 hat(skin,0,0,0,.348,.536,.348,32);hat(skin,0,.271,0,.319,.05,.348,32);hat(skin,0,-.272,0,.347,.057,.302,32);
 h(hair,0,.205,-.081,.404,.192,.364);
 for(let a of [-1,1]){
  h(hair,a*.31,.11,-.028,.084,.168,.21);
  h(0xff8666,a*.226,-.077,.263,.069,.031,.035);
  if(i===1||i===2)h(hair,a*.339,.026,-.2,.135,.218,.163)
 }
 for(let j=0;j<4;j++)h(hair,(j-1.5)*.139,.216,.242,.139,.09,.083).rotation.z=.49;
 for(let j=0;j<6;j++)h(hair,(j-2.5)*.108,.052,-.273,.123,.169,.109);
 if(style===5){
  hat(K,0,.29,0,.59,.099);h(K,0,.416,.01,.491,.272,.301);h(W,0,.415,.308,.132,.119,.057);
  for(let a of [-1,1])h(K,.051*a,.434,.361,.031)
 }else if(style===6||style===7){
  hat(G,0,.342,0,.406,.185);
  for(let k=0;k<6;k++)hat(style===6?G:0xed372c,.346*sin(k*1.047),.518,.346*cos(k*1.047),.004,.332,.145,5);
  star(head,0xff334c,0,.361,.426,.086)
 }else if(style===8){
  hoop(head,0x53ebff,0,.072,.109,.519,.09);for(let a of [-1,1])h(0x682cff,.425*a,0,0,.151,.19,.228)
 }else if(style===2||style===4){
  let cc=style===2?G:0x369aff;h(cc,0,.327,0,.469,.258,.448);for(let a of [-1,1])h(K,a*.183,.398,.384,.045);
  h(style===2?0xff7400:W,0,.281,.398,.289,.057,.17);if(style===4)hat(cc,0,.617,0,.01,.257,.134,4)
 }else if(style===0){
  hat(K,0,.302,0,.439,.119,.418);hat(W,0,.43,0,.497,.188,.445);
  h(W,0,.531,0,.488,.085,.489);h(K,0,.268,.348,.385,.05,.246);
  box(head,K,0,.417,.472,.252,.231,.068);star(head,G,0,.43,.513,.099)
 }else if(style===1){
  h(coat,0,.294,-.021,.451,.208,.403);hat(trim,0,.276,0,.453,.047);h(coat,0,.285,.335,.401,.05,.269);
  for(let a of [-1,1]){h(W,a*.186,.284,.289,.096);h(K,a*.186,.28,.358,.05)}
 }else{
  hat(0xffbc42,0,.301,0,.578,.05);hat(0xffe781,0,.384,0,.393,.198,.439);hat(coat,0,.342,0,.447,.061);
  h(coat,-.326,.357,.336,.127);star(head,W,-.326,.357,.448,.097)
 }
 if(look){
 const b=look[10],f=look[11];
 if(f){hoop(body,paint[f],0,-.062,0,.536,.111).rotation.x=PI/2;for(let a of [-1,1])ell(body,W,.536*a,-.062,0,.118,.115,.116)}
 if(b===8)hoop(body,0x46efff,0,.23,-.481,.695,.051);
 else if(b===5||b===1){ell(body,W,0,.168,-.43,.278,.276,.105);for(let a of [-1,1])ell(body,K,a*.103,.2,-.535,.049)}
 else if(b)for(let a of [-1,1])for(let j=0;j<3;j++)ell(body,b===6?G:paint[b],a*(.412+j*.058),.31-.123*j,-.352,.412,.122,.094).rotation.z=a*(.7-j*.39)
 }
 batch(body);batch(head);
 const faceObj=mesh(head,new T.CylinderGeometry(.354,.354,.511,28,1,true,-1.15,2.3),expression(0),0,-.022,0);
 for(let a of [-1,1]){
  const arm=group(hip,a*.492,.397),lo=group(arm,0,-.322);
  box(arm,shirt,0,-.102,0,.244,.419,.35);
  box(arm,trim,0,-.227,0,.251,.062,.36);
  box(arm,W,0,.031,0,.272,.127,.377);
  box(arm,0x29477f,.14*a,.022,0,.026,.097,.17);
  ell(arm,G,.155*a,.028,.026,.023);
  box(lo,shirt,0,-.047,0,.241,.284,.328);
  box(lo,i===0?coat:trim,0,-.145,0,.247,.077,.35);
  box(lo,skin,0,-.269,.009,.239,.205,.313);batch(lo);batch(arm);
  arms.push({a,arm,lo});
  const thigh=group(hip,.185*a,-.18),calf=group(thigh,0,-.292);
  box(thigh,pants,0,-.119,0,.34,.369,.352);box(calf,pants,0,-.083,0,.331,.253,.338);
  box(calf,trim,0,-.18,0,.339,.054,.351);
  box(calf,i===3?K:coat,0,-.248,.045,.351,.132,.47);
  box(calf,W,0,-.315,.045,.357,.057,.478);
  box(calf,W,0,-.235,.265,.207,.049,.066);batch(calf);batch(thigh);
  legs.push({a,thigh,calf})
 }
 function pose(t,p,show,cheer=false,hold=false){
  const hurt=!show&&(p.stun>0||p.wet>0||p.grab),go=!show&&Math.min(1,Math.hypot(p.vx,p.vz)/3.6),wave=sin(t*4.75+i),beat=sin(t*14.7+i),jump=p.air&&!show;
  hip.position.y=.825+.066*go*Math.abs(beat)+.016*wave;
  hip.rotation.set(go*.138,go*.08*beat,show?.06*wave:hurt?.23*beat:.035*wave);
  head.rotation.set(show?.025:-.095,show?-.108:.05*wave,.041*wave);
  faceObj.material=expression(hurt?3:cheer?2:look?[0,2,1,3][look[12]]:show?(i%2?2:1):0);
  for(let {a,arm,lo} of arms){
   let up=show||jump||cheer||hurt;
   arm.rotation.set(hold?-1.21:p.swipe&&!show?-1.54:-.21+go*.81*a*beat,0,a*(hold?.041:up?(show&&a<0?.69:2.1)+.31*wave:.21));
   lo.rotation.set(hold?-.49:up?-.29:-.38,hold?-.63*a:0,a*(up?.38:.04));
  }
  for(let {a,thigh,calf} of legs){
   thigh.rotation.set(jump?-.41-a*.43:show?a*.32:go*(a*beat*.88-.19)-.11,0,a*(jump?.31:.114));
   calf.rotation.x=jump?.97:show?(a===1?.85:.19):.17+go*Math.max(0,-a*cos(t*14.7+i))*.98
  }
 }
 if(i){
  for(let {arm,lo} of arms){lo.rotation.x=-.38;batch(arm,true)}
  for(let {thigh,calf} of legs){calf.rotation.x=.26;batch(thigh,true)}
 }
 return {pose,root,head}
}
window.PArts={model,mesh,box,cyl,line,ell,hoop,star,batch,tex,group,colors};
})();

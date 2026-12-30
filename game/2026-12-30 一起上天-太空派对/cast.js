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
 const o=mesh(g,geo.s||(geo.s=new T.SphereGeometry(1,10,7)),c,x,y,z,lit);o.scale.set(w,h,d);return o
}
function cyl(g,c,x,y,z,r,h,r2=r,n=20,lit=false){
 if(r<.12)n=Math.min(n,10);else if(r<.35)n=Math.min(n,18);
 const key=n+','+r2/r;
 if(!cache.has(key))cache.set(key,new T.CylinderGeometry(1,r2/r,1,n));
 const o=mesh(g,cache.get(key),c,x,y,z,lit);o.scale.set(r,h,r);return o
}
function hoop(g,c,x,y,z,r,t,lit=false){
 let key='tor'+r+','+t;
 if(!cache.has(key))cache.set(key,new T.TorusGeometry(r,t,r<.4?5:6,r<.4?20:r<1.9?32:48));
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
function batch(g){
 g.updateWorldMatrix(true,true);
 const inv=g.matrixWorld.clone().invert(),m=new T.Matrix4(),v=new T.Vector3(),nm=new T.Matrix3();
 for(let unlit of [false,true]){
  let list=[],ps=[],ns=[],cs=[],idx=[],offset=0;
  g.traverse(o=>{if(o.isMesh&&!o.material.map&&!o.material.vertexColors&&!o.material.transparent&&!!o.material.isMeshBasicMaterial===unlit)list.push(o)});
  for(let o of list){
   const a=o.geometry.attributes,c=o.material.color; m.multiplyMatrices(inv,o.matrixWorld);nm.getNormalMatrix(m);
   for(let i=0;i<a.position.count;i++){
    v.fromBufferAttribute(a.position,i).applyMatrix4(m);ps.push(v.x,v.y,v.z);
    v.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm); ns.push(v.x,v.y,v.z);cs.push(c.r,c.g,c.b)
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
 [0xff334a,0x202350,0xffc535,W,0x282143],[0xff73ae,0xd92c76,0xffd392,W,0x8c344e],
 [0xffb000,0x1d93bc,0xffc34f,0x7ee747,0x6d3b25],[0x292945,0x201e35,0xea9859,0x76eaff,0x191735],
 [0x09c495,0x073d62,0xffce6b,0xc1f787,0x163b5c],[0x9054ee,0x452b84,0xd98a55,0x62edff,0x411e64]];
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
// A character has ten rigid joints. Send their transforms in one uniform block
// and draw the opaque pieces together. The curved face keeps its expression map.
function combineSuit(root){
 const bones=[],parts=[];
 root.traverse(o=>{if(o.isMesh&&o.material===matte){bones.push(o.parent);parts.push(o)}});
 if(!parts.length||parts.length>12)return;
 const g=new T.BufferGeometry();
 let v=0,n=0;
 for(const p of parts){v+=p.geometry.attributes.position.count;n+=p.geometry.index.count}
 const arrays={position:new Float32Array(v*3),normal:new Float32Array(v*3),color:new Float32Array(v*3)};
 const joints=new Uint8Array(v),ix=v<65536?new Uint16Array(n):new Uint32Array(n);
 let off=0,ptr=0;
 parts.forEach((p,j)=>{
  const src=p.geometry;
  for(const key of ['position','normal','color'])arrays[key].set(src.attributes[key].array,off*3);
  for(const a of src.index.array)ix[ptr++]=a+off;
  const end=off+src.attributes.position.count;joints.fill(j,off,end);off=end;
  p.parent.remove(p);src.dispose()
 });
 for(const key of ['position','normal','color'])g.setAttribute(key,new T.BufferAttribute(arrays[key],3));
 g.setIndex(new T.BufferAttribute(ix,1));g.setAttribute('jointId',new T.BufferAttribute(joints,1));
 const poses=Array.from({length:12},()=>new T.Matrix4()),inv=new T.Matrix4();
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.jointPose={value:poses};
  shader.vertexShader='attribute float jointId; uniform mat4 jointPose[12];\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>','mat4 joint=jointPose[int(jointId)]; vec3 objectNormal=mat3(joint)*normal;')
    .replace('#include <begin_vertex>','vec3 transformed=(joint*vec4(position,1.)).xyz;')
 };
 const skin=new T.Mesh(g,mat);root.add(skin);
 g.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.13);
 skin.onBeforeRender=()=>{
  inv.copy(root.matrixWorld).invert();
  for(let j=0;j<bones.length;j++)poses[j].multiplyMatrices(inv,bones[j].matrixWorld)
 }
}
function model(scene,id,style=0,suitColor=0){
 const i=id===0?[0,1,4,3,0,2,5][style]:1+(id-1)%5;
 let [coat,pants,skin,trim,hair]=colors[i];
 if(id>5){
  coat=[0x008bdf,0xe95729,0x8c4fe3,0xffc444,0x10bea4,0xc64cdd,0x00d1fa,0xf75c80,0x64c636][id-6];
  trim=[W,0xffea51,0x9df9ff][id%3];skin=colors[(id+2)%6][2];pants=colors[(id+1)%6][1]
 }
 if(!id&&style){coat=[0,W,0xa4ef48,0x28c9f4,0x332256,0xff78b3,0x4b3ca3][style];trim=[0,0xe77dec,0x1533a7,0xf9f55f,0xf93aab,0x3fdfde,0xffbe12][style]}
 const root=group(scene),hip=group(root,0,.81),body=group(hip),head=group(hip,0,.79),arms=[],legs=[];
 const bx=(...a)=>box(body,...a),h=(...a)=>ell(head,...a),hat=(...a)=>cyl(head,...a);
 const original=[coat,trim,pants];
 if(!id&&suitColor){[coat,trim,pants]=[[0,0,0],[0xfd4561,0xffda3c,0x252a52],[0x18ccda,0xaff6ff,0x144697],[0x952dff,0xff86dc,0x34175e],[0xff9414,0x062a73,0x19315f]][suitColor]}
 const uniform=[coat,trim,pants];
 bx(coat,0,.155,0,.72,.72,.395);
 bx(pants,0,-.165,0,.735,.095,.42);
 bx(trim,0,-.106,0,.735,.047,.41);
 bx(G,0,-.16,.224,.108,.073,.023);
 // Collar, shoulder badge and twin oxygen bottles
 bx(0x27436b,0,.19,-.24,.52,.58,.18);
 for(let a of [-1,1]){
  cyl(body,W,.225*a,.206,-.365,.109,.47,.11,10);
  ell(body,trim,.225*a,.427,-.365,.109,.094,.11);
  cyl(body,0x31456a,.225*a,-.044,-.365,.093,.092,.069,10)
 }
 cyl(body,W,0,.51,0,.294,.089,.291);
 bx(0x00b8fe,.191,-.155,.216,.112,.052,.028);
 cyl(body,skin,0,.525,0,.14,.165);
 bx(trim,0,.49,0,.53,.068,.425);
 if(i===3){
  bx(W,0,.26,.206,.23,.43,.021);
  for(let a of [-1,1]){
   bx(0x535579,a*.163,.285,.22,.105,.44,.045).rotation.z=-a*.44;
   bx(0xe93758,a*.066,.463,.25,.13,.092,.078).rotation.z=a*.17
  }
  for(let y of [.045,.167,.287])ell(body,K,0,y,.233,.023);
  bx(W,.263,.27,.22,.114,.052,.03);ell(body,G,0,.452,.27,.04)
 }else if(i===0){
  bx(W,0,.19,.213,.2,.532,.024);
  for(let a of [-1,1]){
   bx(0x9b1c47,a*.134,.196,.23,.033,.554,.06);
   bx(W,a*.245,.03,.214,.119,.038,.026).rotation.z=a*.29;
  }
  star(body,G,.246,.326,.228,.092);bx(K,0,.36,.245,.205,.105,.044);
  ell(body,0x83ffef,0,.36,.277,.041,.041,.024)
 }else if(i===2){
  for(let a of [-1,1]){bx(pants,a*.219,.337,.215,.103,.34,.035);ell(body,G,a*.216,.253,.25,.035)}
  bx(pants,0,.071,.236,.53,.292,.054);bx(0x83eef3,0,.098,.271,.213,.111,.019);
 }else{
  bx(trim,0,.066,.219,.409,.124,.04);
  for(let a of [-1,1])bx(W,a*.105,.364,.23,.022,.151,.035);
  star(body,W,0,.19,.258,.119);
  if(i===1||i===5)bx(coat,0,-.216,0,.79,.14,.45)
 }
 ;[coat,trim,pants]=original;
 hat(skin,0,0,0,.343,.553,.343,36);
 hat(skin,0,.275,0,.31,.045,.345,32);
 hat(skin,0,-.278,0,.34,.044,.302,32);
 if(i===0){
  h(hair,0,.232,-.047,.391,.226,.379);
  for(let a of [-1,1])h(hair,.31*a,.133,.008,.062,.145,.178);
  for(let j=0;j<4;j++)h(hair,-.218+.146*j,.236,.244,.139,.087,.085).rotation.z=.29;
  h(coat,0,.321,-.045,.405,.184,.412);hat(coat,0,.292,-.048,.4,.104,.408);
  h(coat,-.11,.275,-.38,.343,.04,.243);
  box(head,W,0,.294,.355,.294,.094,.043);
  for(let a of [-1,0,1])h(coat,a*.066,.295,.38,.017,.017,.011);
  h(W,0,.509,-.047,.058,.036,.058);
  for(let a of [-1,1]){h(K,a*.373,0,0,.057,.179,.159);h(G,a*.41,0,0,.054,.138,.117);h(coat,a*.454,0,0,.022,.087,.078)}
 }else if(i===1||i===4){
  h(coat,0,.037,-.072,.428,.42,.398);
  for(let a of [-1,1]){
    h(coat,a*.323,0,.032,.093,.314,.236);
    if(i===1){
     let e=group(head,a*.19,.273);e.rotation.z=-a*(a===1?.41:.17);
     ell(e,coat,0,.231,0,.12,.347,.105);ell(e,W,0,.24,.06,.074,.256,.06)
    }else{h(coat,a*.222,.338,0,.157);h(W,a*.222,.375,.077,.107);h(K,a*.222,.387,.163,.057)}
  }
  if(i===1)star(head,G,.245,.27,.271,.123)
 }else if(i===2){
  h(G,0,.23,-.022,.391,.183,.378);hat(coat,0,.251,0,.39,.11,.38);
  for(let j=0;j<8;j++){
   const a=j*tau/8,g=group(head,0,.349,0);g.rotation.y=a;
   const leaf=ell(g,j%2?0x00ad69:0x64d741,0,.14,.116,.085,.259,.064);leaf.rotation.x=.54;
  }
  box(head,0xf76614,0,.226,.373,.36,.069,.045);star(head,W,0,.231,.398,.057)
 }else if(i===3){
  h(hair,0,.233,-.07,.388,.195,.351);
  hat(K,0,.325,0,.493,.049);hat(coat,0,.52,0,.31,.387,.292);hat(trim,0,.404,0,.311,.094);hat(K,0,.716,0,.316,.038);
  star(head,G,.168,.412,.287,.097);
  const lens=hoop(head,G,.147,.074,.339,.114,.015);lens.rotation.y=.28
 }else{
  h(hair,0,.212,-.078,.406,.267,.387);
  for(let a of [-1,1]){
   h(hair,.327*a,-.005,-.061,.089,.35,.235);
   h(trim,.291*a,.357,0,.144);
   h(hair,.341*a,.451,-.035,.202);
   h(coat,.351*a,.469,.143,.125,.057,.034);
   h(hair,.113*a,.231,.27,.201,.083,.085).rotation.z=-a*.34;
   star(head,G,.353*a,-.165,.178,.08);
  }
 }
 if(!id&&style){
  if(style===2)for(const a of [-1,1]){cyl(head,K,.19*a,.44,0,.022,.5);h(0x64ecff,.19*a,.69,0,.074)}
  if(style===3)hoop(head,G,0,.48,0,.59,.037,true).rotation.x=1.2;
  if(style===4){box(head,K,0,.06,.344,.615,.16,.088);for(const a of [-1,1])box(head,0x34f6ff,.159*a,.06,.394,.202,.058,.016,true)}
  if(style===5){const icing=hoop(head,0xff62a5,0,.53,.051,.3,.136);icing.rotation.x=1.21;for(let j=0;j<10;j++)h(j%2?W:G,.29*sin(j*.63),.652,.28*cos(j*.63)+.05,.044)}
  if(style===6){hoop(head,0xcaf9ff,0,.69,0,.44,.033,true).rotation.x=1.33;star(head,G,0,.64,.35,.18,true)}
 }
 ;[coat,trim,pants]=uniform;
 batch(body);batch(head);
 const faceObj=mesh(head,new T.CylinderGeometry(.346,.346,.511,14,1,true,-1.15,2.3),expression(0),0,-.022,0);
 for(let a of [-1,1]){
  const arm=group(hip,a*.492,.397),lo=group(arm,0,-.322);
  box(arm,i===0?W:coat,0,-.102,0,.244,.419,.35);
  box(arm,trim,0,-.227,0,.251,.062,.36);
  box(arm,W,0,.031,0,.272,.127,.377);
  box(arm,0x29477f,.14*a,.022,0,.026,.097,.17);
  ell(arm,G,.155*a,.028,.026,.023);
  box(lo,i===0?W:coat,0,-.047,0,.241,.284,.328);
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
 combineSuit(root);
 function move(p,c,t,show,pre){
  const hit=p.stun>0,dash=p.dash>0,run=Math.min(1,Math.hypot(p.vx,p.vz)/4.5),air=p.y>.03;
  const swing=sin(p.stride),bop=sin(t*3.9+i*1.87),pose=show||pre&&!air&&run<.27;
  
  root.position.set(p.x,p.y,p.z);
  root.rotation.y=c.a;
  const side=p.vx;
  hip.position.y=.82+(air?0:run>.11?Math.abs(swing)*.081:.021*bop);
  hip.rotation.set(0,.059*bop+(show?(i%2?.28:-.2):side*.079),(pose?.075*bop:0));
  head.rotation.set(-c.p*.61-(dash?.18:0),-hip.rotation.y*.84-(p.x-c.x)*.056,.075*bop+(pose?.102:0));
  faceObj.material=expression(hit?3:air||dash?2:pose?(i%3===0?1:i%3===1?2:0):0);
  for(let {a,arm,lo} of arms){
   arm.rotation.set(-.12+a*swing*run*.86,0,a*(.127+.033*bop));
   lo.rotation.x=-.1-.62*run;
   if(pose){
    const up=a===(i%2?1:-1)||i===2||i===5;
    arm.rotation.set(up?-.16:-.3,0,a*(up?2.2+.22*bop:.49));
    lo.rotation.set(up?-.25:-.74,0,up?a*.35:0);
   }else{lo.rotation.z=0}
   if(air||hit){arm.rotation.set(-.44,0,a*(2.44+bop*.23));lo.rotation.x=-.38}
   if(dash){arm.rotation.set(-1.34,0,a*.16);lo.rotation.x=-.31}
  }
  for(let {a,thigh,calf} of legs){
   thigh.rotation.set(air?(a<0?-1.03:.22):-a*swing*run*.71,0,a*(.04+(pose?.056:0)));
   calf.rotation.x=air?1.06:Math.max(0,-a*cos(p.stride))*.97*run;
   if(hit){thigh.rotation.x=-.42;calf.rotation.x=.4}
  }
 }
 return {move,root,head}
}
window.PArts={model,mesh,box,cyl,line,ell,hoop,star,batch,tex,group,colors};
})();

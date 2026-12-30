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
 const key=n+','+r2/r;
 if(!cache.has(key))cache.set(key,new T.CylinderGeometry(1,r2/r,1,n));
 const o=mesh(g,cache.get(key),c,x,y,z,lit);o.scale.set(r,h,r);return o
}
function hoop(g,c,x,y,z,r,t,lit=false){
 let key='tor'+r+','+t;
 if(!cache.has(key))cache.set(key,new T.TorusGeometry(r,t,6,28));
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
function combineSuit(root){
 const bones=[],parts=[];
 root.traverse(o=>{if(o.isMesh&&o.parent.visible&&o.material===matte){bones.push(o.parent);parts.push(o)}});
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
function model(scene,i,look=0,custom=false){
 const [coat,pants,skin,trim,hair]=look>=6?[
  [0x135cc3,0x273565,0xffc477,0x6dffff,0x273c82],
  [0xff46a1,0x8e39cf,0xffd598,0xffe283,0xff81c8],
  [0x382181,0x1c1740,0xffcf72,0xffce36,0x16e6ec]][look-6]:colors[i];
 const root=group(scene),hip=group(root,0,.81),body=group(hip),head=group(hip,0,.79),arms=[],legs=[];
 const bx=(...a)=>box(body,...a),h=(...a)=>ell(head,...a),hat=(...a)=>cyl(head,...a);
 bx(coat,0,.155,0,.72,.72,.395);
 bx(pants,0,-.165,0,.735,.095,.42);
 bx(trim,0,-.106,0,.735,.047,.41);
 bx(G,0,-.16,.224,.108,.073,.023);
 // Harness, buckles, and a pack for the balloon lines.
 bx(0x343268,0,.19,-.25,.58,.59,.21);
 for(const d of [-1,1]){
   bx(0x462454,d*.27,.22,.208,.081,.52,.04);
   bx(G,d*.269,.17,.241,.092,.088,.029);
 }
 cyl(body,trim,0,.526,0,.307,.095,.298);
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
 hat(skin,0,0,0,.343,.553,.343,36);
 hat(skin,0,.275,0,.31,.045,.345,32);
 hat(skin,0,-.278,0,.34,.044,.302,32);
 if(i===0){
  h(hair,0,.226,-.047,.38,.203,.384);
  for(let a of [-1,1])h(hair,.305*a,.127,.012,.063,.145,.178);
  for(let j=0;j<4;j++)h(hair,-.221+.145*j,.222,.241,.142,.078,.087).rotation.z=.29;
  h(coat,0,.32,-.054,.412,.257,.418);hat(0xa01f46,0,.299,-.048,.409,.095,.413);
  for(const a of [-1,1]){
    h(K,a*.383,0,0,.072,.179,.163); h(G,a*.43,0,0,.061,.139,.119);
    h(W,a*.484,.012,.014,.027,.075,.068);
    const lens=group(head,.168*a,.348,.322);lens.rotation.y=.31*a;
    ell(lens,K,0,0,0,.181,.161,.054);
    ell(lens,G,0,.004,.016,.161,.143,.058);
    ell(lens,0x113875,0,.005,.033,.135,.113,.068);
    ell(lens,0x18caff,0,.033,.053,.129,.076,.043);
    ell(lens,W,-.036,.061,.09,.052,.026,.013,true).rotation.z=.49;
  }
  box(head,W,0,.344,.348,.062,.055,.044);h(G,0,.573,-.041,.052);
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
 // Costume pieces are merged with the moving head and torso.
 if(look===5){
  hat(0xffbe13,0,.41,0,.414,.18,.36);
  for(let n=0;n<7;n++){
   const x=.342*sin(n*2*PI/7),z=.342*cos(n*2*PI/7);
   hat(0xffdb38,x,.61,z,.015,.28,.148,7);
   h(n%2?0x18ffff:0xff1458,x,.76,z,.052,.052,.052)
  }
  star(head,0xff3052,0,.443,.419,.11)
 }
 if(look===3)for(const a of [-1,1]){
  const horn=hat(0xff426e,.389*a,.45,-.05,.012,.48,.135,8);horn.rotation.z=-a*.43
 }
 if(look>=6){
  const jewel=[0x45faff,0xff4ba3,0x63faff][look-6];
  for(let side of [-1,1]){
   for(let j=0;j<3;j++){
    const x=side*(.34+.084*j),y=.32+.112*j;
    const gem=hat(j%2?trim:jewel,x,y,-.055,.008,.35+.053*j,.099,5);
    gem.rotation.z=-side*(.59+.13*j)
   }
   box(body,trim,side*.386,.362,.064,.2,.187,.51).rotation.z=-side*.25;
   h(G,side*.39,.04,.044,.097,.15,.13);
   if(look===7)for(let j=0;j<4;j++)ell(body,j%2?trim:coat,side*(.13+.091*j),-.15,.221,.144,.142,.142)
  }
  if(look===8){
   const halo=hoop(head,G,0,.855,0,.586,.034);halo.rotation.x=1.25;
   for(let j=0;j<5;j++)star(head,j%2?G:jewel,(j-2)*.2,.74+.136*sin(j*.78),.18,.08);
   box(head,0x23114c,0,.11,.345,.67,.137,.061);
   box(head,jewel,0,.11,.38,.59,.037,.024)
  }else if(look===7){
   for(let j=-2;j<=2;j++)h(j%2?0xffddf1:0xff5aac,.14*j,.437-.042*Math.abs(j),.213,.133,.134,.107);
   star(head,G,0,.609,.2,.18)
  }else{
   hat(0x1e4595,0,.36,0,.26,.2,.4);
   hat(trim,0,.27,0,.41,.054,.41);
   star(head,G,0,.32,.4,.134)
  }
  star(body,G,0,.20,.262,.18);star(body,jewel,0,.20,.299,.112)
 }
 if(!custom&&look>=2){
  const colors=[[0,0],[0,0],[0x1265ff,0x66ffff],[0x7414c8,0xff4091],[0xff2822,0xffd328],[0xffab08,0xfffbb7]];
  for(let a of [-1,1])for(let n=0;n<3;n++){
   const blade=box(body,colors[look][n%2],a*(.78-.08*n),.28+.27*(2-n),-.32,.98-.19*n,.208,.145);
   blade.rotation.z=a*(.75-.26*n);
   box(body,colors[look][1],a*(.81-.08*n),.325+.27*(2-n),-.238,.86-.19*n,.058,.029).rotation.z=blade.rotation.z
  }
 }
 batch(body);batch(head);
 const faceObj=mesh(head,new T.CylinderGeometry(.346,.346,.511,28,1,true,-1.15,2.3),expression(0),0,-.022,0);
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
 const scarf=group(hip,-.22,.442,-.165);
 box(scarf,0xffb20a,-.329,.03,0,.716,.185,.063);
 box(scarf,0xff632b,-.631,.03,0,.077,.19,.07);
 box(scarf,0xffce21,-.219,-.113,-.032,.596,.14,.06).rotation.z=.36;
 scarf.visible=i===0;batch(scarf);
 combineSuit(root);
 function pose(t,lean,mode,side){
   const kick=mode==='dive',crash=mode==='fall'||mode==='ow',yay=mode==='bounce'||mode==='cheer',hero=mode==='hero';
   const bop=sin(t*4+i),swing=sin(t*(crash?20:6)+i*2);
   hip.rotation.set(kick?-.15:0,side*.25+lean*.23,-lean*.35+(hero?.15:.066*bop));
   head.rotation.set(kick?.13:-.072,-lean*.12-side*.16,.072*bop+(hero?-.135:0));
   scarf.rotation.z=.24*bop+(kick?-1:0);scarf.rotation.y=.45+.36*lean;
   faceObj.material=expression(crash?3:hero?1:(yay||kick)?2:0);
   for(let {a,arm,lo} of arms){
    let high=kick?2.24:crash?2.7+.32*a*swing:yay?2.11:hero?(a===-1?2.59:1.24):1.04+.22*a*bop;
    arm.rotation.set(high>1.9?-.45:-.33,0,a*high);
    lo.rotation.set(-.487,0,a*(.23+.19*swing))
   }
   for(let {a,thigh,calf} of legs){
    let f=kick?(a===-1?-.35:.19):crash?swing*a:hero?(a===1?-1.34:.25):-.36+.46*a*swing;
    thigh.rotation.set(f,0,a*(kick?.09:hero?.387:.179));
    calf.rotation.x=kick?.06:hero?(a===1?.44:1.05):.59+.25*a*bop
   }
 }
 // Repaint only suit vertices, leaving the face, hair and accessories intact.
 const tones=[[coat,pants,trim],[0x16c495,0x124d64,0xffff9b],[0xff559e,0x78246b,0xffd6ec],[0x0089ef,0x1637a4,0x82ffff],[0xff721c,0x8a1637,0xffed45],[0x9954ff,0x432880,0xf8caef],[0x201a37,0x131423,0xffbc07],[0x00d6e2,0x0a3263,0xafff2e],[0xb22bf1,0x171e59,0xff79ce]];
 let last=0,regions;
 function dye(id){
  if(id===last)return;
  const attr=root.children.find(m=>m.geometry?.attributes.jointId).geometry.attributes.color;
  if(!regions){
   regions=[[],[],[]];const color=new T.Color();
   for(let v=0;v<attr.count;v++){
    const ix=tones[0].indexOf(color.fromBufferAttribute(attr,v).getHex());
    if(ix>=0)regions[ix].push(v)
   }
  }
  tones[id].forEach((t,k)=>{const c=new T.Color(t);for(const v of regions[k])attr.setXYZ(v,c.r,c.g,c.b)});
  attr.needsUpdate=true;last=id
 }
 return {pose,root,head,hip,dye}
}
window.PArts={model,mesh,box,cyl,line,ell,hoop,star,batch,tex,group,colors};
})();

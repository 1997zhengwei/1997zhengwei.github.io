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
 if(!cache.has(key))cache.set(key,new T.TorusGeometry(r,t,6,34));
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
 [0xff9b0f,0x136bbc,0xffb538,0xffe766,0x733650]];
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
function model(scene,i,style){
 let [coat,pants,skin,trim,hair]=colors[i%4];
 const palette=[0xff2752,0x743458,0x00b48b,0xff72bc,0x28a3ff,0x302052,0x773bef];
 if(style){
  coat=palette[style[6]];hair=[hair,0x251832,0x08ab90,0xff967d,0xcceaff,0xffb739,0x3928a9][style[7]];
  trim=style[6]===5?0xffc323:trim
 }else if(i>3)coat=palette[i-3];
 const root=group(scene),hip=group(root,0,.81),body=group(hip),head=group(hip,0,.79),arms=[],legs=[];
 const bx=(...a)=>box(body,...a),h=(...a)=>ell(head,...a),hat=(...a)=>cyl(head,...a);
 bx(coat,0,.155,0,.72,.72,.395);
 bx(pants,0,-.165,0,.735,.095,.42);
 bx(trim,0,-.106,0,.735,.047,.41);
 bx(G,0,-.16,.224,.108,.073,.023);
 bx(W,0,.104,.202,.506,.469,.028);
 bx(W,0,-.105,0,.748,.097,.424);
 bx(W,0,.017,-.23,.466,.459,.071);
 for(let a of [-1,1]){
  bx(W,.217*a,.365,.224,.075,.33,.04);
  bx(W,.203*a,.306,-.225,.071,.446,.045).rotation.z=-a*.307;
  bx(trim,.092*a,.038,.228,.054,.18,.03);
  bx(W,.146*a,-.132,-.299,.247,.087,.049).rotation.z=a*.43;
  ell(body,coat,.093*a,.446,.234,.113,.085,.049);
  ell(body,G,.195*a,.294,.254,.036)
 }
 star(body,coat,0,.025,.249,.126);
 ell(body,coat,0,.018,-.277,.132,.128,.068);
 ell(body,0x45bf54,.058,.145,-.292,.067,.033,.041).rotation.z=.6;
 star(body,trim,0,.018,-.35,.07);
 ell(body,trim,0,.437,.267,.056);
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
 hat(style?palette[style[5]]:coat,0,.285,-.024,.4,.113,.394,24);
 hat(W,0,.394,-.02,.407,.129,.384,24);
 for(let j=0;j<8;j++)h(W,.313*sin(j*tau/8),.438,.313*cos(j*tau/8),.143,.138,.142);
 star(head,G,0,.306,.392,.094);
 if(i===0){
  for(let d of [-1,1])h(coat,d*.094,.287,-.426,.093,.063,.054);
  h(trim,0,.284,-.48,.045)
 }else if(i===1){
  for(let a of [-1,1])h(coat,.365*a,.226,-.156,.127,.119,.113);
  for(let a of [-1,1])h(hair,.264*a,-.097,-.254,.176,.188,.197)
 }else if(i===2){
  for(let a of [-1,1]){h(0x18b281,.364*a,.276,0,.114);h(W,.364*a,.3,.065,.082);h(K,.364*a,.309,.135,.038)}
 }else{
  const lens=hoop(head,0xac6230,.139,.035,.328,.119,.018);lens.rotation.y=.28
 }
 if(style){
 let k=style[5],b=style[8],c=palette[k];
 for(let a of [-1,1]){
  if(k===1||k===2)h(c,a*.29,.463,.17,.134,k===2?.206:.122,.106).rotation.z=-a*.41;
  if(k>=4)star(head,k===5?G:c,a*.22,.438,.33,.131);
  if(b===1)cyl(body,0xd57d35,0,.1,-.375,.345,.118).rotation.x=1.57;
  if(b===6)hoop(body,G,0,.131,-.448,.67,.048);
  if(b>1&&b<6)for(let j=0;j<3;j++)ell(body,b===5?G:palette[b],a*(.44+j*.068),.26-.138*j,-.353,.436,.123,.084).rotation.z=a*(.74-j*.33)
 }
 if(k===3)hat(G,0,.477,.279,.008,.293,.105);
 if(k>=4)star(head,G,0,.47,.413,.136);
 }
 batch(body);batch(head);
 const faceObj=mesh(head,new T.CylinderGeometry(.354,.354,.511,28,1,true,-1.15,2.3),expression(0),0,-.022,0);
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
 const splat=group(head,0,.08,.306);
 ell(splat,W,.204,.052,0,.174,.181,.112);
 ell(splat,W,.127,-.062,.056,.089,.172,.085);
 ell(splat,W,.276,-.051,-.015,.084,.164,.067);
 for(let a of [-1,1])ell(splat,W,-.22,.092*a,-.009,.062,.054,.068);
 batch(splat);
 function pose(t,p,show,cheer){
  const run=!show&&!cheer,bop=sin(t*4.73+i),beat=sin(t*14.5+i),hurt=run&&p.stun>0;
  hip.position.y=.82+(run?.068*Math.abs(beat):.018*bop);
  hip.rotation.set(run?-.098:0,run?.099*beat:0,run?-.027*p.vx:.025*bop);
  head.rotation.set(run?-.09:.022,run?.057*bop:-.1,.047*bop);
  splat.visible=hurt||run&&p.shield>.73;
  faceObj.material=expression(hurt?3:cheer?2:show?(i===0?1:2):0);
  for(let {a,arm,lo} of arms){
   arm.rotation.set(-.26+.19*a*beat*run,0,a*(hurt?1.41:2.52+.11*bop));
   lo.rotation.set(-.11,0,a*(hurt?.17:.53));
  }
  for(let {a,thigh,calf} of legs){
   thigh.rotation.set(run?a*beat*.866-.19:show?a*(i?.24:.47):-.12+.29*bop*a,0,.094*a);
   calf.rotation.x=run?.18+Math.max(0,-a*cos(t*14.5+i))*.94:a>0?.69:.11
  }
 }
 if(i>0){
  pose(.58,{vx:0,stun:0,shield:0},false,false);
  for(const {thigh,calf} of legs){calf.rotation.x=.28;batch(thigh,true);hip.remove(thigh)}
  hip.remove(head);batch(hip,true);hip.add(head);for(let l of legs)hip.add(l.thigh)
 }
 return {pose,root,head}
}
window.PArts={model,mesh,box,cyl,line,ell,hoop,star,batch,tex,group,colors};
})();

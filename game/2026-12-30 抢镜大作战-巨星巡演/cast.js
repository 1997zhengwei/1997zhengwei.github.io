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
 const o=mesh(g,geo.s||(geo.s=new T.SphereGeometry(1,12,8)),c,x,y,z,lit);o.scale.set(w,h,d);return o
}
function cyl(g,c,x,y,z,r,h,r2=r,n=20,lit=false){
 const key=n+','+r2/r;
 if(!cache.has(key))cache.set(key,new T.CylinderGeometry(1,r2/r,1,n));
 const o=mesh(g,cache.get(key),c,x,y,z,lit);o.scale.set(r,h,r);return o
}
function hoop(g,c,x,y,z,r,t,lit=false){
 let key='tor'+r+','+t;
 if(!cache.has(key))cache.set(key,new T.TorusGeometry(r,t,8,52));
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
   if(k===5){c.fillStyle='#38204e';for(let j=0;j<10;j++){const d=j%2?10:22;c.lineTo(x+Math.sin(j*PI/5)*d,53-Math.cos(j*PI/5)*d)}c.fill();c.fillStyle='#181329'}
   else if(k===6){c.moveTo(x-14,56);c.lineTo(x+14,56);c.stroke()}
   else if(k===2||k===3||k===1&&i===1){c.moveTo(x-12,65);c.quadraticCurveTo(x,42,x+12,65);c.stroke()}
   else{c.ellipse(x,56,10.8,18,0,0,tau);c.fill()}
  }
  c.beginPath();if(k===4){
   c.moveTo(89,100);c.lineTo(167,100);c.quadraticCurveTo(126,147,89,100);c.fill();
   c.fillStyle='#f24666';c.beginPath();c.ellipse(139,121,17,23,.18,0,tau);c.fill()
  }else if(k===6){c.moveTo(118,98);c.bezierCurveTo(150,104,150,110,123,111);c.bezierCurveTo(150,113,149,120,118,124);c.stroke()}
  else if(k===3){c.ellipse(128,108,15,19,0,0,tau);c.fill()}
  else if(k===1||k===2){c.moveTo(89,94);c.quadraticCurveTo(128,103,167,94);c.bezierCurveTo(161,147,95,147,89,94);c.fill();c.fillStyle='#ff6776';c.beginPath();c.ellipse(128,123,17,7,0,0,tau);c.fill()}
  else{c.moveTo(85,93);c.bezierCurveTo(94,134,162,134,171,92);c.stroke()}
 }); face.set(k,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 }
 return face.get(k)
}
function model(scene,i,code=null,dye=-1){
 const custom=Number.isInteger(code),[hatId,faceId,fit,colorId,mood,gesture]=custom?StyleRoom.decode(code):[i,0,i,0,0,0];
 const [coat,pants,trim]=custom?StyleRoom.palettes[colorId]:dye>=0?StyleRoom.palettes[dye]:[colors[i][0],colors[i][1],colors[i][3]];
 const skin=colors[custom?0:i][2],hair=colors[custom?0:i][4];
 const root=group(scene),hip=group(root,0,.81),body=group(hip),head=group(hip,0,.79),arms=[],legs=[];
 const bx=(...a)=>box(body,...a),h=(...a)=>ell(head,...a),hat=(...a)=>cyl(head,...a);
 bx(coat,0,.155,0,.72,.72,.395);
 bx(pants,0,-.165,0,.735,.095,.42);
 bx(trim,0,-.106,0,.735,.047,.41);
 bx(G,0,-.16,.224,.108,.073,.023);
 cyl(body,skin,0,.525,0,.14,.165);
 bx(trim,0,.49,0,.53,.068,.425);
 if(fit===3){
  bx(W,0,.26,.206,.23,.43,.021);
  for(let a of [-1,1]){
   bx(0x535579,a*.163,.285,.22,.105,.44,.045).rotation.z=-a*.44;
   bx(0xe93758,a*.066,.463,.25,.13,.092,.078).rotation.z=a*.17
  }
  for(let y of [.045,.167,.287])ell(body,K,0,y,.233,.023);
  bx(W,.263,.27,.22,.114,.052,.03);ell(body,G,0,.452,.27,.04)
 }else if(fit===0){
  bx(W,0,.19,.213,.2,.532,.024);
  for(let a of [-1,1]){
   bx(0x9b1c47,a*.134,.196,.23,.033,.554,.06);
   bx(W,a*.245,.03,.214,.119,.038,.026).rotation.z=a*.29;
  }
  star(body,G,.246,.326,.228,.092);bx(K,0,.36,.245,.205,.105,.044);
  ell(body,0x83ffef,0,.36,.277,.041,.041,.024)
 }else if(fit===2){
  for(let a of [-1,1]){bx(pants,a*.219,.337,.215,.103,.34,.035);ell(body,G,a*.216,.253,.25,.035)}
  bx(pants,0,.071,.236,.53,.292,.054);bx(0x83eef3,0,.098,.271,.213,.111,.019);
 }else{
  bx(trim,0,.066,.219,.409,.124,.04);
  for(let a of [-1,1])bx(W,a*.105,.364,.23,.022,.151,.035);
  star(body,W,0,.19,.258,.119);
  if(custom&&fit===4){
   cyl(body,coat,0,-.207,0,.426,.277,.533,18);
   cyl(body,trim,0,-.327,0,.521,.042,.537,18);
   for(let a of [-1,1])bx(0xff486c,a*.061,.449,.252,.12,.113,.06).rotation.z=-.3*a;
  }else if(!custom&&(fit===1||fit===5))bx(coat,0,-.216,0,.79,.14,.45)
 }
 hat(skin,0,0,0,.343,.553,.343,36);
 hat(skin,0,.275,0,.31,.045,.345,32);
 hat(skin,0,-.278,0,.34,.044,.302,32);
 if(hatId===0){
  h(hair,0,.232,-.047,.391,.226,.379);
  for(let a of [-1,1])h(hair,.31*a,.133,.008,.062,.145,.178);
  for(let j=0;j<4;j++)h(hair,-.218+.146*j,.236,.244,.139,.087,.085).rotation.z=.29;
  h(coat,0,.321,-.045,.405,.184,.412);hat(coat,0,.292,-.048,.4,.104,.408);
  h(coat,-.11,.275,-.38,.343,.04,.243);
  box(head,W,0,.294,.355,.294,.094,.043);
  for(let a of [-1,0,1])h(coat,a*.066,.295,.38,.017,.017,.011);
  h(W,0,.509,-.047,.058,.036,.058);
  for(let a of [-1,1]){h(K,a*.373,0,0,.057,.179,.159);h(G,a*.41,0,0,.054,.138,.117);h(coat,a*.454,0,0,.022,.087,.078)}
 }else if(hatId===1||hatId===4){
  h(coat,0,.037,-.072,.428,.42,.398);
  for(let a of [-1,1]){
    h(coat,a*.323,0,.032,.093,.314,.236);
    if(hatId===1){
     let e=group(head,a*.19,.273);e.rotation.z=-a*(a===1?.41:.17);
     ell(e,coat,0,.231,0,.12,.347,.105);ell(e,W,0,.24,.06,.074,.256,.06)
    }else{h(coat,a*.222,.338,0,.157);h(W,a*.222,.375,.077,.107);h(K,a*.222,.387,.163,.057)}
  }
  if(hatId===1)star(head,G,.245,.27,.271,.123)
 }else if(hatId===2){
  h(G,0,.23,-.022,.391,.183,.378);hat(coat,0,.251,0,.39,.11,.38);
  for(let j=0;j<8;j++){
   const a=j*tau/8,g=group(head,0,.349,0);g.rotation.y=a;
   const leaf=ell(g,j%2?0x00ad69:0x64d741,0,.14,.116,.085,.259,.064);leaf.rotation.x=.54;
  }
  box(head,0xf76614,0,.226,.373,.36,.069,.045);star(head,W,0,.231,.398,.057)
 }else if(hatId===3){
  h(hair,0,.233,-.07,.388,.195,.351);
  hat(K,0,.325,0,.493,.049);hat(coat,0,.52,0,.31,.387,.292);hat(trim,0,.404,0,.311,.094);hat(K,0,.716,0,.316,.038);
  star(head,G,.168,.412,.287,.097);
  if(!custom){const lens=hoop(head,G,.147,.074,.339,.114,.015);lens.rotation.y=.28}
 }else if(hatId>=6){
  h(hair,0,.2,-.078,.399,.261,.378);
  for(let a of [-1,1])h(hair,.319*a,.106,-.033,.066,.184,.206);
  for(let j=0;j<4;j++)h(hair,-.222+.147*j,.233,.236,.143,.079,.109).rotation.z=.39;
  if(hatId===6){
   const band=hoop(head,coat,0,.081,-.044,.42,.059);
   band.scale.y=1.09;h(hair,0,-.183,-.13,.32,.18,.22);
  }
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
 if(custom)for(let a of [-1,1]){
  const pos=group(head,a*.157,.037,.317);pos.rotation.y=a*.386;
  if(faceId===1){
    const pts=[[-.02,.067],[.054,.14],[.13,.149],[.177,.09],[.166,.014],[0,-.138],[-.166,.014],[-.177,.09],[-.13,.149],[-.054,.14]];
    for(let [r,col,z] of [[1,0xff3466,.032],[.76,0x521856,.043]]){
     const path=new T.Shape(pts.map(([x,y])=>new T.Vector2(x*r,y*r)));
     mesh(pos,new T.ShapeGeometry(path),col,0,0,z,true);
    }
    box(pos,0xffffff,-.088,.064,.046,.064,.019,.011,true).rotation.z=.63;
    box(head,0xff5776,0,.058,.368,.095,.032,.028);
  }else if(faceId===2){
    hoop(pos,0x2c1a41,0,.025,.042,.13,.019);
    box(head,K,0,.073,.363,.084,.026,.028);
    line(head,K,[a*.267,.081,.303],[a*.374,.065,.019],.014)
  }else if(faceId===3){
    ell(pos,0xff7080,a*.034,-.095,.032,.084,.045,.015,true);
    for(let j=-1;j<2;j++)box(pos,0xffcaba,a*.034+j*.031,-.094,.05,.009,.04,.01,true).rotation.z=-.41;
  }else if(faceId===4){
    star(pos,0xff468c,.055*a,-.099,.022,.079,true);star(pos,W,.055*a,-.099,.04,.042,true);
  }
 }
 batch(body);batch(head);
 const faceObj=mesh(head,new T.CylinderGeometry(.346,.346,.511,28,1,true,-1.15,2.3),expression(0),0,-.022,0);
 for(let a of [-1,1]){
  const arm=group(hip,a*.492,.397),lo=group(arm,0,-.322);
  box(arm,fit===0?W:coat,0,-.102,0,.244,.419,.35);
  box(arm,trim,0,-.227,0,.251,.062,.36);
  box(lo,fit===0?W:coat,0,-.047,0,.241,.284,.328);
  box(lo,fit===0?coat:trim,0,-.145,0,.247,.077,.35);
  box(lo,skin,0,-.269,.009,.239,.205,.313);batch(lo);batch(arm);
  arms.push({a,arm,lo});
  const thigh=group(hip,.185*a,-.18),calf=group(thigh,0,-.292);
  box(thigh,pants,0,-.119,0,.34,.369,.352);box(calf,pants,0,-.083,0,.331,.253,.338);
  box(calf,trim,0,-.18,0,.339,.054,.351);
  box(calf,fit===3?K:coat,0,-.248,.045,.351,.132,.47);
  box(calf,W,0,-.315,.045,.357,.057,.478);
  box(calf,W,0,-.235,.265,.207,.049,.066);batch(calf);batch(thigh);
  legs.push({a,thigh,calf})
 }
 const glasses=group(head,0,.034,.338),phones=group(head),coat2=group(hip),crown=group(head,0,i===1?.988:i===2||i===3?.885:.689,-.039);
 for(let a of [-1,1]){
  const glass=group(glasses,a*.152,0,0);glass.rotation.y=a*.28;
  box(glass,G,0,0,0,.289,.184,.037);box(glass,0x220f46,0,0,.024,.251,.153,.02,true);
  box(glass,0x80faff,-.057,.013,.041,.028,.119,.017,true).rotation.z=-.53;
  star(glass,0xffed69,.052,.028,.043,.047,true);
  ell(phones,G,a*.449,.008,-.033,.086,.18,.172);
  ell(phones,0x52fbff,a*.503,.008,-.03,.046,.145,.136,true);
  box(coat2,0x26164a,a*.263,.152,.235,.211,.656,.086);
  box(coat2,G,a*.136,.276,.299,.091,.459,.063,true).rotation.z=-a*.382;
  box(coat2,0xe71a45,a*.065,.434,.332,.121,.105,.053).rotation.z=-a*.329
 }
 star(coat2,G,.267,.106,.306,.112,true);
 box(glasses,G,0,.014,0,.169,.043,.021);
 cyl(crown,G,0,0,0,.331,.125,.29,16,true);cyl(crown,0xff8c12,0,-.081,0,.3,.038);
 for(let k=0;k<7;k++){
  const a=k*tau/7,x=.256*sin(a),z=.256*cos(a);
  cyl(crown,G,x,.118,z,.013,.213,.125,5,true);ell(crown,W,x,.229,z,.038,.038,.038,true)
 }
 ell(crown,0xff245b,0,0,.321,.065,.063,.041,true);
 for(let g of [crown,coat2,phones,glasses])batch(g);
 const shield=mesh(root,new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial({color:0x59f9ff,transparent:true,opacity:.178,depthWrite:false}),0,1,0);shield.scale.set(1,1.29,1);
 const wrap=hoop(root,0x90feff,0,1,0,1,.022,true);wrap.scale.y=1.28;
 const spiral=group(root);for(let k=0;k<3;k++){let o=mesh(spiral,new T.TorusGeometry(1.07+k*.29,.049,5,24,4.7),[0xff5eaa,0xffffff,0x81feff][k],0,.42+k*.32,0,true);o.rotation.set(PI/2,0,k*2.11)}batch(spiral);
 const chute=group(root),helicopter=group(root),rotor=group(root,0,3.67,0);
 for(let a of [-1,1]){
  line(chute,W,[a*.54,1.37,0],[a*1.081,2.86,0],.02);
  line(helicopter,W,[a*.4,1.37,0],[a*.63,2.65,0],.025)
 }
 ell(chute,G,0,2.862,0,1.204,.388,.729);ell(chute,0xffeb6a,0,2.895,0,.44,.453,.757);star(chute,0xff4180,0,2.986,.766,.186);
 ell(helicopter,0xff436c,0,3.08,0,.893,.493,.557);ell(helicopter,0x3a3067,.186,3.17,.236,.691,.329,.411);box(helicopter,0xff5577,-1,3.11,0,1.42,.178,.226);
 box(helicopter,G,-1.58,3.264,0,.165,.558,.208);box(helicopter,G,0,3.56,0,.076,.247,.076);box(rotor,K,0,0,0,2.77,.046,.194);
 for(const o of [chute,helicopter])batch(o);
 const heat=group(root);for(let k=0;k<6;k++)star(heat,G,1.025*sin(k*tau/6),.236+k*.264,1.025*cos(k*tau/6),.113,true);
 batch(heat);
 const victory=group(arms[1].lo,0,-.341,0);
 for(const d of [-1,1]){const f=box(victory,skin,.055*d,-.088,0,.067,.215,.086);f.rotation.z=d*.27}
 batch(victory);
 function move(p,c,t,show,pre,taking=false){
  const hit=p.stun>0,dash=p.dash>0,run=Math.min(1,Math.hypot(p.vx,p.vz)/4.5),air=p.y>.03;
  const swing=sin(p.stride),bop=sin(t*3.9+i*1.87),pose=show||taking&&custom||pre&&!air&&run<.27;
  const tilt=PanicRules.pose(p).tilt;
  root.position.set(p.x,p.y,p.z);
  root.rotation.y=c.a;
  const side=p.vx*c.c-p.vz*c.b;
  hip.position.y=.82+(air?0:run>.11?Math.abs(swing)*.081:.021*bop);
  hip.rotation.set(tilt*(p.hz*c.c+p.hx*c.b)+(dash?.25:0),.059*bop+(show?(i%2?.28:-.2):side*.079),-tilt*(p.hx*c.c-p.hz*c.b)-(dash?.33: .047)*side/(dash?10:1)+(pose?.075*bop:0));
  head.rotation.set(-c.p*.61-(dash?.18:0),-hip.rotation.y*.84-(p.x-c.x)*.056,.075*bop+(pose?.102:0));
  faceObj.material=expression(custom&&(taking||!hit)?[1,0,2,4,5,6][mood]:hit?3:air||dash?2:pose?(i%3===0?1:i%3===1?2:0):0);
  for(let {a,arm,lo} of arms){
   arm.rotation.set(-.12+a*swing*run*.86,0,a*(.127+.033*bop));
   lo.rotation.x=-.1-.62*run;
   if(pose){
    const up=a===(i%2?1:-1)||i===2||i===5;
    arm.rotation.set(up?-.16:-.3,0,a*(up?2.2+.22*bop:.49));
    lo.rotation.set(up?-.25:-.74,0,up?a*.35:0);
   }else{lo.rotation.z=0}
   if(air||hit){arm.rotation.set(-.44,0,a*(2.15+bop*.27));lo.rotation.x=-.38}
   if(dash){arm.rotation.set(-1.34,0,a*.16);lo.rotation.x=-.31}
  }
  for(let {a,thigh,calf} of legs){
   thigh.rotation.set(air?(a<0?-1.03:.22):-a*swing*run*.71,0,a*(.04+(pose?.056:0)));
   calf.rotation.x=air?1.06:Math.max(0,-a*cos(p.stride))*.97*run;
   if(hit){thigh.rotation.x=-.42;calf.rotation.x=.4}
  }
  const level=p.look||0,loud=p.combo>=5;
  root.scale.setScalar(PanicRules.scale(p));
  glasses.visible=custom?faceId===5:level>=1;phones.visible=custom?hatId===6:level>=3;
  coat2.visible=custom?fit===5:level>=5;
  crown.visible=custom?hatId===7||loud&&!taking:level>=7||loud;
  if(custom)crown.position.y=hatId===1?1.012:hatId===2||hatId===3?.899:.625;
  crown.rotation.y=t*.49;shield.visible=wrap.visible=!!p.shield;spiral.visible=!!p.swirl||!!p.ghost;spiral.rotation.y=t*11;
  chute.visible=!show&&p.skills[13]>0&&p.y>.03&&p.vy<0&&!p.stun;helicopter.visible=rotor.visible=p.entry>0;rotor.rotation.y=t*26;
  heat.visible=loud&&!taking||!!(code&(1<<20))||!!(code&(1<<18))&&(show||p.entry>0||p.intro);heat.rotation.y=t*3;
  victory.visible=false;
  if(custom&&pose&&(taking||!air&&!hit)){
   for(let {a,arm,lo} of arms){
    const z=gesture===0?(a<0?2.17+.21*bop:.35):gesture===1?2.33+bop*.11:gesture===2?1.54:gesture===3?(a<0?.21:2.71):a<0?.4:2.09;
    arm.rotation.set(gesture===3&&a>0?-.48:-.22,0,z*a);
    lo.rotation.set(gesture===2?0:-.28,0,a*(gesture===4&&a>0?.76:gesture===0&&a<0?.45:.07))
   }
   if(gesture===4)victory.visible=true;
   if(gesture===2)hip.rotation.z+=.12
  }
 }
 function dispose(){
   root.parent?.remove(root);
   root.traverse(o=>{if(o.isMesh&&(o.material.vertexColors||o===faceObj||o===shield))o.geometry.dispose()});
   shield.material.dispose()
 }
 return {move,root,dispose,code,dye,coat}
}
window.PArts={model,mesh,box,cyl,line,ell,hoop,star,batch,tex,group,colors};
})();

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
 [0xff2752,0x28315d,0xffc153,0xffcc27,0x673348],
 [0x9859ff,0x422457,0xe89046,0x7ceaff,0x4a2346],
 [0x05ba93,0x07456b,0xffd089,0xa9ff77,0x1b3752],
 [0xff9b0f,0x136bbc,0xffb538,0xffe766,0x733650],[0x2695ff,0x243455,0xbc6e42,0xf9ca40,0x362239],[0xff66b3,0x6e3155,0xffce8a,0x90edff,0xa33853]];
colors.push([0xff6249],[0x5db7fb]);
// Satin vinyl with a broad studio softbox and cool edge light.
const vinyl=new T.ShaderMaterial({
 vertexColors:true,
 vertexShader:`varying vec3 tint,norm;
 void main(){tint=color;norm=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 tint,norm;
 void main(){
 vec3 n=normalize(norm);
 float d=dot(n,normalize(vec3(-.55,.85,.68)));
 float edge=1.-abs(n.z);
 float h=max(0.,dot(n,normalize(vec3(-.44,.62,1.))));
 vec3 base=tint*mix(vec3(.48,.40,.61),vec3(1.12,1.08,1.01),smoothstep(-.85,1.,d));
 base+=vec3(.13,.18,.23)*edge*edge*(.7+.55*n.y);
 base+=vec3(1.,.94,.86)*(.085*pow(h,10.)+.18*pow(h,65.));
 gl_FragColor=vec4(base,1.);
 }`
});
// Rounded moulds. Project the bevel strips onto a smaller box plus a sphere.
function mould(g,c,x,y,z,w,h,d,r=.06){
 const key=[w,h,d,r].join('/');
 if(!cache.has(key)){
  const dim=[w/2,h/2,d/2],b=new T.BufferGeometry(),ps=[],ns=[],ix=[];
  const inner=dim.map(t=>t-r),grid=dim.map(t=>[-t,r-t,t-r,t]);
  for(let i=0;i<3;i++)for(let sign of [-1,1]){
   const j=(i+1)%3,k=(i+2)%3;
   for(let u=0;u<4;u++)for(let v=0;v<4;v++){
    const p=[];p[i]=dim[i]*sign;p[j]=grid[j][u];p[k]=grid[k][v];
    const q=p.map((t,l)=>Math.max(-inner[l],Math.min(t,inner[l]))),n=p.map((t,l)=>t-q[l]),len=Math.hypot(...n);
    const a=ps.length/3;
    for(let l=0;l<3;l++){ns.push(n[l]/len);ps.push(q[l]+r*n[l]/len)}
    if(u&&v)ix.push(...(sign>0?[a-5,a-1,a,a-5,a,a-4]:[a-5,a,a-1,a-5,a-4,a]))
   }
  }
  b.setAttribute('position',new T.Float32BufferAttribute(ps,3));b.setAttribute('normal',new T.Float32BufferAttribute(ns,3));b.setIndex(ix);cache.set(key,b)
 }
 return mesh(g,cache.get(key),c,x,y,z)
}
const fur=[0xffbb75,0xff90ba,0x96e8ff,0xbe8351,0xc1a6ff,0x44dcb2,0xfff5dc,0x49416c,0xffc02b,0x6550cb,0x9aa7cb,0xf97838,0x82dc56,0xc74a31];
const suits=[0xb71a47,0x159ae9,0x6948dc,0x00c39b,0xffaf05,0x252151,0xff8bcb,0xfff4cd,0xeb7137,0x7040e6];
const presets=[[0,0,0,0,0,0,1,0,1],[1,1,1,1,1,6,2,1,2],[0,8,0,0,1,4,4,2,3],[6,3,0,2,0,1,3,0,0],[2,7,2,3,2,5,5,3,4],[5,5,4,0,0,3,6,4,3],[8,6,2,1,1,2,7,1,5],[0,8,0,1,1,8,8,5,3],[1,9,1,1,3,9,9,5,5],
 [12,6,0,0,0,3,0,0,1],[13,10,0,0,1,1,0,0,0],[14,6,0,4,0,0,0,0,1],
 [15,11,0,0,1,2,0,0,3],[16,12,0,0,0,4,0,0,0],[17,13,0,0,0,1,0,0,2]];
function roster(parts){
 let kinds=new Set([parts[0]]);
 return [9,10,11,12,13,14,1,5,3,6].filter(k=>{
   let id=presets[k][0];if(kinds.has(id))return false;kinds.add(id);return true
 }).slice(0,7)
}
function discard(root){
 root.traverse(o=>{if(o.isMesh&&o.material.vertexColors)o.geometry.dispose()});root.parent?.remove(root)
}
function model(scene,i,parts=presets[[9,10,11,12,13,14,1,5][i]]){
 const [kind,tint,ears,eye,face,shirt,hat,back,fx]=parts;
 const root=group(scene),head=group(root,0,1.77,0),body=group(root),feet=[],arms=[];
 const f=fur[tint],s=suits[shirt],cream=0xfff2d8,pink=0xff5877,skin=0xffcd38,ink=0x17152b;
 const trim=[G,W,G,0x9cff58,0x422445,pink,W,0xff906f,0xffe16a,0x64fcff][shirt];
 const pants=shirt===5?ink:0x263166;
 mould(body,pants,0,.55,0,.88,.22,.51);
 mould(body,s,0,.913,0,.94,.76,.56,.085);
 mould(body,trim,0,.61,0,.951,.082,.57,.032);
 mould(body,ink,0,1.244,0,.85,.135,.55);
 for(let a of [-1,1]){
  const foot=group(root,a*.227,.55,0);feet.push(foot);
  mould(foot,pants,0,-.207,0,.431,.41,.48);
  mould(foot,s,0,-.4,.059,.442,.24,.634,.076);
  mould(foot,W,0,-.504,.059,.449,.095,.64,.041);
  mould(foot,trim,0,-.356,.266,.318,.066,.207,.03);
  batch(foot);
  const arm=group(root,a*.65,1.125,0);arms.push(arm);
  mould(arm,s,0,-.11,0,.36,.53,.488,.07);
  mould(arm,trim,0,-.335,0,.371,.107,.495,.04);
  mould(arm,skin,0,-.514,0,.32,.284,.386,.085);
  batch(arm);
  if(back===1||back===3)for(let j=0;j<4;j++)ell(body,back===1?W:K,a*(.73+j*.105),.84+j*.139,-.4,.147,.423,.104).rotation.z=-a*.86;
  if(back===2)ell(body,0x91ecff,.82*a,1,-.38,.39,.49,.095).rotation.z=-a*.65;
  if(back===5){cyl(body,W,.57*a,.92,-.428,.187,.73);cyl(body,pink,.57*a,.42,-.428,.179,.273,.015)}
 }
 if(back===4)for(let j=0;j<3;j++)cyl(body,0xff5d69,0,.59+j*.28,-.44,.01,.38,.165,5).rotation.x=-1.43;
 if([0,2,8].includes(shirt)){
  mould(body,cream,0,.931,.281,.352,.537,.051,.023);
  for(let a of [-1,1]){
   mould(body,trim,a*.23,.93,.32,.063,.575,.054,.022).rotation.z=-a*.22;
   ell(body,shirt===0?0xed2953:0x46208b,a*.131,1.089,.386,.161,.106,.078).rotation.z=a*.32;
   for(let j=0;j<2;j++)ell(body,G,a*.34,.766+.154*j,.286,.042)
  }
  ell(body,G,0,1.075,.448,.094);ell(body,0x13dcef,0,1.078,.503,.059)
 }else if(shirt===6||shirt===7){
  cyl(body,s,0,.678,0,.405,.32,.586,16).scale.z*=.73;
  for(let j=0;j<16;j++)ell(body,cream,.54*sin(j*PI/8),.534,.385*cos(j*PI/8),.103,.079,.096);
  for(let a of [-1,1])ell(body,W,a*.131,1.107,.28,.166,.136,.08);
  ell(body,pink,0,1,.358,.094)
 }else if(shirt===4){
  for(let y of [.76,1])mould(body,trim,0,y,0,.95,.117,.578,.05)
 }else{
  mould(body,s,0,.753,.313,.6,.187,.088,.04);
  for(let a of [-1,1]){
   line(body,cream,[a*.212,1.217,.301],[a*.149,.959,.341],.025);
   ell(body,G,a*.149,.959,.342,.038)
  }
  star(body,trim,0,.806,.369,.13)
 }
 // Animal hoods around a cylindrical smiley head.
 const panda=kind===12,mouse=kind===13,calico=kind===14,fox=kind===15,frog=kind===16,red=kind===17;
 const mask=panda||kind===11?ink:red?0x642139:f;
 mould(head,f,0,.059,-.05,1.398,1.145,1.114,.299);
 mould(head,mask,0,-.046,.341,1.247,.933,.549,.242);
 mould(head,cream,0,-.059,.477,1.172,.856,.52,.159);
 const visor=group(head,0,-.063,.479);
 cyl(visor,skin,0,0,0,.531,.706,.531,36).scale.z*=.595;
 const mark=(x,y,r,h,c=ink)=>ell(visor,c,x,y,.318*Math.sqrt(1-x*x/.282),r,h,.024);
 for(let a of [-1,1]){
  const x=a*.203;
  if(eye===1)star(visor,ink,x,.06,.302,.092);
  else if(eye===2||eye===3)mark(x,.06,.083,.023).rotation.z=a*(eye===3?.53:.05);
  else mark(x,.061,.052,.092,eye===4&&a===1?0x1166a4:ink);
 }
 if(face===1||face===3){
  mark(0,-.117,.136,.101);mark(0,-.161,.094,face===3?.098:.041,pink).position.z+=.013
 }else{
  const smile=t=>[.158*t,face===2?-.109-.076*t*t:-.176+.094*t*t,.321-.014*t*t];
  for(let j=-4;j<4;j++)line(visor,ink,smile(j/4),smile((j+1)/4),.022);
  for(let a of [-1,1])ell(visor,ink,...smile(a),.022)
 }
 const style=ears||([2,3,8,11,14,15,17].includes(kind)?2:kind===1?3:[4,5,7,9,16].includes(kind)?4:0);
 for(let a of [-1,1]){
  const ac=calico?(a<0?0xff8730:ink):fox||panda?ink:mask;
  if(style===2){
   const ear=group(head,a*.457,.603,0);ear.rotation.z=-a*.28;
   cyl(ear,ac,0,0,0,.044,.604,.305,4).rotation.y=PI/4;
   cyl(ear,red||fox?cream:0xff8993,0,-.035,.107,.008,.381,.167,4).rotation.y=PI/4
  }else if(style===1||style===3){
   const down=style===3,e=group(head,a*(down?.716:.304),down?.127:.748,-.066);e.rotation.z=a*(down?.21:-.18);
   mould(e,f,0,0,0,.366,.94,.278,.133);mould(e,0xff8398,0,0,.125,.206,.721,.073,.035)
  }else if(!style){
   const r=mouse?.388:kind===6?.148:.25;
   ell(head,ac,a*.542,.538,-.057,r,r,.164);
   ell(head,panda?0x433354:0xff92a0,a*.542,.538,.014,r*.69,r*.69,.111)
  }
  if(frog){
   ell(head,f,a*.374,.621,0,.238);ell(head,W,a*.374,.638,.116,.177);ell(head,ink,a*.374,.67,.24,.085)
  }else{
   if(panda||calico||red||fox||kind===11)ell(head,red||fox?cream:ac,a*.31,.41,.443,.186,.166,.102).rotation.z=a*.46;
   const z=panda||calico||red||fox||kind===11?.54:.508;
   ell(head,panda?0x302b43:ink,a*.31,.45,z,.055,.069,.035);
   ell(head,W,a*.296,.475,z+.029,.019)
  }
  if(kind===2||calico||kind===11)for(let j=0;j<2;j++)line(head,ink,[a*.568,.069-j*.093,.485],[a*.767,.092-j*.141,.443],.017)
 }
 if(!frog){
  if([4,7].includes(kind))ell(head,0xff7920,0,.416,.61,.182,.071,.116);
  else{
   ell(head,cream,0,.429,.579,.155,.089,.072);
   ell(head,mouse||kind===1?pink:ink,0,.457,.645,.068,.046,.036)
  }
 }
 if(panda&&!hat){
  line(head,0x307639,[0,.58,0],[.115,.824,0],.024);
  for(let a of [-1,1])ell(head,a===1?0x37bd55:0x9be83a,.066+a*.128,.779,.013,.192,.078,.081).rotation.z=a*.54
 }
 if(kind===3||red)for(let a of [-1,1])ell(head,cream,.292*a,.556,.399,.089,.043,.06).rotation.z=-a*.44;
 if(kind===8)for(let j=0;j<4;j++)ell(head,[pink,G,0x69eafb,0x9667ff][j],-.17+j*.141,.562,.423,.117,.092,.116);
 if(kind===4)for(let a of [-1,1])ell(head,cream,.31*a,.441,.471,.13,.117,.029);
 if(fox||red||calico||kind===3){
  const tail=group(body,.32,.592,-.332);tail.rotation.z=-1.04;
  mould(tail,f,0,.426,0,.299,.841,.286,.131);
  if(red)for(let j=0;j<2;j++)mould(tail,mask,0,.315+j*.234,0,.306,.113,.299,.051);
  mould(tail,cream,0,.901,0,.271,.294,.258,.122)
 }
 if(mouse&&!hat){mould(head,G,.074,.696,0,.421,.184,.36,.044).rotation.z=.17;for(let j=0;j<2;j++)ell(head,0xe98a10,.012+.151*j,.68+.049*j,.18,.041)}
 if(frog&&!hat)for(let j=-1;j<=1;j++)cyl(head,G,.108*j,.695,0,.086,.179,.039,6);
 if(kind===10)for(let a of [-1,1])mould(head,0x53eaff,.69*a,0,0,.185,.48,.39);
 if(kind===6)ell(head,0x6e351f,0,.535,.455,.15,.065,.049);
 if(kind===0||kind===1||kind===3||kind===6)ell(body,cream,0,.485,-.506,.183);
 if(kind===2||kind===11){line(body,f,[0,.45,-.39],[.5,.68,-.63],.11);line(body,f,[.5,.68,-.63],[.73,1.19,-.51],.111);ell(body,cream,.73,1.19,-.51,.124)}
 if(kind===8||hat===7)cyl(head,G,0,.81,.206,.024,.731,.175,8);
 if(kind===5||kind===7)for(let j=-1;j<=1;j++)ell(head,kind===5?G:0xff7442,.157*j,.652,0,.098,.222,.094);
 if(hat===8){
   // Art deco crystal tiara with sapphire cabochons
   for(let j=-2;j<=2;j++){
    let x=.186*j,k=1-.158*Math.abs(j);
    let gem=mesh(head,geo.gem||(geo.gem=new T.OctahedronGeometry(1)),0x71f9ff,x,.64+.29*k,.212);
    gem.scale.set(.14*k,.435*k,.123);
    ell(head,G,x,.64+.72*k,.212,.049)
   }
   for(let j=0;j<2;j++)hoop(head,j?0x8a4ac2:G,0,.605+j*.088,0,.474,.075).rotation.x=PI/2;
   for(let j=-4;j<=4;j++)ell(head,W,.508*sin(j*.32),.683,.508*cos(j*.32),.047);
   star(head,0x00b9f5,0,.694,.548,.143,true)
 }
 if(hat===1){
  ell(head,0xd91854,0,.764,0,.319,.277,.319);
  cyl(head,G,0,.708,0,.393,.153,.383);
  hoop(head,cream,0,.615,0,.378,.044).rotation.x=PI/2;
  for(let j=-3;j<=3;j++)ell(head,j?W:0x4aeaff,.39*sin(j*.42),.716,.39*cos(j*.42),j?.035:.073);
  ell(head,G,0,1.065,0,.083);
  for(let j=0;j<6;j++){let a=j*PI/3;cyl(head,G,.27*cos(a),.849,.27*sin(a),.023,.245,.122,5);ell(head,hat===8?0x00faff:pink,.27*cos(a),.98,.27*sin(a),.052)}
  star(head,0x00c3db,0,.706,.423,.093,true)
 }
 if(hat===2||hat===3){
  ell(head,hat===3?0xff8017:pink,0,.766,.143,.222,.218,.217);
  for(let a of [-1,1])ell(head,0x55c449,a*.102,.98,.128,.145,.055,.084).rotation.z=a*.46;
  if(hat===2)for(let j=-1;j<=1;j++)ell(head,W,.09*j,.778,.346,.018,.031,.018)
 }
 if(hat===4||hat===5)for(let a of [-1,1]){
  if(hat===5||kind===9)cyl(head,0xf63d55,.369*a,.704,.1,.012,.506,.164,7).rotation.z=-a*.5;
  else {line(head,K,[a*.222,.598,0],[a*.366,.979,0],.025);ell(head,G,a*.366,.979,0,.111)}
 }
 if(hat===6||hat===9){hoop(head,K,0,.09,0,.802,.057);for(let a of [-1,1]){ell(head,hat===9?0x61fcfa:G,.79*a,0,0,.172,.28,.29);star(head,W,.79*a,0,.25,.1)}}
 if(kind===9)for(let a of [-1,1])cyl(head,0xef2255,a*.52,.681,.24,.01,.42,.14,6);

 
 if(kind===5){
  for(let a of [-1,1]){
    for(let j=0;j<3;j++)cyl(head,0xff974a,.705*a,.48-j*.181,-.088,.003,.437,.159,5).rotation.z=-a*(.86+.42*j);
    cyl(head,cream,.244*a,-.368,.772,.074,.171,.003,7);
  }
  for(let j=0;j<3;j++)cyl(head,0xff815a,0,.816-.085*j,-.285*j,.005,.361,.163,5).rotation.x=-.55*j
 }
 if(hat===2){
  for(let a of [-1,1])ell(head,0xe91256,a*.13,.575,.48,.139,.077,.071).rotation.z=a*.29;
  ell(head,0xffb71c,0,.568,.543,.072);
  for(let j=0;j<5;j++)ell(head,W,.557+.102*sin(j*1.257),.423+.102*cos(j*1.257),.431,.079);
  ell(head,G,.557,.423,.498,.073)
 }
 if(hat===9){
  for(let a of [-1,1]){
    let ring=hoop(head,0x42fffc,.814*a,0,.143,.284,.044,true);ring.rotation.y=a*.543;
    star(head,0xffdf70,.805*a,.031,.318,.157,true)
  }
  let ring=hoop(head,0xffdf70,0,1.069,0,.737,.023,true);ring.rotation.x=1.34;ring.rotation.y=.29;
  ell(head,0xffffff,-.68,1.28,0,.083,.083,.083,true)
 }
 if(hat===5)for(let a of [-1,1]){
   for(let j=0;j<3;j++)ell(head,0xdd2f63,a*(.425+j*.056),.673+j*.106,.258,.139-j*.03,.125-j*.022,.079);
   hoop(head,G,.761*a,.452,.034,.122,.029)
 }
 batch(body);batch(head);
 root.traverse(o=>{if(o.material===matte)o.material=vinyl});
 let aura=group(root);if(fx)for(let j=0;j<5;j++){
  let a=j*tau/5,cc=[G,G,pink,0x67fffe,0xc481ff,[pink,G,0x00efdc,0x4fbaff,0xda9bff][j]][fx];
  star(aura,cc,.994*sin(a),.92+.74*cos(a),-.23,j%2?.055:.092,true)
 }batch(aura);
 function pose(t,p,show,cheer){
  let f=p.grab?1:Math.min(1,Math.hypot(p.vx,p.vz)*.21),b=sin(t*(p.grab?25:13)+i)*f;
  head.position.z=show?0:-.19;head.rotation.y=show?.16*sin(t*1.74+i):p.grab?.22*sin(t*18):0;
  head.rotation.x=show?.046*sin(t*2):-.57;head.rotation.z=.057*sin(3*t+i)+b*.099;root.position.y=.046*sin(t*4+i)+.088*Math.abs(b);root.scale.y=1+(show?.019*sin(t*3+i):p.grab?.05*sin(t*23):0);
  arms.forEach((arm,j)=>{let a=j?1:-1;arm.rotation.z=a*(p.grab||cheer?2.32+.38*sin(t*14):show&&j?2+.33*cos(t*6):.185);arm.rotation.x=p.swipe?-1.53:b*a;feet[j].rotation.x=-b*a*.88});
  aura.rotation.y=t*1.5
 }
 return {pose,root,head}
}
window.PArts={model,mesh,box,cyl,line,ell,hoop,star,batch,tex,group,colors,discard,presets,fur,suits,roster}
})();

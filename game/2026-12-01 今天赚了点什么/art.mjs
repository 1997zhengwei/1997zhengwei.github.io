import * as T from './vendor/three.module.js';
const geo=new Map(),mats=new Map();
const shapes=(key,make)=>{if(!geo.has(key))geo.set(key,make());return geo.get(key)};
function mat(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.7,metalness:.035}));return mats.get(color)}
export const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();parent?.add(g);g.position.set(x,y,z);return g};
function piece(parent,geometry,color,x,y,z,w=1,h=1,d=1){const m=new T.Mesh(geometry,mat(color));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function toyBlock(){
 const geometry=new T.BoxGeometry(1,1,1,3,3,3),pos=geometry.attributes.position,norm=geometry.attributes.normal;
 const vertex=new T.Vector3(),core=new T.Vector3(),direction=new T.Vector3();
 for(let i=0;i<pos.count;i++){
  vertex.fromBufferAttribute(pos,i);
  for(const axis of ['x','y','z'])if(Math.abs(vertex[axis])<.49)vertex[axis]=Math.sign(vertex[axis])*.43;
  core.copy(vertex).clampScalar(-.43,.43);direction.subVectors(vertex,core).normalize();
  vertex.copy(core).addScaledVector(direction,.07);pos.setXYZ(i,vertex.x,vertex.y,vertex.z);norm.setXYZ(i,direction.x,direction.y,direction.z)
 }
 return geometry;
}
// 可调圆角的方块：r 越大越圆（0.5 接近球）。用来做不同脸型
function roundedBlock(r){return shapes('rb'+r,()=>{
 const g=new T.BoxGeometry(1,1,1,10,10,10),pos=g.attributes.position,norm=g.attributes.normal,v=new T.Vector3(),core=new T.Vector3(),dir=new T.Vector3(),c=.5-r;
 for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);core.copy(v).clampScalar(-c,c);dir.subVectors(v,core);if(dir.lengthSq()<1e-9)dir.set(0,0,1);dir.normalize();v.copy(core).addScaledVector(dir,r);pos.setXYZ(i,v.x,v.y,v.z);norm.setXYZ(i,dir.x,dir.y,dir.z)}
 return g})}
export function box(p,x,y,z,w,h,d,c){
 const min=Math.min(w,h,d),max=Math.max(w,h,d);
 const geo=min>.12&&max<1.85&&max/min<5.5?shapes('toy-block',toyBlock):shapes('box',()=>new T.BoxGeometry());
 return piece(p,geo,c,x,y,z,w,h,d)
}
export const cyl=(p,x,y,z,rt,rb,h,c,n=24)=>piece(p,shapes('cy'+n+'-'+rt+'/'+rb,()=>new T.CylinderGeometry(rt/rb,1,1,n)),c,x,y,z,rb,h,rb);
export const ball=(p,x,y,z,w,h,d,c)=>piece(p,shapes('ball',()=>new T.SphereGeometry(1,16,12)),c,x,y,z,w,h,d);
export const ring=(p,x,y,z,r,t,c)=>piece(p,shapes('ring'+t/r,()=>new T.TorusGeometry(1,t/r,12,40)),c,x,y,z,r,r,r);
export function rod(p,a,b,r,color,n=12){const A=new T.Vector3(...a),B=new T.Vector3(...b),delta=B.clone().sub(A);const pos=A.addScaledVector(delta,.5);const m=cyl(p,pos.x,pos.y,pos.z,r,r,delta.length(),color,n);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m}
export function decal(p,x,y,z,w,h,paint,W=512,H=192){
 const c=document.createElement('canvas');c.width=W;c.height=H;paint(c.getContext('2d'),W,H);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
 m.position.set(x,y,z);p.add(m);return m;
}
export function print(p,x,y,z,w,h,word,ink='#fff9da',weight='900'){
 return decal(p,x,y,z,w,h,(c,W,H)=>{c.font=weight+' '+Math.round(H*.77)+'px "Arial Black","Microsoft YaHei",sans-serif';c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.fillText(word,W/2,H*.54,W*.94)});
}
const C={cream:0xffeee0,gold:0xffba28,ink:0x342942,green:0x168c89,pink:0xf3678d};
function wheel(p,x,y,z,r){const a=group(p,x,y,z);a.rotation.y=Math.PI/2;const spin=group(a);ring(spin,0,0,0,r,.065,0x353253);const hub=cyl(spin,0,0,0,r*.76,r*.76,.115,0xff8d54);hub.rotation.x=Math.PI/2;const cap=cyl(spin,0,0,.066,r*.32,r*.32,.03,0xffedb1);cap.rotation.x=Math.PI/2;const b=cap.clone();b.position.z=-.068;spin.add(b);for(const side of [-1,1])box(spin,0,r*.46,side*.065,.027,r*.39,.014,0xffdf99);bake(spin);return spin}
// 捏人：性别、年龄、脸型、肤色、发型、发色、衣服颜色、帽子、眼镜
export const LOOK_OPTIONS={
 gender:[['m','男'],['f','女']],
 age:[['teen','学生'],['young','青年'],['middle','中年'],['senior','银发']],
 face:[['round','圆脸'],['oval','鹅蛋脸'],['square','方脸'],['long','长脸']],
 hair:[['short','短发'],['buzz','寸头'],['bob','波波头'],['long','长直发'],['ponytail','马尾'],['bun','丸子头'],['curly','卷发'],['bald','光头']],
 hat:[['cap','鸭舌帽'],['phones','耳机'],['beanie','毛线帽'],['none','不戴']],
 glasses:[['none','不戴'],['round','圆框'],['square','方框']],
 skin:[0xffd9bd,0xffc18d,0xe8a372,0xc4825a,0x8f5c3e],
 hairColor:[0x2b2230,0x54313e,0x8a4f2c,0xd9a14e,0xbfbcc8,0xf08fb0],
 outfit:[0x148d96,0xe0606f,0x5b6fd6,0xf0b13c,0x7a5aa8,0x3c4a5a],
};
export const DEFAULT_LOOK={gender:'m',age:'young',face:'oval',hair:'short',hat:'cap',glasses:'none',skin:0xffc18d,hairColor:0x54313e,outfit:0x148d96};
// 脸型：宽、高、深、圆角。圆脸接近一颗软球，方脸棱角分明，长脸窄而高
const FACE={round:[.94,.84,.78,.42],oval:[.8,.82,.68,.25],square:[.9,.72,.66,.035],long:[.68,.96,.64,.2]};
const shade=(c,k)=>{const r=Math.min(255,((c>>16)&255)*k|0),g=Math.min(255,((c>>8)&255)*k|0),b=Math.min(255,(c&255)*k|0);return r<<16|g<<8|b};
export function rider(p,look=DEFAULT_LOOK){
 const L={...DEFAULT_LOOK,...look};
 const rig=group(p),body=group(rig,0,.27,0),head=group(body,0,1.49,.025);
 const face=L.skin,hair=L.hairColor,turq=L.outfit,cream=0xffe7c0,[W,H,D,R]=FACE[L.face]||FACE.oval,top=.15+H/2;
 // 头发、帽子跟着脸型变圆或变方
 const hb=(x,y,z,w,h,d,c)=>piece(head,roundedBlock(Math.min(.42,R+.04)),c,x,y,z,w,h,d);
 const hair2=shade(hair,1.18),coat2=shade(turq,1.25);
 piece(head,roundedBlock(R),face,0,.15,0,W,H,D);
 if(L.face==='square')box(head,0,-.16,.01,W*.96,.14,D*.98,face); // 方脸：宽下巴
 // —— 发型 ——
 const fringe=(n=4,y=top-.085,drop=.19)=>{for(let i=0;i<n;i++){const lock=hb(-W*.355+i*W*.215,y-i*.016,D/2-.028,W*.25,drop+i*.017,.14,i%2?hair2:hair);lock.rotation.z=-.24}};
 const crown=(h=.2)=>hb(0,top-.02,-.05,W+.05,h,D+.05,hair);
 const sides=(drop=.38)=>{hb(-(W/2-.055),top-.26,-.045,.16,drop,D-.05,hair);hb(W/2-.055,top-.29,-.13,.15,drop+.04,D*.7,hair)};
 const back=(drop=.36)=>hb(0,top-.2,-D/2+.02,W-.04,drop,.13,hair);
 if(L.hair==='short'){crown();sides();back();for(let j=0;j<5;j++){const lock=hb((j-2)*W*.176,top-.344+.026*Math.cos(j*2),-D/2-.014,W*.19,.136,.072,j%2?hair2:hair);lock.rotation.z=.075*(j-2)}fringe()}
 else if(L.hair==='buzz'){hb(0,top+.005,-.02,W+.02,.1,D+.02,hair);hb(0,top-.12,-D/2+.01,W,.22,.06,hair);for(const k of [-1,1])hb(k*(W/2+.005),top-.14,-.08,.05,.2,D*.6,hair)}
 else if(L.hair==='bob'){crown(.22);for(const k of [-1,1])hb(k*(W/2+.025),top-.3,-.02,.13,.6,D+.04,hair);hb(0,top-.3,-D/2-.02,W+.1,.6,.14,hair);hb(0,top-.13,D/2+.01,W+.02,.17,.1,hair2)}
 else if(L.hair==='long'){crown();for(const k of [-1,1])hb(k*(W/2+.03),top-.48,-.06,.13,.95,D*.82,hair);hb(0,top-.52,-D/2-.03,W+.08,1.02,.15,hair);fringe(4,top-.08,.15)}
 else if(L.hair==='ponytail'){crown();sides(.3);back(.3);fringe(4,top-.08,.15);const tail=hb(0,top-.36,-D/2-.16,.22,.55,.2,hair);tail.rotation.x=.32;ball(head,0,top-.06,-D/2-.07,.1,.1,.1,0xff7a9a)}
 else if(L.hair==='bun'){crown();sides(.3);back(.3);fringe(4,top-.08,.14);if(L.hat==='none'||L.hat==='phones')ball(head,0,top+.17,-.1,.2,.18,.2,hair)}
 else if(L.hair==='curly'){for(let i=0;i<14;i++){const a=i/14*Math.PI*2;ball(head,Math.cos(a)*W*.46,top-.02+Math.sin(i*1.7)*.05,Math.sin(a)*D*.44-.04,.17,.16,.17,i%3?hair:hair2)}for(let i=0;i<5;i++)ball(head,(i-2)*W*.19,top+.07,-.05+(i%2)*.1,.19,.15,.19,hair);for(const k of [-1,1])ball(head,k*W*.5,top-.3,-.1,.13,.2,.2,hair)}
 else if(L.hair==='bald'){for(const k of [-1,1])hb(k*(W/2+.01),top-.32,-.1,.07,.2,D*.55,hair);hb(0,top-.3,-D/2-.005,W*.8,.18,.05,hair)}
 // —— 脸：画在一张贴纸上；女孩加睫毛，年纪大一点加皱纹，眼镜可选 ——
 decal(head,0,.14,D/2+.003,W*.92,H*.75,(c,w,h)=>{
  const mark=(x,y,a,b,col)=>{c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fillStyle=col;c.fill()};
  const dark=L.skin<0xc80000;c.lineCap='round';
  for(const k of [-1,1]){const x=w*(.5+k*.215);
   mark(x,h*.47,19,L.age==='senior'?20:26,'#372f43');mark(x-4,h*.4,5,6,'#fff7de');
   mark(x+k*20,h*.69,18,8,dark?'#b5655a':'#f79177');
   c.lineWidth=8;c.strokeStyle=L.hairColor===0xbfbcc8?'#8a8794':'#69403f';c.beginPath();c.moveTo(x-16,h*.235+k*2);c.quadraticCurveTo(x,h*.19,x+16,h*.22-k*2);c.stroke();
   if(L.gender==='f'){c.lineWidth=5;c.strokeStyle='#372f43';for(const d of [-1,0,1]){c.beginPath();c.moveTo(x+k*(14+d*2),h*.34+d*6);c.lineTo(x+k*(26+d*3),h*.3+d*7);c.stroke()}}
   if(L.age==='middle'||L.age==='senior'){c.lineWidth=4;c.strokeStyle='rgba(120,70,60,.55)';c.beginPath();c.moveTo(x+k*26,h*.5);c.lineTo(x+k*36,h*.46);c.moveTo(x+k*26,h*.56);c.lineTo(x+k*36,h*.58);c.stroke()}
   if(L.glasses!=='none'){c.lineWidth=7;c.strokeStyle='#2f2638';c.beginPath();if(L.glasses==='round')c.ellipse(x,h*.47,40,40,0,0,7);else c.rect(x-42,h*.47-32,84,64);c.stroke()}
  }
  if(L.glasses!=='none'){c.lineWidth=7;c.strokeStyle='#2f2638';c.beginPath();c.moveTo(w*.5-w*.215+40,h*.45);c.lineTo(w*.5+w*.215-40,h*.45);c.stroke()}
  if(L.age==='senior'){c.lineWidth=4;c.strokeStyle='rgba(120,70,60,.5)';c.beginPath();c.moveTo(w*.38,h*.12);c.lineTo(w*.62,h*.12);c.moveTo(w*.41,h*.08);c.lineTo(w*.59,h*.08);c.stroke()}
  c.strokeStyle=L.gender==='f'?'#c2456a':'#843e4a';c.lineWidth=8;c.beginPath();c.moveTo(w*.43,h*.67);c.quadraticCurveTo(w*.5,h*.91,w*.58,h*.65);c.stroke()},512,330);
 // —— 帽子 / 耳机 ——
 if(L.hat==='cap'){hb(0,top+.105,-.065,W+.03,.23,D+.06,turq);hb(0,top+.24,-.07,W*.8,.09,D*.83,coat2);
  hb(0,top-.015,D/2+.04,W+.07,.078,.43,shade(turq,1.4)).rotation.x=.05;
  hb(0,top+.1,D/2-.03,.23,.135,.02,0xffd164);print(head,0,top+.106,D/2-.013,.19,.12,'W','#225b70')}
 if(L.hat==='beanie'){hb(0,top+.06,-.02,W+.09,.32,D+.09,turq);hb(0,top-.08,-.02,W+.12,.1,D+.12,coat2);ball(head,0,top+.27,-.02,.13,.12,.13,0xffeacb)}
 if(L.hat==='cap'||L.hat==='phones'){if(L.hat==='phones')rod(head,[-(W/2+.05),top-.1,-.02],[W/2+.05,top-.1,-.02],.035,0x303751);
  for(const k of [-1,1]){hb(k*(W/2+.047),.24,-.015,.12,.29,.33,0x303751);hb(k*(W/2+.102),.24,-.015,.058,.21,.23,0xffaa45)}
  if(L.hat==='phones')for(const k of [-1,1])rod(head,[k*(W/2+.05),top-.1,-.02],[k*(W/2+.05),.36,-.02],.035,0x303751)}
 box(body,0,.99,0,.76,.7,.46,turq);box(body,0,.68,0,.77,.13,.47,0x22546a);
 box(body,0,1.32,.035,.43,.12,.42,cream);box(body,0,1.01,.241,.029,.49,.017,0xfee1a0);
 box(body,-.195,1.1,.25,.16,.12,.026,0xffba3e);box(body,-.192,1.11,.27,.082,.035,.017,cream);
 const legs=[];
 box(body,0,.97,-.294,.55,.48,.22,0xd17f42);box(body,0,1.13,-.417,.56,.23,.064,0xf0ae63);
 box(body,0,.91,-.426,.23,.105,.043,0x9e6556);
 for(const k of [-1,1])box(body,k*.071,.912,-.451,.034,.014,.012,0xffdc98);
 cyl(body,-.31,1.01,-.29,.068,.069,.30,0x78cbbd,12);
 cyl(body,-.31,1.179,-.29,.06,.06,.045,0xffdd95,12);
 for(const k of [-1,1]){box(body,k*.19,.98,-.417,.049,.29,.037,0x995d47);box(body,k*.19,.99,-.446,.065,.061,.023,0xffda7b)}
 for(const k of [-1,1]){
  const leg=group(body,k*.195,.64,k*.065);legs.push(leg);
  box(leg,0,-.22,0,.31,.52,.34,0x334967);
  box(leg,0,-.495,.07,.34,.19,.47,0xfb7557);
  box(leg,0,-.583,.09,.35,.075,.49,0xffe7bd);
  box(leg,0,-.425,.235,.23,.04,.065,cream);
  const arm=group(body,k*.45,1.225,0);arm.rotation.x=-.54;
  box(arm,0,-.15,0,.255,.35,.34,cream);box(arm,0,-.337,.053,.225,.14,.27,0xffaa47);
  box(arm,0,-.408,.12,.21,.15,.25,face);
 }
 if(L.age==='teen')body.scale.setScalar(.9);
 if(L.age==='senior')head.rotation.x=.06;
 const scooter=group(rig);
 box(scooter,0,.255,.055,.57,.12,1.29,0x09858c);box(scooter,0,.334,.04,.51,.04,1.15,0x7ae8cc);
 for(let i=0;i<4;i++)box(scooter,0,.36,-.36+i*.13,.25,.011,.026,0x319ea1);
 const wheels=[wheel(scooter,0,.216,.69,.163),wheel(scooter,0,.216,-.62,.163)];
 rod(scooter,[0,.26,.65],[0,1.33,.36],.05,0x285775);
 rod(scooter,[0,.34,.61],[0,.78,.51],.067,0xffad38);
 rod(scooter,[-.53,1.33,.36],[.53,1.33,.36],.049,0x26415b);
 for(const k of [-1,1])rod(scooter,[k*.34,1.33,.36],[k*.55,1.33,.36],.062,0xf37b4f);
 ball(scooter,.155,1.40,.36,.076,.067,.076,0xffca51);
 body.remove(head,...legs);bake(body);bake(head);legs.forEach(bake);body.add(head,...legs);
 const axles=wheels.map(w=>w.parent);scooter.remove(...axles);bake(scooter);scooter.add(...axles);
 return {rig,body,head,legs,wheels,scooter};
}
export function itemModel(p,id){
 const root=group(p),parts={};
 if(id==='candy'){
  const sweet=group(root);parts.core=sweet;ball(sweet,0,0,0,.53,.42,.42,0xff739e);
  for(const k of [-1,1]){const wrap=group(root,k*.54,0,0);parts[k===1?'right':'left']=wrap;
   const mesh=cyl(wrap,k*.2,0,0,.34,.095,.42,k===1?0xffbaaf:0xff9db4,5);mesh.rotation.z=-k*Math.PI/2;mesh.rotation.x=.38;
   const end=ring(root,k*.51,0,0,.13,.044,0xffdc76);end.rotation.y=Math.PI/2}
  for(const x of [-.18,.16]){const stripe=ring(sweet,x,0,0,.394,.037,0xffecc1);stripe.rotation.y=Math.PI/2+.14}
 }
 if(id==='donut'){
   const g=group(root);g.rotation.x=.21;ring(g,0,0,0,.514,.289,0xe88f40);
   const glaze=ring(g,0,.025,.091,.513,.253,0xf56ca7);glaze.scale.z*=.88;
   parts.sprinkles=[];
   const colors=[0xffe591,0xa8fff0,0xfff2dc,0x9970e6,0xe7446a];
   for(let i=0;i<33;i++){const t=i*2.39996,r=.54+.13*Math.sin(i*9.4);
    const x=Math.cos(t)*r,y=Math.sin(t)*r;
    const s=box(g,x,y,.3-Math.abs(r-.51)*.22,.1,.034,.039,colors[i%5]);s.rotation.z=t*3.67;parts.sprinkles.push({s,y})}
 }
 if(id==='latte'){
   cyl(root,0,-.055,0,.48,.35,1.03,0xf7d4a6);cyl(root,0,-.48,0,.367,.35,.16,0xfcaf71);
   cyl(root,0,-.065,0,.45,.404,.45,0x399996);
   print(root,0,-.04,.445,.42,.19,'BEAN','#fff2d0');
   cyl(root,0,.48,0,.506,.495,.088,0xfff1cc);cyl(root,0,.534,0,.443,.443,.024,0x804126);
   parts.ice=[];for(let i=0;i<4;i++){const a=i*1.58;const b=box(root,Math.cos(a)*.233,.58,Math.sin(a)*.23,.173,.12,.163,0xc5f4e9);b.rotation.y=a+.3;parts.ice.push(b)}
   rod(root,[.12,.48,-.07],[.27,1.0,-.1],.043,0xff826a);
   for(let i=0;i<3;i++){const y=.65+i*.108;rod(root,[.12+(y-.48)*.29,y,-.081],[.12+(y-.48)*.29+.008,y+.028,-.083],.045,0xffecca)}
 }
 if(id==='ticket'){
   const g=group(root);g.rotation.z=.11;const stub=group(g,.57,0,0);parts.stub=stub;
   box(g,-.19,0,0,1.13,.83,.105,0xffc453);box(stub,0,0,0,.36,.83,.105,0xff9583);
   box(g,-.19,0,.059,.99,.66,.018,0x71365b);box(g,-.19,0,.075,.938,.61,.017,0xffd789);
   print(g,-.18,.12,.09,.88,.23,'CINEMA','#653752');print(g,-.18,-.15,.09,.78,.15,'ADMIT ONE','#653752');
   for(let i=0;i<8;i++)box(stub,-.105+i*.027,0,.061,i%3===0?.022:.011,.43,.014,0x7a4559);
   for(let i=0;i<7;i++)box(g,.363,-.33+i*.11,.065,.018,.046,.012,0x995858)
 }
 if(id==='flowers'){
   const paper=cyl(root,0,-.13,0,.38,.081,.87,0xf4c58f,5);paper.rotation.z=.05;
   cyl(root,0,-.26,0,.205,.17,.10,0xee7f8a,6);
   parts.blooms=[];
   for(let i=0;i<5;i++){const a=i*2.3999, x=Math.cos(a)*.35, z=Math.sin(a)*.22, y=.48+.15*Math.sin(i*2.2);
     rod(root,[0,-.25,0],[x,y,z],.025,0x368c68);const fg=group(root,x,y,z);parts.blooms.push(fg);
     for(let j=0;j<6;j++){const a2=j*Math.PI/3;ball(fg,Math.cos(a2)*.14,Math.sin(a2)*.14,0,.112,.112,.073,i%2?0xff828f:0xffe9aa)}
     ball(fg,0,0,.065,.095,.095,.07,0xf7a83b)
   }
   for(const k of [-1,1]){const leaf=ball(root,k*.24,.16,.04,.10,.24,.06,0x5fc28c);leaf.rotation.z=-k*.68}
 }
 // —— v0.3 新上架 ——
 if(id==='lollipop'){
  rod(root,[0,-.85,0],[0,.1,0],.04,0xfff3e0);
  const head=group(root,0,.38,0);parts.head=head;
  const disc=cyl(head,0,0,0,.46,.46,.16,0xff7eb6,32);disc.rotation.x=Math.PI/2;
  [[.38,0xffe066],[.3,0x7fd8ff],[.22,0xb98cff],[.14,0xffffff]].forEach(([r,c],i)=>{const t=ring(head,0,0,.085+i*.004,r,.045,c);t.scale.z=.6});
 }
 if(id==='cotton'){
  rod(root,[0,-.85,0],[0,-.05,0],.035,0xfff3e0);
  const fluff=group(root,0,.32,0);parts.fluff=[];
  for(let i=0;i<16;i++){const a=i*2.3999,r=.13+.17*((i*7)%5)/4,y=Math.sin(i*1.7)*.2;
   const b=ball(fluff,Math.cos(a)*r,y,Math.sin(a)*r*.8,.24,.21,.22,i%3?0xffb8dc:0xfff0f7);parts.fluff.push(b)}
  parts.cloud=fluff;
 }
 if(id==='bun'){
  ball(root,0,-.18,0,.6,.42,.56,0xe9a24a);ball(root,0,-.1,0,.56,.36,.52,0xffcd6e);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const t=box(root,i*.22,.27-Math.abs(i)*.08-Math.abs(j)*.07,j*.2+.04,.18,.07,.16,0xfff0c4);t.rotation.set(j*.35,0,-i*.35)}
  parts.steam=[0,1,2].map(i=>ball(root,(i-1)*.22,.5,0,.09,.12,.09,0xffffff));
 }
 if(id==='cake'){
  cyl(root,0,-.42,0,.52,.52,.3,0xfff1dc,32);cyl(root,0,-.24,0,.53,.53,.07,0xff8fa8,32);cyl(root,0,-.06,0,.52,.52,.3,0xfff6ea,32);
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;ball(root,Math.cos(a)*.42,.12,Math.sin(a)*.42,.1,.09,.1,0xffffff)}
  const berry=group(root,0,.3,0);parts.berry=berry;
  ball(berry,0,0,0,.17,.2,.17,0xe8354a);for(let i=0;i<4;i++){const l=ball(berry,Math.cos(i*1.57)*.09,.17,Math.sin(i*1.57)*.09,.08,.03,.05,0x4caf6a);l.rotation.y=i*1.57}
  for(let i=0;i<6;i++)ball(berry,Math.cos(i)*.12,(i%3-1)*.07,.13,.012,.012,.012,0xffe9a0);
 }
 if(id==='cocoa'){
  cyl(root,0,-.12,0,.42,.38,.82,0xf26b5b,32);cyl(root,0,.28,0,.43,.43,.04,0xffe8d6,32);cyl(root,0,.27,0,.38,.38,.02,0x6b3a24,32);
  const h=ring(root,.46,-.1,0,.19,.06,0xf26b5b);h.scale.z=1.4;
  print(root,0,-.12,.41,.36,.16,'COCOA','#fff1dc');
  parts.mallows=[[-.15,.05],[.12,-.08],[.02,.14]].map(([x,z],i)=>{const m=box(root,x,.33,z,.14,.12,.14,i%2?0xffd3e6:0xffffff);m.rotation.y=i;return m});
  parts.steam=[0,1,2].map(i=>ball(root,(i-1)*.18,.6,0,.08,.13,.08,0xffffff));
 }
 if(id==='milktea'){
  cyl(root,0,-.08,0,.43,.34,1.0,0xf1d6ae,32);cyl(root,0,.44,0,.45,.45,.05,0xfff8ec,32);
  cyl(root,0,-.08,0,.44,.38,.22,0xffffff,32);print(root,0,-.08,.42,.34,.15,'TEA','#a3683a');
  for(let i=0;i<11;i++){const a=-.9+i*.18;ball(root,Math.sin(a)*.36,-.47+(i%2)*.07,Math.cos(a)*.36,.07,.07,.07,0x3b2416)}
  const straw=group(root);parts.straw=straw;rod(straw,[.1,.42,0],[.18,1.25,-.05],.06,0xff8fb4);
 }
 if(id==='soda'){
  cyl(root,0,-.05,0,.34,.34,.95,0x5cb8f0,32);cyl(root,0,.44,0,.3,.34,.06,0xd8e4ee,32);cyl(root,0,-.5,0,.3,.34,.05,0xd8e4ee,32);
  cyl(root,0,-.08,0,.345,.345,.36,0xffffff,32);print(root,0,-.08,.35,.4,.17,'BEAR','#2d6fa8');
  for(const k of [-1,1])ball(root,k*.12,.15,.3,.07,.07,.05,0x8a5a3b);
  const tab=group(root,0,.48,.08);parts.tab=tab;box(tab,0,0,.06,.12,.02,.18,0xbfc8d4);
  parts.bubbles=[];for(let i=0;i<9;i++)parts.bubbles.push(ball(root,Math.cos(i*2.4)*.15,.5,Math.sin(i*2.4)*.12,.05,.05,.05,0xe6f7ff));
 }
 if(id==='popcorn'){
  cyl(root,0,-.25,0,.46,.33,.85,0xffffff,24);
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,st=box(root,Math.sin(a)*.4,-.25,Math.cos(a)*.4,.13,.84,.03,0xe6404f);st.rotation.set(-.1*Math.cos(a),a,.1*Math.sin(a))}
  parts.pops=[];for(let i=0;i<22;i++){const a=i*2.3999,r=.08+.3*((i*5)%7)/6;
   parts.pops.push({b:ball(root,Math.cos(a)*r,.18+((i*3)%4)*.06,Math.sin(a)*r,.12,.11,.12,i%4?0xfff3c9:0xf2b14a),y:.18+((i*3)%4)*.06})}
 }
 if(id==='sunflower'){
  rod(root,[0,-.85,0],[0,.15,0],.045,0x3e9a55);
  for(const k of [-1,1]){const l=ball(root,k*.16,-.35+k*.08,0,.18,.07,.1,0x5fc28c);l.rotation.z=k*.5}
  const head=group(root,0,.38,0);parts.head=head;parts.petals=[];
  ball(head,0,0,.04,.2,.2,.08,0x6b3f1f);
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2,p=group(head,0,0,0);p.rotation.z=a;const pe=ball(p,0,.32,0,.08,.17,.04,i%2?0xffcf33:0xffdc5a);parts.petals.push(p)}
 }
 if(id==='succulent'){
  cyl(root,0,-.5,0,.4,.3,.42,0xd98a5c,24);cyl(root,0,-.28,0,.41,.41,.07,0xe9a074,24);cyl(root,0,-.26,0,.36,.36,.02,0x5a3d2a,24);
  parts.leaves=[];
  for(let ringN=0;ringN<3;ringN++)for(let i=0;i<7-ringN*2;i++){
   const a=i/(7-ringN*2)*Math.PI*2+ringN*.5,g=group(root,0,-.22+ringN*.05,0);g.rotation.y=a;
   const tilt=group(g,0,0,0);tilt.rotation.x=.95-ringN*.35;cyl(tilt,0,.2-ringN*.03,0,.03,.12-ringN*.015,.4-ringN*.06,ringN?0x8fd6a0:0x5fb07a,8);
   parts.leaves.push({g:tilt,ring:ringN})}
 }
 return {root,parts};
}
// Batch stationary painted pieces so even shop windows and individual sprinkles cost few draw calls.
export function bake(groupRoot){
 groupRoot.updateWorldMatrix(true,true);const inv=groupRoot.matrixWorld.clone().invert(),sets=new Map();
 groupRoot.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.material.isMeshStandardMaterial){
  const list=sets.get(o.geometry)||[];list.push(o);sets.set(o.geometry,list)}});
 const white=mat(0xffffff);
 for(const [geometry,list] of sets){if(list.length<2)continue;
  const m=new T.InstancedMesh(geometry,white,list.length);m.castShadow=m.receiveShadow=true;
  list.forEach((o,i)=>{m.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));m.setColorAt(i,o.material.color);o.removeFromParent()});
  m.computeBoundingSphere();groupRoot.add(m)
 }
}


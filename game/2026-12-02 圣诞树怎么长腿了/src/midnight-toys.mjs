import { tr } from './locale.mjs';
import { T, add, group, mat, cyl, rbox, sphere, torus, geo, canvasTex } from './kit.mjs';
import { lightZ, torchAngle } from './rules.mjs';
import { secondsActive, STAMP_SECONDS } from './second-route.mjs';

const brass = 0xe6b957, cream = 0xffe9c2, pine = 0x275b47, scarlet = 0xae3436;
const gold = () => mat(brass, {metalness:.48, roughness:.36});
const ball = (p,x,y,z,r,color) => sphere(p,x,y,z,r,r,r,color,12);
function badge(parent,x,y,z,r,paint) {
  const tex=canvasTex(128,128,paint);
  return add(parent,geo('nightDial',()=>new T.CircleGeometry(1,40)),
    new T.MeshStandardMaterial({map:tex,roughness:.83}),x,y,z,false).scale.set(r,r,1);
}
function clockFace(g,w) {
  g.fillStyle='#ffebbd';g.fillRect(0,0,w,w);g.translate(64,64);
  g.strokeStyle='#8b603f';g.lineWidth=2;g.beginPath();g.arc(0,0,58,0,Math.PI*2);g.stroke();
  for(let i=0;i<12;i++){g.save();g.rotate(i*Math.PI/6);g.fillStyle='#644230';g.fillRect(-2,-52,4,i%3?7:12);g.restore()}
}
function roof(p,x,y,z,halfWidth,color) {
  for(const side of [-1,1]){
    const b=rbox(p,x+side*halfWidth*.47,y,z,halfWidth*1.3,.12,.64,color,.035);
    b.rotation.z=-side*.52;
  }
}
function makeClock(parent, spec, tower) {
  const root=group(parent,spec.x,0,spec.z), wood=mat(0x914736), trim=gold();
  const scale=tower?1.15:1;
  root.scale.setScalar(scale);
  rbox(root,0,.14,0,1.08,.25,.57,wood,.06);
  rbox(root,0,1.03,0,.76,1.73,.44,wood,.07);
  rbox(root,0,.83,.23,.52,1.02,.04,0x3b302a,.04);
  for(const x of [-.34,.34]) cyl(root,x,1.05,.22,.05,.05,1.56,trim,10);
  rbox(root,0,1.95,0,1.04,.84,.54,wood,.07);
  badge(root,0,1.94,.286,.33,clockFace);
  torus(root,0,1.94,.3,.34,.026,trim,36);
  const minute=group(root,0,1.94,.32),hour=group(root,0,1.94,.33);
  rbox(minute,0,.12,0,.024,.25,.02,0x42362c,.008);rbox(hour,0,.077,0,.035,.16,.024,0x42362c,.009);
  ball(root,0,1.94,.35,.034,brass);
  roof(root,0,2.53,0,.62,pine);
  rbox(root,0,2.4,.15,.34,.33,.24,0x613a2c,.04);
  const bird=group(root,0,2.42,.18);
  sphere(bird,0,0,0,.112,.084,.12,0xf0bb54);ball(bird,0,.06,.085,.07,0xf4cc69);
  const beak=cyl(bird,0,.06,.17,0,.036,.083,0xd57838,8);beak.rotation.x=Math.PI/2;
  for(const x of [-.045,.045])ball(bird,x,.079,.14,.011,0x302e2b);
  const pendulum=group(root,0,1.35,.25);cyl(pendulum,0,-.33,0,.015,.015,.65,trim,8);
  sphere(pendulum,0,-.7,0,.135,.135,.04,trim);
  if(tower){for(const x of [-.44,.44]){cyl(root,x,2.58,-.1,0,.09,.38,brass,6);ball(root,x,2.8,-.1,.045,cream)}}
  return s=>{
    const t=s.beamTime,ring=secondsActive(spec,t);
    minute.rotation.z=-t*.18;hour.rotation.z=-.93-t*.015;
    pendulum.rotation.z=Math.sin(t*3.3)*.24;
    bird.position.z=ring?.47+.035*Math.cos(t*16):.14;bird.visible=ring>0;
    bird.rotation.x=ring?.18*Math.sin(t*17):0;
  };
}

export function makeSentry(w) {
  const root=group(null), body=group(root), head=group(body,0,1.12,0);
  const legs=[],boots=mat(0x292c32), blue=mat(0x274e6a),red=mat(scarlet),trim=gold();
  for(const side of [-1,1]){
    const leg=group(body,.102*side,.56,0);legs.push(leg);
    cyl(leg,0,-.16,0,.072,.068,.35,cream,12);cyl(leg,0,-.33,0,.078,.079,.18,boots,12);
    rbox(leg,0,-.43,.047,.16,.12,.26,boots,.046);
    const arm=group(body,side*.25,.98,0);arm.rotation.z=side*.13;
    cyl(arm,0,-.13,0,.077,.067,.31,blue,14);cyl(arm,0,-.25,0,.07,.07,.065,trim,12);
    ball(arm,0,-.31,0,.077,0xe9bf97);sphere(body,side*.23,.97,0,.12,.06,.13,trim,12);
  }
  cyl(body,0,.75,0,.235,.20,.46,blue,18);cyl(body,0,.57,0,.205,.205,.073,red,18);
  for(const y of [.68,.78,.88]){rbox(body,0,y,.212,.25,.018,.016,trim,.005);
    for(const x of [-.13,.13])ball(body,x,y,.205,.018,brass)}
  sphere(head,0,.04,0,.193,.204,.17,0xedbf90,16);
  for(const side of [-1,1]){
    ball(head,side*.067,.075,.157,.025,0x333037);
    sphere(head,side*.115,-.005,.137,.039,.023,.016,0xda856b,10);
    const m=sphere(head,side*.055,-.025,.166,.066,.019,.017,0x44372d,12);m.rotation.z=side*.16;
  }
  cyl(head,0,.288,0,.206,.181,.28,red,18);cyl(head,0,.18,0,.19,.19,.047,trim,18);
  cyl(head,0,.435,0,.21,.21,.04,trim,18);ball(head,0,.49,0,.062,brass);
  const lantern=group(body,.30,.64,.09);
  torus(lantern,0,.073,0,.048,.012,trim,12);
  cyl(lantern,0,-.025,0,.074,.065,.13,mat(0xffdf88,{emissive:0xffb744,emissiveIntensity:.72}),8);
  for(const y of [-.1,.047])cyl(lantern,0,y,0,.085,.085,.029,trim,8);
  const pivot=group(root);
  const beam=add(pivot,new T.CircleGeometry(w.range,56,-w.half,w.half*2),
    new T.MeshBasicMaterial({color:0xffda75,transparent:true,opacity:.26,depthWrite:false}),0,.034,0,false);
  beam.rotation.x=-Math.PI/2;beam.renderOrder=3;
  const update=(s)=>{
    const t=s.beamTime,angle=torchAngle(w,t);
    root.position.set(w.x,0,lightZ(w,t));body.rotation.y=Math.PI/2-angle;pivot.rotation.y=-angle;
    body.position.y=Math.abs(Math.sin(t*6))*.025;legs.forEach((leg,i)=>leg.rotation.x=Math.sin(t*6+i*Math.PI)*.34);
    lantern.rotation.z=Math.sin(t*6)*.08;
  };
  return {root,head,update};
}

function pineSprig(parent,x,y,z,scale) {
  const plant=group(parent,x,y,z);plant.scale.setScalar(scale);
  cyl(plant,0,.14,0,.23,.16,.28,0xb35e43,12);
  cyl(plant,0,.34,0,.025,.025,.36,0x66533f,8);
  for(let i=0;i<8;i++){
    const a=i*2.4,leaf=sphere(plant,.13*Math.sin(a),.42+i*.036,.13*Math.cos(a),.1,.20,.072,i%2?0x46855c:0x327052,10);
    leaf.rotation.z=Math.sin(a)*.54;leaf.rotation.x=Math.cos(a)*.54;
  }
}
function makeVapor(parent,spec,garden) {
  const x=2.55,z=spec.z;
  const table=group(parent,x,0,z);
  rbox(table,0,.39,0,.81,.66,1.04,garden?0x427062:0x9d5141,.055);
  rbox(table,0,.75,0,.87,.10,1.13,cream,.034);
  if(garden){
    pineSprig(table,-.09,.8,-.21,.7);
    for(const side of [-1,1]){
      const positions = side < 0 ? [-.28,1.44] : [-2.5,-.76,.98];
      positions.forEach((z,i) => pineSprig(parent,side*2.78,0,z,.86+i*.08));
    }
  }else{
    rbox(table,-.42,.4,0,.035,.38,.66,0x4e4238,.02);
    rbox(table,-.45,.52,0,.04,.035,.47,brass,.01);
    for(const y of [-.3,0,.3])ball(table,-.43,.65,y,.042,brass);
  }
  const copper=mat(0xd9884d,{metalness:.42,roughness:.37});
  sphere(table,0,1.01,.15,.238,.21,.21,copper,16);
  torus(table,0,1.26,.15,.155,.025,0x504639,20);
  cyl(table,0,1.21,.15,.105,.13,.052,copper,16);ball(table,0,1.26,.15,.047,brass);
  const spout=cyl(table,-.22,1.10,.15,.067,.09,.23,copper,12);spout.rotation.z=.85;
  const ringMaterial=new T.MeshBasicMaterial({color:0xa1edcf,transparent:true,opacity:.28,depthWrite:false});
  const ring=add(parent,new T.RingGeometry(spec.r-.055,spec.r,60),ringMaterial,spec.x,.046,spec.z,false);
  ring.rotation.x=-Math.PI/2;
  const vapor=new T.MeshBasicMaterial({color:0xd5f6e8,transparent:true,opacity:.24,depthWrite:false});
  const puffs=Array.from({length:9},()=>add(parent,geo('kettlePuff',()=>new T.IcosahedronGeometry(1,1)),vapor,0,0,0,false));
  return s=>{
    const t=s.beamTime,left=secondsActive(spec,t);
    ringMaterial.opacity=left>.5?.85:left?.55+.3*Math.sin(t*18):.20;
    vapor.opacity=left?.16+.11*Math.min(1,left/.4):0;
    puffs.forEach((p,i)=>{
      p.visible=left>0;if(!p.visible)return;
      const u=(t*.6+i/puffs.length)%1,angle=i*2.4+t*.62;
      p.position.set((x-.31)*(1-u)+u*(spec.x+Math.sin(angle)*spec.r*.82),
        1.16-.53*u+.14*Math.sin(Math.PI*u),z+.15+u*Math.cos(angle)*spec.r*.8);
      p.scale.set(.12+.36*u,.09+.18*u,.12+.34*u);
    });
  };
}

function envelope(parent,x,y,z,w) {
  const env=group(parent,x,y,z);
  rbox(env,0,0,0,w,w*.62,.04,cream,.02);
  for(const side of [-1,1]){const fold=rbox(env,side*w*.22,.008,.025,w*.50,.018,.013,0xb78960,.005);fold.rotation.z=side*.43}
  ball(env,0,-.022,.034,w*.076,scarlet);return env;
}
function makePost(parent,route,frac,index) {
  const p=route.at(route.L*frac),side=p.x<0?1:-1;
  const boxRoot=group(parent,p.x+side*.86,0,p.z-.07);
  cyl(boxRoot,0,.24,0,.085,.12,.5,0x564735,12);
  rbox(boxRoot,0,.69,0,.48,.55,.39,scarlet,.1);
  rbox(boxRoot,0,.76,.20,.32,.055,.023,0x44342e,.009);
  envelope(boxRoot,0,.58,.21,.26);
  const flag=group(boxRoot,.24,.72,0);
  cyl(flag,0,.14,0,.014,.014,.30,brass,8);rbox(flag,.074,.27,0,.16,.10,.03,cream,.01);
  const pad=group(parent,p.x,.045,p.z);
  const mail=envelope(pad,0,.01,0,.90);mail.rotation.x=-Math.PI/2;mail.rotation.z=-.12;
  const seal=add(pad,new T.RingGeometry(.41,.47,36),new T.MeshBasicMaterial({color:0xf8c767,transparent:true,opacity:.52,depthWrite:false}),0,.03,0,false);
  seal.rotation.x=-Math.PI/2;
  return s=>{
    const done=s.stampCount>index,current=s.stampCount===index,k=current?s.stampTime/STAMP_SECONDS:0;
    flag.rotation.z=done?0:(1-k)*-1.35;
    seal.material.color.setHex(done?0x86e4a6:0xffce6a);
    seal.material.opacity=done?.45:.52+.18*Math.sin(s.beamTime*5);
    seal.scale.setScalar(1+.13*k);
  };
}

function stationSign(parent,station) {
  const sign=group(parent,-.08,1.94,-5.12);
  rbox(sign,0,0,0,1.74,.45,.10,pine,.045);
  const tex=canvasTex(256,64,(g,w,h)=>{
    g.fillStyle='#245644';g.fillRect(0,0,w,h);g.strokeStyle='#e7c57f';g.lineWidth=3;g.strokeRect(4,4,w-8,h-8);
    g.fillStyle='#fff0c8';g.textAlign='center';g.textBaseline='middle';g.font='bold 36px sans-serif';g.fillText(tr(station?'北 极 站':'圣 诞 邮 局'),w/2,h/2+1,w-18);
  });
  add(sign,new T.PlaneGeometry(1.69,.416),new T.MeshBasicMaterial({map:tex}),0,0,.056,false);
  for(const x of [-.63,.63])cyl(sign,x,.43,0,.015,.015,.46,gold(),8);
}

function sentryBox(parent) {
  const hut=group(parent,1.25,0,-4.9);
  rbox(hut,0,.08,0,1.15,.16,.79,0x75473e,.04);
  rbox(hut,0,.96,-.3,.95,1.82,.10,0x284d62,.04);
  for(const x of [-.47,.47]){
    rbox(hut,x,.97,0,.11,1.8,.57,cream,.015);
    for(let j=0;j<4;j++)rbox(hut,x,.31+.4*j,.29,.12,.18,.018,scarlet,.008);
  }
  roof(hut,0,2.01,0,.66,0x285769);
  ball(hut,0,2.26,0,.068,brass);
  const drum=cyl(hut,.67,.24,.18,.28,.28,.38,scarlet,18);
  for(const y of [-.18,.18])cyl(drum,0,y,0,.29,.29,.041,gold(),18);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl(drum,.275*Math.cos(a),0,.275*Math.sin(a),.013,.013,.34,cream,6)}
}

function gingerbreadShelf(parent) {
  const shelf = group(parent,-.12,1.48,-5.12);
  rbox(shelf,0,0,0,1.92,.10,.34,pine,.025);
  for (const x of [-.73,.73]) rbox(shelf,x,-.15,-.04,.11,.26,.2,brass,.02);
  for (const [i,color] of [scarlet,cream,pine].entries()) {
    const x=-.67+i*.23;
    cyl(shelf,x,.18,0,.095,.11,.26,color,14);
    cyl(shelf,x,.32,0,.10,.10,.035,brass,14);
  }
  const biscuit = group(shelf,.4,.37,-.05);
  const dough = 0xc87e46;
  ball(biscuit,0,.21,0,.15,dough);
  sphere(biscuit,0,-.018,0,.16,.21,.065,dough);
  for (const side of [-1,1]) {
    const arm=sphere(biscuit,side*.17,.05,0,.079,.16,.055,dough);
    arm.rotation.z=-side*.94;
    const leg=sphere(biscuit,side*.098,-.218,0,.083,.13,.058,dough);
    leg.rotation.z=side*.27;
    ball(biscuit,side*.049,.24,.13,.018,cream);
  }
  for (const y of [.036,-.055]) ball(biscuit,0,y,.066,.025,scarlet);
}

function glasshouse(parent) {
  const frame=group(parent,-.27,1.62,-5.26);
  rbox(frame,0,0,0,2.55,1.83,.06,0x6eaa9d,.03);
  for(const x of [-1.24,-.62,0,.62,1.24])rbox(frame,x,0,.065,.054,1.83,.06,0xd0ccb1,.012);
  for(const y of [-.87,-.05,.86])rbox(frame,0,y,.066,2.55,.055,.065,0xd0ccb1,.012);
  for(const side of [-1,1]){
    const vine=group(frame,side*1.02,0,.13);
    cyl(vine,0,0,0,.014,.018,1.54,pine,8);
    for(let j=0;j<6;j++){
      const sign=j%2?1:-1;
      const leaf=sphere(vine,sign*.075,.67-j*.24,0,.07,.13,.03,j%2?0x4a885c:0x81a56b,10);
      leaf.rotation.z=-sign*.66;
      if(j%3===0)ball(vine,0,.58-j*.24,.035,.05,scarlet);
    }
  }
}

function starGarland(parent) {
  const points=[];
  for(let i=0;i<9;i++){
    const x=-2.85+.71*i,y=2.94-.24*Math.sin(i*Math.PI/8);
    points.push(new T.Vector3(x,y,-5.13));
    if(i%2===0)continue;
    cyl(parent,x,y-.10,-5.13,.012,.012,.20,brass,6);
    const shape=new T.Shape();
    for(let j=0;j<=10;j++){const a=Math.PI/2+j*Math.PI/5,r=j%2?.061:.145;
      if(j===0)shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);else shape.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
    add(parent,geo('nightGarlandStar',()=>new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:false})),
      mat(0xf6cf75,{emissive:0xffad34,emissiveIntensity:.5}),x,y-.28,-5.13,false);
  }
  add(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.017,6),gold(),0,0,0,false);
}

export function addSecondRouteProps(parent,s) {
  const lv=s.lv,updates=[];
  if(lv.clock)updates.push(makeClock(parent,lv.clock,lv.id===15));
  if(lv.steam)updates.push(makeVapor(parent,lv.steam,lv.id===13));
  (lv.stamps||[]).forEach((f,i)=>updates.push(makePost(parent,s.route,f,i)));
  if(lv.id===12||lv.id===14)stationSign(parent,lv.id===14);
  if(lv.id===10)sentryBox(parent);
  if(lv.id===11)gingerbreadShelf(parent);
  if(lv.id===13)glasshouse(parent);
  if(lv.id===15)starGarland(parent);
  return updates;
}

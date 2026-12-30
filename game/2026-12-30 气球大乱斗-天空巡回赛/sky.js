(function(){
const {group,box,line,cyl,star,ell,hoop,batch,tex,mesh}=PArts,T=THREE,sin=Math.sin,cos=Math.cos,PI=Math.PI;
const cream=0xfff8e6,blue=0x4454e9,pink=0xff487b,brass=0xffba12;
function playground(scene){
 const layers=group(scene),isles=[],puffs=[],ships=[],rotors=[];
 const skies=[];
 const gradient=(index)=>tex(512,768,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  const colors=[['#1778f5','#45c5ff','#a2f1ff','#dbf6ff','#979bff'],['#1659da','#20bcbf','#c2fdce','#fff7ad','#ffaebd'],['#7b35c6','#fc839c','#ffe1ac','#fcbec8','#9463da'],['#261775','#604ee0','#ed70cb','#ffb391','#6545cb'],['#11104f','#1948b2','#a657ef','#ff78ab','#3e2083']][index];
  colors.forEach((color,j)=>g.addColorStop([0,.3,.63,.79,1][j],color));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  let grad=c.createRadialGradient(435,212,1,435,212,205);
  grad.addColorStop(0,'#fffcd48c');grad.addColorStop(.55,'#dffaff28');grad.addColorStop(1,'#eaffff00');c.fillStyle=grad;c.fillRect(0,0,w,h);
  for(let i=0;i<32;i++){
   let x=256+sin(i*69.46)*253,y=30+((i*529)%690);c.fillStyle='#ffffff60';c.save();c.translate(x,y);c.rotate(-.65);let l=2.4+i%5;c.fillRect(-l,-l,l*2,l*2);c.restore()
  }
  if(index===1){
   c.fillStyle='#03aaca';c.fillRect(0,h*.68,w,h);
   for(let i=0;i<90;i++){c.fillStyle=i%4?'#c0fffc77':'#67eadb';c.fillRect(i*153%w,h*.68+(93*i)%243,7+i%29,1+i%2)}
   c.fillStyle='#ffefa9';c.beginPath();c.ellipse(164,788,418,151,0,0,7);c.fill()
  }
  if(index===2)for(let j=0;j<72;j++){
   c.fillStyle=['#fff6e8','#ffaede','#d580d7'][j%3];c.beginPath();c.ellipse(j*81%550,600+2*j+12*sin(j),58,56,0,0,7);c.fill()
  }
  if(index===3){
   for(let j=0;j<20;j++){
    const y=h*(.64+.138*sin(j*2.801));
    c.fillStyle='#32206f';c.fillRect(j*27,y,24,h-y);
    c.fillStyle=j%2?'#fd7ecc':'#a166fa';for(let a=0;a<9;a++)c.fillRect(j*27+4,y+a*15+8,15,4)
   }
   c.fillStyle='#321664';c.fillRect(0,594,w,h);c.strokeStyle='#d45bdd';
   for(let j=-15;j<=15;j++){c.beginPath();c.moveTo(250+j*7,594);c.lineTo(250+j*70,h);c.stroke()}
   for(let j=0;j<10;j++)c.fillRect(0,594+j*j*2,w,1),c.fillStyle='#c752d1'
  }
  if(index===4)for(let j=0;j<160;j++){
   c.fillStyle=j%3?'#ffffffbf':'#8bfeff';c.beginPath();c.arc(83*j%w,j*199%h,j%5===0?1.9:.9,0,7);c.fill()
  }
 });scene.background=skies[0]=gradient(0);
 const rain=group(layers,0,0,-19);
 [0xff5b91,0xff974d,0xffea42,0x69ef91,0x2ac9fe,0x9e84fc].forEach((c,i)=>{
   const a=mesh(rain,new T.RingGeometry(7.98-i*.229,8.22-i*.229,84,1,0,PI),c,0,0,0,true)
 });batch(rain);
 function puff(g,x,y,z,k){
  const o=group(g,x,y,z);o.scale.setScalar(k);
  for(const [xx,yy,zz,r] of [[-1.15,.04,0,.54],[-.64,.22,.1,.71],[.16,.41,0,.88],[.92,.21,.01,.59],[1.44,.05,0,.38],[.73,.04,.42,.52],[-.25,.1,.4,.61]]){
   ell(o,0xffffff,xx,yy,zz,r,r*.79,r*.79)
  }
  ell(o,0xfafcff,0,-.081,.13,1.56,.342,.41);batch(o);return o
 }
 for(let n=0;n<21;n++){
  const k=n<8?.42+((n*73)%45)/100:1.17+.35*sin(n);
  let a=puff(layers,0,0,-16+.14*n,k);
  puffs.push({a,x:(n*3.165%16)-7.75,y:n<8?.18+n*.079:.83+(n%4)*.044,phase:n*1.85})
 }
 function pennant(g,x,y,z,c,sc){
  const p=group(g,x,y,z);p.scale.setScalar(sc);cyl(p,brass,0,.37,0,.022,.8);
  const shape=new T.Shape();shape.moveTo(0,.76);shape.lineTo(.573,.649);shape.lineTo(0,.48);shape.closePath();
  mesh(p,new T.ShapeGeometry(shape),c,0,0,0,true);ell(p,cream,0,.79,0,.062)
 }
 function turret(g,x,y,z,h,k,color){
  const o=group(g,x,y,z);o.scale.set(k,k,k);
  cyl(o,cream,0,h/2,0,.51,h,.56,16);cyl(o,0xffdec5,0,.195,0,.566,.16);
  for(let a of [-1,1]){
   box(o,0x3263be,a*.192,h-.48,.481,.15,.29,.04);
   ell(o,0x3263be,a*.192,h-.34,.484,.076)
  }
  cyl(o,brass,0,h-.081,0,.574,.115);
  cyl(o,color,0,h+.55,0,.045,1.18,.69,16);
  cyl(o,color,0,h,0,.691,.094);
  cyl(o,cream,0,h+.284,0,.49,.058,.528);
  ell(o,brass,0,h+1.15,0,.093);pennant(o,0,h+1.15,0,pink,.74)
 }
 function island(x,y,scale,type){
  const o=group(layers,x,0,-8+type*.25);o.scale.setScalar(scale);
  cyl(o,0xb093d1,0,-.96,0,1.77,1.69,.413,9);
  cyl(o,0xe5abb0,0,-.46,0,1.89,.57,1.54,11);
  cyl(o,0x36c99b,0,-.142,0,1.99,.37,1.89,14);
  cyl(o,0x94e452,0,.01,0,1.85,.214,2,15);
  for(let j=0;j<7;j++){const a=j*2.25;ell(o,j%2?0x11b891:0x73dd60,1.62*sin(a),.13,1.2*cos(a),.306,.27,.26)}
  for(let a of [-1,1]){
   ell(o,0x886ccc,a*.72,-1.464,.16,.21,.511,.27);
   cyl(o,0x9c5b34,a*1.49,.52,.6,.06,.8);ell(o,0x42c681,a*1.49,1.02,.6,.257,.58,.262)
  }
  if(type===0){
    turret(o,.1,.08,-.51,2.19,1.17,blue);turret(o,-.877,.08,.25,1.89,.826,pink);turret(o,.892,.08,.28,1.75,.83,pink);
    box(o,cream,0,.63,.66,1.44,1.377,.688);
    box(o,0x6147a0,0,.432,1.03,.49,.676,.12);ell(o,0x6147a0,0,.748,1.025,.244);
    star(o,brass,0,1.127,1.04,.185);
    for(let j=-2;j<=2;j++)box(o,cream,j*.313,1.39,.983,.189,.237,.23);
  }else{
    cyl(o,cream,0,.952,0,.475,1.78,.757,12);cyl(o,pink,0,2.1,0,.057,.65,.64,16);
    const rotor=group(o,0,1.61,.565);
    for(let a=0;a<4;a++){
      const arm=group(rotor);arm.rotation.z=a*PI*.5;
      box(arm,brass,0,.64,0,.07,1.3,.086);
      box(arm,cream,.124,.83,0,.25,.87,.071)
    }
    ell(rotor,brass,0,0,.093,.149);batch(rotor);rotors.push(rotor)
  }
  batch(o);isles.push({o,x,y})
 }
 island(-5.45,.761,.96,0);island(5.2,.866,.807,1);island(5.87,.639,.46,0);
 function dirigible(x,y,z,s,c,d){
   const o=group(layers,x,0,z);o.scale.setScalar(s);
   const profile=[[.18,-.98],[.26,-.74],[.57,-.35],[.793,.063],[.84,.375],[.76,.746],[.577,.953],[.294,1.093],[.003,1.15]].map(([x,y])=>new T.Vector2(x,y));
   for(let j=0;j<12;j++){
    const arc=new T.LatheGeometry(profile,5,j*PI/6,PI/6+.002);
    mesh(o,arc,j%2===0?c:cream,0,0,0)
   }
   cyl(o,d,0,-.896,0,.222,.14,.17);ell(o,d,0,1.145,0,.138,.076,.138);
   for(let k of [-1,1])line(o,0x73446d,[k*.146,-.905,.01],[k*.169,-1.273,.05],.016);
   cyl(o,0xcb7144,0,-1.39,0,.244,.302,.175,8);cyl(o,brass,0,-1.25,0,.26,.069,.26,8);
   batch(o);ships.push({o,x,y})
 }
 dirigible(5.08,.301,-6,1.02,0xff5074,0xe23e7e);
 dirigible(-4.57,.414,-7,.57,0xff9e22,0xff6451);
 dirigible(2.8,.655,-13,.436,0x8b69ff,0x5741ad);
 const motes=[];
 for(let j=0;j<12;j++){const o=star(layers,0xffe75a,0,0,-4,.07+.061*(j%3),true);motes.push(o)}
 // Each region builds a handful of rigid dioramas only when first visited.
 const regions=[];
 function district(id){
  const base=group(layers),objects=[];
  function prop(x,y,build,bob=.12){
   const g=group(base,x,0,-8);build(g);batch(g);objects.push({g,y,bob})
  }
  if(id===1){
   for(const side of [-1,1])prop(side*5.24,.816,g=>{
    ell(g,0xffd681,0,0,0,2.1,.43,.7);
    for(let n=0;n<8;n++)cyl(g,n%2?0xa85b2f:0xc57f49,-side*n*.074,.22+n*.32,0,.135,.36,.17,8).rotation.z=side*.2;
    for(let j=0;j<7;j++){
     const a=j*2.4;
     ell(g,j%2?0x009c72:0x82d736,-side*.52+cos(a)*.79,2.83+.48*sin(a),sin(a)*.39,1.02,.18,.33).rotation.z=.53*sin(a)
    }
    for(let j=0;j<3;j++)ell(g,0x874133,-side*.53+j*.24,2.51,.26,.17,.21,.16)
   });
   prop(3.74,.685,g=>{
    box(g,0xf04046,0,0,0,1.97,.4,.62);box(g,cream,0,.16,.33,1.99,.13,.042);
    cyl(g,brass,0,1,0,.042,2.26);
    for(let s of [-1,1]){
     const sh=new T.Shape();sh.moveTo(.09*s,.34);sh.lineTo(.09*s,s===1?1.78:2.1);sh.lineTo(s*.99,.34);
     mesh(g,new T.ShapeGeometry(sh),new T.MeshBasicMaterial({color:s===1?0xffcb29:cream,side:T.DoubleSide}),0,0,0)
    }
   })
  }
  if(id===2){
   for(let side of [-1,1])prop(5.2*side,.738,g=>{
    for(let j=0;j<3;j++){
     const a=group(g,-side*j*.78,0,j*.09),y=3.29-j*.98;
     a.rotation.z=side*(j*.21-.14);
     cyl(a,cream,0,y/2,0,.072,y);
     cyl(a,j%2?0x43ebda:0xff499b,0,y,0,.857,.42,.857,24).rotation.x=PI/2;
     for(let n=0;n<46;n++){const b=n*.27,r=n*.015;ell(a,cream,r*cos(b),y+r*sin(b),.22,.119,.119,.063)}
    }
    ell(g,0xffa2df,0,0,0,2,.51,.6);
    for(let j=0;j<6;j++)ell(g,cream,-1.55+.59*j,.35,.12,.51,.44,.6)
   });
   prop(-4.4,.292,g=>{
    hoop(g,0xc76142,0,0,0,1.11,.49);hoop(g,0xff6bb3,0,0,.14,1.13,.464);
    for(let j=0;j<24;j++)box(g,[0xfcdf51,0x59e8ff,cream][j%3],1.12*sin(j),1.12*cos(j),.62,.09,.226,.04).rotation.z=j*.3
   })
  }
  if(id===3){
   prop(3.93,.313,g=>{
    ell(g,0xff9979,0,0,0,1.97,1.97,.1,true);
    for(let i=0;i<7;i++){let y=.22-i*.29;box(g,0xbc3ca9,0,y,.13,Math.sqrt(3.86-y*y)*2,.04+.02*i,.06,true)}
   });
   for(let side of [-1,1])prop(side*5.4,.776,g=>{
    for(let j=0;j<3;j++){
     let y=2.8+1.94*cos(2.2*j+side);
     box(g,0x201352,-side*j*.79,y/2,0,.77,y,.8);
     box(g,j%2?0xff75fc:0x49faff,-side*j*.79,y,.43,.76,.092,.1,true);
     for(let n=1;n<y*4;n++)box(g,n%3?0xad58fd:0x1bdbff,-side*j*.79,n*.24,.425,.39,.066,.12,true)
    }
    for(let j=0;j<3;j++)half(g,j,side)
   },0)
  }
  function half(g,j,s){
   for(let k of [-1,1])box(g,j%2?0xff62ee:0x27eaff,-s*.83+.29*k,3.39+.55*j,.63,.78,.129,.09,true).rotation.z=-k*.55
  }
  if(id===4){
   prop(-4.06,.289,g=>{
    ell(g,0xffbc62,0,0,0,1.68,1.68,1.68);
    for(let j=0;j<4;j++){
     const ring=hoop(g,[0x6b4ed7,cream,0xff9377,0xffeb99][j],0,0,0,2.38+j*.25,.13);
     ring.rotation.order='ZXY';ring.rotation.z=-.32;ring.rotation.x=1.264
    }
   },.21);
   prop(4.52,.638,g=>{
    box(g,cream,0,0,0,1.28,.76,.8);cyl(g,brass,0,0,0,.06,4.72).rotation.z=PI/2;
    for(let s of [-1,1])for(let j=0;j<3;j++)for(let k of [-1,1])box(g,0x448bff,s*(.938+.44*j),.29*k,0,.406,.53,.19);
    ell(g,0x29edfc,0,0,.39,.25,.25,.21);
    g.rotation.z=.47
   });
   prop(-3.58,.899,g=>{
    ell(g,0x9593cf,0,0,0,4.12,1.61,1);
    for(let i=0;i<6;i++)ell(g,0x53559b,cos(i*3)*2.74,.76+.37*sin(i*7),.82,.28+i*.05,.22,.11)
   })
  }
  return {base,objects}
 }
 function update(time,H,home,par,index=0,round=0){
  if(!regions[index])regions[index]=district(index);
  regions.forEach(({base},i)=>base.visible=i===index);
  regions[index].objects.forEach(({g,y,bob},i)=>{g.position.y=(.5-y)*H+bob*sin(time*1.06+i);});
  rain.visible=!index;
  isles.forEach(({o})=>o.visible=!index);
  ships.forEach(({o},i)=>o.visible=!index||index===1&&i===1);
  puffs.forEach(({a},i)=>a.visible=!index||index===1&&i<6||index===2&&i%3===0||index===3&&i===4);
  if(!home)par+=.05*sin(time*.36+round);
  scene.background=skies[index]||(skies[index]=gradient(index));
  const ht=r=>(.5-r)*H;
  layers.position.x=par;
  rain.position.y=ht(home?.741:.89)-4.06;rain.scale.setScalar(home?1.12:1.025);
  isles.forEach(({o,y},i)=>o.position.y=ht(home?y:y+.077)+.104*sin(time+i*4));
  ships.forEach(({o,x,y},i)=>{o.position.set(x+.27*cos(time*.47+i),ht(y)+.255*sin(time*.78+i),o.position.z);o.rotation.z=sin(time*.63+i)*.062;o.rotation.y=time*.11});
  rotors.forEach(o=>o.rotation.z=time*.87);
  puffs.forEach(({a,x,y,phase})=>{a.position.x=x+sin(phase+time*.31)*.57;a.position.y=ht(y)+cos(phase+time*.63)*.095});
  motes.forEach((a,i)=>{a.visible=home;a.position.x=(i%2?1:-1)*(2.16+2.82*(.5+.5*cos(i*47)));a.position.y=ht(.229+((i*37)%54)/100)+.236*sin(i+time);a.rotation.z=time*.713+i})
 }
 return update
}
window.BSky=playground
})()

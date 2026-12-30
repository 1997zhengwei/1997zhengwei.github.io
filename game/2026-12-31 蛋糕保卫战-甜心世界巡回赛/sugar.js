(function(){
const T=THREE,{group,mesh,ell,cyl,hoop,line,box,star,batch,tex}=PArts,{ring,strawberry,add,shadow}=Patisserie,{sin,cos,PI}=Math;
const gold=0xffb219,milk=0xfff8df,rose=0xff3567,ink=0x732451;
const sponge=[0xffb14f,0x6f281f,0x89c039,0x7fefff,0x71afff,0x99142d,0x291076],cream=[0xfff9e4,0xf39249,0xb3ffbd,0xff85ce,0xe1ffff,0xffc10a,0x946aff],jam=[0xff1956,0x431632,0x068b5f,0xa933dc,0x0dacdc,0xff8822,0xfa58c0],tray=[0xfffbf0,0xab5039,0x2dddaf,0xff83be,0x6bfaff,0xffb008,0x5027be];
const lib=new Map();
function part(key,make){
 if(!lib.has(key)){const g=new T.Group();make(g);batch(g);g.traverse(x=>x.userData.shared=true);lib.set(key,g)}
 return lib.get(key).clone()
}
function base(j){
 return part('base'+j,g=>{
 cyl(g,tray[j],0,.028,0,.923,.123,.734,32);
 cyl(g,cream[j],0,.091,0,.925,.063,.923,32);
 ring(g,gold,0,.096,0,.913,.037);
 for(let a of [-1,1])cyl(g,gold,.646*a,-.161,0,.041,.354,.052);
 if(j)for(let k=0;k<12;k++)ell(g,j>4?0xffec6d:milk,.878*sin(k*PI/6),.028,.878*cos(k*PI/6),.045)
 })
}
function biscuit(j){
 return part('b'+j,g=>{
 cyl(g,sponge[j],0,.165,0,.77,.328,.77,32);
 if(j===3)for(let i=0;i<3;i++)cyl(g,[0xff6582,0xffdc39,0x13edac][i],0,.038+.07*i,0,.776,.068,.776,28)
 })
}
function frosting(j){
 return part('f'+j,g=>{
 cyl(g,cream[j],0,.32,0,.794,.074,.794,32);
 const b=new T.CylinderGeometry(.796,.788,.1,72,1,true),p=b.attributes.position;
 for(let i=0;i<p.count;i++)if(p.getY(i)<0)p.setY(i,-.027-.093*Math.pow(.5+.5*cos(12*Math.atan2(p.getX(i),p.getZ(i))),1.4));
 b.computeVertexNormals();mesh(g,b,cream[j],0,.264,0);
 })
}
function trim(j){
 return part('d'+j,g=>{
 cyl(g,jam[j],0,.098,0,.782,.066,.782,32);
 for(let i=0;i<10;i++){
  let a=i*PI/5,x=.78*sin(a),z=.78*cos(a),c=jam[j];
  if(j===1||j===4)box(g,c,x,.156,z,.15,.146,.074).rotation.set(0,a,j===4?.785:.12);
  else if(j>=5)star(g,j===5?0xffed74:i%2?0xff65cf:0x73fcff,x,.155,z,.112).rotation.y=a;
  else if(j===3){for(let s of [-1,1])ell(g,0xff3092,x+s*.068*cos(a),.157,z-s*.068*sin(a),.082,.071,.064);ell(g,gold,x,.155,z,.048)}
  else{cyl(g,c,x,.146,z,.093,.124,.036,7);box(g,milk,x,.18,z,.046,.025,.055)}
 }
 })
}
function topper(j){
 return part('t'+j,g=>{
 for(let k=0;k<12;k++){
 const a=k*PI/6,x=.59*sin(a),z=.59*cos(a);
 ell(g,k%2?cream[j]:jam[j],x,.097,z,.15,.12,.15);
 if(k%2)ell(g,milk,x,.184,z,.091)
 }
 if(!j)strawberry(g,0,.398,0,1.69,true);
 if(j===1)for(let k=0;k<3;k++){box(g,k===1?0x642823:0xae5034,(k-1)*.235,.32,0,.23,.57,.18).rotation.z=(1-k)*.46;ell(g,rose,0,.63,0,.127)}
 if(j===2||j===3){
 ell(g,milk,0,.335,0,.398,.327,.344);
 for(let a of [-1,1]){
 ell(g,milk,.197*a,.639,0,.103,j===2?.282:.135,.098).rotation.z=-a*.25;
 ell(g,ink,a*.135,.35,.318,.032,.052,.024);ell(g,0xff80a5,a*.221,.282,.27,.056,.028,.038)
 }
 ell(g,rose,0,.275,.344,.042,.027,.024);
 if(j===3){cyl(g,gold,0,.726,.074,.008,.442,.108);for(let i=0;i<5;i++)ell(g,[rose,0xffb311,0x39dea2,0x30cdff,0x9a64ef][i],(i-2)*.124,.578,.177,.106)}
 }
 if(j===4||j===5){
 let c=j===4?0x21caff:gold;
 cyl(g,c,0,.21,0,.396,.28,.326);ring(g,milk,0,.135,0,.373,.038);
 for(let i=0;i<7;i++){
 let x=.343*sin(i*6.283/7),z=.343*cos(i*6.283/7);
 cyl(g,c,x,.456,z,.008,.392,.156,5);ell(g,j===4?milk:rose,x,.668,z,.058)}
 star(g,milk,0,.299,.409,.153)
 }
 if(j===6){ell(g,0x5432e9,0,.461,0,.357);ring(g,0xffc32c,0,.437,0,.566,.053).rotation.x=1.23;for(let a of [-1,1])star(g,a===1?0x71ffff:0xff78ca,.458*a,.717,.051,.121)}
 })
}
// Reuse five small library parts per recipe. A whole column is five draws even at 30 tiers.
function compactCake(parent,i){
 const g=group(parent),c=i%7;
 add(g,part('dish'+c,b=>{cyl(b,tray[c],0,.04,0,.89,.14,.76,12)}));
 const top=add(g,part('tiny'+c,b=>{
   cyl(b,cream[c],0,.067,0,.614,.127,.628,12);
   cyl(b,jam[c],0,.23,0,.196,.296,.273,7);
   star(b,gold,0,.487,0,.162)
 }));
 const src=part('side'+c,b=>{
  for(const [color,y,h] of [[sponge[c],.13,.26],[cream[c],.307,.098]]){
    mesh(b,new T.CylinderGeometry(.773,.773,h,9,1,true),color,0,y,0)
  }
 }).children[0];
 const m=new T.InstancedMesh(src.geometry,src.material,30),q=new T.Object3D();g.add(m);m.frustumCulled=false;
 return {g,update(n,h,tilt){
  m.count=n;top.visible=n>0;
  for(let j=0;j<n;j++){
   let f=j/n,r=1.01-.25*f;
   q.position.set(tilt*(1.2*f+.5)*h*j*.492,.13+j*h,0);q.rotation.z=-tilt*(1.2*f+.5)*.39;q.scale.set(r,h/.355,r);q.updateMatrix();m.setMatrixAt(j,q.matrix)
  }
  m.instanceMatrix.needsUpdate=true;top.position.set(tilt*n*h*.859,.135+n*h,0)
 }}
}
function lightLayer(i){
 return part('simple'+i,g=>{
  const count=14;
  for(let [color,y,h,r] of [[sponge[i],.134,.268,.77],[jam[i],.097,.068,.78],[cream[i],.301,.11,.794]]){
   const shape=new T.CylinderGeometry(r,r,h,count,1,y<.29);
   mesh(g,shape,color,0,y,0)
  }
 })
}
function stack(parent,p,light=false){
 const g=group(parent),trayObj=add(g,base(p[4])),top=add(g,topper(p[3])),o=new T.Object3D();
 const streams=(light?[lightLayer(p[0])]:[biscuit(p[0]),frosting(p[1]),trim(p[2]),trim(5),trim(6)]).map(x=>{
  let a=x.children.find(t=>t.isMesh),m=new T.InstancedMesh(a.geometry,a.material,30);m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);g.add(m);return m
 });
 function update(n,ht,tilt,fresh=0){
  for(let m of streams)m.count=0;
  for(let j=0;j<n;j++){
   let f=j/n,slide=tilt*(1.2*f+.5),pop=j===n-1?fresh:0,r=(n<10?1.02-.26*f:1.03-.13*Math.floor(4*f)-.05*f)*(1+.123*pop);
   o.position.set(slide*ht*j*.492,.131+j*ht+.41*pop,0);o.rotation.z=-slide*.39;o.scale.set(r,ht/.355,r);o.updateMatrix();
   for(let k=0;k<(light?1:3);k++){let m=streams[k===2&&j%5===4&&j>=9?(j>=19?4:3):k];m.setMatrixAt(m.count++,o.matrix)}
  }
  for(let m of streams){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true}
  top.visible=n>0;top.position.set(tilt*n*ht*.859,.135+n*ht+fresh*.41,0);top.rotation.z=-tilt*.606;top.scale.setScalar(n>=10?.72:.865)
 }
 return {g,update,dispose(){g.removeFromParent?g.removeFromParent():parent.remove(g);for(const m of streams)m.dispose?.()}}
}
function bakery(level){
 return part('shop'+level,g=>{
 const c=[rose,0xe32058,0x09bca9,0x773bcf,0xf45599,0x5134ce][level],dark=[ink,0x983133,0x0a675c,0x46257a,0xb01d75,0x242268][level],wall=[0xffd07e,0xffb6a4,0x9af5e3,0xffdd9a,0xffb8da,0xa0bbff][level];
 const H=level===0?3.83:level===1?4.45:5.83;
 function windowPane(x,y,z,w,h){
  box(g,milk,x,y,z,w+.23,h+.23,.19);
  box(g,dark,x,y,z+.105,w,h,.065);
  box(g,0x55ccf2,x,y,z+.14,w-.12,h-.12,.065);
  for(let i of [-1,1])box(g,0xb5f9ff,x+i*w*.18,y,z+.186,.099,h*.72,.024).rotation.z=-.36;
  box(g,milk,x,y,z+.21,.074,h,.086);box(g,milk,x,y+h*.156,z+.21,w,.088,.086);
  box(g,c,x,y-h*.5,z+.21,w+.35,.146,.46)
 }
 if(level===1){
  box(g,0xfff0b4,0,4.877,-.467,4.55,1.3,.69);
  for(let a of [-1,1]){
   box(g,c,a*1.109,5.77,-.396,2.85,.245,1.361).rotation.z=-a*.38;
   windowPane(a*1.42,4.915,-.023,.562,.69)
  }
  ell(g,milk,0,5.122,.103,.683,.631,.22);strawberry(g,0,5.124,.406,1.27,true)
 }
 if(level>0){
 box(g,wall,0,H*.5,-1.45,7.65,H,2.81);
 box(g,dark,0,H,0,8,.28,1.36);
 box(g,c,0,H+.42,-.83,8.18,.96,2.93).rotation.x=.29;
 box(g,milk,0,H+.12,.627,8.29,.224,.227);
 if(level>=2)for(let i=-2;i<=2;i++)windowPane(i*1.49,4.98,.035,.94,1.02);
 }
 box(g,0x6f364a,0,1.495,.013,6.82,2.99,.128);
 for(let i=-6;i<=6;i++)box(g,i%2?0x794052:0x833a4a,i*.514,1.5,.105,.52,2.94,.05);
 for(let s of [-1,1]){
  box(g,milk,s*3.51,1.7,.36,.27,3.39,.27);
  for(let k=0;k<6;k++)box(g,c,s*3.51,.21+k*.49,.36,.288,.221,.29);
  for(let row=0;row<2;row++){
   const y=1.28+row*.759;
   box(g,0xffb655,s*2.25,y,.48,2.11,.128,.695);
   box(g,milk,s*2.25,y,.85,2.12,.101,.077);
   for(let k=0;k<3;k++){
    let x=s*(1.588+.664*k),f=(level+k+row)%7;
    cyl(g,cream[f],x,y+.191,.54,.262,.223,.183,10);
    ell(g,jam[f],x,y+.327,.54,.251,.139,.251);ell(g,milk,x,y+.409,.54,.156,.094,.146);ell(g,rose,x,y+.517,.54,.075)
   }
  }
  if(level>=3){
   const x=s*3.82;
   cyl(g,wall,x,2.79,-.14,.817,5.58,.817,12);
   for(let y of [1,4.15,5.52])cyl(g,gold,x,y,-.14,.918,.185);
   windowPane(x,4.74,.682,.5,.84);
   cyl(g,c,x,6.48,-.14,.066,2.01,1.079,12);ell(g,gold,x,7.54,-.14,.153);
   if(level>=4){star(g,gold,x,7.863,0,.296);cyl(g,wall,s*2.13,5.86,-1,.619,2.13);cyl(g,c,s*2.13,7.56,-1,.03,1.67,.775);ell(g,gold,s*2.13,8.48,-1,.145)}
  }
  if(level===5)for(let k=0;k<7;k++){ell(g,milk,s*(3.3+k*.42),.42*sin(k)+.52,1.08,.89,.72,.88);star(g,gold,4.84*s,3+k*.681,-.38,.28)}
 }
 box(g,c,0,.546,.98,7.23,1.092,.832);
 box(g,milk,0,1.073,1.04,7.51,.138,1.09);
 box(g,gold,0,.95,1.44,7.3,.071,.09);
 for(let i=-5;i<=5;i++){box(g,wall,i*.628,.479,1.427,.51,.671,.07);star(g,milk,i*.628,.49,1.472,.143)}
 for(let i=-6;i<=6;i++){
  let x=i*.575,color=i%2?milk:c;
  box(g,color,x,3.451,.916,.579,.197,2.06).rotation.x=.306;
  ell(g,color,x,3.108,1.898,.294,.323,.101)
 }
 for(let i=-8;i<=8;i++)ell(g,0xffec76,.427*i,3.64,.749,.067);
 for(let s of [-1,1]){
  line(g,dark,[s*3.34,3.14,1.56],[s*3.34,2.62,1.56],.027);
  cyl(g,gold,s*3.34,2.546,1.56,.091,.256,.23);ell(g,0xffee7a,s*3.34,2.39,1.56,.16)
 }
 box(g,dark,0,3.94,.954,3.593,.889,.223);
 box(g,milk,0,3.94,1.082,3.494,.802,.097);
 box(g,c,0,3.94,1.159,3.362,.681,.093);
 const sign=tex(768,144,ctx=>{ctx.fillStyle='#fff6cb';ctx.font='1000 93px Georgia';ctx.textAlign='center';ctx.fillText('★  CAKE  ★',384,109)});
 mesh(g,new T.PlaneGeometry(3.11,.582),new T.MeshBasicMaterial({map:sign,transparent:true}),0,3.94,1.218);
 if(level===5){
 for(let j=0;j<5;j++)hoop(g,[rose,0xffaa11,0xffde47,0x45e887,0x5599fa][j],0,4.72,-2,4.61-j*.164,.091);
 for(let a of [-1,1]){for(let i=0;i<4;i++)ell(g,milk,a*(2.54+i*.451),5.71+sin(i*2)*.28,.576,.55,.471,.5);star(g,gold,a*2.76,6.54,.671,.376)}
 }
 if(level>=4){cyl(g,cream[level],0,6.49,-.51,1.39,1.06);cyl(g,c,0,7.24,-.51,1,.53);strawberry(g,0,7.93,-.51,2.6,true)}
 for(let i=0;i<level;i++){let x=[-1.28,1.28,-1.78,1.78,-3.17][i];cyl(g,ink,x,1.213,1.33,.21,.142);cyl(g,gold,x,1.446,1.33,.183,.399,.045);star(g,gold,x,1.751,1.33,.213)}
 })
}
function special(kind){
 return part(kind,g=>{
 if(kind==='gift'){
 box(g,0x8633ea,0,.58,0,1.06,1,1.06);box(g,0xff2d87,0,1.08,0,1.19,.244,1.19);
 box(g,gold,0,.651,0,.219,1.229,1.206);box(g,gold,0,.651,0,1.207,1.232,.231);
 for(let s of [-1,1])hoop(g,gold,.198*s,1.339,0,.184,.071);
 star(g,milk,0,.551,.646,.29)
 }else if(kind==='jump'||kind==='belt'){
 box(g,ink,0,.061,0,3.928,.11,1.849);
 box(g,kind==='jump'?0xfb4689:0x12c6ca,0,.132,0,3.832,.089,1.672);
 for(let j=-1;j<=1;j++)for(let a of [-1,1])box(g,milk,j+.137,.203,a*.235,.179,.08,.712).rotation.y=-a*.753
 }else if(kind==='wave'){
 for(let i=-4;i<=4;i++){ell(g,0x0fc2ff,i*.43,.132,0,.446,.51,.664);ell(g,milk,i*.43,.506,0,.28,.189,.43)}
 }else if(kind==='bouquet'){
 cyl(g,0x19ae67,0,.39,0,.641,.74,.17);
 for(let i=0;i<8;i++)ell(g,i%2?rose:milk,.5*sin(i*.785),.83,.5*cos(i*.785),.34);
 ell(g,gold,0,1,0,.367);ring(g,rose,0,.047,0,1.01,.085)
 }else if(kind==='royal'){
 cyl(g,gold,0,.22,0,.513,.34,.388);star(g,rose,0,.219,.482,.139);
 for(let i=0;i<6;i++)cyl(g,gold,.4*sin(i*1.047),.495,.4*cos(i*1.047),.014,.428,.204,5)
 }
 })
}
window.Sugar={compactCake,stack,bakery,special,sponge,cream,jam,tray};
})();

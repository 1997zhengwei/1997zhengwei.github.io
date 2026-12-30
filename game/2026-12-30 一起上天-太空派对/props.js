(function(){
'use strict';
const T=THREE,{group,box,cyl,ell,hoop,mesh,batch,star,line}=PArts,{ring}=Atoll;
const {PI,sin,cos}=Math,tau=PI*2,W=0xfffdf2,P=0xff3787,Y=0xffcc32,A=0x3bdcff,N=0x162663,U=0x8747ff;
function rabbit(p,x,y,z){
 const g=group(p,x,y,z);
 ell(g,0xfef7ff,0,.5,0,.52,.56,.462);
 for(const a of [-1,1]){
  ell(g,W,.26*a,.1,.14,.234,.18,.22);ell(g,0xffafbd,.26*a,.107,.3,.108,.095,.065);
  ell(g,W,.27*a,1.84,0,.18,.542,.161).rotation.z=-a*.23;
  ell(g,0xff80ac,.27*a,1.86,.062,.111,.417,.133).rotation.z=-a*.23;
  ell(g,W,.534*a,.656,.08,.144,.296,.15).rotation.z=-a*.75;
 }
 ell(g,W,0,1.192,0,.64,.562,.575);
 hoop(g,N,0,1.3,0,.638,.061);ring(g,P,0,.752,0,.427,.071);
 for(const a of [-1,1]){
  ell(g,0xfc9cbe,a*.35,1.045,.47,.128,.072,.046);
  box(g,N,a*.244,1.263,.52,.44,.264,.137).rotation.z=a*.08;
  box(g,0x42eaff,a*.258,1.28,.593,.235,.065,.02,true).rotation.z=.67;
  ell(g,N,a*.63,1.263,0,.144,.27,.274);ell(g,Y,a*.733,1.28,0,.087,.202,.214);
 }
 box(g,N,0,1.277,.6,.133,.066,.039);ell(g,P,0,1.113,.58,.062,.04,.031);
 for(const a of [-1,1])ell(g,N,a*.059,1.027,.548,.074,.056,.04);
 box(g,U,0,.59,.447,.638,.331,.21);
 for(let a of [-1,1]){ell(g,N,a*.176,.59,.571,.132,.132,.041);hoop(g,A,a*.176,.59,.604,.092,.016,true)}
 batch(g);return g
}
function cake(p){
 const g=group(p);
 for(let j=0;j<2;j++){
  let r=.62-.23*j,y=.32+j*.5;cyl(g,0xffbf6a,0,y,0,r,.5);cyl(g,0xff62a6,0,y+.14,0,r+.01,.162);
  for(let n=0;n<11;n++){let a=n*tau/11;ell(g,W,r*.9*sin(a),y+.18,r*.9*cos(a),.123,.181,.123)}
 }
 for(let j=-1;j<=1;j++){cyl(g,A,j*.22,1.21,0,.047,.36);ell(g,Y,j*.22,1.448,0,.066,.126,.068,true)}
 batch(g);return g
}
function saucer(p){
 let g=group(p);
 ell(g,A,0,.35,0,.48,.582,.48);cyl(g,U,0,.12,0,.49,.21,.88);
 cyl(g,0x7284da,0,-.07,0,.88,.23,.486);ring(g,0xfef073,0,.04,0,.82,.05,true);
 for(let j=0;j<10;j++)ell(g,j%2?P:W,.747*sin(j*.628),.129,.747*cos(j*.628),.059,.07,.059,true);
 batch(g);return g
}
function alien(p){
 let g=group(p);
 ell(g,0x98ed27,0,.61,0,.48,.536,.436);cyl(g,U,0,.25,0,.407,.31,.341);ring(g,W,0,.32,0,.391,.047);
 for(let j of [-1,1]){ell(g,N,.18*j,.66,.4,.107,.133,.064);ell(g,W,.169*j,.709,.45,.043);
  ell(g,0xacff40,.18*j,.08,.041,.163,.12,.156);line(g,0x92e52b,[.18*j,1,0],[.31*j,1.277,0],.029);ell(g,P,.31*j,1.277,0,.083)}
 batch(g);return g
}
function balloon(p,hot){
 const g=group(p);
 if(hot){
  const colors=[P,W,Y,W,A,W];
  for(let n=0;n<12;n++){
   const a=n*PI/6;
   ell(g,colors[n%6],.574*sin(a),2.22,.574*cos(a),.506,1.34,.506).rotation.z=-.097*sin(a)
  }
  cyl(g,0xf03759,0,1.27,0,.8,.544,.327);
  box(g,0xcc6639,0,.274,0,.63,.55,.61);box(g,Y,0,.487,0,.69,.136,.68);
  for(const a of [-1,1])for(const z of [-1,1])line(g,N,[.281*a,.39,.27*z],[.37*a,1.44,.39*z],.023)
 }else for(let i=-1;i<=1;i++){line(g,W,[0,0,0],[.387*i,1.07-.23*Math.abs(i),0],.013);ell(g,[A,P,Y][i+1],.378*i,1.31-.26*Math.abs(i),0,.314,.399,.313)}
 batch(g);return g
}
function satellite(p,type){
 const g=group(p);
 box(g,0xadc3f9,0,0,0,1.3,1.06,1.38);box(g,W,0,.05,.13,1.1,1.22,1.33);
 for(let a of [-1,1]){
  box(g,N,1.25*a,0,0,1.67,.108,.115);
  box(g,0xacdffe,2*a,0,0,2.01,1.175,.125);
  for(let j=0;j<5;j++)for(let i=-1;i<=1;i++)box(g,(i+j)%2?0x2449b3:0x152f85,(1.26+.37*j)*a,.354*i,.075,.338,.324,.081);
  cyl(g,N,0,a*.71,0,.449,.222);ring(g,Y,0,a*.81,0,.433,.08,true)
 }
 if(type){for(let i=0;i<3;i++){cyl(g,i===1?N:W,0,1.267+i*.87,0,.67,.9,.64);ring(g,0x3dc5ea,0,1.621+i*.87,0,.662,.059,true)}ring(g,W,0,1.61,0,2.11,.18);for(let j=0;j<6;j++)line(g,W,[0,1.64,0],[2.078*sin(j*1.047),1.64,2.078*cos(j*1.047)],.109)}
 else {cyl(g,W,0,1.01,0,.761,.392,.282);cyl(g,N,0,1.24,0,.028,.66);ell(g,P,0,1.62,0,.114)}
 star(g,Y,0,0,.847,.343);batch(g);return g
}
function prop(p,type,i){
 let g=group(p);
 if(type===0){
  let m=mesh(g,new T.DodecahedronGeometry(1,0),[0xabb9e0,0x7c7fab,0xd8cee7][i%3],0,0,0);
  m.scale.y=.72;for(let j=0;j<4;j++)ell(g,0x646591,.55*cos(j*1.56),.37*sin(j*1.56),.69,.172,.154,.116)
 }else if(type===1){
  cyl(g,0xaf3c54,0,.1,0,.422,1.46,1.1,8);cyl(g,0xf65331,0,.74,0,.48,.33,.694,8);
  for(let j=0;j<5;j++)ell(g,Y,.42*cos(5*j),1.1+.32*sin(j),.24*sin(j*7),.09,.207,.092,true)
 }else if(type===2){
  for(let a=-1;a<=1;a++){const e=group(g,.354*a,0,0);e.rotation.z=-a*.35;cyl(e,a?0x87efff:0xc4fbff,0,.141,0,.354,a?1:1.6,.28,5);cyl(e,0x46affe,0,a?.944:1.266,0,.014,.65,.357,5)}
 }else if(type===3){
  for(let j=-1;j<=1;j++){let h=1.54+.77*cos(j*3+i);box(g,N,j*.66,h/2,0,.622,h,.5);
   for(let k=1;k<h*4;k++)box(g,[P,A,0xfafa52][j+1],j*.66,k*.25,.26,.509,.135,.042,true)}
 }else if(type===4){
  hoop(g,0xf88846,0,0,0,.66,.323);hoop(g,i%2?0xff5798:0xffecb4,0,0,.131,.668,.261);
  for(let j=0;j<18;j++){box(g,[A,Y,W,U][j%4],.658*sin(j*3.49),.658*cos(j*3.49),.39,.042,.122,.053,true).rotation.z=j}
 }else{
  for(let j=0;j<3;j++)hoop(g,[P,A,Y][j],0,0,0,.59+j*.234,.033,true).rotation.y=j*1.12;
  star(g,W,0,0,0,.4,true)
 }
 batch(g);return g
}
function events(scene){
 let models=[rabbit(scene,0,0,0),cake(scene),balloon(scene,false),group(scene),alien(scene),saucer(scene),alien(scene)];
 let disco=models[3];ell(disco,0xff69c9,0,0,0,.434);
 for(let j=0;j<10;j++)for(let i=-2;i<3;i++){let a=j*tau/10,r=.411*cos(i*.387);box(disco,[A,Y,P,W,U][(j+i+5)%5],r*sin(a),i*.146,r*cos(a),.176,.123,.104,true).rotation.y=a}
 batch(disco);
 return (e,t,time,spaces,show,fly)=>{
  models.forEach(g=>g.visible=false);
  const u=Rocket.clamp((time-e.warn)/(e.at-e.warn),0,1);
  if(!show||e.kind===0||e.kind>6||u<=0)return;
  for(let j=0;j<(e.kind===5?2:1);j++){
   let o=models[j?6:e.kind-1],k=j?e.other:e.k,p=spaces[k];
   o.visible=true;let d=1-u;
   let unit=[0,.596,.764,.823,1,.788,1][e.kind];
   const y=[0,3.77,3.94,3.64,4.55,3.95,5.89][e.kind];
   let x=e.kind===3?1.17:e.kind===6?0:k===2?-.72:.72;
   if(e.kind===6&&e.done){d=(time-e.at)*2;if(d>1||fly)o.visible=false}
   o.position.set(p.x+x+d*(k===2?-1:1)*1.73,p.y+y+d*4.8+.08*sin(t*5)+sin(u*PI)*.58,p.z+1.841);
   o.scale.setScalar(unit*(.7+.3*u));o.rotation.z=.16*sin(5*t)+p.a;o.rotation.y=e.kind===4?t*4:.25*sin(t*3);
   if(fly&&Math.abs(p.a)>.3)o.visible=false
  }
 }
}
function layers(scene){
 const high=group(scene),objects=[];
 const add=(obj,h,x,y,z,size,angle,band=.76)=>objects.push({obj,h,x,y,z,size,angle,band});
 for(let i=0;i<4;i++)add(balloon(high,true),.83+.38*i,(i%2?-1:1)*(6.04+i%3),6.7+i%2,-10-i,1.02,.12,.8);
 add(satellite(high,false),2.59,5.7,8.97,-14,.91,-.46);
 add(satellite(high,true),3.38,-6.12,7.72,-13,1.13,.35);
 add(satellite(high,false),4.05,6.1,8.98,-15,.87,.27);
 const field=group(scene),dust=[],cast=[];
 for(let i=0;i<7;i++){
  const g=group(field);for(let j=-2;j<=2;j++)ell(g,j%2?0xc8edff:0xffffff,j*1.53,.32+.45*sin(i+j*2),0,2.1,1.4-.2*Math.abs(j),1.456);
  batch(g);dust.push(g)
 }
 let last=-1;
 return (t,h,world,y,fly,happy)=>{
  high.position.y=y;
  for(const a of objects){
   const d=(a.h-h)/a.band;a.obj.visible=Math.abs(d)<1&&!happy;
   if(a.obj.visible){a.obj.position.set(a.x+.63*sin(t*.51+a.x),a.y+7*d+.37*sin(t*1.5),a.z);a.obj.rotation.z=a.angle+.05*sin(t*1.03);a.obj.rotation.y=.26*sin(.7*t+a.x);a.obj.scale.setScalar(a.size*(1-d**6))}
  }
  field.position.y=y;field.visible=h>.22&&h<2.83;
  if(field.visible)dust.forEach((g,i)=>{
   const u=(i*.421+h*.74+.025*t)%1;
   const a=Math.min(1,(h-.22)*2.6,(2.83-h)*1.25,5*u,6*(1-u));
   g.scale.setScalar(a*(1+i*.052));g.position.set((i%2?1:-1)*(7+i*.671),12-18*u,-6-i*1.81);
  });
  if(last!==world){last=world;cast.forEach(o=>o.visible=false);
   if(!cast[world]){let set=cast[world]=group(scene);for(let j=0;j<12;j++)prop(set,world,j)}
   cast[world].visible=true
  }
  let g=cast[world];g.position.y=y;g.visible=h>=3.3;
  if(g.visible)g.children.forEach((o,i)=>{
   const u=(i*.317+.032*t+h*.29)%1;
   o.position.set((i%2?-1:1)*(5.51+(i%3)*1.27+.88*sin(i+t*.46)),13-u*18,-7-(i%4)*3.54);
   o.rotation.z=.61*sin(i+t*.52);o.rotation.y=sin(t*.49+2*i);
   o.scale.setScalar(Math.min(1,(h-3.3)*2.4,5*u,6*(1-u))*(.32+.56*((i*7)%5)/4))
  })
 }
}
window.OrbitArt={layers,rabbit,events,prop};
})();

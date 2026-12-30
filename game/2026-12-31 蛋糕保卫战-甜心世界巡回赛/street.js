(function(){
const T=THREE,{group,mesh,ell,cyl,hoop,line,box,star,batch,tex}=PArts,{sin,cos,PI}=Math,tau=2*PI;
const milk=0xfffcea,berry=0xff1743,pink=0xff61aa,blue=0x469fff,mint=0x09ccaa,honey=0xffae16,cocoa=0x77332e;
const palette=[[0xff496c,0xffbb70,0xff2853,0xfff7db],[0x8657d4,0xb95846,0x6d2e31,0xffdcbc],[0x05b798,0x99e848,0x01ba9d,0xfffee1],[0xff8e18,0xffcf56,0xf3810b,0xfff8e1]];
const template=new Map();
function proto(key,make){
 if(!template.has(key)){
  const o=new T.Group();make(o);batch(o);o.traverse(x=>x.userData.shared=true);template.set(key,o)
 }
 return template.get(key).clone()
}
function add(g,o,x=0,y=0,z=0,scale=1){
 g.add(o);o.position.set(x,y,z);o.scale.setScalar(scale);return o
}
function ring(g,c,x,y,z,r,d){
 const m=hoop(g,c,x,y,z,r,d);m.rotation.x=-PI/2;return m
}
const shade=tex(128,128,c=>{let grad=c.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#511242bb');grad.addColorStop(.65,'#6a1a4c78');grad.addColorStop(1,'#73347100');c.fillStyle=grad;c.fillRect(0,0,128,128)});
const shGeo=new T.PlaneGeometry(1,1),shMat=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false,opacity:.55});
function shadow(g,x,z,w,h){
 const sh=mesh(g,shGeo,shMat,x,.015,z);sh.rotation.x=-PI/2;sh.scale.set(w,h,1);return sh
}
function strawberry(g,x,y,z,k,seeded){
 const o=group(g,x,y,z);o.scale.setScalar(k);
 ell(o,berry,0,0,0,.24,.269,.24);ell(o,0xff3a4a,0,.082,0,.205,.207,.208);
 for(let a=0;a<5;a++){
  const cap=group(o,0,.25,0);cap.rotation.y=a*tau/5;
  ell(cap,a%2?0x8eda2a:0x21bd50,0,.006,.094,.073,.036,.139).rotation.x=.44
 }
 cyl(o,0x4fa821,0,.303,0,.021,.106);
 if(seeded)for(let j=0;j<14;j++){
  const a=j*2.4,y=-.137+.29*(j/14),r=.239*Math.sqrt(1-y*y/.079);
  ell(o,0xffef9c,r*sin(a),y,r*cos(a),.018,.029,.018)
 }
 ell(o,milk,-.105,.131,.171,.041,.056,.033,true)
}
function crown(i){
 return proto('top'+i,g=>{
  for(let n=0;n<10;n++){
   const a=n*tau/10,x=.559*cos(a),z=.559*sin(a);
   if(n%2===0){
    ell(g,milk,x,.062,z,.168,.106,.165);
    ell(g,milk,x+.012,.136,z,.114,.084,.114);
    ell(g,milk,x+.043,.196,z,.064,.064,.064);
    ell(g,i===1?0xb65a38:berry,x+.05,.244,z,.057)
   }else if(i===1){
    box(g,cocoa,x,.092,z,.199,.216,.13).rotation.y=a;
   }else{
    ell(g,i===0?0xff2260:i===2?0x51b916:honey,x,.089,z,.131,.123,.131)
   }
  }
  strawberry(g,0,.309,0,1.44,true);
  for(let a of [-1,1]){
   ell(g,0x28ad59,.211*a,.132,0,.175,.066,.094).rotation.z=.59*a;
   star(g,0xffda31,.281*a,.373,0,.112).rotation.z=.25*a
  }
 })
}
function layer(i){
 return proto('layer'+i,g=>{
  const [base,sponge,filling,cream]=palette[i];
  cyl(g,sponge,0,.163,0,.769,.327,.769,28);
  cyl(g,filling,0,.104,0,.779,.065,.779,28);
  cyl(g,cream,0,.157,0,.777,.047,.777,32);
  cyl(g,cream,0,.306,0,.774,.106,.789,32);
  // Piped scallop edge. A continuous undulating skirt keeps the slices readable at a distance.
  const b=new T.CylinderGeometry(.789,.779,.097,72,1,true);
  const pos=b.attributes.position;
  for(let j=0;j<pos.count;j++){
   const a=Math.atan2(pos.getX(j),pos.getZ(j));
   if(pos.getY(j)<0)pos.setY(j,-.04-.078*Math.pow(.5+.5*cos(a*12),1.36))
  }
  b.computeVertexNormals();mesh(g,b,cream,0,.275,0);
  for(let j=0;j<8;j++){
   const a=j*PI*.25;
   box(g,j%2?0xfffbd5:base,.78*sin(a),.209,.78*cos(a),.054,.024,.026).rotation.set(.35,a,.45)
  }
 })
}
function single(g,type){
 return add(g,proto('single'+type,o=>{
  const gold=type==='gold',color=gold?honey:berry;
  cyl(o,color,0,.219,0,.653,.363,.646,24);
  cyl(o,0xffc963,0,.196,0,.667,.218,.664,24);
  cyl(o,milk,0,.178,0,.671,.064,.671,24);
  cyl(o,milk,0,.432,0,.671,.109,.676);
  for(let j=0;j<9;j++){
    let a=j*tau/9;ell(o,milk,.584*cos(a),.433,.584*sin(a),.135,.13,.134);
  }
  if(gold){
    for(let j=0;j<6;j++){let a=j*tau/6;cyl(o,0xffc30b,.336*sin(a),.68,.336*cos(a),.008,.42,.166,8);ell(o,0xffea58,.336*sin(a),.91,.336*cos(a),.058)}
    star(o,0xffd635,0,.897,.06,.32,true)
  }else strawberry(o,0,.67,0,.997,false);
 }),0,0,0)
}
function glove(){
 return proto('fist',g=>{
  cyl(g,0x752551,0,.122,0,.758,.231,.865);
  cyl(g,honey,0,.22,0,.748,.085);
  cyl(g,0x583174,0,.536,0,.27,.638);
  for(let j=0;j<3;j++)ring(g,0xf6d9e7,0,.356+.154*j,0,.337,.063);
  cyl(g,milk,0,.847,0,.594,.386);
  cyl(g,berry,0,.847,0,.607,.222);
  ell(g,0xe21642,0,1.41,-.035,.766,.708,.631);
  for(let j=0;j<4;j++)ell(g,0xff294a,-.531+.34*j,1.69,.102,.245,.457,.513);
  ell(g,berry,.507,1.24,.361,.341,.269,.364).rotation.z=-.38;
  star(g,milk,-.14,1.453,.635,.247,true);
  box(g,0xfff3ca,0,.827,.607,.375,.125,.045)
 })
}
function roller(){
 return proto('pin',g=>{
  const o=group(g);o.rotation.z=PI/2;
  cyl(o,0xff9d2f,0,0,0,.566,3.03,.566);
  for(let a of [-1,1]){
    cyl(o,berry,0,a*1.323,0,.583,.318);
    cyl(o,milk,0,a*.965,0,.571,.165);
    cyl(o,cocoa,0,a*1.728,0,.156,.57);
    ell(o,0xc56825,0,1.971*a,0,.201,.16,.201);
  }
  for(let j=0;j<4;j++){
    const h=group(o);h.rotation.y=j*PI*.5;
    for(let a of [-1,1])box(h,berry,0,a*.396,.573,.13,.737,.014).rotation.z=.61*a
  }
 })
}
function hazardDisc(kind){
 const round=kind!=='roll';
 const m=tex(256,160,(c,w,h)=>{
  c.lineWidth=10;c.fillStyle='#ff2d4c79';c.strokeStyle='#f51b39';c.beginPath();c.roundRect(7,7,w-14,h-14,round?68:28);c.fill();c.stroke();
  c.setLineDash([14,11]);c.lineWidth=4;c.strokeStyle='#fff3d1';c.stroke()
 });
 const o=mesh(new T.Group(),new T.PlaneGeometry(round?2.38:4.38,2.15),new T.MeshBasicMaterial({map:m,transparent:true,depthWrite:false}),0,.026,0);o.rotation.x=-PI/2;return o
}
function roadMap(i){
 return tex(768,768,(c,w,h)=>{
  const bg=['#ffe9c8','#ffc588','#ddffff','#ffe3fa','#fff1e9','#dedffe'][i],bg2=['#ffd9b8','#ffbe82','#b7eeff','#ffc4e3','#fce0ed','#cabdfa'][i],edge=['#ff709a','#95415b','#1ad4ff','#ef22bf','#ff82bc','#9e77ee'][i];c.fillStyle=bg;c.fillRect(0,0,w,h);
  c.fillStyle=bg2;
  for(let j=0;j<8;j++)for(let k=0;k<8;k++)if((j+k)%2===0)c.fillRect(j*96,k*96,96,96);
  for(let d of [0,w-36]){
   c.fillStyle=edge;c.fillRect(d,0,36,h);
   for(let j=0;j<12;j++){c.fillStyle='#fff2d5';c.fillRect(d,j*64,36,30)}
  }
  c.strokeStyle='#fff9ed';c.lineWidth=4;c.setLineDash([28,32]);
  for(let x of [165,311,457,603]){c.beginPath();c.moveTo(x,0);c.lineTo(x,768);c.stroke()}
  c.fillStyle='#ffffff7f';
  for(let x of [91,237,384,530,676])for(let y of [115,499]){
    c.beginPath();for(const [u,v] of [[-19,12],[0,0],[19,12],[19,22],[0,11],[-19,22]])c.lineTo(x+u,y+v);c.fill()
  }
 })
}

function shop(i,d){
 return proto('shop'+i+d,g=>{
  const c=[pink,0x793750,0x936bff][i],accent=[0xff385c,0xc07545,0xbd86fc][i],h=d===1?5:4.1;
  box(g,milk,0,h/2,0,5,h,5.8);box(g,c,0,h-.2,0,5.28,.28,6.01);
  box(g,accent,0,.46,0,5.17,.747,6);
  box(g,0xffc08b,0,h+.12,0,5.32,.46,6.12);
  box(g,0xfff2d0,0,h+.44,0,5.52,.28,6.25);
  for(let k=-3;k<=3;k++){
   const x=k*.72;
   box(g,k%2?c:milk,x,2.52,3.34,.73,.185,1.1).rotation.x=.403;
   ell(g,k%2?accent:milk,x,2.212,3.808,.365,.23,.147);
   ell(g,milk,x,h+.32,3.061,.477,.397,.29)
  }
  for(let x of [-1.55,0,1.55]){
    box(g,accent,x,1.228,2.968,1.26,1.98,.114);
    box(g,0x75ddee,x,1.29,3.056,1.07,1.704,.068);
    box(g,milk,x,1.326,3.106,.072,1.647,.075);
    box(g,milk,x,1.52,3.109,1.1,.082,.073);
    for(let a of [-1,1])ell(g,0x64c7e3,x+a*.29,3.394,2.93,.244,.43,.071)
  }
  if(i===0)strawberry(g,0,h+1.267,0,3.64,false);
  else if(i===1){
   const o=group(g,0,h+1,0);o.rotation.z=-.47;
   for(let j=0;j<3;j++)for(let k=0;k<3;k++)box(o,cocoa,k*.713-.71,j*.679,0,.678,.65,.485)
  }else{
   cyl(g,0xec85a5,0,h+.814,0,1.45,.711);
   cyl(g,milk,0,h+1.238,0,1.53,.265);
   cyl(g,honey,0,h+1.642,0,.92,.622);
   cyl(g,milk,0,h+1.999,0,1.026,.231);star(g,honey,0,h+2.56,.1,.618)
  }
 })
}
function candy(i){
 return proto('candy'+i,g=>{
  const c=[berry,0xb35425,0xb362fc][i];
  cyl(g,milk,0,1.54,0,.077,3.07);
  cyl(g,mint,0,.2,0,.716,.355,.811);
  const pop=group(g,0,3.16,0);pop.rotation.z=.25;pop.rotation.y=.342;
  ell(pop,milk,0,0,0,.944,.944,.284);
  for(let j=0;j<32;j++){
    const a=j*.359,b=(j+1)*.359,L=j*.0266;
    line(pop,c,[sin(a)*L,cos(a)*L,.263-.149*L*L],[sin(b)*(L+.027),cos(b)*(L+.027),.26-.149*L*L],.085)
  }
  hoop(pop,c,0,0,.006,.902,.073);
  for(let a of [-1,1])ell(g,c,.181*a,2.06,0,.248,.154,.148).rotation.z=-a*.49
 })
}
function tree(i){
 return proto('tree'+i,g=>{
  cyl(g,0xb4603c,0,.897,0,.169,1.84);
  for(let a of [-1,1])ell(g,0x16ad87,a*.466,.417,.202,.617,.474,.627);
  const col=[0x37ca94,0xff9c63,0xff91bb][i];
  ell(g,col,0,1.997,0,1.106,1.223,1.052);ell(g,col,-.488,2.5,.195,.716,.73,.792);
  for(let j=0;j<6;j++)ell(g,j%2?milk:honey,.81*cos(j*2.4),2+.69*sin(j*2.4),.717,.143)
 })
}
function balloons(g,x,y,z){
 for(let i=-1;i<2;i++){
  const X=x+.45*i,Y=y+.81-.48*Math.abs(i),Z=z+.304*i;
  line(g,0x93708d,[x,y-2,z],[X,Y,Z],.017);
  ell(g,[berry,honey,mint][i+1],X,Y,Z,.433,.558,.462);
  ell(g,milk,X-.143,Y+.229,Z+.348,.069,.125,.052,true).rotation.z=-.32
 }
}
function landmark(i){
 return proto('land'+i,g=>{
 if(i===0){strawberry(g,0,2.52,0,4.5,true);cyl(g,mint,0,1,0,.182,2)}
 if(i===1){for(let a of [-1,1]){cyl(g,cocoa,a*.72,2.6,0,.504,5.2);for(let j=0;j<4;j++)cyl(g,honey,a*.72,1+j,0,.527,.292);ell(g,milk,a*.72,5.35,0,.586)}
 cyl(g,cocoa,0,.81,0,1.36,1.61);ell(g,0xc65832,0,1.73,0,1.43,.42,1.43)}
 if(i===2){cyl(g,0xb66028,0,2,0,.157,4,.249);for(let j=0;j<7;j++){let a=j*.9;ell(g,j%2?mint:0x66d530,1.03*sin(a),4.06,1.03*cos(a),.461,.19,1.51).rotation.set(.16,a,0)}cyl(g,honey,0,.81,0,.631,1.42,.051);ell(g,pink,0,1.47,0,.682)}
 if(i===3){hoop(g,berry,0,3,0,2.43,.102);for(let j=0;j<8;j++){
 let x=2.43*sin(j*PI/4),y=3+2.43*cos(j*PI/4);line(g,honey,[0,3,0],[x,y,0],.061);ell(g,[pink,mint,honey,blue][j%4],x,y,.185,.535,.48,.41)}
 for(let a of [-1,1])line(g,blue,[0,3,.35],[a,0,.35],.134);star(g,milk,0,3,.599,.563)}
 if(i===4){hoop(g,honey,0,3,0,1.689,.139);for(let j=0;j<15;j++)ell(g,j%2?milk:pink,1.72*sin(j*.419),3+1.72*cos(j*.419),0,.307);for(let a of [-1,1])cyl(g,milk,a*.73,1,0,.247,2)}
 if(i===5){for(let j=0;j<5;j++){ell(g,milk,j*.551-1,.81,0,.858,.802,.764);hoop(g,[berry,honey,mint,blue,0xac68ff][j],0,1.46,0,2.39-j*.225,.131)}
 star(g,honey,0,4.32,.11,.809)}
 })
}
function street(scene){
 const sky=tex(512,1024,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h);
  ['#178aff','#7cdbff','#ffeec8','#ffc6c6'].forEach((v,i)=>grad.addColorStop(i*.322,v));c.fillStyle=grad;c.fillRect(0,0,w,h);
  for(let i=0;i<10;i++){
   let x=cos(i*8)*264+256,y=89+(i*179)%465;c.fillStyle='#fffaf1';
   for(let j=-2;j<3;j++){c.beginPath();c.arc(x+24*j,y+9*Math.abs(j),25-4*Math.abs(j),0,tau);c.fill()}
  }
 });scene.background=sky;
 const root=group(scene),floors=[],areas=[];
 function setup(w){
  if(areas[w])return areas[w];
  const i=[0,1,2,0,2,2][w],accent=[berry,cocoa,0x10b9df,0xff9219,0xfd80ba,0x7456ef][w];
  let tile=new T.MeshBasicMaterial({map:roadMap(w)}),g=new T.Group(),rail=group(g);
  mesh(g,new T.PlaneGeometry(12.54,10.01),tile,0,0,0).rotation.x=-PI/2;
  for(let d of [-1,1]){
   box(rail,[pink,cocoa,0x20d8ed,0x9a44ff,0x77db9a,0xb2aeff][w],d*10.281,-.2,0,8.1,.41,10.044);
   for(let k=0;k<10;k++)box(rail,k%2?milk:accent,d*6.382,.2,k-4.5,.514,.433,1.005);
   if(w!==2&&w!==5)add(g,shop(i,1),d*11.56,0,.82).rotation.y=-d*1.274;
   add(g,landmark(w),d*8.97,0,-2.58).rotation.y=-d*.68;
   add(g,w===5?candy(i):tree(i),d*7.829,0,2.767,.753);
  }
  for(const x of g.children)if(x.position.x!==0)x.userData.far=true;batch(rail);rail.traverse(x=>x.userData.shared=true);
  return areas[w]=Array.from({length:6},()=>add(root,g.clone()))
 }
 let active=-1;
 const finish=group(root,0,0,-240);
 const board=group(finish);
 const endTile=roadMap(2);endTile.wrapT=T.RepeatWrapping;endTile.repeat.y=5;
 const endMat=new T.MeshBasicMaterial({map:endTile});
 mesh(finish,new T.PlaneGeometry(12.54,50.08),endMat,0,0,-10).rotation.x=-PI/2;
 box(board,0xf5acc3,0,-.18,-10,34,.287,50);
 for(let j=-6;j<6;j++)for(let k=0;k<2;k++)box(board,(j+k)%2===0?0xfef7bf:0x433764,j+.5,.015,-k*.82,1,.029,.825);
 for(let d of [-1,1]){
  cyl(board,berry,6.05*d,3.64,0,.25,7.28);
  for(let j=0;j<9;j++)cyl(board,milk,6.05*d,.48+j*.72,0,.264,.33);
  balloons(board,6.05*d,6.269,0);
  add(finish,shop(2,1),d*7.53,0,-11.43).rotation.y=-d*.38
 }
 box(board,berry,0,7.08,0,11.95,1.293,.264);
 batch(board);
 const banner=tex(1024,128,(c,w,h)=>{c.font='1000 92px "Arial Black",Arial';c.fillStyle='#fff6a4';c.textAlign='center';c.fillText('★   F I N I S H   ★',512,99)});
 mesh(finish,new T.PlaneGeometry(10,1.216),new T.MeshBasicMaterial({map:banner,transparent:true}),0,7.08,.157);
 const patio=group(scene),decor=group(patio);
 box(decor,0xeb7f96,0,-.23,-10,56,.35,48);
 for(let j=-6;j<6;j++)for(let k=-4;k<=13;k++){
  box(decor,(k+j)%2===0?0xffdcad:0xfff1d6,1.6*j+.8,-.085,-k*1.6,1.602,.17,1.602)
 }
 for(let d of [-1,1]){
  add(patio,shop(d<0?0:2,1),d*6,0,-9.8).rotation.y=-d*.263;
  add(patio,candy(0),d*4.18,0,-3.954,1.15);
  add(patio,tree(d<0?0:2),d*4.7,0,-1.68);
  balloons(decor,d*3.05,3.18,-5.87);
  cyl(decor,pink,d*4.12,-.31,.69,1.77,.961);
  cyl(decor,milk,d*4.12,.144,.69,1.797,.21);
  for(let j=0;j<5;j++)ell(decor,j%2===0?berry:honey,d*(3.14+j*.42),.251,.76+.67*sin(j*1.925),.273)
 }
 for(let j=0;j<=16;j++){
  let x=j*.77-6.16,y=5.54+x*x*.057;
  line(decor,0x9f5a5a,[x,y,-6.3],[x+.77,5.54+(x+.77)**2*.057,-6.3],.023);
  const o=cyl(decor,[berry,honey,mint,0x9673ef][j%4],x+.36,y-.28,-6.32,.39,.592,.002,3,true);o.scale.z=.027;
 }
 batch(decor);
 return (dist,home,out,w=0,low=false)=>{
   patio.visible=home;root.visible=!home;if(home)return;
   root.position.z=dist;
   if(w!==active){if(active>=0)for(let g of areas[active])g.visible=false;setup(w);active=w;endMat.map.dispose();endMat.map=areas[w][0].children.find(o=>o.isMesh).material.map.clone();endMat.map.wrapT=T.RepeatWrapping;endMat.map.repeat.y=5;endMat.map.needsUpdate=true}
   areas[w].forEach((o,i)=>{let z=Math.floor(dist/10)*10-10+i*10;o.position.z=-z;o.visible=z<=220&&(!low||i<4);for(let c of o.children)if(c.userData.far)c.visible=!low||Math.abs(c.position.x)>8.3&&i>0})
   finish.visible=dist>193;finish.position.z=out?-245.2:-240;board.position.z=0
 }
}
window.Patisserie={street,layer,crown,single,glove,roller,shadow,ring,add,hazardDisc,palette,strawberry};
})();

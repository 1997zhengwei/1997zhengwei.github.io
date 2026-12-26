const scarlet='#f82842',honey='#ffab21',lemon='#fff5aa',ink='#19123d',plum='#701640',mint='#39ffe6',rose='#ff3976';
let roadLights=[],lion,roadTint;
function makeLion(){
 lion=group();new Model();
 // Parade mask with layered gilt eyebrows, twin drums and a dancing jaw.
 box(0,13,0,23,19,20,scarlet);box(0,8,6,24,6,13,honey);
 box(0,6,11,21,4,4,plum);box(0,4,11,20,2,5,lemon);
 for(let k of [-1,1]){
  ball(k*11,20,-2,5,honey);ball(k*10,20,1,3.4,scarlet);
  disk(k*6.5,17,10,7,4,honey,true);rim(k*6.5,17,12.4,6.2,lemon);
  disk(k*6.5,17,12.7,4.8,1.2,cream,true);disk(k*5.9,16.5,13.5,3.2,1,ink,true);
  ball(k*5.4,17.5,14.2,1,cream);box(k*7.8,23.1,10,13,2.4,4,honey,k*.31);
  ball(k*9,8,13,2.5,lemon);ball(k*3,9.8,13,3,honey);ball(k*2.5,10.4,15,1,plum)
 }
 ball(0,24,0,4,scarlet);pent(0,25,5,4,lemon);batch.bake(lion);
 shine(lion,0,22,5,29,honey)
}
let streets=[],stations=[],beams=[],pulse=[],stage,plaza,wheel;
function speaker(x,y,z,r){
 box(x,y,z,2.48*r,2.5*r,.9*r,'#2d164b');
 disk(x,y,z+.51*r,r*1.16,.2*r,ink,true);rim(x,y,z+.64*r,r*1.06,honey);
 disk(x,y,z+.64*r,r*.89,.18*r,'#412868',true);rim(x,y,z+.76*r,r*.77,rose);
 disk(x,y,z+.79*r,r*.59,.17*r,ink,true);disk(x,y,z+.93*r,r*.32,.17*r,honey,true);rim(x,y,z+1.01*r,r*.29,lemon)
}
function lantern(x,y,z,r){
 ball(x,y,z,r,'#ff2431',1.14);
 disk(x,y+.96*r,z,r*.59,r*.33,honey);disk(x,y-r,z,r*.55,r*.27,honey);
 lit(x,y-1.6*r,z,.25*r,.95*r,.25*r,'#ff7828');
 for(let k of [-1,1])lit(x+.38*r*k,y,z+.93*r,r*.12,1.43*r,.1*r,'#ff9246',0,.4*k);
 lit(x,y,z+r,.37*r,1.53*r,.09*r,'#ffb446')
}
function pent(x,y,z,r,f){
 for(let i=0;i<5;i++){let a=i*T/5;batch.add(cone,x-sin(a)*r*.36,y+cos(a)*r*.36,z,r*.42,1.23*r,r*.31,f,0,0,a,false)}
}
function skyline(){
 let random=rng(669);new Model();
 for(let i=0;i<88;i++){
  let q=i*T/88,r=1040+random()*95,x=sin(q)*r,z=cos(q)*r,w=35+random()*44,h=65+random()*149;
  if(abs(x)<150&&z<0)h*=.4;
  let skyC=['#34215b','#21174b','#36296b','#252363'][i%4],light=[rose,'#ff983e',mint,'#9c7aff'][i%4];
  box(x,h*.5-8,z,w,h+10,w,skyC,0,q);
  box(x,h*.95,z,w*.77,h*.23,w*.77,skyC,0,q);
  lit(x,h-3,z,w+1,3,w+1,light,0,q);
  if(i%3===1){box(x,h+13,z,3,46,3,ink);ball(x,h+36,z,2.1,scarlet)}
  for(let k=0;k<4;k++)for(let j=11;j<h-12;j+=11){
   let dx=(k-1.5)*w*.225;
   if(random()<.31)continue;
   lit(x+dx*cos(q)-sin(q)*w*.51,j,z-dx*sin(q)-cos(q)*w*.51,w*.135,random()*4+2,1,random()<.5?light:'#ffb563',0,q)
  }
 }
 batch.bake(scene);
 wheel=group(scene,-235,125,-773);new Model();
 for(let r of [88,78,45,15])rim(0,0,0,r,r===78?honey:rose);
 for(let i=0;i<16;i++){
  let q=i*T/16;lit(40*cos(q),40*sin(q),0,85,2,2,i%2?lemon:rose,q);
  ball(86*cos(q),86*sin(q),0,8,inks[i%6])
 }
 batch.bake(wheel);
 new Model();
 for(let i=0;i<4;i++){
  let q=i*PI/2;
  for(let j=-748;j<750;j+=22){
   let x=sin(q)*756+cos(q)*j,z=cos(q)*756-sin(q)*j;
   box(x,3,z,22.25,6,10,plum,0,q);lit(x,6,z,22,1.3,11,honey,0,q);
   if((j+748)%66===0){box(x,15,z,2,30,2,ink);lantern(x,32,z,4.5)}
  }
 }batch.bake(scene)
}
function marquee(){
 let t=texture(1024,340,(a,w,h)=>{
  a.translate(512,162);a.font='1000 326px "Arial Black",Arial,sans-serif';a.textAlign='center';a.textBaseline='middle';a.lineJoin='round';
  let f=a.createLinearGradient(0,-125,0,126);['#fffcd4','#fff07a','#ffab19','#ffdb4b','#fffbb8'].forEach((v,i)=>f.addColorStop(i*.25,v));
  for(let i=19;i>=0;i-=2){a.strokeStyle=i>4?'#a32716':'#fffaa4';a.lineWidth=15;a.strokeText('2027',0,i)}
  a.fillStyle=f;a.fillText('2027',0,0);
  a.lineWidth=3;a.strokeStyle='#ff9c19';a.strokeText('2027',0,0)
 });return t
}
function buildStage(){
 plaza=group();stage=group(scene,0,0,-88);new Model();
 for(let i=0;i<64;i++){
  let q=i*T/64;
  lit(111*cos(q),.63,111*sin(q),3,.7,3,i%2?lemon:honey,0,-q);
 }
 batch.bake(plaza);pulse.push(ring3(plaza,119,1.7,honey),ring3(plaza,113,1,lemon));
 new Model();
 for(let i=0;i<3;i++){
  box(0,2+i*4,0,154-i*6,4,40-i*3,i%2?plum:'#e8323a');
  lit(0,3+i*4,0,154.5-i*6,1,41-i*3,lemon)
 }
 box(0,30,-3,121,38,16,'#9e1445');box(0,34,5,109,38,3,'#420e48');
 for(let i=-25;i<=25;i++){let h=19+cos(i*.9)*8;lit(i*2,15+h*.5,7,1.3,h,1,i%4?'#ac1747':'#db204a')}
 for(let k of [-1,1]){
  for(let i=0;i<3;i++){
   let x=k*(51+i*7),h=48-i*8;box(x,h*.5+12,0,6,h,8,'#af1734');lit(x,h*.5+12,5,3,h,2,i%2?rose:honey);ball(x,h+13,0,2,lemon)
  }
  for(let i=0;i<2;i++)speaker(k*58,22+i*19,10,7.6);
  for(let i=0;i<5;i++)ball(k*(46+5*i),55+sin(i*.9)*4,2,2,lemon);
  pent(k*48,47,10,7,honey)
 }
 for(let j=0;j<3;j++){
  let r=62-j*5;
  for(let i=-22;i<=22;i++){
   let q=i*.059,x=r*sin(q),y=18+r*.83*cos(q);
   lit(x,y,-5,4.7,3.2,4,[honey,rose,lemon][j],-q);
   if(j===0&&i%2===0)ball(x,y,-1,1.32,lemon)
  }
 }
 pent(0,72,-3,10,honey);pent(0,72,0,6,lemon);
 for(let i=-18;i<=18;i++)lit(i*2.5,15,13,1.35,5+3*cos(i),2,i%3?mint:honey);
 batch.bake(stage);plate(stage,marquee(),0,40,14,119,42);
 let banner=texture(768,88,(a,w,h)=>{a.fillStyle='#c51340';a.fillRect(0,0,w,h);a.strokeStyle='#ffcc62';a.lineWidth=8;a.strokeRect(0,0,w,h);a.fillStyle='#fffcce';a.font='900 60px Arial,sans-serif';a.textAlign='center';a.fillText('HAPPY NEW YEAR',384,66)});
 plate(stage,banner,0,20,16,75,8.6);
 for(let k of [-1,1]){shine(stage,k*32,27,19,28,'#ff9c28');shine(stage,k*59,23,20,47,'#ff264a');shine(stage,k*51,54,12,43,'#ff6e22');pool(stage,k*44,24,112,rose)}
 let ray=texture(128,256,(a,w,h)=>{let g=a.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffffff00');g.addColorStop(1,'#ffffffc0');a.fillStyle=g;a.beginPath();a.moveTo(0,0);a.lineTo(w,0);a.lineTo(68,h);a.lineTo(60,h);a.fill()});
 for(let i=0;i<6;i++){
  let b=group(stage,(i%2?1:-1)*(i<2?59:i<4?44:21),37,-6);
  let leaf=plate(b,ray,0,83,0,37,166,false,true,[honey,mint,rose][i>>1]);leaf.material.opacity=.68;beams.push(b)
 }
}
function house(b,k){
 let g=group(scene,b.x,0,b.y),outer=b.outer,r=b.w,f=[scarlet,'#0babb2','#c12b70','#773cd0'][b.i%4],h=outer?78+(b.i%3)*20:39+7*(k%3);
 new Model();box(0,1,0,r*2,2,r*2,'#21194e');box(0,2,0,r*2,1,r*2,'#f18959');
 box(0,h/2,0,1.64*r,h,1.48*r,outer?'#2b2051':'#812250');
 box(0,h,0,r*1.79,3,r*1.65,f);lit(0,h-2,0,r*1.77,1,r*1.6,honey);
 box(0,h+4,0,r*1.52,5,r*1.41,plum);box(0,h+7,0,r*1.61,1.6,r*1.49,honey);
 box(0,h+8,0,r*1.49,1,r*1.36,'#702448');
 for(let j=-3;j<=3;j++)box(0,h+9.1,j*r*.18,r*1.45,1,r*.134,j%2?'#ae2953':'#94244f');
 box(-.32*r,h+11,-.21*r,r*.58,6,r*.46,'#442052');disk(-.32*r,h+14.1,-.21*r,r*.16,.6,ink);
 for(let j=-3;j<=3;j++)box(-.32*r,h+14.5,-.21*r+j*1.5,r*.34,.64,.51,'#965073');
 for(let j of [-1,1]){lit(j*r*.75,h+9,0,1.3,1.8,r*1.38,f);box(j*r*.67,h+13,.61*r,1,11,1,honey);lantern(j*r*.67,h+20,.61*r,3.7)}
 for(let side=0;side<4;side++){
  let q=side*PI/2;
  function sideBox(x,y,d,w,s,l,col){lit(x*cos(q)+d*sin(q),y,d*cos(q)-x*sin(q),w,s,l,col,0,q)}
  let z=r*(side%2?.83:.75);
  for(let i=-3;i<=3;i++){
   let x=i*r*.197;
   sideBox(x,11,z,r*.164,14,1,i===0?'#441842':i%2?'#ffbf5c':'#ff8751');
   for(let j=28;j<h-5;j+=11)sideBox(x,j,z,r*.12,6,1,(i+j+k)%4===0?'#36234f':(j+i)%3===0?f:'#ffbc62')
  }
  for(let i=-5;i<=5;i++)sideBox(i*r*.14,21,z+2,r*.14,4,9,i%2?scarlet:'#ffdc93');
  for(let i of [-1,1]){
   let x=i*r*.66,d=z+6;lantern(x*cos(q)+d*sin(q),16,d*cos(q)-x*sin(q),3.1)
  }
 }
 if(!outer){
  for(let t of [-1,1]){let x=t*(r-4),z=r-5;
   box(x,9,z,2,16,2,'#6e2552');for(let j=0;j<3;j++)ball(x+sin(j*4)*5,16+j*4,z+cos(j*4)*2,7,j%2?'#fa4378':'#ff7675');
   for(let m=-2;m<=2;m++)ball(x+m*3,19+sin(m*4)*3,z+7,1,lemon)
  }
 }
 batch.bake(g);pool(g,0,r*.7,2.9*r,outer?'#ff733b':'#ff3968',.48);
 streets.push({b,g,h:h+11})
}
function station(p){
 let g=group(scene,p.x,0,p.y);new Model();
 let f=p.i>=8?honey:inks[p.i%6];
 for(let i=0;i<16;i++){
  let q=i*T/16;lit(41*cos(q),.9,41*sin(q),2.2,.8,8,f,0,-q)
 }
 disk(0,.34,0,36,.65,'#451850');disk(0,.75,0,31,.35,f);disk(0,1,0,28,.25,ink);
 for(let k=-3;k<=3;k++)lit(k*6,1.2,0,4,.35,12+22*abs(sin(k*4+1)),f)
 batch.bake(g);pool(g,0,0,104,f);g.light=ring3(g,43,2,lemon,1.45);g.star=group(g);new Model();pent(0,0,0,11,honey);pent(0,0,3,7,lemon);batch.bake(g.star);stations.push(g)
}
let builtMap=-1;
function placeDistrict(){
 if(builtMap===gig.id){if(streets[0].b!==blocks[1])streets.forEach((entry,i)=>entry.b=blocks[i+1]);return}
 if(builtMap>=0)pavement();
 builtMap=gig.id;
 streets.forEach((entry,i)=>{
  let b=blocks[i+1];entry.b=b;entry.g.visible=!!b;
  if(b)entry.g.position.set(b.x,0,b.y)
 });
 stations.forEach((g,i)=>g.position.set(spots[i].x,0,spots[i].y));
 roadLights.forEach((o,i)=>{
  let b=blocks[1+(i*7)%(blocks.length-1)];
  o.x=gig.id?b.x-Math.sign(b.x||1)*(b.w-4):o.ox;
  o.z=gig.id?b.y+b.h-3:o.oz;
  o.g.position.set(o.x,0,o.z)
 })
}
function buildCity(){
 pavement();makeLion();skyline();buildStage();maps[0].houses.forEach(([x,y],k)=>house({x,y,i:floor(k/3),w:k%3?49:34,outer:k%3!==0},k));spots.forEach(station);
 new Model();
 for(let k of [-1,1])for(let i of [-1,1])for(let j of [187,385,470]){
  let x=(j===187?60:132)*k,z=j*i,g=group(scene,x,0,z);new Model();
  box(0,21,0,1.3,42,1.3,ink);box(0,4,0,4,8,4,'#cb5835');box(-4*k,40,0,12,1.7,1.7,honey);
  lantern(-k*8,33,0,4.6);ball(0,43,0,2.7,lemon);batch.bake(g);
  shine(g,-k*8,33,3,28,'#ff5121');pool(g,-k*8,0,76,'#ff5f1f',.41);
  roadLights.push({g,x,z,ox:x,oz:z});
 }
 placeDistrict()
}
function animateCity(){
 placeDistrict();
 let king=teams.find(a=>a.boss);
 lion.visible=!!king&&started&&!celebrate;
 if(lion.visible){lion.position.set(king.x,1.3+abs(sin(time*6))*3,king.y);lion.rotation.z=sin(time*6)*.11;lion.rotation.y=clamp((me.x-king.x)*.006,-.95,.95)}
 roadTint.material.color.set(gig.color).lerp(color3(cream),.72);
 wheel.rotation.z=time*.13;
 for(let o of roadLights)o.g.visible=abs(o.x-lookX)<310&&abs(o.z-lookZ)<355;
 for(let i=0;i<beams.length;i++)beams[i].rotation.z=(i%2?-1:1)*(.42+.36*sin(time*1.25+i*1.2));
 for(let r of pulse)r.material.opacity=started?.54+.46*(1-beat)**2:.75+.24*sin(time*6);
 for(let {b,g,h} of streets){
  if(!b)continue;let x=b.x-me.x,z=b.y-me.y;
  g.visible=abs(x)<545+max(0,-z)*.43&&z<455;
  if(g.visible){let near=max(abs(x)-b.w-46,z-b.h-h*.92,-z-b.h);
   g.scale.y=mix(1,min(.37,20/h)+(1-min(.37,20/h))*smooth(clamp(near/54,0,1)),intro*(1-ending))}
 }
 stage.scale.y=mix(1,.16+.84*smooth(clamp((lookZ+120)/58,0,1)),intro*(1-ending));
 stations.forEach((g,i)=>{
  const p=spots[i];g.visible=!p.t&&abs(p.x-lookX)<490&&abs(p.y-lookZ)<650;
  if(g.visible){let hot=bonus(p)>(i<8?18+i*3:68);
   g.star.visible=hot||i>=8&&gig.id!==1;
   g.star.position.y=10+2*sin(time*5);g.star.rotation.y=time*2;g.star.rotation.x=-.52;
   g.light.material.color.set(hot?lemon:gig.color);g.light.material.opacity=hot?1:.56;
   g.light.scale.setScalar(1+(.5+sin(time*6)*.5)*(hot?.38:.1))}
 });
 beams.forEach((b,i)=>{if(i%2===0)b.children[0].material.color.set(gig.color)})
}
(function(){
'use strict';
const T=THREE,A=PArts,R=PanicRules,{group,mesh,ell,cyl,box,tex,line,hoop,star,batch}=A,{PI,cos,sin}=Math,tau=2*PI;
const $=id=>document.getElementById(id);
const gl=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1,.1,100);
let seed=37254;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
const sky=tex(1024,2048,(c,w,h)=>{
 const grad=c.createLinearGradient(0,0,0,1050);
 for(const [y,col] of [[0,'#293ac3'],[.21,'#7052ef'],[.43,'#e18cff'],[.59,'#ff9da5'],[.75,'#ffe19c'],[1,'#ffd6e2']])grad.addColorStop(y,col);
 c.fillStyle=grad;c.fillRect(0,0,w,h);
 const sun=c.createRadialGradient(765,565,20,765,565,321);sun.addColorStop(0,'#fff4c1');sun.addColorStop(.24,'#ffaf83');sun.addColorStop(1,'#ffa37000');
 c.fillStyle=sun;c.fillRect(0,0,w,h);c.fillStyle='#fff2bf';c.beginPath();c.arc(765,565,72,0,tau);c.fill();
 for(let i=0;i<230;i++){
  let x=rand()*w,y=rand()*552,r=rand()*2.25;
  c.fillStyle='rgba(255,255,230,'+(.12+rand()*.78)+')';c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  if(i%11===0){c.fillRect(x-7,y-1,14,2);c.fillRect(x-1,y-7,2,14)}
 }
 for(let j=0;j<3;j++){
  let x=-11;while(x<w){
   const ww=20+rand()*83,y=540+j*119+rand()*210;
   c.fillStyle=['#dd80c9','#9859c9','#5038ab'][j];c.fillRect(x,y,ww,h);
   if(rand()>.44){c.fillRect(x+ww*.18,y-24,ww*.5,25);c.fillRect(x+ww*.5,y-91,3,70)}
   c.fillStyle=['#fff8bf66','#ff97d677','#5cfffaaa'][j];
   for(let k=0;k<6;k++)c.fillRect(x+7,y+9+k*16,ww*.74,6);
   x+=ww+rand()*6;
  }
 }
});
scene.background=sky;
const amb=new T.HemisphereLight(0xfff4fc,0xe1bdff,.69);scene.add(amb);
const sun=new T.DirectionalLight(0xfff2d4,.57);sun.position.set(-5,9,7);scene.add(sun);
const rim=new T.DirectionalLight(0xffbbd6,.34);rim.position.set(3,4,-6);scene.add(rim);
const stage=group(scene),white=0xfffbf3,navy=0x372368,pink=0xff438b,gold=0xffcc44,mint=0x45fff0;
const shadowMap=tex(128,128,c=>{
 let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#321863bb');g.addColorStop(.52,'#3516736b');g.addColorStop(1,'#34168400');
 c.fillStyle=g;c.fillRect(0,0,128,128)
});
function decal(p,x,z,y,w,d,map,opacity=1){
 const m=mesh(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity}),x,y,z);m.rotation.x=-PI/2;return m
}
function glow(g,x,y,z,sz,color='#ffe97b'){
 let map=glows.get(color);if(!map){map=tex(64,64,c=>{const b=c.createRadialGradient(32,32,0,32,32,32);b.addColorStop(0,color);b.addColorStop(.38,color+'70');b.addColorStop(1,color+'00');c.fillStyle=b;c.fillRect(0,0,64,64)});glows.set(color,map)}
 const l=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));l.position.set(x,y,z);l.scale.setScalar(sz);g.add(l);return l
}
const glows=new Map();
// skyline, water and pool deck
for(let j=0;j<39;j++){
 let x=j*1.15-22,z=-11-rand()*8,y=rand()*3.2-1.7,d=.9+rand(),w=.8+rand();
 const cc=[0x9661d4,0x7455c9,0x6740bc,0xba66c9,0x6552c5][j%5];
 box(stage,cc,x,y-4,z,w,8,d);
 box(stage,j%2?0xf594ff:0xffcd93,x,y,z,w+.04,.045,d+.04,true);
 if(j%3===1){box(stage,cc,x,y+.206,z,w*.66,.42,d*.69);cyl(stage,navy,x,y+.74,z,.036,.75);ell(stage,gold,x,y+1.1,z,.066,.066,.066,true)}
 for(let b=0;b<4;b++)for(let k=0;k<3;k++)if(rand()<.6)box(stage,rand()<.5?0xffb5e6:0x8ee4ff,x+(k-1)*.28*w,y-.25-b*.35,z+d/2+.02,w*.14,.125,.04,true)
}
box(stage,0x18abdf,0,-.59,0,30,.25,17);
for(let k=0;k<218;k++){
 let x=rand()*25-12.5,z=rand()*15-7.5;
 box(stage,k%3?0x83f9ff:0x51d5fc,x,-.455,z,rand()*.64+.08,.012,.028+rand()*.04,true)
}
box(stage,0xe293fa,0,-.47,-7.73,30,.58,1.35);
box(stage,0xffeed9,0,-.185,-7.73,30,.042,1.41);
for(let j=-14;j<=14;j++){
 cyl(stage,navy,j,-.04,-8,.044,1.41);
 if(j%3===0)ell(stage,0xfff9c5,j,.686,-8,.124,.124,.124,true)
}
for(let y of [.1,.58])box(stage,y>.3?0xffecbc:0xb781ef,0,y,-8,29,.048,.048,true);
// Ripples, reflections and two striped floats along the near edge
for(let a of [-1,1]){
 const g=group(stage,2.88*a,-.239,4.39);
 g.rotation.x=-PI/2+.08;g.rotation.z=a*.42;
 hoop(g,a===1?0xfc3b90:0xff9535,0,0,0,.61,.22);
 for(let j=0;j<5;j++)mesh(g,new T.TorusGeometry(.61,.225,10,7,.42),white,0,0,0).rotation.z=j*PI*.4;
 for(let k=0;k<8;k++){
  let z=4.2+rand()*3.4,x=(.37+rand()*3.99)*a;
  box(stage,0x94eeff,x,-.447,z,.12+rand()*.56,.01,.035,true)
 }
}
const base=group(stage);
cyl(base,0x652cb1,0,-.316,0,4.86,.56,4.68,72);
cyl(base,0xff4293,0,-.248,0,4.875,.115,4.81,72,true);
cyl(base,0xfffdec,0,-.086,0,4.89,.079,4.89,72,true);
cyl(base,0xf8d4ff,0,-.03,0,4.76,.052,4.76,72);
const plate=tex(1536,1536,(c,w,h)=>{
 const tile=128;
 for(let y=0;y<12;y++)for(let x=0;x<12;x++){
  let q=c.createLinearGradient(x*tile,y*tile,(x+1)*tile,(y+1)*tile);
  q.addColorStop(0,['#e0c6ff','#c6c2ff','#ccddff','#eedaff','#ffcee8','#c2cafa'][(x*3+y+Math.floor(rand()*3))%6]);q.addColorStop(1,'#b69afa');
  c.fillStyle=q;c.fillRect(x*tile,y*tile,tile,tile);c.fillStyle='#ffffff6e';c.fillRect(x*tile,y*tile,tile,4);c.fillRect(x*tile,y*tile,4,tile)
 }
 c.save();c.translate(w/2,h/2);
 for(let [r,col,b] of [[713,'#9865ea',96],[722,'#6341d8',68],[753,'#ff9ced',11],[673,'#ffffff',9],[596,'#ffffff55',5],[427,'#ffffff66',4]]){
  c.strokeStyle=col;c.lineWidth=b;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
 }
 for(let j=0;j<56;j++){
  c.rotate(tau/56);c.fillStyle=j%4<2?'#61f7ff':'#ff8acc';
  c.beginPath();c.roundRect(-30,695,60,27,9);c.fill();
  c.fillStyle='#fff';c.fillRect(-24,703,48,6)
 }
 c.restore();c.globalCompositeOperation='destination-in';c.beginPath();c.arc(768,768,768,0,tau);c.fill()
});
decal(base,0,0,.002,9.56,9.56,plate);
base.scale.z=.828;
for(let a of [-1,1]){
 for(let j=0;j<3;j++){
  let r=hoop(stage,[0xff487e,0xffc935,0x9857e9][j],a*(3.52+j*1.37),-.305,-4.6-j*.22,.58,.183);r.rotation.x=-PI/2;
  for(let k=0;k<4;k++){let angle=k*PI/2+.37;
   const band=mesh(stage,new T.TorusGeometry(.58,.19,9,5,.34),white,r.position.x,-.305,r.position.z);
   band.rotation.set(-PI/2,0,angle)}
 }
 for(let k=0;k<3;k++){
  const x=a*(4.69+k*2.67),z=-5.59+(k%2)*1.81,g=group(stage,x,0,z),height=3.5+rand()*1.34;
  cyl(g,0xde6c88,0,-.22,0,.66,.69,.41,12);cyl(g,white,0,.128,0,.69,.176,.71,12);
  for(let j=0;j<10;j++){
   const u=j*.1;const o=cyl(g,j%2?0xc06363:0xa7504e,a*u*u*.78,height*u,0,.136,height/10+.092,.204);
   o.rotation.z=-a*u*.38
  }
  for(let j=0;j<10;j++){
   const palm=group(g,a*.76,height-.18,0);palm.rotation.y=j*2.4;
   palm.rotation.x=rand()*.5-.26;
   const l=1.53+rand()*.68;
   for(let n=0;n<5;n++){
    const f=(n+.5)/5,fr=box(palm,[0x08a7a3,0x0cd69e,0x58e480,0x00bea1][j%4],0,(f-f*f*1.54)*l,l*f,(.18+.42*sin(f*PI))*(1.19-f*.32),.094,l*.28);
    fr.rotation.x=Math.atan(3.08*f-1)
   }
  }
  for(let j=0;j<3;j++)ell(g,0xff803b,a*.7+sin(2*j)*.221,height-.45+rand()*.23,cos(j*2)*.21,.173)
 }
 const bs=group(stage,a*3.54,0,-3.48);
 for(let j=0;j<5;j++){
  const x=a*[0,.4,.77,-.22,.33][j],y=[1.28,2.05,1.36,2.37,2.88][j],z=j%2*.2;
  line(bs,0xffcfdf,[.06,-.4,0],[x,y,z],.008);
  const col=[pink,0x9753e9,mint,0xff6289,gold][j];ell(bs,col,x,y,z,.343,.426,.343);
  cyl(bs,col,x,y-.426,z,.021,.084,.065);ell(bs,white,x-.112,y+.18,z+.275,.059,.086,.035,true)
 }
 const disk=group(stage,a*3.04,.15,-2.63);disk.rotation.y=-a*.33;
 box(disk,navy,0,.374,0,.696,1.014,.58);
 for(let y of [.15,.606]){cyl(disk,0x1e1641,0,y,.304,.215,.049).rotation.x=PI/2;hoop(disk,y>.3?mint:pink,0,y,.338,.179,.025,true);ell(disk,0x7845ba,0,y,.323,.093)}
}
for(let side of [-1,1]){
 const y=x=>2.57+.092*x*x, f=x=>-5.93+(x-3)*.28;
 for(let j=0;j<12;j++){
  const x=1.4+j*.53;
  line(stage,navy,[side*x,y(x),f(x)],[side*(x+.53),y(x+.53),f(x+.53)],.018);
  cyl(stage,navy,side*x,y(x)-.079,f(x),.037,.185);
  ell(stage,j%3?0xfff69c:0xfffdef,side*x,y(x)-.19,f(x),.094,.116,.094,true);
  if(j<8)glow(stage,side*x,y(x)-.19,f(x),.66)
 }
}
function sign(){
 const map=tex(768,320,(c,w,h)=>{
  c.translate(384,204);c.transform(1,0,-.098,1,0,0);
  c.font='1000 185px Arial Black, Arial';c.textAlign='center';c.lineJoin='round';
  c.shadowColor='#ff3690';c.shadowBlur=35;c.lineWidth=40;c.strokeStyle='#9c286d';c.strokeText('TOUR',0,11);
  c.strokeStyle='#fc408e';c.lineWidth=22;c.strokeText('TOUR',0,0);c.shadowBlur=0;
  c.fillStyle='#fff1a0';c.fillText('TOUR',0,0);c.lineWidth=5;c.strokeStyle='#fff';c.strokeText('TOUR',0,0);
  c.font='bold 33px Arial';c.fillStyle='white';c.shadowColor='#77237e';c.shadowBlur=5;c.fillText('★   F L A S H    C L U B   ★',0,67)
 });
 mesh(stage,new T.PlaneGeometry(4.82,2.01),new T.MeshBasicMaterial({map,transparent:true}),0,1.87,-6.47);
 for(let a of [-1,1]){cyl(stage,0x92287c,a*1.25,.62,-6.49,.046,1.55);star(stage,gold,a*2.06,2.05,-6.47,.252,true).rotation.z=-a*.27}
}
sign();batch(stage);
const stageSets=TourSets(scene,stage,sky);
const placard=group(scene);
const customName=tex(720,140,(c,w,h)=>{c.font='1000 italic 92px Arial';c.fillStyle='#ffed55';c.textAlign='center';c.fillText('★ SUPERSTAR ★',360,107,696)});
mesh(placard,new T.PlaneGeometry(3.98,.772),new T.MeshBasicMaterial({map:customName,transparent:true}),0,3.64,-6.64);

const people=A.colors.map((_,i)=>A.model(scene,i));
const shadows=people.map(()=>decal(scene,0,0,.021,1.68,1.03,shadowMap,.84));
const target=group(scene);
for(let [r,w,c] of [[.87,.087,0xffae14],[.87,.046,0xfffeaf],[.705,.018,0xffffff]]){
 hoop(target,c,0,.026,0,r,w,true).rotation.x=PI/2
}
const glitter=[];
for(let i=0;i<4;i++){let s=star(target,0xffee77,0,0,0,.125,true);glitter.push(s)}

const badges=people.map((_,i)=>{let m=hoop(scene,white,0,.037,0,.568,.042,true);m.rotation.x=PI/2;return m});
const floating=group(scene);
for(let i=0;i<105;i++){
 let o=box(floating,[gold,white,mint,0xff528e,0x9c65fb][i%5],rand()*16-8,rand()*10,-4.2-rand()*4,.066,.124,.022,true);
 o.rotation.set(i*31,i*7,i*17);
}
batch(floating);
let particles=[];
const sparks=Array.from({length:130},(_,j)=>{
 let m= j%4?box(scene,[gold,white,mint,pink][j%4],0,0,0,.056,.14,.028,true):star(scene,0xffe976,0,0,0,.091,true);m.visible=false;m.initialScale=m.scale.clone();return m
});
let seq=0;
function burst(x,y,z,n=17,v=4){
 for(let i=0;i<n;i++){
  const o=sparks[seq++%sparks.length];o.visible=true;o.position.set(x,y,z);
  const a=rand()*tau,k=(.5+rand()*.55)*v;
  o.userData={x:k*sin(a),z:k*cos(a),y:v*(.32+rand()),life:.38+rand()*.46}
 }
}
const fireworks3D=[];
for(let j=0;j<4;j++){
 const g=group(scene);g.position.set(j%2===0?-3.56:3.56,2.15+(j>>1)*.98,-5.2);
 for(let k=0;k<42;k++){
  const a=k*2.4,r=1.12*(.49+rand()*.5);
  const col=[0xfffa95,0xfff5fb,0x66faff,0xffe379][k%4];
  box(g,col,r*sin(a),r*cos(a),0,.034,.145,.033,true).rotation.z=-a;
  ell(g,col,1.14*r*sin(a),1.14*r*cos(a),0,.032,.032,.032,true)
 }
 batch(g);fireworks3D.push(g)
}
const fx=$('skyfx'),pen=fx.getContext('2d');
function fireworks(t,show){
 pen.clearRect(0,0,fx.width,fx.height);
 for(let j=0;j<4;j++){
  const f=(t*.46+j*.5)%1;if(f>.82)continue;
  const x=[.13,.88,.28,.71][j]*fx.width,y=[.14,.27,.19,.115][j]*fx.height;
  pen.globalAlpha=Math.sin(Math.sqrt(f/.82)*PI)*(show?.92:.64);pen.lineWidth=2.54;
  for(let l=0;l<44;l++){
   const a=l*2.4,r=(l%3===0?.55:1)*Math.pow(f,.48)*fx.width*(.14+j*.027);
   pen.strokeStyle=['#ffef86','#ffe6ff','#a6ffff','#fff2bd'][(l+j)%4];pen.beginPath();
   pen.moveTo(x+cos(a)*r*.8,y+sin(a)*r*.8+f*f*87);pen.lineTo(x+cos(a)*r,y+sin(a)*r+f*f*95);pen.stroke();
  }
 }
 pen.globalAlpha=1
}
let W,H,ratio,dt=.016;
function resize(){
 W=$('game').clientWidth;H=$('game').clientHeight;ratio=Math.min(devicePixelRatio||1.5,2,1080/W);
 gl.setPixelRatio(ratio);gl.setSize(W,H,false);cam.aspect=W/H;fx.width=800;fx.height=Math.floor(800*H/W);
}
function configure(c,special=false){
 cam.fov=Math.atan(c.w*H/(W*2*c.d))*360/PI;
 cam.position.set(c.x+c.b*c.d*c.cp,c.y+c.d*c.sp,c.z+c.c*c.d*c.cp);
 cam.lookAt(c.x,c.y,c.z);cam.updateProjectionMatrix()
}
const trails=people.map(()=>({at:0,pool:Array.from({length:7},(_,k)=>{const o=star(scene,k%2?0xffe64f:0xfffbde,0,0,0,.1,true);o.visible=false;return o})}));
function trail(p,i,t,show,taking){
 const e=trails[i],on=!show&&p.look>=7&&!!(p.dress&(1<<20));
 if(on&&!taking&&t>e.at&&Math.hypot(p.vx,p.vz)>1.61){
  const o=e.pool.shift();e.pool.push(o);o.userData.life=t+.58;e.at=t+.072;
  o.position.set(p.x+.26*sin(t*32),p.y+.26+.19*cos(t*18),p.z)
 }
 for(const star of e.pool){
  if(!on)star.userData.life=0;
  const a=(star.userData.life-t)/.58;
  star.visible=on&&a>0&&a<=1&&!taking;
  if(star.visible){star.scale.setScalar(.143*a);star.rotation.z=t*5.6;star.rotation.y=cam.rotation.y}
 }
}
const spots=[[0,1.95],[-1.25,.83],[1.21,.7],[2.25,-.75],[-2.23,-.5],[.69,-1.12]];
let titleActors=R.start().players.map((p,i)=>({...p,x:spots[i][0],z:spots[i][1]}));
function paint(s,t,delta,mode,me,taking=false){
 const show=mode==='home';let c=R.camera(s);
 if(show){
  const p=.266,a=sin(t*.53)*.031; c={x:0,y:1.27,z:.6,a,p,d:7.6,w:6.13,c:cos(a),b:sin(a),cp:cos(p),sp:sin(p)}
 }
 configure(c);
 stageSets(s,show,t);placard.visible=(s.players[me].look||0)>=6&&!!(s.players[me].dress&(1<<19))&&(!show&&R.venue(s)===0);
 const finale=!show&&(R.lens(s)===4||R.venue(s)===7);
 for(let j=0;j<4;j++){
  const fw=fireworks3D[j];fw.visible=finale;
  if(finale){
   const f=(t*.88+j*.29)%1;fw.scale.setScalar(taking?(j<2?1.19:.8):Math.pow(f,.54)*1.47);
   fw.rotation.z=t*.18;fw.position.x=(j%2===0?-1:1)*(j<2?3.24:1.83)+c.x;
   fw.position.y=(j<2?2.05:3.15)-(taking?0:f*f*.41)
  }
 }
 target.visible=!show&&!taking;
 target.position.set(c.x,0,c.z);
 target.scale.setScalar(1+.055*sin(t*5));
 for(let j=0;j<glitter.length;j++){
  const a=t*1.3+j*PI/2;glitter[j].position.set(cos(a)*.95,.22+.11*sin(t*4+j),sin(a)*.95);glitter[j].rotation.z=a
 }
 floating.position.set(.47*sin(t),-(t*.79)%4,0);floating.rotation.y=.02*sin(t*.7);
 // Reserve human colours first. A bot switches palette if the player would blend in.
 const base=[0,1,4,7,3,5],human=show?[s.players[me]]:s.players;
 let dyes=0;
 for(const p of human)if(Number.isInteger(p.dress))dyes|=1<<((p.dress>>9)&7);
 let taken=dyes;for(const n of base)taken|=1<<n;
 for(let i=0;i<6;i++){
  const p=show?titleActors[i]:s.players[i];
  if(show){p.look=i===0?s.players[me].look||0:0;p.dress=i===0?s.players[me].dress:null}
  const code=p.dress??null;
  let dye=-1;
  if(code===null&&(dyes&(1<<base[i]))){
   dye=[2,6,0,4,3,5,7,1].find(n=>!(taken&(1<<n)))??[2,6,0,4,3,5,7,1].find(n=>!(dyes&(1<<n)))??-1;
   if(dye>=0)taken|=1<<dye
  }
  if(people[i].code!==code||people[i].dye!==dye){
    people[i].dispose();people[i]=A.model(scene,i,code,dye)
  }
  p.intro=!show&&s.phase==='go'&&s.left>R.duration[R.lens(s)]-1.47;
  trail(p,i,t,show,taking);
  people[i].move(p,c,t,show,s.left<1.15||s.phase!=='go',taking);
  shadows[i].position.set(p.x+.05,.026,p.z+.056);shadows[i].scale.setScalar(1+.28*p.y);shadows[i].material.opacity=.96/(1+p.y);
  const ring=badges[i];ring.visible=!show&&!taking&&i===me;
  ring.position.set(p.x,.048,p.z);ring.material.color.setHex(p.combo>=5?0xffd132:0x00fff7)
 }
 for(const o of sparks)if(o.visible){
  if(show){o.visible=false;continue}
  const d=o.userData;d.life-=delta;if(d.life<=0){o.visible=false;continue}
  d.y-=12*delta;o.position.x+=d.x*delta;o.position.z+=d.z*delta;o.position.y+=d.y*delta;
  o.rotation.z+=delta*7;o.rotation.x+=delta*4;o.scale.copy(o.initialScale).multiplyScalar(Math.min(1,d.life*5))
 }
 gl.render(scene,cam);fireworks(t,show||finale);
 return c
}
function capture(s,t,me){
 gl.setDrawingBufferSize(W,H,1152/W);paint(s,t,0,'play',me,true);
 const a=document.createElement('canvas');a.width=1080;a.height=810;
 const d=a.getContext('2d');for(let v of [gl.domElement,fx]){
  let w=v.width*.94,h=w*.75;d.drawImage(v,(v.width-w)/2,(v.height-h)/2,w,h,0,0,a.width,a.height)
 }
 const data=a.toDataURL('image/jpeg',.95);gl.setDrawingBufferSize(W,H,ratio);paint(s,t,0,'play',me,true);return data
}
resize();new ResizeObserver(resize).observe($('game'));
window.PScene={paint,capture,burst,resize,colour:i=>people[i].coat,get stats(){return gl.info.render}}
})();

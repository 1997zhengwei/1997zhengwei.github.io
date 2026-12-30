// Atmospheric strata. Distant disks are painted once in local spherical coordinates.
// The camera follows the player between platforms; foreground objects live in Three.js.
(function(){
'use strict';
const {sin,cos,PI,max,min}=Math,tau=2*PI, sat=x=>max(0,min(1,x)),ease=x=>sat(x)**2*(3-2*sat(x));
const mix=(a,b,u)=>a+(b-a)*sat(u);
const board=document.getElementById('sky'),pen=board.getContext('2d',{alpha:false,willReadFrequently:true});
let seed=7613;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
const canvas=(w,h)=>{let a=document.createElement('canvas');a.width=w;a.height=h;return a};
function oval(c,x,y,rx,ry,col,a=0){c.beginPath();c.ellipse(x,y,rx,ry,a,0,tau);c.fillStyle=col;c.fill()}
function halo(c,x,y,r,col){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function stroke(c,x,y,a,b,r,col,start=0,end=tau){c.strokeStyle=col;c.lineWidth=r;c.beginPath();c.ellipse(x,y,a,b,0,start,end);c.stroke()}
const diskColors=[
 ['#fffbd1','#c4d3f0','#4750a6'],['#fff276','#fb602e','#882456'],['#fffcd0','#ffc95d','#b74a87'],
 ['#78ffff','#a744fb','#361782'],['#fff9b2','#ff87bf','#a72e9c'],['#fadfff','#7a4ffd','#180f57'],['#97ffff','#089cdf','#182892']
];
// Keep planet textures on the normal canvas path while frames are fast.
// Under sustained load, copy each visible planet to a CPU-backed canvas once
// to avoid reading a GPU texture back for every frame on software renderers.
const disks=new Map();
let cpu=false;
function globe(i){
 const saved=disks.get(i);
 if(saved&&saved.cpu===cpu)return saved.image;
 const a=canvas(860,860),c=a.getContext('2d',{willReadFrequently:cpu}),cols=diskColors[i];
 disks.set(i,{image:a,cpu});
 if(saved){c.drawImage(saved.image,0,0);return a}
c.translate(430,430);c.scale(398,398);
 c.lineCap='round';c.save();c.beginPath();c.arc(0,0,1,0,tau);c.clip();
 const bg=c.createRadialGradient(-.42,-.62,.03,-.24,-.32,1.39);
 cols.forEach((h,n)=>bg.addColorStop([0,.56,1][n],h));c.fillStyle=bg;c.fillRect(-1,-1,2,2);
 if(i===6){
  function land(points,dy,h){
   c.beginPath();let k=0;for(let [x,y] of points)c[k++?'lineTo':'moveTo'](x,y+dy);
   c.closePath();c.fillStyle=h;c.fill()
  }
  for(const pts of [
  [[-.93,-.48],[-.78,-.76],[-.49,-.65],[-.38,-.84],[-.17,-.67],[-.19,-.48],[-.37,-.39],[-.32,-.28],[-.45,-.06],[-.23,.11],[-.53,-.02],[-.63,-.29]],
  [[-.31,.02],[.01,.12],[.13,.27],[-.09,.59],[-.19,.93],[-.28,.58],[-.41,.28]],
  [[.12,-.55],[.3,-.84],[.66,-.84],[1,-.48],[.7,-.21],[.58,-.3],[.36,-.14],[.62,-.01],[.27,.57],[.09,.17],[.26,-.19],[.01,-.27]],
  [[.63,.51],[.89,.23],[.93,.46],[.73,.62]]]){
    land(pts,.025,'#028ccc');land(pts,0,'#50dfad');land(pts,-.15,'#b1ef95')
  }
  for(let j=0;j<165;j++){
   const x=rnd()*2-1,y=rnd()*2-1;
   oval(c,x,y,.014+rnd()*.123,.005+rnd()*.02,'#ffffffb5',.22*sin(y*7+x))
  }
  for(let j=0;j<14;j++)stroke(c,.41,.33,.03+j*.02,.014+j*.009,.015,'#ffffffba',j*.152,j*.15+2.57)
 }else if(i===0||i===1){
  for(let n=0;n<39;n++){
   const x=rnd()*2-1,y=rnd()*2-1,r=(.027+(.13*rnd()**2)),v=r*(1-.31*Math.hypot(x,y));
   oval(c,x+.006,y+.02,r,v,'#ffffda93',x*y);oval(c,x,y,r,v,i?'#bd343a68':'#5167b859',x*y);oval(c,x+.004,y+.014,r*.84,v*.69,i?'#e35941a1':'#6578b142',x*y)
  }
  if(i===1)for(let j=0;j<18;j++)oval(c,rnd()*1.8-.9,rnd()*1.6-.8,rnd()*.28,.025,'#ffbb507a',-.29)
 }else if(i===3||i===2){
  c.rotate(i===2?-.24:.32);
  for(let j=0;j<50;j++){let y=rnd()*2-1;stroke(c,0,y-3.1,3.3,3.1,.004+rnd()**4*.076,j%2?'#ffffff50':i===2?'#d3424629':'#390b984f',.38,2.67)}
  if(i===3)for(let j=0;j<14;j++)stroke(c,0,0,.13+j*.073,1.06,.006,'#47f9ff84')
 }else if(i===4){
  for(let j=0;j<190;j++)oval(c,rnd()*2-1,rnd()*2-1,.043,.013,['#ffffff','#ff2b79','#f6f947','#3fffea','#9f59ff'][j%5],rnd()*PI)
 }
 const rim=c.createRadialGradient(0,0,.57,0,0,1);rim.addColorStop(0,'#ffffff00');rim.addColorStop(.73,'#484aaa22');rim.addColorStop(1,'#cfeeffac');c.fillStyle=rim;c.fillRect(-1,-1,2,2);
 c.restore();stroke(c,0,0,1,1,.012,'#f1ffffc4');
 if(i===4){c.globalCompositeOperation='destination-out';oval(c,0,0,.345,.345,'black');c.globalCompositeOperation='source-over';stroke(c,0,0,.345,.345,.043,'#bc447b')}
 return a
}
function planet(c,id,x,y,r,t,glow=true){
 c.save();c.translate(x,y);
 if(glow)halo(c,0,0,r*1.61,id===1?'#ff914bbb':id===5?'#db6dffc4':'#4adaff9a');
 if(id===2||id===5){
  c.rotate(id===2?-.29:-.22);
  const bands=(front)=>{for(let j=0;j<12;j++){
   const rad=(id===2?1.17:1.04)+.062*j;
   stroke(c,0,0,r*rad,r*rad*.246,r*(j%3===1?.042:.021),(id===2?['#ffedce','#f1a957','#ffcd87','#ffb6c7']:['#fee7aa','#fea9fb','#ce8cff','#6c7dff'])[j%4],front?0:PI,front?PI:tau)
  }};
  bands(false);
  if(id===5){
   halo(c,0,0,1.36*r,'#ffce79');oval(c,0,0,r*.98,r*.98,'#100828');
   stroke(c,0,0,.997*r,.997*r,r*.063,'#ffdd94');stroke(c,0,0,.893*r,.893*r,r*.016,'#ff6989');
   for(let j=0;j<6;j++)stroke(c,0,0,(1.04+j*.042)*r,(1.04+j*.042)*r,r*.023,'#ff87c1aa',j+t*.36,j+t*.36+1.28)
  }else{c.rotate(.29);c.drawImage(globe(id),-r*1.08,-r*1.08,r*2.16,r*2.16);c.rotate(-.29)}
  bands(true);
 }else{
  c.rotate(.05*sin(t*.13));c.drawImage(globe(id),-1.08*r,-1.08*r,r*2.16,r*2.16)
 }
 c.restore()
}
const frames=[
 ['#147af0','#3ccaff','#fffbc3','#19bce8'],['#0057d5','#24c8ff','#dffffb','#64caff'],
 ['#0b2278','#5074ef','#ffa781','#ffede1'],['#090e4b','#332987','#f38c99','#5676e9'],
 ['#080a33','#242480','#5759d2','#8a66ed'],['#040824','#332276','#8853cf','#4b6fca'],
 ['#21103e','#88347b','#fa7756','#ffbe60'],['#090f50','#204c9d','#43d5d3','#bcf7ed'],
 ['#1b073d','#6725bf','#fb56c3','#4010a9'],['#4b188f','#d451c0','#ffafba','#70c3fc'],
 ['#080729','#391273','#6132b1','#150d53']
];
function lerpColor(a,b,u){
 return 'rgb('+[1,3,5].map(i=>Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),u))).join(',')+')'
}
const dots=Array.from({length:355},()=>[rnd(),rnd(),rnd(),rnd()]);
const clouds=Array.from({length:48},()=>[rnd(),rnd(),rnd()]);
const ends=[0,1.38,2.25,3.22,4.11,5];
function altitude(v,f,party){
 if(!v)return 0;
 let c=v.cfg,u=c.endless?(v.round%5+(v.phase==='fly'?ease((f-.73)/2.52):0))/5:
  (c.idx%5+sat((v.board?v.board.from+v.board.gain*ease((f-.75)/2.46):v.distance)/c.goal))/5;
 if(party)u=1;
 if(c.world===0){let i=min(4,Math.floor(u*5));return mix(ends[i],ends[i+1],u*5-i)}
 return c.world*5+u*5
}
let last=-1,alt=-1,theme=-1,show=-1;
function invalidate(){last=-1;alt=-1}
function paint(t,h,world,velocity,happy,quality=0){
 // Reuse only the far backdrop when the GPU is under load. The flight, people,
 // event props and camera stay live even on the lowest setting.
 if(theme===world&&show===happy&&last>=0&&t>=last){
  const still=alt===h&&!velocity;
  if(still&&(quality>=3||t-last<(quality?.124:.049)))return;
  if(!still&&quality>=2&&Math.abs(alt-h)<.055&&t-last<(quality>=3?.089:.049))return
 }
 if(quality>=2)cpu=true;else if(!quality)cpu=false;
 last=t;alt=h;theme=world;show=happy;
 const w=board.width,H=board.height,ratio=H/w,c=pen;
 c.setTransform(w,0,0,w,0,0);
 const phase=world?max(0,h-5*world):h;
 const lo=world?4+world:Math.min(4,Math.floor(h)),hi=lo+1;
 const u=world?ease(phase*.58):h-lo;
 const g=c.createLinearGradient(0,0,0,ratio);
 for(let j=0;j<4;j++)g.addColorStop([0,.33,.59,1][j],lerpColor(frames[lo][j],frames[hi][j],u));
 c.fillStyle=g;c.fillRect(0,0,1,ratio);
 const stars=ease((h-1.15)*.76);
 if(stars){
  c.globalAlpha=stars*.53;
  for(let j=0;j<14;j+=quality>=3?3:1)halo(c,.52+.46*sin(1.5*j+.1*t),ratio*(j*.074),.41,j%2?'#42b5ff45':'#d361ff40');
  for(let [a,b,r,d] of dots){
   const x=(a+t*.0012*d)%1,y=(b+.11*d*h)%1*ratio,size=.0007+r*r*.0025;
   c.globalAlpha=stars*(.57+.37*sin(a*53+2*t));c.fillStyle=d<.68?'#d0fbff':'#fff6ce';
   c.fillRect(x,y,size,size+.034*velocity*d);
   if(r>.93){c.fillRect(x-size*1.74,y,size*4,.0016);c.fillRect(x,y-2*size,.0016,5*size)}
  }
  c.globalAlpha=1
 }
 if(h<2.61){
  c.globalAlpha=1-ease(h-1.65);
  let y=ratio*(.342+.053*sin(h*2.58));halo(c,.206,y,.32,'#fffaa3bd');oval(c,.206,y,.074,.074,'#fffde3');c.globalAlpha=1
 }
 if(h>.16&&h<2.89){
  c.globalAlpha=ease((h-.16)*3.35)*(1-ease(h-1.89));
  for(let j=0;j<clouds.length;j++){
   let [x,y,r]=clouds[j];let top=(.55+.18*y+.18*sin(x*6+h)*.12+.082*h)*ratio;
   oval(c,(x*1.38+t*.006)%1.38-.19,top,.22+r*.1,.06+r*.084,j%3?(h>1.58?'#ffdabb':'#e6f7ff'):'#dce9fe')
  }
  c.globalAlpha=1
 }
 if(h>=1.7){
  const world0=!world,fade=ease((h-1.7)*1.53),far=ease((h-2.4)/2.58);
  c.globalAlpha=world0?fade:1-ease(phase*.67);
  const r=world0?mix(1.58,.295,far):.295;
  let x=world0?mix(.43,.03,far):.03;
  const y=ratio*(.524+far*.03)+r+(world?phase*.39:0);
  if(c.globalAlpha>.005){
   halo(c,x,y-r,.87,'#2bceffb5');stroke(c,x,y,r+.005,r+.005,.022,'#4bbdff');stroke(c,x,y,r+.006,r+.006,.009,'#fffcce');planet(c,6,x,y,r,t,false)
  }
  c.globalAlpha=1
 }
 if(h>2.2){
  const u=world?phase/5:sat((h-2.4)/2.6);
  if(world&&phase<2.2){
   const k=ease(phase/2.2);
   planet(c,world-1,.815+.18*k,.343*ratio+.72*k,.196*(1-.81*k),t)
  }
  c.globalAlpha=world?ease(phase*1.21):ease((h-2.2)*1.36);
  const x=world?.146+.669*ease(u):.748+.045*u;
  const size=world===2||world===5?.152:.196;
  planet(c,world,x,ratio*(.339+.032*sin(u*PI)),(.072+u**1.47*(size-.072))*(happy?1.08:1),t);
  c.globalAlpha=1;
  if(world>0&&phase>1){
   const a=ease((phase-1)/2);c.globalAlpha=.84*a;
   planet(c,6,.033,.722*ratio,.188*a,t);c.globalAlpha=1
  }
 }
 if(world&&!happy){
  const p=ease(phase*.77);
  c.globalAlpha=p;
  if(world===1){
   // Angular ridges, lava fissures and a thin red atmosphere.
   for(let l=0;l<3;l++){
    let y=ratio*(.57+l*.069+.032*cos(phase*4));
    c.fillStyle=['#d45465','#943a6a','#522469'][l];c.beginPath();c.moveTo(-.2,ratio);
    for(let j=-3;j<=21;j++){
     let x=j*.067+(l+1)*.06*sin(phase+.11*t);
     const peak=.046*sin(2.4*j+l*5)+.049*cos(j*9.3-l);
     c.lineTo(x,y+peak);c.lineTo(x+.026,y+peak-.006)
    }c.lineTo(1.2,ratio);c.fill()
   }
   for(let j=0;j<20;j++)oval(c,(j*.748+t*.012)%1,ratio*(.72+(j%7)*.046),.018+.016*(j%3),.002,'#ff905d')
  }else if(world===2){
   c.save();c.translate(.53,ratio*(.53-.032*sin(phase*3)));c.rotate(-.32);
   for(let j=0;j<23;j++)stroke(c,.1,-.91,1.39+j*.022,.79+j*.023,j%4?.005:.019,['#aff7ff93','#92fff6','#e4c1f9ae','#fff5a9'][j%4],.33,2.79);
   c.restore();
   for(let j=0;j<28;j++)oval(c,(j*.371-.04*t%1+1)%1,ratio*(.69+.048*sin(j*81+t*.21)),.028,.004,'#ccffff91')
  }else if(world===3){
   const y=ratio*.55;
   c.strokeStyle='#ff7ee59f';c.lineWidth=.002;
   for(let j=-13;j<=13;j++){c.beginPath();c.moveTo(.5+j*.013,y);c.lineTo(.5+j*.14,ratio);c.stroke()}
   for(let j=0;j<15;j++){let dy=((j/15+.056*t+.08*phase)%1)**2;c.fillStyle='#94dfffac';c.fillRect(0,y+dy*ratio*.52,1,.002+dy*.002)}
   for(let j=0;j<18;j++){
    const x=(j*.076+t*.022)%1.18-.1,ht=.062+.105*(1+sin(j*11));
    c.fillStyle='#352477';c.fillRect(x,y-ht,.066,ht);
    c.fillStyle=j%2?'#41edfc':'#ff69bd';c.fillRect(x,y-ht,.005,ht);
    for(let m=0;m<ht*32-1;m++)c.fillRect(x+.014,y-ht+.014+m*.031,.033,.009)
   }
  }else if(world===4){
   for(let j=0;j<38;j++){
    const x=(j*.473+t*.015)%1.38-.19,top=.66+.14*sin(j*7.83);
    oval(c,x,ratio*(top+.08),.177,.154,['#ff97be','#b8dcff','#ffedce','#ffe2f6'][j%4])
   }
   for(let j=0;j<70;j++){
    let x=(j*1.724)%1,y=(t*.07*(1+j%3)+j*.174+phase*.39)%1;
    oval(c,x,y*ratio,.014,.005,['#ffff83','#76ffed','#c06dd9','#ff4c8d'][j%4],j+t*.31)
   }
  }else{
   c.save();c.translate(.5,.54*ratio);c.rotate(t*.14+phase);
   for(let j=0;j<86;j++){
    const r=.28+.64*((j*.721)%1),a=j*.414;
    stroke(c,0,0,r,r,.001+j%5*.00067,['#45eeff99','#ffb87099','#ffffffad','#ef7cffac'][j%4],a,a+.03+(j%4)*.021)
   }c.restore()
  }
  c.globalAlpha=1
 }
 if(velocity>.02){
  for(let [x,y,r] of dots.slice(0,46)){
   c.globalAlpha=velocity*(.2+.43*r);
   let v=(y+t*.9*r+h*.32)%1;c.fillStyle='#fbffff';c.fillRect(x,v*ratio,.0016,.046+velocity*r*.12)
  }
  c.globalAlpha=1
 }
}
window.Firmament={paint,altitude,planet,invalidate}
})();

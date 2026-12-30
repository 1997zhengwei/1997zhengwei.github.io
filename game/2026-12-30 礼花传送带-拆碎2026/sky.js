'use strict';
const hues=[
 ['#111c54','#4140a1','#ffa4be'],['#170c3e','#771954','#ff624d'],
 ['#0a1449','#302980','#ff7642'],['#101440','#9a2358','#ffae44'],
 ['#071344','#382489','#fc4a68'],['#1e0c44','#703261','#ffac47'],
 ['#06144b','#1456a2','#46e5fb'],['#030929','#311372','#e557bb']
];
const halos=new Map();
function glow(ctx,x,y,r,col){
 if(r<.25)return;
 let cv=halos.get(col);
 if(!cv){
  cv=document.createElement('canvas');cv.width=cv.height=96;
  const a=cv.getContext('2d'),g=a.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,col);g.addColorStop(.24,col+'80');g.addColorStop(.60,col+'28');g.addColorStop(1,col+'00');
  a.fillStyle=g;a.fillRect(0,0,96,96);halos.set(col,cv);
 }
 ctx.drawImage(cv,x-r,y-r,2*r,2*r);
}
function disk(x,y,r,c){
 sb.fillStyle=c;sb.beginPath();sb.arc(x,y,r,0,TAU);sb.fill();
}
function ring(x,y,r,c,w=1){
 sb.strokeStyle=c;sb.lineWidth=w;sb.beginPath();sb.arc(x,y,r,0,TAU);sb.stroke();
}
function line(x,y,X,Y,c,w=1){
 sb.beginPath();sb.moveTo(x,y);sb.lineTo(X,Y);sb.strokeStyle=c;sb.lineWidth=w;sb.stroke();
}
function foil(y,h){
 const g=sb.createLinearGradient(0,y,0,y+h);
 ['#ffce62','#fffbd9','#ffdd83','#f59928','#ffed93'].forEach((c,i)=>g.addColorStop(i/4,c));return g;
}
function starlet(x,y,r,c){
 sb.save();sb.translate(x,y);sb.fillStyle=c;
 sb.beginPath();
 for(let i=0;i<8;i++){const a=i*PI/4,R=i%2?r*.21:r;sb.lineTo(R*Math.cos(a)*.76,R*Math.sin(a));}
 sb.fill();sb.restore();
}
function ferris(x,y,r,t,accent){
 sb.save();sb.translate(x,y);sb.rotate(t*.142);
 ring(0,0,r,'#191459',5);ring(0,0,r,accent,1.5);
 ring(0,0,r*.86,'#fff0b6',1);ring(0,0,r*.66,accent,.9);
 for(let i=0;i<16;i++){
  sb.rotate(PI/8);
  line(0,0,r,0,'#ffc6df90');
  line(.62*r,.26*r,r*.86,0,'#fff6e388');
  line(.62*r,-.26*r,r*.86,0,'#fff6e388');
  disk(.83*r,.165*r,1.33,'#fffbee');
  sb.save();sb.translate(r,0);sb.rotate(-t*.142-(i+1)*PI/8);
  glow(sb,0,2,11,accent);
  sb.fillStyle=i%2?'#ed3e76':'#5146c2';sb.beginPath();sb.roundRect(-4,0,8,8,2);sb.fill();
  sb.fillStyle='#ffeeb4';sb.fillRect(-3,1,6,4);sb.restore();
 }
 disk(0,0,.18*r,'#ffab55');disk(0,0,.12*r,'#fff4a6');sb.restore();
}
function clockFace(x,y,r,t,progress,lv){
 sb.save();sb.translate(x,y);sb.scale(r/46,r/46);
 glow(sb,0,0,83,'#ff954c');
 disk(0,0,47,'#501839');ring(0,0,47,foil(-46,94),3);
 disk(0,0,41,'#141a50');ring(0,0,39,'#f29951',1.6);
 for(let i=0;i<60;i++){
   sb.rotate(TAU/60);
   line(0,-36,0,i%5?-34:-30,i%5?'#a291c4':'#ffed9c',i%5?.8:2);
   if(i%2===0)disk(0,-44,1.3,Math.sin(i*.7+t*4)>.12?'#fffed9':'#f0a442');
 }
 const time=(7-lv+1-progress)/8;
 sb.save();sb.rotate(-.52*time);line(0,0,0,-21,'#fff6b9',3.5);sb.restore();
 sb.save();sb.rotate(-TAU*time);line(0,4,0,-31,'#ffb554',2);sb.restore();
 disk(0,0,4,'#ff5458');ring(0,0,4,'#fff8c6',1);
 starlet(0,-49,8,'#fffdd3');
 sb.restore();
}
function balloon(x,y,r,col,t){
 sb.save();sb.translate(x,y);sb.rotate(.21*Math.sin(t+x));
 sb.strokeStyle='#ffe6b786';sb.beginPath();sb.moveTo(0,r);sb.bezierCurveTo(11,r*2,-10,r*3,5,r*4);sb.stroke();
 sb.scale(.82,1);disk(0,0,r,col);
 const g=sb.createRadialGradient(-.32*r,-.54*r,0,0,0,r);
 g.addColorStop(0,'#fffcef');g.addColorStop(.17,'#fff6db97');g.addColorStop(.46,'#ffeeda00');g.addColorStop(.88,'#57145666');g.addColorStop(1,'#ffcdbfa3');
 disk(0,0,r,g);sb.restore();
}
function lion(x,y,t,dir){
 sb.save();sb.translate(x,y+3*Math.sin(t*5));sb.rotate(dir*.18*Math.sin(t*6));
 sb.fillStyle='#da2439';sb.fillRect(-13,8,26,13);
 line(-14,19,14,19,'#ffc55b',4);line(-14,10,14,10,'#ffd88c',3);
 disk(0,0,15,'#ff4b38');disk(0,-11,6,'#ffde69');disk(0,-11,3,'#cb2151');
 for(const k of [-1,1]){
 disk(k*13,-3,6,'#ff842d');disk(k*7,-3,7,'#fff5ce');disk(k*7,-3,4,'#0c1537');disk(k*7+1,-4,1.4,'white');
 }
 disk(0,3,4,'#a31939');line(-6,8,6,8,'white',3);sb.restore();
}
function festival(lv,t,Y){
 const room=Y-94,compact=room<100;
 for(let i=0;i<16;i++){
   const a=hash(12+i),u=(a+t*(.054+.059*hash(i+1)))%1;
   let x=W*hash(i+85),y=Y-(Y+46)*u;
   if(lv===2){drawSkyLantern(x,y,5+a*7,.6+.38*a);continue;}
   if(lv===0||lv===7){
     if(i<4)balloon(W*(i%2?.08:.91)+Math.sin(i+t*.65)*29, Y-(Y+56)*u,6+a*11,['#ee4774','#ffc333','#21dbe2'][i%3],t);
   }else if(lv===1||lv===5){
     y=Y-Math.sin(PI*u)*(.68*Y+a*43);
     x=W*(i%2?.18:.82)+(u-.5)*113;
     sb.save();sb.translate(x,y);sb.rotate(t*2+i);
     if(i%3===0){
      sb.fillStyle=lv===1?'#ff2849':'#ffab11';sb.fillRect(-6,-8,12,16);
      line(-5,-5,5,-5,'#ffe086');disk(0,0,3,'#fff3a0');
     }else{
      sb.scale(.35+Math.abs(Math.cos(t*5+i))*.65,1);
      disk(0,0,5,foil(-5,10));ring(0,0,3,'#e08d15');
     }sb.restore();
   }
 }
 if(lv===3)for(let k of [-1,1])lion(W*(.5+k*.34),Y-21,t,k);
 if(lv===4)for(let k of [-1,1]){
   const x=W*(.5+.42*k);line(x,0,x,Y-42,'#ffcb63');
   for(let i=0;i<10;i++){
     sb.save();sb.translate(x,Y-48-i*9);sb.rotate((i%2?1:-1)*.65);
     sb.fillStyle='#eb1842';sb.fillRect(-4,-3,8,15);sb.fillStyle='#ffe267';sb.fillRect(-4,6,8,3);sb.restore();
   }
   starlet(x,Y-32,5+4*Math.sin(t*24),'#fff384');
 }
 if(lv===6){
   const x=W*.72,y=22+((t*.14)%1)*(Y-63);line(x,0,x,y,'#c7eaff');
   disk(x,y,13,'#2581bf');
   for(let j=-2;j<3;j++)for(let k=-2;k<3;k++){
     if(j*j+k*k<7){sb.fillStyle=Math.sin(k*3+t*5+j)>.1?'#fff4ca':'#92f3ff';sb.fillRect(x+j*4-1,y+k*4-1,3,3);}
   }
 }
 if(lv===5)for(const k of [-1,1]){
   const x=W*(.5+k*.31);disk(x,Y-15,10,'#ffc638');
   sb.fillStyle=foil(Y-20,20);sb.beginPath();sb.moveTo(x-19,Y-19);sb.lineTo(x+19,Y-19);sb.lineTo(x+10,Y-4);sb.lineTo(x-10,Y-4);sb.fill();
 }
 // Clock advances through the eight chapters. Time limits remain in the HUD.
 const available=Y-(H/W<1.91?116:119);
 const rad=Math.max(10,Math.min(24,available*.20));
 if(available<61)return;
 const y=Y-rad-6;
 clockFace(W*.5,y,rad,t,(s.totalTiles-s.remainingTiles)/s.totalTiles,lv);
 const size=Math.max(17,Math.min(W*.11,rad*1.02));
 sb.save();sb.translate(W*.5,Y-5-size*.5);
 sb.textAlign='center';sb.textBaseline='middle';sb.lineJoin='round';
 sb.font='1000 '+size+'px "Arial Black",Arial,sans-serif';
 const gap=size*1.45;
 for(let d of [-1,1]){
   line(gap*d,3,(gap+24)*d,3,'#ffd96f',1.7);
   starlet((gap+31)*d,3,5,'#fffcb3');
 }
 sb.lineWidth=5;sb.strokeStyle='#551636';sb.strokeText('2027',0,3);
 sb.fillStyle=foil(-size*.41,size*.89);sb.fillText('2027',0,1);
 sb.restore();
}
function spotFans(Y,t,n){
 sb.save();sb.globalCompositeOperation='lighter';
 for(const k of [-1,1])for(let j=0;j<n;j++){
   const x=W*(.5+.39*k),dx=W*(-.58+.46*Math.sin(t*.63+j*2+k))*k;
   const g=sb.createLinearGradient(x,Y,x,0);g.addColorStop(0,j%2?'#32bcff56':'#ff7be747');g.addColorStop(1,'#999aff00');
   sb.fillStyle=g;sb.beginPath();sb.moveTo(x,Y);sb.lineTo(x+dx-45,0);sb.lineTo(x+dx+45,0);sb.fill();
 }sb.restore();
}
const paradeArt={};
for(const name of ['festival','captain','salute']){
 const image=new Image();
 image.src=NYETextures[name];
 paradeArt[name]=image;
 document.documentElement.style.setProperty('--'+name,'url('+image.src+')');
}
function fairground(t,Y){
 const image=paradeArt.festival;
 if(!image.naturalWidth)return;
 const top=H/W<1.93?Math.min(114,Y-48):Math.min(95,Y-85),h=(Y-top+7)*1.235;
 sb.save();
 // On short screens extend the fair at both sides, keeping the dragon in proportion.
 const width=Math.min(W,h*2.12);
 const edge=(W-width)/2;
 sb.drawImage(image,edge,top,width,h);
 if(edge>.01){
   const night=sb.createLinearGradient(0,top,0,Y);
   night.addColorStop(0,'#110a45');night.addColorStop(.54,'#2f1479');night.addColorStop(1,'#96356b');
   sb.fillStyle=night;
   sb.fillRect(0,top,edge+1,Y-top+6);
   sb.fillRect(W-edge-1,top,edge+1,Y-top+6);
   if(edge>33){
     for(const k of [-1,1]){
        const x=k<0?edge*.45:W-edge*.45;
        const r=Math.min(edge*.34,h*.37);
        glow(sb,x,Y-r*.46,r*2,'#9f3a66');
        ferris(x,Y-r*.41,r,t*k,k===1?'#70eaff':'#ff8a45');
     }
   }
   for(const x of [edge,W-edge]){
     let fade=sb.createLinearGradient(x-9,0,x+9,0);
     fade.addColorStop(0,'#37156400');fade.addColorStop(.5,'#25115c');fade.addColorStop(1,'#37156400');
     sb.fillStyle=fade;sb.fillRect(x-9,top,18,h*.8);
     glow(sb,x,Y-4,15,'#ffb224');
   }
 }
 const shade=sb.createLinearGradient(0,0,0,top+12);
 shade.addColorStop(0,'#13094b');shade.addColorStop(.76,'#1b0d51');shade.addColorStop(1,'#170f4b00');
 sb.fillStyle=shade;sb.fillRect(0,0,W,top+12);
 const low=Y+6;
 for(let y=low;y<H;y+=4){
  let delta=y-low;
  let v=(delta*.01)%2;
  const wave=4*Math.sin(delta*1.04+1.2*t)+2*Math.sin(delta*.233-2*t);
  sb.drawImage(image,0,417+Math.min(v,2-v)*84,1024,6,wave-6,y,W+12,4.5);
 }
 const wash=sb.createLinearGradient(0,low,0,H);
 wash.addColorStop(0,'#4211801a');wash.addColorStop(.34,'#1a0849a9');wash.addColorStop(1,'#150838ea');
 sb.fillStyle=wash;sb.fillRect(0,low,W,H-low);
 sb.restore();
}
function stationFront(t){
 const [x,Y]=projectWorld(0,-.86,stageMetrics.outerD/2+9.26);
 const h=H-Y;
 sb.save();
 const y=Y+Math.min(17,.1*h);
 const lacquer=sb.createLinearGradient(0,y,0,H);
 lacquer.addColorStop(0,'#ff2642');lacquer.addColorStop(.37,'#8c0031');lacquer.addColorStop(1,'#45002f');
 sb.fillStyle=lacquer;sb.fillRect(0,y,W,H-y);
 const gold=sb.createLinearGradient(0,y-6,0,y+9);
 ['#ffa91a','#fffbd2','#ffdb31','#c35500','#ffda39'].forEach((c,i)=>gold.addColorStop(i/4,c));
 sb.save();
 sb.beginPath();sb.rect(0,y,W,H-y);sb.clip();
 for(let k=-12;k<24;k++){
   line(k*24,y,k*24+h,H,'#ff819428',1.3);
   line(k*24,y,k*24-h,H,'#ffb47b25',1.3);
   for(let j=1;j<h/24;j++)disk(k*24,y+j*24,1.4,'#ffac5c75');
 }
 glow(sb,W/2,y+51,W*.42,'#fa2043');sb.restore();
 const fold=Math.min(35,h*.2),w=W/4;
 for(let i=0;i<4;i++){
  let l=i*w;
  for(let j=3;j>0;j--){
   sb.beginPath();sb.moveTo(l,y);sb.quadraticCurveTo(l+w*.5,y+fold*(.7+j*.96),l+w,y);
   const velvet=sb.createLinearGradient(0,y,0,y+fold*(.33+j*.5));
   velvet.addColorStop(0,'#1e004e');velvet.addColorStop(.82,'#6b16c6');velvet.addColorStop(.94,'#cf70ff');velvet.addColorStop(1,'#5812a3');
   sb.fillStyle=velvet;sb.fill();sb.lineWidth=1.2;sb.strokeStyle=j===3?'#ffbd48':'#360576';sb.stroke();
  }
  disk(l,y+11,6,'#f98e00');disk(l-1,y+10,4,'#fff08b');
  for(let j=-2;j<=2;j++)line(l,y+14,l+j*3,y+fold+9,j%2?'#ffab04':'#ffdf2a',3);
 }
 sb.fillStyle=gold;sb.fillRect(0,y-6,W,15);
 for(let j=0;j<20;j++){
  const u=(j+.5)*W/20;
  disk(u,y+1,3.8,'#af4604');glow(sb,u,y+1,9,'#ff9b10');
  disk(u,y+1,2.9,'#fffbc0');
  if(Math.sin(j+t*3)>.7)starlet(u,y,5,'#ffffdf');
 }
 const size=Math.min(W*.37,h*.645);
 if(h>108){
  const img=paradeArt.captain,gun=paradeArt.salute;
  if(img.naturalWidth)sb.drawImage(img,-5,y-9,size,.875*size);
  if(gun.naturalWidth)sb.drawImage(gun,W-size*.83,y-6,.81*size,.81*size);
 }
 const R=Math.max(5,Math.min(h*.18,29));
 disk(x,y+R*.73,R+2,'#901140');ring(x,y+R*.73,R,'#ffbd21',4);ring(x,y+R*.73,R-1,'#fff5af',1.3);
 for(let k=0;k<10;k++){
   let a=k*PI/5-PI/2,b=a+PI/5;
   let r=k%2?R*.43:R*.9,r2=k%2?R*.9:R*.43;
   sb.beginPath();sb.moveTo(x,y+R*.73);sb.lineTo(x+r*Math.cos(a),y+R*.73+r*Math.sin(a));sb.lineTo(x+r2*Math.cos(b),y+R*.73+r2*Math.sin(b));
   sb.fillStyle=['#fffdae','#ffbe00','#ffeb26','#ff9500'][k%4];sb.fill();
 }
 sb.restore();
}
function fairLights(t){
 sb.save();
 for(let k of [-1,1]){
   let X=W*.5,Y=-13;
   for(let j=1;j<=18;j++){
    const a=j/18,x=W*(.5+k*a*.51),y=-13+62*Math.sin(1.98*a);
    line(X,Y,x,y,'#ffa1338c',1);X=x;Y=y;
    if(j%2){
     const yy=y+(j%4===1?7:4);
     line(x,y,x,yy,'#ffca68',.8);
     sb.globalAlpha=.67+.3*Math.sin(t*3+j);
     glow(sb,x,yy,9,'#ff8d2e');disk(x,yy,1.9,'#fff2aa');sb.globalAlpha=1;
    }
   }
 }
 sb.restore();
}
function drawSky(t,state){
 const lv=state.levelIdx,cin=finaleMode;
 skyline=cin?H*.85:projectWorld(0,0,-stageMetrics.outerD/2)[1];
 const [a,b,c]=hues[cin?7:lv];
 const g=sb.createLinearGradient(0,0,0,H);
 g.addColorStop(0,a);g.addColorStop(skyline/H*.7,b);g.addColorStop(skyline/H,c);g.addColorStop(1,'#140d39');
 sb.fillStyle=g;sb.fillRect(0,0,W,H);
 if(cin){
  sb.fillStyle='#08052dbd';sb.fillRect(0,0,W,H);
  glow(sb,W*.21,H*.34,W*.73,'#1b2375');glow(sb,W*.85,H*.59,W*.64,'#591052');
 }
 for(let i=0;i<148;i++){
   const x=W*hash(i*8+1),y=H*hash(i*8+2),p=.66+.34*Math.sin(i*11+t*1.9);
   sb.globalAlpha=p;
   if(i%8===0)starlet(x,y,4*p,'#fff3b3');
   else disk(x,y,.36+hash(i*8+3)*.87,i%2?'#ffdda4':'#ebf3ff');
 }sb.globalAlpha=1;
 if(cin)spotFans(skyline,t,3);else fairground(t,skyline);
 if(!cin){fairLights(t);festival(lv,t,skyline);stationFront(t);}
 else galaGround(t);
 drawSalutes(t);
}

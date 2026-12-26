'use strict';
const cv=document.querySelector('canvas'),c=cv.getContext('2d'),{PI,sin,cos,hypot,round,sqrt,abs,floor,min,max,random}=Math,T=2*PI;
const clamp=(x,a=0,b=1)=>max(a,min(x,b)),ease=t=>1-(1-clamp(t))**3,mix=(a,b,t)=>a+(b-a)*t;
const gold='#ffce65',ivory='#fff2c9',ink='#142c35',mint='#8afbec',cherry='#cc3722';
let H=810,t=0,dt=0,river=new Image(),sprites=new Image(),blasts=[],flies=[],motifs=[],sparks=[];
const cells={R:[125,16,401,578],G:[680,18,510,582],B:[103,650,433,584],D:[645,643,592,566]};
function icon(id,x,y,h,flip=false){
 let [a,b,w,v]=cells[id];c.save();c.translate(x,y);if(flip)c.scale(-1,1);c.drawImage(sprites,a,b,w,v,-h*w/v/2,-h/2,h*w/v,h);c.restore()
}
function place(x,y,angle=0,s=1){c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s)}
function back(){c.restore()}
function grad(x,y,X,Y,...a){let g=c.createLinearGradient(x,y,X,Y);a.forEach((v,i)=>g.addColorStop(i/(a.length-1),v));return g}
function vert(y,h,...s){return grad(0,y,0,y+h,...s)}
function shape(f,b,w=1){if(f){c.fillStyle=f;c.fill()}if(b){c.strokeStyle=b;c.lineWidth=w;c.stroke()}}
function rect(x,y,w,h,r,...v){c.beginPath();c.roundRect(x,y,w,h,r);shape(...v)}
function oval(x,y,w,h,...v){c.beginPath();c.ellipse(x,y,w,h,0,0,T);shape(...v)}
function dot(x,y,r,...v){oval(x,y,r,r,...v)}
function line(v,f,w=1){c.beginPath();for(let i=0;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);shape(null,f,w)}
function polygon(v,...sty){c.beginPath();for(let i=0;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);c.closePath();shape(...sty)}
function diamond(x,y,r,f){polygon([x,y-r,x+r*.75,y,x,y+r,x-r*.75,y],f)}
const brush='"STXingkai","STKaiti","KaiTi","Kaiti SC",serif',sans='"Microsoft YaHei","PingFang SC",sans-serif';
function text(str,x,y,size,f=ivory,font=sans,weight=800,outline=0,width=390,align='center'){
 c.font=weight+' '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';
 if(outline){c.lineWidth=outline;c.strokeStyle='#102039';c.strokeText(str,x,y,width)}
 c.fillStyle=f;c.fillText(str,x,y,width)
}
function glow(x,y,r,color,alpha=1){
 let q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,color);q.addColorStop(1,color.slice(0,7)+'00');
 c.save();c.globalAlpha*=clamp(alpha);c.fillStyle=q;c.fillRect(x-r,y-r,r*2,r*2);back()
}
function twinkle(x,y,r,f=ivory){polygon([x-r,y,x-r*.18,y-r*.18,x,y-r*1.34,x+r*.18,y-r*.18,x+r,y,x+r*.18,y+r*.18,x,y+r*1.34,x-r*.18,y+r*.18],f)}
function flame(x,y,s=1){
 place(x,y,sin(t*17)*.11,s);glow(0,-3,23,'#ff7415');let v=sin(t*38)*2;
 c.beginPath();c.moveTo(-2,-14+v);c.bezierCurveTo(14,1,0,7,-4,1);c.quadraticCurveTo(-7,-3,-2,-14+v);shape('#ff9517','#ffe287',1);oval(0,-2,2.4,4,ivory);back()
}
function stamp(x,y,s){
 place(x,y,-.09);rect(-9,-17,18,34,3,'#b92419',gold);text(s[0],0,-7,13,ivory,brush);text(s[1],0,8,13,ivory,brush);back()
}
function logo(y,k){
 place(203,y,-.085,k);c.shadowColor='#09162a';c.shadowBlur=8;c.shadowOffsetY=3;
 text('一根火柴',-18,-26,30,ivory,brush,800,3);
 text('炸翻全城',0,13,54,vert(-11,47,'#fffbe7','#ffecac','#ffb94a'),brush,900,4);
 c.shadowColor='transparent';stamp(66,-25,'贺岁');
 c.beginPath();c.moveTo(-105,45);c.quadraticCurveTo(-49,32,90,45);c.quadraticCurveTo(-40,38,-105,50);shape(gold);
 back()
}
function scene(top,pan){
 const w=river.naturalWidth,h=river.naturalHeight;
 rect(0,0,400,H,0,vert(0,H,'#061839','#093966','#073444'));
 // The camera looks up after the final launch, leaving the bridge below the sky.
 const y=top+pan,skyH=min(y,235);
 c.drawImage(river,0,0,w,200,0,y-skyH,400,76);c.drawImage(river,0,200,w,330,0,y-skyH+76,400,skyH-76);
 if(y>skyH)rect(0,y-skyH-1,400,56,0,vert(y-skyH,56,'#09355d','#09355d00'));
 c.drawImage(river,0,530,w,h-530,0,y,400,max(H-y,335));
 if(pan>0){
  c.save();c.globalAlpha=clamp(pan/180);
  for(let i=0;i<122;i++){let x=(i*137.846)%400,Y=i*193.174%(y*.7),a=.54+.46*sin(i+2.4*t);dot(x,Y,a,'#ffebb7');if(i%14===1)twinkle(x,Y,2.8*a)}
  back()
 }
 if(level%6>0){rect(0,0,400,H,0,['','#59238721','#075b5530','#9c352424','#29109729','#75002728'][level%6])}
 for(let i=0;i<27;i++){
 let x=(i*71+sin(t*.45+i)*6)%425-12,Y=y-29-(t*(3+i%4)+i*111)%(y+18);
 c.save();c.globalAlpha=clamp((y-Y-31)/37)*.83;
 let r=i%4*.45+.65+clamp(pan/230)*1.43;glow(x,Y,r*5,'#ffbc42',.7);rect(x-r,Y-r*1.6,r*2,r*3,r*.55,'#ff873d');dot(x,Y+r*.63,r*.7,ivory);back()
 }
 for(let i=0;i<95;i++){
 let z=(i*31%97)/97,x=i*123.43%400+sin(i+t*2)*2,Y=y+7+z*(H-y-7);
 c.save();c.globalAlpha=.17+.13*sin(t*2+i);line([x,Y,x+4+5*abs(sin(t+i)),Y],z<.2?gold:mint,1);back()
 }
 rect(0,y+5,400,H-y,0,vert(y,H-y,'#04193500','#00243b35','#00232deb'));
}
const palette=['#ffb344','#ff5483','#62e9ef','#bd9cff','#fff1a1','#ff7043'];
function firework(x,y,r,hue,kind,big=false){
 let n=big?132:53,particles=[];
 for(let j=0;j<n;j++){
  let a=j*T/n,u=cos(a),v=sin(a),d=.8+random()*.24,l=.96+random()*.49;
  if(kind===1){u=sin(a)**3;v=-(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/17;d=.94+random()*.08}
  if(kind===2){d*=.76+.26*cos(5*a)}
  if(kind===3){l+=.55;d=.53+random()*.54}
  if(kind===4){d=j%2?.59:1;v*=.79}
  if(kind===0&&j%3===0)d*=.46
  particles.push({u:r*u*d,v:r*v*d,l,k:j,f:j%5===0?ivory:hue})
 }
 blasts.push({x,y,r,hue,kind,particles,life:0,big});if(blasts.length>11)blasts.shift()
}
function bloom(x,y,f,count=14){for(let j=0;j<count;j++){let a=T*random(),s=20+65*random();sparks.push({x,y,dx:cos(a)*s,dy:sin(a)*s-35,l:.24+.43*random(),age:0,f})}}
function drawSparks(){
 sparks=sparks.filter(b=>(b.age+=dt)<b.l);
 for(let a of sparks){a.x+=a.dx*dt;a.y+=a.dy*dt;a.dy+=dt*130;twinkle(a.x,a.y,3*(1-a.age/a.l),a.f)}
}
function skyFX(water){
 c.save();c.globalCompositeOperation='lighter';
 blasts=blasts.filter(a=>(a.life+=dt)<2.05);
 for(let a of blasts){
 let {x,y,hue,r,kind,life:s}=a,p=1-Math.exp(-s*3.9),q=1-Math.exp(-max(0,s-.084)*3.9),g=kind===3?.58:.25;
 glow(x,y,r,hue,.29*Math.exp(-5*s));
 glow(x,water-30,r*1.5,hue,.21*Math.exp(-2*s));
 if(s<.16)twinkle(x,y,14*(1-s/.16));
 for(let b of a.particles){if(s>b.l)continue;
 let X=x+b.u*p,Y=y+b.v*p+g*r*s*s;
 c.globalAlpha=clamp((b.l-s)*1.56)*clamp(s*9+.19)*(.68+.24*sin(b.k+28*s));
 line([X,Y,x+b.u*q,y+b.v*q+g*r*max(0,s-.084)**2],b.f,a.big?1.7:1.23);
 if(a.big&&b.k%3===0){
  let v=max(0,s-.17),trail=1-Math.exp(-v*3.9);
  c.globalAlpha*=.59;dot(x+b.u*trail,y+b.v*trail+g*r*v*v,1.18,gold)
 }
 if(b.k%8===0)twinkle(X,Y,2.6);else rect(X-.67,Y-.67,1.34,1.34,0,ivory)
 }c.globalAlpha=1;
 for(let i=0;i<13;i++){let X=x+sin(t*6+i*65)*r*.23,Y=water+7+i*2.8;c.globalAlpha=.44*clamp(1-s);line([X-i,Y,X+i,Y],hue,1.7)}c.globalAlpha=1
 }
 back()
}
function goldenYear(y,u){
 if(!motifs.length){
  let s=document.createElement('canvas');s.width=166;s.height=52;let a=s.getContext('2d');a.font='900 51px Arial';a.fillText('2027',23,46);
  let data=a.getImageData(0,0,166,52).data;
  for(let i=0;i<166;i+=2)for(let j=0;j<52;j+=2)if(data[(j*166+i)*4+3]>123)motifs.push([i-80,j-27])
 }
 let p=ease(u*1.6);c.save();c.globalAlpha=clamp(u*4);
 for(let [x,b] of motifs){let f=sin(t*8+x*5+b*43),X=200+x*2.4*p,Y=y+b*2.4*p;dot(X,Y,1.87+f*.51,f>.35?ivory:gold);if(f>.985)twinkle(X,Y,5)}
 back()
}

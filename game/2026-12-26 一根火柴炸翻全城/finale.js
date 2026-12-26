'use strict';
// The curtain call has a separate clock and no access to the reward calculation.
let show=null;
const previewOnly=document.documentElement.hasAttribute('data-finale');
const finalIndex=levels.length-1;
function unlockedShow(){return data.bests[finalIndex]>=levels[finalIndex].target}
function openShow(from,wait=false){
 const cues=[];
 function shell(at,x,y,r,color,kind,big=true){cues.push({at,x,y,r,color,kind,big})}
 function pair(at,x,y,r,color,kind,big=true){shell(at,x,y,r,color,kind,big);shell(at+.06,400-x,y,r,color,kind,big)}
 // Twelve lamps, then pairs of ascending rockets, a heart and the midnight cascade.
 for(let j=0;j<6;j++)pair(1.18+j*.29,32+29*j,.32-j*.037,51+j*5,palette[j],j%2?4:0,false);
 shell(3.19,200,.272,158,'#ffad42',0);
 shell(3.34,200,.272,96,'#ff637b',4);
 pair(3.98,53,.21,93,'#53dfff',2);
 pair(4.42,96,.36,82,'#f8a7ff',0);
 shell(5.08,200,.25,146,'#ff446b',1);
 shell(5.28,200,.25,107,'#ffbd74',1);
 shell(5.49,200,.25,61,'#ff8f98',1);
 pair(6.05,36,.235,80,'#ffdd82',3);
 for(let j=0;j<4;j++)pair(6.8+j*.29,145-j*37,.16+j*.061,93,palette[(j+2)%6],j%2?2:0);
 shell(8.38,200,.255,191,'#ffb342',3);
 pair(8.85,49,.153,90,'#ffe38c',4);
 shell(9.01,200,.238,82,'#ffd578',0);
 pair(10.33,36,.382,79,'#ff9762',3);
 pair(11.34,91,.102,65,'#ffb974',2,false);
 pair(12.18,20,.315,66,'#ff9072',0,false);
 pair(14.44,28,.16,53,'#ffbc70',3,false);
 show={from,wait,s:0,cues,lastSound:-1,light:0};
 blasts=[];sparks=[];buttons=[];
}
function closeShow(){
 let from=show.from;
 show=null;blasts=[];sparks=[];buttons=[];
 if(from==='preview')reset(data.level)
}
function alpha(k,draw){
 if(k<=0)return;
 c.save();c.globalAlpha*=clamp(k);draw();back()
}
function riverLamp(i,s,water){
 let p=clamp((s-.09*i)/2.2),z=[.34,.41,.49,.51,.59,.63,.69,.77,.82,.91,.99,.87][i];
 let x=200+(i%2?1:-1)*[59,74,121,148,176,106,81,171,139,102,50,44][i]*(.42+.58*ease(p))+sin(i+s*.69)*6;
 let y=water+(H-water)*(-.089+.86*z)*ease(p)+sin(i*3+s*2)*1.8;
 alpha(p*5,()=>{
  place(x,y,0,z*min(1,H/660));
  glow(0,-4,30,'#ff882a',.74);oval(0,5,25,5,null,'#ffeeb695',.86);
  for(let a=-2;a<=2;a++){place(0,2,a*.59);oval(0,-7,4.8,11,vert(-19,20,'#fffbc1','#ffb52a','#e44826'),gold,.8);back()}
  flame(0,-10,.6);
  for(let j=0;j<6;j++){let u=sin(t*3+i+j*5)*3;line([u-5-j,11+4*j,u+6,11+4*j],j%2?'#ffb32382':'#ffa81a59',1.4)}
  back()
 })
}
function boat(s,water){
 let k=ease((s-10.8)/2),x=mix(463,199,k)+sin(s*1.8)*2,y=water+(H-water)*.46+sin(s*2.5)*2;
 if(!k)return;
 place(x,y,sin(s*2)*.033,min(H/790,1.08));
 glow(0,-23,83,'#ffb237',.48);
 oval(0,11,86+sin(s*3)*5,7,'#11273388','#ffdb83aa');
 icon('D',-4,-48,105);
 c.beginPath();c.moveTo(-83,-18);c.quadraticCurveTo(0,8,83,-18);c.lineTo(53,11);c.quadraticCurveTo(0,16,-53,11);c.closePath();shape(vert(-18,34,'#ffb127','#b12718','#6b1716'),gold,1.7);
 for(let i=-4;i<=4;i++)diamond(i*13,4-i*i*.32,3.5,gold);
 for(let j of [-1,1]){dot(j*82,-17,4,gold);twinkle(j*82,-17,6+sin(t*3)*2)}
 back()
}
function comet(q,s,water){
 let u=(s-q.at+.83)/.83;
 if(u<0||u>1)return;
 let X=200+(q.x-200)*.48,Y=water-12;
 for(let j=0;j<24;j++){
  let p=max(0,u-j*.0115),x=mix(X,q.x,p)+sin(p*PI)*(q.x-200)*.09,y=mix(Y,H*q.y,1-(1-p)**1.65);
  let a=1-j/24;
  dot(x+sin(j*47+s*26)*j*.16,y,1.8*a+.16,j<6?ivory:gold);
  if(!j){glow(x,y,17,'#ffba55',.78);twinkle(x,y,4)}
 }
}
function waterfall(s){
 let a=s-8.38;
 if(a<=0||a>3.2)return;
 let r=min(190,H*.25),base=H*.254;
 c.save();c.globalCompositeOperation='lighter';
 for(let j=0;j<95;j++){
  let ang=T*j/95,speed=.59+.41*abs(sin(j*54)),d=r*speed;
  function at(p){return [200+d*cos(ang)*(1-Math.exp(-3*p)),base+d*.85*sin(ang)*(1-Math.exp(-3*p))+p*p*H*.052]}
  let head=at(a);
  if(head[1]>H*.71)continue;
  for(let i=0;i<9;i++){
    let p=max(0,a-i*.047),v=at(p);
    c.globalAlpha=clamp((2.36+.6*sin(j*14)-a)*1.3)*(1-i/9)*(.76+.22*sin(s*14+j*3+i));
    line([...head,...v],i<2?'#fff2ab':'#ff952f',i<2?1.45:1);
    if(i===1&&j%5===0)twinkle(v[0],v[1],2.5);
    head=v
  }
 }
 back()
}
function launchShow(){
 let q=show;q.wait=false;q.s=0;bar=0;beat=0;chime(2)
}
function tickShow(){
 let q=show;if(q.wait)return;
 let s=q.s+=dt;
 if(s<12.45)scoreMusicFinal(s);
 q.light=max(0,q.light-dt*.9);
 for(let a of q.cues)if(!a.sent&&a.at<=s){
  a.sent=true;
  firework(a.x,a.y*H,min(a.r,H*.254),a.color,a.kind,a.big);
  if(s-q.lastSound>.22&&s<11.5){q.lastSound=s;boom(a.r>106)}
  q.light=max(q.light,a.r>115?.57:.23)
 }
 if(q.from==='win'&&s>19.4)closeShow()
}
// Let the familiar pentatonic chimes breathe between salvos.
function scoreMusicFinal(s){
 let beats=[.2,.61,1,1.41,1.8,2.23,2.64,3.17,4.05,4.51,5.12,5.5,6.1,6.52,6.99,7.49,7.94,8.4,9.33,9.73,10.15,10.74,11.45,12.2];
 let degrees=[0,2,3,5,4,3,4,7,3,4,5,7,4,5,6,7,8,10,7,6,4,3,2,0];
 for(let i=0;i<beats.length;i++)if(s>=beats[i]&&s-dt<beats[i]){
  chime(degrees[i],.14);
  if(i%4===0||i===23)note(i===23?146.83:110,1.7,.138,'triangle')
 }
}
function drawFinale(){
 let {s,cues,light,from,wait}=show;
 let pan=from==='win'?ease(s/1.17):1,water=mix(horizon,H*.729,pan);
 scene(horizon,water-horizon);
 if(from==='win'&&s<.76){c.save();c.globalAlpha=1-ease(s/.76);c.translate(0,H*ease(s/.76)*.4);drawBoard();back()}
 for(let i=0;i<12;i++)riverLamp(i,wait?2.9:s,water);
 if(wait){
   logo(H*.232,1.08);boat(15,water);
   text('第十二渡 · 万家灯火',200,H*.386,20,ivory,sans,800,4);
   action(200,H-54,242,'点亮压轴烟花',launchShow);return
 }
 for(let a of cues)comet(a,s,water);
 skyFX(water);waterfall(s);
 if(light>0){
  glow(200,water-55,236,'#ffa440',light*.76);
  alpha(light,()=>{for(let i=0;i<64;i++){
   let x=(i*137.2)%395,y=water+(i*17.415)%(H-water);
   line([x,y,x+7+sin(i+5*s)*6,y],i%2?gold:'#ff984b',1.4)
  }})
 }
 boat(s,water);
 if(s<3.55)alpha(min((s-.89)*2.5,(3.55-s)*2.6),()=>{
   text('十二渡，灯火齐明',200,H*.503,29,ivory,brush,800,4)
 });
 if(s>4.37&&s<8.28)alpha(min((s-4.37)*1.8,(8.28-s)*2),()=>{
   text('谢谢你，陪我点亮这座城。',200,H*.51,23,ivory,sans,800,4)
 });
 if(s>9.06){
  alpha(ease((s-9.06)/.9),()=>rect(0,0,400,H*.55,0,vert(0,H*.55,'#03153552','#021736a8','#02173600')));
  goldenYear(H*.187,(s-9.06)*.72);
  alpha((s-10.1)*1.4,()=>{
   text('新年快乐',198,H*.341,clamp(H*.061,34,46),gold,brush,800,4);
   for(let j of [-1,1]){line([200+j*116,H*.34,200+j*156,H*.34],gold,1.5);diamond(200+j*155,H*.34,5,gold)}
  });
  alpha((s-11.42)*1.25,()=>text('愿你看遍人间烟火，',200,H*.42,21,ivory,sans,800,4));
  alpha((s-12.9)*1.25,()=>text('回家总有一盏灯为你亮着。',200,H*.42+33,21,ivory,sans,800,4));
 }
 if(s>1.55&&s<16.5){
  text(from==='win'?'查看成绩  ›':from==='preview'?'去玩游戏  ›':'返回  ›',336,H-26,14,ivory,sans,700,3);
  button(336,H-26,115,47,closeShow)
 }else if(s>=16.5){
  action(113,H-42,150,'再看一次',()=>openShow(from==='win'?'result':from),false);
  action(288,H-42,150,from==='preview'?'去玩游戏':from==='map'?'回到选关':'查看成绩',closeShow)
 }
}

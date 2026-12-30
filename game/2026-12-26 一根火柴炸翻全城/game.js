'use strict'
const key='one-match.river.2',names=['初渡','双桥','回廊','月湾','花市','星洲','映雪','听潮','流萤','长街','金阙','万家灯火'];
let data={level:0,open:0,bests:[],coins:0,extra:0,mute:false,prizes:[]};
try{Object.assign(data,JSON.parse(localStorage.getItem(key)))}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(data))}catch{}}
let ac,master,beat=0,bar=0;
function audio(){
 try{if(!ac){ac=new AudioContext();master=ac.createGain();master.connect(ac.destination);master.gain.value=data.mute?0:.57}if(ac.state==='suspended')ac.resume()}catch{}
}
function note(a,d=.26,v=.18,type='sine',b=a,lag=0){
 if(!ac||data.mute||ac.state!=='running')return;
 let s=ac.currentTime+lag,o=ac.createOscillator(),g=ac.createGain();
 o.type=type;o.frequency.value=a;o.frequency.exponentialRampToValueAtTime(b,s+d);
 g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(v,s+.011);g.gain.exponentialRampToValueAtTime(.0001,s+d);
 o.connect(g);g.connect(master);o.start(s);o.stop(s+d+.02)
}
function chime(n,v=.22){
 let f=293.66*2**([0,2,4,7,9,12,14,16,19,21,24][n%11]/12);
 note(f,.77,v);note(f*2.003,.34,v*.38,'triangle');note(f,.54,v*.18,'sine',f,.14)
}
function boom(big){
 if(data.mute||!ac)return;
 note(161,.56,big?.53:.26,'sine',32);
 let len=ac.sampleRate*(big?.78:.49)|0,b=ac.createBuffer(1,len,ac.sampleRate),a=b.getChannelData(0);
 for(let i=0;i<len;i++)a[i]=(random()*2-1)*(1-i/len)**4*(i%990<27?.95:.55);
 let src=ac.createBufferSource(),f=ac.createBiquadFilter();src.buffer=b;f.frequency.value=big?1550:730;
 src.connect(f);f.connect(master);src.start()
}
function scoreMusic(){
 if(!ac||data.mute||sheet)return;
 beat-=dt;if(beat>0)return;
 let j=bar++%32;beat=phase==='show'?.21:.325;
 let a=[2,4,0,1,2,5,4,2,0,1,4,3,1,2,0,4,3,5,6,4,3,2,1,3,0,2,4,3,1,0,2,1][j];
 if(j%8!==7)chime(a,.072);
 if(j%4===0)note([147,110,123.5,98][floor(j/8)],1,.12,'triangle')
}
let level,board,nodes,limit,path,plan,count,phase,elapsed,finished,bonus,pan,buttons=[],sheet='',pointer=null,drag=false,tip='',tipT=0,guide=false,won=false,horizon,firstY,dy,dx,size,paused=false;
function fit(){
 let w=min(innerWidth,innerHeight*400/568,515),h=min(innerHeight,w*2.28);
 H=round(h*400/w);cv.style.width=w+'px';cv.style.height=h+'px';cv.width=800;cv.height=H*2;c.setTransform(2,0,0,2,0,0);c.lineCap=c.lineJoin='round';
 if(board)arrange()
}
function arrange(){
 let cols=board.board[0].length,rows=board.board.length;
 horizon=clamp(H*.275,151,231);firstY=horizon+clamp(H*.099,69,86);
 let maxY=H-131;
 dy=min(103,(maxY-firstY)/(rows-1));dx=340/cols;
 firstY+=(maxY-firstY-(rows-1)*dy)*.45;
 size=min(dx*1.04,dy*.94,76);
 for(let n of nodes){
 n.x=200+(n.i-(cols-1)/2)*dx*(.94+.12*n.j/(rows-1));n.y=firstY+n.j*dy;n.h=size*(.91+.13*n.j/(rows-1))*(n.tag==='G'?1.10:1);
 }
}
function reset(i=data.level){
 level=i;board=levels[i];nodes=Fire.parse(board.board);limit=board.len+.22*data.extra;
 path=[];plan=[];phase='aim';sheet='';pointer=null;drag=false;lessonStart();tipT=0;
 count=elapsed=bonus=pan=0;finished=0;won=false;blasts=[];flies=[];sparks=[];arrange()
}
function say(s,d=1.55){tip=s;tipT=d}
function enter(i){data.level=i;save();reset(i)}
function predict(){plan=Fire.burn(path);afterChoice()}
function target(x,y,inside=false){
 let near=nodes.slice().sort((a,b)=>hypot(a.x-x,a.y-y)-hypot(b.x-x,b.y-y))[0];
 if(inside?hypot((near.x-x)/dx,(near.y-y)/dy)<.36:hypot(near.x-x,near.y-y)<min(dx*.49,max(21,near.h*.51)))return near
}
function add(n){
 if(!n||n===path.at(-1))return;
 if(path.includes(n)){path.length=path.indexOf(n)+1;tipT=0;predict();note(355,.13,.16,'triangle',240);return}
 if(path.length&&!path.at(-1).links.includes(n)){say('隔得太远，先接附近的灯',.75);return}
 let route=[...path,n];
 if(Fire.length(route)>limit+.0001){say('引线不够，滑回上一盏可撤销',.9);return}
 path=route;predict();tipT=0;chime(path.length+2);bloom(n.x,n.y,gold,7)
}
function startBurn(){
 if(!path.length||phase!=='aim')return;
 tipT=0;phase='burn';elapsed=0;blasts=[];count=0;won=plan.length>=board.target;
 for(let e of plan){e.node.lit=e.at}
 note(240,.52,.17,'triangle',1420);
}
function settle(){
 if(phase==='result')return;
 let best=data.bests[level]||0,improved=max(0,count-best);
 bonus=improved+(won&&best<board.target?10:0)+(count===nodes.length&&improved?8:0);
 data.bests[level]=max(count,best);data.coins+=bonus;
 if(won)data.open=max(data.open,min(level+1,11));
 save();phase='result';sheet='result';chime(won?7:1)
}
function anim(){
 if(show){tickShow();return}
 if(sheet&&sheet!=='result')return;
 scoreMusic();
 tipT-=dt;
 if(phase==='aim')return;
 elapsed+=dt;
 if(phase==='burn'){
 for(let e of plan){
 if(e.sent||elapsed<e.at)continue;
 e.sent=true;let n=e.node,big=n.tag==='G',j=count++;
 bloom(n.x,n.y,big?gold:ivory,15);
 if(j===0||!plan[j-1]||e.at-plan[j-1].at>.012)chime(min(10,floor(j*.4)),.19);
 let a={x:n.x,y:n.y,X:42+(n.id*119%311),Y:45+(n.id*43%(max(38,horizon*.54))),hue:palette[big?0:(n.id+level)%6],big,kind:big?3:(n.id+level)%5,start:elapsed+.056*(j%4),duration:.56+(j%5)*.052};
 flies.push(a)
 }
 for(let a of flies)if(!a.done&&elapsed-a.start>=a.duration){a.done=true;firework(a.X,a.Y,a.big?82:43+a.kind*3,a.hue,a.kind,a.big);if(a.big||random()<.21)boom(a.big)}
 if(elapsed>=2&&count===plan.length&&flies.every(a=>a.done)){finished=elapsed;phase='show';bar=16;
 // Commit before the curtain call so closing the window cannot lose a win.
 if(won&&level===finalIndex){settle();openShow('win')}}
 }else if(phase==='show'){
 let s=elapsed-finished;
 if(!won){if(s>.64)settle();return}
 pan=ease((s-.1)/1.05);
 if(s>.54&&floor((s-.54)*3.2)!==floor((s-.54-dt)*3.2)&&s<2.69){
 let j=floor((s-.54)*3.2);firework([89,310,200,47,344,130,260,337][j],H*(.21+(j%3)*.094),j===2?121:90,palette[j%6],(j+level)%5,true);boom(true)
 }
 if(s>4.15)settle()
 }else if(phase==='result'&&won&&floor(elapsed*.94)!==floor((elapsed-dt)*.94))firework(40+random()*320,72+random()*91,85,palette[floor(random()*6)],level%5)
}
function drawBoard(){
 let y=H-118;
 c.save();c.globalAlpha=clamp(1-pan*1.6);c.translate(0,pan*H*.36);
 let burning=phase!=='aim';
 let hint=(teaching||guide)&&!path.length&&!drag;
 let route=path;
 if(!burning){
 for(let e of plan)if(e.from){
 let a=e.from,b=e.node;c.setLineDash([3,6]);c.lineDashOffset=-t*12;line([a.x,a.y,b.x,b.y],'#ffeab7d9',1.8);
 let u=((t-changeAt)*1.35+3-e.depth*.14)%1;
 twinkle(mix(a.x,b.x,u),mix(a.y,b.y,u),3.9,gold)
 }
 c.setLineDash([]);c.lineDashOffset=0;
 }
 for(let j=1;j<route.length;j++){
 let a=route[j-1],b=route[j],v=[a.x,a.y,b.x,b.y];
 c.save();c.shadowColor='#ff921a';c.shadowBlur=14;line(v,'#ca6213',7);line(v,'#ffce28',4.7);line(v,'#ffffcb',2.2);for(let k=0;k<10;k++){let p=(t*.85+k*.1)%1;twinkle(mix(a.x,b.x,p)+sin(k*30+t)*5,mix(a.y,b.y,p)+cos(k+t*4)*5,1+2*p,'#ffe47c')}back();c.setLineDash([])
 }
 for(let n of nodes){
 let lit=burning&&elapsed>=n.lit,selected=route.includes(n),preview=plan.some(e=>e.node===n);
 let u=n.h,xx=n.x,yy=n.y+sin(t*2+n.id*3)*1.55;
 let h=lit?clamp((elapsed-n.lit)*3):0;
 c.save();
 if(!burning&&((hint&&!routeDemo().includes(n))||(path.length&&!preview&&n!==suggested)))c.globalAlpha*=hint?.88:.76;
 ripple(n,xx,yy,u,lit||selected||preview);
 let f=n.tag==='G'?gold:n.tag==='B'?mint:'#ff8b47';
 glow(xx,yy+u*.39,u*.49,f,.25);
 if(lit||preview||selected)glow(xx,yy,u*.84,selected?gold:f,lit?.8:.45);
 if(!lit){
 if(selected||preview){let r=u*.51+(selected?2*sin(6*t):0);dot(xx,yy,r,null,selected?ivory:'#ffde78b5',selected?2.8:1.3)}
 const scale=(selected?1.08:preview?1.025:1)*(n.tag==='G'?1.05:1.09);
 icon(n.tag,xx,yy,u*scale);
 if(n.tag==='G')twinkle(xx-u*.32,yy-u*.29,4+2*sin(6*t));
 if(selected&&!burning)flame(xx+u*.12,yy-u*.42,.84)
 }else{
 oval(xx,yy+u*.23,u*.34,u*.105,'#984421',gold,1.5);
 for(let j=-2;j<3;j++){place(xx,yy+u*.22,j*.54,u/55);oval(0,-10,6,12,vert(-20,20,ivory,f),gold);back()}
 glow(xx,yy+u*.026,27,f,.94);flame(xx,yy+u*.02,.7);
 if(h<1)oval(xx,yy+u*.29,u*.7*h,u*.33*h,null,'#fffad099',2)
 }
 back()
 }
 if(drag&&path.length&&py<H-89){
   let a=path.at(-1),d=hypot(px-a.x,py-a.y);
   if(d>8){c.save();c.setLineDash([4,5]);line([a.x,a.y,px,py],ivory,1.8);back();matchHead(px,py,.84)}
 }
 if(!burning)teachBoard();
 if(burning){
 for(let e of plan)if(e.from&&elapsed>e.from.lit&&elapsed<e.at){
 let a=e.from,b=e.node,p=clamp((elapsed-a.lit)/(e.at-a.lit)),x=mix(a.x,b.x,p),z=mix(a.y,b.y,p)-sin(p*PI)*19;
 line([a.x,a.y,x,z],gold,2);glow(x,z,14,gold);twinkle(x,z,6)
 }
 }
 back()
}
function trails(){
 for(let a of flies)if(!a.done&&elapsed>a.start){
 let u=(elapsed-a.start)/a.duration;
 for(let j=0;j<14;j++){
 let p=clamp(u-j*.012),x=mix(a.x,a.X,p)+sin(PI*p)*16,y=mix(a.y,a.Y,p);
 dot(x,y,2.4*(1-j/15),j<4?ivory:a.hue);if(!j){glow(x,y,14,a.hue);twinkle(x,y,5)}
 }
 }
}
function button(x,y,w,h,fn){buttons.push({x,y,w,h,fn})}
function plaque(x,y,w,h,dark,border){
 let a=x-w/2,b=y-h/2,q=9;
 let v=[a+q,b,a+w-q,b,a+w,b+q,a+w,b+h-q,a+w-q,b+h,a+q,b+h,a,b+h-q,a,b+q];
 polygon(v,dark,border,1.5)
}
function action(x,y,w,name,fn,red=true){
 place(x,y);c.shadowColor='#28120788';c.shadowBlur=5;c.shadowOffsetY=4;
 plaque(0,0,w,46,red?vert(-23,46,'#ffbc48','#ff5025','#b10f09'):vert(-23,46,'#25a18f','#074755','#062e35'),gold);
 c.shadowColor='transparent';plaque(0,0,w-7,39,null,'#ffe59070');
 for(let i of [-1,1])diamond((w/2-13)*i,0,3,gold);
 text(name,0,1,19,ivory,sans,900,0,w-34);back();button(x,y,w,49,fn)
}
function hud(){
 if(phase==='show'&&won){
 let s=elapsed-finished;
 if(s>1.04){goldenYear(H*.31,s-1.04);text(count===nodes.length?'万家灯火 · 全亮':'新岁安康',200,H*.48,32,ivory,brush,900,3)}
 if(s>1.2){text('轻触查看成绩',200,H-48,15,ivory,sans,700,3);button(200,H*.5,400,H,settle)}
 return
 }
 if(phase==='result')return;
 coachHUD()
}

'use strict';
let px,py,originX,originY;
function scroll(y,h){
 let b=y-h/2;
 rect(23,b+5,354,h,8,'#130e12ad');
 rect(27,b,346,h,3,grad(27,0,373,0,'#d39353','#ffdfa3','#fff0c9','#ffe4aa','#cd8548'));
 rect(36,b+7,328,h-14,2,null,'#b97940',1);
 for(let x of [43,357])for(let z of [b+18,b+h-18])diamond(x,z,6,'#b46a2d');
 for(let z of [b,b+h]){
 rect(11,z-6,378,12,4,vert(z-6,12,'#bc6928','#ffde86','#994320','#633516'));
 rect(24,z-9,352,18,5,vert(z-9,18,'#af4a1b','#f8c361','#cd6623','#6f2515'),gold);
 for(let x of [31,358])rect(x,z-9,11,18,2,'#b62b1f','#832116')
 }
}
function menus(){
 let result=sheet==='result',shop=sheet==='shop',help=sheet==='help',y=result?H*.61:H*.527,h=result?302:shop?322:392,b=y-h/2;
 rect(0,0,400,H,0,result?'#031f2c32':'#0419288c');
 if(result&&won){goldenYear(b*.48,1)}
 scroll(y,h);
 if(result){
 icon('D',66,b+42,79);
 text(won?(count===nodes.length?'全城点亮！':'灯会圆满！'):'还差 '+(board.target-count)+' 盏',221,b+43,33,'#9b2614',brush);
 text('划过 '+path.length+' 盏 ＋ 连锁 '+(count-path.length)+' 盏 ＝ '+count+' 盏',200,b+91,18,ink,sans,900,0,307);
 text('本关最佳 '+data.bests[level]+' 盏   ·   烟花钱 +'+bonus,200,b+128,15,'#884023');
 text(won?(level===11?'十二渡灯火齐明，愿你岁岁平安':(level===0?'下一关，试着连两片没挨在一起的灯':'下一渡 · '+names[level+1])):(path[0].tag==='B'?'青灯不传火，试试从红炮开始':path.length===1?'按住红炮，再拖到另一片灯群':'试试连接还没发光的红炮'),200,b+160,15,ink);
 action(200,b+207,258,won?(level===11?'重看压轴烟花':'去下一渡'):'重新划线',()=>{if(won&&level===11)openShow('result');else enter(won?level+1:level)});
 [['选关',()=>sheet='map'],['工坊',()=>sheet='shop'],[won?'重画':'看提示',()=>{let replay=!won;reset(level);if(replay)startDemo()}]].forEach(([l,f],i)=>{let x=103+97*i;text(l,x,b+261,17,ink);button(x,b+261,90,42,f)});
 return
 }
 text(help?'一根火柴的诀窍':shop?'引线工坊':'烟火十二渡',200,b+38,29,'#812b17',brush);
 if(help){
 for(let i=0;i<3;i++){
 let z=b+92+i*60;icon('RGB'[i],88,z,52);
 text(['红炮 · 传给上下左右','金狮 · 还能斜传、跨一格','青灯 · 会亮，但不传火'][i],127,z,16,ink,sans,800,0,220,'left')
 }
 text('实线是你划的，虚线会自动传火。',200,b+263,15,ink);
 text('松手可撤一步或清空，点「点火」引爆。',200,b+289,14,ink);
 action(122,b+342,143,'看示范',startDemo);action(277,b+342,134,'继续玩',closeSheet,false)
 }else if(shop){
 let price=22+data.extra*13;
 text('烟花钱  '+data.coins,200,b+81,19,'#893a22');
 text('加长引线  ·  '+data.extra+' / 5 级',200,b+117,18,ink);
 text('每级多走 0.22 格，所有灯阵通用',200,b+146,14,ink);
 text(data.extra===5?'已升满':data.coins<price?'再多点亮几盏，赚取差额':'首次点亮和刷新纪录可得烟花钱',200,b+172,13,'#923b21');
 action(200,b+215,248,data.extra===5?'已升满':'升级   '+price+' 钱',()=>{if(data.extra>=5||data.coins<price){note(150);return}data.coins-=price;data.extra++;limit=board.len+.22*data.extra;chime(6);save()},data.coins>=price);
 action(200,b+273,150,'返回',closeSheet,false)
 }else{
 for(let i=0;i<12;i++){let X=88+i%4*75,Y=b+98+floor(i/4)*77,open=i<=data.open;
 plaque(X,Y,62,62,i===level?'#b32a18':open?'#17404a':'#ca9b65','#fff0b6');
 text(''+(i+1),X,Y-10,18,ivory);
 text(!open?'未开':data.bests[i]===levels[i].board.join('').replaceAll('.','').length?'全亮':names[i],X,Y+12,12,open?gold:ivory);
 if(open)button(X,Y,64,66,()=>enter(i))
 }
 if(unlockedShow()){
  action(89,b+334,98,'工坊',()=>sheet='shop',false);
  action(200,b+334,114,'看烟花',()=>openShow('map'));
  action(311,b+334,98,'返回',closeSheet,false)
 }else{
  action(117,b+334,139,'工坊',()=>sheet='shop',false);
  action(281,b+334,139,'返回',closeSheet)
 }
 }
}

function closeSheet(){sheet=phase==='result'?'result':''}
function point(e){let r=cv.getBoundingClientRect();px=(e.clientX-r.left)*400/r.width;py=(e.clientY-r.top)*H/r.height}
let strokeStart=[];
function rollbackStroke(){
 let before=strokeStart;
 clearDraw();
 if(before.length){path=before;predict()}
}
function undoLamp(){
 if(phase!=='aim'||!path.length)return;
 tipT=0;
 path.pop();
 if(path.length)predict();else clearDraw();
 note(390,.16,.12,'triangle',230)
}
function discard(){
 clearDraw();sparks=[];note(320,.18,.12,'triangle',120)
}
function stopBurn(){
 if(phase!=='burn')return;
 phase='aim';count=elapsed=finished=pan=0;won=false;
 blasts=[];flies=[];sparks=[];
 for(let n of nodes)delete n.lit;
 predict();say('已撤回，可修改路线',.88)
}
function clearDraw(){strokeStart=[];resetCue();drag=false;path=[];plan=[];pointer=null;tipT=0}
cv.onpointerdown=e=>{
 if(pointer!==null||!e.isPrimary)return;
 audio();point(e);
 let b=buttons.find(a=>abs(px-a.x)<=a.w/2&&abs(py-a.y)<=a.h/2);
 if(b){buttons=[];note(532,.08,.14);b.fn();render();return}
 if(show||sheet||phase!=='aim')return;
 let n=target(px,py);if(!n){say(path.length?'点灯继续连接，点「清空」重画':teaching?'先按住标着 1 的红炮':'从一盏烟花开始划线');return}
 strokeStart=path.slice();pointer=e.pointerId;cv.setPointerCapture(pointer);drag=true;originX=px;originY=py;add(n)
}
function follow(e){
 point(e);
 if(py>=H-89)return;
 let N=max(1,Math.ceil(hypot(px-originX,py-originY)/10));
 for(let j=1;j<=N;j++){
  let n=target(mix(originX,px,j/N),mix(originY,py,j/N),true);if(n)add(n)
 }
 originX=px;originY=py
}
cv.onpointermove=e=>{if(e.pointerId===pointer&&drag)follow(e)};
cv.onpointerup=e=>{
 if(e.pointerId!==pointer)return;
 follow(e);drag=false;pointer=null;strokeStart=[];
 if(py>=H-89)discard();else add(target(px,py));
 render()
};
cv.onpointercancel=e=>{if(e.pointerId===pointer)rollbackStroke()};
addEventListener('keydown',e=>{
 if(sheet||show||drag||e.repeat)return;
 if(e.key==='Escape'&&phase==='burn')stopBurn();
 else if(phase==='aim'&&path.length){
  if(e.key==='Escape')discard();
  else if(e.key==='Backspace'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')){e.preventDefault();undoLamp()}
 }
});
function render(){
 buttons=[];
 if(show){drawFinale();return}
 let rise=pan*(H*.72-horizon);
 scene(horizon,rise);
 if(pan<.65)drawBoard();
 skyFX(horizon+rise);trails();drawSparks();
 if(sheet)menus();else hud()
}
let last=0;
function frame(now){
 dt=clamp((now-last)/1000,0,.054);last=now;
 if(!document.hidden){t+=dt;anim();render()}
 requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(drag)rollbackStroke();ac?.suspend()}else ac?.resume()});
addEventListener('resize',()=>{if(drag)rollbackStroke();fit()});
river.src='river.png';sprites.src='lights.png';
Promise.all([river.decode(),sprites.decode()]).then(()=>{fit();reset();if(previewOnly)openShow('preview',true);document.querySelector('#wait').remove();requestAnimationFrame(frame)}).catch(()=>document.querySelector('#wait').textContent='请完整解压资源后打开')


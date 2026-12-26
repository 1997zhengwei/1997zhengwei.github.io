'use strict';
// 引导只读本局真实的传火结果。手划的实线与自动接力的虚线分开显示。
let teaching=false, suggested=null, cueStart=0, changeAt=0, completedAt=0;
function lessonStart(){
 teaching=level===0 && data.open===0;
 guide=false;resetCue()
}
function resetCue(){suggested=null;cueStart=t;changeAt=t;completedAt=0}
function routeDemo(){return teaching?[nodes[5],nodes[8]]:board.solution.map(i=>nodes[i])}
function startDemo(){
 sheet='';clearDraw();teaching=level===0;guide=!teaching;cueStart=t
}
function hasGoal(){return plan.length>=board.target}
function afterChoice(){
 changeAt=t;suggested=null;
 if(hasGoal()){
  if(guide&&plan.length<nodes.length&&path.every((node,i)=>node.id===board.solution[i]))suggested=nodes[board.solution[path.length]];
  if(!completedAt){completedAt=t;chime(7,.11)}
  return
 }
 completedAt=0;
 if(guide&&path.length&&path.every((node,i)=>node.id===board.solution[i])){
   suggested=nodes[board.solution[path.length]];return
 }
 if(!teaching||!path.length)return;
 const a=path.at(-1);
 if(a===nodes[5]&&path.length===1){suggested=nodes[8];return}
 // 如果起手不同，优先推荐能补足目标的邻灯，而不是强制重走示范。
 let best=plan.length;
 for(const b of a.links){
  if(path.includes(b)||Fire.length([...path,b])>limit+.0001)continue;
  const n=Fire.burn([...path,b]).length;
  if(n>best){best=n;suggested=b}
 }
}
function routeControls(by,ready){
 let left=Math.max(0,limit-Fire.length(path));
 text('引线',39,by+15,14,ivory);
 rect(65,by+10,148,10,5,'#08141b',gold,.9);
 if(left>.001)rect(66,by+11,146*left/limit,8,4,grad(66,0,212,0,'#ec4c24',gold));
 text(left.toFixed(2)+' 格',246,by+15,14,ivory);
 text(ready?'可点火':'还差 '+(board.target-plan.length)+' 盏',337,by+15,16,ready?mint:gold);
 action(68,by+54,105,'撤一步',undoLamp,false);
 action(181,by+54,101,'清空',discard,false);
 const locked=!ready&&(teaching||guide);
 if(locked){
  plaque(318,by+54,130,46,'#243c41','#8f9b93');
  text('继续连灯',318,by+54,17,'#cfdbd6');
  button(318,by+54,130,49,()=>say(suggested?'点箭头指向的灯继续连接':'可点「撤一步」换个方向'))
 }else action(318,by+54,130,'点火',startBurn)
}
function hand(x,y,scale){
 place(x,y,-.28,scale);c.shadowColor='#180a07aa';c.shadowBlur=6;c.shadowOffsetY=3;
 c.beginPath();c.moveTo(-4,20);c.lineTo(-4,4);c.bezierCurveTo(-4,-2,4,-2,4,4);c.lineTo(4,13);
 c.bezierCurveTo(5,9,11,9,12,14);c.bezierCurveTo(14,11,19,12,20,16);c.bezierCurveTo(24,14,28,18,28,22);
 c.quadraticCurveTo(29,31,23,40);c.lineTo(5,40);c.lineTo(-11,23);c.bezierCurveTo(-15,17,-10,14,-4,20);shape('#fff4dc','#5c2413',1.9);
 c.shadowColor='transparent';rect(3,37,23,7,3,'#b32c18',gold,1.8);back()
}
function arrow(a,b,alpha=1){
 const angle=Math.atan2(b.y-a.y,b.x-a.x),length=hypot(b.x-a.x,b.y-a.y);
 place(a.x,a.y,angle);
 c.globalAlpha*=alpha;
 let start=a.h*.35,stop=length-b.h*.42;
 if(stop-start>10){
  line([start,0,stop,0],'#623209',7);line([start,0,stop,0],gold,4);
  c.setLineDash([5,8]);c.lineDashOffset=-t*24;line([start,0,stop,0],ivory,2.3);c.setLineDash([]);
  polygon([stop+5,0,stop-8,8,stop-8,-8],gold,'#754115')
 }
 back()
}
function numberBadge(n,num){
 let x=n.x+n.h*.37,y=n.y-n.h*.32;
 dot(x,y,12,'#ad2413',ivory,1.5);text(num,x,y,15,ivory)
}
function spotlight(n){
 const radius=n.h*.53+sin(5*t)*2;glow(n.x,n.y,radius*1.6,gold,.4);
 dot(n.x,n.y,radius,null,'#ffda66',2.3);
 dot(n.x,n.y,radius+4,null,'#fff3c477',1.2)
}
function teachBoard(){
 if(phase!=='aim')return;
 if(!path.length&&(teaching||guide)){
  let r=routeDemo(),v=(t-cueStart)%(1.1*(r.length-1)+1.2);
  for(let j=1;j<r.length;j++)arrow(r[j-1],r[j]);
  r.forEach((n,i)=>{spotlight(n);numberBadge(n,i+1)});
  let h=clamp((v-.48)/1.1,0,r.length-1),j=min(floor(h),r.length-2);
  let a=r[j],b=r[j+1],u=h-j;
  let x=mix(a.x,b.x,u),y=mix(a.y,b.y,u);
  c.save();c.globalAlpha=clamp((v+.04)*6)*clamp((1.1*(r.length-1)+1.2-v)*3.9);
  dot(x,y,10,'#ffffff4c',ivory,1.7);hand(x,y,clamp(size/69,.72,1.06));back()
 }else if(path.length&&suggested&&(!drag||py<H-89)){
  arrow(path.at(-1),suggested);spotlight(suggested);numberBadge(suggested,path.length+1)
 }
}
function aimCaption(){
 let n=plan.length,gap=board.target-n;
 if(py>=H-89)return ['松手清空整条路线','移回水面可继续划线'];
 if(gap<=0&&guide&&suggested)return ['松手预览，或继续连 '+(path.length+1)+' 号','再接金色箭头指向的灯，挑战全亮'];
 if(gap<=0)return ['松手后，点「点火」',n===nodes.length?'全城 '+n+' 盏都能点亮':'已经达标，也可以继续挑战全亮'];
 if(guide&&suggested)return ['继续拖到 '+(path.length+1)+' 号灯','也可以松手后逐盏点击'];
 if(teaching&&suggested){
  let tag={G:'金狮',R:'红炮',B:'青灯'}[suggested.tag];
  return ['接着连到'+tag, path[0].tag==='B'?'青灯会亮，但火传不出去':'还差 '+gap+' 盏就能过关']
 }
 if(teaching)return ['往回滑，换一条路','沿原路撤销，拖到底部取消'];
 if(path.length===1&&path[0].tag==='B')return ['青灯不传火，接一枚红炮','还差 '+gap+' 盏 · 沿原路滑回可撤销'];
 return ['再带亮 '+gap+' 盏','优先连没发光的红炮或金狮']
}
function coachHUD(){
 let topY=horizon+12,by=H-91,n=plan.length;
 let lit=phase==='aim'?n:count,ready=lit>=board.target;
 if(phase==='aim'&&!path.length&&tipT<=0)logo(horizon*.49,clamp(horizon/220,.7,1));
 if(phase==='aim'&&path.length){
  let y=horizon*.52;
  plaque(209,y,282,65,'#062733ef',ready?mint:gold);
  text('划过 '+path.length+' 盏  ＋  连锁 '+(n-path.length)+' 盏',209,y-12,16,ivory);
  let why={R:'红炮会向上下左右传火',B:'青灯会亮，火传不过去',G:'金狮能把火传到两格外'};
  let prompt=ready?(drag?'达标！松手预览':'已达标，点火或继续连灯'):why[path.at(-1).tag];
  if(!drag&&!ready)prompt=suggested?'跟着箭头，点下一盏灯':path.at(-1).tag==='B'?'青灯不传火，试试红炮':'点下一盏灯，或撤回重连';
  text(prompt,209,y+14,18,ready?mint:gold)
 }
 if(phase==='burn'&&count>1)text('点亮 '+count+' 盏',200,70,28,gold,brush,800,3);
 let active=path.length>0||phase!=='aim';
 plaque(200,topY,active?286:266,35,'#062c39f2',ready?mint:gold);
 text(active?'目标 '+board.target+' 盏':(level+1)+' · '+names[level],127,topY,16,ivory,sans,800,0,103);
 diamond(187,topY,4,gold);
 text(active?(phase==='aim'?'预计亮 ':'已亮 ')+lit+' 盏':'点亮 '+board.target+' 盏过关',252,topY,16,ready?mint:gold,sans,900,0,133);
 rect(0,by-16,400,110,0,vert(by-16,110,'#001a2800','#042531','#021c27'));
 if(phase==='aim'&&path.length&&!drag){
  routeControls(by,ready);
  if(tipT>0){plaque(209,horizon*.52,300,65,'#04242eff',gold);text(tip,209,horizon*.52,16,ivory,sans,800,0,275)}
  return
 }
 if(phase!=='burn')icon('D',46,by+43+2*sin(t*3),83);
 if(phase==='aim'){
  if(!drag&&teaching){
   text('按住 ① 红炮，拖到 ② 金狮',235,by+30,21,gold,sans,900,0,300);
   text('松手预览，确认后点「点火」',236,by+63,15,ivory,sans,800,0,301)
  }else{
   let fraction=clamp(1-Fire.length(path)/limit);
   text('引线',112,by+19,14,ivory);
   rect(136,by+14,176,10,5,'#08141b',gold,.8);
   if(fraction>.002)rect(137,by+15,174*fraction,8,4,grad(136,0,310,0,'#ec4c24',gold));
   text(max(0,limit-Fire.length(path)).toFixed(2)+' 格',353,by+19,14,gold);
   let [a,b]=drag?aimCaption():guide?['按数字顺序连起来','松手可修改，点火后沿虚线传火']:level===1?['试着串起两片灯群','不必每盏都划到 · 点左上角 ? 看示范']:['逐盏点选或划线，松手预览','红炮传相邻 · 金狮跳两格 · 青灯不传火'];
   text(a,235,by+49,19,ready?mint:gold,sans,900,0,294);
   text(b,235,by+74,13,ivory,sans,650,0,301)
  }
  if(!drag)for(let [Y,l,f] of [[30,'☰',()=>sheet='map'],[74,data.mute?'×':'♫',()=>{data.mute=!data.mute;if(master)master.gain.value=data.mute?0:.57;save();chime(4)}],[118,'?',()=>sheet='help']]){
    dot(27,Y,17,'#062435ce',gold,1.1);text(l,27,Y,17,ivory);button(27,Y,44,43,f)
  }
 }else{
  if(phase==='burn')action(89,by+50,142,'撤回点火',stopBurn,false);
  const center=phase==='burn'?277:235;
  text('划过 '+path.length+' 盏，带亮 '+(plan.length-path.length)+' 盏',center,by+31,18,gold);
  text(ready?'目标达成！':teaching?'看，火星在灯之间接力':'火星沿虚线传递',center,by+64,15,ivory)
 }
 if(tipT>0){let y=drag?horizon*.52:horizon*.51;plaque(205,y,296,drag?65:42,'#04242eff',gold);text(tip,205,y,16,ivory,sans,800,0,279)}
}


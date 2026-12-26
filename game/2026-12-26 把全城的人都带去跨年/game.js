function festival(){
 let k=started?ending:1-intro;
 if(!k)return;
 c.save();c.globalAlpha=k;c.globalCompositeOperation='lighter';
 for(let j=0;j<21;j++){
  let x=200+sin(67*j+time*.38)*198,y=H*(.083+.65*((j*.364+time*.131)%1));
  if(abs(x-200)<81&&y>H*.22&&y<H*.58)continue;
  let r=abs(sin(time*2+j))*3.4;glow(x,y,r*4+.1,'#ff9d2d',.26);star(x,y,r+.1,lemon)
 }
 for(let s of [-1,1]){
  let u=project(58*s,47,-70);glow(u.x,u.y,35,'#ff5724',.35);
  let v=project(22*s,9,158);glow(v.x,v.y,43,'#ff5d29',.15);
  if(celebrate){
   let o=project(s*43,8,76);glow(o.x,o.y,52,'#ff872a',.67);
   for(let i=0;i<50;i++){
    let p=(time*.79+i*.646)%1,u=p*54*sin(i*43),v=(2*p-p*p)*(120+63*sin(i*2.14));
    let x=o.x+s*(p*20+u),y=o.y-v;
    c.globalAlpha=k*(1-p);line([x,y,x-u*.038,y+11*(1-p)],i%2?gold:cream,1.36);
    star(x,y,2.5,cream)
   }
  }
 }
 c.restore()
}
function titleText(s,y,size,w,f){
 local(200,y,-.055);c.transform(1,0,-.12,1,0,0);
 c.font='1000 '+size+'px "HYZhongHeiTi-197","Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
 c.lineJoin='round';for(let [h,col,sw] of [[6,'#2a0b2d',15],[4,'#ca2035',12],[0,'#81112b',10],[0,'#ff581e',6]]){
  c.lineWidth=sw;c.strokeStyle=col;c.strokeText(s,0,h,w)}
 c.fillStyle=f?vert(-size*.45,size,'#ffffdb','#ffea6b','#ffac19'):vert(-size*.5,size,'#ffffff','#fff2c5');c.lineWidth=1.1;c.strokeStyle=c.fillStyle;c.strokeText(s,0,0,w);c.fillText(s,0,0,w);end()
}
function invitation(){
 let y=H*.757;
 badge('第 '+(save.lv+1)+' 关  ·  '+gig.name,112,81,gig.color,192,16);
 if(save.lv>0)txt('55 秒 · 召集 '+quota+' 人回舞台',112,110,14,cream,850,'center',4);
 badge('选关  ›',346,81,lemon,77,15);hot(301,60,94,45,()=>{if(mode==='play'){mode='levels';page=floor(save.lv/8)}});
 rect(0,H*.57,400,H*.43,0,vert(H*.57,H*.43,'#230c3800','#240b39a8','#180822ef'));
 let sz=min(1,H/750);
 titleText('把全城的人',y-26*sz,39*sz,288);titleText('都带去跨年！',y+22*sz,50*sz,344,true);
 for(let k of [-1,1]){star(200+k*133*sz,y-29*sz,10+sin(time*4)*3,lemon);star(200+k*148*sz,y-40*sz,4,cream)}
 let a=H-47;
 if(H<=670&&save.lv===0)txt('55 秒 · 召集 '+quota+' 人回舞台',112,110,14,cream,850,'center',4);
 if(H>670)txt(save.lv>0?gig.hint:'55 秒召集 '+quota+' 人，零点前赶回舞台',200,(y+a)/2+16,15,cream,900,'center',3);
 rect(57,a-24,286,52,26,'#961a3b');rect(57,a-26,286,49,25,vert(a-26,49,'#ff6740','#ed2138','#ca1837'),lemon,2.3);
 txt('按住拖动，带大家出发',214,a-1,18,'#fff9d0',950);
 local(89+sin(time*4)*7,a);dot(0,0,14+sin(time*4)*2,null,'#ffeeba99',1.8);dot(0,0,7,lemon);poly([-18,0,-12,-4,-12,4],lemon);poly([18,0,12,-4,12,4],lemon);end()
}
function badge(s,x,y,f,w=80,sz=14){
 rect(x-w/2,y-13,w,26,10,'#1c0b30e8',f,1.5);txt(s,x,y,sz,f,900,'center',0,w-6)
}
function streetMap(id,x,y,k,f,width){
 c.save();c.strokeStyle=f;c.lineWidth=width;c.beginPath();
 for(let l of maps[id].roads){
  l.forEach(([a,b],i)=>{if(i)c.lineTo(x+a*k,y+b*k);else c.moveTo(x+a*k,y+b*k)})
 }
 c.stroke();c.restore()
}
function radar(){
 const x=346,y=145,k=40/EDGE;
 rect(x-44,y-44,88,88,17,'#170d32d9','#ffdf8988',1.3);
 streetMap(gig.id,x,y,k,gig.color+"85",1.3);
 if(me.squad.length>30){
  c.save();c.lineJoin='round';c.lineCap='round';
  c.beginPath();c.moveTo(x+me.x*k,y+me.y*k);
  let tail=38+(17.36-me.density*4.4)*(me.squad.length<221?sqrt(me.squad.length+4)-2:13+(me.squad.length-221)/31);
  for(let p of trail){if(travel-p.s>tail)break;c.lineTo(x+p.x*k,y+p.y*k)}
  c.lineWidth=3.3;c.strokeStyle='#1cffe3a6';c.stroke();c.restore()
 }
 dot(x,y,6,'#ffd33642',gold,1.4);
 for(let p of spots)dot(x+p.x*k,y+p.y*k,p.t?1.4:bonus(p)>68?3:2.1,p.t?'#9286a8':(gig.id===1?p.i%8===hotSpot:bonus(p)>=68)?gold:cream);
 for(let p of teams.slice(1))dot(x+p.x*k,y+p.y*k,3.2,p.f);
 dot(x+me.x*k,y+me.y*k,4.2,aqua,cream,1.6)
}
function effectsOfTour(){
 if(snowing||gig.id===3){
  for(let i=0;i<(snowing?85:31);i++){
   let x=(i*177.82+sin(i*4+time)*21+420)%420-10,y=(i*71.28+time*(42+i%9*5))%H;
   c.save();c.globalAlpha=.49+.32*sin(i+time);
   if(snowing){
    if(i%7)dot(x,y,.8+i%3*.58,cream);else star(x,y,5,cream,6,time+i)
   }else{local(x,y,time*2+i);oval(0,0,2,4,'#ffadc9');end()}
   c.restore()
  }
 }
 if(boost||encore||chain){
  c.save();
  for(let i=0;i<39;i++){
   let a=i*2.4,l=(i*.22+time*1.52)%1,r=137+l*93;
   c.globalAlpha=.51*sin(l*PI);
   line([200+cos(a)*r,H*(.5+sin(a)*r/400),200+cos(a)*(r+31),H*(.5+sin(a)*(r+31)/400)],boost?mint:encore?gold:'#ffa4ee',1+i%3)
  }c.restore()
 }
}
function earnings(){
 const r=rewards(me.n,quota,save.lv),met=me.n>=quota;
 rect(13,62,279,76,16,'#1b0b37f0','#ffda8977',1);
 txt(me.n+' / '+quota+' 人',26,79,17,met?aqua:cream,900,'left');
 txt(home()?'已在金圈':'回到金圈',278,79,14,home()?mint:gold,900,'right');
 rect(26,94,252,6,3,'#513252');rect(26,94,max(5,252*min(1,me.n/quota)),6,3,met?mint:gold);
 if(met){
  if(me.bonusAt!==undefined&&elapsed-me.bonusAt<.8){
   let fade=1-(elapsed-me.bonusAt)/.8;c.save();c.globalAlpha=fade;
   rect(20,105,133,24,9,'#a85a22',gold,1);c.restore()
  }
  txt('通关 '+r.base+'  +  奖金 '+r.bonus,26,117,13,gold,900,'left',0,120);
  txt('再招 '+r.remaining+' 人 +1 币',278,117,13,cream,850,'right',0,123)
 }else{
  txt('通关 +'+r.base+' 币',26,117,14,gold,900,'left');
  txt('每超 '+BONUS_STEP+' 人再奖 1 币',278,117,13,cream,850,'right')
 }
}
function indicators(){
 effectsOfTour();
 for(let p of spots){
  let u=project(p.x,24,p.y);if(returning&&home()&&left<4)continue;if(!u.ok||u.y<128||u.y>H-65||abs(u.x-200)>194||dist(me,p)<49)continue;
  if(teams.slice(1).some(a=>dist(a,p)<75)||u.y<210&&u.x>265||abs(u.x-200)<80&&abs(u.y-H*.55)<67)continue;
  let x=clamp(u.x,48,352);badge(p.t?ceil(p.t)+' s':p.name+' +'+bonus(p),x,u.y,p.t?'#d9cef1':gold,p.t?49:92,13);
  poly([x-5,u.y+14,x+5,u.y+14,x,u.y+20],p.t?'#d9cef1':gold)
 }
 for(let p of teams.slice(1)){
  let u=project(p.x,38,p.y);if(!u.ok||u.y<95||u.y>H-42||abs(u.x-200)>215)continue;
  if(u.y<186&&u.x<248||u.y<200&&u.x>259)continue;let tag=rivalState(p);
  if(p.windup){
   let b=project(p.x,1,p.y),e=project(p.x+158*p.dx,1,p.y+158*p.dy);
   line([b.x,b.y,e.x,e.y],'#ff425756',14);line([b.x,b.y,e.x,e.y],lemon,2);dot(e.x,e.y,9,null,gold,2)
  }
  let x=clamp(u.x,57,343);badge((tag?tag+' ':'')+(p.n<=me.n?'抢 ':'躲 ')+p.n,x,u.y,p.n<=me.n?mint:'#ff8092',tag?110:74,15)
 }
 if(!home()){
  let next=guide(me),q=atan2((next.y-me.y)*.81,next.x-me.x),float=project(me.x,12,me.y),
    ox=mix(200,clamp(float.x,114,286),intro),oy=mix(H*.53,clamp(float.y,197,H-145),intro),
    range=min(130,(cos(q)>0?367-ox:ox-33)/max(.001,abs(cos(q))),(sin(q)>0?H-89-oy:oy-167)/max(.001,abs(sin(q)))),
    x=ox+cos(q)*range,y=oy+sin(q)*range;
  if(returning){
   for(let i=0;i<3;i++){
    let d=range*(.46+((time*57+i*18)%54)/130);
    local(ox+cos(q)*d,oy+sin(q)*d,q);line([-4,-6,1,0,-4,6],navy,6);line([-4,-6,1,0,-4,6],gold,3);end()
   }
  }
  local(x,y,q,1+.06*sin(time*6));poly([16,0,-10,11,-5,0,-10,-11],gold,navy,2.4);end();txt('舞台',x,y+23,13,lemon,900,'center',3)
 }
 radar();
 earnings();
 badge('剩 '+ceil(left)+' 秒',155,31,left<=10?'#ff7590':gold,89,17);
 if(down&&aim){c.save();c.globalAlpha=py<H*.7?.42:.73;dot(aim.x,aim.y,39,'#140d33a9',cream);dot(px,py,18,'#ffe296db');c.restore()}
 if(returning&&left<=3&&home()&&me.n>=quota){
  let k=left-floor(left);
  local(200,max(191,H*.29),0,1+.25*k);txt(ceil(left),0,0,46,lemon,1000,'center',7);end()
 }
 txt('第 '+(save.lv+1)+' 关 · '+gig.name,19,153,14,gig.color,900,'left',4);
 let label=returning?home()&&me.n>=quota?'已到场！守住金圈，等零点':me.n<quota?'还差 '+(quota-me.n)+' 人，别忘了回金圈':'跟着金箭头回舞台！':elapsed<5?'靠近路人组队 · 冲进亮圈招人':me.n>=quota?'人数达标 · 零点时留在中央金圈':'抢小队，躲大队 · 金箭头指向舞台';
 if(!returning&&elapsed>=5&&elapsed<8)label=opponentTips[gig.id];
 else if(!returning&&(elapsed<5&&save.lv>0||boost||chain||snowing||encore||gig.id===1||floor(elapsed)%10<3&&elapsed>6))label=eventLabel();
 pill(label,200,H-36,328,returning?cream:gold,15);
 if(flash)rect(0,0,400,H,0,'#ff162429')
}
function draw(){
 camera();skyShow();animateCity();actors();renderer.render(scene,eye);
 festival();if(ending>0&&ending<1){c.save();c.globalAlpha=Math.exp(-(((ending-.49)*8)**2));rect(0,0,400,H,0,'#fff5cf');c.restore()}
 if(!started)invitation();
 else if(celebrate){
  if(celebrate>1.1&&mode==='play'){
   titleText('新年快乐！',H*.76,49,318,true);
   txt('愿每一次奔赴，都有人同行',200,H*.76+55,18,cream,900,'center',5);
   txt('轻触查看成绩',200,H-32,14,gold,900,'center',4)
  }
 }else if(mode==='play')indicators()
}
let page=0;
function levelsPanel(){
 let top=H*.5-204,highest=max(save.lv,save.open||0),base=page*8;
 rect(0,0,400,H,0,'#0a0823bb');rect(18,top,364,408,24,vert(top,408,'#591e4d','#1a1236'),gold,2);
 txt('第 '+(page+1)+' 轮 · 全城巡演',200,top+35,22,lemon);
 for(let i=0;i<8;i++){
  let lv=base+i,g=chapter(lv),x=i%2?284:116,y=top+94+floor(i/2)*73,open=lv<=highest;
  rect(x-78,y-30,156,61,13,lv===save.lv?'#822b51':'#1d1538',open?g.color:'#67476a',1.5);
  streetMap(g.id,x-52,y,.026,open?g.color:'#ad8fa7',1.1);
  txt((lv+1)+'  '+g.name,x+19,y-9,15,open?g.color:'#ad8fa7');
  txt(open?maps[g.id].name+' · '+g.goal+'人':'通关上一关解锁',x+19,y+13,11,open?cream:'#a38a9b');
  if(open)hot(x-78,y-30,156,61,()=>{save.open=highest;save.lv=lv;store();restart()})
 }
 if(page>0)btn('上一轮',82,top+367,90,38,()=>page--,aqua,14);
 btn('返回',200,top+367,103,38,()=>mode='play',gold);
 if(highest>=base+8)btn('下一轮',318,top+367,90,38,()=>page++,aqua,14)
}
boot();buildCity();createActors();document.querySelector('#loading').remove();frame(0);
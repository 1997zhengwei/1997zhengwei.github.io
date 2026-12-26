// Eight concerts. Subsequent tours keep the stage mechanic but rotate hot spots.
const EDGE=728, HALO=620;
const tour=[
 ['灯火初上','外圈金色舞池一次招募 68 人',360,'#ffbc48','#bf2154'],
 ['流光追逐','追金色舞池 · 每 7 秒换位，三倍招募',500,'#62efff','#15388a'],
 ['极速电音','冲进舞池 · 获得 4 秒加速',670,'#61ffbd','#007e84'],
 ['樱色派对','连续进不同舞池 · 6 秒内奖励翻倍',800,'#ff9adb','#9b3678'],
 ['海湾狂欢','外圈舞池翻倍 · 小心对手抢先',960,'#66c2ff','#2946a2'],
 ['雪夜集结','每 12 秒下雪 · 雪中路人双倍',1150,'#d4fcff','#4675b3'],
 ['金狮挑战','躲开金狮队 · 反超后抢它的人',1230,'#ffe077','#a4421d'],
 ['零点盛典','最后 20 秒 · 全城招募翻倍',1490,'#ff744d','#9e1645']
];
function chapter(lv){
 let id=lv%8,lap=floor(lv/8),[name,hint,goal,color,skyColor]=tour[id];
 return {id,lap,name,hint,color,skyColor,goal:goal+(lap?max(0,1350-goal)+min(850,lap*110):0),
  speed:min(126,66+lv*7),count:min(6,3+floor((lv+1)/2)),power:min(9,lv<6?lv:lv-1)}
}
let gig,boost,chain,prevSpot,snowing,encore,hotSpot;
function eventTick(){
 let old=snowing;boost=max(0,boost-dt);chain=max(0,chain-dt);
 snowing=gig.id===5&&elapsed%12>=6;
 if(!old&&snowing)bell(8);
 if(gig.id===7&&left<=20&&!encore){encore=true;tip('黄金 20 秒 · 全城双倍！')}
 hotSpot=(floor(elapsed/7)*3+2+gig.lap)%8
}
function bonus(p){
 let extra=gig.id===1&&(p.i===hotSpot||p.i===hotSpot+8)?3:
  gig.id===3&&chain>0&&prevSpot!==p.i||gig.id===4&&p.i>=8||encore?2:1;
 return (p.i>=8?68:18+p.i*3)*extra
}
function takeStage(p){
 let n=bonus(p);
 if(gig.id===2)boost=4;
 if(gig.id===3){chain=6;prevSpot=p.i}
 return n
}
function eventLabel(){
 if(boost>0)return '花车加速！  '+ceil(boost)+' 秒';
 if(chain>0)return '下一座舞池双倍 · 还剩 '+ceil(chain)+' 秒';
 if(snowing)return '雪夜双倍招募 · '+ceil(12-elapsed%12)+' 秒';
 if(encore)return '全城双倍招募！';
 if(gig.id===1)return '追逐金色舞池 · '+ceil(7-elapsed%7)+' 秒后换位';
 return gig.hint
}
// Abilities have readable windows. The player can still outgrow any team.
const opponentTips=[
 '对手会就近招人，遇强会撤退',
 '追光队会优先抢三倍舞池',
 '冲刺队进舞池后加速 2.5 秒',
 '接力队连进舞池会多招 14 人',
 '海湾队会巡守外圈，提早绕开',
 '雪中对手招募范围扩大 24',
 '金狮蓄力后会向前冲锋',
 '最后 20 秒，强队提前拦截'
];
function rivalReach(a){return snowing?24:0}
function rivalCollect(a,p){
 let extra=0;
 if(gig.id===2)a.dash=2.5;
 if(gig.id===3){if(a.relay>0)extra=14;a.relay=6}
 return 9+gig.power+extra
}
function rivalState(a){
 if(a.windup>0)return '蓄力';
 if(a.charge>0||a.dash>0)return '冲刺';
 if(a.relay>0)return '接力';
 if(a.guard)return '巡守';
 if(a.cut)return '拦截';
 if(gig.id===1&&a.dest&&a.dest.i%8===hotSpot)return '追光';
 if(snowing)return '扩圈';
 return a.boss?'金狮':''
}
function rivals(){
 return Array.from({length:gig.count},(_,i)=>{
  let n=[10,24,42,48,73,108][i]+round(gig.power**1.4*(i+1)*.85),boss=gig.id===6&&i===0;
  let start=[[0,5,6],[7,3,11,12],[4,0,14,8],[1,4,6,15,11],[12,15,6,11,9],[0,4,6,9,11,13],[0,5,6,11,9,15],[3,7,12,9,13,15]][gig.id];
  let p=spots[start[i]??[0,5,6,11,9,15][i]];
  return {x:p.x,y:p.y,n:boss?455+min(gig.lap,6)*44:n,f:boss?gold:[pink,'#ff983e','#cd86ff','#b4f05b','#56acff','#ff5544'][i],
    cd:0,id:i,boss,squad:[],dash:0,relay:0,charge:0,windup:0,ready:0,guard:gig.id===4&&i!==2,cut:false,plan:0,speed:gig.speed+(i%3)*4+(boss?9:0)}
 })
}
function driveRival(a){
 a.plan-=dt;a.dash=max(0,a.dash-dt);a.relay=max(0,a.relay-dt);a.cut=false;
 if(a.boss){
  a.ready=max(0,a.ready-dt);
  if(a.cd||me.cd){a.windup=0;a.charge=0}
  if(a.windup>0){
   a.windup=max(0,a.windup-dt);
   if(!a.windup)a.charge=.82;
   return
  }
  if(a.charge>0){
   a.charge=max(0,a.charge-dt);walk(a,a.dx,a.dy,197);return
  }
  let range=dist(me,a);
  if(elapsed>9&&!a.ready&&!a.cd&&!me.cd&&range>130&&range<311&&a.n>me.n&&direct(a,me,16)){
   a.windup=1.18;a.ready=8.2;a.dx=(me.x-a.x)/range;a.dy=(me.y-a.y)/range;return
  }
 }
 let d=dist(me,a),danger=a.n<me.n,lock=elapsed>8&&d<(a.boss?286:136+gig.power*15)&&!a.cd;
 if(a.plan<=0||!a.dest||a.dest.t||dist(a,a.dest)<15){
  let best=-Infinity;
  for(let p of spots){
   if(p.t||!direct(a,p,16))continue;
   let cost=dist(p,a),score=R()*125-cost*.34+bonus(p)*(.7+gig.power*.09);
   if(gig.id===1&&p.i%8===hotSpot)score+=300;
   if(gig.id===3&&a.relay)score-=cost*.5;
   if(a.guard)score+=p.i>=8?300:-70;
   if(a.cd||danger&&lock)score+=dist(me,p)*.58;
   if(score>best){best=score;a.dest=p}
  }
  if(best===-Infinity)a.dest=origin;
  a.plan=.75+R()*.85
 }
 let chasing=me.cd<=0&&lock&&!danger&&direct(a,me,16)&&(!a.guard||hypot(me.x,me.y)>395);
 let x=chasing?me.x:a.dest.x,y=chasing?me.y:a.dest.y;
 if(encore&&!danger&&d<365&&d>118&&!me.cd&&!a.cd&&!home()&&down){
  let intercept={x:me.x+sin(turn)*86,y:me.y+cos(turn)*86};
  if(direct(a,intercept,16)){a.cut=true;x=intercept.x;y=intercept.y}
 }
 if(lock&&danger||a.cd>1.6||me.cd>2.95&&d<240){x+=1.7*(a.x-me.x);y+=1.7*(a.y-me.y)}
 walk(a,x-a.x,y-a.y,a.speed*(a.dash?1.32:a.cut?1.15:chasing?1.09:1))
}
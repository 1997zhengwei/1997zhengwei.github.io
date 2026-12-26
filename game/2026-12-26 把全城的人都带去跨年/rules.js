// World units use x to the right and y towards the player (Three.js z).
const CROWD_LIMIT=4096;
let me,teams,fans,started,left,cam,spots,aim,returning,combo,quota,celebrate,elapsed,flash,join,turn,blocks,trail,travel;
const signs=['霓虹夜市','星光露台','冰上舞池','音乐学院','灯光秀','露天剧场','艺术中心','美食街'];
const radius=n=>31+sqrt(n)*3.7, home=()=>hypot(me.x,me.y)<116;
const origin={x:0,y:0};
let district;
function layout(){
 district=maps[gig.id];
 blocks=[{x:0,y:-88,w:74,h:18,stage:true}];
 district.houses.forEach(([x,y],k)=>{
  let w=k%3===0?34:49;
  blocks.push({x,y,w,h:w,i:floor(k/3),outer:w>34})
 })
}
const bins=new Map();
function indexBlocks(){
 bins.clear();
 for(let b of blocks){
  for(let i=floor((b.x-b.w-27)/80);i<=floor((b.x+b.w+27)/80);i++)
   for(let j=floor((b.y-b.h-27)/80);j<=floor((b.y+b.h+27)/80);j++){
    let key=i*64+j;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(b)
   }
 }
}
function obstruct(x,y,pad=0){
 let near=bins.get(floor(x/80)*64+floor(y/80));if(!near)return;
 for(let b of near)if(abs(x-b.x)<b.w+pad&&abs(y-b.y)<b.h+pad)return b
}
// Visibility graph of padded corners. The arrow points to the next visible bend.
let ways;
function direct(u,v,pad=19.99){
 for(let b of blocks){
  let dx=v.x-u.x,dy=v.y-u.y,w=b.w+pad,h=b.h+pad;
  if(min(u.x,v.x)>=b.x+w||max(u.x,v.x)<=b.x-w||min(u.y,v.y)>=b.y+h||max(u.y,v.y)<=b.y-h)continue;
  if(!dx||!dy)return false;
  let a=(b.x-w-u.x)/dx,c=(b.x+w-u.x)/dx,e=(b.y-h-u.y)/dy,f=(b.y+h-u.y)/dy;
  if(max(min(a,c),min(e,f),0)<min(max(a,c),max(e,f),1))return false
 }
 return true
}
function buildWays(){
 ways=[{x:0,y:0,cost:0}];
 for(let b of blocks)for(let s of [-1,1])for(let t of [-1,1]){
  let x=b.x+(b.w+25)*s,y=b.y+(b.h+25)*t;
  if(abs(x)<=EDGE&&abs(y)<=EDGE&&!obstruct(x,y,20))ways.push({x,y,cost:Infinity})
 }
 for(let i=0;i<ways.length;i++){
  let u=ways.reduce((v,w)=>w.done||v&&v.cost<=w.cost?v:w,null);u.done=true;
  for(let v of ways)if(!v.done&&direct(u,v))v.cost=min(v.cost,u.cost+dist(u,v))
 }
}
function guide(a){
 if(direct(a,origin))return origin;
 let goal=origin,cost=Infinity;
 for(let v of ways){
  let d=dist(v,a);if(d<1||d+v.cost>=cost||!direct(a,v))continue;
  goal=v;cost=d+v.cost
 }
 return goal
}
function relocate(p,first){
 let x,y;
 do{x=R()*1410-705;y=R()*1410-705}while(obstruct(x,y,11)||teams.some(a=>hypot(a.x-x,a.y-y)<(first?56:radius(a.n)+20))||first&&abs(x)<55&&y>85&&y<300);
 p.x=x;p.y=y
}
function init(){
 gig=chapter(save.lv);boost=chain=0;prevSpot=-1;hotSpot=2;snowing=encore=false;
 layout();indexBlocks();buildWays();me={x:0,y:152,milestone:0,density:0,n:1+save.up[2]*4,f:aqua,cd:0,squad:[]};
 spots=signs.concat(['天际线','星河湾','花灯港','雪花巷','不夜街','彩虹桥','月光岛','游乐场']).map((name,i)=>{
  let [x,y]=district.nodes[i];return {x,y,name,t:0,i}
 });
 teams=[me,...rivals()];
 fans=[];for(let i=0;i<482;i++){let p={n:i%6===0?4:1,i:i+400};relocate(p,true);fans.push(p)}
 for(let i=0;i<24;i++)fans.push({x:(i%2?1:-1)*(30+(i%6>>1)*10),y:109+floor(i/6)*19+sin(i)*3,n:2,i:i+300});
 for(let i=0;i<12;i++){let p={x:i*12-66,y:247+sin(i)*16,n:2,i};if(obstruct(p.x,p.y,11))relocate(p,true);fans.push(p)}
 left=55;cam={x:0,y:152,zoom:1,panX:0,panY:0};started=false;returning=false;combo=0;quota=gig.goal;celebrate=elapsed=flash=join=turn=travel=0;trail=[];aim=null;followTeams(.033)
}
function press(){if(celebrate){if(celebrate>1)victory();down=false;return}
 started=true;aim={x:px,y:py};tone(340)}
function move(){if(!aim)return;let d=hypot(px-aim.x,py-aim.y);if(d>60){aim.x=px+(aim.x-px)*60/d;aim.y=py+(aim.y-py)*60/d}}
function release(){aim=null}
function cancelGame(){aim=null}
function walk(a,x,y,s){
 let l=hypot(x,y)||1,p=a===me?20:16;
 // Resolve the two axes independently so glancing a shop slides along its wall.
 let nx=clamp(a.x+s*dt*x/l,-EDGE,EDGE),ny=clamp(a.y+s*dt*y/l,-EDGE,EDGE);
 let bx=obstruct(nx,a.y,p);if(!bx)a.x=nx;
 let by=obstruct(a.x,ny,p);if(!by)a.y=ny;
 if(a!==me&&(bx||by))a.dest=null
}
// Only the final headcount is paid. Previewing a milestone never credits cash.
const BONUS_STEP=200;
function rewards(count,target,lv){
 const base=15+2*min(8,lv),extra=max(0,count-target),bonus=floor(extra/BONUS_STEP);
 return {base,extra,bonus,total:base+bonus,remaining:BONUS_STEP-extra%BONUS_STEP}
}
function payout(won,count,target,lv){
 if(!won)return count>=target?3:count>=target*.8?2:count>=target*.4?1:0;
 return rewards(count,target,lv).total
}
function victory(){
 if(mode!=='play')return;
 let earned=rewards(me.n,quota,save.lv);
 save.open=max(save.open||0,save.lv+1);
 finish('第 '+(save.lv+1)+' 关 · 巡演成功',gig.name+'   目标 '+quota+' 人',earned.total,me.n,true,save.lv+1);
 result.earned=earned
}
function update(){
 if(!started)return;
 if(celebrate){celebrate+=dt;if(celebrate>=7.6)victory();return}
 elapsed+=dt;eventTick();left=max(0,left-dt);combo=max(0,combo-dt);join=max(0,join-dt);flash=max(0,flash-dt);
 if(left<=10&&!returning){returning=true;tip('最后 10 秒！回到中央舞台',1.3);tone(880)}
 if(left>0&&left<=10&&ceil(left)!==ceil(left+dt))tone(660,.14);if(left<=3)mt=0;
 if(down&&aim){
  let x=px-aim.x,y=(py-aim.y)/.86,d=hypot(x,y),ox=me.x,oy=me.y;
  if(returning&&d>4&&!home()&&(-me.x*x-me.y*y)/(hypot(me.x,me.y)*d)>.974){
   let next=guide(me);x=next.x-me.x;y=next.y-me.y
  }
  walk(me,x,y,((157+save.up[1]*10)*(boost?1.35:1))*min(1,d/30));
  if(d>3){let a=atan2(x,y)-turn;turn+=atan2(sin(a),cos(a))*min(1,dt*13)}
  let ds=hypot(me.x-ox,me.y-oy);travel+=ds;
  if(ds>.01&&(!trail.length||travel-ds-trail[0].s>=3)){
   trail.unshift({x:ox,y:oy,s:travel-ds});if(trail.length>1050)trail.pop()
  }
 }
 cam.x+=(me.x-cam.x)*min(1,dt*9);cam.y+=(me.y-cam.y)*min(1,dt*9);
 for(let s of spots)s.t=max(0,s.t-dt);
 let was=me.n;
 for(let a of teams){
  a.cd=max(0,a.cd-dt);
  if(a!==me)driveRival(a);
  let got=0;
  let reach=radius(a.n)+(a===me?12+save.up[0]*5:rivalReach(a));
  for(let p of fans)if(abs(p.x-a.x)<reach&&abs(p.y-a.y)<reach&&dist(p,a)<reach&&direct(a,p,4)){
   got+=p.n*(a===me&&(snowing||encore)?2:1);relocate(p,false)
  }
  for(let p of spots)if(!p.t&&dist(a,p)<68&&direct(a,p,5)){got+=a===me?takeStage(p):rivalCollect(a,p);p.t=12}
  if(got){a.n+=got;if(a===me){join=.32;if(!combo||got>=10){bell(floor(sqrt(me.n))%9);combo=.39;fx=fx.filter(v=>v.size!==19);pop('+'+got,259,H*.5-27,aqua)}spark(210,H*.53,aqua,4)}}
 }
 for(let a of teams.slice(1)){
  if(a.cd||me.cd||dist(a,me)>(radius(a.n)+radius(me.n))*.83||!direct(me,a,7))continue;
  let win=a.n<=me.n,b=win?a:me,w=win?me:a,n=ceil(b.n*(win?.78:.17));
  if(!win&&(b.n<70||elapsed<8||returning&&home()&&left<3))continue;
  w.n+=n;b.n=max(1,b.n-n);a.cd=win?7:11;me.cd=win?2.8:7;
  fx=fx.filter(v=>v.size<19);pop((win?'抢来 +':'被抢 −')+n,200,H*.45,win?gold:pink,24);shake=7;if(win){bell(9);spark(200,H*.5,gold,28,184)}else{flash=.45;boom()}
  a.dest=null
 }
 // Run camera and dancers on the same simulation steps, including high-refresh screens.
 if(dt>0)followTeams(dt);
 cam.zoom+=(1+min(.445,sqrt(me.n)*.014)+.33*me.density-cam.zoom)*(1-Math.exp(-dt*4.5))
 if(was<100&&me.n>=100||was<250&&me.n>=250){spark(200,H*.53,gold,22,145);bell(7)}
 if(me.n>=quota&&was<quota){tip('人数达标！零点时留在金圈里',1.6);spark(200,H*.42,gold,44,200);bell(11)}
 // Ease the camera toward the bend, giving long parades room behind the float.
 let center=trailAt(min(travel,122)),pan=clamp((me.n-160)/1100,0,1)*(returning?.32:1),ease=1-Math.exp(-dt*4.4);
 cam.panX+=(clamp(center.x-me.x,-88,88)*.68*pan-cam.panX)*ease;
 cam.panY+=(clamp(center.y-me.y,-105,105)*.65*pan-cam.panY)*ease;
 let earned=rewards(me.n,quota,save.lv);
 if(earned.bonus>me.milestone&&left>0){
  me.milestone=earned.bonus;
  me.bonusAt=elapsed;spark(122,119,gold,9,44);
  if(left>3)bell(8,.6)
 }
 if(left<=0){if(home()&&me.n>=quota){celebrate=.01;down=false;aim=null;fx=[];confetti=[];mt=0;enterFinale()}else finish(me.n<quota?'还差 '+(quota-me.n)+' 人':'没赶上倒数','召集 '+quota+' 人并回到中央舞台',payout(false,me.n,quota,save.lv),me.n,false)}
}// Follow the actual distance the car travelled, including through tight bends.
function trailAt(len){
 let s=travel-len,head={x:me.x,y:me.y,s:travel};
 let lo=0,hi=trail.length;
 while(lo<hi){let mid=(lo+hi)>>1;if(trail[mid].s>s)lo=mid+1;else hi=mid}
 if(lo)head=trail[lo-1];
 if(lo<trail.length){
  let p=trail[lo],t=(s-p.s)/(head.s-p.s||1);
  return {x:mix(p.x,head.x,t),y:mix(p.y,head.y,t)}
 }
 let a=trail[trail.length-2],q=a?atan2(a.x-head.x,a.y-head.y):turn;
 return {x:head.x+sin(q)*(s-head.s),y:head.y+cos(q)*(s-head.s)}
}

// Marching rows use road width, not visibility, to decide where to stand.

const clearance=9;
function laneWidth(x,y,dx,dy,len){
 let end=min(len,dx>0?(EDGE+7-x)/dx:dx<0?(-EDGE-7-x)/dx:len,
  dy>0?(EDGE+7-y)/dy:dy<0?(-EDGE-7-y)/dy:len);
 for(let b of blocks){
  let w=b.w+clearance+1,h=b.h+clearance+1;
  if(abs(x-b.x)>w+end||abs(y-b.y)>h+end)continue;
  let tx=dx||1e-9,ty=dy||1e-9,
   a=(b.x-w-x)/tx,c=(b.x+w-x)/tx,d=(b.y-h-y)/ty,e=(b.y+h-y)/ty;
  let t=max(0,min(a,c),min(d,e));
  if(t<min(end,max(a,c),max(d,e)))end=t
 }
 return max(0,end)
}
function march(p,x,y,angle,step){
 // Axis sweeps are split into short steps, including during a slow frame.
 let x0=p.x,y0=p.y,dx=x-x0,dy=y-y0,l=sqrt(dx*dx+dy*dy);
 let scale=min(1-Math.exp(-step*19),step*287/(l||1));
 let n=ceil(l*scale/4)||1;
 dx*=scale/n;dy*=scale/n;
 for(let j=0;j<n;j++){
  let x1=p.x+dx,y1=p.y+dy;
  if(!obstruct(x1,y1,clearance+1.9)){p.x=x1;p.y=y1;continue}
  let freeX=!obstruct(x1,p.y,clearance),freeY=!obstruct(p.x,y1,clearance);
  if(freeX&&(freeY||obstruct(x1,y1,clearance)))p.x=x1;
  if(!obstruct(p.x,y1,clearance))p.y=y1
 }
 // When rounding a corner, the chord between two valid substeps can graze
 // the building. Keep the whole rendered segment outside the clearance zone.
 if(p.x!==x0&&p.y!==y0&&obstruct(p.x,p.y,clearance+min(15,l*scale))&&!direct({x:x0,y:y0},p,clearance-.001)){
  if(!obstruct(p.x,y0,clearance))p.y=y0;
  else if(!obstruct(x0,p.y,clearance))p.x=x0;
  else{p.x=x0;p.y=y0}
 }
 p.a+=atan2(sin(angle-p.a),cos(angle-p.a))*min(1,step*12)
}
// Cache corners within a row. Route searches are staggered, collision is checked every step.
let steeringFrame=0;
function followTeams(step){
 let routeBudget=6;
 steeringFrame++;
 me.density+=(clamp((me.n-160)/1950,0,1)-me.density)*(1-Math.exp(-step*2.5));
 for(let a of teams){
  let player=a===me,people=a.squad,n=player?min(CROWD_LIMIT,a.n-1):min(55,a.n),rowInfo=[];
  if(people.length>n)people.length=n;
  for(let i=0;i<n;i++){
   let xx,yy,yaw,center=a;
   if(player){
    // After the opening fan, extend in rows of 31. Long parades follow the
    // complete street path instead of spreading sideways into the buildings.
    let row=i<221?floor(sqrt(i+4))-2:13+floor((i-221)/31);
    let half=min(15,row+2),col=i<221?i-(row+2)**2+4:(i-221)%31;
    let len=38+row*(17.36-me.density*4.4);
    if(!rowInfo[row]){
     let pt=trailAt(len),front=trailAt(len-23),back=trailAt(len+23);
     if(len>travel&&(!direct(trail[trail.length-1]||me,pt,11)||abs(pt.x)>EDGE||abs(pt.y)>EDGE))pt=trailAt(min(travel,len));
     let h=atan2(front.x-back.x,front.y-back.y),dx=cos(h),dy=-sin(h),width=half*(14-2.2*me.density)+2.5;
     rowInfo[row]={x:pt.x,y:pt.y,h,dx,dy,L:laneWidth(pt.x,pt.y,-dx,-dy,width),R:laneWidth(pt.x,pt.y,dx,dy,width)}
    }
    let r=rowInfo[row],k=clamp((col+.13*sin(i*33))/(2*half),0,1),off=mixWidth(r.L,r.R,k);
    xx=r.x+r.dx*off;yy=r.y+r.dy*off;yaw=r.h;center=r
   }else{
    let q=i*2.4,rad=sqrt((i+.3)/n)*(radius(a.n)-9),dx=cos(q),dy=sin(q);
    rad=laneWidth(a.x,a.y,dx,dy,rad);
    xx=a.x+dx*rad;yy=a.y+dy*rad;yaw=.42*sin(q+elapsed)
   }
   xx=clamp(xx,-735,735);yy=clamp(yy,-735,735);
   let p=people[i];
   if(!p){people.push({x:xx,y:yy,a:yaw,corner:null});continue}
   let gap=max(abs(xx-p.x),abs(yy-p.y));
   if(gap<10)p.corner=null;
   else if(gap>12&&((i+steeringFrame)&3)===0){
    if(direct(p,{x:xx,y:yy},8.99))p.corner=null;
    else if(direct(p,center,8.99))p.corner={x:center.x,y:center.y};
    else if(center.corner&&direct(p,center.corner,8.99))p.corner=center.corner;
    else if(routeBudget>0&&(!p.corner||abs(p.x-p.corner.x)+abs(p.y-p.corner.y)<8)){
     routeBudget--;let best=Infinity;p.corner=null;
     for(let v of ways){
      let l=abs(p.x-v.x)+abs(p.y-v.y)+abs(center.x-v.x)+abs(center.y-v.y);
      if(l<best&&direct(p,v,8.99)&&direct(v,center,8.99)){best=l;p.corner=v;center.corner=v}
     }
    }
   }
   if(p.corner){xx=p.corner.x;yy=p.corner.y}
   march(p,xx,yy,yaw,step)
  }
 }
}
function mixWidth(l,r,k){return (r+l)*k-l}

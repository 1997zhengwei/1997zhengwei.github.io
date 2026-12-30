(function(root){
'use strict';
const names=['阿焰','桃桃','小芽','大福','闪电','可可','极光','小虎','黑桃','赤焰王'],limit=4.86,top=10.8,duration=35,dt=.02,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),abs=Math.abs;
function rand(s){return (s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296}
function cloud(t,i){return {x:(i?1:-1)*(4.06+.58*Math.sin(.84*t+i*1.64)),y:(i?7.7:4.8)+.52*Math.sin(t*.75+i)}}
const arenas=['彩虹初赛','疾风赛道','补给争夺','赏金围猎','王冠决战'];
const looks=['烈焰机长','月兔飞行员','电光飞翼','暗夜魔王','炽焰凤凰','黄金王冠'];
const worlds=['彩虹天城','珊瑚海湾','糖霜乐园','霓虹之夜','土星环带'];
const traits=['抢占高空，踩中目标','海风上托 · 残血爬升更快','甜心补给 · 提前掉落','电音连击 · 连踩窗口延长','低重力 · 下落慢，反弹高'];
const tabs=['服装','染色','背饰','气球'];
const catalog=[
 [...looks,'海蓝骑士','糖果女皇','星穹战神'],
 ['原版','薄荷绿','蜜桃粉','冰川蓝','日落橘','薰衣草','鎏金黑','极光青','星云紫'],
 ['无背饰','棉花云朵','电光飞翼','夜魔羽翼','凤凰翅膀','金色飞翼','海神晶翼','蝶梦幻翼','日冕神环'],
 ['火焰红','兔兔粉','晴空蓝','星夜紫','落日金','冠军金','人鱼之泪','彩虹糖','银河极光']
];
const prices=[[0,0,0,0,0,0,480,960,1880],[0,0,0,0,0,0,120,240,360],[0,0,0,0,0,0,380,780,1480],[0,0,0,0,0,0,180,320,560]];
const preset=id=>[id,0,id===1?0:id,id];
function owns(d,tab,id){
 return Number.isInteger(id)&&id>=0&&id<catalog[tab]?.length&&(id<6?(tab===1||id===0||id<=d.open||id===1&&tab!==0):d.bag.includes(tab*10+id))
}
function quote(d,parts){
 if(!Array.isArray(parts)||parts.length!==4)return null;
 let total=0,missing=[],gate=0;
 for(let t=0;t<4;t++){
  const id=parts[t];
  if(!Number.isInteger(id)||!catalog[t][id])return null;
  if(owns(d,t,id))continue;
  if(id<6)gate=Math.max(gate,id);
  else{missing.push(t*10+id);total+=prices[t][id]}
 }
 return {total,missing,gate}
}
function equip(d,parts){
 const bill=quote(d,parts);
 if(!bill||bill.gate||bill.total>d.coins)return false;
 d.coins-=bill.total;d.bag.push(...bill.missing);d.parts=parts.slice();d.look=parts[0];return true
}
const costs=[50,100,170,260,380];
const stats=['推进背包','俯冲战靴','星光护盾'];
function profile(data={}){
 const n=(x,max)=>clamp(Math.floor(+x||0),0,max);
 const cups=n(data?.cups,9999),round=n(data?.round,4),open=cups?5:round;
 const world=n(data?.world??Math.min(cups,4),Math.min(cups,4)),unlocked=Math.min(cups,4);
 const bag=Array.isArray(data?.bag)?[...new Set(data.bag.filter(x=>Number.isInteger(x)&&x>=0&&x<=38&&x%10>=6&&x%10<=8))]:[];
 const d={coins:n(data?.coins,1e9),levels:stats.map((_,i)=>n(data?.levels?.[i],5)),cups,round,world,unlocked,open,bag,best:n(data?.best,9999)};
 const parts=data?.parts,bill=quote(d,parts);
 d.parts=bill&&!bill.total&&!bill.gate?parts.slice():preset(n(data?.look,open));
 d.look=d.parts[0];return d
}
function buy(d,i){
 const price=costs[d.levels[i]];if(!Number.isInteger(i)||!(d.coins>=price))return false;
 d.coins-=price;d.levels[i]++;return true
}
function spec(d,quick){
 const free=!!quick&&Number.isInteger(quick.world)&&quick.world>=0&&quick.world<=d.unlocked&&Number.isInteger(quick.r)&&quick.r>=0&&quick.r<=4;
 const r=free?quick.r:d.round,world=free?quick.world:d.world;
 return {r,free,world,level:world*5+r+1,count:6+r,quota:[4,4,3,2,1][r],seconds:[32,34,35,36,38][r],power:.64+r*.122+world*.043+Math.min(3,Math.floor(d.cups/5))*.028}
}
function start(seed=1,d=profile(),quick=null){
 const cfg=spec(d,quick),{count,r}=cfg;
 const s={cfg,t:0,tick:0,phase:'fight',finish:0,seed,players:[],events:[],seq:0,prize:null,next:r===2||cfg.world===2?3:6,order:[],wanted:count-1,duel:false};
 const slots=[[0,9.3],[0,3.15],[3.73,6.6],[-3.73,6.5],[3.38,1.23],[-3.32,1.2],[-2.44,9.7],[2.53,9.6],[1.73,5.45],[-1.79,5.6]];
 for(let i=0;i<count;i++){
  let [x,y]=slots[i];
  const [lift,boot,guard]=i?[0,0,0]:d.levels;
  s.players.push({i,x,y,vx:0,vy:0,hp:3,score:0,knockedBy:-1,chain:0,best:0,last:-10,got:0,out:0,cd:0,diving:0,bounce:0,stun:0,shield:0,wind:0,breath:0,hide:0,fog:0,input:{x,held:false},ai:{next:0,target:-1,aim:0,until:0},lift,boot,guard,kills:0,earned:0})
 }
 return s
}
function qualified(s){
 const p=s.players[0];return !!p.hp&&(s.players.filter(q=>q.hp).length===1||p.score>0&&place(s,0)<=s.cfg.quota)
}
function settle(s,d){
 if(s.phase!=='end'||s.paid)return null;
 s.paid=true;
 const p=s.players[0],pass=qualified(s),final=pass&&s.cfg.r===4;
 const prize=pass&&!s.cfg.free?(final?120:35+5*s.cfg.r)+s.cfg.world*10:0;
 const total=prize+p.earned;
 d.coins+=total;d.best=Math.max(d.best,p.score);
 const before=d.open;
 if(pass&&!s.cfg.free){
  if(final){d.cups++;d.round=0;d.world=(s.cfg.world+1)%5;d.unlocked=Math.min(4,d.cups)}
  else d.round++;
  d.open=d.cups?5:d.round
 }
 return {total,prize,pass,final,sector:final&&!s.cfg.free,unlock:before<d.open?looks[d.open]:''}
}
function note(s,type,p,b=-1,x=p.x,y=p.y){s.events.push({id:++s.seq,t:s.t,type,a:p.i,b,x,y});if(s.events.length>18)s.events.shift()}
function aim(s,p,range=p.i?1.65:2.04){
 let who=-1,best=1e6;
 for(let q of s.players){
  if(!q.hp||q===p||q.shield>0||q.hide)continue;
  const dy=p.y-q.y,dx=abs(p.x-q.x);
  if(dy<2.42||dy>10.85||dx>range)continue;
  const d=dy+dx*2.2;
  if(d<best){best=d;who=q.i}
 }
 return who
}
function can(p){return !!p.hp&&p.stun<=0&&p.cd<=0&&p.wind<=0&&p.bounce<=0}
function steer(s,i,x,held,dive=false){
 const p=s.players[i];if(s.phase!=='fight'||!p||!p.hp||!Number.isFinite(x))return;
 p.input={x:clamp(x,-limit,limit),held:!!held};
 if(dive&&can(p)){
  p.lock=aim(s,p,p.i?1.65:2.04);
  p.diving=.57;p.cd=1-p.boot*.075;p.vy=-18.9;p.breath=0;p.hide=0;
  p.vx=clamp(p.vx*.33,-3.5,3.5);
  note(s,'dive',p,p.lock)
 }
}
function think(s,p,skill=1){
 const b=p.ai;
 if(s.t<b.next||p.diving>0||!p.hp)return;
 const r=()=>rand(s);
 if(p.i&&s.t<(p.i===1&&s.cfg.r===0?1.92:.6+.12*(p.i%4)))return;
 const delay=(.285+r()*.24)/skill;
 b.next=s.t+delay;
 let threat,enemy,dist=1e3;
 for(let q of s.players){
  if(q===p||!q.hp||q.hide)continue;
  const dx=abs(p.x-q.x),d=dx+abs(p.y-q.y-4.1)*.38+(q.shield>0?5:0)+(q.i===0?(4-s.cfg.r)*.44:0)+r()*1.6-(s.cfg.r>=3&&q.i===s.wanted?1.14:0)-(p.i%3===2&&q.hp===1?.81:0)+(q.i===b.target?-1.65:0);
  if(dx<1.94&&q.y>p.y+2.4)threat=q;
  if(d<dist){enemy=q;dist=d}
 }
 let x=p.x,up=true;
 const prize=s.prize;
 if(b.until>s.t){x=b.aim;up=false}
 else if(prize&&p.hp<3&&abs(prize.x-p.x)<(p.hp===1?8:4.5)&&r()<.69){
   x=prize.x;up=p.y<prize.y-1.02;
   if(p.y>prize.y+2.9&&can(p)&&r()<.42)return steer(s,p.i,x,false,true)
 }else if(threat&&p.shield<=0&&r()<(p.i%3===1?.43:.31)*skill){
   x=p.x+(p.x<threat.x?-1:1)*3.48;if(abs(x)>5.25)x=-p.x*.65;
 }else if(enemy){
   b.target=enemy.i;
   x=enemy.x+enemy.vx*(.055+.034*s.cfg.r)+(r()-.5)*1.43/skill;
   if(can(p)&&aim(s,p,.97+.43*skill)>=0&&r()<.54*skill){b.next+=.15;return steer(s,p.i,p.x,false,true)}
   if((p.y>9.7&&p.breath>.68&&r()<.47)||r()<.048){
     b.aim=(r()-.5)*9.4;b.until=s.t+.72+r()*.56;up=false;x=b.aim;
     if(can(p)&&r()<.64)return steer(s,p.i,p.x,false,true)
   }
 }else{x=(r()-.5)*9;up=p.y<7}
 steer(s,p.i,x,up)
}
function move(s,p){
 const prior=p.y;p.lastY=prior;
 for(const key of ['shield','cd','bounce','stun','wind'])p[key]=Math.max(0,p[key]-dt);
 const d=p.diving>0,up=p.input.held;
 if(p.stun>0)p.vy+=(-4.7-p.vy)*.1;
 else if(d){
  let q=s.players[p.lock];
  const dx=q&&q.hp&&!q.hide?clamp((q.x-p.x)*12,p.i?-6.6:-9,p.i?6.6:9):0;
  p.vx+=(dx-p.vx)*.27;p.vy=-18.9-p.boot*.6
 }else if(p.bounce>0)p.vy-=dt*18;
 else{
  let speed=up?(3.16+p.hp*.83):-(1.43+(3-p.hp)*.62);
  if(up)speed+=p.lift*.29+(s.cfg.world===1?(3-p.hp)*.85:0);
  if(!up&&s.cfg.world===4)speed*=.66;
  if(!up&&p.y<1.45)speed=1.05-p.y*1.24;
  if(p.wind>0)speed=-9.4;
  p.vy+=(speed-p.vy)*(p.wind>0?.255:.145)
 }
 if(!d&&p.stun<=0&&p.bounce<=0){
  const speed=clamp((p.input.x-p.x)*9,-8.24,8.24);
  p.vx+=(speed-p.vx)*.196
 }
 p.x=clamp(p.x+dt*p.vx,-limit,limit);
 p.y=clamp(p.y+p.vy*dt,0,top);
 if(p.y>=top)p.vy=Math.min(0,p.vy);
 if(p.y<.001){p.vy=0;if(d){p.bounce=.17;p.vy=7;p.diving=0;note(s,'puff',p)}}
 if(p.y>top-.75&&!d)p.breath+=dt;else p.breath=Math.max(0,p.breath-1.9*dt);
 if(p.breath>(s.cfg.r===1?1.05:1.68)){p.wind=.62;p.breath=0;note(s,'wind',p)}
 const fog=[0,1].some(i=>{const c=cloud(s.t,i);return Math.hypot((p.x-c.x)/1.44,(p.y+1.29-c.y)/1.09)<1});
 p.fog=fog?p.fog+dt:0;
 const hide=Number(fog&&p.fog<2.28&&!d&&p.bounce<=0&&p.stun<=0);
 if(!p.hide&&hide)note(s,'hide',p);
 p.hide=hide
}
function impact(s,p,q){
 p.diving=0;p.vy=s.cfg.world===4?14:11.6;p.bounce=.33;p.cd=.85-p.boot*.068;p.vx=p.x>q.x?3.33:-3.33;
 p.score++;p.chain=s.t-p.last<(s.cfg.world===3?5.4:3.6)?p.chain+1:1;p.last=s.t;p.best=Math.max(p.best,p.chain);
 q.hp--;q.stun=.34;q.shield=(s.duel?1.55:2.38)+q.guard*.25+(q.i===0?1.56-.23*s.cfg.r:0);q.bounce=q.wind=q.diving=q.breath=q.hide=0;
 q.vx=-p.vx*1.5;q.vy=-7.2;q.cd=.46;
 const loot=8+(p.chain>=2?6:0)+(q.hp?0:12)+(q.i===s.wanted?(s.cfg.r===3?20:10):0);
 if(!q.hp)p.kills++;p.earned+=loot;
 note(s,'pop',p,q.i,q.x,q.y+2.52);
 s.events.at(-1).loot=loot;
 if(!q.hp){q.knockedBy=p.i;q.out=s.t;note(s,'fall',q,p.i)}
}
function compare(a,b){return Number(!!b.hp)-Number(!!a.hp)||b.out-a.out||b.score-a.score||b.hp-a.hp}
function place(s,id){return 1+s.players.filter(q=>compare(q,s.players[id])<0).length}
function step(s,humans=[0]){
 if(s.phase==='end')return;
 if(s.phase==='outro'){if(++s.finish>=74)s.phase='end';return}
 s.tick++;s.t=s.tick*dt;
 if(!s.duel&&s.t>=s.next&&s.next<s.cfg.seconds-6){
  s.prize={x:(rand(s)-.5)*6.9,y:2+rand(s)*3.7,until:s.t+6};s.next+=(s.cfg.r===2?4.5:8)*(s.cfg.world===2?.72:1);note(s,'prize',{i:-1,...s.prize});
 }
 if(s.prize&&s.t>=s.prize.until)s.prize=null;
 const live=s.players.filter(p=>p.hp>0);
 if(!s.duel&&s.t>=s.cfg.seconds-7){s.duel=true;s.prize=null;note(s,'duel',live[0])}
 if((s.tick%50===0&&s.t>=2)||!s.players[s.wanted].hp){
  const leader=live.slice().sort(compare)[0];
  if(leader.score||!s.players[s.wanted].hp)s.wanted=leader.i
 }
 for(const p of live)if(!humans.includes(p.i))think(s,p,s.cfg.power*(p.i===s.wanted?1.15:.96)*(s.duel?1.21:1));
 for(const p of live)move(s,p);
 for(let i=0;i<live.length;i++){
  const p=live[(s.tick+i)%live.length];
  if(p.hp&&p.diving>0){
   let q=live.filter(q=>q!==p&&q.hp&&!q.hide&&q.shield<=0&&abs(q.x-p.x)<(q.hp===1?.94:1.19)&&p.lastY-q.lastY>=2.26&&p.y-q.y<=2.9).sort((a,b)=>b.y-a.y)[0];
   if(q)impact(s,p,q);
   p.diving=Math.max(0,p.diving-dt)
  }
  if(!p.hp)continue;
  let b=s.prize;
  if(b&&p.hp<3&&Math.hypot(p.x-b.x,p.y+1.24-b.y)<1.24){p.hp++;p.got++;note(s,'gain',p,-1,b.x,b.y);s.prize=null}
  for(let q of live){
   if(!q.hp||p.i>=q.i||p.diving||q.diving||p.stun||q.stun)continue;
   if(abs(p.y-q.y)<2.18&&abs(p.x-q.x)<1.87){
    const off=(1.87-abs(p.x-q.x))*.38*(p.x<q.x?-1:1);
    p.x=clamp(p.x+off,-limit,limit);q.x=clamp(q.x-off,-limit,limit)
   }
  }
 }
 if(!s.players[0].hp||s.tick>=s.cfg.seconds/dt||s.players.filter(p=>p.hp).length<=1){
  s.phase='outro';s.order=s.players.slice().sort(compare).map(p=>p.i);note(s,'finish',s.players[s.order[0]])
 }
}
function view(s){
 let v={cfg:s.cfg,duel:s.duel,wanted:s.wanted,t:s.t,phase:s.phase,finish:s.finish,order:s.order,events:s.events.slice(),prize:s.prize,players:s.players.map(p=>{
  const {input,ai,lastY,...out}=p;for(let key of Object.keys(out))if(typeof out[key]==='number')out[key]=Math.round(out[key]*1000)/1000;return out
 })};return v
}
const R={worlds,traits,tabs,catalog,prices,owns,preset,quote,equip,profile,buy,stats,costs,arenas,looks,spec,settle,qualified,names,top,limit,duration,dt,start,step,steer,think,view,cloud,aim,can,place,clamp};
if(typeof module!=='undefined'&&module.exports)module.exports=R;else root.Brawl=R
})(globalThis);

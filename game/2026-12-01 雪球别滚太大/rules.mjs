export const ROUND = 42;
export const TICK = 1 / 60;
export const HEX = .94;
export const LIMIT = 1.55;
const MIN_BALL = .27;
const BODY = .49;
const SQ3 = Math.sqrt(3);
const TAU = Math.PI * 2;
const WIND_PERIOD=7;
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));

export const MAPS = [
  {id:'square',name:'星灯广场',hint:'外圈分批塌落，记得往里撤。', trick:'薄冰变黄后很快就会塌，提前给自己留条退路。',crew:[1,4,2],skill:0.5,power:0.62},
  {id:'ginger',name:'姜饼双桥',hint:'两座桥连着冰岛，北桥会先断。', trick:'追过北桥前先看冰面。北桥变黄时，还可以走南桥。',crew:[1,4,2],skill:0.6,power:0.68},
  {id:'aurora',name:'极光环湖',hint:'中央是冰洞，沿环冰绕行。', trick:'内外两侧都可能落水。沿环走，瞄准对手的侧面。',crew:[1,4,2,3],skill:0.66,power:0.7},
  {id:'gifts',name:'礼盒弹弹场',hint:'红礼盒会弹开人，也会弹回雪球。',trick:'瞄准礼盒侧面，雪球可以借一下反弹。',crew:[1,4,2,3],skill:0.76,power:0.82},
  {id:'wind',name:'风雪传送道',hint:'箭头冰带会推人和雪球，风向会换。',trick:'看脚下箭头，顺风容易冲出冰面，逆风能刹住。',crew:[1,4,2,3,5],skill:0.84,power:0.86},
  {id:'bells',name:'铃塔雪花岛',hint:'六个尖角轮流塌落，听铃声撤回中央。',trick:'钟声响了就看看脚下，变黄的尖角只剩一小段撤退时间。',crew:[1,4,2,3,5],skill:0.9,power:0.86},
  {id:'reindeer',name:'驯鹿雪橇道',hint:'铃声一响，驯鹿雪橇会冲过发光的那一行。',trick:'听到铃声就离开发光的那一行，也可以把对手逼进去。',crew:[1,4,2,3,5],skill:0.95,power:0.8},
  {id:'treetop',name:'圣诞树之巅',hint:'冰台绕着圣诞树转，越转越快。',trick:'外圈转得最快，贴着圣诞树更稳，别被甩出去。',crew:[1,4,2,3,5],skill:1.0,power:0.86},
];

export const CAST = [
  {name:'你', color:0xea514b, pale:0xffc076, face:'snow', hat:'knit', skill:.0},
  {name:'团子', color:0x20ac9d, pale:0xffe791, face:'bunny', hat:'ears', skill:.38},
  {name:'栗栗', color:0xe78232, pale:0xffda8b, face:'fox', hat:'ears', skill:.58},
  {name:'小蓝', color:0x427ac9, pale:0x8ee4f2, face:'bear', hat:'ears', skill:.68},
  {name:'泡芙', color:0x9360c7, pale:0xffacae, face:'snow', hat:'top', skill:.49},
  {name:'雪球王', color:0x176e89, pale:0xffc560, face:'snow', hat:'crown', skill:.84},
];

export function rng(seed) {
  let v=seed>>>0;
  return ()=>(v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296;
}
function unit(x,z) {
  const d=Math.hypot(x,z);
  return d>.00001 ? {x:x/d,z:z/d,d} : {x:0,z:0,d:0};
}
const key=(q,r)=>q+','+r;
function axial(x,z) {
  const q=(x/SQ3-z/3)/HEX, r=(2*z/3)/HEX, s=-q-r;
  let a=Math.round(q),b=Math.round(r);
  const c=Math.round(s);
  const diffQ=Math.abs(a-q),diffR=Math.abs(b-r),diffS=Math.abs(c-s);
  if(diffQ>diffR&&diffQ>diffS) a=-b-c;
  else if(diffR>diffS) b=-a-c;
  return key(a,b);
}
export function tileAt(game,x,z) {
  if(game.spin) {
    const c=Math.cos(game.spin),s=Math.sin(game.spin);
    return game.tiles.get(axial(x*c+z*s,-x*s+z*c));
  }
  return game.tiles.get(axial(x,z));
}
// 冰砖在世界里的位置（圣诞树之巅会转）
export function tileWorld(game,tile) {
  if(!game.spin) return tile;
  const c=Math.cos(game.spin),s=Math.sin(game.spin);
  return {x:tile.x*c-tile.z*s,z:tile.x*s+tile.z*c};
}
export const spinRate=t=>.09+.0045*t;
const LANES=[-3,-1,1,3].map(r=>1.5*HEX*r);
export const SLEIGH={warn:1.6,speed:18,span:13,width:.86};
function arenaTile(map,ring,x,z,q,r) {
  if(map.id==='aurora') return ring>=2;
  if(map.id==='ginger'&&Math.abs(x)<1.2) return Math.abs(z)>1.30&&Math.abs(z)<3.04;
  if(map.id==='wind') return Math.abs(x)<8.0;
  if(map.id==='bells'&&ring>=4) return Math.min(Math.abs(q),Math.abs(r),Math.abs(q+r))<=(ring===4?1:0);
  if(map.id==='treetop') return ring>=1;
  return true;
}
function tilesFor(random,map) {
  const tiles=new Map(),offset=random()*TAU;
  for(let q=-5;q<=5;q++) for(let r=-5;r<=5;r++) {
    const ring=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
    if(ring>5) continue;
    const x=SQ3*HEX*(q+r/2),z=1.5*HEX*r;
    if(!arenaTile(map,ring,x,z,q,r)) continue;
    const arc=Math.cos(Math.atan2(z,x)-offset);
    const bridge=map.id==='ginger'&&Math.abs(x)<2.02&&Math.abs(z)>1.25&&Math.abs(z)<3.12;
    const wind=map.id==='wind'&&Math.abs(r)<=2&&r%2===0?(r===0?-1:1):0;
    const tip=map.id==='bells'&&ring>=4;
    const thin=!bridge&&!wind&&!tip&&((ring===4 && (q-r+15)%4===0) || (ring===3 && (q-r+13)%7===0));
    let dropAt=Infinity;
    if(ring===5) dropAt=16+4*arc+random()*2.0;
    if(ring===4) dropAt=27+2.3*arc+random()*1.4;
    if(ring===3) dropAt=34+1.6*arc+random()*1.0;
    if(ring===2&&arc>-.40) dropAt=39.2+random()*1.35;
    if(map.id==='ginger') {
      if(bridge) dropAt=z<0?25.5+Math.abs(x)*.33+random()*.32:Infinity;
      else if(ring===3) dropAt=34.8+Math.sign(x)*(arc+.1)+random();
      else if(ring<=2) dropAt=Infinity;
    }
    if(map.id==='aurora') {
      if(ring===4) dropAt=23+3.0*arc+random()*1.1;
      if(ring===3) dropAt=32.5+2.5*arc+random()*1.2;
      if(ring===2) dropAt=z<-1.35&&x>-.1?39+random()*.64:Infinity;
    }
    if(tip) {
      const branch=(Math.round(Math.atan2(z,x)/(Math.PI/3))+6)%6;
      dropAt=(ring===5?8.6:13.6)+branch%3*5.7+random()*.36;
    }
    const lane=map.id==='reindeer'&&Math.abs(r)%2===1;
    tiles.set(key(q,r),{q,r,ring,x,z,dropAt,lane,warning:false,gone:false,thin,bridge,wind,tip,powder:!bridge&&random()>.61});
  }
  return tiles;
}
export function createRound(seed=Date.now(),mapIndex=0) {
  const map=MAPS[mapIndex]??MAPS[0];
  const random=rng(seed),tiles=tilesFor(random,map),players=[];
  const lineup=[0,...(map.crew||[1,2,3,4,5])];
  for(let i=0;i<CAST.length;i++) {
    const slot=lineup.indexOf(i),absent=slot<0;
    const a=(map.id==='bells'?Math.PI/3:Math.PI*.5)+Math.max(0,slot)*TAU/lineup.length;
    const customSpawn=map.id==='ginger'&&(i===0||i===5);
    const spread=map.id==='bells'?4.2:4.98;
    const startX=customSpawn?(i===0?3.41:5.04):Math.cos(a)*spread;
    const startZ=customSpawn?(i===0?4.18:1.76):Math.sin(a)*spread;
    const origin=tiles.get(axial(startX,startZ));
    const spawn=origin?{x:startX,z:startZ}:[...tiles.values()].reduce((best,tile)=>
      Math.hypot(tile.x-startX,tile.z-startZ)<Math.hypot(best.x-startX,best.z-startZ)?tile:best);
    const {x,z}=spawn;
    const angle=i===0||map.id==='square'?a+Math.PI:a+(i%2?1:-1)*Math.PI/2;
    players.push({
      id:i,x,z,vx:0,vz:0,kx:0,kz:0,dx:Math.cos(angle),dz:Math.sin(angle),
      radius:0,rolled:0,move:0,alive:!absent,absent,fallAt:null, off:0, stun:0,
      skill:Math.min(.97,CAST[i].skill*(map.skill||1)),
      safeUntil:0,bumperWait:0,shove:-1,shoveUntil:0, score:0, rank:0,
      brain:{timer:i*.08, heading:0, hunt:false, release:false, target:null},
    });
  }
  const bumpers=map.id==='gifts'?[[2,0],[-2,0],[0,2],[0,-2]].map(([q,r],id)=>{
    const cell=tiles.get(key(q,r));
    cell.dropAt=Infinity;
    return {id,x:cell.x,z:cell.z,radius:.54,hitAt:-1};
  }):map.id==='treetop'?[{id:0,x:0,z:0,radius:1.02,hitAt:-1,tree:true}]:[];
  if(map.id==='treetop') for(const t of tiles.values()) if(t.ring===1) t.dropAt=Infinity;
  const sleigh=map.id==='reindeer'?{next:6.2,lane:null,warnAt:-9,runAt:-9,dir:1,run:0,x:-99}:null;
  return {t:0,phase:'ready',map,tiles,bumpers,players,shots:[],events:[],random,finish:null,nextShot:1,spin:0,sleigh};
}
export function begin(game) {
  if(game.phase==='ready'){game.phase='play'; return true;}
  return false;
}
export function ballCenter(p) {
  const gap=.51+p.radius*.8;
  return {x:p.x+p.dx*gap,z:p.z+p.dz*gap};
}
export function shoot(game,p) {
  if(game.phase!=='play'||!p.alive||p.radius<MIN_BALL||p.stun>.22) return false;
  const center=ballCenter(p), speed=10.9-p.radius*1.75;
  game.shots.push({
    id:game.nextShot++,owner:p.id,x:center.x,z:center.z,vx:p.dx*speed+p.vx*.22,vz:p.dz*speed+p.vz*.22,
    dx:p.dx,dz:p.dz,radius:p.radius,time:0,rolled:0,bumperWait:0,active:true,
  });
  game.events.push({kind:'shoot',id:p.id,...center,size:p.radius});
  p.radius=0;
  return true;
}
export function laneDanger(game,z,pad=0) {
  const s=game.sleigh;
  if(!s||s.lane===null) return false;
  const live=game.t>=s.warnAt&&game.t<s.runAt+2*SLEIGH.span/SLEIGH.speed;
  return live&&Math.abs(z-s.lane)<SLEIGH.width+pad;
}
function safe(game,x,z,radius=0) {
  if(laneDanger(game,z,.35)) return false;
  const tile=tileAt(game,x,z);
  const block=game.bumpers.some(b=>Math.hypot(x-b.x,z-b.z)<b.radius+.32+radius*.13);
  return Boolean(tile&&!tile.gone&&tile.dropAt>game.t+.78&&!block&&!(tile.thin&&radius>1.08));
}
export function windDirection(tile,t) {
  return tile.wind*(Math.floor(t/WIND_PERIOD)%2===0?1:-1);
}
function flowAt(game,x,z) {
  const tile=tileAt(game,x,z);
  return tile&&!tile.gone&&tile.wind?windDirection(tile,game.t)*1.56:0;
}
function spinFlow(game,x,z) {
  if(game.map.id!=='treetop') return 0;
  const tile=tileAt(game,x,z);
  return tile&&!tile.gone?spinRate(game.t):0;
}
function chooseHeading(game,p,aim) {
  const angle=Math.atan2(aim.z,aim.x);
  const options=[0,.38,-.38,.75,-.75,1.2,-1.2,1.7,-1.7,2.4,-2.4,Math.PI];
  let rating=-Infinity,heading=angle;
  const drift=flowAt(game,p.x,p.z)*.29;
  for(const step of options) {
    const a=angle+step,x=Math.cos(a),z=Math.sin(a);
    if(!safe(game,p.x+x*.72+drift*.5,p.z+z*.72) || !safe(game,p.x+x*1.63+drift,p.z+z*1.63,p.radius)) continue;
    let value=4-Math.abs(step)*1.45;
    if(!safe(game,p.x+x*2.9,p.z+z*2.9,p.radius)) value-=2;
    const tile=tileAt(game,p.x+x*1.8,p.z+z*1.8);
    if(!p.brain.hunt&&tile?.powder) value+=.35;
    for(const ball of game.shots) {
      if(ball.owner===p.id) continue;
      const d=Math.hypot(p.x+x*1.55-ball.x-ball.vx*.28,p.z+z*1.55-ball.z-ball.vz*.28);
      if(d<ball.radius+1.0) value-=(.6+p.skill*4)*(ball.radius+1.0-d);
    }
    if(value>rating){rating=value;heading=a;}
  }
  return heading;
}
function playableGoal(game,p,x,z) {
  const canStay=tileAt(game,x,z);
  if(canStay&&!canStay.gone&&canStay.dropAt>game.t+1.2) return {x,z};
  let best=null,score=Infinity;
  for(const tile of game.tiles.values()) {
    if(tile.gone||tile.dropAt<=game.t+1.2) continue;
    const at=tileWorld(game,tile);
    const estimate=Math.hypot(at.x-x,at.z-z)+.24*Math.hypot(at.x-p.x,at.z-p.z);
    if(estimate<score){score=estimate;best=at;}
  }
  return best??{x,z};
}
export function pilot(game,p,skill=p.skill??CAST[p.id].skill,style='mixed') {
  const b=p.brain;
  if(!p.alive) return {x:0,z:0,shoot:false};
  if(game.t>=b.timer) {
    b.timer=game.t+.16+(1-skill)*.30+game.random()*.13;
    const target=game.players.filter(other=>other.alive&&other.id!==p.id).sort((a,c)=>
      Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(c.x-p.x,c.z-p.z))[0];
    b.target=target;
    const edge=Math.hypot(p.x,p.z);
    const ordinaryRim=game.t>38.2 ? 1.95 : game.t>34 ? 3.5 : game.t>26 ? 5.1 : game.t>15 ? 6.75 : 8;
    const rim=game.map.id==='aurora'?Math.max(3.66,ordinaryRim):game.map.id==='bells'?Math.min(4.6,ordinaryRim):ordinaryRim;
    let ax,az;
    const threshold=style==='quick' ? .49 : style==='heavy' ? 1.12 : .64+skill*.18;
    b.hunt=Boolean(target&&p.radius>threshold);
    const ourTile=tileAt(game,p.x,p.z);
    const safeAhead=safe(game,p.x+p.dx*2,p.z+p.dz*2,p.radius);
    const lane=laneDanger(game,p.z,.45);
    const danger=!ourTile||ourTile.warning||edge>rim||lane;
    const d=target?Math.hypot(target.x-p.x,target.z-p.z):0;
    if(lane) {
      const side=p.z>=game.sleigh.lane?1:-1, goal=playableGoal(game,p,p.x*.8,game.sleigh.lane+side*2.3);
      ax=goal.x-p.x;az=goal.z-p.z;b.hunt=false;
    } else if(danger) {
      const ratio=game.map.id==='aurora'?3.08/Math.max(.1,edge):game.map.id==='treetop'?1.9/Math.max(.1,edge):.25;
      const goal=playableGoal(game,p,p.x*ratio,p.z*ratio);
      ax=goal.x-p.x;az=goal.z-p.z;b.hunt=false;
    } else if(b.hunt) {
      const lead=clamp(d/12,.14,.67)*skill*.95;
      ax=target.x+target.vx*lead-p.x;
      az=target.z+target.vz*lead-p.z;
    } else {
      const goalAngle=game.t*(p.id%2 ? .44 : -.44)+p.id*2.2;
      const radius=Math.min(rim*(.73+.03*(p.id%3)),4.5+game.random()*1.6);
      const goal=playableGoal(game,p,Math.cos(goalAngle)*radius,Math.sin(goalAngle)*radius);
      ax=goal.x-p.x;az=goal.z-p.z;
    }
    const error=(game.random()-.5)*(1-skill)*.74;
    b.heading=chooseHeading(game,p,{x:ax*Math.cos(error)-az*Math.sin(error),z:ax*Math.sin(error)+az*Math.cos(error)});
    b.release=game.t>2.1+p.id*.26&&((b.hunt&&d<4.5+1.9*skill&&d>1.3) ||
      (p.radius>1.05&&(!safeAhead||ourTile?.thin)) ||
      (p.radius>1.44&&game.random()<.22));
  }
  const shootNow=b.release;
  b.release=false;
  return {x:Math.cos(b.heading),z:Math.sin(b.heading),shoot:shootNow};
}
function impact(game,p,owner,nx,nz,force,point) {
  if(p.safeUntil>game.t||!p.alive) return false;
  if(owner>0&&p.id===0) force*=game.map.power??1;   // 前几关对手手下留情，越往后越狠
  if(game.map.id==='bells'&&game.t<19) force*=.68;
  else if(game.map.id!=='square') force*=game.t<17?.82:.92;
  p.kx+=nx*force;p.kz+=nz*force;
  p.stun=Math.min(.48,.10+force*.032);
  p.safeUntil=game.t+.48;
  if(owner!==p.id) {
    p.shove=owner;p.shoveUntil=game.t+2.5;
  }
  game.events.push({kind:'hit',id:p.id,owner,...point,size:force/7});
  return true;
}
function movePlayer(game,p,input,dt) {
  const d=unit(input.x,input.z);
  const active=d.d>.10, nextAim=active?d:null;
  if(nextAim){p.dx=nextAim.x;p.dz=nextAim.z;}
  if(input.shoot) shoot(game,p);
  const stride=active ? clamp(d.d,0,1)*(1-Math.max(0,p.stun)*1.53) : 0;
  const maxSpeed=5.18-(p.radius||0)*.74;
  const blend=1-Math.exp(-dt*(active ? 9.9 : 12.5));
  p.vx+=(d.x*stride*maxSpeed-p.vx)*blend;
  p.vz+=(d.z*stride*maxSpeed-p.vz)*blend;
  const drag=Math.exp(-dt*2.70);
  p.kx*=drag;p.kz*=drag;p.stun=Math.max(0,p.stun-dt);
  const w=spinFlow(game,p.x,p.z);
  p.x+=(p.vx+p.kx+flowAt(game,p.x,p.z)-w*p.z)*dt;p.z+=(p.vz+p.kz+w*p.x)*dt;
  p.move=Math.hypot(p.vx,p.vz);
  const on=tileAt(game,p.x,p.z);
  if(active&&!input.shoot&&p.move>.7&&on&&!on.gone) {
    const old=p.radius;
    p.radius=clamp(Math.max(MIN_BALL,p.radius)+dt*p.move*(on.powder ? .095 : .071),MIN_BALL,LIMIT);
    p.rolled+=dt*p.move/p.radius;
    if(old<1.09&&p.radius>=1.09) game.events.push({kind:'large',id:p.id,x:p.x,z:p.z});
  }
}
function bouncePlayers(game) {
  for(const p of game.players) {
    if(!p.alive) continue;
    const held=ballCenter(p);
    for(const b of game.bumpers) {
      const tight=unit(p.x-b.x,p.z-b.z);
      const forward=p.radius>.28?unit(held.x-b.x,held.z-b.z):null;
      const bodyDepth=b.radius+BODY-tight.d;
      const ballDepth=forward?b.radius+p.radius*.89-forward.d:0;
      if(bodyDepth<=0&&ballDepth<=0) continue;
      const n=tight.d>.001?tight:{x:-p.dx,z:-p.dz};
      const correction=Math.max(bodyDepth,ballDepth*.69)+.025;
      p.x+=n.x*correction;p.z+=n.z*correction;
      if(p.bumperWait>game.t) break;
      p.kx+=n.x*4.85;p.kz+=n.z*4.85;
      p.bumperWait=game.t+.42;
      b.hitAt=game.t;
      game.events.push({kind:'bounce',id:p.id,x:b.x,z:b.z});
      break;
    }
  }
}
function bounceShot(game,shot) {
  for(const b of game.bumpers) {
    if(b.id===shot.lastBumper&&shot.bumperWait>game.t) continue;
    const n=unit(shot.x-b.x,shot.z-b.z);
    const surface=b.radius+shot.radius*.86;
    if(n.d>surface||n.d<.0001) continue;
    const speed=shot.vx*n.x+shot.vz*n.z;
    if(speed>=0) continue;
    shot.vx-=n.x*speed*1.89;shot.vz-=n.z*speed*1.89;
    const heading=unit(shot.vx,shot.vz);
    shot.dx=heading.x;shot.dz=heading.z;
    shot.x=b.x+n.x*(surface+.031);shot.z=b.z+n.z*(surface+.031);
    shot.bumperWait=game.t+.24;
    shot.lastBumper=b.id;
    b.hitAt=game.t;
    game.events.push({kind:'bounce',id:shot.owner,x:b.x,z:b.z});
    return;
  }
}
function collidePlayers(game) {
  const living=game.players.filter(p=>p.alive);
  for(let i=0;i<living.length;i++) for(let j=i+1;j<living.length;j++) {
    const a=living[i],b=living[j],v=unit(b.x-a.x,b.z-a.z);
    if(v.d<BODY*2&&v.d>.00001) {
      const push=(BODY*2-v.d)*.52;
      a.x-=v.x*push;a.z-=v.z*push;b.x+=v.x*push;b.z+=v.z*push;
    }
    const ac=a.radius?ballCenter(a):null,bc=b.radius?ballCenter(b):null;
    if(ac&&bc&&a.radius+b.radius>1.18&&Math.hypot(ac.x-bc.x,ac.z-bc.z)<(a.radius+b.radius)*.88) {
      const delta=a.radius-b.radius;
      if(Math.abs(delta)>.24) {
        const winner=delta>0?a:b,loser=delta>0?b:a;
        const sign=delta>0?1:-1;
        if(impact(game,loser,winner.id,v.x*sign,v.z*sign,2.5+Math.abs(delta)*5,{x:loser.x,z:loser.z})) {
          loser.radius=0;winner.radius=Math.max(MIN_BALL,winner.radius-.14);
        }
      } else if(a.safeUntil<=game.t&&b.safeUntil<=game.t) {
        impact(game,a,b.id,-v.x,-v.z,3.2,ac);impact(game,b,a.id,v.x,v.z,3.2,bc);
        a.radius=Math.max(MIN_BALL,a.radius-.13);b.radius=Math.max(MIN_BALL,b.radius-.13);
      }
      continue;
    }
    for(const [from,to,center] of [[a,b,ac],[b,a,bc]]) {
      if(!center||from.radius<.65) continue;
      const hit=unit(to.x-center.x,to.z-center.z);
      if(hit.d>from.radius*.88+BODY) continue;
      const angle=unit(from.dx*.66+v.x*(from===a?.34:-.34),from.dz*.66+v.z*(from===a?.34:-.34));
      if(impact(game,to,from.id,angle.x,angle.z,3.25+from.radius*4.9,center)) {
        from.radius=Math.max(MIN_BALL,from.radius-.20);
        if(to.radius<from.radius+.2) to.radius=0;
      }
    }
  }
}
function moveShots(game,dt) {
  for(const shot of game.shots) {
    shot.time+=dt;
    const speed=Math.hypot(shot.vx,shot.vz);
    shot.x+=(shot.vx+flowAt(game,shot.x,shot.z)*1.27)*dt;shot.z+=shot.vz*dt;shot.rolled+=speed*dt/shot.radius;
    const t=tileAt(game,shot.x,shot.z);
    if(!t||t.gone||shot.time>2.2) {shot.active=false; continue;}
    shot.vx*=Math.exp(-dt*.23);shot.vz*=Math.exp(-dt*.23);
    if(game.bumpers.length) bounceShot(game,shot);
    for(const p of game.players) {
      if(!p.alive||p.id===shot.owner) continue;
      const point={x:shot.x,z:shot.z};
      const shield=p.radius>0&&ballCenter(p);
      if(shield&&Math.hypot(shot.x-shield.x,shot.z-shield.z)<(shot.radius+p.radius)*.81&&p.radius>=shot.radius*.80) {
        p.radius=Math.max(MIN_BALL,p.radius-shot.radius*.26);
        game.events.push({kind:'block',id:p.id,...point,size:shot.radius});
        shot.active=false;break;
      }
      if(Math.hypot(p.x-shot.x,p.z-shot.z)>shot.radius*.89+BODY) continue;
      const force=2.95+shot.radius*9.2;
      if(impact(game,p,shot.owner,shot.dx,shot.dz,force,point)) {
        p.radius=0;shot.active=false;
      }
      if(!shot.active) break;
    }
  }
  game.shots=game.shots.filter(shot=>shot.active);
}
function floorEvents(game) {
  for(const p of game.players) {
    if(!p.alive||p.radius<1.09) continue;
    const tile=tileAt(game,p.x,p.z);
    if(tile?.thin&&!tile.gone&&!tile.warning) {
      tile.dropAt=Math.min(tile.dropAt,game.t+.88);
      game.events.push({kind:'crack',id:p.id,...tileWorld(game,tile)});
    }
  }
  for(const t of game.tiles.values()) {
    if(t.gone) continue;
    if(game.t>=t.dropAt) {
      t.gone=true;
      game.events.push({kind:'sink',...tileWorld(game,t)});
    } else if(!t.warning&&game.t>=t.dropAt-1.42) {
      t.warning=true;
      game.events.push({kind:'warning',...tileWorld(game,t),tip:t.tip,bridge:t.bridge});
    }
  }
}
function runSleigh(game) {
  const s=game.sleigh;
  if(!s) return;
  if(game.t>=s.next&&game.t+SLEIGH.warn+1.6<ROUND) {
    const options=LANES.filter(z=>z!==s.lane&&[...game.tiles.values()].some(t=>!t.gone&&Math.abs(t.z-z)<.1&&t.dropAt>game.t+4));
    if(options.length) {
      s.lane=options[Math.floor(game.random()*options.length)];
      s.dir=game.random()<.5?1:-1;s.warnAt=game.t;s.runAt=game.t+SLEIGH.warn;s.run++;
      game.events.push({kind:'sleighWarning',z:s.lane,dir:s.dir});
    }
    s.next=game.t+SLEIGH.warn+2*SLEIGH.span/SLEIGH.speed+5.2;
  }
  const ran=game.t-s.runAt;
  s.x=ran>=0&&ran<2*SLEIGH.span/SLEIGH.speed?-SLEIGH.span*s.dir+s.dir*SLEIGH.speed*ran:-99;
  if(s.x===-99) return;
  if(ran<1/60) game.events.push({kind:'sleighGo',z:s.lane,dir:s.dir});
  for(const p of game.players) {
    if(!p.alive||p.sleighRun===s.run) continue;
    if(Math.abs(p.z-s.lane)<SLEIGH.width&&Math.abs(p.x-s.x)<1.25) {
      p.sleighRun=s.run;p.safeUntil=0;
      const side=p.z>=s.lane?1:-1;
      impact(game,p,p.shoveUntil>=game.t?p.shove:-1,s.dir*.35,side*.94,11.5,{x:p.x,z:p.z});
      p.radius=0;
      game.events.push({kind:'sleighHit',id:p.id,x:p.x,z:p.z});
    }
  }
  for(const shot of game.shots) if(Math.abs(shot.z-s.lane)<SLEIGH.width+shot.radius*.5&&Math.abs(shot.x-s.x)<1.3) shot.active=false;
}
function sinkPlayers(game,dt) {
  let alive=game.players.filter(p=>p.alive).length;
  for(const p of game.players) {
    if(!p.alive) continue;
    const tile=tileAt(game,p.x,p.z);
    p.off=!tile||tile.gone?p.off+dt:0;
    if(p.off<.16) continue;
    p.alive=false;p.fallAt=game.t;p.rank=alive--;
    const owner=p.shoveUntil>=game.t?p.shove:-1;
    if(owner>=0) game.players[owner].score++;
    game.events.push({kind:'fall',id:p.id,owner,x:p.x,z:p.z});
  }
  return alive;
}
function conclude(game,clockExpired) {
  const living=game.players.filter(p=>p.alive);
  living.sort((a,b)=>b.score-a.score || b.radius-a.radius || Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
  living.forEach((p,i)=>{p.rank=i+1;});
  const me=game.players[0];
  game.finish={rank:me.rank,score:me.score,goal:clockExpired?'time':me.alive?'last':'fall',time:game.t};
  game.phase='over';
}
export function stepRound(game,input,dt=TICK) {
  if(game.phase!=='play') return;
  const justBefore=game.t;
  game.t=Math.min(ROUND,game.t+dt);
  if(game.map.id==='treetop') game.spin+=spinRate(game.t)*dt;
  if(game.map.id==='wind'&&game.t+1.1<ROUND&&Math.floor((game.t+1.1)/WIND_PERIOD)>Math.floor((justBefore+1.1)/WIND_PERIOD)) {
    game.events.push({kind:'windWarning'});
  }
  for(const p of game.players) {
    if(p.alive) movePlayer(game,p,p.id===0?input:pilot(game,p),dt);
  }
  if(game.bumpers.length) bouncePlayers(game);
  collidePlayers(game);
  moveShots(game,dt);
  runSleigh(game);
  floorEvents(game);
  const alive=sinkPlayers(game,dt);
  if(!game.players[0].alive||alive<=1||game.t>=ROUND) conclude(game,game.t>=ROUND);
}

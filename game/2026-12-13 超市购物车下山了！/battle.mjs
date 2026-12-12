// Independent deterministic item stream. The old course, steering and shop RNG stay intact.
export const labels={banana:'香蕉皮',magnet:'巨型磁铁',giant:'超大购物车',paper:'卷纸风暴',cola:'可乐喷射'}
export const durations={magnet:5,giant:4,cola:3,wrap:1.8}
const keys=Object.keys(labels)
function luck(a){
 a.itemSeed=(Math.imul(a.itemSeed,1664525)+1013904223)>>>0
 return a.itemSeed/4294967296
}
const racing=a=>!a.done&&!a.launch&&!a.intro
const same=(a,b)=>a.side*b.side>=0
function row(p,s,slots){
 const n=p.shelves.length
 const bags=slots.map(d=>({s,d,row:n,taken:false,when:-10}))
 p.shelves.push({s,bags});p.bags.push(...bags)
}
export function initBattle(p){
 const seed=(Math.round(p.seed*100000)^0x2b9fe605)>>>0
 const r={itemSeed:seed}
 p.shelves=[];p.bags=[];p.peels=[];p.rolls=[]
 // The launch row is reachable without steering. Subsequent groups move each race.
 row(p,15,[-4,0,4])
 const {length,forks}=p.track
 for(let s=116+Math.floor(luck(r)*33);s<length-63;s+=120+Math.floor(luck(r)*61)){
  for(let delta=0;delta<=55;delta+=5){
   const z=s+delta
   if(z>length-42||forks.some(f=>Math.abs(f.s-z)<12||Math.abs(f.e-z)<7))continue
   const split=forks.some(f=>z>=f.s&&z<f.e)
   const clear=d=>!p.items.some(o=>Math.abs(o.d-d)<o.w/2+1.19&&
    (o.k==='ramp'?z>=o.s-11&&z<=o.s+6:Math.abs(z-o.s)<(o.k==='coin'?5:10)))
   const slots=[]
   for(const k of [-1,1]){
    const choices=[2.05,3.55,5.05].map(d=>d*k).filter(clear)
    if(choices.length)slots.push(choices[Math.floor(luck(r)*choices.length)])
   }
   if(slots.length!==2)continue
   if(!split&&clear(0)&&slots.every(x=>Math.abs(x)>2.9)&&luck(r)<.6)slots.push(0)
   row(p,z,slots);s=z;break
  }
 }
 for(const [i,a] of [p,...p.bots].entries()){
  Object.assign(a,{held:'',lastItem:'',itemSeed:(seed^Math.imul(i+1,0x9e3779b1))>>>0,shelf:0,used:0,
   bananaHits:0,paperHits:0,pushHits:0,pulled:0,magnet:0,cola:0,giant:0,wrap:0,immune:0,
   push:0,stagger:0,react:0,bagTime:-5,lastCast:-10,grow:0})
 }
}
function front(p,a){
 let closest,dist=100
 const inspect=b=>{
  if(b===a||!racing(b)||!same(a,b)||b.immune>0||b.giant>0||b.wrap>0)return
  if(p.rolls.some(t=>t.to===b))return
  const gap=b.s-a.s
  if(gap>.1&&gap<=dist){closest=b;dist=gap}
 }
 inspect(p)
 for(const b of p.bots)inspect(b)
 return closest
}
export function rollItem(p,a){
 const rank=a===p?p.rank:1+Number(p.s>a.s)+p.bots.filter(b=>b.s>a.s&&!b.launch).length
 // A leader gets more defensive items, a trailing driver gets more opportunities to chase.
 const weights=rank<=2?[32,24,24,11,9]:rank>=6?[5,12,20,23,40]:[16,18,21,24,21]
 if(!front(p,a))weights[3]=0
 if(![p,...p.bots].some(b=>a!==b&&racing(b)&&same(a,b)&&b.s<a.s&&a.s-b.s<95))weights[0]=0
 keys.forEach((k,i)=>{if(a.lastItem===k||a[k]>0)weights[i]=0})
 let pick=luck(a)*weights.reduce((x,y)=>x+y,0)
 for(let i=0;i<keys.length;i++)if((pick-=weights[i])<0)return keys[i]
 return 'cola'
}
function pickup(p,a){
 const next=p.shelves[a.shelf]
 if(!next||a.s<next.s-1.28)return
 if(a.s>next.s+1.28){a.shelf++;return}
 const bag=next.bags.find(o=>(!a.side||a.side*o.d>0)&&Math.abs(a.d-o.d)<1.65+.5*a.grow)
 if(!bag)return
 a.shelf++
 // A full slot is safe. An unusable roll can be traded for a new bag.
 if(a.held&&!(a.held==='paper'&&!front(p,a)))return
 if(a!==p&&(a.time-a.lastCast<5.8||luck(a)<(bag.row===0?.76:.26)))return
 a.held=rollItem(p,a);a.lastItem=a.held;a.bagTime=a.time;a.react=.65+luck(a)*1.6
 if(a===p){
  bag.taken=true;bag.when=p.time
  p.events.push({type:'bag',item:a.held})
 }
}
export function cast(p,a=p){
 const k=a.held
 if(!k||!racing(a)||!racing(p))return false
 if(k==='paper'){
  const to=front(p,a)
  if(!to){if(a===p)p.events.push({type:'empty'});return false}
  // An incoming roll marks its lane before impact. Keep steering to dodge.
  p.rolls.push({from:a,to,d:to.d,age:0,span:to===p?1:.48})
  if(to===p)p.events.push({type:'alert'})
 }else if(k==='banana'){
  const s=a.s-2.2
  const side=p.track.forks.some(f=>s>=f.s&&s<f.e)?Math.sign(a.d)||1:0
  p.peels.push({owner:a,s,d:a.d,side,life:6,age:0})
 }else if(k==='giant'){
  a.giant=durations.giant;a.wrap=a.skid=a.stagger=0
 }else if(k==='magnet'){
  a.magnet=durations.magnet
 }else if(k==='cola'){
  a.cola=durations.cola;a.skid=0
 }else return false
 a.used++;a.held='';a.lastCast=a.time
 if(a===p)p.events.push({type:k})
 return true
}
function botAction(p,a,dt){
 if(!a.held)return
 a.react-=dt
 if(a.react>0||a.wrap>0)return
 a.react=.25
 if(a.held==='banana'){
  // Leave the chasing car room to react. Avoid dropping a trap right under it.
  const behind=b=>racing(b)&&same(a,b)&&a.s-b.s>0&&Math.abs(a.d-b.d)<2.1
  if(behind(p)&&a.s-p.s<18)return
  if(a.time-a.bagTime<3&&!([p,...p.bots].some(b=>behind(b)&&a.s-b.s<58)))return
 }
 if(a.held==='paper'&&!front(p,a))return
 if(a.held==='giant'&&a.time-a.bagTime<3&&![p,...p.bots].some(b=>a!==b&&racing(b)&&same(a,b)&&Math.abs(b.s-a.s)<12))return
 cast(p,a)
}
function updateCar(p,a,dt){
 if(!racing(a))return
 for(const k of ['immune','giant','wrap','cola','magnet','stagger'])a[k]=Math.max(0,a[k]-dt)
 a.grow=Math.max(0,Math.min(1,a.grow+(a.giant>0?dt:-dt)*4.8))
 a.push*=Math.exp(-dt*7.5)
 pickup(p,a)
 if(a!==p)botAction(p,a,dt)
 if(!a.immune&&!a.giant&&a.air<.42&&!a.ramp){
  for(const trap of p.peels){
   if(trap.owner===a||trap.life<=0||!same(a,trap)||Math.abs(a.s-trap.s)>1.05||Math.abs(a.d-trap.d)>1.65)continue
   trap.life=0;a.skid=.81;a.speed*=.62;a.immune=3.3
   a.stagger=.65;trap.owner.bananaHits++
   if(a===p)p.events.push({type:'slipped'})
   else if(trap.owner===p)p.events.push({type:'peelHit'})
   break
  }
 }
}
export function battle(p,dt){
 for(let i=p.peels.length-1;i>=0;i--){
  const a=p.peels[i];a.age+=dt;a.life-=dt
  if(a.life<=0)p.peels.splice(i,1)
 }
 for(let i=p.rolls.length-1;i>=0;i--){
  const r=p.rolls[i],a=r.to
  r.age+=dt
  if(r.age<r.span&&racing(a)&&same(a,r.from))continue
  p.rolls.splice(i,1)
  const missed=!racing(a)||!same(a,r.from)||a.giant>0||a.immune>0||a===p&&Math.abs(a.d-r.d)>1.85
  if(missed){
   if(r.from===p||a===p)p.events.push({type:a===p?'dodge':'miss'})
   continue
  }
  a.wrap=durations.wrap;a.speed*=.65;a.immune=4.3;r.from.paperHits++
  if(a===p)p.events.push({type:'wrapped'})
  else if(r.from===p)p.events.push({type:'paperHit'})
 }
 updateCar(p,p,dt)
 for(const a of p.bots)updateCar(p,a,dt)
}


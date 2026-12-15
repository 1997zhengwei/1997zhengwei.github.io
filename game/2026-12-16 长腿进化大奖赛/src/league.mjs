// Grand Prix rules and persistent awards. The race object holds only this run's counters.
export const upgrades=[
 {name:'蓄能',desc:'充能速度',step:8,unit:'%',cost:[26,58,104,175]},
 {name:'腿力',desc:'飞踢距离',step:1.5,unit:'m',cost:[32,66,118,190]},
 {name:'喷射',desc:'命中加速',step:.15,unit:'秒',cost:[35,72,126,206]}
]
export const requirements=[0,2,5,10]
export const objectives=[
 ['踢飞 2 辆',p=>p.hits>=2],
 ['射门 2 次',p=>p.goals>=2],
 ['完美 10 次',p=>p.perfect>=10],
 ['滑冰 2 次',p=>p.ice>=2],
 ['射门 3 次',p=>p.goals>=3],
 ['跨火 3 次',p=>p.lava>=3]]
export const missions=l=>['前三',objectives[l][0],'冠军']
export const medalCount=data=>data.medals.flat().filter(Boolean).length
export function settle(data,r){
 const p=r.p,l=r.level,place=p.place
 const outcomes=[place<=3,objectives[l][1](p),place===1]
 const won=[]
 outcomes.forEach((ok,i)=>{
  if(ok&&!data.medals[l][i]){
   data.medals[l][i]=true;won.push(missions(l)[i])
  }
 })
 return won
}
export function training(data,i){
 const spec=upgrades[i],rank=data.train[i],cost=spec.cost[rank]
 if(cost==null||data.coins<cost||medalCount(data)<requirements[rank])return false
 data.coins-=cost;data.train[i]++
 return true
}
export function charge(p,value){
 p.energy=Math.min(100,p.energy+value*(1+p.train[0]*.08))
}
export function target(r){
 const p=r.p,o=r.tests[p.idx],gap=o?o.s-p.s:Infinity
 if(p.fall||r.t<0||r.over||p.kick>0)return null
 // Football is a free kick even while the skill is charging.
 if(o?.type==='s'&&!o.shot&&gap<=43&&gap>=0&&Math.abs(p.x-o.x)<2.35)return {ball:o}
 if(p.energy<100)return null
 const range=14+p.evo*1.45+p.train[1]*1.5+(p.height>.55?4:0)
 const width=3.4+p.evo*.24
 const limit=o&&'bfjwg'.includes(o.type)?Math.min(range,gap):range
 const list=r.runners.filter(c=>c.id&&!c.done&&!c.out&&!c.fall&&c.s-p.s>=-1.3&&c.s-p.s<=limit&&Math.abs(c.x-p.x)<width)
 list.sort((a,b)=>a.s-b.s)
 return {list:list.slice(0,p.evo===5?3:2)}
}
export function kick(r){
 const p=r.p,aim=target(r)
 if(!aim)return false
 const ball=aim.ball,foes=aim.list||[]
 p.kick=.68;p.kickSide=(ball||foes[0]||p).x>=p.x?1:-1
 p.kickX=(ball||foes[0]||p).x-p.x
 p.kickZ=Math.min(10,Math.max(3,(ball||foes[0]||p).s-p.s))
 p.kicks++
 let text,kind='kick'
 if(ball){
  const before=Math.floor(p.energy)
  ball.shot={time:r.t,s:p.s};p.goals++;charge(p,35)
  text=p.energy===100?'进球！能量全满':'进球！能量 +'+(Math.floor(p.energy)-before);kind='goal'
 }else{
  p.energy=0
  if(foes.length)p.impact=.31
  for(const c of foes){
   c.fall=1.04;c.hit=1.04;c.air=c.up=c.height=c.boost=c.draft=0
   c.v=Math.min(11,c.v);c.legFall=false;c.press=false;c.evo=Math.max(0,c.evo-1)
   c.side=foes.length>1?(foes[0]===c?1:-1):c.x>=p.x?1:-1
  }
  p.hits+=foes.length
  text=foes.length>1?'一脚踢飞 '+foes.length+' 辆！':foes.length?'踢飞了'+foes[0].name+'！':'蹬地冲刺！'
 }
 p.boost=Math.max(p.boost,(ball?1.3:foes.length?.98:1.6)+p.train[2]*.15)
 r.signals.push({kind,text})
 return true
}
export function standings(r){
 const sorted=r.runners.filter(c=>!c.out).sort((a,b)=>a.done&&b.done?a.clock-b.clock:b.s-a.s)
 sorted.forEach((c,i)=>c.place=i+1)
 if(r.ko&&sorted.length>2&&sorted[0].s>=r.nextCut){
  const last=sorted.pop()
  last.out=true;last.clock=r.t;r.left=sorted.length
  r.nextCut=r.left===2?Infinity:r.map.length*(9-r.left)/7
  r.signals.push({kind:'cut',text:last.name+'出局 · 剩 '+r.left+' 辆'})
 }
 if(r.p.out||r.p.done)r.over=true
}

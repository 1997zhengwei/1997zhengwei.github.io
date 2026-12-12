import {tracks} from './track.mjs'
export const recordSlot=(level,pro)=>level+(pro?tracks.length:0)
// Only podiums from consecutive normal races count. Keep later legacy records intact.
export function cleared(save){
 const first=tracks.findIndex((_,i)=>(save.best[recordSlot(i,false)]?.rank??9)>3)
 return first<0?tracks.length:first
}
export function available(save,i,pro=false){
 return Number.isInteger(i)&&i>=0&&i<tracks.length&&i<cleared(save)+(pro?0:1)
}
export function resumeTour(save){
 save.level=Math.min(save.level,cleared(save))
 save.pro=save.pro&&available(save,save.level,true)
}
export const models=[
 {name:'经典购物车',price:0,desc:'标准车篮 · 灵活转向',speed:0,shield:0},
 {name:'薄荷堡垒',price:92,desc:'防撞 +2 · 极速 +4 km/h',speed:1.1,shield:2},
 {name:'火箭快线',price:235,desc:'极速 +12 km/h · 加速更久',speed:3.33,shield:0}
]
export const mods=[
 {name:'竞速轮',cost:[17,36,62,95],detail:'每级极速 +3 km/h'},
 {name:'保险杠',cost:[19,39,68,105],detail:'每级抵挡 1 次撞击'},
 {name:'吸券器',cost:[13,30,52,85],detail:'每级拾取范围 +0.6 m'}
]
const valid=(n,max=1e8)=>Number.isInteger(n)&&n>=0&&n<=max?n:0
export function restore(data){
 const s=data&&typeof data==='object'?data:{}
 const owned=models.map((_,i)=>!i||s.owned?.[i]===true)
 const old=s.best?.length===6
 const best=Array.from({length:tracks.length*2},(_,i)=>{
  const slot=old?(i%tracks.length>=3?-1:i%tracks.length+(i>=tracks.length?3:0)):i
  const b=s.best?.[slot]
  if(!b||!Number.isFinite(b.time)||b.time<=0||!valid(b.rank,8))return null
  return {time:b.time,score:valid(b.score),rank:b.rank,splits:Array.isArray(b.splits)?b.splits.slice(0,6).map(x=>Number.isFinite(x)?x:0):[]}
 })
 return {wallet:valid(s.wallet),owned,model:owned[valid(s.model,2)]?valid(s.model,2):0,
  levels:mods.map((_,i)=>valid(s.levels?.[i],mods[i].cost.length)),best,level:valid(s.level,tracks.length-1),pro:!!s.pro,muted:!!s.muted,races:valid(s.races)}
}
export function buy(s,type,i){
 if(!Number.isInteger(i)||i<0||i>=3)return false
 if(type==='cart'){
  const price=s.owned[i]?0:models[i].price
  if(s.wallet<price||s.model===i)return false
  s.wallet-=price;s.owned[i]=true;s.model=i
 }else if(type==='part'){
  const price=mods[i].cost[s.levels[i]]
  if(!price||s.wallet<price)return false
  s.wallet-=price;s.levels[i]++
 }else return false
 return true
}
export function spec(s){
 const [wheel,guard,mag]=s.levels,m=models[s.model]
 return {model:s.model,cap:24+m.speed+wheel*3/3.6,shield:guard+m.shield,reach:mag*.6,boost:s.model===2?.6:0}
}
export function deposit(s,p){
 const earned=p.tickets-p.paid
 if(earned>0){p.paid=p.tickets;s.wallet+=earned}
 if(p.settled||!p.done)return
 p.settled=true;s.races++
 if(!p.complete)return
 const before=cleared(s)
 const recordId=recordSlot(p.level,p.pro),b=s.best[recordId]
 p.cargoReward=Math.floor(p.cargo/3)
 p.prize=(p.pro?3:0)+[0,7,5,4,3,2,2,1,1][p.rank]+p.cargoReward
 p.record=!!b&&p.time<b.time
 s.best[recordId]={rank:Math.min(b?.rank||8,p.rank),score:Math.max(b?.score||0,score(p)),time:Math.min(b?.time||Infinity,p.time),splits:(!b||p.record)?[...p.splits]:b.splits}
 p.unlocked=cleared(s)>before
 s.wallet+=p.prize
}
export const score=p=>Math.round((p.complete?Math.max(0,p.track.length/18-p.time)*40:0)+p.cargo*200+p.pickups*30+p.best*5+p.s*.5+p.prize*45)

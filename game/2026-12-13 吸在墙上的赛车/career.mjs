export const cars=[
 // name, cleared stages, price, speed, magnet, nitro, armour, benefit
 ['白隼',0,0,0,0,0,0,'均衡底盘 · 灵活入门'],
 ['雷隼',3,260,.65,.45,.1,0,'磁力快充 · 连续弹射'],
 ['赤鲨',6,520,1.35,.12,.25,.22,'强化护甲 · 撞后快恢复'],
 ['幻翼',9,870,2.05,.24,.55,.1,'长效氮气 · 直线超车'],
 ['星冕',11,1280,2.7,.42,.42,.22,'全能旗舰 · 冲击冠军']
]
export const parts=['极速','磁力','氮气','护甲'],prices=[70,155,295,460,690],needs=[0,2,4,7,10]
export function stats(a){
 const [v,m,n,d]=a.parts,c=cars[a.model]
 return {model:a.model,engine:c[3]+.78*v,cycle:3.45-c[4]-.24*m,duration:2.65+c[5]+.21*n,resist:c[6]+.09*d}
}
export function restore(data={}){
 const num=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0
 const records=[]
 for(let i=0;i<12;i++){
  const r=data?.records?.[i]
  if(!r||!Number.isFinite(r.time)||r.time<=0||![1,2,3].includes(r.place))break
  records.push({time:r.time,place:r.place})
 }
 const cleared=records.length,owned=cars.map((c,i)=>!i||!!data?.owned?.[i]&&cleared>=c[1])
 return {records,unlock:Math.min(11,cleared),owned,model:owned[data?.model]?num(data.model,4):0,
  credits:num(data?.credits,1e9),parts:parts.map((_,i)=>Math.min(num(data?.parts?.[i],5),needs.filter(n=>cleared>=n).length)),
  skin:num(data?.skin,2),mute:data?.mute===true}
}
export function buy(a,model){
 if(!cars[model]||cars[model][1]>a.records.length)return false
 const cost=a.owned[model]?0:cars[model][2]
 if(a.credits<cost)return false
 a.credits-=cost;a.owned[model]=true;a.model=model;return true
}
export function tune(a,i){
 const rank=a.parts[i]
 if(rank==null||rank>=5||a.records.length<needs[rank]||a.credits<prices[rank])return false
 a.credits-=prices[rank];a.parts[i]++;return true
}
export function award(a,p){
 if(!p.done||p.paid)return
 const old=a.records[p.level],first=p.won&&!old
 const record=p.won&&(!old||old.place>p.place||old.place===p.place&&old.time>p.time)
 const bonus=first?45:0
 const credits=bonus+[0,62,51,43,31,26,21,16,12][p.place]+p.level*3
 if(record)a.records[p.level]={place:p.place,time:p.time}
 a.unlock=Math.min(11,a.records.length)
 a.credits+=credits
 return p.paid={credits,bonus,record}
}

import {pair} from './colors.mjs'
import {shapes} from './curves.mjs'
import {levels,stars} from './levels.mjs'
export const names=levels.map(l=>l.name)
export const motifs=levels.map(l=>l.answer)
export const N=1080,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const wrap=i=>(i%N+N)%N
function resample(ps){
 let d=[0]
 for(let i=1;i<ps.length;i++)d.push(d[i-1]+Math.hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1]))
 let j=0,L=d.at(-1)
 return {L,list:Array.from({length:N},(_,i)=>{
  const u=L*i/N
  while(d[j+1]<=u)j++
  return ps[j].map((x,k)=>x+(ps[j+1][k]-x)*(u-d[j])/(d[j+1]-d[j]))
 })}
}
export function circuit(id){
 const {length:L,count}=levels[id],ds=L/N
 const level=clamp((id-1)/14),span=72-14*level,green=.62+level*.108,pace=1+level*.30+level**6*.08
 let {list}=resample(shapes[id])
 // Round the ink strokes before laying out the road, preserving the silhouette.
 for(let k=0;k<3;k++){
  const r=[13,17,10,9,10,9,9,10,7,8,10,7,7,5,7,6][id]
  list=list.map((_,i)=>[0,1].map(c=>{
   let v=0
   for(let j=-r;j<=r;j++)v+=list[wrap(i+j)][c]
   return v/(2*r+1)
  }))
  let b=resample([...list,list[0]])
  list=b.list.map(([x,z])=>[x*L/b.L,z*L/b.L])
 }
 // Ease tight cusps locally. Measured in metres, independent of the page scale.
 for(let pass=0;pass<230;pass++){
  const safe=13+level*2.5
  let changed=false
  const p=list
  list=p.map(([x,z],i)=>{
   const [a,b]=p[wrap(i-1)],[d,e]=p[wrap(i+1)]
   const angle=Math.abs(Math.atan2((x-a)*(e-z)-(z-b)*(d-x),(x-a)*(d-x)+(z-b)*(e-z)))
   if(angle*safe<ds*.99)return [x,z]
   changed=true
   return [x+(d+a-2*x)*.24,z+(b+e-2*z)*.24]
  })
  if(!changed)break
  list=resample([...list,list[0]]).list
 }
 const fitted=resample([...list,list[0]])
 list=fitted.list.map(([x,z])=>[x*L/fitted.L,z*L/fitted.L])
 const center=[0,1].map(k=>{const a=list.map(p=>p[k]);return (Math.min(...a)+Math.max(...a))/2})
 list=list.map(([x,z])=>[x-center[0],z-center[1]])
 const pts=list.map(([x,z],i)=>{
  const a=list[wrap(i-1)],b=list[wrap(i+1)],h=Math.atan2(b[1]-a[1],b[0]-a[0])
  return {x,z,tx:Math.cos(h),tz:Math.sin(h)}
 })
 for(let i=0;i<N;i++){
  const a=pts[wrap(i-19)],b=pts[wrap(i+19)]
  pts[i].bend=Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz)
 }
 const peaks=[],space=(a,b)=>Math.min(Math.abs(a-b),N-Math.abs(a-b))*ds
 for(const i of pts.map((_,i)=>i).sort((a,b)=>Math.abs(pts[b].bend)-Math.abs(pts[a].bend))){
  if(Math.abs(pts[i].bend)>.21&&peaks.every(j=>space(i,j)>110))peaks.push(i)
 }
 peaks.sort((a,b)=>a-b)
 let gap=0,start=0
 const turns=[]
 peaks.forEach((i,k)=>{
  const len=(peaks[k+1]??peaks[0]+N)-i
  const parts=Math.ceil(len*ds/202)
  for(let j=0;j<parts;j++){
   turns.push(wrap(i+Math.round(len*j/parts)))
   if(len/parts>gap){gap=len/parts;start=wrap(i+Math.round(len*(j+.5)/parts))}
  }
 })
 if(id>=2){
  // Choose a quiet start, then shift the beat of each gate towards local curvature.
  start=pts.reduce((a,b,i)=>Math.abs(pts[a].bend)>Math.abs(b.bend)?i:a,0)
  if(id===15)start=0
  if(id===11)start=Math.round(N*.065)
 }
 const path=pts.slice(start).concat(pts.slice(0,start))
 path.forEach((p,i)=>{const a=i*2*Math.PI/N;p.y=5*Math.sin(3*a)+2.6*Math.sin(5*a+.7)+1.9*Math.cos(a*7)})
 let bends=turns.map(i=>wrap(i-start)*ds).sort((a,b)=>a-b)
 if(id>=2){
  const stride=L/count,drift=Math.min(.19*stride,(stride-span-13)*.5)
  bends=Array.from({length:count},(_,i)=>{
   let mid=stride*(i+.5),at=mid,best=-1
   for(let j=-10;j<=10;j++){
    const s=mid+drift*j/10,score=Math.abs(path[wrap(Math.round(s/ds))].bend)-.0017*j*j
    if(score>best){best=score;at=s}
   }
   return i===0?Math.max(at,span/2+26):i===count-1?Math.min(at,L-span*.57-8):at
  })
 }
 if(id===11)path.forEach((p,i)=>{p.y=10*Math.cos(2*Math.PI*(i+start)/N)})
 function at(s,lane=0){
  const k=s/ds,i=Math.floor(k),f=k-i,a=path[wrap(i)],b=path[wrap(i+1)]
  const val=n=>a[n]*(1-f)+b[n]*f,tx=val('tx'),tz=val('tz')
  return {x:val('x')-tz*lane,z:val('z')+tx*lane,y:val('y'),tx,tz,bend:val('bend'),slope:(b.y-a.y)/ds}
 }
 return {id,L,ds,at,path,bends,green,span,pace,level}
}
export function race(c,theme=0){
 return {c,theme,side:0,marks:[],s:0,time:0,speed:19,press:false,charge:0,combo:0,perfect:0,good:0,boost:0,grade:0,rank:6,finished:false,lane:0,slide:0,turn:0,toast:'',toastTime:0,
 bots:[0,1,2,3,4].map(i=>({s:5+i*3.55,speed:18+i*.5,lane:[-3.65,3.65,-6.1,6.1,-3.65][i]}))}
}
export function phase(p){return (p.s-(p.c.bends[p.turn]??Infinity)+p.c.span/2)/p.c.span}
export const ready=p=>p.press&&phase(p)>=p.c.green&&phase(p)<=1.07&&p.charge>=.34-.075*p.c.level
export const chosen=p=>pair(p.theme,p.c.id,p.turn)[p.side]
export function release(p){
 if(!p.press||p.finished)return
 const great=ready(p)
 p.press=false
 const f=phase(p)
 if(f<0||f>1.07||p.charge<.16){p.charge=0;return}

 p.grade=great?2:1
 if(great){p.combo++;p.perfect++}else{p.good++;p.combo=0}
 p.boost=(great?1.84:.94)*(1-.41*p.c.level);p.speed+=great?5:2
 p.marks.push({side:p.side,color:chosen(p),grade:p.grade,combo:p.combo,s:p.s,time:p.time})
 p.toast=great?(p.combo>=5?'金边连漂 ×'+p.combo:p.combo>=3?'水彩连漂 ×'+p.combo:'完美喷射！'):'水彩加速'
 p.toastTime=.92;p.turn++;p.charge=0
}
export function step(p,dt){
 if(p.finished)return
 const c=p.c,f=phase(p)
 if(f>1.07){p.marks.push({grade:0,combo:0,s:p.s,time:p.time});p.turn++;p.charge=0;p.combo=0;p.toast='留白了！';p.toastTime=.55}
 const drifting=p.press&&phase(p)>=0
 if(drifting)p.charge+=dt*.45*(1+.48*c.level)
 const bend=c.at(p.s).bend,dir=Math.sign(bend)||1
 p.slide+=((drifting?dir:0)-p.slide)*(1-Math.exp(-dt*7))
 p.lane+=(p.slide*1.02-p.lane)*(1-Math.exp(-dt*6))
 p.boost=Math.max(0,p.boost-dt);p.toastTime-=dt
 const cruise=25.5-Math.min(4,Math.abs(bend)*2.55)
 const target=cruise*c.pace+(p.boost>0?(p.grade===2?12+Math.min(p.combo,3):8):0)-(drifting?1.3:p.press?2.6:0)
 p.speed+=(target-p.speed)*(1-Math.exp(-dt*3.4))
 p.s+=dt*p.speed;p.time+=dt
 p.rank=1
 p.bots.forEach((b,i)=>{
  const before=b.s,curve=Math.abs(c.at(b.s).bend)
  const rush=c.bends.some(x=>b.s>x+12&&b.s<x+12+21+i*5)
  const pace=24.6*c.pace+.71*i+.15*Math.min(1,c.id)+1.55*c.level+Math.sin(p.time*1.5+i*2)*1.28-Math.min(5,curve*2.8)+(rush?1.6+i*.36:0)
  b.speed+=(pace-b.speed)*(1-Math.exp(-dt*2.5))
  b.s+=b.speed*dt
  if(before<c.L&&b.s>=c.L)b.finish=p.time-(b.s-c.L)/b.speed
  if(p.s<c.L?b.s>p.s:b.finish!==undefined&&b.finish<p.time-(p.s-c.L)/p.speed)p.rank++
 })
 if(p.s>=c.L){p.time-=(p.s-c.L)/p.speed;p.s=c.L;p.finished=true;p.press=false}
}


export function progress(marks,total){
 return Math.round(100*marks.reduce((v,m)=>v+(m.grade===2?1:m.grade===1?.65:0),0)/total)
}
export const champion=r=>stars(r)===3
export function title(r){
 return champion(r)?'传奇艺术家':r.art>=90?'漂移大师':r.art>=70?'街头画家':r.art>=45?'水彩新星':'涂鸦学徒'
}
export function prefer(r,best){
 if(best&&stars(r)!==stars(best))return stars(r)>stars(best)
 return !best||r.art>best.art||(r.art===best.art&&(r.rank<best.rank||(r.rank===best.rank&&r.time<best.time)))
}

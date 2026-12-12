import {clamp,N,phase} from './rules.mjs'
import {inks} from './colors.mjs'
// Local rear hubs of inkcar.mjs in metres, rotated by the car's actual yaw.
export const axle=.8, rear=1.17, driftYaw=.39
export function contact(c,s,offset,slide,j){
 const a=c.at(s,offset),theta=slide*driftYaw,co=Math.cos(theta),si=Math.sin(theta)
 const lateral=(2*j-1)*axle*co-rear*si
 const behind=((2*j-1)*axle*si+rear*co)/Math.hypot(1,a.slope)
 const road=c.at(s-behind,offset+lateral)
 return {x:a.x-a.tz*lateral-a.tx*behind,z:a.z+a.tx*lateral-a.tz*behind,
  y:road.y,rx:-road.tz,rz:road.tx}
}
export function flow(p,dt,log){
 const c=p.c,live=p.press&&phase(p)>=0
 const side=live?p.side:p.blend??.5
 p.blend=(p.blend??.5)+(side-(p.blend??.5))*(1-Math.exp(-dt*6.6))
 const strength=live?(.34+.66*clamp(p.charge/.89))*Math.abs(p.slide):0
 const spray=clamp(p.boost/.57)*(p.grade===2?1:.57)
 const wet=Math.max(strength,spray)
 p.wet=(p.wet??0)+(wet-(p.wet??0))*(1-Math.exp(-dt*10))
 if(!live&&!p.boost&&!p.marks.at(-1)?.grade)p.wet=0
 const n=p.finished?N:Math.min(N,Math.floor(p.s/c.ds))
 while(log.length<=n){
  log.push({offset:p.lane,slide:p.slide,blend:p.blend,wet:p.wet,gold:p.grade===2&&p.boost>0?clamp(p.boost*2):0})
 }
}
export function pen(theme,r,j){
 const bias=j?r.blend:1-r.blend
 const t=.51*r.blend+.49*j
 return {col:inks[theme][Math.round(t*100)],t,width:.165+r.wet*(.64+.66*bias)}
}
// Missed strokes leave a pencil guide on the paper. The live 3D tyre
// marks are still visible until the camera lifts away from the circuit.
export function onPaper(c,marks,log){
 const dry=[]
 for(let i=0;i<marks.length;i++){
  if(marks[i].grade)continue
  const from=Math.max(0,Math.floor((c.bends[i]-c.span/2)/c.ds))
  const until=Math.min(log.length,Math.ceil((marks[i].s+4)/c.ds))
  for(let k=from;k<until;k++)dry[k]=true
 }
 return log.map((r,i)=>dry[i]?{...r,wet:0,gold:0}:r)
}

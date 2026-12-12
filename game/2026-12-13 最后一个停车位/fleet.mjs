import {fleet,cap,countNotes} from './upgrade.mjs'
const oldCosts=[0,2,6,10,15,20,26,32,39,46,54,63,73,84,95,108]
const progress=n=>Math.min(cap,countNotes(n))
export function restore(data){
 const r=data&&typeof data==='object'&&!Array.isArray(data)?{...data}:{}
 const old=!Array.isArray(r.xp)
 r.notes=countNotes(Number(r.notes))
 r.wallet=old?r.notes:countNotes(r.wallet)
 r.legacy=old?oldCosts.filter(x=>x<=r.notes).length-1:Math.min(fleet.length-1,countNotes(r.legacy))
 const skin=countNotes(old?r.car:r.skin)
 r.skin=skin<=r.legacy?skin:0
 r.xp=fleet.map((_,i)=>old?(i?null:progress(r.notes)):i&&r.xp[i]==null?null:progress(r.xp[i]))
 r.car=!old&&Number.isInteger(r.car)&&r.xp[r.car]!=null?r.car:0
 return r
}
export function drive(r,i){
 if(!Number.isInteger(i)||!fleet[i])return false
 if(r.xp[i]===null){
  if(r.xp[0]<cap||r.wallet<fleet[i].price)return false
  r.wallet-=fleet[i].price
  r.xp[i]=0
 }
 r.car=i
 return true
}
export function earn(r,gain){
 const n=countNotes(gain)
 r.notes+=n
 r.wallet+=n
 r.xp[r.car]=progress(r.xp[r.car]+n)
}

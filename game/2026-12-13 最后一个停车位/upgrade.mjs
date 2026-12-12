// Tuning is per vehicle. Index 0 retains the original yellow car curve.
export const stages=[
 {at:0,  title:'补丁小破车',detail:'吃音符修车，跟着节拍一次拿两个',mass:1,hit:1,seconds:.72},
 {at:5,  title:'车身翻新',detail:'换上新保险杠，挤车更有力',mass:1.18,hit:1.05,seconds:.72},
 {at:28, title:'加宽轮组',detail:'轮胎抓地更稳，贴身争位不易被挤走',mass:1.43,hit:1.10,seconds:.72},
 {at:76, title:'双涡轮',detail:'冲刺延长至 0.86 秒，冲撞更有力',mass:1.58,hit:1.22,seconds:.86},
 {at:170,title:'重装护板',detail:'侧面加装护板，受撞时后退更少',mass:1.96,hit:1.29,seconds:.86},
 {at:340,title:'霓虹车王',detail:'金翼、霓虹尾迹和 1 秒强力冲刺',mass:2.28,hit:1.36,seconds:1}
].map((s,i)=>Object.freeze({...s,level:i+1,charge:1,park:.23,skill:'均衡型'}))
export const cap=stages.at(-1).at
// [name, cost, primary, optional secondary]. Dual builds split their bonuses.
export const fleet=[
 ['黄校巴',0],['汉堡车',120,'mass'],['摩卡杯',120,'charge'],
 ['小蓝鲨',140,'hit'],['巡逻车',140,'park'],['甜筒车',160,'seconds'],
 ['青蛙球',210,'charge','park'],['小货斗',220,'mass','hit'],
 ['出租车',240,'seconds','park'],['低音炮',260,'charge','hit'],
 ['花花车',280,'mass','park'],['礼物盒',300,'mass','charge'],
 ['寿司车',330,'charge','seconds'],['夜魔王',380,'hit','seconds'],
 ['小黄鸭',420,'park','hit'],['冲浪手',480,'seconds','mass']
].map(([name,price,...traits])=>({name,price,traits}))
const mods={mass:['车重',20],hit:['冲撞',18],charge:['充能',35],seconds:['冲刺时长',20],park:['锁位耗时',-25]}
const builds=fleet.map(({traits},id)=>!id?stages:stages.map(s=>{
 const v={...s}
 if(s.level===1){v.title='原厂新车';v.detail='驾驶这辆车收集音符，踩点可得双倍'}
 if(s.level===4)v.detail='双涡轮延长冲刺，冲撞更有力'
 if(s.level===6)v.detail='金翼、霓虹尾迹和强力冲刺'
 v.skill=traits.map(k=>{
  const [name,max]=mods[k],n=Math.round(max*(.5+.1*(s.level-1))*(traits.length===2?.65:1))
  v[k]*=1+n/100
  return name+(n>0?'+':'')+n+'%'
 }).join(' · ')
 return Object.freeze(v)
}))
export function tune(notes,car=0){
 const levels=builds[car]||stages
 for(let i=levels.length-1;i>0;i--)if(notes>=levels[i].at)return levels[i]
 return levels[0]
}
export const countNotes=v=>Number.isSafeInteger(v)&&v>=0?v:0
export const nextStage=notes=>stages[tune(notes).level]
export const remaining=notes=>nextStage(notes)?nextStage(notes).at-notes:0


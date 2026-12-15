// v0.5 HP rules: 5 maps x 3 player behaviours x N matches.
// columns: map style | seconds | avg rank | player KOs | HP-empty eliminations / match | ring-outs / match | HP share | win rate
import {start,tick,dist,ready} from '../src/match.mjs'
const N=+process.argv[2]||40
let all=[0,0]
for(let m=0;m<5;m++){
 for(let style of ['idle','chase','hold']){
 let res=[]
 for(let i=0;i<N;i++){
 let r=start(i%8,m),u={x:0,z:0},p=r.p
 for(let j=0;j<8500&&!r.over;j++){
 if(style!=='idle'){
 let q=r.all.filter(q=>q!==p&&!q.spawn&&!q.edge&&!q.out&&!q.held).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 let d=q?dist(p,q):0
 let a=Math.hypot(p.x,p.z)>r.R-1.7?Math.atan2(-p.x,-p.z):q?Math.atan2(q.x-p.x,q.z-p.z):0
 let k=d>1.8?1:0
 u={x:Math.sin(a)*k,z:Math.cos(a)*k,tap:p.edge>0||style==='chase'&&d<2.4,down:style==='hold'&&!(d<2.8&&p.charge>.65),power:ready(p)&&d<3}
 }
 tick(r,u,1/60);r.events=[]
 }
 if(!r.rank||!r.all.every(q=>Number.isFinite(q.x+q.z+q.y+q.hp)))throw Error('invalid')
 res.push([r.t,r.rank,r.p.ko,r.downs,r.rings,+(r.rank===1)]);all[0]+=r.downs;all[1]+=r.rings
 }
 let avg=res[0].map((_,i)=>res.reduce((a,b)=>a+b[i],0)/res.length)
 console.log(m,style.padEnd(5),avg[0].toFixed(1).padStart(5),avg[1].toFixed(2),avg[2].toFixed(2),avg[3].toFixed(2),avg[4].toFixed(2),(avg[3]/(avg[3]+avg[4]||1)).toFixed(2),avg[5].toFixed(2))
 }
}
console.log('all eliminations: HP-empty',all[0],'ring-out',all[1],'HP share',(all[0]/(all[0]+all[1])).toFixed(2))

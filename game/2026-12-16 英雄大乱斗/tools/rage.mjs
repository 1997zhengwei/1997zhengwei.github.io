// v0.5 HP rules: 5 maps x 3 player behaviours x N matches.
// columns: map style | seconds | avg rank | player KOs | HP-empty eliminations / match | ring-outs / match | HP share | win rate
import {start,tick,dist,ready} from '../src/match.mjs'
const N=+process.argv[2]||40
let count=0,total=0,fast=Infinity,most=0
for(let m=0;m<5;m++){
 for(let style of ['chase','hold']){
 let res=[]
 for(let i=0;i<N;i++){
 let seed=473+i+m*100,n=0,last=-Infinity;let r=start(i%8,m,()=>((seed=seed*16807%2147483647)/2147483647)),u={x:0,z:0},p=r.p
 for(let j=0;j<8500&&!r.over;j++){
 if(style!=='idle'){
 let q=r.all.filter(q=>q!==p&&!q.spawn&&!q.edge&&!q.out&&!q.held).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 let d=q?dist(p,q):0
 let a=Math.hypot(p.x,p.z)>r.R-1.7?Math.atan2(-p.x,-p.z):q?Math.atan2(q.x-p.x,q.z-p.z):0
 let k=d>1.8?1:0
 u={x:Math.sin(a)*k,z:Math.cos(a)*k,tap:p.edge>0||style==='chase'&&d<2.4,down:style==='hold'&&!(d<2.8&&p.charge>.65),power:ready(p)&&d<3}
 }
 tick(r,u,1/60);for(const e of r.events)if(e.player&&e.type==='power'){fast=Math.min(fast,r.t-last);last=r.t;n++};r.events=[]
 }
 if(!r.rank||!r.all.every(q=>Number.isFinite(q.x+q.z+q.y+q.hp)))throw Error('invalid')

 total++;count+=n;most=Math.max(most,n)
 }}}
console.log({total,count,fast,most})

// node tools/bots.mjs：不同水平的玩家模型 × 4 首 × 3 圈，加车轮战和金币进度
import {createRun,coinsFor,WEAPONS} from '../src/rules.js';import {readFileSync} from 'fs'
const I=['tell','carmen','turk','fate'],C=I.map(i=>JSON.parse(readFileSync(new URL(`../src/${i}.json`,import.meta.url))))
const G=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.2832*Math.random())
const P={高手:[.025,.01,.004,.05,8],普通:[.05,.05,.025,.2,6],手生:[.075,.15,.08,.45,5],乱点:null}
function play(c,lap,b,hp=100){const R=createRun(c,lap),E=[];R.s.hp=hp
 if(!b)for(let t=0;t<R.end;t+=.5*Math.random())E.push([t,Math.random()*3|0]);else{const[sd,skip,wr,fool,rate]=b;let pt=-9;for(const x of R.notes){const dense=Math.max(0,.3-(x.t-pt))*1.2;pt=x.t;if(Math.random()>skip*(1+dense*4))E.push([x.t+G()*sd,Math.random()<(x.from!==x.k?fool:wr)?(x.k+1)%3:x.k])}for(const m of R.mash)for(let t=m.t0;t<m.t1;t+=1/rate)E.push([t,1])}
 E.sort((p,q)=>p[0]-q[0]);let dead=0;for(const[t,k]of E){R.expire(t);if(R.s.hp<=0){dead=t;break}R.tap(k,t)}if(!dead)R.expire(1e9);return {R,dead:dead||(R.s.hp<=0?R.end:0)}}
for(const n in P){const row=[];for(let l=0;l<3;l++)row.push(C.map(c=>{let a=0,s=0;for(let r=0;r<40;r++){const{R}=play(c,l,P[n]);a+=R.acc();s+=R.stars()}return (a/.4).toFixed(0)+'%'+(s/40).toFixed(1)+'★'}).join(' '));console.log(n,row.join(' | '))
 const T=[],K=[];for(let r=0;r<100;r++){let hp=100,t=0,i=0;for(;i<60;i++){const{R,dead}=play(C[i%4],Math.floor(i/4),P[n],hp);if(dead){t+=dead;break}t+=R.end+1.5;hp=Math.min(100,R.s.hp+15)}T.push(t);K.push(i)}T.sort((a,b)=>a-b);K.sort((a,b)=>a-b);console.log('   车轮战 中位',(T[50]/60).toFixed(1)+'分','放倒',K[50],'最长',(T[99]/60).toFixed(1)+'分')
 if(P[n]){let own=1,co=0,tm=0,log=[];outer:for(let l=0;l<3;l++)for(let i=0;i<4;i++){let ok=0;while(!ok&&tm<1e4){const{R}=play(C[i],l,P[n]);tm+=R.end+6;ok=R.stars();co+=coinsFor(R.s.score,ok,WEAPONS[own-1].mul);while(own<4&&co>=WEAPONS[own].price){co-=WEAPONS[own].price;own++;log.push(WEAPONS[own-1].icon+(tm/60).toFixed(0)+'分')}}}console.log('   通关 12 关',(tm/60).toFixed(0)+'分钟',log.join(' '))}}
C.forEach((c,i)=>{const r=createRun(c,2);console.log(I[i],'假动作',r.notes.filter(n=>n.from!==n.k).length,'第三圈最密',(Math.min(...r.notes.slice(1).map((n,j)=>n.t-r.notes[j].t))*1000).toFixed(0)+'ms')})

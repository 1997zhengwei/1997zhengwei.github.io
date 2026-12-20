// 圣诞软糖礼盒 v2 · 规则机器人自检
// node tools/check.mjs        → 打印 12 天 × 3 种机器人的 数值 / 破墙 / 星级 表
import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const R=require('../rules.js');

const DT=1/60;
const NG=+(process.argv.find(a=>a.startsWith('--ng='))||'--ng=12').slice(5);
const PMISS=+(process.argv.find(a=>a.startsWith('--miss='))||'--miss=0.1').slice(7);
const AIMS=[-1.95,-1.3,-0.65,0,0.65,1.3,1.95];

function effV(s){return s.split?(s.a===s.b?s.a*2:Math.max(s.a,s.b)):s.v}
function runUntil(s,dEnd,aim){
 let guard=0;
 while(s.phase==='run'&&s.d<dEnd&&guard++<4000)R.step(s,DT,{aim});
 return s;
}

// (a) 规划机器人：rules.plan 束搜索（每两排之间决定 目标x × 是否点一下），再按计划真实重放一遍
function planner(L){
 const P=R.plan(L,20);
 const s=R.newRun(L);let seg=0,first=true;
 while(s.phase==='run'&&s.t<400){
  const [aim,tap]=P.plan[Math.min(seg,P.plan.length-1)];
  R.step(s,DT,{aim,tap:first&&tap});first=false;
  if(s.d>=P.untils[seg]&&seg<P.plan.length-1){seg++;first=true}
 }
 return s;
}

// (b) 马虎机器人：随机乱拖，偶尔点一下
function sloppy(L,seed){
 let a=seed*9301+49297;const rnd=()=>((a=(a*233280+1)%2147483647)/2147483647);
 const s=R.newRun(L);let aim=0,next=0;
 while(s.phase==='run'&&s.t<400){
  let tap=false;
  if(s.t>=next){aim=(rnd()*2-1)*2.1;next=s.t+.45+rnd()*.9;tap=rnd()<.15}
  R.step(s,DT,{aim,tap});
 }
 return s;
}


// (d) 只拐不分机器人：像随手玩的人，只看前面那排，挑同数/好门/空道，躲大数和拐杖糖，从不点分裂
function steerer(L){
 const s=R.newRun(L);
 while(s.phase==='run'&&s.t<400){
  const ahead=L.items.filter(it=>it.d>s.d+.6&&it.d<s.d+9&&(it.t==='num'||it.t==='gate'||it.t==='cane'||it.t==='gem')&&!(it.y>0));
  let aim=s.x;
  if(ahead.length){
   const d0=Math.min(...ahead.map(i=>i.d));const row=ahead.filter(i=>i.d<d0+.8);
   const score=x=>{let sc=0;for(const it of row){if(Math.abs(it.x-x)>(it.w?it.w/2:.85))continue;
     if(it.t==='num')sc+=it.v===s.v?100:it.v<s.v?2:-100;else if(it.t==='cane')sc-=100;else if(it.t==='gem')sc+=3;
     else if(it.t==='gate')sc+=it.op==='mul'?80+it.k:it.op==='add'?40:-60;}return sc-Math.abs(x-s.x)*.5};
   let best=-1e9;for(const x of AIMS){const v=score(x);if(v>best){best=v;aim=x}}
  }
  R.step(s,DT,{aim});
 }
 return s;
}

// (e) 失手高手：按规划走，但每段有 pMiss 概率走神（随机道、不点）
function shaky(L,seed,pMiss){
 let a=seed*7919+17;const rnd=()=>((a=(a*233280+1)%2147483647)/2147483647);
 const P=planCache[L.n]||(planCache[L.n]=R.plan(L,20));
 const s=R.newRun(L);let seg=0,first=true,miss=rnd()<pMiss,raim=AIMS[Math.floor(rnd()*AIMS.length)];
 while(s.phase==='run'&&s.t<400){
  const [aim,tap]=P.plan[Math.min(seg,P.plan.length-1)];
  R.step(s,DT,miss?{aim:raim}:{aim,tap:first&&tap});first=false;
  if(s.d>=P.untils[seg]&&seg<P.plan.length-1){seg++;first=true;miss=rnd()<pMiss;raim=AIMS[Math.floor(rnd()*AIMS.length)]}
 }
 return s;
}
const planCache={};

// (f) 普通玩家：每排往前看两排挑最好的走法（会分裂/合体），有 pMiss 概率这一排选错（随机选一个别的）
function greedy(L,seed,pMiss){
 let a=seed*104729+7;const rnd=()=>((a=(a*233280+1)%2147483647)/2147483647);
 const rows=[...new Set(L.rows)].sort((x,y)=>x-y);
 const ut=i=>i<rows.length?rows[i]+.35:L.end+4;
 const sim=(s,aim,tap,until)=>{const c=R.clone(s);R.step(c,DT,{aim,tap});let g=0;while(c.phase==='run'&&c.d<until&&g++<5000)R.step(c,DT,{aim});return c};
 const val=c=>c.phase==='done'?c.walls*1000+effV(c):effV(c)-(c.split&&c.a!==c.b?.01*effV(c):0)+c.gems*.001;
 const s=R.newRun(L);let r=0;
 while(s.phase==='run'&&s.t<400){
  while(r<rows.length&&rows[r]+.35<=s.d)r++;
  const u1=ut(r),u2=ut(r+1);const opts=[];
  for(const aim of AIMS)for(const tap of [false,true]){
   const c=sim(s,aim,tap,u1);let ev=val(c);
   if(c.phase==='run'&&r<rows.length){let b2=-1e9;for(const a2 of AIMS)for(const t2 of [false,true]){const v=val(sim(c,a2,t2,u2));if(v>b2)b2=v}ev=b2+val(c)*.01}
   opts.push({aim,tap,ev});
  }
  opts.sort((x,y)=>y.ev-x.ev);
  const pick=rnd()<pMiss?opts[1+Math.floor(rnd()*(opts.length-1))]:opts[0];
  const c=sim(s,pick.aim,pick.tap,u1);Object.assign(s,c);
 }
 return s;
}

// (c) 挂机机器人：完全不操作
function idle(L){const s=R.newRun(L);while(s.phase==='run'&&s.t<400)R.step(s,DT,{});return s}

const pad=(x,n)=>String(x).padStart(n);
console.log('day ch  F     walls | planner v/墙/★ | sloppy(20) avg★  1★+  fail | idle v/墙/★ | 时长s');
let ok=true;
for(let n=1;n<=R.COUNT;n++){
 const L=R.level(n);
 const t0=Date.now();
 const P=planner(L);
 const pr=P.result;
 const sl=[];for(let k=1;k<=20;k++)sl.push(sloppy(L,k*31+n).result);
 const avg=sl.reduce((a,r)=>a+r.stars,0)/sl.length;
 const one=sl.filter(r=>r.stars>=1).length,fail=sl.filter(r=>r.fail).length,three=sl.filter(r=>r.stars>=3).length;
 const sh=[];for(let k=1;k<=NG;k++)sh.push(greedy(L,k*13+n,PMISS).result);
 const shs=[0,1,2,3].map(x=>sh.filter(r=>r.stars===x).length).join('/');
 const I=idle(L).result;const ST=steerer(L).result;
 const dur=(L.end/L.speed).toFixed(0)+"+"+((L.end-L.ladderStart)/L.speed).toFixed(0);
 if(pr.stars<3)ok=false;
 if(n===1&&I.stars>1)ok=false;
 console.log(`${pad(n,3)} ${L.ch}  ${pad(L.F,5)} ${pad(L.walls.length,3)}   | ${pad(pr.value,5)}/${pad(pr.walls,2)}/${pr.stars}★     | ${avg.toFixed(2)}★  ${pad(one,3)}  ${pad(fail,3)}  3★:${three} | ${pad(I.value,5)}/${pad(I.walls,2)}/${I.stars}★ | steer ${pad(ST.value,5)}/${pad(ST.walls,2)}/${ST.stars}★ | greedy 0/1/2/3★ ${shs} | ${dur}  (${Date.now()-t0}ms)`);
 if(process.argv.includes('-v'))console.log('     walls:',L.walls.join(' '));
}
// 无尽模式冒烟
const E=R.endless(7);
const ess=[1,2,3,4,5,6,7,8].map(k=>sloppy(E,k).result),es=ess.sort((a,b)=>b.score-a.score)[0],ei=idle(E).result;console.log("endless sloppy walls:",ess.map(r=>r.walls).join(","));
console.log(`endless: sloppy best ${es.best} walls ${es.walls} score ${es.score} · idle best ${ei.best} walls ${ei.walls}`);
console.log(ok?'OK 规划机器人全部 3★，第 1 天挂机 ≤1★':'FAIL 见上表');
process.exit(ok?0:1);

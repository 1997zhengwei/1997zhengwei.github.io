// 判定、计分、假动作、车轮战血量（纯逻辑，node 也能跑）。时间一律是真实秒
export const PERF=.065,GOOD=.13,MASH_GOAL=14,HOP=.42
export const rateOf=lap=>Math.pow(2,Math.min(4,lap)/12)
export const WEAPONS=[{id:'glove',icon:'🧤',price:0,mul:1},{id:'pan',icon:'🍳',price:400,mul:1.2},{id:'fish',icon:'🐟',price:1000,mul:1.4},{id:'paw',icon:'🐾',price:2000,mul:1.7}]
export function createRun(chart,lap=0){
 const rate=rateOf(lap),S16=60/chart.bpm/4/rate,brk=chart.sections.find(x=>x[0]==='break')[1]
 const notes=chart.notes.map((n,i)=>({...n,i,t:n.s*S16,res:0,from:n.k}))
 // 第二圈起对手会晃你：圈先出现在另一边，再跳到真正要挨打的地方
 if(lap){let c=0;const every=lap===1?5:3;notes.forEach((n,i)=>{if(!i||n.big||n.s<64||(n.s>=brk&&n.s<brk+128)||n.t-notes[i-1].t<.3)return;if(++c%every===0)n.from=n.k===1?(c%2?0:2):2-n.k})}
 const mash=chart.mash.map(m=>({t0:m.s*S16,t1:m.e*S16,key:m.key,n:0}))
 const s={score:0,combo:0,max:0,perfect:0,good:0,miss:0,first:0,hp:100}
 // 只统计密集空击。偶尔点错、蓄力连打均不扣准度。
 let prior=-Infinity,last=-Infinity,penalty=0
 const mul=()=>1+Math.min(3,Math.floor(s.combo/20)),hurt=2.6+Math.min(7,lap)*1.2
 return {S16,rate,lap,notes,mash,s,mul,end:chart.total*S16,
  mashAt(t){return mash.find(m=>t>=m.t0-.1&&t<m.t1)},
  lane(n,t){return n.from!==n.k&&n.t-t>HOP?n.from:n.k},
  tap(k,t){
   const m=this.mashAt(t)
   if(m){prior=last=-Infinity;m.n++;s.score+=30;return {type:'mash',m,full:m.n===MASH_GOAL}}
   let best=null,err=9
   for(let i=s.first;i<notes.length;i++){const n=notes[i];if(n.t-t>GOOD)break;if(n.res||(!n.big&&n.k!==k))continue;const d=t-n.t;if(Math.abs(d)<=GOOD&&Math.abs(d)<Math.abs(err)){best=n;err=d}}
   if(!best){
    if(t-prior<=.65)penalty+=.4
    prior=last;last=t
    return {type:'whiff'}
   }
   const p=Math.abs(err)<=PERF;best.res=p?2:1;s.combo++;s.max=Math.max(s.max,s.combo);s[p?'perfect':'good']++;s.hp=Math.min(100,s.hp+(p?.35:0))
   const pts=(best.big?500:p?100:60)*mul();s.score+=pts
   return {type:'hit',n:best,perfect:p,err,pts}
  },
  expire(t){const out=[];while(s.first<notes.length&&(notes[s.first].res||t-notes[s.first].t>GOOD)){const n=notes[s.first++];if(!n.res){n.res=-1;s.miss++;s.combo=0;s.hp-=hurt;out.push(n)}}return out},
  acc(){return Math.max(0,s.perfect+s.good*.7-penalty)/notes.length},
  stars(){const a=this.acc();return a>=.92?3:a>=.75?2:a>=.4?1:0}
 }
}
export const coinsFor=(score,stars,mul)=>Math.round((score/100+stars*20)*mul)

/* 圣诞软糖礼盒 v2 · 纯规则模块（关卡数据 / 碰撞结果 / 合成数学 / 星级）
 * 浏览器里挂在 window.XG_RULES；node 里 require('./rules.js')。
 * 坐标：玩家沿 d 增大方向前进（渲染时 z = -d），x 为横向，y 为高度。
 */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.XG_RULES=factory();
})(typeof self!=='undefined'?self:this,function(){
'use strict';

const LANES=[-1.95,-0.65,0.65,1.95];
const PAIRC=[-1.3,0,1.3];
const OFF=0.65;          // 分裂后两半相对中心的偏移（两半相距一条车道）
const XMAX=2.1;          // 方块中心可达的横向极限
const XS=13;             // 横向最大速度
const HITX=0.85;         // 吃数字的横向判定
const JUMP_T=0.46,JUMP_H=2.1;
const JV=2*JUMP_H/JUMP_T,GRAV=2*JUMP_H/(JUMP_T*JUMP_T);
const WALL_GAP=6;
const CATCH=[.45,.75];
const GOLD_MAX=3;      // 每关最多 3 个金星礼物
const EASE={speed:.96,gap:.8};   // 12-20 降难度：整体慢 4%、排距 +0.8，给走位留反应时间   // 追赶数概率：落后一档 45%、落后两档 30%、很小 25%
const MAXV=99999;
const CHAPTERS=['town','workshop','aurora'];

function mulberry(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function tri(u){u-=Math.floor(u);return u<.5?-1+4*u:3-4*u}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function movX(it,t){return it.cx+it.A*tri(it.ph+it.f*t)}

/* ---------------- 关卡脚本（12 天手工编排） ----------------
 * 记号：name[@lane][!hint]   belt:inner / ice:inner 包裹下一个图案
 * eat 吃同数翻倍 · pair 分裂双吃 · pair2 分裂连吃两排 · pairMerge 吃完要及时合体
 * asym 别分裂 · trap 只有一条安全道 · dodge 拐杖糖 · gem 宝石
 * g2/g3 算术门 · gadd 诱惑加法门 · snow 滚雪球 · nut 胡桃夹子 · roll 包装纸卷
 * chim 烟囱跳台 · fx2/fx3 终点前的守卫大门
 */
const SCRIPTS=[
 // 第一章 雪松林小镇（黄昏）· 新机关：滚雪球
 {ch:0,start:4,speed:8.2,gap:14,walls:6,tok:'gem eat@3!drag gem gem eat@0 dodge gem gem pair@1!tap gem gem trap gem pair gem gem dodge gem asym gem trap gem gem g2 gem'},
 {ch:0,start:4,speed:8.6,gap:13.5,walls:7,tok:'gem eat gem pair dodge gem snow gem pair2 trap gem snow dodge gem gadd eat gem snow trap gem asym dodge gem snow trap gem g2 gem'},
 {ch:0,start:4,speed:9,gap:13,walls:8,tok:'gem pair gem snow eat dodge gem pairMerge snow gem trap dodge gem g3 snow gem trap asym gem snow dodge eat gem trap snow gem fx2 gem'},
 {ch:0,start:4,speed:9.3,gap:12.5,walls:8,tok:'gem eat snow gem pair2 trap snow gem dodge gadd eat gem snow trap gem pairMerge dodge snow gem trap snow gem dodge gem trap snow gem fx3'},
 // 第二章 精灵礼物工坊（室内）· 新机关：传送带 + 胡桃夹子士兵
 {ch:1,start:4,speed:9,gap:13,walls:8,tok:'gem eat gem nut belt:pair gem dodge nut gem roll trap gem nut belt:eat gem dodge nut trap gem asym gem nut g2 gem trap nut eat gem'},
 {ch:1,start:4,speed:9.3,gap:12.5,walls:8,tok:'gem pair nut gem belt:eat trap gem roll nut gem dodge belt:pair2 gem nut trap gem gadd eat nut gem trap dodge gem nut trap gem fx2 gem'},
 {ch:1,start:4,speed:9.6,gap:12.5,walls:9,tok:'gem eat nut gem belt:pair trap gem nut pairMerge dodge gem belt:eat nut trap gem g3 nut gem dodge asym gem belt:trap nut gem trap gem fx3 gem'},
 {ch:1,start:4,speed:9.8,gap:12,walls:9,tok:'gem belt:eat nut gem roll trap nut gem belt:pair2 dodge nut gem gadd belt:eat gem trap nut roll gem dodge nut asym gem trap nut gem dodge fx3 gem'},
 // 第三章 北极夜空 · 新机关：烟囱跳台 + 滑冰面
 {ch:2,start:4,speed:9.6,gap:13,walls:9,tok:'gem eat gem chim dodge gem ice:pair trap gem snow chim gem ice:eat dodge gem snow pair trap gem chim gem asym snow gem trap gem dodge gem'},
 {ch:2,start:4,speed:9.9,gap:12.5,walls:10,tok:'gem pair gem chim ice:eat trap snow gem pair2 dodge gem chim ice:trap gem snow trap gem asym dodge snow gem trap gem dodge gem fx3'},
 {ch:2,start:4,speed:10.2,gap:12,walls:10,tok:'gem chim ice:pair gem snow trap gem pairMerge dodge chim gem ice:eat snow trap gem g3 dodge gem asym ice:trap snow gem trap gem dodge gem fx3'},
 {ch:2,start:4,speed:10.4,gap:12,walls:10,tok:'gem eat chim gem ice:pair2 snow trap gem chim dodge gem gadd ice:eat snow gem trap asym gem snow ice:trap dodge gem trap snow gem dodge fx3'}
];

function niceRound(x){
 if(x<=16)return Math.max(2,Math.round(x));
 const p=Math.pow(10,Math.floor(Math.log10(x))-1);
 return Math.round(x/p)*p;
}
function ladderValues(W0,F,n){
 // 只用 2^k 与 1.5·2^k 这样“好看”的数，按对数均匀挑 n 个，最后一个就是理想终值 F
 const C=[];for(let p=2;p<=F*2;p*=2){for(const v of [p,p*1.5])if(v>=W0&&v<=F&&Number.isInteger(v))C.push(v)}
 if(C[C.length-1]!==F)C.push(F);
 C.sort((a,b)=>a-b);
 const out=[];
 for(let i=0;i<n;i++){
  const target=Math.log(W0)+(Math.log(F)-Math.log(W0))*i/(n-1);
  let best=C[0],bd=1e9;for(const v of C){if(out.length&&v<=out[out.length-1])continue;const dd=Math.abs(Math.log(v)-target);if(dd<bd){bd=dd;best=v}}
  out.push(best);
 }
 out[n-1]=F;
 for(let i=n-2;i>=0;i--)if(out[i]>=out[i+1])out[i]=out[i+1]/2;
 return out;
}

/* ---------------- 生成器 ---------------- */
function Gen(opt){
 this.rng=mulberry(opt.seed||1);
 this.ch=opt.ch||0;this.v=opt.start||4;this.speed=opt.speed||9;this.gap=opt.gap||13;
 this.d=opt.d0||16;this.items=[];this.zones=[];this.rows=[];this.hints=[];
 this.random=!!opt.random;this.golds=0;
}
Gen.prototype.ri=function(n){return Math.floor(this.rng()*n)};
Gen.prototype.pick=function(a){return a[this.ri(a.length)]};
Gen.prototype.tA=function(d){return d/this.speed};
Gen.prototype.row=function(d){this.rows.push(d==null?this.d:d)};
Gen.prototype.put=function(lane,what,d){
 d=d==null?this.d:d;
 const x=LANES[lane];
 if(what==null)return;
 if(what==='gem')this.items.push({t:'gem',d,x,y:0});
 else if(what==='cane')this.items.push({t:'cane',d,x});
 else if(typeof what==='number'&&what>=1)this.items.push({t:'num',d,x,v:Math.min(MAXV,Math.round(what)),y:0});
};
Gen.prototype.small=function(maxV){
 // 小数字：理想路线上只是“吸收 +1 宝石”，掉队的玩家却能靠它追回来
 const ks=[];for(let x=2;x<=maxV;x*=2)ks.push(x);
 if(!ks.length)return 'gem';
 // 追赶数：多半是“落后一两档”的数（maxV、maxV/2），掉了一次的人还能接回来；偶尔给 2/4 这种很小的
 const r=this.rng(),n=ks.length;
 return ks[r<CATCH[0]?n-1:r<CATCH[1]?Math.max(0,n-2):Math.min(n-1,this.ri(2))];
};
Gen.prototype.fill=function(vals,choices,smallMax){
 for(let i=0;i<4;i++)if(vals[i]===undefined){
  let c=this.pick(choices.filter(c=>c==='gem'||c==='cane'||c==='S'||c===null||c>=1));
  if(c==='S')c=this.small(smallMax||this.v/2);
  vals[i]=c;
 }
 return vals;
};
Gen.prototype.mov=function(kind,d,cx,A,f,targetX,r){
 let ph;
 if(this.random||targetX==null)ph=this.rng();
 else{
  const rr=clamp((targetX-cx)/A,-1,1),rising=this.rng()<.5;
  const u=rising?(rr+1)/4:(3-rr)/4;
  ph=u-f*this.tA(d);ph-=Math.floor(ph);
 }
 this.items.push({t:'mov',kind,d,cx,A,f,ph,r});
};
Gen.prototype.gate=function(d,x,w,op,k){this.items.push({t:'gate',d,x,w,op,k})};
Gen.prototype.shuffle=function(a){for(let i=a.length-1;i>0;i--){const j=this.ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};

const PAT={
 gem(g){
  const k=g.ri(4),k2=g.rng()<.4?(k+2)%4:-1;
  for(let j=0;j<3;j++){g.put(k,'gem',g.d+j*1.8);if(k2>=0)g.put(k2,'gem',g.d+j*1.8)}
  // 金星礼物：只放最外两条道（挂机在中间吃不到），掉队的人碰到直接追平当前该有的大小
  const ol=[0,3].filter(l=>l!==k&&l!==k2);
  if(!g.random&&g.v>=16&&g.golds<GOLD_MAX&&ol.length&&g.rng()<.55){g.golds++;g.items.push({t:'gold',d:g.d+1.8,x:LANES[g.pick(ol)],y:0,cap:g.v})}
  else if(k2<0&&g.v>=8&&g.rng()<.6)g.put((k+1+g.ri(3))%4,g.small(g.v/2),g.d+1.8);
  g.row();g.d+=g.gap*.8;
 },
 eat(g,lane){
  const v=g.v,k=lane!=null?lane:g.ri(4),vals=[];vals[k]=v;
  g.fill(vals,[2*v,4*v,'S','S','gem',null]);
  vals.forEach((x,i)=>g.put(i,x));g.row();g.v*=2;g.d+=g.gap;
 },
 pair(g,lane){
  const v=g.v,c=lane!=null?Math.min(2,lane):g.ri(3),vals=[];vals[c]=vals[c+1]=v/2;
  g.fill(vals,[2*v,'S','S',4*v,'gem']);
  vals.forEach((x,i)=>g.put(i,x));g.row();g.v*=2;g.d+=g.gap;
 },
 pair2(g){
  const v=g.v,c1=g.ri(3),a=[];a[c1]=a[c1+1]=v/2;
  g.fill(a,[2*v,4*v,'gem','cane']);a.forEach((x,i)=>g.put(i,x));g.row();g.d+=g.gap*.85;
  const c2=clamp(c1+g.ri(3)-1,0,2),b=[];b[c2]=b[c2+1]=v;
  g.fill(b,[4*v,8*v,'S','cane'],v/2);b.forEach((x,i)=>g.put(i,x));g.row();
  g.v*=4;g.d+=g.gap;
 },
 pairMerge(g){
  const v=g.v,c1=g.ri(3),a=[];a[c1]=a[c1+1]=v/2;
  g.fill(a,[2*v,4*v,'gem','cane']);a.forEach((x,i)=>g.put(i,x));g.row();g.d+=g.gap*1.05;
  const k=g.ri(4),b=[];b[k]=2*v;
  g.fill(b,[4*v,8*v,'S','cane'],v/2);b.forEach((x,i)=>g.put(i,x));g.row();
  g.v*=4;g.d+=g.gap;
 },
 asym(g){
  const v=g.v,k=g.ri(4),j=k===0?1:k===3?2:(g.rng()<.5?k-1:k+1),vals=[];
  vals[k]=v;vals[j]=v/2;
  g.fill(vals,[2*v,4*v,'S']);vals.forEach((x,i)=>g.put(i,x));g.row();g.v*=2;g.d+=g.gap;
 },
 trap(g){
  const v=g.v,k=g.ri(4),vals=[];vals[k]='gem';if(g.rng()<.6)vals[(k+2)%4]=g.small(v/2);
  g.fill(vals,[2*v,4*v,'cane',2*v]);vals.forEach((x,i)=>g.put(i,x));g.row();g.d+=g.gap;
 },
 dodge(g){
  const free=g.ri(4),free2=(free+2)%4;
  for(let i=0;i<4;i++)g.put(i,(i===free||i===free2)?'gem':'cane');
  g.row();g.d+=g.gap*.9;
 },
 g2(g){
  const v=g.v,ops=g.shuffle([['mul',2],['div',2]]);
  ops.forEach((o,i)=>g.gate(g.d,PAIRC[i*2],2.5,o[0],o[1]));
  g.row();g.v*=2;g.d+=g.gap;
 },
 g3(g){
  const v=g.v,ops=g.shuffle([['mul',2],['add',Math.max(2,v/2)],['sub',Math.max(2,v/2)]]);
  if(ops[1][0]!=='sub'){const j=ops.findIndex(o=>o[0]==='sub');[ops[1],ops[j]]=[ops[j],ops[1]]}
  ops.forEach((o,i)=>g.gate(g.d,(i-1)*1.74,1.66,o[0],o[1]));
  g.row();g.v*=2;g.d+=g.gap;
 },
 gadd(g){
  // 诱惑：+1.5v 看着更大，但后面排的是 2v 的礼盒
  const v=g.v,ops=g.shuffle([['mul',2],['add',v+v/2]]);
  ops.forEach((o,i)=>g.gate(g.d,PAIRC[i*2],2.5,o[0],o[1]));
  g.row();g.v*=2;g.d+=g.gap*.9;
 },
 snow(g){
  const v=g.v,safe=g.ri(4);
  const two=g.rng()<.4&&g.ch!==0||g.rng()<.2;
  let hx=LANES[(safe+2)%4];
  g.mov('snowball',g.d,0,1.95,.42,hx,.62);
  if(two)g.mov('snowball',g.d+3,0,1.95,.5,LANES[(safe+1)%4],.62);
  g.put(safe,'gem');g.put(safe,'gem',g.d+2);
  g.row();if(two)g.row(g.d+3);g.d+=g.gap*(two?1.1:.9);
 },
 nut(g){
  const safe=g.ri(4),A=1.95,f=.38;
  const x1=LANES[(safe+1)%4],x2=LANES[(safe+3)%4];
  g.mov('nut',g.d,0,A,f,x1,.42);g.mov('nut',g.d+.01,0,A,f,x2,.42);
  g.put(safe,'gem');g.row();g.d+=g.gap*.9;
 },
 roll(g){
  const v=g.v,c=g.rng()<.5?0:2,free=c===0?[2,3]:[0,1],k=g.pick(free),o=free[0]===k?free[1]:free[0];
  g.items.push({t:'roll',d:g.d,x:PAIRC[c===0?0:2],w:2.5});
  g.put(k,v);g.put(o,g.rng()<.5?2*v:'gem');
  g.row();g.v*=2;g.d+=g.gap;
 },
 chim(g){
  const v=g.v,k=g.ri(4),d0=g.d,dj=g.speed*JUMP_T;
  g.items.push({t:'chim',d:d0,x:LANES[k]});g.row(d0);
  let open=g.ri(4);if(open===k)open=(k+2)%4;
  for(let i=0;i<4;i++){if(i===open)continue;g.put(i,g.pick([4*v,8*v,'cane']),d0+dj)}
  g.items.push({t:'num',d:d0+dj,x:LANES[k],v,y:JUMP_H});
  for(const dd of [-1.6,1.6])g.items.push({t:'gem',d:d0+dj+dd,x:LANES[k],y:JUMP_H*.85});
  g.row(d0+dj);g.v*=2;g.d=d0+dj+g.speed*JUMP_T+g.gap*.75;
 },
 rescue(g){
  // 终点前的“袜子小礼物”排：理想路线上只是宝石，掉队的人得左右横穿两次才追得上（挂机、被传送带推到边上的都吃不全）
  (g.rng()<.5?[[4,'gem','gem','gem'],['gem','gem','gem',8]]:[['gem','gem','gem',4],[8,'gem','gem','gem']]).forEach(vals=>{vals.forEach((x,i)=>g.put(i,x));g.row();g.d+=g.gap*.8});
  g.d+=g.gap*.2;
 },
 fx2(g){PAT.fxN(g,2)},
 fx3(g){PAT.fxN(g,3)},
 fxN(g,K){
  const v=g.v,ops=K===3?g.shuffle([['mul',3],['mul',2],['div',2]]):g.shuffle([['mul',2],['div',2],['sub',Math.max(2,v/2)]]);
  if(ops[1][0]==='mul'){const j=ops.findIndex(o=>o[0]!=='mul');[ops[1],ops[j]]=[ops[j],ops[1]]}
  const idx=ops.findIndex(o=>o[0]==='mul'&&o[1]===K),gx=(idx-1)*1.74,side=g.rng()<.5?-1:1;
  const dg=g.d+3.4;
  g.mov(g.ch===1?'nut':'guard',g.d,gx,.7,.75,gx+side*.5,.42);g.row(g.d);
  ops.forEach((o,i)=>g.gate(dg,(i-1)*1.74,1.66,o[0],o[1]));g.row(dg);
  g.v*=K;g.d=dg+g.gap;
 }
};
Gen.prototype.run=function(tok){
 let m=tok.match(/^(\w+)(?::(\w+))?(?:@(\d))?(?:!(\w+))?$/);
 if(!m)throw new Error('bad token '+tok);
 let name=m[1],inner=m[2],lane=m[3]!=null?+m[3]:null,hint=m[4];
 if(name==='belt'||name==='ice'){
  const d0=this.d-7,r0=this.rows.length;
  const push=(this.rng()<.5?-1:1)*2.6;
  PAT[inner](this,lane);
  const last=this.rows[this.rows.length-1];
  this.zones.push(name==='belt'?{t:'belt',d0,d1:last+2,push}:{t:'ice',d0:d0-2,d1:last+2});
  return;
 }
 const dRow=this.d;
 if(!PAT[name])throw new Error('unknown pattern '+name);
 PAT[name](this,lane);
 if(hint){
  if(hint==='drag')this.hints.push({kind:'drag',d:dRow,x:LANES[lane||0]});
  if(hint==='tap'){this.hints.push({kind:'tap',d:dRow,x:PAIRC[Math.min(2,lane||0)]});this.hints.push({kind:'merge',d:dRow+this.gap*.75,x:0})}
 }
};

const cache={};
function level(n){
 if(cache[n])return cache[n];
 const S=SCRIPTS[n-1];
 const SP=+(S.speed*EASE.speed).toFixed(2),GP=S.gap+EASE.gap;
 const g=new Gen({seed:n*7919+13,ch:S.ch,start:S.start,speed:SP,gap:GP});
 for(const tk of S.tok.split(/\s+/))g.run(tk);
 g.run('rescue');
 const F=g.v;
 const courseEnd=g.d-g.gap*.4;
 const ladderStart=courseEnd+8;
 const W0=n===1?S.start:S.start*2;
 const wv=ladderValues(W0,F,S.walls);
 wv.forEach((v,i)=>g.items.push({t:'wall',d:ladderStart+i*WALL_GAP,v,i,last:i===wv.length-1}));
 g.items.sort((a,b)=>a.d-b.d);
 const L={
  n,ch:S.ch,chapter:CHAPTERS[S.ch],start:S.start,speed:SP,accel:0,vmax:SP,
  items:g.items,zones:g.zones,rows:g.rows,hints:g.hints,
  walls:wv,F,courseEnd,ladderStart,end:ladderStart+(wv.length-1)*WALL_GAP,
  star2:Math.ceil(wv.length*.5),star3:wv.length-(wv.length>=9?2:1),endless:false
 };
 cache[n]=L;return L;
}

/* 平安夜无尽模式：随机拼接三章图案，越跑越快越密；每 8 排一道冰墙 */
function endless(seed){
 const g=new Gen({seed:seed||Date.now()%100000,start:4,speed:9.4,gap:13,random:true});
 const walls=[];let wallV=3;
 for(let stage=0;stage<40;stage++){
  g.ch=stage%3;
  g.gap=Math.max(9,13-stage*.25);
  const pool=g.v>=2048?['gem','trap','dodge','snow','nut','chim','trap','g3']:
   g.ch===0?['eat','pair','pair2','pairMerge','asym','trap','dodge','snow','gem','g3','gadd']:
   g.ch===1?['eat','pair','roll','nut','trap','dodge','gem','belt:eat','belt:pair','g2']:
   ['eat','pair','chim','ice:eat','ice:pair','snow','trap','dodge','gem','g3'];
  for(let r=0;r<7;r++){
   let tk=g.pick(pool);
   if(g.v<4&&/pair/.test(tk))tk='eat';
   g.run(tk);
   g.v=Math.min(g.v,Math.min(4096,16*Math.pow(2,stage)));
  }
  {const x=Math.max(wallV*1.3,g.v/6);let p=4;while(p<x&&p*1.5<x)p*=2;wallV=p>=x?p:p*1.5;if(wallV<x)wallV=p*2;}
  g.d+=4;g.items.push({t:'wall',d:g.d,v:wallV,i:stage,last:false});walls.push(wallV);g.row(g.d);g.d+=g.gap;
 }
 g.items.sort((a,b)=>a.d-b.d);
 return {n:0,ch:0,chapter:'eve',start:4,speed:9.4,accel:.0016,vmax:15,items:g.items,zones:g.zones,rows:g.rows,hints:[],
  walls,F:0,courseEnd:g.d,ladderStart:Infinity,end:g.d,star2:99,star3:99,endless:true};
}

/* ---------------- 模拟 ---------------- */
function newRun(L){
 return {L,t:0,d:0,x:0,aim:0,vx:0,y:0,vy:0,split:false,sp:0,v:L.start,a:0,b:0,ip:0,
  combo:0,feverUntil:0,gems:0,walls:0,best:L.start,eats:0,bonks:0,phase:'run',result:null,ev:[],zone:null};
}
function clone(s){const o=Object.assign({},s);o.ev=[];return o}
function speedOf(s){const L=s.L;return Math.min(L.vmax,L.speed+L.accel*s.d)}
function starsFor(L,walls){if(L.endless)return 0;return walls>=L.star3?3:walls>=L.star2?2:walls>=1?1:0}

function feverLeft(s){return Math.max(0,s.feverUntil-s.t)}
function gain(s,base){
 const amount=feverLeft(s)>0?base*2:base;
 s.gems+=amount;return amount
}
function streak(s){
 if(feverLeft(s)>0)return;
 s.ev.push({e:'combo',n:++s.combo});
 if(s.combo===5){s.combo=0;s.feverUntil=s.t+5;s.ev.push({e:'fever'})}
}
function nextGoal(L,r){
 if(L.endless||r.stars>=3)return null;
 const index=[1,L.star2,L.star3][r.stars]-1;
 return {star:r.stars+1,value:L.walls[index],gap:L.walls[index]-r.value}
}
function toggle(s){
 if(s.phase!=='run')return;
 if(!s.split){
  if(s.v<2){s.ev.push({e:'noSplit'});return}
  s.a=Math.floor(s.v/2);s.b=s.v-s.a;s.split=true;s.sp=0;
  const lim=XMAX-OFF;s.x=clamp(s.x,-lim,lim);s.aim=clamp(s.aim,-lim,lim);
  s.ev.push({e:'split',a:s.a,b:s.b});
 }else{
  s.split=false;
  if(s.a===s.b){s.v=s.a*2;s.eats++;s.ev.push({e:'merge',v:s.v})}
  else{const lost=Math.min(s.a,s.b),side=s.a<s.b?-1:1;s.v=Math.max(s.a,s.b);s.combo=0;s.ev.push({e:'mergeLoss',v:s.v,lost,side})}
  s.best=Math.max(s.best,s.v);
 }
}

function boxes(s){
 if(!s.split)return [{k:'v',x:s.x}];
 return [{k:'a',x:s.x-OFF*s.sp},{k:'b',x:s.x+OFF*s.sp}];
}

function finish(s,why){
 s.phase='done';
 const stars=starsFor(s.L,s.walls);
 s.result={why,walls:s.walls,stars,value:s.split?Math.max(s.a,s.b):s.v,best:s.best,gems:s.gems,
  fail:s.walls===0,score:s.best*s.walls,wallsTotal:s.L.walls.length};
 s.ev.push({e:'done',why});
}

function resolveBatch(s,batch){
 const bx=boxes(s);
 // 门
 const gates=batch.filter(it=>it.t==='gate');
 if(gates.length&&s.y<2.2){
  for(const b of bx){
   let best=null,bd=1e9;
   const gv=(gt,o)=>gt.op==='mul'?o*gt.k:gt.op==='add'?o+gt.k:gt.op==='div'?o/gt.k:o-gt.k;
   for(const gt of gates){const dx=Math.abs(b.x-gt.x);if(dx<gt.w/2+.15&&(dx<bd-.05||(Math.abs(dx-bd)<=.05&&best&&gv(gt,s[b.k])<gv(best,s[b.k])))){bd=Math.min(bd,dx);best=gt}}
   if(!best)continue;
   const old=s[b.k];let nv=old;
   if(best.op==='mul')nv=old*best.k;else if(best.op==='add')nv=old+best.k;
   else if(best.op==='div')nv=Math.floor(old/best.k);else nv=old-best.k;
   nv=clamp(nv,b.k==='v'?4:2,MAXV);s[b.k]=nv;s.best=Math.max(s.best,nv);
   if(best.op==='div'||best.op==='sub')s.combo=0;
   s.ev.push({e:'gate',box:b.k,x:b.x,op:best.op,k:best.k,v:nv,good:nv>old,gi:best._i});
  }
 }
 // 数字礼盒：每个方块每排最多吃一个，最近者优先
 const nums=batch.filter(it=>it.t==='num');
 if(nums.length){
  const taken=new Set();
  for(const b of bx){
   let best=null,bd=1e9;
   for(const it of nums){
    if(taken.has(it))continue;
    const dx=Math.abs(b.x-it.x);
    if(dx<HITX&&Math.abs(s.y-it.y)<.9&&dx<bd){bd=dx;best=it}
   }
   if(!best)continue;
   taken.add(best);
   const pv=s[b.k];
   if(best.v===pv){
    const nv=Math.min(MAXV,pv*2);s[b.k]=nv;s.eats++;s.best=Math.max(s.best,nv);
    s.ev.push({e:'eat',box:b.k,x:best.x,y:best.y,v:nv,i:best._i});streak(s);
   }else if(best.v<pv){
    s.ev.push({e:'absorb',amount:gain(s,1),box:b.k,x:best.x,y:best.y,v:pv,iv:best.v,i:best._i});
   }else{
    const nv=Math.max(b.k==='v'?4:2,Math.floor(pv/2));s[b.k]=nv;s.bonks++;
    s.combo=0;s.ev.push({e:'bump',box:b.k,x:best.x,y:best.y,v:nv,iv:best.v,i:best._i});
   }
  }
 }
 // 障碍
 for(const b of bx){
  for(const it of batch){
   let hit=false;
   if(it.t==='cane')hit=Math.abs(b.x-it.x)<.92&&s.y<1;
   else if(it.t==='roll')hit=Math.abs(b.x-it.x)<it.w/2+.42&&s.y<.9;
   else if(it.t==='mov'){const hx=movX(it,s.t);hit=Math.abs(b.x-hx)<it.r+.45&&s.y<it.r*1.7}
   if(hit){
    const pv=s[b.k],nv=Math.max(b.k==='v'?4:2,Math.floor(pv/2));s[b.k]=nv;s.bonks++;
    s.combo=0;s.ev.push({e:'hit',box:b.k,x:b.x,kind:it.t==='mov'?it.kind:it.t,v:nv,i:it._i});
    break;
   }
  }
 }
 // 宝石
 for(const it of batch){
  if(it.t!=='gem')continue;
  for(const b of bx){if(Math.abs(b.x-it.x)<.8&&Math.abs(s.y-it.y)<1.1){s.ev.push({e:'gem',amount:gain(s,1),x:it.x,y:it.y,i:it._i});break}}
 }
 // 金星礼物：落后就往 cap 追（分裂时每块 cap/2，最多 ×4），没落后就 +3 宝石
 for(const it of batch){
  if(it.t!=='gold')continue;
  for(const b of bx){if(Math.abs(b.x-it.x)<.8&&Math.abs(s.y-it.y)<1.1){
   const old=s[b.k],tgt=Math.min(s.split?it.cap/2:it.cap,old*4);   // 最多 ×4，别让挂机/乱玩的一把补满
   if(old<tgt){s[b.k]=tgt;s.best=Math.max(s.best,tgt);s.ev.push({e:'gold',up:true,box:b.k,x:it.x,v:tgt,old,i:it._i})}
   else{s.ev.push({e:'gold',amount:gain(s,3),up:false,box:b.k,x:it.x,v:old,i:it._i})}
   break}}
 }
 // 烟囱跳台
 for(const it of batch){
  if(it.t!=='chim'||s.y>0)continue;
  if(bx.some(b=>Math.abs(b.x-it.x)<.8)){s.vy=JV;s.y=.001;s.ev.push({e:'jump',x:it.x,i:it._i})}
 }
 // 冰雕墙
 for(const it of batch){
  if(it.t!=='wall')continue;
  if(s.split){
   const lost=Math.min(s.a,s.b);s.v=Math.max(s.a,s.b);s.split=false;s.sp=0;
   s.combo=0;s.ev.push({e:'forceMerge',v:s.v,lost});
  }
  if(s.v>=it.v){
   s.walls++;s.ev.push({e:'wallBreak',v:it.v,wi:it.i,i:it._i,n:s.walls});
   if(it.last){finish(s,'ladder');return}
  }else{
   s.ev.push({e:'wallStop',v:it.v,wi:it.i,i:it._i,have:s.v});
   finish(s,'stop');return;
  }
 }
}

function step(s,dt,inp){
 s.ev.length=0;
 if(s.phase!=='run')return s;
 inp=inp||{};
 if(inp.tap)toggle(s);
 if(inp.aim!=null)s.aim=inp.aim;
 if(inp.aimDelta)s.aim+=inp.aimDelta;
 const lim=s.split?XMAX-OFF:XMAX;
 let push=0,ice=false,zone=null;
 if(s.y<=0)for(const z of s.L.zones){if(s.d>=z.d0&&s.d<=z.d1){zone=z;if(z.t==='belt')push+=z.push;else ice=true}}
 if(zone!==s.zone){s.ev.push({e:'zone',t:zone?zone.t:null});s.zone=zone}
 s.aim=clamp(s.aim+push*dt,-lim,lim);
 if(ice){
  const want=clamp((s.aim-s.x)*5,-XS*.8,XS*.8);
  s.vx+=clamp(want-s.vx,-6*dt,6*dt);
  s.x+=s.vx*dt;
 }else{
  const dx=clamp(s.aim-s.x,-XS*dt,XS*dt);s.x+=dx;s.vx=dx/dt;
 }
 if(s.x<-lim){s.x=-lim;s.vx=0}else if(s.x>lim){s.x=lim;s.vx=0}
 s.sp=s.split?Math.min(1,s.sp+dt*12):0;
 s.d+=speedOf(s)*dt;s.t+=dt;
 if(s.y>0||s.vy>0){
  s.vy-=GRAV*dt;s.y+=s.vy*dt;
  if(s.y<=0){s.y=0;s.vy=0;s.ev.push({e:'land'})}
 }
 const items=s.L.items;
 while(s.ip<items.length&&items[s.ip].d<=s.d&&s.phase==='run'){
  const d0=items[s.ip].d,batch=[];
  while(s.ip<items.length&&items[s.ip].d-d0<.05){const it=items[s.ip];it._i=s.ip;batch.push(it);s.ip++}
  resolveBatch(s,batch);
 }
 if(s.phase==='run'&&!s.L.endless&&s.d>s.L.end+3)finish(s,'ladder');
 if(s.phase==='run'&&s.L.endless&&s.d>s.L.end)finish(s,'end');
 return s;
}

/* 规划器：每两排之间决定（目标 x × 是否点一下），束搜索。机器人自检和 ?dev 自动驾驶共用 */
const AIMS=[-1.95,-1.3,-0.65,0,0.65,1.3,1.95],DT=1/60;
function effV(s){return s.split?(s.a===s.b?s.a*2:Math.max(s.a,s.b)):s.v}
function plan(L,B){
 B=B||20;
 const rows=[...new Set(L.rows)].sort((a,b)=>a-b);
 const untils=rows.map(d=>d+.35);untils.push(L.endless?L.end:L.end+4);
 let beam=[{s:newRun(L),plan:[]}];
 for(let r=0;r<untils.length;r++){
  const until=untils[r],next=[];
  for(const node of beam){
   for(const aim of AIMS)for(const tap of [false,true]){
    if(r===untils.length-1&&aim!==0)continue;
    const s=clone(node.s);
    step(s,DT,{aim,tap});
    let g=0;while(s.phase==='run'&&s.d<until&&g++<5000)step(s,DT,{aim});
    next.push({s,plan:node.plan.concat([[aim,tap]])});
   }
  }
  const seen=new Map();
  for(const n of next){
   const s=n.s;
   const key=s.phase==='done'?'D'+s.walls+'|'+s.v:(s.split?'S'+s.a+'/'+s.b:'M'+s.v)+'|'+Math.round(s.x*2);
   n.sc=(s.phase==='done'?s.walls*100:0)+Math.log2(Math.max(1,effV(s)))*10+s.gems*.01-(s.split&&s.a!==s.b?3:0);
   if(!seen.has(key)||seen.get(key).sc<n.sc)seen.set(key,n);
  }
  beam=[...seen.values()].sort((a,b)=>b.sc-a.sc).slice(0,B);
 }
 const best=beam.sort((a,b)=>(b.s.walls-a.s.walls)||(effV(b.s)-effV(a.s)))[0];
 return {plan:best.plan,untils,result:best.s.result,s:best.s};
}

// 预先给每个 item 写 _i（渲染与事件对应）
function indexItems(L){L.items.forEach((it,i)=>it._i=i);return L}
const _level=level;
function levelIdx(n){return indexItems(_level(n))}
function endlessIdx(seed){return indexItems(endless(seed))}

return {
 LANES,PAIRC,OFF,XMAX,JUMP_H,JUMP_T,WALL_GAP,MAXV,CHAPTERS,COUNT:SCRIPTS.length,
 level:levelIdx,endless:endlessIdx,newRun,step,clone,plan,DT,toggle,nextGoal,feverLeft,starsFor,speedOf,movX,boxes,tri,
 chapterOf:n=>n>=1&&n<=SCRIPTS.length?SCRIPTS[n-1].ch:-1
};
});

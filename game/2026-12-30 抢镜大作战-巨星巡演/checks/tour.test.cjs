const R=require('../rules.js'),assert=require('node:assert/strict'),test=require('node:test');
function score(s,val){
 const row=s.players.map(p=>({points:p.i===0?val:15,block:val?undefined:1}));
 R.tally(s,row);return row
}
test('streak uses composition alone, bonus and bounty never feed it',()=>{
 const s=R.start(),p=s.players[0];
 for(let n of [80,96,120,160,210,210])assert.equal(score(s,80)[0].points,n);
 p.y=.7;p.skills[8]=1;
 let r=score(s,67)[0];assert.equal(r.points,87);assert.equal(p.combo,0);
 p.combo=5;let a=score(s,0);assert.equal(a[1].bounty,40);assert.equal(a[0].breaker,1);
 p.combo=6;p.by=2;p.hitAt=s.clock-.08;a=score(s,0);
 assert.equal(a[2].bounty,40);assert.equal(a[1].bounty,0);
 assert.equal(score(s,68)[0].combo,1);assert.equal(p.peak,6);
 for(let i=1;i<8;i++){assert.equal(R.lv(R.levels[i][0]-1),i-1);assert.equal(R.lv(R.levels[i][0]),i)}
});

test('skill selection waits for the local player without a timeout',()=>{
 const s=R.start(106);
 for(let i=0;i<3;i++){
  while(s.phase==='go')R.tick(s);
  assert(R.advancePhoto(s,s.snap))
 }
 assert.equal(s.phase,'pick');
 for(let i=0;i<3600;i++)R.tick(s,{0:{}});
 assert.equal(s.phase,'pick');assert.equal(s.players[0].choice,-1);
 assert(R.select(s,0,1));R.tick(s,{0:{}});
 assert.equal(s.phase,'go');assert.equal(s.station,1)
});
test('all 15 upgrades change the intended gameplay',()=>{
 function trial(id){
  let s=R.start(6),p=s.players[0],q=s.players[1];if(id>=0)p.skills[id]=1;
  for(let a of s.players){a.x=1.5*(a.i%3-1);a.z=a.i<3?-2:2}
  Object.assign(p,{x:0,z:0});Object.assign(q,{x:1,z:0});
  const step=(a,b,n=1)=>{for(let j=0;j<n;j++)R.tick(s,{0:a||{},1:b||{},2:{},3:{},4:{},5:{}})};
  return {s,p,q,step}
 }
 let base=trial(-1),speed=trial(0),jump=trial(1),cd=trial(4);
 for(let t of [base,speed,jump,cd])t.step({jump:true,z:1});
 assert(speed.p.vz>base.p.vz);assert(jump.p.vy>base.p.vy);assert(cd.p.jcd<base.p.jcd);
 const dash={x:1,dash:true},attack={x:-1,dash:true};
 base=trial(-1);base.step(dash);
 let power=trial(2);power.step(dash);assert(power.q.vx>base.q.vx);
 let steady=trial(3);steady.step({},attack);assert(Math.abs(steady.p.vx)<Math.abs(base.q.vx));
 let shield=trial(9);shield.p.shield=1;shield.step({},attack);assert.equal(shield.p.hits,0);assert.equal(shield.p.absorbed,1);
 let twice=trial(5);twice.step({jump:true});twice.step({},{},16);twice.step({jump:true});assert.equal(twice.p.jumps,2);
 let double=trial(6);double.step(dash);double.step({},{},16);double.step(dash);assert.equal(double.p.dashes,2);
 let mag=trial(7);mag.s.left=.55;mag.p.x=-1;mag.step();assert(mag.p.x>-.98);
 let star=trial(8);star.p.y=.6;assert.equal(score(star.s,72)[0].points,92);
 let giant=trial(10);giant.step(dash);assert.equal(R.scale(giant.p),1.42);
 let whirl=trial(11);whirl.q.x=-1.85;whirl.step(dash);assert(whirl.q.hits>0);
 let ghost=trial(12);ghost.step(dash);ghost.step({},attack,17);assert(ghost.p.ghost>0&&ghost.p.hits===0);
 let chute=trial(13);chute.step({jump:true});chute.step({},{},34);assert(chute.p.vy>=-2.7&&chute.p.y>.2);
 let entry=trial(14);entry.s.phase='print';R.advancePhoto(entry.s,entry.s.snap);assert(entry.p.entry>0);entry.step({},{},70);assert.equal(entry.p.entry,0)
});
test('54 stops, 18 encore rounds, no duplicate offers, bounded history and levels',()=>{
 const s=R.start(52);let stations=new Set(),p=s.players[0],last=0;
 for(let leg=0;leg<18;leg++){
  if(leg){assert(R.resume(s));assert.equal(p.score,0);assert.equal(p.fans,last);assert.equal(s.history.length,0)}
  let n=0;
  while(s.phase!=='end'){
   if(s.phase==='pick'){
    for(let q of s.players)assert.equal(new Set(q.options).size,3);
    assert.equal(R.select(s,0,3),false);assert(R.select(s,0,2));assert.equal(R.select(s,0,1),false)
   }else if(s.phase==='go')stations.add(s.station);
   assert(Number.isFinite(R.camera(s).w));
   if(s.phase==='print'){assert(R.advancePhoto(s,s.snap));continue}
   R.tick(s,{0:{x:0,z:.04,jump:!!(n%67===0),dash:!!(n%133===0)}});assert(++n<6000)
  }
  assert.equal(s.history.length,9);assert.equal(s.snap,(leg+1)*9);assert.equal(p.fans,last+p.score);last=p.fans;
  for(let q of s.players){
   assert(Number.isFinite(q.x+q.z+q.y));q.skills.forEach((x,i)=>assert(x<=R.cards[i][3]))
  }
 }
 assert.equal(stations.size,54);assert(p.extra>=0)
});

test('permanent skill levels, deterministic upgrade offer, and fresh active loadout',()=>{
 let master=Array(15).fill(0);
 let s=R.start(999),p=s.players[0];p.master=master;
 const draft=()=>{s.phase='print';s.left=0;s.round=2;R.advancePhoto(s,s.snap)};
 draft();const id=p.options[0];R.select(s,0,0);R.tick(s,{0:{}});assert.equal(master[id],1);
 draft();assert.equal(p.options[0],id);R.select(s,0,0);R.tick(s,{0:{}});assert.equal(p.skills[id],2);
 s=R.start(999);p=s.players[0];p.master=master;assert.equal(p.skills[id],0);
 draft();assert.equal(p.options[0],id);R.select(s,0,0);R.tick(s,{0:{}});assert.equal(p.skills[id],3);
 draft();assert(!p.options.includes(id));assert.equal(R.nextTier(p,id),3);
 for(let i=0;i<15;i++){
  let stats=[];
  for(let n=1;n<4;n++){p.skills[i]=n;stats.push(R.value(p,i));assert(R.amount(i,n).startsWith(String(stats.at(-1))))}
  assert.equal(new Set(stats).size,3)
 }
});

test('each print holds the image and scores until a single current confirmation',()=>{
 const s=R.start(105);
 for(let i=0;i<9;i++){
  while(s.phase==='go')R.tick(s);
  assert.equal(s.phase,'print');assert.equal(s.history.length,i+1);
  const before=JSON.stringify(s);
  for(let k=0;k<3600;k++)R.tick(s,{0:{jump:true,dash:true}});
  assert(!R.advancePhoto(s,s.snap-1));assert.equal(JSON.stringify(s),before);
  assert(R.advancePhoto(s,s.snap));assert(!R.advancePhoto(s,s.snap));
  assert.equal(s.phase,i===8?'end':i%3===2?'pick':'go');
  if(s.phase==='pick')R.tick(s)
 }
});

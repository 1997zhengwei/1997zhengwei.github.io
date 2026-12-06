// Random police dog: node tests/fuzz.mjs [runs] [seconds]
// Random joystick, random pounces and sniffs. Checks every step: no NaN, dog and thief never inside
// a wall, house or post, the thief never freezes mid-chase, a new case always follows, and every
// walkable spot of each unlock stage is reachable.
import {fresh,freshMeta,advance,start,rankNeed,DR,TR} from '../src/rules.mjs';
import {X0,X1,Z0,Z1,walkable,rounds,openOf} from '../src/world.mjs';
const runs=+process.argv[2]||6,secs=+process.argv[3]||240;
const fails=[];const fail=m=>{if(fails.length<20)fails.push(m)};
for(const lv of [1,3,4,6,8,10]){
 const open=openOf(lv),st=.5,W=Math.ceil((X1-X0)/st),H=Math.ceil((Z1-Z0)/st),ok=new Uint8Array(W*H),seen=new Uint8Array(W*H);
 const free=(x,z)=>walkable(x,z,open,.35)&&!rounds.some(o=>open[o.area]&&(x-o.x)**2+(z-o.z)**2<(o.r+.35)**2);
 let n=0;for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(free(X0+(i+.5)*st,Z0+(j+.5)*st)){ok[j*W+i]=1;n++}
 const si=Math.floor((-26.5-X0)/st),sj=Math.floor((14-Z0)/st),q=[sj*W+si];seen[q[0]]=1;let reach=0;
 while(q.length){const k=q.pop();reach++;const i=k%W,j=(k/W)|0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const ii=i+a,jj=j+b;if(ii<0||jj<0||ii>=W||jj>=H)continue;const kk=jj*W+ii;if(ok[kk]&&!seen[kk]){seen[kk]=1;q.push(kk)}}}
 let cut=0;for(let k=0;k<W*H;k++)if(ok[k]&&!seen[k])cut++;
 console.log(`Lv${lv}: walkable ${n}, reachable ${reach}, cut-off ${cut}`);if(cut>6)fail(`Lv${lv}: ${cut} unreachable cells`);
}
const tot={cases:0,catches:0,escapes:0,maxGap:0,thiefFreeze:0,steps:0};
for(let r=1;r<=runs;r++)for(const [label,dog,gear,lv] of [['corgi Lv1','corgi',{paws:0,pounce:0,nose:0,grit:0},1],['shepherd Lv6','shepherd',{paws:3,pounce:3,nose:3,grit:3},6],['malinois Lv10','malinois',{paws:5,pounce:5,nose:5,grit:5},10]]){
 const meta=freshMeta();meta.gear=gear;meta.dog=dog;meta.dogs=[dog];meta.total=rankNeed(lv);
 const s=fresh(meta,r*131+lv);start(s);let seed=r*7+lv;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 let a=0,hold=0,mag=1,gap=0,tHist=[];
 for(let t=0;t<secs;t+=1/60){
  s.stamina=s.max;
  if((hold-=1/60)<=0){hold=.2+rnd()*1.2;a=rnd()*Math.PI*2;mag=rnd()<.15?0:rnd()}
  // half the time chase roughly toward the thief, half the time wander
  let mx=Math.sin(a)*mag,mz=-Math.cos(a)*mag;const th=s.thief;
  if(th&&r%2===0){const dx=th.x-s.x,dz=th.z-s.z,l=Math.hypot(dx,dz)||1;mx=dx/l*.8+mx*.2;mz=dz/l*.8+mz*.2}
  advance(s,1/60,{move:{x:mx,z:mz},act:rnd()<.03,sniff:rnd()<.01});tot.steps++;
  for(const e of s.events.splice(0)){if(e.type==='alarm')tot.cases++;if(e.type==='catch')tot.catches++;if(e.type==='escape')tot.escapes++}
  const nums=[s.x,s.z,s.vx,s.vz,s.h,s.stamina];if(th)nums.push(th.x,th.z,th.vx,th.vz);
  if(nums.some(v=>!Number.isFinite(v))){fail(`${label} run ${r} t=${t.toFixed(1)}: NaN`);break}
  if(!walkable(s.x,s.z,s.open,DR-.05))fail(`${label} run ${r} t=${t.toFixed(1)}: dog in a wall at ${s.x.toFixed(2)},${s.z.toFixed(2)}`);
  for(const o of s.solids)if((s.x-o.x)**2+(s.z-o.z)**2<(o.r+DR-.05)**2)fail(`${label} run ${r}: dog clips into ${o.kind}`);
  if(th){if(!walkable(th.x,th.z,s.open,TR-.05))fail(`${label} run ${r} t=${t.toFixed(1)}: thief in a wall at ${th.x.toFixed(2)},${th.z.toFixed(2)}`);
   for(const o of s.solids)if((th.x-o.x)**2+(th.z-o.z)**2<(o.r+TR-.05)**2)fail(`${label} run ${r}: thief clips into ${o.kind}`);
   // frozen = hardly moving at all for 3 s (a cornered thief dodging back and forth is fine)
   if(th.state==='flee'&&!th.disguised){tHist.push(Math.hypot(th.vx,th.vz)/60);if(tHist.length>180){tHist.shift();const path=tHist.reduce((a,b)=>a+b,0);if(path<1.5){tot.thiefFreeze++;fail(`${label} run ${r} t=${t.toFixed(1)}: thief frozen at ${th.x.toFixed(1)},${th.z.toFixed(1)}`);tHist=[]}}}else tHist=[];
   gap=0}else{gap+=1/60;tot.maxGap=Math.max(tot.maxGap,gap);if(gap>3)fail(`${label} run ${r}: no new case for 3 s`)}
 }
}
console.log(`random shifts: ${runs*3} × ${secs}s | cases ${tot.cases} caught ${tot.catches} escaped ${tot.escapes} | longest gap between cases ${tot.maxGap.toFixed(1)}s | thief froze ${tot.thiefFreeze}`);
console.log(fails.length?'FAIL\n '+[...new Set(fails)].join('\n '):'PASS: 0 NaN, 0 in walls, thieves never freeze, cases keep coming');
process.exitCode=fails.length?1:0;

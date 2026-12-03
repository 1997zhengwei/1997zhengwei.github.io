// Finds places where robot riders grind against a wall: node tests/stuck.mjs
import {fresh,freshMeta,advance,start} from '../src/rules.mjs';
import {pilot} from './bot.mjs';
const skills=[{look:4.5,gain:2.2,noise:.5,react:.12,eye:6},{look:4,gain:1.7,noise:1.1,react:.22,eye:0},{look:5,gain:2.6,noise:0,react:1/60,eye:9}];
const H={};
for(const skill of skills)for(const gear of [{},{motor:2,tyres:2,bag:2}])for(let seed=1;seed<=10;seed++){
 const m=freshMeta();m.gear={...m.gear,...gear};const s=fresh(m,seed);start(s);let r=seed*99991%2147483647||5;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;let inp,hold=0;
 while(!s.over&&s.time<300){if(hold<=0){inp=pilot(s,skill,rnd);hold=skill.react}hold-=1/60;advance(s,1/60,inp);
  for(const e of s.events.splice(0))if(e.type==='bump'){const k=Math.round(s.x/2)*2+','+Math.round(s.z/2)*2;H[k]=(H[k]||0)+1}}
}
console.log(Object.entries(H).sort((a,b)=>b[1]-a[1]).slice(0,8));

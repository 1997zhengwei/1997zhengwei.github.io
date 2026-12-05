// Robot painters: node tests/bot.mjs [runs]
// The pilot does a breadth-first search over the cell grid to the nearest cell that is not
// yet in its pattern (or to a can / the paint shop when the bucket runs low), then points
// the stick at a spot a little way along that path — the same input a finger gives.
import {fresh,freshMeta,freshWorld,advance,angle,clamp,bank,rankOf,coverage,totalDone,rankNeed} from '../src/rules.mjs';
import {GW,GH,CELL,NP,cellRegion,regions,cellX,cellZ,cellAt,free,stations,scoring,setSeason,mapVersion} from '../src/world.mjs';
export const skills={
 ace:{react:1/30,noise:0,low:.3,look:5},
 ok:{react:.14,noise:.28,low:.3,look:4,drift:.04},
 sloppy:{react:.3,noise:.65,low:.18,look:3,drift:.12}
};
const passCache=new Map();
function passOf(open){
 const key=open+':'+mapVersion;if(passCache.has(key))return passCache.get(key);
 const p=new Uint8Array(GW*GH);for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const c=j*GW+i;if(cellRegion[c]>=0&&free(cellX(i),cellZ(j),open))p[c]=1}
 passCache.set(key,p);return p;
}
const prev=new Int32Array(GW*GH),seen=new Int32Array(GW*GH);let stamp=0;
export function bfs(s,isGoal,limit=GW*GH){
 const pass=passOf(s.open);stamp++;
 let c0=cellAt(s.x,s.z);if(c0<0)return null;
 const q=new Int32Array(GW*GH);let h=0,t=0;q[t++]=c0;seen[c0]=stamp;prev[c0]=-1;
 while(h<t&&h<limit){
  const c=q[h++];
  if(c!==c0&&isGoal(c)){const path=[];for(let k=c;k!==-1;k=prev[k])path.push(k);return path.reverse()}
  const i=c%GW;
  for(const n of [c-1,c+1,c-GW,c+GW]){
   if(n<0||n>=GW*GH||(n===c-1&&i===0)||(n===c+1&&i===GW-1))continue;
   if(seen[n]===stamp||!pass[n])continue;seen[n]=stamp;prev[n]=c;q[t++]=n;
  }
 }
 return null;
}
// Humans finish the street they are on: focus on one unfinished region at a time.
function pickFocus(s){
 const p=s.pat,w=s.world;let best=-1,bs=-Infinity;
 // Unlit streets first (any paint lights them), then repaint lit ones in the current pattern.
 for(const r of scoring){if(r.d>=s.open)continue;const left=w.done[r.id]?r.total-w.per[r.id*NP+p]:r.total-w.painted[r.id];if(left<=r.total*.02)continue;
  const frac=1-left/r.total,dist=Math.hypot(r.cx-s.x,r.cz-s.z),inside=s.x>r.x0-1&&s.x<r.x1+1&&s.z>r.z0-1&&s.z<r.z1+1;
  const sc=frac*1.5-dist/30+(inside?1.2:0)+(w.done[r.id]?0:4);if(sc>bs){bs=sc;best=r.id}}
 return best;
}
export function makePilot(skill){
 let path=null,repath=0,drift=0,focus=-1;
 return (s,dt,rnd)=>{
  repath-=dt;
  if(repath<=0||!path){
   repath=skill.react;
   const p=s.pat+1,cells=s.world.cells,k=s.paint/s.max;
   path=null;
   if(k<skill.low){
    const goals=[];for(const c of s.cans)if(c.alive)goals.push([c.x,c.z]);
    for(let d=0;d<s.open;d++)if(!s.used[d])goals.push([stations[d].x,stations[d].z]);
    if(goals.length)path=bfs(s,c=>{const x=cellX(c%GW),z=cellZ(Math.floor(c/GW));return goals.some(([gx,gz])=>Math.abs(gx-x)<.8&&Math.abs(gz-z)<.8)});
   }
   if(!path){
    // Grab a can on the way when it's close.
    const near=s.cans.find(c=>c.alive&&Math.hypot(c.x-s.x,c.z-s.z)<6);
    if(near)path=bfs(s,c=>{const x=cellX(c%GW),z=cellZ(Math.floor(c/GW));return Math.abs(near.x-x)<.8&&Math.abs(near.z-z)<.8},4000);
   }
   if(!path){
    const w=s.world,lit=focus>=0&&w.done[focus];
    if(focus<0||(lit?w.per[focus*NP+s.pat]:w.painted[focus])>=regions[focus].total*.98)focus=pickFocus(s);
    if(focus>=0){const need=w.done[focus]?c=>cells[c]!==p:c=>cells[c]===0;path=bfs(s,c=>cellRegion[c]===focus&&need(c))}
    if(!path){focus=-1;path=bfs(s,c=>cells[c]!==p&&regions[cellRegion[c]].kind!=='link')}
   }
   if(skill.drift&&rnd()<skill.drift)drift=(rnd()-.5)*2.4;else drift*=.5;
  }
  if(!path)return {dir:s.heading+(rnd()-.5)};
  const look=Math.min(path.length-1,Math.round(skill.look/CELL/2));
  const c=path[Math.max(1,Math.min(look,path.length-1))]??path[0];
  const tx=cellX(c%GW),tz=cellZ(Math.floor(c/GW));
  // Advance along the path as we go.
  while(path.length>2){const c1=path[1];if(Math.hypot(cellX(c1%GW)-s.x,cellZ(Math.floor(c1/GW))-s.z)<.9)path.shift();else break}
  return {dir:Math.atan2(tx-s.x,-(tz-s.z))+(rnd()-.5)*skill.noise+drift};
 };
}
export function play(seed,skill,meta=freshMeta(),world=freshWorld()){
 const s=fresh(meta,world,seed);let r=seed*99991%2147483647||5;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
 const pilot=makePilot(skill),tally={can:0,station:0,street:0,bump:0,combo:0,district:0};let input={},hold=0,firstStreet=0;
 const dt=1/30;
 while(!s.over&&s.time<900){
  if(hold<=0){input=pilot(s,skill.react,rnd);hold=skill.react}hold-=dt;
  advance(s,dt,input);
  for(const e of s.events.splice(0)){if(e.type in tally)tally[e.type]++;if(e.type==='street'&&!firstStreet)firstStreet=s.time}
 }
 return {s,len:Math.round(s.time),area:Math.round(s.newCells*CELL*CELL),re:Math.round(s.reCells*CELL*CELL),coins:Math.round(s.coins),streets:s.streets,restyles:s.restyles,firstStreet:+firstStreet.toFixed(1),washed:s.washed,...tally};
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('bot.mjs')){
 const runs=+process.argv[2]||4;
 for(const [name,skill] of Object.entries(skills))for(const maxed of [false,true]){
  const res=[];
  for(let i=1;i<=runs;i++){const m=freshMeta();if(maxed){m.gear={width:5,tank:5,speed:5,magnet:5,helper:0,pump:0};m.total=rankNeed(6)}res.push(play(i,skill,m))}
  const avg=k=>(res.reduce((a,b)=>a+b[k],0)/res.length).toFixed(1);
  console.log(name.padEnd(7),maxed?'tier5':'stock','len',avg('len'),'s | new m²',avg('area'),'coins',avg('coins'),'| streets',avg('streets'),'1st street @',avg('firstStreet'),'s | cans',avg('can'),'shop',avg('station'),'bump',avg('bump'),'combo',avg('combo'));
 }
 // Seasons: a maxed painter on a town that already has every street lit once (so trucks,
 // gusts and snow all show up), repainting in a fresh pattern each run.
 // Same tier-5 gear in every season (difficulty alone), then each season's best gear.
 const GEAR=[{width:5,tank:5,speed:5,magnet:5,helper:0,pump:0},{width:7,tank:7,speed:7,magnet:7,helper:5,pump:0},{width:9,tank:9,speed:9,magnet:9,helper:5,pump:5},{width:10,tank:10,speed:10,magnet:10,helper:5,pump:5}];
 for(const mode of ['same tier-5 gear','best gear of that season']){
 console.log('-- seasons, ok bot, '+mode+' (all districts, 60% painted town) --');
 for(const n of [0,1,2,3,4]){
  setSeason(n);const res=[];
  for(let i=1;i<=runs;i++){const m=freshMeta();m.gear=mode.startsWith('same')?GEAR[0]:GEAR[Math.min(3,n)];m.total=rankNeed(6);m.season=n;m.runs=5;
   const w=freshWorld();for(let c=0;c<w.cells.length;c++)if(cellRegion[c]>=0&&((c*2654435761)>>>0)/4294967296<.6)w.cells[c]=1;
   const w2=(await import('../src/rules.mjs')).indexWorld(w);for(const r of scoring)if(w2.painted[r.id]>=.5*r.total){w2.done[r.id]=1}
   m.pattern='solid';res.push(play(i,skills.ok,m,w2))}
  const avg=k=>(res.reduce((a,b)=>a+b[k],0)/res.length).toFixed(1);
  console.log(['春','夏','秋','冬','春(第2年)'][n].padEnd(6),'len',avg('len'),'s | new m²',avg('area'),'coins',avg('coins'),'| washed cells',avg('washed'),'bump',avg('bump'));
 }}
 setSeason(0);
}

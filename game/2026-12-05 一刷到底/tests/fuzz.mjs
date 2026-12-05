// Random-driving fuzz: node tests/fuzz.mjs [seeds] [seconds]
// A monkey yanks the stick around (and lets go) with every district open and endless paint.
// Checks: the roller never ends up inside a wall; whenever it gets stuck, "turn a bit, then
// let go" frees it; every street cell can be reached and painted (no dead corners).
import {fresh,freshMeta,freshWorld,advance,rankNeed,angle} from '../src/rules.mjs';
import {GW,GH,cellRegion,regions,cellX,cellZ,free,walkable,startOf,setSeason,SEASONS} from '../src/world.mjs';
import {bfs} from './bot.mjs';
const seeds=+process.argv[2]||12,secs=+process.argv[3]||240;
let fail=false;
for(const season of [0,1,2,3]){
setSeason(season);
let inWall=0,stuckEvents=0,unstuckFail=0,worstStuck=0,totalSecs=0;
for(let seed=1;seed<=seeds;seed++){
 for(const width of [0,5]){
  const m=freshMeta();m.total=rankNeed(6);m.season=season;m.gear={width,tank:5,speed:seed%2?5:0,magnet:0};
  const s=fresh(m,freshWorld(),seed);let r=seed*7919;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
  let dir=rnd()*6.28,hold=0,release=false,stuckFor=0,tries=0,rescue=0;
  const dt=1/60;
  while(s.time<secs){
   s.paint=s.max;
   let inp={};
   if(rescue>0){rescue-=dt;if(rescue<=0)inp={}}
   else if(hold<=0){
    hold=.1+rnd()*1.4;release=rnd()<.35;
    const k=rnd();dir=k<.5?dir+(rnd()-.5)*1.2:k<.8?Math.round(rnd()*4)*Math.PI/2:rnd()*6.28;
    inp=release?{}:{dir};
   }else{hold-=dt;inp=release?{}:{dir}}
   const x0=s.x,z0=s.z;advance(s,dt,inp);
   if(!free(s.x,s.z,s.open))inWall++;
   if(Math.hypot(s.x-x0,s.z-z0)<1e-4&&s.started){stuckFor+=dt}else{if(stuckFor>2)worstStuck=Math.max(worstStuck,stuckFor);stuckFor=0;tries=0}
   // Stuck for 2 s: "turn a bit, then let go".
   if(stuckFor>2&&rescue<=0){
    stuckEvents+=tries===0?1:0;tries++;
    if(tries>4){unstuckFail++;stuckFor=0;tries=0;s.x=startOf(0).x;s.z=startOf(0).z;continue}
    const turn=(tries%2?1:-1)*(.7+tries*.5);dir=s.heading+turn;advance(s,dt,{dir});rescue=.4;hold=1.2;release=true;stuckFor=1.6;
   }
  }
  totalSecs+=s.time;
 }
}
// Dead corners: every street cell must be within the roller's reach of a reachable spot.
const s=fresh({...freshMeta(),total:rankNeed(6),season},freshWorld(),1);
const reach=new Uint8Array(GW*GH);let nReach=0;
bfs(s,c=>{reach[c]=1;nReach++;return false});
let pass=0;for(let c=0;c<GW*GH;c++)if(cellRegion[c]>=0&&free(cellX(c%GW),cellZ(Math.floor(c/GW)),3))pass++;
let dead=0;const deadRegions=new Set(),half=1.1; // stock roller half-width
for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const c=j*GW+i;if(cellRegion[c]<0)continue;
 let ok=false;const k=Math.ceil(half/.5);
 for(let dj=-k;dj<=k&&!ok;dj++)for(let di=-k;di<=k&&!ok;di++){const n=(j+dj)*GW+(i+di);if(j+dj<0||j+dj>=GH||i+di<0||i+di>=GW)continue;if(reach[n]&&Math.abs(di*.5)<=half&&Math.abs(dj*.5)<=half)ok=true}
 if(!ok){dead++;deadRegions.add(cellRegion[c])}}
console.log(`== ${SEASONS[season].name}: fuzz ${seeds} seeds × 2 builds × ${secs}s (${Math.round(totalSecs)} s driven)`);
console.log(`inside wall: ${inWall} frames | stuck >2s: ${stuckEvents} times, rescued by turn+release except ${unstuckFail} | worst stuck ${worstStuck.toFixed(1)}s`);
console.log(`reachable roller spots ${nReach+1}/${pass} | unpaintable street cells ${dead} (regions ${[...deadRegions].join(',')||'none'})`);
if(inWall||unstuckFail||dead||nReach+1<pass)fail=true;
}
if(fail)process.exitCode=1;

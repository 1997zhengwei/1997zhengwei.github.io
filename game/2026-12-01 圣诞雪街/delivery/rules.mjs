const settings=[
  {name:'姜饼街',speed:5.4,wind:0,window:2.11,perfect:.78,count:9,gap:20,seed:81,goal:6,theme:0},
  {name:'薄荷山坡',speed:5.7,wind:-.6,window:1.77,perfect:.69,count:10,gap:19,seed:249,goal:7,theme:1},
  {name:'星糖码头',speed:6.2,wind:1.05,window:1.82,perfect:.65,count:10,gap:21,seed:529,goal:7,theme:2},
  {name:'铃铛集市',speed:6.8,wind:-1.1,window:1.82,perfect:.65,count:11,gap:21,seed:619,goal:8,theme:3},
  {name:'午夜邮路',speed:7.45,wind:.85,window:1.92,perfect:.65,count:12,gap:21,seed:876,goal:9,theme:4},
];
export const AIR_Y=7.4;
export const GRAVITY=10;
const H=[1.85,2.24,2.54,2.09,2.31];
const WIDTH=[3.2,3.5,3.04,3.63,3.22];
export const levels=settings.map(rule=>{
  let ahead=19;
  const roofs=Array.from({length:rule.count},(_,i)=>{
    const shape=(rule.seed+3*i)%H.length;
    const h=H[shape],w=WIDTH[shape], height=h+Math.max(.86,w*.38)+.51;
    const x=((rule.seed+i*2)%5-2)*1.68;
    const z=ahead;
    ahead+=rule.gap+((rule.seed*7+i*11)%7-3);
    return {i,x,z,h,w,height};
  });
  return {...rule,roofs};
});
export function begin(level){
  return {time:0,index:0,flight:null,delivered:0,perfect:0,chain:0,bestChain:0,results:[],events:[],status:'active',level};
}
export const position=state=>state.level.speed*state.time;
export function prediction(state){
  const roof=state.level.roofs[state.index];
  if(!roof)return null;
  const duration=Math.sqrt(2*(AIR_Y-roof.height)/GRAVITY);
  const velocity=state.level.speed+state.level.wind;
  const projected=position(state)+duration*velocity;
  const error=projected-roof.z;
  const abs=Math.abs(error);
  const grade=abs<=state.level.perfect?'perfect':abs<=state.level.window?'good':'miss';
  return {roof,duration,velocity,error,projected,grade};
}
export function launch(state){
  if(state.status!=='active'||state.flight)return 'busy';
  const aim=prediction(state);
  if(!aim||aim.error < -6.8)return 'far';
  state.flight={...aim,t0:state.time,z0:position(state)};
  state.events.push({type:'throw',flight:state.flight});
  return aim.grade;
}
function settle(state,grade,roof,reason){
  const hit=grade!=='miss';
  state.results.push({grade,roof,reason});
  if(hit){
    state.delivered++;state.chain++;
    state.bestChain=Math.max(state.chain,state.bestChain);
    if(grade==='perfect')state.perfect++;
  } else state.chain=0;
  state.events.push({type:grade,roof,reason,chain:state.chain});
  state.flight=null;
  state.index++;
}
export function advance(state,dt){
  if(state.status!=='active')return;
  state.time+=dt;
  const roof=state.level.roofs[state.index];
  if(!roof){
    if(position(state)>state.level.roofs.at(-1).z+7){
      state.status='done';
      state.events.push({type:'done'});
    }
    return;
  }
  if(state.flight){
    if(state.time-state.flight.t0>=state.flight.duration){
      const {grade,error}=state.flight;
      settle(state,grade,roof,error<0?'short':'long');
    }
  }else if(prediction(state).error>Math.max(state.level.window+1.1,2.9)){
    settle(state,'miss',roof,'passed');
  }
}
export function stars(state){
  const {delivered,perfect,level}=state;
  if(delivered>=level.count-1&&perfect>=3)return 3;
  if(delivered>=level.count-2)return 2;
  return delivered>=level.goal?1:0;
}

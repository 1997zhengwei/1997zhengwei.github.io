import assert from 'node:assert/strict';
import * as lights from './lights/rules.mjs';
import * as delivery from './delivery/rules.mjs';

function random(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
for(const level of lights.levels){
  // 存的路线一笔走完：每格一次、按门牌顺序、最后接树
  let state=lights.begin(level);
  for(const [k,cell] of level.solution.slice(1).entries()){
    const {state:next,event}=lights.grow(level,state,cell);
    assert(['wire','house','win'].includes(event),level.name+' step '+k+' '+event);
    state=next;
  }
  assert(state.won);
  assert.equal(lights.score(level,state),3);
  assert.equal(new Set(level.solution).size,level.free);
  // 求解器能从头解出
  const solved=lights.complete(level,[level.start]);
  assert(solved&&solved.at(-1)===level.end,level.name+' solver');
  // 规则拒绝：提前接树、门牌乱序、树篱、重复
  const s0=lights.begin(level);
  const nearTree=level.neighbors[level.end].find(c=>c!==level.start&&level.kind[c]!=='house');
  if(nearTree!==undefined){
    const route=lights.complete(level,[level.start]);
    const at=route.indexOf(nearTree);
    let st=s0;for(const c of route.slice(1,at+1))st=lights.grow(level,st,c).state;
    if(st.path.length<level.free-1)assert.equal(lights.grow(level,st,level.end).event,'early');
  }
  if(level.houses.length>1){
    const later=level.houses[1];
    const near=level.neighbors[later].find(c=>level.kind[c]==='pole');
    if(near!==undefined){
      const st={...s0,path:[near]};
      assert.equal(lights.grow(level,st,later).event,'order');
    }
  }
  for(const key of level.walls){
    const [a,b]=key.split('-').map(Number);
    if(level.kind[a]==='tree'||level.kind[b]==='tree'||level.kind[b]==='house')continue;
    assert.equal(lights.grow(level,{...s0,path:[a]},b).event,'blocked');
    break;
  }
  const one=lights.grow(level,s0,level.solution[1]).state;
  assert.deepEqual(lights.grow(level,one,level.start).state,s0);
  assert.deepEqual(lights.undo(level,one),s0);
  // 提示：从走错的线头能退回并给出可走的下一步
  const wrong=level.neighbors[level.start].find(c=>c!==level.solution[1]&&level.kind[c]!=='house'&&c!==level.end);
  const tip=lights.hint(level,wrong===undefined?s0:{...s0,path:[level.start,wrong]});
  const keep={...s0,path:(wrong===undefined?[level.start]:[level.start,wrong]).slice(0,tip.keep)};
  assert(lights.complete(level,[...keep.path,tip.next])!==null,level.name+' hint');
  console.log(level.name+' · '+level.w+'×'+level.h+' · '+level.free+' 个挂钩 · '+level.houses.length+' 座小屋 · '+level.walls.length+' 段树篱');
}

function simulate(level, offset) {
  const state=delivery.begin(level);
  const targets=level.roofs.map((r,i)=>offset(r,i));
  let guard=0;
  while(state.status!=='done'&&guard++<14000){
    const guess=delivery.prediction(state);
    if(guess&&!state.flight&&guess.error>=targets[state.index])delivery.launch(state);
    delivery.advance(state,1/90);
    state.events.length=0;
  }
  assert.equal(state.status,'done');
  assert.equal(state.results.length,level.count);
  assert(state.time>=30&&state.time<=50);
  return state;
}
for(const [i,level] of delivery.levels.entries()){
  for(const timing of [-.35,.31]){
    const state=simulate(level,()=>timing);
    assert.equal(state.delivered,level.count);
    assert.equal(state.perfect,level.count);
    assert.equal(delivery.stars(state),3);
  }
  const skipped=simulate(level,()=>100);
  assert.equal(delivery.stars(skipped),0);
  assert.equal(skipped.delivered,0);
  const early=simulate(level,()=>-3.1);
  assert.equal(early.delivered,0);
  assert(early.results.every(r=>r.reason==='short'));
  const rand=random(2014+i);
  let earned=0,clears=0;
  for(let run=0;run<240;run++){
    const result=simulate(level,()=>{
      const reaction=.12+rand()*(.51+i*.016);
      return -level.window+reaction*level.speed;
    });
    const grade=delivery.stars(result);
    earned+=grade;
    clears+=Number(grade>0);
  }
  const optimal=simulate(level,()=>0);
  assert(clears>80,level.name+' needs a feasible beginner path');
  console.log(level.name+' · '+optimal.time.toFixed(1)+' 秒 · 新手模型 '+clears+'/240 通关 · 平均 '+(earned/240).toFixed(2)+' 星');
}

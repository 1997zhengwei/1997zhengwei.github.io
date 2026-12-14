import {AREAS,blocks,pads,BOUND,ramps,LOOP,BEND} from './city.mjs';
import {ITEMS} from './rules.mjs';

const $=id=>document.getElementById(id);

// The same line is drawn on both maps. It is a route, never a barrier.
export function drawLoop(ctx,tx,tz,k){
  ctx.beginPath();
  ctx.roundRect(tx(-LOOP),tz(-LOOP),LOOP*2*k,LOOP*2*k,BEND*k);
  ctx.strokeStyle='#ffe585';ctx.lineWidth=Math.max(3,5*k);ctx.stroke();
}
export function createAtlas(){
  const dialog=$('atlas'), ctx=$('chart').getContext('2d');
  const size=BOUND*2, spot=x=>x+BOUND;
  function dot(o,c,r){
    ctx.beginPath();ctx.arc(spot(o.x),spot(o.z),r,0,Math.PI*2);
    ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#102741';ctx.lineWidth=2;ctx.stroke();
  }
  function name(area,x,z,game){
    const p=game.player;
    ctx.font='900 26px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    if([p,...game.cops].some(c=>!c.wrecked&&Math.abs(c.x-x)<86&&Math.abs(c.z-z)<42)){
      if(x) x-=Math.sign(x)*102;
      else z+=z>0?-80:80;
    }
    ctx.lineWidth=10;ctx.lineJoin='round';ctx.strokeStyle='#112744';
    ctx.strokeText(area.name,spot(x),spot(z));
    ctx.fillStyle='#fff';ctx.fillText(area.name,spot(x),spot(z));
  }
  $('atlasClose').onclick=()=>dialog.close();
  $('atlasClose').textContent='继续追逃';
  $('atlasTip').textContent='金线是环路，蓝点是你，红点是警车';
  for(const item of Object.values(ITEMS)){
    const t=document.createElement('span');t.style.setProperty('--tag',item.color);
    t.textContent=item.name+' · '+item.label;$('key').append(t);
  }
  return game=>{
    $('atlasName').textContent=AREAS[game.area].name+' · 已暂停';
    ctx.fillStyle='#142c48';ctx.fillRect(0,0,size,size);
    for(const b of blocks){
      ctx.fillStyle=AREAS[b.area].color+'96';
      ctx.fillRect(spot(b.x0),spot(b.z0),36,36);
    }
    for(const q of ramps){
      ctx.save();ctx.translate(spot(q.x),spot(q.z));ctx.rotate(-q.a);
      ctx.fillStyle='#fff9';ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(-6,-6);ctx.lineTo(6,-6);ctx.fill();ctx.restore();
    }
    drawLoop(ctx,spot,spot,1);
    for(const q of pads){
      ctx.fillStyle='#47ffe7';ctx.fillRect(spot(q.x)-6,spot(q.z)-6,12,12);
    }
    for(const q of game.pickups)if(ITEMS[q.kind])dot(q,ITEMS[q.kind].color,7);
    [[0,0],[0,-255],[247,0],[0,255],[-247,0]].forEach(([x,z],i)=>name(AREAS[i],x,z,game));
    for(const c of game.cops)if(!c.wrecked)dot(c,'#ff233e',10);
    const p=game.player;dot(p,'white',15);dot(p,'#1261bf',9);
    dialog.showModal();
  };
}

// Route advice is short-lived. The chase continues even if the player ignores it.
export function directions(p,area){
  const {x,z,vx,vz}=p,ax=Math.abs(x),az=Math.abs(z);
  if(az>LOOP-60 && az<LOOP-9 && z*vz>0 && Math.abs(vz)>Math.abs(vx) && ax<120)
    return '← 红岩峡谷　云端机场 →';
  if(ax>LOOP-60 && ax<LOOP-9 && x*vx>0 && Math.abs(vx)>Math.abs(vz) && az<120)
    return '↑ 雪松谷　海滨乐园 ↓';
  if(Math.abs(az-LOOP)<12 && ax>97 && ax<159 && x*vx>0 && Math.abs(vx)>10)
    return (z<0?'↓ 向下弯　':'↑ 向上弯　')+AREAS[x<0?4:2].name;
  if(Math.abs(ax-LOOP)<12 && az>97 && az<159 && z*vz>0 && Math.abs(vz)>10)
    return (x<0?'向右弯 →　':'← 向左弯　')+AREAS[z<0?1:3].name;
  if(area===0){
    if(az>52&&az<134&&Math.abs(vz)>Math.abs(vx)&&z*vz>0)return z<0?'↑ 直行到雪松谷':'↓ 直行到海滨乐园';
    if(ax>52&&ax<134&&Math.abs(vx)>Math.abs(vz)&&x*vx>0)return x>0?'直行到云端机场 →':'← 直行到红岩峡谷';
  }
  return '';
}

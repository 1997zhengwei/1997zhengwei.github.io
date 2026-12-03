import {roads,routes,shops,stops,blocks,water} from './town.mjs';
import {activeTarget,capacity} from './rules.mjs';
import {routePath} from './nav.mjs';
const TIER=['#3fc497','#f4b63f','#f2674a','#ff4566'];
const tier=o=>o.hot?3:o.base<=13?0:o.base<=21?1:2;
// Corner minimap: roads, glowing orders, deliveries in the box, traffic and the route.
export function drawMap(canvas,s,now=0){
 const ctx=canvas.getContext('2d'),w=canvas.width,k=w/130;
 ctx.save();ctx.clearRect(0,0,w,w);ctx.scale(k,k);ctx.translate(65,65);
 const rect=(x,z,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(x,z,a,b)};
 const dot=(x,z,r,c)=>{ctx.beginPath();ctx.fillStyle=c;ctx.arc(x,z,r,0,Math.PI*2);ctx.fill()};
 rect(-65,-65,130,130,'#2b4458');rect(-62,-62,124,124,'#3d5a68');
 rect(water.x0,water.z0,water.x1-water.x0,water.z1-water.z0,'#2f7f8c');
 for(const b of blocks)rect(b.x-b.w/2,b.z-b.d/2,b.w,b.d,'#566f78');
 for(const t of roads){rect(t-4.5,-62,9,124,'#8aa3a6');rect(-62,t-4.5,124,9,'#8aa3a6')}
 ctx.lineCap='round';for(const r of routes){ctx.strokeStyle='#c98e64';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(r.x,r.z);ctx.lineTo(r.ex,r.ez);ctx.stroke()}
 if(s.started&&!s.over){const t=activeTarget(s),p=routePath(t.id,s.x,s.z,400,s.y);ctx.strokeStyle=shops.includes(t)?'#ffd36a':'#55f2d4';ctx.lineWidth=2.6;ctx.setLineDash([3,2.4]);ctx.lineDashOffset=-now*14;ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(q.x,q.z):ctx.moveTo(q.x,q.z));ctx.stroke();ctx.setLineDash([])}
 for(const c of s.cars){ctx.save();ctx.translate(c.x,c.z);ctx.rotate(Math.atan2(c.dx,-c.dz));rect(-1.3,-2.4,2.6,4.8,'#f0e6d0');ctx.restore()}
 const full=s.cargo.length>=capacity(s.gear);
 for(const p of shops){const o=s.offers[p.id];ctx.globalAlpha=full?.4:1;const r=o.hot?5+Math.sin(now*9):4.2;dot(p.x,p.z,r+1.4,'#fff8e6');dot(p.x,p.z,r,TIER[tier(o)]);ctx.globalAlpha=1}
 const dests=new Set(s.cargo.map(j=>j.dest));
 for(const p of stops)if(dests.has(p.id)){dot(p.x,p.z,5.6,'#fff8e6');dot(p.x,p.z,4.4,'#1fae95')}
 ctx.save();ctx.translate(s.x,s.z);ctx.rotate(s.heading);ctx.beginPath();ctx.moveTo(0,-6.5);ctx.lineTo(4.6,4.6);ctx.lineTo(0,2.6);ctx.lineTo(-4.6,4.6);ctx.closePath();ctx.fillStyle='#ff6a45';ctx.fill();ctx.lineWidth=1.4;ctx.strokeStyle='#fff7d8';ctx.stroke();ctx.restore();
 ctx.restore();
}

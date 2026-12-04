import {BOUND,vRoads,hRoads,ROAD,canal,harbor,buildings,stages,bridges} from './town.mjs';
import {memberPos} from './rules.mjs';
const pt={};
// Corner map: north up. Gold rings are ready stages, white dots are people to pick up.
export function drawMap(c,s,now){
 const g=c.getContext('2d'),w=c.width,k=w/(BOUND*2+4);
 g.save();g.clearRect(0,0,w,w);g.scale(k,k);g.translate(BOUND+2,BOUND+2);
 const rect=(x,z,a,b,col)=>{g.fillStyle=col;g.fillRect(x,z,a,b)},dot=(x,z,r,col)=>{g.beginPath();g.fillStyle=col;g.arc(x,z,r,0,7);g.fill()};
 rect(-BOUND-2,-BOUND-2,BOUND*2+4,BOUND*2+4,'#2c6f8a');rect(-BOUND,harbor,BOUND*2,BOUND-harbor,'#cdb68f');
 rect(-BOUND,canal.z0,BOUND*2,canal.z1-canal.z0,'#2f8ea0');
 for(const b of bridges)rect(b.x-b.w/2,canal.z0,b.w,canal.z1-canal.z0,s.open?'#b58a5c':'#e5312b');
 if(!s.open){g.fillStyle='#1d164080';g.fillRect(-BOUND,harbor,BOUND*2,canal.z0-harbor)}
 for(const x of vRoads)rect(x-ROAD,harbor,ROAD*2,BOUND-harbor,x===0?'#d49478':'#5b6275');
 for(const z of hRoads)rect(-BOUND,z-ROAD,BOUND*2,ROAD*2,'#5b6275');
 for(const b of buildings)rect(b.x-b.w/2,b.z-b.d/2,b.w,b.d,'#8f7a9a');
 for(const st of stages){if(st.d==='B'&&!s.open)continue;const ready=(s.cool[st.id]||0)<=0;g.lineWidth=2.4;g.strokeStyle=ready?'#ffd84a':'#7a6a9a';g.beginPath();g.arc(st.x,st.z,st.r+(ready?Math.sin(now*6)*.8:0),0,7);g.stroke()}
 for(const p of s.free)dot(p.x,p.z,1.5,p.flee>0?'#ff9a9a':'#ffffff');
 for(const c2 of s.cars)dot(c2.x,c2.z,2,c2.rush?'#ff3a2a':'#9fb4d8');
 if(s.line.length){g.strokeStyle='#7dffcf';g.lineWidth=2.6;g.lineCap='round';g.beginPath();g.moveTo(s.x,s.z);for(let i=0;i<s.line.length;i+=2){memberPos(s,i,pt);g.lineTo(pt.x,pt.z)}g.stroke()}
 g.save();g.translate(s.x,s.z);g.rotate(s.heading);g.beginPath();g.moveTo(0,-5);g.lineTo(3.8,3.8);g.lineTo(0,2);g.lineTo(-3.8,3.8);g.closePath();g.fillStyle='#ff4a6a';g.fill();g.lineWidth=1.2;g.strokeStyle='#fff';g.stroke();g.restore();
 g.restore();
}

// Corner map: north up, a 64 m window round you. Red = the thief (when you can see or smell him).
import {X0,X1,Z0,Z1,SEA,MID,FENCES,boxes,pond} from './world.mjs';
import {thiefVisible} from './rules.mjs';
const R=32;
export function drawMap(c,s,now){
 const g=c.getContext('2d'),w=c.width,k=w/(R*2);
 g.save();g.clearRect(0,0,w,w);g.scale(k,k);g.translate(R-s.x,R-s.z);
 const rect=(x,z,a,b,col)=>{g.fillStyle=col;g.fillRect(x,z,a,b)},dot=(x,z,r,col)=>{g.beginPath();g.fillStyle=col;g.arc(x,z,r,0,7);g.fill()};
 rect(X0-60,Z0-60,X1-X0+120,Z1-Z0+120,'#6aa0c0');rect(X0,-24,MID-X0,64,'#9fd06e');rect(-22,-17,44,46,'#86c35c');
 rect(X0,SEA,MID-X0,-24-SEA,'#f0d8a0');rect(X0,-42,MID-X0,8,'#c9925a');rect(X0,40,MID-X0,Z1-40,'#c98f6a');
 rect(MID,-24,X1-MID,64,'#d9c8ac');rect(MID,3,X1-MID,8,'#b9ab95');rect(88,-24,8,64,'#b9ab95');rect(MID,SEA,X1-MID,-24-SEA,'#b9bec6');rect(MID,40,X1-MID,Z1-40,'#efe6da');
 // closed districts are dimmed
 const R2={A:[X0,-24,MID,40],B:[X0,Z0-60,MID,-24],C:[X0,40,MID,Z1+60],D:[MID,-24,X1+60,40],E:[MID,Z0-60,X1+60,-24],F:[MID,40,X1+60,Z1+60]};
 for(const k in R2)if(!s.open[k]){const [a,b2,c2,d]=R2[k];g.fillStyle='#1b2a3a99';g.fillRect(a,b2,c2-a,d-b2)}
 g.fillStyle='#4ec0e0';g.beginPath();g.ellipse(pond.x,pond.z,pond.rx,pond.rz,0,0,7);g.fill();
 for(const b of boxes)if(b.kind!=='bench')rect(b.x-b.w/2,b.z-b.d/2,b.w,b.d,b.kind==='containers'?'#d07a5a':'#f6efe2');
 for(const f of FENCES){g.strokeStyle=s.open[f.id]?'#ffffffaa':'#ff4a5a';g.lineWidth=.9;g.beginPath();const P=t=>f.axis==='z'?[t,f.at]:[f.at,t];
  g.moveTo(...P(f.from));g.lineTo(...P(f.gap[0]));g.moveTo(...P(f.gap[1]));g.lineTo(...P(f.to));if(!s.open[f.id]){g.moveTo(...P(f.gap[0]));g.lineTo(...P(f.gap[1]))}g.stroke()}
 dot(0,6,2.3,'#cfeaf5');
 for(const p of s.peds)dot(p.x,p.z,.8,'#ffffffaa');
 const t=s.thief;
 if(t&&thiefVisible(s)){const tx=Math.max(s.x-R+2,Math.min(s.x+R-2,t.x)),tz=Math.max(s.z-R+2,Math.min(s.z+R-2,t.z));dot(tx,tz,2.4+Math.sin(now*8)*.6,'#ff3a4a');dot(tx,tz,1.1,'#ffffff')}
 else if(t&&t.state==='flee'){g.fillStyle='#ff3a4a';g.font='900 7px Arial';g.textAlign='center';g.fillText('?',s.x,s.z-6)}
 g.save();g.translate(s.x,s.z);g.rotate(s.h);g.beginPath();g.moveTo(0,-3.6);g.lineTo(2.7,2.7);g.lineTo(0,1.4);g.lineTo(-2.7,2.7);g.closePath();g.fillStyle='#3fa9f5';g.fill();g.lineWidth=.8;g.strokeStyle='#fff';g.stroke();g.restore();
 g.restore();
}

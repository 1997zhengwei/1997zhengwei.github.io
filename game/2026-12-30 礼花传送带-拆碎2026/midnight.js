'use strict';
// Shapes: peony, star, twin ring, gold willow, heart, crackling palm.
const parade=new T.Group();
scene.add(parade);parade.visible=false;
const dancers=Array.from({length:15},(_,i)=>{
 const p=makePartyPerson(i);
 for(let k of [-1,1]){
   const eye=new T.Mesh(new T.SphereGeometry(.043,6,6),new T.MeshBasicMaterial({color:0x201531}));
   eye.position.set(k*.123,-.04,.30);p.headGroup.add(eye);
 }
 parade.add(p.g);return p;
});
function saluteStreak(before,after,t){
 for(const n of [10,30,60]){
  if(before>=n||after<n)continue;
  if(n===10)spawnBgShell(.26,.19,.24,t+.13,'#ff4188',0,102);
  if(n===30)for(let k of [-1,1])spawnBgShell(.5+k*.28,.2,.24,t+.16+k*.1,k<0?'#29daff':'#ff5c99',2,310+k);
  if(n===60)for(let j=0;j<5;j++)spawnBgShell(.10+.20*j,.16,.24,t+.15*j,j%2?'#ff5e99':'#ffb62a',3,600+j);
 }
}
function kingSalute(t){
 kingAt=t;
 for(let j=0;j<6;j++)spawnBgShell(.09+.164*j,.17+.035*Math.sin(j*2),.23,t+.55+.145*j,'#ffbd3b',3,405+j);
}
function ascendingDragon(t){
 const u=(t-kingAt)/1.7;
 if(u<0||u>1.45)return;
 for(let i=34;i>=0;i--){
   const p=u-i*.013;
   if(p<0||p>1)continue;
   const x=W*(.06+.95*p),y=skyline+12-(skyline-95)*Math.sin(PI*p)+Math.sin(p*17)*13;
   glow(sb,x,y,16,'#ff8c29');disk(x,y,5-i*.092,i%2?'#ffd754':'#ffac29');
   if(!i){
     disk(x,y,9,'#ffba2d');disk(x+7,y+3,5,'#ffdb77');
     line(x-1,y-4,x-10,y-14,'#ffedaf',3);line(x-4,y-2,x-13,y-7,'#ffeec1',3);
     disk(x+4,y-2,3,'#fa2657');disk(x+5,y-2,1.7,'#fff8d4');
   }
 }
}
function launchShell(x,y,r,time,color,shape,quiet=false){
 spawnBgShell(x,y,r,time,color,shape,51+bgShells.length*17);
 bgShells[bgShells.length-1].silent=quiet;
}
function buildRays(f,n,life,willow){
  const rays=[];
  for(let i=0;i<n;i++){
     const j=f.seed*123+i,theta=TAU*i/n,cs=Math.cos(theta),sn=Math.sin(theta);
     const h=hash(j),l=hash(j+82),time=life*(.65+.35*l);

     let d=Math.sqrt(1-(h*2-1)**2)*(.81+.25*l),vx=cs*d,vy=sn*d;
     if(f.shape===1){
       d=.78+.23*Math.cos(theta*5+PI*.5);vx=cs*d;vy=sn*d;
     }else if(f.shape===2){
       d=(i%2===0?1:.63)*(.98+.05*l);vx=cs*d;vy=sn*d;
     }else if(willow){
       d=.55+h*.52;vx=cs*d;vy=sn*d*.71-.25;
     }else if(f.shape===4){
       d=.92+.12*l;vx=sn**3*d;
       vy=-(13*cs-5*Math.cos(2*theta)-2*Math.cos(3*theta)-Math.cos(4*theta))*.058*d;
     }else if(f.shape===5){
       const dir=Math.round(theta*12/TAU)*TAU/12+.078*(h-.5);
       vx=Math.cos(dir)*(.51+.52*l);vy=Math.sin(dir)*(.51+.52*l);
     }
     rays.push([vx,vy,h,l,time]);
  }
  return rays;
}
function drawSalutes(t){
 const cin=finaleMode;
 let peak=0,ref='#ffbc68',side=.5;
 sb.save();sb.globalCompositeOperation='lighter';sb.lineCap='round';
 for(const f of bgShells){
   const u=t-f.when,willow=f.shape===3,life=willow?2.34:1.72;
   if(u<-.68||u>life)continue;
   const x=f.x*W,y=cin?Math.max(f.y*H,Math.min(f.r*.78*W,H*.218)):Math.min(skyline-14,Math.max(63,H*f.y));
   const r=f.r*W;
   if(u<0){
     if(!cin)continue;
     const origin=W*(f.x<.5?.14:.86);
     let lastX=origin,lastY=H*.824;
     for(let j=0;j<21;j++){
       const p=sat(1+u/.68-j*.016);
       const px=origin+(x-origin)*p+Math.sin(p*PI)*12,py=H*.824+(y-H*.824)*(1-(1-p)**1.7);
       sb.globalAlpha=(1-j/21)*.92;
       if(j)line(lastX,lastY,px,py,'#ffaf39',1.45);
       lastX=px;lastY=py;
       if(!j)glow(sb,px,py,15,'#ff8146');
       disk(px,py,2.3-j*.075,j<4?'#fff9ce':'#ffaf38');
     }
     continue;
   }
   const flash=(1-sat(u/.47))**2*(cin?1:f.r*.99);
   if(flash>peak){peak=flash;ref=f.col;side=f.x;}
   const n=cin?(willow?126:158):(r>W*.17?62:30);
   if(!f.rays||f.rays.length!==n)f.rays=buildRays(f,n,life,willow);
   sb.globalAlpha=(cin?.53:.32)*(1-u/life);glow(sb,x,y,r*1.54,f.col);
   sb.globalAlpha=.88*ease(1-u/.32);glow(sb,x,y,r*.57,'#fff1a3');
   const advance=v=>1-Math.exp(-(willow?2.32:3.48)*v);
   const a=advance(u),old=Math.max(0,u-(willow?.36:cin?.163:.109)),b=advance(old);
   const g=willow?.41:.155;
   for(let i=0;i<n;i++){
     const [vx,vy,h,l,time]=f.rays[i],j=f.seed*123+i;
     if(u>time)continue;
     const X=x+r*vx*a,Y=y+r*(vy*a+g*u*u);
     const alpha=(cin?1:.75)*ease((time-u)/.52)*(.78+.22*Math.sin(t*28+176*h));
     const c=(f.shape===2?i%2===1:i%5===0)?'#ffd568':f.col;
     sb.globalAlpha=alpha*(willow?.61:.69);
     sb.lineWidth=(cin?1.45:.96)*(.55+h*.75);sb.strokeStyle=c;
     sb.beginPath();sb.moveTo(x+r*vx*b,y+r*(vy*b+g*old*old));
     sb.quadraticCurveTo(x+r*vx*(a+b)*.5,y+r*(vy*(a+b)*.5+g*old*u),X,Y);sb.stroke();
     sb.globalAlpha=alpha;
     if(cin&&i%2===0)glow(sb,X,Y,willow?5:6.7,c);
     sb.fillStyle=i%3?'#ffefbc':c;const w=(cin?1.8:1.25)*(.55+l*.79);
     sb.fillRect(X-w*.5,Y-w*.5,w,w);
     if(cin&&(willow||i%4===1)){
       for(let k=1;k<4;k++){
         const z=Math.max(0,u-k*.087);
         sb.globalAlpha=alpha*hash(j+Math.floor(t*12)+k);
         sb.fillRect(x+r*vx*advance(z)+k*(h-.5)*3,y+r*(vy*advance(z)+g*z*z)+k*2,1.4,1.6);
       }
     }
     if(cin&&f.shape===5&&i%13===0&&u>.48){
       for(let k=0;k<12;k++){
         const v=r*.165*advance(u-.48);
         sb.globalAlpha=alpha;sb.fillRect(X+Math.cos(k*.524)*v,Y+Math.sin(k*.524)*v,2,2);
       }
     }
   }
 }
 if(cin&&t>3.42){
   for(let i=0;i<38;i++){
     const q=hash(i+777),x=W*(side+(hash(i)-.5)*.26),y=H*(.84+.15*q);
     sb.globalAlpha=(1-q)*peak*.59;
     line(x,y,x+W*.055,y,ref,2.5);
   }
 }
 sb.restore();
 if(!cin)ascendingDragon(t);
 sparkLight.position.set(20*(side-.5),8,-3);sparkLight.intensity=peak*2.6;
 sparkLight.color.set(ref);
 for(const mat of [goldBlockMat,blockMat]){
  mat.uniforms.clock.value=t;
  mat.uniforms.flash.value.set(ref).multiplyScalar(peak*.6);
 }
}
function startFinaleShow(){
 finaleMode=true;finaleTime=0;bgShells=[];finaleCubes=[];camFovKick=0;hongbaoBits=[];
 const glyphs={
  2:['0111110','1111111','1100011','0000011','0000111','0001110','0011100','0111000','1110000','1111111','1111111'],
  0:['0111110','1111111','1100011','1100011','1100011','1100011','1100011','1100011','1100011','1111111','0111110'],
  7:['1111111','1111111','0000011','0000111','0000110','0001110','0001100','0011100','0011000','0011000','0011000']
 };
 [...'2027'].forEach((ch,d)=>glyphs[ch].forEach((row,j)=>[...row].forEach((bit,i)=>{
    if(bit==='0')return;
    const k=finaleCubes.length;
    finaleCubes.push({tx:(8.5*d+i-15.75)*.582,ty:(5-j)*.60,
      delay:.12*d+.24*hash(k+41),a:hash(k)*TAU,r:3+7*hash(k+2),col:COLORS[k%5].hex,k});
 })));
 const pair=(when,y,r,col1,col2,shape,x=.21)=>{
   launchShell(x,y,r,when,col1,shape);
   launchShell(1-x,y,r,when+.09,col2,shape,true);
 };
 pair(3.42,.30,.39,'#ff385d','#20d9fc',5);
 launchShell(.5,.19,.39,3.86,'#ffc245',0);
 pair(4.36,.21,.28,'#ff45ac','#7b77ff',2);
 pair(4.94,.51,.34,'#ffb639','#ffb639',3,.05);
 launchShell(.5,.19,.288,5.36,'#ff266a',4);
 pair(5.86,.25,.30,'#51ceff','#ff9b26',0,.13);
 launchShell(.50,.16,.34,6.55,'#ffbd41',1);
 pair(6.96,.32,.32,'#ff478a','#51f5d3',5);
 pair(7.61,.14,.31,'#34cfff','#ff5eae',2,.32);
 launchShell(.50,.23,.52,8.14,'#ffa733',3);
 pair(8.69,.23,.35,'#fa328f','#fb467f',4,.24);
 pair(9.32,.48,.27,'#4286ff','#ff395c',5,.07);
 for(let i=0;i<7;i++)launchShell(.05+i*.15,.20+.076*Math.cos(i*2.09),.24,9.51+.115*i,FIRE_COLS[i%6],0,i%3!==0);
 pair(10.37,.24,.42,'#ff9d25','#ffb327',3);
 launchShell(.5,.17,.41,10.78,'#ffd65c',5);
}
function galaGround(t){
 const lineY=.836*H;
 const g=sb.createLinearGradient(0,lineY,0,H);
 g.addColorStop(0,'#972154');g.addColorStop(.27,'#371544');g.addColorStop(1,'#090b24');
 sb.fillStyle=g;sb.fillRect(0,lineY,W,H-lineY);
 const vista=paradeArt.festival;
 if(vista.naturalWidth){
  sb.save();
  const h=W*.155;
  sb.drawImage(vista,0,255,1024,253,0,lineY-h,W,h*1.6);
  const dusk=sb.createLinearGradient(0,lineY-h,0,lineY+h*.6);
  dusk.addColorStop(0,'#200c46');dusk.addColorStop(.56,'#200c4626');dusk.addColorStop(1,'#41123b');
  sb.fillStyle=dusk;sb.fillRect(0,lineY-h,W,h*1.6);
  sb.restore();
 }
 line(0,lineY,W,lineY,'#ffcd72',3);
 for(let i=0;i<240;i++){
   const x=W*hash(i),k=hash(i+780),y=lineY+(H-lineY)*k;
   sb.globalAlpha=(1-k)*(.22+.17*Math.sin(t*7+i));
   line(x,y,x+3+hash(i+400)*14,y,i%3?'#ffbe52':'#56bcff',1.2);
 }
 sb.globalAlpha=1;
 for(let k of [-1,1])ferris(W*(.5+.445*k),lineY,W*.18,t*k,k>0?'#ff6888':'#40bdff');
 sb.save();sb.globalCompositeOperation='lighter';
 if(t>3.42)for(let i=0;i<210;i++){
   const q=(t*1.12+hash(i))%1,spd=.6+.4*hash(i+567),d=i%2?1:-1;
   const X=W*(.5+d*(.413+(hash(i+22)-.58)*q*.32));
   const Y=lineY-H*.21*spd*4*q*(1-q);
   sb.globalAlpha=1-q;
   line(X,Y,X-1,Y+5-10*q,'#ffb229',1.2);
   if(i%2)glow(sb,X,Y,5,'#ff8e23');
   disk(X,Y,1,'#fffede');
 }
 sb.restore();
}

function goldenCaption(txt,x,y,size,a){
 fc.save();fc.translate(x,y);fc.globalAlpha=sat(a);fc.textBaseline='middle';fc.textAlign='center';
 fc.font='900 '+size+'px "Arial Black","Microsoft YaHei",sans-serif';
 const c=fc.createLinearGradient(0,-size*.45,0,size*.42);
 ['#ffce63','#fff8d5','#ffe493','#ffae33','#fff2ac'].forEach((v,i)=>c.addColorStop(i*.25,v));
 fc.lineJoin='round';fc.lineWidth=size*.18;fc.strokeStyle='#381139';fc.strokeText(txt,0,2);
 fc.fillStyle=c;fc.shadowColor='#ff823a';fc.shadowBlur=9;fc.fillText(txt,0,0);
 fc.restore();
}
function renderGala(t){
 worryPlaqueMesh.visible=false;floatGroup.visible=false;
 const intro=t<3.42;
 stageGroup.visible=intro;parade.visible=!intro;
 if(intro){
   updateCamera();
   const a=ease(t/3.42),d=camera.position.length();
   camera.position.set(Math.sin(a*PI)*d*.12,d*(.76-.49*a),d*(.64+.33*a));
   camera.lookAt(0,-.35+d*.135*a,3.6-3*a);
   camera.updateMatrixWorld();
   partyPeople.forEach(p=>{
     p.g.position.y=p.baseY+.42*Math.abs(Math.sin(t*8+p.phase));
     p.armL.rotation.z=p.armR.rotation.z=.4*Math.sin(t*8+p.phase);
   });
   renderer.render(scene,camera);
   fc.fillStyle='rgba(8,5,34,'+(.25+.55*a)+')';fc.fillRect(0,0,W,H);
   if(t<.42)return;
   const u=t-.42,beat=u%1,sz=W*(.29+.11*(1-ease(beat*3)));
   const x=W*.5,y=H*.42;
   glow(fc,x,y,W*.5,'#9b2358');
   fc.save();fc.globalCompositeOperation='lighter';
   for(let i=0;i<92;i++){
     const angle=i*2.4+t*.18,R=W*(.33+.18*hash(i)+.055*beat);
     const qx=x+Math.cos(angle)*R,qy=y+Math.sin(angle)*R;
     fc.globalAlpha=(.75+.25*Math.sin(i+t*7))*(1-beat*.76);
     glow(fc,qx,qy,3.8,'#ffac48');
     fc.fillStyle='#fff4ae';fc.fillRect(qx,qy,1.45,1.45);
   }
   fc.restore();
   fc.save();fc.translate(x,y);fc.lineCap='round';
   for(let j=0;j<60;j++){
     fc.rotate(TAU/60);fc.fillStyle=j/60<beat?'#a57683':'#ffe488';
     fc.fillRect(-1,-W*.316,j%5?1.5:3,j%5?4:10);
   }
   fc.strokeStyle='#ffde94';fc.lineWidth=2.5;fc.beginPath();fc.arc(0,0,W*.326,-PI/2+TAU*beat,PI*1.5);fc.stroke();
   fc.restore();
   goldenCaption(String(3-Math.floor(u)),x,y+4,sz,1);
   goldenCaption('2 0 2 6    ·    再 见',x,y-W*.414,W*.045,1);
   goldenCaption('23 : 59 : '+(57+Math.floor(u)),x,y+W*.42,W*.051,1);
   return;
 }
 const elapsed=t-3.42;
 const distance=11.25/(Math.tan(BASE_FOV*PI/360)*W/H);
 camera.fov=BASE_FOV;camera.aspect=W/H;
 camera.position.set(0,0,distance);camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 const height=22.5*H/W;
 for(const q of finaleCubes){
    const p=ease((elapsed-.08-q.delay)/1.28);
    const spin=q.a+(1-p)*4.7+elapsed*1.37;
    const r=q.r*(1-p);
    const x=Math.cos(spin)*r+p*q.tx;
    const start=.36*height*(1-ease(elapsed/.83));
    const y=(Math.sin(spin)*r-start)*(1-p)+(.025*height+q.ty+Math.sin(t*2)*.13)*p;
    const z=Math.sin(spin*3)*r*.35+.34*Math.sin(t*1.9+q.tx*.28);
    dummy.position.set(x,y,z);
    dummy.rotation.set(.12+(1-p)*4,-.10+.08*Math.sin(t)+(1-p)*spin,(1-p)*q.a);
    const size=.34+.29*p;
    dummy.scale.set(size,size,.94);
    dummy.updateMatrix();
    const mesh=p>.78?goldMesh:blockMesh;
    mesh.setMatrixAt(mesh.count,dummy.matrix);mesh.setColorAt(mesh.count++,getTColor(q.col));
 }
 for(const m of [blockMesh,goldMesh]){
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
 }
 dancers.forEach((p,i)=>{
   const u=t*8+i*1.6;
   p.g.position.set((i-7)*1.46,-.34*height+.53*Math.abs(Math.sin(u)),0);
   p.g.rotation.y=Math.sin(i+t*4)*.39;p.g.rotation.z=.14*Math.sin(u);
   p.g.scale.setScalar(1.37);
   p.armL.rotation.z=.72+.52*Math.sin(u);p.armR.rotation.z=-.72+.52*Math.sin(u);
 });
 renderer.render(scene,camera);
 if(elapsed<.37){fc.fillStyle='rgba(255,237,191,'+(.82*(1-ease(elapsed/.37)))+')';fc.fillRect(0,0,W,H);}
 if(elapsed<1.9){
   fc.save();fc.globalCompositeOperation='lighter';fc.globalAlpha=.65*ease(1.9-elapsed);
   for(let i=0;i<finaleCubes.length;i+=3){
     const q=finaleCubes[i],r=q.r*(1-ease((elapsed-q.delay)/1.35)),a=t*4+q.a;
     glow(fc,W*.5+Math.cos(a)*W*r/21,H*.5+Math.sin(a)*W*r/22,10,FIRE_COLS[i%5]);
   }fc.restore();
 }
 if(elapsed<1.43)goldenCaption('00 : 00 : 00',W*.5,H*.69,W*.062,ease(elapsed/.4)*ease((1.43-elapsed)/.46));
 const lock=ease((elapsed-1.23)/.64);
 goldenCaption('H A P P Y   N E W   Y E A R',W*.5,H*.475-W*.211,W*.051,lock);
 if(lock>0){
    const y=H*.475+W*.217;
    fc.save();fc.globalAlpha=ease((elapsed-2.07)/.54);
    drawLabel('告别「'+activeWorry.title+'」',W*.5,y,W*.041,'#fffcee',4,'#32113a');
    fc.restore();
    goldenCaption('愿你'+activeWorry.sub.slice(5).replace('!','！'),W*.5,y+W*.084,W*.059,ease((elapsed-2.48)/.62));
    fc.save();fc.globalCompositeOperation='lighter';
    for(let i=0;i<12;i++){
      const q=finaleCubes[Math.floor(hash(i+10)*finaleCubes.length)];
      const [x,Y]=projectWorld(q.tx,q.ty+.025*height,.3),u=Math.max(0,Math.sin(3*t+i*1.1))**8;
      if(!u)continue;
      glow(fc,x,Y,18*u,'#ffce66');
      fc.fillStyle='#fffce1';fc.fillRect(x-9*u,Y,18*u,1);fc.fillRect(x,Y-12*u,1,24*u);
    }fc.restore();
 }
 for(let i=0;i<116;i++){
   const q=((t-3.42)*(.13+hash(i)*.09)+hash(i+350))%1;
   const x=W*hash(i+430)+Math.sin(i*6+q*9)*20,y=H*q;
   if(x>.073*W&&x<.927*W&&Math.abs(y-.49*H)<.315*W)continue;
   fc.save();fc.translate(x,y);fc.rotate(q*8+i);fc.fillStyle=FIRE_COLS[i%6];
   fc.globalAlpha=.84*ease(elapsed);
   fc.fillRect(-1.4,-3,2.8,6*Math.cos(t*5+i));fc.restore();
 }
}

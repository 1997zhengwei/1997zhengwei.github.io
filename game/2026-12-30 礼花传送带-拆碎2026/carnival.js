'use strict';
WORRY_STAMPS.push(
  {id:'later',title:'拖延症',sub:'2027 想做就做!',badge:'行动派'},
  {id:'think',title:'精神内耗',sub:'2027 快乐做自己!',badge:'松弛满格'},
  {id:'love',title:'单身太久',sub:'2027 遇见双向奔赴!',badge:'桃花来啦'},
  {id:'exam',title:'考试挂科',sub:'2027 逢考必过!',badge:'金榜题名'}
);
function ticketIcon(id){
 const marks={
  overtime:'M3 8h18v12H3zM8 8V5h8v3M3 12q9 5 18 0M12 13v3',
  alarm:'M4 13a8 8 0 1 0 16 0 8 8 0 1 0-16 0M3 6l4-3M17 3l4 3M12 8v5l3 2',
  badluck:'M4 10Q13 1 18 10l4-3v10l-4-3Q12 22 4 10zM9 11h.3M10 5l2-2 3 3',
  wallet:'M20 8H4Q1 4 7 4h11v4M4 8v12h16V8M21 12h-6v4h6z',
  later:'M5 3h14M5 21h14M7 3c0 13 10 5 10 18M17 3c0 13-10 5-10 18M9 18h6',
  think:'M8 19q-10-8 0-11 12-2 5 6-9 3-3-8 6-6 10 1 5 5-3 13M17 16v4h4',
  love:'M12 21C-7 8 6 0 12 8 18 0 31 8 12 21z',
  exam:'M5 3h14v18H5zM8 8h8M8 14l3 3 5-6'
 };
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="'+marks[id]+'"/></svg>';
}
let brokenAt=-10,kingAt=-10,skyline=180,glints=[],signals=[],chase=[];
const sparkLight=new T.PointLight(0xffcf72,0,37);
scene.add(sparkLight);
function resetCarnival(){
  brokenAt=kingAt=-10;glints=[];rocketTicker=0;
  parade.visible=false;camFovKick=0;
  for(const p of partyPeople)p.g.visible=true;
  for(const p of dockPool)p.lastCar=null;
  for(const p of beltPool)p.g.rotation.set(0,0,0);
}
function releaseStation(){
  const keep=new Set([partyFloorMat,rimGoldMat,outerLacquerMat,beltMatH,beltMatV,laneRampMat,walkwayMat,stationApronMat]);
  stageGroup.traverse(o=>{
    if(o.geometry)o.geometry.dispose();
    if(o.material)for(const m of [].concat(o.material))if(!keep.has(m))m.dispose();
  });
  chase=[]; signals=[];
}
function buildStation(){
  const z=stageMetrics.laneFrontZ;
  const navy=new T.MeshStandardMaterial({color:0x253a78,metalness:.45,roughness:.26});
  const ruby=new T.MeshStandardMaterial({color:0xc11f46,roughness:.29});
  const bar=(x,y,z,w,h,d,m)=>{
    const box=new T.Mesh(new T.BoxGeometry(w,h,d),m);
    box.position.set(x,y,z);stageGroup.add(box);return box;
  };
  for(const x of [-7.53,-2.42,2.42,7.53]){
    bar(x,.02,z+1.23,.4,.42,5.36,navy);
    bar(x,.28,z+1.23,.18,.11,5.38,rimGoldMat);
    for(let j=0;j<7;j++){
      const light=new T.MeshBasicMaterial({color:0xfee9a5});
      bar(x,.355,z-.94+j*.73,.15,.065,.27,light);chase.push(light);
    }
    bar(x,.44,z-1.21,.58,1.07,.55,ruby);
    bar(x,.99,z-1.21,.72,.18,.69,rimGoldMat);
    bar(x,1.2,z-1.21,.32,.29,.32,new T.MeshBasicMaterial({color:0xffe9a9}));
  }
  for(let i=0;i<3;i++){
    const x=getLanePos(i).x;
    const light=new T.MeshBasicMaterial({color:0x4fffff});
    signals.push(light);
    bar(x,-.04,z-1.24,2.88,.06,.15,light);
    bar(x,.04,z+4,4.5,.6,.46,navy);
    bar(x,.38,z+4,4.55,.13,.5,rimGoldMat);
    bar(x,.21,z+4.25,3.2,.08,.04,light);
  }
}
function updateStation(state,t,exp){
  chase.forEach((m,i)=>m.color.setHex((i%7+Math.floor(t*8))%7<2?0xfffcdb:0xae6637));
  signals.forEach((m,i)=>{
    const c=state.lanes[i][0];
    m.color.setHex(c&&(c.wild||exp.hasStar||exp.colors.has(c.color))?0x76ffeb:0xff4569);
  });
}
function parkingBounce(p,c,t){
  if(p.lastCar!==c){p.lastCar=c;p.brake=t;}
  const u=sat((t-p.brake)/.34);
  p.g.rotation.x=-Math.sin(u*TAU)*.23*(1-u);
  return Math.abs(Math.sin(u*TAU))*.28*(1-u);
}
function makeDragon(p){
  const head=new T.Group(),tail=[];
  p.g.add(head);
  const sphere=new T.SphereGeometry(1,10,8);
  const amber=new T.MeshStandardMaterial({color:0xffa019,emissive:0x63200a,metalness:.45,roughness:.2});
  const mane=new T.MeshStandardMaterial({color:0xcf142b});
  const jade=new T.MeshBasicMaterial({color:0x5affed});
  function ball(parent,x,y,z,w,h,d,m){
    const b=new T.Mesh(sphere,m);
    b.position.set(x,y,z);b.scale.set(w,h,d);parent.add(b);return b;
  }
  ball(head,0,.99,-.96,.7,.58,.57,amber);
  ball(head,0,.82,-1.46,.49,.31,.35,p.trimMat);
  for(const k of [-1,1]){
    const horn=new T.Mesh(new T.ConeGeometry(.14,.74,7),p.trimMat);
    horn.position.set(k*.47,1.58,-.89);horn.rotation.z=-k*.48;head.add(horn);
    ball(head,k*.36,1.23,-1.36,.17,.17,.14,jade);
    ball(head,k*.4,1.4,-1.29,.33,.10,.15,mane).rotation.z=k*.27;
    ball(head,k*.6,1,-.74,.31,.37,.49,mane);
    ball(head,k*.56,.91,-1.55,.49,.036,.046,p.trimMat).rotation.z=k*.48;
  }
  for(let j=0;j<6;j++){
    const r=.39-j*.045;
    tail.push(ball(p.g,0,.62,.85+j*.32,r,r,r*1.2,j%2?amber:p.trimMat));
  }
  p.dragon={head,tail};
}
function animateFloat(p,w,t,seed,dim){
  if(w&&!p.dragon)makeDragon(p);
  if(p.dragon){
    p.dragon.head.visible=w;
    p.dragon.head.rotation.z=.09*Math.sin(t*6);
    p.dragon.tail.forEach((b,j)=>{
      b.visible=w;
      b.position.x=Math.sin(t*9-j*.85)*(.07+j*.072);
      b.position.y=.6+Math.cos(t*7-j)*.15;
    });
  }
  for(const tire of p.wheels)tire.rotation.x=p.g.userData.moving?-t*14:0;
  p.ingot.visible=!dim||w;
}
function drawMovingCars(state,t){
  state.belt.forEach((c,i)=>{
    const p=beltPool[i].g.position;
    const [px,py]=projectWorld(p.x,p.y+(c.wild?2.64:1.84),p.z);
    if(c.enterT>=1||c.enterT===undefined){
      fc.save();fc.globalCompositeOperation='lighter';
      const color=c.wild?'#ffb53f':COLORS[c.color].css;
      for(let j=1;j<=12;j++){
        const q=trackWorldPose(c.u-.011-.0023*j,state.cols,state.rows);
        const [x,y]=projectWorld(q.x,.18,q.z);
        fc.globalAlpha=(1-j/13)*.75;
        glow(fc,x,y,c.wild?11:6,color);
        fc.fillStyle='#fffbd2';fc.fillRect(x+Math.sin(j+t*20)*3,y+Math.cos(j*3+t*20)*3,1.7,1.7);
      }
      fc.restore();
    }
    drawAmmoBadge(px,py,c.ammo,c.color,c.wild);
  });
}
function drawTicket(a,t){
  let {x,y,hot,wild,ammo,color,isGuided}=a;
  const lane=a.kind==='lane',c=wild?'#ffce44':COLORS[color].css;
  fc.save();fc.translate(x,y+(lane?14:6));
  if(isGuided && root.classList.contains('compact')){
    fc.save();fc.translate(0,26+2*Math.sin(t*4));
    fc.fillStyle='#fff4cc';fc.beginPath();fc.roundRect(-27,-9,54,18,8);fc.fill();
    drawLabel('点我发车',0,0,10,'#78122d');fc.restore();
  }else if(isGuided){
    const yy=17+3*Math.sin(t*5);
    fc.fillStyle='#fff0ae';fc.beginPath();fc.moveTo(-6,yy+6);fc.lineTo(0,yy);fc.lineTo(6,yy+6);fc.fill();
  }
  fc.globalAlpha=hot?1:.88;
  const w=lane?54:42;
  fc.beginPath();fc.roundRect(-w/2,-9,w,18,8);
  fc.fillStyle=hot?'#10183b':'#1d203e';fc.fill();
  fc.strokeStyle=hot?'#ffeaaa':'#726f93';fc.lineWidth=hot?1.6:1;fc.stroke();
  fc.fillStyle=c;
  fc.beginPath();fc.roundRect(-w/2+5,-5,10,10,3);fc.fill();
  fc.fillStyle='#ffffffaa';fc.fillRect(-w/2+7,-4,5,1.5);
  drawLabel(String(ammo),lane?1:6,0,11.5,hot?'#fffde9':'#c5c8dc');
  if(lane){
    fc.fillStyle=hot?'#68ffdb':'#c5c9dc';fc.strokeStyle=fc.fillStyle;
    if(hot){fc.beginPath();fc.moveTo(14,-4);fc.lineTo(21,0);fc.lineTo(14,4);fc.fill();}
    else {fc.fillRect(13,-1,8,6);fc.beginPath();fc.arc(17,-1,2.7,PI,TAU);fc.stroke();}
  }
  fc.restore();
}
function drawBrokenWish(t){
  glints=glints.filter(g=>t-g.when<.28);
  fc.save();fc.globalCompositeOperation='lighter';
  for(const g of glints){
    const p=(t-g.when)/.28,[x,y]=projectWorld(g.x,g.y+.31,g.z);
    fc.globalAlpha=1-p;glow(fc,x,y,19,g.col);
    fc.save();fc.translate(x,y);fc.scale(1-p,1-p);
    for(let j=0;j<4;j++){
      fc.rotate(PI*.5);
      fc.fillStyle=j%2?'#fff19c':'#fff9dd';
      fc.beginPath();fc.moveTo(-2,0);fc.lineTo(0,j%2?17:23);fc.lineTo(2,0);fc.fill();
    }
    fc.restore();
    fc.fillStyle='#fff4c1';
    for(let i=0;i<7;i++){
      const a=TAU*i/7+g.x,rad=5+p*16;
      fc.fillRect(x+Math.cos(a)*rad,y+Math.sin(a)*rad-8*p,1.8,1.8);
    }
  }
  fc.restore();
  const u=t-brokenAt;if(u<0||u>2.2)return;
  const [x,y]=projectWorld(0,1.4,0);
  fc.save();
  if(u<.63){
    const p=(u/.63)**2;
    fc.globalAlpha=1-p;
    for(let i=0;i<12;i++){
      fc.save();fc.translate(x+(i%6-2.5)*(18+34*p),y+(Math.floor(i/6)-.5)*(17+76*p)-32*p);
      fc.rotate((hash(i)-.5)*8*p);
      fc.drawImage(plaqueCanvas,i%6*85,Math.floor(i/6)*96,85,96,-9,-8.5,18,17);
      fc.restore();
    }
  }
  fc.globalAlpha=ease((u-.3)/.4)*ease((2.2-u)/.46);
  drawLabel(activeWorry.sub,x,y-27-36*ease(u/1.9),19,'#ffefaf',5,'#490d32');
  fc.restore();
}

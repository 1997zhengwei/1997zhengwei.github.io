// 圣诞软糖礼盒 v2 · 渲染 / 输入 / 界面 / 演出（规则全部在 rules.js）
(function(){
'use strict';
const T=THREE,R=window.XG_RULES,A=window.XG_ART,AU=window.XG_AUDIO;
const PI=Math.PI,TAU=PI*2;
const DEV=/[?&]dev\b/.test(location.search);
const KEY=DEV?'xmasgift_v2-dev':'xmasgift_v2';
const STEP=R.DT;

/* ---------------- 存档 ---------------- */
const DEF={stars:Array(12).fill(0),gifts:Array(12).fill(0),gems:0,owned:['classic','none'],skin:'classic',trail:'none',muted:false,eveBest:0,opened:[],tut:false};
let save=Object.assign({},DEF);
try{const raw=localStorage.getItem(KEY);if(raw)save=Object.assign({},DEF,JSON.parse(raw))}catch(e){}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}}
AU.setMuted(save.muted);

const DAY_ICONS=['🎄','⛄','🔔','🍪','🧦','🎁','🕯️','🥁','⭐','🛷','❄️','🦌'];
const CH_ICONS=['🏡🎄','🧝🎁','🌌🦌'];
const EVO={32:'🎅 圣诞帽!',64:'🦌 鹿角!',128:'🔔 金铃铛!',256:'❄️ 冰晶冠!',512:'👑 金皇冠!',1024:'🌌 极光!',2048:'🌟 超级礼盒!'};
const SHOP=[
 {id:'ginger',kind:'skin',price:40},{id:'candy',kind:'skin',price:60},{id:'snow',kind:'skin',price:80},
 {id:'plaid',kind:'skin',price:110},{id:'gold',kind:'skin',price:150},{id:'aurora',kind:'skin',price:220},
 {id:'snowT',kind:'trail',price:30,icon:'❄️',bg:'#2A4A8A'},{id:'sparkle',kind:'trail',price:60,icon:'✨',bg:'#8A5A10'},{id:'bells',kind:'trail',price:90,icon:'🔔',bg:'#7A1020'}
];
const SKIN_CSS={classic:'#E8243C',ginger:'#B8682E',candy:'repeating-linear-gradient(45deg,#fff 0 8px,#E8243C 8px 16px)',snow:'#1E3C8C',plaid:'repeating-linear-gradient(0deg,rgba(20,60,40,.5) 0 6px,transparent 6px 14px),repeating-linear-gradient(90deg,rgba(20,60,40,.5) 0 6px,transparent 6px 14px),#C81E32',gold:'linear-gradient(135deg,#FFE58A,#D9961E,#FFF0B0,#C27C12)',aurora:'linear-gradient(135deg,#21E6C1,#5B5BFF,#E04BFF)'};

/* ---------------- DOM ---------------- */
const $=id=>document.getElementById(id);
const el={stage:$('stage'),pops:$('pops'),hud:$('hud'),hGems:$('hGems'),hDay:$('hDay'),hProg:$('hProg'),hEnd:$('hEnd'),hint:$('hint'),banner:$('banner'),bn1:$('bn1'),bn2:$('bn2'),
 hub:$('hub'),cal:$('cal'),eve:$('eve'),eveSc:$('eveSc'),sockTag:$('sockTag'),win:$('win'),fail:$('fail'),eveCard:$('eveCard'),shop:$('shop')};

/* ---------------- 渲染器 ---------------- */
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
let dprCap=Math.min(window.devicePixelRatio||1,2);
renderer.setPixelRatio(dprCap);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
el.stage.appendChild(renderer.domElement);
const canvas=renderer.domElement;
let W=1,H=1;
function onResize(){W=el.stage.clientWidth||innerWidth;H=el.stage.clientHeight||innerHeight;renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix()}
const camera=new T.PerspectiveCamera(56,1,.2,320);
window.addEventListener('resize',onResize);

const hub=A.buildHub();

/* ---------------- 质量自适应 ---------------- */
let quality=2,fpsAcc=0,fpsN=0,fpsT=0;
function lowerQuality(){
 if(quality<=0)return;quality--;
 if(quality===1){dprCap=Math.min(dprCap,1.5);renderer.setPixelRatio(dprCap)}
 if(quality===0){dprCap=1;renderer.setPixelRatio(1);if(G.sun)G.sun.castShadow=false;if(G.snowFar)G.snowFar.visible=false}
 onResize();
}

/* ---------------- 游戏世界 ---------------- */
const G={scene:null,L:null,s:null,mode:'hub',n:0,theme:0,items:new Map(),chunks:new Map(),track:null,sky:null,player:null,zones:[],sleigh:null,village:null,
 sun:null,snowNear:null,snowFar:null,parts:[],t:0,shake:0,punch:0,hitstop:0,fin:null,input:{aimDelta:0,tap:false},keys:{l:false,r:false},seenEvo:new Set(),hintDone:{},endT:0};

function themeColor(th,k){return new T.Color(A.THEMES[th][k])}

function buildWorld(L){
 const th=L.endless?2:L.ch;G.theme=th;
 const scene=new T.Scene();
 const TH=A.THEMES[th];
 scene.fog=new T.Fog(TH.fog,TH.fogN,TH.fogF);
 scene.background=new T.Color(TH.sky[1]);
 const hemi=new T.HemisphereLight(TH.hemi[0],TH.hemi[1],TH.hemi[2]);scene.add(hemi);
 const sun=new T.DirectionalLight(TH.sun[0],TH.sun[1]);
 sun.position.set(8,16,10);sun.castShadow=quality>0;
 sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.near=1;sun.shadow.camera.far=60;
 Object.assign(sun.shadow.camera,{left:-10,right:10,top:14,bottom:-14});sun.shadow.bias=-.0008;
 scene.add(sun);scene.add(sun.target);G.sun=sun;
 G.sky=A.buildSky(th);scene.add(G.sky);
 G.track=A.buildTrack(th,L.endless?L.end+10:L.end-40);scene.add(G.track);
 G.zones=[];
 for(const z of L.zones){
  const m=z.t==='belt'?A.buildBelt(z.d1-z.d0,z.push):A.buildIcePatch(z.d1-z.d0);
  m.position.z=-(z.d0+z.d1)/2;scene.add(m);G.zones.push({z,m});
 }
 if(!L.endless){
  const sl=A.buildSleigh();sl.position.set(0,0,-(L.end+11));sl.rotation.y=PI;scene.add(sl);G.sleigh=sl;
  sl.userData.santa.rotation.y=PI;
  const v=A.buildVillage();v.position.set(0,-.3,-(L.end+52));scene.add(v);G.village=v;
 }else{G.sleigh=null;G.village=null}
 // 双层飘雪
 G.snowNear=makeSnow(260,.32,22,26);G.snowFar=makeSnow(320,.6,60,70);
 scene.add(G.snowNear.pts,G.snowFar.pts);
 G.snowFar.pts.visible=quality>0;
 // 玩家礼盒
 const P={c:A.buildGift(L.start,save.skin),l:A.buildGift(2,save.skin),r:A.buildGift(2,save.skin),sq:{c:{s:0,v:0},l:{s:0,v:0},r:{s:0,v:0}},halo:null};
 scene.add(P.c,P.l,P.r);P.l.visible=P.r.visible=false;
 G.player=P;
 G.items=new Map();G.chunks=new Map();G.parts.length=0;
 G.scene=scene;
}
function makeSnow(n,size,spread,depth){
 const pos=new Float32Array(n*3),spd=new Float32Array(n);
 for(let i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*spread;pos[i*3+1]=Math.random()*16;pos[i*3+2]=-Math.random()*depth;spd[i]=1+Math.random()*1.6}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));
 const tex=snowTex||(snowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=32;const a=c.getContext('2d'),g=a.createRadialGradient(16,16,1,16,16,15);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');a.fillStyle=g;a.fillRect(0,0,32,32);return new T.CanvasTexture(c)})());
 const pts=new T.Points(geo,new T.PointsMaterial({map:tex,size,transparent:true,opacity:.9,depthWrite:false}));
 pts.frustumCulled=false;
 return {pts,pos,spd,n,spread,depth};
}
let snowTex=null;
function stepSnow(sn,dt,baseZ){
 const p=sn.pos;
 for(let i=0;i<sn.n;i++){
  p[i*3+1]-=sn.spd[i]*dt;p[i*3]+=Math.sin(G.t*.8+i)*.3*dt;
  if(p[i*3+1]<-.2||p[i*3+2]>baseZ+12){p[i*3+1]=12+Math.random()*4;p[i*3]=(Math.random()-.5)*sn.spread;p[i*3+2]=baseZ+8-Math.random()*sn.depth}
 }
 sn.pts.geometry.attributes.position.needsUpdate=true;
}

/* ---------------- 关卡物件懒生成 ---------------- */
function meshFor(it){
 let m;
 switch(it.t){
  case 'num':m=A.buildGift(it.v,'classic');break;
  case 'gem':m=A.buildGem();break;
  case 'gold':m=A.buildGold();break;
  case 'gate':m=A.buildGate(it.op,it.k,it.w,G.theme);break;
  case 'cane':m=A.buildCane(G.theme);break;
  case 'roll':m=A.buildRoll(it.w);break;
  case 'mov':m=it.kind==='snowball'?A.buildSnowball():it.kind==='nut'?A.buildNut():A.buildSnowman();break;
  case 'chim':m=A.buildChimney();break;
  case 'wall':m=A.buildWall(it.v);break;
 }
 if(!m)return null;
 m.position.set(it.x||0,it.y||0,-it.d);
 if(it.t==='num'&&it.y>0){m.userData.sh.visible=false}
 return m;
}
function syncItems(){
 const s=G.s,L=G.L,items=L.items;
 const ahead=s.d+100,behind=s.d-10;
 for(let i=s.ip>4?s.ip-4:0;i<items.length;i++){
  const it=items[i];
  if(it.d>ahead)break;
  if(it.d<behind||G.items.has(i)||it._gone)continue;
  const m=meshFor(it);if(!m)continue;
  G.scene.add(m);G.items.set(i,{m,it,ph:Math.random()*TAU,fly:null});
 }
 for(const [i,o] of G.items){
  if(o.it.d<behind-4&&!o.fly){G.scene.remove(o.m);G.items.delete(i)}
 }
 // 路边装饰块
 const CH=24,c0=Math.max(0,Math.floor((s.d-20)/CH)),c1=Math.floor((s.d+110)/CH);
 for(let c=c0;c<=c1;c++){
  if(G.chunks.has(c))continue;
  if(!G.L.endless&&c*CH>G.L.end+60)continue;
  const g=A.decorChunk(G.theme,c,c*CH,(c+1)*CH);G.scene.add(g);G.chunks.set(c,g);
 }
 for(const [c,g] of G.chunks){if(c<c0-1||c>c1+1){G.scene.remove(g);G.chunks.delete(c)}}
}
function killItem(i,how){
 const o=G.items.get(i);
 G.L.items[i]._gone=true;
 if(!o)return;
 if(how==='fly'){o.fly={vx:(Math.random()<.5?-1:1)*(3+Math.random()*3),vy:8,vz:-(R.speedOf(G.s)+5),t:0};return}
 G.scene.remove(o.m);G.items.delete(i);
}

/* ---------------- 粒子 ---------------- */
const PG={box:A.G.box,oct:A.G.oct,ball:A.G.lball,cone:A.G.cone};
const pmCache=new Map();
function pmat(hex){let m=pmCache.get(hex);if(!m){m=new T.MeshBasicMaterial({color:hex,transparent:true});pmCache.set(hex,m)}return m}
function burst(x,y,z,hex,n,spd,shape,up,size){
 const cap=quality===0?70:quality===1?140:220;
 if(quality===0)n=Math.ceil(n*.5);
 for(let i=0;i<n;i++){
  if(G.parts.length>=cap){const o=G.parts.shift();G.scene.remove(o.m)}
  const m=new T.Mesh(PG[shape]||PG.box,pmat(hex));
  const s=(size||.16)*(.6+Math.random()*.8);m.scale.setScalar(s);
  m.position.set(x+(Math.random()-.5)*.4,y+(Math.random()-.5)*.4,z+(Math.random()-.5)*.4);
  G.scene.add(m);
  const a=Math.random()*TAU,sp=(.3+Math.random()*.8)*spd;
  G.parts.push({m,vx:Math.cos(a)*sp,vy:(up||5)*(.5+Math.random()*.8),vz:Math.sin(a)*sp,life:.55+Math.random()*.45,max:1,s,g:shape==='snow'?2:20});
 }
}
function stepParts(dt){
 for(let i=G.parts.length-1;i>=0;i--){
  const p=G.parts[i];p.life-=dt;
  if(p.life<=0){G.scene.remove(p.m);G.parts.splice(i,1);continue}
  p.vy-=p.g*dt;p.m.position.x+=p.vx*dt;p.m.position.y+=p.vy*dt;p.m.position.z+=p.vz*dt;
  p.m.rotation.x+=dt*6;p.m.rotation.y+=dt*5;p.m.scale.setScalar(p.s*Math.min(1,p.life/p.max*1.5));
 }
}

/* ---------------- 飘字 ---------------- */
const tv=new T.Vector3();
function pop(x,y,z,txt,color,cls){
 tv.set(x,y,z).project(camera);if(tv.z>1)return;
 const d=document.createElement('div');d.className='pop'+(cls?' '+cls:'');d.textContent=txt;
 d.style.left=((tv.x*.5+.5)*W)+'px';d.style.top=((-tv.y*.5+.5)*H)+'px';d.style.color=color||'#fff';
 el.pops.appendChild(d);setTimeout(()=>d.remove(),1350);
}
function popScreen(fx,fy,txt,color,cls){
 const d=document.createElement('div');d.className='pop'+(cls?' '+cls:'');d.textContent=txt;
 d.style.left=(fx*W)+'px';d.style.top=(fy*H)+'px';d.style.color=color||'#fff';
 el.pops.appendChild(d);setTimeout(()=>d.remove(),1350);
}

/* ---------------- 进入关卡 ---------------- */
let plan=null,auto=false,autoSeg=0,autoFirst=true;
function enterLevel(n){
 const L=n===0?R.endless(Math.floor(Math.random()*99999)):R.level(n);
 for(const it of L.items)it._gone=false;
 G.lastDouble=-1;G.n=n;G.L=L;G.s=R.newRun(L);G.wallDistances=L.items.filter(it=>it.t==='wall').map(it=>it.d);
 buildWorld(L);
 G.mode='ready';G.cardShown=false;G.fin=null;G.seenEvo=new Set();G.hintDone={};G.shake=G.punch=G.hitstop=0;G.endT=0;
 G.input.aimDelta=0;G.input.tap=false;
 AU.resetMelody();AU.playSong(n===0?3:L.ch);AU.setShaker(false);
 hideAll();el.hud.classList.remove('hidden');
 el.hDay.textContent=n===0?'🎅 12·24':'Day '+n;
 el.hEnd.textContent=n===0?'🎅':'🛷';
 el.bn1.textContent=n===0?'12·24':'Day '+n;el.bn2.textContent=n===0?'🎅🌌':CH_ICONS[L.ch];
 el.banner.classList.remove('hidden');el.banner.style.opacity=1;
 updateHUD();
 syncItems();
 placePlayer(0);
 updateCamera(true);
 refreshFeedback();
 if(auto){plan=R.plan(L,12);autoSeg=0;autoFirst=true}
}
function startRun(){
 if(G.mode!=='ready')return;
 AU.unlock();G.mode='run';AU.setShaker(true);
 el.banner.style.opacity=0;setTimeout(()=>el.banner.classList.add('hidden'),400);
 kick('c',-5);AU.tap();
}
function hideAll(){
 ['hud','hint','banner','hub','win','fail','eveCard','shop'].forEach(k=>el[k].classList.add('hidden'));
}

/* ---------------- 玩家表现 ---------------- */
function kick(k,v){G.player.sq[k].v+=v}
function springs(dt){
 for(const k of ['c','l','r']){const q=G.player.sq[k];q.v+=(-190*q.s-13*q.v)*dt;q.s+=q.v*dt;q.s=Math.max(-.45,Math.min(.5,q.s))}
}
function applySq(g,q,tilt){
 const b=g.userData.body,s=q.s;
 b.scale.set(1+s*.8,Math.max(.55,1-s*.7),1+s*.3);b.rotation.z=tilt||0;
}
function placePlayer(dt){
 const s=G.s,P=G.player;
 const off=R.OFF*s.sp;
 const z=-s.d;
 if(!s.split){
  P.c.visible=true;P.l.visible=P.r.visible=false;
  A.setGift(P.c,s.v,save.skin);
  P.c.position.set(s.x,s.y,z);applySq(P.c,P.sq.c,-s.vx*.012);
  P.c.userData.sh.position.y=.02-s.y;
 }else{
  P.c.visible=false;P.l.visible=P.r.visible=true;
  A.setGift(P.l,s.a,save.skin);A.setGift(P.r,s.b,save.skin);
  P.l.position.set(s.x-off,s.y,z);P.r.position.set(s.x+off,s.y,z);
  applySq(P.l,P.sq.l,.06);applySq(P.r,P.sq.r,-.06);
  P.l.userData.sh.position.y=P.r.userData.sh.position.y=.02-s.y;
 }
}
function boxPos(box){
 const s=G.s;if(box==='v')return s.x;const off=R.OFF*s.sp;return box==='a'?s.x-off:s.x+off;
}
function sqKey(box){return box==='v'?'c':box==='a'?'l':'r'}

/* ---------------- 规则事件 → 演出 ---------------- */
function handle(ev){
 const s=G.s,z=-s.d;
 switch(ev.e){
  case 'combo':AU.combo(ev.n);break;
  case 'fever':burst(s.x,1,z,'#FFD947',28,7,'oct',6);vibrate(30);break;
  case 'split':kick('l',6);kick('r',6);AU.split();burst(s.x,.6,z,A.colOf(s.v||ev.a*2),8,4,'ball',3.5);break;
  case 'merge':kick('c',-9);AU.merge();burst(s.x,.9,z,A.colOf(ev.v),16,6.5,'box',6);pop(s.x,2.2,z,'合体 '+ev.v+'!','#FFF',ev.v>=32?'big':'');G.punch=.25;evo(ev.v,s.x,z);
   if(G.n===1)G.hintDone.merge=true;break;
  case 'mergeLoss':{kick('c',-5);AU.loss();const lx=s.x+ev.side*R.OFF;burst(lx,.6,z,'#C8D0E0',10,4,'ball',3);pop(lx,1.6,z,'-'+ev.lost,'#C8D0E8');break}
  case 'eat':{const x=ev.x,k=sqKey(ev.box);kick(k,-8.5);AU.eat();killItem(ev.i);burst(x,.8+ev.y,z,A.colOf(ev.v),16,6.4,'box',5.5);
   pop(x,2.2+ev.y,z,String(ev.v),'#FFF',ev.v>=64?'big':'');G.punch=Math.max(G.punch,.18);evo(ev.v,x,z);break}
  case 'absorb':{kick(sqKey(ev.box),-3);AU.absorb();killItem(ev.i);burst(ev.x,.6+ev.y,z,A.colOf(ev.iv),7,3.5,'oct',3);pop(ev.x,1.7,z,'+'+ev.amount+'💎','#9CF4FF');updateHUD();break}
  case 'bump':{kick(sqKey(ev.box),7);AU.bonk();killItem(ev.i,'fly');G.shake=Math.max(G.shake,.32);burst(boxPos(ev.box),.8,z,'#FFFFFF',8,4.5,'ball',4);pop(boxPos(ev.box),2,z,'÷2','#FF7B8A','big');vibrate(30);break}
  case 'hit':{kick(sqKey(ev.box),7.5);AU.bonk();G.shake=Math.max(G.shake,.36);burst(ev.x,.8,z,ev.kind==='snowball'?'#FFFFFF':'#FF4D63',12,6,'box',5);pop(ev.x,2,z,'÷2','#FF7B8A','big');vibrate(40);
   const o=G.items.get(ev.i);if(o&&ev.kind==='snowball')o.m.userData.ball.scale.multiplyScalar(.7);break}
  case 'gate':{const good=ev.good,x=ev.x;kick(sqKey(ev.box),good?-9:6.5);AU.gate(good);burst(x,1.2,z,good?(ev.k>=3&&ev.op==='mul'?'#FFD23A':'#2BE58F'):'#FF4D63',14,6,'oct',5.5);
   const sym=ev.op==='mul'?'×':ev.op==='add'?'+':ev.op==='div'?'÷':'−';pop(x,2.4,z,sym+ev.k,good?'#7CFFB8':'#FF8A98',good?'big':'');
   if(good){G.punch=Math.max(G.punch,.22);evo(ev.v,x,z)}else G.shake=Math.max(G.shake,.25);
   const o=G.items.get(ev.gi);if(o&&o.m.userData.pane)o.m.userData.pane.material.opacity=.35;break}
  case 'gold':{killItem(ev.i);burst(ev.x,1,z,'#FFE27A',22,7,'oct',6.5);burst(ev.x,1,z,'#FFFFFF',10,6,'box',5);
   if(ev.up){kick(sqKey(ev.box),-10);AU.merge();pop(ev.x*.35,2.6,z,'⭐追上啦!','#FFE27A','huge');G.punch=Math.max(G.punch,.3);evo(ev.v,ev.x,z);vibrate(25)}
   else{AU.gem();pop(ev.x,2,z,'+'+ev.amount+'💎','#9CF4FF','big')}
   updateHUD();break}
  case 'gem':if(ev.amount===2&&s.t-(G.lastDouble??-1)>.4){G.lastDouble=s.t;pop(ev.x,1.5,z,'+2💎','#FFE170')}AU.gem();killItem(ev.i);burst(ev.x,.8+ev.y,z,'#3BEBFF',7,4,'oct',4,.12);updateHUD();break;
  case 'jump':AU.jump();kick(s.split?'l':'c',-9);if(s.split)kick('r',-9);burst(ev.x,.8,z,'#FFE27A',12,5,'oct',6);pop(ev.x,2.4,z,'嘿咻!','#FFE27A','big');{const o=G.items.get(ev.i);if(o)o.m.userData.pad.scale.y=.02}break;
  case 'land':AU.land();kick(s.split?'l':'c',6);if(s.split)kick('r',6);burst(s.x,.2,z,'#FFFFFF',10,3.5,'ball',2.2,.14);break;
  case 'forceMerge':AU.loss();pop(s.x,1.8,z,'-'+ev.lost,'#C8D0E8');burst(s.x+R.OFF,.6,z,'#C8D0E0',8,4,'ball',3);break;
  case 'wallBreak':{AU.wall(ev.wi);killItem(ev.i);G.hitstop=.05;G.shake=Math.max(G.shake,.45);kick('c',-10);G.punch=.3;
   burst(s.x,1.3,z,'#A8E8FF',24,9,'oct',7.5);burst(s.x,1.3,z,'#FFFFFF',12,8,'box',6.5);
   const L=G.L,n=ev.n;
   if(!L.endless&&(n===1||n===L.star2||n===L.star3)){const st=n===L.star3?'★★★':n===L.star2?'★★':'★';pop(s.x,3,z,st,'#FFE27A','huge');AU.star(n===L.star3?2:n===L.star2?1:0)}
   else if(!L.endless&&n===L.walls.length){pop(s.x,3,z,'👑完美!','#FFE27A','huge');AU.star(2)}
   else pop(s.x,2.6,z,'💥'+ev.v,'#BFF2FF','big');
   vibrate(25);break}
  case 'wallStop':AU.stop();G.shake=.3;kick('c',8);pop(s.x,2.6,z,'差一点!','#FFE27A','huge');break;
  case 'zone':if(ev.t==='belt')pop(s.x,2,z,'⇆','#FFE27A','big');else if(ev.t==='ice')pop(s.x,2,z,'❄ 滑!','#BFF2FF','big');break;
  case 'noSplit':AU.nope();kick('c',3);break;
  case 'done':onDone();break;
 }
}
function evo(v,x,z){
 const t=A.tierOf(v);
 for(const k of [32,64,128,256,512,1024,2048]){
  if(t>=k&&!G.seenEvo.has(k)){G.seenEvo.add(k);if(t===k){pop(x,3.2,z,EVO[k],'#FFE27A','big');burst(x,1.6,z,'#FFD23A',14,6,'oct',6.5)}}
 }
}
function vibrate(ms){try{if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}}

/* ---------------- 结束 / 终点演出 ---------------- */
function onDone(){
 const r=G.s.result;AU.setShaker(false);
 if(G.L.endless){
  G.mode='over';G.endT=0;
  save.gems+=r.gems;if(r.score>save.eveBest)save.eveBest=r.score;persist();
  return;
 }
 if(r.fail){G.mode='over';G.endT=0;AU.fail();return}
 // 成功：礼物飞进雪橇
 const s=G.s,sl=G.sleigh;
 G.mode='finale';
 G.fin={t:0,from:new T.Vector3(s.x,s.y,-s.d),to:new T.Vector3(.75,2.0,sl.position.z+.9),lit:0,stars:r.stars,hoho:false,card:false,camFrom:camera.position.clone()};
 G.player.c.visible=true;G.player.l.visible=G.player.r.visible=false;
 A.setGift(G.player.c,r.value,save.skin);
 // 结算写档
 const n=G.n,first=save.stars[n-1]===0;
 const bonus=r.stars*5;
 G.fin.gems=r.gems+bonus;
 save.gems+=r.gems+bonus;
 save.stars[n-1]=Math.max(save.stars[n-1],r.stars);
 save.gifts[n-1]=Math.max(save.gifts[n-1],r.value);
 if(first)save.justOpened=n;
 persist();
}
function stepFinale(dt){
 const f=G.fin,sl=G.sleigh,u=sl.userData,P=G.player;
 f.t+=dt;
 const t=f.t;
 // 0–1s 礼物抛物线飞进雪橇
 if(t<1){
  const k=t,e=k*k*(3-2*k);
  P.c.position.lerpVectors(f.from,f.to,e);P.c.position.y+=Math.sin(k*PI)*4.5;
  P.c.userData.body.rotation.x=-k*TAU;P.c.userData.sh.visible=false;
 }else if(!f.hoho){
  f.hoho=true;P.c.userData.body.rotation.x=0;
  AU.hoho();AU.sleighBells();
  pop(0,4.4,sl.position.z,'Ho ho ho!','#FFFFFF','huge');
  burst(0,2.5,sl.position.z,'#FFD23A',24,7,'oct',8);burst(0,2.5,sl.position.z,'#E8243C',16,6,'box',7);
 }
 if(t>=1){P.c.position.set(.75,1.75+sl.position.y,sl.position.z+.9);P.c.scale.setScalar(.62)}
 // 圣诞老人开心蹦
 const santa=u.santa;
 if(t>1&&t<2.2){santa.position.y=1.1+Math.abs(Math.sin((t-1)*9))*.35;santa.userData.arms.forEach((a,i)=>a.rotation.z=(i?-1:1)*(1.8+Math.sin(t*14)*.4))}
 // 1.6s 起: 雪橇起飞
 if(t>1.6){
  const k=t-1.6;
  sl.position.y=Math.min(14,k*k*1.6+k*1.2);
  sl.position.z=-(G.L.end+11)-k*k*5.5-k*3;
  sl.rotation.x=Math.min(.25,k*.2);
  u.deer.forEach((d,i)=>{d.position.y=Math.sin(k*10+i)*.15;d.rotation.z=Math.sin(k*10+i)*.15});
  if(Math.random()<.5)burst((Math.random()-.5)*1.5,sl.position.y+.3,sl.position.z+1.5,'#FFE27A',1,1,'oct',.5,.12);
 }
 // 村庄按星级逐户点亮
 const litTimes=[2.3,2.8,3.3];
 while(f.lit<f.stars&&t>=litTimes[f.lit]){
  A.lightHouse(G.village,f.lit);AU.star(f.lit);
  const vz=G.village.position.z;popWorldStar(f.lit,vz);f.lit++;
 }
 if(t>4.1&&!f.card){f.card=true;showWin()}
}
function popWorldStar(i,vz){pop([-3.4,0,3.4][i]||0,4,vz,'★','#FFE27A','huge')}
function skipFinale(){
 const f=G.fin;if(!f||f.card)return;
 while(f.lit<f.stars){A.lightHouse(G.village,f.lit);f.lit++}
 f.t=Math.max(f.t,3.9);
}

/* ---------------- 卡片 ---------------- */
function giftCss(elm,v){elm.style.background=A.colOf(v);elm.querySelector('span').textContent=v}
function showGoal(id,r){
 const goal=R.nextGoal(G.L,r);
 $(id).textContent=goal?'第 '+goal.star+' 颗星需要 '+goal.value+'，还差 '+goal.gap:'';
 $(id).classList.toggle('hidden',!goal)
}
function showWin(){
 const r=G.s.result,n=G.n;
 el.hud.classList.add('hidden');
 el.win.classList.remove('hidden');
 $('wRib').textContent='Day '+n+' ✓';
 const sp=$('wStars').children;for(let i=0;i<3;i++){sp[i].classList.remove('on');if(i<r.stars)setTimeout(()=>{sp[i].classList.add('on');AU.star(i)},250+i*260)}
 giftCss($('wGift'),r.value);showGoal('wGoal',r);
 $('wWalls').textContent='🧊 '+r.walls+'/'+r.wallsTotal;
 $('wGems').textContent='💎 +'+G.fin.gems;
 $('wDel').textContent='🎁 '+save.gifts.filter(v=>v>0).length+'/12';
 $('wNext').innerHTML=n<12?'▶ <small>Day '+(n+1)+'</small>':'🎄';
 AU.win();
}
function showFail(){
 const r=G.s.result,L=G.L;
 el.hud.classList.add('hidden');
 el.fail.classList.remove('hidden');
 giftCss($('fGift'),r.value);showGoal('fGoal',r);
 $('fWall').textContent='🧊 '+L.walls[0];
}
function showEveCard(){
 const r=G.s.result;
 el.hud.classList.add('hidden');el.eveCard.classList.remove('hidden');
 $('eScore').textContent=r.score;$('eDetail').textContent='🎁 '+r.best+' × 🧊 '+r.walls;$('eBest').textContent='🏆 '+save.eveBest;
 AU[r.walls>0?'win':'fail']();
}

/* ---------------- 主界面（降临节日历） ---------------- */
function chaptersDone(){let c=0;for(let ch=0;ch<3;ch++){if([0,1,2,3].every(i=>save.stars[ch*4+i]>0))c++}return c}
function unlockedUpTo(){let k=1;while(k<=12&&save.stars[k-1]>0)k++;return k}
function goHub(){
 G.mode='hub';hideAll();el.hub.classList.remove('hidden');
 AU.playSong(0);AU.setShaker(false);
 hub.setDecor(chaptersDone());hub.setGifts(save.gifts);hub.setSock(save.gems);
 renderCal();
 el.sockTag.textContent='💎 '+save.gems;
 $('hSnd').textContent=save.muted?'🔇':'🔊';
 const jo=save.justOpened;
 if(jo){
  delete save.justOpened;persist();
  const d=el.cal.children[jo-1];
  if(d){d.classList.remove('open');setTimeout(()=>{d.classList.add('open');AU.door()},450)}
 }
}
function renderCal(){
 const nx=unlockedUpTo();
 el.cal.innerHTML='';
 for(let i=1;i<=12;i++){
  const st=save.stars[i-1],open=st>0,locked=i>nx;
  const b=document.createElement('button');
  b.className='door c'+Math.floor((i-1)/4)+(open?' open':'')+(locked?' locked':'')+(i===nx?' next':'');
  b.innerHTML=`<div class="in"><div class="ico">${DAY_ICONS[i-1]}</div><div class="st">${'<b>★</b>'.repeat(st)}${'☆'.repeat(3-st)}</div></div><div class="leaf"><div class="n">${i}</div>${locked?'<div class="lk">🔒</div>':''}</div>`;
  b.addEventListener('click',()=>{if(locked){AU.nope();b.animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:220});return}AU.unlock();AU.tap();enterLevel(i)});
  el.cal.appendChild(b);
 }
 const eveOpen=save.stars.every(x=>x>0)||DEV;
 el.eve.classList.toggle('locked',!eveOpen);
 el.eveSc.textContent=eveOpen?(save.eveBest?'🏆 '+save.eveBest:''):'🔒';
}
el.eve.addEventListener('click',()=>{if(el.eve.classList.contains('locked')){AU.nope();return}AU.unlock();enterLevel(0)});

/* ---------------- 商店 ---------------- */
function renderShop(){
 $('sGems').textContent=save.gems;
 const sk=$('sSkins'),tr=$('sTrails');sk.innerHTML='';tr.innerHTML='';
 const tile=(id,kind,price,bg,icon)=>{
  const owned=save.owned.includes(id),eq=kind==='skin'?save.skin===id:save.trail===id;
  const b=document.createElement('button');
  b.className='it'+(eq?' eq':'')+(!owned&&save.gems<price?' poor':'');
  b.innerHTML=`<div class="sw${kind==='trail'?' trail':''}" style="background:${bg}"><i>${icon}</i></div><div class="pr">${eq?'✓':owned?'':'💎 '+price}</div>`;
  b.addEventListener('click',()=>{
   AU.unlock();
   if(!owned){if(save.gems<price){AU.nope();b.animate([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:220});return}save.gems-=price;save.owned.push(id);AU.buy()}else AU.tap();
   if(kind==='skin')save.skin=id;else save.trail=id;persist();renderShop();
   if(G.mode==='hub'){hub.setSock(save.gems);el.sockTag.textContent='💎 '+save.gems}
  });
  return b;
 };
 sk.appendChild(tile('classic','skin',0,SKIN_CSS.classic,'🎁'));
 for(const it of SHOP.filter(x=>x.kind==='skin'))sk.appendChild(tile(it.id,'skin',it.price,SKIN_CSS[it.id],A.SKINS[it.id].icon));
 tr.appendChild(tile('none','trail',0,'#5A6A8A','·'));
 for(const it of SHOP.filter(x=>x.kind==='trail'))tr.appendChild(tile(it.id,'trail',it.price,it.bg,it.icon));
}
function openShop(){renderShop();el.shop.classList.remove('hidden')}
$('hShop').addEventListener('click',()=>{AU.unlock();AU.tap();openShop()});
$('sClose').addEventListener('click',()=>{AU.tap();el.shop.classList.add('hidden')});
$('hSnd').addEventListener('click',()=>{toggleMute();$('hSnd').textContent=save.muted?'🔇':'🔊'});

/* ---------------- HUD ---------------- */
const rainbow=['#ff345d','#ff9334','#ffe148','#45ed99','#39caff','#a985ff'];
const auras=[0,1].map(()=>{
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
 const ctx=canvas.getContext('2d'),glow=ctx.createRadialGradient(48,48,0,48,48,48);
 glow.addColorStop(0,'#fffad7');glow.addColorStop(.43,'#ffdc48e8');glow.addColorStop(1,'#ffa20000');
 ctx.fillStyle=glow;ctx.fillRect(0,0,96,96);
 const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}));
 return sprite
});
function refreshFeedback(){
 const s=G.s,running=G.mode==='run',left=running?R.feverLeft(s):0,hot=left>0;
 AU.setFever(hot);
 const meter=$('streak'),tip=$('linkTip'),bridge=$('bridge');
 $('halo').classList.toggle('hidden',!hot);
 meter.className=hot?'hot':running&&s.combo?'':'hidden';
 const title=hot?'FEVER  ·  宝石 ×2   '+(Math.ceil(left*10)/10).toFixed(1)+'s':'连吃 '+s.combo+'/5  ·  FEVER';
 if(title!==meter.textContent)meter.textContent=title;
 if(hot)meter.style.setProperty('--remain',left/5);
 auras.forEach((a,i)=>{
  a.visible=hot&&(i===0||s.split);
  if(!a.visible){if(a.parent)a.parent.remove(a);return}
  if(a.parent!==G.scene)G.scene.add(a);
  a.position.set(s.x+(s.split?(i?1:-1)*R.OFF*s.sp:0),s.y+.78,-s.d-.45);
  a.scale.setScalar(3.35+.19*Math.sin(s.t*9))
 });
 if(!running||!s.split){tip.className=bridge.className='hidden';return}
 const same=s.a===s.b,loss=Math.min(s.a,s.b),keep=Math.max(s.a,s.b);
 const urgent=same&&G.L.walls[s.walls]!=null&&G.wallDistances[s.walls]-s.d<R.speedOf(s)*2.4;
 const notice=same?(urgent?'轻点合体！撞墙只算 '+s.a+'，合体得 '+(s.a+s.b):'轻点合体  '+s.a+' + '+s.b+' = '+(s.a+s.b)):'合体只留 '+keep+'，损失 '+loss;
 if(tip.textContent!==notice)tip.textContent=notice;
 tip.className=urgent?'urgent':same?'':'loss';
 camera.updateMatrixWorld();
 const leftX=(tv.set(s.x-R.OFF*s.sp,s.y+.53,-s.d).project(camera).x*.5+.5)*W;
 tv.set(s.x+R.OFF*s.sp,s.y+.53,-s.d).project(camera);
 const gap=(tv.x*.5+.5)*W-leftX;
 bridge.className=gap<10?'hidden':same?'':'loss';
 bridge.style.left=leftX+gap*.28+'px';bridge.style.width=Math.max(0,gap*.44)+'px';
 bridge.style.top=(.5-tv.y*.5)*H+'px'
}
function updateHUD(){
 if(!G.s)return;
 el.hGems.textContent=save.gems+(G.s?G.s.gems:0);
 const L=G.L,end=L.endless?L.end:L.ladderStart;
 el.hProg.style.width=Math.max(0,Math.min(100,G.s.d/end*100)).toFixed(1)+'%';
}
function toggleMute(){save.muted=!save.muted;AU.setMuted(save.muted);persist();$('bSnd').textContent=save.muted?'🔇':'🔊'}
$('bSnd').addEventListener('click',e=>{e.stopPropagation();toggleMute()});
$('bRe').addEventListener('click',e=>{e.stopPropagation();AU.tap();enterLevel(G.n)});
$('bHome').addEventListener('click',e=>{e.stopPropagation();AU.tap();goHub()});
$('wNext').addEventListener('click',()=>{AU.tap();if(G.n<12)enterLevel(G.n+1);else goHub()});
$('wRe').addEventListener('click',()=>{AU.tap();enterLevel(G.n)});
$('wHome').addEventListener('click',()=>{AU.tap();goHub()});
$('fRe').addEventListener('click',()=>{AU.tap();enterLevel(G.n)});
$('fHome').addEventListener('click',()=>{AU.tap();goHub()});
$('eRe').addEventListener('click',()=>{AU.tap();enterLevel(0)});
$('eHome').addEventListener('click',()=>{AU.tap();goHub()});

/* ---------------- 输入：拖动转向 / 轻点分裂合体 ---------------- */
const ptr={down:false,id:-1,x0:0,y0:0,lx:0,t0:0,moved:0};
canvas.addEventListener('pointerdown',e=>{
 AU.unlock();
 if(G.mode==='finale'){skipFinale();return}
 if(G.mode!=='ready'&&G.mode!=='run')return;
 ptr.down=true;ptr.id=e.pointerId;ptr.x0=ptr.lx=e.clientX;ptr.y0=e.clientY;ptr.t0=performance.now();ptr.moved=0;
 try{canvas.setPointerCapture(e.pointerId)}catch(_){}
 ptr.startTap=G.mode==='ready';
 if(G.mode==='ready')startRun();
});
canvas.addEventListener('pointermove',e=>{
 if(!ptr.down||e.pointerId!==ptr.id)return;
 const dx=e.clientX-ptr.lx;ptr.lx=e.clientX;ptr.moved+=Math.abs(dx);
 if(G.mode==='run')G.input.aimDelta+=dx*(6.2/Math.min(W,520));
});
function ptrEnd(e){
 if(!ptr.down||e.pointerId!==ptr.id)return;
 ptr.down=false;
 const dt=performance.now()-ptr.t0,dist=Math.hypot(e.clientX-ptr.x0,e.clientY-ptr.y0);
 if(G.mode==='run'&&dt<280&&dist<14&&ptr.moved<16&&!ptr.startTap)G.input.tap=true;
 ptr.startTap=false;
}
canvas.addEventListener('pointerup',ptrEnd);canvas.addEventListener('pointercancel',e=>{ptr.down=false});
window.addEventListener('keydown',e=>{
 if(e.repeat&&e.code==='Space')return;
 AU.unlock();
 if(e.code==='ArrowLeft'||e.code==='KeyA'){G.keys.l=true;if(G.mode==='ready')startRun()}
 else if(e.code==='ArrowRight'||e.code==='KeyD'){G.keys.r=true;if(G.mode==='ready')startRun()}
 else if(e.code==='Space'){e.preventDefault();if(G.mode==='ready')startRun();else if(G.mode==='run')G.input.tap=true;else if(G.mode==='finale')skipFinale()}
 else if(e.code==='KeyR'&&G.mode!=='hub')enterLevel(G.n);
 else if(e.code==='Escape'&&G.mode!=='hub')goHub();
});
window.addEventListener('keyup',e=>{if(e.code==='ArrowLeft'||e.code==='KeyA')G.keys.l=false;if(e.code==='ArrowRight'||e.code==='KeyD')G.keys.r=false});

/* ---------------- 第一天手势提示 ---------------- */
function updateHints(){
 const h=el.hint;
 if(G.n!==1||G.mode!=='run'){h.classList.add('hidden');return}
 const s=G.s;let show=null;
 for(const hn of G.L.hints){
  if(G.hintDone[hn.kind+hn.d])continue;
  if(hn.kind==='drag'&&s.d>hn.d-30&&s.d<hn.d-1){if(Math.abs(s.x-hn.x)<.5){G.hintDone[hn.kind+hn.d]=1;continue}show={k:'drag',x:hn.x};break}
  if(hn.kind==='tap'&&s.d>hn.d-24&&s.d<hn.d-2){if(s.split){G.hintDone[hn.kind+hn.d]=1;continue}show={k:'tap'};break}
  if(hn.kind==='merge'&&s.split&&s.a===s.b&&s.d>hn.d-6&&s.d<hn.d+14){show={k:'tap'};break}
 }
 if(!show){h.classList.add('hidden');return}
 h.classList.remove('hidden');h.className=show.k;
 h.style.transform=show.k==='drag'&&show.x<s.x?'scaleX(-1)':'none';
}

/* ---------------- 相机 ---------------- */
const camTarget=new T.Vector3(),lookT=new T.Vector3(),look=new T.Vector3();
function updateCamera(instant){
 const s=G.s,portrait=W/H<.85;
 const fov=(portrait?54:46)+G.punch*8;
 if(Math.abs(camera.fov-fov)>.05){camera.fov=fov;camera.updateProjectionMatrix()}
 let z=-s.d;
 camTarget.set(s.x*.45,portrait?7.0:6.2,z+(portrait?7.4:7.8));
 lookT.set(s.x*.6,.2,z-(portrait?6.8:8.5));
 if(G.mode==='finale'&&G.sleigh){
  const sl=G.sleigh,t=G.fin.t;
  if(t<1.6){camTarget.set(5.5,5.2,sl.position.z+8.5);lookT.set(0,1.8,sl.position.z)}
  else{camTarget.set(4+Math.min(3,(t-1.6)*1.2),sl.position.y+4.5,sl.position.z+12);lookT.set(0,sl.position.y*.6,sl.position.z-14)}
 }
 if(G.shake>0){camTarget.x+=(Math.random()-.5)*G.shake;camTarget.y+=(Math.random()-.5)*G.shake*.7}
 if(instant){camera.position.copy(camTarget);look.copy(lookT)}
 else{camera.position.lerp(camTarget,G.mode==='finale'?.06:.16);look.lerp(lookT,G.mode==='finale'?.08:.25)}
 camera.lookAt(look);
 if(G.sun){G.sun.position.set(s.x+7,16,z+10);G.sun.target.position.set(s.x,0,z-6);G.sun.target.updateMatrixWorld()}
 if(G.sky)G.sky.position.set(0,0,camera.position.z-10);
}

/* ---------------- 主更新 ---------------- */
let devInput=null;
function simStep(){
 const s=G.s;
 let inp={aimDelta:G.input.aimDelta,tap:G.input.tap};
 if(G.keys.l)inp.aimDelta-=7*STEP;if(G.keys.r)inp.aimDelta+=7*STEP;
 G.input.aimDelta=0;G.input.tap=false;
 if(auto&&plan){
  const p=plan.plan[Math.min(autoSeg,plan.plan.length-1)];
  inp={aim:p[0],tap:autoFirst&&p[1]};autoFirst=false;
 }else if(devInput){inp.aim=devInput.aim;if(devInput.tap){inp.tap=true;devInput.tap=false}}
 R.step(s,STEP,inp);
 if(auto&&plan&&s.d>=plan.untils[autoSeg]&&autoSeg<plan.plan.length-1){autoSeg++;autoFirst=true}
 for(const ev of s.ev)handle(ev);
}
let acc=0;
function update(dt){
 G.t+=dt;
 if(G.mode==='hub'){hub.update(G.t,W/H);const v=hub.sock.getWorldPosition(tv).project(hub.cam);el.sockTag.style.left=((v.x*.5+.5)*W)+'px';el.sockTag.style.top=((-v.y*.5+.5)*H-26)+'px';return}
 if(!G.scene)return;
 if(G.hitstop>0){G.hitstop-=dt;return}
 if(G.mode==='run'){
  acc+=dt;let n=0;
  while(acc>=STEP&&n<6&&G.mode==='run'){acc-=STEP;simStep();n++}
  if(n>=6)acc=0;
  updateHUD();
 }
 springs(dt);
 const s=G.s;
 if(G.mode==='ready'){const b=Math.sin(G.t*4)*.06;G.player.sq.c.s=b}
 if(G.mode==='run'||G.mode==='ready'||G.mode==='over'){
  placePlayer(dt);
  // 脚下雪粉 / 拖尾
  if(G.mode==='run'&&s.y<=0){
   G.puffT=(G.puffT||0)-dt;
   if(G.puffT<=0){
    G.puffT=quality===0?.12:.06;
    const xs=s.split?[s.x-R.OFF*s.sp,s.x+R.OFF*s.sp]:[s.x];
    for(const x of xs){
     burst(x+(Math.random()-.5)*.6,.1,-s.d+.5,'#FFFFFF',1,1.2,'ball',1.4,.09);
     if(R.feverLeft(s)>0){
      for(let k=0;k<3;k++)burst(x+(k-1)*.24,.35,-s.d+.7,rainbow[(Math.floor(s.t*18)+k)%6],1,.7,'ball',1.2,.15)
     }else if(save.trail==='snowT')burst(x,.5,-s.d+.6,'#E8F6FF',2,1.5,'oct',1.2,.12);
     else if(save.trail==='sparkle')burst(x,.6,-s.d+.6,Math.random()<.5?'#FFD23A':'#FFF4B0',2,1.6,'oct',2,.1);
     else if(save.trail==='bells')burst(x,.6,-s.d+.6,'#FFCE3A',1,1.4,'cone',2.4,.14);
    }
   }
  }
 }
 if(G.mode==='finale')stepFinale(dt);
 if(G.mode==='over'){G.endT+=dt;if(G.endT>.95&&!G.cardShown){G.cardShown=true;if(G.L.endless)showEveCard();else showFail()}}
 // 物件动画
 for(const [i,o] of G.items){
  const it=o.it,m=o.m,u=m.userData;
  if(o.fly){o.fly.t+=dt;o.fly.vy-=20*dt;m.position.x+=o.fly.vx*dt;m.position.y+=o.fly.vy*dt;m.position.z+=o.fly.vz*dt;m.rotation.x+=dt*8;if(o.fly.t>1.2){G.scene.remove(m);G.items.delete(i)}continue}
  if(it.t==='mov'){const nx=R.movX(it,s.t);const vx=(nx-m.position.x)/Math.max(dt,1e-3);m.position.x=nx;
   if(u.ball)u.ball.rotation.z-=vx*dt/.62;
   if(u.march){u.march.rotation.z=Math.sin(G.t*10)*.08;u.march.position.y=Math.abs(Math.sin(G.t*10))*.08;m.rotation.y=vx>0?PI/2:-PI/2}
   if(u.arms){m.rotation.z=Math.sin(G.t*6)*.1}}
  else if(it.t==='gem'&&u.spin){u.spin.rotation.y+=dt*3;u.spin.position.y=.7+Math.sin(G.t*3.5+o.ph)*.15}
  else if(it.t==='gold'&&u.spin){u.spin.rotation.y+=dt*1.6;u.spin.position.y=Math.sin(G.t*3+o.ph)*.08;u.star.rotation.z+=dt*2;const k=1+Math.sin(G.t*5+o.ph)*.12;u.halo.scale.set(.75*k,.75*k,.75*k)}
  else if(it.t==='cane'&&u.spin)u.spin.rotation.y+=dt*4;
  else if(it.t==='num')u.body.position.y=Math.sin(G.t*3+o.ph)*.05;
  else if(it.t==='chim'&&u.pad&&u.pad.scale.y<.06)u.pad.scale.y=Math.min(.06,u.pad.scale.y+dt*.2);
 }
 for(const zz of G.zones)if(zz.m.userData.tex)zz.m.userData.tex.offset.x-=dt*.9;
 for(const [c,g] of G.chunks)A.animDecor(g,G.t);
 A.animSky(G.sky,G.t);
 A.chaseLights(G.track,AU.beat());
 if(G.mode==='run'||G.mode==='ready')syncItems();
 stepSnow(G.snowNear,dt,camera.position.z-6);if(G.snowFar.pts.visible)stepSnow(G.snowFar,dt*.7,camera.position.z-10);
 stepParts(dt);
 G.shake=Math.max(0,G.shake-dt*1.6);G.punch=Math.max(0,G.punch-dt*1.4);
 updateHints();
 updateCamera(false);
 refreshFeedback();
 // 雪橇待机：鹿点头
 if(G.sleigh&&G.mode!=='finale'){G.sleigh.userData.deer.forEach((d,i)=>{d.userData.head&&(d.userData.head.rotation.z=Math.sin(G.t*2+i)*.12)})}
}
function render(){
 if(G.mode==='hub')renderer.render(hub.scene,hub.cam);
 else if(G.scene)renderer.render(G.scene,camera);
}
let last=performance.now(),manual=false;
function loop(now){
 requestAnimationFrame(loop);
 const dt=Math.min(.05,(now-last)/1000);last=now;
 AU.tick(dt);
 if(!manual){update(dt);
  if(!document.hidden){fpsAcc+=dt;fpsN++;fpsT+=dt;if(fpsT>2.5){const fps=fpsN/fpsAcc;fpsAcc=fpsN=fpsT=0;if(fps<40)lowerQuality()}}
 }
 render();
}

/* ---------------- 启动 ---------------- */
onResize();
goHub();
requestAnimationFrame(loop);

/* ---------------- ?dev 钩子 ---------------- */
if(DEV){
 window.__g={
  get state(){const s=G.s;return s?{mode:G.mode,n:G.n,d:+s.d.toFixed(2),x:+s.x.toFixed(2),split:s.split,v:s.v,a:s.a,b:s.b,walls:s.walls,gems:s.gems,phase:s.phase,result:s.result}:{mode:G.mode}},
  G,R,save,
  run(sec){manual=true;const n=Math.round(sec/STEP);for(let i=0;i<n;i++)update(STEP);render();return this.state},
  goto(n){manual=true;enterLevel(n);render();return this.state},
  start(){startRun();return this.state},
  setInput(o){devInput=o?Object.assign({},o):null;return devInput},
  tap(){G.input.tap=true},
  auto(on){auto=on!==false;if(auto&&G.L){plan=R.plan(G.L,12);autoSeg=0;autoFirst=true}return auto},
  // 快进到某个距离（自动驾驶时保持决策）
  until(d,maxSec){manual=true;let k=0;const lim=Math.round((maxSec||120)/STEP);while(G.s.d<d&&G.mode==='run'&&k++<lim)update(STEP);render();return this.state},
  untilMode(m,maxSec){manual=true;let k=0;const lim=Math.round((maxSec||120)/STEP);while(G.mode!==m&&k++<lim)update(STEP);render();return this.state},
  hub(){manual=true;goHub();update(STEP);render()},
  shop(){openShop()},
  render,
  addGems(n){save.gems+=n;persist()},
  unlockAll(stars){for(let i=0;i<12;i++){save.stars[i]=stars||3;save.gifts[i]=[256,1024,1024,1536,512,1024,1536,3072,1024,1536,3072,3072][i]}persist()},
  reset(){localStorage.removeItem(KEY);location.reload()}
 };
 // ?dev&shot=名字 —— 无头截图用的固定场景
 const shot=(location.search.match(/shot=(\w+)/)||[])[1];
 if(shot){
  const g=window.__g,firstD=(L,t)=>{const it=L.items.find(x=>x.t===t);return it?it.d:0};
  localStorage.removeItem(KEY);Object.assign(save,JSON.parse(JSON.stringify(DEF)));
  const S={
   hub(){for(let i=0;i<7;i++){save.stars[i]=i%3===1?2:3;save.gifts[i]=[256,1024,1024,1536,512,1024,1536][i]}save.gems=186;save.justOpened=7;g.hub();g.run(1.6)},
   day1(){g.goto(1);g.start();g.run(.9)},
   steer(){g.goto(1);g.auto();g.start();const L=G.L;g.until(L.hints.find(h=>h.kind==='tap').d-1.2)},
   gate(){g.goto(3);g.auto();g.start();g.until(firstD(G.L,'gate')-6)},
   ch2(){g.goto(5);g.auto();g.start();const z=G.L.zones[0];g.until(z.d0+5)},
   ch3(){g.goto(9);g.auto();g.start();g.until(firstD(G.L,'chim')+2.4)},
   ladder(){g.goto(3);g.auto();g.start();g.until(G.L.ladderStart+R.WALL_GAP*5+.2);g.run(.02)},
   sleigh(){g.goto(3);g.auto();g.start();g.untilMode('finale',200);g.run(2.7)},
   win(){g.goto(3);g.auto();g.start();g.untilMode('finale',200);g.run(4.4)},
   fail(){g.goto(3);g.setInput({aim:-0.65});g.start();g.untilMode('over',200);g.run(1.2)},
   shop(){save.gems=140;save.owned.push('ginger','snowT');save.skin='ginger';g.hub();g.run(.3);g.shop()},
   eve(){g.goto(0);g.setInput({aim:0});g.start();g.run(6)}
  };
  if(S[shot])S[shot]();
  document.title='shot-ready';
 }
}
})();

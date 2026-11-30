import {THREE,$,stage,group,box,ball,cone,cylinder,ring,rod,star,glow,pine,present,chalet,bright,mat,snow,sparks,random,winterAudio,stored,persist,clamp,mix,disposeGroup,batchStatic} from '../winter.mjs';
import {levels,begin,position,prediction,launch,advance,stars,AIR_Y,GRAVITY} from './rules.mjs';

const saved=stored('chimney-post-stars-v1',[]);
const best=Array.isArray(saved)?levels.map((_,i)=>clamp(Number(saved[i])||0,0,3)):levels.map(()=>0);
const world=$('world'),modal=$('modal'), drop=$('drop');
let setup;
try{setup=stage($('canvas'),{fog:[0xbf9fd8,39,116],shadows:false});}catch{$('error').hidden=false;throw Error('WebGL 2 is unavailable');}
const {scene,renderer}=setup;
const camera=new THREE.PerspectiveCamera(47,1,.22,165);
const flakes=snow(scene,210,61,[46,14,62],.077);
const particles=sparks(scene,0xffcf84,125);
const audio=winterAudio('chimney-post-muted-v1',$('sound'),true);
const wood=mat(0xb84352,.24), brass=mat(0xefb162,.7), snowMat=mat(0xf4e9fb);
const gold=bright(0xffe69c), mint=bright(0x95f9c8), cream=bright(0xffe4c4);
const colors=[[0xb85c72,0x6059a2,0x4da4a4,0xd49a77],[0x399895,0x6b85c1,0xd28abc,0x967dcc],[0xad7365,0x879cd4,0x648ec6,0xe69295],[0xa94771,0x5b5da5,0x44a3b3,0xdd885f],[0x7266bb,0x346fa0,0x7268b3,0xa94880]];
let index=0, state, district, street=[], sled, tail, scarf, aimed, signal, signalHalo, ribbonGift, flightVisual;
let mode='ready',modalMode='ready',cameraX=0,last=0,clockAt=0,toastEnd=0,fallout=null;
const note=$('note'), hint=$('guide');
const projection=new THREE.Vector3(), v=(x,y,z)=>new THREE.Vector3(x,y,z);

function buildSled(){
  sled=group(scene);
  const rig=group(sled);
  box(rig,wood,0,.05,.08,1.52,.28,2.23);
  box(rig,0xc2685d,0,.11,.6,1.42,.38,.97);
  box(rig,0xe19a65,0,.25,-.67,1.55,.105,.63);
  ball(rig,wood,0,.13,-.92,.72,.27,.49);
  for(const side of [-1,1]){
    box(rig,brass,side*.77,.24,.13,.094,.11,1.93);
    const runner=[v(side*.62,-.18,1.08),v(side*.62,-.44,.84),v(side*.62,-.44,-.63),v(side*.62,-.24,-1.18),v(side*.62,.16,-1.29)];
    for(let i=1;i<runner.length;i++)rod(rig,brass,runner[i-1],runner[i],.067);
    rod(rig,brass,v(side*.62,-.06,.57),v(side*.62,-.4,.57),.055);
    rod(rig,brass,v(side*.62,-.06,-.44),v(side*.62,-.4,-.44),.055);
    ball(rig,gold,side*.64,.27,-.85,.103);
  }
  // 面向飞行方向的原创狐狸邮差，脸和围巾可从追拍侧面看到。
  const fox=group(rig,0,.28,-.25);
  const ochre=0xd4744a, ivory=0xffe6c7, ink=0x312643;
  ball(fox,ochre,0,.36,.08,.27,.39,.27);
  const head=group(fox,0,.76,-.06);
  head.rotation.y=-.42;
  ball(head,ochre,0,.03,0,.3,.29,.275);
  for(const q of [-1,1]){
    const ear=cone(head,ochre,q*.19,.32,.01,.107,.32,3);ear.rotation.z=q*-.26;
    const inside=cone(head,0xf4a1a1,q*.194,.304,-.05,.059,.185,3);inside.rotation.z=q*-.25;
    ball(head,ivory,q*.126,-.016,-.168,.151,.129,.141);
    ball(head,ink,q*.13,.064,-.217,.038,.058,.036);
    ball(head,0xfffaf0,q*.13+.012,.081,-.247,.012);
  }
  ball(head,ink,0,-.031,-.286,.048,.034,.036);
  ring(fox,mat(0x54bbab,.15),0,.575,.009,.235,.24).rotation.x=Math.PI/2;
  scarf=group(fox,.03,.58,.14);
  box(scarf,0x59c4ad,0,-.018,.166,.19,.075,.34).rotation.x=.17;
  box(scarf,0xf9d8a4,0,-.013,.287,.18,.076,.051).rotation.x=.17;
  tail=group(fox,.14,.25,.22);tail.rotation.x=.67;
  ball(tail,ochre,.1,.15,.08,.159,.28,.131);ball(tail,ivory,.119,.33,.084,.117,.129,.104);
  present(rig,-.35,.36,.59,.49,0x2d8f83,0xfad183).rotation.y=.38;
  present(rig,.33,.43,.68,.55,0x6558a7,0xf9cf8a).rotation.y=-.28;
}
buildSled();
aimed=group(scene);
signal=ring(aimed,mint,0,.05,0,.66,.095);signal.rotation.x=-Math.PI/2;
const inner=ring(aimed,cream,0,.035,0,.81,.033);inner.rotation.x=-Math.PI/2;
signalHalo=glow(aimed,0x9bffd3,0,.08,0,2.72,.57);
const marker=star(aimed,gold,0,.88,0,.20);
marker.rotation.y=.22;
ribbonGift=present(scene,0,0,0,.68,0xe16770,0xffdd92);ribbonGift.visible=false;
const dots=Array.from({length:5},()=>ball(scene,gold,0,0,0,.047,.049,.047));

function lamps(p,x,z){
  cylinder(p,0x526082,x,.72,z,.065,1.42);
  box(p,0xb17781,x,1.53,z,.34,.35,.34);
  box(p,bright(0xffd5a0),x,1.535,z,.265,.234,.36);
  cone(p,0xde7c86,x,1.83,z,.267,.28,4);
  glow(p,0xffb883,x,1.5,z,1.22,.52);
}
function candy(p,x,z,bend){
  const g=group(p,x,0,z);g.rotation.y=bend;
  const points=[v(0,.12,0),v(0,.65,0),v(0,1.16,0),v(.14,1.42,0),v(.37,1.48,0),v(.55,1.32,0),v(.55,1.17,0)];
  const curve=new THREE.CatmullRomCurve3(points);
  for(let j=0;j<13;j++){
    const a=curve.getPoint(j/13),b=curve.getPoint((j+1)/13);
    rod(g,j%2?0xffecdb:0xdf6477,a,b,.094);
    ball(g,j%2?0xffecdb:0xdf6477,a.x,a.y,a.z,.093);
  }
}
function neighborhoods(){
  const rule=state.level,rnd=random(rule.seed),pal=colors[index];
  const length=rule.roofs.at(-1).z+65;
  box(district,0xe1d0ea,0,-.25,-length/2+12,71,.57,length+39);
  box(district,0x9596c3,0,.071,-length/2+8,3.45,.088,length+18);
  for(let j=0;j<Math.ceil(length/5);j++){
    box(district,0xf5d8da,0,.126,-j*5,.13,.022,1.48);
  }
  const banks=group(district);
  for(let j=0;j<Math.ceil(length/9);j++){
    const z=-j*9;
    ball(banks,0xd8c9ec,-17-rnd()*6,-.94,z,14+rnd()*4,1.66,7+rnd()*4);
    ball(banks,0xddd2f0,18+rnd()*5,-.78,z-4,14+rnd()*4,1.52,7+rnd()*3);
  }
  batchStatic(banks);
  street=rule.roofs.map(roof=>{
    const p=group(district,0,0,-roof.z);
    const h=chalet(p,roof.x-roof.w*.21,.015,.27,{w:roof.w,h:roof.h,d:3.2,wall:pal[roof.i%4],roof:pal[(roof.i+1)%4],snow:0xf3e7fa,lit:false,chimney:true});
    const farSide=roof.x>0?-1:1;
    const side=roof.x+.85;
    const decor=chalet(p,farSide*(5.87+rnd()*1.15),-.12,-5.3,{w:2.55,d:2.48,h:1.86,wall:pal[(roof.i+2)%4],roof:pal[(roof.i+3)%4],snow:0xf9eaf3,twist:(rnd()-.5)*.7});
    decor.house.scale.y=.9+rnd()*.25;
    const baseX=roof.x-roof.w*.21;
    for(let j=0;j<6;j++)box(p,0xf1ccdf,baseX+.05,.099,2.1+j*.33,.32,.028,.13).rotation.y=(j%2?1:-1)*.28;
    lamps(p,baseX-roof.w*.66,2.1);
    candy(p,baseX+roof.w*.67,1.9,roof.i*.56);
    present(p,side,.25,1.93,.53,pal[(roof.i+2)%4],0xffd09a);
    const wreath=ring(p,0x4fae9e,baseX+1.0,1.5,1.969,.17,.22);wreath.rotation.y=.04;
    for(let j=0;j<6;j++){
      const q=j%2?1:-1;
      pine(p,q*(5.12+rnd()*4.3),0,-9+rnd()*8,.45+rnd()*.76,true,roof.i+j);
    }
    const meter=box(p,0xffd5ab,baseX,.16,3.16,roof.w*.85,.26,.62);
    ball(p,snowMat,baseX,.277,3.09,roof.w*.44,.07,.245);
    meter.rotation.y=.03;
    if(roof.i===0){
      for(let j=0;j<4;j++)pine(p,j%2?3.1:-3.5,0,14-j*2.45,.75+j*.16,true,j);
      for(let j=0;j<3;j++)candy(p,-2.9,16.5-j*1.2,.1);
    }
    const beacon=glow(p,0xffc378,roof.x,roof.height+.1,0,3.56,.73);
    beacon.visible=false;
    // 低矮双层岩丘为远处屋顶留出剪影。
    for(let j=0;j<3;j++){
      const x=(j%2?1:-1)*(10+rnd()*8);
      cone(p,0xb4a2cd,x,1.1,-12-rnd()*3,4.23,5.1+rnd()*4,7);
      cone(p,0xe6dcfa,x,3.12,-12-rnd()*3,2.05,2.8,7);
    }
    batchStatic(p);
    return {p,roof,h,beacon};
  });
  const floor=group(district);
  for(let j=0;j<20;j++){
    const x=(rnd()-.5)*26,z=-1-rnd()*19;
    if(Math.abs(x)>6.1)ball(floor,0xf6e6f1,x,1.3,z,.55+rnd()*.55,.8+rnd()*.5,.71);
  }
  batchStatic(floor); 
}

function say(text){
  $('toast').textContent=text;$('toast').classList.add('show');toastEnd=performance.now()+1330;
}
function resize(){
  const w=world.clientWidth,h=world.clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;camera.fov=h/w>1.67?53:48;camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
}
function loadLevel(i){
  if(district){
    for(const lane of street)lane.p.traverse(o=>{if(o.material?.emissiveIntensity>0&&o.material.roughness===.57)o.material.dispose();});
    disposeGroup(district); 
  }
  index=i;state=begin(levels[i]);district=group(scene);mode='ready';cameraX=0;
  ribbonGift.visible=false;flightVisual=null;fallout=null;particles.clear();neighborhoods();
  $('mapname').textContent=(i+1)+' / '+levels.length+' · '+state.level.name;
  $('count').textContent='0/'+state.level.count;
  $('wind').textContent=state.level.wind===0?'微风':state.level.wind>0?'顺风':'逆风';
  $('meter').style.transform='scaleX(0)';
  $('toast').classList.remove('show');
  open('ready');
}
function available(i){return i===0||best[i-1]>0;}
function open(which){
  modalMode=which;
  modal.hidden=false;$('controls').hidden=true;$('guide').hidden=true;$('levels').hidden=which!=='map';
  $('result-stars').hidden=which!=='result';$('modal-alt').hidden=which!=='result';
  if(which==='ready'){
    $('result-title').textContent='雪街在等礼物';
    $('result-sub').textContent='烟囱亮起绿圈时投出。送达 '+state.level.goal+' 份就能开启下一条航线。';
    $('modal-main').textContent='起飞';
  }else if(which==='result'){
    const n=stars(state);
    $('result-title').textContent=n?'今晚送达 '+state.delivered+' 份':'还差 '+(state.level.goal-state.delivered)+' 份';
    $('result-stars').textContent='★'.repeat(n)+'☆'.repeat(3-n);
    $('result-sub').textContent='精准 '+state.perfect+' 次 · 最长连送 '+state.bestChain+(n&&n<3?'。少漏投，争取至少 3 次精准。':'');
    $('modal-main').textContent=n&&index+1<levels.length?'下一条航线':n?'选择航线':'再飞一次';
    $('modal-alt').hidden=n===0;
  }else{
    $('result-title').textContent='选择航线';
    $('result-sub').textContent='完成一条航线，开启下一站。';
    $('modal-main').textContent='返回';
    const host=$('levels');host.replaceChildren();
    levels.forEach((level,i)=>{
      const b=document.createElement('button');
      b.className='btn';b.disabled=!available(i);b.type='button';b.textContent=level.name;
      const status=document.createElement('small');status.textContent=available(i)?'★'.repeat(best[i])+'☆'.repeat(3-best[i]):'待解锁';
      b.append(status);b.onclick=()=>{audio.start();audio.sfx.tap();loadLevel(i);};host.append(b);
    });
  }
  $('modal-main').focus({preventScroll:true});
}
function start(){
  mode='flight';modal.hidden=true;$('controls').hidden=false;clockAt=performance.now();
  audio.start();audio.sfx.go();
  drop.focus({preventScroll:true});
}
function give(){
  if(mode!=='flight'||!modal.hidden)return;
  const result=launch(state);
  if(result==='far'){say('等烟囱再近一点');audio.sfx.tap();}
  handle();
  paintCue(prediction(state));
}
drop.onclick=give;
window.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat&&!e.target.closest?.('button')&&mode==='flight'&&modal.hidden){
    e.preventDefault();give();
  }
});
$('select').onclick=()=>{audio.start();audio.sfx.tap();open('map');};
$('modal-alt').onclick=()=>{audio.sfx.tap();loadLevel(index);start();};
$('modal-main').onclick=()=>{
  audio.sfx.tap();
  if(modalMode==='ready')start();
  else if(modalMode==='map'){
    if(mode==='flight'){modal.hidden=true;$('controls').hidden=false;}
    else open(mode==='ready'?'ready':'result');
  }else if(!stars(state)){loadLevel(index);start();}
  else if(index+1<levels.length)loadLevel(index+1);
  else open('map');
};
function handle(){
  for(const event of state.events.splice(0)){
    if(event.type==='throw'){
      flightVisual={x0:sled.position.x};fallout=null;ribbonGift.visible=true;audio.sfx.grab();
    }else if(event.type==='done'){
      mode='result';
      const n=stars(state);best[index]=Math.max(best[index],n);persist('chimney-post-stars-v1',best);
      (n?audio.sfx.win:audio.sfx.fail)();open('result');
    }else{
      const mirror=street[event.roof.i], roof=event.roof;
      if(event.type==='miss'){
        audio.sfx.nope();say({short:'差一点，投早了',long:'差一点，投晚了',passed:'错过这座烟囱'}[event.reason]);
        if(event.reason!=='passed'){
          fallout={started:state.time,from:ribbonGift.position.clone()};
          particles.burst(roof.x,roof.height-.4,-roof.z,10,0xe6cadd,.65);
        }
      }else{
        ribbonGift.visible=false;fallout=null;
        mirror.h.light(true);mirror.beacon.visible=true;
        const perfect=event.type==='perfect';
        particles.burst(roof.x,roof.height,-roof.z,perfect?31:17,perfect?0xffe0a5:0x9dffc2);
        (perfect?audio.sfx.gift:audio.sfx.coupon)();
        if(event.chain>=3)audio.sfx.star(Math.min(2,event.chain-3));
        say((perfect?'正中烟囱！':'礼物送到')+(event.chain>1?' · 连送 '+event.chain:''));
      }
      $('count').textContent=state.delivered+'/'+state.level.count;
      $('meter').style.transform='scaleX('+state.index/state.level.count+')';
    }
  }
}
function paintCue(next){
  const ready=Boolean(next&&!state.flight&&next.grade!=='miss'&&mode==='flight'&&modal.hidden);
  if(ready&&!drop.classList.contains('good'))audio.sfx.tick(false);
  drop.classList.toggle('good',ready);
  drop.classList.toggle('perfect',ready&&next.grade==='perfect');
  drop.disabled=Boolean(state.flight)||!next;
  const label=state.flight?'礼物在路上':'投礼物';
  if(drop.textContent!==label)drop.textContent=label;
  const guidance=ready?'现在投！':state.flight?'瞄准下一座烟囱':next?'绿圈亮起时投':'即将抵达';
  if(note.textContent!==guidance)note.textContent=guidance;
}
function drawAim(next,now){
  const visible=next&&mode==='flight'&&modal.hidden&&!state.flight&&next.error>-10;
  aimed.visible=Boolean(visible);
  const ready=visible&&next.grade!=='miss';
  dots.forEach((dot,i)=>{
    dot.visible=Boolean(visible&&Math.abs(next.error)<5.6);
    if(dot.visible){
      const time=next.duration*(i+1)/7;
      dot.position.set(next.roof.x,AIR_Y-GRAVITY*time*time/2,-(position(state)+next.velocity*time));
    }
  });
  if(!visible){hint.hidden=true;return;}
  aimed.position.set(next.roof.x,next.roof.height,-next.roof.z);
  signal.material=next.grade==='perfect'?gold:ready?mint:cream;
  signalHalo.material.color.setHex(ready?0x8dffbd:0xffcaac);
  const pulse=ready?1+Math.sin(now*.011)*.11:1;
  signal.scale.setScalar(.66*pulse);
  signalHalo.material.opacity=ready?.75:.3;
  marker.position.y=.73+Math.sin(now*.008)*.13;
  if(index===0&&state.index===0){
    projection.set(next.roof.x,next.roof.height+.9,-next.roof.z).project(camera);
    if(Math.abs(projection.x)<.87&&Math.abs(projection.y)<.64){
      hint.hidden=false;
      const text=ready?'现在投':'等绿圈';
      if(hint.textContent!==text)hint.textContent=text;
      hint.style.left=(projection.x+1)*world.clientWidth/2+'px';
      hint.style.top=(1-projection.y)*world.clientHeight/2+'px';
      return;
    }
  }
  hint.hidden=true;
}
function tick(now){
  const dt=Math.min(.11,(now-(last||now))/1000);last=now;
  const travel=position(state), next=prediction(state),t=now/1000;
  const aimX=next?.roof.x??0;
  cameraX=mix(cameraX,aimX,Math.min(1,dt*3.15));
  sled.position.set(cameraX,AIR_Y-.35+Math.sin(t*3.7)*.092,-travel+.08);
  sled.rotation.set(Math.sin(t*2.5)*.038,clamp((cameraX-aimX)*.18,-.28,.28),Math.sin(t*3.1)*.037);
  tail.rotation.z=Math.sin(t*4.1)*.22;scarf.rotation.x=Math.sin(t*8)*.16;
  camera.position.set(cameraX*.79+2.12,10.75,-travel+11.75);
  camera.lookAt(cameraX*.64,3.7,-travel-9.2);
  camera.updateMatrixWorld();
  street.forEach(sec=>{sec.p.visible=sec.roof.z-travel<67&&sec.roof.z-travel>-24;});
  if(state.flight&&flightVisual){
    const f=state.flight,time=clamp(state.time-f.t0,0,f.duration),ratio=time/f.duration;
    ribbonGift.position.set(mix(flightVisual.x0,f.roof.x,ratio),AIR_Y-GRAVITY*time*time/2,-(f.z0+f.velocity*time));
    ribbonGift.rotation.set(time*2.1,time*3.15,time*1.2);
  }else if(fallout){
    const elapsed=state.time-fallout.started;
    ribbonGift.position.copy(fallout.from);
    ribbonGift.position.y=Math.max(.2,fallout.from.y-elapsed*6);
    ribbonGift.position.z-=elapsed*2.8;
    ribbonGift.rotation.x+=dt*2.5;
    if(elapsed>.54){fallout=null;ribbonGift.visible=false;}
  }
  drawAim(next,now);
  flakes(t,-travel-13);
  particles.step(dt);
  if(toastEnd&&now>toastEnd){$('toast').classList.remove('show');toastEnd=0;}
  renderer.render(scene,camera);
  requestAnimationFrame(tick);
}
new ResizeObserver(resize).observe(world);
loadLevel(0);resize();
// Timing follows a real clock even if the 3D view renders fewer frames.
setInterval(()=>{
  const now=performance.now(),dt=Math.min(.22,(now-(clockAt||now))/1000);
  clockAt=now;
  if(mode==='flight'&&modal.hidden&&!document.hidden){
    advance(state,dt);
    handle();
    paintCue(prediction(state));
  }
},26);
requestAnimationFrame(tick);

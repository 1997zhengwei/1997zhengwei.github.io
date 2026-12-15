import {charge,standings} from './league.mjs'
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
// Each course: a winding road (two sine bends), obstacle script, theme index for the scenery.
// c=cones  j=traffic jam  w=road works wall  g=broken bridge  b=height bar  p=boost pad  f=split gate (o.x is the low lane)
export const courses=[
 {name:'滨海公路',length:1560,pattern:'pcfwsjpbfgcwsjpfbcg',curve:[16,.0105,7,.027]},
 {name:'落日山道',length:1700,pattern:'jpfwscgbfpjcgfswjbpfg',curve:[22,.0118,9,.03]},
 {name:'霓虹夜城',length:1840,pattern:'cfjpsbwfgjpcfbgswjfpbjg',curve:[25,.0128,10,.033]},
 {name:'极光雪岭',length:1940,pattern:'ipfjsiwbgfcipsbwijfg',curve:[20,.014,11,.029]},
 {name:'糖果球场',length:2010,pattern:'psjcfsbwpjsgfcsbjpswfg',curve:[18,.013,9,.032]},
 {name:'熔岩峡谷',length:2120,pattern:'pfvscjgbvfwsbpgjvfsvfcg',curve:[21,.014,9,.034]}]
export const legs=['板鞋腿','弹簧腿','鸭蹼腿','火箭腿','肌肉腿','机械腿']
export const perks=['轮胎抓地','腾空时间','落水恢复','落地喷射','抗挤能力','长腿速度']
export const prices=[0,26,54,92,140,205]
export const levels=[0,0,42,108]
export const benefit=(id,lv)=>['+'+lv*6+'%','+'+(lv*.06).toFixed(2)+'s','快 '+lv*22+'%','+'+(lv*.4).toFixed(1)+'s','+'+lv*23+'%','+'+lv*4+'%'][id]
export const heights=[3.4,4.1,4.9,6.1,7,8]
export const lowGate=(o,x)=>o?.type==='b'||(o?.type==='f'&&x*Math.sign(o.x)>0)
export function launchZone(c){
 // Integrate the same exponential speed response as step(), with a margin for both banks.
 const duration=.95+(c.skin===1?.06*c.lv:0),target=33,k=c.v>target?3.2:1.5
 const dist=t=>t*target+(c.v-target)*(1-Math.exp(-k*t))/k
 return {near:Math.max(8,dist(duration*.32)),far:Math.max(12,dist(duration*.71))}
}
export const reward=c=>c.stars+(c.place===1?7:c.place<=3?5:c.place<=5?3:2)

export const names=['你','桃子','闪电','阿布','饼干','火苗','柚子','虎仔']
export const ROAD=6.4
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
export const X=(m,s)=>{const [a,f,b,g]=courses[m].curve;return a*Math.sin(s*f)+b*Math.sin(s*g)}
// Signed bend: positive turns toward +x, so the slide pushes toward -x.
export const K=(m,s)=>{const [a,f,b,g]=courses[m].curve;return -(a*f*f*Math.sin(s*f)+b*g*g*Math.sin(s*g))}
const LANES=[-4.4,0,4.4]
export function start(level=0,seed=7,skin=0,lv=1,ko=false,train=[0,0,0]){
 const map=courses[level],rand=rng(seed)
 const n=map.pattern.length,tests=[],stars=[]
 let blue=rand()<.5?-1:1
 ;[...map.pattern].forEach((type,i)=>{
  const s=Math.round(120+(map.length-250)*i/(n-1)),o={type,s,x:0,block:[]}
  const lane=Math.floor(rand()*3)
  if(type==='c'){for(let k=0;k<3;k++)if(k!==lane)o.block.push({x:LANES[k]+(rand()-.5)*.8,w:1.25});o.x=LANES[lane]}
  if(type==='j'){o.gap=rand()<.7?lane:-1;LANES.forEach((x,k)=>{if(k!==o.gap)o.block.push({x,w:1.3})});o.x=o.gap<0?LANES[1]:LANES[lane]}
  if('siv'.includes(type))o.x=3.6*(rand()<.5?-1:1)
  if(type==='p')o.x=4.15*(rand()<.5?-1:1)
  if(type==='f'){o.x=blue*4.25;blue=-blue}
  if(type==='g')o.s=Math.round(s/4)*4
  if(type==='w'||type==='g'||type==='b')o.x=LANES[lane]
  tests.push(o)
  stars.push({s:o.s-(type==='p'?24:19),x:type==='f'?-o.x:o.x,got:false,pad:type==='p',idx:i})
 })
 const runners=names.map((name,id)=>{
  const x=[0,-3,3,0,-4.6,4.6,-2.2,2.2][id]
  return {name,id,s:[0,9,9,9,4.5,4.5,0,0][id]-14,x,tx:x,v:0,height:0,air:0,power:0,up:0,fall:0,boost:0,draft:0,scrape:0,cd:0,
   train,energy:86,kick:0,kicks:0,hits:0,goals:0,ice:0,lava:0,hit:0,out:false,phase:id,idx:0,clean:0,stars:0,perfect:0,hops:0,place:[6,1,2,3,4,5,7,8][id],skin:id===0?skin:id%6,lv:id?1:lv,evo:0,peak:0,growth:0,spin:0,duration:.95,wheel:0,
   skill:.62+rand()*.22+Math.min(level,3)*.026,speed:28.4+rand()*1.6+Math.min(level,3)*.36,plan:-1,done:false,clock:0,press:false}
 })
 // Two front-runners take clean lines and use boost pads. Every racer obeys the same gates.
 for(const id of [2,5]){
  const c=runners[id]
  c.skill=Math.max(c.skill,(id===2?.79:.765)+.02*Math.min(4,level)+(ko?.02:0))
  c.speed+=.75+.15*Math.min(4,level)
  c.pro=true
 }
 return {level,map,ko,left:8,nextCut:map.length/7,tests,stars,runners,p:runners[0],signals:[],rand,t:-3.2,over:false}
}
function fire(r,c,text,kind){if(c===r.p)r.signals.push({text,kind})}
const hits=(o,x)=>o.block.some(b=>Math.abs(b.x-x)<b.w+.85)
export function ai(r,c){
 const o=r.tests[c.idx]
 if(!o)return {hold:false,x:c.line??0}
 const d=o.s-c.s
 if(c.plan!==c.idx){
  c.plan=c.idx;c.miss=r.rand()>c.skill;c.lead=11+r.rand()*12
  c.line=o.type==='c'?o.x+(r.rand()-.5)*1.4:o.type==='j'&&o.gap>=0&&r.rand()<.55?o.x:o.type==='p'&&r.rand()<.6?o.x:clamp(c.x+(r.rand()-.5)*5,-5,5)
  c.thru=o.type==='j'&&Math.abs(c.line-o.x)<.8&&o.gap>=0
  if(o.type==='f'){
   c.high=r.rand()<.54
   c.line=c.miss&&r.rand()<.55?0:c.high?-o.x:o.x
  }
  if(o.type==='i'&&!c.miss||c.pro&&'ps'.includes(o.type))c.line=o.x
  if(c.miss&&o.type==='c')c.line=o.block[0]?.x??0
 }
 let hold=false
 if(o.type==='f')hold=c.high&&d<(c.miss?6:26)
 if(o.type==='v'||o.type==='w'||o.type==='j'&&!c.thru)hold=c.miss?d<4:d<c.lead+6
 if(o.type==='g')hold=d<46&&d>(c.miss?1:c.lead*.41+7)
 if(o.type==='b')hold=c.miss&&d<16
 return {hold,x:c.line}
}
export function step(r,dt,input){
 if(r.over)return
 dt=clamp(dt,0,.05)
 r.t+=dt
 if(r.t<0)return
 const lv=r.level
 for(const c of r.runners){
  if(c.done||c.out)continue
  const o=r.tests[c.idx],d=o?o.s-c.s:999,me=c===r.p
  const cmd=me?input:ai(r,c)
  for(const k of ['boost','fall','cd','scrape','draft','dunk','spin','kick','hit','glide','impact'])c[k]=Math.max(0,(c[k]||0)-dt)
  if(me&&!c.fall)charge(c,(r.t<2?8:3.6+(c.draft?6:0)+(c.height>.6?2:0))*dt)
  c.growth+=(heights[c.evo]-3.4-c.growth)*(1-Math.exp(-dt*6))
  if(c.air>0){
   c.air=Math.max(0,c.air-dt)
   if(!c.air&&c.skin===3&&!c.fall)c.boost=Math.max(c.boost,.4*c.lv)
  }
  if(c.dunkTo&&!c.dunk){c.s=c.dunkTo;c.dunkTo=0}
  if(!c.fall&&!c.air&&c.press&&!cmd.hold){
   if((lowGate(o,c.x)||o?.type==='f'&&Math.abs(c.x)<2.05)&&d<=76){c.tuck=d;c.height=Math.min(c.height,.2);fire(r,c,'收腿！','tuck')}
   else if(c.height>.31){c.air=c.duration=.95+(c.skin===1?.06*c.lv:0);c.power=c.height;c.hops++;c.takeoff=o?.type==='g'?d:0
    const zone=launchZone(c);c.green=d>=zone.near&&d<=zone.far&&c.power>.6
    fire(r,c,'起跳','jump')}
  }
  c.press=cmd.hold
  c.height=clamp(c.height+dt*(cmd.hold&&!c.fall&&!c.air?1.9:-4.6),0,1)
  c.up=c.air>0?(1.1+2.3*c.power)*4*c.air*(c.duration-c.air)/(c.duration*c.duration):0
  const wheels=c.height<.3&&!c.air
  // steering, with the bend sliding the car outward
  c.tx=clamp(cmd.x,-ROAD-.4,ROAD+.4)
  const slide=wheels?-K(lv,c.s)*c.v*c.v*.2:0
  c.x+=(clamp((c.tx-c.x)*(wheels?4.2*(c.skin===0?1+.06*c.lv:1):3.65),-12,12)+slide)*dt*(c.fall?.2:1)
  if(Math.abs(c.x)>ROAD){c.x=Math.sign(c.x)*ROAD;if(wheels&&c.v>14){if(!c.scrape)fire(r,c,'蹭到护栏','scrape');c.scrape=.3}}
  const rubber=me?0:clamp((r.p.s-c.s)*.048,-2.2,3.8)
  let target=c.fall?6:c.air?29+4*c.power:wheels?(me?31:c.speed)+rubber+(c.boost?9:0)+(c.draft?3.5:0)+(c.glide?4:0):15+(7+c.growth*3.1)*c.height*(c.skin===5?1+.04*c.lv:1)+(c.boost?5:0)+rubber*.5
  if(c.scrape)target*=.72
  c.v+=(target-c.v)*(1-Math.exp(-dt*(c.fall?8:target>c.v?1.5:3.2)))
  c.phase+=c.v*dt/(.75+c.height*(.6+c.growth*.15))
  c.wheel+=c.v*dt/.42
  c.s+=c.v*dt
  const st=r.stars[c.idx]
  if(st&&st.s<=c.s&&st.s>c.s-c.v*dt&&Math.abs(st.x-c.x)<1.78){
   if(me&&!st.got){st.got=true;c.stars++;charge(c,8);fire(r,c,'','star')}
   if(st.pad&&wheels){c.pad=c.idx;c.boost=Math.max(c.boost,.85);fire(r,c,'连踩蓝带！','star')}
  }
  if(o&&c.s>=o.s){
   const up=c.up,h=c.air?0:c.height
   let ok=true,msg='',kind='ok',gain=0
   if(o.type==='s'&&(me?o.shot:Math.abs(o.x-c.x)<2.35&&!c.miss)){gain=1.12;kind='star'}
   if(o.type==='i'){
    if(wheels&&Math.abs(c.x-o.x)<2.14){c.glide=1.6;c.ice++;gain=1.45;msg='冰上滑行！';kind='star'}
   }
   if(o.type==='v'){
    ok=h>.68||up>1.7
    if(ok){c.lava++;gain=1.18;msg='跨过岩浆！';kind='leap'}else msg='烫脚啦！'
   }
   if(o.type==='c'){const hit=hits(o,c.x);ok=!hit||h>.3||up>.65;gain=!hit&&wheels?1:0;msg=gain?'精准穿锥！':ok?'':'撞飞路锥！'}
   if(o.type==='j'){const hit=hits(o,c.x);ok=!hit||h>.42||up>.9;if(ok&&hit){msg='跨过堵车！';gain=h>.85||up>2?1:.7;kind='leap'}else if(ok){msg='钻缝超车！';gain=1.3;kind='star'}else msg='追尾啦！'}
   if(o.type==='w'){ok=h>.55||up>1.2;if(ok){msg=h>.9||up>2.4?'完美跨栏！':'跨过路障！';gain=h>.9||up>2.4?1.1:.4;kind='leap'}else msg='腿太短了！'}
   if(o.type==='g'){ok=up>1&&c.takeoff>=5&&c.air*c.v>3.8;if(ok){msg=c.green?'完美飞越！':'飞越断桥！';gain=c.green?1.3:.6;kind='leap'}else msg='掉进河里！'}
   if(o.type==='b'){ok=!c.air&&c.height<.29;if(ok){const tight=c.tuck!=null&&c.tuck<13;msg=tight?'极限收腿！':'';gain=tight?1.2:0;kind='star'}else msg='撞到限高杆！'}
   if(o.type==='p'){if(wheels&&Math.abs(c.x-o.x)<1.9){const chain=c.pad===c.idx;msg=chain?'双重喷射！':'加速带！';gain=chain?1.85:1.05;kind='star'}}
   if(o.type==='f'){
    if(Math.abs(c.x)<2.05){ok=false;msg='撞墩了 · 要选边！'}
    else if(lowGate(o,c.x)){ok=wheels&&h<.28;msg=ok?'蓝门冲刺！':'撞上蓝门！';gain=1.95;kind='star'}
    else {ok=h>.57||up>1.4;msg=ok?'绿门 · 进化 +2':'绿门要长腿！';gain=1.08;kind='leap'}
   }
   c.tuck=null
   if(ok){
    if(!'pis'.includes(o.type)||gain)c.clean++
    if(gain>=1){
     c.perfect++;if(me)charge(c,13)
     const old=c.evo,green=o.type==='f'&&!lowGate(o,c.x)
     c.evo=Math.min(5,old+(green?2:1));c.peak=Math.max(c.peak,c.evo)
     if(old<5&&c.evo===5){msg='超进化 · 8 米巨腿！';kind='evolve'}
     else if(old<3&&c.evo>=3){msg='进化 · 超长腿！';kind='evolve'}
     else if(green&&old>=4)msg='飞跨绿门！'
    }
    if(gain)c.boost=Math.max(c.boost,gain)
    if(msg)fire(r,c,msg,kind)
   }else{
    const bar=lowGate(o,c.x)&& (o.type==='b'||Math.abs(c.x)>=2.05)
    c.evo=bar?0:Math.max(0,c.evo-1)
    c.legFall=!bar&&(c.height>.3||c.air>0)
    if(bar){c.spin=1.05;msg='撞限高 · 腿缩回去啦！'}
    c.fall=1.05
    if(o.type==='g'){c.dunk=c.fall=1.05*(c.skin===2?1-.22*c.lv:1);c.dunkTime=c.dunk;c.dunkTo=o.s+6;c.legFall=false}
    if(me&&'jwc'.includes(o.type))o.smashed=r.t
    c.glide=c.boost=c.air=c.up=c.height=c.draft=0;c.v=Math.min(c.v,5);fire(r,c,msg,'oops')
   }
   c.idx++
  }
  if(c.s>=r.map.length){c.done=true;c.clock=r.t-(c.s-r.map.length)/c.v}
 }
 const pack=r.runners
 for(let i=0;i<8;i++)for(let j=i+1;j<8;j++){
  const a=pack[i],b=pack[j]
  if(a.out||b.out||a.done||b.done||a.fall||b.fall)continue
  const ds=a.s-b.s,dx=a.x-b.x
  const lead=ds>0?a:b,back=lead===a?b:a
  // slipstream: tucked behind someone on wheels
  if(Math.abs(ds)>3&&Math.abs(ds)<15&&Math.abs(dx)<1.7&&back.height<.3&&!back.air){if(!back.draft)fire(r,back,'','draft');back.draft=.25}
  if(Math.abs(ds)>2.6||Math.abs(dx)>2.1)continue
  const ta=a.height>.42||a.up>1,tb=b.height>.42||b.up>1
  if(ta!==tb){const tall=ta?a:b;if(!tall.cd&&tall===lead){tall.cd=1.2;tall.boost=Math.max(tall.boost,.5);fire(r,tall,'从头顶跨过！','leap')}continue}
  const dir=Math.sign(dx)||1,push=Math.min(.18,(2.12-Math.abs(dx))*.5)
  a.x=clamp(a.x+dir*push*(a.skin===4?1-a.lv*.23:1),-ROAD,ROAD);b.x=clamp(b.x-dir*push*(b.skin===4?1-b.lv*.23:1),-ROAD,ROAD)
  if(Math.abs(dx)<1.75&&back.v>lead.v&&!back.cd){back.v*=.88+(back.skin===4?.028*back.lv:0);back.cd=.55;lead.v+=.8;fire(r,back,'','bump');fire(r,lead,'','bump')}
 }
 standings(r)
}

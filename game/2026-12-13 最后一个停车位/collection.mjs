import {stages,tune,remaining,cap,fleet} from './upgrade.mjs'
import {drive,earn} from './fleet.mjs'
export function garage(r,store){
 const $=id=>document.getElementById(id)
 const labels=['校巴','汉堡','摩卡','蓝鲨','巡逻','甜筒','青蛙','货斗','出租','音响','花花','礼物','寿司','夜魔','小鸭','冲浪']
 let preview=r.car,page=false,inspect=0,skin=r.skin
 const name=(i,n)=>!i&&n===1?'小破车':fleet[i].name
 const xp=()=>r.xp[r.car]
 function show(car=r.car,road=r.xp[0]<cap,index){
  preview=(car+fleet.length)%fleet.length
  page=road
  if(arguments.length<2)skin=r.skin
  const item=fleet[preview],points=r.xp[preview],owned=points!=null
  const level=tune(points,preview).level
  inspect=((index??(level-1))+stages.length)%stages.length
  const v=tune(stages[inspect].at,preview),active=tune(xp(),r.car)
  const count=r.xp.filter(n=>n!=null).length
  const open=r.xp[0]===cap,short=item.price-r.wallet
  $('choose').hidden=road;$('shelf').hidden=road;$('route').hidden=!road
  $('switch').textContent=road?'选购车辆 · '+count+'/16':'预览升级'
  $('garageBtn').textContent=(open&&count<16?'车行':'车库')+'　♫ '+r.wallet
  $('wheels').textContent='Lv.'+active.level+' '+name(r.car,active.level)
  $('goal').textContent=remaining(xp())?'再吃 '+remaining(xp())+' 个音符升级':count<16?'已满级 · 去车行选新车':'已满级 · 去车库换车'
  $('wallet').textContent='余额　♫ '+r.wallet
  $('prev').setAttribute('aria-label',road?'上一级':'上一辆')
  $('next').setAttribute('aria-label',road?'下一级':'下一辆')
  $('classicSkin').hidden=!!preview||!r.legacy||road
  $('classicSkin').textContent='黄车外观 · '+(skin?fleet[skin].name:'原装')+' ›'
  $('skill').textContent=preview?v.skill:'均衡型 · 挤车与冲刺兼备'
  if(road){
   $('carNo').textContent=item.name+'  /  Lv.'+v.level+'  '+(!owned||v.level>level?'预览':level===v.level?'当前':'已达成')
   $('name').textContent=v.title
   $('bank').textContent=!owned?'购入从 Lv.1 开始 · 每辆车独立升级':points===cap?'已满级 · 继续收集音符买新车':'成长 ♫ '+points+'　·　还差 '+(v.at>points?v.at-points:remaining(points))+' 升到 Lv.'+(v.at>points?v.level:level+1)
   $('perks').textContent=v.detail
   $('levels').replaceChildren(...stages.map((s,i)=>{
    const b=document.createElement('button')
    b.innerHTML='<b>Lv.'+s.level+'</b><small>♫ '+s.at+'</small>'
    b.classList.toggle('active',i===inspect);b.classList.toggle('owned',owned&&s.at<=points)
    b.setAttribute('aria-label',tune(s.at,preview).title+' '+s.at+' 音符')
    b.onclick=()=>show(preview,true,i)
    return b
   }))
   $('hint').textContent=open?'音符存进钱包，同时升级正在开的车':'黄车满级后可买新车 · 升级不扣音符'
   return
  }
  $('choose').disabled=!owned&&(!open||short>0)
  $('choose').textContent=owned?(preview===r.car&&(preview||skin===r.skin)?'就开这辆':'换这辆'):!open?'黄车满级开放 · 还差 '+(cap-r.xp[0])+' ♫':short>0?'还差 '+short+' 个音符':'♫ '+item.price+'　购买并驾驶'
  $('carNo').textContent='NO. '+String(preview+1).padStart(2,'0')+'　/　'+(owned?(preview===r.car?'驾驶中':'已拥有'):'新车')
  $('name').textContent=name(preview,level)
  $('bank').textContent=owned?'Lv.'+level+'　·　'+(remaining(points)?'再吃 '+remaining(points)+' ♫ 升级':'已满级'):'售价 ♫ '+item.price+'　·　从 Lv.1 开始'
  $('shelf').replaceChildren(...fleet.map(({price,name},i)=>{
   const btn=document.createElement('button'),got=r.xp[i]!=null
   const label=got?'Lv.'+tune(r.xp[i]).level:'♫'+price
   btn.innerHTML='<b>'+labels[i]+'</b><small>'+label+'</small>'
   btn.setAttribute('aria-label',name+' '+label)
   btn.className=(i===preview?'focus ':'')+(got?'owned':open&&price<=r.wallet?'available':'locked')
   btn.onclick=()=>show(i,false)
   return btn
  }))
 }
 function commit(){
  const purchase=r.xp[preview]===null
  if(page||!drive(r,preview))return false
  if(!preview)r.skin=skin
  store();return purchase?'bought':'chosen'
 }
 function pickup(gain){earn(r,gain);store()}
 $('switch').onclick=()=>show(preview,!page)
 $('classicSkin').onclick=()=>{skin=(skin+1)%(r.legacy+1);show(0,false)}
 $('prev').onclick=()=>page?show(preview,true,inspect-1):show(preview-1,false)
 $('next').onclick=()=>page?show(preview,true,inspect+1):show(preview+1,false)
 show()
 return {show,commit,pickup,get xp(){return xp()},get model(){return r.car||r.skin},
  get car(){return preview||skin},get level(){return inspect+1},get name(){return name(r.car,tune(xp()).level)}}
}

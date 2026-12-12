import {cast,labels,durations} from './battle.mjs'
const drawings={
 bag:'<path fill="#a369fb" d="M10 20H54L58 56H6Z"/><path d="M22 21v-6a10 10 0 0120 0v6" stroke="#ffd635" stroke-width="6" fill="none"/><path d="M26 32a7 6 0 1110 6q-4 2-4 6m0 6v.2" fill="none" stroke="#ffef89" stroke-width="5"/>',
 banana:'<path fill="#ffe139" d="M28 27L25 9l8-2 4 20q7 15 21 11Q49 52 35 41L26 58q-7-5-2-19Q12 52 4 43q17 0 24-16Z"/><path d="M28 30Q15 23 10 31q6-14 22-8 14-10 21 3-11-3-19 6" fill="#fff4bd"/><path d="M25 9l8-2" stroke-width="5"/>',
 magnet:'<g transform="rotate(28 32 32)"><path fill="#fd463c" d="M9 9h14v25a9 9 0 0018 0V9h14v25a23 23 0 01-46 0Z"/><path fill="#fbfffc" d="M9 9h14v12H9ZM41 9h14v12H41Z"/><path fill="none" stroke="#ffa29a" d="M14 26v9q0 10 10 15"/></g>',
 giant:'<path d="M4 17h9l5 28h33l7-23H16" fill="#fb5443"/><path d="M24 37h24" stroke="#ffbf22"/><path d="M33 33V17h-9L38 3l14 14h-9v16Z" fill="#ffeb65"/><g fill="#fafaff"><circle cx="24" cy="53" r="6"/><circle cx="46" cy="53" r="6"/></g>',
 paper:'<path fill="#e1eeff" d="M18 10q-11 0-11 11v22q0 11 15 11h30l6-35Z"/><path fill="white" d="M11 11L40 7q15-2 16 16l2 16q-9 0-11-6l-2-11q-3-11-13-4L19 24Z"/><ellipse cx="20" cy="32" rx="16" ry="22" fill="#fff"/><ellipse cx="19" cy="32" rx="7" ry="10" fill="#a37b62"/><path d="M35 26q2 21 5 22t21-2l-2 10H35l-2-8Z" fill="#fff"/>',
 cola:'<g transform="rotate(23 32 32)"><path d="M25 10h14v9q9 10 8 17l-2 18H19l-2-18q0-7 8-17Z" fill="#663232"/><path fill="#ff352d" d="M16 30h32v17H16ZM24 4h16v7H24Z"/><path d="M22 41q6-7 11-4t10-3" stroke="white" fill="none"/><path d="M22 56l1 5m9-5v6m10-6-1 5" stroke="#ffefaf"/></g>'
}
export function icon(k){
 return '<svg viewBox="0 0 64 64" stroke="#302449" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+drawings[k]+'</svg>'
}
const action={banana:'后放香蕉',cola:'可乐喷射',magnet:'吸金券',giant:'变大挤车',paper:'缠住前车'}
export function itemHUD($){
 const btn=$('power'),bar=$('effects')
 const timers={}
 for(const [k,v] of Object.entries(durations)){
  const b=document.createElement('b');bar.append(b)
  b.innerHTML=icon(k==='wrap'?'paper':k)+'<span></span>';timers[k]={b,v}
 }
 let old='',pending=null
 function show(p){
  const k=p.held||'bag'
  const active=!(p.launch||p.done)
  btn.hidden=bar.hidden=!active
  if(old!==k){
   old=k;btn.innerHTML=icon(k)+'<span>'+(action[k]||'道具')+'</span>'
   btn.classList.toggle('ready',!!p.held)
   btn.setAttribute('aria-label',p.held?'使用'+labels[k]:'撞紫色购物袋获取道具')
   if(p.held)btn.animate([{transform:'scale(.63) rotate(-13deg)'},{transform:'scale(1.14) rotate(5deg)'},{transform:'none'}],300)
  }
  for(const [name,{b,v}] of Object.entries(timers)){
   b.hidden=p[name]<=0
   if(!b.hidden){
    b.style.setProperty('--left',(100*p[name]/v)+'%')
    b.lastChild.textContent=p[name].toFixed(1)
   }
  }
  const roll=p.rolls.find(r=>r.to===p)
  const trap=p.peels.find(x=>x.life>0&&x.owner!==p&&x.side*p.side>=0&&x.s>p.s&&x.s-p.s<31&&Math.abs(p.d-x.d)<2.55&&!p.giant&&!p.immune)
  const warning=roll?'卷纸来袭！快横移':trap?'香蕉皮！往旁边躲':''
  $('incoming').hidden=!warning||!active
  if(warning&&active){
   $('incoming').textContent=warning
   $('pop').hidden=$('delta').hidden=true
   if(pending!==warning)$('incoming').animate([{transform:'scale(.76)'},{transform:'scale(1.08)'},{transform:'none'}],210)
  }
  pending=warning
 }
 function activate(p){
  if(!p.held||p.launch||p.done||p.intro)return false
  const fired=cast(p)
  if(fired)show(p)
  return fired
 }
 return {show,activate}
}

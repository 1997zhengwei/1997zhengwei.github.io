import {levels,chapters,number,grade,stars,goldTarget} from './levels.mjs'
import {palettes} from './colors.mjs'
import {circuit,prefer} from './rules.mjs'
import {preparePrint} from './poster.mjs'
const $=s=>document.getElementById(s)
// Five bounded channels per sample. Keep all 1,081 wheel samples per edition.
export function pack(r,log){
 let bytes=''
 for(const q of log)bytes+=String.fromCharCode(...[(q.offset+1.1)/2.2,(q.slide+1)/2,q.blend,q.wet,q.gold].map(v=>Math.max(0,Math.min(255,Math.round(v*255)))))
 return {time:r.time,theme:r.theme,art:r.art,rank:r.rank,perfect:r.perfect,marks:r.marks.map(m=>({s:Math.round(m.s*100)/100,grade:m.grade})),trace:btoa(bytes)}
}
export function unpack(r){
 const s=atob(r.trace),out=[]
 for(let i=0;i<s.length;i+=5){
  const at=k=>s.charCodeAt(i+k)/255
  out.push({offset:2.2*at(0)-1.1,slide:at(1)*2-1,blend:at(2),wet:at(3),gold:at(4)})
 }
 return out
}
export const top=items=>Object.values(items||{}).reduce((best,r)=>prefer(r,best)?r:best,null)
const thumbs=new WeakMap()
const queue=[]
function schedule(fn){
 queue.push(fn)
 if(queue.length===1)requestAnimationFrame(function renderOne(){
  queue[0]()
  queue.shift()
  if(queue.length)requestAnimationFrame(renderOne)
 })
}
function thumbnail(target,id,r){
 if(!target.isConnected||$('shelf').hidden)return
 if(!thumbs.has(r)){
  const cv=document.createElement('canvas');cv.width=cv.height=196
  const art=preparePrint(circuit(id),r,unpack(r))
  cv.getContext('2d').drawImage(art.show(1),0,0,196,196)
  thumbs.set(r,cv)
 }
 target.getContext('2d').drawImage(thumbs.get(r),0,0)
}
export function library(data,chapter,browse,onChoose,onOpen){
 const rows=$('rows'),tabs=$('tabs')
 $('shelfTitle').textContent=browse?'我的画廊':'选择赛道'
 $('scoreSum').textContent='★ '+levels.reduce((sum,l)=>sum+stars(top(data.records[l.id])),0)+' / 48'
 tabs.replaceChildren();rows.replaceChildren()
 $('shelf').dataset.browse=browse
 const jump=n=>library(data,n,browse,onChoose,onOpen)
 chapters.forEach((title,i)=>{
  const btn=document.createElement('button');btn.textContent=title
  btn.setAttribute('aria-pressed',String(i===chapter));btn.onclick=()=>jump(i)
  tabs.append(btn)
 })
 for(let i=chapter*4;i<chapter*4+4;i++){
  const l=levels[i],items=data.records[i]||{},best=top(items)
  const row=document.createElement('div'),btn=document.createElement('button')
  row.style.setProperty('--sky',l.sky[0]);row.style.setProperty('--glow',l.sky[3])
  btn.className='station';btn.dataset.id=i
  if(!browse){
   btn.innerHTML='<b>'+number(i)+'</b><span>'+l.name+'<small>'+l.count+' 弯 · '+(best?l.answer:'未揭晓')+'</small></span><em>'+grade(best)+'</em> ›'
   btn.onclick=()=>onChoose(i)
  }else{
   const title=document.createElement('span'),art=document.createElement('canvas'),strip=document.createElement('div')
   art.width=art.height=196;strip.className='variants'
   btn.append(art,title)
   if(best){
    let picked=best
    const choose=r=>{
     picked=r
     title.textContent=l.answer+'  '+grade(r)

     schedule(()=>{if(picked===r)thumbnail(art,i,r)})
    }
    const list=Object.values(items)
    const draw=()=>{
     strip.replaceChildren()
     const n=list.indexOf(picked)
     for(let dir of [-1,1]){
      const arrow=document.createElement('button')
      arrow.textContent=dir<0?'‹':'›';arrow.disabled=list.length===1
      arrow.setAttribute('aria-label',dir<0?'上一幅':'下一幅')
      arrow.onclick=()=>{choose(list[(n+list.length+dir)%list.length]);draw()}
      strip.append(arrow)
     }
     const label=document.createElement('small');label.textContent=palettes[picked.theme][0]+' '+(n+1)+'/'+list.length
     strip.insertBefore(label,strip.lastChild)
    }
    choose(best);draw()
    btn.onclick=()=>onOpen(i,picked)
   }else{
    btn.innerHTML='<b>?</b><span>'+number(i)+' '+l.name+' ›</span>'
    btn.onclick=()=>onChoose(i)
    strip.textContent='完赛揭晓'
   }
   row.append(strip)
  }
  row.prepend(btn);rows.append(row)
 }
 $('shelfHelp').textContent=browse?'点画作回看，左右切换已收藏的配色':'★ 完赛　★★ 80% 且前三　★★★ '+goldTarget+'% 且第一'
}

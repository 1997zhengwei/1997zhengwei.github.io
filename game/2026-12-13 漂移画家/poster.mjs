import {perform} from './motion.mjs'
import {levels,grade,number} from './levels.mjs'
import {clamp,N,champion,title} from './rules.mjs'
import {pen,contact,onPaper} from './brush.mjs'
import {palettes} from './colors.mjs'
import {surface,watercolor,rng,size,span} from './wash.mjs'
import {decorate} from './details.mjs'
export const part=(c,i)=>i>=c.bends.length?'':'第 '+(i+1)+' 弯'
function mapping(c){
 const xs=c.path.map(a=>a.x),zs=c.path.map(a=>a.z)
 const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2
 const ratio=span/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))
 return a=>({x:size/2+(a.x-x)*ratio,y:size/2+(a.z-z)*ratio})
}
function point(c,i,theme,r,j,project){
 const hub=contact(c,i*c.ds,r.offset,r.slide,j)
 return {...project(hub),...pen(theme,r,j),wet:r.wet,gold:r.gold}
}
function stroke(g,x,y,x2,y2,col,width,opacity){
 g.lineWidth=width;g.globalAlpha=opacity;g.strokeStyle=col
 g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke()
}
function dot(g,x,y,r,col,opacity=1){
 g.fillStyle=col;g.globalAlpha=opacity;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
}
let mini
export function preview(canvas,c,theme,log,marks){
 const missed=marks.filter(m=>!m.grade).length
 if(!mini||mini.log!==log||missed!==mini.missed){
  const base=surface(198,174),g=base.getContext('2d'),project=mapping(c)
  g.translate(99,87);g.scale(.27,.27);g.translate(-360,-360)
  g.lineCap='round';g.beginPath()
  for(const a of c.path){const q=project(a);g.lineTo(q.x,q.y)}
  // The unraced portion stays hidden.
  const pool=surface(198,174),h=pool.getContext('2d')
  h.translate(99,87);h.scale(.27,.27);h.translate(-360,-360)
  mini={base,log,project,n:0,prev:[],g,h,pool,missed,dry:onPaper(c,marks,log)}
 }
 const {base,g,h,pool,project,prev,dry}=mini
 for(;mini.n<log.length;mini.n++){
  const i=mini.n
  for(let j=0;j<2;j++){
   const a=point(c,i,theme,dry[i]||log[i],j,project),b=prev[j]
   if(b){
    if(i%7===0&&a.wet>.03){
     for(const x of [a.x]){
      const rad=30+53*a.wet,blot=h.createRadialGradient(x,a.y,1,x,a.y,rad)
      blot.addColorStop(0,a.col);blot.addColorStop(1,a.col+'00')
      h.globalAlpha=.18*a.wet;h.fillStyle=blot;h.fillRect(x-rad,a.y-rad,2*rad,2*rad)
     }
    }
    stroke(g,a.x,a.y,b.x,b.y,a.wet<.02?'#afa4aa':a.col,6+a.width*10,.3+.7*a.wet)
   }
   prev[j]=a
  }
 }
 const k=canvas.getContext('2d')
 k.clearRect(0,0,198,174);k.filter='blur(1.5px)';k.drawImage(pool,0,0);k.filter='none';k.drawImage(base,0,0)
 const a=prev[0]||project(c.path[0]),x=(a.x-360)*.27+99,y=(a.y-360)*.27+87
 dot(k,x,y,12,'#342544');dot(k,x,y,9,'white')
 for(let j=0;j<2;j++)dot(k,x+(2*j-1)*4,y,4,prev[j]?.col||palettes[theme][j+1])
}
function outline(lines,theme){
 const layer=surface(),g=layer.getContext('2d'),random=rng(31)
 g.lineCap='round'
 for(const line of lines)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],w=a.width*2.85
  stroke(g,a.x,a.y,b.x,b.y,a.col,w*2.8,.1*a.wet)
  stroke(g,a.x,a.y,b.x,b.y,a.wet<.02?'#af9b96':a.col,w+.44,.37+.48*a.wet)
  if(a.gold>.04&&random()>.19)stroke(g,a.x,a.y,b.x,b.y,palettes[theme][3],1.15,.89*a.gold)
 }
 return layer
}
export function preparePrint(c,r,log){
 const project=mapping(c)
 log=onPaper(c,r.marks,log)
 const lines=[0,1].map(j=>log.map((v,i)=>point(c,i,r.theme,v,j,project)))
 const ink=watercolor(lines,c.id,r.theme),border=outline(lines,r.theme)
 const extra=decorate(c,r,lines,project)
 const panel=surface(),g=panel.getContext('2d')
 function show(u){
  g.globalAlpha=1;g.fillStyle='#fffcf4';g.fillRect(0,0,size,size)
  g.drawImage(ink(clamp(u*1.22)),0,0)
  g.globalAlpha=1-u*.35;g.drawImage(border,0,0)
  g.globalAlpha=clamp((u-.43)*1.84);g.drawImage(extra,0,0)
  if(c.id>=2){g.globalAlpha=.18*clamp((u-.6)*2.5);g.globalCompositeOperation='soft-light';g.drawImage(ink(clamp(u*1.22)),0,0);g.globalCompositeOperation='source-over'}
  return panel
 }
 return {show}
}
function label(g,s,x,y,font,color){
 g.font=font;g.fillStyle=color;g.textAlign='center';g.fillText(s,x,y)
}
export function printCard(canvas,c,points,r,art){
 canvas.width=900;canvas.height=1140
 const g=canvas.getContext('2d'),base=surface(900,1140),k=base.getContext('2d')
 const [theme,a,b,metal]=palettes[r.theme]
 k.fillStyle='#fffcf4';k.fillRect(0,0,900,1140)
 const work=(art||preparePrint(c,r,points)).show(1)
 k.drawImage(work,16,84,868,868)
 k.strokeStyle='#b4986a';k.lineWidth=1.6;k.strokeRect(23,23,854,1094)
 label(k,'Nº '+number(c.id)+'    /    D R I F T    A R T I S T',450,88,'bold 27px Georgia','#584842')
 label(k,levels[c.id].edition,450,920,'italic 66px Georgia',b)
 label(k,levels[c.id].answer+'   '+grade(r)+'   '+theme,450,979,'bold 33px system-ui','#432f3b')
 label(k,'第 '+r.rank+' 名     /     '+r.time.toFixed(2)+' 秒     /     画作 '+r.art+'%',450,1064,'bold 35px system-ui','#574b53')
 for(let i=0;i<3;i++)dot(k,776+29*i,72,11,[a,b,metal][i])
 const paper=k.getImageData(0,0,900,1140),raw=paper.data,random=rng(313)
 for(let i=0;i<raw.length;i+=4){
  const f=(random()+random()-1)*9
  for(let j=0;j<3;j++)raw[i+j]+=f
 }
 g.putImageData(paper,0,0)
 if(!champion(r))return null
 k.putImageData(paper,0,0)
 const proj=mapping(c)
 return time=>{
  g.globalAlpha=1;g.drawImage(base,0,0)
  perform(g,c.id,work,time,c.id===15?metal:a)
  for(let i=0;i<14;i++){
   const a=proj(c.path[Math.floor(N*((.032*time+i/14)%1))])
   const x=16+a.x*868/720,y=84+a.y*868/720
   const t=Math.max(0,Math.sin(time*3.8+i*71))**3
   dot(g,x,y,18,metal,.28*t)
   stroke(g,x-13*t,y,x+13*t,y,'#fff',4,t)
   stroke(g,x,y-18*t,x,y+18*t,'#fff',4,t)
  }
 }
}

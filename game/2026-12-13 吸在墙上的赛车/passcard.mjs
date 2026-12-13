import {names} from './orbit.mjs'
import {lanes} from './conduit.mjs'
export function passcard(p,name){
 const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1260
 const ctx=canvas.getContext('2d'),bg=ctx.createLinearGradient(0,0,800,1260)
 bg.addColorStop(0,'#131643');bg.addColorStop(.6,'#291353');bg.addColorStop(1,'#0c0930')
 ctx.fillStyle=bg;ctx.fillRect(0,0,900,1260)
 for(let i=0;i<1100;i++){
  ctx.fillStyle=i%2?'#cff4ff33':'#ffffff59'
  ctx.fillRect(i*327.742%900,i*i*17.79%1260,i%4,i%4)
 }
 function text(x,y,size,t,c='#ffffff',a='left',font='system-ui'){
  ctx.fillStyle=c;ctx.font='900 '+size+'px '+font;ctx.textAlign=a;ctx.fillText(t,x,y)
 }
 text(60,96,38,'GRAVITY   /   RUSH','#5df5fd')
 text(840,96,38,name,'#b3aaff','right')
 text(50,260,152,'#0'+p.place,'#ffe675','left','Arial')
 text(840,243,86,p.time.toFixed(3)+' s','#fff','right','Arial')
 text(65,336,37,'磁轨路线  ·  每个圆点代表一组补给','#f1eeff')
 const left=165,w=650,top=398,n=p.gates.length
 const row=k=>top+((4-k+8)%8)*56
 for(let j=0;j<8;j++){
  const y=row(j),col='#'+lanes[j].toString(16).padStart(6,'0')
  text(60,y+10,32,names[j],col)
  ctx.fillStyle=col+'4d';ctx.fillRect(left,y-2,w,4)
 }
 for(let i=0;i<p.log.length;i++){
  const v=p.log[i],x=left+i*w/(n-1),y=row(v.wall)
  ctx.fillStyle=['block','rock','zap','gap'].includes(v.label)?'#ff536d':v.label==='pass'?'#8a84ba':'#ffe675'
  if(i){
   ctx.beginPath();ctx.moveTo(left+(i-1)*w/(n-1),row(p.log[i-1].wall));ctx.lineTo(x,y)
   ctx.strokeStyle='#ddf4ff8c';ctx.lineWidth=3;ctx.stroke()
  }
  ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill()
 }
 text(451,849,29,'金色 · 互动       灰色 · 路过       红色 · 撞墙','#dad9fb','center')
 const metrics=[['最高时速',Math.round(p.peak*3.6)],['获得补给',p.caught],['超车',p.passes],['重力弹射',p.shots]]
 metrics.forEach(([k,v],i)=>{
  const x=138+206*i;text(x,982,63,String(v),'#5df5fd','center','Arial');text(x,1034,32,k,'#e8edff','center')
 })
 text(450,1140,44,'吸在墙上的赛车   /   '+p.flips+' 次切换','#fff','center')
 text(450,1208,32,'弯道累计'+(p.short>=0?'节省 ':'多跑 ')+Math.round(Math.abs(p.short))+' 米','#ffda48','center')
 return canvas
}

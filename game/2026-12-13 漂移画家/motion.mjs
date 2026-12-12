// Animated paper editions. Geometry is split at the joints so the body stays
// anchored while wing tips, tails or ears move. Text and the mat are stationary.
export function perform(g,id,paper,t,col){
 const s=Math.sin,w=Math.max(0,s(t*2.24)),tau=Math.PI*2
 g.save();g.translate(450,518);g.scale(868/720,868/720)
 g.beginPath();g.rect(-342,-339,684,655);g.clip()
 g.fillStyle='#fffcf4';g.fillRect(-360,-360,720,720)
 function swath(vertical,f){
  // Continuous ribbons overlap by a fraction of a pixel to avoid seams.
  for(let i=-360;i<360;i+=4){
   const [a,b]=f(i),[d]=f(i+4)
   if(vertical)g.drawImage(paper,i+360,0,4,720,a,b-360,d-a+.52,720)
   else g.drawImage(paper,0,i+360,720,4,b-360,a,720,d-a+.52)
  }
 }
 const unit=v=>Math.min(1,Math.max(0,v))
 if(id===1||id===15||id===13){
  const flap=id===1?.5+.5*s(4*t):id===15?.5+.5*s(2.57*t):w*.3
  const a=id===1?.26:id===15?.16:.12
  swath(true,x=>{
   const lever=unit((Math.abs(x)-32)/280)
   return [x*(1-a*flap*lever),-(id===15?44:25)*lever*flap]
  })
 }else if(id===9||id===10||id===14||id===6){
  swath(false,y=>{
   const u=(y+300)/600
   if(id===9)return [y+12*s(t*2.1),26*unit((u-.32)*1.4)*s(t*3-y*.024)]
   if(id===10)return [y+5*s(t*2),28*u*u*s(t*3.1-y*.009)]
   if(id===6)return [y,12*unit((.32-u)*4)*s(t*3.6)]
   return [y+9*s(t*2+y*.012),16*s(t*2.2-y*.018)]
  })
 }else if(id===11){
  swath(true,x=>[x*(1-.028*s(t*1.72)),7*s(t*1.7+x*.004)])
 }else{
  if(id===0){const k=.965+.048*w**6;g.scale(k,k)}
  if(id===2||id===3)g.rotate(s(t*1.9)*.052)
  if(id===4){g.translate(0,-4*w);g.scale(1,1+.018*w)}
  if(id===5){g.translate(0,14*s(2*t));g.rotate(.093*s(2*t+.85))}
  if(id===7){g.translate(0,-5*w);g.scale(1,1+.021*w)}
  if(id===8)g.rotate(.13*s(t*1.1))
  if(id===12){const k=.89+.115*(.5+.5*s(t*1.83));g.scale(k,k);g.rotate(.095*s(t*1.83))}
  g.drawImage(paper,-360,-360)
 }
 g.restore()
 if([5,9,10,11,15,3,7,4,12].includes(id)){
  g.save();g.strokeStyle=col;g.fillStyle=col
  for(let i=0;i<17;i++){
   const p=(t*.23+i*.618)%1
   const x=450+(i%2?1:-1)*(260+96*s(i*27+t*.41)+24*s(t*3+i))
   const y=823-p*604
   g.globalAlpha=.75*s(p*Math.PI)
   g.beginPath()
   if(id===4||id===15){g.ellipse(x,y,3,9,i*.2,0,tau);g.fill()}
   else if(id===3||id===7||id===12){g.ellipse(x,998-y,6,13,t*2+i,0,tau);g.fill()}
   else{g.lineWidth=2.6;g.arc(x,y,4+i%8,0,tau);g.stroke()}
  }
  g.restore()
 }
}

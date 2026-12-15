import {X,ROAD,clamp} from './race.mjs'
import {paint} from './toys.mjs'

// Track distance runs upwards. Spread the nearest cars apart so the starting
// grid stays readable, and compress the far end to preview the next turn.
export function miniMap(canvas){
 const g=canvas.getContext('2d')
 const width=80,height=128,base=87,half=20
 let ratio=0
 const project=d=>base-36*Math.asinh(d/15)
 const metres=y=>15*Math.sinh((base-y)/36)
 function line(x1,x2,y,col,weight){
  g.strokeStyle=col;g.lineWidth=weight
  g.beginPath();g.moveTo(x1,y);g.lineTo(x2,y);g.stroke()
 }
 return r=>{
  const dpr=Math.min(2.5,window.devicePixelRatio||1)
  if(ratio!==dpr){
   ratio=dpr;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
   g.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
  }
  g.clearRect(0,0,width,height)
  const s=r.p.s,origin=X(r.level,s)
  // Lateral offsets remain in road coordinates, even on a sharp bend.
  const center=d=>40+14*Math.tanh((X(r.level,s+d)-origin)/19)
  const pos=(d,x)=>center(d)+x*(half-1)/ROAD
  const path=new Path2D()
  for(let y=-4;y<=height+4;y+=2)path.lineTo(center(metres(y)),y)
  g.strokeStyle='#b7d8ec';g.lineWidth=half*2+3;g.stroke(path)
  g.strokeStyle='#435879';g.lineWidth=half*2;g.stroke(path)
  g.strokeStyle='#aac6df95';g.lineWidth=1.1;g.setLineDash([4,5])
  for(const dx of [-6,6]){g.save();g.translate(dx,0);g.stroke(path);g.restore()}
  g.setLineDash([])
  for(const o of r.tests){
   const d=o.s-s
   if(d<0||d>91)continue
   const y=project(d),x=center(d)
   if(o.type==='f'){
    const side=Math.sign(o.x)
    line(x+side*3,x+side*half,y,'#52bbff',6)
    line(x-side*3,x-side*half,y,'#34e5a6',6)
   }else if(o.type==='p'||o.type==='i'||o.type==='s'){
    const lane=pos(d,o.x)
    line(lane-4,lane+4,y,o.type==='s'?'#ffe879':'#68e7ff',5)
   }else if(o.type==='g'||o.type==='v'||o.type==='w'||o.type==='b'){
    line(x-half,x+half,y,o.type==='g'?'#42e4af':o.type==='b'?'#87bdff':'#ff8646',3)
   }
  }
  if(r.ko&&r.nextCut>s&&r.nextCut<s+90){
   const d=r.nextCut-s
   line(center(d)-half,center(d)+half,project(d),'#ff4557',3)
  }
  const finish=r.map.length-s
  if(finish<91){
   const left=center(finish)-half
   for(let i=0;i<9;i++)for(let j=0;j<2;j++){
    g.fillStyle=(i+j)%2?'white':'#14223f';g.fillRect(left+i*4,project(finish)-4+j*4,4,4)
   }
  }
  for(const c of r.runners){
   const d=c.s-s
   if(!c.id||c.out||d>88||d< -21)continue
   g.beginPath();g.arc(pos(d,c.x),project(d),3.9,0,2*Math.PI)
   g.fillStyle=paint[c.id];g.fill()
   g.strokeStyle='#101e3b';g.lineWidth=1.3;g.stroke()
  }
  const x=pos(0,clamp(r.p.x,-ROAD,ROAD))
  g.beginPath();g.moveTo(x,base-8);g.lineTo(x+5.6,base+5)
  g.lineTo(x,base+3);g.lineTo(x-5.6,base+5);g.closePath()
  g.lineJoin='round';g.strokeStyle='#13243e';g.lineWidth=4;g.stroke()
  g.fillStyle='#ffcb16';g.fill();g.strokeStyle='#fff';g.lineWidth=1.6;g.stroke()
 }
}

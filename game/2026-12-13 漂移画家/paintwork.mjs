import * as T from './vendor/three.module.js'
import {rng} from './wash.mjs'
// Ground, mist, mid-tone, deep ink, sun, fine line. No downloaded textures.
export const papers=[
 ['#fff8df','#99c6bc','#306879','#102f48','#e35233','#d79d46'],
 ['#fff0df','#efb8a4','#c63940','#662339','#b52336','#db993c'],
 ['#212f49','#647389','#c39a58','#0b1b2f','#ffe196','#f1ce7a'],
 ['#e1f3de','#73ba9b','#187468','#0d3f3e','#e96a32','#ccab54'],
 ['#e4e2fa','#adb1cf','#735b95','#31274d','#de6b57','#e8bd7c'],
 ['#fad8a2','#d7946c','#aa482c','#5c3238','#b42b27','#f4d384']
]
const cache=[]
export function lacquer(id){
 if(cache[id])return cache[id]
 const [paper,haze,mid,black,sun,gold]=papers[id],random=rng(711+id),night=id===2
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=1024
 const g=canvas.getContext('2d')
 g.fillStyle=paper;g.fillRect(0,0,768,1024)
 function paint(d,fill,alpha=1,stroke='',width=2){
  g.globalAlpha=alpha
  const p=new Path2D(d)
  if(fill){g.fillStyle=fill;g.fill(p)}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(p)}
 }
 function oval(x,y,w,h,color,alpha=1,angle=0){
  g.globalAlpha=alpha;g.fillStyle=color;g.beginPath()
  g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fill()
 }
 function stamp(x,y){
  paint('M'+x+' '+y+'h7v9h-7z','#bc3527')
  paint('M'+(x+1)+' '+(y+1)+'h5v2h-3v4h3v-2h-1',null,.9,'#fff6cc',.72)
 }
 function panel(row){
  g.save();g.translate(0,row*256);g.scale(7.68,2.56)
  g.beginPath();g.rect(0,0,100,100);g.clip()
  const off=row===0?0:row===1?7:-6
  const wash=g.createLinearGradient(0,0,16,100)
  wash.addColorStop(0,paper);wash.addColorStop(.64,haze);wash.addColorStop(1,mid)
  g.fillStyle=wash;g.globalAlpha=row===3?.28:.56;g.fillRect(0,0,100,100)
  for(let i=0;i<70;i++)oval(random()*100,random()*100,2+random()*13,1+random()*8,paper,.15*random())
  if(row===1){
   // A broken brush circle with a flying crane, readable from the chase camera.
   for(let i=0;i<24;i++){
    const q=28+7*random()
    g.beginPath();g.ellipse(50,50,q,1.23*q,0,-.23+random()*.52,5.65+random()*.39)
    g.lineWidth=.5+1.7*random();g.globalAlpha=.23;g.strokeStyle=i%3?mid:gold;g.stroke()
   }
   paint('M9 22 Q31 18 46 45 L51 54 Q64 31 91 22 L73 40 L78 40 L60 54 L50 80 L41 55 L24 39 L30 39Z',night?gold:black)
   paint('M46 57Q68 38 55 27Q49 22 53 16L49 27Q64 43 46 57Z',night?paper:mid)
   oval(52,21,3,4,'#d74433')
  }else if(id===1||id===3){
   const plum=id===1
   const branch=plum?'M-9 90Q21 68 35 44T86 6Q55 23 43 50T-6 106Z':'M16 110L41 -5H45L22 110Z'
   paint(branch,black,.98)
   paint('M18 73Q35 38 13 8M32 54Q55 61 80 39M57 25Q61 14 58 0',null,1,black,1.6)
   if(plum){
    for(const [x,y,r] of [[23,37,8],[12,14,6],[38,51,8],[54,22,6],[64,12,8],[68,46,5],[81,38,7],[52,49,4],[28,60,6],[71,66,4],[46,78,3]]){
     for(let k=0;k<5;k++){
      const t=k*2*Math.PI/5+x
      oval(x+r*.65*Math.sin(t),y+r*1.1*Math.cos(t),r*.58,r*1.04,random()>.22?sun:'#f4756f',.89,t*.12)
     }
     oval(x,y,r*.34,r*.65,'#ffdc8b')
    }
   }else{
    for(let k=0;k<5;k++){
     const x=41-k*5.2,y=4+24*k
     paint('M'+(x-1)+' '+y+'l7 1',null,.89,paper,1.7)
    }
    for(const [x,y,rot] of [[27,45,-1],[41,10,.1],[51,55,.35],[76,42,-.9],[23,71,1.42],[14,23,-.61]]){
     for(let j=0;j<4;j++){
      g.save();g.translate(x,y);g.rotate(rot+j*.56)
      paint('M0 0Q6 -12 28 -6Q17 -6 0 0',j%2?black:mid,.91);g.restore()
     }
    }
   }
   stamp(78,72)
  }else{
   const X=61+off,Y=row===2?35:28
   if(row===0)oval(X,Y,9.6,21,sun)
   else if(row===2){
    for(let i=0;i<2;i++){
     g.save();g.translate(70+10*i,0);g.scale(1,1+i*.2)
     paint('M-3 69L0 6L4 72Z',black,.8)
     for(let j=0;j<4;j++)oval(-2+j%2*4,16+j*11,6+j*1.6,5,black,.94)
     g.restore()
    }
   }
   if(night)for(let i=0;i<35;i++)oval(random()*100,random()*45,.38,.9,gold,.8)
   for(let layer=0;layer<4;layer++){
    const col=[haze,mid,black,night?mid:black][layer]
    let d='M-4 108'
    for(let j=-2;j<=102;j++){
     const mountain=55+layer*13+12*Math.sin(j*.116+layer*2.8)+8*Math.sin(j*.22+row+layer)+3.6*Math.sin(j*.53+layer)+random()*5
     d+=' L'+j+' '+mountain
    }
    paint(d+'L104 108Z',col,[.93,.65,.73,.95][layer])
    for(let n=0;n<12;n++)oval(random()*100,60+layer*12+random()*7,random()*21,.4+random()*2,paper,.23)
   }
   for(let i=0;i<3;i++){
    g.save();g.translate(24+i*8,18+7*(i%2));g.scale(1-i*.15,1-i*.16)
    paint('M-6 -4Q-1 -3 0 0Q2 -5 6 -6L0 3Z',night?gold:black);g.restore()
   }
   if(row!==2)stamp(77,51)
  }
  if(row===2)paint('M0 85Q44 96 100 68',null,.87,gold,2)
  g.restore()
 }
 for(let row=0;row<4;row++)panel(row)
 const data=g.getImageData(0,0,768,1024)
 for(let i=0;i<data.data.length;i+=4){
  const f=(random()-.5)*18
  for(let j=0;j<3;j++)data.data[i+j]+=f
 }
 g.putImageData(data,0,0)
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.flipY=false
 return cache[id]=tex
}

import {clamp} from './rules.mjs'
import {channels,palettes} from './colors.mjs'
export const size=720,span=568
export function surface(w=size,h=w){
 const e=document.createElement('canvas');e.width=w;e.height=h;return e
}
export function rng(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
// Diffusion uses a weighted sample of the ink actually laid on the circuit.
// Solve the long-range component on a small grid. Store flow time separately
// so the same image can be revealed from the wheel edges without recolouring.
const G=180
function diffuse(lines,butterfly){
 const len=G*G,hue=new Float32Array(len),water=new Float32Array(len),distance=new Float32Array(len)
 const drops=[]
 for(const line of lines)for(let i=0;i<line.length;i+=6){
  const {x,y,t,width,wet}=line[i]
  drops.push({x:x/4,y:y/4,t,water:wet,load:.1+width})
 }
 for(let y=0,k=0;y<G;y++)for(let x=0;x<G;x++,k++){
  let sum=0,h=0,p=0,load=0,near=1e6
  for(let i=0;i<drops.length;i++){
   const d=drops[i],dx=x+.5-d.x,dy=y+.5-d.y,r=dx*dx+dy*dy
   if(near>r)near=r
   const ir=1/(r+69),w=ir*ir
   sum+=w;p+=d.water*w;h+=d.t*w*d.load;load+=w*d.load
  }
  hue[k]=h/load;water[k]=p/sum;distance[k]=Math.sqrt(near)*4
 }

 if(butterfly)for(let y=0;y<G;y++)for(let x=0;x<G/2;x++){
  const k=y*G+x,l=y*G+G-1-x
  const a=water[k]+.07,b=water[l]+.07,m=(hue[k]*a+hue[l]*b)/(a+b)
  hue[k]=hue[l]=m
  water[k]=water[l]=.36*(a+b)+.28*Math.max(a,b)-.07
 }
 return {hue,water,distance}
}
function sample(field,x,y){
 const u=clamp(x*.25-.5,0,G-1.01),v=clamp(y*.25-.5,0,G-1.01)
 const i=u|0,j=v|0,k=j*G+i,fx=u-i,fy=v-j
 return (field[k]*(1-fx)+field[k+1]*fx)*(1-fy)+(field[k+G]*(1-fx)+field[k+G+1]*fx)*fy
}
// Tileable value noise at several scales, from wet pools down to paper fibres.
function texture(random){
 const map=Float32Array.from({length:65536},()=>random()-.5)
 return (x,y)=>{
  x+=512;y+=512
  const i=x|0,j=y|0,k=(j&255)*256,l=((j+1)&255)*256,a=i&255,b=(i+1)&255
  let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v)
  return (map[k+a]*(1-u)+map[k+b]*u)*(1-v)+(map[l+a]*(1-u)+map[l+b]*u)*v
 }
}
export function watercolor(lines,id,theme){
 const {hue,water,distance}=diffuse(lines,id===1)
 const random=rng(753+id),noise=texture(random)
 const outer=surface(),g=outer.getContext('2d'),line=lines[0]
 g.beginPath()
 for(let i=0;i<line.length;i++){
  const a=line[i],b=lines[1][i]
  g.lineTo((a.x+b.x)*.5,(a.y+b.y)*.5)
 }
 g.closePath();g.fill()
 const mask=g.getImageData(0,0,size,size).data
 const img=g.createImageData(size,size),px=img.data,front=new Uint8Array(size*size)
 const [A,B]=palettes[theme].slice(1,3).map(channels)
 for(let y=0,k=0;y<size;y++)for(let x=0;x<size;x++,k++){
  const edgeDist=distance[(y>>2)*G+(x>>2)]
  const isIn=mask[4*k+3]
  if(!isIn&&edgeDist>43)continue
  const coarse=noise(x*.009,y*.009),pool=noise(x*.019,y*.019)
  const fine=noise(x*.083,y*.083),fiber=noise(x*.35,y*.35),salt=random()-.5
  const rough=pool*16+fine*10+fiber*4+salt*1.8
  const dx=rough+coarse*29,dy=noise(x*.016+39,y*.016)*34+fine*7
  const d=sample(distance,x,y)*(isIn?1:-1)+rough
  if(d< -34)continue
  const wet=sample(water,x+dx*.5,y+dy*.5)
  const strength=clamp(wet*1.48)
  if(strength<.008)continue
  const tint=sample(hue,x+dx,y+dy)
  const cloud=coarse*.54+pool*.32+fine*.14+fiber*.084
  const val=clamp(tint*.95+.12+cloud*.55+(y-350)*.00058-.15*Math.abs(x-360)/290)
  const poolEdge=Math.max(0,1-Math.abs(cloud-.047)*41)
  const eddy=Math.max(0,1-Math.abs(d-18-15*pool-27*coarse)*.15)
  const rim=clamp(1-Math.abs(d)*.077)
  const wave=clamp((d+34)/34)
  let amount=(.66+cloud+.14*poolEdge+.105*eddy+.26*rim-.00094*Math.max(d,0)+salt*.074)*strength
  if(d<0)amount*=wave*wave*.38
  amount*=.66+.34*clamp((d+1)*.36)
  const dark=.98-.17*rim-.11*eddy-.1*poolEdge+fiber*.07+salt*.095
  for(let ch=0;ch<3;ch++)px[k*4+ch]=(A[ch]+(B[ch]-A[ch])*val)*dark
  px[k*4+3]=255*clamp(amount)
  front[k]=Math.round(clamp((Math.abs(d)+pool*34+coarse*54+fiber*6+12)/(id===1?166:239))*211)
 }
 g.putImageData(img,0,0)
 const layer=surface(),ctx=layer.getContext('2d'),tmp=ctx.createImageData(size,size)
 tmp.data.set(px)
 let last=-1
 return u=>{
  if(u>=1)return outer
  const t=Math.round(u*259)
  if(last!==t){
   for(let k=0;k<front.length;k++)tmp.data[k*4+3]=px[k*4+3]*clamp((t-front[k])/48)
   ctx.putImageData(tmp,0,0);last=t
  }
  return layer
 }
}

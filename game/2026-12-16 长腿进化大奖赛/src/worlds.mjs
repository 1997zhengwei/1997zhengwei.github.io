import {Kit,group} from './toys.mjs'
export const worlds=[
 {sky:'#4062b7',fog:'#abcfff',near:52,far:190,plane:'#96d5ef',road:'#586ba2',shoulder:['#f4fdff','#bfe1ff'],water:'#2782ae',hemi:1.55,sun:1.82,sunC:0xffe3fb},
 {sky:'#6bc8ff',fog:'#fff1ed',near:66,far:205,plane:'#fe93ab',road:'#795985',shoulder:['#61e69d','#61e69d'],water:'#60c8eb',hemi:1.7,sun:1.8,sunC:0xfff7e6},
 {sky:'#dc5550',fog:'#ff9e63',near:47,far:168,plane:'#ff4f1f',road:'#403147',shoulder:['#56344b','#643246'],water:'#ff5b1a',hemi:1.4,sun:1.65,sunC:0xffceb2}]
const candy=['#ff4673','#ffe257','#7a52f6','#21c6b1']
export function backdrop(level,k,lit,x,z,i,rand){
 const h=18+rand()*45
 if(level===3){
  k.add('t','#9eabe1',x,h*.31,z,55,h,54).add('t','#efffff',x,h*.685,z,21,h*.42,21)
  if(i%2===0)for(let j=-5;j<=5;j++){
   const a=Math.atan2(x,z),m=i+j*.13
   lit.add('b',j%2?'#75dbd7':'#80ded7',x*.87+j*3*Math.cos(a),44+Math.sin(m)*9,z*.87-j*3*Math.sin(a),2.85,2+(6-Math.abs(j))*.92,1,0,a,.2*Math.cos(m))
  }
 }
 if(level===4){
  k.add('o',candy[i%4],x,0,z,44,h,32).add('o','#fff9e6',x,h*.32,z,34,h*.46,26)
 }
 if(level===5){
  k.add('t','#53233d',x,h*.31,z,70,h,66).add('t','#87334a',x,h*.6,z,29,h*.45,28)
  lit.add('c','#ffcb38',x,h*.83,z,7,1,7)
  for(let j=0;j<3;j++)k.add('o','#793c52',x+j*3,h*.9+j*7,z,5+j*4,8+j*3,6+j*3)
 }
}
export function scenery(level,k,lit,x,z,side,rand,block){
 const near=x-side*7,h=3.7+rand()*6
 if(level===3){
  k.add('o','#deedff',x,-1,z,15,4+rand()*5,14)
  k.add('c','#794742',near,h*.22,z,.49,h*.5,.49)
  for(let j=0;j<3;j++){
   const w=h*(.58-.1*j),y=h*(.36+j*.23)
   k.add('t','#145777',near,y,z,w,h*.51,w).add('t','#ffffff',near,y+h*.074,z,w*.9,h*.45,w*.9)
  }
  if(block%2===0&&rand()<.5){
   k.add('o','#fffef9',near,1,z+4,2.4,2.4,2.4).add('o','#fffef9',near,2.6,z+4,1.75,1.75,1.75)
   k.add('c','#ef374f',near,2,z+4,1.65,.3,1.65).add('c','#12234b',near,3.55,z+4,1.39,.76,1.39)
   for(const j of [-1,1])k.add('o','#14203c',near+j*.31,2.77,z+4.77,.23,.23,.22)
   k.add('t','#f87d08',near,2.54,z+5,.34,.76,.34,Math.PI/2)
  }
 }else if(level===4){
  const col=candy[Math.floor(rand()*4)]
  k.add('b','#6a43ab',x,2.4,z,8,5,10).add('b','#ffecfa',x,5,z,8.2,.44,10.2)
  for(let i=0;i<3;i++)for(let j=0;j<5;j++)k.add('o',candy[(i*3+j+block+4)%4],x-side*(4-i*1.35),5.65+i*.9,z+j*1.94-4,1.26,1.46,1.24)
  k.add('c','#fff8dc',near,h*.5,z,.35,h,.35)
  for(let j=0;j<4;j++)k.add('c',j%2?'#fff8eb':col,near,h,z+j*.1,4.4-j*.99,.45,4.4-j*.99,Math.PI/2)
  k.add('b',col,near,1,z+3,.22,3,.22).add('b',col,near+side*.8,2.44,z+3,1.6,1,.14)
 }else{
  for(let i=0;i<3;i++){
   const b=h*(.7+i*.59),p=near+side*(i*3)
   k.add('b',i%2?'#4c283d':'#351e39',p,b*.48,z,3.28,b,5.6,0,.16,-side*.12)
   lit.add('b',i%2?'#ffa630':'#ff5723',p,b*.48,z+2.88,.28,b*.86,.18,0,.16,-side*.12)
  }
  for(let j=0;j<4;j++)lit.add('o',j%2?'#ffdd50':'#ff6528',near+rand()*4,rand()*11,z+rand()*6,.28,.62,.31)
 }
}
export function special(o,kit,gk,g,sector,cut,set,glow,label){
 if(o.type==='i'){
  for(let j=-4;j<=3;j++){
   const s=o.s+j*4
   cut(sector.glowKit,s,s+4,'#80eaff',o.x,4.28,.04,.037)
   for(const side of [-1,1])cut(sector.glowKit,s,s+4,'#eeffff',o.x+side*2.05,.17,.04,.063)
  }
  for(let j=0;j<3;j++)for(let a=0;a<3;a++)gk.add('b','#ffffff',o.x,.076,j*4-3,.15,.028,2.4,0,a*Math.PI/3)
 }
 if(o.type==='v'){
  for(let j=-5;j<=5;j++){
   gk.add('b',j%2?'#ff5420':'#ff8715',j*1.21,.03,0,1.23,.045,6.6)
   gk.add('b','#ffdf44',j*1.21,.08,Math.sin(j)*2,1.31,.045,.48,0,j*.25)
   if(j%2)gk.add('t','#ffac26',j*1.21,.55,-.4,1,1.68,.85).add('t','#ff5214',j*1.21,.6,-.3,.69,1.07,.76)
  }
  for(const j of [-1,1])gk.add('b','#ffed75',0,.059,j*3.27,13.4,.04,.22)
 }
 if(o.type!=='s')return
 const ball=o.ball=group(sector)
 const bk=new Kit().add('o','#fffef6',0,0,0,2.64,2.64,2.64)
 for(let j=0;j<12;j++){
  const y=(j+.5)/6-1,a=j*2.4,d=1.17*Math.sqrt(1-y*y)
  bk.add('o','#1e2942',d*Math.cos(a),1.17*y,d*Math.sin(a),.8,.8,.8)
 }
 bk.mesh(ball)
 const goal=o.goal=set(group(sector),o.s+24),net=new Kit()
 for(const side of [-1,1])net.add('b','#ff4261',side*7.4,5.75,0,.52,11.5,.45)
 for(const y of [9.4,10.4,11.4])net.add('b','#ffffff',0,y,0,15,.15,.21)
 for(let j=-7;j<=7;j++)net.add('b','#ffffff',j,10.4,0,.06,2,.09)
 net.mesh(goal,glow);label(goal,'GOAL','#ff2752',0,10.4,.22,5.2,1.6)
 for(let j=0;j<9;j++)cut(sector.glowKit,o.s-j*4-2,o.s-j*4,'#fde843',o.x,1,.04,.04)
}
export function ballFrame(o,r,set){
 const d=o.s-r.p.s,t=o.shot?Math.min(1,(r.t-o.shot.time)/.73):0
 o.goal.visible=d>-22
 o.ball.visible=t<1&&d>-4||!!o.shot&&t<1
 if(!o.ball.visible)return
 const start=o.shot?Math.max(o.s,o.shot.s+4):r.p.s+Math.max(4,d)
 set(o.ball,start+(o.s+24-start)*t,o.x*(1-t),1.52+Math.abs(Math.sin(r.t*4))*.3+8.8*t+4*t*(1-t)*5)
 o.ball.rotation.x=-r.t*(t?12:2)
 o.ball.scale.setScalar(1-.42*t)
}
export function effects(scene,glow){
 const ring=group(scene),k=new Kit()
 for(let i=0;i<20;i++){
  const a=i*Math.PI/10
  k.add('b',i%2?'#fff2a0':'#ff6133',Math.sin(a),0,Math.cos(a),.29,.13,.07,0,a)
 }
 k.mesh(ring,glow)
 const marks=Array.from({length:3},()=>{
  const g=group(scene),mk=new Kit()
  for(const x of [-1,1])mk.add('b','#ff304b',x*.43,0,0,.45,1.23,.19,0,0,-x*.85).add('b','#fff5a3',x*.43,.67,0,.35,1.18,.19,0,0,-x*.85)
  mk.mesh(g,glow);return g
 })
 return (r,aim,set)=>{
  const p=r.p,age=1-p.kick/.68
  ring.visible=p.kick>0
  if(ring.visible){
   set(ring,p.s+age*p.kickZ,p.x+p.kickX*age,.31+Math.sin(age*Math.PI)*1.85)
   ring.scale.setScalar(1+age*4.55)
  }
  marks.forEach((mark,j)=>{
   const c=aim?.list?.[j]
   mark.visible=!!c
   if(c)set(mark,c.s,c.x,3.12+c.up+c.height*(2.55+c.growth)+.26*Math.sin(r.t*8))
  })
 }
}

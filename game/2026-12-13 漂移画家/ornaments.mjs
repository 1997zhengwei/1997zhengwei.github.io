import {palettes,inks} from './colors.mjs'
import {clamp} from './rules.mjs'
import {rng} from './wash.mjs'
// Details are authored on the bounding box of the driven line.
// A brush borrows hue and pressure from the closest arc, including the actual input side.
export function ornaments(g,c,r,lines,project){
 const id=c.id,rand=rng(7319+id),[,a,b,gold]=palettes[r.theme],ivory='#fffdf0',dark='#3b273c',cocoa='#8f412f',leaf='#218c72'
 const coords=c.path.map(project),xs=coords.map(q=>q.x),ys=coords.map(q=>q.y)
 const x=Math.min(...xs),y=Math.min(...ys),u=(Math.max(...xs)-x)/100,v=(Math.max(...ys)-y)/100
 g.save();g.translate(x,y);g.scale(u,v)
 const base=Math.min(1,.18+r.art*.013)
 let opacity=base
 function ink(X,Y,index=-1){
  let best=1e9,j=0
  for(let i=0;i<coords.length;i+=3){
   const d=((coords[i].x-x)/u-X)**2+((coords[i].y-y)/v-Y)**2
   if(d<best){best=d;j=i}
  }
  if(index<0){
   best=1e9
   c.bends.forEach((s,k)=>{const d=Math.abs(j*c.ds-s);if(d<best){best=d;index=k}})
  }
  const center=c.bends[index]/c.ds|0,m=r.marks[index]
  const i=Math.min(center,Math.floor(m.s/c.ds)),q=lines[0][i]
  opacity=m.grade===2?1:m.grade?.72:.12
  return inks[r.theme][Math.round((q.t+.245)*100)]
 }
 function path(d,fill,stroke,w=.5,alpha=1){
  const q=new Path2D(d);g.globalAlpha=alpha*opacity
  if(fill){g.fillStyle=fill;if([a,b,leaf].includes(fill)||inks[r.theme].includes(fill))g.globalAlpha*=id===12?.7:id===8?.56:.8;g.fill(q);g.globalAlpha=alpha*opacity}
  if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke(q)}
 }
 const line=(d,col=ivory,w=.55,alpha=1)=>path(d,null,col,w,alpha)
 function oval(x,y,w,h,col,alpha=1,rot=0){
  g.beginPath();g.ellipse(x,y,w,h,rot,0,Math.PI*2);g.fillStyle=col;g.globalAlpha=alpha*opacity;g.fill()
 }
 function around(x,y,t,fn){g.save();g.translate(x,y);g.rotate(t);fn();g.restore()}
 const flip=fn=>{fn();g.save();g.translate(100,0);g.scale(-1,1);fn();g.restore()}
 function eye(x,y,z){
  oval(x,y,z,z*1.13,dark);oval(x-z*.28,y-z*.4,z*.35,z*.38,ivory);oval(x+z*.27,y+z*.48,z*.19,z*.16,a)
 }
 function glint(x,y,size=1){
  around(x,y,0,()=>{g.scale(size,size);path('M0 -3Q.2 0 2.2 0Q.2 0 0 3Q-.2 0 -2.2 0Q-.2 0 0 -3',ivory,gold,.15)})
 }
 function seedHead(x,y,n,radius,col){
  for(let i=0;i<n;i++){
   const t=i*2.39996,d=radius*Math.sqrt(i/n)
   oval(x+d*Math.cos(t),y+d*Math.sin(t),radius*.047,radius*.068,i%4?col:gold,.9,t)
  }
 }
 if(id===2){
  for(let j=0;j<4;j++){
   const t=j*Math.PI/2,m=ink(50+47*Math.sin(t),50-47*Math.cos(t))
   around(50,50,t,()=>{
    path('M0 0 C-48 -35 -7 -57 0 -43 C9 -58 46 -31 0 0',m,ivory,.68,.6)
    line('M0 0Q-4 -16 0 -41',ivory,1)
    for(let i=0;i<4;i++)for(let s of [-1,1])line('M-1 '+(-7-i*6)+' q'+s*10+' -3 '+s*(i===3?11:14)+' -10',ivory,.58,.75)
    oval(-11,-31,3,6,ivory,.46,.3)
   })
  }
  opacity=base;oval(50,50,4,4,gold);glint(50,50,1.55)
  line('M50 50 Q65 77 87 87',leaf,2.1,.75);line('M50 50Q65 76 87 86',gold,.54)
 }
 if(id===3){
  ink(50,99);path('M49 98Q10 95 0 56Q34 60 48 85L47 48L53 48L53 86Q66 62 100 56Q94 90 49 98',leaf,ivory,.8,.84)
  flip(()=>line('M6 61Q28 85 48 95',ivory,.8,.85))
  const m=ink(50,1)
  path('M50 56C20 47 24 18 50 1Q77 27 50 56',m,ivory,1,.86)
  for(let j=0;j<2;j++){
   const n=ink(j?89:10,22);g.save();if(j){g.translate(100,0);g.scale(-1,1)}
   path('M52 56Q9 55 10 1Q58 14 65 50Q61 57 52 56',n,ivory,.81,.86)
   for(let i=0;i<4;i++)line('M'+(15+i*2)+' '+(10+i*5)+'Q28 41 53 54',i%2?gold:ivory,.53,.75)
   g.restore()
  }
  opacity=base;line('M24 43 Q48 63 75 43',gold,.84)
 }
 if(id===4){
  flip(()=>{
   ink(14,2);path('M11 5L15 32L33 20Z','#f5929d',ivory,1,.78)
   opacity=base;oval(25,68,9,4,'#ff988f',.5)
   line('M20 57Q28 67 36 57',dark,1.9)
   for(let i=0;i<3;i++)line('M24 '+(68+i*3)+' L3 '+(63+i*7),dark,.7,.8)
  })
  opacity=base;path('M46 63Q50 60 54 63L50 67Z',dark);line('M50 67Q46 74 41 69M50 67Q54 74 59 69',dark,1.2)
  path('M57 28A10 10 0 1 1 44 16A9 9 0 0 0 57 28',gold,ivory,.6)
  line('M18 84Q51 101 83 84',b,3);oval(50,94,5,5,gold);glint(49,93)
  for(const [x,y] of [[61,33],[37,37],[78,44],[29,27]])glint(x,y,1.17)
 }
 if(id===5){
  ink(4,46);path('M2 60Q16 42 39 47Q67 52 72 77Q53 57 34 64Q10 76 2 60',ivory,null,0,.76)
  line('M7 56Q20 61 27 54',dark,1.1)
  eye(22,42,2.4);oval(21,48,3,1.5,'#f4928a',.69)
  const m=ink(40,77)
  path('M34 54Q43 58 48 76Q31 72 30 58',m,ivory,.9,.9)
  ink(60,2);line('M14 33Q39 2 68 25',ivory,1.33,.76)
  ink(80,90);line('M67 55Q75 73 94 85M76 73Q66 80 62 94',ivory,.95)
  for(let i=0;i<18;i++)oval(8+rand()*80,76+rand()*20,.7,1.1,a,.62)
  opacity=base;line('M4 91Q27 80 48 90T99 93M19 97Q37 88 54 95',b,.86,.5)
 }
 if(id===6){
  flip(()=>{
   ink(17,5);oval(26,19,6,15,'#f699a0',.87,-.39);oval(26,19,2,10,ivory,.55,-.39)
   opacity=base;eye(31,54,3.3);oval(23,62,7,3,'#f7848a',.62)
   oval(27,92,13,7,ivory,.73);oval(27,93,7,3,a,.8)
  })
  path('M47 57Q50 55 53 57L50 60Z',dark);line('M45 62Q50 66 55 62',cocoa,1)
  ink(49,98);path('M32 93Q34 77 59 65Q67 63 71 76Q63 89 32 93','#ff8636',ivory,.9)
  for(let i=0;i<3;i++)oval(69+i*5,67+i*2,2.6,7,leaf,.9,.15+i*.51)
  line('M47 78l5 4M55 87l-3 -4M55 72l4 5',ivory,.77)
  oval(33,75,8,6,ivory,.92,.51);oval(68,83,8,6,ivory,.92,-.49)
 }
 if(id===7){
  ink(8,15);path('M5 12L12 36L25 23Z',cocoa,ivory,.65,.85);path('M42 3L31 24L48 27Z',cocoa,ivory,.64,.87)
  opacity=base;path('M2 46Q14 39 29 56Q38 34 57 37Q57 59 30 69Q6 65 2 46',ivory,null,0,.81)
  line('M11 41Q16 46 22 42M33 40Q38 44 43 37',dark,1.42)
  oval(29,55,3,2.5,dark)
  const tail=ink(80,80);path('M72 34C128 91 30 123 1 73C23 90 36 56 61 62Q87 65 72 34',tail,ivory,.87,.82)
  path('M1 73Q20 80 39 66L34 76L50 75L37 81L44 92Q20 97 1 73',ivory,null,0,.86)
  line('M48 87Q84 87 88 58',gold,1.2)
 }
 if(id===8){
  for(let j=0;j<9;j++){
   const t=(j/9+.25)*Math.PI*2,m=ink(50+47*Math.sin(t),50-47*Math.cos(t))
   around(50,50,t,()=>{
    path('M0 -14C-19 -32 -12 -48 0 -50C13 -44 16 -29 0 -14',m,ivory,.71,.81)
    line('M-6 -38Q0 -27 0 -16Q0 -35 5 -45',gold,.89)
   })
  }
  opacity=base;oval(50,50,21,21,cocoa,.87);oval(50,50,17,17,dark,.68);seedHead(50,50,173,18,'#ffbe53')
 }

 if(id===9){
  for(let j=0;j<8;j++){
   const x=12+j*10.5,m=ink(x,86)
   const d='M'+x+' 44 q'+(j%2?15:-12)+' 14 0 26 t'+(j%2?5:-6)+' '+(14+11*Math.sin(j*2))
   line(d,m,2.7,.64);line(d,ivory,.76,.92)
  }
  ink(44,0);path('M1 45C2 -14 97 -13 99 44Q90 54 81 45Q72 57 61 44Q50 58 39 44Q28 57 19 45Q10 54 1 45',a,ivory,1.1,.6)
  for(let i=0;i<5;i++)line('M50 2Q'+(10+i*20)+' 6 '+(9+i*20)+' 47',ivory,.7,.8)
  for(let i=0;i<29;i++){
   const x=13+rand()*74;oval(x,13+Math.abs(x-50)*.34+rand()*13,rand()*1.4+.4,1,ivory,.82)
  }
  for(let i=0;i<6;i++)glint(rand()*84+8,rand()*49+26,1)
 }
 if(id===10){
  ink(16,6);path('M4 22Q19 -3 39 2Q18 16 28 36Q6 41 4 22',ivory,null,0,.76)
  eye(13,21,2.5);line('M3 29Q-4 25 -4 35M5 31Q4 42 11 40',cocoa,.7)
  ink(42,54);path('M34 31Q20 60 53 44Q42 40 34 31',a,ivory,1,.8)
  for(let j=0;j<10;j++){
   const t=(j-2)*.2,X=47+40*Math.sin(t),Y=54-36*Math.cos(t)
   ink(X,Y)
   around(X,Y,t,()=>{
    if(j%3===0)oval(0,-2,7,12,ivory,.58,.17)
    for(let k=-1;k<=1;k++)line('M-1 '+(k*7-4)+' q9 4 0 8',j%2?ivory:gold,.96)
   })
  }
  ink(84,94);path('M80 69Q100 90 94 100L77 94L60 99Q61 85 80 69',b,ivory,.84,.84)
  for(let j=0;j<5;j++)line('M80 74L'+(64+j*6)+' 94',gold,.61)
 }
 if(id===11){
  flip(()=>{
   ink(16,15);path('M49 77Q4 61 19 22Q27 -3 42 14Q24 15 26 37Q27 56 49 66Z',ivory,null,0,.66)
   oval(36,13,10,8,ivory,.86);eye(39,12,1.6);path('M42 15L50 24L41 20Z','#ea9138',cocoa,.48)
   ink(14,85)
   path('M50 75Q31 78 2 51Q6 101 32 95Q45 94 50 75',ivory,b,.85,.77)
   for(let j=0;j<4;j++)line('M'+(8+j*4)+' '+(64+j*5)+'Q29 91 44 77',j%2?b:gold,.75,.9)
  })
  opacity=base;line('M6 99Q23 95 44 98T95 98',b,.7,.61);glint(50,30,1.66)
 }
 if(id===12){
  for(let j=0;j<14;j++){
   const t=j*2.4,rad=47-j*2.94,col=ink(50+46*Math.sin(t),50-46*Math.cos(t))
   around(50,50,t,()=>{
    g.scale(rad/50,rad/50)
    path('M-42 0C-56 -42 -20 -57 10 -45Q45 -45 48 -4C26 -34 -27 -17 -42 0',col,ivory,.92,.89)
    line('M-40 -10Q-39 -49 6 -43',gold,.85)
    line('M-38 -3Q-8 -29 42 -11',b,2.3,.64)
   })
  }
  opacity=base;line('M51 51q-4 -3 -5 1t7 2q7 -9 -3 -10',b,1.38);glint(79,23)
 }
 if(id===13){
  for(let j=0;j<=13;j++){
   const t=-1.98+3.96*j/13
   // One pair of gates feeds each long train feather.
   const X=50+50*Math.sin(t),Y=51-50*Math.cos(t)
   const m=ink(X,Y)
   around(50,51,t,()=>{
    path('M0 7Q-12 -28 -8 -41Q0 -57 8 -41Q12 -28 0 7',m,ivory,.53,.8)
    for(let i=0;i<6;i++)line('M-6 '+(-28+i*4)+'l6 7 6 -7',ivory,.39,.6)
    line('M0 7L0 -37',gold,.74)
    oval(0,-38,6.3,8,gold);oval(0,-38,5.2,7,leaf);oval(0,-37,3.8,5,b);oval(0,-37,1.6,2,ivory)
   })
  }
  opacity=base
  path('M48 50C52 60 35 72 40 87Q50 101 61 85Q65 74 55 60L54 50Z',b,ivory,1)
  oval(50,48,7,7,b);eye(53,47,1.8);path('M56 48L62 51L55 51Z',gold)
  for(let j=-1;j<=1;j++){line('M49 43l'+j*5+' -8',b,.8);oval(49+5*j,35,2,2,gold)}
  for(let j=0;j<4;j++)line('M44 '+(70+j*4)+'q6 8 12 0',a,.93)
  line('M47 91L43 99M53 91L57 99',gold,1.3)
 }
 if(id===14){
  const spine='M18 19 C43 -4 93 16 71 38 C58 55 20 33 15 60 C8 98 53 97 80 78 Q87 72 97 69'
  line(spine,b,13,.41);line(spine,ivory,3,.55);line(spine,gold,1.14)
  const ctrl=[[18,19,43,-4,93,16,71,38],[71,38,58,55,20,33,15,60],[15,60,8,98,53,97,80,78]]
  for(const [x,y,a1,a2,b1,b2,h,k] of ctrl)for(let j=0;j<14;j++){
   const t=j/14,z=1-t,X=z**3*x+3*z*z*t*a1+3*z*t*t*b1+t**3*h,Y=z**3*y+3*z*z*t*a2+3*z*t*t*b2+t**3*k
   const m=ink(X,Y)
   around(X,Y,Math.atan2(z*z*(a2-y)+2*z*t*(b2-a2)+t*t*(k-b2),z*z*(a1-x)+2*z*t*(b1-a1)+t*t*(h-b1)),()=>{
    path('M-2 -7L5 -12L3 -4Z',gold,b,.36,.86)
    path('M-2 -7Q6 -3 -2 1Q6 4 -2 8L-4 2Z',m,ivory,.59,.83)
   })
  }
  ink(4,22);path('M2 19L12 12L12 5L19 10L32 7L24 15L35 18L26 22L32 29L22 27L12 33L0 26Z',b,gold,.81,.99)
  line('M18 13L24 4L30 0M24 4L23 0M12 13L6 9L6 3',gold,1.62)
  oval(13,18,4,2.4,ivory,1,.32);eye(12,18,1.59);oval(4,23,1.25,.89,dark)
  line('M5 26Q-5 21 -5 34T6 39M8 28Q14 45 23 35T33 36',gold,.88)
  path('M4 27L19 25L13 31Z',ivory)
  ink(95,69);path('M72 85Q83 72 81 62L88 69L101 61L94 72L99 79L90 77Z',gold,b,.66)
 }
 if(id===15){
  for(let j=0;j<2;j++){
   g.save();if(j){g.translate(100,0);g.scale(-1,1)}
   for(const [i,[X,Y]] of [[6,0],[18,16],[32,23],[1,31],[6,46],[10,76],[25,90],[38,84]].entries()){
    const m=ink(j?100-X:X,Y),tail=i>4,sx=tail?50:48,sy=tail?56:52
    const ang=Math.atan2(Y-sy,X-sx)+Math.PI/2
    around(sx,sy,ang,()=>{
     const h=Math.hypot(X-sx,Y-sy)
     g.scale(1,h/50)
     path('M0 0Q-13 -16 0 -50C1 -33 15 -28 0 0',m,gold,.72,.88)
     line('M0 -4Q-5 -22 0 -45',ivory,.71,.85)
     for(let i=0;i<4;i++)line('M-2 '+(-9-i*5)+'l6 -9',gold,.57)
    })
   }
   g.restore()
  }
  opacity=base;path('M50 98Q28 62 46 39C51 22 35 10 61 7L68 15L56 16Q52 23 58 43Q69 57 50 98',b,gold,1.25,.9)
  path('M50 94Q37 60 52 43Q63 70 50 94',a,gold,.91)
  path('M55 18L68 15L62 11Z',gold)
  line('M51 13Q41 8 40 2M55 9Q48 3 52 -4M58 9L63 2',gold,1.65)
  eye(56,12,1.7);line('M51 22Q56 51 47 59T50 93',ivory,.96)
  for(let i=0;i<14;i++)glint(8+rand()*86,rand()*76+10,.52+rand()*.7)
 }
 g.restore()
}

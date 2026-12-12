import {ornaments} from './ornaments.mjs'
import {palettes,inks} from './colors.mjs'
import {surface,rng} from './wash.mjs'
import {clamp} from './rules.mjs'
// Small finishing details on the paper only. All ink colours come from this run.
export function decorate(c,r,lines,project){
 const layer=surface(),g=layer.getContext('2d'),rand=rng(5102+c.id)
 const [,light,dark,foil]=palettes[r.theme],white='#fffef6',bronze='#be8239'
 const full=clamp(r.art/85)
 g.lineCap='round';g.lineJoin='round'
 function path(d,fill,col,w,alpha){
  const q=new Path2D(d)
  g.globalAlpha=alpha
  if(fill){g.fillStyle=fill;g.fill(q)}
  if(col){g.strokeStyle=col;g.lineWidth=w;g.stroke(q)}
 }
 function oval(x,y,rx,ry,rot,col,a){
  g.globalAlpha=a;g.fillStyle=col;g.beginPath()
  g.ellipse(x,y,rx,ry,rot,0,Math.PI*2);g.fill()
 }
 function star(x,y,s,alpha){
  g.save();g.translate(x,y);g.scale(s,s)
  path('M0 -1.5 Q.08 -.1 1 0 Q.08 .1 0 1.5 Q-.08 .1 -1 0 Q-.08 -.1 0 -1.5',white,foil,.11,alpha)
  g.restore()
 }
 // Soft pigment flecks outside the paper impression, and broken gilded rims.
 for(let i=0;i<lines[0].length;i++){
  const a=lines[0][i]
  if(rand()<a.wet*.34){
   const ang=rand()*Math.PI*2,d=rand()**1.6*66,x=a.x+d*Math.cos(ang),y=a.y+d*Math.sin(ang)
   const col=rand()>.67&&a.gold?bronze:a.col
   oval(x,y,1+rand()**4*6,1+rand()**4*5,ang,col,.22+rand()*.46)
   if(rand()<.18)oval(x+8,y-5,2,2,0,col,.41)
  }
  if(i>1&&a.gold>.2){
   const b=lines[0][i-1],s=Math.sin(i*.032)
   const dx=4.8*Math.cos(i*.024),dy=5.5*Math.sin(i*.025)
   if(s>-.65)path('M'+(b.x+dx)+' '+(b.y+dy)+' L'+(a.x+dx)+' '+(a.y+dy),null,rand()>.43?foil:bronze,1.8+rand()*2,.73*a.gold)
   if(i%43===0)star(a.x,a.y,4+rand()*7,a.gold)
  }
 }
 if(!r.art)return layer
 function blossom(x,y,s,col,alpha){
  g.save();g.translate(x,y);g.rotate(x*.07);g.scale(s,s)
  for(let j=0;j<5;j++){
   g.rotate(1.25664)
   path('M0 2 C-6 -2 -20 -24 -4 -26 L0 -22 Q7 -31 11 -20 Q14 -10 0 2',col,white,.75,alpha)
   path('M0 0 Q-2 -4 1 -12',null,dark,.85,.47*alpha)
   oval(0,-9,1.45,1.6,0,bronze,.8*alpha)
  }
  oval(0,0,4,4,0,foil,alpha);g.restore()
 }
 if(c.id>1){ornaments(g,c,r,lines,project);return layer}
 if(c.id===0){
  // Pale branch on the inside of the left lobe. Flowers open with each release.
  const strength=(r.marks[0].grade+r.marks[1].grade+r.marks[2].grade)/6
  if(strength){
   for(const d of ['M154 421 Q68 209 223 146 Q259 131 289 155','M127 317 Q136 236 205 223','M164 187 Q167 152 201 120','M179 225 Q161 259 172 279']){
    path(d,null,bronze,3.5,.54*strength);path(d,null,white,1.8,strength)
   }
   for(const [x,y,a] of [[128,330,-.64],[138,358,.83],[134,252,-.96],[145,232,.42],[163,199,-.58],[173,165,-.3],[181,169,.68],[228,147,-.58],[249,143,.44],[201,224,.72],[170,254,1.65]]){
    oval(x,y,7,21,a,white,strength*.76)
   }
   for(const [x,y,s] of [[163,196,1.2],[203,148,.63],[207,220,1],[128,296,.85],[263,144,.71],[174,278,.48],[198,110,.56],[271,197,.4]]){
    blossom(x,y,s,white,strength*.89)
   }
  }
  for(let j=0;j<22;j++){
   const x=319+rand()*295,y=496-(x-319)*.76+rand()*145-75
   if(y>570||x>570&&y>315)continue
   oval(x,y,2+rand()*3,5+rand()*6,rand()*2,white,full*(.36+rand()*.53))
   if(j%4===0)star(x+23,y-12,8+rand()*7,full)
  }
  for(let j=0;j<8;j++){
   const m=r.marks[j]
   if(m.grade!==2)continue
   const a=project(c.at(m.s,16))
   star(a.x,a.y,7+rand()*9,1)
  }
 }else{
  // The two halves are traced independently, then folded together like wet paper.
  const m=r.marks
  const shade=(a,b)=>clamp((m[a].grade+m[b].grade)*.35)
  const top=shade(1,9),side=shade(2,8),heel=shade(4,6),waist=shade(3,7)
  const topVeins=[
   'M362 363 Q441 245 530 164 Q568 172 572 204 Q459 251 362 363Z',
   'M369 363 Q497 254 584 231 Q616 255 601 288 Q491 287 369 363Z',
   'M366 368 Q485 301 588 313 Q596 346 559 367 Q473 341 366 368Z',
   'M368 370 Q459 350 542 382 Q539 406 499 416 Q442 383 368 370Z'
  ]
  const tails=[
   'M370 382 Q454 393 524 440 Q549 457 555 495 Q474 487 370 382Z',
   'M365 383 Q433 462 535 512 Q535 548 505 559 Q440 531 365 383Z',
   'M366 391 Q432 522 480 568 Q448 564 422 533 Q392 472 366 391Z'
  ]
  for(let j=0;j<2;j++){
   g.save()
   if(j){g.translate(720,0);g.scale(-1,1)}
   for(const [paths,alpha] of [[topVeins,(top+side)*.5],[tails,(heel+waist)*.5]]){
    for(let k=0;k<paths.length;k++){
     path(paths[k],white,dark,5,.19*alpha)
     path(paths[k],null,white,2.75,.84*alpha)
    }
   }
   for(const d of ['M362 365 Q463 228 528 161','M364 369 Q491 302 587 311','M365 381 Q439 400 540 447','M364 383 Q417 482 499 562']){
    path(d,null,bronze,3,.49*full);path(d,null,foil,1.65,full)
   }
   const spots=[[497,165,7],[527,145,9],[558,150,5],[586,167,8],[606,197,10],[620,227,6],[622,263,7],[618,302,5],[604,338,5],[578,375,6],[550,411,4],[561,471,6],[572,500,5],[565,543,7],[545,572,6],[516,586,8],[484,582,5]]
   for(const [x,y,s] of spots){
    const opacity=y<220?top:y<385?side:y<486?waist:heel
    oval(x,y,s+2,s+4,.6,dark,.4*opacity)
    oval(x,y,s,s+2,.6,white,.97*opacity)
   }
   for(const [x,y,s,alpha,i] of [[530,254,24,side,2],[491,498,22,heel,4]]){
    const color=inks[r.theme][Math.round(100*lines[1][Math.round(c.bends[i]/c.ds)].t)]
    oval(x,y,s,s*1.43,1,dark,.71*alpha)
    oval(x,y,s*.81,s*1.16,1,foil,.97*alpha)
    oval(x,y,s*.65,s*.93,1,color,alpha)
    oval(x-4,y-4,s*.36,s*.49,1,white,.96*alpha)
   }
   for(const [x,y] of [[571,202],[547,326],[493,378],[464,456],[544,534]])star(x,y,9,full)
   path('M360 302 Q361 220 413 195 Q435 187 430 207 Q426 214 421 207',null,dark,4,full)
   oval(426,206,5,6,0,foil,full)
   g.restore()
  }
  oval(360,421,12,112,0,dark,full)
  oval(360,348,18,47,0,dark,full)
  oval(360,303,16,16,0,dark,full)
  oval(355,304,4,6,.1,white,.89*full)
  oval(360,352,5,32,0,foil,.87*full)
  for(let j=0;j<7;j++)oval(360,397+j*16,8-j*.67,3,0,foil,.94*full)
 }
 return layer
}

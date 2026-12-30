(function(){
'use strict';
const T=THREE,R=Match,{abs,sin,cos,min,max,PI}=Math,tau=PI*2,{group,model,mesh,ell,cyl,box,hoop,line,batch,star,tex,colors}=PArts,$=id=>document.getElementById(id);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,175),gl=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'}),point=new T.Vector3(),fx=$('decor'),c=fx.getContext('2d');
const hemi=new T.HemisphereLight(0xfffbff,0xffcfcb,.79),sun=new T.DirectionalLight(0xfff2dd,.64),rim=new T.DirectionalLight(0xd6f4ff,.22);
sun.position.set(-4,10,5);rim.position.set(5,4,-5);scene.add(hemi,sun,rim);
const stage=Island(scene,hemi,sun);
const drop=new T.MeshBasicMaterial({map:tex(128,128,c=>{const a=c.createRadialGradient(64,64,8,64,64,64);a.addColorStop(0,'#2414339e');a.addColorStop(1,'#25153600');c.fillStyle=a;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false});
const cast=colors.map((_,i)=>{
 const root=group(scene),doll=model(root,i),shadow=mesh(scene,new T.PlaneGeometry(2.25,1.42),drop,0,0,0);shadow.rotation.x=-PI/2;
 return {root,doll,shadow,dir:0,skin:[9,10,11,12,13,14,1,5][i]}
});
const marker=hoop(scene,0xfff329,0,0,0,.791,.077,true);marker.rotation.x=PI/2;
let railPx=0,depth=1,deckCenter=0,deckHeight=0,dock=0,ceiling=0,w,h,px,unit,album=false,pitch=0,events=[],shake=0,timer=0,toast='',edge=0,fit=1,foot=.64;
function resize(){
 if(w===$('game').clientWidth&&h===$('game').clientHeight&&px===min(2.75,max(1.5,devicePixelRatio||1),1440/w,2600/h)){layout();return}
 w=$('game').clientWidth;h=$('game').clientHeight;px=min(2.75,max(1.5,devicePixelRatio||1),1440/w,2600/h);
 gl.setPixelRatio(px);gl.setSize(w,h,false);fx.width=Math.round(w*px);fx.height=Math.round(h*px);c.setTransform(px,0,0,px,0,0);layout()
}
function layout(){
 edge=Math.max($('strip').getBoundingClientRect().bottom,$('sound').getBoundingClientRect().bottom);
 dock=$('hint').getBoundingClientRect().top;
 let logo=document.querySelector('.logo');if(logo.offsetHeight){
   let f=w/h>.61?.91:1;logo.style.transform='rotate(-4deg) scale('+f+')';logo.style.transformOrigin='50% 0';
   let a=logo.getBoundingClientRect().bottom;ceiling=a+12;foot=min(.707,($('start').getBoundingClientRect().top-18-w*.081)/h);
   fit=R.clamp((foot*h-a-32)/(w*.593),.44,1.24)
 }
}
resize();new ResizeObserver(resize).observe($('game'));
function project(x,y,z){point.set(x,y,z*depth).project(camera);return [(point.x+1)*.5*w,(1-point.y)*.5*h]}
function frame(home,t,v){
 const edit=home&&!album&&['lab','case'].includes(v.screen);
 pitch=edit?.21:home?stage.angle:1.002;
 const span=edit?(max(5.44,10.24*w/h)/zoom):home?(album?stage.width:stage.width/fit):max(12.19,16.9*w/h)*(1-.27*(1-v.size));
 unit=w/span;
 // Fit the walkable floor between the rail and the touch controls.
 const margin=w/390,top=max(edge+margin*74,h*.18),bottom=(dock||h-w*.268)-margin*27;
 deckCenter=(top+bottom)/2;
 depth=home?1:R.clamp((bottom-top)/(13.26*unit*sin(pitch)),.81,1.58);
 deckHeight=13.26*unit*sin(pitch)*depth;
 railPx=max(edge+margin*27,deckCenter-deckHeight*.5-margin*51);
 let screen=edit?.506:home?(album?.812:foot):deckCenter/h;
 let off=(screen-.5)*h/unit-(stage.shift&&!home?stage.shift(v)*sin(pitch):0);
 const shift=shake*.81*sin(t*131);
 camera.position.set(shift,65*sin(pitch)+off*cos(pitch),65*cos(pitch)-off*sin(pitch));
 camera.rotation.set(-pitch,0,0);camera.left=-span/2;camera.right=span/2;camera.top=h/unit/2;camera.bottom=-camera.top;
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function text(str,x,y,sz,fill='#fff',bg='#152155'){
 c.font='1000 '+sz+'px "Microsoft YaHei",Arial';c.textAlign='center';c.textBaseline='middle';c.lineWidth=sz*.226;c.strokeStyle=bg;c.lineJoin='round';c.strokeText(str,x,y+1);c.strokeText(str,x,y);c.fillStyle=fill;c.fillText(str,x,y)
}
function bubble(str,x,y,color,mine,k){
 c.save();c.translate(x,y);c.scale(k,k);
 c.beginPath();let a=mine?21:14;c.roundRect(-a,-10,2*a,20,10);c.strokeStyle=mine?'#311746':'white';c.lineWidth=2;c.stroke();c.fillStyle=mine?'#ffeb39':color;c.fill();
 c.beginPath();c.moveTo(-5,9);c.lineTo(0,15);c.lineTo(5,9);c.fill();
 c.font='1000 14px "Microsoft YaHei",Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=mine?'#25103f':'white';c.fillText(str,0,1);c.restore()
}
// The glass and front rails stay in screen space. The carriage follows the projected winch.
function cabinet(v,t,home){
 const u=w/390,H=h/u,short=H<640;
 const rail=home?Math.min(ceiling/u+12,foot*H-222*fit):railPx/u;
 const bottom=home?foot*H+26*fit:H*.5+unit/u*5.54;
 const safe=(deckCenter+deckHeight*.5)/u+6;
 c.save();c.scale(u,u);
 const rect=(x,y,dx,dy,col,r=0)=>{c.fillStyle=col;if(r){c.beginPath();c.roundRect(x,y,dx,dy,r);c.fill()}else c.fillRect(x,y,dx,dy)};
 const grad=(x,y,X,Y,colors)=>{const m=c.createLinearGradient(x,y,X,Y);colors.forEach((z,i)=>m.addColorStop(i/(colors.length-1),z));return m};
 const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()};
 const gold=['#fffbc7','#ffd166','#ee6c36','#7b2557'];
 const steel=['#433369','#e2faff','#8697cb','#4f4784','#262146'];
 const shell=['#ffbfd9','#ff498d','#b32b84','#55206a','#1b1438'];
 const hot=stage.claws.some(k=>k.g.visible&&k.latch)&&!home;
 const lamp=hot?'#ff525f':'#65fff7';
 rect(0,0,390,rail-9,grad(0,0,0,rail,['#160e3b','#482488','#26134a']));
 for(let x=-30;x<420;x+=18){
  c.beginPath();c.moveTo(x,0);c.lineTo(x+12,0);c.lineTo(x-24,rail-12);c.lineTo(x-36,rail-12);c.fillStyle='#ffffff08';c.fill()
 }
 rect(0,rail-22,390,16,grad(0,rail-22,0,rail-6,shell));
 for(let j=0;j<26;j++){
  let x=7.5+15*j;
  dot(x,rail-15,4,'#9f2067');dot(x,rail-15,3,(j+Math.floor(t*(hot?13:5)))%4===0?lamp:'#ffef98');
  dot(x-.6,rail-16,1.15,'#fff')
 }
 rect(0,rail-9,390,21,'#14102f');
 rect(0,rail-8,390,6,grad(0,rail-8,0,rail-2,steel));
 rect(0,rail+4,390,6,grad(0,rail+4,0,rail+10,steel));
 for(let x=6;x<390;x+=8)rect(x,rail-2,4,2,'#918baa');
 const glassEnd=home?bottom:safe;
 // Peripheral reflections leave the play area clear.
 const sheen=grad(0,rail,0,glassEnd,['#f5ffff1f','#feffff00','#87f6ff0b']);
 rect(0,rail+12,390,glassEnd-rail-12,sheen);
 if(hot){
  rect(0,rail+11,390,9,grad(0,rail+11,0,rail+20,['#ff3f6199','#ff2d5900']));
 }
 
 for(let side=0;side<2;side++){
  c.save();if(side){c.translate(390,0);c.scale(-1,1)}
  rect(0,rail+9,22,glassEnd-rail,grad(0,0,22,0,['#8cdfff57','#94f8ff00']));
  for(let j=0;j<2;j++){
   let x=8+j*29;c.fillStyle=j?'#ffffff12':'#ffffff18';c.beginPath();c.moveTo(x+42,rail+12);c.lineTo(x+42+(j?6:22),rail+12);c.lineTo(x+(j?6:22),rail+104);c.lineTo(x,rail+104);c.fill()
  }
  const width=home?15:10;
  rect(0,rail-8,width,glassEnd-rail+12,grad(0,0,width,0,['#271751','#8b47c8','#e296ff','#563691','#291845']));
  rect(width-3,rail+12,2,glassEnd-rail-11,lamp);
  for(let j=0;j<6;j++)rect(2,rail+24+(glassEnd-rail-46)*j/5,3,9,'#fff6d1',1);
  c.restore()
 }
 for(let k of stage.claws)if(k.g.visible){
  let x=project(k.g.position.x,0,k.g.position.z)[0]/u;
  const led=k.latch&&!home?'#ff433d':'#60ffef';
  rect(x-25,rail-7,50,23,'#170d3c',6);
  rect(x-22,rail-6,44,19,grad(x,rail-6,x,rail+13,steel),5);
  for(let a of [-1,1]){dot(x+a*16,rail+3,4.7,'#28184e');dot(x+a*16,rail+3,2,'#e7faff')}
  rect(x-10,rail-4,20,23,'#292343',4);rect(x-8,rail+1,16,5,led,2);rect(x-5,rail+12,10,3,'#a8a3c7');
 }
 if(!home){
  const flashing=timer>0&&toast&&v.t>0;
  const label=flashing?toast:R.worlds[v.world],sz=flashing?16:14;
  const y=rail+28,l=label.length*sz+30;
  rect(195-l/2,y-11,l,22,'#241144',9);
  c.font='900 '+sz+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=flashing?'#fff56d':'#ffe29d';c.fillText(label,195,y+1)
 }
 const base=home?bottom:safe;
 rect(0,base,390,H-base,grad(0,base,0,H,['#5b268b','#281657','#110e30']));
 rect(0,base-6,390,20,grad(0,base-6,0,base+14,shell));
 rect(0,base-3,390,2,hot?'#fff49b':'#fff7ea');
 if(home){
  for(let a of [-1,1])for(let j=0;j<3;j++)rect(193+a*(141+j*13),base+20,6,18,'#1c1439',2);
 }else{
  for(let side of [52,338])for(let j=0;j<4;j++)rect(side-24+j*14,base-2,9,7,grad(0,base-2,0,base+5,gold),2)
 }
 c.restore()
}
function draw(v,t,dt,me,home=false){
 frame(home,t,v);const out=!home&&v.phase==='outro',labels=[];
 const tools={w,h,deckCenter,railPx,depth,pitch,unit,project,c,text,album,edge,home,me,out};
 stage.update(v,t,tools);marker.visible=false;
 for(let p of v.players){
  const is=p.i===me,actor=cast[p.i],{root,doll,shadow}=actor,k=home?(p.i-me+8)%8:out?v.order.indexOf(p.i):p.i;
  root.visible=true;shadow.visible=true;
  let {x,y,z}=p,dir=p.angle,rot=0,scale=1,gy=R.ground(v,p),hold=false,hidden=false;
  const pose=stage.pose(v,p,t,k,tools);
  if(home||out){
    const order=[0,-1,1,-2,2,3,-3,4][k];hidden=k>2;
    x=order*1.95;z=k?-1.05:.04;y=0;dir=-x*.19;scale=k?1.13:1.52;
    if(out){x=order*2.77;z=k?-1:0;y=1.1;scale=k?1.31:1.91}
    gy=y
  }
  if(pose)({x=x,y=y,z=z,dir=dir,rot=rot,scale=scale,gy=gy,hold=hold,hidden=hidden}=pose);
  if(hidden){shadow.visible=root.visible=false;continue}
  if(home||out)actor.dir=dir;
  else actor.dir+=Math.atan2(sin(dir-actor.dir),cos(dir-actor.dir))*min(1,dt*14);
  root.position.set(x,y,z*depth);root.rotation.set(0,actor.dir,rot,'ZXY');root.scale.setScalar(scale);
  doll.pose(t,p,home,out,hold);
  shadow.position.set(x,gy+.043,z*depth);shadow.scale.setScalar(scale);shadow.visible=gy>-7;shadow.rotation.set(-PI/2,0,rot,'ZXY');
  if(!home&&!out){
    if(is&&gy>-7){marker.visible=true;marker.position.set(x,gy+.081,z*depth);marker.rotation.set(-PI/2,0,rot,'ZXY')}
    const [ax,ay]=project(x,y+2.34*scale,z);labels.push({x:ax,y:ay,is,p})
  }
 }
 stage.sign.visible=false;gl.render(scene,camera);c.clearRect(0,0,w,h);
 if(!album&&(!home||v.screen==='home'))cabinet(v,t,home);
 if(home)return;
 const k=w/390;
 if(!out)stage.overlay(v,t,tools);
 const points=[];labels.sort((a,b)=>b.is-a.is||b.y-a.y);
 for(let {x,y,is,p} of labels){
  y-=k*13;
  let style=stage.badge(v,p,is);
  if(!style)continue;
  x=R.clamp(x,k*23,w-k*23);
  for(let j=0;j<5&&points.some(o=>abs(o.x-x)<38*k&&abs(o.y-y)<23*k);j++)y-=24*k;
  if(!is&&y<edge+12*k)continue;
  points.push({x,y});bubble(style,x,max(edge+13*k,y),['#d31146','#7532c9','#008467','#ce5400','#1274d5','#de2e82','#c24c2f','#2753ae'][p.i],is,k)
 }
 for(let e of events){
   const win=e.type==='finish';e.age+=dt;const f=e.age/(win?2:.64);if(f>1)continue;
   let [x,y]=project(e.x,1.0,e.z);c.globalAlpha=min(1,2*(1-f));
   const splash=e.type==='splash',palette=splash?['#e4fdff','#77f2ff','#fff']:['#ffd62a','#ff5076','#36fddb','#fff'];
   for(let j=0;j<(win?115:9);j++){
    const a=j*2.4,r=unit*(1.21+.65*sin(j*7))*Math.sqrt(f);
    const xx=win?w*(.5+.54*sin(13*j)+.034*sin(f*6+j)):x+cos(a)*r;
    let yy=win?h*(1.57*f-.19-.29*cos(j*8)):y+sin(a)*r*.69+unit*(f*f*2.79-f*2.7);
    c.save();c.translate(xx,yy);c.rotate(a+f*5);c.fillStyle=palette[j%palette.length];
    if(splash){c.beginPath();c.ellipse(0,0,k*3.4,k*6,0,0,tau);c.fill()}
    else c.fillRect(-3*k,-4*k,6*k,9*k);c.restore()
   }
   c.globalAlpha=1
 }
 events=events.filter(e=>e.age<(e.type==='finish'?2:.64));
 timer-=dt;shake=max(0,shake-dt);

}
function print(v,t,me){
 let a=document.createElement('canvas');a.width=1050;a.height=842;let old=[w,h];w=1050;h=842;album=true;
 gl.setDrawingBufferSize(w,h,1);draw(v,t,0,me,true);a.getContext('2d').drawImage(gl.domElement,0,0);
 [w,h]=old;album=false;gl.setDrawingBufferSize(w,h,px);draw(v,t,0,me,true);return a
}
let priority=0;let worn='',zoom=1;
window.Stage={zoom:z=>zoom=z,dress(d,parts=d.parts){
 let key=parts.join();
 if(key!==worn){
  const lineup=PArts.roster(parts);
  lineup.forEach((n,i)=>{let b=cast[i+1];if(b.skin===n)return;PArts.discard(b.doll.root);b.doll=model(b.root,i+1,PArts.presets[n]);b.skin=n});
  let a=cast[0];PArts.discard(a.doll.root);a.doll=model(a.root,0,parts);worn=key}
 stage.dress(d)
},rotate:stage.rotate,resize,draw,print,project,flash(str,n=0){if(timer>0&&priority>n)return;priority=n;toast=str;timer=n>=4?1.31:.91},event(e,v,me){
 stage.event(e,v,me);if(e.a===me&&['trap','raid'].includes(e.type))events.push({...e,age:0});
 if((e.a===me||e.n===me)&&['splash','grab','shove','steal','push','bump'].includes(e.type))shake=.11
},clear(){timer=priority=0;layout();events=[];timer=shake=0;stage.reset()},get stats(){return gl.info.render}}
})();

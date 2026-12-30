(function(){
'use strict';
const T=THREE,R=Match,{abs,sin,cos,min,max,PI}=Math,tau=PI*2,{group,model,mesh,ell,cyl,box,hoop,line,batch,star,tex,colors}=PArts,$=id=>document.getElementById(id);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,175),gl=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'}),point=new T.Vector3(),fx=$('decor'),c=fx.getContext('2d');
const hemi=new T.HemisphereLight(0xfffbff,0xffcfcb,.79),sun=new T.DirectionalLight(0xfff2dd,.64),rim=new T.DirectionalLight(0xd6f4ff,.22);
sun.position.set(-4,10,5);rim.position.set(5,4,-5);scene.add(hemi,sun,rim);
const stage=Island(scene,hemi,sun);
const drop=new T.MeshBasicMaterial({map:tex(128,128,c=>{const a=c.createRadialGradient(64,64,8,64,64,64);a.addColorStop(0,'#2414339e');a.addColorStop(1,'#25153600');c.fillStyle=a;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false});
let mode="home",captain=false,suit="",quality=1,slow=0;
const cast=colors.map((_,i)=>{
 const root=group(scene),doll=model(root,i),shadow=mesh(scene,new T.PlaneGeometry(2.25,1.42),drop,0,0,0);shadow.rotation.x=-PI/2;
 return {root,doll,shadow,dir:0}
});
const marker=hoop(scene,0xfff329,0,0,0,.791,.077,true);marker.rotation.x=PI/2;
let w,h,px,unit,album=false,pitch=0,events=[],shake=0,timer=0,toast='',edge=0,fit=1,foot=.64;
function resize(){
 if(w===$('game').clientWidth&&h===$('game').clientHeight&&px===max(.78,min(1.86,devicePixelRatio||1,830/w)*quality)){layout();return}
 w=$('game').clientWidth;h=$('game').clientHeight;px=max(.78,min(1.86,devicePixelRatio||1,830/w)*quality);
 gl.setPixelRatio(px);gl.setSize(w,h,false);fx.width=Math.round(w*px);fx.height=Math.round(h*px);c.setTransform(px,0,0,px,0,0);layout()
}
function layout(){
 edge=$('strip').getBoundingClientRect().bottom;
 let logo=document.querySelector('.logo');if(logo.offsetHeight){
   let f=w/h>.61?.91:1;logo.style.transform='rotate(-4deg) scale('+f+')';logo.style.transformOrigin='50% 0';
   let a=logo.getBoundingClientRect().bottom;foot=min(.664,($('start').getBoundingClientRect().top-18-w*.081)/h);
   fit=R.clamp((foot*h-a-12)/(w*.53),.49,1.18)
 }
}
resize();new ResizeObserver(resize).observe($('game'));
function project(x,y,z){point.set(x,y,z).project(camera);return [(point.x+1)*.5*w,(1-point.y)*.5*h]}
function frame(home,t,v){
 const ease=x=>{x=R.clamp(x,0,1);return x*x*(3-2*x)};
 const three=v.cfg.boats===3?1-ease((v.t-18)/1.12):0;
 const final=ease((v.t-30)/1.24),race=v.phase==='race';
 const short=R.clamp((w/h-.51)/.2,0,1);
 pitch=home?(mode==="design"&&!album?(captain?.114:.473):mode==="shop"?.476:stage.angle):race?.86+.128*final-three*(.13+.202*short):stage.pitch;
 const span=home?(album?14.75:mode==='design'?captain?max(4.58,w/h*9.37):max(14.09,24*w/h):mode==='shop'?max(15.92,24*w/h):max(14.57,22*w/h)):race?max(11.24+.11*three-.09*final,(19.1+2.95*three-2.85*final)*w/h):stage.span;
 unit=w/span;
 let screen=home?(album?.594:mode==='design'?captain?.441:.309:mode==='shop'?.581:.533):(.5+max(0,edge/h-.19)*.22-.022*short);
 let off=(screen-.5)*h/unit-(stage.shift&&!home?stage.shift(v)*sin(pitch):0);
 const shift=shake*.47*sin(t*131);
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
function draw(v,t,dt,me,home=false){
 if(!home){slow=max(0,slow+(dt>.034?1:-1));if(slow>9&&quality>.56){quality*=.77;slow=0;resize()}}
 frame(home,t,v);const out=!home&&v.phase==='outro',labels=[];
 const tools={w,h,unit,project,c,text,album,edge,home,me,out};
 stage.update(v,t,tools);marker.visible=false;
 for(let a of cast)a.root.visible=a.shadow.visible=false;
 for(let p of v.players){
  const is=p.i===me,actor=cast[p.i],{root,doll,shadow}=actor,k=home?(p.i-me+v.players.length)%v.players.length:out?v.order.indexOf(p.i):p.i;
  root.visible=true;shadow.visible=true;
  let {x,y,z}=p,dir=p.angle,rot=0,scale=1,gy=R.ground(v,p),hold=false,hidden=false;
  const pose=stage.pose(v,p,t,k,tools);
  if(home||out){
    const order=[0,-1,1,-2,2,3][k];hidden=k>2;
    x=order*1.95;z=k?-1.05:.04;y=0;dir=-x*.19;scale=k?1.13:1.52;
    if(out){x=order*2.77;z=k?-1:0;y=1.1;scale=k?1.31:1.91}
    gy=y
  }
  if(pose)({x=x,y=y,z=z,dir=dir,rot=rot,scale=scale,gy=gy,hold=hold,hidden=hidden}=pose);
  if(hidden){shadow.visible=root.visible=false;continue}
  if(home||out)actor.dir=dir;
  else actor.dir+=Math.atan2(sin(dir-actor.dir),cos(dir-actor.dir))*min(1,dt*14);
  root.position.set(x,y,z);root.rotation.set(0,actor.dir,rot,'ZXY');root.scale.setScalar(scale);
  doll.pose(t,p,home,out,hold);
  shadow.position.set(x,gy+.043,z);shadow.scale.setScalar(scale);shadow.visible=gy>-7;shadow.rotation.set(-PI/2,0,rot,'ZXY');
  if(!home&&!out){
    if(is&&gy>-7){marker.visible=true;marker.position.set(x,gy+.081,z);marker.rotation.set(-PI/2,0,rot,'ZXY')}
    const [ax,ay]=project(x,y+2.34*scale,z);labels.push({x:ax,y:ay,is,p})
  }
 }
 gl.render(scene,camera);c.clearRect(0,0,w,h);
 if(home)return;
 const k=w/390;
 if(!out)stage.overlay(v,t,tools);
 if(!out&&v.t>38.8)for(let n=0;n<4;n++){
  let f=(v.t*1.29+n*.25)%1;
  c.globalAlpha=1-f;c.fillStyle=['#ffec4b','#ff5ba3','#7bffee','#ffffff'][n];
  for(let j=0;j<14;j++)c.fillRect(w*(n%2?.84:.16)+unit*2.4*f*cos(j*tau/14),h*(n<2?.34:.648)+unit*(f*2.4*sin(j*tau/14)+f*f),4*k,4*k);
 }
 c.globalAlpha=1;
 const points=[];labels.sort((a,b)=>b.is-a.is||b.y-a.y);
 for(let {x,y,is,p} of labels){
  y-=k*13;
  let style=stage.badge(v,p,is);
  if(!style)continue;
  x=R.clamp(x,k*23,w-k*23);
  for(let j=0;j<5&&points.some(o=>abs(o.x-x)<38*k&&abs(o.y-y)<23*k);j++)y-=24*k;
  if(!is&&y<edge+42*k)continue;
  points.push({x,y});bubble(style,x,max(edge+47*k,y),['#d31146','#7532c9','#008467','#ce5400','#1274d5','#de2e82'][p.i%6],is,k)
 }
 for(let e of events){
   const win=e.type==='finish';e.age+=dt;const f=e.age/(win?2:.64);if(f>1)continue;
   let [x,y]=project(e.x,1.0,e.z);c.globalAlpha=min(1,2*(1-f));
   const splash=e.type==='splash',palette=splash?['#e4fdff','#77f2ff','#fff']:['#ffd62a','#ff5076','#36fddb','#fff'];
   for(let j=0;j<(win?85:9);j++){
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
 if(timer>0&&toast&&w/h<.60&&!(w/h>.48&&v.cfg.boats===3&&v.t<18)){c.globalAlpha=min(1,timer*4);text(toast,w*.5,max(edge+w*.142,h*.241),w*.052*(1+.044*sin(14*timer)),'#fff271');c.globalAlpha=1}
}
function print(v,t,me){
 let a=document.createElement('canvas');a.width=1050;a.height=842;let old=[w,h];w=1050;h=842;album=true;
 gl.setDrawingBufferSize(w,h,1);draw(v,t,0,me,true);a.getContext('2d').drawImage(gl.domElement,0,0);
 [w,h]=old;album=false;gl.setDrawingBufferSize(w,h,px);draw(v,t,0,me,true);return a
}
function dress(d,parts,m,idx=d.open,who=false){
 mode=m;captain=who;stage.dress(d,parts,m,idx,who);
 let k=parts.slice(6).join('/');
 if(suit!==k){let a=cast[0];a.root.remove(a.doll.root);a.doll.root.traverse(o=>{if(o.material?.vertexColors)o.geometry.dispose()});a.doll=model(a.root,0,parts);suit=k}
}
window.Stage={dress,rotate:stage.rotate,resize,draw,print,project,flash(str){toast=str;timer=.95},event(e,v,me){
 stage.event(e,v,me);if(['finish','throw','sink','shove','splash','grab','free','push','catch','steal','egg','giant','bump','escape','rescue','drop','claw'].includes(e.type))events.push({...e,age:0});
 if((e.a===me||e.n===me)&&['splash','grab','shove','steal','push','bump'].includes(e.type))shake=.11
},clear(){layout();events=[];timer=shake=0;stage.reset()},get stats(){return gl.info.render}}
})();

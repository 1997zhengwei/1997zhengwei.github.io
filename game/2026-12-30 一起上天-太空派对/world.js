(function(){
'use strict';
const T=THREE,R=Rocket,{group,mesh,box,ell,tex,batch,hoop,star}=PArts;
const {PI,sin,cos,pow}=Math,tau=2*PI,$=id=>document.getElementById(id);
const gl=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:true,powerPreference:'high-performance'});
const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1,.13,105);
const light=new T.HemisphereLight(0xfffbf8,0xb4d4ff,.66);scene.add(light);
for(let [x,y,z,c,v] of [[-5,9,6,0xfff3cc,.64],[5,4,-7,0xfffaf1,.35]]){
 const l=new T.DirectionalLight(c,v);l.position.set(x,y,z);scene.add(l)
}
const breeze=Atoll.environment(scene),ships=[0,1,2].map(i=>Atoll.ship(scene,i));
const layer=OrbitArt.layers(scene),eventPaint=OrbitArt.events(scene);
const ledges=ships.map(({root},k)=>[0,1].map(i=>{
 const g=group(root);
 box(g,Atoll.deep[k],0,0,0,1,.117,.67);box(g,0xfff8eb,0,.065,0,1,.04,.66);box(g,Atoll.light[k],0,-.007,.335,1,.037,.025,true);batch(g);
 return g
}));
const team=Array.from({length:15},(_,i)=>PArts.model(scene,i)),looks=[team[0]];
function outfit(id,color=0){
 const ix=id+7*color;
 if(!looks[ix])looks[ix]=PArts.model(scene,0,id,color);
 team[0].root.visible=false;team[0]=looks[ix];equip(mods)
}

// One shared set of accessories follows the active outfit, even in photos.
let mods=[0,0,0];
const packs=new Map(),bubble=group(scene);
const orb=mesh(bubble,new T.SphereGeometry(1,22,14),new T.MeshBasicMaterial({color:0x5cf7ff,transparent:true,opacity:.24,depthWrite:false}),0,0,0);
const edge=hoop(bubble,0x7affff,0,0,0,1,.042,true);edge.material=edge.material.clone();
ell(bubble,0xffffff,-.45,.6,.66,.153,.063,.052,true).rotation.z=.55;
bubble.visible=false;
function equip(levels){
 mods=levels;
 const lv=mods[0],gold=lv===5;
 if(!packs.has(lv)){
  const g=group(scene);
  if(lv)for(let sign of [-1,1]){
   const x=sign*.567;
   cyl(g,gold?0xffc314:0x0951ba,x,1.03,-.21,.185,.98);
   cyl(g,0xfff9de,x,.99,-.23,.175,.28);
   cyl(g,gold?0xff9318:0xfa4446,x,1.58,-.21,.048,.25,.19);
   cyl(g,0x24346a,x,.5,-.23,.155,.15,.21);
   for(let j=1;j<lv;j++)box(g,0xffd53f,x,.62+.065*j,-.056,.16,.041,.03)
  }
  if(lv)batch(g);packs.set(lv,g)
 }
 for(const [k,g] of packs){
  g.visible=k===lv;
  if(g.visible&&g.parent!==team[0].root)team[0].root.add(g)
 }
}
const sha=tex(64,64,c=>{const g=c.createRadialGradient(32,32,1,32,32,32);g.addColorStop(0,'#16235eaa');g.addColorStop(.56,'#00194349');g.addColorStop(1,'#00194300');c.fillStyle=g;c.fillRect(0,0,64,64)});
const extras=team.map((p,i)=>{
 const pad=mesh(scene,new T.PlaneGeometry(1.31,.724),new T.MeshBasicMaterial({map:sha,transparent:true,depthWrite:false}),0,0,0);pad.rotation.x=-PI/2;
 const tube=group(scene);Atoll.ring(tube,0xff5622,0,0,0,.516,.149);
 for(let k=0;k<4;k++)mesh(tube,new T.TorusGeometry(.518,.158,7,5,.472),0xfff6c8,0,0,0).rotation.set(-PI/2,0,-.23+k*PI/2);
 batch(tube);return {pad,tube}
});
const mark=Atoll.ring(scene,0xffff6b,0,0,0,.452,.056,true);
const unit=(x)=>R.clamp(x,0,1),smooth=t=>unit(t)**2*(3-2*unit(t)),mix=(a,b,k)=>a+(b-a)*k;
const burstGeo=new T.SphereGeometry(1,6,4);
const batchFx=new T.InstancedMesh(burstGeo,new T.MeshLambertMaterial(),420);batchFx.frustumCulled=false;batchFx.setColorAt(0,new T.Color(0xffffff));scene.add(batchFx);
let pinBelow=false;
const frame=new T.Object3D(),v3=new T.Vector3(),tint=new T.Color();let fxN=0;
function blob(x,y,z,r,c,s=1){
 if(r<.005||fxN>=420)return;
 frame.position.set(x,y,z);frame.scale.set(r,r*s,r);frame.updateMatrix();
 batchFx.setMatrixAt(fxN,frame.matrix);batchFx.setColorAt(fxN,tint.setHex(c));fxN++
}
function toPixel(x,y,z){
 v3.set(x,y,z).project(cam);
 return [(v3.x+1)*W/2,(1-v3.y)*H/2]
}
// Render the 3D layer at a sustainable resolution. Text and touch targets stay in CSS pixels.
let W=0,H=0,px=0,quality=0,slow=0,rapid=0,hold=0,stamp=0;
const scales=[1,.8,.64,.5,.4];
function resize(){
 const el=$('game'),w=el.clientWidth,h=el.clientHeight;
 if(!w||!h)return;
 const native=Math.min(devicePixelRatio||1,2,900/w,Math.sqrt(1450000/(w*h)));
 const d=Math.min(native,Math.max(Math.min(1,330/w),native*scales[quality]));
 if(w===W&&h===H&&Math.abs(px-d)<.001)return;
 W=w;H=h;px=d;gl.setDrawingBufferSize(W,H,px);
 const back=Math.min(px,1.4,660/W);
 const sky=$('sky');sky.width=Math.round(W*back);sky.height=Math.round(H*back);
 cam.aspect=W/H;Firmament.invalidate()
}
function sample(ts){
 const ms=ts-stamp;stamp=ts;
 if(ms<=0||ms>1800||ts<hold)return;
 if(ms>22){slow+=ms>52?5:1;rapid=0}
 else{slow=Math.max(0,slow-2);rapid=ms<18?rapid+1:0}
 const before=quality;
 if(slow>=28&&quality<4)quality=Math.min(4,quality+(ms>52?2:1));
 else if(quality>0&&rapid>=280)quality--;
 if(before!==quality){hold=ts+1350;rapid=slow=0;resize()}
}
resize();new ResizeObserver(resize).observe($('game'));
function camera(y,close,t,home,dip=0){
 const p=.223-.173*close+.233*dip,d=16.8,w=mix(11.61,8.55,close)-5.19*dip,x=home?.19*sin(t*.91):0;
 cam.position.set(x,3.28+y+d*sin(p),d*cos(p)+2.55*dip);cam.lookAt(x,3.28+y,2.55*dip);
 cam.fov=Math.atan(w*H/(2*d*W))*360/PI;cam.updateProjectionMatrix();cam.updateMatrixWorld()
}
const homeSeats=[1,0,2,2,0,1,0,2],pivots=[],shipPoints=[];
const positions=new Int8Array(15),riders=new Int8Array(5);
function personSpace(i,seats){
 const k=seats[i],r=positions[i],n=riders[k+2];
 if(k===-2)return [0,0,25,0,.35];
 if(k===-1){
  const slot=(r+Math.floor(n/2))%n;
  return [0,(slot-(n-1)/2)*Math.min(1.19,8.04/Math.max(1,n-1)),.247,3.41,Math.min(.63,6.68/n)]
 }
 const width=n>9?5:n>6?4:3,row=Math.floor(r/width),cols=Math.min(width,n-row*width);
 const front=r%width,slot=cols%2===1?(front+Math.floor(cols/2))%cols:front;
 const off=(slot-(cols-1)/2)*(cols<3?.92:cols===3?.849:2.18/(cols-1));
 const scale=n<=3?[0,.797,.711,.601][n]:n<=6?.484:n<=9?.402:.325;
 return [k+1,off,1.137+row*(n<7?.787:n<10?.621:.513),1.559-.211*Math.abs(off)-row*.484,scale]
}
function pos(s,spaces){
 const [j,x,y,z,scale]=s;
 if(!j)return {x,y,z,scale};
 const v=spaces[j-1];return {x:v.x+x*cos(v.a)-y*sin(v.a),y:v.y+x*sin(v.a)+y*cos(v.a),z:v.z+z,scale}
}
function launchFx(f,k,r,fails,perfect,h){
 const x=(k-1)*3.45,base=k===1?.16:-.25;
 const smoke=unit((f-.49)/1.58);
 if(smoke>0&&smoke<1)for(let n=0;n<25;n++){
  const a=n*2.4,l=(.48+smoke*(.61+1.44*(n%7)/6));
  blob(x+l*sin(a),.39+.31*cos(n)*smoke+smoke*smoke*1.54,base+cos(a)*l,.52*(1-smoke)*unit(smoke*9),n%3?0xfffbf6:0xb8d3ed,1.15)
 }
 if(!fails&&f>.68){
  if(perfect)for(let n=0;n<6;n++)for(let i=0;i<9;i++){
   let a=(i+f*17%1)/9;
   blob(r.x+(n-2.5)*.162*(1+.27*a)+.092*sin(a*7-f*18)*a,r.y-.49-a*4.42,r.z+.39,.138*(1-a**3*.74),[0xff2888,0xff7440,0xffed2b,0x16ffb4,0x0acbff,0x9556ff][n],4.1)
  }
  for(let j=0;j<22;j++){
   let u=(j*.235+f*1.46)%1;
   blob(r.x+.46*sin(37*j)*u,r.y-u*3.6-.515,r.z+u*.39*cos(j*3),.28*sin(u*PI),perfect?[0xff416a,0xffab16,0xffff48,0x35ffba,0x19adff,0xc65aff][j%6]:u<.5?0xffb526:0xfff4df,1.55)
  }
 }
 if(fails&&f>1.66){
  const u=unit((f-1.66)/1.19);
  for(let j=0;j<58;j++){
   let a=j*2.4,d=u*(.7+j%7*.25)+.28,splashY=(.73+((j*13)%9)/3)*sin(PI*u);
   blob(x+cos(a)*d,splashY-.11,base+2.153+sin(a)*d,(1-u)*(.103+j%3*.083),h<.4?(j%3?0xffffff:0x78edff):[0xffdd50,0xff6993,0x66faff][j%3],1.48)
  }
 }
}
// Put all screen-space sparks, confetti and the cloud wipe into one dynamic
// WebGL mesh. This avoids compositing a third full-size canvas on every frame.
const particles=new T.BufferGeometry(),cap=288,vertices=new Float32Array(cap*4*3);
const rgba=new Float32Array(cap*4*4),indices=new Uint16Array(cap*6);
for(let n=0;n<cap;n++){
 const i=n*4;indices.set([i,i+1,i+2,i+2,i+3,i],n*6)
}
particles.setIndex(new T.BufferAttribute(indices,1));
const xy=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
const ink=new T.BufferAttribute(rgba,4).setUsage(T.DynamicDrawUsage);
particles.setAttribute('position',xy);particles.setAttribute('ink',ink);
const front=new T.Mesh(particles,new T.ShaderMaterial({
 transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,
 vertexShader:`attribute vec4 ink; varying vec4 tint; varying vec3 coin;
 void main(){
  tint=ink;
  float id=position.z;
  coin=vec3((id==2.||id==3.)?1.:-1.,id>2.?1.:-1.,min(id,1.));
  gl_Position=vec4(position.xy,0.,1.);
 }`,
 fragmentShader:`varying vec4 tint; varying vec3 coin;
 void main(){
  gl_FragColor=tint;
  if(coin.z>.5){
   vec2 p=coin.xy;
   float d=length(p);
   if(d>1.) discard;
   float a=abs(mod(atan(p.x,-p.y)+.62832,1.25664)-.62832);
   vec3 c=d>.91?vec3(.86,.39,.02):d>.71?vec3(1.,.95,.54):tint.rgb;
   if(d*cos(1.08-a)<.29)c=vec3(.91,.43,.018);
   gl_FragColor=vec4(c,1.);
  }
 }`
}));
front.frustumCulled=false;front.renderOrder=10000;scene.add(front);
let pieces=0;
function quad(x,y,wide,tall,angle,rgb,alpha=1,bottom=rgb,coin=false){
 if(pieces>=cap||alpha<=0)return;
 const ax=cos(angle)*wide/W,ay=-sin(angle)*wide/H;
 const bx=-sin(angle)*tall/W,by=-cos(angle)*tall/H;
 x=2*x/W-1;y=1-2*y/H;
 let v=pieces*12,c=pieces*16;pieces++;
 for(let j=0;j<4;j++){
  const a=j===0||j===3?-1:1,b=j<2?-1:1,color=j<2?rgb:bottom;
  vertices[v++]=x+a*ax+b*bx;vertices[v++]=y+a*ay+b*by;vertices[v++]=coin?j+1:0;
  rgba[c++]=(color>>16)/255;rgba[c++]=((color>>8)&255)/255;rgba[c++]=(color&255)/255;rgba[c++]=alpha
 }
}
function render(){
 front.visible=pieces>0;
 if(pieces){
  particles.setDrawRange(0,6*pieces);
  xy.updateRange.count=12*pieces;ink.updateRange.count=16*pieces;
  xy.needsUpdate=ink.needsUpdate=true
 }
 gl.render(scene,cam)
}
const sparkle=[0xfff8bf,0xff5e7d,0xfdfdff,0xffcf19],rain=[0xffee52,0xff5d8a,0x54fbef,0xfffef8],storm=[0xf66581,0xffe055,0x74efff,0xf476fc];
const blooms=[[.185,.37],[.86,.416],[.56,.243],[.33,.574]];
function fireworks(t,fly,high){
 pieces=0;
 if(fly<1.25||!high)return;
 for(let j=0;j<blooms.length;j++){
  let f=(fly-1.24-j*.344)/1.12;if(f<=0||f>=1)continue;
  const pos=blooms[j],x=pos[0]*W,y=pos[1]*H+f*f*W*.106;
  for(let k=0;k<36;k++){
   const a=k*tau/36,l=Math.sqrt(f)*W*(k%2?.119:.173),mid=l*(.8+.175*f);
   quad(x+cos(a)*mid,y+sin(a)*mid,l*(.4-.35*f)+.006*W,.0082*W,a,sparkle[(j+k)%4],1-f*f)
  }
 }
 for(let i=0;i<58;i++){
  const a=i*8.17,x=(i*.763%1)*W+sin(t*2+a)*.037*W,y=(i*.31%1-.63+(fly-1.67)*.57)*H;
  if(y>-.03*W&&y<H+.03*W)quad(x,y,.014*W,.029*W,a+t*5,rain[i%4],.96)
 }
}
let last=[],prevKey='';
// Reuse the confetti buffer. Each coin needs one quad and no DOM nodes.
function coins(f,b){
 const count=b.perfect?7+mods[2]*3:3+mods[2];
 const start=pivots[0];
 for(let j=0;j<count;j++){
  const u=(f-.79-j*.043)/.97;
  if(u<=0||u>=1)continue;
  const a=j*2.41,side=sin(PI*u),k=u*u;
  const x=mix(start[0],W*.866,k)+W*side*.34*cos(a);
  const y=mix(start[1],Math.min(40,H*.055),k)-side*H*(.12+.11*sin(a));
  const r=W*(mods[2]===5?.057:.043)*Math.min(1,u*9,(1-u)*9);
  const wide=r*(.34+.66*Math.abs(sin(u*8+a)));
  quad(x,y,wide*1.14,r*1.14,.14*sin(a+u*8),0xffe744,1,0xff9900,true)
 }
}
function draw(s,t,dt,me=0,home=false){
 dance.visible=lobby.visible=false;fxN=0;
 const seats=home?homeSeats:s.seats,nums=home?[3,2,3]:s.nums,fly=!home&&s.phase==='fly',f=fly?s.t:0;
 bubble.visible=false;
 const win=fly&&s.board.gain>0,hero=seats[me];
 const lifted=Math.max(0,f-.62),rise=lifted*lifted*3.85;
 const push=win?smooth((f-1.19)/.95):0;
 const dip=fly&&!win&&hero>=0?smooth((f-1.29)/1.006):0;
 const h=Firmament.altitude(home?null:s,f),world=home?0:s.cfg.world;
 const y=push*(rise-.066)-(h>.4?2.08:2.91)*dip,cx=(push+dip)*(hero-1)*3.45;
 light.color.setHex(h<1.54?0xfffbf8:h<2.62?0xffe5f4:0xdce7ff);
 light.groundColor.setHex([0xaad3ff,0xff97b5,0x6cf6ff,0xf699ff,0xffc2f1,0xcb9afb][world]);
 light.intensity=.66+.14*unit(h*.58);
 const velocity=win?smooth((f-.67)/.83)*(1-smooth((f-2.5)/.76)):0;
 Firmament.paint(t,h,world,velocity,false,quality);layer(t,h,world,y,f,false);
 camera(y+(home?(H/W<1.56?.03:-.26):0),push,t,home,dip);cam.position.x+=cx;cam.updateMatrixWorld();
 breeze(t,y,fly&&hero>=0?smooth((f-.44)/.84):0,h,win?smooth((f-.52)/.7):0,false);
 riders.fill(0);for(let i=0;i<seats.length;i++)positions[i]=riders[seats[i]+2]++;
 let spaces=[];
 for(let k=0;k<3;k++){
  const rocket=ships[k],has=nums[k]>0,fail=!home&&nums[k]>s.caps[k],
   load=fly&&has,crash=fail&&load,climb=load&&!fail;
  const a=crash?(f<.98?.136*sin(f*28):((k===2?-1:1)*smooth((f-.98)/.93)*2.5)):fail?.038*sin(t*17):home?.027*sin(t*2+k):0;
  const x=(k-1)*3.45+(crash?.12*sin(f*28):0)+(crash?(k===2?1:-1)*.54*smooth((f-.98)/.8):0),
   z=(k===1?.16:-.25),base=.056+.035*sin(t*3+k*1.85);
  const altitude=crash?base+.7*smooth((f-.61)/.56)-7.8*smooth((f-1.44)/.887):base+(climb?rise:0);
  const crew=riders[k+2],width=crew>9?5:crew>6?4:3;
  for(let row=1;row<=2;row++){
   const stage=ledges[k][row-1],size=Math.min(width,crew-width*row);stage.visible=size>0;
   if(size>0){stage.scale.x=Math.min(2.8,size*(width===3?.882:.72));stage.position.set(0,1.04+row*(crew<7?.787:crew<10?.621:.513),1.39-row*.484)}
  }
  let r=rocket.root;r.position.set(x,altitude,z);r.rotation.z=a;
  spaces.push({x,y:altitude,z,a});
  rocket.flame.visible=load&&f>.494&&(!fail||f<1.42);
  rocket.flame.scale.y=unit((f-.49)*5)*(1+.23*sin(t*54)+.64*push);
  rocket.beacon.visible=fail&&sin(t*19)>-.05;
  if(load)launchFx(f,k,r.position,fail,nums[k]===s.caps[k],h);
  shipPoints[k]=toPixel(x-sin(a)*rocket.top,altitude+rocket.top+.1,z);
  if(crash&&f>1.6)r.visible=altitude>-5;else r.visible=true;
 }
 eventPaint(s.event,t,fly?s.cfg.seconds+f:s.t,spaces,!home,fly);
 const key=home?'home':'game'+s.level+'-'+s.round;
 if(key!==prevKey){last=[];prevKey=key}
 for(let i=0;i<team.length;i++){
  if(i>=seats.length||seats[i]===-2){
   team[i].root.visible=extras[i].pad.visible=extras[i].tube.visible=false;continue
  }
  const k=seats[i],e=extras[i],model=team[i],dest=pos(personSpace(i,seats),spaces);
  const rescue=i===0&&fly&&s.board.rescue;
  const crash=!rescue&&fly&&k>=0&&nums[k]>s.caps[k];
  let l=last[i];
  if(!l)l=last[i]={...dest,from:dest,seat:k,age:1};
  if(l.seat!==k){
   l.from={x:l.x,y:l.y,z:l.z,scale:l.scale};l.age=0;l.seat=k;
  }
  l.age+=dt;const a=unit(l.age/(fly?.34:.315)),u=smooth(a),arc=sin(PI*a)*(1.54+.16*Math.abs(l.from.x-dest.x));
  l.x=mix(l.from.x,dest.x,u);l.y=mix(l.from.y,dest.y,u)+arc;l.z=mix(l.from.z,dest.z,u)+sin(PI*a)*.884;l.scale=mix(l.from.scale,dest.scale,u);
  const flop=crash&&f>.955,swim=flop&&f>=1.85;
  let spin=0;
  if(flop){
   const n=positions[i],v=unit((f-.955)/.922);
   const dir=n%2?-1:1;
   const origin=(k-1)*3.45;
   const many=nums[k]>4;
   let destx=origin+((many?n%3:n)-((many?Math.min(3,nums[k]-3*(n/3|0)):nums[k])-1)/2)*1.21;
   if(k===0&&destx< -4.83)destx=-4.83;if(k===2&&destx>4.83)destx=4.83;
   l.x=mix(origin+personSpace(i,seats)[1],destx,v)+dir*.48*sin(PI*v);
   l.y=mix(1.44,h>.7?-.2:-.55,v)+sin(PI*v)*2.137+.074*sin(10*t+i);
   l.z=mix(1.3,2.907+(n%2)*.361+(many?(n>=3?.79:-.73):0),v);spin=dir*v*tau;
   if(h>=.4){
    const bounce=Math.max(0,f-1.832);
    l.y+=v*(.26+Math.sin(bounce*1.41)*1.09);
    l.x+=.38*dir*Math.sin(bounce*2);
    spin+=dir*bounce*2.56;
   }
   l.scale=.74;
  }
  if(rescue){
   const u=smooth((f-.36)/.84);
   l.x=mix(l.x,(hero-1)*3.45,u);l.z=mix(l.z,2,u);
   l.y=mix(l.y,rise+1.38+.16*sin(t*6),u);l.scale=mix(l.scale,.86,u);
   bubble.visible=u>0;bubble.position.set(l.x,l.y+.86,l.z);
   bubble.scale.setScalar(u*(1.29+.045*sin(t*9)));
   edge.material.color.setHex(mods[1]===5?0xffce16:0x6effff);
   orb.material.color.setHex(mods[1]===5?0xffdb57:0x4dfaff)
  }
  const boosting=i===0&&fly&&s.board.bonus;
  if(boosting){
   const up=smooth((f-.69)/.78);
   l.x=mix(l.x,(hero-1)*3.45+.13*sin(t*6),up);
   l.y+=up*(1.59+.13*sin(t*7));l.z+=up*.62;l.scale=mix(l.scale,.84,up)
  }
  if(i===0&&mods[0]&&(!fly||win)){
   const fire=fly&&s.board.bonus,lv=mods[0],len=fire?1.33:.25+.055*lv;
   for(let dir of [-1,1])for(let j=0;j<(fire?7:lv);j++){
    const size=(fire?.142:.087)*l.scale;
    blob(l.x+dir*(.59+.027*j)*l.scale,l.y+(.43-len*(j+.6)/(fire?7:lv))*l.scale,l.z-.17,size,[0xff5531,0xffad12,0xfff432,0x53ffb6,0x48caff,0xb16aff,0xff60be][j],1.75+.36*sin(t*23+j))
   }
  }
  model.root.scale.setScalar(l.scale);
  const air=arc>.07||flop&&!swim;
  model.move({x:l.x,y:air?.11:0,z:l.z,vx:0,vz:0,stun:crash||swim||(!fly&&!home&&k>=0&&nums[k]>s.caps[k])?1:0,dash:0,stride:t*6,hx:0,hz:0},{a:0,p:.267,x:cx},t,home||fly&&!crash||k<0&&sin(t*3+i)>.716,false);
  model.root.position.set(l.x,l.y,l.z);
  model.root.rotation.z=rescue?0:spin+(k>=0&&!flop?spaces[k].a:0)+(swim?.143*sin(i+t*8):0);
  model.root.rotation.y=air?.436*sin(t*8):-.045*l.x;
  model.root.visible=true;e.pad.scale.setScalar(1);
  e.tube.visible=swim&&!win&&h<.4;e.tube.position.set(l.x,l.y+.571,l.z);e.tube.rotation.z=.072*cos(i+7*t);
  e.pad.visible=!boosting&&!rescue&&!flop&&a>.923&&model.root.visible;
  e.pad.position.set(l.x,l.y+.02,l.z);e.pad.rotation.y=0;
  if(i===me){
   mark.visible=!home&&!fly;mark.position.set(l.x,l.y+.035,l.z);mark.scale.setScalar(1+.062*cos(t*7));
  }
  if(i===0)pivots[i]=toPixel(l.x,l.y+l.scale*(i===1?2.56:2.31),l.z);
  if(i===0){
   pinBelow=k>=0&&!fly&&!home&&a>=.93&&riders[k+2]>=4;
   if(pinBelow)pivots[i]=toPixel(l.x,l.y-.17,l.z)
  }
 }
 if(fly&&!win&&f>1.94){
  for(let j=0;j<35;j++){
   const a=j*2.4,u=(j*.117+t*.59)%1;
   blob(cx+cos(a)*u*2.27,1.65+sin(a)*u*1.46,1.69,.052*(1-u),j%2?0xffef63:0xff76a9,1.4)
  }
 }
 batchFx.count=fxN;
 if(fxN){
  batchFx.instanceMatrix.updateRange.count=fxN*16;batchFx.instanceMatrix.needsUpdate=true;
  batchFx.instanceColor.updateRange.count=fxN*3;batchFx.instanceColor.needsUpdate=true
 }
 fireworks(t,f,win);
 if(fly&&s.board.earned&&f<2.9)coins(f,s.board);
 if(fly&&s.board.bonus&&f>.72&&f<3.1){
  for(let i=0;i<24;i++)quad(W*(i%2?.09:.91)+W*.078*sin(91*i),H*((i*.317+t*1.21)%1),W*.009,H*.085,0,[0xff52b2,0xffdf25,0x58ffff][i%3],.75)
 }
 if(!home&&s.secret){
  for(let j=0;j<72;j++){
   const x=(j*.827+t*.041)%1,y=((t*(.9+j%3*.38)+j*.69)%1);
   quad(x*W,y*H,.018*W,.035*W,t*8+j*3,storm[j%4])
  }
 }
 // A passing layer of vapour bridges the tracking camera and the next platform.
 if(!home&&s.phase!=='end'&&((fly&&f>3.27&&s.round<4&&s.distance<s.cfg.goal)||(!fly&&s.t<.28&&s.round>0))){
  const u=fly?smooth((f-3.27)/.28):1-smooth(s.t/.28);
  quad(W/2,H/2,W,H,0,h<2.4?0xe6f9ff:0x7eb8ff,u*.83,0xfffdf5)
 }
 render();
 return {point:pivots[me],below:pinBelow,ships:shipPoints}
}
// A single continuous 3D scene for landing, group dance, and a clean photo.
const dance=group(scene),lobby=group(scene),{cyl,line}=PArts;
const disc=group(dance),bunny=OrbitArt.rabbit(dance,0,1.01,-1.64),rig=group(dance),themes=[];
const themeColors=[0x48d9ff,0xff693d,0x61ffec,0xff38aa,0xffbc37,0xb07bff];
const INK=0x19295f;
cyl(disc,INK,0,-.43,0,5.8,.68,5.58,56);
cyl(disc,0x3c4cb3,0,-.076,0,5.78,.142,5.74,56);
for(let j=0;j<5;j++)Atoll.ring(disc,j%2?0xff4caa:0x41f2ff,0,.01,0,1.32+j*1.1,.046,true);
for(let i=0;i<40;i++){
 let a=i*PI/20;
 box(disc,i%2?0x55f9ff:0xff5fa2,5.77*sin(a),-.322,5.77*cos(a),.65,.258,.11,true).rotation.y=a;
 for(let j=1;j<=3;j++){
  let d=2.97+j*.74;box(disc,i%4?0xf6fcff:0xffdf5f,d*sin(a),.018,d*cos(a),.23,.023,.17,true).rotation.y=a
 }
}
box(rig,INK,0,.52,-1.78,2.86,1.02,1.52);
for(let i=0;i<13;i++)box(rig,[0xff64cc,0xffd833,0x54fff1][i%3],.201*(i-6),.64,-1.003,.128,.36+.25*sin(i*7),.055,true);
for(let a of [-1,1]){
 box(rig,INK,3.55*a,1.33,-2.68,1.38,2.88,1.24);
 for(let j=0;j<2;j++){
  let y=.82+1.36*j;
  ell(rig,0x111435,3.55*a,y,-2.056,.54,.54,.212);
  hoop(rig,a>0?0xffdb3b:0x29eeff,3.55*a,y,-2.036,.554,.052,true);
  ell(rig,0xe84f99,3.55*a,y,-1.87,.265,.265,.12)
 }
 cyl(rig,INK,4.64*a,2.73,-3.94,.097,5.62);
 for(let j=0;j<8;j++)ell(rig,j%2?0xff55a5:0x56f5ff,4.64*a,.5+j*.7,-3.89,.15,.15,.15,true)
}
const beamRoot=group(dance);
for(let a=0;a<6;a++){
 const g=group(beamRoot,(a%2?1:-1)*(2.95+.61*(a>>1)),.3,-3);
 const b=mesh(g,new T.CylinderGeometry(.95,.06,11,12,1,true),new T.MeshBasicMaterial({color:themeColors[a],transparent:true,opacity:.21,depthWrite:false,blending:T.AdditiveBlending}),0,5.52,0)
}
batch(disc);batch(rig);
cyl(lobby,0x172455,0,-.19,0,2,.49,1.82,52);cyl(lobby,0x469cfe,0,.059,0,1.97,.128);
Atoll.ring(lobby,0x65fff7,0,.133,0,1.77,.056,true);batch(lobby);
function theme(id){
 let g=themes[id];
 if(!g){
  g=themes[id]=group(dance);
  for(let a of [-1,1]){
   const o=OrbitArt.prop(g,id,1);o.position.set(a*3.54,3.672,-2.63);o.scale.setScalar(.756);
   if(id===1){const b=group(g,a*2.24,1.68,-1.49);line(b,0xe29b45,[-.68,0,0],[.68,0,0],.045);b.rotation.z=.64*a;
    for(let k=-1;k<=1;k++)box(b,k?0xff833a:0x83e347,k*.31,0,0,.24,.263,.27)}
  }
  for(let i=0;i<13;i++){
   let x=(i-6)*.764,y=5.28+.026*(i-6)**2;
   ell(g,i%2?themeColors[id]:0xffe957,x,y,-4.06,.125,.125,.125,true);
   if(i)line(g,0x796abc,[x-.764,5.28+.026*(i-7)**2,-4.06],[x,y,-4.06],.026);
   if(i%2)star(g,themeColors[id],x,y-.355,-4.061,.175,true)
  }
  batch(g)
 }
 themes.forEach((o,i)=>o.visible=i===id)
}
function showSpecial(studio){
 bubble.visible=false;dance.visible=!studio;lobby.visible=studio;mark.visible=false;
 ships.forEach(ship=>ship.root.visible=false);
 eventPaint({warn:0,at:1},0,0,[],false,false);
 for(let e of extras)e.tube.visible=e.pad.visible=false
}
let yaw=0;
function celebration(v,t,time,studio=false){
 showSpecial(studio);
 const id=studio?0:v.cfg.world,age=studio?8:time,zoom=smooth(age/1.2);
 const h=studio?4.48:5*(id+1);
 breeze(t,0,1,h,1,true);layer(t,h,id,0,0,true);
 Firmament.paint(t,h,id,0,true,quality);
 if(!studio&&age<2.01){
  const ship=ships[v.board?.k>=0?v.board.k:1],arrive=smooth(age/.77),bye=smooth((age-1.09)/.92);
  ship.root.visible=true;ship.flame.visible=age<.69||age>1.09;
  ship.flame.scale.y=.84+.22*sin(58*t);
  ship.root.position.set((1-arrive)*-4.8-7*bye,.37+(1-arrive)*9.25+11*bye,.85-1.4*bye);
  ship.root.rotation.z=.24*(1-arrive)+.61*bye;
 }
 const d=16.8,p=studio?.115:.274;
 let w=studio?(H/W<1.6?5.28:4.36):mix(13.8,10.76,zoom);
 const focus=studio?(H/W<1.6?.67:.95):mix(3.83,1.67,zoom);
 cam.position.set(0,focus+d*sin(p),d*cos(p));cam.lookAt(0,focus,0);cam.fov=Math.atan(w*H/(2*d*W))*360/PI;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 if(!studio){
  theme(id);
  beamRoot.children.forEach((o,i)=>o.rotation.z=.58*sin(i*.87+t*1.97));
  disc.rotation.y=t*.14;bunny.rotation.z=.119*sin(6*t);bunny.position.y=1.07+.117*Math.abs(sin(t*6));bunny.scale.setScalar(1.29);
 }
 let n=studio?1:v.cfg.n;
 for(let i=0;i<team.length;i++){
  const m=team[i],e=extras[i];m.root.visible=i<n;if(i>=n)continue;
  const j=(i-1)>>1,side=i%2?1:-1,back=j>=3,slot=back?j-3:j;
  let x=i?(back?.64+slot*.856:1.31+slot*1.107)*side:0;
  let z=i?(back?-.42+.36*slot:2.15-.56*slot):2.688;
  if(i&&n>11&&j===6){x=3.94*side;z=.25}
  if(studio)z=0;
  let size=studio?1.127:i?(back?.637:.758):1.112;
  let hop=studio?0:Math.max(0,sin(t*5.66+i*1.314))*(i?.32:.574)+4*(1-smooth((age-i*.027)/.71));
  let y=(studio?.14:back&&i?.604:.039)+hop;
  if(!studio&&age<2.7){
   const u=smooth((age-.69-i*.043)/.986);
   if(u<=.003){m.root.visible=false;continue}
   x*=u;z=mix(2.18,z,u);y=mix(1.49,y,u)+sin(PI*u)*(1.53+.54*(i%3));
   size*=.49+.51*u
  }
  if(id===2&&i)x+=.23*sin(t*3+i);
  m.move({x,y:hop,vx:0,vz:0,stun:0,dash:0,stride:t*8},{a:0,p:p,x:0},t,true,false);
  m.root.position.set(x,y,z);m.root.rotation.z=.113*sin(t*5+i);
  m.root.rotation.y=studio?yaw+.16*sin(t*2):-.068*x+.2*cos(t*4+i);m.root.scale.setScalar(size);
  e.pad.visible=true;e.pad.position.set(x,studio?.14:.044,z);e.pad.scale.setScalar(size)
 }
 batchFx.count=0;fireworks(t,studio?0:1.26+(age%2.3),!studio);render()
}
function souvenir(s,t){
 const can=document.createElement('canvas');can.width=1170;can.height=1380;
 Firmament.invalidate();gl.setDrawingBufferSize(W,H,1170/W);celebration(s,t,4.27);
 const c=can.getContext('2d'),w=can.width;
 const copy=src=>{const width=src.width,height=width*1.18;
 c.drawImage(src,0,src.height*.5-height*.5,width,height,0,0,w,1380)};
 copy($('sky'));copy(gl.domElement);
 c.textAlign='center';c.lineJoin='round';c.strokeStyle='#0e235c';c.lineWidth=19;
 function word(str,y,sz,col){
  c.font='1000 '+sz+'px "Microsoft YaHei",sans-serif';c.strokeText(str,585,y);c.fillStyle=col;c.fillText(str,585,y)
 }
 word('ROCKET PANIC  /  '+String(s.level).padStart(2,'0'),128,46,'#f7ffff');
 word(s.level%5===0?R.parties[s.cfg.world]:s.cfg.title+' · 到站！',255,92,'#ffeb54');
 word('一起上天！   '+s.distance+' 格   ·   '+s.perfect+' 次满载',1303,50,'#ffffff');
 gl.setDrawingBufferSize(W,H,px);return can
}
window.Stage={equip,outfit,draw,resize,sample,celebration,souvenir,turn(x){yaw=x},get stats(){return gl.info.render}};
})();

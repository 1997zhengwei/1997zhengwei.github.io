(function(){
const T=THREE,{mesh,group,cyl,ell,box,line,star,hoop,batch,model}=PArts;
const R=Brawl,$=id=>document.getElementById(id),{sin,cos,abs,PI}=Math,TAU=PI*2;
const gl=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'}),overlay=$('decor'),c=overlay.getContext('2d');
const cam=new T.OrthographicCamera(-6,6,12,-12,.1,100),scene=new T.Scene();
cam.position.z=30;
const sun=new T.DirectionalLight(0xfff0dc,.8);sun.position.set(-5,8,5);scene.add(sun);
scene.add(new T.HemisphereLight(0xffffff,0xe1cfff,.86));
const rim=new T.DirectionalLight(0xffefeb,.36);rim.position.set(4,1,-4);scene.add(rim);
scene.fog=new T.Fog(0xbdeaff,32,62);
const sky=BSky(scene),play=group(scene);
const paint=[[0xff2152,0xff7435,0xff164a],[0xf337cc,0xff6dd1,0x9b3bfd],[0x05d792,0x21dedb,0x00b78c],[0x1673fc,0x3563f3,0x19c5ff]];
paint.push([0xffbf00,0xff7417,0xffdc34],[0xac4aff,0xd772fc,0x7c54fd],[0x20e7ff,0x5ab5ff,0x00ca9e],[0xff6833,0xff9b32,0xfa386c],[0x373190,0x854aef,0xe837aa],[0xffcf24,0xf93d28,0xffcf24]);
const ink=['#ff2350','#ee35ad','#00c88b','#1976ff'];
const hull=new T.SphereGeometry(1,16,12),pos=hull.attributes.position;
for(let i=0;i<pos.count;i++){
 const y=pos.getY(i),f=1+.135*y-.085*Math.max(0,-y);
 pos.setXYZ(i,pos.getX(i)*f,y,pos.getZ(i)*f)
}
hull.computeVertexNormals();
// Batch all moving balloons, highlights, stars, knots and cords by geometry.
const instances=new Map(),balloons=[],white=new T.Color(0xffffff);
function register(root){
 const parts=[];
 root.traverse(o=>{
  if(!o.isMesh)return;
  const key=o.geometry.id+'-'+o.material.type;
  if(!instances.has(key)){
   const mat=o.material.clone();mat.color.copy(white);
   if(mat.isMeshPhongMaterial)mat.emissive.setHex(0x090710);
   const batch=new T.InstancedMesh(o.geometry,mat,80);
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage);batch.frustumCulled=false;
   batch.setColorAt(0,white);batch.count=0;scene.add(batch);instances.set(key,batch)
  }
  parts.push([o,instances.get(key)]);o.visible=false
 });
 balloons.push({root,parts})
}
function syncBalloons(){
 for(const b of instances.values())b.count=0;
 play.updateMatrixWorld(true);
 for(const {root,parts} of balloons){
  if(!root.visible||!root.parent.visible)continue;
  for(const [o,b] of parts){
   b.setMatrixAt(b.count,o.matrixWorld);b.setColorAt(b.count++,o.material.color)
  }
 }
 for(const b of instances.values()){
  b.instanceMatrix.updateRange.count=b.count*16;b.instanceColor.updateRange.count=b.count*3;
  b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=!!b.count
 }
}
function bubble(g,color,n,collect=false){
 const root=group(g),orb=group(root);
 const coat=new T.MeshPhongMaterial({color,specular:0x554357,shininess:29,emissive:new T.Color(color).multiplyScalar(.094)});
 const m=mesh(orb,hull,coat,0,0,0);m.scale.set(.418,.5,.412);
 ell(orb,0xfffdfb,-.166,.255,.308,.101,.046,.029,true).rotation.z=.72;
 ell(orb,0xffffff,-.258,.108,.314,.034,.04,.019,true);
 cyl(orb,color,0,-.517,0,.029,.095,.083,9);
 if(n===0)star(orb,0xfff7c2,.038,.039,.418,.147,true).rotation.z=-.14;
 const cord=cyl(root,0x61365c,0,0,0,.013,1,.013,5);
 if(collect)register(root);
 const a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0);
 return {root,orb,repaint(rgb){coat.color.setHex(rgb)},at(x,y,z,scale){
  orb.position.set(x,y,z);orb.scale.setScalar(scale);orb.rotation.z=-.28*x;
  a.set(.064*x,.762,-.21);b.set(x,-.49*scale+y,z);
  cord.position.lerpVectors(a,b,.5);cord.scale.y=b.distanceTo(a);cord.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
 }}
}
const accessories=[];
function wings(parent,id){
 if(!accessories[id]){
  const g=group(parent);accessories[id]=g;
  const pair=[[0,0],[0xffffff,0x90dfff],[0x1265ff,0x66ffff],[0x7414c8,0xff4091],[0xff2822,0xffd328],[0xffab08,0xfffbb7],[0x2160ef,0x75fffe],[0xff4291,0xffd45d],[0xffbb12,0xfffcca]][id];
  if(id===8){
   const disc=hoop(g,pair[0],0,.48,-.63,1.28,.052);disc.scale.y=.92;
   hoop(g,0xffeed0,0,.48,-.62,1.17,.016);
   for(let j=0;j<16;j++){
    let a=j*PI/8;
    const ray=cyl(g,pair[j%2],1.37*sin(a),.48+1.27*cos(a),-.6,.013,j%2?.29:.57,.102,6);
    ray.rotation.z=-a
   }
  }
  if(id)for(const s of [-1,1]){
   if(id===1)for(let j=0;j<4;j++)ell(g,pair[j%2],s*(.45+.19*j),.48+.13*j,-.37,.28,.32-.028*j,.12);
   else if(id===7){
    for(const a of [1,-1]){
     const x=s*.89,y=.5+.44*a;
     for(let j=0;j<3;j++)ell(g,[0x6f1fc4,0xff56ad,0xffda74][j],x,y,-.45+.09*j,.48-.13*j,(a>0?.81:.54)-.14*j,.085).rotation.z=-a*s*.73;
     star(g,0xffffb1,x,y,-.14,.13)
    }
   }else if(id===6||id===8){
    for(let j=0;j<5;j++){
     const x=s*(.76+.137*j),y=.09+j*.243;
     const f=cyl(g,pair[j%2],x,y,-.41,.016,.99+.08*j,.194,5);f.rotation.z=-s*(1.44-j*.22);
     star(g,pair[1],x,y,-.216,.086)
    }
   }else for(let j=0;j<3;j++){
    const a=s*(.75-.26*j);
    box(g,pair[j%2],s*(.78-.08*j),.28+.27*(2-j),-.32,.98-.19*j,.208,.145).rotation.z=a;
    box(g,pair[1],s*(.81-.08*j),.325+.27*(2-j),-.238,.86-.19*j,.058,.029).rotation.z=a
   }
  }
  if(id)batch(g)
 }
 for(const [n,g] of accessories.entries())if(g){g.visible=n===id;if(g.visible&&g.parent!==parent)parent.add(g)}
}
const dyes=[paint[0],[0xff82dd,0xffd9ee,0xe352ff],[0x13bfff,0x6263ff,0x13eeed],[0x7d30ff,0xef107a,0x302080],[0xff3820,0xffcd15,0xff7413],[0xffcf19,0xff992d,0xffe780],[0x06c4d4,0x5567ff,0x66ffbe],[0xff56a2,0xffd630,0x39f0ec],[0x7123fb,0x1ae5ff,0xff42b2]];
function pilot(i,look=0){
 const root=group(play),doll=model(root,i?[0,1,4,2,3,5,4,2,3,0][i]:[0,1,3,5,0,3,4,5,3][look],look,i===0),bunch=(i?paint[i]:dyes[look]).map((k,n)=>bubble(root,k,n,true));
 doll.root.scale.setScalar(.69);
 let swing=0,offset=0;
 function update(p,t,dt,mode){
  const title=mode==='hero'||mode==='cheer';
  const lean=R.clamp(p.vx*.113,-1,1);
  swing+=(-lean*.324-swing)*Math.min(1,dt*8);
  offset+=(-R.clamp(p.vy*.018,-.185,.12)-offset)*Math.min(1,dt*7);
  doll.pose(t,lean,mode,title?(i===1?1:-1):-.132*p.x);
  const z=mode==='dive'?.28:0;
  for(const [j,b] of bunch.entries()){
   b.root.visible=j<p.hp;if(!b.root.visible)continue;
   const side=p.hp===2?(j?1:-1):j===0?0:j===1?-1:1;
   const dx=(p.hp===3?.646:.397)*side;
   const dy=(p.hp===3&&side?2.194:2.506)+(i===1?.108:0);
   b.at(dx+swing+.054*sin(t*2.73+j+i),dy+offset+.049*cos(t*3.69+j+i*.8),side?-.24:-.067,p.hp===1?1.095:1);
  }
 }
 return {root,update,style(parts){
  doll.dye(parts[1]);wings(doll.hip,parts[2]);bunch.forEach((b,j)=>b.repaint(dyes[parts[3]][j]))
 }}
}
const team=Array.from({length:10},(_,i)=>pilot(i,[0,0,0,0,2,3,2,4,3,5][i])),closet=[team[0]];
let gear=[0,0,0];
function outfit(parts,levels){
 const id=parts[0];
 gear=levels;team[0].root.visible=false;
 if(!closet[id])closet[id]=pilot(0,id);
 team[0]=closet[id];team[0].style(parts)
}
const clouds=[0,1].map(i=>{
 const g=group(play);
 for(const [x,y,r] of [[-1.4,-.01,.56],[-.82,.28,.72],[.01,.42,.882],[.8,.18,.748],[1.424,-.047,.486],[-.43,-.008,.76],[.36,-.117,.692]]){
  ell(g,0xffffff,x,y,.13*cos(x*2),r,r*.946,.49)
 }
 ell(g,0xf8faff,0,-.347,0,1.61,.489,.648);
 for(let d of [-1,1]){
  ell(g,0x5a6ea8,d*.301,.178,.822,.056,.103,.021,true);
  ell(g,0xffa0b5,d*.456,.013,.821,.112,.055,.015,true)
 }
 ell(g,0x6672a5,0,.021,.823,.072,.052,.021,true);
 batch(g);return g
});
const prize=group(play),gold=bubble(prize,0xffbd07,1);gold.at(0,0,0,1.26);gold.root.children[1].visible=false;
const cross=group(prize,0,.023,.543);
box(cross,0xfffbea,0,0,.03,.448,.145,.05,true);box(cross,0xfffbea,0,0,.03,.145,.448,.05,true);
for(const a of [-1,1])for(let j=0;j<3;j++)ell(prize,0xfffff9,a*(.545+.064*j),.12-.119*j,0,.277-.058*j,.088,.096,true).rotation.z=a*.436;
let album=false,w,h,u,base,topGap,px,shake=0,banner='',bannerLife=0,pool=[],fxAge=0;
let scale=1,lag=0,good=0,cool=0;
function adapt(dt){
 if(cool>0){cool-=dt;return}
 lag=dt>.023?lag+1:Math.max(0,lag-2);good=dt<.018?good+1:0;
 if(lag>=14&&scale>.5||good>=300&&scale<1){
  scale=R.clamp(scale+(lag>=14?-.25:.25),.5,1);lag=good=0;cool=2;resize()
 }
}
function resize(){
 const root=$('game');w=root.clientWidth;h=root.clientHeight;
 const css=getComputedStyle(document.documentElement),inset=key=>parseFloat(css.getPropertyValue('--lp-host-safe-'+key))||parseFloat(css.getPropertyValue('--safe-'+key))||0;
 topGap=Math.max(71,.107*h)+inset('top')+.1224*w+3;const bottom=Math.max(55,.112*h+inset('bottom')*.58);
 u=Math.min(w/12.1,(h-topGap-bottom)/14.1);
 base=topGap+.5*(h-topGap-bottom)+6.98*u;
 px=Math.max(.85,scale*Math.min(2,devicePixelRatio||1,880/w));gl.setDrawingBufferSize(w,h,px);
 overlay.width=Math.round(w*px);overlay.height=Math.round(h*px);c.setTransform(px,0,0,px,0,0);
 cam.left=-6.05;cam.right=6.05;cam.top=6.05*h/w;cam.bottom=-cam.top;cam.updateProjectionMatrix()
}
resize();new ResizeObserver(resize).observe($('game'));
function xy(x,y){return [w*.5+x*u,base-y*u]}
function tag(text,x,y,k,fill='#fff',stroke='#202667'){
 c.save();c.translate(x,y);c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';c.font='1000 '+k+'px "Microsoft YaHei","PingFang SC",Arial,sans-serif';
 c.strokeStyle=stroke;c.fillStyle=fill;c.lineWidth=k*.27;c.strokeText(text,0,k*.083);c.strokeText(text,0,0);c.fillText(text,0,0);c.restore()
}
function star2(x,y,r,color,rot,n=5){
 c.beginPath();for(let j=0;j<n*2;j++){let a=rot+j*PI/n,l=r*(j%2?.49:1);c.lineTo(x+sin(a)*l,y-cos(a)*l)}c.closePath();c.fillStyle=color;c.fill()
}
function ring(x,y,r,col,width){
 c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
function flash(m){banner=m;bannerLife=1.035}
function event(e,v,me){
 if(e.type==='pop')shake=e.a===me||e.b===me?.144:.04;
 if(['pop','puff','gain','fall','finish'].includes(e.type))pool.push({...e,age:0});
 const own=e.a===me,hit=e.b===me&&e.type==='pop';
 if(own&&e.type==='pop'){
   const n=v.players[me].chain;
   flash((!v.players[e.b].hp?'淘汰 '+R.names[e.b]:n>1?n+' 连踩！':'踩爆了！')+'  +'+e.loot+' 金币')
 }
 if(e.type==='duel')flash('最后 7 秒 · 护盾缩短！');
 if(hit)flash(v.players[me].hp?'被踩了！  −1':'气球全破了！');
 if(own&&e.type==='gain')flash('补回气球  +1');
 if(own&&e.type==='wind')flash('高空逆风！');
 if(own&&e.type==='hide'&&bannerLife<.4)flash('藏进云里！')
}
function clear(){pool=[];shake=bannerLife=0;banner=''}
function drawEffects(t,dt,me){
 for(let e of pool){
  e.age+=dt;let a=e.age;let [x,y]=xy(e.x,e.y);
  const win=e.type==='finish',fall=e.type==='fall';
  if(fall){if(a>.86){const r=(a-.86)/.46,y=base+.55*u;c.globalAlpha=Math.max(0,1-r);for(let k=-3;k<4;k++){c.fillStyle='#fff';c.beginPath();c.arc(x+u*k*r*.87,y-sin(PI*r)*u*(1.07-.094*k*k),u*.68,0,TAU);c.fill()}}}
  else{
   let f=a/(win?1.48:.84);c.globalAlpha=Math.min(1,Math.max(0,(1-f)*1.55));
   if(!win&&a<.38){
    if(e.type==='pop')star2(x,y,u*(1.57-a*3.6)*(e.a===me||e.b===me?1:.55),'#fff8b1',a*.33,12);
    ring(x,y,u*(.56+a*3.68),'white',u*.127*(1-a/.38))
   }
   for(let j=0;j<(win?76:e.a===me||e.b===me?21:9);j++){
    const beta=j*2.39,r=(.22+Math.sqrt(f)*2.35)*(1+.255*cos(j*17));
    let xx=win?w*(.5+.535*sin(j*31)+.034*cos(j+f*15)):x+sin(beta)*r*u;
    let yy=win?h*(1.5*f-.15-.4*sin(j)):y+cos(beta)*r*u+u*2.75*f*f;
    const color=['#fff','#ffe507',ink[e.b]||'#ff3f76','#41edcd','#ff588b'][j%5];
    if(!win&&j%4===1)star2(xx,yy,u*.234,'#ffdf18',f*7);
    else{c.save();c.translate(xx,yy);c.rotate(beta+f*12);c.fillStyle=e.type==='puff'?'white':color;c.fillRect(-u*.068,-u*.123,u*.136,u*.242);c.restore()}
   }
  }
  c.globalAlpha=1
 }
 pool=pool.filter(e=>e.age<(e.type==='finish'?1.49:e.type==='fall'?1.31:.86));
 bannerLife-=dt;
 if(bannerLife>0){
  c.globalAlpha=Math.min(1,bannerLife*3.5);
  tag(banner,w*.5,topGap+w*.062,w*.052*(1+.1*sin(bannerLife*8)),banner.includes('被')?'#ffbac9':'#fff56d');c.globalAlpha=1
 }
}

function draw(v,t,dt,me,title=false){
 if(!title)adapt(dt);
 const hero=v.players[me],height=12.1*h/w,unit=12.1*u/w;
 const tremor=shake*Math.sin(t*98);
 c.clearRect(0,0,w,h);
 sky(t,height,title,title?.09*sin(t*.83):-.043*hero.x,v.cfg.world,v.cfg.r);
 play.scale.setScalar(title?1:unit);play.position.set(tremor,title?0:(h*.5-base)*12.1/w+.65*tremor,0);
 shake=Math.max(0,shake-dt);
 clouds.forEach((g,i)=>{let b=R.cloud(v.t,i);g.visible=!title;g.position.set(b.x,b.y,-1.6);if(!title){const [x,y]=xy(b.x,b.y);for(let j=0;j<3;j++){const a=t*.977+j*2.09;star2(x+u*1.49*sin(a),y+u*.975*cos(a),u*(.135+.064*cos(j+t*3)),'#fff',.008,4)}}});
 const b=v.prize;prize.visible=!!b&&!title;
 if(prize.visible){
  prize.position.set(b.x,b.y+.102*sin(t*5),1);
  prize.rotation.z=.112*sin(t*4.9);
  const [x,y]=xy(b.x,b.y);
  for(let j=0;j<5;j++)star2(x+sin(j*1.256+t)*u*1.032,y+cos(j*1.256+t)*u*1.032,u*(.092+.044*sin(j+t*8)),'#fff048',.3,4)
 }
 for(let i=0;i<team.length;i++){
  if(i>=v.players.length){team[i].root.visible=false;continue}
  let p=v.players[i],o=team[i],g=o.root,mine=i===me;
  g.visible=true;g.rotation.set(0,0,0);
  if(title){
   let index=(i-me+v.players.length)%v.players.length;
   if(index>2){g.visible=false;continue}
   const fitting=!album&&$('game').dataset.mode==='wardrobe',mapView=!album&&$('game').dataset.mode==='atlas';
   if(mapView&&index!==0){g.visible=false;continue}
   if(fitting&&index!==0){g.visible=false;continue}
   const hero=index===0,z=hero?1.66:0,side=index===1?-1:1;
   let scale=album?(hero?2.55:1.45):Math.min(hero?2.78:1.51,height*(hero?.127:.078));
   if(fitting)scale=Math.min(2.94,height*.132);
   if(mapView)scale=Math.min(2.14,height*.097);
   g.scale.setScalar(scale);
   g.position.set(hero?-.04:side*4.14+.143*sin(t+side),album?(hero?-3.51:-2.92):height*(hero?-.194:side===1?-.153:-.17)+.148*sin(t*2.62+index*2),z);
   if(fitting)g.position.y=-.102*height;
   if(mapView)g.position.y=-.093*height;
   g.rotation.z=(hero?-.096:side*.23)+.052*sin(t*2.1+i);g.rotation.y=hero?.245:-side*.542;
   o.update({hp:3,x:g.position.x,vx:0,vy:0},t,dt,hero?'hero':'cheer');
   continue
  }
  let [x,y]=xy(p.x,p.y),z=mine?1.31:.056*i;
  const extra=R.clamp((w/12.1/u-1)*.32,0,.105);
  g.scale.setScalar(mine?1+extra:1+extra-.019*(v.players.length-5));g.position.set(p.x,p.y-.95*extra,z);
  const age=p.out?v.t-p.out+v.finish*.02:0;
  if((p.hide&&!mine)||age>1.1){g.visible=false;continue}
  if(p.out){
    g.position.y+=2.97*age-17.36*age*age;g.position.x+=.625*sin(age*11);
    g.rotation.set(.213*sin(age*6),age*9,age*8);g.scale.setScalar(1-.46*age)
  }
  let mode=p.out?'fall':p.stun?'ow':p.diving?'dive':p.bounce?'bounce':v.phase!=='fight'&&R.place(v,i)===1?'cheer':'float';
  o.update(p,t,dt,mode);
  if(!p.hp)continue;
  if(v.wanted===i&&!p.hide){
   const a=y-3.36*u;
   c.save();c.translate(x,a);c.scale(u*.56,u*.56);c.beginPath();
   c.moveTo(-.76,.34);c.lineTo(-1,-.64);c.lineTo(-.39,-.24);c.lineTo(0,-.94);c.lineTo(.39,-.24);c.lineTo(1,-.64);c.lineTo(.76,.34);c.closePath();
   c.lineWidth=.16;c.strokeStyle='#703258';c.fillStyle='#ffdf32';c.fill();c.stroke();c.restore();
   star2(x,a,u*.129,'#ff3b61',0)
  }
  if(mine&&gear[0]&&p.vy>1&&!p.bounce){
   for(let side of [-1,1])for(let k=0;k<=gear[0];k++)star2(x+side*u*(.27+.025*k),y+u*(.04+k*.117),u*(.143+.035*sin(14*t+k)),['#ff814a','#ffe769','#60fff0','#2f8bff','#a956ff','#ff67e9'][k],t*4,4)
  }
  if(mine&&gear[1]&&p.diving)ring(x,y,u*(.42+.07*gear[1]),'#fff364',2+gear[1]*.55);
  if(p.shield>0){
   c.save();c.translate(x,y-1.37*u);c.scale(.82,1.08);ring(0,0,u*1.496,'#ffffffdc',2.2);ring(0,0,u*1.423,mine&&gear[2]?'#ffdf52':'#58e5ffd1',1.53);
   c.beginPath();c.arc(0,0,u*1.49,-PI/2,TAU*Math.min(1,p.shield/(mine?3.94-.23*v.cfg.r+gear[2]*.25:2.38))-PI/2);c.strokeStyle='#35aaff';c.lineWidth=3.55;c.stroke();c.restore()
  }
  if(p.diving||p.bounce||p.wind){
   for(let j=-2;j<=2;j++){
    const d=p.bounce?-1:1,x0=x+j*.355*u,y0=y-(p.bounce?-.12:2.263)*u;
    c.strokeStyle=j%2?'#ffffffe7':p.wind?'#90bbff':'#fff167';c.lineWidth=j%2?u*.13:u*.067;c.lineCap='round';
    c.beginPath();c.moveTo(x0,y0);c.lineTo(x0,y0-d*u*(.65+.454*sin(23*t+j*7)));c.stroke()
   }
  }
 }
 if(!title&&hero.hp&&v.phase==='fight'){
  const [x,y]=xy(hero.x,hero.y),target=R.can(hero)?R.aim(v,hero):-1;
  if(target!==-1){
   const q=v.players[target],[ex,ey]=xy(q.x,q.y+2.55);
   c.save();c.lineWidth=3;c.setLineDash([.113*u,.191*u]);c.lineDashOffset=-t*u*1.91;c.strokeStyle='#fff';
   c.beginPath();c.moveTo(x,y+u*.14);c.lineTo(ex,ey);c.stroke();c.restore();
   const rr=u*(.997+.08*sin(t*9));
   for(let j=0;j<4;j++){
    let ang=j*PI*.5+t*.6;c.beginPath();c.arc(ex,ey,rr,ang,ang+.918);c.lineCap='round';
    c.strokeStyle='#9b3762';c.lineWidth=u*.185;c.stroke();c.strokeStyle='#fff749';c.lineWidth=u*.105;c.stroke()
   }
   c.fillStyle='#fff330';c.strokeStyle='#392679';c.lineWidth=1.4;
   const ay=ey-rr-3+.072*u*sin(t*12);c.beginPath();c.moveTo(ex-.256*u,ay-.245*u);c.lineTo(ex,ay);c.lineTo(ex+.256*u,ay-.245*u);c.closePath();c.fill();c.stroke()
  }
  if(hero.hide){c.fillStyle='#eeffff76';c.beginPath();c.ellipse(x,y-1.45*u,1.1*u,1.54*u,0,0,TAU);c.fill()}
  const n=hero.x>2?-1:1;
  const bx=x+n*u*(hero.hp>1?1.211:1.06),by=y-u*1.59;
  c.fillStyle='#ffef3a';c.strokeStyle='#1a2864';c.lineWidth=2;
  c.beginPath();c.arc(bx,by,u*.412,0,TAU);c.fill();c.stroke();
  c.beginPath();c.moveTo(bx-n*u*.37,by-u*.145);c.lineTo(bx-n*u*.657,by+.117*u);c.lineTo(bx-n*u*.34,by+.172*u);c.fill();c.stroke();
  tag(hero.hide?'隐':'你',bx,by+.023*u,.495*u,'#132460','#ffef36')
 }
 if(!title)drawEffects(t,dt,me);
 syncBalloons();gl.render(scene,cam)
}
function print(v,t,me){
 const canvas=document.createElement('canvas');canvas.width=1050;canvas.height=855;
 album=true;gl.setDrawingBufferSize(w,h,1152/w);
 draw(v,t,.016,me,true);const src=gl.domElement;canvas.getContext('2d').drawImage(src,0,(src.height-src.width*.814)/2,src.width,src.width*.814,0,0,1050,855);
 album=false;gl.setDrawingBufferSize(w,h,px);draw(v,t,.016,me,true);return canvas
}
window.Sky={outfit,draw,clear,event,flash,resize,print,fromX(x){return R.clamp((x-$('game').getBoundingClientRect().left-w/2)/u,-R.limit,R.limit)},get stats(){return gl.info.render},xy};
})()

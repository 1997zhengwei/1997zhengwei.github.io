(function(){
const T=THREE,R=Cake,$=id=>document.getElementById(id),{sin,cos,abs,PI}=Math,tau=PI*2;
const {group,ell,box,cyl,hoop,mesh,model,batch,star}=PArts;
const {street,layer,crown,single,glove,roller,shadow,ring,add,hazardDisc,palette}=Patisserie;
const gl=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'}),scene=new T.Scene(),cam=new T.PerspectiveCamera(52,1,.2,100);
const light=new T.DirectionalLight(0xffecd0,.702);light.position.set(-6,9,5);scene.add(light);
const rim=new T.DirectionalLight(0xffeecf,.236);rim.position.set(5,4,-6);scene.add(rim);
scene.add(new T.HemisphereLight(0xfffafe,0xffccf0,.698));scene.fog=new T.Fog(0xffecdf,25,57);
const streetPose=street(scene),items=group(scene);
const fx=$('decor'),c=fx.getContext('2d'),point=new T.Vector3(),colors=['#ef2257','#843be6','#079c86','#e97806','#b4207b','#d59408','#6d56ba','#3066be','#803946','#543490'];
let w,h,px,feet,ratio,focus,album=false,shake=0,timer=0,toast='',events=[],edge=0;
let fit=1,quality=1,slow=0,mode='home',turn=0,shop,shopLevel=-1,chefView=false,king=-1,world=0;
const studio=group(scene),pod=group(studio),spin=group(pod),display=group(studio);
let exhibit,recordKey,dessert,signature='',tailor='';
cyl(pod,0xe72b6a,0,-.27,0,1.24,.5,1.17,48);
cyl(pod,0xfffee9,0,-.048,0,1.293,.135,1.27,48);
ring(pod,0xffb72e,0,.014,0,1.21,.041);batch(pod);
const samples=[];
function dress(d,parts,screen,n=5,chef=false){
 mode=screen;chefView=chef;turn=0;
 if(shopLevel!==d.open){if(shop)scene.remove(shop);shopLevel=d.open;shop=add(scene,Sugar.bakery(d.open),0,0,-4.39)}
 let prize=(d.showcase||d.parts).join(',')+':'+d.best;
 if(prize!==recordKey){
  recordKey=prize;exhibit?.dispose();exhibit=Sugar.stack(studio,d.showcase||d.parts);
  const n=Math.min(10,d.best||4);exhibit.g.position.set(.396,1.16,-3.15);exhibit.g.scale.setScalar(.847);exhibit.update(n,Math.min(.398,1.65/n),0)
 }
 let key=parts.slice(0,5).join('');
 if(key!==signature){
  signature=key;dessert?.dispose();dessert=Sugar.stack(spin,parts);cast[0].replace(parts);
  for(let m of samples)m.dispose();samples.length=0;
  for(let a of [-1,1]){
    let m=Sugar.stack(display,parts);samples.push(m);m.g.position.set(a*2.39,1.15,-3.11);m.g.scale.setScalar(.638);m.update(3,.33,0)
  }
 }
 key=parts.slice(5).join('');
 if(tailor!==key){tailor=key;cast[0].tailor(parts)}
 dessert.update(n,Math.min(.424,2.8/n),0);
}
function fitCover(){
 const logo=document.querySelector('.logo');if(!logo.offsetHeight)return;
 const y=logo.offsetTop,area=.697*h-y-16;
 const factor=R.clamp((area-.36*h)/(.269*w),.77,w/h>.61?.9:1);
 logo.style.transform='rotate(-4deg) scale('+factor+')';logo.style.transformOrigin='50% 0';
 fit=R.clamp((area-.271*w*factor)/(h*(w/h>.63?.377:.405)),.72,1)
}
function resize(){
 w=$('game').clientWidth;h=$('game').clientHeight;px=Math.max(.78,Math.min(1.8,devicePixelRatio||1,820/w)*quality);
 gl.setPixelRatio(px);gl.setSize(w,h,false);fx.width=Math.round(w*px);fx.height=Math.round(h*px);
 c.setTransform(px,0,0,px,0,0);fitCover();edge=$('strip').getBoundingClientRect().bottom
}
resize();new ResizeObserver(resize).observe($('game'));
function project(x,y,z){
 point.set(x,y,z).project(cam);return [(point.x+1)*.5*w,(1-point.y)*.5*h]
}
function camera(p,home,out,t){
 const aspect=w/h;
 let dist=22.8,width=14.06;
 let pitch=Math.atan(.603/aspect*width/dist);
 if(p.score>15)width+=Math.min(1.25,(p.score-15)*.089);feet=.731;focus=.043*p.x;
 if(home){
  pitch=.144;dist=11.4;width=album?8.38:R.clamp(11.63*aspect,5.63,8.56)/fit;
  feet=album?.871:.657;focus=0;
  if(!album){
   width=mode==='shop'?Math.max(8.57,13.25*w/h)*(shopLevel===0?.866:1):mode==='design'?Math.max(4.1,9.3*w/h):Math.max(6.62,11.84*w/h);
   feet=mode==='design'?.486:mode==='shop'?(shopLevel===0?.607:shopLevel<3?.628:.68):.663;
   pitch=mode==='design'?.265:.168;dist=mode==='design'?9.8:12.3
  }
 }else if(out){pitch=.267;dist=16.6;width=12.97;feet=.717;focus=0}
 ratio=w/width;
 cam.position.set(focus+shake*sin(t*104),dist*sin(pitch),dist*cos(pitch));
 cam.rotation.set(-pitch,0,0);
 cam.aspect=aspect;cam.fov=360/PI*Math.atan(width/(aspect*dist*2));
 cam.updateProjectionMatrix();cam.projectionMatrix.elements[9]=2*feet-1;
 cam.updateMatrixWorld()
}
function character(i){
 const root=group(scene),lift=group(root);let doll=model(lift,i);
 const crownObj=add(lift,Sugar.special('royal')),punch=add(lift,glove()),bubble=ell(lift,0xaaffff,0,1.3,0,1.26,1.39,1.25);
 bubble.material=new T.MeshBasicMaterial({color:0x70ffff,transparent:true,opacity:.269,depthWrite:false});
 const plate=group(lift,0,2.167,0),stabilizer=group(plate);
 for(let j=0;j<5;j++){
  let a=(j-2)*.488;
  star(stabilizer,0xffe03b,.92*sin(a),.014,-.936*cos(a),.107,true).rotation.y=PI-a
 }
 const guard=ring(plate,0xffc300,0,.039,0,.963,.033);
 const magnet=ring(root,0x22ffff,0,.086,0,1.156,.057);

 let cake=Sugar.stack(plate,Array(9).fill(i%7),i>0),portraitCake,compact;
 function replace(style){cake.dispose();cake=Sugar.stack(plate,style)}
 function tailor(style){
  lift.remove(doll.root);doll.root.traverse(o=>{if(o.isMesh&&o.material.vertexColors)o.geometry.dispose()});
  doll=model(lift,i,style)
 }
 const sh=shadow(root,.107,.146,2.45,1.25);
 const halo=group(root,0,.045,0),outline=ring(halo,0x8f2c54,0,0,0,1.014,.119),rim=ring(halo,0xffee22,0,.057,0,1.009,.091);
 rim.material=new T.MeshBasicMaterial({color:0xffee22});
 function update(p,home,out,slot,me,t,n){
  const show=home||out,hero=home&&slot===0;
  root.visible=home?(album?slot<3:slot===0&&(mode!=='design'||chefView)):!out||slot<3;if(!root.visible)return;
  let isMe=i===me;
  let x=p.x,z=p.z,y=0,spin=PI-p.vx*.038,scale=isMe?.9:.715;
  if(home){
   scale=hero?1:.796;x=hero?0:(slot===1?-1:1)*(album?2.89:R.clamp(2.36+.87*(w/h-.5),2.24,2.78));
   z=hero?0:-2.43;spin=hero?.108:-x*.176;
   n=hero?4:slot===1?2:3;
   if(!album){scale=mode==='shop'?.89:mode==='design'?1.2:1.02;spin=turn+.09*sin(t);if(mode==='shop'){x=-2.28;scale=.683;z=.6;spin+=.247}if(mode==='design')n=0}
   else if(hero)n=Math.min(7,Math.max(1,p.score));
  }else if(out){
   x=[0,-3.38,3.38][slot];z=slot===0?0:-1.09;n=Math.min(n,10);y=[.67,.38,.2][slot];
   spin=-x*.059;scale=slot===0?1:.84
  }else if(p.stun>0||p.shield>.79+.156*p.lv[3]){
   const u=R.clamp((1.42+.156*p.lv[3]-p.shield)/.63,0,1);
   spin+=PI*(1-cos(u*tau))*.5;y=.45*sin(PI*u)
  }
  if(!show&&p.jump)y=1.66*sin(PI*p.jump/(world===5?1.9:1));
  root.scale.setScalar(scale);root.position.set(x,0,z);
  lift.rotation.y=spin;lift.position.y=y+(out?.153*abs(sin(t*5+i)):0);
  halo.visible=!home&&isMe;rim.material.color.setHex(p.shield&&!show?0x90ffff:0xffec19);
  doll.pose(t,p,home,out);
  plate.position.y=2.18+(show?.022*sin(t*4+i):abs(sin(t*14.5+i))*.066);
  const tilt=show?.084*sin(t*2.79+i*3.6):p.tilt*.522*cos(spin);
  plate.rotation.z=-tilt*.42;
  const height=home?Math.min(.399,2.17/n):Math.min(.39,(isMe?5.65:4.32)/Math.max(1,n));
  const fresh=!show?R.clamp(1-(last-p.last)*3.66,0,1):0;
  const detailed=i>0&&show,low=i>0&&!show&&quality<.76;
  if(low&&!compact)compact=Sugar.compactCake(plate,i);
  if(compact)compact.g.visible=low;
  if(detailed&&!portraitCake)portraitCake=Sugar.stack(plate,Array(9).fill(i%7));
  if(portraitCake)portraitCake.g.visible=detailed;
  cake.g.visible=!low&&!detailed&&!(home&&chefView&&mode==='design');
  (low?compact:detailed?portraitCake:cake).update(n,height,tilt,fresh);
  const tip=tilt*n*height*.859;
  crownObj.visible=!home&&(out?slot===0:king===i);
  crownObj.position.set(0,3.14+n*height+.061*sin(4*t),0);
  bubble.visible=!show&&!!p.bubble;
    guard.visible=p.lv[1]>0;guard.rotation.y=t;
  stabilizer.children.forEach((o,j)=>o.visible=j<p.lv[1]);
  stabilizer.rotation.y=show?PI:0;
  bubble.visible=bubble.visible||(!show&&p.shield>0&&p.lv[3]>0);
  bubble.scale.setScalar(1+.04*p.lv[3]);bubble.material.opacity=p.bubble?.269:.094+.026*p.lv[3];
  punch.visible=!show&&!!(p.power||p.dash);
  punch.scale.setScalar(p.power?.885:.534+.038*p.lv[0]);
  punch.rotation.z=(p.vx<0?-1:1)*1.11;
  punch.position.set((p.vx<0?1:-1)*.96,1,.102);
  magnet.visible=!show&&!!(p.mag||p.fire||p.lv[2]||p.shield);
  magnet.scale.setScalar(p.mag?2:1+.086*p.lv[2]);
  if(magnet.visible)magnet.material=p.fire?flame:p.shield?armor:pull;
  const dx=sin(tilt*.42)*(n*height)+tip;
  return {pos:project(x+dx*scale*cos(spin),y+(2.967+n*height)*scale,z),foot:project(x,0,z),p}
 }
 return {root,update,replace,tailor}
}
const flame=new T.MeshBasicMaterial({color:0xff6032}),armor=new T.MeshBasicMaterial({color:0x92faff}),pull=new T.MeshBasicMaterial({color:0x00eac8});
const stand=group(scene);
for(let [x,y,no] of [[0,.663,1],[-3.38,.376,2],[3.38,.192,3]]){
 const z=x?-1.09:0;
 cyl(stand,0xe02f69,x,y/2,z,1.53,y,1.63);
 cyl(stand,0xffd254,x,y-.026,z,1.562,.076);
 star(stand,0xffefb8,x,y/2,z+1.59,.39/no)
}batch(stand);
const cast=Array.from({length:10},(_,i)=>character(i));let last=0;
const pools={},count={};
function spawn(kind){
 const g=group(items);let art;
 if(kind.startsWith('lite')){
   art=group(g);
   let golden=kind==='litegold';
   cyl(art,golden?0xffad00:0xff3d6e,0,.306,0,.679,.366,.679,12);
   cyl(art,0xffffcd,0,.477,0,.69,.166,.683,12);
   cyl(art,0xf42b49,0,.706,0,.174,.328,.257,8);
   if(golden)for(let a of [-1,1])star(art,0xffb600,a*.411,.832,0,.31);
   batch(art)
  }else if(['belt','jump','wave','bouquet','gift'].includes(kind)){art=add(g,Sugar.special(kind))}
 else if(kind==='super'){art=group(g);for(let i=0;i<3;i++)single(art,'gold').position.y=i*.526;star(art,0xffd104,0,2.199,0,.48)}
 else if(kind==='roll'||kind==='glove'){
  art=add(g,kind==='glove'?glove():roller(),0,kind==='roll'?.637:0);
  g.add(hazardDisc(kind))
 }else if(kind==='syrup'){
   art=group(g,0,.024,0);
   ell(art,0x673128,0,0,0,1.147,.06,1.063);
   for(let j=0;j<7;j++)ell(art,0x803021,.867*sin(j*2.72),.015,.67*cos(j*2.72),.46,.055,.526);
   for(let j=-1;j<=1;j++)box(art,0xffc792,j*.38,.093,.124,.063,.027,.648).rotation.y=.412;
   batch(art)
 }else{
  art=single(g,kind);
  const base=ring(g,kind==='gold'?0xffbe11:0x07d5b7,0,.072,0,.815,.072);
  base.material=new T.MeshBasicMaterial({color:kind==='gold'?0xffb311:0x12dfba});
  ring(g,0xffffff,0,.052,0,.928,.038);shadow(g,0,.14,2.14,1.71)
 }
 return {g,art}
}
function props(v,t){
 for(let k in pools){count[k]=0;for(let obj of pools[k])obj.g.visible=false}
 for(let o of v.objects){
  if(quality<.76&&o.z-v.dist>24)continue;
  const key=quality<.76&&['cake','gold','drop'].includes(o.kind)?'lite'+o.kind:o.kind,k=count[key]||0;count[key]=k+1;
  const a=pools[key]||(pools[key]=[]),{g,art}=a[k]||(a[k]=spawn(key));
  const z=v.dist-o.z;
  g.visible=true;g.position.set(o.x,0,z);
  if(o.kind==='belt')art.rotation.y=o.x>0?PI:0;
  if(o.kind==='roll')art.rotation.x=t*6.34;
  else if(o.kind==='glove'){art.rotation.z=.128*sin(t*6.2+o.x);art.scale.y=1+.078*cos(t*9.382+o.x)}
  else if(R.food(o)){
   art.rotation.y=.544*sin(t*3+o.id);
   const age=o.kind==='drop'?R.clamp((v.t-o.born)/.619,0,1):1;
   art.position.set((o.orig-o.x||0)*(1-age),.21+.099*cos(t*4.2+o.id)+(1-age)*((o.height||0)*.282+2.12)+1.57*sin(PI*age),-z*(1-age));
   art.rotation.z=age<1?age*2*PI:0
  }
 }
}
function tag(str,x,y,size,fill='#fff',stroke='#702149'){
 c.textAlign='center';c.textBaseline='middle';c.font='1000 '+size+'px "Microsoft YaHei",Arial';c.lineJoin='round';c.strokeStyle=stroke;c.lineWidth=size*.24;
 c.strokeText(str,x,y+1);c.strokeText(str,x,y);c.fillStyle=fill;c.fillText(str,x,y)
}
function mark(data,v,me,t){
 const scale=Math.min(1.72,w/390),mine=v.players[me],k=R.target(v,mine);
 let labels=[];
 data.sort((a,b)=>(b.p.i===me)-(a.p.i===me)||b.pos[1]-a.pos[1]);
 for(let {pos,foot,p} of data){
  const is=p.i===me,big=is?1.09:1.0,side=scale*big;let x=pos[0],y=pos[1]-13*side;
  let a=is?31:13,b=11,z=x;
  x=R.clamp(x,a*side+3,w-a*side-3);
  const near=()=>labels.find(l=>abs(l.x-x)<a*side+l.r+2*scale&&abs(l.y-y)<26*scale);
  let q;while((q=near()))y=q.y-27*scale;
  if(y<edge+17*scale&&!is)continue;
  if(is)y=Math.max(y,edge+43*scale);
  if(p.i===king)tag('♛',x,y-21*side,21*side,'#ffe440','#773212');
  labels.push({x,y,r:a*side});
  c.save();c.translate(x,y);c.scale(side,side);
  const color=is?'#ffe947':colors[p.i];
  c.beginPath();c.roundRect(-a,-b,2*a,b*2,b);c.lineWidth=2;c.strokeStyle=is?'#631c45':'#fff';c.stroke();c.fillStyle=color;c.fill();
  c.beginPath();c.moveTo(-4,10);c.lineTo(0,16);c.lineTo(4,10);c.fill();
  c.fillStyle=is?'#501939':'white';c.font='1000 '+(is?14:13)+'px "Microsoft YaHei",Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(is?'你 · '+p.score:p.score,0,1);c.restore();
  if(p.i===k&&R.ready(mine)&&v.t>1.4){
   let [ax,ay]=foot;
   const r=(.667+.093*cos(7*t))*ratio;
   c.beginPath();c.ellipse(ax,ay,r*1.3,r*.526,0,0,tau);c.strokeStyle='#ff5476';c.lineWidth=2.38*scale;c.setLineDash([4*scale,4*scale]);c.stroke();c.setLineDash([])
  }
 }
 if(mine.score>=26){let [ax,ay]=project(mine.x,0,mine.z);for(let j=0;j<14;j++){c.fillStyle=['#fc4598','#ffe431','#22ffde','#8f65ff'][j%4];c.fillRect(ax+ratio*sin(t*5+j)*.58,ay+(t*120+j*11)%103,4,5)}}
 if(mine.shield>0)return;
 const danger=v.objects.find(o=>{if(o.kind==='jump'||o.kind==='belt')return false;
   const d=o.z-v.dist;
   return !R.food(o)&&!(o.used&(1<<me))&&d>.55&&d<8.8&&Math.abs(mine.x-R.center(o,v.t+d/v.speed))<R.width(o)
 });
 if(danger){
   const d=danger.z-v.dist,x=R.center(danger,v.t+d/v.speed);
   let [ax,ay]=project(x,2.18,-d);
   ay=Math.min(ay,...labels.filter(l=>abs(l.x-ax)<l.r+14*scale).map(l=>l.y-32*scale));
   ay=Math.max(ay,edge+17*scale);
   c.save();c.translate(ax,ay);c.scale(scale,scale);c.lineJoin='round';
   c.beginPath();c.moveTo(0,-12);c.lineTo(12,9);c.lineTo(-12,9);c.closePath();
   c.lineWidth=6;c.strokeStyle='#fff';c.stroke();c.lineWidth=3;c.strokeStyle=c.fillStyle='#ec1947';c.stroke();c.fill();
   tag('!',0,1,16,'#fff','#db0936');c.restore()
 }
}

function flash(str){toast=str;timer=1.02}
function event(e,v,me){
 if(['dash','finish','slip'].includes(e.type)===false)events.push({...e,age:0});
 if(e.a===me||e.type==='hit'&&e.b===me){
  if(['hit','smash','tip'].includes(e.type))shake=.137;
  if(e.type==='hit'&&e.b===me)flash('撞掉 '+e.n+' 层！');
  else flash(({gift:R.gifts[e.n]+'！',royal:'守冠  +8 金币',bounce:'弹跳！',block:'护盾挡住了！',hit:R.names[e.b]+'撞了你  −'+e.n,smash:'撞上障碍  −1',tip:'甩掉一层！',cake:'奶油蛋糕  +1',steal:'抢到一层！',save:'捡回来啦  +1',slip:'巧克力打滑！',gold:'金色蛋糕  +'+e.n,dash:'冲撞！'})[e.type]||'')
 }
 if(e.a===me&&['cake','gold','steal','save'].includes(e.type)){
   const n=v.players[me].score;
   for(let k of [10,20,30])if(n>=k&&n-e.n<k){flash(k+' 层！'+(k===30?'梦幻蛋糕！':'继续守住！'));events.push({...e,age:0,type:'celebrate'})}
 }
 if(e.type==='finish'){events.push({...e,age:0});flash('送达！')}
}
function effects(v,dt,me,home){
 for(let e of events){
  let win=e.type==='finish'||e.type==='celebrate';e.age+=dt;let f=e.age/(win?2.26:.72);
  let [x,y]=project(e.x,2.32+e.n*.186,0);const gained=['cake','gold','steal','save'].includes(e.type);
  c.globalAlpha=R.clamp((1-f)*1.68,0,1);
  if(!win&&f<.44){
    c.beginPath();c.arc(x,y,ratio*(.39+f*2.56),0,tau);c.strokeStyle=gained?'#fff748':'#fff';c.lineWidth=3;c.stroke()
  }
  for(let j=0;j<(win?quality<.76?40:86:quality<.76?4:10);j++){
   const speed=(1.15+.626*sin(j*63))*Math.sqrt(f)*ratio,a=j*2.4;
   let xx=win?w*(.5+.54*sin(j*9)+.031*sin(j+f*7)):x+sin(a)*speed;
   let yy=win?h*(f*1.63-.18-.44*cos(j)):y+cos(a)*speed+ratio*(f*f*2.84-f*1.8);
   c.save();c.translate(xx,yy);c.rotate(a+7*f);
   c.fillStyle=win?['#ffe44d','#ff5f93','#00e5c5','#fff'][j%4]:gained?(j%3?'#fff868':'#fff'):(j%3?'#fffcf1':'#fa5b85');
   if(!win&&!gained){c.beginPath();c.ellipse(0,0,.098*ratio,.178*ratio,0,0,tau);c.fill()}
   else if(j%3===0){c.beginPath();for(let k=0;k<10;k++){let r=(k%2?.11:.223)*ratio;c.lineTo(r*cos(k*.628),r*sin(k*.628))}c.closePath();c.fill()}
   else c.fillRect(-ratio*.064,-ratio*.138,ratio*.128,ratio*.276);
   c.restore()
  }
  c.globalAlpha=1
 }
 events=events.filter(e=>e.age<(e.type==='finish'||e.type==='celebrate'?2.27:.73));timer-=dt;
 if(timer>0&&toast){
   c.globalAlpha=Math.min(1,3*timer);
   tag(toast,w/2,Math.max(edge+w*.048,h*.244),w*.052*(1+.063*sin(timer*12)),toast.includes('−')?'#ffadbb':'#fff771');c.globalAlpha=1
 }
}
// Group repeated, opaque meshes like roadside props, pickups and plate ornaments.
const bundles=new Map(),merged=new T.Group();scene.add(merged);
function renderBatches(){
 merged.visible=false;
 for(const m of bundles.values()){m.count=0;m.visible=false}
 let list=[];
 scene.updateMatrixWorld();
 scene.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.material.transparent||o.material.map||!o.material.vertexColors)return;
  let id=o.geometry.id;
  let b=bundles.get(id);
  if(!b){
   if(!o.userData.shared)return;
   b=new T.InstancedMesh(o.geometry,o.material,48);b.frustumCulled=false;b.instanceMatrix.setUsage(T.DynamicDrawUsage);bundles.set(id,b);merged.add(b)
  }
  if(b.count<48){b.setMatrixAt(b.count++,o.matrixWorld);list.push(o)}
 });
 for(let o of list)o.visible=false;
 merged.visible=true;
 for(let b of bundles.values())if(b.count){b.visible=true;b.instanceMatrix.needsUpdate=true}
 gl.render(scene,cam);
 for(let o of list)o.visible=true;
 merged.visible=false
}
function draw(v,t,dt,me,home=false){
 const p=v.players[me],out=!home&&v.phase!=='race';
 last=v.t;camera(p,home,out,t);
 stand.visible=out;king=v.king;world=v.cfg.world;
 streetPose(v.dist,home,out,world,quality<.76);
 shop.visible=home;
 if(home){shop.position.x=mode==='shop'&&!album?.396:0;shop.rotation.y=mode==='shop'&&!album?sin(t*.56)*.082:0}
 display.position.x=shop.position.x;studio.visible=home;exhibit.g.visible=mode==='shop'&&!album;exhibit.g.rotation.y=t*.44;display.visible=home;
 pod.visible=home&&!album&&mode==='design'&&!chefView;spin.rotation.y=turn+.36*t;
 items.visible=!home&&!out;
 if(items.visible)props(v,t);
 const arr=[];
 for(let i=0;i<cast.length;i++){
  const q=v.players[i];if(!q){cast[i].root.visible=false;continue}
  let a=cast[i].update(q,home,out,out?v.order.indexOf(i):(i-me+v.players.length)%v.players.length,me,t,q.score);if(a)arr.push(a)
 }
 if(!home&&dt>0){slow=Math.max(0,slow+(dt>.034?1:-1));if(slow>8&&quality>.54){quality*=.78;slow=0;resize()}}
 light.intensity=!home&&v.t>=32?.82+.08*sin(9*t):.702;
 if(home)gl.render(scene,cam);else renderBatches();c.clearRect(0,0,w,h);
 if(!home){
   if(!out)mark(arr,v,me,t);
   effects(v,dt,me);
   shake=Math.max(0,shake-dt);
 }
}
function print(v,t,me){
 const can=document.createElement('canvas');can.width=1050;can.height=842;
 const oldW=w,oldH=h;w=1050;h=842;album=true;
 gl.setDrawingBufferSize(w,h,1);draw(v,t,.001,me,true);can.getContext('2d').drawImage(gl.domElement,0,0);
 album=false;w=oldW;h=oldH;gl.setDrawingBufferSize(w,h,px);draw(v,t,.001,me,true);return can
}
window.Stage={dress,rotate(x){turn+=x},draw,resize,print,event,flash,clear(){fitCover();events=[];shake=timer=0;edge=$('strip').getBoundingClientRect().bottom},get stats(){return gl.info.render},fromX(x){return R.clamp((x-$('game').getBoundingClientRect().left-w/2)/ratio+focus,-R.limit,R.limit)},project}
})();

function Island(scene,hemi,sun){
 const T=THREE,R=Match,{sin,cos,PI,abs,min,max,sqrt}=Math,tau=PI*2,{mesh,batch,group,cyl,ell,box,line,hoop,star,tex}=PArts,W=0xfffdf3,N=0x143262,Y=0xffc21b,P=0xff4538;
 const wall=(p,c,x,y,z,r,t)=>{const o=hoop(p,c,x,y,z,r,t);o.rotation.x=PI/2;return o};
 const mat=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false});
 const front=group(scene),field=group(scene),set=group(scene);
 function signboard(g,str,x,y,z,w,h,bg='#20255a',fg='#fff'){
  let map=tex(1024,224,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.font='1000 italic 159px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(str,W/2,118,985)});
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),x,y,z)
 }

 const purple=0x542596,pink=0xff2d97,mint=0x28ffe8,dark=0x341764,steel=0xc8deff;
 scene.background=new T.Color(0x241350);hemi.color.setHex(0xfffaff);hemi.groundColor.setHex(0xffbcfc);sun.intensity=.53;
 const walls=group(set),deck=group(field);
 box(walls,0x2b104d,0,-.22,-7.19,17,28,1);
 for(let j=-11;j<=11;j++){
  box(walls,0x442675,j*.663,1,-6.64,.43,25,.135);
  box(walls,j%2?0xff79db:0x72eeff,j*.663,1,-6.56,.061,25,.12,true)
 }
 for(let k=0;k<2;k++){
   const g=k?front:field,width=k?4.59:6.46,dep=k?2:6.63,room=group(g);if(!k)field.userData.room=room;
   box(room,purple,0,-.41,0,width*2,.75,dep*2);
   for(let i=0;i<12;i++)for(let j=0;j<12;j++){
    box(room,(i+j)%2?0x9e57de:0xad6bee,(i-5.5)*width/6,-.053,(j-5.5)*dep/6,width/6-.021,.104,dep/6-.021,true)
   }
   for(let a of [-1,1]){
    box(room,dark,a*width,-.18,0,.72,1.08,dep*2+.39);
    box(room,a===1?mint:0xff84ec,a*(width-.29),.318,0,.13,.101,dep*2,true);
    for(let back of [-1,1]){
     let l=k?3.53:6.24,z=back*dep;
     if(back===1&&k)continue;
     box(room,purple,l*a,2.81,z,.47,5.72,.46);
     box(room,pink,l*a,2.81,z+.24,.23,5.66,.13,true);
     for(let j=0;j<11;j++)ell(room,W,l*a,.173+.51*j,z+.36,.075,.075,.044,true);
    }
    box(room,purple,0,-.376,dep*a,width*2,.77,.456);
    box(room,pink,0,-.02,dep*a,width*2,.15,.491,true);
    box(room,mint,0,-.74,dep*a,width*2,.14,.52,true)
   }
   box(room,0x5d1e9a,0,2.43,-dep,width*2,5,.41);
   for(let j=-10;j<=10;j++){
    box(room,j%2?0x6326a1:0x7339b9,width*j/10,2.5,-dep+.26,width*.102,5,.12);
    if(j%2===0)star(room,j%4===0?0xfd9bff:0x62cdfb,width*j/10,1.36+.41*cos(j),-dep+.4,.207,true)
   }
   box(room,dark,0,3.015,-dep+.37,8,1.77,.17);
   for(let a of [-1,1])box(room,mint,0,3.02+a*.871,-dep+.491,7.97,.107,.115,true);
   if(k)for(let j=-5;j<=5;j++)star(room,j%2?Y:mint,j*.68,3.02,-dep+.52,.146,true);if(!k)field.userData.title=signboard(room,'★  LUCKY  STAR  ★',0,3.02,-dep+.49,7.45,1.22,'#371061','#ffed58');
   for(let j=-10;j<=10;j++)ell(room,j%2?Y:W,j*.557,.461,-dep+.412,.131,.131,.112,true);
   if(!k){
    box(room,dark,0,-2.16,dep,13.48,2.69,.437);
    for(let i=-9;i<=9;i++)box(room,purple,i*.731,-2.43,dep+.24,.416,2.67,.05);
    for(let j=-10;j<=10;j++)ell(room,j%2?W:Y,j*.573,-.39,dep+.295,.113,.112,.114,true);
    for(let a of [-1,1]){
     box(room,pink,4.22*a,-1.58,dep+.33,2.07,.78,.145);
     for(let j=0;j<3;j++)star(room,Y,4.22*a+(j-1)*.64,-1.56,dep+.45,.263,true)
    }
    box(room,0x10102c,0,-1.97,dep+.33,4.91,1.56,.173);
    signboard(room,'PRIZE  OUT',0,-1.89,dep+.442,4.1,.843,'#14112b','#91ffff');
    for(let a of [-1,1])box(room,mat(0x96edff,.09),a*6.033,2,0,.071,4,13.19)
   }
   batch(room)
 }
 batch(walls);
 function plush(g,i){
  let col=[0xffb643,0xff9fdd,0x81edd9,0xb6a4ff,0xff9584,0x93d2ff][i%6],d=group(g);
  ell(d,col,0,.444,0,.671,.59,.637);
  ell(d,0xffedde,0,.424,.307,.504,.487,.418);
  ell(d,col,0,1.113,0,.884,.757,.804);
  for(let a of [-1,1]){
    ell(d,col,.61*a,.565,.035,.285,.244,.239);
    ell(d,col,.4*a,.208,.488,.244,.219,.267);
    ell(d,col,.556*a,1.634,-.11,.286,i%2?.592:.322,.257).rotation.z=-a*.258;
    ell(d,0xffd9d9,.574*a,1.671,.048,.168,i%2?.413:.181,.111).rotation.z=-a*.258;
    ell(d,0x281435,.297*a,1.202,.736,.072,.111,.051);
    ell(d,W,.296*a-.023,1.245,.781,.022);
    ell(d,0xff6493,.444*a,1.054,.691,.117,.069,.035)
  }
  ell(d,W,0,.989,.747,.272,.183,.102);
  ell(d,N,0,1.062,.851,.057,.046,.032);
  for(let a of [-1,1])ell(d,pink,.138*a,.614,.74,.147,.098,.071);
  star(d,Y,0,.62,.843,.106);batch(d);return d
 }
 const gift=plush(front,2);gift.scale.setScalar(.869);
 const pads=Array.from({length:5},()=>{
   let ring=wall(field,mint,0,.062,0,1,.068);
   ring.material=new T.MeshBasicMaterial({color:mint});return ring
 });
 const beds=Array.from({length:5},(_,i)=>{
  const o=plush(field,i%2?2:0);o.traverse(m=>{if(m.isMesh)m.material=m.material.clone()});return o
 });
 for(let j=0;j<16;j++){
  const o=plush(front,j);o.position.set((j%2?1:-1)*(1.69+(j%4)*.74),.02-(j%3)*.168,-1.34+.128*j);
  o.rotation.set(-.18,(j%2?-1:1)*.21,.28*cos(j*7));o.scale.setScalar(.78+.082*(j%5))
 }
 const balls=group(set);
 for(let k=0;k<73;k++){
  let side=k%2?-1:1,edge=k<49;
  ell(balls,[Y,pink,0x66eeff,W,0x91ffad][k%5],edge?side*(5.68+.19*sin(k)):5.95*sin(k*23),.11,edge?5.99*cos(k*36):side*6.1,.26+.1*sin(k))
 }
 batch(balls);
 function crane(){
  let g=group(scene),head=group(g),fingers=[];
  cyl(head,dark,0,.698,0,.144,1.05);cyl(head,pink,0,.277,0,.41,.311);
  cyl(head,steel,0,.042,0,.614,.451,.682);cyl(head,dark,0,-.228,0,.769,.133);
  cyl(head,mint,0,-.178,0,.778,.063,.778,32,true);
  cyl(head,pink,0,-.322,0,.571,.29,.523);
  ell(head,dark,0,.03,.593,.42,.211,.085);
  for(let a of [-1,1])ell(head,0x78fffb,a*.131,.053,.668,.038,.076,.029,true);
  star(head,Y,0,.435,.398,.135);
  for(let j=0;j<14;j++){
    let a=j*tau/14;
    ell(head,j%2?W:0xffb122,.66*cos(a),-.046,.66*sin(a),.043,.052,.046,true);
    if(j%2===0)box(head,0x413576,.415*cos(a),.265,.415*sin(a),.068,.136,.074)
  }
  wall(head,W,0,.154,0,.645,.042);
  wall(head,0x5a498e,0,-.31,0,.679,.059);
  batch(head);
  for(let j=0;j<3;j++){
    let axis=group(g);axis.rotation.y=j*tau/3+PI*.5;
    let kn=group(axis,.46,-.291,0);fingers.push(kn);
    line(kn,steel,[0,0,0],[.51,-.427,0],.154);
    line(kn,0x97b8ed,[.51,-.427,0],[.546,-1.112,0],.138);
    line(kn,steel,[.546,-1.112,0],[.27,-1.514,0],.113);
    line(kn,dark,[.27,-1.514,0],[.12,-1.62,0],.109);
    ell(kn,pink,.514,-.469,0,.204);
    for(let a of [-1,1]){ell(kn,dark,.514,-.469,a*.167,.134,.134,.047);ell(kn,mint,.514,-.469,a*.211,.073,.073,.02,true)}
    ell(kn,0xffc634,.135,-1.603,0,.117,.123,.118);ell(kn,dark,0,0,0,.188);batch(kn)
  }
  return {g,fingers}
 }
 const claws=Array.from({length:2},()=>{
  const {g,fingers}=crane(),cable=group(scene),light=wall(field,0xff0c3d,0,.061,0,1,.047);
 cyl(cable,0x171132,0,20,0,.077,40);
 cyl(cable,0x8c82b1,-.037,20,.038,.032,40);
 for(let k=0;k<6;k++)cyl(cable,k%2?0x342852:0x8076ad,0,.53+k*.118,0,.158,.111);
 batch(cable);
 light.material=new T.MeshBasicMaterial({color:0xff1644});
 const zone=mesh(field,new T.CircleGeometry(1,48),mat(0xff1244,.42),0,.043,0);zone.rotation.x=-PI/2;
 const halo=wall(field,Y,0,.07,0,1,.018);halo.material=new T.MeshBasicMaterial({color:0xffef6f});
 const beam=mesh(field,new T.CylinderGeometry(.19,1,1,32,1,true),new T.MeshBasicMaterial({color:0xff435b,transparent:true,opacity:.085,depthWrite:false,blending:T.AdditiveBlending}),0,0,0);
 const ornaments=Array.from({length:6},(_,n)=>{
  const a=group(g),col=[pink,Y,mint,0x73b8ff,0xbc71ff,0xa6ff77][n];
  if(n===0)for(let j=-1;j<=1;j++)ell(a,j?pink:W,j*.28,.53,0,.191);
  if(n===1)for(let j=0;j<8;j++)box(a,Y,.61*sin(j*PI/4),.27,.61*cos(j*PI/4),.21,.24,.21);
  if(n===2){ell(a,col,0,.44,0,.66,.5,.62);for(let j of [-1,1])ell(a,N,j*.22,.46,.57,.071,.103,.056)}
  if(n===3)for(let j=-1;j<=1;j++)cyl(a,col,j*.34,.52,0,.02,.76,.18,5);
  if(n===4)for(let j of [-1,1])cyl(a,col,j*.46,.488,0,.026,.68,.226,6).rotation.z=-j*.42;
  if(n===5){ell(a,col,0,.382,0,.48,.47,.48);wall(a,mint,0,.19,0,.964,.066)}
  batch(a);return a
 });return {g,cable,light,zone,halo,fingers,ornaments,beam}
 });
 const rails=group(field);
 for(let a of [-1,1]){box(rails,0xff285b,5.44*a,.21,0,.173,.31,11.76,true);box(rails,0xff285b,0,.21,5.84*a,11,.31,.177,true)}
 batch(rails);
 const colors=[0xffa2cc,0xffb550,0x50f4ff,0xb4dfff,0xfe54fc,0x8874ff],floors=[0xd268ad,0xbc6b3d,0x238cbf,0x62a3d7,0x6036b3,0x384479];
 let idx=-1,copy=null,copyKey='',turn=0;
 const podium=group(scene);
 cyl(podium,0x3a1665,0,-.23,0,1.82,.39);cyl(podium,pink,0,-.061,0,1.79,.087,1.79,40,true);cyl(podium,0xffdeee,0,0,0,1.67,.047);batch(podium);
 const booth=group(scene);
 const backdrop=tex(512,720,(c,w,h)=>{
   let bg=c.createRadialGradient(256,375,10,256,350,415);
   bg.addColorStop(0,'#ffbfb8');bg.addColorStop(.45,'#b96bc2');bg.addColorStop(1,'#321567');c.fillStyle=bg;c.fillRect(0,0,w,h);
   for(let j=0;j<75;j++){
    let x=256+240*sin(j*45.86),y=354+335*cos(j*8.44),r=2+(j%6);
    c.globalAlpha=.13+j%3*.147;c.fillStyle=j%2?'#fff5c7':'#f9a9ff';c.beginPath();c.arc(x,y,r,0,tau);c.fill()
   }
   c.globalAlpha=.75;for(let j=0;j<2;j++){
     c.strokeStyle='#ffd9b7';c.lineWidth=j?1:4;c.beginPath();c.roundRect(79+j*8,212+j*8,354-16*j,431,177-8*j);c.stroke()
   }
  });
 mesh(booth,new T.PlaneGeometry(9.7,13.64),new T.MeshBasicMaterial({map:backdrop}),0,.48,-2.5);
 for(let j=0;j<12;j++){
  let x=(j%2?1:-1)*(1.79+.16*sin(j)),y=.148+.512*(j>>1);
  star(booth,j%3?Y:W,x,y,-.65,.063+(j%3)*.047,true)
 }
 batch(booth);
 const decor=group(field);
 function theme(n){
  if(idx===n)return;idx=n;
  let room=field.userData.room;
  for(let m of room.children)if(m.isMesh&&m.material.vertexColors&&m.material.isMeshBasicMaterial){
   let a=m.geometry.attributes.color;
   if(!m.userData.orig)m.userData.orig=a.array.slice();
   let base=new T.Color(floors[n]);
   for(let j=0;j<a.count;j++){
    let b=m.userData.orig[j*3];if(b>.57&&b<.71){let k=b>.64?1:.82;a.setXYZ(j,base.r*k,base.g*k,base.b*k)}
   }a.needsUpdate=true
  }
  let map=field.userData.title.material.map,ctx=map.image.getContext('2d');ctx.fillStyle='#321455';ctx.fillRect(0,0,1024,224);ctx.fillStyle='#fff691';ctx.font='900 126px sans-serif';ctx.fillText('★ '+R.worlds[n]+' ★',512,116,980);map.needsUpdate=true;
  for(let m of decor.children)if(m.isMesh)m.geometry.dispose();while(decor.children.length)decor.remove(decor.children[0]);
  for(let j=0;j<12;j++){
   let x=j%2?5.64:-5.64,z=(j>>1)*2-5,col=colors[n],y=.57;
   if(n===0){cyl(decor,W,x,.47,z,.043,.91);ell(decor,pink,x,1,z,.319);star(decor,W,x,1,z+.29,.156)}
   if(n===1){box(decor,Y,x,.6,z,.58,.7,.68);box(decor,N,x,.59,z+.36,.127,.7,.05)}
   if(n===2){ell(decor,col,x,y,z,.28);ell(decor,W,x-.11,y+.188,z+.186,.064)}
   if(n===3)cyl(decor,col,x,.661,z,.023,1.35,.321,5);
   if(n===4){box(decor,j%4<2?pink:mint,x,.511,z,.24,.7,1.19,true)}
   if(n===5){ell(decor,col,x,y,z,.319);hoop(decor,Y,x,y,z,.435,.047).rotation.x=1.23}
  }batch(decor);
 }
 function dress(d){
  let key=JSON.stringify(d.boxes.at(-1)?.parts);
  if(key!==copyKey){
   copyKey=key;if(copy)PArts.discard(copy.root);
   copy=key?PArts.model(field,0,d.boxes.at(-1).parts):null
  }
 }
 function update(v,t,{home,out,album,depth,unit,pitch,deckCenter,railPx}){
  field.scale.z=balls.scale.z=set.scale.z=depth;
  const edit=home&&!album&&['lab','case'].includes(v.screen);
  booth.visible=edit;podium.visible=edit;front.visible=home&&!edit;field.visible=!home;balls.visible=!home;
  gift.visible=!album;gift.position.set(1.45+.242*sin(t*1.44),.49+.25*cos(t*1.75),.59);gift.rotation.z=.17*cos(t*2);
  for(let [j,kit] of claws.entries()){
   const {g,cable,zone,light,halo,fingers}=kit,c=v.claws[j];
   if(!c||out||edit||home&&j){kit.beam.visible=g.visible=cable.visible=zone.visible=light.visible=halo.visible=false;continue}
   kit.ornaments.forEach((o,k)=>o.visible=!home&&k===v.world);const f=c.age-c.strike;
  const fall=R.clamp(1-abs(f)/.44,0,1),catching=c.stage==='catch',closing=catching?R.clamp(f*7,0,1):0;
  g.visible=cable.visible=!out;
  if(kit.turn!==c.turn){
    kit.from=kit.turn==null?[c.x,c.z]:[g.position.x,kit.lastZ??c.z];kit.turn=c.turn
   }
   const travel=c.stage==='aim'?1-R.clamp(c.age/.36,0,1):0,sx=c.x+(kit.from[0]-c.x)*travel**2,sz=c.z+(kit.from[1]-c.z)*travel**2;
   const winch=R.clamp(f/.48,0,1),rise=winch*winch*(3-2*winch);
   g.position.set(home?1.45+.242*sin(t*1.44):sx,home?3.53+.25*cos(1.75*t):catching?2.53+2.94*rise:5.47-2.94*fall,home?.53:sz*depth);kit.lastZ=sz;
   if(!home){
    // Keep the moving head below the gantry even in the rear corners.
    const clearance=(deckCenter-railPx-17+sz*depth*sin(pitch)*unit)/(unit*cos(pitch));
    g.position.y=Math.min(g.position.y,Math.max(2.53,clearance-1.05))
   }
   if(album){
    const lost=!v.players[0].hp;
    g.position.set(lost?0:2.15,lost?4.33:4.9,.79);g.scale.setScalar(lost?1.51:1.05)
   }
   g.rotation.z=home?.052*sin(t*1.44):R.clamp(.064*travel*(sx-c.x),-.16,.16);
   kit.latch=!home&&c.stage==='lock';
   kit.beam.visible=kit.latch;
   if(kit.latch){
    const height=g.position.y-.48;
    kit.beam.position.set(c.x,height*.5,c.z);kit.beam.scale.set(c.r,height,c.r);
    kit.beam.material.opacity=.105+.042*cos(t*22)
   }
  g.scale.setScalar(home?1.31:v.claws.length>1?1.08:1.33);g.rotation.y=(home?-.23:.01)+.147*sin(t*2);
  for(let k of fingers)k.rotation.z=album?(!v.players[0].hp?-.089:.44):home?-.11+.106*sin(t*2):.44-.75*closing;
  cable.position.set(g.position.x,g.position.y,g.position.z);
  light.visible=zone.visible=halo.visible=c.stage==='aim'||c.stage==='lock';
  for(let h of [zone,light,halo]){
    h.position.x=c.x;h.position.z=c.z;h.scale.setScalar(c.r*(h===halo?R.clamp(1-c.age/c.strike,0,1):1))
  }
  zone.material.opacity=c.stage==='lock'?.56+.17*sin(t*25):.30;
   light.material.color.setHex(c.owner===0?0x19ffee:0xff174b);zone.material.color.copy(light.material.color)
  }
  if(home)return;theme(v.world);
  rails.visible=v.t>=30;rails.scale.set(v.size,1,v.size);
  if(copy){copy.root.visible=!v.toys[4].off;copy.root.position.set(0,.12,0);copy.root.scale.setScalar(v.toys[4].cold?.24:R.ends.includes(v.level)?1.14:.701);copy.root.scale.z/=depth;copy.root.rotation.x=-.43}
  for(let [i,b] of beds.entries()){
    const o=v.toys[i];b.visible=!o.off&&(i!==4||!copy);const ring=pads[i],rider=R.rider(v,o);ring.visible=!o.off;ring.position.set(o.x,.082,o.z);ring.material.color.setHex(o.cold?0x9084ac:rider&&rider.i?0xffcf28:0x28ffde);ring.scale.setScalar(1+.041*sin(t*5+i));b.position.set(o.x,.071,o.z);b.rotation.x=-.33;b.rotation.z=.11*sin(t*2+i);
    let k=i===4&&v.mod===7?1.72+.15*cos(t*2.5):1;for(const m of b.children)if(m.material)m.material.color.setHex(o.cold?0x716b85:0xffffff);
    b.scale.set(.886*k,o.cold?.149:.67*k,.79*k/depth)
  }
 }
 function pose(v,p,t,k,{home,out,album}){
  if(home&&!album&&['lab','case'].includes(v.screen))return k?{hidden:true}:{x:0,z:0,scale:1.12,y:.056,dir:turn+.13*sin(t),gy:0};
  if(album)return k?{hidden:true}:!p.hp?{x:0,z:.82,scale:1.25,y:1.11,dir:.03,rot:-.15,gy:-10}:{x:-.27,z:.81,scale:1.61,y:.26,dir:.084,rot:.041};
  if(home)return k===0?{x:-.95,z:.68,scale:1.455,y:.212+.151*cos(3*t),dir:.247,rot:.17}:{hidden:true};
  if(out)return null;
  if(!p.hp){
   const progress=R.clamp((v.t-p.caughtAt)/.46,0,1);
   return {hidden:progress>=1,y:.38+progress*progress*(3-2*progress)*2.94,gy:-9,dir:0,rot:.26*sin(progress*10),scale:.97*(1-progress**6)}
  }
  const toss=p.push>.84?sin(PI*(1.22-p.push)/.38):0;
  return {hidden:!p.hp,y:p.y+toss*.79,scale:1.043,dir:p.grab||p.perch>=0?0:p.angle,rot:p.grab?.24*sin(t*19):toss*1.24*R.clamp(p.vx,-1,1)}
 }
 function overlay(v,t,{w,h,c,text,project,me,depth,pitch,unit}){
  const p=v.players[me];
  if(p.hp&&!p.grab){
   const [x,y]=project(p.x,p.y+.23,p.z);
   c.save();
   if(p.shield&&v.up[4]){c.beginPath();c.arc(x,y-w*.025,w*.066,0,tau);c.fillStyle='#89faff33';c.fill();c.strokeStyle='#91faff';c.lineWidth=2;c.stroke()}
   if(p.swipe&&v.up[2]){c.strokeStyle='#ffe553';c.lineWidth=2+v.up[2];c.beginPath();c.arc(x,y,w*(.028+.17*(.28-p.swipe)),0,tau);c.stroke()}
   if(v.up[0]&&Math.hypot(p.vx,p.vz)>4){
    c.fillStyle='#ffe691';for(let j=0;j<3;j++){let [xx,yy]=project(p.x-p.vx*j*.064,0,p.z-p.vz*j*.064);c.beginPath();c.arc(xx,yy,1.4+v.up[0]*.55,0,tau);c.fill()}
   }
   c.restore()
  }
  if(v.mod===7){
    let [x,y]=project(0,0,0);c.beginPath();c.ellipse(x,y,unit*3.3,unit*3.3*sin(pitch)*depth,0,0,tau);c.lineWidth=4;c.strokeStyle='#ff4343';c.stroke()
  }
  for(let q of v.claws){
  if(q.stage==='aim'||q.stage==='lock'){
    let [x,y]=project(q.x,0,q.z),[xx,yy]=project(q.x+q.r,0,q.z);
    c.beginPath();c.ellipse(x,y,xx-x,(xx-x)*sin(pitch)*depth,0,0,tau);
    c.setLineDash([w*.031,w*.018]);c.strokeStyle=q.owner===me?'#30ffff':q.stage==='aim'?'#fff7c9':'#fff';c.lineWidth=.0065*w;c.stroke();c.setLineDash([]);
    if(q.owner===me)text('＋',x,y,w*.088,'#72fffb','#ae1462');
  }
  }
  c.save();
  const o=R.options(v,p),u=unit/31.5;
  for(const spot of v.toys){
   if(spot.off)continue;
   let who=R.rider(v,spot),mine=who===p,busy=!!who&&!mine;
   let [x,y]=project(spot.x,.11,spot.z);
   let col=spot.cold?'#d8d1ef':busy?'#ffcd27':'#3bffdb';
   
   if(spot.cold){text(Math.ceil(spot.cold)+'s',x,y,13*u,'white','#322555');continue}
   if(who){
    let [a,b]=project(who.x,who.y+.92,who.z);
    c.beginPath();c.arc(a,b,31*u,0,tau);c.fillStyle=mine?'#50fff02f':'#ffda3022';c.fill();
    c.beginPath();c.arc(a,b,31*u,-PI/2,-PI/2+tau*(1-who.stays/2.35));c.lineWidth=2.5*u;c.strokeStyle=col;c.stroke()
   }
   if(!busy&&!mine&&!spot.cold&&o.pad?.i!==spot.i&&v.t>0)continue;
   c.save();c.translate(x,y+21*u);c.scale(u,u);
   c.beginPath();c.moveTo(0,-11);c.lineTo(10,-7);c.quadraticCurveTo(10,6,0,11);c.quadraticCurveTo(-10,6,-10,-7);c.closePath();
   c.fillStyle=col;c.fill();c.strokeStyle='#251950';c.lineWidth=2;c.stroke();
   text(mine?'✓':busy?'抢':'↑',0,-1,12,'#201b47',col);c.restore()
  }
  if(o.enemy&&!o.lock&&(o.steal||o.aim)){
   const q=o.enemy,[x,y]=project(q.x,q.y+.83,q.z);
   const col=o.aim?'#ff274d':'#ffdb3a';
   if(o.aim){
    const [a,b]=project(o.aim.x,0,o.aim.z),dir=Math.atan2(b-y,a-x),len=Math.max(33*u,Math.hypot(a-x,b-y)-(o.steal?13*u:0));
    c.save();c.translate(x,y);c.rotate(dir);c.beginPath();c.moveTo(12*u,-4*u);c.lineTo(len-17*u,-4*u);c.lineTo(len-17*u,-10*u);c.lineTo(len,0);c.lineTo(len-17*u,10*u);c.lineTo(len-17*u,4*u);c.lineTo(12*u,4*u);c.closePath();c.strokeStyle='white';c.lineWidth=3*u;c.stroke();c.fillStyle=col;c.fill();c.restore()
   }
   c.strokeStyle=col;c.lineWidth=3*u;for(let k=0;k<4;k++){c.beginPath();c.arc(x,y,23*u,k*PI/2+.29,k*PI/2+1.22);c.stroke()}
  }
  c.restore();

 }
 return {claws,sign:field.userData.title,dress,rotate:x=>turn+=x,angle:.18,pitch:.882,width:7.92,span:13.79,depth:23.45,update,pose,overlay,badge:(v,p,is)=>is?'你':null,event(){},reset(){turn=0;claws.forEach(o=>o.turn=null)}}
}

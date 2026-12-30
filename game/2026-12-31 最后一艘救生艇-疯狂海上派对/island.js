function Island(scene,hemi,sun){
 const T=THREE,R=Match,{sin,cos,PI,abs,min,max,sqrt}=Math,tau=PI*2,{mesh,batch,group,cyl,ell,box,line,hoop,star,tex}=PArts,W=0xfffdf3,N=0x143262,Y=0xffc21b,P=0xff4538;
 const wall=(p,c,x,y,z,r,t)=>{const o=hoop(p,c,x,y,z,r,t);o.rotation.x=PI/2;return o};
 const mat=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false});
 const front=group(scene),field=group(scene),set=group(scene);
 function signboard(g,str,x,y,z,w,h,bg='#20255a',fg='#fff'){
  let map=tex(1024,224,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.font='1000 italic 159px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(str,W/2,118,985)});
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),x,y,z)
 }

 hemi.intensity=.68;sun.intensity=.519;
 scene.background=new T.Color(0x29bffd);
 const sea=mesh(set,new T.PlaneGeometry(130,63),new T.MeshBasicMaterial({map:tex(200,1500,c=>{const g=c.createLinearGradient(0,250,0,1260);g.addColorStop(0,'#5cebdc');g.addColorStop(.46,'#06bcdc');g.addColorStop(.72,'#017ace');g.addColorStop(1,'#073e9a');c.fillStyle=g;c.fillRect(0,0,200,1500)})}),0,-1.32,7);sea.rotation.x=-PI/2;
 const foam=group(set);
 for(let i=0;i<210;i++){
  let x=sin(i*944.97)*12,z=cos(i*53.798)*15;
  ell(foam,[0x32e6ed,0x02a7df,0x81f9fb,0x55dcf3][i%4],x,-1.29,z,.15+.38*abs(cos(i)),.012,.029+.079*abs(sin(i)),true)
 }
 batch(foam);
 const horizon=group(set);
 for(let i=0;i<16;i++){
  let x=sin(i*73)*13,y=2.2+(i*13%7)*.57;
  for(let j=0;j<4;j++)ell(horizon,0xe5fcff,x+j*.54,y,-23,.74,.35+.36*sin(j+1),.66,true)
 }
 for(let side of [-1,1]){
  const island=group(horizon,side*6.75,-1.06,-14);
  ell(island,0xffde91,0,0,0,3.52,.57,1.32);
  for(let j=0;j<3;j++){
   let palm=group(island,j-1,0,0);palm.rotation.z=(j-1)*.29;
   cyl(palm,0x99542b,0,1.47,0,.135,2.94,.235);
   for(let k=0;k<6;k++){let a=k*PI/3;let g=group(palm,0,2.92,0);g.rotation.y=a;ell(g,k%2?0x30d56d:0x049d74,.74,.05,0,.93,.135,.362).rotation.z=-.25}
  }
 }
 const ship=group(horizon,-2.45,-.66,-12);
 box(ship,N,0,-.4,0,8,1.16,1.9);box(ship,P,0,-.92,0,8.14,.21,2);
 for(let j=0;j<3;j++){
   let w=8.27-j*1.44;
   box(ship,W,0,j*.53+.27,0,w,.598,1.99);
   for(let k=0;k<14-j*3;k++)box(ship,0x2887cc,(k-(13-3*j)*.5)*.529,j*.53+.32,1,.36,.239,.063);
 }
 for(let x of [-1,1]){cyl(ship,P,x,1.97,0,.474,1.11);cyl(ship,N,x,2.54,0,.5,.23);star(ship,W,x,2,.495,.206)}
 for(let j=0;j<13;j++)cyl(ship,W,(j-6)*.557,-.424,1,.081,.067).rotation.x=PI/2;
 ship.scale.set(.591,.593,.591);ship.rotation.y=.36;
 const near=group(horizon,3.51,-.87,-11);
 ell(near,0xffdc82,0,0,0,1.73,.38,.91);
 for(let j=0;j<2;j++){
   const tree=group(near,-.33+j*.76,0,0);tree.rotation.z=j?-.23:.27;
   cyl(tree,0x9f582e,0,1.26,0,.088,2.47,.168);
   for(let a=0;a<6;a++){
    const leaf=group(tree,0,2.48,0);leaf.rotation.y=a*PI/3;
    ell(leaf,a%2?0x11c581:0x08a56f,.49,0,0,.667,.114,.242).rotation.z=-.39
   }
 }
 batch(horizon);
 function ring(g,x,y,z,r){
   const a=group(g,x,y,z);
   hoop(a,0xff4f20,0,0,0,r,r*.29);
   for(let j=0;j<4;j++){
    const arc=mesh(a,new T.TorusGeometry(r,r*.305,8,10,.49),W,0,0,0);arc.rotation.z=j*PI/2-.245
   }
   return a
 }
 function boat(c){
  const g=group(field),h=group(g),deck=group(h);
  box(deck,0x995431,0,-.224,0,9.21,.284,4.08);
  for(let j=-5;j<=5;j++){let len=9.06-.108*max(abs(j)-3,0)**2;box(deck,j%2?0xffbf65:0xffd582,0,-.088,j*.35,len,.165,.34)}
  for(let a of [-1,1]){
   const y=-.093;
   for(let z of [-1,1]){
     let bar=cyl(deck,c,2.12*a,y,2.01*z,.359,4.31);bar.rotation.z=PI/2;
     let lower=cyl(deck,N,2.12*a,y-.405,2.01*z,.292,4.31);lower.rotation.z=PI/2;
     for(let j of [1.23,3.47])cyl(deck,W,j*a,y,z*2.01,.367,.56).rotation.z=PI/2;
     ell(deck,c,a*4.29,y,z*1.79,.677,.352,.57);
     ell(deck,c,a*4.72,y,z*1.38,.513,.36,.675);
     line(deck,N,[a*.8,y+.28,2.13*z],[a*3.98,y+.28,2.13*z],.038)
   }
   cyl(deck,c,a*4.895,y,0,.378,2.65).rotation.x=PI/2;
   cyl(deck,W,a*4.895,y,0,.385,.74).rotation.x=PI/2;
   for(let j of [-1,1])ell(deck,N,4.86*a,.227,1.1*j,.156,.083,.16);
   ring(deck,a*2.48,-.388,2.34,.513)
  }
  for(let i of [-1,1]){box(deck,0xc37b3b,i*3.19,.005,0,.116,.027,3.47);for(let j of [-1,1])cyl(deck,0xd39b5b,3.19*i,.021,j*1.4,.052,.028)}
  star(deck,W,0,.03,0,.81).rotation.x=-PI/2;star(deck,c,0,.054,0,.61).rotation.x=-PI/2;
  batch(deck);return g
 }
 const cache=new Map(),paints=[0xffb309,0xa6552c,0xffd511,0xff315a,0x2784e3,0x30224d,0xfff4dc,0xe32426,0x7933ef],acc=[N,0x5c2931,0xff7715,0x11bd62,0x102e61,0xcf2b39,Y,Y,0x21fafa];
 function piece(key,make){
  if(!cache.has(key)){let g=new T.Group();make(g);batch(g);cache.set(key,g)}
  return cache.get(key).clone()
 }
 function bow(g,j){
  if(!j)return;
  const a=group(g,4.73,.37,0);a.rotation.y=1.06;
  if(j===1){hoop(a,Y,0,.56,0,.283,.086);box(a,Y,0,.114,0,.13,1,.138);box(a,Y,0,-.152,0,.836,.14,.132)}
  if(j===2||j===4||j===7){
   let c=j===2?0xffd100:j===4?0x368ae3:0xe82736;
   ell(a,c,0,.597,0,1.01,.982,.99);
   for(let d of [-1,1]){
    ell(a,W,d*.463,.813,.828,.184,.231,.147);ell(a,N,d*.47,.799,.935,.111,.148,.085);ell(a,W,d*.489,.86,1.008,.043);
    if(j===2)ell(a,0xff7e48,d*.718,.529,.645,.154,.081,.069);
    if(j===7){cyl(a,Y,d*.54,1.602,-.17,.044,1.17,.185).rotation.z=-d*.368;ell(a,Y,d*.848,.48,0,.32,.703,.327)}
   }
   if(j===4){cyl(a,c,0,1.674,-.24,.018,.876,.349,4);ell(a,N,0,.34,.815,.64,.318,.224);
    for(let k=-2;k<=2;k++)cyl(a,W,.196*k,.492,.986,.103,.22,.005,4)}
   else{if(j===7){
     box(a,0xd32427,0,.422,1.115,1.272,.525,.915);box(a,0xff8733,0,.56,1.514,1.24,.287,.268);
     box(a,N,0,.16,1.317,1.104,.22,.448);
     for(let d of [-1,1]){
      ell(a,N,.34*d,.641,1.661,.127,.057,.051);box(a,Y,.457*d,1.057,.897,.657,.114,.13).rotation.z=d*.38;
      cyl(a,W,.37*d,.194,1.535,.087,.303,.016,6);
      line(a,Y,[d*.416,.421,1.517],[d*1.019,.34,1.3],.041);line(a,Y,[d*1.019,.34,1.3],[d*1.213,.77,1.18],.041);
      line(a,Y,[.714*d,1.854,-.16],[1.151*d,2.134,-.435],.079);
      for(let u=0;u<4;u++)cyl(a,0xff8a00,d*.993,.24+u*.314,-.258,.059,.756,.23,5).rotation.z=-d*1.2;
     }
     for(let k=-1;k<=1;k++)cyl(a,Y,.22*k,-.166,1.09,.133,.581,.014);
    }else{ell(a,0xff7700,0,.389,1.017,.619,.241,.556);ell(a,0xcf4622,0,.315,1.056,.552,.044,.54)}
    if(j===2)for(let k=-1;k<=1;k++)ell(a,Y,k*.19,1.519,-.101,.128,.247,.144).rotation.z=-k*.46}
  }else if(j===3){ell(a,0x009751,0,.32,0,.845,.845,.845);ell(a,0xff3156,0,.36,.255,.776,.776,.776);for(let i=-1;i<=1;i++)ell(a,N,i*.292,.493,1.008-.054*abs(i),.057,.137,.051)}
  else if(j===5){for(let d of [-1,1])line(a,W,[d*.74,-.196,0],[-d*.74,1.154,0],.103);ell(a,W,0,.61,.281,.746,.666,.489);box(a,W,0,.178,.38,.788,.491,.401);for(let d of [-1,1])ell(a,N,d*.252,.667,.732,.175,.212,.086)}
  else if(j===6){cyl(a,Y,0,.31,0,.738,.633,.576);for(let i=0;i<7;i++){const x=.621*cos(i*tau/7),z=.621*sin(i*tau/7);cyl(a,Y,x,.846,z,.025,.774,.277,5);ell(a,P,x,1.261,z,.087)}star(a,W,0,.369,.741,.246)}
  else if(j===8){ell(a,0x43fcff,0,.563,0,.749,.691,.749);wall(a,0x9838ff,0,.462,0,.928,.177);for(let k=0;k<9;k++)ell(a,Y,sin(k*.698)*1.04,.51,cos(k*.698)*1.04,.093)}
 }
 function custom(parts,name,levels){
  const g=new T.Group(),[h,p,j,d,f,t]=parts,c=paints[p],trim=acc[h];
  g.add(piece('h'+h+':'+p,a=>{
   box(a,trim,0,-.48,0,9.08,.626,4.07);
   if(h===1){
    for(let k=-5;k<=5;k++)cyl(a,c,0,-.233,k*.377,.242,10.16,.242,9).rotation.z=PI/2;
   }else if(h===8){
    for(let z of [-.546,-.258]){let u=cyl(a,z<-.3?trim:c,0,z,0,5.52,.439,5.174,44);u.scale.z*=.481}
   }else if([4,5,6,7].includes(h)){
    for(let k=0;k<2;k++){let u=cyl(a,k?trim:c,0,k?-.552:-.264,0,5.34,k?.272:.476,5.02,8);u.scale.z*=.49;u.rotation.y=0}
    for(let x of [-4.65,4.65])ell(a,c,x,-.264,0,.812,.46,1.59)
   }
   for(let side of [-1,1]){
    const z=side*2.048;
    cyl(a,c,0,-.073,z,.343,8.7).rotation.z=PI/2;
    cyl(a,trim,0,-.472,z,.247,8.61).rotation.z=PI/2;
    for(let x of [-1,1]){
     ell(a,c,x*4.23,-.094,z*.827,.806,.347,.678);
     cyl(a,c,x*4.732,-.091,0,.45,3.235).rotation.x=PI/2;
     for(let n of [1.37,3.876])cyl(a,h===7||h===6?Y:W,x*n,-.073,z,.354,.395).rotation.z=PI/2;
     if(h===0||h===5||h===6)ring(a,x*2.794,-.436,side*2.28,.429)
    }
    for(let i=-4;i<=4;i++){
     if(h===8)ell(a,0x3fffff,i,-.091,z*1.15,.264,.113,.134,true);
     if(h===7)ell(a,Y,i,-.025,z*1.13,.312,.176,.134);
     if(h===3)box(a,N,i,-.079,z*1.161,.154,.204,.068).rotation.z=.4;
     if(h===4||h===6)box(a,h===4?W:N,i,-.052,z*1.162,.546,.178,.089).rotation.z=.228;
     if(h===5&&i%2===0)cyl(a,N,i,.12,z*1.07,.211,.788).rotation.x=PI/2
    }
    if(h===2)ell(a,0xff9d0f,-2.71,.152,z,1.275,.365,.612).rotation.z=-.24
   }
   if(h===6){box(a,W,-4.343,.401,0,1.231,.76,2.49);box(a,N,-4.286,.826,0,.916,.481,2.122);box(a,W,-4.32,1.096,0,1.243,.126,2.49)}
   if(h===4||h===7)for(let side of [-1,1])ell(a,c,-4.594,.317,.567*side,.813,.194,.455).rotation.z=-.8;
  }));
  g.add(piece('deck'+d,a=>{
   const base=[0xffbd67,0xe3954d,0xffdd66,0xff5976,0x9bdafb,0xb46139,0xeeede3,0xe47131,0x513587][d];
   for(let i=-5;i<=5;i++)box(a,i%2?base:[0xffd98a,0xf4b579,0xffe768,0xff6b87,0xbdeaff,0xd58347,W,0xff9c34,0x7545b6][d],0,-.084,i*.343,9.05-abs(i)*.066,.168,.335);
   for(let i=-3;i<=3;i++)for(let z of [-1,1]){
    if(d===2||d===3)cyl(a,d===2?W:N,i*1.09,.014,z*1.17,d===2?.172:.096,.022);
    else box(a,d===8?0x19ffff:acc[d],i*1.16,.013,z*1.18,.071,.018,.756).rotation.y=d===4?z*.75:0
   }
   star(a,W,0,.032,0,.848).rotation.x=-PI/2;star(a,paints[d],0,.049,0,.629).rotation.x=-PI/2
  }));
  g.add(piece('bow'+j,a=>bow(a,j)));
  g.add(piece('flag'+f,a=>{
   cyl(a,N,-4.05,1.437,-1.693,.062,2.95);ell(a,Y,-4.05,2.967,-1.693,.125);
   const map=tex(256,160,ctx=>{
    ctx.fillStyle=['#ef2157','#078ede','#ff5aa1','#18b468','#193b8d','#212038','#533696','#e12b25','#18355e'][f];ctx.fillRect(0,0,256,160);ctx.fillStyle='#fff4b6';ctx.font='1000 120px "Segoe UI Symbol",Arial';ctx.textAlign='center';ctx.fillText(['★','≋','♥','◉','ϟ','☠','♛','☀','✧'][f],128,121)
   });
   let flag=mesh(a,new T.PlaneGeometry(1.72,1.065),new T.MeshBasicMaterial({map,side:T.DoubleSide}),-4.912,2.315,-1.693);flag.rotation.x=-.35
  }));
  g.add(piece('equip'+levels.slice(4).join('-'),a=>{
   for(let side of [-1,1]){
    if(levels[4])box(a,0x65d7ff,-3.73,-.331,side*2.518,1.63,.16,.35+.149*levels[4]).rotation.y=side*.34;
    if(levels[5])cyl(a,W,0,-.57,2.448*side,.181,2.7+.6*levels[5]).rotation.z=PI/2;
    if(levels[6])box(a,0x3ad2db,4.251,.164,side*1.863,1.14,.17+levels[6]*.071,.221).rotation.y=.464*side;
    for(let i=0;i<8;i++)ell(a,t===0?W:[W,0x6feeff,Y,[P,Y,0x45ffde,0xbf71ff][i%4],0x67eaff,0xffad34,Y,0xff671b,0x32ffff][t],-4.72-i*.251,-.771,side*(1.41+.087*i+.228*sin(i*4)),.358,.102,.176,true)
   }
  }));
  let plaque=signboard(g,name,0,.036,2.637,3.928,.793,'#102855','#fff4b8');plaque.rotation.x=-.527;
  g.userData.plate=plaque;return g
 }
 function palm(a,x,z,h){
  const p=group(a,x,0,z);p.rotation.z=-signX(x)*.122;
  cyl(p,0xae6135,0,h/2,0,.114,h,.23,9);
  for(let j=0;j<7;j++){let k=group(p,0,h,0);k.rotation.y=j*.897;ell(k,j%2?0x6ad238:0x08ac65,.762,0,0,.998,.145,.363).rotation.z=-.263}
  for(let j=-1;j<=1;j++)ell(p,0x864022,j*.213,h-.19,.236,.157)
 }
 function signX(x){return x>0?1:-1}
 function port(n){
 const a=group(front),g=group(a),land=group(g,0,-.64,-8.7);
 ell(land,0xffde8a,0,-.368,0,8,.832,4.23);ell(land,0x7bde53,0,-.116,-.4,7.1,.781,3.01);
 for(let d of [-1,1]){
  palm(land,d*5.54,1,3.76+n*.17);palm(land,d*6.68,.49,2.28);
  for(let k=0;k<9;k++)ell(land,k%2?0x08ba8c:0x54d42b,d*(k*.338+3.24),.426,1.58+.445*cos(k*3),.416,.369,.544)
 }
 for(let j=0;j<20;j++)box(g,j%2?0xe79952:0xffbf69,(j-9.5)*.64,-.204,-4.336,.614,.347,2.187);
 for(let j=-3;j<=3;j++){cyl(g,0x824834,j*2,.017,-3.42,.17,1.12);cyl(g,W,j*2,.516,-3.42,.182,.136)}
 for(let j=0;j<8;j++)box(g,j%2?0xf7b65d:0xe69a48,0,-.126,-4.59-j*.537,2,.26,.526);
 for(let j=0;j<n;j++){
 let x=(j%2?1:-1)*(1.391+Math.floor(j/2)*1.292);
 cyl(g,N,x,.17,-4.027,.359,.326);cyl(g,Y,x,.566,-4.027,.355,.558,.09);star(g,0xffda27,x,1.057,-4.027,.354)
 }
 function house(x,y,z,width,h,c){
 let q=group(land,x,y,z);
 box(q,W,0,h*.5,0,width,h,2.614);box(q,c,0,h+.072,0,width+.431,.237,3.126);
 for(let i=-2;i<=2;i++){box(q,N,width*.178*i,h*.561,1.33,width*.141,h*.622,.092);box(q,0x32cef9,width*.178*i,h*.586,1.401,width*.121,h*.48,.051)}
 for(let i=-4;i<=4;i++){box(q,i%2?W:c,width*.108*i,h*.916,1.736,width*.11,.116,.981).rotation.x=.32}
 box(q,c,0,.2,1.408,width+.1,.188,.373)
 }
 if(!n){for(let j=-1;j<=1;j++)box(land,0xc77938,j*.86,.888,.42,.804,.812,.885);ring(land,0,1,.96,.412)}
 if(n===1||n===2){
  house(0,.27,-.45,4.16,2.046,n===1?0xff4938:0x9c392b);
  for(let d of [-1,1])box(land,n===1?0xff6843:0x692b33,d*1.126,2.997,-.4,2.733,.297,3.074).rotation.z=-d*.441;
  if(n===2){for(let d of [-1,1]){box(land,0x892945,d*3.38,.949,1.368,1.452,.882,1.067);box(land,Y,d*3.38,1.431,1.368,1.57,.218,1.133);for(let j=0;j<6;j++)ell(land,Y,d*3.38+.53*sin(j*6.81),1.62+.18*cos(j),1.46,.216)}
  cyl(land,N,0,3.242,-.83,.092,4.79);box(land,N,.86,5.021,-.83,1.72,1.054,.087);ell(land,W,.86,5,-.763,.409,.443,.16);for(let d of [-1,1])ell(land,N,.86+d*.154,5,-.592,.094)}
 }
 if(n>=3){
  house(0,.33,-.99,6.62,1.889,0x0796cd);house(-.55,2.374,-.996,4.54,1.58,n===3?0x0eafd0:0xff6b57);
  cyl(land,0x21dbff,2.86,.639,1.618,1.298,.138);wall(land,W,2.86,.729,1.618,1.243,.105);
  for(let j=0;j<3;j++)box(land,j%2?W:0xff3e65,2.56+j*.699,.712,-.63,.494,.179,1.49);
 }
 for(let d of [-1,1])if(n){
  let x=d*4.492;cyl(land,N,x,1.258,2.05,.048,2);
  for(let k=0;k<12;k++){let f=group(land,x,2.182,2.05);f.rotation.y=k*PI/6;ell(f,k%2?W:d>0?P:0x04bfe4,.487,0,0,.616,.11,.228).rotation.z=-.31}
 }
 if(n>=4){
  let tower=group(land,-4.58,.23,-.253);
  cyl(tower,W,0,1.997,0,.548,3.994,.902);for(let k=0;k<3;k++)cyl(tower,P,0,.973+k*1.155,0,.84-.088*k,.458);
  cyl(tower,N,0,4,0,.814,.216);cyl(tower,Y,0,4.492,0,.531,.742);cyl(tower,P,0,5.184,0,.027,.651,.763);
  cyl(land,N,1.524,4.183,-1.021,1.334,.15);wall(land,Y,1.524,4.277,-1.021,1.166,.051);
  let heli=group(land,1.49,4.878,-1);
  ell(heli,0xff4b3e,0,0,0,.874,.489,.519);ell(heli,0x194472,.353,.058,.057,.589,.393,.481);box(heli,P,-1,.084,0,1.376,.172,.211);box(heli,N,0,.642,0,2.69,.064,.143);cyl(heli,N,0,.491,0,.075,.313)
 }
 if(n===5){
 let wheel=group(a,4.017,3.093,-9.83);a.userData.wheel=wheel;hoop(wheel,0xff4585,0,0,0,2.5,.115);
 for(let j=0;j<10;j++){let x=2.496*sin(j*.628),y=2.496*cos(j*.628);line(wheel,W,[0,0,0],[x,y,0],.046);ell(wheel,[Y,P,0x66deee,0x8956ff][j%4],x,y,.146,.462,.427,.384)}
 for(let d of [-1,1])line(land,N,[4.017,3.733,-.88],[4.017+d*1.28,.303,-.88],.103);star(wheel,Y,0,0,.461,.594);batch(wheel)
 }
 batch(g);return a
 }
 const harbors=[],boats=[null,boat(0x2790ff),boat(0xfd5084)],floater=group(front),fleet=group(front);
 let state='home',turn=0,current=null,designKey='',harbor=null,moored='',harborN=-1;
 let captain=false;
 function dress(d,parts,m,idx=d.open,who=false){captain=who;
  state=m;turn=0;
  const key=parts.slice(0,6).join('/')+d.ship+d.levels.join('');
  if(key!==designKey){
   if(current){const p=current.userData.plate;p.material.map.dispose();p.material.dispose();p.geometry.dispose();field.remove(current);floater.clear()}
   designKey=key;current=custom(parts,d.ship,d.levels);boats[0]=current;field.add(current);
   const copy=group(floater);for(let x of current.children)copy.add(x.clone())
  }
  if(idx!==harborN){if(harbor)harbor.visible=false;harborN=idx;harbor=harbors[idx]||(harbors[idx]=port(idx));harbor.visible=true}
  const owned=d.bag.filter(x=>x<9);
  if(moored!==owned.join('/')){
   for(const q of fleet.children){let z=q.userData.plate;z.material.map.dispose();z.material.dispose();z.geometry.dispose()}
   fleet.clear();moored=owned.join('/');
   owned.forEach((x,i)=>{let boat=custom(Array(6).fill(x),R.sets[x],Array(7).fill(0));fleet.add(boat);boat.scale.setScalar(.226);boat.rotation.y=i%2?-.4:.4;boat.position.set((i%2?1:-1)*(5.94+Math.floor(i/2)*.14),-.881,-1.708+Math.floor(i/2)*1.71)})
  }
 }
 const luggage=Array.from({length:14},()=>{
   const g=group(field);box(g,0x952742,0,.491,0,1.13,.93,.736);box(g,0xff5e32,0,.5,.129,1.14,.773,.62);
   for(let a of [-1,1]){box(g,0x592544,a*.34,.493,0,.122,.972,.929);box(g,Y,.34*a,.51,.47,.161,.159,.041)}
   box(g,N,0,1.049,0,.385,.142,.136);box(g,N,0,.974,0,.529,.152,.143);star(g,Y,0,.45,.486,.208);
   batch(g);return g
 });
 const buoy=Array.from({length:12},(_,i)=>{const g=group(field);ring(g,0,0,0,.657).rotation.x=PI/2;batch(g);return g});
 function shark(){
  let g=group(set),c=0x3275b4;
  ell(g,c,0,0,0,.64,.62,1.272);ell(g,W,0,-.163,.27,.607,.5,1.073);
  for(let a of [-1,1]){ell(g,c,.702*a,0,0,.599,.103,.364).rotation.y=.48*a;ell(g,W,a*.381,.283,.804,.15);ell(g,N,a*.381,.31,.918,.086)}
  cyl(g,c,0,.765,-.159,.034,.979,.358,4).rotation.x=-.37;
  ell(g,c,0,.24,-1.25,.144,.54,.314).rotation.x=-.59;batch(g);return g
 }
 const fish=[shark(),shark(),shark()];
 const coins=Array.from({length:9},()=>{let a=group(field);cyl(a,Y,0,0,0,.316,.113).rotation.x=PI/2;star(a,W,0,0,.083,.202);batch(a);return a});
 const night=[0xffffff,0xffce96,0xb9fffe,0xff657e,0x773cae,0x72518f];
 const envs=[],events=[];
 const aurora=group(field),foamLine=group(set);
 for(let j=0;j<41;j++){
  let x=(j-20)*.38,off=.716*sin(j*.34);
  for(let k=0;k<2;k++)box(aurora,k?0x53f9e6:0x99afff,x,.117+k*.226,-12.242+off+k*.29,.427,.21,.331,true);
 }
 batch(aurora);
 for(let k=0;k<24;k++){
  let a=k*tau/24;let o=ell(foamLine,0xc4ffff,5.643*cos(a),-.883,2.844*sin(a),.407,.02,.115,true);o.rotation.y=-a+PI/2
 }
 batch(foamLine);
 const dais=group(front);
 cyl(dais,0x0c5387,0,-.469,0,1.037,.246);
 cyl(dais,W,0,-.291,0,1.104,.162);wall(dais,Y,0,-.217,0,1.022,.064);batch(dais);
 const shine=group(set);
 for(let j=0;j<20;j++){const x=sin(j*16.81)*7.7,z=cos(j*8.8)*11;let a=star(shine,W,x,-1.229,z,.039+.078*abs(sin(j)),true);a.rotation.x=-PI/2}
 batch(shine);
 const sky=group(set);
 for(let j=0;j<11;j++)for(let n=-2;n<=2;n++)ell(sky,0xe9ffff,sin(j*33.71)*9+n*.723,1.3+cos(j*9.1)*2.73,-21,.932,.95-abs(n)*.267,.514,true);
 batch(sky);
 const dockLight=group(front);
 for(let k=0;k<12;k++){let x=k*1.071-5.901,y=4.98+.036*x*x;
  line(dockLight,N,[x,y,-10],[x+1.071,4.98+.036*(x+1.071)**2,-10],.023);
  cyl(dockLight,[P,Y,0x28dcce,0xff71af][k%4],x+.53,y-.317,-10,.369,.613,.01,3,true).scale.z=.063
 }
 batch(dockLight);
 function backdrop(i){
 const a=group(field);
 for(let d of [-1,1]){
 const g=group(a,d*5.45,-1.25,-11.68);
 if(i===0){ell(g,0xffd889,0,0,0,2.61,.522,1.92);palm(g,0,0,2.773)}
 if(i===1){cyl(g,0x793326,0,0,0,1.648,1,.872,8).scale.z=1.332;cyl(g,N,0,1.54,0,.093,3.874);box(g,N,0,2.135,0,2.045,1.765,.135);ell(g,W,0,2.2,.18,.548,.532,.266);for(let k of [-1,1])ell(g,N,k*.206,2.224,.437,.127)}
 if(i===2||i===3){for(let j=0;j<3;j++){let x=j*1.21-1.21;cyl(g,i===2?0x8cf5ff:0x753242,x,1,j%2, .645,2.5+j*.436,1.419,6);cyl(g,i===2?W:0xff5317,x,2.266+j*.218,j%2,.657,.351,.788,6)}}
 if(i===4){for(let j=-1;j<=1;j++){let x=j*1.53;ell(g,j?0xfa6bdd:0x56ffff,x,1.43,0,.733,.743,.712,true);for(let k=-1;k<=1;k++)line(g,0x73dcff,[x+.26*k,1,0],[x+.34*k,.12,.516],.054,true)}}
 if(i===5){ell(g,0x665b86,0,1.63,0,2.816,1.478,1.29);for(let j=0;j<3;j++)line(g,Y,[j%2*.669,1.84-j*.36,.91],[(1-j%2)*.668,1.48-j*.36,1.29],.134,true)}
 }
 batch(a);return a
 }
 function hazard(id){
 const a=group(field);
 if(id===2){let q=shark();a.add(q);q.scale.setScalar(1.96);q.rotation.x=-.61}
 else if(id===3){for(let j=0;j<11;j++){let x=.096*j;ell(a,0xbc31b5,x,.412*j,0,.678-j*.036,.531,.681-j*.036);ell(a,0xff9dda,x,.412*j,.598-j*.036,.19,.16,.079)}}
 else if(id===4){ell(a,0x2985de,0,0,0,1.614,1.244,1.952);ell(a,W,0,-.402,.363,1.51,.892,1.72);for(let k of [-1,1])ell(a,N,k*.862,.246,1.568,.134);for(let j=-3;j<=3;j++)line(a,0x6efaff,[0,1,0],[j*.424,3.31-abs(j)*.227,.03],.089)}
 else if(id===5){for(let j=0;j<9;j++)wall(a,j%2?0x8fb8f6:0xc8e6ff,.18*sin(j),.434*j,0,.21+j*.169,.163)}
 else if(id===8||id===10){ell(a,id===8?N:0xff4d14,0,0,0,.716);star(a,Y,0,0,.697,.342);for(let j=0;j<4;j++)ell(a,j%2?0xff5723:Y,0,.79+.334*j,0,.384-.071*j,.425,.311)}
 else if(id===11)cyl(a,0x89eaff,0,0,0,.276,1.918,1.36,6);
 else if(id===9)for(let i=-6;i<=6;i++){ell(a,0x20baff,i*.925,.5,0,1,1.8,.721);ell(a,W,i*.925,2,.1,.719,.5,.645)}
 else if(id===7)ring(a,0,1,0,.875);
 batch(a);return a
 }
 // Preserve the gameplay coordinates, including jump and collision distances.
 let expansion=0,anchor=0;
 const deckZ=z=>z+(z-anchor)*expansion;
 function dynamic(v,t,home,out,aspect){
  let u=R.clamp((v.t-30)/1.24,0,1);
  const a=v.cfg.boats===3?R.clamp((v.t-18)/1.12,0,1):1;
  const final=u*u*(3-2*u),short=R.clamp((aspect-.515)/.15,0,1);
  anchor=2.65*final;
  expansion=home||out?0:(.26-.14*short)*a*a*(3-2*a)+(.66-.155*short)*final;
  const i=v.cfg.world;
  sea.material.color.setHex(home||out?0xffffff:night[i]);foam.scale.y=1;
  for(const q of envs)if(q)q.visible=false;
  for(const q of events)if(q)q.visible=false;
  aurora.visible=i===2&&!home&&!out;aurora.position.z=v.cfg.boats===3&&v.t<18?0:5.15;foamLine.visible=home&&!captain;foamLine.scale.setScalar(1+.039*sin(3*t));
  if(home||out)return;
  const env=envs[i]||(envs[i]=backdrop(i));env.visible=true;env.position.z=(v.cfg.boats<3?4.6:4.6*R.clamp((v.t-18)/1.8,0,1))+3.96*R.clamp((v.t-30)/1.66,0,1);
  coins.forEach((q,j)=>{const p=v.coins[j];q.visible=!!p;if(p){q.position.set(p.x,.586-v.boats[0].r*p.x,deckZ(p.z));q.rotation.y=t*3+j}});
  let e=v.storm;
  if(e&&e.id>1&&e.id!==6){
   let q=events[e.id]||(events[e.id]=hazard(e.id)),f=v.t-e.at;
   q.visible=true;q.position.set(e.x,0,deckZ(2.65));
   if(e.id===9)q.position.set(0,-.7,deckZ(2.65+f*5));
   else if(e.id===5)q.rotation.y=t*8;
   else if(e.id===3){q.position.z=deckZ(1);q.rotation.x=1.26*max(0,1-abs(f)*1.8)}
   else if(e.id===4||e.id===2||e.id===11)q.position.set(e.x,-1.363+max(0,1-abs(f)*.889)*1.59,deckZ(5.995)+abs(f));
   else if(e.id!==7){q.position.y=-f*5;if(f>.34)q.visible=false}
  }
 }

 const crest=group(field);
 for(let j=0;j<26;j++){let z=(j-12.5)*.51;ell(crest,0x18e4fc,0,0,z,.61,.81+cos(j)*.26,.84,true);ell(crest,W,.19,.55+cos(j)*.22,z,.39,.48,.447,true)}
 batch(crest);
 let toss=[],lastWave=0;
 function update(v,t,{home,out,album,w,h}){
  field.visible=!home&&!out;front.visible=home||out;horizon.visible=home&&state==='home';
  dynamic(v,t,home,out,w/h);
  const diy=state==='design'&&!album,portMode=state==='shop'&&!album;
  sky.visible=home&&!captain;sky.position.x=sin(t*.21)*.76;shine.position.z=.313*sin(t);dockLight.visible=home&&harborN<3&&!diy&&!album;dais.visible=diy&&captain;fleet.visible=portMode;harbor.visible=!diy&&!out&&!album;
  if(harbor.userData.wheel)harbor.userData.wheel.rotation.z=.32*t;
  floater.visible=!(diy&&captain);
  floater.position.set(0,.063*sin(2*t),0);floater.rotation.y=diy?turn+.287+.13*sin(t):portMode?-.163+.057*sin(t):-.109;
  for(let g of [...boats,...buoy])if(g)g.visible=false;
  foam.position.x=.36*sin(t*1.5);foam.position.z=.42*sin(t*1.1);
  for(let [i,b] of v.boats.entries()){
   let o=boats[i];o.visible=v.t<b.until+.8;o.position.set(0,b.h,deckZ(b.z));o.rotation.x=b.flip?tau*(1-b.flip/1.26):0;o.rotation.z=-Math.atan(b.r);o.scale.x=sqrt(1+b.r*b.r);
   if(i)o.scale.z=1+expansion;
   if(!i){
    o.children[0].scale.z=o.children[1].scale.z=1+expansion;
    const nose=o.children[2],flag=o.children[3];
    nose.scale.setScalar(.85);nose.position.x=.115;
    flag.scale.x=.92;flag.position.z=-expansion*1.693;
    o.children[4].scale.z=1+expansion;
    o.userData.plate.position.z=2.637*(1+expansion);
   }
  }
  for(let [i,q] of fish.entries()){
    if(home||out){q.visible=i<2&&!diy;q.position.set((i?1:-1)*(5.18+.36*sin(t*1.3)),-.948+.109*sin(t),3.38);q.rotation.y=(i?-.62:.62)}
    else{q.visible=true;q.position.set((i?1:-1)*(i===2?4.16*sin(t):6.45),-.964+.17*sin(t*3),i===2?7.24:6*sin(t*.72+i));q.rotation.y=i===2?PI/2:cos(t*.72+i)<0?PI:0}
  }
  for(let p of v.players){let q=buoy[p.i];q.visible=p.wet>0;q.position.set(p.x,-.732+.143*sin(6*t),deckZ(p.z))}
  const after=toss.filter(o=>v.t-o.t>=0&&v.t-o.t<.622);toss=after;
  for(let [i,q] of luggage.entries()){
    let o=[...v.cases,...after][i];q.visible=!!o;if(!o)continue;
    if(o.type){let f=(v.t-o.t)/.622;q.position.set(o.x+(o.x>0?1:-1)*f*4.46,2.72*sin(PI*f)-f,deckZ(o.z)+3*f);q.rotation.set(f*tau,0,f*4)}
    else{let b=v.boats[o.b];q.position.set(o.x,b.h-o.x*b.r+max(0,.441-(v.t-o.born))*4.06,deckZ(o.z));q.rotation.set(0,.18,-Math.atan(b.r))}
  }

  let side=v.wind||lastWave?.n||1,at=v.wind?v.wave:lastWave?.t??-9,f=v.t-at;
  crest.visible=f>=-1.58&&f<.47;
  crest.scale.z=1+expansion;crest.position.set(side*(f<0?-5.9+f*.638:-5.9+f*27),-.34-f*.86,deckZ(0));crest.rotation.y=side>0?0:PI;
  if(f>0)crest.position.y=-1.41;
 }
 function pose(v,p,t,k,{home,out,album}){
  if(home){
   if(!album&&state==='design')return {hidden:k!==0,dir:turn+.19*sin(t),scale:captain?1.18:1.283,gy:captain?-.192:.066,y:captain?-.2:.077};
   return {hidden:album?k>2:k>0,y:.081,gy:.076,scale:k?1.17:state==='shop'&&!album?1.128:1.67}
  }
  if(out)return {y:.04,gy:.02,scale:k?1.32:1.83};
  if(p.wet)return {z:deckZ(p.z),y:-1.25+.146*sin(6*t),gy:-8,scale:.82,dir:0};
  return {z:deckZ(p.z),rot:p.air?0:-Math.atan(v.boats[p.boat].r),scale:p.i?.794:.965}
 }
 function overlay(v,t,{project,text,w,c,h,me}){
  const p=v.players[me],o=R.options(v,p);
  if(v.storm&&!v.storm.fired){
   const e=v.storm;
   if([2,3,4,5,8,10,11].includes(e.id)){
    const [x,y]=project(e.x,.29,deckZ(2.65));c.strokeStyle='#ff3755';c.lineWidth=4;c.fillStyle='#ff00463d';c.beginPath();c.ellipse(x,y,w*.152,w*.112,0,0,tau);c.fill();c.stroke();text('!',x,y,w*.06)
   }
  }
  for(let [i,b] of v.boats.entries()){
   if(v.t>=b.until)continue;
   let [x,y]=project(0,b.h,deckZ(b.z+2.737));
   if(i&&b.until-v.t<5)text('撤离 ↓ '+Math.ceil(b.until-v.t),x,y,w*.041,'#ffe762','#a62145');
   else if(!i)text(b.stress>.26?'⚠ 即将翻船！':'',x,y,w*.041,'#fff4aa',b.stress>.26?'#aa1636':'#12366a')
  }
  for(let bag of v.cases){
   const [x,y]=project(bag.x,1.4+sin(4*t)*.11+R.ground(v,{boat:bag.b,x:bag.x}),deckZ(bag.z));
   text(o.box===bag?'扔 +2':'+2',x,y,w*.037,'#ffee3a')
  }
  if(!p.wet){const b=v.boats[p.boat],cx=w*.5,cy=h*.302; if(abs(b.r)>.12&&v.t<37){c.save();c.translate(cx,cy);c.rotate(Math.atan(b.r));c.strokeStyle='#142861';c.lineCap='round';c.lineWidth=w*.025;c.beginPath();c.moveTo(-w*.13,0);c.lineTo(w*.13,0);c.stroke();c.strokeStyle='#ffea42';c.lineWidth=w*.011;c.stroke();c.restore();text(b.r>0?'◀':'▶',cx-(b.r>0?1:-1)*w*.18,cy,w*.046,'#fffb54')}}
  if(v.t>37&&v.t<42){text(String(Math.ceil(42-v.t)),.5*w,h*.315,w*.111,'#ffdc37','#cc294e')}
  
  if(p.wet){let [x,y]=project(p.x,1,deckZ(p.z));text('你',x,y,w*.046,'#ffeb2a')}
 }
 return {dress,rotate(x){turn+=x},shift:v=>v.phase==='race'?(v.cfg.boats===3?-2.65*(1-R.clamp((v.t-18)/1.12,0,1)):0)+R.clamp((v.t-30)/1.24,0,1)*2.42:0,pitch:.891,angle:.397,width:13.61,span:14.32,depth:23.36,update,pose,overlay,badge:(v,p,is)=>p.wet?null:is?'你':String(p.score),event(e){if(e.type==='throw')toss.push(e);if(e.type==='wave')lastWave=e},reset(){toss=[];lastWave=null}}
}

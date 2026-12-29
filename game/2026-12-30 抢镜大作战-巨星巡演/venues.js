// Venue sets share one camera and one scoring plane. Build only the stops actually visited.
function TourSets(scene,original,sky,originalLamp){
 const T=THREE,{group,mesh,ell,cyl,box,line,star,hoop,batch,tex}=PArts,{PI,sin,cos}=Math,tau=2*PI;
 const W=0xfffdf4,K=0x1d144f,Y=0xffd135,P=0xff375f,C=0x43fafa,L=0xad73ff;
 const themes=[
 null,
 ['#190750','#b920e5','#f96aca','#36178c','#7040cc',0x4bfaff,0xff41d3,'DISCO'],
 ['#0b1252','#2740bd','#fa468c','#292550','#4d4198',0xff5593,0xffdb47,'LIVE'],
 ['#285af5','#6ccffd','#f4ffff','#8ee6ff','#c4ffff',0x1789e8,0xfffafa,'SNOW'],
 ['#fe868c','#ffccbc','#fff9bb','#ffcccb','#ffe8d7',0xff5a79,0xffca3e,'LOVE'],
 ['#1294fa','#60efff','#fffad4','#ffbd66','#ffda91',0x108cdc,0xff3a31,'AHOY'],
 ['#3853e0','#6acbff','#ffbddd','#b265ef','#ff8eba',0x602fd0,0xffec4e,'FLY'],
 ['#101256','#5e23ab','#ff5786','#41378b','#584dbb',0xff4779,0xffde34,'2027']
 ];
 function make(id){
  const g=group(scene),structures=group(g),spinner=group(g),motion=[],[top,mid,low,one,two,a,b,word]=themes[id];
  let seed=id*27183;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  const back=tex(640,1280,(c,w,h)=>{
   const grad=c.createLinearGradient(0,0,0,h*.66);
   grad.addColorStop(0,top);grad.addColorStop(.46,mid);grad.addColorStop(1,low);c.fillStyle=grad;c.fillRect(0,0,w,h);
   for(let j=0;j<122;j++){let x=rand()*w,y=rand()*h*.46,r=rand()*1.62;c.fillStyle='#ffffff9c';c.beginPath();c.arc(x,y,r,0,tau);c.fill();if(j%7===0){c.fillRect(x-4,y-.6,8,1.2);c.fillRect(x-.6,y-4,1.2,8)}}
  });
  function billboard(parent,x,y,z,width,label,ink,fg){
   const map=tex(768,222,(c,w,h)=>{
    c.fillStyle=ink;c.beginPath();c.roundRect(11,16,w-22,h-32,48);c.fill();c.strokeStyle=fg;c.lineWidth=7;c.stroke();
    c.font='1000 italic 139px Arial Black, Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.fillText(label,378,120,656);
    for(let x of [44,w-44])for(let dy of [-39,0,39]){c.beginPath();c.arc(x,112+dy,8,0,tau);c.fill()}
   });
   mesh(parent,new T.PlaneGeometry(width,width*222/768),new T.MeshBasicMaterial({map,transparent:true}),x,y,z)
  }
  const floor=group(spinner);floor.scale.z=1;
  const tiles=tex(960,960,(c,w,h)=>{
    for(let i=0;i<12;i++)for(let j=0;j<12;j++){
      c.fillStyle=(i+j)%2?one:two;c.fillRect(i*80,j*80,80,80);c.strokeStyle='#ffffff46';c.lineWidth=3;c.strokeRect(i*80,j*80,80,80)
    }
    c.translate(480,480);
    for(let [r,color,t] of [[430,'#ffffff80',24],[366,'#ffffff55',5],[270,'#ffffff55',4]]){
      c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=color;c.lineWidth=t;c.stroke()
    }
    for(let k=0;k<40;k++){
      c.rotate(tau/40);c.fillStyle=k%2?'#fff':'#ffe963';c.fillRect(-14,408,28,12)
    }
  });
  const surf=mesh(floor,new T.CircleGeometry(4.65,80),new T.MeshBasicMaterial({map:tiles}),0,0,0);surf.rotation.x=-PI/2;
  for(let [y,r,h,tint] of [[-.261,4.78,.451,a],[-.129,4.79,.07,W],[-.362,4.798,.098,b]])cyl(structures,tint,0,y,0,r,h,r,72,true);
  const table=group(g);table.scale.z=.824;table.add(spinner);
  const lower=group(table);
  for(const child of structures.children.slice())lower.add(child);batch(lower);
  if(id!==6)box(structures,id===5?0x10a5d5:id===3?0xddfaff:id===4?0xff9893:K,0,-.67,0,50,.26,34,true);
  const title=group(g,0,2.89,-6.2);
  billboard(title,0,0,0,4.29,word,id===4?'#f34767':id===5?'#186ccb':id===3?'#3797fd':'#221249',id===1?'#44ffff':id===7?'#ffe447':'#fffdee');
  for(let side of [-1,1])star(title,b,2.38*side,0,0,.263,true);
  batch(title);
  for(let side of [-1,1]){
   const x=side*3.89;
   if([1,2,7].includes(id)){
    for(let j=0;j<4;j++){
     const post=group(structures,x+side*j*1.9,0,-5.57);
     for(let m of [-1,1])cyl(post,a,m*.233,1.96,0,.039,5.62);
     for(let m=0;m<7;m++)line(post,m%2?b:W,[-.23,m*.682,0],[.23,m*.682+.68,0],.024,true);
     box(post,K,0,.54,.419,1.32,2.1,.68);
     for(let y of [.16,1.03]){hoop(post,y>.5?a:b,0,y,.811,.369,.045,true);ell(post,0x7762cc,0,y,.783,.193,.195,.039)}
    }
    for(let j=0;j<11;j++){
      const col=j%2?a:b,h=.42+rand()*1.75;
      box(structures,col,side*(.17+j*.327),h/2-.24,-7,.258,h,.16,true);
      box(structures,W,side*(.17+j*.327),h-.14,-7,.282,.08,.21,true)
    }
    for(let k=0;k<3;k++){
      const beam=group(g,x+side*(k*.83),1.64,-4.88-k*.23);
      cyl(beam,new T.MeshBasicMaterial({color:k%2?a:b,transparent:true,opacity:.168,depthWrite:false,blending:T.AdditiveBlending}),0,4.71,0,.777,9.42,.054,12);
      ell(beam,W,0,0,0,.148,.148,.148,true);
      motion.push(t=>beam.rotation.z=side*(.55+.464*sin(t*1.94+k*3.4)))
    }
    if(id===1){
      const ball=group(g,x*.82,3.97,-4.36);
      cyl(ball,W,0,2.14,0,.013,3.6);ell(ball,0x96a2fa,0,0,0,.699);
      for(let k=0;k<110;k++){let ang=k*tau/18,lat=Math.floor(k/18)*.437-1.12;box(ball,[a,b,W,L][k%4],.71*cos(lat)*sin(ang),.71*sin(lat),.71*cos(lat)*cos(ang),.172,.195,.072,true).rotation.set(-lat,ang,0,'YXZ')}
      batch(ball);motion.push(t=>ball.rotation.y=t*.87)
    }
    if(id===7)for(let j=0;j<42;j++){
      let u=side*(.27+j*.52),y=rand()*3.7-1;
      box(structures,0x452587,u,y-3,-9-rand()*3,.77,6,.87);
      for(let k=0;k<6;k++)box(structures,k%2?Y:C,u,y-.384*k,-8.41,.39,.055,.061,true)
    }
   }else if(id===3){
    for(let j=0;j<10;j++){
      const tree=group(structures,side*(2.61+j*1.37),-.6,-5.61+sin(j)*2.27),h=3+rand()*3.47;
      cyl(tree,0x956447,0,.73,0,.14,1.77);
      for(let k=0;k<3;k++){
        let r=1.18-.24*k;for(let offset of [0,.22])cyl(tree,offset?W:k%2?0x329bd3:0x04a7ae,0,h*(.36+.224*k)+offset,0,.01,h*.496,r,9)
      }
      star(tree,Y,0,h*1.075,0,.243)
    }
    for(let k=0;k<7;k++)ell(structures,W,k*side*1.54,-.368,-5.73,1.22,.58,1.43);
   }else if(id===4){
    const cake=group(structures,side*3.34,0,-2.71);
    for(let n=0;n<3;n++){
      const r=.76-n*.17,y=.153+.354*n;
      cyl(cake,0xff6283,0,y,0,r,.349,r,28);cyl(cake,W,0,y+.103,0,r+.035,.126,r+.035,28);
      for(let j=0;j<10;j++){
        const u=r*sin(j*.628),v=r*cos(j*.628);
        ell(cake,W,u,y+.052,v,.127,.128,.127);
        if(j%2===0)ell(cake,0xff2151,u*.86,y+.234,v*.86,.084,.102,.08)
      }
    }
    star(cake,Y,0,1.4,0,.279,true);
    for(let k=0;k<5;k++){
     let x=side*(4.15+k*1.91);
     cyl(structures,W,x,1.25,-4.77,.22,3.58,.22,12);
     cyl(structures,Y,x,2.72,-4.77,.398,.17);
     for(let j=0;j<8;j++)ell(structures,[P,W,0xff658a][j%3],x+.52*cos(j*2.4),3.23+.326*sin(j*4),-4.77+.313*cos(j),.39)
    }
    for(let j=0;j<13;j++){
      let angle=j*PI/24;
      ell(structures,[W,0xff9cb8,P,Y][j%4],side*3.41*cos(angle),.67+3.47*sin(angle),-6.58,.363)
    }
   }else if(id===5){
    for(let k=0;k<34;k++)box(structures,W,side*rand()*12,-.51,rand()*14-7,rand()*1.54,.036,.1,true);
    const edge=group(structures,x,.24,-5.66);
    cyl(edge,0xe54828,0,1.65,0,.596,3.76,.811);
    for(let y of [1.7,2.2,2.7])cyl(edge,W,0,y,0,.742,.26);
    cyl(edge,K,0,3.48,0,.733,.413);
    for(let k=0;k<12;k++){cyl(structures,W,k*.77*side,.324,-5.26,.048,1.74);if(k%3===0)hoop(structures,P,k*.77*side,.543,-5.19,.393,.097)}
    box(structures,W,0,1.17,-5.25,18,.11,.11)
   }else if(id===6){
    for(let k=0;k<9;k++){
     const cloud=group(g,side*(2+k*1.655),rand()*3-2.4,-5.7-k*.46);
     ell(cloud,W,0,0,0,2,.66,1.24,true);ell(cloud,W,.22,.43,.05,1.19,.94,1.14,true);batch(cloud);
     motion.push(t=>cloud.position.x=side*(2+k*1.655)+sin(t*.72+k))
    }
    for(let j=0;j<2;j++){
     const o=group(g,side*(4.73+j*3.5),3,-7);
     for(let k=0;k<12;k++){let ang=k*PI/6;ell(o,k%2?a===L?C:P:W,cos(ang)*.863,0,sin(ang)*.863,.424,1.591,.424)}
     cyl(o,0x874423,0,-2.09,0,.51,.53,.368);batch(o);motion.push(t=>o.position.y=3.61+.594*sin(t+side+j))
    }
   }
  }
  if(id===2||id===4)for(const [x,z] of PanicRules.pads){
    cyl(structures,b,x,.032,z,.671,.064,.71);cyl(structures,id===4?W:a,x,.078,z,.55,.068);
    star(structures,id===4?P:Y,x,.123,z,.384,true).rotation.x=-PI/2
  }
  batch(structures);
  return {g,back,update(t,s){motion.forEach(fn=>fn(t));spinner.rotation.y=id===1?s.clock*.59*s.dir:0;title.position.y=2.85+.104*sin(t*2)}}
 }
 const sets={};let last;
 return function(s,show,t){
  const id=show?0:PanicRules.venue(s);
  const o=id?(sets[id]||(sets[id]=make(id))):null;
  if(last&&last!==o)last.g.visible=false;
  original.visible=!o;scene.background=o?o.back:sky;
  if(originalLamp)originalLamp.visible=!show;
  if(o){o.g.visible=true;o.update(t,s)}
  last=o
 }
}
import * as T from 'three';
import {roads,blocks,stalls,routes,along,water} from './town.mjs';
const geo={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,14),cone:new T.ConeGeometry(.5,1,12),ball:new T.SphereGeometry(.5,12,8),leaf:new T.IcosahedronGeometry(.5,0),roof:new T.CylinderGeometry(.50,.57,1,4)};
const temp=new T.Object3D();
const facade=['#f9d6a6','#afd9ca','#f4b69c','#f8e2af','#9fc7cd','#fad3a6'];
const roofs=['#b8594b','#4b8385','#b97750','#628f97'];
export function buildTown(scene){
 const lists=new Map(),maps=new Map(),signMaterials=new Map();
 function add(type,x,y,z,w,h,d,c,ry=0,rx=0,rz=0){
  temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(rx,ry,rz,'YXZ');temp.updateMatrix();
  if(!lists.has(type))lists.set(type,[]);lists.get(type).push([temp.matrix.clone(),new T.Color(c)]);
 }
 const box=(...a)=>add('box',...a), cyl=(...a)=>add('cyl',...a), ball=(...a)=>add('ball',...a);
 function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t}
 function sign(x,y,z,w,h,angle,word,bg,ink='#fff3ce',sub=''){
  const key=[word,bg,ink,sub].join('/');if(!maps.has(key)){
   const t=canvas(512,192,g=>{g.fillStyle=bg;g.fillRect(0,0,512,192);g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(9,9,494,174);g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink;
    g.font='900 '+(word.length>5?'58':'74')+'px "Microsoft YaHei",sans-serif';g.fillText(word,256,sub?78:99,474);
    if(sub){g.font='bold 24px Arial';g.fillText(sub,256,147)}
   });maps.set(key,t);signMaterials.set(key,new T.MeshBasicMaterial({map:t,side:T.DoubleSide}))
  }
  const p=new T.Mesh(new T.PlaneGeometry(w,h),signMaterials.get(key));p.position.set(x,y,z);p.rotation.y=angle;scene.add(p);
 }
 const sky=canvas(4,512,g=>{const v=g.createLinearGradient(0,0,0,512);v.addColorStop(0,'#4da8c6');v.addColorStop(.49,'#a1d9de');v.addColorStop(.78,'#ffdea7');v.addColorStop(1,'#e5c8a3');g.fillStyle=v;g.fillRect(0,0,4,512)});
 scene.background=sky;scene.fog=new T.FogExp2('#b6dad2',.0081);
 box(0,-2.15,0,710,2,710,'#46b8b4');box(0,-.93,0,128,1.7,128,'#e8c291');
 const land='#d4cfa5',sea='#46b5af',road='#657d80',line='#f3dc9b',curb='#f3e5c0';
 box(0,-.16,0,125,.24,125,land);
 for(const k of roads){box(k,-.025,0,9,.085,123,road);box(0,-.016,k,123,.087,9,road)}
 for(const v of roads)for(let i=-58;i<=58;i+=6.7){
  if(roads.some(x=>Math.abs(x-i)<6))continue;
  box(v,.04,i,.14,.026,2.9,line);box(i,.047,v,2.9,.028,.14,line);
 }
 for(const a of [-1,1])for(const b of [-1,1]){
  const x=26*a,z=26*b;
  box(x,.035,z,42.8,.14,42.8,curb);box(x,.119,z,40.2,.08,40.2,'#d9cfae');
 }
 for(const x of roads)for(const z of roads)for(const ax of [-1,1]){
  for(let i=-2;i<=2;i++){box(x+i*1.02,.055,z+ax*6.4,.54,.025,1.7,'#e9e6cc');box(x+ax*6.4,.056,z+i*1.02,1.7,.025,.54,'#e9e6cc')}
 }
 for(let t=-60;t<=60;t+=4){
  for(const k of [-62,62]){box(k,.14,t,1.4,.4,3.9,curb);box(t,.14,k,3.9,.4,1.4,curb)}
 }
 box(27,.18,-27,36,.18,34,'#bd9875');box(27,.30,-27,34,.07,32,sea);
 for(let i=0;i<65;i++){const x=11+(i*17.37)%32,z=-42+(i*7.09)%30;box(x,.35,z,.5+(i%4)*.6,.015,.10,i%3?'#75cac3':'#a7dcd0')}
 function shadow(x,z,w,d){box(x+.35,.185,z+.34,w+.45,.035,d+.42,'#aca98e')}
 function house(b,i){
  const {x,z,w,d,h,face}=b,c=facade[i%facade.length],top=roofs[i%4];shadow(x,z,w,d);
  box(x,h/2+.16,z,w,h,d,c);box(x,.5,z,w+.13,.72,d+.13,'#d7bc99');
  box(x,h-.17,z,w+.28,.24,d+.28,'#fff0c9');box(x,h+.23,z,w+.68,.55,d+.68,top);
  box(x,h+.56,z,w-.4,.16,d-.4,top);box(x+w*.23,h+1,z+d*.22,1.55,.9,1.2,'#cfbfa2');
  const dir=[[0,-1],[1,0],[0,1],[-1,0]][face], [nx,nz]=dir,tx=nz,tz=-nx;
  const half=(nx?w:d)/2,span=nx?d:w,rot=Math.atan2(nx,nz);
  function faceBox(u,y,out,width,high,deep,col){box(x+nx*(half+out)+tx*u,y,z+nz*(half+out)+tz*u,width,high,deep,col,rot)}
  function window(u,y,wide){
   faceBox(u,y,0,wide+.28,1.68,.18,'#faf1d4');faceBox(u,y,.11,wide,1.43,.12,'#447578');
   faceBox(u,y+.43,.19,wide,.12,.12,'#90aaa1');faceBox(u,y,.22,.105,1.43,.06,'#f8e4bf');
   faceBox(u,y-.9,.15,wide+.46,.18,.45,top);
  }
  for(let u=-span*.32;u<=span*.33;u+=Math.max(2.35,span*.31)){
   if(h>5.5)window(u,h-1.9,1.30);
   if(b.style==='house')window(u,2,1.22);
  }
  if(b.style!=='house'){
   faceBox(0,1.45,.07,span*.76,2.55,.22,'#335f61');faceBox(-span*.13,1.45,.21,.15,2.5,.11,curb);
   const palette=b.sign==='柠檬茶铺'?'#d6a627':b.sign==='集市饭堂'?'#2d8d83':'#df634a';
   const count=Math.max(5,Math.round(span/.92)),width=span*.94/count;
   for(let j=0;j<count;j++){
    const u=(j+.5-count*.5)*width,col=j%2?'#fff0cc':palette;
    faceBox(u,2.98,.77,width+.018,.17,1.78,col);faceBox(u,2.81,1.60,width+.018,.33,.13,col);
   }
   faceBox(0,4.03,.12,span*.86,1.18,.3,'#285454');
   sign(x+nx*(half+.29),4.03,z+nz*(half+.29),span*.81,1.05,rot,b.sign,'#294d4b');
   for(const u of [-span*.31,span*.31]){
    faceBox(u,.51,.86,1.05,.8,.7,'#a87747');faceBox(u,.99,.86,1.16,.19,.8,'#e2a94e');
   }
  }
  const sideX=nx?0:1,sideZ=nx?1:0,sideHalf=sideX?w/2:d/2;
  for(const f of [-.23,.23]){
   const px=x+sideX*(sideHalf+.04)+sideZ*f*w,pz=z+sideZ*(sideHalf+.04)+sideX*f*d;
   box(px,h*.54,pz,sideX?.13:1.45,1.65,sideZ?.13:1.45,'#769393');
  }
  for(const facing of [0,1,2,3]){
   if(facing===face)continue;
   const [ox,oz]=[[0,-1],[1,0],[0,1],[-1,0]][facing],len=ox?d:w,dep=(ox?w:d)*.5;
   const yaw=Math.atan2(ox,oz);
   for(let j=-1;j<=1;j++){
    const px=x+ox*(dep+.092)+oz*j*len*.27,pz=z+oz*(dep+.092)-ox*j*len*.27,y=h>6?h-1.94:h*.54;
    box(px,y,pz,1.13,1.40,.18,'#f6deaf',yaw);
    box(px+ox*.11,y+.025,pz+oz*.11,.92,1.16,.10,'#52767a',yaw);
    box(px+ox*.17,y-.05,pz+oz*.17,.92,.08,.06,'#bbc6ae',yaw);
    box(px+ox*.16,y-.77,pz+oz*.16,1.37,.16,.39,'#ba8c69',yaw);
   }
  }
  if(i%3===0){box(x-w*.24,h+1.08,z-d*.22,.72,1.3,.75,'#c18e70');box(x-w*.24,h+1.75,z-d*.22,.91,.18,.92,'#e5c49a')}
 }
 blocks.forEach(house);
 // Arcades, stalls and open produce boxes frame the diagonal market alley.
 for(let i=0;i<stalls.length;i++){const s=stalls[i],col=['#e46a50','#dfb141','#4eaa91'][i%3];
  shadow(s.x,s.z,3,3);box(s.x,1,s.z,2.75,1.35,2.35,'#ba8f5d');
  for(const k of [-1,1])for(const j of [-1,1])box(s.x+k*1.25,1.55,s.z+j*.95,.11,2.8,.11,'#705d46');
  for(let k=0;k<5;k++)box(s.x+(k-2)*.66,2.88,s.z,.67,.23,3.3,k%2?'#fff0d1':col);
  for(let k=-1;k<=1;k++)ball(s.x+k*.67,1.81,s.z, .66,.58,.68,k%2?'#eab63e':'#c9683c');
 }
 // Clock has faces on both the boulevard and the south lane.
 const cx=-22,cz=-6;
 cyl(cx,.42,cz,6,.8,6,'#debf93');box(cx,4.25,cz,3.7,8,3.7,'#e8bb7b');
 for(const d of [-1,1])for(const e of [-1,1])box(cx+d*1.78,4.5,cz+e*1.78,.33,8.3,.33,'#f7e5ba');
 box(cx,8,cz,4.8,.42,4.8,'#9e6953');box(cx,9.7,cz,4,3.2,4,'#e8c18c');
 for(let i=0;i<4;i++){const yaw=i*Math.PI/2,nx=Math.sin(yaw),nz=Math.cos(yaw);
  const f=canvas(128,128,g=>{g.fillStyle='#34595a';g.fillRect(0,0,128,128);g.fillStyle='#fff0c7';g.beginPath();g.arc(64,64,56,0,Math.PI*2);g.fill();g.translate(64,64);g.strokeStyle='#34595a';
   for(let j=0;j<12;j++){g.rotate(Math.PI/6);g.lineWidth=3;g.beginPath();g.moveTo(0,-45);g.lineTo(0,-50);g.stroke()}g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(-20,-18);g.lineTo(0,0);g.lineTo(0,-36);g.stroke()});
  const mesh=new T.Mesh(new T.PlaneGeometry(2.75,2.75),new T.MeshBasicMaterial({map:f}));mesh.position.set(cx+nx*2.025,9.68,cz+nz*2.025);mesh.rotation.y=yaw;scene.add(mesh)
 }
 box(cx,11.35,cz,4.7,.38,4.7,'#426d6a');add('cone',cx,12.9,cz,6.1,3,6.1,'#3c807c');cyl(cx,14.83,cz,.14,1.5,.14,'#ae7e45');ball(cx,15.45,cz,.53,.53,.53,'#e9bc42');
 const lx=57,lz=-57;
 for(let i=0;i<6;i++)cyl(lx,1.22+i*2.15,lz,4.7-i*.34,2.22,4.7-i*.34,i%2?'#f4e4c2':'#dd6147');
 cyl(lx,13.2,lz,4.2,.48,4.2,'#3d6166');cyl(lx,14.26,lz,2.65,1.8,2.65,'#ffdb79');
 for(const k of [0,1,2,3])box(lx+Math.sin(k*1.57)*1.27,14.25,lz+Math.cos(k*1.57)*1.27,.17,1.9,.17,'#305a5c');
 add('cone',lx,15.9,lz,4.1,1.8,4.1,'#bc5345');
 function ribbon(r,t1,t2,h1,h2,w,thick,col,offset=0){
  const p=along(r,(t1+t2)/2,offset),dy=h2-h1;
  box(p.x,(h1+h2)/2-thick/2,p.z,w,thick,Math.hypot(t2-t1,dy),col,Math.atan2(r.dx,r.dz),-Math.atan2(dy,t2-t1))
 }
 for(const r of routes.slice(0,2)){
  const roof=r.id==='roof',color=roof?'#d67e60':'#c4945f';
  ribbon(r,0,r.run,.20,r.top,r.width,.22,color);
  if(roof){ribbon(r,r.run,20.5,r.top,r.top,r.width,.35,'#ca7454');ribbon(r,26,r.run+r.flat,r.top,r.top,r.width,.35,'#ca7454')}
  else ribbon(r,r.run,r.run+r.flat,r.top,r.top,r.width,.35,'#b58557');
  if(roof){
   ribbon(r,r.run+r.flat,r.len,r.top,.18,r.width,.18,color);
   for(const t of [10,14,18,28]){const p=along(r,t);box(p.x,1.72,p.z,5.8,3.1,3.7,'#e1bc8c',Math.atan2(r.dx,r.dz));}
   for(let t=9;t<30;t+=1.6)if(t<=20.3||t>=26)ribbon(r,t,t+.14,r.top+.035,r.top+.035,r.width,.05,'#af624d');
  }else{
   ribbon(r,8,r.len, .42,.42,10.8,.20,'#a9805b');ribbon(r,30,r.len-5,.67,.67,r.width,.20,'#e3b681');ribbon(r,r.len-5,r.len,.67,.16,r.width,.16,'#e3b681');
   for(let t=10;t<r.len;t+=4){const p=along(r,t,5.19);cyl(p.x,.7,p.z,.32,1.3,.32,'#805f4a')}
  }
  for(const n of [-1,1])ribbon(r,0,r.run,.27,r.top+.07,.20,.05,'#ffdf80',n*(r.width*.5-.20));
  for(const t of [2,4,6]){const p=along(r,t);box(p.x,t/r.run*r.top+.25,p.z,1.5,.06,.24,'#fff1bb',Math.atan2(r.dx,r.dz))}
 }
 function tree(x,z,s=1){
  cyl(x,.30,z,2.5*s,.30,2.5*s,'#bead89');cyl(x,1.5*s,z,.48*s,3*s,.48*s,'#966c48');
  add('leaf',x,3.75*s,z,3.8*s,4.7*s,3.8*s,'#70a678',x);
  add('leaf',x+.6*s,3.35*s,z+.25*s,2.7*s,3*s,2.7*s,'#47977d',z);
 }
 for(const p of [[-6,23],[-6,10],[6,29],[5,-22],[-7,-39],[-34,6],[-44,6],[33,45],[45,22],[-46,19],[-45,30],[-19,46],[-38,-46],[22,-6],[38,-6],[-59,-4],[-58,33],[59,36],[59,45],[-58,-35]])tree(...p,.82);
 for(let i=0;i<17;i++){const a=i*2.399,x=Math.cos(a)*107,z=Math.sin(a)*106;
  add('leaf',x,-3,z,26+(i%3)*12,12+i%4*3,23+i%3*8,'#85ac96',a);add('leaf',x+3,1,z-1,18,9,16,'#94b69b',a);
 }
 for(let i=0;i<27;i++){const a=i*2.4,rr=110+(i%3)*20,x=Math.cos(a)*rr,z=Math.sin(a)*rr;
  ball(x,22+(i%5)*3,z,11,2.9,4.3,'#fff1d4');ball(x+3,23+(i%5)*3,z,5,3.7,4.2,'#fff1d4');
 }
 for(const [x,z] of [[-7,48],[6,7],[-6,-16],[46,8],[46,-40],[-46,-4],[-47,-43],[-28,46],[6,-46],[32,58]]){
  cyl(x,2.5,z,.16,5,.16,'#477375');box(x+.43,5,z,.98,.12,.17,'#477375');ball(x+.91,4.86,z,.59,.33,.59,'#ffe7a2');
 }
 // Beach parasols and fishing boats make different shores recognizable at speed.
 for(let j=0;j<4;j++){const x=17+j*10,z=59+(j%2);cyl(x,1.45,z,.13,2.8,.13,'#a57b59');add('cone',x,2.9,z,3.8,1,3.8,j%2?'#e97756':'#e9b743');box(x,.25,z-1,1.35,.26,2.9,'#f3d7a5')}
 for(let j=0;j<7;j++){const x=j<3?16+j*9:73+j%2*5,z=j<3?-16-j*4:(j-5)*21;
  add('ball',x,.58,z,2.15,.83,5.1,j%2?'#e1855c':'#ecdfb9',.38);box(x,1.15,z,1.05,.72,1.72,'#ffe5b8',.38);cyl(x,2.2,z,.09,2.4,.09,'#806b52');
 }
 sign(-53,4.7,-54.5,7,1.55,0,'鱼市北门','#306d6a','#ffe6a7','FISH MARKET');
 sign(59,3.1,1,4.4,1.3,-Math.PI/2,'湾城轮渡','#3e7777','#fff0cf','FERRY PIER');
 // The starting block is a breakfast street. Pots, hanging pennants and signs
 // sit above the rider's sight line so the lane remains readable on a phone.
 function beam(a,b,thick,col){
  const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),mid=v.length();
  temp.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  temp.scale.set(thick,mid,thick);temp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());temp.updateMatrix();
  lists.get('cyl').push([temp.matrix.clone(),new T.Color(col)]);
 }
 function baskets(x,z){for(let i=0;i<2;i++){box(x+i*.75,.48,z,.69,.60,.82,'#ad7951');box(x+i*.75,.77,z,.71,.14,.87,'#d4aa6f');
  for(let n=0;n<4;n++)ball(x+i*.75-.18+n%2*.32,.90,z-.19+Math.floor(n/2)*.3,.36,.32,.35,i?'#e9a144':'#75a45e')}}
 const ax=-6.65,az=38.4;
 box(ax,.88,az,2.3,1.30,3.25,'#d68153');box(ax,1.58,az,2.48,.20,3.43,'#f1c985');
 for(const i of [-1,1])for(const j of [-1,1])box(ax+i*1.03,2.09,az+j*1.47,.105,2.68,.105,'#815b42');
 for(let j=0;j<7;j++){const col=j%2?'#ffedc2':'#d5563e',z=az+(j-3)*.51;box(ax,3.40,z,3.15,.23,.52,col);box(ax+1.51,3.20,z,.16,.40,.52,col)}
 sign(ax,2.98,az+1.57,2,.60,0,'阿福早点','#b74732');
 for(let n=0;n<3;n++){cyl(ax+.65,1.78,az+(n-1)*.65,.49,.20,.49,'#e1e6d3');ball(ax+.65,1.9,az+(n-1)*.65,.43,.14,.43,'#e7ac50')}
 for(const k of [-1,1])for(const j of [-1,1])add('cyl',ax+k*.94,.29,az+j*1.14,.51,.16,.51,'#465957',0,0,Math.PI/2);
 baskets(ax,az+2.10);
 function planter(x,z){
  cyl(x,.65,z,.95,.86,.95,'#b87553');cyl(x,1.08,z,1.05,.16,1.05,'#de9c66');
  for(let i=0;i<6;i++){const a=i*1.04;add('leaf',x+Math.cos(a)*.26,1.45+i%2*.18,z+Math.sin(a)*.26,.59,1.0,.59,i%2?'#488e77':'#79a86a',a)}
 }
 for(const [x,z] of [[5.2,20.4],[5.2,13.1],[-6.7,41.1],[-8.2,40.4],[45,1.8],[-45,-21],[-38,2.4],[27.4,46]])planter(x,z);
 for(const [x,z] of [[-8,29],[8,29],[-7,-31],[7,-31],[-44,-5],[-44,6]]){cyl(x,3.4,z,.17,6.8,.17,'#a97c54');ball(x,6.82,z,.34,.34,.34,'#c09a63')}
 function bunting(x1,z1,x2,z2){
  const points=[];for(let j=0;j<=12;j++){const t=j/12;points.push([x1+(x2-x1)*t,6.7-.93*Math.sin(t*Math.PI),z1+(z2-z1)*t])}
  for(let j=1;j<points.length;j++){beam(points[j-1],points[j],.038,'#756f55');const [x,y,z]=points[j];const col=['#dd7252','#efcc6a','#69a7a0','#ffebc3'][j%4];add('cone',x,y-.31,z,.65,.60,.19,col,0,Math.PI)}
 }
 for(const side of [-1,1])bunting(side*8,29,side*5.65,28);
 bunting(-7,-31,7,-31);bunting(-44,-5,-44,6);
 // Roof signs can be recognized by their silhouette before their text is legible.
 const qx=9.6,qz=17;cyl(qx,6.95,qz,1.65,2.8,1.65,'#edb14f');cyl(qx,8.38,qz,1.87,.22,1.87,'#f9ead0');
 for(let i=0;i<9;i++){const a=i*.72;ball(qx+.79*Math.cos(a),6.15+(i%2)*.2,qz+.79*Math.sin(a),.28,.26,.28,'#664f41')}
 beam([qx,8.4,qz],[qx-.53,9.8,qz+.16],.18,'#409789');
 const bx=-14,bz=43;ball(bx,6.21,bz,3.8,2.1,3.8,'#b84633');cyl(bx,6.62,bz,3.8,.32,3.8,'#ffe3a2');ball(bx,6.79,bz,3.37,.46,3.37,'#e7a553');
 for(const k of [-.22,.22])beam([bx+k,6.83,bz],[bx+k+1.05,9.02,bz+.15],.09,'#674d3e');
 for(const [x,z] of [[-26,4],[-14,3],[9,24],[6,32],[-44,-9],[49,-31],[34,57],[-57,12]]){
  box(x,.61,z,1.83,.18,.58,'#bb8054');for(const v of [-.62,.62])box(x+v,.35,z,.14,.5,.44,'#547373');box(x,1.02,z+.22,1.82,.31,.12,'#cb9663')
 }
 for(const z of [-40,-17,8,22,43])for(const x of [-4.05,4.05]){
  box(x,.052,z,.12,.019,4.8,'#92a099');
  for(let i=0;i<4;i++)box(x,.065,z+i*.14,.43,.02,.055,'#485f60')
 }
 for(const [x,z] of [[-23,-11],[55,6],[61,-33]]){box(x,4,z,.54,7.6,.54,'#c99355');beam([x,7.7,z],[x-3.2,8.8,z],.23,'#c99355');beam([x-3.2,8.8,z],[x-3.2,6.4,z],.045,'#716e58')}
 for(const [geometry,instances] of lists){
  const mesh=new T.InstancedMesh(geo[geometry],new T.MeshLambertMaterial({flatShading:geometry==='leaf'}),instances.length);
  instances.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});mesh.computeBoundingSphere();scene.add(mesh);
 }
}


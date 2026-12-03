import * as T from 'three';
import {blocks,roads,routes,along} from './town.mjs';

function seeded(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
function texture(width,height,fn){
 const c=document.createElement('canvas');c.width=width;c.height=height;fn(c.getContext('2d'));
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
function glow(g,x,y,r,color){
 const v=g.createRadialGradient(x,y,0,x,y,r);v.addColorStop(0,color);v.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=v;g.fillRect(x-r,y-r,2*r,2*r);
}
function sky(scene){
 const map=texture(2048,640,g=>{
  const rnd=seeded(42),grad=g.createLinearGradient(0,0,0,640);
  for(const [p,c] of [[0,'#19254c'],[.23,'#414d82'],[.46,'#897bad'],[.63,'#ed9e9c'],[.74,'#ffbf94'],[1,'#6785a1']])grad.addColorStop(p,c);
  g.fillStyle=grad;g.fillRect(0,0,2048,640);
  for(let i=0;i<720;i++){const x=rnd()*2048,y=rnd()*310;g.globalAlpha=(1-y/350)*(.3+rnd()*.6);g.fillStyle='#ffefde';g.fillRect(x,y,rnd()<.12?2:1,1.5)}
  g.globalAlpha=1;
  for(const x of [380,1520]){glow(g,x,257,80,'rgba(255,207,187,.27)');g.fillStyle='#ffdfbc';g.beginPath();g.arc(x,257,15,0,Math.PI*2);g.fill()}
  for(let j=0;j<68;j++){const x=rnd()*2048,y=230+rnd()*180;g.fillStyle=j%2?'rgba(255,201,184,.21)':'rgba(104,107,154,.20)';g.beginPath();g.ellipse(x,y,30+rnd()*115,1+rnd()*4,-.016,0,Math.PI*2);g.fill()}
  for(let k=0;k<3;k++){
   g.fillStyle=['#b496b2','#9484a8','#827e9d'][k];g.beginPath();g.moveTo(0,640);
   for(let x=0;x<=2048;x+=4){const a=x/2048*Math.PI*2;
    g.lineTo(x,425+k*13+Math.sin(a*5+k*3)*17+Math.cos(a*13+k)*6+Math.sin(a*18)*3)}
   g.lineTo(2048,640);g.fill()
  }
  for(let x=0;x<2048;){const w=5+rnd()*17,h=5+rnd()*33;g.fillStyle='#797895';g.fillRect(x,496-h,w,h);for(let j=3;j<w-2;j+=5){g.fillStyle='#e7c49f';g.fillRect(x+j,500-h,1.4,2)}x+=w+2}
 });
 const dome=new T.Mesh(new T.CylinderGeometry(205,205,155,80,1,true),new T.MeshBasicMaterial({map,side:T.BackSide,depthWrite:false,fog:false}));dome.position.y=40;dome.renderOrder=-10;scene.add(dome);
 scene.fog=new T.FogExp2('#a999b2',.007);
}
function pavement(scene){
 const size=2048,range=128,k=size/range;
 const map=texture(size,size,g=>{
  const rnd=seeded(77);g.translate(size/2,size/2);g.scale(k,k);
  // The road surface and its pools of light share world coordinates with the shops.
  g.save();g.beginPath();for(const r of roads){g.rect(r-4.52,-62,9.04,124);g.rect(-62,r-4.52,124,9.04)}g.clip();
  g.fillStyle='#435369';g.fillRect(-64,-64,128,128);
  for(let i=0;i<63000;i++){const x=rnd()*128-64,z=rnd()*128-64;g.fillStyle=i%2?'rgba(193,202,211,.12)':'rgba(23,35,59,.20)';g.fillRect(x,z,.035+rnd()*.15,.035+rnd()*.09)}
  for(const p of [[-4,35,'251,140,76'],[4,20,'255,194,95'],[-4,26,'248,110,72'],[4,28,'246,139,99'],[-50,-20,'255,164,99'],[50,-20,'246,121,80'],[3,-20,'89,200,218'],[26,51,'255,186,97']]){
   g.save();g.translate(p[0],p[1]);g.scale(.66,1.5);glow(g,0,0,6.2,'rgba('+p[2]+',.40)');
   for(let i=0;i<240;i++){const y=(rnd()-.5)*12,x=(rnd()-.5)*3.8;g.fillStyle='rgba('+p[2]+','+(rnd()*.28*(1-Math.abs(y)/6))+')';g.fillRect(x,y,.06+rnd()*.72,.025+rnd()*.08)}
   g.restore();
  }
  g.strokeStyle='#c9ac76';g.lineWidth=.105;g.setLineDash([1.65,2.95]);
  for(const r of roads)for(const [a,b] of [[-44,-8],[8,44]]){g.beginPath();g.moveTo(r,a);g.lineTo(r,b);g.moveTo(a,r);g.lineTo(b,r);g.stroke()}
  g.setLineDash([]);g.fillStyle='#cdd0c4';
  for(const x of roads)for(const z of roads)for(const d of [-1,1])for(let j=-2;j<=2;j++){g.fillRect(x+j*.88-.21,z+d*6.3-.75,.45,1.50);g.fillRect(x+d*6.3-.75,z+j*.88-.21,1.5,.45)}
  for(const r of roads)for(const s of [-1,1])for(const [a,b] of [[-45,-7],[7,45]]){
   g.fillStyle='#a4a39d';g.fillRect(r+s*4.04,a,.07,b-a);g.fillRect(a,r+s*4.04,b-a,.07);
   for(let j=a+2;j<b;j+=12.1){g.fillStyle='#2e4052';g.fillRect(r+s*3.8-.19,j,.4,.9);g.fillStyle='#839095';
    for(let u=0;u<5;u++)g.fillRect(r+s*3.8-.15,j+.12+u*.14,.29,.035)}
  }
  g.restore();
  // Offset, soft-edged contact shadows ground each block and street tree.
  for(const b of blocks){g.save();g.translate(b.x,b.z);g.shadowColor='rgba(19,27,55,.42)';g.shadowBlur=10;g.fillStyle='rgba(22,31,56,.30)';
   g.beginPath();g.moveTo(-b.w/2,-b.d/2);g.lineTo(b.w/2,-b.d/2);g.lineTo(b.w/2+b.h*.51,-b.d/2+b.h*.18);g.lineTo(b.w/2+b.h*.51,b.d/2+b.h*.18);g.lineTo(-b.w/2,b.d/2);g.closePath();g.fill();g.restore()}
  for(const [x,z] of [[-6,23],[-6,10],[6,29],[5,-22],[-34,6],[33,45],[-46,19],[-38,-46],[38,-6]]){
   g.save();g.translate(x+1.1,z+.6);g.scale(1.4,.68);glow(g,0,0,2.4,'rgba(23,31,53,.50)');g.restore()}
  for(const x of roads)for(const z of roads){if(Math.abs(x+z)%3===1)continue;g.save();g.translate(x+2.5,z-2);g.strokeStyle='#75818a';g.fillStyle='#425063';g.lineWidth=.07;g.beginPath();g.arc(0,0,.58,0,Math.PI*2);g.fill();g.stroke();for(let n=-2;n<=2;n++)g.fillRect(-.42,n*.14,.84,.035);g.restore()}
 });
 const ground=new T.Mesh(new T.PlaneGeometry(range,range),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=.219;ground.renderOrder=-2;scene.add(ground);
 const shade=new T.Mesh(new T.PlaneGeometry(125,125),new T.ShadowMaterial({opacity:.33,depthWrite:false}));shade.rotation.x=-Math.PI/2;shade.position.y=.228;shade.receiveShadow=true;shade.renderOrder=-1;scene.add(shade);
}
const signStyles={
 noodle:{c:'#e85835',dark:'#662e38',word:'阿福湯麵',en:'NOODLE HOUSE'},
 tea:{c:'#ffbf4c',dark:'#247774',word:'手打檸檬',en:'LEMON TEA'},
 fish:{c:'#59ccbf',dark:'#215a73',word:'灣城魚市',en:'FRESH FISH'},
 pier:{c:'#f6a260',dark:'#435273',word:'港口食堂',en:'PIER DINER'}
};
function poster(kind){
 const s=signStyles[kind];
 return texture(384,512,g=>{
  const grad=g.createLinearGradient(0,0,384,512);grad.addColorStop(0,s.dark);grad.addColorStop(1,s.c);g.fillStyle=grad;g.fillRect(0,0,384,512);
  g.strokeStyle='#ffdaa5';g.lineWidth=4;g.strokeRect(13,13,358,486);g.lineWidth=1.5;g.strokeRect(21,21,342,470);
  g.fillStyle='#ffe7bd';g.textAlign='center';g.font='bold 19px Arial';g.fillText('•   B A Y   C I T Y   •',192,59);
  const disc=g.createRadialGradient(165,186,4,192,196,130);disc.addColorStop(0,'#fff0b0');disc.addColorStop(1,'#efb077');g.fillStyle=disc;g.beginPath();g.arc(192,201,109,0,Math.PI*2);g.fill();
  g.save();g.translate(192,202);g.strokeStyle=s.dark;g.lineWidth=8;g.lineCap='round';
  if(kind==='noodle'||kind==='pier'){
   g.beginPath();g.moveTo(-72,7);g.bezierCurveTo(-64,82,65,82,73,7);g.fillStyle='#d54b40';g.fill();g.stroke();g.fillStyle='#ffc77b';g.beginPath();g.ellipse(0,7,72,18,0,0,Math.PI*2);g.fill();g.stroke();
   g.lineWidth=4;for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(i*15,8);g.bezierCurveTo(i*15+33,-7,i*15-24,-11,i*15+4,-18);g.stroke()}
   for(const x of [0,12]){g.beginPath();g.moveTo(x+18,-12);g.lineTo(x+72,-73);g.stroke()}
   g.strokeStyle='#fff5d2';for(const x of [-42,-14]){g.beginPath();g.moveTo(x,-18);g.bezierCurveTo(x-15,-37,x+14,-42,x,-58);g.stroke()}
  }else if(kind==='tea'){g.fillStyle='#378478';g.beginPath();g.moveTo(-45,-40);g.lineTo(42,-40);g.lineTo(31,65);g.lineTo(-31,65);g.closePath();g.fill();g.stroke();g.fillStyle='#ffcc47';g.beginPath();g.arc(16,12,27,0,Math.PI*2);g.fill();g.stroke();g.beginPath();g.moveTo(8,-40);g.lineTo(22,-76);g.lineTo(43,-76);g.stroke()}
  else{g.fillStyle='#60c2b1';g.beginPath();g.ellipse(-5,0,54,31,-.18,0,Math.PI*2);g.fill();g.stroke();g.beginPath();g.moveTo(42,0);g.lineTo(75,-28);g.lineTo(77,23);g.closePath();g.fill();g.stroke();g.fillStyle=s.dark;g.beginPath();g.arc(-32,-6,5,0,Math.PI*2);g.fill()}
  g.restore();g.fillStyle='#fff0d2';g.font='900 67px "Microsoft YaHei",sans-serif';g.fillText(s.word,192,398,324);
  g.font='bold 23px Arial';g.fillText(s.en,192,447);g.fillRect(136,467,112,3);
 });
}
export function dressNight(scene){
 sky(scene);pavement(scene);
 const groups=new Map(),textures=new Map();
 const gs={box:new T.BoxGeometry(1,1,1),ball:new T.SphereGeometry(.5,18,12),bar:new T.CylinderGeometry(.5,.5,1,12),leaf:new T.IcosahedronGeometry(.5,1)};
 const o=new T.Object3D();
 function add(shape,x,y,z,w,h,d,c,unlit=false,ry=0,rz=0){
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,ry,rz);o.updateMatrix();
  const key=shape+Number(unlit);if(!groups.has(key))groups.set(key,{shape,unlit,items:[]});groups.get(key).items.push([o.matrix.clone(),new T.Color(c)]);
 }
 function b(x,y,z,w,h,d,c,lit=false){add('box',x,y,z,w,h,d,c,lit)}
 function print(map,x,y,z,width,height,ry=0){
  const m=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.y=ry;scene.add(m);
 }
 function billboard(kind,x,y,z,w,h,ry=0){if(!textures.has(kind))textures.set(kind,poster(kind));print(textures.get(kind),x,y,z,w,h,ry)}
 const halos=[];
 function lantern(x,y,z,s){
  halos.push(x,y,z);
  add('ball',x,y,z,s,.88*s,s,'#ff925d',true);
  for(const v of [-.32,-.16,0,.16,.32]){const width=s*Math.sqrt(1-(v/.44)**2);add('bar',x,y+v*s,z,width,.023*s,width,'#ee6d43',true)}
  for(const k of [-1,1])add('bar',x,y+k*.422*s,z,.44*s,.10*s,.44*s,'#825039');
  add('bar',x,y-.63*s,z,.055*s,.39*s,.055*s,'#ffcb68',true);
 }
 // Two heavy lacquered uprights and a pitched, tiled crown frame the market entrance.
 // Leave headroom for the chase camera as it follows a rider through either side.
 const lift=4.2;
 for(const x of [-5.65,5.65]){b(x,.5,28,1.05,.7,1.1,'#778296');b(x,3.55+lift/2,28,.66,5.9+lift,.67,'#a64142');
  b(x,5.98+lift,28,1.37,.32,1,'#cf7257');b(x,6.23+lift,28,1.09,.26,.97,'#edac70')}
 b(0,6.55+lift,28,12.8,.58,.91,'#722f3c');b(0,6.78+lift,28,13.05,.13,1.18,'#ffa56a',true);
 const verts=[],uvs=[],idx=[];
 for(let i=0;i<=36;i++){const x=(i/36-.5)*13.7,curve=Math.pow(Math.abs(x)/6.85,3)*.63;
  for(const [dz,dy] of [[-.98,0],[0,.49],[.98,0]]){verts.push(x,6.93+lift+curve+dy,28+dz);uvs.push(i/36,(dz+1)*.5)}
  if(i<36){let a=i*3;for(let j=0;j<2;j++){idx.push(a+j,a+j+1,a+j+3,a+j+1,a+j+4,a+j+3)}}
 }
 const crownGeo=new T.BufferGeometry();crownGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));crownGeo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));crownGeo.setIndex(idx);crownGeo.computeVertexNormals();
 const tiles=texture(768,128,g=>{g.fillStyle='#365665';g.fillRect(0,0,768,128);for(let j=0;j<64;j++){g.fillStyle='#202e41';g.fillRect(j*12,0,3,128);g.fillStyle='#68a2a3';g.fillRect(j*12+4,0,2,128)}for(const y of [5,62,121]){g.fillStyle='#c58c70';g.fillRect(0,y,768,3)}});
 const cap=new T.Mesh(crownGeo,new T.MeshLambertMaterial({map:tiles,side:T.DoubleSide}));cap.castShadow=true;scene.add(cap);
 function plaque(title,caption){
  return texture(768,200,g=>{g.fillStyle='#193e4b';g.fillRect(0,0,768,200);g.strokeStyle='#f1ad68';g.lineWidth=7;g.strokeRect(6,6,756,188);g.strokeStyle='#5fc3b6';g.lineWidth=2;g.strokeRect(16,16,736,168);g.textAlign='center';g.fillStyle='#ffe9ac';g.font='900 94px "Microsoft YaHei",sans-serif';g.fillText(title,384,112);g.fillStyle='#85dcd4';g.font='bold 29px Arial';g.fillText(caption,384,163)})
 }
 print(plaque('灣 城 夜 市','B A Y   N I G H T   M A R K E T'),0,6.20+lift,28.66,5.7,1.5);
 for(const x of [-5,-3.9,3.9,5]){b(x,5.52+lift,28,.035,.95,.035,'#70455a');lantern(x,4.98+lift,28,1.08)}
 // Shop portraits face the road at an angle, readable both on approach and in profile.
 billboard('noodle',-5.9,3.25,38.89,1.75,2.32,.49);
 billboard('tea',5.65,4.25,20.6,2.15,2.87,-.48);
 billboard('fish',-47,3.12,-15,2.5,3.3,.65);
 billboard('pier',55.8,3.4,-16,2.3,3.1,-.62);
 // Tall projecting shop signs are silhouettes as well as readable navigation.
 function hangingSign(x,y,z,words,light,sub,ry){
  const tex=texture(160,400,g=>{const v=g.createLinearGradient(0,0,160,400);v.addColorStop(0,'#193345');v.addColorStop(1,'#374254');g.fillStyle=v;g.fillRect(0,0,160,400);g.strokeStyle=light;g.lineWidth=4;g.strokeRect(7,7,146,386);
   g.fillStyle=light;g.font='900 81px "Microsoft YaHei",sans-serif';g.textAlign='center';g.shadowColor=light;g.shadowBlur=8;
   words.split('').forEach((char,i)=>g.fillText(char,80,108+i*91));g.shadowBlur=0;g.font='bold 19px Arial';g.fillText(sub,80,375)});
  print(tex,x,y,z,1.25,3.12,ry);
 }
 hangingSign(-4.7,4.7,35.8,'牛肉麵','#ffac70','NOODLES',.38);
 hangingSign(5.35,5.35,18.4,'檸檬茶','#8de9d5','TEA BAR',-.32);
 // The tower's four arched doors prevent the plaza from turning into a blank
 // wall at street level. The illustrated panels are shared by all four sides.
 const doors=texture(288,512,g=>{
  g.fillStyle='#bf9278';g.fillRect(0,0,288,512);for(let y=0;y<512;y+=32){g.fillStyle='rgba(96,67,73,.24)';g.fillRect(0,y,288,2);for(let x=(y%64?25:5);x<288;x+=61)g.fillRect(x,y,2,32)}
  g.fillStyle='#e2bf96';g.beginPath();g.arc(144,180,107,Math.PI,0);g.lineTo(251,500);g.lineTo(37,500);g.fill();
  g.fillStyle='#536672';g.beginPath();g.arc(144,180,88,Math.PI,0);g.lineTo(232,500);g.lineTo(56,500);g.fill();
  g.fillStyle='#eec38d';g.beginPath();g.arc(144,180,72,Math.PI,0);g.fill();
  g.strokeStyle='#5d6c70';g.lineWidth=6;for(const a of [-2.55,-2.0,-1.57,-1.1,-.59]){g.beginPath();g.moveTo(144,180);g.lineTo(144+Math.cos(a)*70,180+Math.sin(a)*70);g.stroke()}
  for(let j=0;j<2;j++){const x=66+81*j;g.fillStyle='#385765';g.fillRect(x,191,75,300);g.strokeStyle='#838c86';g.lineWidth=3;g.strokeRect(x+7,199,61,155);g.strokeRect(x+7,369,61,109);g.fillStyle='#e8bd78';g.fillRect(j?x+5:x+65,340,5,20)}
 });for(let i=0;i<4;i++){const a=i*Math.PI/2;print(doors,-22+Math.sin(a)*1.902,3.26,-6+Math.cos(a)*1.902,3.19,6.1,a)}
 for(const q of [-1,1])for(const t of [-1,1]){b(-22+q*1.8,5.7,-6+t*1.8,.31,.26,.31,'#dca97f');b(-22+q*1.8,2.0,-6+t*1.8,.37,.28,.37,'#dca97f')}
 for(const [x,z,dx] of [[-6.3,37.1,1],[6.55,19,-1],[-46,-16,-1],[58,-19,-1],[24,46,1]]){
  for(let i=-2;i<=2;i++){const zz=z+i*.87;b(x,3.64,zz,.05,.61,.05,'#7b5857');lantern(x,3.24,zz,.66)}
  b(x+dx*.1,3.84,z,.22,.11,4.3,'#ffca7e',true);
 }
 for(let i=0;i<blocks.length;i++){const h=blocks[i];
  // Backlit multi-pane windows, shutters, and small roof dormers vary by block.
  for(const k of [-1,0,1]){const x=h.x+k*h.w*.26,z=h.z+h.d/2+.23,y=h.h>6?h.h-1.94:h.h*.54;
   const col=['#f5b47b','#ffd99c','#9cc1bd','#e69779'][(i+Math.abs(k))%4];b(x,y,z,.76,1.02,.04,col,true);b(x,y+.07,z+.03,.82,.065,.05,'#6d6570');b(x,y,z+.04,.07,1.05,.05,'#6d6570');
   if(i%2===0){b(x-.58,y,z,.16,1.25,.13,'#477a78');b(x+.58,y,z,.16,1.25,.13,'#477a78')}
  }
  if(i%3!==2){for(const sign of [-1,1]){const g=new T.BoxGeometry(h.w+1,.19,h.d*.56);
    const m=new T.Mesh(g,new T.MeshLambertMaterial({color:i%2?'#536e80':'#9d555b'}));m.position.set(h.x,h.h+1.08,h.z+sign*h.d*.255);m.rotation.x=sign*.19;scene.add(m)}
   b(h.x,h.h+1.62,h.z,h.w+1,.20,.23,'#cc9378')}
 }
 for(const r of routes){const n=r.id==='roof'?-2.65:2.75;
  for(const t of [1.3,3.1,4.9]){const p=along(r,t,n);add('ball',p.x,.42+(r.top?t/r.run*r.top:0),p.z,.22,.16,.22,'#ffe088',true)}}
 // Painted directional street furniture beside the actual shortcut entrances.
 for(const [r,caption] of [[routes[0],'屋顶飞跃'],[routes[1],'码头飞跃'],[routes[2],'穿行鱼市']]){
  const p=along(r,3,-r.width*.5-.35);b(p.x,1.47,p.z,.12,2.4,.12,'#6b685d');print(plaque(caption,'S H O R T C U T'),p.x,2.52,p.z,2.35,.89,-.13);
 }
 // Tile joints on sloped red roofing are aligned to the same ride surface.
 const roof=routes[0],roofPaint=texture(256,256,g=>{
  const rnd=seeded(431);for(let j=0;j<8;j++)for(let i=-1;i<9;i++){
   const x=i*36+(j%2)*18,y=j*32;const grad=g.createLinearGradient(x,y,x,y+32);
   grad.addColorStop(0,'#de8a68');grad.addColorStop(.70,['#b65f52','#c56e59','#c87760'][Math.floor(rnd()*3)]);grad.addColorStop(1,'#794950');
   g.fillStyle=grad;g.fillRect(x,y,36,32);g.strokeStyle='#a25b50';g.lineWidth=1.6;g.strokeRect(x+.7,y+.7,35,31)
  }});roofPaint.wrapS=T.RepeatWrapping;roofPaint.wrapT=T.RepeatWrapping;
 const tileMat=new T.MeshLambertMaterial({map:roofPaint,side:T.DoubleSide});
 for(const [from,to,low,high] of [[0,8,.24,3.94],[8,20.5,3.94,3.94],[26,30,3.94,3.94],[30,roof.len,3.94,.24]]){
  const points=[along(roof,from,-3),along(roof,from,3),along(roof,to,-3),along(roof,to,3)];
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap((p,i)=>[p.x,i<2?low:high,p.z]),3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,(to-from)/5,1,(to-from)/5],2));g.setIndex([0,2,1,1,2,3]);g.computeVertexNormals();
  const m=new T.Mesh(g,tileMat);m.receiveShadow=true;scene.add(m);
 }
 // Trees now read as layered crowns with lit tips and a cooler underside.
 for(const [x,z] of [[-6,23],[-6,10],[6,29],[-34,6],[-44,6],[45,22],[-46,19],[-19,46],[-38,-46],[22,-6],[38,-6],[-58,33],[59,45]]){
  for(let i=0;i<6;i++){const a=i*2.4;add('leaf',x+Math.cos(a)*.77,3.0+(i%3)*.51,z+Math.sin(a)*.75,1.95,1.64,1.83,['#427775','#7d9d83','#69978a'][i%3],false,a)}
 }
 const haloGeometry=new T.BufferGeometry();
 haloGeometry.setAttribute('position',new T.Float32BufferAttribute(halos,3));
 const bloom=texture(96,96,g=>glow(g,48,48,47,'rgba(255,153,89,.63)'));
 const haloPoints=new T.Points(haloGeometry,new T.PointsMaterial({size:2.35,map:bloom,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));scene.add(haloPoints);
 const steam=[];
 const mistTex=texture(64,64,g=>glow(g,32,32,31,'rgba(255,232,202,.68)'));
 for(const [x,y,z] of [[-6.65,1.82,38.4],[-14,7.1,43],[-42,3,-13]]){
  for(let i=0;i<3;i++){const sprite=new T.Sprite(new T.SpriteMaterial({map:mistTex,transparent:true,depthWrite:false}));scene.add(sprite);steam.push({x,y,z,i,sprite})}
 }
 for(const {shape,items,unlit} of groups.values()){
  const m=new T.InstancedMesh(gs[shape],unlit?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),items.length);
  items.forEach(([mat,c],i)=>{m.setMatrixAt(i,mat);m.setColorAt(i,c)});m.computeBoundingSphere();m.castShadow=!unlit;m.receiveShadow=!unlit;scene.add(m);
 }
 // Small groups walk along pavements. Their bodies share one instanced draw.
 const paths=[[-4.9,17,-4.9,26],[5.5,25,5.5,38],[-30,4.8,-19,4.8],[-46,-8,-46,-21],[46,-20,46,-33],[23,57,34,57]];
 const crowd=new T.InstancedMesh(gs.box,new T.MeshLambertMaterial(),paths.length*9);
 crowd.name='pedestrians';crowd.frustumCulled=false;scene.add(crowd);const pivot=new T.Object3D(),pose=new T.Object3D();
 const outfit=['#d96d61','#69a898','#d1ae68','#9993bd','#639caa','#dc987d'];
 for(let i=0;i<paths.length;i++)['#354959','#354959',outfit[i],outfit[i],outfit[i],'#e0ae83','#58495a','#f9ce89','#dd9b70'].forEach((c,j)=>crowd.setColorAt(i*9+j,new T.Color(c)));
 function animate(t){
  for(const p of steam){const a=(t*.42+p.i/3)%1;p.sprite.position.set(p.x+Math.sin(a*5+p.i)*.23,p.y+a*1.55,p.z+a*.2);p.sprite.scale.setScalar(.32+a*.9);p.sprite.material.opacity=(1-a)*.72}
  paths.forEach(([x,z,ex,ez],i)=>{const phase=t*.13+i*1.37,n=(1-Math.cos(phase))*.5,step=Math.sin(t*5.7+i)*Math.min(1,Math.abs(Math.sin(phase))*2);
   pivot.position.set(x+(ex-x)*n,.17+Math.abs(step)*.035,z+(ez-z)*n);pivot.rotation.y=Math.atan2(ex-x,ez-z)+(Math.sin(phase)<0?Math.PI:0);pivot.updateMatrix();
   const part=(j,x,y,z,w,h,d,rx=0)=>{pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,0,0);pose.updateMatrix();pose.matrix.premultiply(pivot.matrix);crowd.setMatrixAt(i*9+j,pose.matrix)};
   part(0,-.13,.42,.07*step,.19,.63,.23,step*.34);part(1,.13,.42,-.07*step,.19,.63,.23,-step*.34);part(2,0,.98,0,.55,.65,.32);
   part(3,-.35,1.01,0,.16,.51,.18,-step*.30);part(4,.35,1.01,0,.16,.51,.18,step*.30);part(5,0,1.52,.01,.41,.42,.38);part(6,0,1.74,-.03,.45,.14,.43);
   part(7,0,1.26,.16,.43,.085,.09);part(8,-.35,.70,.04,.13,.15,.15)
  });crowd.instanceMatrix.needsUpdate=true;
 }
 return animate;
}


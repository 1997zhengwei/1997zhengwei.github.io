import * as T from 'three'
let seed=7349
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function paint(w,h,draw){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 draw(cv.getContext('2d'),w,h)
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
function grad(c,h,...colors){
 const g=c.createLinearGradient(0,0,0,h)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function grain(c,w,h,a){
 const image=c.getImageData(0,0,w,h),pixels=image.data
 for(let i=0;i<pixels.length;i+=4){
 const n=(random()-.5)*a
 for(let j=0;j<3;j++)pixels[i+j]+=n
 }
 c.putImageData(image,0,0)
}
export function pavement(){
 const asphalt=paint(1024,1024,(c,w,h)=>{
 c.fillStyle='#444e60';c.fillRect(0,0,w,h)
 for(let i=0;i<950;i++){
 const x=random()*w,y=random()*h,r=random()*76+6,g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,random()>.45?'#020b1a1f':'#a5c9e31b');g.addColorStop(1,'transparent')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 for(let i=0;i<24;i++){
 let x=random()*w,y=random()*h,a=random()*6
 c.beginPath();c.moveTo(x,y)
 for(let j=0;j<20;j++){x+=Math.sin(a)*10;y+=Math.cos(a)*10;c.lineTo(x,y);a+=random()*1.62-.81}
 c.lineWidth=random()*1.8+1;c.strokeStyle='#111b286e';c.stroke()
 }
 for(let i=0;i<4;i++){
 c.save();c.translate(512,512);c.rotate(i*Math.PI/2)
 c.fillStyle='#98a1a994';c.fillRect(-336,-413,672,4)
 c.fillStyle='#101c30b3';c.fillRect(-337,-408,674,6)
 c.fillStyle='#efbb59bc';for(let j=-1;j<=1;j++)c.fillRect(j*160-35,-500,70,6)
 c.fillStyle='#111b29';c.fillRect(-236,-402,52,22)
 for(let j=0;j<8;j++){c.fillStyle='#5e6774';c.fillRect(-233+j*6,-401,2,20)}
 for(let j=0;j<2;j++){
 c.strokeStyle='#14182728';c.lineWidth=10;c.beginPath();c.arc(282,-45,392+j*76,3.87,4.85);c.stroke()
 }
 c.restore()
 }
 for(let i=0;i<5800;i++){
 c.fillStyle=random()>.4?'#1522383e':'#c7deec44';c.fillRect(random()*1024,random()*1024,random()*6+1,random()*2+1)
 }
 grain(c,w,h,42)
 })
 asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.set(7,7)
 const mesh=new T.Mesh(new T.PlaneGeometry(126,126),new T.MeshPhongMaterial({map:asphalt,bumpMap:asphalt,bumpScale:.065,specular:0x526074,shininess:12}))
 mesh.rotation.x=-Math.PI/2;mesh.receiveShadow=true
 return mesh
}
export function insignia(){
 const map=paint(512,512,(c,w,h)=>{
 c.translate(256,256)
 c.strokeStyle=c.fillStyle='#dce8dd';c.lineWidth=6
 for(const r of [164,208]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}
 for(let i=0;i<60;i++){c.rotate(Math.PI/30);c.fillRect(-2,173,4,i%5?9:24)}
 c.beginPath()
 for(let i=0;i<10;i++){let r=i%2?66:144;c.lineTo(Math.sin(i*Math.PI/5)*r,-Math.cos(i*Math.PI/5)*r)}
 c.closePath();c.lineWidth=12;c.stroke()
 for(let i=0;i<4;i++){c.rotate(Math.PI*.5);c.fillStyle='#ffaf23';c.fillRect(-32,218,64,9)}
 for(let j=0;j<16500;j++)c.clearRect(random()*w-256,random()*h-256,random()*7,random()*3)
 })
 const m=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshLambertMaterial({map,transparent:true,opacity:.31,depthWrite:false}))
 m.rotation.x=-Math.PI/2;m.position.y=.025;m.receiveShadow=true;return m
}
export function glassMap(){
 return paint(1024,128,(c,w,h)=>{
 c.fillStyle='#101929';c.fillRect(0,0,w,h)
 for(let i=0;i<12;i++){
 const x=i*w/12,lit=random()<.23
 c.save();c.translate(x+3,5)
 c.fillStyle=lit?grad(c,112,'#fff6b6','#ffb15a','#8d422e'):grad(c,112,'#83c1dd','#375677','#203c59','#102237')
 c.fillRect(0,0,80,114)
 if(lit){
 c.fillStyle='#63303247';for(let y=7;y<85;y+=8)c.fillRect(0,y,80,3)
 }else{
 c.fillStyle='#07183188'
 for(let j=0;j<5;j++)c.fillRect(j*16,48+random()*48,16,72)
 }
 c.fillStyle='#173044';c.fillRect(0,24,80,4);c.fillRect(38,0,3,115)
 c.fillStyle='#ace4ff70';c.fillRect(0,0,2,114);c.fillRect(0,115,80,3);c.restore()
 }
 grain(c,w,h,10)
 })
}
export function signs(){
 return ['METRO','RESCUE +','PARK  07','NOVA','DEPOT','SECTOR 6','ARCADE'].map((s,i)=>paint(384,64,c=>{
 const col=['#69e8ff','#ff624b','#fdd256','#ff77c1'][i%4]
 c.fillStyle='#101929';c.fillRect(0,0,384,64)
 c.textAlign='center';c.font='italic 900 46px Arial';c.fillStyle=col;c.shadowColor=col;c.shadowBlur=7
 c.fillText(s,192,49);c.fillRect(6,9,6,46);c.fillRect(372,9,6,46)
 }))
}
export function softMap(){
 return paint(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#fff');g.addColorStop(.28,'#ffffff95');g.addColorStop(.7,'#ffffff25');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 })
}
export function sky(){
 const tex=paint(768,1400,(c,w,h)=>{
 c.fillStyle=grad(c,830,'#191d43','#663958','#df6253','#ffac64','#ffe0a1');c.fillRect(0,0,w,h)
 let g=c.createRadialGradient(357,468,0,357,468,410)
 for(let [d,v] of [[0,'#fffde1'],[.26,'#fffabf'],[.265,'#ffda69ba'],[.55,'#ff783b55'],[1,'#e9532200']])g.addColorStop(d,v)
 c.fillStyle=g;c.fillRect(0,0,w,h)
 for(let i=0;i<90;i++){
 c.fillStyle=i%2?'#ffffcc12':'#460e2610';c.fillRect(random()*w,random()*620,random()*310,1+random()*7)
 }
 for(let k=0;k<3;k++){
 for(let x=-10;x<w;){
 const width=16+random()*60,y=567+55*k-random()*115-170*Math.pow(Math.abs(x-384)/384,3)
 c.fillStyle=['#a45057a0','#673d56b0','#333451db'][k]
 c.fillRect(x,y,width,780);c.fillRect(x+width*.2,y-15,width*.6,16);c.fillRect(x+width*.4,y-random()*85,2,85)
 c.fillStyle='#ffb06190';for(let i=0;i<24;i++)c.fillRect(x+Math.floor(random()*width/8)*8,y+Math.floor(random()*22)*9,4,3)
 x+=width+random()*5
 }
 }
 grain(c,w,h,7)
 })
 return tex
}

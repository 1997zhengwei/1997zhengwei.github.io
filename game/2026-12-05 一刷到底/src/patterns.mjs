// Paint patterns as small seamless tiles (8 px per metre, sizes divide the 128-px paint
// chunks so every chunk lines up). Each tile is drawn from the street's own colour.
const cache=new Map();
export const hex=c=>{const n=parseInt(c.slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255]};
const mix=(a,b,k)=>a.map((v,i)=>Math.round(v+(b[i]-v)*k));
const css=([r,g,b],a=1)=>`rgba(${r},${g},${b},${a})`;
const W=[255,255,255],NAVY=[27,31,82];
function canvas(n){const c=typeof OffscreenCanvas!=='undefined'&&false?new OffscreenCanvas(n,n):document.createElement('canvas');c.width=c.height=n;return c}
function heart(g,x,y,s){g.beginPath();g.moveTo(x,y+s*.35);g.bezierCurveTo(x,y-s*.15,x-s*.6,y-s*.2,x-s*.6,y+s*.12);g.bezierCurveTo(x-s*.6,y+s*.45,x-s*.15,y+s*.6,x,y+s*.85);g.bezierCurveTo(x+s*.15,y+s*.6,x+s*.6,y+s*.45,x+s*.6,y+s*.12);g.bezierCurveTo(x+s*.6,y-s*.2,x,y-s*.15,x,y+s*.35);g.fill()}
function star(g,x,y,r){g.beginPath();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,rr=k%2?r*.45:r;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath();g.fill()}
export const RAINBOW=['#ff5a6e','#ff9f43','#ffd93d','#6bd968','#4cc9f0','#7b6cff','#d36bff'];
// id → tile canvas for a colour
export function tile(id,color){
 const key=id+color;if(cache.has(key))return cache.get(key);
 const c0=hex(color),light=mix(c0,W,.45),deep=mix(c0,[0,0,0],.18);
 let n=32,c;
 switch(id){
  case 'solid':{c=canvas(16);const g=c.getContext('2d');g.fillStyle=css(c0);g.fillRect(0,0,16,16);break}
  case 'stripe':{c=canvas(n);const g=c.getContext('2d'),im=g.createImageData(n,n);
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=((x+y)%16)<8?c0:light,o=(y*n+x)*4;im.data[o]=v[0];im.data[o+1]=v[1];im.data[o+2]=v[2];im.data[o+3]=255}
   g.putImageData(im,0,0);break}
  case 'dot':{c=canvas(n);const g=c.getContext('2d');g.fillStyle=css(c0);g.fillRect(0,0,n,n);g.fillStyle=css(mix(c0,W,.8));
   for(const [x,y] of [[8,8],[24,24]]){g.beginPath();g.arc(x,y,5.2,0,7);g.fill()}break}
  case 'check':{c=canvas(n);const g=c.getContext('2d');g.fillStyle=css(mix(c0,W,.6));g.fillRect(0,0,n,n);g.fillStyle=css(c0,.55);g.fillRect(0,0,16,n);g.fillRect(0,0,n,16);
   g.fillStyle=css(deep,.35);g.fillRect(0,0,16,16);g.fillStyle=css(W,.5);g.fillRect(0,7,n,2);g.fillRect(7,0,2,n);break}
  case 'heart':{c=canvas(n);const g=c.getContext('2d');g.fillStyle=css(c0);g.fillRect(0,0,n,n);g.fillStyle=css(mix(c0,W,.75));heart(g,8,2,9);heart(g,24,18,9);
   g.fillStyle=css(deep,.25);g.beginPath();g.arc(24,6,1.6,0,7);g.arc(8,22,1.6,0,7);g.fill();break}
  case 'rainbow':{n=64;c=canvas(n);const g=c.getContext('2d'),im=g.createImageData(n,n),cols=RAINBOW.map(hex);
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){const t=((x+y)%64)/64*cols.length,k=Math.floor(t),f=t-k,a=cols[k],b=cols[(k+1)%cols.length],e=f<.75?0:(f-.75)/.25,v=mix(a,b,e),o=(y*n+x)*4;im.data[o]=v[0];im.data[o+1]=v[1];im.data[o+2]=v[2];im.data[o+3]=255}
   g.putImageData(im,0,0);break}
  case 'star':{n=64;c=canvas(n);const g=c.getContext('2d'),base=mix(NAVY,c0,.22);
   g.fillStyle=css(base);g.fillRect(0,0,n,n);
   g.fillStyle=css(mix(base,c0,.35),.6);for(const [x,y,r] of [[14,46,9],[50,16,7]]){g.beginPath();g.arc(x,y,r,0,7);g.fill()}
   g.fillStyle='#ffe066';for(const [x,y,r] of [[12,12,5.5],[44,40,6.5],[52,58,3.5],[26,30,3]])star(g,x,y,r);
   g.fillStyle='#ffffff';for(const [x,y] of [[30,6],[6,34],[58,28],[38,56],[20,52],[48,6],[60,46]]){g.beginPath();g.arc(x,y,1.1,0,7);g.fill()}break}
  // Season trophies.
  case 'sakura':{n=64;c=canvas(n);const g=c.getContext('2d');g.fillStyle=css(mix(c0,[255,214,230],.45));g.fillRect(0,0,n,n);
   const petal=(x,y,r,a,col)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=col;for(let k=0;k<5;k++){g.rotate(Math.PI*2/5);g.beginPath();g.ellipse(0,-r*.55,r*.38,r*.55,0,0,7);g.fill()}g.fillStyle='#ffe066';g.beginPath();g.arc(0,0,r*.18,0,7);g.fill();g.restore()};
   petal(16,16,11,.2,'#ffffff');petal(48,44,10,.9,'#ffd1e3');petal(46,10,6,.4,'#ffffff');petal(14,50,6,1.3,'#ffd1e3');
   g.fillStyle='#ff9fc2';for(const [x,y] of [[32,30],[58,30],[28,60],[4,36]]){g.beginPath();g.ellipse(x,y,2.4,1.4,.6,0,7);g.fill()}break}
  case 'wave':{c=canvas(n);const g=c.getContext('2d');g.fillStyle=css(c0);g.fillRect(0,0,n,n);g.strokeStyle=css(mix(c0,W,.85));g.lineWidth=3;g.lineCap='round';
   for(const y0 of [8,24]){g.beginPath();for(let x=-8;x<=40;x+=8){g.moveTo(x,y0);g.quadraticCurveTo(x+4,y0-6,x+8,y0)}g.stroke()}
   g.fillStyle=css(W,.85);for(const [x,y] of [[6,14],[22,30],[28,14]]){g.beginPath();g.arc(x,y,1.4,0,7);g.fill()}break}
  case 'maple':{n=64;c=canvas(n);const g=c.getContext('2d');g.fillStyle=css(c0);g.fillRect(0,0,n,n);
   const leaf=(x,y,r,a,col)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=col;g.beginPath();
    const pts=[[0,-1],[.22,-.45],[.62,-.62],[.45,-.12],[.95,.05],[.4,.25],[.5,.62],[0,.38],[-.5,.62],[-.4,.25],[-.95,.05],[-.45,-.12],[-.62,-.62],[-.22,-.45]];
    pts.forEach(([px,py],i)=>i?g.lineTo(px*r,py*r):g.moveTo(px*r,py*r));g.closePath();g.fill();g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.moveTo(0,.35*r);g.lineTo(0,.9*r);g.stroke();g.restore()};
   leaf(18,18,12,.3,'#ff7a2f');leaf(48,46,11,-.5,'#ffd23f');leaf(50,12,7,.9,'#e8402f');leaf(14,50,7,-1.1,'#ffb347');break}
  case 'snow':{n=64;c=canvas(n);const g=c.getContext('2d');g.fillStyle=css(mix(c0,[120,170,230],.35));g.fillRect(0,0,n,n);g.strokeStyle='#ffffff';g.lineCap='round';
   const flake=(x,y,r)=>{g.lineWidth=Math.max(1.4,r*.16);for(let k=0;k<6;k++){const a=k*Math.PI/3,ex=x+Math.cos(a)*r,ey=y+Math.sin(a)*r;g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);
    const mx=x+Math.cos(a)*r*.6,my=y+Math.sin(a)*r*.6;for(const s of [-1,1]){g.moveTo(mx,my);g.lineTo(mx+Math.cos(a+s*.7)*r*.3,my+Math.sin(a+s*.7)*r*.3)}g.stroke()}};
   flake(16,18,10);flake(46,44,9);flake(50,12,5);flake(14,50,5);g.fillStyle='#ffffff';for(const [x,y] of [[32,30],[60,30],[30,58],[4,4]]){g.beginPath();g.arc(x,y,1.5,0,7);g.fill()}break}
  default:{c=canvas(16);const g=c.getContext('2d');g.fillStyle=css(c0);g.fillRect(0,0,16,16)}
 }
 cache.set(key,c);return c;
}
// A round swatch for menus.
export function swatch(id,color,size=96){
 const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d'),t=tile(id,color);
 g.save();g.beginPath();g.arc(size/2,size/2,size/2-2,0,7);g.clip();g.scale(size/64,size/64);g.fillStyle=g.createPattern(t,'repeat');g.fillRect(0,0,64,64);g.restore();
 return c;
}

import * as T from 'three';
import {mat,mesh,rbox,tex,pickup} from './models.mjs';
import {ITEMS} from './rules.mjs';

const library=new Map(), white='#fffaf2',ink='#142b48', gold='#ffb315', red='#ef3546',mint='#15ccaa';
function build(kind){
  const g=new T.Group();
  function add(shape,color,x,y,z){
    const m=mesh(shape,mat(color),x,y,z);
    g.add(m);return m;
  }
  const b=(x,y,z,w,h,d,c,r=0)=>add(r?rbox(w,h,d,r,1):new T.BoxGeometry(w,h,d),c,x,y,z);
  const cyl=(y,top,base,h,c,x=0,z=0,n=14)=>add(new T.CylinderGeometry(top,base,h,n),c,x,y,z);
  const ball=(x,y,z,r,c)=>add(new T.SphereGeometry(r,14,9),c,x,y,z);
  const ring=(r,d,y,c)=>add(new T.TorusGeometry(r,d,7,24),c,0,y,0);
  const sides=[-1,1];
  switch(kind){
    case 'lodge':
      b(0,3,0,11,6,10,'#b5402c');b(0,1,0,11.2,2,10.2,'#943028');
      b(0,6.7,0,7.2,2,9.95,'#b5402c');b(3.4,7,-2,1.4,4.4,1.4,ink);
      for(const s of sides){
        b(s*2.95,7,0,7.25,1.25,11.5,white,.32).rotation.z=-s*.47;
        b(0,1.8,s*5.1,2.3,3.6,.25,'#552e29');
        b(s*5.51,3.4,0,.12,2,5,'#ffd052');
        for(const u of sides)b(u*3.4,3,s*5.05,2.2,2,.25,'#ffd052');
      } break;
    case 'hangar':
      b(0,4,0,13,8,22,'#308dc3');b(0,8,0,13.6,2,22.6,white,.85);
      for(const s of sides){
        b(0,3,s*11.05,10,6,.2,ink);b(0,4,s*11.2,9.4,3.7,.2,'#7ca4bf');
        b(s*6.52,5,0,.3,1,22,gold);b(s*6.53,3,0,.32,2,18,'#155286');
      }break;
    case 'jet':
      b(0,2.55,0,3.9,3.9,16,white,1.9);b(0,3.52,5,3.46,1.62,3.2,ink,.8);
      b(0,4.3,-6,1,4.2,3,'#059dc4',.4).rotation.x=.33;
      b(0,3.5,-6,7,.45,2,white,.18);
      for(const s of sides){
        b(s*4.1,2.1,0,6.5,.73,4,'#3fdbda',.32).rotation.y=s*.28;
        cyl(1.25,1,1,3.2,gold,s*4,1).rotation.x=Math.PI/2;
        cyl(1.25,.75,.75,.3,ink,s*4,2.65).rotation.x=Math.PI/2;
        for(let i=-3;i<4;i++)b(1.93*s,2.65,i,.12,.7,.6,ink);
      }break;
    case 'pine':
      cyl(1,.47,.65,2,'#713d32');
      for(let i=0;i<3;i++){
        cyl(2.65+i*1.5,0,2.35-.38*i,3.7,'#087471',0,0,8);
        cyl(3.19+i*1.5,0,1.98-.33*i,3.06,'#e5faff',0,0,8);
      }break;
    case 'snowman':
      ball(0,1.48,0,1.7,white);ball(0,3.65,0,1.17,white);
      cyl(2.84,1.32,1.34,.57,red);b(.65,2.22,1.23,.6,1.3,.34,red);
      cyl(4.66,1.33,1.33,.18,ink);cyl(5.16,.89,.88,1,ink);
      for(const s of sides)ball(s*.43,3.94,1.03,.14,ink);
      cyl(3.55,.01,.24,1,'#ff7000',0,1.5).rotation.x=Math.PI/2;break;
    case 'mesa':
      cyl(1.62,3.65,4.42,3.24,'#b5482c',0,0,8);cyl(3.8,3.3,3.85,1.5,'#ff9743',0,0,8);
      cyl(6,2.8,3.4,3.2,'#d55828',0,0,8);cyl(7.74,3.9,3,1.53,'#9f3826',0,0,8);
      cyl(8.98,3.6,3.95,1.1,'#ffac51',0,0,8);break;
    case 'cactus':
      b(0,2.38,0,1.5,5,1.5,'#239c66',.65);
      for(const s of sides)b(s,2+s*.6,0,2.2,.8,.83,'#15965b',.3),b(s*1.68,2.68+s*.6,0,.92,2.1,1,'#47c462',.43);
      ball(.15,4.92,0,.55,'#fa2971');break;
    case 'bumper':
      cyl(.54,2.4,2.53,1.1,ink);cyl(1.9,1.67,1.67,2.8,'#ed185b');
      for(let i=0;i<3;i++)cyl(1.08+.73*i,2.18,2.18,.38,white);
      cyl(3,2.4,2.42,.73,gold);cyl(3.52,1.83,2,.42,'#ed185b');cyl(3.9,.85,1,.49,white);break;
    case 'present':
      b(0,1,0,2,2,2,red,.17);b(0,1,0,2.08,2.1,.42,gold);b(0,1,0,.42,2.1,2.1,gold);break;
    case 'duck':
      ball(0,1.25,0,1.14,'#ffce12').scale.set(1,.8,1.23);ball(0,2.35,.58,.87,'#ffce12');
      b(0,2.18,1.43,1.13,.38,.87,'#ff5700',.16);
      for(const s of sides){ball(.48*s,2.51,1.22,.14,ink);ball(s,1.27,-.15,.57,gold).scale.set(.56,.82,1.38)}break;
    case 'frost':
      for(let i=0;i<3;i++){
        const a=Math.PI*i/3;b(0,1.88,0,.44,3,.6,'#1aeaff',.12).rotation.z=a;
        for(const s of sides)ball(s*1.32*Math.sin(a),1.88+s*1.32*Math.cos(a),0,.28,white);
      }ball(0,1.88,0,.64,white);break;
    case 'tire':
      ring(1,.5,1.86,'#412777');ring(.84,.22,1.86,'#d398ff').position.z=.44;
      ring(.84,.22,1.86,'#d398ff').position.z=-.44;break;
    case 'cell':
      cyl(1.73,1,1,2.65,'#47e337');cyl(3.12,1,1,.3,ink);cyl(3.4,.49,.49,.3,gold);
      for(const s of sides)b(0,1.8,s,.37,1.44,.19,ink),b(0,1.8,s,1.16,.38,.19,ink);break;
    case 'chest':
      b(0,1.56,0,3,2.22,2.16,'#ab4821',.37);b(0,1.78,0,3.12,.29,2.25,gold);
      for(const s of sides)b(s,1.55,0,.36,2.36,2.24,gold,.15);
      b(0,1.74,0,.6,.78,2.43,white);break;
    default:return null;
  }
  return g;
}
function copy(kind){
  if(!library.has(kind))library.set(kind,build(kind));
  return library.get(kind)?.clone()||null;
}
export function landmark(c){
  const o=copy(c.kind);
  if(o && c.w)o.position.set(c.x,.3,c.z);
  if(c.kind==='mesa'||c.kind==='pine')o.scale.y=.8+Math.abs(Math.sin(c.x*.19+c.z))*.55;
  return o;
}
export function gear(k){
  if(!ITEMS[k])return pickup(k);
  const o=copy(k), glow=new T.MeshBasicMaterial({color:ITEMS[k].color});
  o.add(mesh(new T.TorusGeometry(1.65,.14,6,26).rotateX(Math.PI/2),glow,0,.32,0,false));
  return o;
}
export function grounds(){
  return Object.fromEntries(['snow','air','fair','rock'].map((k,i)=>{
    const map=tex(256,256,g=>{
      g.fillStyle=['#e3f6ff','#7392aa','#ffdb9b','#e89455'][i];g.fillRect(0,0,256,256);
      if(k==='air'){
        g.fillStyle='#ffce28';g.fillRect(24,0,4,256);g.fillRect(228,0,4,256);
        g.fillStyle='white';for(let y=0;y<256;y+=64)g.fillRect(124,y+10,8,39);
      }else if(k==='fair'){
        g.fillStyle='#ffb781';for(let j=0;j<64;j++)if((j+(j>>3))%2)g.fillRect(j%8*32,(j>>3)*32,32,32);
      }else{
        g.fillStyle=k==='snow'?'#a9def7':'#c16d35';
        for(let j=0;j<86;j++)g.fillRect(j*117%256,j*j*7%256,5+j%7,3);
      }
    });return [k,new T.MeshStandardMaterial({map,roughness:.85})];
  }));
}
export function speedPad(){
  const map=tex(192,256,g=>{
    g.fillStyle='#087b9f';g.fillRect(0,0,192,256);g.fillStyle='#28efd5';g.fillRect(7,0,178,256);
    g.fillStyle='#13719d';g.fillRect(16,0,160,256);
    for(const s of [-1,1])for(const y of [25,80]){
      g.fillStyle=y===25?'white':'#5dffea';g.beginPath();g.moveTo(26,128+s*y);g.lineTo(96,128+s*(y+38));g.lineTo(166,128+s*y);
      g.lineTo(166,128+s*(y-21));g.lineTo(96,128+s*(y+13));g.lineTo(26,128+s*(y-21));g.fill();
    }
  });
  return mesh(new T.PlaneGeometry(8,10).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map}),0,.1,0,false);
}

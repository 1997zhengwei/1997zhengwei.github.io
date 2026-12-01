import * as T from './vendor/three.module.js';
import {CLEARINGS} from './street-layout.mjs';
// 一天的天色：早上清爽 → 下午金色 → 下班后傍晚亮灯；下雨时整体变灰、飘雨丝
const KEYS={
  morning:{sky:['#68deda','#9cf4ec','#daf6ed','#d7bef9'],fog:'#b5e6ee',hemi:'#fffbf1',ground:'#c3b4f3',hi:1.6,sun:'#fff0cf',si:2.05,rim:.65,lamp:0,sunY:14},
  golden:{sky:['#f2a58e','#ffcfa6','#ffe6c8','#e2b4ee'],fog:'#f3d2c2',hemi:'#ffe4c8',ground:'#d9abd6',hi:1.45,sun:'#ffb46e',si:1.95,rim:.42,lamp:.3,sunY:8},
  evening:{sky:['#272b68','#5b4aa0','#b887c6','#7e64c8'],fog:'#6f5fa8',hemi:'#aaa2f0',ground:'#5b4b90',hi:1.05,sun:'#ffa27c',si:.55,rim:.38,lamp:1,sunY:6},
  rain:{sky:['#7d91ab','#a2b4c6','#c8d2dc','#b4a9d2'],fog:'#a8b6c6',hemi:'#e4ecf6',ground:'#a9a6c8',hi:1.3,sun:'#e6eeff',si:.8,rim:.5,lamp:.45,sunY:12},
};
const ca=new T.Color(),cb=new T.Color();
const mixHex=(a,b,t)=>'#'+ca.set(a).lerp(cb.set(b),t).getHexString();
function blend(A,B,t){
  if(t<=0)return A;if(t>=1)return B;
  const o={};for(const k in A)o[k]=Array.isArray(A[k])?A[k].map((v,i)=>mixHex(v,B[k][i],t)):typeof A[k]==='string'?mixHex(A[k],B[k],t):A[k]+(B[k]-A[k])*t;return o;
}
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'rgba(255,240,200,1)');r.addColorStop(.35,'rgba(255,214,150,.5)');r.addColorStop(1,'rgba(255,200,140,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
}
export function makeSky(scene,{hemi,sun,rim},shops,app){
  const glow=glowTexture(),halos=[];
  const halo=(x,y,z,s,color)=>{const m=new T.SpriteMaterial({map:glow,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0});const sp=new T.Sprite(m);sp.position.set(x,y,z);sp.scale.setScalar(s);scene.add(sp);halos.push(sp);return sp};
  for(const {side,z:list} of CLEARINGS)for(const z of list)halo(side*4.60,2.52,z,2.2,0xffd79a);
  for(const s of shops){s.group.updateMatrixWorld(true);const p=s.group.localToWorld(new T.Vector3(0,1.25,1.55));halo(p.x,p.y,p.z,4.2,0xffc98a)}
  // 雨丝：一组线段，跟着镜头落
  const N=520,pos=new Float32Array(N*6),drops=[];
  for(let i=0;i<N;i++)drops.push({x:(Math.random()-.5)*20,y:Math.random()*10,z:-Math.random()*26+5,v:11+Math.random()*5});
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));
  const rainMat=new T.LineBasicMaterial({color:0xe8f0ff,transparent:true,opacity:0,depthWrite:false});
  const rainLines=new T.LineSegments(geo,rainMat);rainLines.frustumCulled=false;rainLines.visible=false;scene.add(rainLines);
  let target={p:0,evening:0,rain:0},cur={p:0,evening:0,rain:0},lastSky='';
  const fog=scene.fog;
  function apply(){
    const g=smooth(.5,.95,cur.p);
    let s=blend(KEYS.morning,KEYS.golden,g);s=blend(s,KEYS.evening,cur.evening);s=blend(s,KEYS.rain,cur.rain*(1-cur.evening*.55));
    const sky='linear-gradient('+s.sky[0]+' 0%,'+s.sky[1]+' 39%,'+s.sky[2]+' 68%,'+s.sky[3]+' 80%)';
    if(sky!==lastSky){app.style.background=sky;lastSky=sky}
    fog.color.set(s.fog);fog.density=.021+cur.evening*.006+cur.rain*.008;
    hemi.color.set(s.hemi);hemi.groundColor.set(s.ground);hemi.intensity=s.hi;
    sun.color.set(s.sun);sun.intensity=s.si;rim.intensity=s.rim;
    const lamp=Math.min(1,s.lamp+cur.rain*.3);
    for(const h of halos)h.material.opacity=lamp*.85;
    rainMat.opacity=cur.rain*.42;rainLines.visible=cur.rain>.02;
    return s.sunY;
  }
  return {
    set(p,evening,rain){target={p,evening:evening?1:0,rain:rain?1:0}},
    jump(){cur={...target};return apply()},
    update(dt,cx,cz){
      const k=1-Math.exp(-dt*1.2);let moved=false;
      for(const key of ['p','evening','rain']){const d=target[key]-cur[key];if(Math.abs(d)>.0005){cur[key]+=d*k;moved=true}}
      const sunY=moved?apply():null;
      if(rainLines.visible){
        for(let i=0;i<N;i++){const d=drops[i];d.y-=d.v*dt;if(d.y<0){d.y=8+Math.random()*3;d.x=(Math.random()-.5)*20;d.z=-Math.random()*26+5}
          const x=cx+d.x,z=cz+d.z,j=i*6;pos[j]=x;pos[j+1]=d.y;pos[j+2]=z;pos[j+3]=x+.05;pos[j+4]=d.y+.42;pos[j+5]=z+.02}
        geo.attributes.position.needsUpdate=true;
      }
      return sunY;
    },
  };
}

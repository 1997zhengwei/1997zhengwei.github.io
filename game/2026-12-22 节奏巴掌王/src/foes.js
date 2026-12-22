import {T,group,ball,box,cyl,ring,tube,flat,star,mat,add} from './stage.js'
const ink=0x21142b,white=0xfffbe6,{sin,cos,PI,sqrt,max}=Math
// 四个对手：骨架（头、眼、脸颊、帽子、嘴）一样，长相各画各的
export const LOOK={
 tell:{skin:0xffc214,cheek:0xff8a3a,fluff:[0xffd23c,0xfff1b0,0xffb21a]},
 carmen:{skin:0x9a4f2c,cheek:0xc4703f,fluff:[0x5a2a18,0xb86a3c,0xe8b27a]},
 turk:{skin:0x8f9bb8,cheek:0xffa9b4,fluff:[0xb9c3da,0xeef2fb,0x6f7a98]},
 fate:{skin:0xf0ebe2,cheek:0xe6dccf,fluff:[0xffffff,0xd9d2c6,0xb9b1a6]}}
export function buildFoe(kind,parent,dent){
 const L=LOOK[kind],root=group(parent),a4=kind==='fate'
 const skin=new T.MeshPhysicalMaterial({color:L.skin,roughness:a4?.62:.34,clearcoat:a4?.1:.5,clearcoatRoughness:.28})
 // 皮肤真的会凹下去再荡开
 skin.onBeforeCompile=q=>{Object.assign(q.uniforms,dent);q.vertexShader='uniform vec3 uC;uniform float uA,uR,uP;\n'+q.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  float dd=distance(position,uC);transformed-=normal*(uA*exp(-dd*dd*2.6)-uR*sin(dd*8.-uP)*exp(-dd*1.1));`)}
 add(root,new T.SphereGeometry(1,64,44),skin).scale.set(1.68,1.56,1.35)
 const face=group(root),cap=group(root),tuft=group(root,0,1.5,.1)
 const surf=(x,y,o=.02)=>[x,y,1.35*sqrt(max(0,1-(x/1.68)**2-(y/1.56)**2))+o]
 const S=color=>new T.MeshPhysicalMaterial({color,roughness:a4?.62:.36,clearcoat:a4?.1:.45})
 let lips,lower,tongue,lowY=-.17
 if(kind==='tell'){
  const blue=0x137bff;ball(cap,blue,0,1.02,0,1.45,.57,1.28);ball(cap,blue,0,1.27,-.08,1.23,.48,1.11);ball(cap,0xff4157,0,1.72,0,.19,.16,.2);ball(cap,0x1248b6,-.34,.92,.99,1.38,.135,.67).rotation.z=.065;star(cap,white,0,1.32,1.31,.255)
  for(const q of[-1,0,1])ball(tuft,0xffb000,q*.16,.16,0,.09,.3,.09).rotation.z=-q*.5
  lips=group(face,0,-.48,1.18);ball(lips,0x9b2010,0,-.065,.16,.75,.216,.37);tongue=ball(lips,0xff5f86,0,-.2,.5,.26,.12,.3);lower=ball(lips,0xff5808,0,-.19,.15,.72,.19,.46);ball(lips,0xff7015,0,.01,.2,.86,.242,.56);for(const a of[-1,1])ball(lips,0xa12c12,a*.19,.145,.62,.055,.043,.036)
 }else if(kind==='carmen'){
  // 公牛：大口鼻、金鼻环、牛角耳朵、斗牛士帽
  const m=S(0xf0b98a);lips=group(face,0,-.55,1.02);ball(lips,0x6e1c22,0,-.2,.3,.66,.24,.42);tongue=ball(lips,0xff5f86,0,-.2,.5,.26,.12,.3);lower=ball(lips,m,0,-.19,.12,.74,.2,.5);ball(lips,m,0,.1,.18,.92,.38,.56)
  for(const a of[-1,1])ball(lips,0x5a2320,a*.34,.17,.67,.12,.1,.07)
  const nr=ring(lips,mat(0xffd23c,.15),0,-.1,.76,.2,.05);nr.rotation.x=.25
  for(const a of[-1,1]){const h=[[a*1.15,.95,.1],[a*1.75,1.15,.15],[a*2,1.55,.2],[a*1.85,1.95,.25]];tube(root,S(0xf6e6c4),h.slice(0,3),.2);tube(root,S(0xf6e6c4),h.slice(1),.15);ball(root,0x3a2430,...h[3],.14,.24,.14).rotation.z=a*.35;const e=ball(root,S(0x7f3e22),a*1.72,.52,.05,.42,.2,.16);e.rotation.z=-a*.35;ball(root,0xe89a90,a*1.74,.51,.15,.27,.1,.1).rotation.z=-a*.35}
  ball(face,S(0xc98050),...surf(0,.62,-.1),.34,.5,.12)
  ball(cap,0x1d1420,0,1.28,0,1.12,.52,.95);for(const a of[-1,1])ball(cap,0x1d1420,a*1.02,1.28,.1,.36,.34,.4);const br=ring(cap,0xd9a520,0,1.12,.05,1.02,.07);br.rotation.x=PI/2-.12;ball(cap,0xe0203c,0,1.38,.93,.2,.2,.12);for(let i=0;i<5;i++)ball(cap,0xff4a5e,cos(i*1.257)*.17,1.38+sin(i*1.257)*.17,.95,.12,.12,.08)
  for(let i=-2;i<3;i++)ball(tuft,0x3a1c12,i*.2,.02+(i%2?.1:0),.1,.2,.3,.2)
 }else if(kind==='turk'){
  // 灰猫：红毡帽金穗、胡须、虎斑
  const m=S(0xf4f6fb);lips=group(face,0,-.46,1.12);ball(lips,0x7b1f33,0,-.22,.16,.36,.22,.3);tongue=ball(lips,0xff7f98,0,-.2,.5,.26,.12,.3);lower=ball(lips,m,0,-.19,.05,.4,.2,.36);for(const a of[-1,1]){ball(lips,m,a*.25,0,.18,.34,.25,.34);for(let j=0;j<3;j++){const w=tube(lips,flat(0xffffff),[[a*.42,.02-j*.08,.46],[a*.9,.1-j*.13,.42],[a*1.35,.12-j*.22,.25]],.018);w.renderOrder=1}}
  ball(lips,0xff6f8f,0,.17,.46,.15,.1,.1)
  for(const a of[-1,1]){const e=group(root,a*1.08,1.18,.05);e.rotation.z=-a*.42;cyl(e,S(L.skin),0,.22,0,.02,.85,.48).scale.z=.55;cyl(e,0xff9fb2,0,.17,.17,.02,.58,.3).scale.z=.4;for(let j=0;j<2;j++){const p=surf(a*(1.18+j*.1),-.02-j*.3);ball(face,0x59627e,p[0],p[1],p[2]-.06,.26,.055,.1).rotation.set(0,a*.8,a*(-.15+j*.2))}}
  for(const x of[-.22,0,.22])ball(face,0x59627e,...surf(x,.86,-.03),.06,.24,.06)
  cyl(cap,S(0xd3202f),0,1.72,0,.62,.92,.82);cyl(cap,0xffc93c,0,1.3,0,.835,.12,.845);const ta=tube(cap,0xffc93c,[[0,2.2,0],[.45,2.26,.35],[.78,1.98,.5],[.84,1.62,.5]],.035);ta.name='t';ball(cap,0xffc93c,0,2.2,0,.09);ball(cap,0xffc93c,.84,1.52,.5,.09,.2,.09)
  for(const q of[-1,0,1])ball(tuft,0x59627e,q*.16,.1,0,.08,.26,.08).rotation.z=-q*.4
 }else{
  // 石膏大师：一头乱发是假发，会飞走；挨打会裂
  const m=S(L.skin),hair=S(0xcfc6b8);lips=group(face,0,-.66,1.05);ball(lips,0x6b5f66,0,-.05,.1,.42,.13,.16);tongue=ball(lips,0xff8f9f,0,-.2,.5,.26,.12,.3);lower=ball(lips,S(0xd8cabc),0,-.12,.12,.36,.1,.16);lowY=-.12;ball(lips,S(0xd8cabc),0,.03,.13,.42,.08,.16)
  ball(face,m,0,-.12,1.42,.2,.36,.26);ball(face,m,0,-.3,1.5,.27,.19,.24)
  for(let i=0;i<22;i++){const u=i/21,an=PI*(-.12+1.24*u),R=1.5+.16*sin(i*2.4);ball(cap,i%3?hair:S(0xe4dccf),cos(an)*R*1.12,.18+sin(an)*R*.98,.1+.32*sin(i*1.7),.42+.09*sin(i*3.1),.4+.1*cos(i*2.3),.42)}
  for(let i=0;i<7;i++)ball(cap,i%2?hair:S(0xe4dccf),(i-3)*.36,1.32+.12*cos(i*2),.72,.32,.3,.34)
  ball(tuft,S(0xffffff),-.35,-.12,.7,.35,.09,.2)
  for(const a of[-1,1]){const w=group(root,a*.42,-1.62,1);ball(w,0xb01f3a,0,0,0,.46,.26,.2).rotation.z=a*.3}ball(root,0x8a1530,0,-1.6,1.12,.17,.18,.16)
 }
 // ---------- 眼睛、眉毛、脸颊 ----------
 const eyes=[],cheeks=[],wings=[],prints=[],tears=[],cracks=[]
 for(const a of[-1,1]){
  const eye=group(face,.575*a,.21,1.21);ball(eye,kind==='turk'?0xd9ff7a:white,0,0,0,.419,a4?.36:.491,.176);const pu=group(eye,-a*.07,.003,.15);ball(pu,a4?0x6a6470:ink,0,0,0,kind==='turk'?.15:.231,a4?.22:.314,.084);ball(pu,white,-.071,.119,.077,.066);ball(pu,white,.061,-.087,.077,.031)
  const wince=group(face,.575*a,.21,1.42);for(let i=0;i<2;i++)box(wince,ink,a*.02,(i?-1:1)*.13,0,.6,.13,.09,.05).rotation.z=(i?-1:1)*a*.46
  const xx=group(face,.575*a,.21,1.42);for(const q of[-1,1])box(xx,ink,0,0,0,.7,.14,.09,.05).rotation.z=q*PI/4
  const bruise=ball(face,new T.MeshStandardMaterial({color:a4?0x7d7488:0x6b3fa0,transparent:true,opacity:0,roughness:.6}),.6*a,.17,1.12,.6,.66,.18)
  const brow=box(face,a4?0xa89d92:ink,.61*a,.7,1.36,a4?.86:.76,a4?.23:.147,a4?.3:.16,.067)
  const cm=new T.MeshPhysicalMaterial({color:L.cheek,roughness:.36,clearcoat:.4});cheeks.push({m:ball(face,cm,a*1.12,-.42,.86,.4,.3,.24),cm,a,sw:0,v:0,w:0})
  eyes.push({eye,pu,brow,a,wince,xx,bruise})
  const wing=group(root,a*1.45,-.64,0);wings.push(wing);if(kind==='tell')for(let j=0;j<3;j++)ball(wing,0xffa810,a*(.04+j*.11),j*.16,0,.21,.38,.23).rotation.z=-a*(.1+j*.25);else{const c=S(kind==='turk'?0xf4f6fb:kind==='carmen'?0x7f3e22:0xd8cabc);ball(wing,S(L.skin),a*.05,.05,0,.2,.36,.2);ball(wing,c,a*.12,.36,.03,.24,.22,.22)}
  const pr=group(face,a*1.3,-.3,.98);pr.rotation.y=a*.75;const pm=new T.MeshBasicMaterial({color:0xe0202f,transparent:true,opacity:0,depthWrite:false});ball(pr,pm,0,0,0,.25,.24,.05);for(let j=0;j<4;j++)ball(pr,pm,(j-1.5)*.13,.32,0,.055,.2,.04).rotation.z=(1.5-j)*.13;ball(pr,pm,a*-.3,.04,0,.18,.06,.04);prints.push(pm)
  for(let j=0;j<4;j++)tears.push({m:ball(face,mat(0x8fe3ff,.1),0,0,0,.09,.13,.08),a,j})
 }
 if(a4){const C=[[.12,[[.2,1.3],[.05,1.08],[.24,.92],[.1,.72]]],[.25,[[-1.5,.1],[-1.22,.02],[-1.3,-.18],[-1.02,-.24]]],[.38,[[1.45,.35],[1.2,.5],[1.26,.72],[.98,.86],[1.02,1.05]]],[.5,[[.24,.92],[.52,1.02],[.66,.92]]],[.62,[[.75,-1.2],[.62,-.95],[.82,-.8],[.68,-.6]]],[.74,[[-1.05,1.08],[-.8,.95],[-.72,1.1],[-.4,.98],[-.2,1.06]]],[.85,[[-.72,-1.15],[-.85,-.95],[-.66,-.78],[-.8,-.62]]]]
  for(const[at,p]of C){const g=group(face);for(let i=1;i<p.length;i++){const A=surf(...p[i-1],.015),B=surf(...p[i],.015);add(g,new T.TubeGeometry(new T.LineCurve3(new T.Vector3(...A),new T.Vector3(...B)),1,.032,5),flat(0x3d3348))}cracks.push({g,at})}}
 const lumps=[[-.85,1.12,.75,.34],[.95,.95,.85,.3],[.2,1.36,.8,.42]].map(([x,y,z,r],i)=>{const g=group(face,x,y,z);ball(g,S(a4?0xf7f0e6:0xff6a4a),0,0,0,r,r*1.15,r);for(const q of[.5-i*.5,-1.05-i*.5])box(g,0xffe0b8,0,r*.3,r*.97,r*1.3,r*.38,.05,.03).rotation.z=q;g.scale.setScalar(.001);return {g,on:0}})
 // 第二圈戴墨镜，第三圈再加一条金链子
 const glass=group(root);for(const a of[-1,1]){box(glass,mat(0x15101c,.08),a*.6,.22,1.5,.98,.62,.14,.13);box(glass,0xffffff,a*.6-.2,.34,1.58,.3,.07,.02,.01).rotation.z=.5;box(glass,0x15101c,a*1.32,.3,1.02,.1,.12,.95,.04)}box(glass,0x15101c,0,.32,1.5,.4,.12,.12,.04)
 const chain=group(root);for(let i=0;i<13;i++){const u=(i/12-.5)*2.1;ball(chain,mat(0xffd23c,.12),sin(u)*1.35,-1.12-cos(u)*.42,1.05*cos(u*.8),.13)}star(chain,mat(0xffd23c,.12),0,-1.72,1.12,.36)
 return {root,skin,face,cap,tuft,lips,lower,lowY,tongue,eyes,cheeks,wings,prints,tears,cracks,lumps,glass,chain,cheekC:new T.Color(L.cheek)}
}
// ---------- 武器：h 是手的局部坐标，掌心在原点，手腕朝 -y ----------
export function buildWeapon(kind,h,M,a){
 const g=group(h)
 if(kind==='glove'){ball(g,M,0,.02,0,.56,.55,.19);for(let j=0;j<4;j++)ball(g,M,(j-1.5)*.26,.51+[0,.13,.18,.05][j],0,.14,.44,.155).rotation.z=(1.5-j)*.08;ball(g,M,(a||1)*.51/(a===2?2:1),.035,.01,.19,.42,.173).rotation.z=-.69*(a===-1?-1:1)}
 if(kind==='pan'){const p=mat(0x3b3f4c,.2);const c=cyl(g,p,0,.3,0,.74,.16,.62);c.rotation.x=PI/2;const i=cyl(g,mat(0x575d6e,.3),0,.3,.09,.6,.03);i.rotation.x=PI/2;ring(g,mat(0x8b92a5,.15),0,.3,.09,.72,.045);ball(g,0xfffdf2,.06,.32,.12,.36,.3,.04);ball(g,0xffb516,.1,.34,.15,.15,.15,.08);cyl(g,mat(0x7a3b22),0,-.62,0,.1,.75)}
 if(kind==='fish'){const s=mat(0x6fa8c9,.18),b=mat(0xe9f3f2,.2);ball(g,s,0,.3,0,.4,.88,.2);ball(g,b,.06*(a||1),.26,.06,.29,.7,.17);for(const q of[-1,1]){const f=ball(g,s,q*.22,-.62,0,.12,.34,.07);f.rotation.z=q*.75}ball(g,white,.02,.82,.17,.13,.13,.07);ball(g,ink,.02,.83,.225,.065,.065,.04);ball(g,0xe2687a,0,1.13,.07,.13,.09,.1);const f=ball(g,s,-.4*(a||1),.25,0,.2,.3,.05);f.rotation.z=.5;for(let j=0;j<3;j++)ball(g,0x4c86a8,.1-j*.08,.5-j*.24,.2,.13,.035,.02)}
 if(kind==='paw'){const f=mat(0x7b4a2a,.85),p=mat(0xff9fb0,.4);ball(g,f,0,.1,0,.68,.62,.3);for(let j=0;j<4;j++){const x=(j-1.5)*.33,y=.62-abs(j-1.5)*.09;ball(g,f,x,y,0,.21,.24,.22);ball(g,p,x,y,.17,.115,.135,.08)}ball(g,p,0,.03,.24,.34,.27,.11)}
 return g
}
const abs=Math.abs

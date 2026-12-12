import * as T from './vendor/three.module.js'
import {N} from './rules.mjs'
import {pen,contact} from './brush.mjs'
import {palettes} from './colors.mjs'
// Each ribbon gets its own lip, watery centre, bristle streaks and glints.
// Each wheel has an inside and an outside half. The shared edge follows
// the real contact patch even as the ink spreads outwards under boost.
const vertices=24
export function ribbon(world){
 const g=new T.BufferGeometry()
 function attr(name,n){
  const a=new T.BufferAttribute(new Float32Array((N+1)*vertices*n),n).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a);return a
 }
 const pos=attr('position',3),dye=attr('dye',3),tip=attr('tip',4)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{foil:{value:new T.Color()},head:{value:0}},
  vertexShader:`attribute vec3 dye;
  attribute vec4 tip;
  varying vec3 ink;
  varying vec4 v;
  void main(){
   ink=dye;v=tip;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec3 ink;
  varying vec4 v;
  uniform vec3 foil;
  uniform float head;
  float rnd(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p){
   vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
   return mix(mix(rnd(a),rnd(a+vec2(1,0)),b.x),mix(rnd(a+vec2(0,1)),rnd(a+vec2(1)),b.x),b.y);
  }
  void main(){
   float dry=noise(v.xy*vec2(43.,.63));
   float grain=noise(v.xy*vec2(90.,57.));
   float blooms=noise(v.xy*vec2(3.1,1.7))*.63+noise(v.xy*vec2(7.,4.2))*.37;
   float width=mix(.12,1.,smoothstep(0.,1.57,head-v.y));
   float x=abs(v.x/width+.29*(blooms-.5)+.085*(dry-.5)+.06*(grain-.5));
   float edge=1.-smoothstep(.56,.92,x);
   float lip=smoothstep(.42,.69,x);
   float tide=1.-smoothstep(.013,.052,abs(blooms+.12*x-.52));
   vec3 col=ink*(.84-.29*lip+.44*blooms-.15*tide)+vec3(.28*blooms*blooms+.1*pow(dry,6.)+.05*grain);
   float splat=(1.-smoothstep(.99,1.13,x))*smoothstep(.62,.8,noise(v.xy*vec2(15.,9.)))*smoothstep(.81,.96,x);
   float gild=(1.-smoothstep(.01,.043,abs(x-.6)))*smoothstep(.28,.65,blooms);
   col=mix(col,foil+vec3(.19),v.w*max(gild,step(.94,dry)));
   gl_FragColor=vec4(col,max(.012+.988*edge,splat*.89)*(.63+.37*v.z)*(.59+.21*dry+.44*blooms+.10*tide));
   #include <colorspace_fragment>
  }`
 })
 const mesh=new T.Mesh(g,mat)
 mesh.frustumCulled=false;mesh.renderOrder=3;world.add(mesh)
 let drawn=0,trace
 return (p,log)=>{
  if(trace!==log){drawn=0;trace=log;mat.uniforms.foil.value.set(palettes[p.theme][3])}
  const c=p.c
  mat.uniforms.head.value=p.finished?9999:p.s*.76
  function points(i,live=false){
   const r=live?p:log[i],s=live?p.s:i*c.ds
   return [0,1].map(j=>{
    const q=contact(c,s,live?p.lane:r.offset,r.slide,j),n=pen(p.theme,r,j)
    const foil=live?log.at(-1).gold:r.gold
    const w=.13+n.width*.75
    const inner=Math.min(.87-.085*Math.abs(r.slide),w*1.54)
    const outer=Math.min(3.26,w*(3.17+.63*foil)-inner)
    return {...q,wet:r.wet,gold:foil,col:new T.Color(n.col),inner,outer,u:s}
   })
  }
  const stop=Math.max(0,log.length-1)
  if(!log.length){g.setDrawRange(0,0);return}
  const end=stop+(p.finished?0:1)
  if(drawn<end){
   let prev=points(drawn)
   for(let i=drawn;i<end;i++){
    const next=points(i+1,i===stop)
    let k=i*vertices
    for(let j=0;j<2;j++)for(let half=-1;half<1;half++)for(const m of [0,1,2,2,1,3]){
     const q=(m%2?next:prev)[j],s=half+(m>=2?1:0)
     const d=(j?1:-1)*s*(s<0?q.inner:q.outer)
     pos.setXYZ(k,q.x+q.rx*d,q.y+.112,q.z+q.rz*d)
     dye.setXYZ(k,q.col.r,q.col.g,q.col.b)
     tip.setXYZW(k++,s,q.u*.76,q.wet,q.gold)
    }
    prev=next
   }
   for(const a of [pos,dye,tip]){
    a.addUpdateRange(drawn*vertices*a.itemSize,(end-drawn)*vertices*a.itemSize);a.needsUpdate=true
   }
   drawn=stop
  }
  g.setDrawRange(0,end*vertices)
 }
}

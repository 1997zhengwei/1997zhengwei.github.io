// 英雄大乱斗 v0.4 view: perspective 3/4 camera, Loopit lighting (tone mapping, warm key + cool fill + rim,
// soft real shadows), material arena with shrinking-ring danger/collapse, per-map 3D backdrops, 3D impact FX.
// Characters (chars.mjs) and the HUD look (labels, arrows) are unchanged; the rules never read anything from here.
import * as T from 'three'
import {makeHero,inkMat} from './chars.mjs'
import {merge,toyMaterial,installSoftShadows,TINT} from './kit.mjs'
import {heroes,catchable,HP} from './match.mjs'
const {PI,sin,cos,hypot:H,min,max,abs,random:rnd}=Math
const clamp=(v,a,b)=>min(b,max(a,v)),lerp=(a,b,k)=>a+(b-a)*k,R1=(a,b)=>a+rnd()*(b-a)
installSoftShadows()
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#scene'),antialias:true,alpha:true,powerPreference:'high-performance'})
const DPR=devicePixelRatio||1
renderer.setPixelRatio(min(DPR,1.65))
renderer.outputColorSpace=T.SRGBColorSpace
renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.09
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.localClippingEnabled=true
const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.3,1400)
const shared={uTime:{value:0}},uTime=shared.uTime
const hud=document.querySelector('#hud'),c=hud.getContext('2d')
let w,h,aspect
function resize(){
 w=hud.clientWidth;h=hud.clientHeight;aspect=w/h
 renderer.setSize(w,h,false);hud.width=w*2;hud.height=h*2;c.setTransform(2,0,0,2,0,0)
 cam.aspect=aspect;cam.updateProjectionMatrix()
}
new ResizeObserver(resize).observe(hud);resize()

// ── lights: warm key (real soft shadows) + cool sky fill + rim, a spotlight for supers ──
const sun=new T.DirectionalLight(0xffffff,2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:90});sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;sun.shadow.intensity=.8
const rim=new T.DirectionalLight(0xffffff,1.4),hemi=new T.HemisphereLight(0xffffff,0x444444,.7)
const spot=new T.SpotLight(0xffffff,0,40,.34,.55,1.1)
scene.add(sun,sun.target,rim,rim.target,hemi,spot,spot.target)
// the v0.3 light rig, only switched on to render the menu portraits exactly as before
const oldLights=new T.Group();oldLights.add(new T.HemisphereLight(0xfffaff,0xb6caff,1.85));{let s=new T.DirectionalLight(0xffedd6,2.05);s.position.set(-5,8,5);oldLights.add(s)}
oldLights.visible=false;scene.add(oldLights)

// ── shared GLSL ──
const NOISE=`
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.3+vn(p*4.11+3.3)*.2;}
vec2 vor(vec2 p){vec2 n=floor(p),f=fract(p);float f1=8.,f2=8.;vec2 id=n;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=vec2(h21(n+g),h21(n+g+19.7));vec2 r=g+o-f;float d=dot(r,r);if(d<f1){f2=f1;f1=d;id=n+g;}else if(d<f2)f2=d;}
 return vec2(sqrt(f2)-sqrt(f1),h21(id));}
float ring(float r,float c,float w){return 1.-smoothstep(w*.5,w*.5+.03,abs(r-c));}
float sdBox(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
`
const U={R:{value:8},warnR:{value:8},warn:{value:0},shrink:{value:0},map:{value:0},spots:{value:[new T.Vector4(),new T.Vector4(),new T.Vector4()]},spotCol:{value:new T.Color()},hit:{value:new T.Vector4()}}
function patch(mat,glob,frag){
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uTime,uR:U.R,uWarnR:U.warnR,uWarn:U.warn,uShrink:U.shrink,uMap:U.map,uSpots:U.spots,uSpotCol:U.spotCol,uHit:U.hit})
  sh.vertexShader='varying vec3 vLp;varying vec3 vWp;varying vec3 vWn;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
vLp=transformed;vec4 ip=vec4(transformed,1.);vec3 inr=objectNormal;
#ifdef USE_INSTANCING
ip=instanceMatrix*ip;inr=mat3(instanceMatrix)*inr;
#endif
vWp=(modelMatrix*ip).xyz;vWn=normalize(mat3(modelMatrix)*inr);`)
  sh.fragmentShader='uniform float uTime,uR,uWarnR,uWarn,uShrink;uniform int uMap;uniform vec4 uSpots[3];uniform vec3 uSpotCol;uniform vec4 uHit;varying vec3 vLp;varying vec3 vWp;varying vec3 vWn;\n'+NOISE+glob+'\n'+sh.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\nvec3 emis=vec3(0.);float rough=roughness,metal=metalness;\n'+frag)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=rough;')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=emis;')
 }
 return mat
}

// ── arena top: one shader with five surface materials ──
const TOP=`
float sdBolt(vec2 p){vec2 v[7]=vec2[7](vec2(-.25,1.78),vec2(-1.27,-.25),vec2(-.27,-.25),vec2(-.66,-1.72),vec2(1.3,.41),vec2(.2,.41),vec2(.78,1.78));
 float d=dot(p-v[0],p-v[0]);float s=1.;
 for(int i=0;i<7;i++){int j=i==0?6:i-1;vec2 e=v[j]-v[i],w=p-v[i];vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));
  bool c1=p.y>=v[i].y,c2=p.y<v[j].y,c3=e.x*w.y>e.y*w.x;if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s*=-1.;}
 return s*sqrt(d);}
float emblem(vec2 p,int m){
 if(m==0)return sdBolt(p*1.05)/1.05;
 if(m==1)return min(min(sdBox(p-vec2(-.62,0),vec2(.17,.95)),sdBox(p-vec2(.62,0),vec2(.17,.95))),sdBox(p,vec2(.62,.15)));
 float a=atan(p.y,p.x),r=length(p);
 if(m==2){float k=abs(fract(a/1.0472+.5)-.5)*1.0472*r;return min(max(k-.13,r-1.55),max(abs(r-1.)-.08,abs(fract(a/1.0472)-.5)*1.0472*r-.42));}
 if(m==3)return min(abs(r-1.25)-.1,max(abs(fract(a/.7854+.5)-.5)*.7854*r-.08,abs(r-.62)-.42));
 vec2 q=abs(p);float hx=max(q.x*.866+q.y*.5,q.y);return min(abs(hx-1.3)-.09,min(abs(hx-.62)-.15,abs(r-1.62)-.05));
}`
const topFrag=`
vec2 p=vec2(vLp.x,-vLp.z);float r=length(p),ang=atan(p.y,p.x);
if(r>uR+.04)discard;
vec3 col,eC;float fw=fwidth(r);
if(uMap==0){ // padded championship mat
 vec2 q=mat2(.7071,-.7071,.7071,.7071)*p/1.45;vec2 f=fract(q)-.5;float seam=smoothstep(.43,.49,max(abs(f.x),abs(f.y)));
 float pil=1.-dot(f,f)*1.6;col=mix(vec3(.02,.08,.3),vec3(.05,.19,.56),pil*.7+.15)*(1.-.45*seam);
 col*=1.+.07*step(.5,fract(ang*16./6.2832));
 col=mix(col,vec3(.85,.92,1.),ring(r,4.55,.05)*.55+ring(r,2.35,.07)*.45);
 float band=smoothstep(6.62,6.68,r)*(1.-smoothstep(7.42,7.48,r));
 col=mix(col,step(.5,fract(ang*36./6.2832))>.5?vec3(1.,.66,.1):vec3(.9,.16,.1),band);
 col=mix(col,vec3(1.,.8,.3),max(ring(r,6.6,.06),ring(r,7.5,.05)));
 col*=1.-.22*smoothstep(.55,.85,fbm(p*1.3))*fbm(p*7.);rough=.72;eC=vec3(1.,.72,.2);
}else if(uMap==1){ // rooftop concrete + helipad
 vec2 f=fract(p/1.6)-.5;float seam=smoothstep(.465,.495,max(abs(f.x),abs(f.y)));
 col=vec3(.46,.43,.47)*(.82+.3*fbm(p*.9))*(1.+.1*(h21(floor(p/1.6))-.5));col*=1.-.4*seam;
 col*=1.-.28*smoothstep(.5,.85,fbm(p*.45+3.));
 col=mix(col,vec3(.98,.76,.12),ring(r,3.15,.22));
 float hz=smoothstep(6.85,6.9,r)*(1.-smoothstep(7.55,7.6,r));col=mix(col,step(.5,fract(ang*48./6.2832+r*.9))>.5?vec3(.98,.78,.1):vec3(.08,.07,.09),hz);
 float lamp=ring(r,3.62,.12)*step(.82,fract(ang*12./6.2832));emis+=vec3(1.,.55,.15)*lamp*(1.6+sin(uTime*4.+ang*12.));
 rough=.93;eC=vec3(1.,.76,.2);
}else if(uMap==2){ // glossy ice
 vec2 v=vor(p*.55);float crack=1.-smoothstep(.0,.05+fw*2.,v.x);float dp=fbm(p*.35);
 col=mix(vec3(.42,.78,.95),vec3(.86,.97,1.),dp);col=mix(col,vec3(.18,.5,.8),(1.-dp)*.4*v.y);
 col=mix(col,vec3(1.),crack*.75);col+=.08*vn(vec2(p.x*30.+p.y*12.,p.y*1.5));
 float frost=smoothstep(6.8,7.5,r);col=mix(col,vec3(.93,.98,1.),frost*.8);
 vec2 sc=floor(p*16.);float sp=step(.993,h21(sc))*max(0.,sin(uTime*5.+h21(sc+3.)*40.));emis+=vec3(.85,.97,1.)*sp*2.2;
 rough=mix(.06,.6,max(crack*.6,frost));metal=.05;eC=vec3(.45,.95,1.);
}else if(uMap==3){ // basalt with lava veins
 vec2 v=vor(p*.72);float crack=1.-smoothstep(.0,.035+fw*2.,v.x);float flow=fbm(p*1.1+vec2(uTime*.18,-uTime*.12));
 col=vec3(.075,.06,.065)*(.65+.7*v.y)*(.8+.45*fbm(p*3.5));col=mix(col,vec3(.35,.08,.02),crack*.7);
 emis+=vec3(1.,.3,.04)*crack*(.6+1.4*flow)*(.75+.25*sin(uTime*2.2+v.y*9.));
 emis+=vec3(.9,.18,.02)*(1.-smoothstep(.0,.12,v.x))*.05*flow;
 rough=.82;eC=vec3(1.,.42,.08);
}else{ // starship deck
 vec2 f=fract(p/2.)-.5;float seam=smoothstep(.47,.495,max(abs(f.x),abs(f.y)));
 vec2 rv=abs(f)-.40;float riv=1.-smoothstep(.035,.06,length(rv));
 col=vec3(.17,.19,.29)*(.85+.25*h21(floor(p/2.)))*(.92+.12*vn(vec2(p.x*42.,p.y*2.)));col*=1.-.5*seam;col=mix(col,vec3(.55,.6,.75),riv*.6);
 float d=abs(fract(ang*8./6.2832+.5)-.5)*6.2832/8.*r;float line=(1.-smoothstep(.03,.07,d))*step(2.3,r)*step(r,6.5);
 emis+=vec3(.3,.65,1.)*line*(.35+1.6*pow(fract(r*.25-uTime*.55),8.));
 float ch=smoothstep(6.75,6.8,r)*(1.-smoothstep(7.5,7.55,r));col=mix(col,step(.5,fract(ang*40./6.2832+abs(fract(r*1.4)-.5)))>.5?vec3(.55,.35,1.):vec3(.08,.07,.14),ch);
 rough=.36;metal=.55;eC=vec3(.55,.45,1.);
}
float ed=emblem(p,uMap);float fill=1.-smoothstep(-.02,.02+fw,ed);float pul=.75+.25*sin(uTime*2.6);
col=mix(col,eC*.55+.25,fill*.85);emis+=eC*(fill*1.1*pul+exp(-max(ed,0.)*5.)*.45*pul*(1.-fill));
for(int i=0;i<3;i++){vec4 s=uSpots[i];if(s.w>0.){float d=length(p-s.xy);float k=1.-smoothstep(s.z*.5,s.z,d);emis+=uSpotCol*s.w*k*.1;col*=1.+s.w*k*.25;}}
float dz=uShrink*smoothstep(uR-1.15,uR-.05,r);dz=max(dz,uWarn*step(uWarnR,r));
float pz=.55+.45*sin(uTime*9.);float cr=1.-smoothstep(0.,.08,vor(p*2.2).x);
col=mix(col,col*.55+vec3(.28,.02,0.),dz*.7);emis+=vec3(1.,.1,.04)*dz*(pz*.75+cr*1.4*pz);
emis+=vec3(1.,.1,.04)*ring(r,uR-.02,.12)*uShrink*(1.+pz);
if(uHit.w>0.){float d=length(p-uHit.xy);emis+=vec3(1.,.95,.8)*uHit.w*(1.-smoothstep(0.,uHit.z,d))*.3;}
diffuseColor.rgb=col;`
const topMats=[0,1,2,3,4].map(()=>patch(new T.MeshStandardMaterial({roughness:.7,metalness:0}),TOP,topFrag))
const arena=new T.Group();scene.add(arena)
const top=new T.Mesh(new T.CircleGeometry(8.2,192).rotateX(-PI/2),topMats[0]);top.receiveShadow=true;arena.add(top)

// side wall (lathe scaled with R): per-map profile + facade shader
const WALLF=`
float ang=atan(-vLp.z,vLp.x),y=vLp.y;vec3 col;float u=ang*8.;
if(uMap==0){col=vec3(.05,.09,.2)*(1.-.4*step(.93,fract(u*1.5)));col=mix(col,vec3(.6,.65,.8),step(.95,fract(y*2.5))*.5);
 float band=1.-smoothstep(.04,.08,abs(y+.42));emis+=vec3(.25,.75,1.)*band*(.5+1.2*pow(fract(u*.5-uTime*.4),6.));rough=.45;metal=.5;}
else if(uMap==1){col=vec3(.52,.47,.5)*(.85+.25*fbm(vec2(u,y)*.6));vec2 cell=vec2(u*1.2,y/1.1);vec2 f=fract(cell);float win=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8)*step(y,-.6);
 col=mix(col,vec3(.12,.12,.22),win);emis+=vec3(1.,.72,.38)*win*step(.55,h21(floor(cell)))*1.1;rough=.9;}
else if(uMap==2){float k=smoothstep(.2,-4.,y);col=mix(vec3(.85,.97,1.),vec3(.12,.45,.75),k)*(.8+.35*fbm(vec2(u*3.,y*.8)));rough=.15;emis+=vec3(.1,.45,.7)*k*.35;}
else if(uMap==3){float fac=step(.5,fract(u*1.6));col=vec3(.07,.055,.06)*(.7+.4*fac)*(.8+.5*fbm(vec2(u*2.,y)));float gl=smoothstep(-1.,-6.,y);
 float cr=1.-smoothstep(0.,.07,vor(vec2(u*1.3,y*.9)).x);emis+=vec3(1.,.3,.05)*(gl*.9+cr*(.4+gl*1.6));rough=.85;}
else{col=vec3(.16,.17,.27)*(1.-.4*step(.95,fract(u*1.2)));float st=1.-smoothstep(.03,.06,abs(y+.35));emis+=vec3(.55,.45,1.)*st*(.6+.8*sin(u*6.-uTime*5.));
 emis+=vec3(.4,.8,1.)*step(.82,fract(u*2.))*(1.-smoothstep(.05,.09,abs(y+.9)));rough=.35;metal=.6;}
diffuseColor.rgb=col;`
const wallMat=patch(new T.MeshStandardMaterial({roughness:.7,metalness:0}),'',WALLF)
const PROFILES=[[[1,.01],[1,-.5],[.97,-.62],[.97,-4.6]],[[1,.01],[1,-2.3]],[[1,.01],[1.02,-.5],[1.1,-2.],[1.22,-4.6]],[[1,.01],[.99,-1],[1.05,-3],[1.18,-6.2]],[[1,.01],[1,-.55],[.86,-1.1],[.5,-3],[.18,-4.4],[.02,-4.6]]]
const wall=new T.Mesh(new T.BufferGeometry(),wallMat);wall.receiveShadow=true;arena.add(wall)
// bevelled rim + flowing LED strip, rebuilt when the ring shrinks so its width stays constant
const rimMat=new T.MeshStandardMaterial({color:0x2a3550,roughness:.32,metalness:.7})
const ledMat=new T.ShaderMaterial({uniforms:{uTime,uCol:{value:new T.Color()},uDanger:{value:0}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float uTime,uDanger;uniform vec3 uCol;varying vec2 vUv;void main(){float u=vUv.x*96.;
  float d=pow(fract(u*.25-uTime*1.4),3.);vec3 c=mix(uCol,vec3(1.,.12,.06),uDanger*(.6+.4*sin(uTime*9.)));
  gl_FragColor=vec4(c*(.5+1.7*d)+vec3(1.)*pow(d,12.)*.6,1.);
  #include <colorspace_fragment>
 }`,toneMapped:false})
const rimMesh=new T.Mesh(new T.BufferGeometry(),rimMat),led=new T.Mesh(new T.BufferGeometry(),ledMat)
rimMesh.castShadow=rimMesh.receiveShadow=true;arena.add(rimMesh,led)
let rimR=-1
function buildRim(R){
 if(abs(R-rimR)<.015)return;rimR=R
 const v=a=>a.map(([x,y])=>new T.Vector2(max(.01,x),y))
 rimMesh.geometry.dispose();led.geometry.dispose()
 rimMesh.geometry=new T.LatheGeometry(v([[R-.3,-.02],[R-.3,.05],[R-.24,.1],[R+.02,.1],[R+.11,.04],[R+.11,-.05],[R+.11,-.19],[R+.13,-.24],[R+.02,-.32]]),160)
 led.geometry=new T.LatheGeometry(v([[R+.118,-.055],[R+.118,-.18]]),160)
}
const blobTex=(()=>{let k=document.createElement('canvas');k.width=k.height=64;let x=k.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.6,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(k)})()

// ── sky dome + IBL ──
const skyU={uTime,top:{value:new T.Color()},hor:{value:new T.Color()},bot:{value:new T.Color()},sunDir:{value:new T.Vector3(0,1,0)},sunCol:{value:new T.Color()},stars:{value:0},neb:{value:0}}
const skyMat=new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
 vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float uTime,stars,neb;uniform vec3 top,hor,bot,sunDir,sunCol;varying vec3 vD;${NOISE}
 void main(){vec3 d=normalize(vD);float h=d.y;vec3 c=h>0.?mix(hor,top,pow(clamp(h,0.,1.),.55)):mix(hor,bot,pow(clamp(-h,0.,1.),.42));
  float s=max(dot(d,normalize(sunDir)),0.);c+=sunCol*(pow(s,400.)*3.+pow(s,14.)*.3+pow(s,3.)*.08);
  if(neb>0.){float n=fbm(d.xz*2.6+d.y*1.7);float n2=fbm(d.zy*3.1-1.7);c+=neb*(vec3(.5,.18,.75)*smoothstep(.45,.8,n)+vec3(.15,.35,.8)*smoothstep(.5,.85,n2))*.55;}
  if(stars>0.){vec2 g=vec2(atan(d.z,d.x)*110.,asin(clamp(d.y,-1.,1.))*110.);vec2 id=floor(g);float k=h21(id);
   c+=vec3(1.,.95,.9)*stars*step(.986,k)*smoothstep(.45,.0,length(fract(g)-.5))*(.6+.4*sin(uTime*3.+k*50.));}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`})
const sky=new T.Mesh(new T.SphereGeometry(700,32,20),skyMat);sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky)
const envScene=new T.Scene();envScene.add(new T.Mesh(new T.SphereGeometry(50,24,16),skyMat))
const pmrem=new T.PMREMGenerator(renderer)

// ── per-map grade ──
const LOOK=[
 {key:0xffe0b4,ki:2.7,sky:0xa8c8ff,gnd:0x1c2446,hi:.62,rim:0x86b8ff,ri:1.7,exp:1.12,top:0x07112e,hor:0x1d3a7e,bot:0x050a1c,sunDir:[-.4,.6,.5],sunCol:0x000000,fog:0x0a1534,fn:60,ff:170,env:.35,led:0x3fd8ff,stars:.35,sunPos:[-6,14,7],mapCol:'#3a6fd0'},
 {key:0xffb27a,ki:3.0,sky:0xb6a2ff,gnd:0x4a2840,hi:.6,rim:0xff8ec8,ri:1.5,exp:1.1,top:0x2b2470,hor:0xff9a5c,bot:0x2c1d4c,sunDir:[-.8,.12,-.55],sunCol:0xffb070,fog:0x6a4a86,fn:45,ff:170,env:.4,led:0xffa040,stars:0,sunPos:[-12,9,-4],mapCol:'#8a8090'},
 {key:0xfff2e2,ki:2.6,sky:0xd2f0ff,gnd:0x4e7aa0,hi:.8,rim:0x9ae6ff,ri:1.5,exp:1.06,top:0x2f86d6,hor:0xdaf6ff,bot:0x1f5a88,sunDir:[-.5,.45,-.7],sunCol:0xfff0d8,fog:0xa8dbef,fn:50,ff:200,env:.55,led:0x7fefff,stars:0,sunPos:[-7,13,5],mapCol:'#dff6ff'},
 {key:0xffb07a,ki:2.1,sky:0xff8a5a,gnd:0x3a0d08,hi:.55,rim:0xff5a24,ri:2.1,exp:1.1,top:0x12060a,hor:0x7a2214,bot:0x320804,sunDir:[.3,.3,-.9],sunCol:0x000000,fog:0x3c120c,fn:40,ff:150,env:.3,led:0xff6a1a,stars:0,sunPos:[-5,13,6],mapCol:'#2a1a18'},
 {key:0xe8e2ff,ki:2.4,sky:0x8f9cff,gnd:0x1e1638,hi:.6,rim:0xb27cff,ri:1.9,exp:1.12,top:0x04021a,hor:0x231a5a,bot:0x04020e,sunDir:[.6,.25,-.8],sunCol:0xffe0b8,fog:0x120a30,fn:80,ff:500,env:.45,led:0xa070ff,stars:1,sunPos:[-6,14,6],mapCol:'#5a5a8a'}]
// where each backdrop sits behind the menu hero: [x-offset sign, y, z, scale]
const MENU_ENV=[[0,3,-28,1.9],[1,9,-26,1],[1,3.4,-6,1],[1,4.4,-20,1],[1,2,-6,1]]
let theme=0,look=LOOK[0]

// ── materials for props ──
const toy=toyMaterial(shared)
const std=(color,rough=.8,metal=0,o={})=>new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,...o})
const glow=(color,o={})=>new T.MeshBasicMaterial({color,toneMapped:false,fog:false,...o})
const addMat=(frag,uniforms={},o={})=>new T.ShaderMaterial({uniforms:{uTime,...uniforms},transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false,
 vertexShader:'varying vec2 vUv;varying vec3 vWp;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWp=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
 fragmentShader:'uniform float uTime;varying vec2 vUv;varying vec3 vWp;'+NOISE+frag.replace(/}\s*$/,'\n#include <colorspace_fragment>\n}'),...o})
function inst(geo,mat,list,shadow=false){
 const m=new T.InstancedMesh(geo,mat,list.length),o=new T.Object3D(),cc=new T.Color()
 list.forEach((d,i)=>{o.position.set(...d.p);o.rotation.set(...(d.r||[0,0,0]));o.scale.set(...(d.s||[1,1,1]));o.updateMatrix();m.setMatrixAt(i,o.matrix);if(d.c!=null)m.setColorAt(i,cc.set(d.c))})
 m.castShadow=shadow;m.receiveShadow=shadow;return m
}
const awayFromCam=()=>{let a;do a=rnd()*2*PI;while(cos(a)>.3);return a} // tall props never on the camera side

// ── particles: additive sparks/glows/stars + alpha dust, one draw call each ──
function sprites(n,blending){
 const base=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry()
 g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv)
 const A={aP:3,aV:3,aC:4,aS:4};for(const k in A){A[k]=new T.InstancedBufferAttribute(new Float32Array(n*A[k]),A[k]);A[k].setUsage(T.DynamicDrawUsage);g.setAttribute(k,A[k])}
 g.instanceCount=0
 const add=blending===T.AdditiveBlending
 const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending,fog:false,toneMapped:false,
  vertexShader:`attribute vec3 aP,aV;attribute vec4 aC,aS;varying vec2 vUv;varying vec4 vC;varying float vSh;
  void main(){vUv=uv;vC=aC;vSh=aS.w;vec4 mv=viewMatrix*vec4(aP,1.);vec2 dir=vec2(cos(aS.z),sin(aS.z));
   if(aS.w>.5&&aS.w<1.5){vec3 vd=(viewMatrix*vec4(aV,0.)).xyz;if(length(vd.xy)>1e-4)dir=normalize(vd.xy);}
   vec2 s=position.xy*aS.xy;mv.xy+=dir*s.x+vec2(-dir.y,dir.x)*s.y;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vUv;varying vec4 vC;varying float vSh;void main(){vec2 d=vUv-.5;float r=length(d)*2.,a;
   if(vSh<.5)a=pow(max(0.,1.-r),2.);
   else if(vSh<1.5)a=pow(max(0.,1.-abs(d.y)*2.),2.)*smoothstep(0.,.25,vUv.x)*(1.-smoothstep(.75,1.,vUv.x));
   else if(vSh<2.5)a=clamp(.006/(abs(d.x*d.y)+.0012),0.,1.)*max(0.,1.-r)+pow(max(0.,1.-r*2.2),2.);
   else{float n=fract(sin(dot(floor(vUv*6.),vec2(12.9,78.2)))*43758.);a=smoothstep(1.,.55-n*.12,r);}
   ${add?'gl_FragColor=vec4(vC.rgb*a*vC.a*.72,1.);':'gl_FragColor=vec4(vC.rgb,a*vC.a);'}
   #include <colorspace_fragment>
  }`}))
 m.frustumCulled=false;m.renderOrder=6;scene.add(m)
 return {m,g,A,n,list:[]}
}
const SPK=sprites(900,T.AdditiveBlending),DUST=sprites(320,T.NormalBlending)
const cTmp=new T.Color()
function emit(sys,o){
 if(sys===SPK&&!o.keep){ // keep additive bursts from piling up into a white blob
  let live=0,big=0;for(const p of sys.list)if(!p.keep){live++;if(p.s0>=1.5)big++}
  if(live>240||(o.s0||0)>=1.5&&big>=3)return}
 if(sys.list.length>=sys.n){const i=sys.list.findIndex(p=>!p.keep);sys.list.splice(i<0?0:i,1)}
 const col=cTmp.set(o.col??0xffffff)
 sys.list.push({x:o.x,y:o.y,z:o.z,vx:o.vx||0,vy:o.vy||0,vz:o.vz||0,g:o.g||0,drag:o.drag??1.5,life:o.life||.5,age:o.age||0,s0:o.s0??.3,s1:o.s1??0,len:o.len||1,
  r:col.r,gg:col.g,b:col.b,a:o.a??1,sh:o.sh||0,rot:o.rot??rnd()*6.3,spin:o.spin||0,keep:o.keep,env:o.env})
}
function stepSprites(sys,dt){
 const {aP,aV,aC,aS}=sys.A;let n=0
 sys.list=sys.list.filter(p=>{
  if(p.env!=null&&p.env!==theme)return false
  p.age+=dt;if(p.age>=p.life){if(p.keep){p.keep(p);p.age=0}else return false}
  p.vy-=p.g*dt;const d=Math.exp(-p.drag*dt);p.vx*=d;p.vy*=d;p.vz*=d;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.rot+=p.spin*dt
  const t=p.age/p.life,s=lerp(p.s0,p.s1,t),fade=p.keep?sin(t*PI):p.sh===3?(1-t)*(1-t):1-t*t
  aP.setXYZ(n,p.x+(p.ox||0),p.y+(p.oy||0),p.z+(p.oz||0));aV.setXYZ(n,p.vx,p.vy,p.vz);aC.setXYZW(n,p.r,p.gg,p.b,p.a*fade);aS.setXYZW(n,s*(p.sh===1?p.len:1),s,p.rot,p.sh)
  n++;return true})
 sys.g.instanceCount=n;for(const k in sys.A)sys.A[k].needsUpdate=true
}
// chunky debris with real lighting
const DEB_N=180,debMesh=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshStandardMaterial({flatShading:true,roughness:.7,metalness:.1}),DEB_N)
debMesh.count=0;debMesh.frustumCulled=false;debMesh.castShadow=true;scene.add(debMesh);debMesh.setColorAt(0,new T.Color())
let debris=[]
const dObj=new T.Object3D()
function chunk(x,y,z,col,s=.25,v=4,up=5,life=1.6){
 if(debris.length>=DEB_N)debris.shift()
 const a=rnd()*6.3;debris.push({x,y,z,vx:sin(a)*v*R1(.3,1),vz:cos(a)*v*R1(.3,1),vy:up*R1(.5,1.1),rx:rnd()*6,ry:rnd()*6,sx:R1(-9,9),sy:R1(-9,9),s:s*R1(.6,1.3),age:0,life,col:new T.Color(col).multiplyScalar(R1(.7,1.1)),bounce:0})
}
function stepDebris(dt,floorR){
 let n=0
 debris=debris.filter(d=>{
  d.age+=dt;if(d.age>d.life)return false
  d.vy-=22*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.rx+=d.sx*dt;d.ry+=d.sy*dt
  if(d.y<d.s*.4&&H(d.x,d.z)<floorR&&d.vy<0&&d.bounce<2&&d.y>-.3){d.y=d.s*.4;d.vy*=-.35;d.vx*=.6;d.vz*=.6;d.sx*=.5;d.bounce++}
  const k=min(1,(d.life-d.age)*3)
  dObj.position.set(d.x,d.y,d.z);dObj.rotation.set(d.rx,d.ry,0);dObj.scale.setScalar(d.s*k);dObj.updateMatrix()
  debMesh.setMatrixAt(n,dObj.matrix);debMesh.setColorAt(n,d.col);n++;return true})
 debMesh.count=n;debMesh.instanceMatrix.needsUpdate=true;if(debMesh.instanceColor)debMesh.instanceColor.needsUpdate=true
}

// ── ground decals: shock rings, charge ripples, attack fans, super sigils, swing arcs ──
const DEC=`uniform vec3 uCol;uniform float uT,uK,uA;uniform int uType;
void main(){vec2 p=(vUv-.5)*2.;float r=length(p),a=0.,edge=0.;
 if(uType==0){float rr=.12+uT*.88;a=(1.-smoothstep(0.,.06+.16*(1.-uT),abs(r-rr)))*(1.-uT)*1.0+step(r,rr)*(1.-r/rr)*(1.-uT)*.12;}
 else if(uType==1){float ph=fract(r*2.6+uTime*(1.2+uK*3.5));a=(smoothstep(0.,.12,ph)-smoothstep(.12,.45,ph))*(.18+uK*.7)*step(r,1.);
  a+=(1.-smoothstep(0.,.035,abs(r-.98)))*(.3+uK*.9);a*=1.-smoothstep(.98,1.02,r);a+=uA*(1.-smoothstep(0.,1.,r))*1.5;}
 else if(uType==2){float an=abs(atan(p.x,p.y));float ins=step(an,uA)*(1.-smoothstep(.97,1.,r));
  edge=max((1.-smoothstep(0.,.03,abs(r-.97)))*step(an,uA),(1.-smoothstep(0.,.025,abs(an-uA)*r))*step(r,.99));
  float ph=fract(r*2.2-uTime*2.4);float rip=smoothstep(.0,.1,ph)-smoothstep(.1,.35,ph);
  a=(ins*(.3+.32*rip+.18*r)+edge*.95)*uK;}
 else if(uType==3){float an=atan(p.y,p.x);float rot=an+uTime*.9;
  a=(1.-smoothstep(0.,.025,abs(r-.94)))+(1.-smoothstep(0.,.018,abs(r-.74)))*.8+step(.55,fract(rot*18./6.2832))*step(.76,r)*step(r,.92)*.6;
  float hx=0.;for(int i=0;i<6;i++){float th=float(i)*1.0472-uTime*.6;hx=max(hx,1.-smoothstep(0.,.02,abs(dot(p,vec2(cos(th),sin(th)))-.37)));}
  a+=hx*step(r,.74)*.8+(1.-smoothstep(0.,.5,r))*.15;a*=uK*(1.-smoothstep(.95,1.,r));}
 else if(uType==4){float an=atan(p.x,p.y);float rr=.45+uT*.5;a=(1.-smoothstep(0.,.09,abs(r-rr)))*step(abs(an),1.25)*(1.-abs(an)/1.25)*(1.-uT)*1.3;}
 if(uType==2)gl_FragColor=vec4(mix(uCol,vec3(1.,.62,.32),edge),min(1.,a));else gl_FragColor=vec4(uCol*a,1.);}`
const decGeo=new T.PlaneGeometry(2,2).rotateX(-PI/2)
function decal(type,blend=T.AdditiveBlending){
 const m=new T.Mesh(decGeo,addMat(DEC,{uCol:{value:new T.Color()},uT:{value:0},uK:{value:1},uA:{value:0},uType:{value:type}},{blending:blend,polygonOffset:true,polygonOffsetFactor:-2}))
 m.renderOrder=3;m.visible=false;scene.add(m);return m
}
const rings=Array.from({length:18},()=>({m:decal(0),t:1,life:.5}))
let ringNext=0
function shock(x,z,size,col,life=.5,type=0,a=0,y=.045){
 const d=rings[ringNext++%rings.length];d.t=0;d.life=life;d.m.visible=true;d.m.position.set(x,y,z);d.m.scale.setScalar(size);d.m.rotation.y=a+PI
 const u=d.m.material.uniforms;u.uCol.value.set(col);u.uType.value=type;u.uT.value=0
}
const fans=heroes.map(()=>decal(2,T.NormalBlending)),ripples=heroes.map(()=>decal(1)),sigils=[decal(3),decal(3)]
// knockback / whoosh ribbons
const trails=heroes.map(()=>{
 const n=16,g=new T.BufferGeometry(),pos=new Float32Array(n*2*3),col=new Float32Array(n*2*4),idx=[]
 for(let i=0;i<n-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
 g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage))
 const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false,fog:false}))
 m.frustumCulled=false;m.renderOrder=5;m.visible=false;scene.add(m);return {m,pos,col,n,hist:[],c:new T.Color(),w:.4}
})
// ring-out light pillars
const pillars=Array.from({length:4},()=>{const m=new T.Mesh(new T.CylinderGeometry(1,1,1,28,1,true).translate(0,.5,0),addMat(`uniform vec3 uCol;uniform float uT;void main(){float y=vUv.y;
 float a=pow(1.-y,1.4)*(1.-uT)*(.55+.45*sin(vUv.x*6.2832*6.+uTime*10.-y*8.));gl_FragColor=vec4((uCol+vec3(.6)*pow(1.-y,6.))*a*1.6,1.);}`,{uCol:{value:new T.Color()},uT:{value:1}},{side:T.DoubleSide}))
 m.visible=false;m.renderOrder=4;scene.add(m);return {m,t:1}})
let pillarNext=0

// ── per-map 3D backdrops (built lazily, toggled) ──
const envs=[],envUpdate=[]
const flashMat=new T.ShaderMaterial({vertexShader:'void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}',fragmentShader:'void main(){gl_FragColor=vec4(1.,.97,.9,1.);}',toneMapped:false})
function buildEnv(m){
 const g=new T.Group(),local=new T.Group(),up=[];g.add(local);g.userData.local=local
 if(m===0){ // stadium: tiered stands, crowd wave, LED boards, sweeping spotlights, camera flashes
  const fl=new T.Mesh(new T.CircleGeometry(80,72).rotateX(-PI/2),std(0x0b1330,.55,.2));fl.position.y=-4.55;fl.userData.noClip=true;g.add(fl)
  const lines=new T.Mesh(new T.RingGeometry(12.2,12.45,96).rotateX(-PI/2),glow(0x2a8cff));lines.position.y=-4.5;g.add(lines)
  const pts=[];for(let i=0;i<10;i++){let r=17+i*2,y=-4.55+i*.75;pts.push(new T.Vector2(r,y),new T.Vector2(r,y+.75))}pts.push(new T.Vector2(37.5,2.95),new T.Vector2(37.5,-4.55))
  g.add(new T.Mesh(new T.LatheGeometry(pts,120),std(0x1a2238,.85)))
  g.add(new T.Mesh(new T.CylinderGeometry(16.6,16.6,1.1,96,1,true).translate(0,-4,0),addMat(`void main(){float u=vUv.x*60.-uTime*1.6;float cell=step(.18,fract(u))*step(.2,fract(vUv.y*3.));
   float txt=step(.5,fract(sin(floor(u)*91.3+floor(vUv.y*3.)*7.)*437.))*cell;vec3 c=mix(vec3(.05,.15,.4),vec3(.3,.75,1.),txt)+vec3(1.)*txt*.2;gl_FragColor=vec4(c,1.);}`,{},{side:T.DoubleSide,blending:T.NormalBlending,transparent:false,depthWrite:true})))
  const fan=merge([['box',[0,.38,0],[.46,.62,.32],TINT],['lowball',[0,.86,0],[.19,.2,.19],'#f2c8a2'],['box',[0,.62,.17],[.3,.18,.04],'#ffffff']])
  const list=[],cols=[0xffc23a,0x2f6dff,0xf4f6ff,0xe8303a,0x2fd0ff,0xffc23a]
  for(let i=0;i<9;i++){let r=17.9+i*2,y=-4.55+(i+1)*.75,n=Math.floor(2*PI*r/.8);for(let k=0;k<n;k++){let a=k/n*2*PI+i*.13;if(abs(((a+.4)%(PI/2))-PI/4)<.09||rnd()<.12)continue
   list.push({p:[sin(a)*r,y,cos(a)*r],r:[0,a+PI,0],s:[1,R1(.9,1.12),1],c:cols[(k*7+i*3)%cols.length]})}}
  const crowd=inst(fan,toy,list);g.add(crowd);const base=list.map(d=>[d.p[1],Math.atan2(d.p[0],d.p[2])])
  const beams=[],beamMat=addMat(`void main(){float a=pow(vUv.y,1.6)*.075*(1.-smoothstep(.85,1.,vUv.y));gl_FragColor=vec4(vec3(.85,.92,1.)*a,1.);}`,{},{side:T.DoubleSide})
  const beamGeo=new T.ConeGeometry(3.4,34,24,1,true).translate(0,-17,0).rotateX(-PI/2)
  for(let i=0;i<4;i++){let a=PI/4+i*PI/2,x=sin(a)*39,z=cos(a)*39
   const pole=new T.Mesh(new T.BoxGeometry(.7,16,.7),std(0x2a3148,.6,.4));pole.position.set(x,4.3,z);g.add(pole)
   const head=new T.Mesh(new T.BoxGeometry(3.2,1.6,.6),glow(0xfff4dc));head.position.set(x,12.6,z);head.lookAt(0,12.6,0);g.add(head)
   const beam=new T.Mesh(beamGeo,beamMat);beam.position.set(x,12.6,z);beam.renderOrder=2;g.add(beam);beams.push(beam)}
  const tgt=new T.Vector3()
  up.push((t,dt)=>{
   const arr=crowd.instanceMatrix.array
   for(let i=0;i<base.length;i++){let [y,a]=base[i];arr[i*16+13]=y+max(0,sin(a*3-t*2.6))**4*.45+abs(sin(t*9+i))*.04}
   crowd.instanceMatrix.needsUpdate=true
   beams.forEach((beam,i)=>{let a=t*(.35+i*.07)+i*1.7,rr=2.5+3.6*abs(sin(t*.5+i*2.1));tgt.set(sin(a)*rr,0,cos(a)*rr);g.localToWorld(tgt);beam.lookAt(tgt);if(i<3)U.spots.value[i].set(sin(a)*rr,-cos(a)*rr,2.3,1)})
   if(rnd()<dt*9){let a=rnd()*6.3,r=R1(18,35),P=new T.Vector3(sin(a)*r,-4.55+(r-17)*.375+1,cos(a)*r);g.localToWorld(P);emit(SPK,{x:P.x,y:P.y,z:P.z,s0:1.4*g.scale.x,s1:.2,life:.16,sh:2,col:0xffffff})}
  })
 }
 if(m===1){ // dusk city with lit window layers; the arena tower's terrace, HVAC units, railings
  const winMat=patch(std(0xffffff,.8),'',`
   vec3 n=normalize(vWn);float hz=step(abs(n.y),.5);float hsh=h21(floor(vWp.xz*.25+.5)+3.1);
   float u=dot(vWp.xz,vec2(-n.z,n.x));vec2 cell=vec2(u/.9,vWp.y/1.15);vec2 f=fract(cell);float win=step(.18,f.x)*step(f.x,.82)*step(.22,f.y)*step(f.y,.78);
   float lit=step(.58-hsh*.2,h21(floor(cell)+hsh*17.));vec3 base=diffuseColor.rgb;
   vec3 col=mix(base,base*.35+vec3(.05,.05,.12),win*hz);emis+=vec3(1.,.7,.36)*win*hz*lit*(.9+.3*h21(floor(cell)));
   col=mix(col,base*.7,1.-hz);col*=.75+.35*fbm(vWp.xz*.2+vWp.y*.05);diffuseColor.rgb=col;`)
  const box=new T.BoxGeometry(1,1,1).translate(0,-.5,0),list=[],pal=[0x5b5f8a,0x7a6a8e,0x4a5078,0x8a7690,0x3e4466,0x6c5a7c]
  for(let i=0;i<170;i++){let a=awayFromCam(),r=i<70?R1(15,34):R1(34,95),top=i<70?R1(-12,-3.5):R1(-22,4);if(r<20)top=min(top,-6)
   list.push({p:[sin(a)*r,top,cos(a)*r],s:[R1(4,8),120,R1(4,8)],r:[0,R1(-.3,.3),0],c:pal[i%6]})}
  g.add(inst(box,winMat,list))
  local.add(new T.Mesh(new T.CylinderGeometry(12.2,12.2,120,64,1,true).translate(0,-62.3,0),patch(std(0x6b6276,.85),'',`float u=atan(-vLp.z,vLp.x)*12.2;vec2 cell=vec2(u/1.1,vLp.y/1.3);vec2 f=fract(cell);
   float win=step(.2,f.x)*step(f.x,.8)*step(.22,f.y)*step(f.y,.78);vec3 col=vec3(.42,.38,.46)*(.8+.3*fbm(cell*.3));
   emis+=vec3(1.,.7,.38)*win*step(.55,h21(floor(cell)))*1.1;diffuseColor.rgb=mix(col,vec3(.08,.08,.16),win);`)))
  const terr=new T.Mesh(new T.RingGeometry(1,12.3,96,1).rotateX(-PI/2),patch(std(0x575262,.92),'',`vec2 p=vec2(vLp.x,vLp.y);vec2 f=fract(p/1.4)-.5;float s=smoothstep(.46,.49,max(abs(f.x),abs(f.y)));
   diffuseColor.rgb=vec3(.36,.33,.38)*(1.-.35*s)*(.8+.35*fbm(p*.6));`));terr.position.y=-2.3;terr.receiveShadow=true;local.add(terr)
  const hvac=merge([['rbox',[0,.55,0],[1.7,1.1,1.2],'#9aa0ae'],['disc',[0,1.12,0],[.48,.05,.48],'#2a2e38'],['disc',[0,1.16,0],[.12,.06,.12],'#cfd4dc'],
   ['box',[0,.55,.61],[1.4,.7,.04],'#6a707c'],['rbox',[-.55,.3,-.45],[.3,.6,.3],'#c0c4cc'],['box',[.9,.2,0],[.2,.4,.9],'#8a909c']])
  const hl=[];for(let i=0;i<11;i++){let a=i/11*2*PI+.2,r=R1(9.6,11);hl.push({p:[sin(a)*r,-2.3,cos(a)*r],r:[0,a+R1(-.4,.4),0],s:[R1(.9,1.3),R1(.9,1.3),R1(.9,1.2)]})}
  local.add(inst(hvac,toy,hl,true))
  const posts=[];for(let i=0;i<72;i++){let a=i/72*2*PI;posts.push({p:[sin(a)*12.05,-1.75,cos(a)*12.05],s:[.08,1.1,.08]})}
  local.add(inst(new T.BoxGeometry(1,1,1),std(0xd8d0c0,.4,.6),posts))
  for(const y of [-1.23,-1.7]){const rl=new T.Mesh(new T.TorusGeometry(12.05,.045,6,160).rotateX(PI/2),std(0xeadfcc,.35,.6));rl.position.y=y;local.add(rl)}
  const tank=merge([['cyl',[0,2.1,0],[1.2,1.6,1.2],'#8a6a5a'],['cone',[0,3.3,0],[1.3,.8,1.3],'#6a4a42'],...[0,1,2,3].map(k=>['box',[sin(k*1.57)*.9,.7,cos(k*1.57)*.9],[.12,1.4,.12],'#4a4048'])])
  local.add(inst(tank,toy,[{p:[-8.6,-2.3,-8.2]},{p:[9.5,-2.3,-6.2],s:[.8,.8,.8]}],true))
  const beacons=list.slice(0,70).filter(()=>rnd()<.35).map(d=>new T.Vector3(d.p[0],d.p[1]+.3,d.p[2]))
  up.push((t,dt)=>{if(rnd()<dt*3&&beacons.length){const b=g.localToWorld(beacons[Math.floor(rnd()*beacons.length)].clone());emit(SPK,{x:b.x,y:b.y,z:b.z,s0:1.1,s1:.5,life:.6,col:0xff3030})}})
 }
 if(m===2){ // sea with drifting floes, far bergs, cold mist, snow
  const water=new T.Mesh(new T.PlaneGeometry(700,700).rotateX(-PI/2),new T.ShaderMaterial({fog:false,uniforms:{uTime,uR:U.R,uSun:skyU.sunDir,uFog:{value:new T.Color(0xa8dbef)}},
   vertexShader:'varying vec3 vWp;varying vec3 vLp;void main(){vLp=position;vec4 wp=modelMatrix*vec4(position,1.);vWp=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
   fragmentShader:`uniform float uTime,uR;uniform vec3 uSun,uFog;varying vec3 vWp;varying vec3 vLp;${NOISE}
   float wv(vec2 p){return fbm(p*.25+uTime*vec2(.05,.03))+fbm(p*.9-uTime*vec2(.09,.02))*.5;}
   void main(){vec2 p=vLp.xz;float e=.18,n0=wv(p),nx=wv(p+vec2(e,0)),nz=wv(p+vec2(0,e));
    vec3 nrm=normalize(vec3((n0-nx)*3.,1.,(n0-nz)*3.));vec3 v=normalize(cameraPosition-vWp);float fr=pow(1.-max(dot(nrm,v),0.),3.);
    vec3 c=mix(vec3(.03,.22,.38),vec3(.5,.82,.95),fr*.85+.08);vec3 hv=normalize(normalize(uSun)+v);c+=vec3(1.,.97,.9)*pow(max(dot(nrm,hv),0.),160.)*2.5;
    float r=length(p),wr=uR*1.2;float foam=(1.-smoothstep(0.,1.6,r-wr))*step(wr-.3,r)*(.55+.45*vn(p*3.+uTime));c=mix(c,vec3(.95,.99,1.),foam*.8);
    c=mix(c,uFog,smoothstep(40.,220.,length(vWp-cameraPosition)));gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));water.position.y=-3.5;water.userData.noClip=true;g.add(water)
  const floeGeo=new T.CylinderGeometry(1,1.12,1,7).translate(0,-.25,0),fl=[]
  for(let i=0;i<46;i++){let a=rnd()*6.3,r=i<20?R1(13,26):R1(26,70);fl.push({a,r,s:R1(1.2,4.2),k:R1(.6,1),spin:R1(-.1,.1),y:R1(.35,.7)})}
  const floes=new T.InstancedMesh(floeGeo,std(0xe6f8ff,.25,0,{emissive:0x0a2a3a}),fl.length);floes.receiveShadow=true;g.add(floes)
  g.add(inst(new T.ConeGeometry(1,1,6).translate(0,.5,0),std(0xd8f2ff,.35,0,{emissive:0x12354a}),Array.from({length:14},()=>{let a=awayFromCam(),r=R1(60,140),s=R1(8,22);return {p:[sin(a)*r,-3.6,cos(a)*r],s:[s,s*R1(.7,1.5),s*R1(.6,1)],r:[0,rnd()*3,0]}})))
  const o=new T.Object3D()
  const mist=()=>{let a=rnd()*6.3,r=R1(9,30);return {x:sin(a)*r,y:R1(-3.3,-1.4),z:cos(a)*r,vx:R1(.2,.6),vz:R1(-.2,.2),drag:0,s0:R1(5,9),s1:R1(8,13),life:R1(7,12),sh:3,col:0xeaf8ff,a:.2,env:2}}
  const snow=()=>{let a=rnd()*6.3,r=R1(1,22);return {x:sin(a)*r,y:R1(-2,9),z:cos(a)*r,vy:-.7,vx:.35,drag:0,s0:.11,s1:.08,life:R1(4,8),col:0xd8f2ff,a:.7,env:2}}
  g.userData.spawn=()=>{for(let i=0;i<18;i++){const p=mist();p.keep=q=>Object.assign(q,mist(),{keep:q.keep});p.age=rnd()*p.life;emit(DUST,p)}
   for(let i=0;i<90;i++){const p=snow();p.keep=q=>Object.assign(q,snow(),{keep:q.keep});p.age=rnd()*p.life;emit(SPK,p)}}
  up.push(t=>{fl.forEach((f,i)=>{let a=f.a+t*.012*(30/f.r);o.position.set(sin(a)*f.r,-3.5+sin(t*.8+i)*.06,cos(a)*f.r);o.rotation.set(0,f.spin*t+i,0);o.scale.set(f.s,f.y,f.s*f.k);o.updateMatrix();floes.setMatrixAt(i,o.matrix)})
   floes.instanceMatrix.needsUpdate=true})
 }
 if(m===3){ // flowing lava sea, basalt pillars, volcano silhouettes, embers, heat haze
  const lava=new T.Mesh(new T.PlaneGeometry(700,700).rotateX(-PI/2),new T.ShaderMaterial({fog:false,uniforms:{uTime,uFog:{value:new T.Color(0x3c120c)}},
   vertexShader:'varying vec3 vWp;varying vec3 vLp;void main(){vLp=position;vec4 wp=modelMatrix*vec4(position,1.);vWp=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
   fragmentShader:`uniform float uTime;uniform vec3 uFog;varying vec3 vWp;varying vec3 vLp;${NOISE}
   void main(){vec2 p=vLp.xz*.16;vec2 q=vec2(fbm(p+uTime*.05),fbm(p+vec2(5.2,1.3)-uTime*.04));float n=fbm(p*1.7+q*2.2+uTime*.07);
    vec2 v=vor(p*2.+q*1.5+uTime*.03);float crust=smoothstep(.05,.16,v.x)*smoothstep(.2,.45,n+v.y*.25);
    vec3 hot=mix(vec3(1.,.25,.02),vec3(1.,.85,.35),smoothstep(.45,.9,n));vec3 c=mix(hot*(1.5+.6*sin(uTime*1.3+n*9.)),vec3(.07,.025,.02)*(1.+n),crust);
    c=mix(c,uFog*1.4,smoothstep(50.,220.,length(vWp-cameraPosition)));gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));lava.position.y=-4.6;lava.userData.noClip=true;g.add(lava)
  const pl=[];for(let i=0;i<70;i++){let a=i<30?rnd()*6.3:awayFromCam(),r=i<30?R1(11.5,24):R1(24,70),rad=R1(.8,2.6),top=r<24?R1(-4.3,-2.5):cos(a)>-.2?R1(-4,-1.5):R1(-3.6,1.2);pl.push({p:[sin(a)*r,top,cos(a)*r],s:[rad,40,rad],r:[0,rnd(),0],c:[0x2a1d1f,0x3a2626,0x221818][i%3]})}
  g.add(inst(new T.CylinderGeometry(1,1.08,1,6).translate(0,-.5,0),patch(std(0xffffff,.85),'',`float gl=smoothstep(-2.,-4.6,vWp.y);float cr=1.-smoothstep(0.,.08,vor(vec2(atan(vLp.z,vLp.x)*3.,vWp.y*.8)).x);
    emis+=vec3(1.,.32,.06)*(gl*1.2+cr*gl*1.5);diffuseColor.rgb*=(.8+.4*fbm(vWp.xz+vWp.y));`),pl,true))
  const vol=[];for(let i=0;i<7;i++){let a=PI+R1(-1.1,1.1),r=R1(80,140),s=R1(18,34);vol.push({p:[sin(a)*r,-4.6,cos(a)*r],s:[s,s*R1(.55,.8),s]})}
  g.add(inst(new T.ConeGeometry(1,1,9,1,true).translate(0,.5,0),patch(std(0x1a1012,.9),'',`float gl=smoothstep(.55,.98,vLp.y);emis+=vec3(1.,.35,.06)*gl*2.;diffuseColor.rgb=vec3(.07,.045,.045);`),vol))
  const ember=()=>{let a=rnd()*6.3,r=R1(7,32);return {x:sin(a)*r,y:-4.4,z:cos(a)*r,vx:R1(-.4,.4),vz:R1(-.4,.4),vy:R1(1.4,3.4),drag:.05,s0:R1(.1,.22),s1:.03,life:R1(3,6),col:rnd()<.5?0xffb040:0xff5a1a,env:3}}
  const haze=()=>{let a=rnd()*6.3,r=R1(10,30);return {x:sin(a)*r,y:-4.2,z:cos(a)*r,vy:R1(.8,1.6),drag:.1,s0:3,s1:9,life:R1(3,5),sh:3,col:0x401610,a:.32,env:3}}
  g.userData.spawn=()=>{for(let i=0;i<150;i++){const p=ember();p.keep=q=>Object.assign(q,ember(),{keep:q.keep});p.age=rnd()*p.life;emit(SPK,p)}
   for(let i=0;i<16;i++){const p=haze();p.keep=q=>Object.assign(q,haze(),{keep:q.keep});p.age=rnd()*p.life;emit(DUST,p)}}
 }
 if(m===4){ // starfield, planet + ring, passing ships, docking gantries, holo rings
  const sp=new Float32Array(2400*3),ss=new Float32Array(2400);for(let i=0;i<2400;i++){let u=rnd()*2-1,a=rnd()*6.3,s=Math.sqrt(1-u*u);sp.set([sin(a)*s*500,u*500,cos(a)*s*500],i*3);ss[i]=R1(1,3.2)}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(sp,3));sg.setAttribute('aS',new T.BufferAttribute(ss,1))
  const stars=new T.Points(sg,new T.ShaderMaterial({uniforms:{uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
   vertexShader:'attribute float aS;uniform float uTime;varying float vA;void main(){vA=.55+.45*sin(uTime*2.+position.x*.13+position.y*.07);gl_PointSize=aS*1.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.9,.92,1.)*pow(max(0.,1.-r),2.)*vA,1.);}'}));stars.frustumCulled=false;g.add(stars)
  const planet=new T.Mesh(new T.SphereGeometry(48,64,40),new T.ShaderMaterial({uniforms:{uTime},vertexShader:'varying vec3 vN;varying vec3 vP;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform float uTime;varying vec3 vN;varying vec3 vP;${NOISE}void main(){float b=vP.y/48.;float n=fbm(vec2(b*9.+fbm(vP.xz*.05+uTime*.01)*1.5,vP.x*.02));
    vec3 c=mix(vec3(.95,.55,.4),vec3(.55,.25,.6),smoothstep(.3,.7,n));c=mix(c,vec3(1.,.85,.6),smoothstep(.75,.9,n)*.6);
    float l=max(dot(vN,normalize(vec3(.7,.5,.4))),0.);c*=.12+l*1.1;c+=vec3(.6,.4,1.)*pow(1.-abs(vN.z),3.)*.5;gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));planet.position.set(-80,-62,-190);g.add(planet)
  const pring=new T.Mesh(new T.RingGeometry(60,92,96),addMat(`void main(){float r=length(vWp-vec3(-80.,-62.,-190.))/92.;float b=.5+.5*sin(r*90.);gl_FragColor=vec4(vec3(1.,.85,.65)*b*.3*smoothstep(.65,.72,r)*(1.-smoothstep(.95,1.,r)),1.);}`,{},{side:T.DoubleSide}))
  pring.position.copy(planet.position);pring.rotation.set(-1.25,.25,.35);g.add(pring)
  const moon=new T.Mesh(new T.SphereGeometry(7,24,16),std(0x9a90b8,.9));moon.position.set(70,-30,-150);g.add(moon)
  const ship=merge([['rbox',[0,0,0],[.9,.5,3],'#d8dcf0'],['rbox',[0,.3,.5],[.5,.3,.9],'#5ab8ff'],['box',[0,-.05,-.4],[3.2,.12,1.2],'#7a80a8'],['box',[1.5,.25,-.8],[.12,.6,.6],'#ff7a4a'],['box',[-1.5,.25,-.8],[.12,.6,.6],'#ff7a4a'],['cyl',[0,0,-1.6],[.3,.4,.3],'#30344a',[PI/2,0,0]]])
  const ships=[0,1,2,3].map(i=>{const s=new T.Mesh(ship,toy);s.scale.setScalar(i<2?2.2:1.3);g.add(s);return {s,ph:i*.25,y:i<2?R1(-14,-8):R1(-5,-1),r:R1(30,60),sp:R1(.025,.05)*(i%2?1:-1)}})
  const arms=[];for(let i=0;i<6;i++){let a=i/6*2*PI+.3;for(let k=0;k<7;k++){let r=10+k*2.4;arms.push({p:[sin(a)*r,-2.6-k*.15,cos(a)*r],r:[0,a,0],s:[.5,.5,2.3]})}}
  g.add(inst(new T.BoxGeometry(1,1,1),std(0x3a3e5c,.4,.7),arms))
  const lights=arms.filter((_,i)=>i%7===6).map(d=>new T.Vector3(...d.p))
  const holo=[0,1].map(i=>{const m=new T.Mesh(new T.TorusGeometry(1,.012,6,160).rotateX(PI/2),addMat(`void main(){float d=step(.35,fract(vUv.x*48.-uTime*${i?'-.8':'.6'}));gl_FragColor=vec4(vec3(.55,.5,1.)*(.4+d*.9),1.);}`));m.renderOrder=4;local.add(m);return m})
  const P=new T.Vector3()
  up.push((t,dt,R)=>{ships.forEach(o=>{let a=t*o.sp+o.ph*6.3;o.s.position.set(sin(a)*o.r,o.y,cos(a)*o.r-20);o.s.rotation.y=a+(o.sp>0?PI/2:-PI/2)
    if(rnd()<dt*25){P.copy(o.s.position);P.x-=cos(a)*(o.sp>0?1:-1)*2.2;P.z+=sin(a)*(o.sp>0?1:-1)*2.2;g.localToWorld(P);emit(SPK,{x:P.x,y:P.y,z:P.z,s0:.9,s1:.1,life:.5,col:0x7ad0ff})}})
   holo.forEach((m,i)=>{m.position.y=.35+i*.75+sin(t*1.3+i)*.08;m.scale.setScalar(R+.5+i*.35);m.rotation.y=t*(i?-.25:.2);m.rotation.z=sin(t*.7+i)*.03})
   if(rnd()<dt*4){P.copy(lights[Math.floor(rnd()*lights.length)]);P.y+=.4;g.localToWorld(P);emit(SPK,{x:P.x,y:P.y,z:P.z,s0:1,s1:.4,life:.5,col:0xb07aff})}})
 }
 g.userData.mats=new Set();g.traverse(o=>{if(o.material&&!o.userData.noClip)g.userData.mats.add(o.material)})
 g.visible=false;scene.add(g);envs[m]=g;envUpdate[m]=up
}

// ── roster (models untouched) + per-hero helpers ──
const roster=heroes.map((_,i)=>{
 let b=makeHero(i);scene.add(b.root)
 b.shadow=new T.Mesh(new T.PlaneGeometry(1.9,1.9).rotateX(-PI/2),new T.MeshBasicMaterial({map:blobTex,transparent:true,opacity:.34,depthWrite:false,color:0x050a1c}));b.shadow.renderOrder=1;scene.add(b.shadow)
 b.toyMeshes=[];b.root.traverse(o=>{if(o.isInstancedMesh&&o.material!==inkMat){o.userData.mat=o.material;b.toyMeshes.push(o)}})
 b.flash=0;b.fly=null;b.lastY=0;b.dustT=0;b.down=null;b.ghost=HP;b.ghostT=0;b.hurtT=9
 return b
})
function setFlash(b,on){if(b.flashOn===on)return;b.flashOn=on;for(const o of b.toyMeshes)o.material=on?flashMat:o.userData.mat}

export function color(m){
 theme=m;look=LOOK[m];if(!envs[m])buildEnv(m)
 envs.forEach((g,i)=>{if(g)g.visible=i===m})
 SPK.list=SPK.list.filter(p=>!p.keep);DUST.list=DUST.list.filter(p=>!p.keep);if(envs[m].userData.spawn)envs[m].userData.spawn()
 top.material=topMats[m];U.map.value=m
 wall.geometry.dispose();wall.geometry=new T.LatheGeometry(PROFILES[m].map(([x,y])=>new T.Vector2(max(.001,x),y)),128)
 rimMat.color.set([0x29365a,0x55505e,0xb8dcef,0x2a1a1a,0x34305a][m]);rimMat.roughness=[.3,.6,.15,.7,.3][m]
 ledMat.uniforms.uCol.value.set(look.led)
 skyU.top.value.set(look.top);skyU.hor.value.set(look.hor);skyU.bot.value.set(look.bot);skyU.sunDir.value.set(...look.sunDir);skyU.sunCol.value.set(look.sunCol);skyU.stars.value=look.stars;skyU.neb.value=m===4?1:0
 sun.color.set(look.key);rim.color.set(look.rim);hemi.color.set(look.sky);hemi.groundColor.set(look.gnd)
 scene.fog=new T.Fog(look.fog,look.fn,look.ff)
 U.spotCol.value.set(0xfff2d8);for(const s of U.spots.value)s.w=0
 if(scene.environment)scene.environment.dispose()
 scene.environment=pmrem.fromScene(envScene,.04).texture;scene.environmentIntensity=look.env
 scene.background=null
}

// ── HUD helpers (same look as v0.3, now projected through the perspective camera) ──
let time=0,menu=false,particles=[],shake=0
const pv=new T.Vector3(),camRight=new T.Vector3(),camDir=new T.Vector3()
function point(x,y,z){pv.set(x,y,z).project(cam);return [(pv.x+1)*w/2,(1-pv.y)*h/2]}
function unitAt(x,y,z){let [a,b]=point(x,y,z),[c2,d]=point(x+camRight.x,y+camRight.y,z+camRight.z);return H(c2-a,d-b)}
function label(str,x,y,col,size){
 c.font='1000 '+size+'px "Microsoft YaHei",Arial';c.textAlign='center';c.lineJoin='round';c.lineWidth=size*.28;c.strokeStyle='#0a1737';c.strokeText(str,x,y);c.fillStyle=col;c.fillText(str,x,y)
}
function groundPath(pts,y=.07){c.beginPath();pts.forEach(([x,z],i)=>{let [X,Y]=point(x,y,z);i?c.lineTo(X,Y):c.moveTo(X,Y)})}

// Portraits use the same meshes and palette, rendered with the v0.3 light rig.
export function portraits(buttons){
 const camera=new T.OrthographicCamera(-.60,.60,.64,-.64,.1,15)
 camera.position.set(0,2.55,5)
 const vis=scene.children.map(o=>o.visible),tm=renderer.toneMapping,env=scene.environment,fog=scene.fog,sm=renderer.shadowMap.enabled
 scene.children.forEach(o=>o.visible=false);oldLights.visible=true;renderer.toneMapping=T.NoToneMapping;scene.environment=null;scene.fog=null;renderer.shadowMap.enabled=false
 renderer.setSize(104,104,false)
 roster.forEach((b,i)=>{
   b.root.visible=true
   pose(b,{x:0,z:0,y:0,a:-.13,dx:0,dz:0,j:0},1,true)
   b.shadow.visible=false
   renderer.render(scene,camera)
   const icon=document.createElement('canvas')
   icon.width=icon.height=140
   icon.getContext('2d').drawImage(renderer.domElement,0,0,140,140)
   buttons[i].appendChild(icon)
   b.root.visible=false
 })
 scene.children.forEach((o,i)=>o.visible=vis[i]);oldLights.visible=false;renderer.toneMapping=tm;scene.environment=env;scene.fog=fog;renderer.shadowMap.enabled=sm;resize()
}
function pose(b,p,scale,show){
 let {root,body,head,legs,arms}=b
 root.position.set(p.x,p.y,p.z);root.rotation.set(0,p.a,0);root.scale.setScalar(scale)
 let move=Math.min(1,H(p.dx,p.dz)),run=sin(time*15+p.j)*move,fly=p.stun&&p.y>.12
 body.rotation.set(p.held?0:fly?-.48:.14*move,0,p.held?PI/2:p.out||p.spawn?time*8:fly?.36:0)
 body.position.x=p.held?1.33:0
 body.position.y=(p.held?.50:.30)+.015*sin(time*4+p.j)+Math.abs(run)*.06
 head.rotation.y=show?.12*sin(time*2+p.j):0
 for(let j=0;j<2;j++){
 let s=j?1:-1
 legs[j].rotation.set(s*run*.72+(fly?.65:0),0,s*.105)
 arms[j].rotation.set(p.edge||p.carry?-2.86:p.punch&&p.arm===j?-1.6:p.charge&&j===1?.95:fly?-2.4:show?(j?-.42:-.83):-.82-s*run*.56,0,s*(p.wind?1.3:.25))
 }
 b.shadow.visible=!p.held&&!p.out&&!p.edge&&!p.spawn
 b.shadow.position.set(p.x,.035,p.z);b.shadow.scale.setScalar(scale*(1-min(.5,p.y*.12)));b.shadow.material.opacity=.34*(1-min(.8,p.y*.25))
}

// ── camera state, hit-stop, emphasis timers, auto quality ──
const camT=new T.Vector3()
let camS=11,punch=0,stop=0,superT=0,edgeFlash=0,edgeCol='#ffffff',outro=0,koPos=null,lastR=8,wasOver=false,chargeFull=false,hitGlow=0
const superCol=new T.Color(),white=new T.Color(1,1,1),menuClip=[new T.Plane(new T.Vector3(0,0,-1),-4)]
let clipOn=null
function clip(env,on){const key=on+"|"+theme;if(clipOn===key)return;clipOn=key;for(const m of env.userData.mats){m.clippingPlanes=on?menuClip:null;m.needsUpdate=true}}
let q=2,avg=1/60,since=0
export function timeScale(){return stop>0?0:1}
function setQuality(n){
 q=n;renderer.setPixelRatio(min(DPR,[1,1.25,1.65][n]));const s=n<2?1024:2048
 if(sun.shadow.mapSize.x!==s){sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 resize()
}
const heroCol=id=>heroes[id][3]
const byPos=(r,e)=>r.all.find(q=>q.x===e.x&&q.z===e.z)

function events(r){
 const me=r.p,mapCol=look.mapCol
 for(let e of r.events){
  const v=byPos(r,e)
  if(e.type==='hit'){
   const at=r.all.find(q=>heroCol(q.id)===e.col),big=e.size>=1.3,mine=e.player||at===me
   if(v)roster[v.id].flash=big?.12:.09
   if(mine){stop=max(stop,big?.09:.065);shake=max(shake,big?.5:.3);if(big)punch=1}else shake=max(shake,.08)
   shock(e.x,e.z,1.1+e.size*1.5,e.col,.42)
   if(big)shock(e.x,e.z,2.2+e.size*1.6,'#ffffff',.55)
   const a0=at?Math.atan2(e.x-at.x,e.z-at.z):rnd()*6.3
   for(let k=0;k<(big?26:13);k++){let a=a0+R1(-1,1),s=R1(5,big?15:10);emit(SPK,{x:e.x,y:1.1,z:e.z,vx:sin(a)*s,vz:cos(a)*s,vy:R1(-1,6),g:9,drag:3,s0:R1(.09,.16),len:R1(4,8),sh:1,life:R1(.22,.4),col:k%3?e.col:'#ffffff'})}
   emit(SPK,{x:e.x,y:1.1,z:e.z,s0:big?2.4:1.6,s1:.4,life:.13,col:'#ffffff',a:.8});emit(SPK,{x:e.x,y:1.1,z:e.z,s0:big?3.4:2.2,s1:.8,life:.2,col:e.col,a:.55})
   for(let k=0;k<(big?7:3);k++)chunk(e.x,.2,e.z,mapCol,R1(.12,.22),R1(2,5),R1(3,7),1.2)
   U.hit.value.set(e.x,-e.z,2.4,1);hitGlow=1
  }else if(e.type==='swing'){
   if(v&&(!v.j||H(v.x-me.x,v.z-me.z)<12))shock(e.x,e.z,1.6+e.size*.7,'#ffd25a',.22,4,v.a)
  }else if(e.type==='wave'){shock(e.x,e.z,e.size,e.col,.55);shock(e.x,e.z,e.size*.7,'#ffffff',.4)
   for(let k=0;k<14;k++){let a=k/14*6.3;emit(DUST,{x:e.x+sin(a)*.6,y:.3,z:e.z+cos(a)*.6,vx:sin(a)*e.size*2.2,vz:cos(a)*e.size*2.2,vy:.6,drag:3,s0:.8,s1:2,life:.6,sh:3,col:'#e8eef8',a:.5})}
  }else if(e.type==='grab'){for(let k=0;k<10;k++){let a=k*.63;emit(SPK,{x:e.x+sin(a)*.6,y:1.6+rnd(),z:e.z+cos(a)*.6,vy:2,s0:.4,s1:.08,life:.45,sh:2,col:'#fff2a0'})}}
  else if(e.type==='power'){
   const s=sigils[e.player?0:1];s.visible=true;s.position.set(e.x,.06,e.z);s.scale.setScalar(e.player?3.2:2.4);s.material.uniforms.uCol.value.set(e.col);s.userData.t=e.player?1.2:.8;s.userData.k=e.player?1:.5;s.userData.who=v
   shock(e.x,e.z,4,e.col,.6);for(let k=0;k<20;k++){let a=k*.314;emit(SPK,{x:e.x,y:.3,z:e.z,vx:sin(a)*3,vz:cos(a)*3,vy:R1(4,9),drag:2,s0:.25,s1:.05,life:.7,sh:2,col:k%2?e.col:'#ffffff'})}
   if(e.player){superT=1.15;superCol.set(e.col);punch=max(punch,.8)}
  }else if(e.type==='disc'){for(let k=0;k<8;k++){let a=k*.8;emit(SPK,{x:e.x,y:1.2,z:e.z,vx:sin(a)*7,vz:cos(a)*7,s0:.1,len:6,sh:1,life:.25,col:'#ffffff'})}}
  else if(e.type==='down'){ // HP empty: knocked flat, dizzy stars, then a gold-and-red star pop
   const mine=e.player||e.text==='击倒！'
   if(v)roster[v.id].down={t:0,pop:false}
   shock(e.x,e.z,3,'#ffd84a',.55);shock(e.x,e.z,1.8,'#ff4a3a',.4)
   for(let k=0;k<14;k++){let a=k*.45;emit(SPK,{x:e.x,y:1,z:e.z,vx:sin(a)*R1(3,7),vz:cos(a)*R1(3,7),vy:R1(2,7),g:10,drag:2,s0:R1(.14,.26),s1:.05,life:R1(.5,.8),sh:2,col:k%2?'#ffd84a':'#ff4a3a'})}
   for(let k=0;k<5;k++)chunk(e.x,.2,e.z,look.mapCol,R1(.12,.25),R1(2,4),R1(3,6),1.2)
   edgeFlash=mine?.9:.35;edgeCol='#ffc83a';shake=max(shake,mine?.6:.15)
   if(mine){punch=1;stop=max(stop,.09);koPos=[e.x,e.z]}
  }
  else if(e.type==='out'||e.type==='finish'){
   const kc=v&&v.by?heroCol(v.by.id):e.col,R=r.R,ang=Math.atan2(e.x,e.z),ex=sin(ang)*R,ez=cos(ang)*R
   const pl=pillars[pillarNext++%pillars.length];pl.t=0;pl.m.visible=true;pl.m.position.set(ex,-1.5,ez);pl.m.material.uniforms.uCol.value.set(kc)
   shock(ex,ez,3.4,kc,.6);for(let k=0;k<22;k++){let a=ang+R1(-1.3,1.3);emit(SPK,{x:ex,y:.5,z:ez,vx:sin(a)*R1(4,12),vz:cos(a)*R1(4,12),vy:R1(3,12),g:8,drag:1.5,s0:.14,len:6,sh:1,life:R1(.4,.7),col:k%2?kc:'#ffffff'})}
   for(let k=0;k<6;k++)chunk(ex,0,ez,mapCol,R1(.15,.3),R1(2,5),R1(4,8),1.5)
   edgeFlash=e.type==='finish'||e.player?1:.45;edgeCol=kc
   if(v){const vx=v.vx||0,vz=v.vz||0,sp=H(vx,vz);roster[v.id].fly={x:e.x,z:e.z,dx:sp>2?vx/sp:sin(ang),dz:sp>2?vz/sp:cos(ang),t:0,col:kc,star:false}}
   if(e.type==='finish'||e.player){shake=max(shake,.66);punch=1;stop=max(stop,.09);koPos=[e.x,e.z]}
  }
  if(e.text||e.type==='disc'||e.type==='power')particles.push({...e,age:0})
  if(e.type==='hit'&&e.dmg>0)particles.push({type:'num',x:e.x,y:e.y,z:e.z,text:'-'+e.dmg,crit:e.crit||e.dmg>=18,col:e.crit||e.dmg>=18?'#ff6a3a':'#ffffff',dx:R1(-.5,.5),age:0})
 }
}

const surface=document.createElement('canvas')
surface.width=surface.height=512
const texZone=new T.CanvasTexture(surface)
texZone.colorSpace=T.SRGBColorSpace;texZone.generateMipmaps=false;texZone.minFilter=T.LinearFilter
const zoneOverlay=new T.Mesh(new T.PlaneGeometry(16,16),new T.MeshBasicMaterial({transparent:true,map:texZone,depthWrite:false,toneMapped:false}))
zoneOverlay.rotation.x=-PI/2;zoneOverlay.position.y=.04;zoneOverlay.visible=false;scene.add(zoneOverlay)
function drawZone(r){
 const z=r?.zone
 zoneOverlay.visible=!!z
 if(!z)return
 const g=surface.getContext('2d')
 g.clearRect(0,0,512,512);g.save();g.translate(256,256);g.scale(32,32)
 g.beginPath();g.arc(0,0,r.R,0,7);g.clip()
 g.lineWidth=.1;g.strokeStyle='#fff'
 if(z.type==='gust'){
  g.scale(z.dir,1);g.globalAlpha=z.on?.86:.44;g.strokeStyle=z.on?'#fff':'#ffe251'
  for(let y=-6;y<=6;y+=2)for(let i=-10;i<9;i+=4){
   let x=i+(r.t*(z.on?6:1)+y+8)%4
   g.beginPath();g.moveTo(x-1,y);g.lineTo(x+.4,y);g.moveTo(x,y-.3);g.lineTo(x+.4,y);g.lineTo(x,y+.3);g.stroke()
  }
 }else if(z.type==='laser'){
  g.rotate(-z.a);g.fillStyle=z.on?'#ff155c':'#ff54875e';g.fillRect(-.33,-9,.66,18)
  if(z.on){g.shadowColor='#ff1155';g.shadowBlur=18;g.fillStyle='#fff';g.fillRect(-.105,-9,.21,18)}
  else{g.setLineDash([.32,.17]);g.strokeRect(-.33,-9,.66,18)}
 }else for(const {x,z:y} of z.centers){
  const ice=z.type==='ice',d=z.radius
  g.save();g.translate(x,y)
  if(!z.on)g.setLineDash([.3,.14])
  g.fillStyle=ice?(z.on?'#0643baee':'#007dff70'):(z.on?'#ff3602':'#ff160475')
  g.strokeStyle=z.on?'#fff':ice?'#003aba':'#ffcd4b'
  g.beginPath();g.arc(0,0,d,0,7);g.fill();g.stroke()
  g.setLineDash([]);g.strokeStyle=ice?'#88fcff':'#fff49a'
  if(ice)for(let j=0;j<6;j++){g.rotate(PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(d*.45,.2);g.lineTo(d*.93,0);g.stroke()}
  else{g.beginPath();g.arc(0,0,d*(.52+.23*sin(r.t*10)),0,7);g.stroke();if(z.on){g.fillStyle='#ffcb28';g.fill()}}
  g.restore()
 }
 g.restore();texZone.needsUpdate=true
}
let lastRound=null
export function draw(r,id,rdt){
 if(lastRound!==r){
  lastRound=r;lastR=8;wasOver=false;outro=0;koPos=null;particles=[]
  for(const b of roster){b.down=b.fly=null;b.ghost=HP;b.ghostT=b.flash=0}
 }
 menu=!r;const over=!!(r&&r.over)
 if(over&&!wasOver){outro=1.6;if(!koPos)koPos=[r.p.x,r.p.z]}
 wasOver=over;if(!r){outro=0;koPos=null}
 if(stop>0)stop-=rdt
 const dt=stop>0?0:rdt*(outro>0?.3:1)
 time+=dt;uTime.value=time;if(outro>0)outro-=rdt
 if(r){avg=avg*.95+rdt*.05;since+=rdt;if(since>3&&avg>1/36&&q>0){setQuality(q-1);since=0}}
 for(let b of roster){b.root.visible=b.shadow.visible=false}
 const R=r?r.R:8,env=envs[theme]
 // ── shrinking ring: danger band, warning, collapse debris ──
 U.R.value=R;buildRim(R);wall.scale.set(R,1,R)
 if(r){
  const m=r.map,t=r.t
  U.shrink.value=m===1?0:clamp((t-(m===3?6:12)+2)/2,0,1)
  U.warnR.value=R-1.25;U.warn.value=m===1&&t%12>9&&R>2.6?clamp((t%12-9)/1.5,0,1)*(.6+.4*sin(time*14)):0
  ledMat.uniforms.uDanger.value=max(U.shrink.value,U.warn.value)
  if(R<lastR-.001){
   const drop=lastR-R,big=drop>.5,n=big?60:Math.ceil(drop*40)
   for(let k=0;k<n;k++){if(!big&&rnd()>.6)continue;let a=rnd()*6.3,rr=R1(R,lastR);chunk(sin(a)*rr,-.1,cos(a)*rr,look.mapCol,big?R1(.35,.75):R1(.1,.22),big?1.5:.6,big?1.5:.5,big?2.4:1.4)
    if(big&&k%3===0)emit(DUST,{x:sin(a)*rr,y:.2,z:cos(a)*rr,vy:1,s0:1.5,s1:4,life:1.2,sh:3,col:'#c8c0c8',a:.6})}
   if(big)shake=max(shake,.4)
  }
  lastR=R
 }else{U.shrink.value=U.warn.value=0;ledMat.uniforms.uDanger.value=0;lastR=8}
 if(hitGlow>0){hitGlow=max(0,hitGlow-dt*5);U.hit.value.w=hitGlow}
 // ── cameras ──
 if(menu){
  const span=max(5.3,3.9/aspect),field=span/aspect,dist=27.2,ty=field*.081,tilt=.18
  cam.fov=2*Math.atan(field/2/dist)*180/PI;cam.updateProjectionMatrix()
  cam.position.set(0,ty+sin(tilt)*dist,cos(tilt)*dist);cam.lookAt(0,ty,0)
  const sx=span*(id===4?.211:.187),me=MENU_ENV[theme];arena.position.set(sx,0,0);arena.scale.setScalar(.84)
  if(env){env.position.set(sx*me[0],me[1],me[2]);env.scale.setScalar(me[3]);env.userData.local.visible=false;clip(env,true)}
  particles=[];camT.set(0,0,0);camS=11
  let b=roster[id];b.root.visible=true;setFlash(b,false)
  pose(b,{x:sx,y:0,z:0,a:-.19+.07*sin(time*1.5),dx:0,dz:0,j:0},Math.min(span*.249,field*(aspect>.53?.109:.115)),true)
  b.arms[0].rotation.x=-1.1+.07*sin(time*3)
  b.arms[1].rotation.x=-.43+.05*cos(time*3)
  b.legs[0].rotation.z=-.16;b.legs[1].rotation.z=.16
  for(const d of rings)d.m.visible=false;for(const f of fans)f.visible=false;for(const f of ripples)f.visible=false;for(const s of sigils)s.visible=false;for(const tr of trails){tr.hist=[];tr.m.visible=false}
  for(const p of pillars)p.m.visible=false;debris=[];superT=0;edgeFlash=0
 }else{
  arena.position.set(0,0,0);arena.scale.setScalar(1);if(env){env.position.set(0,0,0);env.scale.setScalar(1);env.userData.local.visible=true;clip(env,false)}
  const me=r.p,alive=r.all.filter(q=>!q.out&&!q.spawn&&q.y>-2),gone=me.out||me.spawn
  const px=gone?(koPos?koPos[0]:0):me.x,pz=gone?(koPos?koPos[1]:0):me.z
  let cx=px*2,cz=pz*2,n=2;for(const q of alive)if(q!==me&&H(q.x-px,q.z-pz)<9){cx+=q.x;cz+=q.z;n++}cx/=n;cz/=n
  let rad=0;for(const q of alive)if(H(q.x-px,q.z-pz)<9)rad=max(rad,H(q.x-cx,q.z-cz))
  let S=clamp(rad*2+2.6,8.2,11.4)
  const lim=S*.26;cx=px+clamp(cx-px,-lim,lim);cz=pz+clamp(cz-pz,-lim*1.3,lim*1.3)
  if(outro>0&&koPos){S=7.4;cx=koPos[0]*.8;cz=koPos[1]*.8}
  if(r.t<1.2&&!over){const k=clamp(r.t/1.2,0,1);S=lerp(16,S,k);cx*=k;cz*=k}
  punch=max(0,punch-rdt*2.6);S*=1-.17*sin(min(1,punch)*PI/2)
  const k=min(1,rdt*(outro>0?2.2:3.6));camT.x+=(cx-camT.x)*k;camT.z+=(cz+.4-camT.z)*k;camS+=(S-camS)*min(1,rdt*(outro>0?2:2.4))
  cam.fov=38;cam.updateProjectionMatrix()
  const dist=camS/(2*Math.tan(38*PI/360)*min(aspect,.78)),pitch=55*PI/180,sh=shake*.35
  cam.position.set(camT.x+sh*(rnd()-.5),sin(pitch)*dist+sh*(rnd()-.5),camT.z+cos(pitch)*dist);cam.lookAt(camT.x,0,camT.z)
  shake*=Math.exp(-rdt*9)
 }
 cam.updateMatrixWorld();cam.getWorldDirection(camDir);camRight.set(1,0,0).applyQuaternion(cam.quaternion)
 if(env){env.updateMatrixWorld();for(const f of envUpdate[theme])f(time,dt,R)}
 if(!menu){
  const me=r.p
  events(r)
  for(let p of r.all){
   let b=roster[p.id];b.root.visible=p.y>-4
   const fl=b.fly
   if(fl&&fl.t<1.05&&(p.spawn||p.out)){ // ring-out: fly off spinning, then a star twinkle
    fl.t+=dt;const t=fl.t;pose(b,{...p,stun:1,y:0},.88*(1-t*.45),false)
    b.root.position.set(fl.x+fl.dx*t*15,1+t*11-t*t*5,fl.z+fl.dz*t*15);b.root.rotation.set(t*9,p.a,t*6);b.root.visible=true;b.shadow.visible=false
    if(rnd()<.8)emit(SPK,{x:b.root.position.x,y:b.root.position.y+.8,z:b.root.position.z,s0:.5,s1:.05,life:.35,col:fl.col})
    if(t>.95&&!fl.star){fl.star=true;const P=b.root.position;emit(SPK,{x:P.x,y:P.y+.8,z:P.z,s0:3.6,s1:.2,life:.6,sh:2,col:'#ffffff',spin:4});emit(SPK,{x:P.x,y:P.y+.8,z:P.z,s0:2,s1:.1,life:.5,sh:2,col:fl.col,rot:.78,spin:-3})}
   }else if(p.out&&p.down&&b.down&&b.down.t<1.2){ // HP-empty knock-down
    const d=b.down;d.t+=dt;pose(b,{...p,stun:0,dx:0,dz:0,y:0},.88,false)
    const fall=min(1,d.t*4.5);b.root.rotation.set(-fall*1.45,p.a,0);b.root.position.y=.15*fall;b.shadow.visible=true
    for(let k=0;k<3;k++){let a=time*7+k*2.1;emit(SPK,{x:p.x+sin(a)*.65,y:.9+.2*sin(time*5+k),z:p.z+cos(a)*.65,s0:.2,s1:.14,life:.06,sh:2,col:'#ffe14a'})}
    if(d.t>.95&&!d.pop){d.pop=true;emit(SPK,{x:p.x,y:1,z:p.z,s0:2.4,s1:.3,life:.45,sh:2,col:'#ffffff',spin:3});emit(SPK,{x:p.x,y:1,z:p.z,s0:1.6,s1:.2,life:.45,sh:2,col:'#ff4a3a',rot:.78,spin:-3})
     for(let k=0;k<14;k++){let a=k*.45;emit(DUST,{x:p.x,y:.4,z:p.z,vx:sin(a)*3,vz:cos(a)*3,vy:1,drag:3,s0:.6,s1:1.8,life:.6,sh:3,col:'#fff4d8',a:.7})}}
   }else{
    if(fl&&!p.spawn&&!p.out)b.fly=null
    if(!p.out)b.down=null
    pose(b,p,.88,false)
    if(fl&&(p.spawn||p.out)||p.out&&p.down){b.root.visible=false;b.shadow.visible=false}
   }
   if(p.hp<b.ghost-.01){b.hurtT=0;if((b.ghostT+=rdt)>.35)b.ghost=max(p.hp,b.ghost-rdt*60)}else{b.ghost=p.hp;b.ghostT=0;b.hurtT=(b.hurtT??9)+rdt}
   if(p.hp>=HP)b.hurtT=9
   b.flash=max(0,b.flash-rdt);setFlash(b,b.flash>0)
   // landing puff, dash/run dust, ice skid marks
   if(b.lastY>.35&&p.y===0&&!p.held&&!p.spawn&&!p.out){const s=min(1.6,b.lastY*.5+.5);shock(p.x,p.z,1.2*s,'#ffffff',.35)
    for(let k=0;k<10;k++){let a=k*.63;emit(DUST,{x:p.x+sin(a)*.4,y:.15,z:p.z+cos(a)*.4,vx:sin(a)*3*s,vz:cos(a)*3*s,vy:.6,drag:3.5,s0:.6,s1:1.6*s,life:.55,sh:3,col:theme===3?'#4a3430':'#e6ecf6',a:.6})}
    for(let k=0;k<3;k++)chunk(p.x,.1,p.z,look.mapCol,.12,2.5,4,1)}
   b.lastY=p.y
   const sp=H(p.mx||0,p.mz||0);b.dustT-=dt
   if((p.dash||p.jump||sp>5.5)&&b.dustT<=0&&p.y<.2&&!p.held&&!p.spawn&&!p.out){b.dustT=p.dash?.05:.11
    emit(DUST,{x:p.x+R1(-.2,.2),y:.15,z:p.z+R1(-.2,.2),vx:-sin(p.a)*1.5,vz:-cos(p.a)*1.5,vy:.8,drag:2.5,s0:.35,s1:p.dash?1.2:.9,life:p.dash?.45:.4,sh:3,col:theme===3?'#3a2824':'#eef2f8',a:p.dash?.45:.35})
    if(p.dash)emit(SPK,{x:p.x,y:.9,z:p.z,vx:-sin(p.a)*4,vz:-cos(p.a)*4,s0:.2,len:7,sh:1,life:.2,col:heroCol(p.id)})}
   if(theme===2&&p.y<.1&&!p.held&&!p.spawn&&!p.out&&(H(p.vx,p.vz)>3||sp>4)&&rnd()<.6)emit(DUST,{x:p.x+R1(-.25,.25),y:.04,z:p.z+R1(-.25,.25),drag:0,s0:.28,s1:.18,life:2.2,sh:3,col:'#ffffff',a:.55})
   // ribbons: knockback streak (width by 易飞%), dash streak, thrown whoosh
   const tr=trails[p.id],v=H(p.vx||0,p.vz||0,p.vy||0),on=!p.held&&!p.spawn&&!p.out&&((p.stun&&v>5)||p.dash||p.jump)
   if(dt>0){if(on){tr.hist.push([p.x,p.y+1.05,p.z]);if(tr.hist.length>tr.n)tr.hist.shift()
     tr.c.set(p.dash||p.jump?heroCol(p.id):p.by?heroCol(p.by.id):'#ffffff');tr.w=.22+(HP-p.hp)/HP*.55+(v>15?.2:0)
     if(v>14&&rnd()<.7)emit(SPK,{x:p.x+R1(-.5,.5),y:p.y+R1(.5,1.8),z:p.z+R1(-.5,.5),vx:-p.vx*.2,vz:-p.vz*.2,s0:.07,len:9,sh:1,life:.18,col:'#ffffff'})}
    else tr.hist.splice(0,2)}
  }
  for(const tr of trails){
   const n=tr.hist.length;tr.m.visible=n>1;if(n<2)continue
   for(let i=0;i<tr.n;i++){
    const j=min(i,n-1),P=tr.hist[j],Q=tr.hist[min(n-1,j+1)],O=tr.hist[max(0,j-1)]
    let tx=Q[0]-O[0],ty=Q[1]-O[1],tz=Q[2]-O[2];let sx=ty*camDir.z-tz*camDir.y,sy=tz*camDir.x-tx*camDir.z,sz=tx*camDir.y-ty*camDir.x,l=H(sx,sy,sz)||1
    const f=j/(n-1),wd=i<n?tr.w*f:0
    tr.pos.set([P[0]+sx/l*wd,P[1]+sy/l*wd,P[2]+sz/l*wd,P[0]-sx/l*wd,P[1]-sy/l*wd,P[2]-sz/l*wd],i*6)
    const a=f*f*.9;tr.col.set([tr.c.r,tr.c.g,tr.c.b,a,tr.c.r,tr.c.g,tr.c.b,a],i*8)
   }
   tr.m.geometry.attributes.position.needsUpdate=tr.m.geometry.attributes.color.needsUpdate=true
  }
  // ground telegraphs: bot attack fans with ripples, charge ripples, super sigils
  for(let p of r.all){
   const f=fans[p.id],rp=ripples[p.id]
   f.visible=!!(p.j&&p.attack&&!p.out&&!p.spawn&&!p.held&&!catchable(me,p))
   if(f.visible){f.position.set(p.x,.05,p.z);f.rotation.y=p.a+PI;f.scale.setScalar(2.55);const u=f.material.uniforms;u.uA.value=1.05;u.uK.value=min(1,.6+(1-p.attack/.54)*.5);u.uCol.value.set('#ff473e')}
   const ch=!p.j?p.charge:0;rp.visible=ch>.08&&!p.out&&!p.spawn&&!p.held
   const ru=rp.material.uniforms;ru.uA.value=max(0,ru.uA.value-rdt*3)
   if(rp.visible){rp.position.set(p.x,.055,p.z);rp.scale.setScalar(2.45+ch*.78);ru.uK.value=ch;ru.uCol.value.set(ch>=1?'#fff6b0':'#ffb347')}
   if(!p.j){if(p.charge>=1&&!chargeFull){chargeFull=true;ru.uA.value=1;shock(p.x,p.z,3.4,'#ffffff',.3);for(let k=0;k<16;k++){let a=k*.39;emit(SPK,{x:p.x,y:1.2,z:p.z,vx:sin(a)*6,vz:cos(a)*6,vy:2,s0:.12,len:5,sh:1,life:.3,col:'#ffffff'})}emit(SPK,{x:p.x,y:1.3,z:p.z,s0:4,s1:1,life:.18,col:'#ffffff'});roster[p.id].flash=.07}
    if(p.charge<.5)chargeFull=false}
  }
  for(const s of sigils){if(!s.visible)continue;s.userData.t-=rdt;s.material.uniforms.uK.value=clamp(s.userData.t*2,0,1)*s.userData.k;if(s.userData.who){s.position.x=s.userData.who.x;s.position.z=s.userData.who.z}if(s.userData.t<=0)s.visible=false}
 }
 for(const d of rings){if(!d.m.visible)continue;d.t+=dt/d.life;d.m.material.uniforms.uT.value=min(1,d.t);if(d.t>=1)d.m.visible=false}
 for(const p of pillars){if(!p.m.visible)continue;p.t+=dt/.75;const t=min(1,p.t);p.m.material.uniforms.uT.value=t;p.m.scale.set(.5+t*1.1,1.5+min(1,t*4)*16,.5+t*1.1);if(t>=1)p.m.visible=false}
 stepSprites(SPK,dt);stepSprites(DUST,dt);stepDebris(dt,R+.1)
 // ── lights follow the action; a super dims the scene and spotlights the user ──
 superT=max(0,superT-rdt);const sk=menu?0:clamp(superT*2.2,0,1)*clamp((1.15-superT)*8,0,1)
 const lt=menu?arena.position:camT
 sun.position.set(lt.x+look.sunPos[0],look.sunPos[1],lt.z+look.sunPos[2]);sun.target.position.set(lt.x,0,lt.z)
 rim.position.set(lt.x+4,6,lt.z-12);rim.target.position.set(lt.x,1,lt.z)
 sun.intensity=look.ki*(1-.7*sk);hemi.intensity=look.hi*(1-.6*sk);rim.intensity=look.ri*(1-.3*sk)
 hemi.color.set(look.sky);if(menu){hemi.color.lerp(white,.5);hemi.intensity=1.3;sun.intensity=max(2.5,look.ki);sun.position.set(lt.x-5,9,lt.z+11)}
 renderer.toneMappingExposure=look.exp*(1-.18*sk)
 if(r&&sk>0){spot.intensity=sk*140;spot.color.copy(superCol).lerp(white,.55);spot.position.set(r.p.x,9,r.p.z+3);spot.target.position.set(r.p.x,0,r.p.z)}else spot.intensity=0
 sky.position.copy(cam.position)
 drawZone(r);const bars=[],paintBars=[];renderer.render(scene,cam);c.clearRect(0,0,w,h)
 // ── HUD canvas: grade vignette + edge flash, then the v0.3 labels/arrows ──
 const vg=c.createRadialGradient(w/2,h*.48,min(w,h)*.42,w/2,h*.5,H(w,h)*.62);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,`rgba(4,8,26,${menu?.16:.32+sk*.35})`);c.fillStyle=vg;c.fillRect(0,0,w,h)
 if(menu)return
 edgeFlash=max(0,edgeFlash-rdt*1.8)
 if(edgeFlash>0){const g2=c.createRadialGradient(w/2,h/2,min(w,h)*.3,w/2,h/2,H(w,h)*.58);g2.addColorStop(0,edgeCol+'00');g2.addColorStop(1,edgeCol+Math.round(edgeFlash*200).toString(16).padStart(2,'0'));c.fillStyle=g2;c.fillRect(0,0,w,h)}
 const me=r.p
 if(!me.spawn&&!me.out&&!me.held&&!me.edge){
   const unit=unitAt(me.x,.07,me.z),rr=1.04+.05*sin(time*7)
   c.save();c.lineWidth=unit*.115;c.strokeStyle='#9dfbff';c.shadowColor='#008aff';c.shadowBlur=10
   groundPath(Array.from({length:41},(_,i)=>[me.x+sin(i*PI/20)*rr,me.z+cos(i*PI/20)*rr]));c.stroke()
   if(me.charge>.22||me.carry&&!me.heavy){
     let len=me.carry?3.7:2.45+me.charge*.78,fx=sin(me.a),fz=cos(me.a),L=(x,y)=>[me.x+fx*y+fz*x,me.z+fz*y-fx*x]
     groundPath([L(-.13,1),L(-.13,len-.62),L(-.45,len-.62),L(0,len),L(.45,len-.62),L(.13,len-.62),L(.13,1)]);c.closePath()
     c.shadowBlur=0;c.fillStyle=me.carry||me.charge>.95?'#ffdf2a':'#f9fcff';c.strokeStyle='#062754';c.lineWidth=unit*.14;c.stroke();c.fill()
   }
   c.restore()
 }
 for(let p of r.all){
 if(p.out||p.spawn)continue
 let [x,y]=point(p.x,p.y+(p.held?1.24:2.94),p.z)
 let col=p.j?'#ff6457':'#67ffff',unit=unitAt(p.x,p.y,p.z)
 if(p.wind||p.dash){
 c.lineWidth=unit*.13;c.strokeStyle=heroCol(p.id)
 if(p.wind)for(let k=0;k<4;k++){let a=time*11+k,rr=1.4+k*.56;groundPath(Array.from({length:17},(_,i)=>{let t=a+i*.25;return [p.x+sin(t)*rr,p.z+cos(t)*rr*.9]}),k*.62+.1);c.stroke()}
 else {groundPath([[p.x,p.z],[p.x-4*sin(p.a),p.z-4*cos(p.a)]],.3);c.stroke()}
 }
 if(p.shield||p.wind||p.inv>.36||p.dash){
 let [X,Y]=point(p.x,p.y+1,p.z)
 c.beginPath();c.arc(X,Y,unit*(p.wind?2.8:1.2),0,7);c.fillStyle=heroCol(p.id)+'44';c.fill();c.strokeStyle=heroCol(p.id);c.lineWidth=2;c.stroke()
 }
 {const b=roster[p.id],bw=p.j?30:38,bh=p.j?5:6,f=p.hp/HP,low=f<=.3
  x=clamp(x,bw/2+3,w-bw/2-3)
  while(bars.some(([X,Y])=>Math.abs(x-X)<37&&Math.abs(y-Y)<11))y-=12
  bars.push([x,y])
  const bx=x-bw/2,by=y-bh/2
  paintBars.push(()=>{
  c.globalAlpha=1
  c.fillStyle='#0a1737';c.fillRect(bx-2,by-2,bw+4,bh+4);c.fillStyle=heroCol(p.id);c.fillRect(bx-1,by-1,bw+2,bh+2);c.fillStyle='#0a183b';c.fillRect(bx,by,bw,bh)
  c.fillStyle='#ffffff';c.fillRect(bx,by,bw*b.ghost/HP,bh)
  c.fillStyle=low&&sin(time*12)>0?'#fff5ae':p.j?'#ff394e':'#39ff78';c.fillRect(bx,by,bw*f,bh);c.globalAlpha=1})}
 if(p.edge)label(p.j?'!':'点回场！',Math.max(46,Math.min(w-46,x)),y-9,'#ffda39',w*.038)
 else if(!p.j)label('你 ▼',x,y-(p.carry?unit*1.38:4)-8,col,w*.035)
 else if(catchable(me,p))label('★ ★',x,y-7+2*sin(time*9),'#ffe633',w*.038)
 else if(p.attack)label('!',x,y-8,'#ff9743',w*.051)
 if(p.charge){
 c.fillStyle='#112240';c.fillRect(x-16,y+5,32,6);c.fillStyle=p.charge>=1?'#fff85a':col;c.fillRect(x-15,y+6,p.charge*30,4)
 }
 }
 particles=particles.filter(e=>(e.age+=dt)<(e.type==='num'?.8:.65))
 for(let e of particles){
 if(e.type==='num'){ // damage number pops off the victim, crits bigger
  let t=e.age/.8,[x,y]=point(e.x+e.dx,e.y+2.2+t*1.6,e.z),pop=1+(e.crit?.9:.5)*max(0,1-t*7)
  c.globalAlpha=t<.7?1:(1-t)/.3;label(e.text,x,y,e.col,w*(e.crit?.068:.046)*pop);c.globalAlpha=1;continue}
 let [x,y]=point(e.x,e.y+1,e.z),t=e.age/.65,unit=unitAt(e.x,e.y+1,e.z)
 c.globalAlpha=1-t
 if(e.type==='power'||e.type==='disc'){
 c.save();c.translate(x,y);c.strokeStyle=e.col;c.lineWidth=unit*.14;c.shadowColor=e.col;c.shadowBlur=10
 if(e.text==='雷霆震场'){
 for(let j=-1;j<=1;j++){c.beginPath();c.moveTo(unit*j*3,-unit*7);c.lineTo(unit*(j-.4),-unit*3);c.lineTo(unit*(j+.5),-unit*3.2);c.lineTo(0,0);c.stroke()}
 }else if(e.type==='disc'){
 c.rotate(t*10);for(const [k,col] of ['#dd1031','#fff','#dd1031','#2676ee'].entries()){c.beginPath();c.arc(0,0,unit*(1-.21*k),0,7);c.fillStyle=col;c.fill()}
 label('★',0,unit*.2,'white',unit*.6)
 }
 c.restore()
 }
 if(e.text)label(e.text,Math.max(40,Math.min(w-40,x)),y-unit*(1.2+t*2),e.col,w*.041)
 c.globalAlpha=1
 }
 for(const paint of paintBars)paint()
}

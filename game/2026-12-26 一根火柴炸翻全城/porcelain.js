'use strict';
// Two live WebGL lanterns share a tiny render target. Logical nodes remain in the original canvas.
const artBank={};
for(const [id,src] of Object.entries(NYETextures)){
 const img=artBank[id]=new Image();img.src=src;
}
const lampStudio=(()=>{
 const actors=[],atlas=document.createElement('canvas'),T=window.THREE;
 const surf=atlas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
 if(!T||!surf)return null;
 const r=new T.WebGLRenderer({canvas:atlas,context:surf,alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.setSize(384,192,false);r.setClearColor(0,0);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-2,2,1,-1,.1,16);
 cam.position.set(0,0,6);
 const time={value:0};
 const vert=`varying vec3 n,p;void main(){n=normalMatrix*normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
 const trim=new T.ShaderMaterial({vertexShader:vert,uniforms:{time},fragmentShader:`
 varying vec3 n,p;uniform float time;
 void main(){
 vec3 N=normalize(n);vec3 R=reflect(vec3(0.,0.,-1.),N);
 float band=pow(.5+.5*sin(R.x*8.+R.y*4.+sin(time*1.4)*.75),4.);
 float top=.5+.5*N.y;
 vec3 metal=mix(vec3(.62,.19,.012),vec3(1.,.76,.12),top);
 gl_FragColor=vec4(metal+vec3(.77,.72,.56)*band+vec3(.34,.25,.18)*pow(1.-abs(N.z),2.),1.);
 }`});
 const cord=new T.MeshBasicMaterial({color:0xff4425});
 for(let j=0;j<2;j++){
  const actor=new T.Group();actors.push(actor);scene.add(actor);actor.position.set(j*2-1,0,0);
  const tex=new T.Texture(artBank[j?'jade':'ruby']);tex.needsUpdate=true;
  tex.minFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
  const m=new T.ShaderMaterial({uniforms:{coat:{value:tex},time},vertexShader:vert,fragmentShader:`
    varying vec3 n,p;uniform sampler2D coat;uniform float time;
    void main(){
     vec3 N=normalize(n);
     vec2 uv=vec2(.50+.457*p.x,.558+.297*p.y);
     vec3 cloth=texture2D(coat,uv).rgb;
     float facing=clamp(N.z,0.,1.);
     float rim=pow(1.-facing,2.7);
     float L=max(0.,dot(N,normalize(vec3(-.6,.56,.74))));
     vec3 col=cloth*(.76+.26*L+.14*pow(facing,4.));
     float rib=pow(.5+.5*cos(12.*atan(p.x,p.z)),25.);
     col+=vec3(.3,.19,.025)*rib;
     col+=vec3(1.,.67,.24)*rim;
     vec3 R=reflect(vec3(0.,0.,-1.),N);
     float shine=pow(max(0.,dot(R,normalize(vec3(-.75+.2*sin(time),.67,.19)))),18.);
     col+=vec3(.89,.93,1.)*shine;
     col+=vec3(1.,.63,.16)*pow(max(0.,-N.y),4.)*.6;
     gl_FragColor=vec4(col,1.);
    }`});
  function part(geo,mat,y){
   const v=new T.Mesh(geo,mat);v.position.y=y;actor.add(v);return v;
  }
  const shell=part(new T.SphereGeometry(1,48,30),m,.074);
  shell.scale.set(.763,.616,.749);
  for(let k of [-1,1]){
   part(new T.CylinderGeometry(.299,.299,.10,40),trim,.074+k*.61);
   const edge=part(new T.TorusGeometry(.306,.024,8,36),trim,.074+k*.66);
   edge.rotation.x=PI*.5;
  }
  part(new T.TorusGeometry(.096,.026,8,26),trim,.811);
  part(new T.CylinderGeometry(.048,.105,.212,16),cord,-.748);
  part(new T.SphereGeometry(.075,12,10),trim,-.659);
 }
 let frame=-1;
 function paint(){
   if(frame===floor(t*30))return;frame=floor(t*30);
   time.value=t;
   actors.forEach((o,j)=>{
     o.rotation.set(.15+.035*sin(t*1.86+j),.205*sin(t*1.25+j),sin(t*1.7+j)*.039);
     o.children[0].material.uniforms.coat.value.needsUpdate=!o.userData.ready;
     o.userData.ready=true;
   });
   r.render(scene,cam);
 }
 return {atlas,paint};
})();
function ferryLamp(id,x,y,h,flip=false){
 place(x,y);
 if(flip)c.scale(-1,1);
 if(id==='G'){
   c.drawImage(artBank.lion,-h*.514,-h*.54,h*1.03,h*1.04);
 }else if(lampStudio){
   lampStudio.paint();
   c.drawImage(lampStudio.atlas,id==='R'?0:192,0,192,192,-h*.565,-h*.52,h*1.13,h*1.13);
 }else{
   c.drawImage(artBank[id==='R'?'ruby':'jade'],-h*.44,-h*.5,h*.88,h*1.04)
 }
 back()
}
function ripple(n,x,y,h,power){
 let base=y+h*.48;
 let G=n.tag==='G',col=n.tag==='B'?'#11efef':G?'#ffbe20':'#ff5221';
 place(x,base);
 oval(0,0,h*.45,h*.116,'#011b23bd');
 c.save();c.globalCompositeOperation='lighter';
 glow(0,0,h*.46,col,power?.5:.27);
 for(let i=0;i<12;i++){
    const p=i/12,d=sin(i*43+n.id*1.56+t*2.7),w=h*(.15+.1*sin(i*127.3+n.id*19+t))*(1-.44*p);
    c.globalAlpha=(1-p)*(.45+(power?.36:0));
    const Y=i*h*.048,X=d*h*(.08+p*.18);
    line([X-w,Y,X+w,Y],i%4===0?'#ffdb6a':col,1.6+.8*d);
 }
 back();
 for(let i=0;i<2;i++){
   const f=(t*.61+.5*i+n.id*.37)%1;
   c.globalAlpha=(1-f)*.84;
   oval(0,0,h*(.34+f*.35),h*(.081+f*.094),null,power?'#ffe093':'#63edee',1);
 }
 back()
}
function matchHead(x,y,u){
 place(x,y,-.64,u);c.shadowColor='#150d0a';c.shadowBlur=5;c.shadowOffsetY=3;
 rect(-4,0,8,79,3,grad(-4,0,4,0,'#99461d','#ffd673','#ffe6a3','#ce793c'),'#84431b',.6);
 c.shadowColor='transparent';
 oval(0,0,7,12,grad(-7,0,7,0,'#620914','#ff5031','#b00809'),'#ffbd48',1);
 back();flame(x,y-2,1.37*u);glow(x,y-1,23*u,'#ffab1c',.55)
}
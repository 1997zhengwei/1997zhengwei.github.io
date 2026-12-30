// V4.1 | View-space optical surfaces and a hand-lit winter harbour.
(function(g){
'use strict';
const T=THREE, PI=Math.PI;
const vertex=`
varying vec3 N;
varying vec3 E;
varying vec3 P;
void main(){
  vec4 local=vec4(position,1.);
  vec3 norm=normal;
  #ifdef USE_INSTANCING
   local=instanceMatrix*local;
   norm=mat3(instanceMatrix)*normal;
  #endif
  vec4 v=modelViewMatrix*local;
  E=-v.xyz; N=normalMatrix*norm; P=position;
  gl_Position=projectionMatrix*v;
}`;
const shared=`
varying vec3 N;
varying vec3 E;
varying vec3 P;
uniform float clock;
float sq(float a){return a*a;}
float band(float v,float x,float w){return exp(-sq((v-x)/w));}
float softbox(vec2 p, vec2 h, float r){
  vec2 d=abs(p)-h;
  return 1.-smoothstep(r-.028,r+.028,length(max(d,0.))+min(max(d.x,d.y),0.));
}
float glint(vec2 p, vec2 wh, float turn){
  p=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p;
  return exp(-dot(p/wh,p/wh));
}
`;
const tick={value:0};
function glass(front){
 return new T.ShaderMaterial({side:front?T.FrontSide:T.BackSide,transparent:true,depthWrite:false,
 uniforms:{...Atelier.panorama,front:{value:front?1:0}},vertexShader:vertex.replace('void main(){','varying vec4 clip;void main(){').replace('gl_Position=','gl_Position=clip='),fragmentShader:shared+Atelier.harbourShader+`
 varying vec4 clip;
 uniform float front;
 void main(){
   vec3 n=normalize(N), v=normalize(E);
   float mu=abs(dot(n,v)),edge=1.-mu;
   vec2 p=n.xy;
   float wave=.012*sin(clock*.58);
   vec3 r=reflect(-v,n);
   float k=pow(edge,2.5);
   float h=band(mu,.23,.055)+.56*band(mu,.38,.026);
   vec3 col=mix(vec3(.07,.19,.45),vec3(.45,.79,1.),pow(edge,.72));
   col+=vec3(.19,.16,.24)*h;
   float alpha=.085+.4*k+.19*h;
   if(front>.5){
    vec2 q=r.xy;
    // Curved double light strips and a soft high window on the cold glass.
    float s=band(p.x+.82-.61*p.y*p.y+wave,0.,.029)*band(p.y,.24,.23);
    s+=.65*band(p.x+.744-.61*p.y*p.y+wave,0.,.012)*band(p.y,.31,.12);
    s+=.58*band(p.x-.886+.56*p.y*p.y,0.,.022)*band(p.y,-.07,.29);
    s+=.27*band(p.x-.79+.56*p.y*p.y,0.,.054)*band(p.y,.12,.25);
    s+=.56*glint(p-vec2(.5,.405),vec2(.22,.029),-.26);
    s+=.20*softbox(vec2(p.x+.37+wave,p.y-.48-.27*(p.x+.37)),vec2(.16,.032),.019);
    s+=.8*glint(p-vec2(-.62,.399),vec2(.055,.017),.55);
    float warm=band(r.y,-.641,.033)*smoothstep(.42,.85,abs(p.x));
    col=mix(col,vec3(1.,.79,.43),warm);
    col=mix(col,vec3(.99,.995,1.),min(1.,s*1.7));
    float arc=band(mu,.16,.041)+.65*band(mu,.31,.019);
    float tint=.5+.5*sin(atan(p.y,p.x)*7.+clock*.58);
    col+=mix(vec3(.24,.48,.75),vec3(.92,.46,.15),tint)*arc;
    float sun=band(mu,.23,.12)*pow(max(0.,sin(atan(p.y,p.x)*6.-clock*.5)),18.);
    col+=vec3(1.,.75,.42)*sun*1.5;
    alpha=.025+alpha*.54+arc*.6+sun*.65+s*.95+warm*.59+.49*band(mu,0.,.13);
   }else{
    // V4.2：玻璃内侧轻磨砂暗化——正对镜头的中下部更暗（年份球与数字从背景里跳出来），
    // 边缘保留冷蓝 Fresnel 和较低遮罩，让两侧地标仍能透出来。
    float frost=fract(sin(dot(floor(P.xy*64.)+floor(P.z*64.),vec2(12.9898,78.233)))*43758.5453);
    float low=1.-smoothstep(-1.6,1.2,P.y);
    col=mix(vec3(.028,.045,.13),vec3(.46,.64,.98),edge*edge);
    col+=(frost-.5)*.035;
    vec2 uv=clip.xy/clip.w*.5+.5;
    vec2 b=uv-n.xy*vec2(.072/ratio,.072)*(.45+.55*mu);
    vec3 lens=harbour(b)*vec3(.54,.73,1.07);
    col=mix(lens,col,.23+.35*low);
    col+=vec3(.055,.17,.37)*band(mu,.44,.16);
    col+=vec3(.92,.58,.12)*band(p.y,-.78,.115);
    alpha=.84+.10*low;
   }
   gl_FragColor=vec4(col,clamp(alpha,0.,.94));
 }`});
}
function jewel(level){
 return new T.ShaderMaterial({vertexShader:vertex,uniforms:{clock:tick,dye:{value:new T.Color(level.color)},rare:{value:level.year>=2021?1:0},year:{value:level.year}},fragmentShader:shared+`
 uniform vec3 dye;
 uniform float rare,year;
 void main(){
   vec3 n=normalize(N),v=normalize(E);float m=max(0.,dot(n,v)),e=1.-m;
   vec2 p=n.xy-v.xy*.37;
   vec3 sat=pow(dye,vec3(1.22));
   vec3 col=mix(sat*.22+vec3(.023,.005,.064),sat*1.24,.49+.47*n.y-.32*n.x);
   float a=atan(p.y,p.x);
   float ray=.5+.5*cos(13.*a+1.1*sin(a*3.+clock*.32));
   float caustic=band(m,.56,.255)*smoothstep(.08,.78,-p.y);
   col+=caustic*(.62*sat+vec3(.17,.12,.1)+rare*.12*ray);
   col=mix(col,dye*.86+.19,band(m,.31,.13)*.82);
   col+=vec3(.26,.2,.31)*pow(e,4.);
   col+=vec3(.65,.71,.93)*band(m,.19,.037)*.58;
   float u=p.x+.025*sin(clock*.9);
   float sheen=band(p.y,.7-u*u*.56,.19)*band(u,-.24,.59);
   col=mix(col,vec3(.87,.93,1.),sheen*.31);
   float spec=glint(vec2(u+.363,p.y-.65),vec2(.258,.087),.46);
   spec+=glint(vec2(u+.095,p.y-.742),vec2(.058,.046),.12);
   spec+=.68*glint(p-vec2(.61,.44),vec2(.103,.05),-.58);
   spec+=.48*band(p.x,.842-.64*p.y*p.y,.025)*band(p.y,-.04,.36);
   spec+=.57*band(p.y,-.8+.74*u*u,.026)*band(u,.21,.39);
   spec+=.54*glint(p-vec2(-.67,-.43),vec2(.068,.028),-.89);
   float rim=band(m,.26,.083);
   col+=spec*vec3(1.5,1.37,1.29)+rim*(.46*dye+.20);
   col+=band(m,.51,.15)*smoothstep(0.,.79,-p.y)*(vec3(.29,.27,.12)+sat*.49)*ray;
   col*=1.-.18*band(m,.94,.125);
   col+=vec3(.8,.85,1.)*band(m,.69,.032)*band(p.x,-.435,.23)*step(.24,p.y);
   // A slow drift of suspended flecks, with an open band for the date.
   if(rare>.5){
    float t=clock*.48;
    float rad=length(p);
    vec3 gold=vec3(1.,.74,.28);
    if(year>2026.5){
      float spiral=cos(3.*a+10.*rad-2.*t);
      vec3 nebula=mix(vec3(1.,.31,.004),vec3(1.,.92,.105),.5+.42*spiral);
      col=mix(col,nebula,.72*smoothstep(.24,.53,m));
      col+=gold*.42*band(rad,.7,.23)*ray;
      col+=spec*.82+gold*band(m,.37,.062);
    }
    float density=year>2026.5?11.:6.;
    vec2 q=p*density+vec2(.36*sin(t+p.y),-t);
    vec2 cell=floor(q);
    float seed=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
    float sparkle=band(length(fract(q)-vec2(.31+.4*seed,.57)),0.,.105);
    col+=vec3(1.,.92,.72)*sparkle*(.8+.7*cos(seed*63.+clock*2.2))*step(.36,seed)*smoothstep(.22,.44,abs(p.y));
    if(year>2023.5){
      float petal=cos(12.*a-t);
      float filigree=band(rad,.806+.052*petal,.018)+.88*band(rad,.9,.02);
      col=mix(col,gold+vec3(.19,.13,.08)*petal,.40*min(filigree,1.));
      col+=gold*band(rad,.705,.04)*pow(max(0.,cos(a*12.-t)),8.);
    }
    if(year>2025.5){
      for(int i=0;i<2;i++){
        float side=float(i)*2.-1.;
        float phase=fract(t*1.55+float(i)*.5);
        vec2 w=p-vec2(.22*side,.51*side-.09*phase*phase);
        float reach=.32*phase;
        float streak=pow(max(0.,cos(10.*atan(w.y,w.x)+side*t)),4.);
        float corona=band(length(w),reach,.038+.066*phase)*streak;
        col+=mix(gold,vec3(.75,1.,1.),float(i))*(corona+band(length(w),0.,.065))*(1.-phase)*2.;
      }
    }
    vec2 z=p-vec2(.39,-.61+.025*sin(clock));
    col+=vec3(1.,.86,.59)*(.8+.2*cos(clock*3.))*max(glint(z,vec2(.029,.122),0.),glint(z,vec2(.118,.025),0.));
   }
   gl_FragColor=vec4(col,1.);
 }`});
}
function metal(){
 return new T.ShaderMaterial({vertexShader:vertex,uniforms:{clock:tick,base:{value:new T.Color(0xffca69)}},fragmentShader:shared+`
 uniform vec3 base;
 void main(){
   vec3 r=reflect(-normalize(E),normalize(N));
   float k=.5+.46*sin(r.y*6.+r.x*.84);
   float u=band(r.y,.52,.13)+band(r.y,-.55,.085)*.85;
   float s=band(r.x,-.63,.087)+.69*band(r.x,.38,.06)+.67*band(r.x,.77,.035);
   vec3 col=base*(.65+.50*k+.23*r.y)+vec3(.09,.002,.005)+vec3(.55,.43,.26)*u;
   gl_FragColor=vec4(mix(col,vec3(1.,.985,.8),min(1.,s*.9)),1.);
 }`})
}
function canvas(w,h,fn){
 const e=document.createElement('canvas');e.width=w;e.height=h;fn(e.getContext('2d'),w,h);
 const t=new T.CanvasTexture(e);t.anisotropy=4;return t
}
function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
const palettes=[
 ['#040a29','#152b6c','#4457ad','#f6948c','#ffd482'],
 ['#090822','#2d1858','#932d78','#f77370','#ffa753'],
 ['#080927','#301f64','#744395','#e8829c','#ffcc9a'],
 ['#110c35','#402276','#984f99','#ff9aa6','#ffdfbe']
];
function wash(c,x,y,r,col,alpha){
 let h=c.createRadialGradient(x,y,0,x,y,r);h.addColorStop(0,col);h.addColorStop(1,col+'00');
 c.save();c.globalAlpha=alpha;c.fillStyle=h;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
}
function vault(city){
 return canvas(2048,1024,(c,w,h)=>{
  const rng=random(122+city.index),p=palettes[city.index];
  let sky=c.createLinearGradient(0,0,0,h);
  [0,.37,.56,.66,.76].forEach((k,i)=>sky.addColorStop(k,p[i]));sky.addColorStop(1,p[0]);c.fillStyle=sky;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='screen';
  for(let i=0;i<240;i++){
   const x=rng()*w,y=120+Math.sin(x*.006)*100+210*rng();
   wash(c,x,y,15+rng()*92,i%2?'#3967d8':'#c76ddb',rng()*.073)
  }
  // A translucent ribbon reflected in the nocturnal sky.
  for(let i=-110;i<w;i++){
   let y=325+62*Math.sin(i*.006)+36*Math.cos(i*.011+city.index);
   let g=c.createLinearGradient(0,y-145,0,y+42);
   g.addColorStop(0,'#252f9f00');g.addColorStop(.58,'#777dff0c');
   g.addColorStop(.81,city.index?'#ff72be45':'#4fe9f951');g.addColorStop(1,'#6162ff00');
   c.strokeStyle=g;c.globalAlpha=.45+rng()*.48;c.beginPath();c.moveTo(i-61,y-145);c.lineTo(i+21,y+42);c.stroke()
  }
  c.globalAlpha=1;
  for(let i=0;i<2500;i++){
   let x=rng()*w,y=rng()*635,r=rng()**6*1.7+.35;
   c.fillStyle=i%4?'#bcd6ff':'#ffce99';c.globalAlpha=.25+rng()*.7;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
   if(i%32===0){
    wash(c,x,y,8,'#b3ceff',.6);c.fillRect(x-4,y-.65,8,1.3);c.fillRect(x-.55,y-6,1.1,12)
   }
  }
  c.globalAlpha=1;
  for(let i=0;i<3;i++){
   let x=520+i*507,y=[201,353,179][i],g=c.createLinearGradient(x,y,x+126,y-50);
   g.addColorStop(0,'#fff5dc');g.addColorStop(1,'#fffbda00');
   c.strokeStyle=g;c.lineWidth=1.6;c.beginPath();c.moveTo(x,y);c.lineTo(x+126,y-50);c.stroke();wash(c,x,y,6,'#ffeeaf',.8)
  }
  c.globalCompositeOperation='source-over';
  for(let l=0;l<3;l++){
   c.fillStyle=['#735791','#443c85','#292d6b'][l];c.beginPath();c.moveTo(0,h);
   for(let x=0;x<w+5;x+=4){let y=649+l*42+31*Math.sin(.01*x+l*3)+15*Math.sin(.038*x+l)+5*rng();c.lineTo(x,y)}
   c.lineTo(w,h);c.fill()
  }
 })
}
// A wraparound waterfront with individually lit windows, a luminous shoreline and broken reflections.
function waterfront(city){
 return canvas(3072,640,(c,w,h)=>{
  let rng=random(54+city.index),p=palettes[city.index],ys=444;
  let hues=['#ffe7a7','#ffa664','#80cfff',p[3],'#e2c4ff'];
  for(let l=0;l<3;l++)for(let x=0;x<w;){
   let bw=11+rng()*34,b=ys+(l-2)*7,ht=(40+(rng()**1.6)*210)*(1-l*.22),y=b-ht;
   let g=c.createLinearGradient(0,y,0,b);
   g.addColorStop(0,['#594581','#323479','#1c2154'][l]);g.addColorStop(1,'#111b42');
   c.fillStyle=g;c.fillRect(x,y,bw,ht);c.fillRect(x+.23*bw,y-7,bw*.6,9);
   c.fillStyle='#080b3944';c.fillRect(x,y,bw*.28,ht);
   if(rng()<.45){
    c.fillStyle=palettes[city.index][1];c.fillRect(x+bw*.4,y-25,1.6,22);
    c.fillStyle='#ff9391';c.fillRect(x+bw*.4,y-25,2.6,2.6);
    wash(c,x+bw*.4,y-25,10,'#ff4338',.53)
   }
   let hue=hues[Math.floor(rng()*5)];
   c.fillStyle=hue;c.globalAlpha=.62;c.fillRect(x,y,bw,1.8);
   for(let j=x+3;j<x+bw-2;j+=5.5)for(let k=y+5;k<b;k+=8){
    if(rng()<.46)continue;
    c.fillStyle=rng()<.28?'#ffefbb':hue;c.globalAlpha=.23+.62*rng();c.fillRect(j,k,3.1,4.3)
   }
   c.globalAlpha=1;x+=bw+2
  }
  c.fillStyle='#101946';c.fillRect(0,ys,w,h-ys);
  for(let i=0;i<340;i++){
   let x=rng()*w,f=hues[i%5];wash(c,x,ys-6-rng()*18,rng()*26+4,f,.32);
   c.fillStyle=f;c.fillRect(x,ys-4,5,3);
   for(let j=0;j<16;j++){c.globalAlpha=.08+rng()*.46;c.fillRect(x+rng()*14,ys+6+rng()*170,4+rng()*18,2)}
   c.globalAlpha=1
  }
 })
}
function horizon(scene){
 const bg=new T.Mesh(new T.PlaneGeometry(108,54),new T.MeshBasicMaterial({fog:false,depthWrite:false}));
 bg.position.set(0,6,-39);bg.renderOrder=-20;scene.add(bg);
 const shore=new T.Mesh(new T.PlaneGeometry(49,10.21),new T.MeshBasicMaterial({fog:false,transparent:true,depthWrite:false,alphaTest:.008}));
 shore.renderOrder=-15;shore.position.set(0,.9,-14.5);scene.add(shore);
 let maps={};
 return city=>{
  if(!maps[city.id])maps[city.id]=[vault(city),waterfront(city)];
  [bg.material.map,shore.material.map]=maps[city.id];
  bg.material.needsUpdate=shore.material.needsUpdate=true
 }
}
g.Atelier={tick,glass,jewel,metal,horizon,canvas,random};
})(window);

// Twin filigree rings, tiny etched lozenges and lamps are batched per material.
Atelier.trim=function(root){
 const T=THREE;
 const m=Atelier.metal();
 for(let [r,y,w] of [[2.21,-.032,.016],[2.50,-.741,.018],[2.605,-.81,.013],[2.645,-.925,.022]]){
  let trim=new T.Mesh(new T.TorusGeometry(r,w,9,112),m);trim.rotation.x=1.570796;trim.position.y=y;root.add(trim)
 }
 let seed=Atelier.random(35),q=new T.Object3D();
 const beads=new T.InstancedMesh(new T.SphereGeometry(1,9,7),new T.MeshBasicMaterial({color:0xffdd99}),88);
 const stars=new T.InstancedMesh(new T.OctahedronGeometry(1,0),m,48);
 for(let i=0;i<88;i++){
  let a=i*Math.PI/44;
  q.position.set(Math.sin(a)*2.49,-.745,Math.cos(a)*2.49);q.scale.setScalar(i%4?.024:.043);q.updateMatrix();beads.setMatrixAt(i,q.matrix)
 }
 for(let i=0;i<48;i++){
  let a=(i+.5)*Math.PI/24;
  q.position.set(Math.sin(a)*2.31,-.295,Math.cos(a)*2.31);q.scale.set(.056,.113,.042);q.rotation.y=a;q.updateMatrix();stars.setMatrixAt(i,q.matrix)
 }
 root.add(beads,stars);
};



// A thin line fan moves in the same local coordinates as the original burst.
Atelier.tail=function(dirs,colors,x,y,z,scale){
 const T=THREE,n=dirs.length/3;
 const geo=new T.BufferGeometry();
 let v=[],p=[],col=[];
 for(let j=0;j<n;j++){
  for(const l of [0,.12,.12,.3,.3,.56,.56,.79,.79,1]){
   v.push(...dirs.slice(j*3,j*3+3));p.push(l);
   col.push(...colors.slice(j*3,j*3+3))
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
 geo.setAttribute('lag',new T.Float32BufferAttribute(p,1));
 geo.setAttribute('shade',new T.Float32BufferAttribute(col,3));
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{t:{value:0},g:{value:.36},s:{value:scale}},
  vertexShader:`
   uniform float t,g,s;
   attribute float lag;
   attribute vec3 shade;
   varying vec4 tint;
   void main(){
    float seed=fract(sin(dot(position.xy,vec2(47.1,14.3)))*423.65);
    float age=max(0.,t-(.09+.33*seed)*lag);
    vec3 p=position*(1.-exp(-3.4*age))*s*1.85;
    p.y-=g*age*age;
    tint=vec4(mix(shade,vec3(1.,.63,.26),lag*.47),
      (.49+.25*sin(28.*t+seed*16.))*(1.-lag)*(1.-smoothstep(.65,1.79,t))*smoothstep(.06,.32,age));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:'varying vec4 tint;void main(){gl_FragColor=tint;}'
 });
 let lines=new T.LineSegments(geo,m);lines.position.set(x,y,z);lines.frustumCulled=false;return lines
};
Atelier.sea=function(city){
 return new THREE.ShaderMaterial({
 uniforms:{t:Atelier.tick,flash:{value:0},deep:{value:new THREE.Color(city.waterDeep)},glow:{value:new THREE.Color(city.waterGlow)}},
 vertexShader:`
 varying vec3 P;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}
 `,
 fragmentShader:`
 varying vec3 P;
 uniform float t,flash;
 uniform vec3 deep,glow;
 float hash(float n){return fract(sin(n*131.732)*4511.35);}
 void main(){
   vec2 u=P.xz;
   float j=floor(u.y*22.);
   float v=hash(j+3.)*.68+.31*sin(t*1.2+j*8.);
   float x=(u.x+.44*v)*1.66;
   float q=hash(floor(x)+3.1);
   float h=abs(fract(x)-.5);
   vec3 c=mix(deep*.72, mix(deep,glow,.36)+vec3(.02,.044,.094),.55+.34*v);
   vec3 light=mix(vec3(.36,.67,1.),vec3(1.,.57,.19),step(.56,q));
   c+=light*(1.-smoothstep(.04,.38,h))*q*pow(hash(j+floor(x)),2.)*(.73+flash*.43);
   c+=vec3(.39,.43,.55)*smoothstep(.82,.99,hash(j+floor(x)*.3))*.35;
   gl_FragColor=vec4(c,1.);
 }`
 })
};

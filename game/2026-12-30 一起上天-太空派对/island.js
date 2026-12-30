// The atoll and launch vehicles. All solid scenery is batched by material.
(function(){
'use strict';
const T=THREE,{group,box,cyl,ell,hoop,star,mesh,tex,batch,line}=PArts;
const {cos,sin,PI}=Math,tau=2*PI;
const ice=0xeafaff,w=0xfffdf3,navy=0x183465,dark=0x203254,silver=0x86b7d6,yellow=0xffbe15;
const paint=[0xff3986,0xffb511,0x168aff],deep=[0xae135f,0xf26b0e,0x1244b4],light=[0xff97b7,0xffed76,0x55edff];
let seed=5613;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
const ring=(g,c,x,y,z,r,t,unlit=false)=>{let o=hoop(g,c,x,y,z,r,t,unlit);o.rotation.x=PI/2;return o};
const lathe=(g,c,points,n=30)=>mesh(g,new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n),c,0,0,0);
const front=(g,c,y,z,r,d)=>{const o=cyl(g,c,0,y,z,r,d,r,32);o.rotation.x=PI/2;return o};
function relief(g,c,pts,z,depth,scale=1){
 let path=new T.Shape();for(let [j,[x,y]] of pts.entries())path[j?'lineTo':'moveTo'](x*scale,y*scale);path.closePath();
 return mesh(g,new T.ExtrudeGeometry(path,{depth,bevelEnabled:true,bevelSize:.028,bevelThickness:.019,bevelSegments:2}),c,0,0,z)
}
const heart=[[0,-.34],[-.31,-.029],[-.34,.106],[-.32,.197],[-.275,.26],[-.2,.29],[-.1,.28],[0,.18],[.1,.28],[.2,.29],[.275,.26],[.32,.197],[.34,.106],[.31,-.029]];
const bolt=[[.198,.369],[-.018,.356],[-.283,-.041],[-.044,-.035],[-.151,-.366],[.292,.072],[.041,.072]];
function badge(i,g,c,y,z,sc){
 let base=group(g,0,y,z);base.scale.setScalar(sc);
 if(i===1)star(base,c,0,0,.005,.423,true);
 else relief(base,new T.MeshBasicMaterial({color:c}),i?bolt:heart,.005,.05)
}
function ship(scene,i){
 const root=group(scene),body=group(root),A=paint[i],B=deep[i],C=light[i];
 const middle=i===1,top=middle?4.77:4.31;
 // Profile, fins, nose cone and ceramic insulation bands
 lathe(body,A,[[.57,.62],[.69,.83],[.806,1.67],[.93,2.95],[.925,top-.39],[.874,top+.04]]);
 lathe(body,w,[[.887,top-.33],[.935,top-.332],[.951,top-.18],[.915,top+.16],[.85,top+.37],[.8,top+.37]]);
 ring(body,B,0,top-.35,0,.908,.067);
 ring(body,navy,0,top+.19,0,.88,.029);
 const tip=middle?1.96:1.71;
 lathe(body,A,[[.698,top+.21],[.88,top+.25],[.82,top+.52],[.686,top+.84],[.52,top+1.125],[.28,top+tip-.23],[.044,top+tip],[0,top+tip+.02]]);
 ring(body,B,0,top+.266,0,.866,.043);
 cyl(body,w,0,top+tip+.075,0,.045,.265);
 ell(body,middle?yellow:ice,0,top+tip+.216,0,.135);
 for(let n=0;n<4;n++){
  const wing=group(body);wing.rotation.y=n*PI/2;
  if(n===0||n===2){
   const shape=i===2?[[.71,.68],[1.45,.46],[1.5,1.48],[.791,2.37]]:[[.61,.79],[1.43,.44],[1.36,1.51],[1.19,1.94],[.77,2.38]];
   relief(wing,B,shape,-.241,.482);
   relief(wing,C,[[.96,1.38],[1.34,1.02],[1.3,1.31],[.96,1.67]],-.274,.535);
   if(i===2){cyl(wing,w,1.178,1.79,0,.234,1.54);cyl(wing,A,1.178,2.82,0,.031,.533,.237);cyl(wing,navy,1.178,1.11,0,.249,.29)}
  }
 }
 for(let a of [-1,1]){
  line(body,w,[a*.78,2.48,.47],[a*.805,top-.48,.464],.052);
  for(let j=0;j<2;j++)box(body,C,a*.694,top+.013-j*.197,.64,.103,.072,.063).rotation.y=a*.69;
 }
 // Recessed cobalt porthole, rim studs and ship symbol
 const cy=top-1.18;
 front(body,navy,cy,.833,.696,.26);
 hoop(body,B,0,cy,.968,.678,.063);
 hoop(body,ice,0,cy,1.021,.59,.09);
 front(body,0x143065,cy,1.045,.514,.045);
 hoop(body,C,0,cy,1.075,.485,.023,true);
 for(let j=0;j<8;j++){let a=j*PI/4;ell(body,0x5583bb,.594*sin(a),cy+.594*cos(a),1.108,.033)}
 badge(i,body,middle?0xffdf32:i===0?0xff4a83:0x54ffff,cy,1.097,1);
 ell(body,w,-.314,cy+.187,1.11,.038,.053,.021,true);
 ring(body,B,0,1.842,0,.835,.092);
 ring(body,ice,0,1.706,0,.819,.067);
 cyl(body,navy,0,.58,0,.54,.498,.681);cyl(body,silver,0,.391,0,.703,.166,.766);
 cyl(body,0xf68424,0,.289,0,.669,.121,.684,18,true);
 // Open observation deck, slots and luminous rub rail
 cyl(body,B,0,.836,.27,1.555,.237,1.38,36);
 cyl(body,A,0,.996,.27,1.568,.16,1.565,36);
 cyl(body,w,0,1.084,.27,1.525,.069,1.539,36);
 ring(body,C,0,.971,.27,1.565,.041,true);
 for(let n=-5;n<=5;n++){
  let a=n*.244;
  const d=box(body,n%2?navy:ice,sin(a)*1.46,.839,.27+cos(a)*1.456,.168,.093,.045);d.rotation.y=a
 }
 for(let a of [-1,1]){
  cyl(body,navy,1.449*a,1.272,.64,.042,.47);
  ell(body,C,1.449*a,1.526,.64,.087,.087,.087,true)
 }
 batch(body);
 const flame=group(root,0,.3,0);
 cyl(flame,0xff6732,0,-.926,0,.603,1.94,.033,13,true);
 cyl(flame,0xffce22,0,-.708,.057,.624,1.522,.039,13,true);
 cyl(flame,0xfff9bb,0,-.463,.129,.569,1.033,.012,13,true);
 for(let k=0;k<6;k++){let a=k*tau/6;
  cyl(flame,0xff982a,.5*sin(a),-.44,.5*cos(a),.104,1.03,.02,8,true)
 }
 batch(flame);
 const beacon=group(root);for(let a of [-1,1]){
  ell(beacon,0xff2645,a*1.448,1.53,.64,.118,.145,.118,true)
 }
 batch(beacon);
 return {root,flame,beacon,top}
}
function palm(g,x,y,z,h){
 const p=group(g,x,y,z);p.scale.setScalar(h/3.6);p.rotation.y=rand()*tau;
 for(let j=0;j<9;j++){let r=j/9;
  cyl(p,j%2?0x9c5544:0xb06b47,r*r*.649,r*3.43,0,.124,.464,.171,9).rotation.z=-r*.35
 }
 for(let j=0;j<11;j++){
  const c=group(p,.584,3.04,0);c.rotation.y=j*2.35;c.rotation.x=rand()*.46-.24;
  const l=1.31+rand()*.82;
  for(let k=0;k<5;k++){
   let a=(k+.5)/5;
   box(c,[0x069b75,0x0cb661,0x61d741,0x55cd60][j%4],0,l*(1.17*a-a*a*1.51),a*l,.138+.427*sin(PI*a),.079,l*.293).rotation.x=Math.atan(3.04*a-1.17)
  }
 }
 for(let a of [-1,1])ell(p,0xff8946,.43+a*.14,2.94,.148,.162)
}
function environment(scene){
 const pier=group(scene),docks=group(scene),coast=group(scene),clouds=group(scene);
 const fog=new T.Fog(0x98deff,27,58);scene.fog=fog;
  let ocean=new T.ShaderMaterial({
  uniforms:{t:{value:0},night:{value:0}},
  vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader:`varying vec3 p;uniform float t;uniform float night;
  float hash(vec2 q){return fract(412.4*sin(dot(q,vec2(13.73,79.46))));}
  void main(){
    vec2 uv=p.xz;float k=smoothstep(-24.,5.,uv.y);
    vec3 base=mix(vec3(.06,.48,.93),vec3(.023,.838,.936),k);
    base=mix(base,vec3(.07,.51,.94),smoothstep(.6,8.,uv.y));
    float w=sin(uv.y*1.75+t+cos(uv.x*.81)*.63)*.024;
    for(int i=0;i<3;i++){vec2 q=uv-vec2(float(i-1)*3.45,i==1?.16:-.25);
      float d=length(q);w-=.044*(1.-smoothstep(1.8,2.65,d));
      w+=smoothstep(.94,1.,sin(18.*d-3.6*t))*(1.-smoothstep(1.84,2.74,d))*.51;}
    for(int i=0;i<2;i++){
      vec2 v=uv*vec2(1.31,3.66)+float(i)*3.235;
      v.x+=.27*sin(floor(v.y)+t);float h=hash(floor(v));
      vec2 q=(fract(v)-.5);q.y+=.22*sin(h*14.+t*1.22);
      float m=length(q*vec2(1.,3.6));
      w+=(1.-smoothstep(.064,.146+h*.28,m))*smoothstep(.53,.96,h)*(.33+sin(t*2.7+h*179.)*.24);
    }base=mix(base,mix(vec3(.23,.16,.58),vec3(.024,.289,.629),k),night);
    float shine=1.-smoothstep(0.,1.76,abs(uv.x-sin(uv.y*6.2+t)*.41-(night>.96?4.:-4.)));
    base+=night*shine*vec3(.27,.13,.17)*smoothstep(.32,1.,sin(uv.y*12.+t));
    gl_FragColor=vec4(base+w*vec3(.96,.87,.85),1.);
  }`});
 const water=mesh(scene,new T.PlaneGeometry(165,115),ocean,0,-.235,-36);water.rotation.x=-PI/2;
 // Toy islands, tracking station and signal pennants
 for(let side of [-1,1]){
   const isl=group(coast,side*7.84,0,-9.3);
   cyl(isl,0xffdf8e,0,.157,0,3.66,.868,4.24,16);
   cyl(isl,0x54d457,.23,.681,-.24,3.15,.28,3.59,16);
   for(let k=0;k<13;k++){
    let x=rand()*6-3;ell(isl,k%2?0x07b65e:0x96de32,x,.82,rand()*2-1,.45+rand()*.42,.4+rand()*.66,.46)
   }
   palm(isl,-side*2.06,.777,.83,3.51);palm(isl,side*2.1,.83,-.87,4.14);
   if(side===1){
    cyl(isl,ice,.28,1.97,0,.526,3.23,.79);
    for(let k=0;k<3;k++)cyl(isl,0xff5847,.28,1.2+k,0,.727-k*.08,.433,.762-k*.08);
    cyl(isl,navy,.28,3.43,0,.859,.22);cyl(isl,yellow,.28,3.92,0,.469,.78);
    cyl(isl,0xe33157,.28,4.64,0,.142,.72,.842);cyl(isl,navy,.28,5.14,0,.041,.413);ell(isl,0xfffdf3,.28,5.397,0,.131)
   }else{
    cyl(isl,w,-.087,2.247,0,.426,2.9,.708);
    cyl(isl,navy,-.087,3.317,0,1.05,.742,.889,10);
    cyl(isl,w,-.087,3.74,0,1.153,.21,1.104,10);
    for(let k=0;k<10;k++)box(isl,0x63edf6,-.087+sin(k*tau/10)*.964,3.376,cos(k*tau/10)*.964,.485,.39,.083).rotation.y=k*tau/10;
    const dish=group(isl,0,4.23,0);dish.rotation.z=-.821;
    cyl(dish,w,0,0,0,.976,.35,.315,18);
    line(dish,navy,[0,0,0],[0,.81,0],.043);ell(dish,0xff3986,0,.861,0,.13)
   }
 }
 
 for(let i=0;i<16;i++){
  const x=-29+i*3.9;
  const h=rand()*4.4+1.6;
  const k=group(coast,x,0,-25-rand()*6);k.scale.y=.79; cyl(k,0x258faa,0,h*.34,0,1.37,h,4.55,8);cyl(k,0x36cd93,0,h*.79,0,1.34,.76,2.1,8);for(let j=-2;j<=2;j++)ell(k,j%2?0x19ac83:0x5ddb7b,j*.66,h*.82,.3,1.43,.65,.9)
 }
 for(let k=0;k<14;k++){
  const x=-35+rand()*70,y=3.8+rand()*11,z=-18-rand()*12;if(Math.abs(x)<10&&y>6)continue;
  for(let n=0;n<5;n++)ell(clouds,n%2?0xe5faff:0xffffff,x+1.82*(n-2),y+sin(n*.84)*1.04,z+n*.42,2.5,.93+rand()*.51,1.93,true)
 }
 for(let side of [-1,1])for(let n=0;n<4;n++){
  const x=side*(4.91+n*1.2),z=-3.7-n*1.92;
  cyl(coast,navy,x,.01,z,.39,.335);
  cyl(coast,0xfc4f49,x,.45,z,.133,.794,.32);
  cyl(coast,w,x,.54,z,.212,.213,.255);
  cyl(coast,navy,x,1.23,z,.026,.87);
  ell(coast,yellow,x,1.68,z,.086)
 }
 for(let i=0;i<3;i++){
  const pad=group(docks,(i-1)*3.45,0,i===1?.16:-.25);
  cyl(pad,navy,0,.106,0,1.65,.692,1.816,24);
  cyl(pad,silver,0,.44,0,1.507,.108,1.622,24);
  cyl(pad,dark,0,.521,0,1.386,.063,1.403,24);
  ring(pad,paint[i],0,.186,0,1.695,.071);
  for(let k=0;k<18;k++){let a=k*tau/18;box(pad,k%2?ice:yellow,sin(a)*1.64,.344,cos(a)*1.64,.356,.103,.087).rotation.y=a}
 }
 // Pier for the six waiting passengers
 box(pier,navy,0,-.086,3.423,9.33,.474,1.38);
 for(let j=-11;j<=11;j++)box(pier,j%2?0xffc479:0xf39e54,j*.405,.183,3.42,.395,.102,1.338);
 for(let a of [-1,1]){
  box(pier,ice,0,.124,3.424+a*.68,9.36,.122,.088);
  cyl(pier,navy,a*4.34,.18,3.69,.157,1.012);cyl(pier,w,a*4.34,.61,3.69,.176,.135);
  hoop(pier,0xff592d,a*3.49,.016,4.198,.349,.124);
  for(let j=0;j<4;j++)mesh(pier,new T.TorusGeometry(.35,.132,7,7,.429),w,a*3.49,.016,4.198).rotation.z=j*PI/2-.21
 }
 batch(coast);batch(clouds);batch(pier);batch(docks);
 const birds=Array.from({length:6},()=>{let g=group(scene);for(let a of [-1,1]){
  box(g,0xfffdf3,a*.197,0,0,.44,.062,.21).rotation.z=.387*a;box(g,navy,a*.468,.049,0,.197,.036,.112).rotation.z=-a*.16
 }batch(g);return g});
 const deck=group(scene);
 box(deck,navy,0,-.086,3.42,9.52,.44,1.51);box(deck,ice,0,.18,3.42,9.54,.12,1.49);
 for(let n=-10;n<=10;n++){box(deck,n%4===0?0xffc92c:0x55faff,n*.431,-.028,4.182,.34,.14,.051,true);box(deck,0x548bd0,n*.431,.241,3.4,.02,.02,1.43)}
 for(let side of [-1,1]){cyl(deck,silver,side*4.34,-.43,3.44,.44,.53,.25);ring(deck,0x44ffff,side*4.34,-.6,3.44,.32,.07,true)}
 batch(deck);
 return (t,h,away,height,launch,dance)=>{
  const ground=height<.4&&!dance;
  pier.position.z=deck.position.z=away*10;
  pier.visible=ground&&away<.995;deck.visible=!dance&&!ground&&away<.995;
  docks.visible=!dance;
  water.visible=coast.visible=clouds.visible=ground;
  for(const b of birds)b.visible=ground;
  scene.fog=ground?fog:null;
  fog.near=27;fog.far=58;
  water.position.y=-.235-9*launch;
  ocean.uniforms.night.value=0;
    ocean.uniforms.t.value=t;clouds.position.x=sin(t*.18)*1.74;clouds.position.y=h*.15;
  for(let [i,b] of birds.entries()){b.position.set(((t*1.46+i*2.83)%28)-13,5.61+1.62*sin(.4*t+1.7*i)+i*.427,-12-i*.91);b.rotation.z=.2*sin(t*3+i)}
 }
}
window.Atoll={ship,environment,paint,deep,light,ring}
})();

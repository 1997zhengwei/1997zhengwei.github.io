let lamps=[],floatCar,shades,people,fxCloud,rings=[],np,ns,nf;
function instances(geom,material,cap){
 let m=new G.InstancedMesh(geom,material,cap);m.instanceMatrix.setUsage(G.DynamicDrawUsage);m.frustumCulled=false;scene.add(m);return m
}
// Rear ranks share geometry and use one instanced draw per costume.
// Keep the faces, scarves and hats, moving limbs on the GPU instead of
// allocating a separate Three object for every body part.
let parade=[],taken=new Uint8Array(224*224),strideUniform={value:0};
function createParade(){
 const mat=new G.MeshBasicMaterial({vertexColors:true});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.paradeStep=strideUniform;
  shader.vertexShader='uniform float paradeStep; attribute float stepOffset;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float phase=paradeStep+stepOffset;
   float leg=sin(phase)*sign(position.x);
   if(position.y<4.8) {
    transformed.z+=leg*(4.8-position.y)*0.52;
    transformed.y+=max(0.,leg)*(4.8-position.y)*0.26;
   }
   if(abs(position.x)>3.65 && position.y>5.0 && position.y<10.0) {
    transformed.z-=leg*(abs(position.x)-3.6)*.86;
    transformed.y+=leg*.67;
   }
   transformed.y+=abs(cos(phase))*.84;
  `);
 };
 for(let j=0;j<8;j++){
  new Model();
  let jacket=['#16ebdf','#04a7e7',scarlet,'#20f1e2','#ffbf47','#05d4d3','#38eac3','#198fc7'][j],skin=skins[j%5];
  for(let k of [-1,1]){
   box(1.7*k,2.8,0,2.85,3.8,3.2,ink);
   box(1.7*k,1,.3,3.1,1.5,3.8,cream);
   box(k*4.95,7.9,0,3.4,2.8,3,jacket,.24*k);
   box(k*6.74,8.2,.1,1.9,2.3,2.5,skin)
  }
  box(0,7.2,0,7,6,4.6,jacket);
  box(0,9.6,0,7.4,1.25,5.2,lemon);
  box(0,13,0,7.5,6.4,6.8,skin);
  box(0,13,-2.7,7.7,5.9,1.65,hair[j%5]);
  box(0,16,0,8,2.2,7.35,j%3?jacket:hair[j%5]);
  if(j%3===1)box(0,17.65,0,3,1.6,3,cream);
  if(j%3===2)box(0,15.47,2.8,8.55,.89,3.2,cream);
  for(let k of [-1,1])box(k*1.6,13.25,3.49,.91,1.5,.35,ink);
  box(0,11.77,3.5,1.86,.6,.28,plum);
  let model=batch.bake(group());scene.remove(model.parent);
  model.geometry.setAttribute("stepOffset",new G.InstancedBufferAttribute(new Float32Array(ceil(CROWD_LIMIT/8)),1));
  parade.push(instances(model.geometry,mat,ceil(CROWD_LIMIT/8)))
 }
}
function marcher(i,x,z,yaw){
 let m=parade[i%8],k=.95-.1*me.density,idx=m.count++;
 let matrix=transform(x,.45,z,k,k,k,0,yaw);
 m.setMatrixAt(idx,matrix);
 m.geometry.attributes.stepOffset.array[idx]=i*1.712%T;
 shadeUnder(x,z,k*10)
}
function createActors(){
 createParade();
 people=instances(cube,new G.MeshLambertMaterial(),27200);
 shades=instances(flat,new G.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),CROWD_LIMIT+1000);
 fxCloud=instances(cube,new G.MeshBasicMaterial(),430);
 floatCar=group();let g=floatCar;
 new Model();
 // Candy lacquer, brass running boards, four tyres and a pair of stacked subs.
 box(0,5,0,27,5,34,ink);box(0,8,0,30,7,34,scarlet);box(0,11,-2,31,2,31,honey);
 box(0,14,-2,28,5,28,'#e41531');box(0,16.2,-2,29,1,29,honey);
 box(0,12,14,30,5,8,scarlet);box(0,14,15,29,2,7,'#ff5343');
 box(0,6,18,32,2.2,2,plum);lit(0,6.7,19.2,30,.55,.5,lemon);
 box(0,10.5,18,14,5,1,ink);
 for(let i=-3;i<=3;i++)lit(i*1.8,10.6,19,1,1.3+2*abs(cos(i*4)),.5,i%2?honey:mint);
 for(let k of [-1,1]){
  for(let z of [-10,10]){
   batch.add(cyl,k*14.7,4.2,z,4.25,3.4,4.25,ink,0,0,PI/2);
   batch.add(cyl,k*16.5,4.2,z,2.7,1,2.7,honey,0,0,PI/2)
  }
  lit(k*15.2,8,-1,.8,1,28,honey);
  box(k*11,10.6,18,6.4,4.5,2,'#c13927');lit(k*11,11,19.2,5,2.8,.65,lemon);
  shine(g,k*11,11,20,13,'#ffac2e');pool(g,k*10,20,32,'#ff7026');
  box(k*13,21,-8,11,24,11,plum);box(k*13,33,-8,11,1,11,honey);
  speaker(k*13,21,-5,4.2);shine(g,k*13,21,.4,13,'#ff3c45');shine(g,k*13,42,-11,14,'#ffaf21');speaker(k*13,29.2,-5,3);
  box(k*13,30,-13,1,27,1,honey);pent(k*13,42,-13,4,honey);
  for(let i=0;i<3;i++){lit(k*18.75,21+i*3,-8,.6,1.2,8,i===1?honey:rose)}
  for(let z of [-1,1])lantern(k*15,14,z*6,2.35);
  disk(k*5,16.8,8,4,.6,ink);disk(k*5,17.2,8,2,.5,mint);disk(k*5,17.54,8,.72,.24,lemon);
  // Twin brass trims and tiny reflector strips along the sound cabinets.
  for(let edge of [-1,1]){
   lit(k*13+edge*5.2,24,-2.22,.38,18,.32,honey);
   lit(k*13,33.57,-8+edge*4,9,.26,.35,lemon)
  }
  for(let j=-2;j<=2;j++)lit(k*13,33.65,-8+j*1.22,6.8,.25,.47,ink);
  lit(k*11,8.46,19.05,3.2,.46,.42,honey);
  for(let z of [-10,10])batch.add(cyl,k*17.12,4.2,z,1.36,.36,1.36,scarlet,0,0,PI/2)

 }
 box(0,13,-17,29,8,3,scarlet);box(0,14,-18.6,30,1,1,honey);
 for(let i=-6;i<=6;i++)lit(2*i,9,-18.82,1.3,3.7+sin(i)*2,1,i%2?rose:honey);
 pent(0,14.3,19.4,3.1,lemon);
 batch.bake(g);
 for(let tier=0;tier<3;tier++){
  let rig=group(g);lamps.push(rig);new Model();
  for(let k of [-1,1]){
   if(tier===0){
    for(let m=-3;m<=3;m++){
     let f=m%2===0?lemon:mint;
     lit(k*15.65,9,m*4,1.6,2.4,2.5,f);lit(m*4,8.2,k*18.25,2.55,1.2,1.3,f)
    }
    shine(rig,16*k,8,0,17,mint)
   }
   if(tier===1){
    for(let i=0;i<3;i++){
     let x=k*(20+i*2),y=21+4*i;
     box(x,y,-9,7+i*3,3.4,4,honey,k*.45);
     lit(x,y+.5,-9,7+i*3,1.35,4.1,lemon,k*.45)
    }
    shine(rig,k*23,29,-6,15,honey)
   }
   if(tier===2){
    box(k*17,14,-16,1,24,1,honey);
    pent(k*17,29,-17,5.2,honey);pent(k*17,29,-15,3.3,lemon);
    shine(rig,k*17,29,-13,19,honey);
    for(let i=0;i<3;i++)lit(i*6*k,15,-18.6,4.6,3,1,lemon)
   }
  }batch.bake(rig)
 }
 plate(g,shadowTex,0,.29,0,59,61,true);
 for(let i=0;i<7;i++){let a=teams[i]||me;let group3=group(),r=ring3(group3,1,.026,a.f,1.68),b=ring3(group3,1,.09,a.f,1.63),s=ring3(group3,1,.019,lemon,1.5);
  rings.push({group3,r,b,s});b.material.opacity=.17;
 }
}
function shadeUnder(x,z,r){
 shades.setMatrixAt(ns++,transform(x,.37,z,r*1.6,r*1.18,1,-PI/2))
}
let ax,ay,az,ac,as,scaleA;
function part(x,y,z,w,h,d,f,angle=0,tilt=0){
 people.setMatrixAt(np,transform(ax+x*ac+z*as,ay+y*scaleA,az+z*ac-x*as,w*scaleA,h*scaleA,d*scaleA,tilt,angleA,angle));
 people.setColorAt(np++,color3(f))
}
let angleA;
const coats=['#ff2953','#02cbbf','#ff8f10','#873bf6','#ff5e93','#397af6','#ff4624','#f0bc2b'],skins=['#ffcc82','#ffbc85','#ffdf9d','#ed986b','#ffe1a9'],hair=['#311a34','#592643','#411a30','#632e26','#211836'];
function dancer(x,z,i,f,k,yaw,run=false,dj=false,base=0){
 let v=sin(time*(run?14:8)+i*1.71),t=cos(time*7+i),skin=skins[i%5],cap=hair[i%5],accent=i%2?lemon:'#fff1dd',pants=i%3?ink:'#312a70';
 ax=x;az=z;ay=base+k*abs(v)*(run?1:.71);angleA=yaw;as=k*sin(yaw);ac=k*cos(yaw);scaleA=k;
 if(!dj)shadeUnder(x,z,k*11.2);
 let detail=dj||intro<1||ending>.1||k>1.21||run;
 // A distinct dark hem and bright scarf separate adjacent rows against the road.

 // Boots and trouser legs swing in opposite phases.
 for(let s of [-1,1]){
  let l=run?s*v:.17*t;
  part(1.7*s,2.5,l,2.87,4.1,3,pants,0,l*.6);
  part(1.7*s,1+max(0,s*v)*(run?1.6:.5),l*2+.45,3.05,1.46,4.1,accent);
 }
 part(0,7,0,7,6.6,4.6,f);
 if(run&&!dj){
  part(0,7,-2.42,2.55,2.55,.49,i%2?lemon:cream,.785);
  part(0,7,-2.73,1.24,1.24,.24,plum,.785)
 }
 part(0,9.7,0,7.6,1.2,5.2,dj?honey:accent);
 if(detail){part(-1.1,7.5,2.5,1.25,3,.65,dj?honey:accent);part(0,4.8,0,7.24,.87,4.88,plum)}
 for(let s of [-1,1]){
  let a=(dj?.85:run?.04:.64)+s*v*(run?.44:.72),u=cos(a),h=sin(a);
  part(s*(3.5+1.65*u),8+h*1.7,0,4.2,2.55,3.25,f,s*a);
  part(s*(3.5+3.4*u),8.15+h*3.7,.7,2.35,2.48,2.7,skin,s*a);
  if(detail&&i%3===0&&s===1&&!dj)part(s*(3.5+3.4*u),10.2+h*3.7,.7,.8,4,.9,mint)
 }
 part(0,13,.08,7.55,6.6,6.8,skin);
 part(0,16.15,-.35,8,2.1,7.14,cap);
 part(0,13,-2.84,7.8,5.4,1.6,cap);
 for(let s of [-1,1]){
  part(s*1.63,13.3,3.55,.8,1.32,.35,'#301532');
  if(detail){part(s*2.49,12.4,3.58,1.1,.59,.25,'#ff795c');part(s*3.6,14.98,1.8,.95,2.42,3.3,cap)}
 }
 part(0,11.88,3.53,1.74,.55,.27,'#722039');
 if(detail)for(let s of [-1,1])part(s*.95,12.15,3.54,.39,.48,.28,'#722039');
 if(dj){
  for(let j=0;j<3;j++){part(.42,5.96+j*1.24,2.5,2.1,.33,.21,honey);part(1.54,5.96+j*1.24,2.51,.38,.45,.34,lemon)}
  part(0,9.9,0,7.78,1.32,5.7,'#ffd053');part(1.67,8.6,2.81,1.65,2.88,.44,honey,.2);
  for(let k of [-1,1]){part(k*1.8,13.65,3.79,.32,.36,.21,cream);part(k*1.65,14.55,3.53,1.3,.27,.18,cap,.12*k)}
  part(2.65,11.65,3.77,2.4,.33,.33,ink,.23);part(1.7,11.48,3.84,.87,.82,.67,ink);
  part(0,16.7,0,8.4,1.8,7.45,scarlet);part(0,16.26,3.37,8,1,2.06,scarlet);
  part(0,17.65,-.1,7.34,1.2,5.6,honey);
  for(let s of [-1,0,1]){part(s*3.1,18.4,1,1.83,s?2.3:3.34,2.2,honey,s*-.25);part(s*3.37,s?19.56:20.2,1,1.2,1.2,1.2,lemon)}
  for(let s of [-1,1]){part(s*4.06,14,0,1.8,4.1,4.8,ink);part(s*4.94,14,0,.9,3,3.4,mint)}
 }else if(i%3===0){
  part(0,16.5,0,8.6,1.95,7.7,f);part(0,17.8,0,6.7,1.7,6.3,f);part(0,19.1,0,2.3,2,2.3,accent)
 }else if(i%3===1){
  part(0,16.76,0,8.3,1.46,7.6,accent);part(0,17.58,0,6.9,.72,6.4,f);part(0,16.5,3.3,8.4,.91,2.3,f)
 }else{part(-1.46,15.4,3.4,3.45,1.78,1.1,cap,.23);if(detail)for(let s of [-1,1])part(4*s,16,-.8,2.55,2.85,3.1,f,.23)}
}
function actors(){
 np=ns=nf=0;
 for(let m of parade)m.count=0;
 taken.fill(0);strideUniform.value=time*14;
 lamps.forEach((g,i)=>{g.visible=me.n>=[100,250,quota][i];g.position.y=i===1?sin(time*9):0});
 let t=intro*(1-ending),x=mix(me.x,0,ending),z=mix(me.y,118,ending),a=turn*t;
 floatCar.position.set(x,.84+(started?(1-beat)**2*1.1:abs(sin(time*7))*.52),z);floatCar.rotation.y=a+.23*cos(time*.4)*(1-t);floatCar.rotation.z=.019*sin(time*7);
 let djSize=1.4-.12*t;dancer(x,z,0,scarlet,djSize,a+.17*cos(time*.4)*(1-t),true,true,16.6);
 for(let p of fans){
  if(ending>.65||abs(p.x-lookX)>335||p.y-lookZ>314)continue;
  let v=project(p.x,10,p.y);
  if((abs(p.x-me.x)<24&&abs(p.y-me.y)<26)||!v.ok||v.x< -40||v.x>440||v.y< -40||v.y>H+40)continue;
  if(!started&&(p.i<300||p.i>=400)&&abs(p.x)<62&&p.y>34)continue;
    if(intro<1&&(p.i<300||p.i>=400)&&abs(p.x)<50&&p.y>70)continue;
  dancer(p.x,p.y,p.i,coats[p.i%8],p.n===4?1.25:p.i>=300&&p.i<400?1:.93,-.44*clamp((p.x-me.x)/30,-1,1)+.31*sin(p.i+time*.82))
 }
 rings.forEach((o,i)=>o.group3.visible=i<teams.length);
 teams.forEach((team,j)=>{
  let {group3,r,b,s}=rings[j],rr=radius(team.n)+(j?rivalReach(team):12+save.up[0]*5);
  r.material.color.set(team.f);b.material.color.set(team.f);group3.position.set(team.x,0,team.y);group3.visible=t>.1;
  group3.scale.set(rr,1,rr);r.material.opacity=.9*t;b.material.opacity=.16*t;
  s.scale.setScalar(.77+.22*((time*1.54)%1));s.material.opacity=j?(team.dash||team.charge||team.windup||team.cut?.88:0):t*(join+.34);if(!j){r.material.color.set(boost?mint:encore?gold:team.f);s.scale.setScalar(.77+.22*((elapsed*2.2)%1))}
  if(j&&(ending>.1||abs(team.x-lookX)>390||abs(team.y-lookZ)>585))return;
  let people3=team.squad;
  for(let i=0;i<people3.length;i++){
   let dancer3=people3[i],xx=dancer3.x,zz=dancer3.y,yaw=dancer3.a;
   if(celebrate&&!j&&ending>.49){
    if(i>=150)continue;
    xx=(i%15-7)*14+sin(i+time*2)*1.6;zz=82-floor(i/15)*14+sin(i*2)*2.8;yaw=0
   }
   if(abs(xx-lookX)>690||abs(zz-lookZ)>900)continue;
   let v=project(xx,10,zz);if(v.x< -32||v.x>432||v.y< -32||v.y>H+32)continue;
   if(team.boss&&hypot(xx-team.x,zz-team.y)<19)continue;
   if(!celebrate&&abs(xx-me.x)<24&&abs(zz-me.y)<26)continue;
   if(!j&&!celebrate){
    const cell=(floor((xx+768)/7)+floor((zz+768)/7)*224);
    if(taken[cell])continue;
    taken[cell]=1;
    if(i>=150){marcher(i,xx,zz,yaw);continue}
   }
   dancer(xx,zz,i,j?team.f:i%5===0?scarlet:i%4===1?'#0aa7d5':i%7===0?honey:'#00efd6',1.02,yaw,!j&&down)
  }
 });
 if(celebrate>.8){
  for(let k of [-1,1])for(let i=0;i<100;i++){
   let d=(celebrate*1.18+i*.613)%1,y=7+(66+26*cos(i*4))*d*(2-d),x=k*(41+sin(i*7)*d*14+7*d);
   fxCloud.setMatrixAt(nf,transform(x,y,72+cos(i*35)*10*d,.59,3.1*(1-d)+.43,.56,0,0,k*d*sin(i*7)*-.5));
   fxCloud.setColorAt(nf++,color3(i%2?lemon:honey))
  }
 }
 let count=celebrate?225:snowing?310:started?114:170;
 for(let i=0;i<count;i++){
  let f=(time*.29+i*.382)%1,angle=i*6.3+time,w=started&&!celebrate?440:195,
  xx=lookX+w*sin(i*77.1)+6*sin(angle),zz=lookZ+w*.67*cos(35.4*i),yy=114*(1-f);
  if(abs(xx-x)<26&&zz>z-25)continue;
  fxCloud.setMatrixAt(nf,transform(xx,yy,zz,.86,2.4,.38,angle,angle*3,i+time*2));fxCloud.setColorAt(nf++,color3(snowing&&!celebrate?cream:i%3?inks[i%6]:gig.color))
 }
 if(!celebrate&&me.n>=quota){
  for(let i=0;i<68;i++){
   let q=i*2.4+time*2.9,r=28+sin(i*3.4+time*4)*5,h=(time*1.51+i*.931)%1;
   fxCloud.setMatrixAt(nf,transform(x+cos(q)*r,1+h*30,z+sin(q)*r,.85,2.7-h*2,.85,time,0,i));
   fxCloud.setColorAt(nf++,color3(i%2?honey:lemon))
  }
 }
 for(let m of parade){
  m.visible=!!m.count;
  if(m.count){m.geometry.attributes.stepOffset.needsUpdate=true;m.instanceMatrix.updateRange.offset=0;m.instanceMatrix.updateRange.count=m.count*16;m.instanceMatrix.needsUpdate=true}
 }
 for(let [m,n] of [[people,np],[shades,ns],[fxCloud,nf]]){m.count=n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
}
// SkyLeague — the 8 characters. hero(i) / ally(i) / crystalGeometry() / group() / box() below are
// copied VERBATIM from the original play.js (the user asked: 不要动人物形象). Only the wrappers differ:
// the boxes are baked to one instanced mesh per group with a toy material + an ink outline hull,
// and stack() builds the tall wobbling brick tower on the back.
import * as THREE from 'three';
const T = THREE;
export const colors = [0x006aff, 0xff1934, 0xffc000, 0x3bca31, 0xa543fa, 0xff6310, 0xff56c4, 0x00c7b1];
const ink = 0x192c55,
  ice = 0xeaffff;
const cube = new T.BoxGeometry(),
  materials = {};
export let scene = new T.Group(); // holder: every character root is created inside it
export const MAXSTACK = 40;
function group(parent=scene){let g=new T.Group;parent.add(g);return g}
function box(parent,c,x,y,z,w,h,d,r=0){
 let a=new T.Mesh(cube,materials[c]??=new T.MeshLambertMaterial({color:c}))
 a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.z=r;parent.add(a);return a}
function crystalGeometry(id,small=false){
 const pos=[],rgb=[],base=new T.Color(colors[id]),white=new T.Color(0xffffff)
 function tint(k){return k<1?base.clone().multiplyScalar(k):base.clone().lerp(white,k-1)}
 function tri(a,b,c,u,v=u,w=u){
  pos.push(...a,...b,...c);rgb.push(...u.toArray(),...v.toArray(),...w.toArray())
 }
 function ring(w,d,r,y){
  let list=[]
  for(let i=0;i<4;i++)for(let j=0;j<=(small?1:3);j++){
   let a=(i+j/(small?1:3))*Math.PI/2
   list.push([(i===0||i===3?w-r:r-w)+r*Math.cos(a),y,(i<2?d-r:r-d)+r*Math.sin(a)])}
  return list
 }
 let last
 function layer(w,d,r,y,k,k2=k){
  let row=ring(w,d,r,y)
  if(last)row.forEach((a,i)=>{
   let j=(i+1)%row.length,u=tint(k),v=tint(k2)
   tri(last[i],a,row[j],u,v,v);tri(last[i],row[j],last[j],u,v,u)
  })
  last=row
 }
 if(small){
 layer(.62,.39,.11,0,.25)
 layer(.71,.46,.12,.105,.25,.42)
 layer(.71,.46,.12,.47,.69,1.13)
 layer(.62,.39,.1,.55,1.35,1.1)
 }else{
 layer(.61,.38,.1,0,.22)
 layer(.7,.465,.14,.09,.18,.48)
 layer(.7,.465,.14,.16,.5,.64)
 layer(.68,.45,.14,.19,1.57)
 layer(.7,.465,.14,.22,.52)
 layer(.7,.465,.14,.45,.65,1.15)
 layer(.62,.385,.11,.55,1.61,1.16)
 layer(.55,.315,.09,.55,1.1)
 layer(.52,.29,.08,.525,.47)
 }
 last.forEach((a,i)=>tri(a,[0,small?.55:.525,0],last[(i+1)%last.length],tint(.91),tint(1.14),tint(.91)))
 const bolt=[[.065,-.266],[-.23,.036],[-.038,.036],[-.114,.27],[.24,-.063],[.045,-.063]]
 for(let i=0;i<6;i++)tri([0,.565,0],[bolt[i][0],.565,bolt[i][1]],[bolt[(i+1)%6][0],.565,bolt[(i+1)%6][1]],white)
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals()
 return geo
}

export { crystalGeometry };
colors.push(0xb9c6d8); // index 8 = grey bricks (anyone can take)
export const gemGeo = colors.map((_, i) => crystalGeometry(i));
colors.pop();
export const stackGeo = colors.map((_, i) => crystalGeometry(i, true));
export const gemMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.32, metalness: 0.05 });
// the tower on the back: an instanced column of small bricks; main.mjs bends it every frame
function stack(body, id) {
  const rack = new T.InstancedMesh(stackGeo[id], gemMat, MAXSTACK);
  rack.count = 0;
  rack.frustumCulled = false;
  rack.castShadow = true;
  body.add(rack);
  return rack;
}

function hero(i){
 const root=group(),body=group(root),head=group(body),back=group(body),legs=[],arms=[],pack=[],wings=[]
 const blue=0x14429b,red=0xe21932,gold=0xffc33c,white=0xffffff,dark=0x131c34,skin=0xffb682,green=0x56c539,hair=0x19221f
 const cap=i===0,iron=i===1,thor=i===2,hulk=i===3
 const base=[blue,red,dark,green][i],shoe=[red,red,0x513128,green][i]
 const P=(...v)=>box(body,...v),H=(...v)=>box(head,...v)
 function disc(g,color,x,y,z,r){
 let obj=new T.Mesh(new T.CircleGeometry(r,32),new T.MeshBasicMaterial({color,side:T.DoubleSide}))
 g.add(obj);obj.position.set(x,y,z);return obj}
 function star(g,x,y,z,r){
 let s=new T.Shape()
 for(let j=0;j<10;j++){let t=j*Math.PI/5,k=r*(j%2?.45:1)
 s[j?'lineTo':'moveTo'](k*Math.sin(t),k*Math.cos(t))}
 let m=new T.Mesh(new T.ShapeGeometry(s),new T.MeshBasicMaterial({color:white,side:T.DoubleSide}));m.position.set(x,y,z);g.add(m)}
 P(base,0,1.17,0,hulk?1.43:1.13,1.13,.7)
 P(hulk?0x702d9a:dark,0,.79,0,hulk?1.39:1.18,.21,.74)
 head.position.y=2.32
 H(hulk?green:thor?skin:base,0,0,0,1.27,1.16,1.07)
 if(cap){
 H(skin,0,-.35,.5,1,.45,.13)
 H(dark,0,-.36,.59,.29,.056,.05)
 H(white,0,.335,.565,.27,.075,.04)
 star(body,0,1.45,.388,.34)
 for(let n=-2;n<=2;n++)P(n%2?white:red,n*.22,1.01,.365,.22,.29,.065)
 let shield=group(body);shield.position.set(.88,1.09,.79);shield.rotation.x=-.38
 ;[red,white,red,blue].forEach((k,j)=>disc(shield,k,0,0,.012*j,.78-j*.148))
 star(shield,0,0,.06,.33)
 star(body,0,1.45,-.36,.32)
 }else if(iron){
 H(gold,0,.09,.55,1.09,.98,.12)
 H(red,0,.48,.61,.49,.27,.06)
 H(gold,0,-.41,.55,.75,.23,.1)
 H(0x68111c,0,-.29,.63,.5,.065,.05)
 disc(body,0x1e70ff,0,1.36,.394,.262);disc(body,0xafffff,0,1.36,.41,.211);disc(body,white,0,1.36,.42,.15)
 }else if(thor){
 H(0x7b3d22,0,-.39,.53,1.23,.36,.12)
 H(skin,0,-.26,.61,.56,.19,.06)
 H(0xc62322,.397,.04,.55,.102,1.08,.06,.085)
 H(0xdf9739,0,.54,0,1.31,.29,1.12)
 for(let j=-2;j<=2;j++)H(j%2?0xfbc044:0xe39c36,j*.23,.68,.1,.28,.29,.97,.22)
 H(dark,0,-.285,.66,.32,.05,.04)
 P(0x67422b,0,1.23,.39,.17,1.22,.05,-.69)
 back.position.set(0,1.71,-.4)
 for(let s of [-1,1]){
 box(back,red,.49*s,-.84,0,1.32,1.94,.14,.24*s)
 box(back,0xb00629,.95*s,-.89,.09,.18,1.8,.14,.24*s)}
 }else{
 H(hair,0,.48,0,1.4,.41,1.18)
 for(let j=-2;j<=2;j++)H(hair,.245*j,.4,.55,.28,j%2?.32:.22,.16,j*.14)
 H(0x352331,0,-.32,.55,.72,.32,.08)
 H(white,0,-.24,.6,.6,.108,.04)
 H(white,0,-.42,.6,.46,.06,.04)
 }
 for(let s of [-1,1]){
 if(!iron){
 H(white,s*.285,-.035,.57,.29,.183,.048,.12*s)
 H(dark,s*.26,-.035,.602,.115,.181,.02)
 if(!cap)H(thor?0x773c22:hair,.3*s,.091,.62,.42,.11,.065,s*.31)
 }
 if(cap){
 H(white,s*.087,.37,.57,.078,.365,.05,s*.34)
 H(white,s*.68,.12,0,.145,.37,.36,-s*.46)
 }else if(iron){
 H(0x591526,.296*s,.055,.628,.47,.175,.06,.2*s)
 H(0xc6ffff,.296*s,.055,.668,.41,.103,.03,.2*s)
 H(gold,.65*s,-.03,0,.1,.47,.49)
 P(gold,.41*s,1.57,.37,.43,.126,.08,s*.53)
 P(gold,.42*s,1.07,.37,.31,.1,.08,s*.38)
 }else if(thor){
 disc(body,gold,s*.409,1.54,.46,.159);disc(body,0xb3bdcb,s*.35,1.02,.44,.114)
 H(0x824626,s*.563,-.25,.53,.14,.48,.11)
 }else{
 P(0x76dc46,s*.37,1.43,.34,.715,.54,.34,s*.06)
 P(0x63ce3c,s*.24,1.04,.35,.445,.22,.18)
 }
 let arm=group(body);arms.push(arm);arm.position.set(s*(hulk?.98:.79),1.57,0)
 box(arm,thor?skin:base,0,-.42,0,hulk?.72:.47,1,.56)
 box(arm,thor?(s===1?blue:skin):base,0,-.06,0,hulk?.84:.61,.48,.74)
 box(arm,[white,gold,0x473e43,green][i],0,-.48,0,hulk?.68:.52,.38,.6)
 box(arm,[red,red,dark,green][i],0,-.86,.12,hulk?.81:.55,hulk?.64:.45,hulk?.8:.64)
 if(iron)disc(arm,ice,0,-.86,.45,.118)
 if(hulk)for(let j=-1;j<2;j++)box(arm,0x72da40,.21*j,-.9,.524,.185,.3,.076)
 if(thor&&s<0){
 let relic=group(arm);relic.position.set(-.26,-.83,.5);relic.rotation.z=.55
 box(relic,0x693828,0,.18,0,.14,1.07,.14)
 box(relic,0xb4c9dc,0,.76,0,.89,.55,.48)
 box(relic,ice,0,.94,.25,.81,.09,.05)}
 let leg=group(body);legs.push(leg);leg.position.set(s*(hulk?.36:.29),.77,0);leg.rotation.z=s*.12
 box(leg,hulk?0x6f3194:iron?gold:base,0,-.28,0,hulk?.65:.47,.65,.55)
 box(leg,shoe,0,-.59,.075,hulk?.66:.52,.35,.71)
 }
 const rack=stack(body,i)
 let sh=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:0x20336b,transparent:true,opacity:.22}))
 root.add(sh);sh.rotation.x=-Math.PI/2;sh.position.y=.042;sh.scale.set(1.22,.75,1)
 return {root,body,arms,legs,pack:rack,back,wings,head}}


function ally(i){
 const root=group(),body=group(root),head=group(body),back=group(body),legs=[],arms=[],pack=[],wings=[]
 const c=colors[i+4],a=[ice,0xffdf55,0xffef9c,0xafff42][i],d=[0x460598,0xb32b12,0xa3197a,0x035f61][i],black=0x101831
 const P=(...v)=>box(body,...v),H=(...v)=>box(head,...v),heavy=i===2
 P(black,0,1.11,0,1.01,1.04,.62)
 P(c,0,1.42,0,1.22,.56,.72)
 P(d,0,.88,0,1.08,.23,.68)
 P(a,0,.91,.36,.32,.19,.11)
 P(black,0,1.41,.41,.43,.43,.11,.785)
 P(a,0,1.41,.49,.25,.25,.07,.785)
 head.position.y=2.26;head.rotation.x=-.34
 H(d,0,0,0,1.22,1.08,1.04)
 H(c,0,.32,0,1.28,.51,1.08)
 H([0x285596,0xb66849,0x57322a,0xefac89][i],0,-.2,.45,1.03,.55,.24)
 H(black,0,.015,.55,1.17,.42,.15)
 H(a,0,.26,.57,.21,.21,.12,.785)
 if(i===0){
 H(ice,0,.45,-.03,.19,.32,1.15)
 H(0xffba24,0,-.21,.65,.24,.24,.19,.785)
 }else if(i===1){
 for(let j=-2;j<=2;j++){
 let h=1.02-Math.abs(j)*.21
 H(j===0?0xffdc22:0xff6512,j*.233,.51+h*.25,-.1,.27,h,.62,-j*.16).rotation.x=-.44
 H(0xffaf15,j*.225,.49,.32,.24,h*.64,.3,-j*.12)}
 H(black,0,-.34,.58,.3,.055,.05,.09)
 }else if(heavy){
 H(black,0,.45,0,1.34,.28,1.12)
 H(c,0,.58,-.08,.71,.28,.97)
 H(a,0,.72,-.08,.24,.04,.85)
 H(c,0,-.4,.55,.85,.25,.22)
 for(let j=-1;j<2;j++)H(black,j*.18,-.4,.67,.09,.16,.05)
 }else{
 H(d,0,.49,-.13,1.34,.41,.97);H(0x2e893b,0,.78,-.08,.18,.56,.75)
 H(a,0,.57,.44,.39,.39,.14,.785)
 H(ice,0,.57,.53,.18,.18,.08,.785)
 H(0x144933,0,-.34,.58,.23,.065,.04)
 }
 back.position.set(0,1.63,-.36)
 for(let s of [-1,1]){
 H(i===2?0xffe060:ice,s*.287,.025,.645,.38,.145,.06,.24*s)
 H(c,s*.578,-.195,.49,.17,.48,.23,.14*s)
 P(a,s*.39,1.51,.38,.52,.11,.08,s*.46)
 let wing=group(back);wings.push(wing);wing.position.x=s*.46
 if(!i){
 H(ice,s*.69,.28,0,.18,.72,.38,-s*.62)
 H(0x116ece,s*.62,.06,.1,.21,.43,.46)
 for(let j=0;j<3;j++){
 let v=box(wing,[ice,0x0376de,c][j],s*(.62-j*.1),.5-j*.34,-.35,1.48-j*.18,.29,.18,s*.61);v.rotation.y=.35*s}
 }else if(i===1){
 box(wing,d,0,-.6,0,.92,1.5,.12,s*.17)
 box(wing,c,s*.45,-.75,-.08,1.04,2.1,.1,s*.53)
 box(wing,a,s*.89,-.78,-.14,.12,2.02,.1,s*.53)
 }else if(heavy){
 H(c,s*.68,-.04,0,.24,.66,.69)
 box(wing,d,s*.34,.06,0,.95,.77,.73,s*.3)
 box(wing,a,s*.47,.35,0,.8,.17,.68,s*.3)
 }else{
 H(d,s*.64,-.24,-.12,.28,1.44,.84,-s*.13)
 H(a,s*.62,.56,-.12,.19,.75,.38,-s*.4)
 for(let j=0;j<3;j++){
 let q=box(wing,j===1?ice:a,s*(.76+.18*Math.sin(j*1.6)),.56-j*.53,0,.33,.33,.33,.785);q.rotation.y=.6}
 }
 let arm=group(body);arms.push(arm);arm.position.set(s*(heavy?.91:.79),1.57,0)
 arm.rotation.z=s*(heavy?.23:.34)
 box(arm,black,0,-.46,0,.42,.98,.51)
 box(arm,c,0,-.04,0,heavy?.84:.56,heavy?.56:.39,.75)
 box(arm,a,0,-.19,0,heavy?.86:.58,.11,.77)
 box(arm,d,0,-.74,.06,heavy?.8:.52,.56,.61)
 box(arm,c,0,-.78,.15,heavy?.83:.54,.42,.64)
 box(arm,a,0,-.69,.48,.32,.12,.04)
 let leg=group(body);legs.push(leg);leg.position.set(s*.285,.77,0);leg.rotation.z=s*.1
 box(leg,black,0,-.31,0,.46,.71,.53);box(leg,c,0,-.59,.075,.52,.35,.71)
 box(leg,d,0,-.72,.08,.53,.12,.73)
 }
 const rack=stack(body,i+4)
 let sh=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:0x20336b,transparent:true,opacity:.22}))
 root.add(sh);sh.rotation.x=-Math.PI/2;sh.position.y=.042;sh.scale.set(1.22,.75,1)
 return {root,body,arms,legs,pack:rack,back,wings,head}}




// ── wrappers for the new engine ──
const toy = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0.02 });
export const inkMat = new T.MeshBasicMaterial({ color: 0x18203a, side: T.BackSide });
inkMat.onBeforeCompile = (sh) => {
  sh.vertexShader =
    'uniform float uW;\n' +
    sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      transformed += sign(position) * uW / max(isc, vec3(0.001));
      #endif`,
    );
  sh.uniforms.uW = { value: 0.05 };
};
function bake(g) {
  const mesh = new T.InstancedMesh(cube, toy, g.children.length);
  g.children.forEach((o, i) => {
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, o.material.color);
  });
  g.clear();
  g.add(mesh);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const line = new T.InstancedMesh(cube, inkMat, mesh.count);
  line.instanceMatrix = mesh.instanceMatrix;
  line.frustumCulled = false;
  g.add(line);
}
function combineBoxes(g) {
  const boxes = g.children.filter((a) => a.geometry === cube && !a.isInstancedMesh);
  if (!boxes.length) return;
  const batch = group(g);
  for (const o of boxes) batch.add(o);
  bake(batch);
}
// build all 8 (same order as the original cast)
export function makeCast() {
  scene = new T.Group();
  const cast = colors.map((_, i) => (i < 4 ? hero(i) : ally(i - 4)));
  for (const a of cast) [a.head, a.body, a.back, ...a.legs, ...a.arms, ...a.wings].forEach(combineBoxes);
  cast.forEach((a) => {
    a.root.traverse((o) => {
      if (o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.side === T.DoubleSide && !o.material.transparent) o.castShadow = false;
    });
  });
  return { holder: scene, cast };
}

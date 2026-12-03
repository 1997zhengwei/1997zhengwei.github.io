export const shops = [
  {id:'noodle', name:'阿福面馆', sign:'福', item:'牛肉面', x:0,z:40, color:'#e85c38', badge:'面'},
  {id:'tea', name:'柠檬茶铺', sign:'茶', item:'柠檬茶', x:2,z:17, color:'#b99123', badge:'茶'},
  {id:'pizza', name:'港口披萨', sign:'P', item:'芝士披萨', x:52,z:-20, color:'#df5543', badge:'披'},
  {id:'rice', name:'集市饭堂', sign:'饭', item:'招牌盖饭', x:-52,z:-19, color:'#238e79', badge:'饭'},
  {id:'bread', name:'海风烘焙', sign:'麦', item:'海盐可颂', x:24,z:52, color:'#bd7734', badge:'麦'}
];
export const stops = [
  {id:'clock',name:'钟楼广场',x:-22,z:0},
  {id:'ferry',name:'轮渡站',x:52,z:1},
  {id:'light',name:'红灯塔',x:52,z:-53},
  {id:'market',name:'鱼市北门',x:-51,z:-50},
  {id:'cinema',name:'露天影院',x:-52,z:47},
  {id:'beach',name:'海水浴场',x:42,z:52}
];
export const hotspots=[['ferry','light'],['market','clock'],['beach','cinema']];
export const districts=['东港','老街','南湾'];
export const spot=id=>[...shops,...stops].find(p=>p.id===id);
export const roads=[-52,0,52];
export const bound=61;
export const water={x0:10,x1:44,z0:-43,z1:-11};
export const routes = [
  {id:'roof',label:'屋顶近路',x:-5,z:35,ex:-23,ez:2.5,width:6.1,top:3.9,run:8,flat:22},
  {id:'pier',label:'码头跳台',x:4,z:-7,ex:46,ez:-43,width:7,top:2.6,run:14,flat:4},
  {id:'arcade',label:'穿行集市',x:-5,z:-5,ex:-48,ez:-48,width:6.6}
];
for(const r of routes){
  r.len=Math.hypot(r.ex-r.x,r.ez-r.z);r.dx=(r.ex-r.x)/r.len;r.dz=(r.ez-r.z)/r.len;
}
export function local(r,x,z){return {t:(x-r.x)*r.dx+(z-r.z)*r.dz,n:(x-r.x)*-r.dz+(z-r.z)*r.dx}}
export function along(r,t,n=0){return {x:r.x+r.dx*t-r.dz*n,z:r.z+r.dz*t+r.dx*n}}
export function wet(x,z){return x>water.x0&&x<water.x1&&z>water.z0&&z<water.z1}
export function allowedPier(x,z){
  const {t,n}=local(routes[1],x,z);
  return Math.abs(n)<5.6 && t>=0 && t<=routes[1].len;
}
export function floorAt(x,z){
  for(const r of routes.slice(0,2)){
    const {t,n}=local(r,x,z);
    if(t<0||t>r.len||Math.abs(n)>r.width/2)continue;
    if(r.id==='roof'&&t>20.5&&t<26)return 0;
    if(t<=r.run)return t/r.run*r.top;
    if(t<=r.run+r.flat)return r.top;
    if(r.id==='roof')return r.top*Math.max(0,(r.len-t)/(r.len-r.run-r.flat));
    if(t>30)return Math.min(1,(r.len-t)/5)*0.65;
  }
  return 0;
}
// The building footprints drive both the 3D facades and the rideable space.
export const blocks=[];
function block(x,z,w,d,h,face=0,style='house',sign=''){
 blocks.push({x,z,w,d,h,face,style,sign});
}
block(-17,43,12,8,5,1,'shop','阿福面馆');block(11,39,9,13,8,3,'house');
block(11,18,9,11,5,3,'shop','柠檬茶铺');block(24,8,12,9,6,2,'house');
block(40,12,8,12,8,1,'house');block(36,31,12,12,5,1,'house');
block(22,43,12,6,5,0,'shop','海风烘焙');
block(-40,34,11,13,7,3,'house');block(-32,18,8,7,5,3,'house');
block(-13.5,8,8,6,5,0,'house');block(-39,43,11,6,4,2,'cinema','露天影院');
block(-41,-13,10,13,5,3,'shop','集市饭堂');
block(-15,-39,14,10,7,0,'house');block(-33,-39,7,7,4,0,'house');
block(59,-20,4,12,4,3,'shop','港口披萨');block(34,-49,10,4,4,2,'house');
export const stalls=[];
for(const t of [9,17,25,33,41,49]){
 for(const n of [-5.2,5.2]){
  const p=along(routes[2],t,n);
  stalls.push({...p,w:3.1,d:3.1,h:2.6});
 }
}
export const obstacles=[...blocks,...stalls,{x:-6.65,z:38.4,w:2.3,d:3.25,h:3.45},{x:-22,z:-6,w:4.2,d:4.2,h:14},{x:57,z:-57,w:3,d:3,h:15}];


// v0.3 traffic: two closed loops on lanes that never meet buildings or ramps.
function loop(points){
 const segs=[];let len=0;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
  segs.push({ax:a[0],az:a[1],dx:(b[0]-a[0])/l,dz:(b[1]-a[1])/l,l,start:len});len+=l;
 }
 return {segs,len};
}
export const loops=[
 loop([[-54.2,-54.2],[54.2,-54.2],[54.2,54.2],[-54.2,54.2]]),
 loop([[-49.8,-2.2],[-49.8,49.8],[49.8,49.8],[49.8,-2.2]])
];
export function onLoop(L,d){
 d=((d%L.len)+L.len)%L.len;
 for(const s of L.segs)if(d<=s.start+s.l){const t=d-s.start;return {x:s.ax+s.dx*t,z:s.az+s.dz*t,dx:s.dx,dz:s.dz}}
 const s=L.segs[0];return {x:s.ax,z:s.az,dx:s.dx,dz:s.dz};
}
// Knock-over street clutter: cones, crates and bins on the road edges.
export const props=[];
{
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 const places=[...shops,...stops];
 for(const k of roads)for(const side of [-3.9,3.9])for(let t=-57;t<=57;t+=5.5)for(const axis of ['x','z']){
  const x=axis==='x'?t:k+side,z=axis==='x'?k+side:t;
  if(roads.some(r=>Math.abs((axis==='x'?t:t)-r)<8))continue;
  if(places.some(p=>Math.hypot(p.x-x,p.z-z)<6.5))continue;
  if(floorAt(x,z)>0||wet(x,z))continue;
  if(obstacles.some(o=>Math.abs(x-o.x)<o.w/2+1.2&&Math.abs(z-o.z)<o.d/2+1.2))continue;
  if(rnd()>.42)continue;
  const kind=['cone','cone','crate','bin','melon'][Math.floor(rnd()*5)];
  props.push({x,z,kind});
 }
}

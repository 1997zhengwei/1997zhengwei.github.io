import * as T from './vendor/three.module.js';
import {CAST,HEX,ballCenter,rng,tileAt,windDirection,laneDanger} from './rules.mjs?v=0.4.0';
import {sleighTeam,gallop,makeCelebration,CELEBRATIONS} from './xmas.mjs?v=0.4.0';

// 画风样张：?look=a 糖霜晶冰（晴天） / b 圣诞夜灯（夜景） / c 晚霞粉雪（黄昏）；不带参数 = 原版
// 默认 B 圣诞夜灯；?look=classic 看原版
export const LOOK=(()=>{try{const v=new URLSearchParams(location.search).get('look');return v==='classic'?'':['a','c'].includes(v)?v:'b';}catch{return 'b';}})();
const LOOKS={
  a:{bg:0xa9def2,hemi:[0xffffff,0x8fb9d8,1.05],sun:[0xfff3e2,2.35],sunPos:[-7,16,9],water:[0x1f87b5,0x67cce4],side:0x4fb0d6,ice:0xe2f6fb,
     iceRough:.32,glint:.20,elev:.93,fov:30,snow:46,fogNear:38,fogFar:80,blob:.18,lights:false,expo:1.0},
  b:{bg:0x0b1733,hemi:[0x8fa8ff,0x162140,.62],sun:[0xb9c9ff,.95],sunPos:[-6,15,6],water:[0x081a3a,0x1b3a6b],side:0x3e6db0,ice:0xdce8ff,
     iceRough:.26,glint:.16,elev:.90,fov:30,snow:130,fogNear:30,fogFar:70,blob:.25,lights:true,expo:1.05},
  c:{bg:0xf3c4bd,hemi:[0xfff1e8,0xa58fd8,1.2],sun:[0xffc79c,2.25],sunPos:[-14,9,5],water:[0x7a6cbb,0xe7a2bc],side:0xa696dc,ice:0xfbeaf0,
     iceRough:.78,glint:.10,elev:.95,fov:30,snow:40,fogNear:36,fogFar:78,blob:.16,lights:false,expo:1.0},
}[LOOK]||null;

const ball=new T.SphereGeometry(1,18,12);
const cube=new T.BoxGeometry();
const hex=new T.CylinderGeometry(1,1,1,6);
const iceSides=new T.CylinderGeometry(1,.88,1,6);
const cone=new T.ConeGeometry(1,1,9);
const peg=new T.CylinderGeometry(1,1,1,16);
const shard=new T.IcosahedronGeometry(1,0);
const jewel=new T.OctahedronGeometry(1,0);
const pineLayer=new T.LatheGeometry([
  new T.Vector2(0,-.5),new T.Vector2(.78,-.5),new T.Vector2(1,-.41),
  new T.Vector2(.84,-.21),new T.Vector2(.60,.03),new T.Vector2(.22,.37),new T.Vector2(0,.53),
],11);
const bellShell=new T.LatheGeometry([
  new T.Vector2(.20,-.36),new T.Vector2(.34,-.36),new T.Vector2(.39,-.32),
  new T.Vector2(.33,-.25),new T.Vector2(.25,-.055),new T.Vector2(.21,.18),new T.Vector2(.07,.30),
],24);
const ring=new T.RingGeometry(.85,1,48);
ring.rotateX(-Math.PI/2);
const plane=new T.PlaneGeometry(1,1);
plane.rotateX(-Math.PI/2);
const materialCache=new Map();
const dummy=new T.Object3D(), aim=new T.Vector3(), tint=new T.Color();
const snowMaterial=new T.MeshStandardMaterial({color:0xffffff,roughness:.93});
const shadeCanvas=document.createElement('canvas');
shadeCanvas.width=shadeCanvas.height=48;
const shadeContext=shadeCanvas.getContext('2d');
const shadeFill=shadeContext.createRadialGradient(24,24,5,24,24,24);
shadeFill.addColorStop(0,'#ffffff');
shadeFill.addColorStop(.52,'#ffffffc0');
shadeFill.addColorStop(1,'#ffffff00');
shadeContext.fillStyle=shadeFill;shadeContext.fillRect(0,0,48,48);
const shadowMaterial=new T.MeshBasicMaterial({
  color:0x438ca8,map:new T.CanvasTexture(shadeCanvas),transparent:true,opacity:.48,depthWrite:false,
});
const DARK=0x244361;
const ART={
  square:{water:[0x164365,0x448891],side:0x598eb4,ice:0xdef4f5,pine:0x1d7063,wood:0x9e4543,tint:0xffead7},
  ginger:{water:[0x1c4963,0x487e83],side:0x587d99,ice:0xf0e9df,pine:0x32746a,wood:0xb35a47,tint:0xffe4cd},
  aurora:{water:[0x25295b,0x386389],side:0x676eb1,ice:0xe6eafa,pine:0x365785,wood:0x67558e,tint:0xe4deff},
  gifts:{water:[0x3b355a,0x826479],side:0x9881a2,ice:0xf6e9e7,pine:0x267064,wood:0xb45354,tint:0xffe4ce},
  wind:{water:[0x164d69,0x508eac],side:0x5c9bb3,ice:0xdef0f5,pine:0x307384,wood:0x526f9a,tint:0xddecff},
  bells:{water:[0x343550,0x756578],side:0x817caa,ice:0xe7eafa,pine:0x447777,wood:0x9b665e,tint:0xffefd2},
  reindeer:{water:[0x1c4963,0x487e83],side:0x587d99,ice:0xf0e9df,pine:0x2a6f5c,wood:0xa5553f,tint:0xffe4cd},
  treetop:{water:[0x25295b,0x386389],side:0x676eb1,ice:0xe6eafa,pine:0x1f7a5e,wood:0x8a4f5e,tint:0xffefd2},
};
const BRASS=0xffcc75, CRANBERRY=0xcb454e, IVORY=0xfff3dd;
const artFor=id=>LOOKS?{...ART[id],water:LOOKS.water,side:LOOKS.side,ice:LOOKS.ice,tint:LOOKS.sun[0]}:ART[id];
const glowMats=new Map();
function glow(parent,color,x,y,z,size) {
  if(!glowMats.has(color)) glowMats.set(color,new T.MeshBasicMaterial({
    color,map:shadowMaterial.map,transparent:true,opacity:.47,depthWrite:false,blending:T.AdditiveBlending,
  }));
  const mesh=new T.Mesh(plane,glowMats.get(color));
  mesh.position.set(x,y,z);mesh.scale.set(size,1,size*.82);
  mesh.renderOrder=1;parent.add(mesh);
}

function material(color,glow=0) {
  const key=color+'-'+glow;
  if(!materialCache.has(key)) materialCache.set(key,new T.MeshStandardMaterial({
    color,emissive:glow?color:0,emissiveIntensity:glow,roughness:.84,
  }));
  return materialCache.get(key);
}
function add(parent,geo,color,x,y,z,sx=1,sy=1,sz=1,glow=0) {
  const m=new T.Mesh(geo,material(color,glow));
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
}
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
function bead(parent,color,x,y,z,s=.1) {
  return add(parent,ball,color,x,y,z,s,s,s);
}
function rod(parent,color,a,b,r) {
  const start=new T.Vector3(...a),end=new T.Vector3(...b),direction=end.clone().sub(start);
  const mid=start.lerp(end,.5);
  const mesh=add(parent,peg,color,mid.x,mid.y,mid.z,r,direction.length(),r);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
  return mesh;
}
function cobble(parent,colors,x,z,scale) {
  const rock=group(parent,x,-.76,z);
  rock.rotation.y=(x+z)*.37;
  rock.scale.setScalar(scale);
  add(rock,iceSides,colors[0],0,-.03,0,1.0,.81,.85);
  add(rock,hex,colors[1],0,.40,0,.98,.18,.82);
}
function pine(parent,x,z,s,color,ornaments=false) {
  const tree=group(parent,x,-.06,z);tree.scale.setScalar(s);
  add(tree,peg,0x8e6568,0,.38,0,.12,.75,.12);
  for(let i=0;i<3;i++) {
    const y=.73+i*.43,r=.68-i*.14,h=1.12-i*.10;
    add(tree,pineLayer,color,0,y,0,r,h,r);
    add(tree,pineLayer,0xeafafa,0,y+.166,0,r*.82,h*.79,r*.82);
    if(ornaments) {
      const hue=i===1?0xf66e65:0xffbd5c;
      for(let j=0;j<4;j++) {
        const a=Math.PI*j*.5+i*.5;
        add(tree,ball,hue,Math.cos(a)*r*.81,y-.24,Math.sin(a)*r*.81,.066,.075,.066,.20);
      }
    }
  }
  if(ornaments) {
    add(tree,jewel,BRASS,0,2.18,0,.15,.26,.12,.52);
    add(tree,jewel,BRASS,0,2.18,0,.22,.103,.092,.43);
  }
}
function fixture(parent,x,z,angle) {
  const light=group(parent,x,-.32,z);light.rotation.y=angle;
  add(light,peg,0x6ba9ba,0,0,0,.35,.24,.35);
  for(let i=0;i<6;i++) add(light,peg,i%2?0xe66060:0xfff6e1,0,.10+i*.128,0,.085,.133,.085);
  add(light,peg,0xb76e50,0,.82,0,.14,.065,.14);
  add(light,jewel,0xffe3a1,0,.96,0,.14,.18,.14,.74);
  add(light,cone,0x834858,0,1.115,0,.20,.15,.20);
  glow(parent,0xffd799,x,-1.245,z,1.68);
}
function chalet(parent,x,z,angle,wood=0xab5452,s=1) {
  const house=group(parent,x,-.1,z);
  house.rotation.y=angle;
  house.scale.setScalar(s);
  add(house,cube,wood,0,.44,0,1.52,.78,1.0);
  for(let i=0;i<4;i++) add(house,cube,0xd29178,0,.18+i*.15,.509,1.49,.018,.014);
  for(const side of [-1,1]) {
    const roof=add(house,cube,0x4e8098,.42*side,.90,0,.99,.16,1.25);
    roof.rotation.z=-side*.54;
    const cap=add(house,cube,0xe9fbfc,.43*side,1.01,0,1,.075,1.31);
    cap.rotation.z=-side*.54;
  }
  add(house,cube,0x77576a,0,.30,.512,.26,.50,.04);
  bead(house,BRASS,.071,.29,.546,.027);
  const wreath=add(house,ring,0x339775,0,.55,.55,.135,.15,.135,.12);
  wreath.rotation.x=Math.PI/2;
  bead(house,CRANBERRY,0,.629,.576,.048);
  const chimney=add(house,cube,0xb06d63,.46,1.18,-.23,.21,.56,.22);
  add(house,cube,0xf6fcf1,chimney.position.x,1.48,chimney.position.z,.26,.09,.26);
  for(let i=0;i<9;i++) {
    const xx=-.68+i*.17;
    bead(house,i%3===0?0xf17d76:i%3===1?0x75ceb5:0xffd582,xx,.77-xx*xx*.07,.544,.036);
  }
  for(const sign of [-1,1]) {
    add(house,cube,0xf5eddd,sign*.45,.49,.516,.38,.36,.058);
    add(house,cube,0xffe6a9,sign*.45,.49,.549,.31,.29,.05,.65);
    add(house,cube,0xa3726a,sign*.45,.49,.555,.038,.29,.025);
  }
}
function gift(parent,x,z,s,color,ribbon,spin=0) {
  const g=group(parent,x,.023,z);g.rotation.y=spin;g.scale.setScalar(s);
  add(g,cube,color,0,.24,0,.58,.48,.54);
  add(g,cube,color,0,.47,0,.645,.117,.605);
  add(g,cube,ribbon,0,.27,0,.116,.54,.616);
  add(g,cube,ribbon,0,.27,0,.657,.54,.107);
  for(const side of [-1,1]) {
    const loop=add(g,ball,ribbon,side*.101,.562,.007,.125,.056,.047,.10);
    loop.rotation.z=side*.50;
  }
}
function garland(parent,x,z,width,angle) {
  const swag=group(parent,x,-.13,z);swag.rotation.y=angle;
  for(const side of [-1,1]) {
    const at=side*width*.5;
    add(swag,peg,0x643f58,at,.79,0,.085,1.57,.085);
    add(swag,jewel,BRASS,at,1.59,0,.10,.15,.10,.48);
  }
  const n=Math.ceil(width/.25);
  let a=[-width*.5,1.53,0];
  for(let i=1;i<=n;i++) {
    const k=i/n,b=[width*(k-.5),1.53-Math.sin(k*Math.PI)*.44,0];
    rod(swag,0x2c655d,a,b,.027);
    if(i%2) add(swag,ball,[0xffda91,0xf99082,0xaae6d4][i%3],b[0],b[1]-.09,0,.062,.088,.063,.56);
    a=b;
  }
}
function sugarCane(parent,x,z,spin,s=1) {
  const cane=group(parent,x,.025,z);cane.rotation.y=spin;cane.scale.setScalar(s);
  const points=Array.from({length:10},(_,i)=>[0,.12*i,0]);
  for(let i=1;i<8;i++){
    const angle=i*Math.PI/7;
    points.push([.256*(1-Math.cos(angle)),1.08+.34*Math.sin(angle),0]);
  }
  for(let i=1;i<points.length;i++){
    const color=i%2?CRANBERRY:IVORY;
    rod(cane,color,points[i-1],points[i],.082);
    bead(cane,color,...points[i],.082);
  }
}
function santaSleigh(parent,x,z,angle) {
  const sled=group(parent,x,.02,z);
  sled.rotation.y=angle;
  const red=0xc64249;
  add(sled,cube,red,0,.43,0,1.56,.22,.75);
  add(sled,cube,0x683a40,-.19,.52,0,1.12,.12,.66);
  for(const side of [-1,1]) {
    const z=side*.39;
    add(sled,ball,red,-.13,.55,z,.80,.29,.073);
    add(sled,ball,red,-.643,.74,z,.26,.215,.071);
    add(sled,ball,BRASS,-.09,.688,z*1.045,.64,.04,.023,.13);
    const rail=[[-.94,.14,z],[-.70,.084,z],[.55,.084,z],[.81,.156,z],[.96,.277,z],[.97,.386,z]];
    for(let i=1;i<rail.length;i++) rod(sled,BRASS,rail[i-1],rail[i],.032);
    for(const i of [-.51,.43]) rod(sled,0xd89153,[i,.13,z],[i,.4,z],.026);
  }
  const cargo=group(sled,0,.48,0);
  gift(cargo,-.32,0,.78,0x349278,BRASS,-.15);
  gift(cargo,.16,.08,.60,0xffb45b,0xb94048,.43);
  gift(cargo,.21,-.20,.52,0x517b8c,IVORY,.17);
  add(sled,ball,0xc84846,-.517,.75,-.18,.275,.235,.199);
}
function bellTower(parent,x,z) {
  const tower=group(parent,x,.02,z);
  tower.rotation.y=-.13;
  add(tower,hex,0x7b6388,0,.14,0,1.0,.24,.85);
  add(tower,cube,0xc07f65,0,.47,0,1.22,.42,.92);
  for(const side of [-1,1]) for(const end of [-1,1]) {
    add(tower,cube,0x9b615e,side*.56,1.22,end*.43,.105,1.39,.105);
    add(tower,cube,BRASS,side*.56,.71,end*.43,.14,.091,.14);
  }
  for(const side of [-1,1]) {
    const roof=add(tower,cube,0x4e796f,side*.40,1.99,0,.98,.152,1.18);
    roof.rotation.z=side*-.51;
    const snow=add(tower,cube,IVORY,side*.41,2.08,0,.99,.109,1.22);
    snow.rotation.z=side*-.51;
  }
  add(tower,cube,0x774f48,0,1.73,0,1.22,.12,.12);
  add(tower,bellShell,0xd89538,0,1.30,0,1.03,1.03,1.03,.16);
  add(tower,peg,BRASS,0,.975,0,.40,.058,.40,.28);
  bead(tower,0xa56239,0,.89,0,.095);
  add(tower,jewel,BRASS,0,2.32,0,.12,.22,.12,.42);
  glow(parent,0xffc567,x,-1.226,z,4.5);
}
function windFlag(parent,x,z,angle) {
  const pole=group(parent,x,.015,z);
  pole.rotation.y=angle;
  add(pole,peg,0xd2e2ed,0,.72,0,.045,1.42,.045);
  bead(pole,BRASS,0,1.47,0,.09);
  for(let i=0;i<5;i++) {
    const at=i*.142;
    const flag=add(pole,cube,i%2?0xe1f5fb:0x79d6de,.079+at,1.27-Math.sin(at*2.6)*.19,0,.153,.23-at*.19,.039,.05);
    flag.rotation.z=-.26+at*.18;
  }
}
function makeWater(scene) {
  const shader=new T.ShaderMaterial({
    uniforms:{time:{value:0},innerWater:{value:new T.Color()},outerWater:{value:new T.Color()},aurora:{value:0}},
    vertexShader:`
      varying vec2 lake;
      void main() {
        lake=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec2 lake;
      uniform float time;
      uniform vec3 innerWater;
      uniform vec3 outerWater;
      uniform float aurora;
      void main() {
        vec2 p=lake*70.0;
        float rip=sin(p.x*.93+p.y*2.11+time*.61+sin(p.y*.63))*.5+.5;
        float rip2=sin(p.x*1.13-p.y*1.18-time*.32)*.5+.5;
        float sparkle=pow(rip,25.0)*pow(rip2,8.0);
        float tide=clamp((length(p*vec2(.81,.99))-3.0)*.046,0.,1.);
        vec3 col=mix(innerWater,outerWater,tide);
        col+=.012*sin(p.x*.41+p.y*.65)*vec3(-.35,.7,1.0);
        col+=sparkle*vec3(.10,.23,.30);
        float stream=sin(p.y*.31+p.x*.14+sin(p.x*.32+time*.18)*1.4)*.5+.5;
        float veil=pow(stream,9.)*pow(sin(p.y*.17-time*.17)*.5+.5,2.);
        col+=aurora*veil*mix(vec3(.028,.035,.13),vec3(.018,.33,.22),sin(p.x*.21)*.5+.5);
        vec2 a=p-vec2(-4.,-9.0),b=p-vec2(5.5,7.8);
        float reflection=exp(-dot(a,a)*.15)+exp(-dot(b,b)*.21);
        col+=reflection*rip2*vec3(.14,.079,.023);
        gl_FragColor=vec4(col,1.0);
        #include <colorspace_fragment>
      }`,
  });
  const water=new T.Mesh(plane,shader);water.position.y=-1.28;water.scale.setScalar(70);scene.add(water);
  return shader;
}
function batchDecor(scene,decor) {
  decor.updateMatrixWorld(true);
  const batches=new Map(), output=group(scene);
  decor.traverse(mesh=>{
    if(!mesh.isMesh) return;
    const key=mesh.geometry.id+'-'+mesh.material.id;
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(mesh);
  });
  for(const meshes of batches.values()) {
    const sample=meshes[0];
    const batch=new T.InstancedMesh(sample.geometry,sample.material,meshes.length);
    meshes.forEach((mesh,i)=>batch.setMatrixAt(i,mesh.matrixWorld));
    batch.instanceMatrix.needsUpdate=true;
    batch.renderOrder=sample.renderOrder;
    if(LOOKS&&!sample.material.transparent){batch.castShadow=true;batch.receiveShadow=true;}
    output.add(batch);
  }
  decor.removeFromParent();
  return output;
}
function makeArena(scene,map) {
  const art=artFor(map.id);
  const decor=group(scene);
  const random=rng(91), blues=[art.side,0xe8f8fc], mints=[0x7dbbc6,0xecf9f5];
  for(const [x,z,scale] of [[-8,-8.6,1.4],[-5.8,-9,1.05],[-9.6,-6,.85],[7.2,-8.2,1.34],[9,-7.7,1.0],[-9.4,5,.92],[8.4,6.4,1.2],[8.3,8,.87],[-5.5,9.4,1.13]]) {
    cobble(decor,blues,x,z,scale);
    pine(decor,x+.14,z-.11,.79+random()*.20,art.pine,true);
  }
  for(let i=0;i<20;i++) {
    const a=i/20*Math.PI*2, d=11.2+random()*3.6;
    cobble(decor,i%2?blues:mints,Math.cos(a)*d,Math.sin(a)*d,.26+random()*.36);
  }
  cobble(decor,mints,-.56,-9.39,1.64);
  chalet(decor,-.56,-9.39,.13,art.wood,1.10);
  fixture(decor,-3.49,-8.6,.2);
  fixture(decor,3.49,-8.15,-.2);
  fixture(decor,-6.82,7.14,.3);
  fixture(decor,6.62,7.18,-.3);
  for(const [x,z,s] of [[-9.4,-13.4,2.1],[-7.5,-13.5,1.4],[9,-12.5,1.9],[8.5,12.2,1.85],[-8.7,12.8,1.72],[-10.2,11.1,1.15]]) {
    cobble(decor,mints,x,z,s);
    pine(decor,x,z,.65+s*.21,art.pine,true);
  }
  if(map.id==='ginger') {
    cobble(decor,mints,-4.9,-8.95,1.52);chalet(decor,-4.9,-9.01,-.24,0xc6744b,1.13);
    cobble(decor,blues,4.45,-8.94,1.51);chalet(decor,4.53,-8.92,.19,0xa95946,1.10);
    for(const side of [-1,1]) {
      for(let i=0;i<2;i++) gift(decor,side*(5.20+i*.40),-8.20,.66,i?0x2f9c86:CRANBERRY,BRASS,i*.5);
      garland(decor,side*2.7,-8.10,2.7,side*.1);
    }
    cobble(decor,blues,.2,10.82,1.48);
    for(const side of [-1,1]) sugarCane(decor,.2+side*.64,10.72,side<0?0:Math.PI,.98);
    gift(decor,.18,10.94,.84,CRANBERRY,BRASS,.34);
  } else if(map.id==='aurora') {
    cobble(decor,blues,-5.3,-8.2,1.57);pine(decor,-5.3,-8.2,1.32,art.pine,true);
    for(const [x,z] of [[4.3,-8.93],[5.22,8.0],[-6.15,7.8],[-7.8,-7.6]]) {
      glow(decor,0x78f4cf,x,-1.237,z,3.05);
      for(let i=0;i<3;i++) {
        const crystal=add(decor,jewel,i%2?0xbfaddb:0x82d9e8,x+(.42-i*.39),-.46+i*.15,z+.21*Math.sin(i),.21+.055*i,.47+i*.08,.27,.16);
        crystal.rotation.z=(i-1)*.24;
      }
    }
    garland(decor,-1.40,-8.27,4.0,.02);
  } else if(map.id==='gifts') {
    cobble(decor,blues,1.20,10.53,2.41);
    santaSleigh(decor,1.72,10.61,-.48);
    pine(decor,2.66,10.66,1.12,art.pine,true);
    for(let i=0;i<5;i++) gift(decor,-.42+(i%3)*.53,10.93+Math.floor(i/3)*.52,.68+i*.075,
      [CRANBERRY,0x2e8b78,0xd29d50][i%3],i%2?IVORY:BRASS,i*.47);
    garland(decor,-.44,-8.12,5.10,.19);
  } else if(map.id==='wind') {
    for(const side of [-1,1]) for(const z of [-4.05,0,4.05]) {
      cobble(decor,blues,side*9.17,z,.71);
      windFlag(decor,side*9.17,z,side<0?.19:Math.PI+.19);
      glow(decor,0x76ebf4,side*9.17,-1.233,z,1.8);
    }
    cobble(decor,mints,-1.25,10.54,1.86);
    windFlag(decor,-1.74,10.55,-.21);
    pine(decor,-.48,10.77,1.23,art.pine,true);
  } else if(map.id==='bells') {
    cobble(decor,blues,2.02,9.60,2.31);
    bellTower(decor,2.05,9.52);
    gift(decor,.80,10.06,.72,CRANBERRY,BRASS,.38);
    pine(decor,3.67,9.62,.79,art.pine,true);
    garland(decor,-.34,-8.33,4.39,.07);
  } else if(map.id==='reindeer') {
    cobble(decor,blues,-1.6,-9.6,2.1);chalet(decor,-1.6,-9.6,.1,0x7a4a3a,1.25);
    for(const z of [-4.23,-1.41,1.41,4.23]) for(const side of [-1,1]) {
      cobble(decor,mints,side*9.4,z,.62);
      add(decor,peg,0x6b4b3a,side*9.4,.1,z,.08,1.3,.08);
      add(decor,ball,0xffd36b,side*9.4,.85,z,.13,.13,.13,1.1);
    }
    cobble(decor,blues,2.2,10.6,2.2);pine(decor,3.2,10.4,1.3,art.pine,true);
    for(let i=0;i<4;i++) gift(decor,.7+i*.5,10.9-i%2*.4,.7,[CRANBERRY,0x2e8b78,0xd29d50][i%3],BRASS,i);
  } else if(map.id==='treetop') {
    for(const [x,z] of [[-6.4,-8.6],[6.4,-8.6],[-8,7.6],[8,7.6]]) {cobble(decor,blues,x,z,1.3);pine(decor,x,z,1.05,art.pine,true);}
    garland(decor,-.2,-8.6,5.6,.05);
    cobble(decor,mints,1.4,10.6,2.0);santaSleigh(decor,1.4,10.6,-.3);
  } else {
    cobble(decor,mints,-4.1,-8.75,1.55);
    pine(decor,-4.26,-8.93,1.48,art.pine,true);
    gift(decor,-3.44,-8.42,.70,CRANBERRY,BRASS,.3);
    gift(decor,-4.00,-8.08,.59,0x648c78,IVORY,.61);
    glow(decor,0xffdb91,-4.1,-1.234,-8.76,3.2);
    garland(decor,-.18,-8.04,4.55,.09);
    garland(decor,5.57,7.43,2.82,-.32);
    cobble(decor,blues,1.74,10.83,2.35);
    santaSleigh(decor,1.65,10.83,-.28);
    pine(decor,3.06,10.47,1.33,art.pine,true);
    glow(decor,0xffd697,1.16,-1.24,10.0,4.0);
  }
  for(const [x,z,s,c] of [[6.35,7.95,.78,CRANBERRY],[8.48,6.54,.69,0x27977a],[-6.19,9.37,.69,CRANBERRY],[-5.38,9.96,.53,0x3d8e81]]) {
    gift(decor,x,z,s,c,BRASS,x*.41);
  }
  return batchDecor(scene,decor);
}
function character(parent,spec,id) {
  const model=group(parent), torso=group(model), head=group(torso,0,.83,0);
  const snow=spec.face==='fox'?0xf5a962:spec.face==='bear'?0xa4d5ea:0xfff9ee;
  add(torso,ball,snow,0,.46,0,.39,.38,.35);
  add(torso,ball,0xfdf8eb,0,.44,.215,.29,.27,.165);
  add(head,ball,snow,0,0,0,.39,.36,.355);
  if(spec.face==='bunny'||spec.face==='fox'||spec.face==='bear') {
    for(const s of [-1,1]) {
      const y=spec.face==='bunny'?.33:.27,height=spec.face==='bunny'?.27:.15;
      const outer=add(head,ball,snow,s*.235,y,-.033,.12,height,.105);
      outer.rotation.z=-s*.22;
      const inner=add(head,ball,spec.face==='fox'?0xffe4ba:0xf6a697,s*.24,y,.045,.063,height*.65,.033);
      inner.rotation.z=-s*.22;
    }
  }
  const ears=spec.hat==='ears';
  if(!ears) {
    if(spec.hat==='knit') {
      add(head,ball,spec.color,0,.22,-.02,.36,.245,.34);
      add(head,ball,0xfd796e,0,.18,.005,.39,.070,.36);
      for(let i=0;i<16;i++) {
        const a=i/16*Math.PI*2;
        bead(head,i%2?0xf68a72:spec.color,Math.cos(a)*.36,.186,Math.sin(a)*.34,.031);
      }
      bead(head,0xffede1,.05,.456,-.039,.115);
    } else if(spec.hat==='top') {
      add(head,peg,0x433562,0,.23,0,.42,.070,.41);
      add(head,peg,spec.color,0,.37,-.03,.30,.29,.30);
      add(head,peg,spec.pale,0,.28,-.03,.31,.066,.31);
    } else {
      add(head,peg,0xffba55,0,.29,0,.31,.14,.31);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        add(head,cone,0xffd875,Math.cos(a)*.24,.42,Math.sin(a)*.24,.104,.22,.104);
      }
      bead(head,0xff835e,0,.32,.32,.060);
    }
  }
  for(const s of [-1,1]) {
    const eye=add(head,ball,DARK,s*.137,.035,.321,.043,.068,.029);
    eye.rotation.z=s*.07;
    bead(head,0xffffff,s*.137-.013,.055,.348,.013);
    add(head,ball,0xf6a295,s*.252,-.075,.266,.074,.039,.034);
  }
  if(spec.face==='snow') {
    const carrot=add(head,cone,0xf29a46,0,-.055,.395,.073,.22,.078);
    carrot.rotation.x=Math.PI/2;carrot.rotation.z=.10;
  } else {
    add(head,ball,0xffebd6,0,-.124,.294,.157,.080,.076);
    add(head,ball,spec.face==='bunny'?0xeb8893:DARK,0,-.091,.376,.061,.039,.029);
  }
  for(const s of [-1,1]) bead(head,DARK,s*.064,-.151,.319,.011);
  bead(head,DARK,0,-.171,.319,.013);
  add(torso,ball,spec.color,0,.64,0,.40,.088,.37);
  for(let i=0;i<10;i++) {
    const a=i/10*Math.PI*2;
    bead(torso,spec.pale,Math.cos(a)*.391,.643,Math.sin(a)*.356,.025);
  }
  const scarf=group(torso,-.27,.63,-.16);
  add(scarf,cube,spec.color,-.017,-.075,-.14,.154,.10,.37);
  add(scarf,cube,spec.pale,-.017,-.075,-.305,.16,.096,.06);
  const hands=[],feet=[];
  for(const s of [-1,1]) {
    const arm=group(torso,s*.33,.48,.08);hands.push(arm);
    rod(arm,snow,[0,0,0],[s*.16,-.055,.17],.061);
    add(arm,ball,spec.color,s*.17,-.039,.21,.106,.093,.111);
    const foot=group(model,s*.16,.125,.06);feet.push(foot);
    add(foot,ball,spec.color,0,0,.005,.145,.133,.223);
    add(foot,ball,0x4a6880,0,-.073,.035,.160,.042,.239);
  }
  bead(torso,spec.color,0,.435,.375,.057);
  bead(torso,spec.color,0,.305,.344,.046);
  const tag=add(parent,ring,id===0?0xff9a4a:spec.color,0,.043,0,id===0?.73:.55,1,id===0?.73:.55,.37);
  model.scale.setScalar(id===0?1.20:1.11);
  shadows(model);
  const shadow=new T.Mesh(plane,shadowMaterial);
  shadow.position.y=.025;shadow.scale.set(1.20,1,.85);parent.add(shadow);
  return {model,torso,head,scarf,hands,feet,tag,shadow};
}
const texturedSnow=ball.clone();
const snowVertices=texturedSnow.attributes.position;
for(let i=0;i<snowVertices.count;i++) {
  const x=snowVertices.getX(i),y=snowVertices.getY(i),z=snowVertices.getZ(i);
  const n=1+.018*Math.sin(x*17+y*11)*Math.cos(z*20-y*11)+.014*Math.sin(x*22+z*13);
  snowVertices.setXYZ(i,x*n,y*n,z*n);
}
texturedSnow.computeVertexNormals();
function globe(parent,owner) {
  const root=group(parent);
  const shell=add(root,texturedSnow,0xf5ffff,0,0,0);
  for(const [x,y,z,s] of [[.45,.57,.65,.095],[-.5,.73,.36,.083],[.65,-.23,.71,.13],[-.71,-.40,.54,.15],[.17,.91,-.31,.074],[.33,-.72,-.58,.11],[-.22,.47,-.83,.14]]) {
    add(shell,ball,0xd2edf3,x,y,z,s,s*.53,s);
  }
  shadows(root);
  const contact=new T.Mesh(plane,shadowMaterial);
  contact.position.y=.028;
  parent.add(contact);
  const rim=add(parent,ring,CAST[owner].color,0,.038,0,1,1,1,.07);
  return {root,shell,contact,rim};
}
function matrix(mesh,i,x,y,z,sx,sy,sz,spin=0,tip=0) {
  dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(tip,spin,0);
  dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
}
let iceCache=null;
function iceMaterials() {
  if(iceCache) return iceCache;
  const side=new T.MeshStandardMaterial({color:0xffffff,roughness:.22,metalness:0,emissive:LOOKS.side,emissiveIntensity:LOOKS.glint,transparent:true,opacity:.93});
  const top=new T.MeshStandardMaterial({color:0xffffff,roughness:LOOKS.iceRough,metalness:0});
  const bevel=new T.MeshStandardMaterial({color:0xffffff,roughness:.18,metalness:0,emissive:0xffffff,emissiveIntensity:LOOKS.glint*.8});
  return iceCache={side,top,bevel};
}
function shadows(object,cast=true,receive=false) {
  if(!LOOKS) return object;
  object.traverse(m=>{if(m.isMesh){m.castShadow=cast&&m.material!==shadowMaterial&&!m.material.transparent;m.receiveShadow=receive;}});
  return object;
}
function instanced(scene,geo,count,mat=snowMaterial) {
  const mesh=new T.InstancedMesh(geo,mat,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;scene.add(mesh);return mesh;
}
function bumperModel(parent,b) {
  if(b.tree) {
    const base=group(parent,0,.02,0);
    add(base,peg,0x8a5a3c,0,.12,0,1.05,.24,1.05);
    add(base,ring,BRASS,0,.25,0,1.08,1,1.08,.4);
    const lid=group(base,0,0,0);
    pine(lid,0,0,1.7,0x1f7a5e,true);
    const star=add(lid,jewel,BRASS,0,3.85,0,.3,.48,.2,1.1);
    const halo=new T.Sprite(new T.SpriteMaterial({map:shadowMaterial.map,color:0xffe08a,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    halo.position.set(0,3.85,0);halo.scale.setScalar(2.4);lid.add(halo);
    for(let i=0;i<26;i++){const k=i/26,a=i*2.3,r=(1-k)*1.02+.12;const bulb=add(lid,ball,[0xffd36b,0xff6f61,0x7fe3c4,0x8fb6ff][i%4],Math.cos(a)*r,.45+k*2.9,Math.sin(a)*r,.07,.07,.07,1.5);}
    return {lid,spring:group(base),star,tree:true};
  }
  const base=group(parent,b.x,.02,b.z);
  add(base,peg,0xe9b95d,0,.044,0,.61,.09,.61);
  add(base,ring,0xb84b55,0,.10,0,.63,1,.63,.17);
  add(base,peg,0x864977,0,.145,0,.326,.083,.326);
  const spring=group(base,0,.175,0);
  let at=[.225,0,0];
  for(let i=1;i<=16;i++){
    const a=i*Math.PI/4, next=[Math.cos(a)*.225,i*.016,Math.sin(a)*.225];
    rod(spring,0xffc675,at,next,.032);
    at=next;
  }
  const lid=group(base,0,.365,0);
  gift(lid,0,0,1.22,CRANBERRY,BRASS,b.id%2===0 ? .22 : -.22);
  return {lid,spring};
}
function buildFloor(scene,game) {
  const root=group(scene);
  const mats=LOOKS?iceMaterials():{};
  const bottom=instanced(root,iceSides,game.tiles.size,mats.side),top=instanced(root,hex,game.tiles.size,mats.top);
  const bevel=instanced(root,iceSides,game.tiles.size,mats.bevel);
  if(LOOKS) for(const m of [bottom,top,bevel]){m.receiveShadow=true;m.castShadow=m!==top;}
  const crackGroup=group(root),visual=[];
  const art=artFor(game.map.id);
  for(const tile of game.tiles.values()) {
    const branch=group(crackGroup,tile.x,.055,tile.z);
    for(const [a,b,r] of [
      [[-.61,.001,-.20],[-.21,.001,-.045],.015],
      [[-.21,.001,-.045],[.031,.001,-.19],.017],
      [[.031,.001,-.19],[.15,.001,.10],.016],
      [[.15,.001,.10],[.58,.001,.24],.016],
      [[.15,.001,.10],[.071,.001,.52],.014],
      [[-.21,.001,-.045],[-.39,.001,.31],.012],
    ]) rod(branch,tile.thin?0x3e94b4:0xbe7756,a,b,r);
    branch.visible=tile.thin;
    const spot=group(root,tile.x,.029,tile.z);
    if(tile.lane) {
      for(const z of [-.3,.3]) add(spot,cube,0xc9a46a,0,0,z,1.62,.012,.05,.15);
    } else if(tile.bridge) {
      for(const z of [-.42,.42]) add(spot,cube,tile.z<0?0x74ad88:0x789fc3,0,0,z,.88,.011,.038,.05);
    } else if(tile.wind) {
      const blue=tile.wind>0?0x3c829d:0x5b73ac;
      for(const [a,b] of [
        [[-.30,0,0],[.30,0,0]],[[.30,0,0],[.073,0,-.21]],[[.30,0,0],[.073,0,.21]],
      ]) rod(spot,blue,a,b,.043);
      for(const z of [-.48,.48]) rod(spot,0x88c7d5,[-.48,0,z],[.48,0,z],.018);
    } else if(!tile.thin&&(tile.q+13+tile.r*2)%9===0) {
      const tone=game.map.id==='aurora'?0xa9b5df:0xafced0;
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3;
        const end=[Math.sin(a)*.24,0,Math.cos(a)*.24];
        rod(spot,tone,[0,0,0],end,.012);
        for(const side of [-1,1]) {
          const b=a+side*.49;
          rod(spot,tone,end,[end[0]*.66+Math.sin(b)*.136,0,end[2]*.66+Math.cos(b)*.136],.010);
        }
      }
    }
    visual.push({tile,branch,spot,sinkStart:null,chosen:-1});
  }
  const bumperModels=game.bumpers.map(b=>bumperModel(root,b));
  return {root,bottom,top,bevel,visual,art,bumperModels};
}
function showFloor(floor,t,game) {
  for(const [i,v] of floor.visual.entries()) {
    const {tile,branch,spot}=v;
    if(tile.gone&&v.sinkStart===null) v.sinkStart=t;
    const fall=v.sinkStart===null?0:Math.min(1,(t-v.sinkStart)/.67);
    const y=-fall*fall*2.9;
    const size=HEX*(1-fall*.29);
    const shake=tile.warning&&!tile.gone?.042*Math.sin(t*39+i):fall*.22;
    matrix(floor.bottom,i,tile.x,-.49+y,tile.z,size*.994,.84,size*.994,0,shake);
    matrix(floor.bevel,i,tile.x,-.105+y,tile.z,size*.989,.20,size*.989,0,shake);
    matrix(floor.top,i,tile.x,-.032+y,tile.z,size*.978,.092,size*.978,0,shake);
    const bridgeColor=tile.z<0?0xc7e5d3:0xcddeed;
    const special=tile.wind?(tile.wind>0?0xb5e4ec:0xc2d9f1):tile.tip?0xc8cbe9:0;
    const laneLit=tile.lane&&!tile.gone&&game.phase==='play'&&laneDanger(game,tile.z,-.2);
    const flash=laneLit&&Math.sin(t*16)>-.2;
    const face=tile.warning?0xffbb70:flash?0xffd36b:tile.bridge?bridgeColor:special|| (tile.thin?0x98d2e9:tile.powder?0xf2fbfc:floor.art.ice);
    const side=tile.warning?0xc27761:tile.thin?0x3a85ae:floor.art.side;
    if(v.chosen!==face) {
      floor.bottom.setColorAt(i,tint.setHex(side));floor.top.setColorAt(i,tint.setHex(face));
      floor.bevel.setColorAt(i,tint.setHex(side).lerp(new T.Color(face),.56));v.chosen=face;
    }
    branch.visible=!tile.gone&&(tile.thin||tile.warning);
    branch.position.y=.050+Math.abs(shake)*.5;
    branch.rotation.y=i*1.4;
    spot.visible=!tile.gone&&(!tile.warning||Boolean(tile.wind)||tile.lane);
    if(tile.wind) {
      spot.rotation.y=windDirection(tile,game.t)>0?0:Math.PI;
      spot.position.y=.069+Math.abs(shake)*.45;
      spot.scale.x=1+.10*Math.sin(t*5+i*.68);
    }
  }
  for(const [i,model] of floor.bumperModels.entries()) {
    const elapsed=game.t-game.bumpers[i].hitAt;
    const press=elapsed<.46?Math.sin(elapsed*22)*Math.exp(-elapsed*6):0;
    if(model.tree){model.lid.rotation.z=press*.06;model.lid.rotation.y=t*.15;model.star.rotation.y=t*1.6;continue;}
    model.lid.position.y=.365-press*.183;
    model.lid.rotation.z=press*.23;
    model.spring.scale.y=1-press*.51;
  }
  for(const mesh of [floor.top,floor.bottom,floor.bevel]) {
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
  }
  floor.root.rotation.y=-game.spin;
}
function placeBall(model,x,z,radius,rolled,dx,dz) {
  model.root.visible=radius>0;model.contact.visible=radius>0;model.rim.visible=radius>0;
  if(radius<=0) return;
  model.root.position.set(x,radius+.02,z);model.root.scale.setScalar(radius);
  model.shell.rotation.set(dz*rolled,0,-dx*rolled);
  model.contact.position.x=x+.13;model.contact.position.z=z+.20;model.contact.scale.set(radius*1.81,1,radius*1.55);
  model.rim.position.x=x;model.rim.position.z=z;model.rim.scale.set(radius*1.06,1,radius*1.06);
}

export function createScene(canvas,labels,initial) {
  const gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  gl.setPixelRatio(Math.min(1.5,window.devicePixelRatio));
  gl.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene();
  scene.background=new T.Color(LOOKS?LOOKS.bg:0x80c4dd);
  const ambient=LOOKS?new T.HemisphereLight(...LOOKS.hemi):new T.HemisphereLight(0xfffbeb,0x7e9fb9,1.93);
  scene.add(ambient);
  const sun=LOOKS?new T.DirectionalLight(LOOKS.sun[0],LOOKS.sun[1]):new T.DirectionalLight(0xffeee6,1.78);
  sun.position.set(...(LOOKS?LOOKS.sunPos:[-6,15,7]));scene.add(sun);
  if(LOOKS) {
    shadowMaterial.opacity=LOOKS.blob;
    gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;
    sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60});
    sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;sun.shadow.radius=3;
    scene.add(sun.target);
    scene.fog=new T.Fog(LOOKS.bg,LOOKS.fogNear,LOOKS.fogFar);
    const env=new T.Scene();env.background=new T.Color(LOOKS.bg).lerp(new T.Color(0xffffff),.35);
    for(const [x,y,z,w,h,c] of [[-14,22,10,22,10,0xffffff],[16,18,-8,16,12,LOOKS.sun[0]],[0,30,0,30,30,0xeef8ff]]) {
      const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(2.2),side:T.DoubleSide}));
      panel.position.set(x,y,z);panel.lookAt(0,0,0);env.add(panel);
    }
    const pmrem=new T.PMREMGenerator(gl);scene.environment=pmrem.fromScene(env,.04).texture;scene.environmentIntensity=.55;pmrem.dispose();
  }
  const water=makeWater(scene);
  let activeMap=initial.map,decor=makeArena(scene,activeMap),floor=buildFloor(scene,initial);
  function styleMap() {
    const art=artFor(activeMap.id);
    water.uniforms.innerWater.value.setHex(art.water[0]);water.uniforms.outerWater.value.setHex(art.water[1]);
    water.uniforms.aurora.value=activeMap.id==='aurora'?1:0;
    sun.color.setHex(art.tint);
    ambient.groundColor.setHex(activeMap.id==='aurora'?0x7f83b9:0x7e9fb9);
  }
  styleMap();
  const kit={T,add,group,bead,rod,pine,gift,santaSleigh,material,ball,cube,peg,cone,jewel,bellShell,ring,plane,BRASS,CRANBERRY,IVORY,glowTex:shadowMaterial.map};
  const team=sleighTeam(kit,scene);team.visible=false;team.scale.setScalar(.95);
  shadows(team);
  const ripples=Array.from({length:14},()=>{const m=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xdff6ff,transparent:true,opacity:0,depthWrite:false}));m.visible=false;scene.add(m);return {m,t0:-9};});
  let rippleAt=0,party=null;
  const cast=CAST.map((spec,i)=>character(scene,spec,i));
  const globes=CAST.map((_,i)=>globe(scene,i));
  const shotPool=CAST.flatMap((_,i)=>[globe(scene,i),globe(scene,i),globe(scene,i)]);
  const snowCount=LOOKS?LOOKS.snow:54;
  const particles=instanced(scene,shard,140+snowCount);
  particles.count=0;
  const trails=instanced(scene,plane,208,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.40,depthWrite:false}));
  trails.count=0;
  const guide=group(scene);
  for(let i=0;i<6;i++) add(guide,hex,0x27a593,0,.037,-i*.34,.07+(i===5?.015:0),.027,.073,.24);
  const guideTip=add(guide,cone,0x26a795,0,.042,-2.0,.15,.36,.15,.21);
  guideTip.rotation.x=-Math.PI/2;
  const camera=LOOKS?new T.PerspectiveCamera(LOOKS.fov,1,.5,160):new T.OrthographicCamera(-11,11,10,-10,.1,80);
  const random=rng(64),bursts=[],paths=[],nextTrail=Array(6).fill(0);
  const dust=Array.from({length:snowCount},()=>({x:(random()-.5)*25,z:(random()-.5)*24,y:random()*7,s:(.025+random()*.055)*(LOOK==='b'?1.35:1)}));
  const lamps=LOOKS?.lights?nightLights(scene):null;
  let width=1,height=1,shake=0,halfSpace=9.48,camDist=40;
  new ResizeObserver(([entry])=>{
    width=entry.contentRect.width;
    height=entry.contentRect.height;
    if(width<1||height<1) return;
    gl.setSize(width,height,false);
  }).observe(canvas);

  function reset(next) {
    endCelebration();
    nextTrail.fill(0);paths.length=0;bursts.length=0;shake=0;
    if(next.map!==activeMap) {
      for(const mesh of [floor.top,floor.bottom,floor.bevel]) mesh.dispose();
      floor.root.removeFromParent();
      for(const mesh of decor.children) mesh.dispose();
      decor.removeFromParent();
      activeMap=next.map;
      decor=makeArena(scene,activeMap);
      floor=buildFloor(scene,next);
      styleMap();
      halfSpace=9.48;
      return;
    }
    let index=0;
    for(const tile of next.tiles.values()) Object.assign(floor.visual[index++],{tile,sinkStart:null,chosen:-1});
  }
  function splash(x,z,big) {
    for(let i=0;i<(big?3:1);i++){const r=ripples[rippleAt++%ripples.length];r.t0=performance.now()/1000+i*.16;r.x=x;r.z=z;r.big=big;}
  }
  function burst(x,z,kind,total=13) {
    if(kind==='fall'||kind==='sink') splash(x,z,kind==='fall');
    const palette=kind==='sink'||kind==='fall'?[0x94d9f1,0xb8f7fa,0xf4fffa]:kind==='sleigh'?[0xffd36b,0xff6f61,0xffffff]:
      kind==='win'?[0xffca6d,0xf78775,0x78d4d2,0xfff4b8]:[0xffffff,0xaedce7,0xfff9d9];
    for(let i=0;i<total&&bursts.length<138;i++) {
      const a=random()*Math.PI*2, v=1+random()*4.4;
      const up=kind==='fall'?2.2:1;
      bursts.push({x,z,y:kind==='fall'?-.50:.16,vx:Math.cos(a)*v*(kind==='fall'?.55:1),vz:Math.sin(a)*v*(kind==='fall'?.55:1),vy:(1.4+random()*4.1)*up,ttl:.38+random()*.63,life:0,s:.06+random()*.16,color:palette[i%palette.length]});
    }
  }
  function updateParticles(t,dt) {
    let count=0;
    for(const p of dust) {
      matrix(particles,count,p.x+Math.sin(t*.8+p.y)*.38,((p.y-t*.61)%7+7)%7,p.z,p.s,p.s,p.s);
      particles.setColorAt(count++,tint.setHex(0xe5f8fc));
    }
    for(let i=bursts.length-1;i>=0;i--){
      const p=bursts[i];
      p.life+=dt;
      if(p.life>p.ttl){bursts.splice(i,1);continue;}
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=8*dt;
      if(p.y<-1.10)continue;
      const s=p.s*(1-.64*p.life/p.ttl);
      matrix(particles,count,p.x,p.y,p.z,s,s,s,t+p.x,t+p.z);
      particles.setColorAt(count++,tint.setHex(p.color));
    }
    particles.count=count;particles.instanceMatrix.needsUpdate=true;particles.instanceColor.needsUpdate=true;
    for(let i=paths.length-1;i>=0;i--){
      if(t-paths[i].t>1.08)paths.splice(i,1);
    }
    for(let i=0;i<paths.length;i++){
      const p=paths[i],s=p.s*Math.min(1,(1.08-(t-p.t))*3.2);
      matrix(trails,i,p.x,.05,p.z,s,1,s*.6,p.spin);
    }
    trails.count=paths.length;trails.instanceMatrix.needsUpdate=true;
  }
  // 手机掉帧时自动降画质：先关投影，再降分辨率
  let slowSum=0,slowN=0,tier=0;
  function adapt(dt) {
    if(tier>=2||!LOOKS||document.hidden) return;
    slowSum+=dt;slowN++;
    if(slowN<90) return;
    const avg=slowSum/slowN;slowSum=0;slowN=0;
    if(avg<.026) return;
    tier++;
    if(tier===1){gl.shadowMap.enabled=false;sun.castShadow=false;scene.traverse(m=>{if(m.material)m.material.needsUpdate=true;});}
    else {gl.setPixelRatio(1);gl.setSize(width,height,false);}
  }
  function frame(game,t,dt,now,visualEnd) {
    if(width<1||height<1) return;
    adapt(dt);
    const aspect=width/height;
    const compact=width>=height*1.45;
    let edge=4.15;
    for(const tile of game.tiles.values()) {
      if(!tile.gone) edge=Math.max(edge,(game.spin?Math.hypot(tile.x,tile.z):Math.abs(tile.x))+HEX);
    }
    const target=Math.min(9.54,edge+.39);
    halfSpace+=(target-halfSpace)*(1-Math.exp(-dt*2.2));
    const w=compact?halfSpace+.5:halfSpace;
    const h=Math.max(7.05,w/aspect);
    const halfWidth=h*aspect;
    shake=Math.max(0,shake-dt*.44);
    const wobble=shake*Math.sin(now*43);
    if(LOOKS) {
      camera.aspect=aspect;camera.updateProjectionMatrix();
      // 让冰场边缘刚好放进画面（上方留出 HUD，下方留出按钮）
      const place=d=>{camera.position.set(wobble,Math.sin(LOOKS.elev)*d,.35+Math.cos(LOOKS.elev)*d+wobble*.4);camera.lookAt(wobble,-.2,.35);camera.updateMatrixWorld();};
      const e=halfSpace;
      let need=0;
      place(camDist);
      for(const [x,z] of [[e,0],[-e,0],[0,e*.95],[0,-e*.95],[e*.62,e*.86],[-e*.62,e*.86],[e*.62,-e*.86],[-e*.62,-e*.86]]) {
        aim.set(x,0,z).project(camera);
        const behind=!(aim.z<1)||!Number.isFinite(aim.x+aim.y);
        need=Math.max(need,behind?2:Math.abs(aim.x)/.94,behind?2:aim.y>0?aim.y/.80:-aim.y/.80);
      }
      need=Math.min(1.6,Math.max(.7,need));
      camDist=Math.min(140,Math.max(14,camDist*(1+(need-1)*Math.min(.5,dt*5+.02))));
      if(!Number.isFinite(camDist)) camDist=40;
      place(camDist);
      scene.fog.near=camDist*1.05;scene.fog.far=camDist*2.3;
    } else {
      camera.left=-halfWidth;camera.right=halfWidth;camera.top=h;camera.bottom=-h;
      camera.updateProjectionMatrix();
      camera.position.set(wobble,21.7,14.1+wobble*.4);
      camera.lookAt(wobble,.02,-.26);
    }
    camera.updateMatrixWorld();
    water.uniforms.time.value=now;
    showFloor(floor,now,game);
    for(const p of game.players) {
      if(p.absent) {
        const v=cast[p.id];v.model.visible=v.shadow.visible=v.tag.visible=false;
        placeBall(globes[p.id],0,0,0,0,0,0);if(labels[p.id]) labels[p.id].hidden=true;
        continue;
      }
      const v=cast[p.id],elapsed=p.alive?0:Math.min(.9,(t-p.fallAt)+visualEnd);
      const gone=!p.alive&&elapsed>.78;
      v.model.visible=!gone;v.shadow.visible=p.alive&&!p.off;
      v.tag.visible=p.alive&&!p.off;
      const moving=p.move>.4;
      const wave=moving?Math.sin(now*(9+p.move*.65)+p.id*1.2):0;
      v.model.position.set(p.x,-elapsed*elapsed*3.9,p.z);
      const turn=game.phase==='ready'&&p.id===0?-.25:Math.atan2(p.dx,p.dz);
      v.model.rotation.set(elapsed*1.7,turn,elapsed*2.1);
      v.torso.position.y=(moving?Math.abs(wave)*.06:.024*Math.sin(now*3.2+p.id));
      v.torso.rotation.set(p.stun>0?-.20:p.radius>0?.13:.04,0,moving?wave*.08:.02*Math.sin(now+p.id));
      v.head.rotation.x=-.08-.055*Math.sin(now*3+p.id);
      v.feet.forEach((f,i)=>{f.position.z=.055+wave*(i?1:-1)*.175;f.position.y=.126+Math.max(0,wave*(i?1:-1))*.035;});
      for(const [i,hand] of v.hands.entries()) hand.rotation.x=p.radius>0?-.23:wave*(i?1:-1)*.19;
      v.scarf.rotation.y=moving?.38*wave:0;
      v.shadow.position.x=p.x+.15;v.shadow.position.z=p.z+.10;
      v.tag.position.x=p.x;v.tag.position.z=p.z;
      const center=ballCenter(p),r=p.alive?p.radius:0;
      placeBall(globes[p.id],center.x,center.z,r,p.rolled,p.dx,p.dz);
      if(p.alive&&moving&&!p.off&&now>=nextTrail[p.id]&&paths.length<208) {
        nextTrail[p.id]=now+.092;
        paths.push({x:p.x-p.dx*.28,z:p.z-p.dz*.28,s:r*.36+.16,t:now,spin:Math.atan2(p.dx,p.dz)});
      }
      if(labels[p.id]) {
        const label=labels[p.id];
        label.hidden=!p.alive;
        if(p.alive) {
          aim.set(p.x,p.id===0?1.62:1.51,p.z).project(camera);
          label.style.transform='translate3d('+((aim.x+1)*width*.5)+'px,'+((1-aim.y)*height*.5)+'px,0) translate(-50%,-100%)';
        }
      }
    }
    const my=game.players[0];
    guide.visible=game.phase==='play'&&my.alive&&my.radius>.28;
    if(guide.visible){
      const center=ballCenter(my);
      guide.position.set(center.x+my.dx*(my.radius+.35),.015,center.z+my.dz*(my.radius+.35));
      guide.rotation.y=Math.atan2(-my.dx,-my.dz);
      [...guide.children].forEach((mark,i)=>{
        const d=my.radius+.36+Math.abs(mark.position.z);
        mark.visible=isOnIce(game,center.x+my.dx*d,center.z+my.dz*d);
      });
    }
    for(let i=0;i<shotPool.length;i++) {
      const shot=game.shots[i], model=shotPool[i];
      if(shot) placeBall(model,shot.x,shot.z,shot.radius,shot.rolled,shot.dx,shot.dz);
      else placeBall(model,0,0,0,0,0,0);
    }
    const sl=game.sleigh;
    team.visible=Boolean(sl&&sl.x!==-99);
    if(team.visible) {
      team.position.set(sl.x,.02,sl.lane);team.rotation.y=sl.dir>0?Math.PI/2:-Math.PI/2;
      team.userData.deer.forEach(d=>gallop(d,now,1.5));
      if(Math.random()<.5) burst(sl.x-sl.dir*1.2,sl.lane+(Math.random()-.5),'sleigh',2);
    }
    for(const r of ripples) {
      const k=now-r.t0;
      r.m.visible=k>=0&&k<1.1;
      if(!r.m.visible) continue;
      r.m.position.set(r.x,-1.21,r.z);r.m.scale.setScalar((r.big?.6:.4)+k*(r.big?2.6:1.6));
      r.m.material.opacity=(1-k/1.1)*(r.big?.85:.55);
    }
    if(party) {
      const pt=now-party.t0;
      party.fx.update(pt,dt);
      const v=cast[0],me=game.players[0];
      v.model.visible=true;
      const hop=Math.abs(Math.sin(pt*6));
      v.model.position.set(me.x,hop*.45,me.z);v.model.rotation.set(0,pt*3.2,0);
      v.hands.forEach((h,i)=>{h.rotation.x=-1.9+Math.sin(pt*10+i*Math.PI)*.4;});
      if(party.finale) game.players.forEach((p,i)=>{
        if(i===0||p.absent) return;
        const c=cast[i],a=i/CAST.length*Math.PI*2+pt*.5,r=1.9;
        c.model.visible=true;c.shadow.visible=false;c.tag.visible=false;
        c.model.position.set(me.x+Math.cos(a)*r,Math.abs(Math.sin(pt*6+i))*.4,me.z+Math.sin(a)*r*.85);
        c.model.rotation.set(0,Math.atan2(me.x-c.model.position.x,me.z-c.model.position.z),0);
        c.hands.forEach((h,j)=>{h.rotation.x=-1.9+Math.sin(pt*10+j*Math.PI+i)*.4;});
        if(labels[i]) labels[i].hidden=true;
      });
    }
    updateParticles(now,dt);
    if(lamps) lamps(now);
    gl.render(scene,camera);
  }
  function jolt(size) { shake=Math.max(shake,Math.min(.18,size*.11)); }
  function celebrate(index,me,sound) {
    endCelebration();
    const c=CELEBRATIONS[index]||CELEBRATIONS[0];
    party={fx:makeCelebration(kit,scene,c.kind,{me,sound}),t0:performance.now()/1000,finale:c.kind==='finale'};
    return c;
  }
  function endCelebration() { if(party){party.fx.dispose();party=null;} }
  return {reset,frame,burst,jolt,celebrate,endCelebration};
}

function nightLights(scene) {
  const root=group(scene),bulbs=[],colors=[0xffd36b,0xff6f61,0x7fe3c4,0xfff1c4,0x8fb6ff];
  const glowTex=shadowMaterial.map;
  const posts=14,R=10.6;
  const point=(a,k)=>{const r=R+(k?.0:0);return [Math.cos(a)*r,1.55,Math.sin(a)*r*.93];};
  for(let i=0;i<posts;i++) {
    const a=i/posts*Math.PI*2,[x,,z]=point(a);
    add(root,peg,0x4b3a52,x,.25,z,.07,2.6,.07);
    bead(root,BRASS,x,1.58,z,.09);
    const b=(i+1)/posts*Math.PI*2,[x2,,z2]=point(b);
    for(let j=1;j<7;j++) {
      const k=j/7,bx=x+(x2-x)*k,bz=z+(z2-z)*k,by=1.52-Math.sin(k*Math.PI)*.42;
      const color=colors[(i*6+j)%colors.length];
      const bulb=add(root,ball,color,bx,by,bz,.075,.095,.075,1.4);
      const halo=new T.Sprite(new T.SpriteMaterial({map:glowTex,color,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));
      halo.position.set(bx,by,bz);halo.scale.setScalar(.75);root.add(halo);
      bulbs.push({halo,phase:i*1.7+j*.9});
    }
  }
  for(const [x,z] of [[-3.49,-8.6],[3.49,-8.15],[-6.82,7.14],[6.62,7.18],[0,-9.4],[1.6,10.6]]) {
    const light=new T.PointLight(0xffc27a,9,10,1.4);light.position.set(x,1.6,z);scene.add(light);
  }
  const fill=new T.PointLight(0xffd9a0,5,16,1.2);fill.position.set(0,3.2,0);scene.add(fill);
  return now=>{for(const b of bulbs){const f=.5+.5*Math.sin(now*2.2+b.phase);b.halo.material.opacity=.35+.4*f;b.halo.scale.setScalar(.62+.25*f);}};
}

function isOnIce(game,x,z) {
  const floor=tileAt(game,x,z);return floor&&!floor.gone;
}

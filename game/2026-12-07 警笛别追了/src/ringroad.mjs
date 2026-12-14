import * as T from 'three';
import {BEND,LOOP,bends,AREAS,district,BOUND} from './city.mjs';

const colors=['#ffffff','#b9efff','#9df4ed','#ffd3df','#ffba85'].map(v=>new T.Color(v));
const clamp=t=>Math.max(0,Math.min(1,t));
function roadTint(x,z){
  const a=Math.abs(x),b=Math.abs(z);
  const outer=colors[x>0?2:4].clone().lerp(colors[z<0?1:3],clamp(.5+(b-a)/55));
  return colors[0].clone().lerp(outer,clamp((Math.max(a,b)-125)/57));
}
export function asphaltGeometry(){
  const size=2*BOUND+6,g=new T.PlaneGeometry(size,size,80,80),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++)c.push(...roadTint(p.getX(i),-p.getY(i)).toArray());
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  return g;
}

// Continuous raised paint and bend surfaces. The side streets always remain driveable.
export function addRing(town){
  const pos=[],col=[],indices=[],R=LOOP-BEND;
  const gold=new T.Color('#ffd040'),milk=new T.Color('#fff7cb'),dark=new T.Color('#51637b');
  function strip(path,start,end,h,n,tint){
    let idx=pos.length/3;
    for(let i=0;i<=n;i++){
      for(const w of [start,end]){
        const [x,z]=path(i/n,w);
        pos.push(x,h,z);col.push(...tint(x,z).toArray());
      }
      if(i>0){indices.push(idx,idx+1,idx+2,idx+2,idx+1,idx+3);idx+=2}
    }
  }
  function paint(path,corner){
    const h=corner ? .365 : .075,n=corner?32:60;
    if(corner)strip(path,-7,7,h-.02,n,(x,z)=>roadTint(x,z).multiply(dark));
    for(const side of [-1,1]){
      strip(path,side*5.5,side*6.12,h,n,()=>gold);
      strip(path,side*4.62,side*5.31,h,n,(x,z)=>new T.Color(AREAS[district(x,z)].color));
    }
    if(corner)for(let j=0;j<10;j++)
      strip((f,w)=>path((j+.22+.52*f)/10,w),-.21,.21,h,3,()=>milk);
  }
  for(const [x,z] of bends){
    paint((f,w)=>[x*(R+(BEND+w)*Math.cos(f*Math.PI/2)),z*(R+(BEND+w)*Math.sin(f*Math.PI/2))],true);
  }
  for(const s of [-1,1]){
    paint((f,w)=>[(f*2-1)*R,s*(LOOP+w)],false);
    paint((f,w)=>[s*(LOOP+w),(f*2-1)*R],false);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(indices);
  geo.computeVertexNormals();
  const bands=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  bands.receiveShadow=true;town.add(bands);

  // Flush runway lights on both sides of the airport express lane.
  const beacons=new T.InstancedMesh(new T.BoxGeometry(.5,.08,1.5),new T.MeshBasicMaterial({color:'#cfffff'}),104);
  const tr=new T.Matrix4();
  for(let j=0;j<52;j++)for(let s=0;s<2;s++)
    beacons.setMatrixAt(2*j+s,tr.makeTranslation(200+(s?1:-1)*6.52,.09,j*5-127.5));
  town.add(beacons);
}

// Fade environmental details in over the border. Never reset the game or camera.
export function makeWeather(scene){
  const count=120,work=new T.Object3D();
  const particles=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false}),count);
  const palette=['#ffffff','#ffe722','#ff3983','#7af2ff','#ffd19a'].map(v=>new T.Color(v));
  particles.frustumCulled=false;scene.add(particles);
  let last=-1;
  const wrap=(t,l)=>t-Math.floor(t/l)*l;
  return (p,t,area)=>{
    const x=Math.abs(p.x),z=Math.abs(p.z),snow=area===1,fair=area===3;
    const amount=clamp((Math.max(x,z)-150)/30)*clamp(Math.abs(z-x)/30);
    particles.visible=(snow||fair||area===4)&&amount>0;
    if(!particles.visible)return;
    if(last!==area){
      last=area;
      for(let i=0;i<count;i++) particles.setColorAt(i,palette[snow?0:fair?1+i%3:4]);
      particles.instanceColor.needsUpdate=true;
    }
    particles.material.opacity=amount*(snow ? .95 : fair ? .82 : .45);
    const n=particles.count=snow?count:fair?56:40;
    for(let i=0;i<n;i++){
      const u=i*13.236, drift=t*(snow?1.4:fair?2.9:9);
      const y=snow||fair?wrap(u*.368-t*(2.5+i%5*.44),13):1+Math.sin(u+t);
      work.position.set(p.x+wrap(u+drift-p.x,46)-23,y,p.z+wrap(u*1.738-p.z,57)-32);
      work.rotation.set(snow?-.78:t*2+u,0,t+u);
      const r=.09+.044*(i%4);
      work.scale.set(snow ? r : fair ? .3 : .45,snow?r:.15,1);work.updateMatrix();particles.setMatrixAt(i,work.matrix);
    }
    particles.instanceMatrix.needsUpdate=true;
  };
}

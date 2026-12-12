import * as T from 'three'

// All effects live in the reusable fleet, with local +Z pointing back
// toward the camera. The cart's scale also drives the props and particles.
const pi=Math.PI,tau=pi*2,{sin,cos}=Math
const white=0xfff8df, cola=0x61221b,amber=0xf47c1e, candy=0xf02235
const blue=0x15213f, chrome=0xabc7e0, gold=0xffbd21, light=0xfffded
const clamp=x=>Math.min(1,Math.max(0,x))

// Bake a prop down to a single vertex-coloured geometry before instancing.
class Prop {
  xyz=[];normals=[];rgb=[];ix=[]
  add(shape,tone,x,y,z,rx=0,ry=0,rz=0){
    shape.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)))
    shape.translate(x,y,z)
    const attr=shape.attributes,base=this.xyz.length/3,c=new T.Color(tone)
    this.xyz.push(...attr.position.array);this.normals.push(...attr.normal.array)
    for(let j=0;j<attr.position.count;j++)this.rgb.push(c.r,c.g,c.b)
    for(let j=0,n=shape.index?.count??attr.position.count;j<n;j++)
      this.ix.push(base+(shape.index?shape.index.getX(j):j))
    shape.dispose()
  }
  box(c,x,y,z,w,h,d,a=0){this.add(new T.BoxGeometry(w,h,d),c,x,y,z,0,0,a)}
  cylinder(c,z,r,R,h,n=14){
    this.add(new T.CylinderGeometry(R,r,h,n),c,0,0,z,pi*.5)
  }
  end(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.ix)
    return g
  }
}

// A contoured soda bottle, long axis tilted down and toward the viewer.
// The red wrapper carries a wavy white sash and three rising fizz dots.
function bottle(){
  const b=new Prop()
  b.cylinder(cola,-.416,.154,.218,.112)
  b.cylinder(0x932c18,-.314,.218,.185,.096)
  b.cylinder(cola,-.231,.185,.213,.077)
  b.cylinder(candy,-.027,.216,.216,.343)
  b.cylinder(0xb02130,.138,.219,.22,.036)
  b.cylinder(cola,.206,.217,.205,.117)
  b.cylinder(0x8b3821,.348,.205,.083,.176)
  b.cylinder(cola,.487,.083,.08,.11)
  b.cylinder(candy,.527,.097,.096,.052)
  b.cylinder(0xffcf75,.565,.105,.103,.038)
  b.cylinder(cola,.587,.078,.078,.012)
  for(const z of [-.186,.124])b.cylinder(white,z,.221,.221,.018)
  // White lettering follows the cylinder. Top of the lettering points
  // toward the base of the inverted bottle so it reads from chase view.
  const glyphs=['ade','acde','de','acef']
  for(let j=0;j<4;j++){
    const cx=(j-1.5)*.103
    for(const key of glyphs[j]){
      const horizontal='adf'.includes(key)
      const a=(cx+(key==='e'?-.033:key==='c' ? .033 : 0))/.221
      const z=-.042+(key==='a'?-.069:key==='d' ? .069 : key==='f' ? .013 : 0)
      b.box(light,.221*sin(a),.221*cos(a),z,horizontal ? .081 : .023,.011,horizontal ? .024 : .143,-a)
    }
  }
  b.box(0xffc17c,-.139,.134,.231,.036,.026,.113,.44)
  return b.end()
}

function paperRoll(){
  const b=new Prop()
  b.cylinder(0xd3dbea,-.027,.216,.216,.339,16)
  b.cylinder(white,0,.225,.225,.291,16)
  b.cylinder(0xfffdfa,.145,.222,.222,.03,16)
  b.cylinder(0xe3d9d1,.162,.153,.153,.009,16)
  b.cylinder(white,.17,.143,.143,.009,16)
  b.cylinder(0xc78a50,.178,.107,.107,.015)
  b.cylinder(0x653323,.188,.08,.08,.008)
  b.box(0xe1ebef,.204,0,.085,.033,.147,.104)
  return b.end()
}

function horseshoe(){
  const b=new Prop(),u=new T.Shape()
  u.moveTo(-.451,.16)
  u.lineTo(-.451,-.076)
  u.absarc(0,-.076,.451,pi,tau,false)
  u.lineTo(.451,.16);u.lineTo(.209,.16);u.lineTo(.209,-.076)
  u.absarc(0,-.076,.209,tau,pi,true)
  u.lineTo(-.209,.16);u.closePath()
  b.add(new T.ExtrudeGeometry(u,{depth:.181,bevelThickness:.025,bevelSize:.022,
    bevelSegments:2,curveSegments:10}),0xff1335,0,0,-.091)
  for(const s of [-1,1]){
    b.box(blue,.33*s,.16,0,.301,.063,.247)
    b.box(chrome,.33*s,.292,0,.298,.207,.259)
    b.box(light,.33*s,.314,.131,.258,.071,.008)
    b.box(0x536484,.33*s,.409,0,.304,.045,.269)
    b.box(0xf6fffc,.33*s,.441,0,.254,.023,.213)
  }
  b.box(0xff9382,-.392,.01,.12,.041,.173,.008)
  b.box(0xffbcad,-.38,-.16,.119,.042,.068,.009,.14)
  return b.end()
}

// One indexed stream for all flowing paper, jets, attraction waves and
// transformation rings. Positions are in the fleet's coordinate space.
function stream(group){
  // Eight racers with all four effects use 6,272 vertices and 17,664 indices.
  const g=new T.BufferGeometry(),capacity=8192
  const pos=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage)
  const rgb=new T.BufferAttribute(new Uint8Array(3*capacity),3,true).setUsage(T.DynamicDrawUsage)
  const index=new T.BufferAttribute(new Uint16Array(3*capacity),1).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',pos);g.setAttribute('color',rgb);g.setIndex(index)
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  mesh.frustumCulled=false;mesh.visible=false
  group.add(mesh)
  const v=new T.Vector3(),swatch=new Map(),tint=new T.Color()
  let verts=0,indices=0,mat
  function vertex(x,y,z,c){
    if(!swatch.has(c)){
      tint.set(c)
      swatch.set(c,[Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255)])
    }
    v.set(x,y,z).applyMatrix4(mat)
    pos.setXYZ(verts,v.x,v.y,v.z)
    rgb.array.set(swatch.get(c),verts*3);verts++
  }
  function join(){
    const a=verts-4,ix=index.array
    ix[indices++]=a;ix[indices++]=a+1;ix[indices++]=a+2
    ix[indices++]=a+2;ix[indices++]=a+1;ix[indices++]=a+3
  }
  function commit(){
    mesh.visible=indices>0
    if(mesh.visible){
      g.setDrawRange(0,indices)
      for(const a of [pos,rgb,index]){
        a.clearUpdateRanges()
        a.addUpdateRange(0,a===index?indices:verts*3)
        a.needsUpdate=true
      }
    }
    verts=indices=0
  }
  return {vertex,join,space:m=>{mat=m},commit}
}

export function cartFX(fleet){
  const group=new T.Group()
  group.name='Cart power-ups'
  fleet.add(group)
  const foam=new T.MeshLambertMaterial({emissive:0x281916})
  const gloss=new T.MeshPhongMaterial({vertexColors:true,specular:0x41405a,shininess:27})
  const pose=new T.Matrix4(),scratch=new T.Object3D(),tint=new T.Color()
  const pools=[]
  let space=pose
  function batch(geometry,capacity,material=gloss){
    const m=new T.InstancedMesh(geometry,material,capacity)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled=false;m.visible=false;m.count=0
    group.add(m);pools.push(m)
    return (x,y,z,w,h,d,rx=0,ry=0,rz=0,color)=>{
      scratch.position.set(x,y,z);scratch.scale.set(w,h,d);scratch.rotation.set(rx,ry,rz,'YXZ')
      scratch.updateMatrix();scratch.matrix.premultiply(space)
      m.setMatrixAt(m.count,scratch.matrix)
      if(color!==undefined)m.setColorAt(m.count,tint.set(color))
      m.count++
    }
  }
  const soda=batch(bottle(),16),roll=batch(paperRoll(),8),magnet=batch(horseshoe(),8)
  const flare=batch(new T.IcosahedronGeometry(1,0),512,foam)
  const streamers=stream(group)
  const {vertex:pt,join}=streamers
  const jetWorld=new T.Matrix4(),jetLocal=new T.Object3D()
  // An effect matrix can be nested in a moving car. The parent renderer
  // still owns all world-space placement, steering, jump and growth.
  function frame(m){space=m;streamers.space(m)}

  function fizz(t,left,turn){
    const taper=.4+.6*clamp(left*6)
    for(let s=-1;s<2;s+=2){
      const angle=.45+.058*sin(16*t+s),yaw=s*.158
      soda(.877*s,1.174,.711,1,1,1,angle,yaw)
      jetLocal.position.set(.877*s,1.174,.711)
      jetLocal.rotation.set(angle,yaw,0,'YXZ');jetLocal.updateMatrix()
      jetWorld.multiplyMatrices(pose,jetLocal.matrix)
      frame(jetWorld)
      // The dark syrup breaks up after a short jet. Foamy bubbles
      // expand and split into separate droplets behind the bottles.
      for(let j=0;j<3;j++){
        for(let i=0;i<=12;i++){
          const u=i/12,a=t*18-4*u+j*2.094
          const x=cos(a)*(.017+.132*u)-turn*.17*u*u
          const y=sin(a)*(.025+.054*u)+.107*u-.109*u*u
          const z=.585+u*taper*(1.136+.174*cos(25*t+j))
          const r=(.047+.086*u)*(1-u**3)*taper
          const top=j===0?0xffe5af:j===1?0xb85b2b:0x873913
          pt(x-r,y-.027,z,j===0?0xf3b364:j===1?cola:0x592214)
          pt(x+r,y+.027,z,top)
          if(i)join()
        }
      }
      for(let j=0;j<24;j++){
        const u=(t*(2.31+j%4*.124)+.618*j)%1,a=j*3.65+u*1.14
        const r=(.055+.102*(j%7)/6)*(.6+.58*sin(pi*u)-.59*u*u)
        flare(sin(a)*u*.446-turn*.234*u*u,.103+cos(a)*u*.27-.11*u*u,
          .617+u*1.972*taper,r,r,r*(1.02+.13*(j%4)),a,0,0,j%5===1?0xb25727:j%5===3?0xffc77b:white)
      }
      frame(pose)
    }
  }

  function wrapped(t,left,turn){
    const time=1.8-left
    // A superellipse fits the rectangular basket without wrapping the
    // face. The second, narrower pass goes around the rider's jacket.
    const unwind=clamp(left/.27)
    const cut=clamp(time*9)
    for(let j=0;j<2;j++){
      const count=j?32:52
      for(let i=0;i<=count;i++){
        const u=i/count,a=-1.04+u*(j?7.94:13.54)
        const sx=sin(a),sz=cos(a)
        const x=(j?.603:.76)*Math.sign(sx)*Math.sqrt(Math.abs(sx))
        const z=(j?.497:1.185)*Math.sign(sz)*Math.sqrt(Math.abs(sz))+(j?.41:.046)
        const y=(j?1.373+.218*u:.646+.744*u)+.044*sin(2*a+t*3)+.029*x
        const w=(j?.088:.111)*unwind*clamp(1+14*(cut-u))
        pt(x,y-w,z,i%7===0?0xd7deee:0xe6ecff)
        pt(x,y+w,z,0xfffffc)
        if(i)join()
      }
    }
    roll(-.816,1.387,.69,1,1,1,-.29,-.42,t*10)
    for(let s=-1;s<2;s+=2){
      for(let i=0;i<=22;i++){
        const u=i/22,phase=9.1*u-t*15+s
        const x=s*(.69+u*.628)+.114*u*cos(phase)-.194*turn*u
        const y=1.373+.119*s-u*(.22+.163*s)+.146*sin(phase)*u
        const z=.831+u*(1.828+.247*s)
        const w=.108*unwind,wx=w*cos(phase*.87),wy=w*sin(phase*.87)
        pt(x-wx,y-wy,z,0xcbd6ed);pt(x+wx,y+wy,z+.053,light)
        if(i)join()
      }
    }
  }

  function attraction(t,left){
    const h=.983+.043*sin(t*8),k=.78+.22*clamp(left*5)
    magnet(0,h,1.269,k,k,k,-.3,.167*sin(t*5),.061*sin(t*4))
    for(let s=-1;s<2;s+=2){
      for(let j=0;j<3;j++){
        const u=1-((t*1.76+j/3)%1)
        const w=.031*sin(pi*u),r=.566+1.224*u
        for(let i=0;i<=11;i++){
          const a=i/11,x=s*r*(.726+.39*sin(a*pi)),z=1.221-a*(.82+u*2.43)
          const y=h+.44+.207*sin(a*pi)+.049*cos(7*t)
          pt(x-w,y,z,j===0?0xffc418:0x42ebff);pt(x+w,y+.03,z,light)
          if(i)join()
        }
      }
      // Short jagged lightning bolts at each pole, kept out of the face.
      const z=1.209
      for(let i=0;i<4;i++){
        const x=s*(.34+[0,.167,.146,.285][i])
        const y=h+.42+i*(.084+.015*sin(32*t+s))
        pt(x-.034,y,z,gold);pt(x+.034,y,z,0xfffa9a)
        if(i)join()
      }
    }
  }

  function giantAura(t,left){
    const q=clamp(left/.37)
    for(let j=0;j<6;j++){
      const inner=j<3
      for(let i=0;i<=16;i++){
        const u=i/16,a=t*(inner?2.34:-1.85)+j*tau/3+u*1.882
        const r=inner?1.093:1.316,h=(inner?.151:.097)+.03*sin(3*t+a*2)
        const l=q*(.123-.109*u)
        pt((r-l)*cos(a),h,(r-l)*sin(a)*1.203,inner?0xff6418:gold)
        pt(r*cos(a),h+.041,r*sin(a)*1.203,inner?0xffe957:light)
        if(i)join()
      }
    }
    for(let j=0;j<15;j++){
      const a=j*2.399+t*.594,u=(t*1.15+j*.171)%1,r=.056*sin(pi*u)*q
      flare(1.13*sin(a),.095+u*1.46,1.228*cos(a),r,r*(2.63-u),r,0,a,.013,j%2?gold:light)
    }
  }

  function apply(state,obj,t){
    if(!state||!obj?.root.visible||state.launch||state.complete||state.intro)return
    const {cola=0,wrap=0,magnet=0,giant=0,steer=0}=state
    if(!(cola>0||wrap>0||magnet>0||giant>0))return
    const {position,quaternion,scale}=obj.root
    pose.compose(position,quaternion,scale)
    frame(pose)
    if(cola>0)fizz(t,cola,steer)
    if(wrap>0)wrapped(t,wrap,steer)
    if(magnet>0)attraction(t,magnet)
    if(giant>0)giantAura(t,giant)
  }
  return function update(p,cart,bots,t,dt){
    for(const m of pools)m.count=0
    if(!p.intro){
      apply(p,cart,t)
      for(let i=0;i<bots.length;i++)apply(p.bots?.[i],bots[i],t+i*.177)
    }
    for(const m of pools){
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
    streamers.commit()
  }
}

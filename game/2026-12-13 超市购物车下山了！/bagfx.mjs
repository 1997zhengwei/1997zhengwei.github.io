import * as T from 'three'

// Travelling light. One geometry per effect, including all the coloured inlays.
// Positions are local to each station, so a new race needs no GPU allocation.
const {sin,cos,PI}=Math,TAU=PI*2
const gold=0xffbc19,sun=0xfff585,cream=0xfffdea,bronze=0xc6620d,
  plum=0x43126f,ink=0x281245,violet=0x8428ec,magenta=0xfe369f,lightPink=0xffadf7,white=0xffffff
const cube=new T.BoxGeometry()
const orb=new T.SphereGeometry(1,10,5)
const rod=new T.CylinderGeometry(1,1,1,7)
const up=new T.Vector3(0,1,0)
function model(){
  const position=[],rgb=[],indices=[]
  const vec=new T.Vector3(),q=new T.Quaternion(),c=new T.Color()
  function insert(g,color,x,y,z,w=1,h=1,d=1,rotation=0){
    if(rotation?.isQuaternion)q.copy(rotation)
    else q.setFromAxisAngle(new T.Vector3(0,0,1),rotation)
    const a=g.attributes.position,offset=position.length/3
    c.set(color)
    for(let j=0;j<a.count;j++){
      vec.set(a.getX(j)*w,a.getY(j)*h,a.getZ(j)*d).applyQuaternion(q)
      position.push(vec.x+x,vec.y+y,vec.z+z)
      rgb.push(c.r,c.g,c.b)
    }
    for(let j=0;j<(g.index||a).count;j++)indices.push(offset+(g.index?g.index.getX(j):j))
  }
  function face(color,...points){
    const offset=position.length/3
    for(const [x,y,z,tint] of points){
      c.set(tint??color)
      position.push(x,y,z);rgb.push(c.r,c.g,c.b)
    }
    indices.push(offset,offset+1,offset+2)
    if(points.length===4)indices.push(offset,offset+2,offset+3)
  }
  function line(color,a,b,r){
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const length=v.length()
    insert(rod,color,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,length+.007,r,q.setFromUnitVectors(up,v.normalize()))
  }
  function done(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(indices);g.computeVertexNormals()
    return g
  }
  return {insert,face,line,done,ball:(...a)=>insert(orb,...a),box:(...a)=>insert(cube,...a)}
}

function tote(){
  const {insert,face,ball,line,done}=model()
  // Rolled lip, folded sides and reinforced bottom. The handles attach at
  // brass eyelets, with a separate inside wall visible from the chase camera.
  const layers=[
    [-.685,.644,.293,0x54029f],[-.638,.704,.337,gold],[-.587,.716,.344,sun],
    [-.546,.719,.345,0x530eed],[.522,.803,.345,0xd047ff],
    [.535,.828,.36,bronze],[.613,.84,.372,gold],[.649,.812,.35,sun]
  ]
  function edge(i){
    const [y,w,b,tint]=layers[i],r=.078
    return [[-w+r,y,b,tint],[w-r,y,b,tint],[w,y,b-r,tint],[w-.057,y,0,tint],[w,y,-b+r,tint],
      [w-r,y,-b,tint],[-w+r,y,-b,tint],[-w,y,-b+r,tint],[-w+.057,y,0,tint],[-w,y,b-r,tint]]
  }
  for(let i=0;i<layers.length-1;i++){
    const lo=edge(i),hi=edge(i+1)
    for(let j=0;j<lo.length;j++){
      const k=(j+1)%lo.length
      if(i===3&&j!==0&&j!==5){
        const tint=[1,4,6,9].includes(j)?0xe879ff:[2,7].includes(j)?plum:violet
        face(tint,...[lo[j],lo[k],hi[k],hi[j]].map(p=>p.slice(0,3)))
      }else face(0,lo[j],lo[k],hi[k],hi[j])
    }
  }
  face(ink,[-.796,.573,-.34],[.796,.573,-.34],[.796,.573,.34],[-.796,.573,.34])
  face(plum,[-.64,-.683,-.31],[-.64,-.683,.31],[.64,-.683,.31],[.64,-.683,-.31])
  const arc=new T.TorusGeometry(.386,.059,6,14,PI)
  for(const side of [-1,1]){
    const z=side*.308
    insert(arc,gold,0,.693,z)
    for(const sign of [-1,1]){
      const x=sign*.386
      line(gold,[x,.453,side*.405],[x,.704,z],.057)
      ball(plum,x,.457,.361*side,.104,.092,.026)
      ball(gold,x,.457,.387*side,.086,.081,.036)
      ball(sun,x-.014,.48,.422*side,.041,.034,.02)
    }
  }
  // Extruded, hand-lettered question mark. Its large flat faces retain
  // their ivory/gold contrast on the neon and night courses as well.
  const mark=new T.Shape()
  mark.moveTo(-.354,.142)
  mark.bezierCurveTo(-.393,.561,.374,.598,.363,.164)
  mark.bezierCurveTo(.365,-.075,.095,-.049,.095,-.184)
  mark.lineTo(-.108,-.184)
  mark.bezierCurveTo(-.108,.069,.132,.036,.132,.177)
  mark.bezierCurveTo(.132,.304,-.116,.306,-.126,.142)
  mark.closePath()
  const glyph=new T.ShapeGeometry(mark,10)
  insert(glyph,plum,0,-.028,.362,1.24,1.179)
  insert(glyph,gold,0,-.011,.381,1.11,1.068)
  insert(glyph,white,0,.002,.398)
  ball(plum,-.009,-.373,.368,.159,.156,.016)
  ball(gold,-.009,-.369,.388,.126,.13,.019)
  ball(white,-.009,-.35,.406,.116,.115,.021)
  for(const k of [-1,1]){
    const x=k*.534,y=k*.139-.088
    face(lightPink,[x-.083,y,.356],[x,y+.158,.356],[x+.083,y,.356],[x,y-.158,.356])
    ball(sun,k*.512,-.363,.35,.045,.046,.014)
  }
  return done()
}

function prank(){
  const {line,face,ball,insert,box,done}=model()
  // The prank variant has a curled golden skin and a little bandit mask.
  // Rounded ends and contrasting outlines keep it distinct from stray fruit.
  for(let j=0;j<5;j++){
    const a=j*TAU/5+.067,u=sin(a),v=cos(a)
    const knot=(r,h,w)=>[r*u+w*v,h,r*v-w*u]
    const profile=[[.078,.339,.142],[.36,.071,.195],[.644,.043,.17],[.837,.139,.108],[.942,.301,.055],[.948,.361,.024]]
    for(let i=0;i<profile.length-1;i++){
      const [r,h,w]=profile[i],[r1,h1,w1]=profile[i+1]
      for(const k of [-1,1]){
        const b=knot(r,h,k*w),c=knot(r1,h1,k*w1)
        face(i===4?bronze:k===1?sun:0xffdf27,knot(r,h+.047,0),b,c,knot(r1,h1+.047,0))
        face(i===4?ink:0xff9420,b,knot(r,h-.066,k*w),knot(r1,h1-.066,k*w1),c)
      }
    }
  }
  insert(new T.CylinderGeometry(.145,.394,.533,12),0xffdb16,0,.421,0)
  ball(0xffd619,0,.434,0,.376,.351,.369)
  line(gold,[0,.58,0],[-.101,.926,-.078],.154)
  line(0x76332a,[-.101,.926,-.078],[-.127,1.008,-.099],.161)
  ball(plum,0,.541,.081,.414,.191,.356)
  ball(ink,0,.538,.335,.365,.161,.142)
  for(const side of [-1,1]){
    ball(white,.153*side,.55,.483,.122,.093,.055,.33*side)
    ball(ink,.126*side,.548,.534,.042,.071,.026)
    box(plum,.153*side,.644,.482,.281,.067,.044,.365*side)
    box(ink,.06*side,.307,.376,.139,.027,.033,.351*side)
  }
  face(violet,[.253,.536,-.094],[.543,.846,-.239],[.638,.68,-.081])
  face(magenta,[.261,.511,-.095],[.727,.503,-.158],[.583,.385,-.047])
  return done()
}
function caution(){
  const {face,done}=model()
  const at=(a,r,h=0)=>[r*cos(a),h,r*sin(a)]
  for(let j=0;j<12;j++){
    const start=TAU*j/12
    for(let k=0;k<4;k++){
      const a=start+.111*k,b=a+.111
      face(0x99335a,at(a,1.461),at(b,1.461),at(b,1.66),at(a,1.66))
      face(j%2?0xff5956:0xff9841,at(a,1.487,.009),at(b,1.487,.009),at(b,1.635,.009),at(a,1.635,.009))
    }
    if(!(j%3)){
      face(0xffe687,at(start-.116,1.44,.009),at(start+.116,1.44,.009),at(start,1.184,.009))
    }
  }
  return done()
}
function twinkle(){
  const {face,done}=model()
  const pt=j=>[sin(j*PI/4)*(j%2?.297:.81),cos(j*PI/4)*(j%2?.297:1),0]
  for(let j=0;j<8;j++)face(white,[0,0,.091],pt(j),pt(j+1))
  return done()
}

function contact(){
  const g=new T.BufferGeometry(),points=[],colors=[],ids=[]
  const c=new T.Color(0x361040)
  for(const [r,alpha] of [[0,.46],[.421,.33],[.736,.16],[1,0]]){
    for(let i=0;i<20;i++){
      points.push(r*sin(i*TAU/20),0,r*cos(i*TAU/20))
      colors.push(c.r,c.g,c.b,alpha)
    }
  }
  for(let j=0;j<3;j++)for(let i=0;i<20;i++){
    const a=i+20*j,b=(i+1)%20+20*j
    ids.push(a,a+20,b,b,a+20,b+20)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  g.setIndex(ids)
  return g
}
const flashes=[cream,0xffbe10,0xffde4e,0xf292ff,0xb069ff,0xfff3a0]
const unit=x=>Math.min(1,Math.max(0,x))
export function bagFX(scene,track){
  const lit=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.49,
    metalness:.073,emissive:0x4e1476,emissiveIntensity:.106})
  const plain=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
  const shadowMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
  const list=[],matrix=new T.Object3D(),color=new T.Color()
  function pool(name,geometry,capacity,material=lit){
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.name=name;mesh.frustumCulled=false;mesh.count=0;mesh.visible=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh);list.push(mesh)
    return mesh
  }
  const bags=pool('Mystery bags',tote(),12),traps=pool('Prank peels',prank(),24)
  const rings=pool('Prank radius',caution(),24,plain)
  const glints=pool('Bag stars',twinkle(),108,plain)
  const contactShadows=pool('Prize shadows',contact(),36,shadowMat)
  function emit(batch,x,y,z,w,h,d,pitch=0,yaw=0,roll=0,tint){
    const at=batch.count
    if(at===batch.instanceMatrix.count)return
    matrix.position.set(x,y,z)
    matrix.rotation.set(pitch,yaw,roll,'XYZ')
    matrix.scale.set(w,h,d);matrix.updateMatrix()
    batch.setMatrixAt(at,matrix.matrix)
    if(tint!==undefined)batch.setColorAt(at,color.set(tint))
    batch.count++
  }
  const {y,world,stairs}=track
  const grade=s=>Math.atan((y(s+1)-y(s-1))*.5)
  const heading=(s,d)=>-Math.atan((world(s+1,d)-world(s-1,d))*.5)
  function floor(s,d){
    if(stairs?.some(([a,b,k])=>s>=a&&s<b&&d*k>.25))return y(Math.floor(s))+.047
    return y(s)
  }
  // Seeded by bag station and elapsed race time. No hit-state cache survives
  // a restart. Stars follow the pickup briefly as it clears the chase camera.
  function explode(p,o,age){
    const k=age/.43,fade=unit((1-k)*2.38)
    const station=o.s+Math.max(0,p.s-o.s)*.836
    const x=world(station,o.d),ground=y(station)
    for(let j=0;j<22;j++){
      const a=j*2.39996+o.s
      const radius=.39+Math.sqrt(k)*(1.16+(j%6)*.242)
      const h=1.46+(3.6+(j%7)*1.44)*age-15*age*age
      const size=(.087+(j%4)*.032)*fade
      emit(glints,x+cos(a)*radius,ground+h,-station+sin(a)*radius*.746,
        size,size,size,-.35,.53*sin(a),a+age*7,flashes[j%6])
    }
  }
  return function update(p,t,dt){
    for(const group of list)group.count=0
    for(const o of p.bags||[]){
      const {s,d}=o,delta=s-p.s
      if(o.taken){
        const age=p.time-o.when
        if(age>=0&&age<.43&&Math.abs(delta)<30)explode(p,o,age)
        continue
      }
      if(delta< -3||delta>120)continue
      const x=world(s,d),base=floor(s,d),z=-s
      const phase=t*3.27+s*.418+d*.293
      const yaw=heading(s,d)+.441*sin(.638*phase)
      const h=base+1.331+.126*sin(phase)
      // Keep the front readable at speed and shrink before crossing the lens.
      const scale=.95*unit((delta+1.12)/2.41)
      if(scale<=0)continue
      emit(bags,x,h,z,scale,scale,scale,-.228,yaw,.091*sin(phase*.73))
      emit(contactShadows,x,base+.052,z,1.19*scale,1,.62*scale,grade(s))
      for(let i=0;i<6;i++){
        const a=.51*phase+i*TAU/6
        const size=(.051+.127*Math.pow(.5+.5*cos(a*2+phase),3))*scale
        emit(glints,x+1.201*cos(a)*scale,h+1.128*sin(a)*scale,z+.223*cos(2*a),
          size,size,size,-.29,0,a*.247,i%2?cream:0xffd32a)
      }
    }
    for(const o of p.peels||[]){
      const {s,d,life,age}=o,delta=s-p.s
      if(life<=0||delta< -5.46||delta>120)continue
      const k=unit(age/.34),hop=3.17*k*(1-k)
      const x=world(s,d),base=floor(s,d),z=-s,pitch=grade(s)
      const scale=unit((delta+5.46)/2.9)*unit(life*6)
      const size=scale*(.8+.2*k+.107*sin(k*PI))
      emit(traps,x,base+.059+hop,z,size,size,size,pitch,heading(s,d)+TAU*(k-1),.17*sin(k*TAU))
      emit(contactShadows,x,base+.064,z,.973*scale,1,.744*scale,pitch)
      // Match the 1.65 m half-width. The thin segmented edge leaves the
      // surface and neighbouring pick-ups unobscured.
      emit(rings,x,base+.084,z,scale,1,.716*scale,pitch,0,0,life<1&&sin(16*t)<0?0xff9697:white)
    }
    for(const mesh of list){
      mesh.visible=mesh.count>0
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      }
    }
  }
}

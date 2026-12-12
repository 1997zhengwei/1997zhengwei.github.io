// The tomato market. All meshes built from local primitives in cart coordinates.
// Axes: wheels on y=0, cart downhill towards -Z. The stowaway sits facing +Z.
import * as T from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

const PI = Math.PI, TAU = 2*PI
const ink = '#21283c', rubber = '#22213a', white = '#fff7df', steel = '#94a7bc', glint = '#e3f6ff'
const blue = '#244687', red = '#f33237', scarlet = '#b81930', skin = '#ffbe52'
const mint = '#09b7a3', darkMint = '#087976', yellow = '#ffae16', lime = '#84ce2f'
const vec = (...a)=>new T.Vector3(...a)
const clamp = (x,a,b)=>Math.max(a,Math.min(x,b))

// Bake the stationary pieces of each moving part together, including vertex
// colors. No skeletal library or material groups needed for the wire basket.
class Part {
  p=[]; n=[]; c=[]; indices=[]
  add(g,col,xyz,angles=[0,0,0]){
    if (angles.isQuaternion) g.applyQuaternion(angles)
    else g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angles)))
    g.translate(...xyz)
    const offset=this.p.length/3, a=g.attributes, tint=new T.Color(col)
    for (let i=0;i<a.position.count;i++){
      this.p.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i))
      this.n.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i))
      this.c.push(tint.r,tint.g,tint.b)
    }
    const count = g.index?.count ?? a.position.count
    for(let i=0;i<count;i++)this.indices.push(offset+(g.index?g.index.getX(i):i))
    g.dispose()
    return this
  }
  box(x,y,z,w,h,d,c,r=0,rot){
    return this.add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,[x,y,z],rot)
  }
  ball(x,y,z,w,h,d,c,rot,n=10){
    return this.add(new T.SphereGeometry(1,n,Math.max(5,n>>1)).scale(w,h,d),c,[x,y,z],rot)
  }
  tube(a,b,r,c,n=7,top=r,open=false){
    const p=vec(...a), q=vec(...b), axis=q.clone().sub(p)
    return this.add(new T.CylinderGeometry(top,r,axis.length(),n,1,open),c,p.lerp(q,.5).toArray(),
      new T.Quaternion().setFromUnitVectors(vec(0,1,0),axis.normalize()))
  }
  face(x,y,z,r,c,n=18){
    return this.tube([x,y,z-.008],[x,y,z+.008],r,c,n)
  }
  mesh(parent,mat){
    const g=new T.BufferGeometry()
    for(const [key,arr] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(key,new T.Float32BufferAttribute(arr,3))
    g.setIndex(this.indices)
    const m=new T.Mesh(g,mat)
    parent.add(m)
    return m
  }
}

function tomato(p,x,y,z,r){
  p.ball(x,y,z,r,.91*r,.24*r,red)
  for(let i=-1;i<=1;i++)p.ball(x+i*r*.34,y+.79*r,z+.15*r,.24*r,.45*r,.12*r,darkMint,[0,0,-.99*i])
  p.ball(x-.4*r,y+.25*r,z+.23*r,.13*r,.23*r,.04*r,white,[0,0,-.4])
}
function blossom(p,x,y,z,r,c=white) {
  for(let k=0;k<5;k++){
    const a=k*TAU/5
    p.ball(x+r*Math.cos(a)*.56,y+r*Math.sin(a)*.56,z,.51*r,.32*r,.005,c,[0,0,a],6)
  }
  p.ball(x,y,z+.005,.31*r,.31*r,.008,yellow)
}
function sub(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}

function basket(parent,mat){
  const p=new Part()
  // Tapered basket with a tubular rolled lip and folded rear gate.
  const corners=(u)=>[.514+u*.106,.651+u*.628,-.926-u*.095,.676+u*.129]
  for(let j=0;j<6;j++){
    const [w,y,f,b]=corners(j/5),r=j===5?.034:j===0?.024:.012
    const col=j===5?red:j%2?steel:glint
    for(const x of [-w,w])p.tube([x,y,f],[x,y,b],r,col)
    for(const z of [f,b])p.tube([-w,y,z],[w,y,z],r,col)
  }
  for(const s of [-1,1]){
    for(let i=0;i<=14;i++){
      const a=i/14
      p.tube([s*.514,.65,-.926+1.602*a],[s*.62,1.28,-1.021+1.826*a],i%14?.012:.024,i%3===0?glint:steel)
    }
    p.tube([s*.57,1.28,-1.022],[s*.62,1.28,-.935],.042,scarlet)
    p.tube([s*.62,1.28,-1.02],[s*.62,1.28,-.83],.043,red)
    p.tube([s*.53,.38,.79],[s*.625,1.343,.988],.038,steel)
    p.tube([s*.52,.38,.79],[s*.52,.65,.625],.033,steel)
    p.tube([s*.52,.38,.79],[s*.482,.65,-.643],.038,steel)
    p.tube([s*.45,.352,-.846],[s*.52,.352,.8],.045,glint)
    p.tube([s*.45,.352,-.846],[s*.49,.65,-.67],.03,steel)
    p.tube([s*.62,1.28,.803],[s*.62,1.347,.988],.041,scarlet)
    p.box(s*.621,1.345,.984,.105,.119,.129,red,.026)
    p.box(s*.585,1.025,-.3,.032,.291,.49,red,.015)
    p.box(s*.606,1.027,-.3,.015,.164,.164,white,0,[.74,0,0])
  }
  for(let i=1;i<10;i++){
    const a=i/5-1
    p.tube([.514*a,.651,.676],[.62*a,1.279,.805],.013,glint)
    p.tube([.514*a,.651,-.926],[.62*a,1.279,-1.021],.013,steel)
    p.tube([.5*a,.351,-.81],[.5*a,.351,.78],.012,steel)
  }
  for(const z of [-.826,.785])p.tube([-.51,.353,z],[.51,.353,z],.034,steel)
  p.tube([-.64,1.346,.983],[.64,1.346,.983],.051,red,12)
  for(const s of [-1,1]){
    p.tube([s*.545,1.346,.983],[s*.578,1.346,.983],.052,white)
    p.tube([s*.333,1.346,.983],[s*.367,1.346,.983],.052,white)
  }
  p.box(0,.65,-.13,1.02,.048,1.6,steel,.021)
  p.box(0,.943,.32,.77,.075,.68,scarlet,.023)
  p.box(0,1.049,.777,.71,.281,.063,scarlet,.03,[.18,0,0])
  p.box(0,1.056,.808,.652,.234,.02,white,.01,[.18,0,0])
  tomato(p,0,1.054,.843,.096)
  for(let s of [-1,1])for(let j of [-1,1])
    p.box(s*.199,1.056+j*.026,.839,.137,.022,.01,red)
  p.mesh(parent,mat)
}

function caster(root,mat,s,f){
  const pivot=sub(root,s*(f<0?.445:.504),.156,f*(f<0?.817:.758))
  const fork=new Part(),tire=new Part()
  fork.tube([0,.141,0],[0,.216,0],.078,steel,9)
  for(let a of [-1,1]){
    fork.box(a*.083,.065,.031,.022,.218,.1,glint,.01,[-.31,0,0])
    fork.tube([a*.094,0,.049],[a*.108,0,.049],.034,ink,9)
  }
  fork.mesh(pivot,mat)
  tire.tube([-.064,0,0],[.064,0,0],.156,rubber,16)
  tire.tube([-.068,0,0],[.068,0,0],.105,red,16)
  tire.tube([-.076,0,0],[.076,0,0],.056,glint,10)
  for(let a of [-1,1])tire.box(a*.071,.073,0,.006,.032,.028,white)
  const spin=tire.mesh(pivot,mat);spin.position.z=.049
  return {pivot,spin,f,s}
}

function groceries(root,mat){
  const arr=[]
  function place(p,x,y,z,tilt){
    const mesh=p.mesh(root,mat)
    mesh.position.set(x,y,z)
    arr.push({mesh,x,y,z,tilt,lost:-1})
  }
  // Popped cork, diamond-cut crust, striped rind, folded carton, cereal box, pineapple.
  let p=new Part()
  p.tube([0,-.236,0],[0,.087,0],.11,'#dc3044',10)
  p.tube([0,.087,0],[0,.169,0],.11,red,10,.063)
  p.tube([0,.169,0],[0,.26,0],.063,scarlet,10)
  p.tube([0,.226,0],[0,.269,0],.074,yellow,10)
  p.tube([0,-.155,0],[0,.03,0],.114,white,10)
  tomato(p,0,-.066,.108,.067)
  place(p,.427,1.189,-.052,-.08)

  p=new Part().box(0,0,0,.307,.61,.214,'#fc7e23',.02)
  p.box(0,.146,.115,.306,.123,.018,red)
  for(let i=-1;i<=1;i++)p.face(i*.08,.146,.126,.028,white,7)
  tomato(p,0,-.067,.115,.117)
  place(p,-.306,1.179,-.26,.1)

  p=new Part().ball(0,0,0,.292,.298,.306,'#087241',undefined,14)
  for(let i=0;i<8;i++){
    const a=i*PI/4
    p.ball(.215*Math.sin(a),0,.224*Math.cos(a),.086,.293,.089,'#77c71b',[0,a,0])
  }
  p.tube([0,.271,0],[.028,.33,0],.017,'#754322')
  place(p,.195,1.229,-.624,-.13)

  p=new Part().box(0,0,0,.255,.591,.22,'#3a99e9',.017)
  p.box(0,.11,0,.26,.265,.226,white)
  for(const s of [-1,1])p.box(0,.346,s*.056,.261,.022,.153,white,0,[s*.72,0,0])
  p.box(0,.41,0,.261,.051,.019,blue)
  p.face(0,.102,.114,.079,mint)
  place(p,-.46,1.25,-.002,.21)

  p=new Part().ball(0,0,0,.189,.297,.187,'#ffae18',undefined,12)
  for(let j=-1;j<=1;j++)for(let i=0;i<8;i++){
    const a=(i+.5*j)*PI/4
    p.box(.172*Math.sin(a),j*.12,.172*Math.cos(a),.042,.061,.027,'#da6b14',0,[0,a,.72])
  }
  for(let i=0;i<7;i++){
    const a=i*TAU/7,h=.55+.088*Math.cos(a*3)
    p.tube([0,.221,0],[.159*Math.cos(a),h,.16*Math.sin(a)],.067,i%2?lime:darkMint,5,.008)
  }
  place(p,.404,1.397,-.249,-.29)

  p=new Part().ball(0,0,0,.126,.614,.13,'#cf6e22',undefined,14)
  p.ball(0,.039,0,.123,.578,.134,'#f69c34')
  for(let j=-1;j<=2;j++)p.ball(0,.12+j*.124,.119-Math.max(0,j)*.015,.103,.026,.024,'#ffe18c',[0,0,.36])
  p.tube([0,-.56,0],[0,-.085,0],.119,'#c28147',8,.156)
  p.tube([0,-.195,0],[0,-.12,0],.155,white,8)
  place(p,-.387,1.519,-.687,.384)
  return arr
}

function jacket(rider,mat){
  const p=new Part()
  p.box(0,-.301,0,.537,.195,.316,blue,.04)
  p.box(0,-.013,0,.57,.575,.337,mint,.038)
  p.box(0,-.254,0,.576,.048,.34,darkMint,.015)
  p.box(0,.212,.154,.214,.125,.047,white,.012)
  for(let s of [-1,1]){
    p.box(s*.088,.197,.181,.080,.205,.038,darkMint,.014,[0,0,-s*.684])
    p.box(s*.141,.235,.184,.102,.134,.036,'#2de7bc',.013,[0,0,s*.48])
  }
  p.box(0,-.079,.169,.026,.356,.012,darkMint)
  for(let i=0;i<3;i++)p.face(0,.04-.109*i,.185,.018,white,8)
  for(let z of [-.175,.175]){
    blossom(p,-.154,.035,z,.087)
    blossom(p,.194,.101,z,.071,'#ffdc43')
    blossom(p,.113,-.117,z,.088)
    blossom(p,-.196,-.153,z,.062,'#ffdc43')
  }
  p.tube([0,.225,0],[0,.354,0],.124,skin,16)
  p.mesh(rider,mat)
}

function face(rider,mat){
  const neck=sub(rider,0,.29,0),p=new Part()
  const r=.263
  p.tube([0,.025,0],[0,.466,0],r,skin,28)
  p.tube([0,.002,0],[0,.025,0],r-.026,skin,28,r)
  // Helmet, double white racing stripes and a chrome-rimmed pair of goggles.
  p.add(new T.SphereGeometry(.339,24,11,0,TAU,0,PI/2).scale(1,.874,1),yellow,[0,.407,0])
  p.tube([0,.387,0],[0,.424,0],.342,'#eb720b',24)
  p.tube([0,.414,0],[0,.468,0],.345,ink,24)
  for(const s of [-1,1]){
    const x=.082*s
    p.add(new T.TorusGeometry(.329,.021,5,22,PI).scale(1,.876,1),white,[x,.407,0],[0,PI/2,0])
    p.box(s*.128,.478,.302,.233,.146,.075,ink,.036,[0,s*.248,0])
    p.box(s*.128,.478,.334,.189,.105,.05,'#00add9',.023,[0,s*.248,0])
    p.box(s*.128-.034,.492,.365+s*.007,.031,.075,.011,'#b8f6ff',0,[0,s*.248,-.522])
    p.box(s*.116,.373,.27,.21,.045,.105,yellow,.017,[0,s*.227,0])
    p.box(s*.268,.287,.008,.031,.221,.072,ink,.014)
    p.tube([s*.264,.266,0],[s*.31,.266,0],.086,scarlet,16)
    p.tube([s*.304,.266,0],[s*.318,.266,0],.058,white,14)
    p.tube([s*.248,.179,0],[s*.142,-.006,.15],.021,'#653631')
    p.box(s*.275,.439,.149,.073,.086,.061,'#eb720b',.012)
  }
  p.box(0,.484,.336,.068,.039,.035,ink,.007)
  p.mesh(neck,mat)
  const eyes=sub(neck,0,.217,0)
  for(let s of [-1,1])new Part().ball(s*.096,0,.246,.024,.044,.011,ink,[0,s*.36,0]).mesh(eyes,mat)
  const grin=new Part()
  function point(u){
    const x=.099*u
    return [x,.075+.058*u*u,Math.sqrt(r*r-x*x)+.002]
  }
  for(let j=-6;j<6;j++)grin.tube(point(j/6),point((j+1)/6),.012,ink,6)
  const smile=grin.mesh(neck,mat)
  const mouth=new Part().ball(0,.101,.261,.046,.057,.011,ink).mesh(neck,mat)
  return {neck,eyes,smile,mouth}
}

// Mesh segments have their local +Y axis pointing from the joint to its child.
// The palm remains fixed on the rail except when the rider waves or is airborne.
function limbs(rider,mat,s){
  const upper=new Part().box(0,.49,0,.178,1.18,.19,mint,.02)
  upper.box(0,.86,0,.183,.16,.194,darkMint,.012)
  upper.box(0,.735,0,.185,.054,.197,white,.009)
  upper.ball(0,.35,.096,.046,.155,.009,yellow)
  const fore=new Part().box(0,.47,0,.163,1.17,.17,skin,.018)
  fore.box(0,.689,0,.169,.138,.178,red,.011)
  fore.box(0,.86,0,.174,.11,.176,white,.008)
  const palm=new Part().box(0,0,0,.173,.162,.166,skin,.036)
  palm.box(-s*.069,.011,.05,.073,.092,.102,skin,.024)
  const thigh=new Part().box(0,.49,0,.238,1.21,.225,blue,.023)
  thigh.box(0,.824,0,.244,.124,.236,'#6287cb',.012)
  const shin=new Part().box(0,.428,0,.191,1.14,.192,skin,.023)
  shin.box(0,.666,0,.196,.406,.2,white,.014)
  shin.box(0,.552,0,.2,.091,.204,red,.012)
  const boot=new Part().box(0,-.011,.06,.221,.156,.333,red,.028)
  boot.box(0,-.075,.06,.234,.069,.342,white,.022)
  boot.box(0,.002,.165,.216,.097,.14,white,.02)
  boot.box(0,.069,.066,.14,.022,.036,white)
  return {
    s,upper:upper.mesh(rider,mat),fore:fore.mesh(rider,mat),hand:palm.mesh(rider,mat),
    thigh:thigh.mesh(rider,mat),shin:shin.mesh(rider,mat),boot:boot.mesh(rider,mat),
    shoulder:vec(s*.352,.182,0),hip:vec(s*.129,-.319,0),
    elbow:vec(),wrist:vec(),knee:vec(),ankle:vec()
  }
}
const axisY=vec(0,1,0),dir=vec(),offset=vec(),aux=vec()
function align(part,from,to){
  dir.subVectors(to,from)
  part.position.copy(from)
  part.scale.y=dir.length()
  part.quaternion.setFromUnitVectors(axisY,dir.normalize())
}

// Trim is baked into the existing vertex colours once, before the groceries
// are loaded. Tomato juice and milk retain their own distinctive packaging.
function trimCart(group,model){
  const recipe=model===1?
    [[red,'#05ccb4'],[scarlet,'#076870'],[yellow,'#00c8af'],['#eb720b','#065465'],
      [mint,'#184761'],[darkMint,'#092e45'],[blue,'#413863'],['#00add9','#fca423']]:
    [[red,'#f4362a'],[scarlet,'#8c112a'],[yellow,'#ef292d'],['#eb720b','#ffb70d'],
      [mint,'#e51d2c'],[darkMint,'#7c1630'],[blue,ink],['#2de7bc','#ffc20a'],[steel,'#b88952']]
  const from=new Map(recipe.map(([a,b])=>[new T.Color(a).getHex(),new T.Color(b)]))
  const tint=new T.Color()
  group.traverse(o=>{
    if(!o.isMesh)return
    const c=o.geometry.attributes.color
    for(let i=0;i<c.count;i++){
      const next=from.get(tint.fromBufferAttribute(c,i).getHex())
      if(next)c.setXYZ(i,next.r,next.g,next.b)
    }
  })
}

// Chamfered edge of a protective panel or a swept wing, extruded along X.
// points are given as [z,y] pairs. Faces are flat to catch the sunlight.
function fairing(p,x,w,outline,col){
  const shape=new T.Shape()
  for(let i=0;i<outline.length;i++){
    const [z,y]=outline[i]
    if(i)shape.lineTo(-z,y);else shape.moveTo(-z,y)
  }
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false})
  p.add(g,col,[x-w*.5,0,0],[0,PI*.5,0])
}
function shield(p,x,y,z,k){
  for(const [u,c,a] of [[1,'#07455b',0],[.86,white,.01],[.7,'#0dc9a2',.02]]){
    const path=new T.Shape()
    path.moveTo(0,.95*k*u)
    path.lineTo(.95*k*u,.684*k*u);path.lineTo(.8*k*u,-.43*k*u)
    path.quadraticCurveTo(.6*k*u,-.82*k*u,0,-1.08*k*u)
    path.quadraticCurveTo(-.6*k*u,-.82*k*u,-.8*k*u,-.43*k*u)
    path.lineTo(-.95*k*u,.684*k*u);path.closePath()
    p.add(new T.ShapeGeometry(path,4),c,[x,y,z+a])
  }
  for(let s of [-1,1])p.box(x+s*.22*k,y,z+.03,.56*k,.201*k,.008,white,0,[0,0,s*.57])
}

function fortress(chassis,neck,mat){
  const p=new Part(),cap=new Part(),lamps=new Part()
  const pine='#084456',jade='#00bc9d',fluor='#a1ffcd',ice='#62ffe7'
  // Compression bands cover the exposed wire corners. The shell leaves
  // a window of mesh between the bumper and the upper roll bar.
  p.box(0,.534,-.118,1.403,.248,1.982,pine,.078)
  p.box(0,.609,-.118,1.434,.143,2.041,jade,.057)
  p.box(0,.757,.746,1.183,.172,.255,pine,.053)
  p.box(0,.931,.832,1.04,.371,.126,jade,.052)
  p.box(0,.914,.894,.779,.214,.046,pine,.015)
  p.box(0,1.341,.983,1.393,.117,.117,pine,.041)
  p.box(0,.974,-1.049,1.086,.211,.15,jade,.042)
  p.box(0,.984,-1.128,.731,.106,.016,fluor)
  shield(p,0,.959,.944,.233)
  for(const s of [-1,1]){
    p.tube([s*.651,.816,.833],[s*.66,1.342,.989],.081,pine,8)
    p.tube([s*.651,.893,.858],[s*.656,1.231,.952],.086,jade,8)
    p.tube([s*.65,1.23,-.963],[s*.65,1.23,.789],.067,jade,8)
    p.box(s*.59,.849,.84,.25,.554,.192,pine,.057,[.14,0,0])
    p.box(s*.594,.889,.919,.199,.432,.11,'#02d1b1',.045,[.14,0,0])
    p.box(s*.625,1.224,-.974,.181,.173,.183,pine,.037)
    p.box(s*.593,1.085,.975,.173,.115,.057,pine,.019)
    lamps.box(s*.593,1.088,1.01,.126,.066,.02,ice)
    p.box(s*.388,.586,.917,.397,.143,.086,pine,.026)
    for(let j=0;j<3;j++){
      p.box(s*(.269+j*.128),.586,.966,.07,.128,.028,'#ffbd22',0,[0,0,-s*.38])
      p.box(s*(.252+j*.077),.92,.927,.045,.128,.026,fluor,0,[0,0,-s*.41])
    }
    fairing(p,s*.631,.097,[[-1.12,.586],[-1.065,1.214],[-.91,1.233],[-.452,.802],[.148,.713],
      [.61,.871],[.799,1.15],[.88,.582]],jade)
    fairing(p,s*.686,.025,[[-1.086,.676],[-1.024,1.112],[-.55,.724],[.773,.684],[.807,.641]],pine)
    for(let z of [-.86,.604])p.tube([s*.68,.753,z],[s*.712,.753,z],.055,glint,6)
    for(let z of [-.792,.724]){
      p.box(s*.596,.421,z,.253,.129,.513,jade,.059)
      p.box(s*.604,.473,z,.254,.062,.34,pine,.028)
    }
    cap.tube([s*.289,.268,0],[s*.342,.268,0],.085,pine,10)
    cap.tube([s*.34,.268,0],[s*.349,.268,0],.052,fluor,8)
  }
  shield(cap,0,.627,.242,.088)
  p.mesh(chassis,mat);cap.mesh(neck,mat)
  const light=lamps.mesh(chassis,new T.MeshBasicMaterial({vertexColors:true}))
  return (u,t)=>{
    const glow=.75+.22*Math.sin(6*t)+Math.min(1,(u.coast||0)*6)
    if(u.hit>.15)light.material.color.setRGB(3,.31,.06)
    else light.material.color.setScalar(glow)
  }
}

function rocket(chassis,neck,mat){
  const p=new Part(),cap=new Part(),flares=[]
  const gold='#ffb917',sun='#ffec83',wine='#94082a',lava='#f72517'
  p.box(0,.495,-.141,1.215,.185,1.984,wine,.062)
  p.box(0,.539,-.155,1.239,.118,2.025,lava,.053)
  p.box(0,1.314,1.036,1.45,.072,.157,wine,.022,[-.114,0,0])
  p.box(0,1.352,1.102,1.428,.032,.023,gold)
  p.box(0,1.047,.871,.73,.314,.123,wine,.047)
  p.box(0,.634,.819,.74,.193,.069,ink,.022)
  p.box(0,.634,.868,.577,.067,.03,lava,.013)
  for(const s of [-1,1]){
    // Swept ruby fins with a gold pinstripe and inset cabin brace.
    fairing(p,s*.637,.079,[[-1.1,.529],[-.928,.828],[.521,.974],[1.047,1.539],
      [1.127,1.505],[.94,.647],[.631,.534]],lava)
    fairing(p,s*.682,.022,[[-.974,.572],[-.263,.838],[.356,.901],[.962,1.331],
      [.797,.895],[.436,.727]],gold)
    fairing(p,s*.693,.009,[[-.488,.622],[.487,.806],[.718,.937],[.493,.724]],white)
    p.box(s*.686,1.314,1.059,.067,.224,.264,wine,.017,[-.221,0,0])
    p.box(s*.681,1.344,1.207,.071,.128,.026,gold,.011)
    p.box(s*.601,.829,-.695,.109,.131,.653,gold,.041,[.306,0,0])
    p.tube([s*.451,.443,-.869],[s*.541,.888,.951],.048,ink)
    p.tube([s*.59,.464,.428],[s*.59,.96,.745],.059,gold)
    p.box(s*.616,1.252,-.077,.068,.068,1.658,gold,.017)
    const x=s*.535,y=.789
    p.tube([x,y,-.307],[x,y,.228],.104,gold,10,.182)
    p.tube([x,y,.228],[x,y,.883],.192,wine,12)
    p.tube([x,y,.266],[x,y,.774],.201,lava,12)
    p.tube([x,y,.679],[x,y,.755],.209,white,12)
    p.tube([x,y,.808],[x,y,1.019],.152,ink,12,.216)
    p.tube([x,y,1.02],[x,y,1.085],.217,gold,16)
    p.face(x,y,1.086,.184,ink);p.face(x,y,1.096,.136,'#e3320d')
    p.face(x,y,1.107,.102,gold);p.face(x,y,1.117,.081,sun)
    p.box(s*.107,1.096,.954,.271,.066,.025,gold,0,[0,0,-s*.526])
    p.box(s*.107,.978,.954,.271,.066,.025,white,0,[0,0,-s*.526])
    cap.box(s*.286,.518,-.042,.061,.079,.481,gold,.016,[.39,0,0])
    cap.box(s*.293,.509,-.115,.052,.042,.37,white,.014,[.222,0,0])
    const f=new Part()
    f.tube([0,0,0],[0,0,.629],.127,'#ff4b16',9,.006)
    for(let j=0;j<5;j++){
      const u=j*TAU/5,a=.083*Math.cos(u),b=.083*Math.sin(u)
      f.tube([a,b,0],[a*.49,b*.49,.279+.151*(j%2)],.068,gold,5,.001)
    }
    f.ball(0,0,.106,.143,.147,.122,'#fff393')
    const nozzle=f.mesh(chassis,new T.MeshBasicMaterial({vertexColors:true}))
    nozzle.position.set(x,y,1.12)
    flares.push(nozzle)
  }
  cap.mesh(neck,mat);p.mesh(chassis,mat)
  return (u,t)=>{
    const k=clamp((u.coast||0)*8,0,1),run=clamp((u.speed||0)/25,0,1)
    for(let i=0;i<2;i++){
      const f=flares[i]
      f.visible=!u.launch&&(k>0||run>.45||u.intro)
      const glow=(u.intro ? .22 : run*.36)+k*1.35
      f.scale.set(.66+.36*k,.66+.36*k,glow*(.98+.154*Math.sin(t*32+2*i)))
      f.rotation.z=(1-2*i)*t*6
      f.rotation.y=-.21*(u.steer||0)
    }
  }
}

export function createCart(model=0){
  const root=new T.Group(),chassis=sub(root),rider=sub(root)
  const surface=new T.MeshLambertMaterial({vertexColors:true})
  basket(chassis,surface)
  const wheels=[]
  for(let f of [-1,1])for(let s of [-1,1])wheels.push(caster(root,surface,s,f))
  jacket(rider,surface)
  const faceRig=face(rider,surface)
  const arms=[limbs(rider,surface,-1),limbs(rider,surface,1)]
  if(model)trimCart(root,model)
  const effects=model===1?fortress(chassis,faceRig.neck,surface):model===2?rocket(chassis,faceRig.neck,surface):null
  if(model===1)for(const w of wheels){
    w.pivot.position.y=.204
    w.pivot.position.x=w.s*.559
    w.spin.scale.set(1.53,.204/.156,.204/.156)
  }
  const goods=groceries(root,surface)
  const inv=new T.Quaternion()
  let spin=0, tilt=0, jump=0, wave=0
  function update(state,t,dt){
    const {speed=0,steer=0,air=0,cargo=6,hit=0,launch=0,intro=false}=state
    const h=clamp(dt||0,0,.12),sway=clamp(steer,-1,1),flying=clamp(air*.84,0,1)
    const mph=clamp(Math.abs(speed)/18,0,1.35), shock=clamp(hit,0,1)
    const flutter=Math.sin(t*37)*mph*(1-flying)
    const smooth=1-Math.exp(-11*h)
    tilt+=(sway-tilt)*smooth
    jump+=(flying-jump)*smooth
    wave+=((intro?1:0)-wave)*smooth
    spin=(spin-speed*h/(model===1 ? .204 : .156))%TAU
    effects?.(state,t)
    for(const w of wheels){
      w.spin.rotation.x=spin
      w.pivot.rotation.y=w.f===-1?-.34*tilt+.081*Math.sin(t*29+w.s)*mph:0
    }
    chassis.position.y=.009*flutter
    chassis.rotation.set(.045*shock*Math.sin(t*38),0,.024*tilt)
    for(let i=0;i<goods.length;i++){
      const a=goods[i],j=goods.length-1-i,m=a.mesh
      if(j<Math.round(cargo)){
        m.visible=true;a.lost=-1
        m.position.set(a.x-tilt*.045,a.y+jump*(.157+.09*(i%2))+.023*flutter+.142*shock,a.z)
        m.rotation.set(.055*Math.sin(t*7+j)*mph,0,a.tilt+.094*tilt+.016*flutter)
      }else{
        a.lost=Math.max(a.lost,0)+h
        const f=a.lost
        m.visible=f<1.14
        m.position.set(a.x+(i%2?1:-1)*(2.9+.35*i)*f,a.y+(5.7+.29*i)*f-8.7*f*f,a.z+f*(.8+i*.49))
        m.rotation.set(f*7,2*f,f*(i%2?9:-9))
      }
    }
    const flight=Math.max(0,launch), gone=flight>0
    const airborne=clamp(flight/1.6,0,1), roll=clamp((flight-1.6)*2.4,0,1)
    const flail=gone?clamp(flight*7,0,1)*(1-roll):0
    const height=Math.max(0,flight*(10-6.25*flight))
    rider.position.set(-tilt*.064*(1-airborne),1.405+.012*Math.sin(t*4)+.013*flutter+.115*jump+.094*shock+height-.87*airborne+.142*Math.sin(PI*roll),.306-Math.min(flight,1.6)*6)
    rider.rotation.set(-.07+.132*jump+.16*shock-.032*flutter-airborne*2.5*PI-roll*TAU,tilt*.048,
      .111*tilt+.013*Math.sin(t*4)+flail*.37*Math.sin(flight*6),'YXZ')
    const {neck,eyes,smile,mouth}=faceRig
    neck.rotation.set(-.175+.054*Math.sin(t*4.6)-.15*shock,.32*tilt+.13*Math.sin(t*2.18),.061*Math.sin(t*3.67)-.107*tilt)
    eyes.scale.y=shock>.38||Math.sin(t*1.93)>.996?.16:1
    mouth.visible=gone||shock>.25||jump>.27
    smile.visible=!mouth.visible
    inv.copy(rider.quaternion).invert()
    for(const a of arms){
      const {s,shoulder,hip,wrist,elbow,knee,ankle}=a
      wrist.set(s*.455,1.36,.988).applyQuaternion(chassis.quaternion).add(chassis.position).sub(rider.position).applyQuaternion(inv)
      if(s===-1&&!gone)wrist.lerp(aux.set(s*(.57+.1*Math.sin(8*t)),.741,.153),wave)
      if(gone)wrist.set(s*(.562+.25*flail),-.31+.72*flail+flail*.315*Math.sin(12*flight+s),.102+.36*flail)
      // Form a two-piece elbow using the perpendicular to the shoulder–wrist line.
      dir.subVectors(wrist,shoulder)
      const bend=Math.sqrt(Math.max(.001,.38**2-dir.lengthSq()*.25))
      dir.normalize()
      offset.set(.39*s,-1,-.34)
      offset.addScaledVector(dir,-offset.dot(dir)).normalize()
      elbow.lerpVectors(shoulder,wrist,.5).addScaledVector(offset,bend)
      align(a.upper,shoulder,elbow);align(a.fore,elbow,wrist)
      a.hand.position.copy(wrist)
      a.hand.quaternion.copy(inv).multiply(chassis.quaternion)
      if(gone)a.hand.rotation.set(-.74,s*.34,0)
      knee.set(.157*s,-.117-.544*airborne+.09*flail*Math.cos(17*flight+s),.285-.17*airborne)
      ankle.set(.143*s+.11*s*flail,-.45-.52*airborne,.243-.48*airborne+.184*flail*Math.sin(s+12*flight))
      align(a.thigh,hip,knee);align(a.shin,knee,ankle)
      a.boot.position.copy(ankle);a.boot.rotation.set(-.132+.261*flail,.122*s,0)
    }
  }
  update({},0,0)
  return {root,update,rider}
}

// The visiting teams. Each is drawn in two batches: shopping cart and
// passenger, plus a bobbing head. No duplicate articulated limbs or wheels.
const teams=[
  ['#2375f5','#152f76','#6de6ff','#ffba41'], // shark
  ['#ff5099','#ab2462','#ffe6f1','#ffce83'], // rabbit
  ['#983ad7','#461272','#ffbd16','#eba05c'], // headphone cat
  ['#70c816','#136444','#fff72a','#ffc740'], // tree frog
  ['#b7672d','#59272b','#ff5b23','#ffac63'], // bear
  ['#ff8c00','#bb3208','#ffeb91','#ffcc56'], // cockerel
  ['#0bc0b3','#0c5352','#fff5de','#f89a41']  // chef
]

// Wires end inside the basket rails. Omit their hidden end caps, and use
// fewer parallels for the small details that occupy only a few pixels.
class RivalPart extends Part {
  wire(a,b,r,c,n=4){return this.tube(a,b,r,c,n,r,true)}
  ball(x,y,z,w,h,d,c,rot,n=8){
    const parallels=n<7?3:4
    return this.add(new T.SphereGeometry(1,n,parallels).scale(w,h,d),c,[x,y,z],rot)
  }
}

function visitorHead(i){
  const p=new RivalPart(),[c,deep,trim,complexion]=teams[i]
  // Rounded head with a slightly narrower chin.
  p.tube([0,-.196,0],[0,.114,0],.278,complexion,14)
  p.tube([0,-.242,0],[0,-.195,0],.23,complexion,14,.278)
  p.add(new T.SphereGeometry(.352,14,5,0,TAU,0,PI*.5).scale(1,.79,1),c,[0,.093,0])
  p.tube([0,.069,0],[0,.132,0],.363,deep,16)
  p.tube([0,.132,0],[0,.156,0],.362,trim,16)
  for(const s of [-1,1]){
    p.ball(s*.109,-.058,.25,.028,.048,.018,ink,[0,.4*s,0],6)
    p.tube([s*.26,.029,0],[s*.302,.029,0],.084,c,8)
    p.ball(s*.177,-.121,.209,.038,.019,.013,'#ed7331',[0,s*.69,0],6)
    p.wire([0,-.174,.277],[s*.072,-.14,.271],.012,ink)
    if(i===0){
      p.ball(s*.16,.228,.216,.056,.067,.038,white,[0,s*.434,0],7)
      p.ball(s*.154,.229,.25,.035,.04,.026,ink,undefined,6)
      p.tube([s*.268,.246,-.067],[s*.467,.141,-.143],.073,c,5,.008)
    }else if(i===1){
      p.ball(s*.174,.467,0,.111,.287,.084,c,[.14,0,-s*.237],9)
      p.ball(s*.177,.475,.069,.069,.202,.026,trim,[.14,0,-s*.237],7)
    }else if(i===2){
      p.tube([s*.174,.264,0],[s*.301,.502,0],.162,c,4,.017)
      p.tube([s*.182,.318,.108],[s*.282,.454,.028],.064,'#ff95c9',4,.009)
      p.tube([s*.292,.051,.024],[s*.368,.051,.024],.132,trim,10)
      p.tube([s*.366,.051,.024],[s*.387,.051,.024],.094,deep,10)
      for(let k=0;k<2;k++)p.tube([s*.146,-.12,.237],[s*.311,-.09-k*.088,.237],.009,ink,4,.001)
    }else if(i===3){
      p.ball(s*.181,.33,.091,.142,.14,.125,c,undefined,8)
      p.ball(s*.181,.337,.155,.124,.116,.095,white,undefined,8)
      p.ball(s*.181,.34,.221,.064,.076,.033,ink,undefined,7)
      p.ball(s*.155,.361,.253,.019,.023,.01,white,undefined,5)
    }else if(i===4){
      p.ball(s*.255,.304,-.025,.13,.122,.082,deep,undefined,8)
      p.ball(s*.255,.306,.032,.083,.077,.034,'#ffb275',undefined,7)
      p.ball(s*.112,.222,.291,.024,.031,.018,ink,undefined,6)
    }else if(i===5){
      p.ball(s*.218,.159,.221,.052,.077,.038,white,[0,s*.617,0],7)
      p.ball(s*.218,.158,.251,.032,.049,.026,ink,[0,s*.617,0],6)
      p.tube([s*.216,.214,-.04],[s*.441,.346,-.172],.104,trim,6,.009)
    }
  }
  if(i===0){
    fairing(p,0,.068,[[-.231,.267],[.12,.31],[-.117,.582],[-.175,.592],[-.148,.447]],deep)
    for(let j=-2;j<=2;j++){
      const z=Math.sqrt(.332**2-(j*.082)**2)
      p.tube([j*.082,.099,z],[j*.082,.022,z],.043,white,4,.002)
    }
  }else if(i===1){
    p.face(0,.23,.329,.068,trim,8)
    p.ball(0,.229,.341,.034,.021,.01,'#ff7398',undefined,7)
  }else if(i===2){
    p.tube([0,.113,.336],[0,.076,.333],.046,'#ff9bc1',4,.016)
  }else if(i===3){
    p.ball(0,.136,.336,.131,.03,.013,deep,undefined,8)
  }else if(i===4){
    p.ball(0,.142,.333,.098,.07,.037,'#ffc783',undefined,8)
    p.ball(0,.153,.373,.046,.033,.024,ink,undefined,6)
  }else if(i===5){
    for(let j=-1;j<=1;j++)
      p.ball(0,.386-Math.abs(j)*.054,j*.106,.065,.159,.083,red,[j*.44,0,0],7)
    p.tube([0,.115,.279],[0,.094,.488],.116,'#ff5b14',4,.006)
  }else{
    p.tube([0,.249,0],[0,.462,0],.234,white,12,.301)
    p.tube([0,.281,0],[0,.326,0],.266,red,12)
    for(let j=0;j<5;j++)p.ball(.179*Math.sin(j*TAU/5),.475,.179*Math.cos(j*TAU/5),
      .188,.165,.176,white,undefined,7)
    p.ball(0,.541,0,.225,.178,.206,white,undefined,8)
    for(let s of [-1,1])p.ball(s*.062,-.123,.269,.069,.029,.022,ink,[0,0,.235*s],6)
  }
  return p
}

function numberPlate(p,i,c,d){
  p.box(0,.985,.806,.558,.459,.067,d)
  p.box(0,.985,.844,.464,.378,.027,white)
  p.box(0,1.149,.863,.461,.047,.012,c)
  // Large figures read from the chase view on the folding gate.
  for(const a of ['bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc'][i]){
    if('agd'.includes(a))p.box(0,1.091-.123*'agd'.indexOf(a),.867,.188,.045,.015,d)
    else p.box('ef'.includes(a)?-.084:.084,'fb'.includes(a)?1.031:.91,.867,.043,.126,.015,d)
  }
}

// The fruit, boxes and cans protrude above the rail, so each silhouette
// remains readable even when several racers are side by side.
function visitorBody(i){
  const p=new RivalPart(),[c,deep,trim,complexion]=teams[i]
  p.box(0,.651,-.1,1.066,.119,1.662,deep)
  p.box(0,.786,-.098,1.006,.206,1.556,steel)
  p.box(0,1.134,.027,.859,.38,1.013,c)
  p.box(0,1.287,-.966,1.279,.09,.089,c)
  p.box(0,1.278,.801,1.272,.086,.087,c)
  p.tube([-.648,1.346,.983],[.648,1.346,.983],.055,c,7)
  for(const y of [.854,1.049]){
    for(const z of [-.949,.756])p.box(0,y,z,1.173,.034,.034,glint)
  }
  for(let k=-2;k<=2;k++){
    p.wire([k*.168,.667,-.905],[k*.199,1.287,-.965],.018,glint)
    p.wire([k*.168,.667,.691],[k*.199,1.28,.804],.018,steel)
  }
  for(const s of [-1,1]){
    p.box(s*.6,1.279,-.084,.079,.092,1.822,c)
    p.box(s*.565,.85,-.1,.031,.031,1.702,glint)
    p.box(s*.581,1.058,-.1,.031,.033,1.702,glint)
    p.box(s*.513,.379,-.013,.075,.075,1.63,steel)
    p.wire([s*.484,.384,.775],[s*.614,1.345,.991],.043,glint,5)
    p.wire([s*.503,.373,-.785],[s*.481,.619,-.441],.043,glint,5)
    for(let k=0;k<=6;k++)p.wire([s*.504,.654,-.902+k*.268],[s*.601,1.26,-.962+k*.294],.018,steel)
    for(const z of [-.792,.759]){
      p.box(s*.51,.27,z,.141,.22,.132,glint)
      p.tube([s*.421,.167,z],[s*.563,.167,z],.167,rubber,12)
      p.tube([s*.559,.167,z],[s*.576,.167,z],.123,c,8)
      p.tube([s*.575,.167,z],[s*.588,.167,z],.054,white,6)
    }
    p.box(s*.594,1.063,-.174,.044,.263,.66,c)
    p.box(s*.623,1.068,-.146,.015,.117,.484,trim,0,[-.183*s,0,0])
    p.box(s*.437,.951,.799,.158,.085,.084,c)
    p.box(s*.437,1.065,.799,.158,.085,.084,c)
    p.box(s*.42,.65,.786,.192,.098,.05,trim)
  }
  numberPlate(p,i,c,deep)
  // The driver is braced against the handle. Rounded mitts hide the
  // handle ends while the elbows clear the number panel.
  p.box(0,1.376,.32,.573,.563,.398,c)
  p.box(0,1.597,.321,.583,.116,.412,deep)
  p.box(0,1.689,.364,.599,.102,.44,trim)
  p.box(0,1.448,.529,.05,.331,.042,white)
  p.box(0,1.048,.359,.686,.176,.448,deep)
  for(let s of [-1,1]){
    p.box(s*.169,1.079,.568,.21,.239,.187,deep)
    p.tube([s*.304,1.559,.333],[s*.394,1.281,.622],.128,c,7,.109)
    p.tube([s*.36,1.386,.509],[s*.375,1.338,.562],.124,trim,7)
    p.tube([s*.394,1.279,.606],[s*.45,1.351,.967],.096,complexion,6)
    p.ball(s*.45,1.355,.965,.112,.1,.123,complexion,undefined,7)
    p.box(s*.159,1.49,.544,.161,.059,.015,trim,0,[0,0,s*.393])
    p.box(s*.357,1.214,-.488,.276,.672,.309,s===1?trim:'#fd7238',0,[0,0,-.178*s])
    p.box(s*.37,1.42,-.488,.288,.086,.314,white,0,[0,0,-.178*s])
  }
  if(i%3===0){
    p.ball(-.39,1.561,-.623,.133,.494,.13,'#f8af46',[0,0,.347],8)
    p.box(-.35,1.419,-.623,.24,.077,.253,white,0,[0,0,.347])
    p.ball(.422,1.49,-.623,.241,.245,.214,'#75b329',undefined,8)
  }else if(i%3===1){
    p.ball(.397,1.567,-.431,.187,.266,.191,yellow,undefined,8)
    for(const a of [-1,0,1])p.tube([.392,1.743,-.427],[.418+a*.129,2.052-.068*Math.abs(a),-.45],.061,darkMint,5,.006)
    p.tube([-.404,1.305,-.54],[-.53,1.806,-.537],.112,'#51afff',8)
    p.tube([-.53,1.801,-.537],[-.54,1.853,-.537],.091,white,8)
  }else{
    p.tube([.321,1.417,-.39],[.419,1.716,-.39],.123,white,8,.152)
    p.tube([.419,1.693,-.39],[.429,1.752,-.39],.163,deep,8)
    p.tube([.441,1.716,-.399],[.535,1.976,-.426],.025,red,5)
    p.ball(-.326,1.576,-.455,.204,.188,.182,red,undefined,8)
    p.ball(-.42,1.756,-.447,.124,.055,.062,lime,[0,0,-.48],6)
  }
  return p
}

export function createRival(i=0){
  i=((i|0)%7+7)%7
  const root=new T.Group()
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  const body=visitorBody(i).mesh(root,mat)
  const rider=visitorHead(i).mesh(root,mat)
  const phase=i*1.661
  let roll=0
  function update(p={},t=0,dt=0){
    const k=clamp(Math.abs(p.speed||0)/25,0,1)
    const air=clamp(p.air||0,0,1),boost=clamp((p.coast||0)*5,0,1),hit=clamp(p.hit||0,0,1)
    roll+=(clamp(p.steer||0,-1,1)-roll)*(1-Math.exp(-12*clamp(dt,0,.1)))
    const bounce=Math.sin(t*29+phase)*.013*k*(1-air)
    body.position.y=bounce
    body.rotation.set(.039*hit*Math.sin(t*41+phase),0,.017*roll)
    rider.position.set(-.092*roll,1.957+.013*Math.sin(4*t+phase)+bounce+.067*air+.059*hit,.317+.039*boost)
    rider.rotation.set(-.142+.057*Math.sin(5*t+phase)-.18*hit+.081*boost,
      roll*.379+.121*Math.sin(2.19*t+phase),-.14*roll+.05*Math.cos(4.6*t+phase))
  }
  update()
  return {root,update,rider}
}


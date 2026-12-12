// Props for the slope. Geometry is baked per model, and all model faces use
// vertex colours, so the inset trim on a delivery van costs no extra draws.
import * as T from 'three'
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js'

const PI=Math.PI, TAU=PI*2, half=PI/2
const pale=0xfff8dd, navy=0x233354, orange=0xff5221, honey=0xffb20d
const steel=0xbed1d7, red=0xe63433, green=0x71c836, leaf=0x299258
// Keep obstacle x in the same continuous lane frame as the wheels. A ramp
// follows its own branch at every plank, including where the two roads merge.
const lane=(track,s,d)=>track.world?track.world(s,d):track.x(s)+d
const themes=[
  {rail:0x078997,sign:0xf63f33,trim:0x083859,cab:0x2bb4ad,accent:0x0dccc9},
  {rail:0xad4733,sign:0xc72935,trim:0x57263a,cab:0xff823d,accent:0xffae21},
  {rail:0x186ab6,sign:0x146cc1,trim:0x132c5a,cab:0x4197d2,accent:0x9eeeff},
  {rail:0xd54858,sign:0xe6384b,trim:0x752637,cab:0xfa729c,accent:0xfeb5ce},
  {rail:0xd05526,sign:0xca3620,trim:0x542d22,cab:0xee9432,accent:0xffb02e},
  {rail:0x994bcf,sign:0xd42d86,trim:0x621c71,cab:0x5ac9d6,accent:0xfd9bd1},
  {rail:0x35ebed,sign:0xe30678,trim:0x341956,cab:0x8a54ff,accent:0xff5ea9},
  {rail:0xe99822,sign:0xe3341f,trim:0x006769,cab:0xc73249,accent:0xffc741}
]
const unitCube=new T.BoxGeometry(), softCube=new RoundedBoxGeometry(1,1,1,1,.13)
const sphere=new T.SphereGeometry(1,9,6), disc=new T.CylinderGeometry(1,1,1,14)
const unitDodec=new T.DodecahedronGeometry(1)
const up=new T.Vector3(0,1,0)
function stamp(){
  const points=[],normals=[],tints=[],indices=[]
  const shade=new T.Color(),vec=new T.Vector3(),matrix=new T.Matrix4(),nmat=new T.Matrix3()
  const q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3()
  function part(g,col,x,y,z,a=1,b=1,c=1,rx=0,ry=0,rz=0){
    if(rx?.isQuaternion)q.copy(rx)
    else q.setFromEuler(new T.Euler(rx,ry,rz))
    matrix.compose(p.set(x,y,z),q,s.set(a,b,c));nmat.getNormalMatrix(matrix)
    shade.set(col)
    const P=g.attributes.position,N=g.attributes.normal,I=g.index
    const offset=points.length/3
    for(let j=0,l=I?I.count:P.count;j<l;j++)indices.push(offset+(I?I.getX(j):j))
    for(let k=0;k<P.count;k++){
      vec.fromBufferAttribute(P,k).applyMatrix4(matrix)
      points.push(vec.x,vec.y,vec.z)
      vec.fromBufferAttribute(N,k).applyNormalMatrix(nmat)
      normals.push(vec.x,vec.y,vec.z)
      tints.push(shade.r,shade.g,shade.b)
    }
  }
  function beam(col,x,y,z,a,b,c,r){
    const d=new T.Vector3(a-x,b-y,c-z),len=d.length()
    part(disc,col,(x+a)*.5,(y+b)*.5,(z+c)*.5,r,len,r,new T.Quaternion().setFromUnitVectors(up,d.normalize()))
  }
  function face(col,A,B,C){
    const a=new T.Vector3(...A),b=new T.Vector3(...B),c=new T.Vector3(...C)
    b.sub(a).cross(c.sub(a)).normalize()
    shade.set(col)
    const offset=points.length/3
    indices.push(offset,offset+1,offset+2)
    points.push(...A,...B,...C)
    for(let k=0;k<3;k++){normals.push(b.x,b.y,b.z);tints.push(shade.r,shade.g,shade.b)}
  }
  function seal(){
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    for(const [name,data] of [['position',points],['normal',normals],['color',tints]])g.setAttribute(name,new T.Float32BufferAttribute(data,3))
    return g
  }
  return {part,face,seal,beam,box:(...v)=>part(unitCube,...v),soft:(...v)=>part(softCube,...v),ball:(...v)=>part(sphere,...v)}
}

function bolt(){
  const {part,face,seal}=stamp()
  part(disc,0x1d5086,0,0,0,.525,.16,.525,half)
  part(disc,0x58fdff,0,0,0,.505,.18,.505,half)
  part(disc,0x0481d0,0,0,0,.437,.19,.437,half)
  for(const z of [-.107,.107]){
   const a=[-.02,.36,z],b=[.23,.36,z],c=[.024,.075,z],d=[.26,.075,z],e=[-.16,-.38,z],f=[-.064,-.045,z],g=[-.25,-.045,z]
   for(const v of [[a,g,b],[g,c,b],[g,f,c],[f,d,c],[f,e,d]])face(0xffffed,...v)
  }
  return seal()
}
function marketCrate(){
  const {box,ball,part,seal}=stamp()
  box(0x77432a,0,.31,0,1.54,.48,.96)
  for(const d of [-1,1]){
    for(let j=0;j<3;j++){
      const c=[0xd5833e,0xeeab5d,0xffc06c][j],y=.14+j*.235
      box(c,0,y,d*.535,1.73,.193,.08)
      box(c,d*.816,y,0,.086,.193,1.04)
    }
    for(const a of [-1,1]){
      box(0xab5b30,d*.743,.4,a*.46,.143,.8,.15)
      for(let j=0;j<3;j++)box(0x5a3428,.74*d,.15+j*.235,a*.577,.04,.04,.01)
    }
  }
  for(let row=0;row<3;row++)for(let j=0;j<5-row%2;j++){
    const x=(j-2+(row%2)*.5)*.304,z=.298*(row-1),y=.679+(row%2)*.195+.035*Math.cos(j+row)
    const skin=[0xff9224,0xff4129,0xfdc927,0xff6932,0xde2146][(j+row*2)%5]
    part(unitDodec,skin,x,y,z,.181,.17,.18,0,j*1.1)
    box(0x774123,x,y+.173,z,.022,.069,.024)
    if((j+row)%2)ball(green,x+.052,y+.18,z,.092,.027,.046,0,0,.59)
  }
  // Printed produce label on a slanted board.
  box(pale,0,.394,.59,.62,.37,.026,0,0,.07)
  ball(orange,-.07,.37,.621,.122,.121,.028)
  ball(leaf,-.025,.5,.621,.081,.037,.025,0,0,.49)
  for(let i=0;i<3;i++)box(navy,.127,.45-i*.064,.613,.19-i*.02,.025,.022)
  return seal()
}
function barricade(count){
  const {part,soft,seal}=stamp()
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*.88
    soft(navy,x,.057,0,.79,.114,.74)
    soft(orange,x,.144,0,.72,.124,.66)
    const radius=h=>.315-(h-.2)*.245
    let h=.19
    for(const [top,color] of [[.45,orange],[.62,pale],[.77,orange],[.922,pale],[1.113,orange]]){
      part(new T.CylinderGeometry(radius(top),radius(h),top-h,12,1,true),color,x,(top+h)*.5,0)
      h=top
    }
    part(disc,orange,x,1.11,0,.101,.04,.101)
    part(disc,0x7d2e21,x,1.132,0,.06,.009,.06)
  }
  return seal()
}
function bananaPeel(){
  const {part,ball,beam,face,seal}=stamp()
  for(let j=0;j<4;j++){
    const theta=j*half+.58
    const ring=(r,h,w)=>[Math.sin(theta)*r+Math.cos(theta)*w,h,Math.cos(theta)*r-Math.sin(theta)*w]
    const profile=[[0,.28,.13],[.18,.075,.156],[.41,.045,.125],[.62,.16,.074],[.76,.335,.02],[.79,.35,.014]]
    for(let i=0;i<profile.length-1;i++){
      const [r,y,w]=profile[i],[r2,y2,w2]=profile[i+1]
      for(let sign of [-1,1]){
        const a=ring(r,y+.05,0),b=ring(r,y,sign*w),c=ring(r2,y2,sign*w2),d=ring(r2,y2+.05,0)
        const col=i===4?0x7c4513:sign===1?0xffe22b:0xffcb0d
        face(col,a,b,d);face(col,b,c,d)
        const e=ring(r,y-.052,sign*w),f=ring(r2,y2-.052,sign*w2)
        face(0xf89a16,b,e,c);face(0xf89a16,c,e,f)
      }
    }
  }
  part(new T.CylinderGeometry(.106,.227,.44,9),0xffce09,0,.374,0)
  beam(0xffdb16,.004,.541,0,-.15,.77,0,.103)
  ball(0x864219,-.149,.767,0,.117,.071,.111,0,0,.5)
  return seal()
}
function voucher(){
  const {soft,box,part,seal}=stamp()
  soft(0xb96d0e,0,0,0,1.18,.82,.135)
  soft(honey,0,.02,.026,1.15,.784,.148)
  box(0xffed77,0,.022,.107,1.038,.674,.018)
  box(0xf59c07,0,.022,.121,.98,.602,.017)
  // Star punch and receipt stub.
  const star=new T.Shape()
  for(let i=0;i<10;i++){
    const a=i*PI/5,r=i%2?.131:.288
    const f=i?'lineTo':'moveTo';star[f](Math.sin(a)*r,Math.cos(a)*r)
  }
  part(new T.ShapeGeometry(star),pale,-.123,.024,.136)
  for(let i=-2;i<=2;i++)box(pale,.243,.02+i*.119,.131,.031,.065,.02)
  for(let i=0;i<4;i++)box(0xa45216,.315+i*.042,.003,.134,.013+(i%2)*.011,.355,.02)
  return seal()
}

function marketVan(sign,theme){
  const {part,soft,box,ball,beam,seal}=stamp()
  const cab=theme.cab,edge=theme.trim
  // Nose faces uphill. The open side hatch extends toward road centre.
  const x=sign*.516
  soft(navy,x,.425,0,1.86,.28,3.46)
  soft(cab,x,.804,0,1.931,.835,3.69)
  soft(pale,x,1.71,-.49,1.956,1.44,2.74)
  soft(pale,x,1.524,1.08,1.856,1.045,1.144)
  soft(cab,x,2.036,1.034,1.92,.153,1.342)
  box(0x184a69,x,1.65,1.653,1.72,.625,.061,-.08)
  box(0x78cfd7,x,1.769,1.705,1.595,.276,.035,-.08)
  box(0x244865,x,1.636,1.729,.049,.587,.047)
  soft(pale,x,.529,1.832,2.041,.183,.208)
  soft(edge,x,.871,1.831,.972,.27,.084)
  for(let i=0;i<4;i++)box(steel,x,.791+.059*i,1.881,.87,.014,.015)
  soft(pale,x,.392,1.918,.489,.161,.045)
  box(navy,x,.4,1.944,.318,.03,.012)
  // Orange-and-leaf shop badge
  ball(orange,x,1.188,1.833,.155,.156,.057)
  ball(leaf,x+.081,1.343,1.837,.113,.044,.035,0,0,.5)
  for(const d of [-1,1]){
    for(const a of [-1,1]){
      const z=a*1.125
      part(disc,navy,x+d*.88,.37,z,.381,.266,.381,0,0,half)
      part(disc,pale,x+d*1.022,.37,z,.224,.073,.224,0,0,half)
      part(disc,steel,x+d*1.061,.37,z,.119,.074,.119,0,0,half)
    }
    ball(pale,x+d*.72,.899,1.821,.177,.174,.094)
    ball(0xffe85d,x+d*.72,.899,1.87,.125,.122,.06)
    box(0x145070,x+d*.935,1.621,1.221,.054,.638,.661)
    box(edge,x+d*1.02,1.571,1.507,.193,.082,.085)
    soft(navy,x+d*1.107,1.591,1.501,.128,.249,.183)
    soft(cab,x,2.423,d*.774-.53,2.015,.13,1.668)
    box(red,x+d*.839,.85,-1.845,.167,.296,.069)
  }
  const side=x-sign*.987
  box(0x563544,side,1.733,-.486,.068,1.048,2.278)
  box(pale,side-sign*.12,1.16,-.486,.397,.13,2.461)
  for(let i=0;i<7;i++)ball(i%2?orange:green,side-sign*.121,1.32,.413-i*.31,.142,.146,.141)
  for(let i=0;i<9;i++){
    const z=.625-i*.28,col=i%2?pale:red
    box(col,side-sign*.542,2.187,z,1.165,.089,.28,0,0,sign*.14)
    box(col,side-sign*1.112,1.99,z,.063,.253,.28)
  }
  for(const z of [.564,-1.56])beam(steel,side,1.379,z,side-sign*1.015,2.119,z,.031)
  // Hazard stripes across the aisle-facing lower edge of the hatch.
  box(0xfde439,side-sign*.524,1.327,.787,1.07,.161,.082)
  for(let j=0;j<5;j++)box(navy,side-sign*(.101+j*.21),1.327,.835,.094,.177,.019,0,0,-.47)
  return seal()
}

// The ramp is sampled directly on the bend. Its lip and foot stay coincident
// with the simulation even on the transition from hill to wooden pier.
function kicker(track,o){
  const {box,face,seal}=stamp(),w=o.w
  const stripe=[0xf9b763,0xe18c43,0xf2a353,0xf2a95e]
  const center=lane(track,o.s,o.d)
  const locate=(x,k,y=0)=>{
    const s=o.s-6+k
    return [x+lane(track,s,o.d)-center,.029+y+track.y(s)-track.y(o.s)+1.3*k/6,6-k]
  }
  function patch(col,a,b,c,d){face(col,a,b,c);face(col,a,c,d)}
  const lip=.072
  for(let i=0;i<12;i++){
    const k=i/2,h=k+.496
    for(const d of [-1,1]){
      const a=w*.5*d,b=(w*.5-.161)*d
      patch(i%2?orange:pale,locate(a,k),locate(a,h),locate(b,h),locate(b,k))
      patch(0x83492d,locate(a,k),locate(a,h),locate(a,h,-1.3*h/6-.02),locate(a,k,-1.3*k/6-.02))
      patch(stripe[i%4],locate(0,k),locate(0,h),locate(b,h),locate(b,k))
      const [x,y,z]=locate((w*.5-.264)*d,k+.117)
      box(navy,x,y,z,.057,.028,.057)
    }
  }
  for(const step of [.55,2.264,3.978])for(const d of [-1,1]){
    const a=d*w*.309
    for(const [c,h,dz] of [[themes[track.id||0].rail,.03,-.12],[pale,.044,0]]){
      patch(c,locate(0,step+.816+dz,h),locate(a,step+dz,h),locate(a,step+.509+dz,h),locate(0,step+1.325+dz,h))
    }
  }
  patch(0x99552e,locate(w/2,6),locate(-w/2,6),locate(-w/2,6,-1.35),locate(w/2,6,-1.35))
  const rib=locate(0,6,lip-1.09)
  box(0xb66737,...rib,w+.04,.162,.108)
  return seal()
}
function finishGate(id){
  const {soft,box,ball,part,seal,face}=stamp(),theme=themes[id]
  const donut=new T.TorusGeometry(.681,.174,7,28),band=new T.TorusGeometry(.681,.182,7,5,.571)
  const flag=new T.ConeGeometry(.378,.727,3)
  function crest(x,y){
    if(id===0){
      part(donut,pale,x,y,.421)
      for(let k=0;k<4;k++)part(band,red,x,y,.421,1,1,1,0,0,half*k-.293)
    }else if(id===1){
      // Folded maple leaves on brass-edged station roundels.
      part(disc,honey,x,y,.397,.916,.17,.916,half)
      part(disc,theme.trim,x,y,.493,.83,.076,.83,half)
      const edge=[[0,.78],[.139,.44],[.304,.54],[.217,.137],[.49,.342],[.514,.145],
        [.738,.18],[.594,-.073],[.679,-.131],[.29,-.349],[.367,-.495],[0,-.436]]
      for(const side of [-1,1])for(let i=0;i<edge.length-1;i++){
        const a=edge[i],b=edge[i+1]
        face(side===1?(i%2?0xff8d21:0xffad24):(i%2?0xff4128:0xff6424),
          [x,y-.066,.705],[x+a[0]*side,y+a[1],.562],[x+b[0]*side,y+b[1],.562])
      }
      box(honey,x-.036,y-.478,.654,.074,.446,.056,0,0,-.205)
    }else if(id>=3){
      part(disc,theme.trim,x,y,.397,.93,.181,.93,half)
      part(disc,theme.sign,x,y,.488,.81,.072,.81,half)
      const petals=[5,8,6,4,9][id-3]
      for(let j=0;j<petals;j++){
       const a=j*TAU/petals
       part(unitDodec,theme.accent,x+.39*Math.sin(a),y+.39*Math.cos(a),.59,.175,.34,.13,0,0,-a)
      }
      ball(pale,x,y,.63,.18,.18,.14)
    }else{
      part(disc,theme.trim,x,y,.397,.892,.181,.892,half)
      part(disc,0x4597e8,x,y,.488,.811,.072,.811,half)
      for(let i=0;i<6;i++){
        const a=i*PI/3+half,u=Math.cos(a),v=Math.sin(a)
        box(0xfaffff,x+.365*u,y+.365*v,.57,.762,.091,.065,0,0,a)
        for(const sign of [-1,1]){
          const b=a+sign*.878
          box(0xc7f9ff,x+.395*u+.139*Math.cos(b),y+.395*v+.139*Math.sin(b),.567,.31,.089,.055,0,0,b)
        }
      }
      part(disc,pale,x,y,.613,.155,.065,.155,half)
    }
  }
  for(const d of [-1,1]){
    const x=7.31*d
    for(let i=0;i<8;i++)part(disc,i%2?pale:theme.rail,x,.5+i,0,.302,1.004,.302)
    part(disc,theme.trim,x,.31,0,.611,.62,.611)
    ball(theme.accent,x,8.16,0,.469,.469,.469)
    for(let j=0;j<2;j++)crest(x,2.75+2.263*j)
    for(let i=0;i<5;i++){
      const x0=(i*1.02+2.43)*d
      part(flag,[0xfb5069,pale,theme.accent,0xffad0c][i%4],x0,6.713,0,1,1,.27,0,0,PI)
    }
    if(id===2)soft(0xf8ffff,d*5.613,8.196,0,4.21,.235,.99)
    if(id===1)for(let j=0;j<3;j++)ball(j%2?0xff9734:0xff5327,d*(6.33-j*.92),8.226,0,.272,.267,.27)
  }
  box(navy,0,7.536,0,15.1,1.183,.532)
  for(let i=0;i<30;i++)for(let j=0;j<2;j++){
    box((i+j)%2?navy:pale,i*.5-7.25,7.277+j*.5,.29,.5,.5,.101)
  }
  soft(theme.trim,0,7.663,.26,6.82,2.046,.55)
  soft(theme.sign,0,7.788,.445,6.57,1.88,.45)
  if(id===2)soft(0xf8ffff,0,8.741,.416,6.87,.216,.7)
  const type={F:['111','100','110','100','100'],I:['111','010','010','010','111'],N:['101','111','111','111','101'],S:['111','100','111','001','111'],H:['101','101','111','101','101']}
  for(const [i,letter] of [...'FINISH'].entries())for(let j=0;j<5;j++){
    const x=(i-2.5)*1.002+(2-j)*.038
    if(letter==='N'){
      if(!j){
        for(const d of [-1,1])box(pale,x-.076+d*.27,7.765,.701,.193,1.179,.081,0,0,-.152)
        box(pale,x-.076,7.765,.701,.185,1.13,.081,0,0,.32)
      }
      continue
    }
    for(let k=0;k<3;k++)if(type[letter][j][k]==='1')box(pale,x+(k-1)*.245,7.765+(2-j)*.234,.701,.251,.238,.081)
  }
  // The road mesh supplies the finish stripe, bent to the final turn.
  return seal()
}

// A fork uses one batched gantry and one face. Both possible left/right
// arrangements share one small atlas. Nothing is painted in the frame loop.
function forkFrame(theme){
  const {part,box,ball,soft,seal}=stamp()
  box(theme.trim,0,7.35,-.211,15.18,1.772,.411)
  box(steel,0,8.236,-.21,15.203,.106,.482)
  for(const d of [-1,1]){
    const x=d*7.49
    part(disc,theme.trim,x,3.893,-.19,.192,7.87,.192)
    part(disc,steel,x,3.78,-.19,.207,4.915,.207)
    part(disc,theme.trim,x,.276,-.19,.454,.552,.454)
    part(disc,theme.rail,x,1.022,-.19,.32,1.07,.32)
    for(let i=0;i<2;i++)part(disc,pale,x,.679+i*.541,-.19,.33,.194,.33)
    part(disc,theme.trim,x,8.331,-.19,.274,.261,.274)
    ball(0xffbc31,x,8.487,-.19,.211,.261,.211)
    box(theme.trim,d*6.912,6.012,-.184,.2,1.75,.27,0,0,d*.745)
    soft(theme.trim,d*3.549,7.357,.064,7.066,2.348,.465)
    for(let i=0;i<3;i++){
      box(theme.trim,d*7.478,6.637+i*.66,.063,.51,.426,.189)
      box(pale,d*7.478,6.637+i*.66,.188,.29,.152,.069)
    }
  }
  return seal()
}
function forkArt(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=320
  const c=canvas.getContext('2d')
  const ink='#14274d',cream='#fffdf1'
  c.lineJoin='round';c.lineCap='round'
  function polygon(list,color,width=0){
    c.beginPath();c.moveTo(...list[0])
    for(let k=1;k<list.length;k++)c.lineTo(...list[k])
    c.closePath()
    if(width){c.lineWidth=width;c.strokeStyle=ink;c.stroke()}
    c.fillStyle=color;c.fill()
  }
  for(let row=0;row<2;row++)for(const d of [-1,1]){
    const speed=d===(row===0?1:-1)
    c.save();c.translate(d<0?0:512,row*160)
    const gradient=c.createLinearGradient(0,8,0,150)
    gradient.addColorStop(0,speed?'#92fff4':'#fff490')
    gradient.addColorStop(1,speed?'#0ad7cb':'#ffb315')
    c.beginPath()
    c.moveTo(30,7);c.lineTo(482,7);c.quadraticCurveTo(504,7,504,29)
    c.lineTo(504,131);c.quadraticCurveTo(504,153,482,153)
    c.lineTo(30,153);c.quadraticCurveTo(8,153,8,131)
    c.lineTo(8,29);c.quadraticCurveTo(8,7,30,7);c.closePath()
    c.fillStyle=gradient;c.fill()
    c.lineWidth=5;c.strokeStyle=cream;c.stroke()
    // Outward arrow, at the outside of each panel. Never mirror the type.
    c.save();c.translate(256+d*174,80);c.scale(d,1)
    polygon([[-44,27],[7,-24],[-21,-24],[-21,-46],[46,-46],[46,21],[24,21],[24,-7],[-27,44]],cream,13)
    c.restore()
    c.save();c.translate(256-d*176,80)
    c.beginPath();c.arc(0,0,52,0,TAU);c.fillStyle=ink;c.fill()
    if(speed){
      polygon([[3,-38],[29,-38],[9,-7],[33,-7],[-17,42],[-6,9],[-32,9]],'#fff969')
    }else{
      c.rotate(-.235)
      polygon([[-41,-25],[41,-25],[41,-8],[36,-5],[36,5],[41,8],[41,25],[-41,25],[-41,8],[-36,5],[-36,-5],[-41,-8]],'#ffcb38')
      c.fillStyle=ink
      for(let i=-2;i<=2;i++)c.fillRect(16,i*9-3,3,6)
      const pts=[]
      for(let i=0;i<10;i++){
        const r=i%2?9.3:19,a=i*PI/5
        pts.push([-9+r*Math.sin(a),-r*Math.cos(a)])
      }
      polygon(pts,cream,3)
    }
    c.restore()
    const label=speed?'加速':'领券'
    c.font='900 109px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle=ink;c.fillStyle=ink
    c.strokeText(label,256,85,226);c.fillText(label,256,85,226)
    c.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshBasicMaterial({map,alphaTest:.45,toneMapped:false})
}
function forkFace(fast){
  const sign=new T.PlaneGeometry(14.18,2.216)
  const uv=sign.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,(uv.getY(i)+(fast===1?1:0))*.5)
  return sign
}

// Vertex alpha underlays stay contact-dark near the centre and taper toward
// the outside. All underlays share one instanced mesh and require no texture.
function groundShade(){
  const points=[],colors=[],idx=[]
  const c=new T.Color(0x301731)
  for(const [radius,alpha] of [[0,.51],[.54,.34],[.78,.2],[1,0]])for(let k=0;k<14;k++){
    points.push(radius*Math.sin(TAU*k/14),0,radius*Math.cos(TAU*k/14))
    colors.push(c.r,c.g,c.b,alpha)
  }
  for(let j=0;j<3;j++)for(let k=0;k<14;k++){
    const a=j*14+k,b=j*14+(k+1)%14
    idx.push(a,a+14,b,b,b+14,a+14)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  geometry.setIndex(idx)
  return geometry
}
const burstPalettes={
  fruit:[0xff5125,0x87da35,0xffac1d,0xfc275c,0xc77827],
  energy:[0x32dbee,0x99ffff,0xeeeeff,0x41adde],
  coin:[0xffcb15,0xffe951,0xffffff,0xf99c00],
  banana:[0xeaa00a,0xffe836,0xffd200],
  cone:[orange,0xff8632,pale,navy],
  van:[0xff5e33,0xfae146,0xffffff,0x1ebeca],
  finish:[0x03eac7,0x008cff,0xff357c,0xffd438,0xffffff]
}

export function buildProps(scene,track,items){
  const id=track.id||0,theme=themes[id]
  const base=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.59,metalness:.04})
  const gold=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.32,metalness:.16,emissive:0xffa400,emissiveIntensity:.16})
  const batches=new Map(),obj=new T.Object3D(),dummy=new T.Object3D(),color=new T.Color()
  function place(geom,mat=base){
    const obj=new T.Mesh(geom,mat);scene.add(obj);return obj
  }
  const finish=place(finishGate(id))
  finish.position.set(track.x(track.length),track.y(track.length),-track.length)
  const forks=track.forks||[],gantry=forks.length&&forkFrame(theme)
  const art=forks.length&&forkArt(),faces=new Map()
  const signs=forks.map(f=>{
    const s=f.s-12,frame=place(gantry)
    frame.position.set(track.x(s),track.y(s),-s)
    if(!faces.has(f.fast))faces.set(f.fast,forkFace(f.fast))
    const panel=place(faces.get(f.fast),art)
    panel.position.set(frame.position.x,frame.position.y+7.357,-s+.335)
    frame.visible=panel.visible=false
    return {s,frame,panel,pitch:Math.atan((track.y(s+1)-track.y(s-1))*.5)}
  })
  const shadow=new T.InstancedMesh(groundShade(),new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,depthWrite:false}),items.length+2+2*signs.length)
  const fragments=new T.InstancedMesh(unitCube,new T.MeshBasicMaterial({color:0xffffff}),118)
  const pulp=new T.InstancedMesh(unitDodec,base.clone(),36)
  pulp.material.vertexColors=false
  const slopes=items.filter(o=>o.k==='ramp')
  const nodes=items.map(o=>{
    const {s,d,k,w}=o
    const x=lane(track,s,d),y=track.y(s)
    if(k==='ramp'){
      const ramp=place(kicker(track,o))
      ramp.position.set(x,y,-s);ramp.visible=false
      return {o,ramp}
    }
    const count=Math.max(1,Math.round(w/.86)),dir=d<0?-1:1
    const key=o.energy?'energy':k==='van'?k+dir:k==='cone'?k+count:k
    if(!batches.has(key)){
      const shape=o.energy?bolt():k==='coin'?voucher():k==='van'?marketVan(dir,theme):
        k==='banana'?bananaPeel():k==='cone'?barricade(count):marketCrate()
      batches.set(key,{shape,capacity:0,material:o.energy?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):k==='coin'?gold:base})
    }
    const batch=batches.get(key)
    batch.capacity++
    const scaleX=w/({banana:1.39,coin:1.18,van:3.165,fruit:1.73,cone:count*.88-.09}[k]||w)
    const scaleY=k==='van'?.74:k==='cone'?.84:1
    const r=k==='coin'&&slopes.find(r=>s>=r.s-6&&s<r.s+12&&Math.abs(x-lane(track,s,r.d))<r.w*.5)
    const boostHeight=r?(s<r.s?1.3*(1+(s-r.s)/6):1.3+.19*(s-r.s)):0
    return {o,batch,x,y,z:-s,scaleX,scaleY,dir,boostHeight,wasHit:false,age:0,
      pitch:Math.atan((track.y(s+1)-track.y(s-1))*.5),
      yaw:-Math.atan((lane(track,s+1,d)-lane(track,s-1,d))*.5)}
  })
  // Stream only the objects inside the chase camera window, in one draw
  // per shape. Ramps retain per-plank geometry curved to their own branch.
  const grouped=Array.from(batches.values(),b=>b.mesh=new T.InstancedMesh(b.shape,b.material,b.capacity))
  const streams=[...grouped,shadow,fragments,pulp]
  for(const group of streams){
    group.frustumCulled=group.visible=false
    group.count=0;group.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(group)
  }
  const particles=[]
  const confetti=id===0?burstPalettes.finish:id===1?
    [0xff582a,0xfd3926,0xffcb1b,0xf89026,0xfff0a3]:[0x00ddff,0x3487ff,0xaffaff,0xe3c6ff,0xffffff]
  function scatter(kind,x,y,z,propSpeed,dir){
    const count=kind==='finish'?46:kind==='fruit'?27:kind==='coin'?13:kind==='energy'?7:17
    const palette=kind==='finish'?confetti:burstPalettes[kind]
    if(!palette)return
    for(let k=0;k<count;k++){
      const a=k*2.399+z,speed=1.8+Math.random()*6
      const chunks=kind==='fruit'&&k%2
      const w=chunks?.11+Math.random()*.092:kind==='coin'||kind==='energy'?.082:.097
      const party=kind==='finish'
      particles.push({x,y,z,dir,life:party?2.2:.78,elapsed:0,vx:party?-dir*speed*.92:speed*Math.sin(a),
        vy:(party?6:3)+Math.random()*(party?6:5.2),vz:5*Math.cos(a)-propSpeed*.48,
        col:palette[k%palette.length],chunk:!!chunks,w,party,phase:a})
    }
  }
  function shade(x,y,z,w,length,pitch){
    dummy.rotation.set(pitch,0,0)
    dummy.position.set(x,y+.044,z);dummy.scale.set(w,1,length)
    dummy.updateMatrix();shadow.setMatrixAt(shadow.count++,dummy.matrix)
  }
  let finished=false,prev=0
  return function update(state,t,dt){
    const cursor=state.s
    if(cursor+6<prev||cursor<3&&prev>3){
      particles.length=0;finished=false
    }
    prev=cursor
    for(const m of streams)m.count=0
    for(const {s,frame,panel,pitch} of signs){
      const delta=s-cursor
      frame.visible=panel.visible=delta<151&&delta>(state.air>2.3?2:-5)
      if(frame.visible)for(const d of [-1,1])shade(frame.position.x+d*7.49,frame.position.y,-s,.91,.8,pitch)
    }
    finish.visible=cursor>=track.length-157
    if(finish.visible){
      for(const d of [-1,1])shade(finish.position.x+d*7.31,finish.position.y,-track.length,1.07,.83,0)
      if(!finished&&cursor>track.length-2){
        finished=true
        for(const d of [-1,1])scatter('finish',finish.position.x+d*6.5,finish.position.y+3,-track.length,0,d)
      }
    }
    for(const n of nodes){
      const {o,x,y,z,pitch,yaw,dir}=n
      const delta=o.s-cursor
      if(n.ramp){n.ramp.visible=delta<131&&delta>-11;continue}
      if(!o.hit){n.wasHit=false;n.age=0}
      else if(!n.wasHit){
        n.wasHit=true;n.age=0
        if(o.attracted)scatter('coin',lane(track,cursor,state.d),track.y(cursor)+state.air+1.65,-cursor,state.speed,dir)
        else if(Math.abs(delta)<10)scatter(o.energy?'energy':o.k,x,y+(o.k==='coin'?1.43+n.boostHeight:.69),z,state.speed,dir)
      }else n.age+=dt
      const elapsed=n.age,k=o.k
      if(delta>131||delta< -11||o.hit&&elapsed>(k==='coin'?.33:.75))continue
      // Passed items must clear the chase camera. Keep the full silhouette
      // while an item can still collide, then retract before it fills the lens.
      const recede=o.attracted?0:k==='coin'?Math.min(1,(delta+1.2)/2.4):o.hit?1:Math.min(1,(delta+6)/4)
      if(recede<=0)continue
      obj.rotation.set(pitch,0,0)
      obj.position.set(x,y+.015,z)
      obj.scale.set(n.scaleX,n.scaleY,1).multiplyScalar(recede)
      if(k==='coin'){
        const pull=state.magnet>0&&!o.energy&&!o.hit&&Math.abs(o.d-state.d)<9&&(!track.spread(o.s)||state.side*o.d>0)&&(!state.side||state.side*o.d>=0)
        const size=(o.energy?.84:1)*Math.max(.001,1-elapsed*6)
        obj.rotation.set(-.26,yaw+.51*Math.sin(2.9*t+.31*o.s)+elapsed*15,.15*Math.sin(t*3.7+.34*o.s))
        obj.position.y+=1.36+n.boostHeight+.119*Math.sin(t*4+.21*o.s)+elapsed*5.8
        obj.position.z-=elapsed*state.speed*.77
        obj.scale.multiplyScalar(size)
        if(pull||o.attracted){
          const q=o.attracted?1:Math.pow(Math.max(0,Math.min(1,(20-delta)/12)),1.7)
          obj.position.x+=(lane(track,cursor,state.d)-x)*q
          obj.position.y+=(track.y(cursor)+state.air+1.5-obj.position.y)*q+Math.sin(q*PI)*1.7
          obj.position.z+=(-cursor-obj.position.z)*q
        }else if(!o.hit)shade(x,y,z,.52*recede,.273*recede,pitch)
      }else if(o.hit){
        const heavy=k==='van'
        const time=elapsed*(heavy?1.8:1.55)
        obj.position.x+=dir*(heavy?5.4:3.4)*time
        obj.position.y+=Math.max(0,time*(1-time))*(heavy?3.5:8.7)
        obj.position.z-=elapsed*state.speed*.27
        obj.rotation.set(pitch-time*4,time*dir*1.4,-dir*time*(heavy?1.45:5.2))
        obj.scale.multiplyScalar(Math.max(.01,1-time*time))
      }else{
        if(k==='banana')obj.rotation.y=.24*Math.sin(t*4+o.s)
        if(k==='van')shade(x+dir*.42*recede,y,z,1.69*recede,2.418*recede,pitch)
        else shade(x,y,z,o.w*.736*recede,(k==='fruit'?.92:k==='cone'?.68:.786)*recede,pitch)
      }
      obj.updateMatrix()
      const mesh=n.batch.mesh
      mesh.setMatrixAt(mesh.count++,obj.matrix)
    }
    for(let j=particles.length-1;j>=0;j--){
      const b=particles[j],group=b.chunk?pulp:fragments
      const a=b.elapsed+=dt
      if(a>=b.life){particles[j]=particles[particles.length-1];particles.pop();continue}
      if(group.count>=group.instanceMatrix.count)continue
      const radius=b.w*Math.min(1,(b.life-a)*4)
      dummy.position.set(b.x+b.vx*a,b.y+b.vy*a-(b.party?5.8:10)*a*a,b.z+b.vz*a)
      dummy.rotation.set(b.phase+7*a,b.phase+5*a,13*a)
      if(b.chunk)dummy.scale.setScalar(radius)
      else dummy.scale.set(radius,radius*2.29,radius*.47)
      dummy.updateMatrix()
      group.setMatrixAt(group.count,dummy.matrix)
      group.setColorAt(group.count++,color.set(b.col))
    }
    for(const m of streams){
      m.visible=m.count>0
      if(m.visible){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
    }
  }
}


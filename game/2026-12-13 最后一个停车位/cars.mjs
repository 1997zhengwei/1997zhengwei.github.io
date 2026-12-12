// Pocket-sized car club. Measurements are in metres; negative Z is the nose.
// Each shell is drawn as a stack of rounded outlines. Panels, painted details
// and roof sculptures are baked into the same vertex-color buffer as the shell.
import * as T from 'three'

const PI=Math.PI, HALF=PI*.5
const rubber='#222438', ink='#232840', glass='#24435d', ice='#76cbda', milk='#fff8db', chrome='#bdd8e2'
const scarlet='#f03746', honey='#ffb609', leaf='#70cd4b', mint='#14bd9f', cocoa='#69293a'
const bodies=[
  ['bus','#ffc116',ink,'school'],
  ['van','#ee492a','#ffcf31','burger'],
  ['coupe','#61d4bd','#724138','coffee'],
  ['hatch','#38a1ec','#fff4ea','shark'],
  ['sport','#f7fbff','#2353aa','siren'],
  ['van','#ff8dab','#b7ffde','gelato'],
  ['bug','#6bd545','#ffee98','frog'],
  ['pickup','#ff8627','#2263b5','freight'],
  ['hatch','#ffdb5e','#16aea8','cab'],
  ['sport','#8349d8','#09efdc','bass'],
  ['bug','#f07aab','#ab2947','daisy'],
  ['van','#40bed9','#ff3646','present'],
  ['hatch','#ff7552','#344053','sushi'],
  ['sport','#353352','#ff5638','devil'],
  ['bug','#5cc4fd','#fff887','duck'],
  ['coupe','#e7653f','#fef9cf','surf'],
  ['hatch','#f39e40','#8a493b','scrap'],
]
const profiles={
  // glass width, length, offset, top height, rounding, roof taper
  bus:[1.80,2.94,-.08,1.91,.26,.94],
  van:[1.79,2.95,-.02,1.73,.26,.94],
  hatch:[1.76,2.37,.21,1.54,.40,.84],
  sport:[1.72,2.1,.07,1.39,.45,.74],
  coupe:[1.74,2.14,.22,1.47,.47,.8],
  pickup:[1.75,1.71,-.51,1.75,.26,.88],
  bug:[1.76,2.38,.10,1.54,.64,.84],
}

const matte=new T.MeshLambertMaterial({vertexColors:true})
const paint=(c,k)=>new T.Color(c).multiplyScalar(k)
function workshop(){
  const pts=[],tints=[]
  const vertex=(pt,c)=>{pts.push(...pt);tints.push(c.r,c.g,c.b)}
  function tri(a,b,c,col,shade=1){
    const tint=paint(col,shade)
    vertex(a,tint);vertex(b,tint);vertex(c,tint)
  }
  function quad(a,b,c,d,col,shade=1){
    tri(a,b,c,col,shade);tri(a,c,d,col,shade)
  }
  // Counterclockwise in X,Z, so the natural polygon normal points down.
  function line([x,y,z,width,length,round],res){
    const outline=[],r=Math.min(width*.499,length*.499,round)
    for(let k=0;k<4;k++){
      const ex=(k===0||k===3?1:-1)*(width*.5-r)
      const ez=(k<2?1:-1)*(length*.5-r)
      for(let j=0;j<=res;j++){
        const angle=HALF*(k+j/res)
        outline.push([x+ex+r*Math.cos(angle),y,z+ez+r*Math.sin(angle)])
      }
    }
    return outline
  }
  function loft(sections,colors,res=3){
    const rings=sections.map(profile=>line(profile,res))
    for(let j=0;j<rings.length;j++){
      const a=rings[j],b=rings[j+1],center=sections[j].slice(0,3)
      for(let k=0;k<a.length;k++){
        const l=(k+1)%a.length
        if(j===0)tri(center,a[k],a[l],colors[0],.61)
        if(b)quad(a[k],b[k],b[l],a[l],colors[j])
        else tri(center,a[l],a[k],colors.at(-1))
      }
    }
  }
  function lump(c,x,y,z,w,h,l,r=0,yaw=0,tilt=0){
    if(r&&!yaw&&!tilt){
      loft([[x,y-h/2,z,w,l,r],[x,y+h/2,z,w,l,r]],[c],r>.09?2:1)
      return
    }
    const points=[]
    for(let j=0;j<8;j++){
      const i=j&1?w/2:-w/2,t=j&2?h/2:-h/2,q=j&4?l/2:-l/2
      const u=i*Math.cos(tilt)-t*Math.sin(tilt)
      points.push([x+u*Math.cos(yaw)+q*Math.sin(yaw),y+i*Math.sin(tilt)+t*Math.cos(tilt),z-u*Math.sin(yaw)+q*Math.cos(yaw)])
    }
    for(const ids of [[0,2,3,1],[5,7,6,4],[4,6,2,0],[1,3,7,5],[2,6,7,3],[0,1,5,4]]){
      quad(...ids.map(i=>points[i]),c)
    }
  }
  // Revolve an authored profile about Y (or X for wheels / Z for headlights).
  function turn(c,x,y,z,levels,axis=1,count=12){
    function point(t,k){
      const [h,r]=levels[k],a=t*2*PI/count,u=r*Math.cos(a),v=r*Math.sin(a)
      if(axis===0)return [x+h,y-u,z+v]
      if(axis===2)return [x+u,y-v,z+h]
      return [x+u,y+h,z+v]
    }
    for(let t=0;t<count;t++){
      for(let k=0;k<levels.length-1;k++){
        const a=point(t,k),b=point(t,k+1),d=point(t+1,k),e=point(t+1,k+1)
        const col=Array.isArray(c)?c[k]:c
        if(levels[k+1][1])tri(a,b,e,col)
        if(levels[k][1])tri(a,e,d,col)
      }
    }
  }
  function disk(c,x,y,z,r,d,axis=1,count=12){
    turn(c,x,y,z,[[-d/2,0],[-d/2,r],[d/2,r],[d/2,0]],axis,count)
  }
  function dome(c,x,y,z,r,h){
    turn(c,x,y,z,[[0,0],[0,r],[h*.45,r*.91],[h*.82,r*.60],[h,r*.21],[h,0]])
  }
  function orby(c,x,y,z,r){
    turn(c,x,y,z,[[-r,0],[-r*.78,r*.64],[-r*.38,r*.94],[0,r],[r*.38,r*.94],[r*.78,r*.64],[r,0]],1,10)
  }
  function mesh(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
    g.computeVertexNormals()
    return new T.Mesh(g,matte)
  }
  return {tri,quad,loft,lump,turn,disk,dome,orby,mesh}
}

function sculpture(work,style,x,y,z,accent){
  const {lump,turn,dome,disk,orby,tri,quad}=work
  switch(style){
    case 'scrap':{
      // A spare tyre on a crooked luggage rack and two canvas straps.
      for(const side of [-1,1]){
        lump(cocoa,x+side*.56,y+.09,z,.074,.17,1.45)
        lump(chrome,x,y+.15,z+side*.46,1.36,.094,.09)
      }
      disk(rubber,x,y+.316,z,.515,.224)
      disk(ink,x,y+.434,z,.397,.029)
      disk('#ba8876',x,y+.455,z,.31,.034)
      for(let i=0;i<5;i++)disk(cocoa,x+.21*Math.sin(i*1.257),y+.479,z+.21*Math.cos(i*1.257),.053,.04)
      for(const side of [-1,1])lump('#f8d382',x+side*.34,y+.503,z,.093,.045,1.31,0,-.085)
      break
    }
    case 'school':{
      // A hand-painted number one and checkerboards on both edges of the tin roof.
      lump(ink,x,y+.013,z,1.03,.026,1.37,.16)
      lump(honey,x,y+.03,z,.922,.019,1.273,.14)
      lump(ink,x+.06,y+.051,z,.235,.019,.903)
      lump(ink,x,y+.051,z+.38,.582,.021,.17)
      lump(ink,x-.134,y+.051,z-.281,.375,.021,.167,0,.61)
      for(const s of [-1,1]){
        for(let j=0;j<12;j++)for(let k=0;k<2;k++)
          lump((j+k)%2?milk:ink,s*(.593+k*.132),y+.012,z+(j-5.5)*.135,.133,.022,.135)
        lump(ink,s*.511,y+.04,z-1.015,.416,.085,.179,.056)
        lump('#ff3927',s*.511,y+.098,z-1.015,.358,.06,.156,.04)
        lump(ink,s*.503,y+.035,z+.995,.316,.082,.172,.045)
        lump('#ff7012',s*.503,y+.09,z+.995,.213,.043,.145,.04)
      }
      break
    }
    case 'burger':
      disk('#dd6d22',x,y+.064,z,.48,.127)
      disk(leaf,x,y+.134,z,.5,.073)
      disk(cocoa,x,y+.231,z,.484,.13)
      lump('#ffcc07',x,y+.312,z,.89,.061,.89,0,.63)
      disk('#e82a26',x,y+.359,z,.455,.062)
      dome('#f79831',x,y+.396,z,.48,.258)
      for(let j=0;j<7;j++)lump(milk,.26*Math.cos(j*1.82),y+.62,z+.26*Math.sin(j*1.82),.057,.029,.104,.018)
      break
    case 'coffee':
      turn(milk,x,y,z,[[0,0],[0,.225],[.69,.335],[.69,0]])
      turn('#b4643a',x,y,z,[[.13,.253],[.468,.31]])
      disk(mint,x,y+.309,z-.29,.115,.024,2)
      disk(cocoa,x,y+.707,z,.376,.102)
      disk('#48313e',x,y+.79,z,.323,.078)
      lump(milk,x,y+.831,z-.211,.181,.024,.058)
      break
    case 'shark':
      // A swept fin, capped at the base.
      for(const s of [-1,1]){
        const a=[s*.154,y,z-.64],b=[s*.147,y,z+.421],d=[0,y+.78,z+.51]
        if(s===1)tri(a,d,b,'#18577d');else tri(a,b,d,'#18577d')
      }
      tri([.154,y,z-.64],[-.154,y,z-.64],[0,y+.78,z+.51],ice)
      tri([-.147,y,z+.421],[.147,y,z+.421],[0,y+.78,z+.51],ice)
      break
    case 'siren':
      lump(ink,x,y+.056,z,1.11,.114,.436,.098)
      lump(milk,x,y+.165,z,.238,.151,.395,.04)
      for(const s of [-1,1]){
        lump(s===1?scarlet:'#2675ff',x+s*.334,y+.197,z,.437,.188,.395,.079)
        lump(s===1?'#ff8d64':ice,x+s*.334,y+.304,z,.331,.031,.238,.072)
      }
      break
    case 'gelato':
      turn('#d88142',x,y,z,[[0,.195],[.189,.299],[.189,.316],[.258,.316]])
      orby(milk,x,y+.339,z,.292)
      orby(scarlet,x,y+.577,z,.082)
      break
    case 'frog':
      dome('#60c639',x,y,z,.549,.33)
      for(const s of [-1,1]){
        orby('#72dc37',x+s*.271,y+.304,z-.146,.174)
        disk(milk,x+s*.271,y+.34,z-.268,.136,.083,2)
        disk(ink,x+s*.271,y+.347,z-.318,.079,.024,2)
      }
      break
    case 'freight':
      for(const s of [-1,1]){
        const j=z+1.461
        lump(s===-1?'#ffbe5b':'#ef9141',s*.348,y-.492,j,.625,.606,.911,.031)
        lump(milk,s*.348,y-.181,j,.123,.018,.883)
        lump(ink,s*.348+.164,y-.181,j+.217,.139,.013,.159)
      }
      break
    case 'cab':
      lump(ink,x,y+.052,z,.859,.106,.472,.041)
      lump('#ffe343',x,y+.20,z,.782,.274,.396,.058)
      for(let j=0;j<6;j++)for(let k=0;k<2;k++){
        if((j+k)%2)lump(ink,x+(j-2.5)*.109,y+.343,z+(k-.5)*.114,.109,.018,.114)
      }
      break
    case 'bass':
      lump(ink,x,y+.115,z,1.092,.231,.582,.073)
      for(const s of [-1,1]){
        disk(accent,s*.267,y+.236,z,.21,.03)
        disk(ink,s*.267,y+.254,z,.155,.04)
        dome('#ee429e',s*.267,y+.282,z,.088,.053)
      }
      break
    case 'daisy':
      for(let j=0;j<7;j++)disk(milk,.383*Math.cos(j*2*PI/7),y+.093,z+.383*Math.sin(j*2*PI/7),.193,.181)
      dome('#ffae21',x,y+.178,z,.263,.158)
      break
    case 'present':
      lump(scarlet,0,y+.043,z,.241,.081,2.443,.04)
      lump(scarlet,0,y+.046,z,1.51,.071,.245,.04)
      for(const s of [-1,1])lump('#ee2144',s*.233,y+.164,z,.499,.207,.363,0,.29*s,.25*s)
      orby('#c42a4d',x,y+.234,z,.167)
      break
    case 'sushi':
      lump(milk,0,y+.186,z,.731,.366,1.172,.235)
      lump('#f85738',0,y+.422,z,.868,.153,1.283,.139)
      for(let k=-2;k<3;k++)lump('#ffbd75',0,y+.511,z+.213*k,.729,.024,.049,0,-.153)
      lump(ink,0,y+.267,z,.907,.53,.255,.031)
      break
    case 'devil':
      for(const s of [-1,1])turn('#ff4936',s*.436,y,z,[[0,.191],[.166,.18],[.459,.097],[.657,0]],1,7)
      break
    case 'duck':
      orby('#ffd52d',x,y+.277,z+.102,.329)
      orby('#ffe231',x,y+.494,z-.193,.241)
      lump('#ff8526',0,y+.45,z-.444,.249,.115,.179,.049)
      for(const s of [-1,1])orby(ink,s*.096,y+.541,z-.414,.052)
      break
    case 'surf':
      for(const s of [-1,1]){
        lump(ink,0,y+.036,z+s*.575,1.18,.075,.116,.024)
        lump(s===1?mint:milk,s*.237,y+.118,z,.406,.088,2.32,.2)
        lump(s===1?milk:mint,s*.237,y+.17,z,.092,.02,2.073,.046)
        lump(ink,s*.237,y+.207,z+.844,.061,.082,.24)
      }
  }
}

const rivalPaint=['#12b99e','#8c51dd','#f6a757','#ff6e8b','#375bc4','#8673ff','#facc53','#2ccadd',
 '#ee6c35','#ff4f71','#8a6bce','#e84391','#4c79da','#ab385d','#24b784','#827de9']
function shell(i,second){
  const [kind,paint0,trim,decal]=bodies[i]
  const body=second?rivalPaint[i]:paint0
  const [width,length,cz,roof,r,shrink]=profiles[kind]
  const bus=kind==='bus',van=bus||kind==='van',sport=kind==='sport'
  const top=van?.99:sport?.76:.854
  const w=workshop(),{disk,loft,lump,turn,orby}=w
  const shade=paint(body,.72),pale=new T.Color(body).lerp(new T.Color(milk),.22)
  loft([[0,.184,0,1.50,3.01,.251],[0,.277,0,1.864,3.393,.221],[0,.349,0,1.89,3.449,.183]],[rubber,ink])
  loft([
    [0,.344,0,1.895,3.431,.185],[0,.407,0,1.925,3.445,.186],
    [0,top-.124,0,1.929,3.368,.225],[0,top-.022,0,1.84,3.255,.232],[0,top,0,1.717,3.138,.207],
  ],[shade,body,body,pale])
  // Greenhouse, continuous dark rubber trim and raised pillars.
  const crown=roof-.099
  const wz=cz+(van?0:.056)
  loft([
    [0,top-.025,cz,width,length,r],[0,top+.024,cz,width+.01,length+.015,r],
    [0,crown-.055,wz,width*shrink,length*shrink,r*.79],
    [0,crown,wz,width*shrink,length*shrink,r*.79],
  ],[ink,glass,ink])
  loft([
    [0,crown,wz,width*shrink+.02,length*shrink+.04,r*.85],
    [0,roof-.038,wz,width*shrink+.05,length*shrink+.046,r*.85],
    [0,roof,wz,width*shrink-.053,length*shrink-.048,r*.73],
  ],[shade,bus?body:kind==='bug'?milk:body])
  const posts=van?4:kind==='pickup'?1:2
  for(const side of [-1,1]){
    for(let k=0;k<posts;k++){
      const start=posts===1?0:(k/(posts-1)-.5)*(length-2*r)
      const end=start*shrink
      const lower=cz+start,upper=wz+end
      const post=van?body:ink
      const lx=side*(width/2+.012),ux=side*(width*shrink/2+.014)
      const corners=[[lx,top,lower-.048],[ux,crown,upper-.048],[ux,crown,upper+.048],[lx,top,lower+.048]]
      w.quad(...(side===1?corners:corners.reverse()),post)
    }
    // Mirrors, door catches, wheel arch lips and the lower sill.
    lump(ink,side*.936,top+.133,cz-length*.33,.114,.087,.16,.026)
    lump(body,side*.946,top+.174,cz-length*.33,.096,.139,.215,.034)
    lump(ice,side*.946,top+.181,cz-length*.33+.111,.078,.098,.024,.009)
    lump(trim,side*.963,.427,0,.026,.06,1.268)
    if(!bus)lump(ink,side*.966,top-.143,cz+.154,.024,.05,.24)
    for(const ax of [-1.069,1.069]){
      const lip=(j,r)=>[side*.976,.348+r*Math.sin(j*PI/12),ax+r*Math.cos(j*PI/12)]
      for(let j=0;j<12;j++){
        const ring=[lip(j,.301),lip(j,.405),lip(j+1,.405),lip(j+1,.301)]
        w.quad(...(side===1?ring:ring.reverse()),rubber)
      }
    }
    if(bus||decal==='cab'){
      for(let n=-7;n<=7;n++)for(let j=0;j<2;j++){
        lump(Math.abs(n+j)%2?ink:milk,side*.967,top-.19-.119*j,n*.151,.016,.122,.152)
      }
    }
    if(kind==='pickup')lump(ink,side*.823,.928,.935,.163,.152,1.25,.051)
    // A wide bright corner stripe at each end of the front bumper.
    lump(chrome,side*.6,.364,-1.705,.34,.127,.082,.036)
    lump(milk,side*.6,.407,-1.738,.282,.042,.016)
    lump(ink,side*.63,.608,1.687,.438,.266,.096,.031)
    lump(milk,side*.648,.533,1.733,.356,.058,.018)
    lump(chrome,side*.583,.352,1.692,.48,.115,.097,.034)
    if(bus){
      disk(ink,side*.55,1.765,-1.516,.069,.088,2)
      disk('#ff5258',side*.55,1.765,-1.57,.055,.021,2)
    }
    if(sport||kind==='coupe'){
      lump(trim,side*.14,top+.008,-1.283,.145,.014,.481,.018)
      lump(trim,side*.14,top+.008,1.444,.145,.014,.211,.014)
    }
  }
  // Headlights become eyes, and a rounded grille doubles as a smiling mouth.
  const lampY=bus?.708:.566,eye=bus?.217:.153
  for(const s of [-1,1]){
    const x=.515*s
    disk(shade,x,lampY,-1.672,eye*1.16,.095,2,16)
    disk(ink,x,lampY,-1.712,eye*1.055,.031,2,16)
    disk(milk,x,lampY,-1.73,eye,.019,2,16)
    const pupil=x-s*.028
    disk(ink,pupil,lampY,-1.743,eye*.604,.01,2,16)
    disk('#ffffff',pupil+.036,lampY+.052,-1.751,eye*.175,.004,2,8)
  }
  const base=bus?.503:.404
  for(let k=-4;k<=4;k++){
    const x=k*.048
    lump(ink,x,base+2.55*x*x,-1.719,.062,bus?.072:.05,.045,0,0,Math.atan(4.8*x))
  }
  if(bus){
    // Three marker lights and pale glass reflection over the front windshield.
    for(const x of [-.218,0,.218])disk('#ffdc5a',x,1.777,-1.491,.049,.046,2)
    lump('#426d82',.377,1.36,-1.544,.067,.507,.026,0,0,-.36)
    lump('#426d82',.187,1.347,-1.544,.131,.507,.026,0,0,-.36)
    lump(ink,0,.898,1.595,1.416,.123,.158,.029)
    for(let k=-4;k<=4;k++)lump(k%2?milk:ink,.144*k,.889,1.684,.144,.083,.03)
  }
  if(sport){
    for(const x of [-.568,.568])lump(ink,x,top+.129,1.407,.092,.26,.151)
    lump(trim,0,top+.291,1.407,1.821,.088,.366,.068)
  }
  lump(ink,0,.491,1.696,.473,.194,.092,.029)
  lump('#ffda32',0,.49,1.742,.396,.139,.012)
  for(let j=0;j<4;j++)lump(ink,(j-1.5)*.073,.491,1.749,.035,j%2?.08:.043,.005)
  if(i===16){
    for(const side of [-1,1]){
      lump('#8f5239',side*.968,.607,.043,.04,.37,.75)
      lump('#ba6747',side*.976,.69,-.24,.038,.25,.37)
      for(const sign of [-1,1])lump('#fae1a3',side*.999,.648,.039,.077,.079,.65,0,sign*.025,sign*.39)
      lump('#8e4c38',side*.74,.37,side*1.702,.28,.21,.055)
      lump(ink,side*.86,.31,1.739,.19,.095,.2)
    }
    for(const r of [-.59,.59])lump('#ffe9b0',-.46,.64,-1.775,.59,.086,.035,0,0,r)
    lump('#954e3a',.47,.853,-1.48,.53,.029,.28,0,.08)
    lump('#b96539',-.51,.512,1.761,.716,.253,.045)
    for(const tilt of [-.59,.59])lump('#ffefc2',-.51,.54,1.793,.519,.083,.029,0,0,tilt)
    lump('#65515e',0,.287,1.772,1.86,.128,.142,0,0,-.055)
    lump('#d3b696',.428,1.17,1.336,.64,.12,.049,0,0,.38)
  }
  sculpture(w,decal,0,roof,wz,trim)
  return w.mesh()
}

const wheelMemo=new Map()
function rolling(kind){
  if(!wheelMemo.has(kind)){
    const w=workshop()
    const c=kind==='bus'?honey:kind==='sport'?mint:milk
    w.turn([rubber,ink,rubber,ink,rubber],0,0,0,[[-.089,0],[-.089,.307],[-.051,.352],[.052,.352],[.09,.307],[.09,0]],0,16)
    for(const sign of [-1,1]){
      w.disk(chrome,sign*.09,0,0,.222,.014,0)
      w.disk(ink,sign*.097,0,0,.18,.013,0)
      w.disk(c,sign*.104,0,0,.082,.012,0)
      for(let j=0;j<5;j++){
        const phase=j*2*PI/5
        const cy=Math.cos(phase)*.134,cz=Math.sin(phase)*.134
        const dot=(a)=>[sign*.109,cy+Math.cos(a)*.03,cz+Math.sin(a)*.03]
        for(let j=0;j<6;j++)w.tri([sign*.109,cy,cz],dot(sign*j*PI/3),dot(sign*(j+1)*PI/3),c)
      }
    }
    wheelMemo.set(kind,w.mesh().geometry)
  }
  return new T.Mesh(wheelMemo.get(kind),matte)
}

function brakeLights(i){
  const w=workshop()
  for(const s of [-1,1]){
    w.lump(milk,s*.63,.649,1.73,.367,.134,.038,.017)
    w.lump(milk,s*.63,.742,1.694,.322,.046,.103,.016)
    if(i===0)w.lump(milk,s*.503,2.012,.915,.218,.029,.143,.035)
  }
  const lamps=w.mesh()
  lamps.material=new T.MeshBasicMaterial({color:'#d42841'})
  return lamps
}

let contact
function undercarriage(){
  if(!contact){
    const data=new Uint8Array(64*96*4)
    for(let y=0;y<96;y++)for(let x=0;x<64;x++){
      const k=(y*64+x)*4
      const d=Math.pow(Math.pow(Math.abs((x-31.5)/24.5),4)+Math.pow(Math.abs((y-47.5)/39),4),.25)
      data[k]=21;data[k+1]=27;data[k+2]=48;data[k+3]=Math.round(Math.min(98,Math.max(0,(1.24-d)*270)))
    }
    const map=new T.DataTexture(data,64,96)
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true
    contact=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(2.72,4.2).rotateX(-HALF),contact)
  shadow.position.y=.018
  return shadow
}

export function makeCar(i,second=false){
  const root=new T.Group()
  const frame=shell(i,second),lamps=brakeLights(i)
  root.add(undercarriage(),frame);frame.add(lamps)
  const wheels=[]
  for(const z of [-1.069,1.069]){
    for(const s of [-1,1]){
      const tyre=rolling(bodies[i][0])
      tyre.position.set(s*.889,.352,z)
      root.add(tyre)
      wheels.push(tyre)
    }
  }
  let angle=0,lean=0,nod=0,clock=0,prev=0
  function update(speed=0,steer=0,dt=0,brake=false,impact=0){
    const elapsed=T.MathUtils.clamp(dt,0,.1)
    const force=T.MathUtils.clamp(impact,0,1)
    const k=1-Math.exp(-elapsed*13)
    clock+=elapsed
    angle=(angle-speed*elapsed/.352)%(2*PI)
    for(const wheel of wheels)wheel.rotation.set(angle,wheel.position.z<0?-.49*steer:0,0,'YXZ')
    lean+=(T.MathUtils.clamp(speed/8,-1,1)*steer*.069-lean)*k
    const decel=(prev-speed)/Math.max(.004,elapsed)
    prev=speed
    nod+=(T.MathUtils.clamp(-decel*.003,-.054,.048)-nod)*k
    frame.rotation.set(nod+force*.043*Math.sin(clock*23),0,lean+force*.049*Math.cos(clock*32))
    frame.position.y=Math.sin(clock*19)*.005*Math.min(1,Math.abs(speed)/5)+.047*force*Math.sin(clock*36)
    lamps.material.color.set(brake?'#ff6a37':'#cd2141')
    if(brake)lamps.material.color.multiplyScalar(2.25)
  }
  let grade=0
  function equip(level){
    if(level===grade)return
    grade=level
    for(const w of wheels)w.scale.x=level>=5?2.55:level>=3?1.95:1
  }
  return {root,update,frame,equip}
}



// One shared accessory mesh per grade. It travels with the player and can be
// previewed on any of the collected cars, without duplicating the whole fleet.
export function makeKit(level){
 const {lump,disk,mesh,tri}=workshop()
 const bright=level>=6?'#59fff7':level>=4?'#ff4987':'#67ebff'
 const edge=level>=5?'#ffba24':chrome
 const body=level>=5?'#432551':'#34486a'
 for(const side of [-1,1]){
  // Bumpers and corner pads, kept below the headlamps.
  lump(body,0,.335,side*1.775,2.05,.221,.21,.066)
  lump(edge,0,.373,side*1.884,1.84,.114,.039)
  for(const s of [-1,1]){
   lump(ink,s*.687,.353,side*1.87,.188,.29,.109,.03)
   lump(bright,s*.687,.35,side*1.93,.103,.138,.025)
  }
  if(level>=3){
   lump(body,side*1.018,.35,0,.16,.245,1.47,.04)
   lump(bright,side*1.107,.41,0,.04,.092,1.32)
   for(const z of [-1.07,1.07]){
    lump(body,side*.991,.757,z,.249,.116,.74,.044)
    lump(edge,side*1.119,.77,z,.031,.057,.64)
   }
  }
  if(level>=4){
   disk(body,side*.616,.56,1.87,.235,.29,2)
   disk(edge,side*.616,.56,2.027,.194,.048,2)
   disk(ink,side*.616,.56,2.059,.154,.025,2)
   disk(bright,side*.616,.56,2.084,.108,.03,2)
   lump(body,side*.681,.873,1.712,.147,.48,.165)
  }
  if(level>=5){
   lump(body,side*1.04,.674,0,.174,.46,1.35,.07)
   for(let n=-1;n<=1;n++)lump(edge,side*1.135,.692,n*.38,.057,.315,.28,.026)
   for(const end of [-1,1])lump(edge,side*.939,.533,1.767*end,.174,.53,.192,.053)
  }
  if(level===6){
   lump(ink,side*1.081,1.233,1.766,.11,.444,.66,.043)
   lump(bright,side*1.146,1.241,1.766,.036,.192,.544)
   lump(edge,side*.721,.934,-1.443,.17,.091,.49)
  }
 }
 if(level>=4){
  const top=level===6?1.28:1.108
  lump(body,0,top,1.766,2.18,.129,.422,.068)
  lump(bright,0,top,1.993,2.09,.073,.041)
  if(level===6){
   lump(edge,0,top+.082,1.766,2.16,.074,.397,.057)
   // Enamel crown standing on the rear wing.
   lump(honey,0,top+.192,1.879,.737,.17,.11,.04)
   for(let i=-1;i<=1;i++){
    const x=i*.26,y=top+.223,h=i?.21:.304
    for(const s of [-1,1]){
     const z=1.88+s*.05
     tri([x-s*.137,y,z],[x+s*.137,y,z],[x+i*.06,y+h,z],honey)
    }
    disk('#ffe992',x+i*.06,y+h,1.88,.057,.125,2)
   }
   disk('#fb3072',0,top+.219,1.944,.081,.064,2)
  }
 }
 return mesh()
}

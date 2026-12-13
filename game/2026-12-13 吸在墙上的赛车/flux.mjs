import * as T from 'three'

// The Tethys magnetic racer. Layered ceramic skins surround a titanium
// keel. Instrumentation, coils and thrust chambers share a switching bus.
const TAU=2*Math.PI
const trims=[
  [0xf2fcff,0x00d7ec,0x00f9ff,0x2194ee,0xd7ff2b],
  [0x9254fb,0xff2486,0xff50cd,0x9d5aff,0xffeeb1],
  [0xff6914,0xffbe13,0xfff02e,0xff790a,0xf4f5fa]
]
const factory=[
 trims[0],
 [0x105165,0x31ffbb,0x98fff4,0x28c1aa,0xf2ff72],
 [0xda2638,0x281c32,0xffc063,0xff370d,0xfff1b6],
 [0x4a24a9,0xde72ff,0x55ecff,0xf334ed,0xe6fbff],
 [0x1b1a38,0xf5b32e,0xffef87,0xff8d16,0xffffff]
]
const chassis=0x11172b,oil=0x202b48,rim=0x354964,alloy=0x7891ad,ice=0xeaffff
const CER=-1,TRIM=-2,LAMP=-3,HOT=-4,KEY=-5
const each=[-1,1]
const circle=(n,r,f,start=0,span=TAU)=>Array.from({length:n+1},(_,i)=>{
  const a=start+span*i/n
  return f(Math.cos(a)*r,Math.sin(a)*r)
})

// Each surface is a run of sections. Vertices are shared along a section
// for soft convex highlights, but split at machined edges.
class Forge{
  xyz=[]; color=[]; triangles=[]; keys=[]; opacity=[]
  write(tone,rows){
    const n=rows[0].length,base=this.xyz.length/3
    const shade=new T.Color(tone<0?trims[0][-tone-1]:tone)
    for(let j=0;j<rows.length;j++){
      for(let k=0;k<n;k++){
        const [x,y,z,alpha=1]=rows[j][k]
        this.xyz.push(x,y,z);this.opacity.push(alpha)
        this.color.push(shade.r,shade.g,shade.b)
        const b=base+j*n+k
        if(j&&k)this.triangles.push(b-n-1,b-n,b,b,b-1,b-n-1)
      }
    }
    if(tone<0)this.keys.push([-tone-1,base,this.xyz.length/3])
  }
  quad(tone,a,b,c,d){this.write(tone,[[a,b],[d,c]])}
  wedge(tone,outer,inner){
    this.write(tone,[[...outer,outer[0]],[...inner,inner[0]]])
    for(const face of [outer,inner])for(let i=1;i<face.length-1;i++){
      const j=this.xyz.length/3
      this.write(tone,[[face[0],face[i],face[i+1]]])
      this.triangles.push(j,j+1,j+2)
    }
  }
  lathe(map,steps,n=20,start=0,span=TAU){
    let last
    for(const [h,r,tone] of steps){
      const next=circle(n,r,(x,y)=>map(h,x,y),start,span)
      if(last)this.write(tone,[last,next])
      last=next
    }
  }
  shaft(tone,p,q,r,n=6){
    const axis=new T.Vector3().subVectors(new T.Vector3(...q),new T.Vector3(...p)).normalize()
    const a=new T.Vector3(Math.abs(axis.x)<.8?1:0,Math.abs(axis.x)<.8?0:1,0).cross(axis).normalize()
    const b=axis.clone().cross(a)
    this.write(tone,[p,q].map(c=>circle(n,r,(x,y)=>new T.Vector3(...c).addScaledVector(a,x).addScaledVector(b,y).toArray())))
  }
  cast(type='paint'){
    const geo=new T.BufferGeometry()
    geo.setIndex(this.triangles)
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    const additive=type==='aura'
    if(additive){
      const rgba=[]
      for(let i=0;i<this.opacity.length;i++)
        rgba.push(this.color[3*i],this.color[3*i+1],this.color[3*i+2],this.opacity[i])
      geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
    }else geo.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    geo.computeVertexNormals()
    const keys=this.keys
    const common={vertexColors:true,side:T.DoubleSide}
    const material=type==='paint'?
      new T.MeshPhongMaterial({...common,shininess:61,specular:0x525f6c}):
      type==='shade'?new T.MeshPhongMaterial({...common,shininess:84,transparent:true,opacity:.54,
        specular:0xa4eaff,depthWrite:false}):
        new T.MeshBasicMaterial({...common,toneMapped:false,...(additive?{
          transparent:true,blending:T.AdditiveBlending,depthWrite:false
        }:{})})
    material.forceSinglePass=true
    const obj=new T.Mesh(geo,material)
    obj.userData.paint=palette=>{
      for(const [k,lo,hi] of keys){
        const c=palette[k]
        for(let i=lo;i<hi;i++)geo.attributes.color.setXYZ(i,c.r,c.g,c.b)
      }
      geo.attributes.color.needsUpdate=true
    }
    return obj
  }
}

function fuselage(m,l,canopy){
  // Longitudinal station table: nose, waist, cockpit sill, flared transom.
  const stations=[
    [-1.975,.365,.278,.419],[-1.91,.53,.163,.529],[-1.681,.652,.143,.563],
    [-1.47,.579,.141,.63],[-1.13,.507,.147,.731],[-.826,.49,.156,.783],
    [-.4,.579,.169,.856],[.035,.643,.165,.865],[.465,.619,.157,.864],
    [.928,.581,.14,.882],[1.245,.62,.135,.89],[1.551,.706,.164,.807],
    [1.736,.673,.219,.762],[1.813,.601,.263,.729]
  ]
  const section=(x,h)=>stations.map(([z,w,y,t])=>[x*w,y+h*(t-y),z])
  for(const s of each){
    const edge=(x,y)=>section(s*x,y)
    m.write(chassis,[edge(0,0),edge(.76,0),edge(.94,.147)])
    m.write(oil,[edge(.94,.147),edge(.982,.337),edge(.98,.489)])
    l.write(LAMP,[edge(.985,.483),edge(.989,.527)])
    m.write(TRIM,[edge(.982,.53),edge(1,.605),edge(.971,.676)])
    m.write(CER,[edge(.971,.676),edge(.931,.79),edge(.826,.908),edge(.631,.977),edge(.37,.993)])
    m.write(chassis,[edge(.369,.993),edge(.347,1.013),edge(.218,1.01)])
    l.write(LAMP,[edge(.309,1.016),edge(.269,1.016)])
    m.write(oil,[edge(.218,1.01),edge(0,1.031)])
    // The hammer-shaped front wing has a long, broken light signature.
    const cut=(v)=>[
      [s*.295,.329+v*.116,-1.967],[s*.69,.322+v*.201,-1.915],
      [s*1.062,.261+v*.22,-1.803],[s*1.074,.272+v*.257,-1.685],
      [s*.723,.319+v*.233,-1.611],[s*.437,.337+v*.193,-1.534]]
    m.wedge(CER,cut(0),cut(1))
    // Recessed make-up air inlets, yellow witness marks and front dihedral.
    const top=(x,y,z)=>[s*x,y,z]
    for(let i=0;i<3;i++){
      const x=.779+i*.078,h=.543-i*.007
      m.quad(i===2?KEY:oil,top(x,h,-1.816),top(x+.049,h-.004,-1.805),
        top(x+.076,h,-1.703),top(x+.027,h,-1.711))
    }
    m.write(chassis,[cut(.147).slice(0,3).map(([x,y,z])=>[x,y,z-.006]),
      cut(.83).slice(0,3).map(([x,y,z])=>[x,y,z-.006])])
    for(const t of [.32,.61])l.write(LAMP,[t,t+.096].map(v=>
      cut(v).slice(0,3).map(([x,y,z])=>[x,y,z-.012])))
    const lip=(h)=>[[s*.19,h,-1.912],[s*.882,h,-1.87],[s*1.076,h,-1.741],[s*.845,h,-1.657],[s*.329,h,-1.66]]
    m.wedge(chassis,lip(.146),lip(.205))
    m.wedge(TRIM,lip(.202),lip(.23))
    m.shaft(rim,[s*.832,.219,-1.763],[s*.832,.334,-1.763],.035)
    l.shaft(LAMP,[s*.268,.374,-1.974],[s*.027,.299,-1.974],.007)
    m.quad(oil,[s*.174,.536,-1.904],[s*.246,.529,-1.904],
      [s*.276,.581,-1.659],[s*.204,.58,-1.667])
    const badge=(x,h,z)=>[s*x,h,z]
    l.quad(KEY,badge(0,.62,-1.584),badge(.085,.639,-1.515),
      badge(.085,.649,-1.477),badge(0,.638,-1.521))
    l.quad(LAMP,badge(0,.645,-1.493),badge(.061,.654,-1.455),
      badge(.061,.662,-1.426),badge(0,.653,-1.469))
    // Cut lines on the forward ceramic heat shield.
    for(let j=0;j<3;j++){
      const z=-1.52+j*.069,y=.644+j*.019,x=.387-.013*j
      m.quad(rim,badge(x,y,z),badge(x-.024,y+.01,z+.032),
        badge(x-.107,y+.014,z+.039),badge(x-.071,y,z))
    }
    // Side intake: hovering two-tone plates layered over the recessed duct.
    const shield=x=>[[s*x,.193,-.629],[s*x,.483,-.704],[s*x,.725,.284],
      [s*x,.694,.57],[s*x,.378,.693],[s*x,.183,.401]]
    m.wedge(chassis,shield(.507),shield(.674))
    const skirt=y=>[[s*.539,y,-.719],[s*.813,y,-.59],[s*.878,y,.28],[s*.769,y,.61],[s*.522,y,.534]]
    m.wedge(oil,skirt(.116),skirt(.21))
    m.wedge(TRIM,skirt(.201),skirt(.251))
    const chine=lift=>[[s*.519,.448+lift,-.768],[s*.823,.27+lift,-.589],
      [s*.833,.462+lift,.178],[s*.709,.746+lift,.766],[s*.482,.768+lift,.557]]
    m.wedge(CER,chine(0),chine(.067))
    for(let k=0;k<5;k++){
      const z=-.341+k*.146
      m.shaft(rim,[s*.715,.219,z],[s*.747,.358+.039*k,z-.056],.026)
    }
    m.shaft(KEY,[s*.83,.345,-.459],[s*.843,.417,-.169],.02)
    // Twin tapering tail vanes rise clear of the rear magnetic rotors.
    const fin=v=>[[s*(.377+v),.814,.458],[s*(.717+v),1.16,1.577],
      [s*(.757+v),1.127,1.784],[s*(.554+v),.701,1.425]]
    m.wedge(CER,fin(0),fin(.062))
    m.shaft(oil,fin(.06)[0],fin(.06)[1],.018)
    l.shaft(LAMP,fin(.026)[1],fin(.026)[2],.028)
    m.shaft(TRIM,fin(.042)[2],fin(.042)[3],.027)
    // Parallel accent inlays follow each vane's swept profile.
    const facet=(a,t,v)=>{
      const [nose,tip,back,foot]=fin(v)
      return nose.map((x,i)=>(1-t)*((1-a)*x+a*tip[i])+t*((1-a)*foot[i]+a*back[i]))
    }
    for(const v of [-.006,.071]){
      function slot(c,i,j,start,end){
        m.quad(c,facet(start,i,v),facet(end,i,v),facet(end,j,v),facet(start,j,v))
      }
      slot(chassis,.31,.688,.15,.866)
      slot(TRIM,.688,.805,.246,.936)
      slot(KEY,.344,.623,.76,.838)
    }
    // Titanium linkages to the four magnetic pods.
    for(const z of [-1.158,1.158]){
      m.shaft(chassis,[s*.402,.432,z],[s*.904,.432,z],.147,10)
      for(const t of each)m.shaft(alloy,[s*.417,.572,z+t*.275],[s*.764,.445,z],.043)
      const socket=(x,v,w)=>[s*x,.432+v,z+w]
      m.lathe(socket,[[.545,.218],[.64,.186,rim],[.662,.161,alloy],[.742,.161,oil]],12)
      l.lathe(socket,[[.696,.163],[.732,.163,LAMP]],12)
      m.shaft(chassis,[s*.465,.654,z],[s*.727,.524,z],.067,8)
      m.shaft(TRIM,[s*.536,.659,z],[s*.742,.543,z],.031,8)
    }
  }
  for(const i of [0,stations.length-1]){
    const [z,w,y,h]=stations[i]
    m.quad(chassis,[-w,y,z],[w,y,z],[w,h,z],[-w,h,z])
  }
  // Sapphire pressure canopy over an illuminated inner pod.
  const dome=(h,w)=>Array.from({length:19},(_,j)=>{
    const t=j*Math.PI/18
    return Array.from({length:15},(_,k)=>{
      const a=k*Math.PI/14
      return [w*Math.cos(a)*Math.sin(t),.772+h*Math.sin(t)*Math.sin(a)+.076*Math.sin(t),
        -.163-.941*Math.cos(t)+.109*Math.sin(t)*Math.sin(a)]
    })
  })
  m.write(0x0a203b,dome(.364,.388))
  canopy.write(0x198bb3,dome(.491,.438))
  const arc=dome(.491,.438)
  for(const k of [2,12])for(let j=1;j<=16;j++)m.shaft(rim,arc[j][k],arc[j+1][k],.014,5)
  for(const k of [4,10])for(let j=3;j<=14;j++)l.shaft(LAMP,arc[j][k],arc[j+1][k],.008,4)
  for(const k of [1,13]){
    for(let j=1;j<17;j++)m.shaft(TRIM,arc[j][k],arc[j+1][k],.022,6)
  }
  const visor=dome(.368,.39)
  for(const k of [5,9])for(let j=3;j<15;j++)l.shaft(HOT,visor[j][k],visor[j+1][k],.018,6)
  for(let i=6;i<15;i+=2)for(let k=4;k<10;k++){
    m.shaft(rim,visor[i][k],visor[i][k+1],.008,6)
  }
  // Rear cooling louvres shield the reactor below.
  for(let j=0;j<6;j++){
    const z=.696+j*.117,y=.937-.053*j/5
    const w=.271+j*.021
    m.quad(rim,[-w,y,z],[w,y,z],[w,y-.038,z+.09],[-w,y-.038,z+.09])
    m.shaft(chassis,[-w,y,z],[w,y,z],.014,5)
  }
}

function rotor(s){
  const disc=new Forge(),wire=new Forge()
  const loc=(h,x,y)=>[s*h,x,y]
  disc.lathe(loc,[[-.147,.108],[-.147,.335,oil],[-.127,.407,rim],[-.081,.432,chassis],
    [.087,.432,chassis],[.124,.417,oil],[.162,.378,CER],[.167,.338,CER],[.158,.315,rim],
    [.132,.3,chassis],[.118,.074,oil]],28)
  wire.lathe(loc,[[.139,.313],[.156,.327,LAMP],[.167,.336,LAMP]],28)
  wire.lathe(loc,[[-.04,.433],[.036,.433,LAMP]],28)
  disc.lathe(loc,[[.124,.086],[.172,.109,rim],[.178,.077,alloy],[.179,.001,chassis]],12)
  disc.lathe(loc,[[-.203,.125],[-.178,.189,alloy],[-.16,.225,oil],[-.148,.243,rim]],16)
  wire.lathe(loc,[[-.178,.192],[-.163,.222,HOT]],16)
  wire.lathe(loc,[[.181,.068],[.182,.001,HOT]],6)
  for(let j=0;j<8;j++){
    const a=j*TAU/8
    const corner=(r,t,h)=>loc(h,r*Math.cos(a+t),r*Math.sin(a+t))
    disc.quad(j%2?rim:alloy,corner(.097,0,.155),corner(.276,.25,.135),corner(.3,.549,.15),corner(.112,.489,.164))
    wire.quad(j%2?LAMP:HOT,corner(.135,.18,.171),corner(.24,.317,.17),corner(.26,.381,.17),corner(.154,.33,.171))
    disc.lathe(loc,[[.168,.378],[.169,.349,j%2?TRIM:oil]],3,a,.435)
    wire.lathe(loc,[[.17,.385],[.171,.357,KEY]],2,a+.553,.128)
    disc.lathe(loc,[[.126,.417],[.142,.404,rim],[.163,.379,alloy]],4,a+.061,.544)
    wire.lathe(loc,[[-.085,.433],[-.051,.434,HOT]],3,a+.216,.291)
    for(const side of each){
      disc.lathe(loc,[[.044*side,.434],[.097*side,.432,rim]],3,a,.225)
    }
  }
  const rotor=disc.cast()
  rotor.add(wire.cast('light'))
  return rotor
}

// The ventral lift plate is normally hidden, becoming visible in a wall
// transfer. The four offset sectors keep spinning after the boost impulse.
function liftPlate(m,l){
  const map=(h,x,z)=>[x,h,z]
  m.lathe(map,[[.194,.459],[.141,.459,oil],[.115,.438,rim],[.114,.38,chassis],
    [.102,.367,TRIM],[.082,.31,oil],[.09,.202,alloy],[.143,.152,rim]],32)
  l.lathe(map,[[.113,.409],[.113,.39,LAMP],[.103,.375,HOT]],32)
  l.lathe(map,[[.142,.166],[.139,.107,LAMP],[.109,.048,ice],[.11,.001,HOT]],20)
  const sweep=new Forge()
  for(let j=0;j<4;j++){
    const a=j*TAU/4
    sweep.lathe(map,[[.076,.312],[.076,.261,LAMP],[.073,.245,ice]],10,a+.125,1.227)
    sweep.lathe(map,[[.071,.238],[.072,.177,HOT]],7,a+.491,.321)
  }
  for(const s of each){
    for(const end of each){
      const start=[s*.281,.131,end*.298]
      const corner=[s*.287,.093,end*.805]
      const hub=[s*.574,.192,end*1.134]
      m.shaft(rim,start,corner,.049)
      m.shaft(rim,corner,hub,.051)
      l.shaft(LAMP,[s*.281,.081,end*.321],[s*.29,.046,end*.824],.013)
      l.shaft(HOT,[s*.29,.046,end*.824],[s*.574,.139,end*1.134],.014)
      for(let j=0;j<5;j++){
        const z=end*(.855+j*.124)
        m.quad(alloy,[0,.103,z],[s*.235,.111,z+end*.052],
          [s*.239,.134,z+end*.102],[0,.129,z+end*.062])
      }
    }
    m.shaft(oil,[s*.484,.134,-1.356],[s*.483,.123,1.34],.059)
    m.shaft(TRIM,[s*.483,.081,-.901],[s*.482,.071,.904],.018)
  }
  return sweep.cast('light')
}

function fluxGap(){
  // Animated luminous half-rings surround the exposed stators only while
  // the wheels are deployed. All four are built into one draw.
  const coils=new Forge()
  for(const side of each)for(const end of each){
    const map=(h,y,z)=>[side*h,.429+y,1.158*end+z]
    for(const t of [0,Math.PI]){
      coils.lathe(map,[[.764,.174],[.781,.19,LAMP],[.784,.168,ice]],12,t+.114,2.522)
      coils.lathe(map,[[.848,.146],[.859,.151,HOT],[.868,.134,LAMP]],10,t+.64,1.856)
      coils.lathe(map,[[.939,.109],[.948,.113,LAMP]],10,t+.081,2.227)
    }
  }
  return coils.cast('light')
}

function reactor(armor,lights,jet,halo){
  for(const s of each){
    const map=(z,u,v)=>[s*.379+u,.489+v,z]
    armor.lathe(map,[[1.509,.238],[1.791,.323,chassis],[1.849,.316,rim],
      [1.927,.251,CER],[1.96,.223,oil],[1.948,.197,alloy],[1.877,.172,chassis]],8)
    lights.lathe(map,[[1.851,.317],[1.876,.296,LAMP]],8)
    lights.lathe(map,[[1.928,.188],[1.939,.165,HOT],[1.911,.118,LAMP],[1.956,.074,ice],[1.96,0,ice]],8)
    // Thermally segmented iris. Each tooth aims into the octagonal core.
    for(let j=0;j<8;j++){
      const a=(.5+j)*TAU/8
      const polar=(r,t,z)=>map(z,r*Math.cos(a+t),r*Math.sin(a+t))
      armor.quad(chassis,polar(.218,-.08,1.958),polar(.218,.08,1.958),
        polar(.106,.172,1.946),polar(.132,.07,1.948))
      armor.shaft(rim,polar(.287,0,1.849),polar(.216,0,1.954),.016)
    }
    // Nested transparent plumes stay translucent when viewed straight into
    // the nozzle. An independent radial flare carries the coloured bloom.
    for(const [tone,layers] of [
      [HOT,[[0,.11,.17],[.083,.158,.24],[.273,.128,.22],[.781,.014,0]]],
      [LAMP,[[0,.109,.42],[.169,.107,.32],[.62,.017,0]]],
      [ice,[[0,.074,.76],[.108,.061,.46],[.413,.002,0]]]
    ]){
      jet.write(tone,layers.map(([z,r,a])=>circle(8,r,(u,v)=>[s*.379+u,v,z,a])))
    }
    for(let k=0;k<5;k++){
      const u=Math.cos(TAU*k/5),v=Math.sin(TAU*k/5)
      const f=(r,z,a,off)=>[s*.379+u*r+off*v,v*r-off*u,z,a]
      jet.quad(LAMP,f(.156,0,.96,.013),f(.156,0,.96,-.013),f(.029,.847,0,-.003),f(.03,.847,0,.003))
    }
    halo.write(LAMP,[[.002,.46],[.143,.37],[.207,.19],[.289,.084],[.379,0]].map(([r,a])=>
      circle(22,r,(u,v)=>[s*.379+u,.489+v,1.966,a])))
    halo.write(LAMP,[[.001,.64],[.04,.38],[.115,.07],[.201,0]].map(([r,a])=>
      circle(16,r,(u,v)=>[s*.655+u*2,.437+v*.78,-1.973,a])))
    const strut=h=>[[s*.043,.244,h],[s*.742,.177,h],[s*.687,.101,h],[s*.072,.109,h]]
    armor.wedge(oil,strut(1.47),strut(1.889))
    lights.shaft(LAMP,[s*.105,.184,1.894],[s*.662,.141,1.894],.016)
    armor.quad(chassis,map(1.771,s*.192,.246),map(1.537,s*.021,.356),map(1.513,-s*.171,.371),map(1.803,-s*.153,.256))
    armor.quad(KEY,map(1.76,s*.141,.264),map(1.601,-s*.012,.335),map(1.59,-s*.086,.346),map(1.762,s*.063,.267))
    lights.shaft(LAMP,[s*.502,.777,1.811],[s*.027,.653,1.883],.028)
  }
  armor.lathe((z,x,y)=>[x,.51+y,z],[[1.754,.165],[1.921,.109,chassis],[1.961,.079,alloy]],4)
  lights.lathe((z,x,y)=>[x,.51+y,z],[[1.961,.079],[1.974,0,KEY]],4)
}

// The five chassis share hard points for rotors, cockpit and core.
function packageFor(id){
 const shell=new Forge(),glow=new Forge()
 const hue=[0,0x3affba,0xff432e,0xb24aff,0xffc137][id]
 for(const d of each){
   const plate=(color,path,thick=.08)=>{
    const face=path.map(([x,y,z])=>[x*d,y,z])
    shell.wedge(color,face,face.map(([x,y,z])=>[x,y-thick,z]))
   }
   const strip=(p,q,w=.036)=>glow.shaft(hue,[p[0]*d,...p.slice(1)],[q[0]*d,...q.slice(1)],w)
   if(id===1||id===4){
    plate(id===1?hue:chassis,[[.55,.79,.17],[1.36,1.63,1.85],[1.3,1.57,2.07],[.55,.8,1.66]])
    strip([.58,.8,.23],[1.36,1.65,1.85],.055)
    plate(CER,[[.36,.63,-1.91],[1.25,.91,-.52],[.89,.93,-.31],[.34,.71,-.81]])
   }
   if(id===2){
    for(const k of each){
     const z=k*1.14
     plate(0xac142a,[[.54,.9,z-.6],[1.04,.91,z-.52],[1.17,.93,z-.37],[1.24,1.03,z+.38],[1.12,1.03,z+.59],[.53,1.02,z+.52]],.17)
     plate(oil,[[.8,.98,z-.22],[1.1,.98,z-.26],[1.19,1.046,z+.4],[.86,1.046,z+.38]],.03)
     glow.shaft(ice,[.57*d,.93,z-.56],[1.08*d,.94,z-.47],.03)
     for(let i=0;i<3;i++)strip([.82,1.053,z+.08+i*.13],[1.2,1.053,z+i*.13],.031)
    }
    shell.shaft(chassis,[d*.72,.83,1.2],[d*.8,1.45,1.6],.1)
    plate(oil,[[0,1.48,1.4],[1.36,1.55,1.41],[1.33,1.56,1.87],[0,1.49,1.79]],.15)
    strip([0,1.47,1.8],[1.34,1.55,1.88],.06)
   }
   if(id===3||id===4){
    for(let k=0;k<2;k++){
     const z=k*.56,x=1.52-k*.19,y=id===4?1.1+k*.35:1.24-k*.44
     plate(k?TRIM:hue,[[.47,.81,-1.11+z],[x,y,1.15+z],[x-.05,y,1.61+z],[.51,.87,.85+z]])
     strip([.5,.83,-1.08+z],[x,y+.02,1.16+z],.046)
     strip([x-.05,y,1.62+z],[.53,.88,.89+z])
    }
    const map=(z,x,y)=>[d*1.1+x,.82+y,z]
    shell.lathe(map,[[.01,.06,oil],[.84,.256,CER],[1.55,.22,chassis],[1.74,.24,hue],[1.78,.18,oil]])
    glow.lathe(map,[[1.79,.18,hue],[1.82,.01,hue]])
   }
   if(id===4){
    plate(hue,[[0,1.09,.22],[.55,1.74,1.84],[.14,1.43,1.9],[0,1.26,1.77]])
    strip([0,1.12,.22],[.55,1.75,1.84])
   }
 }
 const mesh=shell.cast()
 mesh.add(glow.cast('light'))
 return mesh
}
export function flux(){
  const root=new T.Group()
  const hull=new Forge(),power=new Forge(),glass=new Forge(),plume=new Forge(),flare=new Forge()
  fuselage(hull,power,glass)
  reactor(hull,power,plume,flare)
  const plate=liftPlate(hull,power),coils=fluxGap()
  const frame=hull.cast(),hood=glass.cast('shade'),leds=power.cast('light')
  const exhaust=plume.cast('aura'),halo=flare.cast('aura')
  frame.add(hood,leds,exhaust,halo,plate)
  root.add(frame,coils)
  const pods=[]
  for(const s of each)for(const end of each){
    const wheel=rotor(s)
    pods.push({wheel,s,end})
    root.add(wheel)
  }
  const kits=[1,2,3,4].map(packageFor)
  frame.add(...kits)
  let time=0,rotation=0,last=-1
  function animate(dt,speed=0,flip=0,boost=0,damage=0,scheme=0,model=0){
    kits.forEach((part,i)=>part.visible=i+1===model)
    const step=T.MathUtils.clamp(dt||0,0,.084)
    if(last!==scheme+model*3){
      const paint=(scheme===0?factory[model]:trims[scheme]).map(v=>new T.Color(v))
      root.traverse(node=>node.userData.paint?.(paint))
      last=scheme+model*3
    }
    time+=step
    rotation=(rotation-step*speed/.434)%TAU
    const flow=Math.abs(flip),throttle=Math.min(1,speed/61)
    plate.rotation.y=(plate.rotation.y+step*(2.6+speed*.097+flow*5))%TAU
    coils.visible=flow>.105
    coils.scale.x=.814+.185*flow
    coils.material.color.setScalar(.78+.19*Math.sin(time*47))
    for(const {wheel,s,end} of pods){
      const roll=-s*flow*(.709+flip*s*.199)
      const c=Math.cos(roll),t=Math.abs(Math.sin(roll))
      const h=Math.max(.434*c+.097*t,.417*c+.124*t,.378*c+.162*t)
      wheel.position.set(s*(.898+.193*flow),h,end*1.158)
      wheel.rotation.set(rotation,0,roll,'ZXY')
    }
    frame.position.y=.013*Math.sin(time*7)*throttle+.041*flow
    frame.rotation.z=.059*flip+.029*damage*Math.sin(time*55)
    frame.material.emissive.setRGB(.434*damage,.064*damage,.01*damage)
    leds.material.color.setRGB(1,.99-damage*.6,1-damage*.65)
    halo.material.opacity=.53+.27*throttle+.2*boost
    exhaust.position.set(0,.489,1.961)
    exhaust.visible=boost+flow+throttle>.04
    exhaust.scale.z=(.165*throttle+2.4*boost+1.17*flow)*(1+.115*Math.sin(time*66))
  }
  animate(0)
  return {root,animate}
}

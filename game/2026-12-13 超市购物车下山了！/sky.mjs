import * as T from 'three'

// The mountain court. One cloud sea surrounds the whole course. Solid objects
// below use their own world positions, so even distant crags have parallax.
function dawn(root) {
  const clock={value:0}
  const atmosphere=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{clock},
    vertexShader:`
      varying vec3 line;
      void main(){
        line=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
    fragmentShader:`
      varying vec3 line;
      uniform float clock;
      float cloud(float x){
        float p=fract(x)*2.-1.;
        return sqrt(max(0.,1.-p*p));
      }
      void main(){
        vec3 d=normalize(line);
        float u=atan(d.x,-d.z)*.15915494;
        float h=d.y;
        vec3 c=mix(vec3(1.,.77,.41),vec3(.29,.77,.98),smoothstep(-.015,.19,h));
        c=mix(c,vec3(.042,.24,.7),smoothstep(.145,.51,h));
        vec3 delta=d-normalize(vec3(-.075,.116,-1.));
        float r=length(delta);
        float a=atan(delta.y,delta.x);
        float ray=.025*sin(a*27.+clock*.11)+.022*sin(a*39.-clock*.08)+.05*sin(a*9.+clock*.07);
        c+=vec3(1.,.58,.18)*(.46+ray)*exp(-4.2*r);
        c+=vec3(1.,.62,.24)*(.21+.14*ray)*(1.-smoothstep(.0,.006,abs(r-.112)));
        c=mix(c,vec3(1.,1.,.81),1.-smoothstep(.079,.081,r));
        // Long ribbons of golden cloud, and three shelves of rounded mist.
        float w=sin(6.2831853*(u*8.+clock*.005));
        float veil=h-.185-.019*w-.026*sin(106.814*u);
        c=mix(c,vec3(1.,.89,.69),.72*smoothstep(-.003,.003,veil)*(1.-smoothstep(.004,.011,veil))*smoothstep(.23,.85,w));
        for(int i=0;i<3;i++){
          float j=float(i);
          float phase=clock*.006*(1.+j);
          float level=.022-.083*j+.026*sin(6.2831853*(u*(8.+j)+phase));
          float top=level+.034*cloud(u*(33.+j*12.)+phase)+.012*cloud(u*(91.-j*9.)+phase);
          vec3 edge=mix(vec3(1.,.94,.74),vec3(1.,.985,.945),.48*j);
          vec3 shade=mix(vec3(.76,.66,.86),vec3(.39,.61,.935),.44*j);
          float fold=mix(top,level+.033,smoothstep(.006,.061,top-h));
          c=mix(c,mix(edge,shade,smoothstep(.002,.095,fold-h)),1.-smoothstep(top-.002,top+.004,h));
        }
        c=mix(c,vec3(.87,.87,1.),1.-smoothstep(-.75,-.22,h));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const dome=new T.Mesh(new T.SphereGeometry(275,28,16),atmosphere)
  dome.frustumCulled=false;dome.renderOrder=999;root.add(dome)
  return clock
}

const {sin,cos,PI}=Math, TAU=PI*2
const gold=0xffb325,light=0xffed96,amber=0xcc5817,scarlet=0xd12f30,red=0xff5030,
  lacquer=0x7a1840,jade=0x047b7c,aqua=0x19c4ad,deep=0x164462,ink=0x243052,ivory=0xfff5d7,
  white=0xfffcf5,stone=0xb0bfd8,leaf=0x008570
const cube=new T.BoxGeometry(), pearl=new T.IcosahedronGeometry(1,0)
const pebble=new T.DodecahedronGeometry(1), shaft=new T.CylinderGeometry(1,1,1,8)
const bud=new T.CylinderGeometry(.18,1,1,7)
const lantern=new T.SphereGeometry(1,8,5)
const up=new T.Vector3(0,1,0)

// Bake each reusable ornament once. Box, cylinder, and roof surfaces keep
// their vertex colours. There is no material group per roof tile or window.
function workshop(){
  const p=[],colors=[],indices=[],c=new T.Color(),q=new T.Quaternion(),v=new T.Vector3()
  function part(g,tint,x,y,z,w,h,d,turn=0){
    if(turn?.isQuaternion)q.copy(turn)
    else q.setFromAxisAngle(up,turn)
    const at=p.length/3,src=g.attributes.position
    c.set(tint)
    for(let i=0;i<src.count;i++){
      v.set(src.getX(i)*w,src.getY(i)*h,src.getZ(i)*d).applyQuaternion(q)
      p.push(x+v.x,y+v.y,z+v.z);colors.push(c.r,c.g,c.b)
    }
    for(let i=0;i<(g.index||src).count;i++)indices.push(at+(g.index?g.index.getX(i):i))
  }
  function tile(tint,...points){
    c.set(tint)
    const at=p.length/3
    for(const a of points){p.push(...a);colors.push(c.r,c.g,c.b)}
    indices.push(at,at+1,at+2)
    if(points.length===4)indices.push(at,at+2,at+3)
  }
  function beam(tint,a,b,r,g=cube){
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    part(g,tint,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,dir.length(),r,q.setFromUnitVectors(up,dir.normalize()))
  }
  function seal(){
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(p,3))
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    shape.setIndex(indices);shape.computeVertexNormals()
    return shape
  }
  return {part,beam,tile,seal,box:(...a)=>part(cube,...a),orb:(...a)=>part(pebble,...a)}
}

// A concave hip roof. Each eave sweeps up harder at the four tips, and the
// corners have rising gilded ridges instead of flat pyramid silhouettes.
function roof(w,y,rx,rz,h,glazed){
  const {tile,beam,part}=w
  const shades=glazed?[0x047777,0x0e9090,0x28adac]:[0xffa116,0xffbf25,0xffd74e]
  const rings=[[1,-.32],[1,0],[.67,.18],[.43,.48],[.29,1]]
  for(let i=0;i<4;i++){
    const side=i<2?-1:1,corner=i%2===0?side:-side
    function pt(u,j){
      const [r,rise]=rings[j]
      const turn=(j<2?.284:j===2?.088:0)*Math.pow(Math.abs(u),3)
      const height=y+(rise<0?-.19:h*rise)+turn*h
      return i%2?[side*rx*r,height,rz*u*r]:[rx*u*r,height,side*rz*r]
    }
    for(let j=0;j<4;j++){
      for(let k=-4;k<4;k++){
        const u=k/4,a=u+.25
        tile(j===0?gold:shades[(k+5+j)%3],pt(u,j),pt(a,j),pt(a,j+1),pt(u,j+1))
      }
      if(j)beam(light,pt(corner,j),pt(corner,j+1),.134)
    }
    const tip=pt(corner,1)
    beam(gold,tip,[tip[0]*1.036,tip[1]+.45,tip[2]*1.036],.158)
    part(pearl,light,tip[0]*1.036,tip[1]+.47,tip[2]*1.036,.148,.177,.148)
    for(let k=-3;k<=3;k++){
      const a=pt(k/4,1),b=pt(k/4,2)
      beam(glazed?aqua:light,a,b,.082)
    }
  }
  w.box(glazed?deep:lacquer,0,y-.171,0,rx*1.68,.28,rz*1.68)
  w.box(glazed?aqua:gold,0,y+h,0,rx*.635,.214,rz*.635)
}
function lamp(w,x,y,z,size){
  const {part,box}=w
  part(lantern,red,x,y,z,.52*size,.666*size,.52*size)
  for(const sign of [-1,1])part(shaft,gold,x,y+.565*sign*size,z,.322*size,.125*size,.322*size)
  box(light,x,y,z+.518*size,.128*size,.544*size,.044*size)
  box(amber,x,y-.824*size,z,.17*size,.481*size,.17*size)
}
function palace(levels,gate=false){
  const w=workshop(),{box,part,seal}=w
  let y=gate?10.84:0,r=gate?12.8:6
  if(gate){
    for(const side of [-1,1]){
      const x=side*10
      for(const z of [-1.27,1.27]){
        part(shaft,scarlet,x,4.53,z,.52,11.48,.52)
        part(shaft,deep,x,.37,z,.785,2.46,.785)
        for(const h of [1.65,8.49,9.04])part(shaft,gold,x,h,z,.643,.37,.643)
      }
      for(let k=0;k<3;k++)box(k===1?gold:jade,x,8.83+k*.44,0,2.08+k*.81,.45,4.18)
      box(gold,x*.92,8.35,0,1.9,.136,.136)
      lamp(w,x*.842,7.58,0,1.15)
    }
    box(lacquer,0,9.62,0,23,.78,3.89)
    box(gold,0,9.91,0,23.64,.198,4.08)
    box(jade,0,10.31,0,21.81,.55,4.55)
    box(gold,0,9.764,2.33,5.17,1.77,.33)
    box(deep,0,9.764,2.51,4.89,1.55,.138)
    // Golden star flanked by two cloud scrolls.
    for(let k=0;k<10;k++){
      const spoke=i=>[sin(i*PI/5)*(i%2?.34:.68),9.76+cos(i*PI/5)*(i%2?.34:.68),2.64]
      w.tile(light,[0,9.76,2.662],spoke(k),spoke(k+1))
    }
    for(const side of [-1,1])for(let i=0;i<3;i++)box(gold,side*(1.25+.25*i),9.476+i*.215,2.617,.78,.083,.06)
    roof(w,y,r,3.95,2.98,false);y+=2.97;r=5.25
  }else{
    part(shaft,stone,0,-.15,0,5.1,.87,5.1)
    part(shaft,ivory,0,.25,0,5.2,.34,5.2)
    y=.51
  }
  for(let j=0;j<levels;j++){
    const dx=r*.614,h=j?2.49:3.12,roofH=2.02
    box(lacquer,0,y+h*.5,0,dx*1.89,h,dx*1.89)
    box(deep,0,y+.21,0,dx*2.35,.44,dx*2.35)
    box(gold,0,y+.43,0,dx*2.43,.13,dx*2.43)
    for(const side of [-1,1]){
      box(0xffb137,0,y+h*.507,side*dx*.96,dx*1.78,h*.57,.15)
      box(0xffca5a,side*dx*.96,y+h*.507,0,.17,h*.57,dx*1.78)
      for(const f of [.33,.689]){
        box(amber,0,y+h*f,side*dx,dx*1.83,.078,.178)
        box(amber,side*dx,y+h*f,0,.178,.078,dx*1.83)
      }
      for(let i=-2;i<=2;i++){
        box(i%2?amber:scarlet,dx*i*.48,y+h*.52,side*dx,.214,h,.242)
        if(Math.abs(i)<2)box(scarlet,side*dx,y+h*.52,dx*i*.48,.248,h,.219)
        if(i<2){
          box(0xffe379,dx*(i+.5)*.434,y+h*.51,side*dx,.32*dx,h*.283,.107)
          box(0xffed96,side*dx,y+h*.51,dx*(i+.5)*.434,.107,h*.283,.32*dx)
        }
      }
      if(!j)lamp(w,side*r*.79,y+h-.664,r*.61,.79)
    }
    box(jade,0,y+h-.34,0,dx*2.37,.39,dx*2.37)
    box(gold,0,y+h-.13,0,dx*2.54,.16,dx*2.54)
    roof(w,y+h,r,r,roofH,j<levels-1)
    r*=.773;y+=h+roofH*.53
  }
  y+=1
  part(bud,gold,0,y+1.18,0,.37,2.41,.37)
  part(pearl,light,0,y+1.2,0,.421,.518,.421)
  return seal()
}

function peak(){
  const w=workshop(),{part,orb}=w
  // Vertical basalt spires taper into mist. Ochre seams and thick moss
  // emphasize the rim, the one surface where a garden can take root.
  for(let j=0;j<8;j++){
    const a=j*TAU/8,x=4.43*cos(a),z=4.43*sin(a),h=6.5+6*Math.abs(cos(j*12.7))
    part(bud,[0x468891,0x547992,0x326983,0x608ca2][j%4],x,-h*.5-1,z,3,h,3,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI))
    orb(0x254d71,x,-2.45,z,2.8,2.18,2.8)
  }
  part(shaft,0xeca24b,0,-.8,0,7.25,.79,7.25)
  part(shaft,leaf,0,-.43,0,7.56,.544,7.56)
  part(shaft,0x72cc7e,0,-.12,0,7.35,.288,7.35)
  return w.seal()
}
function cascade(){
  const w=workshop()
  for(let i=0;i<7;i++){
    const a=i*.54-1.89,b=a+.54,h=21+3*sin(i*15.6)
    const col=[0x82fffc,0x10c9ed,0xa0fff9,0x61e4fa][i%4]
    w.tile(col,[a,.046,4.3],[b,.046,4.3],[b,0,7.63],[a,0,7.63])
    w.tile(col,[a,0,7.63],[b,0,7.63],[b*1.73,-h,9.6],[a*1.73,-h,9.6])
    w.orb(0xeaffff,a,-.05,7.56,.44,.229,.47)
  }
  return w.seal()
}
function grove(pink){
  const w=workshop(),{beam,orb,part}=w
  const low=pink?0xf27797:0x064e5e,mid=pink?0xffafbd:0x007771,high=pink?0xffdee0:0x51b36e
  beam(0x7b3c2d,[0,-.49,0],[.42,2.18,0],.61)
  beam(0x633332,[.42,2.17,0],[-.785,4.531,.32],.426)
  for(let i=0;i<5;i++){
    const a=i*2.397,x=sin(a)*(i===4?.27:2.16),z=cos(a)*1.66,y=3+i*.62
    beam(0x7e4939,[.3-i*.24,1.95+i*.67,0],[x,y,z],.281)
    const k=pink?1:.59
    part(pearl,low,x,y-.09,z,2.16,1.15*k,1.47)
    orb(mid,x+.28,y+.352*k,z+.13,2.05,1.22*k,1.49)
    part(pearl,high,x-.382,y+.74*k,z+.17,1.43,.966*k,1.22)
    if(pink)for(let j=0;j<3;j++)part(pearl,white,x+1.214*cos(j*2),y+.73+sin(j)*.77,z+.87,.323,.276,.31)
  }
  return w.seal()
}
function post(tall){
  const w=workshop(),{part,box}=w
  box(deep,0,.12,0,.745,.51,.745)
  box(ivory,0,.622,0,.428,1.164,.428)
  box(gold,0,1.176,0,.597,.14,.597)
  if(tall){
    part(shaft,scarlet,0,2.33,0,.189,2.635,.189)
    box(jade,0,3.651,0,.864,.194,.864)
    lamp(w,0,4.492,0,1.26)
    part(bud,jade,0,5.539,0,.929,.599,.926)
    part(pearl,gold,0,5.91,0,.19,.324,.19)
  }else part(pearl,gold,0,1.464,0,.304,.364,.304)
  return w.seal()
}
function cloudBank(){
  const w=workshop()
  for(let j=0;j<7;j++){
    const x=(j-3)*2.78,h=2+sin(j*3.71)+cos(j*1.351)
    w.part(pebble,0xfffaff,x,h*.65,sin(j*2.41)*2.29,3.66,h,3.229)
  }
  return w.seal()
}
function astrolabe(){
  const w=workshop()
  w.part(new T.TorusGeometry(3.93,.181,6,32),gold,0,0,0,1,1,1)
  w.part(new T.TorusGeometry(3.41,.091,5,32),light,0,0,0,1,1,1)
  for(let i=0;i<24;i++){
    const a=i*PI/12,u=sin(a),v=cos(a)
    w.beam(i%3?gold:jade,[u*(i%3?3.49:2.91),v*(i%3?3.49:2.91),0],[u*4.08,v*4.08,0],i%3?.137:.284)
    if(!(i%3))w.part(pearl,i%2?light:aqua,4*u,4*v,0,.54,.54,.54)
  }
  return w.seal()
}
function ibis(){
  const w=workshop()
  w.orb(white,0,0,0,.51,.436,1.11)
  w.orb(ink,0,.106,.671,.346,.32,.76)
  w.beam(white,[0,.057,-.53],[0,.421,-1.924],.136,shaft)
  w.orb(ink,0,.43,-2.001,.195,.194,.327)
  w.orb(scarlet,0,.574,-2.021,.145,.103,.191)
  w.beam(gold,[0,.439,-2.22],[0,.433,-2.977],.098)
  for(const d of [-1,1])w.beam(ink,[d*.165,-.097,.51],[d*.304,-.24,2.39],.057)
  return w.seal()
}
function wing(sign){
  const w=workshop()
  for(let i=0;i<10;i++){
    const t=i/10,v=t+.1
    function pt(p,back){return [sign*(.22+2.64*p),.33*sin(PI*p),-.536+.769*p*p+(back?1.29-p*.7:0)]}
    const a=pt(t,1),b=pt(v,1),tip=pt(t+.05,1)
    tip[2]+=.166+.24*t
    w.tile(i>6?ink:white,pt(t,0),pt(v,0),b,a)
    w.tile(ink,a,b,tip)
  }
  return w.seal()
}
function bridge(track,from,to){
  const w=workshop()
  for(const side of [-1,1]){
    function point(s,d,h){return [track.world(s,d*side),track.y(s)+h,-s]}
    function strip(d1,y1,d2,y2,color){
      for(let s=from;s<to;s+=2){
        const end=Math.min(to,s+2)
        w.tile(color,point(s,d1,y1),point(s,d2,y2),point(end,d2,y2),point(end,d1,y1))
      }
    }
    strip(8.44,-.029,9.48,-.03,ivory)
    strip(9.48,-.03,9.48,-.36,gold)
    strip(9.48,-.36,8.26,-1.34,jade)
    strip(8.26,-1.34,8.26,-1.61,gold)
    strip(8.72,.215,8.72,.428,scarlet)
    strip(8.72,.591,8.72,.774,ivory)
    strip(8.59,.774,8.93,.774,light)
    strip(8.59,.867,8.93,.867,gold)
    strip(8.59,.774,8.59,.867,amber)
  }
  return w.seal()
}

export function buildSky(scene,track){
  const root=new T.Group()
  root.name='云顶天宫'
  scene.add(root)
  scene.fog=new T.Fog(0xffeaca,48,178)
  const clock=dawn(root)
  const {x,y,marks,length,world}=track,[start,falls,blossom,dial,court]=marks
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const temp=new T.Object3D(),rows=[],chunks=[]
  let seed=1087
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function batch(geometry,material=paint){
    const group={geometry,material,places:[]}
    rows.push(group)
    return group.places
  }
  function add(list,s,x0,y0,size=1,angle=0,kind='',phase=0,range=174){
    list.push({s,x:x0,y:y0,size,angle,kind,phase,range})
  }
  // The island's entire footprint must sit outside the shoulder. A single
  // point check could put its downstream corner across a fast fork.
  function bank(s,side,d,r=1){
    let limit=-Infinity
    for(let k=-r;k<=r;k++)limit=Math.max(limit,world(s+k,side*8.5)*side)
    return side*(limit+d)
  }
  for(let a=-24;a<length+26;a+=96){
    const m=new T.Mesh(bridge(track,a,Math.min(length+26,a+96)),paint)
    root.add(m);chunks.push({m,a})
  }
  const pillars=batch(post(false)),lights=batch(post(true)),arch=batch(palace(1,true))
  const towers=batch(palace(3)),pavilion=batch(palace(1)),cliffs=batch(peak())
  const blossomTree=batch(grove(true)),pine=batch(grove(false)),mist=batch(cloudBank())
  const waterfall=batch(cascade(),flat),wheel=batch(astrolabe()),crane=batch(ibis())
  const wingL=batch(wing(-1)),wingR=batch(wing(1))
  const w=workshop()
  w.orb(light,0,0,0,.9,.9,.9)
  w.part(shaft,amber,0,-2.75,0,.28,3.39,.28)
  w.part(shaft,jade,0,-4.213,0,1.68,.67,1.68)
  w.part(shaft,gold,0,-3.826,0,1.34,.16,1.34)
  const hubs=batch(w.seal())
  const cloudDrops=workshop()
  cloudDrops.box(0xffffff,0,0,0,.143,1.9,.081)
  const drops=batch(cloudDrops.seal(),flat)
  const glint=workshop()
  glint.part(pearl,light,0,0,0,.078,.215,.078)
  glint.part(pearl,ivory,0,0,0,.169,.056,.063)
  const sparks=batch(glint.seal(),flat)

  const mainGate=44
  for(const s of [mainGate,falls+117,blossom+78,dial+94,court+39]){
    add(arch,s,x(s),y(s))
  }
  for(let s=-12;s<length+22;s+=4){
    if(track.forks.some(f=>Math.abs(s-f.s+12)<2)||Math.abs(s-length)<2)continue
    for(const side of [-1,1]){
      const high=s%32===0&&s>0
      add(high?lights:pillars,s,world(s,side*8.748),y(s),1,0,'',0,high?124:74)
    }
  }
  function isle(s,side,d,size,elevation,mode){
    const xi=bank(s,side,d+size*7.61,Math.ceil(10*size)),yi=y(s)+elevation
    add(cliffs,s,xi,yi,size)
    const tree=mode==='peach'?blossomTree:pine
    if(mode==='tower'||mode==='hall')add(mode==='tower'?towers:pavilion,s,xi,yi,size,side*-.28)
    else if(mode==='wheel'){
      add(hubs,s,xi,yi+4.63*size,size)
      add(wheel,s,xi,yi+4.63*size,size,-side*.32,'turn',rand()*5)
      add(wheel,s,xi,yi+4.63*size,size*.824,-side*.32,'tilt',rand()*5)
    }else{
      const angle=rand()*TAU
      add(tree,s,xi-1.74*size,yi,size,angle)
      add(tree,s-1.65*size,xi+3.36*size,yi,.617*size,-angle)
    }
    if(mode==='falls'){
      add(waterfall,s,xi,yi,size)
      for(let i=0;i<9;i++)add(drops,s,xi+(i%5-2)*.72*size,yi,size,0,'fall',i*.326)
    }
    add(mist,s-5*size,xi,yi-14*size,size*.99,0,'drift',s)
  }

  // The entry pavilion frames a distant, raised palace. The two landmarks
  // stack at different heights from the low home camera.
  isle(31,-1,2,1.13,-1.2,'peach')
  isle(43,1,1,1.38,-1.5,'tower')
  isle(76,-1,4,1.39,1.2,'tower')
  isle(84,1,8,1.64,7.6,'falls')
  for(let s=start+53,i=0;s<court-13;s+=32+rand()*9,i++){
    for(const side of [-1,1]){
      const a=s+side*8
      const fallsArea=a>=falls&&a<blossom,garden=a>=blossom&&a<dial,orrery=a>=dial
      const near=side===(i%2?1:-1)
      const type=orrery&&near&&i%3!==1?'wheel':
        fallsArea&&(near||i%2===0)?'falls':
        garden&&i%3!==1?'peach':
        near&&i%4===3?'tower':near&&i%3===0?'hall':i%4?'pine':'peach'
      const size=near?.79+rand()*.66:1.14+rand()*.98
      const elevation=type==='falls'?6+rand()*10:near?rand()*5-4:rand()*22-7
      isle(a,side,near?rand()*3:11+rand()*17,size,elevation,type)
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++)isle(court+13+i*42,side,1.5,1.19+i*.293,i*1.5-.5,i===1?'peach':'tower')
    isle(length+47,side,13,2.17,-.8,'tower')
  }
  const palaceBase=x(length)+(x(length)-x(length-5))*7
  add(cliffs,length+49,palaceBase,y(length)-.6,2.75)
  add(towers,length+49,palaceBase,y(length),2.54)
  // Slow, drifting cloud banks and high crags behind the garden.
  for(let s=29;s<length+114;s+=17){
    const side=rand()<.5?-1:1
    add(mist,s,bank(s,side,14+rand()*39,7),y(s)-11-rand()*21,1.6+1.23*rand(),0,'drift',rand()*12)
    if(rand()<.53)add(mist,s,bank(s,side,29+rand()*35,19),y(s)+11+rand()*10,1.1+rand()*.94,0,'drift',rand()*12)
  }
  for(let s=48,n=0;s<length;s+=s<falls?99:208,n++){
    const dir=n%2?1:-1
    for(let i=0;i<4;i++){
      const a=s+4*i,phase=s*.021+i*.19
      const cx=x(a)+dir*(i%2?-1:1)*i*3,cy=y(a)+13.03+i*1.28
      const size=1.28-i*.092
      add(crane,a,cx,cy,size,dir,'fly',phase,134)
      for(const k of [-1,1])add(k===1?wingR:wingL,a,cx,cy,size,dir,'wing'+k,phase,134)
    }
  }
  for(let s=1;s<length+35;s+=2.5){
    const side=rand()<.5?1:-1
    add(sparks,s,world(s,side*(4+5.1*rand())),y(s)+1+6*rand(),.3+rand()*.67,side,'spark',rand()*6,48)
  }

  // Sorted station ranges set a hard upper bound on each pool. No topology
  // or material is rebuilt when coasting, changing lane or restarting.
  for(const layer of rows){
    const v=layer.places.sort((a,b)=>a.s-b.s)
    let max=0,left=0
    for(let i=0;i<v.length;i++){
      while(v[left].s<v[i].s-205)left++
      max=Math.max(max,i-left+1)
    }
    const mesh=layer.mesh=new T.InstancedMesh(layer.geometry,layer.material,Math.max(max,1))
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false;mesh.count=0;root.add(mesh);layer.first=0
  }
  return function update(s,t,dt){
    clock.value=t
    for(const {m,a} of chunks)m.visible=a<s+178&&a+96>s-15
    for(const row of rows){
      const {mesh,places}=row
      mesh.count=0
      while(row.first&&places[row.first-1].s>=s-28)row.first--
      while(row.first<places.length&&places[row.first].s<s-28)row.first++
      for(let i=row.first;i<places.length;i++){
        const p=places[i],gap=p.s-s
        if(gap>174)break
        if(gap>p.range)continue
        const {size,kind,phase,angle}=p
        temp.position.set(p.x,p.y,-p.s)
        temp.rotation.set(0,angle,0,'YXZ')
        temp.scale.setScalar(size)
        if(kind==='drift'){
          temp.position.x+=2.8*sin(phase+t*.146)
          temp.position.y+=.84*cos(phase+t*.24)
        }else if(kind==='turn'||kind==='tilt'){
          temp.rotation.z=t*.547+phase
          if(kind==='tilt'){temp.rotation.y+=1.18*sin(t*.88+phase);temp.rotation.x=.92}
        }else if(kind==='fall'){
          const k=(phase+t*.687)%1
          temp.position.y-=size*(1.44+k*18.94)
          temp.position.z+=size*(7.978+1.98*k)
        }else if(kind==='spark'){
          temp.position.y+=1.3*sin(t*1.64+phase)
          temp.position.x+=.72*cos(t*.7+phase)
          temp.rotation.z=t*.49+phase
          temp.scale.multiplyScalar(.55+.45*sin(phase+t*2.75))
        }else if(kind){
          const a=phase+t*.267
          temp.position.x+=18*sin(a)*angle
          temp.position.z+=6*cos(a)
          temp.position.y+=sin(t*1.92+phase)*.68
          temp.rotation.y=-angle*Math.atan2(18*cos(a),6*sin(a))
          temp.rotation.z=.136*sin(a)
          if(kind!=='fly'){
            const side=kind==='wing1'?1:-1
            // Both wings share the body pose and hinge about the shoulder.
            temp.rotation.z+=side*(.18+.648*sin(t*4.34+phase))
          }
        }
        temp.updateMatrix()
        mesh.setMatrixAt(mesh.count++,temp.matrix)
      }
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
}

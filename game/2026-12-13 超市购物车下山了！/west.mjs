import * as T from 'three'

const PI=Math.PI, tau=PI*2
const {sin,cos}=Math
const sides=[-1,1]
const chalk='#fff9df',cream='#fff1bf',cherry='#f83864',orange='#ff8c34',lemon='#ffcf35'
const teal='#1fd8b9',grape='#9361ee',pink='#ff88bd',aqua='#5be7fe',berry='#a12258',cocoa='#803e43'
const ink='#1b163b',indigo='#342465',jade='#08ffe1',ruby='#ff2459',mango='#ffcb54',lilac='#d06cf9',ice='#61d9ff'
const sprinkles=[cherry,teal,lemon,grape,pink,aqua],tubeLight=[ruby,jade,mango,lilac,ice]

function texture(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'))
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// A single atlas for the marquees, shop signs and lightboxes.
function lettering(night){
  const names=night?
    ['霓虹夜市','拉面','夜猫食堂','寿司','烧鸟','冰茶','章鱼烧','咖啡','串串','不夜城','夜市站','星光港']:
    ['糖果乐园','MILK','甜甜圈','CAKE','泡泡糖','SODA','冰淇淋','POP!','棉花糖','糖果工厂','欢乐园','糖果城堡']
  const map=texture(1024,768,ctx=>{
    for(let i=0;i<12;i++){
      const c=night?tubeLight[i%5]:[cherry,'#078d9c',berry,'#6845b4'][i%4]
      ctx.save()
      ctx.translate(i%2*512,128*Math.floor(i/2))
      ctx.fillStyle=night?'#181039':c;ctx.fillRect(0,0,512,128)
      ctx.strokeStyle=night?c:cream;ctx.lineWidth=5
      ctx.strokeRect(8,8,496,112)
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='900 89px "Microsoft YaHei","PingFang SC",sans-serif'
      if(night){
        ctx.shadowColor=c;ctx.shadowBlur=15
        ctx.lineWidth=5;ctx.strokeText(names[i],256,69,390)
      }
      ctx.fillStyle=night?'#fffcdf':chalk
      ctx.fillText(names[i],256,69,390)
      ctx.fillStyle=night?c:lemon
      for(const x of [42,470]){
        ctx.save();ctx.translate(x,64);ctx.rotate(PI/4);ctx.fillRect(-10,-10,20,20);ctx.restore()
      }
      ctx.restore()
    }
  })
  map.anisotropy=2
  return new T.MeshBasicMaterial({map,side:T.DoubleSide})
}

// Six twisted wedges on a peppermint candy.
function swirl(){
  const positions=[],colors=[]
  for(let i=0;i<12;i++){
    const dye=new T.Color(i%2?cherry:chalk)
    const at=(j,k)=>{
      const a=j*tau/12+k*1.75
      positions.push(k*cos(a),k*sin(a),.103*(1-k*k))
      colors.push(dye.r,dye.g,dye.b)
    }
    for(let j=0;j<6;j++){
      const lo=j/6,hi=(j+1)/6
      at(i,lo);at(i,hi);at(i+1,hi)
      at(i,lo);at(i+1,hi);at(i+1,lo)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

export function buildWest(scene,track){
  const {x,y,spread,marks,length}=track
  const night=track.id===6
  scene.fog=new T.Fog(night?'#42256b':'#ffdbeb',night?44:58,night?133:151)
  const root=new T.Group()
  root.name=night?'Moonlight market':'Peppermint festival'
  scene.add(root)
  let state=947+track.id*394
  const roll=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  const pick=arr=>arr[Math.floor(roll()*arr.length)]
  const box=new T.BoxGeometry(),round=new T.SphereGeometry(1,8,5),dot=new T.IcosahedronGeometry(1,0)
  const post=new T.CylinderGeometry(1,1,1,8),taper=new T.CylinderGeometry(.61,1,1,12)
  const peak=new T.ConeGeometry(1,1,12),ring=new T.TorusGeometry(1,.285,6,20)
  const mint=swirl(),flat=new T.PlaneGeometry(1,1),floor=flat.clone().rotateX(-PI/2)
  const main=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial()
  const twirl=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const far=new T.MeshBasicMaterial({fog:false}),sign=lettering(night)
  const haze=texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,1,32,32,32)
    g.addColorStop(0,'#ffffffeb');g.addColorStop(.42,'#ffffff6b');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const halo=new T.MeshBasicMaterial({map:haze,depthWrite:false,transparent:true,opacity:.57,blending:T.AdditiveBlending})
  const ao=new T.MeshBasicMaterial({map:haze,depthWrite:false,transparent:true,opacity:.53})
  const temp=new T.Object3D(),color=new T.Color()
  let batches=new Map(),labels=[],coords=[]
  function part(g,X,Y,Z,w,h,d,tint,ry=0,rz=0,rx=0,mat=main){
    if(g===round&&mat===main&&Math.max(w,h,d)<.81)g=dot
    const key=g.id*100000+mat.id
    if(!batches.has(key))batches.set(key,{g,mat,data:[]})
    temp.position.set(X,Y,Z);temp.rotation.set(rx,ry,rz,'YXZ')
    temp.scale.set(w,h,d);temp.updateMatrix()
    const r=Math.max(w,h,d),visibility=mat===halo?73:Math.min(158,Math.max(mat===lit?80:50,30+41*r))
    batches.get(key).data.push([temp.matrix.clone(),tint,-Z-visibility])
  }
  function label(i,X,Y,Z,w,h,ry=0){
    for(const [a,b] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
      labels.push(X+(a-.5)*w*cos(ry),Y+(b-.5)*h,Z-(a-.5)*w*sin(ry))
      coords.push((i%2+.008+.984*a)/2,1-(Math.floor(i/2)+.026+.948*(1-b))/6)
    }
  }
  function flush(parent,ordered=false){
    if(labels.length){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(labels,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
      parent.add(new T.Mesh(g,sign));labels=[];coords=[]
    }
    for(const {g,mat,data} of batches.values()){
      const m=new T.InstancedMesh(g,mat,data.length)
      if(ordered){
        data.sort((a,b)=>a[2]-b[2])
        m.userData.from=Float32Array.from(data,p=>p[2])
      }
      for(let i=0;i<data.length;i++){
        m.setMatrixAt(i,data[i][0]);m.setColorAt(i,color.set(data[i][1]))
      }
      m.computeBoundingSphere();parent.add(m)
    }
    batches.clear()
  }
  // Entire footprints remain outside the pavement, even at diverging forks.
  function edge(s,k,d,r=1){
    let b=-Infinity
    for(let i=-Math.ceil(r);i<=Math.ceil(r);i++)b=Math.max(b,x(s+i)*k+spread(s+i))
    return (b+d)*k
  }
  const slope=s=>Math.atan(.5*(y(s+1)-y(s-1)))
  function shadow(X,s,w,d){
    part(floor,X,y(s)-.021,-s,w,1,d,night?'#110b2a':'#773760',0,0,slope(s),ao)
  }
  function bar(x1,y1,x2,y2,z,r,c,m=main){
    part(box,(x1+x2)*.5,(y1+y2)*.5,z,Math.hypot(x2-x1,y2-y1)+.01,r,r,c,0,Math.atan2(y2-y1,x2-x1),0,m)
  }
  // Camera-relative sky fades through the lower edge of the fog.
  const horizon=new T.Group()
  root.add(horizon)
  const shell=new T.SphereGeometry(256,40,48),vtx=shell.attributes.position,col=[]
  const stops=night?[
    [-1,'#100d24'],[-.12,'#3c2163'],[.025,'#ab3ba4'],[.18,'#4c2f96'],[.42,'#171961'],[1,'#060922']
  ]:[
    [-1,'#ffc89e'],[-.15,'#ffc2d6'],[.005,'#fff0cb'],[.16,'#95edff'],[.4,'#47b4ff'],[1,'#6264ee']
  ]
  for(let j=0;j<vtx.count;j++){
    const f=vtx.getY(j)/256
    let i=1
    while(i<stops.length-1&&f>stops[i][0])i++
    const [a,A]=stops[i-1],[b,B]=stops[i]
    col.push(...color.set(A).lerp(new T.Color(B),(f-a)/(b-a)).toArray())
  }
  shell.setAttribute('color',new T.Float32BufferAttribute(col,3))
  horizon.add(new T.Mesh(shell,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.BackSide})))
  const cloud=new T.SphereGeometry(1,12,8),softColor=[]
  for(let j=0;j<cloud.attributes.position.count;j++){
    const k=.5+.5*cloud.attributes.position.getY(j)
    softColor.push(.46+.54*k,.51+.49*k,.89+.11*k)
  }
  cloud.setAttribute('color',new T.Float32BufferAttribute(softColor,3))
  const shaded=new T.MeshBasicMaterial({vertexColors:true,fog:false})
  const backdrop=(g,X,Y,Z,w,h,d,c)=>part(g===round?cloud:g,X,Y,Z,w,h,d,c,0,0,0,g===round?shaded:far)
  if(night){
    backdrop(round,-24,25,-173,13,13,5,'#fff7d8')
    for(let j=0;j<210;j++)backdrop(dot,roll()*380-190,roll()*101+7,-189,.29,.39,.24,'#ffecce')
    for(let j=-15;j<=15;j++){
      const X=j*9,Z=-141+roll()*16,h=roll()*34+11
      backdrop(box,X,h*.5-27,Z,9.2,h+6,8,pick(['#281d5b','#473275','#352567']))
      for(let k=0;k<7;k++)backdrop(box,X+(k%2)*3-1.5,h-27-k*3,Z+4.11,1.94,.56,.34,pick(['#9870ff','#467be2','#ffa3aa']))
      if(j%3===0)backdrop(box,X,h-23,Z,7,.62,9,'#fa64c4')
    }
  }else{
    for(let j=-8;j<=8;j++){
      const h=roll()*13+13
      backdrop(round,j*22,-17,-139+roll()*17,22,h,22,pick(['#d8b2ff','#ffccdb','#aceedd']))
      backdrop(round,j*22,h-22,-128,12,6,12,'#fff6d7')
      const X=j*24+5,Y=12+roll()*46,Z=-178+roll()*36
      for(let k=-1;k<=1;k++)backdrop(round,X+k*8,Y-Math.abs(k)*2.3,Z,9,7-Math.abs(k)*2.6,8,k%2?'#fffbf8':'#fff8ef')
    }
  }
  flush(horizon)
  const floats=new T.Group()
  horizon.add(floats)
  for(let j=0;j<(night?38:10);j++){
    const X=roll()*176-88,Y=roll()*35+5,Z=-roll()*52-45
    if(night){
      backdrop(taper,X,Y,Z,.43,.93,.43,'#ffab44')
      backdrop(dot,X,Y-.57,Z,.25,.32,.25,'#fff1a9')
    }else{
      const c=pick(sprinkles),k=1.1+roll()*2
      backdrop(round,X,Y,Z,k,k*1.12,k,c)
      backdrop(post,X,Y-.24*k,Z,k,.27*k,k,cream)
      backdrop(peak,X,Y-.92*k,Z,.724*k,.86*k,.724*k,c)
      backdrop(box,X,Y-1.48*k,Z,k*.57,k*.37,k*.57,cocoa)
    }
  }
  flush(floats)

  const groundMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  function ground(group,start){
    const pts=[],inks=[]
    for(let s=start;s<start+80;s++)for(const k of sides){
      function band(a,b,c,h=-.045,z=h){
        color.set(c)
        for(const [q,d,e] of [[s,a,h],[s+1,a,h],[s+1,b,z],[s+1,b,z],[s,b,z],[s,a,h]]){
          pts.push(x(q)+k*(d+spread(q)),y(q)+e,-q)
          inks.push(color.r,color.g,color.b)
        }
      }
      const p=Math.floor(s/2)%2
      band(8.48,8.66,night?(k===1?jade:ruby):cream)
      band(8.66,10.51,night?(p?'#543161':'#472858'):(p?'#ffc5c9':'#ffdaaf'))
      band(10.51,11.12,night?'#282245':chalk)
      band(11.12,42,night?'#372048':'#f0a7ae')
      band(42,84,night?'#31134a':'#ffc8e2',-.045,-27)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(inks,3))
    group.add(new T.Mesh(geo,groundMat))
  }

  // Building coordinates: u is along the storefront, v is height, d is
  // positive toward the street. Even deep shop backs clear the forks.
  function shop(s,k,index,factory=false){
    const X=edge(s,k,13.2,7),Y=y(s),Z=-s,a=-k*PI*.5
    const c=night?pick(tubeLight):pick(sprinkles),h=factory?8.2:night?4.3:5.1
    const facade=night?pick([indigo,'#472057','#532850']):pick(['#ffc378','#ffb7d6','#8be3ef','#ffeab5'])
    const block=(u,v,d,w,h,l,color,mat=main,rx=0)=>part(box,X-k*d,Y+v,Z+k*u,w,h,l,color,a,0,rx,mat)
    const sphere=(u,v,d,r,g,color)=>part(round,X-k*d,Y+v,Z+k*u,r,g,r,color)
    shadow(X-k*.6,s,10,15)
    block(0,h*.5-1,-3,11.4,h+2,6,facade)
    block(0,h,-2.9,11.9,.56,6.7,night?ink:cream)
    block(0,h+.29,-2.9,11.94,.13,6.73,c,lit)
    block(0,1.76,.05,10.7,3.28,.21,night?ink:'#375085')
    block(0,2.08,.18,10.23,2.37,.14,night?'#f19040':'#59badc',lit)
    for(let j=-2;j<=2;j++){
      block(j*2.14,2.09,.278,.119,2.69,.1,night?ink:chalk)
      if(night)block(j*2.14+.66,2.63,.297,.86,.178,.103,'#fff09f',lit)
    }
    block(0,.43,.68,10.6,1.33,1.27,night?'#80244a':c)
    block(0,1.14,.66,10.81,.19,1.48,night?'#f0a966':cream)
    for(let j=-4;j<=4;j++){
      const u=j*1.157,cloth=night?(j%2?ruby:'#852150'):(j%2?c:chalk)
      block(u,3.37,1.17,1.174,.153,2.36,cloth,main,.25)
      block(u,2.923,2.29,1.166,.41,.15,cloth)
      if(!night)part(round,X-k*2.3,Y+2.776,Z+k*u,.108,.27,.571,cloth)
      if(night){
        block(u,1.38,.82,.71,.34,.61,j%2?mango:ink)
        if(j%2===0)lantern(X-k*2.37,Y+2.265,Z+k*u,.32,c)
      }else sphere(u,1.355,.8,.284,.279,pick(sprinkles))
    }
    for(const j of sides)block(j*5.14,1.18,2.15,.13,3.99,.13,night?ruby:cocoa)
    const i=night?index%8+1:factory?9:index%8+1
    block(0,4.35,.275,6.96,1.97,.28,night?ink:cocoa)
    label(i,X-k*.43,Y+4.35,Z,6.83,1.79,a)
    // End-on signs face the direction of travel.
    block(k*5.42,5.13,-2.49,.897,1.97,6.86,night?ink:c)
    label(i,X+k*2.49,Y+5.13,Z+5.878,6.72,1.85)
    if(night){
      block(k*4,4.37,2.1,.19,3.1,3.84,ink)
      label(i,X-k*2.08,Y+4.37,Z+4.116,3.73,1.28)
      block(k*4,5.159,2.1,.21,.18,3.8,c,lit)
      block(k*4,3.581,2.1,.21,.18,3.8,c,lit)
      block(0,3.973,2.32,10.97,.132,.176,c,lit)
      block(0,.819,1.39,10.19,.046,.053,c,lit)
      if(index%2===0)mascot(X+k*.98,Y+6.68,Z,index%4===2)
      else{
        block(k*4.63,7.43,2.06,.882,6.34,1.91,ink)
        block(k*4.63,7.43,2.97,.94,6.26,.128,c,lit)
        for(let j=0;j<3;j++){
          const v=Y+5.651+j*1.773
          part(box,X-k*2.072,v,Z+5.132,1.137,1.137,.08,c,0,PI*.25,0,lit)
          part(box,X-k*2.072,v,Z+5.188,.71,.71,.074,ink,0,PI*.25,0,lit)
        }
      }
    }else if(factory){
      for(const q of sides){
        const H=q>0?11:8
        for(let j=0;j<8;j++)part(post,X+k*2.96,Y+h+j*H/8,Z+q*3.31,1.17,H/8+.01,1.17,j%2?cream:cherry)
        part(post,X+k*2.96,Y+h+H-.38,Z+q*3.31,1.41,.774,1.41,cocoa)
        for(let j=0;j<4;j++)sphere(q*3.31+j*.66,h+H+1.7*j,-2.99-j*.9,1.03+.32*j,1.24+j*.32,'#ffe8ef')
      }
      for(let j=-2;j<=2;j++){
        block(j*2.11,6.521,.15,1.71,1.91,.26,cream)
        block(j*2.11,6.521,.31,1.383,1.533,.19,'#56306f')
      }
      for(let j=0;j<9;j++)sphere(j*1.258-4.93,h+.423,.05,.708,.636,cream)
      part(post,X,Y+8.21,Z+1.373,.372,9.1,.372,lemon,0,PI*.5)
    }else{
      for(let j=-4;j<=4;j++)sphere(j*1.256,h+.13,.008,.714,.347,cream)
      donut(X+k*2.48,Y+h+2.56,Z,2.51,c)
    }
  }
  function donut(X,Y,Z,r,c){
    part(ring,X,Y,Z,r,r,r,'#c97941')
    part(ring,X,Y+r*.024,Z+.142*r,r,.989*r,r*.901,c)
    for(let j=0;j<16;j++){
      const a=j*tau/16
      part(box,X+r*cos(a),Y+r*sin(a),Z+.391*r,.186*r,.057*r,.079*r,j%3?pick(sprinkles):cream,0,a+j*1.14)
    }
  }
  function sweets(s,k,n){
    const X=edge(s,k,11.22,2),Y=y(s),Z=-s,c=pick(sprinkles)
    shadow(X,s,4.5,4.4)
    part(post,X,Y+1.614,Z,.167,5.5,.167,cream)
    for(let i=0;i<4;i++)part(post,X,Y+.71*i+.63,Z,.181,.25,.181,c)
    if(n%4===0){
      part(taper,X,Y+3.69,Z,1.27,3.81,1.27,'#e49245',0,PI)
      for(let j=0;j<3;j++)part(round,X+(j===1?.42:-.24),Y+5.07+j*.83,Z,1.36-j*.177,1.196-j*.151,1.39-j*.19,[c,cream,pink][j])
      part(round,X-.03,Y+7.724,Z,.368,.366,.366,cherry)
    }else if(n%4===1)donut(X,Y+4.622,Z,1.61,c)
    else{
      part(post,X,Y+4.672,Z,1.853,.365,1.853,n%4===2?pink:teal,0,0,PI*.5)
      part(mint,X,Y+4.672,Z+.189,1.773,1.773,1.73,'#ffffff',0,n,0,twirl)
      for(const j of sides)part(round,X+j*.53,Y+2.515,Z+.073,.714,.291,.336,teal,0,j*.422)
    }
    for(let j=0;j<3;j++)part(round,X+Math.sin(j)*.89,Y+.319,Z+j-.992,.721,.675,.744,j%2?pink:c)
  }
  function cake(s,k,n){
    const X=edge(s,k,16.51,6),Y=y(s),Z=-s,h=n?3:2,c=pick(sprinkles)
    for(let j=0;j<h;j++){
      const r=6-j*1.29,v=Y+j*4.12
      part(post,X,v+1,Z,r,5.712,r,j%2?c:'#faa35e')
      part(post,X,v+2.25,Z,r+.089,.53,r+.089,cream)
      part(post,X,v+3.536,Z,r+.244,.873,r+.244,j%2?pink:chalk)
      for(let i=0;i<14;i++){
        const a=i*tau/14
        part(round,X+r*.966*sin(a),v+3.41,Z+r*.966*cos(a),.636,.541+.542*(i%2),.639,j%2?pink:chalk)
        if(i%2===0)part(dot,X+r*.846*sin(a),v+4.24,Z+r*.846*cos(a),.58,.726,.65,cherry)
      }
    }
    const v=Y+h*4.12
    part(peak,X,v+2.82,Z,3.83,6.626,3.83,c)
    part(round,X,v+6.2,Z,.78,.823,.816,cherry)
    part(post,X,v+7.18,Z,.116,2.44,.116,teal,0,.327)
    part(round,X+.405,v+7.49,Z,1.166,.441,.35,teal,0,-.42)
  }
  function ferris(parent,s,k){
    const X=edge(s,k,22.07,4),Y=y(s)+17.03,Z=-s,r=10.76
    for(const q of sides)bar(X,Y,X+q*6.85,Y-18,Z-.71,1.022,grape)
    part(post,X,Y,Z,2.07,3.098,2.07,cherry,0,0,PI*.5)
    part(mint,X,Y,Z+1.58,1.844,1.845,1.845,chalk,0,.02,0,twirl)
    flush(parent,true)
    const wheel=new T.Group()
    wheel.position.set(X,Y,Z);parent.add(wheel)
    for(let i=0;i<36;i++){
      const a=i*tau/36,b=a+tau/36
      for(const u of [r,r-.887])bar(u*cos(a),u*sin(a),u*cos(b),u*sin(b),0,.26,u===r?cherry:chalk)
      bar((r-.86)*cos(a),(r-.86)*sin(a),r*cos(b),r*sin(b),0,.182,teal)
      if(i%3===0)bar(0,0,r*cos(a),r*sin(a),0,.17,cherry)
    }
    flush(wheel)
    const pods=new T.InstancedMesh(round,main,24)
    for(let i=0;i<12;i++){
      pods.setColorAt(i,color.set(sprinkles[i%6]));pods.setColorAt(i+12,color.set('#422e76'))
    }
    pods.frustumCulled=false;parent.add(pods)
    parent.userData.motion=t=>{
      wheel.rotation.z=t*.163
      for(let i=0;i<12;i++){
        const a=t*.163+i*tau/12
        temp.position.set(X+r*cos(a),Y+r*sin(a)-.373,Z+.51)
        temp.rotation.set(0,0,0)
        temp.scale.set(1.177,1.286,1.06)
        temp.updateMatrix();pods.setMatrixAt(i,temp.matrix)
        temp.position.y+=.147;temp.position.z+=.32
        temp.scale.set(1.059,.639,.875)
        temp.updateMatrix();pods.setMatrixAt(i+12,temp.matrix)
      }
      pods.instanceMatrix.needsUpdate=true
    }
  }
  // Continuous bands share edges exactly, including their underside.
  // No overlapping front faces when approaching the arch at high speed.
  const bowGeometry=new T.BufferGeometry()
  if(!night){
    const p=[],c=[]
    for(let j=-1;j<5;j++){
      color.set(['#6542cb',grape,aqua,teal,lemon,cherry][j+1])
      for(let q=0;q<32;q++){
        for(const [v,u] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
          const a=(q+v)*PI/32,r=12.312+(j<0?0:j+u)*.801
          p.push(cos(a)*r,sin(a)*r,j<0?u*.9-.45:.45);c.push(color.r,color.g,color.b)
        }
      }
    }
    bowGeometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    bowGeometry.setAttribute('color',new T.Float32BufferAttribute(c,3))
  }
  function rainbow(s,parent){
    const X=x(s),Y=y(s)+4.813,Z=-s,r=12.712+spread(s)
    const bow=new T.Mesh(bowGeometry,twirl)
    bow.position.set(X,Y,Z);bow.scale.x=(r+1.6)/14.312;parent.add(bow)
    for(const k of sides){
      part(post,X+k*(r+1.62),Y-3.4,Z,1.553,9.2,1.553,chalk)
      for(let i=-2;i<=2;i++)part(round,X+k*(r+1.7+i*.964),Y+.083,Z,1.721,2.8-.62*Math.abs(i),1.67,chalk)
    }
  }
  function lantern(X,Y,Z,r,c){
    part(round,X,Y,Z,r,r*1.21,r,c,0,0,0,lit)
    part(post,X,Y,Z,r*1.016,r*.25,r*1.016,'#ffe6a5',0,0,0,lit)
    for(const j of sides)part(post,X,Y+j*r*1.068,Z,.563*r,.337*r,.563*r,ink)
    part(post,X,Y-r*1.584,Z,.13*r,r*.782,.13*r,mango,0,0,0,lit)
    part(flat,X,Y,Z+r,5.44*r,5.48*r,1,c,0,0,0,halo)
  }
  function lanternWalk(s){
    const X=x(s),Y=y(s),Z=-s,width=10.62+spread(s)
    for(const k of sides){
      part(post,X+k*width,Y+5.22,Z,.197,13.458,.197,indigo)
      part(post,X+k*width,Y+4.12,Z,.223,7.37,.223,ruby,0,0,0,lit)
    }
    const n=Math.ceil(width/1.223)
    for(let i=-n;i<=n;i++){
      const a=i/n,b=(i+1)/n
      if(i<n)bar(X+width*a,Y+9.442+a*a*2.531,X+width*b,Y+9.442+b*b*2.531,Z,.089,ink)
      if(i%2===0)lantern(X+width*a,Y+8.73+a*a*2.531,Z,.578,i%4?ruby:mango)
    }
  }
  function mascot(X,Y,Z,cat){
    if(cat){
      part(round,X,Y+.69,Z,2.08,1.874,1.955,'#ffdda3',0,0,0,lit)
      for(const j of sides){
        part(peak,X+j*1.244,Y+2.083,Z,.923,2.216,.952,'#ffdda3',0,-j*.292,0,lit)
        part(round,X+j*.777,Y+.76,Z+1.746,.231,.319,.174,ink)
        part(round,X+j*1.145,Y+.268,Z+1.548,.34,.171,.11,ruby,0,0,0,lit)
        bar(X,Y+.353,X+j*.34,Y+.082,Z+1.937,.095,ink)
      }
      part(dot,X,Y+.371,Z+1.946,.243,.161,.184,pink)
    }else{
      part(taper,X,Y,Z,2.325,2.194,2.325,ruby,0,PI,0,lit)
      part(post,X,Y+1.12,Z,2.346,.294,2.346,cream,0,0,0,lit)
      for(let i=-1;i<=1;i++)part(dot,X+.96*i,Y+1.373,Z+.035,.992,.668,.915,i===1?teal:mango,0,0,0,lit)
      for(const j of sides)bar(X+.425*j,Y+.842,X+1.86+j,Y+4.087,Z,.167,cream,lit)
    }
  }
  function highrise(s,k){
    const X=edge(s,k,25.3,8),Y=y(s),Z=-s,h=12+roll()*26,c=pick(tubeLight)
    const dye=pick([ink,'#2e2752','#262450','#372254'])
    part(box,X,Y+.5*h-2,Z,13.8,h+4,13.91,dye)
    part(box,X,Y+h,Z,14.12,.235,14.05,c,0,0,0,lit)
    part(box,X,Y+h+1.5,Z,9,3.158,8,dye)
    part(box,X-k*6.94,Y+.641*h,Z+6.93,.161,h*.759,.143,c,0,0,0,lit)
    for(let j=0;j<h*.296;j++){
      const v=Y+h-1.97-j*3.214
      for(let i=0;i<3;i++){
        const face=roll()<.65?'#714ca2':pick(['#e8936a','#3eb6d7','#ffdac0'])
        part(box,X+(i-1)*4.05,v,Z+6.978,3.22,.676,.076,face,0,0,0,lit)
        part(box,X-k*6.939,v,Z+4.2*(i-1),.086,.849,3.393,face,0,0,0,lit)
      }
    }
  }
  function beacon(s,k){
    const X=edge(s,k,16.12,6),Y=y(s),Z=-s
    for(const j of sides){
      bar(X+j*6,Y-1,X+j*.721,Y+21,Z,1.072,ink)
      bar(X+j*5.822,Y,X+j*.557,Y+21,Z+.631,.177,jade,lit)
      for(let i=0;i<4;i++){
        const w=5.3-i*1.021
        bar(X+j*w,Y+3+i*4,X-j*(w-1.17),Y+7+i*4,Z,.216,ruby,lit)
      }
    }
    part(post,X,Y+21,Z,1.851,17,1.851,indigo)
    part(taper,X,Y+20.631,Z,4.691,4.498,4.691,ink,0,PI)
    for(const [v,r,h,c] of [[21.27,4.74,.545,jade],[22.7,5.027,.881,ruby],[23.5,3.98,.517,mango],
      [25,2.656,.467,jade],[29.56,1.965,.421,ice],[32,.236,7.5,ruby]]){
      part(post,X,Y+v,Z,r,h,r,c,0,0,0,lit)
    }
    part(round,X,Y+35.7,Z,.436,.436,.436,chalk,0,0,0,lit)
    part(flat,X,Y+35.71,Z+.462,6.87,6.87,1,ruby,0,0,0,halo)
    part(box,X,Y+10.128,Z+1.72,7.3,2.011,.413,indigo)
    label(11,X,Y+10.128,Z+1.953,7.16,1.97)
  }
  function lightArc(s,p){
    const X=x(s),Y=y(s),Z=-s,w=10.68+spread(s)
    for(const k of sides){
      bar(X+k*w,Y-1,X+k*w,Y+7.053,Z,.591,ink)
      bar(X+k*w,Y+7,X+k*(w-4),Y+11,Z,.591,ink)
      bar(X+k*w,Y,X+k*w,Y+7.053,Z+.31,.165,p,lit)
      bar(X+k*w,Y+7,X+k*(w-4),Y+11,Z+.31,.165,p,lit)
    }
    bar(X-w+4,Y+11,X+w-4,Y+11,Z,.617,ink)
    bar(X-w+4,Y+11,X+w-4,Y+11,Z+.32,.204,p,lit)
  }
  function district(a,parent){
    state=(track.id*17413+a*587+3725)>>>0
    ground(parent,a)
    for(let s=a;s<a+80;s++){
      if(s<-23||s>length+93)continue
      const region=marks.filter(q=>s>=q).length
      for(const k of sides){
        const j=s+(k>0?0:7)
        if(night){
          if(j%16===0)highrise(s,k)
          const badge=s<103||region===5
          if(j%14===1&&(!badge||s<49||s>87)&&region!==4)
            shop(s,k,(Math.floor(s/14)+21)%8)
          if(j%12===0){
            const X=edge(s,k,9.77)
            part(post,X,y(s)+2.11,-s,.116,5.67,.116,ink)
            for(let q=0;q<2;q++)lantern(X,y(s)+3.29+q*1.614,-s,.552,q?ruby:mango)
            part(floor,X,y(s)-.018,-s,3.788,1,7.55,ruby,0,0,slope(s),halo)
          }
          if(region===4&&j%22===0){
            const X=edge(s,k,13,3.5)
            part(post,X,y(s)+1.55,-s,3.16,4.6,3.16,ink)
            part(post,X,y(s)+3.5,-s,3.19,.32,3.19,jade,0,0,0,lit)
            mascot(X,y(s)+5.1,-s,(j/22)%2)
          }
        }else{
          if(region===2){
            if(j%16===0)shop(s,k,9,true)
          }else if(region===5){
            if(j%18===0)cake(s,k,true)
          }else{
            if(j%32===0&&region!==3&&region!==4)shop(s,k,(Math.floor(s/32)+24)%8)
            if(j%38===2&&s>74)cake(s,k,region===3)
          }
          if(j%10===4)sweets(s,k,(Math.floor(j/10)+16)%4)
        }
      }
      if(night){
        if(s===72||s===length-50||s>187&&s%343===0)beacon(s,s===72?1:s%2?-1:1)
        if(s>=68&&s%34===3&&[1,3].includes(region))lanternWalk(s)
        if(region===4&&s%29===7||region===2&&s%66===11)lightArc(s,s%2?jade:ruby)
      }else{
        if([71,1199,1265,1367,1479,1540,2048].includes(s))ferris(parent,s,[1199,1367,1540].includes(s)?-1:1)
        if(s===94||region===4&&s%63===11||s===length-58)rainbow(s,parent)
      }
      const opening=s===(night?41:70)
      if(opening||s===length-34){
        const X=x(s),Y=y(s),Z=-s
        const h=opening?(night?7.48:8.49):10.96
        for(const k of sides){
          part(post,X+k*10,Y+h/2,Z,.33,h+2.7,.33,night?ink:cream)
          for(let i=0;i<6;i++)part(post,X+k*10,Y+.54+i*h/5,Z,.344,h*.084,.344,night?jade:cherry,0,0,0,lit)
          bar(X+10*k,Y+h-1.3,X+5*k,Y+h-.044,Z,.566,night?ruby:cream,lit)
        }
        part(box,X,Y+h,Z,10.3,2.947,.547,night?ink:cherry)
        label(opening?0:11,X,Y+h,Z+.295,10.06,2.64)
      }
    }
    flush(parent,true)
  }
  const chunks=[]
  for(let a=-80;a<length+96;a+=80){
    const group=new T.Group()
    group.visible=false;root.add(group);chunks.push([a,group])
  }
  return function update(s,t,dt){
    horizon.position.set(x(s)*.72,y(s),-s)
    floats.position.set(5.57*sin(.157*t),1.534*sin(.62*t),0)
    for(const [a,group] of chunks){
      group.visible=s>a-160&&s<a+104
      if(!group.visible)continue
      if(!group.children.length)district(a,group)
      group.userData.motion?.(t)
      for(const child of group.children){
        const from=child.userData.from
        if(!from)continue
        let l=0,h=from.length
        while(l<h){
          const j=(l+h)>>1
          if(from[j]<s)l=j+1;else h=j
        }
        child.count=l
      }
    }
  }
}

import * as T from 'three'
// One small, vertex-coloured mesh per traffic island. Keep all silhouettes
// inside the green strip, even at the sharpest bend of the winter course.
export function islands(scene,track){
 const cube=new T.BoxGeometry(),round=new T.DodecahedronGeometry(1),cone=new T.ConeGeometry(1,1,8)
 const color=new T.Color(),vec=new T.Vector3(),rot=new T.Euler()
 const layers=track.forks.map(({s,e},n)=>{
  const pos=[],cl=[]
  let a,x,y
  function part(g,c,l,h,z,w,r,b,angle=0){
   const src=g.attributes.position;rot.set(0,0,angle);color.set(c)
   for(let j=0;j<(g.index||src).count;j++){
    vec.fromBufferAttribute(src,g.index?g.index.getX(j):j)
    vec.set(vec.x*w,vec.y*r,vec.z*b).applyEuler(rot)
    pos.push(x+l+vec.x,y+h+vec.y,-a+z+vec.z);cl.push(color.r,color.g,color.b)
   }
  }
  const ball=(c,l,h,z,w,r,b)=>part(round,c,l,h,z,w,r,b)
  for(a=s+32;a<e-27;a+=18){
   x=track.x(a);y=track.y(a)
   const i=(a-s-32)/18
   const sign=(n+i)%2?1:-1
   ball([0x87b73b,0xab5031,0xb2d4f6,0x619d73,0x9f5437,0xdf8caf,0x251646,0x609fa6][track.id],0,.01,0,2.5,.22,2.4)
   if(track.id>=3){
    const hue=[0xe03935,0x3c976c,0xff7489,0xc72768,0x008b87][track.id-3]
    const rim=[0x592638,0x8c5237,0xf7ffb2,0xffb25b,0xffc534][track.id-3]
    if(track.id===4){
     for(const k of [-1,1]){
      part(cube,hue,k*.68,1.27,.1,1.7,.46,.5)
      part(cube,hue,k*1.31,1.74+k*.14,.1,.55,1.45+k*.3,.56)
      ball(0xfa5646,k*1.31,2.54+k*.27,.1,.34,.26,.3)
     }
     part(cube,hue,0,1.55,0,.86,3.55,.87)
     ball(hue,0,3.32,0,.51,.48,.48)
    }else if(track.id===5){
     part(cube,0xffffff,0,1.34,0,.23,3.73,.23)
     ball(hue,0,3,.1,1.34,1.34,.5)
     for(let j=0;j<18;j++){
      const a=j*.55,r=.069*j
      ball(rim,Math.cos(a)*r,3+Math.sin(a)*r,.55-r*.13,.195,.195,.18)
     }
    }else if(track.id===3&&i%2){
     part(cube,rim,0,.91,0,.52,2.24,.53)
     ball(0xffb2cf,0,2.32,0,1.86,1.48,1.72)
     ball(0xff7895,-.94,2,0,1,1.03,1.2)
    }else{
     part(cube,rim,0,1.1,0,.38,2.75,.38)
     for(let j=0;j<(track.id===7?3:1);j++){
      let h=1.8+j*1.32
      part(cube,hue,0,h,0,1.42,1.3,1.42)
      part(cube,0xffe593,0,h,.73,.68,.85,.04)
      part(cone,rim,0,h+.86,0,1.67,.93,1.67)
      ball(0xffca4c,0,h+1.39,0,.16,.21,.16)
     }
    }
    for(const k of [-1,1])ball(track.id===4?rim:hue,k*1.4,.24,.82,.64,.54,.67)
    continue
   }
   if(track.id===0){
    // Citrus topiary and a striped mini parasol.
    if(i%2){
     part(cube,0xf8e8c0,0,1.4,0,.19,3.6,.19)
     part(cone,0xff6443,0,3.2,0,2.1,1.3,2.1)
     part(cone,0xffefc9,0,3.48,0,1.33,.92,1.33)
     ball(0xffb11c,0,3.92,0,.23,.23,.23)
    }else{
     part(cube,0x7c492e,0,1.1,0,.45,3,.45)
     ball(0x369e57,0,2.4,0,1.69,1.92,1.69)
     for(let j=0;j<8;j++)ball(0xffb61b,Math.sin(j*2.4)*1.42,2.3+.55*Math.sin(j*1.65),Math.cos(j*2.4)*1.42,.3,.31,.3)
    }
   }else if(track.id===1){
    // Lanterns and pumpkins among low ornamental maples.
    if(i%2===0){
     part(cube,0x66332c,0,1.4,0,.53,3.6,.53)
     ball(0xe24929,0,3.4,0,1.83,1.98,1.6)
     ball(0xff9726,sign*.87,3,0,1.15,1.33,1.34)
    }else{
     part(cube,0x482a3b,0,1.42,0,.21,3.6,.21)
     part(cube,0xffde73,0,3,0,.68,.92,.68)
     part(cone,0x49243c,0,3.72,0,.8,.66,.8)
     for(const k of [-1,1]){
      ball(0xff8c17,k,.59,0,.93,.79,.88)
      part(cube,0x4d6034,k,1.36,0,.22,.47,.22,k*.3)
     }
    }
   }else if(i%2===0){
    ball(0xffffff,0,1.04,0,1.36,1.3,1.3)
    ball(0xf8464c,0,1.97,0,1,.28,1)
    ball(0xffffff,0,2.7,0,.95,.94,.95)
    for(const k of [-1,1])ball(0x273452,.31*k,2.87,.8,.115,.13,.12)
    ball(0xf88c25,0,2.56,.9,.15,.15,.46)
    part(cone,0xe93850,0,3.78,0,1,1.26,1,sign*.24)
    ball(0xffedab,-.16*sign,4.39,0,.26,.26,.26)
   }else{
    for(const k of [-1,1]){
     part(cube,k<0?0x13ad91:0xfc5556,k,.68,0,1.7,1.76,1.7)
     part(cube,0xffcf40,k,.68,0,.36,1.8,1.73)
     part(cube,0xffcf40,k,1,0,1.73,.34,1.73)
    }
   }
   for(const k of [-1,1])ball(track.id===2?0xffffff:track.id?0xfdb136:0x6cca46,k*1.54,.36,.81,.82,.74,.76)
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('color',new T.Float32BufferAttribute(cl,3))
  geom.computeVertexNormals()
  const obj=new T.Mesh(geom,new T.MeshLambertMaterial({vertexColors:true}))
  scene.add(obj);return {obj,s,e}
 })
 return distance=>{for(const {obj,s,e} of layers)obj.visible=s-distance<135&&distance<e+7}
}

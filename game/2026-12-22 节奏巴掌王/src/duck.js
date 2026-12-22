import {T,group,ball,box,cyl,ring,tube,flat,star,mat,soft,add} from './stage.js'
import {buildFoe,buildWeapon,LOOK} from './foes.js'
const ink=0x21142b,white=0xfffbe6,red=0xed133c,blue=0x137bff,yellow=0xffc214,orange=0xff5808
const {sin,cos,exp,abs,max,min,PI}=Math
const RED=new T.Color(0xf0304a)
export const SPOTS=[[-1.72,-.42],[0,1.72],[1.72,-.42]]
export function createDuck(stage){
 const s=stage.scene,floor=group(s),rig=group(s),head=group(rig),base=group(rig,0,-2.5,.42)
 // ---------- 拳台 ----------
 const spk=[]
 for(const g of[-1,1]){
  const tw=group(floor,g*3.5,.6,-3);tw.rotation.z=g*-.1;box(tw,ink,0,0,0,1.5,6,1.2,.11);box(tw,0x442c58,0,0,.54,1.35,5.8,.2)
  for(let j=-1.5;j<=1.5;j++){const y=j*1.4;ring(tw,flat(j%1?0xffe673:0xf885ff),0,y,.66,.55,.035);ball(tw,ink,0,y,.68,.5,.5,.11);spk.push(ball(tw,g<0?red:blue,0,y,.79,.205,.205,.11))}
  const post=group(floor,g*3.4,-2.1,-1);cyl(post,ink,0,0,0,.14,2.9);box(post,g<0?red:blue,0,.21,.2,.53,2.3,.55,.11);for(const j of[-1,0,1])star(post,white,0,.2+j*.64,.5,.17)
 }
 for(const j of[-1,0,1]){const r=cyl(floor,[red,white,blue][j+1],0,-2+j*.6,-1.2,.088,9.4);r.rotation.z=PI/2}
 box(floor,0x4a2a72,0,-10.1,-1,12,14,2);soft(floor,0,-2.95,1.55,6,.8)
 // ---------- 台下小鸡观众（背影） ----------
 const crowd=[]
 for(let i=0;i<15;i++){const row=i%2,x=-4+i*.575,o=group(s,x,0,7+row);const c=[0x5a2f86,0x6d3a9c,0x43246c][i%3]
  ball(o,c,0,0,0,.5,.46,.4);for(const q of[-.1,0,.1])ball(o,c,q,.48,0,.07,.16,.07).rotation.z=-q*4
  const st=group(o,.38,.28,.2);cyl(st,flat([0xffe248,0xff4f8a,0x55e6ff][i%3]),0,.4,0,.05,.8);crowd.push({o,st,row,ph:i*1.7})}
 // ---------- 鸭子 ----------
 cyl(base,0x341630,0,-.155,0,1.18,.45,1.34);cyl(base,red,0,.07,0,1.15,.23,1.14);ring(base,yellow,0,.15,0,1.1,.055).rotation.x=PI/2
 const coil=tube(rig,mat(0xc3dbed,.21),Array.from({length:94},(_,i)=>[.49*cos(i*.31),-2.35+i*.016,.49*sin(i*.31)]),.098)
 const dent={uC:{value:new T.Vector3(1,0,.4)},uA:{value:0},uR:{value:0},uP:{value:0}}
 const foes={};let P=null,kind='tell',weapon='glove',lap=0
 function setFoe(k,l=0){kind=k;lap=l;if(!foes[k])foes[k]=buildFoe(k,head,dent);for(const q in foes)foes[q].root.visible=q===k;P=foes[k];const f=LOOK[k].fluff;bits.forEach((b,i)=>{if(b.f)b.m.material=mat(f[i%3])})}
 const orbit=Array.from({length:5},(_,i)=>i%2?star(rig,flat(0xffe248),0,0,0,.24):ball(rig,mat(yellow),0,0,0,.15))
 // ---------- 手套 ----------
 const hands=[-1,1,0,2].map(a=>{const g=group(s),h=group(g),c=a===-1?red:a===1?blue:a===0?0xffac11:0xffc21a,M=a===2?new T.MeshPhysicalMaterial({color:0xffbd1c,roughness:.22,metalness:.35,clearcoat:1}):mat(c)
  const W={};for(const k of['glove','pan','fish','paw'])W[k]=buildWeapon(k,h,M,a);
  box(h,ink,0,-.55,.01,.94,.36,.38,.12);box(h,white,0,-.55,.15,.88,.25,.23,.075);star(h,c,0,-.55,.314,.105);cyl(h,M,0,-1.7,-.05,.285,2.2);return {g,h,a,W}})
 function setWeapon(k){weapon=k;for(const m of hands)for(const q in m.W)m.W[q].visible=q===k}
 // ---------- 羽毛 / 彩纸 / 冲击环 ----------
 const bits=Array.from({length:90},(_,i)=>{const m=i<45?ball(s,mat([0xffd23c,0xfff1b0,0xffb21a][i%3]),0,0,0,.1,.26,.04):star(s,flat([0xffe248,0xff4f8a,0x55e6ff,0xffffff][i%4]),0,0,0,.17);m.visible=false;return {m,l:0,f:i<45}});let bi=0
 function spray(x,y,n,feather,p=1){let c=0;for(let q=0;q<90&&c<n;q++){const b=bits[bi=(bi+1)%90];if(b.f!==feather||b.l>.4)continue;c++;const a=Math.random()*2*PI,v=(3+Math.random()*7)*p;Object.assign(b,{l:feather?1.5:.75,x:cos(a)*v,y:sin(a)*v+4,r:Math.random()*8-4});b.m.visible=true;b.m.position.set(x,y,6)}}
 const shock=Array.from({length:4},()=>{const m=add(s,new T.RingGeometry(.86,1,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));m.userData.l=0;return m});let si=0
 function wave(x,y,r,c){const m=shock[si=(si+1)%4];m.position.set(x,y,5.5);m.material.color.set(c);m.userData={l:1,r}}

 setFoe('tell');setWeapon('glove')
 let S={},scale=1.28,mid=0,rigX=0
 function reset(){S={k:1,age:9,power:0,dmg:0,x:0,vx:0,rot:0,vr:0,sq:0,vs:0,spin:0,vspin:0,ouch:0,laugh:0,quack:9,qk:1,capY:0,capV:0,glY:0,glV:0,gl:lap>0,capOff:false,ko:0,wind:0,mashHand:0,stop:0,shake:0,bigAge:9,stars:0};P.cheeks.forEach(c=>{c.sw=c.v=c.w=0});P.lumps.forEach(l=>{l.on=0});P.prints.forEach(p=>p.opacity=0);bits.forEach(b=>{b.l=0;b.m.visible=false})}
 reset()
 const api={
  spot(k){return [SPOTS[k][0]*scale,mid+SPOTS[k][1]*scale]},reset,S:()=>S,setFoe,setWeapon,
  slide(x){rigX=x},dodge(k){S.vr+=(k-1)*-4;S.vx+=(1-k)*5;S.laugh=.35},get foe(){return P},
  slap(k,pow=1,big=false){
   const a=k-1;S.k=k;S.age=0;S.power=pow;S.ouch=big?.75:.2;S.laugh=0;const[x,y]=api.spot(k)
   if(big){S.bigAge=0;S.vx+=-15;S.vr+=11;S.vs+=17;S.stop=.13;S.shake=1;S.capV=13;S.capOff=true;S.stars=5;spray(0,mid+.6,26,true,1.5);spray(0,mid+.6,34,false,1.5);wave(0,mid,5.5,0xffffff);wave(0,mid,8,0xffe248);P.cheeks.forEach(c=>c.w+=14);if(S.gl===true){S.gl=1;S.glV=11};dent.uC.value.set(.8,0,.6)}
   else{S.vx+=-a*7.5*pow;S.vr+=a*5.6*pow;if(a)S.vs-=2.4*pow;else{S.vs+=8.5*pow;S.capV=max(S.capV,3.4*pow)}S.shake=max(S.shake,.22*pow);spray(x,y,pow>.9?5:3,false,.8);if(S.dmg>.15&&pow>.7)spray(x,y,2,true,.7);wave(x,y,1.5*pow,[0xff6b86,0xffe248,0x6bd8ff][k]);dent.uC.value.set(a*.95,a?-.1:.95,.45);if(a){const c=P.cheeks[a<0?0:1];c.w+=11*pow;P.prints[a<0?0:1].opacity=.85}}
   dent.uP.value=0;S.dent=big?.5:.36*pow},
  mash(i){api.slap(i%2?2:0,.62);S.vspin+=2.6},
  damage(v){S.dmg=min(1,S.dmg+v);[.22,.45,.7].forEach((q,i)=>{if(S.dmg>q&&!P.lumps[i].on){P.lumps[i].on=.01;spray(P.lumps[i].g.position.x*scale,mid+1.6,8,true)}})},
  miss(){S.laugh=.7},quack(k){S.quack=0;S.qk=k},windup(v){S.wind=v},ko(){S.ko=1;S.stars=9},
  recap(){S.capOff=false;S.capY=6;S.capV=0},
  draw(dt,t,b,h,sec,home){
   const{cap,tuft,lips,lower,lowY,tongue,eyes,cheeks,wings,prints,tears,lumps,cracks,glass,chain,cheekC}=P
   if(S.stop>0){S.stop-=dt;dt*=.06}
   const drop=sec==='drop'||sec==='drop2',beat=Math.pow(max(0,cos(b*2*PI)),6),amp=home?.6:drop?1.25:sec==='break'?.6:.9
   scale=min(1.3,h/10.9);mid=home?h*.045+.1:-h*.02;floor.position.y=mid;rig.position.set(rigX,mid,0);rig.scale.setScalar(scale);floor.scale.setScalar(1)
   S.age+=dt;S.bigAge+=dt;S.quack+=dt;S.ouch-=dt;S.laugh-=dt;S.stars-=dt
   // 弹簧身体
   const sub=max(1,Math.ceil(dt/.008)),q=dt/sub
   for(let i=0;i<sub;i++){
    S.vx+=(-S.x*230-S.vx*7.5)*q;S.x+=S.vx*q;S.vr+=(-S.rot*170-S.vr*6)*q;S.rot+=S.vr*q;S.vs+=(-S.sq*260-S.vs*8)*q;S.sq+=S.vs*q
    S.vspin-=S.vspin*2.2*q;S.spin+=S.vspin*q
    if(S.capY>0||S.capV>0||S.capOff){S.capV-=(S.capOff?16:30)*q;S.capY+=S.capV*q;if(S.capY<=0&&!S.capOff){S.capY=0;S.capV=0}}
    for(const c of cheeks){c.w+=(-c.v*300-c.w*7)*q;c.v+=c.w*q}}
   // 转完要正脸对着人：挨大巴掌之前一定转回来
   if(S.wind>0||abs(S.vspin)<1.2){S.spin-=Math.round(S.spin/(2*PI))*2*PI;const k=S.wind>0?1e-7:.004;S.spin*=Math.pow(k,dt);S.vspin*=Math.pow(k,dt)}
   const sq=max(-.3,min(.62,S.sq)),L=S.laugh>0?sin(t*32)*.05:0,wind=S.wind
   head.position.set(max(-1.2,min(1.2,S.x)),.05*sin(t*5)+beat*.11*amp-sq*.8+L-(S.ko?.35:0),0)
   head.rotation.set(wind*-.1+(S.ko?.12:0),-S.x*.55+S.spin+.07*sin(t*2.4)*(1-wind),max(-1.1,min(1.1,S.rot))+.05*sin(b*PI)*amp)
   const bigS=S.bigAge<1.4?exp(-S.bigAge*3.4)*cos(S.bigAge*17):0
   head.scale.set(1+sq*.55-bigS*.34+wind*.05,1-sq+bigS*.42-wind*.05,1+sq*.2)
   coil.position.x=head.position.x*.8;coil.rotation.z=-head.position.x*.3;coil.scale.y=1-sq*.2
   dent.uA.value=(S.dent||0)*exp(-S.age*13)*cos(S.age*28);dent.uR.value=(S.dent||0)*.16*exp(-S.age*5);dent.uP.value=S.age*34
   // 表情
   const ouch=S.ouch>0,ko=S.ko&&S.age>.3,qk=S.quack<.24&&!ouch,taunt=S.laugh>0||qk,scared=wind>.02
   for(const o of eyes){const blink=t%3.1<.1;o.wince.visible=ouch&&!ko;o.xx.visible=!!ko;o.eye.visible=!ouch&&!ko
    const shut=S.dmg>.55&&o.a<0?.55:1;o.eye.scale.set(scared?1.18:1,(blink?.1:taunt?.6:scared?1.25:1)*shut,1);o.pu.scale.setScalar(scared?.5:1)
    o.pu.position.x=qk?(S.qk-1)*.14:sin(b*PI/2)*.08-o.a*.05;o.pu.position.y=qk&&S.qk===1?.15:scared?.05:-.02
    const mood=S.dmg;o.brow.rotation.z=o.a*(taunt?.1:scared||mood>.5?-.32:.3+.1*beat);o.brow.position.y=.7+(taunt?.16:scared?.24:0)+(ouch?-.08:0)
    o.bruise.material.opacity=max(0,min(.75,(S.dmg-(o.a<0?.3:.62))*3.2))}
   for(const[i,c]of cheeks.entries()){const target=S.dmg;c.sw+=(target-c.sw)*min(1,dt*3);const z=1+c.sw*1.0+c.v*1.0;c.m.scale.set(.4*(1+c.sw*.75+c.v*.8),.3*(1+c.sw*1.25+c.v),.24*z);c.m.position.set(c.a*(1.12+c.sw*.16),-.42-c.sw*.05,.86+c.sw*.05);c.cm.color.copy(cheekC).lerp(RED,min(1,c.sw*1.25));prints[i].opacity*=Math.pow(.18,dt)
    wings[i].rotation.z=c.a*(.32+.22*beat*amp+abs(S.x)*.7+(scared?1.1:0)+(taunt?abs(sin(t*18))*.5:0))}
   lower.position.y=lowY-.07*beat-(ouch?.3:0)-(qk?.3*sin(min(1,S.quack/.2)*PI):0)-(S.laugh>0?.12+.1*sin(t*32):0)-(S.bigAge<1?.3:0);lips.scale.set(1+(ouch?.12:0)-(scared?.35:0),1+S.dmg*.25,1);lips.rotation.z=S.rot*-.3+S.dmg*.12
   tongue.visible=!!(taunt||ko);tongue.position.set(ko?.35:0,-.25,.55);tongue.scale.set(.24,.12,.34)
   for(const l of lumps){if(l.on){l.on=min(1,l.on+dt*2.4);const u=l.on;l.g.scale.setScalar(max(.001,(1+2.2*Math.pow(u-1,3)+1.2*Math.pow(u-1,2))*(1+.12*beat)))}else l.g.scale.setScalar(.001)}
   for(const o of tears){const on=S.dmg>.78||scared&&S.dmg>.3;o.m.visible=on;if(on){const u=(t*1.6+o.j*.25+(o.a>0?.12:0))%1;o.m.position.set(o.a*(.85+u*.8),.05-u*u*1.5+u*.5,1.35-u*.2);o.m.scale.setScalar(.11*(1-u*.5))}}
   orbit.forEach((o,i)=>{o.visible=S.stars>0||S.dmg>.88;const a=t*3.4+i/5*2*PI;o.position.set(cos(a)*1.75,2.15+sin(a)*.25,sin(a)*1.2+.6);o.rotation.y=a})
   cap.position.set(S.capOff?S.capY*.25:0,S.capY+.07*beat,0);cap.rotation.set(0,0,S.capOff?S.capY*.7:S.dmg*.3+S.capY*.3);cap.visible=!S.capOff||S.capY>-9;tuft.visible=S.capOff||S.capY>.6
   for(const c of cracks)c.g.visible=S.dmg>c.at
   chain.visible=lap>1;if(S.gl===1){S.glV-=20*dt;S.glY+=S.glV*dt}glass.visible=S.gl===true||S.gl===1&&S.glY>-9;glass.position.set(S.gl===1?-S.glY*.5:0,S.gl===1?S.glY:0,S.gl===1?.6:0);glass.rotation.z=S.gl===1?S.glY*.8:0
   // 手
   for(const m of hands){const{g,h:H,a}=m
    if(a===2){const go=wind>0||S.bigAge<.5;g.visible=go;if(go){const hit=S.bigAge<.5;const v=hit?exp(-S.bigAge*5):0;g.position.set(hit?1.5*scale*v+4.6*(1-v):4.5-wind*1.25,mid-.6+(hit?.3*v:.25*sin(t*40)*wind),6.4);g.rotation.z=hit?.25+.5*v:.05-wind*.45;H.rotation.y=-.35;g.scale.setScalar(2.35)}continue}
    const act=S.k-1===a&&S.bigAge>.5,v=act?max(0,1-S.age*(4.8))**2:0
    if(a){const hide=wind;g.position.set(a*(3.05-1.35*v*scale/1.2+hide*1.6),mid-1.75+1.5*v+.13*sin(t*4+a)+beat*.12*amp,3.2);g.rotation.z=a*(.5+.62*v);H.rotation.y=a*(.42-.25*v);g.scale.setScalar(1.05+.3*v)}
    else{g.visible=v>0;g.position.set(0,mid+5.4-v*3.05,3.25);g.rotation.z=PI;g.scale.setScalar(1.1+.25*v)}}
   spk.forEach((o,i)=>{const z=.19+.09*beat*amp+(drop?.03*sin(b*PI*8+i):0);o.scale.set(z,z,.11)})
   for(const c of crowd){c.o.position.y=-h/2+.42-c.row*.34+(drop?abs(sin(b*PI+(c.row?PI/2:0)))*.5:beat*.14)+(home?-3:0);c.st.rotation.z=sin(b*PI*(drop?1:.5)+c.ph*.3)*(drop?.6:.25)}
   for(const o of bits)if(o.l>0){o.l-=dt;o.y-=(o.f?9:24)*dt;if(o.f){o.x*=1-2.4*dt;o.y=max(o.y,-2.2)}o.m.position.x+=o.x*dt+(o.f?sin(t*6+o.r)*dt:0);o.m.position.y+=o.y*dt;o.m.rotation.z+=o.r*dt;o.m.rotation.y+=o.r*dt;o.m.visible=o.l>0}
   for(const m of shock){const u=m.userData;if(u.l>0){u.l-=dt*3;m.scale.setScalar(.3+u.r*(1-max(0,u.l)**2));m.material.opacity=max(0,u.l)*.8}else m.material.opacity=0}
   S.shake=max(0,S.shake-dt*3.2);stage.cam.position.x=sin(t*71)*S.shake*.22;stage.cam.position.y=cos(t*83)*S.shake*.2
   const z=1+.018*beat*amp+(S.bigAge<.5?.1*exp(-S.bigAge*6):0)+wind*.07;stage.cam.zoom=z;stage.cam.updateProjectionMatrix()
  }}
 return api
}

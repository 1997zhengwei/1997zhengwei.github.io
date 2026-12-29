// The six selections occupy three bits each. The last three bits toggle flair.
const StyleRoom=(()=>{
const groups=[
 ['头饰','棒球帽','兔耳朵','菠萝头','魔术帽','青蛙帽','丸子头','发光耳机','金冠'],
 ['脸饰','不佩戴','爱心镜','圆框镜','桃气腮红','星星贴','星星墨镜'],
 ['穿搭','棒球队','连帽衫','背带裤','小西装','百褶裙','金边礼服'],
 ['配色','草莓红','樱花粉','晴空蓝','薄荷绿','芒果黄','葡萄紫','海盐白','午夜黑'],
 ['表情','眨眨眼','微笑','大笑','吐舌头','星星眼','嘟嘟嘴'],
 ['姿势','挥挥手','欢呼','小飞机','超人','胜利手势']
];
const gates=[[0,0,0,0,0,0,3,7],[0,0,0,0,0,1],[0,0,0,0,0,5],[],[],[0,0,0,0,2]];
const unlock=(tab,k)=>gates[tab][k]||0;
const flair=[['入场星光',4],['巡演灯牌',6],['星光拖尾',7]];
const decode=code=>groups.map((g,i)=>((code>>(i*3))&7)%(g.length-1));
const encode=(outfit,fx)=>outfit.reduce((a,n,i)=>a|(n<<i*3),fx<<18);
const allowed=lv=>flair.reduce((a,z,i)=>a|(lv>=z[1]?1<<i:0),0);
function safe(code,lv){
 const slots=decode(code).map((n,i)=>unlock(i,n)>lv?0:n);
 return encode(slots,allowed(lv)&(code>>18))
}
const palettes=[
 [0xff334a,0x202350,0xfffdf4],[0xff71aa,0xc82b74,0xfff6ee],[0x258cff,0x182e76,0x72f1ff],[0x00c5a2,0x09446a,0xd2ff81],
 [0xffb312,0x217ea9,0xfff39c],[0x9852fa,0x522684,0x76f8ff],[0xfffff6,0x4999c7,0x2795f5],[0x272542,0x16152b,0xfbb72a]
];

const $=id=>document.getElementById(id);
let viewport,scene,cam,model,modelCode,body,group=0,slots,effects,rank,fans,close,trial=null;
let yaw=0,drag=null,time=0,bounce=0;
const code=()=>encode(slots,effects);
const cache=new Map();
function init(){
 if(viewport)return;
 const T=THREE;
 viewport=new T.WebGLRenderer({canvas:$('avatar'),alpha:true,antialias:true,preserveDrawingBuffer:true});
 viewport.setClearColor(0x000000,0);
 scene=new T.Scene();cam=new T.OrthographicCamera(-2,2,2,-2,.1,50);
 scene.add(new T.HemisphereLight(0xfff4fc,0xe1bdff,.7));
 const sun=new T.DirectionalLight(0xfff2d4,.57);sun.position.set(-5,9,7);scene.add(sun);
 const rim=new T.DirectionalLight(0xffbbd6,.38);rim.position.set(3,4,-6);scene.add(rim);
 body=PanicRules.start().players[0];Object.assign(body,{x:0,y:0,z:0,stride:0});
}
function draw(id,y,span,w,h,t,angle,lift){
 if(modelCode!==id){
  if(model)model.dispose();
  model=PArts.model(scene,0,id);modelCode=id
 }
 const canvas=viewport.domElement;
 if(canvas.width!==w||canvas.height!==h)viewport.setSize(w,h,false);
 if(w>170){
   const wanted=Math.max(span,(slots[5]===2?3.83:3.14)*h/w);
   y+=(wanted-span)*.40;span=wanted
  }
 const x=span*w/h/2;
 Object.assign(cam,{left:-x,right:x,top:span/2,bottom:-span/2});
 cam.position.set(0,y+.83,8);cam.lookAt(0,y,0);cam.updateProjectionMatrix();
 body.look=rank;body.dress=id;
 model.move(body,{a:angle,c:1,b:0,x:0,p:.104},t,true,true);
 model.root.position.y=lift;
 viewport.render(scene,cam)
}
function paint(dt=0){
 const el=$('avatar');if($('studio').hidden||!el.clientHeight)return;
 time+=dt;bounce=Math.max(0,bounce-dt);
 if(!drag)yaw*=Math.exp(-dt*5.5);
 const scale=Math.min(2.35,window.devicePixelRatio||1.5);
 draw(code(),1.18,2.87,Math.round(el.clientWidth*scale),Math.round(el.clientHeight*scale),time,yaw+.085*Math.sin(time*1.93),.094*Math.sin(Math.PI*bounce/.26))
}
function sample(tab,n){
 if(tab===3){
  const [a,b,c]=palettes[n].map(k=>'#'+k.toString(16).padStart(6,'0'));
  return '<i class="chip" style="background:linear-gradient(130deg,'+a+' 54%,'+c+' 55% 66%,'+b+' 67%)"></i>'
 }
 const items=[0,0,0,slots[3],0,0];items[tab]=n;
 if(tab===5){items[0]=slots[0];items[2]=slots[2]}
 const k=encode(items,0),key=tab+'/'+k;
 if(!cache.has(key)){
  const [y,span]=[[1.77,1.49],[1.63,1.1],[.78,1.74],null,[1.61,1.08],[1.43,2.38]][tab];
  draw(k,y,span,152,132,0,.08,0);
  if(cache.size>=100)cache.delete(cache.keys().next().value);
  cache.set(key,viewport.domElement.toDataURL('image/png'))
 }
 return '<img draggable="false" alt="" src="'+cache.get(key)+'">'
}
function mark(){
 const info=$('fitHint');
 const item=group===6?'':groups[group][slots[group]+1];
 info.textContent=trial?'试穿中 · 还差 '+(PanicRules.levels[trial.lv][0]-fans)+' 粉解锁':group===6?'点选已解锁的特效，随时可以关闭':item+'　·　左右拖动旋转';
 info.classList.toggle('testing',!!trial);
 $('wear').textContent=trial?'结束试穿':'保存造型';
 for(let el of $('samples').children){
  const active=group===6?!!(effects&(1<<+el.dataset.n)):slots[group]===+el.dataset.n;
  el.classList.toggle('selected',active);el.setAttribute('aria-pressed',String(active))
 }
}
function undoTrial(){if(trial){slots[trial.tab]=trial.was;trial=null}}
function showTab(n){
 undoTrial();group=n;
 for(let el of $('styleTabs').children){el.classList.toggle('on',+el.dataset.g===n)}
 $('flair').classList.toggle('on',group===6);
 const list=$('samples');list.classList.toggle('fxgrid',n===6);
 if(n===6){
  list.innerHTML=flair.map(([name,lv],k)=>'<button data-n="'+k+'" '+(lv>rank?'disabled':'')+'><strong>'+name+'</strong><span>'+(lv>rank?'Lv.'+(lv+1)+' 解锁':'已解锁')+'</span></button>').join('')
 }else{
  list.innerHTML=groups[n].slice(1).map((name,k)=>{
   const lv=unlock(n,k);
   return '<button data-n="'+k+'" aria-label="'+name+'">'+sample(n,k)+'<b>'+name+'</b>'+(lv>rank?'<small>Lv.'+(lv+1)+'</small>':'')+'</button>'
  }).join('')
 }
 mark();paint()
}
function finish(apply){
 if(trial&&apply){undoTrial();bounce=.26;mark();paint();return}
 $('studio').hidden=true;drag=null;PSound.play(apply?'pick':'click');
 close(apply?code():null)
}
function open(original,lv,count,fn){
 init();rank=lv;fans=count;slots=decode(original);effects=original>>18;close=fn;trial=drag=null;yaw=time=bounce=0;
 $('studio').hidden=false;
 $('styleTabs').innerHTML=groups.map(([title],i)=>'<button data-g="'+i+'">'+title+'</button>').join('');
 showTab(0)
}
$('styleTabs').onclick=e=>{const el=e.target.closest('button');if(el){PSound.play('click');showTab(+el.dataset.g)}};
$('samples').onclick=e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 undoTrial();const k=+el.dataset.n;
 if(group===6)effects^=1<<k;
 else{
  const lv=unlock(group,k);if(lv>rank)trial={lv,tab:group,was:slots[group]};
  slots[group]=k
 }
 yaw=0;bounce=.26;PSound.play('pick');mark();paint()
};
$('shuffle').onclick=()=>{
 undoTrial();slots=groups.map((g,i)=>{
  const choices=g.slice(1).map((_,k)=>k).filter(k=>unlock(i,k)<=rank);
  return choices[Math.floor(Math.random()*choices.length)]
 });
 PSound.play('combo');bounce=.26;showTab(group)
};
$('plain').onclick=()=>{undoTrial();slots=decode(0);effects=0;PSound.play('click');showTab(group)};
$('flair').onclick=()=>{PSound.play('click');showTab(group===6?0:6)};
$('leaveStudio').onclick=()=>finish(false);$('wear').onclick=()=>finish(true);
const canvas=$('avatar');
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,turn:yaw,id:e.pointerId}};
canvas.onpointermove=e=>{if(e.pointerId===drag?.id)yaw=drag.turn+(e.clientX-drag.x)/canvas.clientWidth*5.45};
canvas.onlostpointercapture=()=>{drag=null;yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))};
return {palettes,open,paint,decode,encode,safe,quit:()=>finish(false)}
})();

function Arcade({$,S,R,A,d,save,dialog,home,screen,play}){
 const P=PArts,studio=$('studio'),close=()=>{$('popup').hidden=true},btn=(id,name,cls='chip')=>'<button class="'+cls+'" id="'+id+'">'+name+'</button>';
 const link=(id,fn)=>$(id).onclick=()=>{A.open();A.play('click');fn()};
 const cats=['原型','毛色','耳朵','眼睛','表情','服装','头饰','背饰','星光'];
 const items=['泰迪 垂耳兔 猫咪 柴犬 企鹅 恐龙 水豚 小鸭 独角兽 恶魔 太空熊 暹罗猫 熊猫 小鼠 三花猫 赤狐 青蛙 小熊猫','焦糖 桃粉 冰蓝 可可 香芋 薄荷 奶油 墨黑 黄金 星夜 雾蓝 柿橙 嫩绿 栗红','原装 长耳 三角耳 垂耳 圆头','豆豆 星星 瞌睡 生气 异色','微笑 开心 委屈 吐舌','红背心 天蓝衫 魔术师 绿卫衣 蜜蜂服 夜行衣 草莓裙 奶油衫 金丝衫 星河衫','无 小皇冠 草莓 橘子 触角 恶魔角 耳机 独角 钻石冠 星际耳机','无 天使翼 蜜蜂翼 蝙蝠翼 龙刺 火箭包','无 晨星 桃心 流光 紫雾 彩虹'].map(s=>s.split(' '));
 const sets='蜜糖王子 草莓奶兔 蜜蜂小熊 睡衣水豚 恶魔黑猫 霓虹恐龙 星空独角兽 黄金泰迪 银河守护兔 竹叶熊猫 奶酪小鼠 招财三花 枫叶赤狐 王冠小蛙 栗子小熊猫'.split(' ');
 const costs=[0,800,1200,1800,3200,4800,6800,9999,15000,0,0,0,1300,1600,2400];
 const owned=(i,j)=>!j||[0,9,10,11].some(n=>P.presets[n][i]===j)||d.bag.includes(i*100+j);
 const price=(i,j)=>owned(i,j)?0:Math.ceil((125+j*j*30)*(i===0?1.42:1)/5)*5;
 let parts,tab,nick,index=0,zoom=1;
 function rename(key,val,done){
  dialog('<h3>取个名字</h3><input id="rename" maxlength="10">'+btn('yes','确定','cta')+btn('no','取消'),{yes:()=>{let n=$('rename').value.replace(/[<>&"'\x00-\x1f]/g,'').trim();close();done(n||val)},no:close});
  $('rename').value=val;$('rename').focus()
 }
 function panel(title,body){
  studio.innerHTML='<header>'+btn('back','‹ 返回')+'<strong>'+title+'</strong></header><div id="turn"></div><div class="pane">'+body+'</div>';link('back',home);
  let x;const a=$('turn');
  a.onpointerdown=e=>{x=e.clientX;a.setPointerCapture(e.pointerId)};
  a.onpointermove=e=>{if(a.hasPointerCapture(e.pointerId)){S.rotate((e.clientX-x)*.017);x=e.clientX}}
 }
 function lab(){
  zoom=1;screen('lab');parts=d.parts.slice();tab=-1;nick=d.nick;paint()
 }
 function paint(){
  S.dress(d,parts);
  const list=tab<0?sets:items[tab],preset=P.presets.findIndex(p=>p.join()===parts.join());
  let cost=parts.reduce((n,j,i)=>n+price(i,j),0);
  if(preset>=0)cost=Math.min(cost,costs[preset]);
  panel('玩偶工坊',btn('name','✎ '+nick)+'<small>拖动旋转 · '+btn('mag','缩放')+'</small><div class="tabs">'+['套装',...cats].map((t,i)=>btn('tab'+i,t,'chip '+(tab===i-1?'gold':''))).join('')+'</div><div id="pieces">'+list.map((name,j)=>{
    let n=tab<0?(Math.min(costs[j],P.presets[j].reduce((n,p,i)=>n+price(i,p),0))):price(tab,j),col=tab<0?P.fur[P.presets[j][1]]:(tab===1?P.fur:tab===5?P.suits:null)?.[j];
    return btn('part'+j,(col?'<i style="background:#'+col.toString(16).padStart(6,'0')+'"></i>':'')+name+'<b>'+(n?'● '+n:'已拥有')+'</b>','chip '+((tab<0?preset:parts[tab])===j?'gold':''))
   }).join('')+'</div><div class="bar">'+btn('reset','重置')+btn('buy',cost?'购买并穿上 · '+cost:'保存搭配','chip gold')+'</div>');
  if(tab<0&&preset>=9)$('pieces').scrollTop=$('part'+preset).offsetTop-$('part0').offsetTop;
  link('name',()=>rename('nick',nick,n=>{nick=n;paint()}));link('mag',()=>{zoom=zoom===1?1.22:1;S.zoom(zoom)});
  link('reset',lab);for(let i=0;i<=cats.length;i++)link('tab'+i,()=>{tab=i-1;paint()});
  list.forEach((_,j)=>link('part'+j,()=>{let scroll=$('pieces').scrollTop;if(tab<0)parts=P.presets[j].slice();else parts[tab]=j;paint();$('pieces').scrollTop=scroll}));
  link('buy',()=>{
   if(cost>d.coins)return dialog('<h3>还差 '+(cost-d.coins)+' 金币</h3><p>参赛可赚金币，试穿不会扣费。</p>'+btn('no','继续试穿'),{no:close});
   function use(){d.coins-=cost;parts.forEach((j,i)=>{if(!owned(i,j))d.bag.push(i*100+j)});d.parts=parts.slice();d.nick=nick;save();home()}
   if(!cost)return use();
   dialog('<h3>花费 '+cost+' 金币？</h3><p>买下未拥有的部件，可永久混搭。</p>'+btn('yes','确定购买','cta')+btn('no','取消'),{yes:use,no:close})
  })
 }
 function book(){
  dialog('<h3>我的收藏</h3>'+items.map((list,i)=>'<p><b>'+cats[i]+'　'+list.filter((_,j)=>owned(i,j)).length+'/'+list.length+'</b><br>'+list.filter((_,j)=>owned(i,j)).join(' · ')+'</p>').join('')+btn('ok','返回'),{ok:close})
 }
 function show(j){
  if(!d.boxes.length)return dialog('<h3>等你首次夺冠</h3><p>每种冠军造型会装入限定礼盒。最新的一款会出现在赛场中央！</p>'+btn('book','收藏图鉴')+btn('ok','知道了'),{book,ok:close});
  screen('case');let b=d.boxes[j];S.dress(d,b.parts);
  panel('冠军限定款','<h3>NO. '+String(j+1).padStart(3,'0')+'　'+b.nick+'</h3><p>'+R.worlds[b.world]+' · 第 '+b.level+' 关 · 冠军</p><div class="bar">'+btn('last','◀')+btn('wear','穿上同款','chip gold')+btn('next','▶')+'</div>'+btn('arc','收藏图鉴'));
  link('last',()=>show((j+d.boxes.length-1)%d.boxes.length));link('next',()=>show((j+1)%d.boxes.length));link('arc',book);link('wear',()=>{d.parts=b.parts.slice();d.nick=b.nick;save();home()})
 }
 function tune(){
  const labels=['小短腿 · 移速','弹簧脚 · 高度','推手 · 力量',null,'护甲 · 减震'],prices=[150,400,900,1800];
  dialog('<h3>能力升级　● '+d.coins+'</h3><small>强化玩偶 · 每项最多 5 级</small>'+labels.map((n,i)=>!n?'':'<div class="skill">'+n+' <b>Lv.'+(d.up[i]+1)+'</b>'+btn('up'+i,d.up[i]===4?'满级':'↑ '+prices[d.up[i]])+'</div>').join('')+btn('done','返回'),{done:close});
  labels.forEach((n,i)=>n&&link('up'+i,()=>{let price=prices[d.up[i]];if(!price)return;if(d.coins<price){$('up'+i).textContent='差 '+(price-d.coins);return}d.coins-=price;d.up[i]++;save();A.play('gold');tune()}))
 }
 function map(){
  dialog('<h3>世界巡回赛</h3><p>固定 8 人 · 点已解锁关卡自由练习<br>自由赛有奖励，不推进巡回赛</p>'+R.worlds.map((n,i)=>'<div class="skill">'+n+'<div>'+Array.from({length:R.ends[i]-(R.ends[i-1]||0)},(_,j)=>{let k=(R.ends[i-1]||0)+j+1;return btn('lv'+k,k>d.high?'锁':(d.wins.includes(k)?'★':'')+k,'chip '+(k===d.level?'gold':''))}).join('')+'</div></div>').join('')+btn('ok','返回'),{ok:close});
  for(let i=1;i<=d.high;i++)link('lv'+i,()=>play(i,true))
 }
 link('collection',()=>show(d.boxes.length-1));link('map',map);link('upgrade',tune);link('diy',lab);
 return {show}
}

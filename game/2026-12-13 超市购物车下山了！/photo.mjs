// All photos are a frame of the current WebGL run, captured before buffer discard.
export function camera(){
 const grab=document.createElement('canvas'),ctx=grab.getContext('2d')
 let rank=0,caption='',prev=-1
 function frame(src,p){
  if(p.intro)return
  let weight=0,title=''
  if(p.launch>.58&&p.launch<1.1){weight=999;title='今天人比货飞得远'}
  else if(p.grow>.96&&p.bots.some(b=>!b.launch&&!b.complete&&Math.abs(b.s-p.s)<6&&p.side*b.side>=0&&Math.abs(b.d-p.d)<4)){weight=161;title='购物车，超大份！'}
  else if(p.cola>0&&p.cola<2.7&&p.air>2){weight=168;title='两瓶可乐，直接起飞！'}
  else if(p.cola>0&&p.cola<2.6){weight=138;title='可乐喷射！'}
  else if(p.paperHits&&p.bots.some(b=>b.wrap>0&&b.s>p.s&&b.s-p.s<12)){weight=144;title='谁把前车打包了？'}
  else if(p.air>2.3&&p.vz<1.6&&p.vz>-2.1){weight=90+p.speed;title='购物车也会飞！'}
  else if(p.s>15&&p.s<33){weight=1;title='下坡第一单'}
  else if(p.s>p.track.end&&p.s<p.track.end+19){weight=10;title='最后冲刺！'}
  else if(p.s>p.track.length-17&&p.s<p.track.length-8){weight=14;title='终点就在眼前'}
  if(!weight||weight<=rank||p.time-prev<.3)return
  prev=p.time;rank=weight;caption=title
  grab.width=src.width;grab.height=src.height;ctx.drawImage(src,0,0)
 }
 function write(p,points){
  const c=document.createElement('canvas');c.width=900;c.height=1350
  const g=c.getContext('2d')
  g.fillStyle='#fff9de';g.fillRect(0,0,900,1350)
  g.fillStyle='#152945';g.font='900 47px system-ui';g.fillText('超市购物车下山了！',42,80)
  g.font='italic 900 32px Arial';g.fillStyle='#ec4433';g.fillText(p.track.name,678,77)
  const w=grab.width,h=grab.height,ratio=Math.max(824/w,980/h)
  g.save();g.beginPath();if(g.roundRect)g.roundRect(38,114,824,980,25);else g.rect(38,114,824,980);g.clip()
  if(rank)g.drawImage(grab,450-w*ratio/2,628-h*ratio/2,w*ratio,h*ratio)
  g.restore()
  g.fillStyle='#f64936';g.font='900 59px system-ui';g.fillText(caption||'蓝湾下坡赛',40,1182)
  g.fillStyle='#102541';g.font='bold 36px system-ui'
  g.fillText('飞跃 '+p.best.toFixed(1)+' 米　时速 '+Math.round(p.peak*3.6)+' km/h　保住 '+p.cargo+' 件',44,1253)
  g.font='bold 30px system-ui';g.fillText((p.complete?'第 '+p.rank+' 名 · '+points+' 分':'本次冲出 '+Math.floor(p.s)+' 米')+'　/　'+p.time.toFixed(2)+' 秒',45,1312)
  return c.toDataURL('image/png')
 }
 return {frame,write,reset(){rank=0;caption='';prev=-1},get available(){return rank>0}}
}

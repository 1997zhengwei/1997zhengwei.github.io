// Local printable driver pass. The car portrait comes from the title camera.
export function pass(g,photo){
 const c=document.createElement('canvas');c.width=900;c.height=1250
 const p=c.getContext('2d')
 function box(x,y,w,h,color){p.fillStyle=color;p.fillRect(x,y,w,h)}
 function label(s,x,y,size,ink='#25153f',align='left'){
  p.textAlign=align;p.font='1000 '+size+'px system-ui';p.fillStyle=ink;p.fillText(s,x,y)
 }
 const purple='#25143a',paper='#fff5d1',mint='#53ffcf'
 box(0,0,900,1250,paper);box(0,0,900,135,purple)
 label('最后一个停车位',45,88,58,paper);label('ROOFTOP DISCO',855,82,31,mint,'right')
 box(48,188,422,422,purple);if(photo)p.drawImage(photo,56,196,406,406)
 label((g.big?'32车 · ':'16车 · ')+(g.hard?'高手场':'周末场'),520,245,39)
 label('第 '+g.rank+' 名',520,365,78)
 label(g.complete?'车位之王':g.round===g.slots.length?'决赛圈':'城市车手',520,446,46,'#ab266a')
 label(g.points+' 分',520,530,49)
 label('Lv.'+g.tune.level+'  ·  本场 +'+g.earned+' 音符',520,596,31,'#0e785f')
 box(40,665,820,3,purple)
 for(let i=0;i<g.slots.length;i++){
  const t=g.results[i],x=120+165*(i%5),y=g.big?(i<5?742:871):801
  p.fillStyle=t?'#0e785f':'#e4d5b9';p.beginPath();p.arc(x,y,g.big?60:72,0,Math.PI*2);p.fill()
  label('第 '+(i+1)+' 轮',x,y-10,23,t?paper:purple,'center')
  label(t?t.elapsed.toFixed(2)+'s':'—',x,y+30,32,t?paper:purple,'center')
 }
 label('最快停车',55,997,38);label(g.fastest?g.fastest.toFixed(2)+' 秒':'—',392,997,45,purple,'right')
 label('正中车位',483,997,38);label(g.results.filter(r=>r.perfect).length+' 次',845,997,45,purple,'right')
 box(0,1082,900,168,purple)
 for(let i=0;i<55;i++)box(48+i*8,1126,2+(i*7+g.points)%5,75,paper)
 label('P • '+String(g.seed>>>0).slice(-7).padStart(7,'0'),849,1181,42,mint,'right')
 return c.toDataURL('image/png')
}

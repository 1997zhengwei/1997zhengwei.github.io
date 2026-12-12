// Each station is measured along the downhill course. d stays relative to its own half-road.
const specs=[
 {name:'蓝湾码头',length:1680,areas:['番茄超市','柠檬大道','水果集市','海风餐厅','椰树海滩','蓝湾码头'],
  marks:[65,580,972,1276,1570],forks:[[310,492,-1],[1050,1242,1]],stairs:[[738,770,-1],[1450,1480,1]],
  x:s=>13*Math.sin((s-8)/53)+5.5*Math.sin(s/27+.82)+11*Math.sin(s/106),
  hill:s=>s*.15+3.8*Math.sin(s/59)},
 {name:'晚霞枫城',length:2040,areas:['枫叶超市','红砖街','橡果广场','钟楼长街','落日大道','枫城车站'],
  marks:[65,705,1180,1550,1930],forks:[[214,410,1],[850,1034,1],[1380,1540,-1]],stairs:[[514,554,1],[1230,1260,-1],[1732,1776,-1]],
  x:s=>21*Math.sin(s/58+.72)-8*Math.sin(s/32)+15*Math.sin(s/148),
  hill:s=>.128*s+3.9*Math.sin(s/37+.4)},
 {name:'雪松山谷',length:2340,areas:['山顶超市','松林直道','白熊集市','雪屋小径','冰湖长堤','极光雪场'],
  marks:[65,810,1350,1770,2230],forks:[[288,490,-1],[934,1104,1],[1452,1634,-1],[1940,2126,1]],stairs:[[624,658,-1],[1208,1244,1],[1820,1856,1]],
  x:s=>17*Math.sin(s/42+.7)+12*Math.sin(s/95)-4*Math.sin(s/22),
  hill:s=>.169*s+5*Math.sin(s/42)+1.7*Math.sin(s/44)},
 {name:'樱花神社',length:1980,areas:['樱丘超市','花见坂','千本鸟居','鲤鱼长街','参拜石阶','五重塔'],
  marks:[65,560,1000,1480,1870],forks:[[330,508,1],[683,858,-1],[1098,1274,1]],stairs:[[192,234,1],[918,968,-1],[1520,1580,-1],[1652,1708,1]],
  x:s=>16*Math.sin(s/47+.4)-7*Math.sin(s/24+.3)+9*Math.sin(s/101),
  hill:s=>.136*s+3.6*Math.sin(s/43)+1.7*Math.sin(s/36)},
 {name:'赤岩峡谷',length:2250,areas:['西部超市','仙人掌坡','铁道小镇','风车谷','赤岩弯道','落日驿站'],
  marks:[65,601,1080,1680,2140],forks:[[190,400,-1],[760,970,1],[1192,1404,1],[1710,1914,-1]],stairs:[[560,600,1],[1530,1583,-1]],
  x:s=>25*Math.sin(s/64+.8)+5*Math.sin(s/21)-10*Math.cos(s/93),
  hill:s=>.178*s+7*Math.sin(s/51)},
 {name:'糖果乐园',length:2090,areas:['糖果超市','薄荷大道','糖果工厂','摩天轮','彩虹桥','蛋糕城堡'],
  marks:[65,580,1090,1520,1980],forks:[[240,410,-1],[476,656,1],[961,1139,-1],[1320,1500,1],[1600,1780,-1]],stairs:[[722,763,1],[1820,1852,-1]],
  x:s=>11*Math.sin(s/31-.3)+14*Math.sin(s/65)+6*Math.sin(s/76),
  hill:s=>.154*s+4.2*Math.cos(s/33)},
 {name:'霓虹夜市',length:2340,areas:['夜猫超市','灯笼街','潮玩广场','深夜食堂','霓虹环线','观景塔'],
  marks:[65,680,1210,1670,2230],forks:[[298,484,1],[860,1036,1],[1410,1596,-1],[1940,2120,-1]],stairs:[[544,586,-1],[1142,1186,1],[1746,1788,-1]],
  x:s=>19*Math.sin(s/43+.7)-6*Math.sin(s/29)+9*Math.cos(s/130),
  hill:s=>.155*s+5.5*Math.sin(s/48)+1.2*Math.sin(s/35)},
 {name:'云顶天宫',length:2490,areas:['云端超市','飞鹤岭','悬空瀑布','桃花台','天仪长廊','凌霄殿'],
  marks:[65,690,1230,1820,2380],forks:[[182,380,-1],[552,748,1],[1066,1260,1],[1534,1730,-1],[1974,2170,1]],stairs:[[440,484,1],[830,892,-1],[1370,1420,1],[1838,1888,-1],[2250,2294,1]],
  x:s=>20*Math.sin(s/49-.36)+10*Math.sin(s/37+.7)+9*Math.cos(s/141),
  hill:s=>.177*s+5*Math.sin(s/41)+1.2*Math.sin(s/28)}
]
export const tracks=specs.map((spec,id)=>{
 const {length,x,hill}=spec,end=length-110
 const forks=spec.forks.map(([s,e,fast])=>({s,e,fast}))
 const y=s=>1.4+hill(Math.max(0,end-s))-hill(0)
 function spread(s){
  for(const f of forks)if(s>f.s&&s<f.e)
   return 4.5*(1-Math.cos(Math.PI*Math.min(1,(s-f.s)/52,(f.e-s)/52)))
  return 0
 }
 const world=(s,d)=>x(s)+d+Math.sign(d)*spread(s)
 return {...spec,end,id,forks,x,y,world,spread,district:s=>spec.marks.filter(m=>s>=m).length}
})
export const widths={fruit:1.8,van:3.15,banana:1.4,cone:2.2,ramp:3.7,coin:1.16}
// Hand-authored challenge strings, rotated and mirrored to follow the local corners.
const sequences=[
 [[0,0,'fruit'],[30,-4,'cone'],[44,3.9,'banana'],[68,-2.3,'ramp'],[82,-2.3,'van'],[111,3.6,'fruit']],
 [[0,3.8,'van'],[33,-3.3,'fruit'],[33,1,'cone'],[60,4,'banana'],[87,1.8,'ramp'],[101,2,'fruit']],
 [[0,-4,'fruit'],[0,3,'cone'],[32,-.5,'van'],[65,4.3,'fruit'],[92,-2,'banana'],[110,1,'cone']],
 [[0,3,'banana'],[20,-2.7,'ramp'],[35,-3,'cone'],[42,2,'van'],[75,0,'fruit'],[105,-4.5,'van']],
 [[0,-2,'cone'],[24,3.4,'fruit'],[48,0,'ramp'],[64,0,'fruit'],[66,4.3,'van'],[96,-1.8,'banana'],[111,-4,'cone']],
 [[0,0,'cone'],[0,-4.5,'van'],[32,4,'cone'],[52,0,'fruit'],[84,-3,'van'],[105,2,'fruit']]
]
export function course(track=tracks[0]){
 const items=[]
 const add=(s,d,k)=>items.push({s,d,k,w:widths[k],hit:false})
 // Both types contribute to restocking. Only the yellow vouchers are spendable.
 let serial=0
 const pair=(s,d,paid=serial++%2===0)=>{
  add(s,d,'coin');items.at(-1).energy=true
  add(s+5,d,'coin');items.at(-1).energy=!paid
 }
 const {forks,stairs,length,id}=track
 const special=[...forks,...stairs.map(([s,e,side])=>({s,e,side}))].sort((a,b)=>a.s-b.s)
 let from=0,n=0
 for(const zone of [...special,{s:length+6}]){
  for(let s=from+42;s<zone.s-22;s+=142,n++){
   const sign=(n+id)%2?-1:1
   const cycle=id<3?null:[
    [4,1,2,0,3,2,5],[3,4,1,3,0,5,2],[1,0,3,4,1,2],[2,5,0,1,5,3],[0,4,3,1,4,5]
   ][id-3]
   const pattern=sequences[cycle?cycle[n%cycle.length]:(n*(id===1?5:1)+id*2)%6]
   for(const [at,d,k] of pattern)if(s+at<zone.s-(k==='ramp'?48:23))add(s+at,d*sign,k)
   for(const a of [-17,19,54,90]){
    if(s+a>zone.s-19)continue
    const ramp=pattern.find(([t,d,k])=>k==='ramp'&&t>=a&&t-a<=21&&s+t<zone.s-48)
    const safe=[0,3.6,-3.6].filter(d=>!pattern.some(([t,x,k])=>k!=='ramp'&&t-a>=-9&&t-a<23&&Math.abs(d-x)<widths[k]/2+1))
    if(s===42&&a===-17)pair(23,id===0?-3:id===1?1.3:3)
    else if(ramp)pair(s+a,ramp[1]*sign)
    else if(safe.length)pair(s+a,safe[(n+a+17)%safe.length]*sign)
   }
  }
  if(zone.fast){
   const {s,e,fast:k}=zone
   // Forks trade a time advantage for a longer line of coupons.
   const lift=id<3?44:[47,62,35,52,41][id-3]
   add(s+lift,k*3.45,'ramp');add(s+lift+15,k*3.45,id===4||id===7?'van':'fruit')
   add(s+lift+51,k*1.4,'cone')
   for(const [i,d] of [3.4,4.4,3.1,2.2,3.5,4.8].entries())pair(s+10+i*24,-k*d,i!==1&&i!==4)
   add(s+41,-k*1.65,'fruit');add(s+85,-k*5.25,'cone')
   add(e-18,-k*1.6,'banana')
  }else if(zone.side){
   pair(zone.s-10,zone.side*3.5);add(zone.s+12,-zone.side*3.7,'cone')
  }
  from=zone.e
 }
 return items.sort((a,b)=>a.s-b.s)
}

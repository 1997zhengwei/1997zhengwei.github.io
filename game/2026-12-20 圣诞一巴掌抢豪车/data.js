// 圣诞一巴掌抢豪车 · 经济数值与配置表
(function(global){
 const RARITY=[
  {id:'common',name:'普通',col:'#cfd8e3',glow:'#ffffff',w:48},
  {id:'uncommon',name:'优秀',col:'#5ae860',glow:'#b8ffb8',w:26},
  {id:'rare',name:'稀有',col:'#3aa6ff',glow:'#a8dcff',w:14},
  {id:'epic',name:'史诗',col:'#c052ff',glow:'#e8b8ff',w:7},
  {id:'legendary',name:'传说',col:'#ffb624',glow:'#ffe49c',w:3.2},
  {id:'mythic',name:'神话',col:'#ff3b62',glow:'#ffb4c4',w:1.1},
  {id:'iconic',name:'典藏',col:'#fff078',glow:'#ffffff',w:0.5},
  {id:'ultimate',name:'极光终极',col:'#3cf6ff',glow:'#ff80ff',w:0.2}
 ];

 // 24 款圣诞主题豪车 & 魔法雪橇：[id, 名称, 车型骨架, 稀有度0-7, 价格, 基础每秒收益, 主漆色, 副装饰色, 圣诞配件]
 const CARS=[
  ['rusty','生锈雪地车','hatch',0,25,2,0xc86e3b,0xfff2e0,'wreath'],
  ['mini','姜饼小迷你','mini',0,50,3,0x98bc3c,0xe6283c,'wreath'],
  ['taxi','圣诞出租车','taxi',0,120,6,0xffc21a,0x1a1e28,'bow'],
  ['candy500','糖果500','beetle',1,300,12,0xdc2434,0xfff6e8,'antler'],
  ['cocoa','热可可餐车','van',1,650,22,0x68d4c4,0xfff6e8,'gift'],
  ['pickup','松树皮卡车','pickup',1,1200,36,0x2e6cd6,0x148a50,'tree'],
  ['elfbus','精灵派对巴士','bus',1,2200,58,0xff8a30,0x1fb896,'gift'],
  ['tofu','雪山飘移86','coupe',2,4200,95,0xf2f4f8,0x181c24,'wreath'],
  ['muscle','壁炉烈焰V8','muscle',2,8500,170,0xe63028,0xffe068,'antler'],
  ['police','北极星警车','police',2,16000,290,0x1c2640,0xf8fbff,'siren'],
  ['icecream','霜糖冰淇淋车','van',2,30000,480,0xffb8de,0x48e8ff,'bow'],
  ['sleigh1','红鼻子经典雪橇','sleigh',3,60000,880,0xd6182c,0xffd044,'gift'],
  ['supra','极夜霓虹超跑','super',3,115000,1550,0xff7416,0x161a24,'antler'],
  ['skyline','冰川战神R34','coupe',3,210000,2600,0x2464dc,0xeaf4ff,'wreath'],
  ['cyber','极地装甲越野','pickup',3,380000,4400,0xd4dce8,0x24e8ff,'tree'],
  ['golddeer','黄金驯鹿雪橇','sleigh',4,750000,8200,0xffc830,0xd8182a,'antler'],
  ['racer95','圣诞闪电95号','super',4,1500000,15000,0xe61c28,0xffdc34,'bow'],
  ['gt','寒霜幽灵GT','super',4,3200000,29000,0x2898ff,0xffffff,'wreath'],
  ['f1','极速铃铛F1','f1',5,7500000,62000,0xdc1424,0xffe466,'antler'],
  ['crystal','冰晶龙翼超跑','hyper',5,18000000,135000,0x44d8ff,0x9452ff,'bow'],
  ['kronos','圣诞金冕神车','hyper',6,45000000,310000,0x161822,0xffd23c,'crown'],
  ['sleighX','极光涡轮雪橇','sleigh',6,110000000,680000,0x7438ff,0x38fff0,'tree'],
  ['hover','星河悬浮战车','hover',7,280000000,1600000,0x1b1442,0x28f2ff,'crown'],
  ['santaX','圣诞老人星际车','hover',7,650000000,3600000,0xe61c34,0xffe048,'crown']
 ].map((r,i)=>({id:r[0],name:r[1],body:r[2],rar:r[3],price:r[4],inc:r[5],paint:r[6],accent:r[7],prop:r[8],idx:i}));

 const CAR_BY={};CARS.forEach(c=>CAR_BY[c.id]=c);

 // 9 款高光与极光流光车漆（喷涂即乘算单车价值和每秒收益！）
 const PAINTS=[
  {id:'ice',name:'冰川天蓝',tier:2,mult:1.3,col:0x36b8ff,price:1500,fx:0},
  {id:'pine',name:'圣诞松绿',tier:2,mult:1.3,col:0x3ce064,price:1500,fx:0},
  {id:'royal',name:'极夜皇紫',tier:3,mult:1.6,col:0x8e42ff,price:12000,fx:0},
  {id:'candy',name:'糖霜炫粉',tier:3,mult:1.6,col:0xff44b2,price:12000,fx:0},
  {id:'hearth',name:'壁炉暖橙',tier:4,mult:1.9,col:0xff6e18,price:85000,fx:0},
  {id:'star',name:'星耀柠檬',tier:4,mult:1.9,col:0xffd81a,price:85000,fx:0},
  {id:'chrome',name:'冰雪铬银',tier:5,mult:2.3,col:0xdce8f8,price:450000,fx:1},
  {id:'gold',name:'圣诞鎏金',tier:6,mult:3.0,col:0xffca38,price:2500000,fx:1},
  {id:'aurora',name:'流动极光虹',tier:7,mult:4.5,col:0x38ffe8,price:18000000,fx:2}
 ];
 const PAINT_BY={};PAINTS.forEach(p=>PAINT_BY[p.id]=p);

 // 8 件巴掌手套与防盗/追击装备
 const GEAR={
  slap:{id:'slap',name:'圣诞毛绒巴掌',kind:'slap',jack:1,power:1.0,range:6.8,price:0,col:0xffb84d,reb:0,desc:'能扇普通/优秀车的司机'},
  bear:{id:'bear',name:'姜饼夹陷阱',kind:'trap',price:2000,col:0xd87a38,reb:0,desc:'夹住小偷 4 秒'},
  boots:{id:'boots',name:'驯鹿跳跃靴',kind:'jump',price:6000,col:0x38d8ff,reb:0,desc:'被扇晕时间减半 · 跳更高'},
  red:{id:'red',name:'红糖大巴掌',kind:'slap',jack:2,power:1.65,range:7.6,price:28000,col:0xff2e3d,reb:0,desc:'力道 +65% · 能扇稀有车'},
  speed:{id:'speed',name:'雪橇加速靴',kind:'speed',price:120000,col:0x44f088,reb:0,desc:'跑步速度 +30%'},
  banana:{id:'banana',name:'融雪滑油陷阱',kind:'banana',price:350000,col:0xffde38,reb:1,desc:'小偷开车碾到就丢车'},
  gold:{id:'gold',name:'鎏金铃铛巴掌',kind:'slap',jack:4,power:2.4,range:8.4,price:1500000,col:0xffd43b,reb:1,desc:'一掌扇到街对面 · 能扇传说车'},
  diamond:{id:'diamond',name:'极光冰钻巴掌',kind:'slap',jack:7,power:3.4,range:9.2,price:12000000,col:0x5ef4ff,reb:2,desc:'全街霸主 · 什么车都能扇'}
 };

 // 3 层楼扩建价格（1楼免费4车位、2楼+4车位、3楼+4车位共12车位）
 const FLOOR_PRICE=[0,12000,450000];
 const PRESTIGE_COST=r=>200000*Math.pow(6,r);
 // 稀有保底刷新周期（秒）：传说120s / 神话260s / 典藏480s / 极光终极900s
 const GUARANTEE={4:120,5:260,6:480,7:900};
 const LOCK_TIME=60;
 const JACK_CD=16;        // 路上抢车（扇司机）冷却秒数
 const HOT_TIME=9;        // 抢来的车“被追”时长
 const RACE_GAP=45;       // 两场抢车赛最少间隔
 const RAID_FIRST=75,RAID_GAP=[60,95]; // 对手来偷你家的节奏
 const FREE_LEGEND_SECS=300; // 游玩满 5 分钟免费领传奇神车「圣诞闪电95号」
 const BOT_NAMES=['圣诞Benny','麋鹿王','雪球Luna','姜饼Kevin','糖霜Paula'];

 function fmtMoney(n){
  n=Math.floor(n||0);
  if(n>=1e9)return '$'+(n/1e9).toFixed(2)+'B';
  if(n>=1e6)return '$'+(n/1e6).toFixed(2)+'M';
  if(n>=1e3)return '$'+(n/1e3).toFixed(n>=1e4?1:2)+'K';
  return '$'+n;
 }
 function carValue(c){return Math.round(c.def.price*(c.paint&&PAINT_BY[c.paint]?PAINT_BY[c.paint].mult:1))}
 function carIncome(c){return Math.round(c.def.inc*(c.paint&&PAINT_BY[c.paint]?PAINT_BY[c.paint].mult:1)*(c.slot===0&&c.state==='parked'?1.25:1))}

 global.SC_DATA={
  RARITY,CARS,CAR_BY,PAINTS,PAINT_BY,GEAR,FLOOR_PRICE,PRESTIGE_COST,
  GUARANTEE,LOCK_TIME,JACK_CD,HOT_TIME,RACE_GAP,RAID_FIRST,RAID_GAP,FREE_LEGEND_SECS,BOT_NAMES,fmtMoney,carValue,carIncome
 };
})(window);

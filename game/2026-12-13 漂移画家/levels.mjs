export const chapters=['初遇水彩','小小生命','梦幻自然','大师画廊']
// Location, reveal, edition, turns, road length, recommended paint, scenery
export const levels=[
 ['樱花海岸','樱花爱心','Mon Amour',8,1210,0,'42bffc fff4ce 0cb9cf ff71a5 ffe5ea 46ddbd ff4389'],
 ['热带雨林','海盐蓝蝶','Papillon',10,1270,1,'13cff4 fff6ca 0babb2 0ac77f 8fe837 169c79 ffca22'],
 ['翡翠牧场','幸运四叶草','Lucky Four',11,1340,4,'62cfed fffcd4 15b2ad 67c93d e7f171 67b576 02bc81'],
 ['风车花田','盛开的郁金香','April Blush',12,1410,5,'faac90 fff4cb 37b9cc fd6472 fce990 9fc35c ff7454'],
 ['月光小镇','月下小猫','Clair de Lune',13,1480,3,'23195a b096ef 2d407d d08bff fce59b 5a56ad aa72ff'],
 ['浪花群岛','跃浪海豚','Ocean Leap',14,1560,8,'288aef b4fbff 0974cf 2fc9f5 fff5d1 35bcca 0cc4ff'],
 ['奶油村庄','抱萝卜的兔子','Sweet Harvest',15,1630,9,'72c4ef ffe9c0 59cecc ffbe7d fff2d7 97d282 ff9861'],
 ['枫叶山谷','蜷睡的小狐狸','Autumn Nap',16,1700,10,'ff916a fff0b6 419bb6 ee5333 ffc750 9a5847 ff742b'],
 ['日光农庄','向日葵','Soleil',17,1770,2,'3baff7 fff1c2 22c6b1 ffc026 ffec62 7fbc53 ffb000'],
 ['深海秘境','梦幻水母','Medusa',18,1840,11,'151052 3857ab 152a7d ec89ec 62f5fa 3262bb 59b5ff'],
 ['浮灯水巷','游动的锦鲤','Golden Carp',20,1940,12,'215582 f7b4a4 186c89 e94836 ffd684 38596d f65435'],
 ['晨雾镜湖','交颈天鹅','Pas de Deux',22,2050,13,'78b6ef ffe7ef 4aadc9 f5becb fff8e5 889dc7 d984a4'],
 ['荆棘花园','绽放的玫瑰','La Rose',24,2160,14,'8a4c94 ffc6b5 46458a c93360 fca58b 4a7969 e73971'],
 ['琉璃王庭','孔雀开屏','Royal Plume',26,2310,15,'115689 89eac8 11567e 139b95 ffe18b 227276 16dacc'],
 ['云顶仙境','盘云神龙','Cloud Serpent',28,2480,16,'3674c1 fff4da 76bbcc 148774 ffd16c 5b99a7 05c999'],
 ['烈焰之巅','浴火凤凰','Phoenix',32,2760,17,'5d1c63 ff9262 922d40 ff682f ffe088 532c46 ff482d']
].map(([name,answer,edition,count,length,theme,sky],id)=>({id,name,answer,edition,count,length,theme,sky:sky.split(' ').map(v=>'#'+v)}))
export const goldTarget=95
export const stars=r=>!r?0:r.art>=goldTarget&&r.rank===1?3:r.art>=80&&r.rank<=3?2:1
export const number=id=>String(id+1).padStart(2,'0')
export const grade=r=>'★'.repeat(stars(r))+'☆'.repeat(3-stars(r))

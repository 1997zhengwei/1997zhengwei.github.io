// Two pigments plus a metallic or pearl accent. No hue cycling.
export const palettes=[
 ['樱花手帖','#ffa387','#d22465','#edb454','杏粉','胭脂'],
 ['海盐靛蓝','#57e6cc','#3652c4','#f5ca75','海沫','靛蓝'],
 ['金橘蜜糖','#ffda63','#eb601c','#fff0bc','蜜黄','橘红'],
 ['鸢尾雾紫','#e098ed','#623bb0','#f8d78e','丁香','鸢尾'],
 ['林间清露','#b7e482','#087f79','#f3ce75','嫩叶','松绿'],
 ['落日珊瑚','#ffce6b','#e44c52','#ffefb0','杏黄','珊瑚'],
 ['午夜银河','#8d91ff','#303485','#f6c861','月紫','夜蓝'],
 ['焦糖拿铁','#e9b883','#804238','#ffdfad','拿铁','咖啡'],
 ['晴空浪花','#68e9ff','#105bbc','#fff0ae','晴空','深海'],
 ['蜜桃奶霜','#ffe1b0','#f57a56','#ffcb73','奶油','蜜桃'],
 ['枫糖秋日','#ffbb51','#b83424','#ffe099','金橘','枫红'],
 ['极光微澜','#74dfff','#7650c4','#f5d8fc','月蓝','梦紫'],
 ['朱砂流金','#ffca57','#ce342b','#fff095','流金','朱红'],
 ['晨雾粉蓝','#83d6f6','#e580a4','#fff4ce','冰蓝','玫粉'],
 ['勃艮第红','#f6989f','#971239','#f6be8d','粉金','酒红'],
 ['碧海琉璃','#41dbad','#124398','#ffce73','翠玉','宝蓝'],
 ['松石鎏金','#9fe6be','#006273','#f2b944','青玉','苍青'],
 ['赤焰熔金','#ffc440','#cf1225','#ffe273','鎏金','赤红']
]
export function pair(theme){return palettes[theme].slice(1,3)}
export function sideAt(x,width,old){
 const d=x-width*.5
 return Math.abs(d)<Math.min(width*.04,14)&&old!==undefined?old:Number(d>0)
}
export function channels(hex){
 const h=parseInt(hex.slice(1),16)
 return [h>>16,h>>8&255,h&255]
}
export const mix=(a,b,f)=>a.map((v,i)=>Math.round(v+(b[i]-v)*f))
export const css=rgb=>'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('')
export const inks=palettes.map(([,a,b])=>Array.from({length:101},(_,i)=>css(mix(channels(a),channels(b),i/100))))

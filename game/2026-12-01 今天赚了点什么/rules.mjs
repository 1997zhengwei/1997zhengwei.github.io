export const GOODS = [
  {id:'candy', shop:'candy', name:'蜜桃水果糖', short:'水果糖', cents:50, color:'#ffc3cf', dark:'#bd346a', sound:'揉开糖纸', motion:'拧开糖纸'},
  {id:'lollipop', shop:'candy', name:'彩虹棒棒糖', short:'棒棒糖', cents:200, color:'#ffd6f0', dark:'#b23f8f', sound:'糖纸窸窣', motion:'转一转'},
  {id:'cotton', shop:'candy', name:'云朵棉花糖', short:'棉花糖', cents:400, color:'#ffe0f2', dark:'#c04f8e', sound:'呼呼卷糖丝', motion:'卷一团'},
  {id:'bun', shop:'donut', name:'酥皮菠萝包', short:'菠萝包', cents:500, color:'#ffe2a8', dark:'#a5651c', sound:'酥皮咔嚓', motion:'掰开看看'},
  {id:'donut', shop:'donut', name:'草莓甜甜圈', short:'甜甜圈', cents:600, color:'#ffc2dd', dark:'#af3672', sound:'糖针沙沙', motion:'撒上糖针'},
  {id:'cake', shop:'donut', name:'草莓小蛋糕', short:'小蛋糕', cents:2600, color:'#ffd0d8', dark:'#b8405a', sound:'奶油轻落', motion:'放上草莓'},
  {id:'cocoa', shop:'latte', name:'热可可', short:'热可可', cents:1500, color:'#f2d2b8', dark:'#7a4027', sound:'棉花糖扑通', motion:'丢进棉花糖'},
  {id:'milktea', shop:'latte', name:'珍珠奶茶', short:'奶茶', cents:1600, color:'#f6e3c4', dark:'#8a5a2b', sound:'噗一下插吸管', motion:'插上吸管'},
  {id:'latte', shop:'latte', name:'冰拿铁', short:'冰拿铁', cents:1800, color:'#a7f0e3', dark:'#176e70', sound:'冰块碰杯', motion:'倒一杯咖啡'},
  {id:'soda', shop:'ticket', name:'小熊汽水', short:'汽水', cents:800, color:'#c9ecff', dark:'#2d6fa8', sound:'呲——开罐', motion:'拉开拉环'},
  {id:'popcorn', shop:'ticket', name:'焦糖爆米花', short:'爆米花', cents:2200, color:'#ffe7b0', dark:'#b2551f', sound:'噼里啪啦', motion:'爆一锅'},
  {id:'ticket', shop:'ticket', name:'晚场电影票', short:'电影票', cents:3800, color:'#ffe39a', dark:'#a36814', sound:'齿线撕纸', motion:'撕下票根'},
  {id:'sunflower', shop:'flowers', name:'一枝向日葵', short:'向日葵', cents:1200, color:'#fff0a8', dark:'#9a7412', sound:'花瓣舒展', motion:'转向太阳'},
  {id:'succulent', shop:'flowers', name:'桌面小多肉', short:'小多肉', cents:1900, color:'#cdeecf', dark:'#2f7a4c', sound:'松松土', motion:'长出新叶'},
  {id:'flowers', shop:'flowers', name:'桌上的小花', short:'一束花', cents:5800, color:'#c3cdfd', dark:'#584bb0', sound:'花纸簌簌', motion:'舒展花束'}
];
export const SHOP_IDS=['donut','latte','candy','ticket','flowers'];
export const goodsOf=shop=>GOODS.filter(g=>g.shop===shop);
export const itemBy=id=>GOODS.find(g=>g.id===id);
export const emptyBook = () => ({version:1, settings:{salary:8800,hours:8,days:22}, past:0, spent:0, counts:{}, shift:null, wish:'candy'});
export function localDay(ts){const d=new Date(ts);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')}
export function validSettings({salary,days,hours}){
  return Number.isFinite(salary)&&salary>=1&&salary<=10000000&&Number.isInteger(days)&&days>=1&&days<=31&&Number.isFinite(hours)&&hours>=0.5&&hours<=24;
}
export function ledger(book,now=Date.now()){
  const s=book.shift, limit=s?s.hours*3600000:0;
  const elapsed=s?Math.max(0,Math.min(limit,(s.stop??now)-s.start)):0;
  const earned=s?Math.floor((s.salary*100/s.days)*(elapsed/limit)+1e-8):0;
  const rate=s?s.salary*100/s.days/limit:0;
  const end=s?Math.min(s.start+limit,s.stop??Infinity):0;
  return {elapsed,earned,rate,limit,end,balance:book.past+earned-book.spent,done:Boolean(s&&(s.stop!=null||now>=end))};
}
export function canClockIn(book,now){
  if(!book.shift)return true;
  const l=ledger(book,now);
  return l.done && localDay(now)!==localDay(book.shift.start);
}
export function updatePay(book,settings,now=Date.now()){
  if(!validSettings(settings))return false;
  book.settings={...settings};
  if(!book.shift||ledger(book,now).done)return 'next';
  const revised={...book.shift,...settings};
  if(ledger({...book,shift:revised},now).balance<0)return 'deferred';
  book.shift=revised;
  return 'current';
}
export function clockIn(book,settings,start,now){
  if(!validSettings(settings)||!Number.isFinite(start)||start>now||localDay(start)!==localDay(now)||!canClockIn(book,now))return false;
  const last=ledger(book,now);
  book.past+=last.earned;
  book.settings={...settings};
  book.shift={...settings,start:Math.max(start,last.end),stop:null,purchases:{}};
  return true;
}
export function clockOut(book,now){
  if(!book.shift||ledger(book,now).done)return false;
  book.shift.stop=Math.max(book.shift.start,now);return true;
}
export function shiftPurchases(book,legacy={}){
  if(!book.shift)return {};
  return book.shift.purchases??(book.past===0?book.counts:legacy);
}
export function redeem(book,id,now,legacy={}){
  const item=GOODS.find(g=>g.id===id);
  if(!item||!book.shift||ledger(book,now).balance<item.cents)return false;
  const purchases=book.shift.purchases??={...shiftPurchases(book,legacy)};
  purchases[id]=(purchases[id]||0)+1;
  book.spent+=item.cents;book.counts[id]=(book.counts[id]||0)+1;return true;
}
export function waitText(ms){
  const sec=Math.max(0,Math.ceil(ms/1000));
  if(sec<60)return sec+' 秒';
  if(sec<3600)return Math.ceil(sec/60)+' 分钟';
  const min=Math.ceil(sec/60);return Math.floor(min/60)+' 小时'+(min%60?' '+min%60+' 分':'');
}
export function price(cents){return (cents/100).toLocaleString('zh-CN',{maximumFractionDigits:2})}


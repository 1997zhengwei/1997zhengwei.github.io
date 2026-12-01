import * as T from './vendor/three.module.js';
import {group,box,cyl,ball,rod,print,bake} from './art.mjs';
// 工位：在街道后面另搭一个小隔间。窗外是天空（透明背景），桌上有电脑、键盘、杯子、多肉、便利贴
export const OFFICE={x:0,z:40};
export function makeOffice(scene){
 const {x:OX,z:OZ}=OFFICE,root=group(scene,OX,0,OZ);
 // 地面、天花板、后墙（中间开窗）、两侧墙
 box(root,0,-.05,0,8,.1,9,0x9d8fcf);
 for(let i=-3;i<=3;i++)box(root,i*1.1,.005,0,.04,.01,9,0x8b7dc0);
 box(root,0,3.45,-.6,8,.1,7.6,0xf3ecff);
 for(const x of [-1.6,1.6])box(root,x,3.38,-.8,1.4,.04,.6,0xfffbe8);
 const W=3.4,H=1.8,wy=1.95;
 box(root,-(W/2+1.5),1.7,3.2,3,3.4,.2,0xe9e1fb);box(root,W/2+1.5,1.7,3.2,3,3.4,.2,0xe9e1fb);
 box(root,0,(wy-H/2)/2,3.2,W,wy-H/2,.2,0xe9e1fb);box(root,0,(3.4+wy+H/2)/2,3.2,W,3.4-(wy+H/2),.2,0xe9e1fb);
 box(root,0,wy-H/2-.04,3.05,W+.2,.08,.3,0xffffff);box(root,0,wy,3.22,.06,H,.08,0xffffff);
 for(const x of [-3.9,3.9])box(root,x,1.7,-.6,.2,3.4,7.6,0xe4dbf7);
 // 窗外的城市
 const city=[0xa19cdd,0x8eb7df,0xa7cce7,0xa4a4d7,0xb6b6e9];
 for(let i=0;i<9;i++){const h=3+((i*7)%5)*1.6;box(root,-6+i*1.5,h/2-1.5,9+(i%3)*1.6,1.3,h,1.3,city[i%5]);
  for(let r=0;r<Math.floor(h/1.2);r++)box(root,-6+i*1.5,-1+r*1.1,8.33+(i%3)*1.6,.7,.4,.02,0xdff2f4)}
 // 隔板
 for(const x of [-1.75,1.75]){box(root,x,.65,.8,.08,1.3,2.6,0xb6a6e6);box(root,x,1.32,.8,.12,.06,2.7,0x8f7fd0)}
 box(root,0,.65,2.08,3.5,1.3,.08,0xb6a6e6);box(root,0,1.32,2.08,3.6,.06,.12,0x8f7fd0);
 [[-1.70,1.0,.3,0xffe17a],[-1.70,.75,.5,0xff9db4],[-1.70,1.05,.75,0x9fe3c4],[1.70,.95,1.2,0xffe17a]].forEach(([x,y,z,c],i)=>{const n=box(root,x,y,z,.02,.2,.2,c);n.rotation.x=(i-1.5)*.08});
 const cal=group(root,1.69,.9,.4);box(cal,0,0,0,.02,.32,.28,0xffffff);box(cal,.005,.12,0,.02,.07,.28,0xe66b97);
 // 桌子
 box(root,0,.76,1.2,2.4,.07,1.2,0xffd29a);box(root,0,.71,1.2,2.3,.04,1.1,0xe9b27a);
 for(const x of [-1.1,1.1])box(root,x,.36,1.2,.08,.72,1.05,0xb48a6b);
 box(root,.75,.45,1.25,.55,.5,.9,0xf0c48e);for(let i=0;i<2;i++)box(root,.75,.33+i*.24,.79,.4,.03,.02,0x9e6556);
 // 显示器（屏幕是一张会更新的画布）
 const mon=group(root,0,.8,1.55);box(mon,0,.02,0,.5,.04,.32,0x45406a);box(mon,0,.25,.05,.08,.45,.06,0x45406a);
 box(mon,0,.72,0,1.36,.84,.06,0x2f2b48);
 const c=document.createElement('canvas');c.width=512;c.height=310;const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const screen=new T.Mesh(new T.PlaneGeometry(1.26,.76),new T.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.set(0,.72,-.035);screen.rotation.y=Math.PI;mon.add(screen);
 const glow=new T.PointLight(0xbfe6ff,1.2,3,2);glow.position.set(0,1.45,1.2);root.add(glow);
 // 键盘、鼠标、杯子、多肉、台灯
 box(root,0,.81,.85,.78,.04,.26,0xe8e2f6);for(let r=0;r<3;r++)for(let k=0;k<10;k++)box(root,-.33+k*.073,.835,.77+r*.075,.055,.02,.055,0xfffbff);
 box(root,.58,.81,.85,.12,.04,.18,0xe8e2f6);
 cyl(root,-.75,.9,.95,.11,.1,.22,0xf26b5b,16);ring2(root,-.88,.9,.95);
 cyl(root,-.95,.84,1.5,.13,.1,.14,0xd98a5c,16);for(let i=0;i<6;i++){const a=i*1.05;const l=cyl(root,-.95+Math.cos(a)*.05,.97,1.5+Math.sin(a)*.05,.015,.05,.16,0x5fb07a,6);l.rotation.set(Math.sin(a)*.6,0,-Math.cos(a)*.6)}
 const lamp=group(root,.95,.8,1.6);cyl(lamp,0,0,0,.12,.12,.04,0x45406a,16);rod(lamp,[0,0,0],[-.1,.5,-.05],.025,0x45406a);rod(lamp,[-.1,.5,-.05],[-.35,.55,-.2],.025,0x45406a);
 const shade=cyl(lamp,-.38,.5,-.22,.05,.14,.14,0xffd164,16);shade.rotation.z=.5;
 const lampLight=new T.PointLight(0xffd59a,.8,2.5,2);lampLight.position.set(OX+.55,1.2,OZ+1.4);scene.add(lampLight);
 // 椅子（人坐上去）
 const chair=group(root,0,0,.15);cyl(chair,0,.08,0,.3,.3,.06,0x45406a,5);rod(chair,[0,.1,0],[0,.52,0],.04,0x45406a);
 box(chair,0,.56,0,.62,.1,.58,0x6f5fb5);box(chair,0,.98,-.32,.6,.76,.1,0x6f5fb5);
 bake(chair);
 function ring2(p,x,y,z){const h=new T.Mesh(new T.TorusGeometry(.065,.022,8,16),new T.MeshStandardMaterial({color:0xf26b5b}));h.position.set(x,y,z);h.rotation.y=Math.PI/2;p.add(h)}
 // 屏幕内容：像表格软件，右上角是本班已赚、底下是下班进度条
 let lastKey='';
 function draw({earned='¥0.00',left='',progress=0,typingRow=0}){
  const key=earned+left+Math.round(progress*200)+typingRow;if(key===lastKey)return;lastKey=key;
  const g=c.getContext('2d'),w=c.width,h=c.height;
  g.fillStyle='#f5f7ff';g.fillRect(0,0,w,h);g.fillStyle='#5b6fd6';g.fillRect(0,0,w,28);
  g.fillStyle='#fff';g.font='bold 16px "Microsoft YaHei",sans-serif';g.fillText('季度汇总_最终版(3).xlsx',12,19);
  g.strokeStyle='#d6dcef';g.lineWidth=1;
  for(let y=48;y<h-40;y+=20){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}
  for(let x=40;x<w;x+=78){g.beginPath();g.moveTo(x,28);g.lineTo(x,h-40);g.stroke()}
  g.fillStyle='#9aa4c4';g.font='12px sans-serif';
  for(let r=0;r<11;r++){g.fillText(String(r+1),12,44+r*20);for(let k=0;k<5;k++){if((r*7+k*3)%5===0)continue;g.fillText(String(((r+3)*(k+7)*137)%9000/10),48+k*78,44+r*20)}}
  const row=typingRow%11;g.strokeStyle='#5b6fd6';g.lineWidth=2.5;g.strokeRect(40+(typingRow%5)*78,30+row*20,78,20);
  g.fillStyle='#fff2c8';g.fillRect(8,36,176,64);g.strokeStyle='#e0a630';g.lineWidth=2;g.strokeRect(8,36,176,64);
  g.fillStyle='#8a5a10';g.font='bold 14px "Microsoft YaHei",sans-serif';g.fillText('本班已赚',18,56);
  g.font='bold 27px sans-serif';g.fillText(earned,18,90);
  g.fillStyle='#e8ebf7';g.fillRect(0,h-40,w,40);g.fillStyle='#4f3d6a';g.font='bold 14px "Microsoft YaHei",sans-serif';g.fillText(left,12,h-15);
  g.fillStyle='#d6dcef';g.fillRect(126,h-26,w-140,12);g.fillStyle='#51c7b2';g.fillRect(126,h-26,(w-140)*Math.min(1,progress),12);
  tex.needsUpdate=true;
 }
 draw({});bake(root);
 return {root,draw,seat:{x:OX,z:OZ+.15},camera:{eye:new T.Vector3(OX+2.1,2.75,OZ-3.3),aim:new T.Vector3(OX-.25,1.15,OZ+1.5),narrowEye:new T.Vector3(OX+1.9,3.1,OZ-4.1),narrowAim:new T.Vector3(OX-.3,.95,OZ+1.3)},window:{x:OX,z:OZ+6}};
}

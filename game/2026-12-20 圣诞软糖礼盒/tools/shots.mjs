// 无头 Chrome 截图：node tools/shots.mjs [名字...]   （需先运行 serve.py 9840）
import {spawnSync} from 'child_process';
import {mkdirSync,existsSync} from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url));
const out=path.join(here,'shots');mkdirSync(out,{recursive:true});
const CHROME=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const ALL=['hub','day1','steer','gate','ch2','ch3','ladder','sleigh','win','fail','shop','eve'];
const names=process.argv.slice(2).length?process.argv.slice(2):ALL;
names.forEach((n,i)=>{
 const file=path.join(out,String(i+1).padStart(2,'0')+'_'+n+'.png');
 const prof=path.join(process.env.TEMP||out,'xmasgift-shot-prof');
 const r=spawnSync(CHROME,['--headless=new','--disable-gpu-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--hide-scrollbars','--force-device-scale-factor=1',
  '--user-data-dir='+prof,'--window-size=600,800','--virtual-time-budget=6000','--enable-logging=stderr','--v=0','--screenshot='+file,`http://127.0.0.1:9840/tools/frame.html?dev&shot=${n}`],{encoding:'utf8',timeout:120000});
 const err=String(r.stderr||'').split('\n').filter(l=>/CONSOLE|Uncaught/i.test(l)&&!/AudioContext|vibrate|GL Driver/.test(l)).slice(0,8).join('\n');
 if(err)console.log(n,'\n',err);
 spawnSync('python',['-c',`from PIL import Image;im=Image.open(r'${file}');im.crop((0,0,414,800)).save(r'${file}')`]);
 console.log('saved',file);
});

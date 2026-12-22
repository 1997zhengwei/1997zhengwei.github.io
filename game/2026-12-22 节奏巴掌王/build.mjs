import {fileURLToPath} from 'node:url'
import {readFileSync as r,writeFileSync as w} from 'node:fs'
import * as es from 'esbuild'
const D=new URL('.',import.meta.url),p=f=>new URL(f,D)
const o=await es.build({entryPoints:[fileURLToPath(p('src/main.js'))],bundle:true,minify:true,format:'iife',write:false,charset:'utf8',legalComments:'inline'})
const N=['weapons',...['tell','carmen','turk','fate'].flatMap(x=>[x,x+'-sprite'])]
const au=N.map(f=>`<script type="text/plain" id="a-${f}">${r(p('music/mp3/'+f+'.mp3')).toString('base64')}</script>`).join('')
w(p('index.html'),r(p('src/index.html'),'utf8').replace('<!--AUDIO-->',()=>au).replace('/*__BUNDLE__*/',()=>o.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')))
console.log('index.html',(r(p('index.html')).length/1e6).toFixed(2),'MB')

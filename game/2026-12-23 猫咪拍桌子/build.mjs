import {fileURLToPath} from 'node:url'
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import * as esbuild from 'esbuild'
mkdirSync(new URL('./play/', import.meta.url), {recursive:true})
const src = new URL('./src/', import.meta.url)
const read = f => readFileSync(new URL(f, src), 'utf8')
const out = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('main.js', src))],
  bundle: true, minify: true, format: 'iife', write: false, legalComments: 'inline', charset: 'utf8',
})
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
for (const file of ['./index.html','./play/index.html']) writeFileSync(new URL(file, import.meta.url), read('index.html').replace('/*__BUNDLE__*/', () => js))
console.log('play/index.html', Math.round(js.length / 1024), 'KB js')

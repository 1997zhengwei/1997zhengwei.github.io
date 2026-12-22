import assert from 'node:assert/strict'
import {buildStage,continueNight,beatAt} from './src/chart.js'
import {readFileSync} from 'node:fs'
const html=readFileSync(new URL('./play/index.html',import.meta.url),'utf8')
assert.doesNotMatch(html,/__ld|autoplay\(/)
for(let i=0;i<8;i++){
 const s=buildStage(i)
 assert.ok(s.notes.length>0 && s.end>s.notes.at(-1).t)
 assert(s.notes.every((n,j)=>!j || n.t>s.notes[j-1].t))
}
let s=buildStage(-1)
for(let i=1;i<=50;i++){
 const t=s.end, n=continueNight(s,t-8)
 assert.equal(n.offset,160*i)
 assert.equal(n.bpm[0],150)
 assert.ok(n.notes.length<1400 && n.beats.length<750)
 assert.ok(Math.abs(n.notes.find(x=>x.bar===n.offset).t-t)<1e-6)
 for(let d=-8;d<0;d+=.1)assert.ok(Math.abs(beatAt(s,t+d)-beatAt(n,t+d))<1e-6)
 assert.ok(Math.abs(beatAt(n,t+1.6)-4*(n.offset+2))<1e-6)
 assert.ok(n.notes.every((x,j)=>!j || x.t>n.notes[j-1].t))
 assert.ok(Math.abs(n.end-t-256)<1e-6)
 s=n
}
console.log('8 stages and 50 endless transitions passed')

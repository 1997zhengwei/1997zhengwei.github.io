// 谱面：照着每首歌手写的节奏型摆东西，音高取当时唱到的那个音
import { buildSong } from './music.js'

export const LEVELS = [{ name: '客厅下午' }, { name: '圣诞客厅' }, { name: '阳光阳台' }, { name: '半夜厨房' }, { name: '主人书房' }]
export const SMALL = ['mug', 'glass', 'pot', 'phone', 'plate', 'clock', 'remote', 'yarn', 'book', 'apple', 'cake']
export const BIG = ['vase', 'bowl']

export function buildLevel(no) {
  const S = buildSong(no), targets = [], taken = new Set()
  const items = no === 1 ? [...SMALL, 'gift', 'gift', 'gift'] : SMALL
  let count = 0, bigs = 0, prev = null
  S.hits.forEach((bars, sec) => bars.forEach((pat, bar) => [...pat].forEach((ch, k) => {
    if (ch === '.' || ch === '=') return
    const b = sec * 16 + bar * 4 + k * .5, t = S.timeAt(S.swung(b))
    if (ch === '!') { S.looks.push(b); targets.push({ t, b, m: 72, type: 'look', side: 'm', end: S.timeAt(b + 2), state: 0 }); prev = null; return }
    const type = ch === 'L' || ch === 'R' ? 'big' : ch === 'c' || ch === 'v' ? 'cactus' : 'item'
    const side = ch === 'l' || ch === 'L' || ch === 'c' ? 'l' : 'r'
    // 这一拍正唱着的音
    const i = S.notes.findLastIndex(n => n.b <= b + .01), note = S.notes[i]
    if (type !== 'cactus' && Math.abs(note.b - b) < .01) taken.add(i)
    // 同一只爪的连拍用同一种东西，看着就是“噔噔噔”
    let kind = prev && prev.side === side && b - prev.b <= .5 && type === 'item' && prev.type === 'item' ? prev.kind : items[(count++ * 5 + sec * 3 + no) % items.length]
    let end
    if (type === 'big') { kind = BIG[(bigs++ + no) % 2]; end = S.timeAt(b + (1 + pat.slice(k + 1).match(/^=*/)[0].length) * .5) }
    if (type === 'cactus') kind = 'cactus'
    targets.push(prev = { t, b, m: note.m, type, side, kind, end, state: 0 })
  })))
  targets.sort((a, b) => a.t - b.t)
  for (const n of targets) n.beat = S.beatAt(n.t)
  // 击打音留一层轻声引导，漏拍也不断旋律；主人盯着的时候乐队不出声
  return { ...S, level: no, targets, auto_: S.notes.map((n,i)=>({...n,guide:taken.has(i)})).filter(n=>!S.watched(n.b)) }
}

// 原创 Q 版南狮：大头、眨眼、张嘴、五节狮被、两位舞狮人的四条腿。朝 -z
import * as T from './vendor/three.module.js'

const PI = Math.PI, sin = Math.sin, cos = Math.cos
const ramp = new T.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, T.RedFormat)
ramp.needsUpdate = true
export const toon = (color, extra) => new T.MeshToonMaterial({ color, gradientMap: ramp, ...extra })
const ink = new T.MeshBasicMaterial({ color: 0x2a0a10, side: T.BackSide })

export const SKINS = [
  { name: '红狮', main: 0xe8303a, second: 0xffc22e, trim: 0xfff6e8, dot: '#e8303a', price: 0, perk: '威风本色' },
  { name: '金狮', main: 0xffb81f, second: 0xe0402a, trim: 0xfff6e8, dot: '#ffb81f', price: 500, perk: '金币 +10%', coin: .1 },
  { name: '墨狮', main: 0x2c2f45, second: 0xffc83a, trim: 0xd9e4ff, dot: '#3a3f66', price: 1200, perk: '判定 +8%', window: .08 },
  { name: '瑞彩狮', main: 0x19b7a0, second: 0xff6fa8, trim: 0xfff9d8, dot: '#19b7a0', price: 2500, perk: '灯笼 +1', life: 1 },
  { name: '雪狮王', main: 0xf2f7ff, second: 0x4fb8ff, trim: 0xbfe2ff, dot: '#f2f7ff', price: 4000, perk: '金币 +30%', coin: .3 },
]

export function createLion(parent) {
  const M = { main: toon(0xe8303a), second: toon(0xffc22e), trim: toon(0xfff6e8), white: toon(0xffffff), black: toon(0x17101a), pink: toon(0xff7f96), mouth: toon(0x6a0d1c), green: toon(0x2fbf6b), blue: toon(0x2f8fe0) }
  const add = (to, geo, mat, x = 0, y = 0, z = 0, line = 0) => {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z); to.add(m)
    if (line) { const o = new T.Mesh(geo, ink); o.scale.setScalar(1 + line); m.add(o) }
    return m
  }
  const ball = (r, d = 20) => new T.SphereGeometry(r, d, d * .75 | 0)
  const tuft = new T.IcosahedronGeometry(1, 1)
  const puff = (to, x, y, z, r, mat = M.trim) => { const m = add(to, tuft, mat, x, y, z); m.scale.setScalar(r); return m }

  const root = new T.Group(); parent.add(root)
  const rig = new T.Group(); root.add(rig)          // 整体前俯后仰
  const neck = new T.Group(); rig.add(neck); neck.position.set(0, .66, -.12)
  const head = new T.Group(); neck.add(head); head.position.set(0, .26, -.2)

  /* 头 */
  add(head, ball(.45, 28), M.main, 0, .03, 0, .06).scale.set(1.06, .94, .96)
  // 脸周一圈白毛
  for (let i = 0; i < 22; i++) {
    const a = -.55 + i / 21 * (PI + 1.1)
    puff(head, cos(a) * .47, .01 + sin(a) * .44, -.17, .078 + (i % 2) * .02)
  }
  // 头顶到后脑的彩色鬃
  for (let i = 0; i < 9; i++) {
    const a = .15 + i * .24
    puff(head, 0, sin(a) * .47, -cos(a) * .44, .085, i % 2 ? M.second : M.trim)
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) puff(head, s * (.2 + i * .062), .39 - i * .1, .16 + i * .045, .07, i % 2 ? M.trim : M.second)
  // 后脑的“福”牌（镜头从身后看得到）
  const fu = document.createElement('canvas'); fu.width = fu.height = 128
  const c = fu.getContext('2d')
  c.fillStyle = '#ffd34a'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill()
  c.fillStyle = '#d61f2c'; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.fill()
  c.fillStyle = '#ffe9a0'; c.font = '900 66px "KaiTi","STKaiti",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', 64, 68)
  const tex = new T.CanvasTexture(fu); tex.colorSpace = T.SRGBColorSpace
  const plate = add(head, new T.CircleGeometry(.19, 32), new T.MeshBasicMaterial({ map: tex }), 0, .07, .445)
  plate.rotation.x = -.14

  // 角和绒球
  add(head, new T.ConeGeometry(.085, .28, 10), M.second, 0, .56, -.08, .1)
  const top = puff(head, 0, .73, -.08, .09, M.main)
  add(head, ball(.1), M.second, 0, .27, -.4, .08).scale.set(1, 1, .35)
  add(head, ball(.055), M.white, 0, .27, -.445)

  // 眼睛
  const eyes = []
  for (const s of [-1, 1]) {
    const eye = new T.Group(); head.add(eye); eye.position.set(s * .21, .09, -.34); eye.rotation.y = -s * .28
    add(eye, ball(.155), M.white, 0, 0, 0, .09)
    add(eye, ball(.092), M.second, 0, 0, -.105).scale.z = .55
    add(eye, ball(.062), M.black, 0, 0, -.14).scale.z = .5
    add(eye, ball(.022, 10), M.white, s * -.025, .03, -.172)
    const lid = add(eye, new T.SphereGeometry(.19, 20, 10, 0, PI * 2, 0, PI / 2), M.main)
    lid.rotation.x = .65
    const brow = add(eye, new T.TorusGeometry(.15, .034, 8, 20, PI * .8), M.second, 0, .075, -.08)
    brow.rotation.z = PI * .1
    for (let i = 0; i < 3; i++) puff(eye, s * (.09 + i * .045), .22 - i * .025, -.05, .045)
    eyes.push({ eye, lid })
  }
  // 鼻和上唇
  add(head, ball(.135), M.pink, 0, -.07, -.45, .08).scale.set(1.15, .85, .85)
  for (const s of [-1, 1]) add(head, ball(.028, 8), M.black, s * .06, -.08, -.555)
  add(head, ball(.3), M.second, 0, -.17, -.25, .06).scale.set(1.28, .42, 1.02)
  add(head, ball(.26), M.mouth, 0, -.22, -.21).scale.set(1.2, .35, 1)
  for (let i = -3; i <= 3; i++) if (i) add(head, new T.ConeGeometry(.033, .08, 6), M.white, i * .08, -.27, -.5 + i * i * .012).rotation.x = PI

  // 下巴
  const jaw = new T.Group(); head.add(jaw); jaw.position.set(0, -.25, .02)
  add(jaw, ball(.27), M.main, 0, -.07, -.21, .07).scale.set(1.18, .4, 1.04)
  add(jaw, ball(.15), M.pink, 0, -.005, -.27).scale.set(1.1, .3, 1.3)
  for (let i = -2; i <= 2; i++) if (i) add(jaw, new T.ConeGeometry(.033, .08, 6), M.white, i * .1, .035, -.44 + i * i * .016)
  for (let i = -4; i <= 4; i++) {
    const b = add(jaw, new T.ConeGeometry(.045, .2 - Math.abs(i) * .012, 6), M.trim, i * .062, -.22, -.4 + i * i * .014)
    b.rotation.x = PI
  }
  // 耳朵
  const ears = [-1, 1].map(s => {
    const ear = new T.Group(); head.add(ear); ear.position.set(s * .42, .3, .02)
    const e = add(ear, new T.ConeGeometry(.14, .3, 4), M.second, s * .07, .08, 0, .08); e.rotation.z = -s * .85; e.scale.z = .4
    puff(ear, s * .17, .17, 0, .07)
    return ear
  })

  /* 狮被：红底金边，背脊一串火焰毛，两侧白毛下摆 */
  const body = Array.from({ length: 5 }, (_, i) => {
    const g = new T.Group(); rig.add(g)
    const r = .34 - i * .03
    add(g, ball(r), M.main, 0, 0, 0, .05).scale.set(1.14, .84, .9)
    // 金色横纹
    const band = add(g, new T.TorusGeometry(r * .93, .022, 6, 32, PI), M.second, 0, 0, r * .42)
    band.scale.set(1.14, .86, 1)
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      const a = PI / 2 + s * (.55 + k * .52)
      const sc = add(g, ball(r * .14, 10), M.second, cos(a) * r * 1.13, sin(a) * r * .84, -.02 + k * .05)
      sc.scale.set(1, .45, 1.2); sc.rotation.z = a - PI / 2
    }
    const fin = add(g, new T.ConeGeometry(r * .17, r * .5, 6), i % 2 ? M.second : M.trim, 0, r * .9, .02)
    fin.rotation.x = .5
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) puff(g, s * r * 1.1, -r * .42, -.1 + k * .1, r * .17)
    return g
  })
  const tail = new T.Group(); rig.add(tail)
  puff(tail, 0, 0, 0, .12); puff(tail, 0, .12, .07, .085, M.second); puff(tail, 0, .23, .11, .06, M.main)

  /* 四条腿 */
  const legs = []
  for (const [z, front] of [[-.12, 1], [.74, 0]]) for (const s of [-1, 1]) {
    const hip = new T.Group(); rig.add(hip); hip.position.set(s * .2, .48, z)
    add(hip, new T.CylinderGeometry(.1, .075, .34, 10), M.main, 0, -.17, 0, .08)
    const knee = new T.Group(); hip.add(knee); knee.position.y = -.32
    add(knee, new T.CylinderGeometry(.072, .062, .14, 10), M.second, 0, -.05, 0, .08)
    puff(knee, 0, .02, 0, .085)
    add(knee, ball(.095, 12), M.black, 0, -.13, -.035).scale.set(1, .6, 1.45)
    legs.push({ hip, knee, front, s })
  }

  let blink = 2, skin = 0
  return {
    root, rig, head, neck,
    get skin() { return skin },
    setSkin(i) {
      skin = i
      M.main.color.setHex(SKINS[i].main); M.second.color.setHex(SKINS[i].second); M.trim.color.setHex(SKINS[i].trim)
    },
    // p: {t, air 0..1 跳跃进度, rear 后腿站起 0..1, mouth 0..1, turn 头朝向, happy 眯眼 0..1, sway}
    update(dt, p) {
      const t = p.t
      blink -= dt
      if (blink < -.14) blink = 1.2 + Math.random() * 2.2
      const shut = Math.max(blink < 0 ? 1 : 0, p.happy * .55, p.hurt)
      for (const e of eyes) e.lid.rotation.x = .65 - shut * 2.2
      jaw.rotation.x = -(p.mouth * .55 + Math.max(0, sin(t * 7)) * .04)
      const tuck = sin(PI * p.air)
      rig.rotation.x = p.rear * .5 + (.5 - p.air) * tuck * .35
      rig.position.y = p.rear * .12
      neck.rotation.y += (p.turn - neck.rotation.y) * Math.min(1, dt * 16)
      neck.rotation.z = p.sway * .18 + sin(t * 23) * p.hurt * .2
      head.rotation.x = sin(t * 5.2) * .05 + p.nod * .28
      head.rotation.z = -neck.rotation.y * .22 + sin(t * 26) * p.shake * .16
      head.position.y = .26 + sin(t * 8) * .012 + p.nod * -.03
      ears.forEach((e, i) => e.rotation.z = (i ? -1 : 1) * (.08 + sin(t * 9 + i) * .08 + tuck * .35))
      top.position.x = sin(t * 9) * .03
      body.forEach((g, i) => {
        g.position.set(sin(t * 7 - i * .9) * .035 * (1 + i * .3) + p.drag * (i + 1) * .16, .6 - i * .03 + sin(t * 8 - i * 1.1) * .02 - p.rear * i * .08, .12 + i * .2)
      })
      tail.position.set(body[4].position.x + sin(t * 11) * .06, body[4].position.y + .08, 1.1)
      for (const l of legs) {
        const up = l.front ? p.rear : 0
        l.hip.rotation.x = up * -1.5 + tuck * (l.front ? -.75 : .7) * (1 - up) + (p.idle ? sin(t * 8 + l.s + l.front * 2) * .12 : 0)
        l.knee.rotation.x = up * 1.2 + tuck * (l.front ? 1.1 : .5) * (1 - up)
        l.hip.rotation.z = l.s * (tuck * .16 + p.rear * .1)
      }
    },
  }
}

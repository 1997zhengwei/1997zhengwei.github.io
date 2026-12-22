// 路口场景：道路、街角、车、鸭子、指挥员、碎屑粒子
import * as T from './vendor/three.module.js'

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos
let seed = 11
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
const R = Math.random

export const LANE = 1.08, STOP = 2.45
export const DIR = {
  u: { color: 0xffb21a, css: '#ffc43a', rot: PI / 2, angle: 0, speed: 5.8 },
  d: { color: 0x2f8fff, css: '#4aa8ff', rot: -PI / 2, angle: 180, speed: 5.8 },
  l: { color: 0xff4f8b, css: '#ff6fa0', rot: PI, angle: -90, speed: 4.3 },
  r: { color: 0x2fc766, css: '#4ce080', rot: 0, angle: 90, speed: 4.3 },
}
// d = 到路口中心的距离（开过中心为负）
export function lanePos(dir, d, out = new T.Vector3()) {
  if (dir === 'u') return out.set(LANE, 0, d)
  if (dir === 'd') return out.set(-LANE, 0, -d)
  if (dir === 'r') return out.set(-d, 0, LANE)
  return out.set(d, 0, -LANE)
}

export const THEMES = [
  { sky: 0xbfe6ff, ground: 0x9fd67a, road: 0x59607a, walk: 0xf1e3c8, blocks: [0xff9d7a, 0xffd36e, 0x8fd0ff, 0xc9a7ff, 0xff8fb0], leaf: 0x4fbf6a, sun: 1.9, hemi: 1.6, window: 0x7fc4ff },
  { sky: 0x16204a, ground: 0xdfe8ff, road: 0x3b4264, walk: 0xc4d0f0, blocks: [0xd9485f, 0x2f8f6a, 0x5a6ad0, 0xc98a3a, 0x8a4ab0], leaf: 0x2a8a60, sun: .9, hemi: 1.35, window: 0xffd36a, night: true, snow: true },
  { sky: 0xffdfe8, ground: 0xbfe08a, road: 0x6a6480, walk: 0xfff0e0, blocks: [0xffb0c4, 0xfff0b0, 0xb8e4d0, 0xd8c0ff, 0xffc4a0], leaf: 0xff9ec0, sun: 1.8, hemi: 1.7, window: 0x8fb8ff, petal: true },
  { sky: 0xff9a6a, ground: 0xf2cf8a, road: 0x54506e, walk: 0xffdcb0, blocks: [0xff7a5a, 0xffb84a, 0x3fb8c0, 0xe86a9a, 0x8a7ae0], leaf: 0x3aa870, sun: 1.7, hemi: 1.25, window: 0xfff0a0 },
  { sky: 0x0d0a24, ground: 0x2a2448, road: 0x24263e, walk: 0x4a4270, blocks: [0x4a2a80, 0x1f4a80, 0x7a2060, 0x1a606a, 0x50308a], leaf: 0x1fd0a0, sun: .75, hemi: 1.15, window: 0x5affff, night: true, rain: true },
]

export function createWorld(scene) {
  const M = new Map()
  const mat = color => M.get(color) || M.set(color, new T.MeshLambertMaterial({ color })).get(color)
  const basic = color => new T.MeshBasicMaterial({ color })
  const G = new Map()
  const cache = (key, make) => G.get(key) || G.set(key, make()).get(key)
  // 圆角方块
  const rbox = (w, h, d, r = .14) => cache(`r${w},${h},${d},${r}`, () => {
    const b = Math.min(r * .7, h / 2 - .01), x = w / 2 - b, z = d / 2 - b, q = Math.max(.01, Math.min(r, x, z)), s = new T.Shape()
    s.moveTo(-x + q, -z); s.lineTo(x - q, -z); s.quadraticCurveTo(x, -z, x, -z + q); s.lineTo(x, z - q); s.quadraticCurveTo(x, z, x - q, z)
    s.lineTo(-x + q, z); s.quadraticCurveTo(-x, z, -x, z - q); s.lineTo(-x, -z + q); s.quadraticCurveTo(-x, -z, -x + q, -z)
    const g = new T.ExtrudeGeometry(s, { depth: h - b * 2, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 })
    return g.rotateX(-PI / 2).center()
  })
  const box = new T.BoxGeometry(1, 1, 1)
  const sphere = (r, a = 14, b = 10) => cache(`s${r},${a}`, () => new T.SphereGeometry(r, a, b))
  const cyl = (a, b, h, n = 14) => cache(`c${a},${b},${h},${n}`, () => new T.CylinderGeometry(a, b, h, n))
  const cone = (r, h, n = 12) => cache(`k${r},${h},${n}`, () => new T.ConeGeometry(r, h, n))
  const put = (parent, geo, material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, typeof material === 'number' ? mat(material) : material); o.position.set(x, y, z); parent.add(o); return o }
  const slab = (parent, material, w, h, d, x, y, z) => { const o = put(parent, box, material, x, y, z); o.scale.set(w, h, d); return o }

  scene.background = new T.Color(0xbfe6ff)
  scene.fog = new T.Fog(0xbfe6ff, 42, 70)
  const hemi = new T.HemisphereLight(0xffffff, 0x6a5a80, 1.6), sun = new T.DirectionalLight(0xfff2dd, 1.8)
  sun.position.set(-8, 20, 10); scene.add(hemi, sun)

  /* 地面和道路 */
  const groundM = new T.MeshLambertMaterial(), roadM = new T.MeshLambertMaterial(), walkM = new T.MeshLambertMaterial()
  const lay = (material, w, d, x, y, z) => { const o = put(scene, box, material, x, y, z); o.scale.set(w, .02, d); return o }
  lay(groundM, 90, 90, 0, -.06, 0)
  lay(roadM, 4.6, 70, 0, -.02, -8); lay(roadM, 60, 4.6, 0, -.018, 0)
  const white = mat(0xffffff), yellow = mat(0xffd23a)
  for (const s of [-1, 1]) {
    for (let d = 7.4; d < 26; d += 1.7) { lay(white, .12, .8, 0, 0, s * d); lay(white, .8, .12, s * d, 0, 0) }
    for (let i = -4; i <= 4; i++) { lay(white, .26, .9, i * .48, .004, s * 5.6); lay(white, .9, .26, s * 5.6, .004, i * .48) }
    lay(yellow, .1, 2.4, 0, .002, s * 3.6); lay(yellow, 2.4, .1, s * 3.6, .002, 0)
  }
  // 停车线和地面箭头，颜色就是方向
  const arrowShape = new T.Shape()
  for (const [i, [x, y]] of [[0, .62], [.55, 0], [.22, 0], [.22, -.55], [-.22, -.55], [-.22, 0], [-.55, 0]].entries()) arrowShape[i ? 'lineTo' : 'moveTo'](x, y)
  const arrowGeo = new T.ShapeGeometry(arrowShape).rotateX(-PI / 2)
  const stopMats = {}
  for (const [k, v] of Object.entries(DIR)) {
    const m = stopMats[k] = basic(v.color)
    const p = lanePos(k, STOP - .12)
    const line = lay(m, 2, .2, p.x, .01, p.z); if (k === 'l' || k === 'r') line.rotation.y = PI / 2
    const a = put(scene, arrowGeo, new T.MeshBasicMaterial({ color: v.color, transparent: true, opacity: .55 }), ...lanePos(k, STOP + 3.9).toArray())
    a.position.y = .015; a.rotation.y = -v.angle * PI / 180
  }

  /* 街角 */
  const glow = document.createElement('canvas'); glow.width = glow.height = 64
  {
    const c = glow.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#fff'); g.addColorStop(.45, '#ffffff80'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64)
  }
  const glowTex = new T.CanvasTexture(glow)
  const shadowM = new T.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: .42, depthWrite: false })
  const flat = new T.PlaneGeometry(1, 1).rotateX(-PI / 2)
  const shadow = (parent, w, d) => { const o = put(parent, flat, shadowM, 0, .02, 0); o.scale.set(w, 1, d); return o }

  const blocks = [], windowM = basic(0x7fc4ff), leafM = new T.MeshLambertMaterial(), lampM = basic(0xfff0a0), glows = []
  const peds = [], lights = {}
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    slab(scene, walkM, 14, .16, 14, sx * 9.35, .02, sz * 9.35)
    // 房子：上面两个角高一些，下面的矮，免得挡路
    const spots = sz < 0 ? [[4.6, 4.7, 3.4], [7.8, 4.4, 2.6], [4.4, 8.4, 4.6], [7.6, 8, 5.2], [4.8, 12.6, 4], [8, 12, 6], [5, 17, 5], [8.4, 17, 4]]
      : [[5.4, 6.6, 1.1], [8.2, 4.6, 1.7], [4.6, 9.8, 1.2], [8, 8.8, 1.5], [5.6, 13, 1.4]]
    for (const [x, z, h] of spots) {
      const b = new T.Group(); b.position.set(sx * x, .08, sz * z); scene.add(b)
      const hh = h * (.85 + rnd() * .3), w = 2.2 + rnd() * .5, material = new T.MeshLambertMaterial(), roof = new T.MeshLambertMaterial()
      put(b, rbox(2.5, 1, 2.5, .2), material, 0, hh / 2, 0).scale.set(w / 2.5, hh, w / 2.5)
      put(b, rbox(2.7, .2, 2.7, .2), 0xffffff, 0, hh + .08, 0).scale.set(w / 2.5, 1, w / 2.5)
      put(b, rbox(2.2, .2, 2.2, .18), roof, 0, hh + .13, 0).scale.set(w / 2.5, 1, w / 2.5)
      for (let y = .55; y < hh - .3; y += .85) for (const dx of [-.55, .1, .75]) {
        if (rnd() < .2) continue
        slab(b, windowM, .34, .42, .04, dx - .1, y, w / 2 + .03)
        slab(b, windowM, .04, .42, .34, -sx * (w / 2 + .03), y, dx - .1)
      }
      if (rnd() < .5) slab(b, mat(0xffffff), .5, .26, .5, .3, hh + .3, -.2)
      else put(b, sphere(.32), leafM, -.3, hh + .4, .2)
      blocks.push({ b, material, roof, hh, i: blocks.length, ph: rnd() * TAU })
    }
    for (const [x, z] of [[3, 7.4], [3, 11.2], [7, 2.95], [3.2, 4.1], [10.4, 3], [3, 15]]) {
      const t = new T.Group(); t.position.set(sx * x, .08, sz * z); scene.add(t)
      put(t, cyl(.09, .13, .6, 7), 0x8a5a3a, 0, .3, 0)
      put(t, sphere(.45), leafM, 0, .9, 0); put(t, sphere(.3), leafM, .2, 1.25, .08)
      t.scale.setScalar(.8 + rnd() * .35); blocks.push({ b: t, i: blocks.length, ph: rnd() * TAU, tree: true })
    }
    // 红绿灯
    const pole = new T.Group(); pole.position.set(sx * 2.75, .08, sz * 2.75); scene.add(pole)
    put(pole, cyl(.07, .1, 1.5, 8), 0x444a66, 0, .75, 0)
    put(pole, rbox(.34, .72, .34, .08), 0x2a2e44, 0, 1.75, 0)
    const lamp = basic(0xff3b4a)
    put(pole, sphere(.15), lamp, 0, 1.95, .14); put(pole, sphere(.11), lampM, 0, 1.62, .15)
    const key = sz > 0 ? (sx > 0 ? 'u' : 'r') : (sx > 0 ? 'l' : 'd')
    lights[key] = { lamp, t: 0 }
    const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffc860, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))
    halo.position.set(0, 1.8, .3); halo.scale.setScalar(2.4); pole.add(halo); glows.push(halo)
    // 路边看热闹的人
    for (let i = 0; i < 7; i++) {
      const g = new T.Group(), x = 3 + rnd() * 1.1 + (i > 3 ? i - 3 : 0) * .7, z = i > 3 ? 3 + rnd() * .5 : 3.2 + i * .9
      g.position.set(sx * x, .1, sz * (z + (sz > 0 ? .35 : 0))); scene.add(g)
      const c = [0xff6a6a, 0x5ab0ff, 0xffd040, 0x8ae06a, 0xc890ff, 0xff9a40][Math.floor(rnd() * 6)]
      shadow(g, .8, .8)
      const body = new T.Group(); g.add(body)
      put(body, cache('ped', () => new T.CapsuleGeometry(.2, .26, 3, 8)), c, 0, .36, 0)
      put(body, sphere(.2), 0xffd9b8, 0, .8, 0)
      put(body, sphere(.21), [0x3a2a20, 0x7a4a20, 0x202030, 0xc05030][i % 4], 0, .88, -.04).scale.set(1, .7, 1)
      for (const e of [-1, 1]) put(body, sphere(.028, 6, 5), 0x1a1a24, e * .07, .81, .19)
      const arms = [-1, 1].map(e => { const a = new T.Group(); a.position.set(e * .22, .48, 0); body.add(a); put(a, cyl(.045, .045, .3, 6), c, 0, -.12, 0); return a })
      g.rotation.y = Math.atan2(-g.position.x, -g.position.z) * .45
      peds.push({ body, arms, ph: rnd() < .5 ? 0 : 1, k: .7 + rnd() * .6 })
    }
  }

  /* 车 */
  const eye = (g, x, y, z) => { put(g, sphere(.13, 10, 8), 0xffffff, x, y, z); put(g, sphere(.065, 8, 6), 0x1a1a26, x + .09, y, z) }
  const wheels = (g, xs, r, z) => { for (const x of xs) for (const s of [-1, 1]) { const w = put(g, cyl(r, r, .2, 12), 0x22242e, x, r, s * z); w.rotation.x = PI / 2; put(g, cyl(r * .45, r * .45, .22, 8), 0xdfe4f0, x, r, s * z).rotation.x = PI / 2 } }
  const lamps = (g, x, y, z) => { for (const s of [-1, 1]) { put(g, sphere(.1, 8, 6), basic(0xfff4b0), x, y, s * z); put(g, sphere(.08, 8, 6), basic(0xff4040), -x, y, s * z) } }
  const glass = 0x35507a
  const LEN = { car: 2.25, taxi: 2.25, van: 2.3, icecream: 2.3, ambulance: 2.35, scooter: 1.7, bus: 4.2 }
  function build(type, color) {
    const g = new T.Group()
    shadow(g, LEN[type] * 1.35, type === 'scooter' ? 1.3 : 2)
    if (type === 'car' || type === 'taxi') {
      put(g, rbox(2.25, .56, 1.3, .22), color, 0, .55, 0)
      put(g, rbox(1.2, .46, 1.14, .2), glass, -.18, 1.02, 0)
      put(g, rbox(.92, .16, 1.18, .12), color, -.3, 1.3, 0)
      eye(g, .43, 1.06, .28); eye(g, .43, 1.06, -.28)
      wheels(g, [-.7, .72], .29, .66); lamps(g, 1.12, .6, .42)
      if (type === 'taxi') { put(g, rbox(.34, .2, .7, .05), basic(0xffffff), -.3, 1.48, 0); for (let i = 0; i < 6; i++) slab(g, mat(i % 2 ? 0x22242e : 0xffffff), .26, .13, 1.32, -.65 + i * .26, .6, 0) }
    } else if (type === 'van' || type === 'ambulance' || type === 'icecream') {
      const body = type === 'ambulance' ? 0xffffff : type === 'icecream' ? 0xfff2dc : color
      put(g, rbox(2.3, 1.05, 1.34, .22), body, 0, .85, 0)
      slab(g, mat(glass), .08, .46, 1.14, 1.15, 1.02, 0); slab(g, mat(glass), .7, .42, 1.37, .5, 1.04, 0)
      eye(g, 1.17, 1.02, .28); eye(g, 1.17, 1.02, -.28)
      slab(g, mat(color), 2.34, .2, 1.36, 0, .62, 0)
      wheels(g, [-.72, .74], .3, .68); lamps(g, 1.17, .5, .46)
      if (type === 'ambulance') {
        slab(g, basic(0xff3040), .66, .04, .2, -.35, 1.4, 0); slab(g, basic(0xff3040), .2, .045, .66, -.35, 1.4, 0)
        g.userData.siren = [put(g, rbox(.22, .18, .4, .05), basic(0xff3040), .5, 1.47, .25), put(g, rbox(.22, .18, .4, .05), basic(0x3a80ff), .5, 1.47, -.25)]
      }
      if (type === 'icecream') { put(g, cone(.36, .72, 10), 0xe0a050, -.35, 1.7, 0).rotation.x = PI; put(g, sphere(.4), color, -.35, 2.15, 0); put(g, sphere(.27), 0xffffff, -.35, 2.48, 0); put(g, sphere(.1), 0xff3050, -.35, 2.75, 0) }
    } else if (type === 'bus') {
      put(g, rbox(4.2, 1.2, 1.42, .26), color, 0, .95, 0)
      for (let i = 0; i < 5; i++) slab(g, mat(glass), .56, .46, 1.46, -1.5 + i * .7, 1.16, 0)
      slab(g, mat(glass), .08, .56, 1.2, 2.1, 1.14, 0); eye(g, 2.13, 1.14, .3); eye(g, 2.13, 1.14, -.3)
      put(g, rbox(3.5, .16, 1.1, .1), 0xffffff, 0, 1.62, 0)
      slab(g, mat(0xffffff), 4.22, .1, 1.44, 0, .72, 0)
      wheels(g, [-1.4, 1.4], .34, .72); lamps(g, 2.08, .6, .48)
    } else {
      wheels(g, [-.55, .6], .25, .001)
      put(g, rbox(1.1, .26, .46, .1), color, -.05, .48, 0)
      put(g, rbox(.16, .7, .44, .06), color, .52, .66, 0).rotation.z = .25
      put(g, rbox(.62, .62, .66, .08), color, -.66, 1.0, 0)
      slab(g, mat(0xffffff), .3, .3, .68, -.66, 1.0, 0)
      put(g, cache('rider', () => new T.CapsuleGeometry(.23, .3, 3, 8)), 0x3a4060, -.05, .98, 0).rotation.z = -.2
      put(g, sphere(.27), 0xffd9b8, .08, 1.5, 0)
      put(g, sphere(.29), color, .05, 1.6, 0).scale.set(1.05, .75, 1.05)
      eye(g, .3, 1.5, .09); eye(g, .3, 1.5, -.09)
    }
    return g
  }
  const pool = new Map()
  function take(type, dir) {
    const key = type + dir, list = pool.get(key) || pool.set(key, []).get(key)
    const v = list.pop() || { g: build(type, DIR[dir].color), key, len: LEN[type], type }
    v.g.rotation.set(0, DIR[dir].rot, 0); v.g.scale.setScalar(1); v.g.visible = true; scene.add(v.g)
    return v
  }
  const free = v => { scene.remove(v.g); pool.get(v.key).push(v) }

  /* 鸭子队 */
  function duck(color, k) {
    const g = new T.Group(), body = new T.Group(); g.add(body)
    shadow(g, .9 * k, .9 * k)
    put(body, sphere(.36), color, 0, .42, 0).scale.set(1.25, .9, 1)
    put(body, cone(.14, .34, 8), color, -.48, .55, 0).rotation.z = 1.2
    put(body, sphere(.25), color, .28, .88, 0)
    put(body, cone(.11, .26, 8), 0xff8a1a, .58, .84, 0).rotation.z = -PI / 2
    for (const s of [-1, 1]) { put(body, sphere(.045, 7, 6), 0x1a1a24, .43, .95, s * .16); put(body, sphere(.2), color, -.05, .45, s * .3).scale.set(1.3, .7, .4); put(g, rbox(.24, .08, .18, .03), 0xff8a1a, .06, .05, s * .16) }
    g.scale.setScalar(k)
    return { g, body }
  }
  const families = []
  function ducks() {
    let f = families.find(f => !f.busy)
    if (!f) { f = { list: [duck(0xffffff, 1.35), duck(0xffdc3a, .85), duck(0xffdc3a, .85), duck(0xffdc3a, .85)] }; families.push(f) }
    f.busy = true; f.list.forEach(d => scene.add(d.g))
    // x = 队头位置
    f.set = (x, t, happy) => f.list.forEach((d, i) => {
      d.g.position.set(x - (i ? .55 + i * .82 : 0), 0, 5.6)
      d.body.rotation.x = sin(t * 13 + i * 1.7) * .2
      d.body.position.y = Math.abs(sin(t * 13 + i * 1.7)) * (happy ? .34 : .08)
    })
    f.free = () => { f.busy = false; f.list.forEach(d => scene.remove(d.g)) }
    return f
  }

  /* 指挥员 */
  const boss = new T.Group(); scene.add(boss)
  shadow(boss, 2, 2)
  put(boss, cyl(.56, .66, .26, 24), 0xffffff, 0, .13, 0)
  put(boss, cyl(.6, .62, .09, 24), 0xff4a5a, 0, .13, 0)
  const man = new T.Group(); man.position.y = .26; boss.add(man)
  let arms = [], face
  const OUTFITS = {
    police: { body: 0x2a5bd7, arm: 0x2a5bd7, skin: 0xffd9b8, legs: 0x24305a },
    santa: { body: 0xe0303a, arm: 0xe0303a, skin: 0xffd9b8, legs: 0x8a1a24 },
    chef: { body: 0xffffff, arm: 0xffffff, skin: 0xffd9b8, legs: 0x505a78 },
    panda: { body: 0xffffff, arm: 0x22242e, skin: 0xffffff, legs: 0x22242e },
    astro: { body: 0xe8ecf6, arm: 0xe8ecf6, skin: 0xffd9b8, legs: 0xb8c0d8 },
    cat: { body: 0xfff6e8, arm: 0xfff6e8, skin: 0xfff6e8, legs: 0xffa83a },
  }
  function outfit(id) {
    const o = OUTFITS[id] || OUTFITS.police
    man.clear()
    for (const s of [-1, 1]) { put(man, cyl(.11, .12, .42, 8), o.legs, s * .17, .2, 0); put(man, rbox(.22, .12, .32, .05), 0x22242e, s * .17, .05, .06) }
    put(man, cache('torso', () => new T.CapsuleGeometry(.36, .34, 4, 12)), o.body, 0, .72, 0)
    put(man, cyl(.375, .375, .09, 16), id === 'santa' ? 0x22242e : 0xffd23a, 0, .58, 0)
    face = new T.Group(); face.position.y = 1.47; man.add(face)
    put(face, sphere(.43, 20, 16), o.skin)
    for (const s of [-1, 1]) {
      if (id === 'panda') put(face, sphere(.13), 0x22242e, s * .16, .02, .34).scale.set(1, 1.2, .7)
      put(face, sphere(.065, 10, 8), id === 'panda' ? 0xffffff : 0x1a1a26, s * .15, .03, .41)
      if (id === 'panda') put(face, sphere(.03, 8, 6), 0x1a1a26, s * .15, .03, .47)
      put(face, sphere(.07, 8, 6), 0xff9aa8, s * .27, -.11, .33).scale.set(1, .6, .4)
    }
    if (id === 'police') { put(face, cyl(.35, .4, .2, 18), 0x2a5bd7, 0, .34, -.02); put(face, cyl(.43, .43, .05, 18), 0x1a2a60, 0, .25, .08); put(face, sphere(.07), 0xffd23a, 0, .35, .36) }
    if (id === 'santa') { put(face, cone(.4, .66, 16), 0xe0303a, .03, .6, -.05).rotation.z = -.25; put(face, cyl(.43, .43, .12, 18), 0xffffff, 0, .3, -.02); put(face, sphere(.12), 0xffffff, .14, .92, -.05); put(face, sphere(.26), 0xffffff, 0, -.3, .26).scale.set(1.2, .9, .7) }
    if (id === 'chef') { put(face, cyl(.3, .3, .4, 16), 0xffffff, 0, .52, -.03); for (const s of [-1, 0, 1]) put(face, sphere(.22), 0xffffff, s * .2, .75, -.03) }
    if (id === 'panda' || id === 'cat') for (const s of [-1, 1]) {
      if (id === 'panda') put(face, sphere(.16), 0x22242e, s * .32, .34, 0)
      else { put(face, cone(.18, .36, 4), 0xffa83a, s * .27, .45, 0).rotation.z = -s * .25; for (const y of [-.06, -.13]) slab(face, mat(0x8a6a50), .24, .014, .014, s * .42, y, .28).rotation.z = s * (y < -.1 ? -.18 : .1) }
    }
    if (id === 'cat') { put(face, cyl(.3, .3, .09, 16), 0xe0303a, 0, -.39, 0); put(face, sphere(.1), 0xffd23a, 0, -.45, .29) }
    if (id === 'astro') { put(face, sphere(.56, 24, 18), new T.MeshLambertMaterial({ color: 0x9fe0ff, transparent: true, opacity: .28, depthWrite: false })); put(face, cyl(.42, .42, .12, 20), 0xff8a2a, 0, -.42, 0); put(face, cyl(.02, .02, .26, 6), 0x808aa8, .25, .62, 0); put(face, sphere(.07), 0xff4050, .25, .76, 0) }
    arms = [-1, 1].map(s => {
      const a = new T.Group(); a.position.set(s * .42, .98, 0); man.add(a)
      put(a, cache('arm', () => new T.CapsuleGeometry(.11, .34, 3, 8)), o.arm, 0, -.22, 0)
      put(a, sphere(.15), 0xffffff, 0, -.5, 0)
      if (s > 0) { put(a, cyl(.04, .04, .55, 8), 0xffffff, 0, -.82, 0); put(a, sphere(.09), basic(0xff4a2a), 0, -1.12, 0) }
      return a
    })
    man.scale.setScalar(1.05)
  }
  outfit('police')
  let pose = null, poseT = 0, yaw = 0, spinT = 0
  const conductor = {
    outfit,
    point(dir) { pose = dir; poseT = .45 },
    whistle() { pose = 'w'; poseT = .5 },
    spin() { spinT = .6 },
  }

  /* 碎屑、烟、星星 */
  const N = 900, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N)
  const vel = new Float32Array(N * 3), age = new Float32Array(N), life = new Float32Array(N), s0 = new Float32Array(N), grav = new Float32Array(N), drag = new Float32Array(N)
  const geo = new T.BufferGeometry()
  for (const [name, a, n] of [['position', pos, 3], ['color', col, 3], ['size', size, 1]]) geo.setAttribute(name, new T.BufferAttribute(a, n).setUsage(T.DynamicDrawUsage))
  const uni = { scale: { value: 600 } }
  const points = new T.Points(geo, new T.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 color;attribute float size;uniform float scale;varying vec3 c;void main(){c=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*scale/-mv.z;}',
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=linearToOutputTexel(vec4(c,smoothstep(1.,.7,d)));}',
  }))
  points.frustumCulled = false; scene.add(points)
  let head = 0
  const tc = new T.Color()
  function add(x, y, z, vx, vy, vz, color, s, l, g = 9, d = 1.5) {
    const i = head; head = (head + 1) % N
    pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); tc.setHex(color); col.set([tc.r, tc.g, tc.b], i * 3)
    age[i] = 0; life[i] = l; s0[i] = s; grav[i] = g; drag[i] = d
  }
  const confetti = (p, color, n = 16, power = 1) => { for (let i = 0; i < n; i++) { const a = R() * TAU, v = (2 + R() * 5) * power; add(p.x, p.y + 1, p.z, cos(a) * v, 3 + R() * 6 * power, sin(a) * v, i % 3 ? color : [0xffffff, 0xffe040, 0x40e0ff, 0xff60a0][i % 4], .24 + R() * .14, .6 + R() * .4) } }
  const puff = (p, color = 0x8a8a9a, n = 10) => { for (let i = 0; i < n; i++) add(p.x + R() - .5, .6 + R(), p.z + R() - .5, (R() - .5) * 2, 1 + R() * 1.6, (R() - .5) * 2, color, .5 + R() * .5, .6 + R() * .4, -.5, 2) }

  /* 天气 */
  const FL = 260
  const flakes = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), basic(0xffffff), FL)
  flakes.frustumCulled = false; scene.add(flakes)
  const drops = Array.from({ length: FL }, () => [(R() - .5) * 22, R() * 16, R() * 30 - 17, .6 + R() * .8])
  const obj = new T.Object3D()


  // 复用街景模型，只把当前关卡装饰接到街角和屋顶。
  const props = THEMES.map(()=>new T.Group())
  const [mill,fir,sakura,shade,neon] = props
  const pink = basic(0xff70bc), cyan = basic(0x59f6ff), gold = basic(0xffd353)
  put(mill,cyl(.065,.095,1.65),0xf7e7c9,0,.82)
  const rotor = new T.Group(); mill.add(rotor); rotor.position.set(0,1.5,.1); rotor.rotation.x=-.62
  for (let j=0;j<4;j++){
    const blade = new T.Group(); rotor.add(blade); blade.rotation.z=j*PI/2
    put(blade,cone(.19,.68,3),[0xff5446,0xffbf24,0x42d5de,0xf57cb8][j],.06,.33).rotation.z=PI
  }
  put(rotor,sphere(.145),gold,0,0,.1)
  put(fir,cyl(.12,.15,.6),0x8e5637,0,.3)
  for(let j=0;j<3;j++){
    put(fir,cone(.73-j*.12,.93,8),0x078667,0,.84+j*.43)
    put(fir,cone(.56-j*.11,.73,8),0xf3faff,0,1.08+j*.43)
    put(fir,sphere(.105,7,5),j%2?pink:gold,(j%2?-.24:.23),.49+j*.43,.52-j*.11)
  }
  put(fir,cone(.2,.42,5),gold,0,2.3)
  put(sakura,cyl(.1,.16,.98),0x874546,0,.53)
  for(let j=0;j<5;j++){
    const a=j*TAU/5
    put(sakura,sphere(.48,9,7),j%2?0xff92ba:0xffbfd7,.37*cos(a),1.15+.11*sin(a),.37*sin(a))
  }
  put(sakura,sphere(.54,10,7),0xffdae6,0,1.52)
  put(shade,cyl(.05,.06,1.4),0xfff6dd,0,.72)
  for(let j=0;j<8;j++){
    const wedge=new T.CylinderGeometry(.01,.85,.45,3,1,true,j*PI/4,PI/4)
    put(shade,wedge,j%2?0xff5240:0xfff7dd,0,1.49)
  }
  put(shade,sphere(.11),0xffce46,0,1.74)
  put(neon,cyl(.085,.16,1.86),0x353265,0,.94)
  for(let j=0;j<3;j++){
    put(neon,new T.TorusGeometry(.38+j*.08,.055,5,20),j===1?pink:cyan,0,.89+j*.35).rotation.x=PI/2
  }
  put(neon,cone(.26,.58,4),pink,0,2.04)
  const decorations = [], spinners = []
  for(const block of blocks){
    const {b,tree,hh} = block
    if(Math.abs(b.position.x)>6 || Math.abs(b.position.z)>13) continue
    if(tree && Math.abs(b.position.z)<5) continue
    if(!tree && ![-4.7,9.8].includes(b.position.z)) continue
    if(!tree) b.children[b.children.length-1].visible=false
    const holder = new T.Group(); b.add(holder)
    if(!tree) {holder.position.y=hh+.25;holder.scale.setScalar(.89)}
    decorations.push({holder,tree,base:b.children.slice(0,-1)})
  }
  function dress(i){
    spinners.length=0
    for(const {holder,tree,base} of decorations){
      holder.clear()
      if(tree) for(const part of base)part.visible=false
      const model=props[i].clone()
      holder.add(model)
      if(i===0)spinners.push(model.children[1])
    }
  }
  let theme = THEMES[0]
  const winC = new T.Color(), white_ = new T.Color(0xffffff)
  function setTheme(i) {
    theme = THEMES[i]; dress(i)
    scene.background.setHex(theme.sky); scene.fog.color.setHex(theme.sky)
    groundM.color.setHex(theme.ground); roadM.color.setHex(theme.road); walkM.color.setHex(theme.walk); leafM.color.setHex(theme.leaf)
    winC.setHex(theme.window)
    for (const b of blocks) if (b.material) { b.material.color.setHex(theme.blocks[b.i % theme.blocks.length]); b.roof.color.copy(b.material.color).lerp(white_, theme.snow ? .85 : .3) }
    sun.intensity = theme.sun; hemi.intensity = theme.hemi
    for (const g of glows) g.visible = !!theme.night
    flakes.visible = !!(theme.snow || theme.rain || theme.petal)
    flakes.material.color.setHex(theme.petal ? 0xff9ac0 : theme.rain ? 0x8ac8ff : 0xffffff)
  }
  setTheme(0)

  return {
    setTheme, take, free, ducks, conductor, confetti, puff, add, uni,
    light(dir) { lights[dir].t = .5 },
    clear() { life.fill(0) },
    // hype 0..1：越顺街上越热闹
    update(dt, t, beat, hype) {
      const pulse = Math.exp(-((beat % 1 + 1) % 1) * 4.5), party = Math.max(0, hype - .45) * 1.8
      for (const b of blocks) b.b.scale.y = (b.tree ? b.b.scale.x : 1) * (1 + pulse * party * (b.tree ? .2 : .08) * (b.i % 2 ? 1 : .6))
      for(const rotor of spinners) rotor.rotation.z += dt*(1.5+pulse*hype*3)
      cyan.color.setHex(0x59f6ff).multiplyScalar(.6+pulse*.65)
      pink.color.setHex(0xff70bc).multiplyScalar(.75+pulse*.5)
      windowM.color.copy(winC).multiplyScalar(.75 + pulse * .45 * hype)
      lampM.color.setHex(0xffd040).multiplyScalar(.5 + pulse * .5)
      for (const p of peds) {
        const k = (Math.floor(beat) + p.ph) % 2 ? 1 : -1
        p.body.position.y = Math.abs(sin(beat * PI)) * .42 * party * p.k
        p.body.rotation.z = sin(beat * PI) * .2 * party
        p.arms.forEach((a, i) => a.rotation.z = (i ? 1 : -1) * (.3 + party * (2 + k * (i ? .5 : -.5))))
      }
      for (const l of Object.values(lights)) { l.t -= dt; l.lamp.color.setHex(l.t > 0 ? 0x40ff80 : 0xff3b4a) }
      // 指挥员
      poseT -= dt; spinT -= dt
      const active = poseT > 0 ? pose : null
      const want = active === 'u' ? PI : active === 'r' ? PI / 2 : active === 'l' ? -PI / 2 : 0
      yaw += Math.atan2(sin(want - yaw), cos(want - yaw)) * Math.min(1, dt * 22)
      man.rotation.y = yaw + (spinT > 0 ? (1 - spinT / .6) * TAU : 0)
      man.position.y = .26 + Math.abs(sin(beat * PI)) * (.07 + party * .14)
      man.rotation.z = active ? 0 : sin(beat * PI) * .06
      const [left, right] = arms
      if (active === 'w') { left.rotation.set(-2.5, 0, -.5); right.rotation.set(-2.5, 0, .5) }
      else if (active) { right.rotation.set(-1.75, 0, .1); left.rotation.set(0, 0, -.5) }
      else { left.rotation.set(sin(beat * PI) * .5, 0, -.5 - pulse * .6); right.rotation.set(-sin(beat * PI) * .5, 0, .5 + pulse * .6) }
      face.rotation.z = sin(beat * PI * .5) * .12
      for (let i = 0; i < N; i++) {
        if (age[i] >= life[i]) { size[i] = 0; continue }
        age[i] += dt
        const a = i * 3, k = Math.exp(-drag[i] * dt)
        vel[a] *= k; vel[a + 2] *= k; vel[a + 1] = vel[a + 1] * k - grav[i] * dt
        pos[a] += vel[a] * dt; pos[a + 1] = Math.max(.05, pos[a + 1] + vel[a + 1] * dt); pos[a + 2] += vel[a + 2] * dt
        size[i] = s0[i] * (1 - (age[i] / life[i]) ** 3)
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.size.needsUpdate = true
      if (flakes.visible) {
        const fall = theme.rain ? 16 : theme.petal ? 1.3 : 2.2
        drops.forEach((s, i) => {
          obj.position.set(s[0] + (theme.rain ? 0 : sin(t * .9 + i) * .8), 14 - ((t * fall * s[3] + s[1]) % 14), s[2])
          if (theme.rain) obj.scale.set(.025, .55 * s[3], .025); else if (theme.petal) obj.scale.set(.16, .03, .12).multiplyScalar(s[3]); else obj.scale.setScalar(.09 * s[3])
          obj.rotation.set(theme.petal ? t * 2 + i : 0, theme.petal ? t + i : 0, 0); obj.updateMatrix(); flakes.setMatrixAt(i, obj.matrix)
        })
        flakes.instanceMatrix.needsUpdate = true
      }
    },
  }
}

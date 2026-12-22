// 客厅场景：老动画片的画法——三段色块、深棕描边、手绘纹理、软阴影
import * as T from './vendor/three.module.js'

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, R = Math.random
let seed = 23
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

export const FLOOR = -1.6, LANE = 2.2, SPOT = -.3
const CAT = .84, OWNER_X = 3
export const laneX = side => side === 'l' ? -LANE : LANE

export const THEMES = [
  { wall: '#ffd59e', wall2: '#ffc27c', dado: 0xc9774a, motif: 'paw', floor: '#b9774c', table: '#e8a35c', rug: '#e2604e', rug2: '#ffe7c2', sky: ['#7cc8ff', '#d8f2ff'], curtain: 0xe8604a, hemi: 1.75, sun: 1.7 },
  { wall: '#8f2b3c', wall2: '#a23a46', dado: 0x2f6a4a, motif: 'snow', floor: '#7a4a38', table: '#c9764a', rug: '#2f8a5a', rug2: '#ffe7c2', sky: ['#141c4a', '#3a4a8a'], curtain: 0x2f8a5a, hemi: 1.5, sun: 1.25, xmas: true },
  { wall: '#bfe6cc', wall2: '#a8d9b8', dado: 0xf0e2c0, motif: 'leaf', floor: '#d5aa78', table: '#f6dcae', rug: '#5fb0e0', rug2: '#fff6e4', sky: ['#ffb98a', '#ffe6b0'], curtain: 0xffd060, hemi: 1.75, sun: 1.75, plants: true },
  { wall: '#3a447e', wall2: '#465293', dado: 0x2a3060, motif: 'star', floor: '#4c4a6c', table: '#9a78bc', rug: '#2fb4b4', rug2: '#d8f4ee', sky: ['#070c28', '#27306a'], curtain: 0x8a5ab0, hemi: 1.35, sun: .95, night: true },
  { wall: '#6a4030', wall2: '#7a4c38', dado: 0x40241a, motif: 'diamond', floor: '#6a3e2c', table: '#a05a38', rug: '#9a2a50', rug2: '#ffd9a0', sky: ['#ff6a50', '#ffc070'], curtain: 0x9a2a50, hemi: 1.55, sun: 1.45, books: true },
]

/* kind: [碎吗, 碎片颜色, 声音] */
export const ITEMS = {
  mug: [1, 0x4aa8ff, 'china'], glass: [1, 0xbfe8ff, 'glass'], pot: [1, 0xd8763a, 'china'], phone: [1, 0x30344a, 'glass'], plate: [1, 0xfff4e0, 'china'],
  clock: [0, 0xff5a5a, 'tin'], remote: [0, 0x4a506a, 'wood'], yarn: [0, 0xff7ab0, 'boing'], book: [0, 0x4ac080, 'wood'], apple: [0, 0xff4040, 'boing'], cake: [1, 0xfff0d0, 'splat'], gift: [0, 0xe0404a, 'wood'],
  vase: [1, 0x3a6ad0, 'glass'], bowl: [1, 0x8fe0ff, 'glass'], cactus: [0, 0x3aa860, 'wood'],
}

export function createWorld(scene) {
  /* ---------- 画笔 ---------- */
  const ramp = new T.DataTexture(new Uint8Array([140, 140, 140, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1)
  ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true
  const own = (color, extra) => new T.MeshToonMaterial({ color, gradientMap: ramp, ...extra })
  const M = new Map()
  const mat = color => M.get(color) || M.set(color, own(color)).get(color)
  const basic = color => new T.MeshBasicMaterial({ color })
  const inks = new Map()
  const inkMat = t => inks.get(t) || inks.set(t, new T.ShaderMaterial({
    uniforms: { t: { value: t } }, side: T.BackSide,
    vertexShader: 'uniform float t; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz += normalize(normalMatrix * normal) * t; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(.23, .11, .07, 1.); }',
  })).get(t)
  // 给一组模型勾边、投影
  function ink(root, t = .032, shadows = true) {
    const list = []
    root.traverse(o => { if (o.isMesh && !o.userData.ink) list.push(o) })
    for (const o of list) {
      const g = o.geometry, s = o.scale
      if (!g.boundingSphere) g.computeBoundingSphere()
      const big = g.boundingSphere.radius * Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z))
      if (o.material.transparent || big < .13 || o.userData.noInk) continue
      if (shadows) o.castShadow = true
      const e = new T.Mesh(g, inkMat(t)); e.userData.ink = true; o.add(e)
    }
    return root
  }

  const G = new Map()
  const cache = (key, make) => G.get(key) || G.set(key, make()).get(key)
  const sphere = (r, a = 20, b = 16) => cache(`s${r},${a}`, () => new T.SphereGeometry(r, a, b))
  const cyl = (a, b, h, n = 20, open = false) => cache(`c${a},${b},${h},${n},${open}`, () => new T.CylinderGeometry(a, b, h, n, 1, open))
  const cone = (r, h, n = 16) => cache(`k${r},${h},${n}`, () => new T.ConeGeometry(r, h, n))
  const torus = (r, t, arc = TAU) => cache(`t${r},${t},${arc}`, () => new T.TorusGeometry(r, t, 8, 28, arc))
  const capsule = (r, h) => cache(`p${r},${h}`, () => new T.CapsuleGeometry(r, h, 5, 14))
  // 圆角方块（描边不会在棱上断开）
  const rbox = (w, h, d, r = Math.min(w, h, d) * .28) => cache(`r${w},${h},${d},${r}`, () => {
    const g = new T.BoxGeometry(2, 2, 2, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0]
    for (let i = 0; i < p.count; i++) {
      for (let k = 0; k < 3; k++) {
        const x = p.array[i * 3 + k], a = Math.abs(x)
        v[k] = Math.sign(x) * (a > .9 ? half[k] : a > .4 ? half[k] - r * .45 : half[k] - r)
        c[k] = clamp(v[k], r - half[k], half[k] - r)
      }
      const l = Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]) || 1
      for (let k = 0; k < 3; k++) { n.array[i * 3 + k] = (v[k] - c[k]) / l; p.array[i * 3 + k] = c[k] + (v[k] - c[k]) / l * r }
    }
    return g
  })
  const put = (parent, geo, material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, typeof material === 'number' ? mat(material) : material); o.position.set(x, y, z); parent.add(o); return o }
  const slab = (parent, material, w, h, d, x, y, z, r) => put(parent, rbox(w, h, d, r), material, x, y, z)
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g }

  /* 手绘纹理 */
  function canvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4
    return t
  }
  const tiled = (t, x, y) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(x, y); return t }
  const speckle = (c, w, h, n) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#ffffff14' : '#00000012'; c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 2, 2) } }
  const wallTex = th => canvas(256, 256, (c, w, h) => {
    c.fillStyle = th.wall; c.fillRect(0, 0, w, h)
    c.fillStyle = th.wall2; c.fillRect(0, 0, 64, h); c.fillRect(128, 0, 64, h)
    c.fillStyle = '#ffffff30'; c.strokeStyle = '#ffffff40'; c.lineWidth = 4; c.lineCap = 'round'
    for (const [x, y] of [[32, 56], [160, 56], [96, 184], [224, 184]]) {
      c.beginPath()
      if (th.motif === 'paw') { c.ellipse(x, y + 7, 11, 9, 0, 0, TAU); for (const [dx, dy] of [[-13, -7], [-4, -14], [6, -14], [14, -6]]) { c.moveTo(x + dx + 5, y + dy); c.arc(x + dx, y + dy, 5, 0, TAU) } c.fill() }
      if (th.motif === 'star' || th.motif === 'diamond') { const n = th.motif === 'star' ? 10 : 4; for (let i = 0; i < n; i++) { const a = i / n * TAU - PI / 2, r = i % 2 && n === 10 ? 7 : 16; c.lineTo(x + cos(a) * r, y + sin(a) * r) } c.fill() }
      if (th.motif === 'snow') { for (let i = 0; i < 3; i++) { const a = i / 3 * PI; c.moveTo(x - cos(a) * 15, y - sin(a) * 15); c.lineTo(x + cos(a) * 15, y + sin(a) * 15) } c.stroke() }
      if (th.motif === 'leaf') { c.moveTo(x - 14, y + 14); c.quadraticCurveTo(x - 16, y - 14, x + 16, y - 16); c.quadraticCurveTo(x + 12, y + 14, x - 14, y + 14); c.fill() }
    }
    speckle(c, w, h, 500)
  })
  const woodTex = (color, planks, grain) => canvas(256, 256, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h)
    const pw = w / planks
    for (let i = 0; i < planks; i++) {
      c.fillStyle = i % 2 ? '#ffffff16' : '#00000010'; c.fillRect(i * pw, 0, pw, h)
      c.strokeStyle = '#5a2a1430'; c.lineWidth = 2
      for (let k = 0; k < grain; k++) {
        const x = i * pw + 6 + rnd() * (pw - 12), y = rnd() * h, len = 40 + rnd() * 110, bend = (rnd() - .5) * 14
        for (const o of [0, -h]) { c.beginPath(); c.moveTo(x, y + o); c.quadraticCurveTo(x + bend, y + o + len / 2, x, y + o + len); c.stroke() }
      }
      c.fillStyle = '#4a200c55'; c.fillRect(i * pw, 0, 2.5, h)
      c.fillRect(i * pw, (i * 97 + 40) % h, pw, 2.5)
    }
    speckle(c, w, h, 300)
  })
  const rugTex = th => canvas(512, 280, (c, w, h) => {
    c.fillStyle = th.rug; c.fillRect(0, 0, w, h)
    c.strokeStyle = th.rug2; c.lineWidth = 14; c.strokeRect(20, 20, w - 40, h - 40)
    c.lineWidth = 4; c.strokeRect(42, 42, w - 84, h - 84)
    c.fillStyle = th.rug2
    for (let x = 90; x < w - 70; x += 66) for (const y of [90, 190]) { c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 20, y); c.lineTo(x, y + 24); c.lineTo(x - 20, y); c.fill() }
    for (let x = 30; x < w - 20; x += 22) { c.fillRect(x, 0, 5, 12); c.fillRect(x, h - 12, 5, 12) }
    speckle(c, w, h, 900)
  })
  const matTex = (base, edge) => canvas(96, 512, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h)
    c.fillStyle = '#ffffff55'; for (let y = 0; y < h; y += 48) c.fillRect(0, y, w, 24)
    c.strokeStyle = edge; c.lineWidth = 5; c.setLineDash([14, 10]); c.strokeRect(9, 9, w - 18, h - 18)
    speckle(c, w, h, 250)
  })
  const skyTex = th => canvas(256, 208, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h)
    if (th.night || th.xmas) {
      c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect(rnd() * w, rnd() * h * .8, 2, 2)
      c.fillStyle = '#fff2b8'; c.beginPath(); c.arc(66, 62, 28, 0, TAU); c.fill(); c.fillStyle = th.sky[0]; c.beginPath(); c.arc(80, 54, 24, 0, TAU); c.fill()
      if (th.xmas) { c.fillStyle = '#eef6ff'; for (const [x, r] of [[30, 60], [130, 80], [230, 66]]) { c.beginPath(); c.arc(x, h + 26, r, 0, TAU); c.fill() } }
    } else {
      c.fillStyle = '#ffffffe0'; for (const [x, y] of [[60, 56], [184, 96]]) { c.beginPath(); for (const [dx, dy, r] of [[-26, 8, 18], [0, -2, 26], [28, 8, 20]]) { c.moveTo(x + dx + r, y + dy); c.arc(x + dx, y + dy, r, 0, TAU) } c.fill() }
      c.fillStyle = '#5aa86a'; for (const [x, r] of [[40, 56], [150, 74], [250, 50]]) { c.beginPath(); c.arc(x, h + 22, r, 0, TAU); c.fill() }
    }
  })
  const glowTex = canvas(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#ffffff80'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) })
  const starTex = canvas(64, 64, c => { c.fillStyle = '#fff'; c.strokeStyle = '#3a1c10'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, r = i % 2 ? 13 : 29; c.lineTo(32 + cos(a) * r, 32 + sin(a) * r) } c.closePath(); c.fill(); c.stroke() })

  /* ---------- 光 ---------- */
  scene.background = new T.Color(0xffd59e)
  const hemi = new T.HemisphereLight(0xffffff, 0x9a7080, 1.75), sun = new T.DirectionalLight(0xfff0d8, 1.7)
  sun.position.set(-5, 13, 7); sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 10, bottom: -10, near: 2, far: 36 }); sun.shadow.camera.updateProjectionMatrix()
  scene.add(hemi, sun)

  /* ---------- 房间 ---------- */
  const textures = THEMES.map(() => null)
  const wallM = own(0xffffff), floorM = own(0xffffff), tableM = own(0xffffff), rugM = own(0xffffff), skyM = basic(0xffffff), dadoM = own(0xc9774a), curtainM = own(0xe8604a), edgeM = own(0xc9854a)
  const flat = new T.PlaneGeometry(1, 1).rotateX(-PI / 2)
  const plane = (parent, material, w, d, x, y, z) => { const o = put(parent, flat, material, x, y, z); o.scale.set(w, 1, d); o.receiveShadow = true; return o }
  const wall = put(scene, new T.PlaneGeometry(40, 24), wallM, 0, 6, -11.95)
  wall.receiveShadow = true
  // 墙裙
  slab(scene, dadoM, 40, 3.4, .3, 0, .1, -11.85, .05)
  slab(scene, mat(0xfff0d8), 40, .2, .42, 0, 1.85, -11.82, .08)
  for (let x = -14; x <= 14; x += 2.8) slab(scene, edgeM, 2.1, 1.9, .2, x, .1, -11.66, .09)
  plane(scene, floorM, 40, 30, 0, FLOOR, 0)
  plane(scene, rugM, 8.8, 4.8, 0, FLOOR + .03, 1)
  // 窗户和窗帘
  const win = group(scene, -3.3, 3.5, -11.6)
  slab(win, mat(0xfff8ea), 3.7, 3.1, .2, 0, 0, 0)
  put(win, new T.PlaneGeometry(3.25, 2.65), skyM, 0, 0, .12)
  slab(win, mat(0xfff8ea), .14, 2.65, .12, 0, 0, .14); slab(win, mat(0xfff8ea), 3.25, .14, .12, 0, 0, .14)
  slab(win, mat(0xfff8ea), 4.1, .24, .5, 0, -1.65, .1)
  put(win, cyl(.07, .07, 5, 8), 0x8a5a3a, 0, 1.75, .25).rotation.z = PI / 2
  const curtains = [-1, 1].map(s => { const c = group(win, s * 2, 1.7, .22); for (let i = 0; i < 3; i++) put(c, capsule(.2, 2.9 - i * .2), curtainM, s * (i - 1) * .24, -1.65 + i * .06, i % 2 * .06); return c })
  ink(win, .05, false)
  const pictures = group(scene, .2, 3.8, -11.7)
  const frames = [[0, 0, 1.6, 1.2, 0x7ac0e8], [1.7, -.6, 1, 1.3, 0xffb0c4]].map(([x, y, w, h, c], i) => {
    const f = group(pictures, x, y, 0)
    slab(f, mat(0x8a5a3a), w + .24, h + .24, .12, 0, 0, 0); slab(f, mat(c), w, h, .1, 0, 0, .06)
    if (i) { put(f, sphere(.26), 0xfbf7f0, 0, -.1, .1).scale.z = .25; for (const s of [-1, 1]) put(f, cone(.12, .22, 4), 0xfbf7f0, s * .18, .16, .12).scale.z = .3 }
    else { put(f, sphere(.22), 0xffe070, .4, .2, .1).scale.z = .3; put(f, sphere(.6), 0x5aa86a, -.3, -.55, .08).scale.set(1.2, .7, .15) }
    return f
  })
  ink(pictures, .045, false)

  const deco = { xmas: group(scene), plants: group(scene), books: group(scene), night: group(scene) }
  const bouncy = [] // 跟着拍子一弹一弹的摆设
  {
    const tree = group(deco.xmas, -4.2, FLOOR, -7.5); bouncy.push(tree)
    for (const [y, r, h] of [[1.3, 1.7, 2], [2.5, 1.35, 1.7], [3.55, 1, 1.45]]) put(tree, cone(r, h, 20), 0x2a8a5a, 0, y, 0)
    put(tree, cyl(.22, .28, .5), 0x8a5a3a, 0, .2, 0)
    const star = put(tree, sphere(.26, 5, 3), basic(0xffe060), 0, 4.5, 0); star.userData.noInk = true
    for (let i = 0; i < 16; i++) { const a = rnd() * PI, y = .8 + rnd() * 2.8, r = 1.62 * (1 - (y - .3) / 4.1); put(tree, sphere(.14, 10, 8), basic([0xff4a5a, 0xffd34a, 0x5ad8ff][i % 3]), cos(a) * r, y, sin(a) * r) }
    for (const [x, c] of [[-.9, 0xe0404a], [1.1, 0x3a8ae0]]) { const g = group(tree, x, .36, 1.3); slab(g, mat(c), .82, .72, .82, 0, 0, 0, .08); slab(g, mat(0xffe070), .16, .76, .86, 0, 0, 0, .05); for (const s of [-1, 1]) put(g, torus(.14, .06), 0xffe070, s * .13, .46, 0) }
    for (const x of [-4.4, 4.8]) {
      const pot = group(deco.plants, x, FLOOR, -6); bouncy.push(pot)
      put(pot, cyl(.62, .45, .9), 0xd8763a, 0, .45, 0); put(pot, cyl(.68, .68, .16), 0xe88a48, 0, .92, 0)
      for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, leaf = put(pot, sphere(.55), i % 2 ? 0x3aa870 : 0x54c080, cos(a) * .42, 1.6 + (i % 4) * .34, sin(a) * .25); leaf.scale.set(.5, 1.25, .28); leaf.rotation.set(sin(a) * .4, 0, -cos(a) * .7) }
    }
    const shelf = group(deco.books, -4, FLOOR, -10)
    slab(shelf, mat(0x4a2a1a), 3, 5.6, .8, 0, 2.8, 0, .1)
    for (let row = 0; row < 4; row++) { slab(shelf, mat(0x8a5a3a), 2.8, .12, .9, 0, .55 + row * 1.3, .08, .04); for (let x = -1.22; x < 1.2; x += .27) { const h = .65 + rnd() * .3; slab(shelf, mat([0xc0404a, 0x3a70c0, 0x3a9a6a, 0xd0a030][Math.floor(rnd() * 4)]), .22, h, .5, x, .62 + row * 1.3 + h / 2, .25, .05) } }
    const lamp = group(deco.night, -3.8, FLOOR, -7); bouncy.push(lamp)
    put(lamp, cyl(.5, .6, .16), 0x808aa8, 0, .08, 0); put(lamp, cyl(.07, .07, 3.4, 8), 0x808aa8, 0, 1.7, 0); put(lamp, cyl(.45, .8, .85), basic(0xffd880), 0, 3.65, 0)
    const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffc060, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })); halo.position.y = 3.5; halo.scale.setScalar(4.4); lamp.add(halo)
    for (const k in deco) ink(deco[k], .045, false)
  }

  /* ---------- 茶几 ---------- */
  const table = slab(scene, tableM, 6.3, .3, 7.1, 0, -.15, -3.15, .12)
  table.receiveShadow = true
  for (const x of [-2.75, 2.75]) for (const z of [-.05, -6.3]) slab(scene, edgeM, .3, 1.45, .3, x, -.95, z, .1)
  slab(scene, edgeM, 5.8, .34, .12, 0, -.44, .2, .05)
  ink(table, .04, false)
  const matMats = { l: own(0xffffff, { map: matTex('#ffc9b8', '#e8604a') }), r: own(0xffffff, { map: matTex('#ffe2a0', '#e8980a') }) }
  const rings = {}
  for (const s of ['l', 'r']) {
    plane(scene, matMats[s], 1.3, 6.5, laneX(s), .008, -3.1)
    const g = rings[s] = group(scene, laneX(s), .03, SPOT)
    put(g, torus(.62, .085).clone().rotateX(PI / 2), basic(s === 'l' ? 0xff6a4a : 0xffa800))
    put(g, torus(.62, .13).clone().rotateX(PI / 2), basic(0x3a1c10), 0, -.02, 0).scale.y = .2
    const dot = put(g, new T.CircleGeometry(.3, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false }), 0, .005, 0); dot.userData.noInk = true
  }

  /* ---------- 猫 ---------- */
  const SKINS = {
    orange: { fur: 0xffa445, belly: 0xfff0dc, stripe: 0xe0701a, ear: 0xffa445, paw: 0xfff0dc, eye: 0x7ad03a },
    black: { fur: 0x3c3a4c, belly: 0x5a586a, stripe: 0x3c3a4c, ear: 0x3c3a4c, paw: 0x5a586a, eye: 0xffd020 },
    cow: { fur: 0xfbf7f0, belly: 0xffffff, stripe: 0x3c3a4c, ear: 0x3c3a4c, paw: 0xffffff, eye: 0x4ab8ff, patches: [0x3c3a4c] },
    siam: { fur: 0xf2e2c8, belly: 0xfff4e4, stripe: 0xf2e2c8, ear: 0x6a4436, paw: 0x6a4436, eye: 0x3a98ff, mask: 0x9a7060 },
    calico: { fur: 0xfbf7f0, belly: 0xffffff, stripe: 0xff9a30, ear: 0xff9a30, paw: 0xffffff, eye: 0xffb820, patches: [0xff9a30, 0x4a4450] },
    queen: { fur: 0xffffff, belly: 0xfff6fa, stripe: 0xffffff, ear: 0xffffff, paw: 0xffffff, eye: 0x30c0e0, crown: true },
  }
  const cat = group(scene, 0, 0, -2.25)
  cat.scale.setScalar(CAT)
  const body = group(cat), head = group(cat, 0, 1.45, .28), tail = []
  const armM = own(0xffa445), pawM = own(0xfff0dc), padPink = mat(0xff90a8)
  const arms = ['l', 'r'].map(side => {
    const sx = side === 'l' ? -1 : 1
    const limb = put(cat, cyl(.2, .25, 1, 14), armM)
    const paw = group(cat)
    put(paw, sphere(.35), pawM).scale.set(1.08, .74, 1.12)
    for (const i of [-1, 0, 1]) put(paw, sphere(.13, 12, 10), pawM, i * .2, .05, .32)
    put(paw, sphere(.14, 10, 8), padPink, 0, -.2, .1).scale.y = .4
    ink(limb, .032); ink(paw, .03)
    // 挥爪的白色弧线
    const smear = put(scene, new T.RingGeometry(.55, .95, 24, 1, 0, PI * 1.1).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }), sx * LANE, .5, SPOT)
    smear.visible = false
    const rest = new T.Vector3(sx * .72, .22, 1.02), pos = rest.clone()
    return { side, sx, limb, paw, rest, pos, shoulder: new T.Vector3(sx * .72, .72, .25), anim: 1, hold: null, smear }
  })
  const faces = {}
  let pupils = [], bell = null
  function skin(id) {
    const c = SKINS[id] || SKINS.orange
    body.clear(); head.clear(); armM.color.setHex(c.fur); pawM.color.setHex(c.paw)
    put(body, sphere(1, 26, 20), c.fur, 0, .2, -.1).scale.set(1.14, 1.14, .9)
    put(body, sphere(.75), c.belly, 0, .12, .36).scale.set(.98, 1.12, .74)
    c.patches?.forEach((p, i) => put(body, sphere(.45), p, i ? .72 : -.7, .55 - i * .3, .28 - i * .1).scale.set(.9, 1, .9))
    for (const s of [-1, 1]) put(body, sphere(.5), c.fur, s * .82, -.28, .2).scale.set(.85, .7, 1)
    // 项圈和铃铛
    put(body, torus(.7, .085).clone().rotateX(PI / 2), 0xe0404a, 0, .93, .22).scale.z = .82
    bell = group(body, 0, .9, .82)
    put(bell, sphere(.17), 0xffd23a, 0, -.1, 0)
    slab(bell, mat(0x6a4a10), .2, .04, .06, 0, -.13, .15, .015)
    put(head, sphere(.92, 30, 24), c.fur).scale.set(1.14, .98, .95)
    for (const s of [-1, 1]) for (const [y, a, l] of [[-.12, 1.35, .46], [-.34, 1.75, .4]]) put(head, cone(.22, l, 8), c.fur, s * .95, y, .12).rotation.z = -s * a
    if (c.mask) put(head, sphere(.52), c.mask, 0, -.1, .52).scale.set(1.1, .9, .8)
    c.patches?.forEach((p, i) => put(head, sphere(.42), p, i ? .55 : -.5, .46, .4).scale.set(1, .9, .8))
    for (const s of [-1, 1]) {
      put(head, cone(.42, .74, 16), c.ear, s * .62, .8, 0).rotation.z = -s * .36
      put(head, cone(.24, .46, 16), 0xff9ab0, s * .6, .78, .18).rotation.z = -s * .36
      for (const [y, a] of [[-.2, .1], [-.34, -.08]]) slab(head, basic(0xfff8f0), .74, .022, .022, s * .98, y, .66, .008).rotation.z = s * a
    }
    for (const x of [-.22, 0, .22]) slab(head, mat(c.stripe), .1, .36 - Math.abs(x) * .4, .08, x, .68, .66, .035).rotation.x = -.7
    for (const s of [-1, 1]) put(head, sphere(.26), c.mask ? 0xe0c4ac : c.belly, s * .2, -.3, .74).scale.set(1.12, .86, .8)
    put(head, sphere(.11), 0xff5a80, 0, -.16, .97).scale.set(1.35, .85, .8)
    // 表情
    for (const name of ['normal', 'innocent', 'shock', 'ouch', 'smug']) faces[name] = group(head)
    const mouth = (g, x) => put(g, torus(.11, .028, PI), 0x5a2a22, x, -.35, .945).rotation.z = PI
    for (const g of [faces.normal, faces.innocent]) { mouth(g, -.105); mouth(g, .105) }
    // 得意时咧嘴笑
    put(faces.smug, new T.CircleGeometry(.23, 24, PI, PI), basic(0x6a1c22), 0, -.33, .99)
    put(faces.smug, sphere(.1), basic(0xff7a8a), 0, -.49, .97).scale.set(1.2, .65, .3)
    slab(faces.smug, basic(0x5a2a22), .48, .035, .03, 0, -.325, .995, .01)
    for (const s of [-1, 1]) put(faces.smug, cone(.035, .09, 8), basic(0xffffff), s * .13, -.375, .995).rotation.z = PI
    put(faces.shock, sphere(.13), basic(0x6a1c22), 0, -.44, .9).scale.set(.9, 1.3, .5)
    put(faces.ouch, sphere(.14), basic(0x6a1c22), 0, -.43, .9).scale.set(1.5, .7, .5)
    pupils = []
    for (const s of [-1, 1]) {
      for (const g of [faces.normal, faces.smug]) {
        const eye = group(g, s * .39, .1, .76)
        put(eye, sphere(.29), basic(0xffffff)).scale.z = .5
        const p = group(eye, -s * .03, -.01, .1); pupils.push(p)
        put(p, sphere(.19), basic(c.eye)).scale.set(.95, 1.05, .45)
        put(p, sphere(.12), basic(0x14121a), 0, 0, .05).scale.set(.82, 1.15, .45)
        put(p, sphere(.055, 10, 8), basic(0xffffff), .065, .08, .12)
        put(p, sphere(.028, 8, 6), basic(0xffffff), -.06, -.07, .12)
        put(eye, torus(.29, .03, PI), 0x3a1c10, 0, 0, .06)
      }
      // 半眯眼和坏眉毛
      const lid = put(faces.smug, sphere(.31), c.mask || c.fur, s * .39, .26, .8); lid.scale.set(1.05, .55, .6); lid.rotation.z = s * .22
      slab(faces.smug, mat(0x3a1c10), .58, .055, .05, s * .39, .22, .99, .02).rotation.z = s * .24
      slab(faces.normal, mat(c.stripe === c.fur ? 0x8a5030 : c.stripe), .3, .06, .06, s * .42, .49, .82, .025).rotation.z = -s * .12
      put(faces.innocent, torus(.2, .05, PI), 0x2a1a1a, s * .39, .05, .9)
      put(faces.innocent, sphere(.15), basic(0xff8aa0), s * .6, -.2, .7).scale.set(1, .55, .4)
      put(faces.shock, sphere(.31), basic(0xffffff), s * .39, .12, .74).scale.z = .5
      put(faces.shock, sphere(.075, 10, 8), basic(0x14121a), s * .39, .12, .93)
      for (const a of [.5, -.5]) slab(faces.ouch, mat(0x2a1a1a), .34, .07, .07, s * .39, .1 + a * .15, .9, .025).rotation.z = s * a
    }
    put(faces.innocent, torus(.55, .065).clone().rotateX(PI / 2), basic(0xffe060), 0, 1.35, 0)
    if (c.crown) { put(head, cyl(.3, .26, .22, 16), basic(0xffd23a), 0, 1, .05); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; put(head, cone(.08, .24, 8), basic(0xffd23a), cos(a) * .27, 1.22, sin(a) * .27 + .05) } put(head, sphere(.07), basic(0xff4a6a), 0, 1.01, .34) }
    tail.length = 0
    for (let i = 0; i < 12; i++) tail.push(put(body, sphere(.25 - i * .006), i > 9 ? c.belly : i % 3 === 2 ? c.stripe : c.fur))
    ink(body, .034); ink(head, .034)
    face('normal')
  }
  let faceT = 0, current = 'normal'
  function face(name, t = 0) { current = name; faceT = t; for (const k in faces) faces[k].visible = k === name }

  /* ---------- 小老鼠指挥（打拍子的） ---------- */
  const mouse = group(scene, 0, 0, .2), mouseBody = group(mouse, 0, .2, 0)
  mouse.scale.setScalar(.72)
  slab(mouse, mat(0xd8483a), .8, .2, .52, 0, .1, 0, .05); slab(mouse, mat(0xfff0d8), .3, .08, .02, 0, .1, .265, .008)
  const mouseHead = group(mouseBody, 0, .6, .02)
  put(mouseBody, sphere(.22), 0xc9c4da, 0, .22, 0).scale.set(1, 1.2, .9)
  put(mouseBody, sphere(.15), 0xfdf8ff, 0, .2, .11).scale.set(1, 1.2, .7)
  put(mouseHead, sphere(.21), 0xc9c4da)
  for (const s of [-1, 1]) {
    put(mouseHead, sphere(.15), 0xc9c4da, s * .2, .18, -.04).scale.z = .35
    put(mouseHead, sphere(.1), 0xff9ab0, s * .2, .18, .01).scale.z = .3
    put(mouseHead, sphere(.036, 8, 6), basic(0x14121a), s * .085, .03, .19)
    put(mouseBody, sphere(.08), 0xfdf8ff, s * .13, .02, .1)
    put(mouseBody, cone(.09, .15, 8), basic(0xe0404a), s * .075, .42, .18).rotation.z = s * PI / 2
  }
  put(mouseHead, cone(.1, .2, 12), 0xc9c4da, 0, -.04, .23).rotation.x = PI / 2
  put(mouseHead, sphere(.045, 8, 6), basic(0xff6a8a), 0, -.04, .34)
  put(mouseBody, torus(.3, .028, PI * 1.2), 0xff9ab0, .26, .2, -.14).rotation.z = -.6
  const mouseArms = [-1, 1].map(s => {
    const a = group(mouseBody, s * .2, .33, .05)
    put(a, capsule(.045, .17), 0xc9c4da, s * .09, 0, 0).rotation.z = PI / 2
    if (s > 0) { put(a, cyl(.014, .022, .48, 8), basic(0xfff8e0), .2, .2, .03).rotation.z = -.12; put(a, sphere(.04, 8, 6), basic(0xffd23a), .23, .45, .03) }
    return a
  })
  ink(mouse, .026)

  /* ---------- 铲屎官 ---------- */
  const owner = group(scene, OWNER_X, FLOOR, -8.4), person = group(owner)
  owner.scale.setScalar(1.1)
  const oh = group(person, 0, 4.05, 0), calm = group(oh), mad = group(oh)
  {
    put(person, capsule(.9, 1.6), 0x4a7ac8, 0, 2, 0)
    slab(person, mat(0xfff0d8), 1.3, 1.5, .16, 0, 1.9, -.86, .07)
    put(person, torus(.2, .05), 0xe0604a, 0, 2.15, -.96)
    for (const s of [-1, 1]) {
      put(person, capsule(.25, 1.1), 0x4a7ac8, s * 1.1, 2.2, 0).rotation.z = s * .22; put(person, sphere(.27), 0xffd5b4, s * 1.28, 1.35, 0)
      put(person, sphere(.36), 0x6a4030, s * .42, .18, -.1).scale.set(1, .55, 1.4)
    }
    put(oh, sphere(.92, 30, 24), 0xffd5b4)
    put(oh, sphere(.98, 30, 24), 0x6a3a26, 0, .14, -.2)
    put(oh, sphere(.44), 0x6a3a26, 0, .78, -.75)
    put(oh, torus(.3, .07), 0xe0604a, 0, .74, -.72).rotation.x = .9
    for (const s of [-1, 1]) {
      put(oh, torus(.25, .05), 0x2a2030, s * .34, .02, .9)
      put(oh, sphere(.14), basic(0xff9a8a), s * .55, -.24, .7).scale.set(1, .5, .3)
      put(calm, sphere(.09, 10, 8), 0x1a1420, s * .34, .02, .89)
      put(mad, sphere(.21), basic(0xffffff), s * .34, .02, .83).scale.z = .5
      put(mad, sphere(.07, 8, 6), 0x1a1420, s * .34, .02, .98)
      slab(mad, mat(0x3a2018), .46, .1, .08, s * .34, .38, .89, .035).rotation.z = s * .4
    }
    slab(oh, mat(0x2a2030), .22, .05, .05, 0, .04, .93, .02)
    put(calm, torus(.16, .038, PI), 0xa04040, 0, -.36, .87).rotation.z = PI
    put(mad, sphere(.18), basic(0x7a2030), 0, -.42, .8).scale.set(1.1, 1.25, .5)
    mad.visible = false
    ink(person, .06, false)
    person.children[0].castShadow = true
  }
  let lookK = 0, looking = false, gone = false, goneK = 0

  /* ---------- 会摔的东西（原点在底部中心） ---------- */
  function build(kind) {
    const g = new T.Group(), color = ITEMS[kind][1]
    const clear = (c, o) => own(c, { transparent: true, opacity: o, depthWrite: false })
    if (kind === 'mug') { put(g, cyl(.35, .31, .68), color, 0, .34, 0); put(g, torus(.2, .07), color, .38, .35, 0); put(g, cyl(.3, .3, .02), 0x6a3a20, 0, .69, 0); put(g, torus(.33, .035).clone().rotateX(PI / 2), 0xffffff, 0, .68, 0); for (const s of [-1, 1]) put(g, sphere(.04, 8, 6), basic(0x2a1a1a), s * .11, .42, .33); put(g, torus(.07, .018, PI), basic(0x2a1a1a), 0, .32, .34).rotation.z = PI }
    if (kind === 'glass') { put(g, cyl(.31, .23, .84), clear(color, .5), 0, .42, 0); put(g, cyl(.25, .21, .48), 0xffa030, 0, .28, 0); put(g, torus(.31, .03).clone().rotateX(PI / 2), 0xffffff, 0, .84, 0); put(g, cyl(.03, .03, .7, 6), 0xff5a7a, .08, .74, 0).rotation.z = -.3; put(g, cyl(.15, .15, .06), 0xffd040, -.28, .84, 0).rotation.x = PI / 2 }
    if (kind === 'pot') { put(g, cyl(.37, .27, .5), color, 0, .25, 0); put(g, cyl(.42, .42, .11), 0xe88a48, 0, .52, 0); for (let i = 0; i < 6; i++) put(g, sphere(.19, 12, 10), i % 2 ? 0x3aa860 : 0x58c070, (rnd() - .5) * .38, .68 + rnd() * .22, (rnd() - .5) * .3); put(g, sphere(.14, 10, 8), 0xff6aa0, .05, 1.04, .1); put(g, sphere(.05, 8, 6), 0xffe060, .05, 1.06, .23) }
    if (kind === 'phone') { slab(g, mat(color), .6, .14, 1, 0, .08, 0, .06); slab(g, basic(0x6ad0ff), .48, .02, .84, 0, .155, 0, .008); for (const [x, z, c] of [[-.12, -.2, 0xff7ab0], [.12, -.2, 0xffd34a], [-.12, .08, 0x5ae08a], [.12, .08, 0xffffff]]) slab(g, basic(c), .16, .02, .18, x, .17, z, .008) }
    if (kind === 'plate') { put(g, cyl(.58, .37, .13, 28), color, 0, .08, 0); put(g, torus(.48, .032).clone().rotateX(PI / 2), 0x4a7ac8, 0, .15, 0); put(g, sphere(.22), 0xc87a3a, 0, .24, 0).scale.set(1.55, .75, 1); put(g, cone(.14, .24, 8), 0xc87a3a, -.4, .23, 0).rotation.z = PI / 2 }
    if (kind === 'clock') { put(g, cyl(.42, .42, .28, 24), color, 0, .5, 0).rotation.x = PI / 2; put(g, cyl(.32, .32, .3, 24), 0xfff8e8, 0, .5, 0).rotation.x = PI / 2; for (const s of [-1, 1]) { put(g, sphere(.16), 0xffd23a, s * .29, .93, 0); put(g, cyl(.06, .06, .22, 8), 0x50505a, s * .25, .11, 0).rotation.z = s * .5 } slab(g, basic(0x222230), .045, .21, .02, 0, .59, .17, .008); slab(g, basic(0x222230), .17, .045, .02, .07, .5, .17, .008) }
    if (kind === 'remote') { slab(g, mat(color), .4, .2, 1.04, 0, .1, 0, .08); put(g, sphere(.09, 10, 8), 0xff4a4a, 0, .21, -.35); for (let i = 0; i < 6; i++) put(g, sphere(.058, 8, 6), 0xd8dcf0, (i % 2 ? .09 : -.09), .2, -.12 + Math.floor(i / 2) * .19) }
    if (kind === 'yarn') { put(g, sphere(.44), color, 0, .44, 0); for (let i = 0; i < 4; i++) put(g, torus(.45, .032), 0xffa8cc, 0, .44, 0).rotation.set(i * .8, i * 1.4, 0); put(g, torus(.28, .032, PI), 0xff7ab0, .5, .05, .2).rotation.x = PI / 2 }
    if (kind === 'book') { for (const [i, c] of [color, 0xffb030, 0x5a7ae0].entries()) { const b = group(g, 0, i * .21 + .11, 0); slab(b, mat(c), .86, .2, .68, 0, 0, 0, .05); slab(b, basic(0xfff8e8), .78, .12, .03, .02, 0, .335, .01); b.rotation.y = (i - 1) * .2 } }
    if (kind === 'apple') { put(g, sphere(.36), color, 0, .34, 0).scale.set(1.08, .95, 1.08); put(g, sphere(.08, 8, 6), basic(0xffb0b0), -.16, .5, .27); put(g, cyl(.035, .035, .24, 6), 0x6a4020, 0, .73, 0); put(g, sphere(.14, 10, 8), 0x4ac050, .14, .74, 0).scale.set(1.4, .35, .8) }
    if (kind === 'cake') { put(g, cyl(.5, .5, .1, 28), 0xbfd8ff, 0, .05, 0); put(g, cyl(.4, .4, .36, 28), color, 0, .28, 0); put(g, cyl(.42, .42, .11, 28), 0xff8ab0, 0, .46, 0); put(g, sphere(.14), 0xff3050, 0, .62, 0); for (let i = 0; i < 7; i++) put(g, sphere(.085, 10, 8), 0xffffff, cos(i * .9) * .3, .53, sin(i * .9) * .3); for (let i = 0; i < 8; i++) put(g, sphere(.08, 8, 6), 0xff8ab0, cos(i * .79) * .39, .4, sin(i * .79) * .39) }
    if (kind === 'gift') { slab(g, mat(color), .7, .62, .7, 0, .31, 0, .06); slab(g, mat(0xffe070), .15, .65, .73, 0, .31, 0, .03); slab(g, mat(0xffe070), .73, .65, .15, 0, .31, 0, .03); for (const s of [-1, 1]) put(g, torus(.14, .065), 0xffe070, s * .13, .72, 0) }
    if (kind === 'vase') { put(g, sphere(.58, 24, 18), color, 0, .58, 0).scale.set(1, 1.05, 1); put(g, cyl(.23, .27, .5), color, 0, 1.25, 0); put(g, torus(.27, .065).clone().rotateX(PI / 2), 0xffd23a, 0, 1.5, 0); put(g, torus(.57, .055).clone().rotateX(PI / 2), 0xffffff, 0, .62, 0); for (const s of [-1, 0, 1]) { put(g, cyl(.028, .028, .6, 6), 0x3aa860, s * .12, 1.73, 0).rotation.z = -s * .3; put(g, sphere(.18, 12, 10), s ? 0xff6a8a : 0xffd040, s * .24, 2.06, 0) } }
    if (kind === 'bowl') { put(g, sphere(.68, 24, 18), clear(color, .36), 0, .64, 0); put(g, cyl(.62, .52, .52, 24), clear(0x3ab8ff, .45), 0, .54, 0); put(g, torus(.42, .06).clone().rotateX(PI / 2), 0xffffff, 0, 1.22, 0); put(g, cyl(.4, .46, .08), 0xd8a860, 0, .05, 0); const fish = group(g, 0, .62, .1); put(fish, sphere(.18), basic(0xff8a20)).scale.set(1.4, 1, .7); put(fish, cone(.14, .22, 8), basic(0xff8a20), -.31, 0, 0).rotation.z = -PI / 2; put(fish, sphere(.04, 6, 5), basic(0x14121a), .14, .04, .13); g.userData.fish = fish; put(g, sphere(.2), 0x3aa860, -.25, .26, -.1).scale.set(.5, 1.4, .5) }
    if (kind === 'cactus') { put(g, cyl(.36, .28, .38), 0xd8763a, 0, .19, 0); put(g, cyl(.4, .4, .09), 0xe88a48, 0, .4, 0); put(g, capsule(.26, .52), color, 0, .86, 0); for (const s of [-1, 1]) put(g, capsule(.12, .22), color, s * .36, .86 + s * .08, 0).rotation.z = s * .9; for (let i = 0; i < 26; i++) { const a = rnd() * TAU, y = .6 + rnd() * .6; put(g, cone(.032, .18, 5), basic(0xfff8c0), cos(a) * .29, y, sin(a) * .29).rotation.set(sin(a) * PI / 2, 0, -cos(a) * PI / 2) } put(g, sphere(.12, 8, 6), 0xff5a90, 0, 1.4, 0); for (const s of [-1, 1]) { put(g, sphere(.05, 8, 6), basic(0x14121a), s * .1, .92, .27); slab(g, basic(0x14121a), .12, .03, .02, s * .1, 1.01, .27, .008).rotation.z = s * .4 } }
    g.scale.setScalar(kind === 'vase' || kind === 'bowl' ? 1.08 : 1.18)
    ink(g, .032)
    return g
  }
  const pool = new Map()
  function take(kind) {
    const list = pool.get(kind) || pool.set(kind, []).get(kind)
    let g = list.pop()
    if (!g) { g = build(kind); g.userData.kind = kind; g.userData.size = g.scale.x }
    g.rotation.set(0, kind === 'phone' ? .3 : 0, 0); g.scale.setScalar(g.userData.size); g.visible = true; scene.add(g)
    return g
  }
  const free = g => { scene.remove(g); pool.get(g.userData.kind).push(g) }

  /* ---------- 掉下去的和碎片 ---------- */
  const falling = [], resting = []
  const DN = 420
  const debris = new T.InstancedMesh(new T.TetrahedronGeometry(.18), own(0xffffff), DN)
  debris.frustumCulled = false; scene.add(debris)
  const D = Array.from({ length: DN }, () => ({ p: new T.Vector3(0, -50, 0), v: new T.Vector3(), r: new T.Euler(), s: 0, live: false }))
  let dHead = 0, dirty = true
  const obj = new T.Object3D(), tc = new T.Color()
  for (let i = 0; i < DN; i++) { obj.position.set(0, -50, 0); obj.updateMatrix(); debris.setMatrixAt(i, obj.matrix); debris.setColorAt(i, tc.set(0xffffff)) }
  function shard(x, y, z, color, speed = 1, size = 1) {
    const i = dHead; dHead = (dHead + 1) % DN
    const d = D[i]; d.p.set(x, y, z); d.v.set((R() - .5) * 6 * speed, 1 + R() * 4 * speed, (R() - .5) * 4 * speed); d.r.set(R() * 6, R() * 6, R() * 6); d.s = size * (.5 + R()); d.live = true
    debris.setColorAt(i, tc.setHex(color)); debris.instanceColor.needsUpdate = true
  }
  const crumbs = (x, y, z, color, n = 14, speed = 1) => { for (let i = 0; i < n; i++) shard(x, y, z, i % 4 ? color : 0xffffff, speed) }
  // 把东西拍飞，正好 T 秒后落地（落在拍点上）
  function knock(g, side, power, T_, land) {
    const s = side === 'l' ? -1 : 1, drop = FLOOR + .2 - g.position.y
    falling.push({ g, v: new T.Vector3(s * (.55 + R() * .45) * power / T_, (drop + 7 * T_ * T_) / T_, (1 + R()) * .8 / T_), w: new T.Vector3((R() - .5) * 8, (R() - .5) * 6, -s * (5 + R() * 4)), land, bounced: false })
  }
  function clear() {
    for (const f of falling) free(f.g); for (const g of resting) free(g)
    falling.length = resting.length = 0
    for (let i = 0; i < DN; i++) { D[i].live = false; D[i].p.y = -50; D[i].s = 0 }
    dirty = true
  }

  /* ---------- 星星特效 ---------- */
  const sparks = Array.from({ length: 70 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return { s, v: new T.Vector3(), t: 0 } })
  let sHead = 0
  function burst(x, y, z, color, n = 12) {
    for (let i = 0; i < n; i++) {
      const k = sparks[sHead]; sHead = (sHead + 1) % sparks.length
      const a = i / n * TAU + R()
      k.s.position.set(x, y, z); k.v.set(cos(a) * (3 + R() * 2), sin(a) * (3 + R() * 2), 1); k.t = .42; k.s.material.color.setHex(i % 3 ? color : 0xffffff); k.s.material.rotation = R() * 6; k.s.visible = true
    }
  }

  let theme = THEMES[0]
  function setTheme(i) {
    theme = THEMES[i]
    const tx = textures[i] ||= {
      wall: tiled(wallTex(theme), 8, 4.8), floor: tiled(woodTex(theme.floor, 4, 9), 7, 6), table: woodTex(theme.table, 5, 10), rug: rugTex(theme), sky: skyTex(theme),
    }
    wallM.map = tx.wall; floorM.map = tx.floor; tableM.map = tx.table; rugM.map = tx.rug; skyM.map = tx.sky
    for (const m of [wallM, floorM, tableM, rugM, skyM]) m.needsUpdate = true
    scene.background.set(theme.wall); dadoM.color.setHex(theme.dado); edgeM.color.setHex(theme.dado); curtainM.color.setHex(theme.curtain)
    for (const k in deco) deco[k].visible = !!theme[k]
    pictures.visible = !theme.xmas
    hemi.intensity = theme.hemi; sun.intensity = theme.sun
  }
  setTheme(0); skin('orange')

  const UP = new T.Vector3(0, 1, 0), dirV = new T.Vector3()
  const restX = new T.Vector3()
  let gazeK = 0
  return {
    setTheme, skin, face, take, free, knock, crumbs, burst, clear,
    swat(side) { arms[side === 'l' ? 0 : 1].anim = 0 },
    // 按住大件：爪子跟着它推；传 null 松开
    push(side, pos) { arms[side === 'l' ? 0 : 1].hold = pos },
    look(on) { looking = on },
    angry(on) { mad.visible = on; calm.visible = !on },
    leave(on) { gone = on },
    update(dt, t, beat, party, gaze = 0) {
      const frac = (beat % 1 + 1) % 1, pulse = Math.exp(-frac * 5), bob = Math.abs(sin(beat * PI))
      // 猫跟着拍子点头、左右晃
      if (faceT > 0) { faceT -= dt; if (faceT <= 0) face('normal') }
      const still = current === 'innocent' || looking
      cat.position.x = still ? 0 : sin(beat * PI) * .07 * party
      head.position.y = 1.45 - pulse * .1 + (current === 'shock' ? .12 : 0)
      head.rotation.z = current === 'innocent' ? sin(t * 3) * .04 + .18 : sin(beat * PI) * .11 * (.4 + party)
      head.scale.set(1 + pulse * .02, 1 - pulse * .025, 1)
      body.scale.set(1 + pulse * .035, 1 - pulse * .045, 1)
      bell.rotation.z = sin(beat * PI) * .5 * (still ? .2 : 1)
      gazeK += (gaze - gazeK) * Math.min(1, dt * 12)
      pupils.forEach(p => p.position.x = gazeK * .07)
      tail.forEach((s, i) => { const k = i / 11, sway = sin(beat * PI + k * 2.6) * k * (current === 'innocent' ? .12 : .55); s.position.set(.9 + k * .7 + sway, -.1 + k * k * 1.75, -.3 - sin(k * PI) * .3) })
      for (const a of arms) {
        const P1 = restX.set(a.sx * LANE / CAT, .42 / CAT, (SPOT - cat.position.z) / CAT)
        a.anim += dt
        if (a.hold) a.pos.set((a.hold.x - a.sx * .35) / CAT, (a.hold.y + .45) / CAT, (a.hold.z - cat.position.z + .15) / CAT)
        else if (a.anim < .05) a.pos.lerpVectors(a.rest, P1, a.anim / .05)
        else if (a.anim < .13) a.pos.set(a.sx * (LANE / CAT + (a.anim - .05) / .08 * .65), .42 + (a.anim - .05) * 2, P1.z + (a.anim - .05) * 4)
        else if (a.anim < .32) a.pos.lerp(a.rest, Math.min(1, dt * 16))
        else a.pos.copy(a.rest).setY(a.rest.y + (still ? 0 : bob * .08 * party))
        a.paw.position.copy(a.pos)
        a.paw.rotation.z = a.anim < .2 ? -a.sx * .5 : 0
        a.paw.scale.setScalar(a.anim < .13 ? 1.22 : 1)
        dirV.subVectors(a.pos, a.shoulder)
        const len = dirV.length()
        a.limb.position.copy(a.shoulder).addScaledVector(dirV, .5)
        a.limb.quaternion.setFromUnitVectors(UP, dirV.normalize())
        a.limb.scale.set(1, Math.max(.1, len), 1)
        const k = a.anim / .2
        a.smear.visible = k < 1
        if (k < 1) { a.smear.material.opacity = .85 * (1 - k); a.smear.rotation.y = a.sx * (-1.2 + k * 2.4); a.smear.scale.setScalar(.8 + k * .5) }
      }
      // 桌上的圈跟着拍子一胀
      for (const s in rings) rings[s].scale.setScalar(1 + pulse * .09)
      // 小老鼠打拍子；主人回头时吓得缩住
      const freeze = looking ? 1 : 0
      mouseArms[1].rotation.z = freeze ? -1.1 : .75 - pulse * 1.35
      mouseArms[0].rotation.z = freeze ? 1.1 : -.3 - sin(beat * PI) * .5
      mouseBody.position.y = .2 + (freeze ? 0 : bob * (.07 + party * .07))
      mouseBody.scale.set(1 + pulse * .08, freeze ? .82 : 1 - pulse * .1, 1)
      mouseBody.position.x = freeze ? sin(t * 60) * .012 : 0
      mouseHead.rotation.z = freeze ? 0 : sin(beat * PI * .5) * .3
      // 屋里的摆设一起打拍子
      for (const o of bouncy) o.scale.set(1 - pulse * .012, 1 + pulse * .03, 1)
      frames.forEach((f, i) => f.rotation.z = sin(beat * PI * .5 + i * 2) * .06)
      curtains.forEach((c, i) => c.rotation.z = (i ? 1 : -1) * sin(beat * PI) * .025)
      // 铲屎官回头
      lookK += ((looking ? 1 : 0) - lookK) * Math.min(1, dt * (looking ? 14 : 8))
      person.rotation.y = PI * (1 - lookK)
      person.position.y = bob * .14 * (1 - lookK)
      person.scale.set(1 + pulse * .02 * (1 - lookK), 1 - pulse * .025 * (1 - lookK), 1)
      oh.rotation.z = sin(beat * PI * .5) * .13 * (1 - lookK)
      goneK += ((gone ? 1 : 0) - goneK) * Math.min(1, dt * 4)
      owner.position.x = OWNER_X + goneK * 9
      // 掉落
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i], p = f.g.position
        f.v.y -= 14 * dt; p.addScaledVector(f.v, dt)
        f.g.rotation.x += f.w.x * dt; f.g.rotation.y += f.w.y * dt; f.g.rotation.z += f.w.z * dt
        if (p.y > FLOOR + .2 || f.v.y > 0) continue
        const kind = f.g.userData.kind, [breaks, color] = ITEMS[kind]
        if (!f.bounced) f.land?.(p)
        if (breaks) {
          crumbs(p.x, FLOOR + .3, p.z, color, kind === 'vase' || kind === 'bowl' ? 30 : 14, kind === 'vase' || kind === 'bowl' ? 1.3 : .85)
          if (kind === 'bowl') for (let j = 0; j < 16; j++) shard(p.x, FLOOR + .3, p.z, 0x6ad0ff, 1.2, .6)
          free(f.g); falling.splice(i, 1)
        } else if (!f.bounced && kind !== 'book') { f.bounced = true; p.y = FLOOR + .2; f.v.set(f.v.x * .4, -f.v.y * .42, f.v.z * .3); f.w.multiplyScalar(.5) }
        else {
          p.y = FLOOR; f.g.rotation.set(0, f.g.rotation.y, kind === 'book' ? 0 : (R() - .5) * 2.4); resting.push(f.g); falling.splice(i, 1)
          if (resting.length > 14) free(resting.shift())
        }
      }
      let moving = dirty
      D.forEach((d, i) => {
        if (!d.live && !dirty) return
        if (d.live) {
          d.v.y -= 14 * dt; d.p.addScaledVector(d.v, dt); d.r.x += dt * 8; d.r.z += dt * 6
          if (d.p.y <= FLOOR + .06 && d.v.y < 0) { d.p.y = FLOOR + .06; d.live = false; d.r.x = 0 }
          moving = true
        }
        obj.position.copy(d.p); obj.rotation.copy(d.r); obj.scale.setScalar(d.s); obj.updateMatrix(); debris.setMatrixAt(i, obj.matrix)
      })
      dirty = false
      if (moving) debris.instanceMatrix.needsUpdate = true
      for (const k of sparks) if (k.t > 0) {
        k.t -= dt; k.s.position.addScaledVector(k.v, dt); k.s.scale.setScalar(Math.max(0, k.t) * 1.1); k.s.material.rotation += dt * 8
        if (k.t <= 0) k.s.visible = false
      }
    },
  }
}

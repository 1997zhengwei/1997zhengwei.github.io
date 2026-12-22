// 灯会长街：夜空、屋檐、灯笼、人群、梅花桩、采青和牌坊
import * as T from './vendor/three.module.js'
import { toon } from './lion.js'

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos
let seed = 99
export const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
export const GROUND = -2.5, LOOP = 44

// 三套天色：天顶、天边、地面
export const SKIES = [
  { top: 0x12164a, mid: 0x5a2a6e, low: 0xff8a52, ground: 0x2b2342, fog: 0x8a4a6c },
  { top: 0x07122e, mid: 0x14477a, low: 0x4fd0c0, ground: 0x172b44, fog: 0x2e6a80 },
  { top: 0x1c0620, mid: 0x7a1238, low: 0xffb03a, ground: 0x32101e, fog: 0x9a3a40 },
  { top: 0x041426, mid: 0x0d3a5e, low: 0x3f8fb0, ground: 0x0b3a52, fog: 0x2a5f7c },
  { top: 0x1b2450, mid: 0x54639a, low: 0xd8c8e8, ground: 0xdfe8fa, fog: 0x9aa6cc },
  { top: 0x041a1c, mid: 0x0c4038, low: 0x8fd8a0, ground: 0x10352a, fog: 0x2f6a54 },
  { top: 0x1a1860, mid: 0x6a6ad0, low: 0xffc0d8, ground: 0xb9a8ea, fog: 0xb49ad8 },
  { top: 0x16031a, mid: 0x5a0a20, low: 0xff6a2a, ground: 0x3a0c14, fog: 0x8a2a2a },
]
// 布景：街市 / 水面 / 雪 / 竹林 / 云海
const LOOK = [
  { town: 1, carpet: 1 }, { town: 1, carpet: 1 }, { town: 1, carpet: 1 }, { water: 1 },
  { town: 1, snow: 1 }, { bamboo: 1 }, { cloud: 1 }, { town: 1, carpet: 1, party: 1 },
]

const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 64
{
  const c = glowCanvas.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fff'); g.addColorStop(.35, '#ffffff66'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64)
}
export const glowTex = new T.CanvasTexture(glowCanvas)
export function halo(parent, color, size, opacity = 1) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))
  s.scale.setScalar(size); parent.add(s); return s
}

function label(text, w, h, bg, fg, size) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d')
  x.fillStyle = bg; x.fillRect(0, 0, w, h)
  x.strokeStyle = '#ffd35a'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16)
  x.fillStyle = fg; x.font = '900 ' + size + 'px "KaiTi","STKaiti",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillText(text, w / 2, h / 2 + 4)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
  return t
}

export function createWorld(scene) {
  const skyU = { top: { value: new T.Color() }, mid: { value: new T.Color() }, low: { value: new T.Color() }, flash: { value: 0 } }
  const sky = new T.Mesh(new T.SphereGeometry(90, 32, 16), new T.ShaderMaterial({
    uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,mid,low;uniform float flash;varying vec3 p;
    void main(){vec3 d=normalize(p);float y=d.y;
      vec3 c=mix(low,mid,smoothstep(-.16,.05,y));c=mix(c,top,smoothstep(.03,.4,y));
      float h=fract(sin(dot(floor(d.xy*170.),vec2(12.9,78.2)))*43758.5);
      c+=step(.9965,h)*smoothstep(.05,.3,y)*.7;c+=flash*vec3(.18,.12,.1);
      gl_FragColor=linearToOutputTexel(vec4(c,1.));}`,
  }))
  scene.add(sky)
  const moon = new T.Mesh(new T.CircleGeometry(3.6, 40), new T.MeshBasicMaterial({ color: 0xfff0c4, fog: false }))
  moon.position.set(9, 3.5, -60); scene.add(moon)
  halo(moon, 0xffd9a0, 17, .5).material.fog = false

  scene.fog = new T.Fog(0x8a4a6c, 20, 48)
  scene.add(new T.HemisphereLight(0xfff0e0, 0x50406a, 1.55))
  const sun = new T.DirectionalLight(0xfff2dc, 1.6); sun.position.set(-3, 6, 4); scene.add(sun)

  const groundMat = new T.MeshBasicMaterial()
  const ground = new T.Mesh(new T.PlaneGeometry(60, 110), groundMat); ground.rotation.x = -PI / 2; ground.position.set(0, GROUND, -40); scene.add(ground)
  const carpet = new T.Mesh(new T.PlaneGeometry(3.1, 100), toon(0x9c1f34)); carpet.rotation.x = -PI / 2; carpet.position.set(0, GROUND + .02, -38); scene.add(carpet)
  const edges = [-1, 1].map(s => { const e = new T.Mesh(new T.PlaneGeometry(.12, 100), toon(0xffc84a)); e.rotation.x = -PI / 2; e.position.set(s * 1.5, GROUND + .04, -38); scene.add(e); return e })

  /* 跟着往后走的东西 */
  const movers = [], sets = { town: [], carpet: [carpet], water: [], bamboo: [], cloud: [], snow: [], party: [] }
  const mover = (o, z) => { scene.add(o); o.position.z = z; movers.push({ o, z }); return o }
  const geo = (g, m, to, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o }

  // 两边的老屋
  const wall = [toon(0x6b3550), toon(0x3f3a63), toon(0x5a2f3e)], roof = toon(0x252246), eave = toon(0xffc24a), win = new T.MeshBasicMaterial({ color: 0xffd27a }), red = toon(0xc22a35)
  const box = new T.BoxGeometry(1, 1, 1), prism = new T.CylinderGeometry(1, 1, 1, 3, 1)
  const signs = ['福', '财', '喜', '春', '茶', '酒', '旺', '安'].map(c => new T.MeshBasicMaterial({ map: label(c, 128, 128, '#a5141f', '#ffe08a', 80) }))
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    const g = new T.Group(), h = 2.1 + rand() * 1.5, w = 3 + rand() * .5
    const k = (i + (s > 0 ? 1 : 0)) % 3
    geo(box, wall[k], g, s * 1.1, GROUND + h / 2, 0).scale.set(2.2, h, w)
    const r = geo(prism, roof, g, s * 1.05, GROUND + h + .28, 0); r.scale.set(1.75, w + .5, .62); r.rotation.x = -PI / 2
    geo(box, eave, g, s * -.44, GROUND + h + .02, 0).scale.set(.16, .09, w + .5)
    for (const zz of [-w / 2 - .22, w / 2 + .22]) geo(new T.ConeGeometry(.09, .34, 6), eave, g, s * -.44, GROUND + h + .2, zz)
    for (let a = -1; a <= 1; a++) {
      geo(box, win, g, s * -.02, GROUND + h * .68, a * w * .28).scale.set(.04, .42, .34)
      geo(box, roof, g, s * -.05, GROUND + h * .68, a * w * .28).scale.set(.03, .42, .05)
    }
    geo(box, red, g, s * -.04, GROUND + .55, 0).scale.set(.06, 1.1, .7)
    const sign = geo(new T.PlaneGeometry(.5, .5), signs[(i * 2 + (s > 0 ? 1 : 0)) % signs.length], g, s * -.08, GROUND + h * .42, w * .26); sign.rotation.y = -s * PI / 2
    geo(new T.CylinderGeometry(.09, .11, h, 8), red, g, s * -.1, GROUND + h / 2, -w / 2)
    g.position.x = s * (3.2 + rand() * .25)
    sets.town.push(mover(g, -i * LOOP / 12 - (s > 0 ? 1.6 : 0)))
  }

  // 横过街的灯笼串：连中越多亮得越多
  const lanternGeo = new T.SphereGeometry(.16, 14, 10), cap = new T.CylinderGeometry(.075, .075, .05, 10), gold = toon(0xffc83a), string = new T.LineBasicMaterial({ color: 0x2a1840, transparent: true, opacity: .45 })
  const lanterns = [], strings = []
  for (let i = 0; i < 8; i++) {
    const g = new T.Group(), pts = []
    for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(new T.Vector3(-3.4 + u * 6.8, 2.35 - sin(u * PI) * .42, 0)) }
    g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), string))
    for (let k = 0; k < 7; k++) {
      const u = (k + .5) / 7, o = new T.Group(); g.add(o); o.position.set(-3.4 + u * 6.8, 2.12 - sin(u * PI) * .42, 0)
      const mat = new T.MeshBasicMaterial({ color: 0x6e1c2c })
      geo(lanternGeo, mat, o, 0, 0, 0).scale.y = .85
      geo(cap, gold, o, 0, .15, 0); geo(cap, gold, o, 0, -.15, 0)
      geo(new T.ConeGeometry(.04, .16, 6), gold, o, 0, -.25, 0).rotation.x = PI
      const h = halo(o, 0xff8a3a, .9, 0)
      lanterns.push({ o, mat, h, on: 0, row: i, k })
    }
    strings.push(mover(g, -i * LOOP / 8 - 2))
  }

  // 鞭炮
  const crackGeo = new T.CylinderGeometry(.045, .045, .2, 6)
  const crackers = []
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const g = new T.Group()
    for (let k = 0; k < 11; k++) { const c = geo(crackGeo, red, g, (k % 2 ? .07 : -.07), 1.5 - k * .1, 0); c.rotation.z = k % 2 ? .8 : -.8 }
    geo(box, gold, g, 0, 1.66, 0).scale.set(.16, .2, .16)
    geo(new T.CylinderGeometry(.04, .05, 4.4, 8), toon(0x6a3a22), g, s * .12, -.5, 0)
    g.position.x = s * 2.45
    sets.town.push(mover(g, -i * LOOP / 6 - 4))
  }

  // 水乡：河灯和小舟
  const petal = new T.ConeGeometry(.09, .26, 6), pink = new T.MeshBasicMaterial({ color: 0xff9ac0 }), leafMat = toon(0x1f7a5a)
  for (let i = 0; i < 36; i++) {
    const g = new T.Group(), s = i % 2 ? 1 : -1
    geo(new T.CircleGeometry(.34, 18, .3, TAU - .6), leafMat, g, 0, 0, 0).rotation.x = -PI / 2
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, p = geo(petal, pink, g, cos(a) * .09, .12, sin(a) * .09); p.rotation.set(sin(a) * .6, 0, -cos(a) * .6) }
    halo(g, 0xffa0b0, 1, .5).position.y = .2
    g.position.set(s * (1.6 + rand() * 2.6), GROUND + .04, 0); g.scale.setScalar(.8 + rand() * .6)
    sets.water.push(mover(g, -rand() * LOOP))
  }
  for (let i = 0; i < 6; i++) {
    const g = new T.Group(), s = i % 2 ? 1 : -1
    const hull = geo(new T.CylinderGeometry(.34, .34, 1.9, 10, 1, false, 0, PI), toon(0x7a3a22), g, 0, .34, 0); hull.rotation.set(PI / 2, 0, -PI / 2)
    geo(box, roof, g, 0, .75, .1).scale.set(.72, .08, .8)
    for (const x of [-.3, .3]) geo(box, red, g, x, .52, .1).scale.set(.05, .42, .05)
    geo(new T.SphereGeometry(.13, 10, 8), win, g, 0, .9, .5)
    g.position.set(s * (2.6 + rand()), GROUND, 0); sets.water.push(mover(g, -i * LOOP / 6 - 3))
  }
  // 竹林
  const stem = toon(0x4aa854), node = toon(0x2c6a3a), blade = toon(0x6fd06a)
  for (let i = 0; i < 64; i++) {
    const g = new T.Group(), s = i % 2 ? 1 : -1, h = 5 + rand() * 3
    geo(new T.CylinderGeometry(.09, .12, h, 8), stem, g, 0, h / 2, 0)
    for (let k = 1; k < 6; k++) geo(new T.TorusGeometry(.11, .025, 6, 12), node, g, 0, k * h / 6, 0).rotation.x = PI / 2
    for (let k = 0; k < 6; k++) { const l = geo(new T.ConeGeometry(.07, .7, 4), blade, g, (rand() - .5) * .8, h * (.55 + rand() * .45), (rand() - .5) * .6); l.rotation.z = (rand() - .5) * 2.6; l.scale.z = .3 }
    g.position.set(s * (2.3 + rand() * 2.8), GROUND, 0); g.rotation.z = (rand() - .5) * .14
    sets.bamboo.push(mover(g, -rand() * LOOP))
  }
  // 云海
  const puffGeo = new T.IcosahedronGeometry(1, 2), cloudMat = toon(0xffffff), cloudMat2 = toon(0xffd8ee)
  for (let i = 0; i < 46; i++) {
    const g = new T.Group()
    for (let k = 0; k < 5; k++) geo(puffGeo, k % 2 ? cloudMat2 : cloudMat, g, (k - 2) * .55, rand() * .25, (rand() - .5) * .6).scale.setScalar(.4 + rand() * .35)
    const s = i % 2 ? 1 : -1, far = i % 3 === 0
    g.position.set(s * (far ? .2 + rand() * 1.4 : 2.2 + rand() * 4), GROUND + (far ? -.2 : .2 + rand() * 1.3), 0)
    sets.cloud.push(mover(g, -rand() * LOOP))
  }
  // 雪花
  const FLAKES = 500
  const flakes = new T.InstancedMesh(new T.IcosahedronGeometry(.03, 0), new T.MeshBasicMaterial({ color: 0xffffff }), FLAKES)
  flakes.frustumCulled = false; scene.add(flakes); sets.snow.push(flakes)
  const seeds = Array.from({ length: FLAKES }, () => [(rand() - .5) * 9, rand() * 7, -rand() * 26 + 4, .4 + rand()])
  let look = LOOK[0]

  /* 人群：两边仰头看狮子，跟着拍子蹦，连中高时举手 */
  const N = 150
  const bodies = new T.InstancedMesh(new T.CapsuleGeometry(.14, .26, 3, 8), toon(0xffffff), N)
  const heads = new T.InstancedMesh(new T.SphereGeometry(.135, 12, 10), toon(0xffffff), N)
  const hair = new T.InstancedMesh(new T.SphereGeometry(.145, 12, 8, 0, TAU, 0, PI * .5), toon(0x241826), N)
  const arms = new T.InstancedMesh(new T.CapsuleGeometry(.04, .24, 2, 6), toon(0xffd2ac), N * 2)
  for (const m of [bodies, heads, hair, arms]) { m.frustumCulled = false; scene.add(m) }
  const color = new T.Color(), shirts = [0xe8434f, 0x2f9fe0, 0xffc23a, 0x39b978, 0xb36ae0, 0xff8a4c, 0xf06fa0]
  const people = Array.from({ length: N }, (_, i) => {
    const s = i % 2 ? 1 : -1
    bodies.setColorAt(i, color.setHex(shirts[i % shirts.length])); heads.setColorAt(i, color.setHex(i % 3 ? 0xffd2ac : 0xf0b98c))
    hair.setColorAt(i, color.setHex(i % 9 ? 0x2a1a28 : 0xd6343c))
    return { x: s * (1.72 + rand() * 1.15), z: -rand() * LOOP, s, ph: rand() * TAU, k: .82 + rand() * .36 }
  })
  const d = new T.Object3D()
  function crowd(dist, beat, hype) {
    people.forEach((p, i) => {
      const z = ((p.z + dist) % LOOP + LOOP) % LOOP - LOOP + 8
      const hop = Math.abs(sin(beat * PI + (p.ph > PI ? PI / 2 : 0))) * (.05 + hype * .2)
      const y = GROUND + .3 * p.k + hop
      d.rotation.set(0, 0, 0); d.scale.setScalar(p.k)
      d.position.set(p.x, y, z); d.updateMatrix(); bodies.setMatrixAt(i, d.matrix)
      d.position.y = y + .4 * p.k; d.updateMatrix(); heads.setMatrixAt(i, d.matrix)
      d.position.y += .025; d.rotation.x = .35; d.updateMatrix(); hair.setMatrixAt(i, d.matrix)
      for (let a = 0; a < 2; a++) {
        const side = a ? 1 : -1, up = hype > .35 ? 1 : .15
        d.rotation.set(0, 0, side * (up > .5 ? -.45 + sin(beat * TAU + p.ph) * .25 : -2.75))
        d.position.set(p.x + side * .19 * p.k, y + (up > .5 ? .36 : .06) * p.k, z); d.updateMatrix(); arms.setMatrixAt(i * 2 + a, d.matrix)
      }
    })
    for (const m of [bodies, heads, hair, arms]) m.instanceMatrix.needsUpdate = true
  }

  /* 牌坊：终点 */
  const arch = new T.Group(); scene.add(arch); arch.visible = false
  for (const s of [-1, 1]) {
    geo(new T.CylinderGeometry(.16, .19, 6.2, 12), red, arch, s * 2.05, GROUND + 3.1, 0)
    geo(box, toon(0x8a7a8a), arch, s * 2.05, GROUND + .25, 0).scale.set(.55, .5, .55)
  }
  geo(box, red, arch, 0, 3.0, 0).scale.set(4.9, .26, .3)
  geo(box, gold, arch, 0, 3.55, 0).scale.set(4.5, .12, .28)
  const top = geo(prism, toon(0x1f6a5a), arch, 0, 3.92, 0); top.rotation.set(-PI / 2, 0, PI / 2); top.scale.set(.36, 5.3, .55)
  for (const s of [-1, 1]) geo(new T.ConeGeometry(.12, .55, 6), eave, arch, s * 2.75, 4.2, 0).rotation.z = -s * .6
  const board = geo(new T.PlaneGeometry(2.4, .66), new T.MeshBasicMaterial({ map: label('大吉大利', 512, 140, '#8a0f1c', '#ffe08a', 96) }), arch, 0, 3.0, .17)

  function setSky(i) {
    const s = SKIES[i]
    look = LOOK[i]
    for (const k in sets) for (const o of sets[k]) o.visible = !!look[k]
    for (const e of edges) e.visible = !!look.carpet
    for (const m of [bodies, heads, hair, arms]) m.visible = !!look.town
    roof.color.setHex(look.snow ? 0xf2f6ff : 0x252246)
    skyU.top.value.setHex(s.top); skyU.mid.value.setHex(s.mid); skyU.low.value.setHex(s.low)
    groundMat.color.setHex(s.ground); scene.fog.color.setHex(s.fog)
  }

  return {
    arch, setSky, skyU,
    get party() { return !!look.party },
    // dist 走过的距离；lit 已点亮比例；hype 人群兴奋度
    update(dt, dist, beat, lit, hype, t) {
      for (const m of movers) m.o.position.z = ((m.z + dist) % LOOP + LOOP) % LOOP - LOOP + 8
      // 贴着镜头的灯笼串会挡住狮子，藏起来
      for (const g of strings) g.visible = g.position.z < -3.5
      const pulse = Math.exp(-((beat % 1 + 1) % 1) * 4)
      for (const l of lanterns) {
        const want = (l.row * 7 + [3, 2, 4, 1, 5, 0, 6].indexOf(l.k)) / 56 < lit ? 1 : 0
        l.on += (want - l.on) * Math.min(1, dt * 6)
        l.mat.color.setHex(0x6e1c2c).lerp(color.setHex(0xff5a32), l.on)
        l.h.material.opacity = l.on * (.45 + pulse * .35)
        l.o.scale.setScalar(1 + l.on * pulse * .22)
        l.o.rotation.z = sin(t * 2 + l.row + l.k) * .08
      }
      crowd(dist, beat, hype)
      if (look.snow) {
        seeds.forEach((f, i) => {
          d.position.set(f[0] + sin(t + i) * .2, ((f[1] - t * f[3]) % 7 + 7) % 7 + GROUND, ((f[2] + dist * .6 + 22) % 26) - 22)
          d.rotation.set(0, 0, 0); d.scale.setScalar(f[3]); d.updateMatrix(); flakes.setMatrixAt(i, d.matrix)
        })
        flakes.instanceMatrix.needsUpdate = true
      }
    },
  }
}

/* ---------- 梅花桩 ---------- */
export function createPole(scene) {
  const g = new T.Group(); scene.add(g); g.visible = false
  const wood = toon(0x8a3b28), gold = toon(0xffc83a), cap = toon(0xff4d5e)
  const post = new T.Mesh(new T.CylinderGeometry(.13, .17, -GROUND, 12), wood); post.position.y = GROUND / 2; g.add(post)
  for (const y of [-.22, -1.1]) { const r = new T.Mesh(new T.TorusGeometry(.16, .035, 8, 20), gold); r.rotation.x = PI / 2; r.position.y = y; g.add(r) }
  const rim = new T.Mesh(new T.CylinderGeometry(.4, .34, .13, 24), gold); rim.position.y = -.075; g.add(rim)
  const top = new T.Mesh(new T.CylinderGeometry(.32, .32, .04, 24), cap); top.position.y = .002; g.add(top)
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU, p = new T.Mesh(new T.CircleGeometry(.085, 14), toon(0xfff0c8))
    p.rotation.x = -PI / 2; p.position.set(cos(a) * .15, .026, sin(a) * .15); g.add(p)
  }
  // 爆竹捆：爆竹桩才亮出来
  const bomb = new T.Group(); g.add(bomb); bomb.visible = false
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU, c = new T.Mesh(new T.CylinderGeometry(.075, .075, .42, 8), toon(0xe0202e))
    c.position.set(cos(a) * .12, .24, sin(a) * .12); bomb.add(c)
    const r = new T.Mesh(new T.TorusGeometry(.078, .018, 6, 12), gold); r.rotation.x = PI / 2; r.position.set(c.position.x, .36, c.position.z); bomb.add(r)
  }
  const spark = halo(bomb, 0xffe060, .6, 1); spark.position.y = .55
  return { g, cap, bomb, spark }
}

/* ---------- 长鼓台（按住时站在上面） ---------- */
export function createDeck(scene) {
  const g = new T.Group(); scene.add(g); g.visible = false
  const skin = new T.Mesh(new T.BoxGeometry(2.5, .14, 1), toon(0xa9582e)); skin.position.y = -.07; g.add(skin)
  const side = new T.Mesh(new T.BoxGeometry(2.62, .3, 1.01), toon(0xc22a35)); side.position.y = -.24; g.add(side)
  const stripes = new T.Group(); g.add(stripes)
  for (let i = 0; i < 6; i++) { const s = new T.Mesh(new T.BoxGeometry(2.5, .012, .045), toon(0x8c3f22)); s.position.set(0, .008, -.4 + i * .16); stripes.add(s) }
  for (const x of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.13, .16, -GROUND, 10), toon(0x8a3b28)); p.position.set(x, GROUND / 2 - .2, 0); g.add(p) }
  for (const x of [-1.22, 1.22]) { const e = new T.Mesh(new T.BoxGeometry(.08, .03, 1.02), toon(0xffc83a)); e.position.set(x, .012, 0); g.add(e) }
  return { g, set(len) { g.scale.z = len } }
}

/* ---------- 采青：高处的生菜和红包 ---------- */
export function createGreens(scene) {
  const g = new T.Group(); scene.add(g); g.visible = false
  const prize = new T.Group(); g.add(prize); prize.position.y = 2.05
  const leaf = toon(0x6fdc5a), leaf2 = toon(0x3fae3c)
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, m = new T.Mesh(new T.IcosahedronGeometry(.17, 1), i % 2 ? leaf : leaf2)
    m.position.set(cos(a) * .17, sin(a) * .09, sin(a) * .13); m.scale.set(1, 1.25, .5); m.rotation.z = a; prize.add(m)
  }
  const bag = new T.Mesh(new T.BoxGeometry(.24, .34, .07), toon(0xe0202e)); bag.position.set(0, -.24, .1); prize.add(bag)
  const coin = new T.Mesh(new T.CircleGeometry(.07, 20), new T.MeshBasicMaterial({ color: 0xffd34a })); coin.position.set(0, -.22, .141); prize.add(coin)
  const rope = new T.Mesh(new T.CylinderGeometry(.015, .015, 2, 6), toon(0xc22a35)); rope.position.y = 3.2; g.add(rope)
  const shine = halo(prize, 0xfff08a, 1.5, .7)
  return { g, prize, shine, rope }
}

// 跨年夜的江边城市：天空、楼群、钟楼、电视塔、江面、驳船、观礼人群
import * as T from './vendor/three.module.js'
import { WATER } from './fx.js'

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos
let seed = 5
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647

// 每一关换一座城的颜色
export const NIGHTS = [
  { top: 0x040824, mid: 0x14205a, low: 0x4a3a80, water: 0x0a1540, win: 0xffd27a, tint: 0x2a3470 },
  { top: 0x06122a, mid: 0x1c4478, low: 0x8fb0dc, water: 0x14345a, win: 0xfff0c8, tint: 0x3a5a8c, snow: true },
  { top: 0x100522, mid: 0x3a1460, low: 0xb04a8a, water: 0x1c0c3c, win: 0xffc0e0, tint: 0x46246a },
  { top: 0x021418, mid: 0x0a3a46, low: 0x2f8a80, water: 0x06282e, win: 0xc8ffe8, tint: 0x1c4a54 },
  { top: 0x14040c, mid: 0x4a0c24, low: 0xc2503a, water: 0x2a0a14, win: 0xffdc8a, tint: 0x5a2034 },
]

export function createCity(scene) {
  const U = { top: { value: new T.Color() }, mid: { value: new T.Color() }, low: { value: new T.Color() }, water: { value: new T.Color() }, flash: { value: new T.Color(0, 0, 0) }, time: { value: 0 } }
  const sky = new T.Mesh(new T.SphereGeometry(150, 32, 16), new T.ShaderMaterial({
    uniforms: U, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top,mid,low,flash;uniform float time;varying vec3 p;
    void main(){vec3 d=normalize(p);float y=d.y;
      vec3 c=mix(low,mid,smoothstep(-.02,.16,y));c=mix(c,top,smoothstep(.14,.55,y));
      vec2 g=floor(d.xy*230.);float h=fract(sin(dot(g,vec2(12.9,78.2)))*43758.5);
      c+=step(.996,h)*smoothstep(.08,.3,y)*(.45+.35*sin(time*2.+h*900.));
      c+=flash*(.22+.2*smoothstep(.6,0.,y));
      gl_FragColor=linearToOutputTexel(vec4(c,1.));}`,
  }))
  scene.add(sky)

  const water = new T.Mesh(new T.PlaneGeometry(220, 62).rotateX(-PI / 2), new T.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `uniform vec3 water,low,flash;uniform float time;varying vec3 w;
    void main(){
      float a=sin(w.z*3.1+sin(w.x*.7+time)*1.6+time*1.4),b=sin(w.z*7.3-w.x*1.9-time*2.2);
      float g=smoothstep(.86,1.,a*.6+b*.5);
      vec3 c=mix(water,low*.55,smoothstep(-6.,-45.,w.z));
      c+=g*(low*.24+flash*1.3+vec3(.02,.03,.06))+flash*.12;
      gl_FragColor=linearToOutputTexel(vec4(c,1.));}`,
  }))
  water.position.set(0, WATER, -27); scene.add(water)

  const glow = document.createElement('canvas'); glow.width = glow.height = 64
  {
    const c = glow.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffffff70'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64)
  }
  const glowTex = new T.CanvasTexture(glow)
  const halo = (parent, color, s, opacity = 1) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.scale.setScalar(s); parent.add(m); return m }

  const moon = new T.Mesh(new T.CircleGeometry(2.6, 40), new T.MeshBasicMaterial({ color: 0xfff2cc })); moon.position.set(24, 60, -110); scene.add(moon); halo(moon, 0xffe0a0, 13, .45)

  /* 楼群：三层，窗户是贴图 */
  const windows = () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128)
    for (let j = 6; j < 124; j += 9) for (let i = 6; i < 58; i += 9) if (rnd() < .42) { x.fillStyle = rnd() < .8 ? '#fff' : '#9cd8ff'; x.globalAlpha = .45 + rnd() * .55; x.fillRect(i, j, 4, 5) }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t
  }
  const texes = [windows(), windows(), windows(), windows()]
  const faces = [], lamps = [], layers = [new T.Color(), new T.Color(), new T.Color()]
  const box = new T.BoxGeometry(1, 1, 1)
  const dark = [0, 1, 2].map(() => new T.MeshBasicMaterial())
  for (let layer = 0; layer < 3; layer++) {
    const z = -58 + layer * 6
    for (let x = -34; x < 34;) {
      const w = 2.4 + rnd() * 2.6, centre = 1 - Math.min(1, Math.abs(x) / 30)
      const h = (layer === 0 ? 4 + rnd() * 6 + centre * 3 : layer === 1 ? 3 + rnd() * 4 : 1.4 + rnd() * 2)
      const body = new T.Mesh(box, dark[layer]); body.scale.set(w, h, 2); body.position.set(x + w / 2, WATER + h / 2, z); scene.add(body)
      const face = new T.Mesh(new T.PlaneGeometry(w * .92, h * .94), new T.MeshBasicMaterial({ map: texes[Math.floor(rnd() * 4)], transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
      face.position.set(x + w / 2, WATER + h / 2, z + 1.02); scene.add(face); faces.push({ m: face.material, k: (layer + 1) / 3, ph: rnd() * TAU })
      if (rnd() < .3) { const tip = new T.Mesh(new T.ConeGeometry(w * .3, 1.2 + rnd(), 4), dark[layer]); tip.position.set(x + w / 2, WATER + h + .6, z); scene.add(tip) }
      if (rnd() < .25) lamps.push(halo(scene, [0xff6080, 0x60d8ff, 0xffd060][Math.floor(rnd() * 3)], 1.1, .8)), lamps[lamps.length - 1].position.set(x + w / 2, WATER + h + .2, z + 1.2)
      x += w + .25
    }
  }

  /* 钟楼 */
  const stone = new T.MeshBasicMaterial(), gold = new T.MeshBasicMaterial({ color: 0xffd36a })
  const tower = new T.Group(); scene.add(tower); tower.position.set(-9.5, WATER, -43)
  const part = (g, m, x, y, z, to = tower) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o }
  part(box, stone, 0, 4, 0).scale.set(3, 8, 3)
  for (const y of [.6, 3.4, 6.2, 8]) part(box, gold, 0, y, 0).scale.set(3.25, .14, 3.25)
  part(box, stone, 0, 9.6, 0).scale.set(3.5, 3.1, 3.5)
  part(new T.ConeGeometry(2.6, 3, 4), stone, 0, 12.7, 0).rotation.y = PI / 4
  part(new T.SphereGeometry(.28, 10, 8), gold, 0, 14.4, 0)
  for (let i = 0; i < 3; i++) for (const x of [-.6, .6]) part(box, gold, x, 1.8 + i * 2.2, 1.52).scale.set(.42, .8, .04)
  const dial = document.createElement('canvas'); dial.width = dial.height = 256
  {
    const c = dial.getContext('2d'); c.translate(128, 128)
    c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(0, 0, 124, 0, TAU); c.fill(); c.lineWidth = 9; c.strokeStyle = '#c8902a'; c.stroke()
    c.fillStyle = '#4a2a10'; c.font = '900 30px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
    for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU - PI / 2; c.fillText(i, cos(a) * 92, sin(a) * 92) }
  }
  const dt = new T.CanvasTexture(dial); dt.colorSpace = T.SRGBColorSpace
  part(new T.CircleGeometry(1.45, 40), new T.MeshBasicMaterial({ map: dt }), 0, 9.6, 1.77)
  const hand = (len, w) => { const g = new T.Group(); tower.add(g); g.position.set(0, 9.6, 1.8); part(box, new T.MeshBasicMaterial({ color: 0x3a1c0a }), 0, len / 2, 0, g).scale.set(w, len, .03); return g }
  const hourHand = hand(.72, .14), minuteHand = hand(1.15, .09), secondHand = hand(1.2, .035)
  const dialGlow = halo(tower, 0xffe0a0, 7, .35); dialGlow.position.set(0, 9.6, 2)

  /* 电视塔（原创造型） */
  const tv = new T.Group(); scene.add(tv); tv.position.set(11, WATER, -47)
  const neon = [new T.MeshBasicMaterial({ color: 0xff5a9a }), new T.MeshBasicMaterial({ color: 0x5ad8ff })]
  for (const a of [0, TAU / 3, TAU * 2 / 3]) { const leg = part(new T.CylinderGeometry(.14, .3, 6.5, 8), stone, cos(a) * .9, 3, sin(a) * .9, tv); leg.rotation.z = cos(a) * .24; leg.rotation.x = -sin(a) * .24 }
  part(new T.CylinderGeometry(.3, .4, 13, 10), stone, 0, 6.5, 0, tv)
  part(new T.SphereGeometry(1.5, 24, 16), neon[0], 0, 6.2, 0, tv)
  part(new T.SphereGeometry(1, 24, 16), neon[1], 0, 11.2, 0, tv)
  part(new T.CylinderGeometry(.03, .1, 4.5, 6), gold, 0, 15, 0, tv)
  for (const [y, r] of [[6.2, 1.56], [11.2, 1.05]]) part(new T.TorusGeometry(r, .06, 6, 40), gold, 0, y, 0, tv).rotation.x = PI / 2
  const tvTip = halo(tv, 0xff4040, 1.6, 1); tvTip.position.y = 17.3

  /* 放烟花的驳船 */
  const hull = new T.MeshBasicMaterial({ color: 0x0b0a1c })
  const barges = [-10, -5, 0, 5, 10].map((x, i) => {
    const g = new T.Group(); scene.add(g); g.position.set(x, WATER, -24 - (i % 2) * 2)
    part(new T.CylinderGeometry(1.2, .85, .5, 4), hull, 0, .15, 0, g).rotation.y = PI / 4
    for (let k = -1; k <= 1; k++) part(new T.CylinderGeometry(.09, .12, .42, 8), hull, k * .34, .55, 0, g)
    halo(g, 0xffb060, .9, .8).position.set(.8, .55, .3)
    return g
  })

  /* 岸上观众：剪影和手机灯 */
  const bank = new T.Mesh(box, new T.MeshBasicMaterial({ color: 0x07061a })); bank.scale.set(40, 1.2, 2); bank.position.set(0, -1.15, 3.4); scene.add(bank)
  const rail = new T.Mesh(box, new T.MeshBasicMaterial({ color: 0x6a4a2a })); rail.scale.set(40, .05, .05); rail.position.set(0, -.3, 2.3); scene.add(rail)
  const sil = new T.MeshBasicMaterial({ color: 0x06051a })
  const people = Array.from({ length: 46 }, (_, i) => {
    const g = new T.Group(); scene.add(g)
    const x = -8 + i * .36 + rnd() * .2, z = 3.2 + (i % 3) * .5, k = .8 + rnd() * .45
    part(new T.SphereGeometry(.17, 12, 10), sil, 0, .36, 0, g)
    part(new T.CapsuleGeometry(.22, .3, 3, 8), sil, 0, -.02, 0, g)
    const rim = halo(g, 0x6a80ff, .55, .16); rim.position.set(0, .45, -.1)
    const arm = new T.Group(); g.add(arm); arm.position.set(i % 2 ? .2 : -.2, .1, 0)
    part(new T.CapsuleGeometry(.045, .36, 2, 6), sil, 0, .22, 0, arm)
    const phone = part(box, new T.MeshBasicMaterial({ color: 0xbfe8ff }), 0, .5, 0, arm); phone.scale.set(.09, .15, .02)
    const light = halo(arm, 0x9fdcff, .34, .7); light.position.set(0, .5, .05)
    g.position.set(x, -.4 - (i % 3) * .12, z); g.scale.setScalar(k)
    return { g, arm, k, y: g.position.y, ph: rnd() * TAU, order: rnd() }
  })

  /* 雪 */
  const FL = 260
  const flakes = new T.InstancedMesh(new T.IcosahedronGeometry(.07, 0), new T.MeshBasicMaterial({ color: 0xdfeaff }), FL)
  flakes.frustumCulled = false; scene.add(flakes)
  const seeds = Array.from({ length: FL }, () => [(rnd() - .5) * 30, rnd() * 24, -rnd() * 30, .7 + rnd()])
  const d = new T.Object3D()

  let night = NIGHTS[0]
  const tintC = new T.Color(), winC = new T.Color(), tmp = new T.Color()
  function setNight(i) {
    night = NIGHTS[i]
    U.top.value.setHex(night.top); U.mid.value.setHex(night.mid); U.low.value.setHex(night.low); U.water.value.setHex(night.water)
    tintC.setHex(night.tint); winC.setHex(night.win); flakes.visible = !!night.snow
  }
  setNight(0)

  return {
    setNight, barges,
    // flash 爆炸映光(Color)；hype 观众热情 0..1；countdown 0..1
    update(t, beat, flash, hype, countdown) {
      U.time.value = t
      U.flash.value.copy(flash)
      const pulse = Math.exp(-((beat % 1 + 1) % 1) * 4)
      dark.forEach((m, i) => { m.color.copy(tintC).multiplyScalar(.22 + i * -.05); m.color.r += flash.r * .14; m.color.g += flash.g * .14; m.color.b += flash.b * .14 })
      stone.color.copy(tintC).multiplyScalar(.75); stone.color.r += flash.r * .2; stone.color.g += flash.g * .2; stone.color.b += flash.b * .2
      for (const f of faces) f.m.color.copy(winC).multiplyScalar((.3 + hype * .55) * f.k + pulse * .12 * hype)
      lamps.forEach((l, i) => l.material.opacity = .35 + .6 * Math.max(0, sin(t * 2.4 + i * 1.7)) * (.4 + hype))
      neon[0].color.setHex(0xff5a9a).multiplyScalar(.45 + hype * .45 + pulse * .3)
      neon[1].color.setHex(0x5ad8ff).multiplyScalar(.45 + hype * .45 + pulse * .3)
      tvTip.material.opacity = .3 + .7 * pulse
      // 钟：23:59 走向零点
      const sec = countdown * 60
      hourHand.rotation.z = -(11.983 + countdown * .017) / 12 * TAU
      minuteHand.rotation.z = -(59 + countdown) / 60 * TAU
      secondHand.rotation.z = -sec / 60 * TAU
      dialGlow.material.opacity = .25 + pulse * .2 + countdown * .2
      for (const p of people) {
        const up = p.order < hype * 1.1
        p.g.position.y = p.y + Math.abs(sin(beat * PI + (p.ph > PI ? PI / 2 : 0))) * .14 * hype
        p.arm.visible = up
        p.arm.rotation.z = sin(beat * PI + p.ph * .3) * .35
      }
      if (night.snow) {
        seeds.forEach((s, i) => {
          d.position.set(s[0] + sin(t + i) * .5, 20 - ((t * s[3] * 1.6 + s[1]) % 24), s[2]); d.scale.setScalar(s[3] * .8); d.updateMatrix(); flakes.setMatrixAt(i, d.matrix)
        })
        flakes.instanceMatrix.needsUpdate = true
      }
    },
  }
}

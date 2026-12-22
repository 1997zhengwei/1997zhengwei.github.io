// 烟花粒子：一套点云画本体，同一份数据翻到水面下当倒影
import * as T from './vendor/three.module.js'

const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, rnd = Math.random
export const WATER = -2
const N = 16000

export function createFx(scene) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), dat = new Float32Array(N * 2)
  const vel = new Float32Array(N * 3), age = new Float32Array(N), life = new Float32Array(N), size = new Float32Array(N), drag = new Float32Array(N), grav = new Float32Array(N), spark = new Float32Array(N)
  const geo = new T.BufferGeometry()
  const attr = (a, n) => { const x = new T.BufferAttribute(a, n); x.setUsage(T.DynamicDrawUsage); return x }
  geo.setAttribute('position', attr(pos, 3)); geo.setAttribute('color', attr(col, 3)); geo.setAttribute('dat', attr(dat, 2))
  const uni = { scale: { value: 600 }, time: { value: 0 } }
  const material = mirror => new T.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, depthTest: !mirror, blending: T.AdditiveBlending, defines: mirror ? { MIRROR: 1 } : {},
    vertexShader: `attribute vec3 color;attribute vec2 dat;uniform float scale,time;varying vec3 c;varying float a;
    void main(){vec3 p=position;c=color;a=dat.y;float s=dat.x;
      #ifdef MIRROR
      if(p.y<(${WATER.toFixed(1)})){a=0.;}
      p.y=(${WATER.toFixed(1)})-(p.y-(${WATER.toFixed(1)}))*.42;
      p.x+=sin(p.y*5.+time*3.)*.16;a*=.34*step(p.y,(${WATER.toFixed(1)}));s*=1.5;
      #endif
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=a>0.?s*scale/-mv.z:0.;}`,
    fragmentShader: `varying vec3 c;varying float a;
    void main(){vec2 q=gl_PointCoord-.5;
      #ifdef MIRROR
      q.y*=3.;
      #endif
      float d=length(q)*2.;if(d>1.)discard;
      float g=pow(1.-d,1.7)+smoothstep(.34,0.,d)*.8;
      gl_FragColor=vec4((c+vec3(smoothstep(.3,0.,d)*.55))*g*a,1.);}`,
  })
  for (const mirror of [0, 1]) { const p = new T.Points(geo, material(mirror)); p.frustumCulled = false; p.renderOrder = mirror ? 2 : 1; scene.add(p) }

  let head = 0
  const c = new T.Color()
  function add(x, y, z, vx, vy, vz, hex, s, l, d = 2, g = 2.4, tw = 0) {
    const i = head; head = (head + 1) % N
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz
    c.setHex(hex); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
    age[i] = 0; life[i] = l; size[i] = s; drag[i] = d; grav[i] = g; spark[i] = tw
  }

  // 各种花型：返回单位大小下的落点偏移
  const SHAPES = {
    peony: (i, n) => { const u = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - u * u) * (.82 + rnd() * .22); return [r * cos(a), u * (.82 + rnd() * .22), r * sin(a)] },
    ring: (i, n) => { const a = i / n * TAU; return [cos(a), sin(a) * .9, sin(a) * .35] },
    double: (i, n) => { const [x, y, z] = SHAPES.peony(i, n), k = i % 2 ? 1 : .52; return [x * k, y * k, z * k] },
    heart: (i, n) => { const t = i / n * TAU, k = i % 5 ? 1 : .72; return [k * sin(t) ** 3, k * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16, 0] },
    star: (i, n) => { const u = i / n * 10, k = Math.floor(u), f = u - k, at = j => { const a = j / 10 * TAU + Math.PI / 2, r = j % 2 ? .46 : 1.1; return [cos(a) * r, sin(a) * r] }; const p = at(k), q = at(k + 1); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, 0] },
    smile: (i, n) => { const k = i % 10; if (k < 6) { const a = rnd() * TAU; return [cos(a), sin(a), 0] } if (k < 8) { const s = k === 6 ? -1 : 1, a = rnd() * TAU; return [s * .36 + cos(a) * .09, .3 + sin(a) * .14, 0] } const a = Math.PI * (1.15 + rnd() * .7); return [cos(a) * .62, sin(a) * .62, 0] },
    flower: (i, n) => { const a = i / n * TAU, r = .72 + .34 * cos(6 * a), k = i % 3 ? 1 : .5; return [cos(a) * r * k, sin(a) * r * k, 0] },
    willow: (i, n) => { const [x, y, z] = SHAPES.peony(i, n); return [x * .85, y * .7 + .2, z * .85] },
  }

  function burst(p, shape, hex, hex2, radius, n = 150, big = 1) {
    const f = SHAPES[shape], willow = shape === 'willow', d = willow ? 1.5 : 2.6
    for (let i = 0; i < n; i++) {
      const [x, y, z] = f(i, n), j = .95 + rnd() * .1
      add(p.x, p.y, p.z, x * radius * d * j, y * radius * d * j, z * radius * d * j,
        willow ? 0xffc85a : i % 3 === 0 ? hex2 : hex, (willow ? .34 : .52) * big, (willow ? 2.4 : 1.35) + rnd() * .4, d, willow ? 2.6 : 1.1, willow || i % 4 === 0 ? 1 : 0)
    }
    for (let i = 0; i < 26; i++) add(p.x, p.y, p.z, (rnd() - .5) * radius * 2, (rnd() - .5) * radius * 2, (rnd() - .5) * radius, 0xffffff, .3 * big, .5 + rnd() * .5, 2, 1, 1)
    add(p.x, p.y, p.z, 0, 0, 0, hex, radius * 2.6 * big, .28, 1, 0)
  }

  // 用字摆出烟花
  const ink = document.createElement('canvas'), pen = ink.getContext('2d', { willReadFrequently: true })
  function text(p, str, hex, width, life = 2.8) {
    ink.width = 512; ink.height = 150
    pen.font = '900 ' + (str.length > 4 ? 100 : 120) + 'px "KaiTi","STKaiti","Microsoft YaHei",sans-serif'
    pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#fff'; pen.fillText(str, 256, 78)
    const d = pen.getImageData(0, 0, 512, 150).data, k = width / Math.max(200, pen.measureText(str).width), drag = 3
    for (let y = 0; y < 150; y += 4) for (let x = (y / 4 % 2) * 2; x < 512; x += 4) {
      if (d[(y * 512 + x) * 4 + 3] < 128) continue
      add(p.x, p.y, p.z, (x - 256) * k * drag, (78 - y) * k * drag, 0, rnd() < .25 ? 0xffffff : hex, .36, life + rnd() * .5, drag, .45, 1)
    }
  }

  function update(dt, t) {
    uni.time.value = t
    for (let i = 0; i < N; i++) {
      if (age[i] >= life[i]) { dat[i * 2 + 1] = 0; continue }
      age[i] += dt
      const k = Math.exp(-drag[i] * dt), a = i * 3
      vel[a] *= k; vel[a + 1] = vel[a + 1] * k - grav[i] * dt; vel[a + 2] *= k
      pos[a] += vel[a] * dt; pos[a + 1] += vel[a + 1] * dt; pos[a + 2] += vel[a + 2] * dt
      const q = age[i] / life[i]
      let alpha = q < .6 ? 1 : Math.max(0, 1 - (q - .6) / .4)
      if (spark[i] && q > .45) alpha *= .35 + .65 * (sin(age[i] * 34 + i) > 0 ? 1 : .2)
      dat[i * 2] = size[i] * (1 - q * .35); dat[i * 2 + 1] = alpha
    }
    geo.attributes.position.needsUpdate = geo.attributes.dat.needsUpdate = geo.attributes.color.needsUpdate = true
  }
  const clear = () => { life.fill(0) }
  return { add, burst, text, update, clear, uni }
}

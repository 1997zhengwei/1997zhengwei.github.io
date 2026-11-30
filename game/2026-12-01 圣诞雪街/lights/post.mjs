// post.mjs —— 轻量辉光（Bloom）后期：让彩灯、窗户、星星和烟花真正"发光"
// 场景先渲染到半精度浮点缓冲（带 4×MSAA），提取超过阈值的高光，三级降采样高斯模糊后叠回去，
// 最后统一做 ACES 色调映射 + sRGB 输出 + 轻微暗角。画布保持透明，CSS 夜空照样透出来。
// 掉帧时（平均帧时 > 30ms）自动关掉后期，直接渲染。
import { THREE } from '../winter.mjs';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

export function createPost(renderer, { strength = .85, threshold = 1, knee = .45 } = {}) {
  let enabled = !new URLSearchParams(location.search).has('lowfx');
  const opts = { type: THREE.HalfFloatType, depthBuffer: false };
  let scene0, mips;
  try {
    scene0 = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    mips = [0, 1, 2].map(() => [new THREE.WebGLRenderTarget(1, 1, opts), new THREE.WebGLRenderTarget(1, 1, opts)]);
  } catch { enabled = false; }
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad);
  const shader = (uniforms, frag, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const bright = shader({ tex: { value: null }, threshold: { value: threshold }, knee: { value: knee } }, `
    uniform sampler2D tex;uniform float threshold,knee;varying vec2 vUv;
    void main(){vec3 c=texture2D(tex,vUv).rgb;float l=max(c.r,max(c.g,c.b));
      float s=clamp(l-threshold+knee,0.,2.*knee);s=s*s/(4.*knee+1e-4);
      gl_FragColor=vec4(c*(max(s,l-threshold)/max(l,1e-4)),1.);}`);
  const blur = shader({ tex: { value: null }, dir: { value: new THREE.Vector2() } }, `
    uniform sampler2D tex;uniform vec2 dir;varying vec2 vUv;
    void main(){vec3 c=texture2D(tex,vUv).rgb*.2270270270;
      c+=(texture2D(tex,vUv+dir*1.3846153846).rgb+texture2D(tex,vUv-dir*1.3846153846).rgb)*.3162162162;
      c+=(texture2D(tex,vUv+dir*3.2307692308).rgb+texture2D(tex,vUv-dir*3.2307692308).rgb)*.0702702703;
      gl_FragColor=vec4(c,1.);}`);
  const out = shader({ base: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, strength: { value: strength } }, `
    uniform sampler2D base,b0,b1,b2;uniform float strength;varying vec2 vUv;
    void main(){vec4 s=texture2D(base,vUv);
      vec3 bl=texture2D(b0,vUv).rgb*.55+texture2D(b1,vUv).rgb*.4+texture2D(b2,vUv).rgb*.35;
      gl_FragColor=vec4(s.rgb+bl*strength,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float a=clamp(max(s.a,max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b))),0.,1.);
      vec2 d=vUv-.5;gl_FragColor=vec4(gl_FragColor.rgb*(1.-dot(d,d)*.5),a);}`, { toneMapped: true });

  let slow = 0, samples = 0;
  function pass(material, target) { quad.material = material; renderer.setRenderTarget(target); renderer.render(qs, cam); }
  return {
    get enabled() { return enabled; },
    setSize(w, h) {
      if (!scene0) return;
      scene0.setSize(w, h);
      mips.forEach((pair, i) => pair.forEach(rt => rt.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))));
    },
    render(scene, camera, dt = 0) {
      if (enabled && dt > 0) {
        // 掉帧保护：连续 2 秒平均帧时超过 30ms 就关掉后期
        samples++; slow += dt;
        if (samples >= 120) { if (slow / samples > .03) enabled = false; samples = 0; slow = 0; }
      }
      if (!enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.setRenderTarget(scene0); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
      bright.uniforms.tex.value = scene0.texture; pass(bright, mips[0][0]);
      for (let i = 0; i < mips.length; i++) {
        const src = i === 0 ? mips[0][0] : mips[i - 1][0], [a, b] = mips[i];
        blur.uniforms.tex.value = src.texture; blur.uniforms.dir.value.set(1 / src.width, 0); pass(blur, b);
        blur.uniforms.tex.value = b.texture; blur.uniforms.dir.value.set(0, 1 / b.height); pass(blur, a);
      }
      out.uniforms.base.value = scene0.texture; out.uniforms.b0.value = mips[0][0].texture; out.uniforms.b1.value = mips[1][0].texture; out.uniforms.b2.value = mips[2][0].texture;
      pass(out, null);
    },
  };
}

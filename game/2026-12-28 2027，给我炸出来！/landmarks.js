// 2027 跨年水晶雪球 V4 · 温润胡桃木底座、微缩海港小镇与 4 座 3D 城市地标
// 严格遵循 look.md：多部件精细建模、斜杆直连、干净大面、暮蓝×炉火琥珀金×奶油暖白
(function (global) {
  'use strict';

  const UP = new THREE.Vector3(0, 1, 0);

  function addBeam(parent, p1, p2, rTop, rBot, mat, segs) {
    const d = new THREE.Vector3().subVectors(p2, p1);
    const len = d.length();
    if (len < 1e-4) return null;
    const geo = new THREE.CylinderGeometry(rTop, rBot, len, segs || 6);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, d.normalize());
    parent.add(mesh);
    return mesh;
  }

  // 生成温润胡桃木纹贴图（细腻柔和，避免噪杂）
  function makeWoodTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#581f2b');
    g.addColorStop(0.5, '#3f1424');
    g.addColorStop(1, '#210f24');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * 128;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(138, 92, 56, 0.24)' : 'rgba(42, 22, 12, 0.26)';
      ctx.lineWidth = 1 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 2.2);
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.anisotropy = 4;
    return tex;
  }

  // 生成底座鎏金铭牌 Canvas 贴图
  function makePlaqueTexture(text) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#f3d07a');
    g.addColorStop(0.5, '#d8a64e');
    g.addColorStop(1, '#9d6d28');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#fff0c2';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, 492, 108);
    ctx.strokeStyle = '#5c3b14';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);
    // 四个装饰铆钉
    for (const [rx, ry] of [[34, 64], [478, 64]]) {
      ctx.fillStyle = '#6c4819';
      ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffeab5';
      ctx.beginPath(); ctx.arc(rx - 2, ry - 2, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#3b240b';
    ctx.font = '900 50px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  // 生成温和径向暖光贴图（雪地暖光池与水面光斑）
  function makeSoftGlowTexture(hexColor, innerAlpha) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    const c = new THREE.Color(hexColor);
    const r = Math.round(c.r * 255), g = Math.round(c.g * 255), b = Math.round(c.b * 255);
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, `rgba(${r},${g},${b},${innerAlpha || 0.72})`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},${(innerAlpha || 0.72) * 0.42})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  }

  // 暮蓝×琥珀金渐变天空穹顶贴图（更深邃通透的跨年蓝夜空 + 地平线暖金暮霞）
  function makeSkyTexture(city) {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 512;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, city.skyTop);
    g.addColorStop(0.30, city.skyMid);
    g.addColorStop(0.45, city.skyMid);
    g.addColorStop(0.51, city.skyHorizon);
    g.addColorStop(0.555, city.horizonGlow);
    g.addColorStop(0.62, city.waterDeep);
    g.addColorStop(1.0, '#0a1428');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 512);
    return new THREE.CanvasTexture(cv);
  }

  // 晶莹弯弯新月牙贴图（替代生硬灰白圆盘）
  function makeCrescentMoonTexture() {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    // 外柔暖金光晕
    const halo = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
    halo.addColorStop(0, 'rgba(255, 232, 175, 0.65)');
    halo.addColorStop(0.45, 'rgba(255, 206, 132, 0.20)');
    halo.addColorStop(1, 'rgba(255, 195, 110, 0.0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 256, 256);

    // 用离屏画布切出干净弯月牙
    const m = document.createElement('canvas');
    m.width = 256; m.height = 256;
    const mc = m.getContext('2d');
    const mg = mc.createLinearGradient(88, 70, 168, 186);
    mg.addColorStop(0, '#fff9e6');
    mg.addColorStop(1, '#ffd98a');
    mc.fillStyle = mg;
    mc.beginPath();
    mc.arc(128, 128, 56, 0, Math.PI * 2);
    mc.fill();
    mc.globalCompositeOperation = 'destination-out';
    mc.beginPath();
    mc.arc(154, 112, 48, 0, Math.PI * 2);
    mc.fill();
    ctx.drawImage(m, 0, 0);
    return new THREE.CanvasTexture(cv);
  }

  // 构建可独立摇晃的胡桃木底座 + 鎏金铭牌 + 球内雪床
  function buildGlobeBase(city) {
    const group = new THREE.Group();
    const woodTex = makeWoodTexture();
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex, roughness: 0.48, metalness: 0.08
    });
    const brassMat=Atelier.metal();
    const darkBrassMat = new THREE.MeshStandardMaterial({
      color: 0xb08135, roughness: 0.36, metalness: 0.6
    });

    // 车削胡桃木多层弧形底座（中心凹槽顺畅承接球内雪垫，铭牌略微加大更醒目）
    const profile = [
      new THREE.Vector2(0.0, -0.96),
      new THREE.Vector2(2.68, -0.96),
      new THREE.Vector2(2.66, -0.82),
      new THREE.Vector2(2.48, -0.74),
      new THREE.Vector2(2.38, -0.46),
      new THREE.Vector2(2.26, -0.26),
      new THREE.Vector2(2.12, -0.06),
      new THREE.Vector2(2.16, 0.08),
      new THREE.Vector2(2.02, 0.12),
      new THREE.Vector2(1.75, 0.02),
      new THREE.Vector2(0.0, -0.02)
    ];
    const baseGeo = new THREE.LatheGeometry(profile, 144);
    const enamel=new THREE.ShaderMaterial({uniforms:{clock:Atelier.tick},vertexShader:`
    varying vec3 P;varying vec3 N;void main(){
      P=position;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,fragmentShader:`
    varying vec3 P;varying vec3 N;uniform float clock;
    void main(){
      vec3 n=normalize(N);float a=atan(P.x,P.z);
      float wave=.5+.5*cos(a*12.);
      float k=pow(max(0.,cos(a*6.-clock*.24)),8.);
      float trim=step(.72,-P.y)+step(-.15,P.y);
      vec3 blue=vec3(.019,.052,.245)+vec3(.04,.13,.36)*k+vec3(.029,.015,.093)*wave;
      vec3 gold=vec3(.67,.265,.016)+vec3(.59,.65,.21)*(.52+.43*sin(a*8.)+.26*sin(P.y*56.));
      float box=pow(abs(sin(a*5.+.6)),42.);
      vec3 c=mix(blue,gold,trim)+box*vec3(.81,.8,.59)*(.17+.45*trim);
      c+=vec3(1.,.58,.09)*.45*(exp(-abs(P.y+.15)*15.)+exp(-abs(P.y+.74)*20.));
      gl_FragColor=vec4(c,1.);
    }`});
    const baseMesh = new THREE.Mesh(baseGeo, enamel);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // 上下黄铜箍环
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(2.14, 0.075, 16, 104), brassMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = 0.05;
    group.add(topRing);

    const midRing = new THREE.Mesh(new THREE.TorusGeometry(2.40, 0.035, 12, 104), brassMat);
    midRing.rotation.x = Math.PI / 2;
    midRing.position.y = -0.52;
    group.add(midRing);

    const botRing = new THREE.Mesh(new THREE.TorusGeometry(2.67, 0.065, 12, 128), brassMat);
    botRing.rotation.x = Math.PI / 2;
    botRing.position.y = -0.88;
    group.add(botRing);

    // 底部 8 颗金色装饰铆钉
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
      rivet.position.set(Math.sin(a) * 2.48, -0.74, Math.cos(a) * 2.48);
      group.add(rivet);
    }

    // 鎏金城市铭牌（正前方弧面贴合，无小人遮挡完整亮相！）
    const plaqueTex = makePlaqueTexture(city.landmarkTitle);
    const plaqueMat=new THREE.MeshBasicMaterial({map:plaqueTex});
    const plaqueGeo = new THREE.CylinderGeometry(2.44, 2.48, 0.44, 28, 1, true, -0.42, 0.84);
    const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueMesh.position.y = -0.35;
    group.add(plaqueMesh);

    // 底座铭牌外金框
    const frameMat = brassMat;
    for (const fy of [-0.13, -0.57]) {
      const bar = new THREE.Mesh(new THREE.TorusGeometry(2.46, 0.026, 8, 28, 0.86), frameMat);
      bar.rotation.x = Math.PI / 2;
      bar.rotation.z = Math.PI / 2 - 0.43;
      bar.position.y = fy;
      group.add(bar);
    }

    // 球内底层扁平柔和月光积雪垫（紧贴木座凹槽，绝不遮挡 2017/2018 球体！）
    // V4.2：球内雪垫压暗一档 + 中心→边缘柔和渐暗 + 细碎闪烁（不再是全画面最亮块）
    const snowBedMat = new THREE.MeshStandardMaterial({
      color: 0x103582, roughness: 0.74, metalness: 0.02,
      emissive: 0x10162a, emissiveIntensity: 0.1
    });
    snowBedMat.onBeforeCompile = (shader) => {
      shader.uniforms.clock = Atelier.tick;
      shader.vertexShader = 'varying vec3 bedP;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n bedP = position;');
      shader.fragmentShader = 'varying vec3 bedP;\nuniform float clock;\n' + shader.fragmentShader.replace('#include <tonemapping_fragment>', `
        float rr = length(bedP.xz) / 1.94;
        gl_FragColor.rgb *= mix(1.0, 0.62, smoothstep(0.15, 1.0, rr));
        vec2 cell = floor(bedP.xz * 46.0);
        float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float tw = step(0.972, h) * (0.35 + 0.65 * max(0.0, sin(clock * 2.6 + h * 60.0)));
        gl_FragColor.rgb += tw * vec3(0.62, 0.66, 0.78) * step(0.0, bedP.y);
        #include <tonemapping_fragment>`);
    };
    const snowBed = new THREE.Mesh(new THREE.CylinderGeometry(1.94, 1.88, 0.10, 48), snowBedMat);
    snowBed.position.y = 0.04;
    snowBed.receiveShadow = true;
    group.add(snowBed);

    // 边缘微微隆起的一圈柔软雪堆（略暗，收住雪垫边缘）
    const snowRimMat = new THREE.MeshStandardMaterial({
      color: 0x063283, roughness: 0.74, metalness: 0.02,
      emissive: 0x10162a, emissiveIntensity: 0.1
    });
    const snowRim = new THREE.Mesh(new THREE.TorusGeometry(1.80, 0.085, 10, 36), snowRimMat);
    snowRim.rotation.x = Math.PI / 2;
    snowRim.position.y = 0.07;
    snowRim.scale.set(1, 1, 0.52);
    group.add(snowRim);

    return {
      group,
      plaqueMesh,
      setPlaqueText(text) {
        const t = makePlaqueTexture(text);
        if (plaqueMesh.material.map) plaqueMesh.material.map.dispose();
        plaqueMesh.material.map = t;
        plaqueMesh.material.needsUpdate = true;
      }
    };
  }

  // 构建 1 栋北欧尖顶暖光小屋
  function createCottage(scale, wallHex, roofHex, snowMat, woodMat, glowTex) {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.64, metalness: 0.04 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.58, metalness: 0.06 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd578 });
    const frameMat = woodMat;

    const w = 0.68, h = 0.50, d = 0.58;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // 双坡屋顶 + 积雪厚顶
    const roofGeo = new THREE.ConeGeometry(0.56, 0.44, 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = h + 0.21;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1, 0.96);
    roof.castShadow = true;
    g.add(roof);

    const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.53, 0.30, 4), snowMat);
    roofSnow.position.y = h + 0.28;
    roofSnow.rotation.y = Math.PI / 4;
    roofSnow.scale.set(1.02, 1, 0.94);
    g.add(roofSnow);

    // 小烟囱 + 烟囱雪帽 + 袅袅炊烟锚点（点亮的小屋冒细白烟）
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.11), roofMat);
    chim.position.set(0.16, h + 0.26, -0.06);
    g.add(chim);
    const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.15), snowMat);
    chimCap.position.set(0.16, h + 0.40, -0.06);
    g.add(chimCap);

    // 柔和烟囱白烟泡（3 朵循环袅袅上升，不挡景、有烟火气）
    const smokePuffs = [];
    const puffGeo = new THREE.SphereGeometry(0.065, 8, 6);
    for (let s = 0; s < 3; s++) {
      const pm = new THREE.MeshBasicMaterial({
        color: 0xeef3ff, transparent: true, opacity: 0, depthWrite: false
      });
      const puff = new THREE.Mesh(puffGeo, pm);
      puff.position.set(0.16, h + 0.46, -0.06);
      g.add(puff);
      smokePuffs.push({ mesh: puff, mat: pm, phase: s / 3 });
    }

    // 拱门
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.04), frameMat);
    door.position.set(0, 0.12, d / 2 + 0.01);
    g.add(door);

    // 发光暖窗（前、左、右）
    const windows = [];
    const winDefs = [
      [-0.20, 0.28, d / 2 + 0.016, 0],
      [ 0.20, 0.28, d / 2 + 0.016, 0],
      [ w / 2 + 0.016, 0.27, 0, Math.PI / 2],
      [-w / 2 - 0.016, 0.27, 0, -Math.PI / 2],
      [0, h + 0.14, d / 2 - 0.07, 0]
    ];
    for (const [wx, wy, wz, ry] of winDefs) {
      const m = winMat.clone();
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.14), m);
      pane.position.set(wx, wy, wz);
      pane.rotation.y = ry;
      g.add(pane);
      windows.push(m);
    }

    // 门前雪地暖光池（紧贴地面，castShadow=false 防黑边）
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowTex, transparent: true, opacity: 0.42,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.05), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.025, d / 2 + 0.28);
    g.add(pool);

    g.scale.setScalar(scale);
    return { group: g, windows, poolMat, wallMat, smokePuffs, chimBaseY: h + 0.46 };
  }

  // 构建微缩分层松树（带雪帽）
  function createPineTree(scale, snowMat) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.075, 0.26, 7),
      new THREE.MeshStandardMaterial({ color: 0x5c3a25, roughness: 0.8 })
    );
    trunk.position.y = 0.13;
    g.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2c5c4a, roughness: 0.66, metalness: 0.02 });
    const layers = [
      [0.36, 0.40, 0.36],
      [0.29, 0.36, 0.60],
      [0.20, 0.32, 0.82]
    ];
    for (const [r, h, y] of layers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), leafMat);
      cone.position.y = y;
      cone.castShadow = true;
      g.add(cone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.82, h * 0.42, 7), snowMat);
      cap.position.y = y + h * 0.22;
      g.add(cap);
    }
    g.scale.setScalar(scale);
    return g;
  }

  // 构建复古暖金街灯柱
  function createLamp(glowTex) {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d3548, roughness: 0.45, metalness: 0.55 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.72, 6), poleMat);
    pole.position.y = 0.36;
    g.add(pole);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), bulbMat);
    bulb.position.y = 0.74;
    g.add(bulb);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.07, 6), poleMat);
    cap.position.y = 0.81;
    g.add(cap);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85),
      new THREE.MeshBasicMaterial({
        map: glowTex, transparent: true, opacity: 0.46, depthWrite: false, blending: THREE.AdditiveBlending
      })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.022;
    g.add(pool);
    return { group: g, bulbMat, poolMat: pool.material };
  }

  // 构建 4 座精细 3D 城市地标
  function buildLandmark(cityId, glowTex) {
    const root = new THREE.Group();
    const warmLights = [];
    const animated = {};
    // V4.2：每座地标拆成左右两组（parts），由 layout() 按屏幕宽高比缩放/内收，保证轮廓完整不被画面边缘裁掉
    const parts = [];

    // Photographic skyline owns these pixels. Avoid building a second set of occluded meshes.
    if(Atelier.panorama) return {group:root,warmLights,animated,parts};
    const creamShellMat = new THREE.MeshStandardMaterial({
      color: 0xf9f1e2, roughness: 0.38, metalness: 0.06,
      emissive: 0x7a5733, emissiveIntensity: 0.18, side: THREE.DoubleSide
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c870, roughness: 0.30, metalness: 0.55,
      emissive: 0x6b4514, emissiveIntensity: 0.25
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xc2b9ae, roughness: 0.46, metalness: 0.42
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0x3b445c, roughness: 0.7, metalness: 0.08
    });
    const glassWarmMat = new THREE.MeshBasicMaterial({ color: 0xffcf7a });

    if (cityId === 'sydney') {
      // ===== 首站悉尼（发朋友圈级精致）：歌剧院 + 海港大桥 =====
      // 1) 悉尼歌剧院（右后方海港岬角）
      const opera = new THREE.Group();
      opera.position.set(3.25, -1.04, -5.85);
      opera.rotation.y = -0.36;

      // 阶梯式花岗岩基座 + 暖金轮廓灯带
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.34, 1.85), darkStoneMat);
      plinth.position.y = 0.17;
      opera.add(plinth);
      const stepTrim = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.06, 1.92), goldMat);
      stepTrim.position.y = 0.34;
      opera.add(stepTrim);
      // 基座前排暖黄灯窗
      for (let i = -7; i <= 7; i++) {
        const lm = glassWarmMat.clone();
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.10), lm);
        win.position.set(i * 0.22, 0.18, 0.935);
        opera.add(win);
        warmLights.push(lm);
      }

      // 标志性风帆贝壳函数（自定义弧形弯曲双面贝壳 + 暖金肋线）
      function addSailShell(sx, sy, sz, h, w, dir, depthOffset) {
        const sGroup = new THREE.Group();
        const shape = new THREE.Shape();
        shape.moveTo(-w * 0.42, 0);
        shape.quadraticCurveTo(-w * 0.46, h * 0.56, w * 0.58 * dir, h);
        shape.quadraticCurveTo(w * 0.16 * dir, h * 0.46, w * 0.32, 0);
        shape.closePath();
        const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
          depth: 0.42, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2
        });
        const mesh = new THREE.Mesh(extrudeGeo, creamShellMat);
        mesh.position.z = -0.21;
        sGroup.add(mesh);

        // 贝壳内侧暖琥珀玻璃幕墙
        const innerGlass = new THREE.Mesh(
          new THREE.PlaneGeometry(w * 0.52, h * 0.36),
          new THREE.MeshBasicMaterial({ color: 0xffd07a, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
        );
        innerGlass.position.set(-w * 0.08 * dir, h * 0.19, 0.23);
        innerGlass.rotation.y = dir * 0.18;
        sGroup.add(innerGlass);
        warmLights.push(innerGlass.material);

        // 金色弧脊饰条
        const curvePts = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          const bx = -w * 0.42 * (1 - t) * (1 - t) + 2 * (-w * 0.46) * (1 - t) * t + (w * 0.58 * dir) * t * t;
          const by = 0 + 2 * (h * 0.56) * (1 - t) * t + h * t * t;
          curvePts.push(new THREE.Vector3(bx, by, 0.26));
        }
        const ridgeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 14, 0.022, 6, false);
        sGroup.add(new THREE.Mesh(ridgeGeo, goldMat));

        sGroup.position.set(sx, sy, sz + (depthOffset || 0));
        opera.add(sGroup);
      }

      // 主厅一组（4 瓣高低错落）
      addSailShell(-0.98, 0.34, 0.05, 1.38, 1.05, -1, 0.05);
      addSailShell(-0.42, 0.34, 0.12, 1.98, 1.24, -1, 0.16);
      addSailShell( 0.22, 0.34, 0.10, 1.62, 1.12, -1, 0.08);
      addSailShell( 0.76, 0.34, 0.04, 1.12, 0.88, -1, 0.0);
      // 音乐厅副组（2 瓣反向）
      addSailShell( 1.08, 0.34, -0.22, 1.24, 0.96, 1, -0.18);
      addSailShell( 0.52, 0.34, -0.32, 0.88, 0.78, 1, -0.24);
      root.add(opera);

      // 2) 悉尼海港大桥（横跨左后方，Quaternion 精确直连钢桁架与吊杆）
      const bridge = new THREE.Group();
      bridge.position.set(-2.35, -1.04, -7.25);
      bridge.rotation.y = 0.22;

      const archSpan = 6.2;
      const deckY = 1.05;
      // 桥墩双花岗岩石塔（左右两端）
      for (const sx of [-archSpan / 2 - 0.35, archSpan / 2 + 0.35]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.55, 0.76), darkStoneMat);
        pylon.position.set(sx, 1.275, 0);
        bridge.add(pylon);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.86), goldMat);
        cap.position.set(sx, 2.56, 0);
        bridge.add(cap);
        // 桥塔拱窗微暖灯
        const pw = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.42), glassWarmMat);
        pw.position.set(sx, 1.85, 0.39);
        bridge.add(pw);
      }

      // 水平钢桥面 + 暖金车流光点
      const deck = new THREE.Mesh(new THREE.BoxGeometry(archSpan + 1.4, 0.14, 0.48), steelMat);
      deck.position.y = deckY;
      bridge.add(deck);
      for (let i = -14; i <= 14; i++) {
        const dl = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), glassWarmMat);
        dl.position.set(i * 0.22, deckY + 0.09, 0.25);
        bridge.add(dl);
      }

      // 上下双弧钢拱 + 竖向拉杆（严格直连起终点！）
      const segs = 16;
      const topPts = [];
      const botPts = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = (u - 0.5) * archSpan;
        const arc = 1 - Math.pow((u - 0.5) * 2, 2);
        const yBot = deckY + 0.05 + arc * 1.98;
        const yTop = yBot + 0.32 + (1 - arc) * 0.48;
        topPts.push(new THREE.Vector3(x, yTop, 0));
        botPts.push(new THREE.Vector3(x, yBot, 0));
      }
      for (let i = 0; i < segs; i++) {
        for (const zOff of [-0.18, 0.18]) {
          const pB1 = botPts[i].clone(); pB1.z = zOff;
          const pB2 = botPts[i + 1].clone(); pB2.z = zOff;
          const pT1 = topPts[i].clone(); pT1.z = zOff;
          const pT2 = topPts[i + 1].clone(); pT2.z = zOff;
          addBeam(bridge, pB1, pB2, 0.038, 0.038, steelMat);
          addBeam(bridge, pT1, pT2, 0.032, 0.032, goldMat);
          addBeam(bridge, pB1, pT1, 0.022, 0.022, steelMat);
          // 交叉斜桁架杆
          addBeam(bridge, pB1, pT2, 0.016, 0.016, steelMat);
        }
        // 竖向吊杆连接桥面与拱顶
        if (i > 0 && i < segs) {
          addBeam(bridge,
            new THREE.Vector3(botPts[i].x, deckY, 0.18),
            new THREE.Vector3(botPts[i].x, botPts[i].y, 0.18),
            0.014, 0.014, goldMat
          );
          addBeam(bridge,
            new THREE.Vector3(botPts[i].x, deckY, -0.18),
            new THREE.Vector3(botPts[i].x, botPts[i].y, -0.18),
            0.014, 0.014, steelMat
          );
        }
      }
      root.add(bridge);

      // 岸边微缩摩天轮（右更远处，点亮跨年氛围；竖屏放不下时隐藏）
      const wheelRoot = new THREE.Group();
      wheelRoot.position.set(5.4, -1.05, -7.2);
      const wheelGroup = new THREE.Group();
      wheelGroup.position.y = 1.2;
      wheelRoot.add(wheelGroup);
      const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.04, 8, 28), goldMat);
      wheelGroup.add(wheelRim);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        addBeam(wheelGroup, new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0), 0.012, 0.012, goldMat);
        const pod = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), glassWarmMat);
        pod.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0);
        wheelGroup.add(pod);
      }
      const wStand1 = new THREE.Vector3(-0.55, 0, 0);
      const wStand2 = new THREE.Vector3(0.55, 0, 0);
      const wCenter = new THREE.Vector3(0, 1.2, 0);
      addBeam(wheelRoot, wStand1, wCenter, 0.03, 0.045, steelMat);
      addBeam(wheelRoot, wStand2, wCenter, 0.03, 0.045, steelMat);
      animated.wheel = wheelGroup;
      root.add(wheelRoot);
      parts.push({ group: opera, side: 1, inner: 0.9 }, { group: bridge, side: -1, inner: 0.0 }, { group: wheelRoot, side: 1, inner: 3.0, optional: true });

    } else if (cityId === 'shanghai') {
      // ===== 上海：东方明珠 + 外滩钟楼天际线 =====
      const pearl = new THREE.Group();
      pearl.position.set(3.25, -1.04, -5.9);
      const pearlMat = new THREE.MeshStandardMaterial({
        color: 0xe6a0b4, roughness: 0.25, metalness: 0.48,
        emissive: 0x7e2d48, emissiveIntensity: 0.35
      });
      const towerMat = new THREE.MeshStandardMaterial({
        color: 0xdccbc0, roughness: 0.42, metalness: 0.28
      });
      // 下斜撑三脚（直连）
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.3;
        addBeam(pearl, new THREE.Vector3(Math.cos(a) * 0.86, 0, Math.sin(a) * 0.86), new THREE.Vector3(Math.cos(a) * 0.22, 1.35, Math.sin(a) * 0.22), 0.055, 0.085, towerMat);
        addBeam(pearl, new THREE.Vector3(Math.cos(a) * 0.16, 1.35, Math.sin(a) * 0.16), new THREE.Vector3(Math.cos(a) * 0.14, 3.0, Math.sin(a) * 0.14), 0.045, 0.045, towerMat);
      }
      // 三颗珍珠发光球体 + 光环
      const sBot = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 22), pearlMat);
      sBot.position.y = 1.38; pearl.add(sBot);
      const sMid = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), pearlMat);
      sMid.position.y = 3.02; pearl.add(sMid);
      const sTop = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), goldMat);
      sTop.position.y = 3.85; pearl.add(sTop);
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.03, 8, 28), goldMat);
      ring1.rotation.x = Math.PI / 2; ring1.position.y = 1.38; pearl.add(ring1);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.045, 1.45, 8), goldMat);
      spire.position.y = 3.9; pearl.add(spire);
      root.add(pearl);

      // 外滩复古建筑群（左后方）
      const bund = new THREE.Group();
      bund.position.set(-3.2, -1.04, -6.3);
      const bSpecs = [
        [-1.4, 1.1, 1.65, 0.9], [-0.2, 0.9, 2.35, 0.85], [0.9, 1.0, 1.55, 0.9], [2.0, 0.85, 2.85, 0.85]
      ];
      for (const [bx, bw, bh, bd] of bSpecs) {
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), darkStoneMat);
        bldg.position.set(bx, bh / 2, 0);
        bund.add(bldg);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.06, 0.07, bd + 0.06), goldMat);
        trim.position.set(bx, bh, 0);
        bund.add(trim);
        for (let r = 0; r < 5; r++) {
          for (let c = -1; c <= 1; c++) {
            const wm = glassWarmMat.clone();
            const w = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.16), wm);
            w.position.set(bx + c * 0.24, 0.32 + r * 0.30, bd / 2 + 0.01);
            if (0.32 + r * 0.30 < bh - 0.18) { bund.add(w); warmLights.push(wm); }
          }
        }
      }
      // 钟塔尖顶
      const dome = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 4), goldMat);
      dome.position.set(-0.2, 2.63, 0);
      dome.rotation.y = Math.PI / 4;
      bund.add(dome);
      const clock = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), glassWarmMat);
      clock.position.set(-0.2, 2.15, 0.44);
      bund.add(clock);
      root.add(bund);
      parts.push({ group: pearl, side: 1, inner: 0.9 }, { group: bund, side: -1, inner: 0.6 });

    } else if (cityId === 'paris') {
      // ===== 巴黎：埃菲尔铁塔 + 塞纳河暖灯拱桥 =====
      const tower = new THREE.Group();
      tower.position.set(3.2, -1.04, -6.0);
      const ironMat = new THREE.MeshStandardMaterial({
        color: 0xd9a86c, roughness: 0.38, metalness: 0.48,
        emissive: 0x5c3c16, emissiveIntensity: 0.25
      });
      const levels = [
        [0.0, 1.05], [1.1, 0.62], [2.25, 0.34], [3.6, 0.14], [4.55, 0.05]
      ];
      for (let l = 0; l < levels.length - 1; l++) {
        const [y1, r1] = levels[l], [y2, r2] = levels[l + 1];
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + Math.PI / 4;
          const aNext = (i + 1) * Math.PI / 2 + Math.PI / 4;
          const p1 = new THREE.Vector3(Math.cos(a) * r1, y1, Math.sin(a) * r1);
          const p2 = new THREE.Vector3(Math.cos(a) * r2, y2, Math.sin(a) * r2);
          const p1n = new THREE.Vector3(Math.cos(aNext) * r1, y1, Math.sin(aNext) * r1);
          const p2n = new THREE.Vector3(Math.cos(aNext) * r2, y2, Math.sin(aNext) * r2);
          addBeam(tower, p1, p2, 0.045, 0.068, ironMat);
          // 交叉桁架斜杆
          addBeam(tower, p1, p2n, 0.022, 0.022, goldMat);
          addBeam(tower, p1n, p2, 0.022, 0.022, goldMat);
        }
        if (l < 3) {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(r2 * 1.85, 0.12, r2 * 1.85), goldMat);
          deck.position.y = y2;
          tower.add(deck);
        }
      }
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), glassWarmMat);
      beacon.position.y = 4.68;
      tower.add(beacon);
      // 塔尖极柔和暖金双光束（羽化精灵贴图取代生硬喇叭锥体）
      const beamTex = makeSoftGlowTexture('#ffe2a0', 0.45);
      const beamGroup = new THREE.Group();
      beamGroup.position.y = 4.68;
      for (const s of [-1, 1]) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: beamTex, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending
        }));
        sp.scale.set(3.8, 0.55, 1);
        sp.position.x = s * 1.65;
        beamGroup.add(sp);
      }
      animated.beacon = beamGroup;
      tower.add(beamGroup);
      root.add(tower);

      // 塞纳河左后方暖灯拱桥
      const bridge = new THREE.Group();
      bridge.position.set(-3.1, -1.04, -6.2);
      const stoneDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 0.72), creamShellMat);
      stoneDeck.position.y = 0.85;
      bridge.add(stoneDeck);
      for (let i = -3; i <= 3; i++) {
        const lamp = createLamp(glowTex);
        lamp.group.position.set(i * 0.54, 0.99, 0.28);
        lamp.group.scale.setScalar(0.55);
        bridge.add(lamp.group);
      }
      root.add(bridge);
      parts.push({ group: tower, side: 1, inner: 0.9 }, { group: bridge, side: -1, inner: 0.6 });

    } else if (cityId === 'tokyo') {
      // ===== 东京：红白暖橙东京塔 + 夜樱枝冠与鸟居 =====
      const tower = new THREE.Group();
      tower.position.set(3.2, -1.04, -6.0);
      const redMat = new THREE.MeshStandardMaterial({
        color: 0xe86d4c, roughness: 0.38, metalness: 0.22,
        emissive: 0x702818, emissiveIntensity: 0.32
      });
      const levels = [
        [0.0, 1.02], [1.15, 0.60], [1.85, 0.42], [2.95, 0.20], [4.15, 0.06]
      ];
      for (let l = 0; l < levels.length - 1; l++) {
        const [y1, r1] = levels[l], [y2, r2] = levels[l + 1];
        const m = l % 2 === 0 ? redMat : creamShellMat;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + Math.PI / 4;
          const aNext = (i + 1) * Math.PI / 2 + Math.PI / 4;
          const p1 = new THREE.Vector3(Math.cos(a) * r1, y1, Math.sin(a) * r1);
          const p2 = new THREE.Vector3(Math.cos(a) * r2, y2, Math.sin(a) * r2);
          const p1n = new THREE.Vector3(Math.cos(aNext) * r1, y1, Math.sin(aNext) * r1);
          const p2n = new THREE.Vector3(Math.cos(aNext) * r2, y2, Math.sin(aNext) * r2);
          addBeam(tower, p1, p2, 0.05, 0.072, m);
          addBeam(tower, p1, p2n, 0.022, 0.022, m);
          addBeam(tower, p1n, p2, 0.022, 0.022, m);
        }
        if (l === 1 || l === 2) {
          const obs = new THREE.Mesh(new THREE.BoxGeometry(r2 * 2.1, 0.24, r2 * 2.1), creamShellMat);
          obs.position.y = y2;
          tower.add(obs);
          const win = new THREE.Mesh(new THREE.BoxGeometry(r2 * 2.14, 0.09, r2 * 2.14), glassWarmMat);
          win.position.y = y2;
          tower.add(win);
        }
      }
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.85, 8), creamShellMat);
      tip.position.y = 4.5;
      tower.add(tip);
      root.add(tower);

      // 左后方红色鸟居与夜樱树冠
      const shrine = new THREE.Group();
      shrine.position.set(-3.15, -1.04, -5.9);
      const vermilion = new THREE.MeshStandardMaterial({ color: 0xd94f40, roughness: 0.48, metalness: 0.08 });
      for (const sx of [-0.72, 0.72]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.55, 10), vermilion);
        col.position.set(sx, 0.775, 0);
        shrine.add(col);
      }
      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.18), vermilion);
      beamTop.position.y = 1.58; shrine.add(beamTop);
      const beamLow = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.10, 0.14), vermilion);
      beamLow.position.y = 1.24; shrine.add(beamLow);

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b2f24, roughness: 0.85 });
      // 左树干与枝桠稳稳托起夜樱簇（零浮空）
      addBeam(shrine, new THREE.Vector3(-1.45, 0, -0.35), new THREE.Vector3(-1.55, 1.35, -0.35), 0.08, 0.14, trunkMat);
      addBeam(shrine, new THREE.Vector3(-1.48, 0.72, -0.35), new THREE.Vector3(-1.15, 1.65, -0.25), 0.05, 0.08, trunkMat);
      addBeam(shrine, new THREE.Vector3(-1.50, 0.65, -0.35), new THREE.Vector3(-1.85, 1.15, -0.22), 0.045, 0.075, trunkMat);
      // 右树干
      addBeam(shrine, new THREE.Vector3(1.38, 0, -0.35), new THREE.Vector3(1.45, 1.32, -0.35), 0.08, 0.13, trunkMat);

      const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xffb3c9, roughness: 0.56, emissive: 0x6b2844, emissiveIntensity: 0.28 });
      for (const [cx, cy, cz, cr] of [[-1.55, 1.48, -0.35, 0.56], [-1.15, 1.74, -0.25, 0.44], [-1.85, 1.22, -0.22, 0.40], [1.45, 1.38, -0.35, 0.52]]) {
        const blob = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), sakuraMat);
        blob.position.set(cx, cy, cz);
        shrine.add(blob);
      }
      root.add(shrine);
      parts.push({ group: tower, side: 1, inner: 0.9 }, { group: shrine, side: -1, inner: 0.6 });
    }

    return { group: root, warmLights, animated, parts };
  }

  // 构建整套海港舞台、天空、新月、海面、雪岸小镇与城市地标
  function buildWorld(scene, city) {
    const world = new THREE.Group();
    scene.add(world);

    const glowTex = makeSoftGlowTexture('#ffca70', 0.92);
    const snowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(city.snowTint || '#9fb2d4'),
      roughness: 0.86, metalness: 0.02,
      emissive: 0x161f38, emissiveIntensity: 0.12
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b2232, roughness: 0.68 });

    // 1) 暮蓝×琥珀金渐变天空穹顶（大面干净，柔和渐变）
    const sky=Atelier.horizon(scene);
    sky(city);
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.82); // 集中在半球夜空
      const r = 34 + Math.random() * 6;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 1.2;
      starPos[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 4;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff3d4, size: 0.22, transparent: true, opacity: 0.82, depthWrite: false })
    );
    world.add(stars);stars.material.size=.13;

    // 晶莹弯弯新月牙 + 暖金柔晕（右上方天际，不遮挡水晶球）
    const moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeCrescentMoonTexture(), transparent: true, depthWrite: false
      })
    );
    moonSprite.position.set(4.44, 10.48, -18);
    moonSprite.material.fog=false;
    moonSprite.scale.set(3.25, 3.25, 1);
    moonSprite.visible=false;world.add(moonSprite);

    // 2) 城市灯色与水波
    const sea=Atelier.sea(city);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(54, 34), sea);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -1.06, -9.5);
    water.receiveShadow = true;
    water.visible=false;world.add(water);

    // 海面烟花倒影柔光池（烟花炸开时动态移到对应 X 位置闪耀！）
    const reflectionMat = new THREE.MeshBasicMaterial({
      map: makeSoftGlowTexture('#ffd078', 0.65),
      transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const reflection = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 4.8), reflectionMat);
    reflection.rotation.x = -Math.PI / 2;
    reflection.position.set(0, -1.03, -5.8);
    world.add(reflection);

    // 4) 前景环绕雪岸台地（饱满覆盖至竖屏底边，柔和圆弧岛屿，雪球稳稳坐在台地中央）
    snowMat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 terrain;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n terrain=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 terrain;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        float edge=smoothstep(1.8,6.9,length(terrain.xz*vec2(.87,1.)));
        float ice=fract(sin(dot(floor(terrain.xz*124.),vec2(27.163,4.628)))*313.14);
        gl_FragColor.rgb*=mix(vec3(.88,.89,.99),vec3(.27,.36,.57),edge)*(.95+.07*ice);
        gl_FragColor.rgb+=step(.987,ice)*vec3(.37,.44,.49);
        #include <tonemapping_fragment>`);
    };
    const shore = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7.4, 0.72, 64), snowMat);
    shore.position.set(0, -1.32, 1.35);
    shore.scale.set(1.25, 1, 1.05);
    shore.receiveShadow = true;
    shore.material=Atelier.oceanFloor();world.add(shore);

    // 底座接触处柔和深暖阴影环（贴地稳固感）
    const baseShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 6.4),
      new THREE.MeshBasicMaterial({
        map: makeSoftGlowTexture('#0d1226', 0.62), transparent: true, depthWrite: false
      })
    );
    baseShadow.rotation.x = -Math.PI / 2;
    baseShadow.position.set(0, -0.945, 0);
    world.add(baseShadow);

    // 小木栈桥（左侧伸向海港水面，呼应海港小镇细度）
    const pier = new THREE.Group();
    pier.position.set(-4.1, -0.96, -2.55);
    pier.rotation.y = 0.25;
    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.22), woodMat);
      plank.position.set(0, 0.06, -i * 0.26);
      pier.add(plank);
    }
    for (const px of [-0.40, 0.40]) {
      for (const pz of [-0.2, -1.25]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 6), woodMat);
        post.position.set(px, -0.02, pz);
        pier.add(post);
      }
    }
    world.add(pier);

    // 5) 10 栋海港微缩发光小屋（左右雪岸环绕，不遮挡水晶球正面）
    const cottageSpecs = [
      [-3.55, -0.96,  0.45, 0.92, 0.45, '#f2dfca', '#9e4742'],
      [-4.65, -0.96, -0.55, 0.86, 0.68, '#e8e2d8', '#3c5a6e'],
      [-3.25, -0.96, -1.25, 0.78, 0.32, '#f5e8ce', '#7c4c3e'],
      [ 3.55, -0.96,  0.38, 0.94, -0.45, '#f5e4d2', '#425e56'],
      [ 4.68, -0.96, -0.48, 0.88, -0.66, '#efe0cf', '#a65044'],
      [ 3.22, -0.96, -1.32, 0.80, -0.35, '#e8e2dc', '#4b5573'],
      [-5.65, -0.96,  0.55, 0.82, 0.58, '#f0d8c0', '#584b6e'],
      [ 5.65, -0.96,  0.58, 0.84, -0.55, '#f3e5cf', '#8c5338'],
      [-4.40, -0.96,  1.62, 0.78, 0.92, '#eadccf', '#9a5448'],
      [ 4.45, -0.96,  1.58, 0.76, -0.90, '#f4e3cf', '#3c5c64']
    ];
    const cottages = [];
    for (const [cx, cy, cz, sc, ry, wallC, roofC] of cottageSpecs) {
      const c = createCottage(sc, wallC, roofC, snowMat, woodMat, glowTex);
      c.group.position.set(cx, cy, cz);
      c.group.rotation.y = ry;
      world.add(c.group);
      cottages.push(c);
    }

    // 6) 微缩松树与复古暖金街灯
    const treePos = [
      [-5.2, 1.1], [-4.1, 2.3], [-2.85, -0.4], [-3.9, -1.9],
      [ 5.2, 1.2], [ 4.1, 2.35], [ 2.85, -0.35], [ 3.9, -1.9],
      [-5.9, -0.6], [ 5.9, -0.5]
    ];
    for (const [tx, tz] of treePos) {
      const sc=.85+.12*Math.cos(tx*3+tz);
      const pine = createPineTree(sc, snowMat);
      pine.position.set(tx, -0.96, tz);
      world.add(pine);
    }

    const lamps = [];
    const lampPos = [
      [-2.72, 1.55], [2.72, 1.55], [-3.25, 2.25], [3.25, 2.25], [-3.85, -1.75], [3.85, -1.75]
    ];
    for (const [lx, lz] of lampPos) {
      const lp = createLamp(glowTex);
      lp.group.position.set(lx, -0.96, lz);
      world.add(lp.group);
      lamps.push(lp);
    }

    // V4.2 特效 #1：小屋与街灯之间的暖色节日彩灯串（6 串自然下垂弧线 + 暖色小灯泡，合出新年份亮波浪灯！）
    const festoonBulbs = [];
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x2a2438 });
    const bulbGeo = new THREE.SphereGeometry(0.048, 7, 7);
    const bulbPalette = [0xffda75, 0xff9b6a, 0xfff1cc, 0xff8ea8, 0xffe28a];
    const festoonPairs = [
      [new THREE.Vector3(-3.55, -0.22, 0.45), new THREE.Vector3(-2.72, -0.22, 1.55)],
      [new THREE.Vector3(-4.65, -0.25, -0.55), new THREE.Vector3(-3.55, -0.22, 0.45)],
      [new THREE.Vector3(-4.40, -0.30, 1.62), new THREE.Vector3(-3.25, -0.22, 2.25)],
      [new THREE.Vector3( 3.55, -0.22, 0.38), new THREE.Vector3( 2.72, -0.22, 1.55)],
      [new THREE.Vector3( 4.68, -0.25, -0.48), new THREE.Vector3( 3.55, -0.22, 0.38)],
      [new THREE.Vector3( 4.45, -0.30, 1.58), new THREE.Vector3( 3.25, -0.22, 2.25)]
    ];
    for (let sIdx = 0; sIdx < festoonPairs.length; sIdx++) {
      const [pA, pB] = festoonPairs[sIdx];
      const mid = pA.clone().add(pB).multiplyScalar(0.5);
      mid.y -= 0.24;
      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.010, 4, false), wireMat);
      world.add(wire);
      const count = 7;
      for (let b = 1; b <= count; b++) {
        const u = b / (count + 1);
        const pos = curve.getPoint(u);
        const baseHex = bulbPalette[(sIdx * 3 + b) % bulbPalette.length];
        const bMat = new THREE.MeshBasicMaterial({ color: baseHex });
        const mesh = new THREE.Mesh(bulbGeo, bMat);
        mesh.position.copy(pos);
        mesh.position.y -= 0.03;
        world.add(mesh);
        festoonBulbs.push({ mesh, mat: bMat, baseColor: new THREE.Color(baseHex), x: pos.x, phase: sIdx * 1.1 + b * 0.65 });
      }
    }

    // 彩灯与小屋窗灯“从左到右波浪点亮”计时器
    let lightWaveT = -1;
    function triggerLightWave() {
      lightWaveT = 0;
    }

    // 雪岸棱角石头点缀（成组出现）
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x626c84, roughness: 0.78 });
    for (const [rx, rz, rs] of [[-2.95, 2.65, 0.19], [2.95, 2.55, 0.17], [-4.95, 1.9, 0.24], [5.0, 1.85, 0.21]]) {
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), rockMat);
      rk.position.set(rx, -0.92, rz);
      rk.scale.set(1.2, 0.72, 1.0);
      world.add(rk);
    }

    // 7) 城市场景容器（动态切换 4 座城市地标）
    const models=new Map();
    let currentLandmark=buildLandmark(city.id,glowTex);models.set(city.id,currentLandmark);
    currentLandmark.group.visible=false;world.add(currentLandmark.group);

    // V4.2：响应式地标构图。按地标所在深度算出该处可见半宽 hw，
    // 若放不下就等比缩小并向内收，保证左右两组轮廓完整留在画面内（竖屏分站雪球两侧）。
    const CAM_D = 12.65;
    let lastAspect = 0.7, lastField = 10.25;
    function layoutLandmark(lm, aspect, field) {
      if (!lm || !lm.parts) return;
      for (const p of lm.parts) {
        if (!p.info) {
          p.home = p.group.position.clone();
          p.group.scale.setScalar(1);
          p.group.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(p.group);
          p.info = { ext: (box.max.x - box.min.x) / 2, off: (box.min.x + box.max.x) / 2 - p.home.x };
        }
        const ext = p.info.ext;
        const hw = (field * aspect / 2) * (CAM_D - p.home.z) / CAM_D;
        const outer = hw * 0.93;
        const s = Math.max(0.4, Math.min(1, (outer - p.inner) / (2 * ext)));
        const homeCenter = Math.abs(p.home.x + p.info.off);
        const center = Math.min(homeCenter, outer - ext * s);
        p.group.scale.setScalar(s);
        p.group.position.set(p.side * center - p.info.off * s, p.home.y, p.home.z);
        if (p.optional) p.group.visible = s > 0.98 && center >= homeCenter - 0.4;
      }
    }
    function layout(aspect, field) {
      lastAspect = aspect; lastField = field;
      layoutLandmark(currentLandmark, aspect, field);
    }

    function setCity(newCity) {
      sky(newCity);
      sea.uniforms.deep.value.set(newCity.waterDeep);
      sea.uniforms.glow.value.set(newCity.waterGlow);
      snowMat.color.set(newCity.snowTint || '#edf2fa');
      world.remove(currentLandmark.group);
      if(!models.has(newCity.id))models.set(newCity.id,buildLandmark(newCity.id,glowTex));currentLandmark=models.get(newCity.id);
      layoutLandmark(currentLandmark, lastAspect, lastField);
      currentLandmark.group.visible=false;world.add(currentLandmark.group);
    }

    const flashTintCol = new THREE.Color();
    function updateTownGlow(litLevel, flashIntensity, flashX, flashColor, time, isFinale, aspect, dt) {
      const stepDt = dt || 0.016;
      if (lightWaveT >= 0) {
        lightWaveT += stepDt;
        if (lightWaveT > 1.65) lightWaveT = -1;
      }
      // 波浪亮灯前沿 x：从 -6.2 扫到 +6.2
      const waveFrontX = lightWaveT >= 0 ? (-6.2 + (lightWaveT / 1.35) * 12.4) : -999;

      // A higher horizon in the final shot leaves room for the year in sparks.
      moonSprite.position.y = isFinale ? 13.32 : aspect > .51 ? 8.72 : 10.48;
      moonSprite.position.x = Math.max(4.44,Math.min(10.8,aspect*9.0));
      const activeCount = isFinale ? cottages.length : Math.max(3, Math.round(litLevel * cottages.length));
      if (flashColor) flashTintCol.set(flashColor); else flashTintCol.setHex(0xffd078);

      for (let i = 0; i < cottages.length; i++) {
        const c = cottages[i];
        const cx = c.group.position.x;
        const waveHit = lightWaveT >= 0 ? Math.max(0, 1 - Math.abs(cx - waveFrontX) / 2.2) : 0;
        const on = i < activeCount || waveHit > 0.25;
        const breathe = 0.90 + 0.14 * Math.sin(time * 2.1 + i * 1.7);
        const targetB = on ? (breathe + waveHit * 0.55) : 0.34;
        const boost = Math.min(1.55, targetB + flashIntensity * 0.42);
        for (let w = 0; w < c.windows.length; w++) {
          const col = c.windows[w].color;
          col.setRGB(boost * 1.0, boost * 0.80, boost * 0.40);
        }
        // 烟花炸开瞬间小屋墙面被柔和染上一层烟花暖光（特效 #12）
        if (c.wallMat) {
          c.wallMat.emissive.copy(flashTintCol);
          c.wallMat.emissiveIntensity = flashIntensity * 0.26 + waveHit * 0.16;
        }
        // 雪地暖光池轻呼吸（特效 #5）
        const poolPulse = 0.88 + 0.14 * Math.sin(time * 1.9 + i * 1.3);
        c.poolMat.opacity = on ? ((0.54 + litLevel * 0.24) * poolPulse + flashIntensity * 0.22 + waveHit * 0.26) : 0.15;

        // 烟囱袅袅白烟（特效 #2：仅亮灯小屋冒烟，表示屋里有人在过年）
        if (c.smokePuffs) {
          for (let s = 0; s < c.smokePuffs.length; s++) {
            const sp = c.smokePuffs[s];
            if (!on) {
              sp.mat.opacity = 0;
              continue;
            }
            const u = (time * 0.32 + sp.phase + i * 0.17) % 1;
            sp.mesh.position.set(
              0.16 + Math.sin(u * 5.2 + i) * 0.08 + u * 0.09,
              c.chimBaseY + u * 0.68,
              -0.06 + Math.cos(u * 4.0 + i) * 0.04
            );
            sp.mesh.scale.setScalar(0.55 + u * 1.25);
            sp.mat.opacity = Math.sin(u * Math.PI) * 0.34;
          }
        }
      }

      // 彩灯串柔和交替明灭 + 波浪点亮 + 跨年全亮（特效 #1 & #18）
      for (let i = 0; i < festoonBulbs.length; i++) {
        const b = festoonBulbs[i];
        const waveHit = lightWaveT >= 0 ? Math.max(0, 1 - Math.abs(b.x - waveFrontX) / 1.8) : 0;
        const tw = isFinale
          ? (1.15 + 0.25 * Math.sin(time * 6.5 + b.phase))
          : (0.68 + 0.38 * Math.sin(time * 2.4 + b.phase) + waveHit * 0.72 + flashIntensity * 0.35);
        b.mat.color.copy(b.baseColor).multiplyScalar(Math.min(1.5, tw));
        b.mesh.scale.setScalar(1 + waveHit * 0.45 + (isFinale ? 0.18 : 0));
      }

      for (let i = 0; i < lamps.length; i++) {
        const lp = lamps[i];
        lp.poolMat.opacity = (isFinale ? 0.68 : (0.34 + litLevel * 0.24)) + 0.07 * Math.sin(time * 2.6 + i);
      }

      // 地标自身微光呼吸
      for (let i = 0; i < currentLandmark.warmLights.length; i++) {
        const m = currentLandmark.warmLights[i];
        if (m.opacity !== undefined && m.transparent) {
          m.opacity = Math.min(0.95, 0.42 + litLevel * 0.35 + flashIntensity * 0.35);
        }
      }
      if (currentLandmark.animated.wheel) {
        currentLandmark.animated.wheel.rotation.z = time * (isFinale ? 0.42 : 0.18);
      }
      if (currentLandmark.animated.beacon) {
        currentLandmark.animated.beacon.rotation.y = time * 0.55;
      }

      // 海面烟花倒影光斑动态联动
      sea.uniforms.flash.value=flashIntensity;reflection.position.x = (flashX || 0) * 0.8;
      if (flashColor) reflectionMat.color.set(flashColor);
      reflectionMat.opacity = Math.min(0.75, 0.14 + flashIntensity * 0.52);

      // 星光轻闪
      stars.material.opacity = 0.68 + 0.18 * Math.sin(time * 1.7);
    }

    return {
      world,
      setCity,
      layout,
      triggerLightWave,
      updateTownGlow
    };
  }

  global.NY_LANDMARKS = {
    buildGlobeBase: buildGlobeBase,
    buildWorld: buildWorld,
    makeSoftGlowTexture: makeSoftGlowTexture
  };
})(window);

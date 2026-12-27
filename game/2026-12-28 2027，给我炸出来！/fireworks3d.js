// 2027 跨年水晶雪球 V4.2 · 6 种专属三层立体烟花 + 2027 金字烟花 + 合成暖光环与彩纸 + 孔明灯 + 漫天彩带 + 暖金闪雪
// 遵循 feedback.md 第 52 条：短闪光核 + 专属形状主爆 + 垂柳缓降余烬，克制亮度防泛白，所有粒子池严格控上限
(function (global) {
  'use strict';

  function makeGlowDotTexture() {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.24, 'rgba(255,244,214,0.88)');
    g.addColorStop(0.55, 'rgba(255,220,160,0.32)');
    g.addColorStop(1.0, 'rgba(255,200,120,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }

  // 合成扩散柔光环贴图
  function makeSoftRingTexture() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 34, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255,240,190,0)');
    g.addColorStop(0.45, 'rgba(255,232,165,0.68)');
    g.addColorStop(0.72, 'rgba(255,212,125,0.92)');
    g.addColorStop(0.88, 'rgba(255,195,95,0.28)');
    g.addColorStop(1.0, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  }

  // 从文字像素采样生成 3D "2027" 烟花点阵坐标
  function sampleTextPoints(text) {
    const cv = document.createElement('canvas');
    cv.width = 240; cv.height = 96;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 240, 96);
    ctx.fillStyle = '#fff';
    ctx.font = '900 72px "Arial Black", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 120, 50);
    const data = ctx.getImageData(0, 0, 240, 96).data;
    const pts = [];
    for (let y = 0; y < 96; y += 3) {
      for (let x = 0; x < 240; x += 3) {
        if (data[(y * 240 + x) * 4] > 118) {
          pts.push([(x - 120) / 36, (48 - y) / 36, (Math.random() - 0.5) * 0.28]);
        }
      }
    }
    return pts;
  }

  function createFireworkSystem(scene) {
    const dotTex = makeGlowDotTexture();
    const ringTex = makeSoftRingTexture();
    const bursts = [];
    const sparkParticles = [];
    const mergeRings = [];
    const confettiList = [];
    const skyLanterns = [];

    const flashLight = new THREE.PointLight(0xffcf78, 0, 20, 1.45);
    flashLight.position.set(0, 5.2, -2.5);
    scene.add(flashLight);

    // 共享低多边形几何（小星星 + 彩纸薄片 + 孔明灯，极省性能）
    const starGeo = new THREE.OctahedronGeometry(0.085, 0);
    const confettiGeo = new THREE.PlaneGeometry(0.11, 0.065);
    const lanternBodyGeo = new THREE.CylinderGeometry(0.13, 0.095, 0.24, 8, 1, false);
    const lanternCoreGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const lanternRimGeo = new THREE.TorusGeometry(0.092, 0.012, 5, 10);
    const lanternRimMat = new THREE.MeshBasicMaterial({ color: 0x6b3a1c });
    const lanternCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc });

    const text2027Pts = sampleTextPoints('2027');
    let flashIntensity = 0;
    let lastFlashX = 0;
    let lastFlashColor = '#ffd478';

    // 6 种专属三层立体烟花 + kind=6 (2027文字) + kind=7 (黄金菊爆)
    // opts.distant = true 时为远景小烟花（更柔和、不强烈照亮全场、不加垂柳）
    function spawnBurst(x, y, z, kind, primaryHex, scale, opts) {
      // 同屏并发上限护栏（最多 9 朵防卡顿防泛白）
      if (bursts.length >= 9) {
        const old = bursts.shift();
        scene.remove(old.pts);
        if (old.tail) { scene.remove(old.tail); old.tail.geometry.dispose(); old.tail.material.dispose(); }
        if (old.willow) { scene.remove(old.willow); old.willow.geometry.dispose(); old.willow.material.dispose(); }
        old.pts.geometry.dispose(); old.pts.material.dispose();
        scene.remove(old.coreSprite); old.coreSprite.material.dispose();
      }

      const o = opts || {};
      const distant = !!o.distant;
      const sc = scale || 1.0;
      const baseColor = new THREE.Color(primaryHex || '#ffd478');
      const creamColor = new THREE.Color('#fff5dc');
      const goldColor = new THREE.Color('#ffcc57');

      const dirs = [];
      const colors = [];
      const pushPt = (vx, vy, vz, col) => {
        dirs.push(vx, vy, vz);
        colors.push(col.r, col.g, col.b);
      };

      if (kind === 0) {
        // 2021 樱花雨：五瓣立体樱花团 + 缓降花瓣雨
        const count = distant ? 80 : 160;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const ring = 0.72 + 0.28 * Math.cos(5 * a);
          const rad = (0.45 + Math.random() * 0.6) * ring;
          const vz = (Math.random() - 0.5) * 0.52;
          pushPt(Math.sin(a) * rad, Math.cos(a) * rad, vz, i % 4 === 0 ? creamColor : baseColor);
        }
        if (!distant) {
          for (let i = 0; i < 45; i++) {
            pushPt((Math.random() - 0.5) * 2.1, -0.2 - Math.random() * 0.9, (Math.random() - 0.5) * 1.1, creamColor);
          }
        }
      } else if (kind === 1) {
        // 2022 心心相吸：3D 双层玫瑰红金爱心
        const count = distant ? 90 : 170;
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(t), 3) / 15;
          const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15;
          const shell = i % 2 === 0 ? 1.0 : 0.68;
          pushPt(hx * shell * 1.15, hy * shell * 1.15, (Math.random() - 0.5) * 0.36, i % 3 === 0 ? goldColor : baseColor);
        }
      } else if (kind === 2) {
        // 2023 蝶舞：3D 蝴蝶参数曲面双翼
        const count = 190;
        const accent = new THREE.Color('#ffb5df');
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 2;
          const r = (Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) + Math.pow(Math.sin(t / 12), 5)) * 0.34;
          const jitter = 0.86 + Math.random() * 0.25;
          pushPt(Math.sin(t) * r * jitter * 1.25, Math.cos(t) * r * jitter, (Math.random() - 0.5) * 0.4, i % 3 === 0 ? goldColor : i % 2 === 0 ? baseColor : accent);
        }
      } else if (kind === 3) {
        // 2024 火凤凰：橙红琥珀金展翅凤凰剪影 + 上扬羽尾
        const count = 190;
        const ember = new THREE.Color('#ff5e3a');
        for (let i = 0; i < count; i++) {
          const u = i / count;
          if (u < 0.62) {
            const side = i % 2 === 0 ? 1 : -1;
            const k = (u / 0.62);
            const wx = side * (0.2 + k * 1.55);
            const wy = Math.sin(k * Math.PI * 1.15) * 0.72 + (Math.random() - 0.5) * 0.22;
            pushPt(wx, wy, (Math.random() - 0.5) * 0.32, k > 0.65 ? goldColor : ember);
          } else {
            const k = (u - 0.62) / 0.38;
            pushPt((Math.random() - 0.5) * 0.65 * k, -0.15 - k * 1.45, (Math.random() - 0.5) * 0.32, k > 0.5 ? baseColor : creamColor);
          }
        }
      } else if (kind === 4) {
        // 2025 金龙巡游：3D 蜿蜒正弦金龙珠链横扫
        const count = 210;
        for (let i = 0; i < count; i++) {
          const t = i / count;
          const lx = (t - 0.5) * 3.4;
          const ly = Math.sin(t * Math.PI * 3.1) * 0.62 + (Math.random() - 0.5) * 0.14;
          const lz = Math.cos(t * Math.PI * 2.2) * 0.42;
          pushPt(lx, ly, lz, t > 0.85 ? creamColor : i % 3 === 0 ? baseColor : goldColor);
        }
      } else if (kind === 5) {
        // 2026 银河瀑布：紫金奶白双旋臂星云 + 下泻光雨
        const count = 240;
        for (let i = 0; i < count; i++) {
          if (i < 160) {
            const arm = i % 2;
            const rr = Math.sqrt(Math.random()) * 1.45;
            const phi = rr * 2.6 + arm * Math.PI + (Math.random() - 0.5) * 0.35;
            pushPt(Math.cos(phi) * rr, Math.sin(phi) * rr * 0.58 - rr * 0.18, Math.sin(phi) * 0.4, i % 4 === 0 ? goldColor : i % 3 === 0 ? creamColor : baseColor);
          } else {
            pushPt((Math.random() - 0.5) * 2.2, -0.15 - Math.random() * 1.35, (Math.random() - 0.5) * 0.8, creamColor);
          }
        }
      } else if (kind === 6) {
        // 2027 终场金色点阵字样烟花！
        for (const [tx, ty, tz] of text2027Pts) {
          pushPt(tx * 0.40, ty * 0.41, tz * 0.23, Math.random() < 0.35 ? creamColor : goldColor);
        }
      } else {
        // 7：经典多层黄金菊爆（配礼炮、副爆、远景小烟花）
        const count = distant ? 64 : 130;
        for (let i = 0; i < count; i++) {
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const rr = i % 3 === 0 ? 0.58 + Math.random() * 0.25 : 0.92 + Math.random() * 0.24;
          pushPt(
            Math.sin(phi) * Math.cos(theta) * rr,
            Math.cos(phi) * rr,
            Math.sin(phi) * Math.sin(theta) * rr,
            i % 4 === 0 ? creamColor : baseColor
          );
        }
      }

      const n = dirs.length / 3;
      const posArr = new Float32Array(n * 3);
      const colArr = new Float32Array(colors);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

      const mat = new THREE.PointsMaterial({
        size: (kind === 6 ? 0.23 : distant ? 0.18 : 0.255) * sc,
        map: dotTex,
        vertexColors: true,
        transparent: true,
        opacity: distant ? 0.72 : 1.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.position.set(x, y, z);
      scene.add(pts);

      // 第一层：短促暖白闪光核（0.2s 速收防泛白；2027 点阵字进一步克制闪核保证字形从头清晰）
      const coreSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: dotTex, color: creamColor, transparent: true, opacity: distant ? 0.35 : (kind === 6 ? 0.38 : 0.82),
          depthWrite: false, blending: THREE.AdditiveBlending
        })
      );
      coreSprite.position.set(x, y, z);
      coreSprite.scale.set((distant ? 1.4 : kind === 6 ? 1.8 : 2.5) * sc, (distant ? 1.4 : kind === 6 ? 1.8 : 2.5) * sc, 1);
      scene.add(coreSprite);

      // 第二层：流光拖尾
      const tail = kind === 6 ? null : Atelier.tail(dirs, colors, x, y, z, sc);
      if (tail) scene.add(tail);

      // 第三层（V4.2 特效 #11）：金色垂柳缓降余烬（仅主角大烟花带垂柳，克制不发白）
      let willow = null;
      let willowDirs = null;
      if (!distant && kind !== 6 && sc >= 0.85) {
        const wCount = 34;
        const wPos = new Float32Array(wCount * 3);
        const wCol = new Float32Array(wCount * 3);
        willowDirs = new Float32Array(wCount * 3);
        for (let i = 0; i < wCount; i++) {
          const a = (i / wCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
          const elev = (Math.random() - 0.22) * 1.1;
          const rad = 0.65 + Math.random() * 0.65;
          willowDirs[i * 3] = Math.cos(a) * rad;
          willowDirs[i * 3 + 1] = elev * rad;
          willowDirs[i * 3 + 2] = Math.sin(a) * rad * 0.45;
          const wc = i % 3 === 0 ? creamColor : goldColor;
          wCol[i * 3] = wc.r; wCol[i * 3 + 1] = wc.g; wCol[i * 3 + 2] = wc.b;
        }
        const wGeo = new THREE.BufferGeometry();
        wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
        wGeo.setAttribute('color', new THREE.BufferAttribute(wCol, 3));
        const wMat = new THREE.PointsMaterial({
          size: 0.19 * sc, map: dotTex, vertexColors: true,
          transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
        });
        willow = new THREE.Points(wGeo, wMat);
        willow.frustumCulled = false;
        willow.position.set(x, y, z);
        scene.add(willow);
      }

      bursts.push({
        pts, coreSprite, tail, willow, willowDirs, dirs: new Float32Array(dirs), count: n,
        t: 0, life: distant ? 1.55 : (kind === 6 ? 2.15 : 2.35), scale: sc, distant,
        gravity: kind === 0 || kind === 5 ? 0.58 : kind === 6 ? 0.04 : 0.36
      });

      // 非远景烟花才点亮全场暖色闪光（特效 #12）
      if (!distant) {
        flashLight.position.set(x, y, Math.max(-3.0, z));
        flashLight.color.copy(baseColor);
        flashIntensity = Math.min(1.0, flashIntensity + (kind === 6 ? 0.95 : 0.72));
        lastFlashX = x;
        lastFlashColor = primaryHex || '#ffd478';
      }
    }

    // 球内/引线局部金暖火花
    function spawnSparks(x, y, z, hexColor, count) {
      if (sparkParticles.length >= 16) return;
      const n = count || 16;
      const col = new THREE.Color(hexColor || '#ffd878');
      const posArr = new Float32Array(n * 3);
      const velArr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        posArr[i * 3] = x; posArr[i * 3 + 1] = y; posArr[i * 3 + 2] = z;
        const a = Math.random() * Math.PI * 2;
        const sp = 1.2 + Math.random() * 2.4;
        velArr[i * 3] = Math.cos(a) * sp;
        velArr[i * 3 + 1] = Math.sin(a) * sp + 0.8;
        velArr[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.16, map: dotTex, color: col, transparent: true, opacity: 1.0,
        depthWrite: false, blending: THREE.AdditiveBlending
      });
      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      sparkParticles.push({ pts, vel: velArr, count: n, t: 0, life: 0.68 });
    }

    // V4.2 特效 #6 & #15：合成/引线合体时的暖金柔光核 + 扩散光环 + 小星星与彩纸
    function spawnMergeBurst(x, y, z, colorHex, tier) {
      const lvl = Math.max(0, Math.min(10, tier || 1));
      const ringScale = 0.95 + lvl * 0.16;

      // 1) 柔和扩开金光环
      if (mergeRings.length < 10) {
        const ringMat = new THREE.SpriteMaterial({
          map: ringTex, color: new THREE.Color(colorHex || '#ffd978').lerp(new THREE.Color('#ffe8a6'), 0.55),
          transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const ring = new THREE.Sprite(ringMat);
        ring.position.set(x, y, (z || 0) + 0.16);
        ring.scale.set(0.35, 0.35, 1);
        ring.renderOrder = 6;
        scene.add(ring);

        // 瞬态暖金小光核（0.22s 快速消失防泛白）
        const flashMat = new THREE.SpriteMaterial({
          map: dotTex, color: 0xfff3cc, transparent: true, opacity: 0.72,
          depthWrite: false, blending: THREE.AdditiveBlending
        });
        const flash = new THREE.Sprite(flashMat);
        flash.position.set(x, y, (z || 0) + 0.18);
        flash.scale.set(0.75 + lvl * 0.1, 0.75 + lvl * 0.1, 1);
        flash.renderOrder = 6;
        scene.add(flash);

        mergeRings.push({ ring, flash, maxScale: ringScale, t: 0, life: 0.54 });
      }

      // 2) 飞出的小星星多面体与暖色彩纸（低多边形精致尺寸）
      const pieceCount = Math.min(14, 5 + lvl);
      const palette = [colorHex || '#ffd670', '#ffe49e', '#ff9db8', '#fff5dc', '#8ce8c8'];
      for (let i = 0; i < pieceCount; i++) {
        if (confettiList.length >= 110) break;
        const isStar = i % 2 === 0;
        const mat = new THREE.MeshBasicMaterial({
          color: palette[i % palette.length], side: THREE.DoubleSide, transparent: true, opacity: 0.96
        });
        const mesh = new THREE.Mesh(isStar ? starGeo : confettiGeo, mat);
        mesh.position.set(x, y, (z || 0) + 0.18);
        const sc = isStar ? (0.68 + Math.random() * 0.5) : (0.85 + Math.random() * 0.5);
        mesh.scale.setScalar(sc);
        mesh.renderOrder = 6;
        scene.add(mesh);

        const ang = (i / pieceCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const spd = 1.45 + Math.random() * 1.9 + lvl * 0.08;
        confettiList.push({
          mesh, mat,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 1.25,
          vz: (Math.random() - 0.5) * 1.2,
          rx: (Math.random() - 0.5) * 9,
          ry: (Math.random() - 0.5) * 9,
          grav: isStar ? 4.4 : 2.3,
          drag: isStar ? 0.97 : 0.94,
          t: 0,
          life: isStar ? 0.78 : 1.15
        });
      }
    }

    // V4.2 特效 #19：几十盏暖橙色孔明灯从小镇缓缓升上夜空！
    function spawnSkyLanterns(count) {
      const n = count || 34;
      const bodyColors = [0xffa64d, 0xffb85c, 0xff9442, 0xffc470];
      for (let i = 0; i < n; i++) {
        if (skyLanterns.length >= 44) break;
        const g = new THREE.Group();
        const col = bodyColors[i % bodyColors.length];
        const bodyMat = new THREE.MeshBasicMaterial({
          color: col, transparent: true, opacity: 0, depthWrite: false
        });
        const body = new THREE.Mesh(lanternBodyGeo, bodyMat);
        g.add(body);
        const core = new THREE.Mesh(lanternCoreGeo, lanternCoreMat);
        core.position.y = -0.04;
        g.add(core);
        const rim = new THREE.Mesh(lanternRimGeo, lanternRimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.12;
        g.add(rim);

        // 外圈柔和暖橙小晕
        const glowMat = new THREE.SpriteMaterial({
          map: dotTex, color: 0xffb454, transparent: true, opacity: 0,
          depthWrite: false, blending: THREE.AdditiveBlending
        });
        const glow = new THREE.Sprite(glowMat);
        glow.scale.set(0.62, 0.62, 1);
        g.add(glow);

        // 从小镇左右岸线与海港错落升起
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (1.2 + Math.random() * 5.2) + (Math.random() - 0.5) * 1.4;
        const z = -1.8 - Math.random() * 7.2;
        const sc = 0.72 + Math.random() * 0.55;
        g.position.set(x, -0.75 - Math.random() * 1.2, z);
        g.scale.setScalar(sc);
        scene.add(g);

        skyLanterns.push({
          group: g, bodyMat, glowMat,
          vx: (Math.random() - 0.5) * 0.16,
          vy: 0.62 + Math.random() * 0.42,
          phase: Math.random() * Math.PI * 2,
          delay: Math.random() * 2.4,
          t: 0,
          life: 9.5 + Math.random() * 3.0
        });
      }
    }

    // V4.2 特效 #20：跨年漫天 3D 彩带与彩纸缓缓飘落
    function spawnConfettiRain(count) {
      const n = count || 64;
      const palette = ['#ffd66b', '#ff8ea8', '#fff4d6', '#7ce6c2', '#ffa65c', '#c8a8ff'];
      for (let i = 0; i < n; i++) {
        if (confettiList.length >= 130) break;
        const mat = new THREE.MeshBasicMaterial({
          color: palette[i % palette.length], side: THREE.DoubleSide, transparent: true, opacity: 0.95
        });
        const mesh = new THREE.Mesh(confettiGeo, mat);
        mesh.position.set((Math.random() - 0.5) * 9.5, 5.2 + Math.random() * 3.2, -1.6 + Math.random() * 3.8);
        mesh.scale.set(1.2 + Math.random() * 0.9, 1.1 + Math.random() * 1.4, 1);
        mesh.renderOrder = 6;
        scene.add(mesh);
        confettiList.push({
          mesh, mat,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -0.7 - Math.random() * 0.8,
          vz: (Math.random() - 0.5) * 0.3,
          rx: (Math.random() - 0.5) * 6,
          ry: (Math.random() - 0.5) * 7,
          grav: 0.25,
          drag: 0.99,
          sway: Math.random() * Math.PI * 2,
          t: 0,
          life: 4.5 + Math.random() * 2.2
        });
      }
    }

    function update(dt) {
      flashIntensity = Math.max(0, flashIntensity - dt * 1.45);
      flashLight.intensity = flashIntensity * 1.75;

      // 1) 三层立体烟花更新
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.t += dt;
        const k = b.t / b.life;
        if (k >= 1) {
          scene.remove(b.pts);
          if (b.tail) { scene.remove(b.tail); b.tail.geometry.dispose(); b.tail.material.dispose(); }
          if (b.willow) { scene.remove(b.willow); b.willow.geometry.dispose(); b.willow.material.dispose(); }
          b.pts.geometry.dispose();
          b.pts.material.dispose();
          scene.remove(b.coreSprite);
          b.coreSprite.material.dispose();
          bursts.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.exp(-3.4 * b.t);
        if (b.tail) { b.tail.material.uniforms.t.value = b.t; b.tail.material.uniforms.g.value = b.gravity; }
        const pos = b.pts.geometry.attributes.position.array;
        const fall = b.gravity * b.t * b.t;
        for (let j = 0; j < b.count; j++) {
          const idx = j * 3;
          pos[idx] = b.dirs[idx] * ease * 1.85 * b.scale;
          pos[idx + 1] = b.dirs[idx + 1] * ease * 1.85 * b.scale - fall;
          pos[idx + 2] = b.dirs[idx + 2] * ease * 1.85 * b.scale;
        }
        b.pts.geometry.attributes.position.needsUpdate = true;
        const baseOp = b.distant ? 0.72 : 1.0;
        b.pts.material.opacity = baseOp * Math.max(0, (1 - Math.pow(k, 1.8)) * (0.86 + 0.14 * Math.sin(b.t * 32)));

        // 第一层短闪光核速收防泛白
        const coreLife = Math.max(0, 1 - b.t * 5.0);
        b.coreSprite.material.opacity = coreLife * (b.distant ? 0.32 : 0.76);
        b.coreSprite.scale.setScalar((1.0 + b.t * 4.0) * b.scale);

        // 第三层金色垂柳缓降余烬（0.25s 后现身，慢慢垂落闪烁熄灭）
        if (b.willow && b.willowDirs) {
          const wt = Math.max(0, b.t - 0.22);
          const wk = wt / Math.max(0.2, b.life - 0.22);
          const wEase = 1 - Math.exp(-2.1 * wt);
          const wp = b.willow.geometry.attributes.position.array;
          const wn = b.willowDirs.length / 3;
          for (let j = 0; j < wn; j++) {
            const idx = j * 3;
            wp[idx] = b.willowDirs[idx] * wEase * 1.65 * b.scale;
            wp[idx + 1] = b.willowDirs[idx + 1] * wEase * 1.45 * b.scale - 0.82 * wt * wt;
            wp[idx + 2] = b.willowDirs[idx + 2] * wEase * 1.5 * b.scale;
          }
          b.willow.geometry.attributes.position.needsUpdate = true;
          const fadeIn = Math.min(1, wt * 4.5);
          const fadeOut = Math.max(0, 1 - Math.pow(wk, 1.5));
          b.willow.material.opacity = fadeIn * fadeOut * (0.68 + 0.26 * Math.sin(b.t * 24 + i));
        }
      }

      // 2) 火花粒子更新
      for (let i = sparkParticles.length - 1; i >= 0; i--) {
        const s = sparkParticles[i];
        s.t += dt;
        const k = s.t / s.life;
        if (k >= 1) {
          scene.remove(s.pts);
          s.pts.geometry.dispose();
          s.pts.material.dispose();
          sparkParticles.splice(i, 1);
          continue;
        }
        const pos = s.pts.geometry.attributes.position.array;
        for (let j = 0; j < s.count; j++) {
          const idx = j * 3;
          s.vel[idx + 1] -= 4.2 * dt;
          pos[idx] += s.vel[idx] * dt;
          pos[idx + 1] += s.vel[idx + 1] * dt;
          pos[idx + 2] += s.vel[idx + 2] * dt;
        }
        s.pts.geometry.attributes.position.needsUpdate = true;
        s.pts.material.opacity = 1 - k;
      }

      // 3) 合成柔光环更新
      for (let i = mergeRings.length - 1; i >= 0; i--) {
        const mr = mergeRings[i];
        mr.t += dt;
        const k = mr.t / mr.life;
        if (k >= 1) {
          scene.remove(mr.ring); mr.ring.material.dispose();
          scene.remove(mr.flash); mr.flash.material.dispose();
          mergeRings.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.pow(1 - k, 2.6);
        const sc = 0.35 + ease * mr.maxScale;
        mr.ring.scale.set(sc, sc, 1);
        mr.ring.material.opacity = Math.max(0, (1 - k) * 0.82);
        mr.flash.material.opacity = Math.max(0, (1 - mr.t * 4.8) * 0.72);
      }

      // 4) 3D 小星星 & 飘落彩纸更新
      for (let i = confettiList.length - 1; i >= 0; i--) {
        const c = confettiList[i];
        c.t += dt;
        const k = c.t / c.life;
        if (k >= 1) {
          scene.remove(c.mesh);
          c.mat.dispose();
          confettiList.splice(i, 1);
          continue;
        }
        c.vy -= c.grav * dt;
        c.vx *= c.drag;
        c.vz *= c.drag;
        const swayX = c.sway !== undefined ? Math.sin(c.t * 2.8 + c.sway) * 0.45 * dt : 0;
        c.mesh.position.x += c.vx * dt + swayX;
        c.mesh.position.y += c.vy * dt;
        c.mesh.position.z += c.vz * dt;
        c.mesh.rotation.x += c.rx * dt;
        c.mesh.rotation.y += c.ry * dt;
        c.mat.opacity = k > 0.65 ? Math.max(0, 1 - (k - 0.65) / 0.35) : 0.96;
      }

      // 5) 几十盏暖橙孔明灯缓缓升空（特效 #19）
      for (let i = skyLanterns.length - 1; i >= 0; i--) {
        const l = skyLanterns[i];
        l.t += dt;
        if (l.t < l.delay) continue;
        const age = l.t - l.delay;
        const k = age / l.life;
        if (k >= 1) {
          scene.remove(l.group);
          l.bodyMat.dispose();
          l.glowMat.dispose();
          skyLanterns.splice(i, 1);
          continue;
        }
        l.group.position.x += (l.vx + Math.sin(age * 1.1 + l.phase) * 0.14) * dt;
        l.group.position.y += l.vy * dt;
        l.group.rotation.z = Math.sin(age * 1.6 + l.phase) * 0.10;
        const fade = Math.min(1, age * 1.4) * (k > 0.78 ? Math.max(0, 1 - (k - 0.78) / 0.22) : 1);
        const flicker = 0.88 + 0.12 * Math.sin(age * 7.5 + l.phase);
        l.bodyMat.opacity = fade * 0.90;
        l.glowMat.opacity = fade * 0.42 * flicker;
      }
    }

    function clear() {
      for (const b of bursts) b.t = b.life;
      for (const s of sparkParticles) s.t = s.life;
      for (const mr of mergeRings) mr.t = mr.life;
      for (const c of confettiList) c.t = c.life;
      for (const l of skyLanterns) l.t = l.delay + l.life;
      flashIntensity = 0;
      update(0.01);
    }

    return {
      spawnBurst,
      spawnSparks,
      spawnMergeBurst,
      spawnSkyLanterns,
      spawnConfettiRain,
      update,
      clear,
      getFlash: () => ({ intensity: flashIntensity, x: lastFlashX, color: lastFlashColor })
    };
  }

  // 构建漫天真 3D 飘雪（含暖金细闪雪花、狂热金色亮片与摇雪球金粉狂舞！特效 #5 / #8 / #14）
  function createSnowSystem(globeGroup, scene, globeCfg) {
    const dotTex = makeGlowDotTexture();

    // 1) 水晶球内部飘雪（白色底雪 + 暖金闪粉亮片）
    const inCount = 145;
    const inPos = new Float32Array(inCount * 3);
    const inVel = new Float32Array(inCount * 3);
    for (let i = 0; i < inCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.cbrt(Math.random()) * (globeCfg.innerR - 0.12);
      const y = (Math.random() - 0.5) * 2 * Math.sqrt(Math.max(0.05, globeCfg.innerR * globeCfg.innerR - r * r * 0.6));
      inPos[i * 3] = Math.cos(a) * r * 0.9;
      inPos[i * 3 + 1] = globeCfg.cy + Math.max(-1.6, Math.min(1.3, y));
      inPos[i * 3 + 2] = Math.sin(a) * r * 0.8;
      inVel[i * 3] = (Math.random() - 0.5) * 0.25;
      inVel[i * 3 + 1] = -0.35 - Math.random() * 0.25;
      inVel[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
    }
    const inGeo = new THREE.BufferGeometry();
    inGeo.setAttribute('position', new THREE.BufferAttribute(inPos, 3));
    const inMat = new THREE.PointsMaterial({
      size: 0.085, map: dotTex, color: 0xfff8eb, transparent: true, opacity: 0.72, depthWrite: false
    });
    const inSnow = new THREE.Points(inGeo, inMat);
    globeGroup.add(inSnow);

    // 球内专属金色细粉亮片（平时微闪，狂热和摇雪球时华丽狂舞！）
    const goldCount = 72;
    const goldPos = new Float32Array(goldCount * 3);
    for (let i = 0; i < goldCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.cbrt(Math.random()) * (globeCfg.innerR - 0.16);
      goldPos[i * 3] = Math.cos(a) * r * 0.88;
      goldPos[i * 3 + 1] = globeCfg.cy + (Math.random() - 0.5) * 2.4;
      goldPos[i * 3 + 2] = Math.sin(a) * r * 0.75;
    }
    const goldGeo = new THREE.BufferGeometry();
    goldGeo.setAttribute('position', new THREE.BufferAttribute(goldPos, 3));
    const goldMat = new THREE.PointsMaterial({
      size: 0.11, map: dotTex, color: 0xffd76a, transparent: true, opacity: 0.35,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const goldFlakes = new THREE.Points(goldGeo, goldMat);
    globeGroup.add(goldFlakes);

    // 2) 球外小镇温柔大雪 + 少量暖金闪雪
    const outCount = 260;
    const outPos = new Float32Array(outCount * 3);
    for (let i = 0; i < outCount; i++) {
      outPos[i * 3] = (Math.random() - 0.5) * 18;
      outPos[i * 3 + 1] = Math.random() * 10 - 0.8;
      outPos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
    }
    const outGeo = new THREE.BufferGeometry();
    outGeo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
    const outMat = new THREE.PointsMaterial({
      size: 0.135, map: dotTex, color: 0xfff9ef, transparent: true, opacity: 0.58, depthWrite: false
    });
    const outSnow = new THREE.Points(outGeo, outMat);
    scene.add(outSnow);

    const outGoldCount = 46;
    const outGoldPos = new Float32Array(outGoldCount * 3);
    for (let i = 0; i < outGoldCount; i++) {
      outGoldPos[i * 3] = (Math.random() - 0.5) * 14;
      outGoldPos[i * 3 + 1] = Math.random() * 9 - 0.5;
      outGoldPos[i * 3 + 2] = (Math.random() - 0.5) * 10 - 1;
    }
    const outGoldGeo = new THREE.BufferGeometry();
    outGoldGeo.setAttribute('position', new THREE.BufferAttribute(outGoldPos, 3));
    const outGoldMat = new THREE.PointsMaterial({
      size: 0.15, map: dotTex, color: 0xffe08a, transparent: true, opacity: 0.52,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const outGoldSnow = new THREE.Points(outGoldGeo, outGoldMat);
    scene.add(outGoldSnow);

    function setColor(hex) {
      outMat.color.set(hex || '#fff9ef');
    }

    function update(dt, time, shakeEnergy, isFever) {
      const swirl = 1 + shakeEnergy * 5.6 + (isFever ? 1.8 : 0);
      // 狂热期间球内飘雪变暖金亮片！
      inMat.color.setHex(isFever ? 0xffdc7a : 0xfff8eb);
      inMat.size = isFever ? 0.105 : 0.085;

      const ip = inGeo.attributes.position.array;
      for (let i = 0; i < inCount; i++) {
        const idx = i * 3;
        ip[idx] += (inVel[idx] + Math.sin(time * 1.8 + i) * 0.18 * swirl) * dt;
        ip[idx + 1] += (inVel[idx + 1] * (shakeEnergy > 0.2 ? -0.6 : 1) + Math.cos(time * 2.5 + i) * shakeEnergy * 1.8) * dt;
        ip[idx + 2] += (inVel[idx + 2] + Math.cos(time * 1.6 + i) * 0.14 * swirl) * dt;

        const dx = ip[idx] - globeCfg.cx;
        const dy = ip[idx + 1] - globeCfg.cy;
        const dz = ip[idx + 2];
        const d = Math.hypot(dx, dy, dz);
        if (d > globeCfg.innerR - 0.08 || dy < -1.85) {
          const a = Math.random() * Math.PI * 2;
          const rr = Math.random() * (globeCfg.innerR - 0.35);
          ip[idx] = Math.cos(a) * rr;
          ip[idx + 1] = globeCfg.cy + 1.05 + Math.random() * 0.3;
          ip[idx + 2] = Math.sin(a) * rr * 0.7;
        }
      }
      inGeo.attributes.position.needsUpdate = true;

      // 球内金粉亮片随摇雪球/狂热狂舞闪耀
      const gp = goldGeo.attributes.position.array;
      const gBoost = Math.max(shakeEnergy, isFever ? 0.85 : 0);
      goldMat.opacity = 0.26 + gBoost * 0.68 + 0.10 * Math.sin(time * 5.2);
      goldMat.size = 0.095 + gBoost * 0.065;
      for (let i = 0; i < goldCount; i++) {
        const idx = i * 3;
        gp[idx] += Math.cos(time * 2.4 + i * 1.7) * (0.20 + gBoost * 1.55) * dt;
        gp[idx + 1] += (-0.22 + (shakeEnergy > 0.15 ? 1.15 : 0) + Math.sin(time * 3.1 + i) * gBoost * 1.2) * dt;
        gp[idx + 2] += Math.sin(time * 2.1 + i) * (0.16 + gBoost * 1.1) * dt;
        const dx = gp[idx] - globeCfg.cx;
        const dy = gp[idx + 1] - globeCfg.cy;
        const dz = gp[idx + 2];
        if (Math.hypot(dx, dy, dz) > globeCfg.innerR - 0.12 || dy < -1.8) {
          const a = Math.random() * Math.PI * 2;
          const rr = Math.random() * (globeCfg.innerR - 0.32);
          gp[idx] = Math.cos(a) * rr;
          gp[idx + 1] = globeCfg.cy + (shakeEnergy > 0.15 ? -0.9 : 1.05);
          gp[idx + 2] = Math.sin(a) * rr * 0.7;
        }
      }
      goldGeo.attributes.position.needsUpdate = true;

      const op = outGeo.attributes.position.array;
      for (let i = 0; i < outCount; i++) {
        const idx = i * 3;
        op[idx] += Math.sin(time * 0.9 + i) * 0.22 * dt;
        op[idx + 1] -= (0.45 + (i % 5) * 0.06) * dt;
        if (op[idx + 1] < -1.1) {
          op[idx + 1] = 8.6;
          op[idx] = (Math.random() - 0.5) * 18;
        }
      }
      outGeo.attributes.position.needsUpdate = true;

      // 球外暖金细闪雪花（特效 #5）
      const ogp = outGoldGeo.attributes.position.array;
      outGoldMat.opacity = 0.34 + 0.24 * Math.sin(time * 2.8);
      for (let i = 0; i < outGoldCount; i++) {
        const idx = i * 3;
        ogp[idx] += Math.sin(time * 1.3 + i * 2.1) * 0.26 * dt;
        ogp[idx + 1] -= (0.34 + (i % 4) * 0.05) * dt;
        if (ogp[idx + 1] < -1.0) {
          ogp[idx + 1] = 8.4;
          ogp[idx] = (Math.random() - 0.5) * 14;
        }
      }
      outGoldGeo.attributes.position.needsUpdate = true;
    }

    return { setColor, update };
  }

  global.NY_FX = {
    createFireworkSystem: createFireworkSystem,
    createSnowSystem: createSnowSystem
  };
})(window);

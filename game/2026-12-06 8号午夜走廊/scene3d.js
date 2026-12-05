// scene3d.js —— 暗黑做旧电影级 Three.js 3D 午夜走廊（光斑/浓雾/水渍墙/手印玻璃/做旧微动玩偶）

import * as THREE from './vendor/three.module.js';

function makeCanvasTex(w, h, drawFn, { repeatX = 1, repeatY = 1, anisotropy = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

// 确定性伪随机，保证贴图每次一致且细腻
function makeSeededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

// 1. 磨损发黄的脏旧棋盘地砖（降饱和、油污、裂纹、磨损边缘）
function createAgedFloorTexture(aniso) {
  const r = makeSeededRand(101);
  return makeCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      const n = 4;
      const s = w / n;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const isLight = (x + y) % 2 === 1;
          // 发黄发旧象牙灰 vs 暗污褐黑
          ctx.fillStyle = isLight ? '#7c745f' : '#1b1a1e';
          ctx.fillRect(x * s, y * s, s, s);

          // 砖面磨损发黄斑块
          for (let k = 0; k < 14; k++) {
            const gx = x * s + r() * s;
            const gy = y * s + r() * s;
            const gr = 14 + r() * 48;
            ctx.fillStyle = isLight
              ? `rgba(62, 48, 28, ${0.05 + r() * 0.1})`
              : `rgba(85, 76, 56, ${0.03 + r() * 0.06})`;
            ctx.beginPath();
            ctx.arc(gx, gy, gr, 0, Math.PI * 2);
            ctx.fill();
          }

          // 细微裂纹
          if (r() < 0.55) {
            ctx.strokeStyle = 'rgba(12, 10, 14, 0.52)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            let cx = x * s + r() * s;
            let cy = y * s + r() * s;
            ctx.moveTo(cx, cy);
            for (let seg = 0; seg < 4; seg++) {
              cx += (r() - 0.5) * 60;
              cy += (r() - 0.5) * 60;
              ctx.lineTo(cx, cy);
            }
            ctx.stroke();
          }

          // 脏污宽拼缝
          ctx.strokeStyle = '#0d0c10';
          ctx.lineWidth = 8;
          ctx.strokeRect(x * s, y * s, s, s);
        }
      }
      // 整体油垢与划痕
      for (let i = 0; i < 65; i++) {
        ctx.strokeStyle = `rgba(18, 15, 12, ${0.12 + r() * 0.2})`;
        ctx.lineWidth = 1 + r() * 2;
        const sx = r() * w;
        const sy = r() * h;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (r() - 0.5) * 90, sy + (r() - 0.5) * 90);
        ctx.stroke();
      }
    },
    { repeatX: 3, repeatY: 7, anisotropy: aniso }
  );
}

// 2. 水渍与剥落墙皮的褪色旧墙纸（彻底降饱和）
function createAgedWallTexture(aniso) {
  const r = makeSeededRand(202);
  return makeCanvasTex(
    1024,
    1024,
    (ctx, w, h) => {
      // 暗沉潮湿旧灰蓝墙面
      ctx.fillStyle = '#1b202b';
      ctx.fillRect(0, 0, w, h);

      // 褪色暗纹竖条
      ctx.fillStyle = 'rgba(255, 245, 225, 0.028)';
      for (let x = 0; x < w; x += 64) {
        ctx.fillRect(x, 0, 22, h);
      }

      // 降饱和褪色锈红腰线 + 发黄脏棋盘
      const bandY = Math.floor(h * 0.56);
      ctx.fillStyle = '#68242b';
      ctx.fillRect(0, bandY, w, 38);
      ctx.fillStyle = '#8b7644';
      ctx.fillRect(0, bandY + 38, w, 16);
      const sq = 64;
      for (let i = 0; i < w / sq; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#8a8270' : '#14151a';
        ctx.fillRect(i * sq, bandY + 54, sq, 44);
      }
      ctx.fillStyle = '#14171f';
      ctx.fillRect(0, bandY + 98, w, h - bandY - 98);

      // 墙皮剥落露出灰暗斑驳水泥底
      for (let p = 0; p < 16; p++) {
        const px = r() * w;
        const py = r() * h * 0.9;
        const pw = 36 + r() * 95;
        const ph = 28 + r() * 82;
        ctx.fillStyle = '#2d3138';
        ctx.beginPath();
        ctx.ellipse(px, py, pw * 0.5, ph * 0.45, r() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(8, 8, 12, 0.65)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // 顶部与腰线下垂的潮湿褐黑水渍
      for (let s = 0; s < 32; s++) {
        const sx = r() * w;
        const sy = r() < 0.6 ? 0 : bandY;
        const len = 140 + r() * 420;
        const sw = 10 + r() * 34;
        const grad = ctx.createLinearGradient(sx, sy, sx, sy + len);
        grad.addColorStop(0, `rgba(14, 12, 9, ${0.42 + r() * 0.28})`);
        grad.addColorStop(0.6, `rgba(28, 22, 15, ${0.2 + r() * 0.16})`);
        grad.addColorStop(1, 'rgba(20, 16, 12, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx, sy, sw, len);
      }

      // 底部潮湿发霉暗边
      const moldGrad = ctx.createLinearGradient(0, h - 180, 0, h);
      moldGrad.addColorStop(0, 'rgba(10, 12, 10, 0)');
      moldGrad.addColorStop(1, 'rgba(8, 10, 8, 0.78)');
      ctx.fillStyle = moldGrad;
      ctx.fillRect(0, h - 180, w, 180);
    },
    { repeatX: 4, repeatY: 1, anisotropy: aniso }
  );
}

// 3. 展柜玻璃：细密划痕 + 灰尘污垢 + 若隐若现的内侧诡异掌印！
function createDirtyGlassTexture(aniso) {
  const r = makeSeededRand(303);
  return makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);

      // 边角灰尘与水雾污垢
      const edgeGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.68);
      edgeGrad.addColorStop(0, 'rgba(180, 195, 200, 0.02)');
      edgeGrad.addColorStop(1, 'rgba(90, 95, 88, 0.28)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(0, 0, w, h);

      // 多条玻璃划痕
      for (let i = 0; i < 42; i++) {
        ctx.strokeStyle = `rgba(215, 225, 220, ${0.08 + r() * 0.16})`;
        ctx.lineWidth = 1 + r() * 1.4;
        const x = r() * w;
        const y = r() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 90);
        ctx.stroke();
      }

      // 诡异手掌印（按在玻璃偏中下位置）
      ctx.save();
      ctx.translate(w * 0.56, h * 0.58);
      ctx.rotate(-0.18);
      ctx.fillStyle = 'rgba(20, 14, 14, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 28, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      // 五根手指印
      const fingers = [
        [-28, -8, -0.5, 26],
        [-16, -34, -0.16, 36],
        [0, -40, 0, 40],
        [15, -34, 0.15, 35],
        [27, -20, 0.34, 28],
      ];
      fingers.forEach(([fx, fy, rot, len]) => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, len * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      // 手掌滑落拖拽痕
      ctx.fillStyle = 'rgba(18, 12, 12, 0.18)';
      ctx.fillRect(-20, 40, 40, 58);
      ctx.restore();
    },
    { anisotropy: aniso }
  );
}

// 4. 褪色斑驳 + 黑色开裂缝线的老旧玩偶毛皮贴图
function createWornFurTexture(baseHex, seed, aniso) {
  const r = makeSeededRand(seed);
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // 褪色与油污斑块
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = r() < 0.5
          ? `rgba(24, 18, 14, ${0.08 + r() * 0.16})`
          : `rgba(215, 200, 175, ${0.04 + r() * 0.08})`;
        ctx.beginPath();
        ctx.arc(r() * w, r() * h, 8 + r() * 28, 0, Math.PI * 2);
        ctx.fill();
      }

      // 粗糙毛绒颗粒感
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(r() * w, r() * h, 2, 5);
      }

      // 开裂缝线（露出暗黑线迹与粗糙针脚）
      ctx.strokeStyle = 'rgba(12, 8, 10, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.48, h * 0.5);
      ctx.lineTo(w * 0.52, h);
      ctx.stroke();
      // 横向粗针脚
      ctx.lineWidth = 2;
      for (let y = 14; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(w * 0.44, y);
        ctx.lineTo(w * 0.56, y + (r() - 0.5) * 6);
        ctx.stroke();
      }
      // 一块破损裂口补丁
      ctx.fillStyle = 'rgba(14, 11, 14, 0.65)';
      ctx.beginPath();
      ctx.ellipse(w * 0.28, h * 0.62, 16, 8, 0.35, 0, Math.PI * 2);
      ctx.fill();
    },
    { anisotropy: aniso }
  );
}

// 做旧发黄海报（降饱和 + 污渍）
function createPosterTexture(crying, aniso) {
  const r = makeSeededRand(404);
  return makeCanvasTex(
    512,
    640,
    (ctx, w, h) => {
      ctx.fillStyle = crying ? '#160f1c' : '#a89a78';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = crying ? '#9f1239' : '#634a2b';
      ctx.lineWidth = 20;
      ctx.strokeRect(16, 16, w - 32, h - 32);

      ctx.beginPath();
      ctx.arc(w / 2, 260, 148, 0, Math.PI * 2);
      ctx.fillStyle = crying ? '#7c848f' : '#b89444';
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#140e18';
      ctx.stroke();

      if (crying) {
        for (const ex of [192, 320]) {
          ctx.beginPath();
          ctx.arc(ex, 236, 32, 0, Math.PI * 2);
          ctx.fillStyle = '#07040b';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex, 236, 10, 0, Math.PI * 2);
          ctx.fillStyle = '#e11d48';
          ctx.fill();
          ctx.fillStyle = '#09040d';
          ctx.fillRect(ex - 10, 268, 20, 122);
        }
        ctx.beginPath();
        ctx.arc(w / 2, 356, 62, Math.PI * 1.15, Math.PI * 1.85);
        ctx.strokeStyle = '#09040d';
        ctx.lineWidth = 16;
        ctx.stroke();
      } else {
        for (const ex of [192, 320]) {
          ctx.beginPath();
          ctx.arc(ex, 236, 22, 0, Math.PI * 2);
          ctx.fillStyle = '#140e18';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(w / 2, 272, 68, Math.PI * 0.15, Math.PI * 0.85);
        ctx.strokeStyle = '#140e18';
        ctx.lineWidth = 16;
        ctx.stroke();
      }

      ctx.fillStyle = crying ? '#9f1239' : '#7c2432';
      ctx.fillRect(72, 468, w - 144, 92);
      ctx.fillStyle = '#d6cbb8';
      ctx.font = '900 52px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(crying ? 'HELP ME' : 'FUN NIGHT', w / 2, 532);

      // 霉斑与做旧脏污
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(26, 20, 14, ${0.08 + r() * 0.16})`;
        ctx.beginPath();
        ctx.arc(r() * w, r() * h, 14 + r() * 44, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { anisotropy: aniso }
  );
}

// 老化低饱和霓虹灯箱
function createNeonTexture(text, danger, aniso) {
  return makeCanvasTex(
    512,
    208,
    (ctx, w, h) => {
      ctx.fillStyle = '#09070d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = danger ? '#b91c1c' : '#8c7242';
      ctx.lineWidth = 14;
      ctx.strokeRect(16, 16, w - 32, h - 32);
      ctx.shadowColor = danger ? '#dc2626' : '#c2596d';
      ctx.shadowBlur = 18;
      ctx.fillStyle = danger ? '#e11d48' : '#c96f7e';
      ctx.font = '900 108px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 4);
    },
    { anisotropy: aniso }
  );
}

function createExitSignTexture(roomNumber, aniso) {
  const num = String(roomNumber).padStart(2, '0');
  return makeCanvasTex(
    512,
    192,
    (ctx, w, h) => {
      ctx.fillStyle = '#072a20';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2d9e77';
      ctx.lineWidth = 12;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.fillStyle = '#b9ead8';
      ctx.font = '900 90px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`EXIT ${num}`, w / 2, h / 2 + 4);
    },
    { anisotropy: aniso }
  );
}

function createDoorSmileTexture(aniso) {
  return makeCanvasTex(
    256,
    256,
    (ctx) => {
      ctx.clearRect(0, 0, 256, 256);
      ctx.beginPath();
      ctx.arc(128, 128, 108, 0, Math.PI * 2);
      ctx.fillStyle = '#b5aea0';
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#0b080d';
      ctx.stroke();
      for (const ex of [90, 166]) {
        ctx.beginPath();
        ctx.arc(ex, 102, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#08050a';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex, 102, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#e11d48';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(128, 134, 54, Math.PI * 0.12, Math.PI * 0.88);
      ctx.strokeStyle = '#08050a';
      ctx.lineWidth = 16;
      ctx.stroke();
    },
    { anisotropy: aniso }
  );
}

/**
 * 构建做旧、褪色、缝线开裂、裸露金属关节且眼睛带微光的 3D 机械玩偶
 */
function buildAnimatronic(kind, aniso) {
  const root = new THREE.Group();
  // 全面降饱和褪色配色
  const palette = {
    bear: { furHex: '#7c4d32', darkHex: 0x2c1415, belly: 0x998064, bow: 0x16131c },
    rabbit: { furHex: '#504788', darkHex: 0x211642, belly: 0x8780a8, bow: 0x7c1d2e },
    fox: { furHex: '#8c3542', darkHex: 0x3b111a, belly: 0xa69294, bow: 0x1a1e29 },
    puppet: { furHex: '#181b24', darkHex: 0x12141c, belly: 0xa8a49c, bow: 0x5b21b6 },
  }[kind];

  const furTex = createWornFurTexture(palette.furHex, kind.charCodeAt(0) * 97, aniso);
  const furMat = new THREE.MeshStandardMaterial({
    map: furTex,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.08,
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: palette.belly, roughness: 0.85, metalness: 0.05 });
  // 裸露机械金属内骨骼材质
  const endoMat = new THREE.MeshStandardMaterial({ color: 0x3a404d, roughness: 0.35, metalness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x12141b, roughness: 0.4, metalness: 0.72 });
  const bowMat = new THREE.MeshStandardMaterial({ color: palette.bow, roughness: 0.7 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xcbc4b4, roughness: 0.45, metalness: 0.25 });

  // 双腿（大腿与小腿分离，中间露出机械金属膝关节连杆！）
  for (const sx of [-0.135, 0.135]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.075, 0.23, 16), furMat);
    thigh.position.set(sx, 0.42, 0);
    thigh.castShadow = true;
    const endoKnee = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 12), endoMat);
    endoKnee.position.set(sx, 0.28, 0);
    const kneeBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 12), darkMetalMat);
    kneeBolt.rotation.z = Math.PI / 2;
    kneeBolt.position.set(sx, 0.28, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.086, 0.22, 16), furMat);
    shin.position.set(sx, 0.16, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.27), furMat);
    foot.position.set(sx, 0.045, 0.045);
    root.add(thigh, endoKnee, kneeBolt, shin, foot);
  }

  // 骨盆金属连杆 + 躯干（带缝线开裂质感）
  const pelvisRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 12), endoMat);
  pelvisRod.position.set(0, 0.54, 0);
  root.add(pelvisRod);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(kind === 'puppet' ? 0.15 : 0.225, kind === 'puppet' ? 0.13 : 0.25, 0.64, 24),
    furMat
  );
  torso.position.set(0, 0.88, 0);
  torso.castShadow = true;
  root.add(torso);

  // 裸露金属脖颈活塞
  const neckEndo = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 14), endoMat);
  neckEndo.position.set(0, 1.24, 0);
  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 8, 16), darkMetalMat);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.set(0, 1.23, 0);
  root.add(neckEndo, neckRing);

  if (kind === 'puppet') {
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.65 });
    for (const sy of [0.7, 0.86, 1.02]) {
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.048, 20), stripeMat);
      stripe.position.set(0, sy, 0);
      root.add(stripe);
    }
  } else {
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), bellyMat);
    belly.scale.set(0.92, 1.22, 0.52);
    belly.position.set(0, 0.86, 0.165);
    root.add(belly);

    const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), bowMat);
    bowL.rotation.z = -Math.PI / 2;
    bowL.position.set(-0.07, 1.15, 0.22);
    const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), bowMat);
    bowR.rotation.z = Math.PI / 2;
    bowR.position.set(0.07, 1.15, 0.22);
    root.add(bowL, bowR);
  }

  // 双臂（肩部、手肘全露出金属轴承与连杆！）
  const buildArm = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 0.295, 1.09, 0);
    const shBall = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), endoMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.23, 14), furMat);
    upper.position.y = -0.14;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), endoMat);
    elbow.position.y = -0.28;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.22, 14), furMat);
    fore.position.y = -0.41;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 14), furMat);
    paw.position.set(0, -0.54, 0.02);
    g.add(shBall, upper, elbow, fore, paw);
    return g;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  root.add(leftArm, rightArm);

  // 头部
  const head = new THREE.Group();
  head.position.set(0, 1.46, 0);
  root.add(head);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(kind === 'puppet' ? 0.25 : 0.28, 24, 20),
    kind === 'puppet' ? bellyMat : furMat
  );
  cranium.scale.set(1.06, 0.98, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  if (kind !== 'puppet') {
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), bellyMat);
    snout.scale.set(1.16, 0.72, 0.86);
    snout.position.set(0, -0.075, 0.22);
    head.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), darkMetalMat);
    nose.scale.set(1.32, 0.82, 0.9);
    nose.position.set(0, -0.01, 0.345);
    head.add(nose);
  } else {
    const cheekMat = new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.65 });
    const tearMat = new THREE.MeshStandardMaterial({ color: 0x6b21a8, emissive: 0x3b0764, emissiveIntensity: 0.55 });
    for (const sx of [-0.145, 0.145]) {
      const ck = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), cheekMat);
      ck.position.set(sx * 1.12, -0.04, 0.2);
      head.add(ck);
      const tear = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.03), tearMat);
      tear.position.set(sx * 0.72, -0.04, 0.235);
      head.add(tear);
    }
  }

  // 深邃眼眶 + 可微动瞳孔 + 黑暗中若隐若现的微光点！
  const eyeBalls = [];
  const eyePupils = [];
  const eyeGlints = [];
  for (const sx of [-0.11, 0.11]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(sx, 0.068, 0.242);
    eyeGroup.rotation.y = sx < 0 ? -0.18 : 0.18;

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.022, 20),
      new THREE.MeshBasicMaterial({ color: 0x050208 })
    );
    rim.rotation.x = Math.PI / 2;
    eyeGroup.add(rim);

    const ball = new THREE.Mesh(
      new THREE.CircleGeometry(0.054, 20),
      new THREE.MeshStandardMaterial({ color: 0xbcb5a6, roughness: 0.45 })
    );
    ball.position.z = 0.014;
    eyeGroup.add(ball);
    eyeBalls.push(ball);

    const pupilGroup = new THREE.Group();
    pupilGroup.position.z = 0.019;
    const pupil = new THREE.Mesh(
      new THREE.CircleGeometry(0.029, 16),
      new THREE.MeshBasicMaterial({ color: 0x08050d })
    );
    // 瞳孔中心一点幽微亮光（哪怕正常待机，暗处也似有生命感！）
    const glint = new THREE.Mesh(
      new THREE.CircleGeometry(0.0095, 10),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe })
    );
    glint.position.set(0.004, 0.005, 0.003);
    pupilGroup.add(pupil, glint);
    eyeGroup.add(pupilGroup);
    eyePupils.push({ group: pupilGroup, mesh: pupil });
    eyeGlints.push(glint);

    head.add(eyeGroup);
  }

  // 机械下颚（带双侧金属铰链）
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.145, 0.21);
  const mouthCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.13, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x060309 })
  );
  mouthCavity.position.set(0, 0.02, -0.01);
  mouthCavity.visible = false;
  jawGroup.add(mouthCavity);

  const jawBar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.075, 0.14), kind === 'puppet' ? darkMetalMat : bellyMat);
  jawBar.position.set(0, -0.04, 0);
  jawGroup.add(jawBar);

  const teethMeshGroup = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const tTop = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.052, 0.03), toothMat);
    tTop.position.set(i * 0.046, 0.062, 0.058);
    teethMeshGroup.add(tTop);
    const tBot = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.052, 0.03), toothMat);
    tBot.position.set(i * 0.046, -0.008, 0.058);
    teethMeshGroup.add(tBot);
  }
  teethMeshGroup.visible = false;
  jawGroup.add(teethMeshGroup);
  head.add(jawGroup);

  let rightEarPivot = null;
  let brokenSpark = null;
  let eyePatchGroup = null;

  if (kind === 'bear') {
    for (const sx of [-0.24, 0.24]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.055, 18), furMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(sx, 0.24, 0);
      head.add(ear);
    }
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.035, 20), darkMetalMat);
    hatBrim.position.set(0, 0.28, 0);
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.128, 0.21, 20), darkMetalMat);
    hatTop.position.set(0, 0.395, 0);
    const hatBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.042, 20),
      new THREE.MeshStandardMaterial({ color: 0x8f1d2e, roughness: 0.6 })
    );
    hatBand.position.set(0, 0.325, 0);
    head.add(hatBrim, hatTop, hatBand);
  } else if (kind === 'rabbit') {
    const earGeo = new THREE.CapsuleGeometry(0.06, 0.28, 8, 14);
    const leftEar = new THREE.Mesh(earGeo, furMat);
    leftEar.position.set(-0.12, 0.43, 0);
    leftEar.rotation.z = 0.08;
    head.add(leftEar);

    rightEarPivot = new THREE.Group();
    rightEarPivot.position.set(0.12, 0.25, 0);
    const rightEar = new THREE.Mesh(earGeo, furMat);
    rightEar.position.set(0, 0.18, 0);
    rightEarPivot.add(rightEar);
    head.add(rightEarPivot);

    brokenSpark = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xe11d48 })
    );
    brokenSpark.position.set(0.12, 0.27, 0.05);
    brokenSpark.visible = false;
    head.add(brokenSpark);
  } else if (kind === 'fox') {
    for (const sx of [-0.18, 0.18]) {
      const fEar = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.27, 4), furMat);
      fEar.position.set(sx, 0.32, 0);
      fEar.rotation.z = sx < 0 ? 0.24 : -0.24;
      head.add(fEar);
    }
    eyePatchGroup = new THREE.Group();
    const patchBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.155, 0.135, 0.032),
      new THREE.MeshStandardMaterial({ color: 0x0b101a, roughness: 0.45, metalness: 0.4 })
    );
    patchBody.position.set(0.115, 0.072, 0.276);
    const patchTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.15, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x9e8242, roughness: 0.45, metalness: 0.5 })
    );
    patchTrim.position.set(0.115, 0.072, 0.268);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.032, 0.025),
      new THREE.MeshBasicMaterial({ color: 0x090c12 })
    );
    strap.position.set(0, 0.12, 0.26);
    strap.rotation.z = -0.22;
    eyePatchGroup.add(patchTrim, patchBody, strap);
    head.add(eyePatchGroup);
  }

  let baseHeadTilt = 0;

  function setAppearance({ dark = false, stare = false, glowColor = 0xffffff, jawOpen = false, tilt = 0, brokenEar = false, patchOff = false, armsUp = false } = {}) {
    furMat.color.setHex(dark ? 0x644048 : 0xffffff);
    bowMat.color.setHex(dark ? 0x9f1239 : palette.bow);

    const eerie = dark || stare;
    eyeBalls.forEach((b) => {
      b.material.color.setHex(eerie ? 0x040207 : 0xbcb5a6);
      b.material.emissive.setHex(0x000000);
    });
    eyePupils.forEach(({ mesh, group }) => {
      mesh.material.color.setHex(eerie ? glowColor : 0x08050d);
      group.scale.setScalar(eerie ? 0.92 : 1.0);
      group.position.x = 0;
      group.position.y = 0;
    });
    eyeGlints.forEach((gl) => {
      gl.visible = !eerie;
    });

    jawGroup.position.y = jawOpen ? -0.22 : -0.145;
    mouthCavity.visible = jawOpen;
    teethMeshGroup.visible = jawOpen;
    baseHeadTilt = tilt;
    head.rotation.z = tilt;

    if (rightEarPivot) rightEarPivot.rotation.z = brokenEar ? -1.85 : -0.08;
    if (brokenSpark) brokenSpark.visible = brokenEar;
    if (eyePatchGroup) eyePatchGroup.visible = !patchOff;
    leftArm.rotation.x = armsUp ? -1.35 : 0;
    rightArm.rotation.x = armsUp ? -1.35 : 0;
  }

  // 待机微动接口：轻微转眼珠或关节抽搐咔哒
  function setMicroMotion({ eyeX = 0, twitchZ = 0 } = {}) {
    eyePupils.forEach(({ group }) => {
      group.position.x = eyeX;
    });
    head.rotation.z = baseHeadTilt + twitchZ;
  }

  return { root, head, setAppearance, setMicroMotion };
}

export function createCorridor3D(container, { onJointClick = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2.25, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // 压暗整体曝光，彻底告别玩具店亮白感
  renderer.toneMappingExposure = 0.88;
  renderer.domElement.className = 'webgl-canvas';
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030509);
  // 远处用浓雾吞没，只留眼前几团孤立灯光
  scene.fog = new THREE.FogExp2(0x030509, 0.088);

  const camera = new THREE.PerspectiveCamera(64, 1, 0.1, 40);
  const BASE_CAM_POS = new THREE.Vector3(0, 1.56, 2.75);
  camera.position.copy(BASE_CAM_POS);

  // 低沉环境光：大部分空间压暗
  const hemiLight = new THREE.HemisphereLight(0x526b8c, 0x0d0a12, 0.26);
  scene.add(hemiLight);

  // 两团孤立冷白顶灯（半径收紧，偶尔老化闪一下）
  const ceilingLight1 = new THREE.PointLight(0xcce0f5, 2.4, 7.6, 1.75);
  ceilingLight1.position.set(0, 2.92, 0.85);
  ceilingLight1.castShadow = true;
  ceilingLight1.shadow.mapSize.set(512, 512);
  scene.add(ceilingLight1);

  const ceilingLight2 = new THREE.PointLight(0xb8d4f0, 2.0, 7.2, 1.75);
  ceilingLight2.position.set(0, 2.92, -4.6);
  scene.add(ceilingLight2);

  // 强聚焦第一人称手电筒（跟着视线划破黑暗！）
  const flashlight = new THREE.SpotLight(0xfff1d6, 9.6, 16.5, Math.PI * 0.21, 0.62, 1.15);
  const flashTarget = new THREE.Object3D();
  scene.add(flashlight, flashTarget);
  flashlight.target = flashTarget;

  // 异常揭晓孤立聚光红灯
  const revealSpot = new THREE.SpotLight(0xff2448, 0, 14, Math.PI * 0.22, 0.42, 1.0);
  const revealTarget = new THREE.Object3D();
  scene.add(revealSpot, revealTarget);
  revealSpot.target = revealTarget;

  const hallway = new THREE.Group();
  scene.add(hallway);

  const floorMat = new THREE.MeshStandardMaterial({
    map: createAgedFloorTexture(maxAniso),
    roughness: 0.42,
    metalness: 0.16,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: createAgedWallTexture(maxAniso),
    roughness: 0.86,
    metalness: 0.04,
  });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.92 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.68, metalness: 0.42 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x2e3748, roughness: 0.45, metalness: 0.72 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 15.2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -1.4);
  floor.receiveShadow = true;
  hallway.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 15.2), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 3.4, -1.4);
  hallway.add(ceil);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 3.4), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-2.3, 1.7, -1.4);
  hallway.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 3.4), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(2.3, 1.7, -1.4);
  hallway.add(rightWall);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), wallMat);
  backWall.position.set(0, 1.7, -7.2);
  hallway.add(backWall);

  const behindWall = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), wallMat);
  behindWall.rotation.y = Math.PI;
  behindWall.position.set(0, 1.7, 5.6);
  hallway.add(behindWall);

  // 3 道立体凸出承重拱门
  for (const az of [1.15, -4.3, -6.5]) {
    const colL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.4, 0.28), beamMat);
    colL.position.set(-2.18, 1.7, az);
    const colR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.4, 0.28), beamMat);
    colR.position.set(2.18, 1.7, az);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.3), beamMat);
    topBeam.position.set(0, 3.26, az);
    hallway.add(colL, colR, topBeam);
  }

  const railR = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 13.5, 10), pipeMat);
  railR.rotation.x = Math.PI / 2;
  railR.position.set(2.2, 0.96, -1.1);
  hallway.add(railR);

  // 天花板金属通风管 + 格栅
  const duct = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 12.5), pipeMat);
  duct.position.set(0.85, 3.22, -1.6);
  hallway.add(duct);

  const ventBox = new THREE.Group();
  ventBox.position.set(0, 3.3, -2.05);
  const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.76), pipeMat);
  const ventHole = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), new THREE.MeshBasicMaterial({ color: 0x030408 }));
  ventBox.add(ventFrame, ventHole);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.025, 0.04), beamMat);
    slat.position.set(0, -0.09, i * 0.12);
    ventBox.add(slat);
  }
  const ventEyesGroup = new THREE.Group();
  const vEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1f4b });
  const vEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), vEyeMat);
  vEyeL.position.set(-0.14, -0.06, 0.05);
  const vEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), vEyeMat);
  vEyeR.position.set(0.14, -0.06, 0.05);
  const vLight = new THREE.PointLight(0xff1f4b, 2.2, 3.2);
  vLight.position.set(0, -0.25, 0);
  ventEyesGroup.add(vEyeL, vEyeR, vLight);
  ventEyesGroup.visible = false;
  ventBox.add(ventEyesGroup);
  hallway.add(ventBox);

  // 悬吊式老旧荧光灯架
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xcbe0f0 });
  for (const lz of [0.85, -4.6]) {
    const fixture = new THREE.Group();
    fixture.position.set(0, 3.08, lz);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.28), beamMat);
    hood.position.y = 0.06;
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 0.18), tubeMat);
    const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), pipeMat);
    rodL.position.set(-0.56, 0.2, 0);
    const rodR = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), pipeMat);
    rodR.position.set(0.56, 0.2, 0);
    fixture.add(hood, tube, rodL, rodR);
    hallway.add(fixture);
  }

  // 远端生锈防爆逃生门
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 2.4, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.68, metalness: 0.45 })
  );
  doorFrame.position.set(0, 1.2, -7.12);
  const doorLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(1.46, 2.24, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x1e2633, roughness: 0.72, metalness: 0.42 })
  );
  doorLeaf.position.set(0, 1.14, -7.08);
  const doorWindow = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.42, 0.21),
    new THREE.MeshStandardMaterial({ color: 0x05080f, roughness: 0.2, metalness: 0.8 })
  );
  doorWindow.position.set(0, 1.72, -7.06);
  const doorBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.09, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x6e7887, roughness: 0.42, metalness: 0.72 })
  );
  doorBar.position.set(0, 1.05, -7.04);
  hallway.add(doorFrame, doorLeaf, doorWindow, doorBar);

  // 做旧褪色警示锥
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xa64d1a, roughness: 0.7 });
  const coneBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), coneMat);
  coneBase.position.set(-1.35, 0.02, -6.55);
  const coneBody = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.48, 12), coneMat);
  coneBody.position.set(-1.35, 0.26, -6.55);
  const coneStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.092, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0xbcb5a6 }));
  coneStripe.position.set(-1.35, 0.28, -6.55);
  hallway.add(coneBase, coneBody, coneStripe);

  const doorSmileMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.58),
    new THREE.MeshBasicMaterial({ map: createDoorSmileTexture(maxAniso), transparent: true })
  );
  doorSmileMesh.position.set(0, 1.32, -6.96);
  doorSmileMesh.visible = false;
  hallway.add(doorSmileMesh);

  const doorBlocker = buildAnimatronic('bear', maxAniso);
  doorBlocker.setAppearance({ dark: true, stare: true, glowColor: 0xff1f4b, jawOpen: true });
  doorBlocker.root.scale.setScalar(1.22);
  doorBlocker.root.position.set(0, 0, -5.85);
  doorBlocker.root.visible = false;
  hallway.add(doorBlocker.root);

  const exitSignMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.46, 0.54, 0.09),
    new THREE.MeshBasicMaterial({ map: createExitSignTexture(0, maxAniso) })
  );
  exitSignMesh.position.set(0, 2.74, -7.06);
  scene.add(exitSignMesh);

  // —— 左侧划痕手印玻璃展柜 + 3 只做旧机械玩偶 ——
  const showcaseGroup = new THREE.Group();
  showcaseGroup.position.set(-1.34, 0, -3.12);
  showcaseGroup.rotation.y = -0.18;
  hallway.add(showcaseGroup);

  const stageBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.32, 3.68),
    new THREE.MeshStandardMaterial({ color: 0x2a141c, roughness: 0.78 })
  );
  stageBase.position.set(0, 0.16, 0);
  stageBase.receiveShadow = true;
  showcaseGroup.add(stageBase);

  const curtainBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 2.55, 3.62),
    new THREE.MeshStandardMaterial({ color: 0x33111c, roughness: 0.92 })
  );
  curtainBack.position.set(-0.56, 1.44, 0);
  showcaseGroup.add(curtainBack);

  const showcaseTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.14, 3.7),
    new THREE.MeshStandardMaterial({ color: 0x202736, roughness: 0.52, metalness: 0.62 })
  );
  showcaseTop.position.set(0, 2.74, 0);
  showcaseGroup.add(showcaseTop);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.4, metalness: 0.8 });
  const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 3.66), railMat);
  bottomRail.position.set(0.56, 0.33, 0);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 3.66), railMat);
  topRail.position.set(0.56, 2.66, 0);
  showcaseGroup.add(bottomRail, topRail);

  // 带划痕和诡异手印的脏玻璃罩
  const glassPane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.64, 2.3),
    new THREE.MeshStandardMaterial({
      map: createDirtyGlassTexture(maxAniso),
      transparent: true,
      opacity: 0.62,
      roughness: 0.22,
      metalness: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  glassPane.rotation.y = Math.PI / 2;
  glassPane.position.set(0.57, 1.5, 0);
  showcaseGroup.add(glassPane);

  // 展柜孤立顶灯（制造半明半暗的立体恐怖光斑）
  const showcaseLight = new THREE.PointLight(0xd9b87e, 2.8, 4.8, 1.65);
  showcaseLight.position.set(0.55, 2.24, 0.65);
  showcaseGroup.add(showcaseLight);
  const caseStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.018, 2.95),
    new THREE.MeshBasicMaterial({ color: 0xd7a26a })
  );
  caseStrip.position.set(0.48, 2.63, 0);
  showcaseGroup.add(caseStrip);
  const signSpill = new THREE.PointLight(0x9bcfed, 2.4, 3.9, 1.7);
  signSpill.position.set(1.77, 1.95, -2.14);
  hallway.add(signSpill);

  const BEAR_YAW = Math.PI / 2 - 0.52;
  const RABBIT_YAW = Math.PI / 2 - 0.42;
  const FOX_YAW = Math.PI / 2 - 0.62;

  const bear = buildAnimatronic('bear', maxAniso);
  bear.root.position.set(-0.08, 0.32, 0);
  bear.root.rotation.y = BEAR_YAW;
  showcaseGroup.add(bear.root);

  const rabbit = buildAnimatronic('rabbit', maxAniso);
  rabbit.root.scale.setScalar(0.9);
  rabbit.root.position.set(-0.1, 0.32, -1.12);
  rabbit.root.rotation.y = RABBIT_YAW;
  showcaseGroup.add(rabbit.root);

  const fox = buildAnimatronic('fox', maxAniso);
  fox.root.scale.setScalar(0.9);
  fox.root.position.set(-0.1, 0.32, 1.1);
  fox.root.rotation.y = FOX_YAW;
  showcaseGroup.add(fox.root);

  const puppet = buildAnimatronic('puppet', maxAniso);
  puppet.root.scale.setScalar(0.88);
  puppet.root.position.set(0.16, 0.32, 0.54);
  puppet.root.rotation.y = Math.PI / 2 - 0.55;
  puppet.root.visible = false;
  showcaseGroup.add(puppet.root);

  const clawMarks = new THREE.Group();
  const clawMat = new THREE.MeshBasicMaterial({ color: 0xb91c1c });
  for (let i = -1; i <= 1; i++) {
    const slash = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.022, 0.05), clawMat);
    slash.position.set(0.05, 0.338, i * 0.14);
    slash.rotation.y = 0.25;
    clawMarks.add(slash);
  }
  clawMarks.visible = false;
  showcaseGroup.add(clawMarks);

  // —— 右侧做旧道具 ——
  const neonPizzaTex = createNeonTexture('PIZZA', false, maxAniso);
  const neonRunTex = createNeonTexture('RUN!!', true, maxAniso);
  const neonMat = new THREE.MeshBasicMaterial({ map: neonPizzaTex });
  const sideFrame = new THREE.MeshStandardMaterial({ color: 0x161b26 });
  const neonBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.64, 1.6),
    [sideFrame, neonMat, sideFrame, sideFrame, sideFrame, sideFrame]
  );
  neonBox.position.set(2.2, 2.48, -1.65);
  hallway.add(neonBox);

  const posterNormalTex = createPosterTexture(false, maxAniso);
  const posterCryTex = createPosterTexture(true, maxAniso);
  const posterMat = new THREE.MeshStandardMaterial({ map: posterNormalTex, roughness: 0.78 });
  const posterMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.46), posterMat);
  posterMesh.rotation.y = -Math.PI / 2;
  posterMesh.position.set(2.26, 1.48, -2.55);
  hallway.add(posterMesh);

  const camPivot = new THREE.Group();
  camPivot.position.set(2.1, 2.98, -3.45);
  const camBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.18, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x283040, roughness: 0.5, metalness: 0.72 })
  );
  const camLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.15, metalness: 0.9 })
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, 0, 0.22);
  const camLedMat = new THREE.MeshBasicMaterial({ color: 0x2d9e77 });
  const camLed = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), camLedMat);
  camLed.position.set(0.07, 0.05, 0.22);
  camPivot.add(camBody, camLens, camLed);
  hallway.add(camPivot);

  const tableGroup = new THREE.Group();
  tableGroup.position.set(1.16, 0, -1.95);
  hallway.add(tableGroup);

  const tableLeg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.1, 0.82, 14),
    new THREE.MeshStandardMaterial({ color: 0x181f2c, metalness: 0.7, roughness: 0.45 })
  );
  tableLeg.position.set(0, 0.41, 0);
  tableLeg.castShadow = true;
  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.07, 28),
    new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.62, metalness: 0.2 })
  );
  tableTop.position.set(0, 0.84, 0);
  tableTop.castShadow = true;
  const pizzaBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.06, 0.76),
    new THREE.MeshStandardMaterial({ color: 0x9c9484, roughness: 0.88 })
  );
  pizzaBox.position.set(0, 0.9, 0);
  pizzaBox.rotation.y = 0.25;
  const pizzaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.3, 0.035, 24),
    new THREE.MeshStandardMaterial({ color: 0xb37b2c, roughness: 0.74 })
  );
  pizzaDisc.position.set(0, 0.945, 0);
  tableGroup.add(tableLeg, tableTop, pizzaBox, pizzaDisc);

  // 做旧暗红皮高脚凳
  const stoolCushionMat = new THREE.MeshStandardMaterial({ color: 0x6b1d2b, roughness: 0.68 });
  for (const [sx, sz] of [[1.66, -1.32], [1.65, -2.72]]) {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, sz);
    const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.58, 10), pipeMat);
    sLeg.position.y = 0.29;
    const sBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 14), pipeMat);
    sBase.position.y = 0.015;
    const sSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.09, 18), stoolCushionMat);
    sSeat.position.y = 0.6;
    stool.add(sBase, sLeg, sSeat);
    hallway.add(stool);
  }

  const pepperoniGroup = new THREE.Group();
  const pepMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.65 });
  [[-0.1, -0.06], [0.09, -0.09], [0.11, 0.08], [-0.08, 0.1], [0, 0]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.015, 12), pepMat);
    p.position.set(px, 0.968, pz);
    pepperoniGroup.add(p);
  });
  tableGroup.add(pepperoniGroup);

  const pizzaEyeGroup = new THREE.Group();
  pizzaEyeGroup.position.set(0, 0.97, 0);
  const eyeBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xd6cfc0, roughness: 0.25 })
  );
  eyeBall.scale.set(1.12, 0.68, 1.12);
  const eyeIris = new THREE.Mesh(
    new THREE.SphereGeometry(0.078, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0xbe123c, emissiveIntensity: 1.4 })
  );
  eyeIris.position.set(0, 0.068, 0.04);
  const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 12), new THREE.MeshBasicMaterial({ color: 0x050208 }));
  eyeCore.position.set(0, 0.1, 0.085);
  pizzaEyeGroup.add(eyeBall, eyeIris, eyeCore);
  pizzaEyeGroup.visible = false;
  tableGroup.add(pizzaEyeGroup);

  const footprintsGroup = new THREE.Group();
  const oilMat = new THREE.MeshStandardMaterial({ color: 0x06040a, roughness: 0.18, metalness: 0.45 });
  [[-0.25, -3.2], [0.22, -2.35], [-0.24, -1.45], [0.22, -0.55], [-0.22, 0.35], [0.2, 1.2]].forEach(([fx, fz]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.012, 16), oilMat);
    pad.scale.set(0.85, 1, 1.25);
    pad.position.set(fx, 0.01, fz);
    footprintsGroup.add(pad);
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 10), oilMat);
      toe.position.set(fx + t * 0.092, 0.01, fz + 0.2);
      footprintsGroup.add(toe);
    }
  });
  footprintsGroup.visible = false;
  hallway.add(footprintsGroup);

  // 漂浮在手电筒光束里的微尘
  const dustCount = 95;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 3.8;
    dustPos[i * 3 + 1] = 0.4 + Math.random() * 2.6;
    dustPos[i * 3 + 2] = -6.2 + Math.random() * 8.2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      pixelRatio: { value: renderer.getPixelRatio() },
      beamPower: { value: 1 },
    },
    vertexShader: `
      uniform float time, pixelRatio;
      varying float illumination;
      void main() {
        float seed = dot(position, vec3(5.3, 4.1, 7.7));
        vec3 drift = vec3(sin(time * 0.28 + seed), cos(time * 0.22 + seed), 0.0) * 0.085;
        vec4 view = modelViewMatrix * vec4(position + drift, 1.0);
        float depth = max(-view.z, 0.1);
        vec2 beamCenter = vec2(0.14, -0.14) * (1.0 - depth / 6.5);
        float radius = length(view.xy - beamCenter) / depth;
        illumination = (1.0 - smoothstep(0.24, 0.6, radius))
          * smoothstep(0.45, 1.5, depth) * (1.0 - smoothstep(4.0, 8.5, depth));
        gl_PointSize = pixelRatio * clamp((7.5 + 2.5 * sin(seed)) / depth, 1.4, 4.3);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float illumination;
      uniform float beamPower;
      void main() {
        float disk = 1.0 - smoothstep(0.04, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(0.88, 0.84, 0.75, disk * illumination * beamPower * 0.28);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // 3D 贴脸杀玩偶
  const scareDolls = {
    bear: buildAnimatronic('bear', maxAniso),
    rabbit: buildAnimatronic('rabbit', maxAniso),
    fox: buildAnimatronic('fox', maxAniso),
    puppet: buildAnimatronic('puppet', maxAniso),
  };
  Object.values(scareDolls).forEach((d) => {
    d.setAppearance({ dark: true, stare: true, glowColor: 0xff1f4b, jawOpen: true, armsUp: true });
    d.root.visible = false;
    scene.add(d.root);
  });

  const FOCUS_POINTS = {
    bear_stare: [showcaseGroup, 0.06, 1.78, 0],
    bear_tilt: [showcaseGroup, 0.06, 1.78, 0],
    bear_jaw: [showcaseGroup, 0.1, 1.62, 0.12],
    bear_gone: [showcaseGroup, 0.05, 0.345, 0],
    press_glass: [showcaseGroup, 0.52, 1.93, 0.1],
    giant_bear: [showcaseGroup, 0.06, 2.12, 0],
    turned_away: [showcaseGroup, 0.06, 1.62, 0],
    rabbit_ear: [showcaseGroup, 0.03, 1.96, -1.09],
    fox_patch: [showcaseGroup, 0.03, 1.66, 1.1],
    extra_puppet: [showcaseGroup, 0.22, 1.6, 0.55],
    dark_trio: [showcaseGroup, 0.06, 1.55, 0],
    door_blocker: [hallway, 0, 1.48, -5.85],
    floating_table: [tableGroup, 0, 0.84, 0],
    vent_eyes: [hallway, 0, 3.18, -2.05],
    lights_out: [hallway, 0, 2.8, -2.5],
    poster_cry: [hallway, 2.2, 1.5, -2.55],
    neon_run: [hallway, 2.15, 2.48, -1.65],
    sign_upside: [hallway, 0, 2.74, -7.0],
    pizza_eye: [tableGroup, 0, 1.0, 0],
    cam_watch: [hallway, 2.12, 2.95, -3.45],
    footprints: [hallway, 0, 0.05, -0.6],
    red_light: [hallway, 0, 3.1, -1.8],
    door_smile: [hallway, 0, 1.32, -6.95],
    mirror_hall: [showcaseGroup, 0.06, 1.55, 0],
  };

  let currentAnomaly = null;
  let currentMods = {};
  let userYaw = 0;
  let userPitch = -0.02;
  let targetYaw = 0;
  let targetPitch = -0.02;
  let mode = 'idle'; // idle | walk-forward | walk-back | blackout | scare | focus
  let animT = 0;
  let focusTargetVec = new THREE.Vector3(0, 1.5, -5);
  let activeScareDoll = null;
  let exitTexCache = null;
  let batteryRatio = 1;

  // 待机微动计时（似动非动的瘆人细节）
  let nextMicroAt = 3.2;
  let activeMicro = null; // { doll, type, endAt }
  let nextFlickerAt = 4.5;
  let flickerEndAt = 0;

  function applyRoomState({ roomNumber = 0, anomalyId = null, mods = {} } = {}) {
    currentAnomaly = anomalyId;
    currentMods = mods || {};
    mode = 'idle';
    animT = 0;
    revealSpot.intensity = 0;
    if (activeScareDoll) {
      activeScareDoll.root.visible = false;
      activeScareDoll = null;
    }

    targetYaw = 0;
    targetPitch = -0.02;
    userYaw = 0;
    userPitch = -0.02;
    camera.position.copy(BASE_CAM_POS);

    if (exitTexCache) exitTexCache.dispose();
    exitTexCache = createExitSignTexture(roomNumber, maxAniso);
    exitSignMesh.material.map = exitTexCache;
    exitSignMesh.material.needsUpdate = true;
    exitSignMesh.rotation.z = anomalyId === 'sign_upside' ? Math.PI : 0;

    hallway.scale.x = anomalyId === 'mirror_hall' ? -1 : 1;

    const isRed = anomalyId === 'red_light';
    const isLightsOut = anomalyId === 'lights_out';
    const isDim = Boolean(currentMods.dimAmbience);

    tubeMat.color.setHex(isLightsOut ? 0x10141d : isRed ? 0xc81e3a : 0xcbe0f0);
    ceilingLight1.color.setHex(isRed ? 0xe11d48 : 0xcce0f5);
    ceilingLight2.color.setHex(isRed ? 0xe11d48 : 0xb8d4f0);
    hemiLight.intensity = isLightsOut ? 0.06 : isDim ? 0.14 : 0.26;
    scene.fog.color.setHex(isLightsOut ? 0x020306 : isRed ? 0x120408 : 0x030509);
    scene.background.setHex(isLightsOut ? 0x020306 : isRed ? 0x120408 : 0x030509);

    const darkAll = anomalyId === 'dark_trio';
    showcaseLight.color.setHex(darkAll ? 0xc81e3a : 0xd9b87e);
    showcaseLight.intensity = isLightsOut ? 0.25 : isDim ? 1.8 : 3.9;
    caseStrip.visible = !isLightsOut;
    caseStrip.material.color.setHex(isRed || darkAll ? 0x93293a : isDim ? 0x926e48 : 0xd7a26a);
    signSpill.visible = !isLightsOut;
    signSpill.color.setHex(isRed ? 0xa91d39 : 0x9bcfed);
    signSpill.intensity = isDim ? 0.85 : 2.4;

    const isTurnedAway = anomalyId === 'turned_away';
    const isGiantBear = anomalyId === 'giant_bear';

    bear.root.visible = anomalyId !== 'bear_gone';
    clawMarks.visible = anomalyId === 'bear_gone';
    bear.root.position.set(anomalyId === 'press_glass' ? 0.34 : -0.08, 0.32, 0);
    bear.root.scale.setScalar(isGiantBear ? 1.32 : anomalyId === 'press_glass' ? 1.12 : 1.0);
    bear.root.rotation.y = isTurnedAway ? -Math.PI / 2 : BEAR_YAW;
    bear.head.rotation.set(0, 0, 0);
    bear.setAppearance({
      dark: darkAll,
      stare: anomalyId === 'bear_stare' || anomalyId === 'press_glass',
      glowColor: anomalyId === 'press_glass' || darkAll ? 0xff1f4b : 0xffffff,
      jawOpen: anomalyId === 'bear_jaw' || anomalyId === 'press_glass',
      tilt: anomalyId === 'bear_tilt' ? 0.5 : 0,
      armsUp: anomalyId === 'press_glass',
    });

    rabbit.root.rotation.y = isTurnedAway ? -Math.PI / 2 : RABBIT_YAW;
    rabbit.setAppearance({
      dark: darkAll,
      glowColor: 0x22d3ee,
      brokenEar: anomalyId === 'rabbit_ear',
    });

    fox.root.rotation.y = isTurnedAway ? -Math.PI / 2 : FOX_YAW;
    fox.setAppearance({
      dark: darkAll,
      stare: anomalyId === 'fox_patch',
      glowColor: 0xff1f4b,
      patchOff: anomalyId === 'fox_patch',
    });

    puppet.root.visible = anomalyId === 'extra_puppet';
    puppet.setAppearance({ dark: true, stare: true, glowColor: 0xffffff });

    doorBlocker.root.visible = anomalyId === 'door_blocker';
    ventEyesGroup.visible = anomalyId === 'vent_eyes';
    tableGroup.position.y = anomalyId === 'floating_table' ? 0.72 : 0;
    tableGroup.rotation.set(0, 0, 0);

    neonMat.map = anomalyId === 'neon_run' ? neonRunTex : neonPizzaTex;
    neonMat.needsUpdate = true;

    posterMat.map = anomalyId === 'poster_cry' ? posterCryTex : posterNormalTex;
    posterMat.needsUpdate = true;

    if (anomalyId === 'cam_watch') {
      camPivot.rotation.set(0.22, -0.35, 0);
      camLedMat.color.setHex(0xff1f4b);
    } else {
      camPivot.rotation.set(0.32, -1.45, 0);
      camLedMat.color.setHex(0x2d9e77);
    }

    pepperoniGroup.visible = anomalyId !== 'pizza_eye';
    pizzaEyeGroup.visible = anomalyId === 'pizza_eye';
    footprintsGroup.visible = anomalyId === 'footprints';
    doorSmileMesh.visible = anomalyId === 'door_smile';
  }

  function addLookDelta(dxNorm, dyNorm) {
    if (mode !== 'idle') return;
    targetYaw = THREE.MathUtils.clamp(targetYaw - dxNorm * 1.45, -0.82, 0.82);
    targetPitch = THREE.MathUtils.clamp(targetPitch - dyNorm * 0.9, -0.34, 0.38);
  }

  function setBatteryRatio(ratio) {
    batteryRatio = Math.max(0, Math.min(1, ratio));
  }

  function playWalk(direction) {
    mode = direction === 'back' ? 'walk-back' : 'walk-forward';
    animT = 0;
  }

  // 瞬间断电全黑（看漏异常的第 1 步）
  function triggerBlackout() {
    mode = 'blackout';
    animT = 0;
    if (activeScareDoll) {
      activeScareDoll.root.visible = false;
      activeScareDoll = null;
    }
    ceilingLight1.intensity = 0;
    ceilingLight2.intensity = 0;
    showcaseLight.intensity = 0;
    caseStrip.visible = false;
    signSpill.visible = false;
    flashlight.intensity = 0;
    hemiLight.intensity = 0;
  }

  // 贴脸惊吓（灯一闪，吉祥物骤然出现在正前方）
  function playJumpscare(charId = 'bear') {
    mode = 'scare';
    animT = 0;
    activeScareDoll = scareDolls[charId] || scareDolls.bear;
    activeScareDoll.root.visible = true;
    activeScareDoll.root.position.set(0, 0.1, 1.84);
    activeScareDoll.root.rotation.set(0, 0, 0);
    activeScareDoll.root.scale.setScalar(1.1);
    camera.position.copy(BASE_CAM_POS);
    camera.lookAt(0, 1.58, 1.84);
  }

  // 惊吓后拉回异常处聚焦，并输出红圈在屏幕上的百分比坐标
  function focusAnomaly(anomalyId) {
    if (activeScareDoll) {
      activeScareDoll.root.visible = false;
      activeScareDoll = null;
    }
    const [parent, x, y, z] = FOCUS_POINTS[anomalyId] || [hallway, 0, 1.5, -2.5];
    const pt = parent.localToWorld(new THREE.Vector3(x, y, z));
    focusTargetVec.copy(pt);
    mode = 'focus';
    animT = 0;

    // 恢复柔和基础照明 + 红色聚光打亮异常点
    hemiLight.intensity = 0.35;
    showcaseLight.intensity = 2.6;
    caseStrip.visible = signSpill.visible = currentAnomaly !== 'lights_out';
    revealTarget.position.copy(pt);
    revealSpot.position.set(0.2, 2.2, 1.6);
    revealSpot.intensity = 12;
  }

  function getProjectedFocusScreenPct() {
    const v = focusTargetVec.clone().project(camera);
    return {
      xPct: Math.max(12, Math.min(88, (v.x * 0.5 + 0.5) * 100)),
      yPct: Math.max(14, Math.min(72, (-v.y * 0.5 + 0.5) * 100)),
    };
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 0.72 ? 72 : 60;
    camera.updateProjectionMatrix();
  }

  const lookVec = new THREE.Vector3();
  function update(dt, nowSec) {
    dustMat.uniforms.time.value = nowSec;
    dustPoints.visible = mode !== 'blackout' && mode !== 'scare';

    if (currentAnomaly === 'floating_table') {
      tableGroup.position.y = 0.72 + Math.sin(nowSec * 2.4) * 0.09;
      tableGroup.rotation.y = nowSec * 0.6;
      tableGroup.rotation.z = Math.sin(nowSec * 1.8) * 0.08;
    }

    // 吉祥物待机“似动非动”：偶尔转一下眼珠，或者关节咔哒抽一下！
    if (mode === 'idle') {
      if (activeMicro && nowSec >= activeMicro.endAt) {
        activeMicro.doll.setMicroMotion({ eyeX: 0, twitchZ: 0 });
        activeMicro = null;
      } else if (!activeMicro && nowSec >= nextMicroAt) {
        const candidates = [bear, rabbit, fox].filter((d) => d.root.visible);
        if (candidates.length > 0) {
          const doll = candidates[Math.floor(Math.random() * candidates.length)];
          const isEye = Math.random() < 0.55;
          if (isEye) {
            doll.setMicroMotion({ eyeX: 0.015, twitchZ: 0 });
            activeMicro = { doll, endAt: nowSec + 0.55 };
          } else {
            doll.setMicroMotion({ eyeX: 0, twitchZ: (Math.random() < 0.5 ? 1 : -1) * 0.065 });
            activeMicro = { doll, endAt: nowSec + 0.24 };
            if (onJointClick) onJointClick();
          }
        }
        nextMicroAt = nowSec + 3.2 + Math.random() * 3.8;
      }
    }

    if (mode === 'blackout') {
      renderer.render(scene, camera);
      return;
    }

    // 顶灯偶尔闪一下（老化接触不良感）
    if (mode !== 'scare') {
      if (nowSec >= nextFlickerAt) {
        flickerEndAt = nowSec + 0.09 + Math.random() * 0.09;
        nextFlickerAt = nowSec + (currentMods.flicker ? 2.0 + Math.random() * 2.4 : 4.2 + Math.random() * 4.5);
      }
      const isFlickOff = nowSec < flickerEndAt;

      if (currentAnomaly === 'lights_out') {
        ceilingLight1.intensity = 0;
        ceilingLight2.intensity = 0;
      } else if (currentAnomaly === 'red_light') {
        const flick = 2.4 + Math.sin(nowSec * 28) * 0.9;
        ceilingLight1.intensity = flick;
        ceilingLight2.intensity = flick;
      } else {
        const baseL1 = currentMods.dimAmbience ? 1.0 : 2.4;
        const baseL2 = currentMods.dimAmbience ? 0.9 : 2.0;
        ceilingLight1.intensity = isFlickOff ? 0.25 : baseL1;
        ceilingLight2.intensity = isFlickOff ? 0.35 : baseL2;
      }
      tubeMat.color.setHex(
        currentAnomaly === 'lights_out'
          ? 0x10141d
          : isFlickOff
            ? 0x3b4859
            : currentAnomaly === 'red_light'
              ? 0xc81e3a
              : 0xcbe0f0
      );
    }

    if (currentAnomaly === 'bear_stare' || currentAnomaly === 'press_glass') {
      bear.head.rotation.y = THREE.MathUtils.lerp(bear.head.rotation.y, 0.42 - userYaw * 0.4, Math.min(1, dt * 6));
    }
    camLed.visible = currentAnomaly === 'cam_watch' ? Math.floor(nowSec * 5) % 2 === 0 : true;

    if (mode === 'idle') {
      userYaw = THREE.MathUtils.lerp(userYaw, targetYaw, Math.min(1, dt * 11));
      userPitch = THREE.MathUtils.lerp(userPitch, targetPitch, Math.min(1, dt * 11));
      const breathY = Math.sin(nowSec * 2.1) * 0.016;
      const leanX = -Math.sin(userYaw) * 0.36;
      camera.position.set(BASE_CAM_POS.x + leanX, BASE_CAM_POS.y + breathY, BASE_CAM_POS.z);
      lookVec.set(
        camera.position.x + Math.sin(userYaw) * -6,
        camera.position.y + Math.sin(userPitch) * 6,
        camera.position.z - Math.cos(userYaw) * 6
      );
      camera.lookAt(lookVec);

      // 手电筒随剩余电量在最后 25% 微微闪烁
      const lowBatFlick = batteryRatio < 0.28 && Math.sin(nowSec * 36) > 0.6 ? 0.45 : 1.0;
      flashlight.intensity = 9.6 * lowBatFlick;
    } else if (mode === 'walk-forward') {
      animT += dt;
      const p = Math.min(1, animT / 0.34);
      const bob = Math.abs(Math.sin(p * Math.PI * 2.5)) * 0.09;
      camera.position.set(Math.sin(p * Math.PI * 2) * 0.05, BASE_CAM_POS.y + bob, THREE.MathUtils.lerp(BASE_CAM_POS.z, -1.6, p));
      camera.lookAt(0, 1.48, -7.2);
      flashlight.intensity = 9.2;
    } else if (mode === 'walk-back') {
      animT += dt;
      const p = Math.min(1, animT / 0.34);
      const turnAngle = p * Math.PI;
      const bob = Math.abs(Math.sin(p * Math.PI * 2)) * 0.07;
      camera.position.set(0, BASE_CAM_POS.y + bob, BASE_CAM_POS.z + p * 0.9);
      lookVec.set(
        camera.position.x + Math.sin(turnAngle) * 5,
        BASE_CAM_POS.y - 0.05,
        camera.position.z - Math.cos(turnAngle) * 5
      );
      camera.lookAt(lookVec);
      flashlight.intensity = 9.2;
    } else if (mode === 'focus') {
      animT += dt;
      const p = Math.min(1, animT / 0.38);
      camera.position.lerp(new THREE.Vector3(0.22, 1.56, 1.45), Math.min(1, p * 0.16));
      camera.lookAt(focusTargetVec);
      revealSpot.intensity = 10 + Math.sin(nowSec * 16) * 4;
      flashlight.intensity = 5.5;
    } else if (mode === 'scare' && activeScareDoll) {
      animT += dt;
      const jx = (Math.random() - 0.5) * 0.14;
      const jy = (Math.random() - 0.5) * 0.11;
      activeScareDoll.root.position.set(jx, 0.1 + jy, Math.min(2.02, 1.45 + animT * 2.8));
      activeScareDoll.head.rotation.z = Math.sin(nowSec * 58) * 0.24;
      ceilingLight1.color.setHex(Math.floor(nowSec * 28) % 2 === 0 ? 0xff1f4b : 0x94a3b8);
      ceilingLight1.intensity = 9.5;
      flashlight.intensity = 11;
      camera.position.set(jx * 0.45, BASE_CAM_POS.y + jy * 0.45, BASE_CAM_POS.z);
      camera.lookAt(0, 1.58, 1.78);
    }

    flashlight.position.copy(camera.position).add(new THREE.Vector3(0.14, -0.14, 0));
    camera.getWorldDirection(lookVec);
    flashTarget.position.copy(camera.position).addScaledVector(lookVec, 6.5);
    dustMat.uniforms.beamPower.value = Math.min(1, flashlight.intensity / 9.6);

    renderer.render(scene, camera);
  }

  function dispose() {
    if (exitTexCache) exitTexCache.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    renderer.dispose();
  }

  resize();
  applyRoomState({ roomNumber: 0, anomalyId: null, mods: {} });

  return {
    applyRoomState,
    addLookDelta,
    setBatteryRatio,
    playWalk,
    triggerBlackout,
    playJumpscare,
    focusAnomaly,
    getProjectedFocusScreenPct,
    resize,
    update,
    dispose,
  };
}

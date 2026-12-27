// 2027 跨年水晶雪球 V4.2 · 10 个活生生 3D Q 版穿冬衣围巾小人
// 遵循 character.md 简洁可爱比例（两只黑豆眼 + 笑线/担心嘴，无多余五官）与 feedback.md 活物反应规范
// V4.2 温暖欢乐升级：3 人手持仙女棒、狂热拍手、放烟花指天/拥抱/抛帽、摇雪球共摇、危险担心与松口气、跨年倒数跳/拥抱/围雪球手拉手转圈
(function (global) {
  'use strict';

  // 创建脸部纹理：mode = 'normal' | 'happy' | 'worry'
  function makeFaceTexture(skinHex, mode) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1e1b26';
    ctx.strokeStyle = '#1e1b26';
    ctx.lineCap = 'round';

    if (mode === 'happy') {
      // 开心弯弯眯眼 + 大笑线
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(46, 58, 7.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(82, 58, 7.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.arc(64, 68, 11.5, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
    } else if (mode === 'worry') {
      // 温柔担心：稍圆小眼 + 略微下倾小 O 嘴（不做惊恐鬼脸）
      ctx.beginPath(); ctx.ellipse(47, 58, 4.6, 5.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(81, 58, 4.6, 5.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.arc(64, 77, 5.5, 0, Math.PI * 2); ctx.stroke();
    } else {
      // 平时可爱竖椭圆黑豆眼 + 柔和微笑
      ctx.beginPath(); ctx.ellipse(47, 57, 4.8, 7.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(81, 57, 4.8, 7.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(64, 68, 9, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  // 创建头顶小爱心 / 小星星 Canvas Sprite
  function makeEmoteSprite(kind) {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    if (kind === 'heart') {
      ctx.fillStyle = '#ff7294';
      ctx.beginPath();
      ctx.moveTo(32, 50);
      ctx.bezierCurveTo(10, 34, 8, 16, 22, 16);
      ctx.bezierCurveTo(28, 16, 32, 22, 32, 25);
      ctx.bezierCurveTo(32, 22, 36, 16, 42, 16);
      ctx.bezierCurveTo(56, 16, 54, 34, 32, 50);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.arc(21, 24, 3.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const r = i % 2 === 0 ? 22 : 9;
        const x = 32 + Math.cos(a) * r;
        const y = 32 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
    const mat = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.28, 0.28, 1);
    return sp;
  }

  // 仙女棒暖金火星贴图
  function makeSparklerDot() {
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,235,1)');
    g.addColorStop(0.4, 'rgba(255,212,115,0.85)');
    g.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(cv);
  }

  function createVillager(spec, idx, sparkTex) {
    const root = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: spec.skin, roughness: 0.56 });
    const coatMat = new THREE.MeshStandardMaterial({ color: spec.coat, roughness: 0.62, metalness: 0.04 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: spec.scarf, roughness: 0.68 });
    const hatMat = new THREE.MeshStandardMaterial({ color: spec.hat, roughness: 0.64 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.72 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff3de, roughness: 0.66 });

    // 腿 + 冬靴
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.19, 0.11), bootMat);
    legL.position.set(-0.075, 0.095, 0);
    legL.castShadow = true;
    root.add(legL);
    const legR = legL.clone();
    legR.position.x = 0.075;
    root.add(legR);

    // 上半身冬装外套（圆润敦实，带白色绒边下摆）
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.19;
    root.add(bodyPivot);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.195, 0.34, 10), coatMat);
    torso.position.y = 0.17;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.032, 8, 16), creamMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.025;
    bodyPivot.add(hem);

    // 围巾（厚领圈 + 垂在胸前的围巾尾）
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.048, 8, 16), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.34;
    bodyPivot.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.04), scarfMat);
    tail.position.set(0.09, 0.23, 0.135);
    tail.rotation.z = -0.18;
    bodyPivot.add(tail);

    // 左右可挥动小手臂（肩部枢轴，支持指天/拍手/拥抱/手拉手）
    const armLPivot = new THREE.Group();
    armLPivot.position.set(-0.18, 0.30, 0);
    const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.21, 0.09), coatMat);
    armLMesh.position.y = -0.09;
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), scarfMat);
    handL.position.y = -0.20;
    armLPivot.add(armLMesh, handL);
    bodyPivot.add(armLPivot);

    const armRPivot = new THREE.Group();
    armRPivot.position.set(0.18, 0.30, 0);
    const armRMesh = armLMesh.clone();
    const handR = handL.clone();
    armRPivot.add(armRMesh, handR);
    bodyPivot.add(armRPivot);

    // V4.2 特效 #3：仙女棒（3 个小人手持仙女棒，平时零星冒金色火星，欢呼/跨年火星大增！）
    let sparkler = null;
    if (spec.sparkler) {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.010, 0.30, 5),
        new THREE.MeshBasicMaterial({ color: 0xe6c37a })
      );
      stick.position.set(0.04, -0.22, 0.10);
      stick.rotation.x = 0.95;
      armRPivot.add(stick);

      const tip = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sparkTex, color: 0xffe89e, transparent: true, opacity: 0.9,
        depthWrite: false, blending: THREE.AdditiveBlending
      }));
      tip.position.set(0.04, -0.14, 0.22);
      tip.scale.set(0.18, 0.18, 1);
      armRPivot.add(tip);

      // 棒尖 10 颗循环蹦出的金色小火星
      const spCount = 10;
      const spPos = new Float32Array(spCount * 3);
      const spSeeds = [];
      for (let k = 0; k < spCount; k++) {
        spSeeds.push({
          a: Math.random() * Math.PI * 2,
          b: (Math.random() - 0.3) * 1.4,
          phase: k / spCount,
          spd: 1.5 + Math.random() * 1.1
        });
      }
      const spGeo = new THREE.BufferGeometry();
      spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
      const spMat = new THREE.PointsMaterial({
        size: 0.085, map: sparkTex, color: 0xffd770, transparent: true, opacity: 0.85,
        depthWrite: false, blending: THREE.AdditiveBlending
      });
      const spPts = new THREE.Points(spGeo, spMat);
      spPts.position.copy(tip.position);
      armRPivot.add(spPts);
      sparkler = { tip, pts: spPts, geo: spGeo, mat: spMat, seeds: spSeeds };
    } else if (spec.lantern) {
      // 其余小人手提迷你暖金灯笼
      const lan = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.12, 0.09),
        new THREE.MeshBasicMaterial({ color: 0xffd773 })
      );
      lan.position.set(0, -0.28, 0.04);
      armRPivot.add(lan);
    }

    // 头部枢轴
    const headPivot = new THREE.Group();
    headPivot.position.y = 0.36;
    bodyPivot.add(headPivot);

    const headGeo = new THREE.SphereGeometry(0.165, 16, 14);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.position.y = 0.15;
    headMesh.castShadow = true;
    headPivot.add(headMesh);

    const faceNormal = makeFaceTexture(spec.skin, 'normal');
    const faceHappy = makeFaceTexture(spec.skin, 'happy');
    const faceWorry = makeFaceTexture(spec.skin, 'worry');
    const faceMat = new THREE.MeshBasicMaterial({ map: faceNormal });
    const facePatch = new THREE.Mesh(new THREE.CircleGeometry(0.135, 16), faceMat);
    facePatch.position.set(0, 0.15, 0.132);
    facePatch.scale.set(0.95, 0.88, 1);
    headPivot.add(facePatch);

    // 独立帽子组（用于放烟花欢呼时抛帽动画！特效 #13）
    const hatPivot = new THREE.Group();
    headPivot.add(hatPivot);
    if (spec.hatType === 'earmuff') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.02, 6, 16, Math.PI), hatMat);
      band.position.y = 0.17;
      hatPivot.add(band);
      for (const s of [-1, 1]) {
        const muff = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), creamMat);
        muff.position.set(s * 0.17, 0.16, 0);
        hatPivot.add(muff);
      }
    } else if (spec.hatType === 'beret') {
      const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.08, 12), hatMat);
      beret.position.set(0.02, 0.29, -0.02);
      beret.rotation.z = -0.18;
      hatPivot.add(beret);
    } else {
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.038, 8, 16), creamMat);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = 0.24;
      hatPivot.add(brim);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.158, 0.22, 12), hatMat);
      cap.position.y = 0.34;
      hatPivot.add(cap);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), creamMat);
      pom.position.y = 0.46;
      hatPivot.add(pom);
    }

    // 脚下柔和接地小影圆
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.20, 14),
      new THREE.MeshBasicMaterial({ color: 0x0f152a, transparent: true, opacity: 0.34, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    // 头顶小爱心 / 小星星反应贴片
    const emote = makeEmoteSprite(idx % 2 === 0 ? 'heart' : 'star');
    emote.position.set(0, 0.96, 0);
    root.add(emote);

    root.position.set(spec.x, -0.96, spec.z);
    root.rotation.y = spec.idleRot;
    root.scale.setScalar(spec.scale || 1.0);

    return {
      root,
      bodyPivot,
      headPivot,
      hatPivot,
      armLPivot,
      armRPivot,
      legL,
      legR,
      faceMat,
      faceNormal,
      faceHappy,
      faceWorry,
      emote,
      sparkler,
      hatType: spec.hatType,
      cheerRole: spec.cheerRole || 'point', // 'point' | 'toss' | 'hug'
      hugPartner: typeof spec.hugPartner === 'number' ? spec.hugPartner : -1,
      homeX: spec.x,
      homeZ: spec.z,
      baseY: -0.96,
      idleRot: spec.idleRot,
      phase: idx * 1.13 + Math.random() * 1.5,
      cheerTimer: 0,
      cheerTotal: 2.0,
      cheerBig: false,
      reliefTimer: 0,
      countdownJump: 0,
      lookTarget: null
    };
  }

  function buildCrowd(scene) {
    const group = new THREE.Group();
    scene.add(group);
    const sparkTex = makeSparklerDot();

    // 10 个穿暖色冬衣围巾的 Q 版小人：
    // 1 / 3 / 6 号手持暖金仙女棒；cheerRole 分配指天、抛帽、两两拥抱，让欢呼充满生活气息！
    const specs = [
      // 左侧 5 人观景小分队
      { x: -3.28, z: 1.12, nx: -2.02, nz: 2.05, idleRot:  0.65, skin: '#ffdcb4', coat: '#4c7a52', scarf: '#ffcf85', hat: '#365c3b', hatType: 'beanie',  lantern: true,  sparkler: false, cheerRole: 'toss',  scale: 0.96 },
      { x: -2.76, z: 1.88, nx: -1.62, nz: 2.58, idleRot:  0.55, skin: '#ffd6a5', coat: '#c84b4b', scarf: '#ffd97d', hat: '#8f3038', hatType: 'beanie',  lantern: false, sparkler: true,  cheerRole: 'point', scale: 1.04 },
      { x: -2.18, z: 2.38, nx: -1.84, nz: 3.02, idleRot:  1.95, skin: '#f6d1b8', coat: '#3c7a66', scarf: '#f4a261', hat: '#2c5a4b', hatType: 'beret',   lantern: false, sparkler: false, cheerRole: 'hug',   hugPartner: 3, scale: 0.98 },
      { x: -1.62, z: 2.58, nx: -1.18, nz: 3.08, idleRot:  0.28, skin: '#ffe0b5', coat: '#e39a3b', scarf: '#fff3da', hat: '#c07124', hatType: 'beanie',  lantern: false, sparkler: true,  cheerRole: 'hug',   hugPartner: 2, scale: 1.02 },
      { x: -1.24, z: 2.98, nx: -1.46, nz: 3.46, idleRot:  2.40, skin: '#f5cfa0', coat: '#635399', scarf: '#ffb5c8', hat: '#483b75', hatType: 'earmuff', lantern: true,  sparkler: false, cheerRole: 'point', scale: 0.94 },
      // 右侧 5 人观景小分队
      { x:  1.24, z: 2.98, nx:  1.46, nz: 3.46, idleRot: -2.40, skin: '#ffdbb0', coat: '#d96b8c', scarf: '#fff2d6', hat: '#a84768', hatType: 'beanie',  lantern: false, sparkler: false, cheerRole: 'toss',  scale: 0.94 },
      { x:  1.62, z: 2.58, nx:  1.18, nz: 3.08, idleRot: -0.30, skin: '#eac4a2', coat: '#3d689e', scarf: '#ffd670', hat: '#2d4e7a', hatType: 'beret',   lantern: false, sparkler: true,  cheerRole: 'hug',   hugPartner: 7, scale: 1.02 },
      { x:  2.18, z: 2.36, nx:  1.84, nz: 3.02, idleRot: -1.95, skin: '#ffe2ba', coat: '#d47448', scarf: '#cde6da', hat: '#9e4d29', hatType: 'earmuff', lantern: false, sparkler: false, cheerRole: 'hug',   hugPartner: 6, scale: 0.98 },
      { x:  2.76, z: 1.88, nx:  1.62, nz: 2.58, idleRot: -0.82, skin: '#f7d2ae', coat: '#b55670', scarf: '#ffe399', hat: '#85394f', hatType: 'beanie',  lantern: false, sparkler: false, cheerRole: 'toss',  scale: 1.04 },
      { x:  3.28, z: 1.12, nx:  2.02, nz: 2.05, idleRot: -0.65, skin: '#f5d0ad', coat: '#c28c40', scarf: '#ff9ab8', hat: '#8e6223', hatType: 'beret',   lantern: true,  sparkler: false, cheerRole: 'point', scale: 0.96 }
    ];

    const villagers = specs.map((s, i) => {
      const v = createVillager(s, i, sparkTex);
      group.add(v.root);
      return v;
    });

    function setFace(v, mode) {
      const tex = mode === 'happy' ? v.faceHappy : mode === 'worry' ? v.faceWorry : v.faceNormal;
      if (v.faceMat.map !== tex) {
        v.faceMat.map = tex;
        v.faceMat.needsUpdate = true;
      }
    }

    // 触发全体小人欢呼（big=true 时执行抛帽/拥抱/指天全套大反应！）
    function cheer(targetVec3, duration, big) {
      const dur = duration || 2.0;
      for (const v of villagers) {
        v.cheerTimer = Math.max(v.cheerTimer, dur);
        v.cheerTotal = Math.max(v.cheerTotal, dur);
        v.cheerBig = v.cheerBig || !!big;
        v.lookTarget = targetVec3 ? targetVec3.clone() : new THREE.Vector3(0, 5.2, -2.5);
        setFace(v, 'happy');
      }
    }

    // 跨年 3-2-1 倒数齐跳一拍
    function triggerCountdownJump() {
      for (const v of villagers) {
        v.countdownJump = 0.62;
        v.lookTarget = new THREE.Vector3(0, 6.0, -3.5);
        setFace(v, 'happy');
      }
    }

    // 危险解除后松一口气
    function triggerRelief() {
      for (const v of villagers) {
        v.reliefTimer = 1.15;
        setFace(v, 'happy');
      }
    }

    function layout(aspect, field) {
      const t = Math.max(0, Math.min(1, (aspect - 0.46) / 0.54));
      const D = 12.65;
      villagers.forEach((v, i) => {
        const s = specs[i];
        let x = s.nx + (s.x - s.nx) * t;
        let z = s.nz + (s.z - s.nz) * t;
        const hw = (field * aspect / 2) * (D - z) / D;
        const lim = hw * 0.92 - 0.32;
        if (Math.abs(x) > lim) x = Math.sign(x) * lim;
        const minR = 2.92;
        if (Math.hypot(x, z) < minR) z = Math.sqrt(Math.max(0, minR * minR - x * x));
        v.homeX = x;
        v.homeZ = z;
        v.root.position.x = x;
        v.root.position.z = z;
        v.root.scale.setScalar((s.scale || 1) * (0.9 + 0.1 * t));
      });
    }

    function updateSparkler(v, time, excited) {
      if (!v.sparkler) return;
      const sp = v.sparkler;
      const arr = sp.geo.attributes.position.array;
      const spread = excited ? 0.28 : 0.14;
      const spdMul = excited ? 1.85 : 0.85;
      for (let k = 0; k < sp.seeds.length; k++) {
        const s = sp.seeds[k];
        const u = (time * s.spd * spdMul + s.phase) % 1;
        const r = u * spread;
        arr[k * 3] = Math.cos(s.a + time * 1.4) * r;
        arr[k * 3 + 1] = Math.sin(s.b) * r - u * u * 0.11;
        arr[k * 3 + 2] = Math.sin(s.a) * r;
      }
      sp.geo.attributes.position.needsUpdate = true;
      sp.mat.size = excited ? 0.115 : 0.072;
      sp.mat.opacity = excited ? (0.78 + 0.22 * Math.sin(time * 24 + v.phase)) : (0.48 + 0.30 * Math.sin(time * 12 + v.phase));
      const tipSc = excited ? (0.24 + 0.06 * Math.sin(time * 28 + v.phase)) : (0.14 + 0.04 * Math.sin(time * 14 + v.phase));
      sp.tip.scale.set(tipSc, tipSc, 1);
    }

    // opts: { isFinale, finalePhase ('countdown'|'hug'|'circle'), fever, danger, tilt }
    function update(dt, time, opts) {
      const o = typeof opts === 'boolean' ? { isFinale: opts } : (opts || {});
      const isFinale = !!o.isFinale;
      const fPhase = o.finalePhase || 'circle';
      const isFever = !!o.fever;
      const isDanger = !!o.danger;
      const tilt = o.tilt || 0;

      for (let i = 0; i < villagers.length; i++) {
        const v = villagers[i];
        let targetX = v.homeX;
        let targetZ = v.homeZ;
        let excited = isFinale || isFever || v.cheerTimer > 0;

        // 复位帽子默认高度
        v.hatPivot.position.y = 0;
        v.hatPivot.rotation.set(0, 0, 0);

        if (isFinale && fPhase === 'circle') {
          // V4.2 特效 #20：跨年大秀手拉手围着水晶雪球转圈欢舞！
          setFace(v, 'happy');
          const ringR = 3.12;
          const baseAng = (i / villagers.length) * Math.PI * 2;
          const ang = baseAng + time * 0.58;
          targetX = Math.sin(ang) * ringR;
          targetZ = Math.cos(ang) * ringR;
          v.root.position.x += (targetX - v.root.position.x) * Math.min(1, dt * 5);
          v.root.position.z += (targetZ - v.root.position.z) * Math.min(1, dt * 5);

          const hop = Math.abs(Math.sin(time * 8.5 + v.phase));
          v.root.position.y = v.baseY + hop * 0.28;
          // 面向雪球中心，张开双臂与左右伙伴手拉手
          const faceCenter = Math.atan2(-v.root.position.x, -v.root.position.z);
          v.root.rotation.y = faceCenter;
          v.headPivot.rotation.x = -0.32;
          v.armLPivot.rotation.z = -1.22 + Math.sin(time * 8.5 + v.phase) * 0.16;
          v.armRPivot.rotation.z =  1.22 - Math.sin(time * 8.5 + v.phase) * 0.16;
          v.armLPivot.rotation.x = -0.15;
          v.armRPivot.rotation.x = -0.15;
          v.bodyPivot.rotation.z = Math.sin(time * 6 + v.phase) * 0.10;
          v.emote.material.opacity = 0.85;
          v.emote.position.y = 0.98 + Math.sin(time * 5 + v.phase) * 0.08;
        } else if (isFinale && fPhase === 'hug') {
          // V4.2 特效 #20：零点瞬间两两靠近拥抱蹦跳！
          setFace(v, 'happy');
          const pIdx = i % 2 === 0 ? i + 1 : i - 1;
          const mate = villagers[pIdx];
          if (mate) {
            const mx = (v.homeX + mate.homeX) * 0.5;
            const mz = (v.homeZ + mate.homeZ) * 0.5;
            targetX = mx + (v.homeX - mx) * 0.36;
            targetZ = mz + (v.homeZ - mz) * 0.36;
            v.root.rotation.y = Math.atan2(mate.homeX - v.homeX, mate.homeZ - v.homeZ);
          }
          v.root.position.x += (targetX - v.root.position.x) * Math.min(1, dt * 7);
          v.root.position.z += (targetZ - v.root.position.z) * Math.min(1, dt * 7);
          const hop = Math.abs(Math.sin(time * 10 + i));
          v.root.position.y = v.baseY + hop * 0.32;
          v.headPivot.rotation.x = -0.14;
          v.armLPivot.rotation.x = -1.15;
          v.armRPivot.rotation.x = -1.15;
          v.armLPivot.rotation.z = 0.35;
          v.armRPivot.rotation.z = -0.35;
          v.bodyPivot.rotation.z = Math.sin(time * 9 + v.phase) * 0.12;
          v.emote.material.opacity = 0.95;
          v.emote.position.y = 1.02 + Math.sin(time * 6 + v.phase) * 0.07;
        } else if (v.countdownJump > 0) {
          // V4.2 特效 #17：3-2-1 倒数齐跳一拍
          v.countdownJump = Math.max(0, v.countdownJump - dt);
          const k = 1 - v.countdownJump / 0.62;
          v.root.position.x += (v.homeX - v.root.position.x) * Math.min(1, dt * 6);
          v.root.position.z += (v.homeZ - v.root.position.z) * Math.min(1, dt * 6);
          v.root.position.y = v.baseY + Math.sin(k * Math.PI) * 0.48;
          v.headPivot.rotation.x = -0.45;
          v.armLPivot.rotation.z = -2.45;
          v.armRPivot.rotation.z = 2.45;
          v.armLPivot.rotation.x = -0.25;
          v.armRPivot.rotation.x = -0.25;
          v.emote.material.opacity = Math.sin(k * Math.PI);
          v.emote.position.y = 1.02;
        } else if (v.cheerTimer > 0) {
          // 欢呼反应（特效 #13：指天仰望 / 抱在一起跳 / 抛帽接住）
          v.cheerTimer = Math.max(0, v.cheerTimer - dt);
          if (v.cheerTimer <= 0) v.cheerBig = false;
          setFace(v, 'happy');

          const useBigPose = v.cheerBig;
          if (useBigPose && v.cheerRole === 'hug' && v.hugPartner >= 0) {
            const mate = villagers[v.hugPartner];
            const mx = (v.homeX + mate.homeX) * 0.5;
            const mz = (v.homeZ + mate.homeZ) * 0.5;
            targetX = mx + (v.homeX - mx) * 0.42;
            targetZ = mz + (v.homeZ - mz) * 0.42;
            v.root.position.x += (targetX - v.root.position.x) * Math.min(1, dt * 7);
            v.root.position.z += (targetZ - v.root.position.z) * Math.min(1, dt * 7);
            const hop = Math.abs(Math.sin(time * 9.5 + (i >> 1)));
            v.root.position.y = v.baseY + hop * 0.30;
            v.root.rotation.y = Math.atan2(mate.homeX - v.homeX, mate.homeZ - v.homeZ);
            v.headPivot.rotation.x = -0.22;
            v.armLPivot.rotation.x = -1.1;
            v.armRPivot.rotation.x = -1.1;
            v.armLPivot.rotation.z = 0.32;
            v.armRPivot.rotation.z = -0.32;
          } else {
            v.root.position.x += (v.homeX - v.root.position.x) * Math.min(1, dt * 6);
            v.root.position.z += (v.homeZ - v.root.position.z) * Math.min(1, dt * 6);
            const hop = Math.abs(Math.sin(time * 8.4 + v.phase));
            v.root.position.y = v.baseY + hop * 0.28;

            const lt = v.lookTarget || new THREE.Vector3(0, 5.2, -3);
            const targetRot = Math.atan2(lt.x - v.root.position.x, lt.z - v.root.position.z);
            let diff = targetRot - v.root.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            v.root.rotation.y += diff * Math.min(1, dt * 8);
            v.headPivot.rotation.x += (-0.54 - v.headPivot.rotation.x) * Math.min(1, dt * 8);

            if (useBigPose && v.cheerRole === 'toss' && v.hatType !== 'earmuff') {
              // 抛起帽子旋转落回头顶！
              const tossK = ((time * 1.15 + v.phase) % 1);
              const arc = Math.sin(tossK * Math.PI);
              v.hatPivot.position.y = arc * 0.56;
              v.hatPivot.rotation.x = tossK * Math.PI * 2;
              v.hatPivot.rotation.z = Math.sin(tossK * Math.PI) * 0.35;
              v.armLPivot.rotation.z = -2.45 + Math.sin(time * 12 + v.phase) * 0.25;
              v.armRPivot.rotation.z =  2.45 - Math.sin(time * 12 + v.phase) * 0.25;
              v.armLPivot.rotation.x = -0.3;
              v.armRPivot.rotation.x = -0.3;
            } else {
              // 单手指天仰望 + 另一手欢快挥舞
              const wave = Math.sin(time * 13 + v.phase) * 0.32;
              v.armRPivot.rotation.z = 2.72;
              v.armRPivot.rotation.x = -0.45;
              v.armLPivot.rotation.z = -2.15 + wave;
              v.armLPivot.rotation.x = -0.25;
            }
          }

          v.bodyPivot.rotation.z = Math.sin(time * 7 + v.phase) * 0.08 + tilt * 0.65;
          const eProg = Math.min(1, v.cheerTimer / 1.4);
          v.emote.material.opacity = Math.min(1, eProg * 1.4);
          v.emote.position.y = 0.96 + Math.sin(time * 5 + v.phase) * 0.08 + (1 - eProg) * 0.22;
        } else if (isDanger) {
          // V4.2 特效 #16：温柔担心表情（绝不惊恐）
          setFace(v, 'worry');
          v.root.position.x += (v.homeX - v.root.position.x) * Math.min(1, dt * 6);
          v.root.position.z += (v.homeZ - v.root.position.z) * Math.min(1, dt * 6);
          v.root.position.y = v.baseY;
          const lookGlobe = Math.atan2(-v.root.position.x, -v.root.position.z);
          let diff = lookGlobe - v.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          v.root.rotation.y += diff * Math.min(1, dt * 6);
          v.headPivot.rotation.x = -0.35 + Math.sin(time * 7 + v.phase) * 0.05;
          v.bodyPivot.rotation.z = Math.sin(time * 8 + v.phase) * 0.06;
          // 双手微抬护胸
          v.armLPivot.rotation.x = -0.95;
          v.armRPivot.rotation.x = -0.95;
          v.armLPivot.rotation.z = 0.42;
          v.armRPivot.rotation.z = -0.42;
          v.emote.material.opacity = Math.max(0, v.emote.material.opacity - dt * 3);
        } else if (v.reliefTimer > 0) {
          // V4.2 特效 #16：危险解除后明显松一口气（轻耸肩再舒展）
          v.reliefTimer = Math.max(0, v.reliefTimer - dt);
          setFace(v, 'happy');
          const k = 1 - v.reliefTimer / 1.15;
          v.root.position.y = v.baseY + Math.sin(k * Math.PI) * 0.08;
          v.bodyPivot.scale.y = 1 + Math.sin(k * Math.PI * 2) * 0.06;
          v.headPivot.rotation.x = Math.sin(k * Math.PI) * 0.18;
          v.armLPivot.rotation.z = -0.45 * Math.sin(k * Math.PI);
          v.armRPivot.rotation.z =  0.45 * Math.sin(k * Math.PI);
          v.armLPivot.rotation.x = 0;
          v.armRPivot.rotation.x = 0;
          v.emote.material.opacity = Math.sin(k * Math.PI) * 0.85;
          v.emote.position.y = 0.94 + k * 0.16;
        } else if (isFever) {
          // V4.2 特效 #8：三连狂热期间，全体小人有节奏一起拍手！
          setFace(v, 'happy');
          v.root.position.x += (v.homeX - v.root.position.x) * Math.min(1, dt * 6);
          v.root.position.z += (v.homeZ - v.root.position.z) * Math.min(1, dt * 6);
          const beat = Math.abs(Math.sin(time * 10 + v.phase * 0.3));
          v.root.position.y = v.baseY + beat * 0.12;
          v.headPivot.rotation.x = -0.15 + beat * 0.08;
          // 胸前合掌节奏拍手
          const clap = Math.pow(Math.sin(time * 10 + v.phase * 0.3), 2);
          v.armLPivot.rotation.x = -1.15;
          v.armRPivot.rotation.x = -1.15;
          v.armLPivot.rotation.z = 0.18 + clap * 0.52;
          v.armRPivot.rotation.z = -0.18 - clap * 0.52;
          v.bodyPivot.rotation.z = Math.sin(time * 5 + v.phase) * 0.07 + tilt * 0.85;
          v.emote.material.opacity = 0.65;
          v.emote.position.y = 0.94 + beat * 0.07;
        } else {
          // 平时轻松过日子 + 摇雪球时跟着雪球方向左右摇摆（特效 #14）
          setFace(v, 'normal');
          v.root.position.x += (v.homeX - v.root.position.x) * Math.min(1, dt * 5);
          v.root.position.z += (v.homeZ - v.root.position.z) * Math.min(1, dt * 5);
          v.root.position.y = v.baseY;
          let diff = v.idleRot - v.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          v.root.rotation.y += diff * Math.min(1, dt * 2.6);
          v.bodyPivot.scale.y = 1 + Math.sin(time * 2.2 + v.phase) * 0.03;
          v.bodyPivot.rotation.z = Math.sin(time * 1.5 + v.phase) * 0.055 - tilt * 1.15;
          v.headPivot.rotation.x = Math.sin(time * 2.6 + v.phase * 1.3) * 0.09;
          v.armLPivot.rotation.z = -0.14 + Math.sin(time * 1.8 + v.phase) * 0.08 - Math.abs(tilt) * 1.4;
          v.armRPivot.rotation.z =  0.14 - Math.sin(time * 1.8 + v.phase) * 0.08 + Math.abs(tilt) * 1.4;
          v.armLPivot.rotation.x = v.sparkler ? -0.58 : 0; // 拿仙女棒的手微微前举展示火星！
          v.armRPivot.rotation.x = v.sparkler ? -0.68 : 0;
          v.emote.material.opacity = Math.max(0, v.emote.material.opacity - dt * 2.8);
        }

        updateSparkler(v, time, excited);
      }
    }

    return { group, villagers, cheer, triggerCountdownJump, triggerRelief, update, layout };
  }

  global.NY_CHARACTERS = { buildCrowd: buildCrowd };
})(window);

// 2027 跨年水晶雪球 V4 · Three.js r128 主渲染场景、水晶球材质、烟花预览与镜头演出
// 严格遵守：不开启 outputEncoding = THREE.sRGBEncoding，保持线性高通透鲜艳暖光层次
(function (global) {
  'use strict';

  const cfg = global.NY_CONFIG;
  const G = cfg.GLOBE;

  // 创建始终正对镜头不倒置的清晰大号年份数字贴图
  function makeYearLabelTexture(year, colorHex) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);
    ctx.font = '900 88px Arial, "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const txt = String(year);
    // V4.2：描边改为与球同色系的深色（不再是纯黑贴纸感）
    const deep = year === 2027
      ? new THREE.Color('#6b4512')
      : new THREE.Color(colorHex).multiplyScalar(0.34).lerp(new THREE.Color('#1c0f2e'), 0.32);
    const deepCss = '#' + deep.getHexString();
    // 2021–2026 可发射球：最外一圈细金边，呼应金冠
    if (year >= 2021 && year <= 2026) {
      ctx.lineWidth = 21;
      ctx.strokeStyle = '#ffd36e';
      ctx.strokeText(txt, 128, 66);
    }
    ctx.lineWidth = year >= 2021 && year <= 2026 ? 14 : 15;
    ctx.strokeStyle = deepCss;
    ctx.strokeText(txt, 128, 66);
    // 奶油暖白字芯
    ctx.fillStyle = year === 2027 ? '#fff3b8' : '#fffdf7';
    ctx.fillText(txt, 128, 66);
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    return tex;
  }

  // 创建水晶球微光泽 Fresnel 轮廓高光着色器（柔和不遮糊球体！）
  const makeGlassMaterial=Atelier.glass;
  function createGameScene(canvas, initialCity) {
    const renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.max(1,Math.min(2.25,Math.max(window.devicePixelRatio||1,1.55),Math.sqrt(3000000/(innerWidth*innerHeight)))));
    // 明确保持线性输出，不开启 THREE.sRGBEncoding（避免 r128 发白洗灰）
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialCity.skyMid);
    scene.fog = new THREE.FogExp2(initialCity.skyHorizon, 0.011);

    const camera = new THREE.PerspectiveCamera(44, 1, 0.5, 90);
    const baseCamPos = new THREE.Vector3(0, 2.75, 11.2);
    const baseLookAt = new THREE.Vector3(0, 2.15, -0.35);
    camera.position.copy(baseCamPos);
    camera.lookAt(baseLookAt);

    // ===== 分层暖金 × 暮蓝三点光影（暮夜氛围浓郁、暖灯发光通透不泛白） =====
    const hemiLight = new THREE.HemisphereLight(0x9ab4ff, 0x6f4c64, 0.52);
    scene.add(hemiLight);

    // 3/4 侧暖金主光（贴地柔影，控制强度避免雪地过曝）
    const keyLight = new THREE.DirectionalLight(0xffdbae, 0.81);
    keyLight.position.set(-5.8, 9.2, 7.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    const sc = 6.5;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.00065;
    keyLight.shadow.normalBias=.018;
    scene.add(keyLight);

    // 轻柔冷蓝紫逆光勾边（立体通透感）
    const rimLight = new THREE.DirectionalLight(0x98adff, 0.7);
    rimLight.position.set(6.5, 5.4, -7.2);
    scene.add(rimLight);

    // 底座铭牌暖琥珀烘托补光
    const warmBounce = new THREE.PointLight(0xffb561, 0.85, 8.5, 1.5);
    warmBounce.position.set(0, -0.05, 3.3);
    scene.add(warmBounce);

    // ===== 世界、地标、底座与 10 个 Q 版小人 =====
    const worldApi = global.NY_LANDMARKS.buildWorld(scene, initialCity);
    const crowdApi = global.NY_CHARACTERS.buildCrowd(scene);
    const fwApi = global.NY_FX.createFireworkSystem(scene);

    // 水晶雪球摇晃枢轴（底部圆沿贴合雪地 y = -0.92，整座雪球真实 3D 摇晃！）
    const globePivot = new THREE.Group();
    globePivot.position.set(0, -0.92, 0);
    scene.add(globePivot);

    const globeContent = new THREE.Group();
    globeContent.position.set(0, 0.92, 0);
    globePivot.add(globeContent);

    const baseApi = global.NY_LANDMARKS.buildGlobeBase(initialCity);
    globeContent.add(baseApi.group);
    Atelier.trim(baseApi.group);

    // 水晶球玻璃碗（顶部留敞口以便真实落球，边缘镶一圈细腻鎏金敞口环）
    const thetaOpen = Math.acos((G.topOpenY - G.cy) / G.radius);
    const glassGeo = new THREE.SphereGeometry(G.radius, 88, 58, 0, Math.PI * 2, thetaOpen, Math.PI - thetaOpen);
    const glassBackMat = makeGlassMaterial(false);
    const glassFrontMat = makeGlassMaterial(true);
    const glassBack = new THREE.Mesh(glassGeo, glassBackMat);
    glassBack.position.y = G.cy;
    glassBack.renderOrder = 1;
    globeContent.add(glassBack);

    const glassFront = new THREE.Mesh(glassGeo, glassFrontMat);
    glassFront.position.y = G.cy;
    glassFront.renderOrder = 4;
    globeContent.add(glassFront);

    // 顶部鎏金敞口环（清楚标识危险线与落球口！）
    const openRingR = Math.sin(thetaOpen) * G.radius;
    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xf2c86b, roughness: 0.28, metalness: 0.62,
      emissive: 0x5c3c0c, emissiveIntensity: 0.25
    });
    const openLip = new THREE.Mesh(new THREE.TorusGeometry(openRingR, 0.038, 18, 104), lipMat);
    openLip.rotation.x = Math.PI / 2;
    openLip.position.y = G.topOpenY;
    globeContent.add(openLip);

    // 精致圆弧玻璃高光（严格贴合水晶球金色顶环下方左侧玻璃表面，绝不伸出顶环上方！）
    const fillet=new THREE.Mesh(new THREE.TorusGeometry(openRingR+.038,.014,8,96),Atelier.metal());fillet.rotation.x=Math.PI/2;fillet.position.y=G.topOpenY-.042;globeContent.add(fillet);

    // V4.2 特效 #8：三连狂热时环绕顶部金环旋转闪耀的金色星芒点环
    const feverRingPts = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      feverRingPts.push(Math.cos(a) * (openRingR + 0.08), 0, Math.sin(a) * (openRingR + 0.08));
    }
    const feverRingGeo = new THREE.BufferGeometry();
    feverRingGeo.setAttribute('position', new THREE.Float32BufferAttribute(feverRingPts, 3));
    const feverRingMat = new THREE.PointsMaterial({
      size: 0.16, map: global.NY_LANDMARKS.makeSoftGlowTexture('#ffe68f', 0.95),
      color: 0xffe48a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const feverRing = new THREE.Points(feverRingGeo, feverRingMat);
    feverRing.position.y = G.topOpenY + 0.04;
    globeContent.add(feverRing);

    const snowApi = global.NY_FX.createSnowSystem(globeContent, scene, G);

    // 球体容器
    const ballsGroup = new THREE.Group();
    globeContent.add(ballsGroup);

    // 缓存球体共享材质纹理
    const labelTexCache = {};
    cfg.BALL_LEVELS.forEach(l => {
      labelTexCache[l.year] = makeYearLabelTexture(l.year, l.color);
    });
    const sphereGeoShared = new THREE.SphereGeometry(1, 36, 28);

    const gemGeo=new THREE.OctahedronGeometry(.17,0);
    const crownGeo = new THREE.TorusGeometry(0.32, 0.05, 8, 16);
    const starRingGeo = new THREE.TorusGeometry(1.22, 0.045, 10, 36);
    const goldRingMat = Atelier.metal();
    const glowDotTex = global.NY_LANDMARKS.makeSoftGlowTexture('#ffe19c', 0.9);

    function createBallVisual(year, radius) {
      const lvl = cfg.LEVEL_BY_YEAR[year];
      const root = new THREE.Group();

      // 外层微光泽半透水晶壳（通透鲜艳，绝不发灰发白！）
      const shellMat = Atelier.jewel(lvl);
      const shell = new THREE.Mesh(sphereGeoShared, shellMat);
      shell.scale.setScalar(radius);
      shell.castShadow = true;
      shell.renderOrder = 2;
      root.add(shell);

      // 始终正对镜头不倒置的大号清晰年份数字 Sprite
      const labelMat = new THREE.SpriteMaterial({
        map: labelTexCache[year],
        transparent: true,
        depthWrite: false,
        depthTest: false
      });
      const label = new THREE.Sprite(labelMat);
      label.scale.set(radius * 1.83, radius * 0.99, 1);
      label.renderOrder = 7;
      root.add(label);

      // 高光选圈（预览 / 引线 / 可发射微脉动）
      const hlRing = new THREE.Mesh(
        new THREE.RingGeometry(radius * 1.06, radius * 1.22, 28),
        new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
      );
      hlRing.renderOrder = 6;
      root.add(hlRing);

      // 2021–2026 金色微冠标识（提醒玩家可往上划放烟花！）
      let crown = null;
      if (year >= 2021 && year <= 2026) {
        crown = new THREE.Group();
        crown.position.y = radius * 0.96;
        const ring = new THREE.Mesh(crownGeo, goldRingMat);
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(radius * 1.2);
        crown.add(ring);
        const gem = new THREE.Mesh(gemGeo, goldRingMat);
        gem.scale.setScalar(radius);gem.position.y = radius * 0.18;
        crown.add(gem);
        root.add(crown);
      }

      // 2027 双层金色星环
      let starRings = null;
      if (year === 2027) {
        starRings = new THREE.Group();
        const r1 = new THREE.Mesh(starRingGeo, goldRingMat);
        r1.scale.setScalar(radius);
        r1.rotation.x = 0.6;
        const r2 = new THREE.Mesh(starRingGeo, goldRingMat);
        r2.scale.setScalar(radius * 1.12);
        r2.rotation.x = -0.6;
        r2.rotation.y = 0.7;
        starRings.add(r1, r2);
        root.add(starRings);
      }

      return { root, shell, label, hlRing, crown, starRings, year, radius };
    }

    // 同步球体 Mesh Map
    const ballVisuals = new Map();
    function rebuildBallVisualIfNeeded(b) {
      let v = ballVisuals.get(b.id);
      if (v && v.year !== b.year) {
        ballsGroup.remove(v.root);
        v.hlRing.geometry.dispose();v.shell.material.dispose();
        v.label.material.dispose();
        v.hlRing.material.dispose();
        ballVisuals.delete(b.id);
        v = null;
      }
      if (!v) {
        v = createBallVisual(b.year, b.r);
        ballsGroup.add(v.root);
        ballVisuals.set(b.id, v);
      }
      return v;
    }

    // ===== 瞄准待落球 + 柔和瞄准虚线 + 落点环 =====
    const aimGroup = new THREE.Group();
    globeContent.add(aimGroup);
    let aimBallVis = createBallVisual(2019, cfg.LEVEL_BY_YEAR[2019].radius);
    let aimBallYear = 2019;
    aimGroup.add(aimBallVis.root);

    const hero = createBallVisual(2027, cfg.LEVEL_BY_YEAR[2027].radius);
    hero.root.visible = false;
    hero.hlRing.visible = false;
    hero.label.renderOrder = 12;
    globeContent.add(hero.root);

    const aimLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -3, 0)]);
    const aimLineMat = new THREE.LineDashedMaterial({
      color: 0xffe8b8, dashSize: 0.14, gapSize: 0.12, transparent: true, opacity: 0.72, depthWrite: false
    });
    const aimLine = new THREE.Line(aimLineGeo, aimLineMat);
    aimLine.computeLineDistances();
    aimLine.renderOrder = 3;
    aimGroup.add(aimLine);

    const landRing = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1.04, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff0c9, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
    );
    landRing.renderOrder = 3;
    aimGroup.add(landRing);

    // ===== 实时烟花范围预览光域 & 金丝引线连线 =====
    const previewGroup = new THREE.Group();
    globeContent.add(previewGroup);

    const previewDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 36),
      new THREE.MeshBasicMaterial({ color: 0xffa6d1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })
    );
    previewDisc.renderOrder = 2;
    previewDisc.visible = false;
    previewGroup.add(previewDisc);

    const previewCol = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 4.2),
      new THREE.MeshBasicMaterial({ color: 0xffa65e, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide })
    );
    previewCol.renderOrder = 2;
    previewCol.visible = false;
    previewGroup.add(previewCol);

    // 金龙正弦光带
    const waveLineMat = new THREE.LineBasicMaterial({ color: 0xffd766, transparent: true, opacity: 0.85 });
    const waveLinePts = [];
    for (let i = 0; i < 32; i++) waveLinePts.push(new THREE.Vector3(0, 0, 0));
    const waveLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(waveLinePts), waveLineMat);
    waveLine.visible = false;
    previewGroup.add(waveLine);

    // 金丝引线连接线（未燃段 + 已燃亮金段 + 飞驰火花光球，特效 #15）
    const fuseLineMat = new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.88 });
    const fuseLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), fuseLineMat);
    fuseLine.visible = false;
    fuseLine.renderOrder = 8;
    previewGroup.add(fuseLine);

    const fuseBurnMat = new THREE.LineBasicMaterial({ color: 0xff9b42, transparent: true, opacity: 0.96 });
    const fuseBurnLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), fuseBurnMat);
    fuseBurnLine.visible = false;
    fuseBurnLine.renderOrder = 9;
    previewGroup.add(fuseBurnLine);

    const fuseSpark = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowDotTex, color: 0xfff3c8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    fuseSpark.scale.set(0.82, 0.82, 1);
    fuseSpark.visible = false;
    fuseSpark.renderOrder = 10;
    previewGroup.add(fuseSpark);

    // 升空烟花流光球
    const launchComet = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowDotTex, color: 0xffe29c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    launchComet.scale.set(0.85, 0.85, 1);
    launchComet.visible = false;
    launchComet.renderOrder = 9;
    scene.add(launchComet);

    // 屏幕投影辅助
    const raycaster = new THREE.Raycaster();
    const gamePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hitVec = new THREE.Vector3();
    function clientToWorld(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
      if (raycaster.ray.intersectPlane(gamePlane, hitVec)) {
        return { x: hitVec.x, y: hitVec.y };
      }
      return { x: 0, y: G.cy };
    }

    function worldToClient(x, y, z) {
      const v = new THREE.Vector3(x, y, z || 0);
      v.project(camera);
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-v.y * 0.5 + 0.5) * rect.height
      };
    }

    // 响应式相机布局（400×580、375×812、1280×720 三种尺寸都完整饱满！）
    function resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setSize(w, h, false);
      const aspect = w / Math.max(1, h);
      camera.aspect = aspect;

      // Frame the actual play volume with a consistent tabletop perspective.
      // V4.2：竖屏顶部 HUD 变矮 → 视线略下移，让雪球整体上移、前排小人脚离开底部按钮；
      //       横屏把雪球放大（视野收窄），减少空天空。
      const land = Math.max(0, Math.min(1, (aspect - 1.0) / 0.55));
      const field = Math.max(10.25, 5.48 / aspect) * (1 - 0.15 * land);
      const lookY = aspect < 0.62 ? 1.62 : aspect < 1.0 ? 1.5 : 1.5 + 0.28 * land;
      baseCamPos.set(0,3.25,12.65);
      baseLookAt.set(0,lookY,-.4);
      if (worldApi.layout) worldApi.layout(aspect, field);
      if (crowdApi.layout) crowdApi.layout(aspect, field);
      camera.fov=2*Math.atan(field/25.3)*180/Math.PI;
      camera.position.copy(baseCamPos);camera.lookAt(baseLookAt);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
    }

    resize();
    window.addEventListener('resize', resize);

    let camShake = 0;
    let time = 0;
    let finaleBeat = 0;
    let finaleCountdownStep = 0;
    let finaleLanternsSpawned = false;
    let ambientFwTimer = 5.5;
    let wasDangerous = false;
    let onCountdownCb = null;

    function triggerCamShake(amount) {
      camShake = Math.min(0.45, Math.max(camShake, amount));
    }

    function setCity(city) {
      scene.background = new THREE.Color(city.skyMid);
      scene.fog = new THREE.FogExp2(city.skyHorizon, 0.011);
      fwApi.clear();
      finaleBeat = 0;
      finaleCountdownStep = 0;
      finaleLanternsSpawned = false;
      wasDangerous = false;
      camera.position.copy(baseCamPos);
      camera.lookAt(baseLookAt);
      camera.updateMatrixWorld();
      worldApi.setCity(city);
      baseApi.setPlaqueText(city.landmarkTitle);
      snowApi.setColor(city.sakuraPetals ? '#ffdbe6' : '#fff9ef');
    }

    function sync(rules, uiState, dt) {
      time += dt;
      Atelier.tick.value = time;
      const isFever = rules.feverTimer > 0;
      const isFinale = rules.state === 'finale';

      fwApi.update(dt);
      snowApi.update(dt, time, rules.shakeEnergy, isFever);

      // V4.2 特效 #4：远处天际线定时绽放小巧暖色烟花（每 6.5–9.5 秒一朵，让夜空一直是活的）
      if (rules.state === 'play' && !rules.activeLaunch) {
        ambientFwTimer -= dt;
        if (ambientFwTimer <= 0) {
          ambientFwTimer = 6.4 + Math.random() * 3.0;
          const side = Math.random() < 0.5 ? -1 : 1;
          const dx = side * (2.1 + Math.random() * 2.4);
          const dy = 4.6 + Math.random() * 1.45;
          const ambColors = ['#ffd984', '#ffb2cf', '#ffd0a6', '#b8d6ff'];
          const col = ambColors[Math.floor(Math.random() * ambColors.length)];
          fwApi.spawnBurst(dx, dy, -10.5, Math.random() < 0.45 ? 0 : 7, col, 0.44, { distant: true });
        }
      }

      // V4.2 特效 #16：温柔危险检测 + 解除时小人松一口气
      const isDanger = rules.state === 'play' && rules.danger > 0.08;
      if (rules.danger > 0.35) wasDangerous = true;
      if (wasDangerous && rules.danger <= 0.01 && rules.state === 'play') {
        wasDangerous = false;
        crowdApi.triggerRelief();
      }

      // 整座水晶雪球真实 3D 摇晃（底座+玻璃碗+所有球+罐内飘雪）
      globePivot.rotation.z = -rules.tilt;
      globePivot.rotation.x = Math.sin(time * 9.5) * rules.shakeEnergy * 0.055;

      // 顶部危险线光色脉冲（暖珊瑚柔和脉动）与三连狂热整圈璀璨点亮（特效 #8 & #16）
      if (isDanger) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 8.5);
        openLip.material.color.setHex(0xff9b8f);
        openLip.material.emissive.setHex(0x9e3b36);
        openLip.material.emissiveIntensity = 0.32 + pulse * 0.52;
        feverRingMat.opacity = 0;
      } else if (isFever) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 10);
        openLip.material.color.setHex(0xfff0a0);
        openLip.material.emissive.setHex(0xd48c20);
        openLip.material.emissiveIntensity = 0.72 + pulse * 0.42;
        feverRing.rotation.y = time * 1.35;
        feverRingMat.opacity = 0.65 + pulse * 0.3;
      } else {
        openLip.material.color.setHex(0xf2c86b);
        openLip.material.emissive.setHex(0x5c3c0c);
        openLip.material.emissiveIntensity = 0.25;
        feverRingMat.opacity = Math.max(0, feverRingMat.opacity - dt * 3);
      }

      // 同步所有球体
      const aliveIds = new Set();
      const previewTargets = uiState.previewBall ? rules.getLaunchPlan(uiState.previewBall) : [];
      const fuseTargets = uiState.fuseFirst ? rules.balls.filter(b => b !== uiState.fuseFirst && b.year === uiState.fuseFirst.year) : [];

      for (const b of rules.balls) {
        aliveIds.add(b.id);
        const v = rebuildBallVisualIfNeeded(b);
        // 正在升空的那颗球隐藏本体由彗星光尾代替
        if (rules.activeLaunch && rules.activeLaunch.a === b) {
          v.root.visible = false;
          continue;
        }
        v.root.visible = true;
        v.root.position.set(b.x, b.y, b.z);

        // Q 弹压扁回弹（Sq & St）
        const popScale = 1 + b.bornPop * 0.18;
        const sx = (1 + b.squash * 0.42) * popScale;
        const sy = Math.max(0.65, 1 - b.squash * 0.36) * popScale;
        v.shell.scale.set(b.r * sx, b.r * sy, b.r * sx);
        v.label.scale.set(b.r * 1.83 * popScale, b.r * 0.99 * popScale, 1);

        // 2021–2026 金色微冠呼吸旋转
        if (v.crown) {
          v.crown.rotation.y = time * 1.6 + b.id;
          v.crown.position.y = b.r * 0.95 + Math.sin(time * 4 + b.id) * 0.03;
        }
        if (v.starRings) {
          v.starRings.rotation.y = time * 0.9;
          v.starRings.rotation.z = time * 0.45;
        }

        // 高亮光圈判定
        v.hlRing.material.depthTest = true;
        let hlAlpha = 0;
        let hlHex = 0xffdf78;
        if (uiState.previewBall === b) {
          hlAlpha = 0.95; hlHex = 0xfff0b0;
        } else if (uiState.rescue === b) {
          hlAlpha = .79 + .21 * Math.sin(time * 9); hlHex = 0xffdd52;
          v.hlRing.material.depthTest = false;
        } else if (previewTargets.includes(b)) {
          hlAlpha = 0.78;
          hlHex = (uiState.previewBall.year === 2022 || uiState.previewBall.year === 2023) ? 0x8ef5c8 : 0xff8ea8;
        } else if (uiState.mode === 'fire' && rules.canLaunchBall(b)) {
          hlAlpha = 0.48 + 0.34 * Math.sin(time * 6 + b.id); hlHex = 0xffd766;
        } else if (uiState.mode === 'fuse') {
          if (uiState.fuseFirst === b || uiState.fuseHover === b) {
            hlAlpha = 0.95; hlHex = 0xfff0a0;
          } else if (uiState.fuseFirst ? fuseTargets.includes(b) : rules.pairable(b)) {
            hlAlpha = 0.55 + 0.3 * Math.sin(time * 6 + b.id); hlHex = 0xffc65c;
          }
        }
        v.hlRing.visible=hlAlpha>0;v.hlRing.material.opacity = hlAlpha;
        v.hlRing.material.color.setHex(hlHex);
        if (hlAlpha > 0) v.hlRing.scale.setScalar(1 + 0.05 * Math.sin(time * 7));
      }

      // 清理已消失球体
      for (const [id, v] of ballVisuals.entries()) {
        if (!aliveIds.has(id)) {
          ballsGroup.remove(v.root);
          v.hlRing.geometry.dispose();v.shell.material.dispose();
          v.label.material.dispose();
          v.hlRing.material.dispose();
          ballVisuals.delete(id);
        }
      }

      // 瞄准待落球与柔和虚线
      const showAim = rules.state === 'play' && !rules.activeLaunch && !rules.activeFuse && uiState.mode === 'drop' && !uiState.previewBall && rules.shakeTimer <= 0;
      // 松手后让已投出的球先离开球口，再显示下一颗的轨迹。
      aimGroup.visible = showAim && rules.cool <= 0.14;
      if (showAim) {
        if (aimBallYear !== rules.readyYear) {
          aimGroup.remove(aimBallVis.root);
          aimBallVis.hlRing.geometry.dispose();aimBallVis.shell.material.dispose();
          aimBallVis.label.material.dispose();
          aimBallVis.hlRing.material.dispose();
          aimBallYear = rules.readyYear;
          aimBallVis = createBallVisual(aimBallYear, cfg.LEVEL_BY_YEAR[aimBallYear].radius);
          aimGroup.add(aimBallVis.root);
        }
        const pred = rules.predictDrop();
        aimBallVis.root.position.set(rules.aimX, G.dropY, 0);
        if (aimBallVis.crown) aimBallVis.crown.rotation.y = time * 1.6;

        const pts = [new THREE.Vector3(rules.aimX, G.dropY - pred.r, 0), new THREE.Vector3(rules.aimX, pred.y, 0)];
        aimLine.visible = pred.y < G.dropY - pred.r;
        aimLine.geometry.setFromPoints(pts);
        aimLine.computeLineDistances();
        aimLineMat.color.setHex(pred.match ? 0xffe27a : 0xfff3db);
        aimLineMat.opacity = pred.match ? 0.92 : 0.56;

        landRing.position.set(pred.x, pred.y, 0);
        landRing.scale.setScalar(pred.r);
        landRing.material.color.setHex(pred.match ? 0xffd766 : 0xfff0d4);
        landRing.material.opacity = pred.match ? 0.85 : 0.36;
      }

      // 实时烟花范围预览光域
      previewDisc.visible = false;
      previewCol.visible = false;
      waveLine.visible = false;
      if (uiState.previewBall) {
        const pb = uiState.previewBall;
        const sh = cfg.SHELLS[pb.year - 2021];
        if (pb.year === 2021) {
          previewDisc.visible = true;
          previewDisc.position.set(pb.x, pb.y, 0.05);
          previewDisc.scale.setScalar(1.75);
          previewDisc.material.color.set(sh.color);
          previewDisc.material.opacity = 0.22 + 0.06 * Math.sin(time * 6);
        } else if (pb.year === 2024) {
          previewCol.visible = true;
          previewCol.position.set(pb.x, G.cy, 0.05);
          previewCol.material.color.set(sh.color);
        } else if (pb.year === 2025) {
          waveLine.visible = true;
          const pts = [];
          for (let i = 0; i < 32; i++) {
            const x = -1.9 + (i / 31) * 3.8;
            pts.push(new THREE.Vector3(x, pb.y + 0.42 * Math.sin((x - pb.x) * 2.2), 0.14));
          }
          waveLine.geometry.setFromPoints(pts);
        }
      }

      // 金丝引线 3D 连线（燃烧进度段 + 沿途密集噼啪火花！特效 #15）
      fuseLine.visible = false;
      fuseBurnLine.visible = false;
      fuseSpark.visible = false;
      if (rules.activeFuse) {
        const F = rules.activeFuse;
        const k = Math.min(1, F.t / F.dur);
        const sx = F.a.x + (F.b.x - F.a.x) * k;
        const sy = F.a.y + (F.b.y - F.a.y) * k;
        fuseLine.visible = true;
        fuseLine.geometry.setFromPoints([
          new THREE.Vector3(sx, sy, 0.16),
          new THREE.Vector3(F.b.x, F.b.y, 0.16)
        ]);
        fuseBurnLine.visible = true;
        fuseBurnLine.geometry.setFromPoints([
          new THREE.Vector3(F.a.x, F.a.y, 0.17),
          new THREE.Vector3(sx, sy, 0.17)
        ]);
        fuseSpark.visible = true;
        fuseSpark.position.set(sx, sy, 0.22);
        const fs = 0.72 + 0.26 * Math.sin(time * 42);
        fuseSpark.scale.set(fs, fs, 1);
        if (Math.random() < 0.85) {
          fwApi.spawnSparks(sx, sy, 0.22, '#ffe078', 3);
        }
      } else if (uiState.mode === 'fuse' && uiState.fuseFirst && uiState.fuseHover) {
        fuseLine.visible = true;
        fuseLine.geometry.setFromPoints([
          new THREE.Vector3(uiState.fuseFirst.x, uiState.fuseFirst.y, 0.16),
          new THREE.Vector3(uiState.fuseHover.x, uiState.fuseHover.y, 0.16)
        ]);
      }

      // 升空烟花拖尾彗星（特效 #10：火流星带一串噼啪小火花冲出玻璃）
      if (rules.activeLaunch) {
        const L = rules.activeLaunch;
        const k = Math.min(1, L.t / L.dur);
        const curveX = L.startX + (L.targetX - L.startX) * k + Math.sin(k * Math.PI) * 0.42;
        const curveY = L.startY + (L.targetY - L.startY) * k;
        const curveZ = -2.2 * k;
        launchComet.visible = true;
        launchComet.position.set(curveX, curveY, curveZ);
        launchComet.material.color.set(cfg.SHELLS[L.kind].color);
        const cs = 0.82 + 0.28 * Math.sin(time * 36);
        launchComet.scale.set(cs, cs, 1);
        fwApi.spawnSparks(curveX, curveY, curveZ, cfg.SHELLS[L.kind].accent, 4);
        if (Math.random() < 0.55) {
          fwApi.spawnSparks(curveX, curveY - 0.1, curveZ, '#ffd46b', 2);
        }
      } else {
        launchComet.visible = false;
      }

      // V4.2 特效 #17–#20：跨年 2027 温馨盛大演出（3-2-1 倒数 → 全城亮灯 + 孔明灯 + 2027 烟花 + 小人拥抱与转圈 + 彩带雨！）
      const COUNTDOWN_DUR = 2.34;
      const tHero = rules.finaleTime;
      hero.root.visible = isFinale && tHero < COUNTDOWN_DUR;
      ballsGroup.visible = !hero.root.visible;
      if (hero.root.visible) {
        const rise = THREE.MathUtils.smoothstep(tHero, 1.92, COUNTDOWN_DUR);
        const k = THREE.MathUtils.smoothstep(tHero, 0, .34);
        hero.root.position.set(0, G.cy + .08*Math.sin(tHero*4) + 3.5*rise, .48);
        hero.root.scale.setScalar(k*(1.4+.05*Math.sin(tHero*7))*(1-.93*rise));
        hero.starRings.rotation.set(.26, tHero*1.63, -.38);
        hero.starRings.children[1].rotation.z = tHero*2;
      }
      let finalePhase = 'countdown';
      if (isFinale) {
        if (rules.finaleTime < COUNTDOWN_DUR) {
          finalePhase = 'countdown';
          const cStep = Math.floor(rules.finaleTime / 0.78) + 1; // 1->3, 2->2, 3->1
          if (cStep > finaleCountdownStep && cStep <= 3) {
            finaleCountdownStep = cStep;
            const num = 4 - cStep;
            crowdApi.triggerCountdownJump();
            triggerCamShake(0.06);
            if (global.NY_AUDIO) global.NY_AUDIO.countdownTick(num);
            if (onCountdownCb) onCountdownCb(num);
          }
        } else {
          const showT = rules.finaleTime - COUNTDOWN_DUR;
          finalePhase = showT < 2.1 ? 'hug' : 'circle';

          // 零点一到：全城亮灯 + 孔明灯升空 + 漫天彩带 + 温暖欢呼！
          if (!finaleLanternsSpawned) {
            finaleLanternsSpawned = true;
            worldApi.triggerLightWave();
            fwApi.spawnSkyLanterns(36);
            fwApi.spawnConfettiRain(74);
            if (global.NY_AUDIO) {
              global.NY_AUDIO.newYearFinale();
              global.NY_AUDIO.lanternFloat();
              global.NY_AUDIO.crowdCheer(true);
            }
            if (onCountdownCb) onCountdownCb(0); // 通知显示城市新年快乐标题
          }

          const step = Math.floor(showT / 0.68);
          if (step >= finaleBeat) {
            finaleBeat = step + 1;
            if (step === 0) {
              fwApi.spawnBurst(0, 7.10, -3.4, 6, '#ffd66b', 1.38);
              crowdApi.cheer(new THREE.Vector3(0, 5.5, -3.4), 3.0, true);
            } else {
              const played = Array.from(new Set(rules.encore));
              const kIdx = played.length && step % 2 === 1 ? (played[Math.floor(step / 2) % played.length] - 2021) : (step % 6);
              const sx = (step % 2 === 0 ? -1 : 1) * (1.55 + Math.random() * Math.min(2.3, camera.aspect * 2.3));
              const sy = 4.7 + Math.random() * 1.15;
              const sh = cfg.SHELLS[Math.max(0, Math.min(5, kIdx))];
              fwApi.spawnBurst(sx, sy, -3.8 - Math.random() * 1.2, kIdx, sh.color, 1.05 + Math.random() * 0.22);
              if (step % 3 === 0) {
                fwApi.spawnBurst(0, 7.10, -3.4, 6, '#ffd978', 1.38);
                fwApi.spawnConfettiRain(26);
              }
              if (global.NY_AUDIO) global.NY_AUDIO.fireworkBoom(step % 3 === 0);
              crowdApi.cheer(new THREE.Vector3(sx, sy, -3.8), 1.6, true);
            }
          }
        }
      } else {
        finaleBeat = 0;
        finaleCountdownStep = 0;
        finaleLanternsSpawned = false;
      }

      // 更新海港小镇灯光、彩灯串、炊烟与烟花倒影
      const fl = fwApi.getFlash();
      const townLit = isFinale && rules.finaleTime >= COUNTDOWN_DUR ? 1.0 : rules.litLevel;
      worldApi.updateTownGlow(townLit, fl.intensity, fl.x, fl.color, time, isFinale && rules.finaleTime >= COUNTDOWN_DUR, camera.aspect, dt);
      crowdApi.update(dt, time, {
        isFinale,
        finalePhase,
        fever: isFever,
        danger: isDanger,
        tilt: rules.tilt
      });

      // 柔和镜头运镜（平时稳定不乱晃；大爆发轻震动；跨年 2027 柔和上仰拉远展示全城烟花秀与孔明灯！）
      const targetPos = baseCamPos.clone();
      const targetLook = baseLookAt.clone();
      if (isFinale) {
        const upK = Math.min(1, rules.finaleTime / 1.8);
        const ease = 1 - Math.pow(1 - upK, 3);
        targetPos.y += ease * 0.45;
        targetPos.z += ease * 1.65;
        targetLook.y += ease * 1.85;
      }
      camera.position.lerp(targetPos, Math.min(1, dt * 3.8));
      camera.lookAt(targetLook);

      if (camShake > 0.004) {
        camera.position.x += (Math.random() - 0.5) * camShake;
        camera.position.y += (Math.random() - 0.5) * camShake * 0.8;
        camShake = Math.max(0, camShake - dt * 1.6);
      }

      renderer.render(scene, camera);
    }

    return {
      sync,
      setCity,
      resize,
      clientToWorld,
      worldToClient,
      triggerCamShake,
      cheerCrowd: (x, y, z, dur, big) => crowdApi.cheer(new THREE.Vector3(x, y, z), dur, big),
      spawnBurst: fwApi.spawnBurst,
      spawnSparks: fwApi.spawnSparks,
      spawnMergeBurst: fwApi.spawnMergeBurst,
      spawnSkyLanterns: fwApi.spawnSkyLanterns,
      spawnConfettiRain: fwApi.spawnConfettiRain,
      triggerLightWave: worldApi.triggerLightWave,
      setCountdownHandler: (fn) => { onCountdownCb = fn; },
      getFlash: fwApi.getFlash,
      getStats: () => ({ drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles })
    };
  }

  global.NY_SCENE = { createGameScene: createGameScene };
})(window);
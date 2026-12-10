/* ONE TOWN, ONE MASTER V2.5 - True linear sRGB + Khronos PBR Neutral ToneMapping
   Matches Loopit starter-kit (courseScene.ts + lookGrade.ts) vibrant, crisp cartoon rendering:
   - THREE.ColorManagement.legacyMode = false (fixes r149 washed-out double-gamma!)
   - CustomToneMapping patched with official Khronos PBR Neutral ToneMapping (zero ACES highlight desaturation)
   - physicallyCorrectLights = true with 3-point warm sunlight + sky/ground bounce + crisp shadows
   - Rich, vibrant warm sandstone plaza, lush emerald grass, crystal turquoise stream, saturated wuxia architecture */
(function (global) {
  'use strict';
  var T = global.THREE;

  // CRITICAL FIX for Three.js r149: enable true linear color management BEFORE creating any Color/Material!
  if (T.ColorManagement && 'legacyMode' in T.ColorManagement) {
    T.ColorManagement.legacyMode = false;
  }

  // Patch Three.js r149 CustomToneMapping with official Khronos PBR Neutral Tone Mapping
  // (identical to Three.js r165+ NeutralToneMapping used in Loopit lookGrade.ts)
  var NEUTRAL_TAG = '/* LP_KHR_NEUTRAL_TM */';
  function installNeutralToneMapping() {
    if (!T.ShaderChunk || !T.ShaderChunk.tonemapping_pars_fragment) return;
    if (T.ShaderChunk.tonemapping_pars_fragment.indexOf(NEUTRAL_TAG) !== -1) return;
    var neutralGlsl = [
      NEUTRAL_TAG,
      'vec3 CustomToneMapping( vec3 color ) {',
      '  color *= toneMappingExposure;',
      '  const float startCompression = 0.8 - 0.04;',
      '  const float desaturation = 0.15;',
      '  float x = min( color.r, min( color.g, color.b ) );',
      '  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;',
      '  color -= offset;',
      '  float peak = max( color.r, max( color.g, color.b ) );',
      '  if ( peak < startCompression ) return color;',
      '  const float d = 1.0 - startCompression;',
      '  float newPeak = 1.0 - d * d / ( peak + d - startCompression );',
      '  color *= newPeak / peak;',
      '  float g = 1.0 - 1.0 / ( desaturation * ( peak - newPeak ) + 1.0 );',
      '  return mix( color, vec3( newPeak ), g );',
      '}'
    ].join('\n');
    T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
      'vec3 CustomToneMapping( vec3 color ) { return color; }',
      neutralGlsl
    );
  }
  installNeutralToneMapping();

  // Vibrant, rich Loopit cartoon palette (evaluated in true linear sRGB!)
  var SKY_TOP     = 0x1888f0;
  var SKY_HORIZON = 0x9be2ff;
  var FOG         = 0xa4e4ff;
  var GRASS       = 0x5cc94c;
  var GRASS_LIGHT = 0x78dc58;
  var PLAZA       = 0xe5c488; // warm golden sandstone (prevents whiteout & makes colorful actors pop!)
  var PLAZA_INNER = 0xedd19b;
  var ROAD        = 0xdcb474;
  var WALL        = 0xf6eee0;
  var WOOD        = 0x9c5124;
  var WOOD_DARK   = 0x612f14;
  var TILE        = 0x2c566e;
  var TILE_DARK   = 0x1c3a4c;
  var RED         = 0xee3324;
  var GOLD        = 0xffbe24;
  var STONE       = 0xc7bba8;
  var STONE_DARK  = 0x948978;
  var WATER       = 0x1db8e8;
  var WATER_DEEP  = 0x0e82b0;

  var colliders = [];
  var animators = [];

  function mat(color, opts) {
    opts = opts || {};
    var m = new T.MeshStandardMaterial({
      color: color,
      roughness: opts.rough !== undefined ? opts.rough : 0.56,
      metalness: opts.metal !== undefined ? opts.metal : 0.04,
      flatShading: !!opts.flat,
      transparent: !!opts.transparent,
      opacity: opts.opacity !== undefined ? opts.opacity : 1,
      side: opts.side || T.FrontSide,
      emissive: opts.emissive || 0x000000,
      emissiveIntensity: opts.emissiveIntensity || 0
    });
    m.envMapIntensity = opts.env !== undefined ? opts.env : 0.36;
    return m;
  }

  var M = {
    grass:      mat(GRASS, { rough: 0.62, metal: 0.03, env: 0.28 }),
    grassLit:   mat(GRASS_LIGHT, { rough: 0.60, metal: 0.03, env: 0.28 }),
    plaza:      mat(PLAZA, { rough: 0.58, metal: 0.03, env: 0.32 }),
    plazaIn:    mat(PLAZA_INNER, { rough: 0.56, metal: 0.03, env: 0.32 }),
    road:       mat(ROAD, { rough: 0.60, metal: 0.03, env: 0.30 }),
    wall:       mat(WALL, { rough: 0.56, metal: 0.02, env: 0.34 }),
    wood:       mat(WOOD, { rough: 0.52, metal: 0.04, env: 0.38 }),
    woodDark:   mat(WOOD_DARK, { rough: 0.55, metal: 0.04, env: 0.36 }),
    tile:       mat(TILE, { rough: 0.44, metal: 0.10, env: 0.52 }),
    tileDark:   mat(TILE_DARK, { rough: 0.48, metal: 0.10, env: 0.48 }),
    red:        mat(RED, { rough: 0.44, metal: 0.05, env: 0.45 }),
    gold:       mat(GOLD, { rough: 0.26, metal: 0.22, env: 0.85 }),
    stone:      mat(STONE, { rough: 0.60, metal: 0.03, env: 0.34 }),
    stoneDark:  mat(STONE_DARK, { rough: 0.64, metal: 0.03, env: 0.30 }),
    water:      mat(WATER, { rough: 0.14, metal: 0.12, transparent: true, opacity: 0.88, env: 0.95 }),
    waterDeep:  mat(WATER_DEEP, { rough: 0.35, metal: 0.05, env: 0.45 }),
    leaf1:      mat(0x36b83e, { flat: true, rough: 0.54, env: 0.34 }),
    leaf2:      mat(0x62d645, { flat: true, rough: 0.52, env: 0.34 }),
    leaf3:      mat(0x1f9236, { flat: true, rough: 0.58, env: 0.32 }),
    bamboo:     mat(0x4ec43c, { rough: 0.44, metal: 0.04, env: 0.42 }),
    bambooNode: mat(0x2f8c2c, { rough: 0.50, metal: 0.04, env: 0.38 }),
    paper:      mat(0xfff5dc, { rough: 0.58, emissive: 0xffd26a, emissiveIntensity: 0.24, env: 0.32 }),
    windowGlow: mat(0xffd966, { rough: 0.34, emissive: 0xffae2b, emissiveIntensity: 0.42, env: 0.55 }),
    ink:        mat(0x1e242c, { rough: 0.58, env: 0.32 }),
    steam:      new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, depthWrite: false }),
    wave:       new T.MeshBasicMaterial({ color: 0xdcf9ff, transparent: true, opacity: 0.65, depthWrite: false })
  };

  function box(w, h, d, material, x, y, z) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function cyl(rt, rb, h, seg, material, x, y, z) {
    var m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 10), material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function sphere(r, material, x, y, z, seg) {
    var m = new T.Mesh(new T.SphereGeometry(r, seg || 12, 9), material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function poly(r, detail, material, x, y, z) {
    var m = new T.Mesh(new T.IcosahedronGeometry(r, detail || 0), material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function addCollider(x, z, r) { colliders.push({ x: x, z: z, r: r }); }
  function addBox(group, width, depth, ox, oz) {
    var c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y);
    colliders.push({
      x: group.position.x + c * ox + s * oz, z: group.position.z - s * ox + c * oz,
      extent: Math.hypot(width, depth) / 2, hx: width / 2, hz: depth / 2, c: c, s: s
    });
  }
  // Distance to the physical footprint. With a normal, also give the shortest way out.
  function distanceTo(c, x, z, normal) {
    var dx = x - c.x, dz = z - c.z;
    if (Math.abs(dx) > (c.extent || c.r) + 2 || Math.abs(dz) > (c.extent || c.r) + 2) return 3;
    if (c.hx === undefined) {
      var d = Math.hypot(dx, dz);
      if (normal) { normal.x = d ? dx / d : 1; normal.z = d ? dz / d : 0; }
      return d - c.r;
    }
    var lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
    var qx = Math.abs(lx) - c.hx, qz = Math.abs(lz) - c.hz;
    var ex = Math.max(qx, 0), ez = Math.max(qz, 0), out = Math.hypot(ex, ez);
    if (normal) {
      var nx = (lx < 0 ? -1 : 1) * (out ? ex / out : Number(qx >= qz));
      var nz = (lz < 0 ? -1 : 1) * (out ? ez / out : Number(qz > qx));
      normal.x = nx * c.c + nz * c.s; normal.z = -nx * c.s + nz * c.c;
    }
    return out + Math.min(0, Math.max(qx, qz));
  }
  function bankLimit(x) { return x > -5 && x < 3 ? 28.8 : 25; }
  function freeAt(x, z, radius, bodies) {
    if (Math.abs(x) > 54 || z < -55 || z > bankLimit(x)) return false;
    for (var c of colliders) if (distanceTo(c, x, z) < radius - 0.00001) return false;
    for (var b of bodies) {
      var p = b.pos || b;
      if (Math.hypot(x - p.x, z - p.z) < radius + b.radius - 0.00001) return false;
    }
    return true;
  }
  function findFree(x, z, radius, bodies) {
    if (freeAt(x, z, radius, bodies)) return {x:x, z:z};
    // Spawn near the original zone, including when a random pick is inside a building.
    for (var ring = 1; ring <= 100; ring++) {
      for (var i = 0; i < 8 * ring; i++) {
        var a = i * Math.PI / (4 * ring);
        var px = x + Math.cos(a) * ring * 0.7, pz = z + Math.sin(a) * ring * 0.7;
        if (freeAt(px, pz, radius, bodies)) return {x:px, z:pz};
      }
    }
    throw new Error('No walkable spawn on the town map');
  }
  function moveBody(x, z, dx, dz, radius, bodies) {
    var steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18));
    var sx = dx / steps, sz = dz / steps, n = {};
    for (var i = 0; i < steps; i++) {
      var px = x + sx, pz = z + sz;
      for (var pass = 0; pass < 5; pass++) {
        px = Math.max(-54, Math.min(54, px)); pz = Math.max(-55, Math.min(bankLimit(px), pz));
        var hit = false;
        for (var c of colliders) {
          var gap = distanceTo(c, px, pz, n) - radius;
          if (gap < -0.00001) { px -= n.x * gap; pz -= n.z * gap; hit = true; }
        }
        for (var b of bodies) {
          var p = b.pos || b, bx = px - p.x, bz = pz - p.z, len = Math.hypot(bx, bz);
          var overlap = radius + b.radius - len;
          if (overlap > 0.00001) {
            px += (len ? bx / len : 1) * overlap; pz += (len ? bz / len : 0) * overlap; hit = true;
          }
        }
        if (!hit) break;
      }
      // At a crowded corner, keep the last valid step instead of ejecting through either obstacle.
      if (!freeAt(px, pz, radius, bodies) || Math.hypot(px-x,pz-z) > 0.27) break;
      if (Math.hypot(px-x,pz-z) < 0.00001) break;
      x = px; z = pz;
    }
    return {x:x, z:z};
  }
  function clearSegment(x, z, tx, tz, radius, bodies) {
    var steps = Math.max(1, Math.ceil(Math.hypot(tx-x,tz-z) / 0.15));
    for (var i=0; i<=steps; i++) {
      if (!freeAt(x+(tx-x)*i/steps,z+(tz-z)*i/steps,radius,bodies)) return false;
    }
    return true;
  }

  // ---- Loopit applyCartoonGrade: NeutralToneMapping + physicallyCorrectLights + PMREM Sky/Ground IBL ----
  function applyCartoonGrade(renderer, scene) {
    renderer.physicallyCorrectLights = true;
    renderer.toneMapping = T.CustomToneMapping;
    renderer.toneMappingExposure = 1.09;
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;

    try {
      var pmrem = new T.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      var envScene = new T.Scene();
      var sunDir = new T.Vector3(32, 46, 20).normalize();
      var domeGeo = new T.SphereGeometry(10, 24, 16);
      var domeMat = new T.ShaderMaterial({
        side: T.BackSide,
        toneMapped: false,
        uniforms: {
          uTop:     { value: new T.Color(SKY_TOP) },
          uHorizon: { value: new T.Color(SKY_HORIZON) },
          uGround:  { value: new T.Color(0xecd2a0) },
          uSun:     { value: new T.Color(0xfff4cf) },
          uSunDir:  { value: sunDir }
        },
        vertexShader: [
          'varying vec3 vDir;',
          'void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
        ].join('\n'),
        fragmentShader: [
          'uniform vec3 uTop, uHorizon, uGround, uSun, uSunDir;',
          'varying vec3 vDir;',
          'void main(){',
          '  vec3 d = normalize(vDir);',
          '  vec3 col = d.y >= 0.0',
          '    ? mix(uHorizon, uTop, pow(clamp(d.y, 0.0, 1.0), 0.65))',
          '    : mix(uHorizon, uGround, pow(clamp(-d.y, 0.0, 1.0), 0.55));',
          '  float sd = max(dot(d, normalize(uSunDir)), 0.0);',
          '  col += uSun * (pow(sd, 34.0) * 1.55 + pow(sd, 5.0) * 0.16);',
          '  gl_FragColor = vec4(col, 1.0);',
          '}'
        ].join('\n')
      });
      var rim = new T.Mesh(
        new T.SphereGeometry(1.8, 12, 8),
        new T.MeshBasicMaterial({ color: 0xdaf5ff, toneMapped: false })
      );
      rim.position.set(-sunDir.x * 7.5, 4.2, -sunDir.z * 7.5);
      envScene.add(new T.Mesh(domeGeo, domeMat), rim);
      var rt = pmrem.fromScene(envScene, 0.04);
      scene.environment = rt.texture;
      domeGeo.dispose(); domeMat.dispose();
      rim.geometry.dispose(); rim.material.dispose();
      pmrem.dispose();
    } catch (e) {}
  }

  // ---- Sky dome + bright cartoon clouds ----
  function makeSky(scene) {
    var geo = new T.SphereGeometry(230, 28, 18);
    var colors = [];
    var top = new T.Color(SKY_TOP), hor = new T.Color(SKY_HORIZON), bot = new T.Color(0xc4edff);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i) / 230;
      var c = y >= 0
        ? hor.clone().lerp(top, Math.pow(Math.min(1, y * 1.3), 0.68))
        : hor.clone().lerp(bot, Math.min(1, -y * 2));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    var sky = new T.Mesh(geo, new T.MeshBasicMaterial({
      vertexColors: true, side: T.BackSide, fog: false, depthWrite: false
    }));
    scene.add(sky);
    scene.fog = new T.Fog(FOG, 96, 215);

    var cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.90, fog: false });
    var cloudPos = [[-55, 42, -75], [32, 46, -85], [80, 40, -40], [-75, 44, 20], [18, 48, 75], [-30, 44, 88]];
    cloudPos.forEach(function (cp, idx) {
      var cg = new T.Group();
      cg.position.set(cp[0], cp[1], cp[2]);
      for (var k = 0; k < 4; k++) {
        var puff = new T.Mesh(new T.SphereGeometry(4.5 + (k % 2) * 2, 10, 8), cloudMat);
        puff.position.set((k - 1.5) * 4.2, (k % 2) * 1.2, (k % 3 - 1) * 1.6);
        puff.scale.set(1.3, 0.55, 0.9);
        cg.add(puff);
      }
      scene.add(cg);
      animators.push({
        update: function (t, obj, ph) { obj.position.x = cp[0] + Math.sin(t * 0.04 + ph) * 8; },
        obj: cg, phase: idx * 1.3
      });
    });
  }

  // ---- Lighting calibrated 1:1 with Loopit courseScene.ts (physicallyCorrectLights = true) ----
  function makeLights(scene) {
    // Crisp 3/4 warm sunlight for punchy lit/shaded separation & vivid colors
    var sun = new T.DirectionalLight(0xfff0c2, 3.25);
    sun.position.set(45, 66, 21);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 165;
    var s = 64;
    sun.shadow.camera.left = -s; sun.shadow.camera.right = s;
    sun.shadow.camera.top = s; sun.shadow.camera.bottom = -s;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.032;
    sun.shadow.radius = 2.4;
    sun.target.position.set(0, 0, -12);
    scene.add(sun); scene.add(sun.target);

    // Clear blue sky + warm golden ground bounce (rich, airy shadows — never muddy gray)
    var sky = new T.HemisphereLight(0x78d0ff, 0xebd09c, 0.72);
    scene.add(sky);

    // Subtle cool rim light separating characters & roofs from backdrop
    var rim = new T.DirectionalLight(0xc8f0ff, 0.52);
    rim.position.set(-34, 22, -24);
    scene.add(rim);
  }

  // ---- Vibrant zoned ground planes, sandstone plazas & decorative paving ----
  function makeGroundAndRoads(g) {
    var ground = new T.Mesh(new T.PlaneGeometry(240, 240), M.grass);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true; ground.castShadow = false;
    g.add(ground);

    // Bright sunlit meadow patches for lively depth
    var patches = [
      [-26, 22, 16], [24, 16, 14], [-24, -18, 18], [20, -16, 14], [0, -24, 15]
    ];
    patches.forEach(function (p) {
      var patch = cyl(p[2], p[2], 0.03, 28, M.grassLit, p[0], 0.015, p[1]);
      patch.castShadow = false; patch.receiveShadow = true;
      g.add(patch);
    });

    // Central market plaza (warm golden sandstone + crisp stone curb + subtle inner medallion)
    var marketRim = cyl(13.1, 13.5, 0.04, 36, M.stone, 0, 0.02, 6);
    marketRim.castShadow = false; marketRim.receiveShadow = true; g.add(marketRim);
    var marketPad = cyl(12.5, 12.8, 0.06, 36, M.plaza, 0, 0.035, 6);
    marketPad.castShadow = false; marketPad.receiveShadow = true; g.add(marketPad);
    var marketInner = cyl(6.4, 6.4, 0.02, 32, M.plazaIn, 0, 0.068, 6);
    marketInner.castShadow = false; marketInner.receiveShadow = true; g.add(marketInner);
    var plazaRing = new T.Mesh(
      new T.RingGeometry(6.3, 6.65, 36),
      mat(0xc99c5a, { rough: 0.55, side: T.DoubleSide })
    );
    plazaRing.rotation.x = -Math.PI / 2; plazaRing.position.set(0, 0.082, 6);
    plazaRing.receiveShadow = true; g.add(plazaRing);

    // Zone courtyard pads (distinct warm tones)
    var pads = [
      { x: -16, z: -4,  w: 12, d: 11, m: M.plaza },
      { x: 17,  z: -2,  w: 12, d: 10, m: M.plaza },
      { x: 16,  z: 15,  w: 10, d: 9,  m: M.stone },
      { x: -20, z: -20, w: 16, d: 14, m: M.plazaIn }
    ];
    pads.forEach(function (p) {
      var pad = box(p.w, 0.05, p.d, p.m, p.x, 0.028, p.z);
      pad.castShadow = false; pad.receiveShadow = true;
      g.add(pad);
    });

    // Clean warm golden-tan connecting roads with raised stone curb
    function roadStrip(x1, z1, x2, z2, w) {
      var dx = x2 - x1, dz = z2 - z1, len = Math.sqrt(dx * dx + dz * dz);
      var m = box(len, 0.045, w, M.road, (x1 + x2) / 2, 0.042, (z1 + z2) / 2);
      m.rotation.y = -Math.atan2(dz, dx);
      m.castShadow = false; m.receiveShadow = true;
      g.add(m);
      var curb = box(len, 0.032, w + 0.42, M.stone, (x1 + x2) / 2, 0.025, (z1 + z2) / 2);
      curb.rotation.y = m.rotation.y;
      curb.castShadow = false; curb.receiveShadow = true;
      g.add(curb);
    }
    roadStrip(0, 6, 4, -14, 4.2);
    roadStrip(0, 6, -16, -4, 3.8);
    roadStrip(0, 6, 17, -2, 3.8);
    roadStrip(0, 6, 16, 15, 3.5);
    roadStrip(0, 6, -10, 14, 3.8);
    roadStrip(-10, 14, -2, 26, 3.6);
    roadStrip(-10, 14, -23, 21, 3.2);
    roadStrip(-16, -4, -20, -20, 3.4);
    roadStrip(17, -2, 16, 15, 3.0);
    roadStrip(4, -14, -20, -20, 3.0);
    // The outer lane joins all three workshops and returns to the market.
    for (var route of [
      [[0,6],[-16,0],[-31,-2],[-44,-3],[-38,-23],[-26,-35],[0,-45]],
      [[0,6],[16,2],[31,0],[43,-3],[39,-23],[22,-35],[0,-45]],
      [[4,-14],[5,-28],[0,-45]]
    ]) {
      for (var j=1; j<route.length; j++) roadStrip(...route[j-1], ...route[j], 3.8);
    }
  }

  // ---- Lantern with gentle wind sway & warm red glow ----
  function makeLantern(phase) {
    var pivot = new T.Group();
    pivot.add(cyl(0.024, 0.024, 0.34, 6, M.woodDark, 0, -0.17, 0));
    var body = sphere(0.30, mat(0xf23624, { emissive: 0xc21e10, emissiveIntensity: 0.65, rough: 0.36 }), 0, -0.46, 0, 12);
    body.scale.set(1.0, 0.88, 1.0);
    pivot.add(body);
    pivot.add(cyl(0.15, 0.15, 0.07, 10, M.gold, 0, -0.22, 0));
    pivot.add(cyl(0.15, 0.15, 0.07, 10, M.gold, 0, -0.71, 0));
    pivot.add(cyl(0.038, 0.02, 0.24, 6, M.gold, 0, -0.86, 0));
    animators.push({
      update: function (t, obj, ph) { obj.rotation.z = Math.sin(t * 1.8 + ph) * 0.08; },
      obj: pivot, phase: phase || Math.random() * 6.28
    });
    return pivot;
  }

  function makeGable(d, roofH, thick, material) {
    var shape = new T.Shape();
    shape.moveTo(-d / 2, 0);
    shape.lineTo(d / 2, 0);
    shape.lineTo(0, roofH);
    shape.closePath();
    var geo = new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    geo.center();
    var m = new T.Mesh(geo, material);
    m.rotation.y = Math.PI / 2;
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  // ---- Detailed multi-part Chinese wuxia house ----
  function makeHouse(x, z, w, d, h, opts) {
    opts = opts || {};
    var g = new T.Group(); g.position.set(x, 0, z);
    g.rotation.y = opts.rot || 0;

    g.add(box(w + 0.72, 0.36, d + 0.72, M.stoneDark, 0, 0.18, 0));
    g.add(box(w + 0.42, 0.16, d + 0.42, M.stone, 0, 0.42, 0));
    g.add(box(w * 0.38, 0.24, 0.72, M.stone, 0, 0.12, d / 2 + 0.54));

    var baseY = 0.50;
    g.add(box(w, h, d, M.wall, 0, baseY + h / 2, 0));

    // Rich dark timber pillars + fascia trim
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      g.add(box(0.26, h + 0.06, 0.26, M.wood, c[0] * (w / 2 - 0.08), baseY + h / 2, c[1] * (d / 2 - 0.08)));
    });
    g.add(box(w + 0.18, 0.22, 0.26, M.woodDark, 0, baseY + h - 0.08, d / 2));
    g.add(box(w + 0.18, 0.22, 0.26, M.woodDark, 0, baseY + h - 0.08, -d / 2));
    g.add(box(w + 0.14, 0.16, 0.18, M.wood, 0, baseY + 0.08, d / 2 + 0.02));

    // Double doors + gold studs + plaque
    var doorW = w * 0.32, doorH = h * 0.64;
    g.add(box(doorW + 0.22, doorH + 0.14, 0.14, M.woodDark, 0, baseY + doorH / 2, d / 2 + 0.05));
    g.add(box(doorW, doorH, 0.15, M.wood, 0, baseY + doorH / 2, d / 2 + 0.08));
    g.add(box(0.06, doorH, 0.17, M.woodDark, 0, baseY + doorH / 2, d / 2 + 0.10));
    [-1, 1].forEach(function (s) {
      g.add(sphere(0.08, M.gold, s * doorW * 0.22, baseY + doorH * 0.48, d / 2 + 0.19, 8));
    });

    g.add(box(w * 0.36, 0.48, 0.12, M.woodDark, 0, baseY + h * 0.80, d / 2 + 0.14));
    g.add(box(w * 0.32, 0.38, 0.14, M.gold, 0, baseY + h * 0.80, d / 2 + 0.15));
    g.add(box(w * 0.28, 0.30, 0.16, M.ink, 0, baseY + h * 0.80, d / 2 + 0.16));

    // Glowing amber lattice windows
    [-1, 1].forEach(function (s) {
      var wx = s * w * 0.33, wy = baseY + h * 0.54;
      g.add(box(w * 0.22, h * 0.34, 0.12, M.woodDark, wx, wy, d / 2 + 0.05));
      g.add(box(w * 0.18, h * 0.29, 0.14, M.windowGlow, wx, wy, d / 2 + 0.07));
      g.add(box(w * 0.20, 0.05, 0.16, M.woodDark, wx, wy, d / 2 + 0.10));
      g.add(box(0.05, h * 0.31, 0.16, M.woodDark, wx, wy, d / 2 + 0.10));
    });

    // Enclosed gables
    var roofH = 1.65, over = 0.72;
    [-1, 1].forEach(function (s) {
      var gable = makeGable(d - 0.12, roofH, 0.22, M.wall);
      gable.position.set(s * (w / 2 - 0.12), baseY + h + roofH / 2 - 0.04, 0);
      g.add(gable);
    });

    // Deep glazed-blue tiled roof + ribs + gold ridge finials
    var rw = w + over * 2, halfSpan = d / 2 + over;
    var slope = Math.atan2(roofH, halfSpan);
    var panelLen = Math.sqrt(halfSpan * halfSpan + roofH * roofH);
    [-1, 1].forEach(function (sgn) {
      var panel = box(rw, 0.18, panelLen, M.tile, 0, baseY + h + roofH / 2, sgn * halfSpan / 2);
      panel.rotation.x = sgn * slope; g.add(panel);
      for (var r = 0; r < 5; r++) {
        var frac = (r + 0.5) / 5;
        var rib = box(rw + 0.04, 0.06, 0.14, M.tileDark, 0, baseY + h + roofH * (1 - frac) + 0.09, sgn * frac * halfSpan);
        rib.rotation.x = sgn * slope; g.add(rib);
      }
      [-1, 1].forEach(function (sx) {
        var eave = box(0.44, 0.18, 0.54, M.tileDark, sx * (rw / 2 - 0.04), baseY + h + 0.10, sgn * (halfSpan - 0.08));
        eave.rotation.z = -sx * 0.45; eave.rotation.x = -sgn * 0.22; g.add(eave);
      });
    });
    g.add(box(rw + 0.32, 0.26, 0.30, M.tileDark, 0, baseY + h + roofH + 0.08, 0));
    [-1, 1].forEach(function (sx) {
      g.add(box(0.24, 0.38, 0.28, M.gold, sx * (rw / 2 + 0.12), baseY + h + roofH + 0.22, 0));
    });

    if (opts.lanterns !== false) {
      [-1, 1].forEach(function (sgn, idx) {
        var lan = makeLantern(x + idx * 1.7);
        lan.position.set(sgn * (w / 2 - 0.35), baseY + h + 0.02, d / 2 + 0.46);
        g.add(lan);
      });
    }

    addBox(g, w + 0.72, d + 0.72, 0, 0);
    g.userData.cameraCover = true;
    return g;
  }

  // ---- Ancient Temple ----
  function makeTemple(x, z) {
    var g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = 0.38;
    g.add(box(13.6, 0.42, 10.6, M.stoneDark, 0, 0.21, 0));
    g.add(box(12.2, 0.40, 9.2, M.stone, 0, 0.62, 0));
    g.add(box(4.4, 0.24, 1.8, M.stone, 0, 0.46, 5.1));
    g.add(box(4.4, 0.24, 1.8, M.stone, 0, 0.22, 6.2));
    g.add(box(4.4, 0.16, 1.2, M.stoneDark, 0, 0.08, 7.0));

    var redPillar = mat(0xd62e22, { rough: 0.42, env: 0.45 });
    [-4.6, -1.6, 1.6, 4.6].forEach(function (px) {
      g.add(cyl(0.28, 0.32, 4.4, 10, redPillar, px, 3.0, 3.4));
      g.add(cyl(0.28, 0.32, 4.4, 10, redPillar, px, 3.0, -3.4));
      g.add(cyl(0.42, 0.46, 0.22, 10, M.stone, px, 0.92, 3.4));
    });
    g.add(box(9.8, 4.2, 6.2, M.wall, 0, 2.95, 0));
    g.add(box(2.8, 3.3, 0.18, M.woodDark, 0, 2.5, 3.16));
    g.add(box(2.4, 3.0, 0.20, redPillar, 0, 2.45, 3.20));
    g.add(box(3.2, 0.65, 0.18, M.gold, 0, 4.55, 3.26));
    g.add(box(2.8, 0.46, 0.20, M.ink, 0, 4.55, 3.28));

    function doubleRoof(y, w, d, rh) {
      var hs = d / 2, slope = Math.atan2(rh, hs), pl = Math.sqrt(hs * hs + rh * rh);
      [-1, 1].forEach(function (sgn) {
        var panel = box(w, 0.22, pl, M.tile, 0, y + rh / 2, sgn * hs / 2);
        panel.rotation.x = sgn * slope; g.add(panel);
        for (var r = 0; r < 5; r++) {
          var frac = (r + 0.5) / 5;
          var rib = box(w + 0.06, 0.07, 0.15, M.tileDark, 0, y + rh * (1 - frac) + 0.10, sgn * frac * hs);
          rib.rotation.x = sgn * slope; g.add(rib);
        }
        [-1, 1].forEach(function (sx) {
          var ev = box(0.55, 0.22, 0.65, M.tileDark, sx * (w / 2 - 0.05), y + 0.12, sgn * (hs - 0.06));
          ev.rotation.z = -sx * 0.48; g.add(ev);
        });
      });
      [-1, 1].forEach(function (sx) {
        var gb = makeGable(d * 0.72, rh * 0.88, 0.26, M.wall);
        gb.position.set(sx * (w / 2 - 0.8), y + rh * 0.44, 0);
        g.add(gb);
      });
      g.add(box(w + 0.36, 0.30, 0.34, M.gold, 0, y + rh + 0.1, 0));
    }
    doubleRoof(5.1, 13.4, 9.2, 2.0);
    g.add(box(8.0, 1.4, 5.0, M.wall, 0, 7.2, 0));
    doubleRoof(7.9, 10.2, 6.8, 1.7);
    g.add(cyl(0.14, 0.22, 0.9, 10, M.gold, 0, 9.9, 0));
    g.add(sphere(0.48, M.gold, 0, 10.55, 0, 12));
    g.add(cyl(0.58, 0.46, 0.75, 10, mat(0x526458, { metal: 0.26, rough: 0.36 }), 0, 0.8, 8.2));
    g.add(cyl(0.68, 0.62, 0.14, 10, M.gold, 0, 1.2, 8.2));

    addBox(g, 13.6, 10.6, 0, 0);
    addBox(g, 4.4, 2.9, 0, 6.15);
    addCollider(x + Math.sin(g.rotation.y)*8.2, z + Math.cos(g.rotation.y)*8.2, 0.68);
    g.userData.cameraCover = true;
    return g;
  }

  // ---- Central Martial Arts Arena ----
  function makeArena(x, z) {
    var g = new T.Group(); g.position.set(x, 0, z);
    var base = cyl(8.8, 9.2, 0.44, 32, M.stoneDark, 0, 0.22, 0);
    base.castShadow = false; g.add(base);
    var deck = cyl(8.2, 8.3, 0.12, 32, M.plazaIn, 0, 0.46, 0);
    deck.castShadow = false; g.add(deck);
    var goldRing = new T.Mesh(new T.RingGeometry(6.5, 6.95, 36), mat(GOLD, { rough: 0.30, metal: 0.20, side: T.DoubleSide }));
    goldRing.rotation.x = -Math.PI / 2; goldRing.position.y = 0.535; goldRing.receiveShadow = true;
    g.add(goldRing);
    var centerDisc = cyl(1.7, 1.7, 0.03, 24, M.gold, 0, 0.535, 0);
    centerDisc.castShadow = false; g.add(centerDisc);
    var innerDisc = cyl(1.25, 1.25, 0.04, 24, M.red, 0, 0.545, 0);
    innerDisc.castShadow = false; g.add(innerDisc);

    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      var px = Math.cos(a) * 8.1, pz = Math.sin(a) * 8.1;
      g.add(cyl(0.16, 0.20, 3.0, 8, M.wood, px, 1.5, pz));
      g.add(sphere(0.24, M.gold, px, 3.08, pz, 8));
      addCollider(x + px, z + pz, 0.36);
      var banner = box(0.78, 1.55, 0.06, M.red, px, 2.05, pz);
      banner.rotation.y = -a + Math.PI / 2;
      g.add(banner);
      animators.push({
        update: function (t, obj, ph) { obj.rotation.z = Math.sin(t * 2.4 + ph) * 0.08; },
        obj: banner, phase: i * 0.8
      });
    }
    return g;
  }

  // ---- True Arched Stone Bridge over the sparkling stream ----
  function makeArchedBridge(x, z, rot) {
    var g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot || 0;
    addBox(g, 8.6, 0.27, 0, -1.85);
    addBox(g, 8.6, 0.27, 0, 1.85);
    var segs = 7, span = 8.4, archH = 1.05;
    for (var i = 0; i < segs; i++) {
      var t0 = i / segs, t1 = (i + 1) / segs, tm = (t0 + t1) / 2;
      var px = (tm - 0.5) * span;
      var py = Math.sin(tm * Math.PI) * archH + 0.35;
      var slope = Math.cos(tm * Math.PI) * archH * Math.PI / span;
      var plank = box(span / segs + 0.16, 0.34, 4.0, M.stone, px, py, 0);
      plank.rotation.z = Math.atan(slope);
      g.add(plank);
      [-1, 1].forEach(function (sgn) {
        g.add(box(0.26, 0.95, 0.26, M.stoneDark, px, py + 0.55, sgn * 1.85));
        if (i % 2 === 1) g.add(sphere(0.18, M.gold, px, py + 1.08, sgn * 1.85, 8));
        var rail = box(span / segs + 0.2, 0.20, 0.24, M.stone, px, py + 0.88, sgn * 1.85);
        rail.rotation.z = Math.atan(slope);
        g.add(rail);
      });
    }
    [-span / 2 + 0.5, span / 2 - 0.5].forEach(function (px) {
      g.add(box(1.1, 1.1, 4.3, M.stoneDark, px, 0.25, 0));
    });
    return g;
  }

  // ---- Vibrant Market Stall with saturated canopy & colorful goods ----
  function makeStall(x, z, rot, clothColor) {
    var g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot || 0;
    var cloth = mat(clothColor || RED, { rough: 0.52 });
    g.add(box(3.3, 0.18, 2.0, M.wood, 0, 1.0, 0));
    g.add(box(3.1, 0.85, 1.8, M.woodDark, 0, 0.45, 0));
    [[-1.45, -0.82], [1.45, -0.82], [-1.45, 0.82], [1.45, 0.82]].forEach(function (p) {
      g.add(box(0.15, 2.35, 0.15, M.wood, p[0], 1.18, p[1]));
    });
    var canopy = box(3.7, 0.12, 2.5, cloth, 0, 2.42, 0);
    canopy.rotation.x = 0.12; g.add(canopy);
    for (var i = 0; i < 5; i++) {
      var stripe = box(0.36, 0.14, 2.54, M.wall, -1.44 + i * 0.72, 2.45, 0);
      stripe.rotation.x = 0.12; g.add(stripe);
    }
    var goodsColors = [0xff6a24, 0x3ad149, 0xffc824, 0xff4578, 0x24a8ff, 0x9b52ff];
    for (var j = 0; j < 6; j++) {
      g.add(box(0.54, 0.42, 0.54, mat(goodsColors[j], { rough: 0.42 }), -1.05 + (j % 3) * 1.02, 1.30, j < 3 ? -0.42 : 0.42));
    }
    addBox(g, 3.7, 2.54, 0, 0);
    g.userData.cameraCover = true;
    return g;
  }

  // ---- Bamboo cluster ----
  function makeBambooCluster(cx, cz, count, spread) {
    var g = new T.Group(); g.position.set(cx, 0, cz);
    for (var i = 0; i < count; i++) {
      var a = i * 2.399, r = ((i % 5) + 0.5) * spread / 5.2;
      var bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      var bh = 5.4 + (i % 4) * 0.9;
      var stalkGrp = new T.Group(); stalkGrp.position.set(bx, 0, bz);
      stalkGrp.add(cyl(0.11, 0.14, bh, 8, M.bamboo, 0, bh / 2, 0));
      for (var n = 1; n < 5; n++) {
        stalkGrp.add(cyl(0.145, 0.145, 0.08, 8, M.bambooNode, 0, n * bh / 5, 0));
      }
      for (var l = 0; l < 4; l++) {
        var la = l * 1.65 + i;
        var lf = box(1.35, 0.04, 0.36, l % 2 ? M.leaf1 : M.leaf2, Math.cos(la) * 0.55, bh - 0.8 + l * 0.28, Math.sin(la) * 0.55);
        lf.rotation.y = la; lf.rotation.z = (l % 2 ? 1 : -1) * 0.28;
        lf.castShadow = false;
        stalkGrp.add(lf);
      }
      g.add(stalkGrp);
      addCollider(cx + bx, cz + bz, 0.14);
      animators.push({
        update: function (t, obj, ph) { obj.rotation.z = Math.sin(t * 1.1 + ph) * 0.025; },
        obj: stalkGrp, phase: i * 0.7
      });
    }
    return g;
  }

  // ---- Vivid multi-polyhedron cartoon tree ----
  function makeTree(x, z, scale) {
    scale = scale || 1;
    var g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale);
    g.add(cyl(0.24, 0.42, 3.0, 8, M.wood, 0, 1.5, 0));
    var mats = [M.leaf1, M.leaf2, M.leaf3];
    var crown = new T.Group();
    crown.add(poly(1.55, 0, mats[0], 0, 3.65, 0));
    crown.add(poly(1.18, 0, mats[1], 0.95, 3.25, 0.55));
    crown.add(poly(1.12, 0, mats[2], -0.88, 3.18, 0.60));
    crown.add(poly(1.10, 0, mats[1], -0.45, 3.32, -0.88));
    crown.add(poly(1.05, 0, mats[0], 0.72, 3.12, -0.76));
    g.add(crown);
    animators.push({
      update: function (t, obj, ph) { obj.rotation.z = Math.sin(t * 1.3 + ph) * 0.02; },
      obj: crown, phase: x * 0.3 + z * 0.2
    });
    addCollider(x, z, 0.72 * scale);
    g.userData.cameraCover = true;
    return g;
  }

  // ---- Rich micro-details: faceted rocks, bright flower clusters, wooden barrels & lanterns ----
  function makeProps(g) {
    var rockSpots = [[-13, 18], [-7, 20], [12, 22], [-22, 6], [22, 12], [-15, -14], [15, -12], [9, 4]];
    rockSpots.forEach(function (rp, idx) {
      var rk = poly(0.55 + (idx % 3) * 0.22, 0, idx % 2 ? M.stone : M.stoneDark, rp[0], 0.26, rp[1]);
      rk.scale.set(1.25, 0.72, 1.0);
      rk.rotation.y = idx * 1.1;
      g.add(rk);
      addCollider(rp[0], rp[1], (0.55 + (idx % 3) * 0.22) * 1.25);
    });
    // Vivid flower tufts + colorful petals along grass edges
    var flowerCols = [0xff4a78, 0xffd226, 0xffffff, 0xff7a2e, 0x54d8ff];
    for (var f = 0; f < 36; f++) {
      var ang = f * 2.399, dist = 13.5 + (f % 7) * 2.8;
      var fx = Math.cos(ang) * dist, fz = Math.sin(ang) * dist + 4;
      if (fz > 25 || Math.abs(fx + 10) < 3.4) continue;
      var fl = sphere(0.20, mat(flowerCols[f % 5], { rough: 0.42 }), fx, 0.16, fz, 6);
      fl.castShadow = false;
      g.add(fl);
    }
    // Decorative barrels & wine jars near tavern / market
    var jarSpots = [[12.5, -3.5], [13.2, -2.5], [-11.5, -5.0], [7.8, 7.2], [-8.2, 6.4]];
    jarSpots.forEach(function (jp, idx) {
      var jar = cyl(0.32, 0.26, 0.72, 10, idx % 2 ? M.wood : mat(0x3a6482, { rough: 0.36 }), jp[0], 0.38, jp[1]);
      g.add(jar);
      addCollider(jp[0], jp[1], 0.35);
      g.add(cyl(0.35, 0.35, 0.08, 10, M.red, jp[0], 0.74, jp[1]));
    });
  }

  // ---- Sparkling turquoise river, stream, dock & boat ----
  function makeWaterways(g) {
    var riverBed = box(220, 0.10, 18, M.waterDeep, 0, -0.08, 34.5);
    riverBed.castShadow = false; riverBed.receiveShadow = true; g.add(riverBed);
    var river = box(220, 0.08, 16.5, M.water, 0, 0.04, 34.5);
    river.castShadow = false; river.receiveShadow = true; g.add(river);
    var bank = box(140, 0.46, 1.2, M.stone, 0, 0.18, 26.0);
    bank.castShadow = false; bank.receiveShadow = true; g.add(bank);

    // Side stream running under the arched bridge at (-10, 14)
    var stream = box(5.4, 0.08, 28, M.water, -10, 0.045, 16);
    stream.castShadow = false; stream.receiveShadow = true; g.add(stream);
    [-1, 1].forEach(function (s) {
      var curb = box(0.62, 0.34, 26, M.stone, -10 + s * 2.95, 0.14, 15.5);
      curb.castShadow = false; curb.receiveShadow = true; g.add(curb);
    });

    for (var i = 0; i < 28; i++) {
      var w = box(1.8 + (i % 3) * 0.9, 0.02, 0.10, M.wave, -56 + i * 4.2, 0.10, 28 + (i % 5) * 2.6);
      w.castShadow = false; g.add(w);
      animators.push({
        update: function (t, obj, ph) { obj.position.x += Math.sin(t * 0.8 + ph) * 0.008; },
        obj: w, phase: i
      });
    }

    var dock = new T.Group(); dock.position.set(-1, 0, 27.6);
    dock.add(box(7.4, 0.24, 4.4, M.wood, 0, 0.48, 0));
    for (var p = -2; p <= 2; p++) {
      dock.add(box(7.2, 0.06, 0.08, M.woodDark, 0, 0.62, p * 0.86));
      [-3.1, 0, 3.1].forEach(function (px) {
        dock.add(cyl(0.14, 0.16, 1.5, 8, M.woodDark, px, -0.15, p * 0.95));
      });
    }
    g.add(dock);

    var boat = new T.Group(); boat.position.set(5.2, 0.05, 32.5);
    var hull = cyl(0.95, 0.55, 3.8, 8, M.wood, 0, 0.24, 0);
    hull.rotation.z = Math.PI / 2; hull.scale.set(0.6, 1, 1.0); boat.add(hull);
    var canopy = cyl(0.72, 0.72, 1.6, 10, M.tile, 0, 0.62, 0);
    canopy.rotation.z = Math.PI / 2; canopy.scale.set(0.75, 1, 1); boat.add(canopy);
    var lan = makeLantern(2.2); lan.position.set(1.5, 0.95, 0); boat.add(lan);
    g.add(boat);
    animators.push({
      update: function (t, obj) {
        obj.position.y = 0.06 + Math.sin(t * 1.4) * 0.08;
        obj.rotation.z = Math.sin(t * 1.1) * 0.04;
        obj.rotation.x = Math.cos(t * 0.9) * 0.03;
      },
      obj: boat
    });
  }

  function makeFallingLeaves(g) {
    var count = 56, positions = new Float32Array(count * 3), speeds = [];
    for (var i = 0; i < count; i++) {
      positions[i * 3]     = (Math.random() - 0.5) * 84;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 76;
      speeds.push(0.45 + Math.random() * 0.55);
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(positions, 3));
    var pts = new T.Points(geo, new T.PointsMaterial({
      color: 0xffc83d, size: 0.28, transparent: true, opacity: 0.92, sizeAttenuation: true
    }));
    g.add(pts);
    animators.push({
      update: function (t, dt, obj, sp) {
        var pos = obj.geometry.attributes.position;
        for (var i = 0; i < pos.count; i++) {
          var y = pos.getY(i) - dt * sp[i] * 1.35;
          var x = pos.getX(i) + Math.sin(t * 0.9 + i) * dt * 0.55;
          if (y < 0.1) y = 14;
          pos.setY(i, y); pos.setX(i, x);
        }
        pos.needsUpdate = true;
      },
      obj: pts, sp: speeds
    });
  }

  function makeSteam(x, z) {
    var g = new T.Group(); g.position.set(x, 0, z);
    for (var i = 0; i < 4; i++) {
      var w = sphere(0.65 + i * 0.16, M.steam, (i - 1.5) * 0.35, 6.8 + i * 1.0, 0, 8);
      w.castShadow = false; g.add(w);
      (function (obj, base, ph) {
        animators.push({
          update: function (t) {
            obj.position.y = base + Math.sin(t * 0.8 + ph) * 0.5;
            obj.position.x = (ph - 1.5) * 0.35 + Math.sin(t * 0.5 + ph) * 0.3;
          }
        });
      })(w, 6.8 + i * 1.0, i);
    }
    return g;
  }

  function makeSign(x, z, label) {
    var g = new T.Group(); g.position.set(x, 0, z);
    g.add(cyl(0.11, 0.14, 2.5, 8, M.woodDark, 0, 1.25, 0));
    g.add(box(2.3, 0.68, 0.14, M.wall, 0, 2.28, 0));
    g.add(box(2.44, 0.10, 0.18, M.gold, 0, 2.66, 0));
    g.add(box(2.44, 0.10, 0.18, M.gold, 0, 1.90, 0));
    g.add(box(1.3, 0.07, 0.04, M.ink, 0, 2.38, 0.09));
    g.add(box(0.85, 0.07, 0.04, M.ink, -0.18, 2.20, 0.09));
    addBox(g, 2.44, 0.18, 0, 0);
    g.userData.label = label;
    return g;
  }

  function buildOuterTown(g) {
    const vermilion=mat(0xb93530), jade=mat(0x328e81), rose=mat(0xd97588);
    function landmark(x,z) {
      const group=new T.Group();group.position.set(x,0,z);group.userData.cameraCover=true;g.add(group);
      return group;
    }
    function courtyard(x,z,r,surface){
      const ring=cyl(r+.32,r+.32,.075,32,M.stone,x,.042,z);
      const pad=cyl(r,r,.09,32,surface,x,.065,z);
      ring.castShadow=pad.castShadow=false;g.add(ring,pad);
    }
    function pillar(group,x,z,h){
      group.add(box(.48,h,.48,M.woodDark,x,h/2,z),box(.85,.36,.85,M.stone,x,.18,z));
      addBox(group,.85,.85,x,z);
    }
    function display(id,group,x,y,z,scale) {
      const prop=global.GAME_ACTORS.createWeapon(id);
      prop.userData.glint.visible=false;
      prop.position.set(x,y,z);prop.scale.setScalar(scale);group.add(prop);return prop;
    }
    function suspended(prop,phase,amplitude) {
      animators.push({obj:prop,phase,update(t,o,p){o.rotation.z=Math.sin(t*1.1+p)*amplitude;}});
    }
    function treeRow(points) {
      points.forEach(([x,z],i)=>g.add(makeTree(x,z,.78+(i%3)*.12)));
    }
    function sign(x,z,lines) {
      const post=landmark(x,z);
      post.add(box(.22,2.6,.22,M.woodDark,0,1.30,0));
      addBox(post,2.9,.24,0,0);
      lines.forEach(([word,color],i)=>{
        const y=3.05-i*.51;
        post.add(box(2.9,.49,.16,M.woodDark,0,y,0));
        const card=document.createElement('canvas');card.width=384;card.height=64;
        const ctx=card.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,384,64);
        ctx.fillStyle='#fff4dc';ctx.font='bold 32px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(word,192,33);
        const tex=new T.CanvasTexture(card);tex.encoding=T.sRGBEncoding;
        const face=new T.Mesh(new T.PlaneGeometry(2.82,.45),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
        face.position.set(0,y,.085);post.add(face);
      });
    }
    sign(2.9,12,[['← Kite Terrace','#24685e'],['↑ Bell Court','#825a32'],['Lantern Fair →','#953d53']]);
    courtyard(-44,-3,9.4,mat(0xe4bea1));
    const rack=landmark(-44,-8.8);
    pillar(rack,-4,0,5.5);pillar(rack,4,0,5.5);
    rack.add(box(8.8,.25,.36,M.wood,0,5.4,0));
    [-2.55,0,2.55].forEach((x,i)=>{
      rack.add(cyl(.028,.028,.65,5,M.ink,x,5.05,0));
      const kite=display('kite',rack,x,3.10,0,1.28);
      if(i===1)kite.rotation.y=.28;suspended(kite,i*.72,.105);
    });
    g.add(makeHouse(-49,4.9,5.4,3.9,3.1,{rot:.07}));
    g.add(makeStall(-36,-8.6,-.24,0x299f91));
    courtyard(0,-45,10.3,M.plazaIn);
    const belfry=landmark(0,-50);
    pillar(belfry,-3.5,0,6);pillar(belfry,3.5,0,6);
    belfry.add(box(8.9,.44,.64,vermilion,0,5.72,0),box(9.4,.23,1.0,M.tile,0,6.04,0));
    belfry.add(cyl(.055,.055,.84,7,M.ink,0,5.08,0));
    const bell=display('bell',belfry,0,.73,0,3.1);
    suspended(bell,.3,.045);addCollider(0,-50,1.42);
    [-1,1].forEach(s=>{
      g.add(makeHouse(s*13,-47,5.6,4.2,3.2,{rot:-s*.22,lanterns:false}));
      const stone=landmark(s*7,-45.8);
      stone.add(box(1.65,.32,1.1,M.stoneDark,0,.16,0),box(1.1,2.4,.52,M.stone,0,1.46,0));
      for(let j=0;j<4;j++)stone.add(box(.52-j*.055,.07,.04,M.ink,0,2.22-j*.25,.27));
      addBox(stone,1.65,1.1,0,0);
    });
    courtyard(43,-3,9.6,mat(0xe6bba6));
    [-1,1].forEach(side=>{
      const arch=landmark(43,-3+side*6.8);
      pillar(arch,-3.8,0,4.5);pillar(arch,3.8,0,4.5);
      arch.add(box(8.35,.24,.36,vermilion,0,4.48,0));
      for(let i=0;i<5;i++){
        const lan=makeLantern(i+side);lan.position.set((i-2)*1.46,4.42,0);lan.scale.setScalar(1.45);arch.add(lan);
      }
    });
    g.add(makeStall(49,-5.9,-.28,0xdb5179),makeStall(49,1.3,-.48,0xf9a134));
    for(let i=0;i<3;i++){
      const stand=landmark(35.9,-7.4+i*3.7);
      pillar(stand,0,0,1.1);
      const umbrella=display('parasol',stand,0,.80,0,1.52);umbrella.rotation.z=.24;
      addCollider(stand.position.x,stand.position.z,1.27);
    }
    // Roadside milestones and groups of trees frame the two return lanes.
    for(const [x,z,col] of [[-30,-2,jade],[-38,-23,jade],[-26,-35,jade],[5,-28,M.gold],[22,-35,rose],[39,-23,rose],[30,0,rose]]){
      const marker=landmark(x,z-2.9);
      marker.add(box(.78,.34,.76,M.stone,0,.17,0),box(.32,2.3,.28,M.wood,0,1.45,0),box(1.45,.55,.15,col,0,2.44,0));
      addBox(marker,1.45,.76,0,0);
    }
    treeRow([[-50,-17],[-48,-25],[-38,-29],[-43,-37],[-34,-40],[-24,-42],[-51,12],[-42,18],[-36,12],
      [49,-16],[47,-23],[37,-31],[31,-39],[22,-44],[51,15],[42,18],[36,11],[-6,-34],[11,-35]]);
  }



  function makeDistantHills(g) {
    var nearHill = mat(0x529b6c, { flat: true, rough: 0.72, env: 0.20 });
    var farHill  = mat(0x6ba6b0, { flat: true, rough: 0.76, env: 0.16 });
    for (var i = 0; i < 16; i++) {
      var a = (i / 16) * Math.PI * 2;
      var dist = (i % 2 === 0) ? 98 : 118;
      var hx = Math.cos(a) * dist, hz = Math.sin(a) * dist;
      var rad = 16 + (i % 3) * 7, h = 22 + (i % 4) * 8;
      var m = new T.Mesh(new T.ConeGeometry(rad, h, 7), i % 2 === 0 ? nearHill : farHill);
      m.position.set(hx, h * 0.42, hz);
      m.rotation.y = i * 0.7;
      m.castShadow = false; m.receiveShadow = false;
      g.add(m);
    }
  }

  function build(scene, renderer) {
    colliders.length = 0; animators.length = 0;
    if (renderer) applyCartoonGrade(renderer, scene);
    makeSky(scene);
    makeLights(scene);

    var g = new T.Group(); scene.add(g);
    makeGroundAndRoads(g);
    makeWaterways(g);

    g.add(makeHouse(-16, -8, 8.2, 6.8, 4.0, { rot: 0.10 }));
    g.add(makeHouse(17, -6, 8.2, 6.8, 4.2, { rot: -0.14 }));
    g.add(makeHouse(16, 17, 7.2, 6.0, 3.8, { rot: 0.24 }));
    g.add(makeHouse(10, 23, 6.2, 5.8, 3.6, { rot: -0.18 }));
    g.add(makeHouse(-25, 8, 6.4, 5.8, 3.5, { rot: 0.45 }));
    g.add(makeHouse(25, 8, 6.4, 5.8, 3.5, { rot: -0.45 }));

    g.add(makeTemple(-20, -22));
    g.add(makeArena(4, -14));
    g.add(makeArchedBridge(-10, 14, 0));

    // High-saturation vibrant market canopies
    g.add(makeStall(-4.5, 8.5, 0.22, 0xee3324));
    g.add(makeStall(4.5, 9.2, -0.18, 0x1e8ce6));
    g.add(makeStall(3.2, 2.2, 0.45, 0xf5b21a));
    g.add(makeStall(-6.2, 2.5, -0.38, 0x2fb852));

    g.add(makeBambooCluster(-24, 21, 20, 8.5));
    g.add(makeBambooCluster(-28, 16, 12, 5.5));
    [[-30, 3], [27, 19], [-12, -16], [23, -14], [-2, -23], [13, 12], [-18, 16], [28, -5], [-16, 23], [14, 24]].forEach(function (p, i) {
      g.add(makeTree(p[0], p[1], 0.92 + (i % 3) * 0.16));
    });

    buildOuterTown(g);
    makeProps(g);
    g.add(makeSteam(-16, -8));
    g.add(makeSign(-13, -1, 'TEA HOUSE'));
    g.add(makeSign(13, -1, 'WINE SHOP'));
    g.add(makeSign(10, 12, 'SMITHY'));
    g.add(makeSign(-16, -15, 'TEMPLE'));
    g.add(makeSign(10, -8, 'ARENA'));
    makeFallingLeaves(g);
    makeDistantHills(g);

    return {
      group: g,
      colliders: colliders,
      update: function (t, dt) {
        for (var i = 0; i < animators.length; i++) {
          var a = animators[i];
          if (a.update.length >= 4) a.update(t, dt, a.obj, a.sp);
          else if (a.obj) a.update(t, a.obj, a.phase);
          else a.update(t);
        }
      }
    };
  }

  global.GAME_WORLD = {
    build: build,
    applyCartoonGrade: applyCartoonGrade,
    mat: mat, box: box, cyl: cyl, sphere: sphere, poly: poly, makeLantern: makeLantern,
    materials: M,
    colors: { SKY_TOP: SKY_TOP, SKY_HORIZON: SKY_HORIZON, FOG: FOG, GROUND: GRASS },
    getGroundHeight: function (x, z) {
      // Arched bridge deck height around (-10, 14), span 8.4 along X, width 4.0 along Z
      if (x >= -14.2 && x <= -5.8 && z >= 11.8 && z <= 16.2) {
        var tm = (x - (-14.2)) / 8.4;
        return Math.sin(tm * Math.PI) * 1.05 + 0.52;
      }
      // Central martial arts arena platform around (4, -14), radius 8.5
      var ad = Math.hypot(x - 4, z - (-14));
      if (ad < 8.4) return 0.52;
      // Wooden dock around (-1, 27.6)
      if (x >= -4.7 && x <= 2.7 && z >= 25.4 && z <= 29.8) return 0.62;
      return 0;
    },
    findFree: findFree, moveBody: moveBody, freeAt: freeAt, clearSegment: clearSegment
  };
})(window);

/* ONE TOWN, ONE MASTER V2 - Loopit-standard Q-version wuxia block actors + weapons + smooth animation
   Proportions aligned with character.md & 01-classic.png / 02-royal.png / 09-stand-walk-run.png:
   - Flat box torso, vertical cylinder head (~1/4 height), short neck
   - Two-segment bendable arms (elbow bends forward) & legs (knee bends backward), no exposed joint spheres
   - Face has strictly 3 marks: two vertical oval black eyes + one smooth upturned smile arc
   - Pure solid micro-gloss materials, layered wuxia shells with >=0.015 offset (no Z-fighting)
   - Exponentially damped skeletal interpolation for fluid, snappy combat animations */
(function (global) {
  'use strict';
  var T = global.THREE;
  var W = global.GAME_WORLD;

  function mat(c, o) { return W.mat(c, o); }
  function box(w, h, d, m, x, y, z) { return W.box(w, h, d, m, x, y, z); }
  function cyl(rt, rb, h, s, m, x, y, z) { return W.cyl(rt, rb, h, s, m, x, y, z); }
  function sph(r, m, x, y, z, s) { return W.sphere(r, m, x, y, z, s); }

  var SKIN_DEFAULT = 0xffd27a;
  var HAIR_DEFAULT = 0x1c2028;
  var EYE_COLOR    = 0x12141a;

  // Boost muddy muted robe colors from data.js into vibrant Loopit cartoon saturation
  function vividHex(hex) {
    var c = new T.Color(hex);
    var hsl = {};
    c.getHSL(hsl);
    if (hsl.s > 0.08) {
      hsl.s = Math.min(0.88, Math.max(0.62, hsl.s * 1.45));
      hsl.l = Math.min(0.54, Math.max(0.32, hsl.l * 1.02));
      c.setHSL(hsl.h, hsl.s, hsl.l);
    }
    return c.getHex();
  }

  // Two-segment arm: elbow bends forward (joint.rotation.x < 0), aligned flush when straight
  function makeArm(side, scale, sleeveMat, cuffMat, skinMat) {
    var g = new T.Group();
    var aw = 0.34 * scale, ad = 0.40 * scale, uLen = 0.50 * scale, lLen = 0.48 * scale;
    // Upper sleeve (extends slightly past pivot so bending never exposes a gap)
    var upper = box(aw, uLen + 0.04 * scale, ad, sleeveMat, 0, -uLen * 0.5, 0);
    g.add(upper);

    var joint = new T.Group();
    joint.position.y = -uLen;
    // Lower arm (slightly inset by 0.015 on width/depth so elbow overlaps cleanly without Z-fighting)
    var lower = box(aw - 0.02 * scale, lLen * 0.62, ad - 0.02 * scale, sleeveMat, 0, -lLen * 0.28, 0);
    joint.add(lower);
    var cuff = box(aw + 0.02 * scale, 0.09 * scale, ad + 0.02 * scale, cuffMat, 0, -lLen * 0.58, 0);
    joint.add(cuff);
    var hand = box(aw - 0.04 * scale, lLen * 0.38, ad - 0.04 * scale, skinMat, 0, -lLen * 0.80, 0);
    joint.add(hand);

    // Weapon anchor at bottom of hand
    var weaponMount = new T.Group();
    weaponMount.position.set(0, -lLen * 0.96, 0.12 * scale);
    joint.add(weaponMount);

    g.add(joint);
    g.userData = { side: side, upper: upper, joint: joint, hand: hand, weaponMount: weaponMount, scale: scale };
    return g;
  }

  // Two-segment leg: knee bends backward (joint.rotation.x > 0), aligned flush when straight
  function makeLeg(side, scale, widthMul, pantsMat, bootMat, soleMat) {
    var g = new T.Group();
    var lw = 0.46 * scale * widthMul, ld = 0.48 * scale, uLen = 0.47 * scale, lLen = 0.47 * scale;
    var upper = box(lw, uLen + 0.04 * scale, ld, pantsMat, 0, -uLen * 0.5, 0);
    g.add(upper);

    var joint = new T.Group();
    joint.position.y = -uLen;
    var lower = box(lw - 0.02 * scale, lLen * 0.62, ld - 0.02 * scale, pantsMat, 0, -lLen * 0.28, 0);
    joint.add(lower);
    // Boot + layered sole (referencing 02-royal.png shoe detail)
    var boot = box(lw + 0.03 * scale, lLen * 0.34, ld + 0.12 * scale, bootMat, 0, -lLen * 0.72, 0.05 * scale);
    joint.add(boot);
    var sole = box(lw + 0.05 * scale, 0.09 * scale, ld + 0.15 * scale, soleMat, 0, -lLen * 0.93, 0.06 * scale);
    joint.add(sole);

    g.add(joint);
    g.userData = { side: side, joint: joint, scale: scale };
    return g;
  }

  // Face: strictly 3 marks on cylinder front (+Z): two vertical black oval eyes + one smooth upturned smile arc
  function makeFace(headGroup, headR, headH) {
    var eyeMat = mat(EYE_COLOR, { rough: 0.25, metal: 0.05, env: 0.6 });
    var eyes = [];
    [-1, 1].forEach(function (s) {
      var eye = new T.Mesh(new T.SphereGeometry(0.056 * headR / 0.34, 10, 8), eyeMat);
      eye.scale.set(0.66, 1.38, 0.42);
      eye.position.set(s * headR * 0.36, headH * 0.08, headR * 0.97);
      eye.castShadow = false;
      headGroup.add(eye);
      eyes.push(eye);
    });
    // Smooth Torus arc for the classic upturned smile
    var smileGeo = new T.TorusGeometry(headR * 0.32, headR * 0.055, 8, 18, Math.PI * 0.86);
    var smile = new T.Mesh(smileGeo, eyeMat);
    smile.rotation.z = Math.PI + Math.PI * 0.07; // bottom arc curving upward
    smile.position.set(0, -headH * 0.04, headR * 0.97);
    smile.scale.set(1, 0.95, 0.45);
    smile.castShadow = false;
    headGroup.add(smile);

    headGroup.userData.eyes = eyes;
    headGroup.userData.smile = smile;
  }

  function createActor(opts) {
    opts = opts || {};
    var scale = opts.scale || 1;
    var bodyType = opts.body || 'lean';
    var width = 1.0, thick = 1.0, headScale = 1.0;
    if (bodyType === 'wide')   { width = 1.16; thick = 1.12; headScale = 0.97; }
    if (bodyType === 'huge')   { width = 1.30; thick = 1.22; headScale = 0.94; }
    if (bodyType === 'slim')   { width = 0.90; thick = 0.92; headScale = 1.02; }
    if (bodyType === 'round')  { width = 1.20; thick = 1.18; headScale = 1.00; }
    if (bodyType === 'thin')   { width = 0.86; thick = 0.88; headScale = 1.03; }
    if (bodyType === 'small')  { width = 0.92; thick = 0.94; headScale = 1.08; scale *= 0.86; }
    if (bodyType === 'stocky') { width = 1.12; thick = 1.10; headScale = 0.98; }

    var baseHex = opts.robe !== undefined ? vividHex(opts.robe) : 0x1e78f0;
    var robeMat  = mat(baseHex, { rough: 0.52, metal: 0.04 });
    var robeDark = mat(new T.Color(baseHex).multiplyScalar(0.62).getHex(), { rough: 0.56, metal: 0.04 });
    var skinMat  = mat(opts.skin !== undefined ? opts.skin : SKIN_DEFAULT, { rough: 0.50, metal: 0.03 });
    var hairMat  = mat(opts.hair !== undefined ? opts.hair : HAIR_DEFAULT, { rough: 0.48, metal: 0.05 });
    var sashMat  = mat(opts.sash !== undefined ? opts.sash : 0xffbe24, { rough: 0.34, metal: 0.16 });
    var trimMat  = mat(opts.trim !== undefined ? opts.trim : 0xffffff, { rough: 0.52, metal: 0.03 });
    var bootMat  = mat(0x202530, { rough: 0.50, metal: 0.06 });
    var soleMat  = mat(0xf6f0e2, { rough: 0.58, metal: 0.02 });

    var root = new T.Group();
    // Soft grounded contact shadow disc right under the feet
    var contactGeo = new T.CircleGeometry(0.72 * scale * width, 20);
    var contactMat = new T.MeshBasicMaterial({
      color: 0x162418, transparent: true, opacity: 0.14, depthWrite: false
    });
    var contact = new T.Mesh(contactGeo, contactMat);
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.06;
    root.add(contact);

    var body = new T.Group();
    root.add(body);

    // Legs (hip at y = 0.94*scale)
    var legY = 0.94 * scale;
    var legL = makeLeg(-1, scale, width, robeDark, bootMat, soleMat);
    var legR = makeLeg(1, scale, width, robeDark, bootMat, soleMat);
    legL.position.set(-0.25 * scale * width, legY, 0);
    legR.position.set(0.25 * scale * width, legY, 0);
    body.add(legL); body.add(legR);

    // Upper body pivot (allows independent waist twist & lean!)
    var upperBody = new T.Group();
    upperBody.position.y = legY;
    body.add(upperBody);

    // Flat box torso (height = 0.98*scale, width = 1.02*scale*width, depth = 0.56*scale*thick)
    var torsoW = 1.02 * scale * width;
    var torsoH = 0.98 * scale;
    var torsoD = 0.56 * scale * thick;
    var torso = box(torsoW, torsoH, torsoD, robeMat, 0, torsoH * 0.5, 0);
    upperBody.add(torso);

    // Wuxia crossed lapel collar (offset +0.02 to prevent Z-fighting)
    var colL = box(0.14 * scale, 0.54 * scale, 0.05 * scale, trimMat, -0.14 * scale, torsoH * 0.72, torsoD * 0.5 + 0.025 * scale);
    colL.rotation.z = -0.46; upperBody.add(colL);
    var colR = box(0.14 * scale, 0.54 * scale, 0.05 * scale, trimMat, 0.14 * scale, torsoH * 0.72, torsoD * 0.5 + 0.025 * scale);
    colR.rotation.z = 0.46; upperBody.add(colR);
    // Shoulder trim pads (gives crisp silhouette from rear 3rd-person camera!)
    [-1, 1].forEach(function (s) {
      upperBody.add(box(0.26 * scale, 0.08 * scale, torsoD + 0.05 * scale, trimMat, s * (torsoW * 0.42), torsoH - 0.02 * scale, 0));
    });
    // Back emblem strip (looks great from behind!)
    upperBody.add(box(0.22 * scale, 0.46 * scale, 0.04 * scale, sashMat, 0, torsoH * 0.58, -torsoD * 0.5 - 0.02 * scale));

    // Sash belt + golden buckle + hanging tassel
    upperBody.add(box(torsoW + 0.06 * scale, 0.18 * scale, torsoD + 0.06 * scale, sashMat, 0, 0.14 * scale, 0));
    upperBody.add(box(0.22 * scale, 0.22 * scale, 0.08 * scale, mat(0xf6cf4a, { rough: 0.28, metal: 0.22 }), 0, 0.14 * scale, torsoD * 0.5 + 0.05 * scale));

    // Split front/back robe flaps (hinged at waist so they swing cleanly without leg clipping!)
    var flapF = new T.Group(); flapF.position.set(0, 0.06 * scale, torsoD * 0.5 + 0.02 * scale);
    flapF.add(box(torsoW * 0.56, 0.44 * scale, 0.05 * scale, robeMat, 0, -0.22 * scale, 0));
    flapF.add(box(torsoW * 0.60, 0.07 * scale, 0.06 * scale, trimMat, 0, -0.43 * scale, 0));
    upperBody.add(flapF);

    var flapB = new T.Group(); flapB.position.set(0, 0.06 * scale, -torsoD * 0.5 - 0.02 * scale);
    flapB.add(box(torsoW * 0.72, 0.46 * scale, 0.05 * scale, robeMat, 0, -0.23 * scale, 0));
    flapB.add(box(torsoW * 0.76, 0.07 * scale, 0.06 * scale, trimMat, 0, -0.45 * scale, 0));
    upperBody.add(flapB);

    // Neck + vertical cylinder head (~1/4 total height)
    upperBody.add(cyl(0.15 * scale, 0.17 * scale, 0.16 * scale, 10, skinMat, 0, torsoH + 0.06 * scale, 0));
    var headR = 0.34 * scale * headScale;
    var headH = 0.68 * scale * headScale;
    var head = new T.Group();
    head.position.set(0, torsoH + 0.12 * scale + headH * 0.5, 0);
    head.add(cyl(headR, headR * 0.98, headH, 18, skinMat, 0, 0, 0));
    makeFace(head, headR, headH);

    // Hair cap + back hair block (neat from behind too)
    head.add(cyl(headR * 1.04, headR * 1.03, headH * 0.34, 18, hairMat, 0, headH * 0.36, 0));
    head.add(box(headR * 1.65, headH * 0.52, headR * 0.52, hairMat, 0, headH * 0.06, -headR * 0.78));

    // Hat / Hairstyles
    var hat = opts.hat || 'topknot';
    if (hat === 'topknot') {
      head.add(cyl(0.14 * scale, 0.18 * scale, 0.24 * scale, 10, hairMat, 0, headH * 0.5 + 0.12 * scale, 0));
      head.add(cyl(0.19 * scale, 0.19 * scale, 0.08 * scale, 10, sashMat, 0, headH * 0.5 + 0.06 * scale, 0));
      var pin = cyl(0.03 * scale, 0.03 * scale, 0.58 * scale, 6, mat(0xf6cf4a, { rough: 0.25, metal: 0.24 }), 0, headH * 0.5 + 0.16 * scale, 0);
      pin.rotation.z = Math.PI / 2;
      head.add(pin);
    } else if (hat === 'scholar') {
      var capMat = mat(0x283242, { rough: 0.54 });
      head.add(box(headR * 1.6, 0.40 * scale, headR * 1.6, capMat, 0, headH * 0.5 + 0.18 * scale, 0));
      head.add(box(headR * 1.85, 0.07 * scale, headR * 1.85, sashMat, 0, headH * 0.5 + 0.02 * scale, 0));
    } else if (hat === 'straw') {
      var strawMat = mat(0xf2be48, { rough: 0.54 });
      var strawRim = mat(0xc98c28, { rough: 0.58 });
      head.add(cyl(0.16 * scale, 0.96 * scale, 0.36 * scale, 16, strawMat, 0, headH * 0.5 + 0.18 * scale, 0));
      head.add(cyl(0.98 * scale, 0.98 * scale, 0.05 * scale, 16, strawRim, 0, headH * 0.5 + 0.02 * scale, 0));
      head.add(cyl(0.46 * scale, 0.46 * scale, 0.08 * scale, 12, mat(0xee3324), 0, headH * 0.5 + 0.16 * scale, 0));
    } else if (hat === 'band') {
      head.add(cyl(headR * 1.07, headR * 1.07, 0.13 * scale, 18, mat(0xee3324), 0, headH * 0.28, 0));
      head.add(box(0.10 * scale, 0.42 * scale, 0.04 * scale, mat(0xee3324), -0.06 * scale, headH * 0.10, -headR * 1.12));
      head.add(box(0.09 * scale, 0.34 * scale, 0.04 * scale, mat(0xee3324), 0.07 * scale, headH * 0.14, -headR * 1.12));
    }
    if (opts.beard) {
      var bMat = mat(opts.hair !== undefined ? opts.hair : 0xf0f0f0);
      head.add(box(0.14 * scale, 0.46 * scale, 0.08 * scale, bMat, 0, -headH * 0.48 - 0.12 * scale, headR * 0.78));
      [-1, 1].forEach(function (s) {
        head.add(box(0.10 * scale, 0.34 * scale, 0.07 * scale, bMat, s * 0.14 * scale, -headH * 0.44 - 0.08 * scale, headR * 0.72));
      });
    }
    upperBody.add(head);

    // Arms hang naturally at sides with slight clean gap
    var armX = torsoW * 0.5 + 0.21 * scale;
    var armY = torsoH - 0.04 * scale;
    var armL = makeArm(-1, scale, robeMat, trimMat, skinMat);
    var armR = makeArm(1, scale, robeMat, trimMat, skinMat);
    armL.position.set(-armX, armY, 0);
    armR.position.set(armX, armY, 0);
    upperBody.add(armL); upperBody.add(armR);

    root.userData = {
      radius: armX + 0.21 * scale,
      body: body, upperBody: upperBody, head: head, torso: torso,
      armL: armL, armR: armR, legL: legL, legR: legR,
      flapF: flapF, flapB: flapB, contact: contact,
      scale: scale, facing: 0, phase: Math.random() * 6.28,
      robeMat: robeMat, skinMat: skinMat,
      // Smooth interpolated bone state
      anim: {
        bodyY: 0, bodyZ: 0, bodyX: 0, bodyRotX: 0, bodyRotY: 0, bodyRotZ: 0,
        bodySx: 1, bodySy: 1, bodySz: 1,
        upRotX: 0, upRotY: 0, upRotZ: 0,
        headX: 0, headY: 0, headZ: 0,
        armLX: 0, armLZ: 0.08, armLY: 0, elbowL: -0.1,
        armRX: 0, armRZ: -0.08, armRY: 0, elbowR: -0.1,
        legLX: 0, kneeL: 0, legRX: 0, kneeR: 0,
        blinkT: 2 + Math.random() * 3
      }
    };
    return root;
  }

  // ---- Detailed 15 Weapon Models ----
  function createWeapon(weaponId) {
    var w = global.GAME_DATA.weapon(weaponId);
    var g = new T.Group();
    var isMetal = (w.glyph === 'sword' || w.glyph === 'saber' || w.glyph === 'spear' || w.glyph === 'hammer');
    var bladeMat = mat(w.color, { metal: isMetal ? 0.34 : 0.06, rough: isMetal ? 0.26 : 0.48, env: isMetal ? 0.95 : 0.45 });
    var accMat   = mat(w.accent, { metal: 0.24, rough: 0.28, env: 0.85 });
    var gripMat  = mat(0x5d3820, { rough: 0.60 });
    var tasselMat = mat(0xd9382b, { rough: 0.50 });
    var L = w.len;

    switch (w.glyph) {
      case 'kite': {
        // Folded wings sit on either side of the central spar.
        const coral = mat(0xff6e50), ink = mat(0x233f50);
        function wing(points, material, depth) {
          const shape = new T.Shape();
          points.forEach(([x,y],i) => i ? shape.lineTo(x,y) : shape.moveTo(x,y));
          shape.closePath();
          const mesh = new T.Mesh(new T.ExtrudeGeometry(shape, {depth, bevelEnabled:false}), material);
          mesh.castShadow = true; g.add(mesh);
        }
        for (const side of [-1,1]) {
          wing([[0,.45],[side*.43,1.11],[side*.94,1.31],[side*.73,.78],[side*.86,.49],[side*.34,.61],[side*.52,.12]],bladeMat,.055);
          wing([[side*.22,.75],[side*.78,1.18],[side*.55,.84]],accMat,.072);
          wing([[side*.18,.64],[side*.64,.74],[side*.49,.60]],coral,.079);
          const tail=box(.10,.55,.045,coral,side*.24,-.06,0); tail.rotation.z=-side*.34;g.add(tail);
        }
        g.add(cyl(.04,.055,1.33,8,ink,0,.45,0),sph(.11,accMat,0,1.14,.025));
        break;
      }
      case 'spool': {
        g.add(cyl(.06,.07,1.02,8,gripMat,0,.16,0));
        const drum=cyl(.29,.29,.40,14,bladeMat,0,.63,0);
        drum.rotation.z=Math.PI/2;g.add(drum);
        for(const x of [-.23,.23]){
          const flange=cyl(.40,.40,.065,10,accMat,x,.63,0);flange.rotation.z=Math.PI/2;g.add(flange);
        }
        for(let i=0;i<3;i++){
          const points=[];
          for(let j=0;j<9;j++) points.push(new T.Vector3(.2+i*.10+.27*Math.sin(j*.58+i*.36),.70-j*.12,.19+.07*Math.cos(j*.55)));
          g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),16,.034,5,false),i===1?accMat:bladeMat));
        }
        break;
      }
      case 'bell': {
        g.add(cyl(.06,.07,.62,8,gripMat,0,.06,0));
        const profile=[[.09,1.2],[.20,1.13],[.30,.97],[.32,.71],[.43,.60],[.44,.53],[.37,.55],[.29,.72],[.14,1.04]];
        const shell=new T.Mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),16),bladeMat);
        shell.castShadow=true;g.add(shell);
        for(const y of [.62,.96])g.add(cyl(y<.7?.41:.30,y<.7?.41:.30,.043,16,accMat,0,y,0));
        g.add(sph(.13,accMat,0,.45,0),cyl(.03,.03,.30,6,gripMat,0,.55,0));
        const loop=new T.Mesh(new T.TorusGeometry(.12,.037,6,14),accMat);loop.position.y=1.26;g.add(loop);
        break;
      }
      case 'brush': {
        g.add(cyl(.095,.068,1.22,9,bladeMat,0,.34,0));
        g.add(cyl(.15,.115,.22,10,accMat,0,1.01,0),cyl(.10,.10,.08,10,accMat,0,-.26,0));
        const bristles=new T.Mesh(new T.LatheGeometry([[.11,1.10],[.18,1.22],[.17,1.36],[.09,1.49]].map(([x,y])=>new T.Vector2(x,y)),12),mat(0xffeed0));
        const tip=cyl(0,.103,.30,9,mat(0x1e2834),.033,1.60,0);tip.rotation.z=-.26;
        g.add(bristles,tip);break;
      }
      case 'parasol': {
        g.add(cyl(.045,.06,1.28,9,gripMat,0,.32,0));
        const panels=12, radius=.83;
        for(let i=0;i<panels;i++){
          const a=i*2*Math.PI/panels,b=(i+1)*2*Math.PI/panels;
          const vertices=[0,1.20,0,radius*Math.cos(b),.83,radius*Math.sin(b),radius*Math.cos(a),.83,radius*Math.sin(a)];
          const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
          const m=i%3===0?accMat:bladeMat;m.side=T.DoubleSide;const panel=new T.Mesh(geo,m);panel.castShadow=true;g.add(panel);
          const rib=new T.LineCurve3(new T.Vector3(0,1.21,0),new T.Vector3(vertices[6],.84,vertices[8]));
          g.add(new T.Mesh(new T.TubeGeometry(rib,1,.014,4,false),gripMat));
        }
        g.add(sph(.078,accMat,0,1.23,0));break;
      }
      case 'lotus': {
        g.add(cyl(.05,.07,.66,8,gripMat,0,.03,0),cyl(.20,.10,.13,10,accMat,0,.38,0));
        const flame=sph(.22,mat(0xffc55e,{emissive:0xff8a29,emissiveIntensity:.58}),0,.70,0);
        flame.scale.y=1.65;g.add(flame);
        const rose=mat(0xeb5382), pale=mat(0xffa7b6);
        for(let i=0;i<10;i++){
          const a=i*Math.PI/5, petal=new T.Mesh(new T.OctahedronGeometry(1),i%2?rose:pale);
          petal.position.set(Math.sin(a)*.27,.65,Math.cos(a)*.27);
          petal.rotation.order='YXZ';petal.rotation.y=a;petal.rotation.x=.47;
          petal.scale.set(.154,.35,.09);g.add(petal);
        }
        break;
      }

      case 'sword':
        g.add(cyl(0.048, 0.052, 0.34, 8, gripMat, 0, -0.16, 0));
        g.add(sph(0.075, accMat, 0, -0.35, 0, 8));
        g.add(cyl(0.025, 0.04, 0.24, 6, tasselMat, 0, -0.50, 0));
        g.add(box(0.38, 0.09, 0.14, accMat, 0, 0.03, 0));
        g.add(box(0.15, L * 0.82, 0.055, bladeMat, 0, 0.08 + L * 0.41, 0));
        g.add(box(0.05, L * 0.78, 0.072, accMat, 0, 0.08 + L * 0.39, 0));
        var tip = cyl(0, 0.105, 0.26, 4, bladeMat, 0, 0.08 + L * 0.82 + 0.12, 0);
        tip.rotation.y = Math.PI / 4; g.add(tip);
        break;
      case 'saber':
        g.add(cyl(0.055, 0.06, 0.40, 8, gripMat, 0, -0.18, 0));
        g.add(sph(0.09, accMat, 0, -0.40, 0, 8));
        g.add(cyl(0.14, 0.14, 0.06, 10, accMat, 0, 0.04, 0));
        var sb = box(0.24, L * 0.86, 0.07, bladeMat, 0.04, 0.08 + L * 0.43, 0);
        sb.rotation.z = 0.07; g.add(sb);
        var spine = box(0.07, L * 0.82, 0.09, accMat, -0.06, 0.08 + L * 0.41, 0);
        spine.rotation.z = 0.07; g.add(spine);
        break;
      case 'spear':
        g.add(cyl(0.05, 0.055, L * 0.94, 8, mat(w.color, { rough: 0.52 }), 0, L * 0.32, 0));
        g.add(cyl(0.09, 0.13, 0.22, 10, tasselMat, 0, L * 0.78, 0));
        g.add(cyl(0.07, 0.07, 0.10, 8, accMat, 0, L * 0.88, 0));
        var sp = cyl(0, 0.13, 0.56, 4, mat(0xe6eef5, { metal: 0.38, rough: 0.22, env: 1.0 }), 0, L * 0.92 + 0.25, 0);
        sp.rotation.y = Math.PI / 4; g.add(sp);
        break;
      case 'staff':
      case 'rod':
        g.add(cyl(0.065, 0.07, L, 8, mat(w.color, { rough: 0.50 }), 0, L * 0.40, 0));
        [0.12, L * 0.45, L * 0.82].forEach(function (yy) {
          g.add(cyl(0.085, 0.085, 0.09, 8, accMat, 0, yy, 0));
        });
        if (w.glyph === 'rod') g.add(sph(0.11, accMat, 0, L * 0.92, 0, 8));
        break;
      case 'hammer':
        g.add(cyl(0.055, 0.06, L * 0.84, 8, gripMat, 0, L * 0.34, 0));
        g.add(box(0.76, 0.56, 0.56, bladeMat, 0, L * 0.80, 0));
        g.add(box(0.82, 0.14, 0.62, accMat, 0, L * 0.80, 0));
        break;
      case 'fan':
        for (var i = 0; i < 7; i++) {
          var rib = box(0.055, 0.66, 0.025, i % 2 ? accMat : bladeMat, (i - 3) * 0.095, 0.34, 0);
          rib.rotation.z = (i - 3) * 0.13; g.add(rib);
        }
        g.add(box(0.74, 0.20, 0.035, bladeMat, 0, 0.62, 0));
        g.add(box(0.76, 0.07, 0.04, accMat, 0, 0.72, 0));
        break;
      case 'abacus':
        g.add(box(0.74, 0.52, 0.12, bladeMat, 0, 0.28, 0));
        g.add(box(0.62, 0.40, 0.14, mat(0x2a1d14), 0, 0.28, 0));
        for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++)
          g.add(sph(0.055, accMat, (c - 1.5) * 0.15, 0.13 + r * 0.15, 0.08, 6));
        break;
      case 'scallion':
        g.add(cyl(0.07, 0.095, L * 0.42, 8, mat(0xf6f8e8), 0, L * 0.18, 0));
        g.add(cyl(0.11, 0.08, L * 0.56, 8, mat(w.color), 0, L * 0.64, 0));
        g.add(cyl(0.04, 0.09, 0.26, 7, mat(w.accent), 0.06, L * 0.96, 0));
        break;
      case 'bench':
        g.add(box(1.05, 0.14, 0.44, bladeMat, 0, 0.12, 0));
        g.add(box(1.05, 0.48, 0.10, bladeMat, 0, 0.38, -0.17));
        [[-0.42, 0.15], [0.42, 0.15], [-0.42, -0.15], [0.42, -0.15]].forEach(function (p) {
          g.add(box(0.10, 0.36, 0.10, gripMat, p[0], -0.10, p[1]));
        });
        break;
      case 'teapot':
        g.add(sph(0.28, bladeMat, 0, 0.22, 0, 12));
        g.add(cyl(0.13, 0.16, 0.12, 10, accMat, 0, 0.48, 0));
        g.add(sph(0.07, accMat, 0, 0.56, 0, 8));
        var spout = cyl(0.035, 0.085, 0.38, 8, bladeMat, 0.28, 0.28, 0);
        spout.rotation.z = -0.85; g.add(spout);
        break;
      case 'broom':
        g.add(cyl(0.045, 0.045, L * 0.85, 8, mat(w.color), 0, L * 0.38, 0));
        for (var s2 = 0; s2 < 7; s2++) {
          var st = cyl(0.01, 0.06, 0.52, 6, accMat, (s2 - 3) * 0.065, -0.02, 0);
          st.rotation.z = (s2 - 3) * 0.09; g.add(st);
        }
        break;
      default:
        g.add(box(0.14, L * 0.85, 0.06, bladeMat, 0, L * 0.42, 0));
    }

    // Glint star mesh for combat telegraphing (hidden until windup perfect-dodge window)
    var glint = new T.Mesh(
      new T.OctahedronGeometry(0.16, 0),
      new T.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0, depthWrite: false })
    );
    glint.position.set(0, L * 0.78, 0);
    g.add(glint);
    g.userData.glint = glint;
    g.userData.weaponId = weaponId;
    g.userData.len = L;
    return g;
  }

  function equip(actor, weaponId) {
    var mount = actor.userData.armR.userData.weaponMount;
    var old = actor.userData.weapon;
    if (old) mount.remove(old);
    var w = createWeapon(weaponId);
    mount.add(w);
    // Natural forward grip tilt
    w.rotation.set(Math.PI * 0.38, 0, 0);
    actor.userData.weapon = w;
    actor.userData.weaponId = weaponId;
    return w;
  }

  function setWeaponGlint(actor, intensity, colorHex) {
    var w = actor.userData.weapon;
    if (!w || !w.userData.glint) return;
    var g = w.userData.glint;
    if (intensity <= 0.01) {
      g.visible = false;
      return;
    }
    g.visible = true;
    g.material.opacity = Math.min(1, intensity);
    if (colorHex) g.material.color.setHex(colorHex);
    var sc = 0.6 + intensity * 1.4;
    g.scale.set(sc, sc * 1.35, sc);
    g.rotation.y += 0.25;
    g.rotation.z += 0.18;
  }

  // ---- Smooth Exponentially Damped Pose Engine ----
  // state: idle | walk | run | ready | windup | strike | counter | ult | dodge | hit | dead | victory
  function pose(actor, state, t, energy, dt) {
    var u = actor.userData, a = u.anim, sc = u.scale;
    var stepDt = (dt && dt > 0 && dt < 0.2) ? dt : 0.016;
    var p = Math.max(0, Math.min(1, energy || 0));

    // Target bone values
    var tg = {
      bodyY: 0, bodyZ: 0, bodyX: 0, bodyRotX: 0, bodyRotY: 0, bodyRotZ: 0,
      bodySx: 1, bodySy: 1, bodySz: 1,
      upRotX: 0, upRotY: 0, upRotZ: 0,
      headX: 0, headY: 0, headZ: 0,
      armLX: 0, armLZ: 0.09, armLY: 0, elbowL: -0.14,
      armRX: 0, armRZ: -0.09, armRY: 0, elbowR: -0.14,
      legLX: 0, kneeL: 0, legRX: 0, kneeR: 0
    };
    var damp = 14;
    var eyeScaleY = 1.38;

    if (state === 'walk' || state === 'run') {
      var freq = state === 'run' ? 10.5 : 6.8;
      var amp  = state === 'run' ? 0.78 : 0.48;
      var sw = Math.sin(t * freq + u.phase);
      var cs = Math.cos(t * freq + u.phase);
      tg.armLX =  sw * amp;
      tg.armRX = -sw * amp * 0.85 - 0.15;
      tg.elbowL = -0.25 - Math.max(0, -sw) * 0.55;
      tg.elbowR = -0.35 - Math.max(0,  sw) * 0.45;
      tg.legLX = -sw * amp * 0.92;
      tg.legRX =  sw * amp * 0.92;
      tg.kneeL = Math.max(0,  sw) * 0.72;
      tg.kneeR = Math.max(0, -sw) * 0.72;
      tg.bodyY = Math.abs(cs) * (state === 'run' ? 0.11 : 0.05) * sc;
      tg.upRotX = state === 'run' ? 0.14 : 0.05;
      tg.upRotY = -sw * 0.12;
      tg.bodyRotZ = sw * 0.04;
      damp = 16;
    } else if (state === 'idle') {
      var br = Math.sin(t * 2.4 + u.phase);
      tg.bodyY = br * 0.025 * sc;
      tg.bodySy = 1 + br * 0.015;
      tg.armLZ = 0.09 + br * 0.02;
      tg.armRZ = -0.09 - br * 0.02;
      tg.elbowL = -0.14; tg.elbowR = -0.18;
      damp = 10;
    } else if (state === 'ready') {
      var br2 = Math.sin(t * 3.8 + u.phase);
      tg.bodyY = -0.07 * sc + br2 * 0.02 * sc;
      tg.upRotX = 0.10;
      tg.upRotY = -0.24;
      tg.headY = 0.22;
      tg.armLX = -0.55; tg.armLZ = 0.25; tg.elbowL = -0.85;
      tg.armRX = -0.78 + br2 * 0.05; tg.armRZ = -0.15; tg.elbowR = -0.58;
      tg.legLX = -0.22; tg.kneeL = 0.28;
      tg.legRX =  0.24; tg.kneeR = 0.22;
      damp = 14;
    } else if (state === 'windup') {
      // Telegraph: coil back, raise weapon high, slight squash & tense tremble near peak
      var w = 1 - Math.pow(1 - p, 2); // ease-out coil
      var tremble = p > 0.65 ? Math.sin(t * 58) * 0.05 * (p - 0.65) * 3 : 0;
      tg.bodyY = -0.10 * w * sc;
      tg.bodyZ = -0.35 * w * sc;
      tg.bodySy = 1 - 0.06 * w;
      tg.bodySx = 1 + 0.05 * w;
      tg.upRotX = -0.22 * w;
      tg.upRotY = -0.78 * w + tremble;
      tg.headY  = 0.68 * w;
      tg.armRX  = -0.7 - 1.75 * w + tremble;
      tg.armRZ  = -0.35 * w;
      tg.elbowR = -0.85 * w;
      tg.armLX  = -0.45 * w; tg.armLZ = 0.55 * w; tg.elbowL = -0.7;
      tg.legLX  = -0.32 * w; tg.kneeL = 0.35 * w;
      tg.legRX  =  0.34 * w; tg.kneeR = 0.28 * w;
      eyeScaleY = 1.05;
      damp = 18;
    } else if (state === 'strike') {
      // Snappy explosive slash with lunge + follow-through overshoot!
      var s = p < 0.55 ? (p / 0.55) : 1;
      var ease = 1 - Math.pow(1 - s, 3);
      var follow = p >= 0.55 ? Math.sin(((p - 0.55) / 0.45) * Math.PI) * 0.12 : 0;
      tg.bodyY = -0.06 * sc + Math.sin(s * Math.PI) * 0.14 * sc;
      tg.bodyZ = (-0.35 + 1.05 * ease) * sc;
      tg.bodySy = 1 + Math.sin(s * Math.PI) * 0.08;
      tg.upRotX = -0.22 + 0.54 * ease;
      tg.upRotY = -0.78 + 1.65 * ease + follow;
      tg.headY  = 0.68 - 1.25 * ease;
      tg.armRX  = -2.45 + 3.15 * ease + follow;
      tg.armRZ  = -0.35 + 0.65 * ease;
      tg.elbowR = -0.85 + 0.72 * ease;
      tg.armLX  = 0.55 * ease; tg.armLZ = 0.45; tg.elbowL = -0.5;
      tg.legLX  = -0.52 * ease; tg.kneeL = 0.45 * ease;
      tg.legRX  =  0.55 * ease; tg.kneeR = 0.25 * ease;
      eyeScaleY = 0.9;
      damp = 30;
    } else if (state === 'counter' || state === 'ult') {
      // Player counter lunge slash or 360-degree ultimate whirlwind!
      var c = Math.min(1, p);
      var lunge = Math.sin(c * Math.PI);
      tg.bodyZ = lunge * (state === 'ult' ? 1.25 : 0.95) * sc;
      tg.bodyY = lunge * (state === 'ult' ? 0.48 : 0.20) * sc;
      tg.bodySy = 1 + lunge * 0.09;
      if (state === 'ult') {
        tg.bodyRotY = c * Math.PI * 2;
        tg.armRX = -1.45; tg.armRZ = -1.1; tg.elbowR = -0.15;
        tg.armLX = -1.1;  tg.armLZ =  1.0; tg.elbowL = -0.25;
        tg.upRotX = 0.22;
      } else {
        var swp = 1 - Math.pow(1 - Math.min(1, c * 1.45), 3);
        tg.upRotX = 0.24 * lunge;
        tg.upRotY = -0.85 + 1.85 * swp;
        tg.headY  = 0.65 - 1.35 * swp;
        tg.armRX  = -1.85 + 2.65 * swp;
        tg.armRZ  = -0.55 + 1.05 * swp;
        tg.elbowR = -0.65 + 0.55 * swp;
        tg.armLX  = 0.45 * swp; tg.armLZ = 0.48;
        tg.legLX  = -0.45 * lunge; tg.kneeL = 0.42 * lunge;
        tg.legRX  =  0.48 * lunge; tg.kneeR = 0.25 * lunge;
      }
      eyeScaleY = 0.92;
      damp = 32;
    } else if (state === 'dodge') {
      // Real lateral dash step + stylish lean + hop!
      var arc = Math.sin(p * Math.PI);
      tg.bodyX = arc * -0.95 * sc;
      tg.bodyY = arc * 0.34 * sc;
      tg.bodyZ = -arc * 0.25 * sc;
      tg.bodyRotZ = arc * 0.48;
      tg.upRotX = 0.24 * arc;
      tg.upRotY = 0.42 * arc;
      tg.headZ = -0.28 * arc;
      tg.armLX = 0.45 * arc; tg.armLZ = 0.85 * arc; tg.elbowL = -0.5;
      tg.armRX = -0.45 * arc; tg.armRZ = -0.85 * arc; tg.elbowR = -0.6;
      tg.legLX = 0.55 * arc; tg.kneeL = 0.72 * arc;
      tg.legRX = -0.45 * arc; tg.kneeR = 0.45 * arc;
      damp = 26;
    } else if (state === 'hit') {
      var recoil = Math.sin((1 - p) * Math.PI * 0.85);
      tg.bodyZ = -0.45 * recoil * sc;
      tg.bodyY = -0.10 * recoil * sc;
      tg.bodyRotX = -0.42 * recoil;
      tg.upRotX = -0.25 * recoil;
      tg.headX = -0.35 * recoil;
      tg.armLX = -0.4 * recoil; tg.armLZ = 0.75 * recoil;
      tg.armRX = -0.4 * recoil; tg.armRZ = -0.75 * recoil;
      tg.legLX = 0.25 * recoil; tg.legRX = 0.25 * recoil;
      eyeScaleY = 0.32;
      damp = 28;
    } else if (state === 'dead') {
      tg.bodyRotX = -1.48;
      tg.bodyY = -0.58 * sc;
      tg.bodyZ = -0.55 * sc;
      tg.armLZ = 1.05; tg.armRZ = -1.05;
      tg.headX = 0.32;
      eyeScaleY = 0.25;
      damp = 10;
    } else if (state === 'victory') {
      var hop = Math.abs(Math.sin(t * 5.2));
      tg.bodyY = hop * 0.26 * sc;
      tg.armRX = -2.45 + Math.sin(t * 9) * 0.18; tg.armRZ = -0.25; tg.elbowR = -0.25;
      tg.armLX = -0.35; tg.armLZ = 0.42; tg.elbowL = -0.4;
      tg.legLX = -hop * 0.25; tg.legRX = hop * 0.25;
      damp = 16;
    }

    // Exponential damping interpolation
    var k = 1 - Math.exp(-damp * stepDt);
    function lp(cur, dst) { return cur + (dst - cur) * k; }

    a.bodyX    = lp(a.bodyX, tg.bodyX);
    a.bodyY    = lp(a.bodyY, tg.bodyY);
    a.bodyZ    = lp(a.bodyZ, tg.bodyZ);
    a.bodyRotX = lp(a.bodyRotX, tg.bodyRotX);
    a.bodyRotY = lp(a.bodyRotY, tg.bodyRotY);
    a.bodyRotZ = lp(a.bodyRotZ, tg.bodyRotZ);
    a.bodySx   = lp(a.bodySx, tg.bodySx);
    a.bodySy   = lp(a.bodySy, tg.bodySy);
    a.bodySz   = lp(a.bodySz, tg.bodySz);
    a.upRotX   = lp(a.upRotX, tg.upRotX);
    a.upRotY   = lp(a.upRotY, tg.upRotY);
    a.upRotZ   = lp(a.upRotZ, tg.upRotZ);
    a.headX    = lp(a.headX, tg.headX);
    a.headY    = lp(a.headY, tg.headY);
    a.headZ    = lp(a.headZ, tg.headZ);
    a.armLX    = lp(a.armLX, tg.armLX);
    a.armLZ    = lp(a.armLZ, tg.armLZ);
    a.elbowL   = lp(a.elbowL, tg.elbowL);
    a.armRX    = lp(a.armRX, tg.armRX);
    a.armRZ    = lp(a.armRZ, tg.armRZ);
    a.elbowR   = lp(a.elbowR, tg.elbowR);
    a.legLX    = lp(a.legLX, tg.legLX);
    a.kneeL    = lp(a.kneeL, tg.kneeL);
    a.legRX    = lp(a.legRX, tg.legRX);
    a.kneeR    = lp(a.kneeR, tg.kneeR);

    // Apply transforms
    u.body.position.set(a.bodyX, a.bodyY, a.bodyZ);
    u.body.rotation.set(a.bodyRotX, a.bodyRotY, a.bodyRotZ);
    u.body.scale.set(a.bodySx, a.bodySy, a.bodySz);
    u.upperBody.rotation.set(a.upRotX, a.upRotY, a.upRotZ);
    u.head.rotation.set(a.headX, a.headY, a.headZ);

    u.armL.rotation.set(a.armLX, 0, a.armLZ);
    u.armL.userData.joint.rotation.x = a.elbowL;
    u.armR.rotation.set(a.armRX, 0, a.armRZ);
    u.armR.userData.joint.rotation.x = a.elbowR;

    u.legL.rotation.x = a.legLX; u.legL.userData.joint.rotation.x = a.kneeL;
    u.legR.rotation.x = a.legRX; u.legR.userData.joint.rotation.x = a.kneeR;

    // Robe flaps dynamically lift with leg forward/backward motion (zero leg clipping!)
    var fwdLeg = Math.max(-a.legLX, -a.legRX, 0);
    var bwdLeg = Math.max(a.legLX, a.legRX, 0);
    u.flapF.rotation.x = -0.06 - fwdLeg * 0.72;
    u.flapB.rotation.x =  0.06 + bwdLeg * 0.68;

    // Contact shadow follows lateral/forward body offset & shrinks subtly when jumping
    if (u.contact) {
      u.contact.position.x = a.bodyX;
      u.contact.position.z = a.bodyZ;
      var shScale = Math.max(0.65, 1 - Math.max(0, a.bodyY) * 0.45);
      u.contact.scale.setScalar(shScale);
    }

    // Periodic natural blink + reactive facial expression (strictly modifying the 3 marks)
    a.blinkT -= stepDt;
    if (a.blinkT < -0.12) a.blinkT = 2.6 + Math.random() * 3.2;
    var finalEyeY = (a.blinkT < 0 && state !== 'hit' && state !== 'dead') ? 0.16 : eyeScaleY;
    if (u.head.userData.eyes) {
      u.head.userData.eyes.forEach(function (eye) {
        eye.scale.y += (finalEyeY - eye.scale.y) * Math.min(1, stepDt * 24);
      });
    }
  }

  global.GAME_ACTORS = {
    createActor: createActor,
    createWeapon: createWeapon,
    equip: equip,
    setWeaponGlint: setWeaponGlint,
    pose: pose
  };
})(window);

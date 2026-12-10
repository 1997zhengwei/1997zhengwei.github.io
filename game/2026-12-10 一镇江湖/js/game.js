/* ONE TOWN, ONE MASTER V2 - Core game logic
   Smooth damped animations, full player counter/ult/hit motions,
   non-teleporting wandering masters, 3D slash ribbons & weapon glint telegraphs. */
(function (global) {
  'use strict';
  var T = global.THREE, D = global.GAME_DATA, W = global.GAME_WORLD,
      A = global.GAME_ACTORS, AU = global.GAME_AUDIO;

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var dom = {};
  ['game','titleScreen','startBtn','galleryBtn','galleryPanel','galleryList','galleryClose',
   'hud','hpFill','hpText','hpSegments','zoneLabel','masterPlate','masterName','masterTier',
   'combatHud','enemyHpFill','intentLabel','comboWrap','comboWord','toast',
   'touchUI','btnDodge','btnCounter','ultBadge','exploreHint','vignette','desperation',
   'resultScreen','resultTitle','resultStats','retryBtn','homeBtn','weaponPanel',
   'weaponChoices','soundBtn','pauseBtn','minimap'].forEach(function (id) { dom[id] = $(id); });

  // ---------- Three.js setup ----------
  var renderer, scene, camera, clock;
  var world, player, playerActor;
  var enemies = [];
  var currentEnemy = null;
  var particles = [];
  var effects = [];
  var cover = [], sightRay = new T.Ray(), sightPoint = new T.Vector3();
  function blockers(self) {
    var list = enemies.filter(e => e !== self && !e.defeated);
    if (self !== player) list.push(player);
    return list;
  }
  function moveActor(body, dx, dz) {
    var p = body.pos || body;
    var next = W.moveBody(p.x, p.z, dx, dz, body.radius, blockers(body));
    var moved = Math.hypot(next.x - p.x, next.z - p.z);
    p.x = next.x; p.z = next.z;
    return moved;
  }

  var V = function (x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); };

  function initThree() {
    renderer = new T.WebGLRenderer({ canvas: dom.game, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(48, 1, 0.35, 260);
    clock = new T.Clock();
    world = W.build(scene, renderer);
    world.group.updateMatrixWorld(true);
    cover = world.group.children.filter(o => o.userData.cameraCover)
      .map(o => ({ obj:o, bounds:new T.Box3().setFromObject(o) }));
    resize();
    global.addEventListener('resize', resize);
  }
  function resize() {
    var w = dom.game.clientWidth || global.innerWidth;
    var h = dom.game.clientHeight || global.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  // ---------- Persistent meta ----------
  var META_KEY = 'otm_master_meta_v2';
  var meta = loadMeta();
  function loadMeta() {
    try {
      var raw = localStorage.getItem(META_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { best: { defeated: 0, damage: 0, streak: 0, time: 0 }, gallery: [], discovered: [], runs: 0 };
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} }

  // ---------- Run state ----------
  var S = {
    mode: 'title',
    hp: 100, maxHp: 100,
    defeated: 0, weaponsOwned: [], totalDamage: 0, perfectDodges: 0,
    streak: 0, bestStreak: 0, combo: 0, ultReady: false,
    runTime: 0, unlockedGrand: false, endless: false,
    spawnQueue: [], rewardsGiven: {},
    duel: null,
    shake: 0, slowmo: 0, hitstop: 0, timeScale: 1
  };

  function resetRun() {
    S.hp = 100; S.defeated = 0; S.weaponsOwned = ['wood'];
    S.totalDamage = 0; S.perfectDodges = 0; S.streak = 0; S.bestStreak = 0;
    S.combo = 0; S.ultReady = false; S.runTime = 0;
    S.hitstop = S.slowmo = S.shake = 0; currentEnemy = null;
    S.equipped = 'wood';
    S.unlockedGrand = false; S.endless = false;
    S.rewardsGiven = {}; S.spawnQueue = [];
    player.pos.set(0, 0, 14); player.facing = Math.PI; player.target = null;
    var start = W.findFree(0, 14, player.radius, []);
    player.pos.set(start.x, W.getGroundHeight(start.x, start.z), start.z);
    playerActor.position.copy(player.pos); playerActor.rotation.y = player.facing;
    A.equip(playerActor, 'wood');
    enemies.forEach(function (e) {
      scene.remove(e.actor);
      if (e.aura) scene.remove(e.aura);
    });
    enemies = [];
    clearEffects();
    spawnRound();
    updateHud();
  }

  // ---------- Spawn logic ----------
  function shuffled(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function spawnRound() {
    var pool = D.MASTERS.filter(function (m) { return m.tier !== 'grand' && !m.home; });
    var pick = shuffled(pool).slice(0, 16).concat(D.MASTERS.filter(m => m.home));
    pick.forEach(function (m, i) { spawnMaster(m, i); });
  }
  function spawnMaster(def, index) {
    var zone = D.zoneById(def.zone);
    var ang = Math.random() * Math.PI * 2;
    var rad = 2.6 + Math.random() * Math.max(2, zone.r - 5.5);
    var x = zone.x + Math.cos(ang) * rad;
    var z = zone.z + Math.sin(ang) * rad;
    if (def.home) { x = zone.x + def.home[0]; z = zone.z + def.home[1]; }
    var scaleMap = { small: 0.88, thin: 0.98, huge: 1.14 };
    var hatList = ['topknot', 'straw', 'scholar', 'band'];
    var hat = def.tier === 'grand' ? 'topknot' : hatList[index % hatList.length];
    var actor = A.createActor({
      robe: def.robe, skin: def.skin, hair: def.hair, body: def.body,
      hat: hat,
      beard: def.hair === 0xdddddd || def.hair === 0xeeeeee || def.tier === 'grand',
      scale: scaleMap[def.body] || 1
    });
    A.equip(actor, def.weapon);
    var solved = W.findFree(x, z, actor.userData.radius, blockers(null));
    x = solved.x; z = solved.z;
    var gy = W.getGroundHeight ? W.getGroundHeight(x, z) : 0;
    actor.position.set(x, gy, z);
    scene.add(actor);
    var e = {
      def: def, actor: actor, radius: actor.userData.radius,
      x: x, z: z, homeX: x, homeZ: z, tx: x, tz: z,
      hp: def.hp, maxHp: def.hp,
      defeated: false, moving: false, waitT: 1 + Math.random() * 2.5,
      facing: Math.random() * Math.PI * 2, spawnIndex: index,
      tier: def.tier, dmgScale: 1, aura: null
    };
    if (def.tier === 'grand' || def.tier === 'elite') {
      var auraMat = new T.MeshBasicMaterial({
        color: def.tier === 'grand' ? 0xffcf4d : 0xff7b4d,
        transparent: true, opacity: 0.36, side: T.DoubleSide, depthWrite: false
      });
      var aura = new T.Mesh(new T.RingGeometry(0.92, 1.12, 28), auraMat);
      aura.rotation.x = -Math.PI / 2; aura.position.set(x, gy + 0.08, z);
      scene.add(aura); e.aura = aura;
    }
    enemies.push(e);
    return e;
  }

  // ---------- Player ----------
  player = { pos: V(0, 0, 14), facing: Math.PI, moving: false, speed: 9.2, target: null };
  function ensurePlayerActor() {
    playerActor = A.createActor({
      robe: 0x1e78f0, skin: 0xffd27a, hair: 0x1c2028, sash: 0xffbe24,
      body: 'lean', hat: 'band', scale: 1
    });
    A.equip(playerActor, 'wood');
    player.radius = playerActor.userData.radius;
    scene.add(playerActor);
    playerActor.position.copy(player.pos);
    playerActor.rotation.y = player.facing;
  }

  function lerpAngle(a, b, k) {
    var d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * k;
  }

  // ---------- Input ----------
  var input = { down: false, sx: 0, sy: 0, cx: 0, cy: 0, moved: 0, downTime: 0, keys: {} };
  function bindInput() {
    var c = dom.game;
    c.addEventListener('pointerdown', function (ev) {
      if (S.mode !== 'explore') return;
      AU.resume();
      input.down = true; input.sx = input.cx = ev.clientX; input.sy = input.cy = ev.clientY;
      input.moved = 0; input.downTime = performance.now();
      try { c.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    c.addEventListener('pointermove', function (ev) {
      if (!input.down || S.mode !== 'explore') return;
      var dx = ev.clientX - input.cx, dy = ev.clientY - input.cy;
      input.moved += Math.abs(dx) + Math.abs(dy);
      input.cx = ev.clientX; input.cy = ev.clientY;
      var fwd = cameraFacing();
      var right = V(-fwd.z, 0, fwd.x);
      var move = V(0, 0, 0).addScaledVector(right, dx * 0.065).addScaledVector(fwd, -dy * 0.065);
      if (move.length() > 0.04) setPlayerTarget(player.pos.clone().add(move.multiplyScalar(4)));
    });
    c.addEventListener('pointerup', function (ev) {
      if (S.mode !== 'explore') { input.down = false; return; }
      var dt = performance.now() - input.downTime;
      if (input.moved >= 18) player.target = null;
      if (input.moved < 14 && dt < 360) tryChallengeAtScreen(ev.clientX, ev.clientY);
      input.down = false;
    });
    c.addEventListener('pointercancel', function () { input.down = false; player.target = null; });

    global.addEventListener('keydown', function (ev) {
      var k = ev.key.toLowerCase();
      input.keys[k] = true;
      if (S.mode === 'duel') {
        if (k === 'a' || k === 'arrowleft' || k === ' ') { ev.preventDefault(); onDodge(); }
        if (k === 'd' || k === 'arrowright' || k === 'enter') { ev.preventDefault(); onCounter(); }
      }
      if (k === 'r' && S.mode === 'result') startRun();
      if (k === 'm') toggleSound();
    });
    global.addEventListener('keyup', function (ev) { input.keys[ev.key.toLowerCase()] = false; });

    dom.startBtn.addEventListener('click', startRun);
    dom.retryBtn.addEventListener('click', startRun);
    dom.homeBtn.addEventListener('click', toTitle);
    dom.galleryBtn.addEventListener('click', openGallery);
    dom.galleryClose.addEventListener('click', function () { dom.galleryPanel.classList.remove('show'); });
    dom.btnDodge.addEventListener('click', onDodge);
    dom.btnCounter.addEventListener('click', onCounter);
    dom.soundBtn.addEventListener('click', toggleSound);
  }
  function toggleSound() {
    AU.setEnabled(!AU.isEnabled());
    dom.soundBtn.textContent = AU.isEnabled() ? 'SOUND ON' : 'SOUND OFF';
  }
  function cameraFacing() {
    var dir = V(0, 0, 0).subVectors(player.pos, camera.position); dir.y = 0;
    if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
    return dir.normalize();
  }
  function setPlayerTarget(p) {
    player.target = V(p.x, 0, p.z);
  }
  function tryChallengeAtScreen(sx, sy) {
    var rect = dom.game.getBoundingClientRect();
    var nx = ((sx - rect.left) / rect.width) * 2 - 1;
    var ny = -((sy - rect.top) / rect.height) * 2 + 1;
    var best = null, bestD = 1e9;
    enemies.forEach(function (e) {
      if (e.defeated) return;
      var d2 = Math.hypot(e.x - player.pos.x, e.z - player.pos.z);
      if (d2 > 6.0 || !canReachDuel(e)) return;
      var proj = e.actor.position.clone().add(V(0, 1.4, 0)).project(camera);
      var screenD = Math.hypot(proj.x - nx, proj.y - ny);
      var score = screenD + d2 * 0.04;
      if (screenD < 0.45 && score < bestD) { best = e; bestD = score; }
    });
    if (!best) {
      enemies.forEach(function (e) {
        if (e.defeated) return;
        var d2 = Math.hypot(e.x - player.pos.x, e.z - player.pos.z);
        if (d2 < 4.2 && d2 < bestD && canReachDuel(e)) { best = e; bestD = d2; }
      });
    }
    if (best) startDuel(best);
    else showToast('GET CLOSER TO A MASTER');
  }

  // ---------- Camera ----------
  var camTarget = V(0, 1.5, 6), camPos = V(0, 14, 28);
  function updateCamera(dt, mode) {
    var desiredPos = V(), look = V();
    if (mode === 'duel' && currentEnemy) {
      var e = currentEnemy.enemy;
      var mid = player.pos.clone().add(e.actor.position).multiplyScalar(0.5);
      var toE = V(e.x - player.pos.x, 0, e.z - player.pos.z);
      if (toE.lengthSq() < 0.001) toE.set(0, 0, -1);
      toE.normalize();
      var side = V(-toE.z, 0, toE.x);
      var span = Math.hypot(e.x - player.pos.x, e.z - player.pos.z) + 3.4;
      var fit = span / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 0.85);
      var distance = Math.max(S.slowmo > 0 ? 6.3 : 7.1, fit);
      var rise = Math.max(3.8, distance * 0.45);
      desiredPos.copy(mid)
        .addScaledVector(side, distance)
        .add(V(0, rise, 0))
        .addScaledVector(toE, -1.6);
      look.copy(mid).add(V(0, 1.45, 0));
    } else {
      // Crisp 3rd-person slight top-down follow (player ~20% screen height)
      desiredPos.set(player.pos.x, player.pos.y + 11.5, player.pos.z + 13.5);
      look.set(player.pos.x, player.pos.y + 1.4, player.pos.z - 1.5);
    }
    var k = 1 - Math.exp(-7.5 * dt);
    camPos.lerp(desiredPos, k);
    camTarget.lerp(look, k);
    camera.position.copy(camPos);
    if (S.shake > 0) {
      camera.position.x += (Math.random() - 0.5) * S.shake;
      camera.position.y += (Math.random() - 0.5) * S.shake;
      camera.position.z += (Math.random() - 0.5) * S.shake;
      S.shake = Math.max(0, S.shake - dt * 2.6);
    }
    camera.lookAt(camTarget);
    if (mode === 'duel' && currentEnemy) {
      var targets = [playerActor.position, currentEnemy.enemy.actor.position].map(p => p.clone().add(V(0,1.45,0)));
      cover.forEach(item => {
        item.obj.visible = !targets.some(target => {
          var delta = target.clone().sub(camera.position), len = delta.length();
          sightRay.set(camera.position, delta.normalize());
          return item.bounds.containsPoint(camera.position) ||
            (sightRay.intersectBox(item.bounds, sightPoint) && sightPoint.distanceTo(camera.position) < len - 0.2);
        });
      });
    } else cover.forEach(item => { item.obj.visible = true; });
  }

  // ---------- HUD ----------
  function updateHud() {
    var pct = Math.max(0, S.hp) / S.maxHp;
    dom.hpFill.style.width = (pct * 100) + '%';
    dom.hpText.textContent = Math.ceil(S.hp) + ' / ' + S.maxHp;
    dom.hpFill.style.background = pct < 0.1 ? '#c0392b' : (pct < 0.3 ? '#e07b39' : '#c0392b');
    dom.zoneLabel.textContent = 'DEFEATED  ' + S.defeated + '   •   WEAPONS  ' + S.weaponsOwned.length;
    if (S.mode === 'duel' || S.mode === 'explore') {
      if (pct < 0.3 && pct >= 0.1) { dom.vignette.classList.add('show'); dom.desperation.classList.remove('show'); AU.setTension(0.5); }
      else if (pct < 0.1) { dom.vignette.classList.add('show'); dom.desperation.classList.add('show'); AU.setTension(1); }
      else { dom.vignette.classList.remove('show'); dom.desperation.classList.remove('show'); AU.setTension(0); }
    }
  }
  function showToast(text, cls) {
    dom.toast.textContent = text;
    dom.toast.className = 'toast show ' + (cls || '');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { dom.toast.className = 'toast'; }, 1100);
  }
  function flashCombo(word) {
    dom.comboWord.textContent = word;
    dom.comboWrap.classList.remove('pop');
    void dom.comboWrap.offsetWidth;
    dom.comboWrap.classList.add('pop');
  }

  // ---------- Duel state machine ----------
  function canReachDuel(enemy) {
    var bystanders = enemies.filter(e => e !== enemy && !e.defeated);
    return W.clearSegment(player.pos.x, player.pos.z, enemy.x, enemy.z,
      Math.min(player.radius, enemy.radius), bystanders);
  }
  // The rig animates its torso independently from its collision root. Keep the
  // pose on the same side of a wall, and reserve half the gap for each fighter.
  function constrainPose(body, actor) {
    var anchor = body.pos || body, pose = actor.userData.body.position;
    var c = Math.cos(actor.rotation.y), s = Math.sin(actor.rotation.y);
    var dx = c * pose.x + s * pose.z, dz = -s * pose.x + c * pose.z;
    var length = Math.hypot(dx, dz);
    if (length < 0.0001) return;
    var fraction = 1;
    for (var other of blockers(body)) {
      var q = other.pos || other, rx = q.x - anchor.x, rz = q.z - anchor.z;
      var distance = Math.hypot(rx, rz);
      var towards = (dx * rx + dz * rz) / Math.max(distance, 0.0001);
      if (towards > 0) fraction = Math.min(fraction,
        Math.max(0, distance - body.radius - other.radius) / (2 * towards));
    }
    var steps = Math.ceil(length * fraction / 0.1);
    for (var i = 1; i <= steps; i++) {
      var f = fraction * i / steps;
      if (!W.freeAt(anchor.x + dx*f, anchor.z + dz*f, body.radius, [])) {
        fraction *= (i-1) / steps;
        break;
      }
    }
    pose.x *= fraction; pose.z *= fraction;
  }
  function startDuel(enemy) {
    S.mode = 'duel';
    currentEnemy = {
      enemy: enemy,
      phase: 'intro', t: 0,
      attack: null, comboIdx: 0,
      dodgeUsed: false, dodgedAt: -1,
      counterWindow: false, counterUsed: false, hitThisAttack: false,
      introT: 0, dodgeCd: 0, dodgeAnim: 0,
      counterAnim: 0, counterMax: 0.38, counterIsUlt: false,
      playerHitAnim: 0, enemyHitAnim: 0
    };
    player.target = null;
    dom.intentLabel.textContent = 'WATCH THE WINDUP';
    refreshCombatButtons();
    input.down = false;
    dom.touchUI.classList.add('show');
    dom.combatHud.classList.add('show');
    dom.exploreHint.classList.remove('show');
    dom.masterPlate.classList.add('show');
    dom.masterName.textContent = enemy.def.name;
    dom.masterTier.textContent = enemy.def.tier.toUpperCase();
    updateEnemyHp();
    AU.resume(); AU.startMusic();
    showToast(enemy.def.quote || 'CHALLENGE!', 'quote');
  }

  function updateEnemyHp() {
    if (!currentEnemy) return;
    var e = currentEnemy.enemy;
    dom.enemyHpFill.style.width = Math.max(0, e.hp / e.maxHp * 100) + '%';
  }

  function pickPattern(enemy) {
    var moves = enemy.def.moves;
    var p = D.pattern(moves[Math.floor(Math.random() * moves.length)]);
    var copy = {};
    for (var k in p) copy[k] = p[k];
    copy.windup = Math.max(0.46, copy.windup - (enemy.tier === 'grand' ? 0.04 : 0));
    copy.dmg = Math.round(copy.dmg * enemy.dmgScale);
    return copy;
  }

  function startAttack() {
    var duel = currentEnemy, e = duel.enemy;
    duel.attack = pickPattern(e);
    duel.phase = 'windup'; duel.t = 0; duel.comboIdx = 0;
    duel.hitThisAttack = false; duel.counterWindow = false;
    duel.dodgeUsed = false; duel.dodgedAt = -1;
    duel.feintDone = false;
    dom.intentLabel.textContent = 'WATCH THE WINDUP';
    dom.intentLabel.style.color = '#f0d8a8';
  }

  function canCounter(duel) {
    return duel && !duel.counterUsed && (duel.phase === 'recovery' ||
      (duel.phase === 'strike' && duel.dodgedAt >= 0));
  }
  function refreshCombatButtons() {
    var ready = S.streak >= 5;
    S.ultReady = ready;
    dom.btnCounter.classList.toggle('open', !!canCounter(currentEnemy));
    dom.btnCounter.querySelector('.ab-text').textContent = ready ? 'SPECIAL' : 'COUNTER';
    Array.from(dom.ultBadge.children).forEach((dot,i) => dot.classList.toggle('lit', i < S.streak));
  }
  function onDodge() {
    if (S.mode !== 'duel' || !currentEnemy) return;
    var duel = currentEnemy;
    if ((duel.phase !== 'windup' && duel.phase !== 'strike') || duel.hitThisAttack) return;
    if (duel.dodgeUsed || duel.dodgeCd > 0) return;
    duel.dodgeUsed = true;
    duel.dodgeCd = 0.85;
    duel.dodgeAnim = 0.38;
    var atk = duel.attack;
    var perfect = false;
    if (atk && (duel.phase === 'windup' || duel.phase === 'strike')) {
      var untilImpact = (duel.phase === 'windup') ? (atk.windup - duel.t) : (-duel.t);
      if (untilImpact <= 0.34 && untilImpact >= -atk.strike) perfect = true;
    }
    if (perfect) {
      duel.dodgedAt = duel.t;
      S.perfectDodges++;
      S.streak++;
      S.bestStreak = Math.max(S.bestStreak, S.streak);
      S.slowmo = 0.34;
      S.hitstop = 0.045;
      AU.play('perfect');
      flashCombo(D.COMBO_WORDS[Math.min(S.streak - 1, D.COMBO_WORDS.length - 1)]);
      spawnInkAfterimage(playerActor);
      setTimeout(function () { if (S.mode === 'duel') spawnInkAfterimage(playerActor); }, 75);
      spawnShockwave(playerActor.position, 0xffd76a, 1.8);
      showToast('PERFECT DODGE', 'gold');
      dom.intentLabel.textContent = canCounter(duel) ? 'COUNTER NOW!' : 'PERFECT DODGE';
      dom.intentLabel.style.color = '#ffd76a';
    } else {
      S.streak = 0;
      showToast('TOO EARLY', 'warn');
      dom.intentLabel.textContent = 'TOO EARLY — WATCH AGAIN';
      dom.intentLabel.style.color = '#e8906a';
    }
    refreshCombatButtons();
  }

  function onCounter() {
    if (S.mode !== 'duel' || !currentEnemy) return;
    var duel = currentEnemy;
    if (!canCounter(duel)) return;
    duel.counterUsed = true;
    var e = duel.enemy;
    var weapon = D.weapon(S.equipped);
    var isUlt = S.streak >= 5;
    var dmg = isUlt ? 3 : 1;
    if (isUlt) S.streak = 0;
    dom.intentLabel.textContent = isUlt ? weapon.ult.toUpperCase() : 'COUNTER!';
    refreshCombatButtons();
    e.hp -= dmg;
    S.totalDamage += dmg;
    S.hitstop = isUlt ? 0.11 : 0.065;
    S.shake = isUlt ? 0.48 : 0.24;

    // Trigger real player counter / ultimate attack animation!
    duel.counterIsUlt = isUlt;
    duel.counterMax = isUlt ? 0.56 : 0.38;
    duel.counterAnim = duel.counterMax;
    duel.enemyHitAnim = 0.42;

    AU.play(isUlt ? 'ultimate' : 'counter', weapon.sfx);
    spawnSlashArc(playerActor, isUlt ? 0xffd76a : weapon.accent, isUlt ? 2.1 : 1.45, isUlt ? 0.05 : -0.35);
    if (isUlt) {
      spawnSlashArc(playerActor, 0xffffff, 2.4, 0.35);
      spawnShockwave(e.actor.position, 0xffd76a, 2.6);
      showToast(weapon.ult + '!', 'gold');
    }
    spawnHitBurst(e.actor.position.clone().add(V(0, 1.4, 0)), weapon.color, isUlt ? 16 : 10);
    flashCombo(D.COMBO_WORDS[Math.min(S.combo, D.COMBO_WORDS.length - 1)]);
    S.combo++;
    updateEnemyHp();

    if (e.hp <= 0) {
      duel.phase = 'defeated'; duel.t = 0;
      A.setWeaponGlint(e.actor, 0);
    } else if (duel.attack && duel.attack.combo > 1 && duel.comboIdx < duel.attack.combo - 1) {
      duel.phase = 'idle'; duel.t = 0.72;
    } else {
      duel.phase = 'idle'; duel.t = 0.88;
    }
  }

  function takeHit(dmg) {
    S.hp = Math.max(0, S.hp - dmg);
    S.streak = 0; S.combo = 0;
    refreshCombatButtons();
    S.shake = 0.36;
    if (currentEnemy) currentEnemy.playerHitAnim = 0.38;
    AU.play('hurt');
    spawnHitBurst(playerActor.position.clone().add(V(0, 1.4, 0)), 0xd9382b, 12);
    showToast('-' + dmg + ' HP', 'hurt');
    dom.hpFill.classList.add('flash');
    setTimeout(function () { dom.hpFill.classList.remove('flash'); }, 200);
    updateHud();
    if (S.hp <= 0) endRun(false);
  }

  function updateDuel(dt) {
    var duel = currentEnemy, e = duel.enemy;
    duel.t += dt;
    if (duel.dodgeCd > 0) duel.dodgeCd -= dt;
    if (duel.dodgeAnim > 0) duel.dodgeAnim = Math.max(0, duel.dodgeAnim - dt);
    if (duel.counterAnim > 0) duel.counterAnim = Math.max(0, duel.counterAnim - dt);
    if (duel.playerHitAnim > 0) duel.playerHitAnim = Math.max(0, duel.playerHitAnim - dt);
    if (duel.enemyHitAnim > 0) duel.enemyHitAnim = Math.max(0, duel.enemyHitAnim - dt);
    if (S.slowmo > 0) S.slowmo -= dt;

    // Keep clean dueling spacing
    var toE = V(e.x - player.pos.x, 0, e.z - player.pos.z);
    var dist = toE.length();
    if (dist > 0.001) {
      player.facing = lerpAngle(player.facing, Math.atan2(toE.x, toE.z), 1 - Math.exp(-14 * dt));
      var correction = dist - Math.max(2.3, Math.min(3.1, dist));
      if (Math.abs(correction) > 0.001) {
        var approach = correction * Math.min(1, dt * 3.2) / dist;
        moveActor(player, toE.x * approach, toE.z * approach);
      }
    }
    e.facing = lerpAngle(e.facing, Math.atan2(player.pos.x - e.x, player.pos.z - e.z), 1 - Math.exp(-14 * dt));

    var atk = duel.attack;
    if (!atk && (duel.phase === 'windup' || duel.phase === 'strike' || duel.phase === 'recovery')) {
      duel.phase = 'idle'; duel.t = 0.55;
    }

    A.setWeaponGlint(e.actor, 0);

    switch (duel.phase) {
      case 'intro':
        duel.introT += dt;
        if (duel.introT > 0.78) { duel.phase = 'idle'; duel.t = 0.65; }
        break;
      case 'idle':
        dom.intentLabel.textContent = 'WAIT FOR THE OPENING';
        dom.intentLabel.style.color = '#e6dec8';
        if (duel.t > (e.tier === 'grand' ? 0.55 : 0.82)) startAttack();
        break;
      case 'windup':
        var untilImpact = atk.windup - duel.t;
        dom.intentLabel.textContent = duel.dodgedAt >= 0 ? 'PERFECT DODGE' : untilImpact <= 0.34 ? 'DODGE NOW!' : ('WINDUP  (' + atk.name.toUpperCase() + ')');
        dom.intentLabel.style.color = untilImpact <= 0.34 ? '#ffe066' : ('#' + atk.tell.toString(16).padStart(6, '0'));
        // Weapon glint star shines brightly during the exact 0.34s perfect dodge window!
        if (untilImpact <= 0.36) {
          var gInt = 1 - Math.max(0, untilImpact) / 0.36;
          A.setWeaponGlint(e.actor, 0.45 + gInt * 0.55, untilImpact <= 0.22 ? 0xff4c3b : 0xffe46b);
        }
        if (atk.feint && !duel.feintDone && duel.t > atk.windup * 0.55) {
          duel.feintDone = true;
          dom.intentLabel.textContent = 'FEINT! HOLD...';
          duel.t -= 0.16; // brief genuine hold to bait early dodge
        }
        if (duel.t >= atk.windup) {
          duel.phase = 'strike'; duel.t = 0; duel.counterUsed = false;
          dom.intentLabel.textContent = canCounter(duel) ? 'COUNTER NOW!' : 'STRIKE!';
          AU.play('sword');
          spawnSlashArc(e.actor, atk.tell, 1.35, 0.28);
        }
        break;
      case 'strike':
        if (!duel.hitThisAttack && duel.t < atk.strike) {
          var dodged = duel.dodgedAt >= 0 && (duel.t <= atk.strike + 0.05);
          if (!dodged) {
            duel.hitThisAttack = true;
            takeHit(atk.dmg);
            if (S.mode !== 'duel') return;
          }
        }
        if (duel.t >= atk.strike) {
          duel.phase = 'recovery'; duel.t = 0; duel.counterUsed = false;
          dom.intentLabel.textContent = (duel.dodgedAt >= 0 ? 'COUNTER NOW!' : 'OPENING — COUNTER!');
          dom.intentLabel.style.color = '#ffd76a';
        }
        break;
      case 'recovery':
        if (duel.t >= atk.recovery) {
          if (atk.combo && duel.comboIdx < atk.combo - 1) {
            duel.comboIdx++;
            duel.phase = 'windup'; duel.t = 0; duel.dodgeUsed = false; duel.dodgedAt = -1;
            duel.hitThisAttack = false; duel.feintDone = false;
            dom.intentLabel.textContent = 'WATCH THE WINDUP';
          } else {
            duel.phase = 'idle'; duel.t = 0.55;
            dom.intentLabel.textContent = 'WAIT FOR THE OPENING';
          }
        }
        break;
      case 'defeated':
        if (duel.t > 0.85) { finishDuel(); return; }
        break;
    }

    refreshCombatButtons();

    // ---- Smooth Enemy Pose ----
    if (duel.phase === 'defeated') {
      A.pose(e.actor, 'dead', S.runTime, 1, dt);
    } else if (duel.enemyHitAnim > 0) {
      A.pose(e.actor, 'hit', S.runTime, 1 - duel.enemyHitAnim / 0.42, dt);
    } else if (duel.phase === 'windup' && atk) {
      A.pose(e.actor, 'windup', S.runTime, Math.min(1, duel.t / Math.max(0.05, atk.windup)), dt);
    } else if (duel.phase === 'strike' && atk) {
      A.pose(e.actor, 'strike', S.runTime, Math.min(1, duel.t / Math.max(0.05, atk.strike)), dt);
    } else {
      A.pose(e.actor, 'ready', S.runTime, 0, dt);
    }

    // ---- Smooth Player Pose (now includes real counter, ult, hit & dodge!) ----
    if (duel.counterAnim > 0) {
      var cp = 1 - duel.counterAnim / duel.counterMax;
      A.pose(playerActor, duel.counterIsUlt ? 'ult' : 'counter', S.runTime, cp, dt);
    } else if (duel.dodgeAnim > 0) {
      A.pose(playerActor, 'dodge', S.runTime, 1 - duel.dodgeAnim / 0.38, dt);
    } else if (duel.playerHitAnim > 0) {
      A.pose(playerActor, 'hit', S.runTime, 1 - duel.playerHitAnim / 0.38, dt);
    } else {
      A.pose(playerActor, 'ready', S.runTime, 0, dt);
    }

    playerActor.rotation.y = player.facing;
    e.actor.rotation.y = e.facing;
    constrainPose(player, playerActor);
    constrainPose(e, e.actor);
    player.pos.y = W.getGroundHeight ? W.getGroundHeight(player.pos.x, player.pos.z) : 0;
    var ey = W.getGroundHeight ? W.getGroundHeight(e.x, e.z) : 0;
    playerActor.position.copy(player.pos);
    e.actor.position.set(e.x, ey, e.z);
  }

  function finishDuel() {
    var e = currentEnemy.enemy;
    e.defeated = true;
    S.defeated++;
    scene.remove(e.actor);
    if (e.aura) scene.remove(e.aura);
    enemies = enemies.filter(function (x) { return x !== e; });
    AU.play('win');
    spawnCelebrate(playerActor);

    var wid = e.def.weapon;
    var isNew = S.weaponsOwned.indexOf(wid) < 0;
    if (isNew) {
      S.weaponsOwned.push(wid);
      if (meta.gallery.indexOf(wid) < 0) { meta.gallery.push(wid); saveMeta(); }
    }
    meta.discovered = meta.discovered || [];
    if (e.def.hidden && meta.discovered.indexOf(e.def.id) < 0) meta.discovered.push(e.def.id);
    saveMeta();

    if (!S.unlockedGrand && S.defeated >= 6) {
      S.unlockedGrand = true;
      D.MASTERS.filter(function (m) { return m.tier === 'grand'; }).forEach(function (m, idx) { spawnMaster(m, 100 + idx); });
      showToast('GRANDMASTERS HAVE APPEARED', 'gold');
    }
    if (S.defeated >= 16 && !S.endless) {
      S.endless = true;
      showToast('THE TOWN HAS NO MORE MASTERS. LEGENDS REMAIN.', 'gold');
    }
    if (S.endless) {
      var base = D.MASTERS[Math.floor(Math.random() * D.MASTERS.length)];
      var clone = {}; for (var k in base) clone[k] = base[k];
      clone.id = base.id + '_e' + S.defeated; clone.tier = 'grand';
      clone.hp = Math.min(14, 5 + Math.floor(S.defeated / 3));
      clone.dmgScale = 1 + Math.min(0.8, S.defeated * 0.04);
      var ne = spawnMaster(clone, S.defeated); ne.dmgScale = clone.dmgScale;
      ne.hp = ne.maxHp = clone.hp;
    }

    dom.combatHud.classList.remove('show');
    dom.touchUI.classList.remove('show');
    dom.masterPlate.classList.remove('show');
    currentEnemy = null;
    S.mode = 'weapon';
    showWeaponPanel(wid, isNew);
    updateHud();
  }

  function showWeaponPanel(wid, isNew) {
    var cur = D.weapon(S.equipped);
    var nw = D.weapon(wid);
    function card(w, newOne) {
      return '<div class="wcard ' + (newOne ? 'new' : '') + '" data-w="' + w.id + '">' +
        '<div class="wicon">' + weaponIcon(w) + '</div>' +
        '<div class="wname">' + w.name + '</div>' +
        '<div class="wdesc">' + w.desc + '</div>' +
        '<div class="wmeta">' + w.kind.toUpperCase() + '  •  ' + w.ult + '</div>' +
        (newOne ? '<div class="wbadge">NEW</div>' : '') +
      '</div>';
    }
    dom.weaponChoices.innerHTML =
      '<div class="wtitle">' + (isNew ? 'A MASTER FELL' : 'VICTORY') + '</div>' +
      '<div class="wsub">CHOOSE YOUR BLADE — HP IS NOT RESTORED</div>' +
      card(cur, false) + (cur.id === nw.id ? '' : card(nw, isNew));
    dom.weaponPanel.classList.add('show');
    Array.prototype.forEach.call(dom.weaponChoices.querySelectorAll('.wcard'), function (el) {
      el.addEventListener('click', function () {
        S.equipped = el.getAttribute('data-w');
        A.equip(playerActor, S.equipped);
        AU.play('ui');
        dom.weaponPanel.classList.remove('show');
        S.mode = 'explore';
        dom.exploreHint.classList.add('show');
        if (S.hp <= 0) { endRun(false); return; }
      }, { once: true });
    });
  }
  function weaponIcon(w) {
    return '<img class="weapon-thumb" alt="" src="art/' + w.id + '.png">';
  }

  // ---------- 3D Combat VFX ----------
  // True 3D swept slash ribbon aligned with the fighter's facing plane
  function spawnSlashArc(actor, color, scale, tilt) {
    var grp = new T.Group();
    grp.position.copy(actor.position).add(V(0, 1.45, 0));
    grp.rotation.y = actor.rotation.y;
    var mat = new T.MeshBasicMaterial({
      color: color, transparent: true, opacity: 0.92, side: T.DoubleSide, depthWrite: false
    });
    var mesh = new T.Mesh(new T.RingGeometry(0.95 * scale, 1.52 * scale, 26, 1, -Math.PI * 0.65, Math.PI * 1.15), mat);
    mesh.rotation.x = Math.PI / 2 + (tilt || 0.25);
    mesh.rotation.z = -0.6;
    grp.add(mesh);
    scene.add(grp);
    effects.push({
      mesh: grp, life: 0.24, max: 0.24,
      update: function (life, dt, o) {
        var prog = 1 - life / 0.24;
        mesh.rotation.z += dt * 11.5;
        o.scale.setScalar(1 + prog * 0.25);
        mat.opacity = Math.max(0, (1 - prog) * 0.92);
      }
    });
  }

  function spawnShockwave(pos, color, maxScale) {
    var mat = new T.MeshBasicMaterial({
      color: color, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false
    });
    var ring = new T.Mesh(new T.RingGeometry(0.45, 0.72, 28), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.14, pos.z);
    scene.add(ring);
    effects.push({
      mesh: ring, life: 0.34, max: 0.34,
      update: function (life, dt, o) {
        var prog = 1 - life / 0.34;
        o.scale.setScalar(1 + prog * (maxScale || 2.2));
        mat.opacity = Math.max(0, (1 - prog) * 0.85);
      }
    });
  }

  // Properly fading ink afterimage (fixes nested children opacity bug!)
  function spawnInkAfterimage(actor) {
    var clone = actor.clone(true);
    var mats = [];
    clone.traverse(function (o) {
      if (o.isMesh) {
        var m = new T.MeshBasicMaterial({ color: 0x1c2536, transparent: true, opacity: 0.34, depthWrite: false });
        o.material = m;
        o.castShadow = false;
        mats.push(m);
      }
    });
    clone.position.copy(actor.position);
    clone.rotation.copy(actor.rotation);
    scene.add(clone);
    effects.push({
      mesh: clone, life: 0.34, max: 0.34,
      update: function (life) {
        var op = Math.max(0, (life / 0.34) * 0.34);
        for (var i = 0; i < mats.length; i++) mats[i].opacity = op;
      }
    });
  }

  function spawnHitBurst(pos, color, count) {
    var n = count || 10;
    for (var i = 0; i < n; i++) {
      var m = new T.Mesh(
        new T.OctahedronGeometry(0.10 + Math.random() * 0.10),
        new T.MeshBasicMaterial({ color: i % 3 === 0 ? 0xfff3b0 : color })
      );
      m.position.copy(pos);
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6.5, vy: 2.5 + Math.random() * 4.5, vz: (Math.random() - 0.5) * 6.5,
        life: 0.45, max: 0.45, grav: 11
      });
    }
  }

  function spawnCelebrate(actor) {
    for (var i = 0; i < 18; i++) {
      var m = new T.Mesh(
        new T.OctahedronGeometry(0.13),
        new T.MeshBasicMaterial({ color: [0xffd76a, 0xfaf6ed, 0xd9382b][i % 3] })
      );
      m.position.copy(actor.position).add(V((Math.random() - 0.5) * 1.6, 2.1, (Math.random() - 0.5) * 1.6));
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 3.5, vy: 3.2 + Math.random() * 3.5, vz: (Math.random() - 0.5) * 3.5,
        life: 0.9, max: 0.9, grav: 6
      });
    }
  }

  function clearEffects() {
    particles.forEach(function (p) { scene.remove(p.mesh); }); particles = [];
    effects.forEach(function (e) { scene.remove(e.mesh); }); effects = [];
  }
  function updateEffects(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.life -= dt;
      p.vy -= p.grav * dt;
      p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7; p.mesh.rotation.y += dt * 6;
      var s = Math.max(0.01, p.life / p.max);
      p.mesh.scale.setScalar(s);
      if (p.life <= 0 || p.mesh.position.y < 0.05) { scene.remove(p.mesh); particles.splice(i, 1); }
    }
    for (var j = effects.length - 1; j >= 0; j--) {
      var e2 = effects[j]; e2.life -= dt;
      if (e2.update) e2.update(e2.life, dt, e2.mesh);
      if (e2.life <= 0) { scene.remove(e2.mesh); effects.splice(j, 1); }
    }
  }

  // ---------- Explore update (smooth player + non-teleporting wandering masters) ----------
  const outerZones = new Set(D.MASTERS.filter(m => m.home).map(m => m.zone));
  var shownDistrict;
  function updateExplore(dt) {
    var mv = V(0, 0, 0);
    if (input.keys['w'] || input.keys['arrowup']) mv.z -= 1;
    if (input.keys['s'] || input.keys['arrowdown']) mv.z += 1;
    if (input.keys['a'] || input.keys['arrowleft']) mv.x -= 1;
    if (input.keys['d'] || input.keys['arrowright']) mv.x += 1;
    var dragX = input.cx - input.sx, dragY = input.cy - input.sy;
    if (input.down && Math.hypot(dragX, dragY) >= 18) {
      var forward = cameraFacing(), right = V(-forward.z, 0, forward.x);
      mv.addScaledVector(right, dragX).addScaledVector(forward, -dragY);
    }
    if (mv.lengthSq() > 0) { mv.normalize(); setPlayerTarget(player.pos.clone().addScaledVector(mv, 3)); }

    if (player.target) {
      var to = V(0, 0, 0).subVectors(player.target, player.pos); to.y = 0;
      var d = to.length();
      if (d > 0.18) {
        to.normalize();
        var stride = Math.min(d, player.speed * dt);
        var advanced = moveActor(player, to.x * stride, to.z * stride);
        player.facing = lerpAngle(player.facing, Math.atan2(to.x, to.z), 1 - Math.exp(-15 * dt));
        player.moving = advanced > 0.001;
        if (!player.moving) player.target = null;
      } else { player.moving = false; player.target = null; }
    } else player.moving = false;

    player.pos.y = W.getGroundHeight ? W.getGroundHeight(player.pos.x, player.pos.z) : 0;

    A.pose(playerActor, player.moving ? 'run' : 'idle', S.runTime, 0, dt);
    playerActor.rotation.y = player.facing;
    playerActor.position.copy(player.pos);

    var origin = D.ZONES.find(z => outerZones.has(z.id) &&
      Math.hypot(z.x - player.pos.x, z.z - player.pos.z) < z.r + 4);
    var place = origin ? origin.id : '';
    if (place !== shownDistrict) {
      shownDistrict = place;
      dom.exploreHint.textContent = origin ? origin.name.toUpperCase() + '  ·  TAP A MASTER' : 'DRAG & HOLD TO WALK  ·  TAP A MASTER';
    }

    // Masters stroll smoothly around their home spot (no more teleporting!)
    enemies.forEach(function (e) {
      if (e.defeated) return;
      if (e.moving) {
        var dx = e.tx - e.x, dz = e.tz - e.z, dist = Math.hypot(dx, dz);
        if (dist > 0.15) {
          var step = Math.min(dist, 2.2 * dt);
          if (moveActor(e, dx / dist * step, dz / dist * step) < step * 0.15) {
            e.moving = false; e.waitT = 0.45 + Math.random();
          }
          e.facing = lerpAngle(e.facing, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
        } else {
          e.moving = false;
          e.waitT = 1.6 + Math.random() * 2.8;
        }
      } else {
        e.waitT -= dt;
        if (e.waitT <= 0) {
          var a = Math.random() * Math.PI * 2;
          var r = 1.2 + Math.random() * 2.4;
          var s = W.findFree(e.homeX + Math.cos(a) * r, e.homeZ + Math.sin(a) * r, e.radius, blockers(e));
          e.tx = s.x; e.tz = s.z;
          e.moving = true;
        }
      }
      var egy = W.getGroundHeight ? W.getGroundHeight(e.x, e.z) : 0;
      e.actor.position.set(e.x, egy, e.z);
      e.actor.rotation.y = e.facing;
      A.pose(e.actor, e.moving ? 'walk' : 'idle', S.runTime + e.spawnIndex, 0, dt);
      if (e.aura) { e.aura.position.set(e.x, egy + 0.08, e.z); e.aura.rotation.z += dt * 0.6; }
    });
  }

  // ---------- Flow ----------
  function startRun() {
    AU.ensure(); AU.resume();
    dom.titleScreen.classList.remove('show');
    dom.resultScreen.classList.remove('show');
    dom.weaponPanel.classList.remove('show');
    meta.runs++; saveMeta();
    resetRun();
    S.mode = 'explore';
    dom.hud.style.display = '';
    dom.exploreHint.classList.add('show');
    AU.startMusic();
    showToast('FIND THE MASTERS. CHALLENGE. SURVIVE.', 'quote');
  }
  function toTitle() {
    S.mode = 'title';
    dom.hud.style.display = 'none';
    dom.resultScreen.classList.remove('show');
    dom.titleScreen.classList.add('show');
    dom.bestLine.textContent = 'BEST: ' + meta.best.defeated + ' masters  •  ' + meta.best.damage + ' dmg';
    AU.stopMusic();
  }
  function endRun() {
    if (S.mode === 'result') return;
    S.mode = 'result';
    dom.hud.style.display = 'none';
    dom.touchUI.classList.remove('show');
    dom.combatHud.classList.remove('show');
    dom.masterPlate.classList.remove('show');
    dom.weaponPanel.classList.remove('show');
    dom.vignette.classList.remove('show');
    dom.desperation.classList.remove('show');
    cover.forEach(item => { item.obj.visible = true; });
    AU.stopMusic();
    AU.play('fail');
    var rec = { defeated: S.defeated, damage: S.totalDamage, streak: S.bestStreak, time: Math.floor(S.runTime) };
    var improved = rec.defeated > meta.best.defeated;
    meta.best.defeated = Math.max(meta.best.defeated, rec.defeated);
    meta.best.damage = Math.max(meta.best.damage, rec.damage);
    meta.best.streak = Math.max(meta.best.streak, rec.streak);
    meta.best.time = Math.max(meta.best.time, rec.time);
    saveMeta();
    dom.resultTitle.textContent = improved ? 'NEW RECORD' : 'THE END OF THE ROAD';
    dom.resultStats.innerHTML =
      row('MASTERS DEFEATED', S.defeated) +
      row('WEAPONS COLLECTED', S.weaponsOwned.length) +
      row('TOTAL DAMAGE', S.totalDamage) +
      row('PERFECT DODGES', S.perfectDodges) +
      row('LONGEST DODGE STREAK', S.bestStreak) +
      row('SURVIVAL TIME', formatTime(S.runTime)) +
      '<div class="rbest">BEST: ' + meta.best.defeated + ' MASTERS  •  ' + meta.best.damage + ' DMG</div>' +
      '<div class="rhint">PRESS R OR TAP RETRY TO GO AGAIN</div>';
    dom.resultScreen.classList.add('show');
  }
  function row(k, v) { return '<div class="rrow"><span>' + k + '</span><b>' + v + '</b></div>'; }
  function formatTime(t) { var m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); }

  function openGallery() {
    for (var id of ['wood', ...S.weaponsOwned]) if (!meta.gallery.includes(id)) meta.gallery.push(id);
    $('collectionCount').textContent = meta.gallery.length + ' / ' + D.WEAPONS.length + ' collected';
    var list = D.WEAPONS.map(function (w) {
      var owned = meta.gallery.indexOf(w.id) >= 0;
      return '<div class="gitem ' + (owned ? 'owned' : '') + '"><span>' + weaponIcon(w) + '</span><div><b>' +
        (owned ? w.name : '???') + '</b><small>' + (owned ? w.ult : 'NOT YET FOUND') + '</small></div></div>';
    }).join('');

    saveMeta();
    dom.galleryList.innerHTML = list;
    dom.galleryPanel.classList.add('show');
  }

  // ---------- Main loop ----------
  function animate() {
    requestAnimationFrame(animate);
    var raw = Math.min(clock.getDelta(), 0.05);
    if (S.hitstop > 0) {
      S.hitstop -= raw;
      world.update(S.runTime, 0);
      updateCamera(raw, S.mode);
      renderer.render(scene, camera);
      return;
    }
    var scale = S.slowmo > 0 ? 0.34 : 1;
    var dt = raw * scale;
    if (S.mode === 'title' || S.mode === 'result') {
      S.runTime += raw;
      var a = S.runTime * 0.14;
      camPos.set(Math.cos(a) * 23, 13.5, Math.sin(a) * 23 + 6);
      camTarget.set(0, 2.2, 6);
      camera.position.copy(camPos); camera.lookAt(camTarget);
      A.pose(playerActor, 'idle', S.runTime, 0, raw);
      enemies.forEach(function (e) { A.pose(e.actor, 'idle', S.runTime + e.spawnIndex, 0, raw); });
      world.update(S.runTime, raw);
    } else {
      S.runTime += dt;
      if (S.mode === 'explore') updateExplore(dt);
      else if (S.mode === 'duel') updateDuel(dt);
      else if (S.mode === 'weapon') {
        A.pose(playerActor, 'victory', S.runTime, 0, dt);
        playerActor.position.copy(player.pos);
      }
      world.update(S.runTime, dt);
      updateCamera(raw, S.mode === 'duel' ? 'duel' : 'explore');
    }
    updateEffects(raw);
    renderer.render(scene, camera);
  }

  // ---------- Boot ----------
  function boot() {
    dom.bestLine = $('bestLine');
    initThree();
    ensurePlayerActor();
    bindInput();
    D.MASTERS.slice(0, 8).forEach(function (m, i) { spawnMaster(m, i); });
    dom.hud.style.display = 'none';
    dom.bestLine.textContent = 'BEST: ' + meta.best.defeated + ' masters  •  ' + meta.best.damage + ' dmg';
    dom.titleScreen.classList.add('show');
    animate();
  }

  global.OTM = { boot: boot, state: S, meta: meta, startDuel: startDuel, enemies: function () { return enemies; } };
})(window);

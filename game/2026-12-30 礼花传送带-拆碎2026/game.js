'use strict';
// 《礼花传送带：拆碎 2026》· V3.1 午夜跨年嘉年华 · 主循环、直接点 3D 立体排队车发车、2026 烦恼签选择与 2027 明信片战报

const SAVE_KEY = 'pf27.v3.save';
const params = new URLSearchParams(location.search);
const isPreview = params.has('preview') || params.has('level');

const audio = createAudio();
const sheet = $('sheet');
const feverBtn = $('feverBtn');
const feverFillEl = $('feverFill');
const feverTextEl = $('feverText');
const worryChipEl = $('worryChip');
const progFillEl = $('progFill');
const parBadgeEl = $('parBadge');
const levelNameEl = $('levelName');
const stageTagEl = $('stageTag');
const liveStarsEl = $('liveStars');
const toastEl = $('toast');
const milestoneEl = $('milestoneBanner');

let save = {
  level: 0,
  unlocked: 0,
  stars: [],
  totalSmashed: 0,
  totalMerges: 0,
  bestStreak: 0,
  worryId: 'overtime',
  worryPicked: false,
  fortuneIdx: Math.floor(Math.random() * FORTUNES_2027.length),
  mute: false
};

try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) Object.assign(save, JSON.parse(raw));
} catch (e) {}
if (params.get('mute') === '1') save.mute = true;

function persist() {
  if (isPreview) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}

let s = null;
let timer = 0;
let paused = false;
let toastTimer = 0;
let milestoneTimer = 0;
let showHandGuide = true;
let finishWait = 0;
let bgShellCd = 2.4;
let prevDockCount = 0;
let prevLiveStars = 3;
let nextQuarter = 1;
let firedMilestones = new Set();
let hoveredColor = -1;
let cachedExposed = null;

let elapsedMs = 0;
let activeSince = null;
function stopClock() {
  if (activeSince !== null) { elapsedMs += performance.now() - activeSince; activeSince = null; }
}
function startClock() {
  if (activeSince === null && !document.hidden && !paused && s && s.launches > 0 && s.state === 'play' && !finaleMode) {
    activeSince = performance.now();
  }
}
function elapsedSec() {
  return (elapsedMs + (activeSince === null ? 0 : performance.now() - activeSince)) / 1000;
}
function timeStr() {
  const sec = Math.floor(elapsedSec());
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}

function showToast(msg, dur = 1.75) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = dur;
}

function showMilestone(msg) {
  milestoneEl.textContent = msg;
  milestoneEl.classList.add('show');
  milestoneTimer = 1.7;
}

function fmt(n) { return String(n).padStart(2, '0'); }

function applyWorryStamp(worryId, withSlamSound = false) {
  const stamp = WORRY_STAMPS.find(w => w.id === worryId) || WORRY_STAMPS[0];
  if (withSlamSound) {
    save.worryId = stamp.id;
    save.worryPicked = true;
    save.chosen31 = true;
    persist();
  }
  setWorryPlaque(stamp);
  worryChipEl.textContent = '✧  ' + stamp.title;
  if (withSlamSound) {
    audio.play('gong');
    camShake = 7.5;
    triggerCrowdCheer(1.3, 4);
    showToast(s.launches ? '愿你 ' + stamp.sub : '点亮起的车，打掉外层同色方块', 2.5);
  }
}

function startLevel(idx) {
  const lv = Math.max(0, Math.min(LEVELS.length - 1, idx | 0));
  finaleMode = false;
  finaleTime = 0;
  root.classList.remove('cinema');
  $('skip').hidden = true;
  sheet.hidden = true;
  paused = false;

  s = createLevel(lv, 0);
  rebuildStageGeometry(s.cols, s.rows);
  resizeStage();

  projectiles = [];
  shards = [];
  shockRings = [];
  laserBeams = [];
  skyRockets = [];
  parkAnims = [];
  mergeAnims = [];
  crowdPopups = [];
  hongbaoBits = [];
  quipBubbles = [];
  bgShells = [];
  camShake = 0;
  camFovKick = 0;
  crowdCheerTimer = 0;
  timer = 0;
  finishWait = 0;
  bgShellCd = 2.0;
  prevDockCount = 0;
  prevLiveStars = 3;
  nextQuarter = 1;
  firedMilestones = new Set();
  hoveredColor = -1;
  highlightColor = -1;
  showHandGuide = (lv === 0);

  applyWorryStamp(save.worryId, false);
  stageTagEl.textContent = fmt(lv + 1) + '/' + fmt(LEVELS.length);
  levelNameEl.textContent = s.name.replace(/ 2026$/, '');
  resetCarnival();
  $('goal').hidden = false;
  $('goal').innerHTML = '<b>★★★</b>  ' + s.par3Sec + ' 秒内 · 零空跑 · 回库最多 ' + s.starDock3 + ' 辆 · 无救援';
  showToast(lv ? s.subtitle : '点亮起的车，打掉外层同色方块', 2.5);

  save.level = lv;
  persist();

  elapsedMs = 0;
  activeSince = null;
  startClock();
  audio.music('');
  syncHUD();
}

function updateLiveStarsUI() {
  if (!s) return;
  const sec = elapsedSec();
  const cur = computeLiveStars(s, sec);
  s.stars = cur;

  const spans = liveStarsEl.querySelectorAll('.st');
  spans.forEach((el, i) => el.classList.toggle('off', i >= cur));

  if (cur < prevLiveStars && s.state === 'play') {
    liveStarsEl.classList.remove('shake');
    void liveStarsEl.offsetWidth;
    liveStarsEl.classList.add('shake');
    audio.play('starDrop');
    if (s.rescues > 0) showToast('救援通关保底 1★ · 下局无救援冲三星！', 2.0);
    else if (sec > s.par3Sec) showToast('超出三星冲刺时限 · 当前预计 ' + cur + '★', 1.8);
    else if (s.wastedLaunches > 0) showToast('有花车空跑入库 · 当前预计 ' + cur + '★', 1.9);
    else showToast('下方泊位超过 ' + s.starDock3 + ' 格 · 当前预计 ' + cur + '★', 1.9);
  }
  prevLiveStars = cur;

  const remPar = Math.ceil(s.par3Sec - sec);
  if (cur === 3 && remPar > 0) {
    parBadgeEl.textContent = remPar + 's冲3★';
    parBadgeEl.classList.toggle('warn', remPar <= 6);
  } else {
    parBadgeEl.textContent = '轨道 ' + s.belt.length + '/' + s.beltMax;
    parBadgeEl.classList.remove('warn');
  }
}

function syncHUD() {
  if (!s) return;
  const clearedRatio = Math.round(((s.totalTiles - s.remainingTiles) / Math.max(1, s.totalTiles)) * 100);
  progFillEl.style.width = clearedRatio + '%';

  if (clearedRatio >= nextQuarter * 25 && nextQuarter <= 3 && s.state === 'play') {
    nextQuarter++;
    spawnBgShell(0.16, 0.20, 0.20, timer, FIRE_COLS[nextQuarter % FIRE_COLS.length], 1, nextQuarter * 11);
    spawnBgShell(0.84, 0.18, 0.20, timer + 0.14, FIRE_COLS[(nextQuarter + 2) % FIRE_COLS.length], 0, nextQuarter * 17);
    triggerCrowdCheer(1.4, 4);
    audio.play('hongbao');
  }

  feverFillEl.style.width = Math.round(s.fever) + '%';
  feverBtn.classList.toggle('ready', s.feverReady);
  feverTextEl.textContent = s.feverReady ? '龙王 READY' : '龙王 ' + Math.round(s.fever) + '%';

  cachedExposed = getExposedColors(s);
  highlightColor = hoveredColor >= 0 ? hoveredColor : -1;
  updateLiveStarsUI();
}

function handleLaunchFeedback(res) {
  if (!res) return;
  if (res.error === 'belt_full') {
    showToast('轨道已满 5 辆花车 · 稍等半秒！', 1.1);
    audio.play('hush');
    return;
  }
  if (res.error === 'entry_busy') {
    audio.play('hush');
    return;
  }
  if (!res.ok) return;
  startClock();
  $('goal').hidden = true;
  if (s.launches === 1) toastEl.classList.remove('show');
  if (res.cannon.wild) kingSalute(timer);
  showHandGuide = false;
  hoveredColor = -1;
  highlightColor = -1;
  audio.open();
  audio.music('play');
  if (res.from === 'fever') {
    audio.play('merge');
    camFovKick = -2.2;
    camShake = 7.5;
    spawnHongbaoRain(14);
    triggerCrowdCheer(1.8, 6);
    showToast('龙王出巡 · 全色通杀', 2.0);
  } else {
    audio.play('launch');
    const c = res.cannon;
    if (!c.wild && cachedExposed && !cachedExposed.colors.has(c.color) && !cachedExposed.hasStar) {
      showToast(COLORS[c.color].name + '块在里层 · 先发亮起的车', 2.0);
    }
  }
  syncHUD();
}

function updateGame(dt) {
  if (paused) return;

  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toastEl.classList.remove('show'); }
  if (milestoneTimer > 0) { milestoneTimer -= dt; if (milestoneTimer <= 0) milestoneEl.classList.remove('show'); }
  if (crowdCheerTimer > 0) crowdCheerTimer = Math.max(0, crowdCheerTimer - dt);
  if (plaqueSlamT < 1) plaqueSlamT = Math.min(1, plaqueSlamT + dt * 3.8);

  if (finaleMode) {
    const prev = finaleTime;
    finaleTime += dt;
    for(const beat of [0.42,1.42,2.42,3.42]) if(prev < beat && finaleTime >= beat) audio.play('bell');
    if (prev < 3.42 && finaleTime >= 3.42) audio.music('gala');
    for (const sh of bgShells) if (prev < sh.when && finaleTime >= sh.when && !sh.silent) audio.play('boom', sh.seed);
    updateHongbao(dt);
    audio.run(2);
    if (finaleTime >= 12.4) finishFinale();
    return;
  }

  timer += dt;
  audio.run(s.act);

  camShake = Math.max(0, camShake - dt * 28);
  camFovKick += (0 - camFovKick) * Math.min(1, dt * 14);
  if (Math.abs(camFovKick) < 0.01) camFovKick = 0;

  if (s.state === 'play') {
    bgShellCd -= dt;
    if (bgShellCd <= 0) {
      bgShellCd = s.act === 2 ? 2.4 : 3.6;
      spawnBgShell(
        Math.random() > 0.5 ? 0.12 : 0.88,
        0.15 + Math.random() * 0.14,
        0.15, timer,
        FIRE_COLS[Math.floor(Math.random() * FIRE_COLS.length)],
        Math.random() > 0.5 ? 1 : 0, Math.floor(timer * 10)
      );
    }
  }
  bgShells = bgShells.filter(f => timer - f.when < 2.45);

  // 1) 推进飞行炮弹与命中结算
  let hudNeedsSync = false;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.t += dt;
    if (p.t >= p.dur) {
      projectiles.splice(i, 1);
      const oldStreak = s.streak;
      const hitRes = resolveTileHit(s, p.target);
      for (const ct of hitRes.cleared) spawnTileExplosion(ct, s.cols, s.rows, hitRes.starTriggered);

      saluteStreak(oldStreak,s.streak,timer);
      if (hitRes.plaqueJustBroke) {
        brokenAt=timer;
        spawnPlaqueShatter();
        audio.play('gong');
        showMilestone('再见，' + activeWorry.title + '！');
        spawnBgShell(0.5, 0.15, 0.28, timer, '#ffd438', 1, 999);
      }

      if (hitRes.starTriggered) {
        audio.play('starBurst');
        camShake = 9.5; camFovKick = -2.0;
        showToast('黄金福袋连爆！漫天红包雨 ×' + hitRes.cleared.length, 1.6);
      } else if (hitRes.cleared.length) {
        audio.play('pop', s.streak);
        camShake = Math.max(camShake, 1.6);
        if (s.streak % 5 === 0) triggerCrowdCheer(0.85, 2);
      }

      for (const m of MILESTONES) {
        if (s.streak >= m.at && !firedMilestones.has(m.at)) {
          firedMilestones.add(m.at);
          showMilestone(m.text);
          spawnHongbaoRain(12);
          triggerCrowdCheer(1.6, 5);
          audio.play('milestone');
          spawnBgShell(0.5, 0.14, 0.24, timer, '#ffd438', 1, m.at);
        }
      }
      if (hitRes.retired && hitRes.retired.length) audio.play('retire');
      hudNeedsSync = true;
    }
  }

  // 2) 推进升空烟花火箭：飞到夜空最高点时真实炸开对应颜色的高空烟花！
  for (let i = skyRockets.length - 1; i >= 0; i--) {
    const rk = skyRockets[i];
    rk.t += dt;
    if (rk.t >= rk.dur) {
      skyRockets.splice(i, 1);
      spawnBgShell(rk.tx / W, rk.ty / H, rk.big ? 0.22 : 0.13, timer, rk.col, rk.big ? 1 : 0, rk.seed);
      audio.play('skyPop', rk.seed);
      if (rk.big) triggerCrowdCheer(1.2, 3);
    }
  }

  // 3) 推进传送带与自动射击
  if (s.state === 'play') {
    const events = stepBelt(s, dt, 0.172, false);
    for (const ev of events) {
      if (ev.type === 'fire') {
        spawnFireProjectile(ev.cannon, ev.target, s.cols, s.rows);
        audio.play('shot', s.shotsFired);
        hudNeedsSync = true;
      } else if (ev.type === 'empty_mid') {
        audio.play('retire');
        hudNeedsSync = true;
      } else if (ev.type === 'lap') {
        if (ev.action === 'empty') {
          audio.play('retire');
        } else if (ev.action === 'merge') {
          audio.play('merge');
          camShake = 8.5; camFovKick = -1.8;
          spawnHongbaoRain(15);
          triggerCrowdCheer(2.0, 6);
          const mergedSlots = (ev.merged && ev.merged.mergedSlots) || ev.mergedSlots || [0, 1, 2];
          spawnMergeAnim(mergedSlots, ev.slot, ev.color || 0);
          showMilestone('3 车旋转合体 · 黄金巨龙花车王！');
        } else if (ev.action === 'dock') {
          audio.play('dock');
          spawnParkAnim(ev.cannon, ev.slot);
          const cnt = s.dock.filter(Boolean).length;
          if (cnt >= 2 && prevDockCount < 2) {
            audio.play('warn');
            showToast('回库 2/3 · 再满一格就堵车，点车重发', 2.2);
          } else if (cnt === 1 && prevDockCount === 0) {
            showToast('余弹车已回库 · 点它可再次出发', 2.3);
          }
          prevDockCount = cnt;
        } else if (ev.action === 'jam') {
          stopClock();
          audio.music('pause');
          audio.play('jam');
          openModal('jam');
        }
        hudNeedsSync = true;
      }
    }
    updateLiveStarsUI();
  }

  // 4) 更新 3D 倒车入库、旋转合体与粒子物理
  for (let i = parkAnims.length - 1; i >= 0; i--) {
    parkAnims[i].t += dt;
    if (parkAnims[i].t >= parkAnims[i].dur) parkAnims.splice(i, 1);
  }
  for (let i = mergeAnims.length - 1; i >= 0; i--) {
    mergeAnims[i].t += dt;
    if (mergeAnims[i].t >= mergeAnims[i].dur) mergeAnims.splice(i, 1);
  }
  for (let i = crowdPopups.length - 1; i >= 0; i--) {
    crowdPopups[i].t += dt;
    if (crowdPopups[i].t >= crowdPopups[i].life) crowdPopups.splice(i, 1);
  }
  for (let i = shards.length - 1; i >= 0; i--) {
    const sh = shards[i];
    sh.t += dt;
    if (sh.t >= sh.life) { shards.splice(i, 1); continue; }
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.z += sh.vz * dt;
    sh.vy -= 22 * dt; sh.rx += sh.spin * dt; sh.ry += sh.spin * 0.7 * dt;
  }
  for (let i = shockRings.length - 1; i >= 0; i--) {
    shockRings[i].t += dt;
    if (shockRings[i].t >= shockRings[i].dur) shockRings.splice(i, 1);
  }
  for (let i = laserBeams.length - 1; i >= 0; i--) {
    laserBeams[i].t += dt;
    if (laserBeams[i].t >= laserBeams[i].dur) laserBeams.splice(i, 1);
  }
  for (let i = quipBubbles.length - 1; i >= 0; i--) {
    quipBubbles[i].t += dt;
    if (quipBubbles[i].t >= quipBubbles[i].life) quipBubbles.splice(i, 1);
  }
  updateHongbao(dt);

  if (hudNeedsSync) syncHUD();

  // 5) 过关庆祝（底下完整发光 2027 舞池已揭晓 + 全场 14 名小人狂欢跳起！）
  if (s.state === 'win' && projectiles.length === 0) {
    if (finishWait === 0) {
      stopClock();
      s.stars = computeLiveStars(s, elapsedSec());
      audio.music('end');
      audio.play('win');
      spawnHongbaoRain(20);
      triggerCrowdCheer(3.0, 8);
      for (let i = 0; i < 5; i++) {
        spawnBgShell(0.15 + i * 0.17, 0.16 + (i % 2) * 0.08, 0.24, timer + i * 0.15, FIRE_COLS[i], i % 2, i + 1);
      }
      save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, s.levelIdx + 1));
      save.stars[s.levelIdx] = Math.max(s.stars, save.stars[s.levelIdx] || 0);
      save.totalSmashed += s.totalTiles;
      save.totalMerges += s.merges;
      save.bestStreak = Math.max(save.bestStreak, s.bestStreak);
      persist();
    }
    finishWait += dt;
    if (finishWait >= 1.25) {
      if (s.levelIdx === LEVELS.length - 1) launchFinale();
      else openModal('win');
    }
  }
}

function updateHongbao(dt) {
  for (let i = hongbaoBits.length - 1; i >= 0; i--) {
    const h = hongbaoBits[i];
    h.t += dt;
    if (h.t >= h.life) { hongbaoBits.splice(i, 1); continue; }
    h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 120 * dt; h.rot += h.vrot * dt;
  }
}

function launchFinale() {
  paused = false;
  sheet.hidden = true;
  root.classList.add('cinema');
  $('skip').hidden = false;
  audio.music('pause');
  startFinaleShow();
}

function finishFinale() {
  finaleMode = true;
  finaleTime = 11.35;
  $('skip').hidden = true;
  renderScene(s,timer,cachedExposed,false);
  audio.music('pause');
  openModal('report');
}

// ===== 弹窗系统（开局选 2026 烦恼签 / 选关 / 真三星结算 / 堵车救援 / 2027 跨年明信片战报） =====
function openModal(kind) {
  stopClock();
  paused = true;
  audio.music('pause');
  sheet.dataset.view = kind;
  sheet.hidden = false;

  if (kind === 'picker') {
    sheet.innerHTML =
      '<article>' +
      '<div class="parade-head" aria-hidden="true"><i></i><b>拆碎<span>2026!</span></b></div>' +
      '<h1>把哪件烦恼留在 2026？</h1>' +
      '<p>选一张签，派花车把它炸成跨年烟花</p>' +
      '<div class="worry-grid">' +
      WORRY_STAMPS.map(w =>
        '<button class="worry-btn" data-worry="' + w.id + '">' +
        ticketIcon(w.id) + '<strong>' + w.title + '</strong>' +
        '<small>' + w.sub.slice(5) + '</small>' +
        '</button>'
      ).join('') +
      '</div>' +
      '<p style="font-size:11.5px;color:#824458;margin-top:4px">首车出发才计时 · 点击左下角可换签</p>' +
      '</article>';
    return;
  }

  if (kind === 'levels') {
    const totalSt = save.stars.reduce((a, b) => a + (b || 0), 0);
    sheet.innerHTML =
      '<article>' +
      '<h1>跨年派对 · 8 大巡礼</h1>' +
      '<p>已收集 <strong>' + totalSt + ' / 24 ★</strong> · 点击 3D 排队花车漂移发车！</p>' +
      '<div class="level-grid">' +
      LEVELS.map((lv, i) => {
        const st = save.stars[i] || 0;
        const locked = i > save.unlocked && !isPreview;
        return '<button class="lv-btn" data-lv="' + i + '" ' + (locked ? 'disabled' : '') + '>' +
          fmt(i + 1) + '<br><span class="lv-stars">' + (st ? '★'.repeat(st) + '☆'.repeat(3 - st) : '···') + '</span><b>' + lv.name + '</b></button>';
      }).join('') +
      '</div>' +
      '<button data-act="resume" class="main">返回</button>' +
      '</article>';
    return;
  }

  if (kind === 'report') {
    const smashed = Math.max(save.totalSmashed, s.totalTiles);
    const best = Math.max(save.bestStreak, s.bestStreak, 0);
    const merges = Math.max(save.totalMerges, s.merges);
    const totalSt = Math.max(s.stars || 3, save.stars.reduce((a, b) => a + (b || 0), 0));
    const fortune = FORTUNES_2027[save.fortuneIdx % FORTUNES_2027.length];
    const st = s.stars || 3;
    sheet.innerHTML =
      '<article class="report-card">' +
      '<h1>2027 跨年派对专属明信片</h1>' +
      '<div class="worry-stamp-badge">2026 已亲手轰碎：【' + activeWorry.title + '】</div>' +
      '<div class="stars-row">' + [0, 1, 2].map(i => '<span class="star-slot ' + (i < st ? 'lit' : '') + '">★</span>').join('') + '</div>' +
      '<div class="stat-grid">' +
      '<div class="stat-box"><b>' + smashed + '</b><span>变身烟花</span></div>' +
      '<div class="stat-box"><b>×' + best + '</b><span>最高连射</span></div>' +
      '<div class="stat-box"><b>' + totalSt + '/24★</b><span>派对星章</span></div>' +
      '</div>' +
      '<div class="fortune-slip"><small>2027 新年好运签 · 龙王合体 ' + merges + ' 次</small>' + fortune + '</div>' +
      '<p>祝你 ' + activeWorry.sub + ' · 用时 ' + timeStr() + '</p>' +
      '<button data-act="finale" class="accent">重看烟花秀</button>' +
      '<button data-act="fortune">换好运签</button><br>' +
      '<button data-act="levels">选关</button>' +
      '<button data-act="restartAll" class="main">再来一轮</button>' +
      '</article>';
    return;
  }

  if (kind === 'win') {
    const nextLv = LEVELS[s.levelIdx + 1];
    const st = s.stars || computeLiveStars(s, elapsedSec());
    const sec = Math.floor(elapsedSec());
    let reason = '';
    if (st === 3) reason = '完美拆解！' + sec + 's 零空跑 · 余弹最多占 ' + s.maxDockUsed + '/3';
    else if (s.rescues > 0) reason = '使用救援保底 1★ · 不堵车重打可拿满星！';
    else if (s.wastedLaunches > 0) reason = '有 ' + s.wastedLaunches + ' 次空跑入库 · 紧盯亮色外层可满星！';
    else if (s.maxDockUsed > s.starDock3) reason = '余弹最多占 ' + s.maxDockUsed + '/3（≤' + s.starDock3 + '格满星）';
    else reason = '用时 ' + sec + 's（' + s.par3Sec + 's 内冲刺即满三星！）';

    sheet.innerHTML =
      '<article>' +
      '<h1>' + s.name + ' · 舞池点亮！</h1>' +
      '<div class="stars-row">' + [0, 1, 2].map(i => '<span class="star-slot ' + (i < st ? 'lit' : '') + '">★</span>').join('') + '</div>' +
      '<div class="star-reason">' + reason + '</div>' +
      '<div class="stat-grid">' +
      '<div class="stat-box"><b>' + timeStr() + '</b><span>通关用时</span></div>' +
      '<div class="stat-box"><b>' + s.maxDockUsed + '/3</b><span>余弹占位</span></div>' +
      '<div class="stat-box"><b>×' + s.bestStreak + '</b><span>连射烟花</span></div>' +
      '</div>' +
      (nextLv ? '<p>下一关：<strong>' + fmt(nextLv.id) + ' · ' + nextLv.name + '</strong>（' + nextLv.tag + '）</p>' : '') +
      '<button data-act="levels">选关</button>' +
      '<button data-act="retry">重冲三星</button>' +
      '<button data-act="next" class="main">下一关 ›</button>' +
      '</article>';
    return;
  }

  if (kind === 'jam') {
    sheet.innerHTML =
      '<article>' +
      '<h1>3 格余弹泊位已满！</h1>' +
      '<p>跑完一圈还没打完子弹的发财车会回库停放，满 3 辆即堵车！优先点<strong>发光「打X」</strong>发财车剥开外层哦～</p>' +
      '<p>3 格停满同色车还会自动合体为<strong>黄金巨龙发财王</strong>！</p>' +
      '<button data-act="rescue" class="accent">紧急救援 · 合体清 2 位</button><br>' +
      '<button data-act="levels">选关</button>' +
      '<button data-act="retry" class="main">重新挑战</button>' +
      '</article>';
    return;
  }

  sheet.innerHTML =
    '<article>' +
    '<h1>跨年发财车派对</h1>' +
    '<p><strong>1. 真 3D 发财车排队：</strong>直接点下方 3 条车道里<strong>发光跳动的同色发财车</strong>漂移上轨，自动连射同色方块放满天烟花！<br>' +
    '<strong>2. 一圈余弹回库（上限 3 格）：</strong>跑完一圈还有余弹的发财车会自动回库停进中间 <strong>3 个余弹位</strong>，随时可再点发车；停满 3 格会堵车！<br>' +
    '<strong>3. 三星标准：</strong>在 <strong>' + s.par3Sec + 's</strong> 内零空跑、无救援且余弹最多占 <strong>≤' + s.starDock3 + ' 格</strong> 斩获 ★★★！</p>' +
    '<button data-act="picker">换 2026 烦恼签</button>' +
    '<button data-act="levels">选关</button><br>' +
    '<button data-act="retry">重玩本关</button>' +
    '<button data-act="resume" class="main">继续派对</button>' +
    '</article>';
}

// ===== 直接点击 & 悬停 3D 立体排队花车与 3D 停靠泊位！ =====
root.addEventListener('pointermove', e => {
  if (paused || finaleMode || !s || s.state !== 'play') return;
  if (e.target.closest('button')) { hoveredColor = -1; highlightColor = -1; return; }
  const hit = pickInteractiveAnchor(e.clientX, e.clientY);
  if (hit) {
    hoveredColor = hit.color;
    highlightColor = hit.color;
    root.style.cursor = 'pointer';
  } else {
    hoveredColor = -1;
    highlightColor = -1;
    root.style.cursor = 'default';
  }
});

root.addEventListener('pointerdown', e => {
  if (paused || finaleMode || !s || s.state !== 'play') return;
  if (e.target.closest('button')) return;
  const hit = pickInteractiveAnchor(e.clientX, e.clientY);
  if (!hit) return;
  if (hit.kind === 'lane') handleLaunchFeedback(launchFromLane(s, hit.idx));
  else if (hit.kind === 'dock') handleLaunchFeedback(launchFromDock(s, hit.idx));
});

feverBtn.addEventListener('click', () => {
  if (paused || finaleMode) return;
  if (!s.feverReady) {
    showToast('连射蓄满后可召唤龙王', 1.5);
    audio.play('hush');
    return;
  }
  handleLaunchFeedback(launchFeverKing(s));
});

worryChipEl.addEventListener('click', () => {
  if (!finaleMode && s && s.state === 'play') openModal('picker');
});

$('pauseBtn').addEventListener('click', () => {
  if (!finaleMode && s && s.state === 'play' && !paused) openModal('pause');
});

function applyMuteUI() {
  audio.mute(save.mute);
  $('soundBtn').querySelector('use').setAttribute('href', save.mute ? '#muteIcon' : '#audioIcon');
}

$('soundBtn').addEventListener('click', () => {
  save.mute = !save.mute;
  applyMuteUI();
  audio.open();
  persist();
  audio.play('tick');
});

$('skip').addEventListener('click', () => { if (finaleMode) finishFinale(); });

sheet.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  audio.open();

  if (btn.dataset.worry) {
    paused = false;
    sheet.hidden = true;
    applyWorryStamp(btn.dataset.worry, true);
    startClock();
    audio.music('play');
    return;
  }

  const act = btn.dataset.act;
  if (btn.dataset.lv !== undefined) { startLevel(Number(btn.dataset.lv)); audio.play('launch'); return; }
  if(act==='resume' && finaleMode){openModal('report');return;}
  if (act === 'resume' && s.state==='win'){openModal('win');return;}
  if (act === 'resume') { paused = false; sheet.hidden = true; startClock(); audio.music('play'); audio.play('tick'); }
  else if (act === 'picker') { openModal('picker'); audio.play('tick'); }
  else if (act === 'retry') { startLevel(s.levelIdx); audio.play('launch'); }
  else if (act === 'next') { startLevel((s.levelIdx + 1) % LEVELS.length); audio.play('launch'); }
  else if (act === 'restartAll') { startLevel(0); audio.play('launch'); }
  else if (act === 'levels') { openModal('levels'); audio.play('tick'); }
  else if (act === 'rescue') {
    rescueJam(s); paused = false; sheet.hidden = true; startClock(); audio.music('play'); audio.play('merge');
    showToast('紧急救援成功！黄金巨龙花车王已就位 3D 泊位！', 2.0);
    syncHUD();
  } else if (act === 'finale') { launchFinale(); }
  else if (act === 'fortune') {
    save.fortuneIdx = (save.fortuneIdx + 1) % FORTUNES_2027.length;
    persist(); openModal('report'); audio.play('hongbao');
  }
});

addEventListener('resize', () => { resizeStage(); if (s) renderScene(s, timer, cachedExposed, showHandGuide); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopClock(); audio.sleep(true); }
  else { startClock(); audio.sleep(false); lastTs = performance.now(); }
});
addEventListener('keydown', e => {
  if (paused || finaleMode) { if (!paused && e.key === 'Escape' && finaleMode) finishFinale(); return; }
  if (e.key === '1') handleLaunchFeedback(launchFromLane(s, 0));
  else if (e.key === '2') handleLaunchFeedback(launchFromLane(s, 1));
  else if (e.key === '3') handleLaunchFeedback(launchFromLane(s, 2));
  else if (e.key === ' ') handleLaunchFeedback(launchFeverKing(s));
  else if (e.key === 'Escape') openModal('pause');
});

// ===== 启动 & URL 预览直达 =====
applyMuteUI();
const initLv = params.has('level') ? Math.max(0, Math.min(LEVELS.length - 1, Number(params.get('level')) - 1)) : save.level;
startLevel(initLv);

const preview = params.get('preview');
if (preview === 'picker') {
  openModal('picker');
} else if (preview === 'revealed') {
  // 预览拆开一半露出底下发光 2027 舞池 + 烦恼签刚炸碎后的派对热潮画面！
  for (const t of s.tiles) {
    if (t.x >= 3 && t.x <= 9 && t.y >= 3 && t.y <= 9) { t.alive = false; s.remainingTiles--; }
  }
  s.plaqueBroken = true;
  triggerCrowdCheer(99, 6);
  spawnBgShell(0.24, 0.16, 0.20, timer, '#ffd238', 1, 1);
  spawnBgShell(0.76, 0.15, 0.20, timer, '#ff385c', 0, 2);
  syncHUD();
} else if (preview === 'dockdemo') {
  // 预览发财车跑完一圈回库停在 3 格余弹泊位的清晰状态
  s.dock[0] = { id: 901, color: 1, ammo: 5, maxAmmo: 10, wild: false };
  s.dock[1] = { id: 902, color: 0, ammo: 4, maxAmmo: 10, wild: false };
  s.maxDockUsed = 2;
  syncHUD();
} else if (preview === 'win2') {
  elapsedMs = 36000; s.bestStreak = 38; s.maxDockUsed = 2; s.stars = 2; openModal('win');
} else if (preview === 'finale') {
  startLevel(7); launchFinale(); finaleTime = 6.4;
} else if (preview === 'report') {
  startLevel(7); elapsedMs = 28000;
  save.totalSmashed = Math.max(save.totalSmashed, 1253);
  save.bestStreak = Math.max(save.bestStreak, 94);
  save.totalMerges = Math.max(save.totalMerges, 4);
  save.stars = [3, 3, 2, 3, 3, 3, 3, 3];
  s.stars = 3;
  startFinaleShow(); finaleTime = 11.35;
  openModal('report');
} else if (!isPreview && (!save.worryPicked || !save.chosen31)) {
  // 首次进游戏弹出 2 秒选 2026 烦恼签！
  openModal('picker');
}

let lastTs = performance.now();
function loop(now) {
  const dt = Math.max(0, Math.min(finaleMode ? 0.25 : 0.05, (now - lastTs) / 1000));
  lastTs = now;
  if (!document.hidden && !paused) {
    updateGame(dt);
    renderScene(s, timer, cachedExposed, showHandGuide);
  }
  requestAnimationFrame(loop);
}

renderScene(s, timer, cachedExposed, showHandGuide);
requestAnimationFrame(loop);


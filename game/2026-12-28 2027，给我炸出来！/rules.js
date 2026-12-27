// 2027 跨年水晶雪球 V4 · 纯规则与水晶球内物理引擎（无 DOM 依赖，可独立 Node 测试）
(function (global) {
  'use strict';

  const cfg = global.NY_CONFIG;
  const G = cfg.GLOBE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hypot = Math.hypot;

  function radiusOf(year) {
    const l = cfg.LEVEL_BY_YEAR[year];
    return l ? l.radius : 0.255;
  }

  // 同年球的合成吸附距离也计入落点预测。
  function contactDistance(r, year, other) {
    return r + other.r + (year === other.year ? 0.018 : 0);
  }

  function scoreOf(year) {
    const l = cfg.LEVEL_BY_YEAR[year];
    return l ? l.score : 10;
  }

  function createRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class GameRules {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.rng = createRng(20271231);
      this.cityIdx = 0;
      this.balls = [];
      this.nextId = 1;
      this.reset(0, false);
    }

    get city() {
      return cfg.CITIES[this.cityIdx];
    }

    reset(cityIdx, keepRng) {
      if (typeof cityIdx === 'number') {
        this.cityIdx = clamp(Math.floor(cityIdx), 0, cfg.CITIES.length - 1);
      }
      if (!keepRng) {
        this.rng = createRng(202700 + this.cityIdx * 7919 + Math.floor(Math.random() * 9999));
      }
      this.balls = [];
      this.score = 0;
      this.combo = 0;
      this.chainTimer = 0;
      this.feverTimer = 0;
      this.danger = 0;
      this.grace = 0.8;
      this.cool = 0;
      this.highest = 2021;
      this.charge = G.fuseFull; // 开局满充！
      this.shakeLeft = G.maxShake;
      this.aimX = 0;
      this.readyYear = 2019;
      this.soonYear = 2021;
      this.drops = 0;
      this.merges = 0;
      this.launches = 0;
      this.fuseUses = 0;
      this.encore = [];
      this.state = 'play'; // play | finale | over
      this.won = false;
      this.finaleTime = 0;
      this.finaleDuration = 11.4; // 含 2.34s 3-2-1 倒数 + 9s 孔明灯与烟花大秀（随时可点跳过）
      this.activeFuse = null;   // { a, b, blast, t, dur }
      this.activeLaunch = null; // { a, targets, kind, t, dur, startX, startY, targetX, targetY }
      this.tilt = 0;            // 当前物理倾角（弧度）
      this.tiltTarget = 0;
      this.shakeEnergy = 0;     // 摇晃视觉衰减强度
      this.shakeCooldown = 0;
      this.shakeTimer = 0;
      this.stageCue = 0;
      this.litLevel = 0;        // 0..1 连续点亮进度（小镇窗灯）
      this.overReason = '';

      // 初始开局球阵（保证一进来就有 1 颗可发射 2021、有可立即合并的同年球对、构图饱满！）
      const setups = [
        // 悉尼：底部有 2019/2019 可快速合成，右侧直接放一颗金色微冠 2021 可立刻体验上划放烟花！
        [
          [-1.08, 0.56, 2019], [-0.42, 0.34, 2018], [0.18, 0.30, 2017],
          [0.78, 0.38, 2019], [1.28, 0.78, 2021], [-0.14, 0.90, 2020]
        ],
        // 上海
        [
          [-1.04, 0.52, 2020], [-0.36, 0.34, 2018], [0.26, 0.34, 2018],
          [0.95, 0.50, 2021], [0.02, 0.92, 2022], [-0.66, 1.02, 2019]
        ],
        // 巴黎
        [
          [-1.02, 0.55, 2021], [-0.40, 0.35, 2018], [0.22, 0.34, 2019],
          [0.86, 0.48, 2020], [-0.08, 0.94, 2022], [0.56, 1.06, 2018]
        ],
        // 东京
        [
          [-1.06, 0.55, 2019], [-0.45, 0.36, 2020], [0.22, 0.32, 2017],
          [0.86, 0.46, 2021], [1.26, 0.92, 2022], [-0.20, 0.96, 2019]
        ]
      ];
      const preset = setups[this.cityIdx];
      for (const [x, dy, year] of preset) {
        this.spawnBall(x, G.cy - G.innerR + dy + 0.14, year, 0, 0);
      }
      this.aimX = -0.75;
      this.readyYear = [2019, 2020, 2019, 2020][this.cityIdx];
      this.soonYear = [2021, 2019, 2021, 2021][this.cityIdx];
      this.recalcLitLevel();
    }

    drawNextYear() {
      const r = this.rng();
      const base = this.feverTimer > 0 ? 2018 : 2017;
      let y = base + Math.floor(r * 5);
      // 略微保底控制，不会一直卡在 2017，也保持策略性
      if (this.rng() < 0.14) y = Math.min(2022, y + 1);
      return clamp(y, 2017, 2022);
    }

    spawnBall(x, y, year, vx, vy, dropping = false) {
      const r = radiusOf(year);
      const b = {
        id: this.nextId++,
        x: x,
        y: y,
        z: dropping ? 0 : (this.rng() - 0.5) * 0.04,
        entering: dropping, // 还在穿过敞口，不能被上半球壳推向中央
        falling: dropping,  // 尚未首次碰撞，沿瞄准线自由落下
        vx: vx || 0,
        vy: vy || 0,
        r: r,
        year: year,
        age: 0,
        squash: 0,       // 0 = 正常, >0 竖压扁, <0 横压扁
        squashVel: 0,
        highlight: 0,
        bornPop: 1.0,    // 刚生成/合成的弹出动画
        justMerged: false
      };
      this.balls.push(b);
      this.constrainToBowl(b, false);
      return b;
    }

    recalcLitLevel() {
      // 小屋点亮比例随最高年份和放烟花次数平滑递增
      const yearProg = clamp((this.highest - 2019) / 8, 0, 1);
      const fireProg = clamp(this.launches / 5, 0, 0.35);
      this.litLevel = clamp(Math.max(yearProg, 0.18 + fireProg + this.merges * 0.03), 0.18, 1);
    }

    maxAimX(year) {
      const r = radiusOf(year);
      const yDiff = G.topOpenY - G.cy;
      const bowlHalfW = Math.sqrt(Math.max(0.4, G.innerR * G.innerR - yDiff * yDiff));
      return Math.max(0.45, Math.min(1.42, bowlHalfW - r * 0.65));
    }

    setAimX(x) {
      const m = this.maxAimX(this.readyYear);
      this.aimX = clamp(x, -m, m);
    }

    // 计算当前落点预览（垂直落下第一个碰到的位置和是否匹配同年球）
    predictDrop() {
      const r = radiusOf(this.readyYear);
      const x = this.aimX;
      // 圆碗底最高 Y
      const dxC = x - G.cx;
      const maxD = Math.max(0.1, G.innerR - r);
      let landY = G.cy - Math.sqrt(Math.max(0, maxD * maxD - dxC * dxC));
      if (Math.abs(dxC) >= maxD) landY = G.cy;
      let match = null;
      for (const b of this.balls) {
        if (this.activeLaunch && this.activeLaunch.a === b) continue;
        const dx = x - b.x;
        const dr = contactDistance(r, this.readyYear, b);
        if (Math.abs(dx) >= dr) continue;
        const hitY = b.y + Math.sqrt(dr * dr - dx * dx);
        if (hitY > landY) {
          landY = hitY;
          match = b;
        }
      }
      return {
        x: x,
        y: landY,
        r: r,
        match: match && match.year === this.readyYear ? match : null,
        hitBall: match
      };
    }

    canDrop() {
      return this.state === 'play' && this.cool <= 0 && !this.activeFuse && !this.activeLaunch && this.shakeTimer <= 0;
    }

    dropBall(x) {
      if (typeof x === 'number') this.setAimX(x);
      if (!this.canDrop()) return null;
      const b = this.spawnBall(this.aimX, G.dropY, this.readyYear, 0, -1.6, true);
      this.drops++;
      this.cool = 0.34;
      this.readyYear = this.soonYear;
      this.soonYear = this.drawNextYear();
      this.setAimX(this.aimX);
      if (this.cb.onDrop) this.cb.onDrop(b);
      return b;
    }

    // —— 烟花系统（2021–2026 可发射）——
    canLaunchBall(b) {
      return !!b && b.year >= 2021 && b.year <= 2026 && this.balls.includes(b) && this.shakeTimer <= 0 && !this.activeLaunch && !this.activeFuse;
    }

    getLaunchPlan(a) {
      if (!a) return [];
      const rest = this.balls.filter(b => b !== a);
      let targets = [];
      if (a.year === 2021) {
        // 樱花雨：炸开周围半径内的低阶球 (<= 2020)
        targets = rest.filter(b => b.year <= 2020 && hypot(b.x - a.x, b.y - a.y) < 1.75 + b.r);
      } else if (a.year === 2022) {
        // 心心相吸：吸合距离最近的一对同年球
        let best = Infinity;
        for (let i = 0; i < rest.length; i++) {
          for (let j = i + 1; j < rest.length; j++) {
            const b = rest[i], c = rest[j];
            if (b.year === c.year) {
              const d = hypot(b.x - a.x, b.y - a.y) + hypot(c.x - a.x, c.y - a.y);
              if (d < best) { best = d; targets = [b, c]; }
            }
          }
        }
      } else if (a.year === 2023) {
        // 蝶舞：升级最高 2 颗非 2026/2027 球
        targets = rest.filter(b => b.year < 2026)
          .sort((b, c) => c.year - b.year || hypot(b.x - a.x, b.y - a.y) - hypot(c.x - a.x, c.y - a.y))
          .slice(0, 2);
      } else if (a.year === 2024) {
        // 火凤凰：清空同竖列低阶球
        targets = rest.filter(b => b.year <= 2023 && Math.abs(b.x - a.x) <= 0.62 + b.r);
      } else if (a.year === 2025) {
        // 金龙巡游：沿正弦波浪扫清沿途低阶球
        targets = rest.filter(b => {
          if (b.year > 2023) return false;
          const waveY = a.y + 0.42 * Math.sin((b.x - a.x) * 2.2);
          return Math.abs(b.y - waveY) <= 0.85 + b.r;
        });
      } else if (a.year === 2026) {
        // 银河瀑布：净化全部 <= 2024 低阶球
        targets = rest.filter(b => b.year <= 2024);
      }
      return targets;
    }

    // 优先清掉超线球和低阶堆积，保留接近跨年的稀有球。
    rescueBall() {
      let best = null, score = -Infinity;
      for (const a of this.balls) {
        if (a.year > 2023 || !this.canLaunchBall(a)) continue;
        const hits = this.getLaunchPlan(a);
        const high = b => b.y + b.r > G.topOpenY - .28;
        let value = (high(a) ? 8 : 0) + a.y * .22 - (a.year - 2021) * .75;
        if (a.year === 2021) value += hits.reduce((v,b) => v + (high(b) ? 6 : 1), 0);
        if (a.year === 2022 && hits.length) value += 1.6 + (hits.some(high) ? 4 : 0);
        if (a.year === 2023 && hits.length) value += 1.2;
        if (value > score) { best = a; score = value; }
      }
      return best;
    }

    describeLaunch(a) {
      if (!a) return '';
      const sh = cfg.SHELLS[a.year - 2021];
      const n = this.getLaunchPlan(a).length;
      if (!sh) return '';
      if (!n) return sh.name + ' · 仅发射本球';
      if (a.year === 2022) return `${sh.name} · ${n ? '吸合 1 对同年球' : '暂无同年球'}`;
      if (a.year === 2023) return `${sh.name} · 升级 ${n} 颗`;
      return `${sh.name} · ${sh.short} ${n} 颗`;
    }

    launchBall(a) {
      if (this.state !== 'play' || !this.canLaunchBall(a)) return false;
      const targets = this.getLaunchPlan(a);
      const kind = a.year - 2021;
      const tx = clamp(a.x * 0.72 + (kind % 2 === 0 ? -0.3 : 0.3), -2.4, 2.4);
      const ty = 5.45 + (kind % 3) * 0.38;
      this.activeLaunch = {
        a: a,
        year: a.year,
        kind: kind,
        targets: targets,
        t: 0,
        dur: 0.62,
        startX: a.x,
        startY: a.y,
        targetX: tx,
        targetY: ty
      };
      if (this.cb.onLaunch) this.cb.onLaunch(this.activeLaunch);
      return true;
    }

    detonateLaunch() {
      const L = this.activeLaunch;
      if (!L) return;
      this.activeLaunch = null;
      this.launches++;
      this.encore.push(L.year);
      this.danger = 0;
      this.grace = 1.25;
      const sh = cfg.SHELLS[L.kind];
      const idx = this.balls.indexOf(L.a);
      if (idx >= 0) this.balls.splice(idx, 1);

      const validTargets = L.targets.filter(t => this.balls.includes(t));
      const gain = Math.round((90 + L.kind * 65 + 35 * validTargets.length) * (this.city.scoreMult || 1));
      this.score += gain;

      if (L.kind === 1 && validTargets.length >= 2) {
        // 心心相吸：直接合体一对
        const b1 = validTargets[0], b2 = validTargets[1];
        this.mergePair(b1, b2, true);
      } else if (L.kind === 2) {
        // 蝶舞：升级 2 颗
        for (const t of validTargets) {
          t.year = Math.min(2026, t.year + 1);
          t.r = radiusOf(t.year);
          t.falling = false;
          t.vy = 1.9;
          t.bornPop = 1.0;
          this.constrainToBowl(t, false);
          if (t.year > this.highest) {
            this.highest = t.year;
            this.stageCue = 1.6;
          }
          if (this.cb.onPopSpark) this.cb.onPopSpark(t.x, t.y, cfg.LEVEL_BY_YEAR[t.year].color, 18);
        }
      } else {
        // 清除目标球
        for (const t of validTargets) {
          const i = this.balls.indexOf(t);
          if (i >= 0) this.balls.splice(i, 1);
          if (this.cb.onPopSpark) this.cb.onPopSpark(t.x, t.y, cfg.LEVEL_BY_YEAR[t.year].color, 16);
        }
      }

      this.recalcLitLevel();
      if (this.cb.onDetonate) {
        this.cb.onDetonate({
          kind: L.kind,
          year: L.year,
          shell: sh,
          x: L.targetX,
          y: L.targetY,
          gain: gain,
          affected: validTargets.length
        });
      }
    }

    // —— 金丝引线 ——
    pairable(a) {
      if (!a || !this.balls.includes(a)) return false;
      return this.balls.some(b => b !== a && b.year === a.year);
    }

    hasAnyPairable() {
      for (let i = 0; i < this.balls.length; i++) {
        for (let j = i + 1; j < this.balls.length; j++) {
          if (this.balls[i].year === this.balls[j].year) return true;
        }
      }
      return false;
    }

    getFuseDebris(a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy || 1e-6;
      return this.balls.filter(q => {
        if (q === a || q === b) return false;
        if (q.year >= a.year || q.year > 2021) return false;
        const t = clamp(((q.x - a.x) * dx + (q.y - a.y) * dy) / lenSq, 0, 1);
        const px = a.x + t * dx, py = a.y + t * dy;
        return hypot(q.x - px, q.y - py) <= q.r + 0.08;
      });
    }

    triggerFuse(a, b) {
      if (this.state !== 'play' || this.charge < G.fuseFull || !a || !b || a === b || a.year !== b.year) return false;
      if (this.activeFuse || this.activeLaunch) return false;
      if (!this.balls.includes(a) || !this.balls.includes(b) || this.shakeTimer > 0) return false;
      const blast = this.getFuseDebris(a, b);
      this.activeFuse = {
        a: a,
        b: b,
        blast: blast,
        blasted: new Set(),
        t: 0,
        dur: 0.44
      };
      this.charge = 0;
      this.fuseUses++;
      if (this.cb.onFuseStart) this.cb.onFuseStart(this.activeFuse);
      return true;
    }

    finishFuse() {
      const F = this.activeFuse;
      if (!F) return;
      this.activeFuse = null;
      let cleared = 0;
      for (const q of F.blast) {
        const i = this.balls.indexOf(q);
        if (i >= 0) {
          this.balls.splice(i, 1);
          cleared++;
          if (this.cb.onPopSpark) this.cb.onPopSpark(q.x, q.y, cfg.LEVEL_BY_YEAR[q.year].color, 18);
        }
      }
      if (cleared) this.score += cleared * 35;
      this.grace = Math.max(this.grace, 0.8);
      if (this.cb.onFuseEnd) this.cb.onFuseEnd(F, cleared);
      this.mergePair(F.a, F.b, true);
    }

    // —— 真实 3D 摇雪球 ——
    triggerShake(dir) {
      if (this.state !== 'play' || this.shakeLeft <= 0 || this.activeFuse || this.activeLaunch) return false;
      if (this.shakeCooldown > 0) return false;
      const sign = dir < 0 ? -1 : 1;
      this.shakeLeft--;
      this.shakeTimer = 1.15;
      this.shakeCooldown = 1.3;
      this.shakeEnergy = 1.0;
      this.tiltTarget = 0.24 * sign;
      this.grace = Math.max(this.grace, 1.4);
      for (const b of this.balls) {
        b.falling = false;
        b.vy += 2.3 + this.rng() * 1.4;
        b.vx += sign * (1.2 + this.rng() * 1.0) + (this.rng() - 0.5) * 0.9;
        b.squash = -0.18;
      }
      if (this.cb.onShake) this.cb.onShake(sign);
      return true;
    }

    // 摇晃期间用户左右摆动加强摇感
    setShakeTilt(normX) {
      if (this.shakeTimer <= 0) return;
      this.tiltTarget = clamp(normX, -1, 1) * 0.26;
      this.shakeEnergy = Math.min(1.0, this.shakeEnergy + 0.08);
    }

    mergePair(a, b, wired) {
      if (!this.balls.includes(a) || !this.balls.includes(b)) return null;
      const year = Math.min(2027, a.year + 1);
      const mx = wired ? b.x : (a.x + b.x) / 2;
      const my = wired ? b.y : (a.y + b.y) / 2;
      this.balls.splice(this.balls.indexOf(b), 1);
      this.balls.splice(this.balls.indexOf(a), 1);

      this.merges++;
      this.combo = this.chainTimer > 0 ? this.combo + 1 : 1;
      this.chainTimer = 1.75;
      if (!wired && this.charge < G.fuseFull) {
        this.charge++;
        if (this.charge === G.fuseFull && this.cb.onFuseFull) this.cb.onFuseFull();
      }
      if (this.combo === (this.city.shakeBonusCombo || 4) && this.shakeLeft < G.maxShake) {
        this.shakeLeft++;
        if (this.cb.onShakeRefill) this.cb.onShakeRefill();
      }
      if (this.combo === 3 && this.feverTimer <= 0) {
        this.feverTimer = 6.5;
        if (this.cb.onFever) this.cb.onFever();
      }
      const mult = this.feverTimer > 0 ? 2 : 1;
      const pts = scoreOf(year) * mult;
      this.score += pts;

      const isNewHigh = year > this.highest;
      if (isNewHigh) {
        this.highest = year;
        this.stageCue = 1.8;
      }

      if (year === 2027) {
        this.score += 2027;
        this.state = 'finale';
        this.won = true;
        this.finaleTime = 0;
        this.danger = 0;
        this.tiltTarget = 0;
        this.tilt = 0;
        this.recalcLitLevel();
        if (this.cb.onNewYear) this.cb.onNewYear({ x: mx, y: my, score: this.score, encore: this.encore.slice() });
        return null;
      }

      const nb = this.spawnBall(mx, my, year, (this.rng() - 0.5) * 0.25, 1.35);
      nb.squash = 0.26;
      nb.bornPop = 1.0;
      nb.justMerged = true;
      this.recalcLitLevel();
      if (this.cb.onMerge) {
        this.cb.onMerge({
          ball: nb,
          x: mx,
          y: my,
          year: year,
          combo: this.combo,
          pts: pts,
          isNewHigh: isNewHigh,
          fever: this.feverTimer > 0
        });
      }
      return nb;
    }

    constrainToBowl(b, bounce) {
      const dx = b.x - G.cx;
      const dy = b.y - G.cy;
      const maxD = Math.max(0.05, G.innerR - b.r);
      const dist = hypot(dx, dy);

      // 球口与圆碗相接处保留垂直通道。堆顶发生碰撞时也不能穿过侧沿。
      if (b.entering) {
        if (dy > 0 && dist > maxD) {
          const limit = this.maxAimX(b.year);
          if (Math.abs(dx) > limit) {
            b.x = G.cx + Math.sign(dx) * limit;
            if (b.vx * dx > 0) b.vx = 0;
          }
          return;
        }
        b.entering = false;
      }
      if (dist <= maxD) return;
      // 首次触底按竖直射线与下半球的交点放置，避免大步长带来的横向跳动。
      if (b.falling && dy < 0 && Math.abs(dx) < maxD) {
        b.y = G.cy - Math.sqrt(maxD * maxD - dx * dx);
      } else {
        b.x = G.cx + dx * maxD / dist;
        b.y = G.cy + dy * maxD / dist;
      }
      b.falling = false;
      const nx = (b.x - G.cx) / maxD;
      const ny = (b.y - G.cy) / maxD;
      const vn = b.vx * nx + b.vy * ny;
      if (vn <= 0) return;
      const rest = bounce ? 0.24 : 0.0;
      b.vx -= (1 + rest) * vn * nx;
      b.vy -= (1 + rest) * vn * ny;
      if (ny < -0.4 && Math.abs(this.tilt) < 0.02) b.vx *= 0.90;
      if (bounce && vn > 1.2) {
        b.squash = Math.max(b.squash, clamp(vn * 0.045, 0.05, 0.22));
        if (this.cb.onClink) this.cb.onClink(b.year - 2017, clamp(vn / 5.5, 0.1, 1.0));
      }
    }

    stepPhysics(dt) {
      const grav = 10.6;
      const gx = Math.sin(this.tilt) * grav * 1.15;
      const gy = -Math.cos(this.tilt) * grav;

      for (const b of this.balls) {
        b.age += dt;
        // 巴黎只在落地后聚拢。按秒施力，避免随帧率和碰撞迭代次数放大。
        if (!b.falling) {
          const pull = this.city.centerPull && Math.abs(this.tilt) < 0.02 ? 4.8 * b.x : 0;
          b.vx += (gx - pull) * dt;
        }
        b.vy += gy * dt;
        b.vx *= 0.992;
        b.vy *= 0.996;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // 压扁回弹弹簧
        const springK = 180;
        const damp = 14;
        b.squashVel += (-springK * b.squash - damp * b.squashVel) * dt;
        b.squash += b.squashVel * dt;
        if (Math.abs(b.squash) < 0.001 && Math.abs(b.squashVel) < 0.01) {
          b.squash = 0; b.squashVel = 0;
        }
        if (b.bornPop > 0) b.bornPop = Math.max(0, b.bornPop - dt * 4.5);
      }

      const mergeQueue = [];
      for (let iter = 0; iter < 5; iter++) {
        for (let i = 0; i < this.balls.length; i++) {
          const a = this.balls[i];
          this.constrainToBowl(a, iter === 0);
          for (let j = i + 1; j < this.balls.length; j++) {
            const b = this.balls[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let dist = hypot(dx, dy);
            const minD = a.r + b.r;
            if (dist === 0) { dx = 0.001; dist = 0.001; }
            if (dist >= contactDistance(a.r, a.year, b)) continue;
            a.falling = b.falling = false;

            if (iter === 0 && a.year === b.year && a.year < 2027 && !this.activeLaunch && !this.activeFuse) {
              mergeQueue.push([a, b]);
              continue;
            }
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minD - dist;
            const ma = a.r * a.r;
            const mb = b.r * b.r;
            const wa = mb / (ma + mb);
            const wb = ma / (ma + mb);
            a.x -= nx * overlap * wa;
            a.y -= ny * overlap * wa;
            b.x += nx * overlap * wb;
            b.y += ny * overlap * wb;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const e = 0.22;
              const jImp = -(1 + e) * vn;
              a.vx -= jImp * nx * wa;
              a.vy -= jImp * ny * wa;
              b.vx += jImp * nx * wb;
              b.vy += jImp * ny * wb;
              if (iter === 0 && -vn > 1.35) {
                const sq = clamp(-vn * 0.036, 0.04, 0.16);
                a.squash = Math.max(a.squash, sq);
                b.squash = Math.max(b.squash, sq);
                if (this.cb.onClink) this.cb.onClink(Math.min(a.year, b.year) - 2017, clamp(-vn / 5.5, 0.1, 1.0));
              }
            }
          }
        }
      }

      if (mergeQueue.length > 0) {
        const [ma, mb] = mergeQueue[0];
        this.mergePair(ma, mb, false);
      }
    }

    update(dt) {
      if (this.state === 'finale') {
        this.finaleTime += dt;
        this.shakeEnergy = Math.max(0, this.shakeEnergy - dt * 1.4);
        if (this.finaleTime >= this.finaleDuration) {
          this.finishShow();
        }
        return;
      }
      if (this.state !== 'play') return;

      // 烟花升空过程
      if (this.activeLaunch) {
        this.activeLaunch.t += dt;
        if (this.activeLaunch.t >= this.activeLaunch.dur) {
          this.detonateLaunch();
        }
        return;
      }

      // 金丝引线点火过程
      if (this.activeFuse) {
        const F = this.activeFuse;
        const oldK = F.t / F.dur;
        F.t += dt;
        const newK = Math.min(1, F.t / F.dur);
        const dx = F.b.x - F.a.x, dy = F.b.y - F.a.y;
        const lenSq = dx * dx + dy * dy || 1e-6;
        for (const q of F.blast) {
          const k = clamp(((q.x - F.a.x) * dx + (q.y - F.a.y) * dy) / lenSq, 0.08, 0.92);
          if (oldK < k && newK >= k && !F.blasted.has(q)) {
            F.blasted.add(q);
            if (this.cb.onPopSpark) this.cb.onPopSpark(q.x, q.y, cfg.LEVEL_BY_YEAR[q.year].color, 14);
          }
        }
        if (newK >= 1) this.finishFuse();
        return;
      }

      this.cool = Math.max(0, this.cool - dt);
      this.chainTimer = Math.max(0, this.chainTimer - dt);
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      this.grace = Math.max(0, this.grace - dt);
      this.stageCue = Math.max(0, this.stageCue - dt);
      this.shakeCooldown = Math.max(0, this.shakeCooldown - dt);
      if (this.chainTimer <= 0) this.combo = 0;

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        // 自动柔和正弦摇摆
        const wave = Math.sin((1.15 - this.shakeTimer) * 16.5) * (this.shakeTimer / 1.15);
        this.tiltTarget = wave * 0.24;
        if (this.shakeTimer <= 0) this.tiltTarget = 0;
      }
      this.tilt += (this.tiltTarget - this.tilt) * (1 - Math.exp(-11 * dt));
      if (Math.abs(this.tilt) < 0.002 && this.tiltTarget === 0) this.tilt = 0;
      this.shakeEnergy = Math.max(0, this.shakeEnergy - dt * 0.9);

      // 固定子步长物理
      const sub = 2;
      const sdt = dt / sub;
      for (let i = 0; i < sub; i++) {
        this.stepPhysics(sdt);
        if (this.state !== 'play') return;
      }

      // 危险线判定
      const overflowing = this.balls.some(b => b.age > 0.95 && b.y + b.r > G.topOpenY + 0.06 && Math.abs(b.vy) < 1.8);
      if (overflowing && this.grace <= 0 && this.shakeTimer <= 0) {
        this.danger += dt;
        if (this.danger >= G.dangerLimit) {
          this.state = 'over';
          this.won = false;
          this.overReason = 'overflow';
          if (this.cb.onGameOver) this.cb.onGameOver({ score: this.score, highest: this.highest });
        }
      } else {
        this.danger = Math.max(0, this.danger - dt * 2.2);
      }
    }

    finishShow() {
      if (this.state !== 'finale') return;
      this.state = 'over';
      this.won = true;
      if (this.cb.onShowEnd) this.cb.onShowEnd({ score: this.score, launches: this.launches, fuseUses: this.fuseUses, encore: this.encore.slice() });
    }
  }

  global.NY_RULES = {
    GameRules: GameRules,
    radiusOf: radiusOf,
    scoreOf: scoreOf
  };
})(window);

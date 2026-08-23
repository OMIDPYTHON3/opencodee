/* Nebula Strike — main game engine */
(function () {
  'use strict';

  // ---------- DOM ----------
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const screenStart = document.getElementById('screen-start');
  const screenGameOver = document.getElementById('screen-gameover');
  const screenPause = document.getElementById('screen-pause');
  const hud = document.getElementById('hud');
  const mobileFire = document.getElementById('mobile-fire');

  const el = {
    startHiscore: document.getElementById('start-hiscore'),
    hudScore: document.getElementById('hud-score'),
    hudBest: document.getElementById('hud-best'),
    hudLevel: document.getElementById('hud-level'),
    hudKills: document.getElementById('hud-kills'),
    goScore: document.getElementById('go-score'),
    goBest: document.getElementById('go-best'),
    goLevel: document.getElementById('go-level'),
    goKills: document.getElementById('go-kills'),
    newRecord: document.getElementById('new-record'),
    powerup: document.getElementById('powerup-banner')
  };

  // ---------- Canvas sizing (logical resolution fixed, scaled for DPR) ----------
  const LOGIC_W = 480;
  const LOGIC_H = 720;
  let dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGIC_W * dpr;
    canvas.height = LOGIC_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Canvas CSS is 100% of container; letterboxed by max-width/height.
  }
  resize();
  window.addEventListener('resize', resize);

  // ---------- Constants ----------
  const PLAYER_SPEED = 340;
  const BULLET_SPEED = 640;
  const FIRE_RATE_BASE = 0.18;
  const SHIELD_DURATION = 8;

  // ---------- Game state ----------
  const G = {
    running: false,
    paused: false,
    over: false,
    startScreen: true,
    score: 0,
    best: 0,
    level: 1,
    kills: 0,
    time: 0,
    spawnTimer: 0,
    shake: 0,
    flash: 0,
    // powerups
    rapid: 0,       // remaining seconds of rapid fire
    multishot: 0,
    shield: 0,
    powerTimer: 0,  // timer for active powerup banner
    powerName: '',
    powerColor: '#ffffff'
  };

  // ---------- Entities ----------
  let player = null;
  let bullets = [];
  let enemyBullets = [];
  let enemies = [];
  let powerups = [];
  let stars = [];

  // ---------- Input ----------
  const keys = {};
  let mouse = { x: LOGIC_W / 2, y: LOGIC_H - 100, down: false, active: false };
  let touchActive = false;
  let fireHeld = false;
  let firing = false;
  let fireCooldown = 0;
  let pausedFromTouch = false;

  // ---------- Utility ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist2 = (ax, ay, bx, by) => {
    const dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  };
  function circleHit(a, b) {
    const r = a.r + b.r;
    return dist2(a.x, a.y, b.x, b.y) <= r * r;
  }

  // ---------- High score ----------
  function loadBest() {
    try { G.best = parseInt(localStorage.getItem('nebula_best') || '0', 10) || 0; } catch (e) { G.best = 0; }
  }
  function saveBest() {
    try { localStorage.setItem('nebula_best', String(G.best)); } catch (e) {}
  }

  // ---------- Star background ----------
  function initStars() {
    stars = [];
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: rand(0, LOGIC_W),
        y: rand(0, LOGIC_H),
        size: rand(0.5, 2.2),
        speed: rand(0.2, 1.4),
        tw: rand(0, Math.PI * 2),
        bright: rand(0.4, 1)
      });
    }
  }

  // ---------- Player ----------
  function createPlayer() {
    player = {
      x: LOGIC_W / 2,
      y: LOGIC_H - 90,
      r: 14,
      vx: 0, vy: 0,
      hp: 100,
      maxHp: 100,
      invuln: 0,
      fireCd: 0,
      alive: true,
      thrust: 0
    };
    bullets = [];
    enemyBullets = [];
  }

  // ---------- Spawning ----------
  const ENEMY_TYPES = {
    scout:   { r: 14, hp: 30,  speed: 150, score: 100, color: '#ff9f43', shape: 'arrow',  pattern: 'straight' },
    fighter: { r: 16, hp: 55,  speed: 190, score: 150, color: '#ff3ea5', shape: 'arrow',  pattern: 'sine'    },
    tank:    { r: 24, hp: 130, speed: 70,  score: 250, color: '#ff5c5c', shape: 'tank',   pattern: 'straight' },
    zigzag:  { r: 15, hp: 45,  speed: 210, score: 140, color: '#c678ff', shape: 'arrow',  pattern: 'zigzag'  },
    diver:   { r: 17, hp: 70,  speed: 120, score: 200, color: '#ffd93b', shape: 'diver',  pattern: 'dive'    }
  };

  function pickEnemyType() {
    const pool = ['scout', 'fighter'];
    if (G.level >= 2) pool.push('zigzag');
    if (G.level >= 3) pool.push('tank');
    if (G.level >= 4) pool.push('diver');
    const weights = { scout: 5, fighter: 4, zigzag: 3, tank: 2, diver: 2 };
    const avail = pool.map(t => ({ t, w: weights[t] }));
    let total = 0;
    avail.forEach(a => total += a.w);
    let roll = Math.random() * total;
    for (const a of avail) {
      roll -= a.w;
      if (roll <= 0) return a.t;
    }
    return 'scout';
  }

  function spawnEnemy(type) {
    const def = ENEMY_TYPES[type];
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = rand(40, LOGIC_W - 40);
    const hpMul = 1 + (G.level - 1) * 0.12;
    enemies.push({
      type: type,
      x: x,
      y: -40,
      r: def.r,
      hp: Math.round(def.hp * hpMul),
      maxHp: Math.round(def.hp * hpMul),
      speed: def.speed * (1 + (G.level - 1) * 0.04),
      baseX: x,
      t: rand(0, Math.PI * 2),
      phase: rand(0, Math.PI * 2),
      amp: rand(30, 70),
      score: def.score,
      color: def.color,
      shape: def.shape,
      pattern: def.pattern,
      shootCd: rand(1.5, 3.5),
      side: side,
      diveVx: 0,
      diveVy: 0,
      hitFlash: 0
    });
  }

  function spawnWave() {
    const count = Math.min(2 + G.level, 8);
    const n = Math.floor(rand(2, count + 1));
    for (let i = 0; i < n; i++) spawnEnemy(pickEnemyType());
  }

  // ---------- Powerups ----------
  const POWERUP_TYPES = {
    rapid:    { color: '#39d2ff', label: 'RAPID FIRE' },
    multishot:{ color: '#7bff5c', label: 'MULTI-SHOT' },
    shield:   { color: '#ffd93b', label: 'SHIELD' },
    health:   { color: '#ff5c8a', label: 'HEALTH +40' }
  };

  function spawnPowerup(x, y) {
    const keysArr = Object.keys(POWERUP_TYPES);
    const type = keysArr[Math.floor(Math.random() * keysArr.length)];
    powerups.push({
      x: x, y: y,
      r: 13,
      type: type,
      vy: 90,
      t: 0
    });
  }

  // ---------- Shooting ----------
  function firePlayer() {
    const rapid = G.rapid > 0;
    const rate = rapid ? FIRE_RATE_BASE * 0.45 : FIRE_RATE_BASE;
    if (player.fireCd > 0) return;
    player.fireCd = rate;

    const multi = G.multishot > 0;
    const spawn = (dx, dy) => {
      bullets.push({ x: player.x + dx, y: player.y + dy, vx: 0, vy: -BULLET_SPEED, r: 4, friendly: true, color: '#8ff7ff' });
    };

    if (multi) {
      spawn(0, -16);
      spawn(-16, 8);
      spawn(16, 8);
      spawn(-14, 22);
      spawn(14, 22);
    } else {
      spawn(0, -16);
    }
    AudioSys.shoot();
    Particles.spawn(player.x, player.y - 20, 0, -1, 0.15, 2, '#8ff7ff', 0, 0, true);
  }

  function enemyShoot(e) {
    const dx = player.x - e.x, dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = 260 + G.level * 8;
    enemyBullets.push({
      x: e.x, y: e.y,
      vx: dx / d * sp, vy: dy / d * sp,
      r: 4, friendly: false, color: '#ff5c8a'
    });
    AudioSys.enemyShoot();
  }

  // ---------- Player damage ----------
  function damagePlayer(amount, srcX, srcY) {
    if (!player || !player.alive) return;
    if (player.invuln > 0) return;
    if (G.shield > 0) {
      // shield absorbs, knock it down
      AudioSys.hit();
      G.shake = Math.max(G.shake, 6);
      if (srcX !== undefined) knockPlayer(srcX, srcY);
      return;
    }
    player.hp -= amount;
    player.invuln = 0.6;
    G.shake = Math.max(G.shake, 10);
    G.flash = 0.15;
    AudioSys.hurt();
    if (srcX !== undefined) knockPlayer(srcX, srcY);
    if (player.hp <= 0) killPlayer();
  }

  function knockPlayer(srcX, srcY) {
    const dx = player.x - srcX, dy = player.y - srcY;
    const d = Math.hypot(dx, dy) || 1;
    player.vx += dx / d * 260;
    player.vy += dy / d * 260;
  }

  function killPlayer() {
    player.alive = false;
    G.over = true;
    G.running = false;
    AudioSys.gameOver();
    Particles.explosion(player.x, player.y, '#ff5c5c', 60, 5);
    Particles.ring(player.x, player.y, '#ff5c5c', 8);
    if (G.score > G.best) { G.best = G.score; saveBest(); el.newRecord.classList.remove('hidden'); }
    setTimeout(showGameOver, 700);
  }

  // ---------- Level progression ----------
  function checkLevel() {
    const nextLevel = Math.floor(G.score / 800) + 1;
    if (nextLevel > G.level) {
      G.level = nextLevel;
      AudioSys.levelUp();
      showPowerup('LEVEL ' + G.level, '#7bff5c');
      G.shake = Math.max(G.shake, 8);
    }
  }

  function showPowerup(name, color) {
    G.powerName = name;
    G.powerColor = color;
    G.powerTimer = 1.6;
  }

  // ---------- Update ----------
  function update(dt) {
    G.time += dt;
    G.shake *= Math.pow(0.001, dt);
    if (G.shake < 0.2) G.shake = 0;
    G.flash = Math.max(0, G.flash - dt);

    if (G.powerTimer > 0) {
      G.powerTimer -= dt;
      if (G.powerTimer <= 0) el.powerup.classList.add('hidden');
    }

    // Timers
    G.rapid = Math.max(0, G.rapid - dt);
    G.multishot = Math.max(0, G.multishot - dt);
    G.shield = Math.max(0, G.shield - dt);

    updateStars(dt);
    Particles.update(dt);

    if (!player) return;
    if (player.invuln > 0) player.invuln -= dt;
    if (player.fireCd > 0) player.fireCd -= dt;

    // Movement input
    let mx = 0, my = 0;
    if (keys['a'] || keys['arrowleft']) mx -= 1;
    if (keys['d'] || keys['arrowright']) mx += 1;
    if (keys['w'] || keys['arrowup']) my -= 1;
    if (keys['s'] || keys['arrowdown']) my += 1;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my) || 1;
      mx /= len; my /= len;
      player.vx = mx * PLAYER_SPEED;
      player.vy = my * PLAYER_SPEED;
      player.thrust = 1;
    } else if (mouse.active) {
      const dx = mouse.x - player.x, dy = mouse.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const s = Math.min(PLAYER_SPEED, d * 12);
        player.vx = dx / d * s;
        player.vy = dy / d * s;
      } else { player.vx = 0; player.vy = 0; }
      player.thrust = 1;
    } else {
      player.vx *= Math.pow(0.001, dt);
      player.vy *= Math.pow(0.001, dt);
      player.thrust = 0;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, player.r, LOGIC_W - player.r);
    player.y = clamp(player.y, player.r + 30, LOGIC_H - player.r);

    // Firing
    firing = (keys[' '] || mouse.down || fireHeld);
    if (firing) firePlayer();

    // Thrust particles
    if (player.thrust > 0 && Math.random() < 0.6) {
      Particles.trail(player.x + rand(-3, 3), player.y + player.r, Math.random() < 0.5 ? '#39d2ff' : '#2ea8ff');
    }

    updatePlayerBullets(dt);
    updateEnemies(dt);
    updateEnemyBullets(dt);
    updatePowerups(dt);
    handleCollisions();
  }

  function updatePlayerBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.y > LOGIC_H + 20 || b.x < -20 || b.x > LOGIC_W + 20) {
        bullets.splice(i, 1);
      }
    }
  }

  function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.t += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.shootCd -= dt;

      switch (e.pattern) {
        case 'straight':
          e.y += e.speed * dt;
          break;
        case 'sine':
          e.y += e.speed * dt * 0.8;
          e.x = e.baseX + Math.sin(e.t * 2 + e.phase) * e.amp;
          break;
        case 'zigzag':
          e.y += e.speed * dt * 0.75;
          e.x = e.baseX + Math.sin(e.t * 4 + e.phase) * e.amp * 0.7;
          break;
        case 'dive': {
          if (e.y < 60) {
            e.y += e.speed * dt;
          } else {
            if (e.diveVy === 0) {
              const dx = player.x - e.x, dy = player.y - e.y;
              const d = Math.hypot(dx, dy) || 1;
              e.diveVx = dx / d * e.speed * 2.2;
              e.diveVy = dy / d * e.speed * 2.2;
            }
            e.x += e.diveVx * dt;
            e.y += e.diveVy * dt;
          }
          break;
        }
      }

      // Firing (not divers who kamikaze)
      if (e.pattern !== 'dive' && e.shootCd <= 0 && e.y > 20 && e.y < LOGIC_H * 0.7) {
        if (Math.random() < 0.5 + G.level * 0.03) enemyShoot(e);
        e.shootCd = rand(1.6, 3.2);
      }

      if (e.y > LOGIC_H + 60) {
        enemies.splice(i, 1);
        continue;
      }
    }
  }

  function updateEnemyBullets(dt) {
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const b = enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.y > LOGIC_H + 20 || b.x < -20 || b.x > LOGIC_W + 20) {
        enemyBullets.splice(i, 1);
      }
    }
  }

  function updatePowerups(dt) {
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.y += p.vy * dt;
      p.t += dt;
      if (p.y > LOGIC_H + 20) powerups.splice(i, 1);
    }
  }

  function handleCollisions() {
    if (!player || !player.alive) return;

    // Player bullets vs enemies
    for (let bi = bullets.length - 1; bi >= 0; bi--) {
      const b = bullets[bi];
      let hit = false;
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const e = enemies[ei];
        if (circleHit(b, e)) {
          e.hp -= 25;
          e.hitFlash = 0.1;
          hit = true;
          Particles.spawn(b.x, b.y, rand(-1, 1), rand(-1, 1), 0.15, 2, '#8ff7ff', 0, 0, true);
          if (e.hp <= 0) {
            killEnemy(ei);
            break;
          }
          break;
        }
      }
      if (hit) bullets.splice(bi, 1);
    }

    // Enemies vs player (collision damage)
    for (let ei = enemies.length - 1; ei >= 0; ei--) {
      const e = enemies[ei];
      if (circleHit(e, player)) {
        damagePlayer(35, e.x, e.y);
        killEnemy(ei);
        break;
      }
    }

    // Enemy bullets vs player
    for (let bi = enemyBullets.length - 1; bi >= 0; bi--) {
      const b = enemyBullets[bi];
      if (circleHit(b, player)) {
        damagePlayer(15, b.x, b.y);
        enemyBullets.splice(bi, 1);
      }
    }

    // Powerups vs player
    for (let pi = powerups.length - 1; pi >= 0; pi--) {
      const p = powerups[pi];
      if (circleHit(p, player)) {
        applyPowerup(p.type);
        powerups.splice(pi, 1);
      }
    }
  }

  function killEnemy(ei) {
    const e = enemies[ei];
    enemies.splice(ei, 1);
    G.kills++;
    const pts = e.score;
    G.score += pts;
    checkLevel();
    AudioSys.explode(e.shape === 'tank');
    Particles.explosion(e.x, e.y, e.color, e.shape === 'tank' ? 40 : 24, e.shape === 'tank' ? 4 : 3);
    Particles.ring(e.x, e.y, '#ffffff', e.shape === 'tank' ? 6 : 4);
    if (Math.random() < 0.13) spawnPowerup(e.x, e.y);
    if (Math.random() < 0.05) {
      // floating score text via particles
      Particles.spawn(e.x, e.y - 10, 0, -0.5, 0.8, 2, '#ffd93b', 0, 0, true);
    }
  }

  function applyPowerup(type) {
    AudioSys.powerup();
    switch (type) {
      case 'rapid':
        G.rapid = 10;
        showPowerup(POWERUP_TYPES.rapid.label, POWERUP_TYPES.rapid.color);
        break;
      case 'multishot':
        G.multishot = 10;
        showPowerup(POWERUP_TYPES.multishot.label, POWERUP_TYPES.multishot.color);
        break;
      case 'shield':
        G.shield = SHIELD_DURATION;
        showPowerup(POWERUP_TYPES.shield.label, POWERUP_TYPES.shield.color);
        break;
      case 'health':
        player.hp = Math.min(player.maxHp, player.hp + 40);
        showPowerup(POWERUP_TYPES.health.label, POWERUP_TYPES.health.color);
        break;
    }
  }

  function updateStars(dt) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y += s.speed * dt * 60;
      s.tw += dt * 2;
      if (s.y > LOGIC_H) { s.y = -2; s.x = rand(0, LOGIC_W); }
    }
  }

  // ---------- Drawing ----------
  function draw() {
    ctx.clearRect(0, 0, LOGIC_W, LOGIC_H);

    // Screen shake
    let ox = 0, oy = 0;
    if (G.shake > 0) {
      ox = rand(-G.shake, G.shake);
      oy = rand(-G.shake, G.shake);
    }
    ctx.save();
    ctx.translate(ox, oy);

    drawNebula();
    drawStars();
    drawPowerups();
    if (player) drawPlayer();
    drawEnemies();
    drawBullets();
    Particles.draw(ctx);
    drawShield();

    ctx.restore();

    // Flash overlay
    if (G.flash > 0) {
      ctx.fillStyle = 'rgba(255,60,60,' + (G.flash * 0.6) + ')';
      ctx.fillRect(0, 0, LOGIC_W, LOGIC_H);
    }
  }

  function drawNebula() {
    const g = ctx.createRadialGradient(LOGIC_W * 0.5, LOGIC_H * 0.35, 20, LOGIC_W * 0.5, LOGIC_H * 0.35, LOGIC_H * 0.7);
    g.addColorStop(0, 'rgba(50,30,90,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LOGIC_W, LOGIC_H);
  }

  function drawStars() {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const alpha = s.bright * (0.5 + 0.5 * Math.sin(s.tw));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer() {
    if (!player) return;
    if (player.invuln > 0 && Math.floor(player.invuln * 20) % 2 === 0 && G.shield <= 0) return;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Engine glow
    const g = ctx.createRadialGradient(0, player.r * 0.9, 2, 0, player.r * 0.9, player.r * 1.4);
    g.addColorStop(0, 'rgba(120,220,255,0.9)');
    g.addColorStop(1, 'rgba(57,210,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, player.r * 0.9, player.r * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Ship body
    ctx.beginPath();
    ctx.moveTo(0, -player.r - 6);
    ctx.lineTo(player.r * 0.8, player.r);
    ctx.lineTo(0, player.r * 0.6);
    ctx.lineTo(-player.r * 0.8, player.r);
    ctx.closePath();
    ctx.fillStyle = '#4ad6ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cockpit
    ctx.beginPath();
    ctx.arc(0, 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#b9f4ff';
    ctx.fill();

    ctx.restore();
  }

  function drawEnemies() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.globalAlpha = 1;
      ctx.fillStyle = e.color;
      ctx.strokeStyle = e.hitFlash > 0 ? '#ffffff' : 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;

      if (e.shape === 'tank') {
        ctx.beginPath();
        ctx.moveTo(0, -e.r);
        ctx.lineTo(e.r * 0.9, -e.r * 0.2);
        ctx.lineTo(e.r * 0.6, e.r * 0.8);
        ctx.lineTo(-e.r * 0.6, e.r * 0.8);
        ctx.lineTo(-e.r * 0.9, -e.r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.shape === 'diver') {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -e.r - 5);
        ctx.lineTo(e.r * 0.8, e.r);
        ctx.lineTo(0, e.r * 0.5);
        ctx.lineTo(-e.r * 0.8, e.r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -e.r - 6);
        ctx.lineTo(e.r * 0.8, e.r);
        ctx.lineTo(0, e.r * 0.5);
        ctx.lineTo(-e.r * 0.8, e.r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // HP bar
      if (e.maxHp > 30 && e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(-e.r, -e.r - 8, e.r * 2, 3);
        ctx.fillStyle = '#ff5c5c';
        ctx.fillRect(-e.r, -e.r - 8, e.r * 2 * (e.hp / e.maxHp), 3);
      }
      ctx.restore();
    }
  }

  function drawBullets() {
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    for (let i = 0; i < enemyBullets.length; i++) {
      const b = enemyBullets[i];
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function drawShield() {
    if (!player || G.shield <= 0) return;
    const pulse = 0.6 + 0.4 * Math.sin(G.time * 6);
    ctx.strokeStyle = 'rgba(255,217,59,' + pulse + ')';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#ffd93b';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function drawPowerups() {
    for (let i = 0; i < powerups.length; i++) {
      const p = powerups[i];
      const info = POWERUP_TYPES[p.type];
      const bob = Math.sin(p.t * 5) * 3;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = info.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = info.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }
  }

  // ---------- HUD ----------
  function updateHUD() {
    el.hudScore.textContent = G.score;
    el.hudBest.textContent = G.best;
    el.hudLevel.textContent = G.level;
    el.hudKills.textContent = G.kills;
  }

  // ---------- Game flow ----------
  function startGame() {
    loadBest();
    AudioSys.ensure();
    AudioSys.resume();
    G.running = true;
    G.paused = false;
    G.over = false;
    G.startScreen = false;
    G.score = 0;
    G.level = 1;
    G.kills = 0;
    G.time = 0;
    G.spawnTimer = 1;
    G.shake = 0;
    G.flash = 0;
    G.rapid = 0; G.multishot = 0; G.shield = 0;
    G.powerTimer = 0;
    createPlayer();
    initStars();
    bullets = [];
    enemyBullets = [];
    enemies = [];
    powerups = [];
    showScreen(null);
    updateHUD();
  }

  function pauseGame() {
    if (!G.running || G.paused || G.over) return;
    G.paused = true;
    showScreen('pause');
  }

  function resumeGame() {
    if (!G.paused) return;
    G.paused = false;
    showScreen(null);
    AudioSys.resume();
  }

  function toMenu() {
    G.running = false;
    G.paused = false;
    G.over = false;
    G.startScreen = true;
    el.startHiscore.textContent = G.best;
    showScreen('start');
  }

  function showGameOver() {
    el.goScore.textContent = G.score;
    el.goBest.textContent = G.best;
    el.goLevel.textContent = G.level;
    el.goKills.textContent = G.kills;
    if (G.score >= G.best && G.score > 0) el.newRecord.classList.remove('hidden');
    else el.newRecord.classList.add('hidden');
    showScreen('gameover');
  }

  function showScreen(name) {
    screenStart.classList.toggle('active', name === 'start');
    screenGameOver.classList.toggle('active', name === 'gameover');
    screenPause.classList.toggle('active', name === 'pause');
    const inGame = name === null;
    hud.classList.toggle('hidden', !inGame);
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    mobileFire.classList.toggle('hidden', !(inGame && isTouch));
  }

  // ---------- Main loop ----------
  let lastTime = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (G.running && !G.paused) {
      // Spawning
      G.spawnTimer -= dt;
      if (G.spawnTimer <= 0) {
        spawnWave();
        G.spawnTimer = Math.max(0.6, 2.2 - G.level * 0.15);
      }
      update(dt);
      updateHUD();
      draw();
    } else {
      draw(); // draw background even when paused/menu
      if (G.paused) {
        // still animate background
        updateStars(dt);
        Particles.update(dt);
        if (player) { /* keep static */ }
      }
    }
  }

  // ---------- Events ----------
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    keys[k] = true;
    if (k === ' ' && G.startScreen) { e.preventDefault(); startGame(); }
    if (k === 'p' || k === 'escape') {
      if (G.running && !G.over) {
        if (G.paused) resumeGame(); else pauseGame();
      }
    }
    if (k === 'r') {
      if (G.running || G.over) startGame();
    }
    if (k === 'm') {
      AudioSys.setMuted(!AudioSys.isMuted());
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  // Mouse
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGIC_W / rect.width;
    const scaleY = LOGIC_H / rect.height;
    mouse.x = (e.clientX - rect.left) * scaleX;
    mouse.y = (e.clientY - rect.top) * scaleY;
    mouse.active = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      mouse.down = true;
      AudioSys.resume();
    }
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; mouse.down = false; });

  // Touch (drag to move + auto-fire while touching the field; dedicated fire button too)
  let touchId = null;
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    AudioSys.resume();
    if (!G.running || G.over) return;
    const t = e.changedTouches[0];
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGIC_W / rect.width;
    const scaleY = LOGIC_H / rect.height;
    mouse.x = (t.clientX - rect.left) * scaleX;
    mouse.y = (t.clientY - rect.top) * scaleY;
    mouse.active = true;
    touchActive = true;
    fireHeld = true; // auto-fire while touching game area
    if (touchId === null) touchId = t.identifier;
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGIC_W / rect.width;
    const scaleY = LOGIC_H / rect.height;
    for (const t of e.changedTouches) {
      if (t.identifier === touchId) {
        mouse.x = (t.clientX - rect.left) * scaleX;
        mouse.y = (t.clientY - rect.top) * scaleY;
      }
    }
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchId) {
        touchId = null;
        touchActive = false;
        fireHeld = false;
        mouse.active = false;
      }
    }
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  // Mobile fire button
  const mobileFireBtn = document.getElementById('btn-mobile-fire');
  mobileFireBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    fireHeld = true;
    AudioSys.resume();
  }, { passive: false });
  mobileFireBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    e.stopPropagation();
    fireHeld = false;
  }, { passive: false });
  mobileFireBtn.addEventListener('mousedown', (e) => {
    e.preventDefault();
    fireHeld = true;
  });
  mobileFireBtn.addEventListener('mouseup', () => { fireHeld = false; });

  // Buttons
  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-retry').addEventListener('click', startGame);
  document.getElementById('btn-menu').addEventListener('click', toMenu);
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-restart').addEventListener('click', startGame);
  document.getElementById('btn-pause-menu').addEventListener('click', toMenu);

  // ---------- Init ----------
  loadBest();
  el.startHiscore.textContent = G.best;
  initStars();
  showScreen('start');
  requestAnimationFrame((t) => { lastTime = t; loop(t); });
})();

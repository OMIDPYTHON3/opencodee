/* Nebula Strike — particle system */
window.Particles = (function () {
  const pool = [];
  const MAX = 700;

  function spawn(x, y, vx, vy, life, size, color, gravity, drag, fade) {
    if (pool.length >= MAX) pool.shift();
    pool.push({ x, y, vx, vy, life, maxLife: life, size, color, gravity: gravity || 0, drag: drag || 0, fade: fade !== false });
  }

  function explosion(x, y, color, count, speed) {
    count = count || 26;
    speed = speed || 3;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.5 + Math.random()) * speed;
      spawn(
        x, y,
        Math.cos(a) * v, Math.sin(a) * v,
        0.4 + Math.random() * 0.5,
        1.5 + Math.random() * 3,
        color || '#ffd93b',
        0.02, 0.9, true
      );
    }
  }

  function ring(x, y, color, size) {
    spawn(x, y, 0, 0, 0.35, size || 4, color || '#ffffff', 0, 0, true);
  }

  function trail(x, y, color) {
    if (pool.length >= MAX) pool.shift();
    pool.push({ x, y, vx: 0, vy: 0, life: 0.25, maxLife: 0.25, size: 2 + Math.random() * 2, color: color || '#39d2ff', gravity: 0, drag: 0, fade: true });
  }

  function update(dt) {
    for (let i = pool.length - 1; i >= 0; i--) {
      const p = pool[i];
      p.life -= dt;
      if (p.life <= 0) { pool.splice(i, 1); continue; }
      p.vy += (p.gravity || 0) * dt * 60;
      p.vx *= (1 - (p.drag || 0) * dt);
      p.vy *= (1 - (p.drag || 0) * dt);
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
    }
  }

  function draw(ctx) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      const alpha = p.fade ? Math.max(0, p.life / p.maxLife) : 1;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const r = Math.max(0.5, p.size * (0.5 + 0.5 * (p.life / p.maxLife)));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return { spawn, explosion, ring, trail, update, draw };
})();

// ============================================================
// SPACE SHOOTER — Complete Game
// ============================================================

// --- Canvas setup ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('gameContainer');

let W, H;

function resizeCanvas() {
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    W = canvas.width;
    H = canvas.height;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// --- DOM refs ---
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const pauseOverlay = document.getElementById('pauseOverlay');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('highScore');
const levelEl = document.getElementById('level');
const livesEl = document.getElementById('lives');
const powerupStatusEl = document.getElementById('powerupStatus');
const finalScoreEl = document.getElementById('finalScore');
const finalHighScoreEl = document.getElementById('finalHighScore');

// --- Game state ---
const G = {
    running: false,
    paused: false,
    over: false,
    started: false,
    score: 0,
    highScore: parseInt(localStorage.getItem('spaceShooterHighScore')) || 0,
    level: 1,
    lives: 3,
    maxLives: 5,
    combo: 0,
    frame: 0,
    spawnTimer: 0,
    spawnInterval: 60, // frames
    difficulty: 1,
    screenShake: 0,
};

// --- Entities ---
let player = null;
let bullets = [];
let enemies = [];
let enemyBullets = [];
let particles = [];
let explosions = [];
let powerups = [];
let stars = [];

// --- Keys ---
const keys = {};
document.addEventListener('keydown', e => {
    keys[e.key] = true;
    if (e.key === 'p' || e.key === 'P') togglePause();
    if (e.key === ' ' || e.key === 'Space') e.preventDefault();
});
document.addEventListener('keyup', e => { keys[e.key] = false; });

// --- Touch controls ---
let touchX = null, touchY = null, touchShoot = false;
canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    const t = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    touchX = (t.clientX - rect.left) / rect.width * W;
    touchY = (t.clientY - rect.top) / rect.height * H;
    touchShoot = true;
});
canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    const t = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    touchX = (t.clientX - rect.left) / rect.width * W;
    touchY = (t.clientY - rect.top) / rect.height * H;
});
canvas.addEventListener('touchend', e => {
    e.preventDefault();
    touchX = null;
    touchY = null;
    touchShoot = false;
});
canvas.addEventListener('touchcancel', e => {
    touchX = null;
    touchY = null;
    touchShoot = false;
});

// Mouse click to shoot
let mouseShoot = false;
canvas.addEventListener('mousedown', e => {
    if (G.running && !G.paused && !G.over) {
        mouseShoot = true;
    }
});
canvas.addEventListener('mouseup', () => { mouseShoot = false; });
canvas.addEventListener('mouseleave', () => { mouseShoot = false; });

// --- Player ---
class Player {
    constructor() {
        this.w = 40;
        this.h = 50;
        this.x = W/2 - this.w/2;
        this.y = H - 80;
        this.speed = 6;
        this.shootTimer = 0;
        this.shootDelay = 10;
        this.invincible = 0;
        // powerups
        this.rapidFire = 0;
        this.shield = 0;
        this.multiShot = 0;
        this.healthBoost = 0;
        this.trail = [];
    }
    update() {
        if (this.invincible > 0) this.invincible--;
        if (this.rapidFire > 0) { this.rapidFire--; this.shootDelay = 5; } else { this.shootDelay = 10; }
        if (this.shield > 0) this.shield--;
        if (this.multiShot > 0) this.multiShot--;
        if (this.healthBoost > 0) this.healthBoost--;

        let dx = 0, dy = 0;
        if (keys['ArrowLeft'] || keys['a'] || keys['A']) dx -= 1;
        if (keys['ArrowRight'] || keys['d'] || keys['D']) dx += 1;
        if (keys['ArrowUp'] || keys['w'] || keys['W']) dy -= 1;
        if (keys['ArrowDown'] || keys['s'] || keys['S']) dy += 1;

        // Touch
        if (touchX !== null && touchY !== null) {
            const cx = this.x + this.w/2;
            const cy = this.y + this.h/2;
            const angle = Math.atan2(touchY - cy, touchX - cx);
            const dist = Math.hypot(touchX - cx, touchY - cy);
            if (dist > 10) {
                const move = Math.min(this.speed, dist);
                dx = Math.cos(angle) * move / this.speed;
                dy = Math.sin(angle) * move / this.speed;
            }
        }

        if (dx !== 0 && dy !== 0) {
            dx *= 0.707;
            dy *= 0.707;
        }
        this.x += dx * this.speed;
        this.y += dy * this.speed;
        this.x = Math.max(0, Math.min(W - this.w, this.x));
        this.y = Math.max(20, Math.min(H - this.h, this.y));

        // Trail
        this.trail.push({x: this.x + this.w/2, y: this.y + this.h, life: 20});
        if (this.trail.length > 30) this.trail.shift();
        this.trail.forEach(t => t.life--);
        this.trail = this.trail.filter(t => t.life > 0);

        // Shooting
        const shootKey = keys[' '] || keys['Space'] || mouseShoot || touchShoot;
        if (shootKey && this.shootTimer <= 0) {
            this.shoot();
            this.shootTimer = this.shootDelay;
        }
        if (this.shootTimer > 0) this.shootTimer--;
    }
    shoot() {
        const bSpeed = -12;
        const bx = this.x + this.w/2 - 2;
        const by = this.y - 4;
        if (this.multiShot > 0) {
            bullets.push(new Bullet(bx - 8, by, bSpeed, 0, '#00ffff', 4));
            bullets.push(new Bullet(bx, by, bSpeed, 0, '#00ffff', 4));
            bullets.push(new Bullet(bx + 8, by, bSpeed, 0, '#00ffff', 4));
            // slightly angled
            bullets.push(new Bullet(bx - 14, by + 4, bSpeed, -1.5, '#66ffff', 3));
            bullets.push(new Bullet(bx + 14, by + 4, bSpeed, 1.5, '#66ffff', 3));
        } else {
            bullets.push(new Bullet(bx, by, bSpeed, 0, '#00ffff', 5));
        }
        // shoot sound (simple)
    }
    draw() {
        // Trail
        this.trail.forEach(t => {
            const alpha = t.life / 20 * 0.3;
            ctx.beginPath();
            ctx.arc(t.x, t.y, 6 * (t.life/20), 0, Math.PI*2);
            ctx.fillStyle = `rgba(0,200,255,${alpha})`;
            ctx.fill();
        });

        if (this.invincible > 0 && Math.floor(this.invincible / 4) % 2 === 0) return;

        ctx.save();
        const cx = this.x + this.w/2;
        const cy = this.y + this.h/2;
        ctx.translate(cx, cy);

        // Shield glow
        if (this.shield > 0) {
            ctx.shadowColor = '#00aaff';
            ctx.shadowBlur = 40;
            ctx.beginPath();
            ctx.arc(0, 0, 35, 0, Math.PI*2);
            ctx.strokeStyle = 'rgba(0,170,255,0.3)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.shadowBlur = 0;
        }

        // Main ship
        ctx.shadowColor = '#00aaff';
        ctx.shadowBlur = 20;
        // Body
        ctx.beginPath();
        ctx.moveTo(0, -this.h/2);
        ctx.lineTo(-this.w/2, this.h/2);
        ctx.lineTo(-this.w/4, this.h/3);
        ctx.lineTo(0, this.h/2.5);
        ctx.lineTo(this.w/4, this.h/3);
        ctx.lineTo(this.w/2, this.h/2);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, -this.h/2, 0, this.h/2);
        grad.addColorStop(0, '#00ddff');
        grad.addColorStop(0.5, '#0088ff');
        grad.addColorStop(1, '#0033aa');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#66ffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cockpit
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, -8, 8, 0, Math.PI*2);
        ctx.fillStyle = 'rgba(100,255,255,0.3)';
        ctx.fill();
        ctx.strokeStyle = '#88ffff';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Engines
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#ff8800';
        for (let i = -8; i <= 8; i+=6) {
            const flicker = 0.8 + Math.random() * 0.4;
            ctx.beginPath();
            ctx.moveTo(i-3, this.h/2-2);
            ctx.lineTo(i, this.h/2 + 10 * flicker);
            ctx.lineTo(i+3, this.h/2-2);
            ctx.fillStyle = `rgba(255,150,0,${0.6+Math.random()*0.4})`;
            ctx.fill();
        }
        ctx.shadowBlur = 0;

        // Multi-shot indicator
        if (this.multiShot > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, 28, 0, Math.PI*2);
            ctx.strokeStyle = 'rgba(255,215,0,0.5)';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 6]);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.restore();

        // Health bar (shield or health boost)
        if (this.shield > 0) {
            ctx.fillStyle = 'rgba(0,150,255,0.3)';
            ctx.fillRect(this.x, this.y - 8, this.w * (this.shield / 300), 4);
        }
        if (this.healthBoost > 0) {
            ctx.fillStyle = 'rgba(255,50,50,0.3)';
            ctx.fillRect(this.x, this.y - 8, this.w * (this.healthBoost / 300), 4);
        }
    }
    hit() {
        if (this.invincible > 0) return false;
        if (this.shield > 0) {
            this.shield = 0;
            this.invincible = 30;
            spawnExplosion(this.x + this.w/2, this.y + this.h/2, '#00aaff', 20);
            return false;
        }
        G.lives--;
        if (G.lives <= 0) {
            gameOver();
            return true;
        }
        this.invincible = 90;
        spawnExplosion(this.x + this.w/2, this.y + this.h/2, '#ff4444', 30);
        return true;
    }
}

// --- Bullet ---
class Bullet {
    constructor(x, y, vy, vx, color, size) {
        this.x = x;
        this.y = y;
        this.vy = vy;
        this.vx = vx || 0;
        this.color = color || '#00ffff';
        this.size = size || 4;
        this.alive = true;
        this.isEnemy = false;
    }
    update() {
        this.x += this.vx || 0;
        this.y += this.vy;
        if (this.y < -20 || this.y > H + 20 || this.x < -20 || this.x > W + 20) this.alive = false;
    }
    draw() {
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI*2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

// --- Enemy Bullet ---
class EnemyBullet extends Bullet {
    constructor(x, y, vy, vx) {
        super(x, y, vy, vx, '#ff4444', 5);
        this.isEnemy = true;
    }
    draw() {
        ctx.shadowColor = '#ff4444';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI*2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

// --- Enemy ---
class Enemy {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type || 'basic'; // basic, fast, tank, shooter, boss
        this.alive = true;
        this.shootTimer = 0;
        this.angle = 0;
        this.hitFlash = 0;

        switch(this.type) {
            case 'basic':
                this.w = 30; this.h = 30;
                this.hp = 1;
                this.speed = 1.5 + G.difficulty * 0.2;
                this.score = 10;
                this.color = '#ff6b6b';
                break;
            case 'fast':
                this.w = 24; this.h = 24;
                this.hp = 1;
                this.speed = 3 + G.difficulty * 0.2;
                this.score = 15;
                this.color = '#ffd93d';
                break;
            case 'tank':
                this.w = 40; this.h = 40;
                this.hp = 3 + Math.floor(G.difficulty / 2);
                this.speed = 0.8 + G.difficulty * 0.1;
                this.score = 30;
                this.color = '#6c5ce7';
                break;
            case 'shooter':
                this.w = 32; this.h = 32;
                this.hp = 2 + Math.floor(G.difficulty / 3);
                this.speed = 1 + G.difficulty * 0.1;
                this.score = 25;
                this.color = '#00b894';
                break;
            case 'boss':
                this.w = 80; this.h = 80;
                this.hp = 20 + G.difficulty * 5;
                this.speed = 0.5;
                this.score = 100;
                this.color = '#e84393';
                this.shootTimer = 0;
                break;
            default:
                this.w = 30; this.h = 30;
                this.hp = 1;
                this.speed = 1.5;
                this.score = 10;
                this.color = '#ff6b6b';
        }
        this.maxHp = this.hp;
        this.vy = this.speed;
        this.vx = (Math.random() - 0.5) * 1.5;
        this.startX = x;
        this.startY = y;
        this.phase = Math.random() * 100;
    }
    update() {
        if (this.hitFlash > 0) this.hitFlash--;
        this.angle += 0.02;
        this.phase += 0.02;

        // Movement patterns
        if (this.type === 'basic') {
            this.y += this.speed * 0.8;
            this.x += Math.sin(this.phase) * 1.2;
        } else if (this.type === 'fast') {
            this.y += this.speed * 0.9;
            this.x += Math.sin(this.phase * 1.5) * 2;
        } else if (this.type === 'tank') {
            this.y += this.speed * 0.5;
            this.x += Math.sin(this.phase * 0.7) * 0.8;
        } else if (this.type === 'shooter') {
            this.y += this.speed * 0.6;
            this.x += Math.sin(this.phase * 0.9) * 1.5;
            // Shoot at player
            if (this.shootTimer <= 0 && player && player.y < this.y + 100) {
                const dx = player.x + player.w/2 - this.x;
                const dy = player.y + player.h/2 - this.y;
                const angle = Math.atan2(dy, dx);
                const speed = 3 + G.difficulty * 0.3;
                enemyBullets.push(new EnemyBullet(this.x + this.w/2, this.y + this.h/2, speed * Math.sin(angle), speed * Math.cos(angle)));
                this.shootTimer = 60 - G.difficulty * 2;
                if (this.shootTimer < 20) this.shootTimer = 20;
            }
        } else if (this.type === 'boss') {
            // Boss moves in a pattern
            this.y += Math.sin(this.phase * 0.5) * 0.5;
            this.x += Math.sin(this.phase * 0.3) * 0.8;
            if (this.y < 60) this.y = 60;
            if (this.y > H/2) this.y = H/2;
            // Shoot
            if (this.shootTimer <= 0) {
                const numShots = 3 + Math.floor(G.difficulty / 2);
                for (let i = 0; i < numShots; i++) {
                    const angle = (i / numShots) * Math.PI * 2 + this.phase;
                    const speed = 2.5 + G.difficulty * 0.2;
                    enemyBullets.push(new EnemyBullet(this.x + this.w/2, this.y + this.h/2, speed * Math.sin(angle), speed * Math.cos(angle)));
                }
                this.shootTimer = 80 - G.difficulty * 3;
                if (this.shootTimer < 30) this.shootTimer = 30;
            }
        }

        if (this.shootTimer > 0) this.shootTimer--;

        this.x += this.vx || 0;
        this.y += this.vy || 0;

        // Keep in bounds
        if (this.x < 0) this.x = 0;
        if (this.x > W - this.w) this.x = W - this.w;

        // Off screen
        if (this.y > H + 50) this.alive = false;
        if (this.type === 'boss' && this.y < 0) this.y = 0;
    }
    draw() {
        ctx.save();
        ctx.translate(this.x + this.w/2, this.y + this.h/2);

        if (this.hitFlash > 0) {
            ctx.shadowColor = '#ffffff';
            ctx.shadowBlur = 30;
        } else {
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 15;
        }

        // Draw based on type
        if (this.type === 'basic') {
            ctx.beginPath();
            ctx.moveTo(0, -this.h/2);
            ctx.lineTo(-this.w/2, this.h/2);
            ctx.lineTo(0, this.h/3);
            ctx.lineTo(this.w/2, this.h/2);
            ctx.closePath();
            ctx.fillStyle = this.color;
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        } else if (this.type === 'fast') {
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * Math.PI*2 + this.angle;
                const r = i % 2 === 0 ? this.w/2 : this.w/3;
                if (i === 0) ctx.moveTo(r * Math.cos(angle), r * Math.sin(angle));
                else ctx.lineTo(r * Math.cos(angle), r * Math.sin(angle));
            }
            ctx.closePath();
            ctx.fillStyle = this.color;
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        } else if (this.type === 'tank') {
            ctx.fillStyle = this.color;
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(0, 0, this.w/2, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
            // HP bar
            if (this.hp < this.maxHp) {
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fillRect(-this.w/2, -this.h/2 - 8, this.w, 4);
                ctx.fillStyle = '#ff4757';
                ctx.fillRect(-this.w/2, -this.h/2 - 8, this.w * (this.hp/this.maxHp), 4);
            }
        } else if (this.type === 'shooter') {
            ctx.fillStyle = this.color;
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(0, 0, this.w/2, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            // Gun
            ctx.beginPath();
            ctx.moveTo(0, -this.h/2);
            ctx.lineTo(-4, -this.h/2 - 10);
            ctx.lineTo(4, -this.h/2 - 10);
            ctx.closePath();
            ctx.fillStyle = '#ffd93d';
            ctx.fill();
            // HP
            if (this.hp < this.maxHp) {
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fillRect(-this.w/2, -this.h/2 - 8, this.w, 4);
                ctx.fillStyle = '#ff4757';
                ctx.fillRect(-this.w/2, -this.h/2 - 8, this.w * (this.hp/this.maxHp), 4);
            }
        } else if (this.type === 'boss') {
            ctx.shadowBlur = 40;
            ctx.shadowColor = this.color;
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(0, 0, this.w/2, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.stroke();
            // Inner glow
            ctx.beginPath();
            ctx.arc(0, 0, this.w/3, 0, Math.PI*2);
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.fill();
            // HP bar
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(-this.w/2, -this.h/2 - 12, this.w, 6);
            ctx.fillStyle = this.hp / this.maxHp > 0.5 ? '#00ff88' : '#ff4757';
            ctx.fillRect(-this.w/2, -this.h/2 - 12, this.w * (this.hp/this.maxHp), 6);
        }

        ctx.restore();
    }
    takeDamage(dmg) {
        this.hp -= dmg;
        this.hitFlash = 6;
        if (this.hp <= 0) {
            this.alive = false;
            G.score += this.score;
            spawnExplosion(this.x + this.w/2, this.y + this.h/2, this.color, 30);
            // Chance drop powerup
            if (Math.random() < 0.08) {
                spawnPowerup(this.x + this.w/2, this.y + this.h/2);
            }
            // Combo
            G.combo++;
            if (G.combo > 5) {
                const bonus = Math.floor(G.combo / 5) * 5;
                G.score += bonus;
                // spawn particle text
                spawnText(this.x + this.w/2, this.y, '+' + bonus + ' combo!', '#ffdd57');
            }
            return true;
        }
        return false;
    }
}

// --- Powerups ---
class Powerup {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'rapid', 'shield', 'multi', 'health', 'bomb'
        this.vy = 1.5;
        this.alive = true;
        this.size = 20;
        this.angle = 0;
        this.colors = {
            rapid: '#ffd93d',
            shield: '#00aaff',
            multi: '#ff6b6b',
            health: '#ff4757',
            bomb: '#ff8800'
        };
        this.symbols = {
            rapid: '⚡',
            shield: '🛡️',
            multi: '✦',
            health: '❤️',
            bomb: '💥'
        };
    }
    update() {
        this.y += this.vy;
        this.angle += 0.03;
        if (this.y > H + 30) this.alive = false;
    }
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        const color = this.colors[this.type] || '#fff';
        ctx.shadowColor = color;
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.arc(0, 0, this.size/2, 0, Math.PI*2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '16px Arial';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.symbols[this.type] || '?', 0, 2);
        ctx.restore();
    }
    apply() {
        if (!player) return;
        switch(this.type) {
            case 'rapid':
                player.rapidFire = 300;
                spawnText(this.x, this.y, 'RAPID FIRE!', '#ffd93d');
                break;
            case 'shield':
                player.shield = 300;
                spawnText(this.x, this.y, 'SHIELD!', '#00aaff');
                break;
            case 'multi':
                player.multiShot = 300;
                spawnText(this.x, this.y, 'MULTI-SHOT!', '#ff6b6b');
                break;
            case 'health':
                if (G.lives < G.maxLives) G.lives++;
                spawnText(this.x, this.y, '+1 LIFE', '#ff4757');
                break;
            case 'bomb':
                // Clear all enemies
                enemies.forEach(e => {
                    spawnExplosion(e.x + e.w/2, e.y + e.h/2, '#ff8800', 40);
                });
                enemies = [];
                spawnText(this.x, this.y, '💥 BOMB!', '#ff8800');
                G.screenShake = 20;
                break;
        }
    }
}

// --- Particles ---
class Particle {
    constructor(x, y, color, size, speed, life) {
        this.x = x;
        this.y = y;
        this.color = color || '#fff';
        this.size = size || 4;
        const angle = Math.random() * Math.PI * 2;
        const spd = speed || (1 + Math.random() * 4);
        this.vx = Math.cos(angle) * spd;
        this.vy = Math.sin(angle) * spd - 0.5;
        this.life = life || 30 + Math.random() * 30;
        this.maxLife = this.life;
        this.alive = true;
        this.gravity = 0.05;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += this.gravity;
        this.life--;
        if (this.life <= 0) this.alive = false;
        this.size *= 0.98;
    }
    draw() {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(this.x, this.y, Math.max(0.5, this.size), 0, Math.PI*2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// --- Text popups ---
let floatingTexts = [];
class FloatingText {
    constructor(x, y, text, color) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color || '#fff';
        this.life = 60;
        this.maxLife = 60;
        this.vy = -1.5;
        this.alive = true;
    }
    update() {
        this.y += this.vy;
        this.life--;
        if (this.life <= 0) this.alive = false;
    }
    draw() {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 10;
        ctx.fillStyle = this.color;
        ctx.fillText(this.text, this.x, this.y);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
    }
}

function spawnText(x, y, text, color) {
    floatingTexts.push(new FloatingText(x, y, text, color));
}

// --- Helpers ---
function spawnExplosion(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        const c = color || '#ff6b6b';
        const size = 2 + Math.random() * 6;
        const speed = 1 + Math.random() * 5;
        particles.push(new Particle(x, y, c, size, speed, 20 + Math.random() * 30));
    }
    // Add some white core
    for (let i = 0; i < count/2; i++) {
        particles.push(new Particle(x, y, '#ffffff', 1 + Math.random() * 3, 1 + Math.random() * 3, 10 + Math.random() * 15));
    }
}

function spawnPowerup(x, y) {
    const types = ['rapid', 'shield', 'multi', 'health', 'bomb'];
    const weights = [25, 20, 20, 25, 10];
    let total = weights.reduce((a,b) => a+b, 0);
    let r = Math.random() * total;
    let type = 'rapid';
    for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) { type = types[i]; break; }
    }
    powerups.push(new Powerup(x, y, type));
}

// --- Stars background ---
function initStars() {
    stars = [];
    for (let i = 0; i < 150; i++) {
        stars.push({
            x: Math.random() * W,
            y: Math.random() * H,
            size: 0.5 + Math.random() * 2,
            speed: 0.2 + Math.random() * 0.8,
            brightness: 0.5 + Math.random() * 0.5
        });
    }
}
initStars();

function updateStars() {
    stars.forEach(s => {
        s.y += s.speed;
        if (s.y > H) {
            s.y = 0;
            s.x = Math.random() * W;
        }
    });
}

function drawStars() {
    stars.forEach(s => {
        ctx.globalAlpha = s.brightness * 0.8;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI*2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
}

// --- Spawning ---
function spawnEnemy() {
    if (!G.running || G.over) return;
    const x = 20 + Math.random() * (W - 40);
    const y = -30;
    let type = 'basic';
    const r = Math.random();
    const diff = G.difficulty;
    if (diff < 2) {
        type = 'basic';
    } else if (diff < 4) {
        if (r < 0.6) type = 'basic';
        else if (r < 0.85) type = 'fast';
        else type = 'shooter';
    } else if (diff < 7) {
        if (r < 0.35) type = 'basic';
        else if (r < 0.55) type = 'fast';
        else if (r < 0.75) type = 'shooter';
        else if (r < 0.9) type = 'tank';
        else type = 'shooter';
    } else {
        if (r < 0.2) type = 'basic';
        else if (r < 0.4) type = 'fast';
        else if (r < 0.6) type = 'shooter';
        else if (r < 0.85) type = 'tank';
        else type = 'shooter';
    }
    // Boss every 5 levels
    if (G.level % 5 === 0 && G.frame < 120 && enemies.length === 0) {
        type = 'boss';
    }
    enemies.push(new Enemy(x, y, type));
}

// --- Collision detection ---
function rectCollide(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
}

// --- Game loop ---
function update() {
    if (!G.running || G.paused || G.over) return;
    G.frame++;

    // Update difficulty
    G.difficulty = 1 + (G.score / 200);
    G.level = Math.floor(G.difficulty) + 1;

    // Spawning
    const spawnRate = Math.max(15, 60 - G.difficulty * 3);
    if (G.frame % Math.floor(spawnRate) === 0) {
        spawnEnemy();
        // Sometimes spawn extra
        if (G.difficulty > 5 && Math.random() < 0.3) spawnEnemy();
        if (G.difficulty > 10 && Math.random() < 0.3) spawnEnemy();
    }

    // Player
    if (player) {
        player.update();
        // Check player with powerups
        powerups.forEach(p => {
            if (!p.alive) return;
            if (player.x < p.x + p.size/2 && player.x + player.w > p.x - p.size/2 &&
                player.y < p.y + p.size/2 && player.y + player.h > p.y - p.size/2) {
                p.alive = false;
                p.apply();
                spawnExplosion(p.x, p.y, p.colors[p.type] || '#fff', 15);
            }
        });
    }

    // Bullets
    bullets.forEach(b => b.update());
    bullets = bullets.filter(b => b.alive);

    // Enemy bullets
    enemyBullets.forEach(b => b.update());
    enemyBullets = enemyBullets.filter(b => b.alive);

    // Enemies
    enemies.forEach(e => e.update());
    enemies = enemies.filter(e => e.alive);

    // Powerups
    powerups.forEach(p => p.update());
    powerups = powerups.filter(p => p.alive);

    // Particles
    particles.forEach(p => p.update());
    particles = particles.filter(p => p.alive);

    // Floating texts
    floatingTexts.forEach(t => t.update());
    floatingTexts = floatingTexts.filter(t => t.alive);

    // Stars
    updateStars();

    // --- Collisions ---
    // Player bullets vs enemies
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (!b.alive) continue;
        for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (!e.alive) continue;
            if (b.x > e.x && b.x < e.x + e.w && b.y > e.y && b.y < e.y + e.h) {
                b.alive = false;
                e.takeDamage(1);
                // small hit particles
                spawnExplosion(b.x, b.y, '#ffaa00', 5);
                G.screenShake = Math.max(G.screenShake, 2);
                break;
            }
        }
    }
    // Remove dead enemies
    enemies = enemies.filter(e => e.alive);

    // Enemy bullets vs player
    if (player) {
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            const b = enemyBullets[i];
            if (!b.alive) continue;
            if (b.x > player.x && b.x < player.x + player.w &&
                b.y > player.y && b.y < player.y + player.h) {
                b.alive = false;
                player.hit();
                G.screenShake = 10;
            }
        }
        enemyBullets = enemyBullets.filter(b => b.alive);

        // Enemy vs player collision
        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            if (!e.alive) continue;
            if (player.x < e.x + e.w && player.x + player.w > e.x &&
                player.y < e.y + e.h && player.y + player.h > e.y) {
                // damage enemy and player
                e.alive = false;
                spawnExplosion(e.x + e.w/2, e.y + e.h/2, e.color, 30);
                player.hit();
                G.screenShake = 10;
                break;
            }
        }
        enemies = enemies.filter(e => e.alive);
    }

    // Screen shake decay
    if (G.screenShake > 0) G.screenShake *= 0.9;
    if (G.screenShake < 0.1) G.screenShake = 0;

    // Update HUD
    updateHUD();
}

function draw() {
    ctx.clearRect(0, 0, W, H);

    // Screen shake
    let shakeX = 0, shakeY = 0;
    if (G.screenShake > 0.5) {
        shakeX = (Math.random() - 0.5) * G.screenShake * 2;
        shakeY = (Math.random() - 0.5) * G.screenShake * 2;
        ctx.save();
        ctx.translate(shakeX, shakeY);
    }

    // Background
    const grad = ctx.createRadialGradient(W/2, H/2, 100, W/2, H/2, Math.max(W,H));
    grad.addColorStop(0, '#0a0a2a');
    grad.addColorStop(1, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Stars
    drawStars();

    // Powerups
    powerups.forEach(p => p.draw());

    // Particles (behind entities)
    particles.forEach(p => p.draw());

    // Enemies
    enemies.forEach(e => e.draw());

    // Player
    if (player) player.draw();

    // Bullets
    bullets.forEach(b => b.draw());
    enemyBullets.forEach(b => b.draw());

    // Floating texts
    floatingTexts.forEach(t => t.draw());

    if (G.screenShake > 0.5) {
        ctx.restore();
    }
}

function updateHUD() {
    scoreEl.textContent = 'Score: ' + G.score;
    highScoreEl.textContent = 'High: ' + G.highScore;
    levelEl.textContent = 'Level: ' + G.level;
    const hearts = '❤️'.repeat(Math.min(G.lives, G.maxLives)) + '🖤'.repeat(Math.max(0, G.maxLives - G.lives));
    livesEl.textContent = 'Lives: ' + hearts;
    let status = '';
    if (player) {
        if (player.rapidFire > 0) status += '⚡Rapid ';
        if (player.shield > 0) status += '🛡️Shield ';
        if (player.multiShot > 0) status += '✦Multi ';
        if (player.healthBoost > 0) status += '❤️+HP ';
    }
    powerupStatusEl.textContent = status || '';
}

// --- Game control ---
function startGame() {
    if (G.started) return;
    G.started = true;
    G.running = true;
    G.over = false;
    G.paused = false;
    G.score = 0;
    G.lives = 3;
    G.level = 1;
    G.difficulty = 1;
    G.combo = 0;
    G.frame = 0;
    G.screenShake = 0;
    player = new Player();
    bullets = [];
    enemies = [];
    enemyBullets = [];
    particles = [];
    powerups = [];
    floatingTexts = [];
    startScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';
    pauseOverlay.style.display = 'none';
    updateHUD();
    G.highScore = parseInt(localStorage.getItem('spaceShooterHighScore')) || 0;
    highScoreEl.textContent = 'High: ' + G.highScore;
}

function gameOver() {
    G.over = true;
    G.running = false;
    if (G.score > G.highScore) {
        G.highScore = G.score;
        localStorage.setItem('spaceShooterHighScore', G.highScore.toString());
    }
    finalScoreEl.textContent = G.score;
    finalHighScoreEl.textContent = G.highScore;
    gameOverScreen.style.display = 'flex';
}

function togglePause() {
    if (!G.running || G.over) return;
    G.paused = !G.paused;
    pauseOverlay.style.display = G.paused ? 'flex' : 'none';
}

// --- Game loop ---
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// --- Event listeners ---
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', () => {
    gameOverScreen.style.display = 'none';
    startGame();
});

// --- Start the loop ---
gameLoop();

// --- Resize handling ---
window.addEventListener('resize', () => {
    resizeCanvas();
    // reposition player if needed
    if (player) {
        player.x = Math.min(player.x, W - player.w);
        player.y = Math.min(player.y, H - player.h);
    }
});

// Initial HUD
highScoreEl.textContent = 'High: ' + (parseInt(localStorage.getItem('spaceShooterHighScore')) || 0);
updateHUD();

console.log('🚀 Space Shooter loaded!');
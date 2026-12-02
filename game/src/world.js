// NEON VOID — rules and state, no drawing and no browser in it: the ship, its bullets, the
// three enemy kinds, particles, score orbs, power-ups, waves, combo, score and lives. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react
// (sound, announcements) without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.
import { BULLET, COMBO, ENEMY_STATS, FIELD, KIND, LIVES, ORB, PLAYER, POOL, POWERUP, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_ORB = 4;
export const EVENT_WAVE = 8;
export const EVENT_OVER = 16;
export const EVENT_POWERUP = 32;
export const EVENT_SHOOT = 64;
export const EVENT_SHIELD = 128;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const player = { x: FIELD.width / 2, y: FIELD.height - 90, invulnerable: 0, spread: 0, shield: 0, fireTimer: 0, trailTimer: 0 };
  const bullets = [];
  for (let i = 0; i < POOL.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  const enemies = [];
  for (let i = 0; i < POOL.enemies; i += 1) enemies.push({ active: false, kind: KIND.DRIFTER, x: 0, y: 0, vx: 0, vy: 0, hp: 1, radius: 18, phase: 0 });
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  const orbs = [];
  for (let i = 0; i < POOL.orbs; i += 1) orbs.push({ active: false, x: 0, y: 0, vy: 0 });
  const texts = [];
  for (let i = 0; i < POOL.texts; i += 1) texts.push({ active: false, x: 0, y: 0, life: 0, value: '', color: '#ffffff', size: 20 });
  const powerups = [];
  for (let i = 0; i < POOL.powerups; i += 1) powerups.push({ active: false, x: 0, y: 0, vy: 0, kind: 'spread' });
  const stars = [];
  for (let i = 0; i < 90; i += 1) stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, size: 0.6 + random() * 1.8, speed: 12 + random() * 36, twinkle: random() * Math.PI * 2 });

  const state = { player, bullets, enemies, particles, orbs, texts, powerups, stars, score: 0, lives: LIVES, wave: 1, combo: 0, comboTimer: 0, kills: 0, toSpawn: 0, spawnTimer: 0, banner: 0, shake: 0, flash: 0, elapsed: 0 };

  function multiplier() {
    return 1 + Math.min(COMBO.maxLevel, Math.floor(state.combo / COMBO.perLevel));
  }

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.maxLife = 0.4 + random() * 0.5;
      p.life = p.maxLife;
      p.size = 1.5 + random() * 3;
      p.color = color;
    }
  }

  function floatText(x, y, value, color, size) {
    const t = free(texts);
    if (t === null) return;
    t.active = true;
    t.x = x;
    t.y = y;
    t.life = 0.9;
    t.value = value;
    t.color = color;
    t.size = size;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height - 90;
    player.invulnerable = 0;
    player.spread = 0;
    player.shield = 0;
    player.fireTimer = 0;
    player.trailTimer = 0;
    for (const b of bullets) b.active = false;
    for (const e of enemies) e.active = false;
    for (const p of particles) p.active = false;
    for (const o of orbs) o.active = false;
    for (const t of texts) t.active = false;
    for (const u of powerups) u.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.kills = 0;
    state.toSpawn = WAVE.baseCount;
    state.spawnTimer = 1.2;
    state.banner = 2;
    state.shake = 0;
    state.flash = 0;
    state.elapsed = 0;
  }

  function spawnEnemy() {
    const e = free(enemies);
    if (e === null) return;
    const roll = random();
    let kind = KIND.DRIFTER;
    if (state.wave >= 3 && roll < 0.18) kind = KIND.BULWARK;
    else if (state.wave >= 2 && roll < 0.5) kind = KIND.DARTER;
    const stats = ENEMY_STATS[kind];
    e.active = true;
    e.kind = kind;
    e.x = 40 + random() * (FIELD.width - 80);
    e.y = -40;
    e.vx = 0;
    e.vy = stats.speed + stats.perWave * (state.wave - 1) + random() * 24;
    e.hp = stats.hp;
    e.radius = stats.radius;
    e.phase = random() * Math.PI * 2;
  }

  function fire() {
    const angles = player.spread > 0 ? [-0.16, 0, 0.16] : [0];
    for (let i = 0; i < angles.length; i += 1) {
      const b = free(bullets);
      if (b === null) return;
      b.active = true;
      b.x = player.x;
      b.y = player.y - PLAYER.radius;
      b.vx = Math.sin(angles[i]) * BULLET.speed;
      b.vy = -Math.cos(angles[i]) * BULLET.speed;
    }
  }

  function killEnemy(e, events) {
    const stats = ENEMY_STATS[e.kind];
    const color = e.kind === KIND.DRIFTER ? '#ff5fa2' : e.kind === KIND.DARTER ? '#ffb02e' : '#ff5a3c';
    burst(e.x, e.y, color, 16, 260);
    burst(e.x, e.y, '#ffffff', 6, 140);
    const gained = stats.score * multiplier();
    state.score += gained;
    floatText(e.x, e.y, `+${gained}`, '#ffffff', 20);
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO.window;
    const orb = free(orbs);
    if (orb !== null) {
      orb.active = true;
      orb.x = e.x;
      orb.y = e.y;
      orb.vy = ORB.speed;
    }
    if (random() < POWERUP.dropChance) {
      const u = free(powerups);
      if (u !== null) {
        u.active = true;
        u.x = e.x;
        u.y = e.y;
        u.vy = POWERUP.speed;
        u.kind = random() < 0.5 ? 'spread' : 'shield';
      }
    }
    e.active = false;
    return events | EVENT_KILL;
  }

  /**
   * One fixed step. `input` is { mx, my, tx, ty, hasTarget, firing }: keyboard direction
   * (-1, 0, 1) on each axis, or a mouse target in field coordinates to steer toward, and
   * whether the fire button is held. With `harmless` set (the title screen's backdrop)
   * enemies drift but nothing touches the player and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.banner > 0) state.banner -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.spread > 0) player.spread = Math.max(0, player.spread - dt);
    if (player.fireTimer > 0) player.fireTimer -= dt;

    // Steering: the mouse target wins when the pointer moved; otherwise the keys.
    let vx = 0;
    let vy = 0;
    if (input.hasTarget) {
      const dx = input.tx - player.x;
      const dy = input.ty - player.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 6) {
        vx = (dx / d) * PLAYER.speed;
        vy = (dy / d) * PLAYER.speed;
      }
    } else {
      vx = input.mx * PLAYER.speed;
      vy = input.my * PLAYER.speed;
    }
    player.x = Math.min(FIELD.width - 28, Math.max(28, player.x + vx * dt));
    player.y = Math.min(FIELD.height - 40, Math.max(70, player.y + vy * dt));

    // Engine trail.
    player.trailTimer -= dt;
    if (player.trailTimer <= 0) {
      player.trailTimer = 0.03;
      const p = free(particles);
      if (p !== null) {
        p.active = true;
        p.x = player.x + (random() - 0.5) * 8;
        p.y = player.y + PLAYER.radius;
        p.vx = (random() - 0.5) * 30;
        p.vy = 90 + random() * 60;
        p.maxLife = 0.3;
        p.life = 0.3;
        p.size = 2 + random() * 2;
        p.color = '#4ef0ff';
      }
    }

    // Firing.
    if (!harmless && input.firing && player.fireTimer <= 0) {
      fire();
      player.fireTimer = PLAYER.fireInterval;
      events |= EVENT_SHOOT;
    }

    // Spawning and wave flow.
    if (!harmless) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.toSpawn > 0) {
        spawnEnemy();
        state.toSpawn -= 1;
        state.spawnTimer = Math.max(WAVE.minInterval, WAVE.spawnInterval - state.wave * 0.05);
      }
      let alive = 0;
      for (const e of enemies) if (e.active) alive += 1;
      if (state.toSpawn === 0 && alive === 0) {
        const bonus = WAVE.bonus * state.wave;
        state.score += bonus;
        floatText(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE BONUS +${bonus}`, '#ffd94a', 28);
        state.wave += 1;
        state.toSpawn = WAVE.baseCount + WAVE.perWave * (state.wave - 1);
        state.spawnTimer = 1.5;
        state.banner = 2.5;
        events |= EVENT_WAVE;
      }
    } else {
      // Title backdrop: a slow drift of shapes, no scoring.
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnEnemy();
        state.spawnTimer = 1.1;
      }
    }

    // Bullets.
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -24 || b.x < -24 || b.x > FIELD.width + 24) b.active = false;
    }

    // Enemies: drift down, darters home toward the player, all wobble.
    for (const e of enemies) {
      if (!e.active) continue;
      e.phase += dt * 2;
      if (e.kind === KIND.DARTER && !harmless) {
        const dx = player.x - e.x;
        e.vx += Math.max(-1, Math.min(1, dx * 0.02)) * 260 * dt;
        e.vx = Math.max(-140, Math.min(140, e.vx));
      } else if (e.kind === KIND.DRIFTER) {
        e.vx = Math.sin(e.phase) * 46;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y > FIELD.height + 70) e.active = false;
    }

    // Bullet hits.
    for (const b of bullets) {
      if (!b.active) continue;
      for (const e of enemies) {
        if (!e.active) continue;
        const rr = BULLET.radius + e.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.active = false;
          e.hp -= 1;
          burst(b.x, b.y, '#7df9ff', 3, 120);
          if (e.hp <= 0 && !harmless) events = killEnemy(e, events);
          else if (e.hp <= 0) e.active = false;
          break;
        }
      }
    }

    // Player collisions.
    if (!harmless) {
      for (const e of enemies) {
        if (!e.active) continue;
        const rr = PLAYER.radius + e.radius - 4;
        if (dist2(player.x, player.y, e.x, e.y) >= rr * rr) continue;
        if (player.shield > 0) {
          player.shield = 0;
          events = killEnemy(e, events);
          state.flash = 0.25;
          events |= EVENT_SHIELD;
          continue;
        }
        if (player.invulnerable > 0) continue;
        events = killEnemy(e, events);
        state.lives -= 1;
        state.combo = 0;
        state.comboTimer = 0;
        player.invulnerable = PLAYER.invulnerable;
        state.shake = 0.45;
        state.flash = 0.4;
        burst(player.x, player.y, '#ff4d6d', 22, 320);
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }

    // Orbs: fall, then collect.
    for (const o of orbs) {
      if (!o.active) continue;
      o.y += o.vy * dt;
      if (o.y > FIELD.height + 20) {
        o.active = false;
        continue;
      }
      if (harmless) continue;
      const rr = PLAYER.radius + ORB.radius + 6;
      if (dist2(player.x, player.y, o.x, o.y) < rr * rr) {
        o.active = false;
        const gained = ORB.points * multiplier();
        state.score += gained;
        floatText(o.x, o.y - 10, `+${gained}`, '#ffd94a', 16);
        burst(o.x, o.y, '#ffd94a', 5, 120);
        events |= EVENT_ORB;
      }
    }

    // Power-ups: fall, then collect.
    for (const u of powerups) {
      if (!u.active) continue;
      u.y += u.vy * dt;
      if (u.y > FIELD.height + 20) {
        u.active = false;
        continue;
      }
      if (harmless) continue;
      const rr = PLAYER.radius + POWERUP.radius + 6;
      if (dist2(player.x, player.y, u.x, u.y) < rr * rr) {
        u.active = false;
        if (u.kind === 'spread') {
          player.spread = PLAYER.spreadSeconds;
          floatText(player.x, player.y - 30, 'SPREAD SHOT!', '#7dff5e', 22);
        } else {
          player.shield = 1;
          floatText(player.x, player.y - 30, 'SHIELD UP!', '#5e8bff', 22);
        }
        events |= EVENT_POWERUP;
      }
    }

    // Particles and floating texts age out.
    for (const p of particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    for (const t of texts) {
      if (!t.active) continue;
      t.y -= 42 * dt;
      t.life -= dt;
      if (t.life <= 0) t.active = false;
    }
    return events;
  }

  reset();
  return { state, reset, step, multiplier };
}

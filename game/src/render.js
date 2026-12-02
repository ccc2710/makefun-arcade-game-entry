// NEON VOID — drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Neon glow, a starfield, particles and the HUD. Text that holds a number is
// rebuilt only when the number changes, so a frame allocates nothing.
import { COMBO, FIELD, FONT, KIND, LIVES, PALETTE, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 800, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 18;
const LIFE_GAP = 10;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Convert a client (mouse) point to playfield coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glow(color, blur) {
    context.shadowColor = color;
    context.shadowBlur = blur;
  }

  function noGlow() {
    context.shadowBlur = 0;
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Nebula blobs.
    const nebulae = [
      [300, 170, 260, PALETTE.nebulaA],
      [1020, 300, 300, PALETTE.nebulaB],
      [640, 620, 280, PALETTE.nebulaC],
    ];
    for (const [x, y, r, color] of nebulae) {
      const g = context.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(4,5,14,0)');
      context.fillStyle = g;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Starfield, drifting down slowly, twinkling.
    for (const s of state.stars) {
      const y = (s.y + state.elapsed * s.speed) % FIELD.height;
      const a = 0.35 + 0.65 * Math.abs(Math.sin(state.elapsed * 1.5 + s.twinkle));
      context.globalAlpha = a;
      context.fillStyle = '#cfe4ff';
      context.fillRect(s.x, y, s.size, s.size);
    }
    context.globalAlpha = 1;
  }

  function drawShip(x, y, color, radius, angle) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    glow(color, 18);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, -radius);
    context.lineTo(radius * 0.85, radius * 0.8);
    context.lineTo(0, radius * 0.35);
    context.lineTo(-radius * 0.85, radius * 0.8);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipCore;
    context.beginPath();
    context.moveTo(0, -radius * 0.45);
    context.lineTo(radius * 0.35, radius * 0.45);
    context.lineTo(-radius * 0.35, radius * 0.45);
    context.closePath();
    context.fill();
    context.restore();
    noGlow();
  }

  function drawEnemy(e) {
    const color = e.kind === KIND.DRIFTER ? PALETTE.drifter : e.kind === KIND.DARTER ? PALETTE.darter : PALETTE.bulwark;
    context.save();
    context.translate(e.x, e.y);
    context.rotate(e.phase * 0.4);
    glow(color, 16);
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = 2.5;
    context.globalAlpha = 0.25;
    context.beginPath();
    if (e.kind === KIND.DRIFTER) context.rect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
    else if (e.kind === KIND.DARTER) {
      context.moveTo(0, e.radius);
      context.lineTo(e.radius, -e.radius * 0.7);
      context.lineTo(-e.radius, -e.radius * 0.7);
      context.closePath();
    } else {
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        if (i === 0) context.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        else context.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
      }
      context.closePath();
    }
    context.fill();
    context.globalAlpha = 1;
    context.stroke();
    context.restore();
    noGlow();
    // Bulwark health pips.
    if (e.kind === KIND.BULWARK) {
      for (let i = 0; i < 3; i += 1) {
        context.fillStyle = i < e.hp ? PALETTE.bulwark : PALETTE.muted;
        context.beginPath();
        context.arc(e.x - 14 + i * 14, e.y + e.radius + 10, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawField(state) {
    drawBackground(state);
    // Screen shake while the player is reeling from a hit.
    if (state.shake > 0) {
      const m = state.shake * 14;
      context.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    // Additive glow pass: bullets, particles, orbs.
    context.globalCompositeOperation = 'lighter';
    for (const b of state.bullets) {
      if (!b.active) continue;
      glow(PALETTE.bullet, 12);
      context.fillStyle = PALETTE.bullet;
      context.beginPath();
      context.arc(b.x, b.y, 4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(b.x, b.y, 1.8, 0, Math.PI * 2);
      context.fill();
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const o of state.orbs) {
      if (!o.active) continue;
      const pulse = 1 + 0.25 * Math.sin(state.elapsed * 8 + o.x);
      glow(PALETTE.orb, 14);
      context.fillStyle = PALETTE.orb;
      context.beginPath();
      context.arc(o.x, o.y, 9 * pulse, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff7cc';
      context.beginPath();
      context.arc(o.x, o.y, 4 * pulse, 0, Math.PI * 2);
      context.fill();
    }
    context.globalCompositeOperation = 'source-over';
    noGlow();

    for (const e of state.enemies) if (e.active) drawEnemy(e);

    for (const u of state.powerups) {
      if (!u.active) continue;
      const color = u.kind === 'spread' ? PALETTE.spread : PALETTE.shield;
      glow(color, 14);
      context.fillStyle = color;
      context.beginPath();
      context.arc(u.x, u.y, 13, 0, Math.PI * 2);
      context.fill();
      noGlow();
      text(u.kind === 'spread' ? 'S' : 'H', u.x, u.y + 6, 16, '#04050e', 'center', 'bold');
    }

    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawShip(player.x, player.y, PALETTE.ship, PLAYER.radius, 0);
      if (player.shield > 0) {
        glow(PALETTE.shield, 16);
        context.strokeStyle = PALETTE.shield;
        context.lineWidth = 2.5;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius + 10, 0, Math.PI * 2);
        context.stroke();
        noGlow();
      }
    }

    // Floating score texts.
    for (const t of state.texts) {
      if (!t.active) continue;
      context.globalAlpha = Math.max(0, Math.min(1, t.life / 0.5));
      text(t.value, t.x, t.y, t.size, t.color, 'center', 'bold');
    }
    context.globalAlpha = 1;

    // Hit flash.
    if (state.flash > 0) {
      context.globalAlpha = state.flash * 0.5;
      context.fillStyle = PALETTE.danger;
      context.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
      context.globalAlpha = 1;
    }

    // Wave banner.
    if (state.banner > 0) {
      context.globalAlpha = Math.min(1, state.banner);
      glow(PALETTE.ship, 24);
      text(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 60, 54, PALETTE.text, 'center', 'bold');
      noGlow();
      context.globalAlpha = 1;
    }
  }

  function drawHud(state, world) {
    context.textBaseline = 'top';
    // Lives, top left, as little ships.
    text('LIVES', 24, 18, 18, PALETTE.muted, 'left', 'bold');
    for (let life = 0; life < LIVES; life += 1) {
      if (life < state.lives) drawShip(52 + life * (LIFE_SIZE + LIFE_GAP), 56, PALETTE.ship, 9, 0);
      else {
        context.strokeStyle = PALETTE.muted;
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(52 + life * (LIFE_SIZE + LIFE_GAP), 56, 7, 0, Math.PI * 2);
        context.stroke();
      }
    }
    // Score, top centre.
    text(scoreLabel(state.score), FIELD.width / 2, 14, 34, PALETTE.text, 'center', 'bold');
    if (state.combo >= COMBO.perLevel) {
      const mult = world.multiplier();
      text(comboLabel(mult), FIELD.width / 2, 52, 20, PALETTE.orb, 'center', 'bold');
    }
    // Wave, top right.
    text(waveLabel(state.wave), FIELD.width - 24, 18, 26, PALETTE.text, 'right', 'bold');
    // Active power-ups, bottom left.
    let py = FIELD.height - 34;
    if (state.player.spread > 0) {
      text(`SPREAD ${Math.ceil(state.player.spread)}s`, 24, py, 18, PALETTE.spread, 'left', 'bold');
      py -= 26;
    }
    if (state.player.shield > 0) {
      text('SHIELD', 24, py, 18, PALETTE.shield, 'left', 'bold');
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,18,38,0.92)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.ship;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    glow(accent || PALETTE.ship, 20);
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center', 'bold');
    noGlow();
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.orb, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Blast the void shapes. Grab the gold orbs. Chain kills for combo.',
    'Move with mouse or WASD / arrows. Hold click or Space to fire. P pauses.',
    'Pink squares drift. Orange triangles dive at you. Red hexagons take 3 hits.',
    '',
  ];
  const PAUSED_LINES = ['The void will wait for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, world) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('NEON VOID', TITLE_LINES, 'Press Space or click to launch');
      return;
    }
    drawHud(state, world);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again', PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}

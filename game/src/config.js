// NEON VOID — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 470,
  fireInterval: 0.16,
  invulnerable: 1.5,
  spreadSeconds: 10,
};

export const LIVES = 3;

export const BULLET = { speed: 760, radius: 4 };

export const KIND = { DRIFTER: 0, DARTER: 1, BULWARK: 2 };

/** Per enemy kind: hp, radius, score, base fall speed, extra speed per wave. */
export const ENEMY_STATS = [
  { hp: 1, radius: 18, score: 50, speed: 95, perWave: 9 },
  { hp: 1, radius: 15, score: 80, speed: 165, perWave: 12 },
  { hp: 3, radius: 27, score: 150, speed: 58, perWave: 5 },
];

export const WAVE = {
  baseCount: 7,
  perWave: 3,
  spawnInterval: 0.85,
  minInterval: 0.32,
  bonus: 100,
};

export const ORB = { radius: 9, speed: 130, points: 25 };
export const POWERUP = { radius: 13, speed: 110, dropChance: 0.09 };

/** Combo: each kill refreshes the window; every `perLevel` kills raise the multiplier, up to maxLevel. */
export const COMBO = { window: 3, perLevel: 4, maxLevel: 4 };

export const POOL = { bullets: 96, enemies: 56, particles: 320, orbs: 56, texts: 28, powerups: 8 };

export const PALETTE = {
  backdrop: '#04050e',
  nebulaA: '#1b2a6b',
  nebulaB: '#5b1b6b',
  nebulaC: '#0b4b5b',
  ship: '#4ef0ff',
  shipCore: '#e8feff',
  bullet: '#7df9ff',
  drifter: '#ff5fa2',
  darter: '#ffb02e',
  bulwark: '#ff5a3c',
  orb: '#ffd94a',
  spread: '#7dff5e',
  shield: '#5e8bff',
  panel: '#0d1226',
  text: '#eef4ff',
  muted: '#8b93b8',
  danger: '#ff4d6d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-void.best';

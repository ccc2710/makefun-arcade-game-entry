// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot, so the frame
// is what a short game really looks like and the same seed always gives the same frame. The
// play pilot chases the nearest enemy and fires the whole time; the end pilot drifts, barely
// fires, and is caught out once the shapes speed up, as a hurried player is.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** The input the autopilot gives the world this step. */
function pilotInput(state, fire, homeY) {
  let target = null;
  for (const e of state.enemies) {
    if (!e.active) continue;
    if (target === null || e.y > target.y) target = e;
  }
  const tx = target === null ? FIELD.width / 2 : target.x;
  const ty = target === null ? homeY : Math.min(homeY, target.y + 260);
  return { mx: 0, my: 0, tx, ty, hasTarget: true, firing: fire };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const homeY = FIELD.height - 90;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { mx: 0, my: 0, tx: 0, ty: 0, hasTarget: false, firing: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const weak = name === 'end';
  let stepCount = 0;
  for (let i = 0; i < limit / STEP; i += 1) {
    stepCount += 1;
    const input = weak
      ? { mx: 0, my: 0, tx: FIELD.width / 2 + Math.sin(stepCount * SAMPLE * 0.5) * 120, ty: homeY, hasTarget: true, firing: stepCount % 30 === 0 }
      : pilotInput(world.state, true, homeY);
    if (world.step(STEP, input, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}

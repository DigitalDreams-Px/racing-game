// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by the same autopilot
// the AI uses, so the frame is what a real race looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { TRACK } from './track.js';

const START_STEPS = Math.floor(0.5 / STEP);
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 300;
const SAMPLE = STEP;

/** The player autopilot: full pace for the play scene, a hesitant one for the end scene. */
function autoSkill(name) {
  return name === 'end' ? { skill: 0.86 } : { skill: 1 };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best race time to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title scene: cars on the grid, lights about to go out.
    for (let i = 0; i < START_STEPS; i += 1) world.step({ steer: 0, throttle: 0, brake: false }, null);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const skill = autoSkill(name);
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    const events = world.step({ steer: 0, throttle: 0, brake: false }, skill);
    if (name === 'end' && (events & EVENT_FINISH) && world.player().finished) break;
    if (name === 'play' && world.player().maxProgress > TRACK.length * 0.9) break;
  }
  const over = world.player().finished || world.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.player().finishMs ?? 0 };
}

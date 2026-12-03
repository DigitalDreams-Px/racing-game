// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, countdown, play, paused and race over.
//
// ?seed=N fixes the scenery and the rivals. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

// ---- tiny WebAudio sound: engine hum, countdown beeps and a finish jingle. No assets. ----
let audio = null;
function ensureAudio() {
  if (audio) return audio;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    audio = { ctx, osc, gain };
  } catch {
    audio = null;
  }
  return audio;
}
function beep(freq, when, dur = 0.12) {
  const a = ensureAudio();
  if (!a) return;
  try {
    const o = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, a.ctx.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, a.ctx.currentTime + when + dur);
    o.connect(g);
    g.connect(a.ctx.destination);
    o.start(a.ctx.currentTime + when);
    o.stop(a.ctx.currentTime + when + dur + 0.02);
  } catch {
    // Sound is garnish; a blocked AudioContext never stops the race.
  }
}
function engineHum(speed) {
  const a = audio;
  if (!a) return;
  try {
    a.osc.frequency.value = 55 + speed * 0.35;
    a.gain.gain.value = 0.035;
  } catch {
    // Ignore.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastCount = 4;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    ensureAudio();
    world.reset();
    accumulator = 0;
    lastCount = 4;
    screen = SCREEN_COUNTDOWN;
    input.clearPressed();
    announce('Race starting. Three laps.');
  }

  function finishRace() {
    screen = SCREEN_OVER;
    const player = world.player();
    if (player.finishMs && (!best || player.finishMs < best)) {
      best = player.finishMs;
      saveBest(best);
    }
    const pos = world.positionOf(player);
    announce(`Race over. You finished ${pos === 1 ? 'first' : pos === 2 ? 'second' : pos === 3 ? 'third' : 'fourth'}.`);
    input.clearPressed();
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (input.action(ACTION_RESTART) && screen !== SCREEN_TITLE) {
      startRace();
    } else if (screen === SCREEN_TITLE) {
      if (input.action(ACTION_CONFIRM)) startRace();
    } else if (screen === SCREEN_COUNTDOWN) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        world.step(input.read(), null);
      }
      const n = Math.ceil(world.countdownMs / 1000);
      if (n !== lastCount && n > 0) {
        lastCount = n;
        beep(440, 0);
      }
      if (world.racing) {
        beep(880, 0, 0.3);
        screen = SCREEN_PLAY;
        announce('Go! Three laps.');
      }
    } else if (screen === SCREEN_PLAY) {
      if (input.action(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
        input.clearPressed();
      } else {
        accumulator += dt;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const events = world.step(input.read(), null);
          if (events & EVENT_LAP) announce(`Lap ${world.player().lap} of 3.`);
          if (events & EVENT_FINISH) finishRace();
        }
        engineHum(world.player().speed);
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.action(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        announce('Racing.');
        input.clearPressed();
      }
    } else if (screen === SCREEN_OVER) {
      engineHum(0);
      if (input.action(ACTION_CONFIRM)) startRace();
    }
    renderer.draw(world, screen, best);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

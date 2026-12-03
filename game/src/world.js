// The race itself: cars, arcade physics, laps, positions and the AI rivals. Everything
// advances in fixed STEP slices, so a seed always replays the same race.
import { CAR, FIELD, RIVALS, STEP, TOTAL_LAPS } from './config.js';
import { createRandom } from './random.js';
import { buildScenery, curvatureAhead, nearestSample, pointAhead, TRACK } from './track.js';

export const EVENT_FINISH = 1;
export const EVENT_LAP = 2;

/** Grid slots behind the start line: player last, so the race starts as a chase. */
const GRID = [
  { dx: -46, dy: -26 },
  { dx: -46, dy: 26 },
  { dx: -92, dy: -26 },
  { dx: -92, dy: 26 },
];

function makeCar(spec, slot) {
  const start = TRACK.samples[TRACK.startIndex];
  const angle = start.angle;
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  return {
    name: spec.name,
    color: spec.color,
    isPlayer: spec.isPlayer,
    topSpeed: spec.topSpeed,
    offset: spec.offset ?? 0,
    skill: spec.skill ?? 1,
    x: start.x + Math.cos(angle) * slot.dx + nx * slot.dy,
    y: start.y + Math.sin(angle) * slot.dx + ny * slot.dy,
    angle,
    vx: 0,
    vy: 0,
    speed: 0,
    sampleIndex: TRACK.startIndex,
    offTrack: false,
    /** Distance raced along the loop, unwrapped (can exceed one lap). */
    progress: 0,
    /** Best progress so far: laps never go backwards. */
    maxProgress: 0,
    lap: 1,
    lapStart: 0,
    lastLapMs: null,
    bestLapMs: null,
    finished: false,
    finishMs: null,
    /** Steering/throttle the driver (human or AI) asked for this step. */
    steer: 0,
    throttle: 0,
    brake: false,
  };
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const scenery = buildScenery(random);
  const world = {
    seed,
    timeMs: 0,
    countdownMs: 0,
    racing: false,
    over: false,
    cars: [],
    scenery,
    events: 0,
  };

  world.reset = function reset() {
    world.timeMs = 0;
    world.countdownMs = 3000;
    world.racing = false;
    world.over = false;
    world.events = 0;
    const specs = [
      { name: RIVALS[0].name, color: RIVALS[0].color, topSpeed: RIVALS[0].topSpeed, offset: RIVALS[0].offset, skill: RIVALS[0].skill },
      { name: RIVALS[1].name, color: RIVALS[1].color, topSpeed: RIVALS[1].topSpeed, offset: RIVALS[1].offset, skill: RIVALS[1].skill },
      { name: RIVALS[2].name, color: RIVALS[2].color, topSpeed: RIVALS[2].topSpeed, offset: RIVALS[2].offset, skill: RIVALS[2].skill },
      { name: 'You', color: '#e63946', isPlayer: true, topSpeed: CAR.topSpeed, offset: 0, skill: 1 },
    ];
    world.cars = specs.map((spec, i) => makeCar(spec, GRID[i]));
  };

  world.reset();

  /** Steer one car toward a point `ahead` pixels up the track (AI and autopilot share this). */
  function driveToward(car, ahead, speedCap) {
    const target = pointAhead(car.sampleIndex, ahead, car.offset);
    const want = Math.atan2(target.y - car.y, target.x - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    car.steer = Math.max(-1, Math.min(1, diff * 2.2));
    const turn = Math.abs(curvatureAhead(car.sampleIndex, 150));
    const cornerCap = 520 - Math.min(260, turn * 620);
    const cap = Math.min(speedCap, cornerCap);
    car.throttle = car.speed < cap ? 1 : 0;
    car.brake = car.speed > cap + 40;
  }

  /** The AI rivals, each with its own pace and line. */
  function driveAI(car) {
    const look = 60 + car.speed * 0.45;
    driveToward(car, look, car.topSpeed * car.skill);
  }

  /** One fixed step. `input` is {steer, throttle, brake} for the player; rivals drive themselves. */
  world.step = function step(input, autoPlayer) {
    world.events = 0;
    if (world.countdownMs > 0) {
      world.countdownMs -= STEP * 1000;
      if (world.countdownMs <= 0) {
        world.countdownMs = 0;
        world.racing = true;
      }
      return world.events;
    }
    if (world.over) return world.events;
    world.timeMs += STEP * 1000;

    for (const car of world.cars) {
      if (car.finished) continue;
      if (car.isPlayer) {
        if (autoPlayer) driveToward(car, 60 + car.speed * 0.45, car.topSpeed * (autoPlayer.skill ?? 1));
        else {
          car.steer = input.steer;
          car.throttle = input.throttle;
          car.brake = input.brake;
        }
      } else {
        driveAI(car);
      }
      stepCar(car);
    }
    collideCars(world.cars);

    // Lap bookkeeping, from unwrapped progress along the loop.
    for (const car of world.cars) {
      const lap = Math.min(TOTAL_LAPS, Math.floor(car.maxProgress / TRACK.length) + 1);
      if (lap > car.lap) {
        car.lastLapMs = world.timeMs - car.lapStart;
        if (car.bestLapMs === null || car.lastLapMs < car.bestLapMs) car.bestLapMs = car.lastLapMs;
        car.lap = lap;
        car.lapStart = world.timeMs;
        if (car.isPlayer) world.events |= EVENT_LAP;
      }
      if (!car.finished && car.maxProgress >= TOTAL_LAPS * TRACK.length) {
        car.finished = true;
        car.finishMs = world.timeMs;
        if (car.isPlayer) world.events |= EVENT_FINISH;
      }
    }
    if (world.cars.every((c) => c.finished)) world.over = true;
    return world.events;
  };

  function stepCar(car) {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const forwardSpeed = car.vx * fx + car.vy * fy;
    // Steering bites harder the faster the car goes, up to a point, and fades near top speed.
    const steerAuthority = Math.max(0, Math.min(1, Math.abs(forwardSpeed) / 170)) * (1 - Math.max(0, forwardSpeed) / 1400);
    const direction = forwardSpeed >= 0 ? 1 : -1;
    car.angle += car.steer * CAR.steerRate * steerAuthority * direction * STEP;

    const nfx = Math.cos(car.angle);
    const nfy = Math.sin(car.angle);
    let fSpeed = car.vx * nfx + car.vy * nfy;
    let lSpeed = car.vx * -nfy + car.vy * nfx;

    const { distance } = nearestSample(car.x, car.y, car.sampleIndex);
    car.offTrack = distance > TRACK.halfWidth - 4;
    const grip = car.offTrack ? CAR.grassGrip : CAR.grip;
    const top = car.topSpeed * (car.offTrack ? CAR.grassSpeedFactor : 1);

    if (car.throttle > 0 && fSpeed < top) fSpeed += CAR.accel * car.throttle * STEP;
    if (car.brake) fSpeed -= CAR.brake * STEP;
    if (car.throttle < 0 && fSpeed > -CAR.reverseSpeed) fSpeed -= CAR.accel * 0.6 * STEP;
    // Drag and rolling resistance, stronger on the grass.
    fSpeed -= fSpeed * (car.offTrack ? 0.55 : 0.22) * STEP;
    if (fSpeed > top) fSpeed = Math.max(top, fSpeed - 500 * STEP);
    if (fSpeed < -CAR.reverseSpeed) fSpeed = -CAR.reverseSpeed;
    // Scrub sideways slide: the car mostly goes where it points.
    lSpeed -= lSpeed * Math.min(1, grip * STEP);

    car.vx = nfx * fSpeed + -nfy * lSpeed;
    car.vy = nfy * fSpeed + nfx * lSpeed;
    car.x += car.vx * STEP;
    car.y += car.vy * STEP;
    car.speed = Math.hypot(car.vx, car.vy);

    // Keep cars inside the field: a soft wall at the grass edge.
    if (car.x < 16) { car.x = 16; car.vx = Math.abs(car.vx) * 0.4; }
    if (car.x > FIELD.width - 16) { car.x = FIELD.width - 16; car.vx = -Math.abs(car.vx) * 0.4; }
    if (car.y < 16) { car.y = 16; car.vy = Math.abs(car.vy) * 0.4; }
    if (car.y > FIELD.height - 16) { car.y = FIELD.height - 16; car.vy = -Math.abs(car.vy) * 0.4; }

    // Progress along the loop, unwrapped from the nearest sample.
    const near = nearestSample(car.x, car.y, car.sampleIndex);
    let delta = near.index - car.sampleIndex;
    const half = TRACK.count / 2;
    if (delta > half) delta -= TRACK.count;
    if (delta < -half) delta += TRACK.count;
    car.sampleIndex = near.index;
    const stepLen = TRACK.length / TRACK.count;
    car.progress += delta * stepLen;
    if (car.progress > car.maxProgress) car.maxProgress = car.progress;
  }

  function collideCars(cars) {
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        if (a.finished && b.finished) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = CAR.radius * 2;
        if (d === 0 || d >= min) continue;
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        // Swap a little of the along-line speed: a nudge, not a crash.
        const av = a.vx * nx + a.vy * ny;
        const bv = b.vx * nx + b.vy * ny;
        const exchange = (av - bv) * 0.35;
        a.vx -= nx * exchange;
        a.vy -= ny * exchange;
        b.vx += nx * exchange;
        b.vy += ny * exchange;
      }
    }
  }

  /** The player's position: 1st is the furthest along (finished cars first). */
  world.positionOf = function positionOf(car) {
    const rank = (c) => (c.finished ? 1e9 - (c.finishMs ?? 0) : c.maxProgress);
    const sorted = [...world.cars].sort((a, b) => rank(b) - rank(a));
    return sorted.indexOf(car) + 1;
  };

  world.standings = function standings() {
    const rank = (c) => (c.finished ? 1e9 - (c.finishMs ?? 0) : c.maxProgress);
    return [...world.cars].sort((a, b) => rank(b) - rank(a));
  };

  world.player = function player() {
    return world.cars.find((c) => c.isPlayer);
  };

  return world;
}

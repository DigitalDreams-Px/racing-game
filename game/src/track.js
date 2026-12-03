// The circuit: a closed Catmull-Rom loop through hand-placed control points, sampled
// densely so the world can ask "where on the track is this car?" cheaply. Sample 0 is the
// start/finish straight at the top of the field, and samples run clockwise (east along
// the top straight, down the right side, west along the bottom, up the left side).
import { FIELD, TRACK_HALF_WIDTH } from './config.js';

/** Hand-placed control points of the Sunset Circuit (clockwise from the start line). */
const CONTROL = [
  { x: 640, y: 106 },
  { x: 900, y: 102 },
  { x: 1062, y: 168 },
  { x: 1122, y: 330 },
  { x: 1042, y: 518 },
  { x: 882, y: 598 },
  { x: 702, y: 556 },
  { x: 562, y: 618 },
  { x: 362, y: 598 },
  { x: 202, y: 518 },
  { x: 150, y: 338 },
  { x: 212, y: 168 },
  { x: 420, y: 106 },
];

/** Samples per spline segment: dense enough that the ribbon looks smooth. */
const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildSamples() {
  const points = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Heading of each sample, from the next sample along the loop.
  const samples = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    return { x: p.x, y: p.y, angle: Math.atan2(q.y - p.y, q.x - p.x) };
  });
  // Arc length of the loop, and each sample's distance along it.
  let length = 0;
  const dist = samples.map((s, i) => {
    const q = samples[(i + 1) % samples.length];
    const d = Math.hypot(q.x - s.x, q.y - s.y);
    const at = length;
    length += d;
    return at;
  });
  return { samples, dist, length, count: samples.length };
}

const track = buildSamples();

export const TRACK = {
  samples: track.samples,
  /** Distance along the loop of each sample, in pixels. */
  dist: track.dist,
  /** Total loop length, in pixels. */
  length: track.length,
  count: track.count,
  halfWidth: TRACK_HALF_WIDTH,
  /** Index of the sample at the start/finish line (the first control point). */
  startIndex: 0,
};

/** Distance from a point to the centreline, and the nearest sample's index. */
export function nearestSample(x, y, hint) {
  const { samples, count } = track;
  // Search a window around the last known index: a car cannot jump far in one step.
  const window = 60;
  let best = hint ?? 0;
  let bestD = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = (((hint ?? 0) + k) % count + count) % count;
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the window found nothing close (a fresh reset, or a teleport), scan the whole loop.
  if (bestD > 120 * 120) {
    for (let i = 0; i < count; i += 1) {
      const s = samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

/** A point on the centreline, `ahead` pixels past sample `index`, plus its heading. */
export function pointAhead(index, ahead, lateral = 0) {
  const { samples, dist, length, count } = track;
  const target = (dist[index] + ahead + length) % length;
  // Binary search the sample whose distance is just past the target.
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dist[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const s = samples[lo];
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, angle: s.angle, index: lo };
}

/** How sharply the track turns `ahead` pixels past sample `index` (radians of heading change). */
export function curvatureAhead(index, ahead) {
  const a = pointAhead(index, 10, 0).angle;
  const b = pointAhead(index, ahead, 0).angle;
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Scenery placed once per seed: trees, tyre stacks and a sand trap, all kept clear of the
 * asphalt (at least 95 px from the centreline) and inside the field.
 */
export function buildScenery(random) {
  const trees = [];
  const tyres = [];
  let guard = 0;
  while (trees.length < 46 && guard < 600) {
    guard += 1;
    const x = random.range(30, FIELD.width - 30);
    const y = random.range(30, FIELD.height - 30);
    const { distance } = nearestSample(x, y, 0);
    if (distance < 100) continue;
    // Keep the start/finish straight clear for the grandstand.
    if (y > 140 && y < 240 && x > 380 && x < 900) continue;
    trees.push({ x, y, r: random.range(9, 15) });
  }
  guard = 0;
  while (tyres.length < 10 && guard < 400) {
    guard += 1;
    const x = random.range(60, FIELD.width - 60);
    const y = random.range(60, FIELD.height - 60);
    const { distance } = nearestSample(x, y, 0);
    if (distance < 78 || distance > 150) continue;
    tyres.push({ x, y });
  }
  return { trees, tyres };
}

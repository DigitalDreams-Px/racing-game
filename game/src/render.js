// Everything drawn: the grass and scenery, the asphalt ribbon with kerbs and a chequered
// start line, the four cars, the HUD (lap, position, speed, time), the minimap, and the
// title / countdown / pause / results screens. All drawing is plain canvas, no assets.
import { CAR, FIELD, FONT, PALETTE, TOTAL_LAPS } from './config.js';
import { TRACK } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** km/h shown for a speed in px/s. */
export function kmh(speed) {
  return Math.round(Math.max(0, speed) * 0.36);
}

export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function pathOf(points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
  }

  function drawGrass(world) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown stripes across the infield.
    ctx.fillStyle = PALETTE.grassLight;
    for (let y = 0; y < FIELD.height; y += 96) {
      ctx.fillRect(0, y, FIELD.width, 48);
    }
    ctx.fillStyle = PALETTE.grassDark;
    for (let y = 48; y < FIELD.height; y += 96) {
      ctx.fillRect(0, y, FIELD.width, 48);
    }
    // Sand trap inside the hairpin (bottom centre).
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(640, 470, 120, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    // Trees and tyre stacks.
    for (const t of world.scenery.trees) {
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.treeLight;
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const t of world.scenery.tyres) {
      ctx.fillStyle = PALETTE.tyre;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3d44';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grandstand along the start straight, inside the loop so the HUD stays clear.
    ctx.fillStyle = PALETTE.standRoof;
    ctx.fillRect(430, 170, 420, 18);
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(430, 188, 420, 26);
    ctx.fillStyle = '#c8ccd4';
    for (let x = 442; x < 838; x += 18) ctx.fillRect(x, 194, 10, 14);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SUNSET CIRCUIT', 640, 184);
  }

  function drawTrack() {
    const pts = TRACK.samples;
    // Asphalt ribbon.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK.halfWidth * 2;
    pathOf(pts);
    ctx.stroke();
    // Red-white kerbs along both edges of the ribbon.
    for (const side of [1, -1]) {
      const edge = pts.map((s) => {
        const nx = Math.cos(s.angle + Math.PI / 2) * side;
        const ny = Math.sin(s.angle + Math.PI / 2) * side;
        return { x: s.x + nx * (TRACK.halfWidth - 4), y: s.y + ny * (TRACK.halfWidth - 4) };
      });
      ctx.lineWidth = 7;
      ctx.setLineDash([24, 24]);
      ctx.strokeStyle = PALETTE.kerbRed;
      pathOf(edge);
      ctx.stroke();
      ctx.lineDashOffset = 24;
      ctx.strokeStyle = PALETTE.kerbWhite;
      pathOf(edge);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }
    // Yellow dashed centre line.
    ctx.strokeStyle = PALETTE.centreLine;
    ctx.lineWidth = 3;
    ctx.setLineDash([24, 30]);
    pathOf(pts);
    ctx.stroke();
    ctx.setLineDash([]);
    drawStartLine();
  }

  function drawStartLine() {
    const s = TRACK.samples[0];
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    const rows = 2;
    const cols = 8;
    const w = (TRACK.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const even = (r + c) % 2 === 0;
        ctx.fillStyle = even ? '#111111' : '#f5f2e8';
        const cx = s.x + nx * (-TRACK.halfWidth + c * w) + Math.cos(s.angle) * (r * 9 - 9);
        const cy = s.y + ny * (-TRACK.halfWidth + c * w) + Math.sin(s.angle) * (r * 9 - 9);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s.angle);
        ctx.fillRect(-w / 2 - 1, -4.5, w + 2, 9);
        ctx.restore();
      }
    }
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(2, 3, CAR.length / 2 + 2, CAR.width / 2 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#14161a';
    ctx.fillRect(-15, -CAR.width / 2 - 3, 10, 5);
    ctx.fillRect(6, -CAR.width / 2 - 3, 10, 5);
    ctx.fillRect(-15, CAR.width / 2 - 2, 10, 5);
    ctx.fillRect(6, CAR.width / 2 - 2, 10, 5);
    // Body: nose, cockpit, rear wing.
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(CAR.length / 2, 0);
    ctx.lineTo(CAR.length / 2 - 12, -CAR.width / 2 + 2);
    ctx.lineTo(-CAR.length / 2 + 8, -CAR.width / 2 + 2);
    ctx.lineTo(-CAR.length / 2, -CAR.width / 2 + 6);
    ctx.lineTo(-CAR.length / 2, CAR.width / 2 - 6);
    ctx.lineTo(-CAR.length / 2 + 8, CAR.width / 2 - 2);
    ctx.lineTo(CAR.length / 2 - 12, CAR.width / 2 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 1, 4, CAR.width + 2);
    // Number roundel on the nose for the player, names for rivals.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = `700 8px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.isPlayer ? '1' : car.name[0], 8, 0.5);
    ctx.restore();
    // Off-track dust.
    if (car.offTrack && car.speed > 60) {
      ctx.fillStyle = 'rgba(201,168,106,0.5)';
      ctx.beginPath();
      ctx.arc(car.x - Math.cos(car.angle) * 24, car.y - Math.sin(car.angle) * 24, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(world, screen) {
    const player = world.player();
    const pos = world.positionOf(player);
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 58);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('LAP', 24, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 24, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('POSITION', 170, 20);
    ctx.fillStyle = pos === 1 ? PALETTE.gold : PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(ordinal(pos), 170, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('SPEED', 330, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(`${kmh(player.speed)}`, 330, 48);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('km/h', 330 + ctx.measureText(`${kmh(player.speed)}`).width + 8, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('TIME', 520, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(formatTime(world.timeMs), 520, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('BEST LAP', 760, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(formatTime(player.bestLapMs), 760, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('LAST LAP', 1010, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(formatTime(player.lastLapMs), 1010, 48);
    if (player.offTrack && screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOWING DOWN', FIELD.width / 2, 92);
      ctx.textAlign = 'left';
    }
    drawMinimap(world);
  }

  function drawMinimap(world) {
    const w = 190;
    const h = 106;
    const x0 = FIELD.width - w - 16;
    const y0 = FIELD.height - h - 16;
    const sx = w / FIELD.width;
    const sy = h / FIELD.height;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = '#8b93a3';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    TRACK.samples.forEach((s, i) => {
      const px = x0 + s.x * sx;
      const py = y0 + s.y * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of world.cars) {
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 10, 16, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent ?? PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 22px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 310 + i * 36));
    ctx.textAlign = 'left';
  }

  function drawTitle(world, bestMs) {
    overlay('SUNSET CIRCUIT', [
      'Three laps around the Sunset Circuit. Beat Mara, Juno and Kip to the line.',
      'Arrow keys or WASD to drive · Space to brake · P to pause · R to restart',
      'Stay on the asphalt — the grass is slow. First across the line after 3 laps wins.',
    ]);
    if (bestMs) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 22px ${FONT}`;
      ctx.fillText(`Best race: ${formatTime(bestMs)}`, FIELD.width / 2, 460);
      ctx.textAlign = 'left';
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('Press ENTER to race', FIELD.width / 2, 520);
    ctx.textAlign = 'left';
  }

  function drawCountdown(world) {
    const n = Math.ceil(world.countdownMs / 1000);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 120px ${FONT}`;
    ctx.fillText(String(n), FIELD.width / 2, FIELD.height / 2 + 40);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('Get ready…', FIELD.width / 2, FIELD.height / 2 + 90);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    overlay('PAUSED', ['Press P to keep racing, or R to restart the race.']);
  }

  function drawOver(world, bestMs) {
    const player = world.player();
    const pos = world.positionOf(player);
    const lines = world.standings().map((car, i) => {
      const t = car.finished ? formatTime(car.finishMs) : `Lap ${car.lap}/${TOTAL_LAPS}`;
      return `${i + 1}. ${car.name}  —  ${t}`;
    });
    overlay(
      pos === 1 ? 'YOU WIN!' : `FINISHED ${ordinal(pos).toUpperCase()}`,
      [...lines, '', `Your time: ${formatTime(player.finishMs)}   Best lap: ${formatTime(player.bestLapMs)}`, 'Press ENTER to race again'],
      pos === 1 ? PALETTE.gold : PALETTE.text,
    );
    void bestMs;
  }

  return {
    draw(world, screen, bestMs) {
      const scale = fit();
      void scale;
      drawGrass(world);
      drawTrack();
      for (const car of world.cars) drawCar(car);
      if (screen === SCREEN_TITLE) {
        drawHud(world, screen);
        drawTitle(world, bestMs);
        return;
      }
      drawHud(world, screen);
      if (screen === SCREEN_COUNTDOWN) drawCountdown(world);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(world, bestMs);
    },
  };
}

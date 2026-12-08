export const WIDTH = 480;
export const HEIGHT = 720;
export const PLAYER_Y = 600;
export const RADIUS = 11;
export const MOVE_SPEED = 470;
export const STEP = 1 / 120;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function seededRandom(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function createRun(random = Math.random) {
  return { x: WIDTH / 2, time: 0, score: 0, cleared: 0, perfects: 0, streak: 0, dead: false, walls: [], nextWall: .65, lastGap: WIDTH / 2, serial: 0, random, events: [] };
}

export function difficulty(time) {
  const progress = clamp(time / 100, 0, 1);
  return { speed: 175 + progress * 155, gap: 158 - progress * 54, interval: 1.5 - progress * .38, progress };
}

// Fixed steps make collisions and scoring independent of the display refresh rate.
export function stepRun(run, input, dt = STEP) {
  run.events = [];
  if (run.dead) return;
  run.time += dt;
  const d = difficulty(run.time);
  const oldX = run.x;
  if (input.direction) run.x += input.direction * MOVE_SPEED * dt;
  else if (Number.isFinite(input.target)) run.x += clamp(input.target - run.x, -MOVE_SPEED * dt, MOVE_SPEED * dt);
  run.x = clamp(run.x, RADIUS + 8, WIDTH - RADIUS - 8);
  run.nextWall -= dt;
  if (run.nextWall <= 0) {
    const half = d.gap / 2;
    const center = run.serial === 0 ? WIDTH / 2 : clamp(run.lastGap + (run.random() * 2 - 1) * 185, half + 26, WIDTH - half - 26);
    run.lastGap = center;
    run.walls.push({ id: run.serial++, y: -38, center, gap: d.gap, height: 26, passed: false, perfect: true });
    run.nextWall += d.interval;
  }
  for (const wall of run.walls) {
    const oldY = wall.y;
    wall.y += d.speed * dt;
    const overlaps = wall.y + wall.height >= PLAYER_Y - RADIUS && oldY <= PLAYER_Y + RADIUS;
    if (overlaps) {
      const left = wall.center - wall.gap / 2;
      const right = wall.center + wall.gap / 2;
      if (Math.min(oldX, run.x) - RADIUS < left || Math.max(oldX, run.x) + RADIUS > right) {
        run.dead = true;
        run.events.push({ type: 'crash', x: run.x, y: PLAYER_Y });
        return;
      }
      if (Math.abs(run.x - wall.center) > 17) wall.perfect = false;
    }
    if (!wall.passed && wall.y > PLAYER_Y + RADIUS) {
      wall.passed = true;
      run.cleared++;
      run.streak = wall.perfect ? run.streak + 1 : 0;
      if (wall.perfect) run.perfects++;
      const points = wall.perfect ? 15 : 10;
      run.score += points;
      run.events.push({ type: 'pass', perfect: wall.perfect, points, streak: run.streak, x: run.x, y: PLAYER_Y });
    }
  }
  run.walls = run.walls.filter(w => w.y < HEIGHT + 40);
}

export function readBest(storage) {
  try { const value = Number(storage.getItem('gap-dash-best')); return Number.isSafeInteger(value) && value >= 0 ? value : 0; } catch { return 0; }
}
export function writeBest(storage, score) {
  try { storage.setItem('gap-dash-best', String(score)); return true; } catch { return false; }
}

// Stone physics: friction, curl that grows as the stone slows, collisions,
// sweeping that straightens and carries, and the brush trail it leaves.
import { CURL_ACCEL, HACK, ICE_FRICTION, LINES, STONE_R } from './constants.js';

let nextStoneId = 1;
export function makeStone(team) {
  return {
    id: nextStoneId++, team, x: HACK.x, y: HACK.y, vx: 0, vy: 0,
    curl: 1, live: true, thrown: false, resting: true, spin: 0, trail: [],
  };
}

export function releaseStone(stone, angle, speed, curl) {
  stone.x = HACK.x;
  stone.y = HACK.y;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.curl = curl;
  stone.thrown = true;
  stone.resting = false;
  stone.spin = curl * 2.4;
  stone.trail = [{ x: stone.x, y: stone.y }];
}

// One fixed step. sweep is 0..1 (how hard the brushes are working this stone).
export function stepStones(stones, dt, sweep, events) {
  const sub = 4;
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.live || s.resting) continue;
      const speed = Math.hypot(s.vx, s.vy);
      if (speed < 3.2) {
        s.vx = 0; s.vy = 0; s.resting = true;
        continue;
      }
      const sweeping = sweep > 0 && s === sweepStone(stones);
      const friction = ICE_FRICTION * (sweeping ? 1 - 0.2 * sweep : 1);
      const decel = Math.min(speed, friction * h);
      const ux = s.vx / speed;
      const uy = s.vy / speed;
      s.vx -= ux * decel;
      s.vy -= uy * decel;
      // Curl bites harder as the stone dies; sweeping holds the line straighter.
      const bite = Math.max(0, 1 - speed / 330);
      const lateral = CURL_ACCEL * bite * bite * (sweeping ? 1 - 0.45 * sweep : 1);
      s.vx += -uy * s.curl * lateral * h;
      s.vy += ux * s.curl * lateral * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.spin *= 1 - 0.12 * h;
    }
    collideStones(stones, events);
    retireOutStones(stones, events);
  }
  for (const s of stones) {
    if (s.live && s.thrown && !s.resting) {
      const last = s.trail[s.trail.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 7) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 140) s.trail.shift();
      }
    }
  }
}

// The stone the brushes can help: the moving stone of the throwing team.
export function sweepStone(stones) {
  let best = null;
  for (const s of stones) {
    if (!s.live || s.resting || !s.thrown) continue;
    if (!best || s.x > best.x) best = s;
  }
  return best;
}

function collideStones(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const restitution = 0.94;
      const impulse = closing * (1 + restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the thrower's rotation.
      b.curl = a.curl;
      b.thrown = b.thrown || a.thrown;
      if (Math.hypot(b.vx, b.vy) > 3.2) b.resting = false;
      if (Math.hypot(a.vx, a.vy) > 3.2) a.resting = false;
      if (Math.hypot(a.vx, a.vy) <= 3.2) { a.vx *= 0.4; a.vy *= 0.4; }
      if (events) events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: closing });
    }
  }
}

function retireOutStones(stones, events) {
  for (const s of stones) {
    if (!s.live || s.resting) continue;
    const out = s.y < LINES.sideTop - 4 || s.y > LINES.sideBottom + 4 || s.x > LINES.back + STONE_R;
    if (out) {
      s.live = false;
      s.resting = true;
      s.vx = 0; s.vy = 0;
      if (events) events.push({ type: 'out', stone: s });
    }
  }
}

export function allResting(stones) {
  return stones.every((s) => !s.live || s.resting);
}

// Ghost line for aiming: the same integrator, no collisions, stops at rest.
export function predictPath(angle, speed, curl) {
  const ghost = { x: HACK.x, y: HACK.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
  const points = [{ x: ghost.x, y: ghost.y }];
  const h = 1 / 60;
  for (let step = 0; step < 60 * 14; step++) {
    const v = Math.hypot(ghost.vx, ghost.vy);
    if (v < 3.2) break;
    const ux = ghost.vx / v;
    const uy = ghost.vy / v;
    const decel = Math.min(v, ICE_FRICTION * h);
    ghost.vx -= ux * decel;
    ghost.vy -= uy * decel;
    const bite = Math.max(0, 1 - v / 330);
    const lateral = CURL_ACCEL * bite * bite;
    ghost.vx += -uy * curl * lateral * h;
    ghost.vy += ux * curl * lateral * h;
    ghost.x += ghost.vx * h;
    ghost.y += ghost.vy * h;
    if (step % 6 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.x > LINES.back + 30) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}

// Speed that carries a stone from the hack to a target x, before curl.
export function speedForDistance(distance) {
  return Math.sqrt(2 * ICE_FRICTION * Math.max(10, distance));
}

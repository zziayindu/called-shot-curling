// The called-shot system: name the shot before you throw it.
// Making the call earns Nerve; Nerve buys a steady hand and a harder sweep.
import { distToButton, inGuardZone, inHouse, STONE_R } from './constants.js';

export const CALLS = [
  { id: 'draw', key: '1', name: 'DRAW', hint: 'finish in house', nerve: 1 },
  { id: 'takeout', key: '2', name: 'TAKEOUT', hint: 'remove a rival', nerve: 1 },
  { id: 'guard', key: '3', name: 'GUARD', hint: 'stop in the zone', nerve: 1 },
  { id: 'freeze', key: '4', name: 'FREEZE', hint: 'touch shot stone', nerve: 2 },
  { id: 'raise', key: '5', name: 'RAISE', hint: 'promote your own', nerve: 2 },
];

export function callById(id) {
  return CALLS.find((c) => c.id === id) || CALLS[0];
}

function shotStone(stones, team) {
  let best = null;
  for (const s of stones) {
    if (s.team !== team || !s.live) continue;
    if (!best || distToButton(s) < distToButton(best)) best = s;
  }
  return best;
}

// before/after are snapshots: Map stoneId -> {x, y, live, team}
export function evaluateCall(callId, thrown, before, stones) {
  if (!thrown) return { made: false, bonus: 0, text: '' };
  const rival = 1 - thrown.team;
  if (callId === 'draw') {
    if (!thrown.live || !inHouse(thrown)) return miss('the draw slid through');
    const shot = shotStone(stones, thrown.team) === thrown;
    return hit(shot ? 1 : 0, shot ? 'drawn to shot stone' : 'drawn into the house');
  }
  if (callId === 'takeout') {
    let removed = 0;
    for (const [id, was] of before) {
      if (was.team !== rival || !was.live) continue;
      const now = stones.find((s) => s.id === id);
      if (!now || !now.live) removed += 1;
    }
    if (removed === 0) return miss('nothing came out');
    return hit(removed > 1 ? 1 : 0, removed > 1 ? 'a double takeout' : 'clean takeout');
  }
  if (callId === 'guard') {
    if (!thrown.live || !inGuardZone(thrown)) return miss('the guard missed its zone');
    return hit(0, 'guard posted');
  }
  if (callId === 'freeze') {
    const target = shotStone(stones, rival);
    if (!thrown.live || !target || !inHouse(thrown)) return miss('the freeze came up short');
    const gap = Math.hypot(thrown.x - target.x, thrown.y - target.y);
    if (gap > STONE_R * 2 + 14) return miss('not frozen to it');
    return hit(0, 'frozen tight');
  }
  if (callId === 'raise') {
    for (const [id, was] of before) {
      if (was.team !== thrown.team || !was.live || id === thrown.id) continue;
      const now = stones.find((s) => s.id === id);
      if (!now || !now.live) continue;
      const wasIn = Math.hypot(was.x - 792, was.y - 356) <= 154;
      if (!wasIn && inHouse(now)) return hit(0, 'raised into the house');
      if (distToButton(now) < Math.hypot(was.x - 792, was.y - 356) - 46 && inHouse(now)) {
        return hit(0, 'raised closer to the button');
      }
    }
    return miss('nothing was promoted');
  }
  return miss('');
}

function hit(bonus, text) {
  return { made: true, bonus, text };
}
function miss(text) {
  return { made: false, bonus: 0, text };
}

export function snapshotStones(stones) {
  const map = new Map();
  for (const s of stones) map.set(s.id, { x: s.x, y: s.y, live: s.live, team: s.team });
  return map;
}

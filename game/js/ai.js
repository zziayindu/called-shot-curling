// Mara Voss, the CPU skip: reads the house, the hammer and the score,
// then calls her shot the same way the player must.
import { HOUSE, distToButton, inHouse } from './constants.js';
import { speedForDistance } from './physics.js';

function bestStone(stones, team) {
  let best = null;
  for (const s of stones) {
    if (s.team !== team || !s.live) continue;
    if (!best || distToButton(s) < distToButton(best)) best = s;
  }
  return best;
}

function countingStones(stones, team) {
  const live = stones.filter((s) => s.live && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length || live[0].team !== team) return 0;
  let n = 0;
  for (const s of live) {
    if (s.team !== team) break;
    n += 1;
  }
  return n;
}

// Returns {call, angle, speed, curl, target} for the CPU's next stone.
export function chooseAiShot(state, rng) {
  const me = 1;
  const rivalShot = bestStone(state.stones, 0);
  const myShot = bestStone(state.stones, me);
  const myCount = countingStones(state.stones, me);
  const rivalCount = countingStones(state.stones, 0);
  const stonesLeft = 8 - state.thrownCount[me];
  const haveHammer = state.hammer === me;
  const scoreGap = state.totals[me] - state.totals[0];
  const lateEnd = stonesLeft <= 2;

  let call = 'draw';
  let target = { x: HOUSE.x - 10, y: HOUSE.y + (rng() - 0.5) * 40 };
  let weightBoost = 0;

  if (rivalShot && inHouse(rivalShot) && rivalCount >= 1 && (lateEnd || rivalCount >= 2 || !haveHammer)) {
    // Their stone is counting and it matters: take it out, or freeze to it
    // when it is buried behind a guard on the centre line.
    const guardInWay = state.stones.some((s) => s.live && s.x > 540 && s.x < rivalShot.x - 40
      && Math.abs(s.y - rivalShot.y) < 34);
    if (guardInWay && stonesLeft > 1) {
      call = 'freeze';
      target = { x: rivalShot.x - 34, y: rivalShot.y };
    } else {
      call = 'takeout';
      target = { x: rivalShot.x, y: rivalShot.y };
      weightBoost = 96;
    }
  } else if (myCount >= 1 && stonesLeft > 2 && rng() < 0.62) {
    call = 'guard';
    target = { x: 618 + rng() * 26, y: HOUSE.y + (myShot ? (myShot.y - HOUSE.y) * 0.55 : 0) };
  } else if (haveHammer && lateEnd && myCount === 0 && rivalCount === 0 && scoreGap >= 0 && state.end >= 6) {
    // Blank it and keep the hammer when the scoreboard says so.
    call = 'takeout';
    target = { x: HOUSE.x + 130, y: HOUSE.y - 120 };
    weightBoost = 150;
  } else {
    call = 'draw';
    const wantButton = haveHammer && lateEnd;
    target = {
      x: HOUSE.x + (wantButton ? 0 : (rng() - 0.5) * 70),
      y: HOUSE.y + (rng() - 0.5) * (wantButton ? 24 : 92),
    };
  }

  const dx = target.x - 96;
  const dy = target.y - HOUSE.y;
  const curl = dy >= 0 ? -1 : 1;   // curl back toward the centre line
  const angle = Math.atan2(dy, dx) - curl * 0.034;
  const speed = speedForDistance(Math.hypot(dx, dy)) + weightBoost;
  return { call, angle, speed, curl, target };
}

// Execution error, shrunk when Mara spends Nerve on a steady hand.
export function applyAiError(plan, difficulty, steady, rng) {
  const scale = steady ? 0.45 : 1;
  const angle = plan.angle + (rng() * 2 - 1) * difficulty.aiAim * 0.0016 * scale;
  const speed = plan.speed * (1 + (rng() * 2 - 1) * difficulty.aiError * scale);
  return { ...plan, angle, speed };
}

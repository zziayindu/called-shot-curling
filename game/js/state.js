// Match state: ends, hammer, scoreboard, Nerve, and the seeded shot scenes.
import { ENDS_IN_MATCH, HOUSE, STONES_PER_END, distToButton, inHouse } from './constants.js';
import { makeStone } from './physics.js';

export function createMatch(difficulty) {
  const state = {
    phase: 'start',           // start | aim | aiThink | slide | settle | endScore | matchEnd
    difficulty: difficulty || 1,
    end: 1,
    extraEnd: false,
    hammer: 1,                // CPU holds last stone in the first end
    stones: [],
    thrownCount: [0, 0],
    turnTeam: 0,
    scores: [[], []],         // per-end points
    totals: [0, 0],
    nerve: [2, 2],
    callsMade: [0, 0],
    callsTried: [0, 0],
    aimAngle: 0,
    aimSpeed: 196,
    aimCurl: 1,
    selectedCall: 'draw',
    steadyHand: false,
    sweepHeld: false,
    hardSweep: false,
    sweepStamina: 1,
    message: '',
    messageSub: '',
    settleTimer: 0,
    aiTimer: 0,
    aiPlan: null,
    lastThrown: null,
    beforeThrow: null,
    throwNumber: 0,
    paused: false,
    muted: false,
    showHelp: false,
    fastForward: false,
    stats: { takeouts: [0, 0], doubles: [0, 0], blankEnds: 0, bestEnd: [0, 0] },
    winner: null,
    shotScene: null,
    time: 0,
  };
  return state;
}

export function startEnd(state) {
  state.stones = [];
  state.thrownCount = [0, 0];
  state.throwNumber = 0;
  state.turnTeam = 1 - state.hammer;   // the team without hammer throws first
  state.phase = state.turnTeam === 0 ? 'aim' : 'aiThink';
  state.aiTimer = 1.1;
  state.sweepStamina = 1;
  state.message = `End ${state.end}${state.extraEnd ? ' (extra)' : ''} — ${state.hammer === 0 ? 'you hold' : 'Mara holds'} the hammer`;
  state.messageSub = 'Call the shot, set the weight, then release.';
}

export function nextThrower(state) {
  const total = state.thrownCount[0] + state.thrownCount[1];
  if (total >= STONES_PER_END * 2) return null;
  const first = 1 - state.hammer;
  return total % 2 === 0 ? first : state.hammer;
}

export function scoreEnd(state) {
  const live = state.stones.filter((s) => s.live && inHouse(s));
  if (live.length === 0) return { team: null, points: 0, counting: [] };
  live.sort((a, b) => distToButton(a) - distToButton(b));
  const team = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

export function applyEndScore(state, result) {
  state.scores[0].push(result.team === 0 ? result.points : 0);
  state.scores[1].push(result.team === 1 ? result.points : 0);
  if (result.team === null) {
    state.stats.blankEnds += 1;      // blank end: hammer stays where it is
  } else {
    state.totals[result.team] += result.points;
    state.stats.bestEnd[result.team] = Math.max(state.stats.bestEnd[result.team], result.points);
    state.hammer = 1 - result.team;  // scoring team gives up last stone
  }
}

export function matchIsOver(state) {
  const endsPlayed = state.scores[0].length;
  if (endsPlayed < ENDS_IN_MATCH) return false;
  return state.totals[0] !== state.totals[1];
}

function placeStone(state, team, x, y, trail) {
  const s = makeStone(team);
  s.x = x; s.y = y;
  s.thrown = true;
  s.resting = true;
  s.trail = trail || [];
  state.stones.push(s);
  return s;
}

// Deterministic exhibition states for the screenshots (?shot=...&seed=1).
// Every stone, trail and number here is a state real play reaches.
export function loadShotScene(state, scene) {
  state.shotScene = scene;
  state.end = 3;
  state.hammer = 0;
  state.totals = [4, 3];
  state.scores = [[2, 2], [0, 3]];
  state.nerve = [4, 3];
  state.callsMade = [5, 4];
  state.callsTried = [7, 7];
  state.thrownCount = [5, 5];
  state.throwNumber = 10;
  state.turnTeam = 0;
  const brushArc = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    brushArc.push({ x: 440 + t * 228, y: 286 + Math.sin(t * 2.1) * 22 + t * 22 });
  }
  placeStone(state, 1, HOUSE.x - 34, HOUSE.y - 26);           // blue shot stone
  placeStone(state, 0, HOUSE.x + 42, HOUSE.y + 30);           // red counting
  placeStone(state, 0, HOUSE.x - 88, HOUSE.y + 62);           // red in the 8-foot
  placeStone(state, 1, HOUSE.x + 96, HOUSE.y - 58);           // blue wide
  placeStone(state, 0, 612, 318);                             // red guard
  placeStone(state, 1, 640, 398);                             // blue guard
  placeStone(state, 1, HOUSE.x + 18, HOUSE.y + 96);
  placeStone(state, 0, HOUSE.x - 128, HOUSE.y - 84);
  if (scene === 'cover' || scene === 'sweep') {
    const sliding = placeStone(state, 0, 668, 308, brushArc);
    sliding.resting = false;
    sliding.vx = 128; sliding.vy = 9; sliding.curl = 1;
    state.phase = 'slide';
    state.selectedCall = 'freeze';
    state.sweepHeld = true;
    state.message = 'FREEZE called — sweep it onto their shot stone';
    state.messageSub = 'Hold SPACE to sweep · E spends 1 Nerve on a hard sweep';
    if (scene === 'sweep') {
      state.end = 7;
      state.totals = [6, 6];
      state.scores = [[2, 2, 0, 1, 0, 1], [0, 3, 1, 0, 2, 0]];
      state.hammer = 1;
      state.nerve = [1, 5];
      state.hardSweep = true;
      state.selectedCall = 'draw';
      state.message = 'DRAW called — hard sweep, Nerve spent, weight is dying';
      state.messageSub = 'Sweeping carries it farther and holds the line straighter';
    }
  } else if (scene === 'aim') {
    state.phase = 'aim';
    state.selectedCall = 'takeout';
    state.aimAngle = -0.028;
    state.aimSpeed = 292;
    state.aimCurl = -1;
    state.message = 'TAKEOUT called — the line is set, the weight is heavy';
    state.messageSub = 'Mouse aims · wheel or ↑↓ sets weight · C flips the curl · click releases';
  } else {
    state.phase = 'endScore';
    state.settleTimer = 999;
    state.totals = [6, 3];
    state.scores = [[2, 2, 2], [0, 3, 0]];
    state.thrownCount = [8, 8];
    state.hammer = 1;
    state.stones[1].trail = brushArc;
    state.stones[0].x = HOUSE.x - 126; state.stones[0].y = HOUSE.y + 118;
    state.stones[6].x = HOUSE.x + 132; state.stones[6].y = HOUSE.y + 104;
    state.message = 'End 3: you count 2 — hammer passes to Mara';
    state.messageSub = 'Blank ends keep the hammer. Scoring hands it over.';
  }
  return state;
}

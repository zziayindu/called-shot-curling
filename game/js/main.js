// Called Shot Curling — turn flow, input, and the match loop.
import { DIFFICULTIES, HOUSE, LINES, STONE_R, TEAMS, inGuardZone } from './constants.js';
import { CALLS, callById, evaluateCall, snapshotStones } from './calls.js';
import { allResting, makeStone, releaseStone, stepStones, sweepStone } from './physics.js';
import { applyEndScore, createMatch, loadShotScene, matchIsOver, nextThrower, scoreEnd, startEnd } from './state.js';
import { applyAiError, chooseAiShot } from './ai.js';
import { CALL_CARD_H, CALL_CARD_Y, PANEL, drawGame } from './render.js';
import { ensureAudio, playChime, playClack, setSlideLevel } from './audio.js';

const canvas = document.getElementById('sheet');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 20261229) >>> 0;
function rng() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

let state = createMatch(1);
const shot = params.get('shot');
if (shot) {
  loadShotScene(state, shot);
} else {
  state.message = 'Welcome to the long sheet';
  state.messageSub = 'Call every shot. Earn Nerve. Keep the hammer.';
}

let collidedThisThrow = false;

function beginMatch() {
  const difficulty = state.difficulty;
  state = createMatch(difficulty);
  state.hammer = rng() < 0.5 ? 0 : 1;
  startEnd(state);
}

function throwStone(team, angle, speed, curl, callId) {
  const stone = makeStone(team);
  state.stones.push(stone);
  state.beforeThrow = snapshotStones(state.stones.filter((s) => s !== stone));
  state.lastThrown = stone;
  state.selectedCall = callId;
  state.callsTried[team] += 1;
  state.throwNumber = state.thrownCount[0] + state.thrownCount[1];
  state.thrownCount[team] += 1;
  state.turnTeam = team;
  collidedThisThrow = false;
  releaseStone(stone, angle, speed, curl);
  state.phase = 'slide';
  state.sweepStamina = Math.min(1, state.sweepStamina + 0.35);
  const call = callById(callId);
  state.message = `${team === 0 ? 'You call' : 'Mara calls'} ${call.name}`;
  state.messageSub = team === 0
    ? 'Hold SPACE or the mouse to sweep · E spends 1 Nerve on a hard sweep'
    : 'Mara\'s sweepers are on it…';
}

function playerRelease() {
  if (state.phase !== 'aim') return;
  ensureAudio(state.muted);
  let angle = state.aimAngle;
  if (state.steadyHand && state.nerve[0] >= 2) {
    state.nerve[0] -= 2;
    state.messageSub = 'Steady hand: the release is true.';
  } else {
    angle += (rng() - 0.5) * 0.005;
  }
  state.steadyHand = false;
  throwStone(0, angle, state.aimSpeed, state.aimCurl, state.selectedCall);
}

function aiRelease() {
  const difficulty = DIFFICULTIES[state.difficulty];
  const plan = chooseAiShot(state, rng);
  const steady = state.nerve[1] >= 4 && state.thrownCount[1] >= 5;
  if (steady) state.nerve[1] -= 2;
  const shotPlan = applyAiError(plan, difficulty, steady, rng);
  state.aiPlan = shotPlan;
  throwStone(1, shotPlan.angle, shotPlan.speed, shotPlan.curl, shotPlan.call);
}

function settleThrow() {
  const thrown = state.lastThrown;
  const team = thrown.team;
  const notes = [];

  // Hog-line violation: never reached the far hog and touched nothing.
  if (thrown.live && thrown.x + STONE_R < LINES.farHog && !collidedThisThrow) {
    thrown.live = false;
    notes.push('hog-line violation — stone removed');
  }

  // Free guard zone: before the sixth stone, a rival guard cannot be removed.
  let fgzViolation = false;
  if (state.throwNumber < 5 && state.beforeThrow) {
    for (const [id, was] of state.beforeThrow) {
      if (was.team === team || !was.live) continue;
      const wasGuard = was.x > LINES.farHog && was.x < HOUSE.x - 148;
      if (!wasGuard) continue;
      const now = state.stones.find((s) => s.id === id);
      if (!now || !now.live || !inGuardZone(now)) fgzViolation = true;
    }
  }
  if (fgzViolation) {
    for (const [id, was] of state.beforeThrow) {
      const stone = state.stones.find((s) => s.id === id);
      if (stone) {
        stone.x = was.x; stone.y = was.y; stone.live = was.live;
        stone.vx = 0; stone.vy = 0; stone.resting = true;
      }
    }
    thrown.live = false;
    notes.push('free guard zone — guards restored, thrown stone removed');
  }

  const call = callById(state.selectedCall);
  const verdict = fgzViolation
    ? { made: false, bonus: 0, text: 'the call is void' }
    : evaluateCall(call.id, thrown, state.beforeThrow || new Map(), state.stones);
  if (verdict.made) {
    const gained = call.nerve + verdict.bonus;
    state.nerve[team] = Math.min(6, state.nerve[team] + gained);
    state.callsMade[team] += 1;
    notes.unshift(`${call.name} made — ${verdict.text} (+${gained} Nerve)`);
    if (call.id === 'takeout') {
      state.stats.takeouts[team] += 1;
      if (verdict.bonus) state.stats.doubles[team] += 1;
    }
  } else if (verdict.text) {
    notes.unshift(`${call.name} missed — ${verdict.text}`);
  }
  playChime(verdict.made, state.muted);
  state.message = notes.join(' · ');
  state.phase = 'settle';
  state.settleTimer = 1.5;
  setSlideLevel(0, state.muted);
}

function advanceAfterSettle() {
  const next = nextThrower(state);
  if (next !== null) {
    state.turnTeam = next;
    state.phase = next === 0 ? 'aim' : 'aiThink';
    state.aiTimer = 1.15;
    state.selectedCall = 'draw';
    state.aimAngle = 0;
    state.aimSpeed = 198;
    state.messageSub = next === 0
      ? 'Call the shot (1–5), aim with the mouse, click to release.'
      : 'Mara is reading the house…';
    return;
  }
  const result = scoreEnd(state);
  applyEndScore(state, result);
  state.phase = 'endScore';
  state.settleTimer = 3.4;
  if (result.team === null) {
    state.message = `End ${state.end} blanked — ${state.hammer === 0 ? 'you keep' : 'Mara keeps'} the hammer`;
  } else {
    state.message = `End ${state.end}: ${result.team === 0 ? 'you count' : 'Mara counts'} ${result.points} — hammer to ${state.hammer === 0 ? 'you' : 'Mara'}`;
  }
  state.messageSub = `Score YOU ${state.totals[0]} — ${state.totals[1]} CPU`;
}

function advanceAfterEnd() {
  if (matchIsOver(state)) {
    state.winner = state.totals[0] > state.totals[1] ? 0 : 1;
    state.phase = 'matchEnd';
    return;
  }
  if (state.scores[0].length >= 8 && state.totals[0] === state.totals[1]) {
    state.extraEnd = true;
    state.end = 8;
  } else {
    state.end += 1;
  }
  startEnd(state);
}

function update(dt) {
  state.time += dt;
  if (state.shotScene || state.paused) return;
  if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiRelease();
  } else if (state.phase === 'slide') {
    const target = sweepStone(state.stones);
    let sweep = 0;
    if (state.turnTeam === 0 && (state.sweepHeld || state.hardSweep) && state.sweepStamina > 0) {
      sweep = state.hardSweep ? 1 : 0.72;
      state.sweepStamina = Math.max(0, state.sweepStamina - dt * (state.hardSweep ? 0.5 : 0.3));
    }
    if (state.turnTeam === 1 && target && state.aiPlan) {
      const short = target.x < state.aiPlan.target.x - 70 && Math.hypot(target.vx, target.vy) < 190;
      state.sweepHeld = short;
      sweep = short ? 0.72 : 0;
    }
    const events = [];
    const steps = state.fastForward ? 3 : 1;
    for (let i = 0; i < steps; i++) stepStones(state.stones, dt, sweep, events);
    for (const ev of events) {
      if (ev.type === 'clack') {
        collidedThisThrow = true;
        playClack(ev.force, state.muted);
      }
    }
    if (target) setSlideLevel(Math.min(0.05, Math.hypot(target.vx, target.vy) / 6000), state.muted);
    if (allResting(state.stones)) {
      state.sweepHeld = false;
      state.hardSweep = false;
      settleThrow();
    }
  } else if (state.phase === 'settle') {
    state.settleTimer -= dt;
    if (state.settleTimer <= 0) advanceAfterSettle();
  } else if (state.phase === 'endScore') {
    state.settleTimer -= dt;
    if (state.settleTimer <= 0) advanceAfterEnd();
  }
  if (state.phase === 'aim') {
    state.sweepStamina = Math.min(1, state.sweepStamina + dt * 0.25);
  }
}

// ---- input ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  if (state.phase !== 'aim') return;
  const p = canvasPoint(event);
  const angle = Math.atan2(p.y - HOUSE.y, Math.max(60, p.x - 96));
  state.aimAngle = Math.max(-0.16, Math.min(0.16, angle));
});

canvas.addEventListener('wheel', (event) => {
  if (state.phase !== 'aim') return;
  event.preventDefault();
  state.aimSpeed = clampSpeed(state.aimSpeed - Math.sign(event.deltaY) * 7);
}, { passive: false });

canvas.addEventListener('mousedown', (event) => {
  ensureAudio(state.muted);
  const p = canvasPoint(event);
  if (state.phase === 'start') { beginMatch(); return; }
  if (state.phase === 'matchEnd') return;
  if (state.phase === 'aim') {
    const card = CALLS.findIndex((c, i) => {
      const y = CALL_CARD_Y + i * (CALL_CARD_H + 6);
      return p.x > PANEL.x && p.y >= y && p.y <= y + CALL_CARD_H;
    });
    if (card >= 0) {
      state.selectedCall = CALLS[card].id;
      return;
    }
    playerRelease();
  } else if (state.phase === 'slide' && state.turnTeam === 0) {
    state.sweepHeld = true;
  }
});
window.addEventListener('mouseup', () => {
  if (state.turnTeam === 0) state.sweepHeld = false;
});

function clampSpeed(v) {
  return Math.max(120, Math.min(380, v));
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { state.showHelp = !state.showHelp; return; }
  if (key === 'm') { state.muted = !state.muted; return; }
  if (key === 'p') { state.paused = !state.paused; return; }
  if (key === 'r' && state.phase !== 'start') { beginMatch(); return; }
  if (state.phase === 'start') {
    if (key === '1') state.difficulty = 0;
    else if (key === '2') state.difficulty = 1;
    else if (key === '3') state.difficulty = 2;
    else if (key === 'enter' || key === ' ') beginMatch();
    return;
  }
  if (state.phase === 'aim') {
    const call = CALLS.find((c) => c.key === key);
    if (call) state.selectedCall = call.id;
    else if (key === 'arrowleft') state.aimAngle = Math.max(-0.16, state.aimAngle - 0.0035);
    else if (key === 'arrowright') state.aimAngle = Math.min(0.16, state.aimAngle + 0.0035);
    else if (key === 'arrowup') state.aimSpeed = clampSpeed(state.aimSpeed + 6);
    else if (key === 'arrowdown') state.aimSpeed = clampSpeed(state.aimSpeed - 6);
    else if (key === 'c') state.aimCurl *= -1;
    else if (key === 'f') {
      if (state.nerve[0] >= 2) {
        state.steadyHand = !state.steadyHand;
        state.messageSub = state.steadyHand
          ? 'Steady hand armed (2 Nerve on release).'
          : 'Steady hand off.';
      } else {
        state.messageSub = 'A steady hand costs 2 Nerve — make a call first.';
      }
    } else if (key === 'enter') playerRelease();
    if (key.startsWith('arrow')) event.preventDefault();
  } else if (state.phase === 'slide' && state.turnTeam === 0) {
    if (key === ' ') { state.sweepHeld = true; event.preventDefault(); }
    if (key === 'e' && !state.hardSweep && state.nerve[0] >= 1) {
      state.nerve[0] -= 1;
      state.hardSweep = true;
      state.message = 'Hard sweep — Nerve spent';
    }
  }
  if (key === 'shift') state.fastForward = true;
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ' && state.turnTeam === 0) state.sweepHeld = false;
  if (key === 'shift') state.fastForward = false;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

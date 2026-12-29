// Rendering: top-down sheet, house, brush trails, sweepers, scoreboard,
// call cards and the Nerve meter. Everything is drawn, nothing is loaded.
import { CENTRE_Y, HACK, HOUSE, LINES, SHEET, STONE_R, TEAMS, VIEW, distToButton, inHouse } from './constants.js';
import { CALLS } from './calls.js';
import { predictPath, sweepStone } from './physics.js';

export const PANEL = { x: 968, w: 288 };
export const CALL_CARD_Y = 398;
export const CALL_CARD_H = 34;

const INK = '#10222f';
const PAPER = '#eef6fb';

export function drawGame(ctx, state) {
  ctx.fillStyle = '#0b1622';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawHeader(ctx, state);
  drawSheet(ctx, state);
  drawSidePanel(ctx, state);
  drawBottomBar(ctx, state);
  if (state.phase === 'start') drawStartOverlay(ctx, state);
  if (state.phase === 'matchEnd') drawMatchEndOverlay(ctx, state);
  if (state.showHelp) drawHelpOverlay(ctx);
  if (state.paused && state.phase !== 'start') drawPausedTag(ctx);
}

function drawHeader(ctx, state) {
  ctx.fillStyle = '#12283c';
  ctx.fillRect(0, 0, VIEW.w, 64);
  ctx.fillStyle = '#f4c95d';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CALLED SHOT CURLING', 24, 40);
  ctx.fillStyle = '#bcd4e6';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('name the shot · earn Nerve · keep the hammer', 26, 58);

  const endLabel = state.extraEnd ? `EXTRA END` : `END ${state.end} / 8`;
  headerChip(ctx, 520, endLabel, '#ffffff');
  const hammerTeam = TEAMS[state.hammer];
  headerChip(ctx, 668, `HAMMER ${state.hammer === 0 ? 'YOU' : 'MARA'}`, hammerTeam.pale);
  ctx.textAlign = 'right';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].pale;
  ctx.fillText(`YOU ${state.totals[0]}`, 1062, 44);
  ctx.fillStyle = '#8fb0c9';
  ctx.fillText('—', 1096, 44);
  ctx.fillStyle = TEAMS[1].pale;
  ctx.fillText(`${state.totals[1]} CPU`, 1256, 44);
  ctx.textAlign = 'left';
}

function headerChip(ctx, x, text, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  roundRect(ctx, x, 14, 138, 38, 9);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 69, 39);
  ctx.textAlign = 'left';
}

function drawSheet(ctx, state) {
  // Ice with a pebbled sheen.
  const grad = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
  grad.addColorStop(0, '#dceef7');
  grad.addColorStop(0.55, '#cfe6f3');
  grad.addColorStop(1, '#e6f3fa');
  ctx.fillStyle = grad;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 14);
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 14);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 260; i++) {
    const px = SHEET.x + ((i * 173) % SHEET.w);
    const py = SHEET.y + ((i * 97) % SHEET.h);
    ctx.fillRect(px, py, 2.4, 2.4);
  }
  // Faint delivery lanes so the long sheet reads as one rink, not empty ice.
  for (let lane = 0; lane < 4; lane++) {
    ctx.fillStyle = lane % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(120,170,205,0.10)';
    ctx.fillRect(SHEET.x, LINES.sideTop + lane * 120, SHEET.w, 120);
  }
  ctx.fillStyle = 'rgba(36,86,200,0.20)';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('DELIVERY →', 150, CENTRE_Y - 58);
  ctx.fillText('← SWEEPERS WORK THE LINE', 300, CENTRE_Y + 84);
  // Free guard zone shading.
  ctx.fillStyle = 'rgba(244,201,93,0.20)';
  ctx.fillRect(LINES.farHog, LINES.sideTop, HOUSE.x - HOUSE.rings[0] - LINES.farHog, LINES.sideBottom - LINES.sideTop);
  ctx.fillStyle = 'rgba(120,86,10,0.75)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('FREE GUARD ZONE', LINES.farHog + 8, LINES.sideTop + 18);

  drawHouse(ctx);
  // Lines.
  ctx.strokeStyle = 'rgba(36,86,200,0.55)';
  ctx.lineWidth = 3;
  line(ctx, SHEET.x + 8, CENTRE_Y, SHEET.x + SHEET.w - 8, CENTRE_Y);
  ctx.strokeStyle = 'rgba(16,34,47,0.65)';
  line(ctx, SHEET.x + 8, LINES.sideTop, SHEET.x + SHEET.w - 8, LINES.sideTop);
  line(ctx, SHEET.x + 8, LINES.sideBottom, SHEET.x + SHEET.w - 8, LINES.sideBottom);
  ctx.strokeStyle = 'rgba(217,54,54,0.75)';
  ctx.lineWidth = 5;
  line(ctx, LINES.nearHog, LINES.sideTop, LINES.nearHog, LINES.sideBottom);
  line(ctx, LINES.farHog, LINES.sideTop, LINES.farHog, LINES.sideBottom);
  ctx.strokeStyle = 'rgba(16,34,47,0.8)';
  ctx.lineWidth = 3;
  line(ctx, LINES.tee, LINES.sideTop, LINES.tee, LINES.sideBottom);
  line(ctx, LINES.back, LINES.sideTop, LINES.back, LINES.sideBottom);
  ctx.fillStyle = 'rgba(16,34,47,0.62)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('HOG', LINES.farHog - 12, LINES.sideBottom + 16);
  ctx.fillText('TEE', LINES.tee - 10, LINES.sideTop - 6);
  ctx.fillText('BACK', LINES.back - 16, LINES.sideBottom + 16);

  // The hack.
  ctx.fillStyle = '#33475c';
  roundRect(ctx, HACK.x - 34, CENTRE_Y - 16, 40, 32, 5);
  ctx.fill();
  ctx.fillStyle = '#f4c95d';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText('HACK', HACK.x - 30, CENTRE_Y + 4);

  // Brush trails under the stones.
  for (const s of state.stones) {
    if (s.trail && s.trail.length > 2) drawBrushTrail(ctx, s);
  }
  if (state.phase === 'aim') drawAimPreview(ctx, state);
  const counting = countingIds(state);
  for (const s of state.stones) {
    if (s.live) drawStone(ctx, s, counting.has(s.id));
  }
  if (state.phase === 'aim') drawStoneAtHack(ctx, state);
  drawSweepers(ctx, state);
  ctx.restore();
  ctx.strokeStyle = 'rgba(16,34,47,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 14);
  ctx.stroke();
}

function drawHouse(ctx) {
  const ringColours = ['#2456c8', '#f7fbff', '#d93636', '#f7fbff'];
  for (let i = 0; i < HOUSE.rings.length; i++) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.rings[i], 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,34,47,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.fillStyle = 'rgba(16,34,47,0.66)';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE', HOUSE.x, HOUSE.y - HOUSE.rings[0] - 10);
  ctx.textAlign = 'left';
}

function drawBrushTrail(ctx, stone) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const offset of [-9, 9]) {
    ctx.beginPath();
    stone.trail.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y + offset);
      else ctx.lineTo(p.x, p.y + offset);
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = TEAMS[stone.team].colour + '55';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawStone(ctx, stone, counting) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,34,47,0.28)';
  ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 5, stone.y - 6, 3, stone.x, stone.y, STONE_R + 2);
  body.addColorStop(0, '#f4f7f9');
  body.addColorStop(0.72, '#c3ced6');
  body.addColorStop(1, '#7e8b96');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,47,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = TEAMS[stone.team].colour;
  ctx.fill();
  // Handle, turned by the stone's rotation.
  const a = (stone.spin || 0) + stone.id;
  ctx.strokeStyle = TEAMS[stone.team].dark;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  line(ctx, stone.x - Math.cos(a) * 7, stone.y - Math.sin(a) * 7,
    stone.x + Math.cos(a) * 7, stone.y + Math.sin(a) * 7);
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#f4c95d';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawStoneAtHack(ctx, state) {
  drawStone(ctx, { x: HACK.x + 34, y: CENTRE_Y, team: state.turnTeam, spin: state.aimCurl, id: 99 }, false);
}

function drawAimPreview(ctx, state) {
  const points = predictPath(state.aimAngle, state.aimSpeed, state.aimCurl);
  ctx.save();
  ctx.setLineDash([3, 9]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = 'rgba(16,34,47,0.72)';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.setLineDash([]);
  const end = points[points.length - 1];
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = TEAMS[0].colour;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(state.aimCurl > 0 ? 'curl ↷ in-turn' : 'curl ↶ out-turn', HACK.x + 8, CENTRE_Y - 44);
  ctx.restore();
}

function drawSweepers(ctx, state) {
  const target = sweepStone(state.stones);
  if (!target || state.phase !== 'slide') return;
  const sweeping = state.sweepHeld || state.turnTeam === 1;
  for (const side of [-1, 1]) {
    const bx = target.x + 26;
    const by = target.y + side * 30 + (sweeping ? Math.sin(state.time * 26 + side) * 7 : 0);
    ctx.strokeStyle = '#5a3d1e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    line(ctx, bx + 20, by + side * 16, bx, by);
    ctx.fillStyle = sweeping ? '#f4c95d' : '#9db6c9';
    roundRect(ctx, bx - 13, by - 6, 26, 12, 4);
    ctx.fill();
    ctx.fillStyle = TEAMS[target.team].colour;
    ctx.beginPath();
    ctx.arc(bx + 26, by + side * 20, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (sweeping) {
    ctx.fillStyle = 'rgba(16,34,47,0.8)';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(state.hardSweep ? 'HARD SWEEP!' : 'SWEEPING', target.x - 34, target.y - 48);
  }
}

function countingIds(state) {
  const live = state.stones.filter((s) => s.live && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const ids = new Set();
  if (!live.length) return ids;
  for (const s of live) {
    if (s.team !== live[0].team) break;
    ids.add(s.id);
  }
  return ids;
}

function drawSidePanel(ctx, state) {
  ctx.fillStyle = '#12283c';
  roundRect(ctx, PANEL.x, SHEET.y, PANEL.w, SHEET.h, 14);
  ctx.fill();
  const x = PANEL.x + 18;
  ctx.fillStyle = PAPER;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('SCOREBOARD', x, SHEET.y + 30);
  // Per-end table.
  const colW = 26;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#8fb0c9';
  for (let e = 0; e < 8; e++) ctx.fillText(String(e + 1), x + 52 + e * colW, SHEET.y + 52);
  for (let team = 0; team < 2; team++) {
    const y = SHEET.y + 78 + team * 26;
    ctx.fillStyle = TEAMS[team].pale;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(TEAMS[team].name, x, y);
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = PAPER;
    for (let e = 0; e < 8; e++) {
      const v = state.scores[team][e];
      ctx.fillText(v === undefined ? '·' : String(v), x + 52 + e * colW, y);
    }
  }
  // Stones left this end.
  ctx.fillStyle = '#8fb0c9';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('STONES LEFT', x, SHEET.y + 140);
  for (let team = 0; team < 2; team++) {
    const y = SHEET.y + 160 + team * 24;
    ctx.fillStyle = TEAMS[team].pale;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(TEAMS[team].name, x, y + 4);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(x + 58 + i * 24, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < 8 - state.thrownCount[team] ? TEAMS[team].colour : 'rgba(255,255,255,0.14)';
      ctx.fill();
    }
  }
  // Nerve meters.
  ctx.fillStyle = '#8fb0c9';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('NERVE — earned by making your call', x, SHEET.y + 216);
  for (let team = 0; team < 2; team++) {
    const y = SHEET.y + 230 + team * 24;
    ctx.fillStyle = TEAMS[team].pale;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(TEAMS[team].name, x, y + 12);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i < state.nerve[team] ? '#f4c95d' : 'rgba(255,255,255,0.14)';
      roundRect(ctx, x + 58 + i * 30, y, 24, 13, 4);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#bcd4e6';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`calls made  you ${state.callsMade[0]}/${state.callsTried[0]} · Mara ${state.callsMade[1]}/${state.callsTried[1]}`, x, SHEET.y + 292);

  // Call cards.
  ctx.fillStyle = PAPER;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(state.turnTeam === 0 ? 'CALL YOUR SHOT' : 'MARA CALLS', x, CALL_CARD_Y - 12);
  CALLS.forEach((call, i) => {
    const y = CALL_CARD_Y + i * (CALL_CARD_H + 6);
    const selected = state.selectedCall === call.id;
    ctx.fillStyle = selected ? '#f4c95d' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, x - 4, y, PANEL.w - 28, CALL_CARD_H, 8);
    ctx.fill();
    ctx.fillStyle = selected ? INK : PAPER;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`${call.key}  ${call.name}`, x + 6, y + 22);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = selected ? 'rgba(16,34,47,0.75)' : '#9db6c9';
    ctx.fillText(`${call.hint} · +${call.nerve}`, x + 122, y + 22);
  });
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = '#12283c';
  roundRect(ctx, SHEET.x, 648, SHEET.w + PANEL.w + 16, 58, 12);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(state.message || '', 44, 676);
  ctx.fillStyle = '#9db6c9';
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText(state.messageSub || '', 44, 697);
  // Weight meter while aiming.
  if (state.phase === 'aim') {
    const x = 852;
    const t = Math.max(0, Math.min(1, (state.aimSpeed - 120) / 260));
    const label = state.aimSpeed < 175 ? 'guard weight' : state.aimSpeed < 225 ? 'draw weight' : state.aimSpeed < 300 ? 'hit weight' : 'peel weight';
    ctx.fillStyle = '#8fb0c9';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(`WEIGHT — ${label}`, x, 668);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, 676, 380, 13, 6);
    ctx.fill();
    ctx.fillStyle = t > 0.72 ? '#d93636' : t > 0.42 ? '#f4c95d' : '#57b06a';
    roundRect(ctx, x, 676, 380 * t, 13, 6);
    ctx.fill();
  }
}

function drawStartOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(7,17,28,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#12283c';
  roundRect(ctx, 290, 118, 700, 484, 18);
  ctx.fill();
  ctx.strokeStyle = '#f4c95d';
  ctx.lineWidth = 2;
  roundRect(ctx, 290, 118, 700, 484, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4c95d';
  ctx.font = '800 42px system-ui, sans-serif';
  ctx.fillText('CALLED SHOT CURLING', 640, 188);
  ctx.fillStyle = PAPER;
  ctx.font = '600 17px system-ui, sans-serif';
  const lines = [
    'Eight ends against Mara Voss. Eight stones each, alternating.',
    'Before every stone, CALL the shot: draw, takeout, guard, freeze, raise.',
    'Make the call and you earn Nerve. Spend it on a steady hand (F)',
    'or a hard sweep (E) while the stone is running.',
    'Only the team closest to the button scores. Blank ends keep the hammer;',
    'scoring hands last stone to the other rink.',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 640, 238 + i * 27));
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#bcd4e6';
  ctx.fillText('1 Club night    2 Bonspiel    3 Provincial', 640, 452);
  ctx.fillStyle = '#f4c95d';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to throw the first stone', 640, 512);
  ctx.fillStyle = '#8fb0c9';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Mouse aims · wheel sets weight · C curl · SPACE sweeps · H help', 640, 552);
  ctx.textAlign = 'left';
}

function drawMatchEndOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(7,17,28,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#12283c';
  roundRect(ctx, 340, 150, 600, 420, 18);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4c95d';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(state.winner === 0 ? 'YOU TAKE THE BONSPIEL' : 'MARA TAKES THE BONSPIEL', 640, 228);
  ctx.fillStyle = PAPER;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`YOU ${state.totals[0]} — ${state.totals[1]} CPU`, 640, 292);
  ctx.font = '600 17px system-ui, sans-serif';
  const rows = [
    `Calls made: you ${state.callsMade[0]}/${state.callsTried[0]} · Mara ${state.callsMade[1]}/${state.callsTried[1]}`,
    `Best end: you ${state.stats.bestEnd[0]} · Mara ${state.stats.bestEnd[1]} · blank ends ${state.stats.blankEnds}`,
    `Takeouts: you ${state.stats.takeouts[0]} · Mara ${state.stats.takeouts[1]}`,
  ];
  rows.forEach((text, i) => ctx.fillText(text, 640, 352 + i * 32));
  ctx.fillStyle = '#f4c95d';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('Press R for a rematch', 640, 508);
  ctx.textAlign = 'left';
}

function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(7,17,28,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = PAPER;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('How to play', 120, 130);
  ctx.font = '600 17px system-ui, sans-serif';
  const lines = [
    '1–5 or click a card: call draw / takeout / guard / freeze / raise',
    'Mouse: aim line · wheel or ↑↓: weight · ←→: fine aim · C: curl direction',
    'Click or Enter: release the stone · hold SPACE or mouse: sweep',
    'F before release: steady hand (2 Nerve) · E while sliding: hard sweep (1 Nerve)',
    'Sweeping carries the stone farther and holds it straighter; curl grows as it slows.',
    'A stone stopping short of the far hog line is removed. Guards are protected',
    'in the free guard zone until the sixth stone of the end.',
    'Shift: fast-forward · P: pause · M: mute · R: restart match · H: close help',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 120, 188 + i * 34));
}

function drawPausedTag(ctx) {
  ctx.fillStyle = 'rgba(7,17,28,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = PAPER;
  ctx.font = '800 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED — P to resume', 640, 370);
  ctx.textAlign = 'left';
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

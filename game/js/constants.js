// Sheet geometry and match constants for Called Shot Curling.
// The sheet runs left (hack) to right (house) so a whole end fits one glance.
export const VIEW = { w: 1280, h: 720 };
export const SHEET = { x: 24, y: 76, w: 928, h: 560 };
export const CENTRE_Y = 356;
export const HACK = { x: 96, y: CENTRE_Y };
export const HOUSE = { x: 792, y: CENTRE_Y, rings: [148, 98, 52, 17] };
export const LINES = {
  sideTop: 116,
  sideBottom: 596,
  nearHog: 268,
  farHog: 516,
  tee: HOUSE.x,
  back: 928,
};
export const STONE_R = 15;
export const STONES_PER_END = 8;
export const ENDS_IN_MATCH = 8;
export const ICE_FRICTION = 27;      // px/s^2 of plain deceleration
export const CURL_ACCEL = 5.4;       // lateral px/s^2 at a dead stop, scaled by speed
export const TEAMS = [
  { id: 0, name: 'YOU', skip: 'Your rink', colour: '#d93636', dark: '#8f1d1d', pale: '#ffb3ab' },
  { id: 1, name: 'CPU', skip: 'Mara Voss', colour: '#2456c8', dark: '#16336e', pale: '#aec6ff' },
];
export const DIFFICULTIES = [
  { name: 'Club night', aiError: 0.052, aiAim: 7.5 },
  { name: 'Bonspiel', aiError: 0.034, aiAim: 4.6 },
  { name: 'Provincial', aiError: 0.02, aiAim: 2.7 },
];
export function distToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}
export function inHouse(stone) {
  return distToButton(stone) <= HOUSE.rings[0] + STONE_R * 0.4;
}
export function inGuardZone(stone) {
  return stone.x > LINES.farHog && stone.x < HOUSE.x - HOUSE.rings[0] && !inHouse(stone)
    && stone.y > LINES.sideTop && stone.y < LINES.sideBottom;
}

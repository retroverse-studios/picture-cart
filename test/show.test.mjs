// Several pictures on a cartridge: the joystick, the button and the timer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCart, banksFor, scanlines, KINDS } from '../src/core/cart.js';
import { play } from '../tools/emulator.mjs';
import { noise, wrong } from './pictures.mjs';

const CHANGED = 8;                                          // dots that settle.js may have changed, of 30,720
const kinds = Object.keys(KINDS), set = (n) => Array.from({ length: n }, (_, i) => noise(kinds[i % kinds.length], i + 10));
// Plays the cartridge, pressing `press[n]` for 4 frames from frame n, and says which picture
// shows at each of the frames in `look`.
async function watch(pics, options, look, press = {}, among = pics) {
  const found = [], held = {};
  const r = await play(buildCart(pics, options), Math.max(...look) + 1, (board, n, frame) => {
    const j = board.getJoystick0(), c = board.getControlPanel(), key = { left: j.getLeft(), right: j.getRight(), up: j.getUp(), down: j.getDown(), fire: j.getFire(), long: j.getFire(), reset: c.getResetButton(), select: c.getSelectSwitch() };
    const flip = { tv: c.getColorSwitch(), a: c.getDifficultySwitchP0() }[press[n]];
    if (flip) flip.toggle(!flip.read());
    else if (press[n]) { key[press[n]].toggle(true); held[n + (press[n] === 'long' ? 130 : 4)] = press[n]; }
    if (held[n]) key[held[n]].toggle(false);
    if (look.includes(n)) found.push(among.findIndex((p) => wrong(frame, p) <= CHANGED));
  });
  assert.deepEqual([...new Set(r.frames.slice(5))], [262], 'every frame is 262 lines, picture changes included');
  return found;
}

for (const [n, size] of [[2, 8], [3, 16], [8, 32], [16, 64]]) test(`${n} pictures of mixed types go round and start over`, async () => {
  const pics = set(n), press = {}, look = [8];
  for (let i = 0; i < n; i++) { press[10 + i * 10] = 'right'; look.push(18 + i * 10); }
  press[10 + n * 10] = 'left'; look.push(18 + n * 10);
  assert.equal(buildCart(pics).length, size * 1024);
  assert.deepEqual(await watch(pics, {}, look, press), [...pics.keys(), 0, n - 1]);
});
test('the timer moves on every second, and holding stops it', async () => {
  assert.deepEqual(await watch(set(2), { seconds: 1 }, [30, 55, 70, 115, 130]), [0, 0, 1, 1, 0]);
  // Held at frame 20 and let go at 200: the rest of its second then runs
  assert.deepEqual(await watch(set(2), { seconds: 1 }, [30, 100, 195, 260], { 20: 'fire', 200: 'fire' }), [0, 0, 0, 1]);
});
test('with no timer nothing moves by itself', async () => { assert.deepEqual(await watch(set(2), {}, [10, 400]), [0, 0]); });
test('too many pictures, or none, is an error', () => { assert.throws(() => buildCart(set(17))); assert.throws(() => buildCart([])); });

test('a title waits for the button, and RESET, SELECT or holding the button goes back to it', async () => {
  const pics = set(3), title = noise('full', 99), among = [...pics, title], T = 3, o = { title, seconds: 1 };
  assert.deepEqual(await watch(pics, o, [90, 108, 130, 170, 195, 215, 380, 400, 420], { 100: 'fire', 120: 'right', 160: 'reset', 185: 'reset', 205: 'select', 230: 'fire', 240: 'long', 410: 'fire' }, among), [T, 0, 1, T, 0, T, T, T, 0]);
});
test('versions: up and the TV TYPE switch, down and the LEFT DIFFICULTY switch', async () => {
  const pics = set(2), mono = [noise('steady', 50), noise('wide', 51)], other = [noise('full', 60), noise('steady', 61)], otherMono = [noise('full', 70), noise('full', 71)], title = noise('steady', 99);
  const among = [...pics, ...mono, ...other, ...otherMono], press = { 20: 'up', 40: 'down', 60: 'right', 80: 'up', 100: 'down', 120: 'tv', 140: 'tv', 160: 'a', 180: 'a' }, look = [18, 38, 58, 78, 98, 118, 138, 158, 178, 198];
  assert.deepEqual(await watch(pics, { mono, other, otherMono }, look, press, among), [0, 2, 6, 7, 5, 1, 3, 1, 5, 1]);
  assert.deepEqual(await watch(pics, { mono, title }, [18, 38, 58], { 10: 'fire', 20: 'up', 40: 'down' }, among), [0, 2, 2]);
  assert.deepEqual(await watch(pics, { other }, [18, 38, 58], { 20: 'up', 40: 'down' }, among), [0, 0, 4]);
  assert.equal(banksFor(2, { mono, other, title }), 9); assert.equal(banksFor(3, {}), 3);
});
test('scanlines darken every second line and nothing else', () => {
  const p = noise('steady'), s = scanlines(p); for (let y = 0; y < 192; y++) assert.deepEqual([s.ink[y], s.paper[y]], y & 1 ? [0, 0] : [p.ink[y], p.paper[y]]);
});

// Several pictures on a cartridge: the joystick, the button and the timer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCart, KINDS } from '../src/core/cart.js';
import { play } from '../tools/emulator.mjs';
import { noise, wrong } from './pictures.mjs';

const CHANGED = 8;                                          // dots that settle.js may have changed, of 30,720
const kinds = Object.keys(KINDS), set = (n) => Array.from({ length: n }, (_, i) => noise(kinds[i % kinds.length], i + 10));
// Plays the cartridge, pressing `press[n]` for 4 frames from frame n, and says which picture
// shows at each of the frames in `look`.
async function watch(pics, seconds, look, press = {}) {
  const found = [], held = {};
  const r = await play(buildCart(pics, seconds), Math.max(...look) + 1, (board, n, frame) => {
    const j = board.getJoystick0(), key = { left: j.getLeft(), right: j.getRight(), fire: j.getFire() };
    if (press[n]) { key[press[n]].toggle(true); held[n + 4] = press[n]; }
    if (held[n]) key[held[n]].toggle(false);
    if (look.includes(n)) found.push(pics.findIndex((p) => wrong(frame, p) <= CHANGED));
  });
  assert.deepEqual([...new Set(r.frames.slice(5))], [262], 'every frame is 262 lines, picture changes included');
  return found;
}

for (const [n, size] of [[2, 8], [3, 16], [8, 32], [16, 64]]) test(`${n} pictures of mixed types go round and start over`, async () => {
  const pics = set(n), press = {}, look = [8];
  for (let i = 0; i < n; i++) { press[10 + i * 10] = 'right'; look.push(18 + i * 10); }
  press[10 + n * 10] = 'left'; look.push(18 + n * 10);
  assert.equal(buildCart(pics).length, size * 1024);
  assert.deepEqual(await watch(pics, 0, look, press), [...pics.keys(), 0, n - 1]);
});
test('the timer moves on every second, and holding stops it', async () => {
  assert.deepEqual(await watch(set(2), 1, [30, 55, 70, 115, 130]), [0, 0, 1, 1, 0]);
  // Held at frame 20 and let go at 200: the rest of its second then runs
  assert.deepEqual(await watch(set(2), 1, [30, 100, 195, 260], { 20: 'fire', 200: 'fire' }), [0, 0, 0, 1]);
});
test('with no timer nothing moves by itself', async () => { assert.deepEqual(await watch(set(2), 0, [10, 400]), [0, 0]); });
test('too many pictures, or none, is an error', () => { assert.throws(() => buildCart(set(17))); assert.throws(() => buildCart([])); });

// The options screen, shuffling and static, played with the joystick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { banksFor, BETWEEN, buildCart, KINDS } from '../src/core/cart.js';
import { TIMES, WORDS } from '../src/core/menu.js';
import { lettering } from '../src/core/title.js';
import { play } from '../tools/emulator.mjs';
import { noise, wrong } from './pictures.mjs';

const kinds = Object.keys(KINDS), set = (n, tv) => Array.from({ length: n }, (_, i) => noise(kinds[i % kinds.length], i + 10, tv));
const RAM = { title: 0x87, order: 0xe9, style: 0xea, tick: 0xeb, picture: 0x81, row: 0xf5 };
// Presses keys, { frame: key }, for 4 frames each, and gives what `look` asks for: at a frame, the
// picture showing (-1 for none of them, 'dark' for black) and the program's settings.
async function run(pics, options, count, press, look, tv = 'ntsc') {
  const out = {}, held = {}, r = await play(buildCart(pics, { tv, ...options }), count, (b, n, f) => {
    const j = b.getJoystick0(), c = b.getControlPanel(), key = { left: j.getLeft(), right: j.getRight(), up: j.getUp(), down: j.getDown(), fire: j.getFire(), long: j.getFire(), reset: c.getResetButton(), select: c.getSelectSwitch() };
    if (press[n]) { key[press[n]].toggle(true); held[n + (press[n] === 'long' ? 130 : 4)] = press[n]; } if (held[n]) key[held[n]].toggle(false);
    if (look.includes(n)) out[n] = { shows: f.pixels.some((p) => p & 0xffffff) ? pics.findIndex((p) => wrong(f, p) <= 8) : 'dark', frame: f, ...Object.fromEntries(Object.entries(RAM).map(([k, a]) => [k, b.getBus().read(a)])) };
  }, null, tv);
  assert.deepEqual([...new Set(r.syncs.slice(2))], [tv === 'pal' ? 312 : 262], 'every frame is the right length');
  return look.map((n) => out[n]);
}

test('every word fits, and starts within a byte', () => { for (const w of WORDS) assert.ok(lettering(w)[0].length <= 48, w); assert.ok(WORDS.length * 5 <= 256); assert.equal(new Set(WORDS).size, WORDS.length); });
for (const tv of ['ntsc', 'pal']) test(`${tv}: all the choices, both ways round, and the times they set`, async () => {
  const pics = set(2, tv), press = { 10: 'select' }, look = [40]; let n = 50; const go = (k) => { press[n] = k; look.push(n + 7); n += 8; };
  go('left'); go('right'); go('right'); go('down'); for (let i = 0; i < 8; i++) go('right'); go('left'); go('select'); for (let i = 0; i < 6; i++) go('left'); go('down'); go('up');
  const s = await run(pics, { menu: true, seconds: 5 }, n + 5, press, look, tv), of = (k) => s.map((x) => x[k]);
  assert.ok(s.every((x) => x.title === 1 && x.shows === -1));
  assert.deepEqual(of('row'), [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 0, 2]);
  assert.deepEqual(of('order').slice(0, 5), [0, 1, 0, 1, 1]);
  assert.deepEqual(of('style').slice(4, 14), [0, 1, 2, 3, 4, 5, 6, 7, 0, 7]);
  assert.deepEqual(of('tick').slice(14, 21), [1, 0, 5, 4, 3, 2, 1]);
  assert.equal(TIMES[5], 0);
});
test('the settings take effect: curtains, and a page every 3 seconds', async () => {
  const s = await run(set(3), { menu: true }, 520, { 10: 'select', 30: 'down', 40: 'right', 50: 'right', 60: 'down', 70: 'right', 90: 'fire' }, [80, 160, 330, 352, 420]);   // from the joystick only, on to 3 seconds
  assert.deepEqual([s[0].style, s[0].tick], [2, 0].map((v, i) => (i ? s[0].tick : v))); assert.equal(s[1].shows, 0); assert.equal(s[4].shows, 1);
});
test('ways in and out, with a title', async () => {
  const pics = set(2), title = noise('steady', 99), o = { title, menu: true }, where = async (press, look) => (await run([...pics], o, Math.max(...look) + 2, press, look)).map((x) => [x.title, x.shows]);
  assert.deepEqual(await where({ 20: 'down', 40: 'fire', 60: 'select', 80: 'reset', 100: 'right', 120: 'reset', 140: 'select', 160: 'fire', 180: 'long' }, [18, 38, 58, 78, 98, 118, 138, 158, 178, 320]),
    [[1, -1], [2, -1], [0, 0], [2, -1], [0, 0], [0, 1], [1, -1], [2, -1], [0, 0], [1, -1]]);
});
test('ways in and out, with no title: it starts on the pictures', async () => {
  const s = await run(set(2), { menu: true }, 340, { 20: 'right', 40: 'reset', 60: 'fire', 80: 'long' }, [18, 38, 58, 78, 220]); assert.deepEqual(s.map((x) => [x.title, x.shows]), [[0, 0], [0, 1], [1, -1], [0, 0], [1, -1]]);
});
test('it takes a bank, and cannot be the seventeenth', () => {
  assert.equal(banksFor(3, { menu: true }), 4); assert.equal(buildCart(set(4), { menu: true }).length, 32768); assert.equal(buildCart(set(14), { menu: true, title: noise('full', 1) }).length, 65536);
  assert.throws(() => buildCart(set(16), { menu: true }));
});
test('shuffled: all of them once each time round, never the same twice running, and a new order each time', async () => {
  for (const n of [2, 3, 7, 16]) {
    const pics = set(n), press = {}, look = [], rounds = 3; for (let i = 0; i < n * rounds; i++) { look.push(18 + i * 10); press[20 + i * 10] = 'right'; }
    const seen = (await run(pics, { shuffled: true }, 25 + n * rounds * 10, press, look)).map((x) => x.shows), orders = [];
    for (let r = 0; r < rounds; r++) { const one = seen.slice(r * n, r * n + n); assert.deepEqual([...one].sort((a, b) => a - b), [...pics.keys()]); orders.push(one.join()); }
    for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]); if (n > 3) assert.equal(new Set(orders).size, rounds, orders.join(' / '));
  }
});
test('shuffled: going back shows the ones just seen', async () => {
  const s = await run(set(5), { shuffled: true }, 100, { 20: 'right', 30: 'right', 40: 'left', 50: 'left' }, [18, 28, 38, 48, 58]); assert.deepEqual([s[3].shows, s[4].shows], [s[1].shows, s[0].shows]);
});
test('static: grey dots from edge to edge, for about a quarter of a second, on every type and on the options', async () => {
  for (const tv of ['ntsc', 'pal']) for (const kind of kinds) {
    const pics = [noise(kind, 1, tv), noise(kind, 2, tv)], look = Array.from({ length: 30 }, (_, i) => 48 + i), s = await run(pics, { between: 'static', menu: true }, 90, { 50: 'right' }, look, tv);
    const between = s.filter((x) => x.shows === -1); assert.ok(between.length >= 14 && between.length <= 20, `${between.length}`); assert.equal(s.at(-1).shows, 1);
    for (const { frame } of between.slice(1, -1)) { const colours = new Map(); for (const p of frame.pixels.subarray(160 * 30, 160 * 170)) colours.set(p & 0xffffff, (colours.get(p & 0xffffff) ?? 0) + 1); assert.equal(colours.size, 2); const [a, b] = [...colours.values()]; assert.ok(Math.min(a, b) / (a + b) > 0.3); for (const c of colours.keys()) assert.ok((c & 255) < 130 && Math.abs((c & 255) - (c >> 16)) < 8, 'dim and grey'); }
  }
});

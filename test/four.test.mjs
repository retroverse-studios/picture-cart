// Pictures with a second one to take turns with, and colour cells: every dot, in every frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { banksFor, buildCart, screen, turns, BETWEEN, KINDS } from '../src/core/cart.js';
import { TVS } from '../src/core/palette.js';
import { differences, play } from '../tools/emulator.mjs';
import { cells, noise, twins, wrong } from './pictures.mjs';

const kinds = Object.keys(KINDS), tvs = Object.keys(TVS), CHANGED = 8;   // dots that settle.js may have changed
const all = (tv) => [...kinds.map((k) => twins(k, 3, tv)), cells(3, tv), cells(4, tv, 66)];

for (const tv of tvs) test(`${tv}: random dots, alone on a cartridge`, async () => {
  for (const pic of all(tv)) {
    const n = turns(pic), last = [], rom = buildCart([pic], { tv }), seen = await play(rom, 60, (b, i, p) => { last[i % n] = p; }, null, tv), what = `${pic.kind} ${pic.cells ? 'cells' : 'twin'}`;
    assert.equal(rom.length, pic.twin ? 8192 : 4096); assert.deepEqual([...new Set(seen.syncs.slice(3))], [TVS[tv].lines], what);
    // Each frame is a different one of its frames, and they come in order
    const which = last.map((f) => Array.from({ length: n }, (_, h) => h).find((h) => differences(f, screen(pic, h)).wrong <= CHANGED));
    assert.deepEqual([...which].sort(), Array.from({ length: n }, (_, h) => h), what); which.forEach((h, i) => assert.equal(which[(i + 1) % n], (h + 1) % n, what + ' in turn'));
  }
});
test('the check notices a wrong colour in one cell', async () => {
  const pic = cells(3), seen = await play(buildCart([pic]), 20); assert.ok(wrong(seen, pic) <= CHANGED); assert.ok(wrong(seen, { ...pic, cells: pic.cells.map((c, i) => (i % 4 === 1 || i % 4 === 0 ? c ^ 16 : c)) }) > 500);
});
for (const between of BETWEEN) test(`${between}: a cartridge of every sort of picture keeps time and shows them in order`, async () => {
  const [a, b, c, d, e] = all('ntsc'), pics = [a, noise('steady', 9), d, b, e, c], title = noise('full', 99), press = { 10: 'fire' }, found = [], look = []; let held = null;
  for (let i = 0; i < 7; i++) { look.push(95 + i * 90); press[100 + i * 90] = 'right'; }
  const rom = buildCart(pics, { title, menu: true, between }); assert.equal(rom.length, 65536); assert.equal(banksFor(6, { title, menu: true, twins: 3 }), 11);
  const r = await play(rom, look.at(-1) + 1, (board, n, frame) => { const j = board.getJoystick0(), key = { fire: j.getFire(), right: j.getRight() }; if (held) { key[held].toggle(false); held = null; } if (press[n]) { held = press[n]; key[held].toggle(true); } if (look.includes(n)) found.push(pics.findIndex((p) => wrong(frame, p) <= CHANGED)); });
  assert.deepEqual(found, [0, 1, 2, 3, 4, 5, 0]); assert.deepEqual([...new Set(r.syncs.slice(3))], [262]);
});
test('versions: each has its own second picture', async () => {
  const pics = [twins('steady', 1), twins('full', 2)], mono = [twins('steady', 21), twins('full', 22)], other = [noise('steady', 31), pics[1]], otherMono = [cells(41), twins('wide', 42)], among = [...pics, ...mono, ...other, ...otherMono], found = [], press = { 20: 'up', 40: 'down', 60: 'right', 80: 'up' }; let held = null;
  const r = await play(buildCart(pics, { mono, other, otherMono }), 100, (board, n, frame) => { const j = board.getJoystick0(), key = { up: j.getUp(), down: j.getDown(), right: j.getRight() }; if (held) { key[held].toggle(false); held = null; } if (press[n]) { held = press[n]; key[held].toggle(true); } if (n % 20 === 18) found.push(among.findIndex((p) => wrong(frame, p) <= CHANGED)); });
  assert.deepEqual(found, [0, 2, 6, 7, 1]); assert.deepEqual([...new Set(r.syncs.slice(3))], [262]);   // the last is the plain one again, used twice
});
test('sixteen banks, and no more', () => { assert.equal(buildCart(Array.from({ length: 8 }, (_, i) => twins('steady', i))).length, 65536); assert.throws(() => buildCart(Array.from({ length: 9 }, (_, i) => twins('steady', i)))); });

// The slower checks of shuffling and the options screen, apart so that they run beside the others.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BETWEEN, buildCart, KINDS } from '../src/core/cart.js';
import { play } from '../tools/emulator.mjs';
import { noise } from './pictures.mjs';

const kinds = Object.keys(KINDS), set = (n, tv) => Array.from({ length: n }, (_, i) => noise(kinds[i % kinds.length], i + 10, tv));
test('shuffled: every picture is about as likely in every place', async () => {
  // RESET at many different moments deals again. Read from the program's list, at $D0
  const rom = buildCart(set(3).concat(set(2)), { shuffled: true }), places = Array.from({ length: 5 }, () => Array(5).fill(0)); let deals = 0;
  await play(rom, 3000, (b, n) => { const c = b.getControlPanel().getResetButton(); c.toggle(n % 11 < 3); if (n % 11 === 7) { deals++; for (let i = 0; i < 5; i++) places[i][b.getBus().read(0xd0 + i)]++; } });
  for (const p of places) for (const c of p) assert.ok(c > deals * 0.08 && c < deals * 0.34, JSON.stringify(places));
});
for (const tv of ['ntsc', 'pal']) test(`${tv}: every way between pages, to and from the options and the title`, async () => {
  for (const between of BETWEEN) {
    const held = { 50: 'down', 130: 'fire', 200: 'right', 280: 'select', 350: 'fire' }, at = [];
    const r = await play(buildCart(set(3, tv), { tv, between, menu: true, title: noise('full', 5, tv), shuffled: true }), 420, (b, n) => {
      const j = b.getJoystick0(), key = { down: j.getDown(), fire: j.getFire(), right: j.getRight(), select: b.getControlPanel().getSelectSwitch() };
      if (held[n]) key[held[n]].toggle(true); if (held[n - 4]) key[held[n - 4]].toggle(false); if ([45, 125, 195, 345, 415].includes(n)) at.push(b.getBus().read(0x87));
    }, null, tv);
    assert.deepEqual([...new Set(r.syncs.slice(2))], [tv === 'pal' ? 312 : 262], between); assert.deepEqual(at, [1, 2, 0, 2, 0], between);
  }
});

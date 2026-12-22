// node --test test/: one picture to a cartridge, run in an emulator. Every pixel must match.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCart, screen, KINDS } from '../src/core/cart.js';
import { convert } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
import { differences, play } from '../tools/emulator.mjs';
import { noise, wrong } from './pictures.mjs';

async function check(pic) {
  const rom = buildCart([pic]), last = [], seen = await play(rom, 40, (b, n, p) => { last[n & 1] = p; });
  assert.equal(rom.length, 4096);
  assert.deepEqual([...new Set(seen.frames.slice(5))], [262], 'every frame is 262 lines');
  for (const f of last) assert.equal(wrong(f, pic), 0);
  // The two frames of a flickering picture show different halves
  if (KINDS[pic.kind].duty < 1) assert.deepEqual([0, 1].map((h) => last.findIndex((f) => !differences(f, screen(pic, h)).wrong)).sort(), [0, 1]);
}

for (const kind of Object.keys(KINDS)) {
  test(kind + ': random dots in random colours', async () => { for (const seed of [1, 2, 3]) await check(noise(kind, seed)); });
  test(kind + ': the example picture', async () => { await check(convert(example(), { kind })); await check(convert(example(), { kind, shape: 'square', colours: 0, dither: 'pattern' })); });
}
test('the check notices one wrong dot', async () => {
  const pic = noise('steady'), seen = await play(buildCart([pic]), 10); assert.equal(wrong(seen, pic), 0); assert.equal(wrong(seen, { ...pic, bits: pic.bits.map((b, i) => (i === 5000 ? 1 - b : b)) }), 1);
});

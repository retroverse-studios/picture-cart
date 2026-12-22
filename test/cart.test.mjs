// node --test test/: cartridges run in an emulator, and the screen must match the preview.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCart, screen, LINES, WIDE } from '../src/core/cart.js';
import { convert } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
import { PALETTE } from '../src/core/palette.js';
import { differences, play } from '../tools/emulator.mjs';

async function check(pic) {
  const rom = buildCart(pic), seen = await play(rom, 60);
  assert.equal(rom.length, 4096);
  assert.deepEqual([...new Set(seen.frames.slice(5))], [262], 'every frame is 262 lines');
  return differences(seen, screen(pic)).wrong;
}

test('random dots in random colours on every line come out exactly', async () => {
  let s = 1; const roll = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; };
  const pic = { ink: new Uint8Array(LINES).map(() => roll(128) * 2), paper: new Uint8Array(LINES).map(() => roll(128) * 2), bits: new Uint8Array(LINES * WIDE).map(() => roll(2)) };
  assert.equal(await check(pic), 0);
  // and the check can fail: one wrong dot in the picture is noticed
  const seen = await play(buildCart(pic), 10); pic.bits[5000] ^= 1;
  assert.equal(differences(seen, screen(pic)).wrong, 1);
});

for (const options of [{}, { shape: 'tall' }, { shape: 'square', colours: 0 }, { dither: 'pattern', zoom: 3, x: 0, y: 1 }, { dither: 'none', colours: 8 }])
  test('the example picture, ' + JSON.stringify(options), async () => { assert.equal(await check(convert(example(), options)), 0); });

test('one hue uses only that hue, and black', () => {
  const pic = convert(example(), { colours: 0 });
  for (const c of [...pic.ink, ...pic.paper]) assert.ok(c < 16, 'colour ' + c);
  const blue = convert(example(), { colours: 8 });
  for (const c of [...blue.ink, ...blue.paper]) assert.ok(c === 0 || c >> 4 === 8, 'colour ' + c);
});

test('a flat photo in a console colour comes back as that colour', () => {
  for (const i of [0, 20, 77, 127]) {
    const data = new Uint8ClampedArray(64 * 64 * 4); for (let p = 0; p < 4096; p++) data.set([...PALETTE[i], 255], p * 4);
    const pic = convert({ width: 64, height: 64, data }), shown = screen(pic), at = (96 * 160 + 80) * 4;
    assert.deepEqual([...shown.slice(at, at + 3)], PALETTE[i]);
  }
});

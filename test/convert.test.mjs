// The converter on its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screen, KINDS } from '../src/core/cart.js';
import { convert, frame, DEFAULTS } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
import { PALETTE } from '../src/core/palette.js';

const flat = (w, h, at) => { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) data.set([...at(i % w, Math.floor(i / w)), 255], i * 4); return { width: w, height: h, data }; };
const kinds = Object.keys(KINDS);

test('one hue uses only that hue, and black', () => {
  for (const kind of kinds) for (const hue of [0, 8]) { const pic = convert(example(), { kind, colours: hue }); for (const c of [...pic.ink, ...pic.paper]) assert.ok(c === 0 || c >> 4 === hue, `${kind}: colour ${c}`); }
});
test('a flat photo in a console colour comes back as that colour', () => {
  for (const kind of kinds) for (const i of [0, 20, 77, 127]) {
    const shown = screen(convert(flat(64, 64, () => PALETTE[i]), { kind })), at = (96 * 160 + 80) * 4;
    assert.deepEqual([...shown.slice(at, at + 3)], PALETTE[i], `${kind} colour ${i}`);
  }
});
test('fill crops, stretch keeps the whole photo, and both use every line', () => {
  for (const kind of kinds) {
    const fill = frame(1000, 500, { ...DEFAULTS, kind }), all = frame(1000, 500, { ...DEFAULTS, kind, shape: 'stretch' });
    assert.equal(fill.lines, 192); assert.equal(all.lines, 192);
    assert.ok(fill.w < 1000 && Math.abs(fill.h - 500) < 0.01); assert.deepEqual([all.w, all.h], [1000, 500]);
  }
});
test('a shorter picture shows the photo again at that height, not a slice of it', () => {
  for (const kind of kinds) for (const tall of [128, 96, 64]) {
    const all = frame(1000, 500, { ...DEFAULTS, kind, tall, shape: 'stretch' }), fill = frame(1000, 500, { ...DEFAULTS, kind, tall }), square = frame(1000, 1000, { ...DEFAULTS, kind, tall, shape: 'photo' });
    assert.deepEqual([all.lines, all.w, all.h], [tall, 1000, 500]); assert.equal(fill.lines, tall); assert.ok(square.lines <= tall);
    assert.ok(Math.abs(fill.w / fill.h - (KINDS[kind].wide * KINDS[kind].dot * 12 / 7) / tall) < 0.01);
    const pic = convert(example(), { kind, tall }); assert.deepEqual([pic.lines, pic.top], [tall, (192 - tall) / 2]);
  }
});
test('crisp keeps a checkerboard black and white where smooth turns it grey', () => {
  const board = flat(960, 960, (x, y) => Array(3).fill((x + y) & 1 ? 255 : 0)), o = { kind: 'steady', dither: 'none', levels: false, sharpen: 0, colours: 0 };
  assert.ok([...convert(board, { ...o, shrink: 'smooth' }).ink].every((c) => c > 4 && c < 14));
  assert.ok([...convert(board, { ...o, shrink: 'crisp' }).ink].some((c) => c === 0 || c === 14));
});

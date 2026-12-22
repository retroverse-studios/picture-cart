// Pages: layouts, mounts and captions, on the page and on a cartridge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCart, KINDS, LINES } from '../src/core/cart.js';
import { convert } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
import { cells, greyed, LAYOUT_NAMES, makePage, MOUNTS, pageFrame, photosIn } from '../src/core/page.js';
import { PALETTES } from '../src/core/palette.js';
import { titlePicture } from '../src/core/title.js';
import { play } from '../tools/emulator.mjs';
import { wrong } from './pictures.mjs';

const kinds = Object.keys(KINDS), photo = example();
const runs = async (pic, tv = 'ntsc') => { const last = [], r = await play(buildCart([pic], { tv }), 12, (b, n, p) => { last[n & 1] = p; }, null, tv); assert.deepEqual([...new Set(r.syncs.slice(3))], [tv === 'pal' ? 312 : 262]); for (const f of last) assert.ok(wrong(f, pic) <= 1); };

test('a photo with nothing added is what the converter makes of it', () => { for (const kind of kinds) assert.deepEqual(makePage(photo, { kind }), convert(photo, { kind })); });
for (const tv of ['ntsc', 'pal']) for (const kind of kinds) test(`${kind}, ${tv}: a mount in every colour and width, right on the cartridge`, async () => {
  for (const [mount, mountColour] of [['thin', 'White'], ['wide', 'Red'], ['wide', 'Blue']]) {
    const pic = makePage(photo, { kind, tv, mount, mountColour, caption: 'OUR HOLIDAY' }); await runs(pic, tv);
    assert.equal(pic.mount, kind === 'full' ? undefined : pic.paper[0]); assert.equal(pic.paper[0], pic.paper[191]); assert.ok(pic.lines < LINES - 20);
  }
});
test('the cells of every layout stay apart and inside, and leave the mount between rows', () => {
  for (const layout of LAYOUT_NAMES) for (const [wide, lines] of [[96, 192], [48, 150], [40, 64]]) {
    const at = cells(layout, wide, lines), seen = new Uint8Array(wide * lines); assert.equal(at.length, photosIn(layout));
    for (const c of at) { assert.ok(c.w >= wide / 2 && c.h > 10); for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) { assert.ok(y < lines && x < wide); assert.equal(seen[y * wide + x]++, 0); } }
    assert.ok(seen[0] && seen[wide * lines - 1], 'to the corners');
  }
  const pic = makePage(photo, { kind: 'steady', layout: 'stack2', mount: 'wide', mountColour: 'Gold' }), middle = pic.top + pic.lines / 2; assert.equal(pic.paper[middle], MOUNTS.Gold);
  assert.ok(!pic.bits.subarray(middle * 48, middle * 48 + 48).includes(1));
});
test('captions: wrapped to fit, never over the photo, and left out if they cannot be drawn', () => {
  for (const kind of kinds) for (const mount of ['none', 'thin', 'wide']) for (const caption of ['1998', 'SUMMER AT THE BEACH', 'ABCDEFGHIJKLMNOPQRSTUVWX']) {
    const o = { kind, mount, caption }, pic = makePage(photo, o), f = pageFrame(photo.width, photo.height, o); assert.deepEqual([pic.top, pic.lines], [f.top, f.lines]);
    let lit = 0; for (let y = 0; y < LINES; y++) if (y < pic.top || y >= pic.top + pic.lines) for (let x = 0; x < pic.wide; x++) lit += pic.bits[y * pic.wide + x];
    assert.ok(lit > 20, `${kind} ${mount} ${caption}`); assert.ok(pic.top >= 0 && pic.top + pic.lines <= LINES - 14);
  }
  // Strong enough to read, whatever the frame
  const bright = (c) => (c & 14) / 14; for (const kind of kinds) for (const mountColour of Object.keys(MOUNTS)) { const pic = makePage(photo, { kind, mount: 'wide', mountColour, caption: 'HI' }), y = pic.top + pic.lines + 6; assert.ok(Math.abs(bright(pic.ink[y]) - bright(pic.paper[y])) > 0.5, `${kind} ${mountColour}`); }
  assert.deepEqual(makePage(photo, { kind: 'steady', caption: 'é' }), convert(photo, { kind: 'steady' }));
});
test('in black and white everything is grey, the mount as well', () => {
  for (const tv of ['ntsc', 'pal']) { const grey = (c) => { const [r, g, b] = PALETTES[tv][c >> 1]; return r === g && g === b; }, pic = makePage(photo, { kind: 'steady', tv, mount: 'wide', mountColour: 'Red', caption: 'HI' }, true); assert.ok([...pic.ink, ...pic.paper, pic.mount].every(grey));
    const card = greyed(titlePicture({ lines: ['HI'], tv })); assert.ok([...card.ink, ...card.paper].every(grey)); }
});

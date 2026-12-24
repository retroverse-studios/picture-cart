// The looks, the dyes and the negative.
import { test as add } from 'node:test';
import assert from 'node:assert/strict';
import { buildCart, screen, KINDS } from '../src/core/cart.js';
import { convert } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
import { makePage } from '../src/core/page.js';
import { colourOn, PALETTES, TVS } from '../src/core/palette.js';
import { INKS, STYLES, TINTS } from '../src/core/styles.js';
import { play } from '../tools/emulator.mjs';
import { wrong } from './pictures.mjs';

// test.sh runs these in two parts at once, PART=1 and 2. With no PART, all of them
let count = 0; const part = Number(process.env.PART ?? 0), test = (name, run) => { if (!part || count++ % 2 === part - 1) add(name, run); };
const kinds = Object.keys(KINDS), tvs = Object.keys(TVS), draws = Object.keys(STYLES).filter((s) => STYLES[s].drawn), inked = draws.filter((s) => STYLES[s].inked && !STYLES[s].two), two = draws.filter((s) => STYLES[s].two);
// The mean light of part of a picture, as the eye blends it
const glow = (p, x0, x1) => { const s = screen(p); let n = 0, k = 0; for (let y = 80; y < 112; y++) for (let x = x0; x < x1; x++, k++) { const i = (y * 160 + x) * 4; n += s[i] * 0.3 + s[i + 1] * 0.59 + s[i + 2] * 0.11; } return n / k; };
const flat = (w, h, at) => { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) data.set([...at(i % w, Math.floor(i / w)), 255], i * 4); return { width: w, height: h, data }; };
const lit = (p) => p.bits.reduce((n, b) => n + b, 0) / (p.wide * p.lines), light = (tv, c) => { const [r, g, b] = PALETTES[tv][c >> 1]; return r * 0.3 + g * 0.59 + b * 0.11; };
const ball = flat(300, 300, (x, y) => ((x - 150) ** 2 + (y - 150) ** 2 < 80 ** 2 ? [240, 200, 90] : [20, 30, 70]));

test('every look, type, TV and height gives a whole picture', () => {
  for (const style of Object.keys(STYLES)) for (const kind of kinds) for (const tv of tvs) for (const tall of [192, 64]) {
    const p = convert(example(), { style, kind, tv, tall }), what = [style, kind, tv, tall].join(' ');
    assert.deepEqual([p.lines, p.top, p.bits.length], [tall, (192 - tall) / 2, 192 * KINDS[STYLES[style].cells ? 'wide' : kind].wide], what); assert.ok(lit(p) > 0.01 && lit(p) < 0.99, what + ' is not blank');
    assert.deepEqual([!!p.twin, !!p.cells], [!!STYLES[style].two, !!STYLES[style].cells], what); if (p.twin) assert.notDeepEqual(p.twin.bits, p.bits, what);
    if (STYLES[style].drawn) for (let y = p.top; y < p.top + tall; y += 2) assert.deepEqual([p.ink[y], p.paper[y]], [p.ink[y + 1], p.paper[y + 1]], what + ': two lines share their colours');
  }
});
test('the looks in two colours use those two', () => {
  for (const style of inked) for (const tv of tvs) for (const [ink, [behind, dot]] of Object.entries(INKS)) { const p = convert(ball, { style, tv, ink }); assert.deepEqual([...new Set(p.paper)], [colourOn(tv, behind)]); assert.deepEqual([...new Set(p.ink)], [colourOn(tv, dot)]); }
});
test('light stays light, whichever of the two colours is the ink', () => {
  for (const style of ['bold', 'shaded', 'twotone']) for (const ink of Object.keys(INKS)) for (const tv of tvs) {
    const p = convert(ball, { style, tv, ink, kind: 'steady', shape: 'stretch' }), mean = (x0, x1) => { let s = 0, n = 0; for (let y = 80; y < 112; y++) for (let x = x0; x < x1; x++, n++) s += light(tv, p.bits[y * p.wide + x] ? p.ink[y] : p.paper[y]); return s / n; };
    assert.ok(mean(16, 32) > mean(0, 6) + 20, `${style}, ${ink}, ${tv}: the ball is lighter than what is around it`);
    const n = convert(ball, { style, tv, ink, kind: 'steady', shape: 'stretch', negative: true }); assert.notDeepEqual(n.bits, p.bits, 'and a negative differs');
  }
});
test('Edges draws a line round a ball and nothing inside it', () => {
  const p = convert(ball, { style: 'edges', kind: 'wide', shape: 'stretch' }), row = (y) => [...p.bits.subarray(y * 96, y * 96 + 96)]; const on = row(96).flatMap((b, x) => (b ? [x] : []));
  assert.ok(on.length >= 2 && on.length <= 6, 'two thin sides'); assert.ok(on.every((x) => Math.abs(Math.abs(x - 47.5) - 25.6) < 3), 'where the ball ends: ' + on); assert.ok(!row(5).includes(1));
});
test('a dye keeps to its colour, and black and white has none', () => {
  const photo = flat(200, 200, (x, y) => [x, y, 255 - x]);
  for (const id of Object.keys(TINTS)) assert.notDeepEqual(convert(photo, { colours: id }).ink, convert(photo).ink);
  const [r, , b] = [0, 1, 2].map((c) => { const s = screen(convert(photo, { colours: 'amber', kind: 'steady' })); let n = 0; for (let i = c; i < s.length; i += 4) n += s[i]; return n; }); assert.ok(r > b * 1.5, 'amber is warm');
  for (const style of Object.keys(STYLES)) for (const tv of tvs) for (const colours of ['all', 'rose', '12']) { const p = makePage(photo, { style, tv, colours, ink: 'Yellow on blue', mount: 'thin', mountColour: 'Red' }, true); for (const c of [...p.ink, ...p.paper, p.mount]) assert.ok(c < 16, `${style} ${tv}: colour ${c}`); for (const c of [...(p.twin?.ink ?? []), ...(p.cells ?? [])]) assert.ok(c < 16, `${style} ${tv}: colour ${c}`); }
});
test('Flat has no scattered dots', () => assert.deepEqual(convert(example(), { style: 'flat' }), convert(example(), { dither: 'none' })));
test('a style nobody has heard of is a photo', () => assert.deepEqual(convert(example(), { style: 'x', ink: 'y' }), convert(example())));
test('four tones run from dark to light, whichever of the two colours is the ink', () => {
  const steps = flat(400, 200, (x) => Array(3).fill([8, 70, 150, 250][Math.floor(x / 100)]));
  for (const style of two) for (const kind of kinds) for (const tv of tvs) for (const ink of style === 'fourtone' ? Object.keys(INKS) : ['x']) {
    const { left, dot, wide } = KINDS[kind], w = (wide * dot) / 4, p = convert(steps, { style, kind, tv, ink, shape: 'stretch', sharpen: 0 }), v = [0, 1, 2, 3].map((k) => glow(p, left + k * w + w / 4, left + (k + 1) * w - w / 4));
    assert.ok(v[1] > v[0] + 3 && v[3] > v[2] + 3 && v[2] > v[0] + 10, `${style}, ${kind}, ${tv}, ${ink}: ${v.map(Math.round)}`);
  }
});
test('Four colours has no more than four', () => {
  const photo = flat(200, 200, (x, y) => [x, y, 255 - x]);
  for (const kind of kinds) for (const tv of tvs) { const p = convert(photo, { style: 'fourcolours', kind, tv }), s = screen(p), seen = new Set(), { left, dot, wide } = KINDS[kind]; for (let y = 0; y < 192; y++) for (let x = left; x < left + wide * dot; x++) seen.add(s.subarray((y * 160 + x) * 4, (y * 160 + x) * 4 + 3).join()); assert.ok(seen.size > 1 && seen.size <= 4, `${kind} ${tv}: ${seen.size}`); }
});
test('Colour cells gives columns their own colours on the same line', () => {
  const p = convert(flat(960, 192, (x) => [[230, 40, 40], [40, 200, 40], [60, 80, 240], [230, 220, 60]][Math.floor(x / 80) % 4]), { style: 'cells', shape: 'stretch' });
  for (let r = 0; r < 96; r += 9) assert.equal(new Set([...p.cells.subarray(r * 4, r * 4 + 4)].map((c) => c >> 4)).size, 4, 'four hues at once'); assert.ok(p.paper.every((c) => c === 0));
});
test('every look that flickers has one that does not to stand in for it', () => { for (const s of Object.values(STYLES)) if (s.two || s.cells) { const c = STYLES[s.calm]; assert.ok(c && !c.two && !c.cells, s.label); } });
test('the console shows each look as the preview does', async () => {
  for (const tv of tvs) for (const style of draws) for (const kind of STYLES[style].cells ? ['wide'] : STYLES[style].two ? kinds : ['steady', 'full']) for (const layout of ['one', 'comic']) {
    const p = makePage(example(), { style, kind, tv, layout, ink: 'Yellow on blue', mount: 'wide', mountColour: 'Red', caption: 'a look at it, twice over' }), seen = await play(buildCart([p], { tv }), 12, null, null, tv), what = [tv, style, kind, layout].join(' ');
    assert.ok(wrong(seen, p) <= 8, what); assert.deepEqual([...new Set(seen.syncs.slice(3))], [TVS[tv].lines], what);
  }
});

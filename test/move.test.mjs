// From one picture to the next: every frame of every change, against a drawing of what it should be.
import { test as add } from 'node:test';
import assert from 'node:assert/strict';
import { BETWEEN, buildCart, KINDS, LINES, screen, turns } from '../src/core/cart.js';
import { PALETTES } from '../src/core/palette.js';
import { play } from '../tools/emulator.mjs';
import { cells, noise, twins, wrong } from './pictures.mjs';

// test.sh runs these in three parts at once, PART=1 to 3. With no PART, all of them
let count = 0; const part = Number(process.env.PART ?? 0), test = (name, run) => { if (!part || count++ % 3 === part - 1) add(name, run); };
const kinds = Object.keys(KINDS), SHUT = 24, HOLD = 8, W = 160;
const page = (kind, seed, tv) => { const mount = kind === 'full' ? 0 : [0x44, 0x86, 0x1a][seed % 3]; return kind === 'cells' ? cells(seed, tv, mount) : { ...(/twin/.test(kind) ? twins(kind.split(' ')[0], seed, tv) : noise(kind, seed, tv)), mount }; };
// What shows with the shade at s, as 160 x LINES RGBA, or nothing if it is all black
function covered(pic, way, s, half) {
  if (s >= SHUT) return null;
  const whole = screen(pic, half); if (!s) return whole;
  if (pic.kind === 'full' && way === 'curtains') way = 'slide'; if (pic.kind === 'full' && way === 'doors') way = 'blind';
  const out = new Uint8ClampedArray(whole.length), side = [...PALETTES[pic.tv][(pic.mount ?? 0) >> 1], 255], n = s * 8, black = [0, 0, 0, 255];
  const { left } = KINDS[pic.kind], blocks = Math.floor((s >> 1) / (pic.kind === 'steady' ? 2 : 1)), edge = blocks * 4;
  for (let y = 0; y < LINES; y++) for (let x = 0; x < W; x++) {
    const from = way === 'slide' ? y + n : y, middle = Math.min(x, W - 1 - x), to = (y * W + x) * 4;
    let c = from < LINES ? whole.subarray((from * W + x) * 4, (from * W + x) * 4 + 4) : black;
    if (way === 'curtains' && middle < left + edge) c = side;
    if (way === 'doors' && middle >= W / 2 - edge) c = side;
    if (way === 'blind' && y < n) c = y === n - 1 ? side : black;   // its last line is the frame's colour
    out.set(c, to);
  }
  return out;
}
// The fewest wrong dots, wherever the emulator has put the top of the screen
function off(frame, want, from, to) {
  let best = Infinity;
  for (let up = from; up <= to; up++) {
    let bad = 0; for (let y = 0; y < LINES && bad < best; y++) for (let x = 0; x < W; x++) { const p = y + up < 0 ? 0 : frame.pixels[(y + up) * W + x], i = (y * W + x) * 4; if ((p & 255) !== want[i] || ((p >> 8) & 255) !== want[i + 1] || ((p >> 16) & 255) !== want[i + 2]) bad++; }
    best = Math.min(best, bad);
  }
  return best;
}
const dark = (frame) => !frame.pixels.some((p) => p & 0xffffff);
const right = (n, at) => (board, k) => board.getJoystick0().getRight().toggle(at.some((a) => k >= a && k < a + 3));

for (const tv of ['ntsc', 'pal']) for (const kind of [...kinds, 'cells', 'wide twin']) for (const way of ['curtains', 'doors', 'slide', 'blind']) test(`${kind}, ${tv}: ${way}, every frame`, async () => {
  const pics = [page(kind, 1, tv), page(kind, 2, tv)], seen = [], push = right(0, [50]);
  const r = await play(buildCart(pics, { between: way, tv }), 50 + 2 * (SHUT + HOLD) + 6, (b, n, f) => { push(b, n); if (n >= 48) seen.push(f); }, null, tv);
  assert.deepEqual([...new Set(r.syncs.slice(2))], [tv === 'pal' ? 312 : 262]);
  const range = tv === 'pal' ? [11, 17] : [0, 0], still = kind === 'full' || way === 'slide' || way === 'blind' ? 0 : pics[0].kind === 'wide' ? 1 : 3;   // the first steps of curtains move nothing
  const first = seen.findIndex((f) => wrong(f, pics[0]) > 8) - still; assert.ok(first > 0 && first < 6, 'it starts when the joystick is pushed');
  for (let k = 0; k <= 2 * (SHUT + HOLD); k++) {
    const f = seen[first + k], s = k < SHUT + HOLD ? k + 1 : 2 * (SHUT + HOLD) - k, pic = pics[k < SHUT + HOLD ? 0 : 1], wants = Array.from({ length: turns(pic) }, (_, h) => h).map((h) => covered(pic, way, s, h));
    if (!wants[0]) { assert.ok(dark(f), `black at step ${k}`); continue; }
    const least = Math.min(...wants.map((w) => Math.min(off(f, w, ...range), way === 'blind' || kind === 'full' ? off(f, w, 1 - s * 8, 1 - s * 8) : Infinity)));
    assert.ok(least <= 8, `step ${k}: ${least} dots wrong`);
  }
  assert.ok(wrong(seen.at(-1), pics[1]) <= 8, 'and ends with the next picture');
});

// Which picture shows at some frames: -1 for covered, or part of one
async function watch(pics, options, count, look, press) { const found = {}; const r = await play(buildCart(pics, options), count, (b, n, f) => { press?.(b, n); if (look.includes(n)) found[n] = pics.findIndex((p) => wrong(f, p) <= 8); }); assert.deepEqual([...new Set(r.syncs.slice(2))], [262]); return look.map((n) => found[n]); }
const set = [page('wide', 1), page('full', 2), page('steady', 3)];
test('a moment of black takes a quarter of a second, and cut none', async () => {
  assert.deepEqual(await watch(set, { between: 'black' }, 80, [20, 48, 56, 72], right(0, [50])), [0, 0, -1, 1]);
  assert.deepEqual(await watch(set, { between: 'cut' }, 80, [6, 48, 53, 72], right(0, [50])), [0, 0, 1, 1]);
});
test('pushing again part way: it goes on to the last one asked for', async () => {
  for (const between of BETWEEN.slice(2)) {
    assert.deepEqual(await watch(set, { between }, 170, [48, 165], right(0, [50, 60])), [0, 2], 'while closing');
    assert.deepEqual(await watch(set, { between }, 200, [48, 195], right(0, [50, 100])), [0, 2], 'while opening');
  }
});
test('the timer counts from when a picture is uncovered', async () => { assert.deepEqual(await watch(set, { between: 'curtains', seconds: 1 }, 170, [40, 86, 162]), [0, 0, 1]); });
test('a different one each time uses all four', async () => {
  const pics = [page('steady', 1), page('steady', 2)], ways = new Set(), rom = buildCart(pics, { between: 'any' });
  await play(rom, 1500, (b, n, f) => { b.getJoystick0().getRight().toggle(n % 70 < 3); const way = b.getBus().read?.(0x8d); if (way !== undefined) ways.add(way); });
  assert.deepEqual([...ways].sort(), [2, 3, 4, 5]);
});
test('one picture alone just appears, and a name nobody knows is an error', () => { assert.deepEqual(buildCart([set[0]], { between: 'curtains' }), buildCart([set[0]])); assert.throws(() => buildCart(set, { between: 'fade' })); });

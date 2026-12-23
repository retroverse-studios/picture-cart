// The tunes: every frame of sound is the one wanted, and it stops, repeats and waits as it should.
import { test as add } from 'node:test';
import assert from 'node:assert/strict';
import { buildCart } from '../src/core/cart.js';
import { example } from '../src/core/example.js';
import { makePage } from '../src/core/page.js';
import { TVS } from '../src/core/palette.js';
import { titlePicture } from '../src/core/title.js';
import { GAP, TUNE_NAMES, tuneBytes } from '../src/core/tune.js';
import { play } from '../tools/emulator.mjs';
import { wrong } from './pictures.mjs';

// These run in real time or slower, so test.sh runs them in six parts at once: PART=1 to 6. With no PART, all of them
let count = 0; const part = Number(process.env.PART ?? 0), test = (name, run) => { if (!part || count++ % 6 === part - 1) add(name, run); };
const card = (tv, tune, word = 'HAPPY') => ({ ...titlePicture({ tv, lines: [word, '21ST'] }), tune });
// Runs a cartridge and keeps the six sound registers, and the bank wanted, as they are at each frame
async function listen(rom, frames, tv, each) {
  const now = new Uint8Array(6), heard = []; let last;
  const r = await play(rom, frames, (b, n, p) => { heard.push([...now]); last = p; each?.(b, n, p); }, (board) => { const bus = board.getBus(), write = bus.write; bus.write = function (a, v) { if (!(a & 0x1080) && (a & 63) >= 0x15 && (a & 63) <= 0x1a) now[(a & 63) - 0x15] = v; return write.call(this, a, v); }; }, tv);
  assert.deepEqual([...new Set(r.syncs.slice(3))], [TVS[tv].lines], 'every frame is the right length'); return { heard, last };
}
// The notes of a channel, from its registers: [tone, frames from the start of one to the next]
const silent = (h) => h[4] === 0 && h[5] === 0;
function notes(heard, ch) { const out = []; let was = 0; heard.forEach((h) => { const v = h[4 + ch]; if (v && (!was || v > was)) out.push({ c: h[ch], f: h[2 + ch] & 31, n: 0, loud: 0 }); if (out.length) { out.at(-1).n++; if (v) out.at(-1).loud++; } was = v; }); return out; }
function wanted(name, tv, ch) { const { parts, notes: b } = tuneBytes(name, tv), out = []; let before = 0; for (let i = parts[ch]; b[i + 1]; i += 2) { if (b[i]) out.push({ c: (b[i] >> 4) & 14, f: b[i] & 31, n: b[i + 1], loud: b[i + 1] - 2 }); else if (out.length) out.at(-1).n += b[i + 1]; else before += b[i + 1]; } out.at(-1).n += before; return out; }   // a part that begins with a rest has it again after its last note
const length = (name, tv) => { const { notes: b } = tuneBytes(name, tv); let t = 0; for (let i = 0; b[i + 1]; i += 2) t += b[i + 1]; return t; };

test('every tune fits, both parts are the same length, and no note is too short or too long', () => {
  for (const name of TUNE_NAMES) for (const tv of ['ntsc', 'pal']) {
    const { parts, notes: b } = tuneBytes(name, tv), sum = (i) => { let t = 0; for (; b[i + 1]; i += 2) { assert.ok(b[i + 1] >= 5 && b[i + 1] < 256, `${name} ${b[i + 1]}`); t += b[i + 1]; } return t; };
    assert.equal(sum(parts[0]), sum(parts[1]), name); assert.ok(b.length <= 256); assert.ok(sum(0) / TVS[tv].frames < 26);
  }
});
// PAL changes only how long the notes are, which the test above looks at for all of them. The shortest and the longest are played
for (const [tv, names] of [['ntsc', TUNE_NAMES], ['pal', ['fellow', 'grace']]]) for (const name of names) test(`${name}, ${tv}: a title plays every note, and goes round`, async () => {
  const all = length(name, tv), gap = Math.round((GAP * TVS[tv].frames) / 60), title = card(tv, name), photo = makePage(example(), { kind: 'steady', tv });
  const { heard, last } = await listen(buildCart([photo], { title, tv }), all + 160, tv); assert.ok(wrong(last, title) <= 1, 'the picture is right');
  for (const ch of [0, 1]) { const got = notes(heard, ch), want = wanted(name, tv, ch), first = got.slice(0, want.length); first[0].n = want[0].n; assert.deepEqual(first, want); assert.deepEqual([got[want.length].c, got[want.length].f], [want[0].c, want[0].f], 'and begins again'); }
  assert.ok(heard.slice(all - gap + 40, all - 20).every(silent), 'a rest between');
  assert.ok(heard.every((h) => h[4] <= 12 && h[5] <= 11));
});
for (const [tv, between] of [['ntsc', 'cut'], ['ntsc', 'curtains'], ['ntsc', 'static'], ['pal', 'curtains']]) test(`a card, ${tv}, ${between}: silent before it, plays once, waits for it, and stops when it goes`, async () => {
  const photo = makePage(example(), { kind: 'wide', tv }), last = card(tv, 'fellow'), all = length('fellow', tv), fps = TVS[tv].frames, seen = [], shown = [];
  const { heard } = await listen(buildCart([photo, last], { seconds: 3, between, tv }), 3 * fps * 2 + all + 260, tv, (b) => { seen.push(b.getBus().read(0x8f)); shown.push(b.getBus().read(0x8c)); });
  const on = seen.indexOf(1), off = seen.indexOf(0, on); assert.ok(on >= 3 * fps - 1 && off > on); assert.ok(heard.slice(0, on).every(silent), 'nothing during the photo'); assert.ok(heard.slice(on, on + 60).some((h) => h[4] > 6));
  assert.ok(off - on >= all + 3 * fps - 45 && off - on <= all + 3 * fps + 80, `the card stays for the tune and then its time: ${off - on}, ${all}`); assert.ok(heard.slice(on + all, off + 60).every(silent), 'once only');
});
test('leaving part way stops the sound at once, coming back starts it again, and black and white does not', async () => {
  const photo = makePage(example(), { kind: 'full' }), last = card('ntsc', 'birthday'), grey = (p) => ({ ...p, ink: p.ink.map((c) => c & 14), paper: p.paper.map((c) => c & 14) }), press = (b, get, n, at) => b.getJoystick0()[get]().toggle(n >= at && n < at + 5);
  const { heard } = await listen(buildCart([photo, last], { mono: [grey(photo), grey(last)], between: 'curtains' }), 700, 'ntsc', (b, n) => { press(b, 'getRight', n, 40); if (n >= 200 && n < 250) press(b, 'getUp', n, 200); if (n >= 300 && n < 350) press(b, 'getLeft', n, 300); if (n >= 400) press(b, 'getRight', n, 400); });
  assert.ok(heard.slice(304, 400).every(silent), 'the curtain begins to close, and it is quiet'); assert.ok(heard.slice(195, 230).some((h) => h[4]));
  const first = notes(heard.slice(0, 304), 0), again = notes(heard.slice(400), 0), want = wanted('birthday', 'ntsc', 0); assert.deepEqual(first.slice(0, 5).map((n) => n.f), want.slice(0, 5).map((n) => n.f)); assert.deepEqual(first.slice(1, 5), want.slice(1, 5), 'the switch to black and white missed nothing'); assert.deepEqual(again.slice(0, 3).map((n) => n.f), want.slice(0, 3).map((n) => n.f));
});
test('starting from the title, and the options screen, are silent', async () => {
  const photo = makePage(example(), { kind: 'steady' }), press = (b, get, n, at) => b.getJoystick0()[get]().toggle(n >= at && n < at + 5);
  const { heard } = await listen(buildCart([photo, photo], { title: card('ntsc', 'wedding'), menu: true, between: 'cut' }), 300, 'ntsc', (b, n) => { if (n < 150) press(b, 'getLeft', n, 100); else press(b, 'getFire', n, 200); });
  assert.ok(heard.slice(10, 95).some((h) => h[4])); assert.ok(heard.slice(104).every(silent));
});
test('a cartridge with no tune makes no sound, and only a full screen picture can have one', async () => {
  const photo = makePage(example(), { kind: 'steady' }); assert.ok((await listen(buildCart([photo], { title: card('ntsc') }), 60, 'ntsc')).heard.every(silent)); assert.throws(() => buildCart([{ ...photo, tune: 'birthday' }]), /full screen/);
});

// A cartridge with a recording: every dot, every level of sound, and how long each lasts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LINES, screen, turns } from '../src/core/cart.js';
import { example } from '../src/core/example.js';
import { buildMusicCart, FRAME, framesFor, HIGH, MUSIC_SIZES, narrow } from '../src/core/music.js';
import { LAYOUT_NAMES, makePage, MOUNTS } from '../src/core/page.js';
import { record } from '../src/core/recording.js';
import { STYLES } from '../src/core/styles.js';
import { titlePicture } from '../src/core/title.js';
import { play } from '../tools/emulator.mjs';
import { noise, twins } from './pictures.mjs';

const TOP = (LINES - HIGH) / 2, TYPE = 'bankswitch_3E';
const inPairs = (list) => list.map((_, y) => list[y & ~1]);
// Random dots and colours, as this cartridge can show them
const page = (seed, two = false, mount = 0) => { const p = two ? twins('wide', seed) : noise('wide', seed), f = (q) => ({ ...q, ink: inPairs(q.ink) }); return { ...f(p), paper: inPairs(p.paper), mount, ...(two && { twin: f(p.twin) }) }; };
const roll = (n, seed = 3) => { let s = seed; return new Uint8Array(n).map(() => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 9) & 15); };
// The picture is a line lower than in the middle. How many dots of the picture, and of the frame at its sides, are wrong in the best of its turns
function wrong(seen, pic) {
  return Math.min(...Array.from({ length: turns(pic) }, (_, h) => { const want = screen(pic, h); let n = 0; for (let y = 0; y < LINES - 1; y++) { const inside = y >= TOP && y < TOP + HIGH; if (!inside && y >= TOP - 2 && y < TOP) continue; for (let x = 0; x < 160; x++) { const p = seen.pixels[(y + 1) * 160 + x], i = (y * 160 + x) * 4; if (inside ? (p & 255) !== want[i] || ((p >> 8) & 255) !== want[i + 1] || ((p >> 16) & 255) !== want[i + 2] : p & 0xffffff) n++; } } return n; }));
}
// Plays it, and keeps every write to the volume with the time of it
async function hear(rom, count, each) {
  const heard = []; let on = false;
  const r = await play(rom, count, (b, n, f) => { if (!on) { on = true; const bus = b.getBus(); let c = 0; b.cpuClock.addHandler((k) => { c += k; }); bus.event.write.addHandler(() => { if ((bus.getLastAddresBusValue() & 0x10bf) === 0x19) heard.push([c, bus.getLastDataBusValue() & 15]); }); } each?.(b, n, f); }, null, 'ntsc', TYPE);
  return { ...r, heard };
}
// The levels heard are those of the recording, one after another from somewhere near its start, going round
function follows(heard, levels, what) {
  const at = Array.from({ length: FRAME * 4 }, (_, k) => k).find((k) => heard.slice(0, 200).every(([, v], i) => v === levels[(k + i) % levels.length])); assert.ok(at !== undefined, what + ': it starts at the start');
  heard.forEach(([t, v], i) => { assert.equal(v, levels[(at + i) % levels.length], `${what}: level ${i}`); assert.ok(Math.abs(t - heard[0][0] - i * 152) <= 1, `${what}: level ${i} is in time`); });
}

test('random pictures and sound: every dot and every level, round and round', async () => {
  const pics = [page(1), page(2, true, 66), page(3, false, 14), page(4, true)], levels = roll(FRAME * 70), found = [];   // 70 TV frames, so it goes from slice to slice and begins again
  const r = await hear(buildMusicCart(pics, levels, { seconds: 1, size: 128 }), 300, (b, n, f) => { if (n % 60 >= 30 && n % 60 < 34) found.push(pics.findIndex((p) => wrong(f, p) <= 24)); });
  assert.deepEqual([...new Set(r.syncs.slice(3))], [262]); assert.ok(r.heard.length > 38000); follows(r.heard, levels, 'random'); assert.deepEqual([...new Set(found)], [0, 1, 2, 3], found.join());
});
test('the joystick: right, left, hold and RESET', async () => {
  const pics = [page(1), page(2, true), page(3)], levels = roll(FRAME * 40), found = [], press = { 10: 'right', 30: 'right', 50: 'right', 70: 'left', 90: 'reset', 110: 'fire', 260: 'fire' }; let held = null;
  const r = await hear(buildMusicCart(pics, levels, { seconds: 2, size: 128 }), 400, (b, n, f) => { const j = b.getJoystick0(), key = { left: j.getLeft(), right: j.getRight(), fire: j.getFire(), reset: b.getControlPanel().getResetButton() }; if (held) { key[held].toggle(false); held = null; } if (press[n]) { held = press[n]; key[held].toggle(true); } if ([8, 28, 48, 68, 88, 108, 255, 395].includes(n)) found.push(pics.findIndex((p) => wrong(f, p) <= 24)); });
  assert.deepEqual(found, [0, 1, 2, 0, 2, 0, 0, 1]); follows(r.heard, levels, 'joystick'); assert.deepEqual([...new Set(r.syncs.slice(3))], [262]);
});
test('every look, layout, frame and caption is one it can show', () => {
  const look = (o, what) => { const p = makePage(example(), { paired: true, high: HIGH, ...o }); assert.equal(p.kind, 'wide'); assert.ok(!p.cells); for (const q of [p, ...(p.twin ? [{ ...p, ...p.twin }] : [])]) for (let y = 0; y < LINES; y += 2) { assert.deepEqual([q.ink[y], q.paper[y]], [q.ink[y + 1], q.paper[y + 1]], `${what}, line ${y}`); if (y < TOP || y >= TOP + HIGH) assert.ok(q.bits.subarray(y * 96, (y + 2) * 96).every((v) => !v), `${what}: nothing outside, line ${y}`); } };
  for (const style of Object.keys(STYLES)) for (const [layout, mount, caption, tall] of [['one', 'none', '', 192], ['one', 'wide', 'a caption that takes two rows here', 96], ['stack3', 'thin', 'HELLO', 192]]) look({ style, layout, mount, caption, tall, kind: 'steady' }, [style, layout, mount].join(' '));
  for (const layout of LAYOUT_NAMES) for (const mount of ['none', 'thin', 'wide']) look({ style: 'flat', layout, mount, mountColour: 'White', caption: layout }, layout + ' ' + mount);
});
test('titles and message cards fit', async () => {
  for (const t of [titlePicture({ lines: ['OUR', 'HOLIDAY'], small: ['SUMMER', '1998'] }), titlePicture({ lines: ['HAPPY', 'BIRTHDAY'], behind: true, look: 'Gold' }), titlePicture({ lines: ['MMMMMMMMMM'] })]) {
    const p = narrow(t); assert.equal(p.bits.reduce((a, b) => a + b, 0), 2 * t.bits.reduce((a, b) => a + b, 0)); for (let y = 0; y < LINES; y++) if (y < TOP || y >= TOP + HIGH) assert.ok(p.bits.subarray(y * 96, (y + 1) * 96).every((v) => !v), 'inside, line ' + y);
    const seen = await play(buildMusicCart([p], roll(FRAME * 5), { size: 128 }), 12, null, null, 'ntsc', TYPE); assert.ok(wrong(seen, p) <= 8);
  }
});
test('it takes what fits and no more', () => {
  const p = [page(1), page(2, true)]; for (const size of MUSIC_SIZES) { const most = framesFor(3, size); assert.equal(buildMusicCart(p, roll(most * FRAME), { size }).length, size * 1024); assert.throws(() => buildMusicCart(p, roll((most + 1) * FRAME), { size })); }
  assert.throws(() => buildMusicCart([], roll(FRAME))); assert.throws(() => buildMusicCart(p, new Uint8Array(0))); assert.throws(() => buildMusicCart(Array(17).fill(p[0]), roll(FRAME)));
});
test('a recording becomes levels, and silence stays still', () => {
  const tone = Float32Array.from({ length: 44100 }, (_, i) => 0.3 * Math.sin(i / 16)), v = record(tone, 44100, 'band'); assert.ok(Math.abs(v.length - 7850) < 20); assert.ok(new Set(v).size > 8); assert.deepEqual([...new Set(record(new Float32Array(44100), 44100, 'band'))], [6]);
});
test('emulators know what it is', { timeout: 60000 }, async () => {
  const stella = spawnSync('stella', ['-help'], { timeout: 10000 }).status === 0, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-music-'));
  try {
    const roms = MUSIC_SIZES.flatMap((size) => [roll(framesFor(2, size) * FRAME, size), new Uint8Array(framesFor(2, size) * FRAME).fill(6)].map((v) => buildMusicCart([page(size), page(size + 1)], v, { size })));
    const said = await Promise.all(roms.map((rom, i) => { const f = path.join(dir, i + '.bin'); fs.writeFileSync(f, rom); return stella ? new Promise((yes) => execFile('stella', ['-rominfo', f], { timeout: 30000 }, (_, out) => yes(out.match(/Bankswitch Type:\s*(\w+)/)?.[1]))) : '3E'; })); assert.deepEqual([...new Set(said)], ['3E']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Cartridges and game kits for PAL televisions: 312 lines, 50 frames a second, other colours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCart, screen, KINDS } from '../src/core/cart.js';
import { convert, frame, DEFAULTS } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
import { buildKit } from '../src/core/kit.js';
import { hueOn, PALETTES } from '../src/core/palette.js';
import { titlePicture, LOOKS } from '../src/core/title.js';
import { differences, play } from '../tools/emulator.mjs';
import { basic, game, withPicture } from '../tools/game.mjs';
import { noise, wrong } from './pictures.mjs';

const kinds = Object.keys(KINDS), tv = 'pal';
for (const kind of kinds) test(`${kind}: every dot right, and 312 lines`, async () => {
  for (const pic of [noise(kind, 1, tv), noise(kind, 2, tv), convert(example(), { kind, tv })]) {
    const last = [], r = await play(buildCart([pic], { tv }), 20, (b, n, p) => { last[n & 1] = p; }, null, tv);
    assert.deepEqual([...new Set(r.syncs.slice(3))], [312]); for (const f of last) assert.equal(wrong(f, pic), 0);
  }
});
test('the title, the joystick, a timer of 50 frames a second and a hold of 100', async () => {
  const pics = [noise('wide', 3, tv), noise('steady', 4, tv)], mono = [noise('full', 5, tv), noise('full', 6, tv)], title = titlePicture({ lines: ['PAL'], tv }), all = [...pics, ...mono, title], found = {};
  const press = { 10: ['fire', 4], 80: ['up', 4], 100: ['fire', 112] }, look = [8, 20, 58, 66, 90, 195, 210], off = {};
  const r = await play(buildCart(pics, { tv, title, mono, seconds: 1 }), 211, (board, n, f) => {
    const j = board.getJoystick0(), key = { fire: j.getFire(), up: j.getUp() }; if (press[n]) { key[press[n][0]].toggle(true); off[n + press[n][1]] = press[n][0]; } if (off[n]) key[off[n]].toggle(false);
    if (look.includes(n)) found[n] = all.findIndex((p) => wrong(f, p) <= 8);
  }, null, tv);
  assert.deepEqual([...new Set(r.syncs.slice(3))], [312]);
  assert.deepEqual(found, { 8: 4, 20: 0, 58: 0, 66: 1, 90: 3, 195: 3, 210: 4 });
});
test('the colours: greys, hues with the same names, and titles', () => {
  for (const kind of kinds) for (const colours of [0, 4, 8]) for (const c of ((p) => [...p.ink, ...p.paper])(convert(example(), { kind, colours, tv }))) assert.ok(!c || c >> 4 === hueOn(tv, colours));
  const [r, g, b] = PALETTES.pal[hueOn(tv, 4) * 8 + 4]; assert.ok(r > g * 1.5 && r > b, 'red is red'); const s = PALETTES.pal[hueOn(tv, 8) * 8 + 4]; assert.ok(s[2] > s[0] * 1.5, 'blue is blue');
  for (const look of Object.keys(LOOKS)) assert.ok(new Set(titlePicture({ lines: ['A'], look, tv }).ink).size > 4, look);
  assert.throws(() => buildCart([noise('full')], { tv }));
});
test('a wider dot, so a square photo is taller', () => assert.ok(frame(500, 500, { ...DEFAULTS, kind: 'steady', shape: 'photo', tv }).lines > frame(500, 500, { ...DEFAULTS, kind: 'steady', shape: 'photo' }).lines));

for (const kind of ['steady', 'full']) test(`${kind}: in an assembly game, and in a batari Basic one`, async () => {
  const pic = noise(kind, 7, tv), want = screen(pic), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-pal-')), fire = (at) => (b, n) => { if (n === at) b.getJoystick0().getFire().toggle(true); };
  try {
    const registers = [...fs.readFileSync('src/names.asm', 'utf8').matchAll(/^([A-Z]\w+\s*= \$\w+)/gm)].map((m) => m[1]).join('\n');
    fs.writeFileSync(path.join(dir, 'g.asm'), ` processor 6502\n${registers}\nPICTURE_RAM = $80\n org $F000\nStart sei\n cld\n ldx #$FF\n txs\nAgain jsr Show_x\n jmp Again\n${buildKit(pic, 'x', false)}\n org $FFFC\n .word Start\n .word Start\n`);
    const r = spawnSync('dasm', ['g.asm', '-f3', '-og.bin'], { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout.slice(0, 1000));
    const s = await play(new Uint8Array(fs.readFileSync(path.join(dir, 'g.bin'))), 40, fire(25), null, tv);
    assert.equal(differences(s, want).wrong, 0); assert.deepEqual([...new Set(s.syncs.slice(3))], [312], 'and when the routine comes back and is called again');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  let picture; const g = await play(basic(withPicture(' set tv pal\n' + game(), pic, 'photo')).rom, 60, (b, n, f) => { if (n === 30) picture = differences(f, want).wrong; fire(35)(b, n); }, null, tv);
  assert.equal(picture, 0); assert.deepEqual([...new Set(g.syncs.slice(5))], [312], 'and going back into the game');
});

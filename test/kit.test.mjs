// A picture inside another game: Catch the coin (batari Basic) and a small assembly game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildKit, kitName } from '../src/core/kit.js';
import { KINDS, screen } from '../src/core/cart.js';
import { titlePicture } from '../src/core/title.js';
import { basic, game, withPicture } from '../tools/game.mjs';
import { differences, play } from '../tools/emulator.mjs';

let seed = 5; const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff, (seed >> 8) % n);
const wideOf = { steady: 48, full: 40 };
const noise = (kind) => ({ kind, wide: wideOf[kind], ink: Uint8Array.from({ length: 192 }, () => rnd(128) * 2), paper: Uint8Array.from({ length: 192 }, () => rnd(128) * 2), bits: Uint8Array.from({ length: 192 * wideOf[kind] }, () => rnd(2)), lines: 192, top: 0 });
// Plays a ROM, pressing buttons at the frames given, and keeps what is on screen
async function record(rom, count, press = {}) {
  const shots = [];
  const r = await play(rom, count, (board, n, seen) => {
    const j = board.getJoystick0(), key = { fire: j.getFire(), right: j.getRight(), left: j.getLeft(), reset: board.getControlPanel().getResetButton() };
    for (const [k, on] of press[n] ?? []) key[k].toggle(on);
    shots[n] = seen;
  }, (board) => { if (press[0]) board.getJoystick0().getFire().toggle(true); });
  return { shots, syncs: r.syncs };
}
const same = (a, b) => a.pixels.length === b.pixels.length && a.pixels.every((p, i) => p === b.pixels[i]);

for (const kind of ['steady', 'full']) for (const [button, name] of [['fire', 'the button'], ['reset', 'RESET']]) test(`Catch the coin with a ${kind} picture: ${name} starts it, and the game is unchanged`, async () => {
  const pic = noise(kind), want = screen(pic), { rom, left } = basic(withPicture(game(), pic, 'photo')), plain = basic(game()).rom;
  assert.equal(rom.length, 4096); assert.ok(left > 0, `${left} bytes left`);
  // Right for a while, so the player moves. The coin's place after a catch comes from rand, which must match too
  const steer = (from) => ({ [from]: [['right', true]], [from + 90]: [['right', false]] });
  const with_ = await record(rom, 260, { 40: [[button, true]], 60: [[button, false]], ...steer(70) });
  for (const n of [10, 30, 39]) assert.equal(differences(with_.shots[n], want).wrong, 0, `frame ${n}`);
  assert.deepEqual([...new Set(with_.syncs.slice(5))], [262], 'every frame 262 lines, going back into the game as well');
  let first = 40; while (differences(with_.shots[first], want).wrong === 0) first++;
  assert.ok(first <= 43, `the game shows at frame ${first}`);
  const began = 5, again = await record(plain, 240, steer(70 - first + began)); // the same steering, the same number of frames into the game
  let best = 0; for (const slip of [-2, -1, 0, 1, 2]) { let ok = 0; for (let n = first + 3; n < 230; n++) if (same(with_.shots[n], again.shots[n - first + began + slip])) ok++; best = Math.max(best, ok); }
  assert.equal(best, 230 - first - 3, 'every frame of the game matches the plain one');
});

test('a button held since before the picture does not skip it', async () => {
  const pic = noise('steady'), want = screen(pic), { rom } = basic(withPicture(game(), pic, 'photo'));
  const r = await record(rom, 80, { 0: true, 30: [['fire', false]], 50: [['fire', true]] });
  assert.equal(differences(r.shots[29], want).wrong, 0); assert.equal(differences(r.shots[48], want).wrong, 0); assert.notEqual(differences(r.shots[60], want).wrong, 0);
});

test('an assembly game, with each kind of picture', async () => {
  const a = noise('full'), b = noise('steady'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-kit-'));
  const registers = [...fs.readFileSync('src/names.asm', 'utf8').matchAll(/^([A-Z]\w+\s*= \$\w+)/gm)].map((m) => m[1]).join('\n');
  fs.writeFileSync(path.join(dir, 'game.asm'), `
 processor 6502
${registers}
PICTURE_RAM = $80
 org $F000
Start sei
 cld
 ldx #$FF
 txs
 jsr Show_one
Game lda #2
 sta VBLANK
 sta WSYNC
 sta VSYNC
 sta WSYNC
 sta WSYNC
 lda #0
 sta WSYNC
 sta VSYNC
 ldx #37
Up sta WSYNC
 dex
 bne Up
 stx VBLANK
 lda #$96
 sta COLUBK
 ldx #192
Mid sta WSYNC
 dex
 bne Mid
 lda #2
 sta VBLANK
 ldx #29
Low sta WSYNC
 dex
 bne Low
 jmp Game
${buildKit(a, 'one', false)}
 org $FFFC
 .word Start
 .word Start
`);
  const build = () => { const r = spawnSync('dasm', ['game.asm', '-f3', '-ogame.bin'], { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout.slice(0, 2000)); return new Uint8Array(fs.readFileSync(path.join(dir, 'game.bin'))); };
  try {
    for (const [pic, other] of [[a, b], [b, a]]) {
      const src = path.join(dir, 'game.asm'), rom = build(), r = await record(rom, 70, { 40: [['fire', true]] });
      assert.equal(rom.length, 4096); assert.equal(differences(r.shots[30], screen(pic)).wrong, 0);
      assert.deepEqual([...new Set(r.syncs.slice(5))], [262]);
      assert.equal(new Set(r.shots[60].pixels.slice(160 * 20, 160 * 180)).size, 1, 'the game shows its one colour');
      fs.writeFileSync(src, fs.readFileSync(src, 'utf8').replace(buildKit(pic, 'one', false), buildKit(other, 'one', false)));
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('two pictures in one source have no names in common, and a title is a picture too', () => {
  const names = (t) => new Set(t.match(/^\.?\w+/gm).filter((w) => w !== 'end')), one = names(buildKit(noise('full'), 'one', true)), two = names(buildKit(titlePicture({ lines: ['CATCH'] }), 'two', true));
  assert.ok(one.size > 15); assert.deepEqual([...one].filter((n) => two.has(n)), []);
  assert.equal(kitName('IMG 1234 (copy).final'), 'img_1234_copy_fi'); assert.equal(kitName('写真'), 'picture'); assert.ok(KINDS.steady);
});

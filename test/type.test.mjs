// Whether emulators can tell what type of cartridge a file is. They guess from its bytes, and a
// picture can hold misleading ones. If Stella is installed, it is asked too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCart, KINDS, LINES } from '../src/core/cart.js';
import { TUNE_NAMES } from '../src/core/tune.js';
import { cells, noise, twins } from './pictures.mjs';

const unwrap = (m) => m.default ?? m, Detector = unwrap(createRequire(import.meta.url)('6502.ts/lib/machine/stella/cartridge/CartridgeDetector'));
const kinds = Object.keys(KINDS), blank = (kind, colour) => ({ kind, wide: KINDS[kind].wide, ink: new Uint8Array(LINES).fill(colour), paper: new Uint8Array(LINES).fill(colour), bits: new Uint8Array(LINES * KINDS[kind].wide) });
const TYPES = { 1: ['4k', '4K'], 2: ['F8', 'F8'], 4: ['F6', 'F6'], 8: ['F4', 'F4'], 16: ['EF', 'EF'] };
// The bytes of a telltale, as the ink of neighbouring lines and as dots
const trap = (kind, bytes) => { const p = blank(kind, 0); for (let y = 0; y < LINES; y++) { p.ink[y] = bytes[y % bytes.length] & 254; for (let x = 0; x < p.wide; x++) p.bits[y * p.wide + x] = (bytes[(LINES - 1 - (kind === 'steady' ? y >> 1 : y)) % bytes.length] >> (7 - (x & 7))) & 1; } return p; };
const carts = [];
for (const n of [1, 2, 4, 8, 16]) {
  const fill = (f) => buildCart(Array.from({ length: n }, (_, i) => f(i)));
  for (let s = 0; s < 8; s++) carts.push([n, 'noise ' + s, fill((i) => noise(kinds[(i + s) % 3], i + s * 20 + 1))]);
  for (const k of kinds) {
    for (const c of [0, 14]) carts.push([n, `plain ${k} ${c}`, fill(() => blank(k, c))]);
    for (const t of [[0x85, 0x3f], [0x8d, 0xe0, 0x1f], [0xad, 0xe5, 0xff], [0xad, 0x40, 0x08], [0x85, 0x3e, 0xa9, 0]]) carts.push([n, `trap ${k} ${t}`, fill(() => trap(k, t))]);
  }
}
// The looks that need more of a cartridge. A twin takes a bank, so there are half as many pictures
const four = (c, mount = 0) => { const v = [c].flat(); return { ...blank('wide', 0), paper: new Uint8Array(LINES).fill(mount), cells: Uint8Array.from({ length: LINES * 2 }, (_, i) => v[((i >> 2) * 2 + (i & 1)) % v.length] & 254), mount }; };
for (const n of [1, 2, 4, 8, 16]) {
  const fill = (f, many = n) => buildCart(Array.from({ length: many }, (_, i) => f(i)));
  for (let s = 0; s < 3; s++) carts.push([n, 'cells ' + s, fill((i) => cells(i + s * 20 + 1, 'ntsc', s * 66))]);
  for (const [c, mount] of [[0, 0], [14, 0], [0, 14], [[0x2c, 0, 8], 14], [[0x2c, 0xc0, 2], 66], [[0x84, 0x3e], 14]]) carts.push([n, `plain cells ${c} ${mount}`, fill(() => four(c, mount))]);
  if (n > 1) for (const k of kinds) { carts.push([n, 'twin ' + k, fill((i) => twins(k, i + 1), n / 2)]); carts.push([n, 'plain twin ' + k, fill(() => ({ ...blank(k, 0), twin: { ink: new Uint8Array(LINES), bits: new Uint8Array(LINES * KINDS[k].wide) } }), n / 2)]); }
}
for (const tune of TUNE_NAMES) for (const tv of ['ntsc', 'pal']) for (const n of [2, 4, 16]) carts.push([n, `${tune} ${tv}`, buildCart(Array.from({ length: n - 1 }, (_, i) => ({ ...noise('full', i + 1), tv, ...(i === n - 2 && { tune }) })), { tv, title: { ...noise('full', 99), tv, tune } })]);

test('6502.ts recognises every cartridge', (t) => { t.diagnostic(carts.length + ' cartridges'); for (const [n, name, rom] of carts) assert.ok(new Detector().detectCartridgeType(rom).includes(TYPES[n][0]), `${n} pictures, ${name}`); });
const stella = spawnSync('stella', ['-help'], { timeout: 10000 }).status === 0;
test('Stella recognises every cartridge', { skip: !stella && 'Stella is not installed' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-cart-')), queue = [...carts.entries()], bad = [];
  const ask = async () => { for (let e; (e = queue.pop());) { const [i, [n, name, rom]] = e, f = path.join(dir, i + '.bin'); fs.writeFileSync(f, rom);
    const said = await new Promise((r) => execFile('stella', ['-rominfo', f], { timeout: 20000 }, (_, out) => r(out.match(/Bankswitch Type:\s*(\w+)/)?.[1]))); if (said !== TYPES[n][1]) bad.push(`${n} pictures, ${name}: ${said}`); } };
  try { await Promise.all(Array.from({ length: 8 }, ask)); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  assert.deepEqual(bad, []);
});

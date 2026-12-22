// Assembles src/kernel.asm with dasm and writes the 4K cartridge, with empty tables, into
// src/core/kernel.js, so the page needs no assembler. Run `make kernel` after changing it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-cart-')), bin = path.join(tmp, 'k.bin'), sym = path.join(tmp, 'k.sym');
const r = spawnSync('dasm', ['src/kernel.asm', '-f3', '-o' + bin, '-s' + sym], { encoding: 'utf8' });
if (r.status !== 0 || !fs.existsSync(bin) || fs.statSync(bin).size !== 4096) { console.error(r.stdout, r.stderr); process.exit(1); }
const rom = fs.readFileSync(bin), names = ['PAPER', 'INK', '0', '1', '2', '3', '4', '5'], at = {};
for (const l of fs.readFileSync(sym, 'utf8').split('\n')) { const m = l.match(/^(\S+)\s+([0-9a-f]{4})/i); if (m) at[m[1]] = parseInt(m[2], 16) & 0xfff; }
const tables = ['U', 'L'].map((h) => names.map((n) => at[h + n]));
if (tables.flat().some((a) => a === undefined)) throw new Error('a table is missing from the symbols');
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync('src/core/kernel.js', `// Made by tools/build-kernel.mjs from src/kernel.asm. Do not edit by hand.
// TABLES: where the upper and lower lines' paper, ink and six sprite-byte tables sit.
export const TABLES = ${JSON.stringify(tables)};
export const CODE_AT = 0x800;
export const CODE = '${rom.subarray(0x800).toString('base64')}';
`);
console.log('wrote src/core/kernel.js');

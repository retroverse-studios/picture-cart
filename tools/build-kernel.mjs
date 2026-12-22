// Assembles the display programs with dasm and writes them, with empty tables, into
// src/core/kernels.js, so the page needs no assembler. Run `make kernel` after changing one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-cart-')), out = {}; let common = null;
for (const kind of ['steady', 'wide', 'full']) {
  if (!fs.existsSync(`src/${kind}.asm`)) { console.log('no ' + kind); continue; }
  const bin = path.join(tmp, kind + '.bin'), sym = path.join(tmp, kind + '.sym');
  const r = spawnSync('dasm', [kind + '.asm', '-f3', '-o' + bin, '-s' + sym], { cwd: 'src', encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(bin) || fs.statSync(bin).size !== 4096) { console.error(kind, r.stdout, r.stderr); process.exit(1); }
  const rom = fs.readFileSync(bin), at = {};
  for (const l of fs.readFileSync(sym, 'utf8').split('\n')) { const m = l.match(/^([A-Z]\w*)\s+([0-9a-f]{4})\s/i); if (m && parseInt(m[2], 16) >= 0xf000) at[m[1]] = parseInt(m[2], 16) & 0xfff; }
  // The shared part must sit at the same addresses in every bank.
  const here = ['Start', 'Frame', 'Choose', 'Show', 'Switch', 'Count', 'Time', 'First', 'Monos', 'Others', 'Sign'].map((n) => at[n]).join();
  if (here !== (common ??= here)) throw new Error(kind + ': the shared part has moved');
  if (at.Sign + 3 > 0xfe0) throw new Error('the shared part runs into the bank-switch addresses');
  out[kind] = { at, code: rom.toString('base64') };
}
// The same programs as source, for putting a picture in another game (src/core/kit.js). The
// part that has to stay within a page comes first, straight after the tables.
const kit = {}, tidy = (t) => t.split('\n').map((l) => (/;(ASM|BASIC)/.test(l) ? l.replace(/\s*;(ASM|BASIC).*/, ' ;$1') : l.replace(/\s*;.*/, '')).replace(/^\s+/, ' ').replace(/^(\S+)\s+/, '$1 ').trimEnd()).filter(Boolean);
const cut = (t, from, to) => { const a = t.indexOf('\n' + from) + 1, b = t.indexOf(to, a); if (!a || b < 0) throw new Error('no ' + from); return t.slice(a, b); };
for (const kind of ['steady', 'full']) {
  const t = fs.readFileSync(`src/${kind}.asm`, 'utf8'), k = fs.readFileSync('src/kit.asm', 'utf8'), end = '        include "common.asm"';
  const parts = kind === 'steady' ? [cut(t, 'Upper', end), cut(t, 'Setup', '\nPicture'), cut(t, 'Picture', '        align 256')] : [cut(t, 'Picture', end), cut(t, 'Setup', '        align 256')];
  const values = Object.fromEntries([...t.matchAll(/^(FINE0|FINE1|PAIRS)\s*=\s*(\S+)/gm)].map((m) => [m[1], m[2]]));
  const code = tidy([...parts, k.slice(k.indexOf('\nShow') + 1)].join('\n')).map((l) => l.replace(/\b(FINE0|FINE1|PAIRS)\b/g, (w) => values[w]));
  kit[kind] = { code, labels: code.map((l) => l.match(/^\S+/)?.[0]).filter(Boolean) };
  if (new Set(kit[kind].labels).size !== kit[kind].labels.length) throw new Error(kind + ': a label is used twice');
}
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync('src/core/kernels.js', `// Made by tools/build-kernel.mjs from src/*.asm. Do not edit by hand.
export const KERNELS = ${JSON.stringify(out)};
export const KIT = ${JSON.stringify(kit)};
`);
console.log('wrote src/core/kernels.js:', Object.keys(out).join(', '));

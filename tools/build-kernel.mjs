// Assembles the display programs with dasm and writes them, with empty tables, into
// src/core/kernels.js, so the page needs no assembler. Run `make kernel` after changing one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-cart-')), out = {}; let common = null;
for (const kind of ['steady', 'wide', 'cells', 'full', 'sung', 'menu']) {
  if (!fs.existsSync(`src/${kind}.asm`)) { console.log('no ' + kind); continue; }
  const bin = path.join(tmp, kind + '.bin'), sym = path.join(tmp, kind + '.sym');
  const r = spawnSync('dasm', [kind + '.asm', '-f3', '-o' + bin, '-s' + sym], { cwd: 'src', encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(bin) || fs.statSync(bin).size !== 4096) { console.error(kind, r.stdout, r.stderr); process.exit(1); }
  const rom = fs.readFileSync(bin), at = {};
  for (const l of fs.readFileSync(sym, 'utf8').split('\n')) { const m = l.match(/^([A-Z]\w*)\s+([0-9a-f]{4})\s/i); if (m && parseInt(m[2], 16) >= 0xf000) at[m[1]] = parseInt(m[2], 16) & 0xfff; }
  // The wide kind's program, and that of colour cells, lives in the gaps between its tables, and must not run into them.
  if (kind === 'wide' || kind === 'cells') for (let p = 0; p < 14; p++) if (new Set(rom.subarray(p * 256 + 64, p * 256 + 256)).size !== 1) throw new Error(`${kind}: the program runs into the table on page ${p}`);
  // The shared part must sit at the same addresses in every bank.
  const here = ['Start', 'Frame', 'Choose', 'Show', 'Switch', 'Count', 'Time', 'First', 'Monos', 'Others', 'Sign', 'TopWait', 'EndWait', 'Press', 'Mount', 'Style', 'Begin', 'Home', 'Options', 'Order', 'Tick'].map((n) => at[n]).join();
  if (here !== (common ??= here)) throw new Error(kind + ': the shared part has moved');
  if (at.Sign + 3 > 0xfe0) throw new Error('the shared part runs into the bank-switch addresses');
  out[kind] = { at, code: rom.toString('base64') };
}
// The one for a cartridge with music, the last 2K of it
let music; {
  const bin = path.join(tmp, 'music.bin'), sym = path.join(tmp, 'music.sym'), r = spawnSync('dasm', ['music.asm', '-f3', '-o' + bin, '-s' + sym], { cwd: 'src', encoding: 'utf8' }), at = {};
  if (r.status !== 0 || fs.statSync(bin).size !== 2048) { console.error('music', r.stdout, r.stderr); process.exit(1); }
  for (const l of fs.readFileSync(sym, 'utf8').split('\n')) { const m = l.match(/^(Count|Time|Length|Begin|Slices|Twins|Mounts)\s+f([0-9a-f]{3})/); if (m) at[m[1]] = parseInt(m[2], 16) & 0x7ff; }
  music = { at, code: fs.readFileSync(bin).toString('base64') };
}
// The same programs as source, for putting a picture in another game (src/core/kit.js). The
// part that has to stay within a page comes first, straight after the tables.
const kit = {}, tidy = (t) => t.split('\n').map((l) => (/;(ASM|BASIC|TOP|BOTTOM)/.test(l) ? l.replace(/\s*;(ASM|BASIC|TOP|BOTTOM).*/, ' ;$1') : l.replace(/\s*;.*/, '')).replace(/^\s+/, ' ').replace(/^(\S+)\s+/, '$1 ').trimEnd()).filter(Boolean);
const cut = (t, from, to) => { const a = t.indexOf('\n' + from) + 1, b = t.indexOf(to, a); if (!a || b < 0) throw new Error('no ' + from); return t.slice(a, b); };
for (const kind of ['steady', 'full']) {
  const t = fs.readFileSync(`src/${kind}.asm`, 'utf8'), k = fs.readFileSync('src/kit.asm', 'utf8'), end = '        STEP\n';
  const parts = kind === 'steady' ? [cut(t, 'Upper', end), cut(t, 'Setup', '\nPicture'), cut(t, 'Picture', '        align 256')] : [cut(t, 'Picture', end), cut(t, 'Setup', '        align 256')];
  const values = Object.fromEntries([...t.matchAll(/^(FINE0|FINE1|PAIRS)\s*=\s*(\S+)/gm)].map((m) => [m[1], m[2]]));
  const code = tidy([...parts, k.slice(k.indexOf('\nShow') + 1)].join('\n')).map((l) => l.replace(/\b(FINE0|FINE1|PAIRS)\b/g, (w) => (w === 'PAIRS' ? 'HALF' : values[w])).replace('ldy from', 'ldy #ALL-1'));
  kit[kind] = { code, labels: code.map((l) => l.match(/^\S+/)?.[0]).filter(Boolean) };
  // How long it is, and how much of it has to stay within one page
  for (const [target, leave] of [['basic', ';ASM'], ['asm', ';BASIC']]) {
    const f = path.join(tmp, 'kit'), names = [...new Set([...t.matchAll(/^([UL]?(?:PAPER|INK)|[ULB]\d)\s*=/gm)].map((m) => m[1]))];
    fs.writeFileSync(f + '.asm', [fs.readFileSync('src/names.asm', 'utf8'), 'pair = $90', 'hold = $91', 'seen = $92', 'TOPWAIT = 43', 'ENDWAIT = 34', 'HALF = 96', 'ALL = 192', 'ABOVE = 1', 'BELOW = 1', ...names.map((n) => n + ' = $F000'), ' ORG $F000', ...code.filter((l) => !l.endsWith(leave)), 'KitEnd', ''].join('\n'));
    const r = spawnSync('dasm', [f + '.asm', '-f3', '-o' + f + '.bin', '-s' + f + '.sym'], { encoding: 'utf8' }), sym = fs.readFileSync(f + '.sym', 'utf8'), at = (n) => parseInt(sym.match(new RegExp(`^${n}\\s+f([0-9a-f]{3})`, 'm'))[1], 16);
    if (r.status !== 0) throw new Error(r.stdout);
    kit[kind][target] = at('KitEnd'); kit[kind].tight = at('Show');
  }
  if (new Set(kit[kind].labels).size !== kit[kind].labels.length) throw new Error(kind + ': a label is used twice');
}
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync('src/core/kernels.js', `// Made by tools/build-kernel.mjs from src/*.asm. Do not edit by hand.
export const KERNELS = ${JSON.stringify(out)};
export const KIT = ${JSON.stringify(kit)};
export const MUSIC = ${JSON.stringify(music)};
`);
console.log('wrote src/core/kernels.js:', Object.keys(out).join(', '));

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
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync('src/core/kernels.js', `// Made by tools/build-kernel.mjs from src/*.asm. Do not edit by hand.
export const KERNELS = ${JSON.stringify(out)};
`);
console.log('wrote src/core/kernels.js:', Object.keys(out).join(', '));

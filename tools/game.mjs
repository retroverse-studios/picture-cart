// node tools/game.mjs: puts the example picture in front of games/catch.bas, the way the page
// says to, and builds build/catch.bin with batari Basic.
// node tools/game.mjs full 128: another type and height.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { convert } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
import { buildKit } from '../src/core/kit.js';

export const game = () => fs.readFileSync('games/catch.bas', 'utf8');
export const withPicture = (source, pic, name) => source.replace('\nmain\n', `\n gosub show_${name}\n\nmain\n`) + '\n' + buildKit(pic, name, true);
export function basic(source) {
  const compile = createRequire(import.meta.url)('batari-basic'), { log, error } = console, said = []; console.log = console.error = (...a) => said.push(a.join(' '));
  try { const r = (compile.default ?? compile)(source); return { rom: new Uint8Array(r.output), left: r.stats?.rom?.bytesLeft, at: r.symbolmap }; }
  catch (e) { throw new Error('batari Basic: ' + [e.message, ...(e.errors ?? []).map((x) => x.msg ?? x), ...said].join('\n').slice(0, 3000)); }
  finally { console.log = log; console.error = error; }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const source = withPicture(game(), convert(example(), { kind: process.argv[2] ?? 'steady', tall: Number(process.argv[3] ?? 96) }), 'lighthouse'), { rom, left } = basic(source);
  fs.mkdirSync('build', { recursive: true }); fs.writeFileSync('build/catch.bas', source); fs.writeFileSync('build/catch.bin', rom);
  console.log(`wrote build/catch.bin: ${rom.length / 1024}K, ${left} bytes left`);
}

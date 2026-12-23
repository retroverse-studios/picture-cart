// Writes src/core/tunes.js: each tune in tools/tunes.txt, fitted to the notes the console can
// play. The fitting is Song to Atari's, so that project has to be in the folder beside this one.
// Run it after changing a tune. The page needs only the file it writes.
import fs from 'node:fs';
const from = process.argv[2] ?? '../song-to-atari', { bar } = await import(new URL(from + '/src/core/song.js', 'file://' + process.cwd() + '/')), { compile } = await import(new URL(from + '/src/core/play.js', 'file://' + process.cwd() + '/'));

const UNITS = { w: 16, h: 8, q: 4, e: 2, s: 1 }, NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (n) => NOTE[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0);
const long = (t) => t.split('~').filter(Boolean).reduce((s, d) => { if (!/^[whqes]\.?$/.test(d)) throw new Error('no such length: ' + t); return s + UNITS[d[0]] * (d[1] ? 1.5 : 1); }, 0);
function parse(text) {
  const o = {}; let key = '';
  for (const l of text.split('\n')) { const m = l.match(/^(\w+):\s*(.*)$/); if (m) { key = m[1]; o[key] = m[2]; } else o[key] += ' ' + l.trim(); }
  const { full, beat } = bar(o.time), split = (s) => s.split('|').map((b) => b.trim()).filter(Boolean);
  const bars = split(o.melody).map((b) => b.split(/\s+/).map((t) => { const m = t.match(/^(?:(~)|(R)|([A-G][#b]?)(\d))(.+)$/); if (!m) throw new Error('no such note: ' + t); return { midi: m[3] ? pitch(m[3]) + 12 * (Number(m[4]) + 1) : null, units: long(m[5]), tied: !!m[1] }; }));
  bars.forEach((b, i) => { const n = b.reduce((s, x) => s + x.units, 0); if (n !== full && i && i < bars.length - 1) throw new Error(`${o.tune}: bar ${i + 1} has ${n} sixteenths, not ${full}`); });
  const chords = split(o.chords).map((c, i) => { if (c === '-') return null; const list = c.split(/\s+/), n = bars[i].reduce((s, x) => s + x.units, 0); return list.map((t) => { const [name, beats] = t.split(':'); return { pc: (pitch(name.match(/^[A-G][#b]?/)[0]) + 12) % 12, units: beats ? beats * beat : n / list.length }; }); });
  if (chords.length !== bars.length) throw new Error(`${o.tune}: ${bars.length} bars and ${chords.length} chords`);
  return { ...o, tempo: Number(o.tempo), bars, chords, transpose: null };
}
const out = {};
for (const text of fs.readFileSync('tools/tunes.txt', 'utf8').replace(/^#.*\n/gm, '').trim().split(/\n\n+/)) {
  const song = parse(text), { lines, frames, fit } = compile(song);
  if (lines.some((l) => l.reduce((s, e) => s + e.frames, 0) !== frames)) throw new Error(song.tune + ': the parts are not the same length');
  // A tone in one byte: half of AUDC in the top three bits, AUDF in the rest. 0 is a rest
  out[song.id] = { label: song.tune, notes: lines.map((l) => l.map(({ tone, frames: n }) => [tone ? (tone.c << 4) | tone.f : 0, n])) };
  console.log(`${song.tune}: ${(frames / 60).toFixed(1)} seconds, ${lines[0].length} + ${lines[1].length} notes, tune ${fit.average.toFixed(0)} cents off on average and ${fit.worst.toFixed(0)} at worst, bass ${fit.bassAverage.toFixed(0)} and ${fit.bassWorst.toFixed(0)}`);
}
fs.writeFileSync('src/core/tunes.js', `// Made by tools/make-tunes.mjs from tools/tunes.txt. Do not edit by hand.\nexport const TUNES = ${JSON.stringify(out)};\n`);

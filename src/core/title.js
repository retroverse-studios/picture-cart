// The title screen: words in big letters, as a full-screen picture of 40 blocks by 192 lines.
// The letters come from Title Cart, our tool for giving old games a title.
import { LINES } from './cart.js';
import { colourOn } from './palette.js';

const WIDE = [
  '.###. ####. .#### ####. ##### ##### .#### #...# ### ...## #...# #.... #...# #...# .###. ####. .###. ####. .#### ##### #...# #...# #...# #...# #...# ##### .###. .#. ####. ####. #..#. ##### .###. ##### .###. .###.',
  '#...# #...# #.... #...# #.... #.... #.... #...# .#. ....# #..#. #.... ##.## ##..# #...# #...# #...# #...# #.... ..#.. #...# #...# #...# .#.#. .#.#. ...#. #..## ##. ....# ....# #..#. #.... #.... ...#. #...# #...#',
  '##### ####. #.... #...# ####. ####. #..## ##### .#. ....# ###.. #.... #.#.# #.#.# #...# ####. #...# ####. .###. ..#.. #...# #...# #.#.# ..#.. ..#.. ..#.. #.#.# .#. .###. .###. ##### ####. ####. ..#.. .###. .####',
  '#...# #...# #.... #...# #.... #.... #...# #...# .#. #...# #..#. #.... #...# #..## #...# #.... #..#. #..#. ....# ..#.. #...# .#.#. ##.## .#.#. ..#.. .#... ##..# .#. #.... ....# ...#. ....# #...# .#... #...# ....#',
  '#...# ####. .#### ####. ##### #.... .###. #...# ### .###. #...# ##### #...# #...# .###. #.... .##.# #...# ####. ..#.. .###. ..#.. #...# #...# ..#.. ##### .###. ### ##### ####. ...#. ####. .###. .#... .###. .###.'].map((l) => l.split(' '));
const THIN = {
  A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '### #.. #.. #.. ###', D: '##. #.# #.# #.# ##.', E: '### #.. ##. #.. ###', F: '### #.. ##. #.. #..', G: '### #.. #.# #.# ###', H: '#.# #.# ### #.# #.#', I: '### .#. .#. .#. ###',
  J: '..# ..# ..# #.# ###', K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###', M: '#.# ### ### #.# #.#', N: '##. #.# #.# #.# #.#', O: '### #.# #.# #.# ###', P: '### #.# ### #.. #..', Q: '### #.# #.# ### ..#', R: '### #.# ##. #.# #.#',
  S: '### #.. ### ..# ###', T: '### .#. .#. .#. .#.', U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#.# #.# ### ### #.#', X: '#.# #.# .#. #.# #.#', Y: '#.# #.# .#. .#. .#.', Z: '### ..# .#. #.. ###',
  0: '### #.# #.# #.# ###', 1: '.#. ##. .#. .#. ###', 2: '### ..# ### #.. ###', 3: '### ..# ### ..# ###', 4: '#.# #.# ### ..# ..#', 5: '### #.. ### ..# ###', 6: '### #.. ### #.# ###', 7: '### ..# ..# ..# ..#', 8: '### #.# ### #.# ###', 9: '### #.# ### ..# ###',
  ' ': '... ... ... ... ...', '-': '... ... ### ... ...', '.': '... ... ... ... .#.', '!': '.#. .#. .#. ... .#.', "'": '.#. .#. ... ... ...', '/': '..# ..# .#. #.. #..', '+': '... .#. ### .#. ...', '&': '.#. #.# .#. #.# .##', '?': '### ..# .## ... .#.', ':': '... .#. ... .#. ...' };
for (const c in THIN) THIN[c] = THIN[c].split(' ');
const ORDER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const BIG = Object.fromEntries([...ORDER].map((c, i) => [c, WIDE.map((r) => r[i])])); BIG[' '] = Array(5).fill('..');

const join = (text, font) => [0, 1, 2, 3, 4].map((r) => [...text].map((c) => font[c][r]).join('.'));

// Runs of colour, from the top of the letters to the bottom
export const LOOKS = { Sunset: [30, 28, 26, 42, 40, 56, 54, 70, 68, 66], Gold: [46, 46, 44, 44, 42, 42, 40, 40, 38, 36], Orange: [46, 44, 42, 42, 40, 40, 38, 38, 36, 34], Red: [78, 76, 74, 72, 70, 68, 68, 66, 66, 64], Violet: [78, 76, 74, 90, 88, 88, 86, 102, 100, 98], Blue: [158, 156, 154, 154, 152, 136, 134, 134, 132, 130], Green: [222, 220, 218, 202, 200, 200, 198, 182, 180, 178], Silver: [14, 12, 10, 10, 8, 8, 6, 6, 4, 4] };
// One line of small letters, as five strings of # and .
export const lettering = (text) => join(text, THIN);
export const LETTERS = 10;                                 // in a line
export const wrongLetter = (text) => [...text.toUpperCase()].find((c) => !THIN[c]);

// lines: one or two lines of title. small: lines to go under it. behind: the colours fill the
// screen and the letters are black, instead of coloured letters on black.
export function titlePicture({ lines, small = [], look = 'Sunset', behind = false, tv = 'ntsc' }) {
  const pic = { kind: 'full', tv, wide: 40, ink: new Uint8Array(LINES), paper: new Uint8Array(LINES), bits: new Uint8Array(LINES * 40), lines: LINES, top: 0 };
  const up = (l) => l.toUpperCase().trim().slice(0, LETTERS), big = lines.map(up).filter(Boolean), under = small.map(up).filter(Boolean);
  const font = big.every((l) => [...l].every((c) => BIG[c]) && join(l, BIG)[0].length <= 40) ? BIG : THIN;
  const rows = [...big.map((l) => ({ l, font, tall: big.length > 1 ? 8 : 14, gap: 10 })), ...under.map((l, i) => ({ l, font: THIN, tall: i ? 4 : 5, gap: i ? 7 : 12, small: true }))];
  rows.forEach((r, i) => { if (!i) r.gap = 0; });
  let y = Math.max(0, (LINES - rows.reduce((n, r) => n + r.gap + r.tall * 5, 0)) >> 1);
  const ramp = (at) => colourOn(tv, LOOKS[look][Math.min(9, Math.floor(at * 10))]);
  if (behind) for (let i = 0; i < LINES; i++) pic.paper[i] = ramp(i / LINES);
  for (const { l, font: f, tall, gap, small: s } of rows) {
    y += gap; const p = join(l, f), left = (40 - p[0].length) >> 1;
    for (let k = 0; k < tall * 5; k++, y++) {
      if (!behind) pic.ink[y] = s ? colourOn(tv, 10) : ramp(k / (tall * 5));
      [...p[Math.floor(k / tall)]].forEach((c, x) => { if (c === '#') pic.bits[y * 40 + left + x] = 1; });
    }
  }
  return pic;
}

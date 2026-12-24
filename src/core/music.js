// A cartridge with a recording that plays all the way through: src/music.asm, for cartridges of type 3E,
// which come in 2K slices. The pictures are first, a slice each or two for a look with four tones. Then
// the sound, 31 TV frames to a slice. The program is the last slice.
//
// The pictures are Detailed ones, 156 lines tall, and each two lines share their colours.
import { LINES } from './cart.js';
import { MUSIC } from './kernels.js';
import { settle } from './settle.js';

export const MUSIC_SIZES = [128, 256, 512];                // in K
export const HIGH = 156, PICTURES = 16;
const ROWS = HIGH / 2, BEATS = 53, SLICE = 2048, LOT = 66, LOTS = 31, OVER = (LINES - HIGH) / 2, FPS = 1193182 / 76 / 262;
export const FRAME = 131;                                  // levels in a TV frame, one for every two lines
const T = Object.fromEntries(['PAPER', 'INK', ...['U', 'L'].flatMap((h) => Array.from({ length: 12 }, (_, c) => h + c))].map((n, i) => [n, i * ROWS]));

const slicesOf = (pics) => pics.reduce((n, p) => n + (p.twin ? 2 : 1), 0);
// How long the recording can be, in TV frames and in seconds. slices: how many the pictures take
export const framesFor = (slices, size) => (size / 2 - 1 - slices) * LOTS;
export const secondsFor = (slices, size) => framesFor(slices, size) / FPS;

// A title or a message card, which is 40 blocks wide, in the 96 dots of a Detailed picture
export function narrow(pic) {
  const bits = new Uint8Array(LINES * 96); for (let y = 0; y < LINES; y++) for (let x = 0; x < 80; x++) bits[y * 96 + 8 + x] = pic.bits[y * 40 + (x >> 1)];
  // Two lines share their colours, so where the letters begin on the second the first has them too
  const pair = (list) => list.map((_, y) => list[y | 1] || list[y & ~1]); return { ...pic, kind: 'wide', wide: 96, bits, ink: pair(pic.ink), paper: pair(pic.paper) };
}
function pictureSlice(pic) {
  const s = new Uint8Array(SLICE);
  for (let r = 0; r < ROWS; r++) {
    const i = ROWS - 1 - r, y = OVER + r * 2; s[T.PAPER + i] = pic.paper[y]; s[T.INK + i] = pic.ink[y];
    for (const [h, k] of [['U', 0], ['L', 1]]) for (let c = 0; c < 12; c++) { let b = 0; for (let x = 0; x < 8; x++) b = (b << 1) | pic.bits[(y + k) * 96 + c * 8 + x]; s[T[h + c] + i] = b; }
  }
  settle(s, T, ROWS); return s;
}
// Words that emulators look for to tell one sort of cartridge from another
const WORDS = ['CDF', 'DPC+', 'TJ3E', '3EX', '3E+', 'EFEF', 'EFSC', 'PLUS'].map((w) => [...w].map((c) => c.charCodeAt(0)));

// levels: the recording, 0 to 15, FRAME for each TV frame. It goes round for as long as the console is on.
// seconds: how long each picture stays, 0 for joystick only. size: of the cartridge, in K
export function buildMusicCart(pics, levels, { seconds = 5, size = 256 } = {}) {
  const frames = Math.floor(levels.length / FRAME), used = slicesOf(pics);
  if (!pics.length || pics.length > PICTURES) throw new Error(`1 to ${PICTURES} pictures, not ${pics.length}`);
  if (!MUSIC_SIZES.includes(size)) throw new Error('no such size');
  if (!frames || frames > framesFor(used, size)) throw new Error('the recording does not fit');
  const slices = [], where = [], twin = [];
  for (const p of pics) { where.push(slices.length); slices.push(pictureSlice(p)); if (p.twin) slices.push(pictureSlice({ ...p, ...p.twin })); twin.push(slices.length - 1); }
  for (let f = 0; f < frames; f++) {
    if (f % LOTS === 0) slices.push(new Uint8Array(SLICE));
    const s = slices.at(-1), o = (f % LOTS) * LOT, v = levels.subarray(f * FRAME, (f + 1) * FRAME), later = new Uint8Array(ROWS + 1);
    for (let i = 0; i < ROWS; i++) later[ROWS - 1 - i] = v[BEATS + i];   // the picture's levels, played from the end
    for (let y = 0; y < BEATS; y++) s[o + y] = v[BEATS - 1 - y] | (later[y] << 4);
    for (let x = 0; x < 13; x++) s[o + BEATS + x] = later[BEATS + x] | (later[BEATS + 13 + x] << 4);
  }
  // One level by a step, where the sound happens to spell one of those words
  for (const s of slices.slice(used)) for (let i = 0; i < SLICE - 3; i++) for (const w of WORDS) if (w.every((c, k) => s[i + k] === c)) s[i + 1] ^= 1;
  const out = new Uint8Array(size * 1024).fill(255), last = out.length - SLICE, { at, code } = MUSIC, time = pics.length > 1 ? Math.round(seconds * 60) : 0, put = (a, ...v) => out.set(v, last + a);
  slices.forEach((s, i) => out.set(s, i * SLICE)); out.set(Uint8Array.from(atob(code), (c) => c.charCodeAt(0)), last);
  put(at.Count, pics.length); put(at.Time, time & 255, time >> 8); put(at.Length, frames & 255, frames >> 8); put(at.Begin + 2, used); put(at.Begin + 5, used);
  put(at.Slices, ...where); put(at.Twins, ...twin); put(at.Mounts, ...pics.map((p) => p.mount ?? 0)); return out;
}

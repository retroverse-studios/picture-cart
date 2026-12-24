// Pictures for the tests to put on cartridges.
import { LINES, KINDS, screen, turns } from '../src/core/cart.js';
import { differences } from '../tools/emulator.mjs';

// Random dots in random colours on every line: the hardest thing to get right.
export function noise(kind, seed = 1, tv = 'ntsc') {
  let s = seed; const roll = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; }, wide = KINDS[kind].wide;
  return { kind, tv, wide, ink: new Uint8Array(LINES).map(() => roll(128) * 2), paper: new Uint8Array(LINES).map(() => roll(128) * 2), bits: new Uint8Array(LINES * wide).map(() => roll(2)) };
}
// The same with a second picture to take turns with, or with four colours for each two lines
export const twins = (kind, seed = 1, tv = 'ntsc') => { const { ink, bits } = noise(kind, seed + 500, tv); return { ...noise(kind, seed, tv), twin: { ink, bits } }; };
export function cells(seed = 1, tv = 'ntsc', mount = 0) {
  const a = noise('wide', seed, tv), b = noise('wide', seed + 500, tv); return { ...a, ink: new Uint8Array(LINES), paper: new Uint8Array(LINES).map((_, y) => (b.paper[y >> 1] & 32 ? mount : 0)), cells: new Uint8Array(LINES * 2).map((_, i) => (i & 1 ? a : b).ink[i >> 1]), mount };
}
// How many pixels of a frame are wrong. A flickering picture has two right answers, or four.
const made = new WeakMap(), screens = (pic) => { if (!made.has(pic)) made.set(pic, Array.from({ length: turns(pic) }, (_, i) => i).map((h) => screen(pic, h))); return made.get(pic); };
export const wrong = (seen, pic) => Math.min(...screens(pic).map((s) => differences(seen, s).wrong));

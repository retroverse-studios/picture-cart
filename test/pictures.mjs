// Pictures for the tests to put on cartridges.
import { KINDS, LINES, screen } from '../src/core/cart.js';
import { differences } from '../tools/emulator.mjs';

// Random dots in random colours on every line: the hardest thing to get right.
export function noise(kind, seed = 1, tv = 'ntsc') {
  let s = seed; const roll = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; }, wide = KINDS[kind].wide;
  return { kind, tv, wide, ink: new Uint8Array(LINES).map(() => roll(128) * 2), paper: new Uint8Array(LINES).map(() => roll(128) * 2), bits: new Uint8Array(LINES * wide).map(() => roll(2)) };
}
// How many pixels of a frame are wrong. A flickering picture has two right answers.
const made = new WeakMap(), screens = (pic) => { if (!made.has(pic)) made.set(pic, (KINDS[pic.kind].duty < 1 ? [0, 1] : [null]).map((h) => screen(pic, h))); return made.get(pic); };
export const wrong = (seen, pic) => Math.min(...screens(pic).map((s) => differences(seen, s).wrong));

// A converted picture is { ink, paper, bits }: for each of the 192 lines two colour numbers,
// and for each of its 48 pixels whether it is ink (1) or paper (0).
import { PALETTE } from './palette.js';
import { CODE, CODE_AT, TABLES } from './kernel.js';

export const WIDE = 48, LINES = 192, LEFT = 56;           // LEFT: where the picture starts on the 160-pixel screen
const PAIRS = LINES / 2;

export function buildCart(pic) {
  const rom = new Uint8Array(4096), code = atob(CODE);
  for (let i = 0; i < code.length; i++) rom[CODE_AT + i] = code.charCodeAt(i);
  for (let y = 0; y < LINES; y++) {
    const at = PAIRS - 1 - (y >> 1), [paper, ink, ...sprites] = TABLES[y & 1];
    rom[paper + at] = pic.paper[y];
    rom[ink + at] = pic.ink[y];
    sprites.forEach((table, s) => {
      let b = 0;
      for (let x = 0; x < 8; x++) b = (b << 1) | pic.bits[y * WIDE + s * 8 + x];
      rom[table + at] = b;
    });
  }
  return rom;
}

// The 160 x 192 screen the cartridge draws, as RGBA.
export function screen(pic) {
  const out = new Uint8ClampedArray(160 * LINES * 4);
  for (let y = 0; y < LINES; y++) for (let x = 0; x < 160; x++) {
    const px = x - LEFT, on = px >= 0 && px < WIDE;
    const c = PALETTE[on ? (pic.bits[y * WIDE + px] ? pic.ink[y] : pic.paper[y]) >> 1 : 0];
    out.set([...c, 255], (y * 160 + x) * 4);
  }
  return out;
}

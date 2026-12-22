// The console's colours, from 6502.ts (MIT, Christian Speckner). 128 of them: 16 hues, with 8
// brightnesses each. A colour's number on the console is its place in the list times two.
// PAL consoles have a list of their own, with 13 hues in another order.
import module from '6502.ts/lib/machine/stella/tia/palette.js';

const { NTSC, PAL } = module.NTSC ? module : module.default;
const list = (from) => Array.from({ length: 128 }, (_, i) => [from[i] & 255, (from[i] >> 8) & 255, (from[i] >> 16) & 255]);
export const PALETTE = list(NTSC);
export const PALETTES = { ntsc: PALETTE, pal: list(PAL) };

// The two kinds of television. lines: in a frame. frames: in a second. pixel: how wide one of
// the 160 positions across is, for a line one tall. The rest are how long to
// wait above and below the picture, in 64 processor cycles: top and under in the kit, show in a cartridge.
// They are chosen to end in the middle of a line, so that a few cycles more or less do no harm.
export const TVS = {
  ntsc: { lines: 262, frames: 60, pixel: 12 / 7, top: 43, under: 34, show: [44, 33] },
  pal: { lines: 312, frames: 50, pixel: 2.08, top: 74, under: 63, show: [71, 65] },
};
// The hue on each that goes by the same name: grey, yellow, amber, orange, red and so on
const PAL_HUES = [0, 2, 2, 4, 6, 8, 10, 12, 13, 11, 9, 7, 5, 3, 3, 2];
export const hueOn = (tv, hue) => (tv === 'pal' ? PAL_HUES[hue] : Number(hue));
// The number of the PAL colour that looks most like an NTSC one
export const colourOn = (tv, number) => { if (tv !== 'pal') return number; const h = hueOn(tv, number >> 4), [r, g, b] = PALETTE[number >> 1], off = (l) => { const c = PALETTES.pal[h * 8 + l]; return (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; };
  if (!number) return 0; return (h * 8 + [0, 1, 2, 3, 4, 5, 6, 7].reduce((a, l) => (off(l) < off(a) ? l : a), 0)) * 2; };

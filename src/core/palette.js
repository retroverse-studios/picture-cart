// The NTSC colours, from 6502.ts (MIT, Christian Speckner). 128 of them: 16 hues, with 8
// brightnesses each. A colour's number on the console is its place in the list times two.
import module from '6502.ts/lib/machine/stella/tia/palette.js';

const { NTSC } = module.NTSC ? module : module.default;
export const PALETTE = Array.from({ length: 128 }, (_, i) => [NTSC[i] & 255, (NTSC[i] >> 8) & 255, (NTSC[i] >> 16) & 255]);

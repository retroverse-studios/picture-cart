// Writes a picture's colours and dots into the tables of its bank. `at` gives the address of
// every label in the display program, 0 to 4095.
import { packCells, packWide } from './pack-wide.js';

const byte = (pic, y, x, order) => order.reduce((b, k) => (b << 1) | (k < 0 ? 0 : pic.bits[y * pic.wide + x + k]), 0);
const MSB = [0, 1, 2, 3, 4, 5, 6, 7], LSB = [7, 6, 5, 4, 3, 2, 1, 0], PF0 = [3, 2, 1, 0, -1, -1, -1, -1];

function packSteady(rom, at, pic) {
  for (let y = 0; y < 192; y++) {
    const half = y & 1 ? 'L' : 'U', i = 95 - (y >> 1);
    rom[at[half + 'PAPER'] + i] = pic.paper[y];
    rom[at[half + 'INK'] + i] = pic.ink[y];
    for (let s = 0; s < 6; s++) rom[at[half + s] + i] = byte(pic, y, s * 8, MSB);
  }
}

function packFull(rom, at, pic) {
  for (let y = 0; y < 192; y++) {
    const i = 191 - y;
    rom[at.PAPER + i] = pic.paper[y];
    rom[at.INK + i] = pic.ink[y];
    // The playfield registers do not agree on which end of the byte is the left
    [[0, PF0], [4, MSB], [12, LSB], [20, PF0], [24, MSB], [32, LSB]].forEach(([x, order], r) => { rom[at['B' + r] + i] = byte(pic, y, x, order); });
  }
}

export const PACK = { steady: packSteady, full: packFull, wide: packWide, cells: packCells };

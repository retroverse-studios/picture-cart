// Writes a 96-pixel picture into the tables of src/wide.asm: a page for each table, the top
// line first.
export function packWide(rom, at, pic) {
  for (let y = 0; y < 192; y++) {
    rom[at.PAPER + y] = pic.paper[y];
    rom[at.INK + y] = pic.ink[y];
    for (let c = 0; c < 12; c++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | pic.bits[y * 96 + c * 8 + k];
      rom[at['C' + c] + y] = b;
    }
  }
}

// The same for colour cells: the tables of colours are shared between the four (see src/cells.asm)
export function packCells(rom, at, pic) {
  packWide(rom, at, pic);
  for (let y = 0; y < 192; y++) { const r = (y >> 1) * 4 + (y & 1); rom[at.PAPER + y] = (pic.cells[r] & 254) | (pic.paper[y] ? 1 : 0); rom[at.INK + y] = pic.cells[r + 2]; }
}

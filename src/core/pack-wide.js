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

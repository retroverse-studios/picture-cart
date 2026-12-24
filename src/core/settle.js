// Emulators and flash cartridges work out the type of a cartridge by looking for telltale bytes,
// the instructions that games of each type use to switch banks. A picture can contain the same
// bytes by accident, and the file is then run as the wrong type and shows rubbish. This finds
// such bytes in the picture's tables and changes one of them.
//
// The console ignores bit 0 of a colour, so if a colour is involved the picture does not change
// at all. Otherwise one dot does. In colour cells bit 0 of PAPER means something, so there the colour becomes a step lighter or darker.
const TELLTALES = [
  '8de01f 8de05f 8de9ff 0ce01f ade01f ade9ff adedff adf3bf',     // E0
  '853f', '853e',                                                // 3F, 3E
  '8d4002 ad4002 bd1f02 2cc002 8dc002 adc002',                   // UA
  '2000d0c6c5 20c3f8a582 d0fb2073fe 2000f084d6',                 // FE
  'ad0008 ad4008 2c0008 0c00084c 0cff0f4c',                      // 0840
  'ade2ff ade5ff ade51f ade71f 0ce71f 8de7ff 8de71f',            // E7
  '8df81f 8df8ff 8cf9ff 0ce0ff ade0ff',                          // FC, EF
  '4450432b',                                                    // "DPC+"
].join(' ').split(' ').map((s) => s.match(/../g).map((h) => parseInt(h, 16)));

export function settle(rom, at, lines, cells = false) {
  const kind = new Uint8Array(rom.length);                         // 1: a colour. 2: dots. 0: the program
  for (const [name, a] of Object.entries(at)) if (/^[UL]?(PAPER|INK)$/.test(name)) kind.fill(1, a, a + lines); else if (/^[ULBC]\d+$/.test(name)) kind.fill(2, a, a + lines);
  const tries = new Uint8Array(rom.length);
  for (let i = 0; i < rom.length; i++) for (const t of TELLTALES) {
    if (!t.every((b, k) => rom[i + k] === b)) continue;
    // A change can make another telltale (853f and 853e are one bit apart), so go back and look
    // again. A colour changes once, and a byte of dots a different bit each time: this ends.
    const spots = t.map((_, k) => i + k), colour = spots.find((s) => kind[s] === 1 && !tries[s]), dots = spots.findLast((s) => kind[s] === 2 && tries[s] < 8);
    const hit = colour ?? dots; if (hit === undefined) continue;
    rom[hit] ^= 1 << (kind[hit] !== 1 ? tries[hit] : cells && hit >= at.PAPER && hit < at.PAPER + lines ? 1 : 0); tries[hit]++;
    i = Math.max(-1, i - 5); break;
  }
}

// A picture as source code for somebody's own game: a routine that shows it until the button is
// pressed, then returns. The display programs are the ones the cartridges use.
import { KIT } from './kernels.js';
import { PACK } from './pack.js';

const hex = (v) => '$' + v.toString(16).toUpperCase().padStart(2, '0');
export const kitName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+/, '').slice(0, 16).replace(/_+$/, '') || 'picture';
export const KIT_KINDS = Object.keys(KIT);                 // Detailed pictures need a whole 4K bank

// How each kind's tables sit in pages of 256 bytes, so that no read crosses a page
const SHAPE = { steady: { tables: ['UPAPER', 'UINK', 'U0', 'U1', 'U2', 'U3', 'U4', 'U5', 'LPAPER', 'LINK', 'L0', 'L1', 'L2', 'L3', 'L4', 'L5'], long: 96 }, full: { tables: ['PAPER', 'INK', 'B0', 'B1', 'B2', 'B3', 'B4', 'B5'], long: 192 } };

// basic: true for batari Basic, false for assembly
export function buildKit(pic, name, basic) {
  const { tables, long } = SHAPE[pic.kind], id = kitName(name), call = basic ? `show_${id}` : `Show_${id}`, at = Object.fromEntries(tables.map((t, i) => [t, i * long])), rom = new Uint8Array(tables.length * long);
  PACK[pic.kind](rom, at, pic);
  const own = (label) => `pic_${id}_${label}`, ram = basic ? { pair: 'temp1', hold: 'temp2', seen: 'temp3' } : { pair: 'PICTURE_RAM', hold: 'PICTURE_RAM+1', seen: 'PICTURE_RAM+2' };
  const { code, labels } = KIT[pic.kind], names = new Set([...labels, ...tables]);
  const lines = code.filter((l) => !l.endsWith(basic ? ';ASM' : ';BASIC')).map((l) => l.replace(/;(ASM|BASIC)$/, '').trimEnd().replace(/\.?\b[A-Za-z]\w*/g, (w) => ram[w] ?? (names.has(w) ? own(w.replace('.', '')) : w)));
  const data = tables.flatMap((t, i) => {
    const out = [own(t)];
    for (let k = 0; k < long; k += 16) out.push(' .byte ' + [...rom.subarray(i * long + k, i * long + k + 16)].map(hex).join(','));
    if ((i + 1) * long % 192 === 0) out.push(' ds 64');       // the next table starts a page
    return out;
  });
  const about = [
    `Picture "${id}", made with Picture Cart: https://picture-cart.retroverse.studio`,
    'Shows the picture until the button or RESET is pressed, then returns. NTSC, any 4K bank.',
    `Uses 2.4K of the cartridge, up to 255 bytes more to reach a page, and ${basic ? 'temp1 to temp3' : 'three bytes of RAM'}.`,
    'The program part is MIT licensed, copyright (c) 2026 Michael Borck. The picture is yours.',
  ];
  if (basic) return [...['', ...about, '', 'Paste all of this at the end of your program. Where the picture should show, write:', `   gosub ${call}`, 'Call it from the same bank, and set your colours again afterwards.', ''].map((l) => ` rem ${l}`.trimEnd()), ' asm', ' align 256', ...data, ...lines.map((l) => (l === own('Show') ? `.${call}\n${l}` : l)), 'end', ''].join('\n');
  return [...['', ...about, '', 'Include vcs.h first, and set PICTURE_RAM to the first of three free bytes. Then, where your', `frame loop is about to start VSYNC:    jsr ${call}`, 'It returns at the same point. Set your colours, sprites and positions again afterwards.', ''].map((l) => `; ${l}`.trimEnd()), ' align 256', ...data, ...lines.map((l) => (l === own('Show') ? `${call}\n${l}` : l)), ''].join('\n');
}

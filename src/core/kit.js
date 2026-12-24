// A picture as source code for somebody's own game: a routine that shows it until the button is
// pressed, then returns. The display programs are the ones the cartridges use.
import { LINES } from './cart.js';
import { KIT } from './kernels.js';
import { PACK } from './pack.js';
import { TVS } from './palette.js';

const hex = (v) => '$' + v.toString(16).toUpperCase().padStart(2, '0');
export const kitName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+/, '').slice(0, 16).replace(/_+$/, '') || 'picture';
export const KIT_KINDS = Object.keys(KIT);                 // Detailed pictures need a whole 4K bank

const SHAPE = { steady: ['UPAPER', 'UINK', 'U0', 'U1', 'U2', 'U3', 'U4', 'U5', 'LPAPER', 'LINK', 'L0', 'L1', 'L2', 'L3', 'L4', 'L5'], full: ['PAPER', 'INK', 'B0', 'B1', 'B2', 'B3', 'B4', 'B5'] };

// The part of the screen that is not black: its first line and how many, both even
export function rows(pic) {
  const lit = (y) => { for (let x = 0; x < pic.wide; x++) if (pic.bits[y * pic.wide + x] ? pic.cells || pic.ink[y] : pic.paper[y]) return true; return false; };
  let a = 0, b = LINES - 1; while (a < b && !lit(a)) a++; while (b > a && !lit(b)) b--;
  a &= ~1; return { top: a, lines: (b - a + 2) & ~1 };
}
const tableLength = (kind, lines) => (kind === 'steady' ? lines / 2 : lines);

// The most ROM a kit can take, whatever address it starts at. The tight part of the program and
// each table move up to the next page when they would cross into it.
export function kitSize(pic, basic, kind = pic.kind) {
  const long = tableLength(kind, rows(pic).lines), fit = (at, n) => ((at & 255) + n > 256 ? (at | 255) + 1 : at); let most = 0;
  for (let from = 0; from < 256; from++) {
    let at = fit(from, KIT[kind].tight) + KIT[kind][basic ? 'basic' : 'asm'];
    for (const _ of SHAPE[kind]) at = fit(at, long) + long;
    most = Math.max(most, at - from);
  }
  return most;
}

// basic: true for batari Basic, false for assembly
export function buildKit(pic, name, basic) {
  const tables = SHAPE[pic.kind], id = kitName(name), call = basic ? `show_${id}` : `Show_${id}`;
  const { top, lines: tall } = rows(pic), below = LINES - top - tall, long = tableLength(pic.kind, tall), whole = tableLength(pic.kind, LINES);
  // The tables run from the bottom line up. With the picture moved to the bottom of the screen,
  // the start of each is the part to keep.
  const low = { ...pic, ink: new Uint8Array(LINES), paper: new Uint8Array(LINES), bits: new Uint8Array(LINES * pic.wide) };
  low.ink.set(pic.ink.subarray(top, top + tall), LINES - tall); low.paper.set(pic.paper.subarray(top, top + tall), LINES - tall);
  low.bits.set(pic.bits.subarray(top * pic.wide, (top + tall) * pic.wide), (LINES - tall) * pic.wide);
  const at = Object.fromEntries(tables.map((t, i) => [t, i * whole])), rom = new Uint8Array(tables.length * whole);
  PACK[pic.kind](rom, at, low);
  const own = (label) => `pic_${id}_${label}`, ram = basic ? { pair: 'temp1', hold: 'temp2', seen: 'temp3' } : { pair: 'PICTURE_RAM', hold: 'PICTURE_RAM+1', seen: 'PICTURE_RAM+2' };
  const { code, labels, tight } = KIT[pic.kind], names = new Set([...labels, ...tables]), wait = TVS[pic.tv ?? 'ntsc'], number = { TOPWAIT: wait.top, ENDWAIT: wait.under, HALF: tall / 2, ALL: tall, ABOVE: top - 1, BELOW: below };
  const leave = new Set([basic ? 'ASM' : 'BASIC', ...(top ? [] : ['TOP']), ...(below ? [] : ['BOTTOM'])]);
  const lines = code.filter((l) => !leave.has(l.match(/;(\w+)$/)?.[1])).map((l) => l.replace(/;\w+$/, '').trimEnd().replace(/\.?\b[A-Za-z]\w*/g, (w) => ram[w] ?? number[w] ?? (names.has(w) ? own(w.replace('.', '')) : w)));
  const page = (n) => [` if (<*) > ${256 - n}`, ' align 256', ' endif'];   // move to the next page if n bytes would cross into it
  const data = tables.flatMap((t, i) => {
    const out = [...page(long), own(t)];
    for (let k = 0; k < long; k += 16) out.push(' .byte ' + [...rom.subarray(i * whole + k, i * whole + Math.min(long, k + 16))].map(hex).join(','));
    return out;
  });
  const about = [
    `Picture "${id}", made with Picture Cart: https://picture-cart.retroverse.studio`,
    `Shows the picture until the button or RESET is pressed, then returns. ${(pic.tv ?? 'ntsc').toUpperCase()}, any 4K bank.`,
    `Uses up to ${kitSize(pic, basic)} bytes of the cartridge and ${basic ? 'temp1 to temp3' : 'three bytes of RAM'}.`,
    'The program part is MIT licensed, copyright (c) 2026 Michael Borck. The picture is yours.',
  ];
  if (basic) return [...['', ...about, '', 'Paste all of this at the end of your program. Where the picture should show, write:', `   gosub ${call}`, 'Call it from the same bank, and set your colours again afterwards.', ''].map((l) => ` rem ${l}`.trimEnd()), ' asm', ...page(tight), ...lines.map((l) => (l === own('Show') ? `.${call}\n${l}` : l)), ...data, 'end', ''].join('\n');
  return [...['', ...about, '', 'Include vcs.h first, and set PICTURE_RAM to the first of three free bytes. Then, where your', `frame loop is about to start VSYNC:    jsr ${call}`, 'It returns at the same point. Set your colours, sprites and positions again afterwards.', ''].map((l) => `; ${l}`.trimEnd()), ...page(tight), ...lines.map((l) => (l === own('Show') ? `${call}\n${l}` : l)), ...data, ''].join('\n');
}

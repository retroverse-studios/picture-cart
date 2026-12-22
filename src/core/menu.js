// The options screen: its words, colours and times, written into its bank (src/menu.asm).
import { KERNELS } from './kernels.js';
import { colourOn, TVS } from './palette.js';
import { lettering } from './title.js';

export const TIMES = [3, 5, 10, 30, 60, 0];                 // seconds; 0 is only with the joystick
const HEAD = 'OPTIONS', ROWS = ['ORDER', 'BETWEEN', 'EACH PAGE'], FOOT = 'FIRE - START';
const ORDERS = ['IN ORDER', 'SHUFFLED'], STYLES = ['CUT', 'BLACK', 'CURTAINS', 'PARTING', 'SLIDE', 'BLIND', 'STATIC', 'SURPRISE'];
const TICKS = ['3 SECONDS', '5 SECONDS', '10 SECONDS', '30 SECONDS', '1 MINUTE', 'JOYSTICK'];
export const WORDS = [HEAD, ...ROWS, FOOT, ...ORDERS, ...STYLES, ...TICKS];

export function menuBank(tv) {
  const { at, code } = KERNELS.menu, rom = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
  const start = (word) => WORDS.indexOf(word) * 5, put = (a, list) => rom.set(list, a);
  WORDS.forEach((word, n) => {
    const text = lettering(word), left = (48 - text[0].length) >> 1;
    text.forEach((line, r) => { for (let c = 0; c < 6; c++) rom[at['W' + c] + n * 5 + r] = [...Array(8).keys()].reduce((b, k) => (b << 1) | (line[c * 8 + k - left] === '#' ? 1 : 0), 0); });
  });
  put(at.Fixed, [HEAD, ROWS[0], ORDERS[0], ROWS[1], STYLES[0], ROWS[2], TICKS[0], FOOT].map(start));
  put(at.Orders, ORDERS.map(start)); put(at.Styles, STYLES.map(start)); put(at.Ticks, TICKS.map(start));
  put(at.Dim, [colourOn(tv, 6)]); put(at.Lit, [colourOn(tv, 30)]); put(at.Head, [colourOn(tv, 14)]); put(at.Hint, [colourOn(tv, 138)]);
  put(at.Times, TIMES.flatMap((s) => { const f = s * TVS[tv].frames; return [f & 255, f >> 8]; }));
  return { rom, at, mount: 0 };
}

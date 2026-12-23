// Occasions: a title, a last card, frames and colours that go together. Everything they set is
// an ordinary setting of the page, to change afterwards.
import { LETTERS, wrongLetter } from './title.js';

// number and name: what the two boxes ask for, if the occasion has a use for them. start: what
// the first box begins with. A name is always optional.
export const OCCASIONS = {
  birthday: { label: 'A birthday', number: 'Age', start: '21', name: 'Name' },
  anniversary: { label: 'A wedding anniversary', number: 'Years married', start: '25', name: 'Names' },
  baby: { label: 'A new baby', name: "Baby's name" },
  retirement: { label: 'A retirement', name: 'Name' },
  holiday: { label: 'A holiday', name: 'Place' },
  memory: { label: 'In memory', number: 'Years', free: true, start: '', name: 'Name' },
};

export function ordinal(n) { const t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? 'TH' : (['TH', 'ST', 'ND', 'RD'][u] ?? 'TH')); }
// Accents come off, because the letters have none. Curly quotes, from a phone, become straight
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').toUpperCase().trim();
// A name in one line of ten letters, or two
function inLines(text) {
  const rows = [];
  for (const word of plain(text).split(/\s+/).filter(Boolean)) { const next = rows.length ? rows.at(-1) + ' ' + word : word; if (rows.length && next.length <= LETTERS) rows[rows.length - 1] = next; else rows.push(word); }
  return rows;
}
// The anniversaries whose colour people know: what the frame and the letters turn
const YEARS = { 25: ['Silver', 'Silver'], 30: ['Cream', 'Silver'], 35: ['Pink', 'Red'], 40: ['Red', 'Red'], 45: ['Blue', 'Blue'], 50: ['Gold', 'Gold'], 55: ['Green', 'Green'], 60: ['White', 'Blue'] };

// Gives back { title, card, frame, cart }, in the page's own names for its settings, or
// { problem }, a sentence for the person who filled in the boxes.
export function occasion(id, number = '', name = '') {
  const o = OCCASIONS[id], n = o.number ? plain(number) : '', who = inLines(name), bad = wrongLetter(n + who.join(''));
  if (bad) return { problem: `The cartridge has no letter for ${bad}. It has letters, numbers and - . ! ' / + & ? :` };
  if (who.length > 2 || who.some((l) => l.length > LETTERS)) return { problem: `${o.name} can be two lines of ${LETTERS} letters at most.` };
  if (n.length > LETTERS) return { problem: `${o.number} can have ${LETTERS} letters at most.` };
  const count = Number(n); if (o.number && !o.free && !(/^\d{1,3}$/.test(n) && count > 0)) return { problem: `Put a number in ${o.number}.` };
  const one = who.length === 1 ? who[0] : '', [a = '', b = ''] = who;
  // t: the title. c: the last card, two big lines and two small
  const make = (tune, t, c, look, mount, mountColour, between, seconds = '5', cbehind = false) => ({ title: { t1: t[0], t2: t[1] ?? '', tlook: look, tbehind: false }, card: { c1: c[0], c2: c[1] ?? '', c3: c[2] ?? '', c4: c[3] ?? '', clook: look, cbehind }, frame: { mount, mountColour }, cart: { tune, between, seconds } });
  switch (id) {
    case 'birthday': return make('birthday', one ? [one, `${count} TODAY`] : [String(count), 'TODAY'], ['HAPPY', ordinal(count), a, b], 'Gold', 'thin', 'Gold', 'curtains', '5', true);
    case 'anniversary': { const [colour, look] = YEARS[count] ?? ['Red', 'Red']; return make('wedding', [count === 1 ? '1 YEAR' : `${count} YEARS`, 'TOGETHER'], ['HAPPY', ordinal(count), a, b], look, 'thin', colour, 'doors'); }
    case 'baby': return make('lullaby', ['HELLO', one || 'BABY'], ['WELCOME', one || 'BABY', ...(one ? [] : who)], 'Sunset', 'wide', 'Cream', 'doors');
    case 'retirement': return make('fellow', one ? [one, 'RETIRES'] : ['TIME TO', 'RETIRE'], ['HAPPY', 'RETIREMENT', a, b], 'Blue', 'thin', 'Sky blue', 'slide');
    case 'holiday': return make('seaside', who.length ? who : ['OUR', 'HOLIDAY'], ['WISH YOU', 'WERE HERE', a, b], 'Sunset', 'wide', 'White', 'slide');
    case 'memory': return make('', ['IN MEMORY', ...(one && one.length < 8 ? ['OF ' + one] : [])], who.length ? [a, b, n, 'WITH LOVE'] : ['WITH LOVE', '', n], 'Silver', 'thin', 'Silver', 'black', '10');
  }
}

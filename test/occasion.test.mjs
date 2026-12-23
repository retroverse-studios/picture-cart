// Occasions: the words fit, the settings exist, and the cards can be read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BETWEEN } from '../src/core/cart.js';
import { occasion, OCCASIONS, ordinal } from '../src/core/occasion.js';
import { MOUNTS } from '../src/core/page.js';
import { TUNE_NAMES } from '../src/core/tune.js';
import { LETTERS, lettering, LOOKS, titlePicture, wrongLetter } from '../src/core/title.js';

const words = ({ title, card }) => [title.t1, title.t2, card.c1, card.c2, card.c3, card.c4];

test('first, second, third, and the teens', () => assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 50, 100, 101, 111, 112].map(ordinal), ['1ST', '2ND', '3RD', '4TH', '11TH', '12TH', '13TH', '21ST', '22ND', '23RD', '50TH', '100TH', '101ST', '111TH', '112TH']));
test('a 21st', () => {
  const g = occasion('birthday', '21', 'Sam'); assert.deepEqual(words(g), ['SAM', '21 TODAY', 'HAPPY', '21ST', 'SAM', '']); assert.equal(g.frame.mountColour, 'Gold');
  assert.deepEqual(words(occasion('birthday', '21')), ['21', 'TODAY', 'HAPPY', '21ST', '', '']);
});
test('every occasion, with short names, long ones and none: all the words fit and every setting is one the page has', () => {
  for (const [id, o] of Object.entries(OCCASIONS)) for (const n of o.free ? ['', '1941-2019', '1941\u20132019'] : ['1', '25', '40', '60', '100', '999']) for (const who of ['', 'Jo', 'Zo\u00eb', 'Jo & Kit', 'Margaret & Jonathan', 'O\u2019Brien', 'Bartholome']) {
    const g = occasion(id, n, who), all = words(g); assert.ok(!g.problem, `${id} ${n} ${who}: ${g.problem}`);
    for (const w of all) { assert.ok(w.length <= LETTERS && !wrongLetter(w), w); assert.ok(!w || lettering(w)[0].length <= 40); } assert.ok(all[0] && all[2]);
    assert.ok(LOOKS[g.title.tlook] && LOOKS[g.card.clook] && g.frame.mountColour in MOUNTS && BETWEEN.includes(g.cart.between) && (id === 'memory' ? g.cart.tune === '' : TUNE_NAMES.includes(g.cart.tune)) && ['5', '10'].includes(g.cart.seconds));
    if (who) assert.ok(all.join(' ').includes({ 'Zo\u00eb': 'ZOE', 'Margaret & Jonathan': 'JONATHAN', 'O\u2019Brien': "O'BRIEN" }[who] ?? who.toUpperCase()), 'the name is there');
    const pic = titlePicture({ lines: [g.card.c1, g.card.c2], small: [g.card.c3, g.card.c4], look: g.card.clook, behind: g.card.cbehind });
    let rows = 0; for (let y = 0; y < 192; y++) if (pic.bits.subarray(y * 40, y * 40 + 40).includes(1)) rows++; assert.ok(rows > 30 && !pic.bits.subarray(0, 40).includes(1) && !pic.bits.subarray(191 * 40).includes(1), 'inside the screen');
  }
});
test('the anniversaries people know have their colour', () => { for (const [n, c] of [[25, 'Silver'], [40, 'Red'], [50, 'Gold'], [60, 'White']]) assert.equal(occasion('anniversary', String(n)).frame.mountColour, c); });
test('what cannot be drawn gets a sentence', () => {
  assert.match(occasion('birthday', '', 'Sam').problem, /number in Age/); assert.match(occasion('birthday', '0').problem, /number/); assert.match(occasion('birthday', '21st').problem, /number/);
  assert.match(occasion('birthday', '21', '\u5c0f\u660e').problem, /no letter/); assert.match(occasion('baby', '', 'Alexandrina-Rose').problem, /two lines/); assert.match(occasion('holiday', '', 'one place after another place').problem, /two lines/);
});

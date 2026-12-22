// node tools/example.mjs: the example picture in all three types, with a title and a black and white option,
// build/lighthouse.bin
import fs from 'node:fs';
import { buildCart } from '../src/core/cart.js';
import { convert } from '../src/core/convert.js';
import { titlePicture } from '../src/core/title.js';
import { example } from '../src/core/example.js';
fs.mkdirSync('build', { recursive: true });
const make = (look) => ['wide', 'steady', 'full'].map((kind) => convert(example(), { kind, ...look }));
fs.writeFileSync('build/lighthouse.bin', buildCart(make({}), { mono: make({ colours: 0 }), title: titlePicture({ lines: ['LIGHT', 'HOUSE'], small: ['PRESS FIRE', 'UP B-W'] }), seconds: 5 }));
console.log('wrote build/lighthouse.bin');

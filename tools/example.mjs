// node tools/example.mjs: the example picture in all three types on one cartridge, build/lighthouse.bin
import fs from 'node:fs';
import { buildCart } from '../src/core/cart.js';
import { convert } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/lighthouse.bin', buildCart(['wide', 'steady', 'full'].map((kind) => convert(example(), { kind })), 5));
console.log('wrote build/lighthouse.bin');

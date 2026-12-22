// node tools/example.mjs: the example picture as a cartridge, build/lighthouse.bin
import fs from 'node:fs';
import { buildCart } from '../src/core/cart.js';
import { convert } from '../src/core/convert.js';
import { example } from '../src/core/example.js';
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/lighthouse.bin', buildCart(convert(example())));
console.log('wrote build/lighthouse.bin');

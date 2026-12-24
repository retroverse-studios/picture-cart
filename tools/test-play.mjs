// The title, the options and playing the cartridge, in Chrome with no window.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { chrome } from './chrome.mjs';
import { differences, play } from './emulator.mjs';
import { basic, game } from './game.mjs';
import { png } from './png.mjs';
import { example } from '../src/core/example.js';

const c = await chrome(pathToFileURL(path.resolve('site/index.html')).href), shown = 'Array.from(document.getElementById("tv").getContext("2d").getImageData(0,0,160,192).data).join()';
const set = (id, value) => c.js(`(()=>{const e=document.getElementById('${id}'),v=${JSON.stringify(value)};if(typeof v==='boolean')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`).then(() => c.idle());
const click = (id) => c.js(`document.getElementById('${id}').click()`), text = (id) => c.js(`document.getElementById('${id}').textContent`);
// How colourful the emulator's screen is and how much of it is lit, from a real screenshot of it
async function live() {
  const box = await c.js('(()=>{const r=document.getElementById("live").getBoundingClientRect();return{x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()');
  const png = Buffer.from((await c.send('Page.captureScreenshot', { format: 'png', clip: box, captureBeyondViewport: true })).data, 'base64');
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), n = png[25] === 6 ? 4 : 3, parts = []; for (let i = 8; i < png.length;) { const l = png.readUInt32BE(i); if (png.toString('latin1', i + 4, i + 8) === 'IDAT') parts.push(png.subarray(i + 8, i + 8 + l)); i += l + 12; }
  const raw = inflateSync(Buffer.concat(parts)), row = w * n; let was = Buffer.alloc(row), colour = 0, lit = 0;
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)], b = Buffer.from(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)));
    for (let i = 0; i < row; i++) { const a = i >= n ? b[i - n] : 0, u = was[i], q = i >= n ? was[i - n] : 0, p = a + u - q, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - q); b[i] += [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : q][f]; }
    for (let i = 0; i < row; i += n) { const hi = Math.max(b[i], b[i + 1], b[i + 2]); if (hi > 40) { lit++; colour += hi - Math.min(b[i], b[i + 1], b[i + 2]); } } was = b; }
  return { colour: colour / Math.max(1, lit), lit: lit / (w * h) };
}
// Waits until the screen is as wanted, and has stopped changing: a curtain may still be moving
const settles = async (ok, what) => { let v, was; for (let i = 0; i < 40; i++) { was = v; v = await live(); if (was && ok(v) && Math.abs(v.lit - was.lit) < 0.003) return v; await c.wait(100); } assert.fail(what + ' ' + JSON.stringify(v)); };
fs.mkdirSync('build/play', { recursive: true }); const drawn = example(); fs.writeFileSync('build/play/example.png', png(drawn.width, drawn.height, (x, y) => drawn.data.subarray((y * drawn.width + x) * 4, (y * drawn.width + x) * 4 + 3)));   // the lighthouse: bright and full of colour
try {
  await c.idle(); await c.choose('build/play/example.png'); assert.ok(await c.until('document.getElementById("note").textContent.startsWith("example.")', 5000)); await c.idle();
  await set('kind', 'full'); assert.equal(await c.js('document.getElementById("strip").hidden'), true);
  await set('titled', true); assert.ok((await text('size')).includes('8K')); assert.equal(await text('note'), 'The title.');
  const first = await c.js(shown); await set('t1', 'our'); const second = await c.js(shown); assert.notEqual(second, first);
  await set('t2', 'caf\u00e9'); assert.ok((await text('size')).includes("can't draw")); assert.equal(await c.js('document.getElementById("save").disabled'), true);
  await set('t2', 'holiday'); await set('mono', true); await set('other', 'lines'); assert.ok((await text('size')).includes('32K'), await text('size'));
  const want = (await c.js(shown)).split(',').map(Number); await c.shot('build/title.png', true);
  await click('save'); const file = path.join(c.saved, 'example.bin'); for (let i = 0; i < 60 && !fs.existsSync(file); i++) await c.wait(100); await c.wait(100);
  assert.equal(differences(await play(new Uint8Array(fs.readFileSync(file)), 50), want).wrong, 0, 'the cartridge starts on the title');
  // Playing: the title is mostly black and the picture is not
  await click('play'); assert.ok(await c.until('document.getElementById("msg").textContent==="Playing."', 15000), await text('msg'));
  const title = await settles((v) => v.lit > 0.05 && v.lit < 0.35 && v.colour > 20, 'the title plays');
  await c.shot('build/playing.png'); await c.key(' ', 'Space', 32, 120);
  const picture = await settles((v) => v.lit > 0.45 && v.colour > 30, 'Space starts it'); await c.wait(200); await c.shot('build/playing-picture.png');
  await click('ktv'); await settles((v) => v.colour < 25 && v.lit > 0.05, 'the TV TYPE switch turns it grey');
  await click('ktv'); await settles((v) => v.colour > 30, 'and back');
  await click('kleft'); await settles((v) => v.lit < picture.lit * 0.93, 'the left switch darkens every second line'); await click('kleft'); await settles((v) => v.lit > picture.lit * 0.97, 'and back');
  await click('kreset'); await settles((v) => Math.abs(v.lit - title.lit) < 0.01, 'RESET goes back to the title');
  // The page's own joystick buttons, by a real press and from the keyboard
  const pad = async (key) => { const [x, y] = await c.js(`(()=>{const b=document.querySelector('[data-key="${key}"]');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); for (const type of ['mousePressed', 'mouseReleased']) { await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await c.wait(120); } };
  await pad(32); await settles((v) => v.lit > 0.45, 'FIRE starts it'); await pad(38); await settles((v) => v.colour < 25 && v.lit > 0.05, 'up turns it grey');
  await c.js(`document.querySelector('[data-key="38"]').click()`); await settles((v) => v.colour > 30, 'up, without a mouse, and back');
  await click('koff'); await c.wait(200); assert.equal(await c.js('document.getElementById("tv").hidden'), false);
  // A picture that flickers asks first
  await c.js('document.getElementById("strip").children[1].click()'); await set('kind', 'wide'); await click('play'); assert.equal(await c.js('document.getElementById("flash").open'), true); await c.shot('build/flash.png'); await click('flashno'); assert.equal(await c.js('document.getElementById("tv").hidden'), false);
  await click('play'); await click('calm'); assert.ok(await c.until('document.getElementById("msg").textContent==="Playing, without the flashing."', 15000), await text('msg')); await click('koff');
  await click('play'); assert.equal(await c.js('document.getElementById("flash").open'), true, 'and asks again'); await click('flashing'); assert.ok(await c.until('document.getElementById("msg").textContent==="Playing."', 15000)); await click('koff');
  await click('play'); assert.equal(await c.js('document.getElementById("flash").open'), false, 'until the flashing is agreed to'); assert.ok(await c.until('document.getElementById("msg").textContent==="Playing."', 15000)); await click('koff'); await set('kind', 'full');
  // A look with four tones counts as one that flickers, and every version of it but the steady one takes a second place
  const look = async (id) => { await c.js(`document.querySelector('[data-style="${id}"]').click()`); await c.idle(); };
  await set('kind', 'full'); await look('photo'); assert.match(await text('size'), / 32K/); await look('fourtone'); assert.match(await text('size'), / 64K/, 'a title, and four versions of two'); await set('other', 'steady'); assert.match(await text('size'), / 32K/, 'two of the four do not flicker'); await set('other', 'lines');
  await click('play'); assert.ok(await c.until('document.getElementById("msg").textContent==="Playing."', 15000), await text('msg')); await c.key(' ', 'Space', 32, 120); await settles((v) => v.lit > 0.3 && v.colour < 25, 'four greys play'); await click('koff'); await look('photo');
  await set('titled', false); assert.equal(await c.js('document.getElementById("strip").hidden'), true);
  // The picture for a game: a file that batari Basic builds with Catch the coin, showing what the page showed
  await set('kind', 'steady'); const wholeSize = await text('kitsize'); await set('tall', '96'); assert.notEqual(await text('kitsize'), wholeSize); assert.ok((await text('note')).includes('96 pixels')); await set('kitname', 'Our Boat!'); await click('kit'); await c.idle(); const kit = path.join(c.saved, 'our_boat.bas'); for (let i = 0; i < 60 && !fs.existsSync(kit); i++) await c.wait(100); await c.wait(100);
  assert.ok((await text('kitnote')).includes('gosub show_our_boat')); const steady = (await c.js(shown)).split(',').map(Number);
  const { rom } = basic(game().replace('\nmain\n', '\n gosub show_our_boat\n\nmain\n') + '\n' + fs.readFileSync(kit, 'utf8')); assert.equal(differences(await play(rom, 20), steady).wrong, 0, 'the picture in a game');
  await set('kind', 'wide'); await click('kit'); await c.wait(200); assert.ok((await text('kitnote')).startsWith('Saved as Steady'));
  await c.shot('build/kit.png', true);
  assert.deepEqual(c.asked.filter((u) => /^(https?|wss?):/.test(u)), [], 'nothing is asked of the network'); assert.deepEqual(c.errors, [], 'no errors');
  console.log('Playing passes.', picture);
} finally { await c.close(); }

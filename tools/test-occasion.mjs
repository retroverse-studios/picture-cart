// Opens the finished page in Chrome, dresses an album for an occasion, and runs what it saves.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chrome } from './chrome.mjs';
import { differences, play } from './emulator.mjs';
import { png } from './png.mjs';

// The same names as in test-page.mjs, in a folder of their own, because the two run side by side
const dir = 'build/occasion'; fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/test photo.png', png(300, 200, (x, y) => [x * 0.8, y, 255 - x * 0.8]));
fs.writeFileSync(dir + '/second.png', png(1200, 900, (x, y) => [y / 4, 255 - y / 4, x / 5]));
const shown = 'Array.from(document.getElementById("tv").getContext("2d").getImageData(0,0,160,192).data).join()';
// An occasion: a title, frames and a last card in one press, and one press to go back
const party = await chrome(pathToFileURL(path.resolve('site/index.html')).href), all = (ids) => party.js(`${JSON.stringify(ids)}.map((i)=>{const e=document.getElementById(i);return e.type==='checkbox'?e.checked:e.value})`), pages = () => party.js('[...document.getElementById("strip").children].map((b)=>b.getAttribute("aria-label"))'), tap = async (id) => { await party.js(`document.getElementById('${id}').click()`); await party.idle(); };
const fill = async (id, value) => { await party.js(`(()=>{const e=document.getElementById('${id}');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await party.idle(); }, note = () => party.js('document.getElementById("omsg").textContent');
try {
  await party.idle(); await fill('onumber', 'x'); await tap('dress'); assert.match(await note(), /Put a number in Age/); assert.deepEqual((await pages()).length, 1, 'nothing changes'); const says = () => party.js('document.getElementById("tunenote").textContent'); await fill('tune', 'auld'); assert.match(await says(), /needs a title/); await fill('tune', ''); assert.equal(await says(), ''); await fill('onumber', '21');
  await tap('dress'); assert.deepEqual(await pages(), ['The title', '1: example', '2: HAPPY 21ST'], 'on the example too'); assert.deepEqual(await all(['tune']), ['birthday']); assert.match(await says(), /over and over, and once on the last card/);
  await party.choose('build/occasion/test photo.png'); assert.ok(await party.until('document.getElementById("note").textContent.startsWith("test photo")')); await party.idle();
  assert.deepEqual(await pages(), ['The title', '1: test photo', '2: HAPPY 21ST'], 'a photo takes the place of the example'); assert.deepEqual(await all(['kind', 'mount', 'mountColour']), ['wide', 'thin', 'Gold'], 'with the frame');
  await party.js('document.getElementById("strip").children[2].click()'); await party.choose('build/occasion/second.png'); assert.ok(await party.until('document.getElementById("note").textContent.startsWith("second")')); await party.idle();
  assert.deepEqual(await pages(), ['The title', '1: test photo', '2: second', '3: HAPPY 21ST'], 'a later photo goes before the last card'); assert.deepEqual(await all(['mount', 'mountColour', 'caption']), ['thin', 'Gold', ''], 'with the frame');
  await fill('caption', 'the beach'); const before = [await pages(), await all(['titled', 't1', 't2', 'tlook', 'between', 'seconds', 'mount', 'mountColour', 'caption'])];
  await fill('occasion', 'memory'); assert.equal(await party.js('document.getElementById("onumber").previousElementSibling.textContent'), 'Years'); await fill('oname', 'Nan'); await fill('onumber', '1941-2019'); await tap('dress'); await party.shot('build/occasion/occasion.png', true);
  assert.deepEqual(await pages(), ['The title', '1: test photo', '2: second', '3: NAN'], 'one last card, not two'); assert.deepEqual(await all(['t1', 't2', 'between', 'seconds', 'tune']), ['IN MEMORY', 'OF NAN', 'black', '10', '']);
  await tap('undress'); await party.js('document.getElementById("strip").children[2].click()'); assert.deepEqual([await pages(), await all(['titled', 't1', 't2', 'tlook', 'between', 'seconds', 'mount', 'mountColour', 'caption'])], before, 'undo puts everything back'); assert.ok(await party.js('document.getElementById("undress").hidden'));
  await tap('dress'); await fill('t2', 'of gran'); assert.ok(await party.js('document.getElementById("undress").hidden'), 'no undo once something else has changed'); await fill('t2', 'of nan'); await fill('tune', 'grace');
  await tap('save'); const f = path.join(party.saved, 'pictures.bin'); for (let i = 0; i < 60 && !fs.existsSync(f); i++) await party.wait(100); await party.wait(100); const rom = new Uint8Array(fs.readFileSync(f)); assert.equal(rom.length, 16384);
  assert.equal(differences(await play(rom, 50), (await party.js('(()=>{document.getElementById("strip").children[0].click();return ' + shown + '})()')).split(',').map(Number)).wrong, 0, 'the cartridge opens on the title');
  const loud = [0, 0]; await play(rom, 100, null, (b) => { const bus = b.getBus(), write = bus.write; bus.write = function (a, v) { if (a === 0x19 || a === 0x1a) loud[a - 0x19] = Math.max(loud[a - 0x19], v); return write.call(this, a, v); }; }); assert.deepEqual(loud, [12, 11], 'and plays the tune');
  await tap('project'); const kept = path.join(party.saved, 'pictures.picturecart'); for (let i = 0; i < 60 && !fs.existsSync(kept); i++) await party.wait(100); await party.wait(100); fs.copyFileSync(kept, 'build/occasion/party.picturecart');
  const back = await chrome(pathToFileURL(path.resolve('site/index.html')).href);
  try {
    await back.idle(); await back.js('document.getElementById("dress").click()'); await back.idle(); await back.choose('build/occasion/party.picturecart'); assert.ok(await back.until('document.getElementById("strip").children.length===4&&document.getElementById("strip").children[3].getAttribute("aria-label")==="3: NAN"', 8000), 'opens in place of the example and its card'); await back.idle();
    assert.deepEqual(await back.js('["occasion","onumber","oname","tune"].map((i)=>document.getElementById(i).value)'), ['memory', '1941-2019', 'Nan', 'grace']); await back.js('document.getElementById("dress").click()'); await back.idle(); assert.equal(await back.js('document.getElementById("strip").children.length'), 4, 'still one last card'); assert.deepEqual(back.errors, []);
  } finally { await back.close(); }
  // A full cartridge
  for (let i = 0; i < 12; i++) await tap('addcard'); assert.equal((await pages()).length, 16); await tap('dress'); assert.match(await party.js('document.getElementById("size").textContent'), /64K/);
  await tap('addcard'); await tap('dress'); assert.match(await note(), /no room for a last card/); assert.match(await party.js('document.getElementById("size").textContent'), /64K/); assert.deepEqual(party.errors, []);
} finally { await party.close(); }
console.log('An occasion passes.');

// The example album's cartridge, as it is on the page: node tools/album.mjs makes it, and plays all of it through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { play } from '../tools/emulator.mjs';

test('the example cartridge runs, changes page and makes sound', async () => {
  const rom = new Uint8Array(fs.readFileSync('site/album/cart-of-memories.bin')), levels = new Set(), seen = []; assert.equal(rom.length, 524288);
  const r = await play(rom, 480, (b, n, f) => {
    if (n === 1) { const bus = b.getBus(); bus.event.write.addHandler(() => { if ((bus.getLastAddresBusValue() & 0x10bf) === 0x19) levels.add(bus.getLastDataBusValue() & 15); }); }
    if (n === 400 || n === 470) seen.push(f.pixels.subarray(0, 160 * 192).join());
  }, null, 'ntsc', 'bankswitch_3E');
  assert.deepEqual([...new Set(r.syncs.slice(3))], [262]); assert.ok(levels.size > 6, 'there is sound'); assert.notEqual(seen[0], seen[1], 'the second page has come');
});
test('its paintings, video, words and poster are all here', () => {
  const pages = JSON.parse(fs.readFileSync('art/album/pages.json', 'utf8')); assert.equal(pages.length, 15); for (const p of pages) assert.ok(fs.existsSync(`art/album/${p.name}.jpg`), p.name);
  for (const f of ['site/album/cart-of-memories.mp4', 'site/album/cart-of-memories.vtt', 'page/album.png']) assert.ok(fs.statSync(f).size > 1000, f);
  const page = fs.readFileSync('site/index.html', 'utf8'); for (const f of ['.bin', '.mp4', '.vtt']) assert.ok(page.includes('"album/cart-of-memories' + f), f); assert.ok(!page.includes('/*ALBUM*/'));
});

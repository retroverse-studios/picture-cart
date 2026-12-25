// Builds site/index.html: the whole tool in one page. Run `make`.
import { build } from 'esbuild';
import fs from 'node:fs';

const used = new Set();                                    // the packages that end up in the page
const alias = { fs: './src/empty.js', path: './src/empty.js', crypto: './src/empty.js' };
const bundle = async (f) => {
  const r = await build({ entryPoints: ['src/' + f], bundle: true, minify: true, format: 'iife', write: false, metafile: true, alias, legalComments: 'inline' });
  for (const i of Object.keys(r.metafile.inputs)) { const m = i.match(/^.*node_modules\/((?:@[^/]+\/)?[^/]+)/); if (m) used.add(m[0]); }
  return r.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
};
const inside = { APP: await bundle('app.js'), WORKER: await bundle('worker.js'), CONVERTER: await bundle('converter.js'), EXAMPLE: fs.readFileSync('page/earthrise.jpg').toString('base64'), ALBUM: 'data:image/png;base64,' + fs.readFileSync('page/album.png').toString('base64') };
const notices = [...used].sort().map((d) => {
  const p = JSON.parse(fs.readFileSync(d + '/package.json', 'utf8')), f = fs.readdirSync(d).find((n) => /^(licen[cs]e|copying)/i.test(n));
  const readme = f ? '' : (fs.readFileSync(d + '/README.md', 'utf8').match(/\n[^\n]*licen[cs]e[^\n]*\n[\s\S]*Permission is hereby[\s\S]*/i)?.[0] ?? '').trim();   // some keep it there
  if (!f && !readme) throw new Error('No licence text for ' + p.name);
  return `${p.name} ${p.version} (${typeof p.license === 'string' ? p.license : p.license?.type})\n\n${f ? fs.readFileSync(d + '/' + f, 'utf8').trim() : readme}`;
}).join('\n\n----\n\n').replace(/&/g, '&amp;').replace(/</g, '&lt;');
let page = fs.readFileSync('page/page.html', 'utf8').replace('/*NOTICES*/', () => notices);
for (const [k, v] of Object.entries(inside)) page = page.replace(`/*${k}*/`, () => v);
fs.writeFileSync('site/index.html', page);
console.log('Made site/index.html,', Math.round(page.length / 1024), 'KB');

// Builds site/index.html: the whole tool in one page. Run `make`.
import { build } from 'esbuild';
import fs from 'node:fs';

const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', write: false, metafile: true, legalComments: 'inline' });
const used = new Set();                                    // the packages that end up in the page
for (const i of Object.keys(r.metafile.inputs)) { const m = i.match(/^.*node_modules\/((?:@[^/]+\/)?[^/]+)/); if (m) used.add(m[0]); }
const notices = [...used].sort().map((d) => {
  const p = JSON.parse(fs.readFileSync(d + '/package.json', 'utf8')), f = fs.readdirSync(d).find((n) => /^(licen[cs]e|copying)/i.test(n));
  if (!f) throw new Error('No licence text for ' + p.name);
  return `${p.name} ${p.version} (${p.license})\n\n${fs.readFileSync(d + '/' + f, 'utf8').trim()}`;
}).join('\n\n----\n\n').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const page = fs.readFileSync('page/page.html', 'utf8').replace('/*NOTICES*/', () => notices)
  .replace('/*APP*/', () => r.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'));
fs.writeFileSync('site/index.html', page);
console.log('Made site/index.html,', Math.round(page.length / 1024), 'KB, with', [...used].join(', '));

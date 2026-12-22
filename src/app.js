// The page: reads the controls, converts, draws the preview and saves the files.
import { buildCart, screen, LINES } from './core/cart.js';
import { convert, DEFAULTS } from './core/convert.js';
import { example } from './core/example.js';
import { PALETTE } from './core/palette.js';

const $ = (id) => document.getElementById(id), KEYS = Object.keys(DEFAULTS);
let photo = example(), name = 'example', pic = null, due = 0;

const HUES = ['Grey only', 'Yellow only', 'Amber only', 'Orange only', 'Red only', 'Magenta only', 'Purple only', 'Violet only', 'Blue only', 'Sky blue only', 'Teal only', 'Sea green only', 'Green only', 'Lime only', 'Olive only', 'Tan only'];
$('colours').add(new Option('All 128', 'all'));
HUES.forEach((h, i) => { const o = new Option(h, i); o.style.background = `rgb(${PALETTE[i * 8 + 5]})`; $('colours').add(o); });

const say = (text, bad) => { $('msg').textContent = text; $('msg').classList.toggle('bad', !!bad); };
const settings = () => Object.fromEntries(KEYS.map((k) => { const e = $(k); return [k, e.type === 'checkbox' ? e.checked : e.type === 'range' ? Number(e.value) : e.value]; }));

function draw() {
  due = 0;
  pic = convert(photo, settings());
  $('tv').getContext('2d').putImageData(new ImageData(screen(pic), 160, LINES), 0, 0);
  for (const e of document.querySelectorAll('input[type=range]')) { const o = e.parentElement.querySelector('output'); if (o) o.value = e.id === 'zoom' ? Number(e.value).toFixed(1) + '×' : Math.round(e.value * 100) + '%'; }
  $('note').textContent = `${name === 'example' ? 'An example. Choose a photo to see yours.' : name} 48 × ${pic.lines} pixels.`;
}
const redraw = () => { due ||= requestAnimationFrame(draw); };

async function open(file) {
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file), k = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, 0, 0, c.width, c.height);
    photo = g.getImageData(0, 0, c.width, c.height); name = file.name.replace(/\.[^.]*$/, '') || 'picture';
    $('which').textContent = file.name; $('zoom').value = 1; $('x').value = $('y').value = 0.5; say(''); redraw();
  } catch { say(`This browser could not read ${file.name} as a picture. A JPG or PNG should work.`, true); }
}

function save(blob, as) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = as; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); say(`Saved ${as}`);
}

for (const k of KEYS) $(k).addEventListener('input', redraw);
$('file').addEventListener('change', (e) => { open(e.target.files[0]); e.target.value = ''; });
addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', (e) => { e.preventDefault(); $('drop').classList.remove('over'); open(e.dataTransfer.files[0]); });
$('save').addEventListener('click', () => { draw(); save(new Blob([buildCart(pic)], { type: 'application/octet-stream' }), name + '.bin'); });
$('png').addEventListener('click', () => {
  draw();
  // 160 x 192 stretched to the shape a television gives it
  const c = document.createElement('canvas'); c.width = 1097; c.height = 768;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage($('tv'), 0, 0, c.width, c.height);
  c.toBlob((b) => save(b, name + '-atari.png'));
});
$('reset').addEventListener('click', () => { for (const k of KEYS) { const e = $(k); if (e.type === 'checkbox') e.checked = DEFAULTS[k]; else e.value = DEFAULTS[k]; } say(''); redraw(); });
draw();

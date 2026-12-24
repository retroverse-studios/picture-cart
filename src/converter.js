// Web worker that turns photos into pages, and a recording into levels of sound, so the web page stays quick while it works. It keeps
// the last photo it was sent, since most work is the same photo with one setting changed.
import { makePage } from './core/page.js';
import { record } from './core/recording.js';

let photo = null;
self.onmessage = ({ data }) => {
  if (data.wave) { postMessage({ levels: record(data.wave, data.rate, data.version) }); return; }
  if (data.photo) photo = data.photo;
  try { postMessage({ pic: makePage(photo, data.look, data.mono) }); } catch (e) { postMessage({ error: String(e?.message ?? e) }); }
};

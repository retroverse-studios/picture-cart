// Web worker that turns photos into pictures, so the page stays quick while it works. It keeps
// the last photo it was sent, since most work is the same photo with one setting changed.
import { convert } from './core/convert.js';

let photo = null;
self.onmessage = ({ data }) => {
  if (data.photo) photo = data.photo;
  try { postMessage({ pic: convert(photo, data.look) }); } catch (e) { postMessage({ error: String(e?.message ?? e) }); }
};

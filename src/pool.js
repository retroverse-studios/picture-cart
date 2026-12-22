// A few workers that convert photos, and a queue for when they are all busy.
import { makePage } from './core/page.js';

export function pool(source) {
  const most = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), workers = [], queue = []; let url;
  function add() {
    url ??= URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const w = { worker: new Worker(url), job: null, photo: null };
    w.worker.onmessage = ({ data }) => { const { yes, no } = w.job; w.job = null; if (data.error) no(new Error(data.error)); else yes(data.pic); next(); };
    w.worker.onerror = (e) => { const j = w.job; w.job = null; workers.splice(workers.indexOf(w), 1); w.worker.terminate(); j?.no(new Error(e.message || 'the converter stopped')); next(); };
    workers.push(w); return w;
  }
  function next() {
    while (queue.length) {
      const free = workers.filter((w) => !w.job), job = queue[0];
      let w = free.find((f) => f.photo === job.photo);
      if (!w && workers.length < most) { try { w = add(); } catch { if (!workers.length) { queue.shift(); try { job.yes(makePage(job.photo, job.look, job.mono)); } catch (e) { job.no(e); } continue; } } }   // no workers here: do it on the page
      w ??= free[0]; if (!w) return;
      queue.shift(); w.job = job; w.worker.postMessage({ photo: w.photo === job.photo ? null : job.photo, look: job.look, mono: job.mono }); w.photo = job.photo;
    }
  }
  return (photo, look, mono) => new Promise((yes, no) => { queue.push({ photo, look, mono, yes, no }); next(); });
}

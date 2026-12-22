// Makes site/share.png, 1200 x 630: the example photo beside what the page makes of it. It is
// what a chat or a social site shows for a link to the page.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chrome } from './chrome.mjs';

const c = await chrome(pathToFileURL(path.resolve('site/index.html')).href, { width: 1200, height: 630 });
try {
  await c.idle();
  await c.js(`(()=>{
    const from=document.getElementById('photo'),tv=document.getElementById('tv'),one=document.createElement('canvas'),two=document.createElement('canvas'),H=520,W=Math.round(H*from.width/from.height);
    for(const x of [one,two]){x.width=W;x.height=H;x.style.cssText='border-radius:16px;width:'+W+'px;height:'+H+'px;aspect-ratio:auto'}
    const a=one.getContext('2d'),b=two.getContext('2d');a.imageSmoothingQuality='high';a.drawImage(from,0,0,W,H);b.imageSmoothingEnabled=false;b.drawImage(tv,56,0,48,192,0,0,W,H);
    const words=document.createElement('div');words.innerHTML='<h1 style="font-size:92px;margin:0 0 18px">Picture<br>Cart</h1><p style="font-size:29px;line-height:1.3;margin:0">Your photos as an<br>Atari 2600 cartridge</p>';
    document.body.replaceChildren();document.body.style.cssText='background:#8fd3c8;height:630px;display:flex;align-items:center;justify-content:center;gap:34px';document.body.append(words,one,two);
  })()`);
  await c.wait(200); await c.shot('site/share.png'); console.log('wrote site/share.png');
} finally { await c.close(); }

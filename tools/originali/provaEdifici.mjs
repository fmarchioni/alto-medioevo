// Foglio per guardare i pezzi di edifici già generati, tinti come nel gioco, i nostri accanto a quelli di AoE:
//   node tools/originali/provaEdifici.mjs <foglio.png> originali,aoe "tratto-no:0,1,2,3+porta-no:0,5,10,26" [zoom] [r,g,b]
import fs from 'node:fs';
import { PNG } from 'pngjs';
const [out, serie, cose, zoom = '2', colore = '45,90,220'] = process.argv.slice(2), z = Number(zoom), C = colore.split(',').map(Number);
const R = new URL('../../', import.meta.url), leggi = (f) => fs.readFileSync(new URL(f, R)), righe = [];
for (const d of serie.split(',')) {
  const m = JSON.parse(leggi(`src/battaglia/${d === 'aoe' ? 'edifici' : 'edifici-originali'}.json`)), riga = [];
  for (const [n, k] of cose.split('+').map((c) => c.split(':'))) {
    const p = m[n];
    if (!p) continue; // il pezzo c'è solo nell'altra serie
    const a = PNG.sync.read(leggi(`public/battaglia/${d}/edificio-${n}.png`)), s = PNG.sync.read(leggi(`public/battaglia/${d}/edificio-${n}-squadra.png`));
    for (const i of k.split(',').map(Number)) {
      const px = new Uint8Array(p.cw * p.ch * 4);
      for (let y = 0; y < p.ch; y++) for (let x = 0; x < p.cw; x++) {
        const o = (y * p.cw + x) * 4, q = (y * a.width + x + i * p.cw) * 4, K = (s.data[q] / 255) * 1.12, l = (s.data[q + 1] / 255) * 1.8;
        for (let j = 0; j < 4; j++) px[o + j] = j < 3 ? Math.min(255, a.data[q + j] + Math.min(255, C[j] * l) * K) : a.data[q + 3];
      }
      riga.push({ w: p.cw, h: p.ch, px });
    }
  }
  righe.push(riga);
}
const alta = (r) => Math.max(0, ...r.map((c) => c.h)) + 6, W = Math.max(...righe.map((r) => r.reduce((s, c) => s + c.w + 6, 0))), img = new PNG({ width: Math.ceil(W * z), height: Math.ceil(righe.reduce((s, r) => s + alta(r), 0) * z) });
for (let i = 0; i < img.data.length; i += 4) img.data.set([116, 134, 74, 255], i);
let Y = 0;
for (const r of righe) {
  let X = 0;
  for (const c of r) {
    for (let y = 0; y < Math.floor(c.h * z); y++) for (let x = 0; x < Math.floor(c.w * z); x++) {
      const q = (Math.floor(y / z) * c.w + Math.floor(x / z)) * 4, t = ((Math.floor(Y * z) + y) * img.width + Math.floor(X * z) + x) * 4, a = c.px[q + 3] / 255;
      for (let j = 0; j < 3; j++) img.data[t + j] = img.data[t + j] * (1 - a) + c.px[q + j] * a;
    }
    X += c.w + 6;
  }
  Y += alta(r);
}
fs.writeFileSync(out, PNG.sync.write(img));
console.log(`${out}: ${img.width}×${img.height}`);

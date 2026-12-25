// Foglio di prova: node tools/originali/prova.ts <file.png> [zoom] [unità,unità...]
import { writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { PUNTI, UNITA, fotogramma, tinta } from './disegna.ts';
const [dest, zoom = '1', chi] = process.argv.slice(2), z = Number(zoom), U = UNITA.filter((u) => u !== 'masso' && (!chi || chi.split(',').includes(u)));
const P: [string, number, number][] = [['fermo', 0, 4], ['fermo', 0, 2], ['va', 0.25, 2], ['va', 0.6, 8], ['va', 0.8, 14], ['colpisce', 0.33, 0], ['colpisce', 0.5, 2], ['colpisce', 0.64, 6], ['muore', 0.45, 0], ['muore', 1, 2]];
const T = U.includes('trabucco'), M = T || U.includes('ariete'), C = U.some((u) => u.startsWith('cav')), w = Math.round((T ? 260 : M ? 190 : C ? 130 : 100) * z), h = Math.round((T ? 270 : M ? 150 : C ? 125 : 95) * z), img = new PNG({ width: w * P.length, height: h * U.length });
for (let i = 0; i < img.data.length; i += 4) img.data.set([104, 122, 74, 255], i);
const COLORI: [number, number, number][] = [[45, 90, 220], [205, 45, 35], [205, 155, 35], [130, 30, 90]];
U.forEach((u, r) => P.forEach(([a, t, d], c) => {
  const px = tinta(fotogramma(u, a, t, d, w, h, w / 2, h * (T ? 0.72 : 0.74), PUNTI * z), COLORI[r % 4]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, q = ((r * h + y) * img.width + c * w + x) * 4, k = px[o + 3] / 255; for (let j = 0; j < 3; j++) img.data[q + j] = img.data[q + j] * (1 - k) + px[o + j] * k; }
}));
writeFileSync(dest, PNG.sync.write(img));

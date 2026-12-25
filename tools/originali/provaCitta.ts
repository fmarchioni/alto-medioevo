// Foglio di prova della gente di città: node tools/originali/provaCitta.ts <file.png> [zoom] [nomi...] [--giro: gli 8 versi | --passi: i 6 fotogrammi]
import { writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { CITTA, omino } from './citta.ts';
const arg = process.argv.slice(2), modo = arg.find((x) => x.startsWith('--')), [dest, zoom = '1', chi] = arg.filter((x) => !x.startsWith('--')), z = Number(zoom), U = Object.keys(CITTA).filter((u) => !chi || chi.split(',').includes(u));
const P: [number, number][] = modo === '--giro' ? [4, 6, 8, 10, 12, 14, 0, 2].map((d) => [1 / 6, d]) : modo === '--passi' ? [0, 1, 2, 3, 4, 5].map((i) => [i / 6, 2]) : [[0, 4], [1 / 6, 2], [0.5, 10]];
const G = U.some((u) => CITTA[u].grande), w = Math.round((G ? 170 : 110) * z), h = Math.round((G ? 150 : 105) * z), per = modo ? 1 : 5, n = P.length * per, img = new PNG({ width: w * n, height: h * Math.ceil(U.length / per) });
for (let i = 0; i < img.data.length; i += 4) img.data.set([104, 122, 74, 255], i);
U.forEach((u, k) => P.forEach(([t, d], c) => {
  const px = omino(u, t, d, w, h, w / 2, h * 0.72, 32 * z), X = ((k % per) * P.length + c) * w, Y = Math.floor(k / per) * h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, q = ((Y + y) * img.width + X + x) * 4, a = px[o + 3] / 255; for (let j = 0; j < 3; j++) img.data[q + j] = img.data[q + j] * (1 - a) + px[o + j] * a; }
}));
writeFileSync(dest, PNG.sync.write(img));

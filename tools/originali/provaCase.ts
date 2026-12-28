// Foglio di prova degli edifici di città, sul prato del gioco: node tools/originali/provaCase.ts <file.png> [zoom] [nomi, separati da virgole]
// Lo zoom 1 è la misura del gioco (16 px di mondo per metro); i nomi sono quelli di EDIFICI in generaEdifici.ts (casa-1..9, chiesa, ...).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { EDIFICI } from './generaEdifici.ts';
import { disegna } from './render.ts';

const [dest, zoom = '2', chi, fot = '0'] = process.argv.slice(2), z = Number(zoom), nomi = chi ? chi.split(',') : Object.keys(EDIFICI);
const prato = 'public/battaglia/aoe/terreno-g_gr6.png', T = existsSync(prato) ? PNG.sync.read(readFileSync(prato)) : null;
const celle = nomi.map((n) => {
  const e = EDIFICI[n], k = (16 * z) / 36, w = Math.ceil(e.L * k), h = Math.ceil(e.A * k);
  const f = disegna(e.f(Number(fot) % e.n), w, h, e.OX * k, e.OY * k, 16 * z, e.SL ?? 30, e.luce, { orloFuori: false, ombra: e.ombra ?? 0.3, sfuma: 3 * z });
  return { w, h, px: f.px };
});
const W = celle.reduce((s, c) => s + c.w, 0), H = Math.max(...celle.map((c) => c.h)), img = new PNG({ width: W, height: H });
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4;
  if (T) { const q = (((y * 2) % T.height) * T.width + ((x * 2) % T.width)) * 4; img.data.set([T.data[q], T.data[q + 1], T.data[q + 2], 255], o); }
  else img.data.set([104, 122, 74, 255], o);
}
let X = 0;
for (const c of celle) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const o = (y * c.w + x) * 4, q = (y * W + X + x) * 4, a = c.px[o + 3] / 255; for (let j = 0; j < 3; j++) img.data[q + j] = img.data[q + j] * (1 - a) + c.px[o + j] * a; }
  X += c.w;
}
writeFileSync(dest, PNG.sync.write(img));
console.log(`${dest}: ${W}×${H}`);

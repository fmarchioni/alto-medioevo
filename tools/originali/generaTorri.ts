// Le torri e le mura "originali" (torri.ts, mura.ts): stessi pezzi, stessi fotogrammi e stesso punto a terra di quelle di AoE (tools/assalto/mura-aoe.mjs),
// a una volta e mezza i loro punti. Non legge e non tocca nessun file di Age of Empires.
//
//   node tools/originali/generaTorri.ts             -> public/battaglia/originali/edificio-*.png e src/battaglia/edifici-originali.json
//   node tools/originali/generaTorri.ts bandiera    -> solo questi pezzi, separati da virgole (i nomi sono in PEZZI)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { scriviTavolozza } from './pngTavolozza.ts';
import { disegna, verso, type Solido } from './render.ts';
import { arco, crolloPorta, crolloTratto, porta, soloGrata, tratto, varco, type Lato } from './mura.ts';
import { bandiera, caso, crolloGuardia, crolloTorre, guardia, pilastro } from './torri.ts';

const QUI = fileURLToPath(import.meta.url), RADICE = fileURLToPath(new URL('../../', import.meta.url));
const OUT = `${RADICE}public/battaglia/originali`, JSON_ = `${RADICE}src/battaglia/edifici-originali.json`;
/** punti per metro; in AoE sarebbero 24, e lì un punto vale 2/3 di punto di mondo */
const PUNTI = 36, SCALA = (64 / 96) * (24 / PUNTI);
/** la luce viene da destra, come sulle mura */
const LUCE = verso([0.3, 0.95, 0.7]);
const CROLLO = 25;
interface Foto { px: Uint8Array; sq: Uint8Array }
type Che = { n: number; L: number; A: number; OX: number; OY: number; f: (i: number) => Solido[]; polvere?: number; maschera?: boolean };
const cade = (intera: () => Solido[], giu: (t: number) => Solido[]) => (i: number) => (i ? giu(Math.min(1, i / CROLLO)) : intera());
const PEZZI: Record<string, Che> = {
  pilastro: { n: 4, L: 200, A: 320, OX: 100, OY: 255, f: pilastro },
  torre: { n: CROLLO + 2, L: 380, A: 420, OX: 190, OY: 320, f: cade(() => pilastro(0), crolloTorre), polvere: 2.6 },
  guardia: { n: CROLLO + 2, L: 440, A: 480, OX: 220, OY: 370, f: cade(guardia, crolloGuardia), polvere: 3 },
  bandiera: { n: 45, L: 120, A: 130, OX: 14, OY: 110, f: (i) => bandiera(i / 45) },
  // le mura: ogni pezzo nei due versi della cerchia
  ...Object.fromEntries((['no', 'ne'] as Lato[]).flatMap((l): [string, Che][] => {
    const P = { L: 420, A: 420, OX: 210, OY: 300 };
    return [
      [`tratto-${l}`, { n: 4, L: 200, A: 220, OX: 100, OY: 150, f: (i) => tratto(l, i) }],
      // questo in AoE non c'è: lì i tratti sprofondano
      [`crollo-${l}`, { n: CROLLO + 2, L: 340, A: 300, OX: 170, OY: 190, f: cade(() => tratto(l, 3), (t) => crolloTratto(l, t)), polvere: 1.9 }],
      [`porta-${l}`, { n: CROLLO + 2, ...P, f: cade(() => porta(l), (t) => crolloPorta(l, t)), polvere: 2.8 }],
      [`arco-${l}`, { n: 1, ...P, f: () => arco(l) }],
      [`grata-${l}`, { n: 1, ...P, f: () => soloGrata(l) }],
      [`varco-${l}`, { n: 1, ...P, f: () => varco(l), maschera: true }],
    ];
  })),
};

/** La polvere del crollo: sbuffi chiari che si allargano dal piede e svaniscono. */
function impolvera({ px, sq }: Foto, p: Che, t: number): void {
  const forza = Math.min(1, t * 5) * Math.max(0, 1 - t) ** 0.8 * 0.62;
  if (forza <= 0.01) return;
  const velo = new Float32Array(p.L * p.A);
  for (let i = 0; i < 26; i++) {
    const a = caso(i, 1) * Math.PI * 2, r = p.polvere! * (0.25 + 0.75 * t) * (0.35 + 0.65 * caso(i, 2)), cx = p.OX + r * Math.cos(a) * PUNTI, cy = p.OY + r * Math.sin(a) * PUNTI * 0.5 - (0.1 + 2.8 * caso(i, 3) * t) * PUNTI * 0.87, g = (0.55 + 0.75 * caso(i, 4)) * (0.6 + 0.8 * t) * PUNTI;
    for (let y = Math.max(0, Math.floor(cy - g)); y < Math.min(p.A, cy + g); y++) for (let x = Math.max(0, Math.floor(cx - g)); x < Math.min(p.L, cx + g); x++) {
      const d = ((x - cx) ** 2 + (y - cy) ** 2) / (g * g);
      if (d < 1) velo[y * p.L + x] = 1 - (1 - velo[y * p.L + x]) * (1 - (1 - d) ** 1.5 * 0.5 * (0.85 + 0.3 * caso(x >> 2, y >> 2, i)));
    }
  }
  // non deve toccare il bordo della cella
  velo.forEach((v, k) => {
    const a = v * forza, o = k * 4, x = k % p.L, y = Math.floor(k / p.L);
    if (a < 0.04 || x < 3 || y < 3 || x > p.L - 4 || y > p.A - 4) return;
    const b = px[o + 3] / 255, tot = a + b * (1 - a);
    [196, 182, 158].forEach((c, j) => { px[o + j] = Math.round((c * a + px[o + j] * b * (1 - a)) / tot); });
    px[o + 3] = Math.round(tot * 255);
    if (sq[o]) sq[o] = Math.round((sq[o] * b * (1 - a)) / tot);
  });
}

function atlante(nome: string): object {
  const p = PEZZI[nome], f: Foto[] = Array.from({ length: p.n }, (_, i) => {
    const x = disegna(p.f(i), p.L, p.A, p.OX, p.OY, PUNTI, 24, LUCE);
    if (p.maschera) { for (let o = 0; o < x.px.length; o += 4) { x.px.fill(255, o, o + 3); x.px[o + 3] = Math.round((x.px[o + 3] * x.sq[o]) / 255); } x.sq.fill(0); }
    if (p.polvere && i) impolvera(x, p, Math.min(1, i / CROLLO));
    return x;
  });
  let x0 = p.L, x1 = 0, y0 = p.A, y1 = 0;
  for (const { px } of f) for (let y = 0; y < p.A; y++) for (let x = 0; x < p.L; x++) if (px[(y * p.L + x) * 4 + 3] > 7) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!x0 || !y0 || x1 === p.L - 1 || y1 === p.A - 1) throw new Error(`${nome}: figura tagliata (${x0},${y0} ${x1},${y1})`);
  x0--; y0--;
  const cw = x1 - x0 + 2, ch = y1 - y0 + 2, w = cw * p.n;
  for (const [chi, coda] of [['px', ''], ['sq', '-squadra']] as const) {
    const data = new Uint8Array(w * ch * 4);
    f.forEach((x, k) => { for (let y = 0; y < ch; y++) data.set(x[chi].subarray(((y0 + y) * p.L + x0) * 4, ((y0 + y) * p.L + x0 + cw) * 4), (y * w + k * cw) * 4); });
    scriviTavolozza(`${OUT}/edificio-${nome}${coda}.png`, w, ch, data);
  }
  return { cols: p.n, cw, ch, ax: p.OX - x0, ay: p.OY - y0, scala: +SCALA.toFixed(4) };
}

const [scelta, uno] = process.argv.slice(2);
if (scelta === '--uno') console.log('MISURE ' + JSON.stringify(atlante(uno)));
else {
  mkdirSync(OUT, { recursive: true });
  const solo = scelta?.split(','), M: Record<string, object> = existsSync(JSON_) ? JSON.parse(readFileSync(JSON_, 'utf8')) : {}, fila = Object.keys(PEZZI).filter((u) => !solo || solo.includes(u));
  const operaio = async () => {
    for (let u = fila.shift(); u; u = fila.shift()) {
      const nome = u;
      M[nome] = await new Promise<object>((ok, no) => {
        const p = spawn(process.execPath, [QUI, '--uno', nome], { stdio: ['ignore', 'pipe', 'inherit'] });
        let testo = '';
        p.stdout.on('data', (d) => { testo += d; });
        p.on('close', () => { const r = testo.split('\n').find((y) => y.startsWith('MISURE ')); if (r) ok(JSON.parse(r.slice(7))); else no(new Error(`${nome}: nessun risultato`)); });
      });
      console.log(nome, JSON.stringify(M[nome]));
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, Math.max(1, cpus().length >> 1)) }, operaio));
  writeFileSync(JSON_, JSON.stringify(Object.fromEntries(Object.keys(PEZZI).filter((u) => M[u]).map((u) => [u, M[u]])), null, 1) + '\n');
  console.log(`scritto ${JSON_}`);
}

// Gli edifici di città "originali": le nove case, chiesa, cattedrale, mulino (che gira), lazzaretto, tende degli sfollati, barca e
// reliquia. Prendono il posto di quelli di Age of Empires (src/ui/citta/edifici-aoe.ts, case-aoe.ts) con le stesse funzioni nel
// gioco: stesso numero di fotogrammi e stessa durata per il mulino, stessa porta per chiesa e cattedrale. Non legge nessun file di AoE.
//
//   node tools/originali/generaEdifici.ts             -> public/sprites/edifici-originali/*.png e src/ui/citta/edifici-originali.ts
//   node tools/originali/generaEdifici.ts mulino      -> solo questi, separati da virgole (i nomi sono in EDIFICI)
//   node tools/originali/provaCase.ts foglio.png 2    -> un foglio per guardarli sul prato
//
// Bordi: niente orlo scuro dove l'edificio finisce sul prato, e un'ombra a terra sfumata e semitrasparente al posto della zolla
// dipinta (render.ts, Opzioni). I PNG sono a colori pieni: con la tavolozza da 256 l'ombra farebbe gli scalini.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { CASE } from './case.ts';
import { ALTRI } from './edifici.ts';
import { disegna, verso, type Solido, type V } from './render.ts';

const QUI = fileURLToPath(import.meta.url), RADICE = fileURLToPath(new URL('../../', import.meta.url));
const OUT = `${RADICE}public/sprites/edifici-originali`, TS = `${RADICE}src/ui/citta/edifici-originali.ts`, NOTE = `${RADICE}tools/originali/edifici-misure.json`;
/**
 * Punti per metro nel disegno, e px di mondo per punto: 16 px di mondo per metro come torri e mura (generaTorri.ts), meno MISURA,
 * perché case, chiesa e mulino stiano grandi come quelli di prima (AoE li faceva un poco in miniatura).
 */
export const PUNTI = 36, MISURA = 0.85, MONDO = (16 / PUNTI) * MISURA;
/** la luce da destra, come sulle mura e sulle torri */
export const LUCE: V = verso([0.3, 0.95, 0.7]);

export interface Edificio {
  /** fotogrammi, e colonne per riga dell'atlante */
  n: number; cols?: number;
  /** la tela e il punto a terra (il centro dell'impronta) */
  L: number; A: number; OX: number; OY: number;
  f: (i: number) => Solido[];
  /** secondi per un giro dell'animazione */
  durata?: number;
  /** la porta, in tessere dall'angolo del lotto (chiesa e cattedrale: di lì entra la gente) */
  porta?: [number, number];
  /** punti per metro della mappa delle ombre (meno per gli edifici grandi) e forza dell'ombra a terra */
  SL?: number; ombra?: number; luce?: V;
  /** è una casa: va in CASE_ORIGINALI */
  casa?: boolean;
}
export const EDIFICI: Record<string, Edificio> = {
  ...Object.fromEntries(CASE.map((f, i): [string, Edificio] => [`casa-${i + 1}`, { n: 1, L: 300, A: 280, OX: 150, OY: 190, f: () => f(), SL: 40, casa: true }])),
  ...ALTRI,
};
for (const e of Object.values(EDIFICI)) e.luce ??= LUCE;

/** PNG a colori pieni. */
function scrivi(file: string, w: number, h: number, data: Uint8Array): void {
  const p = new PNG({ width: w, height: h });
  p.data.set(data);
  writeFileSync(file, PNG.sync.write(p, { deflateLevel: 9 }));
}

interface Misura { n: number; cols: number; cw: number; ch: number; ax: number; ay: number; durata: number; porta?: [number, number]; casa?: boolean }
function atlante(nome: string): Misura {
  const e = EDIFICI[nome], cols = e.cols ?? e.n;
  const f = Array.from({ length: e.n }, (_, i) => disegna(e.f(i), e.L, e.A, e.OX, e.OY, PUNTI, e.SL ?? 30, e.luce, { orloFuori: false, ombra: e.ombra ?? 0.3, sfuma: 6 }).px);
  let x0 = e.L, x1 = 0, y0 = e.A, y1 = 0;
  for (const px of f) for (let y = 0; y < e.A; y++) for (let x = 0; x < e.L; x++) if (px[(y * e.L + x) * 4 + 3] > 3) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!x0 || !y0 || x1 === e.L - 1 || y1 === e.A - 1) throw new Error(`${nome}: figura tagliata (${x0},${y0} ${x1},${y1})`);
  x0--; y0--;
  const cw = x1 - x0 + 2, ch = y1 - y0 + 2, righe = Math.ceil(e.n / cols), w = cw * cols, data = new Uint8Array(w * ch * righe * 4);
  f.forEach((px, k) => { const r = Math.floor(k / cols), c = k % cols; for (let y = 0; y < ch; y++) data.set(px.subarray(((y0 + y) * e.L + x0) * 4, ((y0 + y) * e.L + x0 + cw) * 4), ((r * ch + y) * w + c * cw) * 4); });
  scrivi(`${OUT}/${nome}.png`, w, ch * righe, data);
  return { n: e.n, cols, cw, ch, ax: e.OX - x0, ay: e.OY - y0, durata: e.durata ?? 1, ...(e.porta ? { porta: e.porta } : {}), ...(e.casa ? { casa: true } : {}) };
}

if (process.argv[1] === QUI) {
  const [scelta, uno] = process.argv.slice(2);
  if (scelta === '--uno') console.log('MISURE ' + JSON.stringify(atlante(uno)));
  else {
    mkdirSync(OUT, { recursive: true });
    const solo = scelta?.split(','), M: Record<string, Misura> = existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {}, fila = Object.keys(EDIFICI).filter((u) => !solo || solo.includes(u));
    const operaio = async () => {
      for (let u = fila.shift(); u; u = fila.shift()) {
        const nome = u;
        M[nome] = await new Promise<Misura>((ok, no) => {
          const p = spawn(process.execPath, [QUI, '--uno', nome], { stdio: ['ignore', 'pipe', 'inherit'] });
          let testo = '';
          p.stdout.on('data', (d) => { testo += d; });
          p.on('close', () => { const r = testo.split('\n').find((y) => y.startsWith('MISURE ')); if (r) ok(JSON.parse(r.slice(7))); else no(new Error(`${nome}: nessun risultato`)); });
        });
        console.log(nome, JSON.stringify(M[nome]));
      }
    };
    await Promise.all(Array.from({ length: Number(process.env.PROCESSI) || Math.max(1, cpus().length >> 1) }, operaio));
    const nomi = Object.keys(EDIFICI).filter((u) => M[u]), chiave = (k: string) => (/^[a-z]+$/.test(k) ? k : `'${k}'`);
    writeFileSync(NOTE, JSON.stringify(Object.fromEntries(nomi.map((u) => [u, M[u]])), null, 1) + '\n');
    const edifici = nomi.filter((u) => !M[u].casa), case_ = nomi.filter((u) => M[u].casa);
    writeFileSync(TS, `// Generato da tools/originali/generaEdifici.ts: non modificare a mano.
import type { CasaAoe } from './case-aoe';
import type { EdificioAoe } from './edifici-aoe';
/** px di mondo per px dei disegni originali (16 px per metro come torri e mura, per ${MISURA}) */
export const MONDO_ORIGINALI = ${+MONDO.toFixed(4)};
/**
 * Gli edifici animati o fuori dallo strato statico, disegnati da noi (public/sprites/edifici-originali/<nome>.png): come quelli di
 * edifici-aoe.ts, con \`mondo\` al posto della scala degli omini di AoE.
 */
export const EDIFICI_ORIGINALI: Readonly<Record<string, EdificioAoe>> = {
${edifici.map((u) => { const m = M[u]; return `  ${chiave(u)}: { n: ${m.n}, cols: ${m.cols}, cw: ${m.cw}, ch: ${m.ch}, ax: ${m.ax}, ay: ${m.ay}, durata: ${m.durata}, scala: 1, mondo: MONDO_ORIGINALI${m.porta ? `, porta: [${m.porta.join(', ')}]` : ''} },`; }).join('\n')}
};
/** Le case disegnate da noi: w × h px, il punto a terra in (hx, hy); la porta sta sulla faccia davanti a destra. */
export const CASE_ORIGINALI: readonly CasaAoe[] = [
${case_.map((u) => { const m = M[u]; return `  { nome: '${u}', w: ${m.cw}, h: ${m.ch}, hx: ${m.ax}, hy: ${m.ay} },`; }).join('\n')}
];
`);
    console.log(`scritto ${TS}`);
  }
}

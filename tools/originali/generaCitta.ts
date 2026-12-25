// La versione "originale" degli omini della città: stessi nomi, 8 direzioni e 6 fotogrammi degli atlanti di AoE (tools/estrai-aoe.mjs),
// ma disegnati da questo programma (citta.ts). Non legge e non tocca nessun file di Age of Empires.
//
//   node tools/originali/generaCitta.ts                   -> public/sprites/persone48-originali/*.png e src/ui/citta/atlanti-originali.ts
//   node tools/originali/generaCitta.ts monaco,dama       -> ridisegna solo questi
//   node tools/originali/provaCitta.ts foglio.png         -> un foglio per guardarli
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CITTA, omino } from './citta.ts';
import { scriviTavolozza } from './pngTavolozza.ts';

const QUI = fileURLToPath(import.meta.url), RADICE = fileURLToPath(new URL('../../', import.meta.url));
const OUT = `${RADICE}public/sprites/persone48-originali`, TS = `${RADICE}src/ui/citta/atlanti-originali.ts`, NOTE = `${RADICE}tools/originali/citta-misure.json`;
/** Punti per metro: un uomo è alto una sessantina di punti (in AoE 39), e nel gioco si rimpicciolisce. */
const PUNTI = 36;
/** Il contadino deve essere alto quanto il villico di prima (tools/estrai-aoe.mjs, ALTEZZA_VILLICO); gli altri in proporzione. */
const ALTEZZA = 136, METRO = 'contadino';
const COLS = 6, DIREZIONI = [4, 6, 8, 10, 12, 14, 0, 2], MARGINE = 2;
interface Misura { base: number; alto: number }

function atlante(nome: string): Misura {
  const L = CITTA[nome].grande ? 300 : 220, A = CITTA[nome].grande ? 260 : 220, OX = L / 2, OY = Math.round(A * 0.64);
  const f = DIREZIONI.flatMap((d) => Array.from({ length: COLS }, (_, i) => omino(nome, i / COLS, d, L, A, OX, OY, PUNTI)));
  let mezza = 0, sopra = 0, sotto = 0;
  const alti: number[] = [];
  for (const px of f) {
    let y0 = A, y1 = 0, x0 = L, x1 = 0;
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) if (px[(y * L + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (!x0 || !y0 || x1 === L - 1 || y1 === A - 1) throw new Error(`${nome}: figura tagliata`);
    mezza = Math.max(mezza, OX - x0, x1 + 1 - OX); sopra = Math.max(sopra, OY - y0); sotto = Math.max(sotto, y1 + 1 - OY);
    alti.push(y1 - y0 + 1);
  }
  // la cella: il punto a terra al centro in orizzontale e a `base` px dal fondo
  const cw = 2 * (mezza + MARGINE), base = sotto + MARGINE, ch = sopra + MARGINE + base, w = cw * COLS, data = new Uint8Array(w * ch * 8 * 4), sx = OX - cw / 2, sy = OY - sopra - MARGINE;
  f.forEach((px, k) => { for (let y = 0; y < ch; y++) data.set(px.subarray(((sy + y) * L + sx) * 4, ((sy + y) * L + sx + cw) * 4), ((Math.floor(k / COLS) * ch + y) * w + (k % COLS) * cw) * 4); });
  scriviTavolozza(`${OUT}/${nome}.png`, w, ch * 8, data);
  return { base, alto: alti.sort((a, b) => a - b)[alti.length >> 1] };
}

const [scelta, uno] = process.argv.slice(2);
if (scelta === '--uno') console.log('MISURE ' + JSON.stringify(atlante(uno)));
else {
  mkdirSync(OUT, { recursive: true });
  const solo = scelta?.split(','), M: Record<string, Misura> = existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {}, fila = Object.keys(CITTA).filter((u) => !solo || solo.includes(u));
  const operaio = async () => {
    for (let u = fila.shift(); u; u = fila.shift()) {
      const nome = u;
      M[nome] = await new Promise<Misura>((ok, no) => {
        const p = spawn(process.execPath, [QUI, '--uno', nome], { stdio: ['ignore', 'pipe', 'inherit'] });
        let testo = '';
        p.stdout.on('data', (d) => { testo += d; });
        p.on('close', () => { const r = testo.split('\n').find((y) => y.startsWith('MISURE ')); if (r) ok(JSON.parse(r.slice(7))); else no(new Error(`${nome}: nessun risultato`)); });
      });
      console.log(nome);
    }
  };
  await Promise.all(Array.from({ length: Number(process.env.PROCESSI) || Math.max(1, cpus().length >> 1) }, operaio));
  const nomi = Object.keys(CITTA).filter((u) => M[u]), chiave = (k: string) => (/^[a-z]+$/.test(k) ? k : `'${k}'`);
  writeFileSync(NOTE, JSON.stringify(M, null, 1) + '\n');
  writeFileSync(TS, `// Generato da tools/originali/generaCitta.ts: non modificare a mano.
/** Ingrandimento al disegno, uguale per tutti: il contadino è alto quanto quello di Age of Empires. */
export const ORIGINALI_SCALA = ${(ALTEZZA / M[METRO].alto).toFixed(3)};
/**
 * Gli omini originali (public/sprites/persone48-originali/<sprite>.png). \`base\`: px fra il punto a terra e il fondo della cella;
 * \`passo\`: tessere per passo, per chi col passo del gioco scivolerebbe.
 */
export const ATLANTI_ORIGINALI: Readonly<Record<string, { base: number; passo?: number }>> = {
${nomi.map((u) => `  ${chiave(u)}: { base: ${M[u].base}${CITTA[u].passo ? `, passo: ${CITTA[u].passo}` : ''} },`).join('\n')}
};
`);
  console.log(`scritto ${TS}`);
}

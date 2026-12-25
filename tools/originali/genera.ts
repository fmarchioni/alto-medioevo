// La versione "originale" delle unità di battaglia: stessi nomi, azioni, direzioni e 30 fotogrammi degli atlanti di AoE, ma tutto
// disegnato da questo programma. Non legge e non tocca nessun file di Age of Empires.
//
//   node tools/originali/genera.ts                  -> public/battaglia/originali/*.png e src/battaglia/originali.json
//   node tools/originali/genera.ts fante,ariete     -> ridisegna solo queste unità
//
// Per ogni azione <unità>-<azione>.png, con le parti della squadra nere, e <unità>-<azione>-squadra.png, la maschera con cui il
// gioco le tinge (grafica-aoe.ts, tingi). Un atlante solo per le due parti. PROCESSI=4 per occupare meno il computer.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { UNITA, PUNTI, fotogramma, passo, scala } from './disegna.ts';
import { scriviTavolozza } from './pngTavolozza.ts';

const QUI = fileURLToPath(import.meta.url), RADICE = fileURLToPath(new URL('../../', import.meta.url));
const OUT = `${RADICE}public/battaglia/originali`, JSON_ = `${RADICE}src/battaglia/originali.json`;
const N = 30, DIREZIONI = [4, 6, 8, 10, 12, 14, 0, 2];
const AZ = ['va', 'colpisce', 'fermo', 'muore'];

function atlante(u: string, az: string) {
  const grande = u === 'trabucco', [L, A, OX, OY] = u === 'masso' ? [40, 40, 20, 20] : grande ? [460, 420, 230, 290] : u === 'ariete' ? [260, 220, 130, 140] : [230, 210, 115, 140];
  // il trabucco fermo ha un fotogramma solo, come in AoE: è grande
  const dir = u === 'masso' ? [0] : DIREZIONI, n = grande && az === 'fermo' ? 1 : N, w0 = n > 1 && az === 'muore' ? n - 1 : n;
  const f = dir.flatMap((d) => Array.from({ length: n }, (_, i) => fotogramma(u, az, i / w0, d, L, A, OX, OY, PUNTI)));
  let x0 = L, x1 = 0, y0 = A, y1 = 0;
  for (const { px } of f) for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) if (px[(y * L + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!x0 || !y0 || x1 === L - 1 || y1 === A - 1) throw new Error(`${u} ${az}: figura tagliata (${x0},${y0} ${x1},${y1})`);
  x0--; y0--;
  const cw = x1 - x0 + 2, ch = y1 - y0 + 2, w = cw * n, h = ch * dir.length;
  for (const [chi, coda] of [['px', ''], ['sq', '-squadra']] as const) {
    if (u === 'masso' && coda) continue;
    const data = new Uint8Array(w * h * 4);
    f.forEach((x, k) => { for (let y = 0; y < ch; y++) data.set(x[chi].subarray(((y0 + y) * L + x0) * 4, ((y0 + y) * L + x0 + cw) * 4), ((Math.floor(k / n) * ch + y) * w + (k % n) * cw) * 4); });
    scriviTavolozza(`${OUT}/${u === 'masso' ? u : `${u}-${az}`}${coda}.png`, w, h, data);
  }
  return { cols: n, cw, ch, ax: OX - x0, ay: OY - y0 };
}

const [scelta, uno] = process.argv.slice(2);
if (scelta === '--uno') {
  const [u, az] = uno.split('/');
  console.log('MISURE ' + JSON.stringify(atlante(u, az)));
} else {
  mkdirSync(OUT, { recursive: true });
  const solo = scelta?.split(','), M: Record<string, { scala: number; passo: number; azioni: Record<string, object> }> = existsSync(JSON_) ? JSON.parse(readFileSync(JSON_, 'utf8')) : {};
  const fila = UNITA.filter((u) => !solo || solo.includes(u)).flatMap((u) => (u === 'masso' ? ['vola'] : AZ).map((az) => [u, az])).reverse();
  for (const u of new Set(fila.map(([x]) => x))) M[u] = { scala: +scala(u).toFixed(4), passo: passo(u), azioni: {} };
  const operaio = async () => {
    for (let x = fila.shift(); x; x = fila.shift()) {
      const [u, az] = x;
      M[u].azioni[az] = await new Promise<object>((ok, no) => {
        const p = spawn(process.execPath, [QUI, '--uno', `${u}/${az}`], { stdio: ['ignore', 'pipe', 'inherit'] });
        let testo = '';
        p.stdout.on('data', (d) => { testo += d; });
        p.on('close', () => { const r = testo.split('\n').find((y) => y.startsWith('MISURE ')); if (r) ok(JSON.parse(r.slice(7))); else no(new Error(`${u} ${az}: nessun risultato`)); });
      });
      console.log(`${u} ${az}`);
    }
  };
  await Promise.all(Array.from({ length: Number(process.env.PROCESSI) || Math.max(1, cpus().length >> 1) }, operaio));
  const ordine = Object.fromEntries(UNITA.filter((u) => M[u]).map((u) => [u, { ...M[u], azioni: Object.fromEntries((u === 'masso' ? ['vola'] : AZ).filter((a) => M[u].azioni[a]).map((a) => [a, M[u].azioni[a]])) }]));
  writeFileSync(JSON_, JSON.stringify(ordine, null, 1) + '\n');
  console.log(`scritto ${JSON_}`);
}

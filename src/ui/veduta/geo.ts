/**
 * La geografia vera sotto la veduta (src/ui/veduta): rilievo, mare, fiumi e laghi dell'Italia (dati.mjs), portati nella stessa
 * isometria della città. Un chilometro vale K tessere: le città sono molto più grandi del vero, le distanze fra loro sono vere.
 *
 * - quota e ombra: dal rilievo Terrarium (circa 1,2 km per punto), con l'ombra di una luce da nord-ovest (in alto a sinistra
 *   sullo schermo), esagerata perché le montagne si vedano da lontano;
 * - tinta: mare più scuro dove è fondo, sabbia sulla riva, il verde della città in pianura, poi colline, roccia e neve;
 * - percorso: una strada che resta in terra (A* su una griglia di 1 km, la salita costa);
 * - discesa: il fiume di una città che scende fino al mare o fino a un fiume vero.
 */
import { toWorld } from '../citta/iso';

/** la profondità del mare fuori dai dati del rilievo: il suo colore è MARE_FONDO */
const FONDO = 2000;
/** tessere per chilometro */
export const K = 2.6;
/** il centro della pianta di una città, nella sua griglia */
export const C0 = 12;
/** il centro della città del signore nel mondo, e i punti del mondo per chilometro */
const ORIGINE = toWorld(C0, C0), KM = 32 * K;

export interface Pt { x: number; y: number }
export interface Geo { lat: number; lon: number }

// ---- la proiezione: dai gradi alla griglia e al mondo, attorno alla città del signore
export class Proiezione {
  private kx: number;
  constructor(readonly lat0: number, readonly lon0: number) {
    this.kx = 111.32 * Math.cos((lat0 * Math.PI) / 180);
  }
  km(g: Geo): { e: number; n: number } { return { e: (g.lon - this.lon0) * this.kx, n: (g.lat - this.lat0) * 110.57 }; }
  geoKm(e: number, n: number): Geo { return { lat: this.lat0 + n / 110.57, lon: this.lon0 + e / this.kx }; }
  /**
   * Il nord in alto e l'est a destra, come nelle carte vere, con le distanze uguali nei due sensi.
   * Il chilometro vale 32·K punti del mondo: la stessa area di una tessera isometrica (64×32 a rombo),
   * così città e borghi, disegnati nella loro griglia, restano grandi come prima rispetto alle distanze.
   */
  mondo(g: Geo): Pt { const { e, n } = this.km(g); return { x: ORIGINE.x + e * KM, y: ORIGINE.y - n * KM }; }
  geo(p: Pt): Geo { return this.geoKm((p.x - ORIGINE.x) / KM, (ORIGINE.y - p.y) / KM); }
}

// ---- il rilievo
export class Rilievo {
  private h!: Float32Array;
  private ombre!: Float32Array;
  private w = 0;
  private hh = 0;
  private meta!: { z: number; x0: number; y0: number };

  async carica(base: string): Promise<void> {
    this.meta = await (await fetch(`${base}/rilievo.json`)).json();
    // un'immagine qualunque: il png non ha profilo di colore, i valori arrivano intatti (createImageBitmap si blocca in Chrome senza finestra)
    const bmp = new Image();
    bmp.src = `${base}/rilievo.png`;
    await bmp.decode();
    const c = document.createElement('canvas');
    c.width = this.w = bmp.width;
    c.height = this.hh = bmp.height;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    this.h = new Float32Array(c.width * c.height);
    for (let i = 0; i < this.h.length; i++) this.h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
    this.ombreggia();
  }

  /** L'ombra del rilievo, nei punti del rilievo: 1 in piano, meno sui versanti in ombra, più su quelli in luce. */
  private ombreggia(): void {
    const { w, hh, h } = this, o = new Float32Array(w * hh), ESAGERA = 4;
    const az = (315 * Math.PI) / 180, alt = (38 * Math.PI) / 180, piano = Math.sin(alt);
    for (let y = 1; y < hh - 1; y++) {
      const lat = this.latDi(y), passo = (156543.03 / 2 ** this.meta.z) * Math.cos((lat * Math.PI) / 180);
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        // in mare niente ombra
        if (h[i] <= 0) { o[i] = 1; continue; }
        const dx = ((Math.max(0, h[i + 1]) - Math.max(0, h[i - 1])) / (2 * passo)) * ESAGERA, dy = ((Math.max(0, h[i - w]) - Math.max(0, h[i + w])) / (2 * passo)) * ESAGERA;
        // la normale alla superficie (dz/dest, dz/dnord) contro la luce che viene da nord-ovest
        const lun = Math.hypot(dx, dy, 1), le = Math.cos(alt) * Math.sin(az), ln = Math.cos(alt) * Math.cos(az);
        const s = (-dx * le - dy * ln + Math.sin(alt)) / lun;
        o[i] = Math.max(0, s) / piano;
      }
    }
    this.ombre = o;
  }

  private latDi(y: number): number {
    const n = Math.PI - (2 * Math.PI * (y / 256 + this.meta.y0)) / 2 ** this.meta.z;
    return (180 / Math.PI) * Math.atan(Math.sinh(n));
  }
  private punto(g: Geo): [number, number] {
    const z = 2 ** this.meta.z, r = (g.lat * Math.PI) / 180;
    return [((g.lon + 180) / 360) * z * 256 - this.meta.x0 * 256, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * z * 256 - this.meta.y0 * 256];
  }
  /** Quanto un punto sta dentro i dati del rilievo, da 0 (sul bordo o fuori) a 1 (a 60 punti, circa 70 km, dal bordo). */
  dentro(g: Geo): number {
    const [x, y] = this.punto(g), m = Math.min(x, y, this.w - x, this.hh - y);
    return Math.max(0, Math.min(1, m / 60));
  }
  private bilineare(a: Float32Array, g: Geo, fuori: number): number {
    let [x, y] = this.punto(g);
    x -= 0.5; y -= 0.5;
    if (x < 0 || y < 0 || x >= this.w - 1 || y >= this.hh - 1) return fuori;
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = y0 * this.w + x0;
    return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + this.w] * (1 - fx) + a[i + this.w + 1] * fx) * fy;
  }
  /** metri sul mare (sotto zero: il fondo del mare); fuori dai dati, mare fondo (lo stesso blu del fondo della tela) */
  quota(g: Geo): number { return this.bilineare(this.h, g, -FONDO); }
  ombra(g: Geo): number { return this.bilineare(this.ombre, g, 1); }
  terra(g: Geo): boolean { return this.quota(g) > 0.5; }
  /** quota della terra attorno a un punto, in quote da 0 a 1 (raggio in km) */
  terraAttorno(p: Proiezione, g: Geo, r: number): number {
    const c = p.km(g);
    let si = 0, tutti = 0;
    for (const f of [0, 0.5, 1]) for (let k = 0; k < (f ? 12 : 1); k++) {
      const a = (k / 12) * Math.PI * 2;
      tutti++;
      if (this.terra(p.geoKm(c.e + Math.cos(a) * r * f, c.n + Math.sin(a) * r * f))) si++;
    }
    return si / tutti;
  }
}

// ---- le tinte
type Rgb = [number, number, number];
const hex = (s: string): Rgb => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) as Rgb;
const MARE: [number, Rgb][] = [[0, hex('#4a8ea3')], [40, hex('#3f7d93')], [400, hex('#2d6079')], [2000, hex('#234b63')]];
const TERRA: [number, Rgb][] = [[0, hex('#4d6427')], [250, hex('#55692b')], [600, hex('#68693a')], [1100, hex('#786b48')], [1700, hex('#86807a')], [2300, hex('#a8a6a2')], [2700, hex('#eef1f2')]];
const SABBIA = hex('#c9b27c');
/** il colore del mare fondo, fuori dai dati: la tela della veduta si riempie con questo */
export const MARE_FONDO = '#234b63';
const FONDO_RGB = hex(MARE_FONDO);
function rampa(r: [number, Rgb][], v: number): Rgb {
  if (v <= r[0][0]) return r[0][1];
  for (let i = 1; i < r.length; i++) if (v <= r[i][0]) {
    const t = (v - r[i - 1][0]) / (r[i][0] - r[i - 1][0]), a = r[i - 1][1], b = r[i][1];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  return r[r.length - 1][1];
}
function rumore(x: number, y: number): number {
  let h = Math.imul(Math.floor(x) + 7919, 0x9e3779b1) ^ Math.imul(Math.floor(y) + 104729, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Il disegno della terra in un rettangolo di mondo, a `ss` punti per px di mondo. */
export function terreno(rl: Rilievo, p: Proiezione, r: { x0: number; y0: number; w: number; h: number }, ss: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(r.w * ss));
  c.height = Math.max(1, Math.round(r.h * ss));
  const x = c.getContext('2d')!, img = x.createImageData(c.width, c.height), d = img.data;
  for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
    const wx = r.x0 + (px + 0.5) / ss, wy = r.y0 + (py + 0.5) / ss, g = p.geo({ x: wx, y: wy }), q = rl.quota(g);
    let col: Rgb;
    if (q <= 0.5) col = rampa(MARE, -q);
    else {
      col = rampa(TERRA, q);
      // la riva bassa del mare è sabbia
      if (q < 3) { const t = 1 - q / 3; col = [col[0] + (SABBIA[0] - col[0]) * t, col[1] + (SABBIA[1] - col[1]) * t, col[2] + (SABBIA[2] - col[2]) * t]; }
      const s = Math.max(0.45, Math.min(1.4, rl.ombra(g)));
      col = [col[0] * s, col[1] * s, col[2] * s];
    }
    // verso il bordo dei dati la terra sfuma nel mare fondo: niente taglio netto sui Balcani o sulla Francia
    const dd = rl.dentro(g);
    if (dd < 1) { const f = dd * dd * (3 - 2 * dd); col = [FONDO_RGB[0] + (col[0] - FONDO_RGB[0]) * f, FONDO_RGB[1] + (col[1] - FONDO_RGB[1]) * f, FONDO_RGB[2] + (col[2] - FONDO_RGB[2]) * f]; }
    // una grana leggera, fissa sul mondo (a ogni 12 px di mondo), perché il verde non sembri dipinto a pennarello
    const n = 0.95 + rumore(wx / 12, wy / 12) * 0.1, i = (py * c.width + px) * 4;
    d[i] = col[0] * n; d[i + 1] = col[1] * n; d[i + 2] = col[2] * n; d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

// ---- la strada che resta in terra
export function percorso(rl: Rilievo, p: Proiezione, a: Geo, b: Geo): Geo[] {
  const A = p.km(a), B = p.km(b), PASSO = 1;
  const e0 = Math.min(A.e, B.e) - 40, n0 = Math.min(A.n, B.n) - 40, W = Math.ceil((Math.abs(A.e - B.e) + 80) / PASSO), H = Math.ceil((Math.abs(A.n - B.n) + 80) / PASSO);
  const cella = (e: number, n: number) => Math.max(0, Math.min(H - 1, Math.round((n - n0) / PASSO))) * W + Math.max(0, Math.min(W - 1, Math.round((e - e0) / PASSO)));
  const quota = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) quota[j * W + i] = rl.quota(p.geoKm(e0 + i * PASSO, n0 + j * PASSO));
  const s = cella(A.e, A.n), t = cella(B.e, B.n), ti = t % W, tj = Math.floor(t / W);
  const g = new Float32Array(W * H).fill(Infinity), da = new Int32Array(W * H).fill(-1), heap: [number, number][] = [];
  const spingi = (f: number, i: number) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const u = (k - 1) >> 1; if (heap[u][0] <= heap[k][0]) break; [heap[u], heap[k]] = [heap[k], heap[u]]; k = u; } };
  const togli = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  g[s] = 0;
  spingi(0, s);
  while (heap.length) {
    const [, u] = togli();
    if (u === t) break;
    const ui = u % W, uj = Math.floor(u / W);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const vi = ui + di, vj = uj + dj;
      if (vi < 0 || vj < 0 || vi >= W || vj >= H) continue;
      const v = vj * W + vi;
      // in mare non si va (tranne partenza e arrivo, che possono stare sulla riva)
      if (quota[v] <= 0.5 && v !== t) continue;
      const lungo = Math.hypot(di, dj) * PASSO, salita = Math.abs(quota[v] - quota[u]) / 1000;
      const c = g[u] + lungo * (1 + salita * 25 + Math.max(0, quota[v] - 900) / 600);
      if (c < g[v]) { g[v] = c; da[v] = u; spingi(c + Math.hypot(vi - ti, vj - tj) * PASSO, v); }
    }
  }
  if (da[t] < 0) return [a, b];
  const out: Geo[] = [];
  for (let v = t; v !== -1; v = da[v]) out.push(p.geoKm(e0 + (v % W) * PASSO, n0 + Math.floor(v / W) * PASSO));
  out.reverse();
  out[0] = a;
  out[out.length - 1] = b;
  return liscia(out, p);
}

/** Lo smusso di Chaikin, due volte: niente gradini della griglia. */
function liscia(l: Geo[], p: Proiezione): Geo[] {
  let pts = l.map(g => p.km(g));
  for (let k = 0; k < 2; k++) {
    const o = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      o.push({ e: a.e * 0.75 + b.e * 0.25, n: a.n * 0.75 + b.n * 0.25 }, { e: a.e * 0.25 + b.e * 0.75, n: a.n * 0.25 + b.n * 0.75 });
    }
    o.push(pts[pts.length - 1]);
    pts = o;
  }
  return pts.map(k => p.geoKm(k.e, k.n));
}

// ---- il fiume che scende al mare o a un fiume vero
export function discesa(rl: Rilievo, p: Proiezione, da: Geo, fiumi: Pt[][], mondo: (g: Geo) => Pt): Geo[] {
  const out: Geo[] = [da];
  let { e, n } = p.km(da), prima = { de: 0, dn: 0 };
  const vicinoAFiume = (g: Geo) => {
    const w = mondo(g);
    return fiumi.some(f => f.some(q => Math.hypot(q.x - w.x, q.y - w.y) < 60));
  };
  for (let k = 0; k < 400; k++) {
    const qui = rl.quota(p.geoKm(e, n));
    if (qui <= 0.5 || (k > 3 && vicinoAFiume(p.geoKm(e, n)))) break;
    // la direzione più in discesa, senza tornare indietro; in una conca si va dove si sale meno
    let meglio: { de: number; dn: number; q: number } | null = null;
    for (let a = 0; a < 16; a++) {
      const de = Math.cos((a / 16) * Math.PI * 2) * 0.6, dn = Math.sin((a / 16) * Math.PI * 2) * 0.6;
      if (de * prima.de + dn * prima.dn < -0.1) continue;
      const q = rl.quota(p.geoKm(e + de, n + dn)) + (de * prima.de + dn * prima.dn < 0.2 ? 0.3 : 0);
      if (!meglio || q < meglio.q) meglio = { de, dn, q };
    }
    if (!meglio) break;
    e += meglio.de;
    n += meglio.dn;
    prima = { de: meglio.de, dn: meglio.dn };
    out.push(p.geoKm(e, n));
  }
  return liscia(out, p);
}

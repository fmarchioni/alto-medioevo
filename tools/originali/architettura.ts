// I mattoni degli edifici di città: muri (pietra, intonaco, graticcio) con porte e finestre dipinte nella trama, tetti a capanna,
// a padiglione e a piramide (coppi, paglia, scandole, lastre), e la roba che sta attorno alle case (viti, orci, botti, legna).
// Coordinate del lotto: u lungo gx (A, verso destra in basso), v lungo gy (B, verso sinistra in basso), y in alto; metri, origine
// al centro dell'impronta. Delle scatole si vedono solo le facce +u (a destra), +v (a sinistra) e il sopra.
import { FERRO, palla, rgb, sfera, tubo } from './mattoni.ts';
import { croce, lungo, meno, per, piu, verso, type Materia, type Solido, type V } from './render.ts';
import { A, B, caso } from './torri.ts';

export const P = (u: number, y: number, v: number): V => [A[0] * u + B[0] * v, y, A[2] * u + B[2] * v];
const grana = (n: number, a: number, b: number) => 0.94 + 0.1 * caso(n, Math.floor(a * 18), Math.floor(b * 18));
const fra = (x: number) => x - Math.floor(x);

// ---- Muri --------------------------------------------------------------------------
export type Tessitura = 'pietra' | 'intonaco' | 'graticcio' | 'conci' | 'legno';
/** Un'apertura su una faccia: `f` la faccia (u: quella a destra, v: a sinistra), `c` il centro lungo la faccia (metri del lotto), da y0 a y1. */
export interface Buco { f: 'u' | 'v'; c: number; y0: number; y1: number; w: number; tipo?: 'finestra' | 'porta' | 'feritoia' | 'bifora' | 'nero'; arco?: boolean; imposte?: V }
export interface Muro { tipo: Tessitura; colore: string; seme: number; buchi?: Buco[]; zoccolo?: boolean; cantoni?: boolean; pietra?: string; gronda?: boolean; fasce?: boolean }
const LEGNO_PORTA = rgb('#6a4424'), BUIO = rgb('#211b16'), PENOMBRA = rgb('#4a3d32'), CORNICE = rgb('#d8ccb2'), TRAVE = rgb('#4e3420');

/** La pietra a corsi irregolari: `h` lungo il muro, `y` in alto (metri). */
function pietre(h: number, y: number, base: V, seme: number, alto = 0.24, largo = 0.46): V {
  // corsi di altezza diversa: la fuga ondeggia un poco, le pietre sono lunghe a caso e ognuna ha il suo colore
  const yy = y + 0.03 * Math.sin(h * 5.3 + seme), r = Math.floor(yy / alto), q = yy / alto - r, sp = caso(seme, r) * largo, lg = largo * (0.7 + 0.6 * caso(seme, r, 7));
  const k = (h + sp) / lg, i = Math.floor(k), p = k - i, t = caso(seme, r, i), t2 = caso(seme, r, i, 2);
  const c: V = [base[0] * (0.84 + 0.28 * t) * (1 + 0.1 * (t2 - 0.4)), base[1] * (0.84 + 0.26 * t) * (1 + 0.03 * (t2 - 0.5)), base[2] * (0.84 + 0.24 * t) * (1 - 0.1 * (t2 - 0.4))];
  const g = grana(seme + r, h, y), bordo = Math.min(q, 1 - q) * alto, lato = Math.min(p, 1 - p) * lg;
  if (bordo < 0.018 || lato < 0.018) return per(base, 0.66);
  // ogni pietra un poco bombata: chiara in alto, scura in basso e ai lati
  return per(c, g * (q > 0.78 ? 1.08 : q < 0.2 ? 0.86 : 1) * (lato < 0.04 ? 0.9 : 1));
}
/** Il colore del muro in un punto della faccia: `h` lungo, `y` da terra, `mezzo` mezza larghezza della faccia, `hc` il suo centro. */
function superficie(o: Muro, h: number, y: number, hc: number, mezzo: number, cima: number): V {
  const base = rgb(o.colore), sasso = rgb(o.pietra ?? '#a39a88');
  let c: V;
  if (o.tipo === 'pietra') c = pietre(h, y, base, o.seme);
  // a fasce: due corsi chiari e uno scuro (la pietra scura è `pietra`)
  else if (o.tipo === 'conci') c = pietre(h, y, o.fasce && Math.floor((y + 0.03 * Math.sin(h * 5.3 + o.seme)) / 0.34) % 3 === 2 ? sasso : base, o.seme, 0.34, 0.7);
  else if (o.tipo === 'legno') {
    // assi verticali
    const k = h / 0.22, i = Math.floor(k), p = k - i;
    c = per(base, (p < 0.08 ? 0.55 : 0.85 + 0.25 * caso(o.seme, i)) * (0.93 + 0.08 * Math.sin(y * 9 + i)));
  } else {
    // intonaco: grana, macchie, e dove è caduto la pietra sotto
    const m = caso(o.seme, Math.floor(h / 0.55), Math.floor(y / 0.42)), lontano = fra(h / 0.55) * 2 - 1, lontanoY = fra(y / 0.42) * 2 - 1;
    c = per(base, 0.96 + 0.05 * Math.sin(h * 3.1 + y * 2.3) * Math.sin(y * 4.7) + 0.05 * (caso(o.seme, Math.floor(h * 9), Math.floor(y * 9)) - 0.5));
    if (o.tipo === 'intonaco' && m > 0.84 && lontano * lontano + lontanoY * lontanoY < 0.55 + 0.3 * Math.sin(h * 11)) c = pietre(h, y, sasso, o.seme + 9);
    if (o.tipo === 'graticcio') {
      // il telaio di travi: montanti, correnti e saette
      const passo = 1.05, n = Math.max(1, Math.round((2 * mezzo) / passo)), lp = (2 * mezzo) / n, x = h - (hc - mezzo), j = Math.floor(x / lp), px = x - j * lp;
      const sb = 0.075, corrente = [0.06, 1.18, cima - 0.07].some((q) => Math.abs(y - q) < sb), montante = px < sb || px > lp - sb;
      const sotto = y < 1.18, d = sotto ? y / 1.18 : (y - 1.18) / (cima - 1.18), diag = (j + (sotto ? 0 : 1)) % 2 ? px / lp : 1 - px / lp;
      if (corrente || montante || (Math.abs(diag - d) * lp < sb * 1.1 && (j + Math.floor(o.seme)) % 3 !== 1)) c = per(TRAVE, 0.85 + 0.25 * caso(o.seme, j, Math.floor(y * 3)) * (0.92 + 0.08 * Math.sin(y * 21 + h * 3)));
    }
  }
  // i cantoni di pietra squadrata agli spigoli dell'intonaco
  if (o.cantoni && o.tipo === 'intonaco') {
    const r = Math.floor(y / 0.3), lato = r % 2 ? 0.42 : 0.26, d = mezzo - Math.abs(h - hc);
    if (d < lato) c = d < 0.02 || fra(y / 0.3) < 0.07 ? per(sasso, 0.6) : per(sasso, 1.05 * (0.9 + 0.15 * caso(o.seme, r, Math.sign(h - hc))));
  }
  // la terra schizzata in basso, e l'ombra sotto la gronda
  if (o.zoccolo !== false && y < 0.35) c = per(c, 0.72 + 0.28 * (y / 0.35));
  if (o.gronda !== false && cima - y < 0.4) c = per(c, 0.7 + 0.3 * ((cima - y) / 0.4));
  return c;
}
/** Il colore di un'apertura, o null se il punto è muro. */
function apertura(b: Buco, h: number, y: number): V | null {
  const dx = h - b.c, ax = Math.abs(dx), cornice = b.tipo === 'nero' ? 0 : 0.075, w = b.w + cornice;
  if (y < b.y0 - (b.tipo === 'porta' ? 0 : cornice) || ax > w + (b.imposte ? b.w : 0)) return null;
  const tetto = b.arco ? b.y1 - b.w : b.y1;
  const dentro = (r: number) => (y <= tetto ? ax < r : b.arco ? dx * dx + (y - tetto) ** 2 < r * r : false);
  if (b.imposte && ax > w && y > b.y0 && y < b.y1) {
    // gli scuri aperti ai lati, a tavole
    const q = (ax - w) / b.w;
    return per(b.imposte, (fra(q * 3) < 0.12 ? 0.6 : 0.95) * (Math.abs(y - (b.y0 + b.y1) / 2) < 0.04 ? 0.7 : 1));
  }
  if (b.y1 + cornice < y && !b.arco) return null;
  if (b.tipo === 'bifora' && dentro(b.w)) {
    // due luci con la colonnina in mezzo
    if (ax < 0.04 && y < tetto) return per(CORNICE, 0.95);
    const s = dx < 0 ? -1 : 1, cx = b.c + (s * b.w) / 2, r = b.w / 2 - 0.02, t2 = b.y1 - r;
    if (y <= t2 ? Math.abs(h - cx) < r : (h - cx) ** 2 + (y - t2) ** 2 < r * r) return per(BUIO, 1 - 0.3 * (y - b.y0) / (b.y1 - b.y0));
    return per(CORNICE, 0.9);
  }
  if (dentro(b.w)) {
    if (b.tipo === 'porta') {
      // battenti di tavole con due bande di ferro
      const banda = [0.35, 1.25].some((q) => Math.abs(y - b.y0 - q) < 0.035);
      return banda ? per(FERRO.colore, 0.55) : per(LEGNO_PORTA, (fra((h - b.c) / 0.14) < 0.12 ? 0.62 : 0.92 + 0.12 * caso(Math.floor((h - b.c) / 0.14), 3)) * (ax < 0.015 ? 0.5 : 1));
    }
    // dentro è buio, un poco meno in basso; sotto un portico (nero) la penombra lascia vedere il pavimento
    if (b.tipo === 'nero') return per(PENOMBRA, 0.75 + 0.5 * Math.max(0, 1 - (y - b.y0) / 0.5) - 0.25 * (y - b.y0) / (b.y1 - b.y0));
    return per(BUIO, 1.1 - 0.4 * (y - b.y0) / (b.y1 - b.y0));
  }
  if (cornice && dentro(w)) return per(CORNICE, 0.88 + 0.12 * caso(Math.floor(h * 6), Math.floor(y * 6)));
  return null;
}
/** Il materiale di un muro: `c` il centro e `m` le mezze misure della scatola (u, y, v), perché pietre e aperture stiano al loro posto. */
export function muro(o: Muro, c: V, m: V): Materia {
  return { colore: rgb(o.colore), trama: (x, y, z) => {
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), alto = c[1] + y * m[1], cima = c[1] + m[1];
    if (ay >= ax && ay >= az) return per(rgb(o.colore), 0.9);
    const f: 'u' | 'v' = ax >= az ? 'u' : 'v', h = f === 'u' ? c[2] + z * m[2] : c[0] + x * m[0], hc = f === 'u' ? c[2] : c[0], mezzo = f === 'u' ? m[2] : m[0];
    for (const b of o.buchi ?? []) if (b.f === f) { const a = apertura(b, h, alto); if (a) return a; }
    return superficie(o, h, alto, hc, mezzo, cima);
  } };
}
/** Una scatola di muro nel lotto: centro (u, y, v), mezze misure. */
export const blocco = (c: V, m: V, o: Muro): Solido => ({ forma: 'scatola', c: P(c[0], c[1], c[2]), X: per(A, m[0]), Y: [0, m[1], 0], Z: per(B, m[2]), k: 1, m: muro(o, c, m) });
/** Una scatola qualunque nel lotto, col materiale dato. */
export const cassa = (c: V, m: V, mat: Materia, taglio?: Solido['taglio']): Solido => ({ forma: 'scatola', c: P(c[0], c[1], c[2]), X: per(A, m[0]), Y: [0, m[1], 0], Z: per(B, m[2]), k: 1, m: mat, taglio });
/** Le pareti di una casa da terra a `alto`: un solo blocco. */
export const casa = (cu: number, cv: number, mu: number, mv: number, alto: number, o: Muro, da = 0): Solido => blocco([cu, da + (alto - da) / 2, cv], [mu, (alto - da) / 2, mv], o);

// ---- Tetti -------------------------------------------------------------------------
export type Manto = 'coppi' | 'paglia' | 'scandole' | 'lastre';
const COLORI_MANTO: Record<Manto, string> = { coppi: '#97553a', paglia: '#a8905a', scandole: '#80654a', lastre: '#8d877c' };
/** Il materiale di una falda: x lungo la gronda (mezza lunghezza `lx`), z lungo la pendenza (mezza `lz`), da -1 in cima a 1 in basso. */
export function manto(tipo: Manto, lx: number, lz: number, seme: number, colore?: string): Materia {
  const base = rgb(colore ?? COLORI_MANTO[tipo]);
  return { colore: base, trama: (x, y, z) => {
    const X = (x + 1) * lx, Z = (z + 1) * lz;
    // il bordo della falda, un poco più scuro
    const orlo = Math.min(1 - Math.abs(x), 1 - Math.abs(z)) * Math.min(lx, lz) < 0.05 ? 0.78 : 1;
    if (Math.abs(y) < 0.9) return per(base, 0.55);
    if (tipo === 'coppi') {
      // canali di coppi, a file sfalsate, ognuno del suo colore
      const k = X / 0.2, i = Math.floor(k), p = k - i, r = Math.floor(Z / 0.3 + (i % 2) * 0.5), q = fra(Z / 0.3 + (i % 2) * 0.5);
      // coppi un poco storti, ognuno del suo cotto; macchie di patina e qualche ciuffo di muschio
      const tondo = 0.8 + 0.3 * Math.sin(Math.min(1, Math.max(0, p + (caso(seme, i, r, 5) - 0.5) * 0.2)) * Math.PI), t = caso(seme, i, r);
      const patina = 0.86 + 0.16 * caso(seme, Math.floor(X / 0.8), Math.floor(Z / 0.6)), muschio = caso(seme, i, r, 9) > 0.975;
      let c: V = [base[0] * (0.82 + 0.3 * t), base[1] * (0.8 + 0.28 * t), base[2] * (0.82 + 0.26 * t)];
      if (muschio) c = [c[0] * 0.75, c[1] * 0.86, c[2] * 0.62];
      return per(c, tondo * patina * (q > 0.92 ? 0.7 : 1) * orlo);
    }
    if (tipo === 'paglia') {
      // fili lungo la pendenza, a strati
      // fili sottili di ogni colore, a ciuffi; la paglia più scura e grossa sull'orlo della gronda
      const sb = Math.sin(Z * 3.1 + X * 0.7) * 0.06, fil = caso(seme, Math.floor(X * 55 + sb * 40), Math.floor(Z * 2.5)), ciuffo = caso(seme, Math.floor(X * 6), Math.floor(Z * 1.6), 3);
      const strato = fra(Z / 0.5 + ciuffo * 0.3), basso = (1 - z) * lz < 0.12 ? 0.72 : 1;
      return per([base[0] * (0.98 + 0.06 * ciuffo), base[1] * (0.96 + 0.04 * ciuffo), base[2] * (0.88 + 0.1 * ciuffo)], (0.74 + 0.3 * fil) * (0.9 + 0.12 * ciuffo) * (strato > 0.9 ? 0.82 : 1) * basso * orlo);
    }
    if (tipo === 'scandole') {
      const r = Math.floor(Z / 0.2), q = fra(Z / 0.2), k = X / 0.24 + (r % 2) * 0.5, i = Math.floor(k);
      return per(base, (q > 0.84 || fra(k) < 0.07 ? 0.6 : 0.88 + 0.24 * caso(seme, r, i)) * orlo);
    }
    const r = Math.floor(Z / 0.3), q = fra(Z / 0.3), k = X / (0.35 + 0.15 * caso(seme, r)) + caso(seme, r, 2), i = Math.floor(k);
    return per(base, (q > 0.86 || fra(k) < 0.05 ? 0.58 : 0.82 + 0.3 * caso(seme, r, i)) * orlo);
  } };
}
/** Una lastra sottile fra la cima `a`-`b` (la retta in alto) e la gronda, spessa `sp`: il colmo e la gronda sono rette parallele. */
function lastra(colmo: V, gronda: V, X: V, sp: number, m: Materia, taglio?: Solido['taglio']): Solido {
  const Z = per(meno(gronda, colmo), 0.5), n = verso(croce(Z, X)), Y = per(n[1] < 0 ? per(n, -1) : n, sp / 2);
  return { forma: 'scatola', c: piu(per(piu(colmo, gronda), 0.5), per(Y, -1)), X, Y, Z, k: 1, m, taglio };
}
export interface Tetto { tipo: Manto; seme: number; colore?: string; sporto?: number; sp?: number }
/**
 * Tetto a capanna sopra la pianta (cu, cv, mu, mv): gronda a `gronda` m, colmo `su` m più in alto, colmo lungo u (o v con `lungoV`).
 * `timpano`: il muro dei due triangoli in testa (quello davanti, +u o +v).
 */
export function capanna(cu: number, cv: number, mu: number, mv: number, gronda: number, su: number, t: Tetto, timpano?: Muro, lungoV = false): Solido[] {
  const o = t.sporto ?? 0.28, sp = t.sp ?? 0.12, l: Solido[] = [];
  const [ml, mt] = lungoV ? [mv, mu] : [mu, mv], asse = lungoV ? B : A, tra_ = lungoV ? A : B;
  const at = (a: number, y: number, b: number): V => piu(piu(P(cu, y, cv), per(asse, a)), per(tra_, b));
  // la gronda scende oltre il muro quanto sporge, con la stessa pendenza
  const cala = (su / mt) * o, X = per(asse, ml + o), lz = Math.hypot(mt + o, su + cala) / 2;
  for (const s of [-1, 1]) l.push(lastra(at(0, gronda + su + sp * 0.6, 0), at(0, gronda - cala, s * (mt + o)), X, sp, manto(t.tipo, ml + o, lz, t.seme + s, t.colore)));
  // il colmo
  l.push(tubo(at(-ml - o, gronda + su + sp * 0.5, 0), at(ml + o, gronda + su + sp * 0.5, 0), sp * 0.9, sp * 0.9, { colore: per(rgb(t.colore ?? COLORI_MANTO[t.tipo]), t.tipo === 'paglia' ? 0.8 : 0.92) }, tra_));
  if (timpano) for (const s of [-1, 1]) {
    const c: V = lungoV ? [cu, gronda + su / 2, cv + s * (mv - 0.04)] : [cu + s * (mu - 0.04), gronda + su / 2, cv], m: V = lungoV ? [mu, su / 2, 0.04] : [0.04, su / 2, mv];
    // il triangolo: si tiene la parte sotto le due falde
    l.push({ ...blocco(c, m, timpano), taglio: lungoV ? (x, y) => (y + 1) / 2 <= 1 - Math.abs(x) : (_x, y, z) => (y + 1) / 2 <= 1 - Math.abs(z) });
  }
  return l;
}
/** Tetto a padiglione (quattro falde), o a piramide se la pianta è quadrata: colmo lungo il lato più lungo. */
export function padiglione(cu: number, cv: number, mu: number, mv: number, gronda: number, su: number, t: Tetto): Solido[] {
  const o = t.sporto ?? 0.28, sp = t.sp ?? 0.12, l: Solido[] = [], U = mu + o, W = mv + o, r = Math.abs(U - W), lungoU = U >= W;
  // ogni falda scende per `d` in orizzontale dal colmo alla gronda (falde di uguale pendenza)
  const d = Math.min(U, W), cala = (su / (d - o)) * o, cima = gronda + su + sp * 0.6, giu = gronda - cala;
  for (const n of [A, B]) for (const s of [-1, 1]) {
    // la gronda corre lungo `e`, mezza lunga `g`; il colmo è lungo `c` se corre come lei, altrimenti la falda è un triangolo spostato di `via`
    const e = n === A ? B : A, g = n === A ? W : U, comeLei = n === A ? !lungoU : lungoU, c = comeLei ? r : 0, via = comeLei ? 0 : r, rr = c / g;
    const colmo = piu(P(cu, cima, cv), per(n, s * via)), gr = piu(P(cu, giu, cv), per(n, s * (via + d))), lz = Math.hypot(d, su + cala) / 2;
    l.push(lastra(colmo, gr, per(e, g), sp, manto(t.tipo, g, lz, t.seme + s * 3 + (n === A ? 1 : 0), t.colore), (x, _y, z) => Math.abs(x) <= rr + (1 - rr) * (z + 1) / 2 + 0.01));
  }
  if (r > 0.01) { const asse = lungoU ? A : B; l.push(tubo(piu(P(cu, cima - sp * 0.1, cv), per(asse, -r)), piu(P(cu, cima - sp * 0.1, cv), per(asse, r)), sp * 0.9, sp * 0.9, { colore: per(rgb(t.colore ?? COLORI_MANTO[t.tipo]), 0.92) }, lungoU ? B : A)); }
  return l;
}
/** Una tettoia a una falda addossata alla faccia `f` (al muro `muro_`), da `a` a `b` lungo la faccia: alta `alto` al muro, `basso` a `fuori` m. */
export function tettoia(f: 'u' | 'v', muro_: number, a: number, b: number, alto: number, basso: number, fuori: number, t: Tetto): Solido {
  const at = (x: number, y: number, s: number): V => (f === 'u' ? P(muro_ + s, y, x) : P(x, y, muro_ + s)), m = (a + b) / 2, lx = Math.abs(b - a) / 2;
  return lastra(at(m, alto, 0), at(m, basso, fuori), per(f === 'u' ? B : A, lx), t.sp ?? 0.1, manto(t.tipo, lx, Math.hypot(fuori, alto - basso) / 2, t.seme, t.colore));
}
/** Il pagliaio: un cono di paglia attorno a un palo. */
export const pagliaio = (u: number, v: number, seme: number): Solido[] => [cono(u, v, 0.62, 0, 1.55, { tipo: 'paglia', seme })[0], tubo(P(u, 1.4, v), P(u, 1.85, v), 0.03, 0.03, { colore: rgb('#6b4a2a') })];
/** Tetto a cono su una pianta tonda. */
export const cono = (cu: number, cv: number, r: number, gronda: number, su: number, t: Tetto): Solido[] => {
  const base = rgb(t.colore ?? COLORI_MANTO[t.tipo]);
  return [tubo(P(cu, gronda, cv), P(cu, gronda + su, cv), r, 0.02, { colore: base, trama: (x, y, z) => {
    // coppi a raggiera, file in tondo
    const a = Math.atan2(z, x), i = Math.floor(a * 7), p = fra(a * 7), q = fra((y + 1) * 3.2 + (i % 2) * 0.5), t2 = caso(t.seme, i, Math.floor((y + 1) * 3.2));
    if (t.tipo === 'paglia') return per(base, 0.84 + 0.14 * Math.sin(a * 60) + 0.06 * t2);
    return per(base, (0.74 + 0.36 * Math.sin(p * Math.PI)) * (q > 0.88 ? 0.66 : 1) * (0.88 + 0.2 * t2));
  } }), palla(P(cu, gronda + su, cv), 0.09, { colore: per(base, 0.8) })];
};

// ---- Legno e roba attorno -----------------------------------------------------------
export const legno = (c: string, n: number): Materia => { const k = 0.85 + 0.3 * caso(n, 3); return { colore: per(rgb(c), k), trama: (x, y, z, b) => per(b, 0.9 + 0.1 * Math.sin((x + y + z) * 7 + n) + 0.05 * Math.sin(y * 23)) }; };
/** Una trave fra due punti del lotto. */
export const trave = (a: V, b: V, r: number, m: Materia): Solido => tubo(P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), r, r, m);
const FOGLIE = ['#4f6e2a', '#5f7f32', '#3f5c24', '#6f8a3a'];
/** Un ciuffo di foglie (vite, edera, cespuglio): `n` palle attorno a `c`, larghe `r`, schiacciate in `sq`. */
export function fronda(c: V, r: V, n0: number, seme: number, fiori?: string): Solido[] {
  const l: Solido[] = [], n = Math.round(n0 * 1.8);
  for (let i = 0; i < n; i++) {
    const q = (k: number) => (caso(seme, i, k) - 0.5) * 2, p: V = [c[0] + q(1) * r[0], c[1] + q(2) * r[1], c[2] + q(3) * r[2]], g = 0.065 + 0.055 * caso(seme, i, 4);
    const col = fiori && caso(seme, i, 6) < 0.16 ? fiori : FOGLIE[Math.floor(caso(seme, i, 5) * FOGLIE.length)];
    l.push(sfera(P(p[0], p[1], p[2]), [g, 0, 0], [0, g * 0.8, 0], [0, 0, g], { colore: rgb(col), trama: (x, y, z, b) => per(b, 0.85 + 0.25 * caso(seme, i, Math.floor((x + y) * 3), Math.floor(z * 3))) }));
  }
  return l;
}
/** Edera su una faccia: una macchia che sale dal piede del muro. `f` la faccia, `fuori` la coordinata del muro su quell'asse. */
export function edera(f: 'u' | 'v', fuori: number, lungo_: number, alto: number, largo: number, seme: number): Solido[] {
  const l: Solido[] = [];
  const n = Math.round(alto * largo * 48);
  for (let i = 0; i < n; i++) {
    const y = alto * Math.sqrt(caso(seme, i, 1)), w = largo * (1 - (y / alto) * 0.7) * (caso(seme, i, 2) - 0.5), g = 0.05 + 0.04 * caso(seme, i, 3), d = fuori + 0.04;
    const c = f === 'u' ? P(d, y + 0.05, lungo_ + w) : P(lungo_ + w, y + 0.05, d), col = rgb(FOGLIE[Math.floor(caso(seme, i, 4) * 4)]);
    l.push(sfera(c, per(f === 'u' ? A : B, g * 0.5), [0, g, 0], per(f === 'u' ? B : A, g), { colore: col, trama: (x, yy, z, b) => per(b, 0.82 + 0.3 * caso(seme, i, Math.floor((x + yy + z) * 2))) }));
  }
  return l;
}
const TERRACOTTA = rgb('#b0603a');
/** Un orcio di terracotta. */
export const orcio = (u: number, v: number, alto: number, seme: number): Solido[] => {
  const m: Materia = { colore: per(TERRACOTTA, 0.85 + 0.25 * caso(seme)), trama: (x, y, z, b) => per(b, Math.abs(y - 0.3) < 0.05 ? 0.7 : 0.95 + 0.08 * Math.sin(Math.atan2(z, x) * 5)) };
  return [sfera(P(u, alto * 0.45, v), [alto * 0.34, 0, 0], [0, alto * 0.45, 0], [0, 0, alto * 0.34], m), tubo(P(u, alto * 0.82, v), P(u, alto, v), alto * 0.12, alto * 0.16, m)];
};
/** Una botte in piedi. */
export const botte = (u: number, v: number, seme: number, alto = 0.75): Solido[] => {
  const doga: Materia = { colore: per(rgb('#8a5a30'), 0.9 + 0.2 * caso(seme)), trama: (x, y, z, q) => (Math.abs(Math.abs(y) - 0.7) < 0.12 ? per(FERRO.colore, 0.6) : Math.abs(y) > 0.97 ? per(q, 0.8) : per(q, fra(Math.atan2(z, x) * 2.6) < 0.12 ? 0.64 : 1)) };
  return [tubo(P(u, 0, v), P(u, alto / 2, v), 0.24, 0.29, doga), tubo(P(u, alto / 2, v), P(u, alto, v), 0.29, 0.24, doga)];
};
/** Una catasta di legna lungo u (o v). */
export function legna(u: number, v: number, lungo_: number, lungoV: boolean, seme: number): Solido[] {
  const l: Solido[] = [], d = lungoV ? B : A, c = (k: number) => (lungoV ? A : B);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) {
    const x = (i - (3 - r) / 2) * 0.2 + (caso(seme, r, i) - 0.5) * 0.03, p = piu(P(u, 0.1 + r * 0.17, v), per(c(0), x));
    l.push(tubo(piu(p, per(d, -lungo_ / 2)), piu(p, per(d, lungo_ / 2)), 0.09, 0.09, { colore: rgb('#7a5230'), trama: (_x, y, _z, b) => (Math.abs(y) > 0.97 ? rgb('#d8b47a') : per(b, 0.85 + 0.2 * caso(seme, r, i))) }, c(0)));
  }
  return l;
}
/** Un camino di pietra che esce dal tetto. */
export const camino = (u: number, v: number, da: number, a: number, seme: number): Solido[] => [
  blocco([u, (da + a) / 2, v], [0.2, (a - da) / 2, 0.2], { tipo: 'pietra', colore: '#9a8f80', seme, zoccolo: false }),
  cassa([u, a + 0.05, v], [0.26, 0.05, 0.26], { colore: rgb('#7d7468') }),
];
/** Un uscio di legno appena sporgente sulla faccia +u (a destra), centrato in v, largo 2w e alto h. */
export function uscio(f: 'u' | 'v', fuori: number, c: number, w: number, h: number, seme: number): Solido[] {
  const m = legno('#5d3c20', seme), cornice = legno('#3e2814', seme + 1), at = (a: number, y: number, s: number): V => (f === 'u' ? [fuori + s, y, c + a] : [c + a, y, fuori + s]);
  const q = (a: V, b: V) => (f === 'u' ? a : b);
  return [
    cassa(at(0, h / 2, 0.02), q([0.03, h / 2, w], [w, h / 2, 0.03]), { ...m, trama: (x, y, z, b) => per(b, fra(((f === 'u' ? z : x) + 1) * w / 0.13) < 0.12 ? 0.6 : 0.95 + 0.08 * caso(seme, Math.floor(((f === 'u' ? z : x) + 1) * w / 0.13))) }),
    cassa(at(0, h + 0.05, 0.05), q([0.06, 0.05, w + 0.08], [w + 0.08, 0.05, 0.06]), cornice),
  ];
}
/** Lungo `lungo` per il lotto: misura di una retta. */
export const distanza = (a: V, b: V) => lungo(meno(a, b));

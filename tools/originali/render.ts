// Un piccolo renderer 3D per i personaggi originali: solidi semplici (sfere, tronchi di cono, scatole)
// deformati a piacere, visti dall'alto a 30 gradi come in un gioco isometrico. Niente immagini di partenza.
// Assi: x a destra, y in alto, z verso chi guarda. Misure in metri.

export type V = [number, number, number];
export const piu = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const meno = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const per = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const croce = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lungo = (a: V) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const verso = (a: V): V => per(a, 1 / (lungo(a) || 1));
export const tra = (a: V, b: V, u: number): V => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

/**
 * Il colore della squadra: un segnaposto. Dove una trama lo restituisce (anche scurito o schiarito) il punto non si dipinge,
 * ma va nella maschera, e il gioco lo tinge del colore del feudo o della fazione (grafica-aoe.ts, tingi).
 */
export const SQUADRA: V = [1000, 1000, 1000];
/** Il colore di chi c'è ma non si dipinge: copre, fa ombra e toglie il bordo scuro dove una figura continua nella cella accanto. */
export const VUOTO: V = [-1, -1, -1];
/** la luce in più che il gioco dà alle parti della squadra (grafica-aoe.ts) */
const LUCE_SQUADRA = 1.12;

export interface Materia {
  colore: V;
  /** riflesso: 0 stoffa, 1 metallo lucido */
  lucido?: number;
  /** colore nel punto, in coordinate del solido (da -1 a 1) */
  trama?: (x: number, y: number, z: number, base: V) => V;
}
export interface Solido {
  forma: 'sfera' | 'tronco' | 'scatola';
  /** centro e semiassi (le colonne della trasformazione) */
  c: V;
  X: V;
  Y: V;
  Z: V;
  /** tronco: raggio in cima rispetto alla base */
  k: number;
  m: Materia;
  /** il solido esiste solo dove è vero (coordinate locali) */
  taglio?: (x: number, y: number, z: number) => boolean;
}

const EL = Math.PI / 6;
type Base = { R: V; U: V; F: V };
/** La macchina da presa: F va verso chi guarda. */
const VISTA: Base = { R: [1, 0, 0], U: [0, Math.cos(EL), -Math.sin(EL)], F: [0, Math.sin(EL), Math.cos(EL)] };
const LUCE = verso([-0.55, 0.95, 0.5]);
const occhioLuce = (F: V): Base => { const R = verso(croce([0, 1, 0], F)); return { F, R, U: croce(F, R) }; };

interface Pronto { s: Solido; inv: [V, V, V] }
function prepara(s: Solido): Pronto {
  const a = croce(s.Y, s.Z), det = dot(s.X, a) || 1e-9;
  return { s, inv: [per(a, 1 / det), per(croce(s.Z, s.X), 1 / det), per(croce(s.X, s.Y), 1 / det)] };
}

/** Profondità e solido visibile per ogni punto di una griglia. */
function proietta(solidi: Pronto[], b: Base, scala: number, w: number, h: number, ox: number, oy: number) {
  const prof = new Float32Array(w * h).fill(-1e9), chi = new Int16Array(w * h).fill(-1);
  solidi.forEach(({ s, inv }, n) => {
    const cx = dot(s.c, b.R), cy = dot(s.c, b.U), ct = dot(s.c, b.F), sf = s.forma === 'sfera';
    const est = (d: V) => { const q = [dot(s.X, d), dot(s.Y, d), dot(s.Z, d)].map(Math.abs), l = Math.max(1, s.k); return sf ? Math.hypot(q[0], q[1], q[2]) : s.forma === 'scatola' ? q[0] + q[1] + q[2] : Math.hypot(q[0], q[2]) * l + q[1]; };
    const ex = est(b.R), ey = est(b.U);
    const x0 = Math.max(0, Math.floor(ox + (cx - ex) * scala)), x1 = Math.min(w - 1, Math.ceil(ox + (cx + ex) * scala));
    const y0 = Math.max(0, Math.floor(oy - (cy + ey) * scala)), y1 = Math.min(h - 1, Math.ceil(oy - (cy - ey) * scala));
    const v: V = [dot(inv[0], b.F), dot(inv[1], b.F), dot(inv[2], b.F)];
    // Coordinate locali del punto e del raggio: numeri sciolti, perché questo ciclo gira milioni di volte.
    const [v0, v1, v2] = v, A0 = inv.map((i) => dot(i, b.R)), B0 = inv.map((i) => dot(i, b.U)), tg = s.taglio;
    const m = (1 + s.k) / 2, g = (s.k - 1) / 2, vv = v0 * v0 + v1 * v1 + v2 * v2, At = v0 * v0 + v2 * v2 - g * g * v1 * v1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - ox) / scala - cx, dy = (oy - y - 0.5) / scala - cy;
      const p0 = A0[0] * dx + B0[0] * dy, p1 = A0[1] * dx + B0[1] * dy, p2 = A0[2] * dx + B0[2] * dy;
      let t = -1e9;
      if (sf) {
        const B = p0 * v0 + p1 * v1 + p2 * v2, D = B * B - vv * (p0 * p0 + p1 * p1 + p2 * p2 - 1);
        if (D < 0) continue;
        const r = Math.sqrt(D), u = (-B + r) / vv;
        if (!tg || tg(p0 + v0 * u, p1 + v1 * u, p2 + v2 * u)) t = u;
        else { const w = (-B - r) / vv; if (tg(p0 + v0 * w, p1 + v1 * w, p2 + v2 * w)) t = w; }
      } else if (s.forma === 'tronco') {
        // raggio(y) = m + g*y
        const B = p0 * v0 + p2 * v2 - g * v1 * (m + g * p1), D = B * B - At * (p0 * p0 + p2 * p2 - (m + g * p1) ** 2);
        if (D >= 0) {
          const r = Math.sqrt(D);
          for (let k = -1; k < 2; k += 2) { const u = (-B - k * r) / At; if (u > t && Number.isFinite(u) && Math.abs(p1 + v1 * u) <= 1 && (!tg || tg(p0 + v0 * u, p1 + v1 * u, p2 + v2 * u))) t = u; }
        }
        for (let e = -1; e < 2; e += 2) { const u = (e - p1) / v1; if (!(u > t) || !Number.isFinite(u)) continue; const X = p0 + v0 * u, Z = p2 + v2 * u; if (X * X + Z * Z <= (m + g * e) ** 2 && (!tg || tg(X, p1 + v1 * u, Z))) t = u; }
      } else {
        let lo = -1e9, hi = 1e9;
        for (let k = 0; k < 3; k++) {
          const vk = k === 0 ? v0 : k === 1 ? v1 : v2, pk = k === 0 ? p0 : k === 1 ? p1 : p2;
          if (Math.abs(vk) < 1e-9) { if (Math.abs(pk) > 1) hi = -1e10; continue; }
          const u = (-1 - pk) / vk, z = (1 - pk) / vk;
          lo = Math.max(lo, Math.min(u, z));
          hi = Math.min(hi, Math.max(u, z));
        }
        if (hi >= lo && (!tg || tg(p0 + v0 * hi, p1 + v1 * hi, p2 + v2 * hi))) t = hi;
      }
      if (t < -1e8) continue;
      const i = y * w + x, d = t + ct;
      if (d > prof[i]) { prof[i] = d; chi[i] = n; }
    }
  });
  return { prof, chi };
}

function normale(s: Solido, x: number, y: number, z: number): V {
  if (s.forma === 'sfera') return [x, y, z];
  if (s.forma === 'tronco') { if (Math.abs(y) > 0.999) return [0, y, 0]; const g = (s.k - 1) / 2; return [x, -g * Math.hypot(x, z), z]; }
  const a = [Math.abs(x), Math.abs(y), Math.abs(z)], m = Math.max(...a);
  return a[0] === m ? [x, 0, 0] : a[1] === m ? [0, y, 0] : [0, 0, z];
}

const FINE = 3; // sovracampionamento

/**
 * Disegna i solidi: il punto (0,0,0) cade in (ox, oy). Restituisce i colori (RGBA, nere le parti della squadra) e la maschera:
 * in rosso quanta squadra c'è nel punto, in verde la sua luce (/1,8). `SL`: punti per metro delle ombre, meno per le macchine.
 * `daDove`: da che parte viene la luce (gli edifici la vogliono da destra, come le mura accanto).
 */
export interface Opzioni {
  /** scurire l'orlo dove la figura finisce sul vuoto (di suo sì; gli edifici di città no, perché sfumino nel prato) */
  orloFuori?: boolean;
  /** l'ombra portata a terra (y = 0), morbida: quanto scurisce (0-1); 0 nessuna */
  ombra?: number;
  /** quanto è sfumata l'ombra, in px */
  sfuma?: number;
}
export function disegna(solidi: Solido[], w: number, h: number, ox: number, oy: number, scala: number, SL = 60, daDove: V = LUCE, opz: Opzioni = {}): { px: Uint8Array; sq: Uint8Array } {
  const orloVuoto = opz.orloFuori === false ? 0 : 0.14;
  const OCCHIO_LUCE = occhioLuce(daDove), pronti = solidi.map(prepara), W = w * FINE, H = h * FINE, sc = scala * FINE;
  const { prof, chi } = proietta(pronti, VISTA, sc, W, H, ox * FINE, oy * FINE);
  const lw = 360, luce = proietta(pronti, OCCHIO_LUCE, SL, lw, lw, lw / 2, lw / 2 + 60);
  const somma = new Float32Array(w * h * 4), squadra = new Float32Array(w * h * 2);
  // Conti sciolti, senza vettori: questo ciclo passa per ogni punto della figura.
  const [R, U, F] = [VISTA.R, VISTA.U, VISTA.F], [LR, LU] = [OCCHIO_LUCE.R, OCCHIO_LUCE.U], [L0, L1, L2] = daDove, [m0, m1, m2] = verso(piu(daDove, F)), ombre = luce.prof;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, n = chi[i];
    if (n < 0) continue;
    const { s, inv: [i0, i1, i2] } = pronti[n], pi = prof[i];
    if (s.m.colore === VUOTO) continue;
    const ku = (x + 0.5 - ox * FINE) / sc, kv = (oy * FINE - y - 0.5) / sc;
    const P0 = R[0] * ku + U[0] * kv + F[0] * pi, P1 = R[1] * ku + U[1] * kv + F[1] * pi, P2 = R[2] * ku + U[2] * kv + F[2] * pi;
    const q0 = P0 - s.c[0], q1 = P1 - s.c[1], q2 = P2 - s.c[2];
    const a = i0[0] * q0 + i0[1] * q1 + i0[2] * q2, b = i1[0] * q0 + i1[1] * q1 + i1[2] * q2, c = i2[0] * q0 + i2[1] * q1 + i2[2] * q2;
    const nl = normale(s, a, b, c);
    let N0 = i0[0] * nl[0] + i1[0] * nl[1] + i2[0] * nl[2], N1 = i0[1] * nl[0] + i1[1] * nl[1] + i2[1] * nl[2], N2 = i0[2] * nl[0] + i1[2] * nl[1] + i2[2] * nl[2];
    const l = (N0 * F[0] + N1 * F[1] + N2 * F[2] < 0 ? -1 : 1) / (Math.sqrt(N0 * N0 + N1 * N1 + N2 * N2) || 1);
    N0 *= l; N1 *= l; N2 *= l;
    const col = s.m.trama ? s.m.trama(a, b, c, s.m.colore) : s.m.colore;
    // Ombra portata, ammorbidita su quattro punti.
    const lx = lw / 2 + (P0 * LR[0] + P1 * LR[1] + P2 * LR[2]) * SL, ly = lw / 2 + 60 - (P0 * LU[0] + P1 * LU[1] + P2 * LU[2]) * SL, ld = P0 * L0 + P1 * L1 + P2 * L2 + 0.05;
    const xa = Math.floor(lx - 0.7), xb = Math.floor(lx + 0.7), ya = Math.floor(ly - 0.7), yb = Math.floor(ly + 0.7);
    const luceIn = (X: number, Y: number) => (X < 0 || Y < 0 || X >= lw || Y >= lw || ombre[Y * lw + X] < ld ? 0.25 : 0);
    const chiaro = luceIn(xa, ya) + luceIn(xb, ya) + luceIn(xa, yb) + luceIn(xb, yb);
    const L = Math.max(0, N0 * L0 + N1 * L1 + N2 * L2) * chiaro, cielo = 0.5 + 0.5 * N1, g = s.m.lucido ?? 0;
    const riflesso = g ? Math.max(0, N0 * m0 + N1 * m1 + N2 * m2) ** (18 + g * 30) * g * (0.25 + 0.75 * chiaro) : 0;
    // I bordi delle forme scuriscono un poco: a questa misura aiutano a leggere le figure.
    const orlo = (z: number) => (z < -1e8 ? orloVuoto : z - pi > 0.07 ? 0.12 : 0);
    const bordo = 1 - orlo(x + 2 < W ? prof[i + 2] : -1e9) - orlo(x > 1 ? prof[i - 2] : -1e9) - orlo(y + 2 < H ? prof[i + 2 * W] : -1e9) - orlo(y > 1 ? prof[i - 2 * W] : -1e9);
    const o = (Math.floor(y / FINE) * w + Math.floor(x / FINE)) * 4, am = 0.55 + 0.6 * cielo, rf = 235 * riflesso;
    somma[o + 3]++;
    if (col[0] > 300) {
      const q = o / 2;
      squadra[q]++; squadra[q + 1] += (col[0] / 1000) * (0.373 * am + 0.94 * L) * bordo / LUCE_SQUADRA;
      for (let j = 0; j < 3; j++) somma[o + j] += rf;
      continue;
    }
    somma[o] += Math.min(255, col[0] * (0.34 * am + 1.02 * L) * bordo + rf);
    somma[o + 1] += Math.min(255, col[1] * (0.36 * am + 0.96 * L) * bordo + rf);
    somma[o + 2] += Math.min(255, col[2] * (0.42 * am + 0.84 * L) * bordo + rf);
  }
  const px = new Uint8Array(w * h * 4), sq = new Uint8Array(w * h * 4), pieno = FINE * FINE;
  for (let o = 0; o < px.length; o += 4) if (somma[o + 3]) {
    for (let k = 0; k < 3; k++) px[o + k] = somma[o + k] / somma[o + 3];
    px[o + 3] = Math.round((somma[o + 3] / pieno) * 255);
    const n = squadra[o / 2];
    if (n) { sq[o] = Math.round((n / somma[o + 3]) * 255); sq[o + 1] = Math.min(255, Math.round((squadra[o / 2 + 1] / n / 1.8) * 255)); sq[o + 3] = 255; }
  }
  if (opz.ombra) ombraATerra(px, sq, w, h, ox, oy, scala, luce.prof, lw, SL, OCCHIO_LUCE, daDove, opz.ombra, opz.sfuma ?? 3);
  return { px, sq };
}

/**
 * L'ombra che la figura getta sul terreno piano (y = 0): nera e semitrasparente, sfumata ai bordi, sotto la figura. Così l'edificio
 * poggia sul prato senza una zolla dipinta, e il prato del gioco si vede attraverso.
 */
function ombraATerra(px: Uint8Array, sq: Uint8Array, w: number, h: number, ox: number, oy: number, scala: number, ombre: Float32Array, lw: number, SL: number, OL: Base, L: V, forza: number, sfuma: number): void {
  const [R, U, F] = [VISTA.R, VISTA.U, VISTA.F], a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // il punto del terreno sotto il pixel: sulla retta di vista, dove y = 0
    const ku = (x + 0.5 - ox) / scala, kv = (oy - y - 0.5) / scala, t = -(U[1] * kv) / F[1];
    const P: V = [R[0] * ku + U[0] * kv + F[0] * t, 0, R[2] * ku + U[2] * kv + F[2] * t];
    const lx = Math.floor(lw / 2 + dot(P, OL.R) * SL), ly = Math.floor(lw / 2 + 60 - dot(P, OL.U) * SL);
    if (lx < 0 || ly < 0 || lx >= lw || ly >= lw) continue;
    if (ombre[ly * lw + lx] > dot(P, L) + 0.08) a[y * w + x] = 1;
  }
  // due passate di media mobile: l'orlo dell'ombra si perde nel prato
  const r = Math.max(1, Math.round(sfuma)), b = new Float32Array(w * h);
  for (let k = 0; k < 2; k++) {
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w + r; x++) { if (x + r < w) s += a[y * w + x + r]; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1]; if (x >= 0 && x < w) b[y * w + x] = s / (2 * r + 1); } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h + r; y++) { if (y + r < h) s += b[(y + r) * w + x]; if (y - r - 1 >= 0) s -= b[(y - r - 1) * w + x]; if (y >= 0 && y < h) a[y * w + x] = s / (2 * r + 1); } }
  }
  for (let i = 0; i < w * h; i++) {
    const o = i * 4, f = px[o + 3] / 255, s = a[i] * forza;
    if (s < 0.01 || f > 0.995) continue;
    // la figura sopra, l'ombra sotto
    const tot = f + s * (1 - f);
    for (let j = 0; j < 3; j++) px[o + j] = Math.round((px[o + j] * f) / tot);
    px[o + 3] = Math.round(tot * 255);
    if (sq[o]) sq[o] = Math.round((sq[o] * f) / tot);
  }
}

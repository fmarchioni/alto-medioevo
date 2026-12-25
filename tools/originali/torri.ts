// Le torri originali: la torre merlata delle mura, la torre di guardia col tetto di scandole, lo stendardo.
// Sono costruite pezzo per pezzo (conci, travi, scandole): i danni tolgono i conci, e nel crollo sono gli stessi pezzi a staccarsi,
// volare e fare mucchio. Assi: x a destra, y in alto, z verso chi guarda; metri (24 px di AoE).
import { SQUADRA, croce, lungo, meno, per, piu, tra, verso, type Materia, type Solido, type V } from './render.ts';
import { FERRO, OTTONE, PANNA, TAU, morbido, palla, rgb, sfera, tubo } from './mattoni.ts';

/** Un pezzo della torre. `modo`: come finisce nel crollo (di suo vola e resta nel mucchio). */
export interface Pezzo { s: Solido; modo?: 'sparisce' | 'foglia' }
/** caso ripetibile in [0, 1) */
export const caso = (...n: number[]): number => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };

// ---- Materiali --------------------------------------------------------------------
/** Pietra squadrata: malta scura attorno, spigolo alto chiaro, grana. `m` le mezze misure del concio, `n` il suo numero. */
export function pietra(m: V, n: number, base = '#a19a8c', feritoia = false): Materia {
  const t = caso(n, 1), k = 0.7 + 0.42 * caso(n, 2), c0 = rgb(base), c: V = [c0[0] * k * (1 + 0.05 * (t - 0.5)), c0[1] * k, c0[2] * k * (1 - 0.1 * (t - 0.5))];
  return { colore: c, trama: (x, y, z, b) => {
    const q = [Math.abs(x), Math.abs(y), Math.abs(z)], f = q[0] >= q[1] && q[0] >= q[2] ? 0 : q[1] >= q[2] ? 1 : 2, a = f === 0 ? 2 : 0, e = f === 1 ? 2 : 1;
    const da = (1 - q[a]) * m[a], de = (1 - q[e]) * m[e], d = Math.min(da, de);
    if (feritoia && f !== 1) { const u = Math.abs((a ? z : x) * m[a]), v = Math.abs(y); if (u < 0.05 && v < 0.62) return per(b, 0.12); if (u < 0.1 && v < 0.74) return per(b, 0.6); }
    const g = 0.93 + 0.14 * caso(n, Math.floor(x * m[0] * 22), Math.floor(y * m[1] * 22), Math.floor(z * m[2] * 22));
    if (d < 0.02) return per(b, 0.42);
    if (f !== 1 && y > 0 && de < 0.055) return per(b, 1.2 * g);
    if (f !== 1 && y < 0 && de < 0.05) return per(b, 0.76 * g);
    return per(b, g * (f === 1 ? 1.06 : 1));
  } };
}
/** Legno: venature lungo l'asse più lungo (`asse` 0 x, 1 y, 2 z). */
const legno = (c: string, n: number, asse = 1): Materia => { const k = 0.82 + 0.34 * caso(n, 3); return { colore: per(rgb(c), k), trama: (x, y, z, b) => { const v = asse === 0 ? y * 5 + z * 4 : asse === 1 ? x * 5 + z * 4 : x * 5 + y * 3; return per(b, 0.9 + 0.13 * Math.sin(v * 2.6 + n) + 0.06 * Math.sin(v * 7)); } }; };
const TRAVE = '#7d5630', ASSE = '#a3763f', SCANDOLA = '#a07a4a';
const BUIO: Materia = { colore: rgb('#1d1a18') }, TERRA: Materia = { colore: rgb('#6f6250'), trama: (x, _y, z, b) => per(b, 0.8 + 0.3 * caso(Math.floor(x * 14), Math.floor(z * 14))) };
export const DRAPPO = (n: number): Materia => ({ colore: SQUADRA, trama: (x, y, z, b) => per(b, 0.92 + 0.1 * Math.sin((x + z) * 7 + y * 3 + n)) });

// ---- Solidi -----------------------------------------------------------------------
/** Scatola orientata da due assi orizzontali `a`, `b` (di lunghezza 1), centro nelle loro coordinate. */
export const cubo = (a: V, b: V, c: V, m: V, mat: Materia): Solido => ({ forma: 'scatola', c: piu(piu(per(a, c[0]), [0, c[1], 0]), per(b, c[2])), X: per(a, m[0]), Y: [0, m[1], 0], Z: per(b, m[2]), k: 1, m: mat });
const R2 = Math.SQRT1_2;
/** I due versi della cerchia: A scende verso destra (il lato x, gx cresce), B verso sinistra (il lato y). */
export const A: V = [R2, 0, R2], B: V = [-R2, 0, R2];
/** Scatola tra due punti, con mezzo lato `r` */
const trave = (p: V, q: V, r: number, m: Materia): Solido => tubo(p, q, r, r, m);

// ---- La torre delle mura ------------------------------------------------------------
/** Un corso di conci in quadrato: mezza larghezza `w`, spessore `sp`, da y0 a y1; gli angoli si legano a corsi alterni. */
function corso(l: Pezzo[], w: number, sp: number, y0: number, y1: number, riga: number, largo: number, buco?: (lato: number, u0: number, u1: number) => boolean, base?: string): void {
  const h = (y1 - y0) / 2, yc = (y0 + y1) / 2;
  for (let lato = 0; lato < 4; lato++) {
    const lungoX = lato % 2 === 0, pieno = (riga + lato) % 2 === 0, mezzo = pieno ? w : w - sp, s = lato < 2 ? 1 : -1;
    const n = Math.max(2, Math.round((2 * mezzo) / largo)), tagli = [-mezzo];
    for (let i = 1; i < n; i++) tagli.push(-mezzo + (2 * mezzo * i) / n + (caso(riga, lato, i, w) - 0.5) * largo * 0.42);
    tagli.push(mezzo);
    for (let i = 0; i < n; i++) {
      const u0 = tagli[i], u1 = tagli[i + 1];
      if (buco?.(lato, u0, u1)) continue;
      const seme = riga * 97 + lato * 31 + i + w * 7, fuori = (caso(seme, 9) - 0.4) * 0.035, m: V = [(u1 - u0) / 2, h, sp / 2], v = s * (w - sp / 2 + fuori), u = (u0 + u1) / 2;
      l.push({ s: lungoX ? cubo(A, B, [u, yc, v], m, pietra(m, seme, base)) : cubo(A, B, [v, yc, u], [m[2], m[1], m[0]], pietra([m[2], m[1], m[0]], seme, base)) });
    }
  }
}
const CORPO = 3.52, LOGGIA = 5.28, CAMMINO = 5.72, MERLI = 6.68;
function torreIntera(): Pezzo[] {
  const l: Pezzo[] = [], met = (s: Solido, modo?: Pezzo['modo']) => l.push({ s, modo });
  /** la stessa cosa sulle quattro facce: u lungo la faccia, fuori dal centro v */
  const facce = (f: (metti: (u: number, y: number, v: number, m: V, mat: (m: V) => Materia) => void, lato: number) => void) => {
    for (let lato = 0; lato < 4; lato++) f((u, y, v, m, mat) => { const s = lato < 2 ? 1 : -1, g: V = lato % 2 ? [m[2], m[1], m[0]] : m; met(lato % 2 ? cubo(A, B, [s * v, y, u], g, mat(g)) : cubo(A, B, [u, y, s * v], g, mat(g))); }, lato);
  };
  corso(l, 1.4, 0.3, 0, 0.13, 1, 0.7, undefined, '#7f796e');
  // la fascia del colore della città, alla stessa altezza di quella delle mura
  corso(l, 1.28, 0.36, 0.13, 0.62, 2, 0.6);
  facce((m, lato) => { for (let i = 0; i < 4; i++) m(-1.02 + i * 0.68, 0.36, 1.32, [0.34, 0.19, 0.035], () => DRAPPO(lato * 4 + i)); });
  corso(l, 1.36, 0.3, 0.56, 0.66, 3, 0.7, undefined, '#8d877b');
  for (let r = 0; r < 8; r++) corso(l, 1.27, 0.36, 0.66 + r * 0.3575, 0.66 + (r + 1) * 0.3575, 4 + r, 0.5);
  // due lesene per faccia
  facce((m, lato) => { for (const u of [-0.52, 0.52]) for (let i = 0; i < 4; i++) m(u, 0.66 + 0.715 * (i + 0.5), 1.3, [0.09, 0.3575, 0.07], (g) => pietra(g, 500 + lato * 20 + i + u, '#958f83')); });
  // la cornice
  corso(l, 1.4, 0.45, CORPO, CORPO + 0.12, 20, 0.8, undefined, '#958f83');
  corso(l, 1.52, 0.55, CORPO + 0.12, CORPO + 0.27, 21, 0.75, undefined, '#b9b2a4');
  // la loggia: davanzale, pilastrini, archetti
  corso(l, 1.24, 0.34, 3.79, 4.12, 22, 0.5);
  facce((m, lato) => {
    for (let i = 0; i < 3; i++) for (const [u, r] of [[-1.03, 0.21], [0, 0.17], [1.03, 0.21]]) if (Math.abs(u) < 0.5 || (lato + i) % 2) m(u, 4.12 + 0.24 * (i + 0.5), 1.07, [r, 0.12, 0.17], (g) => pietra(g, 700 + lato * 30 + i * 5 + u));
    // l'archetto: un concio col mezzo tondo tagliato via
    for (const u of [-0.495, 0.495]) { m(u, 4.87, 1.07, [0.33, 0.19, 0.17], (g) => pietra(g, 760 + lato * 9 + u)); l[l.length - 1].s.taglio = (x, y, z) => ((lato % 2 ? z : x) / 0.9) ** 2 + ((y + 1) / 1.45) ** 2 > 1; }
  });
  // gli spigoli della loggia, dove le due facce si incontrano
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 3; i++) { const m: V = [0.22, 0.12, 0.22]; met(cubo(A, B, [a * 1.02, 4.12 + 0.24 * (i + 0.5), b * 1.02], m, pietra(m, 800 + i * 7 + a + b * 3))); }
  corso(l, 1.24, 0.34, 5.05, LOGGIA, 24, 0.5);
  // mensole sotto lo sporto
  facce((m, lato) => { for (let i = 0; i < 5; i++) m(-1.12 + i * 0.56, 5.18, 1.36, [0.09, 0.12, 0.13], (g) => pietra(g, 900 + lato * 7 + i, '#958f83')); });
  // parapetto e merli con la feritoia
  corso(l, 1.52, 0.3, 5.3, 5.62, 26, 0.6);
  corso(l, 1.52, 0.3, 5.62, 6.05, 27, 0.6);
  facce((m, lato) => {
    for (const u of [-0.46, 0.46]) { m(u, 6.31, 1.37, [0.21, 0.26, 0.15], (g) => pietra(g, 1000 + lato * 9 + u, '#aaa396', true)); m(u, 6.62, 1.37, [0.24, 0.06, 0.18], (g) => pietra(g, 1040 + lato * 9 + u, '#c6bfb1')); }
    for (const s of [-1, 1]) { const corto = lato % 2 ? 0.3 : 0, u = s * (1.52 - corto - 0.21); m(u, 6.31, 1.37, [0.21, 0.26, 0.15], (g) => pietra(g, 1080 + lato * 9 + s, '#aaa396', true)); m(u, 6.62, 1.37, [0.24, 0.06, 0.18], (g) => pietra(g, 1120 + lato * 9 + s, '#c6bfb1')); }
  });
  // i pavimenti: il camminamento lastricato, la loggia al buio
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const m: V = [0.305, 0.05, 0.305]; met(cubo(A, B, [-0.915 + i * 0.61, CAMMINO, -0.915 + j * 0.61], m, pietra(m, 1200 + i * 5 + j, '#b3ac9e'))); }
  met(cubo(A, B, [0, 3.86, 0], [0.9, 0.05, 0.9], BUIO), 'sparisce');
  met(cubo(A, B, [0, 4.6, 0], [0.86, 0.72, 0.86], BUIO), 'sparisce');
  met(cubo(A, B, [0, 0.2, 0], [0.92, 0.06, 0.92], TERRA), 'sparisce');
  return l;
}

/** quanto resta in piedi della torre in un punto, per i danni: un profilo frastagliato intorno ad `alto` */
function profilo(c: V, alto: number, salti: number): number {
  const a = Math.atan2(c[2], c[0]), q = Math.floor((a / TAU + 0.5) * 11);
  // più alta dietro, più bassa davanti: si vede dentro
  return alto + salti * (caso(q, alto, 5) - 0.45) - 0.28 * c[2] * salti;
}
/** La torre in piedi coi danni 0..3 (integra, un quarto, metà, tre quarti). */
export function pilastro(danno: number): Solido[] {
  const l = torreIntera();
  if (!danno) return l.map((p) => p.s);
  const alto = [99, 99, 3.0, 1.05][danno], salti = [0, 0, 1.0, 0.85][danno];
  const resti = l.filter(({ s, modo }, i) => {
    const y = s.c[1];
    if (modo) return danno < 2 || y < 0.5;
    // il merlo se ne va col suo cappello
    if (danno === 1 && y > 6.1) return caso(s.c[0], s.c[2]) > 0.3;
    if (danno === 1) return y < 0.7 || caso(i, 77) > (y > LOGGIA ? 0.07 : y > 4.1 ? 0.03 : 0.1);
    return y + lungo(s.Y) < profilo(s.c, alto, salti) && (y < 0.7 || caso(i, 78) > 0.07);
  }).map((p) => p.s);
  if (danno === 2) for (const u of [-0.55, 0.05, 0.6]) resti.push(trave(piu(per(A, u), piu([0, 2.35, 0], per(B, -1.0))), piu(per(A, u + 0.1), piu([0, 2.1 + 0.5 * caso(u), 0], per(B, 0.7 * caso(u, 2)))), 0.07, legno(TRAVE, u * 9)));
  // i conci caduti ai piedi e dentro
  const caduti = [0, 14, 26, 34][danno];
  for (let i = 0; i < caduti; i++) { const dentro = danno > 1 && i % 3, r = dentro ? 0.75 * caso(i, 1) : 1.62 + 0.35 * caso(i, 1), a = caso(i, 2) * TAU, g = 0.1 + 0.09 * caso(i, 3); resti.push(gira(cubo(A, B, [0, 0, 0], [g, g * 0.75, g], pietra([g, g * 0.75, g], 2000 + i)), i, 1, [r * Math.cos(a), g * 0.7 + (dentro ? 0.28 : 0), r * Math.sin(a)], 1)); }
  return resti;
}

// ---- La torre di guardia --------------------------------------------------------------
const GRONDA = 7.42, PUNTA = 9.1, RT = 2.12;
function guardiaIntera(): Pezzo[] {
  const l: Pezzo[] = [], met = (s: Solido, modo?: Pezzo['modo']) => l.push({ s, modo });
  const dir = (a: number): V => [Math.sin(a), 0, Math.cos(a)], lat = (a: number): V => [Math.cos(a), 0, -Math.sin(a)], P8 = Math.PI / 8, T8 = Math.tan(P8);
  const at = (a: number, r: number, y: number): V => [r * Math.sin(a), y, r * Math.cos(a)];
  for (let i = 0; i < 8; i++) {
    const a = i * 2 * P8, D = dir(a), L = lat(a), c = a + P8;
    // il fusto di pietra, un poco più largo in basso
    for (let r = 0; r < 18; r++) {
      const ap = 1.24 - 0.012 * r, mezzo = ap * T8, y = 0.165 + r * 0.33, taglio = (r % 2 ? 0.34 : -0.3) * mezzo + (caso(i, r, 4) - 0.5) * 0.16;
      for (const [u0, u1] of [[-mezzo, taglio], [taglio, mezzo]]) { const m: V = [(u1 - u0) / 2, 0.165, 0.15], n = 3000 + i * 50 + r * 2 + u0; met(cubo(L, D, [(u0 + u1) / 2, y, ap - 0.15 + (caso(n) - 0.4) * 0.04], m, pietra(m, n, '#a09c96'))); }
    }
    // i montanti agli spigoli, le mensole e la ringhiera
    for (let k = 0; k < 3; k++) met(trave(at(c, 1.36 - 0.02 * k, 1.98 * k), at(c, 1.34 - 0.02 * k, 1.98 * (k + 1)), 0.095, legno(TRAVE, i + k * 9)));
    met(trave(at(c, 1.3, 5.05), at(c, 1.93, 5.8), 0.075, legno(TRAVE, i + 40)));
    if (i % 2) met(trave(at(c, 1.0, 5.42), at(c, 1.78, 5.42), 0.1, legno(ASSE, i + 50)));
    met(trave(at(c, 1.98, 5.7), at(c, 1.98, GRONDA + 0.1), 0.08, legno(ASSE, i + 60)), undefined);
    met(palla(at(c, 1.98, 5.68), 0.1, legno(ASSE, i + 65)));
    const ap = 1.98 * Math.cos(P8), mz = ap * T8;
    for (let k = 0; k < 3; k++) { const m: V = [mz, 0.085, 0.035]; met(cubo(L, D, [0, 6.37 + k * 0.21, ap - 0.03 * (k % 2)], m, legno(ASSE, i * 5 + k, 0))); }
    for (const s of [-0.5, 0.5]) met(cubo(L, D, [s * mz, 6.06, ap + 0.03], [mz / 2, 0.18, 0.035], DRAPPO(i + s)));
    for (let k = 0; k < 4; k++) { const r = 1.86 - k * 0.24, m: V = [r * T8, 0.04, 0.12]; met(cubo(L, D, [0, 5.84, r - 0.12], m, legno(ASSE, i * 7 + k + 80, 0))); }
    // la falda di scandole: file sovrapposte, ognuna un poco sollevata in basso
    const FILE = 10, su = PUNTA - GRONDA, giu = verso([D[0] * RT * Math.cos(P8), -su, D[2] * RT * Math.cos(P8)]), n = verso(croce(giu, L)), N = n[1] < 0 ? per(n, -1) : n;
    for (let r = 0; r < FILE; r++) {
      const u = (r + 0.35) / FILE, ro = RT * Math.cos(P8) * (1 - u), mez = ro * T8 + 0.03, q = Math.max(1, Math.round((2 * mez) / 0.27)), c0 = at(a, ro, GRONDA + su * u);
      for (let j = 0; j < q; j++) {
        const s = 4000 + i * 200 + r * 17 + j, x = -mez + ((j + 0.5) * 2 * mez) / q, giuu = 0.17 + 0.05 * caso(s, 1), alza = 0.045 + 0.03 * caso(s, 2), Zz = verso(piu(giu, per(N, 0.2)));
        met({ forma: 'scatola', c: piu(piu(c0, per(L, x)), piu(per(N, alza), per(giu, (caso(s, 3) - 0.5) * 0.05))), X: per(L, (mez / q) * 0.96), Y: per(verso(croce(Zz, L)), 0.022), Z: per(Zz, giuu), k: 1, m: { ...legno(SCANDOLA, s, 2), trama: (X, _Y, Z, b) => per(b, (Math.abs(X) > 0.84 ? 0.6 : Z > 0.86 ? 1.22 : 0.98) * (0.93 + 0.12 * caso(s, Math.floor(X * 4)))) } });
      }
    }
    // i colmi sugli spigoli
    for (let k = 0; k < 4; k++) met(trave(at(c, RT * (1 - k / 4), GRONDA + (su * k) / 4 + 0.06), at(c, RT * (1 - (k + 1) / 4), GRONDA + (su * (k + 1)) / 4 + 0.08), 0.05, legno(ASSE, i * 4 + k)));
  }
  met(tubo([0, GRONDA - 0.02, 0], [0, PUNTA - 0.03, 0], RT * 0.94, 0.02, { colore: rgb('#4a3520') }), 'sparisce');
  met(tubo([0, 5.9, 0], [0, GRONDA, 0], 1.12, 1.12, BUIO), 'sparisce');
  met(tubo([0, 0, 0], [0, 5.9, 0], 1.0, 0.92, BUIO), 'sparisce');
  met(tubo([0, PUNTA - 0.05, 0], [0, PUNTA + 0.12, 0], 0.13, 0.08, legno(ASSE, 1)));
  // la porticina sotto la tettoia, a sinistra
  const ap = -Math.PI / 4, D = dir(ap), L = lat(ap);
  met(cubo(L, D, [0, 0.72, 1.22], [0.34, 0.72, 0.06], legno('#5a3b20', 3)));
  for (const s of [-1, 1]) { met(trave(piu(per(L, 0.52 * s), per(D, 2.0)), piu(piu(per(L, 0.52 * s), per(D, 1.96)), [0, 1.5, 0]), 0.075, legno(TRAVE, s + 5))); met(trave(piu(piu(per(L, 0.52 * s), per(D, 2.02)), [0, 1.5, 0]), piu(piu(per(L, 0.52 * s), per(D, 1.2)), [0, 2.02, 0]), 0.055, legno(TRAVE, s + 7))); }
  const giu = verso(piu(per(D, 0.85), [0, -0.5, 0])), N = verso(piu(per(D, 0.5), [0, 0.85, 0]));
  for (let r = 0; r < 5; r++) for (let j = 0; j < 5; j++) { const s = 6000 + r * 9 + j, Zz = verso(piu(giu, per(N, 0.2))); met({ forma: 'scatola', c: piu(piu(piu(per(D, 1.28 + r * 0.19), [0, 2.1 - r * 0.112, 0]), per(L, -0.56 + j * 0.28)), per(N, 0.03 * caso(s))), X: per(L, 0.135), Y: per(verso(croce(Zz, L)), 0.022), Z: per(Zz, 0.16), k: 1, m: { ...legno(SCANDOLA, s, 2), trama: (X, _Y, Z, b) => per(b, Math.abs(X) > 0.84 ? 0.6 : Z > 0.84 ? 1.2 : 0.96) } }); }
  // il barile, la ruota appoggiata, ciuffi d'erba
  const doghe: Materia = { colore: rgb('#a8743c'), trama: (x, y, z, b) => (Math.abs(Math.abs(y) - 0.55) < 0.13 ? per(FERRO.colore, 0.6) : per(b, Math.floor(Math.atan2(z, x) * 3.2) & 1 ? 0.84 : 1.05)) }, bar = at(-0.12, 1.78, 0);
  met(tubo(bar, piu(bar, [0, 0.34, 0]), 0.22, 0.27, doghe)); met(tubo(piu(bar, [0, 0.34, 0]), piu(bar, [0, 0.68, 0]), 0.27, 0.22, doghe));
  for (let i = 0; i < 34; i++) { const p = at(caso(i, 1) * TAU, 1.5 + 0.5 * caso(i, 2), 0), h = 0.16 + 0.2 * caso(i, 3); met(tubo(p, piu(p, [(caso(i, 4) - 0.5) * 0.25, h, (caso(i, 5) - 0.5) * 0.2]), 0.035, 0.006, { colore: per(rgb('#5f8a35'), 0.75 + 0.5 * caso(i, 6)) }), 'foglia'); }
  // l'edera che sale a destra, più rada in alto
  for (let i = 0; i < 620; i++) {
    const v = caso(i, 11) ** 1.35, y = 0.05 + 5.1 * v, largo = 0.62 * (1 - v) + 0.14, a = 0.62 + 0.22 * Math.sin(v * 7) + (caso(i, 12) + caso(i, 13) - 1) * largo, r = 1.36 + 0.13 * caso(i, 14) + 0.34 * Math.max(0, 0.16 - v) * 3 * caso(i, 15);
    const g = 0.055 + 0.055 * caso(i, 16), Dd = dir(a), Ll = lat(a), t = caso(i, 17), n = verso(piu(Dd, [caso(i, 18) - 0.5, 0.5 * caso(i, 19), caso(i, 20) - 0.5]));
    const x = verso(croce(Math.abs(n[1]) > 0.9 ? Ll : [0, 1, 0], n));
    met(sfera(at(a, r, y), per(x, g), per(croce(n, x), g * 1.25), per(n, g * 0.35), { colore: tra(rgb('#2f6a22'), rgb('#7fb53a'), t * t) }), 'foglia');
  }
  return l;
}
export const guardia = (): Solido[] => guardiaIntera().map((p) => p.s);

// ---- Il crollo ------------------------------------------------------------------------
/** Il solido girato attorno al suo centro (asse a caso, dal seme `n`) di `giri` e portato in `c`, ingrandito di `k`. */
export function gira(s: Solido, n: number, giri: number, c: V, k: number): Solido {
  const u = verso([caso(n, 31) - 0.5, caso(n, 32) - 0.5, caso(n, 33) - 0.5]), a = giri * (0.6 + 0.8 * caso(n, 34)) * TAU, co = Math.cos(a), si = Math.sin(a);
  const g = (v: V): V => { const w = croce(u, v), d = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) * (1 - co); return [(v[0] * co + w[0] * si + u[0] * d) * k, (v[1] * co + w[1] * si + u[1] * d) * k, (v[2] * co + w[2] * si + u[2] * d) * k]; };
  return { ...s, c, X: g(s.X), Y: g(s.Y), Z: g(s.Z) };
}
export interface Rovina { largo: number; alto: number; cima: number }
/**
 * La torre che si sbriciola, all'istante t (0 in piedi, 1 tutto a terra). Una scossa, poi i pezzi si staccano dall'alto in giù:
 * ognuno parte dal suo posto, vola in fuori girando, cade e si ferma nel mucchio.
 */
export function crollo(l: Pezzo[], t: number, { largo, alto, cima }: Rovina): Solido[] {
  const trema = Math.sin(t * 140) * 0.05 * Math.min(1, t * 12), cede = 0.55 * morbido(0.08, 0.62, t), fuori: Solido[] = [];
  l.forEach(({ s, modo }, n) => {
    const h = Math.min(1, s.c[1] / cima), via = 0.05 + 0.4 * (1 - h) ** 1.15 + 0.13 * caso(n, 41), dura = 0.24 + 0.17 * h + 0.07 * caso(n, 42), u = Math.min(1, (t - via) / dura);
    // chi non si è ancora staccato scende col resto che cede sotto, e trema
    const qui: V = [s.c[0] + trema * h, s.c[1] * (1 - cede * 0.5 * h), s.c[2]];
    if (u <= 0) { fuori.push({ ...s, c: qui }); return; }
    if (modo === 'sparisce') return;
    const foglia = modo === 'foglia', a = Math.atan2(s.c[2], s.c[0]) + (caso(n, 43) - 0.5) * 2.2, r = largo * (0.9 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)) * (foglia ? 0.45 + 0.5 * caso(n, 44) : caso(n, 44) ** 0.78), gonfio = Math.max(0, 1 - (r / largo) ** 1.2);
    const y1 = foglia ? 0.06 + 0.3 * alto * gonfio : 0.07 + alto * gonfio * (0.35 + 0.65 * caso(n, 45)), ex = r * Math.cos(a), ez = r * Math.sin(a);
    // i pezzi grandi si spezzano: nel mucchio ne resta un moncone
    const g = Math.max(lungo(s.X), lungo(s.Y), lungo(s.Z)), k = 1 - (1 - Math.min(0.82, 0.36 / g)) * morbido(0.25, 0.9, u);
    const inizio: V = [s.c[0], s.c[1] * (1 - cede * 0.5 * h), s.c[2]], salto = (0.35 + 1.5 * caso(n, 46)) * (0.35 + h);
    fuori.push(gira(s, n, u * (foglia ? 0.4 : 1) * (s.forma === 'scatola' ? 1 : 0.7), [inizio[0] + (ex - inizio[0]) * u ** 0.8, inizio[1] + (y1 - inizio[1]) * u * u + salto * (u - u * u) * 2, inizio[2] + (ez - inizio[2]) * u ** 0.8], k));
  });
  return fuori;
}
let mem: { t?: Pezzo[]; g?: Pezzo[] } = {};
export const crolloTorre = (t: number): Solido[] => crollo((mem.t ??= torreIntera()), t, { largo: 3.4, alto: 1.6, cima: MERLI });
export const crolloGuardia = (t: number): Solido[] => crollo((mem.g ??= guardiaIntera()), t, { largo: 4.1, alto: 1.75, cima: PUNTA });

// ---- Lo stendardo -----------------------------------------------------------------------
const BIANCO: V = [292, 288, 276];
/** Sventola: `t` da 0 a 1 è un giro intero (si ripete senza salti). Metà del colore della città, metà bianco, a coda di rondine. */
export function bandiera(t: number): Solido[] {
  const l: Solido[] = [tubo([0, 0, 0], [0, 2.35, 0], 0.045, 0.035, { colore: rgb('#6b4a2b') }), palla([0, 2.42, 0], 0.085, OTTONE)], N = 34, L = 1.95, H = 0.5, w = TAU * t;
  const p = (s: number): V => {
    const f = s ** 0.8, on = Math.sin(TAU * 1.25 * s - 5 * w) * 0.3 + Math.sin(TAU * 2.1 * s - 8 * w + 1) * 0.07, su = Math.sin(TAU * 0.9 * s - 5 * w + 0.7) * 0.17 + Math.sin(3 * w) * 0.08 * s;
    return [s * L * (0.95 + 0.03 * Math.sin(5 * w + 2)), 1.78 - 0.12 * s * s + su * f, 0.25 * s + on * f];
  };
  for (let i = 0; i < N; i++) {
    const s0 = i / N, s1 = (i + 1) / N, a = p(s0), b = p(s1), d = meno(b, a), h = H * (1 - 0.12 * s1), coda = s1;
    const taglio = (x: number, y: number) => { const s = s0 + ((x + 1) / 2) * (s1 - s0); return s < 0.72 || Math.abs(y) > (s - 0.72) / 0.28; };
    l.push({ forma: 'scatola', c: tra(a, b, 0.5), X: per(d, 0.53), Y: [0.04 * Math.sin(5 * w - 6 * coda) * coda, h, 0], Z: per(verso([-d[2], 0, d[0]]), 0.012), k: 1, m: { colore: SQUADRA, trama: (_x, y, _z, q) => (y > 0.02 ? q : y > -0.04 ? per(PANNA, 0.9) : BIANCO) }, taglio });
  }
  return l;
}

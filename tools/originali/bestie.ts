// Le bestie: cavallo e cammello. Disegno originale.
// Stesso spazio degli uomini: x avanti, y in alto, z a destra.
import { meno, per, piu, tra, type Materia, type Solido, type V } from './render.ts';
import { CUOIO, LEGNO, ORO, OTTONE, palla, pelo, piegato, rgb, sfera, tubo, type Stile } from './mattoni.ts';

// ---- Il cavallo -------------------------------------------------------------------
export interface PosaCavallo { su: number; testa: number; zoccoli: V[]; coda: number }
export function cavallo(p: PosaCavallo, st: Stile): Solido[] {
  const c = st.cavallo!, l: Solido[] = [], y = 1.06 + p.su;
  const manto: Materia = { colore: c.manto, lucido: 0.12, trama: (_x, yy, _z, b) => per(b, yy < -0.45 ? 0.82 : 1) }, crine: Materia = { colore: c.crine }, zoccolo: Materia = { colore: rgb('#2e241c') };
  const tronco = (a: V, r: V, m = manto) => sfera(a, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], m);
  l.push(tronco([0, y, 0], [0.62, 0.29, 0.25]), tronco([-0.46, y + 0.05, 0], [0.31, 0.3, 0.27]), tronco([0.46, y + 0.02, 0], [0.27, 0.31, 0.235]));
  // Collo, testa, criniera.
  const base: V = [0.5, y + 0.12, 0], nuca: V = [0.92 - p.testa * 0.05, y + 0.58 + p.testa * 0.08, 0], muso: V = [1.27, y + 0.33 + p.testa * 0.1, 0];
  const lato: V = [1, -0.6, 0];
  l.push(tubo(base, nuca, 0.215, 0.115, manto, lato, 1.05), tubo(piu(base, [-0.05, 0.02, 0]), tra(base, nuca, 0.6), 0.23, 0.155, manto, lato, 1));
  l.push(tubo(nuca, muso, 0.115, 0.066, { ...manto, trama: (x, yy, z, b) => (c.balza && x > 0.35 && Math.abs(z) < 0.45 ? rgb('#ece4d6') : yy > 0.75 ? per(b, 0.62) : b) }, [0.4, 1, 0], 1.15), palla(nuca, 0.118, manto), palla(muso, 0.068, { colore: per(c.manto, 0.6) }));
  for (const s of [1, -1]) l.push(tubo(piu(nuca, [0, 0.07, 0.055 * s]), piu(nuca, [0.02, 0.2, 0.075 * s]), 0.034, 0.006, manto), palla(piu(tra(nuca, muso, 0.3), [0.02, 0.05, 0.09 * s]), 0.02, { colore: rgb('#140e0a') }));
  for (let i = 0; i <= 6; i++) { const q = tra(piu(base, [-0.14, 0.18, 0]), piu(nuca, [-0.05, 0.09, 0]), i / 6); l.push(sfera(q, [0.07, 0, 0], [0, 0.095, 0], [0, 0, 0.04], crine)); }
  // Briglie.
  const br = tra(nuca, muso, 0.68);
  l.push(tubo(tra(nuca, muso, 0.64), tra(nuca, muso, 0.72), 0.092, 0.089, CUOIO, [0.4, 1, 0], 1.15));
  for (const s of [1, -1]) l.push(tubo(piu(br, [0, 0, 0.085 * s]), [0.26, y + 0.42, 0.07 * s], 0.011, 0.011, CUOIO));
  // Coda.
  const c0: V = [-0.74, y + 0.18, 0], c1: V = [-0.93, y - 0.02, 0.05 * p.coda], c2: V = [-0.95, y - 0.5, 0.14 * p.coda];
  l.push(tubo(c0, c1, 0.05, 0.075, crine), palla(c1, 0.075, crine), tubo(c1, c2, 0.075, 0.02, crine));
  // Zampe: davanti il ginocchio va avanti, dietro il garretto va indietro.
  p.zoccoli.forEach((z, i) => {
    const dav = i < 2, s = i % 2 ? -1 : 1, spalla: V = [dav ? 0.42 : -0.5, y - 0.1, 0.13 * s], nodo: V = [z[0] - 0.03, z[1] + 0.12, z[2]];
    const [g, f] = piegato(spalla, nodo, dav ? 0.42 : 0.45, dav ? 0.42 : 0.44, dav ? [1, 0, 0] : [-1, 0, 0]);
    const calza: Materia = c.balza ? { colore: rgb('#e4dccd') } : manto;
    l.push(tubo(spalla, g, dav ? 0.105 : 0.135, 0.055, manto), palla(g, 0.056, manto), tubo(g, f, 0.05, 0.036, manto), tubo(tra(g, f, 0.62), f, 0.043, 0.042, calza), palla(f, 0.044, calza), tubo(piu(f, [0.045, -0.115, 0]), f, 0.062, 0.042, zoccolo));
  });
  if (c.barda) {
    // Cavallo corazzato: scaglie su corpo e collo, frontale di metallo.
    l.push(sfera([0, y + 0.0, 0], [0.8, 0, 0], [0, 0.43, 0], [0, 0, 0.35], { ...c.barda, trama: (x, yy, z, b) => (yy < -0.5 ? st.colore : c.barda!.trama!(z, yy * 1.6, x * 2, b)) }, (_x, yy) => yy > -0.62));
    l.push(tubo(piu(base, [0.02, -0.03, 0]), tra(base, nuca, 0.93), 0.262, 0.15, c.barda, lato, 1.05));
    l.push(sfera(piu(tra(nuca, muso, 0.42), [0.035, 0.055, 0]), per(meno(muso, nuca), 0.4), [0.05, 0.08, 0], [0, 0, 0.085], OTTONE, (_x, yy) => yy > 0), palla(piu(nuca, [0.06, 0.17, 0]), 0.055, { colore: st.colore }));
  }
  // Gualdrappa e sella a corni.
  const panno: Materia = { colore: st.colore, trama: (x, yy, _z, b) => (yy < -0.12 || Math.abs(x) > 0.86 ? ORO : b) };
  if (c.nudo) { l.push(sfera([0, y + 0.08, 0], [0.3, 0, 0], [0, 0.26, 0], [0, 0, 0.26], pelo(per(st.colore, 0.8)), (_x, yy) => yy > 0.1)); return l; }
  l.push(sfera([-0.02, y + 0.02, 0], [0.36, 0, 0], [0, c.barda ? 0.44 : 0.33, 0], [0, 0, c.barda ? 0.37 : 0.3], panno, (_x, yy) => yy > -0.3));
  if (c.tiro) return l;
  l.push(tronco([0, y + 0.29, 0], [0.23, 0.07, 0.16], CUOIO));
  for (const x of [0.2, -0.2]) l.push(tubo([x, y + 0.28, 0], [x * 1.15, y + 0.42, 0], 0.06, 0.035, CUOIO, [0, 0, 1], 1.6));
  return l;
}
/** Sposta (e rimpicciolisce) un gruppo di solidi. */
export const sposta = (l: Solido[], v: V, k = 1): Solido[] => l.map((o) => ({ ...o, c: piu(per(o.c, k), v), X: per(o.X, k), Y: per(o.Y, k), Z: per(o.Z, k) }));
const drappo = (st: Stile): Materia => ({ colore: st.colore, trama: (x, y, z, b) => (y < -0.02 || Math.abs(x) > 0.88 ? ORO : y < 0.16 && Math.sin(x * 22) > 0.3 ? per(b, 0.6) : per(b, 0.92 + 0.12 * Math.cos(z * 9))) });

// ---- Il cammello ------------------------------------------------------------------
export function cammello(p: PosaCavallo, st: Stile): Solido[] {
  const l: Solido[] = [], y = 1.5 + p.su, manto = pelo(rgb('#c39a62')), scuro = pelo(rgb('#8e683a'));
  const ovo = (a: V, r: V, m: Materia = manto) => sfera(a, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], m);
  l.push(ovo([0, y, 0], [0.62, 0.3, 0.26]), ovo([-0.44, y + 0.02, 0], [0.28, 0.29, 0.25]), ovo([0.44, y - 0.03, 0], [0.27, 0.32, 0.24]), ovo([-0.02, y + 0.26, 0], [0.32, 0.3, 0.19], scuro));
  // Collo a esse, testa piccola e labbro sporgente.
  const a: V = [0.55, y - 0.02, 0], b: V = [0.86, y + 0.02, 0], c: V = [1.02 - p.testa * 0.04, y + 0.36, 0], d: V = [1.06 - p.testa * 0.06, y + 0.7 + p.testa * 0.07, 0], m: V = [1.38 - p.testa * 0.04, y + 0.6 + p.testa * 0.08, 0];
  l.push(tubo(a, b, 0.2, 0.13, scuro), palla(b, 0.13, scuro), tubo(b, c, 0.13, 0.1, scuro), palla(c, 0.1, manto), tubo(c, d, 0.1, 0.085, manto), palla(d, 0.1, manto), tubo(d, m, 0.1, 0.062, manto, [0, 1, 0], 1.1), palla(m, 0.064, manto), palla(piu(m, [0.03, -0.045, 0]), 0.045, scuro));
  for (const s of [1, -1]) l.push(tubo(piu(d, [-0.04, 0.07, 0.06 * s]), piu(d, [-0.07, 0.15, 0.09 * s]), 0.028, 0.008, manto), palla(piu(tra(d, m, 0.3), [0.02, 0.06, 0.08 * s]), 0.02, { colore: rgb('#140e0a') }), tubo(piu(tra(d, m, 0.7), [0, 0, 0.075 * s]), [0.3, y + 0.62, 0.08 * s], 0.011, 0.011, { colore: st.colore }));
  l.push(tubo(tra(d, m, 0.62), tra(d, m, 0.74), 0.092, 0.088, { colore: st.colore }, [0, 1, 0], 1.1));
  l.push(tubo([-0.7, y + 0.1, 0], [-0.82, y - 0.4, 0.08 * p.coda], 0.035, 0.03, manto), palla([-0.82, y - 0.45, 0.08 * p.coda], 0.05, scuro));
  p.zoccoli.forEach((z, i) => {
    const dav = i < 2, s = i % 2 ? -1 : 1, anca: V = [dav ? 0.42 : -0.46, y - 0.1, 0.13 * s], nodo: V = [z[0] - 0.02, z[1] + 0.08, z[2]];
    const [g, f] = piegato(anca, nodo, 0.68, 0.66, dav ? [1, 0, 0] : [-1, 0, 0]);
    l.push(tubo(anca, g, dav ? 0.095 : 0.13, 0.055, manto), palla(g, 0.062, scuro), tubo(g, f, 0.05, 0.036, manto), sfera(piu(f, [0.035, -0.035, 0]), [0.095, 0, 0], [0, 0.05, 0], [0, 0, 0.07], scuro));
  });
  // Coperta a frange e sella sopra la gobba.
  l.push(sfera([-0.02, y + 0.1, 0], [0.4, 0, 0], [0, 0.47, 0], [0, 0, 0.32], drappo(st), (_x, yy) => yy > -0.2));
  l.push(sfera([-0.02, y + 0.54, 0], [0.25, 0, 0], [0, 0.07, 0], [0, 0, 0.17], CUOIO), tubo([0.2, y + 0.52, 0], [0.24, y + 0.72, 0], 0.05, 0.03, LEGNO), tubo([-0.24, y + 0.52, 0], [-0.29, y + 0.7, 0], 0.05, 0.03, LEGNO));
  for (const x of [-0.28, 0, 0.26]) for (const s of [1, -1]) l.push(tubo([x, y + 0.0, 0.32 * s], [x, y - 0.17, 0.33 * s], 0.012, 0.03, { colore: x ? ORO : st.colore }));
  return l;
}


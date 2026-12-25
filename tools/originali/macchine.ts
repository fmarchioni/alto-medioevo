// Le macchine d'assedio: l'ariete col suo tetto, il trabucco montato e smontato, il masso. Disegno originale.
// Stesso spazio degli uomini: x avanti, y in alto, z a destra, metri.
import { SQUADRA, per, piu, tra, verso, meno, type Materia, type Solido, type V } from './render.ts';
import { CUOIO, FERRO, LAMA, OTTONE, PANNA, ROTOLA, STIVALE, TAU, morbido, palla, pelo, piede, rgb, sfera, stoffa, tubo } from './mattoni.ts';

export type AzioneMacchina = 'va' | 'colpisce' | 'fermo' | 'muore';
const asse = (c: string): Materia => ({ colore: rgb(c), trama: (x, y, z, b) => per(b, 0.88 + 0.12 * Math.sin(y * 13 + Math.sin(Math.atan2(z, x) * 3) * 2)) });
export const QUERCIA = asse('#946a3c'), SCURO = asse('#6e4a28'), CHIARO = asse('#b08850'), CORDA: Materia = { colore: rgb('#cdb98a'), trama: (_x, y, _z, b) => per(b, Math.sin(y * 30) > 0 ? 1 : 0.72) };
export const scatola = (c: V, x: number, y: number, z: number, m: Materia): Solido => ({ forma: 'scatola', c, X: [x, 0, 0], Y: [0, y, 0], Z: [0, 0, z], k: 1, m });

/** Ruota piena di assi, cerchiata di ferro, girata di `giro`. */
export function ruota(c: V, r: number, giro: number): Solido[] {
  const a = Math.cos(giro), b = Math.sin(giro), s = Math.sign(c[2]);
  return [{ forma: 'tronco', c, X: [r * a, -r * b, 0], Y: [0, 0, 0.05], Z: [r * b, r * a, 0], k: 1, m: { colore: rgb('#8a6236'), trama: (x, _y, z, q) => { const d = Math.hypot(x, z); return d > 0.88 ? per(FERRO.colore, 0.75) : Math.abs(x) < 0.05 || Math.abs(Math.abs(x) - 0.5) < 0.04 ? per(q, 0.5) : Math.abs(z) < 0.13 ? per(q, 0.72) : q; } } },
    tubo([c[0], c[1], c[2] - 0.03 * s], [c[0], c[1], c[2] + 0.12 * s], 0.075, 0.055, FERRO)];
}
/** Pennone col drappo della squadra, che sventola indietro. */
function insegna(p: V, alto: number, t: number, lungo = 0.55): Solido[] {
  const cima = piu(p, [0, alto, 0]), l: Solido[] = [tubo(p, cima, 0.022, 0.018, QUERCIA), palla(cima, 0.04, OTTONE)];
  let q = piu(cima, [0, -0.17, 0]);
  for (let i = 0; i < 4; i++) {
    const a = Math.sin(t * TAU - i * 1.1) * (0.12 + i * 0.1), z = piu(q, [-lungo / 4, -0.015, (a * lungo) / 4 * 2]), d = meno(z, q), h = 0.15 - i * 0.026;
    l.push({ forma: 'scatola', c: tra(q, z, 0.5), X: per(d, 0.54), Y: [0, h, 0], Z: per(verso([-d[2], 0, d[0]]), 0.012), k: 1, m: { colore: SQUADRA, trama: (_x, y, _z, b) => (Math.abs(y) < 0.2 ? PANNA : b) } });
    q = z;
  }
  return l;
}

/** L'ariete: tettoia di assi e pelli su quattro ruote, la trave appesa alle funi, gambe di chi spinge. */
export function ariete(az: AzioneMacchina, t: number): Solido[] {
  const va = az === 'va', giro = va ? -t * TAU * 1.5 : 0, crolla = az === 'muore' ? morbido(0.05, 0.6, t) : 0, su = va ? 0.012 * Math.cos(t * TAU * 6) : 0;
  const telaio: Solido[] = [], tetto: Solido[] = [], trave: Solido[] = [], ruote: Solido[] = [];
  const y = 0.52 + su, L = 1.45;
  for (const s of [1, -1]) {
    telaio.push(scatola([0, y, 0.62 * s], L, 0.07, 0.07, QUERCIA));
    for (const x of [-1.2, 0, 1.2]) telaio.push(tubo([x, y, 0.62 * s], [x, 1.32, 0.6 * s], 0.055, 0.05, SCURO), tubo([x, 1.32, 0.6 * s], [x, 1.98, 0], 0.05, 0.045, SCURO));
    for (const x of [-0.95, 0.95]) ruote.push(...ROTOLA(ruota([x, 0.36, 0.78 * s], 0.36, giro + (x > 0 ? 0.4 : 0)), [x, 0, 0.78 * s], 'x', 1.35 * crolla * s, [0, 0.03 * crolla, 0.22 * crolla * s]));
    // Falda del tetto: assi in lunghezza, pelli fresche contro il fuoco e la fascia della squadra.
    const c: V = [0, 1.68, 0.4 * s], giu: V = [0, -0.42, 0.45 * s], n: V = [0, 0.02 * 1.1, 0.02 * s];
    const falda: Materia = { colore: rgb('#9a7142'), trama: (x, _y, z, b) => { if (z > 0.72) return Math.sin(x * 34) > -0.2 ? SQUADRA : PANNA; const q = Math.floor((z + 1) * 5); return per(b, ((z + 1) * 5) % 1 < 0.12 ? 0.5 : 0.82 + 0.14 * Math.sin(q * 7.3 + x * 3)); } };
    tetto.push({ forma: 'scatola', c, X: [L + 0.12, 0, 0], Y: n, Z: giu, k: 1, m: falda });
    for (const [x, r] of [[-0.85, 0.34], [0.05, 0.4], [0.92, 0.32]]) tetto.push({ ...scatola([x, 1.735, 0.44 * s], r, 0, 0, pelo(rgb(r > 0.38 ? '#a08a70' : '#7a5638'))), Y: [0, 0.02, 0.019 * s], Z: per(giu, 0.66), taglio: (X, _y, Z) => Math.abs(X) < 0.82 + 0.16 * Math.sin(Z * 6 + x * 5) && Math.abs(Z) < 0.86 + 0.12 * Math.sin(X * 7 + x) });
    if (va) for (const x of [-0.7, 0.35]) { const q = piede(t * 2 + (s > 0 ? 0 : 0.5) + x, 0.3, 0.12, 0.4 * s), p = piu(q.p, [x, 0.07, 0]); telaio.push(tubo(p, [x + 0.05, 0.62, 0.38 * s], 0.05, 0.075, stoffa(rgb('#6b5a42'))), sfera(piu(p, [0.05, -0.02, 0]), [0.12, 0, 0], [0, 0.05, 0], [0, 0, 0.05], STIVALE)); }
  }
  for (const x of [-1.2, 1.2]) telaio.push(tubo([x, y, -0.66], [x, y, 0.66], 0.06, 0.06, SCURO));
  tetto.push(tubo([-L - 0.2, 2.1, 0], [L + 0.2, 2.1, 0], 0.07, 0.07, QUERCIA), palla([L + 0.22, 2.1, 0], 0.09, OTTONE), palla([-L - 0.22, 2.1, 0], 0.09, OTTONE), ...insegna([-L - 0.05, 2.1, 0], 0.7, t));
  // La trave: indietro piano, avanti di colpo a metà del tempo.
  const v = az === 'colpisce' ? -0.55 * morbido(0.02, 0.36, t) * (1 - morbido(0.38, 0.5, t)) + 0.5 * morbido(0.38, 0.5, t) * (1 - morbido(0.54, 0.95, t)) : va ? 0.04 * Math.sin(t * TAU * 3) : 0;
  const ty = 0.98 + 0.16 * v * v;
  trave.push(tubo([-1.5 + v, ty, 0], [1.72 + v, ty, 0], 0.15, 0.17, { ...CHIARO, trama: (_x, yy, _z, b) => (Math.abs(((yy + 1) * 3.5) % 1) < 0.1 ? per(b, 0.55) : b) }));
  trave.push(tubo([1.66 + v, ty, 0], [1.9 + v, ty, 0], 0.2, 0.19, FERRO), tubo([1.9 + v, ty, 0], [2.14 + v, ty, 0], 0.19, 0.06, { ...LAMA, colore: rgb('#a8afb8') }), tubo([1.6 + v, ty, 0], [1.68 + v, ty, 0], 0.215, 0.215, OTTONE));
  for (const x of [-0.8, 0.8]) for (const s of [1, -1]) trave.push(tubo([x + v, ty + 0.1, 0.08 * s], [x, 1.86, 0.06 * s], 0.02, 0.02, CORDA));
  if (!crolla) return [...telaio, ...tetto, ...trave, ...ruote];
  // Le gambe del telaio cedono: il tetto si siede storto, la trave cade a terra.
  const siede = (l: Solido[], a: number, giu: number): Solido[] => ROTOLA(l, [0.4, 0.5, 0], 'z', a * crolla, [0, giu * crolla, 0]);
  return [...siede(ROTOLA(telaio, [0, 0.3, 0], 'x', 0.35 * crolla, [0, 0, 0]).map((o) => ({ ...o, c: [o.c[0], o.c[1] * (1 - 0.55 * crolla) + 0.03, o.c[2]] as V, Y: per(o.Y, 1 - 0.35 * crolla) })), 0.06, 0), ...ROTOLA(tetto, [0, 1.6, 0], 'x', 0.42 * crolla, [-0.1 * crolla, -0.98 * crolla, 0.2 * crolla]), ...siede(trave, -0.05, -0.78), ...ruote];
}

const PERNO: V = [0, 3.05, 0], LUNGO = 3.35, CORTO = 1.0, RIPOSO = (232 * Math.PI) / 180;
/** Il trabucco montato. `a`: angolo del braccio lungo (90° dritto in alto); `fionda`: angolo delle funi; `sasso` se è carico. */
function montato(a: number, pende: number, fionda: number, sasso: boolean, t: number): { cavalletto: Solido[]; braccio: Solido[]; cassa: Solido[] } {
  const cavalletto: Solido[] = [], braccio: Solido[] = [], cassa: Solido[] = [];
  for (const s of [1, -1]) {
    cavalletto.push(scatola([-0.15, 0.13, 0.78 * s], 2.05, 0.12, 0.11, QUERCIA));
    for (const x of [-1.25, 1.25]) cavalletto.push(tubo([x, 0.2, 0.76 * s], piu(PERNO, [x * 0.05, 0.06, 0.52 * s]), 0.1, 0.08, QUERCIA));
    cavalletto.push(tubo([0, 0.2, 0.78 * s], piu(PERNO, [0, 0, 0.52 * s]), 0.075, 0.07, SCURO), tubo([-0.74, 1.35, 0.68 * s], [0.74, 1.35, 0.68 * s], 0.055, 0.055, SCURO), tubo([0, 0.2, 1.35 * s], [0, 1.9, 0.62 * s], 0.06, 0.05, SCURO));
    for (const x of [-0.74, 0.74]) cavalletto.push(tubo([x * 0.96, 1.27, 0.68 * s], [x * 1.04, 1.43, 0.69 * s], 0.1, 0.1, CORDA));
    cavalletto.push(...insegna(piu(PERNO, [0, 0.05, 0.52 * s]), 0.75, t + (s > 0 ? 0 : 0.3), 0.6));
  }
  for (const x of [-2.0, -1.1, 1.25, 1.75]) cavalletto.push(tubo([x, 0.12, -0.95], [x, 0.12, 0.95], 0.085, 0.085, SCURO));
  cavalletto.push(scatola([-0.9, 0.2, 0], 1.15, 0.03, 0.22, CHIARO), tubo([-1.75, 0.55, -0.72], [-1.75, 0.55, 0.72], 0.11, 0.11, CORDA), tubo(piu(PERNO, [0, 0, -0.68]), piu(PERNO, [0, 0, 0.68]), 0.07, 0.07, FERRO));
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const q = (i / 3) * Math.PI + a; cavalletto.push(tubo([-1.75 + 0.4 * Math.cos(q), 0.55 + 0.4 * Math.sin(q), 0.8 * s], [-1.75 - 0.4 * Math.cos(q), 0.55 - 0.4 * Math.sin(q), 0.8 * s], 0.022, 0.022, QUERCIA)); cavalletto.push(tubo([-1.75, 0.1, 0.72 * s], [-1.75, 0.6, 0.72 * s], 0.06, 0.06, QUERCIA)); }
  const d: V = [Math.cos(a), Math.sin(a), 0], cima = piu(PERNO, per(d, LUNGO)), coda = piu(PERNO, per(d, -CORTO));
  braccio.push(tubo(piu(PERNO, per(d, -CORTO - 0.12)), cima, 0.15, 0.065, { ...CHIARO, trama: (_x, y, _z, b) => (Math.abs(((y + 1) * 4.5) % 1) < 0.1 ? rgb('#d8c592') : b) }), tubo(piu(PERNO, per(d, -0.16)), piu(PERNO, per(d, 0.16)), 0.17, 0.165, FERRO), tubo(cima, piu(cima, per(d, 0.14)), 0.035, 0.015, FERRO));
  // La fionda: due funi e la tasca di cuoio.
  const f: V = [Math.cos(fionda), Math.sin(fionda), 0], tasca = piu(cima, per(f, 1.3));
  if (tasca[1] < 0.36) { tasca[1] = 0.36; }
  for (const s of [1, -1]) braccio.push(tubo(cima, piu(tasca, [0, 0, 0.09 * s]), 0.016, 0.016, CORDA));
  braccio.push(sfera(tasca, [0.17, 0, 0], [0, 0.07, 0], [0, 0, 0.14], CUOIO));
  if (sasso) braccio.push(...masso(0).map((o) => ({ ...o, c: piu(per(o.c, 0.85), piu(tasca, [0, 0.12, 0])), X: per(o.X, 0.85), Y: per(o.Y, 0.85), Z: per(o.Z, 0.85) })));
  // Il contrappeso: cassa cerchiata, appesa alla coda del braccio.
  const tavole: Materia = { colore: rgb('#84592f'), trama: (x, y, z, b) => (Math.abs(y) > 0.84 || Math.max(Math.abs(x), Math.abs(z)) < 0.12 ? per(FERRO.colore, 0.7) : y > 0.1 && y < 0.6 ? SQUADRA : per(b, ((y + 1) * 3) % 1 < 0.12 ? 0.55 : 1)) };
  const lc: Solido[] = [scatola(piu(coda, [0, -0.72, 0]), 0.42, 0.38, 0.38, tavole), sfera(piu(coda, [0, -0.38, 0]), [0.38, 0, 0], [0, 0.17, 0], [0, 0, 0.34], pelo(rgb('#8d8778')), (_x, y) => y > 0)];
  for (const s of [1, -1]) lc.push(tubo(piu(coda, [0, 0.04, 0.16 * s]), piu(coda, [0, -0.5, 0.36 * s]), 0.035, 0.035, FERRO));
  cassa.push(...ROTOLA(lc, coda, 'z', pende, [0, 0, 0]));
  return { cavalletto, braccio, cassa };
}
/** Il trabucco smontato, in marcia: travi e braccio legati su un carro a quattro ruote. */
export function smontato(t: number, giri = 2): Solido[] {
  const giro = -t * TAU * giri, su = 0.014 * Math.cos(t * TAU * 8), l: Solido[] = [], y = 0.72 + su;
  for (const s of [1, -1]) {
    l.push(scatola([-0.1, y, 0.42 * s], 1.7, 0.08, 0.08, QUERCIA), tubo([-1.5, y + 0.26, 0.4 * s], [1.35, y + 0.26, 0.34 * s], 0.09, 0.08, QUERCIA), tubo([-1.3, y + 0.42, 0.24 * s], [1.5, y + 0.4, 0.26 * s], 0.075, 0.07, SCURO));
    for (const x of [-1.15, 1.05]) l.push(...ruota([x, 0.42, 0.66 * s], 0.42, giro + (x > 0 ? 0.5 : 0)));
  }
  for (const x of [-1.15, 1.05]) l.push(tubo([x, 0.42, -0.66], [x, 0.42, 0.66], 0.05, 0.05, FERRO), scatola([x, y - 0.14, 0], 0.09, 0.1, 0.45, SCURO));
  l.push(tubo([-1.25, y + 0.66, 0], [2.35, y + 0.52, 0], 0.15, 0.07, { ...CHIARO, trama: (_x, q, _z, b) => (Math.abs(((q + 1) * 4.5) % 1) < 0.1 ? rgb('#d8c592') : b) }));
  // La cassa del contrappeso in coda, un telo della squadra sopra il carico, le funi.
  l.push(scatola([-1.42, y + 0.56, 0], 0.32, 0.32, 0.4, { colore: rgb('#84592f'), trama: (x, q, z, b) => (Math.abs(q) > 0.82 || Math.max(Math.abs(x), Math.abs(z)) < 0.12 ? per(FERRO.colore, 0.7) : per(b, ((q + 1) * 3) % 1 < 0.12 ? 0.55 : 1)) }));
  l.push(sfera([-0.1, y + 0.36, 0], [0.62, 0, 0], [0, 0.5, 0], [0, 0, 0.56], { colore: SQUADRA, trama: (x, q, z, b) => (q < -0.02 || Math.abs(x) > 0.9 ? PANNA : per(b, 0.88 + 0.12 * Math.cos(x * 12 + z * 3))) }, (_x, q) => q > -0.2));
  for (const x of [-0.72, 0.62]) l.push(tubo([x, y + 0.4, -0.46], [x, y + 0.84, 0], 0.025, 0.025, CORDA), tubo([x, y + 0.4, 0.46], [x, y + 0.84, 0], 0.025, 0.025, CORDA));
  l.push(tubo([1.5, y - 0.02, 0.3], [2.5, 0.62, 0.1], 0.05, 0.04, QUERCIA), tubo([1.5, y - 0.02, -0.3], [2.5, 0.62, -0.1], 0.05, 0.04, QUERCIA), tubo([2.45, 0.63, -0.4], [2.45, 0.63, 0.4], 0.04, 0.04, SCURO), ...insegna([-1.6, y + 0.85, 0.3], 0.75, t));
  return l;
}
export function trabucco(az: AzioneMacchina, t: number): Solido[] {
  if (az === 'va') return smontato(t);
  if (az === 'colpisce') {
    // Il masso parte a 0,4: il braccio scatta, supera la verticale, dondola, poi l'argano lo riporta giù.
    const su = Math.PI / 2 - 0.18, scatto = Math.min(1, Math.max(0, (t - 0.27) / 0.13)), giu = morbido(0.66, 0.96, t), dopo = Math.max(0, t - 0.4);
    let a = RIPOSO + (su - RIPOSO) * scatto * scatto * (1.9 - 0.9 * scatto);
    if (t > 0.4) a = su - 0.42 * Math.sin(dopo * 24) * Math.exp(-dopo * 11) + (RIPOSO - su) * giu;
    const pende = t < 0.4 ? 0.35 * scatto * (1 - scatto) * 4 * 0.5 : 0.5 * Math.sin(dopo * 30) * Math.exp(-dopo * 9);
    // Prima le funi strisciano sotto il telaio, poi frustano in fuori; vuote, pendono dalla cima.
    const f0 = 0.0, frusta = a + Math.PI * 0.98 - 3.3 * scatto ** 1.6, vuota = -Math.PI / 2 + 1.6 * Math.cos(dopo * 26) * Math.exp(-dopo * 8);
    const fionda = t < 0.27 ? f0 : t < 0.4 ? f0 + (frusta - f0) * Math.min(1, scatto * 3) : t < 0.96 ? vuota * (1 - giu) + (-0.25) * giu : f0;
    const { cavalletto, braccio, cassa } = montato(a, pende, fionda, t < 0.4 || t > 0.93, t);
    return [...cavalletto, ...braccio, ...cassa];
  }
  const { cavalletto, braccio, cassa } = montato(RIPOSO, 0, 0, az === 'fermo', t);
  if (az === 'fermo') return [...cavalletto, ...braccio, ...cassa];
  // Crollo: prima cede un cavalletto, il braccio cade di traverso, la cassa si schianta davanti.
  const cede = morbido(0.05, 0.5, t), cade = morbido(0.18, 0.62, t), botta = 0.1 * Math.sin(Math.PI * morbido(0.6, 0.8, t));
  const pezzi = cavalletto.map((o) => { const s = Math.sign(o.c[2]) || 1; return o.c[1] < 0.35 || o.c[0] < -1.6 ? o : ROTOLA([o], [0, 0.15, 0.78 * s], 'x', (s > 0 ? 1.42 : 1.36) * cede * s, [0, 0, 0])[0]; });
  return [...pezzi, ...ROTOLA(braccio, PERNO, 'z', -0.78 * cade, [0.2 * cade, -2.75 * cade + botta, 0.3 * cade]), ...ROTOLA(cassa, [0.6, 3.2, 0], 'z', -0.5 * cade, [0.75 * cade, -2.72 * cade + botta, -0.1 * cade])];
}

/** Un masso sbozzato, largo circa 50 cm, che rotola di `giro` giri. */
export function masso(giro: number): Solido[] {
  const pietra: Materia = { colore: rgb('#9a948a'), trama: (x, y, z, b) => per(b, 0.88 + 0.14 * Math.sin(x * 7 + Math.sin(z * 5) * 2) * Math.cos(y * 6)) };
  const l = [sfera([0, 0, 0], [0.24, 0, 0], [0, 0.21, 0], [0, 0, 0.22], pietra), scatola([0.03, 0.03, 0], 0.16, 0.15, 0.15, pietra), sfera([-0.1, 0.07, 0.06], [0.15, 0, 0], [0, 0.14, 0], [0, 0, 0.14], pietra), sfera([0.1, -0.08, -0.05], [0.15, 0, 0], [0, 0.12, 0], [0, 0, 0.16], pietra)];
  return ROTOLA(ROTOLA(l, [0, 0, 0], 'x', 0.6, [0, 0, 0]), [0, 0, 0], 'z', giro * TAU, [0, 0, 0]);
}

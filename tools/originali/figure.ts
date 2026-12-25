// Le figure: scheletro, vestiti e pose dei soldati dell'alto medioevo. Disegno e animazioni originali, da The Fall of Rome
// (tools/soldati), con cappucci, elmi a nasale, forche, asce a due mani e la corona.
// Mattoni in mattoni.ts, bestie in bestie.ts, aspetto di ogni unità in popoli.ts.
// Spazio del soldato: x avanti, y in alto, z alla sua destra. La direzione si applica alla fine.
import { croce, per, piu, tra, verso, type Materia, type Solido, type V } from './render.ts';

import { CUOIO, FERRO, LAMA, LEGNO, LINO, OTTONE, ORO, PELLE, ROTOLA, STIVALE, TAU, fasce, maglia, morbido, palla, perpendicolare, piede, piegato, rgb, ruotaY, sfera, stoffa, tubo, tunica, type AzioneId, type Stile } from './mattoni.ts';
import { cammello, cavallo, type PosaCavallo } from './bestie.ts';
import { stile, type UnitaId } from './popoli.ts';
const SETA: Materia = { colore: rgb('#e9e2d2') };

// ---- La posa di un uomo -----------------------------------------------------------
export interface Posa {
  bacino: V;
  /** busto: chinato in avanti, girato verso destra, inclinato verso destra (radianti) */
  china: number;
  gira: number;
  pende: number;
  testa: number;
  piedeD: V;
  piedeS: V;
  /** quanto è alzato il tallone, 0-1 */
  puntaD: number;
  puntaS: number;
  /** mani, dalle spalle, negli assi del busto */
  manoD: V;
  manoS: V;
  /** direzione dell'arma */
  arma: V;
  /** normale dello scudo */
  scudo: V;
  /** corda tesa (arco), 0-1; freccia incoccata se > 0 */
  corda: number;
}
const FERMO: Posa = {
  bacino: [0, 0.9, 0], china: 0.05, gira: 0, pende: 0, testa: 0, piedeD: [-0.1, 0, 0.13], piedeS: [0.12, 0, -0.13], puntaD: 0, puntaS: 0,
  manoD: [0.2, -0.42, 0.08], manoS: [0.3, -0.3, -0.02], arma: [0.92, 0.12, 0.2], scudo: [0.9, 0.05, -0.42], corda: 0,
};
function mescola(a: Posa, b: Posa, u: number): Posa {
  const o = {} as Record<string, unknown>;
  for (const k of Object.keys(a) as (keyof Posa)[]) { const x = a[k], y = b[k]; o[k] = typeof x === 'number' ? x + ((y as number) - x) * u : tra(x as V, y as V, u); }
  return o as unknown as Posa;
}
/** Pose chiave [istante, posa], con accelerazione e rallentamento morbidi. */
export function chiavi(t: number, l: [number, Partial<Posa>][], base: Posa): Posa {
  const piene = l.map(([q, p]) => [q, { ...base, ...p }] as [number, Posa]);
  for (let i = 1; i < piene.length; i++) if (t <= piene[i][0]) { const [t0, a] = piene[i - 1], [t1, b] = piene[i], u = Math.max(0, (t - t0) / (t1 - t0)); return mescola(a, b, u * u * (3 - 2 * u)); }
  return piene[piene.length - 1][1];
}

type InTesta = (v: V) => V;
/** Barba, baffi e capelli. I Romani hanno sempre l'elmo e la barba corta, già sul viso. */
function chioma(l: Solido[], st: Stile, t: InTesta, tf: V, tu: V, r: V, H: number): void {
  if (!st.capelli) return;
  const m: Materia = { colore: st.capelli, trama: (x, y, z, b) => per(b, 0.84 + 0.24 * Math.abs(Math.sin(Math.atan2(z, x) * 9 + y * 2))) };
  if (st.barba === 'lunga') l.push(sfera(t([0.055, -0.135, 0]), per(verso(piu(tf, per(tu, 0.35))), 0.075), per(tu, 0.115), per(r, 0.08), m));
  if (st.barba === 'baffi') for (const s of [1, -1]) l.push(tubo(t([0.115, -0.045, 0.008 * s]), t([0.085, -0.115, 0.062 * s]), 0.02, 0.01, m));
  if (st.taglio === 'lunghi' || st.taglio === 'caschetto') {
    const lungo = st.taglio === 'lunghi';
    l.push(tubo(t([lungo ? -0.075 : -0.045, lungo ? -0.23 : -0.1, 0]), t([-0.03, 0.05, 0]), lungo ? 0.125 : 0.135, 0.128, m, tf, 0.72));
  }
  if (!['nudo', 'corona', 'diadema', 'tonsura'].includes(st.capo)) return;
  l.push(sfera(t([-0.012, 0.022, 0]), per(tf, H * 1.06), per(tu, H * 1.2), per(r, H * 1.0), m, st.capo === 'tonsura' ? (x, y) => y < 0.62 && y > (x < 0.12 ? -0.35 : 0.36) : (x, y) => y > 0.42 || (x < 0.12 && y > -0.35)));
  if (st.taglio === 'nodo') l.push(palla(t([-0.03, 0.085, 0.125]), 0.052, m), tubo(t([-0.04, 0.075, 0.14]), t([-0.085, -0.03, 0.155]), 0.034, 0.012, m));
  if (st.taglio === 'irti') for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, q = i % 2 ? 0.075 : 0.035; l.push(tubo(t([-0.02 + q * Math.cos(a), 0.12, q * Math.sin(a)]), t([-0.05 + q * 1.9 * Math.cos(a), 0.235, q * 1.9 * Math.sin(a)]), 0.045, 0.006, m)); }
}
/** Cappuccio di stoffa o di maglia: lascia scoperto il viso. */
function cappuccio(l: Solido[], m: Materia, t: InTesta, tf: V, tu: V, r: V, H: number, punta: boolean): void {
  l.push(sfera(t([-0.012, 0.01, 0]), per(tf, H * 1.16), per(tu, H * 1.3), per(r, H * 1.1), m, (x, y, z) => x < 0.5 || y > 0.52 || y < -0.72 || Math.abs(z) > 0.62));
  l.push(tubo(t([-0.03, -0.24, 0]), t([-0.02, -0.08, 0]), 0.2, 0.115, m, tf, 0.8));
  if (punta) l.push(tubo(t([-0.07, 0.09, 0]), t([-0.21, 0.05, 0]), 0.085, 0.02, m), tubo(t([-0.2, 0.06, 0]), t([-0.25, -0.08, 0]), 0.026, 0.012, m));
}
/** Berretti e panni di chi non porta elmo. */
function copricapo(l: Solido[], st: Stile, t: InTesta, tf: V, tu: V, r: V, H: number): void {
  const m = st.elmo, fascia: Materia = { colore: st.orlo ?? ORO };
  if (st.camaglio) cappuccio(l, maglia, t, tf, tu, r, H, false);
  if (st.capo === 'cappuccio') cappuccio(l, m, t, tf, tu, r, H, true);
  else if (st.capo === 'nasale') {
    // Elmo conico col nasale: calotta, punta, cerchio e la lama che scende sul naso.
    l.push(sfera(t([0, 0.04, 0]), per(tf, H * 1.24), per(tu, H * 1.12), per(r, H * 1.16), m, (_x, y) => y > 0), tubo(t([0, 0.11, 0]), t([-0.005, 0.275, 0]), H * 0.98, 0.012, { ...m, trama: (x, _y, z, b) => (Math.abs(Math.sin(Math.atan2(z, x) * 2)) < 0.16 ? per(b, 1.25) : b) }));
    l.push(tubo(t([0, 0.025, 0]), t([0, 0.062, 0]), H * 1.2, H * 1.2, OTTONE, tf, 1.05), { forma: 'scatola', c: t([H * 1.17, -0.02, 0]), X: per(tf, 0.012), Y: per(tu, 0.062), Z: per(r, 0.017), k: 1, m });
  } else if (st.capo === 'corona') {
    l.push(tubo(t([-0.01, 0.055, 0]), t([-0.012, 0.115, 0]), H * 1.08, H * 1.14, { ...OTTONE, colore: ORO, trama: (x, _y, z, b) => (Math.sin(Math.atan2(z, x) * 8) > 0.86 ? rgb('#b02030') : b) }, tf, 1.04));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q: V = [-0.012 + H * 1.13 * Math.cos(a), 0.11, H * 1.12 * Math.sin(a)]; l.push(tubo(t(q), t([q[0] * 1.06, i % 2 ? 0.15 : 0.18, q[2] * 1.06]), 0.026, 0.008, { ...OTTONE, colore: ORO }), palla(t([q[0] * 1.06, i % 2 ? 0.155 : 0.185, q[2] * 1.06]), 0.015, SETA)); }
  } else if (st.capo === 'paglia') {
    const paglia: Materia = { ...m, trama: (x, y, z, b) => per(b, Math.sin(Math.hypot(x, z) * 26) > 0.2 ? 1 : 0.8) };
    l.push(tubo(t([0, 0.05, 0]), t([0, 0.085, 0]), 0.215, 0.165, paglia, tf), sfera(t([0, 0.08, 0]), per(tf, H * 1.05), per(tu, H * 1.0), per(r, H), paglia, (_x, y) => y > 0), tubo(t([0, 0.08, 0]), t([0, 0.115, 0]), H * 1.07, H * 1.04, fascia, tf));
  } else if (st.capo === 'cuffia' || st.capo === 'velo' || st.capo === 'diadema') {
    // Le donne: cuffia annodata sulla nuca, velo sulle spalle, o il diadema sopra il velo leggero.
    if (st.capo === 'cuffia') l.push(sfera(t([-0.015, 0.025, 0]), per(tf, H * 1.1), per(tu, H * 1.24), per(r, H * 1.05), m, (x, y) => y > 0.38 || (x < 0.2 && y > -0.45)), palla(t([-0.14, -0.03, 0]), 0.055, m));
    else {
      const d = st.capo === 'diadema';
      l.push(sfera(t([-0.015, 0.02, 0]), per(tf, H * 1.12), per(tu, H * 1.27), per(r, H * 1.08), m, (x, y) => (d ? x < 0.1 && y > -0.5 : y > 0.4 || (x < 0.35 && y > -0.6))), tubo(t([-0.13, -0.36, 0]), t([-0.045, 0.03, 0]), 0.17, 0.125, m, tf, 0.45));
      if (d) for (let i = -3; i <= 3; i++) { const a = i * 0.42, q: V = [H * 1.08 * Math.cos(a), 0.075, H * 1.04 * Math.sin(a)]; l.push(palla(t(q), 0.024, { ...OTTONE, colore: ORO }), tubo(t(q), t([q[0], i % 2 ? 0.11 : 0.15, q[2]]), 0.02, 0.006, { ...OTTONE, colore: ORO })); }
    }
  } else if (st.capo === 'cappello') {
    // Cappello di feltro del mercante, a tesa rialzata, con la piuma.
    l.push(tubo(t([0, 0.05, 0]), t([0, 0.085, 0]), 0.165, 0.185, m, tf), tubo(t([0, 0.08, 0]), t([-0.02, 0.2, 0]), H * 1.06, H * 0.72, m, tf), sfera(t([-0.02, 0.2, 0]), per(tf, H * 0.72), per(tu, 0.03), per(r, H * 0.72), m), tubo(t([0, 0.083, 0]), t([0, 0.112, 0]), H * 1.09, H * 1.05, fascia, tf), tubo(t([0.02, 0.1, 0.13]), t([-0.16, 0.25, 0.15]), 0.022, 0.006, SETA));
  } else if (st.capo === 'scuffia') {
    l.push(sfera(t([-0.012, 0.025, 0]), per(tf, H * 1.08), per(tu, H * 1.22), per(r, H * 1.02), m, (x, y) => y > 0.3 || (x < 0.1 && y > -0.5)));
  } else if (st.capo === 'turbante') {
    l.push(sfera(t([-0.01, 0.07, 0]), per(tf, H * 1.12), per(tu, H * 1.0), per(r, H * 1.04), m, (_x, y) => y > 0));
    for (let i = 0; i < 3; i++) l.push(sfera(t([-0.005, 0.055 + i * 0.045, 0]), per(verso(piu(tf, per(tu, 0.12 * (i - 1)))), H * (1.3 - i * 0.13)), per(tu, 0.034), per(r, H * (1.2 - i * 0.13)), i === 1 ? fascia : m));
    l.push(tubo(t([-0.13, -0.2, 0.03]), t([-0.12, 0.05, 0.02]), 0.06, 0.05, m, tf, 0.4));
  } else if (st.capo === 'pelliccia') {
    l.push(sfera(t([-0.01, 0.075, 0]), per(tf, H * 1.32), per(tu, 0.062), per(r, H * 1.26), m), tubo(t([0, 0.09, 0]), t([-0.02, 0.27, 0]), H * 1.0, 0.03, { colore: st.colore, trama: (x, _y, z, b) => (Math.abs(Math.sin(Math.atan2(z, x) * 2)) < 0.2 ? ORO : b) }), palla(t([-0.02, 0.28, 0]), 0.034, OTTONE));
    for (const s of [1, -1]) l.push(sfera(t([-0.005, -0.05, 0.115 * s]), per(tf, 0.055), per(tu, 0.1), per(r, 0.025), m));
  } else if (st.capo === 'frigio') {
    l.push(sfera(t([0, 0.03, 0]), per(tf, H * 1.12), per(tu, H * 1.3), per(r, H * 1.06), m, (_x, y) => y > 0.02), tubo(t([0.0, 0.14, 0]), t([0.05, 0.27, 0]), 0.095, 0.06, m), palla(t([0.075, 0.27, 0]), 0.058, m), tubo(t([0, 0.02, 0]), t([0, 0.06, 0]), H * 1.09, H * 1.09, fascia, tf, 1.06));
    l.push(tubo(t([-0.1, -0.2, 0]), t([-0.06, 0.04, 0]), 0.115, 0.11, m, tf, 0.45));
  } else if (st.capo === 'tiara') {
    l.push(tubo(t([0, 0.03, 0]), t([-0.01, 0.24, 0]), H * 1.06, H * 1.12, { ...m, trama: (x, y, z, b) => (y > 0.7 || Math.sin(Math.atan2(z, x) * 7) > 0.8 ? ORO : per(b, 1)) }), tubo(t([0, 0.025, 0]), t([0, 0.065, 0]), H * 1.1, H * 1.1, fascia, tf, 1.05));
  }
}

/** Un uomo a piedi o in sella. `perso`: 0 impugna le armi, 1 le ha lasciate cadere. */
export function uomo(p: Posa, st: Stile, inSella: boolean, perso = 0): Solido[] {
  const l: Solido[] = [], tun = tunica(st.colore, st.orlo ?? ORO), manica = st.manica ?? stoffa(st.colore), pelle: Materia = { colore: st.pelle ?? PELLE.colore };
  const gambe = st.gambe ?? stoffa(rgb('#8d7a55')), polpacci = st.polpacci ?? fasce, piedi = st.piedi ?? STIVALE;
  // Gli assi del busto.
  const u0: V = [Math.sin(p.china), Math.cos(p.china) * Math.cos(p.pende), Math.sin(p.pende)], u = verso(u0);
  const f = perpendicolare(u, ruotaY([1, 0, 0], p.gira)), r = croce(f, u);
  const nel = (o: V, v: V): V => piu(o, piu(piu(per(f, v[0]), per(u, v[1])), per(r, v[2])));
  const B = p.bacino, spalle = nel(B, [0, 0.47, 0]);
  // Gambe.
  for (const [s, piede, punta] of [[1, p.piedeD, p.puntaD], [-1, p.piedeS, p.puntaS]] as [number, V, number][]) {
    const anca = piu(B, [0, -0.02, 0.095 * s]), caviglia: V = [piede[0] - 0.05 - punta * 0.03, piede[1] + 0.085 + punta * 0.1, piede[2]];
    const [gin, cav] = piegato(anca, caviglia, 0.43, 0.43, inSella ? [1, 0.3, 0.5 * s] : [1, 0, 0.12 * s]);
    // sotto la veste lunga si vedono solo i piedi
    if (!st.gonna || inSella) l.push(tubo(anca, gin, 0.092, 0.066, gambe), palla(gin, 0.066, gambe), tubo(gin, cav, 0.066, 0.046, polpacci));
    const av = verso([1, -punta * 0.75, 0.12 * s]);
    l.push(tubo(piu(cav, [0, 0.09, 0]), cav, 0.056, 0.05, piedi), sfera(piu(cav, piu(per(av, 0.065), [0, -0.035, 0])), per(av, 0.13), per(perpendicolare(av, [0, 1, 0]), 0.045), [0, 0, 0.05], piedi));
  }
  // Sottana, corazza, cintura.
  const orlo = st.sottanaLunga ? 0.5 : 0.4;
  if (st.gonna && !inSella) {
    const giu: V = [B[0] * 0.6 + ((p.piedeD[0] + p.piedeS[0]) / 2) * 0.5, 0.06, B[2]], apre = Math.min(0.1, Math.abs(p.piedeD[0] - p.piedeS[0]) * 0.1);
    l.push(tubo(giu, nel(B, [0, 0.1, 0]), st.gonna.r, 0.145, st.gonna.m, f, 0.92 + apre * 2));
  } else if (st.calzoni) l.push(sfera(piu(B, [0, -0.02, 0]), per(f, 0.15), per(u, 0.15), per(r, 0.18), gambe));
  else if (inSella) for (const s of [1, -1]) l.push(tubo(piu(B, [0.2, -0.13, 0.2 * s]), piu(B, [0, 0.05, 0.05 * s]), 0.13, 0.12, tun));
  else {
    const giu = piu(B, [((p.piedeD[0] + p.piedeS[0]) / 2) * 0.3, -orlo, 0]), passo = Math.min(0.09, Math.abs(p.piedeD[0] - p.piedeS[0]) * 0.12);
    l.push(tubo(giu, nel(B, [0, 0.1, 0]), 0.205 + (st.sottanaLunga ? 0.02 : 0), 0.15, tun, f, 0.86 + passo * 2.5));
    if (!st.sottanaLunga && st.petto.lucido) l.push(tubo(piu(B, [0, -0.2, 0]), nel(B, [0, 0.1, 0]), 0.195, 0.16, st.petto, f, 0.86 + passo));
  }
  const largo = st.donna ? 0.86 : 1;
  l.push(tubo(nel(B, [0, -0.04, 0]), nel(B, [0, 0.36, 0]), 0.158 * (st.donna ? 0.88 : 1), 0.19 * largo, st.petto, f, 0.74));
  l.push(sfera(nel(B, [0, 0.36, 0]), per(f, 0.145), per(u, 0.15), per(r, 0.215 * largo), st.petto));
  if (st.donna) l.push(sfera(nel(B, [0.085, 0.3, 0]), per(f, 0.085), per(u, 0.085), per(r, 0.14), st.petto));
  l.push(tubo(nel(B, [0, 0.055, 0]), nel(B, [0, 0.105, 0]), 0.17, 0.17, CUOIO, f, 0.8), sfera(nel(B, [0.135, 0.08, 0]), per(f, 0.02), per(u, 0.03), per(r, 0.035), OTTONE));
  l.push(tubo(nel(spalle, [0, -0.02, 0]), nel(spalle, [0.01, 0.09, 0]), 0.075, 0.062, st.barba ? pelle : manica));
  // Testa ed elmo.
  const T = nel(spalle, [0.02, 0.185, 0]), tf = verso(piu(f, per(u, -p.testa))), tu = croce(r, tf), H = 0.128;
  const inTesta = (v: V): V => piu(T, piu(piu(per(tf, v[0]), per(tu, v[1])), per(r, v[2])));
  l.push(sfera(T, per(tf, H * 0.95), per(tu, H * 1.12), per(r, H * 0.86), { colore: pelle.colore, trama: (x, y, z, b) => {
    if (x > 0.3 && y > 0.02 && y < 0.2 && Math.abs(Math.abs(z) - 0.38) < 0.17) return rgb('#2a1a12');
    if (st.pittura && x > 0.2 && y < 0.02 && y > -0.2 && Math.abs(z) > 0.2) return st.pittura;
    if (st.barba === 'no' || st.barba === 'baffi') return x > 0.5 && y < -0.3 && y > -0.4 && Math.abs(z) < 0.24 ? rgb('#a65a48') : b;
    if (y < -0.28 && x > 0.05) return Math.abs(z) < 0.26 && y > -0.42 ? rgb('#a65a48') : st.capelli ?? rgb('#5a3a22'); // barba corta
    return b;
  } }), sfera(inTesta([H * 0.95, -0.005, 0]), per(tf, 0.028), per(tu, 0.03), per(r, 0.018), pelle));
  chioma(l, st, inTesta, tf, tu, r, H);
  const e = 1.13;
  if (st.capo !== 'cresta' && st.capo !== 'punta') copricapo(l, st, inTesta, tf, tu, r, H);
  else if (st.capo === 'punta') {
    // Spangenhelm: calotta a spicchi con la punta.
    const spicchi: Materia = { ...st.elmo, trama: (x, _y, z, b) => (Math.abs(Math.sin(Math.atan2(z, x) * 2)) < 0.2 ? per(rgb('#a9b0ba'), 1.1) : b) };
    l.push(sfera(inTesta([0, 0.035, 0]), per(tf, H * e), per(tu, H * 1.25), per(r, H * 1.03), spicchi, (_x, y) => y > 0.02), tubo(inTesta([0, 0.165, 0]), inTesta([0, 0.26, 0]), 0.05, 0.008, st.elmo));
    l.push(tubo(inTesta([0, 0.02, 0]), inTesta([0, 0.055, 0]), H * 1.08, H * 1.08, FERRO, tf, 1.08));
    // Velo di maglia sulla nuca.
    l.push(sfera(inTesta([-0.02, -0.03, 0]), per(tf, H * 1.15), per(tu, H * 1.35), per(r, H * 1.08), maglia, (x, y) => x < -0.1 && y < 0.2));
    if (st.pennacchio) l.push(tubo(inTesta([-0.01, 0.25, 0]), inTesta([-0.06, 0.4, 0]), 0.016, 0.045, st.pennacchio), tubo(inTesta([-0.06, 0.4, 0]), inTesta([-0.2, 0.3, 0]), 0.045, 0.012, st.pennacchio));
  } else {
    l.push(sfera(inTesta([0, 0.022, 0]), per(tf, H * e), per(tu, H * 1.2), per(r, H * 1.05), { ...st.elmo, trama: (x, y, _z, b) => (y < 0.2 && x > 0 ? rgb('#d9a83c') : b) }, (_x, y) => y > 0.05));
    // Cresta metallica da fronte a nuca, il segno di questi elmi.
    l.push(sfera(inTesta([0, 0.03, 0]), per(tf, H * 1.24), per(tu, H * 1.36), per(r, 0.02), OTTONE, (_x, y) => y > 0.05));
    for (const s of [1, -1]) l.push(sfera(inTesta([0.035, -0.055, 0.098 * s]), per(tf, 0.062), per(tu, 0.082), per(r, 0.022), st.elmo));
    l.push(sfera(inTesta([-0.1, -0.055, 0]), per(verso(piu(tf, per(tu, 0.9))), 0.06), per(tu, 0.06), per(r, 0.1), st.elmo));
    if (st.cresta) l.push(sfera(inTesta([-0.012, 0.075, 0]), per(tf, H * 1.2), per(tu, H * 1.75), per(r, 0.036), { ...st.cresta, trama: (x, y, _z, b) => per(b, Math.floor(Math.atan2(y, x) * 9) & 1 ? 1 : 0.84) }, (_x, y) => y > 0.35));
    if (st.pennacchio) { const q = inTesta([-0.02, 0.17, 0]), z = inTesta([-0.13, 0.27, 0]), w = inTesta([-0.25, 0.17, 0]); l.push(tubo(q, z, 0.025, 0.05, st.pennacchio), palla(z, 0.05, st.pennacchio), tubo(z, w, 0.05, 0.015, st.pennacchio)); }
  }
  if (st.collo) l.push(sfera(nel(spalle, [0, 0.01, 0]), per(f, 0.18), per(u, 0.1), per(r, 0.27), st.collo));
  // Mantello, sulla schiena e sulla groppa.
  if (st.mantello) {
    const a = nel(spalle, [-0.07, 0.03, 0]), z = nel(B, st.mantelloCorto ? [-0.25, -0.1, 0] : [-0.34, -0.12, 0]), lc = st.mantelloCorto ? 0.24 : 0.3;
    l.push(tubo(z, a, lc, 0.17, st.mantello, f, 0.32), sfera(nel(spalle, [0, 0.0, 0]), per(f, 0.17), per(u, 0.085), per(r, 0.235), st.mantello), palla(nel(spalle, [0.13, 0.02, 0.1]), 0.032, OTTONE));
  }
  // Braccia. Le mani sono date dalla spalla, negli assi del busto.
  const mani: V[] = [];
  for (const [s, m] of [[1, p.manoD], [-1, p.manoS]] as [number, V][]) {
    const sp = nel(spalle, [0, -0.02, 0.215 * largo * s]), meta = s < 0 && (st.arma === 'asciona' || st.dueMani) && !perso ? piu(mani[0], per(verso(p.arma), 0.34)) : nel(sp, m), [go, ma] = piegato(sp, meta, 0.29, 0.27, nel([0, 0, 0], [-0.5, -0.8, 0.55 * s]));
    l.push(palla(sp, 0.082, st.petto), tubo(sp, tra(sp, go, 0.6), 0.08, 0.074, st.petto), tubo(sp, go, 0.062, 0.055, manica), palla(go, 0.055, manica), tubo(go, tra(go, ma, 0.86), 0.056, 0.047, manica), tubo(tra(go, ma, 0.74), tra(go, ma, 0.86), 0.052, 0.052, st.avambraccio ? CUOIO : { colore: st.orlo && st.barba ? st.orlo : ORO }), palla(ma, 0.05, pelle));
    mani.push(ma);
  }
  // La borsa dei sassi a tracolla.
  if (st.borsa) {
    l.push(sfera(nel(B, [0.02, -0.02, -0.22]), per(f, 0.1), per(u, 0.11), per(r, 0.06), CUOIO), tubo(nel(B, [0.02, 0.06, -0.2]), nel(spalle, [0.1, 0.02, 0.12]), 0.018, 0.018, CUOIO));
  }
  if (st.faretra) {
    // La faretra dell'arciere, sul fianco destro: resta addosso anche a chi cade.
    const a = nel(B, [-0.12, -0.24, 0.2]), z = nel(B, [0.03, 0.14, 0.22]);
    l.push(tubo(a, z, 0.05, 0.066, CUOIO), tubo(tra(a, z, 0.84), tra(a, z, 0.95), 0.069, 0.069, OTTONE));
    for (const k of [-1, 0, 1]) l.push(tubo(piu(z, [0, 0, 0.025 * k]), piu(tra(a, z, 1.28), [0.012 * k, 0, 0.03 * k]), 0.009, 0.018, k ? LINO : manica));
  }
  const [md, ms] = mani, cade = (v: V, lontano: V): V => tra(v, lontano, perso);
  const d = verso(tra(verso(p.arma), [0.2, 0.02, 1], perso)), dl = perpendicolare(d, perso > 0.5 ? [0, 0, 1] : [0, 1, 0]);
  if (st.attrezzo) l.push(...st.attrezzo({ md, ms, B, spalle, f, u, r, d, nel }));
  if (st.arma === 'spatha') {
    const o = cade(md, [0.3, 0.05, 0.55]);
    const piatto = croce(d, dl);
    l.push({ forma: 'scatola', c: piu(o, per(d, 0.45)), X: per(dl, 0.026), Y: per(d, 0.38), Z: per(piatto, 0.008), k: 1, m: LAMA }, tubo(piu(o, per(d, 0.83)), piu(o, per(d, 0.91)), 0.024, 0.004, LAMA));
    l.push({ forma: 'scatola', c: piu(o, per(d, 0.065)), X: per(dl, 0.06), Y: per(d, 0.014), Z: per(piatto, 0.022), k: 1, m: OTTONE }, tubo(piu(o, per(d, -0.07)), piu(o, per(d, 0.06)), 0.018, 0.018, CUOIO), palla(piu(o, per(d, -0.085)), 0.03, OTTONE));
  } else if (st.arma === 'lancia') {
    const o = cade(md, [0.2, 0.04, 0.6]), av = 1.15, die = 0.95;
    l.push(tubo(piu(o, per(d, -die)), piu(o, per(d, av)), 0.017, 0.015, LEGNO), tubo(piu(o, per(d, av)), piu(o, per(d, av + 0.07)), 0.022, 0.036, FERRO), tubo(piu(o, per(d, av + 0.07)), piu(o, per(d, av + 0.27)), 0.036, 0.004, LAMA));
  } else if (st.arma === 'forca') {
    // Forca da fieno: tre rebbi di ferro.
    const o = cade(md, [0.2, 0.04, 0.6]), la = croce(d, dl), q = (a: number, b: number) => piu(piu(o, per(d, a)), per(la, b));
    l.push(tubo(piu(o, per(d, -0.8)), piu(o, per(d, 0.85)), 0.02, 0.019, LEGNO), tubo(q(0.87, -0.12), q(0.87, 0.12), 0.018, 0.018, FERRO));
    for (const s of [-1, 0, 1]) l.push(tubo(q(0.87, 0.12 * s), q(1.2, 0.13 * s), 0.018, 0.004, LAMA));
  } else if (st.arma === 'asciona') {
    // La grande ascia dei Variaghi, a due mani.
    const o = cade(md, [0.3, 0.05, 0.55]), taglio = perso > 0.5 ? dl : perpendicolare(d, [0.6, -1, 0]), piatto = croce(d, taglio), testa = piu(o, per(d, 0.92));
    l.push(tubo(piu(o, per(d, -0.3)), piu(o, per(d, 1.0)), 0.02, 0.022, LEGNO), { forma: 'scatola', c: piu(testa, per(taglio, 0.03)), X: per(taglio, 0.08), Y: per(d, 0.045), Z: per(piatto, 0.026), k: 1, m: FERRO });
    l.push(sfera(piu(testa, per(taglio, 0.1)), per(taglio, 0.17), per(d, 0.2), per(piatto, 0.015), LAMA, (x) => x > -0.25));
  } else if (st.arma === 'martello') {
    const o = cade(md, [0.3, 0.05, 0.55]), taglio = perso > 0.5 ? dl : perpendicolare(d, [0.6, -1, 0]), testa = piu(o, per(d, 0.6));
    l.push(tubo(piu(o, per(d, -0.16)), piu(o, per(d, 0.66)), 0.019, 0.022, LEGNO), tubo(piu(testa, per(taglio, -0.11)), piu(testa, per(taglio, 0.1)), 0.058, 0.058, FERRO), tubo(piu(testa, per(taglio, -0.11)), piu(testa, per(taglio, -0.24)), 0.045, 0.004, LAMA));
  } else if (st.arma === 'scettro') {
    const o = cade(md, [0.3, 0.05, 0.5]);
    l.push(tubo(piu(o, per(d, -0.2)), piu(o, per(d, 0.42)), 0.018, 0.018, { ...OTTONE, colore: ORO }), palla(piu(o, per(d, 0.46)), 0.05, { colore: rgb('#b02030'), lucido: 0.6 }), palla(piu(o, per(d, 0.53)), 0.024, { ...OTTONE, colore: ORO }));
  } else if (st.arma === 'clava') {
    // Mazza nodosa, più grossa in cima.
    const o = cade(md, [0.35, 0.07, 0.55]), legno: Materia = { colore: rgb('#7c5630'), trama: (x, y, z, b) => per(b, 0.86 + 0.18 * Math.sin(Math.atan2(z, x) * 5 + y * 3)) };
    l.push(tubo(piu(o, per(d, -0.1)), piu(o, per(d, 0.3)), 0.024, 0.036, legno), tubo(piu(o, per(d, 0.3)), piu(o, per(d, 0.68)), 0.036, 0.078, legno), palla(piu(o, per(d, 0.69)), 0.078, legno));
    const la = croce(d, dl);
    for (const [q, a] of [[0.46, 0], [0.55, 2.1], [0.6, 4.2], [0.66, 1], [0.66, 3.4]]) l.push(palla(piu(piu(o, per(d, q)), piu(per(dl, 0.07 * Math.cos(a)), per(la, 0.07 * Math.sin(a)))), 0.024, FERRO));
  } else if (st.arma === 'ascia') {
    // Ascia barbuta: la lama guarda dove va il colpo.
    const o = cade(md, [0.3, 0.05, 0.55]), taglio = perso > 0.5 ? dl : perpendicolare(d, [0.6, -1, 0]), piatto = croce(d, taglio), testa = piu(o, per(d, 0.52));
    l.push(tubo(piu(o, per(d, -0.16)), piu(o, per(d, 0.6)), 0.018, 0.021, LEGNO), { forma: 'scatola', c: piu(testa, per(taglio, 0.03)), X: per(taglio, 0.075), Y: per(d, 0.04), Z: per(piatto, 0.024), k: 1, m: FERRO });
    l.push(sfera(piu(testa, piu(per(taglio, 0.09), per(d, -0.03))), per(taglio, 0.13), per(d, 0.145), per(piatto, 0.014), LAMA, (x) => x > -0.25));
  } else if (st.arma === 'fionda') {
    // Due corde e la sacca; `corda` dice se il sasso c'è ancora.
    const o = cade(md, [0.3, 0.03, 0.4]), la = perpendicolare(d, [0, 1, 0.3]), sacca = piu(o, per(d, 0.5)), filo: Materia = { colore: rgb('#c8b48a') };
    for (const s of [1, -1]) l.push(tubo(o, piu(sacca, per(la, 0.03 * s)), 0.011, 0.011, filo));
    l.push(sfera(sacca, per(d, 0.06), per(la, 0.045), per(croce(d, la), 0.045), CUOIO));
    if (p.corda > 0.5 && !perso) l.push(palla(piu(sacca, per(d, 0.02)), 0.05, { colore: rgb('#9a948c') }));
  } else if (st.arma === 'arco') {
    // Arco composito: si tiene con la sinistra, la destra tira la corda.
    const o = cade(ms, [0.45, 0.05, -0.4]), av = perso > 0.5 ? ([0, 0, 1] as V) : verso(p.arma), su = perso > 0.5 ? ([1, 0, 0] as V) : perpendicolare(av, nel([0, 0, 0], [0, 1, 0.25]));
    const t = p.corda, osso: Materia = { colore: rgb('#7a4a24'), lucido: 0.25 };
    const punti: [number, number][] = [[0, 0.03], [0.2, 0.02], [0.4, -0.08 - t * 0.12], [0.56 - t * 0.05, -0.13 - t * 0.16], [0.64 - t * 0.07, -0.08 - t * 0.17]];
    for (const s of [1, -1]) for (let i = 1; i < punti.length; i++) { const q = (n: number) => piu(o, piu(per(su, punti[n][0] * s), per(av, punti[n][1]))); l.push(tubo(q(i - 1), q(i), 0.023 - i * 0.002, 0.021 - i * 0.002, i > 3 ? LINO : osso)); }
    const nocca = t > 0.02 && !perso ? md : piu(o, per(av, -0.12)), filo: Materia = { colore: rgb('#e6dfcc') };
    for (const s of [1, -1]) l.push(tubo(piu(o, piu(per(su, punti[4][0] * s), per(av, punti[4][1]))), nocca, 0.008, 0.008, filo));
    if (t > 0.02 && !perso) { const punta = piu(o, per(av, 0.16)); l.push(tubo(md, punta, 0.011, 0.011, LINO), tubo(punta, piu(punta, per(av, 0.08)), 0.022, 0.003, FERRO)); }
  }
  if (st.scudo) {
    const n = perso > 0.5 ? ([0.1, 1, 0] as V) : verso(piu(piu(per(f, p.scudo[0]), per(u, p.scudo[1])), per(r, p.scudo[2])));
    const su = perpendicolare(verso(n), perso > 0.5 ? [1, 0, 0] : [0, 1, 0]), la = croce(verso(n), su);
    const c = cade(piu(ms, per(verso(n), 0.07)), [0.35, 0.05, -0.62]);
    l.push(sfera(c, per(verso(n), 0.055), per(su, st.scudo.alto), per(la, st.scudo.largo), st.scudo.m, st.scudo.taglio), sfera(piu(c, per(verso(n), 0.05)), per(verso(n), 0.055), per(su, 0.085), per(la, 0.085), st.scudo.umbone ?? OTTONE));
  } else if (st.arma === 'spatha') l.push(tubo(nel(B, [0.02, 0.05, -0.2]), nel(B, [-0.35, -0.42, -0.24]), 0.028, 0.024, CUOIO));
  return l;
}


/** Altezza del bacino di chi monta; il carro si guida in piedi. */
const SELLA = { cavallo: 1.42, cammello: 2.12 } as const;
/** Guardia di ogni unità, da cui partono tutte le altre pose. */
function guardia(st: Stile): Posa {
  const A: Posa = { ...FERMO };
  if (st.arma === 'lancia' || st.arma === 'forca') Object.assign(A, st.monta ? { manoD: [0.12, -0.32, 0.12], manoS: [0.24, -0.3, -0.03], arma: [0.95, 0.24, 0.06], scudo: [0.45, 0.05, -0.9] } : { manoD: [0.1, -0.36, 0.13], arma: [1, 0.06, 0.03], scudo: [0.95, 0.03, -0.25] });
  if (st.arma === 'arco') Object.assign(A, { manoD: [0.2, -0.38, -0.05], manoS: [0.28, -0.33, 0.0], arma: [0.75, -0.35, -0.3], scudo: [1, 0, 0] });
  if (st.arma === 'clava') Object.assign(A, { manoD: [0.2, -0.36, 0.08], arma: [0.45, 0.85, 0.2] });
  if (st.arma === 'asciona') Object.assign(A, { manoD: [0.2, -0.42, 0.02], arma: [0.35, 0.72, -0.5], gira: 0.25 });
  if (st.arma === 'scettro') Object.assign(A, { manoD: [0.26, -0.28, 0.06], manoS: [0.14, -0.44, 0.02], arma: [0.3, 1, 0.1] });
  if (st.arma === 'ascia' || st.arma === 'martello') Object.assign(A, { manoD: [0.22, -0.36, 0.08], arma: [0.6, 0.75, 0.2] });
  if (st.arma === 'fionda') Object.assign(A, { manoD: [0.12, -0.46, 0.1], manoS: [0.16, -0.46, -0.04], arma: [0.12, -1, 0.05], corda: 1 });
  if (st.monta && st.arma === 'spatha') Object.assign(A, { manoD: [0.2, -0.36, 0.1], manoS: [0.3, -0.34, 0.08], arma: [0.35, 0.95, 0.12], scudo: [1, 0, 0] });
  if (st.monta === 'cavallo' || st.monta === 'cammello') { const h = SELLA[st.monta]; Object.assign(A, { bacino: [0, h, 0], piedeD: [0.14, h - 0.8, 0.36], piedeS: [0.14, h - 0.8, -0.36] }); }
  return A;
}

/** Il tiro con l'arco, a piedi, in sella o dal carro. */
function tiro(t: number, g: Posa, fianco: Partial<Posa>): Posa {
  // Arciere: incocca, si gira di fianco, tende, scocca.
  const mira = { ...fianco, manoS: [0.28, 0.06, -0.3] as V, arma: [1, 0.12, 0] as V };
  return chiavi(t, [
    [0, {}],
    [0.14, { gira: 0.4, manoD: [0.0, -0.44, 0.1], manoS: [0.36, -0.2, -0.04], arma: [0.95, -0.1, 0] }],
    [0.26, { ...mira, manoD: [0.3, 0.02, -0.42], corda: 0.1 }],
    [0.44, { ...mira, manoD: [0.13, 0.08, -0.05], corda: 1 }],
    [0.5, { ...mira, manoD: [0.12, 0.08, -0.03], corda: 1 }],
    [0.525, { ...mira, manoD: [0.02, 0.1, 0.12], corda: 0 }],
    [0.66, { ...mira, manoD: [-0.02, 0.08, 0.14], corda: 0 }],
    [1, {}]], g);
}

export function posa(st: Stile, az: AzioneId, t: number): Posa {
  const g = guardia(st), onda = Math.sin(t * TAU);
  if (az === 'idle' || az === 'death') {
    const r = az === 'idle' ? onda : 0;
    return { ...g, bacino: piu(g.bacino, [0, -0.008 + 0.008 * r, 0]), china: g.china + 0.02 * r, gira: g.gira + 0.05 * Math.sin(t * TAU + 1), testa: 0.03 * r, manoD: piu(g.manoD, [0, 0.014 * r, 0]), manoS: piu(g.manoS, [0, 0.012 * r, 0]), arma: piu(g.arma, [0, 0.04 * r, 0]) };
  }
  if (st.monta) {
    const su = az === 'walk' ? 0.035 * Math.cos(t * TAU * 2) : 0, b = { ...g, bacino: piu(g.bacino, [0, su * 1.5, 0]) };
    if (az === 'walk') return { ...b, china: 0.12 + 0.03 * Math.cos(t * TAU * 2 + 0.8), manoD: piu(g.manoD, [0, 0.02 * Math.cos(t * TAU * 2 + 1), 0]) };
    if (st.arma === 'arco') return tiro(t, b, { gira: 1.0, china: 0.02 });
    if (st.arma === 'spatha') return chiavi(t, [
      // Fendente di sciabola, dall'alto sul fianco destro.
      [0, {}], [0.32, { china: -0.06, gira: 0.5, manoD: [-0.12, 0.34, 0.18], arma: [-0.5, 0.85, 0.2] }], [0.5, { china: 0.34, gira: -0.2, pende: 0.2, manoD: [0.44, -0.08, 0.2], arma: [0.85, -0.5, 0.2] }],
      [0.63, { china: 0.36, gira: -0.35, pende: 0.2, manoD: [0.2, -0.42, 0.2], arma: [0.1, -0.95, 0.2] }], [1, {}]], b);
    // Colpo di lancia dall'alto verso il basso.
    return chiavi(t, [[0, {}], [0.32, { china: -0.1, gira: 0.55, manoD: [-0.14, 0.24, 0.16], arma: [0.95, -0.12, -0.05] }], [0.5, { china: 0.38, gira: -0.4, pende: 0.12, manoD: [0.46, 0.0, 0.05], arma: [0.88, -0.46, 0.08] }], [0.62, { china: 0.36, gira: -0.36, pende: 0.12, manoD: [0.43, -0.02, 0.05], arma: [0.88, -0.46, 0.08] }], [1, {}]], b);
  }
  if (az === 'walk') {
    const d = piede(t, 0.43, 0.14, 0.1), s = piede(t + 0.5, 0.43, 0.14, -0.1), sw = Math.cos(t * TAU);
    return { ...g, bacino: [0.02, 0.85 + 0.024 * Math.cos(t * TAU * 2 + Math.PI), 0.012 * Math.sin(t * TAU)], china: 0.11, gira: -0.12 * sw, piedeD: d.p, piedeS: s.p, puntaD: d.punta, puntaS: s.punta,
      manoD: piu(g.manoD, [-0.09 * sw, 0.02 * Math.abs(sw), 0]), manoS: piu(g.manoS, [0.035 * sw, 0, 0]), arma: piu(g.arma, [0, 0.07 * sw, 0]) };
  }
  const affondo: Partial<Posa> = { bacino: [0.14, 0.8, 0], piedeS: [0.4, 0, -0.13], piedeD: [-0.26, 0, 0.14], puntaD: 0.7 };
  if (['clava', 'ascia', 'asciona', 'martello'].includes(st.arma)) return chiavi(t, [
    // Dall'alto in basso, con tutto il peso.
    [0, {}],
    [0.33, { bacino: [-0.07, 0.89, 0], china: -0.2, gira: 0.45, manoD: [-0.12, 0.34, 0.06], arma: [-0.75, 0.6, 0.05], manoS: [0.34, -0.14, 0.0] }],
    [0.5, { ...affondo, china: 0.42, gira: -0.35, manoD: [0.5, -0.16, -0.06], arma: [0.86, -0.5, -0.08], manoS: [0.14, -0.3, -0.12] }],
    [0.63, { ...affondo, bacino: [0.14, 0.77, 0], china: 0.5, gira: -0.45, manoD: [0.4, -0.38, -0.1], arma: [0.6, -0.78, -0.15], manoS: [0.12, -0.3, -0.12] }],
    [1, {}]], g);
  if (st.arma === 'fionda') {
    const lato: Partial<Posa> = { gira: 0.55, piedeS: [0.22, 0, -0.12], piedeD: [-0.2, 0, 0.13], manoS: [0.4, -0.02, -0.12] };
    const p = chiavi(t, [
      [0, {}],
      [0.12, { ...lato, manoD: [0.02, 0.3, 0.12] }],
      [0.4, { ...lato, china: -0.08, manoD: [-0.06, 0.36, 0.12] }],
      [0.5, { ...affondo, bacino: [0.1, 0.84, 0], china: 0.22, gira: -0.35, manoD: [0.44, 0.18, 0.0], manoS: [0.1, -0.3, -0.12], arma: [1, 0.15, 0] }],
      [0.64, { ...affondo, bacino: [0.1, 0.83, 0], china: 0.3, gira: -0.5, manoD: [0.4, -0.28, -0.12], manoS: [0.1, -0.3, -0.12], arma: [0.7, -0.75, -0.2] }],
      [1, {}]], g);
    // Due giri sopra la testa, poi il lancio.
    if (t > 0.08 && t < 0.5) { const u = morbido(0.08, 0.16, t) * (1 - morbido(0.47, 0.5, t)), a = ((0.5 - t) / 0.4) * TAU * 2; p.arma = tra(p.arma, [Math.cos(a), 0.2, Math.sin(a)], u); }
    p.corda = t < 0.5 || t > 0.9 ? 1 : 0;
    return p;
  }
  if (st.arma === 'spatha') return chiavi(t, [
    [0, {}],
    [0.32, { bacino: [-0.05, 0.88, 0.02], china: -0.08, gira: 0.7, manoD: [-0.16, 0.26, 0.2], arma: [-0.45, 0.85, 0.25], manoS: [0.34, -0.2, 0.02] }],
    [0.5, { ...affondo, china: 0.3, gira: -0.5, manoD: [0.5, -0.12, -0.02], arma: [0.95, -0.25, -0.2], manoS: [0.18, -0.3, -0.1] }],
    [0.63, { ...affondo, china: 0.32, gira: -0.65, manoD: [0.34, -0.4, -0.16], arma: [0.6, -0.55, -0.6], manoS: [0.16, -0.3, -0.1] }],
    [1, {}]], g);
  if (st.arma === 'lancia' || st.arma === 'forca') return chiavi(t, [
    [0, {}],
    [0.33, { bacino: [-0.09, 0.87, 0], china: 0.0, gira: 0.6, manoD: [-0.3, -0.2, 0.12], arma: [1, 0.03, -0.06], manoS: [0.36, -0.24, 0.04] }],
    [0.5, { ...affondo, china: 0.27, gira: -0.35, manoD: [0.5, -0.14, 0.02], arma: [1, 0.0, -0.03] }],
    [0.6, { ...affondo, china: 0.27, gira: -0.35, manoD: [0.5, -0.15, 0.02], arma: [1, 0.0, -0.03] }],
    [1, {}]], g);
  return tiro(t, g, { gira: 1.0, china: 0.02, testa: 0, piedeS: [0.2, 0, -0.1], piedeD: [-0.2, 0, 0.12] });
}

/** Tutti i solidi di un'unità, girata nella direzione `dir` (0-15, 0 est, in senso orario). `t` da 0 a 1. */
export const figura = (id: UnitaId, az: AzioneId, t: number, dir: number): Solido[] => figuraDi(stile(id), az, t, dir);
/** Lo stesso, dato l'aspetto; `mezzo`: mezza falcata del cavallo, in metri. */
export function figuraDi(st: Stile, az: AzioneId, t: number, dir: number, mezzo = 0.5): Solido[] {
  const vicino = dir > 4 && dir < 12 ? -1 : 1; // il cavaliere cade verso chi guarda
  let l: Solido[];
  if (st.monta === 'cavallo' || st.monta === 'cammello') {
    const alto = SELLA[st.monta] - 1.42, bestiaDi = st.monta === 'cammello' ? cammello : cavallo;
    const fermi: V[] = [[0.44, 0, 0.14], [0.4, 0, -0.14], [-0.6, 0, 0.15], [-0.52, 0, -0.15]];
    // Trotto: le zampe si muovono in diagonale. Il cammello ambia: prima un fianco, poi l'altro.
    const fase = st.monta === 'cammello' ? [0, 0.5, 0.12, 0.62] : [0, 0.5, 0.5, 0];
    const zoccoli: V[] = az === 'walk' ? fase.map((q, i) => piu(piede(t + q, mezzo, i < 2 ? 0.22 : 0.16, 0).p, [fermi[i][0] + (i < 2 ? 0.02 : 0.03), 0, fermi[i][2]])) : fermi;
    const lento = Math.sin(t * TAU), su = az === 'walk' ? 0.035 * Math.cos(t * TAU * 2) : az === 'attack' ? -0.03 * morbido(0.3, 0.5, t) * (1 - morbido(0.6, 0.95, t)) : 0;
    const p: PosaCavallo = { su, testa: az === 'walk' ? 0.35 * Math.cos(t * TAU * 2 + 0.6) : az === 'idle' ? 0.5 * lento : 0.3 * lento, zoccoli, coda: az === 'walk' ? 0.6 * Math.sin(t * TAU) : lento };
    if (az === 'death') {
      // Le zampe cedono, poi il cavallo cade sul fianco e sbalza il cavaliere.
      const cede = morbido(0, 0.45, t), cade = morbido(0.22, 0.72, t), vola = morbido(0.25, 0.85, t);
      p.su = -0.3 * cede;
      p.testa = 1.5 * cede * (1 - cade) - 2.2 * cade;
      p.zoccoli = fermi.map((z, i) => piu(z, [(i < 2 ? 0.26 : -0.16) * cade - (i < 2 ? 0.12 : 0) * cede * (1 - cade), 0.16 * cade * (i % 2 ? 1.6 : 0.4), 0]));
      const bestia = ROTOLA(bestiaDi(p, st), [0, 0.3, 0], 'x', 1.45 * cade * vicino, [0, -0.06 * cade, -0.35 * cade * vicino]);
      const g = guardia(st), perso = morbido(0.35, 0.75, t), pu: Posa = { ...g, bacino: [0, 0.95, 0], piedeD: tra([0.14, 0.15, 0.36], [0.05, 0.12, 0.2], vola), piedeS: tra([0.14, 0.15, -0.36], [0.2, 0.1, -0.16], vola), manoD: tra(g.manoD, [0.1, 0.35, 0.3], vola), manoS: tra(g.manoS, [0.1, 0.25, -0.35], vola) };
      const uo = uomo(pu, { ...st, scudo: undefined, arma: 'nessuna' }, vola < 0.35), armi = uomo({ ...pu, bacino: [0, 1.42 + alto * (1 - perso) - 0.3 * cede, 0] }, st, vola < 0.35, perso).slice(uo.length);
      // Le armi finiscono a terra accanto a lui, dalla parte di chi guarda.
      const aTerra = armi.map((o) => ({ ...o, c: piu(o.c, [0.35 * perso, 0, (st.monta === 'cammello' ? 1.2 : 0.75) * vicino * perso]) }));
      l = [...bestia, ...aTerra, ...ROTOLA(uo, [0, 0.95, 0], 'z', 1.5 * vola, [0.3 * vola, 0.47 + alto * (1 - vola) - 0.3 * cede * (1 - vola) - 1.27 * vola + 0.3 * Math.sin(Math.PI * vola), (st.monta === 'cammello' ? 1.35 : 0.72) * vola * vicino])];
    } else l = [...bestiaDi(p, st), ...uomo(posa(st, az, t), st, true)];
  } else if (az === 'death') {
    // Colpito: barcolla, le ginocchia cedono, cade di schiena e lascia le armi.
    const g = posa(st, 'death', 0), colpo = morbido(0, 0.16, t), cede = morbido(0.12, 0.5, t), giu = morbido(0.28, 0.74, t), perso = morbido(0.3, 0.7, t);
    const rimbalzo = 0.05 * Math.sin(Math.PI * morbido(0.72, 0.92, t));
    const p: Posa = { ...g, china: g.china - 0.28 * colpo + 0.25 * cede, gira: 0.35 * colpo, testa: 0.4 * colpo * (1 - giu) - 0.2 * giu, bacino: [-0.05 * colpo, 0.9 - 0.2 * cede * (1 - giu), 0],
      piedeD: tra(g.piedeD, [0.08, 0.02, 0.2], giu), piedeS: tra(g.piedeS, [0.3, 0.12, -0.13], giu), manoD: tra(tra(g.manoD, [0.16, 0.1, 0.32], colpo), [-0.02, 0.12, 0.46], giu), manoS: tra(tra(g.manoS, [0.2, -0.05, -0.3], colpo), [0.03, -0.18, -0.46], giu) };
    const corpo = uomo(p, { ...st, scudo: undefined, arma: 'nessuna' }, false);
    // Le armi cadono per conto loro: si prendono da un uomo ancora in piedi, e scivolano a terra.
    const armato = uomo(p, st, false, perso), armi = armato.slice(corpo.length);
    l = [...ROTOLA(corpo, [-0.05, 0.08, 0], 'z', 1.5 * giu, [0.32 * giu, 0.06 * giu + rimbalzo, 0]), ...armi];
  } else l = uomo(posa(st, az, t), st, false);
  const a = (dir * Math.PI) / 8, c = Math.cos(a), s = Math.sin(a), g = (v: V): V => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
  return l.map((o) => ({ ...o, c: g(o.c), X: g(o.X), Y: g(o.Y), Z: g(o.Z) }));
}

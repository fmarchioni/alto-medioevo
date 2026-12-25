// La gente della città: contadini, donne, boscaiolo, monaco, nobili, mercante con l'asino, carretti, e i soldati e le fazioni che vi
// passano. Disegno e animazioni originali. I nomi sono quelli degli sprite della città (src/ui/citta/atlanti-aoe.ts).
// `t` da 0 a 1 è un giro: due passi, o un colpo di chi lavora. Spazio: x avanti, y in alto, z a destra, metri.
import { cavallo, sposta, type PosaCavallo } from './bestie.ts';
import { chiavi, figuraDi, posa, uomo, type Posa } from './figure.ts';
import { QUERCIA, ruota, scatola, smontato } from './macchine.ts';
import { CUOIO, FERRO, LAMA, LEGNO, LINO, ORO, OTTONE, PANNA, TAU, palla, pelo, perpendicolare, piede, rgb, sfera, stoffa, tubo, tunica, type Corpo, type Stile } from './mattoni.ts';
import { stile } from './popoli.ts';
import { SQUADRA, croce, disegna, dot, meno, per, piu, tra, verso, type Materia, type Solido, type V } from './render.ts';
import { tinta } from './disegna.ts';

// ---- Stoffe e roba ----------------------------------------------------------------
const CHIARA = rgb('#e0a882'), OLIVA = rgb('#c08a62'), CASTANO = rgb('#5c3c22'), SCURO = rgb('#2c1e16'), BIONDO = rgb('#b98a44');
const PAGLIA: Materia = { colore: rgb('#d8b460') };
const vimini: Materia = { colore: rgb('#b98a4c'), trama: (x, y, z, b) => per(b, (Math.floor(Math.atan2(z, x) * 5) + Math.floor(y * 4)) & 1 ? 1.08 : 0.72) };
const corteccia: Materia = { colore: rgb('#7a5230'), trama: (x, y, z, b) => (Math.abs(y) > 0.985 ? rgb('#dcb67c') : per(b, 0.84 + 0.2 * Math.sin(Math.atan2(z, x) * 7 + Math.sin(y * 9)))) };
const corda: Materia = { colore: rgb('#d2bf92') };
/** Veste lunga: pieghe, orlo, e davanti il grembiule (o il pannello ricamato). */
const veste = (c: V, orlo: V, davanti?: V): Materia => ({ colore: c, trama: (x, y, z, b) => {
  const a = Math.atan2(z, x), piega = 0.86 + 0.16 * Math.cos(a * 11);
  if (davanti && Math.abs(a) < 0.62 && y > -0.86) return per(davanti, Math.abs(a) > 0.55 ? 0.8 : 0.93 + 0.08 * Math.cos(a * 16));
  return y < -0.9 ? orlo : per(b, piega);
} });
const busto = (c: V, davanti?: V): Materia => ({ colore: c, trama: (x, _y, z, b) => { const a = Math.atan2(z, x); return davanti && Math.abs(a) < 0.5 ? davanti : per(b, 0.92 + 0.1 * Math.cos(a * 7)); } });
const nudo = (c: V): Materia => ({ colore: c, trama: (x, y, z, b) => per(b, x > 0.2 && Math.abs(z) < 0.05 ? 0.84 : x > 0.2 && y < 0.3 && Math.abs(((y + 1) * 2.4) % 1) < 0.12 ? 0.9 : 1) });

// ---- Attrezzi ---------------------------------------------------------------------
/** Cesta aperta, piena di roba colorata. */
function cesta(c: V, r: number, pieno: V[]): Solido[] {
  const l = [tubo(piu(c, [0, -0.1, 0]), piu(c, [0, 0.08, 0]), r * 0.76, r, vimini), tubo(piu(c, [0, 0.07, 0]), piu(c, [0, 0.105, 0]), r * 1.06, r * 1.06, { colore: rgb('#8e6430') })];
  for (let i = 0; i < 8; i++) { const a = i * 2.4, q = r * 0.62 * Math.sqrt((i + 0.4) / 8); l.push(palla(piu(c, [q * Math.cos(a), 0.12 + (i < 3 ? 0.03 : 0), q * Math.sin(a)]), r * 0.36, { colore: pieno[i % pieno.length] })); }
  return l;
}
const ERBE = [rgb('#7fa03a'), rgb('#96b048'), rgb('#b8442e')], SPIGHE = [rgb('#d9b04c'), rgb('#c4983a'), rgb('#e6c668')];
/** Zappa: il ferro guarda in basso quando il manico è disteso. */
const zappa = ({ md, d }: Corpo): Solido[] => {
  const giu = perpendicolare(d, [0.1, -1, 0]), la = croce(d, giu), cima = piu(md, per(d, 1.0));
  return [tubo(piu(md, per(d, -0.22)), cima, 0.02, 0.02, LEGNO), tubo(piu(cima, per(giu, -0.05)), piu(cima, per(giu, 0.05)), 0.035, 0.035, FERRO), { forma: 'scatola', c: piu(piu(cima, per(giu, 0.13)), per(d, -0.02)), X: per(la, 0.085), Y: per(giu, 0.11), Z: per(d, 0.014), k: 1, m: LAMA }];
};
/** Scure da boscaiolo, manico lungo. */
const scure = ({ md, d }: Corpo): Solido[] => {
  const ta = perpendicolare(d, [0.5, -1, -0.25]), pi = croce(d, ta), testa = piu(md, per(d, 0.66));
  return [tubo(piu(md, per(d, -0.16)), piu(md, per(d, 0.74)), 0.02, 0.022, LEGNO), { forma: 'scatola', c: piu(testa, per(ta, 0.02)), X: per(ta, 0.075), Y: per(d, 0.045), Z: per(pi, 0.03), k: 1, m: FERRO }, sfera(piu(testa, per(ta, 0.09)), per(ta, 0.1), per(d, 0.11), per(pi, 0.016), LAMA, (x) => x > -0.3)];
};
const bastone = (alto: number, ricurvo: boolean) => ({ md }: Corpo): Solido[] => {
  const giu: V = [md[0] + 0.05, 0.02, md[2] + 0.02], su: V = [md[0] - 0.02, alto, md[2]], l = [tubo(giu, su, 0.018, 0.02, LEGNO)];
  // Il pastorale: un ricciolo in cima.
  if (ricurvo) for (let i = 0; i < 6; i++) { const q = (k: number): V => { const a = Math.PI - k * 0.75; return [su[0] + 0.085 + 0.085 * Math.cos(a), su[1] + 0.085 * Math.sin(a), su[2]]; }; l.push(tubo(q(i), q(i + 1), 0.02, 0.02, { ...OTTONE, colore: ORO })); }
  return l;
};
/** Fascio di tronchi sulla spalla destra. */
const tronchi = ({ spalle, f, u, r, nel }: Corpo): Solido[] => {
  const avanti = verso(piu(f, per(u, 0.12))), c = nel(spalle, [0.06, 0.15, 0.2]), l: Solido[] = [];
  for (const [y, z, k] of [[0, -0.065, 0.02], [0, 0.06, -0.05], [0.1, 0, 0.04], [0.09, 0.115, -0.02], [-0.015, 0.175, 0.05]]) { const o = piu(c, piu(piu(per(u, y), per(r, z)), per(avanti, k))); l.push(tubo(piu(o, per(avanti, -0.46)), piu(o, per(avanti, 0.48)), 0.06, 0.056, corteccia)); }
  for (const k of [-0.26, 0.28]) l.push(tubo(piu(piu(c, per(avanti, k)), piu(per(u, 0.04), per(r, 0.05))), piu(piu(c, per(avanti, k + 0.03)), piu(per(u, 0.04), per(r, 0.05))), 0.145, 0.145, corda, u, 0.82));
  return l;
};

// ---- Pose -------------------------------------------------------------------------
const PIEDI = 0.25; // il primo fotogramma ha i piedi quasi uniti: è anche quello di chi sta fermo
interface Andatura { mezzo?: number; alto?: number; china?: number; armato?: boolean }
/** La camminata di tutti i giorni: braccia che dondolano; `armato` tiene le mani in guardia. */
function cammina(st: Stile, t: number, { mezzo = 0.44, alto = 0.84, china = 0.07, armato = false }: Andatura = {}): Posa {
  const g = posa(st, 'idle', 0), q = t + PIEDI, d = piede(q, mezzo, 0.085, 0.1), s = piede(q + 0.5, mezzo, 0.085, -0.1), sw = Math.cos(q * TAU), a = 0.42 * mezzo;
  return { ...g, bacino: [0.02, alto + 0.02 * Math.cos(q * TAU * 2 + Math.PI), 0.012 * Math.sin(q * TAU)], china, gira: -0.12 * sw, piedeD: d.p, piedeS: s.p, puntaD: d.punta, puntaS: s.punta,
    manoD: armato ? piu(g.manoD, [-0.07 * sw, 0.015 * Math.abs(sw), 0]) : [0.05 - a * sw, -0.545, 0.02], manoS: armato ? piu(g.manoS, [0.035 * sw, 0, 0]) : [0.05 + a * sw, -0.545, -0.02], arma: piu(g.arma, [0, 0.06 * sw, 0]) };
}
/** La mano su un punto fermo: dal mondo agli assi del busto (con `gira` e `pende` a zero). */
const aMano = (p: Posa, m: V, s: 1 | -1, largo = 1): V => {
  const u: V = [Math.sin(p.china), Math.cos(p.china), 0], f: V = [u[1], -u[0], 0], v = meno(m, piu(p.bacino, per(u, 0.45)));
  return [dot(v, f), dot(v, u), v[2] - 0.215 * largo * s];
};

// ---- Vestiti ----------------------------------------------------------------------
const base = { pelle: CHIARA, capelli: CASTANO, taglio: 'corti', barba: 'corta', arma: 'nessuna', piedi: CUOIO, elmo: FERRO } as const;
const GRIGIO = stoffa(rgb('#6f6450')), panna = rgb('#e9dfc8');
const CONTADINO: Stile = { ...base, colore: rgb('#8a5c34'), orlo: rgb('#5e3e22'), petto: tunica(rgb('#8a5c34'), rgb('#6d4828')), manica: stoffa(rgb('#c9b48a')), gambe: GRIGIO, taglio: 'caschetto', capo: 'nudo' };
const SERVO: Stile = { ...base, pelle: OLIVA, colore: rgb('#6b5238'), orlo: OLIVA, petto: nudo(OLIVA), manica: nudo(OLIVA), gambe: stoffa(rgb('#58656c')), polpacci: { colore: OLIVA }, piedi: { colore: per(OLIVA, 0.92) }, calzoni: true, capo: 'nudo' };
const donna = (c: V, grembiule: V, st: Partial<Stile> = {}): Stile => ({ ...base, barba: 'no', donna: true, colore: c, orlo: panna, petto: busto(c, per(panna, 0.96)), manica: stoffa(panna), gonna: { r: 0.27, m: veste(c, per(c, 0.62), grembiule) }, capo: 'cuffia', elmo: stoffa(rgb('#c98a3a')), ...st });
const CONTADINA = donna(rgb('#9c4a36'), panna), PORTATRICE = donna(rgb('#5f7391'), rgb('#e6d9ba'), { capelli: BIONDO, capo: 'velo', elmo: stoffa(rgb('#4d6a86')) }), SPIGOLATRICE = donna(rgb('#94603a'), panna, { capo: 'velo', elmo: stoffa(rgb('#a8472e')) });
const BOSCAIOLO: Stile = { ...base, capelli: rgb('#7a4624'), barba: 'lunga', colore: rgb('#5f6b3c'), orlo: rgb('#3e4526'), petto: tunica(rgb('#5f6b3c'), rgb('#4a5430')), manica: stoffa(rgb('#5f6b3c')), avambraccio: CUOIO, collo: pelo(rgb('#8a6844')), gambe: stoffa(rgb('#5a4630')), capo: 'cappuccio', elmo: stoffa(rgb('#7d4a2a')) };
const MONACO: Stile = { ...base, colore: rgb('#6e4c30'), orlo: rgb('#54381f'), petto: stoffa(rgb('#6e4c30')), manica: stoffa(rgb('#6e4c30')), gonna: { r: 0.265, m: veste(rgb('#6e4c30'), rgb('#54381f')) }, collo: stoffa(rgb('#5d3f27')), capo: 'tonsura', attrezzo: (c) => {
  // Il cordone coi due capi che pendono, e il bastone.
  const a = c.nel(c.B, [0.155, 0.08, 0.05]);
  return [...bastone(1.62, true)(c), tubo(c.nel(c.B, [0, 0.05, 0]), c.nel(c.B, [0, 0.11, 0]), 0.175, 0.175, corda, c.f, 0.82), tubo(a, piu(a, [0.05, -0.42, 0.01]), 0.016, 0.02, corda), tubo(a, piu(a, [0.04, -0.34, 0.06]), 0.016, 0.02, corda), palla(c.nel(c.spalle, [0.16, -0.17, 0]), 0.035, { ...OTTONE, colore: ORO })];
} };
const ERMELLINO: Materia = { colore: rgb('#f2ece0'), trama: (x, y, z, b) => (Math.sin(Math.atan2(z, x) * 12) * Math.sin(y * 13) > 0.72 ? rgb('#2a2420') : b) };
const SIGNORE: Stile = { ...stile('re'), arma: 'nessuna', capelli: rgb('#6a4a30'), barba: 'corta', gonna: { r: 0.26, m: veste(SQUADRA, ORO, rgb('#e6d6a8')) } };
const DAMA: Stile = { ...base, barba: 'no', donna: true, capelli: BIONDO, taglio: 'lunghi', colore: SQUADRA, orlo: ORO, petto: busto(SQUADRA, rgb('#ecd9a0')), manica: stoffa(SQUADRA), gonna: { r: 0.36, m: veste(SQUADRA, ORO, rgb('#ecdca8')) }, collo: ERMELLINO, capo: 'diadema', elmo: { colore: SQUADRA } };
const MERCANTE: Stile = { ...base, pelle: OLIVA, capelli: SCURO, colore: SQUADRA, orlo: ORO, petto: busto(SQUADRA, ORO), manica: stoffa(SQUADRA), sottanaLunga: true, borsa: true, collo: pelo(rgb('#6e4c30')), capo: 'cappello', elmo: stoffa(rgb('#7a2e2a')) };
const CARRETTIERE: Stile = { ...base, colore: SQUADRA, orlo: rgb('#d8c08a'), petto: busto(SQUADRA), manica: stoffa(rgb('#cdbb92')), gambe: GRIGIO, capo: 'paglia', elmo: PAGLIA };
const SOLDATO: Stile = { ...stile('fante'), arma: 'lancia', petto: { colore: SQUADRA, trama: (x, y, z, b) => per(b, Math.abs((Math.atan2(z, x) * 4) % 1) < 0.18 || Math.abs((y * 3) % 1) < 0.14 ? 0.72 : 1) }, scudo: stile('fante-huskarl').scudo };
const SARACENO: Stile = { ...stile('fante-lanciere'), arma: 'spatha' };
const FRANCO: Stile = { ...stile('fante-huskarl'), arma: 'ascia', petto: { colore: SQUADRA, trama: (x, _y, z, b) => (Math.abs(Math.sin(Math.atan2(z, x) * 3)) < 0.16 ? PANNA : b) }, taglio: 'nodo', barba: 'baffi', capo: 'nudo', capelli: rgb('#a8642c') };
const BIZANTINO: Stile = { ...stile('fante-variago'), arma: 'spatha', scudo: stile('cav-catafratto').scudo, capelli: SCURO, barba: 'corta', taglio: 'corti', capo: 'punta', pennacchio: stoffa(SQUADRA) };
const BRIGANTE: Stile = { ...stile('brig-mazza'), arma: 'clava' };
const PESANTE: Stile = { ...stile('cav-cavaliere'), cavallo: { manto: rgb('#d8d2c6'), crine: rgb('#efeae0'), balza: false, barda: { colore: rgb('#efe9dc'), trama: (x, y, z, b) => per(b, 0.9 + 0.1 * Math.cos(x * 9 + z * 5 + y)) } }, mantello: stoffa(rgb('#efe9dc')), mantelloCorto: true };

// ---- Bestie da tiro e da soma --------------------------------------------------------
const ZAMPE: V[] = [[0.44, 0, 0.14], [0.4, 0, -0.14], [-0.6, 0, 0.15], [-0.52, 0, -0.15]];
/** Il cavallo al passo o al trotto: a due a due in diagonale. */
function andare(t: number, mezzo: number, alza: number): PosaCavallo {
  const q = t + PIEDI;
  return { su: 0.02 * Math.cos(q * TAU * 2), testa: 0.35 * Math.cos(q * TAU * 2 + 0.6), coda: 0.6 * Math.sin(q * TAU), zoccoli: [0, 0.5, 0.5, 0].map((f, i) => piu(piede(q + f, mezzo, alza, 0).p, [ZAMPE[i][0] + 0.02, 0, ZAMPE[i][2]])) };
}
function asino(t: number): Solido[] {
  const st: Stile = { ...MERCANTE, colore: rgb('#a8763e'), cavallo: { manto: rgb('#8d857a'), crine: rgb('#4a4038'), balza: false, nudo: true } }, p = andare(t, 0.46, 0.1), y = 1.06 + p.su, l = cavallo(p, st);
  const nuca: V = [0.92 - p.testa * 0.05, y + 0.58 + p.testa * 0.08, 0], muso: V = [1.27, y + 0.33 + p.testa * 0.1, 0];
  for (const s of [1, -1]) l.push(tubo(piu(nuca, [-0.02, 0.07, 0.06 * s]), piu(nuca, [-0.05, 0.24, 0.11 * s]), 0.035, 0.05, { colore: rgb('#7d756a') }), tubo(piu(nuca, [-0.05, 0.24, 0.11 * s]), piu(nuca, [-0.05, 0.38, 0.13 * s]), 0.05, 0.008, { colore: rgb('#5e564c') }));
  l.push(palla(muso, 0.082, { colore: rgb('#d8d0c2') }));
  // La soma: due ceste ai fianchi, un rotolo di stoffa e un sacco in cima, legati.
  for (const s of [1, -1]) l.push(tubo([0, y - 0.22, 0.4 * s], [0, y + 0.2, 0.38 * s], 0.2, 0.25, vimini, [1, 0, 0], 1.25), sfera([0, y + 0.2, 0.38 * s], [0.29, 0, 0], [0, 0.14, 0], [0, 0, 0.23], stoffa(s > 0 ? rgb('#b8442e') : rgb('#d9b04c'))), tubo([0.02, y + 0.3, 0.12 * s], [0.02, y - 0.24, 0.62 * s], 0.018, 0.018, corda));
  l.push(tubo([-0.38, y + 0.46, 0], [0.36, y + 0.46, 0], 0.17, 0.17, { colore: SQUADRA, trama: (_x, yy, _z, b) => (Math.abs(yy) > 0.97 ? PANNA : Math.abs(Math.abs(yy) - 0.55) < 0.08 ? corda.colore : b) }), sfera([-0.05, y + 0.68, 0], [0.22, 0, 0], [0, 0.14, 0], [0, 0, 0.17], LINO));
  return sposta(l, [0, 0, 0], 0.76);
}
function mercanteAsino(t: number): Solido[] {
  const p = cammina(MERCANTE, t, { mezzo: 0.4 }), z = 0.4;
  p.manoS = [0.26, -0.3, -0.12];
  const st: Stile = { ...MERCANTE, attrezzo: (c) => [...bastone(1.3, false)(c), tubo(c.ms, [0.8, 1.02, -0.3 - z], 0.012, 0.012, CUOIO)] };
  p.manoD = piu(p.manoD, [0.16, 0.14, 0.08]);
  return [...sposta(uomo(p, st, false), [0.1, 0, z]), ...sposta(asino(t), [0, 0, -0.34])];
}
/** Il carretto a due ruote: sponde a pioli, carrettiere seduto davanti, un cavallo fra le stanghe. */
function carretto(t: number, carico: boolean): Solido[] {
  const l: Solido[] = [], y = 0.86 + 0.01 * Math.cos((t + PIEDI) * TAU * 2), da = -2.2, a = -0.5, m = (da + a) / 2;
  const st: Stile = { ...CARRETTIERE, cavallo: { manto: rgb('#9a6638'), crine: rgb('#e4d2ac'), balza: true, tiro: true } };
  l.push(...sposta(cavallo(andare(t, 0.62, 0.16), st), [0.98, 0, 0]));
  l.push({ ...scatola([m, y, 0], (a - da) / 2, 0.045, 0.56, { colore: rgb('#a07442'), trama: (_x, _y, z, b) => per(b, Math.abs(((z + 1) * 3) % 1) < 0.1 ? 0.55 : 1) }) });
  for (const s of [1, -1]) {
    // Mezzo giro di ruota per ogni giro di passi: due metri scarsi.
    l.push(...ruota([m - 0.1, 0.58, 0.74 * s], 0.58, -t * Math.PI));
    for (const h of [0.24, 0.5]) l.push(tubo([da - 0.05, y + h, 0.6 * s], [a + 0.05, y + h, 0.6 * s], 0.032, 0.032, QUERCIA));
    for (let i = 0; i <= 6; i++) l.push(tubo([da + ((a - da) * i) / 6, y, 0.56 * s], [da + ((a - da) * i) / 6, y + 0.6, 0.63 * s], 0.026, 0.022, LEGNO));
    l.push(tubo([a, y - 0.03, 0.42 * s], [1.3, 1.02, 0.34 * s], 0.042, 0.034, QUERCIA));
  }
  for (let i = 0; i <= 4; i++) l.push(tubo([da, y, -0.5 + i * 0.25], [da - 0.05, y + 0.52, -0.52 + i * 0.26], 0.024, 0.022, LEGNO));
  l.push(tubo([m - 0.1, 0.58, -0.74], [m - 0.1, 0.58, 0.74], 0.05, 0.05, FERRO), tubo([da - 0.05, y + 0.5, -0.62], [da - 0.05, y + 0.5, 0.62], 0.03, 0.03, QUERCIA), scatola([a - 0.12, y + 0.28, 0], 0.13, 0.04, 0.55, QUERCIA));
  // Il collare, e il carrettiere con le redini.
  l.push(tubo([1.44, 1.12, 0], [1.56, 1.2, 0], 0.27, 0.25, { colore: SQUADRA }, [0, 1, 0], 1.15));
  const p: Posa = { ...posa(CARRETTIERE, 'idle', t), bacino: [a - 0.12, y + 0.42, 0], piedeD: [a + 0.36, y - 0.06, 0.15], piedeS: [a + 0.36, y - 0.06, -0.15], china: 0.12 + 0.02 * Math.cos(t * TAU * 2), manoD: [0.32, -0.26, -0.06], manoS: [0.32, -0.26, 0.06] };
  l.push(...uomo(p, { ...CARRETTIERE, attrezzo: (c) => [c.md, c.ms].map((mano, i) => tubo(mano, [2.02, 1.42, i ? -0.09 : 0.09], 0.013, 0.013, CUOIO)) }, true));
  if (carico) {
    // Botte, balle coperte da un telo legato, sacchi e verdura.
    const telo: Materia = { colore: rgb('#e2d3ac'), trama: (x, yy, z, b) => (Math.abs(Math.abs(x) - 0.42) < 0.035 || Math.abs(z - yy * 0.2) < 0.035 ? per(corda.colore, 0.62) : per(b, 0.92 + 0.1 * Math.cos(x * 11 + z * 4))) };
    l.push(sfera([m - 0.3, y + 0.42, 0.04], [0.56, 0, 0], [0, 0.56, 0], [0, 0, 0.53], telo, (_x, yy) => yy > -0.7));
    const b: V = [a - 0.52, y + 0.3, -0.3], doga: Materia = { colore: rgb('#8a5a30'), trama: (x, yy, z, q) => (Math.abs(Math.abs(yy) - 0.72) < 0.14 ? per(FERRO.colore, 0.7) : per(q, Math.abs((Math.atan2(z, x) * 2.5) % 1) < 0.14 ? 0.66 : 1)) };
    l.push(tubo(piu(b, [0, -0.26, 0]), b, 0.18, 0.225, doga), tubo(b, piu(b, [0, 0.28, 0]), 0.225, 0.18, doga));
    l.push(sfera([a - 0.5, y + 0.22, 0.26], [0.2, 0, 0], [0, 0.24, 0], [0, 0, 0.2], pelo(rgb('#c9b080'))));
    for (let i = 0; i < 6; i++) l.push(palla([da + 0.1 + (i % 2) * 0.13, y + 0.2 + (i > 3 ? 0.12 : 0), -0.4 + i * 0.15], 0.115, { colore: ERBE[i % 3 === 2 ? 1 : 0] }));
  }
  return sposta(l, [0.05, 0, 0], 0.86);
}

// ---- Il lavoro --------------------------------------------------------------------
function taglia(t: number): Solido[] {
  // Colpi di scure nel tronco che gli sta davanti.
  const st: Stile = { ...BOSCAIOLO, dueMani: true, attrezzo: scure }, fermo: Partial<Posa> = { piedeS: [0.26, 0, -0.16], piedeD: [-0.2, 0, 0.18] };
  const via: Partial<Posa> = { ...fermo, bacino: [0, 0.86, 0], china: 0.1, gira: 0.1, manoD: [0.22, -0.2, -0.04], arma: [0.35, 0.8, -0.3] };
  const giu: Partial<Posa> = { ...fermo, bacino: [0.07, 0.8, 0], china: 0.34, gira: -0.3, manoD: [0.4, -0.24, -0.06], arma: [0.92, -0.18, -0.25] };
  return uomo(chiavi(t, [[0, via], [0.34, { ...fermo, bacino: [-0.05, 0.87, 0], china: -0.12, gira: 0.55, manoD: [0.02, 0.26, 0.04], arma: [-0.55, 0.75, 0.2] }], [0.5, giu], [0.67, giu], [1, via]], posa(st, 'idle', 0)), st, false);
}
function zappaIlCampo(t: number): Solido[] {
  const st: Stile = { ...CONTADINO, capo: 'paglia', elmo: PAGLIA, dueMani: true, attrezzo: zappa }, fermo: Partial<Posa> = { piedeS: [0.24, 0, -0.16], piedeD: [-0.2, 0, 0.17] };
  const via: Partial<Posa> = { ...fermo, bacino: [-0.02, 0.84, 0], china: 0.32, manoD: [0.26, -0.3, -0.05], arma: [0.85, 0.12, -0.15] };
  const giu: Partial<Posa> = { ...fermo, bacino: [-0.06, 0.79, 0], china: 0.72, gira: -0.12, manoD: [0.16, -0.46, -0.08], arma: [0.86, -0.56, -0.08] };
  return uomo(chiavi(t, [[0, via], [0.34, { ...fermo, bacino: [0, 0.87, 0], china: 0.02, gira: 0.2, manoD: [0.2, 0.22, -0.04], arma: [0.25, 0.95, 0] }], [0.5, giu], [0.7, { ...giu, manoD: [0.08, -0.44, -0.08], arma: [0.84, -0.54, -0.08] }], [1, via]], posa(st, 'idle', 0)), st, false);
}
function spigola(t: number): Solido[] {
  // In ginocchio: una mano strappa le spighe e le porta nella cesta, l'altra la tiene ferma.
  const k = 0.5 - 0.5 * Math.cos(t * TAU), cesto: V = [0.36, 0.13, -0.42], p: Posa = { ...posa(SPIGOLATRICE, 'idle', 0), bacino: [-0.05, 0.4, 0], china: 0.62 - 0.14 * k, testa: 0.15, piedeD: [-0.42, 0.02, 0.13], piedeS: [-0.36, 0.02, -0.12], puntaD: 0.8, puntaS: 0.8 };
  p.manoD = aMano(p, tra([0.62, 0.1, 0.2], [0.4, 0.4, -0.26], k), 1, 0.86);
  p.manoS = aMano(p, piu(cesto, [-0.1, 0.14, 0.1]), -1, 0.86);
  const st: Stile = { ...SPIGOLATRICE, attrezzo: ({ md }) => Array.from({ length: 5 }, (_, i) => { const c = piu(md, [0.07 + 0.012 * i, 0.12, (i - 2) * 0.05]); return [tubo(piu(md, [0, -0.06, 0]), c, 0.009, 0.009, PAGLIA), tubo(c, piu(c, [0.02, 0.09, (i - 2) * 0.012]), 0.02, 0.008, { colore: SPIGHE[i % 3] })]; }).flat() };
  return [...uomo(p, st, false), ...cesta(cesto, 0.19, SPIGHE)];
}

// ---- L'elenco ---------------------------------------------------------------------
const ROSSO: V = [150, 40, 35];
export interface Voce { figura: (t: number) => Solido[]; colore?: V; passo?: number; grande?: boolean }
const aPiedi = (st: Stile, a?: Andatura) => (t: number) => uomo(cammina(st, t, a), st, false);
const armato = (st: Stile) => aPiedi(st, { armato: true, china: 0.09 });
const inSella = (st: Stile) => (t: number) => figuraDi(st, 'walk', (t + PIEDI) % 1, 0, 0.62);
/** La gualdrappa bianca, lunga fino ai garretti, con l'orlo della squadra. */
const gualdrappa = (t: number): Solido[] => {
  const m: Materia = { colore: rgb('#efe9dc'), trama: (x, y, z, b) => (y < -0.72 ? SQUADRA : per(b, 0.88 + 0.12 * Math.cos(Math.atan2(z, x) * 14 + y))) }, o = 0.03 * Math.sin((t + PIEDI) * TAU * 2);
  const l = [tubo([-0.04 - o, 0.5, 0], [-0.02, 1.16, 0], 0.37, 0.31, m, [1, 0, 0], 2.3)];
  for (const s of [1, -1]) l.push({ forma: 'scatola', c: [0.02, 1.0, 0.335 * s], X: [0.035, 0, 0], Y: [0, 0.16, -0.012 * s], Z: [0, 0, 0.01], k: 1, m: { colore: SQUADRA } }, { forma: 'scatola', c: [0.02, 1.03, 0.335 * s], X: [0.12, 0, 0], Y: [0, 0.035, 0], Z: [0, 0, 0.012], k: 1, m: { colore: SQUADRA } });
  return l;
};
const DONNA: Andatura = { mezzo: 0.34, alto: 0.86, china: 0.04 };
const conMani = (st: Stile, a: Andatura, mani: Partial<Posa>) => (t: number) => { const p = cammina(st, t, a), su = 0.01 * Math.cos((t + PIEDI) * TAU * 2); return uomo({ ...p, ...mani, ...(mani.manoD ? { manoD: piu(mani.manoD, [0, su, 0]) } : {}), ...(mani.manoS ? { manoS: piu(mani.manoS, [0, su, 0]) } : {}) }, st, false); };
/** `passo`: tessere per passo, dove quello del gioco farebbe scivolare i piedi. */
export const CITTA: Record<string, Voce> = {
  contadino: { figura: aPiedi(CONTADINO) },
  contadina: { figura: aPiedi(CONTADINA, DONNA) },
  servo: { figura: aPiedi(SERVO) },
  boscaiolo: { figura: conMani({ ...BOSCAIOLO, attrezzo: tronchi }, { china: 0.14 }, { manoD: [0.24, 0.08, 0.03] }) },
  'boscaiolo-vuoto': { figura: conMani({ ...BOSCAIOLO, attrezzo: scure }, {}, { manoD: [0.2, -0.36, 0.08], arma: [0.45, 0.8, 0.2] }) },
  'boscaiolo-ascia': { figura: taglia },
  'contadino-campo': { figura: zappaIlCampo },
  'contadina-campo': { figura: spigola },
  portatrice: { figura: conMani({ ...PORTATRICE, attrezzo: (c) => cesta(piu(tra(c.md, c.ms, 0.5), per(c.f, 0.06)), 0.2, ERBE) }, DONNA, { manoD: [0.3, -0.34, -0.03], manoS: [0.3, -0.34, 0.03] }) },
  soldato: { figura: armato(SOLDATO), colore: ROSSO },
  'mercante-asino': { figura: mercanteAsino, colore: [60, 90, 140], passo: 0.32 },
  carretto: { figura: (t) => carretto(t, true), colore: ROSSO, passo: 0.45, grande: true },
  'carretto-vuoto': { figura: (t) => carretto(t, false), colore: ROSSO, passo: 0.45, grande: true },
  brigante: { figura: armato(BRIGANTE), colore: [55, 50, 45] },
  monaco: { figura: conMani(MONACO, { mezzo: 0.34, alto: 0.86 }, { manoD: [0.3, -0.22, 0.06], manoS: [0.2, -0.32, 0.1] }) },
  signore: { figura: conMani(SIGNORE, { mezzo: 0.34, alto: 0.86, china: 0.02 }, { manoS: [0.24, -0.3, 0.08] }), colore: [130, 30, 60] },
  dama: { figura: conMani(DAMA, { mezzo: 0.3, alto: 0.87, china: 0.01 }, { manoD: [0.24, -0.34, -0.1], manoS: [0.24, -0.34, 0.1] }), colore: [70, 110, 60] },
  cavaliere: { figura: inSella(stile('cav-cavaliere')), colore: ROSSO, passo: 0.46 },
  'cavaliere-pesante': { figura: (t) => [...inSella(PESANTE)(t), ...gualdrappa(t)], colore: ROSSO, passo: 0.46 },
  franco: { figura: armato(FRANCO), colore: [50, 70, 150] },
  longobardo: { figura: armato(stile('fante-huskarl')), colore: [120, 100, 60] },
  bizantino: { figura: armato(BIZANTINO), colore: [60, 80, 160] },
  saraceno: { figura: armato(SARACENO), colore: [190, 165, 110] },
  ungaro: { figura: inSella(stile('cav-huszar')), colore: [130, 40, 40] },
  fante: { figura: armato(stile('fante')), colore: ROSSO },
  arciere: { figura: armato(stile('arciere')), colore: ROSSO },
  'trabucco-carro': { figura: (t) => sposta(smontato(t, 1), [0, 0, 0], 0.86), colore: ROSSO, passo: 0.42, grande: true },
};

/** Un fotogramma già tinto, col punto a terra in (ox, oy). `dir` 0-15, 0 est, in senso orario. */
export function omino(nome: string, t: number, dir: number, w: number, h: number, ox: number, oy: number, punti: number): Uint8Array {
  const v = CITTA[nome], a = (dir * Math.PI) / 8, c = Math.cos(a), s = Math.sin(a), g = (p: V): V => [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c];
  const f = disegna(v.figura(t).map((o) => ({ ...o, c: g(o.c), X: g(o.X), Y: g(o.Y), Z: g(o.Z) })), w, h, ox, oy, punti, v.grande ? 40 : 60);
  return tinta(f, v.colore ?? [0, 0, 0]);
}

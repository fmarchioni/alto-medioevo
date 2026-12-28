// Gli altri edifici di città, disegnati da noi: chiesa, cattedrale, mulino a vento (con le pale che girano), lazzaretto, le tende
// degli sfollati, la barca e la reliquia. Coordinate del lotto (architettura.ts): u verso destra in basso, v verso sinistra in basso,
// metri, origine al punto a terra. Chiesa e cattedrale hanno la facciata sulla faccia +v, con la porta dove la cerca il gioco.
import { blocco, botte, capanna, cassa, cono, edera, fronda, legna, legno, manto, orcio, P, padiglione, tettoia, trave, type Buco, type Muro } from './architettura.ts';
import type { Edificio } from './generaEdifici.ts';
import { FERRO, LINO, OTTONE, palla, rgb, sfera, tubo } from './mattoni.ts';
import { croce, per, piu, verso, type Materia, type Solido, type V } from './render.ts';
import { A, B, caso } from './torri.ts';

const fra = (x: number) => x - Math.floor(x);
const T = 2.83; // il lato di una tessera
/** La porta del gioco (tessere dall'angolo del lotto di `n` tessere) nelle coordinate del lotto. */
const daPorta = (p: [number, number], n: number): [number, number] => [(p[0] - n / 2) * T, (p[1] - n / 2) * T];

// ---- Chiesa ----------------------------------------------------------------------------------
const PORTA_CHIESA: [number, number] = [0.98, 1.78];
const portale = (c: number, w: number, h: number, f: 'u' | 'v' = 'v'): Buco => ({ f, c, y0: 0, y1: h, w, tipo: 'porta', arco: true });
const monofora = (f: 'u' | 'v', c: number, y0: number, h = 0.75, w = 0.13): Buco => ({ f, c, y0, y1: y0 + h, w, arco: true, tipo: 'finestra' });
/** Un oculo: un tondo scuro con la cornice, sulla faccia v, al centro c e all'altezza y. */
const oculo = (c: number, y: number, r: number, fuori: number, seme: number): Solido[] => [
  { forma: 'tronco', c: P(c, y, fuori + 0.02), X: per(A, r + 0.09), Y: per(B, 0.04), Z: [0, r + 0.09, 0], k: 1, m: { colore: rgb('#d6ccb4'), trama: (x, _y, z, b) => per(b, 0.9 + 0.1 * caso(seme, Math.floor(Math.atan2(z, x) * 3))) } },
  { forma: 'tronco', c: P(c, y, fuori + 0.05), X: per(A, r), Y: per(B, 0.03), Z: [0, r, 0], k: 1, m: { colore: rgb('#2a221c'), trama: (x, _y, z, b) => (Math.abs(x) < 0.08 || Math.abs(z) < 0.08 || Math.abs(Math.hypot(x, z) - 0.55) < 0.07 ? rgb('#cfc5ad') : b) } },
];
/** Un campanile quadrato: fusto, cella campanaria con le bifore, tetto a piramide. */
function campanile(cu: number, cv: number, m: number, alto: number, M: Muro, seme: number, cella = 1.3): Solido[] {
  const cima = alto - cella, celle: Muro = { ...M, seme: seme + 1, gronda: true, buchi: [{ f: 'u', c: cv, y0: cima + 0.2, y1: alto - 0.15, w: m * 0.55, tipo: 'bifora' }, { f: 'v', c: cu, y0: cima + 0.2, y1: alto - 0.15, w: m * 0.55, tipo: 'bifora' }] };
  const fusto: Muro = { ...M, seme, gronda: false, buchi: [monofora('u', cv, cima - 2.2, 0.6, 0.1), monofora('v', cu, cima - 1.6, 0.6, 0.1)] };
  return [blocco([cu, cima / 2, cv], [m, cima / 2, m], fusto), cassa([cu, cima + 0.04, cv], [m + 0.08, 0.06, m + 0.08], { colore: rgb('#cbc2ad') }), blocco([cu, cima + cella / 2, cv], [m, cella / 2, m], celle),
    palla(P(cu, cima + cella * 0.5, cv), m * 0.35, { ...OTTONE, colore: rgb('#8a6a30') }),
    ...padiglione(cu, cv, m, m, alto, m * 1.25, { tipo: 'coppi', seme: seme + 2, sporto: 0.18 }), ...croceSu(cu, alto + m * 1.25 + 0.2, cv)];
}
const croceSu = (u: number, y: number, v: number): Solido[] => [tubo(P(u, y - 0.15, v), P(u, y + 0.45, v), 0.035, 0.035, FERRO), tubo(piu(P(u, y + 0.25, v), per(A, -0.17)), piu(P(u, y + 0.25, v), per(A, 0.17)), 0.03, 0.03, FERRO, [0, 1, 0])];

function chiesa(): Solido[] {
  const [pu, pv] = daPorta(PORTA_CHIESA, 2), fronte = pv, retro = -2.5, mv = (fronte - retro) / 2, cv = (fronte + retro) / 2, mu = 1.6, alto = 4.0, cu = pu;
  const M: Muro = { tipo: 'conci', colore: '#cdba98', seme: 101, buchi: [portale(cu, 0.5, 2.2), monofora('v', cu - 0.95, 2.4), monofora('v', cu + 0.95, 2.4), ...[-1.9, -0.9, 0.1].map((v) => monofora('u', v, 3.3, 0.5, 0.1))] };
  const l: Solido[] = [blocco([cu, alto / 2, cv], [mu, alto / 2, mv], M), ...capanna(cu, cv, mu, mv, alto, 1.35, { tipo: 'coppi', seme: 101, sporto: 0.22 }, { ...M, buchi: [] }, true)];
  // la lunetta e la ghiera sopra il portale, l'oculo, la croce in cima alla facciata
  l.push(...oculo(cu, alto + 0.45, 0.36, fronte, 103), ...croceSu(cu, alto + 1.55, fronte - 0.05));
  for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8), r = 0.62; l.push(cassa([cu + r * Math.cos(a), 1.7 + r * Math.sin(a), fronte + 0.06], [0.09, 0.09, 0.06], { colore: rgb(i % 2 ? '#b9ae96' : '#d9cfb8') })); }
  // la navata laterale a destra, più bassa, a una falda
  const N: Muro = { tipo: 'conci', colore: '#c4b190', seme: 104, buchi: [-1.7, -0.6, 0.5].map((v) => monofora('u', v, 1.2, 0.6, 0.11)).concat([monofora('v', cu + mu + 0.45, 1.3, 0.6, 0.11)]) };
  l.push(blocco([cu + mu + 0.48, 1.35, cv], [0.48, 1.35, mv - 0.05], N), tettoia('u', cu + mu - 0.02, retro + 0.05, fronte - 0.05, 3.25, 2.55, 1.18, { tipo: 'coppi', seme: 105 }));
  // l'abside dietro, e il campanile dietro a destra
  l.push(tubo(P(cu, 0, retro), P(cu, 3.0, retro), 1.15, 1.15, muroTondo('#c8b592', 106)), cono(cu, retro, 1.3, 3.0, 0.7, { tipo: 'coppi', seme: 107 })[0]);
  l.push(...campanile(cu + mu + 0.2, retro - 0.25, 0.78, 8.6, { tipo: 'conci', colore: '#d0bd9b', seme: 108 }, 109));
  // un po' di verde e due cipressi piccoli
  l.push(...edera('v', fronte, cu + mu + 0.75, 1.3, 0.3, 110), ...fronda([cu - mu - 0.3, 0.3, fronte - 0.4], [0.3, 0.3, 0.4], 14, 111));
  return l;
}
/** Muro di un corpo tondo (abside, mulino): conci a corsi, in coordinate del tronco. */
const muroTondo = (c: string, seme: number, intonaco = false): Materia => ({ colore: rgb(c), trama: (x, y, z, b) => {
  const a = Math.atan2(z, x), r = Math.floor((y + 1) * 6), q = fra((y + 1) * 6), k = a * 3.2 + (r % 2) * 0.5, i = Math.floor(k);
  if (Math.abs(y) > 0.98) return per(b, 0.8);
  if (intonaco) { const m = caso(seme, Math.floor(a * 4), Math.floor((y + 1) * 3)); return per(b, (0.94 + 0.06 * Math.sin(a * 13 + y * 7)) * (m > 0.9 && q > 0.3 ? 0.93 : 1) * (y < -0.85 ? 0.8 : 1)); }
  return per(b, (q < 0.07 || fra(k) < 0.04 ? 0.66 : 0.86 + 0.24 * caso(seme, r, i)) * (y < -0.85 ? 0.82 : 1));
} });

// ---- Cattedrale ------------------------------------------------------------------------------
const PORTA_CATTEDRALE: [number, number] = [0.78, 1.62];
/** Pietra a fasce bianche e scure, come nelle cattedrali dell'Italia di mezzo. */
const FASCE: Muro = { tipo: 'conci', colore: '#d4ccb8', seme: 201 };
function fasce(o: Muro): Muro { return { ...o, tipo: 'conci', colore: '#ddd3bd', pietra: '#5d685a', fasce: true }; }
function cattedrale(): Solido[] {
  const [pu, pv] = daPorta(PORTA_CATTEDRALE, 2), fronte = pv, retro = -3.4, mv = (fronte - retro) / 2, cv = (fronte + retro) / 2, cu = pu, mu = 1.35, alto = 6.4;
  const facciata: Muro = { ...fasce(FASCE), seme: 202, buchi: [portale(cu, 0.55, 2.6), portale(cu - 1.0, 0.3, 1.8), portale(cu + 1.0, 0.3, 1.8), monofora('v', cu - 0.95, 3.3, 1.0, 0.15), monofora('v', cu + 0.95, 3.3, 1.0, 0.15)] };
  const l: Solido[] = [blocco([cu, alto / 2, cv], [mu, alto / 2, mv], { ...facciata, buchi: [...facciata.buchi!, ...[-2.6, -1.3, 0].map((v) => monofora('u', v, 4.6, 0.9, 0.14))] })];
  l.push(...capanna(cu, cv, mu, mv, alto, 1.4, { tipo: 'coppi', seme: 203, sporto: 0.2 }, { ...facciata, buchi: [] }, true));
  // a fasce: una lastra scura ogni tanto, sporgente, sulle due facce che si vedono
  // il rosone, la loggetta di archetti, le ghiere dei portali
  l.push(...oculo(cu, alto - 0.6, 0.62, fronte, 204));
  for (let i = 0; i < 7; i++) { const u = cu - 0.9 + i * 0.3; l.push(tubo(P(u, 4.45, fronte + 0.08), P(u, 5.05, fronte + 0.08), 0.045, 0.045, { colore: rgb('#efe8d8') })); }
  l.push(cassa([cu, 5.08, fronte + 0.08], [1.0, 0.05, 0.08], { colore: rgb('#d9d1bd') }), cassa([cu, 4.4, fronte + 0.1], [1.05, 0.05, 0.1], { colore: rgb('#cfc7b2') }));
  for (const [c, r] of [[cu, 0.75], [cu - 1.0, 0.45], [cu + 1.0, 0.45]] as [number, number][]) for (let i = 0; i < 11; i++) { const a = Math.PI * (i / 10), h = r === 0.75 ? 2.05 : 1.5; l.push(cassa([c + r * Math.cos(a), h + r * Math.sin(a), fronte + 0.07], [0.08, 0.08, 0.07], { colore: rgb(i % 2 ? '#5f6a5c' : '#e2dac8') })); }
  // la scalinata davanti
  for (let i = 0; i < 3; i++) l.push(blocco([cu, 0.08 + i * 0.16, fronte + 0.75 - i * 0.24], [mu + 0.25 - i * 0.05, 0.08 + i * 0.16, 0.12 + i * 0.24 / 2 + 0.01], { tipo: 'conci', colore: '#d0c8b4', seme: 205 + i, zoccolo: false }));
  // le navate laterali, a una falda
  const N: Muro = { ...fasce(FASCE), seme: 206, buchi: [-2.6, -1.4, -0.2, 1.0].map((v) => monofora('u', v, 1.6, 0.9, 0.13)).concat([portale(cu + mu + 0.65, 0.3, 1.9)]) };
  l.push(blocco([cu + mu + 0.65, 1.9, cv], [0.65, 1.9, mv], N), tettoia('u', cu + mu - 0.02, retro, fronte, 4.75, 3.7, 1.42, { tipo: 'coppi', seme: 207 }));
  l.push(blocco([cu - mu - 0.6, 1.9, cv], [0.6, 1.9, mv], { ...N, seme: 208, buchi: [portale(cu - mu - 0.6, 0.28, 1.8)] }), tettoia('u', cu - mu + 0.02, retro, fronte, 4.75, 3.7, -1.32, { tipo: 'coppi', seme: 214 }));
  // il tiburio ottagonale sulla crociera, con la cupola
  const tc = cv - 1.0, tb = alto + 2.5;
  l.push(tubo(P(cu, alto, tc), P(cu, tb, tc), 1.3, 1.3, muroOttagono(209)), tubo(P(cu, tb, tc), P(cu, tb + 0.12, tc), 1.42, 1.42, { colore: rgb('#cfc7b2') }));
  l.push(sfera(P(cu, tb + 0.1, tc), [1.22, 0, 0], [0, 1.05, 0], [0, 0, 1.22], { colore: rgb('#8a7a5c'), trama: (x, y, z, b) => per(b, (fra(Math.atan2(z, x) * 1.27) < 0.06 ? 0.62 : 0.9 + 0.1 * Math.sin(y * 20)) * (0.85 + 0.25 * y)) }, (_x, y) => y >= 0));
  l.push(tubo(P(cu, tb + 1.1, tc), P(cu, tb + 1.55, tc), 0.2, 0.16, { colore: rgb('#d9d1bd') }), ...croceSu(cu, tb + 1.75, tc));
  // il campanile alto, staccato, davanti a destra
  l.push(...campanile(cu + mu + 1.75, retro + 0.55, 0.85, 11.5, fasce({ ...FASCE, seme: 210 }), 211, 1.6));
  l.push(...edera('u', cu + mu + 1.3, -2.4, 1.5, 0.4, 212), ...fronda([cu + mu + 1.6, 0.3, fronte + 0.6], [0.3, 0.3, 0.3], 12, 213, '#c84a6a'));
  return l;
}
const muroOttagono = (seme: number): Materia => ({ colore: rgb('#d6cfbc'), trama: (x, y, z, b) => {
  const a = Math.atan2(z, x), s = fra(a / (Math.PI / 4)), banda = Math.floor((y + 1) * 4) % 2;
  if (Math.abs(y) > 0.98) return per(b, 0.8);
  // otto facce con la loro arcatella cieca
  const u = (s - 0.5) * 2, arco = Math.abs(u) < 0.5 && y < 0.5 && (y < 0.1 || u * u + ((y - 0.1) / 0.8) ** 2 < 0.25);
  return arco ? per(rgb('#3a3028'), 1.2) : per(banda ? rgb('#5f6a5c') : b, (s < 0.04 || s > 0.96 ? 0.75 : 1) * (0.92 + 0.1 * caso(seme, Math.floor(a * 3), Math.floor(y * 8))));
} });

// ---- Mulino ----------------------------------------------------------------------------------
/** Il mulino a vento di pietra: torre tonda intonacata, tetto a cono, quattro pale di tela. `giro` in quarti di giro. */
function mulino(giro: number): Solido[] {
  const l: Solido[] = [], R0 = 1.25, R1 = 1.02, H = 4.9, M = muroTondo('#ddd2bb', 301, true);
  l.push(tubo(P(0, 0, 0), P(0, H, 0), R0, R1, M), tubo(P(0, H - 0.05, 0), P(0, H + 0.12, 0), R1 + 0.1, R1 + 0.1, legno('#5e4026', 302)));
  // lo zoccolo di pietra e la casupola del mugnaio a sinistra
  l.push(tubo(P(0, 0, 0), P(0, 0.55, 0), R0 + 0.08, R0 + 0.05, muroTondo('#a59a86', 314)));
  const C: Muro = { tipo: 'pietra', colore: '#b0a48e', seme: 315, buchi: [{ f: 'v', c: -1.55, y0: 0, y1: 1.5, w: 0.3, tipo: 'porta' }, { f: 'u', c: 0.5, y0: 0.8, y1: 1.2, w: 0.15, tipo: 'finestra' }] };
  l.push(blocco([-1.55, 0.9, 0.35], [0.62, 0.9, 0.85], C), ...capanna(-1.55, 0.35, 0.62, 0.85, 1.8, 0.55, { tipo: 'coppi', seme: 316 }, C, true));
  l.push(...cono(0, 0, R1 + 0.32, H + 0.1, 1.55, { tipo: 'scandole', seme: 303, colore: '#7a5a3c' }));
  // la porta in basso a destra con i gradini, e le finestrelle
  const d = verso(piu(per(A, 1), per(B, -0.15)));
  const sulMuro = (k: number, y: number, a: V, w: number, h: number, mat: Materia) => { const r = R0 + (R1 - R0) * (y / H) + 0.02, c = piu([0, y, 0], per(a, r)), lat = verso(croce([0, 1, 0], a)); return { forma: 'scatola', c, X: per(lat, w), Y: [0, h, 0], Z: per(a, 0.05), k: 1, m: mat } as Solido; };
  l.push(sulMuro(0, 0.85, d, 0.36, 0.85, { ...legno('#5d3c20', 304), trama: (x, _y, _z, b) => per(b, fra((x + 1) * 2.6) < 0.12 ? 0.6 : 1) }));
  for (let i = 0; i < 3; i++) l.push(blocco([1.35 + i * 0.22, 0.08 + i * 0.08 - 0.08 * i, 0.2], [0.14, 0.08 + 0.08 * (2 - i), 0.42], { tipo: 'conci', colore: '#a89e8a', seme: 305 + i, zoccolo: false }));
  for (const [a, y] of [[verso(piu(per(A, 1), per(B, 0.6))), 2.6], [verso(piu(per(A, 0.3), per(B, 1))), 3.6], [verso(piu(per(A, 1), per(B, -0.5))), 3.9]] as [V, number][]) l.push(sulMuro(0, y, a, 0.14, 0.24, { colore: rgb('#241d18') }));
  // l'albero delle pale, che guarda a sinistra verso chi guarda
  const asse = verso([-0.42, 0, 0.9]), su: V = [0, 1, 0], lat = verso(croce(asse, su)), mozzo = piu([0, H + 0.55, 0], per(asse, R1 + 0.6));
  l.push(tubo(piu([0, H + 0.55, 0], per(asse, -0.4)), piu(mozzo, per(asse, 0.15)), 0.13, 0.12, legno('#5a3c22', 306)), palla(piu(mozzo, per(asse, 0.15)), 0.17, legno('#4a3020', 307)));
  const RP = 3.25, LP = 0.48, tela: Materia = { ...LINO, colore: rgb('#f3e4c2'), trama: (x, y, z, b) => (Math.abs(y) < 0.9 ? per(b, 0.8) : per(b, (fra((z + 1) * 3.5) < 0.05 ? 0.82 : 1) * (0.96 + 0.05 * x))) };
  for (let k = 0; k < 4; k++) {
    const a = (giro + k / 4) * Math.PI * 2, r: V = verso(piu(per(lat, Math.cos(a)), per(su, Math.sin(a)))), w = verso(croce(asse, r));
    const p0 = piu(mozzo, per(asse, 0.12)), legn = legno('#6b4a2a', 310 + k);
    l.push(tubo(p0, piu(p0, per(r, RP)), 0.06, 0.045, legn, w));
    // il telaio a graticcio e la tela, da un lato del braccio (quello che viene dopo nel giro)
    const c = piu(piu(p0, per(r, 0.55 + (RP - 0.55) / 2)), per(w, LP));
    l.push({ forma: 'scatola', c: piu(c, per(asse, -0.04)), X: per(w, LP - 0.03), Y: per(r, (RP - 0.55) / 2), Z: per(asse, 0.015), k: 1, m: tela });
    for (let i = 0; i <= 6; i++) { const q = piu(p0, per(r, 0.55 + ((RP - 0.55) * i) / 6)); l.push(tubo(q, piu(q, per(w, 2 * LP + 0.04)), 0.028, 0.028, legn, r)); }
    l.push(tubo(piu(piu(p0, per(r, 0.55)), per(w, 2 * LP)), piu(piu(p0, per(r, RP)), per(w, 2 * LP)), 0.03, 0.03, legn, w));
  }
  // i sacchi di farina accanto alla porta e una tettoia di legno dietro
  for (let i = 0; i < 3; i++) l.push(...sacco(1.6 + (i % 2) * 0.32, -0.95 + i * 0.28, i > 1 ? 0.0 : 0, 320 + i));
  l.push(...edera('u', R0 - 0.1, 0.75, 1.2, 0.3, 312), ...fronda([-0.6, 0.25, 1.4], [0.35, 0.25, 0.25], 10, 313));
  return l;
}

/** Un sacco di farina, legato in cima. */
const sacco = (u: number, v: number, _y: number, seme: number): Solido[] => {
  const m: Materia = { colore: per(rgb('#cdb98e'), 0.92 + 0.12 * caso(seme)), trama: (x, y, z, b) => per(b, 0.9 + 0.1 * Math.sin(x * 25 + y * 3) * Math.sin(z * 25)) };
  return [tubo(P(u, 0, v), P(u, 0.4, v), 0.2, 0.17, m), sfera(P(u, 0.4, v), [0.17, 0, 0], [0, 0.08, 0], [0, 0, 0.17], m), tubo(P(u, 0.44, v), P(u, 0.56, v), 0.05, 0.08, m)];
};

// ---- Tende: lazzaretto e sfollati ------------------------------------------------------------
/** Il telo di una tenda: colore, rattoppi, strisce (`strisce`: un colore ogni tanto). */
const telo = (c: string, seme: number, strisce?: string): Materia => ({ colore: rgb(c), trama: (x, y, z, b) => {
  const a = Math.atan2(z, x), ra = caso(seme, Math.floor(x * 2.5 + 3), Math.floor(y * 2.5 + 3), Math.floor(z * 2.5 + 3));
  if (strisce && fra(a * 1.6 + x * 1.5) < 0.22) return per(rgb(strisce), 0.92 + 0.08 * Math.sin(y * 9));
  return per(ra > 0.9 ? per(b, 0.88) : b, 0.9 + 0.1 * Math.sin(x * 13 + z * 11) + 0.05 * Math.sin(y * 17));
} });
/** Una tenda tonda: muretto di tela e tetto a cono, la porta aperta verso +u o +v. */
function tendaTonda(u: number, v: number, r: number, alto: number, colore: string, seme: number, strisce?: string): Solido[] {
  const m = telo(colore, seme, strisce), d = verso(piu(per(A, 1), per(B, 0.7)));
  return [tubo(P(u, 0, v), P(u, alto * 0.45, v), r, r * 0.96, m), tubo(P(u, alto * 0.45, v), P(u, alto, v), r * 1.08, 0.05, m),
    { forma: 'scatola', c: piu(P(u, alto * 0.22, v), per(d, r * 0.97)), X: per(verso(croce([0, 1, 0], d)), r * 0.28), Y: [0, alto * 0.22, 0], Z: per(d, 0.03), k: 1, m: { colore: rgb('#2d241c') } },
    tubo(P(u, alto - 0.05, v), P(u, alto + 0.35, v), 0.03, 0.02, legno('#5a3c22', seme)), { forma: 'scatola', c: P(u, alto + 0.28, v + 0.12), X: per(A, 0.01), Y: [0, 0.07, 0], Z: per(B, 0.13), k: 1, m: { colore: rgb(strisce ?? '#8a2e22') } }];
}
/** Una tenda a capanna: due falde fino a terra, il triangolo di dietro chiuso e quello davanti socchiuso. */
function tendaCapanna(u: number, v: number, mu: number, mv: number, alto: number, colore: string, seme: number, lungoV = true): Solido[] {
  const l: Solido[] = [], m = telo(colore, seme), testa = (s: number) => (lungoV ? [u, alto / 2, v + s * mv] : [u + s * mu, alto / 2, v]) as V;
  const tetto = capanna(u, v, mu, mv, 0.05, alto - 0.05, { tipo: 'paglia', seme, sporto: 0.05, sp: 0.06 }, undefined, lungoV).slice(0, 2).map((s) => ({ ...s, m }));
  l.push(...tetto);
  for (const s of [-1, 1]) {
    const c = testa(s * 0.97), mm: V = lungoV ? [mu, alto / 2, 0.02] : [0.02, alto / 2, mv];
    l.push(cassa(c, mm, s > 0 ? { colore: rgb(colore), trama: (x, y, z, b) => { const q = lungoV ? x : z; return Math.abs(q) < 0.35 * (1 - (y + 1) / 2) + 0.05 ? rgb('#2d241c') : per(b, 0.86); } } : { colore: per(rgb(colore), 0.8) }, lungoV ? (x, y) => (y + 1) / 2 <= 1 - Math.abs(x) : (_x, y, z) => (y + 1) / 2 <= 1 - Math.abs(z)));
  }
  // i paletti e le corde
  const lg = legno('#6b4a2a', seme);
  for (const s of [-1, 1]) { const t = testa(s * 1.05); l.push(trave([t[0], 0, t[2]], [t[0], alto + 0.12, t[2]], 0.03, lg)); const q = lungoV ? [u, 0, v + s * (mv + 0.55)] : [u + s * (mu + 0.55), 0, v]; l.push(trave([t[0], alto + 0.05, t[2]], q as V, 0.012, { colore: rgb('#cdb98a') })); }
  return l;
}
/** Fagotti, coperte stese, una pentola sul fuoco spento: la roba di chi è scappato. */
function roba(u: number, v: number, seme: number): Solido[] {
  const l: Solido[] = [];
  for (let i = 0; i < 3; i++) l.push(sfera(P(u + (caso(seme, i) - 0.5) * 0.8, 0.18, v + (caso(seme, i, 2) - 0.5) * 0.8), [0.24, 0, 0], [0, 0.18, 0], [0, 0, 0.2], telo(['#7a5a3a', '#8f6a48', '#5f6a5a'][i], seme + i)));
  l.push(cassa([u + 0.5, 0.012, v - 0.3], [0.5, 0.012, 0.35], { colore: rgb(['#6d8aa8', '#b8604a', '#c8b060'][seme % 3]), trama: (x, _y, z, b) => per(b, Math.abs(z) > 0.8 || Math.abs(x) > 0.85 ? 0.7 : 1) }));
  return l;
}
/** Il fuoco da campo: pietre in tondo, legna e una pentola sul treppiede. */
function fuoco(u: number, v: number, seme: number): Solido[] {
  const l: Solido[] = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; l.push(sfera(P(u + 0.32 * Math.cos(a), 0.06, v + 0.32 * Math.sin(a)), [0.09, 0, 0], [0, 0.07, 0], [0, 0, 0.09], { colore: per(rgb('#8d877c'), 0.8 + 0.3 * caso(seme, i)) })); }
  l.push(cassa([u, 0.02, v], [0.22, 0.02, 0.22], { colore: rgb('#2e2620') }));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; l.push(trave([u + 0.4 * Math.cos(a), 0, v + 0.4 * Math.sin(a)], [u, 1.0, v], 0.022, legno('#5a3c22', seme + i))); }
  l.push(tubo(P(u, 0.35, v), P(u, 0.62, v), 0.18, 0.2, { ...FERRO, colore: rgb('#3a3634') }));
  return l;
}
function lazzaretto(): Solido[] {
  // la cappella in fondo, a sinistra; tende bianche e rosse; una croce di legno davanti
  const cu = -1.35, cv = -1.25, M: Muro = { tipo: 'intonaco', colore: '#d8ceb6', cantoni: true, seme: 401, buchi: [portale(cu, 0.4, 1.8), monofora('v', cu, 2.2, 0.55, 0.1), monofora('u', cv - 0.6, 1.5, 0.65, 0.1), monofora('u', cv + 0.7, 1.5, 0.65, 0.1)] };
  const l: Solido[] = [blocco([cu, 1.5, cv], [1.15, 1.5, 1.6], M), ...capanna(cu, cv, 1.15, 1.6, 3.0, 1.05, { tipo: 'coppi', seme: 402 }, { ...M, buchi: [] }, true)];
  // il campaniletto a vela sulla facciata
  l.push(blocco([cu, 4.35, cv + 1.55], [0.34, 0.42, 0.08], { tipo: 'conci', colore: '#cfc5ae', seme: 403, gronda: false, buchi: [{ f: 'v', c: cu, y0: 4.12, y1: 4.65, w: 0.16, arco: true, tipo: 'nero' }] }), ...croceSu(cu, 4.87, cv + 1.55));
  l.push(...tendaTonda(1.6, -1.75, 0.8, 1.95, '#e8dfc9', 404, '#a8342a'), ...tendaTonda(-2.0, 1.85, 0.7, 1.7, '#e8dfc9', 405, '#a8342a'), ...tendaTonda(1.85, 1.35, 0.75, 1.85, '#e8dfc9', 406, '#a8342a'), ...tendaTonda(0.15, -2.6, 0.62, 1.6, '#e8dfc9', 412, '#a8342a'));
  l.push(...tendaCapanna(-0.1, 2.55, 0.75, 0.6, 1.1, '#ddd2b8', 407, false));
  // i pagliericci fuori, la botte, il pozzo dell'acqua, la croce
  for (const [u, v] of [[0.35, 0.35], [0.55, -0.55]] as [number, number][]) l.push(cassa([u, 0.1, v], [0.55, 0.1, 0.28], { colore: rgb('#c9b47c'), trama: (x, _y, z, b) => per(b, 0.85 + 0.15 * Math.sin(x * 30 + z * 5)) }), cassa([u, 0.23, v], [0.5, 0.03, 0.24], LINO));
  l.push(...botte(2.6, 0.0, 408, 0.55), ...botte(2.75, -0.5, 413, 0.5), trave([1.2, 0, -3.0], [1.2, 1.5, -3.0], 0.05, legno('#5a3c22', 409)), trave([1.2, 1.15, -3.32], [1.2, 1.15, -2.68], 0.045, legno('#5a3c22', 410)));
  l.push(...fuoco(-0.3, 1.2, 414), ...edera('v', cv + 1.6, cu + 0.9, 1.2, 0.35, 411));
  return l;
}
function sfollati(quale: number): Solido[] {
  // il mucchio di tende occupa tutto il lotto (2 × 2 tessere)
  const l: Solido[] = [], marroni = ['#8a6a48', '#7d6a54', '#9a7b55', '#6f5a44'];
  if (quale === 1) {
    l.push(...tendaCapanna(-0.84, -1.26, 1, 1.44, 1.74, marroni[0], 501), ...tendaCapanna(1.68, 0.56, 1.19, 0.88, 1.56, marroni[1], 502, false), ...tendaCapanna(-1.68, 2.03, 0.94, 1, 1.44, marroni[2], 503));
    l.push(...fuoco(0.7, 2.1, 504), ...roba(0.28, -0.28, 505), ...roba(2.38, -1.96, 506), ...orcio(-0.14, 3.22, 0.45, 507), ...legna(2.66, 2.66, 0.7, false, 508));
  } else {
    l.push(...tendaCapanna(1.26, -1.12, 1.38, 1, 1.8, marroni[3], 511, false), ...tendaCapanna(-1.4, 0.14, 0.88, 1.5, 1.62, marroni[0], 512), ...tendaCapanna(1.54, 2.1, 0.94, 0.94, 1.38, marroni[2], 513));
    l.push(...fuoco(0, 2.66, 514), ...roba(-0.42, -2.24, 515), ...roba(0.42, 0.7, 516), ...botte(-2.66, 2.38, 517, 0.6), ...orcio(-2.24, 2.94, 0.4, 518));
    // il carretto a mano, appoggiato
    const lg = legno('#7a5a36', 519);
    l.push(cassa([-2.5, 0.55, -1.7], [0.45, 0.05, 0.7], lg), ...[0.38, -0.38].map((s) => trave([-2.5 + s, 0.6, -2.4], [-2.5 + s, 0.9, -1.0], 0.03, lg)));
    l.push({ forma: 'tronco', c: P(-2.02, 0.42, -1.7), X: per(A, 0.42), Y: per(A, 0.03), Z: [0, 0.42, 0], k: 1, m: { ...lg, trama: (x, _y, z, b) => per(b, Math.abs(Math.hypot(x, z) - 0.9) < 0.1 || Math.abs(x) < 0.06 || Math.abs(z) < 0.06 ? 0.7 : 1) } } as Solido);
    l.push(sfera(P(-2.5, 0.8, -1.7), [0.35, 0, 0], [0, 0.25, 0], [0, 0, 0.5], telo('#7a6a50', 520)));
  }
  return l;
}

// ---- Barca e reliquia ------------------------------------------------------------------------
/** La barca da pesca con la vela latina: la prua verso -v (risale il fiume verso destra in alto). */
function barca(): Solido[] {
  const l: Solido[] = [], fasciame: Materia = { colore: rgb('#7a5232'), trama: (_x, y, _z, b) => per(b, fra((y + 1) * 4) < 0.1 ? 0.62 : 0.9 + 0.1 * Math.sin(y * 31)) };
  // lo scafo: mezzo ellissoide vuoto, la prua appuntita
  l.push({ forma: 'sfera', c: P(0, 0.42, 0), X: per(A, 0.72), Y: [0, 0.55, 0], Z: per(B, 1.75), k: 1, m: fasciame, taglio: (_x, y) => y < 0.15 });
  l.push(tubo(P(0, 0.48, 1.6), P(0, 0.48, -1.72), 0.045, 0.045, { colore: rgb('#4a3020') }), cassa([0, 0.5, 0.2], [0.55, 0.03, 0.12], legno('#8a6440', 601)));
  // la cassa del pesce, la rete
  l.push(cassa([0, 0.5, 0.95], [0.3, 0.14, 0.25], legno('#9a7448', 602)), sfera(P(0.1, 0.38, -0.6), [0.32, 0, 0], [0, 0.12, 0], [0, 0, 0.35], { colore: rgb('#b8a77a'), trama: (x, _y, z, b) => per(b, Math.abs(Math.sin(x * 20)) < 0.2 || Math.abs(Math.sin(z * 20)) < 0.2 ? 0.7 : 1) }));
  // albero, antenna obliqua e vela latina (un triangolo)
  const piede = P(0, 0.4, -0.45), cima = P(0, 3.0, -0.45);
  l.push(tubo(piede, cima, 0.05, 0.04, legno('#6b4a2a', 603)));
  const a0 = P(0, 1.25, 1.35), a1 = P(0, 3.6, -1.65);
  l.push(tubo(a0, a1, 0.035, 0.03, legno('#6b4a2a', 604)));
  const basso = P(0.05, 0.95, -0.95), X = per(verso(piu(a1, per(a0, -1))), Math.hypot(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]) / 2), cv = per(piu(a0, a1), 0.5);
  const Z = per(piu(basso, per(cv, -1)), 0.5);
  l.push({ forma: 'scatola', c: piu(cv, Z), X, Y: per(verso(croce(X, Z)), 0.01), Z, k: 1, m: { colore: rgb('#a5452c'), trama: (x, _y, z, b) => per(b, (fra((x + 1) * 3) < 0.05 ? 0.78 : 0.94 + 0.06 * Math.sin(z * 8)) * (Math.abs(x) > 0.93 ? 0.8 : 1)) }, taglio: (x, _y, z) => z <= -Math.abs(x) * 0 + 1 && z >= -1 && (z + 1) / 2 <= (1 - Math.abs(x)) });
  return l;
}
/** La reliquia del santo: uno scrigno dorato col coperchio a capanna, su un basamento di pietra. */
function reliquia(): Solido[] {
  const oro: Materia = { ...OTTONE, colore: rgb('#d8a840'), trama: (x, y, z, b) => per(b, Math.abs(Math.abs(x) - 0.75) < 0.08 || Math.abs(Math.abs(z) - 0.7) < 0.08 || Math.abs(y) > 0.85 ? 1.18 : 0.95) };
  const l: Solido[] = [blocco([0, 0.45, 0], [0.3, 0.45, 0.3], { tipo: 'conci', colore: '#bdb39c', seme: 701, zoccolo: false }), cassa([0, 0.93, 0], [0.36, 0.04, 0.36], { colore: rgb('#cfc5ae') })];
  l.push(cassa([0, 1.17, 0], [0.22, 0.2, 0.3], oro), ...capanna(0, 0, 0.22, 0.3, 1.37, 0.18, { tipo: 'lastre', seme: 702, colore: '#d9ab45', sporto: 0.04, sp: 0.04 }, undefined, true).map((s) => ({ ...s, m: oro })));
  for (const [u, v] of [[0.23, 0], [0, 0.31]]) l.push(palla(P(u, 1.17, v), 0.045, { colore: rgb('#b02a2a'), lucido: 0.8 }));
  l.push(tubo(P(0, 1.5, 0), P(0, 1.78, 0), 0.025, 0.025, oro), tubo(piu(P(0, 1.68, 0), per(B, -0.1)), piu(P(0, 1.68, 0), per(B, 0.1)), 0.022, 0.022, oro, [0, 1, 0]));
  return l;
}

/** Il giro delle pale in 45 fotogrammi e 6 secondi, come il mulino di prima: un quarto di giro (le pale sono quattro). */
const GIRO = 45;
export const ALTRI: Record<string, Edificio> = {
  mulino: { n: GIRO, cols: 9, L: 440, A: 380, OX: 230, OY: 285, f: (i) => mulino(-(i / GIRO) / 4), durata: 6, SL: 28 },
  chiesa: { n: 1, L: 420, A: 520, OX: 210, OY: 360, f: chiesa, porta: PORTA_CHIESA, SL: 20 },
  cattedrale: { n: 1, L: 520, A: 680, OX: 250, OY: 500, f: cattedrale, porta: PORTA_CATTEDRALE, SL: 16 },
  lazzaretto: { n: 1, L: 400, A: 380, OX: 200, OY: 250, f: lazzaretto, SL: 26 },
  'sfollati-1': { n: 1, L: 400, A: 300, OX: 200, OY: 180, f: () => sfollati(1), SL: 30 },
  'sfollati-2': { n: 1, L: 400, A: 300, OX: 200, OY: 180, f: () => sfollati(2), SL: 30 },
  barca: { n: 1, L: 200, A: 220, OX: 100, OY: 160, f: barca, SL: 40, ombra: 0 },
  reliquia: { n: 1, L: 90, A: 120, OX: 45, OY: 95, f: reliquia, SL: 60, ombra: 0.25 },
};
// per non lasciare importazioni inutili quando si toglie qualcosa
void manto; void FERRO;

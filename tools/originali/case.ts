// Le nove case di città, disegnate da noi: case di pietra e d'intonaco coi tetti di coppi, una casa-torre, e tre case di campagna
// a graticcio o di pietra col tetto di paglia. Stanno su una tessera (2,83 m di lato) e ne escono un poco, come quelle di prima.
// La porta è sulla faccia +u (davanti a destra): il gioco specchia la casa quando la porta deve guardare dall'altra parte.
// Coordinate del lotto (architettura.ts): u verso destra in basso, v verso sinistra in basso, metri, origine al centro.
import { blocco, botte, camino, capanna, cassa, casa, edera, fronda, legna, legno, orcio, padiglione, pagliaio, tettoia, trave, type Buco, type Muro } from './architettura.ts';
import { rgb } from './mattoni.ts';
import { per, type Solido, type V } from './render.ts';

const VERDE = rgb('#4f6a3a'), MARRONE = rgb('#6e4a2a'), AZZURRO = rgb('#5d7686');
const finestra = (f: 'u' | 'v', c: number, y0: number, imposte?: V, w = 0.22, h = 0.5): Buco => ({ f, c, y0, y1: y0 + h, w, tipo: 'finestra', imposte });
const porta = (f: 'u' | 'v', c: number, w = 0.4, h = 1.75, arco = true): Buco => ({ f, c, y0: 0, y1: h, w, tipo: 'porta', arco });
/** Una pergola di pali e travi coperta di vite, sulla faccia `f`, da `a` a `b` lungo la faccia, sporgente di `fuori`. */
function pergola(f: 'u' | 'v', muro_: number, a: number, b: number, fuori: number, alto: number, seme: number): Solido[] {
  const l: Solido[] = [], m = legno('#6b4a2a', seme), at = (x: number, y: number, s: number): V => (f === 'u' ? [muro_ + s, y, x] : [x, y, muro_ + s]);
  for (const x of [a, b]) l.push(trave(at(x, 0, fuori), at(x, alto, fuori), 0.06, m));
  l.push(trave(at(a, alto, fuori), at(b, alto, fuori), 0.05, m));
  for (let i = 0; i <= 3; i++) { const x = a + ((b - a) * i) / 3; l.push(trave(at(x, alto + 0.04, 0), at(x, alto + 0.04, fuori + 0.15), 0.04, m)); }
  const c = at((a + b) / 2, alto + 0.12, fuori / 2);
  l.push(...fronda(c, f === 'u' ? [fuori * 0.6, 0.12, Math.abs(b - a) * 0.55] : [Math.abs(b - a) * 0.55, 0.12, fuori * 0.6], 34, seme, '#7a3f6a'));
  // e il tralcio che sale dal palo
  l.push(...fronda(at(b, alto * 0.5, fuori), [0.12, alto * 0.45, 0.12], 10, seme + 1));
  return l;
}
/** Il ballatoio di legno su mensole, con la ringhiera, sulla faccia +v. */
function ballatoio(muro_: number, a: number, b: number, y: number, seme: number): Solido[] {
  const l: Solido[] = [], m = legno('#7a5430', seme), s = legno('#5a3a20', seme + 2);
  l.push(cassa([(a + b) / 2, y, muro_ + 0.35], [Math.abs(b - a) / 2, 0.05, 0.35], m));
  for (let i = 0; i <= 4; i++) { const x = a + ((b - a) * i) / 4; l.push(trave([x, y + 0.03, muro_ + 0.68], [x, y + 0.75, muro_ + 0.68], 0.03, s)); }
  l.push(trave([a, y + 0.75, muro_ + 0.68], [b, y + 0.75, muro_ + 0.68], 0.035, s), trave([a, y + 0.4, muro_ + 0.68], [b, y + 0.4, muro_ + 0.68], 0.025, s));
  for (const x of [a + 0.15, b - 0.15]) l.push(trave([x, y - 0.5, muro_], [x, y - 0.03, muro_ + 0.6], 0.045, s));
  return l;
}
/** La scala di pietra addossata alla faccia +v, che sale verso -u fino a `y`. */
function scala(muro_: number, da: number, a: number, y: number, seme: number): Solido[] {
  const l: Solido[] = [], n = 7;
  for (let i = 0; i < n; i++) {
    const u = da + ((a - da) * (i + 0.5)) / n, h = (y * (i + 1)) / n;
    l.push(blocco([u, h / 2, muro_ + 0.32], [Math.abs(a - da) / n / 2 + 0.01, h / 2, 0.32], { tipo: 'pietra', colore: '#a49a88', seme: seme + i, zoccolo: false }));
  }
  return l;
}
/** Il recinto di pali e traverse lungo una spezzata. */
function recinto(punti: [number, number][], seme: number): Solido[] {
  const l: Solido[] = [], m = legno('#7d6040', seme);
  for (let i = 0; i + 1 < punti.length; i++) {
    const [u0, v0] = punti[i], [u1, v1] = punti[i + 1], n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 0.6));
    for (let k = 0; k <= n; k++) { const u = u0 + ((u1 - u0) * k) / n, v = v0 + ((v1 - v0) * k) / n; l.push(trave([u, 0, v], [u, 0.62, v], 0.035, m)); }
    for (const y of [0.25, 0.52]) l.push(trave([u0, y, v0], [u1, y, v1], 0.025, m));
  }
  return l;
}
/** Il pozzo: un anello di pietra, due pali e la carrucola. */
function pozzo(u: number, v: number, seme: number): Solido[] {
  const l: Solido[] = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, c: V = [u + 0.42 * Math.cos(a), 0.3, v + 0.42 * Math.sin(a)]; l.push(blocco(c, [0.14, 0.3, 0.14], { tipo: 'pietra', colore: '#a8a090', seme: seme + i, zoccolo: false })); }
  l.push(cassa([u, 0.5, v], [0.32, 0.02, 0.32], { colore: rgb('#1c2a30') }));
  const m = legno('#6b4a2a', seme);
  for (const s of [-1, 1]) l.push(trave([u, 0.5, v + s * 0.52], [u, 1.45, v + s * 0.52], 0.045, m));
  l.push(trave([u, 1.42, v - 0.56], [u, 1.42, v + 0.56], 0.04, m));
  return l;
}

const PIETRA: Muro = { tipo: 'pietra', colore: '#a99f8c', seme: 1 };
const muroDi = (o: Partial<Muro>, seme: number): Muro => ({ ...PIETRA, ...o, seme });

export const CASE: (() => Solido[])[] = [
  // 1. casa di pietra col tetto a capanna lungo v, la pergola a sinistra, orci e legna
  () => {
    const M = muroDi({ buchi: [porta('u', 0.3), finestra('u', -1.2, 1.1, MARRONE), finestra('v', 0.4, 1.1, MARRONE), finestra('v', -0.8, 1.1)] }, 11);
    return [casa(0, 0, 1.45, 2.1, 2.2, M), ...capanna(0, 0, 1.45, 2.1, 2.2, 1.0, { tipo: 'coppi', seme: 11 }, M, true),
      ...pergola('v', 2.1, -1.1, 1.2, 0.95, 1.85, 12), ...orcio(1.75, 1.2, 0.55, 1), ...orcio(1.95, 0.9, 0.42, 2), ...legna(1.85, -1.3, 0.9, true, 3), ...edera('u', 1.45, -0.55, 1.6, 0.45, 13)];
  },
  // 2. casa a due piani d'intonaco coi cantoni, timpano davanti con la bifora, ballatoio e scala sulla sinistra
  () => {
    const M = muroDi({ tipo: 'intonaco', colore: '#d9c9a6', cantoni: true, buchi: [porta('u', 0.0, 0.42), { f: 'u', c: 0, y0: 2.35, y1: 3.05, w: 0.34, tipo: 'bifora' }, finestra('v', 0.9, 2.2, VERDE, 0.22, 0.55), porta('v', -0.55, 0.34, 1.7, false), finestra('v', -0.6, 0.6)] }, 21);
    M.buchi![3] = { ...M.buchi![3], y0: 1.85, y1: 3.4 };
    return [casa(0, 0, 1.55, 1.95, 3.5, M), ...capanna(0, 0, 1.55, 1.95, 3.5, 0.95, { tipo: 'coppi', seme: 21 }, M),
      ...ballatoio(1.95, -1.25, 0.2, 1.85, 22), ...scala(1.95, 1.35, 0.25, 1.82, 23), ...orcio(1.85, -1.5, 0.5, 4), ...edera('v', 1.95, 1.4, 1.4, 0.35, 24)];
  },
  // 3. casa bassa col tetto a padiglione e il portico di due archi davanti
  () => {
    const M = muroDi({ tipo: 'intonaco', colore: '#cfa978', cantoni: true, buchi: [porta('u', 0.45, 0.38, 1.7, false), finestra('u', -1.0, 1.0, VERDE), finestra('v', 0.7, 1.0, VERDE), finestra('v', -0.9, 1.0, VERDE)] }, 31);
    const arcate: Muro = { tipo: 'conci', colore: '#bdb29c', seme: 32, buchi: [{ f: 'u', c: -0.15, y0: 0, y1: 1.85, w: 0.55, arco: true, tipo: 'nero' }, { f: 'u', c: 1.15, y0: 0, y1: 1.85, w: 0.55, arco: true, tipo: 'nero' }, { f: 'v', c: 2.05, y0: 0, y1: 1.85, w: 0.3, arco: true, tipo: 'nero' }] };
    return [casa(-0.3, 0, 1.15, 2.1, 2.3, M), blocco([1.55, 1.15, 0.5], [0.4, 1.15, 1.15], { ...arcate }), cassa([1.4, 1.1, 0.5], [0.3, 1.0, 1.0], { colore: rgb('#2a221c') }),
      ...padiglione(0, 0, 1.95, 2.1, 2.3, 1.05, { tipo: 'coppi', seme: 31 }), ...orcio(1.05, 2.35, 0.55, 5), ...edera('v', 2.1, -1.4, 1.7, 0.5, 33), ...fronda([2.25, 0.3, -1.6], [0.3, 0.25, 0.3], 12, 34, '#c84a6a')];
  },
  // 4. casa di pietra con l'annesso più basso a sinistra, coperto a parte
  () => {
    const M = muroDi({ buchi: [porta('u', -0.35, 0.4), finestra('u', -1.4, 1.2, MARRONE)] }, 41);
    const N = muroDi({ tipo: 'intonaco', colore: '#d6c6a4', buchi: [finestra('u', 1.6, 0.9, VERDE, 0.2, 0.45), finestra('v', 0.1, 0.9, VERDE, 0.2, 0.45), porta('v', -0.9, 0.36, 1.6, false)] }, 42);
    return [casa(0, -0.65, 1.4, 1.45, 2.4, M), ...capanna(0, -0.65, 1.4, 1.45, 2.4, 1.05, { tipo: 'coppi', seme: 41 }, M),
      casa(-0.2, 1.45, 1.2, 0.75, 1.75, N), ...capanna(-0.2, 1.45, 1.2, 0.75, 1.75, 0.55, { tipo: 'coppi', seme: 43, colore: '#a85c38' }, N),
      ...botte(1.45, 1.6, 6), ...botte(1.62, 1.05, 7), ...edera('u', 1.4, -1.6, 1.9, 0.4, 44), ...fronda([1.7, 0.25, -1.75], [0.25, 0.22, 0.25], 10, 45)];
  },
  // 5. casa-torre stretta e alta, tetto a piramide, una tettoia sopra la porta
  () => {
    const M = muroDi({ tipo: 'conci', colore: '#b1a890', buchi: [porta('u', 0, 0.42, 1.8), finestra('u', 0, 2.6, undefined, 0.16, 0.5), { f: 'u', c: 0, y0: 3.7, y1: 4.25, w: 0.3, tipo: 'bifora' }, finestra('v', 0.1, 1.6, undefined, 0.12, 0.45), finestra('v', 0.1, 3.3, MARRONE, 0.2, 0.55)] }, 51);
    const T = muroDi({ tipo: 'intonaco', colore: '#dccfb0', buchi: [finestra('u', 1.4, 0.95, VERDE, 0.2, 0.45), finestra('v', 0.3, 0.95, VERDE)] }, 52);
    return [casa(0, -0.5, 1.2, 1.2, 4.6, M), ...padiglione(0, -0.5, 1.2, 1.2, 4.6, 1.1, { tipo: 'coppi', seme: 51 }),
      casa(-0.1, 1.35, 1.05, 0.7, 1.9, T), ...capanna(-0.1, 1.35, 1.05, 0.7, 1.9, 0.5, { tipo: 'coppi', seme: 53 }, T),
      ...capanna(1.45, -0.5, 0.28, 0.6, 2.05, 0.22, { tipo: 'coppi', seme: 54, sporto: 0.1 }), ...orcio(1.6, 0.7, 0.5, 8), ...edera('u', 1.2, -1.45, 2.6, 0.35, 55)];
  },
  // 6. casa d'intonaco bianco con la tettoia di legno davanti, su pali, e le botti
  () => {
    const M = muroDi({ tipo: 'intonaco', colore: '#e2d8c0', cantoni: true, buchi: [porta('u', 0.2, 0.4, 1.75, false), finestra('u', -1.2, 1.05, AZZURRO), finestra('v', 0.3, 1.05, AZZURRO), finestra('v', -0.9, 1.05, AZZURRO)] }, 61);
    const m = legno('#6b4a2a', 62), l: Solido[] = [casa(-0.25, 0, 1.2, 2.05, 2.35, M), ...capanna(-0.25, 0, 1.2, 2.05, 2.35, 1.0, { tipo: 'coppi', seme: 61 }, M, true)];
    for (const v of [-1.6, 0, 1.6]) l.push(trave([1.85, 0, v], [1.85, 1.95, v], 0.07, m));
    l.push(trave([1.85, 1.95, -1.85], [1.85, 1.95, 1.85], 0.06, m), tettoia('u', 0.95, -2.0, 2.0, 2.2, 1.9, 1.08, { tipo: 'scandole', seme: 63, colore: '#9a7a50' }));
    return [...l, ...botte(1.5, -1.0, 9), ...botte(1.55, -1.55, 10), ...legna(1.5, 1.25, 0.8, true, 11), ...fronda([0.6, 0.2, 2.35], [0.45, 0.2, 0.2], 14, 64, '#d8c040')];
  },
  // 7. casa a graticcio col tetto di paglia ripido e il camino
  () => {
    const M = muroDi({ tipo: 'graticcio', colore: '#e2d3b0', buchi: [porta('u', 0.35, 0.38, 1.7, false), finestra('u', -1.05, 1.0, undefined, 0.2, 0.4), finestra('v', 0.6, 1.0, undefined, 0.2, 0.4), finestra('v', -0.8, 1.0, undefined, 0.2, 0.4)] }, 71);
    return [blocco([0, 0.15, 0], [1.42, 0.15, 2.0], { tipo: 'pietra', colore: '#9d9482', seme: 72 }), casa(0, 0, 1.35, 1.95, 2.2, M, 0.3), ...capanna(0, 0, 1.35, 1.95, 2.2, 1.55, { tipo: 'paglia', seme: 71, sporto: 0.38, sp: 0.22 }, M, true),
      ...camino(-0.4, -1.3, 2.4, 3.75, 73), ...legna(1.75, -1.2, 1.0, true, 12), ...fronda([1.75, 0.2, 1.5], [0.25, 0.2, 0.35], 10, 74)];
  },
  // 8. casa bassa di pietra con un grande tetto di paglia a padiglione, il recinto e il pozzo
  () => {
    const M = muroDi({ tipo: 'pietra', colore: '#a69c88', buchi: [porta('u', -0.1, 0.38, 1.6, false), finestra('v', 0.3, 0.9, undefined, 0.2, 0.4)] }, 81);
    return [casa(-0.2, -0.15, 1.3, 1.8, 1.7, M), ...padiglione(-0.2, -0.15, 1.3, 1.8, 1.7, 1.45, { tipo: 'paglia', seme: 81, sporto: 0.42, sp: 0.24 }),
      ...recinto([[1.6, -1.9], [2.25, -1.9], [2.25, 0.9], [1.95, 0.9]], 82), ...pozzo(1.75, 1.85, 83), ...fronda([2.3, 0.18, -0.6], [0.15, 0.18, 0.5], 9, 84)];
  },
  // 9. casa a graticcio con la stalla di tavole accanto e il pagliaio
  () => {
    const M = muroDi({ tipo: 'graticcio', colore: '#dcc9a0', seme: 91, buchi: [porta('u', 0.05, 0.38, 1.7, false), finestra('u', -0.85, 1.0, undefined, 0.2, 0.4)] }, 91);
    const S = muroDi({ tipo: 'legno', colore: '#8a6540', buchi: [{ f: 'u', c: 1.25, y0: 0, y1: 1.5, w: 0.45, tipo: 'nero' }] }, 92);
    return [casa(0, -0.75, 1.3, 1.25, 2.3, M), ...capanna(0, -0.75, 1.3, 1.25, 2.3, 1.4, { tipo: 'paglia', seme: 91, sporto: 0.35, sp: 0.22 }, M),
      casa(-0.15, 1.25, 1.1, 0.75, 1.65, S), ...capanna(-0.15, 1.25, 1.1, 0.75, 1.65, 0.7, { tipo: 'paglia', seme: 93, sporto: 0.3, sp: 0.18 }, S, true),
      ...camino(-0.6, -1.4, 2.6, 3.95, 94), ...pagliaio(1.9, 1.9, 95), ...legna(1.65, -1.55, 0.7, true, 13)];
  },
];
export const unaCasa = (i: number): Solido[] => CASE[i]();
// per i colori dei fogli di prova
export const SFONDO = per(rgb('#74864a'), 1);

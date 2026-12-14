/**
 * Gli anelli dei patti sulla carta del regno: due signori legati da un patto hanno lo stesso anello intorno al medaglione.
 * In cima all'anello un tondo dice di che patto si tratta: le spade per l'alleanza militare, il ramo d'ulivo per la pace.
 * Li usano la carta di fine anno (view.ts, mapMarkers) e la cartina in fondo al trattato (trattato-view.ts).
 */
import { wealthIndex } from '../../domain/rank';
import type { GameState, Player } from '../../domain/types';
import { medalPos } from '../../ui/map';
import { alleati, type SpadeState } from './rules';

export type Patto = 'alleanza' | 'pace';
/** Fondo e tratti dell'anello. Le alleanze hanno tratti corti e fitti, le paci tratti lunghi; ogni coppia ha la sua trama. */
export type Trama = readonly [string, string];
export const TRAME: Record<Patto, readonly Trama[]> = {
  alleanza: [['#e3bb4f', '#1e1a18'], ['#f6ead0', '#b3202a'], ['#7fc4e8', '#16324f'], ['#a5d67a', '#2b2118']],
  pace: [['#f6f1df', '#4d8b3a'], ['#f6f1df', '#2f78ad'], ['#f6f1df', '#b0702a'], ['#f6f1df', '#7d4a9c'], ['#f6f1df', '#1f8a80'], ['#f6f1df', '#a8476a']],
};
const TRATTI: Record<Patto, readonly [number, number]> = { alleanza: [4, 8], pace: [16, 9] };
export const tramaDi = (k: Patto, n: number): Trama => TRAME[k][n % TRAME[k].length];

/** Gli anelli di uno stesso medaglione stanno uno fuori dall'altro, a questa distanza. */
const PASSO = 10;
/** Gradi fra i simboli di due anelli vicini dello stesso medaglione, perché non si coprano. */
const VENTAGLIO = 32;
const INCHIOSTRO = '#2b2118';

const FOGLIE: readonly [number, number, number][] = [[-3.5, 0, -100], [1, 5, 10], [0, -3.5, -105], [5, 1.2, 5], [6.4, -7.5, -60]];
const SIMBOLI: Record<Patto, string> = {
  alleanza: '<path d="M-6.5 -6.5 L6 6 M6.5 -6.5 L-6 6" stroke="#4a4640" stroke-width="2.6" stroke-linecap="round"/><path d="M-7.5 2.5 L-2.5 7.5 M7.5 2.5 L2.5 7.5" stroke="#8b2a1e" stroke-width="2.4" stroke-linecap="round"/>',
  pace: `<path d="M-7 7 Q0 3 6 -7" fill="none" stroke="#5a3d26" stroke-width="1.8" stroke-linecap="round"/>${
    FOGLIE.map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2" transform="rotate(${a} ${x} ${y})" fill="#4d8b3a" stroke="#2d5a22" stroke-width=".8"/>`).join('')}`,
};

/**
 * Un anello: centro, raggio, trama, e il tondo col simbolo all'angolo `su` (gradi: -90 è in cima). `s`: ingrandimento dei tratti
 * e del simbolo (la cartina del trattato è piccola sullo schermo).
 */
export function anello(k: Patto, cx: number, cy: number, r: number, trama: Trama, titolo: string, su = -90, s = 1): string {
  const a = (su * Math.PI) / 180, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
  const giro = (colore: string, w: number, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colore}" stroke-width="${w * s}"${extra}/>`;
  return `<g class="map-${k}"><title>${titolo}</title>
    ${giro(INCHIOSTRO, 9)}${giro(trama[0], 6)}${giro(trama[1], 6, ` stroke-dasharray="${TRATTI[k].map(v => v * s).join(' ')}"`)}
    <g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})"><circle r="12.5" fill="#fff8e6" stroke="${INCHIOSTRO}" stroke-width="1.8"/>${SIMBOLI[k]}</g></g>`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const inGioco = (ps: Player[], a: number, b: number) => !!ps[a] && !!ps[b] && ps[a].caduto === undefined && ps[b].caduto === undefined;

/** I patti in vigore, ognuno con la sua trama: prima le alleanze, poi le paci (non fra alleati: l'alleanza vale già come pace). */
export function pattiInVigore(st: SpadeState, state: GameState): { k: Patto; a: number; b: number; trama: Trama; titolo: string }[] {
  const ps = state.players, nome = (i: number) => esc(ps[i].name);
  return [
    ...(st.alleanze ?? []).filter(x => inGioco(ps, x.a, x.b))
      .map((x, n) => ({ k: 'alleanza' as const, a: x.a, b: x.b, trama: tramaDi('alleanza', n), titolo: `alleati: ${nome(x.a)} e ${nome(x.b)}` })),
    ...(st.trattati ?? []).filter(x => x.fino >= state.q && inGioco(ps, x.a, x.b) && !alleati(st, x.a, x.b))
      .map((x, n) => ({ k: 'pace' as const, a: x.a, b: x.b, trama: tramaDi('pace', n), titolo: `in pace fino al ${900 + x.fino}: ${nome(x.a)} e ${nome(x.b)}` })),
  ];
}

/** Gli anelli di tutti i patti sulla carta del regno. */
export function anelliPatti(st: SpadeState, state: GameState): string {
  const ps = state.players, vivi = ps.map((_, i) => i).filter(i => ps[i].caduto === undefined);
  // il più ricco ha la corona in cima al medaglione: i suoi simboli le stanno accanto
  const primo = vivi.reduce((a, b) => (wealthIndex(ps[b]) > wealthIndex(ps[a]) ? b : a), vivi[0]);
  const quanti = new Map<number, number>();
  return pattiInVigore(st, state).flatMap(p => [p.a, p.b].map(i => {
    const n = quanti.get(i) ?? 0, [cx, cy, r] = medalPos(ps[i].feudo);
    quanti.set(i, n + 1);
    return anello(p.k, cx, cy, r + 10 + n * PASSO, p.trama, p.titolo, -90 - (n + (i === primo ? 1 : 0)) * VENTAGLIO);
  })).join('');
}

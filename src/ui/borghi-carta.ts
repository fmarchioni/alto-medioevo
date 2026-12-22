/**
 * La carta dei borghi vicini: il pezzo della carta antica attorno al feudo, come nella scheda della città
 * (src/ui/benvenuto.ts), con lo stemma della città e quelli dei suoi borghi. Solo disegno.
 */
import { FEUDI } from '../domain/rank';
import { MAP_IMAGE, MAP_POS, MAP_SIZE } from './map';
import { stemma } from './stemmi';
import { stemmaBorgo } from './stemmi-borghi';

/** Il ritaglio, in unità della carta. */
const W = 340, H = 80;
/** Sotto questa riga della carta c'è la cornice graduata. */
const FONDO = 766;

/**
 * Dove sta ogni borgo sulla carta (sulla terraferma), nell'ordine dei borghi del feudo. Dal 2026-12-22, coi nomi veri, i posti sono
 * dati da ovest a est come stanno i borghi veri (la carta antica non è fedele: conta solo chi sta a sinistra e chi a destra).
 */
const POS: readonly (readonly [number, number])[][] = [
  [[290, 248], [345, 218], [118, 218]], // Collegno, Testona, Rivoli
  [[455, 190], [215, 225], [420, 230]], // Vimercate, Castelseprio, Monza
  [[372, 208], [492, 206], [335, 165]], // Soave, Legnago, Peschiera
  [[600, 266], [465, 264], [415, 222]], // Cervia, Forlì, Faenza
  [[515, 404], [665, 424], [685, 380]], // Marino, Albano, Tuscolo
  [[735, 473], [705, 440], [870, 474]], // Montesarchio, Sant'Agata de' Goti, Avellino
  [[790, 450], [835, 490], [652, 452]], // Acerra, Nola, Pozzuoli
  [[892, 464], [768, 424], [818, 460]], // Modugno, Giovinazzo, Bitonto
  [[672, 754], [768, 735], [720, 750]], // Carini, Cefalù, Corleone
];

export interface BorgoSullaCarta { nome: string; stato: 'fame' | 'chiede' | 'quieto'; /** covo di briganti */ covo?: boolean }

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tra = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Il cartiglio con il nome, sotto il punto (il font C64 è largo quanto il corpo). */
function cartiglio(x: number, y: number, nome: string, cls: string): string {
  const w = nome.length * 4.4 + 5;
  return `<rect class="bc-cart ${cls}" x="${x - w / 2}" y="${y + 3.5}" width="${w}" height="7.4" rx="1.2"/>
    <text class="bc-nome ${cls}" x="${x}" y="${y + 9}" font-size="4.9" text-anchor="middle" textLength="${w - 5}" lengthAdjust="spacingAndGlyphs">${esc(nome)}</text>`;
}

export function cartaBorghi(feudo: number, borghi: readonly BorgoSullaCarta[]): string {
  const [cx, cy] = MAP_POS[feudo] ?? MAP_POS[4], pos = POS[feudo] ?? POS[4];
  // in altezza il ritaglio si centra su stemmi e cartigli, così nessuno resta tagliato
  const ys = pos.map(([, y]) => y), alto = Math.min(cy - 31, ...ys.map(y => y - 21)), basso = Math.max(cy + 11, ...ys.map(y => y + 10));
  const x0 = tra(cx - W / 2, 0, MAP_SIZE.w - W), y0 = tra((alto + basso - H) / 2, 0, FONDO - H);
  const luoghi = borghi.slice(0, pos.length).map((b, i) => ({ ...b, x: pos[i][0], y: pos[i][1] }));
  return `<svg class="borghi-carta" viewBox="${x0} ${y0} ${W} ${H}" role="img" aria-label="I borghi attorno a ${FEUDI[feudo] ?? ''}">
    <image href="${MAP_IMAGE}" x="0" y="0" width="${MAP_SIZE.w}" height="${MAP_SIZE.h}" preserveAspectRatio="none"/>
    ${luoghi.map(b => `<path class="bc-strada" d="M${cx} ${cy} Q${(cx + b.x) / 2} ${(cy + b.y) / 2 - 6} ${b.x} ${b.y}"/>`).join('')}
    ${stemma(feudo, FEUDI[feudo] ?? '', `x="${cx - 12}" y="${cy - 30}" width="24" height="29"`)}
    ${cartiglio(cx, cy - 1, FEUDI[feudo] ?? '', 'citta')}
    ${luoghi.map(b => `<g class="bc-borgo${b.covo ? ' covo' : ''}">
      ${b.stato === 'fame' ? `<circle class="bc-fame" cx="${b.x}" cy="${b.y - 9}" r="13"/>` : ''}
      ${stemmaBorgo(b.nome, `x="${b.x - 8}" y="${b.y - 19}" width="16" height="19.2"`)}
      ${cartiglio(b.x, b.y - 2, b.nome, b.covo ? 'covo' : b.stato)}</g>`).join('')}
  </svg>`;
}

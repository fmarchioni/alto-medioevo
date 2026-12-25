// Che cosa si vede in ogni fotogramma: unità, azione, istante (0-1), direzione (0-15, 0 est, in senso orario).
import { figura } from './figure.ts';
import { ariete, masso, trabucco, type AzioneMacchina } from './macchine.ts';
import type { AzioneId } from './mattoni.ts';
import { UOMINI, type UnitaId } from './popoli.ts';
import { disegna, type Solido, type V } from './render.ts';

export const UNITA: string[] = [...UOMINI, 'ariete', 'trabucco', 'masso'];
/** Punti per metro negli atlanti: un uomo in piedi è alto una cinquantina di punti. */
export const PUNTI = 32;
/** Pixel di mondo per metro: un uomo è alto 22 px, come nel gioco (tools/assalto/aoe.mjs). */
const MONDO = 13.4;
/** Le unità più grandi di così nel gioco: il re è alto 26 px. */
export const scala = (u: string): number => (u === 'masso' ? 1 : (MONDO / PUNTI) * (u === 're' ? 26 / 22 : 1));
/** Tessere percorse in un giro della camminata, perché i piedi non scivolino. */
export const passo = (u: string): number => (u === 'ariete' ? 1 : u === 'trabucco' ? 1.6 : u.startsWith('cav-') ? 1.1 : 0.62);
export const AZIONI: Record<string, AzioneId> = { va: 'walk', colpisce: 'attack', fermo: 'idle', muore: 'death' };
/** Istante del nostro disegno in cui si scocca o si colpisce -> quello che il gioco si aspetta (grafica-aoe.ts, TEMPI). */
const ARCO = 0.515;
const scocca = (t: number, parte: number) => (t < parte ? (t / parte) * ARCO : ARCO + ((t - parte) / (1 - parte)) * (1 - ARCO));

const girata = (l: Solido[], dir: number): Solido[] => {
  const a = (dir * Math.PI) / 8, c = Math.cos(a), s = Math.sin(a), g = (v: V): V => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
  return l.map((o) => ({ ...o, c: g(o.c), X: g(o.X), Y: g(o.Y), Z: g(o.Z) }));
};
export function fotogramma(u: string, az: string, t: number, dir: number, w: number, h: number, ox: number, oy: number, punti = PUNTI): { px: Uint8Array; sq: Uint8Array } {
  if (u === 'masso') return disegna(masso(t), w, h, ox, oy, punti);
  if (u === 'ariete' || u === 'trabucco') return disegna(girata((u === 'ariete' ? ariete : trabucco)(az as AzioneMacchina, t), dir), w, h, ox, oy, punti, 34);
  // il re non combatte: al posto del colpo sta fermo
  const arco = u.includes('arciere'), q = az === 'colpisce' && arco ? scocca(t, 0.65) : t;
  return disegna(figura(u as UnitaId, u === 're' && az === 'colpisce' ? 'idle' : AZIONI[az], q, dir), w, h, ox, oy, punti);
}
/** Le parti della squadra col colore c, come farà il gioco: serve ai fogli di prova. */
export function tinta({ px, sq }: { px: Uint8Array; sq: Uint8Array }, c: V): Uint8Array {
  const o = px.slice();
  for (let i = 0; i < o.length; i += 4) if (sq[i]) for (let j = 0; j < 3; j++) o[i + j] = Math.min(255, o[i + j] + Math.min(255, c[j] * (sq[i + 1] / 255) * 1.8) * (sq[i] / 255) * 1.12);
  return o;
}

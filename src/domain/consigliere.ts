/**
 * Il consigliere di corte (opzione `consigliere`): prende il posto del sensale di piazza per i giocatori.
 *
 * Si assume una volta, alle rendite, e resta al servizio finché non lo si congeda o non lo si cambia; il compenso si paga
 * a fine anno e raddoppia a ogni rango, come quello del sensale. Tre gradi di bravura:
 * - Frate Ilario: a fine anno la lettera sullo stato del feudo e una "mossa del consigliere" (la scelta del bot esperto
 *   che più differiva dalla vostra, src/ui/ombra.ts);
 * - Maestro Gerberto: due mosse, e alle rendite il consiglio sulle gabelle (errore 7) "da palazzo": sa come stavano
 *   popolo e mercanti a inizio anno e gli umori di piazza dell'anno scorso, non che cosa è successo durante l'anno;
 * - Ser Liutprando: tre mosse, il consiglio sulle gabelle (errore 5; sente anche gli umori di piazza di quest'anno, ma
 *   nemmeno lui sa che cosa è successo durante l'anno), e durante l'anno vi dice prima che cosa
 *   farebbe lui (la delibera e i dispendimenti del bot esperto).
 * Senza consigliere, a fine anno resta la battuta di Frate Anselmo.
 *
 * I signori del computer non hanno consigliere: assoldano il sensale come prima (src/domain/sensale.ts).
 */
import { rankOf } from './rank';
import { hasSensale, scontoConsiglieri, SENSALE_RANK, type SensaleId } from './sensale';
import type { Game } from './turn';
import type { ActionResult, Player } from './types';

export type GradoConsigliere = 1 | 2 | 3;
export const GRADI: readonly GradoConsigliere[] = [1, 2, 3];

export interface Consigliere {
  nome: string;
  ruolo: string;
  /** compenso annuo da messere (raddoppia a ogni rango) */
  base: number;
  /** mosse rivelate a fine anno */
  mosse: number;
  /** il giudizio sulle gabelle, con l'errore del sensale corrispondente (null: non lo dà) */
  sensale: SensaleId | null;
  /** dice prima, durante l'anno, che cosa farebbe */
  prima: boolean;
}

export const CONSIGLIERI: Record<GradoConsigliere, Consigliere> = {
  1: { nome: 'Frate Ilario', ruolo: 'monaco e notaio', base: 40, mosse: 1, sensale: null, prima: false },
  2: { nome: 'Maestro Gerberto', ruolo: 'maestro di corte', base: 100, mosse: 2, sensale: 'cecco', prima: false },
  3: { nome: 'Ser Liutprando', ruolo: 'consigliere del re', base: 200, mosse: 3, sensale: 'baldo', prima: true },
};

/** Il compenso annuo del consigliere per il signore di questo rango. */
export const costoConsigliere = (rango: number, grado: GradoConsigliere, p?: Player) => Math.floor(CONSIGLIERI[grado].base * SENSALE_RANK[Math.max(0, Math.min(4, rango - 1))] * scontoConsiglieri(p));

/** Il consigliere al servizio del signore `i` (null: nessuno, o partita senza consiglieri). */
export function consigliereDi(g: Game, i = g.state.current): GradoConsigliere | null {
  if (!g.state.options.consigliere) return null;
  return g.state.consiglieri?.[i] ?? null;
}

/** Assume il consigliere di grado `grado` (o lo cambia): si paga a fine anno. */
export function assumiConsigliere(g: Game, grado: GradoConsigliere): ActionResult {
  if (!g.state.options.consigliere) return { ok: false, reason: 'in questa partita non ci sono consiglieri di corte' };
  if (!GRADI.includes(grado)) return { ok: false, reason: 'consigliere sconosciuto' };
  const me = g.state.current, all = (g.state.consiglieri ??= g.state.players.map(() => null));
  while (all.length <= me) all.push(null);
  if (all[me] === grado) return { ok: false, reason: `${CONSIGLIERI[grado].nome} è già al vostro servizio` };
  all[me] = grado;
  incaricaGabelle(g);
  return { ok: true };
}

/** Congeda il consigliere. */
export function congedaConsigliere(g: Game): ActionResult {
  const me = g.state.current;
  if (!consigliereDi(g)) return { ok: false, reason: 'non avete un consigliere' };
  g.state.consiglieri![me] = null;
  return { ok: true };
}

/**
 * Alle rendite: il consigliere che giudica le gabelle lo fa come il sensale corrispondente, senza altro compenso (il
 * sensale "assoldato" per l'anno è lui).
 */
export function incaricaGabelle(g: Game): void {
  const grado = consigliereDi(g), who = grado ? CONSIGLIERI[grado].sensale : null;
  if (!who || g.state.phase.kind !== 'rendite' || hasSensale(g)) return;
  const me = g.state.current;
  // lo scarto della stima è fisso per l'anno, come per il sensale: dal seme di partita, anno e signore
  let h = 2166136261;
  for (const v of [g.state.q, me, 0xc0115e, ...g.state.players.map(p => p.feudo)]) h = Math.imul(h ^ v, 16777619) >>> 0;
  const err = CONSIGLIERI[grado!].sensale === 'baldo' ? 5 : 7;
  const e1 = ((h % 1000) / 1000) * 2 - 1, e2 = (((h >>> 10) % 1000) / 1000) * 2 - 1;
  (g.state.sensale ??= g.state.players.map(() => null))[me] = {
    q: g.state.q, who, errU: Math.round(e1 * err), errF: Math.round(e2 * err),
    // sta a palazzo: sa come stavano popolo e mercanti a inizio anno, non che cosa è successo dopo
    palazzo: grado === 3 ? 'anno' : 'passato',
  };
}

/** Fine dell'anno del signore di turno: paga il consigliere. Ritorna il compenso (0: nessuno). */
export function pagaConsigliere(g: Game): number {
  const grado = consigliereDi(g);
  if (!grado) return 0;
  const cost = costoConsigliere(rankOf(g.player), grado, g.player);
  g.player.scudi -= cost;
  return cost;
}

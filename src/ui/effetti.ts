/**
 * Quale effetto sonoro (suoni.ts) accompagna la schermata del momento: l'incendio crepita, l'alluvione
 * scroscia, gli Ungari arrivano al galoppo... Suona all'apertura della schermata, insieme alla traccia
 * breve della musica (stacchi.ts). La stessa schermata ridisegnata non lo fa ripartire (`key`).
 */
import type { FattoId } from '../domain/fatti';
import type { FactionId } from '../domain/fazioni';
import { FUGA_EVENT, RIOT_EVENT } from '../domain/gabelle';
import type { Game } from '../domain/turn';
import { haTema } from './musica';
import { pesteInCitta } from './stacchi';
import type { Suono } from './suoni';

/** Gli imprevisti, per numero. */
const EVENTO: Record<number, Suono> = {
  3: 'tosse', // peste
  5: 'alluvione',
  6: 'crollo', // cloaca romana
  7: 'colpi', // briganti alle porte del palazzo
  8: 'porta', // il ciambellano fugge
  [RIOT_EVENT]: 'folla',
  [FUGA_EVENT]: 'porta',
};

/** Le fazioni arrivano: i Franchi, i Longobardi e i Bizantini col corno, gli Ungari al galoppo, i Saraceni dal mare. */
const FAZIONE: Record<FactionId, Suono> = { franchi: 'corno', longobardi: 'corno', bizantini: 'corno', ungari: 'cavalli', saraceni: 'onde' };

/** I fatti del reame. */
const FATTO: Partial<Record<FattoId, Suono>> = {
  incendio: 'fuoco', piogge: 'pioggia', cavallette: 'mosche', muffa: 'mosche',
  mulino: 'mulino', mulinoGuasto: 'mulino', reliquia: 'campane', visitaRe: 'corno',
};

/** L'effetto della schermata (null: nessuno). */
export function effettoDi(g: Game): { suono: Suono; key: string } | null {
  const st = g.state, ph = st.phase, base = `${st.q}-${st.current}-${ph.kind}`;
  switch (ph.kind) {
    case 'evento': {
      if (ph.faction) {
        // prima l'arrivo; poi, se si è combattuto, le spade
        // (chi ha un tema suo arriva solo con quello)
        if (ph.awaitingChoice && haTema(ph.faction)) return null;
        if (ph.awaitingChoice) return { suono: FAZIONE[ph.faction] ?? 'corno', key: `${base}-${ph.eventId}-prima` };
        return ph.outcome?.win !== undefined ? { suono: 'spade', key: `${base}-${ph.eventId}-esito` } : null;
      }
      // il ciambellano in fuga per la città: il campanello d'allarme, perché lo si cerchi subito
      if (ph.caccia && ph.awaitingChoice) return { suono: 'allarme', key: `${base}-${ph.eventId}-caccia` };
      // la rivolta o l'alluvione da fermare nella città: anche loro col campanello; dopo, l'effetto di sempre
      if (ph.abilita && ph.awaitingChoice) return { suono: 'allarme', key: `${base}-${ph.eventId}-abilita` };
      // la vignetta dei morti della peste in città: nessun suono (c'è la musica)
      if (pesteInCitta(g)) return null;
      if (ph.eventId === 7 && !ph.awaitingChoice) return ph.outcome?.win !== undefined ? { suono: 'spade', key: `${base}-7-esito` } : null;
      const s = EVENTO[ph.eventId];
      return s ? { suono: s, key: `${base}-${ph.eventId}${ph.awaitingChoice ? '-prima' : ''}` } : null;
    }
    case 'fatto': {
      // l'incendio da spegnere nella città: il campanello d'allarme; domato, niente
      if (ph.fiamme && ph.awaitingChoice) return { suono: 'allarme', key: `${base}-${ph.id}-fiamme` };
      // le cavallette da scacciare e il ciambellano in fuga: anche loro col campanello
      if ((ph.sciami || ph.caccia) && ph.awaitingChoice) return { suono: 'allarme', key: `${base}-${ph.id}-prova` };
      if (ph.preso && ph.awaitingChoice) return null;
      if (ph.outcome?.danno !== undefined) return null;
      const s = FATTO[ph.id];
      return s ? { suono: s, key: `${base}-${ph.id}` } : null;
    }
    case 'successione':
      return { suono: 'campane', key: base };
    case 'arresto':
      return { suono: 'metallo', key: base };
    default:
      return null;
  }
}

/**
 * La voce del momento, sopra l'effetto: un grido della gente (public/suoni/voci). Il ciambellano che scappa col denaro ("Al
 * ladro!"), l'incendio, le cavallette, la ribellione; la peste la grida app.ts quando arriva nei borghi o in città. Una volta
 * sola per imprevisto (`key`).
 */
export function voceDi(g: Game): { voce: Suono; key: string } | null {
  const st = g.state, ph = st.phase, base = `voce-${st.q}-${st.current}`;
  if (ph.kind === 'evento') {
    if (ph.caccia) return { voce: 'voceLadro', key: `${base}-${ph.eventId}` };
    if (ph.eventId === RIOT_EVENT) return { voce: 'voceRibellione', key: `${base}-${ph.eventId}` };
    // la peste del listato (l'imprevisto 3): è in città; con la peste dei borghi la voce l'ha già gridata app.ts a inizio anno
    if (ph.eventId === 3 && !pesteInCitta(g)) return { voce: 'vocePesteCitta', key: `${base}-${ph.eventId}` };
    return null;
  }
  if (ph.kind === 'fatto') {
    const v: Partial<Record<FattoId, Suono>> = { incendio: 'voceFuoco', cavallette: 'voceCavallette' };
    if (ph.caccia) return { voce: 'voceLadro', key: `${base}-${ph.id}` };
    const x = v[ph.id];
    return x ? { voce: x, key: `${base}-${ph.id}` } : null;
  }
  return null;
}

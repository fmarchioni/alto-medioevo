/**
 * Il consigliere di corte nell'interfaccia (src/domain/consigliere.ts): alle rendite si sceglie e si assume (prende il
 * posto del sensale), e chi giudica le gabelle lo dice lì; Ser Liutprando dice anche prima che cosa farebbe.
 */
import { CONSIGLIERI, consigliereDi, costoConsigliere, GRADI, type GradoConsigliere } from '../domain/consigliere';
import { rankOf } from '../domain/rank';
import { sensaleConsiglio } from '../domain/sensale';
import type { Game } from '../domain/turn';
import { honorific } from './advisor';
import { consiglioLine, SENSALE_SPEAKERS } from './sensale';
import { speechBox, type Speaker } from './speaker';

const n = (v: number) => Math.round(v).toLocaleString('it-IT');

/** I volti dei consiglieri: quelli dei sensali di un tempo, con un nuovo mestiere. */
export const CONSIGLIERE_SPEAKERS: Record<GradoConsigliere, Speaker> = {
  1: { ...SENSALE_SPEAKERS.taddeo, name: CONSIGLIERI[1].nome, role: CONSIGLIERI[1].ruolo },
  2: { ...SENSALE_SPEAKERS.cecco, name: CONSIGLIERI[2].nome, role: CONSIGLIERI[2].ruolo },
  3: { ...SENSALE_SPEAKERS.baldo, name: CONSIGLIERI[3].nome, role: CONSIGLIERI[3].ruolo },
};

/** Che cosa dà ciascun consigliere. */
export const SERVIZI: Record<GradoConsigliere, string> = {
  1: 'a fine anno una lettera sullo stato del feudo, della corona e delle potenze, e la mossa che avrebbe fatto al vostro posto',
  2: 'la lettera, due mosse a fine anno, e alle rendite il giudizio sulle gabelle (sbaglia al più di 7 punti)',
  3: 'la lettera, tre mosse a fine anno, il giudizio sulle gabelle (al più 5 punti di errore), e durante l\'anno vi dice prima che cosa farebbe, nella delibera e nei dispendimenti',
};

/** Il consigliere alle rendite: la scelta, o il suo giudizio sulle gabelle. */
export function renderConsigliereRendite(g: Game, say?: string): string {
  const p = g.player, h = honorific(p), grado = consigliereDi(g), rango = rankOf(p);
  const tabella = `<table class="ext-table sensali"><thead><tr><th>Consigliere</th><th>Che cosa fa</th><th>Compenso l'anno</th><th></th></tr></thead><tbody>${GRADI.map(x => `<tr class="${x === grado ? 'cur' : ''}"><td>${CONSIGLIERI[x].nome}<br><small>${CONSIGLIERI[x].ruolo}</small></td><td>${SERVIZI[x]}</td><td>${n(costoConsigliere(rango, x))} scudi</td><td>${x === grado ? '<i>al vostro servizio</i>' : `<button data-act="consigliere" data-grado="${x}">${grado ? 'Prendete lui' : 'Assumete'}</button>`}</td></tr>`).join('')}</tbody></table>
    <p class="hint">Il compenso si paga a fine anno e raddoppia a ogni rango. Il consigliere resta finché non lo congedate.</p>`;
  if (!grado) {
    return `<div class="sensale-offer">${speechBox(CONSIGLIERE_SPEAKERS[2], say || `${h}, un signore che regna da solo vede solo il suo castello. Un consigliere di corte vede il regno: vi direbbe dove sbagliate, e che cosa farebbe al posto vostro.`)}
      <details class="sensale-info" open><summary>I consiglieri di corte</summary>${tabella}</details></div>`;
  }
  const c = CONSIGLIERI[grado];
  const gabelle = c.sensale ? (say || consiglioLine(g)) : (say || `Le gabelle non sono il mio mestiere, ${h}: io guardo il regno, e a fine anno vi scriverò.`);
  const rapide = c.sensale && sensaleConsiglio(g)?.rapide;
  const btns = c.sensale ? `<div class="btns"><button data-act="sensaleRates" data-which="ideali">Gabelle consigliate</button>${rapide ? '<button data-act="sensaleRates" data-which="rapide" class="primary">Per recuperare più in fretta</button>' : ''}</div>` : '';
  return `<div class="sensale-offer">${speechBox(CONSIGLIERE_SPEAKERS[grado], gabelle)}${btns}
    <details class="sensale-info"><summary>Cambiare o congedare il consigliere</summary>${tabella}<div class="btns"><button data-act="congedaConsigliere">Congedate ${c.nome}</button></div></details></div>`;
}

/** Il consiglio di Ser Liutprando prima di decidere (null: nessuno). */
export function renderPiano(g: Game, testo: string | null): string {
  const grado = consigliereDi(g);
  if (!grado || !CONSIGLIERI[grado].prima || !testo) return '';
  return `<div class="consiglio-piano">${speechBox(CONSIGLIERE_SPEAKERS[grado], testo)}</div>`;
}

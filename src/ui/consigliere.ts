/**
 * Il consigliere di corte nell'interfaccia (src/domain/consigliere.ts): alle rendite si sceglie e si assume (prende il
 * posto del sensale), e chi giudica le gabelle lo dice lì; Ser Liutprando dice anche prima che cosa farebbe.
 */
import { CONSIGLIERI, consigliereDi, costoConsigliere, GRADI, type GradoConsigliere } from '../domain/consigliere';
import { rankOf } from '../domain/rank';
import type { Game } from '../domain/turn';
import { honorific } from './advisor';
import { consigliButtons, consiglioLine, SENSALE_SPEAKERS } from './sensale';
import { portraitOf, speechBox, type Speaker } from './speaker';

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
  2: `la lettera, due mosse a fine anno, e alle rendite il consiglio sulle gabelle: sa come stavano popolo e mercanti a inizio anno e gli umori di piazza dell'anno scorso (sbaglia al più di 7 punti), ma non che cosa è successo durante l'anno`,
  3: `la lettera, tre mosse a fine anno, il consiglio sulle gabelle (sente anche gli umori di piazza di quest'anno, al più 5 punti di errore; ma che cosa è successo durante l'anno lo sapete voi), e durante l\'anno vi dice prima che cosa farebbe, nella delibera e nei dispendimenti`,
};

/** Che cosa dà ciascun consigliere, in una riga (il resto nel suggerimento al passaggio del mouse). */
export const SERVIZI_BREVI: Record<GradoConsigliere, string> = {
  1: 'una lettera a fine anno e una mossa consigliata',
  2: 'la lettera, due mosse e il giudizio sulle gabelle',
  3: 'la lettera, tre mosse, le gabelle; e vi consiglia prima di decidere',
};

/** Il consigliere alle rendite: la scelta, o il suo giudizio sulle gabelle. */
export function renderConsigliereRendite(g: Game, say?: string): string {
  const p = g.player, h = honorific(p), grado = consigliereDi(g), rango = rankOf(p);
  const tabella = `<table class="ext-table sensali"><thead><tr><th></th><th>Consigliere</th><th>Che cosa fa</th><th>Compenso l'anno</th><th></th></tr></thead><tbody>${GRADI.map(x => `<tr class="${x === grado ? 'cur' : ''}"><td class="cons-ico">${portraitOf(CONSIGLIERE_SPEAKERS[x])}</td><td>${CONSIGLIERI[x].nome}<br><small>${CONSIGLIERI[x].ruolo}</small></td><td title="${SERVIZI[x].replace(/"/g, '&quot;')}">${SERVIZI_BREVI[x]}</td><td>${n(costoConsigliere(rango, x, p))} scudi</td><td>${x === grado ? '<i>al vostro servizio</i>' : `<button data-act="consigliere" data-grado="${x}">${grado ? 'Prendete lui' : 'Assumete'}</button>`}</td></tr>`).join('')}</tbody></table>
    <p class="hint">Il compenso si paga a fine anno e raddoppia a ogni rango. Il consigliere resta finché non lo congedate.</p>`;
  // finché non è assunto, il consigliere non parla: ne parla Ser Bonifacio, e qui c'è solo la tabella per sceglierlo
  if (!grado) {
    return `<div class="sensale-offer">${say ? `<p class="warn">${say}</p>` : ''}
      <details class="sensale-info" open><summary>I consiglieri di corte</summary>${tabella}</details></div>`;
  }
  const c = CONSIGLIERI[grado];
  const gabelle = c.sensale ? (say || consiglioLine(g)) : (say || `Le gabelle non sono il mio mestiere, ${h}: io guardo il regno, e a fine anno vi scriverò.`);
  const btns = c.sensale ? consigliButtons(g) : '';
  return `<div class="sensale-offer">${speechBox(CONSIGLIERE_SPEAKERS[grado], gabelle)}
    <details class="sensale-info"><summary>Cambiare o congedare il consigliere</summary>${tabella}<div class="btns"><button data-act="congedaConsigliere">Congedate ${c.nome}</button></div></details>${btns}</div>`;
}

/** Il consiglio di Ser Liutprando prima di decidere (null: nessuno). */
export function renderPiano(g: Game, testo: string | null): string {
  const grado = consigliereDi(g);
  if (!grado || !CONSIGLIERI[grado].prima || !testo) return '';
  return `<div class="consiglio-piano">${speechBox(CONSIGLIERE_SPEAKERS[grado], testo)}</div>`;
}

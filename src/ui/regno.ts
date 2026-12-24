/**
 * La carta del regno (src/domain/regno.ts): la pagina della scelta fra le due carte, la carta nella colonna e le notizie.
 * La carta è segreta: la vede solo chi la tiene; gli altri sanno che l'ha pescata, e dei tentativi falliti solo che ce ne sono stati.
 */
import type { Game } from '../domain/turn';
import type { ChronicleFact } from '../domain/types';
import { avanzamento, NOME_CARTA, puntoCarta, REGNO, testoCarta } from '../domain/regno';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Il signore umano ha le due carte da scegliere: la pagina prende il posto della Delibera, come quella dei personaggi. */
export const deveScegliereRegno = (g: Game) => !!g.player.regno?.offerte?.length && !g.player.bot && g.state.phase.kind === 'commercio';

const penaleTesto = () => `ogni tentativo fallito costa un decimo del tesoro (a chi vi ha vinto, se c'è), ${REGNO.penale.umore} punti di umore del popolo e un anno in cui i tentativi non contano`;

/** La pagina della scelta: le due carte, una accanto all'altra. */
export function renderSceltaRegno(g: Game): string {
  const st = g.state, of = g.player.regno?.offerte ?? [];
  return `<div class="scelta-personaggio scelta-regno"><h2>La carta del regno</h2>
    <p>Siete alla soglia del trono, ma la corona non si prende coi soli scudi. Scegliete <b>una</b> di queste due imprese: chi compie la sua per primo sale al trono. Non c'è un termine, ma ${penaleTesto()}. La carta resta segreta: gli altri sanno solo che l'avete pescata.</p>
    <div class="personaggi-scelte">${of.map((c, k) => `<button class="action-card personaggio-card regno-card" data-act="regno" data-k="${k}">
      <span class="card-title">${NOME_CARTA[c.id]}</span><span class="personaggio-effetto">${esc(testoCarta(st, c))}</span><span class="personaggio-prendi">Scegliete</span></button>`).join('')}</div></div>`;
}

/** La carta nella colonna, per chi la tiene (vuota senza carta). */
export function regnoAside(g: Game): string {
  const st = g.state, r = g.player.regno, c = r?.carta;
  if (!c || deveScegliereRegno(g)) return '';
  const v = Math.round(avanzamento(st, st.current, c) * 100);
  const attesa = c.attesa !== undefined && st.q <= c.attesa ? `<p class="impresa-due">Dopo l'ultimo fallimento, i tentativi riprendono a contare dal ${900 + c.attesa + 1}.</p>` : '';
  const falliti = c.fallimenti ? `<p class="impresa-due">Tentativi falliti: ${c.fallimenti}.</p>` : '';
  return `<section class="imprese regno-aside"><b>La carta del regno: ${NOME_CARTA[c.id]}</b><p>${esc(testoCarta(st, c))}</p><p>${esc(puntoCarta(st, st.current, c))}${/ su \d/.test(puntoCarta(st, st.current, c)) ? '' : ` (${v}%)`}</p>${falliti}${attesa}${c.id === 'impresa' && c.gesta ? '<button class="link" data-act="gestaIstruzioni">Come funziona l\'impresa</button>' : ''}</section>`;
}

/** Le notizie della carta del regno, per la cronaca: titolo e testo, senza dire quale carta finché non è compiuta. */
export function regnoNotizia(f: Extract<ChronicleFact, { t: 'regno' }>, feudo: string): { titolo: string; testo: string; tono: 'corona' | 'fortuna' | 'sciagura' | 'mistero'; prio: 1 | 2 } | null {
  switch (f.k) {
    case 'offerte': return { titolo: `${feudo} alla soglia del trono`, testo: 'Giunto alla soglia del trono, pescò la carta del regno: un\'impresa segreta, e chi compie la sua per primo sale al trono.', tono: 'corona', prio: 1 };
    case 'fallimento': return { titolo: `Un passo falso di ${feudo}`, testo: `Un tentativo per la corona andò a vuoto${f.scudi ? `: ${f.scudi.toLocaleString('it-IT')} scudi di penale` : ''}, e il popolo ne mormorò.`, tono: 'sciagura', prio: 2 };
    case 'nuova': return { titolo: `${feudo} cambia impresa`, testo: 'La sua carta del regno non si poteva più compiere: ne pescò un\'altra.', tono: 'mistero', prio: 2 };
    case 'atto': return f.ok
      ? { titolo: `${feudo} torna da lontano`, testo: 'Il signore è tornato da un viaggio di cui non dice nulla; i suoi uomini sembrano contenti, e qualcuno canta.', tono: 'mistero', prio: 2 }
      : { titolo: `${feudo} torna a mani vuote`, testo: 'Il signore è tornato da un viaggio di cui non dice nulla; i suoi uomini hanno la faccia lunga.', tono: 'mistero', prio: 2 };
    case 'compiuta': return { titolo: `${feudo} compie l'impresa del regno`, testo: `Compì la sua carta del regno: ${f.id ? NOME_CARTA[f.id].toLowerCase() : 'l\'impresa'}.`, tono: 'corona', prio: 1 };
    default: return null;
  }
}

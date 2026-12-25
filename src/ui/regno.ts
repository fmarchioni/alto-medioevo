/**
 * La carta del regno (src/domain/regno.ts): la pagina della scelta fra le due carte, la carta nella colonna e le notizie.
 * La carta è segreta: la vede solo chi la tiene; gli altri sanno che l'ha pescata, e dei tentativi falliti solo che ce ne sono stati.
 */
import type { Game } from '../domain/turn';
import type { ChronicleFact } from '../domain/types';
import { PRESTIGIO_IMPRESA } from '../domain/dinastia';
import { GESTA } from '../domain/gesta/gesta';
import { avanzamento, NOME_CARTA, puntoCarta, REGNO, testoCarta } from '../domain/regno';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Il signore umano ha le due carte da scegliere: la pagina prende il posto della Delibera, come quella dei personaggi. */
export const deveScegliereRegno = (g: Game) => !!g.player.regno?.offerte?.length && !g.player.bot && g.state.phase.kind === 'commercio';

const penaleTesto = () => `ogni tentativo fallito costa un decimo del tesoro (a chi vi ha vinto, se c'è), ${REGNO.penale.umore} punti di umore del popolo e un anno in cui i tentativi non contano`;

/** La pagina della scelta: le due carte, una accanto all'altra. */
export function renderSceltaRegno(g: Game): string {
  const st = g.state, of = g.player.regno?.offerte ?? [];
  // Dinastia: la grande impresa sola, alla soglia del surplus (Game.impresaDinastia)
  if (st.dinastia) {
    return `<div class="scelta-personaggio scelta-regno"><h2>La grande impresa</h2>
    <p>Il vostro tesoro basta ormai a costruire tutto quello che manca alla città, e gli scudi si accumulano senza uno scopo. È venuto il momento della grande impresa: compiuta, porta <b>${PRESTIGIO_IMPRESA} di prestigio</b> alla casata. La borsa è un ${GESTA.borsa === 0.25 ? 'quarto' : `${Math.round(GESTA.borsa * 100)}%`} del tesoro, e a ogni atto il tesoro la riempie di nuovo. Non c'è un termine, ma ${penaleTesto().replace(' (a chi vi ha vinto, se c\'è)', '')}.</p>
    <div class="personaggi-scelte">${of.map((c, k) => `<button class="action-card personaggio-card regno-card" data-act="regno" data-k="${k}">
      <span class="card-title">${NOME_CARTA[c.id]}</span><span class="personaggio-effetto">${esc(testoCarta(st, c))}</span><span class="personaggio-prendi">Cominciate</span></button>`).join('')}</div></div>`;
  }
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
  if (st.dinastia && r?.compiuta !== undefined) return `<section class="imprese regno-aside"><b>${NOME_CARTA[c.id]}: compiuta</b><p>${esc(testoCarta(st, c))}</p><p>La casata ne ha ${PRESTIGIO_IMPRESA} di prestigio.</p></section>`;
  return `<section class="imprese regno-aside"><b>${st.dinastia ? NOME_CARTA[c.id] : `La carta del regno: ${NOME_CARTA[c.id]}`}</b><p>${esc(testoCarta(st, c))}</p><p>${esc(puntoCarta(st, st.current, c))}${/ su \d/.test(puntoCarta(st, st.current, c)) ? '' : ` (${v}%)`}</p>${falliti}${attesa}${c.id === 'impresa' && c.gesta ? '<button class="link" data-act="gestaIstruzioni">Come funziona l\'impresa</button>' : ''}</section>`;
}

/** Le notizie della carta del regno, per la cronaca: titolo e testo, senza dire quale carta finché non è compiuta. */
export function regnoNotizia(f: Extract<ChronicleFact, { t: 'regno' }>, feudo: string): { titolo: string; testo: string; tono: 'corona' | 'fortuna' | 'sciagura' | 'mistero'; prio: 1 | 2 } | null {
  if (f.din) switch (f.k) {
    case 'offerte': return { titolo: `${feudo} cerca la gloria`, testo: 'Il tesoro trabocca, e la città non ha più niente da costruire: il signore mise mano a una grande impresa, di cui non volle dire nulla.', tono: 'corona', prio: 1 };
    case 'fallimento': return { titolo: `Un passo falso di ${feudo}`, testo: `Un tentativo della grande impresa andò a vuoto${f.scudi ? `: ${f.scudi.toLocaleString('it-IT')} scudi di penale` : ''}, e il popolo ne mormorò.`, tono: 'sciagura', prio: 2 };
    case 'compiuta': return { titolo: `${feudo} compie la grande impresa`, testo: 'Il signore compì la grande impresa della sua città: se ne canterà nelle corti, e la casata ne avrà gloria per sempre.', tono: 'corona', prio: 1 };
  }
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

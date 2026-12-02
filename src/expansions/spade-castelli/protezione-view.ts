/**
 * Vista della protezione (protezione.ts): la sezione del pannello dei trattati, la decisione del guerriero, la carta del
 * rilancio in mano al mercante, i dispacci e le righe della cronaca. Solo presentazione.
 */
import { FEUDI } from '../../domain/rank';
import type { Game } from '../../domain/turn';
import type { GameState, Player } from '../../domain/types';
import type { ScrollItem } from '../../ui/scrolls';
import {
  attiva, CARTA_PROTEZIONE_ANNI, cartePro, chiedeProtezione, daProtezione, MOTIVI, ONORE_MANCATO, propostaDi, proposteA, PROTEZIONE_ANNI, PROTEZIONE_MIN, PROTEZIONE_SCUDI, PROTEZIONE_SOLDATI,
  protettiDa, protezioneDi, quotaRilancio, quotaSuggerita, RILANCI, RISARCIMENTO_ANNI, risarcimentoDisdetta, RITORSIONE_ANNI, RITORSIONE_FINESTRA, scadenzaCartaProtezione,
  type ProtezioneDispatch,
} from './protezione';
import { askProtectionBlock, protectionCardBlock, revengeBlock, revengeTargets, ss, travelYears, type SpadeState } from './rules';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const who = (p: Player) => `${esc(p.name)} da ${FEUDI[p.feudo]}`;
const h = (p: Player) => (p.gender === 1 ? 'Messere' : 'Madonna');
const plural = (k: number, one: string, many: string) => `${n(k)} ${k === 1 ? one : many}`;
const year = (q: number) => 900 + q;
const pct = (x: number) => `${Math.round((x - 1) * 100)}%`;

/** Il mercante di turno vede la protezione al posto delle alleanze. */
export const vedeProtezione = (g: Game) => chiedeProtezione(g.player);

/** La protezione nella riga del pannello dei trattati: lo stato con il signore `i` (null: nessuna). */
export function protStato(g: Game, st: SpadeState, i: number): string | null {
  const me = g.state.current, q = g.state.q;
  const mio = protezioneDi(st, me);
  if (mio && mio.p === i) return attiva(mio, q) ? `<b>vi protegge</b> fino al ${year(mio.fino)}` : `<b>vi proteggerà</b> dal ${year(mio.dal)}`;
  const suo = protezioneDi(st, i);
  if (suo && suo.p === me) return attiva(suo, q) ? `<b>lo proteggete</b> fino al ${year(suo.fino)}` : `<b>lo proteggerete</b> dal ${year(suo.dal)}`;
  if (propostaDi(st, me)?.to === i) return 'protezione chiesta';
  if (propostaDi(st, i)?.to === me) return 'vi chiede protezione';
  const carta = cartePro(st, me, q).find(k => k.p === i);
  if (carta) return `ha rilanciato: ${n(carta.quota)} scudi l'anno, fino al ${year(scadenzaCartaProtezione(carta))}`;
  return null;
}

/** Il bottone della riga: il mercante chiede protezione a un guerriero. */
export function protBottone(g: Game, i: number): string {
  if (!vedeProtezione(g) || !daProtezione(g.state.players[i]) || askProtectionBlock(g, i)) return '';
  return `<button data-act="ext" data-op="protAsk" data-target="${i}">Chiedi protezione</button>`;
}

/** Sotto la tabella dei trattati: il modulo della richiesta (mercante) o i patti con i protetti (guerriero). */
export function protSezione(g: Game, st: SpadeState): string {
  const me = g.state.current, q = g.state.q, ps = g.state.players, p = g.player;
  if (vedeProtezione(g)) {
    const mio = protezioneDi(st, me);
    const patto = mio
      ? `<p>${attiva(mio, q) ? 'Vi protegge' : 'Dal ' + year(mio.dal) + ' vi proteggerà'} <b>${who(ps[mio.p])}</b> con <b>${plural(mio.n, 'soldato', 'soldati')}</b>, fino al ${year(mio.fino)}, per <b>${n(mio.quota)} scudi l'anno</b>. ${travelYears(g, mio.p, me) === 1 ? 'Il suo feudo è vicino: il soccorso arriva in tempo per la battaglia.' : 'Il suo feudo è lontano: contro un vicino il soccorso arriva un anno dopo la battaglia, e può solo togliere l\'assedio.'}</p>
        ${presidi(g, st)}${ritorsioneBox(g, st)}
        <div class="btns"><button data-act="ext" data-op="protCancel">Disdite il patto</button></div>`
      : `<div class="ext-form">
          <label>Soldati promessi <input type="number" name="prot-n" min="${PROTEZIONE_MIN}" step="50" value="${PROTEZIONE_SOLDATI}" inputmode="numeric"></label>
          <label>Anni <select name="prot-anni">${PROTEZIONE_ANNI.map(a => `<option value="${a}">${a}</option>`).join('')}</select></label>
          <label>Quota l'anno <input type="number" name="prot-quota" min="1" step="10" value="${quotaSuggerita(PROTEZIONE_SOLDATI)}" inputmode="numeric"></label>
        </div>
        <p class="hint">La quota suggerita è di ${PROTEZIONE_SCUDI} scudi l'anno per soldato promesso: ${n(quotaSuggerita(PROTEZIONE_SOLDATI))} per ${n(PROTEZIONE_SOLDATI)} soldati. Lasciate vuoto il campo per offrirla. Chiedete con il bottone del guerriero, nella tabella.</p>`;
    return `<h3>La protezione</h3>${patto}
      <ul class="ext-ledger">
        <li>Un signore mercante non stringe alleanze: chiede a un guerriero di proteggerlo, per ${PROTEZIONE_ANNI.join(' o ')} anni, a una quota l'anno. Il guerriero accetta (la protezione comincia l'anno dopo), respinge, o rilancia: il suo rilancio diventa una <b>carta protezione</b> che potete giocare entro ${CARTA_PROTEZIONE_ANNI} anni, e lui è vincolato alla sua parola.</li>
        <li>Quando un esercito marcia contro di voi, i soldati promessi partono da soli. Un protettore <b>vicino</b> arriva in tempo e combatte con la vostra milizia; uno <b>lontano</b> arriva tardi, e se siete assediati assalta il campo per togliere l'assedio.</li>
        <li>La quota si paga a fine anno; se non avete di che pagarla, il patto decade. Potete disdirlo quando volete, senza rimborso.</li>
        <li>Il protettore che non ha i soldati promessi quando servono, o che disdice il patto, vi risarcisce ${RISARCIMENTO_ANNI} anni di quota e la sua casata perde ${ONORE_MANCATO} di prestigio.</li>
        <li>Assaliti negli ultimi ${RITORSIONE_FINESTRA} anni, potete pagare al protettore ${RITORSIONE_ANNI === 1 ? "un altro anno" : `altri ${RITORSIONE_ANNI} anni`} di quota per una ritorsione: marcia contro l'assalitore, e il bottino è suo.</li>
      </ul>`;
  }
  if (!daProtezione(p)) return '';
  const miei = protettiDa(st, me);
  const righe = miei.map(c => `<li><b>${who(ps[c.m])}</b>: ${plural(c.n, 'soldato promesso', 'soldati promessi')}, ${n(c.quota)} scudi l'anno, ${attiva(c, q) ? `fino al ${year(c.fino)}` : `dal ${year(c.dal)} al ${year(c.fino)}`}.
      <button data-act="ext" data-op="protDrop" data-target="${c.m}">Disdite (risarcimento ${n(risarcimentoDisdetta(c))} scudi)</button></li>`).join('');
  const promessi = miei.reduce((a, c) => a + c.n, 0);
  return `<h3>La protezione dei mercanti</h3>
    ${righe ? `<ul class="ext-ledger">${righe}</ul>` : ''}
    <ul class="ext-ledger">
      <li>I signori mercanti non stringono alleanze: chiedono protezione ai guerrieri, a una quota l'anno. Potete accettare, respingere, o rilanciare chiedendo di più: il rilancio vi vincola per ${CARTA_PROTEZIONE_ANNI} anni.</li>
      <li>Quando un esercito marcia contro un vostro protetto, i soldati promessi partono da soli dal vostro fortino${promessi ? `: tenetene sempre <b>${n(promessi)}</b>` : ''}. Chi non li ha quando servono risarcisce ${RISARCIMENTO_ANNI} anni di quota e perde ${ONORE_MANCATO} di prestigio, come chi disdice il patto (non chi è a sua volta assediato).</li>
      <li>Il protetto può pagarvi un altro anno di quota per una ritorsione: marciate da soli contro chi l'ha assalito, e il bottino è vostro.</li>
    </ul>`;
}

/** I soldati del protettore in viaggio o sotto le mura del protetto di turno. */
function presidi(g: Game, st: SpadeState): string {
  const me = g.state.current, q = g.state.q;
  const list = (st.aiuti ?? []).filter(a => a.tutela && a.to === me).map(a => `<li>${plural(a.n, 'soldato', 'soldati')} del protettore ${a.arrive <= q ? 'sono sotto le vostre mura' : `arriveranno alla fine del ${year(a.arrive)}`}.</li>`).join('');
  return list ? `<ul class="ext-ledger">${list}</ul>` : '';
}

function ritorsioneBox(g: Game, st: SpadeState): string {
  const me = g.state.current, ps = g.state.players, c = protezioneDi(st, me);
  if (!c) return '';
  const btns = revengeTargets(g).map(t => {
    const no = revengeBlock(g, t);
    return no ? `<p class="hint">Ritorsione contro ${who(ps[t])}: ${no}.</p>` : `<button data-act="ext" data-op="protRevenge" data-target="${t}">Ritorsione contro ${esc(ps[t].name)} (${n(c.quota * RITORSIONE_ANNI)} scudi)</button>`;
  }).join('');
  return btns ? `<div class="btns">${btns}</div>` : '';
}

/** Il guerriero di turno decide sulla richiesta di protezione di un mercante. */
export function protDecisione(g: Game): { title: string; body: string; options: { label: string; op: string; target?: number; primary?: boolean }[] } | null {
  const st = ss(g), me = g.state.current, ps = g.state.players, p = g.player;
  const y = proposteA(st, me)[0];
  if (!y) return null;
  const giusta = quotaSuggerita(y.n), vicino = travelYears(g, me, y.from) === 1;
  const confronto = y.quota >= giusta ? `la quota giusta, o più (${n(giusta)})` : `meno della quota giusta, che sarebbe ${n(giusta)}`;
  return {
    title: 'Un mercante chiede protezione',
    body: `${h(p)}, un messo di ${who(ps[y.from])}, signore mercante, chiede la vostra protezione: <b>${plural(y.n, 'soldato', 'soldati')}</b> pronti a difenderlo per <b>${y.anni} anni</b>, dal ${year(g.state.q + 1)}, per <b>${n(y.quota)} scudi l'anno</b>: ${confronto}.
      Avete ${plural(st.soldati[me], 'soldato', 'soldati')} nel fortino. ${vicino ? 'Il suo feudo è vicino: i vostri arriverebbero in tempo.' : 'Il suo feudo è lontano: i vostri arriverebbero tardi, buoni solo a togliere un assedio.'}
      Quando qualcuno marcerà contro di lui, i soldati promessi partiranno da soli; se non li avrete, o se disdirete il patto, lo risarcirete con ${RISARCIMENTO_ANNI} anni di quota e perderete ${ONORE_MANCATO} di prestigio.
      Potete anche rilanciare: il mercante potrà accettare il vostro prezzo per ${CARTA_PROTEZIONE_ANNI} anni, e voi sarete vincolato.`,
    options: [
      { label: `Accetto (${n(y.quota)} scudi l'anno)`, op: 'protAccept', target: y.from, primary: true },
      ...RILANCI.map((r, k) => ({ label: `Rilancio a ${n(quotaRilancio(y.quota, k))} (+${pct(r)})`, op: `protRaise${k}`, target: y.from })),
      { label: 'Respingo il messo', op: 'protReject', target: y.from },
    ],
  };
}

/** La carta protezione in mano al mercante di turno: i rilanci dei guerrieri. */
export function protAside(g: Game): string {
  if (!vedeProtezione(g)) return '';
  const st = ss(g), me = g.state.current, q = g.state.q, ps = g.state.players;
  const carte = cartePro(st, me, q);
  if (!carte.length) return '';
  const phase = g.state.phase.kind === 'commercio' || g.state.phase.kind === 'investimenti';
  const cards = carte.map(c => {
    const no = protectionCardBlock(g, c.p);
    return `<div class="impresa-card">
      <div class="impresa-head"><span class="impresa-emblem" aria-hidden="true">🛡</span><b>Protezione</b></div>
      <p>${who(ps[c.p])} vi proteggerà con <b>${plural(c.n, 'soldato', 'soldati')}</b> per ${c.anni} anni, a <b>${n(c.quota)} scudi l'anno</b> (la quota giusta sarebbe ${n(quotaSuggerita(c.n))}). Se giocate la carta il patto è firmato, e comincia l'anno dopo.</p>
      ${no ? `<p class="hint">${no}.</p>` : `<button data-act="ext" data-op="protCard" data-target="${c.p}" ${phase ? 'class="primary"' : 'disabled'}>Accettate il rilancio</button>`}
      <p class="impresa-due">Si gioca fino all'anno ${year(scadenzaCartaProtezione(c))}${q === scadenzaCartaProtezione(c) ? ": è l'ultimo!" : '.'}</p>
    </div>`;
  }).join('');
  return `<section class="imprese carte-guerra"><h3>Carte protezione</h3>${cards}</section>`;
}

const FINE: Record<string, string> = {
  scaduta: 'Il patto di protezione è scaduto',
  insolvente: 'La quota non è stata pagata: il patto decade',
  disdetta: 'Il patto è stato disdetto',
  vocazione: 'Il patto non vale più: la vocazione è cambiata',
  caduto: 'Il patto è finito con la caduta di un feudo',
};

/** Le pergamene della protezione. */
export function protDispatchItem(d: ProtezioneDispatch | { k: 'allianceSciolta'; with: number }, st: GameState): ScrollItem {
  const P = (i: number) => who(st.players[i]);
  switch (d.k) {
    case 'allianceSciolta': return { title: "L'alleanza è sciolta", from: "dall'ambasceria", body: `L'alleanza con ${P(d.with)} non vale più: un signore mercante non stringe alleanze. Il mercante chiede protezione a un guerriero, a una quota l'anno.` };
    case 'protRisposta': {
      const patto = `${plural(d.n, 'soldato', 'soldati')} per ${d.anni} anni`;
      if (d.esito === 'si') return { title: 'Protezione accordata', from: "dall'ambasceria", body: `${P(d.by)} ha accettato di proteggervi: ${patto}, a <b>${n(d.quota)} scudi l'anno</b>. La protezione comincia nel ${year(d.dal ?? 0)}: da allora, chi marcerà contro di voi troverà i suoi soldati.` };
      if (d.esito === 'rilancio') return { title: 'Il guerriero rilancia', from: "dall'ambasceria", body: `${P(d.by)} vi proteggerebbe (${patto}), ma chiede <b>${n(d.quota)} scudi l'anno</b>. Il suo rilancio è una <b>carta protezione</b> nella colonna a sinistra: potete giocarla entro ${CARTA_PROTEZIONE_ANNI} anni, e lui dovrà mantenere la parola.` };
      if (d.esito === 'scaduta') return { title: 'Nessuna risposta', from: "dall'ambasceria", body: `${P(d.by)} non ha risposto alla vostra richiesta di protezione, che decade. Potete chiederla di nuovo, a lui o a un altro.` };
      return { title: 'Protezione negata', from: "dall'ambasceria", body: `${P(d.by)} ha respinto la vostra richiesta di protezione (${patto}, ${n(d.quota)} scudi l'anno).` };
    }
    case 'protCarta': return { title: 'Il mercante accetta il rilancio', from: "dall'ambasceria", body: `${P(d.by)} ha giocato la carta del vostro rilancio: lo proteggete con <b>${plural(d.n, 'soldato', 'soldati')}</b> per ${d.anni} anni, dal ${year(d.dal)}, a <b>${n(d.quota)} scudi l'anno</b>. Tenete i soldati nel fortino: partiranno da soli quando qualcuno marcerà contro di lui.` };
    case 'protParte': {
      const tardi = d.arrive > d.battaglia;
      const manca = d.manca ? (d.assediato ? ` Ne mancavano ${n(d.manca)}, ma siete assediato: nessuno vi chiede conto.` : ` Ne mancavano <b>${n(d.manca)}</b>: avete risarcito il protetto con <b>${n(d.risarcimento)} scudi</b>, e la casata ha perso prestigio.`) : '';
      return { title: 'Il soccorso parte', from: 'dal fortino', body: `${P(d.contro)} marcia contro il vostro protetto ${P(d.to)}: ${d.n ? `${plural(d.n, 'vostro soldato è partito', 'vostri soldati sono partiti')} da soli, come vuole il patto. ${tardi ? `Arriveranno alla fine del ${year(d.arrive)}, dopo la battaglia: potranno solo togliere l'assedio, se ce ne sarà uno.` : `Arriveranno in tempo per la battaglia, alla fine del ${year(d.battaglia)}.`}` : 'nel fortino non c\'era nessuno da mandare.'}${manca}` };
    }
    case 'protArriva': {
      const tardi = d.arrive > d.battaglia;
      const manca = d.manca ? ` Gliene mancavano ${n(d.manca)} dei promessi${d.risarcimento ? `: vi ha risarcito con <b>${n(d.risarcimento)} scudi</b>` : ', ma è a sua volta assediato'}.` : '';
      return { title: 'Il protettore vi avverte', from: 'dal protettore', body: `${P(d.by)} vi manda a dire che ${P(d.contro)} marcia contro di voi: la battaglia sarà alla fine del ${year(d.battaglia)}. ${d.n ? `${plural(d.n, 'suo soldato', 'suoi soldati')} ${tardi ? `arriveranno solo alla fine del ${year(d.arrive)}: tardi per la battaglia, in tempo per togliere un assedio.` : 'arriveranno in tempo e combatteranno con la vostra milizia.'}` : 'Ma non ha soldati da mandarvi.'}${manca}` };
    }
    case 'protAssedio': {
      const assalto = `${plural(d.n, 'soldato', 'soldati')} di ${P(d.p)} contro ${plural(d.nemici, 'assediante', 'assedianti')} di ${P(d.assediante)}`;
      const esito = d.win ? `<b>Il campo è preso</b>: l'assedio di ${FEUDI[st.players[d.m].feudo]} è tolto, e gli assedianti tornano a casa.` : `<b>L'assalto è respinto</b>: l'assedio di ${FEUDI[st.players[d.m].feudo]} continua.`;
      return { title: d.win ? "L'assedio è tolto" : 'Il soccorso è respinto', from: "dal campo dell'assedio", body: `Il soccorso è arrivato sotto le mura: ${assalto}. ${esito} Caduti: ${n(d.lost)} del soccorso, ${n(d.caduti)} degli assedianti.` };
    }
    case 'protFine': {
      const by = d.by !== undefined ? ` L'ha disdetto ${P(d.by)}.` : '';
      const ris = d.risarcimento ? ` Il protettore ha pagato un risarcimento di <b>${n(d.risarcimento)} scudi</b>.` : '';
      return { title: FINE[d.motivo], from: "dall'ambasceria", body: `Il patto di protezione con ${P(d.with)} è finito.${by}${ris}` };
    }
    case 'protRitorsione': return { title: 'La ritorsione', from: 'dal protetto', body: `${P(d.per)} vi ha pagato <b>${n(d.scudi)} scudi</b> per vendicarlo: ${plural(d.n, 'vostro soldato marcia', 'vostri soldati marciano')} contro ${P(d.target)}, per le risorse. Si combatterà alla fine del ${year(d.arrive)}, e il bottino sarà vostro.` };
    case 'protVendetta': return d.win
      ? { title: 'Siete vendicati', from: 'dal protettore', body: `L'esercito di ${P(d.by)} ha battuto ${P(d.target)} e ne ha portato via il bottino${d.scudi ? ` (${n(d.scudi)} scudi, suoi)` : ''}. Chi vi ha assalito ci penserà due volte.` }
      : { title: 'La ritorsione è fallita', from: 'dal protettore', body: `L'esercito di ${P(d.by)} non ha avuto la meglio su ${P(d.target)}.` };
  }
}

/** Le righe della cronaca della protezione (undefined: non è sua). */
export function protChronicle(kind: string, d: Record<string, number>, players: Player[]): string | undefined {
  const P = (i: number) => (players[i] ? who(players[i]) : 'un signore');
  switch (kind) {
    case 'protChiesta': return `Chiese protezione a ${P(d.other)}: ${n(d.n)} soldati per ${d.anni} anni, a ${n(d.quota)} scudi l'anno.`;
    case 'protRespinta': return `${P(d.other)} gli negò la sua protezione.`;
    case 'protRilancio': return `Chiese ${n(d.quota)} scudi l'anno per proteggere ${P(d.other)}.`;
    case 'protFirmata': return d.protettore ? `Promise di proteggere ${P(d.other)} con ${n(d.n)} soldati, dal ${d.dal} al ${d.fino}, per ${n(d.quota)} scudi l'anno.` : `Si mise sotto la protezione di ${P(d.other)}, dal ${d.dal} al ${d.fino}, per ${n(d.quota)} scudi l'anno.`;
    case 'protQuota': return d.protettore ? `Ricevette ${n(d.scudi)} scudi da ${P(d.other)} per la sua protezione.` : `Pagò ${n(d.scudi)} scudi a ${P(d.other)} per la sua protezione.`;
    case 'protParte': return `Mandò ${n(d.n)} soldati in soccorso del suo protetto ${P(d.other)}, contro ${P(d.contro)}.`;
    case 'protMancata': return `Mancò alla parola data a ${P(d.other)}: lo risarcì con ${n(d.risarcimento)} scudi, e la casata ne perse in prestigio.`;
    case 'protAssedio': return d.win ? `Ruppe l'assedio che ${P(d.contro)} poneva al suo protetto ${P(d.other)}.` : `Non riuscì a rompere l'assedio che ${P(d.contro)} poneva al suo protetto ${P(d.other)}.`;
    case 'protAssedioTolto': return d.win ? `Il suo protettore ${P(d.other)} gli tolse l'assedio di ${P(d.contro)}.` : `Il suo protettore ${P(d.other)} provò invano a togliergli l'assedio di ${P(d.contro)}.`;
    case 'protVendetta': return `Pagò ${n(d.scudi)} scudi a ${P(d.other)} perché lo vendicasse di ${P(d.target)}.`;
    case 'protCartaPersa': return `Lasciò cadere il rilancio di ${P(d.other)} per la sua protezione.`;
    case 'protFine': {
      const m = MOTIVI[d.motivo] ?? 'scaduta';
      const con = d.protettore ? `la protezione di ${P(d.other)}` : `il patto di protezione con ${P(d.other)}`;
      return m === 'scaduta' ? `Finì, alla scadenza, ${con}.` : m === 'insolvente' ? `Decadde ${con}: la quota non fu pagata.` : m === 'disdetta' ? `Fu disdetto ${con}${d.risarcimento ? `, con un risarcimento di ${n(d.risarcimento)} scudi` : ''}.` : `Finì ${con}.`;
    }
  }
  return undefined;
}

/** Il riassunto della protezione, fra le regole dell'espansione. */
export const PROTEZIONE_SUMMARY = `Protezione (Dinastia a vocazioni): il mercante non stringe alleanze, ma chiede a un guerriero di proteggerlo per ${PROTEZIONE_ANNI.join(' o ')} anni, a una quota l'anno (suggerita: ${PROTEZIONE_SCUDI} scudi per soldato promesso). Il guerriero accetta, respinge o rilancia; quando qualcuno marcia contro il protetto, i soldati promessi partono da soli: da vicino arrivano in tempo, da lontano solo per togliere l'assedio. Chi manca alla parola risarcisce e perde prestigio.`;

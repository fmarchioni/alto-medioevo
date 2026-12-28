/**
 * Vista delle condotte (condotte.ts): il pannello nel menu Guerra, i dispacci del ritorno e le righe della cronaca.
 * Solo presentazione.
 */
import { FACTIONS, FAVORE_ALLEATO, FAVORE_AMICO, FAVORE_CONOSCIUTO, gradoFavore, type FactionId, type GradoFavore } from '../../domain/fazioni';
import { conOndate, ONDATE } from '../../domain/ondate';
import { pesteCitta } from '../../domain/borghi';
import type { Game } from '../../domain/turn';
import type { GameState } from '../../domain/types';
import type { ScrollItem } from '../../ui/scrolls';
import { illustrationUrl } from '../../ui/citta/assets';
import { FEUDI } from '../../domain/rank';
import type { Player } from '../../domain/types';
import { vietato } from '../../domain/vocazioni';
import {
  CHIAMATA_DONO, CHIAMATA_FAVORE, CHIAMATA_ORDA, CHIAMATA_PROTETTA, CHIAMATA_RESPINTA, chiamateDi, chiamataSu, donoBlock, donoCosto, DONI_ANNO, DONO_FAVORE, DONO_TETTO, giogoDovuto, gioghiDi, gioghiSu, GIOGO_A_CHI_CHIAMA, GIOGO_RATE, GIOGO_TETTO, potenzeAmiche,
  type GiogoDispatch, type GiogoState,
} from './giogo';
import {
  ANTICIPO, bandoAperto, COMMITTENTI, CONDOTTA_MIN, condotteBlock, condotteVisibili, FASCE_CONDOTTA, FAVORE_NEMICO, FAVORE_RICHIAMO, FAVORE_SPECIALE, favoreDi, ingaggiOf, NEMICO, nextCondotte,
  pagaDi, presa, RISCHI_CONDOTTA, SPECIALE_CONDOTTA, type CondottaDispatch, type CondotteState, type Committente, type OffertaCondotta,
} from './condotte';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');
const plural = (k: number, one: string, many: string) => `${n(k)} ${k === 1 ? one : many}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Nomi delle potenze, con l'articolo. */
export const POPOLO: Record<FactionId, string> = { franchi: 'i Franchi', ungari: 'gli Ungari', longobardi: 'i Longobardi', bizantini: 'i Bizantini', saraceni: 'i Saraceni' };
const Popolo = (f: FactionId) => POPOLO[f][0].toUpperCase() + POPOLO[f].slice(1);
const DEI: Record<FactionId, string> = { franchi: 'dei Franchi', ungari: 'degli Ungari', longobardi: 'dei Longobardi', bizantini: 'dei Bizantini', saraceni: 'dei Saraceni' };
/** La guerra di ciascun committente. */
export const GUERRA: Record<Committente, string> = {
  franchi: 'il re dei Franchi cerca lance contro gli Ungari che passano il Reno',
  bizantini: 'lo stratego di Bari cerca uomini contro i Saraceni di Puglia e di Sicilia',
  longobardi: 'i principi di Benevento e di Salerno cercano spade contro i Bizantini',
};
/** Dove marciano i soldati presi a servizio. */
const META: Record<Committente, string> = { franchi: 'il Reno', bizantini: 'la Puglia', longobardi: 'Benevento' };
/** L'avviso della partenza: appare sopra la pagina, che resta dov'era. */
export const partenzaNotice = (o: OffertaCondotta, k: number, anticipo: number) => ({
  title: `Soldati in marcia verso ${META[o.chi]}`,
  body: `<b>${plural(k, 'soldato parte', 'soldati partono')}</b> al servizio ${DEI[o.chi]}, per ${plural(o.anni, 'anno', 'anni')}. Avete avuto <b>${n(anticipo)} scudi</b> d'anticipo.`,
});
const GRADO: Record<GradoFavore, string> = { ostile: 'ostili', diffidente: 'diffidenti', neutrale: 'indifferenti', conosciuto: 'vi conoscono', amico: 'amici', alleato: 'alleati' };

/** I dipinti delle condotte (grafica/condotte.jpeg): la compagnia che parte, i veterani che tornano con il sigillo della potenza. */
const quadro = (ritorno: boolean) => `<figure class="fiera-quadro"><img src="${illustrationUrl(ritorno ? 'condotta-ritorno' : 'condotta-partenza')}" alt="${ritorno ? 'i veterani tornano al feudo e il legato della potenza consegna al signore una pergamena sigillata' : 'la compagnia esce dalle porte del feudo e il chierico del committente paga il signore'}"></figure>`;

/** Il favore presso una potenza, in parole e in numero. */
export const favoreTesto = (v: number) => `${GRADO[gradoFavore(v)]} (${v > 0 ? '+' : ''}${v})`;

/** La striscia del favore presso tutte le potenze. */
function favoriTabella(g: Game, me: number): string {
  const righe = FACTIONS.map(f => {
    const v = favoreDi(g, me, f), grado = gradoFavore(v);
    // nella partita Regno le fazioni non vengono a caso ma con le ondate (src/domain/ondate.ts): il favore risparmia, avvisa e intercetta
    const guerra = (COMMITTENTI as readonly FactionId[]).includes(f) ? " (non nell'anno delle condotte, quando combattono la loro guerra)" : '';
    const effetto = conOndate(g.state.options)
      ? v >= FAVORE_ALLEATO ? `vi risparmiano; quando scende un'altra orda vi avvisano due anni prima e ne fermano il ${Math.round(ONDATE.intercetta * 100)}% per strada${guerra}`
        : v >= FAVORE_AMICO ? "vi risparmiano; quando scende un'altra orda vi avvisano un anno prima" : '—'
      : v >= FAVORE_AMICO ? 'non visitano più il feudo' : v >= FAVORE_CONOSCIUTO ? 'visitano il feudo la metà delle volte' : v <= -FAVORE_AMICO ? 'visitano il feudo il doppio delle volte' : v <= -FAVORE_CONOSCIUTO ? 'visitano il feudo più spesso' : '—';
    return `<tr><td>${Popolo(f)}</td><td class="${grado === 'ostile' || grado === 'diffidente' ? 'warn' : ''}">${favoreTesto(v)}</td><td>${effetto}</td></tr>`;
  }).join('');
  return `<table class="ext-table"><thead><tr><th>Potenza</th><th>Favore</th><th>Effetto</th></tr></thead><tbody>${righe}</tbody></table>`;
}

/** Una parte della pagina chiusa finché non si clicca; resta aperta da un ridisegno all'altro (app.ts, data-piega). Il «!» avverte di un pericolo. */
const piega = (id: string, titolo: string, html: string) => `<details class="ext-info" data-piega="${id}"><summary>${titolo}${html.includes('<li class="warn">') ? ' <b class="warn">!</b>' : ''}</summary>${html}</details>`;

export function condottePanel(g: Game, st: CondotteState & { soldati: number[] }): string {
  const me = g.state.current, q = g.state.q, fortino = st.soldati[me];
  if (vietato(g.player, 'condotte')) return `<div class="fiera-pagina">${quadro(true)}<ul class="ext-ledger" style="overflow:hidden">
      <li>Ogni tre anni Franchi, Bizantini e Longobardi assoldano i soldati dei guerrieri del regno, e chi li serve ne guadagna il <b>favore</b>.</li>
      <li>Un guerriero amico di una potenza può chiamarla contro di voi: vi chiederà il <b>giogo</b>, quanto il vostro tesoro è cresciuto negli ultimi tre anni, in tre rate.</li>
      <li>Le potenze non marciano contro un loro amico, e le strade delle carovane passano per le loro terre: il loro campione prende un pedaggio sulle vostre carovane, a meno che siate amici anche voi.</li>
    </ul></div>${giogoSezione(g, st as never)}<h3>Il favore delle potenze</h3>${favoriTabella(g, me)}`;
  const fuori = ingaggiOf(st, me).map(x => `<li>${plural(x.n, 'soldato', 'soldati')} al servizio ${DEI[x.o.chi]}${x.richiamo ? ', richiamati' : ''}: a casa all'inizio del ${900 + x.back}${x.resto ? `, con ${n(x.resto)} scudi di paga` : ''}.${!x.richiamo && x.back > q + 1 ? ` <button data-act="ext" data-op="richiamo" data-id="${x.id}">Richiama</button>` : ''}</li>`).join('');
  const block = condotteBlock(g, st);
  const bando = bandoAperto(st, q);
  const intro = `<ul class="ext-ledger" style="overflow:hidden">
      <li>Ogni tre anni, l'anno dopo la fiera, i Franchi, i Bizantini e i Longobardi cercano soldati per le loro guerre.</li>
      ${COMMITTENTI.map(c => `<li>${GUERRA[c][0].toUpperCase()}${GUERRA[c].slice(1)}.</li>`).join('')}
      <li>Ciascuna condotta si prende una volta, con quanti soldati volete fino a quelli chiesti: il favore cresce con la parte mandata. La condotta speciale (★) la vede solo chi ha almeno ${FAVORE_SPECIALE} di favore presso il committente.</li>
      <li>La paga è per soldato e per anno: ${pct(ANTICIPO)} alla partenza, il resto al ritorno. Il soldo lo paga il committente. Le condotte più ricche sono le più rischiose.</li>
      <li>Delle tre condotte di ogni potenza una è a <b>rischio basso</b>, una <b>medio</b> e una <b>alto</b>: dove si muore di più la paga è più alta (${RISCHI_CONDOTTA.map(r => `${r.nome}: morti ×${String(r.morti).replace('.', ',')}, paga ×${String(r.paga).replace('.', ',')}`).join('; ')}).</li>
      <li><b>Il favore conta più della paga.</b> Chi serve una potenza ne guadagna il favore: ${conOndate(g.state.options) ? `con ${FAVORE_AMICO} punti la potenza vi risparmia quando scende con la sua orda, vi avvisa un anno prima delle orde delle altre e apre la condotta speciale; con ${FAVORE_ALLEATO} vi avvisa due anni prima e ferma per strada il ${Math.round(ONDATE.intercetta * 100)}% dell'orda, tranne nell'anno delle condotte, quando combatte la sua guerra.` : `con ${FAVORE_CONOSCIUTO} punti visita il feudo la metà delle volte, con ${FAVORE_AMICO} non lo visita più e apre la condotta speciale.`} Il nemico contro cui si combatte se ne ricorda (${pct(FAVORE_NEMICO)} del favore guadagnato, in meno). Il favore cala di poco ogni anno.</li>
      <li>I soldati in condotta non difendono il feudo. Si possono richiamare prima del tempo: tornano l'anno dopo, senza il resto della paga, e la potenza perde ${-FAVORE_RICHIAMO} punti di favore verso di voi.</li>
    </ul>`;
  let offerte = '';
  if (bando) {
    const vis = condotteVisibili(g, st, me);
    const riga = (o: OffertaCondotta) => {
      const f = FASCE_CONDOTTA[o.fascia], già = presa(st, me, o.id), max = Math.min(o.qty, fortino);
      const form = già ? '<i>presa</i>' : block ? '' : `<input type="number" name="condotta-${o.id}" min="${CONDOTTA_MIN}" max="${Math.max(CONDOTTA_MIN, max)}" value="${Math.max(0, max)}" inputmode="numeric" style="width:6em"> <button data-act="ext" data-op="condotta" data-id="${o.id}" ${max < CONDOTTA_MIN ? 'disabled' : ''}>Manda</button>`;
      return `<tr><td>${f.nome}${o.fascia === SPECIALE_CONDOTTA ? ' ★' : ''}<br><small>${plural(o.anni, 'anno', 'anni')}</small></td><td>${n(o.qty)}</td><td>${n(pagaDi(o, o.qty))}<br><small>${String(o.paga).replace('.', ',')} a testa l'anno</small></td><td><span class="rischio-${RISCHI_CONDOTTA[o.livello ?? 1].nome}">rischio ${RISCHI_CONDOTTA[o.livello ?? 1].nome}</span><br><small>${pct(o.rischio)} di morti l'anno</small></td><td>+${o.favore}<br><small>−${Math.round(o.favore * FAVORE_NEMICO)} ${POPOLO[NEMICO[o.chi]].split(' ')[1]}</small></td><td>${form}</td></tr>`;
    };
    const perPotenza = COMMITTENTI.map(chi => {
      const sue = vis.filter(o => o.chi === chi);
      return `<h4>${Popolo(chi)} <small>· favore: ${favoreTesto(favoreDi(g, me, chi))}</small></h4>
        <table class="ext-table"><thead><tr><th>Condotta</th><th>Soldati chiesti</th><th>Paga intera</th><th>Rischio</th><th>Favore</th><th></th></tr></thead><tbody>${sue.map(riga).join('')}</tbody></table>`;
    }).join('');
    offerte = `<h3>Le condotte del ${900 + q}</h3>
      ${block ? `<p class="hint">${block}.</p>` : `<p class="hint">Nel fortino avete <b>${n(fortino)}</b> soldati.</p>`}
      ${perPotenza}`;
  } else {
    offerte = `<p class="hint">Le potenze cercheranno soldati nel <b>${900 + nextCondotte(q + 1)}</b>.</p>`;
  }
  // in vista solo le offerte: il resto si apre con un clic
  return `${offerte}${fuori ? piega('fuori', `I vostri soldati al servizio delle potenze (${n(ingaggiOf(st, me).reduce((a, x) => a + x.n, 0))})`, `<ul class="ext-ledger">${fuori}</ul>`) : ''}${piega('potenze', 'Chiamare una potenza, e i doni', giogoSezione(g, st as never))}${piega('favore', 'Il favore delle potenze', favoriTabella(g, me))}${piega('regole', 'Come funzionano le condotte', `<div class="fiera-pagina">${quadro(!bando)}${intro}</div>`)}`;
}

/** Sottotitolo della scheda nel menu Guerra. */
export function condotteSub(g: Game, st: CondotteState): string {
  const me = g.state.current, via = ingaggiOf(st, me).reduce((a, x) => a + x.n, 0);
  if (bandoAperto(st, g.state.q)) return pesteCitta(g.player, g.state.q) ? 'chiuse per la peste in città' : 'le potenze cercano soldati!';
  return via ? `${n(via)} soldati al servizio delle potenze` : `prossime nel ${900 + nextCondotte(g.state.q + 1)}`;
}

export function condottaDispatchItem(d: CondottaDispatch, st: GameState): ScrollItem {
  if (d.k === 'condotteAperte') return {
    title: 'Le potenze cercano soldati',
    from: 'dai messi forestieri',
    body: `<div class="fiera-pagina">${quadro(false)}Quest'anno, il ${900 + d.q}, le potenze forestiere cercano soldati: ${COMMITTENTI.map(c => GUERRA[c]).join('; ')}. Pagano bene, e chi le serve ne guadagna il favore. ${pesteCitta(st.players[st.current], d.q) ? 'Ma in città c\'è la peste, e quest\'anno i vostri soldati non escono dal fortino.' : 'Le condotte si prendono nei dispendimenti, dal menu Guerra.'}</div>`,
  };
  const P = DEI[d.chi];
  const morti = d.lost ? `; ${plural(d.lost, 'è morto', 'sono morti')} in battaglia` : ', tutti vivi';
  const nem = d.nemico ? ` ${Popolo(NEMICO[d.chi])} non lo dimenticano: ${d.nemico} di favore.` : '';
  return d.richiamo
    ? { title: 'I soldati richiamati sono tornati', from: 'dalla strada', body: `Dal servizio ${P} <b>${plural(d.n, 'soldato è tornato', 'soldati sono tornati')}</b> al fortino${morti}. Richiamati prima del tempo, non hanno avuto il resto della paga.` }
    : { title: 'Tornano i soldati della condotta', from: 'dalla strada', body: `<div class="fiera-pagina">${quadro(true)}Finita la condotta, dal servizio ${P} <b>${plural(d.n, 'soldato è tornato', 'soldati sono tornati')}</b> al fortino${morti}. Portano <b>${n(d.scudi)} scudi</b> di paga, e ${POPOLO[d.chi]} vi ricordano: <b>+${d.favore}</b> di favore.${nem}</div>` };
}

/** Le righe della cronaca delle condotte (null: nessuna). */
export function condotteChronicle(kind: string, d: Record<string, number>): string | null {
  const chi = COMMITTENTI[d.chi ?? 0] ?? 'franchi';
  switch (kind) {
    case 'condottaPartita': return `Mandò ${n(d.n)} soldati al servizio ${DEI[chi]}, per ${plural(d.anni ?? 1, 'anno', 'anni')}.`;
    case 'condottaTornata': return d.richiamo ? `Richiamati, tornarono dal servizio ${DEI[chi]} ${n(d.n)} dei suoi soldati.` : `Tornarono dal servizio ${DEI[chi]} ${n(d.n)} dei suoi soldati, con ${n(d.scudi)} scudi di paga e il favore della potenza.`;
    case 'condottaRichiamata': return `Richiamò prima del tempo i soldati al servizio ${DEI[chi]}.`;
  }
  return null;
}

// ---------------------------------------------------------------- la visita chiamata e il giogo (giogo.ts)

const esc = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const chi = (p: Player | undefined) => (p ? `${esc(p.name)} da ${FEUDI[p.feudo]}` : 'un signore');

/** Nel pannello delle condotte: chiamare una potenza amica, i gioghi imposti e subiti. */
function giogoSezione(g: Game, st: GiogoState & CondotteState & { soldati: number[] }): string {
  const me = g.state.current, ps = g.state.players;
  const amiche = potenzeAmiche(g, me);
  const mercante = !!vietato(g.player, 'condotte');
  const vittima = `<li>Un guerriero amico di una potenza (favore almeno ${FAVORE_AMICO}) può chiamarla contro di voi, una volta l'anno. Arriva l'anno dopo, al posto dell'imprevisto, con un'orda più grande del solito (×${CHIAMATA_ORDA}).</li>
      <li>La potenza chiede il <b>giogo</b>: quanto il vostro tesoro è cresciuto negli ultimi tre anni, in ${GIOGO_RATE} rate annue (una rata non supera ${pct(GIOGO_TETTO)} del tesoro). Potete piegarvi, o resistere: se perdete, il saccheggio e il giogo.</li>
      <li>Le difese: una potenza non marcia contro un suo amico, e nessuno la può chiamare contro chi ha con lui un trattato, un'alleanza o una parentela. Se siete amici di un'altra potenza, ne avrete rinforzi: l'orda arriverà con ${CHIAMATA_PROTETTA === 0.5 ? 'metà' : pct(CHIAMATA_PROTETTA)} degli uomini.</li>
      <li><b>I doni</b>: il favore si compra con l'oro, ${DONI_ANNO} doni l'anno. Ogni dono costa il 3% del tesoro (oggi ${n(donoCosto(g))} scudi) e vale ${DONO_FAVORE} punti, fino a ${DONO_TETTO}: l'oro compra l'amicizia, non l'alleanza. Il favore cala di un punto l'anno.</li>`;
  const regole = mercante ? vittima : `<li>Con l'amicizia di una potenza (favore almeno ${FAVORE_AMICO}) potete <b>chiamarla</b> contro un altro signore, una volta l'anno: costa un dono di ${n(CHIAMATA_DONO)} scudi e ${-CHIAMATA_FAVORE} punti di favore. Arriva l'anno dopo, al posto dell'imprevisto, con un'orda più grande del solito (×${CHIAMATA_ORDA}).</li>
      <li>La potenza chiede il <b>giogo</b>: quanto il tesoro della vittima è cresciuto negli ultimi tre anni, in ${GIOGO_RATE} rate annue (una rata non supera ${pct(GIOGO_TETTO)} del suo tesoro). A voi va ${GIOGO_A_CHI_CHIAMA === 1 / 3 ? 'un terzo' : pct(GIOGO_A_CHI_CHIAMA)} di ogni rata, il resto alla potenza. Chi corre troppo resta fermo tre anni.</li>
      <li>La vittima può piegarsi o resistere: se vince, la potenza se ne va e voi perdete altri ${-CHIAMATA_RESPINTA} punti di favore. Non si chiama una potenza contro un suo amico, né contro chi ha con voi un trattato, un'alleanza o una parentela. Chi è amico di un'altra potenza ne riceve rinforzi: l'orda arriva con ${CHIAMATA_PROTETTA === 0.5 ? 'metà' : pct(CHIAMATA_PROTETTA)} degli uomini.</li>
      <li><b>I doni</b>: il favore si compra anche con l'oro, ${DONI_ANNO} doni l'anno. Ogni dono costa il 3% del tesoro (oggi ${n(donoCosto(g))} scudi) e vale ${DONO_FAVORE} punti, fino a ${DONO_TETTO}: l'oro compra l'amicizia, non l'alleanza.</li>`;
  const altri = ps.map((_, i) => i).filter(i => i !== me && ps[i].caduto === undefined);
  const forms = amiche.map(f => {
    const opts = altri.map(t => `<option value="${t}">${chi(ps[t])}: giogo di circa ${n(giogoDovuto(st, g, t))} scudi</option>`).join('');
    return `<div class="ext-form"><label>${Popolo(f)} contro <select name="chiama-${f}">${opts}</select></label> <button data-act="ext" data-op="chiama" data-f="${f}">Chiama (${n(CHIAMATA_DONO)} scudi)</button></div>`;
  }).join('');
  const lista = [
    ...chiamateDi(st, me).map(c => `<li>${Popolo(c.f)} marciano contro ${chi(ps[c.a])}: arriveranno nel ${900 + c.q}.</li>`),
    ...gioghiDi(st, me).map(x => `<li>${chi(ps[x.a])} porta il giogo ${DEI[x.f]}: ancora ${plural(x.rimaste, 'rata', 'rate')} di circa ${n(x.rata)} scudi, di cui un terzo a voi.</li>`),
    ...gioghiSu(st, me).map(x => `<li class="warn">Portate il giogo ${DEI[x.f]}, chiamati da ${chi(ps[x.da])}: ancora ${plural(x.rimaste, 'rata', 'rate')} di circa ${n(x.rata)} scudi.</li>`),
    ...(chiamataSu(st, me) ? ['<li class="warn">Corre voce che una potenza forestiera sia stata chiamata contro di voi.</li>'] : []),
  ].join('');
  const doni = COMMITTENTI.map(f => {
    const no = donoBlock({ g, st, note: () => {}, tell: () => {}, protetto: () => null }, f);
    return `<button data-act="ext" data-op="dono" data-f="${f}" ${no ? `disabled title="${esc(no)}"` : ''}>Dono ${DEI[f].replace(/^de(i|gli) /, 'ai ').replace('ai Ungari', 'agli Ungari')} (${favoreTesto(favoreDi(g, me, f))})</button>`;
  }).join(' ');
  const chiamare = mercante ? '' : forms || '<p class="hint">Nessuna potenza vi è ancora amica abbastanza da marciare per voi.</p>';
  return `<h3>${mercante ? 'Le potenze e il giogo' : 'Chiamare una potenza'}</h3><ul class="ext-ledger">${regole}${lista}</ul>${chiamare}<h3>Doni alle potenze</h3><div class="ext-form">${doni}</div>`;
}

/** Le notizie della visita chiamata e del giogo, per chi l'ha chiamata. */
export function giogoDispatchItem(d: GiogoDispatch, st: GameState): ScrollItem {
  const vittima = chi(st.players[d.a]);
  if (d.k === 'chiamataEsito') return d.respinta
    ? { title: 'La potenza è stata respinta', from: 'dai messi forestieri', body: `${vittima} ha affrontato ${POPOLO[d.f]} che avevate chiamato, e li ha respinti. La potenza se ne ricorda: ${CHIAMATA_RESPINTA} di favore verso di voi.` }
    : { title: 'Il giogo è imposto', from: 'dai messi forestieri', body: `${Popolo(d.f)} hanno imposto il giogo a ${vittima}: <b>${n(d.giogo)} scudi</b> in ${GIOGO_RATE} rate annue. A voi andrà un terzo di ogni rata.` };
  const fine = d.rimaste ? ` Restano ${plural(d.rimaste, 'rata', 'rate')}.` : " Era l'ultima.";
  return { title: 'Una rata del giogo', from: 'dai messi forestieri', body: `${vittima} ha pagato la rata del giogo ${DEI[d.f]}: la vostra parte è di <b>${n(d.parte)} scudi</b>.${fine}` };
}

/** Le righe della cronaca della visita chiamata e del giogo (null: nessuna). */
export function giogoChronicle(kind: string, d: Record<string, number>, players: Player[]): string | null {
  const f = COMMITTENTI[d.chi ?? 0] ?? 'franchi';
  switch (kind) {
    case 'chiamata': return `Chiamò ${POPOLO[f]} contro ${chi(players[d.target])}, con un dono di ${n(d.dono)} scudi.`;
    case 'chiamataRespinta': return `Respinse ${POPOLO[f]}, chiamati contro di lui da ${chi(players[d.da])}.`;
    case 'giogo': return `${d.piegato ? 'Si piegò a' : 'Fu sconfitto da'} ${POPOLO[f]}, chiamati da ${chi(players[d.da])}, e dovette loro un giogo di ${n(d.totale)} scudi.`;
  }
  return null;
}

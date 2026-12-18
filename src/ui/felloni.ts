/**
 * I felloni (src/domain/felloni.ts): la pagina privata dei dispendimenti, col proprio fellone e il taccuino, e le frasi della disgrazia e
 * delle cronache. Solo presentazione. La pagina si apre solo a mano: fuori di lì non si vede niente di segreto.
 */
import {
  avvistato, bloccoBargello, bloccoGendarmi, bloccoVendita, bloccoVittima, chiave, cittaEsclusa, costoBargello, escluso, rischioAccordo, FELLONI, FELLONI_ID, felloneDi,
  luoghiDi, NOME_FELLONE, nomeLuogo, posti, speseLegali, type Avviso, type EsitoAccusa, type EsitoColpo, type Esclusione, type FelloneId, type Luogo, type NotiziaFellone, type Risposta,
} from '../domain/felloni';
import { FEUDI } from '../domain/rank';
import type { Game } from '../domain/turn';
import { scenaFigure } from './investiture';
import type { Notice } from './notice';
import { inCella, strisciaBusto } from './personaggi';
import { menuBuildCard } from './trade';

const n = (v: number) => Math.abs(Math.floor(v)).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const maiusc = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const spento = (no: string | null) => (no ? `disabled title="${esc(maiusc(no))}"` : '');
const anno = (q: number) => 900 + q;

/** Che cosa fa, e chi giura di averlo visto. */
const TESTI: Record<FelloneId, { mestiere: string; visto: string; battuta: string; danno: string }> = {
  tizzone: { mestiere: 'appicca incendi', visto: 'con le mani nere di pece', battuta: 'Fa freschetto, qui. Ci penso io.', danno: 'un <b>incendio</b>' },
  baldaccio: { mestiere: 'spaccia monete false ai mercati, e porta a casa quelle buone', visto: 'al mercato, e le sue monete galleggiavano', battuta: 'Oro purissimo, parola mia. Non mordetelo, però.', danno: '<b>monete false</b>: una parte della rendita dei suoi mercati passa a voi' },
  chiusa: { mestiere: 'apre gli argini', visto: "sull'argine, con una pala in spalla", battuta: "L'acqua vuole scendere. Io le apro la porta.", danno: "un'<b>alluvione</b>" },
  sgraffigna: { mestiere: 'corrompe i ciambellani', visto: 'a cena col ciambellano, e pagava il conto', battuta: 'Ogni uomo ha un prezzo. Di solito, una cena.', danno: 'un <b>ciambellano ladro</b>, che scappa col tesoro' },
  sabotto: { mestiere: 'guasta i mulini', visto: 'vicino alla ruota del mulino, con una sega sotto il mantello', battuta: 'Io? Passavo di qui. La sega è di mio cugino.', danno: 'un <b>mulino guasto</b>' },
  arringo: { mestiere: 'solleva le rivolte', visto: 'in piazza, in piedi su una botte', battuta: 'Datemi una botte e vi sollevo una città!', danno: 'una <b>rivolta</b>, se il popolo è scontento' },
};

/** Larghezza e altezza del busto animato (tools/personaggi.py, foglio felloni; Sabotto da tools/personaggio-solo.py); `torna`: l'animazione va e torna. */
const BUSTI: Record<FelloneId, [number, number, torna?: boolean]> = {
  tizzone: [189, 217, true], baldaccio: [196, 220], chiusa: [204, 216], sgraffigna: [235, 214], sabotto: [180, 230], arringo: [240, 238],
};
export const bustoFellone = (id: FelloneId) => strisciaBusto(id, NOME_FELLONE[id], BUSTI[id]);

// ---------------------------------------------------------------- la disgrazia

/** Il dipinto del colpo (public/sprites/fatti): in ognuno il fellone si intravede. */
export const ARTE_COLPO: Record<FelloneId, string> = {
  tizzone: 'fellone-tizzone', baldaccio: 'fellone-baldaccio', chiusa: 'fellone-chiusa', sgraffigna: 'fellone-sgraffigna', sabotto: 'fellone-sabotto', arringo: 'fellone-arringo',
};

/** La nota nel messaggio della disgrazia. */
export const vistoDa = (id: FelloneId) => `C'è chi giura di aver visto <b>${NOME_FELLONE[id]}</b> ${TESTI[id].visto}…`;

/** La didascalia dell'esito: i danni, quanto si è salvato nella città, e la taglia. */
export function colpoCaption(c: EsitoColpo, clic: { spenti?: number; presi?: number; riusciti?: number; preso?: boolean }, nome: (i: number) => string = () => 'un signore'): string {
  const rotto = c.rotto ? ` <b>E avete scoperto chi lo mandava: ${esc(nome(c.rotto.da))}. ${c.rotto.alleanza ? "L'alleanza" : 'La pace'} è rotta.</b>` : '';
  const perdite = [c.scudi ? `${n(c.scudi)} scudi` : '', c.grano ? `${n(c.grano)} misure di grano` : '', c.servi ? `${n(c.servi)} villici` : ''].filter(Boolean);
  const danni = perdite.length > 1 ? `${perdite.slice(0, -1).join(', ')} e ${perdite[perdite.length - 1]}` : perdite[0] ?? 'solo lo spavento';
  if (c.fellone === 'baldaccio') {
    return `${bustoFellone(c.fellone)}${c.scudi ? `Con la gabella al <b>${c.gabella}%</b>, i mercanti hanno preso le sue monete senza guardarle troppo. Dalla rendita dei mercati mancano <b>${n(c.scudi)} scudi</b>, e sono finiti in tasca a qualcuno.` : 'Con una gabella così bassa i mercanti hanno guardato bene ogni moneta: non manca niente.'} ${vistoDa(c.fellone)} La sua taglia è ora di <b>${n(c.taglia)} scudi</b>.${rotto}`;
  }
  const k = clic.spenti ?? clic.presi ?? clic.riusciti, salvo = clic.preso || (k ?? 0) > 0;
  return `${bustoFellone(c.fellone)}${salvo ? 'Per fortuna la vostra gente è accorsa in tempo. ' : ''}${({
    tizzone: 'Ricostruire costa', chiusa: "L'acqua si è portata via", sgraffigna: clic.preso ? 'Il ciambellano è preso, ma mancano' : 'Il ciambellano è fuggito con',
    sabotto: 'Rifare la ruota del mulino costa', arringo: 'La rivolta costa',
  } satisfies Record<Exclude<FelloneId, 'baldaccio'>, string>)[c.fellone]} <b>${danni}</b>. ${vistoDa(c.fellone)} La sua taglia è ora di <b>${n(c.taglia)} scudi</b>.${rotto}`;
}

/** Al mulino non c'è niente da cliccare: il testo della vignetta. */
export const VOCE_SABOTTO = { sound: 'CRAC!', text: 'La ruota del mulino si spezza nella notte. I carpentieri trovano il perno segato a metà: non è stato il tempo.' };

// ---------------------------------------------------------------- le cronache

export function felloneNotizia(f: NotiziaFellone, citta: string, padrone: string): { titolo: string; testo: string; tono: 'sciagura' | 'fortuna' | 'mistero'; art?: string } {
  const chi = NOME_FELLONE[f.id];
  switch (f.k) {
    case 'colpo': return {
      titolo: `${chi} ha colpito ${citta}`, tono: 'sciagura',
      testo: `${{ tizzone: 'Un incendio divampò nella notte', baldaccio: 'Al mercato girarono monete false, e quelle buone presero il volo', chiusa: "Il fiume ruppe l'argine", sgraffigna: 'Il ciambellano tradì il suo signore', sabotto: 'La ruota del mulino si spezzò', arringo: 'Il popolo corse ai granai' }[f.id]}, con un danno di ${n(f.scudi)} scudi; e ci fu chi giurò di aver visto ${chi}. La taglia salì a ${n(f.taglia)} scudi.`,
      art: ARTE_COLPO[f.id],
    };
    case 'preso': return { titolo: `${chi} in catene`, tono: 'fortuna', art: 'impresa-arresto', testo: `I suoi gendarmi presero ${chi} ${f.tana ? `a ${nomeLuogo(f.tana)}` : 'nella tana'}, e la taglia di ${n(f.scudi)} scudi fu sua. Si seppe così chi lo mandava: ${padrone}.` };
    case 'mancato': return { titolo: `${chi} la fa franca`, tono: 'mistero', testo: `I suoi gendarmi cercarono ${chi} nel posto sbagliato, e dovette pagare ${n(f.scudi)} scudi per il disturbo.` };
    case 'trattativa': return { titolo: 'Voci alla corte del re', tono: 'mistero', testo: `Si mormorò che qualcuno trattasse col re per la testa di ${chi}.` };
    case 'venduto': return { titolo: `Il re ha ${chi}`, tono: 'fortuna', art: 'impresa-arresto', testo: `Gli uomini del re presero ${chi}, venduto dal suo stesso padrone per ${n(f.scudi)} scudi. Il nome del venditore non si seppe mai.` };
    case 'evaso': return { titolo: `${chi} è evaso`, tono: 'sciagura', testo: `${chi} scappò dalle prigioni del re, e qualcuno gli diede di nuovo un tetto.` };
  }
}

// ---------------------------------------------------------------- i dispendimenti

/** Dal primo anno in cui i felloni possono arrivare. */
export const felloniInGiro = (g: Game) => !!g.state.felloni && g.state.q >= FELLONI.dal;

const ARTE = `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true"><path d="M2 45 h60" stroke="#6b4a2c" stroke-width="2"/>
  <path d="M14 45 C14 30 20 25 24 22 C20 8 30 3 34 3 C40 4 46 12 41 22 C46 26 50 31 50 45z" fill="#3a3346" stroke="#1f1a29" stroke-width="2"/>
  <path d="M26 20 C25 11 30 8 33 8 C37 9 40 13 39 20 C35 25 30 25 26 20z" fill="#15111c"/><g fill="#e3bb4f"><ellipse cx="30" cy="17" rx="2" ry="1.3"/><ellipse cx="36" cy="17" rx="2" ry="1.3"/></g>
  <path d="M44 34 l13 -13 3 -1 -1 3 -13 13z" fill="#cfd3d8" stroke="#6c7178"/><path d="M42 32 l6 6" stroke="#8a5a1c" stroke-width="3"/></svg>`;

/** La carta in fondo ai dispendimenti: uguale per tutti. Con più persone allo schermo non dice nemmeno se ci sono novità. */
export function felloniCard(g: Game): string {
  if (!felloniInGiro(g)) return '';
  const solo = g.state.players.filter(p => !p.bot && p.caduto === undefined).length < 2;
  const nuove = solo && !!g.state.scalars.avvisiFelloni?.length;
  return menuBuildCard(ARTE, 'I felloni', nuove ? '' : solo ? 'Il vostro taccuino, il Bargello e i gendarmi.' : 'Il vostro taccuino è segreto: apritelo lontano da occhi indiscreti.', 'data-act="felloniApri"', 'Apri', 'felloni-card', nuove ? '<b>ci sono novità nel vostro taccuino</b>' : '');
}

/** A inizio turno la carta del fellone appena arrivato viene prima di tutto (Game.accogliFellone). */
export const deveAccogliere = (g: Game) => g.state.scalars.felloneArrivo !== undefined && !g.player.bot && g.state.phase.kind === 'commercio';

/** La carta del fellone appena arrivato, come quella dei personaggi ma senza scelta. `chiusa`: più persone allo schermo, e nessuno ha ancora aperto. */
export function renderArrivo(g: Game, aperta: boolean): string {
  const id = g.state.scalars.felloneArrivo, soli = g.state.players.filter(p => !p.bot && p.caduto === undefined).length < 2;
  if (!soli && !aperta) {
    return `<div class="scelta-personaggio fellone-arrivo"><h2>Qualcuno bussa alla porta</h2><p>È notte, e non ha detto il suo nome. Potrebbe essere un fellone in cerca di padrone, o soltanto il vento.</p>
      <p><b>Guardate da soli:</b> gli altri signori non devono vedere.</p><div class="btns"><button data-act="felloneApri" class="primary">Aprite la porta</button></div></div>`;
  }
  if (!id) return `<div class="scelta-personaggio fellone-arrivo"><h2>Era solo il vento</h2><p>Fuori non c'è nessuno. Se qualcuno cercava un padrone, ha bussato altrove.</p><div class="btns"><button data-act="felloneAccogli" class="primary">Chiudete la porta</button></div></div>`;
  const t = TESTI[id], tana = g.state.felloni!.felloni[id].tana!;
  return `<div class="scelta-personaggio fellone-arrivo"><h2>${NOME_FELLONE[id]} è al vostro servizio!</h2>
    <div class="personaggi-scelte"><button class="action-card personaggio-card" data-act="felloneAccogli">${bustoFellone(id)}<span class="card-title">${NOME_FELLONE[id]}</span><span class="personaggio-mestiere">${t.mestiere}</span>
      <span class="personaggio-battuta">«${t.battuta}»</span><span class="personaggio-effetto">Mandatelo in un'altra città, dalla carta «I felloni» dei dispendimenti: l'anno dopo subirà ${t.danno}. La sua tana è a <b>${nomeLuogo(tana)}</b>. Nessuno deve saperlo.</span><span class="personaggio-prendi">Accoglietelo</span></button></div></div>`;
}

export interface FelloniUi {
  /** la pagina aperta del taccuino */
  id?: FelloneId;
  /** il prossimo clic su un luogo manda i gendarmi, invece di segnarlo */
  gendarmi?: boolean;
}

/** Le pagine del taccuino: i felloni avvistati, salvo il proprio. */
const avvistati = (g: Game) => FELLONI_ID.filter(id => avvistato(g.state.felloni!, id) && g.state.felloni!.felloni[id].padrone !== g.state.current);
/** La pagina aperta: quella scelta, o la prima. */
export function paginaAperta(g: Game, ui: FelloniUi = {}): FelloneId | undefined {
  const visti = avvistati(g);
  return ui.id && visti.includes(ui.id) ? ui.id : visti[0];
}

function avvisoTesto(g: Game, a: Avviso): string {
  const chi = `<b>${NOME_FELLONE[a.id]}</b>`;
  switch (a.k) {
    case 'arrivo': return `${chi} bussa alla vostra porta: ${TESTI[a.id].mestiere}, e da oggi lavora per voi. Nessun altro lo sa.`;
    case 'rinuncia': return `${FEUDI[a.citta]} non ha più un signore: ${chi} non ci va.`;
    case 'domande': return `<b>Qualcuno fa domande su ${NOME_FELLONE[a.id]}</b>, vicino alla sua tana.`;
    case 'preso': return `I gendarmi di ${esc(g.state.players[a.da]?.name ?? '')} hanno preso ${chi}. Tutti sanno che era vostro.`;
    case 'venduto': return `Il re ha preso ${chi}, e vi manda <b>${n(a.scudi)} scudi</b>.`;
    case 'monete': return `${chi} torna da ${FEUDI[a.citta]} ${a.scudi > 0 ? `con <b>${n(a.scudi)} scudi</b>.` : 'a mani vuote: la gabella è troppo bassa.'}`;
    case 'perquisito': return `Gendarmi di ${esc(g.state.players[a.da]?.name ?? '')} a ${nomeLuogo(a.luogo)}, in cerca di ${chi}: <b>${n(a.scudi)} scudi</b> per il disturbo.`;
  }
}

/** Le notizie che sanno tutti, dell'anno scorso e di questo. */
function voci(g: Game): string {
  const righe = (g.state.chronicle ?? []).filter(e => e.fact.t === 'fellone' && e.year >= g.year - 1).map(e => {
    const f = e.fact as NotiziaFellone, p = g.state.players[e.player], citta = FEUDI[p.feudo], chi = NOME_FELLONE[f.id];
    return ({
      colpo: `<b>${chi}</b> ha colpito ${citta}.`, preso: `I gendarmi di ${esc(p.name)} hanno preso <b>${chi}</b>${f.tana ? ` a ${nomeLuogo(f.tana)}` : ''}: lo mandava ${esc(g.state.players[f.padrone ?? -1]?.name ?? 'qualcuno')}.`,
      mancato: `I gendarmi di ${esc(p.name)} hanno mancato <b>${chi}</b>.`, trattativa: `Qualcuno tratta col re per la testa di <b>${chi}</b>.`,
      venduto: `Il re ha preso <b>${chi}</b>: lo ha venduto il suo padrone.`, evaso: `<b>${chi}</b> è evaso, e ha un nuovo padrone.`,
    } satisfies Record<NotiziaFellone['k'], string>)[f.k];
  });
  return righe.length ? `<div class="felloni-voci"><b>Si dice in giro</b><ul>${righe.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';
}

/** Quello che il fellone deve ancora riuscire a fare, prima del nome della città. */
const IMPRESA: Record<FelloneId, string> = {
  tizzone: 'dare fuoco a', baldaccio: 'spacciare le mie monete a', chiusa: "rompere l'argine di", sgraffigna: 'mettere le mani sul tesoro di', sabotto: 'rompere il mulino di', arringo: 'sollevare il popolo di',
};
/** Il fellone ha un ordine: tocca a lui a fine anno, se il sorteggio lo aiuta. */
const ordineDi = (id: FelloneId, citta: string, rimandato?: boolean) => (rimandato
  ? `«Signore, non è ancora il momento di ${IMPRESA[id]} <b>${citta}</b>. Aspetto l'occasione quest'anno.»`
  : `Andrà a <b>${citta}</b> appena c'è l'occasione. Cliccate di nuovo per annullare.`);

function ilMio(g: Game): string {
  const st = g.state, i = st.current, id = felloneDi(st, i);
  if (!id) return '';
  const x = st.felloni!.felloni[id], vendita = bloccoVendita(st, i);
  const chi = NOME_FELLONE[id];
  const patto = (j: number) => { const a = g.accordo(i, j), k = a && rischioAccordo(st, i, j, a.dal); return a ? `<small class="patto">${a.alleanza ? 'alleato' : 'in pace'}: ${k === 1 ? 'si romperà' : `${Math.round(k! * 100)}% di rottura`}</small>` : ''; };
  const bersagli = st.players.map((p, j) => ({ p, j })).filter(y => y.j !== i && y.p.caduto === undefined).map(({ p, j }) => {
    const no = bloccoVittima(st, i, j), scelto = x.ordine === j;
    return `<button data-act="felloneOrdine" data-v="${scelto ? '' : j}" class="${scelto ? 'primary' : ''}" aria-pressed="${scelto}" ${spento(scelto ? null : no)}>${FEUDI[p.feudo]}<small>${no ?? (id === 'baldaccio' ? `${n(p.mercato - 1)} mercat${p.mercato === 2 ? 'o' : 'i'}, gabella ${p.rateCommerzio}%` : esc(p.name))}</small>${patto(j)}</button>`;
  }).join('');
  return `<section class="fellone-mio">${bustoFellone(id)}<div><h3>Al vostro servizio: ${chi}</h3>
    <p>${maiusc(TESTI[id].mestiere)}. Tana: <b>${nomeLuogo(x.tana!)}</b>${x.tana!.posto ? ` (${FEUDI[x.tana!.citta]})` : ''}. Taglia: <b>${n(x.taglia)} scudi</b>.</p>
    ${x.vendita !== undefined ? `<p>Lo avete venduto: il re lo manda a prendere alla fine del ${anno(x.vendita + 1)}. Se prima lo trova qualcun altro, non avrete niente.</p>`
      : `<p>${x.ordine !== undefined ? ordineDi(id, FEUDI[st.players[x.ordine].feudo], x.rimandato) : 'Chi colpisce quest\'anno?'}${x.ordine === undefined && id === 'baldaccio' ? ' Più è alta la gabella sui mercati, più scudi vi porta.' : ''}</p><div class="fellone-bersagli">${bersagli}</div>
        <div class="fellone-altro"><button data-act="felloneVendi" ${spento(vendita)}>Vendetelo al re (${n(x.taglia * FELLONI.vendita.quota)} scudi)</button></div>`}
  </div></section>`;
}

const PERCHE: Record<Esclusione, string> = { colpita: 'Vittima sua', casa: 'Casa vostra', bargello: 'Non è qui.', gendarmi: 'Non era qui.' };

const coppia = (r: Risposta) => r.coppia!.map(nomeLuogo).join('</b>, o a <b>');
/** La risposta del Bargello, a voce. */
export const rispostaTesto = (r: Risposta) => (r.coppia
  ? `Il Bargello, da ${FEUDI[r.citta]}: «Potrebbe essere a <b>${coppia(r)}</b>.»`
  : `Il Bargello, da ${FEUDI[r.citta]}: «<b>Non è qui.</b>»`);

function pagina(g: Game, id: FelloneId, gendarmi: boolean): string {
  const st = g.state, i = st.current, f = st.felloni!, x = f.felloni[id], p = f.taccuini[i]?.pagine[id];
  const noB = bloccoBargello(st, i, id), noG = bloccoGendarmi(st, i, id), armati = gendarmi && !noG;
  const indicati = new Set((p?.risposte ?? []).flatMap(r => (r.coppia ?? []).map(chiave)));
  const cella = (l: Luogo) => {
    const no = escluso(st, i, id, l), indicato = indicati.has(chiave(l)), classe = `luogo ${no ? 'escluso' : indicato ? 'indicato' : ''}`;
    const testo = `<i>${no ? '✗' : indicato ? '?' : ''}</i>${nomeLuogo(l)}`;
    return `<td>${armati && !no ? `<button class="${classe}" data-act="felloneGendarmi" data-citta="${l.citta}" data-posto="${l.posto}" title="Mandate qui i gendarmi">${testo}</button>` : `<span class="${classe}"${no ? ` title="${PERCHE[no]}"` : ''}>${testo}</span>`}</td>`;
  };
  const righe = f.luoghi.map(c => {
    const via = cittaEsclusa(st, i, id, c);
    return `<tr>${luoghiDi(st, c).map(cella).join('')}<td>${via ? `<small>${PERCHE[via]}</small>` : `<button data-act="felloneBargello" data-citta="${c}" ${spento(noB)}>Cercate</button>`}</td></tr>`;
  }).join('');
  const detto = (p?.risposte ?? []).filter(r => r.coppia).map(r => `<li>${anno(r.q)}, da ${FEUDI[r.citta]}: forse a <b>${coppia(r)}</b>.</li>`).join('');
  return `<div class="fellone-testa">${bustoFellone(id)}<p>${maiusc(TESTI[id].mestiere)}. Ha colpito ${x.colpi.map(c => `${FEUDI[c.citta]} (${anno(c.q)})`).join(', ')}. Taglia: <b>${n(x.taglia)} scudi</b>.${x.vendita !== undefined ? ' <b class="warn">Qualcuno tratta col re per la sua testa.</b>' : ''}</p></div>
    ${detto ? `<ul class="felloni-detto">${detto}</ul>` : ''}
    <table class="ext-table taccuino"><thead><tr><th>Città</th>${posti(st).length > 1 ? '<th colspan="3">I suoi borghi</th>' : ''}<th>Bargello: ${n(costoBargello(x))} scudi</th></tr></thead><tbody>${righe}</tbody></table>
    ${armati ? `<p class="big warn">Cliccate il luogo da perquisire. Se è lì, la taglia è vostra; se no pagate ${n(speseLegali(x))} scudi.</p>` : noB ? `<p class="hint">${maiusc(noB)}.</p>` : ''}
    <div class="btns"><button data-act="felloneArma" ${spento(noG)} class="${armati ? 'ghost' : 'primary'}">${armati ? 'Fermate i gendarmi' : 'Mandate i gendarmi…'}</button></div>`;
}

/** La pagina dei felloni, nei dispendimenti. */
export function renderFelloni(g: Game, ui: FelloniUi = {}, detto = ''): string {
  const st = g.state, f = st.felloni;
  if (!f) return '';
  const visti = avvistati(g), id = paginaAperta(g, ui);
  const avvisi = st.scalars.avvisiFelloni ?? [];
  return `<div class="carta-pagina felloni">
    ${avvisi.length ? `<ul class="felloni-avvisi">${avvisi.map(a => `<li>${avvisoTesto(g, a)}</li>`).join('')}</ul>` : ''}
    ${detto ? `<p class="felloni-risposta">${detto}</p>` : ''}${ilMio(g)}
    <section><h3>Il taccuino</h3>${id ? `${visti.length > 1 ? `<div class="chips">${visti.map(k => `<button class="chip ${k === id ? 'on' : ''}" data-act="fellonePagina" data-id="${k}" aria-pressed="${k === id}">${NOME_FELLONE[k]}<small>${n(f.felloni[k].taglia)} scudi</small></button>`).join('')}</div>` : `<p class="big">${NOME_FELLONE[id]}</p>`}${pagina(g, id, !!ui.gendarmi)}`
      : '<p>Le pagine sono ancora bianche: di un fellone si comincia a parlare dopo il suo primo colpo.</p>'}</section>
    ${voci(g)}<div class="btns"><button data-act="tradeBack" class="ghost">Chiudi</button></div></div>`;
}

/** Com'è andata la spedizione dei gendarmi. */
export function gendarmiNotice(g: Game, id: FelloneId, l: Luogo, e: EsitoAccusa): Notice {
  const chi = NOME_FELLONE[id], dove = nomeLuogo(l);
  if (e.preso) {
    return { title: `${chi} è in catene!`, html: true, musica: 'intrigo', body: scenaFigure({ art: 'impresa-arresto', caption: chi }, `${inCella(bustoFellone(id))}Era proprio lì, a ${dove}. La taglia di <b>${n(e.scudi)} scudi</b> è vostra. E ha parlato: lo mandava <b>${esc(g.state.players[e.padrone ?? -1]?.name ?? 'qualcuno')}</b>.`) };
  }
  return { title: 'Porta sbagliata', html: true, musica: 'scongiuro', body: `<p>A ${dove} di ${chi} non c'è traccia. Avete pagato <b>${n(e.scudi)} scudi</b> ${e.a !== undefined ? `a ${esc(g.state.players[e.a].name)}` : 'al re'} per il disturbo. Tutti sapranno che lo avete mancato, e anche il suo padrone.</p>` };
}

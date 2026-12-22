/**
 * I borghi vicini nella Delibera (src/domain/borghi.ts): una carta accanto a comprare, vendere e nutrire, e il suo
 * pannello, dove a ogni borgo che chiede grano si vende, si dona o si presta, e da chi ne ha in più si compra.
 */
import { mancante } from '../domain/acquisto';
import { ANNATA_LABEL } from '../domain/annate';
import { animoBorgo, disoccupati, serviMancanti, uominiChiamati, borgoMalato, buoniRapporti, compraMax, contagioGrano, mercatiPeste, pesteFinita, BORGHI, costoLazzaretto, genteDalBorgo, haLazzaretto, pesteCitta, pesteOra, puoLazzaretto, rischioPeste, type EsitoCovo, type RichiestaBorgo, type SceltaBorgo } from '../domain/borghi';
import { CONTADO, STILI_CONTADO, type StileContado } from '../domain/contado';
import type { Game } from '../domain/turn';
import { FAMA, famaOf, NOME_MOTIVO, parolaFama } from '../domain/fama';
import { animoVicina, casusDi, chanceDifesa, chanceGuerra, chiusaVicina, compraMaxCitta, GUERRA, perchéNoGuerra, uominiVicina, type CasusBelli, costoPatto, datiVicina, donoMax, forzaVicina, forzaVista, potenzaVicina, perchéNonSottomessa, perchéNoPatto, POTERE, scudiPerPunto, soccorsoVicine, trafficiVicina, tributoSottomessa, VICINE, type AnimoCitta, type VocazioneCitta } from '../domain/vicine';
import { usaEspansione, VIE_ID } from '../domain/vocazioni';
import { cartaBorghi, type BorgoSullaCarta } from './borghi-carta';
import { scenaFigure } from './investiture';
import { cityExtra } from './citta/stato';
import { regole } from './regole';
import { scroll, type Notice } from './notice';
import { stemmaBorgo } from './stemmi-borghi';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');

export const borghiArt = `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true" data-label="borghi">
  <path d="M2 44 h60" stroke="#6b4a2c" stroke-width="2"/>
  <path d="M6 44 v-12 l7 -6 l7 6 v12z" fill="#b08850"/><path d="M5 32 l8 -7 l8 7" fill="none" stroke="#7a1f2b" stroke-width="2"/>
  <path d="M24 44 v-16 l8 -7 l8 7 v16z" fill="#c9a36a"/><path d="M23 28 l9 -8 l9 8" fill="none" stroke="#7a1f2b" stroke-width="2"/>
  <rect x="30" y="10" width="4" height="12" fill="#8a6b3e"/><path d="M29 10 l3 -4 l3 4z" fill="#7a1f2b"/>
  <path d="M44 44 v-10 l6 -5 l6 5 v10z" fill="#b08850"/><path d="M43 34 l7 -6 l7 6" fill="none" stroke="#7a1f2b" stroke-width="2"/>
  <g fill="#e3bb4f" stroke="#a8801f"><ellipse cx="17" cy="42" rx="4" ry="2"/><ellipse cx="50" cy="42" rx="4" ry="2"/></g>
</svg>`;

/** Come sta il borgo quest'anno: muore di fame (in carestia, e gli manca ancora grano), chiede grano, o niente. */
export function statoBorgo(r: RichiestaBorgo): BorgoSullaCarta['stato'] {
  return r.misure <= r.dato ? 'quieto' : r.annata === 'carestia' ? 'fame' : 'chiede';
}

/** Borghi che quest'anno chiedono ancora grano, e quanti di loro muoiono di fame. */
function richieste(g: Game): { chiedono: number; fame: number } {
  const stati = (g.state.scalars.borghi ?? []).map(statoBorgo);
  const fame = stati.filter(s => s === 'fame').length;
  return { chiedono: fame + stati.filter(s => s === 'chiede').length, fame };
}

/** Borghi che quest'anno vendono grano al signore. */
const venditori = (g: Game) => (g.state.scalars.borghi ?? []).filter((r, i) => { const b = g.player.borghi?.[i]; return !!b && !!r.eccedenza && buoniRapporti(b, r); }).length;

/** Dove c'è la peste quest'anno: "in città e a Rivalta" (vuoto: da nessuna parte). */
function dovePeste(g: Game): string {
  const x = pesteOra(g.player, g.state.q);
  return x ? [x.casa ? 'in città' : '', ...x.borghi.map(i => `a ${g.player.borghi?.[i]?.nome}`)].filter(Boolean).join(' e ') : '';
}

/** L'avviso della peste nella Delibera: in città le porte sono chiuse; in un borgo c'è ancora tempo per prepararsi. */
export function avvisoPeste(g: Game): string {
  const p = g.player, q = g.state.q, dove = dovePeste(g);
  if (!dove) return pesteFinita(p, q) && p.fiducia !== undefined ? '<div class="dispatches"><p><b>La peste è finita!</b> Le strade si riaprono, e tutti vogliono comprare quello che non hanno comprato prima: i mercanti non sono mai stati così fiduciosi, e i mercati renderanno molto di più.</p></div>' : '';
  const rischio = rischioPeste(p, q), carri = contagioGrano(p, q);
  const testo = pesteCitta(p, q)
    ? '<b class="warn">C\'è la peste in città: le porte sono chiuse.</b> Nessuno entra e nessuno esce, né mercanti né eserciti: non si vende grano, e si compra solo il raccolto dei vostri contadini.' + (g.state.dinastia ? ' La peste non si ferma davanti al palazzo: pregate per voi e per la vostra famiglia.' : '')
    : `<b class="warn">C'è la peste ${dove}.</b> ${rischio ? `${carri ? `I carri che l'anno scorso hanno portato grano a ${carri} sono tornati col contagio: l'anno prossimo arriverà quasi certamente in città` : rischio >= 0.4 ? 'Si avvicina, e l\'anno prossimo è facile che arrivi in città' : 'L\'anno prossimo può arrivare in città'}${g.state.dinastia ? ', e anche a palazzo' : ''}. Riempite i granai, perché a peste finita vorranno più grano la città e i borghi${haLazzaretto(p) ? '. Il lazzaretto è pronto' : ', e nei dispendimenti costruite il lazzaretto'}.` : 'È l\'ultimo anno dell\'epidemia: la città è salva.'}`;
  const meno = Math.round((1 - mercatiPeste(p, q)) * 100);
  const mercati = pesteCitta(p, q) ? ` I mercati sono quasi deserti: rendono il ${meno}% in meno.` : ` Per paura del contagio i mercati rendono il ${meno}% in meno.`;
  return `<div class="dispatches"><p>${testo}${mercati}</p></div>`;
}

/** Il lazzaretto nei dispendimenti, finché la peste minaccia la città (altrimenti vuoto). */
export function lazzarettoCard(g: Game): string {
  const p = g.player;
  if (!rischioPeste(p, g.state.q)) return '';
  const c = puoLazzaretto(p, g.state.q);
  return `<div class="build-card opera">${lazzarettoArt}
      <div class="build-body">
        <div class="build-head"><span class="build-title">Lazzaretto</span>${haLazzaretto(p) ? '' : `<span class="build-cost">${n(costoLazzaretto(p))} scudi</span>`}</div>
        <p class="build-effect">C'è la peste ${dovePeste(g)}. Se arriva in città sarà una strage; con il lazzaretto si salveranno in molti. Vale per questa epidemia.</p>
        <button data-act="lazzaretto" ${c.ok ? 'class="primary"' : 'disabled'}>${c.ok ? 'Costruisci' : c.reason}</button>
      </div>
    </div>`;
}

const lazzarettoArt = `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true" data-label="lazzaretto">
  <path d="M2 44 h60" stroke="#6b4a2c" stroke-width="2"/>
  <path d="M8 44 v-16 h48 v16z" fill="#c9b48a"/><path d="M4 29 l28 -13 l28 13z" fill="#7a5a3a"/>
  <path d="M32 4 v12 M28 8 h8" stroke="#3e2617" stroke-width="2.5"/>
  <path d="M28 44 v-10 q4 -5 8 0 v10z" fill="#3e2617"/>
  <g fill="#5d6b2e"><rect x="13" y="32" width="6" height="7"/><rect x="45" y="32" width="6" height="7"/></g>
</svg>`;

/** La carta dei borghi nella Delibera (vuota senza l'opzione). */
export function borghiCard(g: Game): string {
  if (!g.state.scalars.borghi) return '';
  if (g.player.contado) return contadoCard(g);
  const { chiedono: k, fame: carestia } = richieste(g);
  const peste = dovePeste(g);
  const sub = peste ? `<span class="warn">peste ${peste}${pesteCitta(g.player, g.state.q) ? ': porte chiuse' : ''}</span>` : k ? `${k === 1 ? 'un borgo chiede' : `${k} borghi chiedono`} grano${carestia ? ' · c\'è chi muore di fame' : ''}` : 'nessuno chiede grano';
  const v = venditori(g), vende = v ? `<br>${v === 1 ? 'un borgo amico vende' : `${v} borghi amici vendono`} grano` : '';
  const rubato = (g.state.scalars.borghiInizio?.furti ?? []).reduce((a, x) => a + x.qty, 0);
  const nuovo = g.player.contadoDiviso === g.state.q - 1 ? '<br><b>da conte, ora ve ne occupate voi</b>' : '';
  const citta = cittaCard(g);
  return `<button class="action-card larga${carestia ? ' urgent' : ''}" data-act="tradeMode" data-mode="borghi">${borghiArt}<span class="card-title">${titoloCerchio(g)}</span><span class="card-sub">${sub}${vende}${nuovo}${citta}${rubato ? `<br><span class="warn">i briganti hanno rubato ${n(rubato)} misure</span>` : ''}</span></button>`;
}

const ANIMO: Record<ReturnType<typeof animoBorgo>, string> = {
  covo: '<span class="covo">covo di briganti</span>',
  freddo: 'freddo',
  riconoscente: 'riconoscente',
  devoto: 'vi deve la vita',
};

/** Dove c'è il mercato delle merci, quanto pagano in più i mercanti di un borgo amico. */
function mercanti(g: Game, animo: ReturnType<typeof animoBorgo>): string {
  if (!usaEspansione(g.state, VIE_ID) || (animo !== 'riconoscente' && animo !== 'devoto')) return '';
  return `<br><small>mercanti +${BORGHI.mercanti[animo].extra}</small>`;
}

/** Che cosa è successo all'inizio dell'anno: grano reso e aiuti nella carestia. */
function inizio(g: Game): string {
  const ini = g.state.scalars.borghiInizio, bb = g.player.borghi;
  if (!ini || !bb) return '';
  const righe = [
    ...ini.resi.map(x => `${bb[x.borgo].nome} vi ha reso il prestito: ${n(x.qty)} misure.`),
    ...ini.aiuti.map(x => `${bb[x.borgo].nome} non ha dimenticato il vostro grano: vi manda ${n(x.qty)} misure per la carestia.`),
  ];
  return righe.length ? `<div class="dispatches">${righe.map(r => `<p>${r}</p>`).join('')}</div>` : '';
}

/** I covi di briganti, con le forze in campo e il pulsante per assalirli. */
function covi(g: Game): string {
  return (g.player.borghi ?? []).map((b, i) => {
    if (b.covo === undefined) return '';
    if (pesteCitta(g.player, g.state.q) || borgoMalato(g.player, i, g.state.q)) return '';
    const f = g.covo(i), furto = g.state.scalars.borghiInizio?.furti?.find(x => x.borgo === i);
    if (!f) return `<div class="borgo-covo"><span>I briganti di <b>${b.nome}</b> sono già stati assaliti quest'anno${b.dispersi === g.state.q + 1 ? ': dispersi, l\'anno prossimo non ruberanno' : ''}.</span></div>`;
    return `<div class="borgo-covo"><span>I briganti di <b>${b.nome}</b> sono ${n(f.briganti)}${furto ? ` e <span class="warn">hanno rubato ${n(furto.qty)} misure di grano</span>` : ''}. Marcerebbero ${n(f.servi)} servi${f.soldati ? ` e ${n(f.soldati)} soldati` : ''}: vittoria piena al <b>${Math.round(f.chance * 100)}%</b>.</span>
      <button data-act="covo" data-i="${i}" ${f.servi + f.soldati > 0 ? '' : 'disabled'}>Assalite il covo</button></div>`;
  }).join('');
}

/** La pergamena con l'esito dell'assalto a un covo. */
export function covoNotice(nome: string, esito: EsitoCovo, servi: number, soldati: number): Notice {
  const morti = [servi ? `${n(servi)} ${servi === 1 ? 'servo' : 'servi'}` : '', soldati ? `${n(soldati)} ${soldati === 1 ? 'soldato' : 'soldati'}` : ''].filter(Boolean).join(' e ');
  const caduti = morti ? `Abbiamo perduto ${morti}.` : 'Non abbiamo perduto nessuno.';
  const [title, testo] = {
    vittoria: [`Espugnato il covo di ${nome}`, 'La banda è disfatta, i capi sono in catene e la gente del borgo torna ai campi: le acque si calmano.'],
    mezza: [`Dispersi i briganti di ${nome}`, 'La banda è fuggita nei boschi: per un anno non ruberà, ma il covo è ancora là.'],
    sconfitta: [`Respinti a ${nome}`, 'I briganti conoscevano ogni sentiero, e la milizia è tornata indietro.'],
  }[esito];
  return { title, body: scenaFigure({ art: esito === 'vittoria' ? 'esito-vittoria' : 'briganti', caption: title }, `${testo} ${caduti}`), html: true, musica: esito === 'sconfitta' ? 'scongiuro' : 'festa' };
}

/** Quante anime ha guadagnato o perso il borgo alla fine dell'anno scorso. */
const variazione = (v: number | undefined) => (v ? ` <span class="${v > 0 ? 'cresce' : 'cala'}">${v > 0 ? '+' : '−'}${n(Math.abs(v))}</span>` : '');

/** I borghi nei dispendimenti: chi chiede uomini per un anno, e chi è tornato (vuota senza l'opzione). */
export function uominiCard(g: Game): string {
  const p = g.player, q = g.state.q, bb = p.borghi ?? [], rr = g.state.scalars.borghi;
  if (!rr || !bb.length || p.contado) return '';
  const liberi = disoccupati(p), soldati = !!g.rules?.arruolati;
  const tornati = (g.state.scalars.uominiTornati ?? []).map(u => `<div class="build-owned">tornati <b>${n(u.n)}</b> uomini da ${bb[u.borgo].nome}${u.morti ? ` · <span class="warn">${n(u.morti)} morti di peste</span>` : ''}</div>`).join('');
  const righe = bb.map((b, i) => {
    const c = g.uominiPerBorgo(i);
    if (!c) return '';
    const via = c.chiesti - c.resta;
    const azione = c.resta <= 0 ? 'ha avuto tutti gli uomini che chiedeva'
      : `<div class="borgo-dai"><input type="number" name="uomini-${i}" min="0" max="${c.max}" step="1" value="${c.max}" inputmode="numeric" aria-label="uomini per ${b.nome}" ${c.max ? '' : 'disabled'}>
        <button data-act="uomini" data-i="${i}" ${c.max ? '' : 'disabled'}>Mandate</button>${c.no ? `<small>${c.no}</small>` : ''}</div>`;
    return `<tr><td><div class="borgo-nome">${stemmaBorgo(b.nome)}<span><b>${b.nome}</b><br><small>${n(rr[i].abitanti)} anime</small></span></div></td>
      <td><b>${n(c.resta || c.chiesti)}</b> uomini<br><small>${c.paga} scudi a testa${via && c.resta ? `<br>già partiti ${n(via)}` : ''}</small></td><td>${azione}</td></tr>`;
  }).join('');
  const chiuse = pesteCitta(p, q);
  const stato = chiuse ? '<span class="warn">porte chiuse per la peste: nessuno parte</span>'
    : righe ? `servi senza lavoro: <b>${n(liberi)}</b>${soldati ? ' · <b>si mandano prima di arruolare</b>' : ''}` : 'quest\'anno nessun borgo cerca uomini';
  const testo = chiuse || !righe ? ''
    : `Cercano braccia per un anno e pagano subito. Possono partire i servi senza lavoro. Tornano fra un anno; intanto non pagano gabelle e non lavorano nelle vostre botteghe.${soldati ? ' Si mandano prima di arruolare: ogni uomo che parte è un volontario in meno per il vostro esercito.' : ''}`;
  return `<div class="build-card uomini-card"><div class="build-body">
      <div class="build-head"><span class="build-title">Borghi vicini</span></div>
      ${tornati}<div class="build-owned">${stato}</div>${testo ? `<p class="build-effect">${testo}</p>` : ''}
      ${righe ? `<table class="ext-table borghi"><tbody>${righe}</tbody></table>` : ''}
      ${chiamaDaiBorghi(g)}
    </div></div>`;
}

/**
 * In fondo alla carta dei borghi, quando in città mancano braccia (servi liberi a zero o sotto): «Chiama dai borghi». Ogni borgo
 * in buoni rapporti manda uomini per un anno, in proporzione ai suoi abitanti, alla paga che darebbe per i vostri.
 */
function chiamaDaiBorghi(g: Game): string {
  const p = g.player, q = g.state.q, bb = p.borghi ?? [], rr = g.state.scalars.borghi ?? [];
  const mancano = serviMancanti(p), gia = uominiChiamati(p, q);
  if (mancano === null && !gia) return '';
  const righe = bb.map((b, i) => {
    const c = g.uominiDalBorgo(i);
    if (!c || !rr[i]) return '';
    const val = Math.min(c.resta, Math.max(mancano ?? 0, 5));
    const azione = c.resta <= 0 ? 'ha mandato tutti quelli che poteva'
      : `<div class="borgo-dai"><input type="number" name="chiama-${i}" min="1" max="${c.resta}" step="1" value="${val}" inputmode="numeric" aria-label="uomini da ${b.nome}">
        <button data-act="chiamaUomini" data-i="${i}">Chiamate</button></div>`;
    return `<tr><td><div class="borgo-nome">${stemmaBorgo(b.nome)}<span><b>${b.nome}</b><br><small>${n(rr[i].abitanti)} anime</small></span></div></td>
      <td>fino a <b>${n(c.resta)}</b> uomini<br><small>${c.paga} scudi a testa</small></td><td>${azione}</td></tr>`;
  }).join('');
  const testa = mancano ? `in città mancano <b>${n(mancano)}</b> braccia` : mancano === 0 ? 'in città non ci sono servi liberi' : `dai borghi sono venuti <b>${n(gia)}</b> uomini`;
  return `<h4 class="chiama-borghi">Chiama dai borghi</h4><div class="build-owned">${testa}</div>
    ${righe ? `<p class="build-effect">I borghi in buoni rapporti mandano uomini per un anno, in proporzione ai loro abitanti, e si pagano subito quanto i borghi pagano i vostri. Lavorano nei campi e nelle botteghe fino al raccolto dell'anno dopo, poi tornano a casa.</p><table class="ext-table borghi"><tbody>${righe}</tbody></table>` : '<p class="build-effect">Nessun borgo in buoni rapporti può mandarvi uomini quest\'anno.</p>'}`;
}

/** Che cosa dice il capomastro quando gli uomini partono. */
export const uominiReaction = (nome: string, k: number, scudi: number) => `${k === 1 ? 'Un uomo parte' : `${n(k)} uomini partono`} per ${nome}: torneranno fra un anno, e il borgo ha già pagato ${n(scudi)} scudi.`;

// ---------------------------------------------------------------- le città vicine, da duca (src/domain/vicine.ts)

/** Il nome della carta e del pannello: i borghi, il ducato o il granducato, secondo le città del cerchio. */
export function titoloCerchio(g: Game): string {
  const k = g.player.vicine?.length ?? 0;
  return k >= 3 ? 'Il granducato' : k ? 'Il ducato' : 'I borghi vicini';
}

const VOCAZIONE: Record<VocazioneCitta, string> = { guerriera: 'guerriera', mercantile: 'mercantile', mista: 'mista' };
const ANIMO_CITTA: Record<AnimoCitta, string> = { ostile: '<span class="covo">ostile</span>', fredda: 'fredda', amica: 'amica', alleata: '<b>alleata</b>' };

/** Sulla carta del ducato: le città che quest'anno comprano o vendono grano. */
function cittaCard(g: Game): string {
  const p = g.player, mm = g.state.scalars.vicine ?? [];
  if (!mm.length) return '';
  const nomi = (f: (j: number) => boolean) => mm.flatMap((_, j) => (f(j) ? [datiVicina(p, j).nome] : [])).join(', ').replace(/, ([^,]*)$/, ' e $1');
  const aperta = (j: number) => !chiusaVicina(p, j, g.state.q);
  const comprano = nomi(j => aperta(j) && mm[j].compra > 0 && mm[j].annata === 'carestia');
  const vendono = nomi(j => aperta(j) && mm[j].vende > 0);
  return [comprano ? `<br>${comprano} ha fame e compra grano` : '', vendono ? `<br>${vendono} vende grano` : ''].join('');
}

/** Che cosa farebbe la città se vi assediano. */
function aiutoCitta(g: Game, j: number): string {
  const p = g.player, v = p.vicine![j], d = datiVicina(p, j), animo = animoVicina(v);
  if (animo !== 'amica' && animo !== 'alleata') return 'non vi aiuta in guerra';
  const uomini = soccorsoVicine(p, cityExtra(g.state, g.state.current).torri ?? 0).find(x => x.citta === j);
  if (uomini) return `se vi assediano manda <b>${n(uomini.n)}</b> soldati: ${uomini.avvisati ? `coi fuochi delle torri partono subito, ${uomini.km ? `e al via sono a ${n(uomini.km)} km` : 'e al via sono già qui'}` : `col messaggero arrivano in ${Math.ceil(uomini.ore)} ore`}`;
  const perche = d.vocazione === 'mercantile' ? '' : ' (è troppo lontana: i suoi uomini arriverebbero dopo il tramonto)';
  return `se vi assediano manda <b>${n(Math.round(v.gente * VICINE.aiuto.scudi[animo]))}</b> scudi${perche}`;
}

/** Le notizie delle città: l'investitura e gli scudi mandati dopo una battaglia. */
function notizieCitta(g: Game): string {
  const p = g.player, q = g.state.q, vv = p.vicine ?? [];
  const nuove = p.vicineDal === q - 1 ? vv.slice(vv.length >= 3 ? 1 : 0).map((_, k) => datiVicina(p, (vv.length >= 3 ? 1 : 0) + k).nome) : [];
  const elenco = nuove.join(', ').replace(/, ([^,]*)$/, ' e $1');
  const titolo = vv.length >= 3 ? 'Siete granduca!' : 'Siete duca!';
  const righe = [
    nuove.length ? `<b>${titolo}</b> ${elenco} ${nuove.length === 1 ? 'vi manda' : 'vi mandano'} un'ambasceria: da quest'anno ${nuove.length === 1 ? 'è' : 'sono'} nel vostro cerchio. Le città non sono vostre: commerciano con voi, e se vi sono amiche vi aiutano quando vi assediano.` : '',
    ...vv.flatMap((v, j) => (v.aiutoScudi === q && v.scudiMandati ? [`${datiVicina(p, j).nome} ha saputo dell'assedio e vi ha mandato <b>${n(v.scudiMandati)}</b> scudi.`] : [])),
    ...notiziePotere(g),
  ].filter(Boolean);
  return righe.length ? `<div class="dispatches">${righe.map(r => `<p>${r}</p>`).join('')}</div>` : '';
}

/** Quello che è successo con le città l'anno scorso (Player.potereVicine): tributi, sacchi, ribellioni, patti rotti. */
function notiziePotere(g: Game): string[] {
  const p = g.player, x = p.potereVicine;
  if (!x || x.q !== g.state.q - 1) return [];
  const nome = (j: number) => datiVicina(p, j).nome;
  return [
    ...x.risposte.map(r => r.tipo === 'tributo' && r.sacco
      ? `Non avete pagato il tributo: gli uomini di ${nome(r.citta)} hanno saccheggiato ${r.sacco.borgo >= 0 ? p.borghi?.[r.sacco.borgo]?.nome ?? 'un borgo' : 'il contado'}, portando via <b>${n(r.sacco.grano)}</b> misure di grano${r.sacco.gente ? ` e ${n(r.sacco.gente)} anime` : ''}.${r.sacco.preso ? ` <b>Il borgo ora è di ${nome(r.citta)}</b>, e il suo vassallaggio va a lei: per riaverlo dovete sottometterla.` : ' Se rifiutate ancora, il borgo se lo prende.'}`
      : `Non avete risposto a ${nome(r.citta)}, che vi chiedeva aiuto: se n'è ricordata${r.ribelle ? ', e non vi è più sottomessa' : ''}.`),
    ...x.tributi.map(t => t.protezione ? `${nome(t.citta)}, che ha il patto con voi, vi ha pagato <b>${n(t.scudi)}</b> scudi: vi vuole come protettore, per la vostra fama d'armi.` : `${nome(t.citta)}, che vi è sottomessa, vi ha pagato il tributo: <b>${n(t.scudi)}</b> scudi.`),
    ...x.ribelli.map(j => `<b>${nome(j)} si è ribellata</b>: non vi è più sottomessa e non vi paga più il tributo.`),
    ...x.pattiRotti.map(j => `${nome(j)} vi è diventata fredda, e il patto è rotto.`),
    ...(x.guerre ?? []).map(w => {
      const vinta = w.vince === 'att' ? w.dif : w.att, vincitrice = w.vince === 'att' ? w.att : w.dif;
      return `<b>La guerra fra ${nome(w.att)} e ${nome(w.dif)} è finita: ha vinto ${nome(vincitrice)}</b>, e ${nome(vinta)} ha perso gente.${w.bottino ? ` Della preda vi tocca <b>${n(w.bottino)}</b> scudi.` : w.con === vincitrice ? ' Avete scelto la parte giusta.' : w.con === vinta ? ' Avete aiutato chi ha perso.' : ''}`;
    }),
  ];
}

/** La ragione di guerra con una città, a parole. */
export const CASUS: Record<CasusBelli, string> = {
  offesa: 'vi ha saccheggiato un borgo',
  alleato: 'ha assalito la città che avete difeso',
  ribellione: 'vi era sottomessa e si è ribellata',
  strada: 'vi ha chiuso i mercati perché state con la sua rivale',
};

/** Su dieci volte, quante. */
const suDieci = (x: number) => `${Math.max(0, Math.min(10, Math.round(x * 10)))} volte su 10`;

/** Che cosa chiede la città j quest'anno, coi pulsanti per rispondere; il patto e la sottomissione. */
function potereCitta(g: Game, j: number): string {
  const p = g.player, v = p.vicine![j], d = datiVicina(p, j), r = v.richiesta, q = g.state.q, forza = g.forzaSignore();
  const righe: string[] = [];
  if (r?.q === q) {
    const gg = p.guerraVicine?.q === q ? p.guerraVicine : undefined, rivale = r.controCitta !== undefined ? datiVicina(p, r.controCitta).nome : '';
    const chiede = r.tipo === 'uomini' ? `${n(r.qty)} soldati` : `${n(r.qty)} misure di grano`;
    const testo = r.tipo === 'tributo'
      ? `<b>${d.nome} vi chiede un tributo di ${n(r.qty)} scudi</b>: ha ${n(potenzaVicina(p, j))} di forza contro la vostra ${n(forza)}, che con la vostra fama d'armi le pare ${n(forzaVista(p, forza))}, e vi crede deboli.
        Se rifiutate, i suoi ${n(uominiVicina(p, j))} uomini marciano su un borgo: potete difendervi (vi riesce circa ${suDieci(chanceDifesa(p, j, forza))}) e, se vincete, per ${GUERRA.tregua} anni non vi chiede più niente; o lasciarlo saccheggiare${(v.rifiuti ?? 0) >= 1 ? ', e questa volta se lo prende' : ''}.`
      : gg && r.controCitta !== undefined
        ? (j === gg.att
          ? `<b>${d.nome} muove guerra a ${rivale} e vi chiede ${chiede}</b>: se vince e l'avete aiutata, vi tocca parte della preda. ${rivale} vi chiuderà i mercati e vi sarà nemica.`
          : `<b>${d.nome} è assalita da ${rivale} e vi chiede ${chiede}</b>: se la difendete vi sarà grata, ${rivale} vi chiuderà i mercati, e avrete una ragione per farle guerra.${v.patto !== undefined ? ' <b>Avete un patto: se non la aiutate, il patto si rompe.</b>' : ''}`)
        + `${r.tipo === 'uomini' ? ` Ne morirà circa uno su ${Math.round(1 / POTERE.aiuto.caduti)}.` : ''} Si può aiutare una sola delle due.`
      : `<b>${d.nome} è in guerra con ${r.contro ?? 'i suoi nemici'} e vi chiede ${chiede}</b>${r.tipo === 'uomini' ? ` (ne morirà circa uno su ${Math.round(1 / POTERE.aiuto.caduti)})` : ''}. Se accettate vi sarà grata; se no se ne ricorderà.`;
    const bottoni = r.tipo === 'tributo'
      ? `<button data-act="cittaRispondi" data-i="${j}" data-si="1">Pagate</button> <button data-act="cittaDifendi" data-i="${j}">Rifiutate e difendetevi</button> <button data-act="cittaRispondi" data-i="${j}" data-si="0" class="ghost">Rifiutate e lasciate fare</button>`
      : `<button data-act="cittaRispondi" data-i="${j}" data-si="1">Mandate</button> <button data-act="cittaRispondi" data-i="${j}" data-si="0" class="ghost">Rifiutate</button>`;
    righe.push(`<p>${testo} ${bottoni}</p>`);
  }
  const cb = casusDi(v, q);
  if (cb) righe.push(`<p><b>Avete una ragione di guerra</b>: ${CASUS[cb.tipo]} (vale fino al ${900 + cb.fino}).</p>`);
  const presi = (p.borghi ?? []).filter(b => b.presoDa === j).map(b => b.nome);
  if (presi.length) righe.push(`<p>${d.nome} vi ha preso ${presi.join(' e ')}: il vassallaggio va a lei finché non la sottomettete.</p>`);
  if (v.sottomessa !== undefined) righe.push(`<p>Vi è sottomessa dal ${900 + v.sottomessa}: vi paga ${n(tributoSottomessa(p, j))} scudi l'anno e vi manda l'aiuto, ma non vi è mai più che fredda, e può ribellarsi.</p>`);
  if (v.patto !== undefined) righe.push(`<p>Avete un patto dal ${900 + v.patto}: vi aiuta come un'alleata, e si commercia senza le perdite del viaggio.</p>`);
  const azioni: string[] = [];
  if (v.patto === undefined && v.sottomessa === undefined) {
    const no = perchéNoPatto(p, j);
    azioni.push(`<button data-act="cittaPatto" data-i="${j}" ${no ? `disabled title="${no}"` : ''}>Proponete un patto: ${n(costoPatto(p, j))} scudi</button>${no ? ` <small>${no}</small>` : ''}`);
  }
  if (v.sottomessa === undefined && v.patto === undefined && !perchéNonSottomessa(p, j, forza)) azioni.push(`<button data-act="cittaSottometti" data-i="${j}">Minacciatela: si sottomette</button> <small>avete più del triplo della sua forza</small>`);
  else if (v.sottomessa === undefined && v.patto === undefined) {
    const attacco = g.attaccoSignore(), no = perchéNoGuerra(p, j, q, attacco);
    const altre = (p.vicine ?? []).map((_, k) => k).filter(k => k !== j).map(k => datiVicina(p, k).nome);
    const sotto = no || `vi riesce circa ${suDieci(chanceGuerra(p, j, attacco))}${cb ? '' : altre.length ? `; senza una ragione vi alienerà ${altre.join(' e ')}, e i borghi` : '; senza una ragione i borghi vi saranno meno grati'}`;
    azioni.push(`<button data-act="cittaGuerra" data-i="${j}" ${no ? 'disabled' : ''}>Muovetele guerra</button> <small>${sotto}</small>`);
  }
  if (azioni.length) righe.push(`<p class="citta-azioni">${azioni.join(' ')}</p>`);
  return righe.length ? `<tr class="citta-potere"><td colspan="5">${righe.join('')}</td></tr>` : '';
}

/** Le città vicine nel pannello: come stanno, il grano che comprano e vendono, i doni. */
function cittaVicine(g: Game): string {
  const p = g.player, q = g.state.q, mm = g.state.scalars.vicine ?? [];
  if (!mm.length) return '';
  const righe = mm.map((m, j) => {
    const v = p.vicine![j], d = datiVicina(p, j), no = chiusaVicina(p, j, q);
    const testa = `<td><b>${d.nome}</b><br><small>${VOCAZIONE[d.vocazione]}, a ${d.km} km</small><br><small>${n(v.gente)} anime${variazione(v.variazione)} · ${n(forzaVicina(p, j))} soldati</small><br><small>forza ${n(potenzaVicina(p, j))} (la vostra ${n(g.forzaSignore())}${forzaVista(p, g.forzaSignore()) !== Math.round(g.forzaSignore()) ? `; con la vostra fama le pare ${n(forzaVista(p, g.forzaSignore()))}` : ''})</small></td>
      <td>${m.annata === 'carestia' ? '<b class="fame">ha fame</b>' : ANNATA_LABEL[m.annata]}<br><small>${ANIMO_CITTA[animoVicina(v)]} (${Math.round(v.animo)})${v.sottomessa !== undefined ? ', sottomessa' : v.patto !== undefined ? ', col patto' : ''}</small><br><small>${aiutoCitta(g, j)}</small></td>`;
    if (no) return `<tr>${testa}<td colspan="3">${no}</td></tr>${potereCitta(g, j)}`;
    const vendi = Math.min(m.compra, Math.floor(p.grano)), compra = compraMaxCitta(p, j, m, q), dono = donoMax(p, j, m);
    const cella = (nome: string, max: number, act: string, testo: string, sotto: string) => `<td><div class="borgo-dai"><input type="number" name="${nome}-${j}" min="0" max="${max}" step="1" value="${max}" inputmode="numeric" aria-label="${testo} ${d.nome}" ${max ? '' : 'disabled'}>
        <button data-act="${act}" data-i="${j}" ${max ? '' : 'disabled'}>${testo}</button></div><small>${sotto}</small></td>`;
    return `<tr${m.annata === 'carestia' ? ' class="fame"' : ''}>${testa}
      ${cella('citta-vendi', vendi, 'cittaVendi', `Vendete a ${m.prezzoCompra}`, m.compra ? `compra ancora ${n(m.compra)} misure` : 'non compra più grano')}
      ${cella('citta-compra', compra, 'cittaCompra', `Comprate a ${m.prezzoVende}`, m.vende ? `vende ancora ${n(m.vende)} misure` : 'non ha grano da vendere')}
      ${cella('citta-dona', dono, 'cittaDona', 'Donate', dono ? `${n(Math.ceil(scudiPerPunto(p, j)))} scudi per un punto` : m.puntiDono ? 'per quest\'anno basta così' : 'tesoro vuoto')}</tr>${potereCitta(g, j)}`;
  }).join('');
  const t = (j: number) => n(trafficiVicina(p, j));
  return `<h4>Le città del cerchio</h4>
    ${famaRiga(g)}
    <table class="ext-table borghi citta-vicine"><thead><tr><th>Città</th><th>Come sta</th><th>Vendere grano (nel granaio ${n(p.grano)})</th><th>Comprare grano</th><th>Doni ai notabili</th></tr></thead><tbody>${righe}</tbody></table>
    ${regole(`<p>Ogni città scambia ogni anno grano quanto i suoi traffici (${mm.map((_, j) => `${datiVicina(p, j).nome} ${t(j)} misure`).join(', ')}): ne compra di più quando ha fame, ne vende quando il raccolto è buono.
      La mercantile paga il vostro grano il ${Math.round(VICINE.premio.mercantile * 100)}% in più, la mista il ${Math.round(VICINE.premio.mista * 100)}%, ma il viaggio costa il ${Math.round(VICINE.viaggio * 20 * 100)}% ogni 20 km. I sei beni non li compra: vanno alla fiera.
      Commerciare con una città la fa amica, e di più se le vendete grano quando ha fame; anche i doni aiutano, ma non più di ${VICINE.animo.donoMax} punti l'anno. Col tempo l'animo torna verso il mezzo.
      Con una città ostile non si commercia.</p>
      <p>Se vi assediano, le città amiche mandano soldati (la guerriera, la mista la metà), che vengono a piedi, ${VICINE.aiuto.marcia} km all'ora, e devono arrivare prima del tramonto.
      Con le torri di guardia i fuochi le avvisano quando il nemico si vede arrivare, e i loro uomini sono già per strada; senza, parte quando arriva da loro il messaggero.
      La mercantile, e chi è troppo lontano o non arriva in tempo, a battaglia finita manda scudi.</p>
      <p>Una città che non vi è amica e ha più di ${POTERE.debole} volte la vostra forza (servi armati e soldati, per le mura) può chiedervi un tributo: la guerriera spesso, la mercantile di rado, e mai nei primi ${POTERE.tregua} anni.
      Se rifiutate, o non rispondete entro la fine dell'anno, saccheggia un borgo (al più ${Math.round(POTERE.sacco.grano * 100)} misure su cento del vostro grano); la seconda volta se lo prende, col suo vassallaggio.</p>
      <p>Con più di ${POTERE.minaccia} volte la sua forza, una città si sottomette alla minaccia: vi paga un tributo ogni anno, vi manda l'aiuto e vi rende i borghi presi, ma non vi è mai più che fredda, e può ribellarsi, tanto più se la vostra forza cala.
      Con un'amica (animo almeno ${POTERE.patto.animo}) si può fare un patto: vi aiuta come un'alleata e si commercia senza le perdite del viaggio; se vi diventa fredda il patto si rompe.
      Chi vi aiuta, ogni tanto, è in guerra e vi chiede uomini o grano: accettare la fa amica, rifiutare la raffredda (e la sottomessa si ribella).</p>
      <p><b>La guerra.</b> Rifiutato il tributo potete difendervi: se vincete, per ${GUERRA.tregua} anni la città non vi chiede più niente; se perdete saccheggia il borgo come se l'aveste lasciata fare.
      Con una volta e mezza la sua forza in campo (servi armati e soldati, senza le mura) potete muovere guerra a una città che non vi è sottomessa e non ha il patto: se vincete vi si sottomette, vi rende i borghi e paga la preda; se perdete le pagate un tributo di guerra.
      La guerra è giusta se avete una ragione, che vale ${GUERRA.casus} anni: vi ha saccheggiato un borgo, ha assalito la città che avete difeso, vi era sottomessa e si è ribellata, o vi ha chiuso i mercati perché state con la sua rivale.
      Senza una ragione le altre città vi temono (perdono ${GUERRA.ingiusta.animo} punti d'animo), la mercantile vi chiude i mercati per un anno e i borghi vi sono meno grati.</p>
      <p><b>Ogni città rende a modo suo.</b> La mercantile rende da amica: sottomessa, i mercanti se ne vanno (i traffici calano a ${Math.round(GUERRA.sottomessa.mercantile.traffici * 100)} su cento) e paga metà tributo. La guerriera rende da sottomessa o da alleata: vi manda uomini, e paga di più.
      Da granduca, la guerriera può muovere guerra alla mercantile: vi chiedono aiuto tutte e due, e chi aiutate l'una l'altra vi chiude i mercati.</p>
      <p><b>La fama d'armi.</b> Va da 0 a 100, parte da ${FAMA.inizio} (media) e ogni anno torna un po' verso il mezzo.
      Sale con le battaglie vinte (+${FAMA.passi.vinta}), gli assalti respinti (+${FAMA.passi.assedioRetto}), l'aiuto mandato a chi ve lo chiede (+${FAMA.passi.aiutoDato}), i covi spazzati (+${FAMA.passi.covo}).
      Scende con le battaglie perse (${FAMA.passi.persa}), le fazioni pagate (${FAMA.passi.fazionePagata}, ${FAMA.passi.fazionePagataAncora} se le avete pagate anche l'anno prima), i tributi pagati alle città (${FAMA.passi.tributoPagato}), i borghi lasciati al sacco (${FAMA.passi.saccoLasciato}), l'aiuto negato (${FAMA.passi.aiutoNegato}) e, dove ci sono i soldati, ogni anno da conte in su senza un soldato (${FAMA.passi.imbelle}).
      Le città vedono la vostra forza per la vostra fama: da metà, con fama zero, a una volta e mezza, con fama cento; da quella forza vista dipendono il tributo e la sottomissione (la battaglia invece si combatte con la forza vera).
      La guerriera vi si avvicina ogni anno se avete fama alta e si allontana se è bassa (la mista la metà), e non fa il patto sotto ${FAMA.guerriera.patto}. La mercantile col patto vi paga come suo protettore da ${FAMA.mercantile.protettore} in su, e sotto ${FAMA.mercantile.scudi} non vi manda scudi in guerra.</p>`, 'Regole delle città')}`;
}

/** La fama d'armi in testa alle città: quanta, e perché è cambiata quest'anno o l'anno scorso. */
function famaRiga(g: Game): string {
  const p = g.player, f = famaOf(p), a = p.famaAnno;
  const voci = a && a.q >= g.state.q - 1 ? a.voci.map(v => `${v.d > 0 ? '+' : ''}${Math.round(v.d)} ${NOME_MOTIVO[v.perche]}${v.con ? ` (${v.con})` : ''}`) : [];
  return `<p class="fama-armi">La vostra fama d'armi è <b>${parolaFama(f)}</b> (${Math.round(f)} su 100)${voci.length ? `: ${a!.q === g.state.q ? "quest'anno" : "l'anno scorso"} ${voci.join(', ')}` : ''}.</p>`;
}

/** Il pannello dei borghi. */
export function renderBorghi(g: Game, say: string): string {
  if (g.player.contado) return renderContado(g, say);
  const p = g.player, sc = g.state.scalars, rr = sc.borghi ?? [], bb = p.borghi ?? [];
  const mille = (s: SceltaBorgo) => n(genteDalBorgo(p, 1000, s));
  const chiuse = pesteCitta(p, g.state.q);
  const righe = bb.map((b, i) => {
    const r = rr[i];
    if (!r) return '';
    const chi = animoBorgo(b, r.abitanti), animo = ANIMO[chi];
    const fame = statoBorgo(r) === 'fame', malato = borgoMalato(p, i, g.state.q);
    const eccedenza = r.eccedenza ? `<br><span class="eccedenza">eccedenza: ${n(r.eccedenza)}</span>` : '';
    const testa = `<td><div class="borgo-nome${b.covo === undefined ? '' : ' covo'}">${stemmaBorgo(b.nome)}<span><b>${b.nome}</b>${eccedenza}<br><small>${n(r.abitanti)} anime${variazione(b.variazione)}</small></span></div></td>
      <td>${malato ? '<b class="fame">c\'è la peste</b>' : fame ? '<b class="fame">muore di fame</b>' : ANNATA_LABEL[r.annata]}<br><small>${chi === 'freddo' && r.aiuto ? 'vi ha mandato aiuto' : animo}</small>${mercanti(g, chi)}</td>`;
    const deve = b.prestito ? `<br><small>vi deve ${n(b.prestito.qty)}</small>` : '';
    const resta = Math.max(0, r.misure - r.dato), max = Math.min(resta, Math.floor(p.grano));
    if (r.eccedenza !== undefined) {
      const amico = buoniRapporti(b, r), quanto = compraMax(p, b, r);
      const perche = !r.eccedenza ? 'ha venduto tutto' : !amico ? 'vende solo a chi è in buoni rapporti' : quanto ? '' : 'tesoro e credito insufficienti';
      return `<tr>${testa}<td>non chiede grano${deve}</td>
      <td><div class="borgo-dai"><button data-act="borgoCompra" data-i="${i}" title="${r.prezzo} scudi ogni mille misure" ${perche ? 'disabled' : ''}>Compra a ${r.prezzo}</button>${perche ? `<small>${perche}</small>` : ''}</div></td></tr>`;
    }
    if (resta <= 0) return `<tr${malato ? ' class="fame"' : ''}>${testa}<td>${r.misure ? `avuto ${n(r.dato)}` : malato || chiuse ? 'porte chiuse' : 'non chiede grano'}${deve}</td><td></td></tr>`;
    return `<tr${fame ? ' class="fame"' : ''}>${testa}<td><b>${n(resta)}</b>${r.dato ? `<br><small>già date ${n(r.dato)}</small>` : ''}${deve}</td>
      <td><div class="borgo-dai"><input type="number" name="borgo-${i}" min="0" max="${max}" step="1" value="${max}" inputmode="numeric" aria-label="misure per ${b.nome}" ${max ? '' : 'disabled'}>
        <button data-act="borgo" data-i="${i}" data-scelta="vendi" title="${r.prezzo} scudi ogni mille misure" ${max ? '' : 'disabled'}>Vendete a ${r.prezzo}</button>
        <button data-act="borgo" data-i="${i}" data-scelta="dona" ${max ? '' : 'disabled'}>Donate</button>
        <button data-act="borgo" data-i="${i}" data-scelta="presta" ${max && !b.prestito ? '' : 'disabled'}>Prestate</button></div></td></tr>`;
  }).join('');
  const carta = cartaBorghi(p.feudo, bb.flatMap((b, i) => (rr[i] ? [{ nome: b.nome, stato: borgoMalato(p, i, g.state.q) ? 'fame' as const : statoBorgo(rr[i]), covo: b.covo !== undefined }] : [])));
  const diviso = p.contadoDiviso === g.state.q - 1 ? `<div class="dispatches"><p><b>Siete conte!</b> Il contado non è più affare di ${ANSELMO}: ${bb.map(b => b.nome).join(', ').replace(/, ([^,]*)$/, ' e $1')} vi mandano i loro messi, e ognuno va trattato per sé. Da quest'anno vi chiedono uomini, vi mandano reclute, vi soccorrono quando vi assediano e vi pagano il vassallaggio.</p></div>` : '';
  return `${carta}${diviso}${notizieCitta(g)}${inizio(g)}${say ? `<p class="say">${say}</p>` : ''}
    ${cittaVicine(g)}${g.state.scalars.vicine?.length ? '<h4>I borghi</h4>' : ''}
    <p class="hint borghi-prezzi">Prezzi ogni mille misure. In città il grano si compra a ${sc.prezzo} e si vende a ${sc.prezzoVendita ?? sc.prezzo}: nei borghi costa al più il ${Math.round(BORGHI.scarto * 100)}% in più o in meno.</p>
    <table class="ext-table borghi"><thead><tr><th>Borgo</th><th>Come sta</th><th>Misure</th><th>Grano (nel granaio ${n(p.grano)})</th></tr></thead><tbody>${righe}</tbody></table>${covi(g)}
    ${regole(`<p>Ogni mille misure vengono a servirvi ${mille('vendi')} servi vendendo, ${mille('dona')} donando (e tanta gratitudine), ${mille('presta')} prestando
      (e poi torna il ${Math.round(BORGHI.interesse * 100)}% in più); ma un borgo non manda più di ${Math.round(BORGHI.genteMax.dona * 100)} anime su cento l'anno, e meno se vendete o prestate.${BORGHI.macina ? ' È grano che paga la macina.' : ''} Chi vi è riconoscente vi sfama nelle carestie${usaEspansione(g.state, VIE_ID) ? ' e i suoi mercanti pagano di più' : ''}; chi muore di fame e per ${BORGHI.rifiuti} volte
      in ${BORGHI.finestra} anni non ha niente diventa un covo di briganti. Nelle annate medie e abbondanti un borgo ha grano in più, e lo vende a chi gli è amico.
      Un borgo cresce nelle annate abbondanti, poco in quelle medie, e perde gente con la peste e con la fame: chi lo sfama lo fa crescere. Da conte in su i borghi vi pagano il vassallaggio.</p>`)}
    <div class="borghi-piede"><button data-act="tradeBack" class="ghost">Torna indietro</button></div>`;
}

/** L'anteprima dell'acquisto, aggiornata mentre si sposta il cursore. */
export function anteprimaCompra(g: Game, i: number, qty: number): string {
  const p = g.player, sc = g.state.scalars, costo = (qty * sc.borghi![i].prezzo) / 1000;
  const grano = p.grano + qty, marcisce = sc.capienza === undefined ? 0 : grano - mancante(sc).popolo - sc.capienza;
  return `Costo <b>${n(Math.ceil(costo))}</b> scudi · tesoro <b>${n(p.scudi - costo)}</b> · granaio <b>${n(grano)}</b>${marcisce > 0 ? ` · <span class="warn">a fine anno marciranno <b>${n(marcisce)}</b> misure (capienza ${n(sc.capienza!)})</span>` : ''}`;
}

/** Misure che si possono comprare dal borgo i, con il tesoro e il credito di adesso. */
export function massimoCompra(g: Game, i: number): number {
  const b = g.player.borghi?.[i], r = g.state.scalars.borghi?.[i];
  return b && r ? compraMax(g.player, b, r) : 0;
}

/** La finestra che chiede quanto grano comprare dall'eccedenza di un borgo. */
export function renderCompraBorgo(g: Game, x: { i: number; qty: number }): string {
  const b = g.player.borghi?.[x.i], r = g.state.scalars.borghi?.[x.i];
  if (!b || !r) return '';
  const max = massimoCompra(g, x.i), qty = Math.min(x.qty, max);
  return scroll(`Comprate grano a ${b.nome}`, `<p>${b.nome} ha <b>${n(r.eccedenza ?? 0)}</b> misure in più, e ve le vende a <b>${r.prezzo}</b> scudi ogni mille (in città ${g.state.scalars.prezzo}). Quante ne comprate?</p>
    <div class="qty-row">
      <input type="range" name="compra-borgo-range" min="0" max="${max}" step="1" value="${qty}" aria-label="quantità">
      <input type="number" name="compra-borgo" min="0" max="${max}" step="1" value="${qty}" inputmode="numeric" aria-label="quantità esatta">
    </div>
    <p class="preview" id="compra-borgo-preview">${anteprimaCompra(g, x.i, qty)}</p>`,
  '<button data-act="borgoCompraNo">Annulla</button><button data-act="borgoCompraSi" class="primary">Compra</button>', 'notice-compra', true);
}

/** Chiuso il mercato: i borghi che quest'anno sono diventati covi di briganti. */
export function coviNuovi(g: Game): string {
  return (g.player.borghi ?? []).filter(b => b.covo === g.state.q).map(b => `<p class="warn">${b.nome}, abbandonato alla fame, è diventato un covo di briganti.</p>`).join('');
}

/** Che cosa dice il consigliere dopo aver dato grano a un borgo. */
export function borgoReaction(nome: string, scelta: SceltaBorgo | 'compra', qty: number, scudi: number, gente: number, redento = false): string {
  const g = `${gente ? `, e ${n(gente)} dei loro vengono a servirvi` : ''}${redento ? '. I briganti depongono le armi: il borgo torna onesto' : ''}`;
  if (scelta === 'compra') return `I carri di ${nome} portano ${n(qty)} misure nei vostri granai, per ${n(scudi)} scudi.`;
  if (scelta === 'vendi') return `${nome} ha pagato ${n(scudi)} scudi per ${n(qty)} misure${g}.`;
  if (scelta === 'dona') return `${nome} benedice il vostro nome per ${n(qty)} misure${g}.`;
  return `${nome} vi renderà ${n(Math.round(qty * (1 + BORGHI.interesse)))} misure, quando il raccolto glielo permetterà${g}.`;
}

/** Che cosa dice il consigliere aprendo il pannello. */
export function borghiQuestion(g: Game): string {
  const { chiedono: k, fame } = richieste(g);
  if (g.player.contado) return contadoQuestion(g, k, fame);
  if (pesteCitta(g.player, g.state.q)) return 'C\'è la peste in città: finché le porte sono chiuse, dai borghi non entra e non esce nessuno.';
  if (!k && pesteOra(g.player, g.state.q)) return `C'è la peste ${dovePeste(g)}: finché dura, con quel borgo non si tratta. Poi chiederà più grano.`;
  const v = venditori(g), vende = v ? `${v === 1 ? 'Un borgo amico ha' : `${v} borghi amici hanno`} grano in più, e ve lo vende${v === 1 ? '' : 'ranno'} volentieri.` : '';
  if (!k) return `Quest'anno i borghi hanno di che mangiare: nessuno vi chiede grano.${vende ? ` ${vende}` : ''}`;
  // la peste può passare a un altro borgo: se l'anno prossimo tocca a uno che ha avuto il nostro grano, i carri la portano in città
  const x = pesteOra(g.player, g.state.q), q = g.state.q;
  const attenti = x && !x.casa && x.dal !== undefined && !x.grano && BORGHI.peste.citta[q + 2 - x.dal] ? ` Attenti, però: c'è la peste ${dovePeste(g)}, e se l'anno prossimo passa a un borgo a cui abbiamo mandato grano, i carri la riporteranno in città.` : '';
  return `${k === 1 ? 'Un borgo vi manda' : `${k} borghi vi mandano`} i loro messi a chiedere grano${fame ? `, e ${fame === 1 ? 'uno muore' : `${fame} muoiono`} di fame` : ''}. Che cosa rispondiamo?${vende ? ` ${vende}` : ''}${attenti}`;
}

// ---------------------------------------------------------------- il contado del messere (src/domain/contado.ts)

const pct = (x: number) => Math.round(x * 100);

/** Chi si occupa del contado da messere. */
export const ANSELMO = 'Frate Anselmo';

/** Gli stili di Frate Anselmo, a parole. */
export const STILE_CONTADO: Record<StileContado, { nome: string; testo: string }> = {
  prudente: { nome: 'Prudente', testo: `Tiene il grano in città: ai borghi vende solo quello che avanza oltre un anno di scorta, e compra il loro grano in più solo se costa meno che al mercato.` },
  mercante: { nome: 'Mercante', testo: `Fa affari, e tiene solo un quarto d'anno di scorta: vende a chi paga almeno quanto il mercato della città, compra al mercato per rivendere quando un borgo paga di più, e fa scorta del grano dei borghi quando costa poco. Spende al più ${pct(CONTADO.tesoro.mercante)} scudi su cento del tesoro.` },
  largo: { nome: 'Largo', testo: `Sfama il contado: tiene mezzo anno di scorta e dona il grano a chi muore di fame, comprandolo al mercato se serve, e vende agli altri quello che avanza. Rende meno, ma i borghi vi saranno grati, e da conte ve lo ricorderanno. Spende al più ${pct(CONTADO.tesoro.largo)} scudi su cento del tesoro.` },
};

/** Il contado in breve: anime, chi chiede grano, chi muore di fame. */
function sommaContado(g: Game): { anime: number; chiedono: number; fame: number } {
  const rr = g.state.scalars.borghi ?? [], { chiedono, fame } = richieste(g);
  return { anime: rr.reduce((a, r) => a + r.abitanti, 0), chiedono, fame };
}

/** La carta del contado nella Delibera, da messere. */
function contadoCard(g: Game): string {
  const p = g.player, { chiedono, fame } = sommaContado(g), peste = dovePeste(g);
  const covi = (p.borghi ?? []).filter(b => b.covo !== undefined).length;
  const rubato = (g.state.scalars.borghiInizio?.furti ?? []).reduce((a, x) => a + x.qty, 0);
  const stato = peste ? `<span class="warn">peste ${peste}${pesteCitta(p, g.state.q) ? ': porte chiuse' : ''}</span>` : fame ? '<span class="warn">c\'è chi muore di fame</span>' : chiedono ? 'il contado chiede grano' : 'il contado ha di che mangiare';
  const briganti = covi ? `<br><span class="warn">${covi === 1 ? 'un covo' : `${covi} covi`} di briganti${rubato ? `: rubate ${n(rubato)} misure` : ''}</span>` : '';
  return `<button class="action-card larga${fame ? ' urgent' : ''}" data-act="tradeMode" data-mode="borghi">${borghiArt}<span class="card-title">Il contado</span><span class="card-sub">${stato}<br>se ne occupa ${ANSELMO}: <b>${STILE_CONTADO[p.contado!].nome.toLowerCase()}</b>${briganti}</span></button>`;
}

/** Che cosa dice Frate Anselmo aprendo il contado. */
function contadoQuestion(g: Game, chiedono: number, fame: number): string {
  if (pesteCitta(g.player, g.state.q)) return 'C\'è la peste in città: finché le porte sono chiuse, col contado non si tratta.';
  const ora = chiedono ? `Il contado chiede grano${fame ? ', e c\'è chi muore di fame' : ''}.` : 'Quest\'anno il contado ha di che mangiare.';
  return `${ora} Ci penso io quando chiudete la Delibera, col grano che vi resta: ditemi soltanto come.`;
}

/** Che cosa farà Frate Anselmo col contado chiudendo la Delibera, stando così le cose (Game.previsioneContado). */
function previsione(g: Game): string {
  const x = g.previsioneContado();
  if (!x) return '';
  const a = x.anno, cose = [
    a.comprato ? `comprerò <b>${n(a.comprato)}</b> misure dal grano in più dei borghi, per ${n(a.spesi)} scudi` : '',
    a.mercato ? `comprerò <b>${n(a.mercato)}</b> misure al mercato per i borghi, per ${n(a.spesiMercato)} scudi` : '',
    a.venduto ? `venderò <b>${n(a.venduto)}</b> misure ai borghi, per ${n(a.incassati)} scudi` : '',
    a.donato ? `donerò <b>${n(a.donato)}</b> misure a chi muore di fame` : '',
  ].filter(Boolean);
  const pane = x.panePresunto ? ` Conto che al popolo diate il pane che chiede (${n(x.pane)} misure).` : '';
  const cosa = cose.length ? `${cose.join('; ').replace(/; ([^;]*)$/, ' e $1')}.` : 'non tratterò grano col contado: quel che vi resta è la scorta.';
  return `<div class="anselmo"><p class="say">«Stando così le cose, chiusa la Delibera ${cosa}${pane}»</p></div>`;
}

/** Che cosa ha fatto Frate Anselmo col contado l'anno scorso. */
function annoContado(g: Game): string {
  const a = g.player.contadoAnno;
  if (!a || a.q !== g.state.q - 1) return '';
  const righe = [
    a.comprato ? `ha comprato <b>${n(a.comprato)}</b> misure dal grano in più dei borghi, per ${n(a.spesi)} scudi` : '',
    a.mercato ? `ha comprato <b>${n(a.mercato)}</b> misure al mercato per i borghi, per ${n(a.spesiMercato)} scudi` : '',
    a.venduto ? `ha venduto <b>${n(a.venduto)}</b> misure ai borghi, per ${n(a.incassati)} scudi` : '',
    a.donato ? `ha donato <b>${n(a.donato)}</b> misure a chi moriva di fame` : '',
  ].filter(Boolean);
  const gente = a.gente ? ` Dai borghi sono venuti a servirvi <b>${n(a.gente)}</b> servi.` : '';
  const uomini = a.uomini ? ` A fine anno ha mandato <b>${n(a.uomini)}</b> servi senza lavoro a lavorare nei borghi, che hanno pagato ${n(a.scudiUomini ?? 0)} scudi.` : '';
  return `<p>L'anno scorso ${ANSELMO} (${STILE_CONTADO[a.stile].nome.toLowerCase()}) ${righe.length ? righe.join('; ').replace(/; ([^;]*)$/, ' e $1') + '.' : 'non ha trattato grano col contado.'}${gente}${uomini}</p>`;
}

/** Il pannello del contado, da messere: lo stile del consigliere, quello che ha fatto, i covi da assalire. */
function renderContado(g: Game, say: string): string {
  const p = g.player, { anime, chiedono, fame } = sommaContado(g);
  const stato = chiedono ? `${chiedono === 1 ? 'un borgo chiede' : `${chiedono} borghi chiedono`} grano${fame ? `, e ${fame === 1 ? 'uno muore' : `${fame} muoiono`} di fame` : ''}` : 'nessuno chiede grano';
  const stili = STILI_CONTADO.map(s => `<button data-act="stileContado" data-stile="${s}" class="${s === p.contado ? 'primary' : 'ghost'}" aria-pressed="${s === p.contado}">${STILE_CONTADO[s].nome}</button>`).join('');
  const anno = annoContado(g);
  return `${inizio(g)}${anno ? `<div class="dispatches">${anno}</div>` : ''}${say ? `<p class="say">${say}</p>` : ''}
    <p>Attorno alla città vivono <b>${n(anime)}</b> anime, in tre borghi: ${stato}.</p>
    <h4>Come tratta ${ANSELMO}</h4>
    <div class="contado-stili">${stili}</div>
    <p class="contado-stile"><b>${STILE_CONTADO[p.contado!].nome}.</b> ${STILE_CONTADO[p.contado!].testo}</p>
    ${previsione(g)}
    ${covi(g)}
    ${regole(`<p>${ANSELMO} tratta col contado quando chiudete la Delibera, col grano che vi resta dopo quello che avete già venduto o dato e dopo il pane del popolo, e non presta mai.</p>
      <p>Chi nelle carestie resta senza niente, a lungo andare, diventa un covo di briganti; chi è stato sfamato vi manda grano quando la carestia è vostra.</p>
      <p>Anche con la peste nei dintorni ${ANSELMO} continua a commerciare: se il contagio passa a un borgo che ha avuto il vostro grano, i carri lo riportano in città.</p>
      <p>A fine anno, se un borgo cerca braccia e paga bene, gli manda per un anno i servi senza lavoro.</p>
      <p>Da messere i borghi non vi mandano uomini né reclute e non vi soccorrono in battaglia: quando sarete conte ve ne occuperete voi, borgo per borgo, e vi pagheranno il vassallaggio.</p>`)}
    <div class="borghi-piede"><button data-act="tradeBack" class="ghost">Torna indietro</button></div>`;
}

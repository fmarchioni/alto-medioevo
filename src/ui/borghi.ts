/**
 * I borghi vicini nella Delibera (src/domain/borghi.ts): una carta accanto a comprare, vendere e nutrire, e il suo
 * pannello, dove a ogni borgo che chiede grano si vende, si dona o si presta.
 */
import { ANNATA_LABEL } from '../domain/annate';
import { animoBorgo, BORGHI, genteDalBorgo, pesteOra, type EsitoCovo, type RichiestaBorgo, type SceltaBorgo } from '../domain/borghi';
import type { Game } from '../domain/turn';
import { usaEspansione, VIE_ID } from '../domain/vocazioni';
import { cartaBorghi, type BorgoSullaCarta } from './borghi-carta';
import { scenaFigure } from './investiture';
import type { Notice } from './notice';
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

/** Dove c'è la peste quest'anno: "in città e a Rivalta" (vuoto: da nessuna parte). */
function dovePeste(g: Game): string {
  const x = pesteOra(g.player, g.state.q);
  return x ? [x.casa ? 'in città' : '', ...x.borghi.map(i => `a ${g.player.borghi?.[i]?.nome}`)].filter(Boolean).join(' e ') : '';
}

/** L'avviso della peste nella Delibera. */
export function avvisoPeste(g: Game): string {
  const dove = dovePeste(g);
  return dove ? `<div class="dispatches"><p><b class="warn">C'è la peste ${dove}: le porte della città sono chiuse.</b> Quest'anno non si scambia grano con nessuno, e i mercanti di passaggio non arrivano. Si compra solo il raccolto dei vostri contadini.</p></div>` : '';
}

/** La carta dei borghi nella Delibera (vuota senza l'opzione). */
export function borghiCard(g: Game): string {
  if (!g.state.scalars.borghi) return '';
  const { chiedono: k, fame: carestia } = richieste(g);
  const peste = dovePeste(g);
  const sub = peste ? `<span class="warn">peste ${peste}: porte chiuse</span>` : k ? `${k === 1 ? 'un borgo chiede' : `${k} borghi chiedono`} grano${carestia ? ' · c\'è chi muore di fame' : ''}` : 'nessuno chiede grano';
  const rubato = (g.state.scalars.borghiInizio?.furti ?? []).reduce((a, x) => a + x.qty, 0);
  return `<button class="action-card larga${carestia ? ' urgent' : ''}" data-act="tradeMode" data-mode="borghi">${borghiArt}<span class="card-title">I borghi vicini</span><span class="card-sub">${sub}${rubato ? `<br><span class="warn">i briganti hanno rubato ${n(rubato)} misure</span>` : ''}</span></button>`;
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
  return `<br><small>i suoi mercanti pagano +${BORGHI.mercanti[animo].extra}</small>`;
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
    if (pesteOra(g.player, g.state.q)) return '';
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

/** Il pannello dei borghi. */
export function renderBorghi(g: Game, say: string): string {
  const p = g.player, sc = g.state.scalars, rr = sc.borghi ?? [], bb = p.borghi ?? [];
  const mille = (s: SceltaBorgo) => n(genteDalBorgo(p, 1000, s));
  const peste = pesteOra(p, g.state.q);
  const righe = bb.map((b, i) => {
    const r = rr[i];
    if (!r) return '';
    const chi = animoBorgo(b, r.abitanti), animo = ANIMO[chi];
    const fame = statoBorgo(r) === 'fame', malato = !!peste?.borghi.includes(i);
    const testa = `<td><div class="borgo-nome${b.covo === undefined ? '' : ' covo'}">${stemmaBorgo(b.nome)}<span><b>${b.nome}</b><br><small>${n(r.abitanti)} anime</small></span></div></td>
      <td>${malato ? '<b class="fame">c\'è la peste</b>' : fame ? '<b class="fame">muore di fame</b>' : ANNATA_LABEL[r.annata]}<br><small>${animo}</small>${mercanti(g, chi)}</td>`;
    const deve = b.prestito ? `<br><small>vi deve ${n(b.prestito.qty)}</small>` : '';
    const resta = Math.max(0, r.misure - r.dato), max = Math.min(resta, Math.floor(p.grano));
    if (resta <= 0) return `<tr${malato ? ' class="fame"' : ''}>${testa}<td>${r.misure ? `avuto ${n(r.dato)} misure` : peste ? 'porte chiuse' : 'non chiede grano'}${deve}</td><td></td></tr>`;
    return `<tr${fame ? ' class="fame"' : ''}>${testa}<td><b>${n(resta)}</b> misure${r.dato ? `<br><small>già date ${n(r.dato)}</small>` : ''}${deve}</td>
      <td><div class="borgo-dai"><input type="number" name="borgo-${i}" min="0" max="${max}" step="1" value="${max}" inputmode="numeric" aria-label="misure per ${b.nome}" ${max ? '' : 'disabled'}>
        <button data-act="borgo" data-i="${i}" data-scelta="vendi" title="${r.prezzo} scudi ogni mille misure" ${max ? '' : 'disabled'}>Vendete a ${r.prezzo}</button>
        <button data-act="borgo" data-i="${i}" data-scelta="dona" ${max ? '' : 'disabled'}>Donate</button>
        <button data-act="borgo" data-i="${i}" data-scelta="presta" ${max && !b.prestito ? '' : 'disabled'}>Prestate</button></div></td></tr>`;
  }).join('');
  const carta = cartaBorghi(p.feudo, bb.flatMap((b, i) => (rr[i] ? [{ nome: b.nome, stato: peste?.borghi.includes(i) ? 'fame' as const : statoBorgo(rr[i]), covo: b.covo !== undefined }] : [])));
  return `${carta}${inizio(g)}${say ? `<p class="say">${say}</p>` : ''}
    <table class="ext-table borghi"><thead><tr><th>Borgo</th><th>Come sta</th><th>Chiede</th><th>Grano (nel granaio ${n(p.grano)})</th></tr></thead><tbody>${righe}</tbody></table>${covi(g)}
    <div class="borghi-piede"><p class="hint">Ogni mille misure vengono a servirvi ${mille('vendi')} servi vendendo, ${mille('dona')} donando (e tanta gratitudine), ${mille('presta')} prestando
      (e poi torna un quarto in più). È grano che paga la macina. Chi vi è riconoscente vi sfama nelle carestie${usaEspansione(g.state, VIE_ID) ? ' e manda mercanti che pagano meglio vino e manufatti' : ''}; chi muore di fame e per ${BORGHI.rifiuti} volte
      in ${BORGHI.finestra} anni non ha niente diventa un covo di briganti.</p>
    <button data-act="tradeBack" class="ghost">Torna indietro</button></div>`;
}

/** Chiuso il mercato: i borghi che quest'anno sono diventati covi di briganti. */
export function coviNuovi(g: Game): string {
  return (g.player.borghi ?? []).filter(b => b.covo === g.state.q).map(b => `<p class="warn">${b.nome}, abbandonato alla fame, è diventato un covo di briganti.</p>`).join('');
}

/** Che cosa dice il consigliere dopo aver dato grano a un borgo. */
export function borgoReaction(nome: string, scelta: SceltaBorgo, qty: number, scudi: number, gente: number, redento = false): string {
  const g = `${gente ? `, e ${n(gente)} dei loro vengono a servirvi` : ''}${redento ? '. I briganti depongono le armi: il borgo torna onesto' : ''}`;
  if (scelta === 'vendi') return `${nome} ha pagato ${n(scudi)} scudi per ${n(qty)} misure${g}.`;
  if (scelta === 'dona') return `${nome} benedice il vostro nome per ${n(qty)} misure${g}.`;
  return `${nome} vi renderà ${n(Math.round(qty * (1 + BORGHI.interesse)))} misure, quando il raccolto glielo permetterà${g}.`;
}

/** Che cosa dice il consigliere aprendo il pannello. */
export function borghiQuestion(g: Game): string {
  const { chiedono: k, fame } = richieste(g);
  if (pesteOra(g.player, g.state.q)) return `C'è la peste ${dovePeste(g)}: finché le porte sono chiuse, dai borghi non entra e non esce nessuno. L'anno prossimo chi l'ha avuta chiederà più grano.`;
  if (!k) return 'Quest\'anno i borghi hanno di che mangiare: nessuno vi chiede grano.';
  return `${k === 1 ? 'Un borgo vi manda' : `${k} borghi vi mandano`} i loro messi a chiedere grano${fame ? `, e ${fame === 1 ? 'uno muore' : `${fame} muoiono`} di fame` : ''}. Che cosa rispondiamo?`;
}

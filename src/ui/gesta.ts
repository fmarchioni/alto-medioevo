/**
 * La scena della grande impresa (src/domain/gesta), prima della Delibera: il dipinto dell'atto, chi parla, le battute del
 * signore con quel che costano, la replica, la battaglia e la fine dell'atto.
 */
import { NOME_POTENZA, scudiDi, type Battuta, type Potenza } from '../domain/gesta/copione';
import { aLuogo, copione, costoMercenari, GESTA, NOME_ALLEATO, type FineAtto, type StatoGesta } from '../domain/gesta/gesta';
import { PRESTIGIO_IMPRESA } from '../domain/dinastia';
import type { Game } from '../domain/turn';
import { ANSELMO } from './advisor';
import { illustrationUrl } from './citta/assets';
import { speechBox, type Speaker } from './speaker';

/** La replica dopo una battuta o una battaglia: chi risponde e che cosa, e la fine dell'atto se è arrivata. */
export interface ReplicaGesta {
  chi: string;
  detto: string;
  risposta: string;
  nota: string;
  /** l'atto e il suo dipinto (a fine atto la scena non c'è più) */
  atto: string;
  luogo: string;
  arte: string;
  fine?: FineAtto;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v: number) => Math.max(0, Math.round(v)).toLocaleString('it-IT');

/** Chi parla: i consiglieri col loro ritratto, gli altri col volto preso dal dipinto. */
function chi(g: StatoGesta, id: string): Speaker {
  if (id === 'anselmo') return ANSELMO;
  const p = copione(g).personaggi[id];
  if (!p) return ANSELMO;
  const volto = p.arte ? `<span class="ritratto gesta-volto"><img class="portrait painted" src="${illustrationUrl(p.arte)}" alt="${esc(p.nome)}"></span>` : ANSELMO.portrait;
  return { name: p.nome, role: p.ruolo, portrait: volto };
}

/** La riga dello stato dell'impresa: borsa, alleati, favore. */
function stato(g: StatoGesta): string {
  const alleati = Object.keys(g.alleati).map(a => NOME_ALLEATO[a] ?? a);
  const favore = (Object.entries(g.favore) as [Potenza, number][]).map(([k, v]) => `${NOME_POTENZA[k]} ${v}`).join(', ');
  return `<p class="gesta-stato">Borsa: <b>${n(g.borsa)}</b> scudi su ${n(g.borsa0)} · Alleati: ${alleati.length ? alleati.join(', ') : 'nessuno'}${favore ? ` · Favore: ${favore}` : ''}</p>`;
}

function testa(g: StatoGesta, titolo: string, luogo: string, arte: string): string {
  return `<h2>${esc(copione(g).titolo)}</h2>
    <div class="gesta-testa"><img class="gesta-arte" src="${illustrationUrl(arte)}" alt=""><div><b>${esc(titolo)}</b><span>${esc(luogo)}</span>${stato(g)}<button class="gesta-come link" data-act="gestaIstruzioni">Come funziona l'impresa</button></div></div>`;
}

/** Quel che comporta la battuta, sotto il testo. */
function sotto(g: StatoGesta, b: Battuta & { ok: boolean }): string {
  if (!b.ok) return 'la borsa dell\'impresa non basta';
  const costo = b.costo?.borsa ? ` (${n(scudiDi(g, b.costo.borsa))} scudi)` : '';
  return `${esc(b.effetto)}${costo}`;
}

/** Le istruzioni già lette in questa sessione (signore e impresa): la pagina si apre da sola solo la prima volta. */
const lette = new Set<string>();
const chiave = (g: Game) => `${g.state.current}:${g.player.regno?.carta?.gesta?.id ?? ''}`;
export const istruzioniLette = (g: Game) => lette.add(chiave(g));
/** La pagina delle istruzioni si apre da sola: all'inizio del primo atto, la prima volta. */
const daLeggere = (g: Game) => {
  const s = g.scenaGesta();
  return !!s && s.gesta.atto === 0 && s.nodo.id === s.atto.inizio && !lette.has(chiave(g));
};

const NUMERO: Record<number, string> = { 2: 'Due', 3: 'Tre', 4: 'Quattro' };

/** La pagina delle istruzioni: come funziona l'impresa, e le sue fasi atto per atto. */
export function renderIstruzioniGesta(g: Game): string {
  const gs = g.player.regno?.carta?.gesta;
  if (!gs) return '';
  const c = copione(gs), anno = 900 + g.state.q;
  const potenze = (Object.entries(c.potenze) as [Potenza, number][]).map(([k, v]) => `${NOME_POTENZA[k]} (si parte da ${v})`).join(' e ');
  const fasi = c.atti.map((a, k) => {
    const nomi = [...new Set(a.nodi.map(x => x.chi).filter(x => x !== 'anselmo' && x !== 'ardengo'))].map(x => c.personaggi[x]).filter(Boolean).map(p => `${p.nome}, ${p.ruolo}`);
    const b = a.nodi.find(x => x.tipo === 'battaglia');
    const battaglia = b?.tipo === 'battaglia'
      ? `<li><b>La battaglia:</b> ${esc(b.titolo)}, ${b.difesa ? 'in difesa della vostra città, con gli alleati dentro le mura' : b.mura > 0 ? "all'assalto delle mura, con gli alleati" : 'in campo aperto, con gli alleati al vostro fianco'}.</li>` : '';
    const stato = k < gs.atto ? ' <span class="impresa-due">(compiuto)</span>' : k === gs.atto ? ' <span class="impresa-due">(da giocare)</span>' : '';
    return `<li><b>${esc(a.titolo)}</b> · ${esc(a.luogo)}${stato}<ul>
      ${nomi.length ? `<li><b>Chi incontrate:</b> ${esc(nomi.join('; '))}.</li>` : ''}
      ${a.alleati ? `<li><b>Servono almeno ${a.alleati[0]} alleati</b> alla fine dell'atto, o l'atto fallisce.</li>` : ''}
      ${battaglia}</ul></li>`;
  }).join('');
  const testo = (prima: boolean) => prima ? "Comincia l'impresa" : 'Torna alla partita';
  return `<div class="gesta-istruzioni"><h2>La grande impresa: ${esc(c.titolo)}</h2>
    <p><i>${esc(c.sottotitolo)}</i></p>
    <h3>Come funziona</h3>
    <ul>
      ${g.state.dinastia ? `<li>Compiuta, la grande impresa porta <b>${PRESTIGIO_IMPRESA} di prestigio</b> alla casata. Gli altri signori non sanno che cosa state tramando.</li>`
        : '<li>È la vostra <b>carta del regno</b>: compiuta, a fine anno salite al trono. Vince chi compie per primo la sua carta, e gli altri signori non sanno quale avete.</li>'}
      <li><b>${NUMERO[c.atti.length] ?? c.atti.length} atti, uno all'anno.</b> La scena dell'atto si apre prima della Delibera${gs.atto === 0 ? `, a cominciare da quest'anno (${anno})` : ''}. Se la lasciate a metà, a fine anno la finisce il computer per voi.</li>
      <li><b>La borsa:</b> ${n(gs.borsa0)} scudi presi dal tesoro, un quarto di quello che c'era quando avete scelto la carta. Le battute che costano scudi li prendono dalla borsa; se la borsa non basta, la battuta resta chiusa. Alcune battute costano grano, dai vostri granai. Alla fine di ogni atto il tesoro riempie di nuovo la borsa, e se nel frattempo il tesoro è cresciuto la borsa cresce con lui.</li>
      <li><b>I mercenari:</b> prima di una battaglia potete assoldarne, fino a ${GESTA.mercenari.volte} volte, con gli scudi della borsa. Combattono con voi in quella battaglia, poi se ne vanno.</li>
      <li><b>Il fellone evaso:</b> a volte, prima di una battaglia, si viene a sapere che un fellone è scappato dalle prigioni del re e guida i nemici. Il Bargello dice due posti dove si nasconde: mandatelo nel posto giusto e l'atto è compiuto senza combattere. Se sbagliate, il fellone scappa e avverte i nemici.</li>
      <li><b>Gli alleati</b> si convincono parlando: combattono con voi nelle battaglie e aprono certe battute.</li>
      ${potenze ? `<li><b>Il favore delle potenze</b>, ${esc(potenze)}, sale e scende con le vostre risposte, e apre o chiude certe battute.</li>` : ''}
      <li><b>Le promesse contano:</b> quel che promettete in un atto può tornare negli atti seguenti, nel bene e nel male.</li>
      <li><b>La sorte:</b> alcune battute dicono quante volte su dieci riescono. Sotto ogni battuta c'è scritto che cosa comporta.</li>
      <li><b>Il tranello:</b> in molti atti una delle risposte nasconde una mina. Non si vede, e a ogni tentativo è in un posto diverso: chi la dice sente la risposta di sempre, poi qualcosa va storto e l'atto fallisce. Le risposte che si aprono con le promesse, il favore o gli alleati non hanno mai il tranello.</li>
      <li><b>Le battaglie</b> si combattono coi dadi (la probabilità è scritta prima) o sul campo, con le battaglie animate. Combattono i vostri soldati e i servi, con gli alleati.</li>
      <li><b>Se un atto fallisce</b> si paga la penale della carta (un decimo del tesoro, umore in calo, un anno d'attesa) e l'atto si rifà fra due anni. Il tesoro rimette scudi nella borsa. Se fallisce il primo atto, gli alleati sono da cercare di nuovo.</li>
    </ul>
    <h3>Le fasi</h3>
    <ol class="gesta-fasi">${fasi}</ol>
    <div class="btns"><button data-act="gestaComincia" class="primary">${testo(daLeggere(g))}</button></div></div>`;
}

/** La scena: la replica se c'è, altrimenti il nodo a cui si è. La prima volta, prima la pagina delle istruzioni. */
export function renderGesta(g: Game, r0?: ReplicaGesta, animate = false): string {
  let r = r0;
  const s = g.scenaGesta(), gs = s?.gesta ?? g.player.regno?.carta?.gesta;
  if (!gs) return '';
  if (!r && daLeggere(g)) return renderIstruzioniGesta(g);
  if (r) {
    const detto = r.detto ? `<div class="dialogo"><p class="detto">${esc(r.detto)}</p></div>` : '';
    const risposta = r.risposta ? speechBox(chi(gs, r.chi), r.risposta) : '';
    if (!r.fine) return `${testa(gs, r.atto, r.luogo, r.arte)}${detto}${risposta}<p class="preview">${esc(r.nota)}</p><div class="btns"><button data-act="gestaAvanti" class="primary">Avanti</button></div>`;
    const f = r.fine;
    if (f.esito === 'compiuta') r = { ...r, arte: `impresa-${gs.id}-fine` };
    const nota = f.esito === 'compiuta' ? (g.state.dinastia ? `La grande impresa è compiuta: la casata ne ha ${PRESTIGIO_IMPRESA} di prestigio.` : 'La grande impresa è compiuta: a fine anno salite al trono.')
      : f.esito === 'avanti' ? "L'atto è riuscito. Il prossimo, l'anno che viene."
      : `L'atto è fallito: la penale della carta, e l'atto si rifà fra due anni.`;
    const borsa = f.borsa ? ` Il tesoro ha rimesso nella borsa ${n(f.borsa)} scudi.` : '';
    return `${testa(gs, r.atto, r.luogo, r.arte)}${detto}${risposta}${speechBox(chi(gs, f.chi), f.testo)}<p class="preview">${esc(r.nota ? `${r.nota} ${nota}` : nota)}${borsa}</p><div class="btns"><button data-act="gestaAvanti" class="primary">Alla Delibera</button></div>`;
  }
  if (!s) return '';
  const { atto, nodo } = s;
  // la caccia al fellone evaso: l'evasione finché si può mandare il Bargello, i nemici avvertiti se l'ha mancato
  const caccia0 = nodo.tipo === 'battaglia' ? g.cacciaDellaGesta() : undefined;
  const arte = caccia0 ? (caccia0.esito === 'scappato' ? 'caccia-traditore' : caccia0.esito ? atto.arte : 'caccia-evaso') : atto.arte;
  const head = testa(gs, atto.titolo, atto.luogo, arte);
  if (nodo.tipo === 'dialogo') {
    const bb = g.battuteGesta();
    return `${head}${speechBox(chi(gs, nodo.chi), nodo.testo)}
      <div class="dialogo">${bb.map(b => `<button class="battuta" data-act="gesta" data-opt="${b.id}" ${b.ok ? '' : 'disabled'}>${esc(b.testo)}<small>${sotto(gs, b)}</small></button>`).join('')}</div>`;
  }
  if (nodo.tipo === 'battaglia') {
    const f = g.forzeDellaGesta(), alleati = Object.keys(gs.alleati).map(a => NOME_ALLEATO[a] ?? a);
    const con = alleati.length ? ` Con voi: ${alleati.join(', ')}.` : ' Siete soli.';
    const dado = animate ? '' : ` Probabilità di ${nodo.difesa ? 'respingerli' : nodo.mura > 0 ? 'prenderla' : 'passare'}: ${Math.round(g.chanceDellaGesta() * 100)}%.`;
    const dove = nodo.difesa ? 'I nemici sotto le mura' : nodo.mura > 0 ? 'I nemici dietro le mura' : 'I nemici che sbarrano la strada';
    const c = g.cacciaDellaGesta(), bc = g.bloccoCaccia(), bm = g.bloccoMercenariGesta();
    // il fellone evaso (GESTA.caccia): due posti, uno è quello giusto; al posto della battaglia
    const caccia = !c ? '' : c.esito === 'scappato'
      ? `<p class="preview">${esc(c.nome)} è scappato, e i nemici sono avvertiti: vi aspettano più numerosi.</p>`
      : `${speechBox(chi(gs, nodo.chi), `Signore, una notizia dalle prigioni del re: ${c.nome} è evaso, e ora guida i nostri nemici. Se lo prendiamo prima della battaglia, senza di lui ${nodo.difesa ? 'non oseranno assalirci' : 'non ci sbarreranno la strada'}. Il Bargello dice che si nasconde in uno di due posti: ${c.luoghi[0]} o ${c.luoghi[1]}.`)}
        <div class="dialogo">${c.luoghi.map((l, k) => `<button class="battuta" data-act="gestaCaccia" data-k="${k}" ${bc ? 'disabled' : ''}>Mandate il Bargello ${esc(aLuogo(l))}<small>${bc ?? `una volta su due è quello giusto: preso lui, l'atto è compiuto; se no scappa e avverte i nemici (${n(c.costo)} scudi)`}</small></button>`).join('')}</div>`;
    const mercenari = `<button data-act="gestaMercenari" ${bm ? `disabled title="${esc(bm)}"` : ''}>Assoldate mercenari (${n(costoMercenari(gs))} scudi)</button>`;
    return `${head}${speechBox(chi(gs, nodo.chi), `${nodo.testo}${con}`)}${caccia}
      <p class="preview">${dove}: circa ${n(f?.campoNemici ?? 0)} uomini.${dado} Nella borsa: ${n(gs.borsa)} scudi.</p>
      <div class="btns">${mercenari}<button data-act="gestaAssalto" class="primary">${nodo.difesa ? 'Alle mura' : "All'assalto"}: ${esc(nodo.titolo)}</button></div>`;
  }
  return '';
}

const maiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Com'è andata la caccia al fellone evaso, per la scena. */
export function replicaCaccia(r: { preso?: boolean; luogo?: string; fine?: FineAtto }, nome: string, nodoChi: string, atto: { titolo: string; luogo: string; arte: string }): ReplicaGesta {
  return {
    chi: nodoChi, detto: `Andate ${aLuogo(r.luogo ?? '')}, e portatemi ${nome} in catene.`,
    risposta: r.preso ? '' : `${maiuscola(aLuogo(r.luogo ?? ''))} non c'era. Qualcuno lo ha avvertito: ${nome} è scappato, ed è corso dai nemici a dire che arriviamo.`,
    nota: r.preso ? `${nome} è preso!` : 'Il Bargello lo ha mancato: la battaglia sarà più dura.',
    atto: atto.titolo, luogo: atto.luogo, arte: r.preso ? 'caccia-preso' : 'caccia-scappato', ...(r.fine ? { fine: r.fine } : {}),
  };
}

/** La replica di una battuta, per la scena. */
export function replicaBattuta(detto: string, nodoChi: string, r: { risposta?: string; riuscita?: boolean; tranello?: boolean; fine?: FineAtto }, sorte: boolean, atto: { titolo: string; luogo: string; arte: string }): ReplicaGesta {
  // la mina scoppiata (GESTA.mina): la risposta è quella di sempre, poi il tranello
  const nota = r.tranello ? 'Era la risposta col tranello.' : sorte ? (r.riuscita ? 'È andata bene.' : 'È andata male.') : '';
  return {
    chi: nodoChi, detto, risposta: r.risposta ?? '', nota,
    atto: atto.titolo, luogo: atto.luogo, arte: atto.arte, ...(r.fine ? { fine: r.fine } : {}),
  };
}

/** La replica di una battaglia. */
export function replicaAssalto(r: { win?: boolean; soldati?: number; servi?: number; fine?: FineAtto }, nodoChi: string, atto: { titolo: string; luogo: string; arte: string }): ReplicaGesta {
  const caduti = [r.soldati ? `${n(r.soldati)} soldati` : '', r.servi ? `${n(r.servi)} servi` : ''].filter(Boolean).join(' e ');
  return {
    chi: nodoChi, detto: '', risposta: '', nota: `${r.win ? 'Vittoria!' : 'Sconfitta.'}${caduti ? ` Sono caduti ${caduti} dei vostri.` : ''}`,
    atto: atto.titolo, luogo: atto.luogo, arte: atto.arte, ...(r.fine ? { fine: r.fine } : {}),
  };
}

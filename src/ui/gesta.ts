/**
 * La scena della grande impresa (src/domain/gesta), prima della Delibera: il dipinto dell'atto, chi parla, le battute del
 * signore con quel che costano, la replica, la battaglia e la fine dell'atto.
 */
import { NOME_POTENZA, scudiDi, type Battuta, type Potenza } from '../domain/gesta/copione';
import { copione, NOME_ALLEATO, type FineAtto, type StatoGesta } from '../domain/gesta/gesta';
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
    <div class="gesta-testa"><img class="gesta-arte" src="${illustrationUrl(arte)}" alt=""><div><b>${esc(titolo)}</b><span>${esc(luogo)}</span>${stato(g)}</div></div>`;
}

/** Quel che comporta la battuta, sotto il testo. */
function sotto(g: StatoGesta, b: Battuta & { ok: boolean }): string {
  if (!b.ok) return 'la borsa dell\'impresa non basta';
  const costo = b.costo?.borsa ? ` (${n(scudiDi(g, b.costo.borsa))} scudi)` : '';
  return `${esc(b.effetto)}${costo}`;
}

/** La scena: la replica se c'è, altrimenti il nodo a cui si è. */
export function renderGesta(g: Game, r?: ReplicaGesta, animate = false): string {
  const s = g.scenaGesta(), gs = s?.gesta ?? g.player.regno?.carta?.gesta;
  if (!gs) return '';
  if (r) {
    const detto = r.detto ? `<div class="dialogo"><p class="detto">${esc(r.detto)}</p></div>` : '';
    const risposta = r.risposta ? speechBox(chi(gs, r.chi), r.risposta) : '';
    if (!r.fine) return `${testa(gs, r.atto, r.luogo, r.arte)}${detto}${risposta}<p class="preview">${esc(r.nota)}</p><div class="btns"><button data-act="gestaAvanti" class="primary">Avanti</button></div>`;
    const f = r.fine;
    const nota = f.esito === 'compiuta' ? 'La grande impresa è compiuta: a fine anno salite al trono.'
      : f.esito === 'avanti' ? "L'atto è riuscito. Il prossimo, l'anno che viene."
      : `L'atto è fallito: la penale della carta, e l'atto si rifà fra due anni${f.borsa ? `. Il tesoro ha rimesso nella borsa ${n(f.borsa)} scudi` : ''}.`;
    return `${testa(gs, r.atto, r.luogo, r.arte)}${detto}${risposta}${speechBox(chi(gs, f.chi), f.testo)}<p class="preview">${esc(r.nota ? `${r.nota} ${nota}` : nota)}</p><div class="btns"><button data-act="gestaAvanti" class="primary">Alla Delibera</button></div>`;
  }
  if (!s) return '';
  const { atto, nodo } = s;
  const head = testa(gs, atto.titolo, atto.luogo, atto.arte);
  if (nodo.tipo === 'dialogo') {
    const bb = g.battuteGesta();
    return `${head}${speechBox(chi(gs, nodo.chi), nodo.testo)}
      <div class="dialogo">${bb.map(b => `<button class="battuta" data-act="gesta" data-opt="${b.id}" ${b.ok ? '' : 'disabled'}>${esc(b.testo)}<small>${sotto(gs, b)}</small></button>`).join('')}</div>`;
  }
  if (nodo.tipo === 'battaglia') {
    const f = g.forzeDellaGesta(), alleati = Object.keys(gs.alleati).map(a => NOME_ALLEATO[a] ?? a);
    const con = alleati.length ? ` Con voi: ${alleati.join(', ')}.` : ' Siete soli.';
    const dado = animate ? '' : ` Probabilità di ${nodo.difesa ? 'respingerli' : nodo.mura > 0 ? 'prenderla' : 'passare'}: ${Math.round(g.chanceDellaGesta() * 100)}%.`;
    const dove = nodo.difesa ? 'I nemici sotto le mura' : nodo.mura > 0 ? 'I nemici dietro la palizzata' : 'I nemici che sbarrano la strada';
    return `${head}${speechBox(chi(gs, nodo.chi), `${nodo.testo}${con}`)}
      <p class="preview">${dove}: circa ${n(f?.campoNemici ?? 0)} uomini.${dado}</p>
      <div class="btns"><button data-act="gestaAssalto" class="primary">${nodo.difesa ? 'Alle mura' : "All'assalto"}: ${esc(nodo.titolo)}</button></div>`;
  }
  return '';
}

/** La replica di una battuta, per la scena. */
export function replicaBattuta(detto: string, nodoChi: string, r: { risposta?: string; riuscita?: boolean; fine?: FineAtto }, sorte: boolean, atto: { titolo: string; luogo: string; arte: string }): ReplicaGesta {
  return {
    chi: nodoChi, detto, risposta: r.risposta ?? '', nota: sorte ? (r.riuscita ? 'È andata bene.' : 'È andata male.') : '',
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

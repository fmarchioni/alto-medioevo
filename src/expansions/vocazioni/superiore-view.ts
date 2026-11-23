/**
 * Vista del superiore (Dinastia a vocazioni, fase 5): la proposta, la carta "Non mi hai aiutato!", la cronaca.
 * Le azioni hanno il prefisso `sup:` (non è un'espansione: la vista composta le intercetta prima di smistare).
 */
import { FEUDI } from '../../domain/rank';
import type { Game } from '../../domain/turn';
import type { Player } from '../../domain/types';
import { COMICS, bubble, castle, ground, person, sky } from '../../ui/comics';
import type { ExtActionResult } from '../types';
import type { Conversione } from './conversione';
import {
  MARCHESE, propostaOf, PROPOSTA_OGNI, puoPagare, RANCORE_ANNI, RANCORE_EVENT, rancoreOf, richiestaOf, rispondiProposta, rispondiRichiesta, SPREGIO_ANNI,
  SPREGIO_MALUS, spregiato, sup, superioreDi,
} from './superiore';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const h = (p: Player) => (p.gender === 1 ? 'Messere' : 'Madonna');
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Il nome del superiore: un signore in partita, o il marchese. */
export function nomeSuperiore(ps: Player[], i: number): string {
  if (i === MARCHESE || !ps[i]) return 'il marchese';
  return `${esc(ps[i].name)} da ${FEUDI[ps[i].feudo]}`;
}
const Nome = (ps: Player[], i: number) => (i === MARCHESE ? 'Il marchese' : nomeSuperiore(ps, i));

const messo = (x: number) => person(x, 142, '#6a2a4a', '<path d="M-6 -38 l6 -8 l6 8z" fill="#d6b25a"/><rect x="8" y="-24" width="10" height="7" fill="#f3ecc8" stroke="#a8801f"/>');
COMICS[RANCORE_EVENT] = {
  sound: ['TOC TOC!', 'EHM...'],
  lines: ['Il mio signore non dimentica.', 'Ora tocca a voi aiutare lui.', 'Paghereste il vostro debito?'],
  captions: hh => [
    `Un messo del vostro superiore attende nella sala, ${hh}: non ha dimenticato il vostro rifiuto, e ora chiede il suo aiuto.`,
    `"Non mi avete aiutato quando ve l'ho chiesto", fa sapere il vostro superiore, ${hh}. Il suo messo aspetta la risposta.`,
  ],
  scene: line => `${sky('#7a6a8a', '#e0c8a8', 'skr')}${ground('#6e5a3a')}${castle(220, 150)}${messo(110)}${person(160, 142, '#2f5b3a', '<path d="M-8 -36 h16 l-3 -6 h-10z" fill="#8b2a1e"/>')}
    ${bubble(10, 20, line, 100, 100)}`,
};

/** Testo dell'aiuto chiesto. */
const aiuto = (r: { scudi?: number; soldati?: number }) => (r.scudi !== undefined ? `<b>${n(r.scudi)} scudi</b>` : `<b>${n(r.soldati ?? 0)} soldati</b> del vostro fortino`);

/** La carta "Non mi hai aiutato!" sotto la vignetta. */
export function cartaNota(g: Game): string {
  const st = g.state, r = richiestaOf(st, st.current), p = g.player;
  if (!r) return '';
  const chi = nomeSuperiore(st.players, r.da);
  if (r.esito === 'pagato') return `Avete mandato a ${chi} ${aiuto(r)}. Il rancore è chiuso.`;
  if (r.esito === 'negato') return `Avete rimandato indietro il messo a mani vuote. ${Nome(st.players, r.da)} se ne ricorderà: per ${SPREGIO_ANNI} anni le vostre rendite caleranno del ${pct(SPREGIO_MALUS)}.`;
  return `${h(p)}, ${chi} vi chiese aiuto e glielo negaste. Ora chiede ${aiuto(r)}. Se pagate, il rancore è chiuso; se rifiutate, per ${SPREGIO_ANNI} anni le vostre rendite caleranno del ${pct(SPREGIO_MALUS)}.`;
}

/** I pulsanti della carta (al posto del Prosegui finché non si risponde). */
export function cartaPannello(g: Game): string | null {
  const st = g.state, ph = st.phase;
  if (ph.kind !== 'evento' || ph.eventId !== RANCORE_EVENT) return null;
  const r = richiestaOf(st, st.current);
  if (!r || r.esito) return '<div class="btns"><button data-act="afterEvent" class="primary">Prosegui</button></div>';
  const ok = puoPagare(g, r);
  return `<div class="btns"><button data-act="ext" data-op="sup:paga" class="primary" ${ok ? '' : `disabled title="${r.scudi !== undefined ? 'non avete tanti scudi in contanti' : 'non avete tanti soldati nel fortino'}"`}>Pago</button>
    <button data-act="ext" data-op="sup:nega">Rifiuto</button></div>`;
}

/** Le decisioni del superiore, fuori dalla vignetta: la proposta, e la richiesta senza mazzo. */
export function decisione(g: Game): { title: string; body: string; options: { label: string; op: string; primary?: boolean }[] } | null {
  const st = g.state, i = st.current, p = g.player, kind = st.phase.kind;
  if (kind !== 'commercio' && kind !== 'investimenti') return null;
  const x = propostaOf(st, i);
  if (x) {
    const chi = nomeSuperiore(st.players, x.da);
    const guerriero = x.verso === 'guerriero';
    return {
      title: guerriero ? 'Le vostre spade mi servono' : 'Le vostre botti valgono più delle vostre lance',
      body: `${h(p)}, un messo di ${chi}, il vostro superiore, chiede udienza. ${guerriero
        ? '"La vostra milizia è forte, ma resta chiusa fra le mura. Combattete per me: deponete il banco e prendete la spada."'
        : '"Il vostro magazzino è pieno, e la guerra non rende quanto il commercio. Deponete le armi e aprite il fondaco: servitemi da mercante."'}
        <br><br>Se accettate diventate <b>${guerriero ? 'guerriero' : 'mercante'}</b> da subito: ${guerriero
          ? 'potrete marciare, assediare e costruire catapulte, ma non andrete più alla fiera né tenterete le imprese mercantili'
          : 'potrete andare alla fiera e tentare le imprese mercantili, ma i vostri soldati diventano una milizia che non lascia il feudo'}.
        ${guerriero
          ? "I contratti della fiera ancora da spedire partono subito con la merce che c'è, gli altri pagano la penale; la fama mercantile cala della metà; la milizia diventa un esercito, che marcerà dall'anno prossimo."
          : 'Gli eserciti in marcia tornano a casa e gli assedi si tolgono; i soldati oltre il tetto della milizia tornano ai campi; le catapulte si smontano, e se ne recupera metà del costo.'}
        <br><br>Se rifiutate non perdete nulla ora, ma per ${RANCORE_ANNI} anni ${chi} se ne ricorderà e potrà chiedervi aiuto. Un'altra proposta, non prima di ${PROPOSTA_OGNI} anni.`,
      options: [
        { label: guerriero ? 'Prendo la spada' : 'Apro il fondaco', op: 'sup:accetta', primary: true },
        { label: 'Rifiuto con garbo', op: 'sup:rifiuta' },
      ],
    };
  }
  const r = richiestaOf(st, i);
  if (r && !r.esito) {
    const ok = puoPagare(g, r);
    return {
      title: 'Non mi hai aiutato!',
      body: cartaNota(g),
      options: [...(ok ? [{ label: 'Pago', op: 'sup:paga', primary: true }] : []), { label: 'Rifiuto', op: 'sup:nega', primary: !ok }],
    };
  }
  return null;
}

/** Le azioni `sup:…`; null se l'azione non è del superiore. */
export function azione(g: Game, op: string): ExtActionResult | null {
  if (!op.startsWith('sup:')) return null;
  const p = g.player, k = op.slice(4);
  const res: { ok: boolean; reason?: string; conversione?: Conversione | null } = k === 'accetta' || k === 'rifiuta' ? rispondiProposta(g, k === 'accetta') : rispondiRichiesta(g, k === 'paga');
  if (!res.ok) return { say: res.reason ?? '' };
  const voc = p.vocazione === 'guerriero' ? 'guerriero' : 'mercante';
  const say = { accetta: `D'ora in poi siete un signore ${voc}, ${h(p)}.`, rifiuta: 'Il messo riparte, scuro in volto.', paga: "L'aiuto è partito: il vostro superiore è soddisfatto.", nega: 'Il messo riparte a mani vuote.' }[k] ?? '';
  return { say, ...(k === 'accetta' ? { notice: { title: 'Una nuova vocazione', body: `${say} ${res.conversione ? descriviConversione(res.conversione) : ''}` } } : {}) };
}

/** Che cosa ha portato il cambio di vocazione, per l'avviso. */
export function descriviConversione(c: Conversione): string {
  const parti: string[] = [];
  if (c.verso === 'guerriero') {
    if (c.spediti) parti.push(`${c.spediti === 1 ? 'il contratto della fiera ancora da spedire è partito' : `${c.spediti} contratti della fiera sono partiti`} subito, con la merce che c'era`);
    if (c.mancati) parti.push(`per ${c.mancati === 1 ? 'un contratto' : `${c.mancati} contratti`} senza merce avete pagato la penale`);
    if (c.fama) parti.push(`la vostra fama mercantile è scesa di ${n(c.fama)} punti`);
    parti.push("la milizia è ora un esercito, che potrà marciare dall'anno prossimo");
  } else {
    if (c.assedi) parti.push(`${c.assedi === 1 ? "l'assedio è tolto" : `${c.assedi} assedi sono tolti`}, e con l'assediato è pace`);
    if (c.richiamati) parti.push(`${n(c.richiamati)} soldati in campo tornano a casa`);
    if (c.congedati) parti.push(`${n(c.congedati)} soldati oltre il tetto della milizia tornano ai campi`);
    if (c.catapulte) parti.push(`${c.catapulte === 1 ? 'la catapulta è smontata' : `${c.catapulte} catapulte sono smontate`}: ne recuperate ${n(c.rimborso ?? 0)} scudi`);
  }
  return parti.length ? `${parti.join('; ')}.`.replace(/^./, x => x.toUpperCase()) : '';
}

/** Una riga nella colonna a sinistra: chi è il superiore, e il suo umore. */
export function aside(g: Game): string {
  const st = g.state, i = st.current, da = superioreDi(st, i);
  if (da === null) return '';
  const r = rancoreOf(st, i);
  const umore = spregiato(st, i) ? `<br><b class="warn">Sdegnato fino al ${900 + (sup(st).spregio[i] ?? 0)}</b>` : r ? `<br><b class="warn">Serba rancore fino al ${900 + r.fino}</b>` : '';
  return `<p class="exp-aside">Superiore: ${nomeSuperiore(st.players, da)}${umore}</p>`;
}

/** Cronaca. */
export function cronaca(f: { kind: string; data: Record<string, number> }, players: Player[]): string | null {
  const d = f.data, chi = () => nomeSuperiore(players, d.da);
  switch (f.kind) {
    case 'supAccetta': return d.guerriero ? `Su richiesta di ${chi()} depose il banco e prese la spada.` : `Su consiglio di ${chi()} depose le armi e aprì il fondaco.`;
    case 'supRifiuta': return `Respinse la proposta di ${chi()}, che non lo dimenticò.`;
    case 'supPaga': return d.scudi ? `Mandò ${n(d.scudi)} scudi a ${chi()}, e il rancore fu chiuso.` : `Mandò ${n(d.soldati)} soldati a ${chi()}, e il rancore fu chiuso.`;
    // il cambio per la proposta lo racconta già supAccetta; alla successione è la scelta dell'erede
    case 'conversione':
      if (!d.successione) return null;
      return d.guerriero ? 'Appena salito al seggio chiuse il banco e prese la spada.' : 'Appena salito al seggio depose le armi e aprì il fondaco.';
    case 'supNega': return `Negò l'aiuto a ${chi()}, che se ne vendicò sulle sue rendite.`;
    case 'supSpregio': return null;
    default: return null;
  }
}


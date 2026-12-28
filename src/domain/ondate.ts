/**
 * Le ondate delle fazioni (2026-12-28, partita Regno): le fazioni non arrivano più a caso fra gli imprevisti. All'inizio
 * della partita si decidono due ondate, come la peste: in un anno deciso una fazione scende sul reame e bussa alle
 * porte di ogni signore, tranne chi ne ha il favore (amico) o una tregua con lei. Gli anni sono a sorte fra `anni`, a
 * `distanza` anni almeno l'una dall'altra (scelta dell'utente: chi gioca non deve poterli indovinare), e la seconda è più
 * forte della prima (`seconda`, da 1,2 a 1,5 volte).
 *
 * Le fazioni amiche rendono il favore:
 * - un'amica (favore ≥ FAVORE_AMICO) avvisa `avviso.amico` anni prima chi scende e da dove; un'alleata `avviso.alleato`;
 * - un'alleata (favore ≥ FAVORE_ALLEATO) le va incontro e la combatte per strada: arriva con `intercetta` uomini in meno;
 *   ma non nell'anno in cui l'alleata combatte già la sua guerra (l'anno delle condotte di Spade e castelli).
 * Chi è avvisato ha il tempo di arruolare, alzare mura e torri, mettere da parte gli scudi.
 *
 * Taratura: tools/taratura/ondate.run.ts (impatto delle fazioni su tutta la partita, buono e cattivo generale).
 */
import { mix } from './borghi';
import { CITY_WEIGHTS, FACTIONS, FAVORE_ALLEATO, FAVORE_AMICO, hasPact, TREGUE, pactsOf, type FactionId } from './fazioni';
import { Mulberry32 } from './rng';
import type { Options, Player } from './types';

export interface Ondata {
  /** la fazione che scende */
  f: FactionId;
  /** l'anno (q) in cui arriva */
  q: number;
  /** il numero casuale della sua forza (hordeSize) */
  r: number;
  /** quanto è più forte di una visita di sempre (la seconda ondata) */
  mult?: number;
}

/**
 * `anni`: fra quali anni (q) arrivano le due ondate, a `distanza` anni almeno; `seconda`: quanto è più forte la seconda
 * (fra i due valori, a sorte); `avviso`: quanti anni prima avvisa una fazione amica, e un'alleata; `intercetta`: la parte
 * dell'orda che un'alleata ferma per strada; `forza`: l'orda dell'ondata rispetto a quella di una visita di sempre.
 */
export const ONDATE = {
  attive: true,
  anni: [5, 20] as [number, number],
  distanza: 5,
  seconda: [1.2, 1.5] as [number, number],
  avviso: { amico: 1, alleato: 2 },
  intercetta: 0.3,
  forza: 1,
};

/** Le ondate valgono nella partita Regno della vista moderna, con le fazioni. */
export const conOndate = (o: Options) => ONDATE.attive && !!o.contado && !!o.regno && !o.dinastia && !!o.fazioni;

/**
 * Le ondate della partita, decise all'inizio: due anni a sorte fra ONDATE.anni, a ONDATE.distanza anni almeno (ogni coppia
 * possibile con la stessa probabilità); la fazione secondo le città dei signori (i pesi geografici), e la seconda non è la
 * stessa della prima, ed è più forte. `ora`: un salvataggio vecchio le decide a partita in corso (quelle passate non vengono).
 */
export function creaOndate(players: readonly Player[], salt: number, ora: number): Ondata[] {
  const r = new Mulberry32(mix(salt, 0x0dda7e));
  const pesi = FACTIONS.map((_, k) => players.reduce((a, p) => a + ((CITY_WEIGHTS[p.feudo] ?? CITY_WEIGHTS[4])[k] ?? 0), 0));
  const [da, a] = ONDATE.anni, coppie: [number, number][] = [];
  for (let x = da; x <= a; x++) for (let y = x + ONDATE.distanza; y <= a; y++) coppie.push([x, y]);
  const anni = coppie[Math.floor(r.next() * coppie.length)] ?? [da, a];
  const out: Ondata[] = [];
  let prima: FactionId | undefined;
  anni.forEach((anno, i) => {
    const p2 = pesi.map((w, k) => (FACTIONS[k] === prima ? 0 : w)), t2 = p2.reduce((x, y) => x + y, 0);
    let x = r.next() * t2, k = 0;
    while (k < FACTIONS.length - 1 && x >= p2[k]) x -= p2[k++];
    const rr = r.next(), [m0, m1] = ONDATE.seconda, mult = i === 0 ? 1 : Math.round((m0 + r.next() * (m1 - m0)) * 100) / 100;
    prima = FACTIONS[k];
    if (anno >= ora) out.push({ f: FACTIONS[k], q: anno, r: rr, ...(mult !== 1 ? { mult } : {}) });
  });
  return out;
}

const favoreDi = (p: Player, f: FactionId) => p.favore?.[f] ?? 0;

/** Il signore è risparmiato dall'ondata: ha il favore della fazione che scende, o una tregua con lei. */
export const risparmiato = (p: Player, f: FactionId) =>
  favoreDi(p, f) >= FAVORE_AMICO || pactsOf(p).some(x => x.faction === f && TREGUE.includes(x.kind));

/** La fazione amica che avvisa dell'ondata, e quanti anni prima: la più amica fra le altre (nessuna: null). */
export function chiAvvisa(p: Player, f: FactionId): { da: FactionId; anni: number } | null {
  const amiche = FACTIONS.filter(g => g !== f && favoreDi(p, g) >= FAVORE_AMICO).sort((a, b) => favoreDi(p, b) - favoreDi(p, a));
  if (!amiche.length) return null;
  return { da: amiche[0], anni: favoreDi(p, amiche[0]) >= FAVORE_ALLEATO ? ONDATE.avviso.alleato : ONDATE.avviso.amico };
}

/**
 * L'alleata che va incontro all'ondata e la combatte per strada (nessuna: null). Il protettorato bizantino vale come alleanza.
 * `inGuerra`: le fazioni già impegnate quell'anno nella loro guerra (l'anno delle condotte): non intercettano.
 */
export function chiIntercetta(p: Player, f: FactionId, inGuerra: (g: FactionId) => boolean = () => false): FactionId | null {
  const alleate = FACTIONS.filter(g => g !== f && !inGuerra(g) && favoreDi(p, g) >= FAVORE_ALLEATO).sort((a, b) => favoreDi(p, b) - favoreDi(p, a));
  if (alleate.length) return alleate[0];
  return f !== 'bizantini' && !inGuerra('bizantini') && hasPact(p, 'protettorato', 'bizantini') ? 'bizantini' : null;
}

/**
 * Inizio dell'anno: gli avvisi delle amiche per le ondate che vengono. Un avviso dato resta (l'informazione non scade),
 * anche se poi il favore cala. Torna gli avvisi nuovi di quest'anno.
 */
export function avvisaOndate(p: Player, ondate: readonly Ondata[], q: number): { q: number; f: FactionId; da: FactionId }[] {
  const nuovi: { q: number; f: FactionId; da: FactionId }[] = [];
  for (const o of ondate) {
    if (o.q <= q || p.avvisiOndate?.some(a => a.q === o.q) || risparmiato(p, o.f)) continue;
    const chi = chiAvvisa(p, o.f);
    if (!chi || o.q - q > chi.anni) continue;
    const a = { q: o.q, f: o.f, da: chi.da };
    p.avvisiOndate = [...(p.avvisiOndate ?? []), a];
    nuovi.push(a);
  }
  return nuovi;
}

/** L'ondata che bussa quest'anno al signore (o è rimasta indietro di un anno per la peste in città), non ancora arrivata. */
export const ondataDi = (p: Player, ondate: readonly Ondata[] | undefined, q: number): Ondata | undefined =>
  ondate?.find(o => (o.q === q || o.q === q - 1) && !p.ondateSubite?.includes(o.q));

/** Gli avvisi delle ondate non ancora arrivate, da mostrare al signore. */
export const avvisiAperti = (p: Player, q: number): { q: number; f: FactionId; da: FactionId }[] =>
  (p.avvisiOndate ?? []).filter(a => a.q >= q && !p.ondateSubite?.includes(a.q));

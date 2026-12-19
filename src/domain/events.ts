/**
 * Eventi casuali: righe 780-799 e tabella kj$ (righe 2800-2950).
 * Le descrizioni sono parafrasi moderne, non i testi originali; gli effetti
 * sono quelli codificati in coda alle stringhe originali.
 */
import { INT } from './economy';
import type { EventOutcome, Options, Player } from './types';
import type { Rng } from './rng';
import { applyFuga, applyRiot, FUGA_EVENT, RIOT_EVENT } from './gabelle';
import { impresaOfSlot, IMPRESE, type ImpresaId } from './imprese';
import { INIZIO_MITE_ANNI } from './mite';

export { INIZIO_MITE_ANNI, sorteMite } from './mite';

export type EventEffect =
  | { kind: 'scudi'; amount: number } // stringa terminata da "+" o "-"
  | { kind: 'serviPercent'; percent: number } // stringa terminata da "%"
  | { kind: 'scelta' } // stringa terminata da "?": pugna o riscatto
  | { kind: 'rivolta' } // riforma delle gabelle: solo con l'umore del popolo basso
  | { kind: 'fuga' } // riforma delle gabelle: solo con la fiducia dei mercanti bassa
  | { kind: 'fazione' } // fazioni storiche: la scelta dipende dalla fazione
  | { kind: 'impresa' } // imprese temerarie: una carta da giocare quando si vuole
  | { kind: 'carta' }; // carta di un'espansione: la mette in mano l'espansione (ExpansionRules.onCard)

export interface RandomEvent {
  id: number;
  title: string;
  description: string;
  effect: EventEffect;
}

export const EVENTS: RandomEvent[] = [
  { id: 1, title: 'Tributo longobardo', description: 'I Longobardi di Patavium pretendono un tributo.', effect: { kind: 'scelta' } },
  { id: 2, title: 'Doni saraceni', description: 'Un principe saraceno porta omaggi e una regalia.', effect: { kind: 'scudi', amount: 500 } },
  { id: 3, title: 'Peste', description: 'La peste colpisce i servi del feudo.', effect: { kind: 'serviPercent', percent: 40 } },
  { id: 4, title: 'Campagna vittoriosa', description: 'Una spedizione contro i nemici frutta un bottino.', effect: { kind: 'scudi', amount: 1000 } },
  { id: 5, title: 'Alluvione', description: 'Il fiume rompe gli argini e annega parte dei villici.', effect: { kind: 'serviPercent', percent: 10 } },
  { id: 6, title: 'Cloaca romana', description: 'La vecchia cloaca va riparata a spese del feudo.', effect: { kind: 'scudi', amount: -200 } },
  { id: 7, title: 'Briganti', description: 'Una banda di briganti assedia il palazzo.', effect: { kind: 'scelta' } },
  { id: 8, title: 'Ciambellano infedele', description: 'Il ciambellano fugge con parte del tesoro.', effect: { kind: 'scudi', amount: -950 } },
  { id: RIOT_EVENT, title: 'Rivolta', description: 'Il popolo, stremato dalle gabelle, assalta i granai.', effect: { kind: 'rivolta' } },
  { id: FUGA_EVENT, title: 'I mercanti vessati lasciano la città', description: 'Stanchi delle gabelle sul commerzio, i mercanti chiudono bottega e se ne vanno.', effect: { kind: 'fuga' } },
  { id: 10, title: 'Franchi', description: 'Un conte franco reclama la vostra obbedienza.', effect: { kind: 'fazione' } },
  { id: 11, title: 'Ungari', description: 'Cavalieri ungari devastano le campagne.', effect: { kind: 'fazione' } },
  { id: 12, title: 'Longobardi', description: 'Il duca longobardo pretende fedeltà.', effect: { kind: 'fazione' } },
  { id: 13, title: 'Bizantini', description: 'Un governatore imperiale rivendica il territorio.', effect: { kind: 'fazione' } },
  { id: 14, title: 'Saraceni', description: "Vele saracene compaiono all'orizzonte.", effect: { kind: 'fazione' } },
  { id: IMPRESE.decime.event, title: "Le decime dell'abate", description: 'I briganti cercano un complice per assaltare il carro delle decime.', effect: { kind: 'impresa' } },
  { id: IMPRESE.commercio.event, title: 'Il commercio segreto', description: 'Mercanti senza scrupoli offrono di partecipare a un lucroso commercio segreto.', effect: { kind: 'impresa' } },
];

/**
 * Le espansioni aggiungono qui le carte del proprio mazzo (effetto `carta`),
 * così titolo e descrizione si trovano come per gli altri imprevisti.
 */
export function registerEvents(cards: RandomEvent[]): void {
  for (const c of cards) if (!EVENTS.some(e => e.id === c.id)) EVENTS.push(c);
}

/** Segnaposto dell'estrazione: un attacco di una fazione (quale, lo decide il motore). */
export const ATTACK: RandomEvent = { id: 0, title: 'Attacco', description: 'Una fazione straniera si presenta ai confini.', effect: { kind: 'fazione' } };
/** Prima casella delle fazioni oltre la prima (la 1, che era dei Longobardi). */
export const ATTACK_FIRST_SLOT = 21;

/**
 * Riga 780: estrae l'indice 1..eventSlots. Consuma 1 RND. Ritorna l'evento o null (slot vuoto).
 * Con `riotSlots` > 0 le prime caselle vuote (dalla 9) diventano rivolta, e le `fugaSlots` seguenti (fino alla 20) fuga dei mercanti.
 * Con `attackSlots` (>= 0: fazioni in gioco) la casella 1 del tributo longobardo
 * e le caselle dalla 21 in poi diventano attacchi delle fazioni.
 * Con `impresa` (il signore può ricevere un'impresa temeraria) le caselle 31 e 32 le portano.
 */
export function rollEvent(rng: Rng, options: Options, riotSlots = 0, attackSlots = -1, impresa = false, fugaSlots = 0): RandomEvent | null {
  const kj = INT(rng.next() * options.eventSlots + 1);
  if (kj >= RIOT_EVENT && kj < RIOT_EVENT + riotSlots) return EVENTS.find(e => e.id === RIOT_EVENT)!;
  if (kj >= RIOT_EVENT + riotSlots && kj < Math.min(ATTACK_FIRST_SLOT, RIOT_EVENT + riotSlots + fugaSlots)) return EVENTS.find(e => e.id === FUGA_EVENT)!;
  if (attackSlots >= 0) {
    if (kj === 1) return attackSlots >= 1 ? ATTACK : null;
    if (kj >= ATTACK_FIRST_SLOT && kj < ATTACK_FIRST_SLOT + attackSlots - 1) return ATTACK;
  }
  const card = impresa ? impresaOfSlot(kj) : undefined;
  if (card) return EVENTS.find(e => e.id === IMPRESE[card].event)!;
  return EVENTS.find(e => e.id === kj && e.effect.kind !== 'rivolta' && e.effect.kind !== 'fuga' && e.effect.kind !== 'fazione' && e.effect.kind !== 'impresa' && e.effect.kind !== 'carta') ?? null;
}

// ---------------------------------------------------------------- mazzo (opzione `mazzo`)

/**
 * Probabilità a turno di ogni punto di peso: ogni carta ha la sua (peso × PESO_CHANCE)
 * e il totale è la somma delle carte in gioco. Una carta semplice pesa 1 (3,3%); la
 * rivolta del popolo furioso pesa 12 (40%). Rivolta e attacchi si aggiungono alle
 * altre carte, senza renderle più rare.
 */
export let PESO_CHANCE = 1 / 30;
/** La cloaca romana si rompe solo da questo anno (q) in poi. Costa 200 scudi (nel listato CLOACA_LISTATO: troppo, deciso il 2026-12-19). */
export let CLOACA_DAL = 5;
/** Imprevisti del listato tolti dal mazzo: tributo longobardo (doppione dei Longobardi) e campagna vittoriosa. */
export const FUORI_MAZZO = [1, 4];
export const CLOACA = 6;
/** Quanto costa la cloaca con le regole letterali del listato (ORIGINAL_OPTIONS, il test di fedeltà). */
export const CLOACA_LISTATO = 2000;
/** L'imprevisto dei briganti. */
export const BRIGANTI = 7;
/** La peste: con i borghi vicini non sta nel mazzo, la decide l'anno (tiraPeste). */
export const PESTE = 3;
/**
 * Il ciambellano infedele. Con la città animata, per chi gioca è un inseguimento (Game.inseguiCiambellano): il ciambellano
 * fugge per le vie e chi lo trova e lo clicca in tempo riprende il tesoro. I bot lo prendono una volta su CIAMBELLANO_BOT.
 */
export const CIAMBELLANO = 8;
export let CIAMBELLANO_BOT = 3;
/** L'alluvione: annega il 10% dei servi. */
export const ALLUVIONE = 5;

/**
 * Gli imprevisti di abilità con la città animata (Game.esitoAbilita): chi gioca ha `secondi` secondi per cliccare `n` bersagli
 * nella città (rivolta: i capipopolo fra i rivoltosi; alluvione: le falle dell'argine). Ogni bersaglio preso toglie la sua
 * parte del danno, ma ne resta almeno ABILITA_MIN (la regola dell'incendio). I bot li prendono tutti una volta su ABILITA_BOT,
 * le altre nessuno (secondo l'anno e il signore, senza consumare RND).
 */
export type Abilita = 'rivolta' | 'alluvione';
export const ABILITA: Record<Abilita, { evento: number; n: number; secondi: number }> = {
  rivolta: { evento: RIOT_EVENT, n: 3, secondi: 5 },
  alluvione: { evento: ALLUVIONE, n: 4, secondi: 5 },
};
export let ABILITA_MIN = 0.2, ABILITA_BOT = 3;
/** L'imprevisto di abilità di questo evento (null: nessuno). */
export const abilitaDi = (id: number): Abilita | null => (Object.keys(ABILITA) as Abilita[]).find(k => ABILITA[k].evento === id) ?? null;
/** La parte del danno che resta con `riusciti` bersagli presi su ABILITA[k].n. */
export const dannoAbilita = (k: Abilita, riusciti: number) => Math.max(ABILITA_MIN, 1 - riusciti / ABILITA[k].n);

export interface DrawCtx {
  /** anno (q) */
  q: number;
  /** peso della rivolta (le sue caselle nel listato; 0 senza gabelle) */
  riot: number;
  /** peso della fuga dei mercanti (come la rivolta, secondo la fiducia; assente: 0) */
  fuga?: number;
  /** peso degli attacchi delle fazioni (-1: fazioni assenti) */
  attack: number;
  /** il signore può ricevere un'impresa temeraria */
  impresa: boolean;
  /** peso in più dei briganti: i covi nei borghi abbandonati */
  briganti?: number;
  /** peso in più delle decime dell'abate: i complici sono i briganti dei covi (arrivano anche senza `impresa`, cioè con un'espansione) */
  decime?: number;
  /** la peste non sta nel mazzo */
  senzaPeste?: boolean;
  /** carte del mazzo di un'espansione, con il loro peso */
  extra?: { id: number; w: number }[];
  /** ricorrenza: le carte che questo signore ha avuto da poco (restano fuori dal mazzo) */
  inPausa?: (ev: RandomEvent) => boolean;
}

// ---------------------------------------------------------------- ricorrenza (opzione `ricorrenza`)

export { RICORRENZA_ANNI } from './ricorrenza';
/** Imprevisti militari: tributo longobardo, campagna vittoriosa, briganti. Con le fazioni, gli attacchi e la rivolta, tornano quando vogliono. */
const MILITARI = [1, 4, 7];

/** L'imprevisto ha la pausa di RICORRENZA_ANNI anni? Non i militari, non la rivolta (figlia delle gabelle), non le carte delle espansioni (hanno la loro mano). */
export const haRicorrenza = (ev: RandomEvent): boolean =>
  ev !== ATTACK && !MILITARI.includes(ev.id) && ev.effect.kind !== 'fazione' && ev.effect.kind !== 'rivolta' && ev.effect.kind !== 'fuga' && ev.effect.kind !== 'carta';

export { eventKey, fattoKey, inPausa, segnaRicorrenza } from './ricorrenza';

/** Carte del mazzo per questo signore, con il loro peso: gli imprevisti semplici pesano 1. */
export function deckFor(ctx: DrawCtx): { ev: RandomEvent; w: number }[] {
  const deck = EVENTS.filter(e => e.effect.kind === 'scudi' || e.effect.kind === 'serviPercent' || e.effect.kind === 'scelta')
    .filter(e => !FUORI_MAZZO.includes(e.id) && (e.id !== CLOACA || ctx.q >= CLOACA_DAL) && !(ctx.senzaPeste && e.id === PESTE))
    .map(ev => ({ ev, w: ev.id === BRIGANTI ? 1 + (ctx.briganti ?? 0) : 1 }));
  if (ctx.riot > 0) deck.push({ ev: EVENTS.find(e => e.id === RIOT_EVENT)!, w: ctx.riot });
  if ((ctx.fuga ?? 0) > 0) deck.push({ ev: EVENTS.find(e => e.id === FUGA_EVENT)!, w: ctx.fuga! });
  if (ctx.attack > 0) deck.push({ ev: ATTACK, w: ctx.attack });
  if (ctx.impresa) for (const id of Object.keys(IMPRESE) as ImpresaId[]) deck.push({ ev: EVENTS.find(e => e.id === IMPRESE[id].event)!, w: id === 'decime' ? 1 + (ctx.decime ?? 0) : 1 });
  else if (ctx.decime) deck.push({ ev: EVENTS.find(e => e.id === IMPRESE.decime.event)!, w: ctx.decime });
  for (const x of ctx.extra ?? []) if (x.w > 0) deck.push({ ev: EVENTS.find(e => e.id === x.id)!, w: x.w });
  // ricorrenza: le carte capitate da poco restano fuori dal mazzo
  return ctx.inPausa ? deck.filter(c => !c.ev || !ctx.inPausa!(c.ev)) : deck;
}

/** Probabilità che in questo turno arrivi un imprevisto qualsiasi (al più 1). */
export const eventChance = (ctx: DrawCtx) => Math.min(1, deckFor(ctx).reduce((a, c) => a + c.w, 0) * PESO_CHANCE);

/**
 * Estrae l'imprevisto del turno: ogni carta arriva con probabilità peso × PESO_CHANCE,
 * nessuna se il numero cade oltre la somma. Se la somma supera 1 (casi estremi)
 * le probabilità si riducono in proporzione. Consuma 1 RND.
 */
export function drawEvent(rng: Rng, ctx: DrawCtx): RandomEvent | null {
  const deck = deckFor(ctx);
  const total = deck.reduce((a, c) => a + c.w, 0);
  let x = rng.next() / Math.min(PESO_CHANCE, 1 / total);
  if (x >= total) return null;
  return (deck.find(c => (x -= c.w) < 0) ?? deck[deck.length - 1]).ev;
}

/**
 * Inizio mite (opzione `inizioMite`): nei primi INIZIO_MITE_ANNI anni la sorte
 * (imprevisti, battaglie con le fazioni, tributi imposti, fatti del reame) non
 * toglie né dà più di INIZIO_MITE_SCUDI scudi per volta. Non vale per le spese
 * scelte (dote, corruzione, mulino, ricostruzione, processo, visita del re)
 * né per le imprese temerarie, che si giocano a discrezione.
 */
export let INIZIO_MITE_SCUDI = 200;
/** Scudi massimi che la sorte può spostare quest'anno (Infinity: nessun limite). */
export const luckCap = (o: Options, q: number) => (o.inizioMite && q < INIZIO_MITE_ANNI ? INIZIO_MITE_SCUDI : Infinity);
export const capLuck = (v: number, cap: number) => Math.max(-cap, Math.min(cap, v));
/**
 * Imprevisto solo avverso: toglie scudi o servi senza scelta (peste, alluvione, cloaca). La rivolta e la fuga dei mercanti
 * no: sono figlie delle gabelle, che il signore decide.
 */
export const imprevistoAvverso = (ev: RandomEvent) => (ev.effect.kind === 'scudi' && ev.effect.amount < 0) || ev.effect.kind === 'serviPercent';

/** Righe 785-788: effetti immediati degli eventi senza scelta. */
/** `fattore`: la parte del danno che resta (gli imprevisti di abilità, dannoAbilita); 1 è il danno pieno. */
export function applyFixedEvent(p: Player, ev: RandomEvent, fattore = 1): EventOutcome {
  if (ev.effect.kind === 'scudi') {
    p.scudi += ev.effect.amount;
    return { scudi: ev.effect.amount, servi: 0 };
  }
  if (ev.effect.kind === 'serviPercent') {
    const de = INT(((ev.effect.percent * p.servi) / 100) * fattore);
    p.servi -= de;
    return { scudi: 0, servi: -de };
  }
  if (ev.effect.kind === 'rivolta') return applyRiot(p, fattore);
  if (ev.effect.kind === 'fuga') return applyFuga(p);
  throw new Error('evento con scelta: usare resolveChoice');
}

/**
 * La pugna combattuta sul campo (battaglie animate, i briganti): chi ha vinto e quanti servi sono caduti. Il bottino resta
 * quello dei dadi, ma il segno lo decide il campo; i servi persi sono i caduti veri.
 */
export interface PugnaCombattuta { win: boolean; servi: number; soldati: number }

/** Righe 790-796: pugna o riscatto. Consuma 2 RND in entrambi i casi (anche con la pugna combattuta sul campo). */
export function resolveChoice(p: Player, choice: 'pugna' | 'riscatto', rng: Rng, options: Options, campo?: PugnaCombattuta): EventOutcome {
  let bottino = INT(rng.next() * 1600 + 1 - 800); // -799..800
  const de = INT(rng.next() * 100 + 1 - 50); // -49..50
  if (choice === 'pugna' && campo) {
    // vinta: il bottino della banda (almeno qualcosa); persa: la campagna saccheggiata
    const quanto = Math.max(50, Math.abs(bottino)) * (campo.win ? 1 : -1), morti = Math.min(Math.max(0, p.servi), Math.max(0, Math.round(campo.servi)));
    p.scudi += quanto;
    p.servi -= morti;
    return { scudi: quanto, servi: -morti, choice, win: campo.win };
  }
  if (choice === 'riscatto') {
    bottino = Math.abs(bottino);
    p.scudi -= bottino;
    return { scudi: -bottino, servi: 0, choice };
  }
  p.scudi += bottino;
  p.servi += de;
  if (options.clampServants && p.servi < 0) p.servi = 0;
  return { scudi: bottino, servi: de, choice };
}

/** Le costanti regolabili dalle Impostazioni (src/impostazioni/registro.ts): si cambiano qui sotto, senza toccare le altre. */
export const REGOLABILI = {
  get PESO_CHANCE() { return PESO_CHANCE; },
  set PESO_CHANCE(v: number) { PESO_CHANCE = v; },
  get CLOACA_DAL() { return CLOACA_DAL; },
  set CLOACA_DAL(v: number) { CLOACA_DAL = v; },
  get CIAMBELLANO_BOT() { return CIAMBELLANO_BOT; },
  set CIAMBELLANO_BOT(v: number) { CIAMBELLANO_BOT = v; },
  get ABILITA_MIN() { return ABILITA_MIN; },
  set ABILITA_MIN(v: number) { ABILITA_MIN = v; },
  get ABILITA_BOT() { return ABILITA_BOT; },
  set ABILITA_BOT(v: number) { ABILITA_BOT = v; },
  get INIZIO_MITE_SCUDI() { return INIZIO_MITE_SCUDI; },
  set INIZIO_MITE_SCUDI(v: number) { INIZIO_MITE_SCUDI = v; },
};

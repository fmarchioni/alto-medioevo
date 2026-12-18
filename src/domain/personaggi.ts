/**
 * I personaggi (opzione `personaggi`): all'inizio della partita ogni signore ne sceglie uno fra due, quello della sua città e
 * uno sorteggiato. Dà un vantaggio che vale ogni anno, finché il signore vive; nella Dinastia l'erede sceglie di nuovo, con un
 * altro sorteggiato. Due signori in gioco non hanno mai lo stesso sorteggiato.
 *
 * Qui i numeri (taratura: docs/equilibrio.md), chi c'è in offerta e i piccoli conti; ogni regola legge il suo effetto dove
 * serve (semina.ts, gabelle.ts, borghi.ts, imprese, rules.ts di Spade e Castelli, turn.ts). La sorte non usa i numeri del motore.
 * Questo modulo non importa niente che giri: lo usano tutti gli altri.
 */
import type { Options, Player } from './types';

export type PersonaggioCitta = 'bertoldo' | 'ambrogio' | 'macinone' | 'zappaterra' | 'abbondanzio' | 'malocchia' | 'gennarone' | 'centovele' | 'zampillo';
export type Sorteggiato = 'orlando' | 'lusinga' | 'nessuno' | 'cerotto' | 'peppone' | 'baldassarre' | 'gattone' | 'spoletta' | 'calcinaccio' | 'usuraio' | 'roffredo';
export type PersonaggioId = PersonaggioCitta | Sorteggiato;

/** Il personaggio di ogni città, nell'ordine dei feudi (FEUDI in rank.ts). */
export const PERSONAGGIO_DEL_FEUDO: readonly PersonaggioCitta[] = ['bertoldo', 'ambrogio', 'macinone', 'zappaterra', 'abbondanzio', 'malocchia', 'gennarone', 'centovele', 'zampillo'];
export const SORTEGGIATI: readonly Sorteggiato[] = ['orlando', 'lusinga', 'nessuno', 'cerotto', 'peppone', 'baldassarre', 'gattone', 'spoletta', 'calcinaccio', 'usuraio', 'roffredo'];

export const NOME_PERSONAGGIO: Record<PersonaggioId, string> = {
  bertoldo: 'Bertoldo Scavalcamonti', ambrogio: 'Ambrogio Centomani', macinone: 'Mastro Macinone', zappaterra: "Fra' Zappaterra dei Miracoli",
  abbondanzio: 'Monsignor Abbondanzio Panciapiena', malocchia: 'Zia Malocchia', gennarone: 'Gennarone Manolesta', centovele: 'Capitan Centovele', zampillo: 'Mastro Zampillo',
  orlando: 'Orlando Spaccamontagne', lusinga: 'Donna Lusinga Parladolce', nessuno: 'Ser Nessuno', cerotto: "Fra' Cerotto", peppone: 'Peppone Calmapopolo',
  baldassarre: 'Baldassarre Strettadimano', gattone: 'Gattone Mangiatopi',
  spoletta: 'Donna Spoletta Filafitto', calcinaccio: 'Mastro Calcinaccio Tiramuri', usuraio: 'Aronne il Succhiadenaro', roffredo: 'Mastro Roffredo lo Scassaferri',
};

export const PERSONAGGI = {
  /** Taurinum: il raccolto della semina, in più */
  bertoldo: { raccolto: 0.25 },
  /** Mediolanum: il grano si vende a tanto in più, per al più tante misure per acro l'anno (senza tetto si comprerebbe per rivendere all'infinito) */
  ambrogio: { vendita: 0.15, perAcro: 20 },
  /** Verona: la macina rende di più */
  macinone: { macina: 0.06 },
  /** Ravenna: la quota di resa che la terra stanca non perde (0.75: 95% e 90% invece di 80% e 60%) */
  zappaterra: { riposo: 0.75 },
  /** Roma: la quota del grano chiesto dai borghi che manda il papa */
  abbondanzio: { quota: 0.1 },
  /** Beneventum: quante volte il presagio è giusto, e ogni quanti anni scaccia un imprevisto cattivo */
  malocchia: { giusto: 0.8, scongiuro: 5 },
  /**
   * Neapolis: un furto l'anno. Misure per abitante del borgo, al più per acro del ladro. Quante volte lo prendono: `scoperto` dove non
   * ha mai rubato, `vicino` se ha già rubato in un altro borgo della stessa città, `stesso` se ha già rubato lì; non si dimentica
   * mai. Preso in un borgo, il grano torna indietro e lui finisce nelle prigioni della città per `pena` anni; dall'anno dopo l'arresto
   * può evadere (`evasione`, una prova l'anno, da sé) o uscire pagando la `cauzione`, in scudi. `multa`, in volte il maltolto: solo per un
   * convoglio, dove non c'è una prigione
   */
  gennarone: { testa: 1.5, perAcro: 4.5, scoperto: 0.1, vicino: 0.2, stesso: 0.4, multa: 2, pena: 5, evasione: 1 / 6, cauzione: 25 },
  /** Barium: il grano si compra a tanto in meno, per al più tante misure per acro l'anno */
  centovele: { sconto: 0.12, perAcro: 20 },
  /** Panormus: in carestia i campi rendono a questa quota della strada fra la carestia e l'annata media */
  zampillo: { media: 0.7 },
  /** i soldati (e contro le orde tutta la difesa) valgono di più quando si difende la città */
  orlando: { difesa: 0.3 },
  /** quanto costano in meno consiglieri e sensali */
  lusinga: { sconto: 0.5 },
  /** le carte a rischio: arresto, complice che parla, doppio gioco del traditore; e i suoi traffici, in scudi per servo l'anno */
  nessuno: { arresto: 0.3, complice: 0.03, doppio: 0.1, traffici: 0.03 },
  /** la quota dei morti di peste che resta, e i nati in più ogni anno per servo */
  cerotto: { morti: 0.5, nati: 0.01 },
  /** quante rivolte restano, quanto danno fanno, e quanto pesano in meno sul popolo le sue gabelle */
  peppone: { rivolte: 0.5, danni: 0.5, gabelle: 0.05 },
  /** quanto pesa in meno il commerzio sulla fiducia dei mercanti (che con lui non rincarano il grano e non chiudono bottega) */
  baldassarre: { commerzio: 0.1 },
  /** i granai tengono di più; e i topi non mangiano niente */
  gattone: { capienza: 0.5 },
  /** gli opifici rendono di più */
  spoletta: { opifici: 0.25 },
  /** palazzo e granai costano di meno */
  calcinaccio: { sconto: 0.25 },
  /**
   * l'usura fissa sui suoi debiti (per cento); quella che pagano gli altri signori la incassa tutta lui. E alle rendite porta gli
   * interessi dei suoi prestiti: l'usura dell'anno su `quota` della rendita (usura 20%, quota 0.2: il 4% in più)
   */
  usuraio: { tasso: 4, quota: 0.2 },
  /** le opere delle ere costano meno scudi (il grano resta quello) */
  roffredo: { sconto: 0.5 },
};

/** Il signore ha questo personaggio. */
export const ha = (p: Player | undefined, id: PersonaggioId): boolean => p?.personaggio === id;

/** Nella partita con queste opzioni il sorteggiato serve a qualcosa. */
export function serve(id: PersonaggioId, o: Options, guerra: boolean): boolean {
  switch (id) {
    case 'orlando': return guerra || !!o.fazioni;
    case 'lusinga': return !!o.consigliere || !!o.sensale;
    case 'nessuno': return !!o.imprese || guerra;
    case 'cerotto': return !!o.borghi;
    case 'peppone': case 'baldassarre': return !!o.gabelle;
    case 'gattone': return !!o.granai;
    case 'roffredo': return !!o.ere;
    default: return true;
  }
}

/** I due in offerta: quello della città e un sorteggiato a caso fra i `liberi` (`r` da 0 a 1); solo il primo se non ne restano. */
export function offertaDi(feudo: number, liberi: readonly Sorteggiato[], r: number): PersonaggioId[] {
  const s = liberi[Math.min(liberi.length - 1, Math.floor(r * liberi.length))];
  return [PERSONAGGIO_DEL_FEUDO[feudo], ...(s ? [s] : [])];
}

// ---------------------------------------------------------------- i piccoli conti

/** Quota del raccolto che rende la terra (`base`: SEMINA.terra) col personaggio del signore. */
export const terraCon = (id: PersonaggioId | undefined, base: number) => (id === 'zappaterra' ? 1 - (1 - base) * (1 - PERSONAGGI.zappaterra.riposo) : base);

/** Misure che quest'anno hanno ancora il prezzo di favore (Ambrogio vende, Centovele compra); `usate`: quelle già trattate. */
export function misureDiFavore(p: Player, verso: 'sell' | 'buy', usate = 0): number {
  const x = verso === 'sell' ? PERSONAGGI.ambrogio : PERSONAGGI.centovele;
  return ha(p, verso === 'sell' ? 'ambrogio' : 'centovele') ? Math.max(0, Math.floor(Math.max(0, p.acri) * x.perAcro) - usate) : 0;
}
/** Scudi guadagnati in più (vendendo) o risparmiati (comprando) su `qty` misure a `prezzo`. */
export const favore = (p: Player, verso: 'sell' | 'buy', qty: number, prezzo: number, usate = 0): number =>
  (Math.min(qty, misureDiFavore(p, verso, usate)) * prezzo * (verso === 'sell' ? PERSONAGGI.ambrogio.vendita : PERSONAGGI.centovele.sconto)) / 1000;

/** Gli interessi dell'usuraio sulla rendita dell'anno, con l'usura dell'anno (per cento, quella piena: non il suo tasso di favore). */
export const interessiUsuraio = (rendita: number, usura: number) => Math.floor(((Math.max(0, rendita) * Math.max(0, usura)) / 100) * PERSONAGGI.usuraio.quota);

/** Il bottino di Gennarone in un borgo con tanti abitanti. */
export const bottinoLadri = (abitanti: number, acri: number) => Math.floor(Math.min(abitanti * PERSONAGGI.gennarone.testa, acri * PERSONAGGI.gennarone.perAcro));

/** Un borgo derubato: chi è stato (assente: non si sa) e quanto. */
export interface Derubato { qty: number; q: number; da?: number; /** il ladro è stato preso ed è nelle prigioni del signore del borgo */ preso?: true }

/** Gennarone in prigione: nella città del signore `signore`, preso a `borgo` nell'anno `q`. */
export interface Cella { signore: number; borgo: string; q: number }

/**
 * Dove Gennarone è in prigione (null: libero). Scontata la pena (`pena` anni dall'arresto) esce da solo; se il signore che lo teneva è
 * caduto, le prigioni si aprono.
 */
export function prigioniero(st: { players: readonly Player[]; q: number }, p: Player): Cella | null {
  const c = ha(p, 'gennarone') ? p.cella : undefined;
  return c && st.q < c.q + PERSONAGGI.gennarone.pena && st.players[c.signore] && st.players[c.signore].caduto === undefined ? c : null;
}

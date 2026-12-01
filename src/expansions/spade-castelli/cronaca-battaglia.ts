/**
 * Il cronista della battaglia: un racconto truculento (e un po' comico) che accompagna la scena di fine anno.
 * Le frasi vengono da un campionario, scelte secondo come è andata: vittoria o sconfitta, catapulte, mura crollate,
 * servi uccisi, bottino, feudo caduto, traditore, assedio. La scelta dipende solo dalla battaglia (anno, signori,
 * assalto), così ridisegnando la pagina il racconto non cambia. Solo colore: i numeri sono quelli della battaglia.
 */
import { FEUDI } from '../../domain/rank';
import type { Player } from '../../domain/types';
import type { WarResult } from './rules';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/**
 * Segnaposti: {A} e {D} l'assalitore e il difensore (il nome), {L} il luogo della battaglia, {a} e {d} i caduti
 * dei due eserciti, {s} i servi uccisi; {oA}/{oD} la desinenza (o/a) e {luiD}/{luiA} il pronome (lo/la) del signore.
 */
type Frase = string;

/** L'assalitore vince: la carneficina. */
const STRAGE: readonly Frase[] = [
  'Teste mozzate volano oltre le mura come palle di stracci, e i corvi di {L} banchettano per una settimana.',
  "Le schiere di {A} sfondano la porta con un ariete di quercia: dietro, i difensori scappano chi in camicia e chi senza.",
  'Il fossato di {L} si riempie fino all\'orlo: alla fine lo si attraversa a piedi, camminando sui caduti.',
  'Un fabbro di {L} difende la sua bottega a martellate, finché un\'ascia non gli apre l\'elmo, e la testa con lui.',
  'Gli uomini di {A} entrano in città cantando, con le lance ancora rosse e le barbe incrostate di sangue.',
  'Si combatte strada per strada; nella piazza del mercato il sangue scorre nei canali di scolo insieme al vino delle botti sfondate.',
  'Braccia, gambe e orecchie restano sparse sulle scale delle mura: i cani del borgo non hanno mai mangiato così bene.',
];

/** L'assalitore vince: il signore difensore se la cava (o quasi). */
const FUGA_DIFENSORE: readonly Frase[] = [
  '{D} è scappat{oD} dalla porta di dietro, difes{oD} dalle guardie, con il mantello al rovescio e una scarpa sola.',
  '{D} si è salvat{oD} nascost{oD} in un carro di letame, e i suoi soldati giurano di non aver sentito niente.',
  '{D} si è chius{oD} nella torre più alta con le guardie del corpo, e di lassù ha guardato saccheggiare la sua città.',
  'Le guardie hanno portato via {D} di peso, mentre urlava ordini che nessuno ascoltava più.',
  '{D} ha giurato vendetta dall\'alto delle mura, poi ha visto arrivare le scale ed è sparit{oD} giù per le cantine.',
];

/** Il popolo travolto. */
const POPOLO: readonly Frase[] = [
  'La gente di {L} corre a rifugiarsi in chiesa urlando; i più lenti restano nelle strade. Fra i servi si contano {s} morti.',
  'Le madri nascondono i bambini nei pozzi e nei granai; i maiali, scappati dai recinti, scorrazzano fra i cadaveri. {s} servi non vedranno l\'alba.',
  'Un vecchio servo giura di aver visto il diavolo cavalcare con gli assalitori, e a {L} nessuno se la sente di dargli torto: {s} morti fra la sua gente.',
  'Per tre notti a {L} nessuno dorme: dalle macerie salgono ancora i lamenti dei feriti. I servi caduti sono {s}.',
];

/** Il bottino. */
const BOTTINO: readonly Frase[] = [
  'I carri del bottino partono carichi fino a scricchiolare; uno si sfascia per strada e i soldati si prendono a pugni per i sacchi.',
  'Gli uomini di {A} si portano via tutto: il grano, gli scudi, le pentole e perfino la campana della cappella.',
  'Un sergente di {A} torna a casa con tre galline legate alla cintura e un forziere che non riesce a sollevare.',
];

/** L'assalto fallisce: la difesa. */
const DIFESA: readonly Frase[] = [
  'Dagli spalti di {L} piovono olio bollente, pietre e vasi da notte: gli assalitori ripiegano fumanti e puzzolenti.',
  'Le scale degli assalitori vengono respinte con le forche: uomini e scale finiscono insieme nel fossato, con un tonfo solo.',
  'Gli arcieri di {L} tirano finché hanno frecce, poi tirano tegole, poi sgabelli. Basta e avanza.',
  'Il fossato di {L} si riempie dei soldati di {A}: le rane, dicono, non gracidano più per un mese.',
  'Una testa mozzata viene rilanciata oltre il fossato con una fionda: è la risposta di {L} all\'ambasciatore di {A}.',
  'Le donne di {L} salgono sulle mura con i mestoli e l\'acqua bollente dei bucati: gli assalitori non dimenticheranno quel bagno.',
];

/** L'assalto fallisce: il signore assalitore se ne va. */
const FUGA_ASSALITORE: readonly Frase[] = [
  '{A} ha ordinato la ritirata da dietro una collina, ben lontan{oA} dalle frecce, difes{oA} dalle sue guardie.',
  '{A} è scappat{oA} al galoppo con le guardie del corpo; lo stendardo è rimasto nel fango, e ora adorna la sala di {D}.',
  'Si racconta che {A} abbia perso l\'elmo, il cavallo e la dignità nello stesso pomeriggio.',
  'Le guardie di {A} {luiA} hanno trascinat{oA} via dal campo mentre ancora gridava «All\'assalto!» a un esercito che non c\'era più.',
];

const CATAPULTE: readonly Frase[] = [
  'Le catapulte tirano massi, carcasse di vacca e alveari: a {L} nessuno sa più se scappare dalle pietre o dalle api.',
  'Un masso delle catapulte centra il campanile: la campana suona da sola un\'ultima volta e rotola giù nella piazza.',
  'Le catapulte lanciano oltre le mura le teste dei prigionieri: un messaggio che a {L} tutti capiscono al volo.',
];

const MURA: readonly Frase[] = [
  'Una cerchia di mura crolla con un boato che si sente fino al mare; sotto le pietre restano difensori, muli e galline.',
  'Le mura si aprono come una pagnotta rafferma: dalla breccia entra la polvere, e dietro la polvere le spade.',
];

const CADUTA: readonly Frase[] = [
  '{L} brucia per tre giorni; il fumo si vede dai feudi vicini, e nessuno ha il coraggio di chiedere notizie.',
  'Lo stendardo di {D} viene calpestato nel fango e poi usato come straccio per pulire le spade.',
  'Del palazzo di {D} restano quattro muri anneriti e un cane che abbaia alle rovine.',
];

const TRADITORE: readonly Frase[] = [
  'Nella notte una porta si apre senza un cigolio: qualcuno, dentro {L}, era stato pagato bene.',
];

const ASSEDIO: readonly Frase[] = [
  'Dentro {L} si mangiano topi e cuoio bollito, ma l\'esercito nemico resta accampato sotto le mura.',
  'Gli assedianti piantano le tende e scavano latrine: non hanno nessuna fretta di andarsene.',
];

const CADUTI: readonly Frase[] = [
  'Sul campo restano {a} uomini di {A} e {d} di {D}: i becchini di {L} chiederanno il doppio.',
  'Alla conta dei morti, {a} per {A} e {d} per {D}. Le vedove si conteranno l\'anno prossimo.',
  '{a} caduti fra le schiere di {A}, {d} fra quelle di {D}; i corvi non fanno distinzioni.',
];

/** Un numero a sorte, sempre lo stesso per la stessa battaglia e lo stesso campionario. */
function seme(w: WarResult, sale: number): number {
  let x = (w.q * 7919 + w.attacker * 104729 + w.defender * 1299709 + (w.round ?? 1) * 15485863 + sale * 2654435761) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x45d9f3b) >>> 0;
  x ^= x >>> 16;
  return x >>> 0;
}
const scegli = (w: WarResult, pool: readonly Frase[], sale: number) => pool[seme(w, sale) % pool.length];

/** Nel racconto i signori si chiamano per nome (il titolo è nell'intestazione: "gli uomini di Ugo", non "di conte Ugo"). */
const nome = (p: Player) => esc(p.name);

function riempi(f: Frase, w: WarResult, ps: Player[]): string {
  const A = ps[w.attacker], D = ps[w.defender];
  const o = (p: Player) => (p.gender === 6 ? 'a' : 'o');
  return f
    .replace(/\{oA\}/g, o(A)).replace(/\{oD\}/g, o(D))
    .replace(/\{luiA\}/g, A.gender === 6 ? 'la' : 'lo').replace(/\{luiD\}/g, D.gender === 6 ? 'la' : 'lo')
    .replace(/\{A\}/g, `<b>${nome(A)}</b>`).replace(/\{D\}/g, `<b>${nome(D)}</b>`)
    .replace(/\{L\}/g, FEUDI[D.feudo] ?? '')
    .replace(/\{a\}/g, n(w.attackerLost)).replace(/\{d\}/g, n(w.defenderLost)).replace(/\{s\}/g, n(w.serviLost + (w.bombard ?? 0)));
}

/** Quante frasi al più racconta il cronista, prima della conta dei morti. */
export const FRASI_MAX = 4;

/** Il racconto del cronista: da tre a cinque frasi, come HTML. */
export function cronacaBattaglia(w: WarResult, ps: Player[]): string[] {
  // [importanza, frase], nell'ordine del racconto: se sono troppe restano le più importanti
  const frasi: [number, Frase][] = [];
  if (w.tradito) frasi.push([5, scegli(w, TRADITORE, 1)]);
  if (w.cat) frasi.push([2, scegli(w, CATAPULTE, 2)]);
  if (w.win) {
    frasi.push([9, scegli(w, STRAGE, 3)]);
    if (w.rings) frasi.push([3, scegli(w, MURA, 4)]);
    if (w.serviLost + (w.bombard ?? 0) > 0) frasi.push([6, scegli(w, POPOLO, 5)]);
    if (w.fell) frasi.push([8, scegli(w, CADUTA, 6)]);
    else frasi.push([8, scegli(w, FUGA_DIFENSORE, 7)]);
    if (!w.fell && (w.scudi || w.grano)) frasi.push([4, scegli(w, BOTTINO, 8)]);
    if (w.siege && !w.fell) frasi.push([1, scegli(w, ASSEDIO, 9)]);
  } else {
    frasi.push([9, scegli(w, DIFESA, 10)]);
    if (w.bombard) frasi.push([4, scegli(w, POPOLO, 5)]);
    frasi.push([8, scegli(w, FUGA_ASSALITORE, 11)]);
    if (w.siege) frasi.push([1, scegli(w, ASSEDIO, 9)]);
  }
  const soglia = frasi.map(([k]) => k).sort((a, b) => b - a)[FRASI_MAX - 1] ?? 0;
  const scelte = frasi.filter(([k]) => k >= soglia).slice(0, FRASI_MAX).map(([, f]) => f);
  return [...scelte, scegli(w, CADUTI, 12)].map(f => riempi(f, w, ps));
}

/** Tutte le frasi del campionario (per il provino e i test). */
export const CAMPIONARIO = { STRAGE, FUGA_DIFENSORE, POPOLO, BOTTINO, DIFESA, FUGA_ASSALITORE, CATAPULTE, MURA, CADUTA, TRADITORE, ASSEDIO, CADUTI };

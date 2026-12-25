/**
 * LE IMPOSTAZIONI: tutti i numeri della taratura che si possono cambiare dalla pagina iniziale (pulsante Settings).
 *
 * Tre livelli di valori:
 * - del codice: quelli scritti nei sorgenti (RENDITA in economy.ts, combat_config.json, le costanti di events.ts...);
 * - del disco: quelli del codice con sopra impostazioni.json, qui accanto, che il pulsante "Salva in modo permanente"
 *   riscrive (solo col server di sviluppo, npm run dev: vite.config.ts). Il file tiene solo i valori diversi dal codice;
 *   {} = tutto come nel codice. "Reset" riporta la finestra a questi valori;
 * - della partita: "Applica" li cambia solo per la partita che si comincia; la partita li ricorda (GameState.taratura,
 *   le sole differenze dal disco) e li rimette quando la si riprende.
 *
 * I valori si cambiano sul posto: le tabelle (oggetti) campo per campo, le costanti semplici col loro REGOLABILI.
 * Per aggiungere un parametro: un oggetto esportato va in `tabella(...)`; una costante semplice diventa `export let`
 * e va nel REGOLABILI del suo modulo, poi in `scalari(...)`. Non serve altro: la finestra si costruisce da qui.
 * Attenzione alle costanti calcolate da altre al caricamento (es. CATAPULT_MAX = MURA_MAX * ...): non seguirebbero.
 */
import DISCO from './impostazioni.json';
import { BORGHI } from '../domain/borghi';
import { PERSONAGGI } from '../domain/personaggi';
import { FELLONI } from '../domain/felloni';
import { SEMINA } from '../domain/semina';
import { RENDITA } from '../domain/economy';
import { GRANO } from '../domain/gabelle';
import { ABILITA, EVENTS, REGOLABILI as EVENTI } from '../domain/events';
import { REGOLABILI as FATTI } from '../domain/fatti';
import { CAMPO, CAMPO_FAZIONE, FACTION_STRENGTH, PACT_YEARS, REGOLABILI as FAZ } from '../domain/fazioni';
import { ARIETE, CAMPALE, CAVALLERIA, CAVALLO, COMBAT, FORMAZIONI, FORTUNA, ONDATE, PERDITE, PIETRE, RESA, RESTAURO, RICOSTRUZIONE, SCHERMAGLIA, REGOLABILI as SIM } from '../battaglia/sim';
import { FAZIONI, RITORSIONE } from '../battaglia/fazioni';
import { BRIGANTI } from '../battaglia/briganti';
import { CONSIGLIERE } from '../battaglia/consigliere';
import { REGISTA } from '../battaglia/regista';
import { TABELLA } from '../battaglia/tabella';
import { RESA_GUERRA } from '../domain/resa';
import { REGOLABILI as SPADE } from '../expansions/spade-castelli/rules';
import { GESTA } from '../domain/gesta/gesta';

export type Valore = number | boolean;
/** chiave del parametro → valore */
export type Valori = Record<string, Valore>;

export interface Parametro {
  /** `gruppo/percorso`: la chiave in impostazioni.json e in GameState.taratura */
  chiave: string;
  gruppo: string;
  /** come si chiama nel codice (NOME o NOME.campo) */
  nome: string;
  nota?: string;
  /** il valore scritto nel codice */
  codice: Valore;
  get(): Valore;
  set(v: Valore): void;
}

export interface Gruppo { id: string; titolo: string; nota?: string; parametri: Parametro[] }
export interface Sezione { id: string; titolo: string; gruppi: Gruppo[] }

export const SEZIONI: Sezione[] = [];
export const PARAMETRI: Parametro[] = [];
const PER_CHIAVE = new Map<string, Parametro>();

let sezione: Sezione;
const apriSezione = (id: string, titolo: string) => SEZIONI.push((sezione = { id, titolo, gruppi: [] }));

function gruppo(id: string, titolo: string, nota?: string): Gruppo {
  let g = sezione.gruppi.find(x => x.id === id);
  if (!g) sezione.gruppi.push((g = { id, titolo, nota, parametri: [] }));
  return g;
}

function aggiungi(g: Gruppo, nome: string, get: () => Valore, set: (v: Valore) => void, nota?: string): void {
  const p: Parametro = { chiave: `${g.id}/${nome}`, gruppo: g.id, nome, nota, codice: get(), get, set };
  if (PER_CHIAVE.has(p.chiave)) throw new Error(`impostazione doppia: ${p.chiave}`);
  PER_CHIAVE.set(p.chiave, p);
  PARAMETRI.push(p);
  g.parametri.push(p);
}

/**
 * Tutti i numeri (e i sì/no) di un oggetto, anche annidati e negli array, sotto il nome `nome`. `escludi`: i campi da
 * lasciare fuori (es. 'colore'), per nome o per percorso intero.
 */
function tabella(g: Gruppo, nome: string, obj: object, note: Record<string, string> = {}, escludi: string[] = []): void {
  const giu = (o: Record<string, unknown>, percorso: string) => {
    for (const k of Object.keys(o)) {
      const p = percorso ? `${percorso}.${k}` : k;
      if (escludi.includes(k) || escludi.includes(p)) continue;
      const v = o[k];
      if (typeof v === 'number' || typeof v === 'boolean') aggiungi(g, `${nome}.${p}`, () => o[k] as Valore, x => { o[k] = x; }, note[p]);
      else if (v && typeof v === 'object') giu(v as Record<string, unknown>, p);
    }
  };
  giu(obj as Record<string, unknown>, '');
}

/** Le costanti semplici di un modulo, dal suo REGOLABILI (getter e setter). */
function scalari<T extends Record<string, number>>(g: Gruppo, acc: T, note: Partial<Record<keyof T, string>>, solo?: (keyof T)[]): void {
  for (const k of (solo ?? (Object.keys(acc) as (keyof T)[]))) aggiungi(g, String(k), () => acc[k], v => { (acc as Record<keyof T, number>)[k] = Number(v); }, note[k]);
}

const pick = <T extends Record<string, number>>(_acc: T, ...k: (keyof T)[]) => k;

// ================================================================ ECONOMIA

apriSezione('economia', 'Economia');
tabella(gruppo('rendita', 'Rendita maggiorata', "Per un avvio più svelto: moltiplica tutte le voci della rendita annua (bevere, macina, mercati, opifici) e il grano venduto. 1 = come nel listato originale. Non vale con le regole del listato (ORIGINAL_OPTIONS)."), 'RENDITA', RENDITA, {
  moltiplicatore: '1 = la rendita del listato; 1.1 = +10%',
});
tabella(gruppo('grano', 'Granai e mercato del grano', 'Tarati perché in una partita al Regno capitino in media due anni di magra, in cui non c\'è grano per il popolo e per i borghi affamati insieme. Non vale con le regole del listato (ORIGINAL_OPTIONS).'), 'GRANO', GRANO, {
  perAcro: 'capienza dei granai, misure per acro (50 fino al 2026-12-21)', 'offerta.inizio': 'quota del raccolto in vendita nel 900 (1 = tutto)', 'offerta.fine': 'quota del raccolto in vendita dopo gli anni qui sotto', 'offerta.anni': 'anni in cui la quota passa dall\'inizio alla fine',
});
tabella(gruppo('semina', 'La semina', 'Quanta semente va nei campi, quanto rende ogni misura nelle tre annate, quanto si stanca la terra e quante volte Frate Anselmo indovina.'), 'SEMINA', SEMINA, {
  base: 'misure di semente fisse, qualunque siano gli acri', perAcro: 'misure di semente in più per acro', alPiu: 'al più tante misure di semente per acro (conta solo nei feudi piccolissimi)', presagio: 'quante volte il presagio è giusto (0.6 = 60%)',
  'terra.0': 'resa della terra fresca', 'terra.1': 'resa della terra stanca (seminata un anno di fila)', 'terra.2': 'resa della terra sfinita (due anni o più)',
});
tabella(gruppo('felloni', 'I felloni', 'I sabotatori al servizio segreto dei signori, il Bargello e i gendarmi. 0.1 = 10%.'), 'FELLONI', FELLONI, {
  dal: 'anno in cui arrivano, uno a ogni signore (4 = 904)', citta: 'città da controllare, almeno', danno: 'danno di un colpo, in quote della rendita della vittima', minimo: 'danno minimo, in scudi', resta: 'parte del danno che resta anche prendendo tutti i bersagli',
  protezione: 'anni di pace della città colpita', scontento: 'Arringo: umore del popolo sotto cui lo ascoltano', taglia: 'taglia di partenza, in scudi', crescita: 'di quanto cresce la taglia a ogni colpo, in volte il danno',
  'bargello.anni': 'una missione del Bargello ogni tanti anni', 'bargello.costo': 'costo del Bargello, in quote della taglia', 'bargello.minimo': 'costo minimo del Bargello', 'bargello.voce': 'quante volte, nella città giusta, il padrone lo viene a sapere',
  spese: 'accusa sbagliata: quota della taglia da pagare', 'vendita.colpi': 'colpi dopo i quali il re lo compra', 'vendita.quota': 'quota della taglia che paga il re', scoperto: 'quante volte, colpendo chi è in pace o alleato, si rompe l\'accordo (al secondo colpo sempre)', 'notizie.quota': 'quante volte chi torna senza aver colpito porta una notizia', 'notizie.vera': 'quante volte è vera una voce su un altro fellone', pena: 'anni di prigione, e anni senza un altro fellone per chi lo ha venduto', 'attesa.min': 'preso dai gendarmi: anni prima di riceverne un altro, da', 'attesa.max': 'preso dai gendarmi: anni prima di riceverne un altro, fino a',
});
tabella(gruppo('personaggi', 'I personaggi', 'Quanto vale ogni personaggio: 0.1 = 10%. I primi nove sono quelli delle città, gli altri si sorteggiano.'), 'PERSONAGGI', PERSONAGGI, {
  'bertoldo.raccolto': 'Bertoldo: raccolto della semina in più', 'ambrogio.vendita': 'Ambrogio: prezzo in più vendendo grano', 'ambrogio.perAcro': 'Ambrogio: misure per acro l\'anno a quel prezzo',
  'macinone.macina': 'Macinone: macina in più', 'zappaterra.riposo': 'Zappaterra: quota di resa che la terra stanca non perde', 'abbondanzio.quota': 'Abbondanzio: quota del grano chiesto dai borghi che manda il papa',
  'malocchia.giusto': 'Malocchia: quante volte il presagio è giusto', 'malocchia.scongiuro': 'Malocchia: ogni quanti anni scaccia un imprevisto',
  'gennarone.testa': 'Gennarone: misure rubate per abitante del borgo', 'gennarone.perAcro': 'Gennarone: al più tante misure per acro del ladro', 'gennarone.scoperto': 'Gennarone: quante volte lo prendono dove non ha mai rubato', 'gennarone.vicino': 'Gennarone: quante volte se ha già rubato in un borgo vicino', 'gennarone.stesso': 'Gennarone: quante volte se ha già rubato nello stesso borgo',
  'gennarone.multa': 'Gennarone: la multa per un convoglio, in volte il valore del maltolto', 'gennarone.pena': 'Gennarone: anni di prigione', 'gennarone.evasione': 'Gennarone: quante volte l\'anno evade di prigione', 'gennarone.cauzione': 'Gennarone: scudi della cauzione',
  'centovele.sconto': 'Centovele: sconto comprando grano', 'centovele.perAcro': 'Centovele: misure per acro l\'anno a quel prezzo', 'zampillo.media': 'Zampillo: quanto la carestia si avvicina all\'annata media (0 - 1)',
  'orlando.difesa': 'Orlando: forza in più in difesa', 'lusinga.sconto': 'Lusinga: sconto su consiglieri e sensali',
  'nessuno.arresto': 'Ser Nessuno: rischio d\'arresto nelle imprese temerarie', 'nessuno.complice': 'Ser Nessuno: rischio l\'anno che un complice parli', 'nessuno.doppio': 'Ser Nessuno: rischio che il traditore faccia il doppio gioco', 'nessuno.traffici': 'Ser Nessuno: scudi l\'anno per servo, dai suoi traffici',
  'cerotto.morti': 'Cerotto: quota dei morti di peste che resta', 'cerotto.nati': 'Cerotto: nati in più l\'anno, per servo', 'peppone.rivolte': 'Peppone: quota delle rivolte che resta', 'peppone.danni': 'Peppone: quota del danno che resta', 'peppone.gabelle': 'Peppone: quanto pesano in meno bevere e macina sul popolo',
  'baldassarre.commerzio': 'Baldassarre: quanto pesa in meno il commerzio sulla fiducia', 'gattone.capienza': 'Gattone: capienza dei granai in più',
  'spoletta.opifici': 'Spoletta: rendita degli opifici in più', 'calcinaccio.sconto': 'Calcinaccio: sconto su palazzo e granai', 'usuraio.tasso': 'L\'usuraio: usura fissa sui debiti del suo signore, per cento', 'usuraio.quota': 'L\'usuraio: quota della rendita su cui porta l\'usura dell\'anno', 'roffredo.sconto': 'Roffredo: sconto sugli scudi delle opere delle ere',
});
{
  const g = gruppo('borghi', 'I borghi vicini', 'Quanto crescono i borghi, quanto pagano di vassallaggio da conte in su, quanti uomini chiedono per un anno e quanto li pagano.');
  aggiungi(g, 'BORGHI.vassallaggio', () => BORGHI.vassallaggio, v => { BORGHI.vassallaggio = Number(v); }, 'vassallaggio: quota di quello di un altro signore (0.5 = la metà)');
  tabella(g, 'BORGHI.anime', BORGHI.anime, {
    buona: 'crescita nelle annate abbondanti (0.05 = +5%)', media: 'crescita nelle annate medie', carestia: 'carestia senza il vostro grano', sfamato: 'carestia con tutto il grano chiesto',
    peste: "l'anno della peste", lavoro: 'in più, con tutti gli uomini chiesti', min: 'abitanti minimi (volte quelli del 900)', max: 'abitanti massimi (volte quelli del 900)',
  });
  tabella(g, 'BORGHI.lavoro', BORGHI.lavoro, {
    'chance.buona': 'annata abbondante: probabilità che chieda uomini', 'chance.media': 'annata media: probabilità', 'chance.carestia': 'carestia: probabilità',
    'paga.buona': 'annata abbondante: scudi a testa', 'paga.media': 'annata media: scudi a testa', 'paga.carestia': 'carestia: scudi a testa',
    'uomini.0': 'uomini chiesti, da (quota degli abitanti)', 'uomini.1': 'uomini chiesti, fino a', grazie: 'gratitudine per uomo, in misure', peste: 'quota che muore se arriva la peste',
  });
}

// ================================================================ BATTAGLIE

apriSezione('battaglie', 'Battaglie');
{
  const g = gruppo('forza', 'Forza delle orde (gioco)', 'Quanti uomini portano le fazioni e come si decide la battaglia quando non è animata.');
  scalari(g, FAZ, {
    HORDE_BASE: "uomini di un'orda al primo anno",
    HORDE_GROWTH: "crescita annua dell'orda fino al 916 (1.12 = +12% l'anno)",
    HORDE_GROWTH_DOPO: "crescita annua dell'orda dopo il 916",
    BOTTINO_PER_NEMICO: "bottino di una vittoria: scudi per ogni uomo dell'orda",
    SERVO_VALUE: 'quanto vale un servo armato rispetto a un soldato nemico',
    MIN_WIN: 'probabilità di vittoria minima',
    MAX_WIN: 'probabilità di vittoria massima',
    RESA_SOVRAPPIU: 'la resa sul campo costa la richiesta di prima più questa parte',
    CIGNO_MULT: "il grande esercito: quante volte un'orda normale",
    CIGNO_LOOT: 'il grande esercito: quante volte il bottino',
  }, pick(FAZ, 'HORDE_BASE', 'HORDE_GROWTH', 'HORDE_GROWTH_DOPO', 'BOTTINO_PER_NEMICO', 'SERVO_VALUE', 'MIN_WIN', 'MAX_WIN', 'RESA_SOVRAPPIU', 'CIGNO_MULT', 'CIGNO_LOOT'));
  tabella(g, 'FACTION_STRENGTH', FACTION_STRENGTH);
  tabella(g, 'CAMPO', CAMPO, { base: 'battaglie animate: uomini in campo nel 900', crescita: 'crescita annua degli uomini in campo', guarnigione: 'oltre questa parte dei loro uomini, i soldati del fortino li fanno venire in forze', rinforzo: 'rinforzi per ogni parte in più', massimo: 'rinforzi al massimo (0.6 = +60%)' });
  tabella(g, 'CAMPO_FAZIONE', CAMPO_FAZIONE);
}
{
  const g = gruppo('assalto', "L'assalto alla città (battaglia animata)", 'I tempi del saccheggio, la schermaglia, le macchine, la cavalleria, la resa.');
  scalari(g, SIM, {
    ARCIERI_GUERRA: 'la parte di arcieri in una schiera di guerra',
    DURATA: 'secondi prima del tramonto (fine della battaglia)',
    PRESA: 'secondi da tenere la piazza per cominciare il saccheggio',
    ONDATA: "secondi di un'ondata di saccheggio",
    PAUSA: "pausa fra un'ondata e l'altra (secondi)",
    POCHI: 'il computer esce in schermaglia solo sotto questa disperazione',
    DIETRO: 'tessere fra i fanti e gli arcieri mandati con loro',
  }, pick(SIM, 'ARCIERI_GUERRA', 'DURATA', 'PRESA', 'ONDATA', 'PAUSA', 'POCHI', 'DIETRO'));
  tabella(g, 'ONDATE', ONDATE, { 0: 'parte del bottino della 1ª ondata', 1: '2ª ondata', 2: '3ª ondata' });
  tabella(g, 'SCHERMAGLIA', SCHERMAGLIA);
  tabella(g, 'CAVALLO', CAVALLO, { vel: 'velocità a cavallo', danno: 'danno in più', carica: 'il primo colpo in mischia vale tante volte' });
  tabella(g, 'CAVALLERIA', CAVALLERIA);
  tabella(g, 'ARIETE', ARIETE);
  tabella(g, 'PERDITE', PERDITE, { scambio: 'perdite minime per ogni nemico ucciso' });
  tabella(g, 'PIETRE', PIETRE, { danno: 'danno del trabucco sugli uomini' });
  tabella(g, 'FORTUNA', FORTUNA);
  tabella(g, 'FORMAZIONI', FORMAZIONI);
  tabella(g, 'RESA', RESA);
  tabella(g, 'RESA_GUERRA', RESA_GUERRA, { servo: 'la resa fra signori: quanti scudi vale un servo', soldato: 'la resa fra signori: quanti scudi vale un soldato' });
}
tabella(gruppo('campale', 'Il campo aperto', 'La schiera di chi difende fuori dalle mura.'), 'CAMPALE', CAMPALE);
{
  const g = gruppo('danni', 'Danni e ricostruzione', 'Il conto delle distruzioni dopo la battaglia, in scudi.');
  tabella(g, 'RICOSTRUZIONE', RICOSTRUZIONE);
  tabella(g, 'RESTAURO', RESTAURO);
  scalari(g, SIM, { RINCARO: 'rincaro della ricostruzione', RACCOLTO: 'raccolto perso per zolla di campo bruciata' }, pick(SIM, 'RINCARO', 'RACCOLTO'));
}
{
  const g = gruppo('fazioni-campo', 'Le fazioni sul campo', 'Come viene ciascuna fazione: arcieri, cavalli, macchine, quante perdite regge, pazienza, ondate di bottino.');
  tabella(g, 'FAZIONI', FAZIONI, {}, ['colore', 'aspetto', 'strategia']);
  tabella(g, 'RITORSIONE', RITORSIONE);
}
tabella(gruppo('briganti', 'I briganti', 'La banda (da quanti a quanti), gli arcieri, i servi che si armano per ogni brigante.'), 'BRIGANTI', BRIGANTI, {}, ['colore']);
{
  const g = gruppo('consigliere', 'Il consigliere di guerra', 'Quando grida gli ordini, e i tempi del regista.');
  tabella(g, 'CONSIGLIERE', CONSIGLIERE, { anticipo: "tessere dal nemico a cui consiglia l'attacco" }, ['priorita', 'correggi', 'correzioni', 'fissa']);
  tabella(g, 'REGISTA', REGISTA);
}
for (const k of Object.keys(COMBAT) as (keyof typeof COMBAT)[]) {
  const v = COMBAT[k];
  const g = gruppo(`motore-${k}`, `Motore: ${k}`, 'combat_config.json, il motore del combattimento (combat-engine.md).');
  if (typeof v === 'object') tabella(g, `COMBAT.${k}`, v as object);
  else aggiungi(g, `COMBAT.${k}`, () => COMBAT[k] as Valore, x => { (COMBAT as Record<string, unknown>)[k] = x; });
}
tabella(gruppo('tabella', 'Battaglia campale a tabella', 'Il modello a tabella del campo aperto (tabella.ts).'), 'TABELLA', TABELLA);
scalari(gruppo('spade', 'Spade e Castelli: la guerra', "Solo con l'espansione Spade e Castelli: soldati, mura, assedi, bottino, briganti."), SPADE, {
  SOLDO: 'soldo annuo per soldato',
  SOLDIER_VS_HORDE: "forza di un soldato contro le orde (in nemici)",
  WALL_VS_HORDE: "difesa in più per cerchia di mura contro le orde",
  MILITIA: 'servi come milizia: quanto vale un servo',
  VOLUNTEERS: "servi che ogni anno accettano d'arruolarsi",
  VOLUNTEERS_WAR: 'volontari con la guerra in vista',
  LEVY_STRENGTH: "forza della leva nell'anno dell'arruolamento",
  WALL_MEN: 'difensori che vale ogni cerchia di mura',
  WALL_BONUS: 'difesa in più per cerchia (0.5 = +50%)',
  BOMBARD_KILL: 'servi uccisi dalle catapulte in più, per coppia',
  LOOT_SCUDI: 'bottino in scudi per superstite',
  LOOT_GRANO: 'bottino in grano per superstite',
  SIEGE_KILL: 'assedio: servi uccisi a ogni vittoria',
  SIEGE_BURN: 'assedio: grano bruciato a ogni vittoria',
  SIEGE_ATTRITION: "assedio: malattia nel campo, all'anno",
  MARCH_SICKNESS: 'malattia al ritorno, per anno di viaggio',
  CAPITANO_FORZA: "il capitano resta all'assedio se ha tante volte la difesa",
  BRIGAND_TAX: 'rendite sottratte dai briganti',
  BRIGAND_PAY_TESTA: 'riscatto dei briganti: scudi per ogni uomo della banda',
  BRIGAND_PAY_TESORO: 'riscatto dei briganti: o questa quota del tesoro, se è di più',
  BRIGAND_BAND: 'briganti accampati nel feudo di un messere',
  BRIGAND_BAND_RANGO: 'briganti accampati in più a ogni grado di rango',
});

// ================================================================ IMPREVISTI

apriSezione('imprevisti', 'Imprevisti');
{
  const g = gruppo('mazzo', 'Il mazzo degli imprevisti', 'Quanto spesso arrivano e quanto pesano gli imprevisti del listato.');
  scalari(g, EVENTI, {
    PESO_CHANCE: 'probabilità a turno di ogni punto di peso (1/30 = 3,3%)',
    CLOACA_DAL: 'la cloaca romana si rompe solo da questo anno',
    INIZIO_MITE_SCUDI: 'inizio mite: scudi massimi che la sorte sposta per volta',
  }, pick(EVENTI, 'PESO_CHANCE', 'CLOACA_DAL', 'INIZIO_MITE_SCUDI'));
  for (const e of EVENTS) {
    const ef = e.effect as { amount?: number; percent?: number };
    if (typeof ef.amount === 'number') aggiungi(g, `EVENTS.${e.id}.amount`, () => ef.amount!, v => { ef.amount = Number(v); }, `${e.title}: scudi`);
    if (typeof ef.percent === 'number') aggiungi(g, `EVENTS.${e.id}.percent`, () => ef.percent!, v => { ef.percent = Number(v); }, `${e.title}: % dei servi`);
  }
}
{
  const g = gruppo('citta', 'Imprevisti da fermare nella città', 'Rivolta, alluvione, incendio, cavallette e ciambellano: quanti bersagli, quanti secondi, quanto danno resta; i bot riescono una volta su ...');
  tabella(g, 'ABILITA', ABILITA, { 'rivolta.n': 'capipopolo da prendere', 'alluvione.n': 'falle da chiudere' }, ['evento']);
  scalari(g, EVENTI, { ABILITA_MIN: 'danno che resta comunque', ABILITA_BOT: 'i bot riescono una volta su', CIAMBELLANO_BOT: 'i bot prendono il ciambellano una volta su' }, pick(EVENTI, 'ABILITA_MIN', 'ABILITA_BOT', 'CIAMBELLANO_BOT'));
  scalari(g, FATTI, {
    INCENDIO_FOCOLAI: "focolai dell'incendio",
    INCENDIO_MIN: 'danno che resta comunque (incendio e cavallette)',
    INCENDIO_BOT: 'i bot spengono tutto una volta su',
    CAVALLETTE_SCIAMI: 'sciami di cavallette',
    CAVALLETTE_SECONDI: 'secondi per scacciarle',
    CIAMBELLANO_FATTO_BOT: 'i bot prendono il ciambellano del fatto una volta su',
  }, pick(FATTI, 'INCENDIO_FOCOLAI', 'INCENDIO_MIN', 'INCENDIO_BOT', 'CAVALLETTE_SCIAMI', 'CAVALLETTE_SECONDI', 'CIAMBELLANO_FATTO_BOT'));
}
scalari(gruppo('fatti', 'I fatti del reame', 'Effetti e durate (in anni) dei fatti del reame.'), FATTI, {
  PIOGGE_BONUS: 'piogge: raccolto in più',
  CAVALLETTE_LOSS: 'cavallette: raccolto perso',
  CAVALLETTE_PRICE: 'cavallette: rincaro del grano',
  MULINO_BONUS: 'mulino nuovo: macina in più',
  MULINO_YEARS: 'mulino nuovo: anni',
  IMMIGRANT_FOOD: 'immigrati: grano per ciascuno',
  IMMIGRANT_SICK: 'immigrati: parte dei malati',
  RELIQUIA_YEARS: 'reliquia: anni',
  RELIQUIA_MOOD: "reliquia: umore in più",
  CIAMBELLANO_BONUS: 'ciambellano: rendita in più',
  CIAMBELLANO_THEFT_CHANCE: 'ciambellano: probabilità del furto',
  CIAMBELLANO_YEARS: 'ciambellano: anni',
  PROCESSO_COST: 'processo: scudi',
  SDEGNO_MALUS: 'sdegno del re: rendita in meno',
  SDEGNO_YEARS: 'sdegno del re: anni',
  DECIMA: 'decima: parte della rendita',
  MUFFA: 'muffa: grano perso',
}, pick(FATTI, 'PIOGGE_BONUS', 'CAVALLETTE_LOSS', 'CAVALLETTE_PRICE', 'MULINO_BONUS', 'MULINO_YEARS', 'IMMIGRANT_FOOD', 'IMMIGRANT_SICK', 'RELIQUIA_YEARS', 'RELIQUIA_MOOD', 'CIAMBELLANO_BONUS', 'CIAMBELLANO_THEFT_CHANCE', 'CIAMBELLANO_YEARS', 'PROCESSO_COST', 'SDEGNO_MALUS', 'SDEGNO_YEARS', 'DECIMA', 'MUFFA'));
{
  const g = gruppo('attacchi', 'Gli attacchi delle fazioni', 'Quanto spesso vengono le fazioni, e cosa costano i patti.');
  scalari(g, FAZ, {
    BASE_ATTACK_SLOTS: 'caselle degli attacchi all\'inizio',
    MAX_ATTACK_SLOTS: 'caselle degli attacchi al massimo',
    UNGARI_GRANO_MIN: 'gli Ungari non assalgono chi ha meno grano',
    CIGNO_CHANCE: "probabilità annua del grande esercito (da principe)",
    VASSALLO_HARVEST_TAX: 'vassallo dei Longobardi: tassa sul raccolto',
    DEVASTATION_HARVEST_LOSS: 'devastazione degli Ungari: raccolto perso',
    PROTETTORATO_TRIBUTE: 'protettorato: tributo sulla rendita',
    CLAUSOLE_CHANCE: 'accordi saraceni: probabilità delle clausole nascoste',
    CLAUSOLE_QUOTA: 'clausole nascoste: parte della rendita',
    GABBO_GRANO_MIN: 'riscatto ai Saraceni: con meno grano di così rischiate',
    GABBO_SCOPERTO: 'riscatto ai Saraceni con poco grano: probabilità che se ne accorgano',
  }, pick(FAZ, 'BASE_ATTACK_SLOTS', 'MAX_ATTACK_SLOTS', 'UNGARI_GRANO_MIN', 'CIGNO_CHANCE', 'VASSALLO_HARVEST_TAX', 'DEVASTATION_HARVEST_LOSS', 'PROTETTORATO_TRIBUTE', 'CLAUSOLE_CHANCE', 'CLAUSOLE_QUOTA', 'GABBO_GRANO_MIN', 'GABBO_SCOPERTO'));
  tabella(g, 'PACT_YEARS', PACT_YEARS, {}, ['parentela']);
}

// ================================================================ LA CARTA DEL REGNO

apriSezione('regno', 'La carta del regno');
tabella(gruppo('impresa', 'La grande impresa', 'La borsa, le battaglie degli atti, il computer che la gioca, il tranello fra le risposte, il fellone evaso e i mercenari. 0.1 = 10%.'), 'GESTA', GESTA, {
  borsa: 'la borsa: parte del tesoro alla scelta della carta (a ogni atto chiuso torna piena, e cresce col tesoro)', borsaMin: 'la borsa: almeno tanti scudi (se ci sono)',
  guarnigione: "il nemico della battaglia: parte di un'orda dell'anno", mura: 'quanto valgono le mura del nemico',
  'perdite.vinta': 'dadi: caduti di chi assale vincendo, parte del suo esercito', 'perdite.persa': 'dadi: caduti di chi assale perdendo',
  'bot.forza': 'il computer: parte della sua forza che conta in battaglia', 'bot.errore': 'il computer: quante volte sbaglia battuta', 'bot.sicura': 'il computer: assolda mercenari finché la sua probabilità di vincere è sotto questa',
  'scala.forzaRif': 'nemici tarati su un signore di questa forza…', 'scala.annoRif': '…a questo anno', 'scala.esponente': 'quanto crescono i nemici con la forza del signore (1 = in proporzione)',
  'mina.presente': 'il tranello: quante volte un atto nasconde una mina fra le risposte (0 = mai)', 'mina.scoppio': 'il tranello: quante volte la mina, calpestata, fa fallire l\'atto',
  'caccia.presente': 'il fellone evaso: quante volte, prima di una battaglia, c\'è da prenderlo', 'caccia.costo': 'il fellone evaso: il Bargello costa questa parte della borsa iniziale',
  'caccia.nemici': 'il fellone evaso e mancato: i nemici avvertiti crescono di tanto',
  'mercenari.costo': 'i mercenari: ogni leva costa questa parte della borsa iniziale', 'mercenari.uomini': "i mercenari: ogni leva porta questa parte dell'esercito nemico", 'mercenari.volte': 'i mercenari: quante leve per battaglia',
});

// ================================================================ i valori

/** Il valore valido per il parametro (stesso tipo del codice), o undefined. */
function valido(p: Parametro, v: unknown): Valore | undefined {
  if (typeof p.codice === 'boolean') return typeof v === 'boolean' ? v : undefined;
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

let disco: Valori = {};
/** I valori del disco: il codice con sopra impostazioni.json (le chiavi che non ci sono più si ignorano). */
function leggiDisco(file: unknown): void {
  disco = {};
  for (const p of PARAMETRI) disco[p.chiave] = p.codice;
  if (file && typeof file === 'object') for (const [k, v] of Object.entries(file)) {
    const p = PER_CHIAVE.get(k), x = p && valido(p, v);
    if (p && x !== undefined) disco[k] = x;
  }
}
leggiDisco(DISCO);

/** Il valore del disco di un parametro. */
export const valoreDisco = (chiave: string): Valore => disco[chiave];

/** Tutti i valori di adesso. */
export function valoriAttuali(): Valori {
  return Object.fromEntries(PARAMETRI.map(p => [p.chiave, p.get()]));
}

/** I soli valori diversi da `base` ('disco' o 'codice'). */
export function differenze(valori: Valori, base: 'disco' | 'codice'): Valori {
  const out: Valori = {};
  for (const p of PARAMETRI) {
    const v = valori[p.chiave];
    if (v !== undefined && v !== (base === 'disco' ? disco[p.chiave] : p.codice)) out[p.chiave] = v;
  }
  return out;
}

/** Mette i valori del disco e sopra `cambi` (quelli di una partita: GameState.taratura). */
export function applica(cambi: Valori = {}): void {
  for (const p of PARAMETRI) {
    const x = valido(p, cambi[p.chiave]);
    p.set(x ?? disco[p.chiave]);
  }
}

/**
 * I PIÙ IMPORTANTI: i numeri che cambiano di più la partita, mostrati in cima alla finestra per provarli in fretta.
 * Sono gli stessi parametri delle loro sezioni (stessa chiave): cambiarli qui o là è la stessa cosa.
 */
export const IN_EVIDENZA: { parametro: Parametro; perche: string }[] = ([
  ['rendita/RENDITA.moltiplicatore', "il passo dell'economia: quanto rendono ogni anno bevere, macina, mercati, opifici e il grano venduto"],
  ['grano/GRANO.perAcro', 'i granai: quanto grano si conserva per acro, e quindi quanti anni di magra capitano'],
  ['attacchi/BASE_ATTACK_SLOTS', 'quanto spesso le fazioni vengono ad assalire, fin dai primi anni'],
  ['mazzo/PESO_CHANCE', 'quanto spesso arrivano gli imprevisti del mazzo'],
  ['impresa/GESTA.mina.presente', "la grande impresa: quante volte un atto nasconde il tranello fra le risposte (0.6: col fellone evaso e i mercenari l'impresa riesce al primo colpo circa una volta su due)"],
  ['motore-vantaggioDifesa/COMBAT.vantaggioDifesa', 'Spade e Castelli: quante volte i soldati di chi difende servono a chi assale per vincere una volta su due (1.25 = il 25% in più), nelle battaglie animate e nei dadi'],
] as const).map(([k, perche]) => {
  const parametro = PER_CHIAVE.get(k);
  if (!parametro) throw new Error(`impostazione in evidenza che non c'è: ${k}`);
  return { parametro, perche };
});

/** Si può salvare su disco solo col server di sviluppo (vite.config.ts): nel gioco pubblicato no. */
export const PUO_SALVARE: boolean = !!(import.meta as { env?: { DEV?: boolean } }).env?.DEV && typeof fetch === 'function';

/**
 * Salva `valori` come nuovi valori del disco: scrive in impostazioni.json le differenze dal codice. Ritorna un errore
 * (stringa) o null se è andata bene; dopo, il disco sono questi valori.
 */
export async function salvaSuDisco(valori: Valori): Promise<string | null> {
  if (!PUO_SALVARE) return 'si può salvare su disco solo avviando il gioco col server di sviluppo (avvia-gioco.bat)';
  const file = differenze({ ...disco, ...valori }, 'codice');
  try {
    const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
    const r = await fetch(`${base}__impostazioni`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(file) });
    if (!r.ok) return `il server ha risposto ${r.status}: ${await r.text()}`;
  } catch (e) {
    return `il server non risponde (${e instanceof Error ? e.message : e})`;
  }
  leggiDisco(file);
  return null;
}

// col server di sviluppo il file riscritto non ricarica la pagina: lo si rilegge qui
const hot = (import.meta as { hot?: { accept(dep: string, cb: (m: { default?: unknown } | undefined) => void): void } }).hot;
hot?.accept('./impostazioni.json', m => { if (m) leggiDisco(m.default); });

applica();

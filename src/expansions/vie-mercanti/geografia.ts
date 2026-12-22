/**
 * Le vie dei mercanti: zone del regno, specialità di ogni feudo e tempi di
 * viaggio delle carovane. Ogni feudo ha una sola specialità permanente, che
 * spinge il suo signore verso una strada diversa per arricchirsi.
 */
import { FEUDI } from '../../domain/rank';
import { BENI_FEUDO, CAMPO, NOME_MERCE } from './merci';

export type Zona = 'nord' | 'centro' | 'sud' | 'isole';
export const ZONE: Zona[] = ['nord', 'centro', 'sud', 'isole'];
export const ZONA_NOME: Record<Zona, string> = { nord: 'Nord', centro: 'Centro', sud: 'Sud', isole: 'Isole' };

/** Zona di ciascun feudo, nello stesso ordine di FEUDI. */
export const ZONA_FEUDO: readonly Zona[] = ['nord', 'nord', 'nord', 'centro', 'centro', 'sud', 'sud', 'sud', 'isole'];

/** `campi`: più merce dai campi (vigneti, uliveti o pascoli); `officine`: più merce dalle officine (prima vino e manufatti). */
export type Specialita = 'officine' | 'campi' | 'grano' | 'porto' | 'prestigio';

/** Specialità di ciascun feudo, nello stesso ordine di FEUDI, con il suo valore. */
export const SPECIALITA: readonly { kind: Specialita; bonus: number }[] = [
  { kind: 'officine', bonus: 0.2 }, // Taurinum: fabbri delle valli alpine
  { kind: 'officine', bonus: 0.2 }, // Mediolanum: tessitori
  { kind: 'campi', bonus: 0.2 }, // Verona: colline della Valpolicella
  { kind: 'porto', bonus: 1 }, // Ravenna: porto sull'Adriatico
  { kind: 'prestigio', bonus: 0.1 }, // Roma: la parola di chi tratta a Roma vale di più
  { kind: 'campi', bonus: 0.2 }, // Beneventum: greggi dell'Irpinia
  { kind: 'grano', bonus: 0.15 }, // Neapolis: Campania felix
  { kind: 'porto', bonus: 1 }, // Barium: porto per l'Oriente
  { kind: 'campi', bonus: 0.3 }, // Panormus: uliveti di Sicilia, lontani da tutti
];

export const specialitaOf = (feudo: number) => SPECIALITA[feudo];
/** Moltiplicatore di una produzione per il feudo (1 se non è la sua specialità). */
export const bonusOf = (feudo: number, kind: 'officine' | 'campi' | 'grano' | 'prestigio') => {
  const s = SPECIALITA[feudo];
  return s.kind === kind ? 1 + s.bonus : 1;
};
export const hasPort = (feudo: number) => SPECIALITA[feudo].kind === 'porto';

/** Città dei mercanti forestieri: destinazioni delle consegne alla fiera (non sono feudi). */
export const PIAZZE = [
  { id: 'venezia', name: 'Venezia', zona: 'nord' as Zona, oltre: 0 },
  { id: 'genova', name: 'Genova', zona: 'nord' as Zona, oltre: 0 },
  { id: 'pisa', name: 'Pisa', zona: 'centro' as Zona, oltre: 0 },
  { id: 'amalfi', name: 'Amalfi', zona: 'sud' as Zona, oltre: 0 },
  { id: 'messina', name: 'Messina', zona: 'isole' as Zona, oltre: 0 },
  // oltremare: come le Isole, più un anno di mare
  { id: 'costantinopoli', name: 'Costantinopoli', zona: 'isole' as Zona, oltre: 1 },
] as const;
export type PiazzaId = (typeof PIAZZE)[number]['id'];

/**
 * Pedaggio (con le condotte): la potenza che controlla la strada verso ciascuna piazza. Venezia e Costantinopoli sono
 * dell'Impero d'Oriente; Genova e Pisa stanno nel regno dei Franchi; per Amalfi e per lo stretto di Messina si passa dai
 * principati longobardi del Sud.
 */
export const STRADA_DI: Record<PiazzaId, 'franchi' | 'bizantini' | 'longobardi'> = {
  venezia: 'bizantini', costantinopoli: 'bizantini', genova: 'franchi', pisa: 'franchi', amalfi: 'longobardi', messina: 'longobardi',
};
/** Quota del pagamento di una carovana che va al campione della potenza che controlla la strada. */
export const PEDAGGIO = 0.05;

/** Distanza fra due zone: 0 la stessa, 1 vicine, fino a 3 (Nord e Isole). */
export const zoneApart = (a: Zona, b: Zona) => Math.abs(ZONE.indexOf(a) - ZONE.indexOf(b));

/**
 * Anni di viaggio di una carovana: 1 nella stessa zona, 2 in una zona vicina,
 * 3 a due zone, 4 agli estremi del regno; un anno in meno se parte o arriva
 * in un feudo con il porto (mai meno di uno). Le ere: un anno in meno anche con strade e ponti
 * (`strade`: chi spedisce o chi riceve li ha costruiti).
 */
export function travelYears(fromFeudo: number, to: { feudo: number } | { piazza: PiazzaId }, strade = false): number {
  const dest = 'feudo' in to ? { zona: ZONA_FEUDO[to.feudo], oltre: 0 } : PIAZZE.find(x => x.id === to.piazza)!;
  const port = hasPort(fromFeudo) || ('feudo' in to && hasPort(to.feudo));
  return Math.max(1, 1 + zoneApart(ZONA_FEUDO[fromFeudo], dest.zona) + dest.oltre - (port ? 1 : 0) - (strade ? 1 : 0));
}

/** Descrizione della specialità di un feudo. */
export function specialitaText(feudo: number): string {
  const s = SPECIALITA[feudo], pct = `+${Math.round(s.bonus * 100)}%`;
  switch (s.kind) {
    case 'officine': return `${pct} ${NOME_MERCE[BENI_FEUDO[feudo].officina]} dalle officine`;
    case 'campi': return `${pct} ${NOME_MERCE[BENI_FEUDO[feudo].campo]} dai ${CAMPO[BENI_FEUDO[feudo].campo][1]}`;
    case 'grano': return `${pct} grano nel raccolto`;
    case 'prestigio': return `${pct} prestigio mercantile`;
    case 'porto': return 'porto: le carovane viaggiano un anno in meno';
  }
}

export const feudoName = (feudo: number) => FEUDI[feudo];

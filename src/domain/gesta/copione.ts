/**
 * Il copione delle grandi imprese (docs/proposta-carta-del-regno.md §4 e §9): un motore di dialoghi a nodi, solo dati e
 * funzioni pure. Ogni nodo ha chi parla e che cosa dice; ogni battuta del signore può costare (una parte della borsa
 * dell'impresa, grano), può riuscire o no (la sorte) e porta a un altro nodo. Le battaglie e la fine dell'atto sono nodi
 * anch'essi: il motore dell'impresa (gesta.ts) li gioca col campo o coi dadi.
 *
 * La sorte viene da un generatore proprio, derivato dallo stato: la sequenza RND del C64 non si tocca, e la partita resta
 * uguale su tutti i PC del multiplayer.
 */
import type { FactionId } from '../fazioni';

/** Le potenze delle imprese: il loro favore sale e scende con le battute. */
export type Potenza = 'papato' | 'impero' | 'bisanzio' | 'fatimidi' | 'baviera';

export const NOME_POTENZA: Record<Potenza, string> = { papato: 'il Papa', impero: "l'Imperatore", bisanzio: 'Bisanzio', fatimidi: 'i Fatimidi', baviera: 'la Baviera' };

/** Lo stato dell'impresa che le battute cambiano (salvato in CartaRegno.gesta). */
export interface StatoCopione {
  /** gli scudi stanziati per l'impresa che restano, e quanti erano all'inizio (i costi sono parti di questi) */
  borsa: number;
  borsa0: number;
  /** il favore di ogni potenza, da 0 a 100 */
  favore: Partial<Record<Potenza, number>>;
  /** gli alleati convinti: chi e quanti uomini porta (parte dell'esercito nemico) */
  alleati: Record<string, number>;
  /** le promesse e gli impegni presi, che contano negli atti dopo */
  segni: string[];
}

/** Che cosa succede dopo una battuta: la risposta di chi ascolta, dove si va, che cosa cambia. */
export interface Esito {
  risposta: string;
  /** il nodo dopo */
  va: string;
  favore?: Partial<Record<Potenza, number>>;
  /** un alleato convinto: chi, e la parte dell'esercito nemico che porta in uomini */
  alleato?: [string, number];
  /** un alleato perso */
  perde?: string;
  /** una promessa da ricordare (stato.segni) */
  segno?: string;
  /** scudi in più nella borsa (un dono, un bottino) come parte della borsa iniziale */
  borsa?: number;
  /** la forza del nemico nella battaglia dopo, moltiplicata (l'assedio per fame lo indebolisce) */
  nemici?: number;
}

export interface Battuta {
  id: string;
  testo: string;
  /** che cosa comporta, in breve, sotto la battuta */
  effetto: string;
  /** borsa: parte della borsa iniziale; grano: misure */
  costo?: { borsa?: number; grano?: number };
  /** si può dire solo con questo segno, o senza quest'altro, o con almeno tanto favore */
  se?: { segno?: string; senza?: string; favore?: [Potenza, number]; alleato?: string };
  /** la probabilità che riesca (senza: riesce sempre) */
  sorte?: number;
  si: Esito;
  /** se la sorte va male */
  no?: Esito;
}

export type Nodo =
  | { id: string; tipo: 'dialogo'; chi: string; testo: string; battute: Battuta[] }
  /**
   * la battaglia: `nemici` è la forza del nemico rispetto a un'orda dell'anno (gesta.ts la conta). Con `difesa` è il nemico che
   * assale la città del signore, dietro le sue mura (allora `mura` non conta), e gli alleati difendono con lui.
   */
  | { id: string; tipo: 'battaglia'; chi: string; titolo: string; testo: string; fazione: FactionId; nemici: number; mura: number; difesa?: boolean; vinta: string; persa: string }
  | { id: string; tipo: 'fine'; chi: string; riuscito: boolean; testo: string };

export interface Atto {
  titolo: string;
  /** dove si va, per il viaggio (la veduta del reame) */
  luogo: string;
  /** il dipinto dell'atto (public/sprites/fatti) */
  arte: string;
  inizio: string;
  /**
   * Il tranello dell'atto: una delle battute, scelta a caso a ogni tentativo (gesta.ts piazzaMina), nasconde una mina; chi la
   * dice sente la risposta di sempre, poi `chi` racconta questo, e l'atto fallisce. Il testo sta bene dopo qualunque battuta.
   */
  tranello: { chi: string; testo: string };
  nodi: Nodo[];
  /** l'atto riesce solo con almeno tanti alleati alla fine, e altrimenti si chiude con questo testo */
  alleati?: [number, string];
}

/** Chi parla nelle scene: nome, ruolo e il dipinto da cui si prende il ritratto. */
export interface Personaggio {
  nome: string;
  ruolo: string;
  arte: string;
}

export interface Copione {
  id: string;
  titolo: string;
  /** l'episodio, in una riga */
  sottotitolo: string;
  /** le potenze dell'impresa e il favore con cui si parte */
  potenze: Partial<Record<Potenza, number>>;
  personaggi: Record<string, Personaggio>;
  atti: Atto[];
}

/** Il nodo `id` dell'atto. */
export function nodo(a: Atto, id: string): Nodo {
  const n = a.nodi.find(x => x.id === id);
  if (!n) throw new Error(`nodo ${id} mancante`);
  return n;
}

/**
 * Dove si può nascondere la mina dell'atto (`nodo/battuta`): le battute senza condizioni dei dialoghi con almeno due battute
 * che si incontrano andando avanti (dall'inizio, per le risposte riuscite e le battaglie vinte: non i rami di ripiego), e che
 * non chiudono già l'atto male. Le battute con un segno o col favore sono il premio di chi ha giocato bene: non scoppiano.
 */
export function campoMinato(a: Atto): string[] {
  const visti = new Set<string>(), coda = [a.inizio], out: string[] = [];
  while (coda.length) {
    const id = coda.shift()!;
    if (visti.has(id)) continue;
    visti.add(id);
    const n = a.nodi.find(x => x.id === id);
    if (n?.tipo === 'battaglia') coda.push(n.vinta);
    if (n?.tipo !== 'dialogo') continue;
    for (const b of n.battute) coda.push(b.si.va);
    if (n.battute.length < 2) continue;
    for (const b of n.battute) {
      const dopo = a.nodi.find(x => x.id === b.si.va);
      if (!b.se && !(dopo?.tipo === 'fine' && !dopo.riuscito)) out.push(`${n.id}/${b.id}`);
    }
  }
  return out;
}

/** Gli scudi di una parte della borsa iniziale. */
export const scudiDi = (s: StatoCopione, parte: number) => Math.round(s.borsa0 * parte);

/** La battuta si può dire: il segno, il favore, l'alleato che chiede. */
export function detta(s: StatoCopione, b: Battuta): boolean {
  const c = b.se;
  if (!c) return true;
  if (c.segno && !s.segni.includes(c.segno)) return false;
  if (c.senza && s.segni.includes(c.senza)) return false;
  if (c.favore && (s.favore[c.favore[0]] ?? 0) < c.favore[1]) return false;
  if (c.alleato && !s.alleati[c.alleato]) return false;
  return true;
}

/** Ci si può permettere la battuta: la borsa e il grano bastano. */
export function pagabile(s: StatoCopione, b: Battuta, grano: number): boolean {
  return scudiDi(s, b.costo?.borsa ?? 0) <= s.borsa && (b.costo?.grano ?? 0) <= grano;
}

/** Le battute del nodo che si possono dire, ciascuna con `ok` se ci si può permettere. */
export function battute(s: StatoCopione, n: Nodo, grano: number): (Battuta & { ok: boolean })[] {
  return n.tipo === 'dialogo' ? n.battute.filter(b => detta(s, b)).map(b => ({ ...b, ok: pagabile(s, b, grano) })) : [];
}

/**
 * Dice la battuta: paga il costo, tira la sorte (`r` in [0,1)) e applica l'esito. Ritorna l'esito e se è riuscita, e il grano
 * da togliere al signore.
 */
export function dici(s: StatoCopione, b: Battuta, r: number): { esito: Esito; riuscita: boolean; grano: number; scudi: number } {
  const scudi = scudiDi(s, b.costo?.borsa ?? 0);
  s.borsa -= scudi;
  const riuscita = b.sorte === undefined || r < b.sorte;
  const e = riuscita || !b.no ? b.si : b.no;
  for (const [k, v] of Object.entries(e.favore ?? {}) as [Potenza, number][]) s.favore[k] = Math.max(0, Math.min(100, (s.favore[k] ?? 0) + v));
  if (e.alleato) s.alleati[e.alleato[0]] = e.alleato[1];
  if (e.perde) delete s.alleati[e.perde];
  if (e.segno && !s.segni.includes(e.segno)) s.segni.push(e.segno);
  if (e.borsa) s.borsa += scudiDi(s, e.borsa);
  return { esito: e, riuscita, grano: b.costo?.grano ?? 0, scudi };
}

/**
 * La battuta che sceglie il computer: quella che in media rende di più. Vale un alleato, il favore, la fine riuscita; costa
 * la borsa. Fra le pari, la prima.
 */
export function battutaDelComputer(s: StatoCopione, a: Atto, n: Nodo, grano: number): Battuta | undefined {
  const valore = (e: Esito | undefined): number => {
    if (!e) return 0;
    let v = (e.alleato ? 1 : 0) - (e.perde ? 1 : 0) + Object.values(e.favore ?? {}).reduce((x, y) => x + (y ?? 0), 0) / 50 + (e.borsa ?? 0);
    const dopo = a.nodi.find(x => x.id === e.va);
    if (dopo?.tipo === 'fine') v += dopo.riuscito ? 3 : -3;
    if (e.nemici) v += (1 - e.nemici) * 2;
    return v;
  };
  let best: Battuta | undefined, top = -Infinity;
  for (const b of battute(s, n, grano)) {
    if (!b.ok) continue;
    const p = b.sorte ?? 1, v = p * valore(b.si) + (1 - p) * valore(b.no ?? b.si) - (b.costo?.borsa ?? 0) * 1.5;
    if (v > top) {
      top = v;
      best = b;
    }
  }
  return best;
}

/**
 * Il duello fra due persone su due PC (prova del multiplayer). Ogni PC fa girare la stessa battaglia (sim.ts, stesso seme) e si
 * spediscono solo gli ordini, a blocchi di BLOCCO passi: il blocco k si combatte quando ci sono gli ordini di tutti e due, e chi lo
 * comincia spedisce i suoi per il blocco k + ANTICIPO. Così un ordine vale per entrambi allo stesso passo, e chi ha la linea lenta
 * fa aspettare l'altro invece di vedere un'altra battaglia. Ogni tanto si confrontano le impronte delle due copie.
 */
import type { Assalto, Formazione, MiraDif, Parte, SchemaArcieri } from './sim';

/** i secondi di un passo (come DT in sim.ts), i passi di un blocco, e quanti blocchi prima parte un ordine: 0,2-0,4 secondi */
export const PASSO = 0.05, BLOCCO = 4, ANTICIPO = 2;
/** ogni quanti blocchi si confrontano le due copie (4 secondi) */
export const CONFRONTO = 20;

/** Gli ordini di un blocco; `h`: l'impronta della battaglia all'inizio del blocco h[0]. */
export interface Pacco { b: number; o: string[]; h?: [number, string] }
export interface Eseguito { parte: Parte; c: string; ok: boolean }

const altra = (p: Parte): Parte => (p === 'att' ? 'dif' : 'att');

/** L'impronta esatta della battaglia: se due copie danno lo stesso testo sono la stessa battaglia. */
export function impronta(a: Assalto): string {
  let h = 2166136261;
  const s = JSON.stringify([a.t, a.fine, a.unita.map(u => [u.x, u.y, u.hp, u.morto]), a.strutture.map(x => [x.hp, x.giu])]);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/**
 * hypot, sin e cos danno l'ultima cifra diversa da un browser all'altro (Chrome, Firefox), e da una cifra nasce un'altra battaglia.
 * Qui si rifanno con le sole operazioni che lo standard vuole uguali dappertutto. Vale per tutta la pagina.
 */
export function contiUguali(): void {
  Math.hypot = (...xs: number[]) => { let s = 0; for (const x of xs) s += x * x; return Math.sqrt(s); };
  const DUE_PI = 6.283185307179586;
  const seno = (x: number) => {
    let r = x - DUE_PI * Math.round(x / DUE_PI);
    if (r > DUE_PI / 4) r = DUE_PI / 2 - r;
    else if (r < -DUE_PI / 4) r = -DUE_PI / 2 - r;
    let t = r, s = r;
    for (let n = 3; n < 24; n += 2) s += t *= (-r * r) / (n * (n - 1));
    return s;
  };
  Math.sin = seno;
  Math.cos = x => seno(x + DUE_PI / 4);
}

/** Il filo fra i due: gli ordini miei che partono, quelli dell'altro che arrivano, e i passi che si possono combattere. */
export class Duello {
  /** il prossimo passo da combattere */
  passo = 0;
  /** la battaglia è cominciata (i due sono pronti) e non è in pausa */
  inCorso = false;
  iniziata = false;
  pronti: Record<Parte, boolean> = { att: false, dif: false };
  /** aspetta l'altro da tanti secondi (0: non aspetta) */
  aspetta = 0;
  /** il passo in cui le due copie sono risultate diverse */
  diverse: number | null = null;
  /** quante volte le due copie sono state confrontate */
  confronti = 0;
  private miei: string[] = [];
  private carica = false;
  private resto = 0;
  private blocchi: Record<Parte, Map<number, string[]>> = { att: new Map(), dif: new Map() };
  /** i blocchi già arrivati, tutti di fila da 0 */
  private fino: Record<Parte, number> = { att: 0, dif: 0 };
  private impronte: Record<Parte, Map<number, string>> = { att: new Map(), dif: new Map() };

  /** `spedisci` porta i miei pacchi all'altro. */
  constructor(readonly io: Parte, private spedisci: (p: Pacco) => void) {}

  /** Riprende da quanto la stanza ha già visto: la battaglia si rifà dall'inizio, di corsa, e continua. Si chiama sempre, anche da zero. */
  riprendi(fino: Record<Parte, number>, ordini: [number, Parte, string[]][]): void {
    for (const [b, p, o] of ordini) this.blocchi[p].set(b, o);
    for (const p of ['att', 'dif'] as const) this.fino[p] = Math.max(this.fino[p], fino[p]);
    while (this.fino[this.io] < ANTICIPO) this.manda();
  }

  /** Caduta la linea: i miei pacchi che la stanza non ha avuto ripartono. */
  rispedisci(avuti: number): void {
    for (let b = avuti; b < this.fino[this.io]; b++) this.spedisci({ b, o: this.blocchi[this.io].get(b) ?? [] });
  }

  private manda(h?: [number, string]): void {
    const p: Pacco = { b: this.fino[this.io]++, o: this.miei, ...(h ? { h } : {}) };
    this.miei = [];
    if (p.o.length) this.blocchi[this.io].set(p.b, p.o);
    this.spedisci(p);
  }

  ordina(c: string): void {
    this.miei.push(c);
  }

  ricevi(p: Pacco): void {
    const lui = altra(this.io);
    if (p.h) this.confronta(lui, p.h[0], p.h[1]);
    if (p.b !== this.fino[lui]) return; // già avuto
    this.fino[lui]++;
    if (p.o.length) this.blocchi[lui].set(p.b, p.o);
  }

  private confronta(p: Parte, b: number, h: string): void {
    this.impronte[p].set(b, h);
    const x = this.impronte.att.get(b), y = this.impronte.dif.get(b);
    if (x === undefined || y === undefined) return;
    if (x === y) this.confronti++;
    else this.diverse ??= b * BLOCCO;
  }

  /** L'altro è sceso in campo: i suoi primi blocchi sono arrivati. */
  get arrivato(): boolean {
    return this.fino[altra(this.io)] > 0;
  }
  /** Quanti passi si potrebbero combattere subito. */
  private get pronto(): number {
    return Math.min(this.fino.att, this.fino.dif) * BLOCCO - this.passo;
  }
  /** Sta rincorrendo una battaglia già cominciata (ha ricaricato la pagina): niente suoni né voci. */
  get rincorre(): boolean {
    return this.pronto > BLOCCO * ANTICIPO * 5;
  }

  /** Passano `dt` secondi: combatte i passi per cui ci sono gli ordini di tutti e due. Ritorna gli ordini eseguiti. */
  avanza(a: Assalto, dt: number): Eseguito[] {
    const fatti: Eseguito[] = [];
    if (a.fine) return fatti;
    this.resto = Math.min(this.resto + dt, 0.3);
    // chi deve rincorrere corre, senza bloccare la pagina
    const basta = performance.now() + 25;
    while (!a.fine && (this.rincorre ? performance.now() < basta : this.resto >= PASSO)) {
      if (this.pronto <= 0) {
        this.aspetta += dt;
        return fatti;
      }
      this.aspetta = 0;
      this.resto = Math.max(0, this.resto - PASSO);
      this.unPasso(a, fatti);
    }
    return fatti;
  }

  private unPasso(a: Assalto, fatti: Eseguito[]): void {
    if (this.passo % BLOCCO === 0) {
      const b = this.passo / BLOCCO;
      let h: [number, string] | undefined;
      if (b % CONFRONTO === 0) this.confronta(this.io, b, (h = [b, impronta(a)])[1]);
      if (this.fino[this.io] <= b + ANTICIPO) this.manda(h);
      for (const parte of ['att', 'dif'] as const) for (const c of this.blocchi[parte].get(b) ?? []) if (!a.fine) fatti.push({ parte, c, ok: this.esegui(a, parte, c) });
    }
    if (this.inCorso && !a.resa) a.avanza(PASSO);
    this.passo++;
  }

  /** Un ordine di `p`, uguale sulle due copie: deve dipendere solo dalla battaglia, mai da chi guarda. */
  private esegui(a: Assalto, p: Parte, c: string): boolean {
    if (c === 'via') return this.via(a, p);
    if (c === 'cavalleria') return this.inCorso && a.cavalleria[p]?.fase === 'pronta' && a.caricaCavalleria(p);
    if (p === 'dif') {
      if (c === 'schermaglia') return a.schermaglia();
      if (c === 'aiuto') return a.chiediAiuto();
      if (c === 'vita') a.combatti();
      else if (c === 'resa') return this.inCorso && a.chiediResa();
      else if (c.startsWith('mira-dif-')) a.miraDif = c.slice(9) as MiraDif;
      else return false;
      return true;
    }
    if (c === 'attacco' || c === 'attacco-cavalleria') {
      if (!this.iniziata) {
        this.carica = true;
        return this.pronti.att || this.via(a, 'att');
      }
      a.schemaFanti('carica');
      if (c !== 'attacco' && this.inCorso && a.cavalleria.att?.fase === 'pronta') a.caricaCavalleria('att');
    }
    else if (c === 'fanti-carica' || c === 'fanti-arretra') a.schemaFanti(c === 'fanti-carica' ? 'carica' : 'arretra');
    else if (c.startsWith('arc-')) a.schemaArcieri(c.slice(4) as SchemaArcieri);
    else if (c.startsWith('form-')) a.schemaFormazione(c.slice(5) as Formazione);
    else if (c === 'tiro-arcieri') a.controArcieri(!a.tiroArcieri);
    else if (c === 'trab-unita') {
      a.puntaTrabucco('unita');
      this.coiTrabucchi(a);
    }
    else if (c.startsWith('bersaglio-')) {
      const [gx, gy] = c.slice(10).split(',').map(Number);
      a.mirino = 'mura';
      if (!a.ordina('catapulte', gx, gy)) return false;
      this.coiTrabucchi(a);
    }
    else if (c === 'ritirata') a.ritirata();
    else if (c === 'fortino') a.combatti(true);
    else if (c === 'fuoco') a.setup.incendio = true;
    else if ((c === 'accetta' || c === 'rifiuta') && a.resa) a.rispondiResa(c === 'accetta');
    else return false;
    return true;
  }

  /** Dato un bersaglio ai trabucchi prima del via, chi assale è pronto: cominciano a tirare loro, i soldati restano fermi fino ad Attacco! */
  private coiTrabucchi(a: Assalto): void {
    if (!this.iniziata && !this.pronti.att) this.via(a, 'att');
  }

  /** Si comincia quando sono pronti tutti e due; dopo, ognuno può fermare e far ripartire. */
  private via(a: Assalto, p: Parte): boolean {
    if (this.iniziata) {
      this.inCorso = !this.inCorso;
      return true;
    }
    this.pronti[p] = true;
    if (this.pronti.att && this.pronti.dif) {
      this.iniziata = this.inCorso = true;
      a.assaltoGenerale();
      if (this.carica) a.schemaFanti('carica');
    }
    return true;
  }
}

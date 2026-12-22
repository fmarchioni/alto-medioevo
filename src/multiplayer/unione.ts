/**
 * Multiplayer, tutti insieme: l'unione delle copie. Ogni signore gioca l'anno su una copia dello stato di
 * inizio anno; qui le differenze fra la copia e l'inizio (`base`) si riportano, una copia alla volta, nello stato comune.
 * Provata con migliaia di anni fra computer in tools/contemporanea.
 */

/** Cose del solo turno in corso, o sorte: ogni copia ha le sue, non si uniscono. */
const DEL_TURNO = /^\.(phase|scalars|spoiledThisYear|current|rngState)$|\.inbox$|\.rng$/;
/** Quantità: due signori che le toccano si sommano. */
const QUANTITA = /\.(scudi|servi|grano|acri|soldati|catapulte|vino|manufatti|panni|olio|lana|ferro|sale|vigneti|prestigio|grazie|anime|taglia|vassalli|favore|rancore|beni|legit|mercato|opificio|palazzo)(\.[^.]+|\[\d+\])?$/;
/** Elenchi con un posto per signore (o per borgo, per luogo): si uniscono posto per posto. */
const PER_POSTO = new Set(('players casate seq cantine prestigio mura muraNuove soldati rango catapulte torri lastWar lastDrive spia leve giocata mercenari tregue piani ' +
  'carte acquisti disonore banchetti feste imprese annacqua sensale consiglieri tesori renditeUltime borghi ultima rendita proposta rancore richiesta spregio epidemie quote esclusi chiamato doni reprimere').split(' '));
/** Cose senza numero, ma una sola per coppia di signori: se uno la cambia e l'altro la chiude, è chiusa. */
const COPPIE: Record<string, [string, string]> = { assedi: ['owner', 'target'], alleanze: ['a', 'b'], protezioni: ['m', 'p'] };
const FELLONE = /^\.felloni\.felloni\.[a-z]+$/;
/** La pedina dei briganti (Spade e Castelli): chi li manda altrove vale più di chi intanto li scaccia, come se li muovesse dopo. */
const BRIGANTI = /^\.ext(\.[a-z]+)?\.brigands$/;
const CONTATORE = /\.(nextId|condotteId)$/;

export interface Scontro { path: string; tipo: 'diverso' | 'contesa' | 'somma'; chi: number[] }
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const testo = (v: unknown) => JSON.stringify(v) ?? 'undefined';
/** Il percorso senza gli indici, per contare gli scontri uguali. */
export const generico = (p: string) => p.replace(/\[\d+\]/g, '[]').replace(/\.\d+(\.\d+)?(?=\.|\[|$)/g, '.#');

export class Unione {
  readonly scontri: Scontro[] = [];
  private scritti = new Map<string, number>();
  private tolti = new Map<string, number>();

  constructor(private readonly base: Obj, readonly comune: Obj) {}

  aggiungi(copia: Obj, chi: number): void {
    this.oggetto(this.base, copia, this.comune, '', chi);
  }

  /** Il valore nuovo di `copia` per un posto di `dove`. `b`: il valore di inizio anno. */
  private valore(b: unknown, c: unknown, dove: Obj | unknown[], k: string, path: string, chi: number): void {
    if (DEL_TURNO.test(path)) return;
    const d = dove as Obj;
    if (testo(b) === testo(c)) return;
    if (CONTATORE.test(path)) {
      d[k] = Math.max(Number(d[k] ?? 0), Number(c));
      return;
    }
    if (BRIGANTI.test(path)) {
      if (this.scritti.has(path) && c === null) return;
      this.scritti.set(path, chi);
      d[k] = c;
      return;
    }
    // un fellone preso dai gendarmi (non ha più quel padrone) è in prigione, qualunque cosa gli altri gli abbiano fatto intanto; se no si
    // uniscono le sue voci: il padrone gli dà un ordine nello stesso anno in cui la vittima subisce il colpo
    if (FELLONE.test(path) && isObj(b) && isObj(c) && isObj(d[k])) {
      const ora = d[k] as Obj;
      if (ora.padrone === b.padrone && c.padrone === b.padrone) return this.oggetto(b, c, ora, path, chi);
      const prima = this.scritti.get(path);
      if (prima !== undefined) this.scontri.push({ path, tipo: 'contesa', chi: [prima, chi] });
      if (ora.padrone === b.padrone) d[k] = structuredClone(c);
      this.scritti.set(path, chi);
      return;
    }
    if (isObj(c) && (isObj(b) || (b == null && isObj(d[k])))) {
      if (!isObj(d[k])) d[k] = {};
      return this.oggetto((b ?? {}) as Obj, c, d[k] as Obj, path, chi);
    }
    if (Array.isArray(c) && (Array.isArray(b) || b === undefined)) {
      const r = (d[k] ??= []) as unknown[];
      if (Array.isArray(r)) return this.elenco((b ?? []) as unknown[], c, r, path, k, chi);
    }
    const prima = this.scritti.get(path);
    this.scritti.set(path, chi);
    if (prima !== undefined && prima !== chi) {
      if (QUANTITA.test(path) && typeof c === 'number' && typeof d[k] === 'number') {
        this.scontri.push({ path, tipo: 'somma', chi: [prima, chi] });
        d[k] = (d[k] as number) + c - Number(b ?? 0);
        return;
      }
      if (testo(d[k]) !== testo(c)) this.scontri.push({ path, tipo: 'diverso', chi: [prima, chi] });
    }
    if (c === undefined) delete d[k];
    else d[k] = structuredClone(c);
  }

  private oggetto(b: Obj, c: Obj, r: Obj, path: string, chi: number): void {
    for (const k of new Set([...Object.keys(b), ...Object.keys(c)])) this.valore(b[k], c[k], r, k, `${path}.${k}`, chi);
  }

  private elenco(b: unknown[], c: unknown[], r: unknown[], path: string, nome: string, chi: number): void {
    // un elenco di elenchi (le carte e le richieste in mano a ciascuno) ha sempre un posto per signore
    if (PER_POSTO.has(nome) || [...b, ...c].some(Array.isArray)) {
      for (let i = 0; i < Math.max(b.length, c.length); i++) {
        // un elenco nato quest'anno: i posti degli altri sono solo il valore iniziale, e non coprono quello vero
        if (i >= b.length && i !== chi) {
          r[i] ??= structuredClone(c[i]);
          continue;
        }
        this.valore(b[i], c[i], r, String(i), `${path}[${i}]`, chi);
      }
      return;
    }
    // elenchi che crescono soltanto (cronaca, guerre, posta): si aggiunge la coda
    if (c.length >= b.length && b.every((x, i) => testo(x) === testo(c[i]))) {
      r.push(...structuredClone(c.slice(b.length)));
      return;
    }
    // elenchi di cose con un numero proprio: si uniscono una per una
    const cosa = COPPIE[nome];
    const id = (x: unknown) => (!isObj(x) ? undefined : typeof x.id === 'number' ? x.id : cosa ? Number(x[cosa[0]]) * 100 + Number(x[cosa[1]]) : undefined);
    const conId = (xs: unknown[]) => xs.every(x => id(x) !== undefined) && new Set(xs.map(id)).size === xs.length;
    if (conId(b) && conId(c)) {
      for (const x of b) {
        const y = c.find(z => id(z) === id(x)), q = r.findIndex(z => id(z) === id(x)), p = `${path}.${id(x)}`;
        if (!y) this.togli(r, q, p, chi);
        else if (testo(x) !== testo(y)) {
          if (q < 0) this.scontri.push({ path: p, tipo: 'contesa', chi: [this.tolti.get(p) ?? -1, chi] });
          else this.oggetto(x as Obj, y as Obj, r[q] as Obj, p, chi);
        }
      }
      r.push(...structuredClone(c.filter(y => !b.some(x => id(x) === id(y)))));
      return;
    }
    // gli altri: quello che è sparito si toglie, quello che è nuovo si aggiunge
    const resto = c.map(testo), via: string[] = [];
    for (const x of b.map(testo)) {
      const i = resto.indexOf(x);
      if (i >= 0) resto.splice(i, 1);
      else via.push(x);
    }
    for (const x of via) this.togli(r, r.findIndex(z => testo(z) === x), `${path}.<${x}>`, chi);
    r.push(...resto.map(x => JSON.parse(x) as unknown));
  }

  private togli(r: unknown[], i: number, path: string, chi: number): void {
    // una voce di un anno passato che tutti e due buttano via: solo pulizia
    const vecchia = /"q":(\d+)/.exec(path);
    if (i < 0 && vecchia && Number(vecchia[1]) < Number(this.base.q)) return;
    if (i < 0) this.scontri.push({ path: path.replace(/<.*>/, '#'), tipo: 'contesa', chi: [this.tolti.get(path) ?? -1, chi] });
    else r.splice(i, 1);
    this.tolti.set(path, chi);
  }
}

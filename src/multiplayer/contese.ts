/**
 * Multiplayer: quel che due persone hanno fatto lo stesso anno senza poterlo sapere, e che non può valere per tutte e due (nel gioco a
 * turni chi viene dopo vede che è già stato fatto). Si decide dopo aver unito le copie delle persone, prima dei computer. Vale il primo
 * nell'ordine di `copie`, che gira di un posto ogni anno: la velocità con cui si è giocato non conta. Chi ci rimette riha quel che
 * ha speso, e lo legge in un dispaccio.
 */
import { addFavore } from '../domain/fazioni';
import { FELLONI_ID, NOME_FELLONE } from '../domain/felloni';
import type { Game } from '../domain/turn';
import type { GameState } from '../domain/types';
import { CONSOLE_COSTO } from '../expansions/vie-mercanti/fiera';
import type { MercantiState } from '../expansions/vie-mercanti/rules';
import { CHIAMATA_DONO, CHIAMATA_FAVORE } from '../expansions/spade-castelli/giogo';
import { travelYears, type SpadeState } from '../expansions/spade-castelli/rules';

/** Un dispaccio della cancelleria per il signore `a`. */
export interface Avviso { a: number; testo: string }
type Posta = { to: number; d: { k: string; debtor?: number; by?: number; ok?: boolean; [altro: string]: unknown } }[];
type Parte = Partial<Omit<MercantiState, 'mail' | 'inbox'> & Omit<SpadeState, 'mail' | 'inbox'>> & { mail?: Posta };
type Fatto = { t: string; kind?: string; k?: string; id?: string; scudi?: number; data?: Record<string, number> };

const coppia = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;
const n = (v: number) => v.toLocaleString('it-IT');

export function contese(base: GameState, copie: Map<number, GameState>, g: Game, parti: (st: GameState) => Record<string, unknown>[]): Avviso[] {
  const st = g.state, ps = st.players, out: Avviso[] = [], ordine = [...copie.keys()], primo = (i: number) => (ordine.includes(i) ? ordine.indexOf(i) : 99);
  const di = (a: number, testo: string) => void out.push({ a, testo });
  const nuovi = (s: GameState) => (s.chronicle ?? []).slice(base.chronicle?.length ?? 0);
  /** toglie dalla cronaca di quest'anno un fatto che non vale più */
  const cancella = (i: number, kind: string, quale: (d: Record<string, number>) => boolean) => {
    const k = (st.chronicle ?? []).findIndex(e => { const f = e.fact as Fatto; return e.year === g.year && e.player === i && f.t === 'ext' && f.kind === kind && quale(f.data ?? {}); });
    if (k >= 0) st.chronicle!.splice(k, 1);
  };

  // lo stesso fellone preso da più signori: la taglia si divide
  for (const id of base.felloni ? FELLONI_ID : []) {
    const presa = (e: { player: number; fact: unknown }) => { const f = e.fact as Fatto; return f.t === 'fellone' && f.k === 'preso' && f.id === id; };
    const chi = ordine.filter(i => nuovi(copie.get(i)!).some(e => e.player === i && presa(e)));
    if (chi.length < 2) continue;
    for (const e of (st.chronicle ?? []).filter(x => x.year === g.year && chi.includes(x.player) && presa(x))) {
      const f = e.fact as Fatto, intera = f.scudi ?? 0, parte = Math.floor(intera / chi.length);
      f.scudi = parte;
      ps[e.player].scudi -= intera - parte;
      di(e.player, `Anche ${chi.filter(i => i !== e.player).map(i => ps[i].name).join(' e ')} ${chi.length > 2 ? 'hanno' : 'ha'} trovato ${NOME_FELLONE[id]} lo stesso anno. Il re divide la taglia: a voi restano ${n(parte)} scudi, gli altri ${n(intera - parte)} li avete resi.`);
    }
  }

  const prima = parti(base) as Parte[];
  (parti(st) as Parte[]).forEach((x, k) => {
    const b = prima[k];
    prestiti(x, b, k);
    consoli(x, b);
    chiamate(x, b);
    paci(x, b);
  });
  return out;

  /** Il banco: un prestito va a un signore solo, e chi lo ritira quando un altro lo ha già preso lo ha prestato lo stesso. */
  function prestiti(x: Parte, b: Parte, k: number): void {
    for (const o of b.offers ?? []) {
      const presi = ordine.filter(i => i !== o.lender && ((parti(copie.get(i)!) as Parte[])[k].mail ?? [])
        .slice(b.mail?.length ?? 0).some(m => m.to === o.lender && m.d.k === 'offerTaken' && m.d.debtor === i));
      if (!presi.length) continue;
      const sua = copie.get(o.lender), ritirato = sua && !(parti(sua) as Parte[])[k].offers?.some(y => y.id === o.id);
      if (ritirato) {
        ps[o.lender].scudi -= o.amount;
        di(o.lender, `Avevate ritirato il prestito dal banco, ma ${ps[presi[0]].name} lo aveva già preso: i ${n(o.amount)} scudi sono suoi, e ve li renderà con gli interessi.`);
      }
      for (const i of presi.slice(1)) {
        const l = x.loans?.find(y => y.debtor === i && y.lender === o.lender && !b.loans?.some(z => z.id === y.id));
        // il prestito di un anno è già stato reso, con gli interessi: chi presta ha solo prestato due volte
        if (!l) {
          ps[o.lender].scudi -= o.amount;
          continue;
        }
        x.loans = x.loans!.filter(y => y !== l);
        ps[i].scudi -= o.amount;
        x.mail = x.mail!.filter(m => !(m.to === o.lender && m.d.k === 'offerTaken' && m.d.debtor === i));
        cancella(i, 'loanTake', d => d.lender === o.lender);
        di(i, `Il prestito di ${ps[o.lender].name} lo ha firmato prima ${ps[presi[0]].name}: avete reso i ${n(o.amount)} scudi, e non dovete nulla.`);
      }
    }
  }

  /** Il console della fiera si vende una volta sola per contratto. */
  function consoli(x: Parte, b: Parte): void {
    const f = x.fiera;
    if (!f?.console) return;
    const visti = new Map<number, number>();
    f.console = f.console.sort((p, q) => primo(p.player) - primo(q.player)).filter(c => {
      const gia = visti.get(c.contract);
      if (gia === undefined) return visti.set(c.contract, c.player), true;
      ps[c.player].scudi += CONSOLE_COSTO;
      (x.imprese ??= ps.map(() => []))[c.player].push(b.imprese?.[c.player]?.find(y => y.id === 'console') ?? { id: 'console', dal: st.q });
      cancella(c.player, 'consoleBought', () => true);
      di(c.player, `Il console della fiera si era già venduto a ${ps[gia].name}, per lo stesso contratto: vi rende i ${n(CONSOLE_COSTO)} scudi, e la carta è di nuovo vostra.`);
      return false;
    });
  }

  /** Una potenza sola in cammino contro lo stesso signore. */
  function chiamate(x: Parte, b: Parte): void {
    const visti = new Map<number, number>((b.chiamate ?? []).filter(c => x.chiamate?.some(y => y.a === c.a && y.da === c.da && y.q === c.q)).map(c => [c.a, c.da]));
    const vecchia = (c: { da: number; a: number; q: number }) => !!b.chiamate?.some(y => y.a === c.a && y.da === c.da && y.q === c.q);
    if (x.chiamate) x.chiamate = x.chiamate.sort((p, q) => +vecchia(q) - +vecchia(p) || primo(p.da) - primo(q.da)).filter(c => {
      const gia = visti.get(c.a);
      if (vecchia(c)) return true;
      if (gia === undefined) return visti.set(c.a, c.da), true;
      ps[c.da].scudi += CHIAMATA_DONO;
      addFavore(ps[c.da], c.f, -CHIAMATA_FAVORE);
      if (x.chiamato) x.chiamato[c.da] = b.chiamato?.[c.da] ?? -1;
      cancella(c.da, 'chiamata', d => d.target === c.a);
      di(c.da, `Contro ${ps[c.a].name} marciava già la potenza chiamata da ${ps[gia].name}: la vostra non si è mossa, e vi rende il dono di ${n(CHIAMATA_DONO)} scudi.`);
      return false;
    });
  }

  /** Paci e alleanze firmate quest'anno: una per coppia, un alleato solo, e chi intanto si era messo in marcia torna indietro. */
  function paci(x: Parte, b: Parte): void {
    const q = st.q, vive = (x.trattati ?? []).filter(t => t.fino >= q);
    // i due si erano proposti la pace a vicenda, e tutti e due hanno accettato: vale la più lunga
    if (x.trattati) x.trattati = x.trattati.filter(t => t.fino < q || t === vive.filter(y => coppia(y.a, y.b) === coppia(t.a, t.b)).sort((y, z) => z.fino - y.fino)[0]);
    const vecchia = (y: { a: number; b: number; dal: number }) => !!b.alleanze?.some(z => z.a === y.a && z.b === y.b && z.dal === y.dal);
    const alleato = new Map<number, number>();
    if (x.alleanze) x.alleanze = [...x.alleanze].sort((y, z) => +vecchia(z) - +vecchia(y) || primo(y.b) - primo(z.b)).filter(y => {
      if (!alleato.has(y.a) && !alleato.has(y.b)) return alleato.set(y.a, y.b).set(y.b, y.a), true;
      if (alleato.get(y.a) === y.b) return false; // se l'erano proposta a vicenda
      x.mail = x.mail!.filter(m => !(m.to === y.a && m.d.k === 'allianceAnswer' && m.d.by === y.b && m.d.ok));
      for (const [i, j] of [[y.a, y.b], [y.b, y.a]]) {
        cancella(i, 'alliance', d => d.other === j);
        const altro = alleato.get(i) ?? alleato.get(j)!, chi = alleato.has(i) ? 'voi avevate' : `${ps[j].name} aveva`;
        di(i, `L'alleanza con ${ps[j].name} non si fa: lo stesso anno ${chi} già firmato quella con ${ps[altro].name}, e di alleati se ne ha uno solo.`);
      }
      return false;
    });
    const nuove = [...(x.trattati ?? []).filter(t => t.dal === q && t.fino >= q), ...(x.alleanze ?? []).filter(y => !vecchia(y)), ...(x.protezioni ?? []).filter(c => c.firma === q).map(c => ({ a: c.m, b: c.p }))];
    const amici = new Set(nuove.map(y => coppia(y.a, y.b)));
    if (!amici.size) return;
    for (const p of (x.proposte ?? []).filter(y => amici.has(coppia(y.from, y.to)))) ps[p.from].scudi += p.dono;
    if (x.proposte) x.proposte = x.proposte.filter(y => !amici.has(coppia(y.from, y.to)));
    for (const c of (x.campagne ?? []).filter(y => amici.has(coppia(y.owner, y.target)))) {
      const anni = Math.max(0, q - c.q);
      (x.marcia ??= []).push({ owner: c.owner, n: c.n, cat: c.cat, back: q + 1 + anni, anni: Math.max(1, anni), from: c.target });
      x.mail!.push({ to: c.owner, d: { k: 'treatyRecall', target: c.target, n: c.n } });
    }
    if (x.campagne) x.campagne = x.campagne.filter(y => !amici.has(coppia(y.owner, y.target)));
    for (const s of (x.assedi ?? []).filter(y => amici.has(coppia(y.owner, y.target)))) {
      const anni = travelYears(g, s.owner, s.target);
      (x.marcia ??= []).push({ owner: s.owner, n: s.n, cat: s.cat, back: q + 1 + anni, anni, from: s.target });
      x.mail!.push({ to: s.target, d: { k: 'lifted', by: s.owner } });
    }
    if (x.assedi) x.assedi = x.assedi.filter(y => !amici.has(coppia(y.owner, y.target)));
  }
}

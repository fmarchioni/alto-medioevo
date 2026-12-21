/**
 * Multiplayer: quel che due persone hanno fatto lo stesso anno senza poterlo sapere, e che non può valere per tutte e due (nel gioco a
 * turni chi viene dopo vede che è già stato fatto). Si decide dopo aver unito le copie delle persone, prima dei computer. Vale il primo
 * nell'ordine di `copie`, che gira di un posto ogni anno: la velocità con cui si è giocato non conta. Chi ci rimette riha quel che
 * ha speso, e lo legge in un dispaccio.
 */
import { addFavore, pactsOf, type FactionId } from '../domain/fazioni';
import { fazioniParenti, nomeConsorte, personaOf, PRESTIGIO_NOZZE, type Matrimonio } from '../domain/famiglia';
import { quantoBene, sposta, type PrestitoCasata } from '../domain/prestiti';
import { RITORSIONE_ANNI } from '../expansions/spade-castelli/protezione';
import { FELLONI_ID, NOME_FELLONE } from '../domain/felloni';
import type { Game } from '../domain/turn';
import type { GameState } from '../domain/types';
import { CONSOLE_COSTO, rimborsaDivisione } from '../expansions/vie-mercanti/fiera';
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

  nozze();
  prestitiCasata();
  const prima = parti(base) as Parte[];
  (parti(st) as Parte[]).forEach((x, k) => {
    const b = prima[k];
    prestiti(x, b, k);
    consoli(x, b);
    chiamate(x, b);
    protezioni(x, b, k);
    paci(x, b);
    soldati(x, b);
    divisioni(x, b);
  });
  return out;

  /** La copia in cui è nata una cosa nuova (`c` la cerca nello stato di una copia): la sua precedenza. */
  function autore(c: (s: GameState) => boolean): number {
    return primo(ordine.find(i => c(copie.get(i)!)) ?? -1);
  }
  /** toglie dalla cronaca di quest'anno un fatto della famiglia */
  function cancellaFamiglia(i: number, quale: (f: Record<string, unknown>) => boolean): void {
    const k = (st.chronicle ?? []).findIndex(e => e.year === g.year && e.player === i && (e.fact as { t: string }).t === 'famiglia' && quale(e.fact as unknown as Record<string, unknown>));
    if (k >= 0) st.chronicle!.splice(k, 1);
  }

  /**
   * Dinastia, le nozze: la stessa persona sposata in due copie (due proposte accettate, o una accettata mentre la sua casata la
   * dava altrove). Vale il matrimonio di chi viene prima; l'altro non si celebra: la dote torna indietro, il prestigio pure.
   */
  function nozze(): void {
    const d = st.dinastia;
    if (!d?.matrimoni?.length || !d.persone) return;
    const vecchi = new Set((base.dinastia?.matrimoni ?? []).map(m => m.id)), sposati = new Set<number>();
    const due = (m: Matrimonio) => [m.a, ...(m.con.k === 'casata' ? [m.con.id] : [])];
    for (const m of d.matrimoni) if (vecchi.has(m.id) && m.fine === undefined) due(m).forEach(id => sposati.add(id));
    const nuovi = d.matrimoni.filter(m => !vecchi.has(m.id)).map(m => ({ m, o: autore(s => !!s.dinastia?.matrimoni?.some(y => y.id === m.id)) })).sort((a, b) => a.o - b.o);
    for (const { m } of nuovi) {
      const gia = due(m).find(id => sposati.has(id));
      if (gia === undefined) {
        due(m).forEach(id => sposati.add(id));
        continue;
      }
      const x = personaOf(d, m.a), i = x.casa, y = m.con.k === 'casata' ? personaOf(d, m.con.id) : undefined, coniuge = nomeConsorte(d, m, x.id);
      if (y) {
        const sposa = x.gender === 6 ? i : y.casa, sposo = sposa === i ? y.casa : i;
        ps[sposo].scudi -= m.dote;
        ps[sposa].scudi += m.dote;
        for (const c of [i, y.casa]) d.casate[c].lustro = (d.casate[c].lustro ?? 0) - PRESTIGIO_NOZZE.casata;
      } else {
        ps[i].scudi -= x.gender === 1 ? m.dote : -m.dote;
        if (m.con.k === 'fazione') d.casate[i].lustro = (d.casate[i].lustro ?? 0) - ((PRESTIGIO_NOZZE as Partial<Record<string, number>>)[m.con.f] ?? 0);
      }
      d.matrimoni = d.matrimoni.filter(z => z !== m);
      if (m.con.k === 'fazione' && ps[i].patti && !fazioniParenti(d, i).includes(m.con.f)) {
        const f: FactionId = m.con.f;
        ps[i].patti = pactsOf(ps[i]).filter(p => !(p.faction === f && p.kind === 'parentela'));
      }
      const chi = personaOf(d, gia), altro = d.matrimoni.find(z => z.fine === undefined && due(z).includes(gia))!;
      const testo = `Le nozze di ${x.nome} con ${coniuge} non si celebrano: lo stesso anno ${chi.nome} aveva già sposato ${nomeConsorte(d, altro, gia)}.${m.dote ? ' La dote torna a chi l\'aveva pagata.' : ''}`;
      for (const [c, nome] of [[i, x.nome], ...(y ? [[y.casa, y.nome] as const] : [])] as const) {
        cancellaFamiglia(c, f => f.k === 'nozze' && f.chi === nome);
        di(c, testo);
      }
    }
  }

  /**
   * Dinastia, i prestiti di casata: una richiesta l'anno per vincolo (la casata madre e il ramo se la sono chiesta a vicenda: vale
   * quella di chi viene prima), e un signore del computer che ha prestato in due copie più di quanto aveva riprende la differenza
   * dall'ultimo prestito, per quanto il debitore ne ha ancora.
   */
  function prestitiCasata(): void {
    const d = st.dinastia;
    if (!d) return;
    const vecchie = new Set((base.dinastia?.richiesteCasata ?? []).map(r => r.id)), visti = new Map<string, number>();
    const nuove = (d.richiesteCasata ?? []).filter(r => !vecchie.has(r.id)).sort((a, b) => primo(a.da) - primo(b.da));
    for (const r of nuove) {
      const gia = visti.get(coppia(r.da, r.a));
      if (gia === undefined) {
        visti.set(coppia(r.da, r.a), r.da);
        continue;
      }
      d.richiesteCasata = d.richiesteCasata!.filter(z => z !== r);
      di(r.da, `Lo stesso anno ${ps[gia].name} vi aveva già chiesto un prestito, e fra voi se ne chiede uno l'anno: la vostra richiesta di ${quantoBene(r.bene, r.qty)} non è partita.`);
    }
    const prima = new Set((base.dinastia?.prestiti ?? []).map(p => p.id));
    const ha = (i: number, bene: PrestitoCasata['bene']) => (bene === 'scudi' ? ps[i].scudi : g.rules?.prestiti?.ha(g, i, bene) ?? 0);
    // solo chi presta dal turno di un altro (il computer risponde subito) può aver prestato due volte la stessa cosa
    const altrui = (d.prestiti ?? []).filter(p => !prima.has(p.id)).map(p => ({ p, o: autore(s => !!s.dinastia?.prestiti?.some(y => y.id === p.id) && s.current !== p.da) }))
      .filter(x => x.o < 99).sort((a, b) => b.o - a.o);
    for (const { p } of altrui) {
      const manca = -ha(p.da, p.bene);
      if (manca <= 0 || p.bene === 'scudi' && !ps[p.da].bot) continue;
      const torna = Math.min(manca, p.qty, Math.max(0, Math.floor(ha(p.a, p.bene))));
      if (torna <= 0) continue;
      sposta(g, p.a, p.da, p.bene, torna);
      p.qty -= torna;
      if (!p.qty) {
        d.prestiti = d.prestiti!.filter(z => z !== p);
        cancellaFamiglia(p.a, f => f.k === 'prestito' && f.casa === p.da && f.esito === 'concesso');
        cancellaFamiglia(p.da, f => f.k === 'prestito' && f.casa === p.a && f.esito === 'prestato');
      }
      di(p.a, `${ps[p.da].name} aveva promesso lo stesso anno anche a un altro parente quel che vi prestava, e non bastava per due: si riprende ${quantoBene(p.bene, torna)}${p.qty ? `, e ve ne resta in prestito ${quantoBene(p.bene, p.qty)}` : ''}.`);
    }
  }

  /**
   * Dinastia a vocazioni, la protezione: il mercante ha un protettore solo. Due patti firmati lo stesso anno (il guerriero ha accettato
   * mentre il mercante giocava la carta di un altro): vale quello di chi viene prima; la carta giocata torna in mano al mercante.
   */
  function protezioni(x: Parte, b: Parte, k: number): void {
    if (!x.protezioni?.length) return;
    type P = NonNullable<Parte['protezioni']>[number];
    const stessa = (c: P) => (y: P) => y.m === c.m && y.p === c.p && y.firma === c.firma;
    const vecchia = (c: P) => !!b.protezioni?.some(stessa(c));
    const o = (c: P) => (vecchia(c) ? -1 : autore(s => !!(parti(s) as Parte[])[k]?.protezioni?.some(stessa(c))));
    const protetto = new Map<number, number>();
    x.protezioni = [...x.protezioni].sort((c, e) => o(c) - o(e)).filter(c => {
      const gia = protetto.get(c.m);
      if (gia === undefined) return protetto.set(c.m, c.p), true;
      const carta = b.cartaProtezione?.find(y => y.m === c.m && y.p === c.p);
      if (carta && !x.cartaProtezione?.some(y => y.m === c.m && y.p === c.p)) (x.cartaProtezione ??= []).push(structuredClone(carta));
      if (x.mail) x.mail = x.mail.filter(m => !((m.to === c.m && m.d.k === 'protRisposta' && m.d.by === c.p) || (m.to === c.p && m.d.k === 'protCarta' && m.d.by === c.m)));
      cancella(c.m, 'protFirmata', dd => dd.other === c.p);
      cancella(c.p, 'protFirmata', dd => dd.other === c.m);
      di(c.m, `Il patto di protezione con ${ps[c.p].name} non vale: lo stesso anno vi eravate già messo sotto la protezione di ${ps[gia].name}, e di protettore se ne ha uno.${carta ? ' La carta del suo rilancio è di nuovo vostra.' : ''}`);
      di(c.p, `Il patto di protezione con ${ps[c.m].name} non vale: lo stesso anno si era già messo sotto la protezione di ${ps[gia].name}.`);
      return false;
    });
  }

  /**
   * Spade e Castelli, soldati tolti da due parti: dal fortino di un signore partono anche soldati mossi da un altro (la ritorsione
   * pagata dal protetto, il soccorso a un protetto contro chi gli muove guerra), mentre lui li manda altrove. Partono quelli che ci sono;
   * una ritorsione che resta senza soldati non parte, e la quota torna al protetto.
   */
  function soldati(x: Parte, b: Parte): void {
    const sono = (v: unknown, w: unknown[] | undefined) => !!w?.some(y => JSON.stringify(y) === JSON.stringify(v));
    x.soldati?.forEach((v, i) => {
      let manca = -v;
      if (manca <= 0) return;
      for (const c of (x.campagne ?? []).filter(c => c.owner === i && c.per !== undefined && c.q === st.q && !sono(c, b.campagne))) {
        const t = Math.min(manca, c.n);
        if (!t) continue;
        c.n -= t;
        manca -= t;
        const patto = x.protezioni?.find(y => y.m === c.per && y.p === i), quota = c.n ? 0 : (patto?.quota ?? 0) * RITORSIONE_ANNI;
        ps[c.per!].scudi += quota;
        ps[i].scudi -= quota;
        if (!c.n && patto) delete patto.ritorsione;
        di(c.per!, c.n ? `${ps[i].name} aveva già mandato altrove parte dei soldati: contro ${ps[c.target].name} marciano solo in ${n(c.n)}.`
          : `${ps[i].name} aveva già mandato altrove i soldati del fortino: la ritorsione contro ${ps[c.target].name} non parte, e vi rende i ${n(quota)} scudi.`);
      }
      for (const a of (x.aiuti ?? []).filter(a => a.owner === i && a.tutela && !sono(a, b.aiuti))) {
        const t = Math.min(manca, a.n);
        a.n -= t;
        manca -= t;
      }
      if (x.campagne) x.campagne = x.campagne.filter(c => c.n > 0 || c.owner !== i);
      if (x.aiuti) x.aiuti = x.aiuti.filter(a => a.n > 0 || a.owner !== i);
      x.soldati![i] = -manca;
    });
  }

  /**
   * Vie dei mercanti, Dinastia: il parente accetta metà del contratto mentre il vincitore, lo stesso anno, spedisce. Se ha spedito
   * tutto la carovana è partita: la divisione non vale, e il parente non ha nulla da spedire. Se ha spedito al più la sua metà la
   * divisione vale, e gli torna la penale pagata per la metà del parente (con il buon nome, se la sua metà è intera).
   */
  function divisioni(x: Parte, b: Parte): void {
    for (const imp of x.impegni ?? []) {
      const prima = b.impegni?.find(y => y.id === imp.id);
      if (!prima || prima.spedito || !imp.spedito) continue;
      const mezzo = x.impegni!.find(y => y.player !== imp.player && y.c.id === imp.c.id && !b.impegni?.some(z => z.id === y.id));
      if (!mezzo) continue;
      if (imp.spedito.qty <= imp.c.qty) {
        const i = imp.player, nuova = (m: NonNullable<Parte['mail']>[number]) => !b.mail?.some(z => JSON.stringify(z) === JSON.stringify(m));
        const intera = imp.spedito.qty >= imp.c.qty, rimborso = rimborsaDivisione(ps, (x.prestigio ??= []), imp);
        if (!rimborso) continue;
        // la sua metà è partita intera: la notizia della merce mancante non vale più
        if (intera) {
          x.mail = x.mail?.filter(m => !(m.to === i && m.d.k === 'fieraMancata' && (m.d.c as { id?: number })?.id === imp.c.id && nuova(m)));
          cancella(i, 'fairFail', () => true);
        }
        const fatta = x.mail?.find(m => m.to === i && m.d.k === 'divisioneFatta' && nuova(m));
        if (fatta) fatta.d.rimborso = rimborso;
        else di(i, `Il contratto è diviso con ${ps[mezzo.player].name}: della penale per la merce mancante vi tornano ${n(rimborso)} scudi.`);
        continue;
      }
      imp.c = structuredClone(prima.c);
      x.impegni = x.impegni!.filter(y => y !== mezzo);
      if (x.mail) x.mail = x.mail.filter(m => !(m.d.k === 'divisioneFatta' && (m.to === imp.player || m.to === mezzo.player)));
      cancella(imp.player, 'fairSplit', () => true);
      cancella(mezzo.player, 'fairSplit', () => true);
      di(mezzo.player, `${ps[imp.player].name} aveva già spedito tutta la merce del contratto, lo stesso anno in cui accettavate di dividerlo: la vostra metà non c'è più, e non dovete spedire nulla.`);
    }
  }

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

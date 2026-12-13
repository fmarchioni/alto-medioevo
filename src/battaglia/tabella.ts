/**
 * La battaglia a tabella (prova, 2026-12-10): il campo aperto come una partita a mosse e contromosse, al posto della fisica degli
 * omini di sim.ts (che resta com'è e si usa ancora). Qui non c'è geometria: quattro reparti per parte, e ogni secondo ciascuno fa
 * danno al bersaglio che ha, con i moltiplicatori di TABELLA. Gli omini del campo animato, se lo si collegherà, mostreranno il
 * risultato senza deciderlo.
 *
 * Le mosse:
 *  - i fanti "tengono la linea" (avvolgono chi è meno numeroso) o "serrano i ranghi" (reggono l'avvolgimento e la carica, ma sono
 *    un bersaglio fitto per frecce e trabucchi); cambiare costa qualche secondo;
 *  - arcieri e cavalieri puntano da soli il reparto nemico più pericoloso (pericolo: uomini × peso), oppure quello che si ordina;
 *  - la cavalleria si lancia una volta: arriva, carica (colpi più forti) e resta in mischia; al lancio dà morale per qualche secondo;
 *  - i trabucchi tirano sui fanti, e si possono distruggere.
 * Vince chi resta in piedi: si va in rotta col morale sotto la soglia o con troppi caduti; al tramonto, chi ha più uomini × morale.
 *
 * Il computer (comandante) gioca la risposta buona a ogni mossa, con un ritardo di reazione come quello di chi gioca.
 */

export type Parte = 'att' | 'dif';
export type Reparto = 'fanti' | 'arcieri' | 'cavalieri' | 'trabucchi';
export type Formazione = 'linea' | 'compatta';
export const REPARTI: readonly Reparto[] = ['fanti', 'arcieri', 'cavalieri', 'trabucchi'];

/** Tutte le regole. I danni sono per uomo (per trabucco) al secondo, in uomini; poi i moltiplicatori. */
export const TABELLA = {
  /** quanto fa ciascuno, al secondo */
  danno: { fanti: 0.02, arcieri: 0.006, cavalieri: 0.02, trabucchi: 0.12 },
  /** fanti contro fanti: combatte il fronte (tanti quanti ne ha davanti il nemico); la linea più numerosa lo allunga e avvolge (+avvolge per ogni parte in più, fino a tetto), non i ranghi serrati */
  linea: { avvolge: 2, tetto: 0.4 },
  /** i ranghi serrati: ricevono meno colpi dai fanti, ne danno meno; frecce e pietre li trovano fitti; la carica ci rimbalza */
  compatta: { riceveFanti: 0.75, daFanti: 0.9, riceveFrecce: 1.25, riceveTrabucchi: 1.6, riceveCavalli: 0.5, rendeCavalli: 1.6 },
  /** le frecce su ciascun reparto (i fanti in linea: 1; in ranghi serrati, compatta.riceveFrecce) */
  frecce: { fanti: 1, arcieri: 0.8, cavalieri: 0.7, trabucchi: 0.3 },
  /** i cavalieri su ciascun reparto (i fanti in linea: presi di fianco); e quanto rende chi li riceve, per uomo, rispetto ai fanti */
  cavalli: { fanti: 1.2, arcieri: 2.8, cavalieri: 1, trabucchi: 1.5 },
  rende: { fanti: 0.8, arcieri: 0.3, cavalieri: 1, trabucchi: 0 },
  /** la cavalleria: secondi per arrivare sul bersaglio, secondi di carica e quanto vale, morale al lancio e per quanti secondi;
   *  chi la riceve ne impegna al più `impegna` per cavaliere; i fanti in linea presi di fianco perdono morale ogni secondo;
   *  cambiare bersaglio dopo il lancio costa `cambio` secondi (si ritirano e si riformano: non colpiscono, e le frecce li trovano);
   *  sui fanti già impegnati nella mischia la carica vale `impegnati` volte di più (presi di fianco); presi alle spalle dalla
   *  cavalleria nemica mentre puntano altro, colpiscono e rendono così (metà si difende, metà continua) */
  cavalleria: { arrivo: 3, slancio: 6, carica: 2.2, morale: 15, durata: 8, impegna: 1.5, fianco: 0.4, cambio: 8, impegnati: 1.5, assaliti: 0.3 },
  /** i trabucchi: quanti uomini vale abbatterne uno */
  trabucco: { vita: 30 },
  /** l'avanzata di chi assale: secondi dall'ordine alla mischia (sotto le frecce) */
  avanzata: 12,
  /** cambiare formazione: secondi, e intanto i fanti danno e ricevono così */
  cambio: { secondi: 4, danno: 0.6, riceve: 1.2 },
  /** il morale: di partenza; quanto ne costa perdere tutto l'esercito (in proporzione); sotto `rotta` si fugge, e anche oltre
   *  `caduti` (parte dell'esercito); il danno vale da `minimo` (morale 0) a 1 (morale di partenza) */
  morale: { inizio: 70, perdite: 120, rotta: 20, caduti: 0.7, minimo: 0.8 },
  /** chi fugge perde ancora questa parte di chi resta (l'inseguimento) */
  inseguimento: 0.2,
  /** il caso: ogni secondo i danni ±rumore; per tutta la battaglia, la giornata di ciascuna parte ±giornata */
  caso: { rumore: 0.3, giornata: 0.2 },
  /** pericolo di ciascun reparto per la scelta automatica del bersaglio (uomini × peso; un trabucco vale trabucco.vita uomini) */
  peso: { fanti: 1, arcieri: 1, cavalieri: 1.2, trabucchi: 1 },
  /** la battaglia finisce al tramonto */
  tramonto: 300,
};

export interface Esercito {
  fanti: number; arcieri: number; cavalieri: number; trabucchi: number;
  formazione: Formazione;
  /** secondi che mancano alla fine del cambio di formazione */
  cambio: number;
  /** bersaglio ordinato (null: automatico, il più pericoloso) */
  mira: { arcieri: Reparto | null; cavalieri: Reparto | null };
  /** la cavalleria: ferma; lanciata al secondo `da` contro `su` (arriva dopo cavalleria.arrivo) */
  cavalleria: { da: number; su: Reparto } | null;
  morale: number;
  /** quando ha lanciato la cavalleria, per la spinta del morale */
  spinta?: number;
  giornata: number;
  inizio: number;
}

export interface Forze { fanti: number; arcieri: number; cavalieri: number; trabucchi?: number }
export interface Fine { vince: Parte; come: 'rotta' | 'tramonto' }

const nemico = (p: Parte): Parte => (p === 'att' ? 'dif' : 'att');
const uomini = (e: Esercito) => e.fanti + e.arcieri + e.cavalieri;

/** Il caso con un seme (mulberry32). */
function caso(seme: number): () => number {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Battaglia {
  t = 0;
  readonly e: Record<Parte, Esercito>;
  /** quando chi assale ha dato l'ordine di avanzare; la mischia comincia avanzata secondi dopo */
  attacco?: number;
  /** sul campo animato (regista.ts): la mischia comincia quando gli omini si toccano, e si tira quando gli arcieri sono a tiro */
  contatto?: boolean;
  tiro?: boolean;
  /** quando è cominciata la mischia */
  tMischia?: number;
  fine?: Fine;
  /** le mosse fatte, per la cronaca e per contarle */
  readonly mosse: { t: number; p: Parte; m: string }[] = [];
  private readonly rnd: () => number;

  constructor(att: Forze, dif: Forze, seme = 1) {
    this.rnd = caso(seme);
    const crea = (f: Forze): Esercito => ({
      fanti: f.fanti, arcieri: f.arcieri, cavalieri: f.cavalieri, trabucchi: f.trabucchi ?? 0,
      formazione: 'linea', cambio: 0, mira: { arcieri: null, cavalieri: null }, cavalleria: null,
      morale: TABELLA.morale.inizio, giornata: 1 + TABELLA.caso.giornata * (2 * this.rnd() - 1), inizio: f.fanti + f.arcieri + f.cavalieri,
    });
    this.e = { att: crea(att), dif: crea(dif) };
  }

  get mischia(): boolean { return this.contatto ?? (this.attacco !== undefined && this.t >= this.attacco + TABELLA.avanzata); }

  // ------------------------------------------------------------------ gli ordini

  avanza(): void { if (this.attacco === undefined) { this.attacco = this.t; this.mosse.push({ t: this.t, p: 'att', m: 'avanti' }); } }
  formazione(p: Parte, f: Formazione): void {
    const e = this.e[p];
    if (e.formazione === f) return;
    // prima del via si schiera gratis
    e.formazione = f; e.cambio = this.t > 0 ? TABELLA.cambio.secondi : 0;
    this.mosse.push({ t: this.t, p, m: f });
  }
  mira(p: Parte, r: 'arcieri' | 'cavalieri', su: Reparto | null): void {
    const e = this.e[p];
    if (e.mira[r] === su) return;
    e.mira[r] = su;
    this.mosse.push({ t: this.t, p, m: `${r}→${su ?? 'auto'}` });
    // la cavalleria già lanciata cambia strada: si ritira, si riforma e carica di nuovo (cavalleria.cambio secondi in tutto)
    if (r === 'cavalieri' && e.cavalleria && this.bersaglio(p, 'cavalieri') !== e.cavalleria.su) e.cavalleria = { da: this.t + TABELLA.cavalleria.cambio - TABELLA.cavalleria.arrivo, su: this.bersaglio(p, 'cavalieri') };
  }
  lancia(p: Parte): void {
    const e = this.e[p];
    if (e.cavalleria || e.cavalieri < 1) return;
    e.cavalleria = { da: this.t, su: this.bersaglio(p, 'cavalieri') }; e.spinta = this.t;
    this.mosse.push({ t: this.t, p, m: `carica→${e.cavalleria.su}` });
  }

  // ------------------------------------------------------------------ cosa si vede

  /** Il bersaglio di arcieri o cavalieri di `p`: quello ordinato, se c'è ancora, altrimenti il reparto nemico più pericoloso. */
  bersaglio(p: Parte, r: 'arcieri' | 'cavalieri'): Reparto {
    const n = this.e[nemico(p)], o = this.e[p].mira[r];
    if (o && this.forza(n, o) > 0.5) return o;
    let meglio: Reparto = 'fanti', max = -1;
    for (const x of REPARTI) {
      const v = this.forza(n, x) * TABELLA.peso[x];
      if (v > max) { max = v; meglio = x; }
    }
    return meglio;
  }
  /** uomini del reparto (i trabucchi in uomini: trabucco.vita ciascuno) */
  forza(e: Esercito, r: Reparto): number { return r === 'trabucchi' ? e.trabucchi * TABELLA.trabucco.vita : e[r]; }
  /** la cavalleria di `p` è arrivata sul bersaglio? e sta caricando? */
  arrivata(p: Parte): boolean { const c = this.e[p].cavalleria; return !!c && this.t >= c.da + TABELLA.cavalleria.arrivo; }
  inCarica(p: Parte): boolean { const c = this.e[p].cavalleria; return !!c && this.arrivata(p) && this.t < c.da + TABELLA.cavalleria.arrivo + TABELLA.cavalleria.slancio; }
  /** il morale che conta adesso: con la spinta del lancio della cavalleria */
  morale(p: Parte): number {
    const e = this.e[p], C = TABELLA.cavalleria;
    return e.morale + (e.spinta !== undefined && this.t - e.spinta < C.durata ? C.morale : 0);
  }

  // ------------------------------------------------------------------ il tempo

  passo(dt = 0.25): void {
    if (this.fine) return;
    const T = TABELLA, danni: Record<Parte, Record<Reparto, number>> = {
      att: { fanti: 0, arcieri: 0, cavalieri: 0, trabucchi: 0 }, dif: { fanti: 0, arcieri: 0, cavalieri: 0, trabucchi: 0 },
    };
    const fianco: Record<Parte, boolean> = { att: false, dif: false };
    for (const p of ['att', 'dif'] as const) {
      const q = nemico(p), a = this.e[p], b = this.e[q];
      const forza = (T.morale.minimo + (1 - T.morale.minimo) * Math.min(1.2, Math.max(0, this.morale(p)) / T.morale.inizio)) * a.giornata;
      const colpo = (x: number) => x * forza * (1 + T.caso.rumore * (2 * this.rnd() - 1)) * dt;
      // i fanti impegnati dalla cavalleria nemica arrivata su di loro non combattono gli altri fanti
      const cavB = this.arrivata(q) ? b.cavalleria!.su : null;
      const fantiImpegnati = cavB === 'fanti' ? Math.min(a.fanti, b.cavalieri * T.cavalleria.impegna) : 0;
      // fanti contro fanti, nella mischia
      if (this.mischia && a.fanti > 0) {
        const liberi = a.fanti - fantiImpegnati;
        let m = 1;
        if (a.formazione === 'compatta') m *= T.compatta.daFanti;
        if (b.formazione === 'compatta') m *= T.compatta.riceveFanti;
        else if (a.formazione === 'linea' && b.fanti > 0) m *= 1 + Math.min(T.linea.tetto, T.linea.avvolge * Math.max(0, a.fanti / b.fanti - 1));
        if (a.cambio > 0) m *= T.cambio.danno;
        if (b.cambio > 0) m *= T.cambio.riceve;
        // senza fanti davanti, i fanti vanno sugli arcieri
        const su: Reparto = b.fanti >= 1 ? 'fanti' : b.arcieri >= 1 ? 'arcieri' : 'trabucchi';
        // il fronte: tanti quanti ne ha davanti il nemico (senza fanti davanti, tutti)
        const fronte = b.fanti >= 1 ? Math.min(liberi, b.fanti) : liberi;
        danni[q][su] += colpo(T.danno.fanti * fronte * m);
      }
      // le frecce
      if (a.arcieri > 0 && this.tiro !== false) {
        const su = this.bersaglio(p, 'arcieri');
        let m = T.frecce[su];
        if (su === 'fanti' && b.formazione === 'compatta') m = T.compatta.riceveFrecce;
        danni[q][su] += colpo(T.danno.arcieri * a.arcieri * m);
      }
      // i trabucchi sui fanti (sugli arcieri, se di fanti non ce n'è)
      if (a.trabucchi > 0 && this.tiro !== false) {
        const su: Reparto = b.fanti >= 1 ? 'fanti' : 'arcieri';
        const m = su === 'fanti' && b.formazione === 'compatta' ? T.compatta.riceveTrabucchi : 1;
        danni[q][su] += colpo(T.danno.trabucchi * a.trabucchi * m);
      }
      // la cavalleria arrivata: colpisce il suo bersaglio, che le rende i colpi
      if (this.arrivata(p) && a.cavalieri > 0) {
        const su = a.cavalleria!.su;
        // nessuna intercettazione automatica: presi alle spalle dalla cavalleria nemica mentre puntano altro, continuano sul loro
        // bersaglio con metà dei colpi (l'altra metà si difende); per voltarsi devono cambiare bersaglio (cavalleria.cambio)
        const assaliti = su !== 'cavalieri' && this.arrivata(q) && b.cavalleria!.su === 'cavalieri' && b.cavalieri > 0;
        let m = T.cavalli[su], rende = T.rende[su];
        if (su === 'fanti' && b.formazione === 'compatta') { m = T.compatta.riceveCavalli; rende *= T.compatta.rendeCavalli; }
        else if (su === 'fanti') fianco[q] = true;
        if (this.inCarica(p)) m *= T.cavalleria.carica;
        if (su === 'fanti' && this.mischia) m *= T.cavalleria.impegnati;
        if (assaliti) m *= T.cavalleria.assaliti;
        danni[q][su] += colpo(T.danno.cavalieri * a.cavalieri * m);
        // i colpi resi: cavalieri contro cavalieri che si puntano a vicenda colpiscono ciascuno dalla sua parte; altrimenti chi è
        // colpito rende (i cavalieri nemici occupati altrove, o a riformarsi, con la metà che si difende)
        const reciproco = su === 'cavalieri' && this.arrivata(q) && b.cavalleria!.su === 'cavalieri';
        if (!reciproco) {
          if (su === 'cavalieri' && this.arrivata(q)) rende *= T.cavalleria.assaliti;
          const impegnati = Math.min(this.forza(b, su), a.cavalieri * T.cavalleria.impegna);
          const fq = (T.morale.minimo + (1 - T.morale.minimo) * Math.min(1.2, Math.max(0, this.morale(q)) / T.morale.inizio)) * b.giornata;
          danni[p].cavalieri += T.danno.fanti * impegnati * rende * fq * (1 + T.caso.rumore * (2 * this.rnd() - 1)) * dt;
        }
      }
    }
    // i danni, poi il morale
    for (const p of ['att', 'dif'] as const) {
      const e = this.e[p], prima = uomini(e);
      for (const r of REPARTI) {
        if (r === 'trabucchi') e.trabucchi = Math.max(0, e.trabucchi - danni[p].trabucchi / T.trabucco.vita);
        else e[r] = Math.max(0, e[r] - danni[p][r]);
      }
      e.morale -= (T.morale.perdite * (prima - uomini(e))) / Math.max(1, e.inizio);
      if (fianco[p]) e.morale -= T.cavalleria.fianco * dt;
      if (e.cambio > 0) e.cambio = Math.max(0, e.cambio - dt);
    }
    this.t += dt;
    if (this.mischia && this.tMischia === undefined) this.tMischia = this.t;
    // la rotta: chi sta peggio, se tutti e due insieme
    const giu = (p: Parte) => this.morale(p) <= T.morale.rotta || uomini(this.e[p]) <= (1 - T.morale.caduti) * this.e[p].inizio;
    const ga = giu('att'), gd = giu('dif');
    if (ga || gd) {
      const fugge: Parte = ga && gd ? (this.morale('att') < this.morale('dif') ? 'att' : 'dif') : ga ? 'att' : 'dif';
      const e = this.e[fugge];
      for (const r of ['fanti', 'arcieri', 'cavalieri'] as const) e[r] *= 1 - T.inseguimento;
      this.fine = { vince: nemico(fugge), come: 'rotta' };
    } else if (this.t >= T.tramonto) {
      const v = (p: Parte) => uomini(this.e[p]) * Math.max(0, this.morale(p));
      this.fine = { vince: v('att') > v('dif') ? 'att' : 'dif', come: 'tramonto' };
    }
  }

  /** Quanti caduti per parte, rispetto all'inizio. */
  caduti(p: Parte): number { return this.e[p].inizio - uomini(this.e[p]); }
}

// ---------------------------------------------------------------------------------------------- il comandante

/**
 * La risposta buona a ciascuna mossa del nemico (la usa il computer, e il consigliere per chi gioca):
 *  - fanti: meno numerosi → ranghi serrati; più numerosi → linea; la cavalleria nemica sui miei fanti in linea → ranghi serrati;
 *  - arcieri: la cavalleria nemica sui miei arcieri → sulla cavalleria; i fanti nemici a ranghi serrati in mischia → sui fanti;
 *    altrimenti il più pericoloso;
 *  - cavalleria: se parte quella nemica, contro di lei (se la mia è ancora ferma); altrimenti, a mischia cominciata da `attesa` secondi, sugli arcieri nemici
 *    (sui fanti, se sono in linea e gli arcieri sono pochi).
 */
export function risposte(b: Battaglia, p: Parte, attesa = 4, prima?: Reparto): { formazione: Formazione; arcieri: Reparto | null; lancia: boolean; cavalieri: Reparto | null } {
  const q = nemico(p), a = b.e[p], n = b.e[q];
  const r = n.fanti > 0 ? a.fanti / n.fanti : 2;
  const cavN = n.cavalleria && n.cavalieri > 0 ? n.cavalleria.su : null;
  let formazione: Formazione = a.formazione;
  if (cavN === 'fanti') formazione = 'compatta';
  else if (r < 0.92) formazione = 'compatta';
  else if (r > 1.08) formazione = 'linea';
  let arcieri: Reparto | null = null;
  if (cavN === 'arcieri' || cavN === 'trabucchi') arcieri = 'cavalieri';
  else if (b.mischia && n.formazione === 'compatta' && n.fanti >= 1) arcieri = 'fanti';
  let cavalieri: Reparto | null = null, lancia = false;
  // la cavalleria nemica partita: la mia, se è ferma, la intercetta; se è già lanciata, corre la gara sul suo bersaglio
  if (cavN && !a.cavalleria) { cavalieri = 'cavalieri'; lancia = true; }
  else if (a.cavalleria) cavalieri = a.cavalleria.su;
  else {
    cavalieri = prima ?? (n.arcieri >= 0.15 * Math.max(1, n.fanti + n.arcieri) || n.formazione === 'compatta' ? 'arcieri' : 'fanti');
    // attesa: secondi dopo l'inizio della mischia (negativa: durante l'avanzata); Infinity: solo in risposta
    lancia = b.tMischia !== undefined && attesa >= 0 ? b.t >= b.tMischia + attesa : b.attacco !== undefined && b.t >= b.attacco + TABELLA.avanzata + attesa;
  }
  return { formazione, arcieri, lancia, cavalieri };
}

/**
 * Il computer (o il giocatore simulato) che gioca le risposte con un ritardo: un ordine si dà quando lo si vuole da `reazione`
 * secondi di fila. `salta` toglie una delle mosse (per misurare quanto vale).
 */
export function comandante(reazione = 2.5, attesa = 4, salta: Partial<Record<'formazione' | 'arcieri' | 'cavalleria', boolean>> = {}, prima?: Reparto) {
  const voglia = new Map<string, { v: string; da: number }>();
  const matura = (t: number, k: string, v: string) => {
    const w = voglia.get(k);
    if (!w || w.v !== v) { voglia.set(k, { v, da: t }); return reazione <= 0; }
    return t - w.da >= reazione - 1e-9;
  };
  return (b: Battaglia, p: Parte) => {
    if (p === 'att' && b.attacco === undefined) b.avanza();
    const r = risposte(b, p, attesa, prima), a = b.e[p];
    if (!salta.formazione && r.formazione !== a.formazione && matura(b.t, 'f', r.formazione)) b.formazione(p, r.formazione);
    if (!salta.arcieri && r.arcieri !== a.mira.arcieri && matura(b.t, 'a', String(r.arcieri))) b.mira(p, 'arcieri', r.arcieri);
    if (!salta.cavalleria) {
      if (!a.cavalleria && r.lancia && matura(b.t, 'l', 'si')) { a.mira.cavalieri = r.cavalieri; b.lancia(p); }
      else if (a.cavalleria && r.cavalieri !== a.mira.cavalieri && matura(b.t, 'c', String(r.cavalieri))) b.mira(p, 'cavalieri', r.cavalieri);
    }
  };
}

/** Le forze come le schiera il gioco (src/ui/battaglie.ts): 45 su cento arcieri, metà di questi in uomini a cavallo presi dai fanti. */
export function schiera(soldati: number, trabucchi = 0): Forze {
  const arcieri = Math.round(soldati * 0.45), cavalieri = Math.round((soldati * 0.45) / 2);
  return { fanti: Math.max(0, soldati - arcieri - cavalieri), arcieri, cavalieri, trabucchi };
}

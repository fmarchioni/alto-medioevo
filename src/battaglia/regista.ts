/**
 * Il regista (prova, 2026-12-10): la battaglia a tabella (tabella.ts) sul campo animato di sim.ts. Gli omini si muovono come
 * sempre (l'avanzata, la mischia, la cavalleria che galoppa), ma non si feriscono fra loro: chi cade lo decide la tabella, e il
 * regista toglie dal campo gli omini che mancano. Anche la rotta la decide la tabella; dopo, se ha vinto chi assale, la
 * battaglia va avanti con le regole di sim.ts (il saccheggio, la difesa del palazzo).
 *
 * Vale in campo aperto senza mura, quando assale chi gioca (Setup.tabella). Chi difende lo guida il comandante della tabella.
 */
import { forzaRango } from '../domain/ranghi';
import type { Consiglio } from './consigliere';
import type { Assalto, Formazione as FormazioneSim, Parte, Unita } from './sim';
import { Battaglia, comandante, risposte, TABELLA, type Formazione, type Reparto } from './tabella';

/** il computer che difende: risponde in tanti secondi, e carica tanti secondi dopo l'inizio della mischia */
export const REGISTA = { reazione: 2.5, incita: 12, attesa: 4 };

const tipoDi: Record<Reparto, (u: Unita) => boolean> = {
  fanti: u => u.tipo === 'fante' && !u.squadrone,
  arcieri: u => u.tipo === 'arciere',
  cavalieri: u => !!u.squadrone,
  trabucchi: u => u.tipo === 'catapulta',
};
const nemico = (p: Parte): Parte => (p === 'att' ? 'dif' : 'att');
export const formazioneSim = (f: Formazione): FormazioneSim => (f === 'linea' ? 'lunga' : 'compatta');
export const formazioneTabella = (f: FormazioneSim): Formazione => (f === 'lunga' ? 'linea' : 'compatta');
/** Il nome del reparto, per la pulsantiera e il consigliere: "i fanti", "sui fanti", "ai fanti". */
export const NOMI: Record<Reparto, string> = { fanti: 'i fanti', arcieri: 'gli arcieri', cavalieri: 'i cavalieri', trabucchi: 'i trabucchi' };
export const SU: Record<Reparto, string> = { fanti: 'sui fanti', arcieri: 'sugli arcieri', cavalieri: 'sui cavalieri', trabucchi: 'sui trabucchi' };
export const AI: Record<Reparto, string> = { fanti: 'ai fanti', arcieri: 'agli arcieri', cavalieri: 'ai cavalieri', trabucchi: 'ai trabucchi' };

export class Regista {
  readonly b: Battaglia;
  /** la tabella decide ancora (finché nessuno è in rotta) */
  attiva = true;
  /** quando la tabella ha deciso (secondi del campo), per il grido di vittoria; l'ultimo incitamento */
  private tFine?: number;
  private tIncita = -Infinity;
  private readonly dif = comandante(REGISTA.reazione, REGISTA.attesa);

  constructor(private readonly a: Assalto) {
    const conta = (p: Parte, r: Reparto) => this.campo(p, r).length * (r === 'trabucchi' ? 1 : a.per);
    const forze = (p: Parte) => ({ fanti: conta(p, 'fanti'), arcieri: conta(p, 'arcieri'), cavalieri: conta(p, 'cavalieri'), trabucchi: conta(p, 'trabucchi') });
    this.b = new Battaglia(forze('att'), forze('dif'), a.setup.seme ?? 1);
    // il tramonto lo decide il campo (sim.ts, DURATA)
    this.b.contatto = false;
    this.b.tiro = false;
    // il rango dei soldati: la giornata di ciascuno
    for (const p of ['att', 'dif'] as const) this.b.e[p].giornata *= forzaRango(a.setup.rango?.[p] ?? 1) * (p === 'dif' ? a.setup.vigore ?? 1 : 1);
    this.b.e.dif.formazione = formazioneTabella(a.setup.strategiaDif?.formazione ?? 'compatta');
    this.b.e.att.formazione = formazioneTabella(a.schema?.formazione ?? 'compatta');
  }

  /** Gli omini di `p` del reparto `r` ancora in campo. */
  private campo(p: Parte, r: Reparto): Unita[] {
    return this.a.unita.filter(u => u.parte === p && u.morto === undefined && !u.via && !u.rotta && u.posto === undefined && tipoDi[r](u));
  }

  // ------------------------------------------------------------------ gli ordini di chi gioca (da sim.ts)

  formazione(f: FormazioneSim): void { if (this.attiva) this.b.formazione('att', formazioneTabella(f)); }
  avanza(): void { if (this.attiva) this.b.avanza(); }
  lanciata(p: Parte): void { if (this.attiva) this.b.lancia(p); }
  mira(r: 'arcieri' | 'cavalieri', su: Reparto | null): void { if (this.attiva) this.b.mira('att', r, su); }

  /** Il bersaglio della cavalleria di `p` lanciata (per farla galoppare lì), o null. */
  bersaglioCavalleria(p: Parte): ((u: Unita) => boolean) | null {
    const c = this.b.e[p].cavalleria;
    return this.attiva && c ? tipoDi[c.su] : null;
  }

  // ------------------------------------------------------------------ il tempo

  passo(dt: number): void {
    if (!this.attiva) return;
    const a = this.a, b = this.b;
    // la mischia: quando gli omini si toccano (e poi resta); le frecce: quando qualcuno ha cominciato a tirare
    if (!b.contatto && a.mischiaInCorso()) b.contatto = true;
    if (!b.tiro && a.unita.some(u => (u.tipo === 'arciere' || u.tipo === 'catapulta') && u.colpi > 0)) b.tiro = true;
    // chi difende: le risposte della tabella; sul campo, la formazione e la carica
    const prima = b.e.dif.formazione;
    this.dif(b, 'dif');
    if (b.e.dif.formazione !== prima) a.formazioneDifesa(formazioneSim(b.e.dif.formazione));
    if (b.e.dif.cavalleria && a.cavalleria.dif?.fase === 'pronta') a.caricaCavalleria('dif');
    b.passo(dt);
    this.vittime();
    if (b.fine) {
      this.attiva = false;
      this.tFine = a.t;
      a.rottaDi(nemico(b.fine.vince));
    }
  }

  /** Toglie dal campo gli omini che la tabella dà per caduti: i più vicini al nemico. */
  private vittime(): void {
    const a = this.a;
    for (const p of ['att', 'dif'] as const) {
      const nemici = a.unita.filter(u => u.parte !== p && u.morto === undefined && !u.via && u.posto === undefined);
      for (const r of ['fanti', 'arcieri', 'cavalieri', 'trabucchi'] as const) {
        const us = this.campo(p, r), resta = this.b.forza(this.b.e[p], r) / (r === 'trabucchi' ? 1 : a.per);
        // un omino cade quando del suo gruppo di uomini ne resta meno di un quarto
        const vivi = r === 'trabucchi' ? Math.ceil(resta - 0.01) : Math.ceil(resta - 0.25);
        if (us.length <= vivi) continue;
        const d = (u: Unita) => Math.min(Infinity, ...nemici.map(v => Math.hypot(v.x - u.x, v.y - u.y)));
        us.sort((x, y) => d(x) - d(y));
        for (const u of us.slice(0, us.length - Math.max(0, vivi))) u.morto = a.t;
      }
    }
  }

  // ------------------------------------------------------------------ il consigliere

  /**
   * Il consiglio per chi assale: la risposta della tabella alla situazione (risposte), un ordine alla volta. Ogni consiglio
   * ha la sua battuta (public/battaglia/voci/t-*.mp3); senza ordini da dare, ogni tanto un incitamento (grido).
   */
  consiglio(inCorso: boolean): Consiglio | null {
    if (!this.attiva) return null;
    const b = this.b, e = b.e.att, n = b.e.dif;
    if (this.a.t === 0 && !inCorso) return { c: 'via', voce: 'via', testo: 'Siamo schierati: date il via, signore!', perche: 'gli arcieri tirano appena sono a tiro' };
    if (b.attacco === undefined && e.fanti >= 1) return { c: 'attacco', voce: 't-avanti', testo: 'Soldati, avanzate!', perche: 'chi assale deve andare a prenderli' };
    const r = risposte(b, 'att', REGISTA.attesa);
    if (r.formazione !== e.formazione && e.cambio <= 0) {
      return r.formazione === 'compatta'
        ? { c: 'form-compatta', voce: 't-ranghi', testo: n.cavalleria?.su === 'fanti' ? 'La loro cavalleria punta i fanti: serrate i ranghi!' : 'Sono più di noi: serrate i ranghi, signore!', perche: 'i ranghi serrati non si lasciano avvolgere, e la carica ci rimbalza' }
        : { c: 'form-lunga', voce: 't-linea', testo: 'Siamo più di loro: tenete la linea, signore!', perche: 'la linea più lunga li avvolge' };
    }
    if (!e.cavalleria && r.lancia && e.cavalieri >= 1) {
      return { c: 'cavalleria', voce: n.cavalleria ? 't-addosso' : 't-carica', testo: n.cavalleria ? 'La loro cavalleria è partita: addosso, ora!' : 'I fanti sono nella mischia: mandate la cavalleria!', perche: n.cavalleria ? 'presa alle spalle mentre punta altro, colpisce la metà' : 'il nemico è impegnato: la carica lo prende scoperto' };
    }
    if (r.arcieri !== e.mira.arcieri && e.arcieri >= 1) {
      return { c: `mira-arc-${r.arcieri ?? 'auto'}`, voce: `t-arc-${r.arcieri ?? 'auto'}`, testo: r.arcieri ? `Arcieri, ${SU[r.arcieri]}!` : 'Arcieri, sul nemico più pericoloso!', perche: r.arcieri === 'cavalieri' ? 'la loro cavalleria fa strage dei nostri arcieri' : r.arcieri === 'fanti' ? 'stretti nei ranghi sono un bersaglio fitto' : 'il pericolo è cambiato' };
    }
    return null;
  }

  /**
   * La voce da gridare adesso, data quella del consiglio: il consiglio (a tabella decisa, quello del saccheggio); senza consiglio, in mischia, un incitamento ogni REGISTA.incita secondi, secondo come va:
   * il morale e gli uomini rimasti, nostri contro i loro.
   */
  grido(voce: string | undefined): string | undefined {
    const a = this.a, b = this.b;
    if (this.tFine !== undefined) return voce;
    if (voce || !this.attiva || !b.contatto) return voce;
    // il grido resta in aria 1,5 secondi: se il banditore sta finendo un'altra battuta, lo prende appena tace
    if (a.t >= this.tIncita + REGISTA.incita) this.tIncita = a.t;
    if (a.t > this.tIncita + 1.5) return undefined;
    // come va: il morale, e quanti ne restano (in punti per cento dello schieramento iniziale)
    const resta = (p: Parte) => 100 * (1 - b.caduti(p) / b.e[p].inizio);
    const d = b.morale('att') - b.morale('dif') + resta('att') - resta('dif');
    return d > 8 ? 't-ammazzateli' : d < -8 ? 't-resistete' : 't-non-mollate';
  }
}

void TABELLA;

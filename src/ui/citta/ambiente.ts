/**
 * I suoni della città, mentre la si guarda (index.ts ne chiama `aggiorna` a ogni fotogramma e `ferma` quando la città sparisce):
 * - la campana della chiesa, un rintocco ogni CAMPANA_S secondi (se la chiesa c'è);
 * - il galoppo, in sottofondo finché si vede camminare una bestia (l'asino del mercante, il mulo del carretto, i cavalli);
 * - la marcia dei soldati, in ciclo (un pezzo di pochi passi) finché la colonna della guerra esce dalla città o vi rientra;
 * - i passi della gente: un pezzo di 5 secondi che torna ogni 8-16 secondi, ogni volta a un volume a caso (fra metà e tutto
 *   quello di suoni.json), così non è sempre uguale;
 * File e volumi in public/suoni/suoni.json (campana, galoppo, marcia, passi); sopra c'è il cursore "Suoni" del giocatore.
 */
import { datiSuono, volumeSuoni, type Suono } from '../suoni';

export const CAMPANA_S = 30;
/** il primo rintocco, dopo che la città è apparsa */
const CAMPANA_PRIMA_S = 4;
/** i passi: ogni quanti secondi tornano (da… a…, dall'inizio del pezzo precedente) e fra quanto del loro volume (metà… tutto) */
const PASSI_OGNI: [number, number] = [8, 16], PASSI_VOL: [number, number] = [0.5, 1];
/** il primo passaggio, dopo che la città è apparsa */
const PASSI_PRIMA_S = 2;
/** secondi per arrivare al volume voluto (la sfumatura del galoppo e della marcia) */
const SFUMA_S = 1.2;

/** chi va a quattro zampe (gli sprite delle persone in walkers.ts) */
export const BESTIA = /asino|carretto|cavalier|cavallo|ungaro/;

export interface StatoAmbiente {
  /** la città ha la chiesa */
  chiesa: boolean;
  /** si vede camminare una bestia */
  bestie: boolean;
  /** i soldati della guerra marciano, in uscita o di ritorno (Gruppo.marcia) */
  marcia?: boolean;
  /** quanta gente c'è in giro (la vita della scena, 0..1) */
  folla: number;
}

/** Un suono in ciclo continuo il cui volume si porta piano verso quello voluto. */
class Ciclo {
  private a: HTMLAudioElement | null = null;
  private base = 0;
  vol = 0;
  constructor(private s: Suono) {}
  private prepara(): void {
    if (this.a || typeof Audio === 'undefined') return;
    const a = new Audio();
    a.loop = true;
    a.volume = 0;
    this.a = a;
    void datiSuono(this.s).then(d => {
      a.src = d.url;
      this.base = d.volume;
    });
  }
  /** porta il volume verso `voluto` (0..1, prima di quello dell'effetto e del giocatore) */
  verso(voluto: number, dt: number): void {
    this.vol += Math.max(-dt / SFUMA_S, Math.min(dt / SFUMA_S, voluto - this.vol));
    // il file si prepara alla prima occasione: il volume dell'effetto si sa solo quando la configurazione è letta
    if (voluto > 0) this.prepara();
    const v = Math.min(1, this.vol * this.base * (volumeSuoni() / 100));
    if (v <= 0.001) {
      if (this.a && !this.a.paused) this.a.pause();
      return;
    }
    const a = this.a;
    if (!a || !a.src) return;
    a.volume = v;
    if (a.paused) void a.play()?.catch(() => undefined);
  }
  ferma(): void {
    this.vol = 0;
    this.a?.pause();
  }
}

export class Ambiente {
  private galoppo = new Ciclo('galoppo');
  private marcia = new Ciclo('marcia');
  private campana = CAMPANA_PRIMA_S;
  /** fra quanto tornano i passi */
  private passi = PASSI_PRIMA_S;
  private acceso = false;

  aggiorna(dt: number, s: StatoAmbiente): void {
    this.acceso = true;
    // la campana: un rintocco alla volta, ogni mezzo minuto
    if (s.chiesa) {
      this.campana -= dt;
      if (this.campana <= 0) {
        this.campana = CAMPANA_S;
        void rintocco();
      }
    }
    this.galoppo.verso(s.bestie ? 1 : 0, dt);
    this.marcia.verso(s.marcia ? 1 : 0, dt);
    // i passi: ogni tanto qualcuno passa, più vicino o più lontano
    this.passi -= dt;
    if (this.passi <= 0) {
      this.passi = PASSI_OGNI[0] + Math.random() * (PASSI_OGNI[1] - PASSI_OGNI[0]);
      void colpo('passi', PASSI_VOL[0] + Math.random() * (PASSI_VOL[1] - PASSI_VOL[0]));
    }
  }

  /** la città non si vede più: silenzio, e il prossimo rintocco riparte da capo */
  ferma(): void {
    if (!this.acceso) return;
    this.acceso = false;
    this.galoppo.ferma();
    this.marcia.ferma();
    this.campana = CAMPANA_PRIMA_S;
    this.passi = PASSI_PRIMA_S;
  }
}

const rintocco = () => colpo('campana', 1);

/** Un suono suonato una volta, a una parte (0..1) del suo volume. */
async function colpo(suono: Suono, parte: number): Promise<void> {
  const pref = volumeSuoni() / 100;
  if (pref <= 0 || typeof Audio === 'undefined') return;
  const d = await datiSuono(suono);
  const a = new Audio(d.url);
  a.volume = Math.min(1, d.volume * parte * pref);
  void a.play()?.catch(() => undefined);
}

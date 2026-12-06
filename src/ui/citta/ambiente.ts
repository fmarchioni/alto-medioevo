/**
 * I suoni della città, mentre la si guarda (index.ts ne chiama `aggiorna` a ogni fotogramma e `ferma` quando la città sparisce):
 * - la campana della chiesa, un rintocco ogni CAMPANA_S secondi (se la chiesa c'è);
 * - il galoppo, in sottofondo finché si vede camminare una bestia (l'asino del mercante, il mulo del carretto, i cavalli);
 * - i passi della gente, sempre, piano: il volume va e viene fra basso e molto basso, e nei momenti più bassi il file riparte
 *   da un altro punto, così il rumore non si ripete uguale.
 * File e volumi in public/suoni/suoni.json (campana, galoppo, passi); sopra c'è il cursore "Suoni" del giocatore.
 */
import { datiSuono, volumeSuoni, type Suono } from '../suoni';

export const CAMPANA_S = 30;
/** il primo rintocco, dopo che la città è apparsa */
const CAMPANA_PRIMA_S = 4;
/** i passi: fra quanto del loro volume vanno (basso e molto basso), e quanto dura un'onda (da… a… secondi) */
const PASSI_ALTO = 1, PASSI_BASSO = 0.3, PASSI_ONDA: [number, number] = [6, 14];
/** secondi per arrivare al volume voluto (la sfumatura del galoppo e dei passi) */
const SFUMA_S = 1.2;

/** chi va a quattro zampe (gli sprite delle persone in walkers.ts) */
export const BESTIA = /asino|carretto|cavalier|cavallo|ungaro/;

export interface StatoAmbiente {
  /** la città ha la chiesa */
  chiesa: boolean;
  /** si vede camminare una bestia */
  bestie: boolean;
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
  /** riparte da un punto a caso del file */
  salta(): void {
    const a = this.a;
    if (a && Number.isFinite(a.duration) && a.duration > 2) a.currentTime = Math.random() * (a.duration - 1);
  }
  ferma(): void {
    this.vol = 0;
    this.a?.pause();
  }
}

export class Ambiente {
  private galoppo = new Ciclo('galoppo');
  private passi = new Ciclo('passi');
  private campana = CAMPANA_PRIMA_S;
  /** l'onda dei passi: dove va il volume, e fra quanto cambia */
  private onda = { verso: PASSI_ALTO, resta: 0 };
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
    // i passi: un'onda lenta fra basso e molto basso; giù in fondo il file riparte altrove
    this.onda.resta -= dt;
    if (this.onda.resta <= 0) {
      const giu = this.onda.verso === PASSI_ALTO;
      if (giu) this.passi.salta();
      this.onda = { verso: giu ? PASSI_BASSO : PASSI_ALTO, resta: PASSI_ONDA[0] + Math.random() * (PASSI_ONDA[1] - PASSI_ONDA[0]) };
    }
    this.passi.verso(this.onda.verso * Math.min(1, Math.max(0.6, s.folla)), dt / 4);
  }

  /** la città non si vede più: silenzio, e il prossimo rintocco riparte da capo */
  ferma(): void {
    if (!this.acceso) return;
    this.acceso = false;
    this.galoppo.ferma();
    this.passi.ferma();
    this.campana = CAMPANA_PRIMA_S;
  }
}

async function rintocco(): Promise<void> {
  const pref = volumeSuoni() / 100;
  if (pref <= 0 || typeof Audio === 'undefined') return;
  const d = await datiSuono('campana');
  const a = new Audio(d.url);
  a.volume = Math.min(1, d.volume * pref);
  void a.play()?.catch(() => undefined);
}

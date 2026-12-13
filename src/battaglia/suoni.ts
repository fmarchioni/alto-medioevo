/**
 * I suoni della battaglia (public/battaglia/suoni/*.mp3, scelti dall'utente). Il fragore della battaglia gira di continuo: basso
 * finché gli eserciti non si toccano, poi sale coi colpi in mischia. Gli altri sono colpi singoli, più forti vicino al centro
 * della vista e spostati a destra o a sinistra come chi li fa; ciascuno ha un tetto di volte al secondo, perché in una mischia di
 * cento uomini non diventino un rumore solo. Il browser li lascia partire solo dopo un clic o un tasto (sblocca). M: muto.
 * Le frecce che arrivano, i colpi di spada e i morti non sono eventi della simulazione: si vedono confrontando i fotogrammi.
 */
import { BASE, BATTAGLIA } from './percorsi';
import { toWorld } from '../ui/citta/iso';
import type { Assalto, Evento, Proiettile, Unita } from './sim';
import { Banditore, VOCI } from './banditore';

type Nome = 'battaglia' | 'freccia' | 'spada' | 'corno' | 'masso' | 'crollo' | 'urlo' | 'ariete';
/** volume di ciascuno, e quante volte al secondo al più */
const SUONI: Record<Nome, { vol: number; ogni: number }> = {
  battaglia: { vol: 1, ogni: 1 },
  freccia: { vol: 0.35, ogni: 7 },
  spada: { vol: 0.4, ogni: 6 },
  corno: { vol: 0.9, ogni: 1 },
  masso: { vol: 0.8, ogni: 4 },
  crollo: { vol: 1, ogni: 2 },
  urlo: { vol: 1, ogni: 2 },
  ariete: { vol: 0.9, ogni: 4 },
};
/** il fragore: a riposo, e quanto sale al massimo; colpi in mischia (negli ultimi MISCHIA secondi) per arrivarci */
const FOLLA_BASSA = 0.06, FOLLA_ALTA = 1.1, MISCHIA = 2.5, PIENA = 8;
const MUTO = 'alto-medioevo/assalto-muto';
/** la voce del consigliere: volume; il silenzio in testa e in coda si salta (sotto la soglia, lasciandone `margine` secondi) */
const VOCE = { vol: 1.1, soglia: 0.03, margine: 0.05 };
/** il volume della marcia (come in città, public/suoni/suoni.json) */
const MARCIA = 0.6;

export class Suoni {
  private ctx = new AudioContext();
  private uscita = this.ctx.createGain();
  private buf = new Map<Nome, AudioBuffer>();
  private partiti = new Map<Nome, number[]>();
  private folla?: GainNode;
  private frecce = new Set<Proiettile>();
  private colpi = new Map<Unita, number>();
  private morti = new Set<Unita>();
  private mischia: number[] = [];
  /** le voci del consigliere (public/battaglia/voci), caricate all'inizio, col tratto da suonare senza il silenzio; quella che parla */
  private voci = new Map<string, { b: AudioBuffer; da: number; dura: number }>();
  private parla?: AudioBufferSourceNode;
  private banditore = new Banditore(v => this.voci.get(v)?.dura ?? 0);
  /** quante volte è partito ciascuno, per la prova (?provaaudio) */
  private contati: Partial<Record<Nome, number>> = {};
  /** la marcia di un esercito che se ne va (public/suoni/marcia.mp3, quella della città) */
  private marce?: AudioBuffer;
  muto = localStorage.getItem(MUTO) === '1';

  constructor(private cam: { x: number; y: number; z: number }) {
    this.uscita.gain.value = this.muto ? 0 : 1;
    this.uscita.connect(this.ctx.destination);
    for (const n of Object.keys(SUONI) as Nome[])
      fetch(`${BATTAGLIA}suoni/${n}.mp3`).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(b => {
        this.buf.set(n, b);
        if (n === 'battaglia') this.avviaFolla();
      }).catch(() => undefined);
    fetch(`${BASE}suoni/marcia.mp3`).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(b => (this.marce = b)).catch(() => undefined);
    for (const v of VOCI)
      fetch(`${BATTAGLIA}voci/${v}.mp3`).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(b => this.voci.set(v, { b, ...parlato(b) })).catch(() => undefined);
  }

  /** Al primo clic o tasto: il browser tiene l'audio fermo fino a lì. */
  sblocca(): void {
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  alterna(): void {
    this.muto = !this.muto;
    localStorage.setItem(MUTO, this.muto ? '1' : '0');
    this.uscita.gain.setTargetAtTime(this.muto ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  private get attivo(): boolean {
    return this.ctx.state === 'running' && !this.muto;
  }

  private avviaFolla(): void {
    const b = this.buf.get('battaglia');
    if (!b || this.folla) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = b;
    src.loop = true;
    g.gain.value = 0;
    src.connect(g).connect(this.uscita);
    src.start();
    this.folla = g;
  }

  /** Un colpo in (x, y) del mondo; vol in più o in meno, e la voce un poco diversa ogni volta. */
  private suona(n: Nome, x: number, y: number, vol = 1): void {
    const b = this.buf.get(n), ora = this.ctx.currentTime;
    if (!b || !this.attivo) return;
    const fatti = (this.partiti.get(n) ?? []).filter(t => ora - t < 1);
    if (fatti.length >= SUONI[n].ogni) return;
    this.partiti.set(n, [...fatti, ora]);
    this.contati[n] = (this.contati[n] ?? 0) + 1;
    const d = Math.hypot(x - this.cam.x, (y - this.cam.y) * 1.4) * Math.sqrt(this.cam.z);
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    src.buffer = b;
    const urlo = n === 'urlo', voce = urlo ? 0.8 + Math.random() * 0.4 : 0.9 + Math.random() * 0.2;
    src.playbackRate.value = voce;
    const v = SUONI[n].vol * vol * Math.max(urlo ? 0.5 : 0.15, 1 - d / 1100);
    p.pan.value = Math.max(-1, Math.min(1, ((x - this.cam.x) * this.cam.z) / 700)) * 0.7;
    src.connect(g).connect(p).connect(this.uscita);
    if (urlo) {
      // ogni morto la sua voce: più o meno forte, più acuta o più grave, e tagliata a un punto diverso da una dissolvenza
      const forte = v * (0.3 + Math.random() * 0.7), dura = (b.duration / voce) * (0.35 + Math.random() * 0.65), sfuma = dura * (0.2 + Math.random() * 0.5);
      g.gain.setValueAtTime(forte, ora);
      g.gain.setValueAtTime(forte, ora + dura - sfuma);
      g.gain.linearRampToValueAtTime(0, ora + dura);
      src.start(ora, Math.random() < 0.3 ? Math.random() * 0.08 : 0);
      src.stop(ora + dura + 0.05);
      return;
    }
    g.gain.value = v;
    src.start();
  }

  /** Il corno all'inizio della battaglia, dal centro: si spegne dopo qualche secondo. */
  corno(): void {
    const b = this.buf.get('corno'), ora = this.ctx.currentTime;
    if (!b || !this.attivo) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = b;
    g.gain.setValueAtTime(SUONI.corno.vol, ora);
    g.gain.setValueAtTime(SUONI.corno.vol, ora + 4);
    g.gain.linearRampToValueAtTime(0, ora + 7);
    src.connect(g).connect(this.uscita);
    src.start();
    src.stop(ora + 7.5);
    this.contati.corno = (this.contati.corno ?? 0) + 1;
  }

  /**
   * Il consigliere di guerra, a ogni fotogramma: `voce` è la battuta del consiglio di adesso (public/battaglia/voci/<voce>.mp3).
   * Quando gridarla lo decide il Banditore (banditore.ts); si grida dal centro, sopra il fragore. Ad audio fermo (prima del
   * primo clic, o muto) tace, e non conta come detta.
   */
  consigliere(voce: string | undefined): void {
    if (!this.attivo || (voce && !this.voci.has(voce))) return;
    const nome = this.banditore.passo(this.ctx.currentTime, voce);
    if (nome) this.dici(nome);
  }

  /** "Soldati, pronti ai miei ordini!": la battuta d'apertura. Quanto dura, in secondi; 0 se non è partita (ad audio fermo, o non ancora caricata). */
  apri(): number {
    const b = this.voci.get('pronti');
    if (!this.attivo || !b) return 0;
    this.dici(this.banditore.grida(this.ctx.currentTime, 'pronti'));
    return b.dura;
  }

  /** Una battuta detta adesso, se l'audio va ed è già caricata: true se è partita (chi chiama riprova al fotogramma dopo). */
  annuncia(voce: string): boolean {
    if (!this.attivo || !this.voci.has(voce)) return false;
    this.grida(voce);
    return true;
  }

  /** La marcia di chi arriva o se ne va, per `secondi`, sfumando verso la fine: true se è partita (audio fermo o non caricata: no). */
  marcia(secondi: number): boolean {
    const b = this.marce, ora = this.ctx.currentTime;
    if (!b || !this.attivo || secondi <= 0.3) return false;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = b;
    src.loop = true;
    g.gain.setValueAtTime(MARCIA, ora);
    g.gain.setValueAtTime(MARCIA, ora + secondi * 0.5);
    g.gain.linearRampToValueAtTime(0, ora + secondi);
    src.connect(g).connect(this.uscita);
    src.start();
    src.stop(ora + secondi + 0.1);
    return true;
  }

  /** Un grido per un fatto della battaglia (il nemico fugge, la vittoria): subito, sopra il consiglio in corso. */
  grida(voce: string): void {
    if (!this.attivo || !this.voci.has(voce)) return;
    this.dici(this.banditore.grida(this.ctx.currentTime, voce));
  }

  private dici(nome: string): void {
    const v = this.voci.get(nome);
    if (!v) return;
    this.parla?.stop();
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = v.b;
    g.gain.value = VOCE.vol;
    src.connect(g).connect(this.uscita);
    src.start(0, v.da, v.dura);
    this.parla = src;
  }

  /** Gli eventi della simulazione che si sentono. */
  evento(e: Evento): void {
    const p = toWorld(e.gx, e.gy);
    if (e.tipo === 'colpo') this.suona('masso', p.x, p.y, e.z ? 1 : 0.55);
    else if (e.tipo === 'scheggia') this.suona('spada', p.x, p.y, 0.7);
    else if (e.tipo === 'ariete') this.suona('ariete', p.x, p.y);
    else if (e.tipo === 'crollo') {
      this.suona('crollo', p.x, p.y);
      this.suona('masso', p.x, p.y, 0.7);
    }
  }

  /** A ogni fotogramma: frecce arrivate, colpi di spada, morti, e il fragore che segue la mischia. */
  passo(a: Assalto, inCorso: boolean): void {
    const ora = this.ctx.currentTime;
    const frecce = new Set(a.proiettili.filter(p => p.tipo === 'freccia'));
    for (const p of this.frecce) if (!frecce.has(p)) {
      const w = toWorld(p.x1, p.y1);
      this.suona('freccia', w.x, w.y);
    }
    this.frecce = frecce;
    for (const u of a.unita) {
      const prima = this.colpi.get(u) ?? u.colpi;
      if (u.colpi > prima && (u.tipo === 'fante' || u.tipo === 'milizia')) {
        const w = toWorld(u.x, u.y);
        this.suona('spada', w.x, w.y);
        this.mischia.push(ora);
      }
      this.colpi.set(u, u.colpi);
      if (u.morto !== undefined && !this.morti.has(u)) {
        this.morti.add(u);
        const w = toWorld(u.x, u.y);
        if (Math.random() < 0.85) this.suona('urlo', w.x, w.y);
      }
    }
    this.mischia = this.mischia.filter(t => ora - t < MISCHIA);
    if (this.folla) {
      const k = Math.min(1, this.mischia.length / PIENA), su = inCorso && !a.fine;
      // sale in fretta quando si scontrano, cala piano
      const vuole = su ? FOLLA_BASSA + (FOLLA_ALTA - FOLLA_BASSA) * k : 0, adesso = this.folla.gain.value;
      this.folla.gain.setTargetAtTime(vuole, ora, vuole > adesso ? 0.25 : 1.5);
    }
  }

  /** Lo stato, per la prova: audio, file pronti, volume del fragore, suoni partiti. */
  resoconto(): string {
    return `${this.ctx.state} ${this.buf.size}/7 folla ${this.folla?.gain.value.toFixed(2)} ${JSON.stringify(this.contati)}`;
  }

  /** La battaglia è finita e la sua finestra si chiude: l'audio si spegne. */
  chiudi(): void {
    void this.ctx.close().catch(() => undefined);
  }

  /** Una nuova battaglia: si dimentica chi c'era. */
  azzera(): void {
    this.frecce.clear();
    this.colpi.clear();
    this.morti.clear();
    this.mischia = [];
    this.banditore.azzera();
  }
}

/** Il tratto parlato di una battuta: dal primo all'ultimo campione sopra VOCE.soglia, con VOCE.margine secondi intorno. */
function parlato(b: AudioBuffer): { da: number; dura: number } {
  const c = b.getChannelData(0);
  let i = 0, j = c.length - 1;
  while (i < j && Math.abs(c[i]) < VOCE.soglia) i++;
  while (j > i && Math.abs(c[j]) < VOCE.soglia) j--;
  const da = Math.max(0, i / b.sampleRate - VOCE.margine), a = Math.min(b.duration, j / b.sampleRate + VOCE.margine);
  return a > da ? { da, dura: a - da } : { da: 0, dura: b.duration };
}

/**
 * Il banditore del consigliere di guerra: quale battuta gridare e quando (l'audio lo fa Suoni.consigliere; senza audio lo usa
 * la verifica, tools/taratura/voce.run.ts). Una voce alla volta, e le battute non si troncano a vicenda: una battuta urgente
 * (il momento di caricare dura pochi secondi) interrompe una che non lo è; le altre aspettano la fine di quella in corso, e allora
 * si grida il consiglio di quel momento (se nel frattempo è cambiato, quello vecchio non si dice più: arriverebbe in ritardo).
 * La stessa battuta detta per ultima non si ripete prima di BANDO.ripeti secondi (il consiglio che va e viene non diventa una
 * raffica); se in mezzo se n'è detta un'altra, sì.
 */
/** tutte le battute, da caricare all'inizio della battaglia (la prima volta non deve tardare) */
export const VOCI = ['accetta', 'arc-avanti', 'arc-dietro', 'arretra', 'attacco-cavalleria', 'bottino', 'breccia', 'carica', 'lunga', 'porta', 'resa', 'ripartite', 'ritirata', 'schermaglia', 'via-briganti', 'via-mura', 'via', 'vita', 't-scappano', 'trabucchi-mura', 'riparo', 'arcieri-frecce', 'pronti', 'visite', 'nemici',
  // il motore a tabella (regista.ts)
  't-avanti', 't-ranghi', 't-linea', 't-carica', 't-addosso', 't-arc-auto', 't-arc-fanti', 't-arc-arcieri', 't-arc-cavalieri', 't-arc-trabucchi',
  't-ammazzateli', 't-non-mollate', 't-resistete', 't-vittoria'];

export const BANDO = {
  /** le battute che non aspettano (public/battaglia/voci/<nome>.mp3) */
  urgenti: ['attacco-cavalleria', 'ripartite', 'carica', 'ritirata', 'breccia', 'porta', 'accetta', 'vita', 'resa', 'bottino', 'riparo', 't-avanti', 't-carica', 't-addosso', 't-vittoria', 't-scappano'],
  ripeti: 8,
};

export class Banditore {
  /** la battuta che si sta gridando, e fin quando */
  parla?: { voce: string; fino: number };
  /** l'ultima battuta cominciata, e quando */
  private ultima?: { voce: string; t: number };

  /** `durata`: quanto dura la battuta, in secondi */
  constructor(private durata: (voce: string) => number) {}

  /**
   * A ogni fotogramma, con l'ora (in secondi veri) e la voce del consiglio di adesso: la battuta da far partire ora (fermando
   * quella in corso, se c'è), o undefined.
   */
  passo(ora: number, voce: string | undefined): string | undefined {
    if (this.parla && ora >= this.parla.fino) this.parla = undefined;
    if (!voce || this.parla?.voce === voce) return undefined;
    if (this.parla) return urgente(voce) && !urgente(this.parla.voce) ? this.grida(ora, voce) : undefined;
    if (this.ultima?.voce === voce && ora - this.ultima.t < BANDO.ripeti) return undefined;
    return this.grida(ora, voce);
  }

  /** Daccapo (una battaglia nuova). */
  azzera(): void {
    this.parla = this.ultima = undefined;
  }

  /** La battuta `voce` gridata adesso, comunque (un fatto della battaglia, non un consiglio). */
  grida(ora: number, voce: string): string {
    this.parla = { voce, fino: ora + this.durata(voce) };
    this.ultima = { voce, t: ora };
    return voce;
  }
}

const urgente = (voce: string) => BANDO.urgenti.includes(voce);

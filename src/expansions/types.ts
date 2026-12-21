/**
 * Contratto di un'espansione: regole (dominio, src/domain/expansion.ts) e
 * vista (interfaccia). Ogni espansione vive in una cartella propria,
 * src/expansions/<nome>/, con un index.ts che esporta per default un oggetto
 * Expansion: il registro (index.ts in questa cartella) la trova da solo.
 */
import type { ExpansionRules } from '../domain/expansion';
import type { Game } from '../domain/turn';
import type { GameState, Player } from '../domain/types';

/** Carta aggiunta al menu della Delibera: apre un pannello dell'espansione. */
export interface ExtCard {
  panel: string;
  title: string;
  sub: string;
  art: string;
  disabled?: boolean;
  /** nei dispendimenti: la carta sta nel menu Guerra, che segue il cantiere; 'signori': nella pagina "Fra signori" (Delibera e dispendimenti) */
  menu?: 'guerra' | 'signori';
  /** la scelta dell'anno è fatta: una spunta verde sulla carta */
  fatta?: boolean;
}

/** Stato dell'interfaccia dell'espansione durante un turno. */
export interface ExtUi {
  /** turno a cui si riferisce, per azzerarlo al cambio */
  key: string;
  /** pannello aperto nella Delibera, null = menu */
  panel: string | null;
  /** nei dispendimenti: aperto il menu Guerra invece del cantiere */
  menu?: 'guerra';
  /** pagina "Fra signori" aperta, nella fase indicata (si chiude da sola al cambio di fase) */
  signori?: string;
  /** frase del personaggio dell'espansione */
  say: string;
  /** i dispacci sono già comparsi (non si srotolano di nuovo) */
  seen?: boolean;
  /** i dispacci sono stati archiviati per questo turno */
  archived?: boolean;
  /** pagina propria dopo Fra signori (afterSignori), aperta con il pannello `panel` */
  step?: boolean;
}

export interface ExtActionResult {
  say: string;
  /** pannello dopo l'azione (undefined: resta quello aperto) */
  panel?: string | null;
  /** pergamena da chiudere prima di continuare (conferma di un acquisto: evita i doppi clic) */
  notice?: { title: string; body: string; musica?: import('../ui/musica').Stacco };
  /** effetto sonoro dell'azione riuscita (src/ui/suoni.ts) */
  suono?: import('../ui/suoni').Suono;
}

/** Una scena mostrata a tutti a fine anno, prima del sipario (es. una battaglia). */
export interface YearScene {
  title: string;
  html: string;
  /** riga sopra il titolo, dopo l'anno (es. "Assedio di Verona, 2° assalto") */
  sotto?: string;
  /** com'è andata per il giocatore umano coinvolto ('altrui': fra signori del computer); colora la scena */
  esito?: 'vinta' | 'persa' | 'altrui';
  /** la traccia breve che suona appena compare la scena, e l'effetto sonoro */
  musica?: import('../ui/musica').Stacco;
  effetto?: import('../ui/suoni').Suono;
}

export interface ExpansionView {
  title: string;
  motto: string;
  /** miniatura della tessera di scelta all'avvio (SVG) */
  miniature: string;
  /** regole in breve, mostrate all'avvio */
  summary: string[];
  cards(g: Game): ExtCard[];
  /** pagina propria dopo Fra signori, prima dell'imprevisto (es. la fiera): il pannello da aprire, null se quest'anno non c'è */
  afterSignori?(g: Game): string | null;
  /** notizie per il signore di turno, in cima alla Delibera ('' se nessuna); animate: solo alla prima apparizione */
  /** traccia breve per le notizie d'inizio turno (una battaglia vinta, un contratto perduto...); null: nessuna */
  musicaDispacci?(g: Game): import('../ui/musica').Stacco | null;
  /** effetto sonoro per le stesse notizie (un assalto, le catapulte sulle mura...); null: nessuno */
  effettoDispacci?(g: Game): import('../ui/suoni').Suono | null;
  dispatches(g: Game, animate: boolean): string;
  /** riquadro dopo l'esito di un imprevisto: finché non è null sostituisce il pulsante Prosegui */
  eventPanel?(g: Game): string | null;
  /** avviso a comparsa all'arrivo nei dispendimenti (una volta per turno), es. merce da spedire; null: nessuno */
  reminder?(g: Game): { title: string; body: string } | null;
  /**
   * Al "Fine anno" dei dispendimenti: che cosa il consigliere di corte (se c'è) fa notare prima di chiudere l'anno, es. la
   * fiera di guerra a cui non si è partecipato; null: niente. Il testo è la sua battuta, senza saluto.
   */
  fineAnno?(g: Game): string | null;
  /** carta del mazzo dell'espansione appena pescata: dove va e come si gioca (assente: testo generico) */
  cardNote?(g: Game, eventId: number): string;
  /** schermata dell'arresto deciso dall'espansione all'inizio del turno (HTML, senza pulsante) */
  arrestText?(g: Game): string;
  /** riquadro delle imprese dell'espansione, nella colonna a sinistra (al posto di quelle del gioco base) */
  imprese?(g: Game): string;
  /** riga sotto l'etichetta dell'espansione, nella colonna a sinistra */
  aside?(g: Game): string;
  /** seconda riga della barra delle risorse in alto: icona (SVG), valore, etichetta; low: in rosso */
  resourceBar?(g: Game): { ico: string; value: string; label: string; low?: boolean }[];
  /** avviso urgente in cima alla Delibera, ai Dispendimenti o al menu Guerra ('' se nessuno) */
  alert?(g: Game, where: 'delibera' | 'dispendimenti' | 'guerra'): string;
  /** scene mostrate a tutti alla chiusura dell'anno `year`, prima del riepilogo (es. le battaglie) */
  yearEndScenes?(state: GameState, year: number): YearScene[];
  /** SVG sopra la carta del regno di fine anno (coordinate della carta) */
  mapMarkers?(state: GameState): string;
  /** SVG sotto i medaglioni della carta di fine anno (es. le rotte delle carovane) */
  mapRoutes?(state: GameState): string;
  /** nota aggiunta ai consigli del siniscalco nella Delibera */
  tradeHint?(g: Game, mode: 'buy' | 'sell' | 'feed'): string;
  /** rendite: nota accanto a ciascuna gabella per la bozza `r` (null: nessuna) */
  rateBadges?(g: Game, r: { bevere: number; macina: number; commerzio: number }): Partial<Record<'bevere' | 'macina' | 'commerzio', string>> | null;
  /** frase del personaggio quando si apre un pannello */
  open(g: Game, panel: string): string;
  panel(g: Game, ui: ExtUi): string;
  /** pulsante data-act="ext": op e dataset del pulsante, field legge un campo numerico del pannello */
  act(g: Game, op: string, data: DOMStringMap, field: (name: string) => number): ExtActionResult;
  /**
   * Con le battaglie animate: l'azione `op` si combatte prima sul campo? (es. scacciare i briganti). Ritorna la battaglia da
   * aprire, coi briganti `banda` e i testi della vignetta; poi il gioco ripete l'azione con data.campo = "vinta:caduti".
   * null: si fa coi dadi, come sempre.
   */
  campo?(g: Game, op: string): { briganti: number; titolo: string; sottotitolo: string; didascalia: string } | null;
  /**
   * scelta che il signore di turno deve fare prima di continuare (es. una proposta di pace),
   * mostrata come pergamena come gli imprevisti; ogni opzione è un pulsante data-act="ext" (null: nessuna)
   */
  decision?(g: Game): import('../ui/notice').Decision | null;
  /** scudi che l'azione spende (o promette, come un'offerta) prima di eseguirla: serve all'avviso di debito; 0 se non costa */
  cost?(g: Game, op: string, data: DOMStringMap, field: (name: string) => number): number;
  /** frase della cronaca per un fatto dell'espansione (null: non si racconta) */
  chronicle(f: { kind: string; data: Record<string, number> }, players: Player[]): string | null;
  /** notizie del regno dell'anno */
  news?(state: GameState, year: number): string[];
  /**
   * Fatto dell'espansione che il giornale porta in prima pagina (battaglie, paci...), con il titolo
   * dell'articolo e il dipinto; `group` riunisce in un solo articolo i fatti di più signori.
   * `who`: il signore del fatto. null: va nel trafiletto della vita dei feudi.
   */
  salient?(f: { kind: string; data: Record<string, number> }, who: number, players: Player[]): { prio: number; title: string; art?: string; group?: string } | null;
}

export interface Expansion {
  /** ordine delle tessere all'avvio */
  order: number;
  /** non è fra le tessere della schermata iniziale: la Dinastia a vocazioni la usa da sola */
  nascosta?: boolean;
  rules: ExpansionRules;
  view: ExpansionView;
}

/**
 * Orchestrazione delle fasi annuali (righe 80-2100).
 * L'ordine delle chiamate a RND è identico al listato: questo permette di
 * confrontare una partita con l'originale in VICE usando C64Rnd.
 */
import { granoUtile } from './sazieta';
import { allineaPrezzi, assaltaCovo, perdeSoccorso, BORGHI, chiamaUomini, chiedonoUomini, offronoUomini, partonoUomini, serviMancanti, crescitaBorghi, disoccupati, mandaUomini, tornanoUomini, vassallaggioBorghi, mercatiPeste, pesteFinita, borgoDeiProfughi, borgoMalato, chiudiBorghi, compraDalBorgo, costoLazzaretto, covoDeiBriganti, creaBorghi, creaEpidemie, daiAlBorgo, domandaDopoPeste, forzeCovo, haLazzaretto, inizioBorghi, mortiPeste, pesoCovi, pesoDecime, pesteCitta, pesteOra, puoLazzaretto, richiesteBorghi, tiraPeste, voceBorghi, type AssaltoCombattuto, type EsitoCovo, type ForzeCovo, type SceltaBorgo } from './borghi';
import { buyGrain, collectRendite, computeRendite, feedServants, granoMaggiorato, INT, type RateKind, RENDITA, sellGrain, setRate, spoilGrain, startOfTurn, USURA_MIN } from './economy';
import { fattoreRaccolto, spesaCitta } from './citta';
import { costruisciOpera } from './ere';
import { saldoMigratorio, vociBase, type VoceMigrazione } from './migrazioni';
import { annataOf, initAnnate, setAnnata } from './annate';
import { granaryCapacity, offertaGrano, SETTLER_MEDIA_PRICE, settlersFor, storeGrain } from './gabelle';
import {
  CIAMBELLANO_THEFT_CHANCE, DECIMA, expireEffetti, fattiHarvestFactor, fattiRandom, fattoOptionOk, fattoOptions, hasEffetto, initFatti, pickFatto,
  INCENDIO_BOT, INCENDIO_FOCOLAI, dannoIncendio, incendioRidotto, CAVALLETTE_SCIAMI, CIAMBELLANO_FATTO_BOT, dannoCavallette, pilgrimIncome, resolveFatto, rollTargets, theftAmount, type FattoId, type FattoOutcome,
} from './fatti';
import { abitantiDi } from './borghi';
import { fontiServi, pagaServi, partonoPerRivali, recluta, type FonteServi, type Rivale } from './forestieri';
import { allineaVicine, apriVicine, compraDallaCitta, datiVicina, donaAllaCitta, faiPatto, imponiTributo, fineAnnoPotere, fineAnnoVicine, mercatiVicine, levaGuerra, muoviGuerra, richiesteVicine, rispondiAllaCitta, sottometti, vendiAllaCitta, type AttoriPotere, type CampoCitta, type EsitoGuerra, type EsitoRisposta } from './vicine';
import { animoAllInvestitura, cerchio, consigliereContado, STILI_CONTADO, type AnnoContado, type StileContado } from './contado';
import { PIOGGE_BONUS } from './fatti';
import { abitudineOf, DEBT_SPOIL_MAX, FAMINE_MAX_DEATHS, FIDUCIA_START, grainPrices, LEAVE_CHANCE, livelloOf, MERCHANT_CHANCE, MOOD_DRIFT, stepCapriccio, tolleranzaMercanti, tolleranzaServi, nextAbitudine, nextFiducia, nextUmore, ricarico, riotSlots, fugaSlots, FUGA_EVENT, fiduciaPrezzi, umoreOf, UMORE_START } from './gabelle';
import { presagioDi, resaSemina, SEMINA, semeNecessario, semePresagio, terraDi, TIPI_SEMINA, type TipoSemina } from './semina';
import { bottinoLadri, favore, ha, misureDiFavore, prigioniero, NOME_PERSONAGGIO, offertaDi, PERSONAGGI, PERSONAGGIO_DEL_FEUDO, serve, SORTEGGIATI, type PersonaggioId } from './personaggi';
import { accusa, annoFelloni, colpisci, colpoAtteso, DISGRAZIA, felloneDi, FELLONI, FELLONI_ID, indaga, disgraziaSua, NOME_FELLONE, nuovoSignore, ordina, siScopre, spiaFiera, traslocato, ultimaVittima, vendi, type EsitoAccusa, type FelloneId, type Luogo, type Risposta } from './felloni';
import type { ExpansionRules, MacinaRule } from './expansion';
import { ABILITA, ABILITA_BOT, abilitaDi, ALLUVIONE, dannoAbilita, type Abilita, applyFixedEvent, ATTACK, BRIGANTI, CIAMBELLANO, CIAMBELLANO_BOT, CLOACA, CLOACA_LISTATO, PESTE, capLuck, EVENTS, drawEvent, eventKey, fattoKey, haRicorrenza, inPausa, luckCap, type PugnaCombattuta, resolveChoice, rollEvent, segnaRicorrenza, sorteMite, imprevistoAvverso, type RandomEvent } from './events';
import {
  attackSlots, CLAUSOLE_QUOTA, LEVA_OPTIONS, LEVA_QUOTA, LEVA_SOLDATI, LEVA_UMORE, CIGNO_CHANCE, CIGNO_MULT, CIGNO_OPTIONS, CIGNO_RANK, defenseFrom, expirePacts, FACTION_EVENT, FACTION_OPTIONS, GIOGO_QUOTA, harvestFactor, hasPact, hordeSize, optionAvailable, pickFaction, PROTETTORATO_TRIBUTE,
  resolveFaction, gabboScoperto, riscattoMagro, winChance, DONI, donatore, type Combattuta, type FactionId, type Defense, type FactionOption,
  UNGARI_GRANO_MIN, UNGARI_TENTATIVI,
} from './fazioni';
import { dialogoPeste, rispondiPeste, type EsitoPeste, type OpzionePeste, type SceltaPeste } from './dialoghi';
import { Mulberry32 } from './rng';
import { canInvestTimes, invest, roomFor, type InvestmentKind } from './investments';
import { bottino, cartaInMano, compliceParla, impresaOfEvent, multa, riuscitaImpresa, scadenza, silenzioDal } from './imprese';
import { calculateVassalTribute, DEBITO_ARRESTO, FEUDI, endOfPlayerYear, palazzoServi, rankOf, TRIBUTE_PER_RANK, victoryRule, wealthIndex } from './rank';
import {
  accettaNozze, annoFamiglia, casusBelli, celebra, doteCasata, doteForestiera, ETA_MAGGIORE, etaP, nozzeBlock, nozzeDi, parenti, personaOf, REGGENZA_QUOTA, ripudia, ripudiabili, signoreP, type Sposo,
} from './famiglia';
import { cittaLibere, cittaRamo, fondaRamo, fondatoreRamo, rischioCongiura, trasferisci, type Avviso } from './dinastia';
import { nozzeFerme, sposabili } from './famiglia';
import { chiediPrestito, quantoBene, rispondiPrestito, scadenzePrestiti, type BeneCasata, type EsitoRichiesta } from './prestiti';
import { APPANNAGGIO, congiuraSuccessione, congiurati, fratelliErede, eleggibili, eleggiSuccessore, ETA_MALUMORI, etaOf, nasceRamo, primoRe, type AnnuncioCorona } from './dinastia';
import { addPericolo, annotaRango, candidaAlTrono, casataVincitrice, initDinastia, inReggenza, PRESTIGIO_IMPRESA, prestigioOf, rinominaErede, RISCHIO_BATTAGLIA, RISCHIO_RIVOLTA, rollMorte, signoreOf, succedi, type Pericolo, type Successione } from './dinastia';
import { iraDopo, rischioBevere, RIOT_EVENT, rivoltaBevere } from './gabelle';
import { annoDelRe, convocaDieta, LEGIT_VOCI, muoviLegit } from './legittimita';
import { consigliereDi, pagaConsigliere } from './consigliere';
import type { Rng } from './rng';
import type { ActionResult, AnnataKind, CadutiSoccorso, BotLevel, ChronicleFact, EsitoScontro, EventOutcome, GameState, Gender, Options, Player, Scontro, Strategia } from './types';
import { GAME_OPTIONS } from './types';
import { cambiaFama, fineAnnoFama, pagaFazione, SCELTE_PAGATE } from './fama';
import { annoDelPopolo, avanzamento, compiuta, contaOra, NOME_CARTA, offerteRegno, penale, possibile, REGNO, type CartaRegno, type ContestoRegno } from './regno';
import { restaDaCostruire } from './surplus';
import { avvisaOndate, chiIntercetta, conOndate, creaOndate, ONDATE, ondataDi, risparmiato } from './ondate';
import { aLuogo, attoDaGiocare, attoDi, bloccoMercenari, chanceGesta, chiudiAtto, congedaMercenari, copioneDi, costoCaccia, costoMercenari, forzeGesta, GESTA, nodoDi, nuovaGesta, piazzaCaccia, piazzaMina, ricostituisci, sorteGesta, type Caccia, type FineAtto, type ForzeGesta, type StatoGesta } from './gesta/gesta';
import { battutaDelComputer, battute, dici, type Atto, type Nodo } from './gesta/copione';

export interface NewPlayer {
  name: string;
  gender: Gender;
  /** se presente, il signore è guidato dal computer */
  bot?: BotLevel;
  /** vocazione del signore del computer (assente: a sorte) */
  strategia?: Strategia;
  /**
   * Dinastia a vocazioni: mercante o guerriero (assente: la decide il gioco, per avere metà mercanti e metà guerrieri,
   * vedi bilanciaVocazioni)
   */
  vocazione?: import('./vocazioni').Vocazione;
}


/** signori all'inizio della partita (con la Dinastia i rami cadetti arrivano fino a MAX_CITTA, dinastia.ts) */
export const MAX_PLAYERS = 6;

/** Riga 80: stato iniziale di ogni signore. */
export function createPlayer(np: NewPlayer, feudo: number): Player {
  return {
    name: np.name,
    feudo,
    gender: np.gender,
    ...(np.bot ? { bot: np.bot } : {}),
    ...(np.vocazione ? { vocazione: np.vocazione } : {}),
    title: np.gender,
    scudi: 1000,
    servi: 1000,
    grano: 10000,
    acri: 500,
    mercato: 1,
    opificio: 1,
    palazzo: 0,
    rateBevere: 0,
    rateMacina: 0,
    rateCommerzio: 0,
    baseMercati: 0,
    baseOpifici: 0,
    vassalli: 0,
    credito: 0,
  };
}

/** Un signore nuovo con le dotazioni delle opzioni della partita (riforma delle gabelle, fazioni, fatti...). */
export function newLord(options: Options, np: NewPlayer, feudo: number): Player {
  let p = createPlayer(np, feudo);
  if (options.gabelle) p = { ...p, umore: UMORE_START, fiducia: FIDUCIA_START, abitudine: 0 };
  if (options.fazioni) p = { ...p, patti: [] };
  if (options.fatti) p = { ...p, effetti: [] };
  if (options.commercio) p = { ...p, granai: 0 };
  if (options.botteghe) p = { ...p, botteghe: true };
  if (options.citta) p = { ...p, citta: true };
  if (options.ere) p = { ...p, era: 0 };
  if (np.bot) p = { ...p, strategia: np.strategia ?? (feudo % 2 ? 'mercante' : 'macina') };
  return p;
}

/** Com'è andato il furto di Gennarone. */
export interface EsitoFurto {
  /** misure rubate */
  qty: number;
  scoperto: boolean;
  /** la multa pagata (negativa), se scoperto e senza guerra */
  scudi?: number;
  /** i soldati in marcia per vendetta */
  guerra?: number;
  /** il signore e il borgo derubati (assenti: un convoglio di passaggio) */
  vittima?: number;
  borgo?: string;
  /** preso dalle guardie e chiuso nelle prigioni della città del borgo */
  preso?: true;
}

const BOT_FORZA: Record<BotLevel, number> = { facile: 0, medio: 1, difficile: 2 };

const isQuantity = (n: number) => Number.isInteger(n) && n >= 0;

/** Le azioni verso le città del cerchio: dal commercio (Trattati, il cerchio) e dai dispendimenti (il menu Guerra). */
const FASI_CITTA: GameState['phase']['kind'][] = ['commercio', 'investimenti'];

export class Game {
  constructor(
    public state: GameState,
    private rng: Rng,
    /** regole dell'espansione in gioco, se c'è */
    public readonly rules: ExpansionRules | null = null,
  ) {}

  static create(players: NewPlayer[], rng: Rng, options: Options = GAME_OPTIONS, rules: ExpansionRules | null = null, insieme?: 'stanza'): Game {
    if (players.length < 1 || players.length > MAX_PLAYERS) throw new Error(`da 1 a ${MAX_PLAYERS} giocatori`);
    // con le fazioni le città si assegnano a sorte (generatore proprio: la sequenza RND non cambia)
    const feudi = players.map((_, i) => i);
    if (options.fazioni) {
      let h = 2166136261;
      for (const v of [...rng.getState(), players.length, 0xfa210]) h = Math.imul(h ^ v, 16777619) >>> 0;
      const r = new Mulberry32(h), all = [...Array(FEUDI.length).keys()];
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(r.next() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
      }
      feudi.splice(0, feudi.length, ...all.slice(0, players.length));
    }
    const state: GameState = {
      version: 1,
      options: { ...options },
      players: players.map((np, i) => newLord(options, np, feudi[i])),
      q: 0,
      current: 0,
      phase: { kind: 'commercio' },
      scalars: { raccolto: 0, prezzo: 0, domanda: 0, usura: 0, s: 0, s1: 0, natiMorti: 0, macina: 0 },
      spoiledThisYear: false,
      rngState: rng.getState(),
      log: [],
    };
    if (state.options.annate) state.annate = initAnnate(state);
    if (state.options.fatti) state.fatti = initFatti(state, state.options.fatti);
    if (state.options.dinastia) {
      state.dinastia = initDinastia(state);
      state.players.forEach((_, i) => state.dinastia!.casate[i] && (state.dinastia!.casate[i].daSpiegare = state.players[i].bot ? [] : ['inizio']));
    }
    if (rules) {
      state.expansion = rules.id;
      state.ext = rules.init(state);
    }
    const g = new Game(state, rng, rules);
    g.insieme = insieme;
    g.beginPlayerTurn();
    return g;
  }

  get player(): Player {
    return this.state.players[this.state.current];
  }

  get year(): number {
    return 900 + this.state.q;
  }

  private sync(): void {
    this.state.rngState = this.rng.getState();
  }

  private log(msg: string): void {
    this.state.log.push(`${this.year} · ${this.player.name}: ${msg}`);
  }

  /** Annota un fatto per il libro delle cronache (non tocca regole né sorte). */
  private record(fact: ChronicleFact): void {
    this.note(this.state.current, fact);
  }

  /** Annota un fatto di un signore qualsiasi (usato anche dalle espansioni). */
  note(player: number, fact: ChronicleFact): void {
    (this.state.chronicle ??= []).push({ year: this.year, player, fact });
  }

  /** Regola della macina: nel gioco base conta tutto il grano distribuito. */
  macinaRule(): MacinaRule {
    return this.rules?.macina?.(this) ?? { cap: Infinity, beyond: 1 };
  }

  /** Grano distribuito che conta per la gabella della macina. */
  macinaBase(fed: number): number {
    const { cap, beyond } = this.macinaRule();
    return fed <= cap ? fed : cap + INT((fed - cap) * beyond);
  }

  /** Inizio mite: scudi massimi che la sorte può togliere o dare quest'anno (Infinity: nessun limite). */
  luckCap(): number {
    return luckCap(this.state.options, this.state.q);
  }

  /** Riporta l'esito della sorte entro il limite dell'inizio mite, correggendo il tesoro. */
  private tame(o: { scudi: number }, scelti = 0): void {
    // scelti: scudi già dentro l'esito spesi per scelta (le condizioni della resa), che il limite non tocca
    const sorte = o.scudi + scelti, c = capLuck(sorte, this.luckCap());
    if (c === sorte) return;
    this.player.scudi += c - sorte;
    o.scudi = c - scelti;
  }

  /** La rendita maggiorata: il moltiplicatore di adesso (RENDITA), anche per le partite salvate; e niente grano ancora comprato. */
  private rendita(): void {
    const sc = this.state.scalars;
    if (this.state.options.rendita) {
      sc.rendita = RENDITA.moltiplicatore;
      sc.comprato = 0;
    } else {
      delete sc.rendita;
      delete sc.comprato;
    }
  }

  private expect(kind: GameState['phase']['kind'] | GameState['phase']['kind'][]): void {
    if (Array.isArray(kind) ? !kind.includes(this.state.phase.kind) : this.state.phase.kind !== kind) throw new Error(`azione non valida nella fase ${this.state.phase.kind}`);
  }

  /**
   * Multiplayer, tutti insieme (src/multiplayer). 'stanza': la partita comune, dove gli inizi di turno si aprono a uno a uno con
   * apriTurno e l'anno si chiude con chiudiInsieme. 'copia': il turno di un signore solo, sul suo PC; quando ha finito si ferma
   * (`finito`) e nessun altro gioca lì. Assente: i turni in fila, come sempre.
   */
  insieme?: 'stanza' | 'copia';
  /** nella 'copia': il signore ha chiuso l'anno (o è uscito dalla partita) */
  finito = false;
  /** nella 'copia': i messaggi degli altri signori, da mostrare fra i dispacci d'inizio anno. Non fanno parte della partita */
  posta: { titolo: string; da: string; firma: string; testo: string }[] = [];

  /** 'stanza': l'inizio del turno del signore `i`. */
  apriTurno(i: number): void {
    this.state.current = i;
    this.inizioTurno();
  }

  /** 'stanza': hanno giocato tutti, l'anno si chiude (guerre, fiera, felloni, re) e comincia il seguente, ancora da aprire. */
  chiudiInsieme(): void {
    this.state.current = this.state.players.length - 1;
    this.advance();
  }

  private beginPlayerTurn(): void {
    if (!this.insieme) this.inizioTurno();
  }

  /**
   * Vista moderna, all'inizio del turno: l'investitura del titolo concesso a fine anno (Player.titoloNuovo), poi il cerchio che si
   * allarga col titolo; all'investitura a conte il contado si divide nei tre borghi (src/domain/contado.ts), da conte si apre la
   * città più vicina, da duca tutte e tre (src/domain/vicine.ts). Le date (contadoDiviso, vicineDal) e il seme delle città
   * restano quelli dell'anno chiuso, come quando tutto questo avveniva a fine anno.
   */
  private investitura(): void {
    const st = this.state, p = this.player;
    if (p.titoloNuovo !== undefined) {
      p.title = p.titoloNuovo;
      delete p.titoloNuovo;
    }
    if (!st.options.contado || st.q === 0) return;
    const q = st.q - 1;
    p.cerchio = cerchio(p);
    if (p.contado && p.cerchio >= 1) {
      animoAllInvestitura(p, p.contado, q);
      delete p.contado;
      p.contadoDiviso = q;
      this.record({ t: 'borghi', diviso: true });
    }
    const nuove = st.options.borghi ? apriVicine(p, p.cerchio, (st.rngState[0] ?? 0) ^ q, this.capoluogoMedio()) : [];
    if (nuove.length) {
      p.vicineDal = q;
      this.record({ t: 'vicine', nuove });
    }
  }

  private inizioTurno(): void {
    const st = this.state;
    this.investitura();
    // Dinastia: il signore può morire prima di cominciare l'anno; l'erede gioca il turno con quello che gli resta
    const succ = this.deathAtTurnStart();
    this.inizioPersonaggio(!!succ);
    this.avvisiFelloni();
    if (st.options.annate) st.annate ??= initAnnate(st);
    const annata = st.annate ? annataOf(st.annate, st.current, st.q) : undefined;
    startOfTurn(this.player, st.scalars, this.rng, annata);
    delete st.scalars.usuraPiena;
    // la città: senza abbastanza contadini il raccolto resta in parte nei campi (il prezzo non cambia)
    if (this.player.citta) st.scalars.raccolto = INT(st.scalars.raccolto * fattoreRaccolto(this.player));
    // con i granai, sul mercato arriva solo una parte del raccolto (GRANO.offerta): il prezzo resta quello dell'annata
    if (st.options.granai) st.scalars.raccolto = INT(st.scalars.raccolto * offertaGrano(st.q));
    // la guerra rincara il denaro, la pace lo fa scendere: l'usura del raccolto più quella dell'espansione, mai sotto il minimo
    const base = st.scalars.usura, extra = this.rules?.usuryExtra?.(this) ?? 0;
    const usura = Math.max(st.options.usuraMinima ? USURA_MIN : 0, base + extra);
    st.scalars.usura = usura;
    // la parte dovuta a guerra o pace (lo sconto si ferma al minimo)
    const war = extra > 0 ? usura - base : extra < 0 ? Math.min(0, usura - base) : 0;
    if (war) st.scalars.usuraGuerra = war;
    else delete st.scalars.usuraGuerra;
    this.usuraDelPersonaggio();
    // la rendita maggiorata (RENDITA): vale già per il grano venduto nell'anno; il grano comprato si rivende al prezzo semplice
    this.rendita();
    this.applyReformToTurn();
    this.applyPactsToTurn();
    this.raccogliSemina(annata);
    if (st.options.granai) st.scalars.capienza = granaryCapacity(this.player);
    else delete st.scalars.capienza;
    delete st.scalars.pane;
    if (this.player.granai !== undefined) {
      st.scalars.scorta = this.player.grano;
      st.scalars.coloni = 0;
    } else {
      delete st.scalars.scorta;
      delete st.scalars.coloni;
    }
    this.startBorghi(annata);
    this.annoDelPersonaggio();
    // Dinastia: i prestiti di casata scaduti si rendono da soli (prima dei dispacci dell'espansione, e dopo aver saputo della peste)
    scadenzePrestiti(this);
    this.rules?.onTurnStart?.(this);
    this.state.spoiledThisYear = false;
    // un'espansione può arrestare il signore all'inizio del turno (arrestCurrent)
    if (this.player.arrestato === st.q) {
      this.state.phase = { kind: 'arresto' };
      this.sync();
      return;
    }
    if (succ) {
      this.state.phase = { kind: 'successione', s: succ };
      this.sync();
      return;
    }
    this.state.phase = { kind: 'commercio' };
    // un complice che parla viene prima di tutto; poi il fatto del reame, se tocca a questo signore, prima della Delibera
    this.primaDellaDelibera();
    this.sync();
  }

  // ---------- dinastia (src/domain/dinastia.ts)

  /** Tiro della morte all'inizio del turno: se il signore muore, l'erede gli succede subito. */
  private deathAtTurnStart(): Successione | null {
    const st = this.state, d = st.dinastia;
    if (!d) return null;
    // nascite e lutti in famiglia, prima del tiro del signore
    if (d.persone) for (const f of annoFamiglia(st, d, st.current)) this.record({ t: 'famiglia', ...f });
    // il notaio di corte avverte quando una regola della Dinastia comincia a contare
    if (rischioCongiura(this.player) > 0) this.spiega(st.current, 'congiura');
    if (d.persone && (sposabili(d, st.current, st.q).length || (d.proposte ?? []).some(x => x.a === st.current))) this.spiega(st.current, 'nozze');
    this.avvisiDelRe();
    // i fratelli dell'erede che potrebbero tramare, se il signore è il re (prima che la successione li cambi)
    const fratelli = d.re === st.current ? congiurati(d, st.current, st.q) : [];
    const causa = rollMorte(d, st.current, this.player, st.q);
    if (!causa) return null;
    const s = succedi(st, d, st.current, causa);
    // la notte della successione: se nasce un ramo cadetto il suo fondatore (il maggiore dei fratelli) se ne va e non trama;
    // i fratelli minori adulti e senza nozze restano alla corte del re (ramoCadetto), e possono tramare
    const fondatore = s.corona && !s.eredita.intera && nasceRamo(st, d, st.current, s.rel, s.eredita.cadetti) ? fratelliErede(d, st.current)[0] : undefined;
    const congiura = s.corona ? congiuraSuccessione(st, d, st.current, s, fratelli.filter(x => x.id !== fondatore?.id)) : null;
    this.record({ t: 'successione', morto: s.morto, gender: s.gender, rel: s.rel, ...(s.assassino ? { assassino: s.assassino.nome, ag: s.assassino.gender } : {}), causa, eta: s.eta, anni: s.anni, erede: s.erede, cadetti: s.eredita.cadetti, scudi: s.eredita.scudi, acri: s.eredita.acri, corona: s.corona });
    this.log(`muore ${s.morto} (${causa}): gli succede ${s.erede}`);
    if (s.reggenza !== undefined) this.record({ t: 'famiglia', k: 'reggenza', chi: s.erede });
    this.spiega(st.current, 'successione');
    if (s.trasferibile) this.spiega(st.current, 'trasferimento');
    if (s.reggenza !== undefined) this.spiega(st.current, 'reggenza');
    if (congiura) {
      const x = congiura.chi;
      this.record(congiura.esito === 'riuscita'
        ? { t: 'famiglia', k: 'usurpazione', chi: x.nome, gender: x.gender, con: congiura.vittima }
        : { t: 'famiglia', k: 'esilio', chi: x.nome, gender: x.gender });
      this.log(congiura.esito === 'riuscita' ? `${x.nome} trama contro ${congiura.vittima} e prende il suo posto` : `${x.nome} trama contro l'erede: scoperto, va in esilio`);
    }
    if (s.corona) this.eleggiSuccessore(congiura?.esito === 'fallita');
    return s;
  }

  /** Alla morte del re: i grandi del regno votano il successore, e ogni giocatore lo apprende all'inizio del suo turno. */
  private eleggiSuccessore(simpatia: boolean): void {
    const st = this.state, d = st.dinastia!, casaRe = st.current;
    const e = eleggiSuccessore(st, d, casaRe, simpatia);
    const voti = Object.entries(e.voti).map(([k, v]) => [Number(k), v] as [number, number]);
    this.note(e.re, { t: 'corona', voti, casaRe });
    this.annuncia({ re: e.re, casaRe, voti, ...(e.testamento !== undefined ? { testamento: e.testamento } : {}) });
    this.state.log.push(`${this.year} · ${st.players[e.re].name}: è eletto re d'Italia${e.re === casaRe ? ' (erede legittimo)' : ''}`);
  }

  /** La corona da annunciare a ogni giocatore in gioco (all'inizio del suo turno). */
  private annuncia(a: AnnuncioCorona): void {
    const d = this.state.dinastia!;
    this.state.players.forEach((p, i) => {
      if (p.bot || p.caduto !== undefined || !d.casate[i]) return;
      d.casate[i].annuncio = a;
    });
  }

  /** La corona da annunciare al signore di turno; la toglie (si vede una volta). */
  prossimoAnnuncio(): AnnuncioCorona | null {
    const c = this.state.dinastia?.casate[this.state.current];
    const a = c?.annuncio;
    if (!c || !a) return null;
    delete c.annuncio;
    return a;
  }

  /**
   * Il notaio e il re: un anno dopo l'incoronazione, se non ha fatto testamento, glielo ricorda (una volta per regno); con il
   * re anziano e dei fratelli dell'erede che potrebbero tramare, avverte dei malumori a corte (una volta per casata).
   */
  private avvisiDelRe(): void {
    const st = this.state, d = st.dinastia!, i = st.current, c = d.casate[i];
    if (d.re !== i || st.players[i].bot) return;
    if (d.testamento === undefined && !d.ricordato && d.reDal !== undefined && st.q >= d.reDal + 1) {
      d.ricordato = true;
      (c.daSpiegare ??= []).push('testamento');
    }
    if (etaOf(signoreOf(d, i), st.q) >= ETA_MALUMORI && congiurati(d, i, st.q).length) this.spiega(i, 'malumori');
  }

  /** Il re indica il successore nel testamento: la sua casata (l'erede legittimo) o un signore che possa essere eletto; undefined: nessuno. */
  testamento(j: number | undefined): ActionResult {
    const st = this.state, d = st.dinastia;
    if (!d || d.re !== st.current) return { ok: false, reason: 'solo il re fa testamento' };
    if (j !== undefined && !eleggibili(st, st.current).includes(j)) return { ok: false, reason: 'scegliete il vostro erede o un signore di rango almeno duca' };
    if (j === undefined) delete d.testamento;
    else d.testamento = j;
    return { ok: true };
  }

  /** Il re convoca la dieta di Pavia: divide un dono fra i grandi, e la sua legittimità sale (src/domain/legittimita.ts). */
  convocaDieta(): ActionResult & { costo?: number; grandi?: number } {
    const r = convocaDieta(this.state, this.state.current);
    if (r.ok) this.record({ t: 'ext', kind: 'dieta', data: { scudi: r.costo ?? 0, grandi: r.grandi ?? 0 } });
    return r;
  }

  /** Il re dà un appannaggio a un fratello o una sorella del suo erede: non tramerà alla successione. */
  appannaggio(id: number): ActionResult {
    const st = this.state, d = st.dinastia;
    if (!d || d.re !== st.current) return { ok: false, reason: 'solo il re' };
    const x = congiurati(d, st.current, st.q).find(y => y.id === id);
    if (!x) return { ok: false, reason: 'non trama contro il vostro erede' };
    if (this.player.scudi < APPANNAGGIO) return { ok: false, reason: `servono ${APPANNAGGIO.toLocaleString('it-IT')} scudi` };
    this.player.scudi -= APPANNAGGIO;
    x.appannaggio = true;
    this.log(`dà un appannaggio a ${x.nome}`);
    return { ok: true };
  }

  // ---------- avvisi del notaio di corte (una volta sola per argomento e per casata)

  /** Mette in coda l'avviso, se la casata è di un giocatore e non l'ha già avuto. */
  spiega(i: number, a: Avviso): void {
    const c = this.state.dinastia?.casate[i];
    if (!c || this.state.players[i].bot || c.spiegati?.includes(a) || c.daSpiegare?.includes(a)) return;
    (c.daSpiegare ??= []).push(a);
  }

  /** Il prossimo avviso per il signore di turno; lo segna come dato. */
  prossimoAvviso(): Avviso | null {
    const c = this.state.dinastia?.casate[this.state.current];
    const a = c?.daSpiegare?.shift();
    if (!c || !a) return null;
    (c.spiegati ??= []).push(a);
    return a;
  }

  /** L'erede lascia la città ai fratelli e si trasferisce in una città libera vicina (nella pagina della successione). */
  trasferisciErede(citta: number): ActionResult {
    this.expect('successione');
    const st = this.state, ph = st.phase as Extract<GameState['phase'], { kind: 'successione' }>;
    if (!ph.s.trasferibile?.includes(citta) || !cittaLibere(st, st.current).includes(citta)) return { ok: false, reason: 'scegliete una delle città libere vicine' };
    const t = trasferisci(st, ph.s, st.current, citta);
    nuovoSignore(st, st.current);
    traslocato(st, st.current, t.da);
    if (this.player.offerta) this.player.offerta[0] = PERSONAGGIO_DEL_FEUDO[citta];
    this.rules?.onTrasferimento?.(this, st.current, t.da);
    this.record({ t: 'famiglia', k: 'trasferimento', chi: this.player.name, citta, da: t.da });
    this.log(`lascia ${FEUDI[t.da]} ai fratelli e si trasferisce a ${FEUDI[citta]}`);
    return { ok: true };
  }

  // ---------- nozze e ripudi (src/domain/famiglia.ts)

  /** Le casate i e j sono imparentate (Dinastia). */
  parenti(i: number, j: number): boolean {
    return !!this.state.dinastia?.persone && parenti(this.state.dinastia, i, j);
  }

  /** La casata i ha un casus belli contro j: j ha ripudiato qualcuno dei suoi (Dinastia). */
  casusBelli(i: number, j: number): boolean {
    return !!this.state.dinastia?.persone && casusBelli(this.state.dinastia, i, j, this.state.q);
  }

  private dinastiaPhase(): ActionResult | null {
    const d = this.state.dinastia, k = this.state.phase.kind;
    if (!d?.persone) return { ok: false, reason: 'solo nella Dinastia' };
    if (k !== 'commercio' && k !== 'investimenti') return { ok: false, reason: 'le nozze si combinano nella Delibera o nei dispendimenti' };
    return null;
  }

  /** Perché il membro `membro` della casata di turno non può sposare `con` (null: può). */
  nozzeBlock(membro: number, con: Sposo): string | null {
    const d = this.state.dinastia;
    if (!d?.persone) return 'solo nella Dinastia';
    const st = this.state, x = personaOf(d, membro);
    const b = nozzeBlock(st, d, st.current, x, con);
    if (b) return b;
    if (con.k === 'casata') {
      const j = personaOf(d, con.id).casa;
      if (this.rules?.ostili?.(this, st.current, j)) return `siete in guerra con ${st.players[j].name}: prima fate la pace`;
    }
    return null;
  }

  /**
   * Nozze: con una fazione o con la nobiltà del luogo si celebrano subito; con
   * un'altra casata è una proposta, a cui un signore del computer risponde
   * subito e un giocatore nel suo turno.
   */
  proponiNozze(membro: number, con: Sposo): ActionResult & { answered?: boolean; accepted?: boolean } {
    const no = this.dinastiaPhase();
    if (no) return no;
    const b = this.nozzeBlock(membro, con);
    if (b) return { ok: false, reason: b };
    const st = this.state, d = st.dinastia!, me = st.current, x = personaOf(d, membro);
    if (con.k !== 'casata') {
      const m = celebra(st, d, me, x, con);
      this.record({ t: 'famiglia', k: 'nozze', chi: x.nome, con: m.nomeCon, ...(con.k === 'fazione' ? { fazione: con.f } : {}), dote: x.gender === 1 ? m.dote : -m.dote });
      this.log(`${x.nome} sposa ${m.nomeCon}`);
      return { ok: true, answered: true, accepted: true };
    }
    const y = personaOf(d, con.id), j = y.casa;
    const prop = { id: (d.nextId = (d.nextId ?? 0) + 1), da: me, a: j, mio: x.id, suo: y.id, q: st.q };
    const other = st.players[j];
    if (!other.bot) {
      (d.proposte ??= []).push(prop);
      this.log(`propone le nozze di ${x.nome} con ${y.nome}`);
      return { ok: true, answered: false };
    }
    const yes = accettaNozze(st, d, prop, other.bot, i => prestigioOf(d, i, st.players[i]).totale);
    this.settleNozze(prop, yes);
    return { ok: true, answered: true, accepted: yes };
  }

  /** Il signore di turno risponde a una proposta di nozze ricevuta. */
  rispondiNozze(id: number, accetta: boolean): ActionResult {
    const no = this.dinastiaPhase();
    if (no) return no;
    const d = this.state.dinastia!, prop = (d.proposte ?? []).find(x => x.id === id && x.a === this.state.current);
    if (!prop) return { ok: false, reason: 'nessuna proposta di nozze' };
    // con la peste la proposta non cade: aspetta
    const ferme = accetta ? nozzeFerme(this.state, prop.a, prop.da) : null;
    if (ferme) return { ok: false, reason: ferme };
    return this.settleNozze(prop, accetta);
  }

  private settleNozze(prop: { id?: number; da: number; a: number; mio: number; suo: number }, yes: boolean): ActionResult {
    const st = this.state, d = st.dinastia!;
    d.proposte = (d.proposte ?? []).filter(x => x.id !== prop.id);
    const x = personaOf(d, prop.mio), y = personaOf(d, prop.suo);
    const block = nozzeBlock(st, d, prop.da, x, { k: 'casata', id: y.id }) && 'nozze non più possibili';
    if (!yes || block || st.players[prop.da].caduto !== undefined || st.players[prop.a].caduto !== undefined) {
      this.note(prop.da, { t: 'famiglia', k: 'rifiuto', chi: x.nome, con: y.nome, casa: prop.a });
      return yes && block ? { ok: false, reason: block } : { ok: true };
    }
    const m = celebra(st, d, prop.da, x, { k: 'casata', id: y.id });
    // le nozze fra la casata del re e quella di un grande rafforzano il trono
    if (d.re === prop.da || d.re === prop.a) muoviLegit(d, st.q, LEGIT_VOCI.nozze, 'nozze con un grande del regno');
    const groomFrom = x.gender === 1 ? prop.da : prop.a;
    this.note(prop.da, { t: 'famiglia', k: 'nozze', chi: x.nome, con: y.nome, casa: prop.a, dote: groomFrom === prop.da ? m.dote : -m.dote });
    this.note(prop.a, { t: 'famiglia', k: 'nozze', chi: y.nome, con: x.nome, casa: prop.da, dote: groomFrom === prop.a ? m.dote : -m.dote });
    st.log.push(`${this.year} · ${st.players[prop.da].name}: ${x.nome} sposa ${y.nome}`);
    return { ok: true };
  }

  // ---------- prestiti di casata (src/domain/prestiti.ts)

  /** Il signore di turno chiede un prestito alla casata madre o a un suo ramo cadetto. */
  chiediPrestito(a: number, bene: BeneCasata, qty: number): ActionResult & Partial<EsitoRichiesta> {
    const no = this.dinastiaPhase();
    if (no) return no;
    const r = chiediPrestito(this, a, bene, qty);
    if (r.ok) this.log(`chiede in prestito ${quantoBene(bene, qty)} a ${this.state.players[a].name}`);
    return r;
  }

  /** Il signore di turno risponde a una richiesta di prestito ricevuta. */
  rispondiPrestito(id: number, si: boolean): ActionResult & Partial<EsitoRichiesta> {
    const no = this.dinastiaPhase();
    if (no) return no;
    return rispondiPrestito(this, id, si);
  }

  /** Dote che la casata di turno pagherebbe (o riceverebbe) sposando `con`. */
  doteNozze(membro: number, con: Sposo): number {
    const st = this.state, d = st.dinastia!, x = personaOf(d, membro);
    if (con.k === 'casata') {
      const j = personaOf(d, con.id).casa;
      return x.gender === 6 ? -doteCasata(st, st.current) : doteCasata(st, j);
    }
    return doteForestiera(con, x, st.q);
  }

  /** La casata di turno ripudia un matrimonio: dote restituita, prestigio perduto, casus belli all'offeso. */
  ripudia(matrimonio: number): ActionResult {
    const no = this.dinastiaPhase();
    if (no) return no;
    const st = this.state, d = st.dinastia!, me = st.current;
    const m = ripudiabili(d, me).find(x => x.id === matrimonio);
    if (!m) return { ok: false, reason: 'nessun matrimonio da ripudiare' };
    const r = ripudia(st, d, me, m);
    this.record({ t: 'famiglia', k: 'ripudio', chi: r.chi, con: r.coniuge, ...(r.offesa !== null ? { casa: r.offesa } : {}), ...(r.fazione ? { fazione: r.fazione } : {}), dote: r.dote });
    if (r.offesa !== null) {
      this.note(r.offesa, { t: 'famiglia', k: 'ripudiato', chi: r.coniuge, con: r.chi, casa: me });
      this.spiega(r.offesa, 'ripudiato');
    }
    this.log(`${r.chi} ripudia ${r.coniuge}`);
    return { ok: true };
  }

  /** Alla morte del re la casata di turno vota la casata j (la casata del re: il suo erede legittimo; undefined: sceglie da sé). */
  appoggia(j: number | undefined): ActionResult {
    const d = this.state.dinastia;
    if (!d) return { ok: false, reason: 'solo nella Dinastia' };
    if (j !== undefined && (j === this.state.current || !this.state.players[j] || this.state.players[j].caduto !== undefined)) return { ok: false, reason: 'scegliete un altro signore in gioco' };
    if (j === undefined) delete d.casate[this.state.current].appoggio;
    else d.casate[this.state.current].appoggio = j;
    return { ok: true };
  }

  /** Il signore di turno (persona), per le viste. */
  get signore() {
    const d = this.state.dinastia;
    return d?.persone ? signoreP(d, this.state.current) : null;
  }

  /** Il signore corre un pericolo (battaglia, rivolta): il rischio di morte cresce fino al prossimo tiro. Senza Dinastia non fa nulla. */
  pericolo(i: number, kind: Pericolo, rischio: number): void {
    if (!this.state.dinastia) return;
    addPericolo(this.state.dinastia, i, kind, rischio);
    this.spiega(i, 'pericoli');
  }

  /** Dinastia a vocazioni: nella pagina della successione l'erede sceglie se tenere la vocazione del padre o cambiarla. */
  scegliVocazione(v: import('./vocazioni').Vocazione): ActionResult {
    this.expect('successione');
    if (!this.rules?.cambiaVocazione) return { ok: false, reason: 'in questa partita non ci sono vocazioni' };
    if (this.player.vocazione !== v) this.rules.cambiaVocazione(this, v);
    this.sync();
    return { ok: true };
  }

  /** Dopo la successione comincia il turno dell'erede; il giocatore può dargli un altro nome. */
  continueAfterSuccessione(nome?: string): ActionResult {
    this.expect('successione');
    const st = this.state, d = st.dinastia!, ph = st.phase as Extract<GameState['phase'], { kind: 'successione' }>;
    if (nome !== undefined && nome.trim() && nome.trim() !== signoreOf(d, st.current).nome) {
      if (!rinominaErede(st, d, st.current, nome)) return { ok: false, reason: 'il nome deve avere da 1 a 12 lettere' };
      const e = [...(st.chronicle ?? [])].reverse().find(x => x.player === st.current && x.fact.t === 'successione');
      if (e?.fact.t === 'successione') e.fact.erede = this.player.name;
    }
    this.ramoCadetto(ph.s);
    st.phase = { kind: 'commercio' };
    this.primaDellaDelibera();
    this.sync();
    return { ok: true };
  }

  /**
   * Ramo cadetto (Dinastia con la famiglia): il primo dei fratelli dell'erede prende la parte dei cadetti
   * ed entra in gioco come signore del computer, in una città libera vicina o in quella lasciata
   * dall'erede che si è trasferito. Gioca dal suo turno di quest'anno, dopo gli altri.
   */
  private ramoCadetto(s: Successione): number | null {
    const st = this.state, d = st.dinastia!, i = st.current;
    const citta = cittaRamo(st, i, s);
    if (citta === null) return null;
    const f = fondatoreRamo(st, d, i, s);
    if (!f) return null;
    // alla morte del re i fratelli minori adulti e senza nozze restano a corte, vicino alla corona
    if (s.corona) f.fratelli = f.fratelli.filter(x => etaP(x, st.q) < ETA_MAGGIORE || !!nozzeDi(d, x.id));
    const e = s.eredita, t = s.trasferito;
    // il livello del computer: quello del più forte già in gioco
    const bots = st.players.map(p => p.bot).filter((b): b is BotLevel => !!b);
    const bot = bots.length ? bots.reduce((a, b) => (BOT_FORZA[b] > BOT_FORZA[a] ? b : a)) : 'medio';
    const p = newLord(st.options, { name: f.persona.nome, gender: f.persona.gender, bot }, citta);
    // la città ha i suoi campi e i suoi servi; il cadetto vi porta la sua parte, e se l'erede è partito anche ciò che ha lasciato
    p.scudi += e.scudi;
    p.grano += e.grano;
    p.acri += e.acri + (t?.acri ?? 0);
    p.servi += e.servi + (t?.servi ?? 0);
    // le ere: il sapere della casata (mulini, rotazione, strade, notai) passa anche al ramo cadetto
    if (p.era !== undefined) p.era = st.players[i].era ?? 0;
    if (t) {
      p.mercato += t.mercati;
      p.opificio += t.opifici;
      p.palazzo = t.palazzo;
      if (p.granai !== undefined) p.granai = t.granai;
    }
    s.eredita = { ...e, scudi: 0, grano: 0, acri: 0, servi: 0 };
    const n = st.players.length;
    st.players.push(p);
    // lo stato per signore delle regole e dell'espansione si allunga
    st.annate?.seq.push('');
    this.rules?.addPlayer?.(st, n);
    fondaRamo(st, d, i, n, f);
    nuovoSignore(st, n);
    this.record({ t: 'famiglia', k: 'cadetto', chi: f.persona.nome, gender: f.persona.gender, citta, casa: n });
    this.log(`il ramo cadetto di ${f.persona.nome} si insedia a ${FEUDI[citta]}`);
    return n;
  }

  /** Fine anno con il trono vacante: è re il più ricco fra chi ha le condizioni del trono; da qui alla sua morte si pensa al successore. */
  private electKing(): void {
    const re = primoRe(this.state, this.state.dinastia!);
    if (re === null) return;
    this.state.players.forEach((_, i) => this.spiega(i, 'elezione'));
    this.note(re, { t: 'corona' });
    this.annuncia({ re });
    this.state.log.push(`${this.year} · ${this.state.players[re].name}: sale al trono d'Italia`);
  }

  /** Il 962: vince la casata con più prestigio. */
  private endDinastia(): void {
    const st = this.state;
    const winner = casataVincitrice(st, st.dinastia!);
    st.current = winner;
    st.phase = { kind: 'fine', winner };
  }

  // ---------- imprese temerarie (src/domain/imprese.ts)

  /** Carta scaduta o complici ormai muti; altrimenti un complice può parlare. Ritorna true se ha parlato. */
  private impresaAtTurnStart(): boolean {
    const p = this.player, q = this.state.q, i = p.impresa;
    if (!i) return false;
    if (i.usata === undefined) {
      if (q > scadenza(i)) {
        delete p.impresa;
        this.record({ t: 'impresa', id: i.id, esito: 'scaduta', amount: 0 });
      } else if (pesteCitta(p, q)) i.dal++; // con le porte chiuse l'impresa non si tenta: l'occasione dura un anno in più
      return false;
    }
    if (q > silenzioDal(i)) {
      delete p.impresa;
      return false;
    }
    if (q === i.usata || this.rng.next() >= compliceParla(p)) return false;
    const amount = multa(i);
    delete p.impresa;
    if (p.scudi >= amount) {
      p.scudi -= amount;
      this.log(`un complice parla: paga ${amount} scudi`);
      this.record({ t: 'impresa', id: i.id, esito: 'multa', amount });
      this.state.phase = { kind: 'impresa', id: i.id, esito: 'multa', amount, dopo: 'inizio' };
    } else {
      this.arrest();
      this.record({ t: 'impresa', id: i.id, esito: 'arresto', amount });
      this.state.phase = { kind: 'impresa', id: i.id, esito: 'arresto', amount, dopo: 'inizio' };
    }
    return true;
  }

  /** Un'espansione arresta il signore di turno (all'inizio del suo turno): esce dalla partita. */
  arrestCurrent(): void {
    this.arrest();
  }

  /** Dopo l'arresto deciso da un'espansione: il turno passa al signore seguente. */
  continueAfterArrest(): void {
    this.expect('arresto');
    this.advance();
  }

  private arrest(): void {
    const p = this.player;
    p.arrestato = this.state.q;
    p.caduto ??= this.state.q;
    if (this.state.dinastia?.re === this.state.current) this.state.dinastia.re = null;
    this.log('è arrestato');
  }

  /** Il signore di turno può giocare la sua carta adesso (nella Delibera o nei dispendimenti). */
  canUseImpresa(): boolean {
    const k = this.state.phase.kind;
    return (k === 'commercio' || k === 'investimenti') && !pesteCitta(this.player, this.state.q) && cartaInMano(this.player, this.state.q);
  }

  /** Gioca la carta: metà delle volte il bottino, metà l'arresto. */
  useImpresa(): ActionResult {
    const ph = this.state.phase;
    if (!this.canUseImpresa() || (ph.kind !== 'commercio' && ph.kind !== 'investimenti')) return { ok: false, reason: 'nessuna impresa da tentare ora' };
    const p = this.player, i = p.impresa!;
    if (this.rng.next() < riuscitaImpresa(p)) {
      const amount = bottino(this.rng.next());
      p.scudi += amount;
      p.impresa = { ...i, usata: this.state.q, bottino: amount };
      this.log(`assalta il carro delle decime: ${amount} scudi`);
      this.record({ t: 'impresa', id: i.id, esito: 'riuscita', amount });
      this.state.phase = { kind: 'impresa', id: i.id, esito: 'riuscita', amount, dopo: ph.kind };
    } else {
      delete p.impresa;
      this.arrest();
      this.record({ t: 'impresa', id: i.id, esito: 'fallita', amount: 0 });
      this.state.phase = { kind: 'impresa', id: i.id, esito: 'fallita', amount: 0, dopo: ph.kind };
    }
    this.sync();
    return { ok: true };
  }

  /** Dopo l'esito: chi è stato arrestato lascia il posto al signore seguente, gli altri riprendono il turno. */
  continueAfterImpresa(): void {
    const ph = this.state.phase;
    if (ph.kind !== 'impresa') throw new Error('nessuna impresa in corso');
    if (this.player.arrestato !== undefined) return this.advance();
    if (ph.dopo === 'investimenti') return this.enterInvestments();
    this.state.phase = { kind: 'commercio' };
    if (ph.dopo === 'inizio') this.applyFattiToTurn();
    this.sync();
  }

  /** Il complice che parla e il fatto del reame. Chi gioca sceglie prima il suo personaggio: fino ad allora aspettano. */
  private primaDellaDelibera(): void {
    if (!this.player.bot && this.player.offerta?.length) {
      this.state.scalars.dopoLaScelta = true;
      return;
    }
    // e prima legge chi ha bussato alla porta (accogliFellone)
    if (!this.player.bot && this.state.scalars.felloneArrivo !== undefined) return;
    if (!this.impresaAtTurnStart()) this.applyFattiToTurn();
  }

  /**
   * Fatti del reame: scadono gli effetti, il mulino nuovo fa rendere i campi,
   * il ciambellano lasciato al suo posto può rubare; poi, se tocca a questo
   * signore, il fatto dell'anno (prima della Delibera).
   */
  private applyFattiToTurn(): void {
    const st = this.state, p = this.player, f = st.fatti, colpo = colpoAtteso(st, st.current, 'fatto');
    if (!f || !p.effetti) {
      if (colpo) this.apriColpo(colpo);
      return;
    }
    expireEffetti(p, st.q);
    st.scalars.raccolto = INT(st.scalars.raccolto * fattiHarvestFactor(p));
    if (hasEffetto(p, 'ciambellano') && fattiRandom(f) < CIAMBELLANO_THEFT_CHANCE) {
      const amount = Math.min(this.luckCap(), theftAmount(p, fattiRandom(f)));
      if (amount > 0) {
        p.scudi -= amount;
        this.record({ t: 'fattoAnnuo', kind: 'furto', amount });
      }
    }
    rollTargets(st, f);
    // il colpo di un fellone prende il posto del fatto dell'anno: un guaio basta
    if (colpo) return this.apriColpo(colpo);
    if (!f.targets.includes(st.current)) return;
    const id = pickFatto(st, f, st.current);
    if (!id) return;
    if (st.options.ricorrenza) segnaRicorrenza(p, fattoKey(id), st.q);
    // l'incendio con la città: chi gioca spegne i focolai con un clic; i bot li spengono tutti una volta su tre (secondo l'anno)
    if (id === 'incendio' && st.options.citta) {
      if (!p.bot) {
        st.phase = { kind: 'fatto', id, awaitingChoice: true, fiamme: true };
        return;
      }
      if (((st.q * 7 + st.current * 13 + 1) % INCENDIO_BOT) === 0) {
        this.incendioRidotto(INCENDIO_FOCOLAI);
        return;
      }
    }
    // le cavallette con la città: chi gioca scaccia gli sciami con un clic; i bot tutti una volta su tre, o nessuno
    if (id === 'cavallette' && st.options.citta) {
      if (!p.bot) {
        st.phase = { kind: 'fatto', id, awaitingChoice: true, sciami: true };
        return;
      }
      return this.cavalletteRidotte(((st.q * 7 + st.current * 13 + 5) % INCENDIO_BOT) === 0 ? CAVALLETTE_SCIAMI : 0);
    }
    // il ciambellano con la città: fugge col denaro; chi gioca lo insegue, un bot lo prende una volta su tre
    if (id === 'ciambellano' && st.options.citta) {
      const furto = Math.min(this.luckCap(), theftAmount(p, fattiRandom(f)));
      if (!p.bot) {
        st.phase = { kind: 'fatto', id, awaitingChoice: true, caccia: true, furto };
        return;
      }
      st.phase = { kind: 'fatto', id, awaitingChoice: true, caccia: true, furto };
      return this.inseguiCiambellanoFatto(((st.q * 7 + st.current * 13 + 6) % CIAMBELLANO_FATTO_BOT) === 0);
    }
    this.apriFatto(id);
  }

  /**
   * Le cavallette nella città, finito il tempo (o scacciati tutti): ogni sciame scacciato toglie la sua parte del danno, ne
   * resta almeno INCENDIO_MIN; con nessuno, le cavallette di sempre.
   */
  scacciaCavallette(presi: number): void {
    const ph = this.state.phase;
    if (ph.kind !== 'fatto' || !ph.sciami || !ph.awaitingChoice) throw new Error('nessuno sciame da scacciare');
    this.cavalletteRidotte(presi);
  }

  private cavalletteRidotte(presi: number): void {
    const st = this.state, f = st.fatti!, n = Math.max(0, Math.min(CAVALLETTE_SCIAMI, Math.floor(presi)));
    const outcome = resolveFatto(this.player, st.scalars, 'cavallette', undefined, st.q, () => fattiRandom(f), this.luckCap(), n ? dannoCavallette(n) : 1);
    if (st.options.citta) outcome.presi = n;
    this.record({ t: 'fatto', o: outcome });
    this.log(`fatto del reame: cavallette (${n} sciami scacciati)`);
    st.phase = { kind: 'fatto', id: 'cavallette', awaitingChoice: false, outcome };
  }

  /**
   * Il ciambellano in fuga nella città: preso, il denaro torna e resta la scelta (processarlo o tenerlo d'occhio); fuggito, il
   * furto è perduto e lui non torna più (nessuna scelta, nessun ciambellano infedele a palazzo).
   */
  inseguiCiambellanoFatto(preso: boolean): void {
    const st = this.state, ph = st.phase, p = this.player;
    if (ph.kind !== 'fatto' || !ph.caccia || !ph.awaitingChoice) throw new Error('nessun ciambellano in fuga');
    if (preso) {
      st.phase = { kind: 'fatto', id: 'ciambellano', awaitingChoice: true, preso: true };
      return;
    }
    const furto = ph.furto ?? 0;
    p.scudi -= furto;
    p.effetti = (p.effetti ?? []).filter(e => e.kind !== 'ciambellano');
    const outcome: FattoOutcome = { id: 'ciambellano', scudi: -furto, servi: 0, grano: 0, furto, preso: false };
    this.record({ t: 'fatto', o: outcome });
    this.log('fatto del reame: ciambellano (fuggito)');
    st.phase = { kind: 'fatto', id: 'ciambellano', awaitingChoice: false, outcome };
  }

  /** Il fatto dell'anno: la scelta in attesa, o l'effetto subito. */
  private apriFatto(id: FattoId): void {
    const st = this.state, p = this.player, f = st.fatti!;
    if (fattoOptions(p, id).length) {
      const da = id === 'immigrati' ? borgoDeiProfughi(p, st.scalars.borghi ?? [], st.q) : undefined;
      st.phase = { kind: 'fatto', id, awaitingChoice: true, ...(da ? { da } : {}) };
    } else {
      const outcome = resolveFatto(p, st.scalars, id, undefined, st.q, () => fattiRandom(f), this.luckCap());
      if (outcome.annata && st.annate) setAnnata(st.annate, st.current, st.q, outcome.annata);
      this.record({ t: 'fatto', o: outcome });
      this.log(`fatto del reame: ${id}`);
      st.phase = { kind: 'fatto', id, awaitingChoice: false, outcome };
    }
  }

  /** L'incendio con dei focolai spenti: il danno ridotto (incendioRidotto), senza scelta. */
  private incendioRidotto(spenti: number): void {
    const outcome: FattoOutcome = incendioRidotto(this.player, spenti);
    this.record({ t: 'fatto', o: outcome });
    this.log(`fatto del reame: incendio (${spenti} focolai spenti)`);
    this.state.phase = { kind: 'fatto', id: 'incendio', awaitingChoice: false, outcome };
  }

  /**
   * L'incendio nella città, finito il tempo (o spenti tutti): con almeno un focolaio spento il danno cala (ne resta almeno
   * INCENDIO_MIN); con nessuno brucia come sempre, con la scelta fra ricostruire e attendere (o il grano perduto).
   */
  spegniIncendio(spenti: number): void {
    const ph = this.state.phase;
    if (ph.kind !== 'fatto' || !ph.fiamme || !ph.awaitingChoice) throw new Error('nessun incendio da spegnere');
    const n = Math.max(0, Math.min(INCENDIO_FOCOLAI, Math.floor(spenti)));
    if (ph.fellone) return this.chiudiColpo(ph.fellone, dannoIncendio(n), { spenti: n });
    if (n > 0) this.incendioRidotto(n);
    else this.apriFatto('incendio');
  }

  /** Scelte del fatto in attesa. */
  fattoChoices(): { id: string; ok: boolean }[] {
    const ph = this.state.phase;
    if (ph.kind !== 'fatto' || !ph.awaitingChoice || ph.fiamme || ph.sciami || ph.caccia) return [];
    return fattoOptions(this.player, ph.id).map(id => ({ id, ok: fattoOptionOk(this.player, ph.id, id) }));
  }

  chooseFatto(option: string): ActionResult {
    const ph = this.state.phase;
    if (ph.kind !== 'fatto' || !ph.awaitingChoice) throw new Error('nessun fatto in attesa');
    const c = this.fattoChoices().find(o => o.id === option);
    if (!c) return { ok: false, reason: 'scelta non prevista' };
    if (!c.ok) return { ok: false, reason: 'scelta non possibile ora' };
    const f = this.state.fatti!;
    // il ciambellano preso nella città: il furto è tornato al tesoro (nessun furto), resta la scelta
    const outcome = resolveFatto(this.player, this.state.scalars, ph.id, option, this.state.q, () => fattiRandom(f), ph.preso ? 0 : this.luckCap());
    if (ph.da) outcome.da = ph.da;
    if (ph.preso) outcome.preso = true;
    this.record({ t: 'fatto', o: outcome });
    this.log(`fatto del reame: ${ph.id} (${option})`);
    const { preso: _preso, ...resto } = ph;
    this.state.phase = { ...resto, awaitingChoice: false, outcome };
    return { ok: true };
  }

  /** Dopo il fatto del reame si apre la Delibera. */
  continueAfterFatto(): void {
    const ph = this.state.phase;
    if (ph.kind !== 'fatto' || ph.awaitingChoice) throw new Error('fatto non concluso');
    if (ph.outcome) this.fattoSuiCampi(ph.outcome);
    // il fatto può avere cambiato il prezzo del grano in città: i borghi lo seguono
    if (this.state.scalars.borghi) allineaPrezzi(this.state.scalars.borghi, this.state.scalars);
    if (this.state.scalars.vicine) allineaVicine(this.player, this.state.scalars.vicine, this.state.scalars);
    this.state.phase = { kind: 'commercio' };
  }

  /** Fazioni: i patti scaduti si sciolgono; vassallaggio e devastazioni tolgono parte del raccolto. */
  private applyPactsToTurn(): void {
    const p = this.player;
    if (!p.patti) return;
    for (const x of expirePacts(p, this.state.q)) this.record({ t: 'pactEnd', faction: x.faction, kind: x.kind });
    this.state.scalars.raccolto = INT(this.state.scalars.raccolto * harvestFactor(p));
  }

  // ---------- la semina (src/domain/semina.ts)

  /** Quanta parte dei campi si raccoglie: contadini, devastazioni, mulino. */
  private campi(): number {
    const p = this.player;
    return (p.citta ? fattoreRaccolto(p) : 1) * (p.patti ? harvestFactor(p) : 1) * (p.effetti ? fattiHarvestFactor(p) : 1);
  }

  /** Inizio dell'anno: il raccolto di quel che si è seminato l'anno scorso, e il presagio per l'anno prossimo. */
  private raccogliSemina(annata: AnnataKind | undefined): void {
    const st = this.state, p = this.player, sc = st.scalars;
    delete sc.semina;
    delete sc.presagio;
    if (!st.options.semina || p.caduto !== undefined) return;
    const s = p.semina?.q === st.q - 1 ? p.semina : undefined;
    delete p.semina;
    if (s && s.tipo !== 'maggese') {
      const vera = annata ?? 'media', campi = this.campi();
      const qty = INT(s.seme * resaSemina(s.tipo, vera, s.terra, p.personaggio) * campi);
      p.grano += qty;
      p.terra = Math.min(SEMINA.terra.length - 1, s.terra + 1);
      sc.semina = { tipo: s.tipo, seme: s.seme, terra: s.terra, qty, campi, ...(vera === 'carestia' && ha(p, 'zampillo') ? { canali: true as const } : {}) };
      this.record({ t: 'raccolto', tipo: s.tipo, seme: s.seme, qty });
    } else {
      p.terra = 0;
      if (s) sc.semina = { tipo: 'maggese', seme: 0, terra: s.terra, qty: 0, campi: 1 };
    }
    this.presagisci();
  }

  /** Il presagio per l'anno prossimo: di Frate Anselmo, o di Zia Malocchia (quasi sempre giusto). */
  private presagisci(): void {
    const st = this.state, p = this.player;
    if (!st.annate || !st.options.semina) return;
    const zia = ha(p, 'malocchia'), giusto = zia ? PERSONAGGI.malocchia.giusto : SEMINA.presagio;
    const vera = annataOf(st.annate, st.current, st.q + 1);
    st.scalars.presagio = { annata: presagioDi(vera, giusto, semePresagio(p, st.q, st.annate.rng, zia ? 1 : 0), zia), giusto };
  }

  /**
   * Il fatto del reame che cambia il raccolto tocca anche i campi del signore: le cavallette ne mangiano la stessa quota del
   * raccolto in vendita, le piogge abbondanti lo portano a quello di un'annata buona, e un po' di più.
   */
  private fattoSuiCampi(o: FattoOutcome): void {
    const sc = this.state.scalars, s = sc.semina, p = this.player;
    if (!s || !s.seme || s.fatto !== undefined || o.raccolto === undefined) return;
    if (o.id === 'cavallette') {
      const prima = sc.raccolto - o.raccolto;
      s.fatto = prima > 0 ? -Math.min(INT(p.grano), INT((s.qty * -o.raccolto) / prima)) : 0;
    } else if (o.id === 'piogge') {
      s.fatto = Math.max(0, INT(s.seme * resaSemina(s.tipo, 'buona', s.terra, p.personaggio) * s.campi * (1 + PIOGGE_BONUS)) - s.qty);
    } else return;
    p.grano += s.fatto;
    if (sc.scorta !== undefined) sc.scorta += s.fatto;
  }

  /** Che cosa si semina quest'anno: si può cambiare idea finché non si chiude l'anno. La semente esce subito dal granaio. */
  semina(tipo: TipoSemina): ActionResult {
    this.expect('commercio');
    const st = this.state, p = this.player;
    if (!st.options.semina) return { ok: false, reason: 'in questa partita non si semina' };
    if (!TIPI_SEMINA.includes(tipo)) return { ok: false, reason: 'scegliete frumento, segale o maggese' };
    const reso = p.semina?.q === st.q ? p.semina.seme : 0, seme = tipo === 'maggese' ? 0 : semeNecessario(p);
    if (p.grano + reso < seme) return { ok: false, reason: `servono ${seme} misure di semente` };
    p.grano += reso - seme;
    p.semina = { q: st.q, tipo, seme, terra: terraDi(p) };
    return { ok: true };
  }

  /** La semina di quest'anno, se è già decisa. */
  get seminaDecisa(): TipoSemina | null {
    return this.player.semina?.q === this.state.q ? this.player.semina.tipo : null;
  }

  // ---------- i personaggi (src/domain/personaggi.ts)

  /** Inizio del turno: chi non ha ancora un personaggio, e l'erede che succede, ne trova due fra cui scegliere. */
  private inizioPersonaggio(erede: boolean): void {
    const st = this.state, p = this.player;
    delete st.scalars.personaggio;
    delete st.scalars.favore;
    delete st.scalars.dopoLaScelta;
    if (!st.options.personaggi || p.caduto !== undefined || (!erede && (p.personaggio || p.offerta))) return;
    // i sorteggiati degli altri signori in gioco, e quello del padre, non tornano
    const presi = new Set<PersonaggioId | undefined>(st.players.flatMap(x => (x.caduto !== undefined ? [] : [x.personaggio, ...(x.offerta ?? [])])));
    const guerra = !!this.rules?.factionDefense;
    const liberi = SORTEGGIATI.filter(id => !presi.has(id) && serve(id, st.options, guerra));
    const seme = semePresagio(p, st.q, st.rngState.reduce((a, v) => (a ^ v) >>> 0, 0), 0x9e7);
    p.offerta = offertaDi(p.feudo, liberi, new Mulberry32(seme).next());
  }

  // ---------- la carta del regno (src/domain/regno.ts)

  /** Quel che la partita permette, per le carte che possono uscire. */
  contestoRegno(): ContestoRegno {
    const o = this.state.options;
    return { guerra: !!this.rules?.esercito, fazioni: !!o.fazioni, gabelle: !!o.gabelle };
  }

  /**
   * Fine anno con la carta del regno. Chi ha la carta: il popolo in festa conta l'anno; compiuta, si sale al trono (`end.won`);
   * se non si può più compiere (il rivale è caduto per mano d'altri) se ne pesca un'altra. Chi non l'ha e arriva alla soglia
   * del trono pesca le due carte da scegliere, e non sale ancora al trono. Mazzo vuoto: la soglia basta, come prima.
   */
  private regnoFineAnno(end: { won: boolean; tribute: ReturnType<typeof calculateVassalTribute> }, kin?: (a: number, b: number) => boolean): void {
    const st = this.state, i = st.current, p = this.player, k = this.contestoRegno();
    const nonAncora = () => {
      if (!end.won) return;
      end.won = false;
      end.tribute = calculateVassalTribute(st.players, i, kin);
    };
    const r = p.regno;
    // le offerte rimaste senza scelta (un signore lasciato ai bot): la prima
    if (r?.offerte?.length) this.scegliRegno(this.sceltaBotRegno(r.offerte));
    const c = p.regno?.carta;
    // l'atto dell'impresa non giocato (il computer, o chi gioca che l'ha lasciato): lo gioca il computer
    if (c?.id === 'impresa' && this.gestaAperta()) this.giocaGestaComputer();
    if (c) {
      if (c.id === 'popolo' && annoDelPopolo(p, c, st.q, this.rivoltaNellAnno()) === 'fallita') this.fallisceRegno();
      if (compiuta(st, i, c)) {
        p.regno!.compiuta = st.q;
        this.log(`compie la carta del regno: ${NOME_CARTA[c.id]}`);
        this.record({ t: 'regno', k: 'compiuta', id: c.id });
        end.won = true;
        return;
      }
      nonAncora();
      if (!possibile(st, i, c, k)) {
        delete p.regno!.carta;
        this.record({ t: 'regno', k: 'nuova', id: c.id });
        this.offriRegno(offerteRegno(st, i, k));
      }
      return;
    }
    if (!end.won) return;
    const offerte = offerteRegno(st, i, k);
    if (!offerte.length) return;
    nonAncora();
    this.offriRegno(offerte);
  }

  /** La Dinastia gioca la grande impresa della città (Game.impresaDinastia): senza la carta del regno, senza trono. */
  private get conImpresa(): boolean {
    return !!this.state.options.regno || !!this.state.dinastia;
  }

  /** Gli scudi che servono al signore `i` per costruire tutto quello che gli resta (src/domain/surplus.ts). */
  restaDaCostruire(i = this.state.current): number {
    return restaDaCostruire(this.state, i, this.rules?.restaMilitare?.(this, i) ?? 0);
  }

  /**
   * Dinastia, a fine anno: chi arriva alla soglia del surplus (il tesoro basta a costruire tutto quello che resta, e da lì gli scudi
   * si accumulano senza scopo) riceve la grande impresa della sua città, se è scritta: una carta sola, che chi gioca accetta
   * all'inizio del turno seguente. Compiuta, la casata ne ha PRESTIGIO_IMPRESA. Una sola impresa per signore.
   */
  private impresaDinastia(): void {
    const st = this.state, i = st.current, p = this.player, d = st.dinastia!;
    if (p.regno?.offerte?.length) this.scegliRegno(0);
    const c = p.regno?.carta;
    if (c?.id === 'impresa' && c.gesta) {
      if (p.regno!.compiuta !== undefined) return;
      if (this.gestaAperta()) this.giocaGestaComputer();
      if (!compiuta(st, i, c)) return;
      p.regno!.compiuta = st.q;
      d.casate[i].imprese = (d.casate[i].imprese ?? 0) + PRESTIGIO_IMPRESA;
      this.log(`compie la grande impresa: ${PRESTIGIO_IMPRESA} di prestigio alla casata`);
      this.record({ t: 'regno', k: 'compiuta', id: 'impresa', din: true });
      return;
    }
    if (c || p.caduto !== undefined || p.regno?.avute?.includes('impresa') || !copioneDi(p.feudo)) return;
    if (p.scudi < this.restaDaCostruire(i)) return;
    (p.regno ??= {}).offerte = [{ id: 'impresa', q: st.q }];
    this.log('alla soglia del surplus: la grande impresa della città');
    this.record({ t: 'regno', k: 'offerte', id: 'impresa', din: true });
    if (p.bot) this.scegliRegno(0);
  }

  /** Le due carte offerte: chi gioca sceglie all'inizio del turno seguente; il computer subito. */
  private offriRegno(offerte: CartaRegno[]): void {
    const p = this.player;
    if (!offerte.length) return;
    (p.regno ??= {}).offerte = offerte;
    this.log('arriva alla soglia del trono: pesca la carta del regno');
    this.record({ t: 'regno', k: 'offerte' });
    if (p.bot) this.scegliRegno(this.sceltaBotRegno(offerte));
  }

  /** La carta che sceglie il computer: la più alla sua portata (il popolo, le orde), il cerchio se è già avanti, il rivale per ultimo. */
  sceltaBotRegno(offerte: CartaRegno[]): number {
    const pref: Record<string, number> = { popolo: 1, impresa: 0.9, orde: 0.5, cerchio: 0, abbatti: 0.2 };
    const st = this.state, i = st.current;
    let best = 0, v = -Infinity;
    offerte.forEach((c, k) => {
      const x = (c.id === 'cerchio' ? 0.8 * avanzamento(st, i, c) : 0) + (pref[c.id] ?? 0);
      if (x > v) [best, v] = [k, x];
    });
    return best;
  }

  /** Il signore sceglie la carta del regno fra le due offerte. */
  scegliRegno(k: number): ActionResult {
    const p = this.player, r = p.regno, c = r?.offerte?.[k];
    if (!r || !c) return { ok: false, reason: 'non c\'è una carta del regno da scegliere' };
    r.carta = c;
    r.avute = [...(r.avute ?? []), c.id];
    delete r.offerte;
    // la grande impresa: la borsa esce dal tesoro, e il primo atto si gioca da quest'anno
    const copione = c.id === 'impresa' ? copioneDi(p.feudo) : undefined;
    if (copione) {
      c.gesta = nuovaGesta(copione, p.scudi);
      p.scudi -= c.gesta.borsa;
    }
    this.log(`sceglie la carta del regno: ${NOME_CARTA[c.id]}${c.fazione ? ` (${c.fazione})` : ''}${c.bersaglio !== undefined ? ` (${this.state.players[c.bersaglio]?.name})` : ''}`);
    this.record({ t: 'regno', k: 'scelta', id: c.id });
    return { ok: true };
  }

  /** Quest'anno il signore di turno ha avuto una rivolta. */
  private rivoltaNellAnno(): boolean {
    const st = this.state;
    return (st.chronicle ?? []).some(e => e.year === this.year && e.player === st.current && e.fact.t === 'event' && e.fact.id === RIOT_EVENT);
  }

  /** Un tentativo fallito della carta del regno del signore `i`: la penale, e la notizia. `vincitore`: chi prende gli scudi. */
  fallisceRegno(vincitore?: number, i = this.state.current): void {
    const st = this.state, c = st.players[i].regno?.carta;
    if (!this.conImpresa || !c || !contaOra(c, st.q)) return;
    const scudi = penale(st, i, vincitore);
    st.log.push(`${this.year} · ${st.players[i].name}: fallisce un tentativo della carta del regno (${NOME_CARTA[c.id]}): ${scudi} scudi di penale`);
    this.note(i, { t: 'regno', k: 'fallimento', id: c.id, scudi, ...(vincitore !== undefined ? { a: vincitore } : {}), ...(st.dinastia ? { din: true as const } : {}) });
  }

  /** Una guerra fra signori (Spade e Castelli): chi ha la carta "abbatti il rivale" e perde contro il suo bersaglio paga la penale, al bersaglio. */
  regnoGuerra(att: number, dif: number, vinceAtt: boolean): void {
    if (!this.state.options.regno) return;
    for (const [i, nemico, perso] of [[att, dif, !vinceAtt], [dif, att, vinceAtt]] as const) {
      const c = this.state.players[i]?.regno?.carta;
      if (perso && c?.id === 'abbatti' && c.bersaglio === nemico) this.fallisceRegno(nemico, i);
    }
  }

  /** Una guerra persa contro una città del cerchio, con la carta "il dominio del cerchio": la penale. */
  private cerchioPerso(): void {
    if (this.player.regno?.carta?.id === 'cerchio') this.fallisceRegno();
  }

  // ---------- la grande impresa (src/domain/gesta)

  /** L'atto dell'impresa del signore di turno da giocare quest'anno: lo stato, l'atto e il nodo a cui si è. */
  private gestaAperta(): { gesta: StatoGesta; atto: Atto; nodo: Nodo } | null {
    const st = this.state, c = this.player.regno?.carta;
    if (!this.conImpresa || c?.id !== 'impresa' || !c.gesta || !contaOra(c, st.q) || !attoDaGiocare(c.gesta, st.q) || this.player.regno?.compiuta !== undefined) return null;
    const atto = attoDi(c.gesta), nodo = nodoDi(c.gesta);
    return atto && nodo ? { gesta: c.gesta, atto, nodo } : null;
  }

  /** La scena dell'impresa, prima della Delibera (null: nessuna quest'anno). */
  scenaGesta(): { gesta: StatoGesta; atto: Atto; nodo: Nodo } | null {
    return this.state.phase.kind === 'commercio' ? this.gestaAperta() : null;
  }

  /** Le battute del nodo della scena, con `ok` se ci si può permettere. */
  battuteGesta(): ReturnType<typeof battute> {
    const s = this.gestaAperta();
    return s ? battute(s.gesta, s.nodo, this.player.grano) : [];
  }

  /** Le forze della battaglia dell'atto (il nodo a cui si è deve essere una battaglia). */
  forzeDellaGesta(): ForzeGesta | null {
    const s = this.gestaAperta();
    return s?.nodo.tipo === 'battaglia' ? forzeGesta(s.gesta, s.nodo, this.state.q, s.nodo.difesa ? this.forzaSignore() : this.attaccoSignore()) : null;
  }

  /** La probabilità di vincere la battaglia dell'atto coi dadi. */
  chanceDellaGesta(): number {
    const f = this.forzeDellaGesta();
    return f ? this.chanceForze(f) : 0;
  }

  /** La probabilità coi dadi della battaglia dell'atto: all'assalto senza le proprie mura, in difesa con. */
  private chanceForze(f: ForzeGesta): number {
    // il computer combatte l'impresa peggio di chi gioca (GESTA.bot.forza): conta meno la sua forza e quella degli alleati
    const k = this.player.bot ? GESTA.bot.forza : 1, g = k === 1 ? f : { ...f, alleati: f.alleati.map(a => ({ ...a, forza: a.forza * k })) };
    return f.difesa ? chanceGesta(g, this.forzaSignore() * k, this.rules?.factionDefense?.(this).mura ?? 1) : chanceGesta(g, this.attaccoSignore() * k);
  }

  /** Il signore dice la sua battuta nella scena dell'impresa. Se la scena arriva alla fine, l'atto si chiude. */
  rispondiGesta(id: string): ActionResult & { risposta?: string; riuscita?: boolean; tranello?: boolean; fine?: FineAtto } {
    const s = this.gestaAperta();
    if (!s || s.nodo.tipo !== 'dialogo') return { ok: false, reason: 'non è il momento' };
    const tutte = battute(s.gesta, s.nodo, this.player.grano), b = tutte.find(x => x.id === id);
    if (!b) return { ok: false, reason: 'battuta non prevista' };
    if (!b.ok) return { ok: false, reason: 'la borsa dell\'impresa non basta' };
    const { q, current, rngState } = this.state, nodo = s.nodo.id;
    // il tranello (GESTA.mina): la mina si piazza alla prima battuta dell'atto; scoppia solo se c'era un'altra battuta da dire
    const mina = piazzaMina(s.gesta, sorteGesta(q, current, rngState, s.gesta, 'mina').next());
    const scoppia = mina === `${nodo}/${id}` && tutte.some(x => x.ok && x.id !== id) && sorteGesta(q, current, rngState, s.gesta, `mina/${nodo}`).next() < GESTA.mina.scoppio;
    const e = dici(s.gesta, b, sorteGesta(q, current, rngState, s.gesta, nodo).next());
    this.player.grano -= e.grano;
    if (e.esito.nemici) s.gesta.nemici *= e.esito.nemici;
    s.gesta.nodo = e.esito.va;
    this.decidiCaccia(s.gesta);
    this.log(`grande impresa, ${s.atto.titolo}: ${id}${b.sorte !== undefined ? (e.riuscita ? ' (riuscita)' : ' (andata male)') : ''}${scoppia ? ': era il tranello, l\'atto fallisce' : ''}`);
    const fine = this.fineAtto(s.gesta, s.atto, scoppia ? s.atto.tranello : undefined);
    this.sync();
    return { ok: true, risposta: e.esito.risposta, riuscita: e.riuscita, ...(scoppia ? { tranello: true } : {}), ...(fine ? { fine } : {}) };
  }

  /**
   * La battaglia dell'atto. `campo`: combattuta sul campo animato (vinta, e i caduti del signore); senza, coi dadi: il signore e
   * gli alleati contro la guarnigione dietro le mura.
   */
  assaltoGesta(campo?: { win: boolean; soldati: number; servi: number }): ActionResult & { win?: boolean; soldati?: number; servi?: number; fine?: FineAtto } {
    const s = this.gestaAperta();
    if (!s || s.nodo.tipo !== 'battaglia') return { ok: false, reason: 'non è il momento' };
    const p = this.player, q = this.state.q, n = s.nodo;
    let win: boolean, soldati: number, servi: number;
    if (campo) ({ win, soldati, servi } = campo);
    else {
      const f = this.forzeDellaGesta()!, leva = levaGuerra(p, this.levaSoldati());
      win = sorteGesta(q, this.state.current, this.state.rngState, s.gesta, n.id).next() < this.chanceForze(f);
      const k = win ? GESTA.perdite.vinta : GESTA.perdite.persa;
      soldati = Math.round(leva.soldati * k);
      servi = Math.round(leva.servi * k);
    }
    soldati = Math.max(0, Math.min(this.levaSoldati(), Math.round(soldati)));
    servi = Math.max(0, Math.min(Math.max(0, p.servi), Math.round(servi)));
    if (soldati) this.rules?.perdeSoldati?.(this, soldati);
    p.servi -= servi;
    if (this.state.options.contado) cambiaFama(p, win ? 'vinta' : 'persa', q, n.titolo);
    s.gesta.nodo = win ? n.vinta : n.persa;
    congedaMercenari(s.gesta);
    this.log(`grande impresa, ${n.titolo}: ${win ? 'vittoria' : 'sconfitta'} (caduti ${soldati} soldati, ${servi} servi)`);
    const fine = this.fineAtto(s.gesta, s.atto);
    this.sync();
    return { ok: true, win, soldati, servi, ...(fine ? { fine } : {}) };
  }

  /** Arrivata la scena a una battaglia, si decide se c'è un fellone evaso da prendere (GESTA.caccia). */
  private decidiCaccia(g: StatoGesta): void {
    const n = nodoDi(g);
    if (n?.tipo !== 'battaglia' || g.caccia !== undefined) return;
    const r = sorteGesta(this.state.q, this.state.current, this.state.rngState, g, `caccia/${n.id}`), sorte = () => r.next();
    piazzaCaccia(g, n, sorte, this.felloneEvaso(sorte));
  }

  /** Il fellone che evade per l'impresa: uno condannato a vita, se c'è; se no uno in prigione, uno senza padrone, uno qualunque. */
  private felloneEvaso(r: () => number): FelloneId {
    const f = this.state.felloni?.felloni;
    const gruppi = f ? [FELLONI_ID.filter(id => f[id].vita), FELLONI_ID.filter(id => f[id].evade !== undefined), FELLONI_ID.filter(id => f[id].padrone === undefined)] : [];
    const tra = gruppi.find(x => x.length) ?? FELLONI_ID;
    return tra[Math.min(tra.length - 1, Math.floor(r() * tra.length))];
  }

  /** La caccia al fellone della battaglia a cui si è (undefined: niente caccia). */
  cacciaDellaGesta(): (Caccia & { nome: string; costo: number }) | undefined {
    const s = this.gestaAperta(), c = s?.nodo.tipo === 'battaglia' ? s.gesta.caccia : undefined;
    return c ? { ...c, nome: NOME_FELLONE[c.fellone as FelloneId] ?? c.fellone, costo: costoCaccia(s!.gesta) } : undefined;
  }

  /** Perché non si può mandare il Bargello a prendere il fellone (null: si può). */
  bloccoCaccia(): string | null {
    const s = this.gestaAperta(), c = this.cacciaDellaGesta();
    if (!s || !c) return 'non è il momento';
    if (c.esito) return 'è già scappato';
    return s.gesta.borsa < c.costo ? "la borsa dell'impresa non basta" : null;
  }

  /** Il Bargello va a prendere il fellone in uno dei due posti (`k`): preso, l'atto è compiuto; mancato, i nemici sono avvertiti. */
  cacciaGesta(k: 0 | 1): ActionResult & { preso?: boolean; luogo?: string; fine?: FineAtto } {
    const b = this.bloccoCaccia();
    if (b) return { ok: false, reason: b };
    const s = this.gestaAperta()!, g = s.gesta, c = g.caccia!, n = s.nodo as Extract<Nodo, { tipo: 'battaglia' }>, nome = NOME_FELLONE[c.fellone as FelloneId] ?? c.fellone;
    g.borsa -= costoCaccia(g);
    const preso = k === c.tana, luogo = c.luoghi[k];
    c.esito = preso ? 'preso' : 'scappato';
    this.log(`grande impresa, ${n.titolo}: il Bargello ${aLuogo(luogo)}, ${nome} ${preso ? 'preso' : 'scappato'}`);
    if (!preso) {
      g.nemici *= GESTA.caccia.nemici;
      this.sync();
      return { ok: true, preso, luogo };
    }
    g.nodo = n.vinta;
    const testo = `Era proprio ${aLuogo(luogo)}: ${nome} è in catene, e torna nelle prigioni del re. Senza di lui ${n.difesa ? 'i nemici hanno levato il campo prima ancora di assalirci' : 'i nemici si sono sbandati, e la strada è libera'}. L'atto è compiuto senza versare una goccia di sangue.`;
    const fine = this.fineAtto(g, s.atto, undefined, testo);
    this.sync();
    return { ok: true, preso, luogo, ...(fine ? { fine } : {}) };
  }

  /** Perché non si possono assoldare mercenari (null: si può). */
  bloccoMercenariGesta(): string | null {
    const s = this.gestaAperta();
    return s?.nodo.tipo === 'battaglia' ? bloccoMercenari(s.gesta) : 'non è il momento';
  }

  /** Assolda mercenari per la battaglia che viene, con la borsa (GESTA.mercenari): combattono con gli alleati, e poi se ne vanno. */
  mercenariGesta(): ActionResult {
    const b = this.bloccoMercenariGesta();
    if (b) return { ok: false, reason: b };
    const g = this.gestaAperta()!.gesta;
    g.borsa -= costoMercenari(g);
    g.mercenari = (g.mercenari ?? 0) + 1;
    g.alleati.mercenari = (g.alleati.mercenari ?? 0) + GESTA.mercenari.uomini;
    this.log(`grande impresa: mercenari assoldati (${g.mercenari})`);
    this.sync();
    return { ok: true };
  }

  /**
   * Se la scena è arrivata a un nodo di fine, l'atto si chiude: avanti, compiuta, o fallito con la penale e la borsa ricostituita.
   * Col `tranello` (la mina scoppiata) l'atto fallisce dovunque sia arrivata la scena, e lo racconta il tranello.
   */
  private fineAtto(g: StatoGesta, atto: Atto, tranello?: { chi: string; testo: string }, testo?: string): FineAtto | undefined {
    const n0 = tranello ? { tipo: 'fine' as const, riuscito: false, ...tranello } : nodoDi(g);
    if (n0?.tipo !== 'fine') return undefined;
    // `testo`: la fine dell'atto raccontata in un altro modo (la caccia al fellone al posto della battaglia)
    const n = testo ? { ...n0, testo } : n0;
    const numero = g.atto + 1, r = chiudiAtto(g, n.riuscito, this.state.q);
    let scudi = 0;
    if (r.esito === 'fallito') this.fallisceRegno();
    // a ogni atto chiuso il tesoro riempie la borsa, e la fa crescere se è cresciuto lui (GESTA.borsa)
    if (r.esito !== 'compiuta') {
      scudi = ricostituisci(g, this.player.scudi);
      this.player.scudi -= scudi;
    }
    this.record({ t: 'regno', k: 'atto', a: numero, ok: r.esito !== 'fallito' });
    return { esito: r.esito, testo: r.testo ?? n.testo, chi: n.chi, atto: atto.titolo, ...(scudi ? { borsa: scudi } : {}) };
  }

  /** Il computer gioca l'atto dell'anno: la battuta che rende di più, la battaglia coi dadi. */
  giocaGestaComputer(): void {
    for (let passi = 0; passi < 40; passi++) {
      const s = this.gestaAperta();
      if (!s) return;
      if (s.nodo.tipo === 'battaglia') {
        this.decidiCaccia(s.gesta);
        // prima il Bargello (un posto a caso), poi i mercenari finché la battaglia è incerta
        const r = sorteGesta(this.state.q, this.state.current, this.state.rngState, s.gesta, `bot/caccia/${passi}`);
        if (!this.bloccoCaccia() && (!this.player.bot || r.next() < GESTA.bot.caccia)) {
          if (this.cacciaGesta(r.next() < 0.5 ? 0 : 1).fine) continue;
        }
        const sicura = this.player.bot ? GESTA.bot.sicura : 0.8;
        while (this.chanceDellaGesta() < sicura && !this.bloccoMercenariGesta()) this.mercenariGesta();
        this.assaltoGesta();
        continue;
      }
      if (s.nodo.tipo === 'fine') {
        this.fineAtto(s.gesta, s.atto);
        continue;
      }
      // il computer a volte sbaglia battuta (GESTA.bot.errore): una a caso fra quelle alla sua portata
      const r = sorteGesta(this.state.q, this.state.current, this.state.rngState, s.gesta, `bot/${s.nodo.id}/${passi}`);
      const possibili = this.player.bot && r.next() < GESTA.bot.errore ? battute(s.gesta, s.nodo, this.player.grano).filter(x => x.ok) : [];
      const b = possibili.length ? possibili[Math.floor(r.next() * possibili.length)] : battutaDelComputer(s.gesta, s.atto, s.nodo, this.player.grano);
      if (!b) {
        // nessuna battuta alla sua portata: l'atto fallisce
        this.fineAttoForzato(s.gesta, s.atto);
        continue;
      }
      this.rispondiGesta(b.id);
    }
  }

  /** L'atto chiuso a forza (nessuna battuta possibile): fallito. */
  private fineAttoForzato(g: StatoGesta, atto: Atto): void {
    const fine = atto.nodi.find(x => x.tipo === 'fine' && !x.riuscito);
    if (fine) g.nodo = fine.id;
    else g.giocato = this.state.q;
    if (fine) this.fineAtto(g, atto);
  }

  /** Il signore sceglie il suo personaggio: vale da subito. Fino alla scelta l'erede ha ancora quello del padre. */
  scegliPersonaggio(id: PersonaggioId): ActionResult {
    const p = this.player, sc = this.state.scalars;
    if (!p.offerta?.includes(id)) return { ok: false, reason: 'questo personaggio non è fra quelli che vi si offrono' };
    p.personaggio = id;
    // Zia Malocchia prepara lo scongiuro: il primo non prima di tanti anni
    if (id === 'malocchia') p.scongiuro = this.state.q;
    delete p.offerta;
    this.log(`prende al suo servizio ${NOME_PERSONAGGIO[id]}`);
    this.record({ t: 'personaggio', id, k: 'scelto' });
    if (sc.capienza !== undefined) sc.capienza = granaryCapacity(p);
    this.presagisci();
    if (p.fiducia !== undefined && sc.prezzoBase !== undefined) {
      this.prezziDeiMercanti(sc.prezzoBase, fiduciaPrezzi(p));
      if (sc.borghi) allineaPrezzi(sc.borghi, sc);
      if (sc.vicine) allineaVicine(p, sc.vicine, sc);
    }
    this.usuraDelPersonaggio();
    this.annoDelPersonaggio();
    if (sc.dopoLaScelta) {
      delete sc.dopoLaScelta;
      this.primaDellaDelibera();
    }
    this.sync();
    return { ok: true };
  }

  /** L'usuraio fa pagare al suo signore un tasso fisso; chi lo lascia (l'erede che sceglie un altro) torna all'usura dell'anno. */
  private usuraDelPersonaggio(): void {
    const sc = this.state.scalars, piena = sc.usuraPiena ?? sc.usura;
    if (ha(this.player, 'usuraio')) {
      sc.usuraPiena = piena;
      sc.usura = PERSONAGGI.usuraio.tasso;
      delete sc.usuraGuerra;
    } else if (sc.usuraPiena !== undefined) {
      sc.usura = piena;
      delete sc.usuraPiena;
    }
  }

  /** L'usura pagata dal signore di turno va a chi ha l'usuraio, se c'è: il suo posto, o undefined. */
  private versaUsura(scudi: number): number | undefined {
    const st = this.state, a = st.players.findIndex((x, i) => i !== st.current && x.caduto === undefined && ha(x, 'usuraio'));
    if (a < 0 || scudi <= 0) return undefined;
    st.players[a].scudi += scudi;
    (st.players[a].usuraAltrui ??= []).push({ da: st.current, scudi });
    return a;
  }

  /** Che cosa fa da sé il personaggio all'inizio dell'anno: il grano del papa, i traffici di Ser Nessuno. Una volta l'anno. */
  private annoDelPersonaggio(): void {
    const p = this.player, sc = this.state.scalars, x = (sc.personaggio ??= {});
    if (p.usuraAltrui) {
      if (ha(p, 'usuraio')) x.usura = p.usuraAltrui;
      delete p.usuraAltrui;
    }
    if (x.evaso === undefined) this.tentaEvasione(x);
    if (ha(p, 'nessuno') && x.traffici === undefined) {
      x.traffici = INT(Math.max(0, p.servi) * PERSONAGGI.nessuno.traffici);
      p.scudi += x.traffici;
    }
    if (ha(p, 'abbondanzio') && x.papa === undefined && sc.borghi) {
      x.papa = x.gente = 0;
      sc.borghi.forEach((r, i) => {
        const q = INT(r.misure * PERSONAGGI.abbondanzio.quota);
        if (q <= 0) return;
        p.grano += q;
        const d = this.dono(i, 'dona', q);
        if (!d.ok) return void (p.grano -= q);
        x.papa! += q;
        x.gente! += d.gente ?? 0;
      });
    }
  }

  /** Scudi in più (vendendo con Ambrogio) o risparmiati (comprando con Centovele) su `qty` misure, oggi. */
  favoreGrano(verso: 'sell' | 'buy', qty: number): number {
    const sc = this.state.scalars;
    return favore(this.player, verso, qty, verso === 'sell' ? sc.prezzoVendita ?? sc.prezzo : sc.prezzo, sc.favore?.[verso] ?? 0);
  }

  /** Misure che hanno ancora il prezzo di favore, quest'anno. */
  misureFavore(verso: 'sell' | 'buy'): number {
    return misureDiFavore(this.player, verso, this.state.scalars.favore?.[verso] ?? 0);
  }

  /** Incassa il prezzo di favore su `qty` misure (dopo la compravendita). */
  private incassaFavore(verso: 'sell' | 'buy', qty: number): void {
    const sc = this.state.scalars;
    if (this.misureFavore(verso) <= 0) return;
    this.player.scudi += this.favoreGrano(verso, qty);
    sc.favore = { sell: 0, buy: 0, ...sc.favore };
    sc.favore[verso] += qty;
  }

  /** Zia Malocchia scaccia l'imprevisto cattivo: uno ogni `scongiuro` anni, contati dalla scelta. */
  private scongiura(ev: RandomEvent): boolean {
    const p = this.player, q = this.state.q;
    if (!ha(p, 'malocchia') || q < (p.scongiuro ?? 0) + PERSONAGGI.malocchia.scongiuro) return false;
    if (!imprevistoAvverso(ev) && ev.id !== RIOT_EVENT && ev.id !== FUGA_EVENT && ev.id !== CIAMBELLANO) return false;
    p.scongiuro = q;
    (this.state.scalars.personaggio ??= {}).scacciato = ev.title;
    this.log(`${NOME_PERSONAGGIO.malocchia} scaccia un imprevisto: ${ev.title}`);
    this.record({ t: 'personaggio', id: 'malocchia', k: 'scacciato', evento: ev.title });
    return true;
  }

  /**
   * I borghi che Gennarone può derubare: quelli degli altri signori ancora in gioco. `rischio`: quante volte su uno lo prendono; sale
   * dove ha già rubato (`noto`: in quel borgo o in un altro della stessa città), e non scende più.
   */
  bersagliLadri(): { signore: number; borgo: number; nome: string; qty: number; noto?: 'stesso' | 'vicino'; rischio: number }[] {
    const st = this.state, p = this.player, c = PERSONAGGI.gennarone;
    return st.players.flatMap((x, j) => (j === st.current || x.caduto !== undefined ? [] : (x.borghi ?? []).flatMap((b, i) => {
      if (b.covo !== undefined || b.derubato || borgoMalato(x, i, st.q)) return [];
      const qui = (p.furti ?? []).filter(f => f.signore === j);
      const noto = qui.some(f => f.borgo === b.nome) ? 'stesso' : qui.length ? 'vicino' : undefined;
      return [{ signore: j, borgo: i, nome: b.nome, qty: bottinoLadri(abitantiDi(b, i, st.q), p.acri), noto, rischio: noto ? c[noto] : c.scoperto }];
    })));
  }

  /** Perché Gennarone non può rubare adesso (null: può). */
  bloccoFurto(): string | null {
    const st = this.state, p = this.player;
    if (!ha(p, 'gennarone')) return 'Gennarone non è al vostro servizio';
    const cella = prigioniero(st, p);
    if (cella) return `è nelle prigioni di ${FEUDI[st.players[cella.signore].feudo]}`;
    if (p.liberato === st.q) return "è appena tornato dalla prigione: ruberà l'anno prossimo";
    if (st.phase.kind !== 'commercio') return 'si ruba nella Delibera, prima di chiudere l\'anno';
    if (p.furto === st.q) return "quest'anno ha già rubato: meglio non farsi notare";
    if (pesteCitta(p, st.q)) return "c'è la peste, e le porte della città sono chiuse";
    // al primo anno gli altri signori non hanno ancora i loro borghi; chi gioca da solo assale invece un convoglio
    if (st.options.borghi && !this.bersagliLadri().length && st.players.some((x, i) => i !== st.current && x.caduto === undefined)) return "quest'anno non c'è nessun borgo da derubare";
    return null;
  }

  /** Gennarone ruba in un borgo di un altro signore, o un convoglio di passaggio se non ce ne sono. Nel borgo, preso, va in prigione (e può essere guerra); per il convoglio paga la multa. */
  ruba(x: { signore?: number; borgo?: number } = {}): ActionResult & { esito?: EsitoFurto } {
    const no = this.bloccoFurto();
    if (no) return { ok: false, reason: no };
    const st = this.state, p = this.player, sc = st.scalars, c = PERSONAGGI.gennarone, tt = this.bersagliLadri();
    const t = tt.find(y => y.signore === x.signore && y.borgo === x.borgo);
    if (tt.length && !t) return { ok: false, reason: 'scegliete il borgo da derubare' };
    const r = new Mulberry32(semePresagio(p, st.q, 0x1ad21, st.rngState[0] ?? 0));
    const e: EsitoFurto = { qty: t?.qty ?? INT((p.acri * c.perAcro) / 2), scoperto: r.next() < (t?.rischio ?? c.scoperto) };
    p.furto = st.q;
    // preso in un borgo, il grano torna al borgo
    if (!(t && e.scoperto)) p.grano += e.qty;
    delete p.cella;
    if (t) {
      e.vittima = t.signore;
      e.borgo = t.nome;
      // il borgo, e i suoi vicini, si ricordano di lui per sempre
      p.furti = [...(p.furti ?? []).filter(f => f.signore !== t.signore || f.borgo !== t.nome), { signore: t.signore, borgo: t.nome, q: st.q }];
      // scoperto in un borgo, finisce nelle prigioni della città che ne è signora
      if (e.scoperto) {
        e.preso = true;
        p.cella = { signore: t.signore, borgo: t.nome, q: st.q };
      }
      st.players[t.signore].borghi![t.borgo].derubato = e.scoperto ? { qty: 0, q: st.q, da: st.current, preso: true } : { qty: e.qty, q: st.q };
      if (e.scoperto) e.guerra = this.rules?.furtoScoperto?.(this, st.current, t.signore) ?? 0;
    } else if (e.scoperto) {
      const multa = INT((e.qty * sc.prezzo * c.multa) / 1000);
      p.scudi -= multa;
      e.scudi = -multa;
    }
    // un furto non scoperto non si scrive: lo leggerebbero anche gli altri
    if (e.scoperto) this.log(`${NOME_PERSONAGGIO.gennarone} è colto a rubare`);
    const { guerra, ...fatti } = e;
    this.record({ t: 'furto', ...fatti, ...(guerra ? { guerra: true } : {}) });
    this.sync();
    return { ok: true, esito: e };
  }

  /** Dall'anno dopo l'arresto, all'inizio di ogni anno Gennarone può evadere: torna subito al servizio del suo signore. */
  private tentaEvasione(x: { evaso?: number | null }): void {
    const st = this.state, p = this.player, cella = prigioniero(st, p);
    if (!cella || st.q <= cella.q) return;
    const r = new Mulberry32(semePresagio(p, st.q, 0x11be2a, st.rngState[0] ?? 0));
    x.evaso = r.next() < PERSONAGGI.gennarone.evasione ? cella.signore : null;
    if (x.evaso === null) return;
    delete p.cella;
    this.log(`${NOME_PERSONAGGIO.gennarone} evade dalle prigioni di ${FEUDI[st.players[cella.signore].feudo]}`);
    this.record({ t: 'personaggio', id: 'gennarone', k: 'evaso', signore: cella.signore });
  }

  /** Perché non si può pagare adesso la cauzione di Gennarone (null: si può). Dall'anno dopo l'arresto. */
  bloccoCauzione(): string | null {
    const st = this.state, p = this.player, c = PERSONAGGI.gennarone, cella = prigioniero(st, p);
    if (!cella) return 'Gennarone non è in prigione';
    if (st.phase.kind !== 'commercio') return 'si decide nella Delibera, prima di chiudere l\'anno';
    if (st.q <= cella.q) return "lo hanno appena preso: se ne parla l'anno prossimo";
    return p.scudi < c.cauzione ? `servono ${c.cauzione} scudi` : null;
  }

  /** La cauzione: Gennarone esce di sicuro, e torna a rubare l'anno dopo. */
  pagaCauzione(): ActionResult & { signore?: number } {
    const no = this.bloccoCauzione();
    if (no) return { ok: false, reason: no };
    const st = this.state, p = this.player, scudi = PERSONAGGI.gennarone.cauzione, { signore } = p.cella!;
    p.scudi -= scudi;
    p.liberato = st.q;
    delete p.cella;
    this.log(`${NOME_PERSONAGGIO.gennarone} esce su cauzione dalle prigioni di ${FEUDI[st.players[signore].feudo]}`);
    this.record({ t: 'personaggio', id: 'gennarone', k: 'liberato', signore, scudi });
    this.sync();
    return { ok: true, signore };
  }

  // ---------- i felloni (src/domain/felloni.ts)

  /** Le notizie private dell'anno passano al signore di turno. */
  private avvisiFelloni(): void {
    const st = this.state, f = st.felloni;
    delete st.scalars.avvisiFelloni;
    delete st.scalars.felloneArrivo;
    if (f?.arrivo === st.q && !this.player.bot) {
      const mio = f.avvisi[st.current]?.find(a => a.k === 'arrivo')?.id;
      // con più persone allo schermo la carta chiusa compare a tutte: così non dice da chi è andato
      if (mio || (!this.insieme && st.players.filter(p => !p.bot && p.caduto === undefined).length > 1)) st.scalars.felloneArrivo = mio ?? null;
    }
    if (!f?.avvisi[st.current]?.length) return;
    spiaFiera(st, st.current, v => this.rules?.offerteFiera?.(this, v) ?? [],
      v => this.rules?.offertePreviste?.(this, v) ?? [], (v, o) => this.rules?.promettiOfferta?.(this, v, o));
    st.scalars.avvisiFelloni = f.avvisi[st.current];
    delete f.avvisi[st.current];
  }

  /** Il prezzo che un altro signore offre per un contratto della fiera aperta, se il fellone del signore di turno lo ha visto. */
  offertaSpiata(contratto: number): number | undefined {
    for (const a of this.state.scalars.avvisiFelloni ?? []) if (a.k === 'soprasseduto' && a.nota?.t === 'offerta' && a.nota.aperta && a.nota.contratto.id === contratto) return a.nota.prezzo;
    return undefined;
  }

  /** La carta d'inizio turno è letta: il fellone nuovo prende servizio, e l'anno comincia. */
  accogliFellone(): ActionResult {
    const sc = this.state.scalars;
    if (sc.felloneArrivo === undefined) return { ok: false, reason: 'nessuno ha bussato alla porta' };
    delete sc.felloneArrivo;
    sc.avvisiFelloni = sc.avvisiFelloni?.filter(a => a.k !== 'arrivo');
    if (!sc.avvisiFelloni?.length) delete sc.avvisiFelloni;
    if (this.state.phase.kind === 'commercio') this.primaDellaDelibera();
    this.sync();
    return { ok: true };
  }

  /** La disgrazia mandata da un fellone: nella città animata chi gioca la combatte con un clic, come le altre; un bot ci riesce una volta su tre. */
  private apriColpo(id: FelloneId): void {
    const st = this.state, d = DISGRAZIA[id], gioca = !!st.options.citta && !this.player.bot;
    const bene = !!st.options.citta && (st.q * 7 + st.current * 13 + 3) % INCENDIO_BOT === 0;
    if ('fatto' in d) {
      // al mulino e al mercato non c'è niente da cliccare
      if (d.fatto !== 'incendio') this.chiudiColpo(id, 1);
      else if (gioca) st.phase = { kind: 'fatto', id: d.fatto, fellone: id, awaitingChoice: true, fiamme: true };
      else this.chiudiColpo(id, bene ? 0 : 1);
    } else if (gioca) {
      const k = abilitaDi(d.evento);
      st.phase = { kind: 'evento', eventId: d.evento, fellone: id, awaitingChoice: true, ...(k ? { abilita: k } : { caccia: true as const }) };
    } else this.chiudiColpo(id, bene ? 0 : 1);
  }

  /** La pace o l'alleanza in vigore fra due signori (solo con un'espansione di guerra). */
  accordo(i: number, j: number): { alleanza: boolean; dal: number } | null {
    return this.rules?.accordo?.(this, i, j) ?? null;
  }

  private chiudiColpo(id: FelloneId, fattore: number, clic: { spenti?: number; presi?: number; riusciti?: number; preso?: boolean } = {}): void {
    const st = this.state, d = DISGRAZIA[id], sc = st.scalars;
    const colpo = colpisci(st, st.current, id, fattore, sc.prezzoBase ?? sc.prezzo), { scudi, servi, grano } = colpo, da = st.felloni!.felloni[id].padrone;
    if (sc.scorta !== undefined) sc.scorta = Math.min(sc.scorta, this.player.grano);
    this.log(`${NOME_FELLONE[id]} colpisce la città`);
    this.record({ t: 'fellone', id, k: 'colpo', scudi: colpo.valore, taglia: colpo.taglia });
    const a = da === undefined ? null : this.accordo(da, st.current);
    if (a && siScopre(st, da!, st.current, a.dal)) {
      colpo.rotto = { da: da!, alleanza: a.alleanza };
      this.rules?.rompeAccordo?.(this, da!, st.current);
    }
    const esito = { colpo, scudi, servi, grano, ...clic };
    st.phase = 'fatto' in d ? { kind: 'fatto', id: d.fatto, fellone: id, awaitingChoice: false, outcome: { id: d.fatto, ...esito } } : { kind: 'evento', eventId: d.evento, fellone: id, awaitingChoice: false, outcome: esito };
    this.sync();
  }

  private faseFelloni(): { ok: false; reason: string } | null {
    if (!this.state.felloni) return { ok: false, reason: 'non ci sono felloni in giro' };
    return this.state.phase.kind === 'investimenti' ? null : { ok: false, reason: 'si decide nei dispendimenti' };
  }

  /** Il padrone manda il suo fellone contro il signore `v` (null: lo tiene a casa). Segreto: non si annota da nessuna parte. */
  mandaFellone(v: number | null): ActionResult {
    return this.faseFelloni() ?? ordina(this.state, this.state.current, v);
  }

  /** Il padrone vende il fellone al re, che lo fa prendere alla fine dell'anno prossimo. Si sa che qualcuno tratta, non chi. */
  vendiFellone(): ActionResult {
    const st = this.state, id = felloneDi(st, st.current), r = this.faseFelloni() ?? vendi(st, st.current);
    if (!r.ok || !id) return r;
    const { taglia } = st.felloni!.felloni[id];
    this.note(ultimaVittima(st, id), { t: 'fellone', id, k: 'trattativa', scudi: Math.floor(taglia * FELLONI.vendita.quota), taglia });
    return r;
  }

  /** Il Bargello cerca il fellone in una città e nei suoi borghi; la risposta va nel taccuino. */
  mandaBargello(id: FelloneId, citta: number): ActionResult & { risposta?: Risposta } {
    return this.faseFelloni() ?? indaga(this.state, this.state.current, id, citta);
  }

  /** I gendarmi in un luogo preciso: la taglia, o le spese. */
  mandaGendarmi(id: FelloneId, l: Luogo): ActionResult & { esito?: EsitoAccusa } {
    const no = this.faseFelloni();
    if (no) return no;
    const { taglia } = this.state.felloni!.felloni[id], r = accusa(this.state, this.state.current, id, l), e = r.esito;
    if (!r.ok || !e) return r;
    this.log(`i suoi gendarmi ${e.preso ? 'prendono' : 'mancano'} ${NOME_FELLONE[id]}`);
    this.record({ t: 'fellone', id, k: e.preso ? 'preso' : 'mancato', scudi: e.scudi, taglia, ...(e.preso ? { padrone: e.padrone, tana: { ...l } } : {}), ...(e.vita ? { vita: e.vita } : {}) });
    return r;
  }

  /** Riforma delle gabelle: domanda gonfiata dall'abitudine e ricarico dei mercanti sfiduciati. */
  private applyReformToTurn(): void {
    const p = this.player, sc = this.state.scalars;
    if (p.fiducia === undefined) {
      delete sc.prezzoBase;
      delete sc.prezzoVendita;
      delete sc.ricarico;
      delete sc.nutrito;
      delete sc.venduto;
      delete sc.domandaAnno;
      delete sc.inizio;
      return;
    }
    // quel che il consigliere sa: popolo e mercanti come li ha lasciati l'anno scorso
    sc.inizio = { umore: umoreOf(p), fiducia: p.fiducia, capriccioU: p.capriccioU ?? 0, capriccioF: p.capriccioF ?? 0 };
    // il capriccio di popolo e mercanti cambia all'inizio dell'anno: il sensale lo sente già alle rendite
    p.capriccioU = stepCapriccio(p.capriccioU, this.rng.next());
    p.capriccioF = stepCapriccio(p.capriccioF, this.rng.next());
    sc.domanda += INT(abitudineOf(p) * p.servi);
    sc.domandaAnno = sc.domanda;
    sc.nutrito = 0;
    sc.venduto = 0;
    this.prezziDeiMercanti(sc.prezzo, fiduciaPrezzi(p));
  }

  /** Il prezzo del grano dell'anno, con il ricarico dei mercanti sfiduciati. */
  private prezziDeiMercanti(base: number, fiducia: number): void {
    const sc = this.state.scalars, { compra, vendi } = grainPrices(base, fiducia);
    sc.prezzoBase = base;
    sc.ricarico = ricarico(fiducia);
    sc.prezzo = compra;
    sc.prezzoVendita = vendi;
  }

  /** Finita la peste i commerci riprendono di slancio: la fiducia dei mercanti sale al massimo, e tutti lo sanno. */
  private ripresaDopoPeste(): void {
    const p = this.player, sc = this.state.scalars, f = BORGHI.peste.ripresa;
    if (p.fiducia === undefined || p.fiducia >= f) return;
    p.fiducia = f;
    if (sc.inizio) sc.inizio.fiducia = f;
    this.prezziDeiMercanti(sc.prezzoBase ?? sc.prezzo, f);
    this.record({ t: 'borghi', ripresa: true });
  }

  // ---------- i borghi vicini (opzione `borghi`)

  /** Inizio dell'anno: le richieste dei borghi, il grano reso dai prestiti e gli aiuti nelle carestie. */
  private startBorghi(annata: AnnataKind | undefined): void {
    const st = this.state, p = this.player, sc = st.scalars;
    delete sc.borghiInizio;
    delete sc.mercatiPeste;
    delete sc.levaForzata;
    delete sc.uominiTornati;
    delete sc.derubati;
    delete p.cantieri;
    // le ondate delle fazioni, decise all'inizio della partita; gli avvisi delle amiche
    if (conOndate(st.options) && p.patti && p.caduto === undefined) {
      st.ondate ??= creaOndate(st.players, st.rngState.reduce((a, v) => (a ^ v) >>> 0, 0), st.q);
      for (const x of avvisaOndate(p, st.ondate, st.q)) this.log(`ondata: i ${x.da} avvisano che nel ${900 + x.q} scendono i ${x.f}`);
    }
    if (!st.options.borghi || p.caduto !== undefined) {
      delete sc.borghi;
      delete sc.vicine;
      return;
    }
    if (!p.borghi) {
      p.borghi = creaBorghi(p, (st.rngState[0] ?? 0) ^ st.q);
    }
    st.epidemie ??= creaEpidemie(!!st.options.dinastia, st.rngState.reduce((a, v) => (a ^ v) >>> 0, 0), st.q);
    tiraPeste(p, st.q, st.epidemie);
    const peste = pesteOra(p, st.q);
    if (peste) sc.mercatiPeste = mercatiPeste(p, st.q);
    else if (pesteFinita(p, st.q)) this.ripresaDopoPeste();
    if (peste?.borghi.length) this.record({ t: 'borghi', peste: peste.borghi.map(i => p.borghi![i].nome) });
    const fame = domandaDopoPeste(p, st.q, sc.domanda);
    sc.domanda += fame;
    if (sc.domandaAnno !== undefined) sc.domandaAnno += fame;
    const delFeudo = annata ?? 'media', rr = richiesteBorghi(p, st.q, delFeudo);
    allineaPrezzi(rr, sc);
    sc.borghi = rr;
    // le città vicine del cerchio, da conte in su (src/domain/vicine.ts)
    if (p.vicine?.length) {
      sc.vicine = mercatiVicine(p, st.q, delFeudo, sc);
      // quello che chiedono le città quest'anno: un tributo, o aiuto nella loro guerra (src/domain/vicine.ts, POTERE)
      richiesteVicine(p, st.q, this.forzaSignore(), this.soldatiSignore(), this.capoluogoMedio());
    }
    else delete sc.vicine;
    // i borghi derubati dai ladri di un altro signore: adesso si viene a sapere
    for (const b of p.borghi) if (b.derubato) {
      const { qty, da, preso } = b.derubato, x = { nome: b.nome, qty, ...(da === undefined ? {} : { da }) };
      (sc.derubati ??= []).push({ ...x, ...(preso ? { preso } : {}) });
      this.record({ t: 'derubato', ...x });
      delete b.derubato;
    }
    const ini = inizioBorghi(p, rr, st.q, delFeudo, sc);
    if (ini.resi.length || ini.aiuti.length || ini.furti) {
      sc.borghiInizio = ini;
      const nome = (i: number) => p.borghi![i].nome;
      this.record({ t: 'borghi', resi: ini.resi.map(x => ({ nome: nome(x.borgo), qty: x.qty })), aiuti: ini.aiuti.map(x => ({ nome: nome(x.borgo), qty: x.qty })), ...(ini.furti ? { furti: ini.furti.map(x => ({ nome: nome(x.borgo), qty: x.qty })) } : {}) });
    }
  }

  /** Il dialogo che si apre prima della Delibera (null: nessuno, o già fatto). */
  dialogo(): OpzionePeste[] | null {
    return this.state.phase.kind === 'commercio' && this.state.scalars.borghi ? dialogoPeste(this.player, this.state.q) : null;
  }

  /** Risponde nel dialogo. */
  rispondi(id: SceltaPeste): ActionResult & { esito?: EsitoPeste } {
    this.expect('commercio');
    const o = this.dialogo()?.find(x => x.id === id);
    if (!o) return { ok: false, reason: 'non è il momento' };
    if (!o.ok) return { ok: false, reason: 'tesoro e credito insufficienti' };
    const esito = rispondiPeste(this.player, this.state.scalars, this.state.q, id, this.levaSoldati());
    if (esito.soldati) this.rules?.perdeSoldati?.(this, esito.soldati);
    this.log(`contro la peste sceglie: ${id}`);
    this.record({ t: 'dialogoPeste', scelta: id, scudi: esito.scudi, citta: pesteCitta(this.player, this.state.q), ...(esito.riuscita === undefined ? {} : { riuscita: esito.riuscita }) });
    this.sync();
    return { ok: true, esito };
  }

  /** Dà grano al borgo i: vendendolo, donandolo o prestandolo. */
  borgo(i: number, scelta: SceltaBorgo, qty: number): ActionResult & { scudi?: number; gente?: number; redento?: boolean } {
    this.expect('commercio');
    if (this.player.contado) return { ok: false, reason: 'del contado si occupa Frate Anselmo' };
    return this.dono(i, scelta, qty);
  }

  private dono(i: number, scelta: SceltaBorgo, qty: number): ActionResult & { scudi?: number; gente?: number; redento?: boolean } {
    const p = this.player, b = p.borghi?.[i], r = this.state.scalars.borghi?.[i];
    if (!b || !r) return { ok: false, reason: 'non c\'è un borgo così' };
    const e = daiAlBorgo(p, b, r, scelta, qty, this.state.q, x => granoMaggiorato(this.state.scalars, x));
    if (!e.ok) return e;
    if (e.redento) this.rules?.onCovo?.(this, b.nome, 0, true);
    this.log(`${scelta} ${qty} grano a ${b.nome}: ${e.gente} servi`);
    this.record({ t: 'borgo', nome: b.nome, scelta, qty, scudi: Math.round(e.scudi), gente: e.gente });
    this.sync();
    return e;
  }

  /** Compra grano dall'eccedenza del borgo i, se è in buoni rapporti. */
  compraBorgo(i: number, qty: number): ActionResult & { scudi?: number } {
    this.expect('commercio');
    if (this.player.contado) return { ok: false, reason: 'del contado si occupa Frate Anselmo' };
    return this.compraDalContado(i, qty);
  }

  private compraDalContado(i: number, qty: number): ActionResult & { scudi?: number } {
    const p = this.player, sc = this.state.scalars, b = p.borghi?.[i], r = sc.borghi?.[i];
    if (!b || !r) return { ok: false, reason: 'non c\'è un borgo così' };
    const e = compraDalBorgo(p, b, r, qty);
    if (!e.ok) return e;
    // come il grano comprato al mercato: si rivende senza la rendita maggiorata
    if (sc.comprato !== undefined) sc.comprato += qty;
    this.log(`compra ${qty} grano a ${b.nome}`);
    this.record({ t: 'borgo', nome: b.nome, scelta: 'compra', qty, scudi: e.scudi ?? 0, gente: 0 });
    this.sync();
    return e;
  }

  /** Vende grano alla città vicina j (src/domain/vicine.ts). */
  vendiCitta(j: number, qty: number): ActionResult & { scudi?: number } {
    this.expect('commercio');
    const p = this.player, m = this.state.scalars.vicine?.[j];
    if (!m) return { ok: false, reason: 'non c\'è una città così' };
    const e = vendiAllaCitta(p, j, m, qty, this.state.q, x => granoMaggiorato(this.state.scalars, x));
    if (!e.ok) return e;
    const nome = datiVicina(p, j).nome;
    this.log(`vende ${qty} grano a ${nome}`);
    this.record({ t: 'vicine', scambio: { nome, vendute: qty } });
    this.sync();
    return e;
  }

  /** Compra grano dalla città vicina j. */
  compraCitta(j: number, qty: number): ActionResult & { scudi?: number } {
    this.expect('commercio');
    const p = this.player, sc = this.state.scalars, m = sc.vicine?.[j];
    if (!m) return { ok: false, reason: 'non c\'è una città così' };
    const e = compraDallaCitta(p, j, m, qty, this.state.q);
    if (!e.ok) return e;
    // come il grano comprato al mercato: si rivende senza la rendita maggiorata
    if (sc.comprato !== undefined) sc.comprato += qty;
    const nome = datiVicina(p, j).nome;
    this.log(`compra ${qty} grano a ${nome}`);
    this.record({ t: 'vicine', scambio: { nome, comprate: qty } });
    this.sync();
    return e;
  }

  /** Doni ai notabili della città vicina j: l'animo sale. */
  donaCitta(j: number, scudi: number): ActionResult & { punti?: number } {
    this.expect('commercio');
    const p = this.player, m = this.state.scalars.vicine?.[j];
    if (!m) return { ok: false, reason: 'non c\'è una città così' };
    const e = donaAllaCitta(p, j, m, scudi, this.state.q);
    if (!e.ok) return e;
    const nome = datiVicina(p, j).nome;
    this.log(`dona ${scudi} scudi a ${nome}`);
    this.record({ t: 'vicine', scambio: { nome, donati: scudi } });
    this.sync();
    return e;
  }

  /** La forza del signore di turno contro le città vicine: servi armati e soldati, per le mura (come contro le fazioni). */
  /** Il capoluogo medio del regno: la media dei servi dei signori in gioco (la scala delle città vicine, VICINE.scala). */
  capoluogoMedio(): number {
    const pp = this.state.players.filter(x => x.caduto === undefined);
    return pp.length ? pp.reduce((a, x) => a + Math.max(0, x.servi), 0) / pp.length : this.player.servi;
  }

  forzaSignore(): number {
    const d = this.rules?.factionDefense?.(this) ?? { soldati: 0, mura: 1 };
    return defenseFrom(this.player, d.soldati, d.mura).total;
  }

  /** La forza del signore di turno in campo aperto, contro una città: servi armati e soldati, senza le mura. */
  attaccoSignore(): number {
    const d = this.rules?.factionDefense?.(this) ?? { soldati: 0, mura: 1 };
    return defenseFrom(this.player, d.soldati, 1).total;
  }

  /** I soldati del signore di turno (Spade e Castelli; 0 senza). */
  soldatiSignore(): number {
    return Math.max(0, this.rules?.factionDefense?.(this).soldati ?? 0);
  }

  /** Quello che serve alle città dal resto del gioco: togliere i soldati caduti, gli abitanti dei borghi. */
  private attoriPotere(): AttoriPotere {
    const p = this.player, q = this.state.q;
    return { perdeSoldati: n => this.rules?.perdeSoldati?.(this, n), abitanti: i => (p.borghi?.[i] ? abitantiDi(p.borghi[i], i, q) : 0) };
  }

  /** La risposta a quello che chiede la città j (un tributo, o aiuto nella sua guerra): `si` paga o manda. */
  rispondiCitta(j: number, si: boolean, difesa?: { campo?: CampoCitta & { soccorso?: CadutiSoccorso } }): ActionResult & { esito?: EsitoRisposta } {
    this.expect(FASI_CITTA);
    const p = this.player;
    const r = rispondiAllaCitta(p, j, si, this.state.q, this.attoriPotere(), difesa && { forza: this.forzaSignore(), soldati: this.levaSoldati(), ...(difesa.campo ? { campo: difesa.campo } : {}) });
    if (!r.ok || !r.esito) return r;
    const dd = r.esito.difesa;
    // i caduti dei borghi e delle città che vi hanno aiutato
    if (dd && difesa?.campo?.soccorso) perdeSoccorso(p, this.state.q, difesa.campo.soccorso);
    this.log(`${si ? 'accoglie' : 'respinge'} la richiesta di ${datiVicina(p, j).nome}${dd ? `, e si difende: ${dd.win ? 'vince' : 'perde'}` : ''}`);
    if (dd && !dd.win) this.cerchioPerso();
    this.record({ t: 'vicine', risposta: r.esito });
    this.sync();
    return r;
  }

  /** La città j si sottomette alla minaccia (con POTERE.minaccia volte la sua forza). */
  sottomettiCitta(j: number): ActionResult {
    this.expect(FASI_CITTA);
    const p = this.player, r = sottometti(p, j, this.state.q, this.forzaSignore());
    if (!r.ok) return r;
    const nome = datiVicina(p, j).nome;
    this.log(`sottomette ${nome}`);
    this.record({ t: 'vicine', sottomessa: nome });
    this.sync();
    return r;
  }

  /**
   * Muove guerra alla città j (una volta l'anno, con qualunque forza: la battaglia può andare male). `campo`: la battaglia combattuta
   * sul campo (battaglie animate), al posto dei dadi.
   */
  guerraCitta(j: number, campo?: CampoCitta): ActionResult & { esito?: EsitoGuerra } {
    this.expect(FASI_CITTA);
    const p = this.player, r = muoviGuerra(p, j, this.state.q, { attacco: this.attaccoSignore(), soldati: this.levaSoldati(), ...(campo ? { campo } : {}) }, this.attoriPotere());
    if (!r.ok || !r.esito) return r;
    this.log(`muove guerra a ${datiVicina(p, j).nome}${r.esito.giusta ? '' : ' senza ragione'}: ${r.esito.win ? 'vince' : 'perde'}`);
    if (!r.esito.win) this.cerchioPerso();
    this.record({ t: 'vicine', guerra: r.esito });
    this.sync();
    return r;
  }

  /** Si chiede il tributo alla città j (una volta l'anno): accetta e vi si sottomette, o rifiuta e vi diventa fredda. */
  tributoACitta(j: number): ActionResult & { accetta?: boolean; tributo?: number } {
    this.expect(FASI_CITTA);
    const p = this.player, r = imponiTributo(p, j, this.state.q, this.forzaSignore());
    if (!r.ok) return r;
    const nome = datiVicina(p, j).nome;
    this.log(`chiede il tributo a ${nome}: ${r.accetta ? 'si sottomette' : 'rifiuta'}`);
    this.record({ t: 'vicine', ...(r.accetta ? { sottomessa: nome } : { tributoRifiutato: nome }) });
    this.sync();
    return r;
  }

  /** Il patto con la città amica j. */
  pattoCitta(j: number): ActionResult {
    this.expect(FASI_CITTA);
    const p = this.player, r = faiPatto(p, j, this.state.q);
    if (!r.ok) return r;
    const nome = datiVicina(p, j).nome;
    this.log(`stringe un patto con ${nome}`);
    this.record({ t: 'vicine', patto: nome });
    this.sync();
    return r;
  }

  /** Lo stile del consigliere che si occupa del contado (solo da messere, finché c'è il contado). */
  stileContado(stile: StileContado): ActionResult {
    if (!this.player.contado) return { ok: false, reason: 'non c\'è un contado da affidare' };
    if (!STILI_CONTADO.includes(stile)) return { ok: false, reason: 'stile sconosciuto' };
    this.player.contado = stile;
    this.log(`affida il contado a Frate Anselmo: ${stile}`);
    this.sync();
    return { ok: true };
  }

  /** Alla chiusura della Delibera: il consigliere tratta il grano col contado (`pane`: quello del popolo, che non tocca). */
  private consigliaContado(pane: number): void {
    const p = this.player;
    if (!p.contado) return;
    const anno = consigliereContado(p, this.state.scalars, this.state.q, pane, {
      compraBorgo: (i, qty) => this.compraDalContado(i, qty).ok,
      compraMercato: qty => this.buy(qty).ok,
      dai: (i, scelta, qty) => {
        const e = this.dono(i, scelta, qty);
        return e.ok ? { gente: e.gente ?? 0 } : null;
      },
    });
    if (anno) p.contadoAnno = anno;
  }

  /**
   * Che cosa farebbe Frate Anselmo col contado se la Delibera si chiudesse adesso, provato su una copia della partita: col grano
   * che resta dopo quello che il signore ha già fatto, e dopo il pane del popolo (quello messo da parte o, se non l'ha ancora
   * messo, quello che il popolo chiede). Null: non c'è il contado, o non siamo nella Delibera.
   */
  previsioneContado(stile?: StileContado): { anno: AnnoContado; pane: number; panePresunto: boolean } | null {
    const st = this.state;
    if ((!this.player.contado && !stile) || !this.state.scalars.borghi || st.phase.kind !== 'commercio') return null;
    try {
      const copia = new Game(structuredClone(st), new Mulberry32(st.rngState[0] ?? 1), this.rules);
      const p = copia.player, sc = copia.state.scalars, presunto = sc.pane === undefined;
      // il consiglio con uno stile (Frate Anselmo nel pannello dei borghi): provato sulla copia, come se trattasse lui
      if (stile) p.contado = stile;
      const pane = presunto ? Math.max(0, Math.min(Math.floor(p.grano), sc.domanda)) : sc.pane!;
      if (!presunto) {
        p.grano += pane;
        delete sc.pane;
      }
      delete p.contadoAnno;
      copia.consigliaContado(pane);
      return p.contadoAnno ? { anno: p.contadoAnno, pane, panePresunto: presunto } : null;
    } catch {
      return null;
    }
  }

  /** Le forze davanti al covo del borgo i (null: non è un covo, o quest'anno è già stato assalito). */
  covo(i: number): ForzeCovo | null {
    const b = this.player.borghi?.[i], r = this.state.scalars.borghi?.[i];
    if (!b || !r || b.covo === undefined || b.assalto === this.state.q || pesteCitta(this.player, this.state.q) || borgoMalato(this.player, i, this.state.q)) return null;
    return forzeCovo(this.player, r.abitanti, this.levaSoldati());
  }

  /** La milizia assale il covo del borgo i (una volta l'anno). `campo`: l'assalto combattuto sul campo (battaglie animate), al posto dei dadi. */
  assaltaCovo(i: number, campo?: AssaltoCombattuto): ActionResult & { esito?: EsitoCovo; servi?: number; soldati?: number } {
    this.expect('commercio');
    const f = this.covo(i);
    if (!f) return { ok: false, reason: 'quest\'anno non si può assalire' };
    if (f.servi + f.soldati <= 0) return { ok: false, reason: 'non avete uomini da mandare' };
    const b = this.player.borghi![i], e = assaltaCovo(this.player, b, f, this.state.q, () => this.rng.next(), campo);
    this.rules?.onCovo?.(this, b.nome, e.soldati, e.esito === 'vittoria');
    if (this.state.options.contado && e.esito === 'vittoria') cambiaFama(this.player, 'covo', this.state.q, b.nome);
    this.log(`assalta il covo di ${b.nome}: ${e.esito}, ${e.servi + e.soldati} caduti`);
    this.record({ t: 'covo', nome: b.nome, ...e });
    this.sync();
    return { ok: true, ...e };
  }

  /** Chiuso il mercato del grano: i borghi in carestia rimasti senza niente se lo ricordano. */
  private closeBorghi(): void {
    const p = this.player, rr = this.state.scalars.borghi;
    if (!rr || !p.borghi) return;
    const { rifiutati, covi } = chiudiBorghi(p, rr, this.state.q);
    if (rifiutati.length) this.record({ t: 'borghi', rifiutati: rifiutati.map(i => p.borghi![i].nome), ...(covi.length ? { covi: covi.map(i => p.borghi![i].nome) } : {}) });
  }

  // ---------- commercio (righe 420-690)

  buy(qty: number): ActionResult {
    this.expect('commercio');
    if (!isQuantity(qty)) return { ok: false, reason: 'quantità non valida' };
    const r = buyGrain(this.player, this.state.scalars, qty);
    if (r.ok) {
      this.incassaFavore('buy', qty);
      this.log(`compra ${qty} grano`);
      this.record({ t: 'buy', qty, price: this.state.scalars.prezzo });
    }
    return r;
  }

  sell(qty: number): ActionResult {
    this.expect('commercio');
    if (!isQuantity(qty)) return { ok: false, reason: 'quantità non valida' };
    const sc = this.state.scalars, p = this.player;
    if (pesteCitta(p, this.state.q)) return { ok: false, reason: 'c\'è la peste, e le porte della città sono chiuse' };
    const price = sc.prezzoVendita ?? sc.prezzo;
    const r = sellGrain(p, sc, qty);
    if (r.ok) {
      this.incassaFavore('sell', qty);
      // commercio del grano: le scorte vendute in carestia (e a metà ritmo nelle annate medie care) attirano famiglie dai feudi vicini
      let coloni = 0;
      const media = sc.annata === 'media' && (sc.prezzoBase ?? sc.prezzo) >= SETTLER_MEDIA_PRICE;
      if (p.granai !== undefined && (sc.annata === 'carestia' || media) && sc.scorta !== undefined) {
        const stock = Math.min(qty, sc.scorta);
        sc.scorta -= stock;
        coloni = settlersFor(p, media ? INT(stock / 2) : stock, sc.coloni ?? 0, !!this.state.options.crescitaCerta);
        p.servi += coloni;
        sc.coloni = (sc.coloni ?? 0) + coloni;
      }
      if (sc.venduto !== undefined) sc.venduto += qty;
      this.log(`vende ${qty} grano${coloni ? `: arrivano ${coloni} coloni` : ''}`);
      this.record({ t: 'sell', qty, price, ...(coloni ? { coloni } : {}) });
    }
    return r;
  }

  /** Mette da parte il grano per il popolo: il mercato resta aperto, e finché non si chiude l'anno si può cambiare idea. */
  assegnaPane(qty: number): ActionResult {
    this.expect('commercio');
    if (!isQuantity(qty)) return { ok: false, reason: 'quantità non valida' };
    const p = this.player, sc = this.state.scalars, disponibile = p.grano + (sc.pane ?? 0);
    if (qty > disponibile) return { ok: false, reason: 'non c\'è tanto grano nel granaio' };
    p.grano = disponibile - qty;
    sc.pane = qty;
    return { ok: true };
  }

  /** "Chiudi anno": conferma le scelte della Delibera. Il popolo riceve il grano messo da parte, e il mercato si chiude. */
  chiudiDelibera(): ActionResult {
    return this.feed(this.state.scalars.pane ?? 0);
  }

  feed(qty: number): ActionResult {
    this.expect('commercio');
    if (!isQuantity(qty)) return { ok: false, reason: 'quantità non valida' };
    // il grano messo da parte torna nel mucchio, e si distribuisce quello deciso adesso
    if (this.state.scalars.pane !== undefined) {
      if (qty > this.player.grano + this.state.scalars.pane) return { ok: false, reason: 'non c\'è tanto grano nel granaio' };
      this.player.grano += this.state.scalars.pane;
      delete this.state.scalars.pane;
    }
    // da messere il consigliere tratta col contado il grano che non va al popolo
    if (this.player.contado && qty <= this.player.grano) this.consigliaContado(qty);
    const serviBefore = this.player.servi, domanda = this.state.scalars.domanda;
    // il popolo sazio: oltre una volta e mezza la domanda il grano conta sempre meno
    const utile = this.state.options.sazieta ? granoUtile(qty, domanda) : qty;
    const r = feedServants(this.player, this.state.scalars, qty, this.rng, !!this.state.options.crescitaCerta, utile);
    this.sync();
    if (r.ok) {
      const p = this.player, sc = this.state.scalars;
      if (p.abitudine !== undefined) {
        sc.nutrito = (sc.nutrito ?? 0) + qty;
        p.abitudine = nextAbitudine(p, utile, domanda, serviBefore);
        const maxDeaths = INT(serviBefore * FAMINE_MAX_DEATHS);
        if (sc.natiMorti < -maxDeaths) {
          p.servi = serviBefore - maxDeaths;
          sc.natiMorti = r.natiMorti = -maxDeaths;
        }
      }
      // la scalare s alimenta la macina (riga 990): un'espansione può limitarne la parte che conta
      this.closeBorghi();
      if (p.semina?.q === this.state.q) this.record({ t: 'semina', tipo: p.semina.tipo, seme: p.semina.seme });
      // il grano dato ai borghi paga la macina per la quota BORGHI.macina (0: si macina ai mulini dei borghi)
      this.state.scalars.s = this.macinaBase(utile + INT((this.state.scalars.borghi ?? []).reduce((a, r) => a + r.dato, 0) * BORGHI.macina));
      if (utile < qty) this.state.scalars.sprecato = qty - utile;
      else delete this.state.scalars.sprecato;
      this.log(`distribuisce ${qty} grano: ${r.natiMorti! >= 0 ? 'nati' : 'morti'} ${Math.abs(r.natiMorti!)} servi`);
      this.record({ t: 'feed', qty, demand: this.state.scalars.domanda, delta: r.natiMorti! });
      this.state.phase = { kind: 'esitoNutrimento' };
    }
    return r;
  }

  // ---------- evento (righe 780-799)

  /** Dopo l'esito del nutrimento: estrae l'evento dell'anno. */
  continueAfterFeeding(): void {
    this.expect('esitoNutrimento');
    // chiuso il mercato del grano, gli affari fra signori dell'espansione vengono prima dell'imprevisto
    if (this.rules?.signori) {
      this.state.phase = { kind: 'signori' };
      return;
    }
    this.drawYearEvent();
  }

  /** Fine degli affari fra signori: si estrae l'imprevisto dell'anno. */
  continueAfterSignori(): void {
    this.expect('signori');
    this.drawYearEvent();
  }

  /** Estrae l'evento dell'anno (dopo il nutrimento, ed eventualmente gli affari fra signori). */
  private drawYearEvent(): void {
    // la peste in città è l'imprevisto dell'anno: nessun esercito si avvicina (chi è stato chiamato verrà dopo)
    if (pesteCitta(this.player, this.state.q)) {
      const ev = EVENTS.find(e => e.id === PESTE)!;
      return this.eventoFisso({ ...ev, effect: { kind: 'serviPercent', percent: mortiPeste(this.player) } });
    }
    if (this.visitaOndata()) return;
    if (this.ritornoGabbati()) return;
    if (this.visitaChiamata()) return;
    if (this.visitaRegno()) return;
    const colpo = colpoAtteso(this.state, this.state.current, 'evento');
    if (colpo) return this.apriColpo(colpo);
    if (this.cignoNero()) return;
    this.estraiEvento();
  }

  /** L'estrazione dell'imprevisto; `tentativo`: quante carte sono già state scartate (gli Ungari senza grano). */
  private estraiEvento(tentativo = 0): void {
    const p = this.player;
    // un'impresa temeraria arriva solo a chi non ne ha già una in serbo o in corso; con un'espansione ci sono solo le sue, e le decime dell'abate per chi ha un covo di briganti
    const libero = !!this.state.options.imprese && !p.impresa, impresa = libero && !this.rules;
    const riot = p.umore === undefined ? 0 : Math.round(riotSlots(umoreOf(p)) * (ha(p, 'peppone') ? PERSONAGGI.peppone.rivolte : 1)), fuga = fugaSlots(p), attack = p.patti ? (conOndate(this.state.options) ? 0 : attackSlots(p)) : -1;
    // ricorrenza: un imprevisto non militare non torna dallo stesso signore prima di RICORRENZA_ANNI anni
    const q = this.state.q, ricorrenza = !!this.state.options.ricorrenza;
    // finché il suo fellone è in giro, la disgrazia non capita per caso (la rivolta sì: è figlia delle gabelle)
    const daFellone = (e: RandomEvent) => (e.id === ALLUVIONE && disgraziaSua(this.state, 'chiusa')) || (e.id === CIAMBELLANO && disgraziaSua(this.state, 'sgraffigna'));
    const pausa = (e: RandomEvent) => daFellone(e) || (ricorrenza && haRicorrenza(e) && inPausa(p, eventKey(e.id), q));
    let ev = this.state.options.mazzo
      ? drawEvent(this.rng, { q, riot, fuga, attack, impresa, briganti: pesoCovi(p), decime: libero ? pesoDecime(p) : 0, senzaPeste: !!this.state.scalars.borghi, extra: this.rules?.deck?.(this), ...(ricorrenza || this.state.felloni ? { inPausa: pausa } : {}) })
      : rollEvent(this.rng, this.state.options, riot, attack, impresa, fuga);
    this.sync();
    // senza mazzo la casella resta vuota (il numero di RND non cambia)
    // inizio mite: nei primi anni niente imprevisti solo avversi
    if (ev && (pausa(ev) || (ev.id === PESTE && this.state.scalars.borghi) || (sorteMite(this.state.options, q) && imprevistoAvverso(ev)))) ev = null;
    if (!ev || this.scongiura(ev)) return this.enterRendite();
    if (ricorrenza && haRicorrenza(ev)) segnaRicorrenza(p, eventKey(ev.id), q);
    if (ev.effect.kind === 'impresa') {
      p.impresa = { id: impresaOfEvent(ev.id)!, dal: this.state.q };
      const outcome = { scudi: 0, servi: 0 };
      this.log(`evento: ${ev.title}`);
      this.record({ t: 'event', id: ev.id, scudi: 0, servi: 0 });
      const covo = p.impresa.id === 'decime' ? covoDeiBriganti(p, q) : undefined;
      this.state.phase = { kind: 'evento', eventId: ev.id, awaitingChoice: false, outcome, ...(covo ? { covo } : {}) };
      return;
    }
    if (ev.effect.kind === 'carta') {
      // carta di un'espansione: va in mano, la cronaca la racconta l'espansione
      const da = this.rules?.onCard?.(this, ev.id);
      this.log(`evento: ${ev.title}`);
      this.state.phase = { kind: 'evento', eventId: ev.id, awaitingChoice: false, outcome: { scudi: 0, servi: 0 }, ...(da ? { da } : {}) };
      return;
    }
    if (ev === ATTACK) {
      const f = pickFaction(p, this.rng.next());
      this.sync();
      if (!f) return this.enterRendite();
      // gli Ungari vengono per il grano: in un feudo che ne ha meno di UNGARI_GRANO_MIN misure non passano, e si sorteggia un'altra carta
      if (f === 'ungari' && p.grano < UNGARI_GRANO_MIN) return tentativo < UNGARI_TENTATIVI ? this.estraiEvento(tentativo + 1) : this.enterRendite();
      // l'orda cresce con gli anni
      const nemici = hordeSize(f, this.state.q, this.rng.next());
      this.sync();
      this.state.phase = { kind: 'evento', eventId: FACTION_EVENT[f], awaitingChoice: true, faction: f, nemici };
      return;
    }
    if (ev.effect.kind === 'scelta') {
      const covo = ev.id === BRIGANTI ? covoDeiBriganti(p, q) : undefined;
      this.state.phase = { kind: 'evento', eventId: ev.id, awaitingChoice: true, ...(covo ? { covo } : {}) };
    } else if (ev.id === CIAMBELLANO && this.state.options.citta) {
      // con la città il ciambellano fugge per le vie: chi gioca lo insegue, un bot lo prende una volta su tre (senza consumare RND)
      if (!p.bot) this.state.phase = { kind: 'evento', eventId: ev.id, awaitingChoice: true, caccia: true };
      else this.inseguiCiambellano(((this.state.q * 7 + this.state.current * 13) % CIAMBELLANO_BOT) === 0, true);
    } else if (abilitaDi(ev.id) && this.state.options.citta) {
      // la rivolta e l'alluvione con la città: chi gioca prende i bersagli con un clic; un bot tutti una volta su tre, o nessuno
      const k = abilitaDi(ev.id)!;
      if (!p.bot) this.state.phase = { kind: 'evento', eventId: ev.id, awaitingChoice: true, abilita: k };
      else this.abilitaRidotta(ev, k, ((this.state.q * 7 + this.state.current * 13 + 2) % ABILITA_BOT) === 0 ? Infinity : 0);
    } else this.eventoFisso(ev);
  }

  /**
   * Un imprevisto di abilità nella città (la rivolta, l'alluvione), finito il tempo o presi tutti i bersagli: ognuno preso
   * riduce il danno (ne resta almeno ABILITA_MIN); con nessuno, l'imprevisto di sempre.
   */
  esitoAbilita(riusciti: number): void {
    const ph = this.state.phase;
    if (ph.kind !== 'evento' || !ph.abilita || !ph.awaitingChoice) throw new Error('nessun imprevisto da affrontare nella città');
    if (ph.fellone) {
      const n = Math.max(0, Math.min(ABILITA[ph.abilita].n, Math.floor(riusciti)));
      return this.chiudiColpo(ph.fellone, dannoAbilita(ph.abilita, n), { riusciti: n });
    }
    this.abilitaRidotta(EVENTS.find(e => e.id === ph.eventId)!, ph.abilita, riusciti);
  }

  private abilitaRidotta(ev: RandomEvent, k: Abilita, riusciti: number): void {
    const n = Math.max(0, Math.min(ABILITA[k].n, Math.floor(riusciti)));
    this.eventoFisso(ev, dannoAbilita(k, n));
    const out = this.state.phase.kind === 'evento' ? this.state.phase.outcome : undefined;
    if (out) out.riusciti = n;
  }

  /**
   * Il ciambellano infedele con la città: preso in tempo, il tesoro torna tutto; fuggito, l'imprevisto fa il suo corso.
   * `bot`: lo chiama l'estrazione per un bot, senza la fase d'attesa.
   */
  inseguiCiambellano(preso: boolean, bot = false): void {
    const ph = this.state.phase, ev = EVENTS.find(e => e.id === CIAMBELLANO)!;
    if (!bot && (ph.kind !== 'evento' || !ph.caccia || !ph.awaitingChoice)) throw new Error('nessun ciambellano in fuga');
    if (!bot && ph.kind === 'evento' && ph.fellone) return this.chiudiColpo(ph.fellone, preso ? 0 : 1, { preso });
    if (!preso) {
      this.eventoFisso(ev);
      const out = this.state.phase.kind === 'evento' ? this.state.phase.outcome : undefined;
      if (out) out.preso = false;
      return;
    }
    const outcome = { scudi: 0, servi: 0, preso: true };
    this.log(`evento: ${ev.title} (preso)`);
    this.record({ t: 'event', id: ev.id, scudi: 0, servi: 0 });
    this.state.phase = { kind: 'evento', eventId: ev.id, awaitingChoice: false, outcome };
  }

  /** Un imprevisto senza scelta: l'effetto è immediato. */
  private eventoFisso(ev: RandomEvent, fattore = 1): void {
    // le regole letterali del listato tengono il prezzo di allora della cloaca
    const letterale = ev.id === CLOACA && !this.state.options.mazzo;
    const outcome = applyFixedEvent(this.player, letterale ? { ...ev, effect: { kind: 'scudi', amount: -CLOACA_LISTATO } } : ev, fattore);
    const dono = ev.id === DONI ? this.donoDi() : undefined;
    if (dono) outcome.dono = dono;
    if (ev.id === PESTE && haLazzaretto(this.player)) outcome.lazzaretto = true;
    if (ev.id === RIOT_EVENT) this.pericolo(this.state.current, 'rivolta', RISCHIO_RIVOLTA);
    this.rules?.onEvent?.(this, ev.id, outcome);
    this.tame(outcome);
    this.log(`evento: ${ev.title}`);
    this.record({ t: 'event', id: ev.id, scudi: outcome.scudi, servi: outcome.servi, ...(outcome.grano ? { grano: outcome.grano } : {}), ...(outcome.mercati ? { mercati: outcome.mercati } : {}), ...(outcome.opifici ? { opifici: outcome.opifici } : {}), ...(dono ? { dono } : {}) });
    this.state.phase = { kind: 'evento', eventId: ev.id, awaitingChoice: false, outcome };
  }

  /**
   * Chi porta i doni (imprevisto 2). Nel gioco base il principe saraceno (nessuna fazione). Con Spade e Castelli, le
   * vocazioni o la Dinastia la fazione amica, se c'è; con Le vie dei mercanti, e per chi non ha amiche, una a sorte.
   */
  private donoDi(): FactionId | undefined {
    const s = this.state;
    if (!s.expansion && !s.options.dinastia) return undefined;
    return donatore(this.player, s.q * 7 + s.current * 13 + 4, s.expansion !== 'vie-mercanti');
  }

  /**
   * I Saraceni gabbati con un riscatto di sacchi quasi vuoti tornano di sicuro, al posto dell'imprevisto: nell'anno deciso
   * (Player.gabbati), o nel primo senza la peste in città. Se intanto sono già venuti da sé, il conto è chiuso (chooseFaction).
   */
  private ritornoGabbati(): boolean {
    const p = this.player;
    if (!p.patti || p.gabbati === undefined || p.gabbati > this.state.q) return false;
    const nemici = hordeSize('saraceni', this.state.q, this.rng.next());
    this.sync();
    this.log('i Saraceni gabbati sono tornati');
    this.state.phase = { kind: 'evento', eventId: FACTION_EVENT.saraceni, awaitingChoice: true, faction: 'saraceni', nemici, ritorno: true };
    return true;
  }

  /**
   * La carta del regno "respingi le orde": la fazione viene ogni anno al posto dell'imprevisto, dall'anno dopo la pesca e
   * finché non la si è vinta (non nell'anno di attesa dopo una sconfitta); dopo la prima vittoria torna più forte.
   */
  private visitaRegno(): boolean {
    const st = this.state, c = this.player.regno?.carta;
    if (!st.options.regno || c?.id !== 'orde' || !c.fazione || c.q >= st.q || !contaOra(c, st.q) || !this.player.patti) return false;
    const f = c.fazione, nemici = Math.round(hordeSize(f, st.q, this.rng.next()) * ((c.vinte ?? 0) > 0 ? REGNO.orde.piuForte : 1));
    this.sync();
    this.log(`la carta del regno: vengono i ${f}`);
    st.phase = { kind: 'evento', eventId: FACTION_EVENT[f], awaitingChoice: true, faction: f, nemici, regno: true };
    return true;
  }

  /**
   * L'ondata della partita Regno (src/domain/ondate.ts): nel suo anno la fazione bussa al signore al posto dell'imprevisto,
   * se non è risparmiato; l'alleata che le va incontro ne ferma una parte per strada. Con la peste in città arriva l'anno dopo.
   */
  private visitaOndata(): boolean {
    const st = this.state, p = this.player, o = ondataDi(p, st.ondate, st.q);
    if (!o || !p.patti || !conOndate(st.options)) return false;
    p.ondateSubite = [...(p.ondateSubite ?? []), o.q];
    if (risparmiato(p, o.f) || (o.f === 'ungari' && p.grano < UNGARI_GRANO_MIN)) {
      this.log(`ondata: i ${o.f} risparmiano il feudo`);
      return false;
    }
    const intera = Math.round(hordeSize(o.f, st.q, o.r) * ONDATE.forza * (o.mult ?? 1)), da = chiIntercetta(p, o.f, g => !!this.rules?.fazioneInGuerra?.(this, g, st.q));
    const tolti = da ? Math.round(intera * ONDATE.intercetta) : 0, nemici = intera - tolti;
    this.log(`ondata: scendono i ${o.f}${da ? `, i ${da} ne fermano ${tolti} per strada` : ''}`);
    st.phase = { kind: 'evento', eventId: FACTION_EVENT[o.f], awaitingChoice: true, faction: o.f, nemici, ondata: { q: o.q, ...(da ? { intercettata: da, tolti } : {}) } };
    return true;
  }

  /** Condotte: la fazione chiamata da un signore che ne ha il favore arriva al posto dell'imprevisto. */
  private visitaChiamata(): boolean {
    const v = this.rules?.visitaChiamata?.(this);
    if (!v) return false;
    const nemici = Math.round(hordeSize(v.faction, this.state.q, this.rng.next()) * v.mult);
    this.sync();
    this.log(`visita chiamata: ${v.faction}, da ${this.state.players[v.da]?.name}`);
    this.state.phase = { kind: 'evento', eventId: FACTION_EVENT[v.faction], awaitingChoice: true, faction: v.faction, nemici, chiamata: { da: v.da, giogo: v.giogo } };
    return true;
  }

  /**
   * Cigno nero (solo con le fazioni): un principe, a un passo dal trono, una volta nella partita può
   * vedersi arrivare il grande esercito di una fazione che teme la sua ascesa (fazioni.ts).
   */
  private cignoNero(): boolean {
    const p = this.player;
    if (!p.patti || p.cignoNero !== undefined || rankOf(p) < CIGNO_RANK) return false;
    const come = this.rng.next() < CIGNO_CHANCE;
    this.sync();
    if (!come) return false;
    // con un'espansione di guerra, metà delle volte è la leva dei Franchi (se non sono parenti)
    const leva = !!this.rules?.leva && this.rng.next() < LEVA_QUOTA && !hasPact(p, 'parentela', 'franchi') && !hasPact(p, 'matrimonio', 'franchi');
    const f = leva ? 'franchi' : pickFaction(p, this.rng.next());
    this.sync();
    if (!f) return false;
    // nemmeno il grande esercito degli Ungari viene per un feudo senza grano
    if (f === 'ungari' && p.grano < UNGARI_GRANO_MIN) return false;
    p.cignoNero = this.state.q;
    const nemici = Math.round(hordeSize(f, this.state.q, this.rng.next()) * (this.rules?.cignoNero ?? CIGNO_MULT));
    this.sync();
    this.log(leva ? 'cigno nero: la leva dei Franchi' : `cigno nero: il grande esercito dei ${f}`);
    this.state.phase = { kind: 'evento', eventId: FACTION_EVENT[f], awaitingChoice: true, faction: f, nemici, cigno: true, ...(leva ? { leva: true } : {}) };
    return true;
  }

  /** Le ere: cerchie di mura del signore i che contano per l'opera (undefined: partita senza mura). */
  cerchieOpera(i = this.state.current): number | undefined {
    return this.rules?.cerchieOpera?.(this, i);
  }

  /** Forze del signore di turno contro un'orda: servi, soldati e mura. */
  factionDefense(): Defense {
    const x = this.rules?.factionDefense?.(this) ?? { soldati: 0, mura: 1 };
    const d = defenseFrom(this.player, x.soldati, x.mura);
    // Orlando Spaccamontagne: contro le orde vale di più tutta la difesa (nel gioco base non ci sono soldati)
    return ha(this.player, 'orlando') ? { ...d, total: INT(d.total * (1 + PERSONAGGI.orlando.difesa)) } : d;
  }

  /** Probabilità di vincere contro l'orda in attesa. */
  factionWinChance(): number {
    const ph = this.state.phase;
    if (ph.kind !== 'evento' || !ph.faction) return 0;
    return winChance(this.factionDefense().total, ph.nemici ?? hordeSize(ph.faction, this.state.q, 0.5));
  }

  /** Scelte disponibili davanti alla fazione che attacca. */
  factionOptions(): { id: FactionOption; ok: boolean }[] {
    const ph = this.state.phase;
    if (ph.kind !== 'evento' || !ph.faction) return [];
    // la leva: si danno gli uomini solo se fra fortino e servi ce ne sono abbastanza, altrimenti è guerra
    if (ph.leva) return LEVA_OPTIONS.map(id => ({ id, ok: id !== 'concedere' || this.levaSoldati() + Math.max(0, this.player.servi) >= LEVA_SOLDATI }));
    if (ph.cigno || ph.chiamata) return CIGNO_OPTIONS.map(id => ({ id, ok: true }));
    // il riscatto di sacchi quasi vuoti è stato scoperto: è guerra
    if (ph.scoperti) return [{ id: 'difendere', ok: true }];
    return FACTION_OPTIONS[ph.faction].map(id => ({ id, ok: optionAvailable(this.player, id) }));
  }

  /** Leva dei Franchi: soldati nel fortino del signore di turno (0 senza un'espansione di guerra). */
  levaSoldati(): number {
    return Math.max(0, this.rules?.leva?.soldati(this) ?? 0);
  }

  /** Risponde all'attacco di una fazione. `combattuta`: la battaglia giocata sul campo (battaglie animate), al posto del dado. */
  chooseFaction(option: FactionOption, combattuta?: Combattuta): ActionResult {
    const ph = this.state.phase;
    if (ph.kind !== 'evento' || !ph.awaitingChoice || !ph.faction) throw new Error('nessuna fazione in attesa');
    const opt = this.factionOptions().find(o => o.id === option);
    if (!opt) return { ok: false, reason: 'scelta non prevista per questa fazione' };
    if (!opt.ok) return { ok: false, reason: 'scelta non possibile ora' };
    // il riscatto con troppo poco grano: se aprono i sacchi attaccano, e la scelta torna al signore con la sola difesa
    if (option === 'riscatto' && riscattoMagro(this.player) && gabboScoperto(this.player, this.state.q)) {
      this.log(`fazione ${ph.faction}: riscatto scoperto, attaccano`);
      this.state.phase = { ...ph, scoperti: true };
      return { ok: true };
    }
    const difesa = this.factionDefense().total, nemici = ph.nemici ?? hordeSize(ph.faction, this.state.q, 0.5);
    // la resa pesa scudi e grano al prezzo dell'anno
    if (combattuta?.resa) combattuta = { ...combattuta, prezzo: this.state.scalars.prezzoBase ?? this.state.scalars.prezzo };
    // tornati: il vecchio conto è chiuso (un nuovo inganno ne apre un altro)
    if (ph.faction === 'saraceni') delete this.player.gabbati;
    const outcome = resolveFaction(this.player, ph.faction, option, this.rng, this.state.q, winChance(difesa, nemici), !!ph.cigno, !!ph.chiamata, combattuta);
    if (outcome.win !== undefined && this.levaSoldati() > 0) this.rules?.combatteSoldati?.(this, Math.min(this.levaSoldati(), combattuta?.soldati ?? 0), outcome.win);
    if (combattuta?.soldati && outcome.win !== undefined) this.rules?.perdeSoldati?.(this, Math.min(this.levaSoldati(), combattuta.soldati));
    if (ph.chiamata) outcome.chiamata = { ...ph.chiamata, nome: this.state.players[ph.chiamata.da]?.name ?? '' };
    if (ph.scoperti) outcome.gabbo = 'scoperto';
    if (option === 'concedere') {
      // partono i soldati del fortino; quelli che mancano si arruolano a forza fra i servi, e il popolo s'infuria
      const dalFortino = Math.min(this.levaSoldati(), LEVA_SOLDATI), servi = LEVA_SOLDATI - dalFortino;
      this.rules?.leva?.parti(this, dalFortino, LEVA_SOLDATI);
      if (servi > 0) {
        this.player.servi -= servi;
        outcome.servi -= servi;
        if (this.player.umore !== undefined) this.player.umore = Math.min(this.player.umore, LEVA_UMORE);
      }
      outcome.leva = LEVA_SOLDATI;
    }
    // la fama d'armi (vista moderna, src/domain/fama.ts): la battaglia, o la fazione pagata, o il sacco lasciato fare
    if (this.state.options.contado) {
      const nome = ph.faction.charAt(0).toUpperCase() + ph.faction.slice(1), q = this.state.q;
      if (outcome.win !== undefined) cambiaFama(this.player, outcome.win ? 'vinta' : 'persa', q, nome);
      else if (SCELTE_PAGATE.includes(option)) pagaFazione(this.player, q, nome);
      else if (option === 'saccheggio') cambiaFama(this.player, 'saccoSubito', q, nome);
    }
    // la carta del regno: una vittoria sul campo contro la fazione della carta conta, una sconfitta costa la penale
    const carta = this.player.regno?.carta;
    if (this.state.options.regno && carta?.id === 'orde' && carta.fazione === ph.faction && outcome.win !== undefined && contaOra(carta, this.state.q)) {
      if (outcome.win) carta.vinte = (carta.vinte ?? 0) + 1;
      else this.fallisceRegno();
    }
    if (outcome.win !== undefined) {
      Object.assign(outcome, combattuta?.uomini ?? { nemici, difesa });
      this.pericolo(this.state.current, 'battaglia', outcome.win ? RISCHIO_BATTAGLIA.vinta : RISCHIO_BATTAGLIA.persa);
    }
    this.sync();
    this.rules?.onEvent?.(this, ph.eventId, outcome);
    // dote e corruzione sono spese scelte, con i loro vantaggi: restano intere
    // e così la resa: si limita solo il saccheggio, non le condizioni accettate
    if (option !== 'matrimonio' && option !== 'corrompere' && !ph.cigno) this.tame(outcome, outcome.resa?.scudi ?? 0);
    this.log(`fazione ${ph.faction}: ${option}${outcome.win === undefined ? '' : outcome.win ? ' (vittoria)' : ' (sconfitta)'}`);
    const { faction, win, mercati, opifici, palazzo, grano } = outcome;
    this.record({
      t: 'event', id: ph.eventId, scudi: outcome.scudi, servi: outcome.servi, faction, option,
      ...(win === undefined ? {} : { win, nemici: outcome.nemici, difesa: outcome.difesa }), ...(grano ? { grano } : {}), ...(mercati ? { mercati } : {}), ...(opifici ? { opifici } : {}), ...(palazzo ? { palazzo } : {}), ...(ph.cigno ? { cigno: true } : {}), ...(ph.leva ? { leva: outcome.leva ?? 0 } : {}),
      ...(ph.chiamata ? { chiamata: ph.chiamata.da, giogo: ph.chiamata.giogo } : {}),
      ...(outcome.resa ? { resa: outcome.resa } : {}),
      ...(outcome.gabbo ? { gabbo: outcome.gabbo } : {}),
    });
    this.state.phase = { ...ph, awaitingChoice: false, outcome };
    return { ok: true };
  }

  /** Pugna o riscatto; `campo`: la pugna combattuta sul campo (battaglie animate, i briganti) al posto dei dadi. */
  chooseEvent(choice: 'pugna' | 'riscatto', campo?: PugnaCombattuta): void {
    const ph = this.state.phase;
    if (ph.kind !== 'evento' || !ph.awaitingChoice || ph.faction || ph.caccia || ph.abilita) throw new Error('nessuna scelta in sospeso');
    const outcome = resolveChoice(this.player, choice, this.rng, this.state.options, choice === 'pugna' ? campo : undefined);
    this.sync();
    // sul campo combattono anche i soldati del fortino (coi dadi solo i servi)
    if (choice === 'pugna' && campo && this.levaSoldati() > 0) this.rules?.combatteSoldati?.(this, Math.min(this.levaSoldati(), Math.round(campo.soldati ?? 0)), campo.win);
    if (choice === 'pugna' && campo?.soldati) this.rules?.perdeSoldati?.(this, Math.min(this.levaSoldati(), Math.round(campo.soldati)));
    if (choice === 'pugna') this.pericolo(this.state.current, 'battaglia', outcome.scudi >= 0 ? RISCHIO_BATTAGLIA.vinta : RISCHIO_BATTAGLIA.persa);
    this.rules?.onEvent?.(this, ph.eventId, outcome);
    this.tame(outcome);
    this.log(`evento: ${EVENTS.find(e => e.id === ph.eventId)!.title} (${choice})`);
    this.record({ t: 'event', id: ph.eventId, scudi: outcome.scudi, servi: outcome.servi, choice, ...(ph.covo ? { covo: ph.covo } : {}) });
    this.state.phase = { ...ph, awaitingChoice: false, outcome };
  }

  continueAfterEvent(): void {
    const ph = this.state.phase;
    if (ph.kind !== 'evento' || ph.awaitingChoice) throw new Error('evento non concluso');
    this.enterRendite();
  }

  // ---------- rendite (righe 860-1180)

  /** Riga 860: ogni ridisegno della schermata riesegue il deperimento (riga 865). */
  private enterRendite(): void {
    const p = this.player;
    if (p.fiducia !== undefined) {
      // riforma: le gabelle non fanno marcire il grano; solo i granai di un tesoro in debito, una volta l'anno
      if (!this.state.spoiledThisYear && p.scudi < 0 && p.grano > 0) {
        const lost = INT(p.grano * this.rng.next() * DEBT_SPOIL_MAX);
        p.grano -= lost;
        if (lost > 0) this.record({ t: 'spoil', qty: lost });
        this.sync();
      }
      this.state.spoiledThisYear = true;
    } else if (!(this.state.options.spoilOncePerYear && this.state.spoiledThisYear)) {
      spoilGrain(p, this.rng);
      this.state.spoiledThisYear = true;
      this.sync();
    }
    this.state.scalars.rendita = this.state.options.rendita ? RENDITA.moltiplicatore : undefined;
    // il bevere vero: nella vista moderna, con la riforma delle gabelle (bevereVero in economy.ts)
    if (this.bevereVero) this.state.scalars.bevereVero = true;
    else delete this.state.scalars.bevereVero;
    delete this.state.scalars.rivoltaBevere;
    this.state.phase = { kind: 'rendite', preview: computeRendite(p, this.state.scalars) };
  }

  setRate(kind: RateKind, value: number): ActionResult {
    this.expect('rendite');
    const r = setRate(this.player, kind, value);
    if (r.ok) this.enterRendite();
    return r;
  }

  /** "bastante": incassa e mostra il reame. */
  collect(): void {
    const ph = this.state.phase;
    if (ph.kind !== 'rendite') throw new Error('non in fase rendite');
    const tribute = this.state.options.vassalTributeCredited ? this.player.vassalli : 0;
    collectRendite(this.player, ph.preview, this.state.options);
    delete this.player.vassalliBorghi;
    this.record({ t: 'income', amount: ph.preview.totale, tribute });
    // Dinastia: il consiglio di reggenza di un erede bambino trattiene parte della rendita
    const din = this.state.dinastia;
    if (din && inReggenza(din, this.state.current, this.state.q) && ph.preview.totale > 0) {
      const amount = INT(ph.preview.totale * REGGENZA_QUOTA);
      this.player.scudi -= amount;
    }
    this.rules?.onIncome?.(this, ph.preview.totale);
    this.log(`incassa ${ph.preview.totale} scudi di rendita`);
    // protettorato bizantino: una parte della rendita va al governatore imperiale
    if (hasPact(this.player, 'protettorato') && ph.preview.totale > 0) {
      const amount = INT(ph.preview.totale * PROTETTORATO_TRIBUTE);
      this.player.scudi -= amount;
      this.record({ t: 'pactTribute', faction: 'bizantini', amount });
    }
    // accordi saraceni con le clausole nascoste: una parte della rendita ai mercanti saraceni
    if (hasPact(this.player, 'clausole') && ph.preview.totale > 0) {
      const amount = INT(ph.preview.totale * CLAUSOLE_QUOTA);
      this.player.scudi -= amount;
      this.record({ t: 'pactTribute', faction: 'saraceni', amount, clausole: true });
    }
    // cigno nero: sotto il giogo, metà della rendita va alla fazione
    const giogo = (this.player.patti ?? []).find(x => x.kind === 'giogo');
    if (giogo && ph.preview.totale > 0) {
      const amount = INT(ph.preview.totale * GIOGO_QUOTA);
      this.player.scudi -= amount;
      this.record({ t: 'pactTribute', faction: giogo.faction, amount, giogo: true });
    }
    this.fattiAtIncome(ph.preview.totale);
    this.iraDelBevere(ph.preview.bevere);
    this.moodAndTrust();
    this.state.phase = { kind: 'reame', returnTo: 'investimenti' };
  }

  /** Il bevere vero: nella vista moderna (opzione `contado`), con la riforma delle gabelle. */
  get bevereVero(): boolean {
    return !!this.state.options.contado && this.player.fiducia !== undefined;
  }

  /**
   * All'incasso, col bevere vero: il popolo può rivoltarsi subito, tanto più quanto più alto è il bevere e quanto più era già
   * irato (IRA_BEVERE). Si tira il dado solo se c'è rischio, così il bevere basso non cambia la sorte della partita.
   */
  private iraDelBevere(reso: number): void {
    const p = this.player;
    if (!this.bevereVero) return;
    const rischio = rischioBevere(p, p.rateBevere);
    p.iraBevere = Math.round(iraDopo(p, p.rateBevere) * 10) / 10;
    if (p.iraBevere <= 0) delete p.iraBevere;
    if (rischio <= 0 || this.rng.next() >= rischio) return;
    const x = rivoltaBevere(p, p.rateBevere, reso);
    // i soldati del fortino possono reprimerla (Spade e castelli): l'esito passa dalla regola della rivolta
    const esito: EventOutcome = { scudi: -x.scudi, servi: -x.servi, grano: -x.grano };
    this.rules?.onEvent?.(this, RIOT_EVENT, esito);
    const persi = { grano: -(esito.grano ?? 0), servi: -esito.servi, scudi: -esito.scudi };
    this.state.scalars.rivoltaBevere = { ...persi, ...(esito.repressa ? { repressa: esito.repressa } : {}) };
    this.log(`il popolo si rivolta contro il bevere: perde ${persi.scudi} scudi, ${persi.servi} servi, ${persi.grano} misure${esito.repressa ? ` (repressa al ${Math.round(esito.repressa.quota * 100)}%, caduti ${esito.repressa.caduti ?? 0} soldati)` : ''}`);
    this.record({ t: 'event', id: RIOT_EVENT, scudi: esito.scudi, servi: esito.servi, grano: esito.grano ?? 0 });
    this.sync();
  }

  /** Fatti del reame all'incasso: la decima del vescovo e le offerte dei pellegrini. */
  private fattiAtIncome(totale: number): void {
    const p = this.player;
    if (!p.effetti) return;
    if (hasEffetto(p, 'decima') && totale > 0) {
      const amount = Math.min(this.luckCap(), INT(totale * DECIMA));
      p.scudi -= amount;
      this.record({ t: 'fattoAnnuo', kind: 'decima', amount });
    }
    const pilgrims = Math.min(this.luckCap(), pilgrimIncome(p, this.state.q));
    if (pilgrims > 0) {
      p.scudi += pilgrims;
      this.record({ t: 'fattoAnnuo', kind: 'pellegrini', amount: pilgrims });
    }
  }

  /** Fine dell'anno con uno o più pretendenti al trono: vince il più ricco. */
  private crown(contenders: number[]): void {
    const st = this.state;
    const winner = contenders.reduce((a, b) => (wealthIndex(st.players[b]) > wealthIndex(st.players[a]) ? b : a));
    st.contenders = [];
    st.current = winner;
    const entry = [...(st.chronicle ?? [])].reverse().find(e => e.player === winner && e.fact.t === 'yearEnd');
    if (entry?.fact.t === 'yearEnd') entry.fact.won = true;
    this.log('sale al trono');
    st.phase = { kind: 'fine', winner };
  }

  /** Riforma: le gabelle dell'anno muovono umore e fiducia; i mercanti chiudono o aprono bottega. */
  private moodAndTrust(): void {
    const p = this.player;
    if (p.fiducia === undefined) return;
    // tolleranza dal grano dato e venduto quest'anno, poi una deriva casuale: i numeri restano nascosti
    const sc = this.state.scalars, domanda = sc.domandaAnno ?? sc.domanda;
    const drift = () => Math.round((this.rng.next() * 2 - 1) * MOOD_DRIFT);
    p.umore = nextUmore(p, tolleranzaServi(sc.nutrito ?? 0, domanda), drift());
    p.fiducia = nextFiducia(p, tolleranzaMercanti(sc.venduto ?? 0, domanda, p.vociMercanti), drift());
    delete p.vociMercanti;
    const liv = livelloOf(p.fiducia);
    if (p.mercato > 1 && this.rng.next() < LEAVE_CHANCE[liv] && !ha(p, 'baldassarre')) {
      p.mercato -= 1;
      this.log('i mercanti chiudono un mercato');
      this.record({ t: 'mercanti', delta: -1 });
    } else if (liv === 'ottimo' && roomFor(p, 'mercato') > 0 && this.rng.next() < MERCHANT_CHANCE) {
      p.mercato += 1;
      this.log('un mercante forestiero apre un mercato');
      this.record({ t: 'mercanti', delta: 1 });
    }
    this.sync();
  }

  // ---------- reame e investimenti (righe 1340-1840)

  continueFromRealm(): void {
    this.expect('reame');
    // è passato un anno: gli uomini mandati ai borghi tornano in città
    const p = this.player, tornati = tornanoUomini(p, this.state.q);
    if (tornati.length) this.state.scalars.uominiTornati = tornati;
    // e quelli dei borghi chiamati l'anno scorso tornano a casa, dopo il raccolto
    for (const u of partonoUomini(p, this.state.q)) if (u.n) this.log(`${u.n} uomini tornano a ${p.borghi?.[u.borgo]?.nome ?? 'casa'}`);
    for (const u of tornati) this.record({ t: 'uomini', nome: p.borghi?.[u.borgo]?.nome ?? '', n: u.n, ...(u.morti ? { morti: u.morti } : {}) });
    this.enterInvestments();
  }

  private enterInvestments(): void {
    this.player.scudi = INT(this.player.scudi); // riga 1640
    this.state.phase = { kind: 'investimenti' };
  }

  /** Investe una volta, o `times` volte di fila (tutte o nessuna: acquisto rapido delle terre). */
  invest(kind: InvestmentKind, times = 1): ActionResult & { servi?: number } {
    this.expect('investimenti');
    const check = canInvestTimes(this.player, kind, times);
    if (!check.ok) return check;
    let servi = 0;
    for (let i = 0; i < times; i++) {
      const extra = this.rules?.beforeInvest?.(this, kind);
      if (extra && !extra.ok) return extra;
      const r = invest(this.player, kind);
      if (!r.ok) return r;
      this.log(`investe in ${kind}`);
      // palazzo reale: la fama del palazzo che cresce attira servi nel feudo
      const come = kind === 'palazzo' && this.state.options.palazzoReale ? palazzoServi(this.rng.next(), !!this.state.options.crescitaCerta) : 0;
      this.player.servi += come;
      servi += come;
      this.record(come ? { t: 'build', kind, servi: come } : { t: 'build', kind });
    }
    this.enterInvestments();
    return servi ? { ok: true, servi } : { ok: true };
  }

  /** Le ere: costruisce l'opera dell'era e apre la seguente (nei dispendimenti). */
  buildOpera(): ActionResult {
    this.expect('investimenti');
    const r = costruisciOpera(this.player, this.cerchieOpera());
    if (!r.ok) return r;
    this.log(`costruisce l'opera: ${r.opera.nome}`);
    this.record({ t: 'opera', era: this.player.era! });
    this.enterInvestments();
    return { ok: true };
  }

  /** Con la peste nei borghi: costruisce il lazzaretto, prima che arrivi in città (nei dispendimenti). */
  buildLazzaretto(): ActionResult {
    this.expect('investimenti');
    const p = this.player, c = puoLazzaretto(p, this.state.q), scudi = costoLazzaretto(p);
    if (!c.ok) return c;
    p.scudi -= scudi;
    p.lazzaretto = p.peste!.dal;
    this.log(`costruisce il lazzaretto: ${scudi} scudi`);
    this.record({ t: 'lazzaretto', scudi });
    this.enterInvestments();
    return { ok: true };
  }

  /** Gli uomini che il borgo i chiede per un anno, e quanti se ne possono mandare adesso (null: non ne chiede). `no`: perché non si può. */
  uominiPerBorgo(i: number): { chiesti: number; resta: number; paga: number; max: number; no?: string } | null {
    // da messere li manda il consigliere del contado, a fine anno (uominiDelContado)
    if (this.player.contado) return null;
    const r = this.state.scalars.borghi?.[i], c = r ? chiedonoUomini(this.player, i, r, this.state.q) : null;
    if (!c) return null;
    const no = (this.rules?.arruolati?.(this) ?? 0) > 0 ? 'avete già arruolato soldati: chi voleva partire è al fortino' : disoccupati(this.player) <= 0 ? 'non avete servi senza lavoro' : undefined;
    return { ...c, max: no ? 0 : Math.min(c.resta, disoccupati(this.player)), ...(no && c.resta ? { no } : {}) };
  }

  /** Gli uomini che il borgo i manda in città per un anno, se mancano braccia (null: non ne manda, o non servono). */
  uominiDalBorgo(i: number): { max: number; resta: number; paga: number } | null {
    const r = this.state.scalars.borghi?.[i];
    if (!r || serviMancanti(this.player) === null) return null;
    return offronoUomini(this.player, i, r, this.state.q);
  }

  /** Chiama `n` uomini dal borgo i per un anno, quando mancano braccia (nei dispendimenti). */
  chiamaUomini(i: number, n: number): ActionResult & { scudi?: number } {
    this.expect('investimenti');
    const r = this.state.scalars.borghi?.[i];
    if (!r || !this.uominiDalBorgo(i)) return { ok: false, reason: 'il borgo non vi manda uomini' };
    const e = chiamaUomini(this.player, i, r, n, this.state.q);
    if (!e.ok) return e;
    this.log(`chiama ${n} uomini da ${this.player.borghi![i].nome}: ${e.scudi} scudi`);
    return e;
  }

  /** Gli altri signori in gioco, di cui si possono attirare i servi con la paga (src/domain/forestieri.ts). */
  rivaliServi(): Rivale[] {
    const st = this.state;
    return st.players.flatMap((x, i) => (i === st.current || x.caduto !== undefined ? [] : [{ i, nome: x.name, servi: x.servi }]));
  }

  /** Da dove vengono i servi reclutati alla paga data, e quanti (vuoto: nessuno, o non si può). */
  fontiServi(paga: number): FonteServi[] {
    if (!this.state.options.borghi) return [];
    return fontiServi(this.player, this.state.q, paga, this.rivaliServi());
  }

  /** Recluta `n` servi alla paga data, una volta l'anno (nei dispendimenti): restano per sempre. */
  reclutaServi(paga: number, n: number): ActionResult & { scudi?: number; presi?: FonteServi[] } {
    this.expect('investimenti');
    if (!this.state.options.borghi) return { ok: false, reason: 'non ci sono servi da reclutare' };
    const e = recluta(this.player, this.state.q, paga, n, this.rivaliServi());
    if (!e.ok) return e;
    this.log(`recluta ${n} servi a ${pagaServi(paga)} scudi: ${e.scudi} scudi`);
    this.record({ t: 'reclute', n, scudi: e.scudi ?? 0, da: (e.presi ?? []).map(x => ({ nome: x.nome, n: x.n })) });
    return e;
  }

  /** Manda `n` servi senza lavoro al borgo i per un anno (nei dispendimenti, prima di arruolare soldati). */
  mandaUomini(i: number, n: number): ActionResult & { scudi?: number } {
    this.expect('investimenti');
    const r = this.state.scalars.borghi?.[i], c = this.uominiPerBorgo(i);
    if (!r || !c) return { ok: false, reason: 'quest\'anno il borgo non chiede uomini' };
    if (c.no) return { ok: false, reason: c.no };
    const e = mandaUomini(this.player, i, r, n, this.state.q);
    if (!e.ok) return e;
    const nome = this.player.borghi![i].nome;
    this.log(`manda ${n} uomini a ${nome}: ${e.scudi} scudi`);
    this.record({ t: 'uomini', nome, n, scudi: e.scudi });
    return e;
  }

  /**
   * Da messere, a fine anno: il consigliere del contado manda ai borghi che cercano braccia i servi senza lavoro, se la paga
   * vale più di quel che rendono in città (lo stesso conto dei bot); chi ha arruolato soldati non ne ha da mandare.
   */
  private uominiDelContado(): void {
    const p = this.player, rr = this.state.scalars.borghi, q = this.state.q;
    if (!p.contado || !rr || (this.rules?.arruolati?.(this) ?? 0) > 0) return;
    const rende = p.servi > 0 ? Math.max(0, p.credito - p.vassalli) / p.servi : 0;
    const chi = rr.flatMap((r, i) => { const c = chiedonoUomini(p, i, r, q); return c && c.resta > 0 && c.paga > rende ? [{ i, r, c }] : []; });
    for (const { i, r, c } of chi.sort((a, b) => b.c.paga - a.c.paga)) {
      const n = Math.min(c.resta, disoccupati(p));
      if (n <= 0) break;
      const e = mandaUomini(p, i, r, n, q);
      if (!e.ok) continue;
      const nome = p.borghi![i].nome;
      this.log(`il consigliere manda ${n} uomini a ${nome}: ${e.scudi} scudi`);
      this.record({ t: 'uomini', nome, n, scudi: e.scudi });
      if (p.contadoAnno?.q === q) {
        p.contadoAnno.uomini = (p.contadoAnno.uomini ?? 0) + n;
        p.contadoAnno.scudiUomini = (p.contadoAnno.scudiUomini ?? 0) + (e.scudi ?? 0);
      }
    }
  }

  /** Saldo dei cittadini (opzione `migrazioni`): le voci per il signore di turno, del gioco base e dell'espansione. */
  vociMigrazione(): VoceMigrazione[] {
    const borghi = this.state.scalars.borghi ? voceBorghi(this.player, this.state.scalars.borghi) : null;
    return [...vociBase(this.player, this.state.scalars), ...(borghi ? [borghi] : []), ...(this.rules?.migrazione?.(this) ?? [])];
  }

  /** Servi che arriveranno (o partiranno) a fine anno; 0 senza l'opzione `migrazioni`. */
  saldoCittadini(): number {
    if (!this.state.options.migrazioni) return 0;
    const saldo = Math.max(saldoMigratorio(this.vociMigrazione()), -Math.max(0, this.player.servi));
    // con la peste in città le porte sono chiuse: nessuno arriva e nessuno parte
    return pesteCitta(this.player, this.state.q) ? 0 : saldo;
  }

  /** Opzione 5 "karta": rivede il reame e torna agli investimenti. */
  viewRealm(): void {
    this.expect('investimenti');
    this.state.phase = { kind: 'reame', returnTo: 'investimenti' };
  }

  /** Opzione 6 "proximus": fine anno del giocatore, poi il successivo (o l'arresto per bancarotta). */
  nextYear(): void {
    this.expect('investimenti');
    const st = this.state;
    const p = this.player;
    const titleBefore = p.title;
    this.uominiDelContado();
    if (st.options.granai) {
      const lost = storeGrain(p);
      if (lost.over + lost.rot > 0) this.record({ t: 'granaio', ...lost });
    }
    this.rules?.beforeYearEnd?.(this);
    // la città: manutenzione e servizi, prima degli usurai (se mancano gli scudi si va in debito)
    if (p.citta) {
      const spesa = spesaCitta(p);
      if (spesa.totale > 0) {
        p.scudi -= spesa.totale;
        this.record({ t: 'citta', manutenzione: spesa.manutenzione, servizi: spesa.servizi });
      }
    }
    // il consigliere di corte vuole il suo compenso
    const grado = consigliereDi(this);
    if (grado) {
      const cost = pagaConsigliere(this);
      this.record({ t: 'consigliere', grado, cost });
    }
    // il saldo dei cittadini: famiglie che arrivano o lasciano la città
    const saldo = this.saldoCittadini();
    if (saldo) {
      p.servi += saldo;
      this.log(`saldo dei cittadini: ${saldo > 0 ? '+' : ''}${saldo} servi`);
      this.record({ t: 'migrazioni', saldo, voci: this.vociMigrazione().filter(v => v.punti !== 0).map(v => v.voce) });
    }
    // Fra' Cerotto: qualche culla in più ogni anno
    if (ha(p, 'cerotto')) p.servi += INT(Math.max(0, p.servi) * PERSONAGGI.cerotto.nati);
    const kin =st.dinastia?.persone ? (a: number, b: number) => parenti(st.dinastia!, a, b) : undefined;
    delete p.vassalliBorghi;
    const end = endOfPlayerYear(st.players, st.current, st.scalars, this.rules?.usuryScale?.(this) ?? 1, !!st.options.pignoramenti, victoryRule(st.options), kin);
    const usuryA = this.versaUsura(end.usury);
    // Dinastia: il trono non chiude la partita; chi ne ha le condizioni, a trono vacante, è candidato all'elezione di fine anno
    const din = st.dinastia;
    if (din) {
      annotaRango(din, st.current, p);
      if (end.won) {
        end.won = false;
        end.tribute = calculateVassalTribute(st.players, st.current, kin);
        candidaAlTrono(din, st.current);
      }
    }
    // la carta del regno: alla soglia del trono si pesca; si sale al trono solo compiendola
    if (st.options.regno && !din) this.regnoFineAnno(end, kin);
    else if (din) this.impresaDinastia();
    // i borghi: il vassallaggio secondo il rango nuovo (si incassa con le rendite dell'anno prossimo, come quello dei signori), poi crescono o calano
    if (st.scalars.borghi) {
      const tributo = vassallaggioBorghi(p, st.q, rankOf(p), TRIBUTE_PER_RANK).reduce((a, x) => a + x.scudi, 0);
      if (tributo) {
        p.vassalli += tributo;
        p.vassalliBorghi = tributo;
        this.record({ t: 'borghi', tributo });
      }
      crescitaBorghi(p, st.scalars.borghi, st.q);
    }
    // la fama d'armi: l'imbelle, da conte in su senza un soldato (solo dove i soldati ci sono), poi torna verso la media
    if (st.options.contado) {
      if (this.rules?.esercito && rankOf(p) >= 1 && this.rules.esercito(this) <= 0) cambiaFama(p, 'imbelle', st.q);
      fineAnnoFama(p);
    }
    if (p.vicine) {
      fineAnnoVicine(p, st.scalars.vicine, this.capoluogoMedio());
      // le richieste senza risposta valgono un rifiuto; le sottomesse pagano o si ribellano; i patti con chi è fredda si rompono
      const potere = fineAnnoPotere(p, st.q, this.forzaSignore(), this.attoriPotere());
      if (potere.risposte.length || potere.tributi.length || potere.ribelli.length || potere.pattiRotti.length || potere.guerre?.length) {
        this.record({ t: 'vicine', potere });
        p.potereVicine = { ...potere, q: st.q };
      } else delete p.potereVicine;
    }
    // con più signori chi supera la soglia attende la fine dell'anno: se sono più d'uno, vince il più ricco
    const wait = end.won && st.options.tieBreakWealth && st.players.length > 1;
    this.record({ t: 'yearEnd', usury: end.usury, ...(usuryA !== undefined ? { usuryA } : {}), titleBefore, titleAfter: p.title, tribute: end.tribute, scudi: p.scudi, servi: p.servi, won: end.won && !wait, ...(end.seized ? { seized: end.seized } : {}) });
    // vista moderna: il re concede il titolo a fine anno, ma il rango cambia all'inizio del turno seguente, con l'investitura
    // (Game.investitura); i tributi di quest'anno, che si incassano l'anno prossimo, contano già il rango nuovo
    if (st.options.contado && p.title !== titleBefore && !(end.won && !wait)) {
      p.titoloNuovo = p.title;
      p.title = titleBefore;
    }
    if (end.seized) this.log(`subisce il pignoramento: ${end.seized.acri} acri, ${end.seized.mercati} mercati, ${end.seized.opifici} opifici, ${end.seized.palazzo} piani di palazzo per ${end.seized.paid} scudi`);
    if (end.won && !wait) {
      this.log('sale al trono');
      st.phase = { kind: 'fine', winner: st.current };
      return;
    }
    // bancarotta: troppi debiti, il signore finisce in ceppi
    if (st.options.bancarotta && p.scudi <= -DEBITO_ARRESTO) {
      this.arrest();
      this.record({ t: 'bancarotta', scudi: p.scudi });
      st.phase = { kind: 'arresto', motivo: 'debiti' };
      this.sync();
      return;
    }
    if (wait) {
      (st.contenders ??= []).push(st.current);
      this.log('supera la soglia del trono: si attende la fine dell\'anno');
    }
    this.advance();
  }

  /** Passa al signore seguente (e all'anno seguente dopo l'ultimo). */
  private advance(): void {
    if (this.insieme === 'copia') {
      this.finito = true;
      return;
    }
    const st = this.state;
    // nessun signore resta in gioco (un signore solo, arrestato): la partita finisce senza re
    if (st.players.every(x => x.caduto !== undefined)) {
      if (st.dinastia) return this.endDinastia();
      st.phase = { kind: 'fine', winner: -1 };
      return;
    }
    // i signori caduti in guerra o arrestati non giocano più
    do {
      st.current += 1;
      if (st.current >= st.players.length) {
        if (st.contenders?.length) return this.crown(st.contenders);
        st.current = 0;
        // battaglie animate: prima si combattono sul campo gli scontri di chi gioca
        const scontri = this.interattiva && st.options.battaglieAnimate ? this.anteprimaBattaglie() : [];
        if (scontri.length) {
          st.phase = { kind: 'battaglie', scontri };
          return;
        }
        if (this.chiudiAnno()) return;
      }
    } while (st.players[st.current].caduto !== undefined);
    if (this.lastStanding()) return;
    this.beginPlayerTurn();
  }

  /** Chiusura dell'anno (dopo l'ultimo signore): guerre, re, anno nuovo. true se la partita è finita. */
  private chiudiAnno(): boolean {
    const st = this.state;
    // le offerte si leggono prima che la fiera chiuda: un fellone potrebbe averle viste
    const offerte = st.felloni ? st.players.map((_, i) => this.rules?.offerteFiera?.(this, i)) : [];
    this.rules?.onYearClose?.(this);
    for (const x of annoFelloni(st, { guarnigione: i => this.rules?.guarnigione?.(this, i), offerte: i => offerte[i] })) this.note(x.player, x.fact);
    // i servi attirati dalla paga di un altro signore lasciano il capoluogo (src/domain/forestieri.ts)
    for (const x of partonoPerRivali(st.players, st.q)) this.note(x.vittima, { t: 'serviPersi', da: x.da, n: x.n });
    if (st.dinastia) {
      this.electKing();
      // la legittimità del re: un anno di regno in più, la stanchezza, il re troppo potente
      annoDelRe(st);
    }
    st.q += 1;
    // Dinastia: nel 962 il Regno d'Italia passa all'Impero
    if (st.dinastia && this.year >= st.dinastia.fine) {
      this.endDinastia();
      return true;
    }
    return false;
  }

  /**
   * La partita è giocata da qualcuno davanti allo schermo (l'interfaccia lo accende): solo allora le battaglie animate fermano
   * la chiusura dell'anno. Le copie (consigliere, prove) non si fermano mai.
   */
  interattiva = false;

  /** Gli scontri di fine anno dove combatte chi gioca, visti su una copia della partita. */
  anteprimaBattaglie(): Scontro[] {
    if (!this.rules?.anteprimaBattaglie) return [];
    const copia = new Game(structuredClone(this.state), new Mulberry32(0), this.rules);
    const umano = (i?: number) => i !== undefined && !this.state.players[i]?.bot;
    return this.rules.anteprimaBattaglie(copia).filter(s => umano(s.attacker) || umano(s.target) || umano(s.alleato));
  }

  /** Battaglie animate: gli esiti combattuti sul campo; poi l'anno si chiude con quelli al posto dei dadi. */
  continueBattaglie(esiti: EsitoScontro[]): void {
    const st = this.state;
    if (st.phase.kind !== 'battaglie') throw new Error('nessuna battaglia in attesa');
    this.rules?.esitiBattaglie?.(this, esiti);
    if (this.chiudiAnno()) return;
    if (st.players[st.current].caduto !== undefined) return this.advance();
    if (this.lastStanding()) return;
    this.beginPlayerTurn();
  }

  /**
   * Un feudo cade in guerra: il suo signore esce dalla partita. Se resta un
   * solo signore, o non resta nessun giocatore umano, la partita finisce.
   */
  fall(i: number, da?: number): void {
    const p = this.state.players[i];
    if (p.caduto !== undefined) return;
    p.caduto = this.state.q;
    if (da !== undefined) p.cadutoPer = da;
    if (this.state.dinastia?.re === i) this.state.dinastia.re = null;
    this.note(i, { t: 'ext', kind: 'fallen', data: { q: this.state.q } });
  }

  /** Fine della partita per caduta dei rivali: vince l'ultimo rimasto, o il più ricco fra i superstiti. */
  private lastStanding(): boolean {
    const st = this.state;
    const alive = st.players.map((_, i) => i).filter(i => st.players[i].caduto === undefined);
    const humans = st.players.some(p => !p.bot);
    const noHuman = humans && !alive.some(i => !st.players[i].bot);
    if (st.players.length < 2 || (alive.length > 1 && !noHuman)) return false;
    if (st.dinastia) {
      this.endDinastia();
      return true;
    }
    const winner = alive.reduce((a, b) => (wealthIndex(st.players[b]) > wealthIndex(st.players[a]) ? b : a));
    st.current = winner;
    st.phase = { kind: 'fine', winner };
    return true;
  }
}

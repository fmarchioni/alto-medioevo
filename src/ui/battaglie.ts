/**
 * Le battaglie animate (opzione iniziale "Battaglie animate"): il ponte fra il gioco e il campo di battaglia (src/battaglia).
 * Qui si prepara l'esercito di chi assale e la città vera di chi difende, e l'esito del campo si traduce nei conti del dominio.
 */
import { felloneDaConfessare } from '../domain/felloni';
import type { Config } from '../battaglia/campo';
import type { Duello } from '../battaglia/duello';
import { graficaAoe } from './citta/atlanti';
import { cityExtra } from './citta/stato';
import type { Assalto, Fine, Setup } from '../battaglia/sim';
import type { VignettaGioco } from '../battaglia/fazioni';
import type { GiocoBriganti } from '../battaglia/briganti';
import type { PugnaCombattuta } from '../domain/events';
import { BORGHI, soccorsoBorghi, type AssaltoCombattuto } from '../domain/borghi';
import { datiVicina, forzaVicina, legaDi, levaGuerra, soccorsoVicine, uominiAssalto, type CampoCitta } from '../domain/vicine';
import { BATTLE_OPTIONS, type Combattuta, condizioniResa, type FactionId, type FactionOption } from '../domain/fazioni';
import { CAMPI_MAX, CAMPO_BRUCIATO, uominiInCampo } from '../domain/fazioni';
import { condizioniGuerra, type CondizioniGuerra } from '../domain/resa';
import type { Game } from '../domain/turn';
import type { ForzeGesta } from '../domain/gesta/gesta';
import type { CadutiSoccorso, EsitoScontro, Player, Scontro } from '../domain/types';
import { SPADE_ID, subExt } from '../domain/vocazioni';
import { RANGO } from '../domain/ranghi';
import { haTema, musicaGuerra } from './musica';
import { rangoOf, vigoreDifesa, type SpadeState } from '../expansions/spade-castelli/rules';

/** Il rango medio dei soldati del signore `i` (src/domain/ranghi.ts); senza l'espansione dei soldati, medi. */
function rangoDi(g: Game, i: number): number {
  const sp = subExt<SpadeState>(g.state, SPADE_ID);
  return sp && RANGO.inBattaglia ? rangoOf(sp, i) : 1;
}

/** Il campo di battaglia, caricato solo alla prima battaglia (è un pezzo a sé del pacchetto, con la sua grafica). */
async function apriBattaglia(cfg: Config): Promise<Assalto> {
  const { apriBattaglia: apri } = await import('../battaglia/campo');
  // il consigliere di guerra, se chi gioca non l'ha spento (l'opzione "Aiuto battaglie")
  return apri({ aiuto: aiutoScelto(), ...cfg });
}

/** chi difende ha vinto: il nemico è fuggito, s'è ritirato o è calata la notte */
export const vinceDifesa = (f: Fine | null): boolean => f === 'ritirata' || f === 'rotta' || f === 'tramonto';

/** Quanti di chi difende sono caduti: prima i soldati del fortino, poi la milizia dei servi. */
function caduti(a: Assalto, soldati: number): { soldati: number; servi: number } {
  const morti = a.conti().nemici;
  // coi servi in armi accanto ai soldati, ciascuno conta i suoi
  const s = Math.min(soldati, a.setup.popolo ? Math.round(morti * (1 - a.quotaPopolani())) : morti);
  return { soldati: s, servi: Math.max(0, morti - s) };
}

/**
 * L'aiuto dei borghi amici, per chi difende la città (il pulsante "Chiedi aiuto ai borghi"): chi manderebbero (soccorsoBorghi),
 * per il campo; nessuno, niente pulsante. Dipende solo dalla partita: nel duello è lo stesso sui due PC.
 */
type Aiuto = { setup: { soccorso?: NonNullable<Setup['soccorso']>; rinforzi?: NonNullable<Setup['rinforzi']> }; da: CadutiSoccorso['da']; reclute: number };

/**
 * L'aiuto a chi difende la città: i borghi amici (col messaggero) e i soldati delle città vicine amiche (src/domain/vicine.ts),
 * che con le torri di guardia (`torri`, il loro livello) sono già in marcia, senza aspettano il messaggero.
 */
function soccorsoDi(g: Game, p: Player, torri = 0, nemica?: number): Aiuto | undefined {
  const s = soccorsoBorghi(p, g.state.q), v = soccorsoVicine(p, torri).filter(x => x.citta !== nemica);
  const rinforzi = v.map(x => ({ citta: x.citta, nome: datiVicina(p, x.citta).nome, soldati: x.n, km: x.km, avvisati: x.avvisati }));
  // il messaggero serve ai borghi, e alle città che le torri non hanno avvisato
  const chiamati = v.filter(x => !x.avvisati).map(x => `a ${datiVicina(p, x.citta).nome}`), borghi = s.soldati + s.servi > 0;
  const amici = chiamati.length ? [...(borghi ? ['ai borghi'] : []), ...chiamati].join(', ').replace(/, ([^,]*)$/, ' e $1') : undefined;
  const soccorso = borghi || chiamati.length ? { soldati: s.soldati, servi: s.servi, ...(amici ? { amici } : {}) } : undefined;
  if (!soccorso && !rinforzi.length) return undefined;
  return { setup: { ...(soccorso ? { soccorso } : {}), ...(rinforzi.length ? { rinforzi } : {}) }, da: s.da, reclute: s.soldati };
}

/**
 * Il soccorso arrivato, per l'esito: i borghi (consumano le reclute dell'anno, e i caduti li perdono loro: perdeSoccorso) e le
 * città vicine, ciascuna coi suoi caduti.
 */
function cadutiSoccorso(a: Assalto, aiuto: Aiuto | undefined): { soccorso?: CadutiSoccorso } {
  if (!aiuto) return {};
  const k = a.soccorsoPerso(), borghi = !!a.setup.soccorso && a.aiuto?.stato === 'arrivato', citta = a.rinforziPersi();
  if (!borghi && !citta.length) return {};
  return { soccorso: { reclute: borghi ? aiuto.reclute : 0, caduti: borghi ? k.soldati + k.servi : 0, da: borghi ? aiuto.da : [], ...(citta.length ? { citta } : {}) } };
}

/**
 * Il computer che difende chiede aiuto ai borghi: battaglia per battaglia, con la probabilità del suo
 * livello (BORGHI.soccorso.computer), tirata dal seme della battaglia (uguale ogni volta che la si riapre). Nelle prove ?aiutobot=1 lo fa chiedere sempre.
 */
function chiedeIlComputer(p: Player, seme: number): boolean {
  if (!p.bot) return false;
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('aiutobot') === '1') return true;
  const x = (Math.imul(seme ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) / 2 ** 32;
  return x < BORGHI.soccorso.computer[p.bot];
}

/** Le distruzioni del campo, per voce di danni(). */
function rovine(a: Assalto): { mercati: number; opifici: number; restauro: number } {
  const d = a.danni(), voce = (v: string) => d.find(x => x.voce === v);
  return {
    mercati: voce('Mercati da ricostruire')?.quanti ?? 0,
    opifici: voce('Opifici da ricostruire')?.quanti ?? 0,
    restauro: voce('Edifici e mura da restaurare')?.scudi ?? 0,
  };
}

/**
 * La fazione arriva alle porte del signore di turno: il campo si apre già schierato, con la vignetta dell'imprevisto a destra
 * (`vignetta`, le scelte vere del gioco). Si sceglie lì: la battaglia si combatte sul campo (chi gioca difende) e torna
 * l'esito per Game.chooseFaction; le altre scelte chiudono il campo e tornano senza esito.
 */
export async function battagliaFazione(g: Game, f: FactionId, nemici: number, vignetta: Omit<VignettaGioco, 'soldati'>): Promise<{ opt: FactionOption; esito?: Combattuta }> {
  const p = g.player, i = g.state.current;
  const extra = { ...cityExtra(g.state, i, 'estate'), breccia: false, accampamento: false };
  const soldati = Math.max(0, extra.soldati ?? 0), mura = Math.max(0, extra.mura ?? 0);
  const q = new URLSearchParams({ fazione: f, soldati: String(uominiInCampo(f, nemici, g.state.q, soldati)), acri: String(Math.max(0, p.acri)) });
  const { miliziaOrde, modo } = await import('../battaglia/fazioni');
  const FAZ = modo(q);
  FAZ.gioco = { ...vignetta, soldati };
  // le condizioni della resa, a battaglia in corso: sul signore di prima della battaglia e su quel che hanno già caricato
  const sc = g.state.scalars, prezzo = sc.prezzoBase ?? sc.prezzo, giogo = g.state.phase.kind === 'evento' && (!!g.state.phase.cigno || !!g.state.phase.chiamata);
  const aiuto = soccorsoDi(g, p, extra.torri ?? 0);
  FAZ.condizioni = x => {
    const b = x.bottino();
    return condizioniResa(p, f, { scudi: b.scudi, grano: b.grano }, x.conti().caduti, prezzo, giogo);
  };
  const a = await apriBattaglia({
    setup: {
      difensori: soldati, servi: Math.max(0, p.servi), mura, feudo: p.feudo, popolo: miliziaOrde(soldati, Math.max(0, p.servi), f),
      seme: (g.state.q * 7919 + p.feudo * 104729 + Math.round(nemici)) >>> 0,
      scudi: Math.max(0, p.scudi), grano: Math.max(0, p.grano),
      citta: { signore: p, extra },
      ...FAZ.setup(q),
      // il rango dei soldati di chi difende; l'orda della fazione, media
      rango: { att: 1, dif: rangoDi(g, i) },
      vigore: vigoreDifesa(p),
      ...(aiuto ? aiuto.setup : {}),
    },
    ruolo: 'difesa', fazione: FAZ,
    // la pulsantiera semplice (docs/motore-battaglie.md §5): Arcieri, Cavalleria, Fanti e punta e attacca; chi non ha ordini fa da sé
    uscite: true,
    tinte: { aoe: true, feudo: p.feudo, fazione: FAZ.colore },
    titolo: `${p.name}: l'assalto`,
    // la fazione col suo tema: suona già dalla vignetta (musicaFazione, in app.ts), e l'arrivo non ha altri suoni
    ...(haTema(f) ? { arrivoMuto: true } : { inizio: () => musicaGuerra('difesa', g.state.q) }),
  });
  const opt = FAZ.scelta ?? vignetta.scelte.find(x => BATTLE_OPTIONS.includes(x.id))!.id;
  if (!BATTLE_OPTIONS.includes(opt)) return { opt };
  const win = vinceDifesa(a.fine), preso = a.preso(), morti = caduti(a, soldati), r = rovine(a);
  return { opt, esito: {
    win, uomini: { nemici: a.setup.soldati, difesa: a.difesa },
    scudi: win ? 0 : Math.round(preso.scudi),
    grano: win ? 0 : Math.round(preso.grano),
    servi: morti.servi, soldati: morti.soldati,
    mercati: r.mercati, opifici: r.opifici,
    restauro: r.restauro, campi: a.campiBruciati,
    ...(a.fine === 'resa' ? { resa: true, caduti: a.conti().caduti } : {}),
    ...cadutiSoccorso(a, aiuto),
  } };
}

/**
 * L'imprevisto dei briganti, con le battaglie animate: la banda esce dal bosco e i tuoi le vanno incontro in campo aperto,
 * davanti alla porta (src/battaglia/briganti.ts). La vignetta a destra offre la pugna (coi soldati del fortino, o coi servi che
 * si sceglie di armare) e il riscatto, che chiude il campo e lo conta il gioco coi suoi dadi. La pugna torna combattuta, per
 * Game.chooseEvent: chi ha vinto e i caduti veri. Anche per scacciare i briganti accampati nel feudo (Spade e Castelli): allora
 * `banda` è la loro forza e la vignetta non ha il riscatto (si paga col suo pulsante).
 */
export async function battagliaBriganti(g: Game, testi: GiocoBriganti, forze: ForzeBriganti = {}): Promise<{ scelta: 'pugna' | 'riscatto'; campo?: PugnaCombattuta; fine?: Fine | null }> {
  const p = g.player, i = g.state.current;
  const extra = { ...cityExtra(g.state, i, 'estate'), breccia: false, accampamento: false };
  const soldati = Math.max(0, forze.soldati ?? extra.soldati ?? 0), mura = Math.max(0, extra.mura ?? 0);
  const seme = (g.state.q * 7919 + p.feudo * 104729 + 7) >>> 0;
  const { modoBriganti, bandaBriganti } = await import('../battaglia/briganti');
  const q = new URLSearchParams({ briganti: String(forze.banda ?? bandaBriganti(seme)), difensori: String(soldati), servi: String(Math.max(0, p.servi)), rangodif: String(rangoDi(g, i)),
    ...(forze.milizia !== undefined ? { milizia: String(Math.max(0, Math.round(forze.milizia))), fissa: '1' } : {}) });
  const B = modoBriganti(q);
  B.gioco = testi;
  const a = await apriBattaglia({
    setup: {
      servi: Math.max(0, p.servi), mura, feudo: p.feudo, seme,
      scudi: Math.max(0, p.scudi), grano: Math.max(0, p.grano),
      citta: { signore: p, extra },
      ...B.setup(q),
      difensori: soldati,
    },
    ruolo: 'difesa', fazione: B,
    tinte: { aoe: true, feudo: p.feudo, fazione: B.colore },
    titolo: `${p.name}: i briganti`,
    // al covo, o contro i briganti accampati, è chi gioca che assale
    inizio: () => musicaGuerra(forze.banda !== undefined ? 'attacco' : 'difesa', g.state.q),
  });
  if (B.scelta !== 'pugna') return { scelta: 'riscatto' };
  const morti = caduti(a, soldati);
  return { scelta: 'pugna', campo: { win: vinceDifesa(a.fine), servi: morti.servi, soldati: morti.soldati }, fine: a.fine };
}

/** Chi va sul campo contro i briganti, quando non è chi sta nel fortino (battagliaBriganti). */
export interface ForzeBriganti {
  /** i briganti (assente: una banda dell'imprevisto, bandaBriganti) */
  banda?: number;
  /** i soldati che escono (assente: quelli del fortino) */
  soldati?: number;
  /** i servi armati insieme ai soldati (assente: senza soldati li si sceglie nella vignetta, coi soldati nessuno) */
  milizia?: number;
}

/**
 * L'assalto al covo dei briganti di un borgo (i borghi), con le battaglie animate: la milizia del feudo (forzeCovo: i servi
 * della leva e i soldati) contro la banda del covo. I briganti in rotta danno la vittoria, il tramonto la vittoria a metà (la
 * banda si disperde), i tuoi sbaragliati la sconfitta. Ritorna l'esito per Game.assaltaCovo; null se non si può assalire.
 */
export async function battagliaCovo(g: Game, i: number): Promise<AssaltoCombattuto | null> {
  const f = g.covo(i), nome = g.player.borghi?.[i]?.nome ?? '';
  if (!f || f.servi + f.soldati <= 0) return null;
  const r = await battagliaBriganti(g, {
    titolo: `Il covo di ${nome}`, sottotitolo: 'La milizia del feudo marcia contro i briganti del borgo.',
    didascalia: `Vanno ${f.soldati ? `${f.soldati} soldati e ` : ''}${f.servi} servi armati.`, riscatto: null,
  }, { banda: f.briganti, soldati: f.soldati, milizia: f.servi });
  const c = r.campo ?? { win: false, servi: 0, soldati: 0 };
  return { esito: r.fine === 'rotta' ? 'vittoria' : r.fine === 'tramonto' ? 'mezza' : 'sconfitta', servi: c.servi, soldati: c.soldati };
}

/**
 * Le condizioni della resa di una guerra: un altro giro di saccheggio, e quel che resta a chi si arrende dopo la battaglia e il
 * bottino. Dei soldati contano solo i suoi: non i mercenari né gli aiuti degli alleati.
 */
/** `chiede`: chi gioca detta le condizioni (assale), e può chiedere la tana del fellone di chi si arrende */
function condizioniDi(g: Game, s: Scontro, a: Assalto, chiede = false): CondizioniGuerra {
  const sc = g.state.scalars, difensori = Math.max(0, Math.round(s.difensori)), morti = caduti(a, difensori);
  const suoi = Math.max(0, subExt<SpadeState>(g.state, SPADE_ID)?.soldati[s.target] ?? 0);
  const grano = Math.max(0, s.grano * (1 - Math.min(CAMPI_MAX, a.campiBruciati * CAMPO_BRUCIATO)) - a.preso().grano);
  return condizioniGuerra(a.altroGiro(), {
    servi: Math.max(0, s.servi - morti.servi),
    soldati: Math.floor(suoi * (1 - Math.min(1, morti.soldati / Math.max(1, difensori)))),
    grano: Math.floor(grano),
  }, sc.prezzoBase ?? sc.prezzo, chiede && felloneDaConfessare(g.state, s.attacker, s.target) !== undefined);
}

/** La battaglia a tabella (src/battaglia/regista.ts), in prova: accesa, salvo ?motore=vecchio nell'indirizzo. */
function motoreTabella(): boolean {
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('motore') !== 'vecchio';
}

/**
 * Uno scontro di guerra fra signori (Spade e Castelli): chi gioca assale, o difende se ad assalire è il computer.
 * La grafica è quella scelta per la città (?grafica=aoe).
 * `duello`: dall'altra parte c'è una persona su un altro PC (multiplayer). Tutto quel che decide la battaglia dev'essere uguale
 * sui due PC; le condizioni della resa le detta chi assale.
 */
export async function battagliaGuerra(g: Game, s: Scontro, duello?: { ruolo: 'attacco' | 'difesa'; filo: Duello }): Promise<EsitoScontro> {
  const ps = g.state.players, d = ps[s.target], att = ps[s.attacker];
  const ruolo = duello?.ruolo ?? (!att.bot || (s.alleato !== undefined && !ps[s.alleato].bot) ? 'attacco' : 'difesa');
  const extra = { ...cityExtra(g.state, s.target, 'estate'), breccia: false, accampamento: false };
  const difensori = Math.max(0, Math.round(s.difensori));
  const seme = (g.state.q * 7919 + s.attacker * 131 + s.target * 17 + s.round) >>> 0;
  // chi difende manda a chiamare i borghi amici: una persona col pulsante, il computer da sé se se la sente (chiedeIlComputer)
  // le città vicine avvisate dalle torri vengono comunque
  const tutto = soccorsoDi(g, d, extra.torri ?? 0), chiede = !d.bot || chiedeIlComputer(d, seme);
  const rinforzi = (tutto?.setup.rinforzi ?? []).filter(r => chiede || r.avvisati);
  const aiuto: Aiuto | undefined = tutto && (chiede || rinforzi.length) ? { ...tutto, setup: { ...(chiede && tutto.setup.soccorso ? { soccorso: tutto.setup.soccorso } : {}), ...(rinforzi.length ? { rinforzi } : {}) } } : undefined;
  musicaGuerra(ruolo, g.state.q);
  const a = await apriBattaglia({
    setup: {
      soldati: Math.max(1, Math.round(s.n)), catapulte: s.cat, difensori, servi: s.servi, mura: s.mura, feudo: d.feudo,
      seme,
      scudi: s.scudi, grano: s.grano, acri: Math.max(0, d.acri),
      citta: { signore: d, extra },
      // la guerra fra signori: le mura e la porta tarate perché basti il 15-20% di soldati in più (COMBAT.fraSignori)
      fraSignori: true,
      ...(s.goal === 'distruzione' ? { incendio: true } : {}),
      // la cavalleria, da provare (2026-12-07): metà degli arcieri (45 soldati su cento), presa dai fanti, per tutte e due le parti
      cavalleria: { att: Math.round((s.n * 0.45) / 2), dif: Math.round((difensori * 0.45) / 2) },
      // il rango dei soldati di ciascuna parte (src/domain/ranghi.ts)
      ...(s.rango ? { rango: s.rango } : {}),
      vigore: vigoreDifesa(d),
      // senza mura, quando assale chi gioca: la battaglia a tabella (in prova)
      ...(!duello && ruolo === 'attacco' && s.mura <= 0 && motoreTabella() ? { tabella: true } : {}),
      // chi difende può chiedere aiuto ai borghi amici; il computer lo chiede da sé
      ...(aiuto?.setup.soccorso ? { soccorso: { ...aiuto.setup.soccorso, ...(d.bot ? { computer: true as const } : {}) } } : {}),
      ...(aiuto?.setup.rinforzi ? { rinforzi: aiuto.setup.rinforzi } : {}),
    },
    // chi difende vede arrivare il nemico ("nemici alla porta!") e dà il via con Pronti; chi assale schiera i suoi e dà il via
    ruolo,
    // la pulsantiera semplice (docs/motore-battaglie.md §5), per chi difende e per chi assale; non nel duello fra due persone
    uscite: true,
    // "All'attacco": chi gioca e assale decide sul campo se dar fuoco alla città
    ...(s.fuoco && ruolo === 'attacco' ? { fuoco: true } : {}),
    ...(duello && ruolo === 'difesa' ? {} : { condizioni: (x: Assalto) => condizioniDi(g, s, x, ruolo === 'attacco') }),
    ...(duello ? { duello: duello.filo } : {}),
    tinte: { aoe: !!duello || graficaAoe(), feudo: d.feudo },
    titolo: `${att.name} ${s.round > 1 ? `assedia ${d.name}: ${s.round}° assalto` : `assale ${d.name}`}`,
  });
  const preso = a.preso(), c = a.conti(), morti = caduti(a, difensori), r = rovine(a);
  return {
    attacker: s.attacker, target: s.target, round: s.round,
    win: !vinceDifesa(a.fine),
    attackerLost: c.caduti, defenderLost: morti.soldati, serviLost: morti.servi, catLost: Math.max(0, c.catapulte),
    scudi: Math.round(preso.scudi), grano: Math.round(preso.grano), brecce: c.brecce,
    ...r, campi: a.campiBruciati,
    ...(a.fine === 'resa' ? { resa: a.condizioni ?? { in: 'scudi' as const, qty: 0, valore: 0 } } : {}),
    ...(s.fuoco && a.setup.incendio ? { distruzione: true } : {}),
    ...(a.fine === 'conquista' ? { conquista: true as const } : {}),
    ...cadutiSoccorso(a, aiuto),
  };
}

/**
 * Rifiutato il tributo, l'esercito della città vicina j assale chi gioca (src/domain/vicine.ts, GUERRA): la città vera di chi
 * difende, i borghi amici e le altre città amiche che mandano aiuto. Ritorna il campo per Game.rispondiCitta.
 */
export async function battagliaDifesaCitta(g: Game, j: number): Promise<CampoCitta & { soccorso?: CadutiSoccorso }> {
  const p = g.player, i = g.state.current, nome = datiVicina(p, j).nome;
  const extra = { ...cityExtra(g.state, i, 'estate'), breccia: false, accampamento: false };
  const soldati = Math.max(0, extra.soldati ?? 0), mura = Math.max(0, extra.mura ?? 0);
  const aiuto = soccorsoDi(g, p, extra.torri ?? 0, j);
  musicaGuerra('difesa', g.state.q);
  const a = await apriBattaglia({
    setup: {
      soldati: Math.max(1, uominiAssalto(p, j)), catapulte: 0, difensori: soldati, servi: Math.max(0, p.servi), mura, feudo: p.feudo,
      seme: (g.state.q * 7919 + p.feudo * 104729 + j * 31 + 5) >>> 0,
      scudi: Math.max(0, p.scudi), grano: Math.max(0, p.grano), acri: Math.max(0, p.acri),
      citta: { signore: p, extra },
      rango: { att: 1, dif: rangoDi(g, i) },
      vigore: vigoreDifesa(p),
      ...(aiuto ? aiuto.setup : {}),
    },
    ruolo: 'difesa',
    tinte: { aoe: graficaAoe(), feudo: p.feudo },
    titolo: legaDi(p, j) !== undefined ? `${nome} e ${datiVicina(p, legaDi(p, j)!).nome} assalgono ${p.name}` : `${nome} assale ${p.name}`,
  });
  const morti = caduti(a, soldati);
  return { win: vinceDifesa(a.fine), servi: morti.servi, soldati: morti.soldati, nemici: Math.max(0, a.conti().caduti), ...cadutiSoccorso(a, aiuto) };
}

/**
 * Chi gioca muove guerra alla città vicina j (src/domain/vicine.ts, GUERRA): marciano i soldati e la leva dei servi contro i
 * soldati della città e i suoi cittadini, dietro le sue mura. La città non ha un signore: si disegna quella di prova.
 */
export async function battagliaControCitta(g: Game, j: number): Promise<CampoCitta> {
  const p = g.player, i = g.state.current, v = p.vicine![j], nome = datiVicina(p, j).nome;
  const leva = levaGuerra(p, g.levaSoldati()), n = Math.max(1, leva.soldati + leva.servi), difensori = forzaVicina(p, j);
  musicaGuerra('attacco', g.state.q);
  const a = await apriBattaglia({
    setup: {
      soldati: n, catapulte: 0, difensori, servi: Math.max(0, Math.round(v.gente)), mura: 1, feudo: p.feudo,
      seme: (g.state.q * 7919 + p.feudo * 104729 + j * 31 + 11) >>> 0,
      scudi: Math.round(v.gente * 0.75), grano: Math.round(v.gente * 3), acri: 0,
      rango: { att: rangoDi(g, i), dif: 1 },
    },
    ruolo: 'attacco',
    tinte: { aoe: graficaAoe(), feudo: p.feudo },
    titolo: `${p.name} muove guerra a ${nome}`,
  });
  // i caduti di chi assale: prima la leva dei servi, poi i soldati, in proporzione
  const c = a.conti(), morti = Math.max(0, c.caduti), servi = Math.round((morti * leva.servi) / n), nemici = caduti(a, difensori);
  return { win: !vinceDifesa(a.fine), servi, soldati: morti - servi, nemici: nemici.soldati + nemici.servi };
}

/** Tutte le battaglie animate dell'anno, una dopo l'altra. */
export async function giocaBattaglie(g: Game, scontri: Scontro[]): Promise<EsitoScontro[]> {
  const out: EsitoScontro[] = [];
  for (const s of scontri) out.push(await battagliaGuerra(g, s));
  return out;
}

/**
 * L'opzione "Battaglie animate" della pagina d'avvio, ricordata da una partita all'altra: accesa, finché non la si spegne (dalla
 * 1.20.1). Nei test parte spenta, così le partite dei test non si fermano sul campo di battaglia.
 */
// chiave nuova dalla 1.20.1: il "no" ricordato quando l'opzione partiva spenta non vale più
const SCELTA = 'alto-medioevo/battaglie-animate';
export function battaglieScelte(): boolean {
  const prima = import.meta.env?.MODE !== 'test';
  try {
    const v = localStorage.getItem(SCELTA);
    return v === null ? prima : v === 'si';
  } catch {
    return prima;
  }
}
export function ricordaBattaglie(on: boolean): void {
  try {
    localStorage.setItem(SCELTA, on ? 'si' : 'no');
  } catch {
    // senza memoria del browser vale per questa volta
  }
}

/** L'opzione "Aiuto battaglie" (il consigliere di guerra sul campo), ricordata come l'altra: accesa, finché non la si spegne. */
const AIUTO = 'alto-medioevo/aiuto-battaglia';
export function aiutoScelto(): boolean {
  try {
    return localStorage.getItem(AIUTO) !== 'no';
  } catch {
    return true;
  }
}
export function ricordaAiuto(on: boolean): void {
  try {
    localStorage.setItem(AIUTO, on ? 'si' : 'no');
  } catch {
    // senza memoria del browser vale per questa volta
  }
}

/**
 * La battaglia della grande impresa (src/domain/gesta): chi gioca assale la torre coi suoi (soldati e leva dei servi) e con gli
 * uomini degli alleati convinti, che marciano con lui. Ritorna i caduti del signore (quelli degli alleati non contano) per
 * Game.assaltoGesta; null se non c'è una battaglia da combattere.
 */
export async function battagliaGesta(g: Game, titolo: string): Promise<{ win: boolean; soldati: number; servi: number } | null> {
  const f = g.forzeDellaGesta();
  if (!f) return null;
  if (f.difesa) return difesaGesta(g, f, titolo);
  const p = g.player, i = g.state.current, leva = levaGuerra(p, g.levaSoldati());
  const propri = leva.soldati + leva.servi, alleati = f.campoAlleati.reduce((s, a) => s + a.uomini, 0), n = Math.max(1, propri + alleati);
  musicaGuerra('attacco', g.state.q);
  const a = await apriBattaglia({
    setup: {
      soldati: n, catapulte: 0, difensori: f.campoNemici, servi: Math.round(f.campoNemici / 2), mura: f.mura, feudo: p.feudo,
      seme: (g.state.q * 7919 + p.feudo * 104729 + 977) >>> 0,
      scudi: 0, grano: 0, acri: 0,
      rango: { att: rangoDi(g, i), dif: 1 },
    },
    ruolo: 'attacco',
    tinte: { aoe: graficaAoe(), feudo: p.feudo },
    titolo,
  });
  // i caduti: la parte dei propri sull'esercito, prima i servi della leva poi i soldati, in proporzione
  const morti = Math.max(0, a.conti().caduti), suoi = Math.round((morti * propri) / n), servi = Math.round((suoi * leva.servi) / Math.max(1, propri));
  return { win: !vinceDifesa(a.fine), soldati: suoi - servi, servi };
}

/**
 * La battaglia della grande impresa in difesa (Nodo.difesa): il nemico assale la città vera di chi gioca, che la difende coi
 * suoi soldati e i servi, e con gli uomini degli alleati dentro le mura. Ritorna i caduti del signore (degli alleati, la loro
 * parte dei soldati caduti non conta).
 */
async function difesaGesta(g: Game, f: ForzeGesta, titolo: string): Promise<{ win: boolean; soldati: number; servi: number }> {
  const p = g.player, i = g.state.current;
  const extra = { ...cityExtra(g.state, i, 'estate'), breccia: false, accampamento: false };
  const soldati = Math.max(0, extra.soldati ?? 0), mura = Math.max(0, extra.mura ?? 0);
  const alleati = f.campoAlleati.reduce((s, a) => s + a.uomini, 0), difensori = soldati + alleati;
  musicaGuerra('difesa', g.state.q);
  const a = await apriBattaglia({
    setup: {
      soldati: Math.max(1, f.campoNemici), catapulte: 0, difensori, servi: Math.max(0, p.servi), mura, feudo: p.feudo,
      seme: (g.state.q * 7919 + p.feudo * 104729 + 1231) >>> 0,
      scudi: Math.max(0, p.scudi), grano: Math.max(0, p.grano), acri: Math.max(0, p.acri),
      citta: { signore: p, extra },
      rango: { att: 1, dif: rangoDi(g, i) },
      vigore: vigoreDifesa(p),
    },
    ruolo: 'difesa',
    tinte: { aoe: graficaAoe(), feudo: p.feudo },
    titolo,
  });
  const morti = caduti(a, difensori), suoi = difensori > 0 ? Math.round((morti.soldati * soldati) / difensori) : 0;
  return { win: vinceDifesa(a.fine), soldati: suoi, servi: morti.servi };
}

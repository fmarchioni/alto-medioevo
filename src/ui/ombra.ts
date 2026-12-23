/**
 * La mossa del consigliere: come a scacchi, dove alla fine il motore mostra la mossa migliore.
 *
 * All'inizio del turno di un giocatore umano, il bot esperto (difficile) gioca lo stesso anno al suo posto su una copia
 * della partita: stesso stato, stessa sorte. Alla fine dell'anno si confrontano i fatti del suo turno con quelli del
 * giocatore (grano distribuito, costruzioni, fiera, soldati, condotte, doni, chiamate, guerre, dieta) e Frate Anselmo
 * rivela la differenza che pesa di più: "al vostro posto avrei...". Per ora un suggerimento l'anno.
 *
 * La copia non tocca la partita: il suo stato è clonato e il generatore è nuovo, con lo stesso seme. Se qualcosa va storto
 * (una fase che il bot non sa giocare), il consiglio semplicemente non c'è.
 */
import { playBotTurn } from '../domain/bots';
import type { TipoSemina } from '../domain/semina';
import { ACRI_PER_ACQUISTO, COSTS, type InvestmentKind } from '../domain/investments';
import { MURA_COST } from '../expansions/spade-castelli/rules';
import { QUOTE } from '../expansions/vie-mercanti/fiera';
import { C64Rnd, Mulberry32, type Rng } from '../domain/rng';
import { FEUDI } from '../domain/rank';
import { Game } from '../domain/turn';
import type { ChronicleFact, GameState, Player } from '../domain/types';
import { COMMITTENTI } from '../expansions/spade-castelli/condotte';
import { POPOLO } from '../expansions/spade-castelli/condotte-view';
import { honorific } from './advisor';

/** L'ombra di un turno: chi gioca, da dove parte la cronaca, e le mosse del bot esperto. */
export interface Ombra {
  key: string;
  i: number;
  /** lunghezza della cronaca all'inizio del turno: i fatti dopo sono del turno */
  len0: number;
  inizio: Player;
  prezzo: number;
  bot: Mosse | null;
}

/** Le mosse di un turno, lette dai fatti della cronaca e dal signore prima e dopo. */
export interface Mosse {
  nutrito: number;
  comprato: number;
  venduto: number;
  build: Record<InvestmentKind, number>;
  opera: boolean;
  quota: number;
  arruolati: number;
  condotte: { n: number; chi: number }[];
  doni: number[];
  chiamata: { target: number; chi: number } | null;
  marce: number[];
  dieta: boolean;
  mura: number;
  torri: number;
  semina: TipoSemina | null;
  furto: boolean;
}

const generatore = (st: GameState): Rng => (st.rngState.length === 5 ? new C64Rnd(st.rngState) : new Mulberry32(st.rngState[0]));

/** Le mosse del signore `i` nei fatti `facts` (quelli del suo turno). */
function mosseDi(facts: { player: number; fact: ChronicleFact }[], i: number): Mosse {
  const m: Mosse = {
    nutrito: 0, comprato: 0, venduto: 0, build: { terre: 0, mercato: 0, opificio: 0, palazzo: 0, granaio: 0 }, opera: false,
    quota: -1, arruolati: 0, condotte: [], doni: [], chiamata: null, marce: [], dieta: false, mura: 0, torri: 0, semina: null, furto: false,
  };
  for (const { player, fact: f } of facts) {
    if (player !== i) continue;
    if (f.t === 'feed') m.nutrito += f.qty;
    else if (f.t === 'buy') m.comprato += f.qty;
    else if (f.t === 'sell') m.venduto += f.qty;
    else if (f.t === 'build') m.build[f.kind]++;
    else if (f.t === 'opera') m.opera = true;
    else if (f.t === 'semina') m.semina = f.tipo;
    else if (f.t === 'furto') m.furto = true;
    else if (f.t === 'ext') {
      const d = f.data;
      switch (f.kind) {
        case 'fairJoin': m.quota = Math.max(m.quota, d.tier); break;
        case 'recruit': case 'levaForzata': m.arruolati += d.n; break;
        case 'condottaPartita': m.condotte.push({ n: d.n, chi: d.chi }); break;
        case 'dono': m.doni.push(d.chi); break;
        case 'chiamata': m.chiamata = { target: d.target, chi: d.chi }; break;
        case 'march': m.marce.push(d.target); break;
        case 'dieta': m.dieta = true; break;
        case 'wall': m.mura++; break;
        case 'tower': m.torri++; break;
      }
    }
  }
  return m;
}

/** All'inizio del turno di un giocatore umano: il bot esperto gioca lo stesso anno su una copia della partita. */
export function avviaOmbra(g: Game, key: string): Ombra | null {
  const st = g.state, i = st.current;
  if (g.player.bot) return null;
  const base = { key, i, len0: (st.chronicle ?? []).length, inizio: structuredClone(g.player), prezzo: st.scalars.prezzo };
  try {
    const copia = new Game(structuredClone(st), generatore(st), g.rules);
    copia.state.players[i].bot = 'difficile';
    // la caccia ai felloni resta fuori dal conto: il consigliere non conosce i segreti
    delete copia.state.felloni;
    copia.state.players[i].strategia ??= g.player.vocazione === 'mercante' ? 'mercante' : 'macina';
    playBotTurn(copia);
    const facts = (copia.state.chronicle ?? []).slice(base.len0);
    return { ...base, bot: mosseDi(facts, i) };
  } catch {
    return { ...base, bot: null };
  }
}

/**
 * Il piano del bot esperto per l'anno in corso (il consigliere migliore lo dice prima): nella delibera il grano, nei
 * dispendimenti costruzioni, fiera, soldati e diplomazia. Null: niente da dire.
 */
export function pianoOmbra(g: Game, o: Ombra, fase: 'commercio' | 'investimenti'): string | null {
  const b = o.bot;
  if (!b) return null;
  const ps = g.state.players, cose: string[] = [];
  const chi = (j: number) => `${ps[j]?.name ?? ''} da ${FEUDI[ps[j]?.feudo ?? 0]}`;
  const potenza = (k: number) => POPOLO[COMMITTENTI[k] ?? 'franchi'];
  if (fase === 'commercio') {
    if (b.comprato) cose.push(`comprerei ${n(b.comprato)} misure di grano`);
    if (b.venduto) cose.push(`venderei ${n(b.venduto)} misure di grano`);
    if (b.furto) cose.push('manderei Gennarone a rubare');
    if (b.semina) cose.push(b.semina === 'maggese' ? 'lascerei riposare i campi' : `seminerei ${b.semina}`);
    if (b.comprato && b.nutrito === b.comprato) cose.push('le distribuirei tutte al popolo per sfamarlo');
    else cose.push(b.nutrito ? `distribuirei ${n(b.nutrito)} misure al popolo` : 'non distribuirei grano al popolo');
  } else {
    if (b.opera) cose.push("costruirei l'opera della nuova era");
    for (const k of Object.keys(b.build) as InvestmentKind[]) if (b.build[k]) cose.push(`comprerei ${cosa(k, b.build[k])}`);
    if (b.quota >= 0) cose.push(`andrei alla fiera con la quota di ${QUOTA_NOME[b.quota]}`);
    if (b.arruolati) cose.push(`arruolerei ${n(b.arruolati)} soldati`);
    const sc = b.condotte.reduce((a, x) => a + x.n, 0);
    if (sc) cose.push(`manderei ${n(sc)} soldati alle condotte`);
    if (b.mura) cose.push('innalzerei una cerchia di mura');
    if (b.doni.length) cose.push(`manderei un dono a ${potenza(b.doni[0])}`);
    if (b.chiamata) cose.push(`chiamerei ${potenza(b.chiamata.chi)} contro ${chi(b.chiamata.target)}`);
    for (const t of b.marce) cose.push(`muoverei guerra a ${chi(t)}`);
    if (b.dieta) cose.push('convocherei la dieta di Pavia');
  }
  if (!cose.length) return fase === 'investimenti' ? 'Quest\'anno io non spenderei nulla: terrei gli scudi.' : null;
  const testo = cose.length > 1 ? `${cose.slice(0, -1).join(', ')} e ${cose[cose.length - 1]}` : cose[0];
  return `Al vostro posto, quest'anno, ${testo}.`;
}

const NOMI: Record<InvestmentKind, [string, string]> = {
  terre: ['un lotto di terre', 'lotti di terre'], mercato: ['un mercato', 'mercati'], opificio: ['un opificio', 'opifici'],
  palazzo: ['un piano del palazzo', 'piani del palazzo'], granaio: ['un granaio', 'granai'],
};
const quanti = (k: number, [uno, molti]: [string, string]) => (k === 1 ? uno : `${k} ${molti}`);
/** le terre si comprano a lotti: si dicono in acri */
const cosa = (kind: InvestmentKind, k: number) => (kind === 'terre' ? `${n(k * ACRI_PER_ACQUISTO)} acri di terre` : quanti(k, NOMI[kind]));
const n = (v: number) => Math.round(v).toLocaleString('it-IT');
const QUOTA_NOME = ['un banco', 'una bottega', 'una loggia', 'un palazzo'];

interface Candidata { peso: number; testo: string }

/**
 * Alla fine dell'anno (dopo nextYear): le mosse del giocatore contro quelle del bot esperto, e la differenza che pesa di
 * più, in HTML (null: niente ombra, o nessuna differenza che conti).
 */
export function svelaOmbra(g: Game, o: Ombra, quante = 1): string | null {
  if (!o.bot) return null;
  const st = g.state, ps = st.players, b = o.bot, p = ps[o.i];
  const io = mosseDi((st.chronicle ?? []).slice(o.len0), o.i);
  const chi = (j: number) => `${ps[j]?.name ?? ''} da ${FEUDI[ps[j]?.feudo ?? 0]}`;
  const potenza = (k: number) => POPOLO[COMMITTENTI[k] ?? 'franchi'];
  const c: Candidata[] = [];

  // il grano al popolo
  const dGrano = b.nutrito - io.nutrito, valore = Math.abs(dGrano) * Math.max(1, o.prezzo) / 1000;
  if (Math.abs(dGrano) >= Math.max(500, 0.15 * Math.max(b.nutrito, io.nutrito))) {
    c.push(dGrano > 0
      ? { peso: valore * 3, testo: `avrei distribuito ${n(dGrano)} misure di grano in più al popolo: il grano dato oggi sono servi domani, e i servi sono le rendite degli anni a venire` }
      : { peso: valore * 2, testo: `avrei distribuito ${n(-dGrano)} misure di grano in meno: il popolo ne aveva abbastanza, e quel grano valeva di più in vendita o nei granai` });
  }
  // le costruzioni
  for (const k of Object.keys(COSTS) as InvestmentKind[]) {
    const d = b.build[k] - io.build[k];
    if (!d) continue;
    c.push(d > 0
      ? { peso: d * COSTS[k] * (k === 'terre' ? 0.25 : 1), testo: `avrei comprato ${cosa(k, d)} in più${k === 'terre' ? ': le botteghe stanno sulle terre, una ogni 100 acri' : ''}` }
      : { peso: -d * COSTS[k] * 0.6, testo: `non avrei comprato ${cosa(k, -d)}: quegli scudi servivano altrove` });
  }
  if (b.opera && !io.opera) c.push({ peso: 20000, testo: "avrei costruito l'opera della nuova era: senza, i titoli e le botteghe restano fermi" });
  // la fiera
  if (b.quota > io.quota) c.push({ peso: QUOTE[b.quota].fee * 3, testo: io.quota < 0 ? `sarei andato alla fiera con la quota di ${QUOTA_NOME[b.quota]}: i contratti dei forestieri sono la ricchezza del mercante` : `avrei preso alla fiera la quota di ${QUOTA_NOME[b.quota]}: le quote alte mostrano i contratti più ricchi` });
  else if (io.quota > b.quota) c.push({ peso: (QUOTE[io.quota].fee - (b.quota >= 0 ? QUOTE[b.quota].fee : 0)) * 0.5, testo: b.quota < 0 ? 'quest\'anno avrei lasciato perdere la fiera: le cantine erano troppo vuote per i suoi contratti' : `alla fiera mi sarei accontentato della quota di ${QUOTA_NOME[b.quota]}` });
  // i soldati e le condotte
  const sB = b.condotte.reduce((a, x) => a + x.n, 0), sI = io.condotte.reduce((a, x) => a + x.n, 0);
  if (sB - sI >= 50) c.push({ peso: (sB - sI) * 10, testo: `avrei mandato ${n(sB - sI)} soldati in più alle condotte${b.condotte[0] ? ` ${potenza(b.condotte[0].chi).replace(/^i /, 'dei ').replace(/^gli /, 'degli ')}` : ''}: la paga è il meno, conta il favore` });
  else if (sI - sB >= 50) c.push({ peso: (sI - sB) * 4, testo: `avrei tenuto a casa ${n(sI - sB)} dei soldati mandati alle condotte: il feudo è rimasto sguarnito` });
  const dArr = b.arruolati - io.arruolati;
  if (Math.abs(dArr) >= 100) c.push(dArr > 0 ? { peso: dArr * 4, testo: `avrei arruolato ${n(dArr)} soldati in più` } : { peso: -dArr * 3, testo: `avrei arruolato ${n(-dArr)} soldati in meno: ogni soldato è un servo tolto ai campi` });
  if (b.mura > io.mura) c.push({ peso: MURA_COST * 1.5, testo: 'avrei innalzato una cerchia di mura' });
  // doni, chiamate, guerre, dieta
  if (b.doni.length > io.doni.length) c.push({ peso: 6000 * (b.doni.length - io.doni.length), testo: `avrei mandato un dono a ${potenza(b.doni[0])}: con la loro amicizia non potrebbero esservi chiamati contro` });
  if (b.chiamata && !io.chiamata) c.push({ peso: 15000, testo: `avrei chiamato ${potenza(b.chiamata.chi)} contro ${chi(b.chiamata.target)}: è lui che sta scappando in testa` });
  else if (io.chiamata && !b.chiamata) c.push({ peso: 5000, testo: `non avrei chiamato ${potenza(io.chiamata.chi)} contro ${chi(io.chiamata.target)}: non valeva il dono e il favore` });
  for (const t of b.marce.filter(x => !io.marce.includes(x))) c.push({ peso: 9000, testo: `avrei mosso guerra a ${chi(t)}: le sue difese non valevano il suo tesoro` });
  for (const t of io.marce.filter(x => !b.marce.includes(x))) c.push({ peso: 7000, testo: `non avrei mosso guerra a ${chi(t)}: il rischio superava il bottino` });
  if (b.dieta && !io.dieta) c.push({ peso: 12000, testo: 'avrei convocato la dieta di Pavia: la legittimità del re non si ricompra quando è perduta' });

  const scelte = c.filter(x => x.peso >= 800).sort((a, z) => z.peso - a.peso).slice(0, Math.max(1, quante));
  const h = honorific(p);
  if (!scelte.length) return `<p class="consiglio-mossa"><b>${quante > 1 ? 'Le mosse' : 'La mossa'} del consigliere.</b> Quest'anno, ${h}, avrei fatto più o meno come voi.</p>`;
  if (scelte.length === 1) return `<p class="consiglio-mossa"><b>La mossa del consigliere.</b> Al vostro posto, ${h}, ${scelte[0].testo}.</p>`;
  return `<div class="consiglio-mossa"><b>Le mosse del consigliere.</b> Al vostro posto, ${h}:<ul>${scelte.map(x => `<li>${x.testo};</li>`).join('').replace(/;<\/li>$/, '.</li>')}</ul></div>`;
}

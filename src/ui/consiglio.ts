/**
 * Il consiglio di fine anno: nella pagina "Lo reame" Frate Anselmo, dopo la sua battuta, scrive una lettera al signore.
 * Legge i numeri della partita e ne fa un racconto strategico, un paragrafo per ogni cosa che conta quest'anno:
 * - il feudo: il prossimo titolo, i debiti, il popolo e i mercanti, il tesoro degli ultimi anni;
 * - la corona: per il re la sua legittimità, se sale o cala e perché, la dieta, il testamento, la terza generazione;
 *   per gli altri che cosa vuol dire la legittimità del re, o che cosa manca al trono vacante;
 * - il guerriero: le condotte, il favore che manca all'amicizia, chi si può chiamare e quanto renderebbe il giogo, il
 *   pedaggio delle strade di cui è campione;
 * - le potenze (per tutti): chi può chiamarle contro di voi, quanto vi costerebbe il giogo, quanto l'amicizia comprata;
 * - il mercante: la prossima fiera, il giogo che porta, il pedaggio pagato;
 * - in fondo, il consiglio dell'anno: la cosa più urgente.
 * I paragrafi delle regole che la partita non usa non compaiono. Solo presentazione: nessuna regola cambia.
 */
import { LEGIT_TERZA, RANGO_ELEGGIBILE, reDiFila, votiTestamento, votiTestamentoOggi, type DinastiaState } from '../domain/dinastia';
import { FAVORE_AMICO, campioneDi, type FactionId } from '../domain/fazioni';
import { pesteCitta } from '../domain/borghi';
import { livelloOf } from '../domain/gabelle';
import { costoDieta, DIETA, dietaBlock, gradoLegit, LEGIT_POTENZA, LEGIT_STANCHEZZA, LEGIT_VOCI } from '../domain/legittimita';
import { prossimaOpera, puoCostruireOpera, rangoMassimo } from '../domain/ere';
import { DEBITO_ARRESTO, FEUDI, rankOf, soglieRango, THRONE_THRESHOLD, titleName, wealthIndex } from '../domain/rank';
import type { Game } from '../domain/turn';
import type { Player } from '../domain/types';
import { SPADE_ID, subExt, VIE_ID, vietato } from '../domain/vocazioni';
import { bandoAperto, COMMITTENTI, favoreDi, ingaggiOf, isCondotteYear, nextCondotte } from '../expansions/spade-castelli/condotte';
import { POPOLO } from '../expansions/spade-castelli/condotte-view';
import { CHIAMATA_DONO, chiamataSu, DONO_FAVORE, donoCosto, giogoDovuto, gioghiDi, gioghiSu, potenzeAmiche, protettrice } from '../expansions/spade-castelli/giogo';
import type { SpadeState } from '../expansions/spade-castelli/rules';
import { isFairYear, nextFair, type FieraState } from '../expansions/vie-mercanti/fiera';
import { STRADA_DI } from '../expansions/vie-mercanti/geografia';
import { honorific } from './advisor';

const n = (v: number) => Math.round(v).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const chi = (p: Player) => `${esc(p.name)} da ${FEUDI[p.feudo]}`;
const anno = (q: number) => 900 + q;
const Cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** "i Franchi" → "dei Franchi", "gli Ungari" → "degli Ungari" */
const dei = (f: FactionId) => POPOLO[f].replace(/^i /, 'dei ').replace(/^gli /, 'degli ');
const elenco = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);

interface Paragrafo { titolo: string; testo: string; /** urgenza del consiglio che contiene (più alto: in fondo, come consiglio dell'anno) */ urgenza?: number; consiglio?: string }

/** Lo stato di Spade e Castelli e delle condotte, se la partita li usa. */
const spadeOf = (g: Game) => (g.state.options.condotte ? subExt<SpadeState>(g.state, SPADE_ID) : undefined);

// ---------------------------------------------------------------- il feudo

function feudo(g: Game, sp: SpadeState | undefined): Paragrafo {
  const p = g.player, h = honorific(p), ka = wealthIndex(p), r = rankOf(p), frasi: string[] = [];
  let urgenza = 0, consiglio: string | undefined;
  if (p.scudi < 0) {
    const margine = DEBITO_ARRESTO + p.scudi;
    frasi.push(`Le casse sono in debito di ${n(-p.scudi)} scudi: gli usurai pazientano fino a ${n(DEBITO_ARRESTO)}, e ne restano ${n(Math.max(0, margine))} prima delle guardie.`);
    if (margine < DEBITO_ARRESTO / 2) { urgenza = 10; consiglio = `rimettere in sesto le casse prima di ogni altra impresa: con altri ${n(Math.max(0, margine))} scudi di debito finireste in ceppi`; }
  }
  const soglia = soglieRango(g.state.options)[r - 1];
  if (soglia !== undefined) {
    const opera = prossimaOpera(p, g.cerchieOpera());
    if (ka < soglia) frasi.push(`Per il titolo di ${titleName(r + p.gender)} vi mancano ${n(soglia - ka)} di ricchezza.`);
    else if (r >= rangoMassimo(p, !!g.state.options.contado) && opera) {
      frasi.push(`La ricchezza basterebbe per il titolo di ${titleName(r + p.gender)}, ma manca l'opera della vostra era: ${opera.nome.toLowerCase()}.`);
      if (urgenza < 4) {
        // che cosa manca davvero: le botteghe, le mura, gli scudi o il grano (il motivo lo dice il regolamento delle ere)
        const puo = puoCostruireOpera(p, g.cerchieOpera());
        urgenza = puo.ok ? 4 : 3;
        consiglio = puo.ok ? `costruire ${opera.nome.toLowerCase()}: senza l'opera il titolo non viene, per quanto siate ricchi` : `preparare ${opera.nome.toLowerCase()}, perché senza l'opera il titolo non viene: ${puo.reason}`;
      }
    }
  }
  if (p.umore !== undefined) {
    const lu = livelloOf(p.umore);
    if (lu === 'infelice' || lu === 'rabbia') {
      frasi.push(`Il popolo è ${lu === 'rabbia' ? 'furioso' : 'infelice'}: le rivolte sono vicine, e con loro i forconi e i campi abbandonati. Gabelle più miti sul bevere e sulla macina lo calmerebbero.`);
      if (urgenza < 6) { urgenza = 6; consiglio = 'calmare il popolo con gabelle più miti, prima che la rivolta vi costi più di quanto le gabelle rendano'; }
    }
  }
  if (p.fiducia !== undefined) {
    const lf = livelloOf(p.fiducia);
    if (lf === 'infelice' || lf === 'rabbia') frasi.push('I mercanti non si fidano: se ne vanno, e i mercati rendono meno. La gabella sul commerzio pesa troppo.');
  }
  const storia = sp?.tesori?.[g.state.current];
  if (storia && storia.length >= 2) {
    const d = Math.max(0, p.scudi) - storia[0], anni = storia.length;
    frasi.push(d >= 0 ? `In ${anni === 2 ? 'un anno' : `${anni - 1} anni`} il tesoro è cresciuto di ${n(d)} scudi.` : `In ${anni === 2 ? 'un anno' : `${anni - 1} anni`} il tesoro è calato di ${n(-d)} scudi.`);
  }
  if (!frasi.length) frasi.push(`Il feudo tira avanti senza scosse, ${h}.`);
  return { titolo: 'Il feudo', testo: frasi.join(' '), urgenza, ...(consiglio ? { consiglio } : {}) };
}

// ---------------------------------------------------------------- la corona

function corona(g: Game, d: DinastiaState): Paragrafo | null {
  const st = g.state, me = st.current, p = g.player, q = st.q;
  if (d.re === null) {
    const ka = wealthIndex(p);
    if (ka < 0.4 * THRONE_THRESHOLD) return null;
    return { titolo: 'Il trono', testo: `Il trono d'Italia è vacante: a fine anno sale al trono il più ricco fra chi supera ${n(THRONE_THRESHOLD)} di ricchezza con il palazzo completo. ${ka >= THRONE_THRESHOLD ? 'Voi ne avete abbastanza: badate al palazzo.' : `Vi mancano ${n(THRONE_THRESHOLD - ka)} di ricchezza.`}` };
  }
  if (d.legit === undefined) return null;
  const legit = d.legit, re = d.re, grado = gradoLegit(legit);
  if (re !== me) {
    const reP = st.players[re], frasi = [`Il re è ${chi(reP)}, e la sua legittimità è ${grado}.`];
    if (grado === 'vacillante') frasi.push(`Alla sua morte il suo testamento varrà poco, e i grandi voteranno chi vogliono: ${rankOf(p) >= RANGO_ELEGGIBILE ? 'voi potete essere eletti.' : `per essere eletti serve il titolo di ${titleName(RANGO_ELEGGIBILE - 1 + p.gender)}.`}`);
    else if (grado === 'incerta') frasi.push(`Alla sua morte il suo testamento varrà solo in parte: ${rankOf(p) >= RANGO_ELEGGIBILE ? "con i voti giusti potreste essere voi l'eletto" : `per essere eletti serve il titolo di ${titleName(RANGO_ELEGGIBILE - 1 + p.gender)}`}.`);
    const terza = reDiFila(d, re) + 1 >= LEGIT_TERZA.re;
    if (terza) frasi.push(`La sua casata ha già dato ${reDiFila(d, re) + 1} re di fila: il suo erede sarà eleggibile solo con una legittimità di almeno ${LEGIT_TERZA.soglia}.`);
    // un re saldo, senza terza generazione: interessa solo a chi può essere eletto
    if (grado === 'salda' && !terza) {
      if (rankOf(p) < RANGO_ELEGGIBILE) return null;
      frasi.push("Il suo testamento peserà, e i grandi seguiranno il suo erede più volentieri: per strappargli la corona servono legami, nozze e voti.");
    }
    return { titolo: 'La corona', testo: frasi.join(' ') };
  }
  // il re: dove va la legittimità, e perché
  const voci = (d.legitVoci ?? []).filter(v => v.q >= q - 1 && !/incoronazione|elezione/.test(v.voce));
  const mosso = voci.reduce((a, v) => a + v.delta, 0);
  const altri = st.players.filter((x, j) => j !== me && x.caduto === undefined).map(wealthIndex);
  const potente = altri.length > 0 && wealthIndex(p) >= LEGIT_POTENZA.volte * Math.max(...altri);
  const stanco = q - (d.reDal ?? q) >= LEGIT_STANCHEZZA.dal;
  const deriva = (stanco ? LEGIT_STANCHEZZA.anno : 0) + (potente ? LEGIT_POTENZA.anno : 0);
  const frasi = [`La vostra legittimità è ${legit}, ${grado}.`];
  if (voci.length) {
    const gruppi = new Map<string, { k: number; delta: number }>();
    for (const v of voci) { const x = gruppi.get(v.voce) ?? { k: 0, delta: 0 }; x.k++; x.delta += v.delta; gruppi.set(v.voce, x); }
    const righe = [...gruppi].map(([voce, x]) => `${voce}${x.k > 1 ? ` (${x.k} volte, ${x.delta > 0 ? '+' : ''}${x.delta})` : ` (${x.delta > 0 ? '+' : ''}${x.delta})`}`);
    frasi.push(`${mosso >= 0 ? 'È salita' : 'È calata'} di ${Math.abs(mosso)} punti nell'ultimo anno: ${righe.join('; ')}.`);
  }
  if (deriva < 0) frasi.push(`Se nulla cambia ne perderete ${-deriva} l'anno: ${elenco([...(stanco ? ['il lungo regno stanca i grandi'] : []), ...(potente ? ['siete più del doppio più ricchi del secondo signore, e questo fa paura'] : [])])}.`);
  const voti = votiTestamentoOggi(d, rankOf(p)), pieni = votiTestamento(rankOf(p));
  frasi.push(d.testamento === undefined ? 'Non avete fatto testamento: alla vostra morte la casata non voterà.' : `Il vostro testamento oggi vale ${voti} voti${voti < pieni ? ` su ${pieni}: con una legittimità di 70 varrebbe pieno` : ''}.`);
  if (reDiFila(d, me) + 1 >= LEGIT_TERZA.re && legit < LEGIT_TERZA.soglia) frasi.push(`Siete il ${reDiFila(d, me) + 1}° re di fila della casata: senza una legittimità di almeno ${LEGIT_TERZA.soglia}, il vostro erede non potrà essere eletto.`);
  const no = dietaBlock(st, me);
  frasi.push(no ? (d.dieta !== undefined && q - d.dieta < DIETA.ogni ? `La prossima dieta di Pavia si potrà convocare nel ${anno(d.dieta + DIETA.ogni)}.` : '') : `La dieta di Pavia è possibile: ${n(costoDieta(st, me))} scudi divisi fra i grandi, e la legittimità sale di 15.`);
  frasi.push('Ricordate che ogni guerra a un grande, ogni potenza straniera chiamata contro di loro e ogni aiuto preteso dai vassalli vi costano legittimità.');
  const urgenza = legit < 40 ? 8 : legit < 55 && (deriva < 0 || !no) ? 6 : 0;
  const consiglio = urgenza ? (no ? 'rialzare la legittimità: niente guerre ai grandi, niente stranieri chiamati, e nozze fra la vostra casata e quella di un grande' : 'convocare la dieta di Pavia, finché la legittimità è ancora vostra') : undefined;
  return { titolo: 'La corona', testo: frasi.filter(Boolean).join(' '), urgenza, ...(consiglio ? { consiglio } : {}) };
}

// ---------------------------------------------------------------- le potenze: chi può chiamarle contro di voi

function minacce(g: Game, sp: SpadeState): Paragrafo | null {
  const st = g.state, me = st.current, ps = st.players;
  const rivali = ps.map((_, j) => j).filter(j => j !== me && ps[j].caduto === undefined && !g.parenti(me, j));
  const righe: string[] = [];
  let urgenza = 0, consiglio: string | undefined;
  const dovuto = giogoDovuto(sp, g, me);
  for (const f of COMMITTENTI) {
    if (favoreDi(g, me, f) >= FAVORE_AMICO) continue;
    const vicini = rivali.filter(j => favoreDi(g, j, f) >= 40);
    if (!vicini.length) continue;
    const pronti = vicini.filter(j => favoreDi(g, j, f) >= FAVORE_AMICO);
    righe.push(pronti.length
      ? `${elenco(pronti.map(j => chi(ps[j])))} ${pronti.length > 1 ? 'sono amici' : 'è amico'} ${dei(f)}, e ${pronti.length > 1 ? 'possono' : 'può'} chiamarli contro di voi già quest'anno.`
      : `${elenco(vicini.map(j => chi(ps[j])))} ${vicini.length > 1 ? 'sono vicini' : 'è vicino'} all'amicizia ${dei(f)}.`);
    const mancano = Math.ceil((FAVORE_AMICO - favoreDi(g, me, f)) / DONO_FAVORE), costo = mancano * donoCosto(g);
    righe.push(`Per essere voi amici ${dei(f)}, e quindi intoccabili, servirebbero circa ${mancano} doni, ${n(costo)} scudi${costo < dovuto ? ': meno del giogo che rischiate' : ': più del giogo che rischiate'}.`);
    if (pronti.length && costo < dovuto && urgenza < 7) { urgenza = 7; consiglio = `comprare con i doni l'amicizia ${dei(f)}, prima che vi siano chiamati contro`; }
    const prot = protettrice(g, me, f);
    if (prot) righe.push(`Siete amici ${dei(prot)}: se ${POPOLO[f]} venissero, vi manderebbero rinforzi.`);
  }
  if (!righe.length && !chiamataSu(sp, me) && !gioghiSu(sp, me).length) return null;
  const testo: string[] = [];
  if (chiamataSu(sp, me)) testo.push("Corre voce che una potenza forestiera sia già stata chiamata contro di voi: l'anno prossimo arriverà al posto dell'imprevisto.");
  for (const x of gioghiSu(sp, me)) testo.push(`Portate il giogo ${dei(x.f)}: ancora ${x.rimaste} ${x.rimaste === 1 ? 'rata' : 'rate'} di circa ${n(x.rata)} scudi.`);
  if (righe.length) testo.push(`Se una potenza venisse oggi, vi chiederebbe un giogo di circa ${n(dovuto)} scudi, quanto il vostro tesoro è cresciuto negli ultimi anni.`, ...righe);
  return { titolo: 'Le potenze forestiere', testo: testo.join(' '), urgenza, ...(consiglio ? { consiglio } : {}) };
}

// ---------------------------------------------------------------- il guerriero

function guerriero(g: Game, sp: SpadeState): Paragrafo | null {
  const st = g.state, me = st.current, ps = st.players, q = st.q, frasi: string[] = [];
  let urgenza = 0, consiglio: string | undefined;
  const fortino = sp.soldati[me] ?? 0, via = ingaggiOf(sp, me);
  if (bandoAperto(sp, q) && pesteCitta(st.players[me], q)) {
    frasi.push(`Quest'anno le potenze cercano soldati, ma con la peste in città i vostri non escono dal fortino. Torneranno a cercarne nel ${anno(nextCondotte(q + 1))}.`);
  } else if (bandoAperto(sp, q)) {
    frasi.push(fortino >= 20 ? `Quest'anno le potenze cercano soldati, e nel fortino ne avete ${n(fortino)}: le condotte si prendono nei dispendimenti, dal menu Guerra.` : "Quest'anno le potenze cercano soldati, ma il fortino è vuoto: arruolate i volontari, poi mandateli alle condotte dal menu Guerra.");
    urgenza = 4; consiglio = 'mandare soldati alle condotte: la paga è il meno, conta il favore delle potenze';
  } else frasi.push(`Le potenze cercheranno soldati nel ${anno(nextCondotte(q + 1))}${isCondotteYear(q + 1) ? ': arruolate quest\'anno, perché i volontari sono pochi ogni anno' : ''}.`);
  if (via.length) frasi.push(`Al servizio delle potenze avete ${n(via.reduce((a, x) => a + x.n, 0))} soldati, che non difendono il feudo.`);
  // il favore: chi è quasi amico
  const vicine = COMMITTENTI.filter(f => favoreDi(g, me, f) >= 25 && favoreDi(g, me, f) < FAVORE_AMICO);
  for (const f of vicine) frasi.push(`Vi mancano ${FAVORE_AMICO - favoreDi(g, me, f)} punti all'amicizia ${dei(f)}: una condotta grande ve la darebbe.`);
  // la chiamata: chi stanare
  const amiche = potenzeAmiche(g, me);
  if (amiche.length) {
    const bersagli = ps.map((_, j) => j)
      .filter(j => j !== me && ps[j].caduto === undefined && !g.parenti(me, j) && !gioghiSu(sp, j).length && !chiamataSu(sp, j))
      .map(j => ({ j, dovuto: giogoDovuto(sp, g, j), libera: amiche.find(f => favoreDi(g, j, f) < FAVORE_AMICO) }))
      .filter(x => x.libera)
      .sort((a, b) => b.dovuto - a.dovuto);
    const best = bersagli[0];
    if (best && best.dovuto > 0) {
      frasi.push(`Siete amici ${elenco(amiche.map(dei))}. Il signore che corre di più è ${chi(ps[best.j])}: chiamando ${POPOLO[best.libera!]} contro di lui, gli chiederebbero circa ${n(best.dovuto)} scudi in tre anni, e un terzo verrebbe a voi. Il dono costa ${n(CHIAMATA_DONO)} scudi e 15 punti di favore.`);
      const re = st.dinastia?.re === me && st.dinastia.legit !== undefined;
      if (re) frasi.push(`Ma siete il re: chiamare gli stranieri contro un grande vi costerebbe ${-LEGIT_VOCI.stranieri} punti di legittimità.`);
      if (best.dovuto >= 5 * CHIAMATA_DONO && urgenza < 5 && (!re || (st.dinastia!.legit ?? 0) >= 70)) { urgenza = 5; consiglio = `chiamare ${POPOLO[best.libera!]} contro ${chi(ps[best.j])}, che sta scappando in testa`; }
      const altre = COMMITTENTI.filter(f => f !== best.libera && favoreDi(g, best.j, f) >= FAVORE_AMICO);
      if (altre.length) frasi.push(`Ma è amico ${elenco(altre.map(dei))}: ne avrà rinforzi, e l'orda arriverà dimezzata.`);
    } else frasi.push(`Siete amici ${elenco(amiche.map(dei))}, ma nessun rivale corre abbastanza da valere una chiamata.`);
  }
  const imposti = gioghiDi(sp, me);
  if (imposti.length) frasi.push(`Riscuotete ancora il giogo da ${elenco(imposti.map(x => chi(ps[x.a])))}.`);
  // il pedaggio
  const strade = COMMITTENTI.filter(f => campioneDi(ps, f) === me);
  if (strade.length) {
    const piazze = Object.entries(STRADA_DI).filter(([, f]) => strade.includes(f)).map(([k]) => Cap(k));
    frasi.push(`Siete il campione ${elenco(strade.map(dei))}: le carovane per ${elenco(piazze)} vi pagano il pedaggio, salvo chi è loro amico.`);
  }
  return frasi.length ? { titolo: 'Le armi e le potenze', testo: frasi.join(' '), urgenza, ...(consiglio ? { consiglio } : {}) } : null;
}

// ---------------------------------------------------------------- il mercante

function mercante(g: Game, fs: FieraState | undefined): Paragrafo | null {
  const st = g.state, q = st.q, me = st.current, frasi: string[] = [];
  if (fs) {
    frasi.push(isFairYear(q + 1) ? "L'anno prossimo c'è la fiera dei forestieri: riempite le cantine di vino e i magazzini di manufatti, e tenete scudi per la quota." : isFairYear(q) && pesteCitta(st.players[me], q) ? `Quest'anno c'è la fiera, ma non per voi: con la peste in città è annullata. La prossima si tiene nel ${anno(nextFair(q + 1))}.` : isFairYear(q) ? "La fiera è aperta quest'anno: le offerte si fanno nei dispendimenti, e chi paga la quota più alta vede i contratti più ricchi." : `La prossima fiera si tiene nel ${anno(nextFair(q + 1))}.`);
    const da = fs.impegni.filter(x => x.player === me && !x.spedito);
    if (da.length) {
      const primo = Math.min(...da.map(x => x.entro));
      frasi.push(`Avete ${da.length === 1 ? 'un contratto' : `${da.length} contratti`} da spedire, il primo ${primo <= q ? 'entro la fine di quest\'anno' : `entro il ${anno(primo)}`}: la merce che manca si paga con la penale e con il prestigio.`);
    }
    const viaggio = fs.impegni.filter(x => x.player === me && x.spedito);
    if (viaggio.length) frasi.push(`${viaggio.length === 1 ? 'Una carovana è' : `${viaggio.length} carovane sono`} in viaggio verso le piazze.`);
  }
  // il pedaggio degli ultimi anni
  const pagati = (st.chronicle ?? []).filter(e => e.player === me && e.year >= g.year - 3 && e.fact.t === 'ext' && e.fact.kind === 'pedaggioPagato');
  if (pagati.length) {
    const tot = pagati.reduce((a, e) => a + ((e.fact as { data: Record<string, number> }).data.scudi ?? 0), 0);
    const strade = [...new Set(Object.values(STRADA_DI))].filter(f => (st.players[me].favore?.[f] ?? 0) < FAVORE_AMICO && campioneDi(st.players, f, me) !== null);
    frasi.push(`Negli ultimi anni avete pagato ${n(tot)} scudi di pedaggio${strade.length ? ` sulle strade ${elenco(strade.map(dei))}: chi ne è amico non paga` : ''}.`);
  }
  return frasi.length ? { titolo: 'I commerci', testo: frasi.join(' ') } : null;
}

// ---------------------------------------------------------------- la lettera

/** Il consiglio dell'anno di Frate Anselmo, in HTML (vuoto se non c'è nulla da dire oltre la sua battuta). */
export function consiglioAnnuale(g: Game, mossa: string | null = null, firma = 'del siniscalco'): string {
  const st = g.state, p = g.player, sp = spadeOf(g), fs = subExt<FieraState>(st, VIE_ID);
  const guerra = !!sp && !vietato(p, 'condotte');
  const paragrafi = [
    feudo(g, sp),
    st.dinastia ? corona(g, st.dinastia) : null,
    sp && guerra ? guerriero(g, sp) : null,
    sp ? minacce(g, sp) : null,
    p.vocazione !== 'guerriero' ? mercante(g, fs) : null,
  ].filter((x): x is Paragrafo => !!x && !!x.testo);
  const top = paragrafi.filter(x => x.consiglio).sort((a, b) => (b.urgenza ?? 0) - (a.urgenza ?? 0))[0];
  const fine = top ? `<p class="consiglio-fine"><b>Il mio consiglio per l'anno che viene</b>, ${honorific(p)}: ${top.consiglio}.</p>` : '';
  return `<section class="consiglio"><h3>Il consiglio ${firma}</h3>${mossa ?? ''}${paragrafi.map(x => `<p><b>${x.titolo}.</b> ${x.testo}</p>`).join('')}${fine}</section>`;
}

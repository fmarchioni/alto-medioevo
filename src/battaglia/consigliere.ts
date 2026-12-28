/**
 * Il consigliere di guerra: grida a chi gioca il comando giusto del momento (la voce, public/battaglia/voci; il riquadro scritto in
 * alto a sinistra del campo, campo.ts, per ora è spento), con una battuta ("Signore, compattate i ranghi!"). Per ora suggerisce il comando migliore, come lo darebbe un
 * esperto: la formazione che la matrice del motore (COMBAT.matrice) dà vincente contro quella nemica, l'attacco quando
 * comincia la mischia, la cavalleria quando la carica conviene. Si accende con l'opzione "Aiuto battaglie" (src/ui/app.ts),
 * accesa da sé.
 *
 * Il consiglio è un comando di campo.ts (Consiglio.c): non si esegue da sé, nella pulsantiera lampeggiano il reparto e l'ordine.
 */
import { Assalto, COMBAT, type Formazione, type FormazioneMotore, ONDATE, POCHI, type SchemaArcieri } from './sim';

export interface Consiglio {
  /** il comando di campo.ts da eseguire */
  c: string;
  /** la voce del consigliere che lo grida: public/battaglia/voci/<voce>.mp3 */
  voce: string;
  /** la battuta del consigliere */
  testo: string;
  /** perché, in breve */
  perche: string;
}

/** Il ricordo del consigliere fra un consiglio e l'altro: quando è cominciata la mischia. */
export interface Memoria {
  mischia?: number;
  /** da quando i fanti sono arretrati (Assalto.schemaFanti('arretra')), e quando sono ripartiti l'ultima volta */
  arretra?: number;
  ripartiti?: number;
  /** la formazione dei fanti vista l'ultima volta, e da quando è quella */
  formaVista?: Formazione;
  forma?: number;
  /** quando si è consigliato l'ultima volta il colpo combinato (fanti e cavalli insieme) */
  insieme?: number;
}

/** Le formazioni del motore, scomposte negli ordini della pulsantiera. */
const PEZZI: Record<FormazioneMotore, { formazione: Formazione; arcieri: SchemaArcieri }> = {
  A: { formazione: 'lunga', arcieri: 'avanti' },
  B: { formazione: 'compatta', arcieri: 'avanti' },
  C: { formazione: 'lunga', arcieri: 'dietro' },
  D: { formazione: 'compatta', arcieri: 'dietro' },
};
/** a pari punteggio nella matrice, la formazione più forte in media (la verifica del motore, tools/taratura/out/motore-*.md) */
const PREFERITE: FormazioneMotore[] = ['B', 'A', 'D', 'C'];

/**
 * Chi gioca non risponde all'istante: ascolta la battuta (due secondi e mezzo), poi clicca. L'attacco si consiglia quando il nemico
 * è già a `anticipo` tessere dai nostri fanti, così l'ordine arriva sul contatto e non dopo: un passo in meno e i fanti ricevono
 * la carica da fermi. La verifica col giocatore che ascolta (tools/taratura/voce.ps1, 310 contro 300): 4 tessere 40% di
 * vittorie, 5 54%, 6 72%, 7 60%, 8 e più come attaccare subito (59%). Con battute di un secondo il migliore tornerebbe 4.
 */
export const CONSIGLIERE = {
  anticipo: 6,
  /** prima l'attacco e la cavalleria, poi le correzioni (falso: l'ordine vecchio, per le verifiche) */
  priorita: true,
  /** solo per le verifiche: chi gioca tiene sempre questa formazione (il consigliere sceglie solo gli arcieri) */
  fissa: undefined as Formazione | undefined,
  /** le correzioni a mischia cominciata (spente solo nelle verifiche, per confronto) */
  correggi: true,
  /** quali correzioni (per le verifiche); le soglie sono quelle del computer, COMBAT.correzioni */
  correzioni: { arcieri: true, compatta: true, arretra: true },
};

/** La distanza fra i nostri fanti (di chi assale) e il nemico più vicino a terra, in tessere. */
function distanzaNemico(a: Assalto): number {
  const noi = a.di('fanti'), loro = a.vivi().filter(v => v.parte === 'dif' && v.posto === undefined && !v.rotta && v.tipo !== 'catapulta');
  let d = Infinity;
  for (const u of noi) for (const v of loro) d = Math.min(d, Math.hypot(u.x - v.x, u.y - v.y));
  return d;
}

/** La formazione migliore contro `nemica`: il punteggio più alto della matrice; a pari punteggio, la preferita. */
export function contromossa(nemica: FormazioneMotore): FormazioneMotore {
  const m = COMBAT.matrice as Record<FormazioneMotore, Record<FormazioneMotore, number>>;
  return PREFERITE.reduce((a, b) => (m[b][nemica] > m[a][nemica] ? b : a));
}


/** La migliore contro `nemica` fra le due con la formazione `f` (per le verifiche a formazione fissa). */
function contromossaCon(nemica: FormazioneMotore, f: Formazione): FormazioneMotore {
  const m = COMBAT.matrice as Record<FormazioneMotore, Record<FormazioneMotore, number>>;
  return PREFERITE.filter(x => PEZZI[x].formazione === f).reduce((a, b) => (m[b][nemica] > m[a][nemica] ? b : a));
}

/**
 * Il consiglio del momento per chi gioca (`ruolo`), o null se va tutto bene così. `inCorso`: la battaglia non è in pausa.
 * `campale`: la battaglia in campo aperto coi briganti (solo la linea e la carica).
 */
export function consiglio(a: Assalto, ruolo: 'attacco' | 'difesa', inCorso: boolean, campale: boolean, mem: Memoria, semplice = false): Consiglio | null {
  if (a.fine) return null;
  if (a.mischiaInCorso()) mem.mischia ??= a.t;
  if (ruolo === 'attacco') return semplice && !campale ? assaltoSemplice(a, inCorso) : assalto(a, inCorso, mem);
  if (semplice && !campale) return difesaSemplice(a, inCorso);
  return campale ? campoAperto(a, inCorso) : difesa(a, inCorso);
}

/**
 * La cavalleria della parte `p`: carica adesso? Il momento lo dice la regola del computer col tempo "in mischia" (Assalto.momentoCarica),
 * il migliore nella verifica del motore: quando i fanti sono nella mischia, in risposta alla carica nemica, o quando i nostri cedono.
 */
function cavalleria(a: Assalto, p: 'att' | 'dif'): Consiglio | null {
  if (!a.t || !a.momentoCarica(p, 'mischia') || !a.puoCaricare(p)) return null;
  const altra = a.cavalleria[p === 'att' ? 'dif' : 'att'];
  if (altra?.partita !== undefined) return { c: 'cavalleria', voce: 't-carica', testo: 'La loro cavalleria è impantanata: mandate la nostra, ora!', perche: 'la risposta prende i cavalieri nemici già nella mischia' };
  if (a.animo[p].morale < 50) return { c: 'cavalleria', voce: 't-carica', testo: 'I nostri cedono! Mandate la cavalleria, subito!', perche: 'la carica risolleva il morale e scuote il nemico' };
  return { c: 'cavalleria', voce: 't-carica', testo: 'I fanti sono nella mischia: mandate la cavalleria ora!', perche: 'il nemico è impegnato: la carica lo prende di fianco' };
}

/** Chi assale: la formazione, il via, l'attacco, la cavalleria, il bottino. */
function assalto(a: Assalto, inCorso: boolean, mem: Memoria): Consiglio | null {
  const sc = a.schema;
  // la resa offerta: si accetta, il palazzo è nostro senza altro sangue
  if (a.resa) return { c: 'accetta', voce: 'accetta', testo: 'Chiedono la resa, signore: accettatela!', perche: 'il bottino senza perdere altri uomini' };
  if (!sc) return null;
  const mura = a.setup.mura > 0 && !a.setup.campale, k = a.sacco;
  // a bottino preso tutto si torna a casa: restare costa solo uomini
  if (k && !a.vita && k.ondata >= ONDATE.length) return { c: 'ritirata', voce: 'bottino', testo: 'I carri sono pieni: torniamo a casa col bottino!', perche: 'il fortino costa uomini, il bottino è già tutto' };
  const fanti = a.di('fanti').length, arcieri = a.di('arcieri').length;
  // la formazione: quella vincente contro la nemica (senza mura); contro le mura, file larghe e arcieri al riparo
  const nemica = a.formazioneMotore('dif');
  const fissa = CONSIGLIERE.fissa;
  const vuole = nemica ? PEZZI[fissa ? contromossaCon(nemica, fissa) : contromossa(nemica)] : mura ? PEZZI.C : undefined;
  // a battaglia cominciata cambiare costa coesione: lo si consiglia solo prima della mischia, e se ne vale la pena
  // (a fanti partiti è già tardi: il cambio arriverebbe sull'urto, chi gioca lo esegue a mischia cominciata)
  const presto = a.t === 0 || (mem.mischia === undefined && sc.fanti !== 'carica' && !!nemica && guadagno(a, nemica, vuole!) >= 2);
  if (vuole && presto && fanti) {
    if (sc.formazione !== vuole.formazione) {
      return vuole.formazione === 'compatta'
        ? { c: 'form-compatta', voce: 't-ranghi', testo: 'Signore, compattate i ranghi!', perche: nemica ? `contro la loro ${nomi(nemica)} il quadrato vince` : 'stretti si regge meglio' }
        : { c: 'form-lunga', voce: 'lunga', testo: mura ? 'Allargate le file, signore: le frecce delle mura ne prenderanno meno!' : 'Signore, allungate la fila!', perche: nemica ? `contro la loro ${nomi(nemica)} la linea lunga vince` : 'larghi si offre meno bersaglio' };
    }
    if (sc.arcieri !== vuole.arcieri && arcieri) {
      return vuole.arcieri === 'avanti'
        ? { c: 'arc-avanti', voce: 'arc-avanti', testo: 'Servono subito arcieri ai lati!', perche: 'dai fianchi tirano meglio (ma sono più esposti)' }
        : { c: 'arc-dietro', voce: 'arc-dietro', testo: 'Arcieri dietro i fanti, signore: al riparo!', perche: mura ? 'fuori dal tiro delle mura' : 'protetti dai fanti, li perdiamo meno' };
    }
  }
  // contro le mura: prima i trabucchi. Puntati, la battaglia comincia (campo.ts) e i soldati aspettano fermi
  const trabucchi = a.di('catapulte').some(u => !u.ariete), breccia = a.strutture.some(s => s.giro >= 0 && s.giu);
  // (aperta la breccia si entra: i trabucchi senza bersaglio non contano più)
  if (mura && trabucchi && !breccia && !a.ordini.catapulte && a.mirino !== 'unita' && !(a.t > 0 && sc.fanti === 'carica'))
    return { c: 'trabucco', voce: 'trabucchi-mura', testo: 'Trabucchi! Puntate alle mura!', perche: 'la breccia prima, i soldati dopo: sotto le mura intatte le frecce li falciano' };
  // schierati: si comincia (i fanti aspettano, gli arcieri tirano)
  if (a.t === 0 && !inCorso) return { c: 'via', voce: 'via', testo: 'Siamo schierati: date il via, signore!', perche: "lasciate tirare gli arcieri, l'attacco dopo" };
  const campo = !mura && mem.mischia !== undefined && fanti > 0;
  // prima l'attacco e la cavalleria, poi le correzioni: il loro momento dura pochi secondi, una correzione può aspettarne due
  // (la verifica col giocatore che ascolta la voce: tools/taratura/voce.run.ts)
  const cav = a.t > 0 && a.cavalleria.att?.fase === 'pronta' && a.puoCaricare('att');
  if (!CONSIGLIERE.priorita && campo && CONSIGLIERE.correggi) {
    const k = correzione(a, mem, arcieri);
    if (k) return k;
  }
  // i soldati lanciati contro mura ancora salde (più di metà della resistenza in ogni pezzo): indietro, dietro i trabucchi,
  // finché la breccia non c'è (o finché il sole non stringe, quando l'attacco lo consiglia lui)
  if (mura && fanti && sc.fanti === 'carica' && trabucchi && !breccia && a.t <= 150 && !k && muraSalde(a))
    return { c: 'fanti-arretra', voce: 'riparo', testo: 'Soldati! Al riparo dietro i trabucchi!', perche: 'le mura reggono ancora: sotto, le frecce li falciano' };
  // l'attacco: in campo aperto quando comincia la mischia (o dopo un po'); con le mura quando c'è una breccia
  if (sc.fanti !== 'carica' && fanti && !(campo && sc.fanti === 'arretra')) {
    // senza più trabucchi la breccia non verrà: aspettare dà solo tempo alle frecce delle mura
    const ora = mura ? breccia || !trabucchi || a.t > 150 : mem.mischia !== undefined || a.t > 25 || distanzaNemico(a) < CONSIGLIERE.anticipo;
    // la cavalleria pronta parte insieme ai fanti, in un ordine solo (in campo.ts un clic su Attacco!): il colpo combinato vale
    // molto più di due ordini separati (mezzo secondo di scarto fra fanti e cavalli costa un quarto delle vittorie)
    if (ora && cav) {
      mem.insieme = a.t;
      return { c: 'attacco-cavalleria', voce: 'attacco-cavalleria', testo: 'Fanti e cavalieri, all\'attacco insieme!', perche: 'il colpo combinato: i cavalli piombano mentre i fanti li inchiodano' };
    }
    if (ora) return { c: 'attacco', ...(mura ? assaltoMura(breccia, trabucchi) : { voce: 't-avanti', testo: 'Il nemico è sotto: tutti all\'attacco!', perche: 'le frecce hanno fatto il loro, ora i fanti' }) };
  }
  // il colpo combinato dato a metà (i fanti sono partiti, i cavalli no): i cavalli, subito
  if (CONSIGLIERE.priorita && cav && sc.fanti === 'carica' && mem.insieme !== undefined && a.t - mem.insieme < 15)
    return { c: 'cavalleria', voce: 't-carica', testo: 'I fanti sono partiti: ora la cavalleria, subito!', perche: 'il colpo combinato vale solo se i cavalli piombano insieme ai fanti' };
  // i trabucchi battono le mura: gli arcieri tirano ai merli, e gli arcieri delle mura tirano metà dei colpi a loro
  if (mura && trabucchi && !breccia && !k && arcieri && a.ordini.catapulte?.s && !a.tiroArcieri)
    return { c: 'tiro-arcieri', voce: 'arcieri-frecce', testo: 'Arcieri! Frecce sui merli, coprite i trabucchi!', perche: 'gli arcieri delle mura dividono i colpi: i trabucchi ne prendono la metà' };
  const carica = cavalleria(a, 'att');
  if (carica) return carica;
  // a mischia cominciata in campo aperto: le correzioni (la formazione secondo il numero, arretrare e ripartire)
  if (CONSIGLIERE.priorita && campo && CONSIGLIERE.correggi) {
    const k = correzione(a, mem, arcieri);
    if (k) return k;
  }
  return mura ? null : ritirarsi(a);
}

/**
 * Chi assale con la pulsantiera semplice (campo.ts, Config.uscite): la resa, il bottino, il via; la ritirata del reparto
 * mandato che ha la peggio (lampeggia il reparto, chi gioca clicca un punto lontano); i trabucchi senza bersaglio; gli arcieri
 * sui merli; l'attacco dei fanti a breccia aperta; la formazione quando i fanti stanno per scontrarsi; la cavalleria nella mischia.
 * `c`: il comando da far lampeggiare (esce-<reparto> per il reparto da scegliere).
 */
function assaltoSemplice(a: Assalto, inCorso: boolean): Consiglio | null {
  if (a.resa) return { c: 'accetta', voce: 'accetta', testo: 'Chiedono la resa, signore: accettatela!', perche: 'il bottino senza perdere altri uomini' };
  const sc = a.schema, k = a.sacco;
  if (!sc) return null;
  if (k && !a.vita && k.ondata >= ONDATE.length) return { c: 'ritirata', voce: 'bottino', testo: 'I carri sono pieni: torniamo a casa col bottino!', perche: 'il fortino costa uomini, il bottino è già tutto' };
  if (a.t === 0 && !inCorso) return { c: 'via', voce: 'via', testo: 'Siamo schierati: date il via, signore!', perche: 'i trabucchi battono la porta da sé, gli altri aspettano i vostri ordini' };
  for (const g of ['cavalieri', 'fanti'] as const) {
    if (a.sottoPressione(g, 'att')) return { c: `ritirata-${g}`, voce: 'ritirata', testo: g === 'cavalieri' ? 'La cavalleria è accerchiata: richiamatela indietro!' : 'I fanti soccombono: richiamateli indietro!', perche: 'scegliete il reparto e cliccate un punto lontano dal nemico' };
  }
  const mura = a.setup.mura > 0, trabucchi = a.di('catapulte').some(u => !u.ariete), breccia = a.strutture.some(s => s.giro >= 0 && s.giu);
  const vivi = a.vivi().filter(u => !u.rotta), fanti = a.di('fanti'), arcieri = a.di('arcieri').length > 0;
  if (mura && trabucchi && !breccia && !a.ordini.catapulte && a.mirino !== 'unita')
    return { c: 'esce-trabucchi', voce: 'trabucchi-mura', testo: 'Trabucchi! Puntate alle mura!', perche: 'scegliete i trabucchi e cliccate la porta o un tratto di mura' };
  if (mura && !breccia && arcieri && !a.tiroArcieri && a.miraAtt === undefined && vivi.some(u => u.parte === 'dif' && u.posto !== undefined))
    return { c: 'esce-arcieri', voce: 'arcieri-frecce', testo: 'Arcieri! Frecce sui merli, coprite i trabucchi!', perche: 'scegliete gli arcieri e cliccate un arciere sulle mura' };
  // a breccia aperta (o senza più trabucchi) i fanti ancora fermi: all'attacco
  if (mura && fanti.length && !a.comandi.fanti && !a.ordini.fanti && (breccia || !trabucchi))
    return { c: 'esce-fanti', ...assaltoMura(breccia, trabucchi), perche: 'scegliete i fanti e cliccate la porta, un nemico o la piazza del palazzo' };
  // i fanti mandati stanno per scontrarsi: lo schieramento che la matrice dà vincente contro il loro
  const loro = vivi.filter(u => u.parte === 'dif' && u.posto === undefined && u.tipo !== 'catapulta');
  const vicini = (d: number) => fanti.some(u => loro.some(v => Math.hypot(v.x - u.x, v.y - u.y) < d));
  const nemica = a.formazioneMotore('dif');
  if (nemica && a.comandi.fanti && vicini(CONSIGLIERE.anticipo) && !vicini(1.5)) {
    const vuole = PEZZI[contromossa(nemica)];
    if (sc.formazione !== vuole.formazione)
      return vuole.formazione === 'compatta'
        ? { c: 'form-compatta', voce: 't-ranghi', testo: 'Signore, compattate i ranghi!', perche: `contro la loro ${nomi(nemica)} il quadrato vince` }
        : { c: 'form-lunga', voce: 'lunga', testo: 'Signore, allungate la fila!', perche: `contro la loro ${nomi(nemica)} la linea lunga vince` };
    if (arcieri && !a.arcieriLiberi && sc.arcieri !== vuole.arcieri)
      return vuole.arcieri === 'avanti'
        ? { c: 'arc-avanti', voce: 'arc-avanti', testo: 'Servono subito arcieri ai lati!', perche: 'dai fianchi tirano meglio (ma sono più esposti)' }
        : { c: 'arc-dietro', voce: 'arc-dietro', testo: 'Arcieri dietro i fanti, signore: al riparo!', perche: 'protetti dai fanti, li perdiamo meno' };
  }
  // nella mischia, in meno: il quadrato para e regge la pressione
  if (vicini(1.5) && sc.formazione !== 'compatta' && a.rapporto.att < COMBAT.numero.adattaSotto)
    return { c: 'form-compatta', voce: 't-ranghi', testo: 'Sono più di noi: serrate i ranghi, signore!', perche: 'in pochi il quadrato para di più e regge la pressione' };
  // i fanti sono nella mischia e la cavalleria aspetta: ora
  if (vicini(1.5) && a.squadrone('att').length && !a.comandi.cavalieri)
    return { c: 'esce-cavalieri', voce: 't-carica', testo: 'I fanti sono nella mischia: mandate la cavalleria ora!', perche: 'scegliete la cavalleria e cliccate un nemico: carica dal primo urto' };
  return null;
}

/**
 * In campo aperto, a mischia persa: il morale crolla, quello nemico regge e sul campo restano più nemici che nostri. Ritirarsi in
 * ordine costa chi è ancora avvinghiato (COMBAT.sganciarsi), ma la rotta ne costa quasi il doppio.
 */
function ritirarsi(a: Assalto): Consiglio | null {
  const noi = a.animo.att.morale, loro = a.animo.dif.morale;
  if (!a.mischiaInCorso() || noi >= 40 || loro < noi + 20 || a.unita.some(u => u.parte === 'att' && u.rotta)) return null;
  const in_piedi = (p: 'att' | 'dif') => a.unita.filter(u => u.parte === p && u.tipo !== 'catapulta' && u.morto === undefined && !u.rotta && !u.via).length;
  if (in_piedi('att') >= in_piedi('dif')) return null;
  return { c: 'ritirata', voce: 'ritirata', testo: 'La giornata è persa, signore: suonate la ritirata prima che fuggano!', perche: 'sganciarsi in ordine costa uomini, la rotta il doppio' };
}

/**
 * In campo aperto, a mischia cominciata: l'elastico di chi resta indietro (COMBAT.numero, COMBAT.recupero). La loro cavalleria
 * carica: gli arcieri dietro i fanti. Coi fanti in meno il quadrato para e regge la pressione. Fanti sfiniti e in meno: arretrano
 * a riprendere fiato sotto le frecce dei nostri arcieri, e ripartono quando la coesione è risalita. Chi è in rotta non ascolta.
 * Allungare la fila quando si è in più non si consiglia: nella verifica (tools/taratura/consiglio.run.ts) il cambio costa più
 * di quanto renda l'avvolgimento.
 */
function correzione(a: Assalto, mem: Memoria, arcieri: number): Consiglio | null {
  const sc = a.schema!, an = a.animo.att, r = a.rapporto.att, K = COMBAT.correzioni, N = COMBAT.numero;
  // arretrati: si aspetta il fiato, poi di nuovo all'attacco
  if (sc.fanti === 'arretra') {
    mem.arretra ??= a.t;
    if (an.coesione >= K.ripresa || a.t - mem.arretra >= K.fiato) return { c: 'attacco', voce: 'ripartite', testo: 'Hanno ripreso fiato, signore: di nuovo all\'attacco!', perche: 'la coesione è risalita e il nemico ha preso le nostre frecce' };
    return null;
  }
  if (mem.arretra !== undefined) [mem.ripartiti, mem.arretra] = [a.t, undefined];
  // al saccheggio l'esercito nemico non c'è più: chi resta difende il palazzo, e le correzioni non servono
  if (a.sacco) return null;
  // a battaglia decisa (una parte in rotta) le correzioni non servono più
  if (a.unita.some(u => u.tipo === 'fante' && !u.squadrone && u.rotta) || a.t < an.cambio) return null;
  // la loro cavalleria carica: gli arcieri ai lati sono la sua preda, dietro i fanti sono al riparo (Assalto.cacciaArcieri)
  const cav = a.cavalleria.dif;
  const ok = CONSIGLIERE.correzioni;
  if (ok.arcieri && sc.arcieri === 'avanti' && arcieri && cav && cav.fase !== 'pronta' && a.squadrone('dif').length)
    return { c: 'arc-dietro', voce: 'arc-dietro', testo: 'La loro cavalleria punta i nostri arcieri: dietro i fanti, presto!', perche: 'ai lati sono la sua preda, dietro i fanti sono al riparo' };
  // la formazione secondo il numero: non più spesso di COMBAT.numero.adattaOgni dall'ultimo cambio
  if (mem.formaVista !== sc.formazione) [mem.formaVista, mem.forma] = [sc.formazione, a.t];
  if (ok.compatta && !CONSIGLIERE.fissa && a.t - (mem.forma ?? -99) >= N.adattaOgni && r < N.adattaSotto && sc.formazione === 'lunga')
    return { c: 'form-compatta', voce: 't-ranghi', testo: 'Sono più di noi: serrate i ranghi, signore!', perche: 'in pochi il quadrato para di più e regge la pressione' };
  // sfiniti e in meno: un passo indietro, gli arcieri coprono
  if (ok.arretra && sc.fanti === 'carica' && r < K.arretraSotto && an.coesione < K.sfiniti && a.t - (mem.ripartiti ?? -99) >= K.pausa)
    return { c: 'fanti-arretra', voce: 'arretra', testo: arcieri ? 'I fanti sono sfiniti: arretrate, gli arcieri vi coprono!' : 'I fanti sono sfiniti: arretrate a riprendere fiato!', perche: 'staccati dalla mischia riprendono coesione e forze' };
  return null;
}

/** Ogni pezzo della cerchia (mura, torri, porte) ha ancora più di metà della resistenza. */
function muraSalde(a: Assalto): boolean {
  return a.strutture.every(s => s.giro < 0 || (!s.giu && s.hp > s.max / 2));
}

/** Perché assalire adesso la città murata: la breccia, i trabucchi perduti o il sole che cala. */
function assaltoMura(breccia: boolean, trabucchi: boolean): { voce: string; testo: string; perche: string } {
  // "C'è una breccia!" lo grida campo.ts quando cade il tratto di mura; il consiglio, subito dopo, è l'attacco
  if (breccia) return { voce: 't-avanti', testo: "All'attacco!", perche: 'dalla breccia si entra senza sfondare la porta' };
  if (!trabucchi) return { voce: 'porta', testo: 'I trabucchi sono perduti: alla porta, signore!', perche: 'la breccia non verrà: aspettare non serve più, si entra sfondando la porta' };
  return { voce: 'porta', testo: 'Il sole cala: alla porta, ora o mai più!', perche: 'le mura reggono, ma il tempo stringe' };
}

/** Quanti passi della matrice si guadagnano passando da quella attuale a `vuole`, contro `nemica`. */
function guadagno(a: Assalto, nemica: FormazioneMotore, vuole: { formazione: Formazione; arcieri: SchemaArcieri }): number {
  const m = COMBAT.matrice as Record<FormazioneMotore, Record<FormazioneMotore, number>>, ora = a.formazioneMotore('att');
  const dopo = (Object.keys(PEZZI) as FormazioneMotore[]).find(f => PEZZI[f].formazione === vuole.formazione && PEZZI[f].arcieri === vuole.arcieri)!;
  return ora ? m[dopo][nemica] - m[ora][nemica] : 0;
}

const NOMI: Record<FormazioneMotore, string> = { A: 'linea con gli arcieri ai lati', B: 'quadrato con gli arcieri ai lati', C: 'linea con gli arcieri dietro', D: 'quadrato con gli arcieri dietro' };
const nomi = (f: FormazioneMotore) => NOMI[f];

/** Chi difende la città: la schermaglia, la cavalleria, l'ultima difesa, la resa. */
function difesa(a: Assalto, inCorso: boolean): Consiglio | null {
  if (a.resa) return null;
  if (a.t === 0 && !inCorso) return { c: 'via', voce: 'via-mura', testo: 'Le mura sono pronte, signore: date il via!', perche: 'mura e guardie fanno da sé' };
  const k = a.sacco, d = a.disperazione();
  // il saccheggio è cominciato: se i nostri sono ancora tanti si esce a combattere per la vita; se sono pochissimi, la resa
  if (k && !a.vita && k.ondata < ONDATE.length && a.restanti() > 0) {
    if (d > 1) return { c: 'vita', voce: 'vita', testo: 'Saccheggiano il palazzo! Uscite tutti a combattere per la vita!', perche: 'siamo più di loro: tutto o niente conviene' };
    if (d < 0.5 && a.resaPossibile) return { c: 'resa', voce: 'resa', testo: 'Non possiamo vincere, signore: chiedete la resa.', perche: 'si salva quel che resta' };
    if (a.schermagliaPronta && d > POCHI) return { c: 'schermaglia', voce: 'schermaglia', testo: 'Sono pochi: mandate fuori una schermaglia!', perche: "costa uomini all'ultima difesa, ma li rallenta" };
  }
  // i loro arcieri sono arrivati sotto le mura: i nostri dei merli tirino a loro, prima che li decimino
  if (!k && a.miraDif && a.miraDif !== 'arcieri' && a.arcieriSottoMura())
    return { c: 'mira-dif-arcieri', voce: 't-arc-arcieri', testo: 'Arcieri, sugli arcieri!', perche: 'i loro arcieri sono sotto le mura e tirano ai nostri' };
  return cavalleria(a, 'dif');
}

/** In campo aperto coi briganti: si tiene la linea finché arrivano (gli arcieri tirano), poi si carica. */
function campoAperto(a: Assalto, inCorso: boolean): Consiglio | null {
  if (a.t === 0 && !inCorso) return { c: 'via', voce: 'via-briganti', testo: 'Siamo schierati davanti alla porta: date il via!', perche: 'tenete la linea e lasciate tirare gli arcieri' };
  const nem = a.animo.att, vicini = a.mischiaInCorso();
  if (a.postura === 'linea' && (vicini || nem.morale < 40)) return { c: 'carica', voce: 'carica', testo: vicini ? 'Sono addosso alla linea: caricate, ora!' : 'I briganti vacillano: caricate!', perche: 'tutti insieme, prima che si riprendano' };
  if (a.postura === 'carica' && !vicini && nem.morale >= 60 && a.t < 20) return { c: 'linea', voce: 't-linea', testo: 'Troppo presto, signore: tenete la linea!', perche: 'gli arcieri devono tirare prima che arrivino' };
  return null;
}

/**
 * Chi difende con la pulsantiera semplice (campo.ts, Config.uscite): il via; la ritirata del reparto uscito che ha la peggio (la voce
 * lo grida, e lampeggia il reparto: chi gioca lo sceglie e clicca un punto dentro le mura); i cambi di schieramento di fanti e arcieri
 * (lampeggia il comando sopra il reparto).
 */
function difesaSemplice(a: Assalto, inCorso: boolean): Consiglio | null {
  if (a.resa) return null;
  if (a.t === 0 && !inCorso) return { c: 'via', voce: 'via-mura', testo: 'Le mura sono pronte, signore: date il via!', perche: 'mura e guardie fanno da sé' };
  for (const g of ['cavalieri', 'fanti'] as const) {
    if (a.sottoPressione(g)) return { c: `ritirata-${g}`, voce: 'ritirata', testo: g === 'cavalieri' ? 'La cavalleria è accerchiata: richiamatela dentro le mura!' : 'I fanti soccombono: richiamateli dentro le mura!', perche: 'scegliete il reparto e cliccate un punto della città' };
  }
  const vivi = a.vivi().filter(u => !u.rotta);
  const fanti = vivi.filter(u => u.parte === 'dif' && u.tipo === 'fante' && !u.squadrone && u.posto === undefined && !u.soccorso && !u.sortita);
  const loro = vivi.filter(u => u.parte === 'att' && u.tipo !== 'catapulta');
  const fuori = fanti.filter(u => u.fuori);
  const vicini = (us: typeof fanti, d: number) => us.some(u => loro.some(v => Math.hypot(v.x - u.x, v.y - u.y) < d));
  // la loro cavalleria carica: gli arcieri ai lati sono la sua preda
  const cav = a.cavalleria.att;
  if (a.arcieriFuori === 'avanti' && cav && cav.fase !== 'pronta' && a.squadrone('att').length)
    return { c: 'dif-arc-dietro', voce: 'arc-dietro', testo: 'La loro cavalleria punta i nostri arcieri: dietro i fanti, presto!', perche: 'ai lati sono la sua preda, dietro i fanti sono al riparo' };
  // i fanti usciti stanno per scontrarsi: lo schieramento che la matrice dà vincente contro il loro
  const nemica = a.formazioneMotore('att');
  if (fuori.length && vicini(fuori, CONSIGLIERE.anticipo) && !vicini(fuori, 1.5) && nemica) {
    const vuole = PEZZI[contromossa(nemica)];
    if (a.formazioneDif !== vuole.formazione)
      return vuole.formazione === 'compatta'
        ? { c: 'dif-compatta', voce: 't-ranghi', testo: 'Signore, compattate i ranghi!', perche: `contro la loro ${nomi(nemica)} il quadrato vince` }
        : { c: 'dif-lunga', voce: 'lunga', testo: 'Signore, allungate la fila!', perche: `contro la loro ${nomi(nemica)} la linea lunga vince` };
    const arcieri = vivi.some(u => u.parte === 'dif' && u.tipo === 'arciere');
    if (arcieri && a.arcieriFuori !== vuole.arcieri)
      return vuole.arcieri === 'avanti'
        ? { c: 'dif-arc-avanti', voce: 'arc-avanti', testo: 'Servono subito arcieri ai lati!', perche: 'dai fianchi tirano meglio (ma sono più esposti)' }
        : { c: 'dif-arc-dietro', voce: 'arc-dietro', testo: 'Arcieri dietro i fanti, signore: al riparo!', perche: 'protetti dai fanti, li perdiamo meno' };
  }
  // nella mischia, in meno: il quadrato para e regge la pressione
  if (vicini(fanti, 1.5) && a.formazioneDif !== 'compatta' && a.rapporto.dif < COMBAT.numero.adattaSotto)
    return { c: 'dif-compatta', voce: 't-ranghi', testo: 'Sono più di noi: serrate i ranghi, signore!', perche: 'in pochi il quadrato para di più e regge la pressione' };
  return null;
}

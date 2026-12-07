/**
 * I dialoghi a scelta, come nelle avventure: un personaggio parla, e sotto si sceglie la propria battuta. `renderDialogo`
 * e `renderReplica` valgono per qualunque dialogo; qui ci sono anche le battute di quello sulla peste (src/domain/dialoghi.ts).
 */
import { contagioGrano, pesteOra } from '../domain/borghi';
import { type Contagio, type EsitoPeste, type OpzionePeste, type SceltaPeste } from '../domain/dialoghi';
import type { Game } from '../domain/turn';
import { ANSELMO, honorific } from './advisor';
import { speechBox, type Speaker } from './speaker';

/** Una battuta da scegliere, e che cosa comporta. */
export interface Battuta { id: string; testo: string; effetto: string; ok: boolean }

/** La replica dopo la scelta: che cosa ha detto il signore, che cosa gli rispondono, che cosa è successo. */
export interface Replica { chi: Speaker; detto: string; testo: string; effetto: string }

export function renderDialogo(chi: Speaker, testo: string, battute: Battuta[]): string {
  return `${speechBox(chi, testo)}
    <div class="dialogo">${battute.map(b => `<button class="battuta" data-act="dialogo" data-opt="${b.id}" ${b.ok ? '' : 'disabled'}>${b.testo}<small>${b.ok ? b.effetto : 'non ve lo potete permettere'}</small></button>`).join('')}</div>`;
}

export function renderReplica(r: Replica): string {
  return `<div class="dialogo"><p class="detto">${r.detto}</p></div>${speechBox(r.chi, r.testo)}
    <p class="preview">${r.effetto}</p>
    <div class="btns"><button data-act="dialogoFine" class="primary">Alla Delibera</button></div>`;
}

// ---------------------------------------------------------------- la peste

const n = (v: number) => Math.floor(Math.abs(v)).toLocaleString('it-IT');

/** Come apre Frate Anselmo, secondo l'anno dell'epidemia: con la peste in un borgo, e in città. */
const APERTURE: { borgo: (h: string, nome: string) => string; citta: (h: string) => string }[] = [
  {
    borgo: (h, nome) => `${h}! ${h}! C'è la PESTE nel borgo! A ${nome}!\nNo, non "le feste". La PESTE! Per le feste non avrei corso.\nDa ${nome} alle nostre porte c'è mezza giornata di cammino: se non facciamo niente, l'anno prossimo è in città. Che facciamo?`,
    citta: h => `${h}, ho una notizia buona e una cattiva.\nLa buona: quest'anno nessun parente verrà a cena.\nLa cattiva: c'è la PESTE in città! Che facciamo?`,
  },
  {
    borgo: (h, nome) => `${h}, c'è ancora la peste nei borghi: adesso è a ${nome}!\nRicordate la peste? Lei si ricorda di NOI: ha fatto i bagagli e si è trasferita lì, a due passi dalle mura. Mi trema perfino la tonsura! Che facciamo, stavolta?`,
    citta: h => `Toc toc, ${h}. Chi è?\nLa PESTE! È entrata in città, e non si è neppure pulita i piedi! Che facciamo?`,
  },
  {
    borgo: (h, nome) => `${h}, c'è ancora la peste nel borgo: a ${nome}, ed è il terzo anno.\nI medici dicono che sta finendo. Tutti e due i medici: prima erano VENTI!\nFinché si tossisce a ${nome}, la città non è al sicuro. Che facciamo?`,
    citta: h => `Due anni a scansarla, ${h}, DUE ANNI!\nE stamattina me la trovo davanti alla dispensa. La MIA dispensa! La peste è in città: che facciamo?`,
  },
];

/** Le battute del signore: una per ogni anno dell'epidemia, così chi aspetta il suo turno ha sempre qualcosa di nuovo da dire. */
const BATTUTE: Record<SceltaPeste, [string, string, string]> = {
  soldati: [
    'Le guardie mangiano a sbafo da mesi. È ora che si rendano UTILI!',
    'Guardie! Posate i dadi e prendete le pale. No, NON sono armi segrete.',
    'Ho un piano geniale. Prevede molte guardie, e nessuno di noi due.',
  ],
  cantieri: [
    'La gente ha bisogno di distrarsi. E io di un palazzo più ALTO!',
    'La peste passa, i palazzi restano. TUTTI in cantiere!',
    'Frate, la peste sa salire le scale? No? Allora voglio un altro PIANO!',
  ],
  processione: [
    'Portate fuori il santo! E che stavolta si IMPEGNI!',
    'Il santo ha riposato un anno intero. FUORI dalla nicchia!',
    'Ultima occasione per il santo. Poi passo a quello dei VICINI!',
  ],
  speziale: [
    'C\'è un tizio alla porta che vende una pozione. Ha una faccia così ONESTA!',
    'Il tizio della pozione è ancora qui. È VIVO, quindi funziona!',
    'Il tizio della pozione ora ha un CAPPELLO. Frate, è un vero dottore!',
  ],
  rogo: [
    'Bruciamo TUTTO! Stracci, sacchi, topi. Soprattutto i TOPI!',
    'Bruciamo TUTTO! Stracci, sacchi, topi. Soprattutto i TOPI!',
    'Lo dico da un anno, frate: FUOCO! Perché nascondete la torcia?',
  ],
  eredita: [
    'Una domanda teologica, frate: le monete dei morti di chi SONO?',
    'Una domanda teologica, frate: le monete dei morti di chi SONO?',
    'Una domanda teologica, frate: le monete dei morti di chi SONO?',
  ],
};

/** La replica di Frate Anselmo: quando va bene, e quando va male (dove decide la sorte). */
const REPLICHE: Record<SceltaPeste, (h: string, riuscita: boolean) => string> = {
  soldati: h => `Appena hanno sentito "peste", ${h}, sono corsi TUTTI!\nDall'altra parte. Ma li abbiamo ripresi.`,
  cantieri: h => `I muratori sono commossi, ${h}. Piangono da un'ora!\nO forse è la calce.`,
  processione: (h, ok) => ok
    ? `MIRACOLO! Il santo ha PIANTO!\nSì, ${h}, pioveva. Ma non ditelo a nessuno: stanno facendo OFFERTE!`
    : `Un TRIONFO, ${h}! Fino alla prima curva.\nPoi il santo è finito nel fosso. Di FACCIA.`,
  speziale: (h, ok) => ok
    ? `INCREDIBILE, ${h}! La pozione FUNZIONA!\nPuzza così tanto che nessuno si avvicina più a nessuno.`
    : `Ho assaggiato la pozione, ${h}. È BRODO!\nE nemmeno buono. Il tizio è sparito, faccia onesta compresa.`,
  rogo: h => `Un falò MAGNIFICO, ${h}! I topi sono scappati tutti.\nÈ bruciato anche un po' di grano. Però che profumo di PANE!`,
  eredita: h => `${h}! Sono SCANDALIZZATO! INDIGNATO!\n...e ho già contato tutto. Due volte.`,
};

/** Che cosa si spera (o si è ottenuto) contro il contagio: senza numeri, a parole. */
function speranza(c: Contagio): string {
  if (c.morti) return 'speriamo di avere meno morti';
  if (c.rischio) return 'speriamo che la peste non arrivi fin qui';
  return c.grazie ? `a ${c.grazie} se ne ricorderanno` : '';
}

const sconto = (g: Game) => `Quest'anno ${g.rules?.leva ? 'palazzo e mura ci costano' : 'il palazzo ci costa'} meno`;
const contagiati = (c: Contagio) => (c.morti || c.rischio ? ', e la peste adora la folla' : '');

/** Che cosa comporta una risposta, prima di darla. */
function promessa(g: Game, o: OpzionePeste): string {
  const s = speranza(o.contagio), x = pesteOra(g.player, g.state.q)!;
  switch (o.id) {
    case 'soldati': return `Qualcuno dei nostri ci lascerà la pelle, ma ${s}!`;
    case 'cantieri': return `${sconto(g)}! Ma il popolo brontolerà${contagiati(o.contagio)}.`;
    case 'processione': return 'Speriamo nel miracolo: così sale l\'umore del popolo, e anche le offerte! Altrimenti, che figura...';
    case 'speziale': return `Ci costa ${n(o.costo!)} scudi, ma ${s}! Sempre che non sia un ciarlatano.`;
    case 'rogo': return `Brucerà anche un po' del nostro grano, ma ${s}!`;
    case 'eredita': return x.casa ? 'Un bel mucchio di scudi per noi! Ma il popolo ci odierà.' : `Un po' di scudi per noi! Ma a ${g.player.borghi![x.borghi[0]].nome} non ce lo perdoneranno.`;
  }
}

/** Che cosa è successo. */
function successo(g: Game, e: EsitoPeste): string {
  const s = speranza(e.contagio);
  switch (e.scelta) {
    case 'soldati': return `${e.soldati ? 'Abbiamo perso qualche soldato' : 'Abbiamo perso qualche uomo della milizia'}, ma ${s}.`;
    case 'cantieri': return `${sconto(g)}. Il popolo brontola${contagiati(e.contagio)}.`;
    case 'processione': return e.riuscita ? `Il popolo è in festa, e le offerte portano ${n(e.scudi)} scudi!` : 'Il popolo ci è rimasto male, e di offerte neanche l\'ombra.';
    case 'speziale': return e.riuscita ? `${n(e.scudi)} scudi ben spesi: ${s}.` : `${n(e.scudi)} scudi buttati, e la peste è sempre lì.`;
    case 'rogo': return `Un po' di grano è andato in fumo, ma ${s}.`;
    case 'eredita': return `Entrano ${n(e.scudi)} scudi. ${e.offeso ? `A ${e.offeso} non ce lo perdoneranno.` : 'Il popolo è furibondo.'}`;
  }
}

const annoPeste = (g: Game) => {
  const x = pesteOra(g.player, g.state.q);
  return Math.max(0, Math.min(2, g.state.q - (x?.dal ?? g.state.q)));
};

export function dialogoPesteHtml(g: Game, opzioni: OpzionePeste[]): string {
  const x = pesteOra(g.player, g.state.q)!, k = annoPeste(g), h = honorific(g.player);
  const carri = contagioGrano(g.player, g.state.q);
  const testo = x.casa ? APERTURE[k].citta(h) : APERTURE[k].borgo(h, g.player.borghi![x.borghi[0]].nome) + (carri ? `\nE c'è di peggio: l'anno scorso i nostri carri hanno portato grano a ${carri}, e sono tornati indietro. Coi carrettieri. E con le PULCI dei carrettieri!` : '');
  return renderDialogo(ANSELMO, testo, opzioni.map(o => ({ id: o.id, testo: BATTUTE[o.id][k], effetto: promessa(g, o), ok: o.ok })));
}

export function replicaPeste(g: Game, e: EsitoPeste): Replica {
  return { chi: ANSELMO, detto: BATTUTE[e.scelta][annoPeste(g)], testo: REPLICHE[e.scelta](honorific(g.player), !!e.riuscita), effetto: successo(g, e) };
}

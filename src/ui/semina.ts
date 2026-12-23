/**
 * La semina nella Delibera (src/domain/semina.ts): la carta nel menu, la pagina con le tre scelte e il presagio di Frate
 * Anselmo, e le notizie del raccolto all'inizio dell'anno. Solo presentazione.
 */
import { ANNATA_LABEL } from '../domain/annate';
import { ANNATE_TUTTE, quotaTerra, resaSemina, SEMINA, semeNecessario, terraDi, type TipoSemina } from '../domain/semina';
import type { Game } from '../domain/turn';
import type { AnnataKind, Player } from '../domain/types';
import { notiziePersonaggio } from './personaggi';
import { PERSONAGGI } from '../domain/personaggi';
import { pick } from './speaker';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n = (v: number) => Math.floor(v).toLocaleString('it-IT');

export const NOME_TERRA = ['fresca', 'stanca', 'sfinita'];
/** Il nome della terra di un signore: con Fra' Zappaterra si stanca così poco che è solo «lavorata». */
const nomeTerra = (p: Player) => (terraDi(p) && p.personaggio === 'zappaterra' ? 'lavorata' : NOME_TERRA[terraDi(p)]);
const ANNATA_BREVE: Record<AnnataKind, string> = { buona: 'abbondanza', media: 'annata media', carestia: 'carestia' };

const campo = (zolle: string, spighe: string, label: string) => `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true" data-label="${label}">
  <path d="M2 30 q30 -10 60 0 v16 h-60z" fill="${zolle}"/><path d="M6 36 q26 -8 52 0 M4 42 q28 -8 56 0" stroke="#3e2617" stroke-opacity=".35" stroke-width="1.5" fill="none"/>${spighe}</svg>`;
const spiga = (x: number, h: number, c: string) => `<path d="M${x} 40 v-${h}" stroke="${c}" stroke-width="1.6"/><ellipse cx="${x}" cy="${40 - h}" rx="2.4" ry="5" fill="${c}"/>`;
const ART: Record<TipoSemina, string> = {
  frumento: campo('#b98a3e', [10, 19, 28, 37, 46, 55].map((x, i) => spiga(x, 18 + (i % 2) * 4, '#e0b94a')).join(''), 'frumento'),
  segale: campo('#8f7a4a', [10, 19, 28, 37, 46, 55].map((x, i) => spiga(x, 24 + (i % 2) * 4, '#9aa05a')).join(''), 'segale'),
  maggese: campo('#8cae63', '<path d="M18 34 q-2 -9 8 -9 h12 l5 -5 l2 6 l-4 4 v6 h-3 v-4 h-12 v4 h-3z" fill="#f3ecd8" stroke="#6b4a2c"/>', 'maggese'),
};
const NOME: Record<TipoSemina, string> = { frumento: 'Frumento', segale: 'Segale', maggese: 'Maggese' };
const FRASE: Record<TipoSemina, string> = {
  frumento: 'Ricco col bel tempo, misero nelle carestie.',
  segale: 'Rende poco, ma non tradisce mai.',
  maggese: 'I campi riposano: niente semente, niente raccolto, e la terra torna fresca.',
};

/** La carta nel menu della Delibera (vuota senza l'opzione). */
export function seminaCard(g: Game): string {
  if (!g.state.options.semina) return '';
  const decisa = g.seminaDecisa, pre = g.state.scalars.presagio;
  const sub = decisa ? `per l'anno prossimo: <b>${NOME[decisa].toLowerCase()}</b>` : `terra ${nomeTerra(g.player)}${pre ? ` · presagio: ${ANNATA_BREVE[pre.annata]}` : ''}`;
  return `<button class="action-card larga semina-card" data-act="tradeMode" data-mode="semina">${ART[decisa ?? 'frumento']}<span class="card-title">La semina</span><span class="card-sub">${sub}</span></button>`;
}

const PRESAGI: Record<AnnataKind, string[]> = {
  buona: ['Le rondini volano alte e le api sono già al lavoro: per me l\'anno prossimo sarà di abbondanza.', 'Ho visto il grano selvatico crescere persino sui muri: si annuncia un\'annata piena.'],
  media: ['La luna non dice né bene né male: mi aspetto un\'annata come tante.', 'I vecchi alzano le spalle, e quando i vecchi alzano le spalle l\'annata è media.'],
  carestia: ['Le formiche fanno scorta e i corvi si radunano: temo la carestia, l\'anno prossimo.', 'L\'inverno ha bruciato i germogli fin nell\'orto del convento: ho paura che l\'anno prossimo ci sarà fame.'],
};

/** Che cosa dice Frate Anselmo aprendo la pagina. */
export function seminaQuestion(g: Game): string {
  const pre = g.state.scalars.presagio, t = terraDi(g.player);
  const terra = t && g.player.personaggio === 'zappaterra' ? 'Fra\' Zappaterra tiene viva la terra: anche senza riposo rende quasi come fresca.'
    : ['La terra è fresca, e darà il meglio di sé.', 'La terra è stanca: ha già lavorato l\'anno scorso.', 'La terra è sfinita: se non riposa renderà molto meno.'][t];
  if (!pre) return `${terra} Che cosa seminiamo?`;
  const certo = pre.giusto > SEMINA.presagio;
  const dice = certo ? `Zia Malocchia non ha dubbi: l'anno prossimo sarà ${{ buona: 'di abbondanza', media: 'un anno medio', carestia: 'di carestia' }[pre.annata]}.` : pick(PRESAGI[pre.annata]);
  return `${dice} ${terra}`;
}

/** Che cosa dice dopo la scelta. */
export const seminaReaction = (g: Game, tipo: TipoSemina) => tipo === 'maggese'
  ? 'I campi riposeranno: l\'anno prossimo non raccoglieremo nulla, ma la terra sarà fresca. Potete ancora cambiare idea, finché non chiudete l\'anno.'
  : `${n(semeNecessario(g.player))} misure di ${tipo} vanno nei solchi: sapremo l'anno prossimo che cosa ci renderanno. Potete ancora cambiare idea, finché non andate alle Rendite.`;

/** La pagina della semina (`say`: il riquadro di Frate Anselmo): tre scelte, con quanto renderebbero in ogni annata. */
export function renderSemina(g: Game, say: string): string {
  const p = g.player, t = terraDi(p), seme = semeNecessario(p), pre = g.state.scalars.presagio, decisa = g.seminaDecisa;
  const resa = decisa && decisa !== 'maggese' ? p.semina!.seme : 0;
  const carta = (tipo: TipoSemina) => {
    const manca = tipo !== 'maggese' && p.grano + resa < seme;
    const righe = tipo === 'maggese' ? `<span class="semina-rese"><span>vi restano le <b>${n(seme)}</b> misure di semente</span></span>`
      : `<span class="semina-rese">${ANNATE_TUTTE.map(a => `<span class="${pre?.annata === a ? 'presagita' : ''}">${ANNATA_BREVE[a]} <b>${n(seme * resaSemina(tipo, a, t, p.personaggio))}</b></span>`).join('')}</span>`;
    return `<button class="action-card${decisa === tipo ? ' scelta' : ''}" data-act="semina" data-tipo="${tipo}" ${manca ? 'disabled' : ''}>${ART[tipo]}
      <span class="card-title">${NOME[tipo]}${decisa === tipo ? ' ✓' : ''}</span>
      <span class="card-sub">${manca ? `servono ${n(seme)} misure: prima comprate grano` : FRASE[tipo]}</span>${righe}</button>`;
  };
  const su10 = pre ? Math.round(pre.giusto * 10) : 0;
  return `${say}
    <p class="semina-stato">Terra <b class="terra-${t && p.personaggio === 'zappaterra' ? 0 : t}">${nomeTerra(p)}</b>${t ? ` (rende il ${Math.round(quotaTerra(t, p.personaggio) * 100)}%)` : ''} · semente <b>${n(seme)}</b> misure · nel granaio <b>${n(p.grano)}</b>${pre ? ` · presagio: <b>${ANNATA_LABEL[pre.annata]}</b>, giusto ${su10} volte su 10` : ''}</p>
    <div class="action-cards semina-scelte">${(['frumento', 'segale', 'maggese'] as const).map(carta).join('')}</div>
    <p class="hint">Sono le misure che entreranno nel vostro granaio all'inizio dell'anno prossimo, se ci sono abbastanza contadini. A ogni semina di fila la terra si stanca: rende il ${Math.round(quotaTerra(1, p.personaggio) * 100)}%, poi il ${Math.round(quotaTerra(2, p.personaggio) * 100)}%; un anno di maggese la rinfresca.</p>
    <div class="btns"><button data-act="tradeBack" class="ghost">Torna indietro</button></div>`;
}

/** Le notizie dei campi e dei borghi derubati, sopra il menu della Delibera. */
export function notizieCampi(g: Game): string {
  const s = g.state.scalars.semina, righe: string[] = notiziePersonaggio(g);
  if (s && s.tipo !== 'maggese') {
    const tot = s.qty + (s.fatto ?? 0);
    const perche = [s.canali ? 'l\'acqua di Mastro Zampillo ha salvato una parte del raccolto' : '', s.fatto && s.fatto < 0 ? `le cavallette ne hanno mangiate ${n(-s.fatto)}` : s.fatto ? `${n(s.fatto)} in più per le piogge` : '', s.campi < 0.95 ? 'mancavano braccia nei campi' : ''].filter(Boolean).join('; ');
    righe.push(`La semina di ${s.tipo}: da <b>${n(s.seme)}</b> misure ne sono tornate <b${tot < s.seme ? ' class="warn"' : ''}>${n(tot)}</b>, già nel granaio${perche ? ` (${perche})` : ''}.`);
  }
  for (const d of g.state.scalars.derubati ?? []) {
    if (d.preso && d.da !== undefined) {
      righe.push(`<b class="warn">Ladri a ${d.nome}!</b> Ma le guardie lo hanno preso col sacco in spalla, e il grano è tornato al borgo. È <b>Gennarone Manolesta</b>, l'uomo di <b>${esc(g.state.players[d.da].name)}</b>: ${PERSONAGGI.gennarone.pena} anni di prigione per furto, nelle vostre segrete.`);
      continue;
    }
    righe.push(`<b class="warn">Ladri a ${d.nome}!</b> Nella notte hanno portato via ${n(d.qty)} misure di grano, e il borgo ve ne chiede. ${d.da === undefined ? 'Nessuno sa chi li abbia mandati: qualcuno dei vostri vicini ha i granai più pieni del solito.' : d.preso ? `Le guardie lo hanno preso: è <b>Gennarone Manolesta</b>, l'uomo di <b>${esc(g.state.players[d.da].name)}</b>: ${PERSONAGGI.gennarone.pena} anni di prigione per furto, nelle vostre segrete.` : `Uno è stato preso e ha parlato: li mandava <b>${esc(g.state.players[d.da].name)}</b>.`}`);
  }
  return righe.length ? `<div class="dispatches campi">${righe.map(r => `<p>${r}</p>`).join('')}</div>` : '';
}

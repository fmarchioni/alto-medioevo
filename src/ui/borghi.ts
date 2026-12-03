/**
 * I borghi vicini nella Delibera (src/domain/borghi.ts): una carta accanto a comprare, vendere e nutrire, e il suo
 * pannello, dove a ogni borgo che chiede grano si vende, si dona o si presta.
 */
import { ANNATA_LABEL } from '../domain/annate';
import { animoBorgo, BORGHI, genteDalBorgo, type SceltaBorgo } from '../domain/borghi';
import type { Game } from '../domain/turn';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');

export const borghiArt = `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true" data-label="borghi">
  <path d="M2 44 h60" stroke="#6b4a2c" stroke-width="2"/>
  <path d="M6 44 v-12 l7 -6 l7 6 v12z" fill="#b08850"/><path d="M5 32 l8 -7 l8 7" fill="none" stroke="#7a1f2b" stroke-width="2"/>
  <path d="M24 44 v-16 l8 -7 l8 7 v16z" fill="#c9a36a"/><path d="M23 28 l9 -8 l9 8" fill="none" stroke="#7a1f2b" stroke-width="2"/>
  <rect x="30" y="10" width="4" height="12" fill="#8a6b3e"/><path d="M29 10 l3 -4 l3 4z" fill="#7a1f2b"/>
  <path d="M44 44 v-10 l6 -5 l6 5 v10z" fill="#b08850"/><path d="M43 34 l7 -6 l7 6" fill="none" stroke="#7a1f2b" stroke-width="2"/>
  <g fill="#e3bb4f" stroke="#a8801f"><ellipse cx="17" cy="42" rx="4" ry="2"/><ellipse cx="50" cy="42" rx="4" ry="2"/></g>
</svg>`;

/** Borghi che quest'anno chiedono ancora grano. */
export function borghiCheChiedono(g: Game): number {
  const p = g.player;
  return (g.state.scalars.borghi ?? []).filter((r, i) => p.borghi?.[i]?.staccato === undefined && r.misure > r.dato).length;
}

/** La carta dei borghi nella Delibera (vuota senza l'opzione). */
export function borghiCard(g: Game): string {
  if (!g.state.scalars.borghi) return '';
  const k = borghiCheChiedono(g), carestia = (g.state.scalars.borghi ?? []).some((r, i) => r.annata === 'carestia' && r.misure > r.dato && g.player.borghi?.[i]?.staccato === undefined);
  const sub = k ? `${k === 1 ? 'un borgo chiede' : `${k} borghi chiedono`} grano${carestia ? ' · c\'è chi muore di fame' : ''}` : 'nessuno chiede grano';
  return `<button class="action-card${carestia ? ' urgent' : ''}" data-act="tradeMode" data-mode="borghi">${borghiArt}<span class="card-title">I borghi vicini</span><span class="card-sub">${sub}</span></button>`;
}

const ANIMO: Record<ReturnType<typeof animoBorgo>, string> = {
  ostile: 'ostile: si è dato a un altro signore',
  freddo: 'freddo',
  riconoscente: 'riconoscente',
  devoto: 'vi deve la vita',
};

/** Che cosa è successo all'inizio dell'anno: grano reso e aiuti nella carestia. */
function inizio(g: Game): string {
  const ini = g.state.scalars.borghiInizio, bb = g.player.borghi;
  if (!ini || !bb) return '';
  const righe = [
    ...ini.resi.map(x => `${bb[x.borgo].nome} vi ha reso il prestito: ${n(x.qty)} misure.`),
    ...ini.aiuti.map(x => `${bb[x.borgo].nome} non ha dimenticato il vostro grano: vi manda ${n(x.qty)} misure per la carestia.`),
  ];
  return righe.length ? `<div class="dispatches">${righe.map(r => `<p>${r}</p>`).join('')}</div>` : '';
}

/** Il pannello dei borghi. */
export function renderBorghi(g: Game, say: string): string {
  const p = g.player, sc = g.state.scalars, rr = sc.borghi ?? [], bb = p.borghi ?? [];
  const mille = (s: SceltaBorgo) => n(genteDalBorgo(p, 1000, s));
  const righe = bb.map((b, i) => {
    const r = rr[i];
    if (!r) return '';
    const animo = ANIMO[animoBorgo(b, r.abitanti)];
    const testa = `<td>${b.nome}<br><small>${n(r.abitanti)} anime</small></td><td>${ANNATA_LABEL[r.annata]}</td><td>${animo}${b.prestito ? `<br><small>vi deve ${n(b.prestito.qty)} misure</small>` : ''}</td>`;
    if (b.staccato !== undefined) return `<tr class="off">${testa}<td colspan="2"><i>non vi chiede più niente</i></td></tr>`;
    const resta = Math.max(0, r.misure - r.dato), max = Math.min(resta, Math.floor(p.grano));
    if (resta <= 0) return `<tr>${testa}<td>${r.misure ? `avuto ${n(r.dato)} misure` : 'non chiede grano'}</td><td></td></tr>`;
    return `<tr>${testa}<td>chiede <b>${n(resta)}</b> misure${r.dato ? `<br><small>già date ${n(r.dato)}</small>` : ''}</td>
      <td><div class="borgo-dai"><input type="number" name="borgo-${i}" min="0" max="${max}" step="1" value="${max}" inputmode="numeric" aria-label="misure per ${b.nome}" ${max ? '' : 'disabled'}>
        <button data-act="borgo" data-i="${i}" data-scelta="vendi" title="${r.prezzo} scudi ogni mille misure" ${max ? '' : 'disabled'}>Vendete a ${r.prezzo}</button>
        <button data-act="borgo" data-i="${i}" data-scelta="dona" ${max ? '' : 'disabled'}>Donate</button>
        <button data-act="borgo" data-i="${i}" data-scelta="presta" ${max && !b.prestito ? '' : 'disabled'}>Prestate</button></div></td></tr>`;
  }).join('');
  return `${inizio(g)}${say ? `<p class="say">${say}</p>` : ''}
    <table class="ext-table borghi"><thead><tr><th>Borgo</th><th>Annata</th><th>Animo</th><th>Richiesta</th><th>Grano (nel granaio ${n(p.grano)})</th></tr></thead><tbody>${righe}</tbody></table>
    <p class="hint">Il grano dei borghi si macina ai vostri mulini e paga la macina come quello del popolo. Per ogni mille misure vengono a servirvi
      ${mille('vendi')} servi vendendo (con gli scudi al prezzo del borgo), ${mille('dona')} donando (e tanta gratitudine), ${mille('presta')} prestando
      (l'anno che il borgo non è in carestia vi rende un quarto in più). Nelle vostre carestie i borghi riconoscenti vi mandano grano.
      Un borgo in carestia che resta senza niente se lo ricorda: ${BORGHI.rifiuti} rifiuti in ${BORGHI.finestra} anni e si dà a un altro signore.</p>
    <div class="btns"><button data-act="tradeBack" class="ghost">Torna indietro</button></div>`;
}

/** Che cosa dice il consigliere dopo aver dato grano a un borgo. */
export function borgoReaction(nome: string, scelta: SceltaBorgo, qty: number, scudi: number, gente: number): string {
  const g = gente ? `, e ${n(gente)} dei loro vengono a servirvi` : '';
  if (scelta === 'vendi') return `${nome} ha pagato ${n(scudi)} scudi per ${n(qty)} misure${g}.`;
  if (scelta === 'dona') return `${nome} benedice il vostro nome per ${n(qty)} misure${g}.`;
  return `${nome} vi renderà ${n(Math.round(qty * (1 + BORGHI.interesse)))} misure, quando il raccolto glielo permetterà${g}.`;
}

/** Che cosa dice il consigliere aprendo il pannello. */
export function borghiQuestion(g: Game): string {
  const k = borghiCheChiedono(g);
  if (!k) return 'Quest\'anno i borghi hanno di che mangiare: nessuno vi chiede grano.';
  const fame = (g.state.scalars.borghi ?? []).filter((r, i) => r.annata === 'carestia' && r.misure > r.dato && g.player.borghi?.[i]?.staccato === undefined).length;
  return `${k === 1 ? 'Un borgo vi manda' : `${k} borghi vi mandano`} i loro messi a chiedere grano${fame ? `, e ${fame === 1 ? 'uno muore' : `${fame} muoiono`} di fame` : ''}. Che cosa rispondiamo?`;
}

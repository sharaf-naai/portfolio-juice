import gsap from 'gsap';
import { content } from '../content';

/**
 * Scene 2 (changed by Sharaf): the juice wave. A wall of juice with a glossy, rippling crest rises
 * from the bottom and washes the hero away; pulp and bubbles float in it. Its wavy trailing edge
 * drains off the top and reveals the cream features scene, while the bottle is tossed out of it.
 * Two layers: a deep orange back wave leads, the bright juice follows. Only transforms animate.
 * Timings are timeline units from the top of the page; distances in vh.
 */
export const waveConfig = {
  back: { at: 0, duration: 2.3, fromY: 100, toY: -172, crestX: -12 }, // crestX: % of the crest's width
  front: { at: 0.12, duration: 2.4, fromY: 112, toY: -166, crestX: 10 },
  splash: { at: 0.12, span: 0.5 }, // drops burst off the crest from `at` for ~1 unit; each lasts `span`
  hero: { at: 0, duration: 1.1, yPercent: -18, hideAt: 1.15 }, // drifts up, then hides once covered
  pulp: { drift: 40 }, // vh of extra rise for the fastest pulp (parallax inside the juice)
  note: { at: 2.3, duration: 0.6, out: 4.2 },
  /** When scene 3 starts on the shared timeline: the first card arrives as the juice drains. */
  handover: 2.4,
};

// Bits of pulp (rounded sacs) and bubbles, placed by hand inside the front wave: x %, y % of the
// wave's height, size in --u, rotation, and how fast they drift (0..1).
const bits = [
  ['pulp', 8, 22, 2.2, 30, 0.6], ['bubble', 16, 46, 1.6, 0, 1], ['pulp', 27, 14, 1.6, -40, 0.3],
  ['pulp', 38, 58, 2.6, 70, 0.8], ['bubble', 47, 30, 1.1, 0, 0.5], ['pulp', 57, 40, 1.9, -15, 0.9],
  ['bubble', 66, 18, 2.2, 0, 0.7], ['pulp', 74, 52, 1.5, 50, 0.4], ['pulp', 85, 26, 2.4, -60, 1],
  ['bubble', 92, 60, 1.4, 0, 0.6], ['pulp', 21, 70, 1.8, 10, 0.5], ['bubble', 62, 72, 1.8, 0, 0.9],
  ['pulp', 90, 78, 1.7, 35, 0.3], ['bubble', 5, 64, 1.2, 0, 0.8],
] as const;

// Juice drops that burst off the crest: x %, peak height (vh), sideways drift (vh), delay
// (timeline units after splash.at), size in --u.
const drops = [
  [6, 18, -3, 0, 2.4], [11, 26, 2, 0.05, 1.4], [19, 14, -2, 0.3, 3], [24, 30, 3, 0.15, 1.8],
  [31, 20, -4, 0.45, 2.6], [38, 34, 1, 0.1, 1.2], [44, 16, 3, 0.6, 3.2], [50, 28, -2, 0.25, 2],
  [57, 22, 4, 0.5, 2.8], [63, 36, -3, 0.05, 1.5], [69, 18, 2, 0.7, 2.4], [75, 30, -4, 0.35, 1.9],
  [81, 24, 3, 0.2, 3], [87, 32, -1, 0.55, 1.3], [93, 20, 2, 0.4, 2.6], [97, 27, -3, 0.65, 1.7],
  [15, 40, 1, 0.75, 1], [54, 42, -1, 0.8, 1], [84, 38, 2, 0.85, 1.1],
  [3, 24, 2, 0.5, 1.6], [35, 26, 3, 0.9, 2.2], [47, 38, -2, 0.35, 1.1], [72, 44, 1, 0.15, 1.2], [91, 16, -2, 0.95, 2.9],
] as const;

/** The crest is three screens wide (it slides sideways); its swells vary so it reads as liquid. */
const CREST_W = 4320;
const CREST_H = 240;
const SWELLS = [1, 0.55, 1.2, 0.75, 1.05, 0.65]; // amplitude per period, repeating
function crest(h: number, amp: number, period = 480): string {
  let d = `M0 ${h}`;
  for (let x = 0, i = 0; x < CREST_W; x += period, i++) {
    const a = amp * SWELLS[i % SWELLS.length];
    const w = period * (i % 2 ? 0.86 : 1.14); // uneven spacing too
    // steep, narrow peaks and wide, soft troughs: it reads as a splashing swell, not a sine
    d += ` C ${x + w * 0.3} ${h}, ${x + w * 0.38} ${h - a}, ${x + w * 0.5} ${h - a}`;
    d += ` S ${x + w * 0.82} ${h + a * 0.28}, ${x + w} ${h}`;
    x += w - period;
  }
  return d;
}

function body(kind: 'back' | 'front'): string {
  const h = 132;
  const amp = kind === 'back' ? 108 : 96;
  const fill = `${crest(h, amp)} V ${CREST_H} H 0 Z`;
  // Front only: a glossy highlight and a row of foam bubbles riding just under the crest.
  const shine =
    kind === 'front'
      ? `<path class="wave__foam" d="${crest(h + 16, amp * 0.92)}" /><path class="wave__foam wave__foam--small" d="${crest(h + 34, amp * 0.85)}" /><path class="wave__shine" d="${crest(h + 22, amp * 0.9)}" />`
      : '';
  const splash =
    kind === 'front'
      ? `<div class="wave__splash">${drops.map(([x, , , , s]) => `<i class="wave__drop" style="left:${x}%;--s:${s}"></i>`).join('')}</div>`
      : '';
  const pulp =
    kind === 'front'
      ? `<div class="wave__bits">${bits
          .map(([t, x, y, s, r, sp]) => `<i class="wave__${t}" data-speed="${sp}" style="left:${x}%;top:${y}%;--s:${s};rotate:${r}deg"></i>`)
          .join('')}</div>`
      : '';
  return `<div class="wave__body wave__body--${kind}">
    ${splash}
    <svg class="wave__crest" viewBox="0 0 ${CREST_W} ${CREST_H}" preserveAspectRatio="none"><path d="${fill}" />${shine}</svg>
    <div class="wave__fill">${pulp}</div>
    <svg class="wave__crest wave__crest--tail" viewBox="0 0 ${CREST_W} ${CREST_H}" preserveAspectRatio="none"><path d="${fill}" /></svg>
  </div>`;
}

export function renderWave(): string {
  return `
<section class="scene wave" id="wave" aria-hidden="true">
  ${body('back')}
  ${body('front')}
  <p class="note wave__note">${content.wave.note}</p>
</section>`;
}

/** Scenes 1 → 2 on the shared timeline. Returns the time at which scene 3 should start. */
export function addIntro(tl: gsap.core.Timeline): number {
  const c = waveConfig;
  const vh = (n: number) => () => (window.innerHeight * n) / 100;
  tl.addLabel('hero', 0)
    // The hero drifts up under the rising juice and is gone once it's covered.
    .to('.hero', { yPercent: c.hero.yPercent, duration: c.hero.duration, ease: 'none' }, c.hero.at)
    .set('.hero', { autoAlpha: 0 }, c.hero.hideAt);
  for (const k of ['back', 'front'] as const) {
    const w = c[k];
    tl.fromTo(`.wave__body--${k}`, { y: vh(w.fromY) }, { y: vh(w.toY), duration: w.duration, ease: 'none', immediateRender: true }, w.at)
      .fromTo(`.wave__body--${k} .wave__crest`, { xPercent: 0 }, { xPercent: w.crestX, duration: w.duration, ease: 'none', immediateRender: true }, w.at);
  }
  // Pulp and bubbles rise a little faster than the juice they're in.
  gsap.utils.toArray<HTMLElement>('.wave__bits > i').forEach((el) => {
    tl.fromTo(el, { y: 0 }, { y: vh(-c.pulp.drift * parseFloat(el.dataset.speed!)), duration: c.front.duration, ease: 'none', immediateRender: true }, c.front.at);
  });
  addSplash(tl, c.splash.at, c.splash.span);
  tl.fromTo('.wave__note', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: c.note.duration, ease: 'power2.out', immediateRender: true }, c.note.at)
    .to('.wave__note', { autoAlpha: 0, duration: c.note.duration }, c.note.out);
  return c.handover;
}

/**
 * The drops: each one bursts up off the crest, arcs sideways and falls back into the juice.
 * Shared with the phone timeline (mobile.ts), which passes its own start and span.
 */
export function addSplash(tl: gsap.core.Timeline, at: number, span: number, spread = 1): void {
  const vh = (n: number) => () => (window.innerHeight * n) / 100;
  gsap.utils.toArray<HTMLElement>('.wave__drop').forEach((el, i) => {
    const [, peak, dx, delay] = drops[i];
    const t = at + delay * spread;
    tl.fromTo(el, { y: 0, x: 0, scale: 0.3, rotation: dx * 4, autoAlpha: 0 }, { y: vh(-peak), x: vh(dx), scale: 1, rotation: 0, autoAlpha: 1, duration: span * 0.5, ease: 'power2.out', immediateRender: true }, t)
      .to(el, { y: vh(-peak * 0.2), x: vh(dx * 1.8), scale: 0.55, rotation: 180 + dx * 6, duration: span * 0.5, ease: 'power2.in' }, t + span * 0.5)
      .set(el, { autoAlpha: 0 }, t + span);
  });
}

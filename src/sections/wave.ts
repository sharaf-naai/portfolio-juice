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
  back: { at: 0, duration: 2.3, fromY: 100, toY: -150, crestX: -12 }, // crestX: % of the crest's width
  front: { at: 0.12, duration: 2.4, fromY: 112, toY: -145, crestX: 10 },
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

/** The crest is three screens wide (it slides sideways); its swells vary so it reads as liquid. */
const CREST_W = 4320;
const SWELLS = [1, 0.62, 1.25, 0.8, 1.1, 0.7]; // amplitude per period, repeating
function crest(h: number, amp: number, period = 480): string {
  let d = `M0 ${h}`;
  for (let x = 0, i = 0; x < CREST_W; x += period, i++) {
    const a = amp * SWELLS[i % SWELLS.length];
    const w = period * (i % 2 ? 0.9 : 1.1); // uneven spacing too
    d += ` C ${x + w * 0.22} ${h - a}, ${x + w * 0.3} ${h - a}, ${x + w * 0.5} ${h - a}`;
    d += ` S ${x + w * 0.8} ${h + a * 0.35}, ${x + w} ${h}`;
    x += w - period;
  }
  return d;
}

function body(kind: 'back' | 'front'): string {
  const amp = kind === 'back' ? 62 : 52;
  const top = crest(90, amp);
  const fill = `${top} V 180 H 0 Z`;
  const shine = kind === 'front' ? `<path class="wave__shine" d="${crest(108, amp * 0.9)}" />` : '';
  const pulp =
    kind === 'front'
      ? `<div class="wave__bits">${bits
          .map(([t, x, y, s, r, sp]) => `<i class="wave__${t}" data-speed="${sp}" style="left:${x}%;top:${y}%;--s:${s};rotate:${r}deg"></i>`)
          .join('')}</div>`
      : '';
  return `<div class="wave__body wave__body--${kind}">
    <svg class="wave__crest" viewBox="0 0 ${CREST_W} 180" preserveAspectRatio="none"><path d="${fill}" />${shine}</svg>
    <div class="wave__fill">${pulp}</div>
    <svg class="wave__crest wave__crest--tail" viewBox="0 0 ${CREST_W} 180" preserveAspectRatio="none"><path d="${fill}" /></svg>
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
  tl.fromTo('.wave__note', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: c.note.duration, ease: 'power2.out', immediateRender: true }, c.note.at)
    .to('.wave__note', { autoAlpha: 0, duration: c.note.duration }, c.note.out);
  return c.handover;
}

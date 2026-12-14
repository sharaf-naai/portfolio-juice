import { content } from '../content';

/**
 * Scene 2: two crossing ink bands with text on a path.
 * Also scrubs the hero (scene 1) up and away underneath the bands.
 * Distances are in the SVG's 1440×900 viewBox units; timings are timeline units from the top of the page.
 */
export const bandConfig = {
  repeat: 3,
  hero: { at: 0, duration: 2.4 },
  up: { at: 0, duration: 3, fromY: 560, toY: -1080, textFrom: -1400, textTo: -200 },
  down: { at: 0.7, duration: 2.6, fromY: -760, toY: 980, textFrom: -200, textTo: -1400 },
  note: { at: 1.9, duration: 0.6, out: 4.2 },
  /** When scene 3 starts on the shared timeline: the first card arrives as the bands leave. */
  handover: 2.2,
};

export function renderBand(): string {
  const t = content.band.text.repeat(bandConfig.repeat);
  return `
<section class="scene band" id="band" aria-hidden="true">
  <svg class="band__svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <path id="band-up" d="M-200 980 C 200 520, 900 380, 1640 620" />
      <path id="band-down" d="M-200 80 C 400 420, 1000 520, 1640 180" />
    </defs>
    <g class="band__down">
      <use href="#band-down" class="band__stroke" />
      <text class="band__text" dy="0.34em"><textPath href="#band-down" startOffset="0">${t}</textPath></text>
    </g>
    <g class="band__up">
      <use href="#band-up" class="band__stroke" />
      <text class="band__text" dy="0.34em"><textPath href="#band-up" startOffset="0">${t}</textPath></text>
    </g>
  </svg>
  <p class="note band__note">${content.band.note}</p>
</section>`;
}

/** Scenes 1 → 2 on the shared timeline. Returns the time at which scene 3 should start. */
export function addIntro(tl: gsap.core.Timeline): number {
  const c = bandConfig;
  tl.addLabel('hero', 0)
    .to('.hero', { yPercent: -100, duration: c.hero.duration, ease: 'power1.in' }, c.hero.at)
    .fromTo('.band__up', { y: c.up.fromY }, { y: c.up.toY, duration: c.up.duration }, c.up.at)
    .fromTo('.band__up textPath', { attr: { startOffset: c.up.textFrom } }, { attr: { startOffset: c.up.textTo }, duration: c.up.duration }, c.up.at)
    .fromTo('.band__down', { y: c.down.fromY }, { y: c.down.toY, duration: c.down.duration }, c.down.at)
    .fromTo('.band__down textPath', { attr: { startOffset: c.down.textFrom } }, { attr: { startOffset: c.down.textTo }, duration: c.down.duration }, c.down.at)
    .fromTo('.band__note', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: c.note.duration, ease: 'power2.out' }, c.note.at)
    .to('.band__note', { autoAlpha: 0, duration: c.note.duration }, c.note.out);
  return c.handover;
}

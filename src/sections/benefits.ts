import gsap from 'gsap';
import { content } from '../content';
import { benefitIcons, arrowSwoop } from '../icons';

/**
 * Benefits (sub-phase 5e): a scrolling section after the pinned show. Four tiles rise in,
 * tipped a few degrees, and straighten as you scroll (scrubbed). Hero pill "Benefits" leads here.
 */
export const benefitsConfig = {
  title: { fromY: 60 }, // px
  tiles: { fromY: 140, tilt: 4, stagger: 0.12, start: 'top 98%' }, // px, deg; settled once the whole section is on screen
  start: 'top 90%',
  end: 'top 45%',
  scrub: 0.8,
};

export function renderBenefits(): string {
  const b = content.benefits;
  return `
<section class="benefits" id="benefits" aria-labelledby="benefits-title">
  <div class="benefits__head">
    <h2 class="benefits__title" id="benefits-title">${b.title}</h2>
    <p class="note benefits__note">${b.note}${arrowSwoop}</p>
  </div>
  <ul class="benefits__tiles">
    ${b.tiles
      .map(
        (t) => `<li class="benefits__tile">
      <span class="benefits__icon">${benefitIcons[t.icon]}</span>
      <h3 class="display benefits__tile-title">${t.title}</h3>
      <p class="benefits__tile-body">${t.body}</p>
    </li>`,
      )
      .join('')}
  </ul>
</section>`;
}

/** Scrubbed reveal. Call inside the choreography's matchMedia so it is reverted with it. */
export function addBenefits(): void {
  const c = benefitsConfig;
  const st = { trigger: '.benefits', start: c.start, end: c.end, scrub: c.scrub };
  // fromTo, not from: explicit end values, so a refresh can't capture the start state as the end.
  gsap.fromTo('.benefits__head', { y: c.title.fromY, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: st });
  gsap.fromTo(
    '.benefits__tile',
    { y: c.tiles.fromY, rotation: (i) => (i % 2 ? c.tiles.tilt : -c.tiles.tilt), autoAlpha: 0 },
    {
      y: 0,
      rotation: 0,
      autoAlpha: 1,
      ease: 'power2.out',
      stagger: c.tiles.stagger,
      scrollTrigger: { ...st, trigger: '.benefits__tiles', start: c.tiles.start, endTrigger: '.benefits', end: 'bottom bottom' },
    },
  );
}

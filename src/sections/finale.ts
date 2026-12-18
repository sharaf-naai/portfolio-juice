import gsap from 'gsap';
import { bottleImage, content, flavours, type FlavourId } from '../content';
import { arrowRight, arrowSwoop } from '../icons';
import sequences from '../sequences.json';

/**
 * Finale (sub-phase 5g): the three bottles come back together under "What's your flavour?",
 * with a Shop button (opens the shop panel). A pulp bookend to the hero; the page ends here.
 */
export const finaleConfig = {
  order: ['mojito', 'orange', 'grape'] as FlavourId[],
  sideScale: 0.82,
  // Scrubbed while the section scrolls in: the side bottles slide in from far apart, tipped
  // outward; the orange one rises between them.
  reunite: { fromX: 34, fromY: 90, tilt: 14, start: 'top 90%', end: 'top 10%', scrub: 0.8 }, // vw, px, deg
  title: { fromY: 50 },
  fruit: [
    { id: 'slice', x: 12, y: 22, size: 9, rotate: -18, depth: 1.4 },
    { id: 'lime', x: 84, y: 74, size: 10, rotate: 12, depth: 1 },
    { id: 'grape', x: 90, y: 40, size: 8, rotate: 16, depth: 1.8 },
    { id: 'orange', x: 9, y: 72, size: 8, rotate: -6, depth: 1.2 },
  ],
};

const cutouts = sequences.fruit as Record<string, { src: string; width: number; height: number }>;

export function renderFinale(): string {
  const f = content.finale;
  const c = finaleConfig;
  return `
<section class="finale" id="finale" aria-labelledby="finale-title">
  <div class="finale__fruit" aria-hidden="true">
    ${c.fruit
      .filter((fr) => cutouts[fr.id])
      .map((fr) => `<img class="finale__fruit-${fr.id}" src="${cutouts[fr.id].src}" width="${cutouts[fr.id].width}" height="${cutouts[fr.id].height}" alt="" loading="lazy" data-depth="${fr.depth}" style="left:${fr.x}%;top:${fr.y}%;width:calc(var(--u) * ${fr.size});rotate:${fr.rotate}deg" />`)
      .join('')}
  </div>
  <h2 class="finale__title" id="finale-title">${f.title}</h2>
  <p class="note finale__note">${f.note}${arrowSwoop}</p>
  <ul class="finale__bottles">
    ${c.order
      .map(
        (id) => `<li class="finale__bottle finale__bottle--${id}${id === 'orange' ? '' : ' is-side'}" data-side="${c.order.indexOf(id) - 1}">
      <img src="${flavours[id].still}" width="${bottleImage.width}" height="${bottleImage.height}" alt="A bottle of jouci ${flavours[id].name}" loading="lazy" />
    </li>`,
      )
      .join('')}
  </ul>
  <a class="pill pill--ink finale__cta" href="#shop" data-shop=""><span class="arrow">${arrowRight}</span>${f.cta}</a>
  <a class="finale__credit" href="https://www.sharafnaai.dev/projects/jouci">${f.caseStudy}</a>
</section>`;
}

/** Scrubbed reunion. Call inside the choreography's matchMedia so it is reverted with it. */
export function addFinale(): void {
  const r = finaleConfig.reunite;
  const st = { trigger: '.finale', start: r.start, end: r.end, scrub: r.scrub };
  const vw = (n: number) => (window.innerWidth * n) / 100;
  gsap.fromTo('.finale__title, .finale__note', { y: finaleConfig.title.fromY, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: st });
  gsap.utils.toArray<HTMLElement>('.finale__bottle').forEach((el) => {
    const side = parseFloat(el.dataset.side!);
    gsap.fromTo(
      el,
      side ? { x: () => side * vw(r.fromX), rotation: side * r.tilt, autoAlpha: 0 } : { y: r.fromY * 2, autoAlpha: 0 },
      { x: 0, y: 0, rotation: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: { ...st, invalidateOnRefresh: true } },
    );
  });
  // Fruit floats in from below, deeper pieces further (parallax).
  gsap.utils.toArray<HTMLElement>('.finale__fruit img').forEach((el) => {
    gsap.fromTo(el, { y: () => 120 * parseFloat(el.dataset.depth!), autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'none', scrollTrigger: { ...st, invalidateOnRefresh: true } });
  });
  gsap.fromTo('.finale__cta', { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: { ...st, start: 'top 40%', end: 'top 5%' } });
}

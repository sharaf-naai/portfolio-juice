import gsap from 'gsap';
import { bottleImage, content, flavours } from '../content';
import { arrowSwoop } from '../icons';
import sequences from '../sequences.json';

/**
 * Scenes 4 + 5: headline rise and flavour lineup.
 * Added to the stage timeline that features.ts pins. Timings are relative to where scene 4 starts.
 */
export const lineupConfig = {
  sideScale: 0.78,
  overlap: 0.4, // scene 4 starts this long before the last card has left
  headline: { at: 0, duration: 2.6, fromY: 95 }, // vh
  bottle: { at: 2.2, duration: 1.6 },
  sides: { at: 2.6, duration: 1.3, stagger: 0.15, fromY: 60 }, // vh
  sub: { at: 3, duration: 0.6, stagger: 0.18 },
  labels: { at: 3.6, duration: 0.5 },
  fruit: { at: 2.6, duration: 1.8, fromX: 34, fromY: 18 }, // vw / vh, scaled by depth
  hold: 0.8, // still frame at the end of the pin
  idle: { rotate: 10, duration: 5 },
};

/** Cartoon fruit cutouts (scripts/blender/fruit.py, encoded by scripts/encode-frames.mjs). */
const cutouts = sequences.fruit as Record<string, { src: string; width: number; height: number }>;
const fruit = [
  { id: 'orange', depth: 0.6, side: -1 },
  { id: 'slice', depth: 1, side: -1 },
  { id: 'grape', depth: 0.8, side: 1 },
  { id: 'lime', depth: 1.2, side: 1 },
].map((f) => ({ ...f, ...cutouts[f.id] }));

export function renderLineup(): string {
  const l = content.lineup;
  return `
<section class="scene lineup" id="lineup" aria-label="Flavours">
  <h2 class="lineup__headline">${l.headline.map((s) => `<span>${s}</span>`).join('')}</h2>
  <p class="lineup__sub">${l.sub
    .split(' ')
    .map((w) => `<span class="w">${w}</span>`)
    .join(' ')}</p>

  <div class="lineup__fruit" aria-hidden="true">
    ${fruit.map((f) => `<img class="fruit fruit--${f.id}" src="${f.src}" data-depth="${f.depth}" data-side="${f.side}" width="${f.width}" height="${f.height}" alt="" loading="lazy" />`).join('')}
  </div>

  <ul class="lineup__bottles">
    ${l.order
      .map((id) => {
        const fl = flavours[id];
        const side = id !== 'orange';
        return `<li class="lineup__item lineup__item--${id}${side ? ' is-side' : ''}">
        ${fl.label ? `<p class="note lineup__label">${fl.label}${arrowSwoop}</p>` : ''}
        <button class="lineup__bottle" type="button" aria-label="${fl.name}" aria-pressed="false">
          <img src="${fl.still}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" loading="lazy" />
        </button>
      </li>`;
      })
      .join('')}
  </ul>
</section>`;
}

/**
 * Tap (or click) a bottle to highlight it: it lifts and glows and the others step back.
 * Tapping it again, or tapping outside, clears it. CSS does the motion (lineup.css).
 * Delegated on the document, so it survives choreography rebuilds. Call once.
 */
export function bindLineup(): void {
  const list = document.querySelector<HTMLElement>('.lineup__bottles')!;
  const select = (btn: HTMLButtonElement | null) => {
    list.querySelectorAll<HTMLButtonElement>('.lineup__bottle').forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-pressed', String(on));
      b.closest('.lineup__item')!.classList.toggle('is-active', on);
    });
    list.classList.toggle('has-active', !!btn);
  };
  document.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('.lineup__bottle');
    select(btn && btn.getAttribute('aria-pressed') !== 'true' ? btn : null);
  });
}

/** Slow idle rotation on the fruit. Returned paused: the stage plays it while pinned. */
export function lineupIdle(): gsap.core.Animation[] {
  const c = lineupConfig.idle;
  return gsap.utils.toArray<HTMLElement>('.fruit').map((el, i) =>
    gsap.to(el, {
      rotation: `+=${(i % 2 ? -1 : 1) * c.rotate}`,
      duration: c.duration + i,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      paused: true,
    }),
  );
}

/** Scene 4 (headline rise) and scene 5 (lineup), appended to the stage timeline at `at`. */
export function addLineup(tl: gsap.core.Timeline, at: number): void {
  const c = lineupConfig;
  const vw = (n: number) => () => (window.innerWidth * n) / 100;
  const vh = (n: number) => () => (window.innerHeight * n) / 100;

  // Where the travelling bottle must land: the centre slot, measured relative to the stage
  // so the result doesn't depend on scroll position or pinning.
  const bottle = document.querySelector<HTMLElement>('.features__bottle')!;
  const slot = document.querySelector<HTMLElement>('.lineup__item--orange img')!;
  const land = () => {
    const r = slot.getBoundingClientRect();
    const s = (bottle.offsetParent as HTMLElement).getBoundingClientRect();
    return {
      x: r.left + r.width / 2 - s.left - (bottle.offsetLeft + bottle.offsetWidth / 2),
      y: r.top + r.height / 2 - s.top - (bottle.offsetTop + bottle.offsetHeight / 2),
      scale: r.width / bottle.offsetWidth,
    };
  };

  tl.addLabel('rise', at);
  gsap.set('.lineup__item--orange', { autoAlpha: 0 });

  // Scene 4: the headline rises from below, passing behind the bottle, to the top.
  tl.fromTo('.lineup__headline', { y: vh(c.headline.fromY) }, { y: 0, duration: c.headline.duration, ease: 'power1.out', immediateRender: true }, at + c.headline.at);

  // Scene 5: the bottle drops into the lineup, the side bottles rise in to flank it.
  tl.addLabel('lineup', at + c.bottle.at)
    .to('.features__bottle', { x: () => land().x, y: () => land().y, scale: () => land().scale, duration: c.bottle.duration, ease: 'power2.inOut' }, at + c.bottle.at)
    .fromTo('.lineup__item.is-side', { y: vh(c.sides.fromY), autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: c.sides.duration, stagger: c.sides.stagger, ease: 'power2.out', immediateRender: true }, at + c.sides.at)
    .fromTo('.lineup__sub .w', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: c.sub.duration, stagger: c.sub.stagger, ease: 'power2.out', immediateRender: true }, at + c.sub.at)
    .fromTo('.lineup__label', { autoAlpha: 0 }, { autoAlpha: 1, duration: c.labels.duration, immediateRender: true }, at + c.labels.at);

  // Fruit drifts in from the edges; deeper fruit travels further (parallax).
  gsap.utils.toArray<HTMLElement>('.fruit').forEach((el) => {
    const d = parseFloat(el.dataset.depth!);
    const side = parseFloat(el.dataset.side!);
    tl.fromTo(
      el,
      { x: vw(side * c.fruit.fromX * d), y: vh(c.fruit.fromY * d), autoAlpha: 0 },
      { x: 0, y: 0, autoAlpha: 1, duration: c.fruit.duration, ease: 'power2.out', immediateRender: true },
      at + c.fruit.at,
    );
  });

  // Hand over from the travelling bottle to the real (hoverable) lineup bottle.
  const end = at + c.bottle.at + c.bottle.duration;
  tl.set('.lineup__item--orange', { autoAlpha: 1 }, end).set('.features__bottle', { autoAlpha: 0 }, end);
  tl.to({}, { duration: c.hold }, Math.max(end, at + c.labels.at + c.labels.duration));
}

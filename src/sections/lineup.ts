import gsap from 'gsap';
import { bottleImage, content, flavours } from '../content';
import { arrowSwoop } from '../icons';
import sequences from '../sequences.json';
import { SequencePlayer, type SequenceInfo } from '../sequence';

/**
 * The ingredients lineup (sub-phase 5c): the travelling orange bottle drops into the middle,
 * Mojito and Grape rise in beside it. Hover (desktop) or tap a bottle: it lifts, spins once and
 * an ingredient card pops up. Added to the stage timeline that features.ts pins; timings are
 * relative to where this scene starts.
 */
export const lineupConfig = {
  sideScale: 0.78,
  bottle: { at: 0.4, duration: 1.6 },
  title: { at: 1.0, duration: 1.2, fromY: 30 }, // vh  (after the squeeze headline has gone)
  sides: { at: 0.8, duration: 1.3, stagger: 0.15, fromY: 60 }, // vh
  labels: { at: 1.8, duration: 0.5 },
  fruit: { at: 0.8, duration: 1.8, fromX: 34, fromY: 18 }, // vw / vh, scaled by depth
  hold: 0.8, // still frame at the end of the pin
  idle: { rotate: 10, duration: 5 },
  spin: { duration: 1.1, ease: 'power2.inOut' }, // one turn on hover / tap
  // Phones: the lineup is a swipeable slider (bindLineupSlider).
  slider: { start: 'orange', every: 3200, pauseAfterTouch: 7000, active: 0.6 }, // ms, ms, visible fraction
};

/** Cartoon fruit cutouts (scripts/blender/fruit.py, encoded by scripts/encode-frames.mjs). */
const cutouts = sequences.fruit as Record<string, { src: string; width: number; height: number }>;
const fruit = [
  { id: 'orange', depth: 0.6, side: -1 },
  { id: 'slice', depth: 1, side: -1 },
  { id: 'grape', depth: 0.8, side: 1 },
  { id: 'lime', depth: 1.2, side: 1 },
].map((f) => ({ ...f, ...cutouts[f.id] }));

/** Phones show the bottles small: offer the front frame of the small turn as a lighter source. */
function small(id: string): string {
  const info = (sequences.sequences as Record<string, SequenceInfo>)[id];
  const size = info?.sizes.s ? 's' : info?.sizes.m ? 'm' : '';
  if (!info || !size) return '';
  const w = info.sizes[size as 's' | 'm']!;
  return `srcset="/seq/${id}/${size}_000.webp ${w}w, ${flavours[id as 'orange'].still} ${sequences.stills.orange.width}w" sizes="(max-width: 767px) 28vw, 11vw"`;
}

export function renderLineup(): string {
  const l = content.lineup;
  return `
<section class="scene lineup" id="lineup" aria-label="Ingredients">
  <div class="lineup__tints" aria-hidden="true">${l.order.map((id) => `<span class="lineup__tint lineup__tint--${id}"></span>`).join('')}</div>
  <h2 class="lineup__title">${l.title}</h2>
  <p class="note lineup__hint"><span class="lineup__hint-wide">${l.hint}</span><span class="lineup__hint-phone">${l.hintPhone}</span></p>

  <div class="lineup__fruit" aria-hidden="true">
    ${fruit.map((f) => `<img class="fruit fruit--${f.id}" src="${f.src}" data-depth="${f.depth}" data-side="${f.side}" width="${f.width}" height="${f.height}" alt="" loading="lazy" />`).join('')}
  </div>

  <ul class="lineup__bottles">
    ${l.order
      .map((id) => {
        const fl = flavours[id];
        const side = id !== 'orange';
        return `<li class="lineup__item lineup__item--${id}${side ? ' is-side' : ''}" data-flavour="${id}">
        ${fl.label ? `<p class="note lineup__label"><span>${fl.label}${arrowSwoop}</span></p>` : ''}
        <div class="lineup__card" id="card-${id}" role="note">
          <h3 class="display lineup__card-name">${fl.name}</h3>
          <p class="lineup__card-list">${fl.ingredients}</p>
          <p class="lineup__card-facts">
            <span><strong>${fl.kcal}</strong> ${l.card.kcal}</span>
            <span><strong>${fl.vitC}%</strong> ${l.card.vitC}</span>
          </p>
          <p class="lineup__card-per">${l.card.per}</p>
        </div>
        <button class="lineup__bottle" type="button" aria-label="${fl.name}" aria-pressed="false" aria-describedby="card-${id}">
          <img src="${fl.still}" ${small(id)} width="${bottleImage.width}" height="${bottleImage.height}" alt="" loading="lazy" />
          <canvas class="lineup__spin" width="${bottleImage.width}" height="${bottleImage.height}" aria-hidden="true"></canvas>
        </button>
      </li>`;
      })
      .join('')}
  </ul>
  <div class="lineup__dots">${l.order.map((id) => `<button type="button" data-flavour="${id}" aria-label="${l.slide} ${flavours[id].name}"></button>`).join('')}</div>
</section>`;
}

// One spin player per flavour, created on first use. Orange reuses the big turn frames (already
// loaded by the features scene); the others have small frames of their own.
const spinners: Record<string, { player: SequencePlayer; turn: { p: number } }> = {};

function spin(item: HTMLElement) {
  const id = item.dataset.flavour!;
  const info = (sequences.sequences as Record<string, SequenceInfo>)[id];
  if (!info) return; // not rendered yet: the still just lifts
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // the card still pops
  let s = spinners[id];
  if (!s) {
    const canvas = item.querySelector<HTMLCanvasElement>('.lineup__spin')!;
    const player = new SequencePlayer(canvas, info, canvas, { lazy: true, size: info.sizes.d ? undefined : 's' });
    player.start();
    player.ready(1 / info.count).then(() => item.classList.add('can-spin'));
    s = spinners[id] = { player, turn: { p: 0 } };
  }
  const c = lineupConfig.spin;
  const { player, turn } = s;
  gsap.to(turn, { p: Math.floor(turn.p) + 1, duration: c.duration, ease: c.ease, overwrite: true, onUpdate: () => player.setProgress(turn.p) });
}

/** Selects a bottle (or none): lift, card, spin, and the scene's creamy flavour wash. */
function select(btn: HTMLButtonElement | null) {
  const list = document.querySelector<HTMLElement>('.lineup__bottles')!;
  list.querySelectorAll<HTMLButtonElement>('.lineup__bottle').forEach((b) => {
    const on = b === btn;
    b.setAttribute('aria-pressed', String(on));
    b.closest('.lineup__item')!.classList.toggle('is-active', on);
  });
  list.classList.toggle('has-active', !!btn);
  const scene = document.querySelector<HTMLElement>('.lineup')!;
  const item = btn?.closest<HTMLElement>('.lineup__item');
  if (item) {
    scene.dataset.tint = item.dataset.flavour;
    if (!slider) spin(item); // phones: no spin, so the big turn frames never download there
  } else delete scene.dataset.tint;
  document.querySelectorAll<HTMLElement>('.lineup__dots button').forEach((d) => d.setAttribute('aria-current', String(d.dataset.flavour === item?.dataset.flavour)));
}

/** Drops the selection (and its wash) when the stage scrolls back out of the lineup. */
export function deselectLineup(): void {
  if (document.querySelector('.lineup')?.hasAttribute('data-tint')) select(null);
}

/**
 * Hover (desktop) or tap a bottle: it lifts, glows and spins, and its ingredient card pops up;
 * a tapped bottle stays chosen and the others step back. Tapping it again, or outside, clears it.
 * CSS does the lift and the card (lineup.css). Delegated, so it survives rebuilds. Call once.
 */
export function bindLineup(): void {
  const list = document.querySelector<HTMLElement>('.lineup__bottles')!;
  document.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('.lineup__bottle');
    if (slider) {
      // Phones: the centred bottle is the chosen one; tapping another (or a dot) slides to it.
      const id = (btn?.closest<HTMLElement>('.lineup__item') ?? (e.target as Element).closest<HTMLElement>('.lineup__dots button'))?.dataset.flavour;
      if (id) slider.go(id);
      return;
    }
    select(btn && btn.getAttribute('aria-pressed') !== 'true' ? btn : null);
  });
  if (window.matchMedia('(hover: hover)').matches) {
    list.querySelectorAll<HTMLElement>('.lineup__item').forEach((item) =>
      item.querySelector('.lineup__bottle')!.addEventListener('mouseenter', () => spin(item)),
    );
  }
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

/** The ingredients lineup, appended to the stage timeline at `at`. */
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

  gsap.set('.lineup__item--orange', { autoAlpha: 0 });

  // The title rises in; the bottle drops into the lineup, the side bottles rise in to flank it.
  tl.fromTo('.lineup__title', { y: vh(c.title.fromY), autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: c.title.duration, ease: 'power2.out', immediateRender: true }, at + c.title.at);
  tl.addLabel('lineup', at + c.bottle.at)
    .to('.features__bottle', { x: () => land().x, y: () => land().y, scale: () => land().scale, duration: c.bottle.duration, ease: 'power2.inOut' }, at + c.bottle.at)
    .fromTo('.lineup__item.is-side', { y: vh(c.sides.fromY), autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: c.sides.duration, stagger: c.sides.stagger, ease: 'power2.out', immediateRender: true }, at + c.sides.at)
    .fromTo('.lineup__label, .lineup__hint', { autoAlpha: 0 }, { autoAlpha: 1, duration: c.labels.duration, immediateRender: true }, at + c.labels.at);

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
  // Everything has landed: the "Ingredients" pill scrolls here, past the zoom before it.
  const settled = Math.max(end, at + c.labels.at + c.labels.duration, at + c.fruit.at + c.fruit.duration);
  tl.addLabel('lineupSettled', settled).to({}, { duration: c.hold }, settled);
}

/** The phone slider while it's set up (bindLineupSlider), so taps slide instead of toggling. */
let slider: { go: (id: string) => void } | null = null;

/**
 * Phones: the lineup becomes a swipeable slider, one big bottle per slide (CSS scroll-snap).
 * The centred bottle is the chosen one: its ingredient card shows and the scene washes to its
 * flavour. It moves on by itself while the scene is on screen, pausing after any touch; never
 * with reduced motion. Returns the cleanup.
 */
export function bindLineupSlider(): () => void {
  const c = lineupConfig.slider;
  const list = document.querySelector<HTMLElement>('.lineup__bottles')!;
  const items = Array.from(list.querySelectorAll<HTMLElement>('.lineup__item'));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = -1;
  let touchedAt = -Infinity;
  let inView = false;

  const left = (item: HTMLElement) => item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
  const go = (id: string, smooth = !still) => {
    const item = items.find((it) => it.dataset.flavour === id);
    if (item) list.scrollTo({ left: left(item), behavior: smooth ? 'smooth' : 'auto' });
  };
  slider = { go: (id) => ((touchedAt = performance.now()), go(id)) };

  // Whichever slide is mostly in view is the chosen one.
  const pick = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.intersectionRatio < c.active) return;
        const i = items.indexOf(e.target as HTMLElement);
        if (i === current) return;
        current = i;
        select(items[i].querySelector<HTMLButtonElement>('.lineup__bottle'));
      }),
    { root: list, threshold: [c.active] },
  );
  items.forEach((it) => pick.observe(it));

  // Auto-advance only while the scene is on screen.
  const seen = new IntersectionObserver(([e]) => (inView = e.isIntersecting), { threshold: 0.4 });
  seen.observe(list);
  const touched = () => (touchedAt = performance.now());
  list.addEventListener('pointerdown', touched, { passive: true });
  list.addEventListener('touchstart', touched, { passive: true });
  list.addEventListener('wheel', touched, { passive: true });
  const timer = still
    ? 0
    : window.setInterval(() => {
        if (!inView || document.hidden || performance.now() - touchedAt < c.pauseAfterTouch) return;
        go(items[(Math.max(current, 0) + 1) % items.length].dataset.flavour!);
      }, c.every);

  requestAnimationFrame(() => go(c.start, false));

  return () => {
    slider = null;
    pick.disconnect();
    seen.disconnect();
    clearInterval(timer);
    list.removeEventListener('pointerdown', touched);
    list.removeEventListener('touchstart', touched);
    list.removeEventListener('wheel', touched);
    list.scrollLeft = 0;
    select(null);
  };
}

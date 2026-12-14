import gsap from 'gsap';
import { content, flavours } from '../content';
import { star, arrowRight, arrowSwoop } from '../icons';

/**
 * Reviews (sub-phase 5f): a row of review cards you can drag (mouse), swipe (touch), scroll
 * sideways (trackpad) or step through with the arrow buttons. Hero pill "Reviews" leads here.
 */
export const reviewsConfig = {
  tilt: [-2, 1.5, -1, 2, -1.5, 1], // deg per card, cycled: hand-placed, not a grid
  reveal: { fromX: 30, fromY: 60, stagger: 0.08, start: 'top 85%', end: 'top 30%', scrub: 0.8 }, // vw, px
  dragThreshold: 6, // px of movement before a press counts as a drag (and swallows the click)
};

export function renderReviews(): string {
  const r = content.reviews;
  const t = reviewsConfig.tilt;
  return `
<section class="reviews" id="reviews" aria-labelledby="reviews-title">
  <div class="reviews__head">
    <h2 class="reviews__title" id="reviews-title">${r.title}</h2>
    <p class="note reviews__hint" aria-hidden="true">${r.hint}${arrowSwoop}</p>
    <div class="reviews__nav">
      <button class="reviews__btn reviews__btn--prev" type="button" aria-label="${r.prev}">${arrowRight}</button>
      <button class="reviews__btn" type="button" aria-label="${r.next}">${arrowRight}</button>
    </div>
  </div>
  <ul class="reviews__track" tabindex="0" aria-label="${r.title}">
    ${r.items
      .map(
        (it, i) => `<li class="review review--${it.flavour}" style="--tilt:${t[i % t.length]}deg">
      <p class="review__stars" role="img" aria-label="${r.stars(it.stars)}">${Array.from({ length: 5 }, (_, k) => `<span class="${k < it.stars ? 'on' : ''}">${star}</span>`).join('')}</p>
      <blockquote class="review__quote">“${it.quote}”</blockquote>
      <p class="review__who"><span><strong>${it.name}</strong>, ${it.city}</span><span class="review__flavour">${flavours[it.flavour].name}</span></p>
    </li>`,
      )
      .join('')}
  </ul>
  <p class="reviews__disclaimer">${r.disclaimer}</p>
</section>`;
}

/** Drag-to-scroll for mouse users, plus the arrow buttons. Touch and trackpads scroll natively. */
export function bindReviews(): void {
  const track = document.querySelector<HTMLElement>('.reviews__track');
  if (!track) return;
  const step = () => (track.querySelector<HTMLElement>('.review')?.offsetWidth ?? 300) + 24;
  document.querySelectorAll<HTMLButtonElement>('.reviews__btn').forEach((btn) =>
    btn.addEventListener('click', () => track.scrollBy({ left: btn.classList.contains('reviews__btn--prev') ? -step() : step(), behavior: 'smooth' })),
  );
  const sync = () => {
    const [prev, next] = document.querySelectorAll<HTMLButtonElement>('.reviews__btn');
    prev.disabled = track.scrollLeft < 4;
    next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 4;
  };
  track.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  sync();

  let startX = 0, startLeft = 0, dragging = false, moved = false;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startLeft = track.scrollLeft;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) < reviewsConfig.dragThreshold) return;
    if (!moved) {
      moved = true;
      track.classList.add('is-dragging'); // turns snapping off while the hand is on it
      track.setPointerCapture?.(e.pointerId);
    }
    track.scrollLeft = startLeft - dx;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('is-dragging');
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  // A drag isn't a click.
  track.addEventListener('click', (e) => moved && (e.preventDefault(), e.stopPropagation()), true);
}

/** Scrubbed entrance. Call inside the choreography's matchMedia so it is reverted with it. */
export function addReviews(): void {
  const c = reviewsConfig.reveal;
  const st = { trigger: '.reviews', start: c.start, end: c.end, scrub: c.scrub };
  gsap.fromTo('.reviews__head', { y: c.fromY, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: st });
  gsap.fromTo(
    '.review',
    { x: () => (window.innerWidth * c.fromX) / 100, autoAlpha: 0 },
    { x: 0, autoAlpha: 1, ease: 'power2.out', stagger: c.stagger, scrollTrigger: st },
  );
}

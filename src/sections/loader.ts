import gsap from 'gsap';
import { wordmark } from '../icons';

/**
 * Scene 0: loader (not scroll-driven). An ink dot on pulp stretches and the `jouci` wordmark
 * draws out of it letter by letter; then the wordmark flies up to its place in the hero while
 * the hero content comes in. It leaves only once the page is ready (or at the timeout).
 */
export const loaderConfig = {
  dot: { pop: 0.25, stretch: 0.3, stretchX: 9 }, // s; how far the dot stretches (× its width)
  letters: { at: 0.4, stagger: 0.06, draw: 0.4, rise: 0.55, fromY: 26, fromScale: 0.35 },
  dots: { at: 0.5, duration: 0.35 }, // the dots on the j and the i pop in last (from letters.at)
  readyFraction: 0.25, // of the bottle's frames
  timeout: 2.5, // s from boot: continue anyway
  handoff: { duration: 0.9, fade: 0.5, ease: 'power3.inOut' },
};

export function renderLoader(): string {
  return `<div class="loader" aria-hidden="true">
  <div class="loader__bg"></div>
  <div class="loader__mark">
    <span class="loader__dot"></span>
    ${wordmark('wordmark loader__wordmark')}
  </div>
</div>`;
}

/**
 * Plays the loader. `ready` resolves when the hero can show (hero still and early frames);
 * `onHandoff` starts the hero's own intro as the wordmark flies into place.
 */
export function playLoader(ready: Promise<unknown>, onHandoff: () => void): Promise<void> {
  const c = loaderConfig;
  const loader = document.querySelector<HTMLElement>('.loader')!;
  const mark = loader.querySelector<SVGSVGElement>('.loader__wordmark')!;
  const heroMark = document.querySelector<SVGSVGElement>('.hero__wordmark')!;
  const strokes = gsap.utils.toArray<SVGGeometryElement>(mark.querySelectorAll('.wm-l > :not(.wm-dot)'));

  gsap.set(heroMark, { autoAlpha: 0 });
  loader.classList.add('is-live');
  strokes.forEach((s) => {
    const len = s.getTotalLength();
    gsap.set(s, { strokeDasharray: len, strokeDashoffset: len });
  });

  const intro = gsap
    .timeline()
    .from('.loader__dot', { scale: 0, duration: c.dot.pop, ease: 'back.out(3)' })
    .to('.loader__dot', { scaleX: c.dot.stretchX, scaleY: 0.6, duration: c.dot.stretch, ease: 'power2.inOut' })
    .to('.loader__dot', { scaleX: 0, autoAlpha: 0, duration: c.dot.stretch, ease: 'power2.in' }, c.letters.at)
    .from(mark.querySelectorAll('.wm-l'), {
      y: c.letters.fromY,
      scale: c.letters.fromScale,
      transformOrigin: '50% 100%',
      duration: c.letters.rise,
      stagger: c.letters.stagger,
      ease: 'back.out(2.2)',
    }, c.letters.at)
    .to(strokes, { strokeDashoffset: 0, duration: c.letters.draw, stagger: c.letters.stagger, ease: 'power2.out' }, c.letters.at)
    .from(mark.querySelectorAll('.wm-dot'), { scale: 0, transformOrigin: '50% 50%', duration: c.dots.duration, stagger: 0.1, ease: 'back.out(4)' }, c.letters.at + c.dots.at);

  // Reduced motion: the wordmark just appears, then the loader fades away (no drawing, no flight).
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    intro.progress(1).kill();
    return Promise.race([ready, new Promise((r) => setTimeout(r, c.timeout * 1000))]).then(
      () =>
        new Promise<void>((done) => {
          onHandoff();
          gsap.set(heroMark, { autoAlpha: 1 });
          gsap.to(loader, { autoAlpha: 0, duration: c.handoff.fade, onComplete: () => (loader.remove(), done()) });
        }),
    );
  }

  const timeout = new Promise((r) => setTimeout(r, c.timeout * 1000));
  const drawn = new Promise((r) => intro.eventCallback('onComplete', r));

  return Promise.all([drawn, Promise.race([ready, timeout])]).then(
    () =>
      new Promise<void>((done) => {
        // Fly the wordmark onto the hero's (FLIP); if the page opened scrolled down, just fade.
        const from = mark.getBoundingClientRect();
        const to = heroMark.getBoundingClientRect();
        const onScreen = to.bottom > 0 && to.top < window.innerHeight;
        const h = c.handoff;
        const tl = gsap.timeline({
          onComplete: () => {
            gsap.set(heroMark, { autoAlpha: 1 });
            loader.remove();
            done();
          },
        });
        if (onScreen) {
          tl.to(mark, {
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
            scale: to.width / from.width,
            duration: h.duration,
            ease: h.ease,
          });
        }
        tl.to('.loader__bg', { autoAlpha: 0, duration: h.fade }, onScreen ? h.duration * 0.35 : 0)
          .to(mark, { autoAlpha: onScreen ? 1 : 0, duration: h.fade }, onScreen ? h.duration * 0.35 : 0)
          .call(onHandoff, [], onScreen ? h.duration * 0.3 : 0);
      }),
  );
}

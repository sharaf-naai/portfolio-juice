import gsap from 'gsap';
import { addSplash } from './wave';

import { turnBottle } from './features';

/**
 * Phones (< 768 px, motion allowed): every scene keeps its idea in a lighter, stacked form.
 * - Juice wave: rises through its section as you scroll past, pulp drifting inside it.
 * - Features: pinned; the bottle turns once while the four cards come up one at a time, full
 *   width under it (no alternating sides), and the wavy line draws itself.
 * - Headline and lineup rise in; benefits, reviews and the finale use their own reveals.
 * The travelling bottle (the toss, the zoom) stays a desktop scene: here the hero keeps its own
 * bottle and the features bottle turns in place.
 */
export const mobileConfig = {
  scrub: 0.6,
  features: {
    pin: 3.4, // viewport heights of scroll while pinned
    gap: 1, // timeline units, card start to card start
    in: 0.45,
    hold: 0.35,
    out: 0.3,
    inY: 45, // vh
    outY: -6, // vh
    tilt: 4, // deg while sliding in
    tail: 0.3, // after the last card
  },
  squeeze: { fromY: 80, fromScale: 0.9 }, // px
  lineup: { fromY: 140, stagger: 0.12, fruitX: 30 }, // px, vw
};

export function addMobile(): void {
  const c = mobileConfig;

  // Juice wave: both layers rise through the section while it scrolls past.
  const wave = { trigger: '.wave', start: 'top bottom', end: 'bottom top', scrub: c.scrub };
  const vhm = (n: number) => () => (window.innerHeight * n) / 100;
  gsap.fromTo('.wave__body--back', { y: vhm(8) }, { y: vhm(-30), ease: 'none', scrollTrigger: { ...wave, invalidateOnRefresh: true } });
  gsap.fromTo('.wave__body--front', { y: vhm(16) }, { y: vhm(-20), ease: 'none', scrollTrigger: { ...wave, invalidateOnRefresh: true } });
  gsap.fromTo('.wave__body--back .wave__crest', { xPercent: 0 }, { xPercent: -18, ease: 'none', scrollTrigger: wave });
  gsap.fromTo('.wave__body--front .wave__crest', { xPercent: 0 }, { xPercent: 14, ease: 'none', scrollTrigger: wave });
  addSplash(gsap.timeline({ scrollTrigger: { ...wave, end: 'center top' } }), 0, 0.35, 0.7);
  gsap.fromTo('.wave__note', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, ease: 'power2.out', scrollTrigger: { ...wave, start: 'top 60%', end: 'top 20%' } });

  // Features: pinned, the bottle turns while the cards pass one at a time.
  const f = c.features;
  const vh = (n: number) => () => (window.innerHeight * n) / 100;
  const cards = gsap.utils.toArray<HTMLElement>('.card');
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.features',
      start: 'top top',
      end: () => `+=${window.innerHeight * f.pin}`,
      pin: true,
      scrub: c.scrub,
      invalidateOnRefresh: true,
    },
  });
  const total = (cards.length - 1) * f.gap + f.in + f.hold + f.out + f.tail;
  const turn = { p: 0 };
  tl.fromTo(turn, { p: 0 }, { p: 1, duration: total, onUpdate: () => turnBottle(turn.p), immediateRender: true }, 0)
    .fromTo('.features__wave path', { strokeDashoffset: 1000, strokeDasharray: 1000 }, { strokeDashoffset: 0, duration: total }, 0)
    .fromTo('.features__note', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0.2);
  cards.forEach((card, i) => {
    const t = i * f.gap;
    tl.fromTo(card, { y: vh(f.inY), rotation: f.tilt, autoAlpha: 0 }, { y: 0, rotation: 0, autoAlpha: 1, duration: f.in, ease: 'power2.out', immediateRender: true }, t);
    if (i < cards.length - 1) tl.to(card, { y: vh(f.outY), autoAlpha: 0, duration: f.out, ease: 'power2.in' }, t + f.in + f.hold);
  });

  // Headline rise.
  const sq = c.squeeze;
  gsap.fromTo('.squeeze__headline', { y: sq.fromY, scale: sq.fromScale, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, ease: 'power2.out', scrollTrigger: { trigger: '.squeeze', start: 'top 85%', end: 'top 35%', scrub: c.scrub } });

  // Lineup: the bottles rise in (orange first), labels and fruit follow.
  const l = c.lineup;
  const ln = { trigger: '.lineup', start: 'top 80%', end: 'top 15%', scrub: c.scrub };
  gsap.fromTo('.lineup__title, .lineup__hint', { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: ln });
  gsap.fromTo(['.lineup__item--orange', '.lineup__item.is-side'], { y: l.fromY, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', stagger: l.stagger, scrollTrigger: ln });
  gsap.fromTo('.lineup__label', { autoAlpha: 0 }, { autoAlpha: 1, scrollTrigger: { ...ln, start: 'top 40%', end: 'top 15%' } });
  gsap.utils.toArray<HTMLElement>('.lineup .fruit').forEach((el) => {
    const side = parseFloat(el.dataset.side!);
    gsap.fromTo(el, { x: () => (side * window.innerWidth * l.fruitX) / 100, autoAlpha: 0 }, { x: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: { ...ln, invalidateOnRefresh: true } });
  });
}

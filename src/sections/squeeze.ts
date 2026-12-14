import { content } from '../content';

/**
 * Scene 4 (sub-phase 5d): after the last feature card the bottle, facing front, zooms in until
 * the stretch from the label's `jouci` up to the lid fills about two thirds of the screen, while
 * "Squeezed, just the way you like it." rises big behind it. Then it zooms back out and lands in
 * the lineup (lineup.ts). Timings are relative to where this scene starts.
 */
export const squeezeConfig = {
  overlap: 0.3, // starts this long before the last feature card has left
  // The part of the bottle to show, as fractions of its image height (0 = top of the lid):
  // the lid down to just under the label's `jouci`. It fills `fill` of the screen height and sits
  // on the bottom edge, so the rest of the bottle is out of frame.
  frame: { top: 0.018, bottom: 0.665 }, // measured on the still: wordmark 0.60–0.64, plus the j's tail
  fill: 0.8, // of the viewport height
  zoom: { in: 1.6, hold: 1.3, ease: 'power2.inOut' },
  headline: { at: 0.15, rise: 1.6, fromY: 60, out: 0.6, outY: -30 }, // vh
  hd: { at: 0.9, duration: 0.5 }, // the sharp, double-resolution still fades in while zoomed
};

export function renderSqueeze(): string {
  return `
<section class="scene squeeze" aria-label="Squeezed, just the way you like it">
  <h2 class="squeeze__headline">${content.lineup.headline.map((s) => `<span>${s}</span>`).join('')}</h2>
</section>`;
}

/** Adds the zoom to the stage timeline at `at`; returns when the zoom-out (the lineup landing) starts. */
export function addSqueeze(tl: gsap.core.Timeline, at: number): number {
  const c = squeezeConfig;
  const vh = (n: number) => () => (window.innerHeight * n) / 100;
  const bottle = document.querySelector<HTMLElement>('.features__bottle')!;
  // Scale so the framed part fills `fill` of the screen, then shift it so its bottom sits on the
  // screen's bottom edge (the bottle is centred on screen and scales about its centre).
  const scale = () => (window.innerHeight * c.fill) / ((c.frame.bottom - c.frame.top) * bottle.offsetHeight);
  const shiftY = () => window.innerHeight / 2 - (c.frame.bottom - 0.5) * bottle.offsetHeight * scale();

  const zoomOut = at + c.zoom.in + c.zoom.hold;
  tl.addLabel('squeeze', at)
    .to(bottle, { x: 0, y: shiftY, scale, duration: c.zoom.in, ease: c.zoom.ease }, at)
    .fromTo('.squeeze__headline', { y: vh(c.headline.fromY), autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: c.headline.rise, ease: 'power2.out', immediateRender: true }, at + c.headline.at)
    .to('.squeeze__headline', { y: vh(c.headline.outY), autoAlpha: 0, duration: c.headline.out, ease: 'power2.in' }, zoomOut)
    .fromTo('.bottle__hd', { autoAlpha: 0 }, { autoAlpha: 1, duration: c.hd.duration, immediateRender: true }, at + c.hd.at)
    .to('.bottle__hd', { autoAlpha: 0, duration: c.hd.duration }, zoomOut);
  return zoomOut;
}

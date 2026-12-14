import '@fontsource/anton/latin-400.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/manrope/latin-800.css';
import '@fontsource/caveat/latin-500.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/hero.css';
import './styles/wave.css';
import './styles/features.css';
import './styles/lineup.css';
import './styles/loader.css';
import './styles/shop.css';
import './styles/squeeze.css';
import './styles/benefits.css';
import './styles/reviews.css';
import './styles/finale.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { renderHero, heroIntro, heroIdle } from './sections/hero';
import { renderWave, addIntro } from './sections/wave';
import { renderFeatures, addFeatures, mountBottle, featuresConfig } from './sections/features';
import { bottleImage } from './content';
import { renderLineup, lineupIdle, bindLineup, bindLineupSlider, deselectLineup } from './sections/lineup';
import { renderSqueeze } from './sections/squeeze';
import { renderBenefits, addBenefits } from './sections/benefits';
import { renderReviews, addReviews, bindReviews } from './sections/reviews';
import { renderFinale, addFinale } from './sections/finale';
import { addMobile } from './sections/mobile';
import { renderLoader, playLoader, loaderConfig } from './sections/loader';
import { renderShop, bindShop } from './sections/shop';

gsap.registerPlugin(ScrollTrigger);

/** Global motion settings. Section timings live in each section's config. */
const motionConfig = {
  lenis: { lerp: 0.1, wheelMultiplier: 1 },
  resizeDebounce: 200, // ms
  scrollPerUnit: 0.55, // viewport heights of scroll per timeline unit: sets the overall pace
  scrub: 0.8,
  /** The full pinned choreography (one stage, the travelling bottle) runs only here. */
  choreography: '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
  /** Phones: a lighter, stacked choreography (mobile.ts). */
  phone: '(max-width: 767px) and (prefers-reduced-motion: no-preference)',
  /** No scrub, no flying: sections cross-fade in (base.css) and the bottle shows one frame. */
  reduced: '(prefers-reduced-motion: reduce)',
};

// Every bottle image shares one crop: CSS sizes bottles from its aspect ratio.
document.documentElement.style.setProperty('--bottle-h', String(bottleImage.height / bottleImage.width));

// Every scene is stacked in one pinned layer and choreographed on one timeline.
const app = document.getElementById('app')!;
app.innerHTML = `<div class="show" id="show">${renderHero()}${renderWave()}${renderFeatures()}${renderSqueeze()}${renderLineup()}</div>${renderBenefits()}${renderReviews()}${renderFinale()}${renderShop()}${renderLoader()}`;

// --- Smooth scroll, driven by GSAP's ticker so Lenis and ScrollTrigger share one rAF.
// Reduced motion: native, unsmoothed scrolling and instant jumps.
// Smooth wheel scrolling on big screens only: phones and reduced motion scroll natively.
const lenis = new Lenis({ ...motionConfig.lenis, autoRaf: false, smoothWheel: window.matchMedia(motionConfig.choreography).matches });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

// We refresh on resize ourselves (debounced, below), so ScrollTrigger doesn't also do it.
ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load' });

// --- Choreography. Everything created inside build() is reverted by mm.revert().
let mm: gsap.MatchMedia;
let show: ScrollTrigger | undefined;

function build() {
  mm = gsap.matchMedia();
  mm.add(motionConfig.choreography, () => {
    // One bottle travels through every scene: it stands in for the hero's own bottle image,
    // which stays in the layout as the slot the travelling bottle is measured from.
    gsap.set('.hero__bottle', { autoAlpha: 0 });
    const heroFloat = heroIdle();
    const fruitIdle = lineupIdle();
    let lineupAt = Infinity;

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '#show',
        start: 'top top',
        end: () => `+=${tl.duration() * motionConfig.scrollPerUnit * window.innerHeight}`,
        pin: true,
        scrub: motionConfig.scrub,
        invalidateOnRefresh: true,
        // Idle loops only run while their scene is on screen.
        onUpdate: (self) => {
          const t = tl.time();
          const { flight, floatFade } = featuresConfig.bottle;
          const float = gsap.utils.clamp(0, 1, 1 - (t - flight.at) / floatFade);
          toggle(heroFloat.tween, float > 0);
          heroFloat.fade(float);
          fruitIdle.forEach((a) => toggle(a, t > lineupAt));
          // The wash belongs to the lineup only. Scroll position, not the (lagging, scrubbed) time,
          // so a big jump back still clears it.
          if (self.progress * tl.duration() < lineupAt) deselectLineup();
        },
      },
    });

    addFeatures(tl, addIntro(tl));
    addBenefits();
    addReviews();
    addFinale();
    lineupAt = tl.labels.lineup;
    heroFloat.tween.play();
    show = tl.scrollTrigger;
    return () => {
      show = undefined;
      heroFloat.tween.kill();
      gsap.set('.bottle__float', { clearProps: 'transform' }); // quickSetter writes aren't reverted
    };
  });
}

function buildPhone() {
  mm.add(motionConfig.phone, () => addMobile());
  mm.add('(max-width: 767px)', () => bindLineupSlider()); // with or without reduced motion
}

function toggle(a: gsap.core.Animation, on: boolean) {
  if (on === a.paused()) a.paused(!on);
}

const reduced = window.matchMedia(motionConfig.reduced).matches;
// Only the big-screen choreography turns the bottle; everywhere else one still frame loads.
const player = mountBottle(!window.matchMedia(motionConfig.choreography).matches);
build();
buildPhone();
bindLineup();
bindReviews();
bindShop({ onOpen: () => lenis.stop(), onClose: () => lenis.start() });
const intro = heroIntro(); // sets the hero's start state now, plays as the loader hands over

// The loader waits for the hero still and, where the bottle turns on scroll, its first frames.
lenis.stop();
const heroStill = document.querySelector<HTMLImageElement>('.hero__bottle img')!;
const ready = Promise.all([
  heroStill.decode().catch(() => undefined),
  player && window.matchMedia(motionConfig.choreography).matches ? player.ready(loaderConfig.readyFraction) : undefined,
]);
playLoader(ready, () => intro.play()).then(() => lenis.start());
document.fonts.ready.then(() => ScrollTrigger.refresh());

let lastWidth = window.innerWidth;
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    // Height-only changes are mobile URL bars: ignore them.
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    mm.revert();
    ScrollTrigger.getAll().forEach((st) => st.kill());
    build();
    buildPhone();
    ScrollTrigger.refresh();
  }, motionConfig.resizeDebounce);
});

// --- In-page links. Targets inside a pinned stage map to timeline labels, not element offsets.
const anchorLabels: Record<string, string> = { features: 'features', lineup: 'lineupSettled' };
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href')!.slice(1);
  const label = anchorLabels[id];
  e.preventDefault();
  const immediate = window.matchMedia(motionConfig.reduced).matches;
  if (show && label) lenis.scrollTo(show.labelToScroll(label), { immediate });
  else lenis.scrollTo(`#${id}`, { immediate });
});

// Reduced motion: each section cross-fades in as it arrives (base.css).
if (reduced) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add('is-in'), io.unobserve(e.target))),
    { rootMargin: '0px 0px -10% 0px' },
  );
  document.querySelectorAll('.scene, .benefits, .reviews, .finale').forEach((el) => io.observe(el));
}

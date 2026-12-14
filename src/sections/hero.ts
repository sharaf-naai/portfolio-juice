import gsap from 'gsap';
import { content, flavours } from '../content';
import { arrowCurly, arrowRight, social, wordmark } from '../icons';

/** Scene 1: hero on --pulp. */
export const heroConfig = {
  bottleTilt: 15, // deg, clockwise like the reference
  float: { y: 6, rotate: 1, duration: 3.2 },
  intro: {
    statStagger: 0.12,
    statDuration: 0.7,
    copyY: 30, // px
    copyDuration: 0.8,
  },
};

/** Gentle idle float. Returned paused: the intro scene plays it only while the hero is on screen. */
export function heroIdle(): gsap.core.Tween {
  const f = heroConfig.float;
  gsap.set('.hero__bottle img', { y: -f.y, rotation: -f.rotate });
  return gsap.to('.hero__bottle img', {
    y: f.y,
    rotation: f.rotate,
    duration: f.duration,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1,
    paused: true,
  });
}

/** Hero content reveal (not scroll-driven). Phase 5's loader will play this as it hands over. */
export function heroIntro(): gsap.core.Timeline {
  const c = heroConfig.intro;
  return gsap
    .timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .from('.hero__copy > *', { y: c.copyY, autoAlpha: 0, duration: c.copyDuration, stagger: 0.08, clearProps: 'transform' }, 0)
    .from('.hero__stage', { autoAlpha: 0, scale: 0.94, duration: c.copyDuration }, 0)
    .from('.hero__ring', { autoAlpha: 0, rotation: -40, duration: 1.1 }, 0)
    .from('.stat', { scale: 0.4, autoAlpha: 0, duration: c.statDuration, stagger: c.statStagger, ease: 'back.out(2)' }, 0.25)
    .from('.hero__note', { autoAlpha: 0, y: 10, duration: 0.6 }, 0.6)
    .from('.hero__bar', { autoAlpha: 0, y: 16, duration: 0.6 }, 0.4);
}

export function renderHero(): string {
  const h = content.hero;
  return `
<section class="scene hero" id="hero" aria-label="Jouci orange juice">
  <h1 class="hero__brand">${wordmark('wordmark hero__wordmark')}</h1>

  <div class="hero__stage">
    <svg class="hero__ring" viewBox="0 0 400 400" aria-hidden="true">
      <path d="M318 96 A160 160 0 1 0 318 304" fill="none" stroke="var(--line)" stroke-width="9" stroke-linecap="round"/>
    </svg>

    <div class="hero__bottle" style="--tilt:${heroConfig.bottleTilt}deg">
      <div class="hero__shadow"></div>
      <img src="${flavours.orange.still}" width="500" height="900" alt="A bottle of Jouci cold-pressed orange juice" fetchpriority="high" />
    </div>

    <p class="note hero__note">${h.note}${arrowCurly}</p>

    <ul class="hero__stats">
      ${h.stats
        .map(
          (s, i) => `<li class="stat stat--${i}">
        <span class="stat__value">${s.value}<small>${s.unit}</small></span>
        <span class="stat__label">${s.label}</span>
      </li>`,
        )
        .join('')}
    </ul>
  </div>

  <div class="hero__copy">
    <h2 class="display hero__headline">${h.headline.map((l) => `<span>${l}</span>`).join('')}</h2>
    <p class="hero__body">${h.body}</p>
    <a class="pill pill--ink hero__cta" href="#lineup"><span class="arrow">${arrowRight}</span>${h.cta}</a>
  </div>

  <nav class="hero__bar" aria-label="Main">
    <ul class="hero__social">
      ${h.social.map((s) => `<li><a href="${s.href}" aria-label="${s.label}">${social[s.id]}</a></li>`).join('')}
    </ul>
    <ul class="hero__nav">
      ${h.nav.map((n) => `<li><a class="pill pill--ghost" href="${n.href}">${n.label}</a></li>`).join('')}
    </ul>
    <a class="pill pill--cream hero__shop" href="#lineup"><span class="arrow">${arrowRight}</span>${h.shop}</a>
  </nav>
</section>`;
}

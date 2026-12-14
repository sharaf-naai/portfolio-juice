import { content, flavours } from '../content';
import { arrowCurly, arrowRight, social, wordmark } from '../icons';

/** Scene 1: hero on --pulp. */
export const heroConfig = {
  bottleTilt: 15, // deg, clockwise like the reference
  float: { y: 6, rotate: 1, duration: 3.2 },
};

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

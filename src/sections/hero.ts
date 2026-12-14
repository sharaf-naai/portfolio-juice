import gsap from 'gsap';
import { bottleImage, content, flavours } from '../content';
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

/**
 * Gentle idle float on the travelling bottle (features.ts), which stands in the hero's bottle slot
 * on desktop. Returned paused: the stage plays it only while the hero is on screen, and fades it
 * out (`fade(0..1)`) as the bottle takes off, so it lands without a leftover offset.
 */
export function heroIdle(): { tween: gsap.core.Tween; fade(weight: number): void } {
  const f = heroConfig.float;
  const setY = gsap.quickSetter('.bottle__float', 'y', 'px');
  const setR = gsap.quickSetter('.bottle__float', 'rotation', 'deg');
  const p = { v: -1 };
  let k = 1;
  const apply = () => {
    setY(p.v * f.y * k);
    setR(p.v * f.rotate * k);
  };
  const tween = gsap.to(p, { v: 1, duration: f.duration, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true, onUpdate: apply });
  apply();
  return {
    tween,
    fade(weight) {
      k = weight;
      apply();
    },
  };
}

/** Hero content reveal (not scroll-driven). Phase 5's loader will play this as it hands over. */
export function heroIntro(): gsap.core.Timeline {
  const c = heroConfig.intro;
  return gsap
    .timeline({ paused: true, defaults: { ease: 'power3.out' } })
    // The headline only slides: it stays painted under the loader, so it counts as the first big paint (LCP).
    .from('.hero__headline', { y: c.copyY, duration: c.copyDuration, clearProps: 'transform' }, 0)
    .from('.hero__copy > :not(.hero__headline)', { y: c.copyY, autoAlpha: 0, duration: c.copyDuration, stagger: 0.08, clearProps: 'transform' }, 0.08)
    .from('.hero__stage', { autoAlpha: 0, scale: 0.94, duration: c.copyDuration }, 0)
    .from('.features__drift', { autoAlpha: 0, scale: 0.94, duration: c.copyDuration }, 0)
    .from('.hero__ring', { autoAlpha: 0, rotation: -40, duration: 1.1 }, 0)
    .from('.stat', { scale: 0.4, autoAlpha: 0, duration: c.statDuration, stagger: c.statStagger, ease: 'back.out(2)' }, 0.25)
    .from('.hero__note', { autoAlpha: 0, y: 10, duration: 0.6 }, 0.6)
    .from('.hero__bar', { autoAlpha: 0, y: 16, duration: 0.6 }, 0.4);
}

/**
 * Where the hero's bottle stands, in stage coordinates (the hero sits at the stage's origin):
 * centre, unrotated width and tilt. Read from layout offsets, not rects, so it's unaffected by
 * the intro animation or by the scroll position.
 */
export function heroSlot(): { cx: number; cy: number; width: number; tilt: number } {
  const stage = document.querySelector<HTMLElement>('.hero__stage')!;
  const slot = document.querySelector<HTMLElement>('.hero__bottle')!;
  const w = slot.offsetWidth;
  const h = slot.offsetHeight;
  const tilt = heroConfig.bottleTilt;
  const a = (tilt * Math.PI) / 180;
  // CSS: translateX(-50%) rotate(tilt), transform-origin 50% 60%. The box centre is 0.1h above
  // the origin, so the rotation swings it by (0.1h·sin, −0.1h·cos) around the origin.
  const ox = stage.offsetLeft + slot.offsetLeft; // translateX(-50%) puts the origin's x here
  const oy = stage.offsetTop + slot.offsetTop + 0.6 * h;
  return { cx: ox + 0.1 * h * Math.sin(a), cy: oy - 0.1 * h * Math.cos(a), width: w, tilt };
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
      <img src="${flavours.orange.still}" width="${bottleImage.width}" height="${bottleImage.height}" alt="A bottle of Jouci cold-pressed orange juice" fetchpriority="high" />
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
    <a class="pill pill--ink hero__cta" href="#shop" data-shop="orange"><span class="arrow">${arrowRight}</span>${h.cta}</a>
  </div>

  <nav class="hero__bar" aria-label="Main">
    <ul class="hero__social">
      ${h.social.map((s) => `<li><a href="${s.href}" aria-label="${s.label}">${social[s.id]}</a></li>`).join('')}
    </ul>
    <ul class="hero__nav">
      ${h.nav.map((n) => `<li><a class="pill pill--ghost" href="${n.href}">${n.label}</a></li>`).join('')}
    </ul>
    <a class="pill pill--cream hero__shop" href="#shop" data-shop=""><span class="arrow">${arrowRight}</span>${h.shop}<span class="basket-count" hidden>0</span></a>
  </nav>
</section>`;
}

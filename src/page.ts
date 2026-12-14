import { renderHero } from './sections/hero';
import { renderWave } from './sections/wave';
import { renderFeatures } from './sections/features';
import { renderSqueeze } from './sections/squeeze';
import { renderLineup } from './sections/lineup';
import { renderBenefits } from './sections/benefits';
import { renderReviews } from './sections/reviews';
import { renderFinale } from './sections/finale';
import { renderShop } from './sections/shop';
import { renderLoader } from './sections/loader';

/**
 * The whole page's markup. The production build writes it into index.html ahead of time
 * (scripts/prerender.mjs), so the loader and hero paint before any JavaScript runs; in dev,
 * main.ts renders it. Every scene is stacked in one pinned layer and choreographed on one timeline.
 */
export function renderPage(): string {
  return `<div class="show" id="show">${renderHero()}${renderWave()}${renderFeatures()}${renderSqueeze()}${renderLineup()}</div>${renderBenefits()}${renderReviews()}${renderFinale()}${renderShop()}${renderLoader()}`;
}

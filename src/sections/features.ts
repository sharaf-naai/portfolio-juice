import { content, flavours } from '../content';
import { smiley } from '../icons';

/** Scene 3: pinned bottle turn with four feature cards and the wavy line. */
export const featuresConfig = {
  cardTilt: 4, // deg
};

export function renderFeatures(): string {
  const f = content.features;
  return `
<section class="scene features" id="features" aria-label="Why it's good">
  <svg class="features__wave" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
    <path d="M-40 160 C 220 60, 420 300, 640 420 S 1000 700, 1180 560 S 1420 360, 1500 420" fill="none" stroke="var(--line)" stroke-width="34" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  </svg>

  <div class="features__bottle">
    <div class="shadow"></div>
    <img src="${flavours.orange.still}" width="500" height="900" alt="" loading="lazy" />
  </div>

  <p class="note features__note">${f.note}</p>

  <ol class="features__cards">
    ${f.cards
      .map(
        (c, i) => `<li class="card card--${i % 2 ? 'left' : 'right'}" style="--tilt:${(i % 2 ? -1 : 1) * featuresConfig.cardTilt}deg">
      ${smiley}
      <h3 class="display card__title">${c.title}</h3>
      <p class="card__body">${c.body.replace('\n', '<br>')}</p>
    </li>`,
      )
      .join('')}
  </ol>
</section>`;
}

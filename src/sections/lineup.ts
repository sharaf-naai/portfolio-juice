import { content, flavours } from '../content';
import { arrowSwoop } from '../icons';

/** Scenes 4 + 5: headline rise and flavour lineup. */
export const lineupConfig = {
  sideScale: 0.78,
};

const fruit = [
  { id: 'orange', src: '/img/placeholder/fruit-orange.svg', depth: 0.6 },
  { id: 'slice', src: '/img/placeholder/fruit-slice.svg', depth: 1 },
  { id: 'mango', src: '/img/placeholder/fruit-mango.svg', depth: 0.8 },
  { id: 'lemon', src: '/img/placeholder/fruit-lemon.svg', depth: 1.2 },
];

export function renderLineup(): string {
  const l = content.lineup;
  return `
<section class="scene lineup" id="lineup" aria-label="Flavours">
  <h2 class="lineup__headline">${l.headline.map((s) => `<span>${s}</span>`).join('')}</h2>
  <p class="lineup__sub">${l.sub}</p>

  <div class="lineup__fruit" aria-hidden="true">
    ${fruit.map((f) => `<img class="fruit fruit--${f.id}" src="${f.src}" data-depth="${f.depth}" width="200" height="200" alt="" loading="lazy" />`).join('')}
  </div>

  <ul class="lineup__bottles">
    ${l.order
      .map((id) => {
        const fl = flavours[id];
        const side = id !== 'orange';
        return `<li class="lineup__item lineup__item--${id}${side ? ' is-side' : ''}">
        ${fl.label ? `<p class="note lineup__label">${fl.label}${arrowSwoop}</p>` : ''}
        <button class="lineup__bottle" type="button" aria-label="${fl.name}">
          <img src="${fl.still}" width="500" height="900" alt="" loading="lazy" />
        </button>
      </li>`;
      })
      .join('')}
  </ul>
</section>`;
}

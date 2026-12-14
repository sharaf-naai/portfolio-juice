import { content } from '../content';

/** Scene 2: two crossing ink bands with text on a path. */
export const bandConfig = {
  repeat: 3,
};

export function renderBand(): string {
  const t = content.band.text.repeat(bandConfig.repeat);
  return `
<section class="scene band" id="band" aria-hidden="true">
  <svg class="band__svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <path id="band-up" d="M-200 980 C 200 520, 900 380, 1640 620" />
      <path id="band-down" d="M-200 80 C 400 420, 1000 520, 1640 180" />
    </defs>
    <use href="#band-down" class="band__stroke" />
    <text class="band__text" dy="0.34em"><textPath href="#band-down" startOffset="0">${t}</textPath></text>
    <use href="#band-up" class="band__stroke" />
    <text class="band__text" dy="0.34em"><textPath href="#band-up" startOffset="0">${t}</textPath></text>
  </svg>
  <p class="note band__note">${content.band.note}</p>
</section>`;
}

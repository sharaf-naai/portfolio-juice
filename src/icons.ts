// Inline SVG art: wordmark, hand-drawn arrows, card smiley, social glyphs.

/**
 * The `jouci` wordmark. Built from thick round-capped strokes so each letter
 * can be drawn on (stroke-dashoffset) in the loader. Each letter is its own <g>.
 */
export function wordmark(className = 'wordmark'): string {
  const s = 'fill="none" stroke="currentColor" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"';
  return `<svg class="${className}" viewBox="-30 -12 570 262" role="img" aria-label="jouci">
  <g class="wm-l" data-l="j"><circle class="wm-dot" cx="40" cy="14" r="25" fill="currentColor"/><path ${s} d="M40 70 V178 Q40 218 0 218"/></g>
  <g class="wm-l" data-l="o"><circle ${s} cx="136" cy="114" r="46"/></g>
  <g class="wm-l" data-l="u"><path ${s} d="M240 70 V118 a42 42 0 0 0 84 0 V70 M324 70 V158"/></g>
  <g class="wm-l" data-l="c"><path ${s} d="M454 80 A46 46 0 1 0 454 148"/></g>
  <g class="wm-l" data-l="i"><circle class="wm-dot" cx="512" cy="14" r="25" fill="currentColor"/><path ${s} d="M512 70 V158"/></g>
</svg>`;
}

/** Curly hand-drawn arrow, pointing down-right. */
export const arrowCurly = `<svg class="hand-arrow" viewBox="0 0 60 60" width="44" height="44" aria-hidden="true">
  <path d="M8 4 C 2 22, 18 30, 22 22 C 26 14, 12 14, 14 28 C 16 42, 30 50, 50 50" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M41 43 L51 50 L41 56" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** Simple hand-drawn arrow curving down. */
export const arrowSwoop = `<svg class="hand-arrow" viewBox="0 0 60 60" width="40" height="40" aria-hidden="true">
  <path d="M10 6 C 6 26, 18 44, 44 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M35 41 L45 48 L36 55" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const smiley = `<svg class="smiley" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
  <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="2.4"/>
  <path d="M18 19 v3 M30 19 v3" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
  <path d="M15 28 q9 9 18 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
</svg>`;

/** Line-drawn benefit icons, in the smiley's hand. */
const ln = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
export const benefitIcons = {
  sun: `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><circle cx="24" cy="24" r="8.5" ${ln}/><path ${ln} d="M24 5v6M24 37v6M5 24h6M37 24h6M10.6 10.6l4.2 4.2M33.2 33.2l4.2 4.2M10.6 37.4l4.2-4.2M33.2 14.8l4.2-4.2"/></svg>`,
  shield: `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path ${ln} d="M24 5 L39 11 V23 C39 33 32 40 24 43 C16 40 9 33 9 23 V11 Z"/><path ${ln} d="M17 24 l5 5 l9 -10"/></svg>`,
  drop: `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path ${ln} d="M24 5 C30 15 37 22 37 30 A13 13 0 0 1 11 30 C11 22 18 15 24 5 Z"/><path ${ln} d="M17 31 a7 7 0 0 0 6 6"/></svg>`,
  leaf: `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path ${ln} d="M10 38 C8 20 20 8 40 8 C40 28 28 40 10 38 Z"/><path ${ln} d="M10 38 C18 28 24 22 32 16"/></svg>`,
};

export const star = `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

export const arrowRight = `<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
  <path d="M3 8 H13 M9 4 L13 8 L9 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const social: Record<string, string> = {
  instagram: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="7" r="1.2" fill="currentColor"/></svg>`,
  tiktok: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14 4 v10.5 a3.5 3.5 0 1 1 -3.5 -3.5 M14 4 c0.5 2.6 2.4 4.2 5 4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  youtube: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 9.5 L15 12 L10.5 14.5 Z" fill="currentColor"/></svg>`,
};

/** Small UI glyphs for the shop panel. */
export const icons = {
  arrowRight,
  close: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4 L12 12 M12 4 L4 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  plus: `<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 3 V13 M3 8 H13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  search: `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13 L17 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  pin: `<svg viewBox="0 0 20 24" width="16" height="20" aria-hidden="true"><path d="M10 23 C 5 16, 2 12, 2 8.5 A8 8 0 1 1 18 8.5 C 18 12, 15 16, 10 23 Z" fill="currentColor"/><circle cx="10" cy="8.5" r="3" fill="var(--cream)"/></svg>`,
};

/**
 * Cartoon props for the feature cards (features.ts), in the fruit's style: flat colour, one
 * highlight, ink outline. Each is a square-ish viewBox so the layout can size them by width.
 */
const INK = 'stroke="#3A1A12" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
export const propArt = {
  // An orange segment: peel rim, pale pith, juicy flesh with a couple of sacs.
  segment: `<svg viewBox="0 0 120 80"><path d="M8 66 C 20 10, 100 10, 112 66 Q 60 80 8 66 Z" fill="#F08A24" ${INK}/><path d="M20 62 C 30 24, 90 24, 100 62 Q 60 72 20 62 Z" fill="#FFB347"/><path d="M42 52 q 6 -16 14 -20 M70 50 q -2 -14 6 -20" fill="none" stroke="#FFD58A" stroke-width="5" stroke-linecap="round"/><path d="M30 40 q 8 -12 18 -16" fill="none" stroke="#FFF3DA" stroke-width="6" stroke-linecap="round"/></svg>`,
  // A four-point sparkle.
  sparkle: `<svg viewBox="0 0 100 100"><path d="M50 4 C 55 36 64 45 96 50 C 64 55 55 64 50 96 C 45 64 36 55 4 50 C 36 45 45 36 50 4 Z" fill="#FFD25A" ${INK}/><path d="M50 22 C 52 38 54 42 60 46" fill="none" stroke="#FFF3DA" stroke-width="5" stroke-linecap="round"/></svg>`,
  // An ice cube, seen slightly from above.
  ice: `<svg viewBox="0 0 100 100"><path d="M14 30 L 50 14 L 88 28 L 86 72 L 50 90 L 14 74 Z" fill="#CFEAF4" ${INK}/><path d="M14 30 L 50 44 L 88 28 L 50 14 Z" fill="#EAF7FB" ${INK}/><path d="M50 44 V 90" fill="none" ${INK}/><path d="M24 44 L 24 62 M 32 36 l 12 -5" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/></svg>`,
  // A frost flake.
  flake: `<svg viewBox="0 0 100 100"><g fill="none" stroke="#3A1A12" stroke-width="11" stroke-linecap="round"><path d="M50 8 V92 M14 29 L86 71 M14 71 L86 29"/></g><g fill="none" stroke="#BFE3F0" stroke-width="5" stroke-linecap="round"><path d="M50 8 V92 M14 29 L86 71 M14 71 L86 29 M40 16 L50 26 L60 16 M40 84 L50 74 L60 84"/></g></svg>`,
  // A sugar cube, with the cross that strikes it out (features.ts draws the cross on).
  sugar: `<svg viewBox="0 0 100 100"><path d="M16 34 L 50 18 L 86 32 L 84 70 L 50 88 L 16 72 Z" fill="#E9E0D5" ${INK}/><path d="M16 34 L 50 48 L 86 32 L 50 18 Z" fill="#FFFFFF" ${INK}/><path d="M50 48 V 88" fill="none" ${INK}/><g fill="#D6CABB"><circle cx="30" cy="58" r="2.6"/><circle cx="38" cy="68" r="2.2"/><circle cx="64" cy="62" r="2.6"/><circle cx="72" cy="52" r="2.2"/><circle cx="46" cy="30" r="2.2"/><circle cx="60" cy="34" r="2.6"/></g><g class="prop__cross" fill="none" stroke="#E8622C" stroke-width="8" stroke-linecap="round"><path d="M18 18 L 82 86"/><path d="M82 18 L 18 86"/></g></svg>`,
};
export type PropArt = keyof typeof propArt | 'orange' | 'slice';

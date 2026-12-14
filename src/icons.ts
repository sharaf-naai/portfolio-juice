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

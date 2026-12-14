// Single source of truth for all copy, stats and flavour data.
import sequences from './sequences.json';

type Still = { src: string; width: number; height: number; blur?: string; solid?: string };
const stills = sequences.stills as Record<string, Still>;
/** Encoded Blender still (scripts/encode-frames.mjs). */
const still = (id: string): string => stills[id].src;

/** Every bottle image shares one crop, so one size: use it for width/height and aspect ratios. */
export const bottleImage = { width: stills.orange.width, height: stills.orange.height, blur: stills.orange.blur, solid: stills.orange.solid };

export type FlavourId = 'orange' | 'mojito' | 'grape';

export interface Flavour {
  id: FlavourId;
  name: string;
  /** Handwritten label in the lineup (side bottles only). */
  label?: string;
  /** Front still (Blender render, encoded by scripts/encode-frames.mjs). */
  still: string;
}

export const flavours: Record<FlavourId, Flavour> = {
  orange: {
    id: 'orange',
    name: 'Orange',
    still: still('orange'),
  },
  mojito: {
    id: 'mojito',
    name: 'Mojito',
    label: 'Mojito',
    still: still('mojito'),
  },
  grape: {
    id: 'grape',
    name: 'Grape',
    label: 'Grape',
    still: still('grape'),
  },
};

export const content = {
  brand: 'jouci',

  hero: {
    note: 'Real fruit.\nReal good.',
    stats: [
      { value: '100', unit: '%', label: 'fruit' },
      { value: '0', unit: 'g', label: 'added sugar' },
      { value: '4', unit: '', label: 'oranges per bottle' },
    ],
    headline: ['Squeezed', 'not', 'stirred'],
    body: 'Four oranges, pressed cold and bottled the same day. Nothing added, nothing taken out.',
    cta: 'Order now',
    social: [
      { id: 'instagram', label: 'Instagram', href: '#' },
      { id: 'tiktok', label: 'TikTok', href: '#' },
      { id: 'youtube', label: 'YouTube', href: '#' },
    ],
    nav: [
      { label: 'Ingredients', href: '#features' },
      { label: 'Benefits', href: '#features' },
      { label: 'Reviews', href: '#lineup' },
    ],
    shop: 'Shop all',
  },

  band: {
    text: 'It’s Jouci · It’s Jouci · It’s Jouci · It’s Jouci · It’s Jouci · ',
    note: 'why people\nlove it',
  },

  features: {
    note: 'made for\norange lovers',
    cards: [
      { title: 'More fruit', body: 'A whole handful of oranges\nin every single bottle.' },
      { title: 'More vitamin C', body: 'Your full daily dose,\nstraight from the peel.' },
      { title: 'Cold pressed', body: 'Pressed slowly, never heated,\nso the good stuff stays.' },
      { title: 'Less sugar', body: 'No added sugar. Just the\nsweetness the fruit brought.' },
    ],
  },

  lineup: {
    headline: ['Squeezed, just the', 'way you like it.'],
    sub: 'What’s your flavour?',
    order: ['mojito', 'orange', 'grape'] as FlavourId[],
  },
} as const;

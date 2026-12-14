// Single source of truth for all copy, stats and flavour data.

export type FlavourId = 'orange' | 'mojito' | 'grape';

export interface Flavour {
  id: FlavourId;
  name: string;
  /** Handwritten label in the lineup (side bottles only). */
  label?: string;
  /** Lineup still (placeholder until the Blender renders exist). */
  still: string;
}

export const flavours: Record<FlavourId, Flavour> = {
  orange: {
    id: 'orange',
    name: 'Orange',
    still: '/img/placeholder/bottle-orange.png',
  },
  // Side-bottle placeholders are the old flavours' art until the Blender lineup stills replace them.
  mojito: {
    id: 'mojito',
    name: 'Mojito',
    label: 'Mojito',
    still: '/img/placeholder/bottle-mint-lemon.png',
  },
  grape: {
    id: 'grape',
    name: 'Grape',
    label: 'Grape',
    still: '/img/placeholder/bottle-mango.png',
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

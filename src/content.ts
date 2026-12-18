// Single source of truth for all copy, stats and flavour data.
import sequences from './sequences.json';

type Still = { src: string; width: number; height: number; hd?: string };
const stills = sequences.stills as Record<string, Still>;
/** Encoded Blender still (scripts/encode-frames.mjs). */
const still = (id: string): string => stills[id].src;

/** Every bottle image shares one crop, so one size: use it for width/height and aspect ratios. */
export const bottleImage = { width: stills.orange.width, height: stills.orange.height, hd: stills.orange.hd };

export type FlavourId = 'orange' | 'mojito' | 'grape';

export interface Flavour {
  id: FlavourId;
  name: string;
  /** Handwritten label in the lineup (side bottles only). */
  label?: string;
  /** Front still (Blender render, encoded by scripts/encode-frames.mjs). */
  still: string;
  /** Ingredient card in the lineup. Per bottle; vitamin C as % of the daily reference intake. */
  ingredients: string;
  kcal: number;
  vitC: number;
}

export const flavours: Record<FlavourId, Flavour> = {
  orange: {
    id: 'orange',
    name: 'Orange',
    still: still('orange'),
    ingredients: '4 oranges. That’s it.',
    kcal: 145,
    vitC: 100,
  },
  mojito: {
    id: 'mojito',
    name: 'Mojito',
    label: 'Mojito',
    still: still('mojito'),
    ingredients: 'Apple, lime, fresh mint, a pinch of sea salt',
    kcal: 120,
    vitC: 60,
  },
  grape: {
    id: 'grape',
    name: 'Grape',
    label: 'Grape',
    still: still('grape'),
    ingredients: 'Red grapes, a squeeze of lemon',
    kcal: 160,
    vitC: 25,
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
      { label: 'Ingredients', href: '#lineup' },
      { label: 'Benefits', href: '#benefits' },
      { label: 'Reviews', href: '#reviews' },
    ],
    shop: 'Shop all',
  },

  wave: {
    note: 'why people\nlove it',
  },

  features: {
    note: 'made for\norange lovers',
    cards: [
      { title: 'More fruit', word: 'Fruit', body: 'A whole handful of oranges\nin every single bottle.' },
      { title: 'More vitamin C', word: 'Vitamin C', body: 'Your full daily dose,\nstraight from the peel.' },
      { title: 'Cold pressed', word: 'Cold', body: 'Pressed slowly, never heated,\nso the good stuff stays.' },
      { title: 'Less sugar', word: 'Sugar', struck: true, body: 'No added sugar. Just the\nsweetness the fruit brought.' },
    ],
  },

  lineup: {
    // Ingredients lineup (5c). The headline plays in the zoom before it (5d).
    title: 'Nothing to hide.',
    hint: 'pick a bottle,\npeek inside',
    hintPhone: 'swipe to\npeek inside',
    slide: 'Show', // + flavour name: the slider dots' labels on phones
    card: { kcal: 'kcal', vitC: 'vitamin C', per: 'per bottle' },
    headline: ['Squeezed, just the', 'way you like it.'],
    order: ['mojito', 'orange', 'grape'] as FlavourId[],
  },
  /** Benefits (5e): what the juice does for you, as opposed to what's in it. */
  benefits: {
    title: 'What it does for you.',
    note: 'no lab,\njust fruit',
    tiles: [
      { icon: 'sun', title: 'Morning kick', body: 'Natural sugars from fruit, no crash.' },
      { icon: 'shield', title: 'Immunity', body: 'Vitamin C, straight from the fruit.' },
      { icon: 'drop', title: 'Hydration', body: 'Mostly water, all of it from fruit.' },
      { icon: 'leaf', title: 'Gut-friendly', body: 'Pressed, not filtered, so the good stuff stays.' },
    ] as { icon: 'sun' | 'shield' | 'drop' | 'leaf'; title: string; body: string }[],
  },

  /** Reviews (5f): fictional, like the brand, and the page says so. */
  reviews: {
    title: 'Overheard at the jouci bar.',
    hint: 'drag me',
    disclaimer: 'Reviews are made up. So is jouci (for now).',
    prev: 'Previous reviews',
    next: 'More reviews',
    stars: (n: number) => `${n} out of 5 stars`,
    items: [
      { quote: 'Tastes like the orange is still on the tree. I didn’t know juice could do that.', name: 'Salma', city: 'Marrakech', flavour: 'orange', stars: 5 },
      { quote: 'A mojito with no rum and I don’t even miss it. The mint is unreal.', name: 'Yassine', city: 'Casablanca', flavour: 'mojito', stars: 5 },
      { quote: 'My kids think it’s soda. It’s just grapes. I’m not telling them.', name: 'Nadia', city: 'Rabat', flavour: 'grape', stars: 5 },
      { quote: 'Grabbed one at the Médina kiosk after a long walk. Best ten seconds of my day.', name: 'Hamza', city: 'Fès', flavour: 'orange', stars: 5 },
      { quote: 'Cold, cloudy, a little tangy. Exactly what orange juice used to taste like.', name: 'Imane', city: 'Tangier', flavour: 'orange', stars: 5 },
      { quote: 'The swing-top alone is worth it. I keep refilling the bottle with water.', name: 'Karim', city: 'Agadir', flavour: 'mojito', stars: 4 },
    ] as { quote: string; name: string; city: string; flavour: FlavourId; stars: number }[],
  },

  /** Finale (5g): the three bottles reunite. The page ends here. */
  finale: {
    title: 'What’s your flavour?',
    caseStudy: 'How Sharaf Naai animated the bottle',
    note: 'can’t pick?\ntry the mixed pack',
    cta: 'Shop jouci',
  },

  /** Shop panel (Shop all / Order now). A demo: nothing is sold. Prices in Moroccan dirhams. */
  shop: {
    title: 'Shop',
    tabs: { shop: 'Shop', stores: 'Find a store' },
    close: 'Close',
    currency: 'MAD',
    packs: [
      { size: 6, price: 120 },
      { size: 12, price: 225 },
      { size: 24, price: 420 },
    ],
    packLabel: (n: number) => `${n}-pack`,
    products: [
      { id: 'orange', name: 'Orange', line: 'The original. Four oranges, nothing else.' },
      { id: 'mojito', name: 'Mojito', line: 'Lime, mint and apple. All the mojito, none of the rum.' },
      { id: 'grape', name: 'Grape', line: 'Dark grapes and a squeeze of lemon.' },
      { id: 'mixed', name: 'Mixed pack', line: 'Can’t choose? A bit of all three.' },
    ],
    add: 'Add',
    basket: { title: 'Your basket', empty: 'Nothing here yet. Pick a flavour.', total: 'Total', remove: 'Remove' },
    checkout: 'Checkout',
    demo: 'This is a demo: jouci isn’t real (yet). Thanks for shopping anyway!',
    stores: {
      city: 'Marrakech',
      intro: 'Grab a cold one at a jouci spot in Marrakech.',
      search: 'Search a neighbourhood',
      none: 'No jouci spot there yet. Try Guéliz or the Médina.',
      list: [
        { id: 'gueliz', name: 'jouci bar', area: 'Guéliz', where: 'Off Avenue Mohammed V', hours: 'Daily 8:00–21:00', x: 118, y: 92 },
        { id: 'medina', name: 'jouci kiosk', area: 'Médina', where: 'A few steps from Jemaa el-Fna', hours: 'Daily 9:00–23:00', x: 262, y: 176 },
        { id: 'hivernage', name: 'jouci bar', area: 'Hivernage', where: 'Avenue Echouhada', hours: 'Daily 8:00–20:00', x: 170, y: 214 },
        { id: 'palmeraie', name: 'jouci corner', area: 'Palmeraie', where: 'By the palm grove road', hours: 'Thu–Sun 10:00–19:00', x: 330, y: 58 },
      ],
    },
  },
} as const;

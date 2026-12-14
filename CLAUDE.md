# JOUCI — scroll-animated product site

A one-page, scroll-driven showcase for **JOUCI**, a fictional cold-pressed juice brand. It's a portfolio piece: clients will open it on their phones and laptops, so it has to **look stunning, load fast and run at 60 fps**. How it looks and feels matters more than the code.

The motion reference is a screen recording in `reference/` (a different brand's site). Copy its **choreography and feel**. **Never** copy its brand, logo, copy, colours or label art. Everything visible on the page must be JOUCI's.

---

## Stack (do not change without asking)

- **Vite + vanilla TypeScript**: no framework, so the runtime stays tiny
- **GSAP + ScrollTrigger** for all scroll animation, **Lenis** for smooth scroll
- **Bottle = pre-rendered image sequence**: photoreal frames rendered in **Blender Cycles**, drawn on a `<canvas>` as you scroll. Do NOT use real-time Three.js for the bottle, because pre-rendered frames look more realistic and run smoothly on any phone.
- SVG for the juice wave and the wavy line
- Fonts self-hosted through `@fontsource`, subset to Latin
- Deploys as a static site (Vercel or Netlify)

### Prerequisites (macOS)
```bash
brew install node ffmpeg
brew install --cask blender     # used headless from scripts; no Blender skills needed
```

### Commands
```bash
npm run dev          # local dev server
npm run build        # production build -> dist/, then scripts/prerender.mjs writes the page markup (src/page.ts) and the CSS into dist/index.html
npm run preview      # serve the build
npm run render       # blender -b -P scripts/blender/render_all.py  (renders bottles + fruit)
npm run frames       # scripts/encode-frames.mjs: PNG -> WebP/AVIF at desktop + mobile sizes
npm run reference    # ffmpeg: extract reference/*.mov to reference/frames/ at 4 fps
```

---

## Folder layout
```
reference/              screen recording + extracted frames (never shipped)
scripts/blender/        bpy scripts: bottle model, materials, label, lighting, cameras, render
scripts/encode-frames.mjs
assets-src/             label art (SVG), Blender PNG output (gitignored if large)
public/seq/<flavour>/   encoded frames: d_000.webp… (desktop), m_000.webp… (mobile)
public/img/             stills: lineup bottles, fruit cutouts, og-image
src/main.ts             boot: Lenis + GSAP + preload
src/sequence.ts         canvas image-sequence player
src/sections/*.ts       one file per scene (loader, hero, wave, features, lineup, …)
src/content.ts          ALL copy, stats and flavour data (single source of truth)
src/styles/             tokens.css, base.css, one css file per section
```

---

## Brand

- **Name:** JOUCI (the wordmark is lowercase: `jouci`). It's a heavy, rounded, chunky custom SVG wordmark. Build it as an SVG path so it can animate in the loader.
- **Product:** a cold-pressed juice in a 330 ml glass swing-top bottle
- **Flavours (confirmed by Sharaf):** Orange (hero), Mojito, Grape
- **Palette (`tokens.css`):**
  - `--pulp: #F4A36C`: hero background
  - `--cream: #FBEFE6`: background for the light sections
  - `--ink: #3A1A12`: text and outlines
  - `--peel: #E8622C`: accent and the second headline line
  - `--line: #FFFFFF`: ring and wavy line
  - Liquid colours: Orange `#F08A24`, Mojito `#B4D46A`, Grape `#6E2A5E`
- **Type:** display = a condensed heavy sans (e.g. *Anton*) for the uppercase headlines and card titles. Body = *Manrope*. Notes = a handwritten script (e.g. *Caveat*) for the small annotations with hand-drawn arrows.
- **Copy:** original, short, playful. All of it lives in `src/content.ts`.

---

## Scene-by-scene choreography

Timings are relative. Tune them against `reference/frames/`. Each scene is a pinned ScrollTrigger section with `scrub`.

### 0. Loader (about 1.2 s, not scroll-driven)
- Pulp background with a small ink dot in the centre. The dot stretches, and the `jouci` wordmark draws/morphs out of it, letter by letter, with a springy ease.
- The wordmark then scales up and moves to its hero position at the top, while the hero content fades and slides in.
- The loader may only hide once the hero still and the **first 25% of the sequence frames** have loaded. Timeout at 2.5 s and continue anyway.

### 1. Hero (pulp background)
- Huge `jouci` wordmark across the top.
- **Left:** the bottle, tilted about 15° clockwise (neck to the upper right, as in the reference), slightly overlapping a large thin white ring that is open on the right like a "C". There's a gentle idle float (y ±6px, rotation ±1°).
- **Along the ring:** three cream circular stat bubbles, staggered in, e.g. `100% fruit`, `0g added sugar`, `4 oranges per bottle`. Above them, a handwritten note with a curly arrow: "Real fruit. Real good."
- **Right:** a three-line uppercase condensed headline (e.g. `SQUEEZED / NOT / STIRRED`), one short body line, and a small pill CTA "Order now" with an arrow.
- **Bottom bar:** three round social icons on the left, nav pills in the middle (Ingredients · Benefits · Reviews), and an "Shop all" pill with an arrow on the right.

### 2. Juice wave (the transition; replaced the marquee bands, Sharaf's call)
- A wall of orange juice with big, splashy crests (steep uneven swells, foam bubbles, glints) rises from the bottom as you scroll and washes the hero away. A deep orange back wave leads and the bright juice follows; pulp bits and bubbles drift inside it with parallax, and juice drops burst off the crest, arc and fall back in.
- Its wavy trailing edge drains off the top and reveals the cream features scene, while the bottle is tossed out of it.
- The handwritten note "why people love it" fades in.

### 3. Features (cream background, pinned, the longest scene)
- **One bottle travels through every scene (changed by Sharaf):** the hero's bottle itself leaves its slot as the hero slides away, is tossed: it arcs up, flips end over end in the screen plane and spins on its own axis while zooming in (no 3D tilt or perspective stretch; Sharaf's call), staying sharp in the air with real see-through glass (no blur; Sharaf's call), and settles near the centre, upright.
- While pinned, scrolling **turns the bottle about 180–360° around its vertical axis** using the image sequence, plus slight position drift left and right.
- **Four feature cards**, one at a time, alternating sides and overlapping the bottle a little. Each is a rounded `--pulp` card with a small line-drawn smiley icon, a condensed uppercase title and two lines of body text. Each slides and rotates in (about 4°) and leaves upward.
  1. MORE FRUIT
  2. MORE VITAMIN C
  3. COLD PRESSED
  4. LESS SUGAR
- A **thick white wavy line** (SVG path) draws itself across the screen behind the bottle (`stroke-dashoffset` tied to scroll), weaving through the scene.
- A handwritten note "made for orange lovers" sits near the bottle.
- **Filling the scene (Sharaf's call):** behind the bottle, a huge outlined word per card drifts sideways (FRUIT, VITAMIN C, COLD, SUGAR; SUGAR gets crossed out). Cartoon props for each card fly in from the edges and leave with it (oranges and slices; orange segments and sparkles; ice cubes and frost; sugar cubes that get crossed out and drop). A small `01 / 04` counter with dots sits bottom left. Desktop only for now.

### 4. Headline rise: the zoom (changed by Sharaf, sub-phase 5d)
- After the last card the bottle, facing front, **zooms in** until only the lid down to the label's `jouci` shows, filling about two thirds of the screen height (the logo sits on the bottom edge). The headline `Squeezed, just the / way you like it.` rises **big behind it**. A double-resolution still keeps it sharp while zoomed.
- Then it **zooms out** and lands in the lineup.

### 5. Flavour lineup: ingredients (changed by Sharaf, sub-phase 5c)
- Title "Nothing to hide." with a handwritten hint. Hover (desktop) or tap a bottle: it lifts, spins once and an ingredient card pops up (ingredients, kcal, vitamin C). While a bottle is selected the scene's background washes to a creamy version of its flavour (peach, pistachio, lilac; `--cream-<flavour>` in tokens.css).
- "What's your flavour?" moves to the finale (5g).
- The hero bottle scales down and drops into the middle of a lineup. Mojito (left) and Grape (right) rise in from below to flank it, both slightly smaller.
- A second headline line in `--peel` fades in: `What's your flavour?`
- Handwritten labels with arrows point to the side bottles: "Mojito", "Grape".
- **Floating fruit cutouts** (orange, orange slice, grape cluster, lime with a mint leaf) drift in from the edges with parallax depth and slow idle rotation.
- On hover (desktop) a bottle lifts about 8px. On tap it highlights.
- The page ends here (with a minimal footer only if Sharaf asks for one).

### Shop panel (added by Sharaf, sub-phase 5b)
- "Shop all" and "Order now" (Orange preselected) slide in a panel from the right. Tabs:
  - **Shop:** Orange, Mojito, Grape, Mixed pack; 6/12/24-packs, prices in MAD; a basket with a counter on the "Shop all" pill. Checkout shows a demo note (nothing is sold).
  - **Find a store:** fictional jouci spots in Marrakech (Guéliz, Médina, Hivernage, Palmeraie), a search box and an illustrated, not-to-scale map.
- Social icons stay as they are until Sharaf says otherwise.

### Planned (approved by Sharaf, sub-phases 5c–5g)
- 5c Ingredients lineup: all three bottles; hover/tap spins a bottle and pops an ingredient card.
- 5d (replaced): the zoom with the headline, before the lineup (see scene 4).
- 5e Benefits (done): "What it does for you." four cream tiles on pulp (Morning kick, Immunity, Hydration, Gut-friendly) that rise in tilted and straighten on scroll. 5f Reviews (done): "Overheard at the jouci bar.", a draggable row of six fictional review cards tinted by flavour, arrow buttons, and a line saying the reviews are made up. 5g Finale (done): pulp bookend; the three bottles slide back together under "What’s your flavour?" (note: "can’t pick? try the mixed pack"), fruit floats in, a "Shop jouci" button opens the shop panel. The page ends here.
- Hero nav pills lead to Ingredients, Benefits and Reviews.

### Global
- On mobile (<768px) every scene keeps its idea: stack the hero (wordmark, bottle, headline), make the cards full width under the bottle and drop the alternating sides, and use fewer fruits.
- **Phones are plain and fast (Sharaf's call):** native scrolling (no smoothing), no pins, no scrub. Each block fades up once as it comes into view. The bottle is one still frame (no turn frames download). The juice wave is a calm, static band. The lineup is a swipeable slider (one big bottle per slide, neighbours peeking, dots): the centred bottle shows its ingredient card and washes the background to its flavour; it auto-advances while on screen and pauses after a touch (never with reduced motion). Sideways phones keep this layout with sizes capped by the screen height.
- `prefers-reduced-motion`: no scrub, no flying. The scenes cross-fade and show a single bottle frame.

---

## Realistic bottle pipeline (Blender, fully scripted)

Everything is generated by `scripts/blender/*.py` and run headless. Sharaf should never need to open Blender.

1. **Model** (`bottle.py`): a 330 ml swing-top bottle. Build the profile curve, then use a screw/lathe modifier. Give it real glass thickness (solidify about 3 mm), a ceramic stopper, a rubber gasket and a **wire bail clasp** (curves with a bevel). Add subdivision and smooth shading.
2. **Liquid:** a separate inner mesh slightly smaller than the glass, filled to about 90% with a meniscus. Juice is **cloudy**: Principled BSDF with transmission plus volume scatter/absorption tinted to the flavour colour. It must not look like flat paint.
3. **Glass:** Principled BSDF, transmission 1, IOR 1.5, roughness 0.02–0.05, with a faint tint.
4. **Label:** `assets-src/label-<flavour>.svg` is exported to PNG and wrapped as a cylindrical UV paper label (slightly rough, with a subtle paper bump). Use the `jouci` wordmark, flavour name, "COLD PRESSED", "330 ml" and a small fruit illustration.
5. **Condensation (optional, hero only):** subtle droplets via a particle system or a normal map. Keep it tasteful.
6. **Lighting:** a studio HDRI (bundle a CC0 one from Poly Haven inside `assets-src/`), plus a large soft key light and a rim light for glass edge highlights. Use a **transparent film**: alpha background, no shadow baked in (the contact shadow is a CSS blurred ellipse, because the bottle moves).
7. **Render:** Cycles with the Metal GPU, about 128 samples plus the OpenImageDenoise denoiser, Filmic/AgX view transform.
   - Hero turn: **96 frames, 360°**, 1000×1800 PNG with alpha
   - Lineup stills: one front frame per flavour (reuse the hero frame for Orange)
8. **Fruit:** model procedurally (orange; a half slice with segments; grape cluster; lime; mint leaf). **Cartoon style, not photoreal (Sharaf's call):** toon shading in EEVEE (flat colour bands, one hard highlight) with an ink outline.
9. **Verify:** after every render change, make a contact sheet (ffmpeg tile) and look at it before encoding.

### Encoding (`encode-frames.mjs`, using `sharp`)
- Desktop: 800 px wide WebP with alpha, quality about 78. Mobile: 480 px wide. Also AVIF for both if it comes out smaller.
- Target: **≤ 45 KB per desktop frame** and **≤ 4.5 MB per full sequence**.
- Also emit a single tiny blurred placeholder frame (base64) for instant first paint.

---

## Performance rules (hard limits)

- Lighthouse mobile: **Performance ≥ 90**, CLS < 0.05, LCP < 2.0 s on simulated 4G
- JS shipped ≤ 90 KB gzip (GSAP + ScrollTrigger + Lenis + app)
- **Progressive sequence loading:** first frame eager; then every 8th frame, then every 4th, then all. The player always draws the nearest frame it has loaded. Use `createImageBitmap` and an `IntersectionObserver` so nothing loads before it's needed.
- The canvas is sized to `devicePixelRatio` (capped at 2), redraws only when the frame index changes, and only inside `requestAnimationFrame`.
- Animate only `transform` and `opacity`. No layout thrash and no `filter: blur` on large elements while scrolling.
- Preload the display font and hero still. Use `font-display: swap`.
- Images get `width` and `height`, and are lazy unless they're above the fold.
- Kill every ScrollTrigger and refresh on resize (debounced). Test at 375, 768, 1280 and 1920 widths.

---

## How to work in this repo

- **Build in phases and show results after each one** (give the `npm run dev` URL plus a screenshot):
  1. Scaffold, tokens, fonts, `content.ts`, static layout of all scenes (placeholder bottle PNG)
  2. Lenis + ScrollTrigger choreography with the placeholder
  3. Blender bottle: model → materials → label → render a test still → **Sharaf approves** → full sequence
  4. Sequence player + progressive loading
  5. Fruit, lineup, loader
  6. Mobile + reduced motion
  7. Performance pass (Lighthouse), then deploy
- **Compare against the reference** with `npm run reference`, then view the matching frames next to Playwright screenshots of the build. Match the timing, easing and composition.
- **Stick exactly to this spec.** Don't add sections, pages, features or copy that Sharaf didn't ask for. If something seems missing, ask instead of adding it.
- Keep all copy in `content.ts`, all colours in `tokens.css` and all timings in one config object per section.
- Commit after each phase with a clear message.
- Ask before adding any dependency that isn't listed above.

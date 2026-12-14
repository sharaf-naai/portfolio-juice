import gsap from 'gsap';
import { bottleImage, content, flavours } from '../content';
import { heroSlot } from './hero';
import { smiley, propArt, type PropArt } from '../icons';
import { addLineup, lineupConfig } from './lineup';
import { addSqueeze, squeezeConfig } from './squeeze';
import { SequencePlayer, type SequenceInfo } from '../sequence';
import sequences from '../sequences.json';

/**
 * Scene 3: pinned bottle turn with four feature cards and the wavy line.
 * Scenes 1 → 5 run on one timeline and the bottle is one element throughout: it stands in the
 * hero's slot, flips into this scene and finally lands in the lineup.
 * Timings are relative to the start of scene 3, except the flight (see below).
 */
export const featuresConfig = {
  cardTilt: 4, // deg, resting tilt
  card: {
    first: 0, // first card enters before the bottle, like the reference
    gap: 2.2, // start-to-start
    inDuration: 1,
    hold: 0.8,
    outDuration: 1,
    inY: 70, // vh
    outY: -80, // vh
    inRotate: 14, // deg, extra tilt while sliding in
  },
  bottle: {
    // The toss from the hero slot, timed from the start of the stage (the hero starts to slide
    // at 0): the bottle rises on an arc, flips end over end in the screen plane while spinning on
    // its own axis (the 360° turn frames), zooms in, then drops upright into the centre. No 3D
    // tilt: the bottle is never stretched by perspective (Sharaf's call). The glass stays see-through.
    flight: {
      at: 0.1,
      out: 1.5, // hero slot → top of the arc, mid-flip
      in: 1.8, // top of the arc → settled
      zoom: 1.55, // scale at mid-flip, relative to the settled size
      midX: 0.25, // fraction of the hero offset still left at the top of the arc
      lift: 14, // vh above the settled position at the top of the arc
      flip: 360, // deg in the screen plane, ends upright
      spin: 1, // turns around its own axis (image sequence) while in the air
    },
    floatFade: 0.5, // the hero's idle float fades out over this long once the flight starts
    drift: 6, // design units (--u) toward the side opposite the card
  },
  wave: { at: 0, duration: 9 },
  note: { in: 2, out: 9.2, duration: 0.6 },
  // The big outlined word behind the bottle, one per card: fades in with the card, drifts
  // sideways (vw) the whole time it shows, fades as the card leaves. The struck one gets its line.
  word: { fade: 0.5, drift: 14, strikeAt: 0.7, strike: 0.5 },
  // Props around the edges, one set per card: they fly in from their side, idle, then leave up
  // with the card (the sugar is crossed out and falls instead).
  props: { lead: 0.15, in: 0.9, stagger: 0.07, fly: 38, crossAt: 0.75, cross: 0.3 },
  count: { swap: 0.4 },
};

/**
 * Prop layout per card: art, x and y (% of the scene), width (--u), resting rotation, depth
 * (scales how far it travels: >1 feels closer). Kept to the edges, clear of the card and bottle.
 */
type Prop = [PropArt, number, number, number, number, number];
const propLayout: Prop[][] = [
  // More fruit (card left)
  [['orange', 86, 22, 10, -12, 1.2], ['slice', 90, 80, 7, 18, 1], ['orange', 11, 82, 6, 20, 0.8], ['slice', 15, 14, 6, -24, 0.9], ['orange', 94, 52, 5, 8, 0.7]],
  // More vitamin C (card right)
  [['segment', 12, 24, 8, -14, 1.1], ['segment', 19, 74, 6.5, 22, 0.9], ['segment', 89, 82, 6, -8, 1], ['sparkle', 30, 13, 3.2, 0, 0.8], ['sparkle', 7, 52, 2.4, 12, 0.7], ['sparkle', 76, 13, 2.8, -10, 0.9], ['sparkle', 93, 30, 2.2, 6, 0.7]],
  // Cold pressed (card left)
  [['ice', 84, 21, 7.5, 12, 1.2], ['ice', 91, 63, 5.5, -16, 0.9], ['ice', 13, 79, 6.5, 8, 1], ['ice', 23, 13, 4.2, -20, 0.8], ['flake', 77, 84, 3.4, 0, 0.8], ['flake', 7, 42, 3.6, 14, 0.9], ['flake', 57, 90, 2.6, -8, 0.7]],
  // Less sugar (card right)
  [['sugar', 14, 22, 8.5, -10, 1.1], ['sugar', 22, 72, 7.5, 14, 1], ['sugar', 7, 49, 5.5, -18, 0.8], ['sugar', 89, 80, 6.5, 10, 0.9], ['sugar', 92, 33, 5.5, -6, 0.8]],
];
const fruit = sequences.fruit as Record<string, { src: string; width: number; height: number }>;
function prop([art, x, y, w, r, depth]: Prop): string {
  const style = `left:${x}%;top:${y}%;--w:${w};--r:${r}deg`;
  const inner =
    art === 'orange' || art === 'slice'
      ? `<img src="${fruit[art].src}" width="${fruit[art].width}" height="${fruit[art].height}" alt="" loading="lazy" decoding="async" />`
      : propArt[art];
  return `<span class="prop prop--${art}" data-depth="${depth}" style="${style}">${inner}</span>`;
}

/** Drives the bottle's 360° turn (0..1), which the sequence player draws. */
export const bottleTurn = { progress: 0 };
let player: SequencePlayer | undefined;
/** The encoded turn, if `npm run frames` has produced it. Until then the bottle is a still image. */
const turn = (sequences.sequences as Record<string, SequenceInfo>).orange;

/** Turns the features bottle (0..1 = one full turn). Used by the phone choreography. */
export function turnBottle(p: number): void {
  player?.setProgress(p);
}

/** Starts the bottle's image-sequence player. Call once; it outlives choreography rebuilds. */
export function mountBottle(reduced = false): SequencePlayer | undefined {
  const canvas = document.querySelector<HTMLCanvasElement>('.features__canvas');
  if (!turn || !canvas) return undefined;
  // Reduced motion: one bottle frame, and nothing else downloads.
  player = new SequencePlayer(canvas, turn, document.getElementById('features')!, { still: reduced });
  if (reduced) return player;
  // The double-resolution still for the zoom (squeeze.ts) waits until the turn has loaded.
  const hd = document.querySelector<HTMLImageElement>('.bottle__hd');
  if (hd) player.ready(1).then(() => (hd.src = hd.dataset.src!));
  return player;
}

export function renderFeatures(): string {
  const f = content.features;
  return `
<section class="scene features" id="features" aria-label="Why it's good">
  <svg class="features__wave" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path pathLength="1000" d="M-80 160 C 220 60, 420 300, 640 420 S 1000 700, 1180 560 S 1420 360, 1560 420" fill="none" stroke="var(--line)" stroke-width="34" stroke-linecap="round"/>
  </svg>

  <div class="features__words" aria-hidden="true">
    ${f.cards.map((c) => { const struck = 'struck' in c && c.struck; return `<span class="features__word${struck ? ' is-struck' : ''}"><span>${c.word}</span>${struck ? '<i class="features__strike"></i>' : ''}</span>`; }).join('')}
  </div>

  <div class="features__props" aria-hidden="true">
    ${propLayout.map((set, i) => `<div class="features__set" data-card="${i}">${set.map(prop).join('')}</div>`).join('')}
  </div>

  <div class="features__count" aria-hidden="true">
    <span class="features__num">${f.cards.map((_, i) => `<span>${String(i + 1).padStart(2, '0')}</span>`).join('')}</span>
    <span class="features__total">/ ${String(f.cards.length).padStart(2, '0')}</span>
    <span class="features__dots">${f.cards.map(() => '<i></i>').join('')}</span>
  </div>

  <div class="features__bottle">
    <div class="features__drift">
      <div class="shadow"></div>
      <div class="bottle__float">
        ${
          turn
            ? `<canvas class="features__canvas" width="${bottleImage.width}" height="${bottleImage.height}" role="img" aria-label="A bottle of Jouci ${flavours.orange.name} turning"></canvas>`
            : `<img class="features__canvas" src="${flavours.orange.still}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" loading="lazy" />`
        }
        ${bottleImage.hd ? `<img class="bottle__hd" data-src="${bottleImage.hd}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" decoding="async" />` : ''}
      </div>
    </div>
  </div>

  <p class="note features__note">${f.note}</p>

  <ol class="features__cards">
    ${f.cards
      .map((c, i) => {
        const side = i % 2 ? 'right' : 'left';
        const tilt = (side === 'left' ? -1 : 1) * featuresConfig.cardTilt;
        return `<li class="card card--${side}" style="--tilt:${tilt}deg">
      ${smiley}
      <h3 class="display card__title">${c.title}</h3>
      <p class="card__body">${c.body.replace('\n', '<br>')}</p>
    </li>`;
      })
      .join('')}
  </ol>
</section>`;
}

/** Scene 3 on the shared timeline, starting at `at`; scenes 4 and 5 follow. */
export function addFeatures(tl: gsap.core.Timeline, at: number): void {
  const c = featuresConfig;
  // Mirrors the CSS design unit: --u = min(1vw, 1.8vh).
  const u = () => Math.min(window.innerWidth / 100, window.innerHeight * 0.018);
  const vh = (n: number) => () => (window.innerHeight * n) / 100;

  tl.addLabel('features', at);

  // Wavy line draws itself across the whole scene.
  // pathLength is 1000 (not 1) because GSAP rounds px values.
  tl.fromTo('.features__wave path', { strokeDashoffset: 1000, strokeDasharray: 1000 }, { strokeDashoffset: 0, duration: c.wave.duration }, at + c.wave.at);

  // The bottle leaves the hero slot, flips end over end while zooming toward the viewer,
  // and settles upright at the centre.
  const b = c.bottle;
  const f = b.flight;
  const bottle = document.querySelector<HTMLElement>('.features__bottle')!;
  const from = () => {
    const h = heroSlot();
    return {
      x: h.cx - (bottle.offsetLeft + bottle.offsetWidth / 2),
      y: h.cy - (bottle.offsetTop + bottle.offsetHeight / 2),
      scale: h.width / bottle.offsetWidth,
      rotation: h.tilt,
    };
  };
  const mid = f.at + f.out;
  const settled = mid + f.in;
  // The path: up the arc (decelerating), then down into place.
  tl.fromTo(
    bottle,
    { x: () => from().x, y: () => from().y, scale: () => from().scale },
    { x: () => from().x * f.midX, y: vh(-f.lift), scale: f.zoom, duration: f.out, ease: 'power1.out', immediateRender: true },
    f.at,
  )
    .to(bottle, { x: 0, y: 0, scale: 1, duration: f.in, ease: 'power2.inOut' }, mid)
    // The tumble: end over end in the screen plane (the turn frames add the spin).
    .fromTo(bottle, { rotation: () => from().rotation }, { rotation: () => (from().rotation + f.flip) / 2, duration: f.out, ease: 'sine.in', immediateRender: true }, f.at)
    .to(bottle, { rotation: f.flip, duration: f.in, ease: 'power2.out' }, mid)
    // The contact shadow shows only while the bottle is grounded.
    .fromTo('.features__bottle .shadow', { autoAlpha: 1 }, { autoAlpha: 0, duration: f.out * 0.3, immediateRender: true }, f.at)
    .to('.features__bottle .shadow', { autoAlpha: 1, duration: f.in * 0.4 }, settled - f.in * 0.4);

  // Cards: one at a time, alternating sides. The bottle drifts away from each card.
  const cards = gsap.utils.toArray<HTMLElement>('.card');
  const k = c.card;
  cards.forEach((card, i) => {
    const t = at + k.first + i * k.gap;
    const tilt = parseFloat(card.style.getPropertyValue('--tilt'));
    const dir = card.classList.contains('card--left') ? -1 : 1;
    tl.fromTo(
      card,
      { y: vh(k.inY), rotation: tilt + dir * k.inRotate, autoAlpha: 0 },
      { y: 0, rotation: tilt, autoAlpha: 1, duration: k.inDuration, ease: 'power2.out', immediateRender: true },
      t,
    )
      .to(card, { y: vh(k.outY), rotation: tilt - dir * k.inRotate * 0.5, duration: k.outDuration, ease: 'power2.in' }, t + k.inDuration + k.hold)
      .to('.features__drift', { x: () => -dir * b.drift * u(), duration: k.gap, ease: 'sine.inOut' }, t);
  });
  const cardsEnd = at + k.first + (cards.length - 1) * k.gap + k.inDuration + k.hold + k.outDuration;
  addCardExtras(tl, at, vh);

  // The bottle spins on its own axis while in the air, then the 360° turn runs from the moment
  // it settles until the last card leaves. Whole turns, so it always lands and ends facing front.
  const turnTo = () => player?.setProgress(bottleTurn.progress);
  tl.fromTo(bottleTurn, { progress: 0 }, { progress: f.spin, duration: f.out + f.in, ease: 'power1.inOut', onUpdate: turnTo, immediateRender: true }, f.at)
    .to(bottleTurn, { progress: f.spin + 1, duration: cardsEnd - settled, onUpdate: turnTo }, settled);

  tl.fromTo('.features__note', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: c.note.duration }, at + c.note.in)
    .to('.features__note', { autoAlpha: 0, duration: c.note.duration }, at + c.note.out)
    .to('.features__drift', { x: 0, duration: 1, ease: 'sine.inOut' }, cardsEnd - 0.6)
    .to('.features__wave', { autoAlpha: 0, duration: 0.8 }, cardsEnd);

  // Scene 4: the zoom with the headline behind; scene 5: the bottle lands in the lineup.
  const landing = addSqueeze(tl, cardsEnd - squeezeConfig.overlap);
  addLineup(tl, landing - lineupConfig.bottle.at);
}

/**
 * What fills the scene around each card: the big outlined word, the props and the counter.
 * Timed off the same card schedule as the cards themselves.
 */
function addCardExtras(tl: gsap.core.Timeline, at: number, vh: (n: number) => () => number): void {
  const c = featuresConfig;
  const k = c.card;
  const vw = (n: number) => () => (window.innerWidth * n) / 100;
  const words = gsap.utils.toArray<HTMLElement>('.features__word');
  const sets = gsap.utils.toArray<HTMLElement>('.features__set');
  const nums = gsap.utils.toArray<HTMLElement>('.features__num > span');
  const dots = gsap.utils.toArray<HTMLElement>('.features__dots > i');
  const first = at + k.first;
  const last = first + (words.length - 1) * k.gap;
  const lastOut = last + k.inDuration + k.hold;

  tl.fromTo('.features__count', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.5, immediateRender: true }, first)
    .to('.features__count', { autoAlpha: 0, y: -20, duration: 0.5 }, lastOut + k.outDuration * 0.5);

  words.forEach((word, i) => {
    const t = first + i * k.gap;
    const out = t + k.inDuration + k.hold; // when the card starts to leave
    const dir = i % 2 ? 1 : -1; // drifts away from the card's side
    const w = c.word;
    tl.fromTo(word, { autoAlpha: 0, x: vw(-dir * w.drift * 0.5) }, { autoAlpha: 1, duration: w.fade, immediateRender: true }, t)
      .to(word, { x: vw(dir * w.drift * 0.5), duration: out + w.fade - t, ease: 'none' }, t)
      .to(word, { autoAlpha: 0, duration: w.fade }, out);
    const strike = word.querySelector('.features__strike');
    if (strike) tl.fromTo(strike, { scaleX: 0 }, { scaleX: 1, duration: w.strike, ease: 'power2.out', immediateRender: true }, t + w.strikeAt);

    // The counter: the old number rolls up and out, the new one rolls in; its dot fills.
    if (i > 0) tl.to(nums[i - 1], { yPercent: -100, duration: c.count.swap }, t).to(dots[i - 1], { scale: 1, opacity: 0.35, duration: c.count.swap }, t);
    tl.fromTo(nums[i], { yPercent: i ? 100 : 0 }, { yPercent: 0, duration: c.count.swap, immediateRender: true }, t)
      .fromTo(dots[i], { scale: 1, opacity: 0.35 }, { scale: 1.6, opacity: 1, duration: c.count.swap, immediateRender: true }, t);

    // Props: in from their own side, idle, then out with the card.
    const p = c.props;
    const sugar = sets[i].querySelector('.prop--sugar');
    gsap.utils.toArray<HTMLElement>(sets[i].children).forEach((el, j) => {
      const d = parseFloat(el.dataset.depth!);
      const side = parseFloat(el.style.left) > 50 ? 1 : -1;
      const r = parseFloat(el.style.getPropertyValue('--r'));
      const top = parseFloat(el.style.top); // % of the scene, which is one screen tall
      const tin = t - p.lead + j * p.stagger;
      tl.fromTo(
        el,
        { x: vw(side * p.fly * d), y: vh(8 * d), rotation: r + side * 120, autoAlpha: 0 },
        { x: 0, y: 0, rotation: r, autoAlpha: 1, duration: p.in, ease: 'back.out(1.3)', immediateRender: true },
        tin,
      ).to(el, { y: vh(-3 * d), rotation: r + side * 8, duration: out - (tin + p.in), ease: 'sine.inOut' }, tin + p.in);
      if (sugar) {
        // Struck out, then they drop.
        const cross = el.querySelector('.prop__cross');
        if (cross) tl.fromTo(cross, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: p.cross, ease: 'back.out(2)', immediateRender: true }, t + p.crossAt + j * p.stagger);
        tl.to(el, { y: vh(120 - top), rotation: r + side * 90, duration: k.outDuration, ease: 'power2.in' }, out + j * p.stagger * 0.5);
      } else {
        // Clear off the top whatever the start height; the deeper ones lag a little (parallax).
        tl.to(el, { y: vh(-(top + 20)), rotation: r - side * 40, duration: k.outDuration * (1.15 - d * 0.15), ease: 'power2.in' }, out + j * p.stagger * 0.5);
      }
      tl.set(el, { autoAlpha: 0 }, out + k.outDuration * 1.2 + j * p.stagger * 0.5);
    });
  });
}

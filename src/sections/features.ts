import gsap from 'gsap';
import { bottleImage, content, flavours } from '../content';
import { heroSlot } from './hero';
import { smiley } from '../icons';
import { addLineup, lineupConfig } from './lineup';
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
    // at 0): the bottle rises on an arc, flips end over end while tipping diagonally toward the
    // viewer and spinning on its own axis, zooms in, then drops upright into the centre.
    flight: {
      at: 0.1,
      out: 1.5, // hero slot → top of the arc, mid-flip
      in: 1.8, // top of the arc → settled
      zoom: 1.55, // scale at mid-flip, relative to the settled size
      midX: 0.25, // fraction of the hero offset still left at the top of the arc
      lift: 14, // vh above the settled position at the top of the arc
      flip: 360, // deg in the screen plane, ends upright
      tip: 38, // deg of rotationX at mid-flip: the diagonal tumble toward the viewer
      tipY: -22, // deg of rotationY at mid-flip
      perspective: 1100, // px
      spin: 1, // turns around its own axis (image sequence) while in the air
    },
    // Fake motion blur: a pre-blurred still fades in over the bottle at full speed.
    blur: { peak: 0.85, sharp: 0.45 }, // blurred layer / sharp canvas opacity at mid-flip
    solidFade: 0.3, // the cream-filled backing (glass looks solid in the air) fades in/out this fast
    floatFade: 0.5, // the hero's idle float fades out over this long once the flight starts
    drift: 6, // design units (--u) toward the side opposite the card
  },
  wave: { at: 0, duration: 9 },
  note: { in: 2, out: 9.2, duration: 0.6 },
};

/** Drives the bottle's 360° turn (0..1), which the sequence player draws. */
export const bottleTurn = { progress: 0 };
let player: SequencePlayer | undefined;
/** The encoded turn, if `npm run frames` has produced it. Until then the bottle is a still image. */
const turn = (sequences.sequences as Record<string, SequenceInfo>).orange;

/** Starts the bottle's image-sequence player. Call once; it outlives choreography rebuilds. */
export function mountBottle(): SequencePlayer | undefined {
  const canvas = document.querySelector<HTMLCanvasElement>('.features__canvas');
  if (!turn || !canvas) return undefined;
  player = new SequencePlayer(canvas, turn, document.getElementById('features')!);
  return player;
}

export function renderFeatures(): string {
  const f = content.features;
  return `
<section class="scene features" id="features" aria-label="Why it's good">
  <svg class="features__wave" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path pathLength="1000" d="M-80 160 C 220 60, 420 300, 640 420 S 1000 700, 1180 560 S 1420 360, 1560 420" fill="none" stroke="var(--line)" stroke-width="34" stroke-linecap="round"/>
  </svg>

  <div class="features__bottle">
    <div class="features__drift">
      <div class="shadow"></div>
      <div class="bottle__float">
        ${bottleImage.solid ? `<img class="bottle__solid" src="${bottleImage.solid}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" decoding="async" />` : ''}
        ${
          turn
            ? `<canvas class="features__canvas" width="${bottleImage.width}" height="${bottleImage.height}" role="img" aria-label="A bottle of Jouci ${flavours.orange.name} turning"></canvas>`
            : `<img class="features__canvas" src="${flavours.orange.still}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" loading="lazy" />`
        }
        ${bottleImage.blur ? `<img class="bottle__blur" src="${bottleImage.blur}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" decoding="async" />` : ''}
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
  gsap.set(bottle, { transformPerspective: f.perspective });
  // The path: up the arc (decelerating), then down into place.
  tl.fromTo(
    bottle,
    { x: () => from().x, y: () => from().y, scale: () => from().scale },
    { x: () => from().x * f.midX, y: vh(-f.lift), scale: f.zoom, duration: f.out, ease: 'power1.out', immediateRender: true },
    f.at,
  )
    .to(bottle, { x: 0, y: 0, scale: 1, duration: f.in, ease: 'power2.inOut' }, mid)
    // The tumble: end over end in the screen plane, tipping diagonally toward the viewer.
    .fromTo(
      bottle,
      { rotation: () => from().rotation, rotationX: 0, rotationY: 0 },
      { rotation: () => (from().rotation + f.flip) / 2, rotationX: f.tip, rotationY: f.tipY, duration: f.out, ease: 'sine.in', immediateRender: true },
      f.at,
    )
    .to(bottle, { rotation: f.flip, rotationX: 0, rotationY: 0, duration: f.in, ease: 'power2.out' }, mid)
    // Motion blur and shadow: blurred at full speed, the contact shadow only while grounded.
    .fromTo('.bottle__blur', { autoAlpha: 0 }, { autoAlpha: b.blur.peak, duration: f.out, ease: 'power2.in', immediateRender: true }, f.at)
    .to('.bottle__blur', { autoAlpha: 0, duration: f.in * 0.7, ease: 'power2.out' }, mid)
    .fromTo('.features__canvas', { autoAlpha: 1 }, { autoAlpha: b.blur.sharp, duration: f.out, ease: 'power2.in', immediateRender: true }, f.at)
    .to('.features__canvas', { autoAlpha: 1, duration: f.in * 0.7, ease: 'power2.out' }, mid)
    // In the air the glass looks solid (a cream-filled copy behind the canvas), not see-through.
    .fromTo('.bottle__solid', { autoAlpha: 0 }, { autoAlpha: 1, duration: b.solidFade, immediateRender: true }, f.at)
    .to('.bottle__solid', { autoAlpha: 0, duration: b.solidFade }, settled - b.solidFade)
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

  // The bottle spins on its own axis while in the air, then the 360° turn runs from the moment
  // it settles until the last card leaves. Whole turns, so it always lands and ends facing front.
  const turnTo = () => player?.setProgress(bottleTurn.progress);
  tl.fromTo(bottleTurn, { progress: 0 }, { progress: f.spin, duration: f.out + f.in, ease: 'power1.inOut', onUpdate: turnTo, immediateRender: true }, f.at)
    .to(bottleTurn, { progress: f.spin + 1, duration: cardsEnd - settled, onUpdate: turnTo }, settled);

  tl.fromTo('.features__note', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: c.note.duration }, at + c.note.in)
    .to('.features__note', { autoAlpha: 0, duration: c.note.duration }, at + c.note.out)
    .to('.features__drift', { x: 0, duration: 1, ease: 'sine.inOut' }, cardsEnd - 0.6)
    .to('.features__wave', { autoAlpha: 0, duration: 0.8 }, cardsEnd);

  addLineup(tl, cardsEnd - lineupConfig.overlap);
}

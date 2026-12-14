import gsap from 'gsap';
import { bottleImage, content, flavours } from '../content';
import { heroSlot } from './hero';
import { smiley } from '../icons';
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
    // at 0): the bottle rises on an arc, zooms in and drops upright into the centre. The tumble
    // itself (end over end, tipping toward the viewer, spinning on its own axis) is rendered in
    // Blender (render_all.py --toss): here the page only moves and scales it.
    flight: {
      at: 0.1,
      out: 1.5, // hero slot → top of the arc
      in: 1.8, // top of the arc → settled
      zoom: 1.55, // scale at the top of the arc, relative to the settled size
      midX: 0.25, // fraction of the hero offset still left at the top of the arc
      lift: 14, // vh above the settled position at the top of the arc
      ease: 'power1.inOut', // scroll → toss frame
      flip: 360, // deg: only until the toss frames are encoded, a flat flip in the screen plane
    },
    floatFade: 0.5, // the hero's idle float fades out over this long once the flight starts
    drift: 6, // design units (--u) toward the side opposite the card
  },
  wave: { at: 0, duration: 9 },
  note: { in: 2, out: 9.2, duration: 0.6 },
};

/** Drives the bottle's 360° turn (0..1), which the sequence player draws. */
export const bottleTurn = { progress: 0 };
/** Drives the toss (0..1, first → last frame). */
const bottleToss = { progress: 0 };
let player: SequencePlayer | undefined;
let tossPlayer: SequencePlayer | undefined;
type TossInfo = SequenceInfo & { box: { cx: number; cy: number; side: number } };
const seqs = sequences.sequences as Record<string, SequenceInfo>;
/** The encoded turn, if `npm run frames` has produced it. Until then the bottle is a still image. */
const turn = seqs.orange;
/** The encoded toss (square frames centred on the bottle's pivot), if rendered. */
const toss = seqs.toss as TossInfo | undefined;

/** Turns the features bottle (0..1 = one full turn). Used by the phone choreography. */
export function turnBottle(p: number): void {
  player?.setProgress(p);
}

/**
 * Starts the bottle's image-sequence players. Call once; they outlive choreography rebuilds.
 * `motion`: the scroll choreography runs (the toss plays only there). Returns the player the
 * loader should wait for: the toss, which plays first, where it runs; otherwise the turn.
 */
export function mountBottle(motion: boolean, reduced = false): SequencePlayer | undefined {
  const canvas = document.querySelector<HTMLCanvasElement>('.features__canvas');
  if (!turn || !canvas) return undefined;
  // Reduced motion: one bottle frame, and nothing else downloads.
  player = new SequencePlayer(canvas, turn, document.getElementById('features')!, { still: reduced });
  if (reduced) return player;
  // The double-resolution still for the zoom (squeeze.ts) waits until the turn has loaded.
  const hd = document.querySelector<HTMLImageElement>('.bottle__hd');
  if (hd) player.ready(1).then(() => (hd.src = hd.dataset.src!));
  const tossCanvas = document.querySelector<HTMLCanvasElement>('.bottle__toss');
  if (motion && toss && tossCanvas) tossPlayer = new SequencePlayer(tossCanvas, toss, tossCanvas, { loop: false });
  return tossPlayer ?? player;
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
        ${
          turn
            ? `<canvas class="features__canvas" width="${bottleImage.width}" height="${bottleImage.height}" role="img" aria-label="A bottle of Jouci ${flavours.orange.name} turning"></canvas>`
            : `<img class="features__canvas" src="${flavours.orange.still}" width="${bottleImage.width}" height="${bottleImage.height}" alt="" loading="lazy" />`
        }
        ${toss ? `<canvas class="bottle__toss" width="${toss.width}" height="${toss.height}" style="--cx:${toss.box.cx};--cy:${toss.box.cy};--side:${toss.box.side}" aria-hidden="true"></canvas>` : ''}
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

  // The bottle leaves the hero slot, tumbles while zooming toward the viewer, and settles
  // upright at the centre.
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
    .to(bottle, { x: 0, y: 0, scale: 1, duration: f.in, ease: 'power2.inOut' }, mid);
  if (toss) {
    // The rendered toss takes over from the turn for the whole flight. Its first frame is the
    // hero pose with the hero's tilt rendered in, so the element itself stops tilting.
    const flip = 0.001; // an instant swap that still reverses when scrolling back
    tl.fromTo(bottle, { rotation: () => from().rotation }, { rotation: 0, duration: flip, immediateRender: true }, f.at)
      .fromTo('.bottle__toss', { autoAlpha: 0 }, { autoAlpha: 1, duration: flip, immediateRender: true }, f.at)
      .fromTo('.features__canvas', { autoAlpha: 1 }, { autoAlpha: 0, duration: flip, immediateRender: true }, f.at)
      .to('.bottle__toss', { autoAlpha: 0, duration: flip }, settled)
      .to('.features__canvas', { autoAlpha: 1, duration: flip }, settled)
      .fromTo(
        bottleToss,
        { progress: 0 },
        { progress: 1, duration: f.out + f.in, ease: f.ease, immediateRender: true, onUpdate: () => tossPlayer?.setProgress(bottleToss.progress) },
        f.at,
      );
  } else {
    // Until the toss is rendered: a flat flip in the screen plane.
    tl.fromTo(bottle, { rotation: () => from().rotation }, { rotation: f.flip, duration: f.out + f.in, ease: f.ease, immediateRender: true }, f.at);
  }
  tl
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

  // The 360° turn runs from the moment the bottle settles until the last card leaves: a whole
  // turn, so it lands and ends facing front.
  const turnTo = () => player?.setProgress(bottleTurn.progress);
  tl.fromTo(bottleTurn, { progress: 0 }, { progress: 1, duration: cardsEnd - settled, onUpdate: turnTo, immediateRender: true }, settled);

  tl.fromTo('.features__note', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: c.note.duration }, at + c.note.in)
    .to('.features__note', { autoAlpha: 0, duration: c.note.duration }, at + c.note.out)
    .to('.features__drift', { x: 0, duration: 1, ease: 'sine.inOut' }, cardsEnd - 0.6)
    .to('.features__wave', { autoAlpha: 0, duration: 0.8 }, cardsEnd);

  // Scene 4: the zoom with the headline behind; scene 5: the bottle lands in the lineup.
  const landing = addSqueeze(tl, cardsEnd - squeezeConfig.overlap);
  addLineup(tl, landing - lineupConfig.bottle.at);
}

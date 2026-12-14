import gsap from 'gsap';
import { content, flavours } from '../content';
import { smiley } from '../icons';
import { addLineup, lineupConfig } from './lineup';
import { SequencePlayer, type SequenceInfo } from '../sequence';
import sequences from '../sequences.json';

/**
 * Scene 3: pinned bottle turn with four feature cards and the wavy line.
 * Scenes 3 → 5 run on one timeline, so the bottle is one element from the moment
 * it flies in until it lands in the lineup. Timings are relative to the start of scene 3.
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
    at: 0.5,
    duration: 1.7,
    from: { x: 45, y: 75, rotation: 35, scale: 1.35 }, // x/y in vw/vh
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
      ${
        turn
          ? `<canvas class="features__canvas" width="500" height="900" role="img" aria-label="A bottle of Jouci ${flavours.orange.name} turning"></canvas>`
          : `<img class="features__canvas" src="${flavours.orange.still}" width="500" height="900" alt="" loading="lazy" />`
      }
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
  const vw = (n: number) => () => (window.innerWidth * n) / 100;
  const vh = (n: number) => () => (window.innerHeight * n) / 100;

  tl.addLabel('features', at);

  // Wavy line draws itself across the whole scene.
  // pathLength is 1000 (not 1) because GSAP rounds px values.
  tl.fromTo('.features__wave path', { strokeDashoffset: 1000, strokeDasharray: 1000 }, { strokeDashoffset: 0, duration: c.wave.duration }, at + c.wave.at);

  // Bottle flies in from the bottom right, tilted, and settles upright.
  const b = c.bottle;
  tl.fromTo(
    '.features__bottle',
    { x: vw(b.from.x), y: vh(b.from.y), rotation: b.from.rotation, scale: b.from.scale },
    { x: 0, y: 0, rotation: 0, scale: 1, duration: b.duration, ease: 'power3.out', immediateRender: true },
    at + b.at,
  );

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

  // The 360° turn runs from the moment the bottle settles until the last card leaves.
  tl.fromTo(bottleTurn, { progress: 0 }, { progress: 1, duration: cardsEnd - (at + b.at + b.duration), onUpdate: () => player?.setProgress(bottleTurn.progress) }, at + b.at + b.duration);

  tl.fromTo('.features__note', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: c.note.duration }, at + c.note.in)
    .to('.features__note', { autoAlpha: 0, duration: c.note.duration }, at + c.note.out)
    .to('.features__drift', { x: 0, duration: 1, ease: 'sine.inOut' }, cardsEnd - 0.6)
    .to('.features__wave', { autoAlpha: 0, duration: 0.8 }, cardsEnd);

  addLineup(tl, cardsEnd - lineupConfig.overlap);
}

/**
 * Canvas image-sequence player for the pre-rendered bottle turn.
 *
 * - Paints a tiny blurred placeholder at once, then frame 0 (eager).
 * - Loads progressively: every 8th frame, then every 4th, every 2nd, then the rest,
 *   so a coarse turn works almost immediately and sharpens as frames arrive.
 * - Always draws the nearest loaded frame (wrapping: the sequence is a full 360°).
 * - Redraws only when the frame to show changes, and only inside requestAnimationFrame.
 * - Canvas backing store = CSS size × devicePixelRatio (capped at 2).
 * - Nothing past frame 0 loads until the target element is near the viewport
 *   (or, with `lazy`, nothing at all until start() is called).
 */

export interface SequenceInfo {
  count: number;
  path: string;
  formats: string[];
  width: number;
  height: number;
  /** Encoded widths: d desktop, m mobile, s small (lineup spins). Not every sequence has all. */
  sizes: Partial<Record<FrameSize, number>>;
  placeholder: string;
}

export type FrameSize = 'd' | 'm' | 's';

export interface PlayerOptions {
  /** Fixed frame size; default: d on desktop, m below the mobile breakpoint. */
  size?: FrameSize;
  /** Load nothing (not even frame 0) until start() is called. */
  lazy?: boolean;
  /** Only ever load and show frame 0 (prefers-reduced-motion: a single bottle frame). */
  still?: boolean;
  /** false for a one-way sequence (the toss): progress 0..1 maps to first..last frame, no wrap. */
  loop?: boolean;
}

export const sequenceConfig = {
  concurrency: 6,
  maxDpr: 2,
  mobileBreakpoint: 768,
  passes: [8, 4, 2, 1],
  rootMargin: '100% 0px',
};

// 1×1 AVIF, used once to detect decoder support.
const AVIF_PROBE =
  'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=';

let avifSupport: Promise<boolean> | undefined;
function supportsAvif(): Promise<boolean> {
  avifSupport ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.width > 0);
    img.onerror = () => resolve(false);
    img.src = AVIF_PROBE;
  });
  return avifSupport;
}

/** Frame indices in progressive order: 0, every 8th, every 4th, every 2nd, then all. */
export function loadOrder(count: number, passes = sequenceConfig.passes): number[] {
  const seen = new Set<number>([0]);
  const order = [0];
  for (const step of passes) {
    for (let i = 0; i < count; i += step) {
      if (!seen.has(i)) {
        seen.add(i);
        order.push(i);
      }
    }
  }
  return order;
}

export class SequencePlayer {
  private ctx: CanvasRenderingContext2D;
  private frames: (ImageBitmap | undefined)[];
  private loadedCount = 0;
  private wanted = 0;
  private drawn = -1;
  private placeholder?: HTMLImageElement;
  private raf = 0;
  private started = false;
  private destroyed = false;
  private waiters: { n: number; resolve: () => void }[] = [];
  private io?: IntersectionObserver;
  private ro: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    private info: SequenceInfo,
    /** Element whose visibility starts the full load (default: the canvas). */
    trigger: Element = canvas,
    private options: PlayerOptions = {},
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.frames = new Array(info.count);

    const ph = new Image();
    ph.onload = () => {
      this.placeholder = ph;
      this.invalidate();
    };
    ph.src = info.placeholder;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);

    if (options.lazy) return;
    if (options.still) {
      this.load([0]);
      return;
    }
    // Frame 0 is eager; the rest waits until the bottle is (nearly) on screen.
    this.load([0]);
    this.io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          this.io?.disconnect();
          this.start();
        }
      },
      { rootMargin: sequenceConfig.rootMargin },
    );
    this.io.observe(trigger);
  }

  /** 0..1 around the full turn (or first → last frame of a one-way sequence). */
  setProgress(p: number) {
    const n = this.info.count;
    const i = this.loops ? ((Math.floor(p * n) % n) + n) % n : Math.round(Math.min(1, Math.max(0, p)) * (n - 1));
    if (i !== this.wanted) {
      this.wanted = i;
      this.invalidate();
    }
  }

  /** Resolves once `fraction` of the frames (in load order) are decoded. */
  ready(fraction: number): Promise<void> {
    const n = Math.ceil(this.info.count * fraction);
    if (this.loadedCount >= n) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push({ n, resolve }));
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.io?.disconnect();
    this.ro.disconnect();
    this.frames.forEach((f) => f?.close());
  }

  /** Loads every frame, in progressive order. */
  start() {
    if (this.started) return;
    this.started = true;
    const order = loadOrder(this.info.count);
    this.load(this.options.lazy ? order : order.slice(1)); // frame 0 is already loading unless lazy
  }

  private async url(i: number): Promise<string> {
    const size = this.options.size ?? (window.innerWidth < sequenceConfig.mobileBreakpoint ? 'm' : 'd');
    const fmt = this.info.formats.includes('avif') && (await supportsAvif()) ? 'avif' : 'webp';
    return `${this.info.path}${size}_${String(i).padStart(3, '0')}.${fmt}`;
  }

  private async load(indices: number[]) {
    const queue = [...indices];
    const worker = async () => {
      while (queue.length && !this.destroyed) {
        const i = queue.shift()!;
        if (this.frames[i]) continue;
        try {
          const res = await fetch(await this.url(i));
          const bmp = await createImageBitmap(await res.blob());
          if (this.destroyed) return bmp.close();
          this.frames[i] = bmp;
          this.loadedCount++;
          this.waiters = this.waiters.filter((w) => (this.loadedCount >= w.n ? (w.resolve(), false) : true));
          // Redraw only if this frame is closer to the wanted one than what's on screen.
          if (this.drawn < 0 || this.distance(i) < this.distance(this.drawn)) this.invalidate();
        } catch {
          // A missing frame just means the player keeps showing its nearest neighbour.
        }
      }
    };
    await Promise.all(Array.from({ length: sequenceConfig.concurrency }, worker));
  }

  private get loops() {
    return this.options.loop !== false;
  }

  private distance(i: number) {
    const n = this.info.count;
    const d = Math.abs(i - this.wanted) % n;
    return this.loops ? Math.min(d, n - d) : d;
  }

  private nearestLoaded(): number {
    const n = this.info.count;
    for (let d = 0; d <= (this.loops ? n / 2 : n); d++) {
      const a = this.loops ? (this.wanted + d) % n : this.wanted + d;
      if (a < n && this.frames[a]) return a;
      const b = this.loops ? (this.wanted - d + n) % n : this.wanted - d;
      if (b >= 0 && this.frames[b]) return b;
    }
    return -1;
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, sequenceConfig.maxDpr);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (w && h && (w !== this.canvas.width || h !== this.canvas.height)) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.drawn = -1; // resizing clears the canvas
      this.invalidate();
    }
  }

  private invalidate() {
    if (!this.raf) this.raf = requestAnimationFrame(() => this.draw());
  }

  private draw() {
    this.raf = 0;
    const i = this.nearestLoaded();
    const { width: w, height: h } = this.canvas;
    if (i < 0) {
      if (this.placeholder && this.drawn !== -2) {
        this.ctx.clearRect(0, 0, w, h);
        this.ctx.drawImage(this.placeholder, 0, 0, w, h);
        this.drawn = -2;
      }
      return;
    }
    if (i === this.drawn) return;
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.drawImage(this.frames[i]!, 0, 0, w, h);
    this.drawn = i;
  }
}

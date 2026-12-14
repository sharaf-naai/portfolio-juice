// Encode Blender PNG output for the web.
//
//   assets-src/render/orange/turn_001…096.png  →  public/seq/orange/d_000….webp (desktop, 500 px)
//                                                public/seq/orange/m_000….webp (mobile, 300 px)
//                                                (+ .avif for both when AVIF is smaller overall)
//   assets-src/render/<flavour>/still.png      →  public/img/bottle-<flavour>.webp (lineup / hero stills)
//   assets-src/render/orange-hd/still.png      →  public/img/bottle-orange-hd.webp (2× still for the zoom)
//   assets-src/render/orange/toss_001…049.png  →  public/seq/toss/d_000….webp (the flight; square around
//                                                the pivot, sharp, with see-through glass)
//
// Every image is cropped to the same box: the union of the bottle's silhouette over all renders,
// padded, and centred on the turn axis, so nothing is cut off and the bottle never shifts sideways.
//   (node scripts/encode-frames.mjs --stills: stills only)
//   assets-src/render/fruit/<id>.png           →  public/img/fruit-<id>.webp (lineup cutouts, trimmed)
//   src/sequences.json                          ←  frame counts, sizes, formats, and a tiny blurred
//                                                  placeholder (base64) for instant first paint
//
// Targets (CLAUDE.md): ≤ 45 KB per desktop frame, ≤ 4.5 MB per full sequence.
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const config = {
  // Which turns to encode, at which sizes: the orange turn plays big on the page; every flavour
  // spins in the lineup (orange reuses its big frames, already loaded). A turn still rendering is skipped.
  sequences: { orange: ['d', 'm'], mojito: ['s'], grape: ['s'] },
  turnFrames: 96,
  sizes: { d: 500, m: 300, s: 220 }, // capped at the crop width: never upscaled
  crop: { alpha: 8, pad: 24 }, // source px around the silhouette
  solid: { edge: 64 }, // alpha above which a pixel counts as the silhouette's edge
  webp: { quality: 70, alphaQuality: 70, effort: 6, smartSubsample: true },
  avif: { quality: 55, effort: 6 },
  stillWidth: 500,
  hd: { quality: 80 }, // the 2× front still, shown only while the bottle is zoomed in
  // The toss: square frames centred on the bottle's pivot. Smaller than the turn per bottle pixel:
  // it is always moving fast. Rendered at --scale 60 of 1800 px square (render_all.py TOSS).
  // solid: fill the glass with cream (opaque). Off: real see-through glass (Sharaf's call).
  toss: { frames: 49, sizes: { d: 900, m: 560 }, turnSize: 1800, solid: false },
  fruitWidth: 360, // px: the largest fruit shows ~10 design units wide, so this covers 2x screens
  placeholderWidth: 24,
  budget: { frameKB: 45, sequenceMB: 4.5 },
};

const kb = (n) => (n / 1024).toFixed(1);
// --stills: encode only the front stills (e.g. while the turn is still rendering) and keep
// whatever sequences the manifest already lists.
const stillsOnly = process.argv.includes('--stills');
// --toss: encode only the toss (e.g. while the turns are re-rendering); keep everything else.
const tossOnly = process.argv.includes('--toss');
const manifestPath = `${root}src/sequences.json`;
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const manifest = tossOnly ? structuredClone(previous) : { sequences: stillsOnly ? previous.sequences ?? {} : {} };

const renders = `${root}assets-src/render`;
// Front-facing renders only (turn frames and stills): the toss tumbles, so it has its own box.
const pngs = (id) => (existsSync(`${renders}/${id}`) ? readdirSync(`${renders}/${id}`).filter((f) => /^(turn_\d+|still)\.png$/.test(f)).map((f) => `${renders}/${id}/${f}`) : []);

/** The shared crop box: union of every render's silhouette, padded, symmetric about the turn axis. */
async function cropBox() {
  let l = Infinity, t = Infinity, r = -1, b = -1, W = 0, H = 0;
  for (const file of ['orange', 'mojito', 'grape'].flatMap(pngs)) {
    // A frame Blender is still writing can't be read yet: skip it (every render shares one geometry).
    const res = await sharp(file).extractChannel(3).raw().toBuffer({ resolveWithObject: true }).catch(() => null);
    if (!res) continue;
    const { data, info } = res;
    W = info.width;
    H = info.height;
    for (let y = 0; y < H; y++) {
      const row = y * W;
      for (let x = 0; x < W; x++) {
        if (data[row + x] <= config.crop.alpha) continue;
        if (x < l) l = x;
        if (x > r) r = x;
        if (y < t) t = y;
        if (y > b) b = y;
      }
    }
  }
  const p = config.crop.pad;
  const half = Math.ceil(Math.max(W / 2 - l, r + 1 - W / 2)) + p;
  const left = Math.max(0, W / 2 - half);
  const top = Math.max(0, t - p);
  const width = Math.min(W, half * 2);
  const height = Math.min(H - top, b + 1 + p - top) & ~1;
  return { left, top, width, height };
}
const crop = await cropBox();
console.log('crop', crop);
const cropped = (file) => sharp(file).extract(crop);

// The toss (features.ts): the bottle tumbles through the air, solid, instead of showing what it
// flies over: its glass is filled with cream. A pixel is inside the silhouette when it lies
// between the outer edges of both its row and its column (the bottle is near-convex at any angle);
// the edges keep their anti-aliasing.
const cream = /--cream:\s*(#[0-9a-f]{6})/i.exec(readFileSync(`${root}src/styles/tokens.css`, 'utf8'))[1];
const [cr, cg, cb] = [1, 3, 5].map((i) => parseInt(cream.slice(i, i + 2), 16));
async function solidify(img) {
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const edge = (x, y) => data[(y * w + x) * 4 + 3] > config.solid.edge;
  const rows = Array.from({ length: h }, (_, y) => { let l = -1, r = -1; for (let x = 0; x < w; x++) if (edge(x, y)) { if (l < 0) l = x; r = x; } return [l, r]; });
  const cols = Array.from({ length: w }, (_, x) => { let t = -1, b = -1; for (let y = 0; y < h; y++) if (edge(x, y)) { if (t < 0) t = y; b = y; } return [t, b]; });
  const out = Buffer.alloc(data.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a0 = data[i + 3] / 255;
      const inside = rows[y][0] >= 0 && x >= rows[y][0] && x <= rows[y][1] && y >= cols[x][0] && y <= cols[x][1];
      out[i] = Math.round(data[i] * a0 + cr * (1 - a0));
      out[i + 1] = Math.round(data[i + 1] * a0 + cg * (1 - a0));
      out[i + 2] = Math.round(data[i + 2] * a0 + cb * (1 - a0));
      out[i + 3] = inside ? 255 : data[i + 3];
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } });
}

const tossFrames = existsSync(`${renders}/orange`) ? readdirSync(`${renders}/orange`).filter((f) => /^toss_\d+\.png$/.test(f)).sort() : [];
if (stillsOnly) {
  // keep the previous toss
} else if (tossFrames.length < config.toss.frames) {
  console.warn(`skip toss: ${tossFrames.length}/${config.toss.frames} frames rendered`);
  if (previous.sequences?.toss) manifest.sequences.toss = previous.sequences.toss;
} else {
  const src = (f) => `${renders}/orange/${f}`;
  const W = (await sharp(src(tossFrames[0])).metadata()).width;
  const k = W / config.toss.turnSize; // toss px per turn-render px (same mm per pixel at 100%)
  // Square box centred on the pivot (the image centre), large enough for every frame.
  let half = 0;
  for (const f of tossFrames) {
    const { data } = await sharp(src(f)).extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (data[y * W + x] > config.crop.alpha) half = Math.max(half, Math.abs(x + 0.5 - W / 2), Math.abs(y + 0.5 - W / 2));
  }
  half = Math.min(W / 2, Math.ceil(half + config.crop.pad * k));
  const box = { left: Math.round(W / 2 - half), top: Math.round(W / 2 - half), width: 2 * half, height: 2 * half };
  const out = `${root}public/seq/toss`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const totals = { webp: 0, avif: 0 };
  let maxD = 0;
  for (const [i, f] of tossFrames.entries()) {
    const n = String(i).padStart(3, '0');
    const solid = config.toss.solid ? await (await solidify(sharp(src(f)).extract(box))).png().toBuffer() : await sharp(src(f)).extract(box).png().toBuffer();
    for (const [key, w] of Object.entries(config.toss.sizes)) {
      const base = sharp(solid).resize({ width: Math.min(w, box.width) });
      const webp = await base.clone().webp(config.webp).toBuffer();
      const avif = await base.clone().avif(config.avif).toBuffer();
      writeFileSync(`${out}/${key}_${n}.webp`, webp);
      writeFileSync(`${out}/${key}_${n}.avif`, avif);
      if (key === 'd') { totals.webp += webp.length; totals.avif += avif.length; maxD = Math.max(maxD, Math.min(webp.length, avif.length)); }
    }
    process.stdout.write(`\rtoss ${i + 1}/${tossFrames.length}`);
  }
  console.log();
  const useAvif = totals.avif < totals.webp;
  if (!useAvif) for (const f of readdirSync(out)) if (f.endsWith('.avif')) rmSync(`${out}/${f}`);
  const placeholder = await sharp(src(tossFrames[0])).extract(box).resize({ width: config.placeholderWidth }).webp({ quality: 40, alphaQuality: 50 }).toBuffer();
  // Where the square sits on the bottle element (sized by the turn's crop box): the pivot is the
  // turn render's centre (500, 900 of 1000×1800).
  const side = box.width / k;
  manifest.sequences.toss = {
    count: tossFrames.length,
    path: '/seq/toss/',
    formats: useAvif ? ['avif', 'webp'] : ['webp'],
    width: box.width,
    height: box.height,
    sizes: config.toss.sizes,
    placeholder: `data:image/webp;base64,${placeholder.toString('base64')}`,
    box: { cx: (500 - crop.left) / crop.width, cy: (900 - crop.top) / crop.height, side: side / crop.width },
  };
  const ref = useAvif ? totals.avif : totals.webp;
  console.log(`toss: ${box.width}px box, shipping ${manifest.sequences.toss.formats.join(' + ')}, d ${kb(ref / tossFrames.length)} KB/frame (${(ref / 1048576).toFixed(2)} MB), largest ${kb(maxD)} KB`);
  if (maxD / 1024 > config.budget.frameKB || ref / 1048576 > config.budget.sequenceMB) console.warn('⚠ toss is over budget');
}


for (const [id, keys] of stillsOnly || tossOnly ? [] : Object.entries(config.sequences)) {
  const src = `${root}assets-src/render/${id}`;
  const frames = existsSync(src) ? readdirSync(src).filter((f) => /^turn_\d+\.png$/.test(f)).sort() : [];
  if (frames.length < config.turnFrames) {
    console.warn(`skip ${id}: ${frames.length}/${config.turnFrames} turn frames rendered`);
    if (previous.sequences?.[id]) manifest.sequences[id] = previous.sequences[id];
    continue;
  }
  const sizes = Object.fromEntries(keys.map((k) => [k, config.sizes[k]]));
  const out = `${root}public/seq/${id}`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const totals = { webp: { d: 0, m: 0, s: 0 }, avif: { d: 0, m: 0, s: 0 } };
  const ref = keys.includes('d') ? 'd' : keys[0]; // size the budget and AVIF choice are judged on
  let maxD = 0;
  for (const [i, f] of frames.entries()) {
    const n = String(i).padStart(3, '0');
    for (const [k, w] of Object.entries(sizes)) {
      const base = cropped(`${src}/${f}`).resize({ width: Math.min(w, crop.width) });
      const webp = await base.clone().webp(config.webp).toBuffer();
      const avif = await base.clone().avif(config.avif).toBuffer();
      writeFileSync(`${out}/${k}_${n}.webp`, webp);
      writeFileSync(`${out}/${k}_${n}.avif`, avif);
      totals.webp[k] += webp.length;
      totals.avif[k] += avif.length;
      if (k === ref) maxD = Math.max(maxD, Math.min(webp.length, avif.length));
    }
    process.stdout.write(`\r${id} ${i + 1}/${frames.length}`);
  }
  console.log();

  // Keep AVIF only if it is smaller overall; WebP always ships as the fallback.
  const useAvif = totals.avif[ref] < totals.webp[ref];
  if (!useAvif) for (const f of readdirSync(out)) if (f.endsWith('.avif')) rmSync(`${out}/${f}`);

  const placeholder = await cropped(`${src}/${frames[0]}`)
    .resize({ width: config.placeholderWidth })
    .webp({ quality: 40, alphaQuality: 50 })
    .toBuffer();

  manifest.sequences[id] = {
    count: frames.length,
    path: `/seq/${id}/`,
    formats: useAvif ? ['avif', 'webp'] : ['webp'],
    width: crop.width,
    height: crop.height,
    sizes,
    placeholder: `data:image/webp;base64,${placeholder.toString('base64')}`,
  };

  for (const fmt of ['webp', 'avif']) {
    const parts = keys.map((k) => `${k} ${kb(totals[fmt][k] / frames.length)} KB/frame (${(totals[fmt][k] / 1048576).toFixed(2)} MB)`);
    console.log(`${id} ${fmt}: ${parts.join(', ')}`);
  }
  console.log(`${id}: shipping ${manifest.sequences[id].formats.join(' + ')}, largest ${ref} frame ${kb(maxD)} KB`);
  const seqMB = Math.min(totals.webp[ref], totals.avif[ref]) / 1048576;
  if (maxD / 1024 > config.budget.frameKB || seqMB > config.budget.sequenceMB) {
    console.warn(`⚠ ${id} is over budget (≤ ${config.budget.frameKB} KB/frame, ≤ ${config.budget.sequenceMB} MB)`);
  }
}

// Stills: hero/lineup bottles. Orange reuses the first turn frame (front view).
mkdirSync(`${root}public/img`, { recursive: true });
const stills = tossOnly ? manifest.stills : {};
for (const id of tossOnly ? [] : ['orange', 'mojito', 'grape']) {
  const src = id === 'orange' ? `${root}assets-src/render/orange/turn_001.png` : `${root}assets-src/render/${id}/still.png`;
  if (!existsSync(src)) {
    console.warn(`skip still ${id}: ${src} missing`);
    continue;
  }
  const buf = await cropped(src).resize({ width: Math.min(config.stillWidth, crop.width) }).webp(config.webp).toBuffer();
  writeFileSync(`${root}public/img/bottle-${id}.webp`, buf);
  const m = await sharp(buf).metadata();
  stills[id] = { src: `/img/bottle-${id}.webp`, width: m.width, height: m.height };
  console.log(`still ${id}: ${kb(buf.length)} KB`);
}
manifest.stills = stills;

// The double-resolution front still (render_all.py --still orange --scale 200): same crop, ×2.
const hdSrc = `${renders}/orange-hd/still.png`;
if (!tossOnly && stills.orange && existsSync(hdSrc)) {
  const k = (await sharp(hdSrc).metadata()).width / 1000; // renders are 1000 px wide at 100%
  const box = Object.fromEntries(Object.entries(crop).map(([key, v]) => [key, Math.round(v * k)]));
  const buf = await sharp(hdSrc).extract(box).webp({ ...config.webp, quality: config.hd.quality }).toBuffer();
  writeFileSync(`${root}public/img/bottle-orange-hd.webp`, buf);
  stills.orange.hd = '/img/bottle-orange-hd.webp';
  console.log(`hd still: ${box.width}×${box.height}, ${kb(buf.length)} KB`);
}

// Fruit cutouts for the lineup, trimmed to their edges.
const fruit = tossOnly ? manifest.fruit : {};
for (const id of tossOnly ? [] : ['orange', 'slice', 'grape', 'lime']) {
  const src = `${renders}/fruit/${id}.png`;
  if (!existsSync(src)) continue;
  const trimmed = await sharp(src).trim({ threshold: 1 }).png().toBuffer();
  const buf = await sharp(trimmed).resize({ width: config.fruitWidth, height: config.fruitWidth, fit: 'inside' }).webp({ ...config.webp, quality: 82, alphaQuality: 90 }).toBuffer();
  writeFileSync(`${root}public/img/fruit-${id}.webp`, buf);
  const m = await sharp(buf).metadata();
  fruit[id] = { src: `/img/fruit-${id}.webp`, width: m.width, height: m.height };
  console.log(`fruit ${id}: ${kb(buf.length)} KB`);
}
manifest.fruit = fruit;

writeFileSync(`${root}src/sequences.json`, JSON.stringify(manifest, null, 2) + '\n');
console.log('wrote src/sequences.json');

// Point the hero preload at the real still (it's the LCP image).
if (!tossOnly && stills.orange) {
  const html = `${root}index.html`;
  writeFileSync(html, readFileSync(html, 'utf8').replace(/(<link rel="preload" as="image" href=")[^"]+/, `$1${stills.orange.src}`));
  console.log('index.html preload ->', stills.orange.src);
}

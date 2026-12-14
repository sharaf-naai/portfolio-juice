// Encode Blender PNG output for the web.
//
//   assets-src/render/orange/turn_001…096.png  →  public/seq/orange/d_000….webp (desktop, 500 px)
//                                                public/seq/orange/m_000….webp (mobile, 300 px)
//                                                (+ .avif for both when AVIF is smaller overall)
//   assets-src/render/<flavour>/still.png      →  public/img/bottle-<flavour>.webp (lineup / hero stills)
//                                                public/img/bottle-orange-solid.webp (front view, glass filled with cream)
//                                                public/img/bottle-orange-blur.webp (fake motion blur for the toss)
//
// Every image is cropped to the same box: the union of the bottle's silhouette over all renders,
// padded, and centred on the turn axis, so nothing is cut off and the bottle never shifts sideways.
//   (node scripts/encode-frames.mjs --stills: stills only)
//   src/sequences.json                          ←  frame counts, sizes, formats, and a tiny blurred
//                                                  placeholder (base64) for instant first paint
//
// Targets (CLAUDE.md): ≤ 45 KB per desktop frame, ≤ 4.5 MB per full sequence.
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const config = {
  sequences: ['orange'],
  sizes: { d: 500, m: 300 }, // capped at the crop width: never upscaled
  crop: { alpha: 8, pad: 24 }, // source px around the silhouette
  blur: { width: 160, sigma: 3, quality: 60 },
  solid: { edge: 64 }, // alpha above which a pixel counts as the silhouette's edge
  webp: { quality: 70, alphaQuality: 70, effort: 6, smartSubsample: true },
  avif: { quality: 55, effort: 6 },
  stillWidth: 500,
  placeholderWidth: 24,
  budget: { frameKB: 45, sequenceMB: 4.5 },
};

const kb = (n) => (n / 1024).toFixed(1);
// --stills: encode only the front stills (e.g. while the turn is still rendering) and keep
// whatever sequences the manifest already lists.
const stillsOnly = process.argv.includes('--stills');
const manifestPath = `${root}src/sequences.json`;
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const manifest = { sequences: stillsOnly ? previous.sequences ?? {} : {} };

const renders = `${root}assets-src/render`;
const pngs = (id) => (existsSync(`${renders}/${id}`) ? readdirSync(`${renders}/${id}`).filter((f) => f.endsWith('.png')).map((f) => `${renders}/${id}/${f}`) : []);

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

for (const id of stillsOnly ? [] : config.sequences) {
  const src = `${root}assets-src/render/${id}`;
  const frames = readdirSync(src).filter((f) => /^turn_\d+\.png$/.test(f)).sort();
  if (!frames.length) throw new Error(`no frames in ${src}`);
  const out = `${root}public/seq/${id}`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const totals = { webp: { d: 0, m: 0 }, avif: { d: 0, m: 0 } };
  let maxD = 0;
  for (const [i, f] of frames.entries()) {
    const n = String(i).padStart(3, '0');
    for (const [k, w] of Object.entries(config.sizes)) {
      const base = cropped(`${src}/${f}`).resize({ width: Math.min(w, crop.width) });
      const webp = await base.clone().webp(config.webp).toBuffer();
      const avif = await base.clone().avif(config.avif).toBuffer();
      writeFileSync(`${out}/${k}_${n}.webp`, webp);
      writeFileSync(`${out}/${k}_${n}.avif`, avif);
      totals.webp[k] += webp.length;
      totals.avif[k] += avif.length;
      if (k === 'd') maxD = Math.max(maxD, Math.min(webp.length, avif.length));
    }
    process.stdout.write(`\r${id} ${i + 1}/${frames.length}`);
  }
  console.log();

  // Keep AVIF only if it is smaller overall; WebP always ships as the fallback.
  const useAvif = totals.avif.d < totals.webp.d;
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
    sizes: config.sizes,
    placeholder: `data:image/webp;base64,${placeholder.toString('base64')}`,
  };

  for (const fmt of ['webp', 'avif']) {
    console.log(
      `${id} ${fmt}: desktop ${kb(totals[fmt].d / frames.length)} KB/frame, ${(totals[fmt].d / 1048576).toFixed(2)} MB total;` +
        ` mobile ${kb(totals[fmt].m / frames.length)} KB/frame, ${(totals[fmt].m / 1048576).toFixed(2)} MB total`,
    );
  }
  console.log(`${id}: shipping ${manifest.sequences[id].formats.join(' + ')}, largest desktop frame ${kb(maxD)} KB`);
  const seqMB = Math.min(totals.webp.d, totals.avif.d) / 1048576;
  if (maxD / 1024 > config.budget.frameKB || seqMB > config.budget.sequenceMB) {
    console.warn(`⚠ ${id} is over budget (≤ ${config.budget.frameKB} KB/frame, ≤ ${config.budget.sequenceMB} MB)`);
  }
}

// Stills: hero/lineup bottles. Orange reuses the first turn frame (front view).
mkdirSync(`${root}public/img`, { recursive: true });
const stills = {};
for (const id of ['orange', 'mojito', 'grape']) {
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

// For the toss (features.ts): the bottle stays solid in mid-air instead of showing what it flies
// over, so its glass is filled with cream. The blur is every turn frame averaged (the label smears
// round the bottle as it spins) and then blurred (the flip).
if (stills.orange) {
  const cream = /--cream:\s*(#[0-9a-f]{6})/i.exec(readFileSync(`${root}src/styles/tokens.css`, 'utf8'))[1];
  // Fill the glass with cream. The bottle is a lathe, so each pixel row of its silhouette is one
  // span: everything between its outer edges becomes opaque; the edges keep their anti-aliasing.
  const [cr, cg, cb] = [1, 3, 5].map((i) => parseInt(cream.slice(i, i + 2), 16));
  const solidify = async (img) => {
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;
    const out = Buffer.alloc(data.length);
    for (let y = 0; y < h; y++) {
      let l = -1, r = -1;
      for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > config.solid.edge) { if (l < 0) l = x; r = x; }
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a0 = data[i + 3] / 255;
        out[i] = Math.round(data[i] * a0 + cr * (1 - a0));
        out[i + 1] = Math.round(data[i + 1] * a0 + cg * (1 - a0));
        out[i + 2] = Math.round(data[i + 2] * a0 + cb * (1 - a0));
        out[i + 3] = l >= 0 && x >= l && x <= r ? 255 : data[i + 3];
      }
    }
    return sharp(out, { raw: { width: w, height: h, channels: 4 } });
  };
  const solid = await (await solidify(cropped(`${renders}/orange/turn_001.png`))).webp(config.webp).toBuffer();
  writeFileSync(`${root}public/img/bottle-orange-solid.webp`, solid);
  stills.orange.solid = '/img/bottle-orange-solid.webp';
  console.log(`solid still: ${kb(solid.length)} KB`);

  const b = config.blur;
  const turnFrames = readdirSync(`${renders}/orange`).filter((f) => /^turn_\d+\.png$/.test(f));
  let sum, info;
  for (const f of turnFrames) {
    const r = await cropped(`${renders}/orange/${f}`).resize({ width: b.width }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    info = r.info;
    sum ??= new Float64Array(r.data.length);
    for (let i = 0; i < r.data.length; i += 4) {
      const a = r.data[i + 3] / 255; // premultiplied, so empty pixels don't darken the average
      sum[i] += r.data[i] * a;
      sum[i + 1] += r.data[i + 1] * a;
      sum[i + 2] += r.data[i + 2] * a;
      sum[i + 3] += a;
    }
  }
  const avg = Buffer.alloc(sum.length);
  for (let i = 0; i < sum.length; i += 4) {
    const a = sum[i + 3];
    for (let c = 0; c < 3; c++) avg[i + c] = a ? Math.round(sum[i + c] / a) : 0;
    avg[i + 3] = Math.round((a / turnFrames.length) * 255);
  }
  const spun = await (await solidify(sharp(avg, { raw: info }))).png().toBuffer();
  const blur = await sharp(spun).blur(b.sigma).webp({ quality: b.quality, alphaQuality: b.quality }).toBuffer();
  writeFileSync(`${root}public/img/bottle-orange-blur.webp`, blur);
  stills.orange.blur = '/img/bottle-orange-blur.webp';
  console.log(`blur still: ${kb(blur.length)} KB`);
}

writeFileSync(`${root}src/sequences.json`, JSON.stringify(manifest, null, 2) + '\n');
console.log('wrote src/sequences.json');

// Point the hero preload at the real still (it's the LCP image).
if (stills.orange) {
  const html = `${root}index.html`;
  writeFileSync(html, readFileSync(html, 'utf8').replace(/(<link rel="preload" as="image" href=")[^"]+/, `$1${stills.orange.src}`));
  console.log('index.html preload ->', stills.orange.src);
}

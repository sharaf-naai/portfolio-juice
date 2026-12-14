// Encode Blender PNG output for the web.
//
//   assets-src/render/orange/turn_001…096.png  →  public/seq/orange/d_000….webp (desktop, 800 px)
//                                                public/seq/orange/m_000….webp (mobile, 480 px)
//                                                (+ .avif for both when AVIF is smaller overall)
//   assets-src/render/<flavour>/still.png      →  public/img/bottle-<flavour>.webp (lineup / hero stills)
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
  sizes: { d: 800, m: 480 },
  webp: { quality: 78, alphaQuality: 80, effort: 6, smartSubsample: true },
  avif: { quality: 55, effort: 6 },
  stillWidth: 800,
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

for (const id of stillsOnly ? [] : config.sequences) {
  const src = `${root}assets-src/render/${id}`;
  const frames = readdirSync(src).filter((f) => /^turn_\d+\.png$/.test(f)).sort();
  if (!frames.length) throw new Error(`no frames in ${src}`);
  const out = `${root}public/seq/${id}`;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const meta = await sharp(`${src}/${frames[0]}`).metadata();
  const totals = { webp: { d: 0, m: 0 }, avif: { d: 0, m: 0 } };
  let maxD = 0;
  for (const [i, f] of frames.entries()) {
    const n = String(i).padStart(3, '0');
    for (const [k, w] of Object.entries(config.sizes)) {
      const base = sharp(`${src}/${f}`).resize({ width: w });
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

  const placeholder = await sharp(`${src}/${frames[0]}`)
    .resize({ width: config.placeholderWidth })
    .webp({ quality: 40, alphaQuality: 50 })
    .toBuffer();

  manifest.sequences[id] = {
    count: frames.length,
    path: `/seq/${id}/`,
    formats: useAvif ? ['avif', 'webp'] : ['webp'],
    width: meta.width,
    height: meta.height,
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
  const buf = await sharp(src).resize({ width: config.stillWidth }).webp(config.webp).toBuffer();
  writeFileSync(`${root}public/img/bottle-${id}.webp`, buf);
  const m = await sharp(buf).metadata();
  stills[id] = { src: `/img/bottle-${id}.webp`, width: m.width, height: m.height };
  console.log(`still ${id}: ${kb(buf.length)} KB`);
}
manifest.stills = stills;

writeFileSync(`${root}src/sequences.json`, JSON.stringify(manifest, null, 2) + '\n');
console.log('wrote src/sequences.json');

// Point the hero preload at the real still (it's the LCP image).
if (stills.orange) {
  const html = `${root}index.html`;
  writeFileSync(html, readFileSync(html, 'utf8').replace(/(<link rel="preload" as="image" href=")[^"]+/, `$1${stills.orange.src}`));
  console.log('index.html preload ->', stills.orange.src);
}

import { chromium, devices } from 'playwright';
const [out, tag, rm] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 13'], reducedMotion: rm ? 'reduce' : 'no-preference' });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:5173/'); await p.waitForTimeout(3500);
const H = await p.evaluate(() => document.documentElement.scrollHeight);
const vh = await p.evaluate(() => innerHeight);
let i = 0;
for (let y = 0; y < H && i < 24; y += vh * 0.9) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${tag}-${String(i++).padStart(2,'0')}.png` }); }
console.log(tag, 'H', H, 'vh', vh, 'shots', i, 'errors', errs);
await b.close();

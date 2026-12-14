import { chromium } from 'playwright';
const [out, w, h, ...fs] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => !document.querySelector('.loader'), null, { timeout: 8000 });
const max = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
let i = 0;
for (const f of fs) { await p.evaluate(y => window.scrollTo(0, y), Math.round(max * f)); await p.waitForTimeout(1600); await p.screenshot({ path: `${out}/z-${w}-${i++}.png` }); }
console.log(w, 'max', max, 'errors', errs);
await b.close();

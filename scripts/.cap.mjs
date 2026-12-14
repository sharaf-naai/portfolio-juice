import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => !document.querySelector('.loader'), null, { timeout: 8000 });
await p.waitForTimeout(2500);
let i = 0;
for (const y of [0, 150, 300, 450, 600, 750, 900, 1050, 1300]) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(1500); await p.screenshot({ path: `${process.argv[2]}/wv-${i++}.png` }); }
console.log('errors', errs);
await b.close();

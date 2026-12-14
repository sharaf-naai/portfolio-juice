// After `vite build`: write the page's markup into dist/index.html so the loader and the hero
// paint straight from the HTML, before any JavaScript runs (main.ts skips rendering when it
// finds it there). Also inlines the CSS (one less round trip before the first paint) and
// preloads the headline fonts. Uses Vite's SSR loader to run src/page.ts in Node.
import { createServer } from 'vite';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { renderPage } = await vite.ssrLoadModule('/src/page.ts');
const markup = renderPage();
await vite.close();

const file = 'dist/index.html';
let html = readFileSync(file, 'utf8');
if (!html.includes('<main id="app"></main>')) throw new Error('prerender: <main id="app"></main> not found');
html = html.replace('<main id="app"></main>', `<main id="app">${markup}</main>`);

// Inline the stylesheet. Its url()s are absolute (/assets/…), so they still resolve.
html = html.replace(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/, (_, href) => `<style>${readFileSync('dist' + href, 'utf8')}</style>`);

// Preload the display font (headline) and Manrope 800 (titles): both are above the fold.
const fonts = readdirSync('dist/assets').filter((f) => /^(anton-latin-400|manrope-latin-800)-normal-.*\.woff2$/.test(f));
html = html.replace('</title>', `</title>\n    ${fonts.map((f) => `<link rel="preload" as="font" type="font/woff2" href="/assets/${f}" crossorigin />`).join('\n    ')}`);

writeFileSync(file, html);
console.log(`prerender: ${Math.round(markup.length / 1024)} KB of markup, css inlined, ${fonts.length} fonts preloaded`);

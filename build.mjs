// node build.mjs [id] — makes html/ and pdf/ from src/. Needs: npm i playwright && npx playwright install chromium
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { chromium } from 'playwright';
import { T } from './src/texts.js'; import { PAGES, css } from './src/templates.js';
const ROOT = import.meta.dirname, only = process.argv[2], br = await chromium.launch(); let bad = 0;
const one = async (p, l) => {
  const t = T[l], file = `${ROOT}/html/${p.id}-${l}.html`;
  fs.writeFileSync(file, `<!doctype html>\n<html lang="${l}"><head><meta charset="utf-8"><title>${p.id} · ${p.w}×${p.h} mm</title>\n<link rel="stylesheet" href="../fonts/fonts.css">\n<style>\n${css(p)}</style></head>\n<body><div class="page">\n${p.html(t)}\n</div></body></html>\n`);
  const pg = await br.newPage({ viewport: { width: Math.ceil(p.w * 3.7796), height: Math.ceil(p.h * 3.7796) }, deviceScaleFactor: p.w > 250 ? 1 : 1.3 });
  await pg.goto(pathToFileURL(file).href);
  const out = await pg.evaluate(async (pool) => {
    await Promise.all([...document.fonts].map((f) => f.load())); await document.fonts.ready;
    const over = (e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1;
    for (const b of document.querySelectorAll('[data-fill]')) {                 // whole sentences, as many as go in
      const from = +b.dataset.from; b.removeAttribute('data-fill'); b.removeAttribute('data-from');
      done: for (let i = 0; i < pool.length * 3; i++) { const e = document.createElement('p'); b.append(e); for (const s of pool[(from + i) % pool.length].match(/[^.!?]+[.!?]+\s*/g)) { const was = e.textContent; e.textContent += s; if (over(b)) { e.textContent = was.trim(); if (!was) e.remove(); break done; } } e.textContent = e.textContent.trim(); }
    }
    const P = document.querySelector('.page').getBoundingClientRect(), lost = [];
    for (const e of document.querySelectorAll('.page *')) { if (e.closest('svg') || !e.textContent.trim()) continue; const r = e.getBoundingClientRect(), q = e.parentElement; if (r.right > P.right + 1 || r.bottom > P.bottom + 1 || (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display === 'block' && e.clientWidth) || (q.matches('.col,.grid') && r.bottom > q.getBoundingClientRect().bottom + 1.5)) lost.push(`${e.tagName}.${e.className}: ${e.textContent.slice(0, 26)}`); }
    for (const b of document.querySelectorAll('.txt')) if (b.clientHeight < 40 || !b.textContent) lost.push('empty text ' + b.clientHeight);
    return { lost, html: document.documentElement.outerHTML };
  }, t.pool);
  fs.writeFileSync(file, '<!doctype html>\n' + out.html + '\n');
  await pg.pdf({ path: `${ROOT}/pdf/${p.id}-${l}.pdf`, preferCSSPageSize: true, printBackground: true }); await pg.close();
  if (out.lost.length) { bad++; console.log('!', p.id, l, out.lost.slice(0, 4)); }
};
for (const p of PAGES) if (!only || p.id === only) await Promise.all(Object.keys(T).map((l) => one(p, l)));
await br.close(); console.log(bad ? `${bad} pages do not fit` : 'every page fits'); process.exitCode = bad ? 1 : 0;

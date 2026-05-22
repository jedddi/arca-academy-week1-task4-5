import { mkdir, readdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUPPETEER_DIR = 'C:/Users/jedqu/AppData/Local/Temp/puppeteer-test';
const require = createRequire(pathToFileURL(PUPPETEER_DIR + '/').href);
const puppeteer = require('puppeteer');

const url = process.argv[2];
const label = process.argv[3] || 'sec';
if (!url) { console.error('Usage: node screenshot-sections.mjs <url> [label]'); process.exit(1); }

const outDir = resolve(__dirname, 'temporary screenshots');
await mkdir(outDir, { recursive: true });

const entries = await readdir(outDir).catch(() => []);
let maxN = 0;
for (const f of entries) {
  const m = /^screenshot-(\d+)/.exec(f);
  if (m) maxN = Math.max(maxN, Number(m[1]));
}

const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 400));

  // Trigger reveals everywhere
  await page.evaluate(async () => {
    const total = document.documentElement.scrollHeight;
    for (let y = 0; y <= total; y += window.innerHeight * 0.6) {
      window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60));
    }
    window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 200));
  });

  const positions = await page.evaluate(() => {
    const ids = ['top','section-01','section-02','section-03','section-04','footer'];
    return ids.map(id => {
      if (id === 'top') return { id, y: 0 };
      if (id === 'footer') return { id, y: document.scrollingElement.scrollHeight - 900 };
      const el = document.getElementById(id);
      return { id, y: el ? el.getBoundingClientRect().top + window.scrollY - 40 : 0 };
    });
  });

  let n = maxN;
  for (const p of positions) {
    n++;
    await page.evaluate(y => window.scrollTo(0, y), p.y);
    await new Promise(r => setTimeout(r, 600));
    const out = resolve(outDir, `screenshot-${n}-${label}-${p.id}.png`);
    await page.screenshot({ path: out, fullPage: false });
    console.log(`Saved ${out}`);
  }
} finally {
  await browser.close();
}

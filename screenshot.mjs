import { mkdir, readdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUPPETEER_DIR = 'C:/Users/jedqu/AppData/Local/Temp/puppeteer-test';
const require = createRequire(pathToFileURL(PUPPETEER_DIR + '/').href);

let puppeteer;
try {
  puppeteer = require('puppeteer');
} catch (err) {
  console.error(`Could not load puppeteer from ${PUPPETEER_DIR}. Error: ${err.message}`);
  process.exit(1);
}

const url = process.argv[2];
const label = process.argv[3];
if (!url) {
  console.error('Usage: node screenshot.mjs <url> [label]');
  process.exit(1);
}

const outDir = resolve(__dirname, 'temporary screenshots');
await mkdir(outDir, { recursive: true });

const entries = await readdir(outDir).catch(() => []);
let maxN = 0;
for (const f of entries) {
  const m = /^screenshot-(\d+)(?:-[^.]+)?\.png$/i.exec(f);
  if (m) maxN = Math.max(maxN, Number(m[1]));
}
const n = maxN + 1;
const filename = label ? `screenshot-${n}-${label}.png` : `screenshot-${n}.png`;
const outPath = resolve(outDir, filename);

const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage();
  const vw = Number(process.env.VW) || 1440;
  const vh = Number(process.env.VH) || 900;
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  await new Promise(r => setTimeout(r, 600));

  // Scroll the page so IntersectionObserver reveals fire across all sections
  await page.evaluate(async () => {
    const total = document.documentElement.scrollHeight;
    const step = window.innerHeight * 0.7;
    for (let y = 0; y <= total; y += step) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 80));
    }
    window.scrollTo(0, total);
    await new Promise(r => setTimeout(r, 200));
    window.scrollTo(0, 0);
    await new Promise(r => setTimeout(r, 400));
  });

  await page.screenshot({ path: outPath, fullPage: true });
  console.log(`Saved ${outPath}`);
} finally {
  await browser.close();
}

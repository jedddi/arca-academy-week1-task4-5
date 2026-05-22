import { mkdir, readdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUPPETEER_DIR = 'C:/Users/jedqu/AppData/Local/Temp/puppeteer-test';
const require = createRequire(pathToFileURL(PUPPETEER_DIR + '/').href);
const puppeteer = require('puppeteer');

const url = process.argv[2];
const sectionId = process.argv[3] || 'section-05';
const label = process.argv[4] || sectionId;

const outDir = resolve(__dirname, 'temporary screenshots');
await mkdir(outDir, { recursive: true });
const entries = await readdir(outDir).catch(() => []);
let maxN = 0;
for (const f of entries) {
  const m = /^screenshot-(\d+)(?:-[^.]+)?\.png$/i.exec(f);
  if (m) maxN = Math.max(maxN, Number(m[1]));
}
const n = maxN + 1;
const outPath = resolve(outDir, `screenshot-${n}-${label}.png`);

const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  const vw = Number(process.env.VW) || 1440;
  const vh = Number(process.env.VH) || 1200;
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  await new Promise(r => setTimeout(r, 600));

  // pre-scroll to fire IO reveals
  await page.evaluate(async () => {
    const total = document.documentElement.scrollHeight;
    const step = window.innerHeight * 0.7;
    for (let y = 0; y <= total; y += step) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 80));
    }
  });

  // Scroll the section into view so the spline-viewer (which is lazy-mounted) starts loading
  await page.evaluate((id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ block: 'start' });
  }, sectionId);

  // Give Spline a generous moment to load + render its first frames
  await new Promise(r => setTimeout(r, 6000));

  // Compute the section bounding rect in PAGE (document) coordinates for puppeteer clip
  const clip = await page.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const pageX = r.left + window.scrollX;
    const pageY = r.top  + window.scrollY;
    return {
      x: Math.max(0, Math.floor(pageX)),
      y: Math.max(0, Math.floor(pageY)),
      width: Math.ceil(r.width),
      height: Math.ceil(r.height)
    };
  }, sectionId);

  if (!clip) {
    console.error(`Could not find section #${sectionId}`);
    process.exit(2);
  }

  await page.screenshot({ path: outPath, clip });
  console.log(`Saved ${outPath}`);
} finally {
  await browser.close();
}

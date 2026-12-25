// Performance validation: frame rate sampling + GPU-resource leak detection
// across repeated city/story/Free play transitions.
// Usage: node scripts/perf.mjs (dev server must be running on :5173)
import { chromium } from 'playwright-core';
import os from 'node:os';
import path from 'node:path';

const exe = process.env.CHROMIUM_PATH || path.join(
  os.homedir(),
  'Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-mac-arm64/../chrome-headless-shell-mac-arm64/chrome-headless-shell',
);

const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const measureFps = (ms = 2000) => page.evaluate((duration) => new Promise((resolve) => {
  let frames = 0;
  const start = performance.now();
  const tick = () => {
    frames++;
    if (performance.now() - start < duration) requestAnimationFrame(tick);
    else resolve((frames / (performance.now() - start)) * 1000);
  };
  requestAnimationFrame(tick);
}), ms);

const renderInfo = () => page.evaluate(() => window.cipherfunDebug.renderInfo());
const visit = async (hash, selector) => {
  await page.goto('http://localhost:5173/' + hash);
  await page.locator(selector).waitFor();
};
await visit('#city', '.city-field');
const fpsCity = await measureFps();
await visit('#free/8', '#play-tools');
const fpsFree = await measureFps();
await visit('', '#btn-settings');
await page.click('#btn-settings');
await page.locator('#opt-low-quality').check();
await visit('#free/8', '#play-tools');
const fpsLow = await measureFps();
await visit('', '#btn-settings');
await page.click('#btn-settings');
await page.locator('#opt-low-quality').uncheck();
const cycle = async () => {
  await visit('#city', '.city-field');
  await visit('#city/9', '.room-prop');
  await visit('#free/21', '.concept-hud');
  await visit('#district/70', '.city-field');
  await visit('#free/8', '.instrument-stage');
};

await cycle(); // warm-up populates shared caches
const baseline = await renderInfo();
const samples = [];
for (let i = 0; i < 4; i++) {
  await cycle();
  samples.push(await renderInfo());
}
const last = samples[samples.length - 1];

console.log('--- Performance validation (headless SwiftShader — real GPUs are faster) ---');
console.log(`FPS city:   ${fpsCity.toFixed(1)}`);
console.log(`FPS Free play:         ${fpsFree.toFixed(1)}`);
console.log(`FPS Free play low-q:   ${fpsLow.toFixed(1)}`);
console.log(`resources after warm-up:  ${JSON.stringify(baseline)}`);
samples.forEach((s, i) => console.log(`resources after cycle ${i + 2}:  ${JSON.stringify(s)}`));

let failed = false;
const growth = (key) => last[key] - baseline[key];
for (const key of ['geometries', 'textures']) {
  if (growth(key) > 5) {
    console.error(`LEAK: ${key} grew by ${growth(key)} across 4 identical cycles`);
    failed = true;
  }
}
if (fpsCity < 15 || fpsFree < 15) {
  console.error('FPS below the headless sanity floor (15) — investigate before blaming SwiftShader');
  failed = true;
}
if (errors.length) {
  console.error('CONSOLE/PAGE ERRORS:', errors);
  failed = true;
}
await browser.close();
if (failed) process.exit(1);
console.log('Performance validation passed.');

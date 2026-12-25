// Performance validation: frame rate sampling + GPU-resource leak detection
// across repeated mission/concept/sandbox transitions.
// Usage: node scripts/perf.mjs (dev server must be running on :5173)
import { chromium } from 'playwright-core';
import os from 'node:os';
import path from 'node:path';

const exe = path.join(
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
const menu = async () => {
  await page.click('#btn-menu');
  await page.waitForSelector('#start-screen:not([hidden])');
};

await page.goto('http://localhost:5173/');
await page.getByRole('button', { name: 'Play' }).waitFor();

// --- FPS on a busy mission scene (M02 has the largest robot fleet) ---
await page.getByRole('button', { name: 'Mission Select' }).click();
await page.getByRole('button', { name: 'M02 — The Impossible Vault' }).click();
await page.getByRole('button', { name: 'Release Robo-Spy' }).waitFor();
const fpsMission = await measureFps();
await menu();

// --- FPS in the sandbox ---
await page.getByRole('button', { name: 'Sandbox' }).click();
await page.getByRole('button', { name: 'Send the message' }).waitFor();
const fpsSandbox = await measureFps();

// --- Low-quality toggle actually reduces work ---
await menu();
await page.getByRole('button', { name: 'Settings' }).click();
await page.locator('#opt-low-quality').check();
await page.getByRole('button', { name: 'Back' }).click();
await page.getByRole('button', { name: 'Sandbox' }).click();
await page.getByRole('button', { name: 'Send the message' }).waitFor();
const fpsLow = await measureFps();
await menu();
await page.getByRole('button', { name: 'Settings' }).click();
await page.locator('#opt-low-quality').uncheck();
await page.getByRole('button', { name: 'Back' }).click();

// --- Resource growth across repeated transitions ---
const cycle = async () => {
  await page.getByRole('button', { name: 'Mission Select' }).click();
  await page.getByRole('button', { name: 'M01 — The Secret Message' }).click();
  await page.getByRole('button', { name: 'Send the letter as-is' }).waitFor();
  await menu();
  await page.getByRole('button', { name: 'Mission Select' }).click();
  await page.getByRole('button', { name: 'M08 — Security Laboratory' }).click();
  await page.getByRole('button', { name: 'Open the laboratory' }).waitFor();
  await menu();
  await page.getByRole('button', { name: 'Concept Lab' }).click();
  await page.getByRole('button', { name: 'All lessons' }).click();
  await page.locator('#concept-list a', { hasText: 'Merkle trees' }).click();
  await page.locator('#action-tray .model-panel').waitFor();
  await page.click('#btn-menu');
  await page.waitForSelector('#concept-panel:not([hidden])');
  await page.locator('#btn-concepts-back').click();
  await page.getByRole('button', { name: 'Sandbox' }).click();
  await page.getByRole('button', { name: 'Send the message' }).waitFor();
  await menu();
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
console.log(`FPS mission (M02):   ${fpsMission.toFixed(1)}`);
console.log(`FPS sandbox:         ${fpsSandbox.toFixed(1)}`);
console.log(`FPS sandbox low-q:   ${fpsLow.toFixed(1)}`);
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
if (fpsMission < 15 || fpsSandbox < 15) {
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

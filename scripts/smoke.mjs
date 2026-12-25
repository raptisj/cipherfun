// Headless browser smoke test: city travel, story challenges and Free play.
// Usage: node scripts/smoke.mjs (dev server must be running on :5173)
import { chromium } from 'playwright-core';
import os from 'node:os';
import path from 'node:path';

const exe = process.env.CHROMIUM_PATH || path.join(
  os.homedir(),
  'Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell',
);

const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('pageerror', (err) => errors.push(String(err)));

const shot = (name) => page.screenshot({ path: `/tmp/cipherfun-${name}.png` });
const clickAction = async (label) => {
  await page.getByRole('button', { name: label }).click();
};

await page.goto('http://localhost:5173/');
await page.waitForTimeout(800);
await shot('01-menu');

// ---------- Concept Lab ----------
await clickAction('Play');
await clickAction('Visit Post Office');
await page.waitForURL('**/#city/1');
await page.getByText('Send invitation', { exact: true }).waitFor();
await page.getByRole('button', { name: 'Return to city' }).click();
await page.waitForURL('**/#city');
await clickAction('All lessons');
await shot('47-concept-list');

// A shared link loads the lab directly and its description fits on a phone.
await page.setViewportSize({ width: 360, height: 640 });
await page.goto('http://localhost:5173/#concept/21');
await page.locator('#mission-title').filter({ hasText: 'Concept #21 — Hash functions' }).waitFor();
const preview = await page.locator('#mission-objective').evaluate((element) => ({
  height: element.clientHeight,
  fullHeight: element.scrollHeight,
  lineHeight: parseFloat(getComputedStyle(element).lineHeight),
}));
if (Math.abs(preview.height - 2 * preview.lineHeight) > 1 || preview.fullHeight <= preview.height) {
  throw new Error('Concept description preview should truncate to two lines');
}
if (await page.locator('#dialogue').isVisible()) throw new Error('Concept still shows a center banner');
await clickAction('Read full description');
const drawer = page.getByRole('dialog', { name: 'Concept #21 — Hash functions' });
await drawer.getByText('File integrity checks', { exact: false }).waitFor();
await page.keyboard.press('Escape');
await drawer.waitFor({ state: 'hidden' });

// Complete the second half of Birthday Quay and check the matching city doors.
for (const [index, actions] of [
  ['Start the hunt', 'Run robot', 'Take star'],
  ['Try the printer', '+ Slot', '+ Slot', 'Print tickets'],
  ['Taste test', 'Draw cherry', 'Draw mix', 'Mix', 'Pack sweets'],
  ['Test lights', 'Replay with 42', 'Pick random colors', 'Start show'],
].entries()) {
  await page.goto('http://localhost:5173/#city/' + (index + 5));
  for (const name of actions) {
    await page.getByRole('button', { name, exact: true }).click();
    if (name === 'Pick random colors' && await page.locator('.story-caption strong').count()) {
      throw new Error('Light Lab instructions should have no speaker label');
    }
  }
  await clickAction('Back to city');
  await clickAction('Open city map');
  await page.locator('.street-plan button').nth(index + 4).filter({ hasText: '✓' }).waitFor();
  if (index < 3) await page.locator('.street-map[open]').getByRole('button', { name: 'Close' }).click();
}
await page.locator('.street-plan button').nth(7).click();
await page.waitForURL('**/#city/8');
await clickAction('Free play');
await page.getByLabel('Practice seed').waitFor();
const lightRows = () => page.locator('.instrument-stage').getAttribute('aria-label');
const originalLights = await lightRows();
await clickAction('Increase seed');
if ((await lightRows()) === originalLights) throw new Error('Practice seed did not change');
await clickAction('Back to 42');
if ((await lightRows()) !== originalLights) throw new Error('Seed 42 did not restore the practice lights');
await clickAction('Pick random colors');
await clickAction('Restart');
await page.getByText('Test lights', { exact: true }).waitFor();
await clickAction('Free play');
await page.getByRole('button', { name: 'Back to city', exact: true }).click();
await page.waitForURL('**/#city');
await page.locator('.city-field').waitFor();

await page.goto('http://localhost:5173/#concept/3');
await page.getByText('Make a tag').waitFor();
await page.reload();
await page.locator('.room-prop').click();
await clickAction('Diamond');
await page.getByText('Check the key for B.', { exact: false }).waitFor();
for (const name of ['Star', 'Heart', 'Star', 'Wrap it']) {
  await page.getByRole('button', { name, exact: true }).click();
}
await page.getByText('Gift ready!').waitFor();
await clickAction('Free play');
await page.getByRole('textbox', { name: 'Message' }).fill('HELLO HELLO');
const ciphertext = page.getByLabel('Ciphertext');
const before = await ciphertext.textContent();
await clickAction('New random alphabet');
if (await ciphertext.textContent() === before) throw new Error('Shuffle did not change the ciphertext');
await clickAction('Reveal the machine design');
await page.getByRole('button', { name: 'Hide the machine design', expanded: true }).waitFor();
if (await page.locator('#inspector').isVisible()) throw new Error('Machine controls opened the inspector');
await page.click('.instrument-next');
await page.locator('.room-prop').click();
await clickAction('Stack votes');
await clickAction('Diamond, 2 votes');
await clickAction('Star, 4 votes');
await clickAction('Add two hearts');
await clickAction('Heart, 5 votes');
await page.getByText('Hearts win!').waitFor();
await clickAction('Free play');
await clickAction('Clear votes');
await clickAction('Star, 0 votes');
await clickAction('Heart, 0 votes');
await page.getByText('Tie · 2 votes', { exact: false }).waitFor();
await page.click('#btn-menu');
await page.waitForSelector('#concept-panel:not([hidden])');
await page.setViewportSize({ width: 1280, height: 800 });

// Both stories are standalone and retain the original experiments in free play.
await page.goto('http://localhost:5173/#concept/1');
for (const name of ['Send invitation', 'Rewind ↶', 'Encrypt', 'Deliver to Charlie', 'Decrypt']) {
  await page.getByRole('button', { name, exact: true }).click();
}
await page.getByText('Surprise saved!', { exact: true }).waitFor();
if (await page.locator('.instrument output').textContent() !== 'TREEHOUSE') throw new Error('Invitation lost');
await clickAction('Free play');
await page.locator('.instrument input').fill('HELLO');
await page.getByRole('button', { name: 'Encrypt', exact: true }).click();
await page.getByRole('button', { name: 'Receiver →' }).click();
await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
await page.getByText('Unlocked!', { exact: false }).waitFor();
if (await page.locator('.instrument output').innerText() !== 'HELLO') throw new Error('Message changed');
await page.click('.instrument-next');
await clickAction('Try the wheel');
for (let i = 0; i < 3; i++) await page.getByLabel('Decrease shift').click();
const answer = await page.locator('.pairs b:last-child').allTextContents();
if (answer.join('') !== 'CAKE') throw new Error('Unexpected birthday clue');
await clickAction('Open the door');
await page.getByText('Surprise, Bob!', { exact: true }).waitFor();
await clickAction('Free play');
for (let i = 0; i < 3; i++) await page.getByLabel('Increase shift').click();
const letters = await page.locator('.pairs b:last-child').allTextContents();
if (letters.join('') !== 'KHOOR') throw new Error('Unexpected shift');
await shot('48-concept-caesar');
await page.click('#btn-restart');
await page.getByRole('button', { name: 'Try the wheel' }).waitFor();
await page.click('#btn-menu');

// The eight stories above unlock the shared fountain celebration.
await page.goto('http://localhost:5173/#city');
await clickAction('Join the party');
await page.getByRole('button', { name: 'Final challenge' }).click({ timeout: 90000 });
for (const name of ['Lock the note','Next','Reuse seed 42','Next','Pick fresh colors','Blow out candles']) {
  await page.getByRole('button', { name, exact: true }).click();
}
await page.getByText('Happy birthday, Bob! You made it happen.', { exact: true }).waitFor();
await clickAction('Next · Secret Harbor');
await page.waitForURL('**/#district/9');
await clickAction('Visit Cargo Dock');
await page.waitForURL('**/#city/9');
await clickAction('Sort');
await clickAction('Encrypt');
await page.locator('.workshop-status', { hasText: 'Flag image' }).waitFor();
await clickAction('Encode');
await clickAction('Back to city');
await page.waitForURL('**/#district/9');
await clickAction('World');
await page.locator('.atlas button', { hasText: 'Future City' }).click();
await page.waitForURL('**/#district/70');
await clickAction('All lessons');

const openLab = async (label) => {
  const num = await page.locator('#concept-list a[data-num]', { hasText: label }).getAttribute('data-num');
  await page.goto('http://localhost:5173/#concept/' + num);
};
// #21 Hash functions: avalanche microscope
await openLab('Hash functions');
await page.locator('.lab input[type=text]').first().waitFor();
await page.locator('.lab input[type=text]').nth(1).fill('LISTEN');
await page.locator('.lab .model-note', { hasText: 'Identical input' }).waitFor({ timeout: 10000 });
await page.locator('.lab input[type=text]').nth(1).fill('XISTEN');
await page.locator('.lab .model-note', { hasText: 'avalanche effect' }).waitFor({ timeout: 10000 });
await shot('49-concept-hash');
await page.click('#btn-menu');

// #73 Commitments: commit, verify, cheat
await openLab('Commitments');
await clickAction('1. Commit — publish only the fingerprint');
await page.getByText('public commitment').waitFor();
await clickAction('2. Reveal & verify');
await page.getByText('MATCHES ✓').waitFor();
await clickAction('3. Try to CHEAT — reveal a different choice');
await page.getByText('CHEATING DETECTED').waitFor();
await shot('50-concept-commitment');
await page.click('#btn-menu');

// Formerly mission-linked concept now has its own dedicated lab
await openLab('Key exchange problem');
await page.getByRole('button', { name: 'Option B: ship the key by courier' }).waitFor({ timeout: 15000 });
await clickAction('Option B: ship the key by courier');
await clickAction('Now send a locked message');
await page.locator('.lab-mono', { hasText: 'Morgan opens her copy' }).waitFor({ timeout: 15000 });
await shot('51-concept-key-exchange');
await page.click('#btn-menu');
await page.waitForSelector('#concept-panel:not([hidden])');

// ---------- Mount EVERY 3D lab (runtime error sweep) ----------
const labSelector = '#concept-list a[data-num]';
const labCount = await page.locator(labSelector).count();
console.log(`mounting ${labCount} concept labs…`);
for (let i = 0; i < labCount; i++) {
  const num = (await page.locator(labSelector).nth(i).locator('.c-num').innerText()).trim();
  await page.goto('http://localhost:5173/#concept/' + num);
  await page.locator('#action-tray :is(.model-panel, .substitution-console)').waitFor({ timeout: 15000 });
  const title = await page.locator('#mission-title').innerText();
  if (!title.startsWith(`Concept #${num} —`) || new URL(page.url()).hash !== `#concept/${num}`) {
    throw new Error(`Concept ${num} opened the wrong experience: "${title}"`);
  }
  await page.waitForTimeout(100);
  await page.click('#btn-menu');
  await page.waitForSelector('#concept-panel:not([hidden])');
}

// ---------- Deep interactions on new experiences ----------
// #42 TOTP: save a code, wait for the next window, replay → rejected
await openLab('TOTP');
await page.getByRole('button', { name: 'Save this code for later' }).waitFor();
await page.waitForTimeout(600); // let the first code render
await clickAction('Save this code for later');
await page.waitForTimeout(31000); // allow a full 30-second window to pass
await clickAction('Replay the SAVED code');
await page.locator('.model-note', { hasText: 'REJECTED' }).waitFor({ timeout: 10000 });
await shot('52-concept-totp');
await page.click('#btn-menu');

// #67 ZKP: five honest rounds build confidence
await openLab('Zero-knowledge proofs');
await clickAction('Run five rounds');
await page.locator('.model-note', { hasText: 'confidence' }).waitFor();
await shot('53-concept-zkp');
await page.click('#btn-menu');

// #70 Proof of work: mine at 8 bits, verify
await openLab('Proof of work');
await page.locator('.model-panel select').selectOption({ label: '8 zero bits (easy)' });
await clickAction('Mine the block (real SHA-256)');
await page.locator('.lab-mono', { hasText: 'found after' }).waitFor({ timeout: 30000 });
await clickAction('Verify the proof');
await page.locator('.model-note', { hasText: 'valid ✓' }).waitFor();
await shot('54-concept-pow');
await page.click('#btn-menu');

// #66 Secret sharing: recombine two shares
await openLab('Secret sharing');
await clickAction('Combine shares 1 + 3');
await page.locator('.model-note', { hasText: '✓' }).waitFor();
await page.click('#btn-menu');

// #52 Certificate chains: full chain verifies, broken link caught
await openLab('Certificate chains');
await clickAction('Verify the full chain (real ECDSA ×2)');
await page.locator('.model-note', { hasText: 'Chain complete' }).waitFor({ timeout: 10000 });
await clickAction('Impostor replaces the INTERMEDIATE');
await page.locator('.model-note', { hasText: 'Chain broken at link 1' }).waitFor({ timeout: 10000 });
await shot('55-concept-chain');
await page.click('#btn-menu');

// #53 MITM: relayed traffic read in the middle, fingerprints expose it
await openLab(/^53\s*MITM/);
await clickAction("Exchange locks through the road (Morgan relays 'helpfully')");
await clickAction('Alice sends a locked message');
await page.locator('.lab-mono', { hasText: 'zero suspicion' }).waitFor({ timeout: 15000 });
await clickAction('Defense: compare fingerprints over the phone');
await page.locator('.lab-mono', { hasText: 'MISMATCH' }).waitFor();
await shot('59-concept-mitm');
await page.click('#btn-menu');

// #54 Replay: genuine order pays twice, sequence numbers stop it
await openLab('Replay');
await clickAction('You sign & send: "ORDER #1: PAY MORGAN 50"');
await page.locator('.lab-mono', { hasText: 'Balance: 450' }).waitFor({ timeout: 15000 });
await clickAction('Morgan replays the recorded order');
await page.locator('.lab-mono', { hasText: 'Balance: 400' }).waitFor();
await clickAction('Treasury enables sequence tracking');
await clickAction('Morgan replays the recorded order');
await page.locator('.lab-mono', { hasText: 'ALREADY PAID' }).waitFor();
await shot('60-concept-replay');
await page.click('#btn-menu');

// #38 Expiration: exact boundary behavior
await openLab('Expiration');
await clickAction('Issue a 30-second pass');
await clickAction('Use the pass NOW');
await page.locator('.lab-mono', { hasText: 'GRANTED ✓' }).waitFor({ timeout: 10000 });
await clickAction('Jump to exactly the expiry moment');
await page.locator('.lab-mono', { hasText: 'expired' }).waitFor();
await shot('61-concept-expiry');
await page.click('#btn-menu');

// #40 JWT: decode without key, forgery fails
await openLab('JWT');
await clickAction('Issuer mints a token for "you" (role: customer)');
await clickAction('ANYONE decodes the payload (no key needed)');
await page.locator('.lab-mono', { hasText: 'signed POSTCARD' }).waitFor({ timeout: 10000 });
await clickAction('Edit the claim: role → "admin"');
await page.locator('.lab-mono', { hasText: 'FAILS ✗' }).waitFor();
await page.click('#btn-menu');
await page.locator('#lesson-search').fill('Random generation');
await page.locator('#concept-list .story-link').click();
await clickAction('Tools');
await clickAction('Private');
await clickAction('Send locally');
await page.locator('.receipts article').waitFor();
await clickAction('Signed');
await clickAction('Send locally');
await page.locator('.receipts').getByText(/Verified/).waitFor();
await page.keyboard.press('Escape');
await clickAction('Back to city');
await clickAction('Home');

// ---------- Settings & keyboard access ----------
await clickAction('Settings');
for (const id of ['opt-low-quality', 'opt-high-contrast', 'opt-reduced-motion']) {
  await page.locator(`#${id}`).check();
}
await page.locator('#btn-settings-back').click();
await clickAction('Continue');
await page.locator('.city-field').waitFor();
await shot('62-low-quality-high-contrast');
await clickAction('Home');
await clickAction('Settings');
for (const id of ['opt-low-quality', 'opt-high-contrast', 'opt-reduced-motion']) {
  await page.locator(`#${id}`).uncheck();
}
await page.locator('#btn-settings-back').click();

// Keyboard focus returns to Continue and Enter resumes the city.
await page.reload();
await page.waitForSelector('#start-screen:not([hidden])');
await page.keyboard.press('Enter');
await page.locator('.city-field').waitFor();
await clickAction('Home');

// Progress persisted?
const saved = await page.evaluate(() => localStorage.getItem('cipherfun:v1'));
console.log('saved progress:', saved);

await browser.close();

if (errors.length) {
  console.error('CONSOLE/PAGE ERRORS:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}
console.log('Smoke test passed — no console errors.');

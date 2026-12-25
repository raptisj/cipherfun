// Headless browser smoke test: plays through M01 end to end.
// Usage: node scripts/smoke.mjs (dev server must be running on :5173)
import { chromium } from 'playwright-core';
import os from 'node:os';
import path from 'node:path';

const exe = path.join(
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

// Start the game
await clickAction('Play');
await page.waitForSelector('#hud:not([hidden])');
await page.waitForTimeout(500);
await shot('02-mission-start');

// Phase 1: send plaintext, wait for interception + delivery (6.3s sim at 1x)
await clickAction('Send the letter as-is');
await page.waitForTimeout(1000);
await shot('03-courier-moving');
await page.getByRole('button', { name: 'Try the cipher wheel' }).waitFor({ timeout: 15000 });
await shot('04-plaintext-delivered');

// Phase 2: encrypt and send
await clickAction('Try the cipher wheel');
await page.locator('input[type=range]').fill('11');
await shot('05-cipher-wheel');
await clickAction('Send encrypted letter');
await page.getByRole('button', { name: 'Continue' }).waitFor({ timeout: 15000 });
await shot('06-encrypted-delivered');

// Phase 3: predict, then watch brute force (26 * 0.35s + margin)
await clickAction('Continue');
await clickAction('Yes — she can try every key');
await page.getByRole('button', { name: 'So why was it crackable?' }).waitFor({ timeout: 20000 });
await shot('07-cracked');

// Phase 4: quiz — wrong answer first, then correct
await clickAction('So why was it crackable?');
await clickAction('She broke the lock open by force');
await page.waitForTimeout(300);
await clickAction('There are only 26 keys, so she tried them all');
await page.waitForSelector('#complete-overlay');
await shot('08-complete');

// Replay + menu round trip (resource cleanup across mission changes)
await clickAction('Replay mission');
await page.getByRole('button', { name: 'Send the letter as-is' }).waitFor();
await clickAction('Menu');
await page.waitForSelector('#start-screen:not([hidden])');
await shot('09-back-to-menu');

// ---------- M02 ----------
await clickAction('Mission Select');
await clickAction('M02 — The Impossible Vault');
await page.getByRole('button', { name: 'Release Robo-Spy' }).waitFor();
await shot('10-m02-start');

// Toy vaults: 4-bit, 10-robot squad, turbo factory
await clickAction('Release Robo-Spy');
await page.getByRole('button', { name: 'Send in the robot squad' }).waitFor({ timeout: 20000 });
await shot('11-m02-4bit-cracked');
await clickAction('Send in the robot squad (10 robots)');
await page.getByRole('button', { name: 'Upgrade the factory' }).waitFor({ timeout: 25000 });
await clickAction('Upgrade the factory (100 turbo robots)');
await page.getByRole('button', { name: 'Open the math model' }).waitFor({ timeout: 25000 });
await shot('12-m02-16bit-cracked');

// Math model: poke the controls
await clickAction('Open the math model');
await page.getByRole('button', { name: '256 bits' }).click();
await page.locator('.model-panel input[type=range]').fill('18');
await shot('13-m02-model');

// Exam: wrong first, then correct
await clickAction('Take the designer exam');
await clickAction('It goes up a tiny bit');
await clickAction('It doubles');
await clickAction('Start the design challenge');

// Challenge: fail with 64 bits, pass with 128
await page.getByRole('button', { name: '64 bits' }).click();
await clickAction('Run security test');
await page.locator('#dialogue').getByText('Rejected').waitFor();
await page.getByRole('button', { name: '128 bits' }).click();
await clickAction('Run security test');
await page.getByRole('button', { name: 'One more thing…' }).waitFor();
await shot('14-m02-design-passed');

// Entropy twist
await clickAction('One more thing…');
await clickAction('Watch the dictionary attack');
await page.getByRole('button', { name: 'So what went wrong?' }).waitFor({ timeout: 20000 });
await shot('15-m02-dict-cracked');
await clickAction('So what went wrong?');
await clickAction('Even 128 bits is too few');
await clickAction('The key was predictable — low entropy');
await page.waitForSelector('#complete-overlay');
await shot('16-m02-complete');
await page.locator('#complete-overlay').getByRole('button', { name: 'Back to menu' }).click();
await page.waitForSelector('#start-screen:not([hidden])');

const backToMenu = async () => {
  await page.locator('#complete-overlay').getByRole('button', { name: 'Back to menu' }).click();
  await page.waitForSelector('#start-screen:not([hidden])');
};

// ---------- M03 ----------
await clickAction('Mission Select');
await clickAction("M03 — The King's Secret Letter");
await clickAction('Lock the plan & send the box (keep the key)');
await page.getByRole('button', { name: 'Send the key too' }).waitFor({ timeout: 20000 });
await shot('17-m03-no-key');
await clickAction('Send the key too');
await page.getByRole('button', { name: 'Visit the lock workshop' }).waitFor({ timeout: 20000 });
await shot('18-m03-key-stolen');
await clickAction('Visit the lock workshop');
await clickAction('Lock the plan with the public lock');
await clickAction('No — she lacks the private key');
await page.getByRole('button', { name: 'One final question' }).waitFor({ timeout: 20000 });
await shot('19-m03-rsa-delivered');
await clickAction('One final question');
await clickAction('Yes — only the King could lock it'); // wrong on purpose
await clickAction('No — anyone with her public lock could have sent it');
await clickAction('A week later…');
await page.getByRole('button', { name: 'Finish the mission' }).waitFor({ timeout: 25000 });
await shot('20-m03-cliffhanger');
await clickAction('Finish the mission');
await page.waitForSelector('#complete-overlay');
await backToMenu();

// ---------- M04 ----------
await clickAction('Mission Select');
await clickAction('M04 — The Fingerprint Factory');
await clickAction('Ship the gold order');
await page.getByRole('button', { name: 'Install the toy fingerprint machine' }).waitFor({ timeout: 20000 });
await shot('21-m04-tampered');
await clickAction('Install the toy fingerprint machine & ship again');
await page.getByRole('button', { name: "Hear Glitch's counter-plan" }).waitFor({ timeout: 20000 });
await shot('22-m04-toy-caught');
await clickAction("Hear Glitch's counter-plan");
await clickAction('LOUDLY'); // wrong on purpose
await clickAction('SILENT');
await clickAction('Upgrade to SHA-256');
await page.locator('.model-panel input[type=text]').fill('LISTEM');
await page.waitForTimeout(400);
await shot('23-m04-sha-playground');
await clickAction('Ship with SHA-256 & pigeon');
await page.getByRole('button', { name: "Let Glitch try his last trick" }).waitFor({ timeout: 20000 });
await clickAction("Let Glitch try his last trick");
await page.getByRole('button', { name: 'Got it — quiz me' }).waitFor({ timeout: 20000 });
await shot('24-m04-spoofed');
await clickAction('Got it — quiz me');
await clickAction("When it travels where the attacker can't swap it");
await clickAction("No — fingerprints can't be run backwards; hiding things is encryption's job");
await clickAction('Bonus: 12-bit collision hunt');
await page.locator('#dialogue').getByText('birthday effect').waitFor({ timeout: 30000 });
await shot('25-m04-collision-hunt');
await clickAction('Finish the mission');
await page.waitForSelector('#complete-overlay');
await shot('26-m04-complete');
await backToMenu();

// ---------- M05 ----------
await clickAction('Mission Select');
await clickAction('M05 — The Invisible Password');
await clickAction('Steal the database');
await page.getByRole('button', { name: 'Upgrade: fast fingerprints' }).waitFor({ timeout: 20000 });
await shot('27-m05-plaintext-leak');
await clickAction('Upgrade: fast fingerprints (SHA-256)');
await clickAction('Let the robots attack the copy');
await page.getByRole('button', { name: 'Upgrade: unique public salts' }).waitFor({ timeout: 25000 });
await shot('28-m05-unsalted-cracked');
await clickAction('Upgrade: unique public salts');
await clickAction('Attack again');
await page.getByRole('button', { name: 'Upgrade: slow it down' }).waitFor({ timeout: 25000 });
await shot('29-m05-salted');
await clickAction('Upgrade: slow it down (PBKDF2)');
await page.getByRole('button', { name: 'Choose the final recipe' }).waitFor({ timeout: 30000 });
await shot('30-m05-pbkdf2');
await clickAction('Choose the final recipe');
await clickAction('Fast hash + salt'); // wrong on purpose
await clickAction('Unique salt + slow derivation (PBKDF2)');
await clickAction('Yes — PBKDF2 makes any password safe'); // wrong on purpose
await clickAction('No — weak passwords still fall to dictionaries');
await page.waitForSelector('#complete-overlay');
await shot('31-m05-complete');
await backToMenu();

// ---------- M06 ----------
await clickAction('Mission Select');
await clickAction('M06 — The City Access Pass');
await clickAction('Log in at the Identity Office');
await page.getByRole('button', { name: 'Ask the bank for your balance' }).waitFor({ timeout: 20000 });
await clickAction('Ask the bank for your balance');
await page.getByRole('button', { name: 'Try to SEND 50 gold' }).waitFor({ timeout: 20000 });
await shot('32-m06-balance');
await clickAction('Try to SEND 50 gold with the same pass');
await clickAction('Fast-forward until the pass expires');
await page.getByRole('button', { name: 'Show the expired pass anyway' }).waitFor({ timeout: 30000 });
await shot('33-m06-expired');
await clickAction('Show the expired pass anyway');
await clickAction('Send the renewal envelope to the Identity Office');
await page.getByRole('button', { name: 'Walk to the bank — through the dark alley' }).waitFor({ timeout: 20000 });
await shot('34-m06-refreshed');
await clickAction('Walk to the bank — through the dark alley');
await page.getByRole('button', { name: 'Report the theft' }).waitFor({ timeout: 20000 });
await shot('35-m06-theft');
await clickAction('Report the theft — revoke the envelope');
await clickAction('Watch the thief try again');
await page.getByRole('button', { name: 'Fast-forward until the stolen pass dies' }).waitFor();
await shot('36-m06-revoked-still-works');
await clickAction('Fast-forward until the stolen pass dies');
await page.getByRole('button', { name: 'Log in again' }).waitFor({ timeout: 30000 });
await clickAction('Log in again (new pass + envelope)');
await page.getByRole('button', { name: 'Bonus: refresh with rotation ON' }).waitFor({ timeout: 20000 });
await clickAction('Bonus: refresh with rotation ON');
await clickAction('Replay the OLD envelope (as a thief would)');
await page.getByRole('button', { name: 'Final question' }).waitFor();
await shot('37-m06-rotation');
await clickAction('Final question');
await clickAction('Longer lifetimes, so you refresh less often'); // wrong on purpose
await clickAction('Short lifetimes + the smallest possible scopes');
await page.waitForSelector('#complete-overlay');
await shot('38-m06-complete');
await backToMenu();

// ---------- M07 ----------
await clickAction('Mission Select');
await clickAction('M07 — The Impostor');
await page.getByRole('button', { name: "Ask the messenger for the Queen's lock" }).waitFor({ timeout: 20000 });
await clickAction("Ask the messenger for the Queen's lock");
await page.getByRole('button', { name: 'Send the plan with this lock' }).waitFor({ timeout: 20000 });
await clickAction('Send the plan with this lock'); // fall for the fake lock
await page.getByRole('button', { name: "Check the lock's certificate" }).waitFor({ timeout: 20000 });
await shot('39-m07-fooled');
await clickAction("Check the lock's certificate");
await page.getByRole('button', { name: "Fetch the Queen's CERTIFIED lock" }).waitFor({ timeout: 15000 });
await shot('40-m07-cert-rejected');
await clickAction("Fetch the Queen's CERTIFIED lock");
await page.getByRole('button', { name: 'Verify the certificate' }).waitFor({ timeout: 20000 });
await clickAction('Verify the certificate');
await clickAction('Send the plan, locked to the VERIFIED lock');
await page.getByRole('button', { name: "Receive the Queen's signed reply" }).waitFor({ timeout: 20000 });
await clickAction("Receive the Queen's signed reply");
await page.getByRole('button', { name: 'Demand the original (Rook gives up)' }).waitFor({ timeout: 20000 });
await shot('41-m07-tamper-caught');
await clickAction('Demand the original (Rook gives up)');
await clickAction("Rook's replay attack");
await clickAction('Yes — the seal is genuine'); // wrong on purpose
await clickAction('No — something must prove the order is FRESH');
await clickAction("Rook's last gambit");
await clickAction('Sure — a certificate is a certificate'); // wrong on purpose
await clickAction('No — my trust anchor was installed BEFORE Rook showed up');
await page.waitForSelector('#complete-overlay');
await shot('42-m07-complete');
await backToMenu();

// ---------- M08 ----------
const selectSlot = async (labelText, optionText) => {
  await page.locator('.model-panel label', { hasText: labelText }).locator('select').selectOption({ label: optionText });
};
await clickAction('Mission Select');
await clickAction('M08 — Security Laboratory');
await clickAction('Open the laboratory');

// Preset 1: fail once on purpose, then pass
await clickAction('Run security test');
await page.locator('#dialogue').getByText('Test failed').waitFor({ timeout: 15000 });
await shot('43-m08-fail');
await clickAction('Adjust the configuration');
await selectSlot('Lock on the message', "Recipient's public lock");
await selectSlot("Check the lock's certificate", 'On');
await selectSlot('Seal with a signature', 'On').catch(async () => selectSlot('Seal messages with a signature', 'On'));
await clickAction('Run security test');
await page.locator('#dialogue').getByText('ALL INVARIANTS HOLD').waitFor({ timeout: 15000 });
await shot('44-m08-delivery-pass');

// Preset 2: bank access
await clickAction('Next scenario');
await page.locator('.model-panel .bits-row').getByRole('button', { name: 'Secure bank access' }).click();
await selectSlot('Pass scope', 'balance:read only');
await selectSlot('Pass lifetime', '60 simulated seconds');
await selectSlot('Envelope rotation', 'On');
await clickAction('Run security test');
await page.locator('#dialogue').getByText('ALL INVARIANTS HOLD').waitFor({ timeout: 15000 });

// Preset 3: password vault
await clickAction('Next scenario');
await page.locator('.model-panel .bits-row').getByRole('button', { name: 'Password vault' }).click();
await selectSlot('Stored as', 'Salt + slow derivation');
await selectSlot('Rate-limit the front door', 'On');
await clickAction('Run security test');
await page.locator('#dialogue').getByText('ALL INVARIANTS HOLD').waitFor({ timeout: 15000 });

// Final exam
await page.getByRole('button', { name: 'Enter the FINAL EXAM' }).click();
await selectSlot('Lock on the message', "Recipient's public lock");
await selectSlot('Check certificates', 'On');
await selectSlot('Sign messages', 'On');
await selectSlot('Pass scope', 'balance:read only');
await selectSlot('Pass lifetime', '60 seconds');
await clickAction('Run security test');
await page.getByRole('button', { name: 'Graduate from the laboratory' }).waitFor({ timeout: 15000 });
await shot('45-m08-final-pass');
await clickAction('Graduate from the laboratory');
await page.waitForSelector('#complete-overlay');
await shot('46-m08-complete');
await backToMenu();

// ---------- Concept Lab ----------
await clickAction('Concept Lab');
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
  if (index < 3) await page.locator('.street-map').getByRole('button', { name: 'Close' }).click();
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
await page.locator('#concept-list a').first().click();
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
await page.getByRole('button', { name: 'Blow out candles' }).click({ timeout: 90000 });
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

// #21 Hash functions: avalanche microscope
await page.locator('#concept-list a', { hasText: 'Hash functions' }).click();
await page.locator('.lab input[type=text]').first().waitFor();
await page.locator('.lab input[type=text]').nth(1).fill('LISTEN');
await page.locator('.lab .model-note', { hasText: 'Identical input' }).waitFor({ timeout: 10000 });
await page.locator('.lab input[type=text]').nth(1).fill('XISTEN');
await page.locator('.lab .model-note', { hasText: 'avalanche effect' }).waitFor({ timeout: 10000 });
await shot('49-concept-hash');
await page.click('#btn-menu');

// #73 Commitments: commit, verify, cheat
await page.locator('#concept-list a', { hasText: 'Commitments' }).click();
await clickAction('1. Commit — publish only the fingerprint');
await page.getByText('public commitment').waitFor();
await clickAction('2. Reveal & verify');
await page.getByText('MATCHES ✓').waitFor();
await clickAction('3. Try to CHEAT — reveal a different choice');
await page.getByText('CHEATING DETECTED').waitFor();
await shot('50-concept-commitment');
await page.click('#btn-menu');

// Formerly mission-linked concept now has its own dedicated lab
await page.locator('#concept-list a', { hasText: 'Key exchange problem' }).click();
await page.getByRole('button', { name: 'Option B: ship the key by courier' }).waitFor({ timeout: 15000 });
await clickAction('Option B: ship the key by courier');
await clickAction('Now send a locked message');
await page.locator('.lab-mono', { hasText: 'Morgan opens her copy' }).waitFor({ timeout: 15000 });
await shot('51-concept-key-exchange');
await page.click('#btn-menu');
await page.waitForSelector('#concept-panel:not([hidden])');

// ---------- Mount EVERY 3D lab (runtime error sweep) ----------
const labSelector = '#concept-list a[href^="#concept/"]';
const labCount = await page.locator(labSelector).count();
console.log(`mounting ${labCount} concept labs…`);
for (let i = 0; i < labCount; i++) {
  const num = (await page.locator(labSelector).nth(i).locator('.c-num').innerText()).trim();
  await page.locator(labSelector).nth(i).click();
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
await page.locator('#concept-list a', { hasText: 'TOTP' }).click();
await page.getByRole('button', { name: 'Save this code for later' }).waitFor();
await page.waitForTimeout(600); // let the first code render
await clickAction('Save this code for later');
await page.waitForTimeout(31000); // allow a full 30-second window to pass
await clickAction('Replay the SAVED code');
await page.locator('.model-note', { hasText: 'REJECTED' }).waitFor({ timeout: 10000 });
await shot('52-concept-totp');
await page.click('#btn-menu');

// #67 ZKP: five honest rounds build confidence
await page.locator('#concept-list a', { hasText: 'Zero-knowledge proofs' }).click();
await clickAction('Run five rounds');
await page.locator('.model-note', { hasText: 'confidence' }).waitFor();
await shot('53-concept-zkp');
await page.click('#btn-menu');

// #70 Proof of work: mine at 8 bits, verify
await page.locator('#concept-list a', { hasText: 'Proof of work' }).click();
await page.locator('.model-panel select').selectOption({ label: '8 zero bits (easy)' });
await clickAction('Mine the block (real SHA-256)');
await page.locator('.lab-mono', { hasText: 'found after' }).waitFor({ timeout: 30000 });
await clickAction('Verify the proof');
await page.locator('.model-note', { hasText: 'valid ✓' }).waitFor();
await shot('54-concept-pow');
await page.click('#btn-menu');

// #66 Secret sharing: recombine two shares
await page.locator('#concept-list a', { hasText: 'Secret sharing' }).click();
await clickAction('Combine shares 1 + 3');
await page.locator('.model-note', { hasText: '✓' }).waitFor();
await page.click('#btn-menu');

// #52 Certificate chains: full chain verifies, broken link caught
await page.locator('#concept-list a', { hasText: 'Certificate chains' }).click();
await clickAction('Verify the full chain (real ECDSA ×2)');
await page.locator('.model-note', { hasText: 'Chain complete' }).waitFor({ timeout: 10000 });
await clickAction('Impostor replaces the INTERMEDIATE');
await page.locator('.model-note', { hasText: 'Chain broken at link 1' }).waitFor({ timeout: 10000 });
await shot('55-concept-chain');
await page.click('#btn-menu');

// #53 MITM: relayed traffic read in the middle, fingerprints expose it
await page.locator('#concept-list a', { hasText: /^53\s*MITM/ }).click();
await clickAction("Exchange locks through the road (Morgan relays 'helpfully')");
await clickAction('Alice sends a locked message');
await page.locator('.lab-mono', { hasText: 'zero suspicion' }).waitFor({ timeout: 15000 });
await clickAction('Defense: compare fingerprints over the phone');
await page.locator('.lab-mono', { hasText: 'MISMATCH' }).waitFor();
await shot('59-concept-mitm');
await page.click('#btn-menu');

// #54 Replay: genuine order pays twice, sequence numbers stop it
await page.locator('#concept-list a', { hasText: 'Replay' }).click();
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
await page.locator('#concept-list a', { hasText: 'Expiration' }).click();
await clickAction('Issue a 30-second pass');
await clickAction('Use the pass NOW');
await page.locator('.lab-mono', { hasText: 'GRANTED ✓' }).waitFor({ timeout: 10000 });
await clickAction('Jump to exactly the expiry moment');
await page.locator('.lab-mono', { hasText: 'expired' }).waitFor();
await shot('61-concept-expiry');
await page.click('#btn-menu');

// #40 JWT: decode without key, forgery fails
await page.locator('#concept-list a', { hasText: 'JWT' }).click();
await clickAction('Issuer mints a token for "you" (role: customer)');
await clickAction('ANYONE decodes the payload (no key needed)');
await page.locator('.lab-mono', { hasText: 'signed POSTCARD' }).waitFor({ timeout: 10000 });
await clickAction('Edit the claim: role → "admin"');
await page.locator('.lab-mono', { hasText: 'FAILS ✗' }).waitFor();
await page.click('#btn-menu');
await page.locator('#btn-concepts-back').click();

// ---------- Sandbox ----------
const setCheckbox = async (labelText, on) => {
  const box = page.locator('.model-panel label', { hasText: labelText }).locator('input[type=checkbox]');
  if ((await box.isChecked()) !== on) await box.click();
};
const sandboxOutcome = async (text) => {
  await clickAction('Send the message');
  await page.locator('#dialogue .crack-line', { hasText: text }).waitFor({ timeout: 20000 });
};
await clickAction('Sandbox');
await page.getByRole('button', { name: 'Send the message' }).waitFor({ timeout: 15000 });
await shot('56-sandbox-start');

// Run 1: plaintext + eavesdrop → Morgan reads everything
await sandboxOutcome('the whole message');

// Run 2: public lock + swap, no certificate check → Rook reads it, Bob cannot open
await page.locator('.model-panel select').selectOption({ label: "Bob's public lock (RSA)" });
await setCheckbox('Swap public locks', true);
await sandboxOutcome('his private key DOES NOT FIT');
await shot('57-sandbox-swap');

// Run 3: enable certificates → swap caught, Bob unlocks safely
await setCheckbox("Check the lock's certificate", true);
await sandboxOutcome('swap caught');
await page.locator('#dialogue .crack-line', { hasText: 'unlocked with his private key' }).waitFor();

// Run 4: sign + tamper on plaintext → seal fails
await page.locator('.model-panel select').selectOption({ label: 'No lock (plaintext)' });
await setCheckbox('Sign the message (ECDSA)', true);
await setCheckbox('Tamper in transit (Glitch)', true);
await sandboxOutcome('SEAL FAILS');
await shot('58-sandbox-tamper-caught');

// Run 5: AES strongbox + tamper → GCM refuses
await page.locator('.model-panel select').selectOption({ label: 'AES strongbox — key agreed in person' });
await sandboxOutcome('AES-GCM detected the edit');
await page.click('#btn-restart');
await page.getByRole('button', { name: 'Send the message' }).waitFor({ timeout: 15000 });
await page.click('#btn-menu');
await page.waitForSelector('#start-screen:not([hidden])');

// ---------- Settings & keyboard access ----------
await clickAction('Settings');
for (const id of ['opt-low-quality', 'opt-high-contrast', 'opt-reduced-motion']) {
  await page.locator(`#${id}`).check();
}
await page.locator('#btn-settings-back').click();
// Run a mission step under low-quality + high-contrast + reduced motion
await clickAction('Sandbox');
await clickAction('Send the message');
await page.locator('#dialogue .crack-line', { hasText: 'read the letter' }).waitFor({ timeout: 20000 });
await shot('62-low-quality-high-contrast');
await page.click('#btn-menu');
await clickAction('Settings');
for (const id of ['opt-low-quality', 'opt-high-contrast', 'opt-reduced-motion']) {
  await page.locator(`#${id}`).uncheck();
}
await page.locator('#btn-settings-back').click();

// Keyboard: initial focus sits on Play; Enter starts the game
await page.reload();
await page.waitForSelector('#start-screen:not([hidden])');
await page.keyboard.press('Enter');
await page.waitForSelector('#hud:not([hidden])');
await page.click('#btn-menu');
await page.waitForSelector('#start-screen:not([hidden])');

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

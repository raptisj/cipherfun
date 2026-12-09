// Interactive control panels for concept experiences. Each builder returns an
// HTMLElement and accepts hooks so the surrounding 3D scene can react
// (rotate wheels, update boards, move actors). Logic reuses the same pure
// modules the missions use — no duplicate implementations.

import { caesar, caesarDecrypt, caesarBruteForce } from '../crypto/toy.js';
import { sha256Hex, truncatedSha256Bits, randomBytes, toHex, hasSubtle } from '../crypto/webcrypto.js';
import { keyspaceSize, avgCrackSeconds, formatBig, humanDuration } from '../crypto/attack-models.js';
import { seededRng } from '../core/rng.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

const panel = () => el('div', 'shift-control model-panel lab');

function labeled(labelText, inputEl) {
  const label = el('label', null, `${labelText}: `);
  label.append(inputEl);
  return label;
}

function button(text, onClick) {
  const b = el('button', 'action', text);
  b.addEventListener('click', () => onClick(b));
  return b;
}

const mono = (text = '') => el('div', 'lab-mono', text);

function needsSubtle(wrap) {
  if (hasSubtle()) return false;
  wrap.append(el('p', 'model-note', 'This lab needs Web Crypto (modern browser over HTTPS or localhost).'));
  return true;
}

// --- #1/#2/#5: Caesar playground ---
export function caesarLab({ onShift = () => {}, onBruteForce = () => {} } = {}) {
  const wrap = panel();
  const input = el('input');
  input.type = 'text';
  input.value = 'MEET AT THE OLD BRIDGE';
  input.maxLength = 36;
  const shift = el('input');
  shift.type = 'range';
  shift.min = '0';
  shift.max = '25';
  shift.value = '7';
  const shiftLabel = el('label', null, 'Shift: 7');
  shiftLabel.append(shift);
  const out = mono();
  const spyArea = el('div');
  const refresh = () => {
    shiftLabel.firstChild.textContent = `Shift: ${shift.value} `;
    out.textContent = `ciphertext: ${caesar(input.value, Number(shift.value))}`;
    spyArea.replaceChildren();
    onShift(Number(shift.value));
  };
  input.addEventListener('input', refresh);
  shift.addEventListener('input', refresh);
  wrap.append(
    labeled('Message', input),
    shiftLabel,
    out,
    button('Spy: brute-force all 26 shifts', () => {
      onBruteForce();
      spyArea.replaceChildren(el('div', 'model-note', 'Only 26 possible keys — the spy checks every one:'));
      for (const { shift: k, candidate } of caesarBruteForce(caesar(input.value, Number(shift.value)))) {
        const hit = candidate === input.value;
        spyArea.append(el('div', `lab-mono${hit ? ' lab-hit' : ''}`, `shift ${String(k).padStart(2)} → ${candidate.slice(0, 28)}${hit ? ' ← readable!' : ''}`));
      }
    }),
    spyArea,
  );
  refresh();
  return wrap;
}

// --- #3: Substitution cipher ---
export function substitutionLab({ onChange }) {
  const panel = el('div', 'substitution-console');
  const alphabet = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  let map;
  let showDesign = false;
  const input = el('input');
  input.type = 'text';
  input.value = 'HELLO HELLO HELLO';
  input.maxLength = 36;
  const output = el('output', 'substitution-output');
  output.setAttribute('aria-label', 'Ciphertext');
  const mapping = el('div', 'substitution-mapping');
  mapping.id = 'substitution-mapping';
  mapping.hidden = true;
  mapping.setAttribute('aria-live', 'polite');
  const refresh = () => {
    const ciphertext = [...input.value.toUpperCase()].map((c) => map[c] ?? c).join('');
    output.textContent = ciphertext;
    const pairs = alphabet.map((c) => `${c}→${map[c]}`);
    mapping.hidden = !showDesign;
    if (showDesign) mapping.textContent = pairs.join(', ');
    onChange({ ciphertext, pairs, showDesign });
  };
  const shuffle = () => {
    const pool = [...alphabet];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    map = Object.fromEntries(alphabet.map((c, i) => [c, pool[i]]));
    refresh();
  };
  const design = button('Reveal the machine design', () => {
    showDesign = !showDesign;
    design.textContent = showDesign ? 'Hide the machine design' : 'Reveal the machine design';
    design.setAttribute('aria-expanded', String(showDesign));
    refresh();
  });
  const randomize = button('New random alphabet', shuffle);
  design.setAttribute('aria-controls', mapping.id);
  design.setAttribute('aria-expanded', 'false');
  input.addEventListener('input', refresh);
  panel.append(labeled('Message', input), output, randomize, design, mapping);
  shuffle();
  return { element: panel, randomize: () => randomize.click(), toggleDesign: () => design.click() };
}

// --- #4: Frequency analysis ---
const FREQ_PLAIN = 'THE QUICK SPY SENT ANOTHER SECRET LETTER TO THE OLD TOWER BEFORE THE GATE CLOSED AND THE SOLDIERS RETURNED TO THE EASTERN BRIDGE';
export function frequencyLab({ onReveal = () => {} } = {}) {
  const wrap = panel();
  const rng = seededRng(42);
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const pool = [...A];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const map = Object.fromEntries(A.map((c, i) => [c, pool[i]]));
  const cipher = [...FREQ_PLAIN].map((c) => map[c] ?? c).join('');

  wrap.append(el('div', 'model-note', 'Intercepted note (substitution cipher):'), mono(cipher.slice(0, 66)), mono(cipher.slice(66)));
  const counts = {};
  for (const c of cipher) if (/[A-Z]/.test(c)) counts[c] = (counts[c] ?? 0) + 1;
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = sorted[0][1];
  for (const [c, n] of sorted) {
    const row = el('div', 'lab-bar-row');
    row.append(el('span', 'lab-mono', `${c} `));
    const bar = el('span', 'lab-bar');
    bar.style.width = `${(n / max) * 200}px`;
    row.append(bar, el('span', 'model-note', ` ${n}`));
    wrap.append(row);
  }
  wrap.append(
    el('div', 'model-note', 'English letters by frequency: E T A O I N S H R D L… Match the tallest bars to E and T and the cipher starts to crumble.'),
    button('Reveal the plaintext', (b) => {
      b.after(mono(FREQ_PLAIN.slice(0, 66)), mono(FREQ_PLAIN.slice(66)));
      b.remove();
      onReveal();
    }),
  );
  return wrap;
}

// --- #6: Keyspace ---
export function keyspaceLab({ onChange = () => {} } = {}) {
  const wrap = panel();
  const bits = el('input');
  bits.type = 'range';
  bits.min = '4';
  bits.max = '256';
  bits.value = '40';
  const rate = el('select');
  for (const [v, t] of [[1e6, 'a million guesses/sec'], [1e9, 'a billion guesses/sec'], [1e12, '10^12 guesses/sec'], [1e18, '10^18 guesses/sec']]) {
    const o = el('option', null, t);
    o.value = String(v);
    rate.append(o);
  }
  rate.value = String(1e9);
  const out = el('div', 'readout');
  const refresh = () => {
    const b = Number(bits.value);
    const r = Number(rate.value);
    const avg = avgCrackSeconds(b, r);
    out.replaceChildren(
      el('div', null, `key size: ${b} bits → 2^${b} ≈ ${formatBig(keyspaceSize(b))} keys`),
      el('div', null, `average crack time: ${humanDuration(avg)}`),
    );
    onChange(b, r, avg);
  };
  bits.addEventListener('input', refresh);
  rate.addEventListener('change', refresh);
  wrap.append(
    labeled('Key bits', bits),
    labeled('Attacker speed', rate),
    out,
    el('div', 'model-note', 'MATHEMATICAL MODEL — hypothetical attacker speeds, not measured hardware. Each extra bit doubles the work.'),
  );
  refresh();
  return wrap;
}

// --- #7: Entropy ---
export function entropyLab({ onRegen = () => {} } = {}) {
  const wrap = panel();
  const words = ['DRAGON', 'SUMMER', 'TIGER', 'PIZZA', 'ROCKET', 'BANANA', 'SILVER', 'COMET'];
  const weakSpace = 5000 * 60; // modeled: common-word lists × years
  const strongSpace = 58 ** 10;
  const weak = mono();
  const strong = mono();
  const regen = () => {
    const w = words[Math.floor(Math.random() * words.length)];
    const y = 1960 + Math.floor(Math.random() * 60);
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!#%&';
    const b = randomBytes(10);
    weak.textContent = `word+year:  ${w}${y}`;
    strong.textContent = `random:     ${[...b].map((x) => chars[x % chars.length]).join('')}`;
    onRegen();
  };
  regen();
  wrap.append(
    weak,
    el('div', 'model-note', `likely possibilities ≈ ${formatBig(weakSpace)} → cracked in ${humanDuration(avgCrackSeconds(Math.log2(weakSpace), 1e9))} at 10^9 guesses/sec`),
    strong,
    el('div', 'model-note', `possibilities ≈ 58^10 ≈ ${formatBig(strongSpace)} → ${humanDuration(avgCrackSeconds(Math.log2(strongSpace), 1e9))} at the same speed`),
    button('Generate new examples', regen),
    el('div', 'model-note', 'Same length, wildly different safety. A key is only as strong as the SET it was picked from — that set\'s size is its entropy.'),
  );
  return wrap;
}

// --- #8: Random generation ---
export function randomLab({ onRun = () => {} } = {}) {
  const wrap = panel();
  const seed = el('input');
  seed.type = 'number';
  seed.value = '1234';
  seed.style.width = '90px';
  const seededOut = mono();
  const secureOut = mono();
  const run = () => {
    const rng = seededRng(Number(seed.value));
    const seq = Array.from({ length: 6 }, () => Math.floor(rng() * 100));
    seededOut.textContent = `seeded(${seed.value}): ${seq.join(', ')}`;
    onRun('seeded', seq);
  };
  const secure = () => {
    const seq = [...randomBytes(6)].map((b) => b % 100);
    secureOut.textContent = `secure:       ${seq.join(', ')}`;
    onRun('secure', seq);
  };
  run();
  secure();
  wrap.append(
    labeled('Seed', seed),
    button('Run the SEEDED toy generator', run),
    seededOut,
    button('Run the SECURE generator', secure),
    secureOut,
    el('div', 'model-note', 'Same seed → same "random" sequence, every time. Great for toy scenarios, fatal for keys: whoever guesses the seed owns them. Real keys come from the secure source only.'),
  );
  return wrap;
}

// --- #9: Encoding vs encryption ---
export function encodingLab({ onMode = () => {} } = {}) {
  const wrap = panel();
  const input = el('input');
  input.type = 'text';
  input.value = 'HELLO';
  input.maxLength = 20;
  const enc = mono();
  const cry = mono();
  const verdict = el('div', 'model-note', '');
  let secretShift = 1 + Math.floor(Math.random() * 24);
  const refresh = () => {
    const encoded = [...input.value.toUpperCase()].map((c) => (/[A-Z]/.test(c) ? c.charCodeAt(0) - 64 : c)).join('-');
    enc.textContent = `encoded (A=1, B=2…): ${encoded}`;
    cry.textContent = `encrypted (secret shift): ${caesar(input.value, secretShift)}`;
    verdict.textContent = '';
  };
  input.addEventListener('input', refresh);
  wrap.append(
    labeled('Message', input),
    enc,
    button('Undo the ENCODING without any secret', () => {
      verdict.textContent = `→ "${input.value.toUpperCase()}" — worked instantly. The rule is public: encoding is a format, not a secret.`;
      onMode('encoding');
    }),
    cry,
    button('Undo the ENCRYPTION without the key', () => {
      verdict.textContent = `→ "${caesarDecrypt(caesar(input.value, secretShift), 3)}" — wrong guess, gibberish. Without the key you are stuck guessing.`;
      onMode('encryption');
    }),
    button('New secret key', () => { secretShift = 1 + Math.floor(Math.random() * 24); refresh(); }),
    verdict,
  );
  refresh();
  return wrap;
}

// --- #21/#22/#23: SHA-256 microscope ---
export function hashLab({ onHash = () => {} } = {}) {
  const wrap = panel();
  if (needsSubtle(wrap)) return wrap;
  const a = el('input');
  a.type = 'text';
  a.value = 'LISTEN';
  const b = el('input');
  b.type = 'text';
  b.value = 'LISTEM';
  const outA = mono();
  const outB = mono();
  const diff = el('div', 'model-note', '');
  let seq = 0;
  const refresh = async () => {
    const my = ++seq;
    const [ha, hb] = await Promise.all([sha256Hex(a.value), sha256Hex(b.value)]);
    if (my !== seq) return;
    outA.textContent = ha;
    outB.textContent = hb;
    let bitsChanged = 0;
    for (let i = 0; i < 64; i++) {
      let x = parseInt(ha[i], 16) ^ parseInt(hb[i], 16);
      while (x) { bitsChanged += x & 1; x >>= 1; }
    }
    diff.textContent = a.value === b.value
      ? 'Identical input → identical fingerprint, every time (deterministic). Always 64 hex characters, whatever the input length.'
      : `${bitsChanged} of 256 bits differ (${Math.round((bitsChanged / 256) * 100)}%) — the avalanche effect. Always 64 hex characters, whatever the input length.`;
    onHash(ha, hb, bitsChanged);
  };
  a.addEventListener('input', refresh);
  b.addEventListener('input', refresh);
  wrap.append(labeled('Input A', a), outA, labeled('Input B', b), outB, diff,
    el('div', 'model-note', 'REAL CRYPTOGRAPHIC OPERATION — SHA-256 via Web Crypto.'));
  refresh();
  return wrap;
}

// --- #26: Birthday paradox ---
export function birthdayLab({ onProgress = () => {}, onFound = () => {} } = {}) {
  const wrap = panel();
  if (needsSubtle(wrap)) return wrap;
  const out = mono();
  const hunt = (bits) => button(`Hunt a ${bits}-bit collision`, async (btn) => {
    btn.disabled = true;
    out.textContent = 'hunting with real SHA-256…';
    const seen = new Map();
    let attempts = 0;
    let found = null;
    while (attempts < 8000 && !found) {
      attempts++;
      const s = `c-${Math.random().toString(36).slice(2, 9)}`;
      const v = await truncatedSha256Bits(s, bits);
      if (seen.has(v) && seen.get(v) !== s) found = [seen.get(v), s];
      else seen.set(v, s);
      if (attempts % 25 === 0) onProgress(attempts);
    }
    btn.disabled = false;
    if (found) {
      out.textContent = `"${found[0]}" and "${found[1]}" share their first ${bits} bits — found in ${attempts} tries (birthday estimate ≈ ${Math.round(1.25 * Math.sqrt(2 ** bits))}, keyspace ${formatBig(2 ** bits)})`;
      onFound(bits, attempts);
    } else {
      out.textContent = 'no collision within the attempt cap — try again';
    }
  });
  wrap.append(
    hunt(8), hunt(12), hunt(16), out,
    el('div', 'model-note', 'Collisions appear around √(2^bits) tries — like shared birthdays in a classroom. Full SHA-256 keeps all 256 bits: collisions must exist, but nobody has ever found one.'),
  );
  return wrap;
}

// --- #73: Commitments ---
export function commitmentLab({ onCommit = () => {}, onVerdict = () => {} } = {}) {
  const wrap = panel();
  if (needsSubtle(wrap)) return wrap;
  const choice = el('select');
  for (const c of ['ROCK', 'PAPER', 'SCISSORS']) {
    const o = el('option', null, c);
    o.value = c;
    choice.append(o);
  }
  const out = mono();
  const verdict = el('div', 'model-note', '');
  let committed = null;
  wrap.append(
    labeled('Your secret choice', choice),
    button('1. Commit — publish only the fingerprint', async () => {
      const nonce = toHex(randomBytes(8));
      const hash = await sha256Hex(`${choice.value}|${nonce}`);
      committed = { choice: choice.value, nonce, hash };
      out.textContent = `public commitment: ${hash.slice(0, 32)}…`;
      verdict.textContent = 'Opponents see only this fingerprint — it reveals nothing, but it pins your choice.';
      onCommit(hash);
    }),
    button('2. Reveal & verify', async () => {
      if (!committed) { verdict.textContent = 'Commit first!'; return; }
      const recomputed = await sha256Hex(`${committed.choice}|${committed.nonce}`);
      const ok = recomputed === committed.hash;
      verdict.textContent = `revealed ${committed.choice} + nonce → recomputed fingerprint ${ok ? 'MATCHES ✓ — the choice was honestly fixed all along' : 'differs ✗'}`;
      onVerdict(ok);
    }),
    button('3. Try to CHEAT — reveal a different choice', async () => {
      if (!committed) { verdict.textContent = 'Commit first!'; return; }
      const other = committed.choice === 'ROCK' ? 'PAPER' : 'ROCK';
      const recomputed = await sha256Hex(`${other}|${committed.nonce}`);
      verdict.textContent = `claiming "${other}" → ${recomputed.slice(0, 16)}… ≠ committed ${committed.hash.slice(0, 16)}… — CHEATING DETECTED`;
      onVerdict(false);
    }),
    out,
    verdict,
  );
  return wrap;
}

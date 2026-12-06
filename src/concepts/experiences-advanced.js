// Concept experiences: advanced protocols and the future (66–72, 74, 75).

import * as assets from '../world/assets.js';
import { makeExperience, el, panelEl, labeled, button, mono, note, select, needsSubtle } from './framework.js';
import { sha256Hex, truncatedSha256Bits } from '../crypto/webcrypto.js';
import { formatBig } from '../crypto/attack-models.js';

const P251 = 251; // small prime field for toy Shamir sharing

export const EXPERIENCES = {
  66: makeExperience({
    num: 66,
    title: 'Secret sharing',
    objective: 'Split a secret into 3 shares where ANY 2 rebuild it — but a single share reveals exactly nothing.',
    realWorld: 'Crypto-wallet recovery, root-key ceremonies: no single person can act (or lose everything) alone.',
    buildScene({ root }) {
      for (let i = 0; i < 3; i++) {
        const guard = assets.robot(0x2c3e50);
        guard.position.set(-5 + i * 5, 0, 0);
        const key = assets.keyItem();
        key.scale.setScalar(1.4);
        key.position.set(-5 + i * 5, 2, 0);
        root.add(guard, key);
      }
      const vault = assets.vault();
      vault.scale.setScalar(0.6);
      vault.position.set(0, 0, -4.5);
      root.add(vault);
      return { mainProp: vault };
    },
    buildPanel() {
      const wrap = panelEl();
      const out = mono();
      const verdict = note();
      let secret = 0;
      let shares = [];
      const mod = (n) => ((n % P251) + P251) % P251;
      const split = () => {
        secret = Math.floor(Math.random() * P251);
        const slope = Math.floor(Math.random() * P251);
        shares = [1, 2, 3].map((x) => ({ x, y: mod(secret + slope * x) }));
        out.textContent = `shares: ${shares.map((s) => `guard${s.x}:(${s.x},${s.y})`).join('  ')}`;
        verdict.textContent = `(the secret is ${secret} — a point on a hidden line; each share is one other point)`;
      };
      const recombine = (i, j) => {
        const a = shares[i];
        const b = shares[j];
        // Reconstruct the line through two points mod P251, read it at x=0.
        const inv = (n) => {
          let [t, newT, r, newR] = [0, 1, P251, mod(n)];
          while (newR !== 0) {
            const q = Math.floor(r / newR);
            [t, newT] = [newT, t - q * newT];
            [r, newR] = [newR, r - q * newR];
          }
          return mod(t);
        };
        const slope = mod((b.y - a.y) * inv(b.x - a.x));
        const s = mod(a.y - slope * a.x);
        verdict.textContent = `guards ${a.x} & ${b.x} combine: reconstructed secret = ${s} ${s === secret ? '✓' : '✗'}`;
      };
      split();
      wrap.append(
        out,
        button('New secret, new shares', split),
        button('Combine shares 1 + 3', () => recombine(0, 2)),
        button('Combine shares 2 + 3', () => recombine(1, 2)),
        button('Try with ONLY share 2', () => {
          verdict.textContent = `one point, infinitely many lines: from guard 2's share alone, every secret 0–${P251 - 1} is still EQUALLY possible. Zero information — not "hard", literally nothing.`;
        }),
        verdict,
        note('TOY Shamir sharing over a tiny number field (2-of-3). Real systems share 256-bit keys the same way.'),
      );
      return wrap;
    },
  }),

  67: makeExperience({
    num: 67,
    title: 'Zero-knowledge proofs',
    objective: 'Convince a skeptic you know the magic word — without the word ever leaving your lips. Repetition does the convincing.',
    realWorld: 'Private credentials and blockchain privacy: prove a fact about a secret, reveal nothing else.',
    buildScene({ root }) {
      const wallL = assets.road(7);
      wallL.rotation.z = 0;
      wallL.position.set(-3, 0, -2);
      wallL.rotation.y = 0.5;
      const wallR = assets.road(7);
      wallR.position.set(3, 0, -2);
      wallR.rotation.y = -0.5;
      const door = assets.lockedBox();
      door.scale.setScalar(2.2);
      door.position.set(0, 0, -4.3);
      const doorLabel = assets.makeLabel('Magic door (deep in the cave)');
      doorLabel.position.set(0, 2.6, -4.3);
      const prover = assets.courier();
      prover.position.set(0, 0, 1);
      const verifier = assets.spy();
      verifier.position.set(0, 0, 4);
      const vLabel = assets.makeLabel('Verifier');
      vLabel.position.set(0, 2.4, 4);
      root.add(wallL, wallR, door, doorLabel, prover, verifier, vLabel);
      return { mainProp: door, prover };
    },
    buildPanel(api, { prover }) {
      const wrap = panelEl();
      const who = select([['honest', 'really knows the magic word'], ['faker', 'is bluffing (no word)']], 'honest');
      const log = el('div');
      const verdict = note();
      let streak = 0;
      let caught = false;
      const round = () => {
        if (caught) return;
        const entered = Math.random() < 0.5 ? 'L' : 'R';
        const demanded = Math.random() < 0.5 ? 'L' : 'R';
        api.mover.clearFor(prover);
        api.mover.move(prover, [[0, 0, 1], [entered === 'L' ? -2.5 : 2.5, 0, -2], [0, 0, 1]], api.engine.clock.time, 1.4);
        const success = who.value === 'honest' ? true : entered === demanded;
        if (success) {
          streak++;
          log.append(el('div', 'lab-mono lab-hit', `round ${streak}: entered ${entered}, verifier demanded exit ${demanded} → emerged from ${demanded} ✓`));
          verdict.textContent = `bluffing chance so far: 1 in ${formatBig(2 ** streak)} — confidence ${(100 * (1 - 0.5 ** streak)).toFixed(streak > 6 ? 4 : 1)}%. The verifier still knows NOTHING about the word itself.`;
        } else {
          caught = true;
          log.append(el('div', 'lab-mono', `round ${streak + 1}: entered ${entered}, verifier demanded exit ${demanded} → stuck — CAUGHT bluffing ✗`));
          verdict.textContent = 'A faker only survives each round by lucky coin-flip. Honest provers walk through the door every time.';
        }
      };
      who.addEventListener('change', () => { streak = 0; caught = false; log.replaceChildren(); verdict.textContent = ''; });
      wrap.append(
        note('The cave forks Left/Right around a door only the magic word opens. Each round: the prover walks in a random side, THEN the verifier shouts which side to come out of.'),
        labeled('The prover…', who),
        button('Run one round', round),
        button('Run five rounds', () => { for (let i = 0; i < 5; i++) round(); }),
        log,
        verdict,
      );
      return wrap;
    },
  }),

  68: makeExperience({
    num: 68,
    title: 'Merkle trees',
    objective: 'Verify ONE package out of eight against a single trusted root — using just three sibling fingerprints, not the whole shipment.',
    realWorld: 'Git, software updates and blockchains verify huge datasets through one small root hash.',
    buildScene({ root }) {
      root.add(assets.conveyor(13));
      for (let i = 0; i < 8; i++) {
        const p = assets.parcel();
        p.scale.setScalar(0.8);
        p.position.set(-6.3 + i * 1.8, 0.6, 0);
        root.add(p);
      }
      const machine = assets.hashMachine();
      machine.scale.setScalar(0.8);
      machine.position.set(0, 0, -3.5);
      root.add(machine);
      return { mainProp: machine };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const data = Array.from({ length: 8 }, (_, i) => `PACKAGE-${i}-GOLD-${(i + 1) * 10}`);
      const rootLine = mono('building tree…');
      const log = el('div');
      let tree = null; // levels[0]=8 leaves … levels[3]=root
      const build = async (items) => {
        const levels = [await Promise.all(items.map((d) => sha256Hex(d)))];
        while (levels[levels.length - 1].length > 1) {
          const prev = levels[levels.length - 1];
          const next = [];
          for (let i = 0; i < prev.length; i += 2) next.push(await sha256Hex(prev[i] + prev[i + 1]));
          levels.push(next);
        }
        return levels;
      };
      const ready = build(data).then((t) => {
        tree = t;
        rootLine.textContent = `trusted ROOT (the only thing you must remember): ${t[3][0].slice(0, 28)}…`;
      });
      const verify = async (idx, tampered) => {
        await ready;
        log.replaceChildren();
        let hash = await sha256Hex(tampered ? `${data[idx]}-TAMPERED` : data[idx]);
        let pos = idx;
        const siblings = [];
        for (let lvl = 0; lvl < 3; lvl++) {
          const sibIdx = pos ^ 1;
          const sib = tree[lvl][sibIdx];
          siblings.push(sib.slice(0, 10));
          hash = pos % 2 === 0 ? await sha256Hex(hash + sib) : await sha256Hex(sib + hash);
          pos = Math.floor(pos / 2);
        }
        const ok = hash === tree[3][0];
        log.append(
          mono(`package #${idx}${tampered ? ' (tampered!)' : ''} + 3 siblings [${siblings.join(', ')}…]`),
          mono(`recomputed root: ${hash.slice(0, 28)}…`),
          el('div', `model-note${ok ? '' : ''}`, ok
            ? 'MATCHES the trusted root ✓ — this one package is proven genuine without touching the other seven.'
            : 'DOES NOT match the trusted root ✗ — the tamper is caught by three hashes.'),
        );
      };
      wrap.append(
        rootLine,
        button('Verify package #5 (3 sibling hashes)', () => verify(5, false)),
        button('Verify a TAMPERED package #5', () => verify(5, true)),
        button('Verify package #2', () => verify(2, false)),
        log,
        note('8 packages need 3 hashes per proof; a MILLION need only 20. That logarithm is the whole magic.'),
      );
      return wrap;
    },
  }),

  69: makeExperience({
    num: 69,
    title: 'Blockchain',
    objective: 'Each block carries the fingerprint of the previous one — edit history and every later link visibly snaps.',
    realWorld: 'Tamper-EVIDENT ledgers. (Hash links make edits visible; CONSENSUS — many copies agreeing — is the separate part that makes them stick.)',
    buildScene({ root }) {
      for (let i = 0; i < 4; i++) {
        const b = assets.lockedBox();
        b.scale.setScalar(1.6);
        b.position.set(-6 + i * 4, 0, 0);
        root.add(b);
      }
      const label = assets.makeLabel('The ledger chain');
      label.position.set(0, 2.6, 0);
      root.add(label);
      return { mainProp: label };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      let blocks = [
        { data: 'ANNA pays BEN 5' },
        { data: 'BEN pays CARLA 3' },
        { data: 'CARLA pays ANNA 1' },
        { data: 'BEN pays ANNA 2' },
      ];
      const view = el('div');
      const verdict = note();
      const rehash = async () => {
        let prev = '0'.repeat(8);
        for (const b of blocks) {
          b.prev = b.prev ?? prev;
          b.hash = (await sha256Hex(b.prev + b.data)).slice(0, 8);
          prev = b.hash;
        }
      };
      const render = () => {
        view.replaceChildren(
          ...blocks.map((b, i) => {
            const broken = i > 0 && b.prev !== blocks[i - 1].hash;
            return el('div', `lab-mono${broken ? '' : ' lab-hit'}`, `block ${i}: "${b.data}"  prev=${b.prev}${broken ? '  ✗ LINK BROKEN (expected ' + blocks[i - 1].hash + ')' : ' ✓'}  hash=${b.hash}`);
          }),
        );
      };
      const init = (async () => { await rehash(); render(); })();
      wrap.append(
        view,
        button('Tamper: change block 1 to "BEN pays ROOK 999"', async () => {
          await init;
          blocks[1].data = 'BEN pays ROOK 999';
          blocks[1].hash = (await sha256Hex(blocks[1].prev + blocks[1].data)).slice(0, 8);
          render();
          verdict.textContent = 'Block 1\'s fingerprint changed — and block 2 still points at the OLD one. The forgery is visible to anyone holding the chain.';
        }),
        button('Re-mine every later block to hide it', async () => {
          await init;
          for (let i = 1; i < blocks.length; i++) {
            blocks[i].prev = blocks[i - 1].hash;
            blocks[i].hash = (await sha256Hex(blocks[i].prev + blocks[i].data)).slice(0, 8);
          }
          render();
          verdict.textContent = 'Links repaired — but in a real network each block costs proof-of-work (#70) AND thousands of other nodes still hold the honest chain. Hashing makes tampering VISIBLE; consensus makes it UNPROFITABLE. Different jobs.';
        }),
        verdict,
      );
      return wrap;
    },
  }),

  70: makeExperience({
    num: 70,
    title: 'Proof of work',
    objective: 'Finding a nonce whose hash starts with N zero bits takes thousands of tries — checking the answer takes exactly one.',
    realWorld: 'Bitcoin mining difficulty; also anti-spam puzzles. Hard to produce, instant to verify.',
    buildScene({ root }) {
      const machine = assets.hashMachine();
      machine.position.set(-3.5, 0, 0);
      for (let i = 0; i < 3; i++) {
        const r = assets.robot(0xd9534f);
        r.position.set(1.5 + i * 1.4, 0, 1);
        root.add(r);
      }
      const board = assets.textBoard(4.6);
      board.position.set(3.5, 1.6, -3);
      board.userData.update(['MINING RIG', 'idle']);
      root.add(machine, board);
      return { mainProp: machine, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const bits = select([[8, '8 zero bits (easy)'], [12, '12 zero bits'], [16, '16 zero bits (sweaty)']], 12);
      const out = mono();
      const verdict = note();
      let proof = null;
      wrap.append(
        labeled('Difficulty', bits),
        button('Mine the block (real SHA-256)', async (b) => {
          b.disabled = true;
          const d = Number(bits.value);
          const data = 'BLOCK: BEN pays ANNA 2 |nonce=';
          let nonce = 0;
          let tries = 0;
          for (;;) {
            tries++;
            nonce++;
            if ((await truncatedSha256Bits(data + nonce, d)) === 0) break;
            if (tries % 200 === 0) board.userData.update(['MINING RIG', `tries: ${tries}`]);
            if (tries > 300000) break;
          }
          b.disabled = false;
          proof = { data, nonce, d };
          board.userData.update([{ text: 'FOUND', color: '#58d68d' }, `nonce ${nonce}`, `${tries} tries`]);
          out.textContent = `nonce=${nonce} found after ${tries.toLocaleString('en-US')} hashes (expected ≈ ${formatBig(2 ** d)})`;
          verdict.textContent = '';
        }),
        out,
        button('Verify the proof', async () => {
          if (!proof) { verdict.textContent = 'Mine first.'; return; }
          const ok = (await truncatedSha256Bits(proof.data + proof.nonce, proof.d)) === 0;
          verdict.textContent = `ONE hash to check: ${ok ? 'valid ✓' : '✗'}. Thousands to produce, one to verify — that asymmetry lets strangers trust each other's work.`;
        }),
        verdict,
      );
      return wrap;
    },
  }),

  71: makeExperience({
    num: 71,
    title: 'Homomorphic encryption',
    objective: 'The clerk adds two LOCKED numbers and hands back a locked total — correct math on data it never saw.',
    realWorld: 'Real FHE (lattice-based) computes on encrypted medical or financial data; today it works, slowly.',
    buildScene({ root }) {
      const office = assets.castle(0x7b5b8f, 'Blind clerk');
      office.scale.setScalar(0.6);
      office.position.set(0, 0, -4);
      const box1 = assets.lockedBox();
      box1.scale.setScalar(1.4);
      box1.position.set(-3, 0, 0.5);
      const box2 = assets.lockedBox();
      box2.scale.setScalar(1.4);
      box2.position.set(3, 0, 0.5);
      root.add(office, box1, box2);
      return { mainProp: office };
    },
    buildPanel() {
      const wrap = panelEl();
      const a = el('input');
      a.type = 'number';
      a.value = '120';
      a.style.width = '80px';
      const b = el('input');
      b.type = 'number';
      b.value = '305';
      b.style.width = '80px';
      const log = el('div');
      const verdict = note();
      let k = 0;
      let cts = null;
      wrap.append(
        labeled('Your first secret number', a),
        labeled('Your second secret number', b),
        button('1. Lock both numbers (toy scheme)', () => {
          k = 1000 + Math.floor(Math.random() * 9000);
          cts = [Number(a.value) + k, Number(b.value) + k];
          log.replaceChildren(mono(`locked values sent to the clerk: ${cts[0]}, ${cts[1]}`));
          verdict.textContent = '';
        }),
        button('2. Clerk: add the locked values', () => {
          if (!cts) { verdict.textContent = 'Lock first.'; return; }
          log.append(mono(`clerk computes ${cts[0]} + ${cts[1]} = ${cts[0] + cts[1]} — knowing neither input`));
        }),
        button('3. You unlock the total', () => {
          if (!cts) { verdict.textContent = 'Lock first.'; return; }
          const total = cts[0] + cts[1] - 2 * k;
          verdict.textContent = `total − 2 blinds = ${total} ${total === Number(a.value) + Number(b.value) ? '✓ correct' : '✗'} — the clerk did real arithmetic on numbers it never saw.`;
        }),
        log,
        verdict,
        note('TOY ALGORITHM (additive blinding, trivially breakable) — it shows the SHAPE of the idea. Real homomorphic encryption achieves this with actual security, at heavy computational cost, and only for supported operations.'),
      );
      return wrap;
    },
  }),

  72: makeExperience({
    num: 72,
    title: 'Secure multiparty computation',
    objective: 'Three people learn their combined total — while each individual number stays known to its owner alone.',
    realWorld: 'Joint statistics between hospitals or rival companies without sharing raw data.',
    buildScene({ root }) {
      const names = ['Anna', 'Ben', 'Carla'];
      names.forEach((n, i) => {
        const h = assets.house([0x4f83cc, 0xe0923c, 0x7b5b8f][i], n);
        h.scale.setScalar(0.75);
        h.position.set(-7 + i * 7, 0, -1.5);
        root.add(h);
      });
      return { mainProp: root.children[root.children.length - 1] };
    },
    buildPanel() {
      const wrap = panelEl();
      const log = el('div');
      const verdict = note();
      wrap.append(
        note('Anna, Ben and Carla want their AVERAGE gold — without anyone revealing their own pile. Each splits their number into 3 random-looking shares that sum to it.'),
        button('Run the protocol (fresh random gold piles)', () => {
          log.replaceChildren();
          const secrets = [0, 1, 2].map(() => 50 + Math.floor(Math.random() * 200));
          const shares = secrets.map((s) => {
            const r1 = Math.floor(Math.random() * 1000) - 500;
            const r2 = Math.floor(Math.random() * 1000) - 500;
            return [r1, r2, s - r1 - r2];
          });
          ['Anna', 'Ben', 'Carla'].forEach((n, i) => {
            log.append(mono(`${n} keeps ${secrets[i]} secret; deals shares ${shares[i].join(', ')}`));
          });
          const partials = [0, 1, 2].map((col) => shares.reduce((acc, row) => acc + row[col], 0));
          log.append(mono(`each player publishes only the SUM of shares received: ${partials.join(', ')}`));
          const total = partials.reduce((x, y) => x + y, 0);
          verdict.textContent = `published sums add to ${total} → average ${(total / 3).toFixed(1)} ✓ (true total ${secrets.reduce((x, y) => x + y, 0)}). Every number anyone else saw was random-looking — no individual pile ever appeared.`;
        }),
        log,
        verdict,
        note('TOY additive sharing among honest participants. Real MPC adds protection against cheaters — same core trick.'),
      );
      return wrap;
    },
  }),

  74: makeExperience({
    num: 74,
    title: 'Quantum threats',
    objective: 'A future quantum computer would not break everything equally: Shor demolishes RSA/ECC, Grover merely halves symmetric bits.',
    realWorld: 'Why "harvest now, decrypt later" worries archives — and why AES-256 sleeps soundly (model).',
    buildScene({ root }) {
      const vault = assets.vault();
      vault.scale.setScalar(0.8);
      vault.position.set(4, 0, 0);
      const qrobot = assets.robot(0x8a4fc7);
      qrobot.scale.setScalar(1.4);
      qrobot.position.set(-3, 0, 0.5);
      const label = assets.makeLabel('Hypothetical quantum robot');
      label.position.set(-3, 2.8, 0.5);
      root.add(vault, qrobot, label);
      return { mainProp: qrobot };
    },
    buildPanel() {
      const wrap = panelEl();
      const sys = select([
        ['aes128', 'AES-128 (symmetric)'],
        ['aes256', 'AES-256 (symmetric)'],
        ['rsa', 'RSA-2048 (factoring)'],
        ['ecc', 'ECC P-256 (discrete log)'],
      ], 'rsa');
      const verdict = el('div');
      const VERDICTS = {
        aes128: ['Grover\'s algorithm halves the exponent: 128-bit search → ~2^64 quantum steps.', 'UNCOMFORTABLE — 2^64 is big but imaginable. Upgrade to AES-256.', '#ffc83d'],
        aes256: ['Grover halves it: 256-bit search → ~2^128 quantum steps.', 'SAFE — 2^128 remains beyond any machine, quantum or not (model).', '#58d68d'],
        rsa: ['Shor\'s algorithm factors the modulus in polynomial time.', 'BROKEN OUTRIGHT — key size barely helps; the math problem itself dissolves.', '#ff6b6b'],
        ecc: ['Shor\'s algorithm solves the discrete log the same way.', 'BROKEN OUTRIGHT — elliptic curves fall with RSA.', '#ff6b6b'],
      };
      const run = () => {
        const [how, result, color] = VERDICTS[sys.value];
        verdict.replaceChildren(mono(how), el('div', 'lab-mono', ''));
        const r = el('div', 'lab-mono');
        r.textContent = result;
        r.style.color = color;
        verdict.append(r);
      };
      wrap.append(
        labeled('System under attack', sys),
        button('Unleash the (hypothetical) quantum computer', run),
        verdict,
        note('MATHEMATICAL MODEL — no quantum computer at this scale exists today. The attacks are algorithm-specific: that is the entire lesson. Recorded ciphertext from today could be attacked by a future machine, which is why migration (#75) starts early.'),
      );
      return wrap;
    },
  }),

  75: makeExperience({
    num: 75,
    title: 'Post-quantum cryptography',
    objective: 'Rebuild the city\'s locks on math quantum computers do NOT speed up — lattices and hash trees — while symmetric keys just grow.',
    realWorld: 'NIST standards: ML-KEM (key exchange), ML-DSA & SLH-DSA (signatures). Migration is underway now.',
    buildScene({ root }) {
      const shop = assets.workshop();
      shop.position.set(0, 0, 0);
      const label = assets.makeLabel('Post-quantum lock workshop');
      label.position.set(0, 3.6, 0);
      const lock = assets.padlock(0x58d68d);
      lock.scale.setScalar(2.2);
      lock.position.set(3.2, 0, 1.2);
      root.add(shop, label, lock);
      return { mainProp: shop };
    },
    buildPanel() {
      const wrap = panelEl();
      const slots = [
        ['Key exchange (was: RSA/ECDH)', [
          ['mlkem', 'ML-KEM — lattice problem', true],
          ['biggerRsa', 'RSA with a bigger key', false],
        ]],
        ['Signatures (was: ECDSA/RSA)', [
          ['mldsa', 'ML-DSA or SLH-DSA — lattices / hash trees', true],
          ['biggerEcc', 'ECC with a bigger curve', false],
        ]],
        ['Bulk encryption (was: AES-128)', [
          ['aes256', 'AES-256 — same cipher, double the bits', true],
          ['dropAes', 'Replace AES with lattices too', false],
        ]],
      ];
      const selects = slots.map(([label, options]) => {
        const s = select(options.map(([v, t]) => [v, t]));
        wrap.append(labeled(label, s));
        return { s, options };
      });
      const verdict = el('div');
      wrap.append(
        button('Inspect my post-quantum city', () => {
          verdict.replaceChildren();
          const whys = {
            mlkem: '✓ lattice short-vector problems get NO quantum shortcut (as far as anyone knows)',
            biggerRsa: '✗ Shor scales too — a bigger RSA key only buys moments',
            mldsa: '✓ lattice & hash-based signatures survive Shor',
            biggerEcc: '✗ still a discrete log — still Shor\'s lunch',
            aes256: '✓ right — symmetric ciphers only face Grover; 256 bits → 2^128 effective. Keep AES.',
            dropAes: '✗ unnecessary — symmetric crypto is not Shor-vulnerable; replacing it buys nothing',
          };
          let good = 0;
          for (const { s } of selects) {
            const ok = whys[s.value].startsWith('✓');
            if (ok) good++;
            verdict.append(el('div', `lab-mono${ok ? ' lab-hit' : ''}`, whys[s.value]));
          }
          verdict.append(note(good === 3
            ? 'A quantum-ready city: new math where Shor bites, bigger keys where only Grover does.'
            : 'Not yet — remember WHICH attack hits WHAT: Shor eats factoring/discrete-log; Grover only halves symmetric bits.'));
        }),
        verdict,
        note('Design families, not implementations — this game does not run real post-quantum algorithms.'),
      );
      return wrap;
    },
  }),
};

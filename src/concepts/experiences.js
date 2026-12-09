// Standalone 3D concept experiences: each is a mini scene built from mission
// assets plus an interactive control panel. Same contract as missions
// (create(ctx) → { meta, dispose }), driven by the shared engine and HUD.

import { Vector3 } from 'three';
import * as assets from '../world/assets.js';
import * as labs from './labs.js';
import { makeExperience, el, panelEl, labeled, button, mono, note, needsSubtle } from './framework.js';
import { formatBig, keyspaceSize, humanDuration } from '../crypto/attack-models.js';
import { caesar, caesarBruteForce } from '../crypto/toy.js';
import { sha256Hex, generateAesKey, aesEncrypt, aesDecrypt, toHex } from '../crypto/webcrypto.js';

export const EXPERIENCES = {
  1: makeExperience({
    num: 1,
    title: 'Plaintext / ciphertext',
    objective: 'One message, two states: readable words for the key-holder, meaningless noise for everyone else.',
    realWorld: 'Every secured message, disk and connection exists in exactly these two states.',
    buildScene({ root }) {
      const letter = assets.letter();
      letter.scale.setScalar(2.6);
      letter.position.set(-3.5, 0.6, 0.5);
      const ll = assets.makeLabel('PLAINTEXT — readable');
      ll.position.set(-3.5, 2.2, 0.5);
      const box = assets.lockedBox();
      box.scale.setScalar(2);
      box.position.set(3.5, 0, 0.5);
      const bl = assets.makeLabel('CIPHERTEXT — noise');
      bl.position.set(3.5, 2.6, 0.5);
      const spy = assets.spy();
      spy.position.set(0, 0, 3.4);
      root.add(letter, ll, box, bl, spy);
      return { mainProp: box };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const input = el('input');
      input.type = 'text';
      input.value = 'MEET AT THE OLD BRIDGE AT NOON';
      input.maxLength = 40;
      const plain = mono();
      const cipher = mono();
      const verdict = note();
      let parcel = null;
      let key = null;
      const refresh = () => {
        plain.textContent = `plaintext:  "${input.value}" — any eyes can read this`;
        cipher.textContent = '';
        verdict.textContent = '';
        parcel = null;
      };
      input.addEventListener('input', refresh);
      wrap.append(
        labeled('Message', input),
        plain,
        button('Encrypt it (real AES-GCM)', async () => {
          key ??= await generateAesKey();
          parcel = await aesEncrypt(key, input.value);
          cipher.textContent = `ciphertext: ${toHex(parcel.ciphertext).slice(0, 44)}… — the SAME message, as noise`;
        }),
        cipher,
        button('Read it as the key-holder', async () => {
          if (!parcel) { verdict.textContent = 'Encrypt first!'; return; }
          verdict.textContent = `with the key, the noise turns back into words: "${await aesDecrypt(key, parcel.iv, parcel.ciphertext)}"`;
        }),
        button('Read it as the spy (no key)', () => {
          if (!parcel) { verdict.textContent = 'Encrypt first!'; return; }
          verdict.textContent = `the spy stares at ${toHex(parcel.ciphertext).slice(0, 24)}… — no patterns, no words, no partial credit. Ciphertext without the key carries nothing.`;
        }),
        verdict,
      );
      refresh();
      return wrap;
    },
  }),

  5: makeExperience({
    num: 5,
    title: 'Brute force',
    objective: 'No cleverness, no math tricks — just try EVERY key until one fits. Its only enemy is how many keys exist.',
    realWorld: 'The baseline attack every cipher must survive; key sizes (#6) are chosen to starve it.',
    buildScene({ root }) {
      for (let i = 0; i < 3; i++) {
        const r = assets.robot(0xd9534f);
        r.position.set(-4 + i * 1.5, 0, 0.8);
        root.add(r);
      }
      const wheel = assets.cipherWheel();
      wheel.position.set(3, 0, 0.5);
      const board = assets.textBoard(4.4);
      board.position.set(3.5, 1.6, -3);
      board.userData.update(['GUESSING RIG', 'idle']);
      root.add(wheel, board);
      return { mainProp: wheel, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      const TEXT = 'MEET AT THE OLD BRIDGE';
      let secret = 0;
      let ct = null;
      const out = mono();
      const list = el('div');
      wrap.append(
        button('Scramble a message with a SECRET random shift', () => {
          secret = 1 + Math.floor(Math.random() * 25);
          ct = caesar(TEXT, secret);
          out.textContent = `intercepted: "${ct}" (the shift is hidden)`;
          list.replaceChildren();
          board.userData.update(['GUESSING RIG', 'target acquired']);
        }),
        out,
        button('Robots: try every single key', () => {
          if (!ct) { out.textContent = 'scramble something first'; return; }
          list.replaceChildren();
          let tries = 0;
          for (const { shift, candidate } of caesarBruteForce(ct)) {
            tries++;
            const hit = candidate === TEXT;
            list.append(el('div', `lab-mono${hit ? ' lab-hit' : ''}`, `key ${String(shift).padStart(2)} → ${candidate.slice(0, 26)}${hit ? ' ← readable!' : ''}`));
          }
          board.userData.update(['GUESSING RIG', { text: 'CRACKED', color: '#ff6b6b' }, `${tries} keys tried`]);
          list.append(note(`all ${tries} keys tried; exactly one produced readable words. The same attack on a 128-bit key needs ${formatBig(keyspaceSize(128))} tries — ${humanDuration(keyspaceSize(128) / 2 / 1e12)} at 10^12/sec (model). Brute force never gets smarter; it only gets starved.`));
        }),
        list,
      );
      return wrap;
    },
  }),

  2: makeExperience({
    num: 2,
    title: 'Caesar cipher',
    objective: 'Turn the wheel: one shared shift scrambles and unscrambles a message — and 26 keys is far too few.',
    realWorld: 'The ancestor of every cipher; modern ciphers keep the idea (shared key) and fix the keyspace.',
    buildScene({ root, mover, engine }) {
      root.add(assets.road(14));
      const a = assets.house(0x4f83cc, 'Sender');
      a.position.set(-8, 0, -2.5);
      const b = assets.house(0xe0923c, 'Receiver');
      b.position.set(8, 0, -2.5);
      const wheel = assets.cipherWheel();
      wheel.position.set(0, 0, 2.6);
      const spy = assets.spy();
      spy.position.set(4, 0, 3);
      root.add(a, b, wheel, spy);
      return { mainProp: wheel, wheel, spy, mover, engine };
    },
    buildPanel(api, { wheel, spy, mover, engine }) {
      return labs.caesarLab({
        onShift: (s) => { wheel.userData.innerDisc.rotation.y = (s / 26) * Math.PI * 2; },
        onBruteForce: () => {
          mover.clearFor(spy);
          mover.move(spy, [[4, 0, 3], [1.6, 0, 2.6]], engine.clock.time, 0.7);
          mover.move(spy, [[1.6, 0, 2.6], [4, 0, 3]], engine.clock.time + 2.2, 0.7);
        },
      });
    },
  }),

  3: makeExperience({
    num: 3,
    title: 'Substitution cipher',
    objective: 'A substitution cipher uses one alphabet to replace another. There are 26! possible alphabets, yet repeated words still produce repeated ciphertext, which gives frequency analysis a clue.',
    realWorld: 'Classic newspaper cryptograms; broken for centuries by frequency analysis.',
    buildScene({ root }) {
      const machine = assets.hashMachine();
      const board = assets.textBoard(6.5);
      board.position.set(0, 1.8, -3);
      root.add(machine, board);
      return { mainProp: machine, machine, board };
    },
    buildPanel(api, { machine, board }) {
      const controls = labs.substitutionLab({
        onChange: ({ ciphertext, pairs, showDesign }) => {
          board.userData.update(showDesign
            ? ['ALPHABET', ...[0, 9, 18].map((start) => pairs.slice(start, start + 9).join(' '))]
            : ['CIPHERTEXT', ...(ciphertext.match(/.{1,14}/gs) ?? ['—'])]);
        },
      });
      machine.userData.activate = controls.randomize;
      board.userData.activate = controls.toggleDesign;

      const anchor = new Vector3();
      const { camera, renderer } = api.world;
      api.onUpdate = () => {
        const tray = controls.element.parentElement;
        if (!tray) return;
        machine.localToWorld(anchor.set(0, 0, 1)).project(camera);
        const x = (anchor.x + 1) * renderer.domElement.clientWidth / 2 - tray.offsetLeft;
        const y = (1 - anchor.y) * renderer.domElement.clientHeight / 2 - tray.offsetTop;
        const width = controls.element.offsetWidth;
        const height = controls.element.offsetHeight;
        const left = Math.max(0, Math.min(x - width / 2, tray.clientWidth - width));
        const top = Math.max(0, Math.min(y + 8, tray.clientHeight - height));
        controls.element.style.transform = `translate(${left}px, ${top}px)`;
      };
      return controls.element;
    },
  }),

  4: makeExperience({
    num: 4,
    title: 'Frequency analysis',
    objective: 'Count symbols in a scrambled note: English habits (E, T, A…) shine straight through a substitution cipher.',
    realWorld: 'How substitution ciphers were broken for 1,000+ years, long before computers.',
    buildScene({ root }) {
      const spy = assets.spy();
      spy.position.set(-2.5, 0, 0.5);
      const label = assets.makeLabel('The detective');
      label.position.set(-2.5, 2.4, 0.5);
      const board = assets.textBoard(5);
      board.position.set(1.5, 1.6, -2);
      board.userData.update(['SYMBOL HISTOGRAM', 'count the letters']);
      root.add(spy, label, board);
      return { mainProp: board, board };
    },
    buildPanel(api, { board }) {
      return labs.frequencyLab({
        onReveal: () => board.userData.update([{ text: 'CRACKED', color: '#58d68d' }, 'habits beat secrecy']),
      });
    },
  }),

  6: makeExperience({
    num: 6,
    title: 'Keyspace',
    objective: 'Count the combinations: b bits means 2^b keys, and each extra bit doubles the robot army\'s work.',
    realWorld: 'Why AES keys are 128/256 bits: brute force becomes slower than the lifetime of the universe.',
    buildScene({ root }) {
      const vault = assets.vault();
      vault.position.set(4.5, 0, 0);
      const board = assets.textBoard(5);
      board.position.set(-1, 1.6, -3.5);
      for (let i = 0; i < 3; i++) {
        const r = assets.robot(0xd9534f);
        r.position.set(-4.5 + i * 1.3, 0, 1);
        r.rotation.y = Math.PI / 2;
        root.add(r);
      }
      root.add(vault, board);
      return { mainProp: vault, board };
    },
    buildPanel(api, { board }) {
      return labs.keyspaceLab({
        onChange: (b, r, avg) => board.userData.update([
          `${b}-bit vault`,
          { text: `${formatBig(keyspaceSize(b))} keys`, color: '#9fd0ff' },
          humanDuration(avg).split(' (')[0],
        ]),
      });
    },
  }),

  7: makeExperience({
    num: 7,
    title: 'Entropy',
    objective: 'Two keys, same length — one picked from thousands of likely choices, one from an astronomical set.',
    realWorld: 'Password managers generate random secrets precisely because humans pick from tiny, predictable sets.',
    buildScene({ root }) {
      const weakVault = assets.vault();
      weakVault.scale.setScalar(0.7);
      weakVault.position.set(-4.5, 0, 0);
      const weakLabel = assets.makeLabel('Predictable key');
      weakLabel.position.set(-4.5, 3.2, 0);
      const strongVault = assets.vault();
      strongVault.scale.setScalar(0.7);
      strongVault.position.set(4.5, 0, 0);
      const strongLabel = assets.makeLabel('Random key');
      strongLabel.position.set(4.5, 3.2, 0);
      const robot = assets.robot(0xd9534f);
      robot.position.set(0, 0, 2.4);
      root.add(weakVault, weakLabel, strongVault, strongLabel, robot);
      return { mainProp: robot };
    },
    buildPanel() {
      return labs.entropyLab();
    },
  }),

  8: makeExperience({
    num: 8,
    title: 'Random generation',
    objective: 'A seeded toy generator replays the same numbers on demand; the secure source never does.',
    realWorld: 'Real keys and IVs come from the operating system\'s secure randomness (crypto.getRandomValues).',
    buildScene({ root }) {
      const toy = assets.cipherWheel();
      toy.position.set(-4, 0, 0.5);
      const toyLabel = assets.makeLabel('Seeded TOY generator');
      toyLabel.position.set(-4, 2.4, 0.5);
      const secure = assets.hashMachine();
      secure.scale.setScalar(0.8);
      secure.position.set(4, 0, 0);
      const secureLabel = assets.makeLabel('SECURE generator');
      secureLabel.position.set(4, 3.4, 0);
      const board = assets.textBoard(5);
      board.position.set(0, 1.6, -3.8);
      board.userData.update(['RANDOMNESS LAB']);
      root.add(toy, toyLabel, secure, secureLabel, board);
      return { mainProp: board, board, toy };
    },
    buildPanel(api, { board, toy }) {
      return labs.randomLab({
        onRun: (kind, seq) => {
          if (kind === 'seeded') toy.userData.innerDisc.rotation.y += 1.1;
          board.userData.update([
            kind === 'seeded' ? 'SEEDED (replayable)' : { text: 'SECURE (fresh)', color: '#58d68d' },
            seq.slice(0, 6).join(' '),
          ]);
        },
      });
    },
  }),

  9: makeExperience({
    num: 9,
    title: 'Encoding vs encryption',
    objective: 'Reformatting (A=1, B=2…) needs no secret and anyone can undo it; encryption locks with a key.',
    realWorld: 'Base64 and URL-encoding are encodings, not protection — a classic security mistake.',
    buildScene({ root }) {
      const letter = assets.letter();
      letter.scale.setScalar(2.4);
      letter.position.set(-3.5, 0.6, 0.5);
      const letterLabel = assets.makeLabel('Encoded: reformatted');
      letterLabel.position.set(-3.5, 2.2, 0.5);
      const box = assets.lockedBox();
      box.scale.setScalar(2);
      box.position.set(3.5, 0, 0.5);
      const boxLabel = assets.makeLabel('Encrypted: locked');
      boxLabel.position.set(3.5, 2.6, 0.5);
      root.add(letter, letterLabel, box, boxLabel);
      return { mainProp: box };
    },
    buildPanel() {
      return labs.encodingLab();
    },
  }),

  21: makeExperience({
    num: 21,
    title: 'Hash functions',
    objective: 'Feed anything in; a fixed 256-bit fingerprint comes out. Identical inputs match; one changed letter flips about half the bits.',
    realWorld: 'File integrity checks, password storage, git commits, certificate fingerprints — hashes are everywhere.',
    buildScene({ root }) {
      root.add(assets.conveyor(12));
      const machine = assets.hashMachine();
      machine.position.set(0, 0, -3);
      const label = assets.makeLabel('Fingerprint machine');
      label.position.set(0, 4, -3);
      const board = assets.textBoard(5.4);
      board.position.set(5, 1.7, -3.4);
      board.userData.update(['SHA-256', 'type to hash']);
      root.add(machine, label, board);
      return { mainProp: machine, board };
    },
    buildPanel(api, { board }) {
      return labs.hashLab({
        onHash: (ha, hb, bitsChanged) => board.userData.update([
          'SHA-256',
          `${ha.slice(0, 14)}…`,
          `${hb.slice(0, 14)}…`,
          { text: ha === hb ? 'identical' : `${bitsChanged}/256 bits differ`, color: ha === hb ? '#58d68d' : '#ffc83d' },
        ]),
      });
    },
  }),

  26: makeExperience({
    num: 26,
    title: 'Birthday paradox',
    objective: 'Collect fingerprints until two collide — it happens around √(2^bits) tries, far sooner than intuition says.',
    realWorld: 'Why hash outputs must be LONG: 128-bit security against collisions needs 256-bit digests.',
    buildScene({ root }) {
      const machine = assets.hashMachine();
      machine.position.set(-3.5, 0, 0);
      const board = assets.textBoard(5);
      board.position.set(2.5, 1.6, -2.5);
      board.userData.update(['COLLISION HUNT', 'pick a size']);
      for (let i = 0; i < 2; i++) {
        const r = assets.robot(0x58a6d6);
        r.position.set(1 + i * 1.4, 0, 1.5);
        root.add(r);
      }
      root.add(machine, board);
      return { mainProp: machine, board };
    },
    buildPanel(api, { board }) {
      return labs.birthdayLab({
        onProgress: (attempts) => board.userData.update(['COLLISION HUNT', `tries: ${attempts}`]),
        onFound: (bits, attempts) => board.userData.update([
          { text: 'COLLISION!', color: '#58d68d' },
          `${bits} bits in ${attempts} tries`,
        ]),
      });
    },
  }),

  73: makeExperience({
    num: 73,
    title: 'Commitments',
    objective: 'Lock your choice in a public fingerprint now, reveal it later — cheating breaks the math, visibly.',
    realWorld: 'Sealed-bid auctions, fair coin flips over the internet, and parts of blockchain protocols.',
    buildScene({ root }) {
      const you = assets.courier();
      you.position.set(-3.5, 0, 0.5);
      const youLabel = assets.makeLabel('You');
      youLabel.position.set(-3.5, 2.4, 0.5);
      const rival = assets.spy();
      rival.position.set(3.5, 0, 0.5);
      rival.rotation.y = Math.PI;
      const rivalLabel = assets.makeLabel('Opponent');
      rivalLabel.position.set(3.5, 2.4, 0.5);
      const box = assets.lockedBox();
      box.scale.setScalar(1.6);
      box.position.set(0, 0, 0.5);
      const board = assets.textBoard(5);
      board.position.set(0, 1.6, -3.5);
      board.userData.update(['COMMITMENT', 'nothing committed yet']);
      root.add(you, youLabel, rival, rivalLabel, box, board);
      return { mainProp: box, board };
    },
    buildPanel(api, { board }) {
      return labs.commitmentLab({
        onCommit: (hash) => board.userData.update(['COMMITTED', `${hash.slice(0, 12)}…`, { text: 'choice is pinned', color: '#9fd0ff' }]),
        onVerdict: (ok) => board.userData.update([
          ok ? { text: 'VERIFIED ✓', color: '#58d68d' } : { text: 'CHEAT DETECTED', color: '#ff6b6b' },
        ]),
      });
    },
  }),
};

// Shared-lab aliases: concepts demonstrated by the same experience.
EXPERIENCES[22] = makeExperience({
  num: 22,
  title: 'Determinism',
  objective: 'Same input, same fingerprint — every run, on every machine, forever. That reliability is what makes comparison possible.',
  realWorld: 'Password checks, file verification and git all work ONLY because hashes never change their mind.',
  buildScene({ root }) {
    const mA = assets.hashMachine();
    mA.scale.setScalar(0.85);
    mA.position.set(-4, 0, 0);
    const la = assets.makeLabel('Machine A');
    la.position.set(-4, 3.4, 0);
    const mB = assets.hashMachine();
    mB.scale.setScalar(0.85);
    mB.position.set(4, 0, 0);
    const lb = assets.makeLabel('Machine B (other side of town)');
    lb.position.set(4, 3.4, 0);
    root.add(mA, la, mB, lb);
    return { mainProp: mA };
  },
  buildPanel() {
    const wrap = panelEl();
    if (needsSubtle(wrap)) return wrap;
    const input = el('input');
    input.type = 'text';
    input.value = 'LISTEN';
    input.maxLength = 40;
    const log = el('div');
    const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
    wrap.append(
      labeled('Input', input),
      button('Hash it on BOTH machines', async () => {
        const [a, b] = await Promise.all([sha256Hex(input.value), sha256Hex(input.value)]);
        add(`Machine A: ${a.slice(0, 28)}…`, true);
        add(`Machine B: ${b.slice(0, 28)}… ${a === b ? '— identical, no coordination needed' : '?!'}`, true);
      }),
      button('Hash it three more times', async () => {
        for (let i = 1; i <= 3; i++) add(`run ${i}: ${(await sha256Hex(input.value)).slice(0, 28)}…`, true);
        add('no randomness, no drift — the function IS the answer.', true);
      }),
      log,
      note('REAL SHA-256. Determinism sounds boring until you notice it is the entire basis of verification: two parties can compare fingerprints without ever meeting.'),
    );
    return wrap;
  },
});

EXPERIENCES[23] = makeExperience({
  num: 23,
  title: 'Avalanche effect',
  objective: 'Flip one letter and roughly HALF of all 256 output bits flip with it — similar inputs leave no trace of their similarity.',
  realWorld: 'Why fingerprints of near-identical files look unrelated, and why hashes cannot be "nudged" toward a target.',
  buildScene({ root }) {
    const machine = assets.hashMachine();
    machine.position.set(-2.5, 0, 0);
    const board = assets.textBoard(4.6);
    board.position.set(3.5, 1.6, -1.5);
    board.userData.update(['AVALANCHE', 'flip a letter']);
    root.add(machine, board);
    return { mainProp: machine, board };
  },
  buildPanel(api, { board }) {
    const wrap = panelEl();
    if (needsSubtle(wrap)) return wrap;
    const input = el('input');
    input.type = 'text';
    input.value = 'LISTEN';
    input.maxLength = 40;
    const log = el('div');
    const run = async (variant, label) => {
      const [ha, hb] = await Promise.all([sha256Hex(input.value), sha256Hex(variant)]);
      let bits = 0;
      for (let i = 0; i < 64; i++) {
        let x = parseInt(ha[i], 16) ^ parseInt(hb[i], 16);
        while (x) { bits += x & 1; x >>= 1; }
      }
      log.replaceChildren(
        el('div', 'lab-mono', `"${input.value}" → ${ha.slice(0, 28)}…`),
        el('div', 'lab-mono', `"${variant}" → ${hb.slice(0, 28)}…`),
        el('div', 'lab-mono lab-hit', `${bits} of 256 bits flipped (${Math.round((bits / 256) * 100)}%) — from ${label}`),
      );
      board.userData.update(['AVALANCHE', { text: `${bits}/256 bits`, color: '#ffc83d' }, `${Math.round((bits / 256) * 100)}% flipped`]);
    };
    wrap.append(
      labeled('Input', input),
      button('Change the LAST letter and compare', () => {
        const v = input.value.slice(0, -1) + (input.value.at(-1) === 'X' ? 'Y' : 'X');
        run(v, 'a one-letter change');
      }),
      button('Add a single space and compare', () => run(`${input.value} `, 'one invisible space')),
      log,
      note('REAL SHA-256. A perfect avalanche averages 50% — tiny edits cause total upheaval, so outputs reveal nothing about how close two inputs are.'),
    );
    return wrap;
  },
});

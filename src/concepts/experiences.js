// Standalone 3D concept experiences: each is a mini scene built from mission
// assets plus an interactive control panel. Same contract as missions
// (create(ctx) → { meta, dispose }), driven by the shared engine and HUD.

import { substitutionStory, voteStory } from './party.js';
import * as assets from '../world/assets.js';
import * as labs from './labs.js';
import { makeExperience, el, panelEl, labeled, button, mono, note, needsSubtle } from './framework.js';
import { depotStory, printStory, candyStory, lightStory } from './quay.js';
import { sha256Hex } from '../crypto/webcrypto.js';

import { messageLab, wheelLab } from './intro.js';

export const EXPERIENCES = {
  1: messageLab,
  2: wheelLab,
  3: substitutionStory,
  4: voteStory,

  5: depotStory,
  6: printStory,
  7: candyStory,
  8: lightStory,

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

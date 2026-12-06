// Standalone 3D concept experiences: each is a mini scene built from mission
// assets plus an interactive control panel. Same contract as missions
// (create(ctx) → { meta, dispose }), driven by the shared engine and HUD.

import * as assets from '../world/assets.js';
import * as labs from './labs.js';
import { makeExperience } from './framework.js';
import { formatBig, keyspaceSize, humanDuration } from '../crypto/attack-models.js';

export const EXPERIENCES = {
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
    objective: 'A machine that swaps each letter for another — a gigantic keyspace that still leaks patterns.',
    realWorld: 'Classic newspaper cryptograms; broken for centuries by frequency analysis.',
    buildScene({ root }) {
      const machine = assets.hashMachine();
      machine.position.set(0, 0, 0);
      const label = assets.makeLabel('Symbol replacement machine');
      label.position.set(0, 4, 0);
      const board = assets.textBoard(5);
      board.position.set(0, 1.6, -4.5);
      root.add(machine, label, board);
      board.userData.update(['SUBSTITUTION', 'alphabet loaded']);
      return { mainProp: machine, board };
    },
    buildPanel(api, { board }) {
      return labs.substitutionLab({
        onShuffle: () => board.userData.update(['SUBSTITUTION', { text: 'NEW ALPHABET', color: '#ffc83d' }, '26! possibilities']),
      });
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
EXPERIENCES[1] = EXPERIENCES[2]; // plaintext/ciphertext — shown live on the Caesar wheel
EXPERIENCES[5] = EXPERIENCES[2]; // brute force — the spy's 26-shift sweep
EXPERIENCES[22] = EXPERIENCES[21]; // determinism
EXPERIENCES[23] = EXPERIENCES[21]; // avalanche effect

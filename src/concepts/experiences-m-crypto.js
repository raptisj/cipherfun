// Dedicated experiences for mission-staged crypto concepts
// (11–14, 19, 25, 27–30, 32, 48, 50, 51, 53, 54).

import * as assets from '../world/assets.js';
import { makeExperience, el, panelEl, labeled, button, mono, note, select, needsSubtle } from './framework.js';
import { toyHash } from '../crypto/toy.js';
import {
  sha256Hex, toHex, randomBytes,
  generateAesKey, aesEncrypt, aesDecrypt, aesEncryptWithIv,
  generateRsaKeyPair, rsaEncrypt, rsaDecrypt,
  generateEcdsaKeyPair, ecdsaSign, ecdsaVerify, publicKeyFingerprint,
  pbkdf2Hex,
} from '../crypto/webcrypto.js';
import { avgCrackSeconds, humanDuration, formatBig } from '../crypto/attack-models.js';

const snip = (hex, n = 18) => `${hex.slice(0, n)}…`;

function twoHouses(root, left = 'Alice', right = 'Bob') {
  root.add(assets.road(14));
  const a = assets.house(0x4f83cc, left);
  a.position.set(-8, 0, -2.5);
  const b = assets.house(0xe0923c, right);
  b.position.set(8, 0, -2.5);
  root.add(a, b);
  return { a, b };
}

export const EXPERIENCES = {
  11: makeExperience({
    num: 11,
    title: 'Symmetric encryption',
    objective: 'One shared key locks AND unlocks, in both directions — anyone holding it is an insider.',
    realWorld: 'AES encrypts your disk, your chats and most of the internet — once a key is shared.',
    buildScene({ root }) {
      const { b } = twoHouses(root);
      const key = assets.keyItem();
      key.scale.setScalar(2.4);
      key.position.set(0, 1, 1.5);
      const label = assets.makeLabel('THE shared key');
      label.position.set(0, 2.6, 1.5);
      root.add(key, label);
      return { mainProp: b };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let key = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const send = async (from, to, text) => {
        key ??= await generateAesKey();
        const p = await aesEncrypt(key, text);
        const back = await aesDecrypt(key, p.iv, p.ciphertext);
        add(`${from} locks "${text}" → ${snip(toHex(p.ciphertext))} → ${to} unlocks with the SAME key: "${back}"`, true);
      };
      wrap.append(
        button('Alice → Bob: "MEET AT NOON"', () => send('Alice', 'Bob', 'MEET AT NOON')),
        button('Bob → Alice: "BRING THE MAP"', () => send('Bob', 'Alice', 'BRING THE MAP')),
        button('Morgan (no key) tries to open a box', async () => {
          key ??= await generateAesKey();
          const p = await aesEncrypt(key, 'MEET AT NOON');
          try {
            await aesDecrypt(await generateAesKey(), p.iv, p.ciphertext);
            add('?!', false);
          } catch {
            add('Morgan: wrong key → the box refuses. Without THE key, the box is just noise.', false);
          }
        }),
        log,
        note('REAL AES-GCM. Fast, strong, symmetric — one catch: both sides must already share the key. How it gets there safely is concept #14.'),
      );
      return wrap;
    },
  }),

  12: makeExperience({
    num: 12,
    title: 'Asymmetric encryption',
    objective: 'The public lock only CLOSES boxes; only the private key opens them. They are different objects with different powers.',
    realWorld: 'RSA and elliptic-curve encryption power key delivery for nearly everything.',
    buildScene({ root }) {
      const { b } = twoHouses(root);
      const lock = assets.padlock();
      lock.scale.setScalar(2.6);
      lock.position.set(-3, 0, 1.5);
      const lockLabel = assets.makeLabel('PUBLIC lock (copies for all)');
      lockLabel.position.set(-3, 2.4, 1.5);
      const key = assets.keyItem(0x58d68d);
      key.scale.setScalar(2);
      key.position.set(3, 0.8, 1.5);
      const keyLabel = assets.makeLabel("PRIVATE key (Bob's only)");
      keyLabel.position.set(3, 2.4, 1.5);
      root.add(lock, lockLabel, key, keyLabel);
      return { mainProp: b };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let pair = null;
      let box = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button("Lock a secret with Bob's PUBLIC lock", async () => {
          pair ??= await generateRsaKeyPair();
          box = await rsaEncrypt(pair.publicKey, 'THE TREASURE IS UNDER THE OAK');
          add(`locked: ${snip(toHex(box))} — anyone can do this step`, true);
        }),
        button('Bob opens it with his PRIVATE key', async () => {
          if (!box) { add('lock something first', false); return; }
          add(`private key opens it: "${await rsaDecrypt(pair.privateKey, box)}"`, true);
        }),
        button('Try to open it with the PUBLIC lock', async () => {
          if (!box) { add('lock something first', false); return; }
          try {
            await rsaDecrypt(pair.publicKey, box);
            add('?!', false);
          } catch (e) {
            add(`the platform itself refuses: public keys cannot decrypt (${String(e.message ?? e).slice(0, 40)}…). Closing and opening are mathematically different doors.`, false);
          }
        }),
        log,
        note('REAL RSA-OAEP. The pair is generated together, but the halves are not interchangeable — that asymmetry removes the need to share any secret in advance.'),
      );
      return wrap;
    },
  }),

  13: makeExperience({
    num: 13,
    title: 'Public/private keys',
    objective: 'Hand your public lock to the WHOLE town — friends, strangers, even the spy. Distribution is not a leak.',
    realWorld: 'Public keys are published openly (key servers, certificates); the private half never moves.',
    buildScene({ root }) {
      const { b } = twoHouses(root, 'The town', 'Bob');
      for (let i = 0; i < 3; i++) {
        const lock = assets.padlock();
        lock.scale.setScalar(1.5);
        lock.position.set(-6 + i * 2.2, 0, 2);
        root.add(lock);
      }
      const spy = assets.spy();
      spy.position.set(-1, 0, 3.2);
      root.add(spy);
      return { mainProp: b };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let pair = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const sendAs = async (who, text) => {
        pair ??= await generateRsaKeyPair();
        const ct = await rsaEncrypt(pair.publicKey, text);
        const read = await rsaDecrypt(pair.privateKey, ct);
        add(`${who} uses a copy of the lock → ${snip(toHex(ct), 12)} → only BOB reads: "${read}"`, true);
      };
      wrap.append(
        button('Hand out lock copies to the whole town', async () => {
          pair ??= await generateRsaKeyPair();
          add(`copies distributed — fingerprint ${await publicKeyFingerprint(pair.publicKey)} for everyone, spy included. Nothing secret was given away.`, true);
        }),
        button('A friend sends Bob a secret', () => sendAs('Friend', 'HAPPY BIRTHDAY PLAN AT 6')),
        button('EVEN MORGAN sends Bob a secret', () => sendAs('Morgan', 'I RESPECTFULLY SURRENDER')),
        button('Morgan tries to READ with her lock copy', async () => {
          if (!pair) { add('distribute locks first', false); return; }
          add('her copy closes boxes like everyone else\'s — opening needs the private key, which never left Bob\'s house.', false);
        }),
        log,
        note('The only thing a public key must be is AUTHENTIC — really Bob\'s. That is what certificates (#50) are for.'),
      );
      return wrap;
    },
  }),

  14: makeExperience({
    num: 14,
    title: 'Key exchange problem',
    objective: 'Symmetric keys are perfect — except the moment one travels, the road owns it.',
    realWorld: 'The problem that forced asymmetric crypto (#12) and Diffie–Hellman (#15) to be invented.',
    buildScene({ root, mover, engine }) {
      const { b } = twoHouses(root);
      const spyHome = [0, 0, 3];
      const spy = assets.spy();
      spy.position.set(...spyHome);
      const courier = assets.courier();
      courier.position.set(-8, 0, -1.2);
      const key = assets.keyItem();
      key.scale.setScalar(0.9);
      key.position.set(0.45, 1.0, 0.25);
      courier.add(key);
      root.add(spy, courier);
      return { mainProp: b, spy, spyHome, courier, mover, engine };
    },
    buildPanel(api, { spy, spyHome, courier, mover, engine }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let sharedSafely = false;
      let key = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Option A: meet in person to agree the key', async () => {
          key = await generateAesKey();
          sharedSafely = true;
          add('key agreed over coffee — nothing traveled. Safe, but you cannot fly to every website you visit.', true);
        }),
        button('Option B: ship the key by courier', async () => {
          key = await generateAesKey();
          sharedSafely = false;
          courier.position.set(-8, 0, -1.2);
          mover.clearFor(courier);
          mover.move(courier, [[-8, 0, -1.2], [-8, 0, 0], [8, 0, 0], [8, 0, -1.2]], engine.clock.time, 4);
          mover.move(spy, [spyHome, [0, 0, 0.9]], engine.clock.time + 1.6, 0.5);
          mover.move(spy, [[0, 0, 0.9], spyHome], engine.clock.time + 2.6, 0.5);
          add('the courier crossed the road… and Morgan quietly copied the key on the way.', false);
        }),
        button('Now send a locked message', async () => {
          if (!key) { add('share a key first', false); return; }
          const p = await aesEncrypt(key, 'THE VAULT CODE IS 7-7-4');
          add(`box sent: ${snip(toHex(p.ciphertext))}`, true);
          add(sharedSafely
            ? 'Morgan holds only noise — the key never touched the road.'
            : `Morgan opens her copy with the copied key: "${await aesDecrypt(key, p.iv, p.ciphertext)}" — and every future box too.`, sharedSafely);
        }),
        log,
        note('REAL AES either way — the cryptography was never the weak part. The DELIVERY was. Solutions: public locks (#12) or mixing secrets in public (#15).'),
      );
      return wrap;
    },
  }),

  19: makeExperience({
    num: 19,
    title: 'Nonces / IVs',
    objective: 'Every encryption needs a fresh once-only number. Reuse it and identical messages become VISIBLY identical — and worse.',
    realWorld: 'AES-GCM demands a unique IV per encryption; nonce reuse has broken real products.',
    buildScene({ root }) {
      const box1 = assets.lockedBox();
      box1.scale.setScalar(1.6);
      box1.position.set(-3, 0, 0.5);
      const box2 = assets.lockedBox();
      box2.scale.setScalar(1.6);
      box2.position.set(3, 0, 0.5);
      const spy = assets.spy();
      spy.position.set(0, 0, 3.2);
      root.add(box1, box2, spy);
      return { mainProp: spy };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Encrypt "ATTACK AT DAWN" twice, fresh IVs (correct)', async () => {
          const key = await generateAesKey();
          const a = await aesEncrypt(key, 'ATTACK AT DAWN');
          const b = await aesEncrypt(key, 'ATTACK AT DAWN');
          add(`box 1: ${snip(toHex(a.ciphertext))} (IV ${toHex(a.iv).slice(0, 8)}…)`, true);
          add(`box 2: ${snip(toHex(b.ciphertext))} (IV ${toHex(b.iv).slice(0, 8)}…)`, true);
          add('same message, totally different boxes — the spy cannot even tell they repeat.', true);
        }),
        button('Encrypt twice with the SAME IV (wrong!)', async () => {
          const key = await generateAesKey();
          const iv = randomBytes(12);
          const a = await aesEncryptWithIv(key, iv, 'ATTACK AT DAWN');
          const b = await aesEncryptWithIv(key, iv, 'ATTACK AT DAWN');
          add(`box 1: ${snip(toHex(a))}`, false);
          add(`box 2: ${snip(toHex(b))}`, false);
          add(`IDENTICAL boxes — the spy now knows the order repeated. And with AES-GCM, IV reuse also lets attackers forge messages and recover plaintext mixes. One rule: never reuse.`, false);
        }),
        log,
        note('A nonce ("number used once") carries no secret — it just must be FRESH. Each algorithm has its own rules; GCM\'s is 96 bits, unique, every single time.'),
      );
      return wrap;
    },
  }),

  25: makeExperience({
    num: 25,
    title: 'Collisions',
    objective: 'Infinite inputs, finite fingerprints: collisions MUST exist. Security means nobody can ever find one on purpose.',
    realWorld: 'MD5 and SHA-1 died when collisions became craftable; SHA-256 has never produced one.',
    buildScene({ root }) {
      const machine = assets.hashMachine();
      machine.position.set(0, 0, -1);
      const p1 = assets.parcel();
      p1.position.set(-3, 0, 1.5);
      const p2 = assets.parcel(0x8a4fc7);
      p2.position.set(3, 0, 1.5);
      root.add(machine, p1, p2);
      return { mainProp: machine };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('A collision in the TOY hash (instantly)', () => {
          add(`toy("LISTEN") = ${toyHash('LISTEN')}   toy("SILENT") = ${toyHash('SILENT')} — two different messages, one fingerprint. Craftable in seconds; the toy is dead.`, false);
        }),
        button('Same two inputs through REAL SHA-256', async () => {
          add(`sha256("LISTEN") = ${snip(await sha256Hex('LISTEN'), 24)}`, true);
          add(`sha256("SILENT") = ${snip(await sha256Hex('SILENT'), 24)} — unrelated. No anagram trick survives.`, true);
        }),
        button('So FIND a SHA-256 collision!', () => {
          add(`pigeonhole says collisions exist: infinitely many inputs, only 2^256 outputs. Finding one by search: ≈ 2^128 hashes (birthday bound). At a hypothetical 10^18 hashes/sec: ${humanDuration(avgCrackSeconds(129, 1e18))}. Nobody ever has. (MATHEMATICAL MODEL)`, false);
        }),
        log,
        note('"Collisions exist" and "collisions are findable" are different claims — strong hashes guarantee only the second stays false.'),
      );
      return wrap;
    },
  }),

  27: makeExperience({
    num: 27,
    title: 'Password hashing',
    objective: 'The bank never stores your password — only its fingerprint. Login means recomputing and comparing.',
    realWorld: 'Any service that can EMAIL you your old password is storing it wrong.',
    buildScene({ root }) {
      const bank = assets.house(0xe0923c, 'City Bank');
      bank.position.set(5, 0, -2);
      const board = assets.textBoard(4.6);
      board.position.set(-3, 1.6, -2);
      board.userData.update(['USER TABLE', 'empty']);
      root.add(bank, board);
      return { mainProp: bank, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let storedHash = null;
      const PW = 'tulip-42-silver'; // fictional
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button(`Register ANNA (password "${PW}")`, async () => {
          storedHash = await sha256Hex(PW);
          board.userData.update(['USER TABLE', 'ANNA', { text: snip(storedHash, 16), color: '#9fd0ff' }]);
          add(`stored: ANNA → ${snip(storedHash)} — the password itself was thrown away.`, true);
        }),
        button('Log in with the CORRECT password', async () => {
          if (!storedHash) { add('register first', false); return; }
          add(`recompute sha256("${PW}") → ${(await sha256Hex(PW)) === storedHash ? 'matches the stored fingerprint → WELCOME' : '✗'}`, true);
        }),
        button('Log in with "tulip-42-gold"', async () => {
          if (!storedHash) { add('register first', false); return; }
          add(`recompute → ${snip(await sha256Hex('tulip-42-gold'))} ≠ stored → REFUSED`, false);
        }),
        button('A curious admin reads the table', () => {
          if (!storedHash) { add('register first', false); return; }
          add('the admin sees only the fingerprint — one-way, no password to read or reuse.', true);
        }),
        log,
        note('REAL SHA-256, simplified on purpose: production storage also needs a salt (#30) and a slow derivation (#32) — this lab isolates the core idea.'),
      );
      return wrap;
    },
  }),

  28: makeExperience({
    num: 28,
    title: 'Dictionary attacks',
    objective: 'Robots do not guess randomly — they march through what people ACTUALLY choose, most popular first.',
    realWorld: 'Cracking lists are built from decades of real breaches, ranked by frequency.',
    buildScene({ root }) {
      for (let i = 0; i < 3; i++) {
        const r = assets.robot(0xd9534f);
        r.position.set(-3 + i * 1.5, 0, 0.5);
        root.add(r);
      }
      const board = assets.textBoard(4.6);
      board.position.set(4, 1.6, -2.5);
      board.userData.update(['CRACKING RIG', 'idle']);
      root.add(board);
      return { mainProp: board, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const DICT = ['123456', 'password', 'qwerty', 'dragon123', 'iloveyou', 'sunshine', 'letmein', 'monkey', 'princess', 'football'];
      const choice = select([
        ['123456', '"123456" (the eternal #1)'],
        ['dragon123', '"dragon123"'],
        ['Kq7#vm9!Xp', '"Kq7#vm9!Xp" (random, not in any list)'],
      ], 'dragon123');
      const result = note();
      wrap.append(
        labeled('Your (fictional) password', choice),
        button('Release the robots (real SHA-256 per guess)', async () => {
          const target = await sha256Hex(choice.value);
          let tries = 0;
          let found = null;
          for (const w of DICT) {
            tries++;
            if ((await sha256Hex(w)) === target) { found = w; break; }
          }
          board.userData.update(['CRACKING RIG', found ? { text: `hit #${tries}`, color: '#ff6b6b' } : { text: 'list exhausted', color: '#58d68d' }]);
          result.textContent = found
            ? `cracked on guess #${tries} — popularity order means common choices fall FIRST, in milliseconds.`
            : `${tries} guesses, list exhausted. A random password forces full brute force: ≈ ${formatBig(70 ** 10)} possibilities (model) — a different universe of effort.`;
        }),
        result,
        note(`The toy list has ${10} entries; real ones hold billions of leaked passwords. The lesson scales: dictionaries beat "clever", randomness beats dictionaries.`),
      );
      return wrap;
    },
  }),

  29: makeExperience({
    num: 29,
    title: 'Rainbow tables',
    objective: 'Hash the dictionary ONCE into a lookup warehouse — then crack every unsalted database by pure lookup, forever.',
    realWorld: 'Precomputed tables for unsalted hashes are downloadable; salting (#30) is what killed them.',
    buildScene({ root }) {
      const warehouse = assets.factory();
      warehouse.position.set(-6, 0, -1.5);
      const label = assets.makeLabel('Lookup warehouse');
      label.position.set(-6, 4.2, -1.5);
      for (let i = 0; i < 3; i++) {
        const h = assets.house(0xe0923c, `Bank ${i + 1}`);
        h.scale.setScalar(0.6);
        h.position.set(2 + i * 3.4, 0, -1.5);
        root.add(h);
      }
      root.add(warehouse, label);
      return { mainProp: warehouse };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const DICT = ['123456', 'password', 'qwerty', 'dragon123', 'sunshine', 'letmein'];
      const log = el('div');
      let table = null;
      let hashWork = 0;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Build the table ONCE (hash the dictionary)', async () => {
          table = new Map();
          for (const w of DICT) table.set(await sha256Hex(w), w);
          hashWork = DICT.length;
          add(`${DICT.length} hashes computed, stored forever. Total lifetime hashing: ${hashWork}.`, true);
        }),
        button('Crack three stolen UNSALTED databases', async () => {
          if (!table) { add('build the table first', false); return; }
          for (let bank = 1; bank <= 3; bank++) {
            const victims = [DICT[bank], DICT[bank + 2]];
            const rows = await Promise.all(victims.map((p) => sha256Hex(p)));
            const hits = rows.map((h) => table.get(h)).filter(Boolean);
            add(`Bank ${bank}: ${hits.length}/2 accounts cracked by LOOKUP — zero new hashing.`, false);
          }
          add(`lifetime hashing is still just ${hashWork}. The investment repays across every unsalted victim on earth.`, false);
        }),
        button('A bank adds per-user SALT', async () => {
          if (!table) { add('build the table first', false); return; }
          const salt = toHex(randomBytes(4));
          const row = await sha256Hex(salt + 'dragon123');
          add(`salted row ${snip(row)} → table lookup: ${table.get(row) ? '?!' : 'MISS. The warehouse is worthless here — the robot must re-hash the dictionary for THIS salt, and again for every user.'}`, true);
        }),
        log,
        note('Real rainbow tables compress the warehouse with hash chains — cleverer storage, same business model. Salt bankrupts it either way.'),
      );
      return wrap;
    },
  }),

  30: makeExperience({
    num: 30,
    title: 'Salting',
    objective: 'A unique public ingredient per record: twins stop matching, and precomputation stops paying.',
    realWorld: 'Every serious password store salts; the salt sits in plain sight next to the hash.',
    buildScene({ root }) {
      const board = assets.textBoard(5.4);
      board.position.set(0, 1.7, -2);
      board.userData.update(['LEDGER', 'unsalted']);
      root.add(board);
      return { mainProp: board, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        note('ANNA and BEN both chose "dragon123" (fictional). Watch the ledger:'),
        button('Store UNSALTED', async () => {
          const h = await sha256Hex('dragon123');
          board.userData.update(['LEDGER (unsalted)', `ANNA ${h.slice(0, 10)}…`, `BEN  ${h.slice(0, 10)}…`, { text: 'identical rows!', color: '#ff6b6b' }]);
          add(`both rows: ${snip(h)} — the ledger itself announces "same password", and one precomputed table matches both.`, false);
        }),
        button('Store WITH unique salts', async () => {
          const s1 = toHex(randomBytes(4));
          const s2 = toHex(randomBytes(4));
          const h1 = await sha256Hex(s1 + 'dragon123');
          const h2 = await sha256Hex(s2 + 'dragon123');
          board.userData.update(['LEDGER (salted)', `ANNA ${s1} ${h1.slice(0, 8)}…`, `BEN  ${s2} ${h2.slice(0, 8)}…`, { text: 'no patterns', color: '#58d68d' }]);
          add(`ANNA: ${snip(h1)}  BEN: ${snip(h2)} — same password, unrelated rows. Each account now demands its OWN guessing run.`, true);
        }),
        button('But is the salt secret?', () => {
          add('no — it sits right in the stolen ledger. Salt defeats PRECOMPUTATION and equality leaks, not guessing. Weak passwords still need #32.', true);
        }),
        log,
      );
      return wrap;
    },
  }),

  32: makeExperience({
    num: 32,
    title: 'Key stretching',
    objective: 'Deliberately slow hashing: a cost you pay once per login, the attacker pays once per GUESS.',
    realWorld: 'PBKDF2/scrypt/Argon2 iteration counts are tuned so billions of guesses stop being free.',
    buildScene({ root }) {
      const machine = assets.hashMachine();
      machine.position.set(-3, 0, 0);
      const robot = assets.robot(0xd9534f);
      robot.position.set(3, 0, 0.5);
      const board = assets.textBoard(4.6);
      board.position.set(3.5, 1.6, -3);
      board.userData.update(['WORK FACTOR', 'pick iterations']);
      root.add(machine, robot, board);
      return { mainProp: machine, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const iters = select([[1000, '1,000 iterations'], [10000, '10,000'], [100000, '100,000'], [300000, '300,000']], 100000);
      const result = el('div');
      wrap.append(
        labeled('PBKDF2 iterations', iters),
        button('Measure one guess on THIS device', async (b) => {
          b.disabled = true;
          const n = Number(iters.value);
          const salt = randomBytes(8);
          const t0 = performance.now();
          await pbkdf2Hex('dragon123', salt, n);
          const ms = performance.now() - t0;
          b.disabled = false;
          const dictHours = (1_000_000 * ms) / 1000 / 3600;
          board.userData.update(['WORK FACTOR', `${n.toLocaleString('en-US')} rounds`, { text: `${ms.toFixed(0)} ms/guess`, color: '#ffc83d' }]);
          result.replaceChildren(
            mono(`measured: ${ms.toFixed(1)} ms per guess at ${n.toLocaleString('en-US')} rounds`),
            note(`you pay this once per login — unnoticeable. A robot pays it ${formatBig(1e6)} times per million-word dictionary: ≈ ${dictHours.toFixed(1)} hours on this device (model). Crank iterations and watch the attacker's bill grow linearly.`),
          );
        }),
        result,
        note('REAL PBKDF2-HMAC-SHA256 via Web Crypto. Memory-hard designs (Argon2id) additionally tax the attacker\'s RAM — not implemented here.'),
      );
      return wrap;
    },
  }),

  48: makeExperience({
    num: 48,
    title: 'Digital signatures',
    objective: 'One private key signs; EVERYONE can verify. Unlike a MAC, the proof convinces third parties too.',
    realWorld: 'Software updates, contracts, certificates, blockchain transactions — all signature-verified.',
    buildScene({ root }) {
      const { a } = twoHouses(root, 'Alice (signer)', 'The whole town');
      const letter = assets.letter();
      letter.scale.setScalar(2.4);
      letter.position.set(0, 0.6, 1.5);
      const seal = assets.padlock(0xd9534f);
      seal.scale.setScalar(1.4);
      seal.position.set(1.2, 0, 1.5);
      root.add(letter, seal);
      return { mainProp: a };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let alice = null;
      let morgan = null;
      let sig = null;
      const TEXT = 'I, ALICE, OWE BEN 10 GOLD';
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Alice signs the promise', async () => {
          alice ??= await generateEcdsaKeyPair();
          sig = await ecdsaSign(alice.privateKey, TEXT);
          add(`"${TEXT}" sealed: ${snip(toHex(sig))}`, true);
        }),
        button('Ben verifies — and so does the judge', async () => {
          if (!sig) { add('sign first', false); return; }
          const ok = await ecdsaVerify(alice.publicKey, sig, TEXT);
          add(`anyone with Alice's PUBLIC key verifies: ${ok ? "valid ✓ — Ben can prove the debt to a judge, because only Alice's private key could have made this seal" : '✗'}`, ok);
        }),
        button('Morgan edits it to "…OWE MORGAN 999 GOLD"', async () => {
          if (!sig) { add('sign first', false); return; }
          const ok = await ecdsaVerify(alice.publicKey, sig, 'I, ALICE, OWE MORGAN 999 GOLD');
          add(`verification: ${ok ? '?!' : 'FAILS ✗ — the seal covers every letter'}`, false);
        }),
        button('Morgan forges a seal with HER key', async () => {
          morgan ??= await generateEcdsaKeyPair();
          const fake = await ecdsaSign(morgan.privateKey, TEXT);
          const ok = await ecdsaVerify(alice?.publicKey ?? (alice = await generateEcdsaKeyPair()).publicKey, fake, TEXT);
          add(`checked against ALICE's public key: ${ok ? '?!' : 'FAILS ✗ — wrong private key, wrong seal'}`, false);
        }),
        log,
        note('REAL ECDSA P-256. Signatures give integrity + origin + third-party proof. What they do NOT give: freshness (#54) or certainty about WHOSE public key this is (#50).'),
      );
      return wrap;
    },
  }),

  50: makeExperience({
    num: 50,
    title: 'Certificates',
    objective: 'A certificate is a signed sentence: "this NAME owns this LOCK." Nothing more — and that is exactly enough.',
    realWorld: 'X.509 certificates behind every HTTPS padlock say this with more fields.',
    buildScene({ root }) {
      const shop = assets.workshop();
      shop.position.set(-4, 0, 0);
      const lock = assets.padlock();
      lock.scale.setScalar(2.2);
      lock.position.set(3, 0, 0.8);
      const scroll = assets.letter();
      scroll.scale.setScalar(2);
      scroll.position.set(5, 0.6, 0.8);
      root.add(shop, lock, scroll);
      return { mainProp: shop };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let C = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const ensure = async () => {
        if (C) return;
        const authority = await generateEcdsaKeyPair();
        const bob = await generateRsaKeyPair();
        const other = await generateRsaKeyPair();
        const fp = await publicKeyFingerprint(bob.publicKey);
        const text = `CERT|subject=BOB|lock=${fp}|issuer=SEAL-OFFICE`;
        C = { authority, bob, other, fp, text, sig: await ecdsaSign(authority.privateKey, text) };
      };
      wrap.append(
        button('Read the certificate', async () => {
          await ensure();
          add(`${C.text}`, true);
          add(`+ issuer signature ${snip(toHex(C.sig))} — three parts: a name, a lock fingerprint, and a seal binding them.`, true);
        }),
        button('Verify it (real ECDSA)', async () => {
          await ensure();
          const ok = await ecdsaVerify(C.authority.publicKey, C.sig, C.text);
          add(`issuer's signature over the binding: ${ok ? 'valid ✓ — the Seal Office vouches that lock ${fp} is Bob\'s'.replace('${fp}', C.fp) : '✗'}`, ok);
        }),
        button('Present the certificate with a DIFFERENT lock', async () => {
          await ensure();
          const otherFp = await publicKeyFingerprint(C.other.publicKey);
          add(`lock in hand: ${otherFp}; certificate names ${C.fp} → MISMATCH ✗. A certificate pins ONE lock — it cannot be re-used to launder another.`, false);
        }),
        log,
        note('A certificate hides nothing and encrypts nothing. It answers exactly one question: is this really THEIR key? Who signs it — and why you trust them — is #51.'),
      );
      return wrap;
    },
  }),

  51: makeExperience({
    num: 51,
    title: 'Certificate authorities',
    objective: 'All certificate trust flows from anchors installed BEFORE any conversation — and a corrupted authority poisons everything it signed.',
    realWorld: 'Your browser ships ~150 root CAs; CA failures (DigiNotar) are internet-wide incidents.',
    buildScene({ root }) {
      const trusted = assets.workshop();
      trusted.position.set(-6, 0, 0);
      const tl = assets.makeLabel('SEAL OFFICE (in your anchors)');
      tl.position.set(-6, 3.4, 0);
      const newcomer = assets.workshop();
      newcomer.position.set(6, 0, 0);
      const nl = assets.makeLabel('FRESHCO™ (never heard of it)');
      nl.position.set(6, 3.4, 0);
      root.add(trusted, tl, newcomer, nl);
      return { mainProp: trusted };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let world = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const ensure = async () => {
        if (world) return;
        const sealOffice = await generateEcdsaKeyPair();
        const freshco = await generateEcdsaKeyPair();
        const site = await generateRsaKeyPair();
        const fp = await publicKeyFingerprint(site.publicKey);
        world = {
          anchors: [sealOffice.publicKey],
          sealOffice, freshco, fp,
          goodCert: { text: `CERT|SHOP|${fp}`, sig: await ecdsaSign(sealOffice.privateKey, `CERT|SHOP|${fp}`) },
          newCert: { text: `CERT|SHOP|${fp}`, sig: await ecdsaSign(freshco.privateKey, `CERT|SHOP|${fp}`) },
        };
      };
      const checkAgainstAnchors = async (cert) => {
        for (const anchor of world.anchors) {
          if (await ecdsaVerify(anchor, cert.sig, cert.text)) return true;
        }
        return false;
      };
      wrap.append(
        button('Verify a SEAL OFFICE certificate', async () => {
          await ensure();
          add(`signature checks against your pre-installed anchors: ${await checkAgainstAnchors(world.goodCert) ? 'TRUSTED ✓' : '✗'}`, true);
        }),
        button("Verify FRESHCO's certificate (same site, new 'authority')", async () => {
          await ensure();
          const ok = await checkAgainstAnchors(world.newCert);
          add(`mathematically perfect signature — but by WHOM? FRESHCO is not in your anchors → ${ok ? '?!' : 'UNTRUSTED ✗. Anyone can found an authority; the question is who vouched for the voucher.'}`, false);
        }),
        button('Disaster: SEAL OFFICE itself turns rogue', async () => {
          await ensure();
          const evilSite = await generateRsaKeyPair();
          const evilFp = await publicKeyFingerprint(evilSite.publicKey);
          const evilCert = { text: `CERT|SHOP|${evilFp}`, sig: await ecdsaSign(world.sealOffice.privateKey, `CERT|SHOP|${evilFp}`) };
          add(`a FAKE shop cert signed by the real authority: ${await checkAgainstAnchors(evilCert) ? 'TRUSTED ✓ — and wrong' : '✗'}. The CA is the single point of trust: when it falls, everything it ever signed is suspect. (Real-world answer: revoke it, remove the anchor, audit logs.)`, false);
        }),
        log,
        note('Trust anchors arrive with your device, not with the conversation — the one rule Rook could never beat in M07.'),
      );
      return wrap;
    },
  }),

  53: makeExperience({
    num: 53,
    title: 'MITM',
    objective: 'Morgan sits in the middle, swaps BOTH keys, and relays everything — both ends see flawless encryption while she reads it all.',
    realWorld: 'The attack TLS certificates exist to stop; fingerprint comparison is the out-of-band fix.',
    buildScene({ root }) {
      const { a, b } = twoHouses(root);
      const morgan = assets.spy();
      morgan.position.set(0, 0, 0.2);
      const label = assets.makeLabel('Morgan (in the middle)');
      label.position.set(0, 2.5, 0.2);
      root.add(morgan, label);
      void a;
      return { mainProp: b };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let W = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const ensure = async () => {
        if (W) return;
        const bob = await generateRsaKeyPair();
        const morgan = await generateRsaKeyPair();
        W = {
          bob, morgan,
          bobFp: await publicKeyFingerprint(bob.publicKey),
          morganFp: await publicKeyFingerprint(morgan.publicKey),
        };
      };
      wrap.append(
        button("Exchange locks through the road (Morgan relays 'helpfully')", async () => {
          await ensure();
          add(`Bob sends his lock ${W.bobFp} → Morgan swaps in HERS → Alice receives ${W.morganFp} believing it is Bob's`, false);
        }),
        button('Alice sends a locked message', async () => {
          await ensure();
          const fromAlice = await rsaEncrypt(W.morgan.publicKey, 'THE SHIPMENT ARRIVES TUESDAY');
          const read = await rsaDecrypt(W.morgan.privateKey, fromAlice);
          const relayed = await rsaEncrypt(W.bob.publicKey, read);
          const bobGets = await rsaDecrypt(W.bob.privateKey, relayed);
          add(`Alice → [locked] → Morgan OPENS it ("${read}"), re-locks with Bob's real lock → Bob reads "${bobGets}"`, false);
          add('both ends: perfect encryption, correct message, zero suspicion. The middle: a complete transcript.', false);
        }),
        button('Defense: compare fingerprints over the phone', async () => {
          await ensure();
          add(`Alice reads out the lock she used: ${W.morganFp}. Bob: "mine is ${W.bobFp}." MISMATCH → the middle is exposed.`, true);
          add('out-of-band comparison, certificates (#50), or safety numbers in messengers — all the same move: verify the KEY, not the vibes.', true);
        }),
        log,
        note('REAL RSA at every step — the attack never breaks the math. It substitutes WHOSE math you are doing.'),
      );
      return wrap;
    },
  }),

  54: makeExperience({
    num: 54,
    title: 'Replay',
    objective: 'A perfectly genuine, perfectly signed order — delivered twice — pays twice. Signatures prove origin, never freshness.',
    realWorld: 'Nonces, sequence numbers and timestamps guard every serious protocol against replays.',
    buildScene({ root }) {
      const bank = assets.house(0xe0923c, 'Treasury');
      bank.position.set(6, 0, -2);
      const morgan = assets.spy();
      morgan.position.set(-2, 0, 1.5);
      const board = assets.textBoard(4.2);
      board.position.set(-5, 1.5, -2);
      board.userData.update(['TREASURY', '500 gold']);
      root.add(bank, morgan, board);
      return { mainProp: bank, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let you = null;
      let order = null;
      let balance = 500;
      let seqGuard = false;
      let paidSeqs = new Set();
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const boardUpdate = () => board.userData.update(['TREASURY', { text: `${balance} gold`, color: balance < 300 ? '#ff6b6b' : '#ffc83d' }, seqGuard ? 'sequence check ON' : '']);
      const deliver = async (label) => {
        const ok = await ecdsaVerify(you.publicKey, order.sig, order.text);
        if (!ok) { add('bad signature', false); return; }
        if (seqGuard && paidSeqs.has(order.seq)) {
          add(`${label}: signature valid ✓ but order #${order.seq} is ALREADY PAID → refused. Balance holds at ${balance}.`, true);
          return;
        }
        paidSeqs.add(order.seq);
        balance -= 50;
        boardUpdate();
        add(`${label}: signature valid ✓ → paid 50. Balance: ${balance}.`, label.startsWith('You'));
      };
      wrap.append(
        button('You sign & send: "ORDER #1: PAY MORGAN 50"', async () => {
          you ??= await generateEcdsaKeyPair();
          order = { seq: 1, text: 'ORDER #1: PAY MORGAN 50' };
          order.sig = await ecdsaSign(you.privateKey, order.text);
          await deliver('You');
        }),
        button('Morgan replays the recorded order', async () => {
          if (!order) { add('send an order first', false); return; }
          await deliver('Replay');
        }),
        button('Treasury enables sequence tracking', () => {
          seqGuard = true;
          paidSeqs = new Set([1]);
          boardUpdate();
          add('the treasury now remembers which order numbers were paid. Replay away.', true);
        }),
        log,
        note('REAL ECDSA — and the replayed order verifies every single time, because it IS genuine. Freshness must be designed in; it never comes free with a signature.'),
      );
      return wrap;
    },
  }),
};

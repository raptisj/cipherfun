// Concept experiences: cipher mechanics, keys and integrity (10, 15–20, 24, 49, 52, 55–57, 64, 65).

import * as assets from '../world/assets.js';
import { makeExperience, el, panelEl, labeled, button, mono, note, select, needsSubtle } from './framework.js';
import { caesar } from '../crypto/toy.js';
import {
  generateAesKey, aesEncrypt, aesDecrypt, exportAesKeyHex, importAesKeyHex,
  generateRsaKeyPair, rsaEncrypt, rsaDecrypt,
  generateEcdsaKeyPair, ecdsaSign, ecdsaVerify, publicKeyFingerprint,
  generateHmacKey, hmacSign, hmacVerify, tryExportPrivateKey,
  sha256Hex, toHex, randomBytes,
} from '../crypto/webcrypto.js';

const modPow = (base, exp, mod) => {
  let r = 1n;
  let b = BigInt(base) % BigInt(mod);
  let e = BigInt(exp);
  const m = BigInt(mod);
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return Number(r);
};

function twoHousesAndSpy(root, left = 'Sender', right = 'Receiver') {
  root.add(assets.road(14));
  const a = assets.house(0x4f83cc, left);
  a.position.set(-8, 0, -2.5);
  const b = assets.house(0xe0923c, right);
  b.position.set(8, 0, -2.5);
  const spy = assets.spy();
  spy.position.set(0.5, 0, 3);
  root.add(a, b, spy);
  return { a, b, spy };
}

export const EXPERIENCES = {
  10: makeExperience({
    num: 10,
    title: 'Security through obscurity',
    objective: 'A cipher whose only secret is its DESIGN dies the moment the design leaks — a keyed cipher survives publication.',
    realWorld: "Kerckhoffs' principle: AES's design is public; only keys are secret.",
    buildScene({ root }) {
      const machine = assets.hashMachine();
      machine.position.set(-2, 0, 0);
      const label = assets.makeLabel('"Secret design" cipher');
      label.position.set(-2, 4, 0);
      const spy = assets.spy();
      spy.position.set(3.5, 0, 1.5);
      root.add(machine, label, spy);
      return { mainProp: machine };
    },
    buildPanel() {
      const wrap = panelEl();
      // The hidden design: reverse the alphabet, then shift by 3.
      const secretEncode = (t) => caesar([...t.toUpperCase()].map((c) => (/[A-Z]/.test(c) ? String.fromCharCode(155 - c.charCodeAt(0)) : c)).join(''), 3);
      const input = el('input');
      input.type = 'text';
      input.value = 'ATTACK AT DAWN';
      input.maxLength = 30;
      const out = mono();
      const verdict = note();
      let leaked = false;
      const refresh = () => { out.textContent = `ciphertext: ${secretEncode(input.value)}`; };
      input.addEventListener('input', refresh);
      wrap.append(
        labeled('Message', input), out,
        button('Spy: LEAK the machine blueprint', (b) => {
          leaked = true;
          b.after(note('Blueprint: reverse the alphabet, then shift every letter by 3. No key anywhere — the recipe IS the secret.'));
          b.remove();
        }),
        button('Spy: decode using the blueprint', () => {
          verdict.textContent = leaked
            ? `→ "${input.value.toUpperCase()}" — decoded instantly. Once the design leaks, every message ever sent is open.`
            : 'The spy has not seen the blueprint yet — leak it first.';
        }),
        verdict,
        note('TOY ALGORITHM. Contrast: a KEYED cipher (like the Caesar wheel, or real AES) can publish its full design — secrecy lives only in the key, which can be changed.'),
      );
      refresh();
      return wrap;
    },
  }),

  15: makeExperience({
    num: 15,
    title: 'Diffie–Hellman',
    objective: 'Two people mix public numbers with private ones and arrive at the SAME shared secret — while the spy, seeing all traffic, cannot.',
    realWorld: 'How HTTPS connections agree on session keys with servers they have never met (analogy with toy numbers; real sizes are enormous).',
    buildScene({ root }) {
      const { spy } = twoHousesAndSpy(root, 'Alice', 'Bob');
      const wheelA = assets.cipherWheel();
      wheelA.scale.setScalar(0.7);
      wheelA.position.set(-5, 0, 1.8);
      const wheelB = assets.cipherWheel();
      wheelB.scale.setScalar(0.7);
      wheelB.position.set(5, 0, 1.8);
      root.add(wheelA, wheelB);
      return { mainProp: spy };
    },
    buildPanel() {
      const wrap = panelEl();
      const g = 5;
      const p = 97;
      let a;
      let b;
      const pub = mono();
      const secretLine = mono();
      const sharedLine = mono();
      const spyLine = note();
      const roll = () => {
        a = 2 + Math.floor(Math.random() * 40);
        b = 2 + Math.floor(Math.random() * 40);
        const A = modPow(g, a, p);
        const B = modPow(g, b, p);
        pub.textContent = `public: g=${g}, p=${p}, Alice sends ${A}, Bob sends ${B}`;
        secretLine.textContent = `private: Alice holds a=${a}, Bob holds b=${b} (never sent!)`;
        sharedLine.textContent = `shared secret: Alice computes ${B}^a mod p = ${modPow(B, a, p)}; Bob computes ${A}^b mod p = ${modPow(A, b, p)} — identical!`;
        spyLine.textContent = '';
      };
      roll();
      wrap.append(
        note(`TOY NUMBERS (g=${g}, p=${p}): small enough to watch, small enough to crack. Real systems use numbers with hundreds of digits.`),
        pub, secretLine, sharedLine,
        button('Re-roll the private numbers', roll),
        button('Spy: recover a from what she saw', () => {
          const A = modPow(g, a, p);
          let tries = 0;
          for (let k = 1; k < p; k++) {
            tries++;
            if (modPow(g, k, p) === A) break;
          }
          spyLine.textContent = `Spy found a=${a} after ${tries} tries — because p=97 is tiny. With real-sized numbers the same search outlives the universe. That gap IS the security.`;
        }),
      );
      return wrap;
    },
  }),

  16: makeExperience({
    num: 16,
    title: 'Hybrid encryption',
    objective: 'RSA only fits a short note — so lock a small SESSION KEY with RSA, then let fast AES carry the whole book.',
    realWorld: 'Virtually all real encrypted traffic (HTTPS, messengers) works exactly this way.',
    buildScene({ root }) {
      const { b } = twoHousesAndSpy(root, 'Sender', 'Receiver');
      const box = assets.lockedBox();
      box.scale.setScalar(1.8);
      box.position.set(-4, 0, 1.8);
      const key = assets.keyItem();
      key.scale.setScalar(1.6);
      key.position.set(-1.5, 0.6, 1.8);
      root.add(box, key);
      return { mainProp: b };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const BOOK = 'CHAPTER ONE. THE COURIER RODE EAST THROUGH THE RAIN. '.repeat(40);
      const out = mono();
      const out2 = mono();
      const verdict = note();
      let rsa = null;
      const ensure = async () => { rsa ??= await generateRsaKeyPair(); };
      wrap.append(
        note(`The payload: a ${BOOK.length}-character book. REAL CRYPTOGRAPHY throughout.`),
        button('Try RSA on the whole book', async () => {
          await ensure();
          try {
            await rsaEncrypt(rsa.publicKey, BOOK);
            out.textContent = 'unexpectedly fit?!';
          } catch {
            out.textContent = `RSA-OAEP refused: a 2048-bit RSA box fits only ~190 bytes. The book is ${BOOK.length}.`;
          }
        }),
        out,
        button('Hybrid: RSA locks a session key, AES locks the book', async () => {
          await ensure();
          const t0 = performance.now();
          const session = await generateAesKey(true);
          const { iv, ciphertext } = await aesEncrypt(session, BOOK);
          const lockedKey = await rsaEncrypt(rsa.publicKey, await exportAesKeyHex(session));
          const keyHex = await rsaDecrypt(rsa.privateKey, lockedKey);
          const restored = await importAesKeyHex(keyHex);
          const back = await aesDecrypt(restored, iv, ciphertext);
          const ms = performance.now() - t0;
          out2.textContent = `shipped: RSA box ${lockedKey.length} bytes (the key) + AES ciphertext ${ciphertext.length} bytes (the book)`;
          verdict.textContent = back === BOOK
            ? `Receiver unlocked the session key with RSA, then the whole book with AES — intact, in ${ms.toFixed(0)} ms on this device.`
            : 'Mismatch?!';
        }),
        out2, verdict,
      );
      return wrap;
    },
  }),

  17: makeExperience({
    num: 17,
    title: 'RSA intuition',
    objective: 'Multiplying two primes is instant; recovering them from the product is brutal. RSA lives in that gap.',
    realWorld: 'Real RSA uses 617-digit products — multiplication stays instant, factoring outlives computers (model).',
    buildScene({ root }) {
      const vault = assets.vault();
      vault.scale.setScalar(0.8);
      vault.position.set(4, 0, 0);
      for (let i = 0; i < 2; i++) {
        const r = assets.robot(0xd9534f);
        r.position.set(-4 + i * 1.4, 0, 1);
        r.rotation.y = Math.PI / 2;
        root.add(r);
      }
      root.add(vault);
      return { mainProp: vault };
    },
    buildPanel() {
      const wrap = panelEl();
      const primes = [1009, 2003, 3001, 4001, 5003, 7001, 9001, 10007, 15013, 20011, 30011, 40009, 50021, 70001, 99991];
      let p = 0;
      let q = 0;
      const fwd = mono();
      const back = mono();
      const pick = () => {
        p = primes[Math.floor(Math.random() * primes.length)];
        do { q = primes[Math.floor(Math.random() * primes.length)]; } while (q === p);
        fwd.textContent = `forward: ${p} × ${q} = ${p * q} (instant)`;
        back.textContent = '';
      };
      pick();
      wrap.append(
        fwd,
        button('New primes', pick),
        button('Robot: factor the product by trial division', () => {
          const n = p * q;
          let tries = 0;
          let found = 0;
          for (let d = 2; d * d <= n; d++) {
            tries++;
            if (n % d === 0) { found = d; break; }
          }
          back.textContent = `backward: robot tried ${tries.toLocaleString('en-US')} divisors to find ${found} × ${n / found}. Double the digits and the work explodes; at 617 digits it never ends (model).`;
        }),
        back,
        note('TOY SIZES so you can watch. The one-way gap — easy forward, hard backward — is the heart of RSA.'),
      );
      return wrap;
    },
  }),

  18: makeExperience({
    num: 18,
    title: 'Elliptic curves',
    objective: 'Hop around a loop k times: computing the landing spot is ~20 doublings, but recovering k from the landing spot means trying them all.',
    realWorld: 'Elliptic-curve keys get RSA-level security from far smaller numbers (P-256 signs your HTTPS traffic).',
    buildScene({ root }) {
      const wheel = assets.cipherWheel();
      wheel.scale.setScalar(1.4);
      wheel.position.set(0, 0, 0);
      const label = assets.makeLabel('The loop');
      label.position.set(0, 2.6, 0);
      const robot = assets.robot(0xd9534f);
      robot.position.set(4, 0, 1);
      root.add(wheel, label, robot);
      return { mainProp: wheel, wheel };
    },
    buildPanel(api, { wheel }) {
      const wrap = panelEl();
      const p = 60013;
      const g = 5;
      const k = el('input');
      k.type = 'range';
      k.min = '2';
      k.max = '50000';
      k.value = '31337';
      const fwd = mono();
      const back = mono();
      const refresh = () => {
        const kk = Number(k.value);
        let steps = 0;
        let e = kk;
        while (e > 0) { steps++; e >>= 1; }
        fwd.textContent = `secret k=${kk} → landing spot ${modPow(g, kk, p)} computed in ~${steps * 2} operations (square-and-multiply)`;
        wheel.userData.innerDisc.rotation.y = (kk / 50000) * Math.PI * 2;
        back.textContent = '';
      };
      k.addEventListener('input', refresh);
      refresh();
      wrap.append(
        labeled('Secret hop count k', k), fwd,
        button('Robot: recover k from the landing spot', () => {
          const target = modPow(g, Number(k.value), p);
          let tries = 0;
          for (let i = 1; i <= 50000; i++) {
            tries++;
            if (modPow(g, i, p) === target) break;
          }
          back.textContent = `robot needed ${tries.toLocaleString('en-US')} tries — thousands of times the forward cost. Real curves make "try them all" ≈ 2^128 operations (model).`;
        }),
        back,
        note('TOY LOOP (clock arithmetic stands in for curve points). Forward: logarithmic. Backward: exhaustive. That asymmetry is the whole trick.'),
      );
      return wrap;
    },
  }),

  20: makeExperience({
    num: 20,
    title: 'Authenticated encryption',
    objective: 'AES-GCM does not just scramble — it REFUSES to decrypt anything that was tampered with, instead of quietly returning garbage.',
    realWorld: 'The default mode of modern encryption (TLS, disk encryption, messengers).',
    buildScene({ root }) {
      root.add(assets.conveyor(12));
      const gremlin = assets.gremlin();
      gremlin.position.set(0.5, 0, 2.5);
      const box = assets.lockedBox();
      box.scale.setScalar(1.6);
      box.position.set(-3, 0.6, 0);
      root.add(gremlin, box);
      return { mainProp: box };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const input = el('input');
      input.type = 'text';
      input.value = 'SEND 10 GOLD TO ROBIN';
      input.maxLength = 40;
      const out = mono();
      const verdict = note();
      let key = null;
      let parcel = null;
      wrap.append(
        labeled('Message', input),
        button('Encrypt (real AES-GCM)', async () => {
          key ??= await generateAesKey();
          parcel = await aesEncrypt(key, input.value);
          out.textContent = `ciphertext: ${toHex(parcel.ciphertext).slice(0, 40)}…`;
          verdict.textContent = '';
        }),
        out,
        button('Deliver intact', async () => {
          if (!parcel) { verdict.textContent = 'Encrypt first!'; return; }
          verdict.textContent = `decrypted: "${await aesDecrypt(key, parcel.iv, parcel.ciphertext)}" — integrity check passed.`;
        }),
        button('Gremlin flips ONE byte in transit', async () => {
          if (!parcel) { verdict.textContent = 'Encrypt first!'; return; }
          const tampered = new Uint8Array(parcel.ciphertext);
          tampered[3] ^= 1;
          try {
            await aesDecrypt(key, parcel.iv, tampered);
            verdict.textContent = 'unexpectedly decrypted?!';
          } catch {
            verdict.textContent = 'DECRYPTION REFUSED — AES-GCM detected the edit. No silent garbage, no half-trusted message: the whole box is rejected.';
          }
        }),
        verdict,
      );
      return wrap;
    },
  }),

  24: makeExperience({
    num: 24,
    title: 'Preimage resistance',
    objective: 'Given only a fingerprint, the ONLY way back to the input is guessing inputs — which works exactly when inputs are guessable.',
    realWorld: 'Why leaked hash databases still fall to dictionaries, and random secrets do not.',
    buildScene({ root }) {
      const machine = assets.hashMachine();
      machine.position.set(-3, 0, 0);
      for (let i = 0; i < 2; i++) {
        const r = assets.robot(0xd9534f);
        r.position.set(2 + i * 1.4, 0, 1);
        root.add(r);
      }
      root.add(machine);
      return { mainProp: machine };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const WORDS = ['DRAGON', 'SUNSHINE', 'MONKEY', 'PRINCESS', 'FOOTBALL', 'QWERTY', 'LETMEIN', 'SHADOW', 'TIGER', 'BANANA'];
      const mode = select([['common', 'a common word'], ['random', 'a random 10-char string']], 'common');
      const target = mono();
      const result = note();
      let secret = null;
      const commit = async () => {
        secret = mode.value === 'common'
          ? WORDS[Math.floor(Math.random() * WORDS.length)]
          : toHex(randomBytes(5)).toUpperCase();
        target.textContent = `target fingerprint: ${(await sha256Hex(secret)).slice(0, 28)}…`;
        result.textContent = '';
      };
      mode.addEventListener('change', commit);
      commit();
      wrap.append(
        labeled('The secret is', mode), target,
        button('Robot: guess inputs from a dictionary (real SHA-256)', async () => {
          const targetHex = await sha256Hex(secret);
          let tries = 0;
          let found = null;
          for (const w of WORDS) {
            tries++;
            if ((await sha256Hex(w)) === targetHex) { found = w; break; }
          }
          result.textContent = found
            ? `found "${found}" in ${tries} guesses — the hash was one-way, but the INPUT was guessable.`
            : `${tries} guesses, nothing. A random 10-char secret lives in a space of ${(16 ** 10).toExponential(1)} — no dictionary reaches it.`;
        }),
        button('New secret', commit),
        result,
        note('Hashes cannot be run backwards. They can only be run FORWARDS over guesses — so the input space is the real defense.'),
      );
      return wrap;
    },
  }),

  49: makeExperience({
    num: 49,
    title: 'MAC',
    objective: 'A shared-secret seal: both sides can make and check tags; outsiders can do neither — but a MAC cannot prove WHICH side made it.',
    realWorld: 'HMAC protects API requests, cookies and TLS records (real HMAC-SHA256 here).',
    buildScene({ root }) {
      const { spy } = twoHousesAndSpy(root, 'Alice', 'Bob');
      return { mainProp: spy };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const input = el('input');
      input.type = 'text';
      input.value = 'PAY 100 GOLD';
      input.maxLength = 30;
      const out = mono();
      const verdict = note();
      let key = null;
      let tag = null;
      let sealedText = null;
      wrap.append(
        labeled('Order', input),
        button('Alice: seal with the shared secret (HMAC)', async () => {
          key ??= await generateHmacKey();
          sealedText = input.value;
          tag = await hmacSign(key, sealedText);
          out.textContent = `tag: ${toHex(tag).slice(0, 32)}…`;
          verdict.textContent = '';
        }),
        out,
        button('Bob: verify the seal', async () => {
          if (!tag) { verdict.textContent = 'Seal first!'; return; }
          verdict.textContent = (await hmacVerify(key, tag, input.value))
            ? 'VALID — made by someone holding the shared secret, and unmodified.'
            : 'INVALID — the order was edited after sealing (or the tag is forged).';
        }),
        button('Spy: forge a tag without the secret', async () => {
          if (!key) key = await generateHmacKey();
          verdict.textContent = (await hmacVerify(key, randomBytes(32), input.value))
            ? '?!'
            : 'FORGERY REJECTED — without the shared secret, tags are unguessable.';
        }),
        verdict,
        note('Limit: Alice AND Bob can both make valid tags, so Bob cannot prove to a judge that Alice wrote it. For third-party proof you need a SIGNATURE (one private key — see lesson 48).'),
      );
      return wrap;
    },
  }),

  52: makeExperience({
    num: 52,
    title: 'Certificate chains',
    objective: 'Trust flows link by link: a root you already trust vouches for an intermediate, which vouches for the site. Break one link and the chain dies.',
    realWorld: 'Every HTTPS padlock is a verified chain from a built-in root to the site certificate.',
    buildScene({ root }) {
      const positions = [[-7, 'Root authority'], [0, 'Intermediate'], [7, 'SHOP.CIPHER']];
      let main = null;
      for (const [x, name] of positions) {
        const w = assets.workshop();
        w.position.set(x, 0, 0);
        const label = assets.makeLabel(name);
        label.position.set(x, 3.4, 0);
        root.add(w, label);
        main ??= w;
      }
      return { mainProp: main };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let chain = null;
      const setup = async () => {
        const rootK = await generateEcdsaKeyPair();
        const midK = await generateEcdsaKeyPair();
        const leafK = await generateRsaKeyPair();
        const midFp = await publicKeyFingerprint(midK.publicKey);
        const leafFp = await publicKeyFingerprint(leafK.publicKey);
        chain = {
          rootK, midK, midFp, leafFp,
          midCert: `CERT|INTERMEDIATE|${midFp}`,
          leafCert: `CERT|SHOP.CIPHER|${leafFp}`,
        };
        chain.midSig = await ecdsaSign(rootK.privateKey, chain.midCert);
        chain.leafSig = await ecdsaSign(midK.privateKey, chain.leafCert);
      };
      const ready = setup();
      const verify = async ({ breakMid = false, breakLeaf = false } = {}) => {
        await ready;
        log.replaceChildren();
        const add = (ok, text) => log.append(el('div', `lab-mono${ok ? ' lab-hit' : ''}`, `${ok ? '✓' : '✗'} ${text}`));
        const midCert = breakMid ? `CERT|INTERMEDIATE|${toHex(randomBytes(8))}` : chain.midCert;
        const ok1 = await ecdsaVerify(chain.rootK.publicKey, chain.midSig, midCert);
        add(ok1, 'root (trust anchor) signed the intermediate');
        if (!ok1) { log.append(note('Chain broken at link 1 — everything below is untrusted.')); return; }
        const leafCert = breakLeaf ? `CERT|SHOP.CIPHER|${toHex(randomBytes(8))}` : chain.leafCert;
        const ok2 = await ecdsaVerify(chain.midK.publicKey, chain.leafSig, leafCert);
        add(ok2, 'intermediate signed SHOP.CIPHER');
        log.append(note(ok2 ? 'Chain complete: you trusted only the ROOT, yet can now trust the shop.' : 'Chain broken at link 2 — the shop certificate does not check out.'));
      };
      wrap.append(
        button('Verify the full chain (real ECDSA ×2)', () => verify()),
        button('Impostor replaces the INTERMEDIATE', () => verify({ breakMid: true })),
        button('Impostor replaces the SHOP certificate', () => verify({ breakLeaf: true })),
        log,
      );
      return wrap;
    },
  }),

  55: makeExperience({
    num: 55,
    title: 'Forward secrecy',
    objective: 'If every session uses a throwaway key that is deleted afterwards, stealing the long-term key later unlocks NOTHING from the past.',
    realWorld: 'Modern TLS and Signal: recorded traffic stays safe even after a future key theft.',
    buildScene({ root }) {
      const { spy } = twoHousesAndSpy(root, 'Alice', 'Bob');
      const recorder = assets.lockedBox();
      recorder.scale.setScalar(1.2);
      recorder.position.set(1.8, 0, 3.1);
      root.add(recorder);
      return { mainProp: spy };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const mode = select([['fs', 'fresh throwaway key per chat (forward secrecy)'], ['lt', 'the long-term key encrypts everything']], 'fs');
      const log = el('div');
      const verdict = note();
      let recordings = [];
      let longTerm = null;
      wrap.append(
        labeled('Encryption setup', mode),
        button('Hold three chats (spy records all ciphertext)', async () => {
          longTerm ??= await generateAesKey();
          recordings = [];
          log.replaceChildren();
          for (let i = 1; i <= 3; i++) {
            const text = `CHAT ${i}: the password is TULIP-${i}${i}`;
            const key = mode.value === 'fs' ? await generateAesKey() : longTerm;
            const parcel = await aesEncrypt(key, text);
            // Forward secrecy: the session key is deleted after the chat.
            recordings.push({ ...parcel, key: mode.value === 'fs' ? null : longTerm });
            log.append(mono(`recorded: ${toHex(parcel.ciphertext).slice(0, 30)}…`));
          }
          verdict.textContent = 'Three chats done. Session keys ' + (mode.value === 'fs' ? 'DELETED.' : 'were all the same long-term key.');
        }),
        log,
        button('A year later: the LONG-TERM key is stolen!', async () => {
          if (!recordings.length) { verdict.textContent = 'Record some chats first.'; return; }
          const readable = [];
          for (const r of recordings) {
            if (r.key) readable.push(await aesDecrypt(r.key, r.iv, r.ciphertext));
          }
          verdict.textContent = readable.length
            ? `Spy decrypts her recordings: ${readable.map((t) => `"${t}"`).join(' · ')} — the past fell with the key.`
            : 'Spy holds the long-term key and three recordings — and reads NOTHING. The throwaway keys no longer exist anywhere. (Future chats still need care: theft enables new impersonation.)';
        }),
        verdict,
      );
      return wrap;
    },
  }),

  56: makeExperience({
    num: 56,
    title: 'End-to-end encryption',
    objective: 'If only the two endpoints hold keys, the relay in the middle delivers boxes it can never open — even when hacked.',
    realWorld: 'Signal/WhatsApp message content: the server routes ciphertext it cannot read.',
    buildScene({ root }) {
      twoHousesAndSpy(root, 'Alice', 'Bob');
      const server = assets.castle(0x7b5b8f, 'Relay server');
      server.scale.setScalar(0.65);
      server.position.set(0, 0, -5);
      root.add(server);
      return { mainProp: server };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const mode = select([['e2ee', 'end-to-end: only Alice & Bob hold keys'], ['server', 'server-side: the relay holds the key']], 'e2ee');
      const log = el('div');
      const verdict = note();
      let stored = [];
      wrap.append(
        labeled('Who holds the keys?', mode),
        button('Send two messages through the relay', async () => {
          const endpointKey = await generateAesKey();
          const serverKey = await generateAesKey();
          stored = [];
          log.replaceChildren();
          for (const text of ['MEET AT NOON', 'BRING THE MAP']) {
            const key = mode.value === 'e2ee' ? endpointKey : serverKey;
            const parcel = await aesEncrypt(key, text);
            stored.push({ ...parcel, serverCanRead: mode.value === 'server' ? serverKey : null });
            log.append(mono(`relay stored: ${toHex(parcel.ciphertext).slice(0, 30)}…`));
          }
          verdict.textContent = 'Delivered both ways — the relay works fine in either mode. The difference only shows when the relay is breached…';
        }),
        log,
        button('Hack the relay server', async () => {
          if (!stored.length) { verdict.textContent = 'Send messages first.'; return; }
          const readable = [];
          for (const s of stored) {
            if (s.serverCanRead) readable.push(await aesDecrypt(s.serverCanRead, s.iv, s.ciphertext));
          }
          verdict.textContent = readable.length
            ? `Breach reads everything: ${readable.map((t) => `"${t}"`).join(' · ')} — the relay held the key, so its attacker does too.`
            : 'Breach finds only ciphertext — the relay never had a key to steal. (Metadata — who, when, how big — still leaks; see concept #57.)';
        }),
        verdict,
      );
      return wrap;
    },
  }),

  57: makeExperience({
    num: 57,
    title: 'Metadata privacy',
    objective: 'Even perfect encryption leaves a trail: WHO talked to WHOM, WHEN, and HOW MUCH. Patterns tell stories.',
    realWorld: 'Traffic analysis; why mixnets, padding and Tor exist.',
    buildScene({ root }) {
      root.add(assets.road(14));
      const positions = [[-8, 'Alice'], [0, 'Dr. Vega'], [8, 'Bank']];
      for (const [x, name] of positions) {
        const h = assets.house(0x4f83cc, name);
        h.scale.setScalar(0.8);
        h.position.set(x, 0, -2.5);
        root.add(h);
      }
      const spy = assets.spy();
      spy.position.set(0, 0, 3);
      const board = assets.textBoard(5);
      board.position.set(5, 1.6, 3.4);
      board.userData.update(["SPY'S LOGBOOK", 'empty']);
      root.add(spy, board);
      return { mainProp: spy, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      const log = el('div');
      let n = 0;
      const sendBtn = (from, to, size) => button(`${from} → ${to}`, () => {
        n++;
        const t = api.engine.clock.time.toFixed(0);
        log.append(mono(`${t}s  ${from} → ${to}  ${size} bytes  content: ████████ (encrypted)`));
        board.userData.update(["SPY'S LOGBOOK", `${n} entries`, { text: 'no content — all patterns', color: '#ffc83d' }]);
      });
      wrap.append(
        note('Every message below is end-to-end encrypted. The spy reads NONE of them. Now send a few and look at her logbook anyway:'),
        sendBtn('Alice', 'Dr. Vega', 2400),
        sendBtn('Dr. Vega', 'Alice', 18900),
        sendBtn('Alice', 'Bank', 900),
        log,
        note('Three entries, zero plaintext — yet the story is obvious: Alice consulted a doctor, received something large back, then contacted her bank. Hiding metadata needs extra machinery (padding, mixing, onion routing), not just encryption.'),
      );
      return wrap;
    },
  }),

  64: makeExperience({
    num: 64,
    title: 'Key rotation',
    objective: 'Keys retire on a schedule: the new key takes over encryption while the old one briefly lingers for decryption only — then dies.',
    realWorld: 'Cloud KMS systems rotate data keys so one stolen key exposes only one era.',
    buildScene({ root }) {
      const shop = assets.workshop();
      shop.position.set(0, 0, 0);
      const k1 = assets.keyItem(0xf0c419);
      k1.scale.setScalar(2);
      k1.position.set(-3, 0.8, 1.5);
      const k2 = assets.keyItem(0x58d68d);
      k2.scale.setScalar(2);
      k2.position.set(3, 0.8, 1.5);
      root.add(shop, k1, k2);
      return { mainProp: shop };
    },
    buildPanel() {
      const wrap = panelEl();
      const status = el('div');
      const verdict = note();
      let phase = 0; // 0: K1 active, 1: rotated (grace), 2: K1 retired
      const render = () => {
        status.replaceChildren(
          mono(`K1 (gold):  ${['ENCRYPTS + decrypts', 'decrypt-only (grace period)', 'RETIRED — destroyed'][phase]}`),
          mono(`K2 (green): ${['not created yet', 'ENCRYPTS + decrypts', 'ENCRYPTS + decrypts'][phase]}`),
        );
      };
      render();
      wrap.append(
        status,
        button('Rotate: introduce K2', () => {
          if (phase !== 0) { verdict.textContent = 'Already rotated.'; return; }
          phase = 1;
          render();
          verdict.textContent = 'New data is now encrypted under K2. K1 only DECRYPTS old data while it gets re-encrypted — a planned transition, not a cliff.';
        }),
        button('Finish the transition: retire K1', () => {
          if (phase !== 1) { verdict.textContent = phase === 0 ? 'Rotate first.' : 'Already retired.'; return; }
          phase = 2;
          render();
          verdict.textContent = 'All old data re-encrypted under K2; K1 destroyed.';
        }),
        button('Thief steals K1 today', () => {
          verdict.textContent = ['K1 is the ONLY key — everything, past and future, is exposed. This is why rotation exists.',
            'K1 still decrypts old data not yet re-encrypted — rotation limits, not erases, the damage. Hurry the transition.',
            'K1 no longer exists to steal, and nothing current uses it. The theft is worthless.'][phase];
        }),
        verdict,
        note('SYMBOLIC demo — the schedule and states are the lesson, not the key bytes.'),
      );
      return wrap;
    },
  }),

  65: makeExperience({
    num: 65,
    title: 'HSM',
    objective: 'A hardware vault performs key operations INSIDE itself — the private key can be used, but never copied out.',
    realWorld: 'Payment terminals, certificate authorities and passkey chips; in this browser, nonextractable Web Crypto keys behave the same way — for real.',
    buildScene({ root }) {
      const vault = assets.vault();
      vault.position.set(0, 0, 0);
      const label = assets.makeLabel('Hardware Security Module');
      label.position.set(0, 4.4, 0);
      const thief = assets.spy();
      thief.position.set(4.5, 0, 1.5);
      root.add(vault, label, thief);
      return { mainProp: vault };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const out = mono();
      const verdict = note();
      let pair = null;
      const ensure = async () => { pair ??= await generateEcdsaKeyPair(); };
      wrap.append(
        button('Ask the HSM to sign a document', async () => {
          await ensure();
          const sig = await ecdsaSign(pair.privateKey, 'QUARTERLY REPORT');
          out.textContent = `signature: ${toHex(sig).slice(0, 32)}… (key never left the module)`;
        }),
        out,
        button('Thief: EXPORT the private key', async () => {
          await ensure();
          const r = await tryExportPrivateKey(pair.privateKey);
          verdict.textContent = r.ok
            ? 'exported?!'
            : `REFUSED by the platform itself: "${r.error}". This is a real nonextractable key — there is no API that yields its bytes.`;
        }),
        button('Thief: malware asks the HSM to sign an EVIL document', async () => {
          await ensure();
          const sig = await ecdsaSign(pair.privateKey, 'TRANSFER EVERYTHING TO ROOK');
          verdict.textContent = `The HSM signed it: ${toHex(sig).slice(0, 24)}… — hardware protects the KEY, not your decisions. But once the malware is removed, the key was never copied; nothing lingers.`;
        }),
        verdict,
      );
      return wrap;
    },
  }),
};

// Concept experiences: identity, credentials and the web (31, 35, 41–47, 58, 59).

import * as assets from '../world/assets.js';
import { makeExperience, el, panelEl, labeled, button, mono, note, select, needsSubtle } from './framework.js';
import {
  sha256Hex, toHex, randomBytes,
  generateAesKey, aesEncrypt,
  generateEcdsaKeyPair, ecdsaSign, ecdsaVerify, publicKeyFingerprint,
} from '../crypto/webcrypto.js';
import { createTokenRegistry } from '../security/tokens.js';

function bankAndThief(root, bankName = 'City Bank') {
  const home = assets.house(0x4f83cc, 'You');
  home.position.set(-8, 0, -2);
  const bank = assets.house(0xe0923c, bankName);
  bank.position.set(8, 0, -2);
  const thief = assets.spy();
  thief.position.set(0.5, 0, 3);
  root.add(home, bank, thief);
  return { home, bank, thief };
}

export const EXPERIENCES = {
  31: makeExperience({
    num: 31,
    title: 'Peppering',
    objective: 'A pepper is a secret kept OUTSIDE the password database — stealing the ledger alone is no longer enough to start guessing.',
    realWorld: 'Defense in depth: database and application server must BOTH fall. Complements (never replaces) salting and slow hashing.',
    buildScene({ root }) {
      const db = assets.house(0x4f83cc, 'Database');
      db.position.set(-7, 0, -2);
      const app = assets.castle(0x7b5b8f, 'App server (holds pepper)');
      app.scale.setScalar(0.6);
      app.position.set(7, 0, -2.5);
      const thief = assets.spy();
      thief.position.set(0, 0, 3);
      root.add(db, app, thief);
      return { mainProp: app };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const WORDS = ['dragon123', '123456', 'qwerty', 'sunshine', 'letmein'];
      const pepper = toHex(randomBytes(8));
      const salt = toHex(randomBytes(4));
      const user = { name: 'ANNA', pw: 'dragon123' };
      const out = mono();
      const verdict = note();
      let stored = null;
      let hasPepper = false;
      const setup = (async () => {
        stored = await sha256Hex(salt + pepper + user.pw);
        out.textContent = `stolen ledger row: ANNA | salt ${salt} | hash ${stored.slice(0, 20)}…`;
      })();
      const attack = async () => {
        await setup;
        let tries = 0;
        for (const w of WORDS) {
          tries++;
          const candidate = hasPepper ? await sha256Hex(salt + pepper + w) : await sha256Hex(salt + w);
          if (candidate === stored) {
            verdict.textContent = `CRACKED in ${tries} guesses: "${w}". With the pepper in hand, the dictionary works again — weak passwords stay weak.`;
            return;
          }
        }
        verdict.textContent = `${tries} dictionary guesses, zero matches. The robot has the salt (it is public) but every candidate hash is missing the secret pepper — the stolen ledger is inert.`;
      };
      wrap.append(
        out,
        note('hash = SHA-256(salt + PEPPER + password). The salt sits in the ledger; the pepper lives only on the app server.'),
        button('Thief stole the DATABASE — run the dictionary', attack),
        button('Thief ALSO breached the app server (pepper leaked)', (b) => {
          hasPepper = true;
          b.disabled = true;
          verdict.textContent = 'Pepper captured. Run the dictionary again…';
        }),
        button('Run the dictionary again', attack),
        verdict,
      );
      return wrap;
    },
  }),

  35: makeExperience({
    num: 35,
    title: 'Session cookies',
    objective: 'After login, the browser silently attaches a session ticket to every request — until the server tears the session up.',
    realWorld: 'How websites keep you logged in; and why cookie theft equals account theft until logout.',
    buildScene({ root }) {
      const { bank, thief } = bankAndThief(root, 'cipher.example');
      const board = assets.textBoard(4.6);
      board.position.set(0, 1.6, -4.5);
      board.userData.update(['SERVER SESSIONS', 'none']);
      root.add(board);
      return { mainProp: bank, board, thief };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      const log = el('div');
      let session = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const visit = (who) => {
        if (!session) { add(`${who}: request with no cookie → "please log in"`, false); return; }
        if (!session.alive) { add(`${who}: Cookie ${session.id} → UNKNOWN SESSION → "please log in"`, false); return; }
        add(`${who}: Cookie ${session.id} attached automatically → "welcome back, YOU"`, who === 'you');
      };
      wrap.append(
        button('Log in (fictional credentials)', () => {
          session = { id: `sess_${toHex(randomBytes(4))}`, alive: true };
          board.userData.update(['SERVER SESSIONS', session.id, { text: 'active', color: '#58d68d' }]);
          add(`server set cookie ${session.id} — your browser will now attach it to every request`, true);
        }),
        button('Visit your account page', () => visit('you')),
        button('Thief copies the cookie and visits', () => {
          if (!session?.alive) { add('thief: nothing useful to copy', false); return; }
          add(`thief: Cookie ${session.id} → "welcome back, YOU" — the server sees only the ticket, not the holder`, false);
        }),
        button('Log out (server destroys the session)', () => {
          if (!session) return;
          session.alive = false;
          board.userData.update(['SERVER SESSIONS', { text: 'destroyed', color: '#ff6b6b' }]);
          add('server deleted the session — the cookie is now a worthless string, for you AND the thief', true);
        }),
        log,
        note('The cookie never re-sends your password — it is a bearer ticket. Server-side logout is what actually kills it.'),
      );
      return wrap;
    },
  }),

  41: makeExperience({
    num: 41,
    title: 'MFA',
    objective: 'Two INDEPENDENT proofs: a leaked password alone no longer opens the door.',
    realWorld: 'Authenticator apps and security keys stop the vast majority of password-leak account takeovers.',
    buildScene({ root }) {
      const { bank, thief } = bankAndThief(root);
      const guard = assets.robot(0x2c3e50);
      guard.position.set(6, 0, 0.5);
      root.add(guard);
      return { mainProp: bank, thief };
    },
    buildPanel() {
      const wrap = panelEl();
      const log = el('div');
      let mfa = false;
      let thiefHasDevice = false;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        note('Situation: your password ("dragon123" — fictional) already leaked. The thief knows it.'),
        button('Toggle MFA (currently OFF)', (b) => {
          mfa = !mfa;
          b.textContent = `Toggle MFA (currently ${mfa ? 'ON' : 'OFF'})`;
        }),
        button('Thief tries to log in with your password', () => {
          if (!mfa) add('password ✓ → ACCESS GRANTED. One leaked secret was the whole defense.', false);
          else if (thiefHasDevice) add('password ✓ + stolen device code ✓ → GRANTED. Both factors fell — independence is the whole point.', false);
          else add('password ✓ … device code ✗ → BLOCKED. Knowing is not having.', true);
        }),
        button('You log in (password + your device code)', () => {
          add(mfa ? 'password ✓ + device code ✓ → welcome.' : 'password ✓ → welcome (no second factor asked).', true);
        }),
        button('Thief also steals your device', (b) => {
          thiefHasDevice = true;
          b.disabled = true;
          add('device stolen — try the thief login again.', false);
        }),
        log,
        note('Factors: something you KNOW + something you HAVE (or ARE). They only help while they fail independently.'),
      );
      return wrap;
    },
  }),

  42: makeExperience({
    num: 42,
    title: 'TOTP',
    objective: 'Your device and the bank compute the same 6-digit code from a shared secret + the CLOCK — codes die every 30 simulated seconds.',
    realWorld: 'Authenticator apps (Google Authenticator, etc.). Use the speed controls to watch codes roll over.',
    buildScene({ root }) {
      const deviceBoard = assets.textBoard(3.6);
      deviceBoard.position.set(-5, 1.4, 0);
      deviceBoard.rotation.y = 0.3;
      const bankBoard = assets.textBoard(3.6);
      bankBoard.position.set(5, 1.4, 0);
      bankBoard.rotation.y = -0.3;
      const dl = assets.makeLabel('Your device');
      dl.position.set(-5, 3.4, 0);
      const bl = assets.makeLabel('Bank verifier');
      bl.position.set(5, 3.4, 0);
      root.add(deviceBoard, bankBoard, dl, bl);
      return { mainProp: deviceBoard, deviceBoard, bankBoard };
    },
    buildPanel(api, { deviceBoard, bankBoard }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const secret = toHex(randomBytes(8));
      const windowOf = (t) => Math.floor(t / 30);
      const codeFor = async (w) => String(parseInt((await sha256Hex(`${secret}|${w}`)).slice(0, 8), 16) % 1_000_000).padStart(6, '0');
      let shownWindow = -1;
      let currentCode = '······';
      let saved = null;
      const verdict = note();

      api.onUpdate = () => {
        const w = windowOf(api.engine.clock.time);
        if (w !== shownWindow) {
          shownWindow = w;
          codeFor(w).then((code) => {
            if (windowOf(api.engine.clock.time) !== w) return;
            currentCode = code;
            const left = Math.ceil((w + 1) * 30 - api.engine.clock.time);
            deviceBoard.userData.update(['TOTP CODE', { text: code, color: '#58d68d' }, `${left}s left`]);
            bankBoard.userData.update(['EXPECTING', code, `window #${w}`]);
          });
        }
      };
      wrap.append(
        note('Both boards derive their code from the SAME secret and the SAME clock — nothing is transmitted between them. Fast-forward with the speed button to watch codes expire.'),
        button('Send the CURRENT code to the bank', async () => {
          const w = windowOf(api.engine.clock.time);
          const expected = await codeFor(w);
          verdict.textContent = currentCode === expected
            ? `bank recomputed ${expected} for window #${w} → ACCEPTED.`
            : 'code raced the clock — try again.';
        }),
        button('Save this code for later', () => {
          saved = { code: currentCode, w: shownWindow };
          verdict.textContent = `saved ${saved.code} (window #${saved.w}). Now fast-forward past 30s and replay it.`;
        }),
        button('Replay the SAVED code', async () => {
          if (!saved) { verdict.textContent = 'Save a code first.'; return; }
          const w = windowOf(api.engine.clock.time);
          const expected = await codeFor(w);
          verdict.textContent = saved.code === expected
            ? 'still inside the same 30s window — accepted. Wait for the rollover!'
            : `bank expects ${expected} (window #${w}); your saved ${saved.code} is from window #${saved.w} → REJECTED. Stolen codes rot in seconds.`;
        }),
        verdict,
      );
      return wrap;
    },
  }),

  43: makeExperience({
    num: 43,
    title: 'Passkeys / WebAuthn',
    objective: 'Your device signs a fresh challenge BOUND to the site name — so a perfect phishing site receives a signature the real site will never accept.',
    realWorld: 'Passkeys: real ECDSA under the hood, nothing shared to steal, phishing-resistant by construction.',
    buildScene({ root }) {
      const { bank } = bankAndThief(root, 'CITYBANK');
      const fake = assets.house(0x6b1f1f, 'EVILBANK (phishing)');
      fake.position.set(8, 0, 4);
      fake.scale.setScalar(0.7);
      root.add(fake);
      return { mainProp: bank };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let device = null;
      let lastSig = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const attempt = async (origin) => {
        device ??= await generateEcdsaKeyPair();
        const challenge = toHex(randomBytes(8));
        // The device signs the origin it is actually talking to — that's the trick.
        const signedText = `${challenge}|${origin}`;
        const sig = await ecdsaSign(device.privateKey, signedText);
        lastSig = { sig, challenge };
        const ok = await ecdsaVerify(device.publicKey, sig, `${challenge}|citybank.example`);
        if (origin === 'citybank.example') {
          add(`CITYBANK: fresh challenge ${challenge} → device signed "{challenge}|citybank.example" → VERIFIED ✓`, true);
        } else {
          add(`EVILBANK relayed CITYBANK's challenge ${challenge} → device signed "{challenge}|evilbank.example" → CITYBANK verification ${ok ? '?!' : 'FAILS ✗ — wrong origin baked into the signature'}`, false);
        }
      };
      wrap.append(
        button('Sign in at CITYBANK', () => attempt('citybank.example')),
        button('Phishing: sign in at EVILBANK (relaying to the real bank)', () => attempt('evilbank.example')),
        button('Thief replays the last signature', async () => {
          if (!lastSig) { add('nothing recorded yet', false); return; }
          const freshChallenge = toHex(randomBytes(8));
          const ok = await ecdsaVerify(device.publicKey, lastSig.sig, `${freshChallenge}|citybank.example`);
          add(`bank issued a NEW challenge ${freshChallenge} → old signature ${ok ? '?!' : 'REJECTED ✗ — challenges are single-use'}`, false);
        }),
        log,
        note('No password exists to leak, the private key never leaves the device (nonextractable), and the signature pins both the challenge AND the site.'),
      );
      return wrap;
    },
  }),

  44: makeExperience({
    num: 44,
    title: 'OAuth 2.0',
    objective: 'Grant a service a NARROW token for one job — your password never leaves the identity office, and the grant can be revoked.',
    realWorld: '"Sign in with…" and app permissions: delegated, scoped, revocable access.',
    buildScene({ root }) {
      const office = assets.castle(0x7b5b8f, 'Identity Office');
      office.scale.setScalar(0.6);
      office.position.set(0, 0, -5);
      const printShop = assets.house(0xe0923c, 'PrintShop');
      printShop.position.set(-8, 0, -1);
      const vault = assets.house(0x4f83cc, 'PhotoVault');
      vault.position.set(8, 0, -1);
      root.add(office, printShop, vault);
      return { mainProp: office };
    },
    buildPanel(api) {
      const wrap = panelEl();
      const registry = createTokenRegistry();
      const log = el('div');
      let grant = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const check = (scope) => {
        if (!grant) { add('PrintShop has no token — grant access first', false); return; }
        const r = registry.validate(grant.id, { now: api.engine.clock.time, kind: 'access', issuer: 'identity-office', audience: 'photovault', requiredScope: scope });
        add(`PrintShop asks PhotoVault for ${scope} → ${r.ok ? 'GRANTED ✓' : `DENIED ✗ (${r.reason})`}`, r.ok && scope === 'photos:read');
      };
      wrap.append(
        note('PrintShop wants to print your photos. The OLD way: give it your password (it could then do ANYTHING as you). The OAuth way:'),
        button('Grant PrintShop access to photos only', () => {
          grant = registry.issue({ kind: 'access', issuer: 'identity-office', subject: 'you', audience: 'photovault', scopes: ['photos:read'], issuedAt: api.engine.clock.time, lifetime: 3600 });
          add(`Identity Office issued ${grant.id} — audience photovault, scope photos:read. Your password stayed at the office.`, true);
        }),
        button('PrintShop fetches your photos', () => check('photos:read')),
        button('PrintShop sneakily tries your CONTACTS', () => check('contacts:read')),
        button('Revoke the grant', () => {
          if (grant) registry.revoke(grant.id);
          add('grant revoked at the office — try the photo fetch again.', true);
        }),
        log,
      );
      return wrap;
    },
  }),

  45: makeExperience({
    num: 45,
    title: 'OpenID Connect',
    objective: 'An identity provider hands the app a SIGNED assertion of who you are — addressed to that one app, verifiable, never a password.',
    realWorld: '"Log in with Google/Apple": OIDC identity assertions on top of OAuth plumbing.',
    buildScene({ root }) {
      const office = assets.castle(0x7b5b8f, 'CityID (provider)');
      office.scale.setScalar(0.6);
      office.position.set(0, 0, -5);
      const game = assets.house(0xe0923c, 'GameHub');
      game.position.set(-8, 0, -1);
      const bank = assets.house(0x4f83cc, 'BankApp');
      bank.position.set(8, 0, -1);
      root.add(office, game, bank);
      return { mainProp: office };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let provider = null;
      let assertion = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Log in to GameHub with CityID', async () => {
          provider ??= await generateEcdsaKeyPair();
          const text = `IDTOKEN|subject=you|audience=gamehub|nonce=${toHex(randomBytes(4))}`;
          assertion = { text, sig: await ecdsaSign(provider.privateKey, text) };
          const ok = await ecdsaVerify(provider.publicKey, assertion.sig, text);
          add(`CityID signed: ${text.slice(0, 44)}… → GameHub verifies the signature ${ok ? '✓ and welcomes "you" — no password ever reached GameHub' : '✗'}`, ok);
        }),
        button('Evil app replays your assertion at BANKAPP', async () => {
          if (!assertion) { add('log in somewhere first', false); return; }
          const sigOk = await ecdsaVerify(provider.publicKey, assertion.sig, assertion.text);
          const audOk = assertion.text.includes('audience=bankapp');
          add(`BankApp: signature ${sigOk ? 'genuine ✓' : '✗'} … audience says "gamehub" ${audOk ? '' : '→ REJECTED ✗ — this assertion was minted for a different app'}`, false);
        }),
        log,
        note('The assertion proves WHO you are to ONE audience. Access to resources is a separate, scoped token (concept #44) — identity and authorization are different papers.'),
      );
      return wrap;
    },
  }),

  46: makeExperience({
    num: 46,
    title: 'HTTP vs HTTPS',
    objective: 'The same login crosses the same road twice — once readable by everyone on the path, once as sealed ciphertext.',
    realWorld: 'Why browsers mark plain HTTP as "Not secure", especially on shared Wi-Fi.',
    buildScene({ root }) {
      const { thief } = bankAndThief(root, 'cipher.example');
      root.add(assets.road(14));
      return { mainProp: thief };
    },
    buildPanel() {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const input = el('input');
      input.type = 'text';
      input.value = 'user=you&pw=dragon123';
      input.maxLength = 40;
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        labeled('Login request (fictional)', input),
        button('Send over HTTP (the open road)', () => {
          add(`spy on the road reads: "${input.value}" — every word, verbatim`, false);
        }),
        button('Send over HTTPS (the sealed road)', async () => {
          const key = await generateAesKey();
          const { ciphertext } = await aesEncrypt(key, input.value);
          add(`spy on the road reads: ${toHex(ciphertext).slice(0, 36)}… — sealed (real AES-GCM inside TLS)`, true);
          add('spy still learns: destination cipher.example, size, timing — encryption hides content, not metadata (#57)', false);
        }),
        log,
      );
      return wrap;
    },
  }),

  47: makeExperience({
    num: 47,
    title: 'TLS handshake',
    objective: 'Before any data flows, client and server negotiate: verify WHO (certificate), agree on a fresh session key, then switch to fast symmetric encryption.',
    realWorld: 'The padlock in your browser is this handshake succeeding, hundreds of times a day.',
    buildScene({ root }) {
      const { bank, thief } = bankAndThief(root, 'Server');
      const board = assets.textBoard(4.6);
      board.position.set(0, 1.6, -4.5);
      board.userData.update(['TLS', 'no connection']);
      root.add(board);
      return { mainProp: bank, board, thief };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let authority = null;
      let server = null;
      let step = 0;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const setup = async () => {
        authority ??= await generateEcdsaKeyPair();
        if (!server) {
          const keys = await generateEcdsaKeyPair();
          const fp = await publicKeyFingerprint(keys.publicKey);
          server = { keys, fp, cert: `CERT|cipher.example|${fp}`, certSig: null };
          server.certSig = await ecdsaSign(authority.privateKey, server.cert);
        }
      };
      const steps = [
        async () => add(`1. hello: client + server exchange fresh random numbers (${toHex(randomBytes(4))}, ${toHex(randomBytes(4))})`, true),
        async () => {
          const ok = await ecdsaVerify(authority.publicKey, server.certSig, server.cert);
          add(`2. certificate: server presents ${server.cert.slice(0, 34)}… → verified against the built-in trust anchor ${ok ? '✓' : '✗'}`, ok);
        },
        async () => add('3. key agreement: both sides derive a fresh SESSION key (Diffie–Hellman style — see #15); it will be thrown away afterwards (#55)', true),
        async () => {
          board.userData.update(['TLS', { text: 'SECURE', color: '#58d68d' }, 'AES session active']);
          add('4. switch to symmetric: everything from here is fast AES-GCM under the session key. Padlock on.', true);
        },
      ];
      wrap.append(
        button('Next handshake step', async (b) => {
          await setup();
          if (step < steps.length) {
            await steps[step]();
            step++;
            if (step === steps.length) b.disabled = true;
          }
        }),
        button('Connect to an IMPOSTOR server instead', async () => {
          await setup();
          const fakeKeys = await generateEcdsaKeyPair();
          const fakeFp = await publicKeyFingerprint(fakeKeys.publicKey);
          const ok = await ecdsaVerify(authority.publicKey, server.certSig, `CERT|cipher.example|${fakeFp}`);
          board.userData.update(['TLS', { text: 'ABORTED', color: '#ff6b6b' }]);
          add(`impostor presents its own key under the stolen certificate → verification ${ok ? '?!' : 'FAILS ✗ — handshake aborted before ANY data was sent'}`, false);
        }),
        log,
        note('Simplified: real TLS 1.3 compresses these into fewer messages — the jobs (authenticate, agree, switch) are exactly these.'),
      );
      return wrap;
    },
  }),

  58: makeExperience({
    num: 58,
    title: 'Phishing',
    objective: 'The fake building looks perfect — the tell is the ADDRESS and the certificate, not the paint.',
    realWorld: 'Lookalike domains harvest passwords; checking the origin (or using passkeys, #43) defeats them.',
    buildScene({ root }) {
      const real = assets.house(0xe0923c, 'CITYBANK.example');
      real.position.set(-6, 0, -1.5);
      const fake = assets.house(0xe0923c, 'CITYBVNK.example');
      fake.position.set(6, 0, -1.5);
      const thief = assets.spy();
      thief.position.set(6, 0, 2);
      root.add(real, fake, thief);
      real.userData.inspect = () => ({
        title: 'CITYBANK.example',
        rows: [{ k: 'Certificate', v: 'valid — issued to citybank.example' }],
        note: 'Looks identical to its neighbor. The address and certificate are the only honest witnesses.',
      });
      fake.userData.inspect = () => ({
        title: 'CITYBVNK.example',
        rows: [{ k: 'Certificate', v: 'valid — but issued to citybVnk.example (a different name!)' }],
        note: 'A certificate proves you reached the name on the door — not that the name is the one you MEANT.',
      });
      return { mainProp: thief };
    },
    buildPanel() {
      const wrap = panelEl();
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        note('An "urgent security email" linked you here. Two identical banks. Click the buildings to inspect them, then choose:'),
        button('Enter your password at CITYBANK.example', () => add('correct building — logged in safely.', true)),
        button('Enter your password at CITYBVNK.example', () => add('that V was not an A. The thief now has your (fictional) password and is already logging into the real bank with it.', false)),
        button('What would have saved you?', () => {
          add('reading the address character by character · typing the address yourself instead of clicking · a passkey (#43), which refuses to sign for the wrong origin automatically', true);
        }),
        log,
      );
      return wrap;
    },
  }),

  59: makeExperience({
    num: 59,
    title: 'Credential stuffing',
    objective: 'One reused password + one leaked site = every account. Unique passwords turn a breach into a non-event.',
    realWorld: 'Billions of leaked pairs are replayed against every major site daily; password managers exist for this.',
    buildScene({ root }) {
      const names = ['GameForum', 'MailBox', 'City Bank'];
      names.forEach((n, i) => {
        const h = assets.house([0x7b5b8f, 0x4f83cc, 0xe0923c][i], n);
        h.scale.setScalar(0.8);
        h.position.set(-7 + i * 7, 0, -1.5);
        root.add(h);
      });
      const robot = assets.robot(0xd9534f);
      robot.position.set(0, 0, 3);
      root.add(robot);
      return { mainProp: robot };
    },
    buildPanel() {
      const wrap = panelEl();
      const mode = select([['reused', 'the same password everywhere'], ['unique', 'a unique random password per site']], 'reused');
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        labeled('Your habit (fictional accounts)', mode),
        button('GameForum gets breached!', () => {
          log.replaceChildren();
          add('leak published: you@cipher.example : ' + (mode.value === 'reused' ? '"dragon123"' : '"k9#mQ2vX…" (GameForum-only)'), false);
          add('robot replays the pair at MailBox → ' + (mode.value === 'reused' ? 'LOGGED IN ✗' : 'wrong password ✓ blocked'), mode.value !== 'reused');
          add('robot replays the pair at City Bank → ' + (mode.value === 'reused' ? 'LOGGED IN ✗ — one forum breach just became a bank breach' : 'wrong password ✓ blocked — the breach stopped at its own fence'), mode.value !== 'reused');
        }),
        log,
        note('The robot never "hacked" anything after the first leak — it just tried the same key in every door. MFA (#41) is the seatbelt when habits fail.'),
      );
      return wrap;
    },
  }),
};

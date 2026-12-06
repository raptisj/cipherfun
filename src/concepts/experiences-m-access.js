// Dedicated experiences for mission-staged access-control concepts
// (33, 34, 36–40, 60–63).

import * as assets from '../world/assets.js';
import { makeExperience, el, panelEl, labeled, button, mono, note, select, needsSubtle } from './framework.js';
import { createTokenRegistry } from '../security/tokens.js';
import { generateEcdsaKeyPair, ecdsaSign, ecdsaVerify, toHex, randomBytes } from '../crypto/webcrypto.js';
import { humanDuration } from '../crypto/attack-models.js';

function bankStage(root, name = 'City Bank') {
  const bank = assets.house(0xe0923c, name);
  bank.position.set(6, 0, -2);
  const guard = assets.robot(0x2c3e50);
  guard.position.set(4, 0, 0.5);
  const gl = assets.makeLabel('Guard');
  gl.position.set(4, 2.3, 0.5);
  root.add(bank, guard, gl);
  return { bank, guard };
}

export const EXPERIENCES = {
  33: makeExperience({
    num: 33,
    title: 'Authentication',
    objective: 'Claiming a name costs nothing — authentication is making the claim EXPENSIVE to fake.',
    realWorld: 'Passwords (know), devices (have), biometrics (are) — all answers to the same question: prove it.',
    buildScene({ root }) {
      const { bank } = bankStage(root);
      const you = assets.courier();
      you.position.set(-4, 0, 0.5);
      const thief = assets.spy();
      thief.position.set(-1, 0, 3);
      root.add(you, thief);
      return { mainProp: bank };
    },
    buildPanel() {
      const wrap = panelEl();
      const log = el('div');
      const SECRET = 'tulip-42'; // fictional
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Walk up and CLAIM "I am Anna"', () => {
          add('guard: "Anyone can say that." → refused. A name is a claim, not a proof.', false);
        }),
        button('Thief claims "I am Anna" too', () => {
          add('guard: identical claim, identical refusal — the guard cannot tell claimants apart by words alone.', false);
        }),
        button(`Prove it with Anna's secret ("${SECRET}")`, () => {
          add('guard checks the secret against the record → MATCHES → "welcome, Anna." Proof = something only Anna should be able to produce.', true);
        }),
        button('Thief guesses "rose-17"', () => {
          add('wrong secret → refused. But note: a GUESSABLE or LEAKED secret makes the proof cheap again — hence #28, #41, #43.', false);
        }),
        log,
        note('Authentication answers "who are you, really?" What that identity is ALLOWED to do is a separate question — concept #34.'),
      );
      return wrap;
    },
  }),

  34: makeExperience({
    num: 34,
    title: 'Authorization',
    objective: 'Being known is not being allowed: a verified identity still needs PERMISSION for each room.',
    realWorld: 'Role- and permission-checks after login; the difference between 401 and 403.',
    buildScene({ root }) {
      const records = assets.house(0x4f83cc, 'Records room');
      records.scale.setScalar(0.75);
      records.position.set(-6, 0, -2);
      const vault = assets.vault();
      vault.scale.setScalar(0.7);
      vault.position.set(6, 0, -1);
      const vl = assets.makeLabel('Vault');
      vl.position.set(6, 3.4, -1);
      const anna = assets.courier();
      anna.position.set(0, 0, 1.5);
      const al = assets.makeLabel('Anna (authenticated ✓)');
      al.position.set(0, 2.4, 1.5);
      root.add(records, vault, vl, anna, al);
      return { mainProp: vault };
    },
    buildPanel() {
      const wrap = panelEl();
      const log = el('div');
      const permissions = new Set(['records']);
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      const tryDoor = (room) => {
        const ok = permissions.has(room);
        add(`Anna at the ${room} door: identity ✓ (she IS Anna) … permission ${ok ? '✓ → door opens' : '✗ → "I know exactly who you are, Anna. No."'}`, ok);
      };
      wrap.append(
        note('Anna has already proven who she is (authentication done). Her permission list: [records].'),
        button('Enter the RECORDS room', () => tryDoor('records')),
        button('Enter the VAULT', () => tryDoor('vault')),
        button('Manager grants Anna vault access', () => {
          permissions.add('vault');
          add('permission list is now [records, vault] — authorization is data about an identity, changeable without re-proving the identity.', true);
        }),
        button('Enter the VAULT again', () => tryDoor('vault')),
        log,
        note('Authentication: who you are. Authorization: what that "who" may do. Mixing them up is how interns end up with vault keys.'),
      );
      return wrap;
    },
  }),

  36: makeExperience({
    num: 36,
    title: 'Access tokens',
    objective: 'Instead of handing an app your master password, hand it a narrow, expiring, revocable pass.',
    realWorld: 'API keys and OAuth access tokens: blast-radius control as a design principle.',
    buildScene({ root }) {
      const office = assets.castle(0x7b5b8f, 'Identity Office');
      office.scale.setScalar(0.6);
      office.position.set(-6, 0, -2.5);
      const app = assets.house(0x4f83cc, 'BudgetApp (3rd party)');
      app.position.set(6, 0, -2);
      root.add(office, app);
      return { mainProp: office };
    },
    buildPanel(api) {
      const wrap = panelEl();
      const registry = createTokenRegistry();
      const log = el('div');
      let gavePassword = false;
      let token = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        note('BudgetApp wants to read your bank balance to draw charts. Two ways to let it in:'),
        button('Old way: give BudgetApp your PASSWORD', () => {
          gavePassword = true;
          add('BudgetApp can now do EVERYTHING you can — read, transfer, close the account — forever, until you change the password everywhere.', false);
        }),
        button('Token way: issue a balance:read pass (60s)', () => {
          token = registry.issue({ kind: 'access', issuer: 'identity-office', subject: 'you', audience: 'bank', scopes: ['balance:read'], issuedAt: api.engine.clock.time, lifetime: 60 });
          add(`issued ${token.id}: bank-only, balance:read-only, dies in 60 simulated seconds. Your password never left the office.`, true);
        }),
        button('BudgetApp turns ROGUE and tries a transfer', () => {
          if (gavePassword) add('with your password: transfer EXECUTED. Nothing distinguished the app from you.', false);
          if (token) {
            const r = registry.validate(token.id, { now: api.engine.clock.time, kind: 'access', issuer: 'identity-office', audience: 'bank', requiredScope: 'transfer:write' });
            add(`with the token: ${r.ok ? '?!' : `refused (${r.reason}) — the pass physically cannot spend money.`}`, !r.ok);
          }
          if (!gavePassword && !token) add('give it something first', false);
        }),
        log,
        note('A credential should carry the LEAST power that gets the job done (#62) for the SHORTEST useful time (#38).'),
      );
      return wrap;
    },
  }),

  37: makeExperience({
    num: 37,
    title: 'Refresh tokens',
    objective: 'Short-lived passes stay safe BECAUSE a long-lived renewal envelope — shown only to its issuer — quietly mints new ones.',
    realWorld: 'Why apps keep you logged in for months while their actual API tokens die hourly.',
    buildScene({ root }) {
      const office = assets.castle(0x7b5b8f, 'Identity Office');
      office.scale.setScalar(0.6);
      office.position.set(-6, 0, -2.5);
      const bank = assets.house(0xe0923c, 'City Bank');
      bank.position.set(6, 0, -2);
      const board = assets.textBoard(4.2);
      board.position.set(0, 1.5, 2.5);
      root.add(office, bank, board);
      return { mainProp: office, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      const registry = createTokenRegistry();
      const log = el('div');
      let access = null;
      let refresh = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      api.onUpdate = () => {
        const now = api.engine.clock.time;
        board.userData.update([
          'WALLET',
          !access ? 'pass: none' : now >= access.expiresAt ? { text: 'pass: EXPIRED', color: '#ff6b6b' } : `pass: ${Math.ceil(access.expiresAt - now)}s left`,
          !refresh ? 'envelope: none' : `envelope: ${Math.ceil(refresh.expiresAt - now)}s`,
        ]);
      };
      wrap.append(
        button('Log in → receive pass (30s) + envelope (600s)', () => {
          const now = api.engine.clock.time;
          access = registry.issue({ kind: 'access', issuer: 'identity-office', subject: 'you', audience: 'bank', scopes: ['balance:read'], issuedAt: now, lifetime: 30 });
          refresh = registry.issue({ kind: 'refresh', issuer: 'identity-office', subject: 'you', audience: 'identity-office', scopes: [], issuedAt: now, lifetime: 600 });
          add('pass + renewal envelope issued. Watch the countdown board.', true);
        }),
        button('Fast-forward 31 seconds', () => {
          api.engine.advanceTo(api.engine.clock.time + 31);
          add('time passes…', true);
        }),
        button('Show the pass at the bank', () => {
          if (!access) { add('log in first', false); return; }
          const r = registry.validate(access.id, { now: api.engine.clock.time, kind: 'access', issuer: 'identity-office', audience: 'bank', requiredScope: 'balance:read' });
          add(`bank: ${r.ok ? 'GRANTED ✓' : `refused (${r.reason})`}`, r.ok);
        }),
        button('Renew: envelope → Identity Office', () => {
          if (!refresh) { add('log in first', false); return; }
          const r = registry.refresh(refresh.id, { now: api.engine.clock.time, issuer: 'identity-office', accessAudience: 'bank', accessScopes: ['balance:read'], accessLifetime: 30, refreshLifetime: 600 });
          if (r.ok) { access = r.access; add('fresh 30s pass issued — no password re-entered, and the envelope never touched the bank.', true); }
          else add(`office refused (${r.reason})`, false);
        }),
        button('Try the envelope at the BANK instead', () => {
          if (!refresh) { add('log in first', false); return; }
          const r = registry.validate(refresh.id, { now: api.engine.clock.time, kind: 'access', issuer: 'identity-office', audience: 'bank', requiredScope: 'balance:read' });
          add(`bank: refused (${r.reason}) — the envelope is a different KIND of credential, valid only at its issuer.`, false);
        }),
        log,
      );
      return wrap;
    },
  }),

  38: makeExperience({
    num: 38,
    title: 'Expiration',
    objective: 'A pass carries its own death date. At now ≥ expiry it is paper — no revocation call, no cleanup, just time.',
    realWorld: 'Token lifetimes are the quiet workhorse limiting every credential theft ever.',
    buildScene({ root }) {
      const { bank } = bankStage(root);
      const board = assets.textBoard(4.6);
      board.position.set(-4, 1.6, -2);
      root.add(board);
      return { mainProp: bank, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      const registry = createTokenRegistry();
      const log = el('div');
      let pass = null;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      api.onUpdate = () => {
        const now = api.engine.clock.time;
        board.userData.update([
          'PASS STATUS',
          !pass ? 'none issued' : now >= pass.expiresAt
            ? { text: 'EXPIRED', color: '#ff6b6b' }
            : { text: `${(pass.expiresAt - now).toFixed(1)}s left`, color: '#58d68d' },
          pass ? `dies at t=${pass.expiresAt.toFixed(1)}` : '',
        ]);
      };
      const use = () => {
        if (!pass) { add('issue a pass first', false); return; }
        const now = api.engine.clock.time;
        const r = registry.validate(pass.id, { now, kind: 'access', issuer: 'identity-office', audience: 'bank', requiredScope: 'balance:read' });
        add(`t=${now.toFixed(1)} (expiry ${pass.expiresAt.toFixed(1)}): ${r.ok ? 'GRANTED ✓' : `refused — ${r.reason}. The boundary is exact: valid while now < expiry, dead at now ≥ expiry.`}`, r.ok);
      };
      wrap.append(
        button('Issue a 30-second pass', () => {
          pass = registry.issue({ kind: 'access', issuer: 'identity-office', subject: 'you', audience: 'bank', scopes: ['balance:read'], issuedAt: api.engine.clock.time, lifetime: 30 });
          add(`issued at t=${pass.issuedAt.toFixed(1)}, expires at t=${pass.expiresAt.toFixed(1)}. Watch the board — or fast-forward with the speed controls.`, true);
        }),
        button('Use the pass NOW', use),
        button('Jump to exactly the expiry moment', () => {
          if (!pass) { add('issue a pass first', false); return; }
          api.engine.advanceTo(pass.expiresAt);
          use();
        }),
        log,
        note('Nothing "happens" at expiry — no message, no process. The verifier simply compares two numbers. That is what makes expiry the cheapest, most reliable defense there is.'),
      );
      return wrap;
    },
  }),

  39: makeExperience({
    num: 39,
    title: 'Revocation',
    objective: 'Expiry is a timer; revocation is a decision — and it only bites when the verifier actually CHECKS the list.',
    realWorld: 'Token blocklists, certificate revocation, remote logout — all fights against caches and offline checks.',
    buildScene({ root }) {
      const { bank } = bankStage(root);
      const office = assets.castle(0x7b5b8f, 'Identity Office');
      office.scale.setScalar(0.55);
      office.position.set(-6, 0, -2.5);
      root.add(office);
      return { mainProp: bank };
    },
    buildPanel(api) {
      const wrap = panelEl();
      const registry = createTokenRegistry();
      const log = el('div');
      let pass = null;
      let verifierChecksList = true;
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Issue a LONG pass (600s) — then it gets stolen', () => {
          pass = registry.issue({ kind: 'access', issuer: 'identity-office', subject: 'you', audience: 'bank', scopes: ['balance:read'], issuedAt: api.engine.clock.time, lifetime: 600 });
          add(`issued ${pass.id} with a long life… and promptly stolen. Expiry will not save you for 600 seconds.`, false);
        }),
        button('REVOKE it at the Identity Office', () => {
          if (!pass) { add('issue first', false); return; }
          registry.revoke(pass.id);
          add('the office marked the pass revoked — a policy decision, effective immediately… wherever anyone looks.', true);
        }),
        button('Thief shows the pass (guard checks the list)', () => {
          if (!pass) { add('issue first', false); return; }
          if (!verifierChecksList) { add('guard is in offline mode — toggle it back', false); return; }
          const r = registry.validate(pass.id, { now: api.engine.clock.time, kind: 'access', issuer: 'identity-office', audience: 'bank', requiredScope: 'balance:read' });
          add(`guard consults the registry: ${r.ok ? '?!' : `refused — ${r.reason} ✓`}`, !r.ok);
        }),
        button('Toggle: guard works OFFLINE (no list check)', (b) => {
          verifierChecksList = !verifierChecksList;
          b.textContent = verifierChecksList ? 'Toggle: guard works OFFLINE (no list check)' : 'Toggle: guard checks the list again';
          add(verifierChecksList ? 'guard back online.' : 'guard now validates passes locally without phoning the office…', verifierChecksList);
        }),
        button('Thief shows the pass to the OFFLINE guard', () => {
          if (!pass) { add('issue first', false); return; }
          if (verifierChecksList) { add('guard is online — it would check the list', true); return; }
          add('the pass LOOKS valid (not expired, right audience, right scope) and the revocation list never gets consulted → GRANTED ✗. Revocation is only as good as the check — which is why short expiry (#38) is its best friend.', false);
        }),
        log,
      );
      return wrap;
    },
  }),

  40: makeExperience({
    num: 40,
    title: 'JWT',
    objective: 'A JWT is three readable parts plus a signature: anyone can DECODE it; only the key holder can MINT it.',
    realWorld: 'The web\'s most common signed-token format — and its most common mistake: readable ≠ secret.',
    buildScene({ root }) {
      const board = assets.textBoard(5.6);
      board.position.set(0, 1.8, -2);
      root.add(board);
      return { mainProp: board, board };
    },
    buildPanel(api, { board }) {
      const wrap = panelEl();
      if (needsSubtle(wrap)) return wrap;
      const log = el('div');
      let J = null;
      const b64 = (obj) => btoa(JSON.stringify(obj)).replace(/=+$/, '');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        button('Issuer mints a token for "you" (role: customer)', async () => {
          const issuer = await generateEcdsaKeyPair();
          const header = b64({ alg: 'ES256', typ: 'JWT' });
          const payload = b64({ iss: 'identity-office', sub: 'you', aud: 'bank', role: 'customer', exp: 9999 });
          const sig = await ecdsaSign(issuer.privateKey, `${header}.${payload}`);
          J = { issuer, header, payload, sig };
          board.userData.update(['JWT', { text: `${header.slice(0, 10)}…`, color: '#9fd0ff' }, { text: `${payload.slice(0, 10)}…`, color: '#ffc83d' }, { text: `${toHex(sig).slice(0, 10)}…`, color: '#58d68d' }]);
          add(`token: ${J.header.slice(0, 14)}… . ${J.payload.slice(0, 14)}… . ${toHex(sig).slice(0, 14)}…`, true);
        }),
        button('ANYONE decodes the payload (no key needed)', () => {
          if (!J) { add('mint first', false); return; }
          add(`atob(payload) → ${atob(J.payload)} — perfectly readable. A JWT is a signed POSTCARD: never put secrets in it.`, false);
        }),
        button('Verify the signature', async () => {
          if (!J) { add('mint first', false); return; }
          const ok = await ecdsaVerify(J.issuer.publicKey, J.sig, `${J.header}.${J.payload}`);
          add(`signature over header.payload: ${ok ? 'valid ✓ — minted by the issuer, unmodified' : '✗'}`, ok);
        }),
        button('Edit the claim: role → "admin"', async () => {
          if (!J) { add('mint first', false); return; }
          const forged = b64({ iss: 'identity-office', sub: 'you', aud: 'bank', role: 'admin', exp: 9999 });
          const ok = await ecdsaVerify(J.issuer.publicKey, J.sig, `${J.header}.${forged}`);
          add(`same signature over the edited payload: ${ok ? '?!' : 'FAILS ✗ — readable is not editable. The signature pins every character.'}`, false);
        }),
        log,
        note('Simplified JWT (real ones use base64url and strict parsing — and verifiers must also check exp, aud and alg). The two lessons survive simplification: payload readable, signature binding.'),
      );
      return wrap;
    },
  }),

  60: makeExperience({
    num: 60,
    title: 'Session hijacking',
    objective: 'Steal the session, BE the user. Each theft route has a different defense — match them.',
    realWorld: 'Firesheep made Wi-Fi hijacking famous; HTTPS-everywhere was the answer.',
    buildScene({ root }) {
      const cafe = assets.house(0x7b5b8f, 'Café Wi-Fi');
      cafe.position.set(-6, 0, -2);
      const bank = assets.house(0xe0923c, 'cipher.example');
      bank.position.set(6, 0, -2);
      const thief = assets.spy();
      thief.position.set(0, 0, 2.5);
      root.add(cafe, bank, thief);
      return { mainProp: thief };
    },
    buildPanel() {
      const wrap = panelEl();
      const log = el('div');
      let https = false;
      let session = { id: `sess_${toHex(randomBytes(3))}`, alive: true, expiresSoon: false };
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        note(`You are logged in at the café; your browser carries session ${session.id}.`),
        button('Toggle HTTPS (currently OFF)', (b) => {
          https = !https;
          b.textContent = `Toggle HTTPS (currently ${https ? 'ON' : 'OFF'})`;
        }),
        button('Thief sniffs the café Wi-Fi', () => {
          if (!https) add(`plain HTTP → the cookie ${session.id} crosses the air in the clear → copied. The thief is now "you" at cipher.example.`, false);
          else add('HTTPS → the thief records only ciphertext. This theft route is closed.', true);
        }),
        button('Thief uses malware on your laptop instead', () => {
          add('malware reads the cookie from inside the browser — HTTPS cannot help here; the theft happened BEFORE encryption. Now what limits the damage?', false);
        }),
        button('Defense: short session expiry', () => {
          session.expiresSoon = true;
          add('a stolen session now dies within minutes on its own (#38) — theft becomes a sprint, not a career.', true);
        }),
        button('Defense: log out (server-side kill)', () => {
          session.alive = false;
          add('server destroyed the session — the stolen cookie is a dead string everywhere, instantly (#39).', true);
        }),
        log,
        note('Layered thinking: HTTPS blocks the wire, expiry bounds the damage, server-side logout ends it. No single defense covers every route.'),
      );
      return wrap;
    },
  }),

  61: makeExperience({
    num: 61,
    title: 'Rate limiting',
    objective: 'The front door answers slowly on purpose: online guessing is throttled by POLICY, not mathematics.',
    realWorld: 'Login backoff, lockouts and CAPTCHAs — and why attackers crave offline database copies instead.',
    buildScene({ root }) {
      const { bank } = bankStage(root);
      for (let i = 0; i < 3; i++) {
        const r = assets.robot(0xd9534f);
        r.position.set(-5 + i * 1.5, 0, 0.8);
        root.add(r);
      }
      return { mainProp: bank };
    },
    buildPanel() {
      const wrap = panelEl();
      const GUESSES_NEEDED = 5000; // modeled average for a weak password
      const limited = select([['off', 'no limit — answer as fast as asked'], ['on', '3 tries per minute + lockouts']], 'off');
      const result = el('div');
      wrap.append(
        note(`Model: the robots need about ${GUESSES_NEEDED.toLocaleString('en-US')} guesses to hit a weak password at the ONLINE login door.`),
        labeled('Door policy', limited),
        button('Run the attack (modeled)', () => {
          const secs = limited.value === 'off' ? GUESSES_NEEDED / 10 : GUESSES_NEEDED * 20;
          result.replaceChildren(
            mono(limited.value === 'off'
              ? `10 guesses/sec, no pushback → cracked in ≈ ${humanDuration(secs)}`
              : `3 guesses/min → ≈ ${humanDuration(secs)}, with lockout alarms ringing the whole time`),
            note(limited.value === 'off'
              ? 'the server happily did all the attacker\'s work at full speed.'
              : 'same robots, same password — the POLICY made online guessing useless. This is why attackers steal the database instead (offline, no guard: #27–#32).'),
          );
        }),
        result,
        note('MATHEMATICAL MODEL. Rate limiting protects only the door it guards — it is a complement to good storage, never a substitute.'),
      );
      return wrap;
    },
  }),

  62: makeExperience({
    num: 62,
    title: 'Least privilege',
    objective: 'Every credential should open the FEWEST doors that still get the job done — measure the blast radius of its theft.',
    realWorld: 'Scoped tokens, minimal IAM roles, "why does the janitor key open the vault?"',
    buildScene({ root }) {
      const rooms = ['Lobby', 'Records', 'Vault', 'Servers', 'Closet'];
      rooms.forEach((r, i) => {
        const h = assets.house([0x4f83cc, 0x7b5b8f, 0xe0923c, 0x2e8b8b, 0x8a6d3b][i], r);
        h.scale.setScalar(0.55);
        h.position.set(-8 + i * 4, 0, -2);
        root.add(h);
      });
      const janitor = assets.courier();
      janitor.position.set(0, 0, 2);
      const jl = assets.makeLabel('Janitor');
      jl.position.set(0, 2.4, 2);
      root.add(janitor, jl);
      return { mainProp: janitor };
    },
    buildPanel() {
      const wrap = panelEl();
      const ALL = ['Lobby', 'Records', 'Vault', 'Servers', 'Closet'];
      const NEEDED = ['Lobby', 'Closet'];
      const scope = select([['all', 'master pass — every room'], ['least', 'job-scoped pass — Lobby + Closet only']], 'all');
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        note('The janitor\'s job needs the Lobby and the supply Closet. What does the pass open?'),
        labeled("Janitor's pass", scope),
        button('The janitor does the evening round', () => {
          add(`cleans the Lobby ✓, restocks the Closet ✓ — the job works identically under either pass.`, true);
        }),
        button('The pass is STOLEN tonight', () => {
          const opened = scope.value === 'all' ? ALL : NEEDED;
          add(`thief's blast radius: ${opened.join(', ')} ${scope.value === 'all' ? '— records copied, vault emptied, servers tampered. The pass was a skeleton key for no reason.' : '— a mop and some lobby chairs. The theft is an inconvenience, not an incident.'}`, scope.value !== 'all');
        }),
        log,
        note('Same employee, same job, same theft — only the SCOPE differed. Least privilege costs nothing until the day it saves everything.'),
      );
      return wrap;
    },
  }),

  63: makeExperience({
    num: 63,
    title: 'Zero trust',
    objective: 'Stop trusting the hallway: verify every door, every time — so being INSIDE grants nothing by itself.',
    realWorld: 'Modern corporate security: no VPN-moat, per-request verification of identity, device and scope.',
    buildScene({ root }) {
      const castle = assets.castle(0x6e7681, 'The old moat model');
      castle.scale.setScalar(0.7);
      castle.position.set(-6, 0, -2.5);
      const doors = ['Mail', 'HR files', 'Payments'];
      doors.forEach((d, i) => {
        const h = assets.house([0x4f83cc, 0x7b5b8f, 0xe0923c][i], d);
        h.scale.setScalar(0.55);
        h.position.set(2 + i * 3.6, 0, -2);
        root.add(h);
      });
      const intruder = assets.spy();
      intruder.position.set(2, 0, 2);
      const il = assets.makeLabel('Intruder (already inside!)');
      il.position.set(2, 2.5, 2);
      root.add(castle, intruder, il);
      return { mainProp: castle };
    },
    buildPanel() {
      const wrap = panelEl();
      const model = select([['moat', 'castle-and-moat: one check at the gate, free roam inside'], ['zt', 'zero trust: every door re-verifies pass + device + scope']], 'moat');
      const log = el('div');
      const add = (t, good) => log.append(el('div', `lab-mono${good ? ' lab-hit' : ''}`, t));
      wrap.append(
        labeled('Security model', model),
        button('An intruder gets inside the network (phished laptop)', () => {
          log.replaceChildren();
          if (model.value === 'moat') {
            add('gate check: passed long ago by the victim. Inside = trusted:', false);
            add('Mail → open ✗   HR files → open ✗   Payments → open ✗', false);
            add('one breach of the perimeter was a breach of EVERYTHING.', false);
          } else {
            add('position means nothing; each door asks fresh questions:', true);
            add('Mail → valid pass? ✗ no → refused   HR → device attested? ✗ → refused   Payments → scope? ✗ → refused', true);
            add('inside or outside, the intruder holds no verifiable credentials → blast radius: zero doors.', true);
          }
        }),
        button('A legitimate employee opens Payments', () => {
          add(model.value === 'moat'
            ? 'inside, so: open. (So was the intruder…)'
            : 'pass ✓ scope payments ✓ device ✓ → open — verification is invisible when you are legitimate.', true);
        }),
        log,
        note('"Never trust, always verify" is just M06\'s guard — issuer, audience, expiry, scope — applied to EVERY door instead of one gate.'),
      );
      return wrap;
    },
  }),
};

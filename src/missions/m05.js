import { EV } from '../core/events.js';
import { hasSubtle, sha256Hex, pbkdf2Hex, randomBytes, toHex } from '../crypto/webcrypto.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm05',
  title: 'M05 — The Invisible Password',
  minutes: '5–8 min',
  concepts: [
    'Never store passwords as readable text',
    'Unsalted hashes: equal passwords look equal, and one precomputed table cracks every database',
    'A unique public salt kills precomputed tables',
    'Slow derivation (PBKDF2) makes every guess expensive',
    'Weak passwords stay guessable — salt and slowness only buy time',
    'Online guessing can be rate-limited; offline guessing cannot',
  ],
};

// Fictional accounts and passwords only.
const USERS = [
  { name: 'ANNA', pw: 'dragon123' },
  { name: 'BEN', pw: 'dragon123' },
  { name: 'CARLA', pw: 'Tr0mb0ne!Zebra42' },
];
const DICTIONARY = ['123456', 'password', 'dragon123', 'qwerty', 'letmein', 'iloveyou', 'sunshine', 'monkey', 'princess', 'football'];
const ITERATIONS = 100_000;
const snip = (hex) => `${hex.slice(0, 14)}…`;

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  const S = {
    phase: 'intro',
    scheme: 'plaintext', // plaintext | fast | salted | slow
    rows: USERS.map((u) => ({ ...u, salt: null, stored: u.pw })),
    timing: { fastMs: null, slowMs: null },
    objectives: { leak: false, salt: false, recipe: false },
  };
  engine.state = S;

  // --- Scene ---
  const root = world.root;
  root.add(assets.ground(36, 22));

  const bank = assets.house(0x4f83cc, 'City Bank');
  bank.position.set(-9, 0, -2);
  root.add(bank);
  const ledger = assets.textBoard(3.2);
  ledger.position.set(-8.6, 1, 2.6);
  ledger.rotation.y = 0.4;
  ledger.userData.update([{ text: 'CUSTOMER RECORDS', color: '#9fd0ff' }, '3 accounts']);
  root.add(ledger);

  const tent = assets.castle(0x2b2b33, "Thief's hideout");
  tent.scale.setScalar(0.6);
  tent.position.set(9.5, 0, -2.5);
  root.add(tent);

  const thief = assets.spy();
  const thiefHome = [7.5, 0, 0.5];
  thief.position.set(...thiefHome);
  root.add(thief);

  const board = assets.textBoard(4.4);
  board.position.set(4.2, 1.6, -4.6);
  board.userData.update(['ROBOTS IDLE']);
  root.add(board);

  const robots = [];
  for (let i = 0; i < 3; i++) {
    const r = assets.robot(0xd9534f);
    r.position.set(4.5 + i * 1.3, 0, -1.6);
    root.add(r);
    robots.push(r);
  }

  for (const [x, z] of [[-2, 5.5], [1, -6], [-13, 4]]) {
    const t = assets.tree();
    t.position.set(x, 0, z);
    root.add(t);
  }

  // --- Inspector ---
  const schemeName = { plaintext: 'readable text', fast: 'fast hash (SHA-256, unsalted)', salted: 'salt + fast hash', slow: 'salt + PBKDF2 (slow)' };
  ledger.userData.inspect = () => ({
    title: 'Customer records',
    badge: S.scheme === 'plaintext' ? null : S.scheme === 'fast' || S.scheme === 'salted'
      ? { text: 'REAL CRYPTOGRAPHY — SHA-256 (Web Crypto)', kind: '' }
      : { text: 'REAL CRYPTOGRAPHY — PBKDF2-HMAC-SHA256 (Web Crypto)', kind: '' },
    rows: [
      { k: 'Storage scheme', v: schemeName[S.scheme] },
      { k: 'Accounts', v: USERS.map((u) => u.name).join(', ') },
    ],
    note: 'All names and passwords are fictional. The thief steals a COPY — the bank never notices.',
  });
  thief.userData.inspect = () => ({
    title: 'The thief',
    rows: [
      { k: 'Has', v: S.phase === 'intro' ? 'nothing yet' : 'a copied replica of the records' },
      { k: 'Attack style', v: 'OFFLINE — his robots guess as fast as they can compute' },
    ],
    note: "The bank's front door allows 3 tries a minute (online rate limit). A stolen copy has no such guard.",
  });
  bank.userData.inspect = () => ({
    title: 'City Bank',
    rows: [{ k: 'Front door', v: 'guard rate-limits ONLINE guesses: 3 per minute' }],
    note: 'Rate limiting protects the door, not a stolen copy of the ledger.',
  });
  for (const r of robots) {
    r.userData.inspect = () => ({
      title: 'Guessing robot',
      rows: [{ k: 'Dictionary', v: `${DICTIONARY.length} fictional common passwords` }],
      note: 'Robots try likely passwords first. A slow hash makes each try expensive.',
    });
  }

  // --- Table UI ---
  function tableEl() {
    const table = document.createElement('table');
    table.className = 'pw-table';
    const head = document.createElement('tr');
    for (const h of ['User', ...(S.rows[0].salt ? ['Salt (public)'] : []), 'Stored value']) {
      const th = document.createElement('th');
      th.textContent = h;
      head.append(th);
    }
    table.append(head);
    const sameStored = S.rows[0].stored === S.rows[1].stored;
    S.rows.forEach((row, i) => {
      const tr = document.createElement('tr');
      if (sameStored && i < 2 && S.scheme !== 'plaintext') tr.className = 'same';
      const name = document.createElement('td');
      name.textContent = row.name;
      tr.append(name);
      if (row.salt) {
        const salt = document.createElement('td');
        salt.className = 'salt';
        salt.textContent = row.salt;
        tr.append(salt);
      }
      const stored = document.createElement('td');
      stored.textContent = S.scheme === 'plaintext' ? row.stored : snip(row.stored);
      if (S.scheme === 'plaintext') stored.className = 'danger';
      tr.append(stored);
      table.append(tr);
    });
    return table;
  }

  function sayWithTable(lines) {
    const wrap = document.createElement('div');
    for (const line of lines) {
      const p = document.createElement('p');
      p.style.margin = '4px 0';
      if (line.speaker) {
        const s = document.createElement('span');
        s.className = 'speaker';
        s.textContent = `${line.speaker}: `;
        p.append(s);
      }
      p.append(line.text);
      wrap.append(p);
    }
    wrap.append(tableEl());
    hud.say(wrap);
  }

  function objectives() {
    hud.setObjectives([
      { text: 'Watch a plaintext leak', done: S.objectives.leak },
      { text: 'Beat the precomputed table', done: S.objectives.salt },
      { text: 'Pick the right recipe', done: S.objectives.recipe },
    ]);
  }

  const guard = () => engine.generation;
  const stale = (gen) => gen !== engine.generation;

  function thiefSteals() {
    mover.move(thief, [thiefHome, [-6.5, 0, 2.6]], engine.clock.time + 0.2, 1.6);
    mover.move(thief, [[-6.5, 0, 2.6], thiefHome], engine.clock.time + 2.2, 1.6);
    engine.schedule(2.0, EV.INTERCEPTED, { what: 'records replica' });
    engine.clock.playing = true;
  }

  // --- Attack runs (events drive the board) ---
  function runAttack(kind) {
    hud.setActions([]);
    let t = 0.4;
    if (kind === 'plaintext') {
      engine.schedule(t, EV.CRACKED, { kind, cracked: USERS.map((u) => u.name), attempts: 0 });
    } else if (kind === 'fast') {
      DICTIONARY.forEach((word, i) => {
        engine.schedule(t + i * 0.25, EV.GUESS_BATCH, { kind, word, attempts: i + 1, note: 'building table once' });
      });
      t += DICTIONARY.length * 0.25 + 0.5;
      engine.schedule(t, EV.CRACKED, { kind, cracked: ['ANNA', 'BEN'], survived: ['CARLA'], attempts: DICTIONARY.length });
    } else if (kind === 'salted') {
      engine.schedule(t, EV.GUESS_BATCH, { kind, word: '(precomputed table)', attempts: 0, note: 'TABLE USELESS — no match' });
      t += 0.8;
      USERS.forEach((u, ui) => {
        DICTIONARY.forEach((word, i) => {
          engine.schedule(t + (ui * DICTIONARY.length + i) * 0.08, EV.GUESS_BATCH, {
            kind, word: `${u.name} + ${word}`, attempts: ui * DICTIONARY.length + i + 1, note: 'hashing per user',
          });
        });
      });
      t += USERS.length * DICTIONARY.length * 0.08 + 0.5;
      engine.schedule(t, EV.CRACKED, { kind, cracked: ['ANNA', 'BEN'], survived: ['CARLA'], attempts: USERS.length * DICTIONARY.length });
    }
    engine.clock.playing = true;
  }

  // --- Phases ---
  function showIntro() {
    hud.setMission(meta.title, 'Store passwords so a stolen copy is as useless as possible.');
    objectives();
    sayWithTable([
      { speaker: 'Banker', text: 'Our customers log in with passwords. We keep them right here in the ledger — nice and readable!' },
      { speaker: 'Narrator', text: 'A thief is about to copy that ledger. The bank will never even notice. (All passwords here are fictional.)' },
    ]);
    hud.setActions([{ label: 'Steal the database', primary: true, onClick: () => { S.phase = 'theft'; thiefSteals(); } }]);
  }

  async function upgradeFast() {
    const gen = guard();
    hud.setActions([]);
    for (const row of S.rows) {
      row.salt = null;
      row.stored = await sha256Hex(row.pw);
    }
    if (stale(gen)) return;
    S.scheme = 'fast';
    engine.schedule(0, EV.HASHED, { scheme: 'fast' });
    engine.step();
    sayWithTable([
      { speaker: 'Banker', text: 'Now we store FINGERPRINTS (real SHA-256) instead of passwords. Unreadable!' },
      { speaker: 'Narrator', text: 'Look closely: ANNA and BEN chose the same password — and their rows are IDENTICAL. The ledger leaks that already. Now watch the robots.' },
    ]);
    hud.setActions([{ label: 'Let the robots attack the copy', primary: true, onClick: () => runAttack('fast') }]);
  }

  async function upgradeSalted() {
    const gen = guard();
    hud.setActions([]);
    for (const row of S.rows) {
      row.salt = toHex(randomBytes(4));
      row.stored = await sha256Hex(row.salt + row.pw);
    }
    if (stale(gen)) return;
    S.scheme = 'salted';
    engine.schedule(0, EV.HASHED, { scheme: 'salted' });
    engine.step();
    sayWithTable([
      { speaker: 'Banker', text: 'Each account now gets a unique random SALT, mixed in before hashing. The salt is public — it sits right in the ledger.' },
      { speaker: 'Narrator', text: 'ANNA and BEN no longer match. And the robots\' precomputed table was built WITHOUT salts…' },
    ]);
    hud.setActions([{ label: 'Attack again', primary: true, onClick: () => runAttack('salted') }]);
  }

  async function upgradeSlow() {
    const gen = guard();
    hud.setActions([]);
    hud.say([{ speaker: 'Narrator', text: 'Upgrading to PBKDF2 (100,000 rounds) and measuring real speeds on THIS device…' }]);
    const t0 = performance.now();
    for (let i = 0; i < 30; i++) await sha256Hex(`probe-${i}`);
    const fastMs = (performance.now() - t0) / 30;
    for (const row of S.rows) {
      row.salt = toHex(randomBytes(4));
      const t1 = performance.now();
      row.stored = await pbkdf2Hex(row.pw, new TextEncoder().encode(row.salt), ITERATIONS);
      S.timing.slowMs = performance.now() - t1;
    }
    if (stale(gen)) return;
    S.timing.fastMs = Math.max(fastMs, 0.001);
    S.scheme = 'slow';
    engine.schedule(0, EV.HASHED, { scheme: 'slow' });
    engine.step();

    const { slowMs } = S.timing;
    const ratio = Math.round(slowMs / S.timing.fastMs);
    const bigDictHours = (1_000_000 * USERS.length * slowMs) / 1000 / 3600;
    sayWithTable([
      { speaker: 'Narrator', text: `Measured on this device: one fast hash ≈ ${S.timing.fastMs.toFixed(2)} ms, one PBKDF2 guess ≈ ${slowMs.toFixed(0)} ms — about ${ratio.toLocaleString('en-US')}× more work per guess.` },
      { speaker: 'Narrator', text: `Modeled: a million-word dictionary against all 3 accounts would cost ≈ ${bigDictHours.toFixed(1)} hours here, instead of seconds. (Real systems also use memory-hard options like Argon2id — not implemented in this game.)` },
    ]);
    hud.setActions([{ label: 'Choose the final recipe', primary: true, onClick: showRecipeQuiz }]);
  }

  function showRecipeQuiz() {
    S.phase = 'recipe';
    hud.say([{ speaker: 'Banker', text: 'New vault, new ledger. Pick our password recipe, once and for all.' }]);
    const wrong = (msg) => hud.say([{ speaker: 'Narrator', text: msg }]);
    hud.setActions([
      { label: 'Plaintext ledger', onClick: () => wrong('One theft and every password is public. Never.') },
      { label: 'Fast hash, no salt', onClick: () => wrong('Twins show up as twins, and one precomputed table cracks every bank in town.') },
      { label: 'Fast hash + salt', onClick: () => wrong('Better — tables die. But robots still race through guesses at full speed.') },
      {
        label: 'Unique salt + slow derivation (PBKDF2)',
        onClick: () => {
          S.objectives.recipe = true;
          objectives();
          engine.schedule(0, EV.VERIFIED, { recipe: 'salt+pbkdf2' });
          engine.step();
          hud.say([
            { speaker: 'Narrator', text: 'The right recipe: a unique public salt per account + a deliberately slow derivation. One last question: ANNA still uses "dragon123". Is she safe now?' },
          ]);
          hud.setActions([
            { label: 'Yes — PBKDF2 makes any password safe', onClick: () => wrong('No recipe rescues a password that sits in every robot\'s dictionary.') },
            {
              label: 'No — weak passwords still fall to dictionaries',
              onClick: () => {
                engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm05' });
                engine.step();
              },
            },
            { label: 'Yes — the salt hides her password', onClick: () => wrong('The salt is PUBLIC — it sits in the stolen ledger. It stops precomputation, not guessing.') },
          ]);
        },
      },
    ]);
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.INTERCEPTED:
        timeline.add(ev.at, 'The thief copied the customer records');
        if (S.scheme === 'plaintext') {
          engine.schedule(0.5, EV.CRACKED, { kind: 'plaintext', cracked: USERS.map((u) => u.name), attempts: 0 });
        }
        break;

      case EV.HASHED:
        timeline.add(ev.at, `Ledger re-stored: ${schemeName[ev.data.scheme]}`);
        ledger.userData.update([{ text: 'CUSTOMER RECORDS', color: '#9fd0ff' }, schemeName[ev.data.scheme]]);
        break;

      case EV.GUESS_BATCH:
        board.userData.update([
          { text: ev.data.note.toUpperCase(), color: ev.data.attempts === 0 ? '#ff6b6b' : '#ffc83d' },
          `trying: ${ev.data.word}`,
          `guesses: ${ev.data.attempts}`,
        ]);
        break;

      case EV.CRACKED: {
        engine.clock.playing = false;
        const { kind, cracked, survived = [], attempts } = ev.data;
        timeline.add(ev.at, `Cracked: ${cracked.join(', ')}${survived.length ? ` — survived: ${survived.join(', ')}` : ''} (${attempts} guesses)`);
        board.userData.update([
          { text: 'CRACKED', color: '#ff6b6b' },
          cracked.join(' + '),
          survived.length ? { text: `${survived.join(', ')} survived`, color: '#58d68d' } : '',
        ]);
        if (kind === 'plaintext') {
          S.objectives.leak = true;
          objectives();
          hud.say([
            { speaker: 'Thief', text: 'No work at all — every password sits there in plain letters. ANNA, BEN, CARLA: all mine.' },
            { speaker: 'Narrator', text: 'The guard at the bank door limits ONLINE tries to 3 a minute. But this is an OFFLINE copy — no guard, no limits. First fix: stop storing readable passwords.' },
          ]);
          hud.setActions([{ label: 'Upgrade: fast fingerprints (SHA-256)', primary: true, onClick: upgradeFast }]);
        } else if (kind === 'fast') {
          hud.say([
            { speaker: 'Thief', text: `I hashed my ${DICTIONARY.length}-word dictionary ONCE — a lookup table — and matched ANNA and BEN instantly. Same table works on every unsalted bank in town!` },
            { speaker: 'Narrator', text: 'CARLA survived: her password is not in the dictionary. Next fix: make every account hash differently.' },
          ]);
          hud.setActions([{ label: 'Upgrade: unique public salts', primary: true, onClick: upgradeSalted }]);
        } else if (kind === 'salted') {
          S.objectives.salt = true;
          objectives();
          hud.say([
            { speaker: 'Thief', text: 'My beautiful table — worthless! I had to re-hash the whole dictionary for EVERY account. Thirty guesses instead of ten… still got ANNA and BEN.' },
            { speaker: 'Narrator', text: 'That is exactly what salt does: it kills reusable precomputation. It does NOT rescue weak passwords. Final fix: make every single guess expensive.' },
          ]);
          hud.setActions([{ label: 'Upgrade: slow it down (PBKDF2)', primary: true, onClick: upgradeSlow }]);
        }
        break;
      }

      case EV.VERIFIED:
        timeline.add(ev.at, 'Recipe approved: salt + PBKDF2');
        break;

      case EV.MISSION_COMPLETE:
        timeline.add(ev.at, 'Mission complete!');
        hud.say(null);
        hud.clearActions();
        unsubscribe();
        onComplete(meta);
        break;
    }
  });

  // --- Start ---
  if (!hasSubtle()) {
    hud.setMission(meta.title, 'Real cryptography unavailable');
    hud.say([{ speaker: 'Narrator', text: 'This mission computes real SHA-256 and PBKDF2 with Web Crypto, which your browser does not provide here. Please use a modern browser over HTTPS or localhost.' }]);
    hud.setActions([]);
  } else {
    showIntro();
  }

  return {
    meta,
    dispose() {
      unsubscribe();
      mover.clear();
      hud.say(null);
      hud.clearActions();
    },
  };
}

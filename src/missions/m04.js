import { EV } from '../core/events.js';
import { toyHash } from '../crypto/toy.js';
import { hasSubtle, sha256Hex, truncatedSha256Bits } from '../crypto/webcrypto.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm04',
  title: 'M04 — The Fingerprint Factory',
  minutes: '5–8 min',
  concepts: [
    'A hash is a fixed-size fingerprint of any input',
    'Same input, same fingerprint — always (deterministic)',
    'One tiny change scrambles the whole fingerprint (avalanche)',
    'Collisions exist; strong hashes make them hard to find',
    "A digest only protects what the attacker can't replace",
    'Hashing is one-way — it is not encryption',
  ],
};

const ORDER = 'SEND 10 GOLD TO ROBIN';
const TAMPERED = 'SEND 99 GOLD TO GLITCH';
const TRIP = 6;
const shaSnip = (hex) => `${hex.slice(0, 12)}…`;

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  const S = {
    phase: 'intro',
    machine: 'none', // none | toy | sha
    collisionFound: false,
    sha: { order: null, tampered: null },
    objectives: { caught: false, collision: false, channel: false },
  };
  engine.state = S;

  // --- Scene ---
  const root = world.root;
  root.add(assets.ground(36, 22));

  const belt = assets.conveyor(15);
  belt.position.set(0, 0, 0);
  root.add(belt);

  const terminal = assets.textBoard(3.4);
  terminal.position.set(-8.6, 1.1, 0);
  terminal.rotation.y = 0.5;
  terminal.userData.update([{ text: 'INPUT', color: '#9fd0ff' }, 'SEND 10 GOLD', 'TO ROBIN']);
  const termLabel = assets.makeLabel('Input terminal');
  termLabel.position.set(-8.6, 3.6, 0);
  root.add(terminal, termLabel);

  const machine = assets.hashMachine();
  machine.position.set(-5, 0, -3.4);
  const machineLabel = assets.makeLabel('Fingerprint machine');
  machineLabel.position.set(-5, 4, -3.4);
  machineLabel.visible = false;
  machine.visible = false;
  root.add(machine, machineLabel);

  const board = assets.textBoard(4.2);
  board.position.set(-1.2, 1.6, -4.6);
  board.userData.update([{ text: 'NO FINGERPRINTS', color: '#ff6b6b' }, 'install a machine']);
  root.add(board);

  const binOk = assets.bin(0x2f6e3a);
  binOk.position.set(8.6, 0, -1.4);
  const binBad = assets.bin(0x8c3c4a);
  binBad.position.set(8.6, 0, 1.4);
  const robin = assets.courier();
  robin.position.set(9.6, 0, 0);
  robin.rotation.y = -Math.PI / 2;
  const robinLabel = assets.makeLabel("Robin's desk");
  robinLabel.position.set(9.3, 3.2, 0);
  root.add(binOk, binBad, robin, robinLabel);

  const glitchHome = [0.5, 0, 2.8];
  const glitch = assets.gremlin();
  glitch.position.set(...glitchHome);
  const glitchLabel = assets.makeLabel('Glitch');
  glitchLabel.position.set(0.5, 2, 2.8);
  root.add(glitch, glitchLabel);

  const bird = assets.pigeon();
  const perch = [-4.2, 2.7, -3.4];
  bird.position.set(...perch);
  root.add(bird);

  const pack = assets.parcel();
  pack.visible = false;
  root.add(pack);

  // --- Inspector ---
  machine.userData.inspect = () => ({
    title: 'Fingerprint machine',
    badge: S.machine === 'sha'
      ? { text: 'REAL CRYPTOGRAPHY — SHA-256 (Web Crypto)', kind: '' }
      : { text: 'TOY ALGORITHM — intentionally weak', kind: 'toy' },
    rows: [
      { k: 'Input', v: 'any message, any length' },
      { k: 'Output', v: S.machine === 'sha' ? 'always 64 hex characters (256 bits)' : 'one number, 0–255 (sum of letters mod 256)' },
      { k: 'Reversible?', v: 'no — one-way only' },
    ],
    note: 'A fingerprint identifies a message. It does not hide it and cannot be run backwards.',
  });
  glitch.userData.inspect = () => ({
    title: 'Glitch (tamperer)',
    rows: [
      { k: 'Capability', v: 'rewrites packages on the conveyor' },
      { k: 'Cannot touch', v: 'the pigeon flying overhead (trusted channel)' },
    ],
    note: 'Glitch can also rewrite a digest — if it travels on his conveyor.',
  });
  bird.userData.inspect = () => ({
    title: 'Trusted pigeon',
    rows: [{ k: 'Carries', v: 'the reference fingerprint, high above the conveyor' }],
    note: 'A trusted channel: Glitch cannot reach it. That trust is what makes the digest useful.',
  });
  terminal.userData.inspect = () => ({
    title: 'Input terminal',
    rows: [{ k: 'Outgoing order', v: `"${ORDER}"` }],
  });
  robin.userData.inspect = () => ({
    title: 'Robin (receiver)',
    rows: [{ k: 'Checks', v: S.machine === 'none' ? 'nothing — she trusts the box' : 'recomputes the fingerprint and compares with the pigeon copy' }],
  });

  // --- Helpers ---
  function objectives() {
    hud.setObjectives([
      { text: 'Catch a tampered package', done: S.objectives.caught },
      { text: 'Find a toy collision', done: S.objectives.collision },
      { text: 'Know where fingerprints fail', done: S.objectives.channel },
    ]);
  }

  function shipRun(run, { pigeonFlies = false } = {}) {
    hud.setActions([]);
    pack.visible = true;
    pack.userData.box.material.color.set(0xb08a5a);
    pack.position.set(-7, 0.6, 0);
    mover.clearFor(pack);
    engine.schedule(0.3, EV.MESSAGE_SENT, { run });
    engine.schedule(0.3 + TRIP * 0.5, EV.INTERCEPTED, { run });
    engine.schedule(0.3 + TRIP, EV.DELIVERED, { run });
    if (pigeonFlies) {
      bird.position.set(...perch);
      mover.clearFor(bird);
      mover.move(bird, [perch, [0, 5, -1.5], [8.6, 2.4, -0.8]], engine.clock.time + 0.3, 3);
    }
    engine.clock.playing = true;
  }

  const guard = () => engine.generation;
  const stale = (gen) => gen !== engine.generation;

  // --- Phases ---
  function showIntro() {
    hud.setMission(meta.title, 'Stop Glitch from tampering with packages — using fingerprints.');
    objectives();
    hud.say([
      { speaker: 'Narrator', text: `The factory ships orders across town on this conveyor. Today's order: "${ORDER}".` },
      { speaker: 'Glitch', text: 'Hehehe. Conveyors are MY playground.' },
    ]);
    hud.setActions([{ label: 'Ship the gold order', primary: true, onClick: () => shipRun('naked') }]);
  }

  function showCollisionGame() {
    S.phase = 'collision';
    const target = toyHash('LISTEN');
    hud.say([
      { speaker: 'Glitch', text: 'Fine! Then I will CRAFT a different message with the SAME toy fingerprint. Help me, kid — professional curiosity.' },
      { speaker: 'Narrator', text: `The toy fingerprint of "LISTEN" is ${target}. Which other word gets the same fingerprint?` },
    ]);
    const tryWord = (word, btn) => {
      const h = toyHash(word);
      if (h === target) {
        S.collisionFound = true;
        S.objectives.collision = true;
        objectives();
        btn.classList.add('correct');
        engine.schedule(0, EV.HASHED, { algo: 'toy', input: word, digest: h, collision: true });
        engine.step();
        hud.say([
          { speaker: 'Narrator', text: `"LISTEN" → ${target} and "SILENT" → ${h}. COLLISION! The toy machine just adds letter values, so order never matters.` },
          { speaker: 'Glitch', text: 'So I can swap any package for an anagram and the pigeon math still agrees. Delicious.' },
        ]);
        hud.setActions([{ label: 'Upgrade to SHA-256', primary: true, onClick: showShaPlayground }]);
      } else {
        btn.classList.add('wrong');
        hud.say([{ speaker: 'Narrator', text: `"${word}" → ${h}. Not ${target}. Hint: the toy machine only ADDS letters — rearranging changes nothing.` }]);
      }
    };
    hud.setActions(['SILENT', 'LOUDLY', 'LISTED'].map((w) => ({ label: w, onClick: (btn) => tryWord(w, btn) })));
  }

  function showShaPlayground() {
    S.phase = 'sha';
    S.machine = 'sha';
    board.userData.update([{ text: 'SHA-256 ONLINE', color: '#58d68d' }, 'real Web Crypto']);

    const wrap = document.createElement('div');
    wrap.className = 'shift-control model-panel';
    const label = document.createElement('label');
    label.textContent = 'Type anything — watch the real SHA-256 fingerprint:';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = 'LISTEN';
    input.maxLength = 60;
    input.setAttribute('aria-label', 'Text to hash with SHA-256');
    const out = document.createElement('div');
    out.className = 'readout';
    const note = document.createElement('div');
    note.className = 'model-note';
    note.textContent = 'REAL CRYPTOGRAPHIC OPERATION — SHA-256 via Web Crypto. Any input, always 64 hex characters. One changed letter rewrites the whole fingerprint (avalanche).';

    let seq = 0;
    const refresh = async () => {
      const mySeq = ++seq;
      const gen = guard();
      const text = input.value;
      const hex = await sha256Hex(text);
      if (stale(gen) || mySeq !== seq) return;
      out.replaceChildren(
        ...[`"${text.slice(0, 24)}" →`, hex.slice(0, 32), hex.slice(32)].map((t) => {
          const d = document.createElement('div');
          d.textContent = t;
          return d;
        }),
      );
    };
    input.addEventListener('input', refresh);
    refresh();
    wrap.append(label, input, out, note);

    hud.say([
      { speaker: 'Narrator', text: 'The upgraded machine runs REAL SHA-256. Try it: hash the same text twice (same result), then change one letter (completely different result). "SILENT" no longer matches "LISTEN".' },
    ]);
    hud.setActions([
      { element: wrap },
      {
        label: 'Ship with SHA-256 & pigeon',
        primary: true,
        onClick: async () => {
          const gen = guard();
          S.sha.order = await sha256Hex(ORDER);
          S.sha.tampered = await sha256Hex(TAMPERED);
          if (stale(gen)) return;
          engine.schedule(0, EV.HASHED, { algo: 'sha', input: ORDER, digest: shaSnip(S.sha.order) });
          shipRun('sha', { pigeonFlies: true });
        },
      },
    ]);
  }

  function showQuizzes() {
    S.phase = 'quiz';
    hud.say([{ speaker: 'Narrator', text: 'Question 1: when does a fingerprint actually protect a package?' }]);
    const wrong = (msg) => hud.say([{ speaker: 'Narrator', text: msg }]);
    hud.setActions([
      { label: "When it's 64 characters long", onClick: () => wrong('Length is not the issue — Glitch replaced a perfectly long digest.') },
      {
        label: "When it travels where the attacker can't swap it",
        onClick: () => {
          S.objectives.channel = true;
          objectives();
          hud.say([
            { speaker: 'Narrator', text: 'Right! The math only vouches for whatever digest you TRUST. Question 2: Robin wants to READ a hidden message. Can the fingerprint machine help her?' },
          ]);
          hud.setActions([
            { label: 'Yes — run it backwards with the right key', onClick: () => wrong('There is no key and no backwards. Hashing is one-way.') },
            {
              label: "No — fingerprints can't be run backwards; hiding things is encryption's job",
              onClick: () => {
                hud.say([
                  { speaker: 'Narrator', text: 'Exactly. Hashing identifies, encryption hides, and signatures (Mission 7) prove who. Fancy a bonus before you go?' },
                ]);
                showFinish();
              },
            },
            { label: 'Yes — the message is stored inside the fingerprint', onClick: () => wrong('A 5-word order and a 500-page book both become 64 characters — nothing fits "inside".') },
          ]);
        },
      },
      { label: "When it's kept secret from everyone", onClick: () => wrong('Fingerprints can be public — the pigeon shows hers to anyone. The point is Glitch cannot REPLACE it.') },
    ]);
  }

  function showFinish() {
    const huntBtn = (bits) => ({
      label: `Bonus: ${bits}-bit collision hunt`,
      onClick: async (btn) => {
        btn.disabled = true;
        const gen = guard();
        hud.say([{ speaker: 'Narrator', text: `Hunting two different texts whose SHA-256 starts with the same ${bits} bits…` }]);
        const seen = new Map();
        let attempts = 0;
        let found = null;
        while (attempts < 8000 && !found) {
          attempts++;
          const s = `pkg-${Math.random().toString(36).slice(2, 9)}`;
          const v = await truncatedSha256Bits(s, bits);
          if (stale(gen)) return;
          if (seen.has(v) && seen.get(v) !== s) found = [seen.get(v), s, v];
          seen.set(v, s);
        }
        btn.disabled = false;
        if (!found) return;
        const estimate = Math.round(1.25 * Math.sqrt(2 ** bits));
        engine.schedule(0, EV.HASHED, { algo: 'sha-truncated', bits, attempts });
        engine.step();
        hud.say([
          { speaker: 'Narrator', text: `Found after ${attempts} real hashes: "${found[0]}" and "${found[1]}" share their first ${bits} bits. The birthday effect predicts ≈ ${estimate} tries — far fewer than ${2 ** bits}. Full SHA-256 has 256 bits, so collisions exist but nobody has ever found one.` },
        ]);
      },
    });
    hud.setActions([
      huntBtn(8),
      huntBtn(12),
      huntBtn(16),
      {
        label: 'Finish the mission',
        primary: true,
        onClick: () => {
          engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm04' });
          engine.step();
        },
      },
    ]);
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.HASHED:
        if (ev.data.algo === 'toy') {
          timeline.add(ev.at, ev.data.collision
            ? `TOY COLLISION: "${ev.data.input}" → ${ev.data.digest}`
            : `Toy digest of order: ${ev.data.digest}`);
          board.userData.update(['TOY MACHINE', `digest: ${ev.data.digest}`, { text: 'sum of letters % 256', color: '#9fd0ff' }]);
        } else if (ev.data.algo === 'sha') {
          timeline.add(ev.at, `SHA-256 digest: ${ev.data.digest}`);
          board.userData.update(['SHA-256', ev.data.digest, { text: 'sent by pigeon', color: '#9fd0ff' }]);
        } else {
          timeline.add(ev.at, `Truncated collision found: ${ev.data.bits} bits, ${ev.data.attempts} tries`);
        }
        break;

      case EV.MESSAGE_SENT:
        timeline.add(ev.at, `Package shipped: "${ORDER}"`);
        mover.move(pack, [[-7, 0.6, 0], [7, 0.6, 0]], ev.at, TRIP);
        hud.say([{ speaker: 'Narrator', text: 'The package rides the conveyor…' }]);
        break;

      case EV.INTERCEPTED: {
        const { run } = ev.data;
        mover.move(glitch, [glitchHome, [0.5, 0, 0.9]], ev.at, 0.5);
        mover.move(glitch, [[0.5, 0, 0.9], glitchHome], ev.at + 1.1, 0.5);
        pack.userData.box.material.color.set(0x8a4fc7);
        if (run === 'spoof') {
          timeline.add(ev.at, 'Glitch rewrote the package AND its attached digest');
          hud.say([{ speaker: 'Glitch', text: `New text: "${TAMPERED}". New fingerprint: ${shaSnip(S.sha.tampered)}. Both mine now — the digest rode MY conveyor.` }]);
        } else {
          timeline.add(ev.at, `Glitch rewrote the package: "${TAMPERED}"`);
          hud.say([{ speaker: 'Glitch', text: `A little edit… "${TAMPERED}". Much better.` }]);
        }
        break;
      }

      case EV.DELIVERED: {
        const { run } = ev.data;
        engine.clock.playing = false;
        if (run === 'naked') {
          timeline.add(ev.at, 'Robin accepted the package — no way to check');
          hud.say([
            { speaker: 'Robin', text: `"${TAMPERED}" — alright, 99 gold to Glitch it is!` },
            { speaker: 'Narrator', text: 'Robin had NO way to notice the change. She needs a reference fingerprint of the original — delivered somewhere Glitch cannot reach.' },
          ]);
          hud.setActions([
            {
              label: 'Install the toy fingerprint machine & ship again',
              primary: true,
              onClick: () => {
                S.machine = 'toy';
                machine.visible = true;
                machineLabel.visible = true;
                const digest = toyHash(ORDER);
                engine.schedule(0, EV.HASHED, { algo: 'toy', digest });
                shipRun('toy', { pigeonFlies: true });
              },
            },
          ]);
        } else if (run === 'toy') {
          const got = toyHash(TAMPERED);
          const expected = toyHash(ORDER);
          engine.schedule(0, EV.VERIFIED, { ok: got === expected, got, expected, algo: 'toy' });
          engine.step();
        } else if (run === 'sha') {
          engine.schedule(0, EV.VERIFIED, { ok: false, algo: 'sha' });
          engine.step();
        } else if (run === 'spoof') {
          engine.schedule(0, EV.VERIFIED, { ok: true, algo: 'sha', spoofed: true });
          engine.step();
        }
        break;
      }

      case EV.VERIFIED: {
        const { ok, got, expected, algo, spoofed } = ev.data;
        if (!ok) {
          S.objectives.caught = true;
          objectives();
          timeline.add(ev.at, algo === 'toy'
            ? `MISMATCH: package ${got} ≠ pigeon ${expected} — rejected`
            : 'MISMATCH: SHA-256 differs from pigeon copy — rejected');
          board.userData.update([{ text: 'MISMATCH!', color: '#ff6b6b' }, 'package rejected']);
          if (algo === 'toy') {
            hud.say([
              { speaker: 'Robin', text: `The pigeon says ${expected}, the package hashes to ${got}. TAMPERED! Into the red bin.` },
              { speaker: 'Narrator', text: 'Caught! The trusted reference digest exposed the change.' },
            ]);
            hud.setActions([{ label: "Hear Glitch's counter-plan", primary: true, onClick: showCollisionGame }]);
          } else {
            hud.say([
              { speaker: 'Robin', text: 'SHA-256 mismatch — rejected! And no, Glitch, anagrams will not help you here.' },
              { speaker: 'Narrator', text: 'With SHA-256, even "SILENT"/"LISTEN" tricks fail — any change rewrites the fingerprint.' },
            ]);
            hud.setActions([
              {
                label: "Let Glitch try his last trick",
                primary: true,
                onClick: async () => {
                  const gen = guard();
                  S.sha.tampered = S.sha.tampered ?? (await sha256Hex(TAMPERED));
                  if (stale(gen)) return;
                  hud.say([
                    { speaker: 'Glitch', text: 'No pigeon this time! Tape the fingerprint TO the package. Same conveyor. My conveyor.' },
                  ]);
                  shipRun('spoof', { pigeonFlies: false });
                },
              },
            ]);
          }
        } else if (spoofed) {
          timeline.add(ev.at, 'Digest "matches" — but Glitch wrote both. Robin fooled.');
          board.userData.update([{ text: 'MATCH ✓ (?!)', color: '#ffc83d' }, 'both were replaced']);
          hud.say([
            { speaker: 'Robin', text: `Text and fingerprint agree… "${TAMPERED}". Paying Glitch!` },
            { speaker: 'Narrator', text: 'The math checked out — and lied. Glitch replaced BOTH the message and the digest. A bare hash proves nothing when the attacker controls both. The reference must travel a channel the attacker cannot touch — or be sealed with a signature (Mission 7).' },
          ]);
          hud.setActions([{ label: 'Got it — quiz me', primary: true, onClick: showQuizzes }]);
        }
        break;
      }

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
    hud.say([
      { speaker: 'Narrator', text: 'This mission computes REAL SHA-256 digests with Web Crypto, which your browser does not provide here. Please use a modern browser over HTTPS or localhost.' },
    ]);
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

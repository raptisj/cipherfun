import { EV } from '../core/events.js';
import { caesar, caesarDecrypt } from '../crypto/toy.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm01',
  title: 'M01 — The Secret Message',
  minutes: '3–5 min',
  concepts: [
    'Plaintext vs ciphertext',
    'Encryption needs a key',
    'Brute force: trying every key',
    'A small keyspace (26 shifts) is weak',
    'Encoding is not encryption',
  ],
};

const PLAINTEXT = 'MEET AT THE OLD BRIDGE AT NOON';
const TRIP_SECONDS = 6;
const GUESS_GAP = 0.35;

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  // --- Authoritative mission state (plain data) ---
  const S = {
    phase: 'intro',
    shift: 7,
    ciphertext: null,
    eveKnows: [],
    cracked: false,
    prediction: null,
    objectives: { delivered: false, encrypted: false, explained: false },
  };
  engine.state = S;

  // --- Scene ---
  const root = world.root;
  root.add(assets.ground(34, 20));
  root.add(assets.road(17.5));

  const houseA = assets.house(0x4f83cc, 'Alice');
  houseA.position.set(-9, 0, -3.2);
  const houseB = assets.house(0xe0923c, 'Bob');
  houseB.position.set(9, 0, -3.2);
  root.add(houseA, houseB);

  for (const [x, z] of [[-4, -5], [3, -6], [12, 3], [-12, 4], [6, 5.5]]) {
    const t = assets.tree();
    t.position.set(x, 0, z);
    root.add(t);
  }

  const eveHome = [0, 0, 3.4];
  const eve = assets.spy();
  eve.position.set(...eveHome);
  const hideBush = assets.bush();
  hideBush.position.set(1.4, 0, 3.6);
  root.add(eve, hideBush);

  const courier = assets.courier();
  const courierStart = [-8, 0, -1.6];
  courier.position.set(...courierStart);
  root.add(courier);

  const wheel = assets.cipherWheel();
  wheel.position.set(-5.2, 0, 2.6);
  root.add(wheel);
  const wheelLabel = assets.makeLabel('Cipher wheel');
  wheelLabel.position.set(-5.2, 2.2, 2.6);
  root.add(wheelLabel);

  let carried = null;
  let carriedKind = null;
  function setCarried(kind) {
    if (carried) courier.remove(carried);
    carried = null;
    carriedKind = kind;
    if (kind === 'letter') carried = assets.letter();
    if (kind === 'box') {
      carried = assets.lockedBox();
      carried.scale.setScalar(0.8);
    }
    if (carried) {
      carried.position.set(0.45, 1.0, 0.25);
      courier.add(carried);
    }
  }

  // --- Inspector wiring (dynamic: evaluated at click time) ---
  houseA.userData.inspect = () => ({
    title: 'Alice (sender)',
    rows: [
      { k: 'Wants to send', v: `"${PLAINTEXT}"` },
      { k: 'Key (shift)', v: S.phase === 'intro' || S.phase === 'plain' ? 'none yet' : `${S.shift}` },
    ],
    note: 'Alice can always read her own message — she wrote it.',
  });
  houseB.userData.inspect = () => ({
    title: 'Bob (receiver)',
    rows: [
      { k: 'Knows the shift?', v: S.phase === 'intro' || S.phase === 'plain' ? 'no key agreed yet' : `yes — shift ${S.shift}` },
    ],
    note: 'Alice told Bob the shift in person last week. How to share keys safely over a distance is a later mission!',
  });
  eve.userData.inspect = () => ({
    title: 'Eve (spy)',
    rows: [
      { k: 'Capability', v: 'copies anything the courier carries' },
      { k: 'Knows', v: S.eveKnows.length ? S.eveKnows.join(' • ') : 'nothing yet' },
    ],
    note: 'This panel shows only what Eve actually learned — not what you, the all-seeing player, know.',
  });
  courier.userData.inspect = () => ({
    title: 'Courier',
    rows: [
      {
        k: 'Carrying',
        v: !carried
          ? 'nothing'
          : carriedKind === 'box'
            ? `a locked box: "${S.ciphertext}"`
            : `an open letter: "${PLAINTEXT}"`,
      },
    ],
    note: 'An open letter can be read by anyone who grabs it. A locked box hides the words inside.',
  });
  wheel.userData.inspect = () => ({
    title: 'Cipher wheel',
    badge: { text: 'TOY ALGORITHM — intentionally weak', kind: 'toy' },
    rows: [
      { k: 'What it does', v: 'shifts each letter A–Z forward by the key' },
      { k: 'Possible keys', v: '26 (shift 0–25)' },
      { k: 'Current shift', v: `${S.shift}` },
    ],
    note: 'Scrambling with a SECRET key is encryption. Just changing format (like A→1, B→2) with no secret is encoding — anyone can undo it.',
  });

  // --- HUD helpers ---
  function objectives() {
    hud.setObjectives([
      { text: 'Deliver the message', done: S.objectives.delivered },
      { text: 'Hide it from Eve', done: S.objectives.encrypted },
      { text: 'Explain the weakness', done: S.objectives.explained },
    ]);
  }

  function sendMessage(encrypted) {
    courier.position.set(...courierStart);
    mover.clearFor(courier);
    setCarried(encrypted ? 'box' : 'letter');
    hud.setActions([]);
    if (encrypted) {
      S.ciphertext = caesar(PLAINTEXT, S.shift);
      engine.schedule(0, EV.ENCRYPTED, { shift: S.shift, ciphertext: S.ciphertext });
    }
    engine.schedule(0.3, EV.MESSAGE_SENT, { encrypted });
    engine.schedule(0.3 + TRIP_SECONDS * 0.5, EV.INTERCEPTED, { encrypted });
    engine.schedule(0.3 + TRIP_SECONDS, EV.DELIVERED, { encrypted });
    if (encrypted) engine.schedule(1.0 + TRIP_SECONDS, EV.DECRYPTED, { shift: S.shift });
    engine.clock.playing = true;
  }

  function startBruteForce() {
    hud.setActions([]);
    S.phase = 'bruteforce';
    for (let k = 0; k < 26; k++) {
      engine.schedule(0.4 + k * GUESS_GAP, EV.GUESS_BATCH, {
        shift: k,
        candidate: caesarDecrypt(S.ciphertext, k),
        hit: caesarDecrypt(S.ciphertext, k) === PLAINTEXT,
      });
    }
    engine.schedule(0.9 + 26 * GUESS_GAP, EV.CRACKED, { shift: S.shift });
    engine.clock.playing = true;
  }

  // --- Phase UI ---
  const crackLines = [];
  let hitLine = null;

  function showIntro() {
    hud.setMission(meta.title, 'Get a secret message from Alice to Bob — past Eve the spy.');
    objectives();
    hud.say([
      { speaker: 'Alice', text: `I need to tell Bob: "${PLAINTEXT}".` },
      { speaker: 'Narrator', text: 'Eve the spy is hiding by the road, copying everything the courier carries. Click anyone to inspect them.' },
    ]);
    hud.setActions([
      {
        label: 'Send the letter as-is',
        primary: true,
        onClick: () => {
          S.phase = 'plain';
          sendMessage(false);
        },
      },
    ]);
  }

  function showCipherControls() {
    S.phase = 'cipher';
    const wrap = document.createElement('div');
    wrap.className = 'shift-control';
    const label = document.createElement('label');
    label.textContent = `Cipher wheel — choose a secret shift: ${S.shift}`;
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '1';
    slider.max = '25';
    slider.value = String(S.shift);
    slider.setAttribute('aria-label', 'Caesar shift amount');
    const preview = document.createElement('div');
    preview.className = 'preview';
    const updatePreview = () => {
      S.shift = Number(slider.value);
      label.textContent = `Cipher wheel — choose a secret shift: ${S.shift}`;
      preview.textContent = `${PLAINTEXT} → ${caesar(PLAINTEXT, S.shift)}`;
      wheel.userData.innerDisc.rotation.y = (S.shift / 26) * Math.PI * 2;
    };
    slider.addEventListener('input', updatePreview);
    updatePreview();
    wrap.append(label, slider, preview);

    hud.say([
      { speaker: 'Narrator', text: 'The cipher wheel turns readable PLAINTEXT into scrambled CIPHERTEXT. Bob knows the shift, so he can turn it back.' },
    ]);
    hud.setActions([
      { element: wrap },
      {
        label: 'Send encrypted letter',
        primary: true,
        onClick: () => sendMessage(true),
      },
    ]);
  }

  function showPrediction() {
    S.phase = 'predict';
    hud.say([
      { speaker: 'Narrator', text: 'Eve kept her copy of the scrambled letter. Predict: can she figure out the message without knowing your shift?' },
    ]);
    hud.setActions([
      {
        label: 'No — it looks like nonsense',
        onClick: () => {
          S.prediction = 'safe';
          startBruteForce();
        },
      },
      {
        label: 'Yes — she can try every key',
        onClick: () => {
          S.prediction = 'crackable';
          startBruteForce();
        },
      },
    ]);
  }

  function showQuiz() {
    S.phase = 'quiz';
    hud.say([{ speaker: 'Narrator', text: 'Why could Eve crack the cipher wheel?' }]);
    const wrong = (btn, msg) => {
      btn.classList.add('wrong');
      hud.say([
        { speaker: 'Narrator', text: msg },
        { speaker: 'Narrator', text: 'Look at the timeline: what did Eve actually do, step by step?' },
      ]);
    };
    hud.setActions([
      {
        label: 'She broke the lock open by force',
        onClick: (btn) => wrong(btn, 'Not quite — Eve never broke anything. She only read her copy.'),
      },
      {
        label: 'There are only 26 keys, so she tried them all',
        onClick: () => {
          S.objectives.explained = true;
          objectives();
          engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm01' });
          engine.step();
        },
      },
      {
        label: 'The courier secretly works for Eve',
        onClick: (btn) => wrong(btn, 'No — the courier is honest. Eve copied the box on the road.'),
      },
    ]);
  }

  // --- Event reactions (animation + narration are projections of events) ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.ENCRYPTED:
        timeline.add(ev.at, `Encrypted with shift ${ev.data.shift}`);
        break;

      case EV.MESSAGE_SENT:
        timeline.add(ev.at, ev.data.encrypted ? 'Locked box sent' : 'Open letter sent');
        mover.move(
          courier,
          [courierStart, [-8, 0, 0], [8, 0, 0], [8, 0, -1.6]],
          ev.at + 0,
          TRIP_SECONDS,
        );
        hud.say([{ speaker: 'Narrator', text: 'The courier is on the road…' }]);
        break;

      case EV.INTERCEPTED: {
        mover.move(eve, [eveHome, [eve.position.x, 0, 1.1]], ev.at, 0.6);
        mover.move(eve, [[eve.position.x, 0, 1.1], eveHome], ev.at + 1.2, 0.6);
        if (ev.data.encrypted) {
          S.eveKnows.push(`ciphertext "${S.ciphertext}"`);
          timeline.add(ev.at, 'Eve copied the box — unreadable!');
          hud.say([{ speaker: 'Eve', text: `I copied it… but it just says "${S.ciphertext}"?! Gibberish!` }]);
        } else {
          S.eveKnows.push(`plaintext "${PLAINTEXT}"`);
          timeline.add(ev.at, 'Eve read the letter!');
          hud.say([{ speaker: 'Eve', text: `Ha! It says "${PLAINTEXT}". Thanks for sharing!` }]);
        }
        break;
      }

      case EV.DELIVERED:
        timeline.add(ev.at, 'Delivered to Bob');
        S.objectives.delivered = true;
        if (!ev.data.encrypted) {
          objectives();
          engine.clock.playing = false;
          hud.say([
            { speaker: 'Bob', text: 'Got your message, Alice!' },
            { speaker: 'Narrator', text: 'Delivered — but Eve read every word. An open letter is PLAINTEXT: readable by anyone who grabs it.' },
          ]);
          hud.setActions([
            { label: 'Try the cipher wheel', primary: true, onClick: showCipherControls },
          ]);
        }
        break;

      case EV.DECRYPTED:
        timeline.add(ev.at, `Bob decrypted with shift ${ev.data.shift}`);
        S.objectives.encrypted = true;
        objectives();
        engine.clock.playing = false;
        hud.say([
          { speaker: 'Bob', text: `I turned the wheel back by ${ev.data.shift}… "${PLAINTEXT}". Perfect!` },
          { speaker: 'Narrator', text: 'Eve only saw gibberish this time. But she kept her copy…' },
        ]);
        hud.setActions([
          { label: 'Continue', primary: true, onClick: showPrediction },
        ]);
        break;

      case EV.GUESS_BATCH: {
        const { shift, candidate, hit } = ev.data;
        crackLines.push({ shift, candidate, hit });
        while (crackLines.length > 6) crackLines.shift();
        const shown = hitLine && !crackLines.includes(hitLine) ? [hitLine, ...crackLines] : crackLines;
        if (hit) hitLine = crackLines[crackLines.length - 1];
        const box = document.createElement('div');
        const head = document.createElement('p');
        head.style.margin = '2px 0';
        const sp = document.createElement('span');
        sp.className = 'speaker';
        sp.textContent = 'Eve: ';
        head.append(sp, 'I\'ll just try every shift, one by one…');
        box.append(head);
        for (const line of shown) {
          const p = document.createElement('p');
          p.className = 'crack-line' + (line.hit ? ' crack-hit' : '');
          p.style.margin = '1px 0';
          p.textContent = `shift ${String(line.shift).padStart(2)} → ${line.candidate.slice(0, 30)}${line.hit ? '  ← readable!' : ''}`;
          box.append(p);
        }
        hud.say(box);
        if (hit) timeline.add(ev.at, `Eve's guess ${shift} looks readable`);
        break;
      }

      case EV.CRACKED: {
        S.cracked = true;
        S.eveKnows.push(`cracked it — shift ${ev.data.shift}`);
        timeline.add(ev.at, 'Eve cracked the cipher');
        engine.clock.playing = false;
        const verdict =
          S.prediction === 'crackable'
            ? 'You predicted it! With only 26 possible keys, trying all of them takes seconds.'
            : 'Surprise! Scrambled is not the same as safe: with only 26 possible keys, Eve just tried them all.';
        hud.say([
          { speaker: 'Eve', text: `Shift ${ev.data.shift}! "${PLAINTEXT}". Got you.` },
          { speaker: 'Narrator', text: verdict },
        ]);
        hud.setActions([
          { label: 'So why was it crackable?', primary: true, onClick: showQuiz },
        ]);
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
  showIntro();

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

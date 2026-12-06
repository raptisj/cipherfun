import { EV } from '../core/events.js';
import { seededRng } from '../core/rng.js';
import {
  keyspaceSize,
  avgCrackSeconds,
  successProbability,
  formatBig,
  humanDuration,
  formatProbability,
  SECONDS_PER_YEAR,
  UNIVERSE_AGE_YEARS,
} from '../crypto/attack-models.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm02',
  title: 'M02 — The Impossible Vault',
  minutes: '5–8 min',
  concepts: [
    'Keyspace: b bits means 2^b possible keys',
    'Every extra bit DOUBLES the attacker\'s work',
    'More robots help the attacker — but exponentials win',
    'Chance of success = guesses ÷ keyspace',
    'Key size is not enough: keys must be random (entropy)',
  ],
};

const CAT_NAMES = ['MITTENS', 'FLUFFY', 'WHISKERS', 'SHADOW', 'TIGER'];
const guessWord = (i) => `${CAT_NAMES[i % 5]}${1960 + (i % 60)}`;

const MODEL_NOTE =
  'MATHEMATICAL MODEL — estimated behavior at a hypothetical attacker speed, not measured '
  + 'hardware. Symmetric-style keys only: RSA key lengths are NOT comparable (RSA needs far '
  + 'longer keys for different mathematical reasons).';

const DURATIONS = [
  { label: '1 hour', seconds: 3600 },
  { label: '1 year', seconds: SECONDS_PER_YEAR },
  { label: '100 years', seconds: 100 * SECONDS_PER_YEAR },
  { label: 'the age of the universe', seconds: UNIVERSE_AGE_YEARS * SECONDS_PER_YEAR },
];

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  // Deterministic seeded secrets for the toy vaults (TOY scenario only).
  const rng = seededRng(20261206);
  const secretFor = (bits) => Math.floor(2 ** bits * (0.3 + 0.45 * rng()));
  const SECRETS = { toy4: secretFor(4), toy8: secretFor(8), toy16: secretFor(16), dict: 1800 };
  const RUNS = {
    toy4: { bits: 4, rate: 2, label: '4-bit vault' },
    toy8: { bits: 8, rate: 20, label: '8-bit vault' },
    toy16: { bits: 16, rate: 10000, label: '16-bit vault' },
    dict: { total: 2500, rate: 600, label: '"128-bit" vault' },
  };

  const S = {
    phase: 'intro',
    run: null,
    runStart: 0,
    bits: 4,
    rate: 2,
    robots: 1,
    cracked: [],
    modelBits: 64,
    modelRateExp: 12,
    modelDurationIdx: 2,
    objectives: { crackedToys: false, designed: false, entropy: false },
  };
  engine.state = S;

  // --- Scene ---
  const root = world.root;
  root.add(assets.ground(34, 20));

  const vault = assets.vault();
  vault.position.set(7.6, 0, 0);
  const vaultLabel = assets.makeLabel('Vault');
  vaultLabel.position.set(7.6, 4.4, 0);
  root.add(vault, vaultLabel);

  const fac = assets.factory();
  fac.position.set(-8.4, 0, -1.5);
  const facLabel = assets.makeLabel('Robot factory');
  facLabel.position.set(-8.4, 4.1, -1.5);
  root.add(fac, facLabel);

  const board = assets.textBoard(5);
  board.position.set(5.6, 1.5, -4.2);
  board.rotation.y = -0.22;
  root.add(board);
  const updateBoard = board.userData.update;
  updateBoard(['READY', 'keys: 16', 'guesses: 0']);

  for (const [x, z] of [[-12, 4], [-2, 6], [11, 5], [-13, -5]]) {
    const t = assets.tree();
    t.position.set(x, 0, z);
    root.add(t);
  }

  const robots = [];
  function spawnRobots(count, color) {
    for (let i = 0; i < count; i++) {
      const r = assets.robot(color);
      const n = robots.length;
      const row = Math.floor(n / 6);
      const col = n % 6;
      r.position.set(-4.4 - row * 1.2, 0, -3 + col * 1.2);
      r.rotation.y = Math.PI / 2;
      r.userData.inspect = robotInspect;
      robots.push(r);
      root.add(r);
    }
  }
  const leadRobot = assets.robot(0x58a6d6);
  leadRobot.position.set(4.9, 0, 0);
  leadRobot.rotation.y = Math.PI / 2;
  root.add(leadRobot);
  robots.push(leadRobot);

  // --- Inspector (dynamic) ---
  const robotInspect = () => ({
    title: 'Guessing robot',
    badge: { text: 'TOY ALGORITHM — intentionally weak vaults', kind: 'toy' },
    rows: [
      { k: 'Fleet size', v: `${S.robots} robot${S.robots > 1 ? 's' : ''}` },
      { k: 'Combined speed', v: `${S.rate.toLocaleString('en-US')} guesses/sec` },
      { k: 'Strategy', v: S.run === 'dict' ? 'predictable keys first (pet names + years)' : 'try every key, one by one' },
    ],
    note: 'Robots never get bored. The only question is how long the full search takes.',
  });
  leadRobot.userData.inspect = robotInspect;

  vault.userData.inspect = () => ({
    title: 'The vault',
    badge:
      S.phase === 'model' || S.phase === 'challenge'
        ? { text: 'MATHEMATICAL MODEL — estimated behavior', kind: '' }
        : { text: 'TOY ALGORITHM — intentionally weak', kind: 'toy' },
    rows: [
      { k: 'Key size', v: S.phase === 'model' || S.phase === 'challenge' ? `${S.modelBits} bits` : `${S.bits} bits` },
      {
        k: 'Possible keys',
        v: formatBig(keyspaceSize(S.phase === 'model' || S.phase === 'challenge' ? S.modelBits : S.bits)),
      },
      { k: 'Cracked so far', v: S.cracked.length ? S.cracked.join(', ') : 'none yet' },
    ],
    note: 'The secret combination lives in the simulation, never on the screen — until a robot finds it.',
  });

  fac.userData.inspect = () => ({
    title: 'Robot factory',
    rows: [
      { k: 'Robots built', v: `${S.robots}` },
      { k: 'Guessing speed', v: `${S.rate.toLocaleString('en-US')} guesses/sec` },
    ],
    note: 'Attackers can always add hardware. Defenders answer with more BITS, not more guards.',
  });

  board.userData.inspect = () => ({
    title: 'Attack monitor',
    rows: [{ k: 'Shows', v: 'live guess counter for the current attack' }],
  });

  // --- Helpers ---
  function objectives() {
    hud.setObjectives([
      { text: 'Crack the toy vaults', done: S.objectives.crackedToys },
      { text: 'Design a 100-year vault', done: S.objectives.designed },
      { text: 'Spot the fake-strong key', done: S.objectives.entropy },
    ]);
  }

  function runCrack(runId) {
    const cfg = RUNS[runId];
    const total = cfg.total ?? keyspaceSize(cfg.bits);
    const secret = SECRETS[runId];
    const crackTime = (secret + 1) / cfg.rate;
    S.run = runId;
    S.runStart = engine.clock.time;
    if (cfg.bits) S.bits = cfg.bits;
    S.rate = cfg.rate;
    hud.setActions([]);
    const interval = Math.max(0.35, crackTime / 10);
    for (let t = interval; t < crackTime; t += interval) {
      engine.schedule(t, EV.GUESS_BATCH, { run: runId, attempts: Math.floor(cfg.rate * t), total });
    }
    engine.schedule(crackTime, EV.CRACKED, { run: runId, attempts: secret + 1, total, crackTime });
    engine.clock.playing = true;
  }

  // --- Model panel UI ---
  function modelPanel({ rateLocked = null } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'shift-control model-panel';

    const bitsRow = document.createElement('div');
    bitsRow.className = 'bits-row';
    const bitButtons = [32, 64, 128, 256].map((b) => {
      const btn = document.createElement('button');
      btn.className = 'action';
      btn.textContent = `${b} bits`;
      btn.addEventListener('click', () => {
        S.modelBits = b;
        refresh();
      });
      bitsRow.append(btn);
      return { b, btn };
    });

    let rateLabel = null;
    let rateSlider = null;
    if (rateLocked === null) {
      rateLabel = document.createElement('label');
      rateSlider = document.createElement('input');
      rateSlider.type = 'range';
      rateSlider.min = '0';
      rateSlider.max = '18';
      rateSlider.step = '1';
      rateSlider.value = String(S.modelRateExp);
      rateSlider.setAttribute('aria-label', 'Hypothetical attacker guessing speed exponent');
      rateSlider.addEventListener('input', () => {
        S.modelRateExp = Number(rateSlider.value);
        refresh();
      });
    }

    const durLabel = document.createElement('label');
    durLabel.textContent = 'Attack duration: ';
    const durSelect = document.createElement('select');
    DURATIONS.forEach((d, i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = d.label;
      if (i === S.modelDurationIdx) o.selected = true;
      durSelect.append(o);
    });
    durSelect.addEventListener('change', () => {
      S.modelDurationIdx = Number(durSelect.value);
      refresh();
    });
    durLabel.append(durSelect);

    const readout = document.createElement('div');
    readout.className = 'readout';
    const note = document.createElement('div');
    note.className = 'model-note';
    note.textContent = MODEL_NOTE;

    function refresh() {
      const rate = rateLocked ?? 10 ** S.modelRateExp;
      const dur = DURATIONS[S.modelDurationIdx];
      const avg = avgCrackSeconds(S.modelBits, rate);
      const p = successProbability(S.modelBits, rate, dur.seconds);
      for (const { b, btn } of bitButtons) btn.classList.toggle('active', b === S.modelBits);
      if (rateLabel) {
        rateLabel.textContent = `Hypothetical attacker speed: 10^${S.modelRateExp} = ${formatBig(10 ** S.modelRateExp)} guesses/sec`;
      }
      readout.replaceChildren(
        ...[
          `Possible keys: 2^${S.modelBits} ≈ ${formatBig(keyspaceSize(S.modelBits))}`,
          `Average crack time: ${humanDuration(avg)}`,
          `Success chance within ${dur.label}: ${formatProbability(p)}`,
        ].map((t) => {
          const d = document.createElement('div');
          d.textContent = t;
          return d;
        }),
      );
      updateBoard([
        `${S.modelBits}-bit model`,
        { text: `keys: ${formatBig(keyspaceSize(S.modelBits))}`, color: '#9fd0ff' },
        { text: humanDuration(avg).split(' (')[0], color: '#9fd0ff' },
      ]);
    }

    if (rateLocked === null) wrap.append(bitsRow, rateLabel, rateSlider, durLabel, readout, note);
    else wrap.append(bitsRow, durLabel, readout, note);
    refresh();
    return wrap;
  }

  // --- Phases ---
  function showIntro() {
    hud.setMission(meta.title, 'Design a vault key that no robot army can guess.');
    objectives();
    hud.say([
      { speaker: 'Banker', text: 'Our new vault uses a 4-bit key — 16 possible combinations. Sounds like plenty, right?' },
      { speaker: 'Robo-Spy', text: 'Beep. Sixteen keys? I will simply try ALL of them.' },
    ]);
    hud.setActions([
      { label: 'Release Robo-Spy', primary: true, onClick: () => runCrack('toy4') },
    ]);
  }

  function showModel() {
    S.phase = 'model';
    hud.say([
      { speaker: 'Narrator', text: 'This is the whiteboard. Pick key bits, slide the attacker speed, and watch what 2^b does. Every extra bit DOUBLES the work.' },
    ]);
    hud.setActions([
      { element: modelPanel() },
      { label: 'Take the designer exam', primary: true, onClick: showExam },
    ]);
  }

  function showExam() {
    S.phase = 'exam';
    hud.say([
      { speaker: 'Narrator', text: 'Exam question: you add ONE bit to a key — say 64 bits becomes 65. What happens to the average cracking time?' },
    ]);
    const wrong = (msg) => hud.say([
      { speaker: 'Narrator', text: msg },
      { speaker: 'Narrator', text: 'Hint: 2^65 is exactly twice 2^64. Try again!' },
    ]);
    hud.setActions([
      { label: 'It goes up a tiny bit', onClick: () => wrong('More than that!') },
      {
        label: 'It doubles',
        onClick: () => {
          const a64 = avgCrackSeconds(64, 1e12);
          const a65 = avgCrackSeconds(65, 1e12);
          hud.say([
            { speaker: 'Narrator', text: `Exactly! At 10^12 guesses/sec: 64 bits ≈ ${humanDuration(a64)}, 65 bits ≈ ${humanDuration(a65)}. One bit, double the work — that is why keyspaces explode.` },
          ]);
          hud.setActions([
            { label: 'Start the design challenge', primary: true, onClick: showChallenge },
          ]);
        },
      },
      { label: 'Nothing changes', onClick: () => wrong('It definitely changes.') },
    ]);
  }

  function showChallenge() {
    S.phase = 'challenge';
    hud.say([
      { speaker: 'Banker', text: 'You are hired, kid! Design our real vault: it must stay safe for at least 100 YEARS against an attacker making 10^12 guesses every second. Pick the key size.' },
    ]);
    hud.setActions([
      { element: modelPanel({ rateLocked: 1e12 }) },
      {
        label: 'Run security test',
        primary: true,
        onClick: () => {
          const avg = avgCrackSeconds(S.modelBits, 1e12);
          const pass = avg >= 100 * SECONDS_PER_YEAR;
          engine.schedule(0, pass ? EV.VERIFIED : EV.ACCESS_DENIED, { bits: S.modelBits, avg });
          engine.step();
        },
      },
    ]);
  }

  function showTwist() {
    S.phase = 'twist';
    hud.say([
      { speaker: 'Banker', text: 'Small confession… I replaced your random key with my OWN 128-bit key. It spells my cat\'s name and my birth year. Easy to remember!' },
      { speaker: 'Robo-Spy', text: 'Beep. New plan: skip random guessing. Try PREDICTABLE keys first — pet names plus years.' },
    ]);
    hud.setActions([
      { label: 'Watch the dictionary attack', primary: true, onClick: () => runCrack('dict') },
    ]);
  }

  function showEntropyQuiz() {
    S.phase = 'entropyQuiz';
    hud.say([{ speaker: 'Narrator', text: 'Why did a "128-bit" key fall in seconds?' }]);
    const wrong = (msg) => hud.say([
      { speaker: 'Narrator', text: msg },
      { speaker: 'Narrator', text: 'Think about how many keys Robo-Spy actually had to try.' },
    ]);
    hud.setActions([
      {
        label: 'Even 128 bits is too few',
        onClick: () => wrong('No — a truly random 128-bit key would outlast the universe in this model.'),
      },
      {
        label: 'The key was predictable — low entropy',
        onClick: () => {
          S.objectives.entropy = true;
          objectives();
          engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm02' });
          engine.step();
        },
      },
      {
        label: 'Turbo robots can break any key',
        onClick: () => wrong('No — speed alone loses to exponentials. The shortcut was predictability.'),
      },
    ]);
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.GUESS_BATCH: {
        const { run, attempts, total } = ev.data;
        const elapsed = (ev.at - S.runStart).toFixed(1);
        if (run === 'dict') {
          updateBoard([
            RUNS.dict.label,
            { text: `trying ${guessWord(attempts)}`, color: '#ff8b6b' },
            `guesses: ${attempts.toLocaleString('en-US')}`,
            { text: `time: ${elapsed}s`, color: '#9fd0ff' },
          ]);
        } else {
          updateBoard([
            RUNS[run].label,
            `keys: ${total.toLocaleString('en-US')}`,
            `guesses: ${attempts.toLocaleString('en-US')}`,
            { text: `time: ${elapsed}s`, color: '#9fd0ff' },
          ]);
        }
        break;
      }

      case EV.CRACKED: {
        const { run, attempts, crackTime } = ev.data;
        engine.clock.playing = false;
        S.cracked.push(RUNS[run].label);
        timeline.add(ev.at, `${RUNS[run].label} cracked after ${attempts.toLocaleString('en-US')} guesses`);
        updateBoard([
          { text: 'CRACKED!', color: '#ff6b6b' },
          `${attempts.toLocaleString('en-US')} guesses`,
          { text: `in ${crackTime.toFixed(1)}s`, color: '#9fd0ff' },
        ]);

        if (run === 'toy4') {
          hud.say([
            { speaker: 'Robo-Spy', text: `Beep! Key found after ${attempts} guesses. Too easy.` },
            { speaker: 'Banker', text: 'Fine! EIGHT bits — 256 combinations!' },
            { speaker: 'Robo-Spy', text: 'Beep. Then I order nine friends from the factory.' },
          ]);
          hud.setActions([
            {
              label: 'Send in the robot squad (10 robots)',
              primary: true,
              onClick: () => {
                spawnRobots(9, 0x58a6d6);
                S.robots = 10;
                runCrack('toy8');
              },
            },
          ]);
        } else if (run === 'toy8') {
          hud.say([
            { speaker: 'Banker', text: 'SIXTEEN bits! 65,536 keys! Surely no robot—' },
            { speaker: 'Robo-Spy', text: 'Beep. Factory upgrade: 100 turbo robots. 10,000 guesses per second.' },
          ]);
          hud.setActions([
            {
              label: 'Upgrade the factory (100 turbo robots)',
              primary: true,
              onClick: () => {
                spawnRobots(20, 0xd9534f);
                S.robots = 100;
                runCrack('toy16');
              },
            },
          ]);
        } else if (run === 'toy16') {
          S.objectives.crackedToys = true;
          objectives();
          hud.say([
            { speaker: 'Banker', text: '32 bits then!? 64?! TWO HUNDRED AND FIFTY-SIX!?' },
            { speaker: 'Narrator', text: `Good instinct! But robots cannot demo that: even at 10,000 guesses/sec, 32 bits takes ≈ ${humanDuration(avgCrackSeconds(32, 10000))} on average — and 128 bits outlasts the universe. Time for math.` },
          ]);
          hud.setActions([
            { label: 'Open the math model', primary: true, onClick: showModel },
          ]);
        } else if (run === 'dict') {
          hud.say([
            { speaker: 'Robo-Spy', text: `Beep! ${guessWord(SECRETS.dict)}. Found among just ${RUNS.dict.total.toLocaleString('en-US')} LIKELY keys.` },
            { speaker: 'Narrator', text: 'The label said 128 bits, but the key lived in a tiny, predictable corner of the keyspace. Size on the box means nothing without randomness.' },
          ]);
          hud.setActions([
            { label: 'So what went wrong?', primary: true, onClick: showEntropyQuiz },
          ]);
        }
        break;
      }

      case EV.VERIFIED: {
        S.objectives.designed = true;
        objectives();
        timeline.add(ev.at, `Design approved: ${ev.data.bits}-bit key`);
        hud.say([
          { speaker: 'Banker', text: `A ${ev.data.bits}-bit key! Average crack time ${humanDuration(ev.data.avg)} — our grandchildren's grandchildren are safe.` },
        ]);
        hud.setActions([
          { label: 'One more thing…', primary: true, onClick: showTwist },
        ]);
        break;
      }

      case EV.ACCESS_DENIED: {
        timeline.add(ev.at, `Design rejected: ${ev.data.bits}-bit key`);
        hud.say([
          { speaker: 'Narrator', text: `Rejected: a ${ev.data.bits}-bit key falls in ${humanDuration(ev.data.avg)} on average — far short of 100 years. More bits!` },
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

import { EV } from '../core/events.js';
import {
  evaluateSecretDelivery,
  evaluateBankAccess,
  evaluatePasswordDb,
  evaluateFinalExam,
} from '../security/policies.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm08',
  title: 'M08 — Security Laboratory',
  minutes: '8–15 min',
  concepts: [
    'Security is a configuration, not a single gadget',
    'Confidentiality, identity and integrity are separate properties',
    'Least privilege and short lifetimes bound the damage of theft',
    'Password storage is judged by what a stolen copy reveals',
    'A system passes when EVERY invariant holds against the stated adversary',
  ],
};

const PRESETS = {
  delivery: {
    label: 'Secret delivery',
    evaluate: evaluateSecretDelivery,
    defaults: { lock: 'none', checkCertificate: false, sign: false },
    slots: [
      {
        key: 'lock',
        label: 'Lock on the message',
        options: [
          ['none', 'No lock (plaintext)'],
          ['caesar', 'Cipher wheel (26 keys)'],
          ['aes', 'Strongbox + shipped key'],
          ['public', "Recipient's public lock"],
        ],
      },
      { key: 'checkCertificate', label: "Check the lock's certificate", options: [[false, 'Off'], [true, 'On']] },
      { key: 'sign', label: 'Seal messages with a signature', options: [[false, 'Off'], [true, 'On']] },
    ],
  },
  bank: {
    label: 'Secure bank access',
    evaluate: evaluateBankAccess,
    defaults: { scope: 'full', lifetime: 3600, rotation: false },
    slots: [
      { key: 'scope', label: 'Pass scope', options: [['full', 'Full account powers'], ['read', 'balance:read only']] },
      { key: 'lifetime', label: 'Pass lifetime', options: [[3600, '1 simulated hour'], [60, '60 simulated seconds']] },
      { key: 'rotation', label: 'Envelope rotation', options: [[false, 'Off'], [true, 'On']] },
    ],
  },
  passwords: {
    label: 'Password vault',
    evaluate: evaluatePasswordDb,
    defaults: { storage: 'plaintext', rateLimit: false },
    slots: [
      {
        key: 'storage',
        label: 'Stored as',
        options: [
          ['plaintext', 'Readable text'],
          ['fast', 'Fast hash, no salt'],
          ['salted', 'Salt + fast hash'],
          ['slow', 'Salt + slow derivation'],
        ],
      },
      { key: 'rateLimit', label: 'Rate-limit the front door', options: [[false, 'Off'], [true, 'On']] },
    ],
  },
  final: {
    label: 'FINAL EXAM',
    evaluate: evaluateFinalExam,
    defaults: { lock: 'none', checkCertificate: false, sign: false, scope: 'full', lifetime: 3600 },
    slots: [
      {
        key: 'lock',
        label: 'Lock on the message',
        options: [
          ['none', 'No lock (plaintext)'],
          ['caesar', 'Cipher wheel (26 keys)'],
          ['aes', 'Strongbox + shipped key'],
          ['public', "Recipient's public lock"],
        ],
      },
      { key: 'checkCertificate', label: 'Check certificates', options: [[false, 'Off'], [true, 'On']] },
      { key: 'sign', label: 'Sign messages', options: [[false, 'Off'], [true, 'On']] },
      { key: 'scope', label: 'Pass scope', options: [['full', 'Full powers'], ['read', 'balance:read only']] },
      { key: 'lifetime', label: 'Pass lifetime', options: [[3600, '1 hour'], [60, '60 seconds']] },
    ],
  },
};

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  const S = {
    preset: 'delivery',
    config: { ...PRESETS.delivery.defaults },
    passed: { delivery: false, bank: false, passwords: false, final: false },
    completed: false,
  };
  engine.state = S;

  // --- Scene: every actor type from the campaign, on one stage ---
  const root = world.root;
  root.add(assets.ground(40, 24));
  root.add(assets.road(17));

  const sender = assets.house(0x4f83cc, 'Sender');
  sender.position.set(-11, 0, -2.5);
  const receiver = assets.house(0xe0923c, 'Receiver');
  receiver.position.set(11, 0, -2.5);
  const office = assets.castle(0x7b5b8f, 'Identity Office');
  office.position.set(0, 0, -7);
  office.scale.setScalar(0.8);
  root.add(sender, receiver, office);

  const adversaryHome = [0, 0, 3.4];
  const adversary = assets.spy();
  adversary.position.set(...adversaryHome);
  const advLabel = assets.makeLabel('The Adversary');
  advLabel.position.set(0, 2.5, 3.4);
  root.add(adversary, advLabel);

  const robots = [];
  for (let i = 0; i < 3; i++) {
    const r = assets.robot(0xd9534f);
    r.position.set(-2.2 + i * 1.3, 0, 5.6);
    root.add(r);
    robots.push(r);
  }

  const machine = assets.hashMachine();
  machine.scale.setScalar(0.7);
  machine.position.set(-6.5, 0, 3.8);
  const wheel = assets.cipherWheel();
  wheel.scale.setScalar(0.8);
  wheel.position.set(-8.6, 0, 3.8);
  const vaultProp = assets.vault();
  vaultProp.scale.setScalar(0.55);
  vaultProp.position.set(6.5, 0, 4.2);
  root.add(machine, wheel, vaultProp);

  const courier = assets.courier();
  courier.position.set(-9, 0, -1.2);
  root.add(courier);

  const board = assets.textBoard(5);
  board.position.set(8.2, 1.7, -5.6);
  board.rotation.y = -0.2;
  board.userData.update([{ text: 'SECURITY LAB', color: '#9fd0ff' }, 'configure & run']);
  root.add(board);

  adversary.userData.inspect = () => ({
    title: 'The Adversary (all capabilities on)',
    rows: [
      { k: 'Intercepts', v: 'every courier on every road' },
      { k: 'Swaps', v: 'public locks in transit' },
      { k: 'Steals', v: 'bearer passes and database copies' },
      { k: 'Computes', v: 'with a robot fleet (fast guessing)' },
    ],
    note: 'The lab assumes the worst. Your configuration must hold against ALL of this at once.',
  });
  board.userData.inspect = () => ({
    title: 'Lab verdict board',
    rows: [{ k: 'Shows', v: 'latest security-test result' }],
  });
  office.userData.inspect = () => ({
    title: 'Identity Office',
    rows: [{ k: 'Provides', v: 'certificates, passes and renewal envelopes — when your config uses them' }],
  });

  function objectives() {
    hud.setObjectives([
      { text: 'Pass: secret delivery', done: S.passed.delivery },
      { text: 'Pass: bank access', done: S.passed.bank },
      { text: 'Pass: password vault', done: S.passed.passwords },
    ]);
  }

  // --- Config panel ---
  function configPanel() {
    const preset = PRESETS[S.preset];
    const wrap = document.createElement('div');
    wrap.className = 'shift-control model-panel';

    const tabs = document.createElement('div');
    tabs.className = 'bits-row';
    for (const [id, p] of Object.entries(PRESETS)) {
      if (id === 'final' && !(S.passed.delivery && S.passed.bank && S.passed.passwords)) continue;
      const b = document.createElement('button');
      b.className = 'action' + (id === S.preset ? ' active' : '');
      b.textContent = p.label + (S.passed[id] ? ' ✓' : '');
      b.addEventListener('click', () => {
        S.preset = id;
        S.config = { ...PRESETS[id].config ?? PRESETS[id].defaults };
        showLab();
      });
      tabs.append(b);
    }
    wrap.append(tabs);

    for (const slot of preset.slots) {
      const label = document.createElement('label');
      label.textContent = `${slot.label}: `;
      const select = document.createElement('select');
      for (const [value, text] of slot.options) {
        const o = document.createElement('option');
        o.value = JSON.stringify(value);
        o.textContent = text;
        if (S.config[slot.key] === value) o.selected = true;
        select.append(o);
      }
      select.addEventListener('change', () => {
        S.config[slot.key] = JSON.parse(select.value);
      });
      label.append(select);
      wrap.append(label);
    }

    const note = document.createElement('div');
    note.className = 'model-note';
    note.textContent = 'Adversary: intercepts all traffic, swaps unverified locks, steals bearer passes and database copies, guesses with robots. Verdicts come from explicit invariants, not luck.';
    wrap.append(note);
    return wrap;
  }

  function showLab() {
    hud.say([
      { speaker: 'Narrator', text: S.completed
        ? 'Free experimentation — tweak anything, run anything.'
        : `Configure the "${PRESETS[S.preset].label}" scenario, then run the security test. All adversary powers are switched ON.` },
    ]);
    hud.setActions([
      { element: configPanel() },
      { label: 'Run security test', primary: true, onClick: runTest },
    ]);
  }

  function runTest() {
    hud.setActions([]);
    const preset = PRESETS[S.preset];
    const result = preset.evaluate(S.config);
    // Animate: courier crosses, adversary strikes, robots fidget — then verdict.
    courier.position.set(-9, 0, -1.2);
    mover.clearFor(courier);
    mover.move(courier, [[-9, 0, -1.2], [-9, 0, 0], [9, 0, 0], [9, 0, -1.2]], engine.clock.time + 0.2, 3);
    mover.move(adversary, [adversaryHome, [0, 0, 0.9]], engine.clock.time + 1.2, 0.5);
    mover.move(adversary, [[0, 0, 0.9], adversaryHome], engine.clock.time + 2.2, 0.5);
    engine.schedule(1.7, EV.INTERCEPTED, { preset: S.preset });
    engine.schedule(3.4, EV.VERIFIED, { preset: S.preset, result, config: { ...S.config } });
    engine.clock.playing = true;
  }

  function verdictSay(result) {
    const wrap = document.createElement('div');
    const head = document.createElement('p');
    head.style.margin = '4px 0';
    const sp = document.createElement('span');
    sp.className = 'speaker';
    sp.textContent = 'Lab: ';
    head.append(sp, result.pass ? 'ALL INVARIANTS HOLD. Configuration approved.' : 'Test failed — the adversary got through:');
    wrap.append(head);
    for (const inv of result.invariants) {
      const p = document.createElement('p');
      p.className = 'crack-line' + (inv.ok ? ' crack-hit' : '');
      p.style.margin = '2px 0';
      p.textContent = `${inv.ok ? '✓' : '✗'} ${inv.name} — ${inv.why}`;
      wrap.append(p);
    }
    hud.say(wrap);
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.INTERCEPTED:
        timeline.add(ev.at, 'The adversary strikes the test run');
        break;

      case EV.VERIFIED: {
        engine.clock.playing = false;
        const { preset, result } = ev.data;
        const okCount = result.invariants.filter((i) => i.ok).length;
        timeline.add(ev.at, `${PRESETS[preset].label}: ${okCount}/${result.invariants.length} invariants hold${result.pass ? ' — PASS' : ''}`);
        board.userData.update([
          PRESETS[preset].label.toUpperCase(),
          { text: result.pass ? 'PASS' : 'FAIL', color: result.pass ? '#58d68d' : '#ff6b6b' },
          `${okCount}/${result.invariants.length} invariants`,
        ]);
        verdictSay(result);

        if (result.pass && !S.passed[preset]) {
          S.passed[preset] = true;
          objectives();
          PRESETS[preset].config = { ...ev.data.config };
        }

        if (preset === 'final' && result.pass && !S.completed) {
          S.completed = true;
          hud.setActions([
            {
              label: 'Graduate from the laboratory',
              primary: true,
              onClick: () => {
                engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm08' });
                engine.step();
              },
            },
            { label: 'Keep experimenting', onClick: showLab },
          ]);
        } else {
          const allThree = S.passed.delivery && S.passed.bank && S.passed.passwords;
          const buttons = [{ label: result.pass ? 'Next scenario' : 'Adjust the configuration', primary: true, onClick: showLab }];
          if (allThree && !S.passed.final && S.preset !== 'final') {
            buttons.unshift({
              label: 'Enter the FINAL EXAM',
              primary: true,
              onClick: () => {
                S.preset = 'final';
                S.config = { ...PRESETS.final.defaults };
                hud.say([
                  { speaker: 'Narrator', text: 'Final exam: one courier, one thief, one eavesdropper, one impostor — all at once. Preserve confidentiality, verify the recipient, and keep access tiny and short.' },
                ]);
                showLab();
              },
            });
            buttons[1].primary = false;
          }
          hud.setActions(buttons);
        }
        break;
      }

      case EV.MISSION_COMPLETE:
        timeline.add(ev.at, 'Laboratory graduation!');
        hud.say(null);
        hud.clearActions();
        unsubscribe();
        onComplete(meta);
        break;
    }
  });

  // --- Start ---
  hud.setMission(meta.title, 'Configure systems that survive a fully armed adversary.');
  objectives();
  hud.say([
    { speaker: 'Narrator', text: 'Welcome to the lab. Every machine and villain from your eight missions is here. Three scenarios await — pass all of them to unlock the final exam. Everything stays unlocked afterwards for free play.' },
  ]);
  hud.setActions([{ label: 'Open the laboratory', primary: true, onClick: showLab }]);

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

import { EV } from '../core/events.js';
import {
  hasSubtle,
  toHex,
  generateAesKey,
  aesEncrypt,
  aesDecrypt,
  generateRsaKeyPair,
  rsaEncrypt,
  rsaDecrypt,
} from '../crypto/webcrypto.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm03',
  title: "M03 — The King's Secret Letter",
  minutes: '6–10 min',
  concepts: [
    'Symmetric encryption needs a shared secret key',
    'Shipping the key exposes it — the key exchange problem',
    'A public lock encrypts; only the private key decrypts',
    'Private keys never travel',
    'Encryption hides contents — it does NOT prove the sender',
  ],
};

const PLAN = 'THE EASTERN BRIDGE FALLS AT DAWN';
const BAIT = 'SEND THE GOLD WAGON TONIGHT';
const TRIP = 6;
const snip = (hex) => `${hex.slice(0, 16)}…`;

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  const S = {
    phase: 'intro',
    spyKnows: [],
    aesCtHex: null,
    rsaCtHex: null,
    prediction: null,
    objectives: { trap: false, delivered: false, quiz: false },
  };
  engine.state = S;

  // CryptoKey handles live outside engine state (separate registry).
  const keys = { aes: null, queen: null, impostor: null };

  // --- Scene ---
  const root = world.root;
  root.add(assets.ground(36, 22));
  root.add(assets.road(15));

  const castleW = assets.castle(0x4f83cc, 'King Aldric');
  castleW.position.set(-10, 0, -2.5);
  const castleE = assets.castle(0xb3543b, 'Queen Isolde');
  castleE.position.set(10, 0, -2.5);
  root.add(castleW, castleE);

  const shop = assets.workshop();
  shop.position.set(6, 0, 3.6);
  const shopLabel = assets.makeLabel('Lock workshop');
  shopLabel.position.set(6, 3.4, 3.6);
  root.add(shop, shopLabel);

  const spyHome = [-1, 0, 3.4];
  const spy = assets.spy();
  spy.position.set(...spyHome);
  const hideBush = assets.bush();
  hideBush.position.set(0.4, 0, 3.7);
  root.add(spy, hideBush);

  const courier = assets.courier();
  const courierStart = [-8, 0, -1.4];
  courier.position.set(...courierStart);
  root.add(courier);

  const impostor = assets.spy();
  impostor.children.forEach((c) => {
    if (c.material === assets.mat(0x2b2b33)) c.material = assets.mat(0x6b1f1f);
  });
  impostor.position.set(6, 0, 6.5);
  impostor.visible = false;
  root.add(impostor);

  for (const [x, z] of [[-4, 6], [2, -6], [13, 4], [-14, 5]]) {
    const t = assets.tree();
    t.position.set(x, 0, z);
    root.add(t);
  }

  let carried = null;
  function setCarried(kind) {
    if (carried) courier.remove(carried);
    carried = null;
    if (kind === 'box') carried = assets.lockedBox();
    if (kind === 'key') carried = assets.keyItem();
    if (carried) {
      carried.scale.setScalar(0.8);
      carried.position.set(0.45, 1.0, 0.25);
      courier.add(carried);
    }
  }

  // --- Inspector ---
  castleW.userData.inspect = () => ({
    title: 'King Aldric (sender)',
    rows: [
      { k: 'Battle plan', v: `"${PLAN}"` },
      { k: 'Has', v: [keys.aes && 'a secret strongbox key (AES)', S.phase !== 'intro' && S.rsaCtHex && 'a public lock'].filter(Boolean).join(', ') || 'only the plan' },
    ],
    note: 'The King and Queen have never met to agree on a shared secret.',
  });
  castleE.userData.inspect = () => ({
    title: 'Queen Isolde (receiver)',
    badge: keys.queen ? { text: 'REAL CRYPTOGRAPHY — RSA-OAEP 2048 (Web Crypto)', kind: '' } : null,
    rows: [
      { k: 'Private key', v: keys.queen ? 'locked in her tower — it NEVER travels' : 'none yet' },
      { k: 'Public lock', v: keys.queen ? 'copies handed to anyone who asks' : 'none yet' },
    ],
    note: 'Whatever her public lock closes, only her private key opens.',
  });
  spy.userData.inspect = () => ({
    title: 'Morgan (spy)',
    rows: [
      { k: 'Copies everything', v: 'boxes, keys, locks — anything on the road' },
      { k: 'Knows', v: S.spyKnows.length ? S.spyKnows.join(' • ') : 'nothing yet' },
      { k: 'Does NOT have', v: "the Queen's private key" },
    ],
    note: 'This shows only what Morgan actually captured — never private keys.',
  });
  shop.userData.inspect = () => ({
    title: 'Lock workshop',
    badge: { text: 'REAL CRYPTOGRAPHY — RSA-OAEP 2048 (Web Crypto)', kind: '' },
    rows: [
      { k: 'Makes', v: 'lock pairs: one public lock (shared freely) + one private key' },
      { k: 'Transport', v: 'symbolic — couriers are a story; the encryption is real' },
    ],
    note: 'RSA fits only short notes. Real systems lock a small session key with RSA, then use fast AES for the letter (hybrid encryption).',
  });
  courier.userData.inspect = () => ({
    title: 'Courier',
    rows: [{ k: 'Carrying', v: carried ? (carried.children.length > 2 ? 'a key' : 'a locked box') : 'nothing' }],
    note: 'Honest, but watched. Anything carried can be copied by Morgan.',
  });

  // --- Helpers ---
  function objectives() {
    hud.setObjectives([
      { text: 'See the key-exchange trap', done: S.objectives.trap },
      { text: 'Deliver the plan with public locks', done: S.objectives.delivered },
      { text: "Spot what locks can't prove", done: S.objectives.quiz },
    ]);
  }

  function ride(startAt) {
    courier.position.set(...courierStart);
    mover.clearFor(courier);
    mover.move(courier, [courierStart, [-8, 0, 0], [8, 0, 0], [8, 0, -1.4]], startAt, TRIP);
  }

  function spyPeek(at) {
    mover.move(spy, [spyHome, [-1, 0, 1.1]], at, 0.6);
    mover.move(spy, [[-1, 0, 1.1], spyHome], at + 1.2, 0.6);
  }

  function sendRun(run) {
    hud.setActions([]);
    engine.schedule(0.3, EV.MESSAGE_SENT, { run });
    engine.schedule(0.3 + TRIP * 0.5, EV.INTERCEPTED, { run });
    engine.schedule(0.3 + TRIP, EV.DELIVERED, { run });
    engine.clock.playing = true;
  }

  const guard = () => engine.generation;
  const stale = (gen) => gen !== engine.generation;

  // --- Phases ---
  function showIntro() {
    hud.setMission(meta.title, 'Get the battle plan to Queen Isolde — without ever shipping a secret key.');
    objectives();
    hud.say([
      { speaker: 'King', text: `I must send Queen Isolde my plan: "${PLAN}". But we have NEVER met to share a secret key!` },
      { speaker: 'Narrator', text: 'Morgan the spy copies everything on the road. First idea: a magic strongbox (real AES-GCM encryption).' },
    ]);
    hud.setActions([
      {
        label: 'Lock the plan & send the box (keep the key)',
        primary: true,
        onClick: async () => {
          const gen = guard();
          keys.aes = await generateAesKey();
          const { ciphertext } = await aesEncrypt(keys.aes, PLAN);
          if (stale(gen)) return;
          S.aesCtHex = toHex(ciphertext);
          engine.schedule(0, EV.ENCRYPTED, { algo: 'AES-GCM', ct: snip(S.aesCtHex) });
          setCarried('box');
          sendRun('aes-box');
        },
      },
    ]);
  }

  function showWorkshop() {
    S.phase = 'workshop';
    hud.say([
      { speaker: 'Narrator', text: 'The lock workshop! The Queen forges a PAIR: a public lock, copied for anyone who asks — and a private key that never leaves her tower.' },
      { speaker: 'Morgan', text: 'A free lock? I shall take one too. Entirely legal.' },
    ]);
    hud.setActions([
      {
        label: 'Lock the plan with the public lock',
        primary: true,
        onClick: async () => {
          const gen = guard();
          keys.queen = await generateRsaKeyPair();
          const ct = await rsaEncrypt(keys.queen.publicKey, PLAN);
          if (stale(gen)) return;
          S.rsaCtHex = toHex(ct);
          S.spyKnows.push("the Queen's public lock");
          engine.schedule(0, EV.ENCRYPTED, { algo: 'RSA-OAEP', ct: snip(S.rsaCtHex) });
          engine.step();
          showPrediction();
        },
      },
    ]);
  }

  function showPrediction() {
    S.phase = 'predict';
    hud.say([
      { speaker: 'Narrator', text: `The box is locked: ${snip(S.rsaCtHex)} (real RSA-OAEP). Predict: Morgan holds the SAME public lock and will copy the box. Can she read the plan?` },
    ]);
    const go = (prediction) => {
      S.prediction = prediction;
      setCarried('box');
      sendRun('rsa-box');
    };
    hud.setActions([
      { label: 'Yes — she has the lock', onClick: () => go('crackable') },
      { label: 'No — she lacks the private key', onClick: () => go('safe') },
    ]);
  }

  function showQuiz() {
    S.phase = 'quiz';
    hud.say([
      { speaker: 'Narrator', text: 'Final question: the Queen opened a box locked with HER public lock. Does that prove the KING sent it?' },
    ]);
    const wrong = (msg) => hud.say([
      { speaker: 'Narrator', text: msg },
      { speaker: 'Narrator', text: 'Remember who can pick up a public lock at the workshop… anyone.' },
    ]);
    hud.setActions([
      { label: 'Yes — only the King could lock it', onClick: () => wrong('No — public locks are public. Locking proves nothing about who locked it.') },
      {
        label: 'No — anyone with her public lock could have sent it',
        onClick: () => {
          S.objectives.quiz = true;
          objectives();
          hud.say([
            { speaker: 'Narrator', text: 'Exactly. Encryption hides WHAT was sent — it does not prove WHO sent it. Proving identity needs signatures. Which reminds me…' },
          ]);
          hud.setActions([{ label: 'A week later…', primary: true, onClick: runCliffhanger }]);
        },
      },
      { label: 'Yes — the courier checked his papers', onClick: () => wrong('The courier never looks inside — and boxes can come from anywhere.') },
    ]);
  }

  async function runCliffhanger() {
    S.phase = 'cliffhanger';
    hud.setActions([]);
    const gen = guard();
    keys.impostor = await generateRsaKeyPair();
    const ct = await rsaEncrypt(keys.impostor.publicKey, BAIT);
    const read = await rsaDecrypt(keys.impostor.privateKey, ct);
    if (stale(gen)) return;
    impostor.visible = true;
    hud.say([
      { speaker: 'Narrator', text: 'A hooded figure, Rook, sneaks into the workshop at night… and swaps the display lock with HIS OWN.' },
      { speaker: 'King', text: `A fresh lock from the Queen's workshop! I shall send: "${BAIT}".` },
    ]);
    engine.schedule(1.5, EV.ENCRYPTED, { algo: 'RSA-OAEP', ct: snip(toHex(ct)), fake: true });
    engine.schedule(1.8, EV.MESSAGE_SENT, { run: 'bait' });
    engine.schedule(1.8 + TRIP * 0.5, EV.INTERCEPTED, { run: 'bait', read });
    engine.schedule(1.8 + TRIP, EV.DELIVERED, { run: 'bait' });
    setCarried('box');
    engine.clock.playing = true;
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.ENCRYPTED:
        timeline.add(ev.at, `${ev.data.algo}: plan locked → ${ev.data.ct}`);
        break;

      case EV.MESSAGE_SENT:
        timeline.add(ev.at, ev.data.run === 'aes-key' ? 'The strongbox KEY sent by road' : 'Locked box sent');
        ride(ev.at);
        hud.say([{ speaker: 'Narrator', text: 'The courier is on the road…' }]);
        break;

      case EV.INTERCEPTED: {
        spyPeek(ev.at);
        const { run, read } = ev.data;
        if (run === 'aes-box') {
          S.spyKnows.push(`AES box ${snip(S.aesCtHex)}`);
          timeline.add(ev.at, 'Morgan copied the box — unreadable');
          hud.say([{ speaker: 'Morgan', text: `Copied! But it reads ${snip(S.aesCtHex)}. Sealed tight… for now.` }]);
        } else if (run === 'aes-key') {
          S.spyKnows.push('the strongbox KEY', `the plan: "${PLAN}"`);
          timeline.add(ev.at, 'Morgan copied the KEY and opened her box!');
          engine.schedule(0.1, EV.DECRYPTED, { actor: 'Morgan', text: PLAN });
        } else if (run === 'rsa-box') {
          S.spyKnows.push(`RSA box ${snip(S.rsaCtHex)}`);
          timeline.add(ev.at, 'Morgan copied the box + has the public lock — still unreadable');
          hud.say([{ speaker: 'Morgan', text: 'I have the lock! I have the box! And yet… the lock only CLOSES things. Curses!' }]);
        } else if (run === 'bait') {
          timeline.add(ev.at, "Rook unlocked the King's box with HIS private key");
          hud.say([{ speaker: 'Rook', text: `My private key fits, because it was MY lock. "${read}" — how generous.` }]);
        }
        break;
      }

      case EV.DECRYPTED:
        if (ev.data.actor === 'Morgan') {
          timeline.add(ev.at, 'Morgan decrypted the plan with the stolen key');
        } else {
          timeline.add(ev.at, 'The Queen decrypted the plan with her private key');
        }
        break;

      case EV.DELIVERED: {
        const { run } = ev.data;
        timeline.add(ev.at, 'Delivered to the east castle');
        if (run === 'aes-box') {
          engine.schedule(0.3, EV.ACCESS_DENIED, { run });
        } else if (run === 'aes-key') {
          engine.clock.playing = false;
          S.objectives.trap = true;
          objectives();
          engine.schedule(0, EV.DECRYPTED, { actor: 'Queen', text: PLAN });
          engine.step();
          hud.say([
            { speaker: 'Queen', text: `At last: "${PLAN}".` },
            { speaker: 'Narrator', text: 'Delivered — but Morgan copied the key on the way and read everything. Shipping the key exposes it: the KEY EXCHANGE PROBLEM.' },
          ]);
          hud.setActions([{ label: 'Visit the lock workshop', primary: true, onClick: showWorkshop }]);
        } else if (run === 'rsa-box') {
          engine.clock.playing = false;
          S.objectives.delivered = true;
          objectives();
          engine.schedule(0, EV.DECRYPTED, { actor: 'Queen', text: PLAN });
          engine.step();
          const verdict = S.prediction === 'safe'
            ? 'You predicted it! The public lock can only CLOSE boxes.'
            : 'Surprise: the public lock only CLOSES boxes. Opening needs the private key — which never left the tower.';
          hud.say([
            { speaker: 'Queen', text: `My private key opens it: "${PLAN}". And no key ever touched the road!` },
            { speaker: 'Narrator', text: verdict },
          ]);
          hud.setActions([{ label: 'One final question', primary: true, onClick: showQuiz }]);
        } else if (run === 'bait') {
          engine.clock.playing = false;
          hud.say([
            { speaker: 'Queen', text: 'A box for me? My private key… does not fit?!' },
            { speaker: 'Narrator', text: 'The box was locked perfectly — to the WRONG lock. How do you prove a public lock really belongs to the Queen? That mystery is Mission 7: The Impostor.' },
          ]);
          hud.setActions([
            {
              label: 'Finish the mission',
              primary: true,
              onClick: () => {
                engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm03' });
                engine.step();
              },
            },
          ]);
        }
        break;
      }

      case EV.ACCESS_DENIED:
        engine.clock.playing = false;
        timeline.add(ev.at, 'The Queen cannot open the box — no key');
        hud.say([
          { speaker: 'Queen', text: 'A locked box… and no key that fits. I cannot open it!' },
          { speaker: 'Narrator', text: 'Of course — the King kept the only key. Should he… mail it?' },
        ]);
        hud.setActions([
          {
            label: 'Send the key too',
            primary: true,
            onClick: () => {
              setCarried('key');
              sendRun('aes-key');
            },
          },
        ]);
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
    hud.say([
      { speaker: 'Narrator', text: 'This mission performs REAL encryption with Web Crypto, which your browser does not provide here. Please use a modern browser over HTTPS or localhost.' },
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

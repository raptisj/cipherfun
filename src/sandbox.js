// Sandbox — the reusable free-play stage. Compose a delivery scenario from the
// campaign's machinery and watch real cryptography decide what happens.
// No objectives, no completion: experiment, inspect, restart.

import { EV } from './core/events.js';
import { caesar, caesarDecrypt, caesarBruteForce } from './crypto/toy.js';
import {
  hasSubtle, toHex,
  generateAesKey, aesEncrypt, aesDecrypt,
  generateRsaKeyPair, rsaEncrypt, rsaDecrypt,
  generateEcdsaKeyPair, ecdsaSign, ecdsaVerify, publicKeyFingerprint,
} from './crypto/webcrypto.js';
import * as assets from './world/assets.js';
import { el, panelEl, labeled, button, mono, note, select } from './concepts/framework.js';

export const meta = {
  id: 'sandbox',
  title: 'Sandbox — Cipher City playground',
};

const CAESAR_SHIFT = 7;
const TRIP = 5;
const snip = (hex) => `${hex.slice(0, 14)}…`;

export function create(ctx) {
  const { engine, world, hud, timeline, mover } = ctx;

  const S = {
    protection: 'none',
    certCheck: false,
    sign: false,
    adv: { eavesdrop: true, swap: false, tamper: false, bruteforce: false },
    notebook: [],
    running: false,
  };
  engine.state = S;

  const K = {}; // CryptoKey handles live outside engine state

  // --- Scene ---
  const root = world.root;
  root.add(assets.ground(36, 22));
  root.add(assets.road(15));

  const houseA = assets.house(0x4f83cc, 'Alice (sender)');
  houseA.position.set(-9, 0, -2.5);
  const houseB = assets.house(0xe0923c, 'Bob (receiver)');
  houseB.position.set(9, 0, -2.5);
  root.add(houseA, houseB);

  const shop = assets.workshop();
  shop.position.set(6, 0, 3.6);
  const shopLabel = assets.makeLabel('Lock & seal workshop');
  shopLabel.position.set(6, 3.4, 3.6);
  root.add(shop, shopLabel);

  const spyHome = [-1.5, 0, 3.2];
  const spy = assets.spy();
  spy.position.set(...spyHome);
  const spyLabel = assets.makeLabel('Morgan (adversary)');
  spyLabel.position.set(-1.5, 2.5, 3.2);
  const bush = assets.bush();
  bush.position.set(-0.2, 0, 3.6);
  root.add(spy, spyLabel, bush);

  const impostor = assets.spy();
  impostor.position.set(3, 0, 5.2);
  const impostorLabel = assets.makeLabel('Rook (lock swapper)');
  impostorLabel.position.set(3, 2.5, 5.2);
  impostor.visible = false;
  impostorLabel.visible = false;
  root.add(impostor, impostorLabel);

  const gremlin = assets.gremlin();
  gremlin.position.set(-4.5, 0, 3.4);
  const gremlinLabel = assets.makeLabel('Glitch (tamperer)');
  gremlinLabel.position.set(-4.5, 2.1, 3.4);
  gremlin.visible = false;
  gremlinLabel.visible = false;
  root.add(gremlin, gremlinLabel);

  const courier = assets.courier();
  const courierStart = [-8, 0, -1.2];
  courier.position.set(...courierStart);
  root.add(courier);

  const board = assets.textBoard(5);
  board.position.set(-7, 1.6, 4.2);
  board.rotation.y = 0.3;
  board.userData.update(["ADVERSARY'S NOTEBOOK", 'empty']);
  root.add(board);

  for (const [x, z] of [[-13, 4], [12, 5], [1, -6]]) {
    const t = assets.tree();
    t.position.set(x, 0, z);
    root.add(t);
  }

  let carried = null;
  function setCarried(kind) {
    if (carried) courier.remove(carried);
    carried = null;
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

  // --- Inspector ---
  const protectionName = {
    none: 'none — open letter',
    caesar: `Caesar wheel (toy), shift ${CAESAR_SHIFT}`,
    'aes-pre': 'AES strongbox, key agreed in person',
    'aes-ship': 'AES strongbox, key shipped with the box',
    public: "Bob's public lock (RSA-OAEP)",
  };
  houseA.userData.inspect = () => ({
    title: 'Alice (sender)',
    rows: [
      { k: 'Protection', v: protectionName[S.protection] },
      { k: 'Signs messages', v: S.sign ? 'yes (ECDSA)' : 'no' },
    ],
    note: 'Configure her in the tray below, then send.',
  });
  houseB.userData.inspect = () => ({
    title: 'Bob (receiver)',
    rows: [
      { k: 'Checks certificates', v: S.certCheck ? 'yes' : 'no' },
      { k: 'Private keys', v: 'never leave this house' },
    ],
  });
  spy.userData.inspect = () => ({
    title: 'Morgan (adversary)',
    rows: [
      { k: 'Capabilities on', v: Object.entries(S.adv).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none' },
      { k: 'Notebook', v: S.notebook.length ? S.notebook.join(' • ') : 'empty' },
    ],
    note: 'Shows only what the adversary actually captured — never private keys.',
  });
  shop.userData.inspect = () => ({
    title: 'Lock & seal workshop',
    badge: { text: 'REAL CRYPTOGRAPHY — RSA-OAEP / ECDSA (Web Crypto)', kind: '' },
    rows: [
      { k: 'Issues', v: 'public locks, signing seals, and certificates binding names to locks' },
    ],
    note: 'Transport is symbolic; every lock, seal and check below is a real cryptographic operation.',
  });
  board.userData.inspect = spy.userData.inspect;

  // --- Keys (generated once per sandbox session) ---
  const gen = engine.generation;
  const stale = () => gen !== engine.generation;
  let ready = null;
  async function setup() {
    K.presharedAes = await generateAesKey();
    K.bobRsa = await generateRsaKeyPair();
    K.rookRsa = await generateRsaKeyPair();
    K.aliceSign = await generateEcdsaKeyPair();
    K.authority = await generateEcdsaKeyPair();
    K.bobFp = await publicKeyFingerprint(K.bobRsa.publicKey);
    K.rookFp = await publicKeyFingerprint(K.rookRsa.publicKey);
    K.bobCertSig = await ecdsaSign(K.authority.privateKey, `CERT|BOB|${K.bobFp}`);
  }

  // --- The run ---
  const mangleCipher = (hexOrText) => `QQQQQ${hexOrText.slice(5)}`;

  async function computeRun(text) {
    const out = {
      travel: [],
      bob: [],
      adversary: [],
      events: [],
    };
    const adv = S.adv;
    const swapTried = adv.swap && S.protection === 'public';
    const swapDetected = swapTried && S.certCheck;
    const swapSucceeded = swapTried && !S.certCheck;

    // Certificate check happens before locking anything.
    if (S.protection === 'public') {
      if (swapTried) {
        const offeredFp = K.rookFp;
        const ok = await ecdsaVerify(K.authority.publicKey, K.bobCertSig, `CERT|BOB|${offeredFp}`);
        if (S.certCheck) {
          out.travel.push(`✓ certificate check: offered lock ${offeredFp} is NOT Bob's certified ${K.bobFp} — swap caught (verify: ${ok}). Alice fetched the real lock.`);
        } else {
          out.travel.push(`• Alice used the lock from the road without checking it. (It is Rook's: ${offeredFp}.)`);
        }
      } else if (S.certCheck) {
        const ok = await ecdsaVerify(K.authority.publicKey, K.bobCertSig, `CERT|BOB|${K.bobFp}`);
        out.travel.push(`✓ certificate check: lock ${K.bobFp} certified for BOB (verify: ${ok}).`);
      }
    }

    const signature = S.sign ? await ecdsaSign(K.aliceSign.privateKey, text) : null;
    if (signature) out.travel.push(`• signed with Alice's seal: ${snip(toHex(signature))}`);

    // Build the payload that travels.
    let payload;
    const encryptKey = swapSucceeded ? K.rookRsa.publicKey : K.bobRsa.publicKey;
    if (S.protection === 'none') payload = { text };
    else if (S.protection === 'caesar') payload = { ct: caesar(text, CAESAR_SHIFT) };
    else if (S.protection === 'aes-pre') payload = await aesEncrypt(K.presharedAes, text);
    else if (S.protection === 'aes-ship') {
      K.shippedAes = await generateAesKey();
      payload = await aesEncrypt(K.shippedAes, text);
      payload.keyOnBoard = true;
    } else payload = { rsa: await rsaEncrypt(encryptKey, text) };

    out.travel.push({
      none: `• an open letter: "${text}"`,
      caesar: `• a toy-scrambled letter: "${payload.ct}"`,
      'aes-pre': `• a sealed strongbox: ${payload.ciphertext ? snip(toHex(payload.ciphertext)) : ''} (key already at Bob's)`,
      'aes-ship': `• a sealed strongbox AND ITS KEY, side by side on the cart`,
      public: `• a locked box: ${payload.rsa ? snip(toHex(payload.rsa)) : ''}`,
    }[S.protection]);

    // --- Adversary on the road ---
    const learned = [];
    if (adv.eavesdrop) {
      if (S.protection === 'none') learned.push(`the whole message: "${text}"`);
      else if (S.protection === 'caesar') {
        if (adv.bruteforce) {
          const hit = caesarBruteForce(payload.ct).find((c) => c.candidate === text);
          learned.push(`the toy ciphertext — then tried all 26 shifts and found shift ${hit.shift}: "${text}"`);
        } else learned.push(`the toy ciphertext "${payload.ct}" (enable brute force to crack it)`);
      } else if (S.protection === 'aes-pre') learned.push(`only sealed bytes ${snip(toHex(payload.ciphertext))} — no key ever traveled`);
      else if (S.protection === 'aes-ship') {
        const read = await aesDecrypt(K.shippedAes, payload.iv, payload.ciphertext);
        learned.push(`the shipped key — and with it the message: "${read}"`);
      } else if (!swapSucceeded) learned.push(`only the locked box ${snip(toHex(payload.rsa))} — the private key stayed with Bob`);
    }
    if (swapSucceeded) {
      const read = await rsaDecrypt(K.rookRsa.privateKey, payload.rsa);
      learned.push(`EVERYTHING — the box was locked to Rook's lock: "${read}"`);
    }
    if (adv.tamper) {
      if (S.protection === 'none') payload.text = 'SEND ALL GOLD TO MORGAN';
      else if (S.protection === 'caesar') payload.ct = mangleCipher(payload.ct);
      else if (S.protection === 'public') payload.rsa = new Uint8Array(payload.rsa).map((b, i) => (i === 3 ? b ^ 1 : b));
      else payload.ciphertext = new Uint8Array(payload.ciphertext).map((b, i) => (i === 3 ? b ^ 1 : b));
      learned.push('(also edited the delivery in transit)');
    }
    out.adversary = learned.length ? learned : ['nothing — nobody was watching this run'];

    // --- Bob's desk ---
    let received = null;
    if (S.protection === 'none') {
      received = payload.text ?? text;
      out.bob.push(adv.tamper
        ? `✗ read the letter: "${received}" — and has NO WAY to know it was edited`
        : `✓ read the letter: "${received}"`);
    } else if (S.protection === 'caesar') {
      received = caesarDecrypt(payload.ct, CAESAR_SHIFT);
      out.bob.push(adv.tamper
        ? `✗ unscrambled: "${received}" — garbled, but the wheel cannot say WHAT was changed`
        : `✓ unscrambled with the shared shift: "${received}"`);
    } else if (S.protection === 'public') {
      if (swapSucceeded) {
        out.bob.push('✗ his private key DOES NOT FIT — the box was never locked for him');
      } else {
        try {
          received = await rsaDecrypt(K.bobRsa.privateKey, payload.rsa);
          out.bob.push(`✓ unlocked with his private key: "${received}"`);
        } catch {
          out.bob.push('✓ the box REFUSED to open — tampering detected by the real cryptography');
        }
      }
    } else {
      const key = S.protection === 'aes-pre' ? K.presharedAes : K.shippedAes;
      try {
        received = await aesDecrypt(key, payload.iv, payload.ciphertext);
        out.bob.push(`✓ opened the strongbox: "${received}"`);
      } catch {
        out.bob.push('✓ the strongbox REFUSED to open — AES-GCM detected the edit');
      }
    }

    if (signature && received !== null) {
      const ok = await ecdsaVerify(K.aliceSign.publicKey, signature, received);
      out.bob.push(ok
        ? '✓ seal verifies — written by Alice, unmodified'
        : '✗ SEAL FAILS — this text is not what Alice signed. Rejected.');
      out.events.push({ type: EV.VERIFIED, data: { ok } });
    }

    out.swapTried = swapTried;
    out.swapDetected = swapDetected;
    return out;
  }

  function outcomeElement(out) {
    const wrap = el('div');
    const section = (title, lines, highlight) => {
      wrap.append(el('p', 'speaker', title));
      for (const line of lines) {
        wrap.append(el('div', `crack-line${highlight && (line.startsWith('✓')) ? ' crack-hit' : ''}`, line));
      }
    };
    section('On the road:', out.travel, false);
    section("Bob's desk:", out.bob, true);
    section('Morgan learned:', out.adversary, false);
    return wrap;
  }

  async function send(text) {
    if (S.running) return;
    S.running = true;
    await ready;
    if (stale()) return;
    const out = await computeRun(text);
    if (stale()) return;

    S.notebook.push(...out.adversary.filter((l) => !l.startsWith('nothing')).map((l) => l.slice(0, 40)));
    while (S.notebook.length > 4) S.notebook.shift();

    setCarried(S.protection === 'none' || S.protection === 'caesar' ? 'letter' : 'box');
    courier.position.set(...courierStart);
    mover.clearFor(courier);

    engine.schedule(0.3, EV.MESSAGE_SENT, {});
    const anyAttack = S.adv.eavesdrop || S.adv.tamper || out.swapTried;
    if (anyAttack) engine.schedule(0.3 + TRIP * 0.5, EV.INTERCEPTED, { out });
    engine.schedule(0.3 + TRIP, EV.DELIVERED, { out });
    engine.clock.playing = true;
  }

  // --- Control panel ---
  function buildPanel() {
    const wrap = panelEl();
    const input = el('input');
    input.type = 'text';
    input.value = 'MEET AT THE OLD BRIDGE AT NOON';
    input.maxLength = 60;

    const protection = select([
      ['none', 'No lock (plaintext)'],
      ['caesar', 'Cipher wheel (toy, 26 keys)'],
      ['aes-pre', 'AES strongbox — key agreed in person'],
      ['aes-ship', 'AES strongbox — key shipped along'],
      ['public', "Bob's public lock (RSA)"],
    ], S.protection);
    protection.addEventListener('change', () => { S.protection = protection.value; });

    const check = (labelText, get, set) => {
      const label = el('label');
      const box = el('input');
      box.type = 'checkbox';
      box.checked = get();
      box.addEventListener('change', () => set(box.checked));
      label.append(box, ` ${labelText}`);
      return label;
    };

    wrap.append(
      labeled('Message', input),
      labeled('Protection', protection),
      check("Check the lock's certificate", () => S.certCheck, (v) => { S.certCheck = v; }),
      check('Sign the message (ECDSA)', () => S.sign, (v) => { S.sign = v; }),
      note('Adversary capabilities:'),
      check('Eavesdrop & copy', () => S.adv.eavesdrop, (v) => { S.adv.eavesdrop = v; }),
      check('Swap public locks (Rook)', () => S.adv.swap, (v) => {
        S.adv.swap = v;
        impostor.visible = v;
        impostorLabel.visible = v;
      }),
      check('Tamper in transit (Glitch)', () => S.adv.tamper, (v) => {
        S.adv.tamper = v;
        gremlin.visible = v;
        gremlinLabel.visible = v;
      }),
      check('Brute-force toy ciphers', () => S.adv.bruteforce, (v) => { S.adv.bruteforce = v; }),
      button('Send the message', () => send(input.value || 'HELLO')),
      note('Everything runs for real: AES-GCM, RSA-OAEP, ECDSA signatures and certificates via Web Crypto. Toy modes are labeled. Restart resets keys and the notebook.'),
    );
    return wrap;
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.MESSAGE_SENT:
        timeline.add(ev.at, `Courier departs (${protectionName[S.protection]})`);
        mover.move(courier, [courierStart, [-8, 0, 0], [8, 0, 0], [8, 0, -1.2]], ev.at, TRIP);
        hud.say([{ speaker: 'Narrator', text: 'The courier is on the road…' }]);
        break;

      case EV.INTERCEPTED:
        timeline.add(ev.at, 'The adversary moves in');
        mover.move(spy, [spyHome, [-1.5, 0, 0.9]], ev.at, 0.5);
        mover.move(spy, [[-1.5, 0, 0.9], spyHome], ev.at + 1.1, 0.5);
        board.userData.update([
          "ADVERSARY'S NOTEBOOK",
          ...S.notebook.slice(-3).map((t) => ({ text: t.slice(0, 24), color: '#ff8b6b' })),
        ]);
        break;

      case EV.DELIVERED: {
        engine.clock.playing = false;
        timeline.add(ev.at, 'Delivered — see the outcome');
        const { out } = ev.data;
        hud.say(outcomeElement(out));
        S.running = false;
        break;
      }

      case EV.VERIFIED:
        timeline.add(ev.at, ev.data.ok ? 'Signature verified' : 'Signature FAILED');
        break;
    }
  });

  // --- Start ---
  hud.setMission(meta.title, 'No goals, no grades — configure, send, inspect, repeat.');
  hud.setObjectives([]);
  if (!hasSubtle()) {
    hud.say([{ speaker: 'Narrator', text: 'The sandbox performs real cryptography with Web Crypto, which your browser does not provide here. Please use a modern browser over HTTPS or localhost.' }]);
  } else {
    ready = setup();
    hud.say([
      { speaker: 'Narrator', text: 'Welcome to the playground. Pick a protection, arm the adversary, and send messages until the outcomes stop surprising you. Click anything to inspect it.' },
    ]);
    hud.setActions([{ element: buildPanel() }]);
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

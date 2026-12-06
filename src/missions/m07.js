import { EV } from '../core/events.js';
import {
  hasSubtle,
  toHex,
  generateRsaKeyPair,
  rsaEncrypt,
  rsaDecrypt,
  generateEcdsaKeyPair,
  ecdsaSign,
  ecdsaVerify,
  publicKeyFingerprint,
} from '../crypto/webcrypto.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm07',
  title: 'M07 — The Impostor',
  minutes: '6–10 min',
  concepts: [
    'A public key is only useful if you know WHOSE it is',
    'Certificates: a trusted authority signs identity → key bindings',
    'Trust anchors are set up in advance — never accept a new authority mid-conversation',
    'Signatures prove sender and detect tampering',
    'A valid signature is not freshness — replays need nonces or sequence numbers',
  ],
};

const PLAN = 'OUR ARMIES MARCH AT MIDNIGHT';
const REPLY = 'ORDER #1: RELEASE 100 GOLD TO THE BUILDERS';
const TAMPERED = 'ORDER #1: RELEASE 900 GOLD TO ROOK';
const TRIP = 5;
const snip = (hex) => `${hex.slice(0, 14)}…`;

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  const S = {
    phase: 'setup',
    heldLockOwner: null, // 'rook' | 'queen'
    certChecked: false,
    lastOrderSeq: 0,
    objectives: { reject: false, certified: false, tamper: false },
  };
  engine.state = S;

  // CryptoKey handles live outside engine state.
  const K = {};

  // --- Scene (reuses M03's world grammar) ---
  const root = world.root;
  root.add(assets.ground(36, 22));
  root.add(assets.road(15));

  const castleW = assets.castle(0x4f83cc, 'King Aldric');
  castleW.position.set(-10, 0, -2.5);
  const castleE = assets.castle(0xb3543b, 'Queen Isolde');
  castleE.position.set(10, 0, -2.5);
  root.add(castleW, castleE);

  const office = assets.workshop();
  office.position.set(-5, 0, 3.8);
  const officeLabel = assets.makeLabel('City Seal Office');
  officeLabel.position.set(-5, 3.4, 3.8);
  root.add(office, officeLabel);

  const rookHome = [2, 0, 3.4];
  const rook = assets.spy();
  rook.position.set(...rookHome);
  const rookLabel = assets.makeLabel('Rook');
  rookLabel.position.set(2, 2.4, 3.4);
  root.add(rook, rookLabel);

  const courier = assets.courier();
  courier.position.set(8, 0, -1.4);
  root.add(courier);

  for (const [x, z] of [[-2, 6], [6, 5.5], [13, 4], [-14, 5]]) {
    const t = assets.tree();
    t.position.set(x, 0, z);
    root.add(t);
  }

  // --- Inspector ---
  castleW.userData.inspect = () => ({
    title: 'King Aldric (sender)',
    rows: [
      { k: 'Holding', v: S.heldLockOwner ? `a lock labeled "Queen Isolde" ${S.certChecked ? '(certificate verified)' : '(UNVERIFIED)'}` : 'no lock yet' },
      { k: 'Born knowing', v: "the Seal Office's verification key (trust anchor)" },
    ],
    note: 'Everyone in the kingdom was given the Seal Office verification key at birth — trust anchors are pre-installed, not met on the road.',
  });
  office.userData.inspect = () => ({
    title: 'City Seal Office (trusted authority)',
    badge: { text: 'REAL CRYPTOGRAPHY — ECDSA P-256 (Web Crypto)', kind: '' },
    rows: [
      { k: 'Issues', v: 'certificates: a SIGNED note binding a name to a lock fingerprint' },
      { k: 'Format', v: 'simplified for this game — real certificates (X.509/TLS) carry much more' },
    ],
    note: 'A certificate does not hide anything. It proves the Seal Office vouches that THIS lock belongs to THAT name.',
  });
  rook.userData.inspect = () => ({
    title: 'Rook (impostor)',
    rows: [
      { k: 'Trick', v: 'swaps public locks in transit' },
      { k: 'Cannot', v: "forge the Seal Office's signature" },
    ],
    note: "Rook's locks are perfectly good locks. The only thing fake is WHOSE they are.",
  });
  castleE.userData.inspect = () => ({
    title: 'Queen Isolde',
    rows: [
      { k: 'Signs replies with', v: 'her signing key (ECDSA) — private, never travels' },
      { k: 'Certificate', v: 'the Seal Office certified her lock fingerprint' },
    ],
  });

  function objectives() {
    hud.setObjectives([
      { text: 'Reject the fake lock', done: S.objectives.reject },
      { text: 'Trust only certified locks', done: S.objectives.certified },
      { text: 'Catch tampering and replays', done: S.objectives.tamper },
    ]);
  }

  function ride(from, to, startAt) {
    mover.clearFor(courier);
    courier.position.set(...from);
    mover.move(courier, [from, [from[0], 0, 0], [to[0], 0, 0], to], startAt, TRIP);
  }

  function rookPeek(at) {
    mover.move(rook, [rookHome, [2, 0, 0.9]], at, 0.5);
    mover.move(rook, [[2, 0, 0.9], rookHome], at + 1.1, 0.5);
  }

  const guard = () => engine.generation;
  const stale = (gen) => gen !== engine.generation;

  // --- Crypto setup (all upfront, generation-guarded) ---
  async function setup() {
    const gen = guard();
    hud.setMission(meta.title, 'Unmask Rook: verify identities before trusting any lock.');
    objectives();
    hud.say([{ speaker: 'Narrator', text: 'Forging keys at the Seal Office…' }]);
    K.queenRsa = await generateRsaKeyPair();
    K.rookRsa = await generateRsaKeyPair();
    K.queenSign = await generateEcdsaKeyPair();
    K.authority = await generateEcdsaKeyPair();
    K.queenFp = await publicKeyFingerprint(K.queenRsa.publicKey);
    K.rookFp = await publicKeyFingerprint(K.rookRsa.publicKey);
    K.certText = `CERT|QUEEN-ISOLDE|${K.queenFp}`;
    K.certSig = await ecdsaSign(K.authority.privateKey, K.certText);
    K.replySig = await ecdsaSign(K.queenSign.privateKey, REPLY);
    if (stale(gen)) return;
    showIntro();
  }

  // --- Phases ---
  function showIntro() {
    hud.say([
      { speaker: 'King', text: `Rook fooled me once. Today I send the Queen a new plan: "${PLAN}". First I need her public lock again.` },
      { speaker: 'Narrator', text: 'A messenger brings the lock across the road… where Rook is waiting, as always.' },
    ]);
    hud.setActions([
      {
        label: "Ask the messenger for the Queen's lock",
        primary: true,
        onClick: () => {
          hud.setActions([]);
          ride([8, 0, -1.4], [-8, 0, -1.4], engine.clock.time + 0.2);
          engine.schedule(0.2, EV.MESSAGE_SENT, { run: 'lock' });
          engine.schedule(0.2 + TRIP * 0.5, EV.INTERCEPTED, { run: 'lock' });
          engine.schedule(0.2 + TRIP, EV.DELIVERED, { run: 'lock' });
          engine.clock.playing = true;
        },
      },
    ]);
  }

  async function sendPlan() {
    const gen = guard();
    hud.setActions([]);
    const pub = S.heldLockOwner === 'queen' ? K.queenRsa.publicKey : K.rookRsa.publicKey;
    const ct = await rsaEncrypt(pub, PLAN);
    const rookRead = S.heldLockOwner === 'rook' ? await rsaDecrypt(K.rookRsa.privateKey, ct) : null;
    if (stale(gen)) return;
    engine.schedule(0, EV.ENCRYPTED, { ct: snip(toHex(ct)) });
    ride([-8, 0, -1.4], [8, 0, -1.4], engine.clock.time + 0.3);
    engine.schedule(0.3, EV.MESSAGE_SENT, { run: 'plan' });
    engine.schedule(0.3 + TRIP * 0.5, EV.INTERCEPTED, { run: 'plan', rookRead });
    engine.schedule(0.3 + TRIP, EV.DELIVERED, { run: 'plan' });
    engine.clock.playing = true;
  }

  async function checkHeldCertificate() {
    const gen = guard();
    hud.setActions([]);
    const heldFp = S.heldLockOwner === 'queen' ? K.queenFp : K.rookFp;
    const ok = await ecdsaVerify(K.authority.publicKey, K.certSig, `CERT|QUEEN-ISOLDE|${heldFp}`);
    if (stale(gen)) return;
    engine.schedule(0, EV.VERIFIED, { what: 'certificate', ok, heldFp });
    engine.step();
  }

  async function verifyReply(text) {
    const gen = guard();
    const ok = await ecdsaVerify(K.queenSign.publicKey, K.replySig, text);
    if (stale(gen)) return null;
    engine.schedule(0, EV.VERIFIED, { what: 'reply', ok, text });
    engine.step();
    return ok;
  }

  function showReplayChallenge() {
    hud.say([
      { speaker: 'Rook', text: 'New plan. I RECORDED that signed gold order. I shall simply… deliver it again. And again.' },
      { speaker: 'Narrator', text: `The replayed note arrives: "${REPLY}" — and the seal verifies PERFECTLY. Pay the builders a second time?` },
    ]);
    hud.setActions([
      {
        label: 'Yes — the seal is genuine',
        onClick: () => hud.say([
          { speaker: 'Narrator', text: 'The seal IS genuine — that is the trap. A signature proves who wrote it, not WHEN or how many times. The treasury would drain, 100 gold per replay.' },
          { speaker: 'Narrator', text: 'What would stop a perfect copy of a genuine order?' },
        ]),
      },
      {
        label: 'No — something must prove the order is FRESH',
        onClick: () => {
          S.objectives.tamper = true;
          objectives();
          timeline.add(engine.clock.time, 'Replay rejected: sequence number already used');
          hud.say([
            { speaker: 'Narrator', text: 'Exactly. The treasury now tracks sequence numbers: the genuine order was #1, and #1 is already paid. The replay verifies — and is refused anyway. Freshness needs nonces or sequence numbers, on top of signatures.' },
          ]);
          hud.setActions([{ label: "Rook's last gambit", primary: true, onClick: showAuthorityQuiz }]);
        },
      },
    ]);
  }

  function showAuthorityQuiz() {
    hud.say([
      { speaker: 'Rook', text: 'Fine! FINE. Allow me to introduce… RookCo Seal Office™! Fully legitimate. Here is a RookCo certificate for my lock. Trust it?' },
    ]);
    const wrong = (msg) => hud.say([{ speaker: 'Narrator', text: msg }]);
    hud.setActions([
      { label: 'Sure — a certificate is a certificate', onClick: () => wrong('A certificate is only as good as the authority that signed it. Anyone can found an "authority".') },
      {
        label: 'No — my trust anchor was installed BEFORE Rook showed up',
        onClick: () => {
          engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm07' });
          engine.step();
        },
      },
      { label: 'Only if RookCo certifies itself', onClick: () => wrong('Self-vouching proves nothing — that is Rook vouching for Rook, with extra steps.') },
    ]);
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.MESSAGE_SENT:
        timeline.add(ev.at, {
          lock: "Messenger carries 'the Queen's lock'",
          lock2: 'Messenger carries the certified lock',
          plan: 'Locked plan sent east',
          reply: 'Signed reply heads west',
        }[ev.data.run] ?? 'On the road');
        break;

      case EV.INTERCEPTED: {
        rookPeek(ev.at);
        const { run, rookRead } = ev.data;
        if (run === 'lock') {
          S.heldLockOwner = 'rook';
          timeline.add(ev.at, 'Rook swapped the lock in transit (again)');
        } else if (run === 'plan') {
          if (rookRead) {
            timeline.add(ev.at, 'Rook decrypted the plan — it was HIS lock');
            hud.say([{ speaker: 'Rook', text: `My key fits, naturally. "${rookRead}". Midnight, you say?` }]);
          } else {
            timeline.add(ev.at, 'Rook copied the box — cannot decrypt');
            hud.say([{ speaker: 'Rook', text: 'Locked to her REAL lock this time. Useless to me. Hmph.' }]);
          }
        } else if (run === 'reply') {
          timeline.add(ev.at, 'Rook edited the signed order in transit');
          hud.say([{ speaker: 'Rook', text: `A little edit: "${TAMPERED}". The seal stays attached, who will ever know?` }]);
        }
        break;
      }

      case EV.DELIVERED: {
        engine.clock.playing = false;
        const { run } = ev.data;
        if (run === 'lock') {
          timeline.add(ev.at, 'A lock labeled "Queen Isolde" arrives');
          hud.say([
            { speaker: 'King', text: 'Her lock! …probably. It LOOKS like a lock.' },
            { speaker: 'Narrator', text: 'Send the plan with it? Or check first? (New in town: the City Seal Office certifies whose lock is whose.)' },
          ]);
          hud.setActions([
            { label: 'Send the plan with this lock', onClick: sendPlan },
            { label: "Check the lock's certificate first", primary: true, onClick: checkHeldCertificate },
          ]);
        } else if (run === 'plan') {
          if (S.heldLockOwner === 'rook') {
            hud.say([
              { speaker: 'Narrator', text: 'Encrypting to an UNVERIFIED lock meant encrypting straight to Rook. The cryptography was perfect — the identity was not. Time to visit the Seal Office.' },
            ]);
            hud.setActions([{ label: "Check the lock's certificate", primary: true, onClick: checkHeldCertificate }]);
          } else {
            timeline.add(ev.at, 'The Queen decrypted the plan');
            hud.say([
              { speaker: 'Queen', text: `"${PLAN}" — received, and Rook saw nothing. I shall reply at once, with my SEAL on it.` },
            ]);
            hud.setActions([
              {
                label: "Receive the Queen's signed reply",
                primary: true,
                onClick: () => {
                  hud.setActions([]);
                  engine.schedule(0, EV.SIGNED, { text: REPLY, sig: snip(toHex(K.replySig)) });
                  ride([8, 0, -1.4], [-8, 0, -1.4], engine.clock.time + 0.3);
                  engine.schedule(0.3, EV.MESSAGE_SENT, { run: 'reply' });
                  engine.schedule(0.3 + TRIP * 0.5, EV.INTERCEPTED, { run: 'reply' });
                  engine.schedule(0.3 + TRIP, EV.DELIVERED, { run: 'reply' });
                  engine.clock.playing = true;
                },
              },
            ]);
          }
        } else if (run === 'lock2') {
          timeline.add(ev.at, 'The certified lock arrives');
          hud.say([
            { speaker: 'King', text: 'A new lock — WITH a certificate from the Seal Office this time.' },
          ]);
          hud.setActions([{ label: 'Verify the certificate', primary: true, onClick: checkHeldCertificate }]);
        } else if (run === 'reply') {
          verifyReply(TAMPERED);
        }
        break;
      }

      case EV.ENCRYPTED:
        timeline.add(ev.at, `RSA-OAEP: plan locked → ${ev.data.ct}`);
        break;

      case EV.SIGNED:
        timeline.add(ev.at, `Queen signs the order (ECDSA) → ${ev.data.sig}`);
        break;

      case EV.VERIFIED: {
        const { what, ok, heldFp, text } = ev.data;
        if (what === 'certificate') {
          if (!ok) {
            S.objectives.reject = true;
            S.certChecked = false;
            objectives();
            timeline.add(ev.at, `Certificate check FAILED: lock ${heldFp} is not the certified lock`);
            hud.say([
              { speaker: 'Seal Office', text: `The certificate binds "QUEEN-ISOLDE" to lock ${K.queenFp}. The lock you hold is ${heldFp}. REJECTED.` },
              { speaker: 'Narrator', text: 'Caught before any harm! Rook cannot forge the Seal — the fingerprints simply do not match.' },
            ]);
            hud.setActions([
              {
                label: "Fetch the Queen's CERTIFIED lock",
                primary: true,
                onClick: () => {
                  S.heldLockOwner = 'queen';
                  hud.setActions([]);
                  ride([8, 0, -1.4], [-8, 0, -1.4], engine.clock.time + 0.2);
                  engine.schedule(0.2, EV.MESSAGE_SENT, { run: 'lock2' });
                  engine.schedule(0.2 + TRIP, EV.DELIVERED, { run: 'lock2' });
                  engine.clock.playing = true;
                  timeline.add(engine.clock.time, 'Lock + certificate travel together; swapping is now detectable');
                  hud.say([{ speaker: 'Rook', text: 'Swap it again? Pointless — the certificate pins her TRUE fingerprint, and I cannot sign as the Seal Office.' }]);
                },
              },
            ]);
          } else {
            S.certChecked = true;
            S.objectives.certified = true;
            objectives();
            timeline.add(ev.at, `Certificate VERIFIED: ${heldFp} belongs to Queen Isolde`);
            hud.say([
              { speaker: 'Seal Office', text: `Signature valid. Lock ${heldFp} is certified to QUEEN-ISOLDE. You may trust it.` },
            ]);
            hud.setActions([{ label: 'Send the plan, locked to the VERIFIED lock', primary: true, onClick: sendPlan }]);
          }
        } else if (what === 'reply') {
          timeline.add(ev.at, ok ? 'Reply signature VERIFIED' : 'Reply signature FAILED — message was altered');
          if (!ok) {
            hud.say([
              { speaker: 'King', text: `"${text}" …verify the seal. FAILED?! This order is a forgery — or was edited.` },
              { speaker: 'Narrator', text: 'A signature covers every letter of the message. Change one word and verification collapses. Rook kept the real seal — it just no longer matches the text.' },
            ]);
            hud.setActions([
              {
                label: 'Demand the original (Rook gives up)',
                primary: true,
                onClick: async () => {
                  const ok2 = await verifyReply(REPLY);
                  if (ok2 === null) return;
                  hud.say([
                    { speaker: 'King', text: `"${REPLY}" — seal verifies. Paid. But Rook learned one more trick…` },
                  ]);
                  hud.setActions([{ label: "Rook's replay attack", primary: true, onClick: showReplayChallenge }]);
                },
              },
            ]);
          }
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
    hud.say([{ speaker: 'Narrator', text: 'This mission performs real RSA and ECDSA operations with Web Crypto, which your browser does not provide here. Please use a modern browser over HTTPS or localhost.' }]);
    hud.setActions([]);
  } else {
    setup();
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

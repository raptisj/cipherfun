# CipherFun

A 3D educational browser game that makes digital security tangible. Cipher City is a
miniature world where packages are messages, locks are encryption, and spies show you
exactly why weak systems fail. Target ages 9–16; no programming knowledge required.

Built with vanilla JavaScript ES modules and [Three.js](https://threejs.org/).
No backend, no accounts, no analytics — a fully static site.

## Status: feature-complete MVP — 8 missions, 75 concepts, sandbox

- **M01 — The Secret Message** is fully playable: send a plaintext letter, watch the
  spy read it, encrypt with a real Caesar cipher, then watch the spy brute-force all
  26 shifts and explain why a small keyspace is weak.
- **M02 — The Impossible Vault** is fully playable: crack 4/8/16-bit toy vaults with
  a growing robot fleet (deterministic seeded trials), then switch to a labeled
  mathematical model (32–256 bits, hypothetical attacker speeds up to 10^18/sec),
  predict the effect of adding one bit, design a vault against a 100-year horizon,
  and watch a predictable "128-bit" key fall to a dictionary attack (entropy).
- **M03 — The King's Secret Letter** is fully playable: experience the key-exchange
  problem (shipping the AES key exposes it), solve it with public locks — real Web
  Crypto AES-GCM and RSA-OAEP under symbolic transport — learn that encryption does
  not authenticate, and watch an impostor swap a public key (cliffhanger for M07).
- **M04 — The Fingerprint Factory** is fully playable: catch a tampered package with
  a trusted reference digest, break the toy hash with an anagram collision, explore
  real SHA-256 live (determinism, avalanche, fixed size), see why a bare hash fails
  when the attacker replaces both message and digest, and hunt real truncated-SHA-256
  collisions to feel the birthday effect.
- **M05 — The Invisible Password** is fully playable: a thief copies the bank's
  ledger and the player upgrades storage step by step — plaintext (instant leak),
  unsalted SHA-256 (identical twins + one reusable precomputed table), unique public
  salts (precomputation dies, weak passwords don't), and real PBKDF2 with measured
  on-device work-factor timings. Separates offline guessing from online rate limits.
- **M06 — The City Access Pass** is fully playable: a simulated issuer grants a
  60-sim-second access pass (balance-read scope only) plus a renewal envelope. The
  bank guard checks issuer/audience/expiry/scope and explains refusals; the player
  restores expired access by refreshing, sees a thief use a stolen bearer pass until
  expiry, learns that revoking the refresh credential doesn't kill existing passes,
  and tries refresh-token rotation. Opaque tokens via `src/security/tokens.js` with
  an illustrative (clearly labeled) JWT claims view.
- **M07 — The Impostor** is fully playable: Rook swaps a public lock again, but this
  time the City Seal Office issues real ECDSA P-256 certificates (simplified signed
  identity bindings, not X.509). Reject the substituted key by fingerprint mismatch,
  verify the real one, catch a tampered signed order, defeat a replay with sequence
  numbers, and refuse Rook's self-founded "authority" (trust anchors come first).
- **M08 — Security Laboratory** is fully playable: a configurable stage reusing all
  campaign actors, with three presets (secret delivery, bank access, password vault)
  judged by explicit security invariants from `src/security/policies.js`, plus a
  combined final exam. Free experimentation stays available.
- **Concept Lab**: a third top-level section — an interactive 3D encyclopedia
  where **all 75 curriculum concepts have standalone 3D experiences**, each
  directly accessible with no progression gates: ciphers, frequency analysis,
  keyspace/entropy/randomness, symmetric & asymmetric encryption, the key
  exchange problem, Diffie–Hellman, hybrid encryption, RSA/EC intuition,
  nonces/IV reuse, authenticated encryption, hashing (determinism, avalanche,
  collisions, preimages, birthday paradox), the full password-storage ladder
  (hashing, dictionaries, rainbow tables, salting, peppering, stretching),
  signatures, MACs, certificates, CAs and chains, MITM, replay, forward
  secrecy, E2EE, metadata privacy, key rotation, a real nonextractable-key
  HSM demo, authentication vs authorization, session cookies, access/refresh
  tokens, expiration, revocation, JWT anatomy, MFA, TOTP (synced to the sim
  clock), passkeys, OAuth/OIDC, HTTPS, the TLS handshake, phishing, credential
  stuffing, session hijacking, rate limiting, least privilege, zero trust,
  Shamir secret sharing, the zero-knowledge cave, Merkle trees, blockchain
  linking, proof of work, homomorphic encryption, multiparty computation,
  quantum threats and post-quantum design. Concepts also staged by a mission
  say so in the list. Every lab uses real Web Crypto where honest, and labeled
  toy/model demos elsewhere.
- **Sandbox**: the reusable free-play stage. Compose a delivery scenario —
  protection (plaintext / toy Caesar / AES with pre-shared or shipped key /
  RSA public lock), optional ECDSA signature and certificate check — and arm
  the adversary (eavesdrop, lock swapping, tampering, toy brute force). Each
  run reports what traveled, what Bob's checks decided, and what the adversary
  actually learned, all computed with real cryptography. No goals, no grades.
- Deterministic discrete-event simulation engine;
  animation is a pure projection of simulated time (frame rate never affects outcomes).
- Progress and settings persist in `localStorage` (game remains playable without it).

## Accessibility

- Fully keyboard-playable: every action, quiz and menu is a real DOM control;
  the start screen focuses Play on load; all controls show a visible focus ring.
- All dialogue is DOM text (no text baked into textures, no sound-only
  information — there is no audio at all). Status indicators use symbols and
  words (✓/✗/labels), never color alone.
- Settings: **reduced motion** (calmer camera, defaults on when the OS prefers
  reduced motion), **high contrast UI**, **low quality** (no shadows, pixel
  ratio 1 — for older computers), and a **technical inspector** toggle (object
  details are optional, as the spec requires).
- 3D inspection is optional enrichment; every lesson is completable without it.

## Performance

Validated with `node scripts/perf.mjs` (headless Chromium/SwiftShader —
software rendering, so real GPUs do better):

- 60 FPS on the busiest mission scene and the sandbox, even in software
  rendering; the 30 FPS school-laptop target has generous headroom.
- Zero GPU-resource growth across repeated transitions: geometries, textures
  and shader programs stay exactly flat over five full
  mission→lab→concept→sandbox cycles (the spec's no-leak acceptance check).
- One shared WebGLRenderer; scene contents disposed on every transition;
  pixel ratio capped at 1.75; rendering pauses automatically in hidden tabs.

Validation on actual school hardware is still recommended before classroom use.

## Requirements

- Node.js 18+ (development only — players just need a browser with WebGL2)

## Commands

```bash
npm install      # install pinned dependencies
npm run dev      # start the Vite dev server
npm run build    # production build into dist/
npm run preview  # serve the production build locally
npm test         # run simulation/crypto unit tests (Node test runner)

node scripts/smoke.mjs  # headless browser: plays all missions, labs, sandbox
node scripts/perf.mjs   # headless FPS + GPU-resource leak validation
```

(The two scripts expect the dev server on :5173 and use the Playwright
Chromium already present in `~/Library/Caches/ms-playwright`.)

Deploy by copying `dist/` to any static HTTPS host; the build uses relative paths so
it works from a subpath too.

## Architecture

The simulation is separate from rendering. Authoritative state is plain JavaScript
data processed by a deterministic event engine (`src/core/engine.js`); Three.js meshes
are views only and never decide security outcomes.

```
src/
  core/      clock, event engine, event types, seeded RNG (toy scenarios only)
  crypto/    toy algorithms, Web Crypto adapter, attack models (labeled modes)
  security/  opaque token registry + security-invariant policy evaluators
  world/     Three.js scene, procedural low-poly assets, sim-time-driven movement
  ui/        HUD, inspector, timeline (DOM, not canvas text)
  missions/  mission modules + registry
  concepts/  Concept Lab: 75-entry registry + standalone 3D experiences
  storage.js localStorage persistence (cipherfun:v1)
tests/       Node test-runner unit tests
scripts/     headless browser smoke test (plays everything end to end)
```

## Walking around Cipher City

Open **Concept Lab** or `#city` for Birthday Quay. Tap **World** to travel
between ten neighborhoods and check progress. All 75 stories are open from
the start. **Map** shows your location and destinations in the current area.
Drag to walk, use WASD or the arrow keys, or tap a storefront to walk there.

Inside, tap the highlighted object or the action button. Use **City** to
return to the street. Finished rooms save a checkmark on this device. Visit
the fountain after clearing a neighborhood to celebrate and continue to
the next one. Finish Future City to launch the rocket.

Use `#city/1` through `#city/75` to share a room, or `#district/9` to open
Secret Harbor. Each district uses its first lesson number. **All lessons**
opens `#concepts`. For lessons 9–75, **Story** opens the room and the lesson
title keeps the original `#concept/N` experiment available in **Free play**.

The opening stops live in `src/concepts/district.js`. The remaining stops
use `chapters.js` for geography and `journeys.js` for room tasks. The four
shared interactions in `workshop.js` cover sorting, matching, assembly and
collection. Street geometry and routing live in `streets.js`.

## Adding a Concept Lab story

The first eight lessons share a surprise party at a treehouse. Players send
an invitation, find the cake, stamp a gift tag and count votes for a party
badge. Then they find a prize in the Toy Depot, print tickets at the Print Shop,
choose surprise flavors at the Candy Bar and rehearse a light show at the Light Lab.
Each story opens independently at `#concept/1` through `#concept/8`. **Free play** skips the story and
**Restart** replays it.

For a new story, follow the examples in `src/concepts/intro.js`, `src/concepts/party.js` and `src/concepts/quay.js`.

1. Use `createStage` from `story.js` for the responsive camera, touch coordinates,
   lesson title and optional explanation. Put the interactive object in `lab.tool`.
2. Call `createStory` with the scene builder, step names and free play reset.
   Reuse `story-cast.js` for characters and colors. Keep location-specific
   scenery in a separate module like `birthday.js`.
3. Pass `{ problem, goal }` as the message for `beat(0, …)`. Write one sentence
   explaining the story problem and one describing the player’s goal. The opening
   shows the concept name and highlights the goal. Use later beats for short prompts, delayed
   hints and a single main action. Keep a tap alternative for drag gestures.
4. Return `story.mission` so updates and cleanup run on the shared game loop.
   Check the standalone link, reduced motion, portrait and landscape layouts,
   free play, restart and navigation in the browser.

## Known limitations

- The sandbox covers message delivery; token/password experiments live in the
  M08 laboratory presets and the Concept Lab.
- Reduced motion calms the camera (no easing drift) but keeps courier movement,
  since those animations carry the lesson rather than decorate it.
- Cryptography is always labeled as one of three modes: **toy algorithm**
  (Caesar, byte-sum hash, tiny vault keys), **mathematical model** (keyspace
  estimates, scaled-up dictionary costs), or **real cryptographic operation**
  (Web Crypto AES-GCM, RSA-OAEP, SHA-256, PBKDF2). Missions that need Web
  Crypto disable their real-crypto experiments with a clear message if it is
  unavailable. PBKDF2 here is a work-factor demo, not a production
  password-storage recommendation (Argon2id is mentioned, not implemented).
- Educational content has not yet had cryptography-expert or playtest review.

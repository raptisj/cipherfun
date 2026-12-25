# CipherFun

A 3D educational browser game that makes digital security tangible. Cipher City is a
miniature world where packages are messages, locks are encryption, and spies show you
exactly why weak systems fail. Target ages 9–16; no programming knowledge required.

Built with vanilla JavaScript ES modules and [Three.js](https://threejs.org/).
No backend, no accounts, no analytics — a fully static site.

## Play Cipher City

Choose **Play** to enter Birthday Quay or **Continue** to return to the last
street. Explore 75 stories across ten neighborhoods. Every location is
available through **World**. Completing the local stories opens a three-part
final challenge at the fountain. Earn a star, celebrate and travel onward.

Tap a passerby or their speech bubble. Alice walks over and the two turn
to face each other before chatting. Choose **Stop walking** to cancel.
Charlie shares stories
from cryptography history and Bob explains everyday uses. Choose **Another
fact** to keep chatting or **Keep walking** to return to the street.

**Lessons** lets you search by topic, number or neighborhood. Choose a
story or open **Free play** directly. Inside Free play, **Tools** switches
lessons, reopens the story and lets you compare two local deliveries. Try
the same note in open, private and signed form. Private notes use AES-GCM
and signed notes use ECDSA. The last two receipts and the keys live only
for that visit.

Progress and settings are stored on this device when storage is available.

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

Run `node scripts/perf.mjs` to sample frame rates and GPU resource counts
across street, room and Free play transitions.

## Requirements

- Node.js 18+ (development only — players just need a browser with WebGL2)

## Commands

```bash
npm install      # install pinned dependencies
npm run dev      # start the Vite dev server
npm run build    # production build into dist/
npm run preview  # serve the production build locally
npm test         # run simulation/crypto unit tests (Node test runner)

node scripts/smoke.mjs  # headless browser: checks city travel, stories and labs
node scripts/perf.mjs   # headless FPS + GPU-resource leak validation
```

(The two scripts expect the dev server on :5173 and use the Playwright
Chromium already present in `~/Library/Caches/ms-playwright`. Set `CHROMIUM_PATH` to use another executable.)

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
  concepts/  Concept Lab: 75-entry registry + standalone 3D experiences
  storage.js localStorage persistence (cipherfun:v1)
tests/       Node test-runner unit tests
scripts/     headless browser smoke test (plays everything end to end)
```

## Walking around Cipher City

Open **Play** or `#city` for Birthday Quay. Tap **World** to travel
between ten neighborhoods and check progress. All 75 stories are open from
the start. **Map** shows your location and destinations in the current area.
Drag to walk, use WASD or the arrow keys, or tap a storefront to walk there.

Inside, tap the highlighted object or the action button. Use **City** to
return to the street. Finished rooms save a checkmark on this device. Visit
the fountain after clearing a neighborhood to celebrate and continue to
the next one. Finish Future City to launch the rocket.

Use `#city/1` through `#city/75` to share a room, or `#district/9` to open
Secret Harbor. Each district uses its first lesson number. **Lessons**
opens `#concepts`. Use `#free/N` for direct Free play. The existing `#concept/N` links still work.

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

- Reduced motion calms the camera (no easing drift) but keeps courier movement,
  since those animations carry the lesson rather than decorate it.
- Cryptography is always labeled as one of three modes: **toy algorithm**
  (Caesar, byte-sum hash, tiny vault keys), **mathematical model** (keyspace
  estimates, scaled-up dictionary costs), or **real cryptographic operation**
  (Web Crypto AES-GCM, RSA-OAEP, SHA-256, PBKDF2). Lessons that need Web
  Crypto disable their real-crypto experiments with a clear message if it is
  unavailable. PBKDF2 here is a work-factor demo, not a production
  password-storage recommendation (Argon2id is mentioned, not implemented).
- Educational content has not yet had cryptography-expert or playtest review.

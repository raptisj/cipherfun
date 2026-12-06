import { EV } from '../core/events.js';
import { createTokenRegistry, REASONS } from '../security/tokens.js';
import * as assets from '../world/assets.js';

export const meta = {
  id: 'm06',
  title: 'M06 — The City Access Pass',
  minutes: '8–12 min',
  concepts: [
    'Access tokens: limited passes with issuer, audience, scope and expiry',
    'The verifier checks EVERY field — and says why it refused',
    'Refresh credentials go only to their issuer',
    'Bearer passes work for whoever holds them — thieves included',
    'Revoking the refresh credential does not kill existing access tokens',
    'Short lifetimes + narrow scopes limit stolen-token damage',
  ],
};

const ISSUER = 'identity-office';
const ACCESS_LIFE = 60;
const REFRESH_LIFE = 600;
const SCOPES = ['balance:read'];
const TRIP = 3;

export function create(ctx) {
  const { engine, world, hud, timeline, mover, onComplete } = ctx;

  const registry = createTokenRegistry();
  const S = {
    phase: 'intro',
    accessId: null,
    refreshId: null,
    oldRefreshId: null,
    stolenId: null,
    balance: 420,
    objectives: { refresh: false, scope: false, theft: false },
  };
  engine.state = S;

  // --- Scene ---
  const root = world.root;
  root.add(assets.ground(38, 24));

  const home = assets.house(0x4f83cc, 'Your house');
  home.position.set(-10, 0, 3);
  const office = assets.castle(0x7b5b8f, 'Identity Office');
  office.position.set(0, 0, -6);
  const bank = assets.house(0xe0923c, 'City Bank');
  bank.position.set(10, 0, 3);
  root.add(home, office, bank);

  const guard = assets.robot(0x2c3e50);
  guard.position.set(8.4, 0, 4.4);
  const guardLabel = assets.makeLabel('Guard');
  guardLabel.position.set(8.4, 2.3, 4.4);
  root.add(guard, guardLabel);

  const thief = assets.spy();
  const thiefHome = [2, 0, 6.5];
  thief.position.set(...thiefHome);
  const thiefLabel = assets.makeLabel('Thief');
  thiefLabel.position.set(2, 2.3, 6.5);
  root.add(thief, thiefLabel);

  const courier = assets.courier();
  const HOME = [-8.4, 0, 3];
  const OFFICE = [0, 0, -3.6];
  const BANK = [8.4, 0, 3];
  courier.position.set(...HOME);
  root.add(courier);

  const board = assets.textBoard(4.6);
  board.position.set(-9.6, 1.6, -2.2);
  board.rotation.y = 0.35;
  root.add(board);

  for (const [x, z] of [[-4, 8], [5, -1], [-14, -4], [14, -3]]) {
    const t = assets.tree();
    t.position.set(x, 0, z);
    root.add(t);
  }

  // --- Wallet board (projection of token state + sim clock) ---
  let lastBoardText = '';
  function walletLines() {
    const now = engine.clock.time;
    const a = S.accessId && registry.get(S.accessId);
    const r = S.refreshId && registry.get(S.refreshId);
    const accessLine = !a
      ? 'ACCESS: none'
      : a.revoked
        ? 'ACCESS: revoked'
        : now >= a.expiresAt
          ? 'ACCESS: EXPIRED'
          : `ACCESS: ${Math.ceil(a.expiresAt - now)}s left`;
    const refreshLine = !r
      ? 'RENEWAL: none'
      : r.revoked
        ? 'RENEWAL: REVOKED'
        : now >= r.expiresAt
          ? 'RENEWAL: expired'
          : `RENEWAL: ok (${Math.ceil(r.expiresAt - now)}s)`;
    const stolen = S.stolenId && registry.get(S.stolenId);
    const stolenLine = !stolen
      ? ''
      : now >= stolen.expiresAt || stolen.revoked
        ? { text: 'stolen pass: dead', color: '#58d68d' }
        : { text: `thief holds a pass! ${Math.ceil(stolen.expiresAt - now)}s`, color: '#ff6b6b' };
    return [
      { text: 'YOUR WALLET', color: '#9fd0ff' },
      accessLine,
      refreshLine,
      stolenLine,
    ];
  }

  function update() {
    const lines = walletLines();
    const key = JSON.stringify(lines);
    if (key !== lastBoardText) {
      lastBoardText = key;
      board.userData.update(lines);
    }
  }

  // --- Inspector ---
  board.userData.inspect = () => ({
    title: 'Your wallet',
    rows: [
      { k: 'Access pass', v: S.accessId ?? 'none' },
      { k: 'Renewal envelope', v: S.refreshId ?? 'none' },
    ],
    note: 'Passes here are opaque random strings. Some real systems use JWTs instead — a signed, generally READABLE claims format (see the pass inspector).',
  });
  const passInspect = () => {
    const a = S.accessId && registry.get(S.accessId);
    if (!a) return { title: 'Access pass', rows: [{ k: 'Status', v: 'none issued yet' }] };
    return {
      title: 'Access pass (bearer)',
      rows: [
        { k: 'Opaque id', v: a.id },
        { k: 'Issuer', v: a.issuer },
        { k: 'Audience', v: a.audience },
        { k: 'Scopes', v: a.scopes.join(', ') },
        { k: 'Expires at', v: `${a.expiresAt}s (sim)` },
        { k: 'Illustrative JWT claims', v: `{ iss: "${a.issuer}", aud: "${a.audience}", scope: "${a.scopes[0]}", exp: ${a.expiresAt} }` },
      ],
      note: 'The JWT line is illustrative only — a different, signed token format whose payload is generally readable. This game uses opaque passes checked against the issuer registry.',
    };
  };
  home.userData.inspect = passInspect;
  office.userData.inspect = () => ({
    title: 'Identity Office (issuer)',
    rows: [
      { k: 'Issues', v: `access passes (${ACCESS_LIFE}s, ${SCOPES.join(', ')}) + renewal envelopes (${REFRESH_LIFE}s)` },
      { k: 'Accepts', v: 'renewal envelopes — ONLY here, never at the bank' },
    ],
    note: 'Login is simulated with fictional credentials. No real accounts exist in this game.',
  });
  bank.userData.inspect = () => ({
    title: 'City Bank (verifier)',
    rows: [{ k: 'Checks every pass for', v: 'issuer, audience, expiry, scope, authenticity' }],
    note: 'The guard explains every refusal. A pass that fails ANY check is turned away.',
  });
  thief.userData.inspect = () => ({
    title: 'Thief',
    rows: [{ k: 'Trick', v: 'pickpockets bearer passes on the road' }],
    note: 'A bearer pass works for WHOEVER shows it. The bank cannot tell a thief from you.',
  });
  guard.userData.inspect = bank.userData.inspect;

  // --- Helpers ---
  function objectives() {
    hud.setObjectives([
      { text: 'Reject the wrong scope', done: S.objectives.scope },
      { text: 'Restore expired access', done: S.objectives.refresh },
      { text: 'Survive a stolen pass', done: S.objectives.theft },
    ]);
  }

  function walk(path, run, { intercepted = false } = {}) {
    hud.setActions([]);
    mover.clearFor(courier);
    courier.position.set(...path[0]);
    mover.move(courier, path, engine.clock.time + 0.2, TRIP);
    engine.schedule(0.2, EV.MESSAGE_SENT, { run });
    if (intercepted) engine.schedule(0.2 + TRIP * 0.5, EV.INTERCEPTED, { run });
    engine.schedule(0.2 + TRIP, EV.DELIVERED, { run });
    engine.clock.playing = true;
  }

  const CHECKS = [
    ['issuer', 'made by the Identity Office?'],
    ['audience', 'made for the BANK?'],
    ['expiry', 'still valid?'],
    ['scope', 'allows this action?'],
  ];
  const failOf = { wrong_issuer: 'issuer', wrong_audience: 'audience', expired: 'expiry', revoked: 'expiry', missing_scope: 'scope', unknown_token: 'issuer' };

  function guardChecklist(result) {
    const failAt = result.ok ? null : failOf[result.reason] ?? 'issuer';
    const lines = [];
    for (const [key, text] of CHECKS) {
      if (!result.ok && key === failAt) {
        lines.push(`✗ ${text} NO — ${result.explain}`);
        break;
      }
      lines.push(`✓ ${text} yes`);
    }
    return lines.join('  ·  ');
  }

  function bankCheck(tokenId, requiredScope, actor) {
    const result = registry.validate(tokenId, {
      now: engine.clock.time,
      kind: 'access',
      issuer: ISSUER,
      audience: 'bank',
      requiredScope,
    });
    engine.schedule(0, result.ok ? EV.ACCESS_GRANTED : EV.ACCESS_DENIED, {
      actor,
      requiredScope,
      reason: result.reason,
      checklist: guardChecklist(result),
    });
    engine.step();
    return result;
  }

  function issueTokens() {
    const now = engine.clock.time;
    const access = registry.issue({ kind: 'access', issuer: ISSUER, subject: 'you', audience: 'bank', scopes: SCOPES, issuedAt: now, lifetime: ACCESS_LIFE });
    const refresh = S.refreshId
      ? null
      : registry.issue({ kind: 'refresh', issuer: ISSUER, subject: 'you', audience: ISSUER, scopes: [], issuedAt: now, lifetime: REFRESH_LIFE });
    S.accessId = access.id;
    if (refresh) S.refreshId = refresh.id;
    engine.schedule(0, EV.TOKEN_ISSUED, { access: access.id, refresh: refresh?.id ?? null });
    engine.schedule(ACCESS_LIFE, EV.TOKEN_EXPIRED, { id: access.id });
    engine.step();
  }

  // --- Phases (each wires the next action) ---
  function showIntro() {
    hud.setMission(meta.title, 'Read your bank balance with a city access pass — and survive its theft.');
    objectives();
    hud.say([
      { speaker: 'Guard', text: 'Bank business? Then show me a PASS from the Identity Office. We do not take passwords at this door.' },
      { speaker: 'Narrator', text: 'The Identity Office logs you in (with fictional credentials — this game has no real accounts) and issues passes.' },
    ]);
    hud.setActions([{ label: 'Log in at the Identity Office', primary: true, onClick: () => walk([HOME, OFFICE], 'login') }]);
  }

  function afterLogin() {
    hud.say([
      { speaker: 'Clerk', text: `Welcome! Here is your ACCESS PASS — ${ACCESS_LIFE} simulated seconds, bank only, "${SCOPES[0]}" only. And a RENEWAL ENVELOPE — bring it back HERE when the pass dies. Never show the envelope to the bank.` },
    ]);
    hud.setActions([{ label: 'Ask the bank for your balance', primary: true, onClick: () => walk([OFFICE, HOME, BANK], 'balance') }]);
  }

  function afterBalance() {
    hud.say([
      { speaker: 'Guard', text: `All checks pass. Balance: ${S.balance} gold.` },
      { speaker: 'Narrator', text: `Note what the pass could NOT do: it reads balances, nothing else. Try abusing it.` },
    ]);
    hud.setActions([
      {
        label: 'Try to SEND 50 gold with the same pass',
        primary: true,
        onClick: () => {
          const r = bankCheck(S.accessId, 'transfer:write', 'you');
          if (!r.ok) {
            S.objectives.scope = true;
            objectives();
            hud.say([
              { speaker: 'Guard', text: 'Refused! This pass allows balance:read — not transfer:write. Smallest possible scope, kid. That is the rule.' },
            ]);
            hud.setActions([{ label: 'Fast-forward until the pass expires', primary: true, onClick: fastForward }]);
          }
        },
      },
    ]);
  }

  function fastForward() {
    hud.setActions([]);
    hud.say([{ speaker: 'Narrator', text: 'Time flies… watch the wallet countdown.' }]);
    engine.clock.speed = 16;
    engine.clock.playing = true;
  }

  function afterExpiry() {
    engine.clock.speed = 1;
    engine.clock.playing = false;
    hud.say([{ speaker: 'Narrator', text: 'The access pass just hit its expiry time. It is now a piece of paper.' }]);
    hud.setActions([{ label: 'Show the expired pass anyway', primary: true, onClick: () => {
      bankCheck(S.accessId, SCOPES[0], 'you');
      hud.say([{ speaker: 'Guard', text: 'Expired. Out. No, I will not “just let it slide” — expiry is the whole point.' }]);
      hud.setActions([{ label: 'Send the renewal envelope to the Identity Office', primary: true, onClick: () => walk([HOME, OFFICE], 'refresh') }]);
    } }]);
  }

  function doRefresh(rotate) {
    const r = registry.refresh(S.refreshId, {
      now: engine.clock.time,
      issuer: ISSUER,
      accessAudience: 'bank',
      accessScopes: SCOPES,
      accessLifetime: ACCESS_LIFE,
      refreshLifetime: REFRESH_LIFE,
      rotate,
    });
    if (!r.ok) {
      engine.schedule(0, EV.ACCESS_DENIED, { actor: 'you', reason: r.reason, checklist: `✗ renewal refused — ${r.explain}` });
      engine.step();
      return r;
    }
    S.accessId = r.access.id;
    if (rotate) {
      S.oldRefreshId = S.refreshId;
      S.refreshId = r.refresh.id;
    }
    engine.schedule(0, EV.TOKEN_REFRESHED, { access: r.access.id, rotated: rotate });
    engine.schedule(ACCESS_LIFE, EV.TOKEN_EXPIRED, { id: r.access.id });
    engine.step();
    return r;
  }

  function afterRefreshArrival() {
    const r = doRefresh(false);
    if (!r.ok) return;
    S.objectives.refresh = true;
    objectives();
    hud.say([
      { speaker: 'Clerk', text: `Envelope checks out. Fresh access pass: another ${ACCESS_LIFE} seconds. The envelope stays valid — hold onto it.` },
      { speaker: 'Narrator', text: 'Access restored without logging in again. Note: the renewal envelope came HERE, to its issuer — the bank never sees it.' },
    ]);
    hud.setActions([
      { label: 'Walk to the bank — through the dark alley', primary: true, onClick: () => walk([OFFICE, HOME, BANK], 'alley', { intercepted: true }) },
    ]);
  }

  function afterTheftGranted() {
    hud.say([
      { speaker: 'Narrator', text: 'The bank checked everything — issuer, audience, expiry, scope — and everything was genuine. A BEARER pass works for whoever bears it. The guard cannot smell a thief.' },
    ]);
    hud.setActions([{ label: 'Report the theft — revoke the envelope', primary: true, onClick: () => {
      registry.revoke(S.refreshId);
      timeline.add(engine.clock.time, 'Renewal envelope revoked at your request');
      hud.say([
        { speaker: 'Clerk', text: 'Envelope cancelled. No more renewals on it — for the thief OR for you.' },
        { speaker: 'Narrator', text: 'But watch: revoking the envelope does NOT reach into the world and burn the stolen pass…' },
      ]);
      hud.setActions([{ label: 'Watch the thief try again', primary: true, onClick: () => {
        const r = bankCheck(S.stolenId, SCOPES[0], 'thief');
        hud.say([
          { speaker: 'Thief', text: r.ok ? `Still works! ${S.balance} gold, read at my leisure.` : 'Bah!' },
          { speaker: 'Narrator', text: 'The stolen pass stays valid until ITS OWN expiry. Revocation stopped future renewals, not existing passes. Now you see why lifetimes are short.' },
        ]);
        hud.setActions([{ label: 'Fast-forward until the stolen pass dies', primary: true, onClick: () => {
          S.phase = 'waitStolen';
          fastForward();
        } }]);
      } }]);
    } }]);
  }

  function afterStolenDead() {
    engine.clock.speed = 1;
    engine.clock.playing = false;
    const thiefTry = bankCheck(S.stolenId, SCOPES[0], 'thief');
    hud.say([
      { speaker: 'Guard', text: 'Expired. Out you go, whoever you are.' },
      { speaker: 'Narrator', text: `Thief's pass: ${thiefTry.ok ? '?' : 'dead'}. And your revoked envelope cannot renew — so you simply log in again.` },
    ]);
    hud.setActions([{ label: 'Log in again (new pass + envelope)', primary: true, onClick: () => {
      S.refreshId = null; // force a brand-new envelope on this login
      walk([HOME, OFFICE], 'relogin');
    } }]);
  }

  function showRotationBonus() {
    hud.say([
      { speaker: 'Clerk', text: 'New pass, new envelope. Want to try ROTATION? Every renewal burns the old envelope and hands you a fresh one — stolen old envelopes become useless.' },
    ]);
    hud.setActions([{ label: 'Bonus: refresh with rotation ON', primary: true, onClick: () => {
      const oldId = S.refreshId;
      const r = doRefresh(true);
      if (!r.ok) return;
      hud.say([
        { speaker: 'Clerk', text: 'Renewed WITH rotation: fresh pass, fresh envelope — and the old envelope is now void.' },
      ]);
      hud.setActions([{ label: 'Replay the OLD envelope (as a thief would)', primary: true, onClick: () => {
        const replay = registry.refresh(oldId, { now: engine.clock.time, issuer: ISSUER, accessAudience: 'bank', accessScopes: SCOPES, accessLifetime: ACCESS_LIFE, refreshLifetime: REFRESH_LIFE });
        engine.schedule(0, EV.ACCESS_DENIED, { actor: 'replay', reason: replay.reason, checklist: `✗ old envelope refused — ${replay.explain}` });
        engine.step();
        hud.say([
          { speaker: 'Clerk', text: 'Refused — that envelope was rotated out. Anyone replaying a stolen old envelope gets exactly this.' },
        ]);
        hud.setActions([{ label: 'Final question', primary: true, onClick: showFinalQuiz }]);
      } }]);
    } }]);
  }

  function showFinalQuiz() {
    hud.say([{ speaker: 'Narrator', text: 'A stolen bearer pass works until it expires. What limits the damage BEST?' }]);
    const wrong = (msg) => hud.say([{ speaker: 'Narrator', text: msg }]);
    hud.setActions([
      { label: 'Longer lifetimes, so you refresh less often', onClick: () => wrong('Longer lifetimes mean a thief enjoys the pass LONGER. Backwards.') },
      {
        label: 'Short lifetimes + the smallest possible scopes',
        onClick: () => {
          S.objectives.theft = true;
          objectives();
          engine.schedule(0, EV.MISSION_COMPLETE, { missionId: 'm06' });
          engine.step();
        },
      },
      { label: "Writing your name on the pass", onClick: () => wrong('The bank checked the pass, not your face — bearer means bearer. Names on it prove nothing here.') },
    ]);
  }

  // --- Event reactions ---
  const unsubscribe = engine.subscribe((ev) => {
    switch (ev.type) {
      case EV.MESSAGE_SENT:
        timeline.add(ev.at, {
          login: 'Walking to the Identity Office…',
          balance: 'Walking to the bank with the access pass',
          refresh: 'Carrying the renewal envelope to its ISSUER',
          alley: 'Walking to the bank — through the dark alley',
          relogin: 'Walking to the Identity Office again',
        }[ev.data.run] ?? 'On the road');
        break;

      case EV.INTERCEPTED:
        if (ev.data.run === 'alley') {
          mover.move(thief, [thiefHome, [0.4, 0, 4.2]], ev.at, 0.5);
          mover.move(thief, [[0.4, 0, 4.2], thiefHome], ev.at + 1.0, 0.5);
          S.stolenId = S.accessId;
          timeline.add(ev.at, 'The thief pickpocketed your access pass!');
          hud.say([{ speaker: 'Thief', text: 'A bearer pass, you say? Then I do believe I am now the bearer.' }]);
        }
        break;

      case EV.DELIVERED:
        engine.clock.playing = false;
        if (ev.data.run === 'login') {
          issueTokens();
          afterLogin();
        } else if (ev.data.run === 'balance') {
          bankCheck(S.accessId, SCOPES[0], 'you');
          afterBalance();
        } else if (ev.data.run === 'refresh') {
          afterRefreshArrival();
        } else if (ev.data.run === 'alley') {
          // The thief reaches the counter first with YOUR pass.
          const r = bankCheck(S.stolenId, SCOPES[0], 'thief');
          if (r.ok) afterTheftGranted();
        } else if (ev.data.run === 'relogin') {
          issueTokens();
          showRotationBonus();
        }
        break;

      case EV.TOKEN_ISSUED:
        if (ev.data.access) {
          timeline.add(ev.at, `Issued: access pass (${ACCESS_LIFE}s, ${SCOPES[0]})${ev.data.refresh ? ' + renewal envelope' : ''}`);
        }
        break;

      case EV.TOKEN_REFRESHED:
        timeline.add(ev.at, `Renewal accepted → new access pass${ev.data.rotated ? ' + ROTATED envelope' : ''}`);
        break;

      case EV.TOKEN_EXPIRED: {
        timeline.add(ev.at, 'An access pass expired');
        if (S.phase === 'waitStolen' && ev.data.id === S.stolenId) {
          S.phase = 'stolenDead';
          afterStolenDead();
        } else if (ev.data.id === S.accessId && S.accessId === S.stolenId) {
          // handled above
        } else if (ev.data.id === S.accessId && !S.stolenId) {
          afterExpiry();
        }
        break;
      }

      case EV.ACCESS_GRANTED:
        timeline.add(ev.at, `${ev.data.actor === 'thief' ? 'THIEF' : 'You'}: access granted (${ev.data.requiredScope})`);
        hud.say([{ speaker: 'Guard', text: `${ev.data.checklist}  →  GRANTED. Balance: ${S.balance} gold.` }]);
        break;

      case EV.ACCESS_DENIED:
        timeline.add(ev.at, `${ev.data.actor === 'thief' ? 'THIEF' : ev.data.actor === 'replay' ? 'Replay' : 'You'}: denied — ${ev.data.reason}`);
        hud.say([{ speaker: 'Guard', text: `${ev.data.checklist}  →  REFUSED.` }]);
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
  showIntro();
  update();

  return {
    meta,
    update,
    dispose() {
      unsubscribe();
      mover.clear();
      hud.say(null);
      hud.clearActions();
    },
  };
}

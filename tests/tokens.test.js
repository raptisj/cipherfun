import test from 'node:test';
import assert from 'node:assert/strict';
import { createTokenRegistry, REASONS } from '../src/security/tokens.js';
import { pbkdf2Hex, randomBytes } from '../src/crypto/webcrypto.js';

function setup() {
  const reg = createTokenRegistry();
  const access = reg.issue({
    kind: 'access',
    issuer: 'identity-office',
    subject: 'you',
    audience: 'bank',
    scopes: ['balance:read'],
    issuedAt: 0,
    lifetime: 60,
  });
  const refresh = reg.issue({
    kind: 'refresh',
    issuer: 'identity-office',
    subject: 'you',
    audience: 'identity-office',
    scopes: [],
    issuedAt: 0,
    lifetime: 600,
  });
  return { reg, access, refresh };
}

const bankCheck = { issuer: 'identity-office', audience: 'bank', requiredScope: 'balance:read', kind: 'access' };

test('expiry boundary: valid just before, expired at now >= expiresAt', () => {
  const { reg, access } = setup();
  assert.equal(reg.validate(access.id, { now: 59.999, ...bankCheck }).ok, true);
  assert.equal(reg.validate(access.id, { now: 60, ...bankCheck }).reason, REASONS.EXPIRED);
  assert.equal(reg.validate(access.id, { now: 1000, ...bankCheck }).reason, REASONS.EXPIRED);
});

test('wrong audience, issuer, scope and kind are rejected with reasons', () => {
  const { reg, access, refresh } = setup();
  assert.equal(
    reg.validate(access.id, { now: 1, ...bankCheck, audience: 'post-office' }).reason,
    REASONS.WRONG_AUDIENCE,
  );
  assert.equal(
    reg.validate(access.id, { now: 1, ...bankCheck, issuer: 'fake-office' }).reason,
    REASONS.WRONG_ISSUER,
  );
  assert.equal(
    reg.validate(access.id, { now: 1, ...bankCheck, requiredScope: 'transfer:write' }).reason,
    REASONS.MISSING_SCOPE,
  );
  assert.equal(reg.validate(refresh.id, { now: 1, ...bankCheck }).reason, REASONS.WRONG_KIND);
  assert.equal(reg.validate('tok_nope', { now: 1, ...bankCheck }).reason, REASONS.UNKNOWN);
});

test('revoked tokens are rejected', () => {
  const { reg, access } = setup();
  reg.revoke(access.id);
  assert.equal(reg.validate(access.id, { now: 1, ...bankCheck }).reason, REASONS.REVOKED);
});

const refreshOpts = {
  issuer: 'identity-office',
  accessAudience: 'bank',
  accessScopes: ['balance:read'],
  accessLifetime: 60,
  refreshLifetime: 600,
};

test('refresh issues a new access token; the OLD access token stays valid', () => {
  const { reg, access, refresh } = setup();
  const r = reg.refresh(refresh.id, { now: 30, ...refreshOpts });
  assert.equal(r.ok, true);
  assert.equal(r.access.expiresAt, 90);
  // Refreshing does not automatically invalidate old access tokens.
  assert.equal(reg.validate(access.id, { now: 31, ...bankCheck }).ok, true);
  assert.equal(reg.validate(r.access.id, { now: 31, ...bankCheck }).ok, true);
});

test('revoking the refresh credential blocks future refresh but not existing access', () => {
  const { reg, access, refresh } = setup();
  reg.revoke(refresh.id);
  assert.equal(reg.refresh(refresh.id, { now: 10, ...refreshOpts }).reason, REASONS.REVOKED);
  // The stolen/issued access pass still works until its own expiry.
  assert.equal(reg.validate(access.id, { now: 11, ...bankCheck }).ok, true);
  assert.equal(reg.validate(access.id, { now: 60, ...bankCheck }).reason, REASONS.EXPIRED);
});

test('rotation: old refresh credential becomes invalid, replacement works', () => {
  const { reg, refresh } = setup();
  const r1 = reg.refresh(refresh.id, { now: 10, ...refreshOpts, rotate: true });
  assert.equal(r1.ok, true);
  assert.ok(r1.refresh);
  assert.equal(reg.refresh(refresh.id, { now: 20, ...refreshOpts }).reason, REASONS.REVOKED);
  assert.equal(reg.refresh(r1.refresh.id, { now: 20, ...refreshOpts }).ok, true);
});

test('refresh presented after its own expiry fails', () => {
  const { reg, refresh } = setup();
  assert.equal(reg.refresh(refresh.id, { now: 600, ...refreshOpts }).reason, REASONS.EXPIRED);
});

test('PBKDF2 known vector and salt sensitivity', async () => {
  // RFC test vector: PBKDF2-HMAC-SHA256("password", "salt", 1 iteration, 32 bytes)
  const hex = await pbkdf2Hex('password', new TextEncoder().encode('salt'), 1);
  assert.equal(hex, '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b');
  const saltA = randomBytes(8);
  const saltB = randomBytes(8);
  const a1 = await pbkdf2Hex('dragon123', saltA, 1000);
  const a2 = await pbkdf2Hex('dragon123', saltA, 1000);
  const b = await pbkdf2Hex('dragon123', saltB, 1000);
  assert.equal(a1, a2); // deterministic for same salt
  assert.notEqual(a1, b); // same password, different salt, different output
});

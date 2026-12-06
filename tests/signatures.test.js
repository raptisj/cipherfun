import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateEcdsaKeyPair,
  ecdsaSign,
  ecdsaVerify,
  publicKeyFingerprint,
  generateRsaKeyPair,
} from '../src/crypto/webcrypto.js';

test('ECDSA sign/verify round trip', async () => {
  const pair = await generateEcdsaKeyPair();
  const sig = await ecdsaSign(pair.privateKey, 'RELEASE 100 GOLD TO THE BUILDERS');
  assert.equal(await ecdsaVerify(pair.publicKey, sig, 'RELEASE 100 GOLD TO THE BUILDERS'), true);
});

test('tampered message fails verification', async () => {
  const pair = await generateEcdsaKeyPair();
  const sig = await ecdsaSign(pair.privateKey, 'RELEASE 100 GOLD TO THE BUILDERS');
  assert.equal(await ecdsaVerify(pair.publicKey, sig, 'RELEASE 900 GOLD TO ROOK'), false);
});

test('signature from a different key fails verification', async () => {
  const queen = await generateEcdsaKeyPair();
  const rook = await generateEcdsaKeyPair();
  const sig = await ecdsaSign(rook.privateKey, 'hello');
  assert.equal(await ecdsaVerify(queen.publicKey, sig, 'hello'), false);
});

test('public key fingerprints are stable and distinct', async () => {
  const a = await generateRsaKeyPair();
  const b = await generateRsaKeyPair();
  const fpA1 = await publicKeyFingerprint(a.publicKey);
  const fpA2 = await publicKeyFingerprint(a.publicKey);
  const fpB = await publicKeyFingerprint(b.publicKey);
  assert.equal(fpA1, fpA2);
  assert.notEqual(fpA1, fpB);
  assert.equal(fpA1.length, 16);
});

test('certificate-style binding: signed subject+fingerprint verifies, substituted key does not', async () => {
  const authority = await generateEcdsaKeyPair();
  const queen = await generateRsaKeyPair();
  const rook = await generateRsaKeyPair();
  const queenFp = await publicKeyFingerprint(queen.publicKey);
  const cert = `CERT|QUEEN-ISOLDE|${queenFp}`;
  const sig = await ecdsaSign(authority.privateKey, cert);

  // Honest check: presented lock matches the certified fingerprint.
  assert.equal(await ecdsaVerify(authority.publicKey, sig, `CERT|QUEEN-ISOLDE|${queenFp}`), true);
  // Impostor presents his own lock under the same certificate.
  const rookFp = await publicKeyFingerprint(rook.publicKey);
  assert.equal(await ecdsaVerify(authority.publicKey, sig, `CERT|QUEEN-ISOLDE|${rookFp}`), false);
});

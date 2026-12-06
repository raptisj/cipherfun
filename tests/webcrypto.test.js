import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasSubtle,
  sha256Hex,
  truncatedSha256Bits,
  generateAesKey,
  aesEncrypt,
  aesDecrypt,
  generateRsaKeyPair,
  rsaEncrypt,
  rsaDecrypt,
} from '../src/crypto/webcrypto.js';
import { toyHash } from '../src/crypto/toy.js';

test('Web Crypto is available in the test environment', () => {
  assert.ok(hasSubtle());
});

test('known SHA-256 vector for "hello"', async () => {
  assert.equal(
    await sha256Hex('hello'),
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
  );
});

test('truncated SHA-256 bits are a prefix of the digest', async () => {
  // 0x2c = 44, first 8 bits of sha256("hello")
  assert.equal(await truncatedSha256Bits('hello', 8), 0x2c);
  assert.equal(await truncatedSha256Bits('hello', 12), 0x2cf);
  assert.equal(await truncatedSha256Bits('hello', 16), 0x2cf2);
});

test('AES-GCM round trip, fresh IV per encryption', async () => {
  const key = await generateAesKey();
  const a = await aesEncrypt(key, 'THE EASTERN BRIDGE FALLS AT DAWN');
  const b = await aesEncrypt(key, 'THE EASTERN BRIDGE FALLS AT DAWN');
  assert.equal(a.iv.length, 12);
  assert.notDeepEqual([...a.iv], [...b.iv]);
  assert.equal(await aesDecrypt(key, a.iv, a.ciphertext), 'THE EASTERN BRIDGE FALLS AT DAWN');
});

test('AES-GCM rejects tampered ciphertext', async () => {
  const key = await generateAesKey();
  const { iv, ciphertext } = await aesEncrypt(key, 'meet at noon');
  ciphertext[0] ^= 1;
  await assert.rejects(() => aesDecrypt(key, iv, ciphertext));
});

test('RSA-OAEP round trip; wrong private key fails', async () => {
  const queen = await generateRsaKeyPair();
  const impostor = await generateRsaKeyPair();
  const ct = await rsaEncrypt(queen.publicKey, 'short secret');
  assert.equal(await rsaDecrypt(queen.privateKey, ct), 'short secret');
  await assert.rejects(() => rsaDecrypt(impostor.privateKey, ct));
});

test('toy hash: anagrams collide, real changes are detected', () => {
  assert.equal(toyHash('LISTEN'), toyHash('SILENT'));
  assert.notEqual(toyHash('LISTEN'), toyHash('LOUDLY'));
  assert.notEqual(toyHash('LISTEN'), toyHash('LISTED'));
  assert.notEqual(toyHash('SEND 10 GOLD TO ROBIN'), toyHash('SEND 99 GOLD TO GLITCH'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateHmacKey,
  hmacSign,
  hmacVerify,
  generateAesKey,
  exportAesKeyHex,
  importAesKeyHex,
  aesEncrypt,
  aesDecrypt,
  generateRsaKeyPair,
  rsaEncrypt,
  rsaDecrypt,
  generateEcdsaKeyPair,
  tryExportPrivateKey,
  fromHex,
  toHex,
} from '../src/crypto/webcrypto.js';

test('HMAC round trip; tamper and wrong key fail', async () => {
  const key = await generateHmacKey();
  const other = await generateHmacKey();
  const tag = await hmacSign(key, 'PAY 100 GOLD');
  assert.equal(await hmacVerify(key, tag, 'PAY 100 GOLD'), true);
  assert.equal(await hmacVerify(key, tag, 'PAY 900 GOLD'), false);
  assert.equal(await hmacVerify(other, tag, 'PAY 100 GOLD'), false);
});

test('hybrid encryption: RSA carries the session key, AES carries the book', async () => {
  const book = 'CHAPTER ONE. '.repeat(100); // far beyond RSA-OAEP's payload limit
  const rsa = await generateRsaKeyPair();
  await assert.rejects(() => rsaEncrypt(rsa.publicKey, book)); // direct RSA fails

  const session = await generateAesKey(true);
  const { iv, ciphertext } = await aesEncrypt(session, book);
  const lockedKey = await rsaEncrypt(rsa.publicKey, await exportAesKeyHex(session));

  const keyHex = await rsaDecrypt(rsa.privateKey, lockedKey);
  const restored = await importAesKeyHex(keyHex);
  assert.equal(await aesDecrypt(restored, iv, ciphertext), book);
});

test('nonextractable private keys refuse export (HSM demo)', async () => {
  const pair = await generateEcdsaKeyPair();
  const result = await tryExportPrivateKey(pair.privateKey);
  assert.equal(result.ok, false);
});

test('IV reuse demo: same IV + same message → identical ciphertext; fresh IVs differ', async () => {
  const { generateAesKey: gen, aesEncryptWithIv, aesEncrypt: enc } = await import('../src/crypto/webcrypto.js');
  const key = await gen();
  const iv = new Uint8Array(12).fill(7);
  const a = await aesEncryptWithIv(key, iv, 'ATTACK AT DAWN');
  const b = await aesEncryptWithIv(key, iv, 'ATTACK AT DAWN');
  assert.deepEqual([...a], [...b]); // the repetition leak
  const c = await enc(key, 'ATTACK AT DAWN');
  const d = await enc(key, 'ATTACK AT DAWN');
  assert.notDeepEqual([...c.ciphertext, ...c.iv], [...d.ciphertext, ...d.iv]);
});

test('hex helpers round trip', () => {
  const bytes = new Uint8Array([0, 1, 254, 255, 16]);
  assert.deepEqual([...fromHex(toHex(bytes))], [...bytes]);
});

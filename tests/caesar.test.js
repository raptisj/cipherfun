import test from 'node:test';
import assert from 'node:assert/strict';
import { caesar, caesarDecrypt, caesarBruteForce } from '../src/crypto/toy.js';

test('known vector: HELLO shifted by 3 is KHOOR', () => {
  assert.equal(caesar('HELLO', 3), 'KHOOR');
});

test('round trip for every shift', () => {
  const msg = 'MEET AT THE OLD BRIDGE AT NOON';
  for (let s = 0; s < 26; s++) {
    assert.equal(caesarDecrypt(caesar(msg, s), s), msg);
  }
});

test('preserves non-letters and case', () => {
  assert.equal(caesar('Abc, xyz! 123', 2), 'Cde, zab! 123');
});

test('normalizes negative and large shifts', () => {
  assert.equal(caesar('ABC', 27), caesar('ABC', 1));
  assert.equal(caesar('ABC', -1), caesar('ABC', 25));
});

test('brute force yields exactly one candidate equal to the plaintext', () => {
  const msg = 'MEET AT THE OLD BRIDGE AT NOON';
  const cipher = caesar(msg, 7);
  const hits = caesarBruteForce(cipher).filter((c) => c.candidate === msg);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].shift, 7);
});

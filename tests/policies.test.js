import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateSecretDelivery,
  evaluateBankAccess,
  evaluatePasswordDb,
  evaluateFinalExam,
} from '../src/security/policies.js';

const failing = (r) => r.invariants.filter((i) => !i.ok).map((i) => i.name);

test('secret delivery: correct configuration passes all invariants', () => {
  const r = evaluateSecretDelivery({ lock: 'public', checkCertificate: true, sign: true });
  assert.equal(r.pass, true);
  assert.equal(failing(r).length, 0);
});

test('secret delivery: each misconfiguration fails the right invariant', () => {
  assert.deepEqual(
    failing(evaluateSecretDelivery({ lock: 'caesar', checkCertificate: true, sign: true })),
    ['Eavesdropper cannot read the message'],
  );
  assert.deepEqual(
    failing(evaluateSecretDelivery({ lock: 'aes', checkCertificate: true, sign: true })),
    ['Eavesdropper cannot read the message'],
  );
  assert.deepEqual(
    failing(evaluateSecretDelivery({ lock: 'public', checkCertificate: false, sign: true })),
    ['Message is locked for the REAL recipient'],
  );
  assert.deepEqual(
    failing(evaluateSecretDelivery({ lock: 'public', checkCertificate: true, sign: false })),
    ['Tampering is detected'],
  );
});

test('bank access: short read-only rotating setup passes; each knob matters', () => {
  assert.equal(evaluateBankAccess({ scope: 'read', lifetime: 60, rotation: true }).pass, true);
  assert.deepEqual(
    failing(evaluateBankAccess({ scope: 'full', lifetime: 60, rotation: true })),
    ['A stolen pass cannot move money'],
  );
  assert.deepEqual(
    failing(evaluateBankAccess({ scope: 'read', lifetime: 3600, rotation: true })),
    ['A stolen pass dies quickly'],
  );
  assert.deepEqual(
    failing(evaluateBankAccess({ scope: 'read', lifetime: 60, rotation: false })),
    ['A copied renewal envelope cannot be replayed'],
  );
});

test('password db: storage ladder fails progressively fewer invariants', () => {
  assert.equal(failing(evaluatePasswordDb({ storage: 'plaintext', rateLimit: false })).length, 4);
  assert.equal(failing(evaluatePasswordDb({ storage: 'fast', rateLimit: true })).length, 2);
  assert.equal(failing(evaluatePasswordDb({ storage: 'salted', rateLimit: true })).length, 1);
  assert.equal(evaluatePasswordDb({ storage: 'slow', rateLimit: true }).pass, true);
});

test('final exam combines delivery and access invariants', () => {
  const pass = evaluateFinalExam({ lock: 'public', checkCertificate: true, sign: true, scope: 'read', lifetime: 60 });
  assert.equal(pass.pass, true);
  assert.equal(pass.invariants.length, 5);
  const fail = evaluateFinalExam({ lock: 'public', checkCertificate: true, sign: true, scope: 'full', lifetime: 3600 });
  assert.equal(fail.pass, false);
  assert.equal(failing(fail).length, 2);
});

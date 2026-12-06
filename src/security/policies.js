// Pure security-invariant evaluators for the M08 laboratory.
// Each returns { invariants: [{ name, ok, why }], pass } for a configuration,
// under the lab's stated adversary: intercepts all traffic, swaps public locks,
// steals bearer passes, copies databases, and guesses with robot fleets.

export function evaluateSecretDelivery({ lock, checkCertificate, sign }) {
  const invariants = [];

  const confWhy = {
    none: 'the message traveled as readable plaintext',
    caesar: 'the cipher wheel has only 26 keys — the adversary tried them all',
    aes: 'the strongbox key traveled on the same road and was copied',
    public: 'locked with the public lock; only the private key opens it',
  };
  invariants.push({
    name: 'Eavesdropper cannot read the message',
    ok: lock === 'public',
    why: confWhy[lock],
  });

  invariants.push({
    name: 'Message is locked for the REAL recipient',
    ok: lock !== 'public' || checkCertificate,
    why: lock !== 'public'
      ? 'no public lock involved, nothing to substitute'
      : checkCertificate
        ? 'the certificate pinned the lock to the recipient'
        : 'an impostor substituted the public lock — you encrypted to a stranger',
  });

  invariants.push({
    name: 'Tampering is detected',
    ok: !!sign,
    why: sign ? 'a signature covers every letter; edits break verification' : 'no seal — altered words arrive looking genuine',
  });

  return finish(invariants);
}

export function evaluateBankAccess({ scope, lifetime, rotation }) {
  const invariants = [
    {
      name: 'A stolen pass cannot move money',
      ok: scope === 'read',
      why: scope === 'read' ? 'the pass allows balance:read, nothing more' : 'full-power scope — the thief emptied the account',
    },
    {
      name: 'A stolen pass dies quickly',
      ok: lifetime <= 60,
      why: lifetime <= 60 ? `the pass expires after ${lifetime} simulated seconds` : `the thief enjoyed the pass for ${lifetime} simulated seconds`,
    },
    {
      name: 'A copied renewal envelope cannot be replayed',
      ok: !!rotation,
      why: rotation ? 'rotation voids each envelope after one use' : 'the copied envelope kept renewing access for the thief',
    },
  ];
  return finish(invariants);
}

export function evaluatePasswordDb({ storage, rateLimit }) {
  const strength = { plaintext: 0, fast: 1, salted: 2, slow: 3 };
  const s = strength[storage];
  const invariants = [
    {
      name: 'A stolen ledger shows no readable passwords',
      ok: s >= 1,
      why: s >= 1 ? 'only derived fingerprints are stored' : 'every password sat there in plain letters',
    },
    {
      name: 'One precomputed table cannot crack every account',
      ok: s >= 2,
      why: s >= 2 ? 'unique public salts force per-account work' : 'identical hashes everywhere — one dictionary table matched them all',
    },
    {
      name: 'Every offline guess is expensive',
      ok: s >= 3,
      why: s >= 3 ? 'slow derivation (PBKDF2-style) multiplies the cost of each try' : 'fast hashing let the robots race through the dictionary',
    },
    {
      name: 'Online guessing at the door is throttled',
      ok: !!rateLimit,
      why: rateLimit ? 'the guard allows only a few tries per minute' : 'robots hammered the front door at full speed',
    },
  ];
  return finish(invariants);
}

export function evaluateFinalExam({ lock, checkCertificate, sign, scope, lifetime }) {
  const delivery = evaluateSecretDelivery({ lock, checkCertificate, sign });
  const access = evaluateBankAccess({ scope, lifetime, rotation: true });
  const invariants = [...delivery.invariants, ...access.invariants.slice(0, 2)];
  return finish(invariants);
}

function finish(invariants) {
  return { invariants, pass: invariants.every((i) => i.ok) };
}

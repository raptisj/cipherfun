// Opaque simulated credentials with an issuer registry. Fictional data only —
// this is NOT a JWT implementation and never touches real systems.

export const REASONS = {
  OK: 'ok',
  UNKNOWN: 'unknown_token',
  WRONG_KIND: 'wrong_kind',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
  WRONG_ISSUER: 'wrong_issuer',
  WRONG_AUDIENCE: 'wrong_audience',
  MISSING_SCOPE: 'missing_scope',
};

export const EXPLAIN = {
  [REASONS.UNKNOWN]: 'This pass was never issued here.',
  [REASONS.WRONG_KIND]: 'That is the wrong kind of credential for this door.',
  [REASONS.REVOKED]: 'This credential was cancelled.',
  [REASONS.EXPIRED]: 'This pass has run out of time.',
  [REASONS.WRONG_ISSUER]: 'This pass was not made by an office the bank trusts.',
  [REASONS.WRONG_AUDIENCE]: 'This pass was made for a different building.',
  [REASONS.MISSING_SCOPE]: 'This pass does not allow that action.',
};

function defaultRandomId(kind) {
  const b = new Uint8Array(6);
  globalThis.crypto.getRandomValues(b);
  return `${kind}_${[...b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export function createTokenRegistry({ randomId = defaultRandomId } = {}) {
  const tokens = new Map();
  const fail = (reason) => ({ ok: false, reason, explain: EXPLAIN[reason] });

  function issue({ kind, issuer, subject, audience, scopes = [], issuedAt, lifetime }) {
    const t = {
      id: randomId(kind),
      kind,
      issuer,
      subject,
      audience,
      scopes: [...scopes],
      issuedAt,
      expiresAt: issuedAt + lifetime,
      revoked: false,
    };
    tokens.set(t.id, t);
    return t;
  }

  const get = (id) => tokens.get(id) ?? null;

  function revoke(id) {
    const t = tokens.get(id);
    if (t) t.revoked = true;
    return !!t;
  }

  // The verifier's explicit checks, in order. Expiry boundary: now >= expiresAt.
  function validate(id, { now, kind, issuer, audience, requiredScope } = {}) {
    const t = tokens.get(id);
    if (!t) return fail(REASONS.UNKNOWN);
    if (kind && t.kind !== kind) return fail(REASONS.WRONG_KIND);
    if (t.revoked) return fail(REASONS.REVOKED);
    if (now >= t.expiresAt) return fail(REASONS.EXPIRED);
    if (issuer && t.issuer !== issuer) return fail(REASONS.WRONG_ISSUER);
    if (audience && t.audience !== audience) return fail(REASONS.WRONG_AUDIENCE);
    if (requiredScope && !t.scopes.includes(requiredScope)) return fail(REASONS.MISSING_SCOPE);
    return { ok: true, reason: REASONS.OK, token: t };
  }

  // Refresh policy: a valid refresh credential (presented to its issuer) yields
  // a new access token. This does NOT revoke previously issued access tokens.
  // With rotate:true, the used refresh credential is revoked and replaced.
  function refresh(refreshId, { now, issuer, accessAudience, accessScopes, accessLifetime, refreshLifetime, rotate = false }) {
    const v = validate(refreshId, { now, kind: 'refresh', issuer, audience: issuer });
    if (!v.ok) return v;
    const r = v.token;
    const access = issue({
      kind: 'access',
      issuer: r.issuer,
      subject: r.subject,
      audience: accessAudience,
      scopes: accessScopes,
      issuedAt: now,
      lifetime: accessLifetime,
    });
    let newRefresh = null;
    if (rotate) {
      revoke(refreshId);
      newRefresh = issue({
        kind: 'refresh',
        issuer: r.issuer,
        subject: r.subject,
        audience: r.audience,
        scopes: r.scopes,
        issuedAt: now,
        lifetime: refreshLifetime,
      });
    }
    return { ok: true, reason: REASONS.OK, access, refresh: newRefresh };
  }

  return { issue, get, revoke, validate, refresh };
}

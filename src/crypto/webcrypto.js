// REAL CRYPTOGRAPHIC OPERATIONS via Web Crypto (globalThis.crypto.subtle).
// Available on HTTPS or localhost. Feature-detect with hasSubtle(); missions
// must disable real-crypto experiments rather than silently pretending.

export function hasSubtle() {
  return !!globalThis.crypto?.subtle;
}

const subtle = () => globalThis.crypto.subtle;

export const utf8 = (s) => new TextEncoder().encode(s);
export const fromUtf8 = (buf) => new TextDecoder().decode(buf);

export function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// Real cryptographic randomness — never the seeded toy RNG.
export function randomBytes(n) {
  const b = new Uint8Array(n);
  globalThis.crypto.getRandomValues(b);
  return b;
}

export async function sha256Hex(text) {
  return toHex(await subtle().digest('SHA-256', utf8(text)));
}

// First `bits` bits of SHA-256 as an integer (collision games only).
export async function truncatedSha256Bits(text, bits) {
  const hex = await sha256Hex(text);
  const chars = Math.ceil(bits / 4);
  const v = parseInt(hex.slice(0, chars), 16);
  return v >>> (chars * 4 - bits);
}

export async function generateAesKey(extractable = false) {
  return subtle().generateKey({ name: 'AES-GCM', length: 256 }, extractable, ['encrypt', 'decrypt']);
}

export async function exportAesKeyHex(key) {
  return toHex(await subtle().exportKey('raw', key));
}

export async function importAesKeyHex(hex) {
  return subtle().importKey('raw', fromHex(hex), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// Fresh unique 96-bit IV for every encryption — an AES-GCM hard requirement.
export async function aesEncrypt(key, plaintext) {
  const iv = randomBytes(12);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, key, utf8(plaintext));
  return { iv, ciphertext: new Uint8Array(ct) };
}

export async function aesDecrypt(key, iv, ciphertext) {
  return fromUtf8(await subtle().decrypt({ name: 'AES-GCM', iv }, key, ciphertext));
}

// DEMO ONLY (concept #19): encrypt with a caller-chosen IV to show why nonce
// reuse is catastrophic. Never do this outside that demonstration.
export async function aesEncryptWithIv(key, iv, plaintext) {
  return new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, utf8(plaintext)));
}

// PBKDF2-HMAC-SHA256 demonstration with bounded iterations. This shows the
// work-factor idea; it is NOT a production password-storage recommendation
// (memory-hard options like Argon2id exist but are not implemented here).
export async function pbkdf2Hex(password, saltBytes, iterations) {
  const material = await subtle().importKey('raw', utf8(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle().deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations },
    material,
    256,
  );
  return toHex(bits);
}

// RSA-OAEP 2048 / SHA-256, short payloads only. Real systems usually encrypt
// a small session key with RSA and the actual data with AES (hybrid).
// Keys are nonextractable.
export async function generateRsaKeyPair() {
  return subtle().generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function rsaEncrypt(publicKey, plaintext) {
  return new Uint8Array(await subtle().encrypt({ name: 'RSA-OAEP' }, publicKey, utf8(plaintext)));
}

export async function rsaDecrypt(privateKey, ciphertext) {
  return fromUtf8(await subtle().decrypt({ name: 'RSA-OAEP' }, privateKey, ciphertext));
}

// HMAC-SHA256: shared-secret integrity seal (MAC).
export async function generateHmacKey() {
  return subtle().generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function hmacSign(key, text) {
  return new Uint8Array(await subtle().sign('HMAC', key, utf8(text)));
}

export async function hmacVerify(key, signature, text) {
  return subtle().verify('HMAC', key, signature, utf8(text));
}

// For the HSM demo: attempt to export a private key (nonextractable keys reject).
export async function tryExportPrivateKey(privateKey) {
  try {
    await subtle().exportKey('pkcs8', privateKey);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e?.message ?? e) };
  }
}

// ECDSA P-256 / SHA-256 for real sign/verify. Private key nonextractable.
export async function generateEcdsaKeyPair() {
  return subtle().generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
}

export async function ecdsaSign(privateKey, text) {
  return new Uint8Array(await subtle().sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, utf8(text)));
}

export async function ecdsaVerify(publicKey, signature, text) {
  return subtle().verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, signature, utf8(text));
}

// Short fingerprint of a public key (public keys are always exportable).
export async function publicKeyFingerprint(publicKey) {
  const spki = await subtle().exportKey('spki', publicKey);
  return toHex(await subtle().digest('SHA-256', spki)).slice(0, 16);
}

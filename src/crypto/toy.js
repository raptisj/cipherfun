// TOY ALGORITHMS — intentionally weak, for teaching only.

// Caesar shift on A-Z and a-z; every other character is preserved.
export function caesar(text, shift) {
  const s = ((shift % 26) + 26) % 26;
  let out = '';
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    if (c >= 65 && c <= 90) out += String.fromCharCode(65 + ((c - 65 + s) % 26));
    else if (c >= 97 && c <= 122) out += String.fromCharCode(97 + ((c - 97 + s) % 26));
    else out += ch;
  }
  return out;
}

export function caesarDecrypt(text, shift) {
  return caesar(text, -shift);
}

// Toy hash: sum of UTF-8 bytes modulo 256. Order-blind, so any anagram
// collides — which is exactly the lesson.
export function toyHash(text) {
  let sum = 0;
  for (const b of new TextEncoder().encode(text)) sum = (sum + b) % 256;
  return sum;
}

// All 26 brute-force candidates for a Caesar ciphertext.
export function caesarBruteForce(ciphertext) {
  const out = [];
  for (let shift = 0; shift < 26; shift++) {
    out.push({ shift, candidate: caesarDecrypt(ciphertext, shift) });
  }
  return out;
}

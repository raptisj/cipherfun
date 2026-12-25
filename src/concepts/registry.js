import { EXPERIENCES as BASE } from './experiences.js';
import { EXPERIENCES as CORE } from './experiences-core.js';
import { EXPERIENCES as IDENTITY } from './experiences-identity.js';
import { EXPERIENCES as ADVANCED } from './experiences-advanced.js';
import { EXPERIENCES as MCRYPTO } from './experiences-m-crypto.js';
import { EXPERIENCES as MACCESS } from './experiences-m-access.js';

const EXPERIENCES = { ...BASE, ...CORE, ...IDENTITY, ...ADVANCED, ...MCRYPTO, ...MACCESS };

// Story and Free play share the same lesson numbers.
const ROWS = [
  [1, 'Plaintext/ciphertext', 'Encryption machine'],
  [2, 'Caesar cipher', 'Alphabet wheel'],
  [3, 'Substitution cipher', 'Gift tag stamps'],
  [4, 'Frequency analysis', 'Party vote histogram'],
  [5, 'Brute force', 'Toy Depot prize hunt'],
  [6, 'Keyspace', 'Party ticket printer'],
  [7, 'Entropy', 'Candy surprise draw'],
  [8, 'Random generation', 'Seeded and fresh light shows'],
  [9, 'Encoding vs encryption', 'Reformat vs lock package'],
  [10, 'Security through obscurity', 'Reveal machine design'],
  [11, 'Symmetric encryption', 'Shared secret key'],
  [12, 'Asymmetric encryption', 'Public lock, private opener'],
  [13, 'Public/private keys', 'Distribute public keys'],
  [14, 'Key exchange problem', 'Intercept secret key delivery'],
  [15, 'Diffie–Hellman', 'Public mixing and private ingredients'],
  [16, 'Hybrid encryption', 'Session key, then fast deliveries'],
  [17, 'RSA intuition', 'Multiply factors vs recover them'],
  [18, 'Elliptic curves', 'Repeated operations vs reversing them'],
  [19, 'Nonces/IVs', 'Unique per-operation labels'],
  [20, 'Authenticated encryption', 'Locked box with integrity check'],
  [21, 'Hash functions', 'Fingerprint machine'],
  [22, 'Determinism', 'Repeat identical input'],
  [23, 'Avalanche effect', 'Change one input bit'],
  [24, 'Preimage resistance', 'Guess input for target digest'],
  [25, 'Collisions', 'Different inputs, same digest'],
  [26, 'Birthday paradox', 'Collision collection game'],
  [27, 'Password hashing', 'Store derived fingerprints'],
  [28, 'Dictionary attacks', 'Fictional common-password list'],
  [29, 'Rainbow tables', 'Precomputed lookup warehouse'],
  [30, 'Salting', 'Unique public ingredient per record'],
  [31, 'Peppering', 'Separate server-side secret'],
  [32, 'Key stretching', 'More work per guess'],
  [33, 'Authentication', 'Prove identity'],
  [34, 'Authorization', 'Room permissions'],
  [35, 'Session cookies', 'Browser-carried session identifier'],
  [36, 'Access tokens', 'Limited credential'],
  [37, 'Refresh tokens', 'Renewal envelope'],
  [38, 'Expiration', 'Countdown'],
  [39, 'Revocation', 'Disable credential by policy'],
  [40, 'JWT', 'Inspect claims and signature'],
  [41, 'MFA', 'Independent proofs'],
  [42, 'TOTP', 'Synchronized rotating codes'],
  [43, 'Passkeys/WebAuthn', 'Signed origin-bound challenge'],
  [44, 'OAuth 2.0', 'Delegated limited access'],
  [45, 'OpenID Connect', 'Identity assertion from provider'],
  [46, 'HTTP/HTTPS', 'Exposed vs protected road'],
  [47, 'TLS handshake', 'Negotiate an authenticated channel'],
  [48, 'Digital signatures', 'Publicly verifiable seal'],
  [49, 'MAC', 'Shared-secret integrity seal'],
  [50, 'Certificates', 'Identity-to-key binding'],
  [51, 'Certificate authorities', 'Trusted issuer office'],
  [52, 'Certificate chains', 'Follow trust links'],
  [53, 'MITM', 'Impostor intercepts key exchange'],
  [54, 'Replay', 'Repeat previously valid request'],
  [55, 'Forward secrecy', 'Past sessions outlive key theft'],
  [56, 'End-to-end encryption', 'Courier cannot decrypt contents'],
  [57, 'Metadata privacy', 'Visible sender, destination, timing'],
  [58, 'Phishing', 'Fake building'],
  [59, 'Credential stuffing', 'Reused fictional credentials'],
  [60, 'Session hijacking', 'Stolen bearer pass'],
  [61, 'Rate limiting', 'Guard throttles attempts'],
  [62, 'Least privilege', 'Restricted room pass'],
  [63, 'Zero trust', 'Verify each protected access'],
  [64, 'Key rotation', 'Replace keys, manage transition'],
  [65, 'HSM', 'Protected key machine'],
  [66, 'Secret sharing', 'Threshold puzzle pieces'],
  [67, 'Zero-knowledge proofs', 'Two-path cave with secret door'],
  [68, 'Merkle trees', 'Verify package using sibling digests'],
  [69, 'Blockchain', 'Linked distributed ledger'],
  [70, 'Proof of work', 'Search for verifiable challenge solution'],
  [71, 'Homomorphic encryption', 'Operations on encrypted values'],
  [72, 'Secure multiparty computation', 'Joint calculation, private inputs'],
  [73, 'Commitments', 'Hide choice, reveal and verify later'],
  [74, 'Quantum threats', 'Algorithm-specific attack models'],
  [75, 'Post-quantum cryptography', 'Quantum-resistant design families'],
];

export const CONCEPTS = ROWS.map(([num, title, mechanic]) => ({
  num,
  id: `c${num}`,
  title,
  mechanic,
  create: EXPERIENCES[num] ?? null,
}));

export function getConcept(num) {
  return CONCEPTS.find((c) => c.num === num) ?? null;
}

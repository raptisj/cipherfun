// Each decision uses an idea from a different stop. The second choice in
// each record is the intended action. The renderer varies its position.
export const finales = {
  1: [
    [
      'Bob is nearby. How should the birthday invitation travel?',
      'Lock the note',
      'Leave it open',
      'Locking it keeps the surprise private.',
    ],
    [
      'The rehearsal lights were perfect. Repeat the pattern.',
      'Reuse seed 42',
      'Pick fresh colors',
      'The same seed replays the same pattern.',
    ],
    [
      'For the party, make the lights a surprise.',
      'Pick fresh colors',
      'Reuse seed 42',
      'Fresh choices can change the show. Some colors may repeat.',
    ],
  ],
  9: [
    [
      'Only the captain should read the map. What protects the cargo?',
      'Encrypt it',
      'Change its format',
      'Anyone can reverse a public format. Encryption requires a key.',
    ],
    [
      'There are hundreds of maps. Lock them quickly with one trip key.',
      'Use a shared key',
      'Use a public key for every map',
      'Shared-key encryption handles large shipments efficiently.',
    ],
    [
      'Who should be able to open the wrapped trip key?',
      'The captain with a private key',
      'Everyone with the public key',
      'Use the captain’s public key to wrap the trip key. The private key opens it.',
    ],
  ],
  17: [
    [
      'Tag A was used with this key. Label the next jewel case.',
      'Fresh tag B',
      'Reuse tag A',
      'Each case needs a unique nonce for this key.',
    ],
    [
      'The case fails its seal check. Should it go on display?',
      'Hold it',
      'Unpack it',
      'A failed check means the contents cannot be trusted.',
    ],
    [
      'The backup photo is ready. How can we check the copy?',
      'Compare its hash',
      'Compare its name',
      'A hash can check the bytes against a trusted record.',
    ],
  ],
  25: [
    [
      'Two files have the same short stamp. What can we conclude?',
      'Check the originals',
      'They must be identical',
      'Different records can share a short fingerprint.',
    ],
    [
      'Protect the detectives’ sign-ins. How many salts for three records?',
      'Three fresh salts',
      'One shared salt',
      'Each record gets its own random salt.',
    ],
    [
      'Where should the secret pepper go?',
      'Separate vault',
      'With the hashes',
      'Storing the secret separately helps if the files leak.',
    ],
  ],
  33: [
    [
      'A guest claims to be the violinist. What comes first?',
      'Check identity',
      'Hand over keys',
      'Authentication establishes who is asking.',
    ],
    [
      'The violinist is verified. Which pass fits the job?',
      'Stage only',
      'Every room',
      'Authorization limits what someone can do.',
    ],
    [
      'The pass goes missing before it expires. What now?',
      'Revoke it',
      'Wait until midnight',
      'Revocation stops the lost pass from working now.',
    ],
  ],
  41: [
    [
      'The merchant entered a password. Add a different kind of proof.',
      'Security key',
      'Another password',
      'A physical key adds a possession factor.',
    ],
    [
      'The printer needs one product photo. What can it use?',
      'Limited photo access',
      'Shop password',
      'A limited token keeps the password with the merchant.',
    ],
    [
      'Customers need to check receipts. Give them the shop’s…',
      'Public key',
      'Private key',
      'The private key signs. The public key checks the signature.',
    ],
  ],
  49: [
    [
      'The dispatch station has a certificate for another name.',
      'Stop the connection',
      'Accept it',
      'Check the station name as well as the issuer.',
    ],
    [
      'The same single-ride ticket arrives twice. What about the second scan?',
      'Reject it',
      'Admit again',
      'Tracking used tickets prevents a replay.',
    ],
    [
      'A sealed letter travels by train. Who needs to read it?',
      'Only the endpoints',
      'Every relay',
      'End-to-end encryption keeps relays from reading the letter.',
    ],
  ],
  57: [
    [
      'A message asks for an urgent lab login. Where do you go?',
      'Known lab site',
      'Message link',
      'A trusted bookmark helps avoid a fake sign-in page.',
    ],
    [
      'A research tablet was lost while signed in.',
      'End its session',
      'Leave it signed in',
      'Ending the session invalidates the old ticket.',
    ],
    [
      'Restore the garden robot. Which access is enough?',
      'Sensor and valve',
      'All lab controls',
      'Limit the robot to the tools it needs.',
    ],
  ],
  64: [
    [
      'The dome needs two shares. One keeper has arrived.',
      'Wait for a second keeper',
      'Open now',
      'One share alone is below the threshold.',
    ],
    [
      'Sign the star chart without exposing its key.',
      'Sign inside the vault',
      'Export the private key',
      'A hardware security module can sign while the key stays inside.',
    ],
    [
      'Check a chart against the trusted root. What else do you need?',
      'Sibling hashes',
      'Just the file name',
      'Sibling hashes let you check the path to the root.',
    ],
  ],
  70: [
    [
      'Combine two crews’ fuel readings without publishing either one.',
      'Release only the total',
      'Publish both readings',
      'Joint computation can keep individual inputs private.',
    ],
    [
      'The pilots must pick a color before seeing each other’s votes.',
      'Commit, then reveal',
      'Reveal immediately',
      'A commitment hides a choice and binds its owner to it.',
    ],
    [
      'The rocket has a radio key. Which standard signs launch orders?',
      'ML-DSA',
      'ML-KEM',
      'ML-DSA signs orders. ML-KEM establishes a shared secret.',
    ],
  ],
};

// Pick up where this player left off, even after changing neighborhoods.
export const facts = {
  history: [
    'Imagine getting a note from Julius Caesar. The Roman writer Suetonius says Caesar sometimes wrote D instead of A and shifted the other letters along too!',
    'Thomas Jefferson designed a secret writing machine that looked like a rolling pin. It had 36 spinning wheels, each with a scrambled alphabet.',
    'In the 1500s, Mary, Queen of Scots, used secret symbols in her letters. Some symbols stood for whole names. Imagine signing your best friend’s name with one doodle!',
    'During World War II, Navajo Code Talkers sent messages over the radio. Their secret vocabulary included the Navajo word for “turtle” to mean a tank.',
    'A Spartan messenger could carry a strip of writing wrapped around a stick. Ancient accounts describe how a matching stick lined up the letters again. It was called a scytale.',
    'Long before phone apps, people used cipher disks. In the 1400s, Leon Battista Alberti designed one with a spinning inner alphabet. Think secret decoder ring!',
    'The Enigma machine looked like a typewriter with a light show. Press a key and a lamp lit up to show the encrypted letter.',
    'In the 1800s, telegraph companies charged by the word. Businesses used codebooks to squeeze entire phrases into a single word and save money.',
    'In 1976, Whitfield Diffie and Martin Hellman published a way for two people to agree on a secret over a public channel. They never had to meet first!',
    'The name RSA comes from three surnames. Rivest, Shamir and Adleman gave a famous public-key system their initials.',
    'AES, a standard used to protect data today, won an international competition. Its original name was Rijndael, a blend of its two Belgian designers’ names.',
    'The word cryptography comes from Greek words for “hidden” and “writing.” So a secret note to a friend has a very grand name!',
  ],
  everyday: [
    'Ever tapped a phone to pay for a snack? Many mobile wallets give the shop a substitute number called a token. Your actual card number stays out of the shop’s hands.',
    'With end-to-end encryption, a chat service can deliver your joke without reading the punchline. Your friend’s device unlocks it.',
    'Your browser can use HTTPS to keep café Wi-Fi snoops from reading your order. Still check the address. Even a fake shop can use HTTPS!',
    'A QR code is like a tiny printed suitcase. It packs in data, but anyone with a scanner can unpack it. Check the link before opening it.',
    'When you use a passkey, your device can sign a fresh challenge from a site. Your fingerprint can unlock the key locally without traveling to the site.',
    'Ever seen a sign-in code change while you were typing? Many authenticator apps use a shared secret and a clock to make a new code every 30 seconds.',
    'Software updates can carry a digital signature. Your device checks it to see if the update came from the expected publisher and arrived unchanged.',
    'A password manager is a bit like a key ring. It can make a different random password for each account so one leak won’t unlock everything.',
    'A photo can give away more than a smile. Some cameras save the location inside the file. Check what’s included before you share it.',
    'A download can come with a fingerprint called a hash. Compare it with one from a trusted source to check that you got the same file.',
    'A concert ticket can have a perfectly valid digital signature and still be a copy. That’s why the gate also checks whether someone already used it.',
    'Two encrypted copies of the same “hello” can look completely different. Many apps include a fresh value called a nonce each time they lock a message.',
  ],
};

export function nextFact(progress, topic) {
  const deck = facts[topic];
  const cursor = progress.factCursor[topic];
  const index = Number.isInteger(cursor) && cursor >= 0 ? cursor % deck.length : 0;
  progress.factCursor[topic] = (index + 1) % deck.length;
  return deck[index];
}

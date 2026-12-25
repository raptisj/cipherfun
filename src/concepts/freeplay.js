import { button, el } from './framework.js';
import { getConcept } from './registry.js';
import {
  aesDecrypt,
  aesEncrypt,
  generateAesKey,
  generateEcdsaKeyPair,
  ecdsaSign,
  ecdsaVerify,
  hasSubtle,
  toHex,
} from '../crypto/webcrypto.js';
import './freeplay.css';

// Keep keys local to one visit. Only the two latest receipts are shown.
export function installTools(num, playStory) {
  const panel = el('dialog', 'play-tools');
  panel.setAttribute('aria-label', 'Free play tools');
  const launch = button('Tools', () => panel.showModal());
  launch.id = 'play-tools';
  launch.setAttribute('aria-haspopup', 'dialog');
  document.getElementById('session-controls').prepend(launch);
  document.getElementById('app').append(panel);
  const header = el('header');
  header.append(
    el('strong', null, 'Free play'),
    button('Close', () => panel.close()),
  );
  const nav = el('nav');
  nav.append(
    button('All lessons', () => (location.hash = 'concepts')),
    button('Play story', playStory),
  );
  const next = getConcept(num + 1);
  if (next) nav.append(button('Next ›', () => (location.hash = 'free/' + next.num)));
  const form = el('form');
  const message = el('input');
  message.value = 'Meet me at the fountain';
  message.required = true;
  message.maxLength = 80;
  message.setAttribute('aria-label', 'Delivery message');
  const modes = el('div', 'delivery-modes');
  const results = el('div', 'receipts');
  results.setAttribute('aria-live', 'polite');
  const send = el('button', 'primary', 'Send locally');
  const detail = el('p');
  const descriptions = {
    Open: 'Anyone on the route can read the message.',
    Private: 'The courier sees locked text. The recipient has the key.',
    Signed: 'Anyone can read it. The recipient can check who signed it.',
  };
  let mode = 'Open',
    key,
    signer;
  function select(name) {
    mode = name;
    detail.textContent = descriptions[name];
    for (const b of modes.children) b.setAttribute('aria-pressed', String(b.textContent === name));
  }
  for (const name of Object.keys(descriptions)) {
    const b = button(name, () => select(name));
    b.type = 'button';
    b.disabled = name !== 'Open' && !hasSubtle();
    modes.append(b);
  }
  select('Open');
  form.append(
    el('h3', null, 'Courier experiment'),
    el('p', null, 'Send a note two ways and compare the deliveries.'),
    message,
    modes,
    detail,
    send,
  );
  if (!hasSubtle()) form.append(el('p', null, 'Private and signed deliveries require HTTPS or localhost.'));
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (send.disabled) return;
    const text = message.value,
      choice = mode;
    send.disabled = true;
    const card = el('article');
    card.append(el('strong', null, choice));
    try {
      let visible = text,
        received = text;
      if (choice === 'Private') {
        key ??= await generateAesKey();
        const { iv, ciphertext } = await aesEncrypt(key, text);
        visible = toHex(ciphertext).slice(0, 22) + '…';
        received = await aesDecrypt(key, iv, ciphertext);
      } else if (choice === 'Signed') {
        signer ??= await generateEcdsaKeyPair();
        const signature = await ecdsaSign(signer.privateKey, text);
        const valid = await ecdsaVerify(signer.publicKey, signature, text);
        received = valid ? '✓ Verified · ' + text : 'Signature check failed';
      }
      card.append(
        el('div', null, 'Courier sees “' + visible + '”'),
        el('div', null, 'Recipient gets “' + received + '”'),
      );
    } catch {
      card.append(el('div', null, 'Delivery failed. Check that the browser supports Web Crypto.'));
    } finally {
      send.disabled = false;
    }
    results.prepend(card);
    if (results.childElementCount > 2) results.lastChild.remove();
    card.scrollIntoView({ block: 'nearest' });
  };
  panel.append(header, nav, form, results);
  return () => {
    panel.close();
    panel.remove();
    launch.remove();
  };
}

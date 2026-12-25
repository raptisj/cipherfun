import { seededRng } from '../core/rng.js';

export const shapes = ['♥', '★', '◆', '●'];
export const alphabet = 'OAB';
export function giftTag(name) {
  return Array.from(name, (letter) => shapes[alphabet.indexOf(letter)]).join('');
}
export function pattern(seed) {
  const rng = seededRng(seed);
  return Array.from({ length: 6 }, () => Math.floor(rng() * shapes.length));
}
export function ticketRoll(slots) {
  return Array.from({ length: 2 ** slots }, (_, i) =>
    Array.from({ length: slots }, (_, j) => ((i >> j) & 1 ? '●' : '★')).join(' '),
  );
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { giftTag, pattern, ticketRoll } from '../src/concepts/party-plan.js';

test('The same stamp always replaces both Bs', () => {
  assert.equal(giftTag('BOB'), '◆♥◆');
});
test('Printer slots double the number of unique tickets', () => {
  for (let slots = 1; slots <= 3; slots++) {
    const tickets = ticketRoll(slots);
    assert.equal(new Set(tickets).size, 2 ** slots);
    assert.ok(tickets.every((t) => t.split(' ').length === slots));
  }
});
test('Only the rehearsal setting matches all six lanterns', () => {
  assert.deepEqual(pattern(42), [2, 1, 3, 2, 0, 2]);
  for (const seed of [40, 41, 43]) assert.notDeepEqual(pattern(seed), pattern(42));
});

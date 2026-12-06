import test from 'node:test';
import assert from 'node:assert/strict';
import {
  keyspaceSize,
  avgCrackSeconds,
  successProbability,
  humanDuration,
  formatProbability,
  SECONDS_PER_YEAR,
} from '../src/crypto/attack-models.js';

test('keyspace is 2^bits', () => {
  assert.equal(keyspaceSize(4), 16);
  assert.equal(keyspaceSize(8), 256);
  assert.equal(keyspaceSize(16), 65536);
});

test('each extra bit doubles the average crack time', () => {
  const rate = 1e12;
  for (const bits of [32, 64, 128, 255]) {
    assert.equal(avgCrackSeconds(bits + 1, rate) / avgCrackSeconds(bits, rate), 2);
  }
});

test('average crack time formula: 2^(b-1)/rate', () => {
  assert.equal(avgCrackSeconds(8, 2), 64);
  assert.equal(avgCrackSeconds(16, 10000), 2 ** 15 / 10000);
});

test('success probability is attempts/keyspace, clamped to 1', () => {
  assert.equal(successProbability(8, 2, 64), 128 / 256);
  assert.equal(successProbability(4, 1000, 1000), 1);
  assert.equal(successProbability(128, 1e12, SECONDS_PER_YEAR * 100), (1e12 * SECONDS_PER_YEAR * 100) / 2 ** 128);
});

test('128-bit at 10^12 guesses/sec exceeds 100-year horizon; 64-bit does not', () => {
  const horizon = 100 * SECONDS_PER_YEAR;
  assert.ok(avgCrackSeconds(128, 1e12) > horizon);
  assert.ok(avgCrackSeconds(64, 1e12) < horizon);
});

test('humanDuration picks sensible units', () => {
  assert.equal(humanDuration(0.5), 'under a second');
  assert.equal(humanDuration(30), '30 seconds');
  assert.match(humanDuration(3600 * 5), /hours/);
  assert.match(humanDuration(SECONDS_PER_YEAR * 50), /years/);
  assert.match(humanDuration(SECONDS_PER_YEAR * 1e15), /age of the universe/);
  assert.match(humanDuration(SECONDS_PER_YEAR * 50000), /human lifetimes/);
});

test('formatProbability covers the extremes', () => {
  assert.match(formatProbability(1), /guaranteed/);
  assert.equal(formatProbability(0.5), '50.0%');
  assert.match(formatProbability(1e-30), /essentially zero/);
  assert.match(formatProbability(1e-9), /1 in/);
});

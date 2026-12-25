import { facts, nextFact } from '../src/concepts/facts.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProgress, saveProgress, resetProgress } from '../src/storage.js';
import { chapters } from '../src/concepts/chapters.js';
import { finales } from '../src/concepts/finales.js';

test('Existing story and settings data survive the move to one city', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => data.get(key),
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  saveProgress({
    schemaVersion: 1,
    completedMissionIds: ['m01'],
    lastMissionId: 'm02',
    finishedStories: [1, 9],
    settings: { lowQuality: true },
  });
  const progress = loadProgress();
  assert.deepEqual(progress.finishedStories, [1, 9]);
  assert.equal(progress.settings.lowQuality, true);
  assert.equal(progress.lastMissionId, undefined);
  assert.deepEqual(progress.completedFinales, []);
  progress.completedFinales.push(9);
  nextFact(progress, 'history');
  progress.city = { start: 9, x: 0, z: -18 };
  saveProgress(progress);
  assert.deepEqual(loadProgress(), progress);
  resetProgress();
  assert.equal(loadProgress().city, null);
  assert.deepEqual(loadProgress().factCursor, {});
  assert.deepEqual(loadProgress().completedFinales, []);
});
test('Each quiz finale has three distinct decisions with feedback', () => {
  assert.deepEqual(
    Object.keys(finales).map(Number),
    chapters.slice(1).map((c) => c.start),
  );
  for (const rounds of Object.values(finales)) {
    assert.equal(new Set(rounds.map((r) => r[0])).size, 3);
    for (const [prompt, correct, other, hint] of rounds) {
      assert.ok(prompt && correct && other && hint);
      assert.notEqual(correct, other);
    }
  }
});

test('Residents finish their own set of facts before repeating', () => {
  const progress = { factCursor: {} };
  for (const topic of Object.keys(facts)) {
    const seen = facts[topic].map(() => nextFact(progress, topic));
    assert.equal(new Set(seen).size, facts[topic].length);
    assert.equal(nextFact(progress, topic), seen[0]);
  }
  assert.equal(nextFact(progress, 'history'), facts.history[1]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { chapters, chapterFor, numbers, newStops } from '../src/concepts/chapters.js';
import { journeys, accepts } from '../src/concepts/journeys.js';
import { routeBetween } from '../src/concepts/streets.js';

test('All 75 addresses belong to exactly one neighborhood', () => {
  assert.deepEqual(
    chapters.flatMap(numbers),
    Array.from({ length: 75 }, (_, i) => i + 1),
  );
  assert.deepEqual(
    newStops.map((s) => s.num),
    Object.keys(journeys).map(Number),
  );
  for (const area of chapters.slice(1)) {
    const stops = newStops.filter((s) => chapterFor(s.num) === area);
    assert.deepEqual(
      stops.map((s) => s.num),
      numbers(area),
    );
    assert.equal(new Set(stops.map((s) => [s.x, s.z].join())).size, stops.length);
    assert.equal(new Set(stops.map((s) => s.z)).size, 3);
    for (const s of stops) {
      assert.ok(routeBetween({ x: s.x, z: s.z + 2.1 }, { x: 0, z: area.streets[1].z + 1 }).length);
    }
  }
});
test('Every reachable step can finish, with no duplicate collection or dead ends', () => {
  const modes = new Set();
  for (const task of Object.values(journeys)) {
    modes.add(task.kind);
    assert.ok(task.problem && task.goal && task.lesson);
    assert.equal(new Set(task.choices).size, task.choices.length);
    function play(picks) {
      const valid = task.choices.map((_, i) => i).filter((i) => accepts(task, picks, i));
      if (picks.length === task.items.length) return assert.deepEqual(valid, []);
      assert.ok(valid.length, task.name);
      if (task.kind !== 'gather') assert.equal(valid.length, 1);
      for (const i of valid) {
        if (task.kind !== 'route') assert.ok(!picks.includes(i));
        play([...picks, i]);
      }
    }
    play([]);
  }
  assert.equal(modes.size, 4);
});

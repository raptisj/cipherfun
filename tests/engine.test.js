import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/core/engine.js';

function record(engine) {
  const seen = [];
  engine.subscribe((ev) => seen.push(ev));
  return seen;
}

test('events fire in chronological order', () => {
  const e = new Engine();
  const seen = record(e);
  e.schedule(5, 'B');
  e.schedule(2, 'A');
  e.schedule(9, 'C');
  e.advanceTo(10);
  assert.deepEqual(seen.map((ev) => ev.type), ['A', 'B', 'C']);
  assert.equal(e.clock.time, 10);
});

test('equal-time events fire in insertion order (stable)', () => {
  const e = new Engine();
  const seen = record(e);
  e.schedule(3, 'FIRST');
  e.schedule(3, 'SECOND');
  e.schedule(3, 'THIRD');
  e.advanceTo(3);
  assert.deepEqual(seen.map((ev) => ev.type), ['FIRST', 'SECOND', 'THIRD']);
});

test('advanceTo boundary is inclusive (at <= t fires)', () => {
  const e = new Engine();
  const seen = record(e);
  e.schedule(4, 'EDGE');
  e.advanceTo(3.999);
  assert.equal(seen.length, 0);
  e.advanceTo(4);
  assert.deepEqual(seen.map((ev) => ev.type), ['EDGE']);
});

test('step advances to exactly the next event', () => {
  const e = new Engine();
  const seen = record(e);
  e.schedule(2, 'A');
  e.schedule(7, 'B');
  e.step();
  assert.deepEqual(seen.map((ev) => ev.type), ['A']);
  assert.equal(e.clock.time, 2);
  e.step();
  assert.deepEqual(seen.map((ev) => ev.type), ['A', 'B']);
  assert.equal(e.clock.time, 7);
});

test('tick respects playing flag and speed, independent of frame rate', () => {
  const e = new Engine();
  const seen = record(e);
  e.schedule(8, 'X');

  e.tick(100); // paused: nothing happens
  assert.equal(seen.length, 0);
  assert.equal(e.clock.time, 0);

  e.clock.playing = true;
  e.clock.speed = 4;
  // Many small frames or one big frame must give the same result.
  for (let i = 0; i < 10; i++) e.tick(0.1); // 10 * 0.1s * 4x = 4s sim
  assert.equal(seen.length, 0);
  e.tick(1); // +4s sim => 8s total, event fires
  assert.deepEqual(seen.map((ev) => ev.type), ['X']);
});

test('reset clears the queue and bumps generation', () => {
  const e = new Engine();
  e.schedule(1, 'GHOST');
  const genBefore = e.generation;
  const seen = record(e);
  e.reset();
  assert.equal(e.generation, genBefore + 1);
  e.advanceTo(100);
  assert.deepEqual(seen.map((ev) => ev.type), ['RESET']);
  assert.equal(e.clock.time, 100);
});

test('events scheduled during an event fire in the same pass when due', () => {
  const e = new Engine();
  const seen = [];
  e.subscribe((ev, eng) => {
    seen.push(ev.type);
    if (ev.type === 'PARENT') eng.schedule(1, 'CHILD');
  });
  e.schedule(2, 'PARENT');
  e.advanceTo(10);
  assert.deepEqual(seen, ['PARENT', 'CHILD']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { lanes, shops, streets, routeBetween, walkable } from '../src/concepts/streets.js';

test('Each shop has a unique address and clear paths to all eight doors', () => {
  assert.equal(new Set(shops.map((s) => [s.x, s.z].join())).size, 8);
  assert.equal(new Set(shops.map((s) => s.z)).size, 3);
  for (const shop of shops) {
    for (const to of shops) {
      let from = { x: shop.x, z: shop.z + 2.1 };
      const door = { x: to.x, z: to.z - 1.6 };
      const route = routeBetween(from, door);
      assert.deepEqual(route.at(-1), door);
      for (const point of route) {
        for (let i = 0; i <= 100; i++) {
          const t = i / 100;
          assert.ok(walkable(from.x + (point.x - from.x) * t, from.z + (point.z - from.z) * t));
        }
        from = point;
      }
    }
  }
});

test('All four lanes connect the waterfront and Lantern Lane without crossing a block', () => {
  for (const x of lanes) {
    const from = { x, z: 2 },
      to = { x, z: streets.at(-1).z + 2 };
    assert.deepEqual(routeBetween(from, to), [to]);
    for (let z = from.z; z >= to.z; z -= 0.25) assert.ok(walkable(x, z));
  }
  for (const { x, z } of shops) assert.ok(!walkable(x, z - 5));
  assert.ok(!walkable(0, streets[1].z - 5));
});

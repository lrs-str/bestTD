import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP, regionOf, route, clampToWalkable, hausmeisterSpot, spawnPoint } from '../js/schoolmap.js';

test('regions', () => {
  assert.equal(regionOf({ x: 800, y: 500 }), 'flur');
  assert.equal(regionOf({ x: 100, y: 100 }), MAP.rooms[0].id);
  assert.equal(regionOf({ x: 1500, y: 900 }), MAP.rooms[5].id);
});

test('route goes through doors', () => {
  const a = { x: 100, y: 100 }, b = { x: 1500, y: 900 };
  const r = route(a, b);
  assert.ok(r.length >= 5);
  assert.deepEqual(r[r.length - 1], b);
  // every leg stays walkable (sample points)
  let prev = a;
  for (const p of r) {
    for (let t = 0; t <= 1; t += 0.05) {
      const q = { x: prev.x + (p.x - prev.x) * t, y: prev.y + (p.y - prev.y) * t };
      assert.notEqual(regionOf(q), null, JSON.stringify(q));
    }
    prev = p;
  }
  assert.equal(route({ x: 300, y: 500 }, { x: 900, y: 480 }).length, 1);
});

test('clamp moves taps on walls into walkable area', () => {
  const p = clampToWalkable({ x: 260, y: 418 });
  assert.notEqual(regionOf(p), null);
  const q = clampToWalkable({ x: -50, y: 2000 });
  assert.notEqual(regionOf(q), null);
});

test('hausmeister always in a room, same for same seed, varies by round', () => {
  const rooms = new Set();
  for (let s = 0; s < 200; s++) {
    const h = hausmeisterSpot(s, 0);
    const reg = regionOf(h);
    assert.notEqual(reg, 'flur'); assert.notEqual(reg, null);
    rooms.add(reg);
    assert.deepEqual(h, hausmeisterSpot(s, 0));
  }
  assert.equal(rooms.size, 6);
  assert.notDeepEqual(hausmeisterSpot(1, 0), hausmeisterSpot(1, 1));
});

test('spawn points are on the corridor', () => {
  for (let i = 0; i < 30; i++) assert.equal(regionOf(spawnPoint(i)), 'flur');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng, randInt, shuffle, pick } from '../js/rng.js';
import { rankGame, POINTS } from '../js/scoring.js';
import { genBoards, checkBoards, genCabling, canConnect, genCleanup, ROOMS } from '../js/puzzles.js';

test('same seed gives same sequence', () => {
  const a = rng(42), b = rng(42);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
  const r = rng(1);
  for (let i = 0; i < 200; i++) { const v = randInt(r, 2, 4); assert.ok(v >= 2 && v <= 4); }
  assert.deepEqual(shuffle(rng(5), [1, 2, 3, 4]).sort(), [1, 2, 3, 4]);
  assert.equal(pick(rng(5), [1, 2, 3, 4, 5], 3).length, 3);
});

test('ranking gives points by place, 0 for unfinished', () => {
  const res = rankGame([
    { id: 'a', time: 30, done: true }, { id: 'b', time: 20, done: true },
    { id: 'c', time: 40, done: true }, { id: 'd', time: 0, done: false },
  ]);
  const p = Object.fromEntries(res.map(r => [r.id, r.points]));
  assert.deepEqual(p, { b: 10, a: 8, c: 6, d: 0 });
  assert.equal(res.find(r => r.id === 'b').place, 1);
  assert.equal(POINTS.length, 7);
  const many = rankGame(Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, time: i + 1, done: true })));
  assert.equal(many[8].points, 1);
  assert.equal(many[9].points, 1);
});

test('boards always solvable', () => {
  for (let s = 0; s < 1000; s++) {
    const { walls, legs } = genBoards(s);
    assert.ok(walls >= 2 && walls <= 6, 'walls ' + walls);
    assert.ok(legs > walls && legs <= 2 * walls, `legs ${legs} walls ${walls}`);
  }
});

test('checkBoards validates rows', () => {
  const mat = { walls: 2, legs: 3 };
  assert.equal(checkBoards([['B', 'W', 'B', 'W', 'B']], mat).ok, true);
  assert.equal(checkBoards([['B', 'W', 'B'], ['B', 'W']], mat).ok, false);
  assert.deepEqual(checkBoards([['B', 'W', 'B'], ['B', 'W']], mat).badRows, [1]);
  // leftover material
  const r = checkBoards([['B', 'W', 'B']], mat);
  assert.equal(r.ok, false); assert.equal(r.leftover, true);
  // two rows
  assert.equal(checkBoards([['B', 'W', 'B'], ['B', 'W', 'B']], { walls: 2, legs: 4 }).ok, true);
  assert.equal(checkBoards([['B', 'B', 'W', 'B']], { walls: 1, legs: 3 }).ok, false);
  assert.equal(checkBoards([[], ['B', 'W', 'B']], { walls: 1, legs: 2 }).ok, true);
});

test('every cabling level is solvable greedily', () => {
  for (let s = 0; s < 300; s++) {
    const lvl = genCabling(s);
    const used = new Set();
    for (const t of lvl.tasks) {
      // find any pair satisfying the task
      const froms = t.from.filter(p => !used.has(p));
      const tos = t.to.filter(p => !used.has(p));
      assert.ok(froms.length && tos.length, 'seed ' + s);
      assert.ok(canConnect(lvl, used, froms[0], tos[0]));
      assert.ok(canConnect(lvl, used, tos[0], froms[0]), 'reverse');
      used.add(froms[0]); used.add(tos[0]);
    }
    const mics = lvl.devices.filter(d => d.type === 'mic').length;
    assert.ok(mics >= 2 && mics <= 4);
  }
});

test('canConnect rejects wrong kinds and used ports', () => {
  const lvl = genCabling(7);
  const mic = lvl.devices.find(d => d.type === 'mic');
  const micOut = mic.ports.find(p => p.kind === 'xlr').id;
  const laptop = lvl.devices.find(d => d.type === 'laptop');
  const hdmi = laptop.ports.find(p => p.kind === 'hdmi').id;
  assert.equal(canConnect(lvl, new Set(), micOut, hdmi), false);
  const mixer = lvl.devices.find(d => d.type === 'mixer');
  const in1 = mixer.ports.find(p => p.role === 'micIn').id;
  assert.equal(canConnect(lvl, new Set(), micOut, in1), true);
  assert.equal(canConnect(lvl, new Set([in1]), micOut, in1), false);
  // mixer main out must not go to a mic input
  const out = mixer.ports.find(p => p.role === 'mainOut').id;
  assert.equal(canConnect(lvl, new Set(), out, in1), false);
});

test('cleanup gives 12 items with each room at least 3', () => {
  for (let s = 0; s < 300; s++) {
    const items = genCleanup(s);
    assert.equal(items.length, 12);
    assert.equal(new Set(items.map(i => i.name)).size, 12);
    for (const r of ROOMS) assert.ok(items.filter(i => i.room === r.id).length >= 3);
  }
});

import { rankByWins } from '../js/scoring.js';
test('hausmeister ranking by wins, then win time; no wins = 0 points', () => {
  const res = rankByWins([
    { id: 'a', wins: 2, winTime: 30 }, { id: 'b', wins: 3, winTime: 50 },
    { id: 'c', wins: 2, winTime: 20 }, { id: 'd', wins: 0, winTime: 0 },
  ]);
  const p = Object.fromEntries(res.map(r => [r.id, r.points]));
  assert.deepEqual(p, { b: 10, c: 8, a: 6, d: 0 });
  assert.equal(res.find(r => r.id === 'b').label, '3 Siege');
  assert.equal(res.find(r => r.id === 'c').label, '2 Siege');
  assert.equal(rankByWins([{ id: 'x', wins: 1, winTime: 5 }])[0].label, '1 Sieg');
});
